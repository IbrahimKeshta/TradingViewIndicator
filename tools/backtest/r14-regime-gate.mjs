// Round 14 "Astra x beta as a regime-level gate on ONE" (protocol docs/backtests/2026-12-14-r14-regime-gate-protocol.md, commit 6a75a5c).
// Research only: Pine, ThndrX and the shipped model are not touched. EXAM stocks are never loaded by the researcher.
//
//   node tools/backtest/r14-regime-gate.mjs --data <egx-div> --extra <egx-div-extra> --step parity    [--out f.md] [--json f.json] [--cut YYYY-MM-DD]
//   node tools/backtest/r14-regime-gate.mjs --data <egx-div> --extra <egx-div-extra> --step log       [--out f.md] [--json f.json]
//   node tools/backtest/r14-regime-gate.mjs --data <egx-div> --extra <egx-div-extra> --step wf        [--out f.md] [--json f.json] [--cut YYYY-MM-DD]
//   node tools/backtest/r14-regime-gate.mjs --data <egx-div> --extra <egx-div-extra> --step synthetic [--out f.md] [--json f.json]
//   node tools/backtest/r14-regime-gate.mjs ... --exam --confirm-exam --model <id>   # coordinator only; never run by the researcher
//   --cut YYYY-MM-DD truncates every bar series (stocks, EGX30, EGX70) at that date before anything is computed (truncation test).
//
// ---- Operational definitions, written and committed before any round-14 variant was run ------------------------------------------------
// Universe, record, fills: rounds 6-13 unchanged (r13-entry-select.mjs header). EGX100 + the 96 OPEN extras (point-in-time liquid
//   entries); signal = ONE's (r9 signalAt); entry next open; slippage 0.1% EGX30 / 0.2% others per side; commission 0.30% round trip;
//   exits = ONE's via r12 exit12 / ONE_K; trades spanning an unadjusted restructuring or open at the data end are dropped.
//   Record = rows opened 2008-01-01..2026-12-31. ATR = the repo ATR (14-bar SMA of true range, p.atr).
// Simulator (simStock14, per stock, sequential; ONE's busy logic re-run, never a post-hoc deletion): for each free bar i with a ONE
//   signal, the gate test below runs; a blocked / filtered signal is not taken and the stock STAYS FREE (substitution as round 13).
//   Otherwise ONE's trade (fill O[i+1], stop fill - 3a, 1/3 at +3a, SMA20 runner, cap i+120). No gate = ONE trade for trade.
// Features (causal: a block feature uses bars dated BEFORE the block start only):
//   block start = 1 Jan (K, stock-year) or 1 Jan / 1 Apr / 1 Jul / 1 Oct (Q, stock-quarter). For each stock, i0 = its last bar dated
//   before the start; needs i0 >= 251, else the feature is NaN.
//   beta = r10 betaAt(st, i0) (250-bar beta of daily log returns to EGX30, >= 150 matched days).
//   score = mean of Astra long score (astraSeries, script defaults) over bars i0-249..i0 (finite values, >= 150 of them).
//   Cross-sectional cut at each start = r9 quantile (linear) over every universe stock (EGX100 + 96 OPEN extras, as r10 cuts10) with a
//   finite value. At a 1 Jan start the beta cut equals r10 cuts10[Y] (asserted in the test).
//   Block (stock, period) iff  B-q: beta >= cut_q(beta);  S-q: score <= cut_q(score);  B-q&S-r: both (AND). NaN feature or cut -> no block.
//   A signal on bar i is blocked when its stock's block for the period containing date(i) is on.
// M (market-period switch): Astra breadth on date d = share of EGX100 stocks (L.U, not extras) that have a bar on d with index >= 250
//   whose Astra long score >= 80; NaN when fewer than 20 stocks count. For a signal on date D the breadth used is the one of the last
//   breadth date strictly before D (the prior close). M<x: the per-signal round-13 filter S80+B80 (r13 filterOk, s 80, b 80) is applied
//   while breadth < x%; M>=x: while breadth >= x%; otherwise plain ONE. NaN breadth -> switch off (plain ONE).
// H (hybrid): per window, H-K = the best QUALIFYING K slot combined with the best QUALIFYING M slot; H-Q = best qualifying Q + best
//   qualifying M ("best" = highest sized CAGR among the family's qualifying slots, ties: declared order). A slot is formed only when
//   both families have a qualifying member in that window. Combination: a signal is skipped if its stock-period is blocked OR the M
//   switch is on and S80+B80 fails. H neighbours = every neighbour of each component (as single slots; no extra runs).
// R (reference, not selectable): R-S80+B80 and R-S70+B80 = round-13 per-signal filters (r13 filterOk), re-run by this tool.
// Variants: K-B70 K-B80 K-S20 K-S30 K-B80&S30 K-B70&S30 | Q-B80 Q-S30 Q-B80&S30 | M<30 M<40 M<50 M>=30 M>=40 M>=50 | H-K H-Q (<= 2
//   slots; the ≤ 4 cap of the protocol is not reached) | R-S80+B80 R-S70+B80 | neighbour-only (not selectable): Q-B70 Q-S20.
//   Concrete variants = 19 fixed + the distinct H combos formed in any window or on the whole record; the run asserts <= 24.
// Neighbours (adjacent percentile of the same feature / adjacent breadth level, same direction): K-B70 [K-B80], K-B80 [K-B70],
//   K-S20 [K-S30], K-S30 [K-S20], K-B80&S30 [K-B70&S30, K-B70, K-S20], K-B70&S30 [K-B80&S30, K-B80, K-S20], Q-B80 [Q-B70],
//   Q-S30 [Q-S20], Q-B80&S30 [Q-B70, Q-S20], M<30 [M<40], M<40 [M<30, M<50], M<50 [M<40], M>=30 [M>=40], M>=40 [M>=30, M>=50],
//   M>=50 [M>=40]. Edge of grid: K and Q have only one side declared (the cap); stated in the results.
// By construction (stated up front): no slot is excluded. K/Q/M change which signals are taken, so WR, median win, streak, loss and
//   loss per trade can move either way. A slot whose gate never fires inside a window equals ONE there and cannot qualify (the loss,
//   loss/trade, net/trade and CAGR tests are strict). Fewer-trades illusion: a block shrinks TOTAL loss just by trading less; the
//   per-trade lines, the shuffled streak and the sized book are the honest tests. K-B70 / K-S30 block about 30% of stock-years by
//   construction, K-B80 / Q-B80 about 20%; AND blocks far fewer.
// Streaks: entry order (anchor time) and exit order (close date); alphabetical ties as before AND the mean of 20 shuffled tie orders
//   (seeds 14701..14720; random key per row, sort by time then key).
// Selection (per test year Y; training rows = trades CLOSED before Y-01-01, from 2001; sized = eqSim12 1% risk / 10 slots / 1x from
//   2001-01-01, mean of 20 tie orders (shuf12)). qualifies(v) vs ONE on the same window: WR >= ONE's; mean shuffled entry-order streak
//   <= ONE's mean; median win >= ONE's - 0.5 pt; total loss smaller AND loss per trade smaller (strict); net per trade higher (strict);
//   sized DD not deeper; trades >= 40% of ONE's; v's sized CAGR > ONE's AND every neighbour's > ONE's. Score = sized CAGR; pick = the
//   highest-scoring qualifying slot (ties: declared order K, Q, M, H). None -> ONE. 2008 IS FORCED TO ONE (asserted).
// Record: r6 chain() (year Y takes pick(Y)'s trades opened in Y; a stock still busy with the previous record trade is skipped).
// Controls (C, not selectable; 20 seeds):
//   block coin (K, Q, and the block part of H): the variant's pooled share p = blocked / eligible stock-periods over every period
//   2001-2026 (eligible = the variant's feature(s) finite at the period start, i.e. known at the start). Coin: each eligible
//   stock-period is blocked iff u < p, u from rng(140000 + 1000 x seed + stock index), one draw per period in period order (draws do
//   not depend on prices or signals: causal, no in-year information).
//   period coin (M, and the M part of H): the variant's on/off state per breadth date (2001+) is cut into runs; on-runs and off-runs are
//   each shuffled (rng(150000 + 1000 x seed)) and re-interleaved (the state with more runs starts; equal counts: coin flip), so the
//   time share and every run length are kept. A signal reads the coin state of the prior breadth date, as the real switch.
//   H control replaces both parts. Record control = the record chained with each picked year's control rows (ONE years stay ONE).
// Gate (record vs ONE's record, 2008-2026; sized = shuffle mean of 20 tie orders for both):
//   1 net: sized CAGR higher AND net per trade higher (a CAGR gain <= 3 pts is labelled 'tie': it never passes without net/trade);
//   2 losses: total loss, loss per trade and average loser smaller (strict);
//   3 drawdown: sized DD shallower by MORE than 1 pt (shuffle mean) AND per-year sized DD >= ONE's - 2 in >= 15/19 years;
//   4 keep: WR >= ONE's; mean shuffled streak, entry AND exit order, <= ONE's; median win >= ONE's - 0.5 pt (absolute median win vs
//     |median loss| also stated);
//   5 both periods (opened < 2020 / >= 2020) each keep items 2 and 4 (WR may dip <= 1 pt below ONE's in at most one period);
//   6 controls: the record beats its record control on sized CAGR AND loss per trade in >= 18/20 seeds; equal-count top-trade removal
//     (k = ceil(5% x the larger count)) keeps the sized-CAGR lead; double costs (0.60%, 2x slippage, same picks) reported,
//     'cost-fragile' if an item 1-5 fails only there;
//   7 robustness: every picked year's pick passed its neighbours in its window, AND each picked model qualified in at least one
//     training window ending <= 2017 (test year <= 2018, 2008's forced window included); else labelled "post-2018 only" (item 7 fails).
//   PASS = 1-7. PROMISING = 2 and 4 hold and every missed item among 1, 3, 5, 6, 7 is missed by the small margin: 1 CAGR >= ONE's - 1
//   pt with net per trade higher; 3 DD shallower by >= 0 (<= 1 pt short) and >= 13 years; 6 >= 16/20 seeds (equal count must hold);
//   7 at most 2 picked years without passing neighbours and the pre-2018 test met; 5 has no stated margin. Else FAIL.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from './egx100-common.mjs';
import { spansJump } from './standard-report.mjs';
import { slipFor, rng } from './one-validate.mjs';
import { liquidAt } from './loss-before-target.mjs';
import { splitExtra, CUT } from './research-split.mjs';
import { loadList } from './rd-breakout.mjs';
import { streakAt } from './r5-hybrid.mjs';
import { ctx6, run6, ONE_M, chain, trainRows, parity, YEARS, WF_FROM, TRAIN_FROM } from './r6-f04.mjs';
import { streakExit } from './r8-f04.mjs';
import { tables, slim, basic, rec08, signalAt, shuffleBars, metrics, quantile, features } from './r9-stocks.mjs';
import { betaAt, cuts10 } from './r10-beta.mjs';
import { exit12, ONE_K, metrics12, shuf12, yearly12 } from './r12-one-loss.mjs';
import { load13, filterOk, runAll13, equalCount13, ctlVerdict, readAstraRef } from './r13-entry-select.mjs';
import { astraSeries } from './research/astra/astra-check.mjs';

