// Round 15 "a second, independent ONE position inside an open ONE trade" (protocol docs/backtests/2026-12-16-r15-in-trade-adds-protocol.md,
// commit ecf06d3). Research only: Pine, ThndrX and the shipped model are not touched. EXAM stocks are never loaded by the researcher.
//
//   node tools/backtest/r15-in-trade-adds.mjs --data <egx-div> --extra <egx-div-extra> --step parity    [--out f.md] [--json f.json] [--cut YYYY-MM-DD]
//   node tools/backtest/r15-in-trade-adds.mjs --data <egx-div> --extra <egx-div-extra> --step phasea    [--out f.md] [--json f.json]
//   node tools/backtest/r15-in-trade-adds.mjs --data <egx-div> --extra <egx-div-extra> --step log       [--out f.md] [--json f.json]
//   node tools/backtest/r15-in-trade-adds.mjs --data <egx-div> --extra <egx-div-extra> --step wf        [--out f.md] [--json f.json] [--cut YYYY-MM-DD]
//   node tools/backtest/r15-in-trade-adds.mjs --data <egx-div> --extra <egx-div-extra> --step synthetic [--models id,id] [--out f.md] [--json f.json]
//   node tools/backtest/r15-in-trade-adds.mjs ... --exam --confirm-exam --model <id>   # coordinator only; never run by the researcher
//   --cut YYYY-MM-DD truncates every bar series (stocks, EGX30, EGX70) at that date before anything is computed (truncation test).
//
// ---- Operational definitions, written and committed before any round-15 result was read ----------------------------------------------
// Universe, fills, record: rounds 6-14 unchanged. EGX100 + the 96 OPEN extras (point-in-time liquid entries: liquidAt at each leg's own
//   signal bar); signal = ONE's (r9 signalAt: BO > PB > TR, ATR/close >= 0.5%, volume, next open > 0); entry next open; slippage 0.1%
//   EGX30 / 0.2% others per side; commission 0.30% per round trip PER LEG; exits = ONE's through r12 exit12 / ONE_K from each leg's own
//   fill and own signal-bar ATR (3-ATR stop on the close, 1/3 at +3 ATR when the high clears it by max(tick, 0.1%), SMA20 runner from
//   signal+4, cap signal+120). ATR = the repo ATR (14-bar SMA of true range, p.atr). A leg spanning an unadjusted restructuring or
//   still open at the data end is dropped.
// Simulator (simStock15, per stock, sequential):
//   BASE: ONE's busy logic: on a free bar i with a ONE signal, ONE's trade (fill O[i+1]). A base whose exit is past the data end is
//   dropped and the stock stays free (exactly as ONE).
//   ADD (variant X / T / N): on a bar q with a ONE signal (signalAt) while the base is open (i + X <= q < j, j = base exit bar, whose
//   close ends the base), when the adds of this base still open on bar q number < N (an add counts as open through its own exit bar,
//   the same convention as ONE's busy), and the trust condition T holds on bar q: a new leg, fill O[q+1], managed as an independent ONE
//   trade from its own fill (exit12 anchored at q, ATR = p.atr[q]). Adds fire only while the base is open; when the base closes, open
//   adds keep their own exits. An add still open at the data end is dropped as a row but keeps the stock busy to the end.
//   NEW BASE: blocked while any leg of the stock is open (busy = the latest exit bar of the base and its adds), as the protocol says.
//   Consequence (stated before any variant was run): in a variant, an add that outlives its base can block a later ONE signal, so the
//   variant's base legs can differ from ONE's trades. The "base legs" view reports base legs vs ONE (ONE trades missing / base legs not
//   in ONE). At the base setting (no adds) base legs = ONE trade for trade (parity, asserted). The protocol's "base legs (must equal
//   ONE)" therefore holds exactly at the base setting and, per variant, up to the displacement the leg-blocking rule causes; the count
//   is shown in every table.
//   Validity: a group (base + its adds) whose base is invalid (jump or illiquid) is dropped whole; an add that is itself invalid is
//   dropped alone.
//   Bars since the base: k = q - i (the base SIGNAL bar, the clock X uses; bars since the base entry = k - 1).
// Trust T on bar q (causal: bars <= q only):
//   T0 none; T1 base armed (the base's +3 ATR level was cleared by the high on a bar <= q: base act >= 0 and act <= q); T2 C[q] >= base
//   fill + 1 x base ATR; T3 Astra long score(q) >= 70 (astraSeries, script defaults, as rounds 13-14); T4 C[q] - 3 x ATR[q] >= base fill.
// Variants: X in {5, 10, 20} x T in {T0..T4} x N in {1, 2} = 30 slots (cap 30), ids `X<x>-<T>-N<n>`. Every slot is selectable.
//   Neighbours: adjacent X at the same T and N; the other N at the same X and T (T has no numeric neighbours).
// Phase A (information; may only DROP a trust condition, declared rule): every ONE trigger q on a bar with a valid ONE base open
//   (i < q < j), evaluated as an independent ONE trade (no N limit, no X limit, no busy effects). A trust condition is dropped only if
//   (a) at k >= 5 it holds on fewer than 30 trigger events of the 2008-2026 record (cannot be judged), or (b) on the k >= 5 events it
//   coincides with another kept condition (the same events hold / fail) in >= 95% of the events where either holds (a duplicate; the
//   later-numbered condition is dropped). No outcome-based drop (that would be tuning). DROPPED below lists the Phase A decision.
// By construction (stated up front): no slot is excluded from the keep rules. Adds are ONE-trigger trades whose WR / win size can sit
//   above or below ONE's. Structural notes: (1) total loss rises with more trades (reported, not gated); (2) an add rides the same stock
//   at the same market moment as its base, so a base stop-out tends to take the add with it: a structural headwind for the streak and
//   sized-DD keep rules, strongest for T0 / N2 and short X; (3) T1 / T2 / T4 need the base in profit, so their adds come later in strong
//   runs (fewer adds); (4) a slot that adds nothing inside a window equals ONE there and cannot qualify (summed net must be higher);
//   (5) N2 equals N1 wherever two adds never overlap (identical rows are flagged, not counted as separate evidence).
// Streaks: entry order (signal time) and exit order (close date); alphabetical ties AND the mean of 20 shuffled tie orders (r14
//   streakShuf, seeds 14701..14720). Sized = eqSim12 1% risk per leg on its own 3-ATR stop / 10 slots / 1x, shuffle mean of 20 tie orders
//   (shuf12); an add takes a slot like any trade. Also: max legs open in one stock and the share of sized-sim entry events in drawdown
//   with >= 2 legs of one stock open (eqSim15, same equity path as eqSim12, asserted in the test).
// Record = groups whose BASE opened 2008-01-01..2026-12-31 (rec15; for ONE identical to rec08).
// Selection (per test year Y; training rows = legs CLOSED before Y-01-01, from 2001; combined book vs ONE on the same window):
//   qualifies(v): WR >= ONE's - 0.5; mean shuffled entry-order streak <= ONE's mean; median win >= ONE's - 0.5 pt; loss per trade and
//   average loser not worse (>=); net per trade >= ONE's - 0.25 pt; summed net higher (strict); sized DD not deeper (>=); v's sized CAGR
//   > ONE's AND every neighbour's > ONE's. Score = sized CAGR; pick = the highest-scoring qualifying slot (ties: declared order). None ->
//   ONE. 2008 IS FORCED TO ONE (asserted).
// Record: chain15 (year Y takes pick(Y)'s groups whose base opened in Y, with all their add legs; a base is skipped while any earlier
//   record leg of the stock is open, r6 chain's rule extended to legs).
// Controls (not selectable; 20 seeds): random add on state-matched NON-trigger bars. For a variant, per stock: p_s = real adds /
//   opportunities, where an opportunity is a bar q inside an open base window of the variant's own run with i + X <= q < j, no ONE
//   signal on q, bar quality as signalAt without the trigger (ATR/close >= 0.5%, vol20[q-1] > 0, O[q+1] > 0), trust T true, and < N
//   adds open. The control run replaces every trigger add by a coin: on each such non-trigger bar an add fires iff u < p_s,
//   u = rng(150000 + 1000 x seed + stock index) (causal; same expected count per stock; same X / N / T state). Record control = the
//   record chained with each picked year's control rows (ONE years stay ONE).
// Gate (record vs ONE record, 2008-2026; combined book; sized = shuffle mean of 20 tie orders for both):
//   1 net: summed net and net w/o top 5% higher AND sized CAGR higher (a gain <= 3 pts is labelled 'tie'; it passes item 1 only with the
//     two net lines);
//   2 loss quality: loss per trade and average loser not worse; add legs alone: WR >= ONE's - 3 and loss/trade >= ONE's - 0.5 pt;
//   3 drawdown: sized DD not deeper AND per-year sized DD >= ONE's - 2 in >= 15/19 years;
//   4 keep: WR >= ONE's - 0.5; mean shuffled streak, entry AND exit order, <= ONE's; median win >= ONE's - 0.5 pt;
//   5 both periods (opened < 2020 / >= 2020) each keep items 2 and 4;
//   6 controls: beats the record control on sized CAGR AND add-leg net/trade in >= 18/20 seeds; equal-count top-trade removal
//     (k = ceil(5% x the larger count)) keeps the sized-CAGR lead; double costs (0.60%, 2x slippage, same picks) reported;
//   7 robustness: every picked year's pick had passing neighbours in its window AND each picked model qualified in >= 1 training window
//     ending <= 2017 (test year <= 2018).
//   PASS = 1-7. PROMISING = 2 and 4 hold and each missed item among 1, 3, 5, 6, 7 is missed by the protocol's small margin: 1 CAGR >=
//   ONE's - 1 pt with both net lines higher; 3 DD >= ONE's - 1 pt and >= 13/19 years; 6 >= 16/20 seeds with equal count kept; 7 <= 2
//   picked years without passing neighbours and the pre-2018 test met; 5 has no stated margin. Else FAIL.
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
import { tables, slim, basic, signalAt, shuffleBars, REC_TO } from './r9-stocks.mjs';
import { cuts10 } from './r10-beta.mjs';
import { exit12, ONE_K, shuf12, yearly12 } from './r12-one-loss.mjs';
import { load13, equalCount13, readAstraRef } from './r13-entry-select.mjs';
import { streakShuf, metrics14 } from './r14-regime-gate.mjs';
import { astraSeries } from './research/astra/astra-check.mjs';

