// EGX redesign program, track 2 "pullback" (protocol: docs/backtests/2026-12-11-egx-redesign-protocol.md).
// Report: docs/backtests/2026-12-11-rd-pullback.md. A trend-pullback trade designed from scratch: buy weakness inside an
// established uptrend after a turn, stop under the measured pullback low (close-based), partial at the prior swing high,
// the rest protected and trailed on structure.
//
//   node tools/backtest/rd-pullback.mjs --data <egx-div> --measure                    # EGX rhythm on DISCOVERY bars (< 2020)
//   node tools/backtest/rd-pullback.mjs --data <egx-div> --discovery [--ids V01,V02]  # variants, DISCOVERY trades only
//   node tools/backtest/rd-pullback.mjs --data <egx-div> --extra <egx-div-extra> --confirm   # finalists vs ONE, CONFIRM-1/2
//   node tools/backtest/rd-pullback.mjs --data <egx-div> --extra <egx-div-extra> --finalist F1 --symbols-from exam
//        (EXAM entry point for the coordinator; also --symbols-from open|universe or --symbols A,B,C)
//
// Every decision uses data up to the signal bar's close; entry at that close; stops are close-based and filled at the close;
// the target fills only if the high clears it by max(one tick, 0.1%). 0.30% round-trip commission, summed %, one position per
// stock, trades across unadjusted restructurings (spansJump) dropped. Extra stocks: point-in-time liquidity (liquidAt).
// EXAM symbols are loaded ONLY by --finalist with --symbols-from exam.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from './egx100-common.mjs';
import { jumpDays, spansJump } from './standard-report.mjs';
import { loadSymbol, loadMeta, loadIndexBars } from './data.mjs';
import { UNIVERSE } from './scan-core.mjs';
import { prepBo } from './bo-model.mjs';
import { DEFAULT, context, runSet, met, dropTopWinners, rng } from './one-validate.mjs';
import { liquidAt } from './loss-before-target.mjs';
import { splitExtra, CUT } from './research-split.mjs';

const COMM = 0.30;

// ---- series ---------------------------------------------------------------------------------------------------------------------
const smaS = (a, n) => { const o = new Float64Array(a.length).fill(NaN); let s = 0; for (let i = 0; i < a.length; i++) { s += a[i]; if (i >= n) s -= a[i - n]; if (i >= n - 1) o[i] = s / n; } return o; };
export function prepPb(bars, indexBars) {
  const p = prepBo(bars, indexBars);
  p.O = Float64Array.from(bars, (b) => b.open);
  p.sma100 = smaS(p.C, 100);
  return p;
}

// ---- configuration ----------------------------------------------------------------------------------------------------------------
// trend: C > SMA{sma}, SMA{sma} rising over {slope} bars, SMA50 > SMA{sma} (if above50), 126-bar return >= mom %.
// pb: swing high = highest high of the {look} bars before the signal bar, at least {minBars} bars old; pullback low = lowest low
//     since the swing high (up to the signal bar); depth = (swing high - pullback low) / ATR in [dMin, dMax]; the pullback low
//     is at most {lowAge} bars old; turn = close > previous bar's high (turn 'hh') or close > previous close ('up').
// stop: pullback low - buf x ATR, close-based; stop distance in [min, cap] ATR (outside -> clip to the cap / floor at min).
// exit: target = swing high (tgt 'swing', at least minT ATR above entry) or entry + tAtr x ATR (tgt 'atr'); bank fraction at the
//       target; after the target the rest's stop moves to entry (be 't1'); before the target, if beHl, a confirmed higher swing
//       low (pivot, k bars each side, above the pullback low) moves the stop to entry; the rest trails on the latest confirmed
//       pivot low - buf x ATR (trail 'pivot') or on a close < SMA20 (trail 'sma20'); cap maxBars.
export const BASE_CFG = Object.freeze({
  trend: { sma: 200, slope: 20, above50: true, mom: 0 },
  pb: { look: 20, minBars: 2, dMin: 1, dMax: 6, lowAge: 3, turn: 'hh' },
  stop: { buf: 0.25, min: 1, cap: 3 },
  exit: { tgt: 'swing', tAtr: 2, minT: 1, bank: 0.5, be: 't1', beHl: false, trail: 'pivot', pivotK: 3, maxBars: 120 },
});
const merge = (a, b) => { const o = {}; for (const k of Object.keys(a)) o[k] = { ...a[k], ...(b?.[k] || {}) }; return o; };
export const mkCfg = (over) => merge(BASE_CFG, over);