export const CAP = 24;
export const COMM = 0.30;
export const SB80 = Object.freeze({ s: 80, b: 80, w: null });
export const ONE_G = Object.freeze({ blk: null, m: null, sig: null });
const G = (x) => Object.freeze({ ...ONE_G, ...x });
export const FIXED = {
  'K-B70': G({ blk: { per: 'Y', b: 70 } }), 'K-B80': G({ blk: { per: 'Y', b: 80 } }), 'K-S20': G({ blk: { per: 'Y', s: 20 } }), 'K-S30': G({ blk: { per: 'Y', s: 30 } }),
  'K-B80&S30': G({ blk: { per: 'Y', b: 80, s: 30 } }), 'K-B70&S30': G({ blk: { per: 'Y', b: 70, s: 30 } }),
  'Q-B80': G({ blk: { per: 'Q', b: 80 } }), 'Q-S30': G({ blk: { per: 'Q', s: 30 } }), 'Q-B80&S30': G({ blk: { per: 'Q', b: 80, s: 30 } }),
  'M<30': G({ m: { dir: '<', x: 30 } }), 'M<40': G({ m: { dir: '<', x: 40 } }), 'M<50': G({ m: { dir: '<', x: 50 } }),
  'M>=30': G({ m: { dir: '>=', x: 30 } }), 'M>=40': G({ m: { dir: '>=', x: 40 } }), 'M>=50': G({ m: { dir: '>=', x: 50 } }),
  'R-S80+B80': G({ sig: { s: 80, b: 80, w: null } }), 'R-S70+B80': G({ sig: { s: 70, b: 80, w: null } }),
  'Q-B70': G({ blk: { per: 'Q', b: 70 } }), 'Q-S20': G({ blk: { per: 'Q', s: 20 } }),
};
export const K_SLOTS = ['K-B70', 'K-B80', 'K-S20', 'K-S30', 'K-B80&S30', 'K-B70&S30'];
export const Q_SLOTS = ['Q-B80', 'Q-S30', 'Q-B80&S30'];
export const M_SLOTS = ['M<30', 'M<40', 'M<50', 'M>=30', 'M>=40', 'M>=50'];
export const R_ROWS = ['R-S80+B80', 'R-S70+B80'];
export const NB_ONLY = ['Q-B70', 'Q-S20'];
export const BASE_SLOTS = [...K_SLOTS, ...Q_SLOTS, ...M_SLOTS];
export const H_SLOTS = ['H-K', 'H-Q'];
const NEIGH = {
  'K-B70': ['K-B80'], 'K-B80': ['K-B70'], 'K-S20': ['K-S30'], 'K-S30': ['K-S20'], 'K-B80&S30': ['K-B70&S30', 'K-B70', 'K-S20'], 'K-B70&S30': ['K-B80&S30', 'K-B80', 'K-S20'],
  'Q-B80': ['Q-B70'], 'Q-S30': ['Q-S20'], 'Q-B80&S30': ['Q-B70', 'Q-S20'],
  'M<30': ['M<40'], 'M<40': ['M<30', 'M<50'], 'M<50': ['M<40'], 'M>=30': ['M>=40'], 'M>=40': ['M>=30', 'M>=50'], 'M>=50': ['M>=40'],
};
export const isH = (id) => id.includes('+M');
export const hParts = (id) => { const k = id.indexOf('+M'); return [id.slice(0, k), id.slice(k + 1)]; };
export const hId = (blkId, mId) => `${blkId}+${mId}`;
export function neighbours(id) {
  if (id === 'ONE' || R_ROWS.includes(id) || NB_ONLY.includes(id)) return [];
  if (isH(id)) { const out = []; for (const c of hParts(id)) for (const x of NEIGH[c]) if (!out.includes(x)) out.push(x); return out; }
  if (!NEIGH[id]) throw new Error('unknown variant ' + id);
  return NEIGH[id];
}
export function knobsOf(id) {
  if (id === 'ONE') return ONE_G;
  if (isH(id)) { const [b, m] = hParts(id); if (!FIXED[b]?.blk || !FIXED[m]?.m) throw new Error('bad hybrid ' + id); return G({ blk: FIXED[b].blk, m: FIXED[m].m }); }
  const k = FIXED[id]; if (!k) throw new Error('unknown variant ' + id); return k;
}
export const famOf = (id) => (id === 'ONE' ? 'ONE' : isH(id) ? 'H' : id[0]);
export function describe(id) {
  if (id === 'ONE') return 'ONE (next-open entry, 1/3 at +3 ATR, SMA20 runner, 3-ATR stop, cap 120)';
  const k = knobsOf(id), s = [];
  if (k.blk) {
    const per = k.blk.per === 'Y' ? 'stock-year (1 Jan)' : 'stock-quarter';
    const c = []; if (k.blk.b != null) c.push(`beta ≥ ${k.blk.b}th pct`); if (k.blk.s != null) c.push(`mean Astra score (250 bars) ≤ ${k.blk.s}th pct`);
    s.push(`block the ${per} if ${c.join(' AND ')}`);
  }
  if (k.m) s.push(`S80+B80 per-signal filter while Astra breadth (prior close) ${k.m.dir === '<' ? '<' : '≥'} ${k.m.x}%, else ONE`);
  if (k.sig) s.push(`per-signal: skip if Astra score < ${k.sig.s} or beta ≥ prior-year ${k.sig.b}th pct (round 13)`);
  return s.join('; ');
}

// ---- block features -------------------------------------------------------------------------------------------------------------------
export const periodKey = (date, per) => (per === 'Y' ? date.slice(0, 4) : `${date.slice(0, 4)}Q${Math.floor((+date.slice(5, 7) - 1) / 3) + 1}`);
export const periodStart = (key) => (key.includes('Q') ? `${key.slice(0, 4)}-${String(3 * (+key.slice(5) - 1) + 1).padStart(2, '0')}-01` : `${key}-01-01`);
export function periodKeys(per, y0 = 2001, y1 = 2026) { const out = []; for (let Y = y0; Y <= y1; Y++) { if (per === 'Y') out.push(String(Y)); else for (let q = 1; q <= 4; q++) out.push(`${Y}Q${q}`); } return out; }
export function scoreMean(st, i0) {
  if (i0 < 251) return NaN; const ls = st.astra.ls; let s = 0, c = 0;
  for (let k = i0 - 249; k <= i0; k++) if (Number.isFinite(ls[k])) { s += ls[k]; c++; }
  return c >= 150 ? s / c : NaN;
}
// per stock, per period key: { beta, score } at the last bar before the period start
export function featAt(st, key) {
  if (!st._pf) st._pf = new Map();
  if (!st._pf.has(key)) {
    const i0 = features(st).lastBefore(periodStart(key));
    st._pf.set(key, i0 < 251 ? { beta: NaN, score: NaN, i0 } : { beta: betaAt(st, i0), score: scoreMean(st, i0), i0 });
  }
  return st._pf.get(key);
}
export function blockCuts(stocks, per) {
  const out = {};
  for (const key of periodKeys(per)) {
    const be = [], sc = [];
    for (const st of stocks) { const f = featAt(st, key); if (Number.isFinite(f.beta)) be.push(f.beta); if (Number.isFinite(f.score)) sc.push(f.score); }
    out[key] = { beta: { 70: quantile(be, 0.7), 80: quantile(be, 0.8) }, score: { 20: quantile(sc, 0.2), 30: quantile(sc, 0.3) }, nb: be.length, ns: sc.length };
  }
  return out;
}
// eligible: the variant's features (and cuts) are finite at the start; blocked: the rule fires
export function blockState(st, blk, key, cuts) {
  const f = featAt(st, key), c = cuts[blk.per][key];
  if (!c) return { elig: false, blocked: false };
  const okB = blk.b == null || (Number.isFinite(f.beta) && Number.isFinite(c.beta[blk.b])), okS = blk.s == null || (Number.isFinite(f.score) && Number.isFinite(c.score[blk.s]));
  if (!okB || !okS) return { elig: false, blocked: false };
  const hitB = blk.b == null || f.beta >= c.beta[blk.b], hitS = blk.s == null || f.score <= c.score[blk.s];
  return { elig: true, blocked: hitB && hitS };
}
const blkKey = (blk) => `${blk.per}|${blk.b ?? ''}|${blk.s ?? ''}`;
export function blockedSet(st, blk, cuts) {
  if (!st._bs) st._bs = new Map();
  const k = blkKey(blk);
  if (!st._bs.has(k)) { const s = new Set(); for (const key of periodKeys(blk.per)) if (blockState(st, blk, key, cuts).blocked) s.add(key); st._bs.set(k, s); }
  return st._bs.get(k);
}
export function pooledShare(stocks, blk, cuts) {
  let e = 0, b = 0; for (const st of stocks) for (const key of periodKeys(blk.per)) { const x = blockState(st, blk, key, cuts); if (x.elig) { e++; if (x.blocked) b++; } }
  return { elig: e, blocked: b, share: e ? b / e : 0 };
}
export function blockCoin(stocks, blk, cuts, share, seed) {
  return stocks.map((st, k) => { const r = rng(140000 + 1000 * seed + k), s = new Set(); for (const key of periodKeys(blk.per)) { const u = r(); if (blockState(st, blk, key, cuts).elig && u < share) s.add(key); } return s; });
}

