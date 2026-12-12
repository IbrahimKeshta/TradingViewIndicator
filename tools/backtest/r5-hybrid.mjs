// Round 5 "hybrid runner / full hold / structural stop" (protocol docs/backtests/2026-12-11-r5-hybrid-protocol.md, commit f7c6751).
// Entries are One Position's (ONE_CFG: BO|PB|TR) and never change. Research only: nothing shipped is touched.
//
//   node tools/backtest/r5-hybrid.mjs --data <egx-div> --step baseline  [--out f.md]                            # ONE reproduction + simH parity
//   node tools/backtest/r5-hybrid.mjs --data <egx-div> --step discovery [--out f.md] [--json f.json]           # 25-variant log + finalist rule
//   node tools/backtest/r5-hybrid.mjs --data <egx-div> --extra <egx-div-extra> --step confirm [--out f.md] [--json f.json]
//   node tools/backtest/r5-hybrid.mjs --data <egx-div> --extra <egx-div-extra> --finalist R1 --symbols-from exam --confirm-exam   # coordinator only
//
// ---- Operational definitions, written and committed before any round-5 result was read ------------------------------------------
// Sets (protocol "Data", round-4 skeptic fixes applied):
//   DISCOVERY  EGX100 trades that CLOSE before 2020-01-01 (cut by close date, so no 2020+ price enters).
//   CONFIRM-1  EGX100 trades OPENED 2020-01-01 or later. (Trades opened in 2019 and closed in 2020+ are in neither set.)
//   CONFIRM-2  the OPEN extra stocks (research-split.mjs splitExtra().open), whole period, entries point-in-time liquid (liquidAt),
//              as in round 4. EGX100 sets are not liquidity-filtered (as ONE's published baseline).
//   EXAM       loaded only by --finalist X --symbols-from exam --confirm-exam (coordinator). Never run by the researcher.
// Fills: base = entry at the signal close, no slippage; real (gates) = next open, 0.1% (EGX30) / 0.2% (others) slippage per side,
//   0.30% commission, a target / activation counts only when the high clears it by max(tick, 0.1%). Stops, locks and runner exits
//   are close-based and fill at that close (round-4 convention, kept for parity with simOne). Trades spanning an unadjusted
//   restructuring are dropped (spansJump). A trade still open at the data end is dropped (as ONE).
// Market invalidation (M-inv), both causal, computed on closed daily bars and read as of the stock bar's date (latest date <= it):
//   M-a (`ma`)  EGX30 index close < SMA50 of the EGX30 closes (data/egx-div/_EGX30.csv).
//   M-b (`mb`)  breadth < 35%: share of EGX100 stocks with close > own SMA50 (r3-market-state.mjs buildBreadth, copied below;
//               a date with fewer than 10 measurable stocks has no breadth -> no signal). The EGX100 series is used for the extras too.
// Stock invalidation (S-inv): `low20` (close < lowest low of the prior 20 bars) or `choch` (ICT internal-tier bearish CHoCH),
//   both from r4-exit-intel.mjs detSeries.
// Runner semantics (round-4 simX, reused): every detector is a STATE; a runner leg exits at the close of the first bar where ANY of
//   its detectors' states is true, checked only once the high has cleared entry + 3 ATR (ONE's partial trigger) and from bar
//   entry+4 (as ONE's trail). Before activation only the initial stop (close-based) and the cap apply. With "no partial" (family F)
//   nothing is sold at +3 ATR; the bar still activates the runner (round-4 B09/B17 convention). "S|M" in H1/H2 = any of
//   {low20, choch, ma, mb}; in F = one S-inv choice OR one M-inv choice.
// Legs: H1 = 1/3 banked at +3 ATR, 2/3 runner. H2 = 1/3 banked at +3 ATR, 1/3 exits on close < SMA20 (ONE's own trail), 1/3 runner.
//   F = the whole position is the runner. A close at or below the stop, or the cap, closes every open leg at that close. The trade
//   P&L is the weight-blended exit price (slippage on that blend, as round 4); the trade closes when its last leg closes.
// Lock (F only): once a close is >= entry + 3R, the stop is entry + 1R from the next bar (close-based). R = initial stop distance.
// Structural initial stop (S): stop distance = entry − (last confirmed 3/3 swing low − 0.25 ATR), clipped to [1.5, 3] ATR; the pivot
//   at bar k (low[k] < the 3 lows before, <= the 3 after) is usable from bar k+3 and must be usable at the signal bar. No pivot yet
//   -> 3 ATR. R, stopPct (sized sim) and the lock use this distance. Activation / partial stay at +3 ATR.
// Gate (protocol, relative to ONE on the same set and fills, real fills):
//   g1 WR >= ONE WR − 3 pts;  g2 median win >= |median loss| AND payoff > ONE's;  g3 streak <= ONE's;
//   g4 total loss, average loser and summed max DD not worse;  g5 sized CAGR > ONE's and sized DD not deeper by more than 1 pt;
//   g6 net w/o top 5% of winners >= ONE's;  g7 trades >= 90% of ONE's.
//   PASS = all seven. PROMISING = every item except exactly one of g5 / g6 (a variant missing both growth items has no growth line
//   left, so it is FAIL). Anything else FAIL. On CONFIRM: PASS only if PASS on CONFIRM-1 AND CONFIRM-2; PROMISING if each set is
//   PASS or PROMISING; else FAIL.
// S(b) base: the best H1/H2 variant by the gate on DISCOVERY = highest verdict (PASS > PROMISING > FAIL), then most gate items met,
//   then highest sized CAGR (real fills).
// Finalists: up to 2 PASS variants on DISCOVERY ranked by sized CAGR (real); if none, up to 2 PROMISING (labelled); none -> CONFIRM
//   is not run. Finalists are committed (FINALISTS below) before any CONFIRM run.
// Exit quality (report only): for every runner-type leg exit (a detector or SMA20 exit; not stop, lock or cap), the "−10% before
//   +10%" race over the next 60 bars (r4 outcome) minus the same race's rate over ALL bars of the same stock in the same calendar
//   month (matched control; same window rules as the set). Score = mean over scored exits of (exit indicator − cell rate), in pts.
//   Exits with an empty cell are skipped.
// Sized sim: 1% risk at the initial stop, 10 slots, 1x gross (rd-audit eqSim noLev), DISCOVERY entries from 2005, CONFIRM-1 from 2020.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from './egx100-common.mjs';
import { spansJump } from './standard-report.mjs';
import { loadEgx100 } from './win-loss-search.mjs';
import { runSet, met, slipFor, DEFAULT } from './one-validate.mjs';
import { liquidAt } from './loss-before-target.mjs';
import { splitExtra, CUT } from './research-split.mjs';
import { loadList } from './rd-breakout.mjs';
import { ctx as ctx4, outcome, mz, HEAD, plain, cmp } from './r4-exit-intel.mjs';