// ---- simulator ----------------------------------------------------------------------------------------------------------------------
export function trendOk(p, i, t) {
  const S = t.sma === 100 ? p.sma100 : p.sma200;
  if (!(p.C[i] > S[i] && S[i] > S[i - t.slope])) return false;
  if (t.above50 && !(p.sma50[i] > S[i])) return false;
  if (t.mom > 0 && !(i >= 126 && 100 * (p.C[i] / p.C[i - 126] - 1) >= t.mom)) return false;
  if (t.closeAbove === 20 && !(p.C[i] > p.sma20[i])) return false; // the turn bar closes back above SMA20 / SMA50
  if (t.closeAbove === 50 && !(p.C[i] > p.sma50[i])) return false;
  if (t.ixUp && !(p.ixC[i] > p.ixS[i])) return false; // EGX30 close > its SMA200 on the signal date
  return true;
}
export function swingAt(p, i, look) {
  let hIdx = -1, sh = -Infinity, low = Infinity;
  for (let k = i - look; k < i; k++) if (p.H[k] >= sh) { sh = p.H[k]; hIdx = k; }
  for (let k = hIdx + 1; k <= i; k++) low = Math.min(low, p.L[k]);
  return { sh, hIdx, low, lIdx: -1, depth: (sh - low) / p.atr[i] };
}
// the pullback state at bar i (null if no qualifying pullback + turn)
export function pullbackAt(p, i, b) {
  const { H, L, C, atr } = p, a = atr[i];
  let hIdx = -1, sh = -Infinity;
  for (let k = i - b.look; k < i; k++) if (H[k] >= sh) { sh = H[k]; hIdx = k; }
  if (hIdx < 0 || i - hIdx < b.minBars) return null;
  let low = Infinity, lIdx = -1;
  for (let k = hIdx + 1; k <= i; k++) if (L[k] <= low) { low = L[k]; lIdx = k; }
  const depth = (sh - low) / a;
  if (!(depth >= b.dMin && depth <= b.dMax)) return null;
  if (i - lIdx > b.lowAge) return null;
  if (b.hl && lIdx === i) return null; // turn bar must itself print a higher low
  const turn = b.turn === 'hh' ? C[i] > H[i - 1] : C[i] > C[i - 1];
  if (!turn) return null;
  return { sh, hIdx, low, lIdx, depth };
}
// rest-stop level at which the whole trade (banked part at the target + rest at this close) still nets +0.1% after commission
export const netLock = (e, tgt, bank) => (e * (1 + (COMM + 0.1) / 100) - bank * tgt) / (1 - bank);
const pivotLowAt = (L, j, k) => { for (let d = 1; d <= k; d++) if (!(L[j] < L[j - d] && L[j] <= L[j + d])) return false; return true; };

export function simPb(sym, p, cfg, opt = {}) {
  const { C, H, L, atr } = p, n = C.length;
  const E = cfg.exit, tick = opt.mintick ?? 0.01, rows = [];
  let busyUntil = -1, flat = 0;
  for (let i = 260; i < n - 2; i++) {
    if (i <= busyUntil) continue;
    if (!(atr[i] / C[i] >= 0.005) || !(p.vol20[i - 1] > 0)) continue;
    if (opt.until && p.bars[i].date >= opt.until) break; // density count / control limited to a period
    if (!trendOk(p, i, cfg.trend)) continue;
    flat++;
    // control: opt.rand/opt.q -> random entry on a trend bar; the 'pullback' is then whatever the last swing high and the low
    // since it are (no depth, age or turn condition), so the same stop/target rules apply
    const pb = opt.rand ? (opt.rand() < opt.q ? swingAt(p, i, cfg.pb.look) : null) : pullbackAt(p, i, cfg.pb);
    if (!pb) continue;
    const a = atr[i], e = C[i];
    let dist = (e - (pb.low - cfg.stop.buf * a)) / a;
    dist = Math.min(cfg.stop.cap, Math.max(cfg.stop.min, dist));
    let stp = e - dist * a;
    const tgt = E.tgt === 'swing' ? Math.max(pb.sh, e + E.minT * a) : e + E.tAtr * a;
    const hitLvl = tgt + Math.max(tick, 0.001 * tgt);
    let tBar = -1, beArmed = false, j = -1, price = NaN, reason = '', hc = e;
    for (let k = i + 1; k < n && k <= i + E.maxBars; k++) {
      if (tBar >= 0 && E.trail === 'chand') stp = Math.max(stp, hc - E.chand * atr[k]); // highest close so far (to k-1) - chand ATR
      hc = Math.max(hc, C[k]);
      // structure updates confirmed at bar k: pivot low at k - pivotK
      const pj = k - E.pivotK;
      if (pj > i && pivotLowAt(L, pj, E.pivotK) && L[pj] > pb.low) {
        if (tBar >= 0 && E.trail === 'pivot') stp = Math.max(stp, L[pj] - cfg.stop.buf * atr[k]);
        if (tBar < 0 && E.beHl) beArmed = true;
      }
      if (beArmed) stp = Math.max(stp, e);
      // optional: after the target, the rest's stop is a resting stop order (fills at min(open, stop) when the low touches it)
      if (tBar >= 0 && k > tBar && E.restIntraday && p.L[k] <= stp) { j = k; price = Math.min(p.O[k], stp); reason = stp >= e ? 'Trail' : 'Stop after target'; break; }
      if (C[k] <= stp) { j = k; price = C[k]; reason = tBar >= 0 ? (stp >= e ? 'Trail' : 'Stop after target') : stp >= e ? 'Breakeven' : 'Stop'; break; }
      if (tBar >= 0 && E.trail === 'sma20' && k > tBar && C[k] < p.sma20[k]) { j = k; price = C[k]; reason = 'Trail'; break; }
      if (k === i + E.maxBars) { j = k; price = C[k]; reason = 'Time'; break; }
      if (tBar < 0 && H[k] >= hitLvl) {
        tBar = k;
        if (E.bank >= 1) { j = k; price = tgt; reason = 'Target'; break; }
        if (E.be === 't1') stp = Math.max(stp, E.lock === 'net' ? netLock(e, tgt, E.bank) : e + (E.lock || 0) * a);
      }
    }
    if (j < 0) break; // ran out of data: trade still open, not counted
    busyUntil = j;
    const px = tBar >= 0 && E.bank < 1 ? E.bank * tgt + (1 - E.bank) * price : price;
    const pnl = 100 * (px / e - 1) - COMM, stopPct = 100 * dist * a / e;
    rows.push({ sym, open: p.bars[i].date, close: p.bars[j].date, t: p.bars[i].time, pnl, R: pnl / stopPct, stopPct, stopAtr: dist,
      tgtAtr: (tgt - e) / a, depth: pb.depth, bars: j - i, reason: tBar >= 0 ? 'Target, then ' + reason : reason, targetHit: tBar >= 0, openIdx: i, closeIdx: j });
  }
  rows.flat = flat; // trend-eligible bars on which the stock was flat
  return rows;
}