// ---- Astra breadth (M) ----------------------------------------------------------------------------------------------------------------
export function buildBreadth14(egx100) {
  const cnt = new Map();
  for (const st of egx100) { const ls = st.astra.ls; st.bars.forEach((b, i) => { if (i < 250 || !Number.isFinite(ls[i])) return; const c = cnt.get(b.date) || [0, 0]; c[0]++; if (ls[i] >= 80) c[1]++; cnt.set(b.date, c); }); }
  const dates = [...cnt.keys()].sort(), v = Float64Array.from(dates, (d) => { const [n, h] = cnt.get(d); return n >= 20 ? 100 * h / n : NaN; });
  return { dates, v };
}
// per stock bar: index of the last breadth date strictly before the bar's date (-1 if none)
export function attachBreadth(st, BRA) {
  const d = BRA.dates, n = st.bars.length, k = new Int32Array(n); let j = -1;
  for (let i = 0; i < n; i++) { const di = st.bars[i].date; while (j + 1 < d.length && d[j + 1] < di) j++; k[i] = j; }
  st.brK = k; st.BRA = BRA;
}
export const mOn = (m, v) => Number.isFinite(v) && (m.dir === '<' ? v < m.x : v >= m.x);
export const mSeries = (BRA, m) => Uint8Array.from(BRA.v, (v) => (mOn(m, v) ? 1 : 0));
export function periodCoin(state, seed, from = 0) {
  const runs = [[], []]; let cur = state[from], len = 0;
  for (let k = from; k < state.length; k++) { if (state[k] === cur) len++; else { runs[cur].push(len); cur = state[k]; len = 1; } }
  if (len) runs[cur].push(len);
  const r = rng(150000 + 1000 * seed), shuf = (a) => { a = [...a]; for (let q = a.length - 1; q > 0; q--) { const j = Math.floor(r() * (q + 1)); [a[q], a[j]] = [a[j], a[q]]; } return a; };
  const on = shuf(runs[1]), off = shuf(runs[0]);
  let s = on.length > off.length ? 1 : off.length > on.length ? 0 : r() < 0.5 ? 1 : 0;
  const out = new Uint8Array(state.length); for (let k = 0; k < from; k++) out[k] = state[k];
  let pos = from, a = 0, b = 0;
  while (a < on.length || b < off.length) { const L = s ? on[a++] : off[b++]; if (L == null) { s = 1 - s; continue; } out.fill(s, pos, pos + L); pos += L; s = 1 - s; }
  if (pos !== state.length) throw new Error('period coin length mismatch');
  return out;
}

// ---- simulator ---------------------------------------------------------------------------------------------------------------------
// opt.cost { comm, slipMul }; opt.tally { ev, pass }; opt.coin { blk: Set of blocked period keys (replaces the real block), m: Uint8Array state per breadth date }
export function gateOk(st, kn, i, cuts, coin = null) {
  const date = st.p.bars[i].date;
  if (kn.blk) { const key = periodKey(date, kn.blk.per), set = coin?.blk ?? blockedSet(st, kn.blk, cuts); if (set.has(key)) return false; }
  if (kn.m) { const k = st.brK[i], on = k < 0 ? false : coin?.m ? coin.m[k] === 1 : mOn(kn.m, st.BRA.v[k]); if (on && !filterOk(st, SB80, i)) return false; }
  if (kn.sig && !filterOk(st, kn.sig, i)) return false;
  return true;
}
export function simStock14(st, kn, opt = {}) {
  const p = st.p, C = p.C, O = p.O, n = C.length, rows = [], tick = st.mintick ?? 0.01, buf = (x) => x + Math.max(tick, 0.001 * x);
  const comm = opt.cost?.comm ?? COMM, slip = (slipFor(st.sym) / 100) * (opt.cost?.slipMul ?? 1), T = opt.tally, has = !!(kn.blk || kn.m || kn.sig);
  let busy = -1;
  for (let i = 260; i < n - 2; i++) {
    if (i <= busy) continue;
    const src = signalAt(p, st.ict, i);
    if (!src) continue;
    if (has) { const ok = gateOk(st, kn, i, opt.cuts ?? st.CUTS, opt.coin); if (T) { T.ev++; if (ok) T.pass++; } if (!ok) continue; }
    const a = p.atr[i], kb = i + 1, ef = O[kb];
    const x = exit12(p, st.d, i, kb, ef, true, ef, a, ONE_K, 1, buf);
    if (!x) continue;
    busy = x.j;
    const l = x.legs[0], pnl = 100 * ((l.val * (1 - slip)) / (ef * (1 + slip)) - 1) - comm, stopPct = 100 * 3 * a / ef;
    rows.push({ sym: st.sym, open: p.bars[i].date, close: p.bars[x.j].date, t: p.bars[i].time, pnl, R: pnl / stopPct, stopPct, bars: x.j - i, src,
      reason: x.reason, targetHit: x.act >= 0, openIdx: i, closeIdx: x.j, entryIdx: kb, sigIdx: i, sigDate: p.bars[i].date, e: ef, e1: ef, a, act: x.act, dep: 1 });
  }
  return rows;
}
export function runAll14(stocks, kn, opt = {}) {
  const out = [];
  stocks.forEach((st, k) => { const coin = opt.coinOf ? opt.coinOf(st, k) : null; for (const r of simStock14(st, kn, { ...opt, coin })) if (st.valid(r)) out.push(r); });
  return out;
}
// control coin factory for a variant: block part from the pooled share, M part from the shuffled runs
export function coinFactory(stocks, kn, cuts, BRA, seed, shares) {
  const bc = kn.blk ? blockCoin(stocks, kn.blk, cuts, shares.get(blkKey(kn.blk)).share, seed) : null;
  const from = BRA ? Math.max(0, BRA.dates.findIndex((d) => d >= '2001-01-01')) : 0;
  const mc = kn.m ? periodCoin(mSeries(BRA, kn.m), seed, from) : null;
  return (st, k) => ({ blk: bc ? bc[k] : null, m: mc });
}

// ---- streaks on shuffled tie orders ----------------------------------------------------------------------------------------------------
function runMax(a) { let best = 0, cur = 0; for (const r of a) { if (r.pnl <= 0) { cur++; if (cur > best) best = cur; } else cur = 0; } return best; }
export function streakShuf(rows, n = 20, seed0 = 14700) {
  const E = [], X = [];
  for (let s = 1; s <= n; s++) {
    const r = rng(seed0 + s), key = new Map(rows.map((x) => [x, r()]));
    E.push(runMax([...rows].sort((a, b) => a.t - b.t || key.get(a) - key.get(b))));
    X.push(runMax([...rows].sort((a, b) => (a.close < b.close ? -1 : a.close > b.close ? 1 : key.get(a) - key.get(b)))));
  }
  const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  return { e: mean(E), x: mean(X), eMin: Math.min(...E), eMax: Math.max(...E), xMin: Math.min(...X), xMax: Math.max(...X) };
}
export function metrics14(rows, from, { sh = true } = {}) { const m = metrics12(rows, from, { sh }); m.ss = rows.length ? streakShuf(rows) : { e: 0, x: 0, eMin: 0, eMax: 0, xMin: 0, xMax: 0 }; return m; }

