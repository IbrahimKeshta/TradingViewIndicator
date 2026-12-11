// Recent-performance diagnostic for breakout F2 and ONE (2025-2026): model break or market regime?
// Informational, not a gate. Report: docs/backtests/2026-12-11-f2-round2-review.md (Part 2).
//
//   node tools/backtest/r2-recent.mjs --data G:/tradingViewIndicator/data/egx-div [--out f.md] [--json f.json]
//
// Universe: EGX100 (data/egx-div UNIVERSE), point-in-time liquid entries (liquidAt), spansJump trades dropped. No extra stocks
// are loaded (so no EXAM symbol is ever read).
// Models: ONE = one-validate.mjs simOne logic (3/3/20/120, BO|PB|TR); F2 = rd-breakout.mjs FINALISTS.F2 (simBk / rd-audit simBkX).
// Fills: base = signal-close entry, no slippage (ONE target on touch; F2 target buffered as in simBk);
//        real = next-open entry + 0.1%/0.2% slippage per side (+ ONE target buffer max(tick, 0.1%)).
// Difference to the library simulators: a trade still open at the data end is kept as an OPEN row and the stock stays busy
// (the library sims drop it and keep scanning, so they can take a later, overlapping signal on the same stock near the end).
// Closed rows are checked against runSet / runBk / simBkX; differences are reported.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from './egx100-common.mjs';
import { spansJump } from './standard-report.mjs';
import { loadEgx100 } from './win-loss-search.mjs';
import { DEFAULT, context, runSet, met, slipFor, rng } from './one-validate.mjs';
import { liquidAt } from './loss-before-target.mjs';
import { ONE_CFG } from './bo-model.mjs';
import * as BK from './rd-breakout.mjs';

const COMM = 0.30, BANK = ONE_CFG.bank;
const F2CFG = BK.mk(BK.FINALISTS.F2.cfg);

// ---- ONE (copy of simOne, mode BO|PB|TR, default params) with OPEN rows --------------------------------------------------------
export function simOneO(sym, p, ict, opt = {}) {
  const { tAtr, sAtr, sma, look } = DEFAULT, N = 120;
  const C = p.C, H = p.H, n = C.length, hi = p.hiN[look], trail = p.smaN[sma];
  const slip = opt.slip ? slipFor(sym) / 100 : 0, tick = opt.mintick ?? 0.01;
  const boHit = (k) => k >= 2 && C[k] > hi[k - 1] && C[k - 1] <= hi[k - 2];
  const signal = (i) => (boHit(i) ? 'BO' : ict?.PB?.has(i) ? 'PB' : ict?.TR?.has(i) ? 'TR' : null);
  const exitAt = (i0, e, stp, tgt) => {
    const hitLvl = opt.tgtBuf ? tgt + Math.max(tick, 0.001 * tgt) : tgt;
    const rest = (j0) => {
      if (j0 >= i0 + N) return { j: j0, price: C[j0], reason: 'Time' };
      for (let i = j0 + 1; i < n && i <= i0 + N; i++) {
        const out = i > i0 + 3 && C[i] < trail[i];
        if (C[i] <= stp || out || i === i0 + N) return { j: i, price: C[i], reason: C[i] <= stp ? 'Stop' : out ? 'Trail' : 'Time' };
      }
      return null;
    };
    for (let i = i0 + 1; i < n && i <= i0 + N; i++) {
      if (C[i] <= stp) return { j: i, price: C[i], reason: 'Stop' };
      if (H[i] >= hitLvl) { const r = rest(i); return r ? { j: r.j, price: BANK * tgt + (1 - BANK) * r.price, tBar: i, reason: 'Target, then ' + r.reason } : { open: true, tBar: i, mark: BANK * tgt + (1 - BANK) * C[n - 1] }; }
      if (i === i0 + N) return { j: i, price: C[i], reason: 'Time' };
    }
    return { open: true, mark: C[n - 1] };
  };
  const rows = [];
  let busyUntil = -1;
  for (let i = 260; i < n - 2; i++) {
    if (i <= busyUntil) continue;
    if (!(p.atr[i] / C[i] >= 0.005) || !(p.vol20[i - 1] > 0)) continue;
    const src = signal(i);
    if (!src) continue;
    const a = p.atr[i], e = opt.nextOpen ? p.O[i + 1] : C[i];
    if (!(e > 0)) continue;
    const stp = e - sAtr * a, tgt = e + tAtr * a;
    const x = exitAt(i, e, stp, tgt);
    const stopPct = 100 * (e - stp) / e;
    if (x.open) {
      const pnl = 100 * ((x.mark * (1 - slip)) / (e * (1 + slip)) - 1) - COMM;
      rows.push({ sym, open: p.bars[i].date, close: null, isOpen: true, t: p.bars[i].time, pnl, R: pnl / stopPct, stopPct, src, reason: x.tBar ? 'open (target hit)' : 'open', openIdx: i, closeIdx: n - 1 });
      break;
    }
    busyUntil = x.j;
    const pnl = 100 * ((x.price * (1 - slip)) / (e * (1 + slip)) - 1) - COMM;
    rows.push({ sym, open: p.bars[i].date, close: p.bars[x.j].date, t: p.bars[i].time, pnl, R: pnl / stopPct, stopPct, src, reason: x.reason, openIdx: i, closeIdx: x.j });
  }
  return rows;
}