// ---- data sets ------------------------------------------------------------------------------------------------------------------------
export function loadList(dir, symbols, indexDir) {
  return { symbols, bars: Object.fromEntries(symbols.map((s) => [s, loadSymbol(s, dir)])), meta: { ...loadMeta(dir) }, indexBars: loadIndexBars(indexDir) };
}
export function loadUniverse(dataDir) { return loadList(dataDir, loadUniverse.symbolsOf(dataDir), dataDir); }
loadUniverse.symbolsOf = (dataDir) => UNIVERSE.filter((s) => fs.existsSync(path.join(dataDir, s + '.csv')));
// OPEN half only (CONFIRM-2). EXAM symbols are never touched here.
export function loadOpen(extraDir, dataDir) { return loadList(extraDir, splitExtra(extraDir).open, dataDir); }
export function prepSet(S) {
  const prep = {}; for (const s of S.symbols) prep[s] = prepPb(S.bars[s], S.indexBars);
  return { prep, jumps: jumpDays(S) };
}
export function runPb(S, P, cfg) {
  const rows = [];
  for (const s of S.symbols) for (const r of simPb(s, P.prep[s], cfg, { mintick: S.meta[s]?.mintick ?? 0.01 })) if (!spansJump(P.jumps, r)) rows.push(r);
  return rows;
}
// random-entry control on DISCOVERY: same trend filter, exits and per-stock density as the signal (q = trades / flat trend bars)
export function randomControl(S, P, cfg, { seeds = 100, rng } = {}) {
  const q = {};
  for (const s of S.symbols) { const r = simPb(s, P.prep[s], cfg, { mintick: S.meta[s]?.mintick ?? 0.01, until: CUT }); q[s] = r.flat ? r.length / r.flat : 0; }
  const out = [];
  for (let seed = 1; seed <= seeds; seed++) {
    const rows = [];
    S.symbols.forEach((s, k) => { for (const r of simPb(s, P.prep[s], cfg, { mintick: S.meta[s]?.mintick ?? 0.01, until: CUT, q: q[s], rand: rng(seed * 7919 + k * 104729) })) if (!spansJump(P.jumps, r)) rows.push(r); });
    out.push(mx(discovery(rows)));
  }
  return out;
}
export const discovery = (rows) => rows.filter((r) => r.open < CUT);
export const confirm1 = (rows) => rows.filter((r) => r.open >= CUT);
export const liquidRows = (S, rows) => rows.filter((r) => liquidAt(S.bars[r.sym], r.openIdx));

// ---- metrics, gate, formatting ------------------------------------------------------------------------------------------------------------
export function mx(rows) {
  const m = met(rows), losers = rows.filter((r) => r.pnl <= 0), per = {};
  for (const r of rows) per[r.sym] = (per[r.sym] || 0) + r.pnl;
  const traded = Object.keys(per);
  return { ...m, avgLoss: m.lost ? m.loss / m.lost : 0, top5: met(dropTopWinners(rows)).net,
    stocks: traded.length, profStocks: traded.filter((s) => per[s] > 0).length, profShare: traded.length ? 100 * traded.filter((s) => per[s] > 0).length / traded.length : 0,
    stopShare: m.lost ? 100 * losers.filter((r) => r.reason === 'Stop').length / m.lost : 0 };
}
// protocol pass gate, finalist v vs ONE b on the same set; rule 7 only on CONFIRM-2
export function gate(b, v, isC2) {
  const r = {
    r1: v.wr >= 65,
    r2: -v.loss <= -b.loss && -v.avgLoss <= -b.avgLoss,
    r3: v.streak <= b.streak && v.dd >= b.dd,
    r4: v.top5 >= b.top5,
    r5: v.pf >= b.pf,
    r6: v.n >= 0.5 * b.n,
    r7: isC2 ? v.profShare >= 60 : true,
  };
  const core = r.r1 && r.r2 && r.r3 && r.r7, all = core && r.r4 && r.r5 && r.r6;
  return { ...r, verdict: all ? 'PASS' : core ? 'PROMISING' : 'FAIL' };
}
export const GATE_TEXT = { r1: 'WR ≥ 65%', r2: 'total & avg loss ≤ ONE', r3: 'streak ≤, DD not deeper', r4: 'net w/o top 5% ≥ ONE', r5: 'PF ≥ ONE', r6: 'trades ≥ 50% of ONE', r7: 'C2: ≥ 60% stocks profitable' };