// ---- selection ------------------------------------------------------------------------------------------------------------------------
const median = (a) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export function wstats14(rows, from) {
  const b = basic(rows), W = rows.filter((r) => r.pnl > 0).map((r) => r.pnl), sh = rows.length ? shuf12(rows, from) : { cagr: 0, dd: 0 };
  return { n: b.n, wr: b.wr, loss: b.loss, lossPT: b.lossPT, net: b.net, netPT: b.netPT, medWin: median(W), streak: rows.length ? streakShuf(rows).e : 0, cagr: sh.cagr, dd: sh.dd };
}
export const WHY = ['WR', 'streak', 'medWin', 'loss', 'lossPT', 'netPT', 'DD', 'n40', 'CAGR', 'nb'];
const ORDER = (id) => (famOf(id) === 'K' ? 0 : famOf(id) === 'Q' ? 1 : famOf(id) === 'M' ? 2 : 3);
export function selectWin14(trainOf, from, { forceOne = false } = {}) {
  const cache = new Map();
  const sc = (id) => { if (!cache.has(id)) cache.set(id, { id, ...wstats14(trainOf(id), from) }); return cache.get(id); };
  const one = sc('ONE');
  const tests = (s) => ({ WR: s.wr >= one.wr, streak: s.streak <= one.streak, medWin: s.medWin >= one.medWin - 0.5, loss: s.loss > one.loss, lossPT: s.lossPT > one.lossPT,
    netPT: s.netPT > one.netPT, DD: s.dd >= one.dd, n40: s.n >= 0.4 * one.n, CAGR: s.cagr > one.cagr });
  const judge = (slot, id) => {
    const s = sc(id), t = tests(s), nb = neighbours(id).map((x) => ({ id: x, ok: sc(x).n > 0 && sc(x).cagr > one.cagr }));
    const why = WHY.filter((w) => (w === 'nb' ? !nb.every((x) => x.ok) : !t[w]));
    return { slot, ...s, nb, qualifies: s.n > 0 && !why.length, why };
  };
  const scores = BASE_SLOTS.map((id) => judge(id, id));
  const best = (arr) => arr.filter((s) => s.qualifies).reduce((x, s) => (!x || s.cagr > x.cagr ? s : x), null);
  const bK = best(scores.filter((s) => famOf(s.id) === 'K')), bQ = best(scores.filter((s) => famOf(s.id) === 'Q')), bM = best(scores.filter((s) => famOf(s.id) === 'M'));
  const hs = [];
  if (bK && bM) hs.push(['H-K', hId(bK.id, bM.id)]);
  if (bQ && bM) hs.push(['H-Q', hId(bQ.id, bM.id)]);
  for (const [slot, id] of hs) scores.push(judge(slot, id));
  const top = scores.filter((s) => s.qualifies).reduce((x, s) => (!x || s.cagr > x.cagr || (s.cagr === x.cagr && ORDER(s.id) < ORDER(x.id)) ? s : x), null);
  const pick = forceOne ? null : top;
  return { one, scores, hybrids: hs.map(([slot, id]) => ({ slot, id })), pick: pick ? pick.id : 'ONE', fallback: !pick, forced: forceOne, wouldPick: top ? top.id : 'ONE' };
}
export const selectYear14 = (Y, rowsOf) => ({ Y, ...selectWin14((id) => trainRows(rowsOf(id), Y), TRAIN_FROM, { forceOne: Y === 2008 }) });

// ---- gate -------------------------------------------------------------------------------------------------------------------------------
const g2of = (v, b) => v.loss > b.loss && v.lossPT > b.lossPT && v.avgLoss > b.avgLoss;
const g4of = (v, b, wrTol = 0) => v.wr >= b.wr - wrTol && v.ss.e <= b.ss.e && v.ss.x <= b.ss.x && v.medWin >= b.medWin - 0.5;
export const RULES14 = { g1: '1 CAGR ↑, net/t ↑', g2: '2 loss, loss/t, avg loser ↓', g3: '3 DD > 1 pt shallower, ≥15/19 yrs', g4: '4 WR, shuffled streaks, med win', g5: '5 both periods keep 2+4', g6: '6 controls', g7: '7 robust, pre-2018' };
// robust = { bad: picked years without passing neighbours, pre2018: every used pick qualified in a window ending <= 2017 }
export function gate14(b, v, yb, yv, sp, cv, eq, robust) {
  const yearsOk = YEARS.filter((Y) => yv[Y].dd >= yb[Y].dd - 2).length;
  const dC = v.shf.cagr - b.shf.cagr, dD = v.shf.dd - b.shf.dd;
  const per = ['pre', 'post'].map((k) => ({ k, g2: g2of(sp[k][1], sp[k][0]), g4: g4of(sp[k][1], sp[k][0], 1), dip: sp[k][1].wr < sp[k][0].wr }));
  const g = {
    g1: dC > 0 && v.netPT > b.netPT,
    g2: g2of(v, b),
    g3: dD > 1 && yearsOk >= 15,
    g4: g4of(v, b),
    g5: per.every((x) => x.g2 && x.g4) && per.filter((x) => x.dip).length <= 1,
    g6: cv ? cv.ok && eq.ok : null,
    g7: robust.bad === 0 && robust.pre2018,
    yearsOk, dC, dD, per,
    cagrLabel: dC > 3 ? 'higher' : dC > 0 ? 'higher, inside the ±3 pt tie-order noise (tie)' : dC >= -3 ? 'lower, inside the ±3 pt noise (tie)' : 'lower',
    ddLabel: dD > 3 ? 'shallower' : dD > 0 ? 'shallower, inside the ±3 pt noise' : dD >= -3 ? 'deeper, inside the ±3 pt noise' : 'deeper',
  };
  const s1 = g.g1 || (dC >= -1 && v.netPT > b.netPT), s3 = g.g3 || (dD >= 0 && yearsOk >= 13), s5 = g.g5;
  const s6 = g.g6 === null || g.g6 || (cv.small && eq.ok), s7 = g.g7 || (robust.bad <= 2 && robust.pre2018);
  const keys = ['g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7'].filter((k) => g[k] !== null);
  g.verdict = keys.every((k) => g[k]) ? 'PASS' : g.g2 && g.g4 && s1 && s3 && s5 && s6 && s7 ? 'PROMISING' : 'FAIL';
  g.miss = keys.filter((k) => !g[k]);
  return g;
}

// ---- formatting -----------------------------------------------------------------------------------------------------------------------
const fi = (x) => Math.round(x).toLocaleString('en-US');
const sg = (x, d = 0) => (!Number.isFinite(x) ? '—' : (x >= 0 ? '+' : '−') + (d ? Math.abs(x).toFixed(d) : fi(Math.abs(x))));
const pc = (x, d = 0) => (Number.isFinite(x) ? x.toFixed(d) + '%' : '—');
const yn = (x) => (x === null ? '—' : x ? '✅' : '❌');
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const mk = (v, b, dir) => (v === b ? '' : (dir > 0 ? v > b : v < b) ? ' 🟢' : ' 🔴');
// table (d): streaks in both orders, alphabetical and shuffled
function streakTable(o, list, ref = 0) {
  const b = list[ref][1];
  o('(d) Streaks: alphabetical ties and the mean of 20 shuffled tie orders (lower is better)', '', '| Model | Entry (alpha) | Entry (shuffled mean, min…max) | Exit (alpha) | Exit (shuffled mean, min…max) |', '|---|---|---|---|---|');
  list.forEach(([lab, m], k) => {
    const B = k === ref, w = (s) => (B ? `**${s}**` : s);
    o(`| ${B ? `**${lab}**` : lab} | ${w(m.streakE + (B ? '' : mk(m.streakE, b.streakE, -1)))} | ${w(`${m.ss.e.toFixed(1)} (${m.ss.eMin}…${m.ss.eMax})` + (B ? '' : mk(+m.ss.e.toFixed(1), +b.ss.e.toFixed(1), -1)))} | ${w(m.streakX + (B ? '' : mk(m.streakX, b.streakX, -1)))} | ${w(`${m.ss.x.toFixed(1)} (${m.ss.xMin}…${m.ss.xMax})` + (B ? '' : mk(+m.ss.x.toFixed(1), +b.ss.x.toFixed(1), -1)))} |`);
  });
  o('');
}
const tables14 = (o, list) => { tables(o, list); streakTable(o, list); };
const slim14 = (m) => ({ ...slim(m), ss: m.ss });

// ---- loading ------------------------------------------------------------------------------------------------------------------------
export function load14(args) {
  const L = load13(args);   // EGX100 + splitExtra(...).open only; Astra series and r10 cuts attached (st.astra, st.C10)
  L.CUTS = { Y: blockCuts(L.stocks, 'Y'), Q: blockCuts(L.stocks, 'Q') };
  const u = new Set(L.U.symbols);
  L.BRA = buildBreadth14(L.stocks.filter((s) => u.has(s.sym)));
  for (const st of L.stocks) { st.CUTS = L.CUTS; attachBreadth(st, L.BRA); }
  L.shares = new Map();
  for (const id of Object.keys(FIXED)) { const b = FIXED[id].blk; if (b && !L.shares.has(blkKey(b))) L.shares.set(blkKey(b), pooledShare(L.stocks, b, L.CUTS)); }
  return L;
}
function rowsFactory(L, cost = null) {
  const cache = new Map(), tallies = new Map(), ctl = new Map();
  const rowsOf = (id) => {
    if (!cache.has(id)) {
      if (id !== 'ONE' && !FIXED[id] && !isH(id)) throw new Error('unknown variant ' + id);
      const T = { ev: 0, pass: 0 }; cache.set(id, runAll14(L.stocks, knobsOf(id), { cost, tally: T, cuts: L.CUTS })); tallies.set(id, T);
      const conc = [...cache.keys()].filter((x) => x !== 'ONE');
      if (conc.length > CAP) throw new Error(`concrete variant cap ${CAP} exceeded: ${conc.join(', ')}`);
    }
    return cache.get(id);
  };
  const tallyOf = (id) => { rowsOf(id); return tallies.get(id); };
  const ctlRows = (id, seed) => {
    const key = `${id}|${seed}`;
    if (!ctl.has(key)) { const kn = knobsOf(id); ctl.set(key, id === 'ONE' || (!kn.blk && !kn.m) ? rowsOf(id) : runAll14(L.stocks, kn, { cost, cuts: L.CUTS, coinOf: coinFactory(L.stocks, kn, L.CUTS, L.BRA, seed, L.shares) })); }
    return ctl.get(key);
  };
  return { rowsOf, tallyOf, ctlRows, computed: () => [...cache.keys()] };
}

