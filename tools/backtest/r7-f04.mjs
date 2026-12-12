// Round 7 "F-04: cut the losing streak and total loss, grow total wins" (protocol docs/backtests/2026-12-12-r7-f04-protocol.md,
// commit 9d47934). Research only: Pine, ThndrX and the shipped model are not touched. EXAM stocks are never loaded.
//
//   node tools/backtest/r7-f04.mjs --data <egx-div> --extra <egx-div-extra> --step log [--out f.md] [--json f.json]
//   node tools/backtest/r7-f04.mjs --data <egx-div> --extra <egx-div-extra> --step wf  [--out f.md] [--json f.json]
//   node tools/backtest/r7-f04.mjs ... --exam --confirm-exam --model <id>   # coordinator only; never run by the researcher
//
// ---- Operational definitions, written and committed before any round-7 result was read ------------------------------------------
// Universe, fills and record: round 6 unchanged (r6-f04.mjs header). EGX100 (not liquidity-filtered) + the 96 OPEN extras with
//   point-in-time liquid entries; breadth / EGX30 from EGX100 / _EGX30.csv; entry at the next open; slippage 0.1% EGX30 / 0.2%
//   others per side; 0.30% commission; activation needs the high to clear the level by max(tick, 0.1%); stock exits (stop, CHoCH,
//   protection stop) fill at the signal close; the breadth (market) exit fills at the next open. A trade spanning an unadjusted
//   restructuring, or still open at the data end, is dropped (as r6).
// F-04L (all knobs at default, DEF): stop 3 ATR (signal-bar ATR), arm at entry + 3 ATR, no partial; once armed and from bar
//   entry+4 (k - entryBar >= 4) the first close with an ICT CHoCH down exits at that close, or with EGX100 breadth < 35% exits at the
//   next open. No cap. Parity: runBook(DEF) equals r6 run6(F04_M, 'r6') trade for trade (tested on fixtures; checked on the real
//   data at the start of every step, the run stops on any difference).
// Knobs (protocol "Families"; each family changes only its own knobs, so combinations merge without conflict):
//   P  stop {2.5, 3.5} ATR (also sets R / stopPct for the sized sim); arm {2, 4} ATR; breadth exit {30, 40}% (strict <, NaN breadth
//      = no signal, as M-b); first eligible exit bar {2, 6} (k - entryBar >= bar). P01..P08 in that order.
//   G  skip a signal when, at the signal bar: G01 breadth < 30%; G02 breadth < 40%; G03 EGX30 close < its SMA50 (M-a state `ma`);
//      G04 "both together" = breadth < 30% OR EGX30 < SMA50 (both filters applied, the breadth value is the sweep's lower one).
//      NaN breadth never skips. A skipped signal is not a signal: the stock stays free.
//   K  circuit breaker, book-wide over the combined universe (EGX100 + liquid extras), counting ONLY book trades (dropped
//      illiquid / jump trades never count) whose exit fill date is <= the decision date d (the signal close). A pause that is
//      triggered with information up to the close of d blocks the signal of d (its entry would be the next open) and later ones.
//      Bars are counted on the EGX100 breadth calendar (index = latest breadth date <= d).
//      K01..K04 streak: closed trades in exit order (exit date, then symbol); after {4, 6} consecutive losers (pnl <= 0) a pause
//        starts at that date. It ends at the first later date where breadth crosses up through 50% (previous breadth date <= 50,
//        this one > 50; NaN on either side is no cross; the signal of that date is allowed), or after {20, 40} bars (signals on
//        breadth-index idx0 .. idx0+bars-1 are blocked), whichever is first. Losses closing during a pause do not start another one;
//        when the pause ends the loser count restarts at zero. K01 4/20, K02 4/40, K03 6/20, K04 6/40.
//      K05 / K06 stop cluster: at each breadth date, if >= {5, 8} book trades exited at a stop (reason Stop / Protect, before or
//        after arming) on the last 10 breadth dates (idx-9 .. idx), signals are blocked on idx .. idx+9. A trigger consumes the stops
//        counted so far (only stops closing after it count towards the next trigger), so one cluster gives one 10-bar pause.
//   S  drop one entry source from the signal check (S01 BO, S02 PB, S03 TR); the other sources keep their priority, so a bar that
//      is both BO and PB is a PB signal under S01.
//   B  once the high clears entry + {1.5, 2} ATR (buffered as the arm level), the stop is raised (from the next bar, close-based,
//      never lowered) to entry − 0.5 ATR or entry × 1.003 (+0.3%). It stays raised after arming. B01 1.5/−0.5 ATR, B02 1.5/+0.3%,
//      B03 2/−0.5 ATR, B04 2/+0.3%.
//   C  per training window, the best variant of each family (below), combined: the 10 pairs and the full set of 5 = 11 slots
//      (C01 PG, C02 PK, C03 PS, C04 PB, C05 GK, C06 GS, C07 GB, C08 KS, C09 KB, C10 SB, C11 PGKSB). 25 + 11 = 36 slots <= 40.
// Selection (per test year Y, training rows = the variant's trades CLOSED before Y-01-01, all years from 2001, combined universe;
//   a K variant's pauses come from its own full-history book, which is causal): qualifies if training streak (entry order) <= ONE's
//   training streak AND training total loss <= F-04L's in size AND training sized max DD >= ONE's − 2 pts (sized sim from 2001).
//   Score = training net % (summed, real fills). Family best = the highest-scoring qualifying family member; if none qualifies, the
//   highest-scoring member (it only defines the C slot, which must still qualify itself). Pick = the highest-scoring qualifying
//   slot among the 36 (ties: earlier slot); none -> F-04L. F-04L is the fallback, not a slot.
// Record: as r6 chain(): year Y takes pick(Y)'s trades opened in Y; a trade whose stock is still busy with the previous record trade
//   is dropped. Test years 2008..2026. ONE's and F-04L's records = their own trades opened 2008..2026.
// Robustness (protocol): computed on the whole record window (fixed variant, trades opened 2008+). beats(v) = net > F-04L's AND total
//   loss smaller than F-04L's. A P/G/K/B variant is robust if beats(itself) and beats(every neighbour); the default value (F-04L)
//   counts as a neighbour that passes by definition. Neighbours (NEIGH): P none besides the default; G01<->G02, G04<->{G01, G03},
//   G03 none; K grid {4,6}x{20,40} adjacent cells, K05<->K06; B grid {1.5,2}x{atr,pct} adjacent cells. S is not subject.
//   Every P/G/K/B variant used by any year's pick (directly or as a C component) must be robust; non-robust ones are reported as
//   overfit, removed from the slot pool (and as C components), and the walk-forward is re-run; repeated until every used knob is
//   robust. The gated record is the final re-scored one.
// Controls (protocol gate item 7):
//   Equal-count removal: k = ceil(5% x the larger trade count of PICK record and ONE record); the k best trades by pnl are removed
//     from each; sized sims re-run from 2008. Fails if PICK leads ONE on sized CAGR with all trades and not after removal. Miss
//     margin = ONE − PICK sized CAGR after removal.
//   Random entry: for every (stock, year) of the PICK record with n record trades, n bars drawn without replacement (seeded) from
//     that stock-year's bars that pass the entry-bar filters (index >= 260, ATR/close >= 0.5%, volume, next open > 0, extras:
//     liquidAt) and pick(Y)'s G gate. Each year Y runs pick(Y)'s exits and K breaker over the whole random set (book), keeps its
//     trades opened in Y, chained as the record. 20 seeds. Passes if the seed mean of net AND of sized CAGR are below PICK's.
// Gate (record vs ONE / F-04L records, 2008-2026, real fills):
//   1 streak <= ONE's (16);  2 total loss smaller than F-04L's AND ONE's;  3 total win >= F-04L's x 0.95, net >= F-04L's, net w/o
//   top 5% of winners >= F-04L's, sized CAGR >= ONE's;  4 sized DD >= ONE's − 2 AND >= 15 of 19 years with year DD >= ONE's − 3;
//   5 median win >= |median loss|;  6 robustness (every knob of the final record robust);  7 both controls.
//   PASS = 1-7. PROMISING = 1, 2, 5 and every missed item among 3, 4, 6, 7 missed by a small margin: 3 only on CAGR by <= 1 pt;
//   4 DD by <= 2 pts beyond its allowance and / or years >= 13; 7 only the equal-count control by <= 1 pt CAGR (6 and the random
//   control have no margin). Else FAIL.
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
import { ctx6, run6, ONE_M, F04_M, chain, yearly, trainRows, parity, YEARS, WF_FROM, TRAIN_FROM } from './r6-f04.mjs';