const fi = (x) => Math.round(x).toLocaleString('en-US');
const sg = (x, d = 0) => (x >= 0 ? '+' : '-') + (d ? Math.abs(x).toFixed(d) : fi(Math.abs(x)));
function cols(m) {
  return [
    ['Trades', fi(m.n), m.n, 0], ['W / L', `${fi(m.wins)} / ${fi(m.lost)}`, 0, 0],
    ['WR', m.wr.toFixed(1) + '%', +m.wr.toFixed(1), 1], ['PF', m.pf.toFixed(2), +m.pf.toFixed(2), 1],
    ['Total Win', sg(m.win) + '%', Math.round(m.win), 1], ['Total Loss', sg(m.loss) + '%', Math.round(m.loss), 1],
    ['Net', sg(m.net) + '%', Math.round(m.net), 1], ['Avg Loss', sg(m.avgLoss, 2) + '%', +m.avgLoss.toFixed(2), 1],
    ['Avg R', sg(m.avgR, 2), +m.avgR.toFixed(2), 1], ['Streak', String(m.streak), m.streak, -1], ['Max DD', sg(m.dd) + '%', Math.round(m.dd), 1],
    ['Net w/o top 5%', sg(m.top5) + '%', Math.round(m.top5), 1],
  ];
}
export const HEAD = (first) => [`| ${first} | ` + cols(mx([])).map((c) => c[0]).join(' | ') + ' |', '| :--- |' + ' :---: |'.repeat(cols(mx([])).length)];
export const plain = (label, m) => `| ${label} | ` + cols(m).map((c) => c[1]).join(' | ') + ' |';
const mark = (o, nv, dir) => (dir === 0 || o === nv ? '' : (nv - o) * dir > 0 ? ' 🟢⬆' : ' 🔴⬇');
export const cmp = (label, b, v) => `| ${label} | ` + cols(b).map((c, k) => { const x = cols(v)[k]; return c[1] === x[1] ? x[1] : `${c[1]} → **${x[1]}**${mark(c[2], x[2], c[3])}`; }).join(' | ') + ' |';

// ---- rhythm measurement (DISCOVERY bars only) -----------------------------------------------------------------------------------------
const q = (xs, f) => { if (!xs.length) return NaN; const a = [...xs].sort((x, y) => x - y), k = (a.length - 1) * f, lo = Math.floor(k), hi = Math.ceil(k); return a[lo] + (a[hi] - a[lo]) * (k - lo); };
export function measure(S, P, o, { look = 20, horizon = 60, trend = BASE_CFG.trend } = {}) {
  const eps = [], turns = [];
  for (const s of S.symbols) {
    const p = P.prep[s], { H, L, C, atr } = p, n = C.length;
    const end = p.bars.findIndex((b) => b.date >= CUT), stop = end < 0 ? n : end; // bars before 2020 only
    for (let h = 260; h < stop - 1; h++) {
      // episode: bar h makes a new {look}-bar high inside an uptrend
      let mxH = -Infinity; for (let k = h - look; k < h; k++) mxH = Math.max(mxH, H[k]);
      if (!(H[h] > mxH) || !trendOk(p, h, trend) || !(atr[h] > 0)) continue;
      if (H[h + 1] > H[h]) continue; // the swing high is the last bar before the decline starts
      let low = Infinity, lIdx = -1, res = -1, brokeTrend = false;
      for (let k = h + 1; k < Math.min(stop, h + 1 + horizon); k++) {
        if (H[k] > H[h]) { res = k; break; }
        if (L[k] < low) { low = L[k]; lIdx = k; }
        if (C[k] < p.sma200[k]) brokeTrend = true;
      }
      if (lIdx < 0) continue;
      eps.push({ dAtr: (H[h] - low) / atr[h], dPct: 100 * (H[h] - low) / H[h], dur: lIdx - h, rec: res > 0 ? res - lIdx : null, resumed: res > 0, brokeTrend });
      // causal turn events inside this episode: first close > prior high after the decline (up to the resumption)
      let lo2 = Infinity;
      for (let t = h + 2; t < Math.min(stop, h + 1 + horizon) && (res < 0 || t < res); t++) {
        lo2 = Math.min(lo2, L[t - 1], L[t]);
        if (!(C[t] > H[t - 1])) continue;
        const st = lo2 - 0.25 * atr[t], sAtr = (C[t] - st) / atr[t], tAtr = (H[h] - C[t]) / atr[t], dep = (H[h] - lo2) / atr[t];
        let out = 'none';
        for (let k = t + 1; k < Math.min(n, t + 61); k++) { if (C[k] <= st) { out = 'broke'; break; } if (H[k] > H[h]) { out = 'held'; break; } }
        turns.push({ dep, sAtr, tAtr, out });
        break;
      }
    }
  }
  const row = (lab, xs) => `| ${lab} | ${q(xs, 0.1).toFixed(2)} | ${q(xs, 0.25).toFixed(2)} | ${q(xs, 0.5).toFixed(2)} | ${q(xs, 0.75).toFixed(2)} | ${q(xs, 0.9).toFixed(2)} |`;
  o(`### Pullbacks after a new ${look}-bar high in an uptrend (C > rising SMA200, SMA50 > SMA200), DISCOVERY bars (< ${CUT})`, '');
  o(`${fi(eps.length)} episodes in ${S.symbols.length} stocks. Episode = the decline from the swing-high bar until a higher high (or ${horizon} bars).`, '');
  o('| Measure | p10 | p25 | median | p75 | p90 |', '|---|---|---|---|---|---|');
  o(row('Depth, ATR', eps.map((e) => e.dAtr)), row('Depth, %', eps.map((e) => e.dPct)), row('Bars high → low', eps.map((e) => e.dur)), row('Bars low → new high (resumed only)', eps.filter((e) => e.resumed).map((e) => e.rec)), '');
  const res = eps.filter((e) => e.resumed).length, bt = eps.filter((e) => e.brokeTrend).length;
  o(`Resumed (new high within ${horizon} bars): ${(100 * res / eps.length).toFixed(1)}%. Closed below SMA200 during the pullback: ${(100 * bt / eps.length).toFixed(1)}%.`, '');
  o('Resumption rate by depth:', '', '| Depth (ATR) | Episodes | Resumed |', '|---|---|---|');
  const bk = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 6], [6, 99]];
  for (const [a, b] of bk) { const g = eps.filter((e) => e.dAtr >= a && e.dAtr < b); o(`| ${a}–${b === 99 ? '∞' : b} | ${fi(g.length)} | ${g.length ? (100 * g.filter((e) => e.resumed).length / g.length).toFixed(1) : '-'}% |`); }
  o('', `### Does the pullback low hold? First turn (close > prior bar's high) in each episode; stop = pullback low − 0.25 ATR (close-based), target = the swing high, ${60} bars`, '');
  o('| Depth at turn (ATR) | Turns | Held (swing high first) | Broke (stop first) | Neither | Median stop dist (ATR) | Median target dist (ATR) | Break-even WR S/(S+T) |', '|---|---|---|---|---|---|---|---|');
  for (const [a, b] of bk) {
    const g = turns.filter((e) => e.dep >= a && e.dep < b); if (!g.length) continue;
    const ms = q(g.map((e) => e.sAtr), 0.5), mt = q(g.map((e) => e.tAtr), 0.5);
    o(`| ${a}–${b === 99 ? '∞' : b} | ${fi(g.length)} | ${(100 * g.filter((e) => e.out === 'held').length / g.length).toFixed(1)}% | ${(100 * g.filter((e) => e.out === 'broke').length / g.length).toFixed(1)}% | ${(100 * g.filter((e) => e.out === 'none').length / g.length).toFixed(1)}% | ${ms.toFixed(2)} | ${mt.toFixed(2)} | ${(100 * ms / (ms + mt)).toFixed(1)}% |`);
  }
  o('');
  return { eps: eps.length, turns: turns.length };
}