export const CAP = 30;
export const COMM = 0.30;
export const XS = [5, 10, 20], NS = [1, 2], TS = ['T0', 'T1', 'T2', 'T3', 'T4'];
// Phase A decision (docs/backtests/2026-12-16-r15-phase-a.md): trust conditions dropped by the declared rule, with the reason.
export const DROPPED = new Map([]);
export const vid = (x, t, n) => `X${x}-${t}-N${n}`;
export const ALL_SLOTS = NS.flatMap((n) => TS.flatMap((t) => XS.map((x) => vid(x, t, n))));
export const SLOTS = () => ALL_SLOTS.filter((id) => !DROPPED.has(knobsOf(id).T));
export function knobsOf(id) {
  if (id === 'ONE') return null;
  const m = /^X(\d+)-(T\d)-N(\d)$/.exec(id); if (!m || !XS.includes(+m[1]) || !TS.includes(m[2]) || !NS.includes(+m[3])) throw new Error('unknown variant ' + id);
  return Object.freeze({ X: +m[1], T: m[2], N: +m[3] });
}
export function neighbours(id) {
  if (id === 'ONE') return [];
  const { X, T, N } = knobsOf(id), k = XS.indexOf(X), out = [];
  for (const x of [XS[k - 1], XS[k + 1]]) if (x != null) out.push(vid(x, T, N));
  out.push(vid(X, T, NS.find((n) => n !== N)));
  return out;
}
export const famOf = (id) => (id === 'ONE' ? 'ONE' : knobsOf(id).T);
export const TDESC = { T0: 'no trust condition', T1: 'base armed (high cleared base entry + 3 ATR)', T2: 'close ≥ base entry + 1 base ATR', T3: 'Astra long score ≥ 70', T4: 'add stop (close − 3 ATR) ≥ base entry' };
export function describe(id) {
  if (id === 'ONE') return 'ONE (next-open entry, 1/3 at +3 ATR, SMA20 runner, 3-ATR stop, cap 120)';
  const { X, T, N } = knobsOf(id);
  return `add an independent ONE leg on a ONE trigger ≥ ${X} bars after the base signal, ≤ ${N} add${N > 1 ? 's' : ''} open, trust ${T} (${TDESC[T]})`;
}

// ---- simulator ---------------------------------------------------------------------------------------------------------------------
export function sigOf(st) {
  if (!st._sig15) { const p = st.p, n = p.C.length, a = new Array(n).fill(null); for (let i = 260; i < n - 2; i++) a[i] = signalAt(p, st.ict, i); st._sig15 = a; }
  return st._sig15;
}
export const barOk = (p, q) => p.atr[q] / p.C[q] >= 0.005 && p.vol20[q - 1] > 0 && p.O[q + 1] > 0;
// b = { i, ef, a, act } of the base
export function trustOk(st, T, b, q) {
  const p = st.p;
  switch (T) {
    case 'T0': return true;
    case 'T1': return b.act >= 0 && b.act <= q;
    case 'T2': return p.C[q] >= b.ef + b.a;
    case 'T3': return st.astra.ls[q] >= 70;
    case 'T4': return p.C[q] - 3 * p.atr[q] >= b.ef;
    default: throw new Error('unknown trust ' + T);
  }
}
export const stateOf = (p, b, q) => (b.act >= 0 && b.act <= q ? 'ARM' : p.C[q] < b.ef ? 'UW' : '0-3');
function legRow(st, i, x, ef, a, src, leg, grp, slip, comm, extra = {}) {
  const p = st.p, l = x.legs[0], pnl = 100 * ((l.val * (1 - slip)) / (ef * (1 + slip)) - 1) - comm, stopPct = 100 * 3 * a / ef;
  return { sym: st.sym, open: p.bars[i].date, close: p.bars[x.j].date, t: p.bars[i].time, pnl, R: pnl / stopPct, stopPct, bars: x.j - i, src, reason: x.reason,
    targetHit: x.act >= 0, openIdx: i, closeIdx: x.j, entryIdx: i + 1, sigIdx: i, sigDate: p.bars[i].date, e: ef, e1: ef, a, act: x.act, dep: 1, leg, grp, ...extra };
}
// opt.cost { comm, slipMul }; opt.tally { adds, opp } (real run); opt.coin { r, p } (random-add control)
export function simStock15(st, kn, opt = {}) {
  const p = st.p, O = p.O, n = p.C.length, sig = sigOf(st), rows = [], tick = st.mintick ?? 0.01, buf = (x) => x + Math.max(tick, 0.001 * x);
  const comm = opt.cost?.comm ?? COMM, slip = (slipFor(st.sym) / 100) * (opt.cost?.slipMul ?? 1), T = opt.tally, coin = opt.coin;
  let busy = -1;
  for (let i = 260; i < n - 2; i++) {
    if (i <= busy) continue;
    const src = sig[i];
    if (!src) continue;
    const a = p.atr[i], ef = O[i + 1];
    const x = exit12(p, st.d, i, i + 1, ef, true, ef, a, ONE_K, 1, buf);
    if (!x) continue;
    busy = x.j;
    const grp = `${st.sym}|${i}`, base = legRow(st, i, x, ef, a, src, 'base', grp, slip, comm, { baseOpen: p.bars[i].date });
    rows.push(base);
    if (!kn) continue;
    const b = { i, ef, a, act: x.act }, open = [];
    for (let q = i + kn.X; q < x.j && q < n - 2; q++) {
      let cnt = 0; for (const e of open) if (e >= q) cnt++;
      if (cnt >= kn.N) continue;
      let srcA = null;
      if (coin) { if (sig[q] || !barOk(p, q) || !trustOk(st, kn.T, b, q)) continue; if (!(coin.r() < coin.p)) continue; srcA = 'RND'; }
      else {
        if (!sig[q]) { if (T && barOk(p, q) && trustOk(st, kn.T, b, q)) T.opp++; continue; }
        if (!trustOk(st, kn.T, b, q)) continue;
        srcA = sig[q]; if (T) T.adds++;
      }
      const aq = p.atr[q], ea = O[q + 1], xa = exit12(p, st.d, q, q + 1, ea, true, ea, aq, ONE_K, 1, buf);
      if (!xa) { open.push(Infinity); busy = n; continue; }
      rows.push(legRow(st, q, xa, ea, aq, srcA, 'add', grp, slip, comm, { baseOpen: base.open, k: q - i, bstate: stateOf(p, b, q) }));
      open.push(xa.j); if (xa.j > busy) busy = xa.j;
    }
  }
  return rows;
}
// all stocks; a group whose base is invalid is dropped whole; an invalid add alone
export function runAll15(stocks, kn, opt = {}) {
  const out = [];
  stocks.forEach((st, k) => {
    const coin = opt.coinOf ? opt.coinOf(st, k) : null;
    let T = null; if (opt.tally) { if (!opt.tally.has(st.sym)) opt.tally.set(st.sym, { adds: 0, opp: 0 }); T = opt.tally.get(st.sym); }
    let okGrp = null;
    for (const r of simStock15(st, kn, { cost: opt.cost, coin, tally: T })) {
      if (r.leg === 'base') { okGrp = st.valid(r) ? r.grp : null; if (okGrp) out.push(r); }
      else if (r.grp === okGrp && st.valid(r)) out.push(r);
    }
  });
  return out;
}
export function coinOf15(tally, seed) {
  return (st, k) => { const t = tally.get(st.sym); return { r: rng(150000 + 1000 * seed + k), p: t && t.opp ? t.adds / t.opp : 0 }; };
}
export const rec15 = (rows) => rows.filter((r) => (r.baseOpen ?? r.open) >= WF_FROM && (r.baseOpen ?? r.open) <= REC_TO);
export const baseLegs = (rows) => rows.filter((r) => r.leg !== 'add');
export const addLegs = (rows) => rows.filter((r) => r.leg === 'add');

// ---- Phase A events: every ONE trigger while a valid ONE base is open, as an independent ONE trade --------------------------------
export function phaseAEvents(st, opt = {}) {
  const p = st.p, O = p.O, n = p.C.length, sig = sigOf(st), tick = st.mintick ?? 0.01, buf = (x) => x + Math.max(tick, 0.001 * x);
  const comm = opt.cost?.comm ?? COMM, slip = (slipFor(st.sym) / 100) * (opt.cost?.slipMul ?? 1), out = [];
  for (const r of simStock15(st, null, opt)) {
    if (!st.valid(r)) continue;
    const b = { i: r.openIdx, ef: r.e, a: r.a, act: r.act };
    for (let q = r.openIdx + 1; q < r.closeIdx && q < n - 2; q++) {
      if (!sig[q]) continue;
      const aq = p.atr[q], ea = O[q + 1], xa = exit12(p, st.d, q, q + 1, ea, true, ea, aq, ONE_K, 1, buf);
      if (!xa) continue;
      const ev = legRow(st, q, xa, ea, aq, sig[q], 'add', r.grp, slip, comm, { baseOpen: r.open, k: q - r.openIdx, bstate: stateOf(p, b, q) });
      if (!st.valid(ev)) continue;
      ev.tr = Object.fromEntries(TS.map((t) => [t, trustOk(st, t, b, q)]));
      ev.baseWin = r.pnl > 0; ev.baseReason = r.reason; ev.basePnl = r.pnl;
      ev.sameStop = /Stop$/.test(r.reason) && /Stop$/.test(xa.reason) && xa.j === r.closeIdx;
      out.push(ev);
    }
  }
  return out;
}

// ---- record chain over groups ------------------------------------------------------------------------------------------------------
const yOf = (r) => +(r.baseOpen ?? r.open).slice(0, 4);
const grpCache = new WeakMap();
function groupsOf(rows) {
  if (!grpCache.has(rows)) {
    const m = new Map(); for (const r of rows) { const g = r.grp ?? `${r.sym}|${r.openIdx}`; if (!m.has(g)) m.set(g, []); m.get(g).push(r); }
    grpCache.set(rows, m);
  }
  return grpCache.get(rows);
}
export function chain15(picks, rowsOf) {
  const out = [], lastClose = new Map();
  for (const pk of picks) {
    const rows = rowsOf(pk.pick), G = groupsOf(rows);
    const bases = rows.filter((r) => r.leg !== 'add' && yOf(r) === pk.Y).sort((a, b) => a.t - b.t || (a.sym < b.sym ? -1 : 1));
    for (const r of bases) {
      const lc = lastClose.get(r.sym); if (lc && r.open <= lc) continue;
      let mx = r.close;
      for (const x of G.get(r.grp ?? `${r.sym}|${r.openIdx}`)) { out.push({ ...x, wfYear: pk.Y, wfPick: pk.pick }); if (x.close > mx) mx = x.close; }
      lastClose.set(r.sym, mx);
    }
  }
  return out;
}

// The tie-order shuffles (shuf12, streakShuf) draw one random key per row in ARRAY order, so the same rows in another order give other
// tie orders. Records are therefore put back into the engine's own order (stock order of L.stocks, then bar, base before its adds)
// before any metric: identical row sets give identical numbers (ONE's figures are unchanged: runAll15 already emits this order).
export function canon(rows, stockIdx) {
  return [...rows].sort((a, b) => stockIdx.get(a.sym) - stockIdx.get(b.sym) || a.openIdx - b.openIdx || (a.leg === 'add') - (b.leg === 'add'));
}

