// Round 8 "F-04 with a book-wide concurrency cap" (protocol docs/backtests/2026-12-12-r8-f04-protocol.md, commit 7f9382d).
// Research only: Pine, ThndrX and the shipped model are not touched. EXAM stocks are never loaded.
//
//   node tools/backtest/r8-f04.mjs --data <egx-div> --extra <egx-div-extra> --step log [--out f.md] [--json f.json]
//   node tools/backtest/r8-f04.mjs --data <egx-div> --extra <egx-div-extra> --step wf  [--out f.md] [--json f.json]
//   node tools/backtest/r8-f04.mjs ... --exam --confirm-exam --model <id>   # coordinator only; never run by the researcher
//
// ---- Operational definitions, written and committed before any round-8 result was read ------------------------------------------
// Universe, fills, exits: round 7 unchanged (r7-f04.mjs header). EGX100 (not liquidity-filtered) + the 96 OPEN extras with
//   point-in-time liquid entries; breadth / EGX30 from EGX100; entry at the next open; slippage 0.1% EGX30 / 0.2% others per side;
//   0.30% commission; arm needs the high to clear entry + 3 ATR by max(tick, 0.1%); stop / CHoCH at the signal close; breadth exit at
//   the next open. Bases: F04L = r7 DEF (breadth exit < 35%); F04B30 = r7 P05 (breadth exit < 30%). ONE = r6 run6(ONE_M), uncapped.
// Book walk (bookWalk): every candidate signal of every stock (EGX100 + extras together) is grouped by its signal date (the close
//   that triggers the next-open entry) and the dates are walked in order. On date d:
//   1. exits and arming first: a taken position is OPEN at d while its exit fill date > d (a stop / CHoCH filled at the close of d,
//      or a breadth exit filled at the open of d, has left the book; a breadth exit ordered at the close of d and filled at the next
//      open still counts at d). An open position is UNARMED at d unless its arm bar (the bar whose high cleared the arm level) has
//      a date <= d.
//   2. then the day's signals: a signal of a stock still busy with its own taken trade (signal bar <= that trade's exit bar) is not a
//      signal (as r7). Each other signal's trade is simulated (r7 exitR7 with the rule's base knobs); a trade still open at the data
//      end is not a trade (stock stays free, as r7); a trade failing the validity filter (extras: not liquid at entry; any: spans an
//      unadjusted restructuring) is never taken, never counts toward a cap and is not a capped-out skip, but marks the stock busy to
//      its exit bar (as r7, so caps off = r7 exactly).
//   3. the remaining (valid) signals are ranked: 20-day average traded value, highest first (ADV20 = mean of close x volume over the
//      signal bar and the 19 bars before it, the stock's own bars; fewer than 20 bars -> mean of those available), then symbol
//      (ascending). In rank order each signal is taken if the cap rule allows it given the open book INCLUDING the positions taken
//      earlier in the same rank order on d (they are open and unarmed from d on); otherwise it is skipped and dropped (no queue, the
//      stock stays free, a later signal of it may be taken).
//   Caps (null = off): U: skip while the number of open unarmed positions >= U.  T: skip while the number of open positions >= T.
//   N (N, W): skip if N entries were already taken on the W breadth-calendar bars ending at d (calendar = EGX100 breadth dates;
//   d's index = the latest breadth date <= d; an entry is dated by its signal date's index). UT: both U and T.
//   Random tie-break (check): the ADV20 rank is replaced by a seeded random order of the day's valid signals (one draw per signal).
//   With every cap off the walk equals r7 runBook (F04L = DEF, F04B30 = P05) trade for trade (checked on every real run; the run
//   stops on any difference).
// Variants (protocol "Families"): per base L (F04L) and B (F04B30): U3, U5, U8, N2/5, N4/10, T6, T8, U5T8, U3T8 = 9 slots x 2 = 18
//   selectable slots. Robustness neighbours (never selectable): U2, U4, U6, T7, T10 on BOTH bases (10), because the in-window
//   robustness check must be evaluable for whichever base a window considers; 18 + 10 = 28 <= the cap of 30.
//   Neighbours (NEIGH, adjacent values of the combined sweep grid U {2,3,4,5,6,8}, T {6,7,8,10}; same base):
//   U3 {U2, U4}; U5 {U4, U6}; U8 {U6}; T6 {T7}; T8 {T7, T10}; N2/5 {N4/10}; N4/10 {N2/5} (same rate, the only other N value);
//   U5T8 {U3T8}; U3T8 {U5T8} (the only other UT value).
// Streak: the longest run of consecutive losers (pnl <= 0) in EXIT order (exit fill date, then symbol), the protocol's "chronological
//   by exit, the executed book". Gate item 1 limit = 16 (protocol, literal). Entry-order streak (r5 streakAt) is reported as
//   information. Selection uses the exit-order streak too, against ONE's exit-order streak in the same window.
// Selection (per test year Y; training rows = each concrete walk's trades CLOSED before Y-01-01; walks run on all history from 2001,
//   the book state is causal): ONE's training sized DD and exit-order streak are the limits. A slot qualifies if its training sized
//   DD >= ONE's (not deeper), its training streak <= ONE's, and the in-window robustness check passes: the slot itself AND each of
//   its neighbours have a training sized CAGR > the training sized CAGR of its uncapped base (F04L or F04B30). Score = training sized
//   CAGR (eqSim 1% risk, 10 slots, 1x, from 2001-01-01). Pick = the highest-scoring qualifying slot (ties: earlier slot in SLOTS
//   order); none -> F04L (uncapped).
// Record (the executed book): one book walk over signals dated 2008-01-01 .. 2026-12-31 starting from an empty book; a signal on date
//   d uses pick(year(d))'s base exits and cap; positions opened under earlier years' picks keep their exits and count toward the
//   current cap. ONE's and F-04L's records = their own uncapped trades opened 2008..2026 (as r7). Fixed variants' whole-record
//   metrics = their full-history walk's trades opened 2008+ (information and the whole-record robustness).
// Whole-record robustness (gate item 7): every capped slot used by any year's pick: itself and each neighbour have a sized CAGR
//   (trades opened 2008+, sim from 2008) > the uncapped base's on the same window.
// Controls (gate item 6):
//   Equal-count removal: r7 equalCount (k = ceil(5% x max(PICK, ONE trade count)), best k by pnl removed from each). Fails if PICK
//     leads ONE on sized CAGR with all trades and not after; miss margin = ONE - PICK after removal.
//   Random entry: for every (stock, year) of the PICK record with n trades, n bars drawn without replacement (seeded 7001..7020)
//     from that stock-year's bars passing the entry-bar filters (r7 barOk; extras liquidAt). The record walk (same per-year exits
//     and caps, ADV20 ties) is run on these entries. Seed means: trades, net, sized CAGR / DD, net per trade (mean of net / n).
//     Passes if PICK sized CAGR >= control mean + 1 pt AND PICK net per trade > control mean net per trade. Item 6 = both controls.
// Gate (record, real fills, 2008-2026):
//   1 exit-order streak <= 16.
//   2 total loss smaller than ONE's AND loss per trade (total loss / trades) not worse than F-04L's AND sized DD >= ONE's.
//   3 sized CAGR >= ONE's + 1 AND net per trade >= F-04L's AND net w/o top 5% of winners >= ONE's.
//   4 median win >= |median loss|.
//   5 >= 15 of 19 years with the year's sized DD >= ONE's year DD - 3.
//   6 controls (above).   7 whole-record robustness.
//   PASS = 1-7. PROMISING = 2, 3, 4, 7 hold, streak <= 17, and at most one of 5 / 6 missed, by a small margin: 5 with >= 13 years;
//   6 with the random control's CAGR shortfall <= 1 pt (PICK >= control mean) and its per-trade part met, and the equal-count
//   control met or flipped by <= 1 pt (margin). Read literally, a streak of 17 with 5 and 6 met, or with one small miss, is
//   PROMISING (the protocol's "streak <= 17; and 5 or 6 misses by <= ..."). Else FAIL.
// Clusters (report): signal dates in the named month and the next: 2018-04 (2018-04-01..05-31), 2019-08 (2019-08-01..09-30),
//   2024-04 (2024-04-01..05-31), 2026-08 (2026-08-01..09-30). Entries taken by the record and capped-out signals skipped by it,
//   with what each skipped signal's trade would have made (its simulated trade at the time of the skip); F-04L shown alongside.
// Open positions (report): on every EGX100 breadth date from 2008-01-01 to the last record exit, a trade is held if its signal date
//   < date <= its exit date; average and peak.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from './egx100-common.mjs';
import { spansJump } from './standard-report.mjs';
import { loadEgx100 } from './win-loss-search.mjs';
import { slipFor, rng } from './one-validate.mjs';
import { liquidAt } from './loss-before-target.mjs';
import { splitExtra, CUT } from './research-split.mjs';
import { loadList } from './rd-breakout.mjs';
import { eqSim } from './rd-audit.mjs';
import { mz } from './r4-exit-intel.mjs';
import { buildMarket, streakAt } from './r5-hybrid.mjs';
import { ctx6, run6, ONE_M, F04_M, yearly, trainRows, parity, YEARS, WF_FROM, TRAIN_FROM } from './r6-f04.mjs';
import { DEF, knobs as knobs7, exitR7, candidates, barOk, runBook, stocksOf, equalCount } from './r7-f04.mjs';