// ---- parity ----------------------------------------------------------------------------------------------------------------------------
function checkParity(L, F, o) {
  const one6 = [...run6(L.U, L.X, ONE_M, 'r6'), ...run6(L.E, L.XE, ONE_M, 'r6', true)], mine = F.rowsOf('ONE'), dif = parity(one6, mine);
  o(`- Parity: r14 engine with no gate ${fi(mine.length)} trades vs round-6 run6(ONE_M, 'r6') ${fi(one6.length)} trades (EGX100 + 96 OPEN extras, all years): ${dif} differ: **${dif ? 'DIFFERENT' : 'identical'}**.`);
  if (dif) throw new Error('ONE parity failed');
  const dR = R_ROWS.map((id) => { const kn = knobsOf(id).sig, a = runAll13(L.stocks, { s: kn.s, b: kn.b, w: null }), b = F.rowsOf(id); return [id, a.length, b.length, parity(a, b)]; });
  o(`- Round-13 parity of the reference rows (r13 runAll13 with the same knobs vs this tool): ${dR.map(([id, a, b, d]) => `${id} ${fi(b)} vs ${fi(a)} trades, ${d} differ`).join('; ')}.`);
  if (dR.some((x) => x[3])) throw new Error('R parity failed');
  let cutDiff = 0; for (const Y of Object.keys(L.CUTS.Y)) for (const q of [70, 80]) { const a = L.CUTS.Y[Y].beta[q], b = L.C10[+Y]?.beta?.[q]; if (!(Number.isNaN(a) && Number.isNaN(b)) && a !== b) cutDiff++; }
  o(`- 1-Jan beta cuts (K) vs r10 cuts10 (the round-13 B cut): ${cutDiff} of ${2 * Object.keys(L.CUTS.Y).length} differ.`);
  if (cutDiff) throw new Error('K beta cut parity failed');
  const one = metrics14(rec08(mine), WF_FROM);
  o('- Published (round 13, same data day): ONE 4,267 trades 2008–2026, WR 61.87%, loss/trade −5.360%, net/trade +5.030%, median win +11.20%; round-13 review: shuffled entry streak 16–20, mean 18.0; sized shuffle mean 13.47%.',
    `- Here: ONE ${fi(one.n)} trades, WR ${one.wr.toFixed(2)}%, net ${sg(one.net)}%, net/trade ${sg(one.netPT, 3)}%, total loss ${sg(one.loss)}%, loss/trade ${sg(one.lossPT, 3)}%, median win ${sg(one.medWin, 2)}%, entry streak ${one.streakE} (alphabetical) / ${one.ss.e.toFixed(1)} (shuffled mean, ${one.ss.eMin}…${one.ss.eMax}), exit streak ${one.streakX} / ${one.ss.x.toFixed(1)}, sized ${one.sim.cagr.toFixed(2)}% / ${one.sim.dd.toFixed(2)}% (alphabetical ties), shuffle mean ${one.shf.cagr.toFixed(2)}% / ${one.shf.dd.toFixed(2)}%.`, '');
  return { n6: one6.length, n: mine.length, dif, R: dR, cutDiff, one: slim14(one) };
}
function astraParity(L, o) {
  const one = [...run6(L.U, L.X, ONE_M, 'r6'), ...run6(L.E, L.XE, ONE_M, 'r6', true)].filter((r) => r.open >= WF_FROM), T = [60, 65, 70, 75, 80];
  const cnt = Object.fromEntries(T.map((t) => [t, one.filter((r) => L.bySym.get(r.sym).astra.ls[r.openIdx] >= t).length])), ref = readAstraRef(L.astraRef), ok = T.every((t) => cnt[t] === ref[t]);
  o(`- Astra score parity (ONE trades opened 2008+ with long score ≥ t vs astra-check re-run ${path.basename(L.astraRef)}): ${T.map((t) => `${t}: ${cnt[t]} (${ref[t]})`).join('; ')} → **${ok ? 'identical' : 'DIFFERENT'}**.`, '');
  if (!ok) throw new Error('Astra parity failed');
  return { cnt, ref, ok };
}
function stepParity(L, o) { const F = rowsFactory(L); o('## Parity and baseline reproduction', ''); const J = { parity: checkParity(L, F, o) }; if (!L.cut) J.astra = astraParity(L, o); return J; }

// ---- mechanism description --------------------------------------------------------------------------------------------------------------
function mechRow(L, F, id, M, Mone) {
  const kn = knobsOf(id), T = F.tallyOf(id), cells = [];
  if (kn.blk) { const s = L.shares.get(blkKey(kn.blk)); cells.push(`${fi(s.blocked)} / ${fi(s.elig)} (${pc(100 * s.share, 1)})`); } else cells.push('—');
  if (kn.m) { const st = mSeries(L.BRA, kn.m), from = L.BRA.dates.findIndex((d) => d >= '2001-01-01'); let on = 0; for (let k = from; k < st.length; k++) on += st[k]; cells.push(pc(100 * on / (st.length - from), 1)); } else cells.push('—');
  return `| ${id} | ${cells.join(' | ')} | ${fi(T.ev)} | ${pc(100 * (1 - T.pass / T.ev), 1)} | ${fi(M.n)} | ${sg(M.n - Mone.n)} |`;
}
function variantControl(F, id, seeds = 20) {
  const out = [];
  for (let s = 1; s <= seeds; s++) { const r = rec08(F.ctlRows(id, s)), b = basic(r), sh = shuf12(r, WF_FROM); out.push({ seed: s, n: b.n, wr: b.wr, lossPT: b.lossPT, netPT: b.netPT, loss: b.loss, cagr: sh.cagr, dd: sh.dd }); }
  return out;
}
function recordControl(F, picks, seeds = 20) {
  const out = [];
  for (let s = 1; s <= seeds; s++) {
    const rec = chain(picks.map((p) => ({ Y: p.Y, pick: p.pick })), (id) => F.ctlRows(id, s)), b = basic(rec), sh = shuf12(rec, WF_FROM), ss = streakShuf(rec);
    out.push({ seed: s, n: b.n, wr: b.wr, lossPT: b.lossPT, netPT: b.netPT, loss: b.loss, cagr: sh.cagr, dd: sh.dd, sE: ss.e });
  }
  return out;
}
const band = (a, k, d = 2) => `${Math.min(...a.map((x) => x[k])).toFixed(d)} … ${Math.max(...a.map((x) => x[k])).toFixed(d)} (mean ${mean(a.map((x) => x[k])).toFixed(d)})`;