const COMM = 0.30, AFTER = 60, B_TH = 35, MIN_BREADTH = 10;

// ---- market series (breadth copied from research/r3-market-state r3-market-state.mjs) --------------------------------------------
const smaS = (a, n) => { const o = new Float64Array(a.length).fill(NaN); let s = 0; for (let i = 0; i < a.length; i++) { s += a[i]; if (i >= n) s -= a[i - n]; if (i >= n - 1) o[i] = s / n; } return o; };
export function asOf(sorted, d) { let lo = 0, hi = sorted.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (sorted[m] <= d) { r = m; lo = m + 1; } else hi = m - 1; } return r; }
export function buildBreadth(U) {
  const dset = new Set(); for (const s of U.symbols) for (const b of U.bars[s]) dset.add(b.date);
  const dates = [...dset].sort(), di = new Map(dates.map((d, k) => [d, k])), D = dates.length;
  const c50 = new Int32Array(D), u50 = new Int32Array(D);
  for (const s of U.symbols) {
    const B = U.bars[s], C = B.map((b) => b.close), s50 = smaS(C, 50);
    for (let i = 0; i < C.length; i++) { const k = di.get(B[i].date); if (Number.isFinite(s50[i])) { c50[k]++; if (C[i] > s50[i]) u50[k]++; } }
  }
  return { dates, b50: Float64Array.from(u50, (x, k) => (c50[k] >= MIN_BREADTH ? 100 * x / c50[k] : NaN)) };
}
export function buildIndex(ix) {
  const bars = [...ix].sort((a, b) => (a.date < b.date ? -1 : 1)), c = bars.map((b) => b.close);
  return { dates: bars.map((b) => b.date), c, s50: smaS(c, 50) };
}
export function buildMarket(U) { return { BR: buildBreadth(U), IX: buildIndex(U.indexBars.EGX30) }; }
// per-bar market states of one stock (as of each bar's date)
export function marketStates(bars, M) {
  const n = bars.length, ma = new Uint8Array(n), mb = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const d = bars[i].date, k = asOf(M.IX.dates, d), kb = asOf(M.BR.dates, d);
    ma[i] = k >= 0 && Number.isFinite(M.IX.s50[k]) && M.IX.c[k] < M.IX.s50[k] ? 1 : 0;
    mb[i] = kb >= 0 && Number.isFinite(M.BR.b50[kb]) && M.BR.b50[kb] < B_TH ? 1 : 0;
  }
  return { ma, mb };
}
// last confirmed 3/3 pivot low usable at each bar (as r4 swing)
export function pivotSeries(L) {
  const n = L.length, out = new Float64Array(n).fill(NaN);
  let piv = NaN;
  for (let i = 0; i < n; i++) {
    if (i >= 6) { const j = i - 3; let ok = true; for (let d = 1; d <= 3; d++) if (!(L[j] < L[j - d] && L[j] <= L[j + d])) { ok = false; break; } if (ok) piv = L[j]; }
    out[i] = piv;
  }
  return out;
}
export function ctx(S, M) {
  const X = ctx4(S);
  X.piv = {};
  for (const s of S.symbols) { Object.assign(X.D[s].st, marketStates(S.bars[s], M)); X.piv[s] = pivotSeries(X.prep[s].L); }
  return X;
}