const COMM = 0.30;
export const CAP = 30;
export const STREAK_LIMIT = 16;
export const REC_TO = '2026-12-31';

// ---- variants -------------------------------------------------------------------------------------------------------------------
export const BASES = { L: Object.freeze({ ...DEF }), B: Object.freeze({ ...knobs7('P05') }) };
export const BASE_ID = { L: 'F04L', B: 'F04B30' };
const CAPS = {
  U3: { u: 3 }, U5: { u: 5 }, U8: { u: 8 }, 'N2/5': { n: 2, w: 5 }, 'N4/10': { n: 4, w: 10 }, T6: { t: 6 }, T8: { t: 8 },
  U5T8: { u: 5, t: 8 }, U3T8: { u: 3, t: 8 },
  U2: { u: 2 }, U4: { u: 4 }, U6: { u: 6 }, T7: { t: 7 }, T10: { t: 10 },
};
export const SLOT_CAPS = ['U3', 'U5', 'U8', 'N2/5', 'N4/10', 'T6', 'T8', 'U5T8', 'U3T8'];
export const NB_CAPS = ['U2', 'U4', 'U6', 'T7', 'T10'];
export const NEIGH = { U3: ['U2', 'U4'], U5: ['U4', 'U6'], U8: ['U6'], T6: ['T7'], T8: ['T7', 'T10'], 'N2/5': ['N4/10'], 'N4/10': ['N2/5'], U5T8: ['U3T8'], U3T8: ['U5T8'] };
export const SLOTS = ['L', 'B'].flatMap((b) => SLOT_CAPS.map((c) => `${b}.${c}`));
export const NBS = ['L', 'B'].flatMap((b) => NB_CAPS.map((c) => `${b}.${c}`));
export const VARIANTS = [...SLOTS, ...NBS];
if (VARIANTS.length > CAP) throw new Error('variant cap exceeded');
// concrete id: 'F04L' | 'F04B30' | '<base>.<cap>'
export function spec(id) {
  if (id === 'F04L') return { base: 'L', kn: BASES.L, cap: null };
  if (id === 'F04B30') return { base: 'B', kn: BASES.B, cap: null };
  const [b, c] = id.split('.');
  if (!BASES[b] || !CAPS[c]) throw new Error('unknown variant ' + id);
  return { base: b, kn: BASES[b], cap: Object.freeze({ ...CAPS[c] }) };
}
export const baseOf = (id) => BASE_ID[spec(id).base];
export const neighbours = (id) => { const [b, c] = id.split('.'); return (NEIGH[c] || []).map((x) => `${b}.${x}`); };
export function describe(id) {
  if (id === 'ONE') return 'One Position';
  const s = spec(id), b = s.base === 'L' ? 'F-04L (breadth exit <35%)' : 'F-04B30 (breadth exit <30%)';
  if (!s.cap) return b;
  const c = s.cap, p = [];
  if (c.u != null) p.push(`≤${c.u - 1} unarmed open before a new entry (U${c.u})`);
  if (c.t != null) p.push(`≤${c.t - 1} open before a new entry (T${c.t})`);
  if (c.n != null) p.push(`≤${c.n} entries per ${c.w} bars`);
  return `${b}; ${p.join('; ')}`;
}

