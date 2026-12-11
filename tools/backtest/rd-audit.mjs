// Skeptic audit probe for the EGX redesign program (docs/backtests/2026-12-11-egx-redesign-review.md).
// POST-EXAM, INFORMATIONAL ONLY: nothing here may change a finalist or a verdict's rule set.
//
//   node tools/backtest/rd-audit.mjs --data <egx-div> [--bk <rd-breakout.mjs>] [--pb <rd-pullback.mjs>] [--out f.md] [--json f.json]
//
// Loads only the EGX30/EGX70 UNIVERSE (never the extra / EXAM stocks). The breakout and pullback simulators are re-implemented
// here with two options (next-open entry, per-side slippage) and same-bar ambiguity counters; a parity check proves that with the
// options off they reproduce the tracks' own simulators trade for trade. The track modules are imported from ./ (after the
// tracks are merged) or from the paths given with --bk / --pb (default: the track worktrees).
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { parseArgs } from './egx100-common.mjs';
import { loadEgx100 } from './win-loss-search.mjs';
import { spansJump } from './standard-report.mjs';
import { DEFAULT, context, runSet, met, slipFor, rng } from './one-validate.mjs';

const COMM = 0.30;
const WT = 'G:/tradingViewIndicator/.worktrees';
const here = path.dirname(fileURLToPath(import.meta.url));
async function mod(local, fallback, arg) {
  const p = arg || (fs.existsSync(path.join(here, local)) ? path.join(here, local) : fallback);
  return { m: await import(pathToFileURL(path.resolve(p)).href), p };
}
const lo = (L, a, b) => { let m = Infinity; for (let j = a; j <= b; j++) m = Math.min(m, L[j]); return m; };

// ---- breakout simulator (copy of rd-breakout.mjs simBk, BO entries only) + options and counters -----------------------------------
function simBkX(BK, sym, p, cfg, opt = {}) {
  BK.prepRd(p);
  const { C, H, L, O } = p, n = C.length, tick = opt.mintick ?? 0.01, N = cfg.cap, slip = opt.slip ? slipFor(sym) / 100 : 0, cnt = opt.cnt || {};
  const trailS = cfg.after.trail === 'sma50' ? p.sma50 : p.sma20;
  const trailOut = (i, i0) => { if (i <= i0 + 3) return false; const t = cfg.after.trail; if (t === 'sma20' || t === 'sma50') return C[i] < trailS[i]; const m = t === 'low20' ? 20 : 10; return C[i] < lo(L, i - m, i - 1); };
  const exitAt = (i0, e, stp0, tgt) => {
    const hitLvl = tgt + Math.max(tick, 0.001 * tgt);
    let stp = stp0, tBar = -1;
    for (let i = i0 + 1; i < n && i <= i0 + N; i++) {
      if (tBar < 0) {
        if (C[i] <= stp) { if (H[i] >= hitLvl) cnt.stopAndTgt = (cnt.stopAndTgt || 0) + 1; return { j: i, price: C[i], reason: 'Stop' }; }
        if (H[i] >= hitLvl) {
          tBar = i;
          if (O[i] >= hitLvl) cnt.gapOverTgt = (cnt.gapOverTgt || 0) + 1;
          const be = e * (1 + COMM / 100);
          if (cfg.after.be === 'now') { if (C[i] <= Math.max(stp, be)) cnt.tgtBarBelowLock = (cnt.tgtBarBelowLock || 0) + 1; stp = Math.max(stp, be); }
          if (i === i0 + N) return { j: i, price: cfg.bank * tgt + (1 - cfg.bank) * C[i], tBar, reason: 'Target, then Time' };
          if (opt.lockSameBar && C[i] <= stp) return { j: i, price: cfg.bank * tgt + (1 - cfg.bank) * C[i], tBar, reason: 'Target, then Breakeven' };
          continue;
        }
        if (i === i0 + N) return { j: i, price: C[i], reason: 'Time' };
      } else {
        const out = trailOut(i, i0);
        if (C[i] <= stp || out || i === i0 + N) return { j: i, price: cfg.bank * tgt + (1 - cfg.bank) * C[i], tBar, reason: 'Target, then ' + (C[i] <= stp ? (stp >= e ? 'Breakeven' : 'Stop') : out ? 'Trail' : 'Time') };
      }
    }
    return null;
  };
  if (cfg.entry !== 'close' || cfg.after.be === 'hl') throw new Error('simBkX supports the BO entry and be now/null only');
  const rows = [];
  let busyUntil = -1;
  for (let i = 260; i < n - 2; i++) {
    if (i <= busyUntil) continue;
    if (!(p.atr[i] / C[i] >= 0.005) || !(p.vol20[i - 1] > 0)) continue;
    if (!BK.isBo(p, i, cfg.look) || !BK.passBase(BK.baseAt(p, i, cfg.look), cfg.base)) continue;
    const a = p.atr[i], e = opt.nextOpen ? O[i + 1] : C[i];
    if (!(e > 0)) continue;
    const stp = BK.stopFor(p, i, cfg, e, a, null); // structure level from bars < i; clip / floor re-anchored on the fill
    if (stp == null) continue;
    const risk = e - stp, tgt = cfg.tgt.R != null ? e + cfg.tgt.R * risk : e + cfg.tgt.atr * a;
    const x = exitAt(i, e, stp, tgt);
    if (!x) continue;
    busyUntil = x.j;
    const pnl = 100 * ((x.price * (1 - slip)) / (e * (1 + slip)) - 1) - COMM, stopPct = 100 * risk / e;
    rows.push({ sym, open: p.bars[i].date, close: p.bars[x.j].date, t: p.bars[i].time, pnl, R: pnl / stopPct, stopPct, reason: x.reason, openIdx: i, closeIdx: x.j });
  }
  return rows;
}