// ---- log ---------------------------------------------------------------------------------------------------------------------------------
function stepLog(L, o) {
  const F = rowsFactory(L), J = {};
  o('## 1. Parity and baseline reproduction', ''); J.parity = checkParity(L, F, o); J.astra = astraParity(L, o);
  // hybrids: whole-record and every training window (so the log holds every concrete variant the round runs)
  const W = selectWin14((id) => rec08(F.rowsOf(id)), WF_FROM), hyb = new Set(W.hybrids.map((h) => h.id)), winH = [];
  for (const Y of YEARS) { const s = selectYear14(Y, F.rowsOf); for (const h of s.hybrids) { hyb.add(h.id); winH.push(`${Y} ${h.slot} = ${h.id}`); } }
  const ids = ['ONE', ...BASE_SLOTS, ...hyb, ...R_ROWS, ...NB_ONLY], M = {};
  for (const id of ids) M[id] = metrics14(rec08(F.rowsOf(id)), WF_FROM);
  const q = new Map(W.scores.map((s) => [s.id, s]));
  o('## 2. Whole-record log of every variant run (2008–2026, EGX100 + 96 OPEN extras, real fills; HINDSIGHT, information — the walk-forward never reads this)', '',
    `${ids.length - 1} concrete variants (cap ${CAP}): ${BASE_SLOTS.length} selectable K/Q/M slots, ${hyb.size} hybrid combination(s) formed (whole record: ${W.hybrids.map((h) => `${h.slot} = ${h.id}`).join(', ') || 'none'}; training windows: ${winH.join('; ') || 'none'}), ${R_ROWS.length} reference rows (R, not selectable), ${NB_ONLY.length} neighbour-only runs (${NB_ONLY.join(', ')}). Q = meets the round's selection rule on the whole window (WR ≥ ONE, mean shuffled entry streak ≤ ONE, median win ≥ ONE − 0.5, total loss and loss/trade smaller, net/trade higher, sized DD not deeper, trades ≥ 40% of ONE, sized CAGR and every neighbour's > ONE). 🟢/🔴 vs ONE (first row). Sized = eqSim12 1% risk / 10 slots / 1×, shuffle mean of 20 tie orders. 0–2% wins = share of ALL trades.`, '');
  tables14(o, ids.map((id) => [`${id}${q.get(id)?.qualifies ? ' Q' : ''}`, M[id]]));
  o('Why each slot misses the selection rule on the whole window: ' + W.scores.map((s) => `${s.slot}${s.slot !== s.id ? ` (${s.id})` : ''} ${s.qualifies ? 'Q' : s.why.join('+')}`).join('; ') + '.', '');
  o('Variant definitions: ' + ids.map((id) => `${id} = ${describe(id)}`).join('; ') + '.', '');
  o('Neighbours: ' + [...BASE_SLOTS, ...hyb].map((id) => `${id} [${neighbours(id).join(', ')}]`).join('; ') + '.', '');
  o('## 3. What each mechanism did (all years 2001–2026, every signal the simulator met while the stock was free)', '',
    '| Variant | Stock-periods blocked / eligible (pooled share) | M switch on (share of breadth days 2001+) | Signals tested | Signals skipped | Record trades 2008+ | vs ONE |', '|---|---|---|---|---|---|---|');
  J.mech = {};
  for (const id of ids.slice(1)) { o(mechRow(L, F, id, M[id], M.ONE)); const T = F.tallyOf(id); J.mech[id] = { ev: T.ev, pass: T.pass }; }
  const bv = L.BRA.v.filter(Number.isFinite);
  o('', `Astra breadth (EGX100, score ≥ 80): ${fi(bv.length)} dates with ≥ 20 stocks; quantiles 10/25/50/75/90% = ${[0.1, 0.25, 0.5, 0.75, 0.9].map((x) => quantile([...bv], x).toFixed(1)).join(' / ')}%.`, '');
  o('## 4. Causal controls per variant (whole record; 20 seeds each; information — the gate uses the walk-forward record\'s controls)', '',
    'K/Q: pooled causal block coin (same pooled share of eligible stock-periods, one draw per stock-period, independent of prices). M: period coin (the switch\'s on-runs and off-runs shuffled; same time share and run lengths). H: both. Beats = seeds with a lower sized CAGR (resp. a worse loss per trade) than the variant.', '',
    '| Variant | Variant sized CAGR | Control CAGR (min … max, mean) | Beats CAGR | Variant loss/trade | Control loss/trade | Beats loss/t | Variant net/trade | Control net/trade | Control WR | Control trades |', '|---|---|---|---|---|---|---|---|---|---|---|');
  J.ctl = {};
  for (const id of [...BASE_SLOTS, ...hyb]) {
    const c = variantControl(F, id), m = M[id], bc = c.filter((s) => m.shf.cagr > s.cagr).length, bl = c.filter((s) => m.lossPT > s.lossPT).length;
    o(`| ${id} | ${m.shf.cagr.toFixed(2)}% | ${band(c, 'cagr')}% | ${bc}/20 | ${sg(m.lossPT, 2)}% | ${band(c, 'lossPT')}% | ${bl}/20 | ${sg(m.netPT, 2)}% | ${sg(mean(c.map((x) => x.netPT)), 2)}% | ${mean(c.map((x) => x.wr)).toFixed(1)}% | ${fi(mean(c.map((x) => x.n)))} |`);
    J.ctl[id] = { beatC: bc, beatL: bl, seeds: c };
  }
  o('');
  o('## 5. Win-size audit by family (whole record; information)', '', '| Family | Variants | Median win (range) | Median win ≥ ONE − 0.5? | Median win ≥ |median loss|? | |Median loss| (range) | Payoff (range) | 0–2% wins, share of all trades (range) | WR (range) | Avg loser (range) |', '|---|---|---|---|---|---|---|---|---|---|');
  const rg = (a, f, d = 1) => `${Math.min(...a.map(f)).toFixed(d)} … ${Math.max(...a.map(f)).toFixed(d)}`;
  for (const f of ['ONE', 'K', 'Q', 'M', 'H', 'R']) {
    const a = ids.filter((id) => famOf(id) === f).map((id) => M[id]); if (!a.length) continue;
    o(`| ${f} | ${a.length} | ${rg(a, (m) => m.medWin, 2)}% | ${a.filter((m) => m.medWin >= M.ONE.medWin - 0.5).length}/${a.length} | ${a.filter((m) => m.medWin >= Math.abs(m.medLoss)).length}/${a.length} | ${rg(a, (m) => Math.abs(m.medLoss), 2)}% | ${rg(a, (m) => m.payoff, 2)} | ${rg(a, (m) => m.share02)}% | ${rg(a, (m) => m.wr)}% | ${rg(a, (m) => m.avgLoss, 2)}% |`);
  }
  o('');
  o('## 6. Pre-2020 / 2020+ split per variant (whole record; information)', '', '| Variant | <2020 trades / WR / med win / net per trade / total loss / loss per trade / streak entry shuffled mean | 2020+ trades / WR / med win / net per trade / total loss / loss per trade / streak entry shuffled mean |', '|---|---|---|');
  J.split = {};
  for (const id of ids) {
    const r = rec08(F.rowsOf(id)), a = metrics14(r.filter((x) => x.open < CUT), WF_FROM, { sh: false }), b = metrics14(r.filter((x) => x.open >= CUT), CUT, { sh: false });
    const cell = (m) => `${fi(m.n)} / ${m.wr.toFixed(1)}% / ${sg(m.medWin, 2)}% / ${sg(m.netPT, 2)}% / ${sg(m.loss)}% / ${sg(m.lossPT, 2)}% / ${m.ss.e.toFixed(1)}`;
    o(`| ${id} | ${cell(a)} | ${cell(b)} |`);
    J.split[id] = { pre: { n: a.n, wr: a.wr, medWin: a.medWin, netPT: a.netPT, loss: a.loss, lossPT: a.lossPT, sE: a.ss.e }, post: { n: b.n, wr: b.wr, medWin: b.medWin, netPT: b.netPT, loss: b.loss, lossPT: b.lossPT, sE: b.ss.e } };
  }
  const conc = F.computed().filter((x) => x !== 'ONE');
  o('', `Concrete models simulated in this step: ${conc.length} (cap ${CAP}): ${conc.join(', ')}; plus ${Object.keys(J.ctl).length} × 20 control runs.`, '');
  J.whole = Object.fromEntries(ids.map((id) => [id, { describe: describe(id), m: slim14(M[id]), q: !!q.get(id)?.qualifies, why: q.get(id)?.why ?? null }]));
  J.hybrids = [...hyb]; J.concrete = conc;
  return J;
}