// ---- book walk ------------------------------------------------------------------------------------------------------------------
export const bsearch = (sorted, d) => { let lo = 0, hi = sorted.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (sorted[m] <= d) { r = m; lo = m + 1; } else hi = m - 1; } return r; };
export function adv20(st, i) {
  if (!st._adv) st._adv = new Map();
  if (st._adv.has(i)) return st._adv.get(i);
  const p = st.p, vol = (k) => p.bars[k].volume ?? 0; let s = 0, c = 0;
  for (let k = Math.max(0, i - 19); k <= i; k++) { s += p.C[k] * vol(k); c++; }
  const v = c ? s / c : 0; st._adv.set(i, v); return v;
}
// capacity check against the open book at d (open: [{ close, arm }], ent: signal breadth indices of taken entries)
export function allowed(cap, open, d, ent, idx) {
  if (!cap) return { ok: true };
  if (cap.t != null && open.length >= cap.t) return { ok: false, why: 'T' };
  if (cap.u != null) { let u = 0; for (const x of open) if (x.arm == null || x.arm > d) u++; if (u >= cap.u) return { ok: false, why: 'U' }; }
  if (cap.n != null) { let c = 0; for (let k = ent.length - 1; k >= 0 && ent[k] > idx - cap.w; k--) c++; if (c >= cap.n) return { ok: false, why: 'N' }; }
  return { ok: true };
}
// stocks: [{ sym, p, ict, d, tr, mintick, valid(row), bars?, liq? }]; ruleAt(date) -> { kn, cap }; Mk.BR.dates = breadth calendar.
// opts: { from, to, cand(st) -> [[i, src]], tie: null (ADV20) | rand fn, keepSkips }
export function bookWalk(stocks, ruleAt, Mk, opts = {}) {
  const { from = '0000', to = '9999', cand = null, tie = null } = opts;
  const ev = [];
  stocks.forEach((st, k) => {
    const list = cand ? cand(st) : candidates(st.p, st.ict, st.d, st.tr, DEF);
    for (const [i, src] of list) { const date = st.p.bars[i].date; if (date >= from && date <= to) ev.push({ k, i, src, date, sym: st.sym }); }
  });
  ev.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.sym < b.sym ? -1 : a.sym > b.sym ? 1 : 0));
  const busy = new Int32Array(stocks.length).fill(-1), rows = [], skips = [], dates = Mk.BR.dates;
  const stats = { signals: ev.length, capped: 0, tieDays: 0, byWhy: { U: 0, T: 0, N: 0 } };
  let open = [], ent = [];
  for (let a = 0; a < ev.length;) {
    let b = a; while (b < ev.length && ev[b].date === ev[a].date) b++;
    const d = ev[a].date, rule = ruleAt(d), idx = bsearch(dates, d);
    open = open.filter((x) => x.close > d);
    const day = [];
    for (let q = a; q < b; q++) {
      const e = ev[q], st = stocks[e.k];
      if (e.i <= busy[e.k]) continue;
      const p = st.p, kn = rule.kn, aT = p.atr[e.i], entP = p.O[e.i + 1], tick = st.mintick ?? 0.01;
      const buf = (x) => x + Math.max(tick, 0.001 * x), x = exitR7(p, st.d, st.tr, e.i, entP, aT, kn, buf);
      if (!x) continue;
      const slip = slipFor(st.sym) / 100, sd = kn.stop * aT;
      const pnl = 100 * ((x.price * (1 - slip)) / (entP * (1 + slip)) - 1) - COMM, stopPct = 100 * sd / entP;
      const r = { sym: st.sym, open: d, close: p.bars[x.j].date, t: p.bars[e.i].time, pnl, R: pnl / stopPct, stopPct, bars: x.j - e.i, src: e.src,
        reason: x.reason, targetHit: x.tBar !== undefined, openIdx: e.i, closeIdx: x.j, br: st.tr.br[e.i],
        arm: x.tBar !== undefined && x.tBar >= 0 ? p.bars[x.tBar].date : null, base: kn.brExit };
      if (!st.valid(r)) { busy[e.k] = x.j; continue; }
      day.push({ r, k: e.k, j: x.j, adv: adv20(st, e.i), rk: tie ? tie() : 0 });
    }
    if (!day.length) { a = b; continue; }
    if (tie) day.sort((u, v) => u.rk - v.rk || (u.r.sym < v.r.sym ? -1 : 1));
    else day.sort((u, v) => v.adv - u.adv || (u.r.sym < v.r.sym ? -1 : u.r.sym > v.r.sym ? 1 : 0));
    let cappedToday = 0;
    for (const c of day) {
      const al = allowed(rule.cap, open, d, ent, idx);
      if (!al.ok) { stats.capped++; stats.byWhy[al.why]++; cappedToday++; skips.push({ ...c.r, why: al.why }); continue; }
      busy[c.k] = c.j; rows.push(c.r); open.push({ close: c.r.close, arm: c.r.arm }); ent.push(idx);
    }
    if (cappedToday) stats.tieDays++;
    a = b;
  }
  return { rows, skips, stats };
}
export const fixedRule = (id) => { const s = spec(id); const r = { kn: s.kn, cap: s.cap }; return () => r; };
// record rule: picks [{ Y, pick }] -> rule by the signal date's year
export function recordRule(picks) {
  const m = new Map(picks.map((p) => [String(p.Y), { kn: spec(p.pick).kn, cap: spec(p.pick).cap }]));
  return (d) => { const r = m.get(d.slice(0, 4)); if (!r) throw new Error('no pick for ' + d); return r; };
}
export const walkRecord = (stocks, picks, Mk, opts = {}) => bookWalk(stocks, recordRule(picks), Mk, { from: WF_FROM, to: REC_TO, ...opts });

// ---- metrics ----------------------------------------------------------------------------------------------------------------------
const byExit = (rows) => [...rows].sort((a, b) => (a.close < b.close ? -1 : a.close > b.close ? 1 : a.sym < b.sym ? -1 : a.sym > b.sym ? 1 : 0));
export function streakExit(rows) {
  let best = { n: 0, from: null, to: null, closeFrom: null, closeTo: null }, cur = [];
  for (const r of byExit(rows)) {
    if (r.pnl <= 0) { cur.push(r); if (cur.length > best.n) { const o = cur.map((x) => x.open).sort(); best = { n: cur.length, from: o[0], to: o[o.length - 1], closeFrom: cur[0].close, closeTo: r.close }; } }
    else cur = [];
  }
  return best;
}
export function openPositions(rows, dates, from = WF_FROM) {
  if (!rows.length) return { avg: 0, peak: 0 };
  const last = rows.reduce((m, r) => (r.close > m ? r.close : m), from), i0 = bsearch(dates, from) + (dates[bsearch(dates, from)] === from ? 0 : 1), i1 = bsearch(dates, last);
  const diff = new Float64Array(dates.length + 1);
  for (const r of rows) { const s = bsearch(dates, r.open) + 1, e = bsearch(dates, r.close); if (e >= s) { diff[s]++; diff[e + 1]--; } }
  let cur = 0, sum = 0, cnt = 0, peak = 0;
  for (let k = 0; k <= i1; k++) { cur += diff[k]; if (k >= i0) { sum += cur; cnt++; if (cur > peak) peak = cur; } }
  return { avg: cnt ? sum / cnt : 0, peak };
}
export function metrics(rows, from, dates = null) {
  const m = mz(rows, from), sx = streakExit(rows), se = streakAt(rows);
  return { ...m, streakX: sx.n, sxFrom: sx.from, sxTo: sx.to, streakE: se.n, seFrom: se.from, seTo: se.to,
    lossPT: m.n ? m.loss / m.n : 0, netPT: m.n ? m.net / m.n : 0, op: dates ? openPositions(rows, dates, from) : null };
}
export const simOf = (rows, from) => (rows.length ? eqSim(rows, { risk: 0.01, maxPos: 10, noLev: true, from }) : { cagr: 0, dd: 0, final: 1 });
const netOf = (rows) => rows.reduce((s, r) => s + r.pnl, 0);