const COMM = 0.30;
export const CAP = 40;

// ---- knobs and variants -----------------------------------------------------------------------------------------------------------
export const DEF = Object.freeze({ stop: 3, arm: 3, brExit: 35, bar: 4, gate: null, cb: null, drop: null, prot: null });
const V = (id, fam, k) => ({ id, fam, k: Object.freeze(k) });
export const FAMS = {
  P: [V('P01', 'P', { stop: 2.5 }), V('P02', 'P', { stop: 3.5 }), V('P03', 'P', { arm: 2 }), V('P04', 'P', { arm: 4 }),
    V('P05', 'P', { brExit: 30 }), V('P06', 'P', { brExit: 40 }), V('P07', 'P', { bar: 2 }), V('P08', 'P', { bar: 6 })],
  G: [V('G01', 'G', { gate: { br: 30, ix: false } }), V('G02', 'G', { gate: { br: 40, ix: false } }), V('G03', 'G', { gate: { br: null, ix: true } }),
    V('G04', 'G', { gate: { br: 30, ix: true } })],
  K: [V('K01', 'K', { cb: { kind: 'streak', n: 4, bars: 20 } }), V('K02', 'K', { cb: { kind: 'streak', n: 4, bars: 40 } }),
    V('K03', 'K', { cb: { kind: 'streak', n: 6, bars: 20 } }), V('K04', 'K', { cb: { kind: 'streak', n: 6, bars: 40 } }),
    V('K05', 'K', { cb: { kind: 'stops', m: 5 } }), V('K06', 'K', { cb: { kind: 'stops', m: 8 } })],
  S: [V('S01', 'S', { drop: 'BO' }), V('S02', 'S', { drop: 'PB' }), V('S03', 'S', { drop: 'TR' })],
  B: [V('B01', 'B', { prot: { lvl: 1.5, to: 'atr' } }), V('B02', 'B', { prot: { lvl: 1.5, to: 'pct' } }), V('B03', 'B', { prot: { lvl: 2, to: 'atr' } }),
    V('B04', 'B', { prot: { lvl: 2, to: 'pct' } })],
};
export const FAM_ORDER = ['P', 'G', 'K', 'S', 'B'];
export const FIXED = FAM_ORDER.flatMap((f) => FAMS[f]);
export const BYID = Object.fromEntries(FIXED.map((v) => [v.id, v]));
export const CSLOTS = [['P', 'G'], ['P', 'K'], ['P', 'S'], ['P', 'B'], ['G', 'K'], ['G', 'S'], ['G', 'B'], ['K', 'S'], ['K', 'B'], ['S', 'B'], ['P', 'G', 'K', 'S', 'B']]
  .map((fams, k) => ({ id: `C${String(k + 1).padStart(2, '0')}`, fams }));
export const SLOTS = [...FIXED.map((v) => v.id), ...CSLOTS.map((c) => c.id)];
if (SLOTS.length > CAP) throw new Error('variant cap exceeded');
export const NEIGH = {
  P01: [], P02: [], P03: [], P04: [], P05: [], P06: [], P07: [], P08: [],
  G01: ['G02'], G02: ['G01'], G03: [], G04: ['G01', 'G03'],
  K01: ['K02', 'K03'], K02: ['K01', 'K04'], K03: ['K01', 'K04'], K04: ['K02', 'K03'], K05: ['K06'], K06: ['K05'],
  B01: ['B02', 'B03'], B02: ['B01', 'B04'], B03: ['B01', 'B04'], B04: ['B02', 'B03'],
};
// concrete model id: 'F04L', a fixed id, or fixed ids joined by '+' (one per family, family order)
export function knobs(id) {
  if (id === 'F04L') return DEF;
  const k = { ...DEF };
  for (const part of id.split('+')) { const v = BYID[part]; if (!v) throw new Error('unknown variant ' + part); Object.assign(k, v.k); }
  return Object.freeze(k);
}
export const comboId = (ids) => [...ids].sort((a, b) => FAM_ORDER.indexOf(BYID[a].fam) - FAM_ORDER.indexOf(BYID[b].fam)).join('+');
export const parts = (id) => (id === 'F04L' || id === 'ONE' ? [] : id.split('+'));
export function describeK(k) {
  const s = [];
  if (k.stop !== 3) s.push(`stop ${k.stop} ATR`); if (k.arm !== 3) s.push(`arm ${k.arm} ATR`); if (k.brExit !== 35) s.push(`breadth exit <${k.brExit}%`);
  if (k.bar !== 4) s.push(`exits from bar ${k.bar}`);
  if (k.gate) s.push('skip if ' + [k.gate.br != null ? `breadth <${k.gate.br}%` : null, k.gate.ix ? 'EGX30<SMA50' : null].filter(Boolean).join(' or '));
  if (k.cb) s.push(k.cb.kind === 'streak' ? `pause after ${k.cb.n} losers (to breadth cross >50% or ${k.cb.bars} bars)` : `pause 10 bars if >=${k.cb.m} stops in 10 bars`);
  if (k.drop) s.push(`no ${k.drop} entries`);
  if (k.prot) s.push(`at +${k.prot.lvl} ATR stop -> ${k.prot.to === 'atr' ? 'entry-0.5 ATR' : 'entry+0.3%'}`);
  return s.length ? 'F-04L; ' + s.join('; ') : 'F-04L';
}