// ---- simulator --------------------------------------------------------------------------------------------------------------------
// cfg: { partial: 'p3' | 'none', mid: null | 'sma20' (H2), runner: [det, ...] (any-of), lock: bool, cap: 120 | null, stop: 'atr' | 'struct' }
export const ONE_H = Object.freeze({ partial: 'p3', mid: null, runner: ['sma20'], lock: false, cap: 120, stop: 'atr' });
export function structDist(e, a, piv) {
  if (!Number.isFinite(piv)) return 3 * a;
  return Math.min(3 * a, Math.max(1.5 * a, e - (piv - 0.25 * a)));
}
export function simH(sym, p, ict, d, piv, cfg, opt = {}) {
  const C = p.C, H = p.H, n = C.length, N = cfg.cap == null ? Infinity : cfg.cap, hi = p.hiN[120];
  const slip = opt.slip ? slipFor(sym) / 100 : 0, tick = opt.mintick ?? 0.01, buf = (x) => (opt.tgtBuf ? x + Math.max(tick, 0.001 * x) : x);
  const bank = cfg.partial === 'p3' ? 1 / 3 : 0, wMid = cfg.mid ? 1 / 3 : 0, wRun = 1 - bank - wMid;
  const runLabel = cfg.runner.length === 1 && cfg.runner[0] === 'sma20' ? 'Trail' : 'Runner';
  const boHit = (k) => k >= 2 && C[k] > hi[k - 1] && C[k - 1] <= hi[k - 2];
  const signal = (i) => (boHit(i) ? 'BO' : ict?.PB?.has(i) ? 'PB' : ict?.TR?.has(i) ? 'TR' : null);
  const exitAt = (i0, e, a, sd) => {
    let stp = e - sd, act = -1, banked = 0, mid = wMid > 0 ? 1 : 0, run = 1, acc = 0, last = '';
    const actLvl = e + 3 * a, actHit = buf(actLvl), R = sd, qx = [];
    for (let i = i0 + 1; i < n && i <= i0 + N; i++) {
      if (act < 0) {
        if (C[i] <= stp) return { j: i, price: C[i], reason: 'Stop', qx };
        if (H[i] >= actHit) {
          act = i; banked = bank * actLvl;
          if (i === i0 + N) return { j: i, price: banked + (wMid + wRun) * C[i], tBar: i, reason: 'Target, then Time', qx };
          continue;
        }
        if (i === i0 + N) return { j: i, price: C[i], reason: 'Time', qx };
        continue;
      }
      // order as simOne / simX: stop first, then the trail / runner legs, then the cap
      if (C[i] <= stp) return { j: i, price: banked + acc + (mid * wMid + run * wRun) * C[i], tBar: act, reason: 'Target, then ' + (stp > e ? 'Lock' : 'Stop'), qx };
      if (i > i0 + 3) {
        if (mid && C[i] < p.sma20[i]) { mid = 0; acc += wMid * C[i]; last = 'SMA20'; qx.push(i); }
        if (run && cfg.runner.some((k) => d.st[k][i])) { run = 0; acc += wRun * C[i]; last = runLabel; qx.push(i); }
        if (!mid && !run) return { j: i, price: banked + acc, tBar: act, reason: 'Target, then ' + (cfg.mid ? (last === 'SMA20' ? 'SMA20 last' : 'Runner last') : last), qx };
      }
      if (i === i0 + N) return { j: i, price: banked + acc + (mid * wMid + run * wRun) * C[i], tBar: act, reason: 'Target, then Time', qx };
      if (cfg.lock && C[i] >= e + 3 * R) stp = Math.max(stp, e + R);
    }
    return null;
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
    const sd = cfg.stop === 'struct' ? structDist(e, a, piv ? piv[i] : NaN) : 3 * a;
    let x = exitAt(i, e, a, sd);
    if (!x) continue;
    busyUntil = x.j;
    // opt.exitNextOpen (added for the F-04 paper log, f04-scan.mjs; off by default, so round-5 results are unchanged): every
    // close-based exit signal on bar j fills at the open of bar j+1. Single-leg models only (no partial, no SMA20 leg). The
    // position is flat from that open, so a signal on bar j+1 may open the next trade. No bar j+1 in the data -> dropped.
    if (opt.exitNextOpen) {
      if (bank || wMid) throw new Error('exitNextOpen needs a single-leg model');
      if (x.j + 1 >= n) continue;
      x = { ...x, sig: x.j, j: x.j + 1, price: p.O[x.j + 1] };
    }
    const pnl = 100 * ((x.price * (1 - slip)) / (e * (1 + slip)) - 1) - COMM, stopPct = 100 * sd / e;
    rows.push({ sym, open: p.bars[i].date, close: p.bars[x.j].date, t: p.bars[i].time, pnl, R: pnl / stopPct, stopPct, bars: x.j - i, src,
      reason: x.reason, targetHit: x.tBar !== undefined, openIdx: i, closeIdx: x.j, qx: x.qx });
  }
  return rows;
}
export const FILLS = { base: {}, real: { nextOpen: true, slip: true, tgtBuf: true } };
export function runH(S, X, cfg, fills = 'real', liq = false) {
  const rows = [];
  for (const s of S.symbols) for (const r of simH(s, X.prep[s], X.ict[s], X.D[s], X.piv[s], cfg, { mintick: S.meta[s]?.mintick ?? 0.01, ...FILLS[fills] }))
    if (!spansJump(X.jumps, r) && (!liq || liquidAt(S.bars[s], r.openIdx))) rows.push(r);
  return rows;
}