// ---- selection, robustness, controls, gate ----------------------------------------------------------------------------------------
// rowsOf(id) -> full-history rows of a concrete id ('ONE', 'F04L', 'F04B30', variants)
export function selectYear8(Y, rowsOf, slots = SLOTS) {
  const cache = new Map();
  const score = (id) => {
    if (!cache.has(id)) { const tr = trainRows(rowsOf(id), Y), s = simOf(tr, TRAIN_FROM); cache.set(id, { id, n: tr.length, cagr: s.cagr, dd: s.dd, streak: streakExit(tr).n }); }
    return cache.get(id);
  };
  const one = score('ONE');
  const scores = slots.map((id) => {
    const s = score(id), b = score(baseOf(id)), nb = neighbours(id).map((x) => ({ id: x, cagr: score(x).cagr, ok: score(x).cagr > b.cagr }));
    const robust = s.cagr > b.cagr && nb.every((x) => x.ok);
    return { slot: id, ...s, baseCagr: b.cagr, nb, robust, qualifies: s.dd >= one.dd && s.streak <= one.streak && robust };
  });
  const top = scores.filter((s) => s.qualifies).reduce((bst, s) => (!bst || s.cagr > bst.cagr ? s : bst), null);
  return { Y, one, bases: { F04L: score('F04L'), F04B30: score('F04B30') }, scores, pick: top ? top.slot : 'F04L', fallback: !top };
}
// whole[id] = { cagr } on the record window for every concrete id
export function robustWhole(id, whole) {
  if (id === 'F04L' || id === 'F04B30') return { robust: true, self: true, nb: [] };
  const b = whole[baseOf(id)].cagr, nb = neighbours(id).map((x) => ({ id: x, cagr: whole[x].cagr, ok: whole[x].cagr > b }));
  const self = whole[id].cagr > b;
  return { robust: self && nb.every((x) => x.ok), self, cagr: whole[id].cagr, baseCagr: b, nb };
}
export function randomBars8(stocks, rec, seed) {
  const r = rng(seed), need = new Map(), bySym = new Map(stocks.map((s, k) => [s.sym, k]));
  for (const t of rec) { const key = t.sym + '|' + t.open.slice(0, 4); need.set(key, (need.get(key) || 0) + 1); }
  const out = new Map();
  for (const [key, n] of [...need.entries()].sort()) {
    const [sym, ys] = key.split('|'), k = bySym.get(sym), st = stocks[k], p = st.p, el = [];
    for (let i = 260; i < p.C.length - 2; i++) if (p.bars[i].date.startsWith(ys) && barOk(p, i) && (!st.liq || liquidAt(st.bars, i))) el.push(i);
    for (let m = 0; m < n && el.length; m++) { const j = Math.floor(r() * el.length); if (!out.has(k)) out.set(k, []); out.get(k).push([el[j], 'RND']); el.splice(j, 1); }
  }
  for (const v of out.values()) v.sort((a, b) => a[0] - b[0]);
  return out;
}
export function randomControl8(stocks, Mk, rec, picks, seeds = 20) {
  const res = [], idx = new Map(stocks.map((s, k) => [s, k]));
  for (let s = 1; s <= seeds; s++) {
    const RB = randomBars8(stocks, rec, 7000 + s), rr = walkRecord(stocks, picks, Mk, { cand: (st) => RB.get(idx.get(st)) || [] }).rows, sm = simOf(rr, WF_FROM);
    res.push({ seed: 7000 + s, n: rr.length, net: netOf(rr), netPT: rr.length ? netOf(rr) / rr.length : 0, cagr: sm.cagr, dd: sm.dd, wr: rr.length ? 100 * rr.filter((r) => r.pnl > 0).length / rr.length : 0, streak: streakExit(rr).n });
  }
  const mean = (k) => res.reduce((a, x) => a + x[k], 0) / res.length;
  return { seeds: res, n: mean('n'), net: mean('net'), netPT: mean('netPT'), cagr: mean('cagr'), dd: mean('dd'), wr: mean('wr'), streak: mean('streak') };
}
export function tieCheck(stocks, Mk, picks, seeds = 20) {
  const res = [];
  for (let s = 1; s <= seeds; s++) { const rr = walkRecord(stocks, picks, Mk, { tie: rng(8000 + s) }).rows, sm = simOf(rr, WF_FROM), m = mz(rr, WF_FROM);
    res.push({ seed: 8000 + s, n: rr.length, net: m.net, loss: m.loss, top5: m.top5, cagr: sm.cagr, dd: sm.dd, streak: streakExit(rr).n }); }
  const mean = (k) => res.reduce((a, x) => a + x[k], 0) / res.length;
  return { seeds: res, n: mean('n'), net: mean('net'), loss: mean('loss'), top5: mean('top5'), cagr: mean('cagr'), dd: mean('dd'), streak: mean('streak'),
    streakMax: Math.max(...res.map((x) => x.streak)), cagrMin: Math.min(...res.map((x) => x.cagr)), cagrMax: Math.max(...res.map((x) => x.cagr)) };
}
export function gate8(one, f4, v, yb, yv, eq, rnd, robustOk) {
  const yearsOk = YEARS.filter((Y) => yv[Y].dd >= yb[Y].dd - 3).length;
  const rndOk = v.sim.cagr >= rnd.cagr + 1 && v.netPT > rnd.netPT;
  const g = {
    g1: v.streakX <= STREAK_LIMIT,
    g2: v.loss > one.loss && v.lossPT >= f4.lossPT && v.sim.dd >= one.sim.dd,
    g3: v.sim.cagr >= one.sim.cagr + 1 && v.netPT >= f4.netPT && v.top5 >= one.top5,
    g4: v.medWin >= Math.abs(v.medLoss),
    g5: yearsOk >= 15,
    g6: eq.ok && rndOk,
    g7: !!robustOk,
    yearsOk, rndOk,
  };
  const s5 = yearsOk >= 13;
  const s6 = v.sim.cagr >= rnd.cagr && v.netPT > rnd.netPT && (eq.ok || eq.margin <= 1);
  const misses = [g.g5 ? null : s5 ? 'small' : 'big', g.g6 ? null : s6 ? 'small' : 'big'].filter(Boolean);
  const core = g.g2 && g.g3 && g.g4 && g.g7;
  g.verdict = core && g.g1 && !misses.length ? 'PASS'
    : core && v.streakX <= STREAK_LIMIT + 1 && (misses.length === 0 || (misses.length === 1 && misses[0] === 'small')) ? 'PROMISING' : 'FAIL';
  return g;
}
export const RULES8 = { g1: '1 streak ≤ 16', g2: '2 loss < ONE, loss/trade ≥ F-04L, DD ≥ ONE', g3: '3 CAGR ≥ ONE+1, net/trade ≥ F-04L, w/o top 5% ≥ ONE', g4: '4 med win ≥ |med loss|',
  g5: '5 ≥ 15/19 yrs DD ≤ ONE+3', g6: '6 controls', g7: '7 robust (whole)' };