// ---- variants (DISCOVERY log) and finalists --------------------------------------------------------------------------------------------
// Each variant is an override of BASE_CFG. Appended in the order they were tried; never edited after being run.
export const VARIANTS = [
  { id: 'V01', note: 'base: SMA200 trend, 20-bar swing, depth 1–6 ATR, turn close>prior high, stop low−0.25ATR [1,3], ½ at swing high, BE after T1, pivot trail', over: {} },
  { id: 'V02', note: 'V01 + depth 1–3 ATR (measured: highest hold rate)', over: { pb: { dMax: 3 } } },
  { id: 'V03', note: 'V02 + target = swing high exactly (no 1-ATR floor)', over: { pb: { dMax: 3 }, exit: { minT: 0 } } },
  { id: 'V04', note: 'V02 + stop floor 1.5 ATR', over: { pb: { dMax: 3 }, stop: { min: 1.5 } } },
  { id: 'V05', note: 'V02 + 126-bar return ≥ 20%', over: { pb: { dMax: 3 }, trend: { mom: 20 } } },
  { id: 'V06', note: 'V02 + stop buffer 0.5 ATR', over: { pb: { dMax: 3 }, stop: { buf: 0.5 } } },
  { id: 'V07', note: 'V02 + bank 1/3 at target', over: { pb: { dMax: 3 }, exit: { bank: 1 / 3 } } },
  { id: 'V08', note: 'V06 + after target the rest stop = entry + 0.25 ATR (lock the win)', over: { pb: { dMax: 3 }, stop: { buf: 0.5 }, exit: { lock: 0.25 } } },
  { id: 'V09', note: 'V06 + stop floor 2.0 ATR', over: { pb: { dMax: 3 }, stop: { buf: 0.5, min: 2 } } },
  { id: 'V10', note: 'V06 + turn bar must print a higher low (low > pullback low)', over: { pb: { dMax: 3, hl: true }, stop: { buf: 0.5 } } },
  { id: 'V11', note: 'V08 + V09 + V10 (lock 0.25, floor 2.0, higher-low turn)', over: { pb: { dMax: 3, hl: true }, stop: { buf: 0.5, min: 2 }, exit: { lock: 0.25 } } },
  { id: 'V12', note: 'V11 + rest trails on close < SMA20 instead of pivot lows', over: { pb: { dMax: 3, hl: true }, stop: { buf: 0.5, min: 2 }, exit: { lock: 0.25, trail: 'sma20' } } },
  { id: 'V13', note: 'V11 + bank 1/3 at target', over: { pb: { dMax: 3, hl: true }, stop: { buf: 0.5, min: 2 }, exit: { lock: 0.25, bank: 1 / 3 } } },
  { id: 'V14', note: 'V11 + pivot trail with 5 bars each side (wider swing structure)', over: { pb: { dMax: 3, hl: true }, stop: { buf: 0.5, min: 2 }, exit: { lock: 0.25, pivotK: 5 } } },
  { id: 'V15', note: 'V11 + rest trails on highest close − 3 ATR (volatility trail)', over: { pb: { dMax: 3, hl: true }, stop: { buf: 0.5, min: 2 }, exit: { lock: 0.25, trail: 'chand', chand: 3 } } },
  { id: 'V16', note: 'V11 + cap 250 bars (long-running trades)', over: { pb: { dMax: 3, hl: true }, stop: { buf: 0.5, min: 2 }, exit: { lock: 0.25, maxBars: 250 } } },
  { id: 'V17', note: 'V11 but after target the rest stop = the level where the whole trade nets +0.1% (net lock) instead of entry + 0.25 ATR', over: { pb: { dMax: 3, hl: true }, stop: { buf: 0.5, min: 2 }, exit: { lock: 'net' } } },
  { id: 'V18', note: 'V17 + bank 1/3', over: { pb: { dMax: 3, hl: true }, stop: { buf: 0.5, min: 2 }, exit: { lock: 'net', bank: 1 / 3 } } },
  { id: 'V19', note: 'V11 + turn bar closes above SMA50', over: { pb: { dMax: 3, hl: true }, stop: { buf: 0.5, min: 2 }, exit: { lock: 0.25 }, trend: { closeAbove: 50 } } },
  { id: 'V20', note: 'V11 + EGX30 above its SMA200 (pullbacks only in a healthy market)', over: { pb: { dMax: 3, hl: true }, stop: { buf: 0.5, min: 2 }, exit: { lock: 0.25 }, trend: { ixUp: true } } },
  { id: 'V21', note: 'V11 + turn bar closes above SMA20', over: { pb: { dMax: 3, hl: true }, stop: { buf: 0.5, min: 2 }, exit: { lock: 0.25 }, trend: { closeAbove: 20 } } },
  { id: 'V22', note: 'V11 + close above SMA50 + EGX30 above SMA200', over: { pb: { dMax: 3, hl: true }, stop: { buf: 0.5, min: 2 }, exit: { lock: 0.25 }, trend: { closeAbove: 50, ixUp: true } } },
  { id: 'V23', note: 'V22 + depth from 0.5 ATR (more trades)', over: { pb: { dMin: 0.5, dMax: 3, hl: true }, stop: { buf: 0.5, min: 2 }, exit: { lock: 0.25 }, trend: { closeAbove: 50, ixUp: true } } },
  { id: 'V24', note: 'V22 with the trend on SMA100 (rising, close above, SMA50 above) instead of SMA200', over: { pb: { dMax: 3, hl: true }, stop: { buf: 0.5, min: 2 }, exit: { lock: 0.25 }, trend: { sma: 100, closeAbove: 50, ixUp: true } } },
  { id: 'V25', note: 'V22 + target floor 1.5 ATR (target = max(swing high, entry + 1.5 ATR))', over: { pb: { dMax: 3, hl: true }, stop: { buf: 0.5, min: 2 }, exit: { lock: 0.25, minT: 1.5 }, trend: { closeAbove: 50, ixUp: true } } },
  { id: 'V26', note: 'V22 + bank 1/3', over: { pb: { dMax: 3, hl: true }, stop: { buf: 0.5, min: 2 }, trend: { closeAbove: 50, ixUp: true }, exit: { lock: 0.25, bank: 1 / 3 } } },
  { id: 'V27', note: 'V26 + after the target the rest stop is a resting stop order (low touches it, fill min(open, stop))', over: { pb: { dMax: 3, hl: true }, stop: { buf: 0.5, min: 2 }, trend: { closeAbove: 50, ixUp: true }, exit: { lock: 0.25, bank: 1 / 3, restIntraday: true } } },
  { id: 'V28', note: 'V22 + after the target the rest stop is a resting stop order', over: { pb: { dMax: 3, hl: true }, stop: { buf: 0.5, min: 2 }, trend: { closeAbove: 50, ixUp: true }, exit: { lock: 0.25, restIntraday: true } } },
  { id: 'V29', note: 'V22 neighbour: stop floor 1.75 ATR', over: { pb: { dMax: 3, hl: true }, stop: { buf: 0.5, min: 1.75 }, trend: { closeAbove: 50, ixUp: true }, exit: { lock: 0.25 } } },
  { id: 'V30', note: 'V22 neighbour: depth up to 3.5 ATR', over: { pb: { dMax: 3.5, hl: true }, stop: { buf: 0.5, min: 2 }, trend: { closeAbove: 50, ixUp: true }, exit: { lock: 0.25 } } },
  { id: 'V31', note: 'V22 neighbour: swing high over 30 bars', over: { pb: { look: 30, dMax: 3, hl: true }, stop: { buf: 0.5, min: 2 }, trend: { closeAbove: 50, ixUp: true }, exit: { lock: 0.25 } } },
  { id: 'V32', note: 'V22 neighbour: lock entry + 0.5 ATR', over: { pb: { dMax: 3, hl: true }, stop: { buf: 0.5, min: 2 }, trend: { closeAbove: 50, ixUp: true }, exit: { lock: 0.5 } } },
  { id: 'V33', note: 'V26 + lock entry + 0.5 ATR', over: { pb: { dMax: 3, hl: true }, stop: { buf: 0.5, min: 2 }, trend: { closeAbove: 50, ixUp: true }, exit: { lock: 0.5, bank: 1 / 3 } } },
];
// Finalists, chosen on DISCOVERY only and committed before CONFIRM-1/2 were computed (see the report).
export const FINALISTS = Object.freeze({
  F1: { from: 'V22', name: 'Pullback, half at the swing high', over: VARIANTS.find((v) => v.id === 'V22').over },
  F2: { from: 'V33', name: 'Pullback, third at the swing high', over: VARIANTS.find((v) => v.id === 'V33').over },
});
export const finalistCfg = (id) => { const F = FINALISTS[id]; if (!F) throw new Error(`unknown finalist ${id} (F1, F2)`); return mkCfg(F.over); };