// ---- variants (cap 30) --------------------------------------------------------------------------------------------------------------
const RUN5 = [['low20'], ['choch'], ['ma'], ['mb'], ['low20', 'choch', 'ma', 'mb']];
export function variantsHF() {
  const out = [], pad = (k) => String(k).padStart(2, '0');
  let k = 0; for (const cap of [120, null]) for (const runner of RUN5) out.push({ id: `H1-${pad(++k)}`, fam: 'H1', cfg: { partial: 'p3', mid: null, runner, lock: false, cap, stop: 'atr' } });
  k = 0; for (const runner of RUN5) out.push({ id: `H2-${pad(++k)}`, fam: 'H2', cfg: { partial: 'p3', mid: 'sma20', runner, lock: false, cap: null, stop: 'atr' } });
  k = 0; for (const lock of [false, true]) for (const s of ['low20', 'choch']) for (const m of ['ma', 'mb']) out.push({ id: `F-${pad(++k)}`, fam: 'F', cfg: { partial: 'none', mid: null, runner: [s, m], lock, cap: null, stop: 'atr' } });
  return out;
}
export const variantS = (bestH) => [
  { id: 'S-a', fam: 'S', cfg: { ...ONE_H, stop: 'struct' }, from: 'ONE' },
  { id: 'S-b', fam: 'S', cfg: { ...bestH.cfg, stop: 'struct' }, from: bestH.id },
];
export const CAP = 30;

// ---- exit quality (matched control: same stock, same calendar month) -------------------------------------------------------------------
const windowOk = (p, j, jumps, sym, { startFrom = null, endBefore = null } = {}) => {
  if (j + AFTER >= p.C.length) return false;
  const d0 = p.bars[j].date, d1 = p.bars[j + AFTER].date;
  if (startFrom && d0 < startFrom) return false;
  if (endBefore && d1 >= endBefore) return false;
  return !spansJump(jumps, { sym, open: d0, close: d1 });
};
// per stock: rev10 outcome of every bar (cached) and month cells for a window rule
export function monthCells(S, X, win) {
  const cells = {};
  for (const s of S.symbols) {
    const p = X.prep[s], m = new Map();
    X.out ||= {}; X.out[s] ||= [];
    for (let j = 0; j + AFTER < p.C.length; j++) {
      if (!windowOk(p, j, X.jumps, s, win)) continue;
      const o = (X.out[s][j] ||= outcome(p, j));
      const key = p.bars[j].date.slice(0, 7), c = m.get(key) || { n: 0, rev: 0 };
      c.n++; if (o.c10 === -1) c.rev++; m.set(key, c);
    }
    cells[s] = m;
  }
  return cells;
}
export function exitQ(rows, X, cells, win) {
  let n = 0, hit = 0, diff = 0;
  for (const r of rows) {
    const p = X.prep[r.sym];
    for (const j of r.qx || []) {
      if (!windowOk(p, j, X.jumps, r.sym, win)) continue;
      const c = cells[r.sym]?.get(p.bars[j].date.slice(0, 7)); if (!c || !c.n) continue;
      const o = ((X.out ||= {})[r.sym] ||= [])[j] ||= outcome(p, j);
      const v = o.c10 === -1 ? 1 : 0;
      n++; hit += v; diff += v - c.rev / c.n;
    }
  }
  return { n, rev10: n ? 100 * hit / n : NaN, score: n ? 100 * diff / n : 0 };
}