// ---- sized sim with leg tracking (same equity path as r12 eqSim12) -------------------------------------------------------------------
export function eqSim15(rows, { risk = 0.01, maxPos = 10, from = '2005-01-01', noLev = true, rand = null } = {}) {
  const tie = new Map(rows.map((r) => [r, rand ? rand() : 0]));
  const T = rows.filter((r) => r.open >= from).sort((a, b) => a.t - b.t || (rand ? tie.get(a) - tie.get(b) : a.sym < b.sym ? -1 : 1));
  let E = 1, peak = 1, dd = 0, taken = 0, skipped = 0, maxLegs = 0, ddEv = 0, ddMulti = 0, addsTaken = 0;
  const open = [];
  const settle = (d) => {
    open.sort((a, b) => (a.close < b.close ? -1 : a.close > b.close ? 1 : 0));
    while (open.length && open[0].close <= d) { const x = open.shift(); E += x.notional * x.pnl / 100; if (E > peak) peak = E; dd = Math.min(dd, E / peak - 1); }
  };
  for (const r of T) {
    settle(r.open);
    if (open.length >= maxPos) { skipped++; continue; }
    const dep = r.dep ?? 1;
    let notional = risk * E / (r.stopPct / 100);
    if (noLev) { const used = open.reduce((s, x) => s + x.notional * (x.dep ?? 1), 0); notional = Math.min(notional, Math.max(0, E - used) / dep); if (notional * dep < 0.01 * E) { skipped++; continue; } }
    open.push({ ...r, notional }); taken++; if (r.leg === 'add') addsTaken++;
    const per = new Map(); for (const x of open) per.set(x.sym, (per.get(x.sym) || 0) + 1);
    const mx = Math.max(...per.values()); if (mx > maxLegs) maxLegs = mx;
    if (E < peak) { ddEv++; if (mx >= 2) ddMulti++; }
  }
  settle('9999');
  const last = T.reduce((m, r) => (r.close > m ? r.close : m), from), yrs = (Date.parse(last) - Date.parse(from)) / (365.25 * 864e5);
  return { taken, skipped, final: E, cagr: 100 * (Math.pow(Math.max(E, 1e-9), 1 / yrs) - 1), dd: 100 * dd, last, maxLegs, ddEv, ddMulti, addsTaken };
}
export function legStats(rows, from = WF_FROM, n = 20, seed0 = 9000) {
  if (!rows.length) return { maxLegs: 0, ddShare: 0, addsTaken: 0 };
  let ml = 0, sh = 0, at = 0;
  for (let s = 1; s <= n; s++) { const m = eqSim15(rows, { from, rand: rng(seed0 + s) }); ml = Math.max(ml, m.maxLegs); sh += m.ddEv ? m.ddMulti / m.ddEv : 0; at += m.addsTaken; }
  return { maxLegs: ml, ddShare: 100 * sh / n, addsTaken: at / n };
}

// ---- selection ------------------------------------------------------------------------------------------------------------------------
const median = (a) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export function wstats15(rows, from) {
  const b = basic(rows), W = rows.filter((r) => r.pnl > 0).map((r) => r.pnl), Lq = rows.filter((r) => r.pnl <= 0).map((r) => r.pnl), sh = rows.length ? shuf12(rows, from) : { cagr: 0, dd: 0 };
  return { n: b.n, wr: b.wr, loss: b.loss, lossPT: b.lossPT, avgLoss: Lq.length ? b.loss / Lq.length : 0, net: b.net, netPT: b.netPT, medWin: median(W),
    streak: rows.length ? streakShuf(rows).e : 0, cagr: sh.cagr, dd: sh.dd, adds: rows.filter((r) => r.leg === 'add').length };
}
export const WHY = ['WR', 'streak', 'medWin', 'lossPT', 'avgLoss', 'netPT', 'net', 'DD', 'CAGR', 'nb'];
export function selectWin15(trainOf, from, { forceOne = false, slots = SLOTS() } = {}) {
  const cache = new Map();
  const sc = (id) => { if (!cache.has(id)) cache.set(id, { id, ...wstats15(trainOf(id), from) }); return cache.get(id); };
  const one = sc('ONE');
  const tests = (s) => ({ WR: s.wr >= one.wr - 0.5, streak: s.streak <= one.streak, medWin: s.medWin >= one.medWin - 0.5, lossPT: s.lossPT >= one.lossPT, avgLoss: s.avgLoss >= one.avgLoss,
    netPT: s.netPT >= one.netPT - 0.25, net: s.net > one.net, DD: s.dd >= one.dd, CAGR: s.cagr > one.cagr });
  const scores = slots.map((id) => {
    const s = sc(id), t = tests(s), nb = neighbours(id).map((x) => ({ id: x, ok: sc(x).n > 0 && sc(x).cagr > one.cagr }));
    const why = WHY.filter((w) => (w === 'nb' ? !nb.every((x) => x.ok) : !t[w]));
    return { slot: id, ...s, nb, qualifies: s.n > 0 && !why.length, why };
  });
  const top = scores.filter((s) => s.qualifies).reduce((x, s) => (!x || s.cagr > x.cagr ? s : x), null);
  const pick = forceOne ? null : top;
  return { one, scores, pick: pick ? pick.id : 'ONE', fallback: !pick, forced: forceOne, wouldPick: top ? top.id : 'ONE' };
}
export const selectYear15 = (Y, rowsOf, opt = {}) => ({ Y, ...selectWin15((id) => trainRows(rowsOf(id), Y), TRAIN_FROM, { forceOne: Y === 2008, ...opt }) });

// ---- gate -------------------------------------------------------------------------------------------------------------------------------
// v / b: metrics14 of the combined record / ONE; a: basic+ of the record's add legs; sp: { pre: [b, v, a], post: [b, v, a] }
const g2of = (v, b, a) => v.lossPT >= b.lossPT && v.avgLoss >= b.avgLoss && !!a && a.n > 0 && a.wr >= b.wr - 3 && a.lossPT >= b.lossPT - 0.5;
const g4of = (v, b) => v.wr >= b.wr - 0.5 && v.ss.e <= b.ss.e && v.ss.x <= b.ss.x && v.medWin >= b.medWin - 0.5;
export const RULES15 = { g1: '1 net, w/o top 5%, CAGR ↑', g2: '2 loss/t, avg loser; adds WR, loss/t', g3: '3 DD not deeper, ≥15/19 yrs', g4: '4 WR −0.5, shuffled streaks, med win', g5: '5 both periods keep 2+4', g6: '6 controls', g7: '7 robust, pre-2018' };
export function gate15(b, v, a, yb, yv, sp, cv, eq, robust) {
  const yearsOk = YEARS.filter((Y) => yv[Y].dd >= yb[Y].dd - 2).length;
  const dC = v.shf.cagr - b.shf.cagr, dD = v.shf.dd - b.shf.dd, nets = v.net > b.net && v.top5 > b.top5;
  const per = ['pre', 'post'].map((k) => ({ k, g2: g2of(sp[k][1], sp[k][0], sp[k][2]), g4: g4of(sp[k][1], sp[k][0]) }));
  const g = {
    g1: nets && dC > 0,
    g2: g2of(v, b, a),
    g3: dD >= 0 && yearsOk >= 15,
    g4: g4of(v, b),
    g5: per.every((x) => x.g2 && x.g4),
    g6: cv ? cv.ok && eq.ok : null,
    g7: robust.bad === 0 && robust.pre2018,
    yearsOk, dC, dD, per,
    cagrLabel: dC > 3 ? 'higher' : dC > 0 ? 'higher, inside the ±3 pt tie-order noise (tie)' : dC >= -3 ? 'lower, inside the ±3 pt noise (tie)' : 'lower',
    ddLabel: dD > 3 ? 'shallower' : dD >= 0 ? 'not deeper (inside the ±3 pt noise)' : dD >= -3 ? 'deeper, inside the ±3 pt noise' : 'deeper',
  };
  const s1 = g.g1 || (dC >= -1 && nets), s3 = g.g3 || (dD >= -1 && yearsOk >= 13), s5 = g.g5;
  const s6 = g.g6 === null || g.g6 || (cv.small && eq.ok), s7 = g.g7 || (robust.bad <= 2 && robust.pre2018);
  const keys = ['g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7'].filter((k) => g[k] !== null);
  g.verdict = keys.every((k) => g[k]) ? 'PASS' : g.g2 && g.g4 && s1 && s3 && s5 && s6 && s7 ? 'PROMISING' : 'FAIL';
  g.miss = keys.filter((k) => !g[k]);
  return g;
}
// controls: seeds [{ cagr, addNetPT }]; v = record metrics; va = record add legs basic
export function ctlVerdict15(v, va, seeds) {
  const beatC = seeds.filter((s) => v.shf.cagr > s.cagr).length, beatA = seeds.filter((s) => va.netPT > s.addNetPT).length;
  return { beatC, beatA, ok: beatC >= 18 && beatA >= 18, small: beatC >= 16 && beatA >= 16 };
}

// ---- formatting -----------------------------------------------------------------------------------------------------------------------
const fi = (x) => Math.round(x).toLocaleString('en-US');
const sg = (x, d = 0) => (!Number.isFinite(x) ? '—' : (x >= 0 ? '+' : '−') + (d ? Math.abs(x).toFixed(d) : fi(Math.abs(x))));
const pc = (x, d = 0) => (Number.isFinite(x) ? x.toFixed(d) + '%' : '—');
const yn = (x) => (x === null ? '—' : x ? '✅' : '❌');
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const mk = (v, b, dir) => (v === b ? '' : (dir > 0 ? v > b : v < b) ? ' 🟢' : ' 🔴');
function streakTable(o, list, ref = 0) {
  const b = list[ref][1];
  o('(d) Streaks: alphabetical ties and the mean of 20 shuffled tie orders (lower is better)', '', '| Model | Entry (alpha) | Entry (shuffled mean, min…max) | Exit (alpha) | Exit (shuffled mean, min…max) |', '|---|---|---|---|---|');
  list.forEach(([lab, m], k) => {
    const B = k === ref, w = (s) => (B ? `**${s}**` : s);
    o(`| ${B ? `**${lab}**` : lab} | ${w(m.streakE + (B ? '' : mk(m.streakE, b.streakE, -1)))} | ${w(`${m.ss.e.toFixed(1)} (${m.ss.eMin}…${m.ss.eMax})` + (B ? '' : mk(+m.ss.e.toFixed(1), +b.ss.e.toFixed(1), -1)))} | ${w(m.streakX + (B ? '' : mk(m.streakX, b.streakX, -1)))} | ${w(`${m.ss.x.toFixed(1)} (${m.ss.xMin}…${m.ss.xMax})` + (B ? '' : mk(+m.ss.x.toFixed(1), +b.ss.x.toFixed(1), -1)))} |`);
  });
  o('');
}
const tables15 = (o, list) => { tables(o, list); streakTable(o, list); };
const slim15 = (m) => ({ ...slim(m), ss: m.ss });
function sub(rows) {   // per-leg-set summary (no sized sim)
  const b = basic(rows), W = rows.filter((r) => r.pnl > 0).map((r) => r.pnl), Lq = rows.filter((r) => r.pnl <= 0).map((r) => r.pnl);
  const aw = W.length ? W.reduce((x, y) => x + y, 0) / W.length : 0, al = Lq.length ? b.loss / Lq.length : 0;
  return { ...b, medWin: median(W), medLoss: median(Lq), avgWin: aw, avgLoss: al, payoff: al ? aw / -al : 0, share02: b.n ? 100 * W.filter((x) => x <= 2).length / b.n : 0,
    win: W.reduce((x, y) => x + y, 0), streakE: rows.length ? streakAt(rows).n : 0, sE: rows.length ? streakShuf(rows).e : 0, meanR: rows.length ? mean(rows.map((r) => r.R)) : 0,
    sdR: rows.length > 1 ? Math.sqrt(rows.reduce((s, r) => s + (r.R - mean(rows.map((x) => x.R))) ** 2, 0) / (rows.length - 1)) : 0 };
}
const subCell = (m) => `${fi(m.n)} / ${m.wr.toFixed(1)}% / ${sg(m.medWin, 2)}% / ${sg(m.medLoss, 2)}% / ${sg(m.lossPT, 2)}% / ${sg(m.netPT, 2)}% / ${m.sE.toFixed(1)}`;
const SUBH = 'n / WR / med win / med loss / loss per trade / net per trade / streak (shuffled mean)';