// ---- walk-forward ------------------------------------------------------------------------------------------------------------------------
function stepWf(L, o) {
  const F = rowsFactory(L), { rowsOf } = F, J = {}, extSet = new Set(L.E.symbols);
  o('## 1. Parity and baseline reproduction', ''); J.parity = checkParity(L, F, o);
  const years = L.cut ? YEARS.filter((Y) => `${Y}-01-01` <= L.cut) : YEARS;
  const picks = years.map((Y) => selectYear14(Y, rowsOf));
  if (picks[0].Y !== 2008 || picks[0].pick !== 'ONE' || !picks[0].forced) throw new Error('2008 must be forced to ONE');
  o('## 2. Walk-forward picks (each from trades CLOSED before the test year; real fills; combined universe; sized = eqSim12 shuffle mean of 20 tie orders, from 2001; streak = mean of 20 shuffled tie orders, entry order)', '',
    '| Test year | ONE train n / WR / med win / streak / loss / loss per trade / net per trade / DD / CAGR | Pick | Pick train n / WR / med win / streak / loss / loss per trade / net per trade / DD / CAGR | Qualifying slots | Hybrids formed |', '|---|---|---|---|---|---|');
  const cell = (s) => `${fi(s.n)} / ${s.wr.toFixed(1)}% / ${sg(s.medWin, 2)}% / ${s.streak.toFixed(1)} / ${sg(s.loss)}% / ${sg(s.lossPT, 2)}% / ${sg(s.netPT, 2)}% / ${s.dd.toFixed(1)}% / ${s.cagr.toFixed(1)}%`;
  for (const pk of picks) {
    const ps = pk.scores.find((s) => s.id === pk.pick);
    o(`| ${pk.Y} | ${cell(pk.one)} | ${pk.forced ? `forced → ONE (rule would pick ${pk.wouldPick})` : pk.fallback ? 'none qualifies → ONE' : pk.pick} | ${ps ? cell(ps) : '—'} | ${pk.scores.filter((s) => s.qualifies).length} / ${pk.scores.length} | ${pk.hybrids.map((h) => `${h.slot} = ${h.id}`).join(', ') || '—'} |`);
  }
  const fb = picks.filter((p) => p.fallback).length;
  o('', `Fallback years (→ ONE): ${fb} of ${picks.length} (${picks.filter((p) => p.fallback).map((p) => p.Y + (p.forced ? ' forced' : '')).join(', ')}).`, '');
  o('Slots missing each rule per year (' + WHY.join(' / ') + `, of the year's slots): ` + picks.map((pk) => `${pk.Y} ${WHY.map((w) => pk.scores.filter((s) => s.why.includes(w)).length).join('/')}`).join('; ') + '.', '');
  o('Per-year qualifying slots: ' + picks.map((pk) => `${pk.Y} ${pk.scores.filter((s) => s.qualifies).map((s) => s.id).join(', ') || '—'}`).join('; ') + '.', '');
  const qualYears = {}; for (const pk of picks) for (const s of pk.scores) if (s.qualifies) (qualYears[s.id] ||= []).push(pk.Y);
  o('Years in which each slot qualified (test year; window = trades closed before it): ' + (Object.entries(qualYears).map(([id, ys]) => `${id}: ${ys.join(', ')}`).join('; ') || 'none') + '.', '');
  J.picks = picks.map((p) => ({ Y: p.Y, pick: p.pick, fallback: p.fallback, forced: p.forced, wouldPick: p.wouldPick, one: p.one, hybrids: p.hybrids,
    scores: p.scores.map((s) => ({ slot: s.slot, id: s.id, n: s.n, wr: s.wr, medWin: s.medWin, streak: s.streak, loss: s.loss, lossPT: s.lossPT, netPT: s.netPT, dd: s.dd, cagr: s.cagr, q: s.qualifies, why: s.why, nb: s.nb })) }));
  J.fallbackYears = fb; J.qualYears = qualYears;
  if (L.cut) { o(`Truncated run (--cut ${L.cut}): picks only; nothing else is computed.`, ''); return J; }
  const rec = chain(picks.map((p) => ({ Y: p.Y, pick: p.pick })), rowsOf), oneR = rec08(rowsOf('ONE'));
  const mb = metrics14(oneR, WF_FROM), mv = metrics14(rec, WF_FROM), yb = yearly12(oneR), yv = yearly12(rec);
  const { runBook, DEF } = L.r7; const f4r = rec08(runBook(L.stocks, DEF, L.Mk).rows), f4 = metrics14(f4r, WF_FROM);
  const used = [...new Set(picks.filter((p) => !p.fallback).map((p) => p.pick))];
  const robustBad = picks.filter((p) => !p.fallback && !p.scores.find((s) => s.id === p.pick)?.nb.every((x) => x.ok)).length;
  const pre2018 = used.every((id) => (qualYears[id] || []).some((Y) => Y <= 2018));
  const eq = equalCount13(rec, oneR);
  const spl = (rows, cut) => (cut === 'pre' ? metrics14(rows.filter((r) => r.open < CUT), WF_FROM, { sh: false }) : metrics14(rows.filter((r) => r.open >= CUT), CUT, { sh: false }));
  const sp = { pre: [spl(oneR, 'pre'), spl(rec, 'pre')], post: [spl(oneR, 'post'), spl(rec, 'post')] };
  const ctl = used.length ? [{ mode: 'coin', seeds: recordControl(F, picks) }] : null, cv = ctl ? ctlVerdict(mv, ctl) : null;
  const g = gate14(mb, mv, yb, yv, sp, cv, eq, { bad: robustBad, pre2018 });
  const D = rowsFactory(L, { comm: 0.60, slipMul: 2 }), recD = chain(picks.map((p) => ({ Y: p.Y, pick: p.pick })), D.rowsOf), oneD = rec08(D.rowsOf('ONE'));
  const mbD = metrics14(oneD, WF_FROM), mvD = metrics14(recD, WF_FROM), spD = { pre: [spl(oneD, 'pre'), spl(recD, 'pre')], post: [spl(oneD, 'post'), spl(recD, 'post')] };
  const gD = gate14(mbD, mvD, yearly12(oneD), yearly12(recD), spD, null, null, { bad: robustBad, pre2018 });
  const fragile = ['g1', 'g2', 'g3', 'g4', 'g5'].filter((k) => g[k] && !gD[k]);
  o('## 3. Per-year table (sized: 1% risk, 10 slots, 1×; each year starts at 1.0; DD = shuffle mean of 20 tie orders; trades opened that year)', '',
    '| Year | ONE ret / DD | PICK ret / DD | PICK DD ≥ ONE − 2? | ONE trades / WR | PICK trades / WR / net | Pick |', '|---|---|---|---|---|---|---|');
  for (const Y of YEARS) o(`| ${Y} | ${sg(yb[Y].ret, 1)}% / ${yb[Y].dd.toFixed(1)}% | ${sg(yv[Y].ret, 1)}% / ${yv[Y].dd.toFixed(1)}% | ${yn(yv[Y].dd >= yb[Y].dd - 2)} | ${yb[Y].n} / ${yb[Y].wr.toFixed(1)}% | ${yv[Y].n} / ${yv[Y].wr.toFixed(1)}% / ${sg(yv[Y].net)}% | ${picks.find((p) => p.Y === Y).pick} |`);
  o('', '## 4. Full metrics (ONE = One Position record; PICK = walk-forward record; F-04L = reference row, no selection)', '');
  const setsDef = [['A. Whole record, 2008–2026 (the gate set)', () => true, WF_FROM], ['B. Opened before 2020', (r) => r.open < CUT, WF_FROM], ['C. Opened 2020 or later', (r) => r.open >= CUT, CUT], ['D. Extra stocks only (96 OPEN, liquid)', (r) => extSet.has(r.sym), WF_FROM], ['E. EGX100 only', (r) => !extSet.has(r.sym), WF_FROM]];
  J.sets = {};
  for (const [name, f, from] of setsDef) {
    const list = [['ONE', metrics14(oneR.filter(f), from)], ['PICK', metrics14(rec.filter(f), from)], ['F-04L', metrics14(f4r.filter(f), from)]];
    o(`### ${name}`, ''); tables14(o, list);
    J.sets[name] = Object.fromEntries(list.map(([k, m]) => [k, slim14(m)]));
  }
  o('## 5. Controls', '');
  if (cv) for (const c of cv.per) o(`- Record control (each picked year's pick replaced by its causal coin: pooled block coin for K/Q, period coin for M, both for H; ONE years unchanged; 20 seeds): control sized CAGR ${band(c.seeds, 'cagr')}% vs PICK ${mv.shf.cagr.toFixed(2)}% → PICK beats ${c.beatC}/20; control loss/trade ${band(c.seeds, 'lossPT', 3)}% vs PICK ${sg(mv.lossPT, 3)}% → beats ${c.beatL}/20; control net/trade mean ${sg(mean(c.seeds.map((s) => s.netPT)), 3)}% vs PICK ${sg(mv.netPT, 3)}%; control WR mean ${mean(c.seeds.map((s) => s.wr)).toFixed(2)}% vs ${mv.wr.toFixed(2)}%; control trades mean ${fi(mean(c.seeds.map((s) => s.n)))} vs PICK ${fi(mv.n)}; control shuffled entry streak mean ${mean(c.seeds.map((s) => s.sE)).toFixed(1)} vs ${mv.ss.e.toFixed(1)}.`);
  else o('- No year picked a variant (record = ONE): no record control to run.');
  o(`- Equal-count top-trade removal (k = ${eq.k} best trades by pnl from each): sized CAGR (shuffle mean) PICK ${eq.pick0.toFixed(2)}% vs ONE ${eq.one0.toFixed(2)}% → after removal ${eq.pickK.toFixed(2)}% vs ${eq.oneK.toFixed(2)}%: lead ${eq.ok ? 'kept' : 'NOT kept'}; summed net after removal ${sg(eq.netPickK)}% vs ${sg(eq.netOneK)}%.`,
    `- Double costs (0.60% commission, 2× slippage, same picks): ONE ${fi(mbD.n)} trades, WR ${mbD.wr.toFixed(2)}%, net ${sg(mbD.net)}%, net/trade ${sg(mbD.netPT, 3)}%, total loss ${sg(mbD.loss)}%, sized ${mbD.shf.cagr.toFixed(2)}% / ${mbD.shf.dd.toFixed(2)}%; PICK ${fi(mvD.n)} trades, WR ${mvD.wr.toFixed(2)}%, net ${sg(mvD.net)}%, net/trade ${sg(mvD.netPT, 3)}%, total loss ${sg(mvD.loss)}%, sized ${mvD.shf.cagr.toFixed(2)}% / ${mvD.shf.dd.toFixed(2)}%. Items 1–5 at double costs: ${['g1', 'g2', 'g3', 'g4', 'g5'].map((k) => `${k} ${yn(gD[k])}`).join(', ')} (years ok ${gD.yearsOk}/19). Cost-fragile items (pass at normal costs, fail at double): ${fragile.join(', ') || 'none'}.`,
    `- Tie-order shuffle (20 seeds): PICK sized CAGR ${mv.shf.cagrMin.toFixed(2)}…${mv.shf.cagrMax.toFixed(2)}% (mean ${mv.shf.cagr.toFixed(2)}), DD ${mv.shf.ddMin.toFixed(2)}…${mv.shf.ddMax.toFixed(2)}% (mean ${mv.shf.dd.toFixed(2)}); ONE CAGR ${mb.shf.cagrMin.toFixed(2)}…${mb.shf.cagrMax.toFixed(2)}% (mean ${mb.shf.cagr.toFixed(2)}), DD ${mb.shf.ddMin.toFixed(2)}…${mb.shf.ddMax.toFixed(2)}% (mean ${mb.shf.dd.toFixed(2)}).`, '');
  o('## 6. Plateau: each picked model and its neighbours on the whole record (hindsight, information; selection used only the training windows)', '');
  J.plateau = {};
  for (const id of used) {
    const list = [['ONE', mb], [id, metrics14(rec08(rowsOf(id)), WF_FROM)], ...neighbours(id).map((x) => [`${x} (nb)`, metrics14(rec08(rowsOf(x)), WF_FROM)])];
    o(`### ${id} — ${describe(id)}`, ''); tables14(o, list);
    J.plateau[id] = Object.fromEntries(list.map(([k, m]) => [k, slim14(m)]));
  }
  if (!used.length) o('No year picked a variant; nothing to show.', '');
  o('## 7. Gate (PICK record vs ONE record, real fills, 2008–2026)', '', `| ${Object.values(RULES14).join(' | ')} | Years ok | CAGR | DD | Verdict |`, '|' + '---|'.repeat(11));
  o(`| ${['g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7'].map((k) => yn(g[k])).join(' | ')} | ${g.yearsOk}/19 | ${g.cagrLabel} | ${g.ddLabel} | **${g.verdict}** |`, '');
  o(`Gate inputs: sized CAGR ${mv.shf.cagr.toFixed(2)}% vs ${mb.shf.cagr.toFixed(2)}% (Δ ${sg(g.dC, 2)}); net/trade ${sg(mv.netPT, 3)}% vs ${sg(mb.netPT, 3)}%; summed net ${sg(mv.net)}% vs ${sg(mb.net)}%; net w/o top 5% ${sg(mv.top5)}% vs ${sg(mb.top5)}%; total loss ${sg(mv.loss)}% vs ${sg(mb.loss)}%; loss/trade ${sg(mv.lossPT, 3)} vs ${sg(mb.lossPT, 3)}; avg loser ${sg(mv.avgLoss, 3)} vs ${sg(mb.avgLoss, 3)}; sized DD ${mv.shf.dd.toFixed(2)}% vs ${mb.shf.dd.toFixed(2)}% (Δ ${sg(g.dD, 2)}, needs > +1); years ok ${g.yearsOk}/19; WR ${mv.wr.toFixed(2)}% vs ${mb.wr.toFixed(2)}%; shuffled entry streak ${mv.ss.e.toFixed(2)} vs ${mb.ss.e.toFixed(2)} (alphabetical ${mv.streakE} vs ${mb.streakE}); shuffled exit streak ${mv.ss.x.toFixed(2)} vs ${mb.ss.x.toFixed(2)} (alphabetical ${mv.streakX} vs ${mb.streakX}); median win ${sg(mv.medWin, 2)}% vs ${sg(mb.medWin, 2)}% (floor ${sg(mb.medWin - 0.5, 2)}%; |median loss| ${Math.abs(mv.medLoss).toFixed(2)}% vs ${Math.abs(mb.medLoss).toFixed(2)}%); trades ${fi(mv.n)} vs ${fi(mb.n)} (${pc(100 * mv.n / mb.n, 1)}); picked years without passing neighbours ${robustBad}; every pick qualified in a window ending ≤ 2017: ${used.length ? (pre2018 ? 'yes' : 'NO (post-2018 only)') : '— (no pick)'}.`, '');
  o('Item 5 by period: ' + g.per.map((x) => `${x.k === 'pre' ? 'opened < 2020' : 'opened ≥ 2020'}: items 2 ${yn(x.g2)}, 4 (WR −1 pt allowed) ${yn(x.g4)}, WR below ONE ${x.dip ? 'yes' : 'no'}`).join('; ') + '. ' + ['pre', 'post'].map((k) => { const [b, v] = sp[k]; return `${k === 'pre' ? 'Pre-2020' : '2020+'}: WR ${v.wr.toFixed(2)}% vs ${b.wr.toFixed(2)}%, total loss ${sg(v.loss)}% vs ${sg(b.loss)}%, loss/trade ${sg(v.lossPT, 3)} vs ${sg(b.lossPT, 3)}, avg loser ${sg(v.avgLoss, 3)} vs ${sg(b.avgLoss, 3)}, shuffled streak E/X ${v.ss.e.toFixed(1)}/${v.ss.x.toFixed(1)} vs ${b.ss.e.toFixed(1)}/${b.ss.x.toFixed(1)}, median win ${sg(v.medWin, 2)}% vs ${sg(b.medWin, 2)}%`; }).join('. ') + '.', '');
  const sa = streakAt(rec), sb = streakAt(oneR), xa = streakExit(rec), xb = streakExit(oneR);
  o(`Longest losing run (alphabetical ties): entry order PICK ${sa.n} (${sa.from} → ${sa.to}), ONE ${sb.n} (${sb.from} → ${sb.to}); exit order PICK ${xa.n} (entries ${xa.from} → ${xa.to}), ONE ${xb.n} (entries ${xb.from} → ${xb.to}).`, '',
    `Concrete models simulated (distinct variants, real fills): ${F.computed().filter((x) => x !== 'ONE').length} (${F.computed().filter((x) => x !== 'ONE').join(', ')}).`, '');
  Object.assign(J, { one: slim14(mb), rec: slim14(mv), f04l: slim14(f4), yb, yv, eq, ctl: cv ? cv.per.map((c) => ({ mode: c.mode, beatC: c.beatC, beatL: c.beatL, seeds: c.seeds })) : null, gate: g,
    doubleCost: { one: slim14(mbD), rec: slim14(mvD), gate: gD, fragile }, used, robustBad, pre2018, split: { pre: sp.pre.map(slim14), post: sp.post.map(slim14) },
    recTrades: rec.map((r) => ({ sym: r.sym, open: r.open, close: r.close, pnl: +r.pnl.toFixed(4), reason: r.reason, wfPick: r.wfPick })) });
  return J;
}