// ---- gate -----------------------------------------------------------------------------------------------------------------------------
export const RULES = { g1: '1 WR ≥ ONE − 3 pts', g2: '2 med win ≥ |med loss|, payoff > ONE', g3: '3 streak ≤ ONE', g4: '4 total loss, avg loser, summed DD not worse',
  g5: '5 sized CAGR higher, DD ≤ 1 pt deeper', g6: '6 net w/o top 5% ≥ ONE', g7: '7 trades ≥ 90% ONE' };
export function gate(b, v) {
  const g = {
    g1: v.wr >= b.wr - 3,
    g2: v.medWin >= Math.abs(v.medLoss) && v.payoff > b.payoff,
    g3: v.streak <= b.streak,
    g4: v.loss >= b.loss && v.avgLoss >= b.avgLoss && v.dd >= b.dd,
    g5: v.sim.cagr > b.sim.cagr && v.sim.dd >= b.sim.dd - 1,
    g6: v.top5 >= b.top5,
    g7: v.n >= 0.9 * b.n,
  };
  const miss = Object.keys(RULES).filter((k) => !g[k]);
  g.met = 7 - miss.length;
  g.verdict = !miss.length ? 'PASS' : miss.length === 1 && (miss[0] === 'g5' || miss[0] === 'g6') ? 'PROMISING' : 'FAIL';
  return g;
}
const ORDER = ['FAIL', 'PROMISING', 'PASS'];
export const combine = (verdicts) => ORDER[Math.min(...verdicts.map((v) => ORDER.indexOf(v)))];
export function bestH(log) {
  const pool = log.filter((x) => x.fam === 'H1' || x.fam === 'H2');
  return [...pool].sort((a, b) => ORDER.indexOf(b.g.verdict) - ORDER.indexOf(a.g.verdict) || b.g.met - a.g.met || b.real.sim.cagr - a.real.sim.cagr)[0];
}
export function pickFinalists(log) {
  const by = (v) => log.filter((x) => x.g.verdict === v).sort((a, b) => b.real.sim.cagr - a.real.sim.cagr).slice(0, 2);
  const pass = by('PASS');
  if (pass.length) return { picks: pass.map((x) => x.id), label: 'PASS' };
  const prom = by('PROMISING');
  return { picks: prom.map((x) => x.id), label: prom.length ? 'PROMISING' : 'none' };
}
// Finalists, copied from the committed DISCOVERY run before CONFIRM is computed.
// DISCOVERY result (2026-12-11, docs/backtests/2026-12-11-r5-discovery.md): all 25 variants FAIL (best 3/7 items met); no PASS
// and no PROMISING variant. No finalist: CONFIRM-1/2 are NOT run for any variant and --finalist has nothing to run.
export const FINALISTS = {};

// ---- formatting -------------------------------------------------------------------------------------------------------------------------
const fi = (x) => Math.round(x).toLocaleString('en-US');
const sg = (x, d = 0) => (x >= 0 ? '+' : '-') + (d ? Math.abs(x).toFixed(d) : fi(Math.abs(x)));
const yn = (x) => (x ? '✅' : '❌');
const GATE_HEAD = (first) => [`| ${first} | ${Object.values(RULES).join(' | ')} | Met | Verdict |`, '|---|' + '---|'.repeat(Object.keys(RULES).length + 2)];
const gateRow = (label, g) => `| ${label} | ${Object.keys(RULES).map((k) => yn(g[k])).join(' | ')} | ${g.met}/7 | **${g.verdict}** |`;
const RUNNAME = { low20: 'low20', choch: 'choch', ma: 'M-a (EGX30 < SMA50)', mb: 'M-b (breadth < 35%)', sma20: 'SMA20' };
export const describe = (cfg) => {
  const run = cfg.runner.length === 4 ? 'S|M (low20|choch|M-a|M-b)' : cfg.runner.map((k) => RUNNAME[k]).join(' | ');
  const legs = cfg.partial === 'p3' ? (cfg.mid ? '1/3 at +3 ATR, 1/3 SMA20, 1/3 ' : '1/3 at +3 ATR, 2/3 ') : 'no partial, all ';
  return `${legs}${run}; ${cfg.lock ? '+3R → stop +1R' : 'no lock'}; ${cfg.cap ? 'cap ' + cfg.cap : 'no cap'}; ${cfg.stop === 'struct' ? 'structural stop' : '3-ATR stop'}`;
};
const share = (rows, f) => rows.length ? 100 * rows.filter(f).length / rows.length : 0;