// ---- loading ------------------------------------------------------------------------------------------------------------------------
export function load15(args) { const L = load13(args); L.stockIdx = new Map(L.stocks.map((s, k) => [s.sym, k])); return L; }   // EGX100 + splitExtra(...).open only; Astra attached
function rowsFactory(L, cost = null) {
  const cache = new Map(), tallies = new Map(), ctl = new Map();
  const rowsOf = (id) => {
    if (!cache.has(id)) {
      const kn = knobsOf(id), T = new Map(); cache.set(id, runAll15(L.stocks, kn, { cost, tally: T })); tallies.set(id, T);
      const conc = [...cache.keys()].filter((x) => x !== 'ONE');
      if (conc.length > CAP) throw new Error(`concrete variant cap ${CAP} exceeded: ${conc.join(', ')}`);
    }
    return cache.get(id);
  };
  const tallyOf = (id) => { rowsOf(id); return tallies.get(id); };
  const ctlRows = (id, seed) => {
    const key = `${id}|${seed}`;
    if (!ctl.has(key)) ctl.set(key, id === 'ONE' ? rowsOf('ONE') : runAll15(L.stocks, knobsOf(id), { cost, coinOf: coinOf15(tallyOf(id), seed) }));
    return ctl.get(key);
  };
  return { rowsOf, tallyOf, ctlRows, computed: () => [...cache.keys()] };
}
const keyOf = (r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(9)}`;
function baseVsOne(rows, one) { const A = new Set(one.map(keyOf)), B = new Set(baseLegs(rows).map(keyOf)); return { missing: [...A].filter((k) => !B.has(k)).length, extra: [...B].filter((k) => !A.has(k)).length }; }

// ---- parity ----------------------------------------------------------------------------------------------------------------------------
function checkParity(L, F, o) {
  const one6 = [...run6(L.U, L.X, ONE_M, 'r6'), ...run6(L.E, L.XE, ONE_M, 'r6', true)], mine = F.rowsOf('ONE'), dif = parity(one6, mine);
  o(`- Parity: r15 engine at the base setting (no adds) ${fi(mine.length)} trades vs round-6 run6(ONE_M, 'r6') ${fi(one6.length)} trades (EGX100 + 96 OPEN extras, all years): ${dif} differ: **${dif ? 'DIFFERENT' : 'identical'}**.`);
  if (dif) throw new Error('ONE parity failed');
  const chA = chain(YEARS.map((Y) => ({ Y, pick: 'ONE' })), () => one6), chB = chain15(YEARS.map((Y) => ({ Y, pick: 'ONE' })), () => mine), dch = parity(chA, chB);
  o(`- Record chain: chain15 with ONE every year ${fi(chB.length)} legs vs r6 chain ${fi(chA.length)}: ${dch} differ.`);
  if (dch) throw new Error('chain parity failed');
  const one = metrics14(rec15(mine), WF_FROM);
  o('- Published (round 14, data to 2026-12-14): ONE 4,267 trades 2008–2026, WR 61.87%, net +21,463%, net/trade +5.030%, total loss −22,873%, loss/trade −5.360%, median win +11.20%, entry streak 16 / 17.9 shuffled mean, exit streak 23 / 23.2, sized shuffle mean 13.47% / −34.67%.',
    `- Here: ONE ${fi(one.n)} trades, WR ${one.wr.toFixed(2)}%, net ${sg(one.net)}%, net/trade ${sg(one.netPT, 3)}%, total loss ${sg(one.loss)}%, loss/trade ${sg(one.lossPT, 3)}%, avg loser ${sg(one.avgLoss, 3)}%, median win ${sg(one.medWin, 2)}%, |median loss| ${Math.abs(one.medLoss).toFixed(2)}%, entry streak ${one.streakE} (alphabetical) / ${one.ss.e.toFixed(1)} (shuffled mean, ${one.ss.eMin}…${one.ss.eMax}), exit streak ${one.streakX} / ${one.ss.x.toFixed(1)}, sized ${one.sim.cagr.toFixed(2)}% / ${one.sim.dd.toFixed(2)}% (alphabetical ties), shuffle mean ${one.shf.cagr.toFixed(2)}% / ${one.shf.dd.toFixed(2)}%.`, '');
  const e15 = eqSim15(rec15(mine), { from: WF_FROM });
  o(`- eqSim15 (leg tracking) reproduces the r12 sized sim: CAGR ${e15.cagr.toFixed(4)}% / DD ${e15.dd.toFixed(4)}% vs ${one.sim.cagr.toFixed(4)}% / ${one.sim.dd.toFixed(4)}%; max legs in one stock ${e15.maxLegs}.`, '');
  if (Math.abs(e15.cagr - one.sim.cagr) > 1e-9 || Math.abs(e15.dd - one.sim.dd) > 1e-9) throw new Error('eqSim15 parity failed');
  return { n6: one6.length, n: mine.length, dif, chain: dch, one: slim15(one) };
}
function astraParity(L, o) {
  const one = [...run6(L.U, L.X, ONE_M, 'r6'), ...run6(L.E, L.XE, ONE_M, 'r6', true)].filter((r) => r.open >= WF_FROM), T = [60, 65, 70, 75, 80];
  const cnt = Object.fromEntries(T.map((t) => [t, one.filter((r) => L.bySym.get(r.sym).astra.ls[r.openIdx] >= t).length])), ref = readAstraRef(L.astraRef), ok = T.every((t) => cnt[t] === ref[t]);
  o(`- Astra score parity (ONE trades opened 2008+ with long score ≥ t vs astra-check re-run ${path.basename(L.astraRef)}): ${T.map((t) => `${t}: ${cnt[t]} (${ref[t]})`).join('; ')} → **${ok ? 'identical' : 'DIFFERENT'}**.`, '');
  if (!ok) throw new Error('Astra parity failed');
  return { cnt, ref, ok };
}
function stepParity(L, o) { const F = rowsFactory(L); o('## Parity and baseline reproduction', ''); const J = { parity: checkParity(L, F, o) }; if (!L.cut) J.astra = astraParity(L, o); return J; }

// ---- Phase A ---------------------------------------------------------------------------------------------------------------------------
function stepPhaseA(L, o) {
  const F = rowsFactory(L), J = {};
  o('## 1. Parity and baseline reproduction', ''); J.parity = checkParity(L, F, o); J.astra = astraParity(L, o);
  const ev = rec15(L.stocks.flatMap((st) => phaseAEvents(st))), one = rec15(F.rowsOf('ONE')), mOne = sub(one);
  J.n = ev.length;
  o('## 2. ONE triggers that fire while a ONE position is open on the same stock (2008–2026 bases, EGX100 + 96 OPEN extras, real fills)', '',
    `Every ONE trigger (r9 signalAt) on a bar q with a valid ONE base open (base signal bar i < q < base exit bar j), evaluated as an independent ONE trade from O[q+1] (own 3-ATR stop, ⅓ at +3 ATR, SMA20 runner, 120-bar cap, costs per leg). No N limit, no busy effects: overlapping events are all counted. k = q − i (bars since the BASE SIGNAL bar, the X clock; bars since the base entry = k − 1). Base state on q: UW = close below the base fill; 0-3 = at or above the fill, base not armed; ARM = the base's +3 ATR level already cleared. Streak = longest losing run in entry order (alphabetical ties) and the mean of 20 shuffled tie orders.`, '',
    `ONE bases in the record: ${fi(one.length)}; bases with ≥ 1 trigger inside: ${fi(new Set(ev.map((e) => e.grp)).size)} (${pc(100 * new Set(ev.map((e) => e.grp)).size / one.length, 1)}); trigger events: ${fi(ev.length)}.`, '');
  const head = '| Group | n | WR | Med win | Med loss | Payoff | 0–2% wins | Avg loser | Loss/trade | Net/trade | Net | Streak (alpha / shuffled mean) | Mean R |', sep = '|---|---|---|---|---|---|---|---|---|---|---|---|---|';
  const row = (lab, m) => `| ${lab} | ${fi(m.n)} | ${m.wr.toFixed(1)}% | ${sg(m.medWin, 2)}% | ${sg(m.medLoss, 2)}% | ${m.payoff.toFixed(2)} | ${m.share02.toFixed(1)}% | ${sg(m.avgLoss, 2)}% | ${sg(m.lossPT, 2)}% | ${sg(m.netPT, 2)}% | ${sg(m.net)}% | ${m.streakE} / ${m.sE.toFixed(1)} | ${sg(m.meanR, 3)} |`;
  const tbl = (title, groups) => { o(title, '', head, sep, row('**ONE (all record trades)**', mOne)); J[title] = {}; for (const [lab, f] of groups) { const a = ev.filter(f); if (!a.length) { o(`| ${lab} | 0 | — | — | — | — | — | — | — | — | — | — | — |`); continue; } const m = sub(a); J[title][lab] = m; o(row(lab, m)); } o(''); };
  const KB = [['k 1–4', (e) => e.k <= 4], ['k 5–9', (e) => e.k >= 5 && e.k <= 9], ['k 10–19', (e) => e.k >= 10 && e.k <= 19], ['k 20–39', (e) => e.k >= 20 && e.k <= 39], ['k 40+', (e) => e.k >= 40]];
  tbl('### 2a. All events, by bars since the base signal', [['all events', () => true], ...KB]);
  tbl('### 2b. By trigger source', [['BO', (e) => e.src === 'BO'], ['PB', (e) => e.src === 'PB'], ['TR', (e) => e.src === 'TR']]);
  tbl('### 2c. By the base trade\'s state on the trigger bar', [['UW (under water)', (e) => e.bstate === 'UW'], ['0 to +3 ATR, not armed', (e) => e.bstate === '0-3'], ['armed', (e) => e.bstate === 'ARM']]);
  tbl('### 2d. By trust condition on the trigger bar (k ≥ 5 / k ≥ 10 / k ≥ 20)', TS.flatMap((t) => [5, 10, 20].map((x) => [`${t} · k ≥ ${x}`, (e) => e.k >= x && e.tr[t]])));
  o('## 3. Base later lost vs won', '');
  tbl('### 3a. Events by the base\'s final result', [['base won', (e) => e.baseWin], ['base lost', (e) => !e.baseWin], ['base lost · k ≥ 5', (e) => !e.baseWin && e.k >= 5]]);
  const lost = ev.filter((e) => !e.baseWin), stopB = ev.filter((e) => /Stop$/.test(e.baseReason));
  const ss = stopB.filter((e) => e.sameStop).length, lostBoth = lost.filter((e) => e.pnl <= 0).length;
  o(`- Events whose base lost: ${fi(lost.length)}; the event trade also lost in ${fi(lostBoth)} (${pc(100 * lostBoth / Math.max(1, lost.length), 1)}). Events whose base ended on a stop (Stop / Target, then Stop): ${fi(stopB.length)}; the event trade stopped out ON THE SAME BAR as the base in ${fi(ss)} (${pc(100 * ss / Math.max(1, stopB.length), 1)}) — "rides into the same stop-out".`);
  const byT = TS.map((t) => { const a = ev.filter((e) => e.k >= 5 && e.tr[t]), sl = a.filter((e) => !e.baseWin), sb = a.filter((e) => /Stop$/.test(e.baseReason)); return `${t}: base lost ${pc(100 * sl.length / Math.max(1, a.length), 1)} of events, event also lost ${pc(100 * sl.filter((e) => e.pnl <= 0).length / Math.max(1, sl.length), 1)}, same-bar stop-out ${pc(100 * sb.filter((e) => e.sameStop).length / Math.max(1, sb.length), 1)} of stop-ended bases`; });
  o(`- By trust (k ≥ 5): ${byT.join('; ')}.`, '');
  J.ride = { lost: lost.length, lostBoth, stopB: stopB.length, same: ss };
  o('## 4. Pre-2020 vs 2020+ (event opened)', '');
  tbl('### 4a. Split', [['< 2020 all', (e) => e.open < CUT], ['2020+ all', (e) => e.open >= CUT], ...TS.flatMap((t) => [[`< 2020 · ${t} · k ≥ 5`, (e) => e.open < CUT && e.k >= 5 && e.tr[t]], [`2020+ · ${t} · k ≥ 5`, (e) => e.open >= CUT && e.k >= 5 && e.tr[t]]])]);
  const onePre = sub(one.filter((r) => r.open < CUT)), onePost = sub(one.filter((r) => r.open >= CUT));
  o(`ONE by period for reference: < 2020 ${subCell(onePre)}; 2020+ ${subCell(onePost)} (${SUBH}).`, '');
  // drop rule
  o('## 5. Trust conditions: the declared drop rule (count and duplicate tests only; outcomes are not used)', '',
    'Rule (tool header, committed before this run): drop T if (a) it holds on < 30 trigger events with k ≥ 5, or (b) on the k ≥ 5 events it agrees with another kept condition on ≥ 95% of the events where either holds (the later-numbered one is dropped).', '',
    '| T | Events k ≥ 5 where T holds | Share of k ≥ 5 events | ' + TS.map((t) => `Agreement with ${t}`).join(' | ') + ' |', '|---|---|---|' + TS.map(() => '---|').join(''));
  const e5 = ev.filter((e) => e.k >= 5), agree = (a, b) => { const u = e5.filter((e) => e.tr[a] || e.tr[b]); return u.length ? 100 * u.filter((e) => e.tr[a] === e.tr[b]).length / u.length : NaN; };
  const drop = [];
  for (const t of TS) {
    const c = e5.filter((e) => e.tr[t]).length;
    o(`| ${t} ${TDESC[t]} | ${fi(c)} | ${pc(100 * c / e5.length, 1)} | ${TS.map((u) => (u === t ? '—' : pc(agree(t, u), 1))).join(' | ')} |`);
    if (t === 'T0') continue;
    if (c < 30) drop.push([t, `holds on only ${c} events with k ≥ 5 (< 30)`]);
    else for (const u of TS.slice(1, TS.indexOf(t))) if (!drop.some((d) => d[0] === u) && agree(t, u) >= 95) { drop.push([t, `agrees with ${u} on ${agree(t, u).toFixed(1)}% of the events where either holds (≥ 95%)`]); break; }
  }
  o('', `Drop decision by the rule: ${drop.length ? drop.map(([t, r]) => `${t} dropped (${r})`).join('; ') : 'none — every trust condition is kept; the grid stays at 30 slots'}.`, '');
  J.drop = drop; J.counts = Object.fromEntries(TS.map((t) => [t, e5.filter((e) => e.tr[t]).length]));
  o('Note: T0 is "no condition"; its agreement with any T equals that T\'s share and is not a duplicate test (T0 is never dropped).', '');
  return J;
}