// ---- formatting -------------------------------------------------------------------------------------------------------------------
const fi = (x) => Math.round(x).toLocaleString('en-US');
const sg = (x, d = 0) => (x >= 0 ? '+' : '−') + (d ? Math.abs(x).toFixed(d) : fi(Math.abs(x)));
const yn = (x) => (x ? '✅' : '❌');
// mark vs the reference row: dir +1 higher better, -1 lower better, 0 none
const mk = (v, b, dir) => (!dir || b == null || v === b ? '' : (dir > 0 ? v > b : v < b) ? ' 🟢' : ' 🔴');
const COLS = {
  a: [['Trades', (m) => fi(m.n), (m) => m.n, 0], ['W / L', (m) => `${fi(m.wins)} / ${fi(m.lost)}`, null, 0], ['WR', (m) => m.wr.toFixed(1) + '%', (m) => +m.wr.toFixed(1), 1],
    ['Med win', (m) => sg(m.medWin, 2) + '%', (m) => +m.medWin.toFixed(2), 1], ['Med loss', (m) => sg(m.medLoss, 2) + '%', (m) => +m.medLoss.toFixed(2), 1],
    ['Payoff', (m) => m.payoff.toFixed(2), (m) => +m.payoff.toFixed(2), 1], ['Avg win', (m) => sg(m.avgWin, 2) + '%', (m) => +m.avgWin.toFixed(2), 1],
    ['Avg loss', (m) => sg(m.avgLoss, 2) + '%', (m) => +m.avgLoss.toFixed(2), 1], ['0–2% wins', (m) => m.share02.toFixed(1) + '%', (m) => +m.share02.toFixed(1), -1]],
  b: [['Total win', (m) => sg(m.win) + '%', (m) => Math.round(m.win), 1], ['Total loss', (m) => sg(m.loss) + '%', (m) => Math.round(m.loss), 1],
    ['Loss/trade', (m) => sg(m.lossPT, 2) + '%', (m) => +m.lossPT.toFixed(2), 1], ['Net', (m) => sg(m.net) + '%', (m) => Math.round(m.net), 1],
    ['Net/trade', (m) => sg(m.netPT, 2) + '%', (m) => +m.netPT.toFixed(2), 1], ['Net w/o top 5%', (m) => sg(m.top5) + '%', (m) => Math.round(m.top5), 1],
    ['PF', (m) => m.pf.toFixed(2), (m) => +m.pf.toFixed(2), 1]],
  c: [['Streak (exit order; entries)', (m) => `${m.streakX} (${m.sxFrom ?? '—'} → ${m.sxTo ?? '—'})`, (m) => m.streakX, -1], ['Streak (entry order)', (m) => String(m.streakE), (m) => m.streakE, -1],
    ['Summed DD', (m) => sg(m.dd) + '%', (m) => Math.round(m.dd), 1], ['Sized CAGR', (m) => m.sim.cagr.toFixed(1) + '%', (m) => +m.sim.cagr.toFixed(1), 1],
    ['Sized DD', (m) => m.sim.dd.toFixed(1) + '%', (m) => +m.sim.dd.toFixed(1), 1], ['Avg open', (m) => (m.op ? m.op.avg.toFixed(1) : '—'), null, 0], ['Peak open', (m) => (m.op ? String(m.op.peak) : '—'), null, 0]],
};
// list: [[label, m]], the first row is the reference (bold, unmarked)
export function tables(o, list, ref = 0) {
  const b = list[ref][1];
  for (const [key, title] of [['a', '(a) Trade quality'], ['b', '(b) Money'], ['c', '(c) Streak, drawdown, sizing, positions']]) {
    const C = COLS[key];
    o(title, '', `| Model | ${C.map((c) => c[0]).join(' | ')} |`, '|---|' + '---|'.repeat(C.length));
    list.forEach(([lab, m], k) => o(`| ${k === ref ? `**${lab}**` : lab} | ${C.map(([, f, val, dir]) => (k === ref ? `**${f(m)}**` : f(m) + (val ? mk(val(m), val(b), dir) : ''))).join(' | ')} |`));
    o('');
  }
}
const slim = (m) => ({ n: m.n, wins: m.wins, lost: m.lost, wr: m.wr, medWin: m.medWin, medLoss: m.medLoss, payoff: m.payoff, avgWin: m.avgWin, avgLoss: m.avgLoss, share02: m.share02,
  win: m.win, loss: m.loss, lossPT: m.lossPT, net: m.net, netPT: m.netPT, top5: m.top5, pf: m.pf, avgR: m.avgR, streakX: m.streakX, sxFrom: m.sxFrom, sxTo: m.sxTo, streakE: m.streakE,
  dd: m.dd, cagr: m.sim.cagr, sdd: m.sim.dd, opAvg: m.op?.avg, opPeak: m.op?.peak });

// ---- universe and rows --------------------------------------------------------------------------------------------------------------
function load(args) {
  const dataDir = path.resolve(args.data || 'data/egx-div'), extraDir = path.resolve(args.extra || path.join(path.dirname(dataDir), 'egx-div-extra'));
  const U = loadEgx100(dataDir), Mk = buildMarket(U), X = ctx6(U, Mk);
  const E = loadList(splitExtra(extraDir).open, extraDir, dataDir), XE = ctx6(E, Mk);
  const both = U.symbols.filter((s) => E.symbols.includes(s)); if (both.length) throw new Error('EGX100 and extras overlap: ' + both);
  const L = { U, X, E, XE, Mk, dataDir, extraDir };
  L.stocks = stocksOf(L);
  return L;
}
function rowsFactory(L) {
  const cache = new Map(), stats = new Map();
  const rowsOf = (id) => {
    if (!cache.has(id)) {
      if (id === 'ONE') cache.set(id, [...run6(L.U, L.X, ONE_M, 'r6'), ...run6(L.E, L.XE, ONE_M, 'r6', true)]);
      else { const b = bookWalk(L.stocks, fixedRule(id), L.Mk); cache.set(id, b.rows); stats.set(id, b.stats); }
    }
    return cache.get(id);
  };
  return { rowsOf, stats };
}
const rec08 = (rows) => rows.filter((r) => r.open >= WF_FROM && r.open <= REC_TO);
function checkParity(L, rowsOf, o) {
  const r6 = [...run6(L.U, L.X, F04_M, 'r6'), ...run6(L.E, L.XE, F04_M, 'r6', true)], r7L = runBook(L.stocks, DEF, L.Mk).rows, r7B = runBook(L.stocks, BASES.B, L.Mk).rows;
  const d6 = parity(r6, rowsOf('F04L')), dL = parity(r7L, rowsOf('F04L')), dB = parity(r7B, rowsOf('F04B30'));
  o(`- Parity, every cap off: book walk F04L ${fi(rowsOf('F04L').length)} trades vs round-6 run6(F-04L) ${fi(r6.length)} (${d6} differ) and round-7 runBook(DEF) ${fi(r7L.length)} (${dL} differ); book walk F04B30 ${fi(rowsOf('F04B30').length)} vs round-7 runBook(P05) ${fi(r7B.length)} (${dB} differ): **${d6 + dL + dB ? 'DIFFERENT' : 'identical'}**.`);
  if (d6 + dL + dB) throw new Error('parity failed');
  const one = metrics(rec08(rowsOf('ONE')), WF_FROM), f4 = metrics(rec08(rowsOf('F04L')), WF_FROM), b30 = metrics(rec08(rowsOf('F04B30')), WF_FROM);
  o('- Round-7 published (2008–2026, real fills): ONE 4,263 trades, net +21,522%, total loss −22,814%, entry-order streak 16, sized 14.7% / −31.1%; F-04L 3,560, net +30,900%, total loss −21,390%, streak 19, sized 15.8% / −31.3%; P05 (= F-04B30) net +32,103%, total loss −20,638%, streak 17, sized 16.4% / −24.5% (skeptic table).',
    `- Here: ONE ${fi(one.n)} trades, net ${sg(one.net)}%, total loss ${sg(one.loss)}%, entry-order streak ${one.streakE}, sized ${one.sim.cagr.toFixed(1)}% / ${one.sim.dd.toFixed(1)}%; F-04L ${fi(f4.n)}, net ${sg(f4.net)}%, total loss ${sg(f4.loss)}%, streak ${f4.streakE}, sized ${f4.sim.cagr.toFixed(1)}% / ${f4.sim.dd.toFixed(1)}%; F-04B30 ${fi(b30.n)}, net ${sg(b30.net)}%, total loss ${sg(b30.loss)}%, streak ${b30.streakE}, sized ${b30.sim.cagr.toFixed(1)}% / ${b30.sim.dd.toFixed(1)}%.`,
    `- Exit-order streak (the round-8 gate measure): ONE ${one.streakX} (entries ${one.sxFrom} → ${one.sxTo}); F-04L ${f4.streakX}; F-04B30 ${b30.streakX}.`, '');
  return { d6, dL, dB, one: slim(one), f4: slim(f4), b30: slim(b30) };
}