// ---- steps --------------------------------------------------------------------------------------------------------------------------------
export const disc = (rows) => rows.filter((r) => r.close < CUT);
export const conf1 = (rows) => rows.filter((r) => r.open >= CUT);
const WIN = { DISCOVERY: { endBefore: CUT }, 'CONFIRM-1': { startFrom: CUT }, 'CONFIRM-2': {} };
const SIMFROM = { DISCOVERY: '2005-01-01', 'CONFIRM-1': CUT, 'CONFIRM-2': undefined };
const withQ = (rows, set, X, cells) => ({ ...mz(rows, SIMFROM[set]), q: exitQ(rows, X, cells, WIN[set]) });

function stepBaseline(S, X, o) {
  const key = (r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(9)}`;
  o('## ONE reproduction and simH parity (EGX100, all years)', '');
  const J = {};
  for (const name of ['base', 'real']) {
    const ref = runSet(S, X, DEFAULT, FILLS[name]).rows, mine = runH(S, X, ONE_H, name);
    const A = new Set(ref.map(key)), B = new Set(mine.map(key)), diff = [...A].filter((k) => !B.has(k)).length + [...B].filter((k) => !A.has(k)).length;
    const m = met(ref);
    J[name] = { n: m.n, wr: m.wr, pf: m.pf, net: m.net, diff };
    o(`- ${name} fills: one-validate simOne ${fi(ref.length)} trades, WR ${m.wr.toFixed(1)}%, PF ${m.pf.toFixed(2)}, net ${sg(m.net)}%; simH(ONE) ${fi(mine.length)} trades; ${diff} differ: **${diff ? 'DIFFERENT' : 'identical'}**.`);
  }
  o('', 'Published baseline: 3,634–3,637 trades, WR 63.7%, PF 2.28 (base fills, all years).', '');
  if (J.base.diff || J.real.diff) throw new Error('simH parity failed');
  return J;
}

function evalCfg(S, X, cfg, cells) {
  const real = disc(runH(S, X, cfg, 'real')), base = disc(runH(S, X, cfg, 'base'));
  return { real: withQ(real, 'DISCOVERY', X, cells), base: withQ(base, 'DISCOVERY', X, cells), autopsy: autopsy(real) };
}
function autopsy(rows) {
  const g = {}; for (const r of rows) (g[r.reason] ||= []).push(r);
  return Object.fromEntries(Object.entries(g).map(([k, a]) => [k, { n: a.length, wr: share(a, (r) => r.pnl > 0), tot: a.reduce((s, r) => s + r.pnl, 0) }]));
}
function stepDiscovery(S, X, o) {
  const cells = monthCells(S, X, WIN.DISCOVERY);
  const one = evalCfg(S, X, ONE_H, cells);
  const log = [];
  for (const v of variantsHF()) { const x = { ...v, ...evalCfg(S, X, v.cfg, cells) }; x.g = gate(one.real, x.real); log.push(x); }
  const bh = bestH(log);
  for (const v of variantS(bh)) { const x = { ...v, ...evalCfg(S, X, v.cfg, cells) }; x.g = gate(one.real, x.real); log.push(x); }
  if (log.length > CAP) throw new Error('variant cap exceeded');
  o('## DISCOVERY variant log (EGX100, trades CLOSED before 2020, in-sample)', '',
    `${log.length} variants of the ${CAP} allowed: H1 10, H2 5, F 8, S 2 (S-b on ${bh.id}, the best H variant by the gate: verdict, then items met, then sized CAGR). `
    + 'Sized sim: 1% risk at the initial stop, 10 slots, 1× gross, entries 2005–2019. Exit quality = mean of (runner-leg exit "−10% before +10%" in 60 bars − the same stock\'s rate over all bars of the same calendar month), pts; report only.', '');
  o('### Real fills (the gate)', '', ...HEAD('ONE → variant'), plain('ONE (One Position)', one.real));
  for (const x of log) o(cmp(`${x.id}${x.from ? ' (on ' + x.from + ')' : ''}: ${describe(x.cfg)}`, one.real, x.real));
  o('', '### Base fills (reference)', '', ...HEAD('ONE → variant'), plain('ONE (One Position)', one.base));
  for (const x of log) o(cmp(x.id, one.base, x.base));
  o('', '### Gate on DISCOVERY, real fills', '', ...GATE_HEAD('Variant'));
  for (const x of log) o(gateRow(x.id, x.g));
  o('', '### Exit mix, DISCOVERY, real fills (information)', '', '| Model | Exit reason: trades / WR / total % |', '|---|---|');
  for (const [id, a] of [['ONE', one.autopsy], ...log.map((x) => [x.id, x.autopsy])])
    o(`| ${id} | ${Object.entries(a).sort((x, y) => y[1].n - x[1].n).map(([k, v]) => `${k}: ${fi(v.n)} / ${v.wr.toFixed(0)}% / ${sg(v.tot)}%`).join('; ')} |`);
  const pick = pickFinalists(log);
  o('', `Finalist rule → **${pick.picks.join(', ') || 'none'}** (${pick.label}).`, '');
  return { one: { real: one.real, base: one.base }, log: log.map((x) => ({ id: x.id, fam: x.fam, from: x.from, cfg: x.cfg, real: x.real, base: x.base, g: x.g })), bestH: bh.id, pick };
}

// Information only (added after DISCOVERY was read; no rule, gate or variant changes): where the longest losing streak sits
// (entry order, as met()), and the streak under round 4's entry-date cut, to show what the close-date cut does to long holds.
export function streakAt(rows) {
  const a = [...rows].sort((x, y) => x.t - y.t || (x.sym < y.sym ? -1 : x.sym > y.sym ? 1 : 0));
  let best = { n: 0 }, cur = 0, from = null;
  for (const r of a) { if (r.pnl <= 0) { if (!cur) from = r.open; cur++; if (cur > best.n) best = { n: cur, from, to: r.open }; } else cur = 0; }
  return best;
}
function stepStreaks(S, X, o) {
  const J = {};
  const D = JSON.parse(fs.readFileSync(new URL('../../docs/backtests/r5/discovery.json', import.meta.url), 'utf8'));
  o('## Longest losing streak, DISCOVERY, real fills (information)', '', '| Model | Streak (close-date cut, the protocol) | First → last entry of that streak | Streak if cut by entry date (round 4) | Trades closed 2020+ that the close cut drops: n / WR / total % |', '|---|---|---|---|---|');
  for (const [id, cfg] of [['ONE', ONE_H], ...D.log.map((x) => [x.id, x.cfg])]) {
    const all = runH(S, X, cfg, 'real'), dc = disc(all), de = all.filter((r) => r.open < CUT), drop = de.filter((r) => r.close >= CUT);
    const a = streakAt(dc), b = streakAt(de);
    J[id] = { close: a, entry: b, dropped: drop.length };
    o(`| ${id} | ${a.n} | ${a.from} → ${a.to} | ${b.n} | ${drop.length} / ${share(drop, (r) => r.pnl > 0).toFixed(0)}% / ${sg(drop.reduce((s, r) => s + r.pnl, 0))}% |`);
  }
  o('');
  return J;
}

function setsFor(S, X, E, XE, cfg, fills) { return { 'CONFIRM-1': conf1(runH(S, X, cfg, fills)), 'CONFIRM-2': runH(E, XE, cfg, fills, true) }; }
function stepConfirm(S, X, E, XE, o) {
  if (!Object.keys(FINALISTS).length) throw new Error('no finalists committed');
  const XX = { 'CONFIRM-1': X, 'CONFIRM-2': XE };
  const cells = { 'CONFIRM-1': monthCells(S, X, WIN['CONFIRM-1']), 'CONFIRM-2': monthCells(E, XE, WIN['CONFIRM-2']) };
  const mOf = (rows, set) => withQ(rows, set, XX[set], cells[set]);
  const B = {};
  for (const fl of ['real', 'base']) { const R = setsFor(S, X, E, XE, ONE_H, fl); for (const set of Object.keys(R)) (B[fl] ||= {})[set] = mOf(R[set], set); }
  o('## CONFIRM-1 and CONFIRM-2 (quasi-OOS, reused sets; run once; finalists committed before)', '');
  o(`CONFIRM-1 = EGX100 trades opened 2020+; CONFIRM-2 = ${E.symbols.length} OPEN extra stocks, point-in-time liquid entries, all years. Sized sim: CONFIRM-1 entries from 2020; CONFIRM-2 its whole period.`, '');
  const J = { one: B, finalists: {} };
  for (const [id, f] of Object.entries(FINALISTS)) {
    const M = {}, G = {};
    o(`### ${id} (= ${f.from}, ${f.label}): ${describe(f.cfg)}`, '');
    for (const fl of ['real', 'base']) {
      const R = setsFor(S, X, E, XE, f.cfg, fl);
      o(`${fl === 'real' ? 'Real fills (gate)' : 'Base fills (reference)'}:`, '', ...HEAD('ONE → ' + id));
      for (const set of ['CONFIRM-1', 'CONFIRM-2']) { const v = mOf(R[set], set); (M[fl] ||= {})[set] = v; o(plain(`ONE, ${set}`, B[fl][set]), cmp(`${id}, ${set}`, B[fl][set], v)); }
      o('');
    }
    o(...GATE_HEAD('Set (real fills)'));
    for (const set of ['CONFIRM-1', 'CONFIRM-2']) { G[set] = gate(B.real[set], M.real[set]); o(gateRow(set, G[set])); }
    const verdict = combine(Object.values(G).map((g) => g.verdict));
    o('', `**${id}: ${verdict}** (both sets required).`, '');
    J.finalists[id] = { M, G, verdict };
  }
  return J;
}