// ---- log ---------------------------------------------------------------------------------------------------------------------------------
function variantControl(F, id, seeds = 20) {
  const out = [];
  for (let s = 1; s <= seeds; s++) { const r = rec15(F.ctlRows(id, s)), b = basic(r), ad = basic(addLegs(r)), sh = shuf12(r, WF_FROM); out.push({ seed: s, n: b.n, adds: ad.n, wr: b.wr, lossPT: b.lossPT, netPT: b.netPT, addNetPT: ad.netPT, addWR: ad.wr, cagr: sh.cagr, dd: sh.dd }); }
  return out;
}
const band = (a, k, d = 2) => `${Math.min(...a.map((x) => x[k])).toFixed(d)} … ${Math.max(...a.map((x) => x[k])).toFixed(d)} (mean ${mean(a.map((x) => x[k])).toFixed(d)})`;
function viewsRow(id, rows, one) {
  const bl = baseVsOne(rows, one), ad = sub(addLegs(rows)), bs = basic(baseLegs(rows)), co = basic(rows), ls = legStats(rows);
  return { cell: `| ${id} | ${fi(bs.n)} (−${bl.missing} / +${bl.extra}) | ${bs.wr.toFixed(1)}% / ${sg(bs.net)}% | ${ad.n ? subCell(ad) : '0'} | ${ad.n ? sg(ad.net) + '%' : '—'} | ${fi(co.n)} / ${co.wr.toFixed(1)}% / ${sg(co.net)}% | ${ls.maxLegs} | ${ls.ddShare.toFixed(1)}% | ${ls.addsTaken.toFixed(0)} |`, bl, ad, ls };
}
const VIEWH = ['| Variant | Base legs n (ONE missing / extra) | Base WR / net | Add legs ' + SUBH + ' | Add net | Combined n / WR / net | Max legs in a stock (sized) | Sized DD entries with ≥ 2 legs of a stock | Adds taken by the sized sim (mean) |', '|---|---|---|---|---|---|---|---|---|'];
function stepLog(L, o) {
  const F = rowsFactory(L), J = {};
  o('## 1. Parity and baseline reproduction', ''); J.parity = checkParity(L, F, o); J.astra = astraParity(L, o);
  if (DROPPED.size) o(`Phase A dropped: ${[...DROPPED].map(([t, r]) => `${t} (${r})`).join('; ')}.`, '');
  const slots = SLOTS(), ids = ['ONE', ...slots], M = {}, R = {};
  for (const id of ids) { R[id] = rec15(F.rowsOf(id)); M[id] = metrics14(R[id], WF_FROM); }
  const W = selectWin15((id) => R[id], WF_FROM, { slots }), q = new Map(W.scores.map((s) => [s.id, s]));
  const same = []; for (const id of slots) { const { X, T, N } = knobsOf(id); if (N === 2) { const o1 = vid(X, T, 1); if (R[o1] && parity(R[o1], R[id]) === 0) same.push(`${id} = ${o1}`); } }
  o('## 2. Whole-record log of every variant run (2008–2026, EGX100 + 96 OPEN extras, real fills; HINDSIGHT, information — the walk-forward never reads this)', '',
    `${slots.length} concrete variants (cap ${CAP}), combined book (base + add legs). Q = meets the round's selection rule on the whole window (WR ≥ ONE − 0.5, mean shuffled entry streak ≤ ONE, median win ≥ ONE − 0.5, loss/trade and avg loser not worse, net/trade ≥ ONE − 0.25, summed net higher, sized DD not deeper, sized CAGR and every neighbour's > ONE). 🟢/🔴 vs ONE (first row). Sized = eqSim12 1% risk per leg / 10 slots / 1×, shuffle mean of 20 tie orders. 0–2% wins = share of ALL trades. Total loss rises with more trades by construction (not gated). N2 rows identical to N1: ${same.join(', ') || 'none'}.`, '');
  tables15(o, ids.map((id) => [`${id}${q.get(id)?.qualifies ? ' Q' : ''}`, M[id]]));
  o('Why each slot misses the selection rule on the whole window: ' + W.scores.map((s) => `${s.slot} ${s.qualifies ? 'Q' : s.why.join('+')}`).join('; ') + '.', '');
  o('Variant definitions: ' + ids.map((id) => `${id} = ${describe(id)}`).join('; ') + '.', '');
  o('Neighbours: ' + slots.map((id) => `${id} [${neighbours(id).join(', ')}]`).join('; ') + '.', '');
  o('## 3. Three views per variant: base legs, add legs, combined (whole record)', '', 'Base legs vs ONE: ONE record trades missing from the base legs (displaced because an add was still open when ONE would have entered) / base legs that are not ONE trades (a later entry after the displacement).', '', ...VIEWH);
  J.views = {};
  for (const id of ids) { const v = viewsRow(id, R[id], R.ONE); o(v.cell); J.views[id] = { base: v.bl, add: slimSub(v.ad), legs: v.ls }; }
  o('');
  // mechanism counters
  o('## 4. What each mechanism did (all years, real run)', '', '| Variant | Add triggers taken (all years) | State-matched non-trigger opportunities | Add rate per opportunity | Adds in record | Adds by base state UW / 0-3 / ARM | Adds by k 5–9 / 10–19 / 20–39 / 40+ |', '|---|---|---|---|---|---|---|');
  J.mech = {};
  for (const id of slots) {
    const T = F.tallyOf(id); let a = 0, p = 0; for (const t of T.values()) { a += t.adds; p += t.opp; }
    const ad = addLegs(R[id]), c = (f) => ad.filter(f).length;
    o(`| ${id} | ${fi(a)} | ${fi(p)} | ${pc(p ? 100 * a / p : NaN, 2)} | ${fi(ad.length)} | ${c((r) => r.bstate === 'UW')} / ${c((r) => r.bstate === '0-3')} / ${c((r) => r.bstate === 'ARM')} | ${c((r) => r.k <= 9)} / ${c((r) => r.k >= 10 && r.k <= 19)} / ${c((r) => r.k >= 20 && r.k <= 39)} / ${c((r) => r.k >= 40)} |`);
    J.mech[id] = { adds: a, opp: p };
  }
  o('');
  // controls for each family best (whole record, hindsight)
  const fams = [...new Set(slots.map(famOf))], fb = fams.map((f) => slots.filter((id) => famOf(id) === f).reduce((x, id) => (!x || M[id].shf.cagr > M[x].shf.cagr ? id : x), null));
  o('## 5. Random-add controls for each family best (whole record; family = trust condition; best = highest sized CAGR, hindsight; 20 seeds each; information — the gate uses the walk-forward record\'s control)', '',
    'Control: every trigger add replaced by a coin on state-matched NON-trigger bars (same X / N / T state, same open-base windows of the run, bar quality as signalAt without the trigger), per-stock rate = the variant\'s adds / opportunities. Beats = seeds with a lower sized CAGR (resp. a lower add-leg net/trade) than the variant.', '',
    '| Variant | Adds (variant / control mean) | Variant sized CAGR | Control CAGR (min … max, mean) | Beats CAGR | Variant add net/trade | Control add net/trade (min … max, mean) | Beats add net/t | Variant add WR | Control add WR (mean) | Control combined loss/trade (mean) |', '|---|---|---|---|---|---|---|---|---|---|---|');
  J.ctl = {};
  for (const id of fb) {
    const c = variantControl(F, id), m = M[id], ad = basic(addLegs(R[id])), bc = c.filter((s) => m.shf.cagr > s.cagr).length, ba = c.filter((s) => ad.netPT > s.addNetPT).length;
    o(`| ${id} | ${fi(ad.n)} / ${fi(mean(c.map((x) => x.adds)))} | ${m.shf.cagr.toFixed(2)}% | ${band(c, 'cagr')}% | ${bc}/20 | ${sg(ad.netPT, 2)}% | ${band(c, 'addNetPT')}% | ${ba}/20 | ${ad.wr.toFixed(1)}% | ${mean(c.map((x) => x.addWR)).toFixed(1)}% | ${sg(mean(c.map((x) => x.lossPT)), 2)}% |`);
    J.ctl[id] = { beatC: bc, beatA: ba, seeds: c };
  }
  o('');
  // win-size audit
  o('## 6. Win-size audit by family (whole record, combined book; information)', '', '| Family | Variants | Median win (range) | ≥ ONE − 0.5? | ≥ |median loss|? | |Median loss| (range) | Payoff (range) | 0–2% wins, share of all trades (range) | WR (range) | Avg loser (range) | Add-leg median win (range) | Add-leg WR (range) |', '|---|---|---|---|---|---|---|---|---|---|---|---|');
  const rg = (a, f, d = 1) => `${Math.min(...a.map(f)).toFixed(d)} … ${Math.max(...a.map(f)).toFixed(d)}`;
  for (const f of ['ONE', ...fams]) {
    const list = ids.filter((id) => famOf(id) === f), a = list.map((id) => M[id]), ad = list.map((id) => sub(addLegs(R[id])));
    o(`| ${f} | ${a.length} | ${rg(a, (m) => m.medWin, 2)}% | ${a.filter((m) => m.medWin >= M.ONE.medWin - 0.5).length}/${a.length} | ${a.filter((m) => m.medWin >= Math.abs(m.medLoss)).length}/${a.length} | ${rg(a, (m) => Math.abs(m.medLoss), 2)}% | ${rg(a, (m) => m.payoff, 2)} | ${rg(a, (m) => m.share02)}% | ${rg(a, (m) => m.wr)}% | ${rg(a, (m) => m.avgLoss, 2)}% | ${f === 'ONE' ? '—' : rg(ad, (m) => m.medWin, 2) + '%'} | ${f === 'ONE' ? '—' : rg(ad, (m) => m.wr) + '%'} |`);
  }
  o('');
  o('## 7. Pre-2020 / 2020+ split per variant (whole record; information)', '', `| Variant | < 2020 combined ${SUBH} | < 2020 add legs (same) | 2020+ combined (same) | 2020+ add legs (same) |`, '|---|---|---|---|---|');
  J.split = {};
  for (const id of ids) {
    const r = R[id], a = sub(r.filter((x) => x.open < CUT)), b = sub(r.filter((x) => x.open >= CUT)), aa = sub(addLegs(r).filter((x) => x.open < CUT)), ab = sub(addLegs(r).filter((x) => x.open >= CUT));
    o(`| ${id} | ${subCell(a)} | ${aa.n ? subCell(aa) : '—'} | ${subCell(b)} | ${ab.n ? subCell(ab) : '—'} |`);
    J.split[id] = { pre: slimSub(a), post: slimSub(b), preAdd: slimSub(aa), postAdd: slimSub(ab) };
  }
  const conc = F.computed().filter((x) => x !== 'ONE');
  o('', `Concrete models simulated in this step: ${conc.length} (cap ${CAP}): ${conc.join(', ')}; plus ${Object.keys(J.ctl).length} × 20 random-add control runs.`, '');
  J.whole = Object.fromEntries(ids.map((id) => [id, { describe: describe(id), m: slim15(M[id]), q: !!q.get(id)?.qualifies, why: q.get(id)?.why ?? null }]));
  J.familyBest = fb; J.identicalN2 = same; J.concrete = conc;
  return J;
}
const slimSub = (m) => ({ n: m.n, wr: m.wr, net: m.net, netPT: m.netPT, loss: m.loss, lossPT: m.lossPT, medWin: m.medWin, medLoss: m.medLoss, avgLoss: m.avgLoss, payoff: m.payoff, share02: m.share02, sE: m.sE, meanR: m.meanR, sdR: m.sdR });