// ---- synthetic sanity ------------------------------------------------------------------------------------------------------------------
function stepSynthetic(L, o) {
  const S = { ...L.U, bars: Object.fromEntries(L.U.symbols.map((s, k) => [s, shuffleBars(L.U.bars[s], 9500 + k)])) }, XS = ctx6(S, L.Mk);
  const stocks = S.symbols.map((s) => ({ sym: s, p: XS.prep[s], ict: XS.ict[s], d: XS.D[s], tr: XS.T[s], bars: S.bars[s], mintick: S.meta[s]?.mintick ?? 0.01, liq: false, IX: L.Mk.IX, BR: L.Mk.BR, valid: (r) => !spansJump(XS.jumps, r) }));
  for (const st of stocks) st.astra = astraSeries(st.bars);
  const C10 = cuts10(stocks); for (const st of stocks) st.C10 = C10;
  const CUTS = { Y: blockCuts(stocks, 'Y'), Q: blockCuts(stocks, 'Q') }, BRA = buildBreadth14(stocks);
  for (const st of stocks) { st.CUTS = CUTS; attachBreadth(st, BRA); }
  const shares = new Map(); for (const id of Object.keys(FIXED)) { const b = FIXED[id].blk; if (b && !shares.has(blkKey(b))) shares.set(blkKey(b), pooledShare(stocks, b, CUTS)); }
  const F = rowsFactory({ stocks, CUTS, BRA, shares }), J = {};
  o('## Synthetic-data sanity (shuffled EGX100 bars, r9 shuffleBars seeds 9500+k; EGX30 stays real; Astra, beta, cuts and breadth recomputed on the noise; information)', '',
    'Each gate on noise against its own causal control (pooled block coin / period coin, 20 seeds). A look-ahead or fill bug would show as a gate clearly beating ONE and its coin on noise.', '',
    '| Model | Trades | WR | Net/trade | Loss/trade | Sized CAGR | Control: WR | Control: net/trade | Control: loss/trade | Control: CAGR | Beats CAGR | Beats loss/t |', '|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const id of ['ONE', 'K-B80', 'K-S30', 'K-B80&S30', 'Q-B80&S30', 'M<40', 'M>=40', 'R-S80+B80']) {
    const r = rec08(F.rowsOf(id)), b = basic(r), sh = r.length ? shuf12(r, WF_FROM) : { cagr: 0 };
    if (id === 'ONE' || id.startsWith('R-')) { o(`| ${id} | ${fi(b.n)} | ${b.wr.toFixed(1)}% | ${sg(b.netPT, 2)}% | ${sg(b.lossPT, 2)}% | ${sh.cagr.toFixed(2)}% | — | — | — | — | — | — |`); J[id] = { ...b, cagr: sh.cagr }; continue; }
    const c = variantControl(F, id), bc = c.filter((s) => sh.cagr > s.cagr).length, bl = c.filter((s) => b.lossPT > s.lossPT).length;
    o(`| ${id} | ${fi(b.n)} | ${b.wr.toFixed(1)}% | ${sg(b.netPT, 2)}% | ${sg(b.lossPT, 2)}% | ${sh.cagr.toFixed(2)}% | ${mean(c.map((x) => x.wr)).toFixed(1)}% | ${sg(mean(c.map((x) => x.netPT)), 2)}% | ${sg(mean(c.map((x) => x.lossPT)), 2)}% | ${mean(c.map((x) => x.cagr)).toFixed(2)}% | ${bc}/20 | ${bl}/20 |`);
    J[id] = { ...b, cagr: sh.cagr, ctl: { wr: mean(c.map((x) => x.wr)), netPT: mean(c.map((x) => x.netPT)), lossPT: mean(c.map((x) => x.lossPT)), cagr: mean(c.map((x) => x.cagr)), beatC: bc, beatL: bl } };
  }
  o('');
  return J;
}

// EXAM entry point (coordinator only): a concrete model vs ONE on the EXAM stocks. Never run by the researcher.
function stepExam(L, o, args) {
  if (!args['confirm-exam']) throw new Error('EXAM is run once by the coordinator: add --confirm-exam');
  const S = loadList(splitExtra(L.extraDir).exam, L.extraDir, L.dataDir), XS = ctx6(S, L.Mk), id = args.model || 'ONE';
  const st = S.symbols.map((x) => ({ sym: x, p: XS.prep[x], ict: XS.ict[x], d: XS.D[x], tr: XS.T[x], bars: S.bars[x], mintick: S.meta[x]?.mintick ?? 0.01, liq: true, IX: L.Mk.IX, BR: L.Mk.BR,
    valid: (r) => !spansJump(XS.jumps, r) && liquidAt(S.bars[x], r.openIdx) }));
  const all = [...L.stocks, ...st], C10 = cuts10(all);
  for (const s of st) { s.astra = astraSeries(s.bars); s.C10 = C10; }
  for (const s of all) { s._pf = null; s._bs = null; }
  const CUTS = { Y: blockCuts(all, 'Y'), Q: blockCuts(all, 'Q') };
  for (const s of st) { s.CUTS = CUTS; attachBreadth(s, L.BRA); }   // breadth stays EGX100 (the M definition)
  const b = metrics14(runAll14(st, ONE_G, { cuts: CUTS })), v = metrics14(runAll14(st, knobsOf(id), { cuts: CUTS }));
  o(`## EXAM (second look): ${id} vs ONE on ${S.symbols.length} stocks, real fills, liquid entries`, ''); tables14(o, [['ONE', b], [id, v]]);
  return { b: slim14(b), v: slim14(v) };
}

async function main() {
  const args = parseArgs(), t0 = Date.now(), Lo = [], o = (...s) => Lo.push(...(s.length ? s : ['']));
  const step = args.step || 'parity', L = load14(args);
  L.r7 = await import('./r7-f04.mjs');
  L.astraRef = path.resolve(typeof args['astra-ref'] === 'string' ? args['astra-ref'] : path.join(path.dirname(fileURLToPath(import.meta.url)), '../../docs/backtests/r13/astra-check-rerun-2026-12-14.md'));
  const lastBar = L.U.indexBars.EGX30?.reduce((m, b) => (b.date > m ? b.date : m), '') ?? '?';
  o(`<!-- r14-regime-gate.mjs --step ${args.exam ? 'exam' : step}${L.cut ? ` --cut ${L.cut}` : ''} | ${L.U.symbols.length} EGX100 + ${L.E.symbols.length} OPEN extra stocks | last EGX30 bar ${lastBar} -->`, '');
  const J = args.exam ? stepExam(L, o, args) : step === 'parity' ? stepParity(L, o) : step === 'log' ? stepLog(L, o) : step === 'wf' ? stepWf(L, o)
    : step === 'synthetic' ? stepSynthetic(L, o) : (() => { throw new Error('unknown --step'); })();
  o(`<!-- run time ${((Date.now() - t0) / 1000).toFixed(0)} s -->`);
  const text = Lo.join('\n');
  if (args.out) fs.writeFileSync(args.out, text + '\n');
  if (args.json) fs.writeFileSync(args.json, JSON.stringify(J, null, 1));
  process.stdout.write(text + '\n');
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) main();