// ---- simulator ---------------------------------------------------------------------------------------------------------------------
// exit of one F-04-type trade entered at the open after signal bar i0 (e = that open, a = signal-bar ATR). Returns null if open at the end.
export function exitR7(p, d, tr, i0, e, a, kn, buf) {
  const C = p.C, H = p.H, O = p.O, n = C.length, ch = d.st.choch, br = tr.br;
  const actHit = buf(e + kn.arm * a), pr = kn.prot;
  const protHit = pr ? buf(e + pr.lvl * a) : Infinity, protStop = pr ? (pr.to === 'atr' ? e - 0.5 * a : e * 1.003) : -Infinity;
  let stp = e - kn.stop * a, act = -1, prot = false, pend = false;
  const first = i0 + kn.bar;
  for (let i = i0 + 1; i < n; i++) {
    if (pend) return { j: i, price: O[i], tBar: act, reason: 'Target, then Runner' };
    if (C[i] <= stp) return act < 0 ? { j: i, price: C[i], reason: prot ? 'Protect' : 'Stop' } : { j: i, price: C[i], tBar: act, reason: 'Target, then ' + (prot ? 'Protect' : 'Stop') };
    if (!prot && H[i] >= protHit && protStop > stp) { stp = protStop; prot = true; }
    if (act < 0) { if (H[i] >= actHit) act = i; continue; }
    if (i >= first) {
      if (ch[i] === 1) return { j: i, price: C[i], tBar: act, reason: 'Target, then Runner' };
      if (Number.isFinite(br[i]) && br[i] < kn.brExit) pend = true;
    }
  }
  return null;
}
export const gated = (g, tr, d, i) => !!g && ((g.br != null && Number.isFinite(tr.br[i]) && tr.br[i] < g.br) || (g.ix && d.st.ma[i] === 1));
export const barOk = (p, i) => i >= 260 && i < p.C.length - 2 && p.atr[i] / p.C[i] >= 0.005 && p.vol20[i - 1] > 0 && p.O[i + 1] > 0;
export function candidates(p, ict, d, tr, kn) {
  const C = p.C, n = C.length, hi = p.hiN[120], out = [];
  const boHit = (k) => k >= 2 && C[k] > hi[k - 1] && C[k - 1] <= hi[k - 2];
  for (let i = 260; i < n - 2; i++) {
    if (!(p.atr[i] / C[i] >= 0.005) || !(p.vol20[i - 1] > 0)) continue;
    const src = kn.drop !== 'BO' && boHit(i) ? 'BO' : kn.drop !== 'PB' && ict?.PB?.has(i) ? 'PB' : kn.drop !== 'TR' && ict?.TR?.has(i) ? 'TR' : null;
    if (!src || !(p.O[i + 1] > 0) || gated(kn.gate, tr, d, i)) continue;
    out.push([i, src]);
  }
  return out;
}
// next breadth cross-up through 50% after each breadth index (Infinity if none)
export function crossUp(b50) {
  const n = b50.length, out = new Float64Array(n).fill(Infinity);
  let nxt = Infinity;
  for (let k = n - 1; k >= 0; k--) { out[k] = nxt; if (k >= 1 && b50[k] > 50 && b50[k - 1] <= 50) nxt = k; }
  return out;
}
const isStopExit = (r) => /(^Stop$|Protect$|then Stop$)/.test(r.reason);
const bsearch = (sorted, d) => { let lo = 0, hi = sorted.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (sorted[m] <= d) { r = m; lo = m + 1; } else hi = m - 1; } return r; };
// stocks: [{ sym, p, ict, d, tr, mintick, valid(row) }]. Mk.BR needed only when kn.cb is set. cand(st) overrides the signal list.
export function runBook(stocks, kn, Mk = null, { cand = null } = {}) {
  const ev = [], busy = new Int32Array(stocks.length).fill(-1), rows = [], stats = { signals: 0, paused: 0, triggers: 0 };
  stocks.forEach((st, k) => { for (const [i, src] of cand ? cand(st) : candidates(st.p, st.ict, st.d, st.tr, kn)) ev.push({ k, i, src, date: st.p.bars[i].date, t: st.p.bars[i].time, sym: st.sym }); });
  ev.sort((a, b) => a.t - b.t || (a.sym < b.sym ? -1 : a.sym > b.sym ? 1 : 0));
  stats.signals = ev.length;
  const cb = kn.cb, BR = cb ? Mk.BR : null, X = cb && cb.kind === 'streak' ? crossUp(BR.b50) : null;
  let pend = [], lossRun = 0, inPause = false, pauseEnd = -1, stops = [], bi = 0;
  const closeUpTo = (d, idx) => {
    if (!pend.length) return;
    const due = pend.filter((r) => r.close <= d); if (!due.length) return;
    pend = pend.filter((r) => r.close > d);
    due.sort((a, b) => (a.close < b.close ? -1 : a.close > b.close ? 1 : a.sym < b.sym ? -1 : a.sym > b.sym ? 1 : 0));
    for (const r of due) {
      if (cb.kind === 'streak') {
        lossRun = r.pnl <= 0 ? lossRun + 1 : 0;
        if (!inPause && lossRun >= cb.n) { inPause = true; pauseEnd = Math.min(idx + cb.bars, X[idx]); stats.triggers++; }
      } else if (isStopExit(r)) stops.push(bsearch(BR.dates, r.close));
    }
  };
  const step = (idx) => { // one breadth date: expiry, closes, stop-cluster trigger
    const d = BR.dates[idx];
    if (inPause && idx >= pauseEnd) { inPause = false; lossRun = 0; }
    closeUpTo(d, idx);
    if (cb.kind === 'stops') {
      stops = stops.filter((x) => x >= idx - 9);
      if (stops.length >= cb.m) { stats.triggers++; pauseEnd = Math.max(pauseEnd, idx + 10); stops = []; }
    }
  };
  for (const e of ev) {
    let idx = -1;
    if (cb) {
      while (bi < BR.dates.length && BR.dates[bi] <= e.date) step(bi++);
      idx = bi - 1;
      if (idx >= 0 && BR.dates[idx] !== e.date) closeUpTo(e.date, idx); // a date missing from the breadth calendar (extras)
    }
    if (e.i <= busy[e.k]) continue;
    if (cb && idx >= 0 && idx < pauseEnd && (cb.kind === 'stops' || inPause)) { stats.paused++; continue; }
    const st = stocks[e.k], p = st.p, a = p.atr[e.i], ent = p.O[e.i + 1], tick = st.mintick ?? 0.01;
    const buf = (x) => x + Math.max(tick, 0.001 * x), x = exitR7(p, st.d, st.tr, e.i, ent, a, kn, buf);
    if (!x) continue;
    busy[e.k] = x.j;
    const slip = slipFor(st.sym) / 100, sd = kn.stop * a;
    const pnl = 100 * ((x.price * (1 - slip)) / (ent * (1 + slip)) - 1) - COMM, stopPct = 100 * sd / ent;
    const r = { sym: st.sym, open: p.bars[e.i].date, close: p.bars[x.j].date, t: e.t, pnl, R: pnl / stopPct, stopPct, bars: x.j - e.i, src: e.src,
      reason: x.reason, targetHit: x.tBar !== undefined, openIdx: e.i, closeIdx: x.j, br: st.tr.br[e.i] };
    if (st.valid(r)) { rows.push(r); if (cb) pend.push(r); }
  }
  return { rows, stats };
}
// single stock, every trade kept (fixtures)
export const simR7 = (sym, p, ict, d, tr, kn, opt = {}, Mk = null) => runBook([{ sym, p, ict, d, tr, mintick: opt.mintick ?? 0.01, valid: () => true }], kn, Mk).rows;

// ---- universe ------------------------------------------------------------------------------------------------------------------------
export function stocksOf(L) {
  const out = [];
  for (const [S, X, liq] of [[L.U, L.X, false], [L.E, L.XE, true]]) for (const s of S.symbols)
    out.push({ sym: s, p: X.prep[s], ict: X.ict[s], d: X.D[s], tr: X.T[s], bars: S.bars[s], mintick: S.meta[s]?.mintick ?? 0.01, liq,
      valid: (r) => !spansJump(X.jumps, r) && (!liq || liquidAt(S.bars[s], r.openIdx)) });
  return out;
}
function load(args) {
  const dataDir = path.resolve(args.data || 'data/egx-div'), extraDir = path.resolve(args.extra || path.join(path.dirname(dataDir), 'egx-div-extra'));
  const U = loadEgx100(dataDir), Mk = buildMarket(U), X = ctx6(U, Mk);
  const E = loadList(splitExtra(extraDir).open, extraDir, dataDir), XE = ctx6(E, Mk);
  const both = U.symbols.filter((s) => E.symbols.includes(s)); if (both.length) throw new Error('EGX100 and extras overlap: ' + both);
  const L = { U, X, E, XE, Mk, dataDir, extraDir };
  L.stocks = stocksOf(L);
  return L;
}