// ---- walk-forward ------------------------------------------------------------------------------------------------------------------------
function recordControl(F, picks, stockIdx, seeds = 20) {
  const out = [];
  for (let s = 1; s <= seeds; s++) {
    const rec = canon(chain15(picks.map((p) => ({ Y: p.Y, pick: p.pick })), (id) => F.ctlRows(id, s)), stockIdx), b = basic(rec), ad = basic(addLegs(rec)), sh = shuf12(rec, WF_FROM), ss = streakShuf(rec);
    out.push({ seed: s, n: b.n, adds: ad.n, wr: b.wr, lossPT: b.lossPT, netPT: b.netPT, addNetPT: ad.netPT, addWR: ad.wr, cagr: sh.cagr, dd: sh.dd, sE: ss.e });
  }
  return out;
}
function stepWf(L, o) {
  const F = rowsFactory(L), { rowsOf } = F, J = {}, extSet = new Set(L.E.symbols), slots = SLOTS();
  o('## 1. Parity and baseline reproduction', ''); J.parity = checkParity(L, F, o);
  if (DROPPED.size) o(`Phase A dropped: ${[...DROPPED].map(([t, r]) => `${t} (${r})`).join('; ')}.`, '');
  const years = L.cut ? YEARS.filter((Y) => `${Y}-01-01` <= L.cut) : YEARS;
  const picks = years.map((Y) => selectYear15(Y, rowsOf, { slots }));
  if (picks[0].Y !== 2008 || picks[0].pick !== 'ONE' || !picks[0].forced) throw new Error('2008 must be forced to ONE');
  o('## 2. Walk-forward picks (each from legs CLOSED before the test year; real fills; combined universe; combined book; sized = eqSim12 shuffle mean of 20 tie orders, from 2001; streak = mean of 20 shuffled tie orders, entry order)', '',
    '| Test year | ONE train n / WR / med win / streak / loss per trade / avg loser / net per trade / net / DD / CAGR | Pick | Pick train n (adds) / WR / med win / streak / loss per trade / avg loser / net per trade / net / DD / CAGR | Qualifying slots |', '|---|---|---|---|---|');
  const cell = (s) => `${fi(s.n)}${s.adds ? ` (${fi(s.adds)})` : ''} / ${s.wr.toFixed(1)}% / ${sg(s.medWin, 2)}% / ${s.streak.toFixed(1)} / ${sg(s.lossPT, 2)}% / ${sg(s.avgLoss, 2)}% / ${sg(s.netPT, 2)}% / ${sg(s.net)}% / ${s.dd.toFixed(1)}% / ${s.cagr.toFixed(1)}%`;
  for (const pk of picks) {
    const ps = pk.scores.find((s) => s.id === pk.pick);
    o(`| ${pk.Y} | ${cell(pk.one)} | ${pk.forced ? `forced → ONE (rule would pick ${pk.wouldPick})` : pk.fallback ? 'none qualifies → ONE' : pk.pick} | ${ps ? cell(ps) : '—'} | ${pk.scores.filter((s) => s.qualifies).length} / ${pk.scores.length} |`);
  }
  const fb = picks.filter((p) => p.fallback).length;
  o('', `Fallback years (→ ONE): ${fb} of ${picks.length} (${picks.filter((p) => p.fallback).map((p) => p.Y + (p.forced ? ' forced' : '')).join(', ')}).`, '');
  o('Slots missing each rule per year (' + WHY.join(' / ') + `, of ${slots.length}): ` + picks.map((pk) => `${pk.Y} ${WHY.map((w) => pk.scores.filter((s) => s.why.includes(w)).length).join('/')}`).join('; ') + '.', '');
  const qualYears = {}; for (const pk of picks) for (const s of pk.scores) if (s.qualifies) (qualYears[s.id] ||= []).push(pk.Y);
  o('Years in which each slot qualified (test year; window = legs closed before it): ' + (Object.entries(qualYears).map(([id, ys]) => `${id}: ${ys.join(', ')}`).join('; ') || 'none') + '.', '');
  J.picks = picks.map((p) => ({ Y: p.Y, pick: p.pick, fallback: p.fallback, forced: p.forced, wouldPick: p.wouldPick, one: p.one,
    scores: p.scores.map((s) => ({ slot: s.slot, n: s.n, adds: s.adds, wr: s.wr, medWin: s.medWin, streak: s.streak, loss: s.loss, lossPT: s.lossPT, avgLoss: s.avgLoss, net: s.net, netPT: s.netPT, dd: s.dd, cagr: s.cagr, q: s.qualifies, why: s.why, nb: s.nb })) }));
  J.fallbackYears = fb; J.qualYears = qualYears;
  if (L.cut) { o(`Truncated run (--cut ${L.cut}): picks only; nothing else is computed.`, ''); return J; }
  const P = picks.map((p) => ({ Y: p.Y, pick: p.pick })), rec = canon(chain15(P, rowsOf), L.stockIdx), oneR = rec15(rowsOf('ONE'));
  if (picks.every((p) => p.pick === 'ONE') && (parity(rec, oneR) || rec.some((r, k) => keyOf(r) !== keyOf(oneR[k])))) throw new Error('all-ONE record must equal ONE row for row');
  const mb = metrics14(oneR, WF_FROM), mv = metrics14(rec, WF_FROM), yb = yearly12(oneR), yv = yearly12(rec), ra = sub(addLegs(rec));
  const { runBook, DEF } = L.r7; const f4r = rec15(runBook(L.stocks, DEF, L.Mk).rows), f4 = metrics14(f4r, WF_FROM);
  const used = [...new Set(picks.filter((p) => !p.fallback).map((p) => p.pick))];
  const robustBad = picks.filter((p) => !p.fallback && !p.scores.find((s) => s.id === p.pick)?.nb.every((x) => x.ok)).length;
  const pre2018 = used.length > 0 && used.every((id) => (qualYears[id] || []).some((Y) => Y <= 2018));
  const eq = equalCount13(rec, oneR);
  const spl = (rows, k) => (k === 'pre' ? metrics14(rows.filter((r) => r.open < CUT), WF_FROM, { sh: false }) : metrics14(rows.filter((r) => r.open >= CUT), CUT, { sh: false }));
  const sp = { pre: [spl(oneR, 'pre'), spl(rec, 'pre'), sub(addLegs(rec).filter((r) => r.open < CUT))], post: [spl(oneR, 'post'), spl(rec, 'post'), sub(addLegs(rec).filter((r) => r.open >= CUT))] };
  const ctlSeeds = used.length ? recordControl(F, picks, L.stockIdx) : null, cv = ctlSeeds ? ctlVerdict15(mv, ra, ctlSeeds) : null;
  const g = gate15(mb, mv, ra, yb, yv, sp, cv, eq, { bad: robustBad, pre2018 });
  const D = rowsFactory(L, { comm: 0.60, slipMul: 2 }), recD = canon(chain15(P, D.rowsOf), L.stockIdx), oneD = rec15(D.rowsOf('ONE'));
  const mbD = metrics14(oneD, WF_FROM), mvD = metrics14(recD, WF_FROM), raD = sub(addLegs(recD));
  const spD = { pre: [spl(oneD, 'pre'), spl(recD, 'pre'), sub(addLegs(recD).filter((r) => r.open < CUT))], post: [spl(oneD, 'post'), spl(recD, 'post'), sub(addLegs(recD).filter((r) => r.open >= CUT))] };
  const gD = gate15(mbD, mvD, raD, yearly12(oneD), yearly12(recD), spD, null, null, { bad: robustBad, pre2018 });
  const fragile = ['g1', 'g2', 'g3', 'g4', 'g5'].filter((k) => g[k] && !gD[k]);
  o('## 3. Per-year table (sized: 1% risk per leg, 10 slots, 1×; each year starts at 1.0; DD = shuffle mean of 20 tie orders; legs opened that year)', '',
    '| Year | ONE ret / DD | PICK ret / DD | PICK DD ≥ ONE − 2? | ONE trades / WR | PICK legs (adds) / WR / net | Pick |', '|---|---|---|---|---|---|---|');
  for (const Y of YEARS) { const na = addLegs(rec).filter((r) => +r.open.slice(0, 4) === Y).length; o(`| ${Y} | ${sg(yb[Y].ret, 1)}% / ${yb[Y].dd.toFixed(1)}% | ${sg(yv[Y].ret, 1)}% / ${yv[Y].dd.toFixed(1)}% | ${yn(yv[Y].dd >= yb[Y].dd - 2)} | ${yb[Y].n} / ${yb[Y].wr.toFixed(1)}% | ${yv[Y].n} (${na}) / ${yv[Y].wr.toFixed(1)}% / ${sg(yv[Y].net)}% | ${picks.find((p) => p.Y === Y)?.pick ?? '—'} |`); }
  o('', '## 4. Full metrics (ONE = One Position record; PICK = walk-forward record, combined book; F-04L = reference row, no selection)', '');
  const setsDef = [['A. Whole record, 2008–2026 (the gate set)', () => true, WF_FROM], ['B. Opened before 2020', (r) => r.open < CUT, WF_FROM], ['C. Opened 2020 or later', (r) => r.open >= CUT, CUT], ['D. Extra stocks only (96 OPEN, liquid)', (r) => extSet.has(r.sym), WF_FROM], ['E. EGX100 only', (r) => !extSet.has(r.sym), WF_FROM]];
  J.sets = {};
  for (const [name, f, from] of setsDef) {
    const list = [['ONE', metrics14(oneR.filter(f), from)], ['PICK', metrics14(rec.filter(f), from)], ['F-04L', metrics14(f4r.filter(f), from)]];
    o(`### ${name}`, ''); tables15(o, list);
    J.sets[name] = Object.fromEntries(list.map(([k, m]) => [k, slim15(m)]));
  }
  o('### Three views of the record', '', ...VIEWH);
  const vO = viewsRow('ONE', oneR, oneR), vP = viewsRow('PICK', rec, oneR); o(vO.cell, vP.cell, '');
  J.views = { base: vP.bl, add: slimSub(vP.ad), legs: vP.ls, oneLegs: vO.ls };
  o('## 5. Controls', '');
  if (ctlSeeds) o(`- Record random-add control (each picked year's trigger adds replaced by state-matched non-trigger coin adds; ONE years unchanged; 20 seeds): control sized CAGR ${band(ctlSeeds, 'cagr')}% vs PICK ${mv.shf.cagr.toFixed(2)}% → PICK beats ${cv.beatC}/20; control add-leg net/trade ${band(ctlSeeds, 'addNetPT', 3)}% vs PICK ${sg(ra.netPT, 3)}% → beats ${cv.beatA}/20; control adds mean ${fi(mean(ctlSeeds.map((s) => s.adds)))} vs PICK ${fi(ra.n)}; control add WR mean ${mean(ctlSeeds.map((s) => s.addWR)).toFixed(2)}% vs ${ra.wr.toFixed(2)}%; control combined loss/trade mean ${sg(mean(ctlSeeds.map((s) => s.lossPT)), 3)}% vs ${sg(mv.lossPT, 3)}%; control shuffled entry streak mean ${mean(ctlSeeds.map((s) => s.sE)).toFixed(1)} vs ${mv.ss.e.toFixed(1)}.`);
  else o('- No year picked a variant (record = ONE): no record control to run.');
  o(`- Equal-count top-trade removal (k = ${eq.k} best legs by pnl from each): sized CAGR (shuffle mean) PICK ${eq.pick0.toFixed(2)}% vs ONE ${eq.one0.toFixed(2)}% → after removal ${eq.pickK.toFixed(2)}% vs ${eq.oneK.toFixed(2)}%: lead ${eq.ok ? 'kept' : 'NOT kept'}; summed net after removal ${sg(eq.netPickK)}% vs ${sg(eq.netOneK)}%.`,
    `- Double costs (0.60% commission per leg, 2× slippage, same picks): ONE ${fi(mbD.n)} trades, WR ${mbD.wr.toFixed(2)}%, net ${sg(mbD.net)}%, net/trade ${sg(mbD.netPT, 3)}%, total loss ${sg(mbD.loss)}%, sized ${mbD.shf.cagr.toFixed(2)}% / ${mbD.shf.dd.toFixed(2)}%; PICK ${fi(mvD.n)} legs, WR ${mvD.wr.toFixed(2)}%, net ${sg(mvD.net)}%, net/trade ${sg(mvD.netPT, 3)}%, total loss ${sg(mvD.loss)}%, sized ${mvD.shf.cagr.toFixed(2)}% / ${mvD.shf.dd.toFixed(2)}%. Items 1–5 at double costs: ${['g1', 'g2', 'g3', 'g4', 'g5'].map((k) => `${k} ${yn(gD[k])}`).join(', ')} (years ok ${gD.yearsOk}/19). Cost-fragile items (pass at normal costs, fail at double): ${fragile.join(', ') || 'none'}.`,
    `- Tie-order shuffle (20 seeds): PICK sized CAGR ${mv.shf.cagrMin.toFixed(2)}…${mv.shf.cagrMax.toFixed(2)}% (mean ${mv.shf.cagr.toFixed(2)}), DD ${mv.shf.ddMin.toFixed(2)}…${mv.shf.ddMax.toFixed(2)}% (mean ${mv.shf.dd.toFixed(2)}); ONE CAGR ${mb.shf.cagrMin.toFixed(2)}…${mb.shf.cagrMax.toFixed(2)}% (mean ${mb.shf.cagr.toFixed(2)}), DD ${mb.shf.ddMin.toFixed(2)}…${mb.shf.ddMax.toFixed(2)}% (mean ${mb.shf.dd.toFixed(2)}).`,
    `- Add legs of the record: mean R ${sg(ra.meanR, 3)}, sd ${ra.sdR.toFixed(3)}, n ${fi(ra.n)} → t ≈ ${ra.n > 1 && ra.sdR ? (ra.meanR / ra.sdR * Math.sqrt(ra.n)).toFixed(2) : '—'} (30 variants tried: a lone winner needs t ≥ 3).`, '');
  // per-stock concentration
  o('## 6. Per-stock concentration (record vs ONE record)', '');
  const bySym = (rows) => { const m = new Map(); for (const r of rows) m.set(r.sym, (m.get(r.sym) || 0) + r.pnl); return m; };
  const nv = bySym(rec), nb0 = bySym(oneR), syms = [...new Set([...nv.keys(), ...nb0.keys()])], dl = syms.map((s) => [s, (nv.get(s) || 0) - (nb0.get(s) || 0)]).sort((a, b) => b[1] - a[1]);
  const tot = dl.reduce((x, [, d]) => x + d, 0), pos = dl.filter(([, d]) => d > 0).reduce((x, [, d]) => x + d, 0);
  const addBy = [...bySym(addLegs(rec))].sort((a, b) => b[1] - a[1]);
  o(`- Summed-net difference PICK − ONE: ${sg(tot)}% over ${syms.length} stocks; positive part ${sg(pos)}%. Top 5 stocks by gain: ${dl.slice(0, 5).map(([s, d]) => `${s} ${sg(d)}%`).join(', ')}; bottom 5: ${dl.slice(-5).map(([s, d]) => `${s} ${sg(d)}%`).join(', ')}. Without the best stock the difference is ${sg(tot - (dl[0]?.[1] ?? 0))}%.`,
    `- Add-leg net by stock (top 5): ${addBy.slice(0, 5).map(([s, d]) => `${s} ${sg(d)}%`).join(', ') || '—'}; add legs in ${addBy.length} stocks.`, '');
  J.conc = { tot, best: dl[0], top5: dl.slice(0, 5), bottom5: dl.slice(-5) };
  o('## 7. Plateau: each picked model and its neighbours on the whole record (hindsight, information; selection used only the training windows)', '');
  J.plateau = {};
  for (const id of used) {
    const list = [['ONE', mb], [id, metrics14(rec15(rowsOf(id)), WF_FROM)], ...neighbours(id).map((x) => [`${x} (nb)`, metrics14(rec15(rowsOf(x)), WF_FROM)])];
    o(`### ${id} — ${describe(id)}`, ''); tables15(o, list);
    J.plateau[id] = Object.fromEntries(list.map(([k, m]) => [k, slim15(m)]));
  }
  if (!used.length) o('No year picked a variant; nothing to show.', '');
  o('## 8. Gate (PICK record vs ONE record, real fills, 2008–2026, combined book)', '', `| ${Object.values(RULES15).join(' | ')} | Years ok | CAGR | DD | Verdict |`, '|' + '---|'.repeat(11));
  o(`| ${['g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7'].map((k) => yn(g[k])).join(' | ')} | ${g.yearsOk}/19 | ${g.cagrLabel} | ${g.ddLabel} | **${g.verdict}** |`, '');
  o(`Gate inputs: summed net ${sg(mv.net)}% vs ${sg(mb.net)}%; net w/o top 5% ${sg(mv.top5)}% vs ${sg(mb.top5)}%; sized CAGR ${mv.shf.cagr.toFixed(2)}% vs ${mb.shf.cagr.toFixed(2)}% (Δ ${sg(g.dC, 2)}); loss/trade ${sg(mv.lossPT, 3)} vs ${sg(mb.lossPT, 3)}; avg loser ${sg(mv.avgLoss, 3)} vs ${sg(mb.avgLoss, 3)}; add legs: n ${fi(ra.n)}, WR ${ra.wr.toFixed(2)}% (floor ${(mb.wr - 3).toFixed(2)}%), loss/trade ${sg(ra.lossPT, 3)} (floor ${sg(mb.lossPT - 0.5, 3)}); total loss ${sg(mv.loss)}% vs ${sg(mb.loss)}% (reported, not gated); sized DD ${mv.shf.dd.toFixed(2)}% vs ${mb.shf.dd.toFixed(2)}% (Δ ${sg(g.dD, 2)}); years ok ${g.yearsOk}/19; WR ${mv.wr.toFixed(2)}% vs ${mb.wr.toFixed(2)}% (floor ${(mb.wr - 0.5).toFixed(2)}%); shuffled entry streak ${mv.ss.e.toFixed(2)} vs ${mb.ss.e.toFixed(2)} (alphabetical ${mv.streakE} vs ${mb.streakE}); shuffled exit streak ${mv.ss.x.toFixed(2)} vs ${mb.ss.x.toFixed(2)} (alphabetical ${mv.streakX} vs ${mb.streakX}); median win ${sg(mv.medWin, 2)}% vs ${sg(mb.medWin, 2)}% (floor ${sg(mb.medWin - 0.5, 2)}%; |median loss| ${Math.abs(mv.medLoss).toFixed(2)}% vs ${Math.abs(mb.medLoss).toFixed(2)}%); legs ${fi(mv.n)} vs ${fi(mb.n)}; picked years without passing neighbours ${robustBad}; every pick qualified in a window ending ≤ 2017: ${used.length ? (pre2018 ? 'yes' : 'NO (post-2018 only)') : '— (no pick)'}.`, '');
  o('Item 5 by period: ' + g.per.map((x) => `${x.k === 'pre' ? 'opened < 2020' : 'opened ≥ 2020'}: items 2 ${yn(x.g2)}, 4 ${yn(x.g4)}`).join('; ') + '. ' + ['pre', 'post'].map((k) => { const [b, v, a] = sp[k]; return `${k === 'pre' ? 'Pre-2020' : '2020+'}: WR ${v.wr.toFixed(2)}% vs ${b.wr.toFixed(2)}%, loss/trade ${sg(v.lossPT, 3)} vs ${sg(b.lossPT, 3)}, avg loser ${sg(v.avgLoss, 3)} vs ${sg(b.avgLoss, 3)}, add legs n ${a.n} WR ${a.n ? a.wr.toFixed(2) + '%' : '—'} loss/trade ${a.n ? sg(a.lossPT, 3) : '—'}, shuffled streak E/X ${v.ss.e.toFixed(1)}/${v.ss.x.toFixed(1)} vs ${b.ss.e.toFixed(1)}/${b.ss.x.toFixed(1)}, median win ${sg(v.medWin, 2)}% vs ${sg(b.medWin, 2)}%`; }).join('. ') + '.', '');
  const sa = streakAt(rec), sb = streakAt(oneR), xa = streakExit(rec), xb = streakExit(oneR);
  o(`Longest losing run (alphabetical ties): entry order PICK ${sa.n} (${sa.from} → ${sa.to}), ONE ${sb.n} (${sb.from} → ${sb.to}); exit order PICK ${xa.n} (entries ${xa.from} → ${xa.to}), ONE ${xb.n} (entries ${xb.from} → ${xb.to}).`, '',
    `Concrete models simulated (distinct variants, real fills): ${F.computed().filter((x) => x !== 'ONE').length} (${F.computed().filter((x) => x !== 'ONE').join(', ')}).`, '');
  Object.assign(J, { one: slim15(mb), rec: slim15(mv), recAdd: slimSub(ra), f04l: slim15(f4), yb, yv, eq, ctl: cv ? { beatC: cv.beatC, beatA: cv.beatA, seeds: ctlSeeds } : null, gate: g,
    doubleCost: { one: slim15(mbD), rec: slim15(mvD), gate: gD, fragile }, used, robustBad, pre2018, split: { pre: [slim15(sp.pre[0]), slim15(sp.pre[1]), slimSub(sp.pre[2])], post: [slim15(sp.post[0]), slim15(sp.post[1]), slimSub(sp.post[2])] },
    recTrades: rec.map((r) => ({ sym: r.sym, leg: r.leg, open: r.open, close: r.close, pnl: +r.pnl.toFixed(4), reason: r.reason, wfPick: r.wfPick })) });
  return J;
}