// ---- steps ----------------------------------------------------------------------------------------------------------------------------
function stepLog(L, o) {
  const { rowsOf, stats } = rowsFactory(L), J = { variants: {} }, dates = L.Mk.BR.dates;
  o('## 1. Parity and baseline reproduction', '');
  J.parity = checkParity(L, rowsOf, o);
  const M = (id) => metrics(rec08(rowsOf(id)), WF_FROM, dates);
  const list = [['ONE', M('ONE')], ['F-04L', M('F04L')], ['F-04B30', M('F04B30')]];
  for (const id of VARIANTS) list.push([id + (NBS.includes(id) ? ' (nb)' : ''), M(id)]);
  o('## 2. Whole-record log of every variant (2008–2026, EGX100 + 96 OPEN extras, real fills; hindsight, information — the walk-forward never reads this)', '',
    '🟢/🔴 = better / worse than ONE (first row). (nb) = robustness neighbour, never selectable. Variant ids: <base>.<cap>, base L = F-04L, B = F-04B30.', '');
  tables(o, list);
  o('Variant definitions: ' + VARIANTS.map((id) => `${id} = ${describe(id)}`).join('; ') + '.', '');
  o('Cap activity (full-history walk, signals skipped by the cap: U / T / N; days with a skip): ' + VARIANTS.map((id) => { const s = stats.get(id); return `${id} ${fi(s.capped)} (${s.byWhy.U}/${s.byWhy.T}/${s.byWhy.N}; ${s.tieDays} d)`; }).join('; ') + '.', '');
  o('## 3. Per-variant per-year sized return / DD (trades opened that year; each year starts at 1.0)', '', '| Model | ' + YEARS.join(' | ') + ' |', '|---|' + '---|'.repeat(YEARS.length));
  for (const id of ['ONE', 'F04L', 'F04B30', ...VARIANTS]) { const y = yearly(rec08(rowsOf(id))); J.variants[id] = { describe: describe(id), years: y }; o(`| ${id} | ` + YEARS.map((Y) => `${sg(y[Y].ret, 0)} / ${y[Y].dd.toFixed(0)}`).join(' | ') + ' |'); }
  o('');
  J.whole = Object.fromEntries(list.map(([k, m]) => [k, slim(m)]));
  J.capStats = Object.fromEntries(VARIANTS.map((id) => [id, stats.get(id)]));
  return J;
}