// ---- F2 (copy of rd-audit simBkX for FINALISTS.F2) with OPEN rows ---------------------------------------------------------------
export function simF2O(sym, p, opt = {}) {
  BK.prepRd(p);
  p.O ||= Float64Array.from(p.bars, (b) => b.open);
  const cfg = F2CFG, { C, H, O } = p, n = C.length, tick = opt.mintick ?? 0.01, N = cfg.cap, slip = opt.slip ? slipFor(sym) / 100 : 0;
  const trailS = p.sma20;
  const exitAt = (i0, e, stp0, tgt) => {
    const hitLvl = tgt + Math.max(tick, 0.001 * tgt);
    let stp = stp0, tBar = -1;
    for (let i = i0 + 1; i < n && i <= i0 + N; i++) {
      if (tBar < 0) {
        if (C[i] <= stp) return { j: i, price: C[i], reason: 'Stop' };
        if (H[i] >= hitLvl) {
          tBar = i;
          stp = Math.max(stp, e * (1 + COMM / 100));
          if (i === i0 + N) return { j: i, price: cfg.bank * tgt + (1 - cfg.bank) * C[i], tBar, reason: 'Target, then Time' };
          continue;
        }
        if (i === i0 + N) return { j: i, price: C[i], reason: 'Time' };
      } else {
        const out = i > i0 + 3 && C[i] < trailS[i];
        if (C[i] <= stp || out || i === i0 + N) return { j: i, price: cfg.bank * tgt + (1 - cfg.bank) * C[i], tBar, reason: 'Target, then ' + (C[i] <= stp ? (stp >= e ? 'Breakeven' : 'Stop') : out ? 'Trail' : 'Time') };
      }
    }
    return { open: true, tBar, mark: tBar >= 0 ? cfg.bank * tgt + (1 - cfg.bank) * C[n - 1] : C[n - 1] };
  };
  const rows = [];
  let busyUntil = -1;
  for (let i = 260; i < n - 2; i++) {
    if (i <= busyUntil) continue;
    if (!(p.atr[i] / C[i] >= 0.005) || !(p.vol20[i - 1] > 0)) continue;
    if (!BK.isBo(p, i, cfg.look) || !BK.passBase(BK.baseAt(p, i, cfg.look), cfg.base)) continue;
    const a = p.atr[i], e = opt.nextOpen ? O[i + 1] : C[i];
    if (!(e > 0)) continue;
    const stp = BK.stopFor(p, i, cfg, e, a, null);
    if (stp == null) continue;
    const risk = e - stp, tgt = e + cfg.tgt.R * risk, stopPct = 100 * risk / e;
    const x = exitAt(i, e, stp, tgt);
    if (x.open) {
      const pnl = 100 * ((x.mark * (1 - slip)) / (e * (1 + slip)) - 1) - COMM;
      rows.push({ sym, open: p.bars[i].date, close: null, isOpen: true, t: p.bars[i].time, pnl, R: pnl / stopPct, stopPct, reason: x.tBar >= 0 ? 'open (partial banked)' : 'open', openIdx: i, closeIdx: n - 1 });
      break;
    }
    busyUntil = x.j;
    const pnl = 100 * ((x.price * (1 - slip)) / (e * (1 + slip)) - 1) - COMM;
    rows.push({ sym, open: p.bars[i].date, close: p.bars[x.j].date, t: p.bars[i].time, pnl, R: pnl / stopPct, stopPct, reason: x.reason, openIdx: i, closeIdx: x.j });
  }
  return rows;
}