// ---- synthetic sanity ------------------------------------------------------------------------------------------------------------------
function stepSynthetic(L, o, args) {
  const S = { ...L.U, bars: Object.fromEntries(L.U.symbols.map((s, k) => [s, shuffleBars(L.U.bars[s], 9500 + k)])) }, XS6 = ctx6(S, L.Mk);
  const stocks = S.symbols.map((s) => ({ sym: s, p: XS6.prep[s], ict: XS6.ict[s], d: XS6.D[s], tr: XS6.T[s], bars: S.bars[s], mintick: S.meta[s]?.mintick ?? 0.01, liq: false, IX: L.Mk.IX, BR: L.Mk.BR, valid: (r) => !spansJump(XS6.jumps, r) }));
  for (const st of stocks) st.astra = astraSeries(st.bars);
  const F = rowsFactory({ stocks }), J = {};
  const models = typeof args.models === 'string' ? args.models.split(',').filter(Boolean) : ['X10-T0-N1', 'X10-T1-N1', 'X10-T2-N1', 'X10-T3-N1', 'X10-T4-N1', 'X5-T0-N2'];
  o('## Synthetic-data sanity (shuffled EGX100 bars, r9 shuffleBars seeds 9500+k; EGX30 stays real; Astra recomputed on the noise; information)', '',
    'Each variant on noise against its own random-add control (state-matched non-trigger coin, 20 seeds). A look-ahead or fill bug would show as trigger adds clearly beating their coin (or ONE\'s own trades) on noise.', '',
    '| Model | Legs (adds) | WR | Net/trade | Loss/trade | Add WR | Add net/trade | Sized CAGR | Control: add WR | Control: add net/trade | Control: CAGR | Beats CAGR | Beats add net/t |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const id of ['ONE', ...models]) {
    const r = rec15(F.rowsOf(id)), b = basic(r), ad = basic(addLegs(r)), sh = r.length ? shuf12(r, WF_FROM) : { cagr: 0 };
    if (id === 'ONE') { o(`| ONE | ${fi(b.n)} | ${b.wr.toFixed(1)}% | ${sg(b.netPT, 2)}% | ${sg(b.lossPT, 2)}% | — | — | ${sh.cagr.toFixed(2)}% | — | — | — | — | — |`); J[id] = { ...b, cagr: sh.cagr }; continue; }
    const c = variantControl(F, id), bc = c.filter((s) => sh.cagr > s.cagr).length, ba = c.filter((s) => ad.netPT > s.addNetPT).length;
    o(`| ${id} | ${fi(b.n)} (${fi(ad.n)}) | ${b.wr.toFixed(1)}% | ${sg(b.netPT, 2)}% | ${sg(b.lossPT, 2)}% | ${ad.wr.toFixed(1)}% | ${sg(ad.netPT, 2)}% | ${sh.cagr.toFixed(2)}% | ${mean(c.map((x) => x.addWR)).toFixed(1)}% | ${sg(mean(c.map((x) => x.addNetPT)), 2)}% | ${mean(c.map((x) => x.cagr)).toFixed(2)}% | ${bc}/20 | ${ba}/20 |`);
    J[id] = { ...b, add: ad, cagr: sh.cagr, ctl: { addWR: mean(c.map((x) => x.addWR)), addNetPT: mean(c.map((x) => x.addNetPT)), cagr: mean(c.map((x) => x.cagr)), beatC: bc, beatA: ba } };
  }
  o('');
  return J;
}