// ---- metrics, selection, robustness, controls, gate ------------------------------------------------------------------------------
const simOf = (rows, from) => (rows.length ? eqSim(rows, { risk: 0.01, maxPos: 10, noLev: true, from }) : { cagr: 0, dd: 0, final: 1 });
const netOf = (rows) => rows.reduce((s, r) => s + r.pnl, 0);
function trainStats(rows) {
  let net = 0, loss = 0, cur = 0, streak = 0;
  for (const r of rows) { net += r.pnl; if (r.pnl <= 0) loss += r.pnl; }
  for (const r of [...rows].sort((a, b) => a.t - b.t || (a.sym < b.sym ? -1 : a.sym > b.sym ? 1 : 0))) { cur = r.pnl <= 0 ? cur + 1 : 0; if (cur > streak) streak = cur; }
  return { net, loss, streak, n: rows.length };
}
// rowsOf(concreteId) -> combined rows. banned: Set of fixed variant ids removed by robustness.
export function selectYear7(Y, rowsOf, banned = new Set()) {
  const cache = new Map();
  const score = (id) => {
    if (!cache.has(id)) { const tr = trainRows(rowsOf(id), Y), s = simOf(tr, TRAIN_FROM); cache.set(id, { id, ...trainStats(tr), cagr: s.cagr, dd: s.dd }); }
    return cache.get(id);
  };
  const one = score('ONE'), f4 = score('F04L');
  const qual = (s) => s.streak <= one.streak && s.loss >= f4.loss && s.dd >= one.dd - 2;
  const famBest = {};
  for (const f of FAM_ORDER) {
    const sc = FAMS[f].filter((v) => !banned.has(v.id)).map((v) => score(v.id));
    if (!sc.length) continue;
    const q = sc.filter(qual), pool = q.length ? q : sc;
    famBest[f] = pool.reduce((b, s) => (s.net > b.net ? s : b), pool[0]).id;
  }
  const slot = {};
  for (const v of FIXED) if (!banned.has(v.id)) slot[v.id] = v.id;
  for (const c of CSLOTS) if (c.fams.every((f) => famBest[f])) slot[c.id] = comboId(c.fams.map((f) => famBest[f]));
  const scores = SLOTS.filter((k) => slot[k]).map((k) => { const s = score(slot[k]); return { slot: k, ...s, qualifies: qual(s) }; });
  const top = scores.filter((s) => s.qualifies).reduce((b, s) => (!b || s.net > b.net ? s : b), null);
  return { Y, one, f4, famBest, slot, scores, pickSlot: top ? top.slot : 'F04L', pick: top ? top.id : 'F04L', fallback: !top };
}
export const beats = (v, f) => v.net > f.net && v.loss > f.loss;
// whole[id] = { net, loss } on the whole record window for every fixed variant and F04L
export function robustness(whole) {
  const out = {};
  for (const v of FIXED) {
    if (v.fam === 'S') { out[v.id] = { subject: false, robust: true }; continue; }
    const self = beats(whole[v.id], whole.F04L), nb = NEIGH[v.id].map((n) => ({ id: n, ok: beats(whole[n], whole.F04L) }));
    out[v.id] = { subject: true, self, neighbours: nb, robust: self && nb.every((x) => x.ok) };
  }
  return out;
}
// walk-forward with iterated robustness re-scoring
export function walkForward(rowsOf, rob, years = YEARS) {
  const banned = new Set(), rounds = [];
  for (let it = 0; it < 30; it++) {
    const picks = years.map((Y) => selectYear7(Y, rowsOf, banned));
    const used = new Set(picks.flatMap((p) => parts(p.pick))), bad = [...used].filter((id) => !rob[id].robust);
    rounds.push({ banned: [...banned], picks: picks.map((p) => ({ Y: p.Y, pick: p.pick, slot: p.pickSlot })), overfit: bad });
    if (!bad.length) return { picks, banned: [...banned], rounds };
    for (const id of bad) banned.add(id);
  }
  throw new Error('robustness re-scoring did not converge');
}
export function equalCount(pick, one, from = WF_FROM) {
  const k = Math.ceil(0.05 * Math.max(pick.length, one.length));
  const drop = (rows) => { const s = [...rows].sort((a, b) => b.pnl - a.pnl).slice(0, k), cut = new Set(s); return rows.filter((r) => !cut.has(r)); };
  const p0 = simOf(pick, from), o0 = simOf(one, from), pk = drop(pick), ok = drop(one), p1 = simOf(pk, from), o1 = simOf(ok, from);
  const lead0 = p0.cagr > o0.cagr, lead1 = p1.cagr > o1.cagr;
  return { k, pick0: p0.cagr, one0: o0.cagr, pickK: p1.cagr, oneK: o1.cagr, netPickK: netOf(pk), netOneK: netOf(ok), lead0, lead1, ok: !(lead0 && !lead1), margin: o1.cagr - p1.cagr };
}
// random bars per stock for one seed: [{ stock index -> [[i, 'RND'], ...] }]
export function randomBars(stocks, rec, picks, seed) {
  const r = rng(seed), need = new Map(), bySym = new Map(stocks.map((s, k) => [s.sym, k])), pickOf = new Map(picks.map((p) => [p.Y, p.pick]));
  for (const t of rec) { const key = t.sym + '|' + t.open.slice(0, 4); need.set(key, (need.get(key) || 0) + 1); }
  const out = new Map();
  for (const [key, n] of [...need.entries()].sort()) {
    const [sym, ys] = key.split('|'), k = bySym.get(sym), st = stocks[k], p = st.p, kn = knobs(pickOf.get(+ys) || 'F04L'), el = [];
    for (let i = 260; i < p.C.length - 2; i++) if (p.bars[i].date.startsWith(ys) && barOk(p, i) && !gated(kn.gate, st.tr, st.d, i) && (!st.liq || liquidAt(st.bars, i))) el.push(i);
    for (let m = 0; m < n && el.length; m++) { const j = Math.floor(r() * el.length); if (!out.has(k)) out.set(k, []); out.get(k).push([el[j], 'RND']); el.splice(j, 1); }
  }
  for (const v of out.values()) v.sort((a, b) => a[0] - b[0]);
  return out;
}
export function randomControl(stocks, Mk, rec, picks, seeds = 20) {
  const res = [], idx = new Map(stocks.map((s, k) => [s, k]));
  for (let s = 1; s <= seeds; s++) {
    const RB = randomBars(stocks, rec, picks, 7000 + s), cache = new Map();
    const rowsOf = (id) => { if (!cache.has(id)) cache.set(id, runBook(stocks, knobs(id), Mk, { cand: (st) => RB.get(idx.get(st)) || [] }).rows); return cache.get(id); };
    const rr = chain(picks.map((p) => ({ Y: p.Y, pick: p.pick })), rowsOf);
    res.push({ seed: 7000 + s, n: rr.length, net: netOf(rr), cagr: simOf(rr, WF_FROM).cagr, dd: simOf(rr, WF_FROM).dd, wr: rr.length ? 100 * rr.filter((r) => r.pnl > 0).length / rr.length : 0 });
  }
  const mean = (k) => res.reduce((a, x) => a + x[k], 0) / res.length;
  return { seeds: res, n: mean('n'), net: mean('net'), cagr: mean('cagr'), dd: mean('dd'), wr: mean('wr') };
}
export function gate7(one, f4, v, yb, yv, robustOk, eq, rnd) {
  const yearsOk = YEARS.filter((Y) => yv[Y].dd >= yb[Y].dd - 3).length;
  const g3a = v.win >= 0.95 * f4.win && v.net >= f4.net && v.top5 >= f4.top5;
  const g = {
    g1: v.streak <= one.streak,
    g2: v.loss > f4.loss && v.loss > one.loss,
    g3: g3a && v.sim.cagr >= one.sim.cagr,
    g4: v.sim.dd >= one.sim.dd - 2 && yearsOk >= 15,
    g5: v.medWin >= Math.abs(v.medLoss),
    g6: !!robustOk,
    g7: eq.ok && rnd.net < v.net && rnd.cagr < v.sim.cagr,
    yearsOk,
  };
  const s3 = g.g3 || (g3a && v.sim.cagr >= one.sim.cagr - 1);
  const s4 = g.g4 || (v.sim.dd >= one.sim.dd - 4 && yearsOk >= 13);
  const s7 = g.g7 || (rnd.net < v.net && rnd.cagr < v.sim.cagr && eq.margin <= 1);
  g.verdict = ['g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7'].every((k) => g[k]) ? 'PASS' : g.g1 && g.g2 && g.g5 && s3 && s4 && g.g6 && s7 ? 'PROMISING' : 'FAIL';
  return g;
}
export const RULES7 = { g1: '1 streak ≤ ONE', g2: '2 total loss < F-04L & ONE', g3: '3 win ≥ F-04L−5%, net & w/o top 5% ≥ F-04L, CAGR ≥ ONE', g4: '4 DD ≤ ONE+2, ≥15/19 yrs', g5: '5 med win ≥ |med loss|', g6: '6 robust', g7: '7 controls' };