// ---- pullback simulator (copy of rd-pullback.mjs simPb, finalist features) + options and counters ----------------------------------
const pivotLowAt = (L, j, k) => { for (let d = 1; d <= k; d++) if (!(L[j] < L[j - d] && L[j] <= L[j + d])) return false; return true; };
function simPbX(PB, sym, p, cfg, opt = {}) {
  const { C, H, L, O, atr } = p, n = C.length, E = cfg.exit, tick = opt.mintick ?? 0.01, slip = opt.slip ? slipFor(sym) / 100 : 0, cnt = opt.cnt || {}, rows = [];
  if (E.trail !== 'pivot' || E.beHl || E.restIntraday || E.be !== 't1') throw new Error('simPbX supports the finalists\' exit only');
  let busyUntil = -1;
  for (let i = 260; i < n - 2; i++) {
    if (i <= busyUntil) continue;
    if (!(atr[i] / C[i] >= 0.005) || !(p.vol20[i - 1] > 0)) continue;
    if (!PB.trendOk(p, i, cfg.trend)) continue;
    const pb = PB.pullbackAt(p, i, cfg.pb);
    if (!pb) continue;
    const a = atr[i], e = opt.nextOpen ? O[i + 1] : C[i];
    if (!(e > 0)) continue;
    let dist = (e - (pb.low - cfg.stop.buf * a)) / a;
    dist = Math.min(cfg.stop.cap, Math.max(cfg.stop.min, dist));
    let stp = e - dist * a;
    const tgt = E.tgt === 'swing' ? Math.max(pb.sh, e + E.minT * a) : e + E.tAtr * a;
    const hitLvl = tgt + Math.max(tick, 0.001 * tgt);
    let tBar = -1, j = -1, price = NaN, reason = '';
    for (let k = i + 1; k < n && k <= i + E.maxBars; k++) {
      const pj = k - E.pivotK;
      if (pj > i && pivotLowAt(L, pj, E.pivotK) && L[pj] > pb.low && tBar >= 0) stp = Math.max(stp, L[pj] - cfg.stop.buf * atr[k]);
      if (C[k] <= stp) { if (tBar < 0 && H[k] >= hitLvl) cnt.stopAndTgt = (cnt.stopAndTgt || 0) + 1; j = k; price = C[k]; reason = tBar >= 0 ? (stp >= e ? 'Trail' : 'Stop after target') : stp >= e ? 'Breakeven' : 'Stop'; break; }
      if (k === i + E.maxBars) { if (tBar < 0 && H[k] >= hitLvl) cnt.timeAndTgt = (cnt.timeAndTgt || 0) + 1; j = k; price = C[k]; reason = 'Time'; break; }
      if (tBar < 0 && H[k] >= hitLvl) {
        tBar = k;
        if (O[k] >= hitLvl) cnt.gapOverTgt = (cnt.gapOverTgt || 0) + 1;
        if (E.bank >= 1) { j = k; price = tgt; reason = 'Target'; break; }
        const lock = E.lock === 'net' ? PB.netLock(e, tgt, E.bank) : e + (E.lock || 0) * a;
        if (C[k] <= Math.max(stp, lock)) cnt.tgtBarBelowLock = (cnt.tgtBarBelowLock || 0) + 1;
        stp = Math.max(stp, lock);
        if (opt.lockSameBar && C[k] <= stp) { j = k; price = C[k]; reason = 'Trail'; break; }
      }
    }
    if (j < 0) break;
    busyUntil = j;
    const px = tBar >= 0 && E.bank < 1 ? E.bank * tgt + (1 - E.bank) * price : price;
    const pnl = 100 * ((px * (1 - slip)) / (e * (1 + slip)) - 1) - COMM, stopPct = 100 * dist * a / e;
    rows.push({ sym, open: p.bars[i].date, close: p.bars[j].date, t: p.bars[i].time, pnl, R: pnl / stopPct, stopPct, reason: tBar >= 0 ? 'Target, then ' + reason : reason, openIdx: i, closeIdx: j });
  }
  return rows;
}