// ---- helpers ------------------------------------------------------------------------------------------------------------------
const keyOf = (r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(9)}`;
const diff = (a, b) => { const A = new Set(a.map(keyOf)), B = new Set(b.map(keyOf)); return { onlyA: [...A].filter((k) => !B.has(k)).length, onlyB: [...B].filter((k) => !A.has(k)).length }; };
const fi = (x) => Math.round(x).toLocaleString('en-US');
const sg = (x, d = 1) => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(d);
const pfOf = (m) => (m.loss ? (m.win / -m.loss) : (m.n ? Infinity : 0));
const pfS = (m) => (Number.isFinite(pfOf(m)) ? pfOf(m).toFixed(2) : '∞');
const byClose = (rows) => [...rows].sort((a, b) => (a.close < b.close ? -1 : a.close > b.close ? 1 : a.t - b.t || (a.sym < b.sym ? -1 : 1)));
const months = []; for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) months.push(`${y}-${String(m).padStart(2, '0')}`);

function marketByMonth(S, X) {
  // EGX30 month-end close -> monthly return; breadth = % of UNIVERSE stocks with a valid SMA50 that close above it (daily),
  // averaged over the month, plus the month-end value
  const ix = S.indexBars.EGX30.map((b) => ({ date: new Date(b.time * 1000).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' }), close: b.close }));
  const lastOf = new Map(); for (const b of ix) lastOf.set(b.date.slice(0, 7), b);
  const ret = {}; let prev = null;
  for (const mo of [...lastOf.keys()].sort()) { const c = lastOf.get(mo).close; if (prev != null) ret[mo] = 100 * (c / prev - 1); prev = c; }
  const day = new Map();
  for (const s of S.symbols) {
    const p = X.prep[s];
    for (let i = 0; i < p.C.length; i++) {
      if (!Number.isFinite(p.sma50[i])) continue;
      const d = p.bars[i].date, x = day.get(d) || { c: 0, u: 0 };
      x.c++; if (p.C[i] > p.sma50[i]) x.u++; day.set(d, x);
    }
  }
  const br = {};
  for (const d of [...day.keys()].sort()) { const x = day.get(d); if (x.c < 10) continue; const mo = d.slice(0, 7); (br[mo] ||= []).push(100 * x.u / x.c); }
  const breadth = {}; for (const [mo, a] of Object.entries(br)) breadth[mo] = { avg: a.reduce((s, v) => s + v, 0) / a.length, end: a[a.length - 1] };
  const daily = new Map([...day.entries()].filter(([, x]) => x.c >= 10).map(([d, x]) => [d, 100 * x.u / x.c]));
  return { ret, breadth, daily };
}

// rolling 20-closed-trade windows (in close order): WR and net; percentile of the recent worst window; past episodes and the
// next 50 trades after each
// order 'close': windows in close order, dated by the last close; 'open': windows in entry order (closed trades only), dated by
// the last entry (the paper-log view: "the last 20 trades opened that have closed")
const byOpen = (rows) => [...rows].sort((a, b) => a.t - b.t || (a.sym < b.sym ? -1 : 1));
function rolling(rowsClosed, recentFrom = '2026-09-01', W = 20, NEXT = 50, excludeFrom = '2026-06-01', order = 'close') {
  const T = order === 'open' ? byOpen(rowsClosed) : byClose(rowsClosed), wins = [], dOf = (r) => (order === 'open' ? r.open : r.close);
  for (let e = W - 1; e < T.length; e++) {
    let w = 0, net = 0; for (let k = e - W + 1; k <= e; k++) { if (T[k].pnl > 0) w++; net += T[k].pnl; }
    wins.push({ e, end: dOf(T[e]), wr: 100 * w / W, net });
  }
  const recent = wins.filter((x) => x.end >= recentFrom);
  const cur = recent.reduce((m, x) => (!m || x.wr < m.wr || (x.wr === m.wr && x.net < m.net) ? x : m), null);
  const last = wins[wins.length - 1];
  const hist = wins.filter((x) => x.end < excludeFrom);
  const pctWr = 100 * hist.filter((x) => x.wr <= cur.wr).length / hist.length;
  const curNetWorst = recent.reduce((m, x) => Math.min(m, x.net), Infinity);
  const pctNet = 100 * hist.filter((x) => x.net <= curNetWorst).length / hist.length;
  // episodes: historical windows with WR <= current worst; a new episode starts once the previous episode's trigger is > W back
  const eps = []; let lastE = -1e9;
  for (const x of hist) if (x.wr <= cur.wr && x.e > lastE + W) { eps.push(x); lastE = x.e; } else if (x.wr <= cur.wr) lastE = x.e;
  const after = eps.map((x) => { const nx = T.slice(x.e + 1, x.e + 1 + NEXT); return { end: x.end, wr: x.wr, net: x.net, nNext: nx.length, mNext: met(nx) }; });
  const pooled = met(eps.flatMap((x) => T.slice(x.e + 1, x.e + 1 + NEXT)));
  const medWr = [...hist.map((x) => x.wr)].sort((a, b) => a - b)[Math.floor(hist.length / 2)];
  const p5 = [...hist.map((x) => x.wr)].sort((a, b) => a - b)[Math.floor(0.05 * hist.length)];
  const p1 = [...hist.map((x) => x.wr)].sort((a, b) => a - b)[Math.floor(0.01 * hist.length)];
  return { n: T.length, nWin: hist.length, cur, last, curNetWorst, pctWr, pctNet, eps: after, pooled, medWr, p5, p1, overall: met(T.filter((t) => t.close < excludeFrom)) };
}

function summary(rows, from) {
  const sel = rows.filter((r) => r.open >= from), closed = sel.filter((r) => !r.isOpen), open = sel.filter((r) => r.isOpen);
  const m = met(closed), mo = met(open);
  return { m, nOpen: open.length, openUnreal: mo.net, openWinning: open.filter((r) => r.pnl > 0).length, reasons: closed.reduce((a, r) => { const k = r.reason.replace('Target, then ', 'T→'); a[k] = (a[k] || 0) + 1; return a; }, {}) };
}

async function main() {
  const args = parseArgs(), t0 = Date.now();
  const dataDir = path.resolve(args.data || 'data/egx-div');
  const S = loadEgx100(dataDir), X = context(S);
  const live = (s, r) => !spansJump(X.jumps, r) && liquidAt(S.bars[s], r.openIdx);
  const FILL = { base: {}, real: { nextOpen: true, slip: true } };
  const R = {};
  for (const f of ['base', 'real']) {
    const one = [], f2 = [], oneAll = [], f2All = [];
    for (const s of S.symbols) {
      const mt = S.meta[s]?.mintick ?? 0.01, p = X.prep[s];
      for (const r of simOneO(s, p, X.ict[s], { mintick: mt, ...FILL[f], tgtBuf: f === 'real' })) { if (!spansJump(X.jumps, r)) oneAll.push(r); if (live(s, r)) one.push(r); }
      for (const r of simF2O(s, p, { mintick: mt, ...FILL[f] })) { if (!spansJump(X.jumps, r)) f2All.push(r); if (live(s, r)) f2.push(r); }
    }
    R[f] = { ONE: one, F2: f2, ONEall: oneAll, F2all: f2All };
  }
  // parity of the closed rows with the library simulators (no liquidity filter)
  const libOne = { base: runSet(S, X, DEFAULT).rows, real: runSet(S, X, DEFAULT, { nextOpen: true, slip: true, tgtBuf: true }).rows };
  const PK = BK.prepSet(S), libF2base = BK.runBk(S, PK, F2CFG);
  const par = {
    ONE_base: diff(R.base.ONEall.filter((r) => !r.isOpen), libOne.base), ONE_real: diff(R.real.ONEall.filter((r) => !r.isOpen), libOne.real),
    F2_base: diff(R.base.F2all.filter((r) => !r.isOpen), libF2base),
  };
  const L = [], o = (...s) => L.push(...(s.length ? s : ['']));
  o(`<!-- r2-recent.mjs | ${S.symbols.length} EGX100 stocks | data to ${S.bars[S.symbols[0]].at(-1).date} -->`, '');
  o('### Parity (closed rows vs the library simulators, EGX100 all years, no liquidity filter)', '');
  o('| Model / fills | This script (closed) | Library | only here | only library |', '|---|---|---|---|---|');
  o(`| ONE base | ${R.base.ONEall.filter((r) => !r.isOpen).length} | ${libOne.base.length} | ${par.ONE_base.onlyA} | ${par.ONE_base.onlyB} |`);
  o(`| ONE real | ${R.real.ONEall.filter((r) => !r.isOpen).length} | ${libOne.real.length} | ${par.ONE_real.onlyA} | ${par.ONE_real.onlyB} |`);
  o(`| F2 base | ${R.base.F2all.filter((r) => !r.isOpen).length} | ${libF2base.length} | ${par.F2_base.onlyA} | ${par.F2_base.onlyB} |`, '');
  o('"Only library" rows are later signals the library sims take on a stock whose earlier trade is still open at the data end.', '');
  const lm = (rows) => met(rows.filter((r) => !r.isOpen));
  o('### Full-history reference (EGX100, point-in-time liquid, closed trades)', '', '| Model / fills | Trades | WR | PF | Net % | Total loss % | Streak |', '|---|---|---|---|---|---|---|');
  for (const f of ['base', 'real']) for (const k of ['ONE', 'F2']) { const m = lm(R[f][k]); o(`| ${k} ${f} | ${fi(m.n)} | ${m.wr.toFixed(1)}% | ${pfS(m)} | ${sg(m.net, 0)} | ${sg(m.loss, 0)} | ${m.streak} |`); }
  o('');

  // monthly table
  const MK = marketByMonth(S, X);
  const cell = (rows, mo) => { const c = rows.filter((r) => !r.isOpen && r.close.slice(0, 7) === mo); const m = met(c); return c.length ? `${m.n} / ${m.wr.toFixed(0)}% / ${sg(m.net, 0)}` : '0'; };
  o('### Monthly, by close month (closed trades: n / WR / net summed %)', '');
  o('| Month | EGX30 % | Breadth avg (month-end) | ONE base | ONE real | F2 base | F2 real |', '|---|---|---|---|---|---|---|');
  const J = { monthly: [] };
  for (const mo of months) {
    const b = MK.breadth[mo];
    if (!b && mo > '2026-12') continue;
    o(`| ${mo}${mo === '2026-12' ? ' (to 12-10)' : ''} | ${MK.ret[mo] != null ? sg(MK.ret[mo]) : '—'} | ${b ? `${b.avg.toFixed(0)}% (${b.end.toFixed(0)}%)` : '—'} | ${cell(R.base.ONE, mo)} | ${cell(R.real.ONE, mo)} | ${cell(R.base.F2, mo)} | ${cell(R.real.F2, mo)} |`);
    J.monthly.push({ mo, ix: MK.ret[mo], breadth: b });
  }
  o('');
  // yearly breadth / index context
  o('### Market context by year (EGX30 calendar return; breadth = mean daily % of UNIVERSE above SMA50)', '', '| Year | EGX30 % | Breadth |', '|---|---|---|');
  const yrs = [...new Set(Object.keys(MK.breadth).map((m) => m.slice(0, 4)))].sort().filter((y) => y >= '2008');
  for (const y of yrs) {
    const ms = Object.keys(MK.ret).filter((m) => m.startsWith(y)); const r = ms.reduce((a, m) => a * (1 + MK.ret[m] / 100), 1);
    const bs = Object.entries(MK.breadth).filter(([m]) => m.startsWith(y)).map(([, b]) => b.avg);
    o(`| ${y} | ${sg(100 * (r - 1))} | ${(bs.reduce((s, v) => s + v, 0) / bs.length).toFixed(0)}% |`);
  }
  o('');

  // cohort summaries
  o('### Trades opened since a date (closed; open ones listed separately, marked at the last close)', '');
  o('| Model / fills / opened from | Closed | WR | PF | Net % | Total loss % | Avg % | Exit reasons | Open (winning) | Open unrealized % |', '|---|---|---|---|---|---|---|---|---|---|');
  J.cohorts = {};
  for (const from of ['2026-06-01', '2026-09-01']) for (const f of ['base', 'real']) for (const k of ['ONE', 'F2']) {
    const s = summary(R[f][k], from); J.cohorts[`${k}|${f}|${from}`] = s;
    o(`| ${k} ${f} ${from} | ${s.m.n} | ${s.m.wr.toFixed(1)}% | ${pfS(s.m)} | ${sg(s.m.net)} | ${sg(s.m.loss)} | ${sg(s.m.avg, 2)} | ${Object.entries(s.reasons).map(([a, b]) => `${a} ${b}`).join(', ')} | ${s.nOpen} (${s.openWinning}) | ${sg(s.openUnreal)} |`);
  }
  o('');
  o('Without the liquidity filter (all EGX100 signals, like an unfiltered paper scan):', '');
  o('| Model / fills / opened from | Closed | WR | PF | Net % | Open |', '|---|---|---|---|---|---|');
  for (const from of ['2026-06-01', '2026-09-01']) for (const f of ['base', 'real']) for (const k of ['ONE', 'F2']) {
    const s = summary(R[f][k + 'all'], from);
    o(`| ${k} ${f} ${from} | ${s.m.n} | ${s.m.wr.toFixed(1)}% | ${pfS(s.m)} | ${sg(s.m.net)} | ${s.nOpen} |`);
  }
  o('');
  // list of recent F2 real trades
  o('#### F2 real fills, trades opened 2026-09-01+ (liquid)', '', '| Stock | Opened | Closed | P&L % | R | Exit |', '|---|---|---|---|---|---|');
  for (const r of [...R.real.F2].filter((r) => r.open >= '2026-09-01').sort((a, b) => (a.open < b.open ? -1 : 1))) o(`| ${r.sym} | ${r.open} | ${r.close ?? 'open'} | ${sg(r.pnl)} | ${sg(r.R, 2)} | ${r.reason} |`);
  o('');

  // random-entry control with F2 exits (base fills, liquid filter on the entry), same window
  const rnd = { hist: [], c06: [], c09: [] };
  for (let seed = 1; seed <= 20; seed++) {
    const rows = [];
    for (const s of S.symbols) { const g = rng(seed * 1000 + s.length + s.charCodeAt(0)); for (const r of BK.simBk(s, PK.prep[s], F2CFG, { mintick: S.meta[s]?.mintick ?? 0.01, rand: g, q: 0.01 })) if (!spansJump(PK.jumps, r) && liquidAt(S.bars[s], r.openIdx)) rows.push(r); }
    rnd.hist.push(met(rows.filter((r) => r.open < '2025-01-01'))); rnd.c06.push(met(rows.filter((r) => r.open >= '2026-06-01'))); rnd.c09.push(met(rows.filter((r) => r.open >= '2026-09-01')));
  }
  const avgM = (a) => ({ n: a.reduce((s, m) => s + m.n, 0) / a.length, wr: a.reduce((s, m) => s + m.wr, 0) / a.length, net: a.reduce((s, m) => s + m.net, 0) / a.length, avg: a.reduce((s, m) => s + m.avg, 0) / a.length });
  const rH = avgM(rnd.hist), r6 = avgM(rnd.c06), r9 = avgM(rnd.c09);
  o('### Random-entry control with F2 exits (base fills, liquid, q = 1% per flat bar, mean of 20 seeds; closed trades only)', '');
  o('| Window (opened) | Trades / seed | WR | Avg % per trade |', '|---|---|---|---|');
  o(`| before 2025 | ${rH.n.toFixed(0)} | ${rH.wr.toFixed(1)}% | ${sg(rH.avg, 2)} |`, `| 2026-06-01+ | ${r6.n.toFixed(0)} | ${r6.wr.toFixed(1)}% | ${sg(r6.avg, 2)} |`, `| 2026-09-01+ | ${r9.n.toFixed(0)} | ${r9.wr.toFixed(1)}% | ${sg(r9.avg, 2)} |`, '');
  J.random = { rH, r6, r9 };

  // rolling windows
  for (const order of ['close', 'open']) {
  o(`### Rolling 20-closed-trade windows in ${order} order vs full history`, '');
  o(order === 'close' ? 'Windows of 20 consecutive closed trades sorted by close date. History = windows ending before 2026-06-01; "recent worst" = the worst window ending 2026-09-01 or later.'
    : 'Windows of 20 consecutive closed trades sorted by entry date (the paper-log cohort view; trades still open are not in any window). History = windows whose last entry is before 2026-06-01; "recent worst" = the worst window whose last entry is 2026-09-01 or later.', '');
  o('| Model / fills | Hist. windows | Median WR | 5th pct | 1st pct | Recent worst WR (dated) | Percentile (WR ≤) | Recent worst net % | Percentile (net ≤) | Last window WR / net |', '|---|---|---|---|---|---|---|---|---|---|');
  J.rolling = J.rolling || {};
  for (const f of ['base', 'real']) for (const k of ['ONE', 'F2']) {
    const x = rolling(R[f][k].filter((r) => !r.isOpen), '2026-09-01', 20, 50, '2026-06-01', order); J.rolling[`${k}|${f}|${order}`] = x;
    o(`| ${k} ${f} | ${fi(x.nWin)} | ${x.medWr.toFixed(0)}% | ${x.p5.toFixed(0)}% | ${x.p1.toFixed(0)}% | ${x.cur.wr.toFixed(0)}% (${x.cur.end}) | ${x.pctWr.toFixed(2)}% | ${sg(x.curNetWorst, 0)} | ${x.pctNet.toFixed(2)}% | ${x.last.wr.toFixed(0)}% / ${sg(x.last.net, 0)} |`);
  }
  o('');
  for (const f of ['real', 'base']) for (const k of ['F2', 'ONE']) {
    const x = J.rolling[`${k}|${f}|${order}`];
    o(`#### ${k} ${f}, ${order} order: past episodes with a 20-trade WR ≤ ${x.cur.wr.toFixed(0)}% and the next 50 closed trades`, '');
    if (!x.eps.length) { o('None.', ''); continue; }
    o('| Window dated | Window WR | Window net % | Next 50: WR | PF | Net % |', '|---|---|---|---|---|---|');
    for (const e of x.eps) o(`| ${e.end} | ${e.wr.toFixed(0)}% | ${sg(e.net, 0)} | ${e.mNext.wr.toFixed(0)}% | ${pfS(e.mNext)} | ${sg(e.mNext.net, 0)} |`);
    o(`| **pooled next 50** | | | **${x.pooled.wr.toFixed(1)}%** | **${pfS(x.pooled)}** | **${sg(x.pooled.net, 0)}** (n ${x.pooled.n}) |`);
    o(`| history overall (to 2026-05) | | | ${x.overall.wr.toFixed(1)}% | ${pfS(x.overall)} | avg ${sg(x.overall.avg, 2)}/trade |`, '');
  }
  }

  // breadth: how rare is the autumn-2026 level, and how did each model do by breadth at entry (prior day's breadth)
  const mAvg = Object.entries(MK.breadth).filter(([m]) => m >= '2008-01' && m < '2026-09').map(([, b]) => b.avg);
  const lowMs = Object.entries(MK.breadth).filter(([m, b]) => m >= '2008-01' && m < '2026-09' && b.avg <= 25).map(([m, b]) => `${m} ${b.avg.toFixed(0)}%`);
  o('### Breadth regime', '');
  o(`Months 2008-01..2026-08 with mean breadth ≤ the Oct-2026 mean (${MK.breadth['2026-10'].avg.toFixed(0)}%): ${mAvg.filter((v) => v <= MK.breadth['2026-10'].avg).length} of ${mAvg.length} (${(100 * mAvg.filter((v) => v <= MK.breadth['2026-10'].avg).length / mAvg.length).toFixed(1)}%). Months ≤ 25%: ${lowMs.join(', ')}.`, '');
  const dkeys = [...MK.daily.keys()].sort();
  const bAt = (d) => { let lo = 0, hi = dkeys.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (dkeys[m] < d) { r = m; lo = m + 1; } else hi = m - 1; } return r >= 0 ? MK.daily.get(dkeys[r]) : NaN; };
  const BKT = [[0, 30, '< 30%'], [30, 50, '30–50%'], [50, 70, '50–70%'], [70, 101, '≥ 70%']];
  o('Closed trades opened before 2026-06-01, by UNIVERSE breadth on the day before entry (real fills):', '');
  o('| Breadth at entry | ONE n | ONE WR | ONE PF | ONE avg % | F2 n | F2 WR | F2 PF | F2 avg % |', '|---|---|---|---|---|---|---|---|---|');
  for (const [a, b, lab] of BKT) {
    const sel = (rows) => rows.filter((r) => !r.isOpen && r.open < '2026-06-01' && bAt(r.open) >= a && bAt(r.open) < b);
    const m1 = met(sel(R.real.ONE)), m2 = met(sel(R.real.F2));
    o(`| ${lab} | ${fi(m1.n)} | ${m1.wr.toFixed(1)}% | ${pfS(m1)} | ${sg(m1.avg, 2)} | ${fi(m2.n)} | ${m2.wr.toFixed(1)}% | ${pfS(m2)} | ${sg(m2.avg, 2)} |`);
  }
  o('');
  const rec = (rows) => rows.filter((r) => r.open >= '2026-09-01').map((r) => bAt(r.open));
  const q = (a) => { const s = [...a].sort((x, y) => x - y); return `median ${s[Math.floor(s.length / 2)].toFixed(0)}%, range ${s[0].toFixed(0)}–${s.at(-1).toFixed(0)}%`; };
  o(`Breadth on the day before entry, trades opened 2026-09-01+ (real, incl. open): ONE ${q(rec(R.real.ONE))}; F2 ${q(rec(R.real.F2))}.`, '');
  o(`<!-- run time ${((Date.now() - t0) / 1000).toFixed(0)} s -->`);
  const text = L.join('\n');
  if (args.out) fs.writeFileSync(args.out, text + '\n');
  if (args.json) fs.writeFileSync(args.json, JSON.stringify({ ...J, rolling: Object.fromEntries(Object.entries(J.rolling).map(([k, v]) => [k, { ...v }])) }, null, 1));
  process.stdout.write(text + '\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) main().catch((e) => { console.error(e); process.exit(1); });