// EXAM entry point (coordinator only): finalist vs ONE on a symbol list, real and base fills, point-in-time liquid, all years.
// M-b uses the EGX100 breadth series (U = EGX100).
export function runFinalist(id, S, U) {
  const f = FINALISTS[id]; if (!f) throw new Error(`unknown finalist ${id}; known: ${Object.keys(FINALISTS).join(', ') || 'none'}`);
  const X = ctx(S, buildMarket(U)), cells = monthCells(S, X, {}), out = {};
  for (const fl of ['real', 'base']) {
    const b = runH(S, X, ONE_H, fl, true), v = runH(S, X, f.cfg, fl, true);
    out[fl] = { b: { ...mz(b), q: exitQ(b, X, cells, {}) }, v: { ...mz(v), q: exitQ(v, X, cells, {}) } };
    out[fl].g = gate(out[fl].b, out[fl].v);
  }
  return out;
}

function main() {
  const args = parseArgs(), t0 = Date.now();
  const dataDir = path.resolve(args.data || 'data/egx-div'), extraDir = path.resolve(args.extra || path.join(path.dirname(dataDir), 'egx-div-extra'));
  const L = [], o = (...s) => L.push(...(s.length ? s : ['']));
  const finish = (J) => {
    o(`<!-- run time ${((Date.now() - t0) / 1000).toFixed(0)} s -->`);
    const text = L.join('\n');
    if (args.out) fs.writeFileSync(args.out, text + '\n');
    if (args.json) fs.writeFileSync(args.json, JSON.stringify(J, null, 1));
    process.stdout.write(text + '\n');
  };
  const U = loadEgx100(dataDir), M = buildMarket(U);
  if (args.finalist) {
    if (!FINALISTS[args.finalist]) throw new Error(`unknown finalist ${args.finalist}; known: ${Object.keys(FINALISTS).join(', ') || 'none'}`);
    let symbols;
    if (args['symbols-from'] === 'exam') { if (!args['confirm-exam']) throw new Error('EXAM is run once by the coordinator: add --confirm-exam'); symbols = splitExtra(extraDir).exam; }
    else if (args['symbols-from'] === 'open') symbols = splitExtra(extraDir).open;
    else throw new Error('--finalist needs --symbols-from exam|open');
    const S = loadList(symbols, extraDir, dataDir), r = runFinalist(args.finalist, S, U);
    o(`## ${args.finalist} vs ONE on ${symbols.length} stocks (${args['symbols-from']}), point-in-time liquid trades, all years`, '');
    for (const fl of ['real', 'base']) o(`${fl} fills:`, '', ...HEAD('ONE → ' + args.finalist), plain('ONE', r[fl].b), cmp(args.finalist, r[fl].b, r[fl].v), '', ...GATE_HEAD('Gate'), gateRow(fl, r[fl].g), '');
    return finish(r);
  }
  const step = args.step || 'baseline';
  const X = ctx(U, M);
  o(`<!-- r5-hybrid.mjs --step ${step} | ${U.symbols.length} EGX100 stocks -->`, '');
  if (step === 'baseline') return finish(stepBaseline(U, X, o));
  if (step === 'discovery') return finish(stepDiscovery(U, X, o));
  if (step === 'streaks') return finish(stepStreaks(U, X, o));
  if (step === 'confirm') { const E = loadList(splitExtra(extraDir).open, extraDir, dataDir); return finish(stepConfirm(U, X, E, ctx(E, M), o)); }
  throw new Error('unknown --step');
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) main();