const CLUSTERS = [['2018-04', '2018-04-01', '2018-05-31'], ['2019-08', '2019-08-01', '2019-09-30'], ['2024-04', '2024-04-01', '2024-05-31'], ['2026-08', '2026-08-01', '2026-09-30']];
function stepWf(L, o) {
  const { rowsOf } = rowsFactory(L), J = {}, extSet = new Set(L.E.symbols), dates = L.Mk.BR.dates;
  o('## 1. Parity and baseline reproduction', '');
  J.parity = checkParity(L, rowsOf, o);
  const oneR = rec08(rowsOf('ONE')), f4R = rec08(rowsOf('F04L')), b30R = rec08(rowsOf('F04B30'));
  const one = metrics(oneR, WF_FROM, dates), f4 = metrics(f4R, WF_FROM, dates), b30 = metrics(b30R, WF_FROM, dates);
  // walk-forward with in-window robustness
  const picks = YEARS.map((Y) => selectYear8(Y, rowsOf));
  const W = walkRecord(L.stocks, picks, L.Mk), rec = W.rows, mv = metrics(rec, WF_FROM, dates);
  o('## 2. Walk-forward picks (each from trades CLOSED before the test year; in-window robustness; real fills; combined book)', '',
    '| Test year | ONE train streak / DD | F-04L / F-04B30 train CAGR | Pick | Pick train CAGR / DD / streak | Neighbours (train CAGR) | Qualifying / robust slots |', '|---|---|---|---|---|---|---|');
  for (const pk of picks) {
    const ps = pk.scores.find((s) => s.slot === pk.pick);
    o(`| ${pk.Y} | ${pk.one.streak} / ${pk.one.dd.toFixed(1)}% | ${pk.bases.F04L.cagr.toFixed(1)}% / ${pk.bases.F04B30.cagr.toFixed(1)}% | ${pk.fallback ? 'none qualifies → F04L' : pk.pick} | ${ps ? `${ps.cagr.toFixed(1)}% / ${ps.dd.toFixed(1)}% / ${ps.streak}` : '—'} | ${ps ? ps.nb.map((x) => `${x.id} ${x.cagr.toFixed(1)}%`).join(', ') : '—'} | ${pk.scores.filter((s) => s.qualifies).length} / ${pk.scores.filter((s) => s.robust).length} of ${pk.scores.length} |`);
  }
  o('', 'Why slots failed to qualify, per year (counts of the 18 slots; a slot can fail several): ' + picks.map((pk) => `${pk.Y}: DD ${pk.scores.filter((s) => !(s.dd >= pk.one.dd)).length}, streak ${pk.scores.filter((s) => !(s.streak <= pk.one.streak)).length}, robust ${pk.scores.filter((s) => !s.robust).length}`).join('; ') + '.', '');
  // whole-record robustness of the used slots
  const whole = {}; for (const id of ['F04L', 'F04B30', ...VARIANTS]) whole[id] = { cagr: simOf(rec08(rowsOf(id)), WF_FROM).cagr };
  const used = [...new Set(picks.map((p) => p.pick))].filter((id) => id.includes('.')), rob = Object.fromEntries(used.map((id) => [id, robustWhole(id, whole)]));
  const robustOk = used.every((id) => rob[id].robust);
  // controls
  const yb = yearly(oneR), yv = yearly(rec), yf = yearly(f4R), y30 = yearly(b30R);
  const eq = equalCount(rec, oneR), rnd = randomControl8(L.stocks, L.Mk, rec, picks, 20), tie = tieCheck(L.stocks, L.Mk, picks, 20);
  const g = gate8(one, f4, mv, yb, yv, eq, rnd, robustOk);
  o('## 3. Per-year table (sized: 1% risk, 10 slots, 1×; each year starts at 1.0; trades opened that year)', '',
    '| Year | Pick | ONE ret / DD | PICK ret / DD | F-04L ret / DD | F-04B30 ret / DD | PICK DD ≤ ONE + 3? | PICK trades / net | Skipped by cap |', '|---|---|---|---|---|---|---|---|---|');
  for (const Y of YEARS) o(`| ${Y} | ${picks.find((p) => p.Y === Y).pick} | ${sg(yb[Y].ret, 1)}% / ${yb[Y].dd.toFixed(1)}% | ${sg(yv[Y].ret, 1)}% / ${yv[Y].dd.toFixed(1)}% | ${sg(yf[Y].ret, 1)}% / ${yf[Y].dd.toFixed(1)}% | ${sg(y30[Y].ret, 1)}% / ${y30[Y].dd.toFixed(1)}% | ${yn(yv[Y].dd >= yb[Y].dd - 3)} | ${yv[Y].n} / ${sg(yv[Y].net)}% | ${W.skips.filter((s) => s.open.startsWith(String(Y))).length} |`);
  // best fixed variant (information): whole window, selection rule on the whole window, then sized CAGR
  const cand = SLOTS.map((id) => ({ id, m: metrics(rec08(rowsOf(id)), WF_FROM, dates), rb: robustWhole(id, whole) }));
  const qf = (x) => x.m.sim.dd >= one.sim.dd && x.m.streakX <= one.streakX && x.rb.robust, qpool = cand.filter(qf);
  const bestF = (qpool.length ? qpool : cand).reduce((b, x) => (x.m.sim.cagr > b.m.sim.cagr ? x : b));
  const bfR = rec08(rowsOf(bestF.id));
  o('', '## 4. Full metrics', '', `Legend: ONE = One Position; F-04L / F-04B30 = uncapped bases; PICK = the round-8 walk-forward record (executed book); FIX = best fixed variant on the whole window, ${bestF.id} (${describe(bestF.id)}; ${qpool.length ? 'highest sized CAGR among slots meeting the selection rule on the whole window' : 'no slot meets the selection rule on the whole window: highest sized CAGR'}; hindsight, information only). 🟢/🔴 vs ONE.`, '');
  const setsDef = [['A. Whole record, 2008–2026 (the gate set)', () => true, WF_FROM], ['B. Opened 2020 or later', (r) => r.open >= CUT, CUT], ['C. Extra stocks only (96 OPEN, liquid)', (r) => extSet.has(r.sym), WF_FROM], ['D. EGX100 only', (r) => !extSet.has(r.sym), WF_FROM]];
  J.sets = {};
  for (const [name, f, from] of setsDef) {
    const list = [['ONE', metrics(oneR.filter(f), from, dates)], ['F-04L', metrics(f4R.filter(f), from, dates)], ['F-04B30', metrics(b30R.filter(f), from, dates)], ['PICK', metrics(rec.filter(f), from, dates)], ['FIX', metrics(bfR.filter(f), from, dates)]];
    o(`### ${name}`, ''); tables(o, list);
    J.sets[name] = Object.fromEntries(list.map(([k, m]) => [k, slim(m)]));
  }
  o('## 5. Controls and robustness', '',
    `- Equal-count top-trade removal: k = ${eq.k} best trades (by pnl) removed from each. Sized CAGR with all trades: PICK ${eq.pick0.toFixed(2)}% vs ONE ${eq.one0.toFixed(2)}%; after removal: PICK ${eq.pickK.toFixed(2)}% vs ONE ${eq.oneK.toFixed(2)}% (net ${sg(eq.netPickK)}% vs ${sg(eq.netOneK)}%). Lead ${eq.lead0 ? 'PICK' : 'ONE'} → ${eq.lead1 ? 'PICK' : 'ONE'}: **${eq.ok ? 'not flipped' : 'FLIPPED'}** (margin ONE − PICK after removal ${eq.margin.toFixed(2)} pts).`,
    `- Random-entry control (same per-year exits and caps, random bars in the record's stock-years, 20 seeds): mean ${fi(rnd.n)} trades, WR ${rnd.wr.toFixed(1)}%, net ${sg(rnd.net)}%, net/trade ${sg(rnd.netPT, 2)}%, sized ${rnd.cagr.toFixed(2)}% / ${rnd.dd.toFixed(1)}%, exit-order streak ${rnd.streak.toFixed(1)} (seed range CAGR ${Math.min(...rnd.seeds.map((s) => s.cagr)).toFixed(2)}…${Math.max(...rnd.seeds.map((s) => s.cagr)).toFixed(2)}%; ${rnd.seeds.filter((s) => s.cagr < mv.sim.cagr).length}/20 seeds below PICK) vs PICK sized ${mv.sim.cagr.toFixed(2)}%, net/trade ${sg(mv.netPT, 2)}%: needs CAGR ≥ ${(rnd.cagr + 1).toFixed(2)}% and net/trade > ${sg(rnd.netPT, 2)}% → **${g.rndOk ? 'pass' : 'fail'}**.`,
    `- Random tie-break check (record walk with the ADV20 rank replaced by a seeded random order, 20 seeds): mean ${fi(tie.n)} trades, net ${sg(tie.net)}%, total loss ${sg(tie.loss)}%, net w/o top 5% ${sg(tie.top5)}%, sized ${tie.cagr.toFixed(2)}% / ${tie.dd.toFixed(1)}% (CAGR range ${tie.cagrMin.toFixed(2)}…${tie.cagrMax.toFixed(2)}%), exit-order streak mean ${tie.streak.toFixed(1)}, max ${tie.streakMax} vs ADV20 rank: ${fi(mv.n)} trades, net ${sg(mv.net)}%, sized ${mv.sim.cagr.toFixed(2)}% / ${mv.sim.dd.toFixed(1)}%, streak ${mv.streakX}.`,
    '', '| Used slot | Whole-record sized CAGR | Base CAGR | Neighbours (CAGR, beats base?) | Robust |', '|---|---|---|---|---|');
  for (const id of used) { const r = rob[id]; o(`| ${id} | ${r.cagr.toFixed(2)}% | ${r.baseCagr.toFixed(2)}% | ${r.nb.map((x) => `${x.id} ${x.cagr.toFixed(2)}% ${yn(x.ok)}`).join(', ')} | ${yn(r.robust)} |`); }
  if (!used.length) o('| (none: every year fell back to F04L) | | | | |');
  o('', '## 6. Gate (PICK record vs ONE / F-04L records, real fills, 2008–2026)', '', `| ${Object.values(RULES8).join(' | ')} | Years ok | Verdict |`, '|' + '---|'.repeat(9));
  o(`| ${['g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7'].map((k) => yn(g[k])).join(' | ')} | ${g.yearsOk}/19 | **${g.verdict}** |`, '');
  o(`Gate inputs: exit-order streak ${mv.streakX} (limit 16; ONE ${one.streakX}); total loss ${sg(mv.loss)}% vs ONE ${sg(one.loss)}%; loss/trade ${sg(mv.lossPT, 3)}% vs F-04L ${sg(f4.lossPT, 3)}%; sized DD ${mv.sim.dd.toFixed(2)}% vs ONE ${one.sim.dd.toFixed(2)}%; sized CAGR ${mv.sim.cagr.toFixed(2)}% vs ONE + 1 = ${(one.sim.cagr + 1).toFixed(2)}%; net/trade ${sg(mv.netPT, 3)}% vs F-04L ${sg(f4.netPT, 3)}%; net w/o top 5% ${sg(mv.top5)}% vs ONE ${sg(one.top5)}%; median win ${sg(mv.medWin, 2)}% vs median loss ${sg(mv.medLoss, 2)}%; years ok ${g.yearsOk}/19; slots used ${used.join(', ') || 'none'} (${robustOk ? 'all robust on the whole record' : 'NOT all robust on the whole record'}).`, '');
  // clusters
  o('## 7. Clusters (signal dates in the named month and the next)', '', '| Cluster | Pick | F-04L entries: n / losers / sum | PICK taken: n / losers / sum | PICK skipped by cap: n / losers / would-have sum | Longest exit-order losing run inside (F-04L → PICK) |', '|---|---|---|---|---|---|');
  const inW = (r, a, b) => r.open >= a && r.open <= b, sum3 = (a) => `${a.length} / ${a.filter((r) => r.pnl <= 0).length} / ${sg(netOf(a))}%`;
  J.clusters = {};
  for (const [nm, a, b] of CLUSTERS) {
    const F = f4R.filter((r) => inW(r, a, b)), P = rec.filter((r) => inW(r, a, b)), S = W.skips.filter((r) => inW(r, a, b));
    o(`| ${nm} | ${picks.find((p) => p.Y === +a.slice(0, 4)).pick} | ${sum3(F)} | ${sum3(P)} | ${sum3(S)} | ${streakExit(F).n} → ${streakExit(P).n} |`);
    J.clusters[nm] = { f4: F.length, taken: P.length, skipped: S.length, takenNet: netOf(P), skippedNet: netOf(S), skips: S.map((r) => ({ sym: r.sym, open: r.open, close: r.close, pnl: +r.pnl.toFixed(3), why: r.why })) };
  }
  o('');
  for (const [nm, a, b] of CLUSTERS) {
    const S = W.skips.filter((r) => inW(r, a, b)), P = rec.filter((r) => inW(r, a, b));
    o(`### ${nm}: PICK entries taken and skipped`, '', '| Signal date | Stock | Taken? | Exit date | Reason | P&L |', '|---|---|---|---|---|---|');
    for (const r of [...P.map((x) => ({ ...x, tk: 'taken' })), ...S.map((x) => ({ ...x, tk: `skipped (${x.why})` }))].sort((x, y) => (x.open < y.open ? -1 : x.open > y.open ? 1 : x.sym < y.sym ? -1 : 1)))
      o(`| ${r.open} | ${r.sym} | ${r.tk} | ${r.close} | ${r.reason} | ${sg(r.pnl, 2)}% |`);
    o('');
  }
  o(`Record cap activity: ${fi(W.stats.capped)} signals skipped (U ${W.stats.byWhy.U}, T ${W.stats.byWhy.T}, N ${W.stats.byWhy.N}) on ${W.stats.tieDays} days; skipped signals would have made ${sg(netOf(W.skips))}% in total (${W.skips.filter((r) => r.pnl > 0).length} winners / ${W.skips.filter((r) => r.pnl <= 0).length} losers).`, '');
  J.picks = picks.map((p) => ({ Y: p.Y, pick: p.pick, fallback: p.fallback, one: p.one, bases: p.bases,
    scores: p.scores.map((s) => ({ slot: s.slot, n: s.n, cagr: s.cagr, dd: s.dd, streak: s.streak, baseCagr: s.baseCagr, nb: s.nb, robust: s.robust, q: s.qualifies })) }));
  Object.assign(J, { one: slim(one), f04l: slim(f4), f04b30: slim(b30), rec: slim(mv), bestFixed: { id: bestF.id, m: slim(bestF.m) }, yb, yv, yf, y30, eq, rnd, tie, gate: g, used, rob, whole,
    recStats: W.stats, recTrades: rec.map((r) => ({ sym: r.sym, open: r.open, close: r.close, arm: r.arm, pnl: +r.pnl.toFixed(4), reason: r.reason, src: r.src })),
    recSkips: W.skips.map((r) => ({ sym: r.sym, open: r.open, close: r.close, pnl: +r.pnl.toFixed(4), reason: r.reason, why: r.why })) });
  return J;
}