// Run ONE and a finalist on one set. kind: 'universe' (EGX30/EGX70, no liquidity filter) or 'extra' (point-in-time liquidity).
// period: 'all' | 'discovery' | 'confirm1'. Returns { one, fin } as metric objects plus the rows.
export function runFinalistOnSet(S, id, { kind = 'extra', period = 'all' } = {}) {
  const P = prepSet(S), X = context(S);
  const per = period === 'discovery' ? discovery : period === 'confirm1' ? confirm1 : (r) => r;
  const filt = kind === 'extra' ? (rows) => liquidRows(S, rows) : (rows) => rows;
  const oneRows = per(filt(runSet(S, X, DEFAULT).rows)), finRows = per(filt(runPb(S, P, finalistCfg(id))));
  return { one: mx(oneRows), fin: mx(finRows), oneRows, finRows };
}
// EXAM entry point for the coordinator: symbols-from 'exam' | 'open' | 'universe' or an explicit list
export function symbolsFor(from, list, dataDir, extraDir) {
  if (list) {
    const syms = String(list).split(',').map((s) => s.trim()).filter(Boolean);
    const inU = syms.every((s) => fs.existsSync(path.join(dataDir, s + '.csv')));
    return { dir: inU ? dataDir : extraDir, symbols: syms, kind: inU ? 'universe' : 'extra' };
  }
  if (from === 'universe') return { dir: dataDir, symbols: loadUniverse.symbolsOf(dataDir), kind: 'universe' };
  if (from === 'open') return { dir: extraDir, symbols: splitExtra(extraDir).open, kind: 'extra' };
  if (from === 'exam') return { dir: extraDir, symbols: splitExtra(extraDir).exam, kind: 'extra' };
  throw new Error('--symbols-from exam|open|universe or --symbols A,B');
}
function gateTable(o, rowsBySet) {
  o(`| Finalist | Set | ${Object.values(GATE_TEXT).join(' | ')} | Verdict |`, '|---|---|' + '---|'.repeat(Object.keys(GATE_TEXT).length + 1));
  for (const x of rowsBySet) o(`| ${x.id} | ${x.set} | ${Object.keys(GATE_TEXT).map((k) => (x.g[k] ? '✅' : '❌')).join(' | ')} | **${x.g.verdict}** |`);
}
function yearTable(o, label, oneRows, finRows) {
  const ys = [...new Set([...oneRows, ...finRows].map((r) => r.open.slice(0, 4)))].sort();
  const c = (m) => `${m.n} / ${m.wr.toFixed(1)}% / ${m.pf.toFixed(2)} / ${sg(m.loss)} / ${sg(m.net)}`;
  o(`${label} — per entry year (trades / WR / PF / total loss / net):`, '', '| Year | ONE | Finalist |', '|---|---|---|');
  for (const y of ys) o(`| ${y} | ${c(mx(oneRows.filter((r) => r.open.startsWith(y))))} | ${c(mx(finRows.filter((r) => r.open.startsWith(y))))} |`);
  o('');
}