// ---- formatting ---------------------------------------------------------------------------------------------------------------------
const fi = (x) => Math.round(x).toLocaleString('en-US');
const sg = (x, d = 0) => (x >= 0 ? '+' : '−') + (d ? Math.abs(x).toFixed(d) : fi(Math.abs(x)));
const yn = (x) => (x ? '✅' : '❌');
const QH = ['| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |', '|---|---|---|---|---|---|---|---|---|---|'];
const MH = ['| Model | Total win | Total loss | Net | Net w/o top 5% | PF | Streak (entries) | Summed DD | Sized CAGR / DD |', '|---|---|---|---|---|---|---|---|---|'];
export function metrics(rows, from) { const m = mz(rows, from), s = streakAt(rows); return { ...m, streakFrom: s.from, streakTo: s.to }; }
const qrow = (lab, m) => `| ${lab} | ${fi(m.n)} | ${fi(m.wins)} / ${fi(m.lost)} | ${m.wr.toFixed(1)}% | ${sg(m.medWin, 2)}% | ${sg(m.medLoss, 2)}% | ${m.payoff.toFixed(2)} | ${sg(m.avgWin, 2)}% | ${sg(m.avgLoss, 2)}% | ${m.share02.toFixed(1)}% |`;
const mrow = (lab, m) => `| ${lab} | ${sg(m.win)}% | ${sg(m.loss)}% | ${sg(m.net)}% | ${sg(m.top5)}% | ${m.pf.toFixed(2)} | ${m.streak} (${m.streakFrom ?? '—'} → ${m.streakTo ?? '—'}) | ${sg(m.dd)}% | ${m.sim.cagr.toFixed(1)}% / ${m.sim.dd.toFixed(1)}% |`;
const tables = (o, list) => { o('(a) Trade quality', '', ...QH, ...list.map(([l, m]) => qrow(l, m)), '', '(b) Money and risk', '', ...MH, ...list.map(([l, m]) => mrow(l, m)), ''); };
const slim = (m) => ({ n: m.n, wins: m.wins, lost: m.lost, wr: m.wr, medWin: m.medWin, medLoss: m.medLoss, payoff: m.payoff, avgWin: m.avgWin, avgLoss: m.avgLoss, share02: m.share02,
  win: m.win, loss: m.loss, net: m.net, top5: m.top5, pf: m.pf, avgR: m.avgR, streak: m.streak, streakFrom: m.streakFrom, streakTo: m.streakTo, dd: m.dd, cagr: m.sim.cagr, sdd: m.sim.dd });

// ---- steps ----------------------------------------------------------------------------------------------------------------------------
function rowsFactory(L) {
  const cache = new Map(), stats = new Map();
  const rowsOf = (id) => {
    if (!cache.has(id)) {
      if (id === 'ONE') cache.set(id, [...run6(L.U, L.X, ONE_M, 'r6'), ...run6(L.E, L.XE, ONE_M, 'r6', true)]);
      else { const b = runBook(L.stocks, knobs(id), L.Mk); cache.set(id, b.rows); stats.set(id, b.stats); }
    }
    return cache.get(id);
  };
  return { rowsOf, stats };
}
const rec08 = (rows) => rows.filter((r) => r.open >= WF_FROM && +r.open.slice(0, 4) <= 2026);
function checkParity(L, rowsOf, o) {
  const r6 = [...run6(L.U, L.X, F04_M, 'r6'), ...run6(L.E, L.XE, F04_M, 'r6', true)], mine = rowsOf('F04L'), dif = parity(r6, mine);
  o(`- Parity: round-6 F-04L (run6, r6 fills) ${fi(r6.length)} trades; round-7 runBook with every knob at default ${fi(mine.length)} trades; ${dif} differ: **${dif ? 'DIFFERENT' : 'identical'}**.`);
  if (dif) throw new Error('F-04L parity failed');
  const one = metrics(rec08(rowsOf('ONE')), WF_FROM), f4 = metrics(rec08(mine), WF_FROM);
  o(`- Round-6 published (2008–2026 record, r6 fills): ONE 4,263 trades, net +21,522%, total loss −22,814%, streak 16, sized 14.7% / −31.1%; F-04L 3,560 trades, net +30,900%, total loss −21,390%, streak 19, sized 15.8% / −31.3%.`,
    `- Here: ONE ${fi(one.n)} trades, net ${sg(one.net)}%, total loss ${sg(one.loss)}%, streak ${one.streak}, sized ${one.sim.cagr.toFixed(1)}% / ${one.sim.dd.toFixed(1)}%; F-04L ${fi(f4.n)} trades, net ${sg(f4.net)}%, total loss ${sg(f4.loss)}%, streak ${f4.streak}, sized ${f4.sim.cagr.toFixed(1)}% / ${f4.sim.dd.toFixed(1)}%.`, '');
  return { one, f4, n6: r6.length, dif };
}
// hindsight C combos on the whole record window (information only): family best by the selection qualification on the 2008+ rows
function wholeCombos(rowsOf, one, f4) {
  const q = (m) => m.streak <= one.streak && m.loss >= f4.loss && m.sim.dd >= one.sim.dd - 2, fb = {}, M = {};
  for (const f of FAM_ORDER) {
    const sc = FAMS[f].map((v) => ({ id: v.id, m: metrics(rec08(rowsOf(v.id)), WF_FROM) })); sc.forEach((x) => (M[x.id] = x.m));
    const pool = sc.filter((x) => q(x.m)).length ? sc.filter((x) => q(x.m)) : sc;
    fb[f] = pool.reduce((b, x) => (x.m.net > b.m.net ? x : b), pool[0]).id;
  }
  return { fb, M, combos: CSLOTS.map((c) => ({ slot: c.id, id: comboId(c.fams.map((f) => fb[f])) })), q };
}