// EXAM entry point (coordinator only): a fixed variant vs ONE on the EXAM stocks. Never run by the researcher.
function stepExam(L, o, args) {
  if (!args['confirm-exam']) throw new Error('EXAM is run once by the coordinator: add --confirm-exam');
  const S = loadList(splitExtra(L.extraDir).exam, L.extraDir, L.dataDir), XS = ctx6(S, L.Mk), id = args.model || 'F04L';
  const st = []; for (const s of S.symbols) st.push({ sym: s, p: XS.prep[s], ict: XS.ict[s], d: XS.D[s], tr: XS.T[s], bars: S.bars[s], mintick: S.meta[s]?.mintick ?? 0.01, liq: true, valid: (r) => !spansJump(XS.jumps, r) && liquidAt(S.bars[s], r.openIdx) });
  const b = metrics(run6(S, XS, ONE_M, 'r6', true)), v = metrics(bookWalk(st, fixedRule(id), L.Mk).rows);
  o(`## EXAM: ${id} vs ONE on ${S.symbols.length} stocks, real fills, liquid entries`, ''); tables(o, [['ONE', b], [id, v]]);
  return { b: slim(b), v: slim(v) };
}

function main() {
  const args = parseArgs(), t0 = Date.now(), Lo = [], o = (...s) => Lo.push(...(s.length ? s : ['']));
  const step = args.step || 'log', L = load(args);
  o(`<!-- r8-f04.mjs --step ${args.exam ? 'exam' : step} | ${L.U.symbols.length} EGX100 + ${L.E.symbols.length} OPEN extra stocks -->`, '');
  const J = args.exam ? stepExam(L, o, args) : step === 'log' ? stepLog(L, o) : step === 'wf' ? stepWf(L, o) : (() => { throw new Error('unknown --step'); })();
  o(`<!-- run time ${((Date.now() - t0) / 1000).toFixed(0)} s -->`);
  const text = Lo.join('\n');
  if (args.out) fs.writeFileSync(args.out, text + '\n');
  if (args.json) fs.writeFileSync(args.json, JSON.stringify(J, null, 1));
  process.stdout.write(text + '\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) main();