// EXAM entry point (coordinator only): a concrete model vs ONE on the EXAM stocks. Never run by the researcher.
function stepExam(L, o, args) {
  if (!args['confirm-exam']) throw new Error('EXAM is run once by the coordinator: add --confirm-exam');
  const S = loadList(splitExtra(L.extraDir).exam, L.extraDir, L.dataDir), XE6 = ctx6(S, L.Mk), id = args.model || 'ONE';
  const st = S.symbols.map((x) => ({ sym: x, p: XE6.prep[x], ict: XE6.ict[x], d: XE6.D[x], tr: XE6.T[x], bars: S.bars[x], mintick: S.meta[x]?.mintick ?? 0.01, liq: true, IX: L.Mk.IX, BR: L.Mk.BR,
    valid: (r) => !spansJump(XE6.jumps, r) && liquidAt(S.bars[x], r.openIdx) }));
  for (const s of st) s.astra = astraSeries(s.bars);
  const b = metrics14(runAll15(st, null)), rv = runAll15(st, knobsOf(id)), v = metrics14(rv), a = sub(addLegs(rv));
  o(`## EXAM (second look): ${id} vs ONE on ${S.symbols.length} stocks, real fills, liquid entries`, ''); tables15(o, [['ONE', b], [id, v]]);
  o(`Add legs: ${SUBH} = ${a.n ? subCell(a) : '0'}.`, '');
  return { b: slim15(b), v: slim15(v), add: slimSub(a) };
}

async function main() {
  const args = parseArgs(), t0 = Date.now(), Lo = [], o = (...s) => Lo.push(...(s.length ? s : ['']));
  const step = args.step || 'parity', L = load15(args);
  L.r7 = await import('./r7-f04.mjs');
  L.astraRef = path.resolve(typeof args['astra-ref'] === 'string' ? args['astra-ref'] : path.join(path.dirname(fileURLToPath(import.meta.url)), '../../docs/backtests/r15/astra-check-rerun-2026-12-16.md'));
  const lastBar = L.U.indexBars.EGX30?.reduce((m, b) => (b.date > m ? b.date : m), '') ?? '?';
  o(`<!-- r15-in-trade-adds.mjs --step ${args.exam ? 'exam' : step}${L.cut ? ` --cut ${L.cut}` : ''} | ${L.U.symbols.length} EGX100 + ${L.E.symbols.length} OPEN extra stocks | last EGX30 bar ${lastBar} -->`, '');
  const J = args.exam ? stepExam(L, o, args) : step === 'parity' ? stepParity(L, o) : step === 'phasea' ? stepPhaseA(L, o) : step === 'log' ? stepLog(L, o) : step === 'wf' ? stepWf(L, o)
    : step === 'synthetic' ? stepSynthetic(L, o, args) : (() => { throw new Error('unknown --step'); })();
  o(`<!-- run time ${((Date.now() - t0) / 1000).toFixed(0)} s -->`);
  const text = Lo.join('\n');
  if (args.out) fs.writeFileSync(args.out, text + '\n');
  if (args.json) fs.writeFileSync(args.json, JSON.stringify(J, null, 1));
  process.stdout.write(text + '\n');
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) main();