function stepLog(L, o) {
  const { rowsOf, stats } = rowsFactory(L), J = { variants: {} };
  o('## 1. Parity and baseline reproduction', '');
  J.parity = checkParity(L, rowsOf, o);
  const one = metrics(rec08(rowsOf('ONE')), WF_FROM), f4 = metrics(rec08(rowsOf('F04L')), WF_FROM);
  const W = wholeCombos(rowsOf, one, f4);
  o('## 2. Whole-record log of every variant (2008–2026, EGX100 + 96 OPEN extras, real fills; hindsight, information — the walk-forward never reads this)', '',
    `ONE and F-04L at the top. C slots here use each family's best on this whole window by the selection rule (hindsight): ${FAM_ORDER.map((f) => `${f} → ${W.fb[f]}`).join(', ')}. Q = meets the selection qualification on the whole window (streak ≤ ONE's, total loss ≤ F-04L's, sized DD ≤ ONE's + 2).`, '');
  const list = [['ONE', one], ['F-04L', f4]];
  for (const v of FIXED) list.push([`${v.id}${W.q(W.M[v.id]) ? ' Q' : ''}`, W.M[v.id]]);
  for (const c of W.combos) { const m = metrics(rec08(rowsOf(c.id)), WF_FROM); W.M[c.slot] = m; list.push([`${c.slot} (${c.id})${W.q(m) ? ' Q' : ''}`, m]); }
  tables(o, list);
  o('Variant definitions: ' + [...FIXED.map((v) => `${v.id} = ${describeK(knobs(v.id))}`), ...W.combos.map((c) => `${c.slot} = ${c.id}`)].join('; ') + '.', '');
  o('Breaker / gate activity (whole history, combined book): ' + FIXED.filter((v) => v.fam === 'K').map((v) => `${v.id} ${stats.get(v.id).triggers} pauses, ${fi(stats.get(v.id).paused)} signals skipped`).join('; ') + '.', '');
  // per-variant per-year log
  const ids = ['ONE', 'F04L', ...FIXED.map((v) => v.id), ...W.combos.map((c) => c.id)];
  o('## 3. Per-variant per-year sized return / DD (trades opened that year; each year starts at 1.0)', '', '| Model | ' + YEARS.join(' | ') + ' |', '|---|' + '---|'.repeat(YEARS.length));
  for (const id of ids) { const y = yearly(rec08(rowsOf(id))); J.variants[id] = { describe: id === 'ONE' ? 'ONE' : describeK(knobs(id)), years: y }; o(`| ${id} | ` + YEARS.map((Y) => `${sg(y[Y].ret, 0)} / ${y[Y].dd.toFixed(0)}`).join(' | ') + ' |'); }
  o('');
  J.whole = Object.fromEntries([['ONE', slim(one)], ['F04L', slim(f4)], ...Object.entries(W.M).map(([k, m]) => [k, slim(m)])]);
  J.wholeFamBest = W.fb; J.wholeCombos = W.combos;
  return J;
}