// ---- main -------------------------------------------------------------------------------------------------------------------------------
function main() {
  const args = parseArgs(), t0 = Date.now();
  const dataDir = path.resolve(args.data || 'data/egx-div'), extraDir = path.resolve(args.extra || path.join(path.dirname(dataDir), 'egx-div-extra'));
  const L = [], o = (...s) => L.push(...(s.length ? s : ['']));
  if (args.measure) {
    const S = loadUniverse(dataDir), P = prepSet(S);
    measure(S, P, o);
  } else if (args.discovery) {
    const S = loadUniverse(dataDir), P = prepSet(S), X = context(S);
    const one = mx(discovery(runSet(S, X, DEFAULT).rows));
    const ids = args.ids ? String(args.ids).split(',') : VARIANTS.map((v) => v.id);
    o(`## DISCOVERY (EGX30/EGX70, trades opened before ${CUT})`, '', ...HEAD('ONE → variant'), plain('ONE (reference)', one));
    const J = {};
    for (const v of VARIANTS.filter((x) => ids.includes(x.id))) {
      const rows = discovery(runPb(S, P, mkCfg(v.over))), m = mx(rows);
      J[v.id] = { note: v.note, over: v.over, m, stopAtrMed: q(rows.map((r) => r.stopAtr), 0.5), tgtHit: 100 * rows.filter((r) => r.targetHit).length / (rows.length || 1) };
      o(cmp(`${v.id}`, one, m));
    }
    o('', '| Id | Rule change | Median stop (ATR) | Target hit % | Avg loss % | Stocks profitable |', '|---|---|---|---|---|---|');
    for (const [id, x] of Object.entries(J)) o(`| ${id} | ${x.note} | ${x.stopAtrMed.toFixed(2)} | ${x.tgtHit.toFixed(1)}% | ${sg(x.m.avgLoss, 2)} | ${x.m.profStocks}/${x.m.stocks} |`);
    if (args.json) fs.writeFileSync(args.json, JSON.stringify({ one, variants: J }, null, 1));
    if (args.random) {
      o('', `### Random-entry control (DISCOVERY): same trend filter, stop/target/exit rules and per-stock density; ${+args.random} seeds`, '');
      o('| Finalist | Actual WR | Random WR p5 / median / p95 | Actual PF | Random PF median | Actual total loss | Random total loss median | Actual streak | Random streak median |', '|---|---|---|---|---|---|---|---|---|');
      for (const [id, F] of Object.entries(FINALISTS)) {
        const cfg = mkCfg(F.over), m = mx(discovery(runPb(S, P, cfg))), rs = randomControl(S, P, cfg, { seeds: +args.random, rng });
        const Q = (k, f) => q(rs.map((x) => x[k]), f);
        o(`| ${id} (${F.from}) | ${m.wr.toFixed(1)}% | ${Q('wr', 0.05).toFixed(1)} / ${Q('wr', 0.5).toFixed(1)} / ${Q('wr', 0.95).toFixed(1)}% | ${m.pf.toFixed(2)} | ${Q('pf', 0.5).toFixed(2)} | ${sg(m.loss)}% | ${sg(Q('loss', 0.5))}% | ${m.streak} | ${Q('streak', 0.5)} |`);
      }
    }
  } else if (args.confirm) {
    // CONFIRM-1 (EGX30/EGX70, opened 2020+) and CONFIRM-2 (OPEN extras, point-in-time liquid); ONE on the same sets
    const U = loadUniverse(dataDir), E = loadOpen(extraDir, dataDir), J = {}, G = [];
    for (const id of Object.keys(FINALISTS)) {
      const c1 = runFinalistOnSet(U, id, { kind: 'universe', period: 'confirm1' }), c2 = runFinalistOnSet(E, id, { kind: 'extra' });
      J[id] = { c1: { one: c1.one, fin: c1.fin, gate: gate(c1.one, c1.fin, false) }, c2: { one: c2.one, fin: c2.fin, gate: gate(c2.one, c2.fin, true) } };
      o(`## ${id} (${FINALISTS[id].from}): ${FINALISTS[id].name}`, '', ...HEAD('Set: ONE → finalist'), cmp(`CONFIRM-1 (EGX30/EGX70, ${CUT} on)`, c1.one, c1.fin), cmp(`CONFIRM-2 (OPEN extras, liquid, ${E.symbols.length} stocks)`, c2.one, c2.fin), '');
      o(`Stocks traded / net-profitable — CONFIRM-1: ONE ${c1.one.profStocks}/${c1.one.stocks}, ${id} ${c1.fin.profStocks}/${c1.fin.stocks}; CONFIRM-2: ONE ${c2.one.profStocks}/${c2.one.stocks} (${c2.one.profShare.toFixed(1)}%), ${id} ${c2.fin.profStocks}/${c2.fin.stocks} (${c2.fin.profShare.toFixed(1)}%).`, '');
      yearTable(o, `${id} CONFIRM-1`, c1.oneRows, c1.finRows); yearTable(o, `${id} CONFIRM-2`, c2.oneRows, c2.finRows);
      G.push({ id, set: 'CONFIRM-1', g: J[id].c1.gate }, { id, set: 'CONFIRM-2', g: J[id].c2.gate });
    }
    o('## Pass gate (protocol, vs ONE on the same set)', ''); gateTable(o, G);
    o('', ...Object.keys(FINALISTS).map((id) => { const a = J[id].c1.gate.verdict, b = J[id].c2.gate.verdict, v = a === 'FAIL' || b === 'FAIL' ? 'FAIL' : a === 'PASS' && b === 'PASS' ? 'PASS' : 'PROMISING'; return `- **${id}: ${v}** (CONFIRM-1 ${a}, CONFIRM-2 ${b})`; }));
    if (args.json) fs.writeFileSync(args.json, JSON.stringify(J, null, 1));
  } else if (args.finalist) {
    // EXAM entry point (coordinator only for --symbols-from exam). Runs ONE and the finalist on the given symbols.
    const id = String(args.finalist), sel = symbolsFor(args['symbols-from'], args.symbols, dataDir, extraDir);
    const S = loadList(sel.dir, sel.symbols, dataDir), period = args.period || 'all';
    const r = runFinalistOnSet(S, id, { kind: sel.kind, period }), g = gate(r.one, r.fin, sel.kind === 'extra');
    o(`## ${id} (${FINALISTS[id].from}) on ${args.symbols ? 'the given list' : args['symbols-from']} (${sel.symbols.length} stocks, ${sel.kind === 'extra' ? 'point-in-time liquid entries' : 'no liquidity filter'}, period ${period})`, '');
    o(...HEAD('ONE → finalist'), plain('ONE', r.one), cmp(id, r.one, r.fin), '');
    o(`Stocks traded / net-profitable: ONE ${r.one.profStocks}/${r.one.stocks}, ${id} ${r.fin.profStocks}/${r.fin.stocks} (${r.fin.profShare.toFixed(1)}%).`, '');
    gateTable(o, [{ id, set: args['symbols-from'] || 'list', g }]);
    if (args.json) fs.writeFileSync(args.json, JSON.stringify({ id, symbols: sel.symbols.length, one: r.one, fin: r.fin, gate: g }, null, 1));
  } else throw new Error('use --measure | --discovery | --confirm | --finalist');
  o('', `<!-- run time ${((Date.now() - t0) / 1000).toFixed(0)} s -->`);
  const text = L.join('\n');
  if (args.out) fs.writeFileSync(args.out, text + '\n');
  process.stdout.write(text + '\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) main();