// ---- metrics ------------------------------------------------------------------------------------------------------------------------
const fi = (x) => Math.round(x).toLocaleString('en-US');
const sg = (x, d = 0) => (x >= 0 ? '+' : '-') + (d ? Math.abs(x).toFixed(d) : fi(Math.abs(x)));
const sumR = (rows) => rows.reduce((s, r) => s + r.R, 0);
const row = (lab, m, rows) => `| ${lab} | ${fi(m.n)} | ${m.wr.toFixed(1)}% | ${m.pf.toFixed(2)} | ${sg(m.loss)}% | ${sg(m.net)}% | ${m.streak} | ${sg(m.dd)}% | ${sg(sumR(rows), 1)} | ${sg(m.avgR, 3)} |`;
const HEAD = ['| Model / fills | Trades | WR | PF | Total loss | Net | Streak | Max DD (summed %) | Total R | Avg R |', '|---|---|---|---|---|---|---|---|---|---|'];
const keyOf = (r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(9)}`;
function parity(a, b) { const A = new Set(a.map(keyOf)), B = new Set(b.map(keyOf)); return [...A].filter((k) => !B.has(k)).length + [...B].filter((k) => !A.has(k)).length; }

// fixed-fractional equity simulation on REALIZED equity: risk `risk` x equity at the stop distance (P&L = risk x equity x R),
// at most maxPos open, trades in entry order (ties by symbol), skipped when full. noLev: notional capped by free cash.
export function eqSim(rows, { risk = 0.01, maxPos = 10, from = '2005-01-01', noLev = false, rand = null } = {}) {
  const tie = new Map(rows.map((r) => [r, rand ? rand() : 0]));
  const T = rows.filter((r) => r.open >= from).sort((a, b) => a.t - b.t || (rand ? tie.get(a) - tie.get(b) : a.sym < b.sym ? -1 : 1));
  let E = 1, peak = 1, dd = 0, taken = 0, skipped = 0, streak = 0, cur = 0, maxGross = 0;
  const open = [];
  const settle = (d) => {
    open.sort((a, b) => (a.close < b.close ? -1 : a.close > b.close ? 1 : 0));
    while (open.length && open[0].close <= d) { const x = open.shift(); E += x.notional * x.pnl / 100; if (E > peak) peak = E; dd = Math.min(dd, E / peak - 1); }
  };
  for (const r of T) {
    settle(r.open);
    if (open.length >= maxPos) { skipped++; continue; }
    let notional = risk * E / (r.stopPct / 100);
    if (noLev) { const used = open.reduce((s, x) => s + x.notional, 0); notional = Math.min(notional, Math.max(0, E - used)); if (notional < 0.01 * E) { skipped++; continue; } }
    open.push({ ...r, notional }); taken++;
    maxGross = Math.max(maxGross, open.reduce((s, x) => s + x.notional, 0) / E);
    cur = r.pnl <= 0 ? cur + 1 : 0; streak = Math.max(streak, cur);
  }
  settle('9999');
  const last = T.reduce((m, r) => (r.close > m ? r.close : m), from), yrs = (Date.parse(last) - Date.parse(from)) / (365.25 * 864e5);
  return { taken, skipped, final: E, cagr: 100 * (Math.pow(Math.max(E, 1e-9), 1 / yrs) - 1), dd: 100 * dd, streak, maxGross, last };
}

async function main() {
  const args = parseArgs(), t0 = Date.now();
  const dataDir = path.resolve(args.data || 'data/egx-div');
  const { m: BK, p: bkPath } = await mod('rd-breakout.mjs', `${WT}/rd-breakout/tools/backtest/rd-breakout.mjs`, args.bk);
  const { m: PB, p: pbPath } = await mod('rd-pullback.mjs', `${WT}/rd-pullback/tools/backtest/rd-pullback.mjs`, args.pb);
  const L = [], o = (...s) => L.push(...(s.length ? s : ['']));
  const S = loadEgx100(dataDir), X = context(S), PK = BK.prepSet(S), PP = PB.prepSet(S);
  for (const s of S.symbols) { PK.prep[s].O ||= Float64Array.from(S.bars[s], (b) => b.open); }
  const bkCfg = BK.mk(BK.FINALISTS.F2.cfg), pbCfg = { F1: PB.finalistCfg('F1'), F2: PB.finalistCfg('F2') };
  const runK = (opt = {}) => { const rows = []; for (const s of S.symbols) for (const r of simBkX(BK, s, PK.prep[s], bkCfg, { mintick: S.meta[s]?.mintick ?? 0.01, ...opt })) if (!spansJump(PK.jumps, r)) rows.push(r); return rows; };
  const runP = (id, opt = {}) => { const rows = []; for (const s of S.symbols) for (const r of simPbX(PB, s, PP.prep[s], pbCfg[id], { mintick: S.meta[s]?.mintick ?? 0.01, ...opt })) if (!spansJump(PP.jumps, r)) rows.push(r); return rows; };
  const J = {};
  o(`<!-- rd-audit.mjs | ${S.symbols.length} UNIVERSE stocks | breakout module ${bkPath} | pullback module ${pbPath} -->`, '');

  // 0. parity with the tracks' own simulators
  const kBase = runK(), pBase = { F1: runP('F1'), F2: runP('F2') };
  const dK = parity(kBase, BK.runBk(S, PK, bkCfg)), dP1 = parity(pBase.F1, PB.runPb(S, PP, pbCfg.F1)), dP2 = parity(pBase.F2, PB.runPb(S, PP, pbCfg.F2));
  o('## Parity', '', `Audit copies vs the tracks' simulators on EGX100, all years: breakout F2 ${kBase.length} trades, ${dK} differ; pullback F1 ${pBase.F1.length}, ${dP1} differ; pullback F2 ${pBase.F2.length}, ${dP2} differ: **${dK + dP1 + dP2 === 0 ? 'identical' : 'DIFFERENT'}**.`, '');
  if (dK + dP1 + dP2) throw new Error('parity failed');

  // 1. same-bar ambiguity counts and the same-bar-lock alternative
  const cK = {}, cP = {}, cP1 = {};
  runK({ cnt: cK }); runP('F2', { cnt: cP }); runP('F1', { cnt: cP1 });
  const kLock = runK({ lockSameBar: true }), p2Lock = runP('F2', { lockSameBar: true }), p1Lock = runP('F1', { lockSameBar: true });
  J.ambig = { bk: cK, pbF2: cP, pbF1: cP1 };
  o('## Same-bar ambiguity (EGX100, all years, base fills)', '', '| Case | Breakout F2 | Pullback F1 | Pullback F2 | Resolution in code |', '|---|---|---|---|---|');
  o(`| Pre-target bar: high clears the target AND close ≤ stop | ${cK.stopAndTgt || 0} | ${cP1.stopAndTgt || 0} | ${cP.stopAndTgt || 0} | full stop at the close (pessimistic) |`);
  o(`| Time-cap bar with high over the target | n/a (target first) | ${cP1.timeAndTgt || 0} | ${cP.timeAndTgt || 0} | time exit at the close (pessimistic) |`);
  o(`| Target bar opens at/above the target (gap) | ${cK.gapOverTgt || 0} | ${cP1.gapOverTgt || 0} | ${cP.gapOverTgt || 0} | partial filled at the target, not the open (pessimistic) |`);
  o(`| Target bar closes at/below the new break-even / lock | ${cK.tgtBarBelowLock || 0} | ${cP1.tgtBarBelowLock || 0} | ${cP.tgtBarBelowLock || 0} | lock active from the next bar |`, '');
  o('Alternative: lock active on the target bar itself (rest exits at that close):', '', ...HEAD);
  o(row('Breakout F2, lock next bar (as run)', met(kBase), kBase), row('Breakout F2, lock same bar', met(kLock), kLock));
  o(row('Pullback F1, lock next bar (as run)', met(pBase.F1), pBase.F1), row('Pullback F1, lock same bar', met(p1Lock), p1Lock));
  o(row('Pullback F2, lock next bar (as run)', met(pBase.F2), pBase.F2), row('Pullback F2, lock same bar', met(p2Lock), p2Lock), '');

  // 2. fills: next-open entry + slippage
  const one = runSet(S, X, DEFAULT).rows, oneBuf = runSet(S, X, DEFAULT, { tgtBuf: true }).rows, oneNo = runSet(S, X, DEFAULT, { nextOpen: true, slip: true }).rows, oneAll = runSet(S, X, DEFAULT, { nextOpen: true, slip: true, tgtBuf: true }).rows;
  const kSl = runK({ slip: true }), kNo = runK({ nextOpen: true, slip: true }), p2Sl = runP('F2', { slip: true }), p2No = runP('F2', { nextOpen: true, slip: true }), p1No = runP('F1', { nextOpen: true, slip: true });
  o('## (a) Fills: next-open entry + slippage 0.1% (EGX30) / 0.2% (EGX70) per side, on top of 0.30% commission — POST-EXAM, informational, EGX100 all years', '', ...HEAD);
  o(row('ONE, as in the gates (target on touch)', met(one), one), row('ONE, target +0.1%/tick', met(oneBuf), oneBuf), row('ONE, next open + slippage (touch)', met(oneNo), oneNo), row('ONE, next open + slippage + target buffer', met(oneAll), oneAll));
  o(row('Breakout F2, close fill', met(kBase), kBase), row('Breakout F2, close + slippage', met(kSl), kSl), row('Breakout F2, next open + slippage', met(kNo), kNo));
  o(row('Pullback F1, close fill', met(pBase.F1), pBase.F1), row('Pullback F1, next open + slippage', met(p1No), p1No));
  o(row('Pullback F2, close fill', met(pBase.F2), pBase.F2), row('Pullback F2, close + slippage', met(p2Sl), p2Sl), row('Pullback F2, next open + slippage', met(p2No), p2No), '');
  const drop = (a, b) => (met(a).wr - met(b).wr).toFixed(1);
  o(`WR drop, close → next open + slippage: ONE ${drop(oneBuf, oneAll)} pts (buffered target both sides), breakout F2 ${drop(kBase, kNo)} pts, pullback F1 ${drop(pBase.F1, p1No)} pts, pullback F2 ${drop(pBase.F2, p2No)} pts.`, '');
  J.fills = { one: met(one), oneBuf: met(oneBuf), oneAll: met(oneAll), bk: met(kBase), bkNo: met(kNo), pb1: met(pBase.F1), pb1No: met(p1No), pb2: met(pBase.F2), pb2No: met(p2No) };

  // 3. per year
  const sets = [['ONE', one], ['Breakout F2', kBase], ['Pullback F2', pBase.F2]];
  const years = [...new Set(sets.flatMap(([, r]) => r.map((x) => x.open.slice(0, 4))))].sort();
  o('## (b) Per entry year, EGX100 (trades / WR / net % / total R) — POST-EXAM, informational', '', '| Year | ' + sets.map(([k]) => k).join(' | ') + ' |', '|---|' + '---|'.repeat(sets.length));
  const losing = Object.fromEntries(sets.map(([k]) => [k, []]));
  for (const y of years) {
    o(`| ${y} | ` + sets.map(([k, r]) => { const xs = r.filter((x) => x.open.startsWith(y)), m = met(xs); if (xs.length && m.net < 0) losing[k].push(y); return xs.length ? `${m.n} / ${m.wr.toFixed(0)}% / ${sg(m.net)} / ${sg(sumR(xs), 1)}` : '—'; }).join(' | ') + ' |');
  }
  o('', 'Losing years (net < 0): ' + sets.map(([k]) => `${k} ${losing[k].length} (${losing[k].join(', ') || 'none'})`).join('; ') + '.', '');
  J.losingYears = losing;

  // 4. risk-normalised: R and the equity simulation
  o('## (c) Risk-normalised comparison, EGX100 — POST-EXAM, informational', '', ...HEAD, row('ONE', met(one), one), row('Breakout F2', met(kBase), kBase), row('Pullback F1', met(pBase.F1), pBase.F1), row('Pullback F2', met(pBase.F2), pBase.F2), '');
  const avgStop = (r) => (r.reduce((s, x) => s + x.stopPct, 0) / r.length).toFixed(1);
  o(`Average stop distance: ONE ${avgStop(one)}%, breakout F2 ${avgStop(kBase)}%, pullback F1 ${avgStop(pBase.F1)}%, pullback F2 ${avgStop(pBase.F2)}%.`, '');
  const sims = [['ONE', one, oneAll], ['Breakout F2', kBase, kNo], ['Pullback F2', pBase.F2, p2No], ['Pullback F1', pBase.F1, p1No]];
  o('Equity simulation: risk 1% of realized equity per trade at the stop distance (P&L = 1% × equity × R), at most 10 open, trades in entry order, skipped when 10 are open; entries 2005-01-01 on; equity and drawdown on closed trades only (no mark-to-market).', '');
  o('| Model | Fills | Taken | Skipped | Final equity (x) | CAGR | Max DD (realized) | Longest losing streak | Peak gross exposure (x equity) |', '|---|---|---|---|---|---|---|---|---|');
  J.eq = {};
  for (const [k, base, real] of sims) for (const [fl, rows, nl] of [['close (as researched)', base, false], ['close, no leverage', base, true], ['next open + slippage', real, false]]) {
    const e = eqSim(rows, { noLev: nl }); J.eq[`${k} | ${fl}`] = e;
    o(`| ${k} | ${fl} | ${e.taken} | ${e.skipped} | ${e.final.toFixed(2)} | ${e.cagr.toFixed(1)}% | ${e.dd.toFixed(1)}% | ${e.streak} | ${e.maxGross.toFixed(2)} |`);
  }
  // tie order sensitivity: same-day signals taken in random order (the 10-slot cap skips most trades, so the path matters)
  const qv = (xs, f) => { const a = [...xs].sort((x, y) => x - y), k = (a.length - 1) * f, l = Math.floor(k), h = Math.ceil(k); return a[l] + (a[h] - a[l]) * (k - l); };
  o('', 'Path sensitivity: same-day signals taken in random order, 50 seeds, close fills (p10 / median / p90):', '', '| Model | CAGR | Max DD (realized) | Longest losing streak |', '|---|---|---|---|');
  J.eqSeeds = {};
  for (const [k, base] of sims) {
    const rs = []; for (let s = 1; s <= 50; s++) rs.push(eqSim(base, { rand: rng(s * 7919) }));
    const f = (key, d = 1) => [0.1, 0.5, 0.9].map((x) => qv(rs.map((r) => r[key]), x).toFixed(d)).join(' / ');
    J.eqSeeds[k] = { cagr: f('cagr'), dd: f('dd'), streak: f('streak', 0) };
    o(`| ${k} | ${f('cagr')}% | ${f('dd')}% | ${f('streak', 0)} |`);
  }
  // scratch trades: how much of the WR is near-zero outcomes
  o('', '## Scratch trades (EGX100, close fills)', '', '| Model | Winners ≤ +1% (share of winners) | Trades within ±1% | WR excluding trades within ±1% |', '|---|---|---|---|');
  for (const [k, base] of sims) {
    const w = base.filter((r) => r.pnl > 0), small = w.filter((r) => r.pnl <= 1).length, near = base.filter((r) => Math.abs(r.pnl) < 1), rest = base.filter((r) => Math.abs(r.pnl) >= 1);
    o(`| ${k} | ${small} (${(100 * small / w.length).toFixed(1)}%) | ${near.length} (${(100 * near.length / base.length).toFixed(1)}%) | ${met(rest).wr.toFixed(1)}% |`);
  }
  o('', `<!-- run time ${((Date.now() - t0) / 1000).toFixed(0)} s -->`);
  const text = L.join('\n');
  if (args.out) fs.writeFileSync(args.out, text + '\n');
  if (args.json) fs.writeFileSync(args.json, JSON.stringify(J, null, 1));
  process.stdout.write(text + '\n');
}

// run only as a CLI, so other scripts can import eqSim
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) main().catch((e) => { console.error(e); process.exit(1); });