function stepWf(L, o) {
  const { rowsOf, stats } = rowsFactory(L), J = {}, extSet = new Set(L.E.symbols);
  o('## 1. Parity and baseline reproduction', '');
  J.parity = checkParity(L, rowsOf, o);
  const oneR = rec08(rowsOf('ONE')), f4R = rec08(rowsOf('F04L')), one = metrics(oneR, WF_FROM), f4 = metrics(f4R, WF_FROM);
  // robustness on the whole record window
  const whole = { F04L: { net: f4.net, loss: f4.loss } };
  for (const v of FIXED) { const m = metrics(rec08(rowsOf(v.id)), WF_FROM); whole[v.id] = { net: m.net, loss: m.loss, m }; }
  const rob = robustness(whole);
  const wf = walkForward(rowsOf, rob), picks = wf.picks;
  const rec = chain(picks.map((p) => ({ Y: p.Y, pick: p.pick })), rowsOf), mv = metrics(rec, WF_FROM);
  const first = wf.rounds[0], recFirst = chain(first.picks.map((p) => ({ Y: p.Y, pick: p.pick })), rowsOf), mFirst = metrics(recFirst, WF_FROM);
  const yb = yearly(oneR), yv = yearly(rec), yf = yearly(f4R);
  // controls
  const eq = equalCount(rec, oneR), rnd = randomControl(L.stocks, L.Mk, rec, picks, 20);
  const used = [...new Set(picks.flatMap((p) => parts(p.pick)))], robustOk = used.every((id) => rob[id].robust);
  const g = gate7(one, f4, mv, yb, yv, robustOk, eq, rnd);
  o('## 2. Robustness of every P / G / K / B variant (whole record, 2008–2026; beats = net higher AND total loss smaller than F-04L)', '',
    '| Variant | Net | Total loss | Beats F-04L | Neighbours (beats?) | Robust |', '|---|---|---|---|---|---|');
  for (const v of FIXED) { if (v.fam === 'S') continue; const r = rob[v.id]; o(`| ${v.id} | ${sg(whole[v.id].net)}% | ${sg(whole[v.id].loss)}% | ${yn(r.self)} | ${r.neighbours.length ? r.neighbours.map((x) => `${x.id} ${yn(x.ok)}`).join(', ') : 'default only'} | ${yn(r.robust)} |`); }
  o('', `F-04L: net ${sg(f4.net)}%, total loss ${sg(f4.loss)}%.`, '');
  o('## 3. Walk-forward picks (each from trades CLOSED before the test year; real fills; combined universe)', '');
  wf.rounds.forEach((r, k) => o(`- Round ${k + 1}${r.banned.length ? ` (removed as overfit: ${r.banned.join(', ')})` : ''}: picks ${r.picks.map((p) => `${p.Y} ${p.pick}`).join(', ')}; overfit knobs used: ${r.overfit.join(', ') || 'none'}.`));
  o('', '| Test year | ONE train streak / DD | F-04L train loss | Family bests (P G K S B) | Pick (slot → model) | Pick train net / loss / streak / DD | Qualifying slots |', '|---|---|---|---|---|---|---|');
  for (const pk of picks) {
    const ps = pk.scores.find((s) => s.slot === pk.pickSlot);
    o(`| ${pk.Y} | ${pk.one.streak} / ${pk.one.dd.toFixed(1)}% | ${sg(pk.f4.loss)}% | ${FAM_ORDER.map((f) => pk.famBest[f] || '—').join(' ')} | ${pk.fallback ? 'none qualifies → F04L' : `${pk.pickSlot} → ${pk.pick}`} | ${ps ? `${sg(ps.net)}% / ${sg(ps.loss)}% / ${ps.streak} / ${ps.dd.toFixed(1)}%` : '—'} | ${pk.scores.filter((s) => s.qualifies).length} / ${pk.scores.length} |`);
  }
  o('', '## 4. Per-year table (sized: 1% risk, 10 slots, 1×; each year starts at 1.0; trades opened that year)', '', '| Year | ONE ret / DD | PICK ret / DD | F-04L ret / DD | PICK DD ≤ ONE + 3? | PICK trades / net | Pick |', '|---|---|---|---|---|---|---|');
  for (const Y of YEARS) o(`| ${Y} | ${sg(yb[Y].ret, 1)}% / ${yb[Y].dd.toFixed(1)}% | ${sg(yv[Y].ret, 1)}% / ${yv[Y].dd.toFixed(1)}% | ${sg(yf[Y].ret, 1)}% / ${yf[Y].dd.toFixed(1)}% | ${yn(yv[Y].dd >= yb[Y].dd - 3)} | ${yv[Y].n} / ${sg(yv[Y].net)}% | ${picks.find((p) => p.Y === Y).pick} |`);
  // best fixed variant (information): whole-window, by the selection qualification then net
  const W = wholeCombos(rowsOf, one, f4), cand = [...FIXED.map((v) => ({ id: v.id, m: W.M[v.id] })), ...W.combos.map((c) => ({ id: c.id, slot: c.slot, m: metrics(rec08(rowsOf(c.id)), WF_FROM) }))];
  const qpool = cand.filter((x) => W.q(x.m)), bestF = (qpool.length ? qpool : cand).reduce((b, x) => (x.m.net > b.m.net ? x : b));
  const bfR = rec08(rowsOf(bestF.id));
  o('', '## 5. Full metrics', '', `Legend: ONE = One Position; F-04L = round-6 base (no selection); PICK = the round-7 walk-forward record (after robustness re-scoring); FIX = best fixed variant on the whole window, ${bestF.id} (${describeK(knobs(bestF.id))}; ${qpool.length ? 'highest net among variants meeting the selection qualification on the whole window' : 'none meets the qualification on the whole window: highest net'}; hindsight, information only).${wf.rounds.length > 1 ? ` PICK0 = the first-round record before overfit knobs were removed (information).` : ''}`, '');
  const setsDef = [['A. Whole record, 2008–2026 (the gate set)', () => true, WF_FROM], ['B. Opened 2020 or later', (r) => r.open >= CUT, CUT], ['C. Extra stocks only (96 OPEN, liquid)', (r) => extSet.has(r.sym), WF_FROM], ['D. EGX100 only', (r) => !extSet.has(r.sym), WF_FROM]];
  J.sets = {};
  for (const [name, f, from] of setsDef) {
    const list = [['ONE', metrics(oneR.filter(f), from)], ['F-04L', metrics(f4R.filter(f), from)], ['PICK', metrics(rec.filter(f), from)], ['FIX', metrics(bfR.filter(f), from)]];
    if (wf.rounds.length > 1) list.push(['PICK0', metrics(recFirst.filter(f), from)]);
    o(`### ${name}`, ''); tables(o, list);
    J.sets[name] = Object.fromEntries(list.map(([k, m]) => [k, slim(m)]));
  }
  o('## 6. Controls', '',
    `- Equal-count top-trade removal: k = ${eq.k} best trades (by pnl) removed from each. Sized CAGR with all trades: PICK ${eq.pick0.toFixed(2)}% vs ONE ${eq.one0.toFixed(2)}%; after removal: PICK ${eq.pickK.toFixed(2)}% vs ONE ${eq.oneK.toFixed(2)}% (net ${sg(eq.netPickK)}% vs ${sg(eq.netOneK)}%). Lead ${eq.lead0 ? 'PICK' : 'ONE'} → ${eq.lead1 ? 'PICK' : 'ONE'}: **${eq.ok ? 'not flipped' : 'FLIPPED'}**.`,
    `- Random-entry control (same exits and breaker as each year's pick, random bars in the record's stock-years, 20 seeds): mean ${fi(rnd.n)} trades, WR ${rnd.wr.toFixed(1)}%, net ${sg(rnd.net)}%, sized ${rnd.cagr.toFixed(2)}% / ${rnd.dd.toFixed(1)}% (seed range net ${sg(Math.min(...rnd.seeds.map((s) => s.net)))}…${sg(Math.max(...rnd.seeds.map((s) => s.net)))}%, CAGR ${Math.min(...rnd.seeds.map((s) => s.cagr)).toFixed(2)}…${Math.max(...rnd.seeds.map((s) => s.cagr)).toFixed(2)}%) vs PICK net ${sg(mv.net)}%, sized ${mv.sim.cagr.toFixed(2)}%: **${rnd.net < mv.net && rnd.cagr < mv.sim.cagr ? 'PICK earns more' : 'random ≥ PICK'}**.`, '');
  o('## 7. Gate (PICK record vs ONE / F-04L records, real fills, 2008–2026)', '', `| ${Object.values(RULES7).join(' | ')} | Years ok | Verdict |`, '|' + '---|'.repeat(9));
  o(`| ${['g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7'].map((k) => yn(g[k])).join(' | ')} | ${g.yearsOk}/19 | **${g.verdict}** |`, '');
  o(`Gate inputs: streak ${mv.streak} vs ONE ${one.streak}; total loss ${sg(mv.loss)}% vs F-04L ${sg(f4.loss)}% / ONE ${sg(one.loss)}%; total win ${sg(mv.win)}% vs F-04L ${sg(f4.win)}% (95%: ${sg(0.95 * f4.win)}%); net ${sg(mv.net)}% vs ${sg(f4.net)}%; net w/o top 5% ${sg(mv.top5)}% vs ${sg(f4.top5)}%; sized CAGR ${mv.sim.cagr.toFixed(2)}% vs ONE ${one.sim.cagr.toFixed(2)}%; sized DD ${mv.sim.dd.toFixed(2)}% vs ONE ${one.sim.dd.toFixed(2)}% (limit ${(one.sim.dd - 2).toFixed(2)}%); median win ${sg(mv.medWin, 2)}% vs median loss ${sg(mv.medLoss, 2)}%; knobs used ${used.join(', ') || 'none'} (${robustOk ? 'all robust' : 'NOT all robust'}).`, '');
  // 2018 streak episode
  const ep = (rows) => [...rows].filter((r) => r.open >= '2018-03-01' && r.open <= '2018-07-31').sort((a, b) => a.t - b.t || (a.sym < b.sym ? -1 : 1));
  const epS = (rows) => { const s = streakAt(rows.filter((r) => r.open >= '2018-01-01' && r.open <= '2018-12-31')); return `${s.n} (${s.from} → ${s.to})`; };
  const eR = ep(rec), eF = ep(f4R), eO = ep(oneR);
  o('## 8. The 2018 episode (entries 2018-03-01 → 2018-07-31)', '', `Longest 2018 losing run (entry order): ONE ${epS(oneR)}; F-04L ${epS(f4R)}; PICK ${epS(rec)}. 2018 pick: ${picks.find((p) => p.Y === 2018).pick}.`, '',
    '| Model | Trades | Losers | Sum % | Stops (pre-arm) |', '|---|---|---|---|---|');
  for (const [k, a] of [['ONE', eO], ['F-04L', eF], ['PICK', eR]]) o(`| ${k} | ${a.length} | ${a.filter((r) => r.pnl <= 0).length} | ${sg(netOf(a))}% | ${a.filter((r) => r.reason === 'Stop').length} |`);
  o('', 'PICK trades in the window:', '', '| Signal date | Stock | Src | Exit date | Reason | P&L | Breadth at signal |', '|---|---|---|---|---|---|---|');
  for (const r of eR) o(`| ${r.open} | ${r.sym} | ${r.src} | ${r.close} | ${r.reason} | ${sg(r.pnl, 2)}% | ${Number.isFinite(r.br) ? r.br.toFixed(0) + '%' : '—'} |`);
  o('');
  // gaps: where the remaining loss and streak come from (PICK record)
  o('## 9. Gaps: where PICK\'s remaining total loss and streak come from (information)', '');
  const L0 = rec.filter((r) => r.pnl <= 0), totL = netOf(L0);
  const grp = (f) => { const m = new Map(); for (const r of L0) { const k = f(r); const x = m.get(k) || { n: 0, s: 0 }; x.n++; x.s += r.pnl; m.set(k, x); } return [...m.entries()].sort((a, b) => a[1].s - b[1].s); };
  // (information; the trade / WR / net columns were added after the first wf run was read — no rule, variant or selection change)
  const tab = (title, f) => {
    o(`### Losses by ${title}`, '', '| Group | Trades | WR | Net | Losers | Loss sum | Share of total loss | Share of trades |', '|---|---|---|---|---|---|---|---|');
    const all = new Map(); for (const r of rec) { const k = f(r), x = all.get(k) || { n: 0, w: 0, net: 0 }; x.n++; if (r.pnl > 0) x.w++; x.net += r.pnl; all.set(k, x); }
    for (const [k, x] of grp(f)) { const a = all.get(k); o(`| ${k} | ${a.n} | ${(100 * a.w / a.n).toFixed(1)}% | ${sg(a.net)}% | ${x.n} | ${sg(x.s)}% | ${(100 * x.s / totL).toFixed(1)}% | ${(100 * a.n / rec.length).toFixed(1)}% |`); }
    o('');
  };
  tab('exit reason', (r) => r.reason);
  tab('entry source', (r) => r.src);
  tab('breadth at signal', (r) => (!Number.isFinite(r.br) ? 'n/a' : r.br < 30 ? '<30%' : r.br < 40 ? '30–40%' : r.br < 50 ? '40–50%' : r.br < 60 ? '50–60%' : r.br < 70 ? '60–70%' : '≥70%'));
  tab('bars held', (r) => (r.bars <= 5 ? '1–5' : r.bars <= 10 ? '6–10' : r.bars <= 20 ? '11–20' : r.bars <= 40 ? '21–40' : '>40'));
  tab('stop width (stop % of entry)', (r) => (r.stopPct < 8 ? '<8%' : r.stopPct < 12 ? '8–12%' : r.stopPct < 16 ? '12–16%' : '≥16%'));
  // losing runs >= 10
  const runs = []; { const a = [...rec].sort((x, y) => x.t - y.t || (x.sym < y.sym ? -1 : 1)); let cur = [];
    for (const r of a) { if (r.pnl <= 0) cur.push(r); else { if (cur.length >= 10) runs.push(cur); cur = []; } } if (cur.length >= 10) runs.push(cur); }
  o('### Losing runs of 10 or more (entry order)', '', '| From | To | Length | Sum % | Stops | Median breadth at signal |', '|---|---|---|---|---|---|');
  for (const c of runs) { const b = c.map((r) => r.br).filter(Number.isFinite).sort((x, y) => x - y); o(`| ${c[0].open} | ${c[c.length - 1].open} | ${c.length} | ${sg(netOf(c))}% | ${c.filter((r) => /Stop|Protect/.test(r.reason)).length} | ${b.length ? b[b.length >> 1].toFixed(0) + '%' : '—'} |`); }
  const longest = runs.reduce((b, c) => (!b || c.length > b.length ? c : b), null);
  if (longest) {
    o('', `Trades of PICK's longest losing run (information): pick for ${longest[0].open.slice(0, 4)} = ${picks.find((p) => p.Y === +longest[0].open.slice(0, 4))?.pick}.`, '', '| Signal date | Stock | Src | Exit date | Reason | P&L | Bars | Breadth at signal |', '|---|---|---|---|---|---|---|---|');
    for (const r of longest) o(`| ${r.open} | ${r.sym} | ${r.src} | ${r.close} | ${r.reason} | ${sg(r.pnl, 2)}% | ${r.bars} | ${Number.isFinite(r.br) ? r.br.toFixed(0) + '%' : '—'} |`);
  }
  o('', '### Losses by entry year', '', '| Year | Losers | Sum % | Share |', '|---|---|---|---|');
  for (const [k, x] of grp((r) => r.open.slice(0, 4)).sort((a, b) => (a[0] < b[0] ? -1 : 1))) o(`| ${k} | ${x.n} | ${sg(x.s)}% | ${(100 * x.s / totL).toFixed(1)}% |`);
  o('');
  const mix = rec.reduce((a, r) => ((a[r.reason] = (a[r.reason] || 0) + 1), a), {});
  o(`Record exit reasons: ${Object.entries(mix).map(([k, v]) => `${k} ${v}`).join('; ')}.`, '');
  J.picks = picks.map((p) => ({ Y: p.Y, pick: p.pick, slot: p.pickSlot, famBest: p.famBest, fallback: p.fallback, oneTrain: { streak: p.one.streak, dd: p.one.dd }, f4TrainLoss: p.f4.loss,
    scores: p.scores.map((s) => ({ slot: s.slot, id: s.id, net: s.net, loss: s.loss, streak: s.streak, dd: s.dd, cagr: s.cagr, q: s.qualifies })) }));
  Object.assign(J, { rounds: wf.rounds, banned: wf.banned, robustness: rob, whole: Object.fromEntries(Object.entries(whole).map(([k, v]) => [k, { net: v.net, loss: v.loss }])),
    one: slim(one), f04l: slim(f4), rec: slim(mv), recFirst: slim(mFirst), bestFixed: { id: bestF.id, m: slim(bestF.m) }, yb, yv, yf, eq, rnd, gate: g, used,
    recTrades: rec.map((r) => ({ sym: r.sym, open: r.open, close: r.close, pnl: +r.pnl.toFixed(4), reason: r.reason, src: r.src, wfPick: r.wfPick })) });
  return J;
}

// EXAM entry point (coordinator only): a model vs ONE on the EXAM stocks. Never run by the researcher.
function stepExam(L, o, args) {
  if (!args['confirm-exam']) throw new Error('EXAM is run once by the coordinator: add --confirm-exam');
  const S = loadList(splitExtra(L.extraDir).exam, L.extraDir, L.dataDir), XS = ctx6(S, L.Mk), id = args.model || 'F04L';
  const st = []; for (const s of S.symbols) st.push({ sym: s, p: XS.prep[s], ict: XS.ict[s], d: XS.D[s], tr: XS.T[s], bars: S.bars[s], mintick: S.meta[s]?.mintick ?? 0.01, liq: true, valid: (r) => !spansJump(XS.jumps, r) && liquidAt(S.bars[s], r.openIdx) });
  const b = metrics(run6(S, XS, ONE_M, 'r6', true)), v = metrics(runBook(st, knobs(id), L.Mk).rows);
  o(`## EXAM: ${id} vs ONE on ${S.symbols.length} stocks, real fills, liquid entries`, ''); tables(o, [['ONE', b], [id, v]]);
  return { b: slim(b), v: slim(v) };
}

function main() {
  const args = parseArgs(), t0 = Date.now(), Lo = [], o = (...s) => Lo.push(...(s.length ? s : ['']));
  const step = args.step || 'log', L = load(args);
  o(`<!-- r7-f04.mjs --step ${args.exam ? 'exam' : step} | ${L.U.symbols.length} EGX100 + ${L.E.symbols.length} OPEN extra stocks -->`, '');
  const J = args.exam ? stepExam(L, o, args) : step === 'log' ? stepLog(L, o) : step === 'wf' ? stepWf(L, o) : (() => { throw new Error('unknown --step'); })();
  o(`<!-- run time ${((Date.now() - t0) / 1000).toFixed(0)} s -->`);
  const text = Lo.join('\n');
  if (args.out) fs.writeFileSync(args.out, text + '\n');
  if (args.json) fs.writeFileSync(args.json, JSON.stringify(J, null, 1));
  process.stdout.write(text + '\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) main();
