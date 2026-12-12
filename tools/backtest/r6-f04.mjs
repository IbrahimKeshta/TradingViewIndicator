// Round 6 "enhance F-04" (protocol docs/backtests/2026-12-12-r6-f04-protocol.md, commit e555aa2). Research only: Pine, ThndrX and
// the shipped model are not touched. Entries are One Position's (BO|PB|TR) and never change.
//
//   node tools/backtest/r6-f04.mjs --data <egx-div> --extra <egx-div-extra> --step baseline [--out f.md] [--json f.json]
//   node tools/backtest/r6-f04.mjs --data <egx-div> --extra <egx-div-extra> --step wf       [--out f.md] [--json f.json] [--log f.json]
//   node tools/backtest/r6-f04.mjs ... --exam --confirm-exam      # coordinator only; EXAM stocks are never loaded otherwise
//
// ---- Operational definitions, written and committed before any round-6 result was read ------------------------------------------
// Universe (protocol "Data"): EGX100 (loadEgx100, NOT liquidity-filtered, as ONE's published baseline and rounds 4-5) plus the 96
//   OPEN extra stocks (research-split.mjs splitExtra().open) with point-in-time liquid entries (liquidAt), as round 5's CONFIRM-2.
//   Breadth and the EGX30 series come from EGX100 / _EGX30.csv (r5 buildMarket) for both. Trades spanning an unadjusted
//   restructuring are dropped (spansJump); a trade still open at the data end is dropped (as ONE).
// Fills (protocol "Fills"). Entry at the next open; 0.1% (EGX30) / 0.2% (others) slippage per side; 0.30% commission; a target /
//   activation counts only when the high clears it by max(tick, 0.1%). Three exit-fill modes:
//     same   round 5's "real": every exit at the signal bar's close (parity mode only).
//     r6     THE GATE: market-state exits (M-a `ma`, M-b `mb`) fill at the NEXT open after the signal close; stock-level exits
//            (3-ATR stop, CHoCH, low20, SMA20, cap) fill at the signal close as before. If a runner fires on a stock detector and a
//            market detector on the same bar, the stock detector's close fill is used.
//     r6all  report only: every exit (stop, stock and market detectors, cap) fills at the next open.
//   An early-breakdown exit (family E) always fills at the next open (protocol). A pending next-open order is filled before
//   anything else on that bar; the trade's close date is the fill bar; if no next bar exists the trade is dropped (open at data
//   end). The stock may re-enter only on a signal after the fill bar (busyUntil = fill bar, as before).
// Base F-04 (r5 variantsHF F-04): no partial; runner = choch | mb, active once the high clears entry + 3 ATR and from bar entry+4
//   (round-5 semantics, kept for parity); 3-ATR close stop; no cap. F-04L = F-04 under r6 fills. F-01L = F-01 (low20 | ma) the same.
//   H2-05 = 1/3 at +3 ATR, 1/3 exits on close < SMA20, 1/3 runner low20 | choch | ma | mb (r5 cfg, no cap).
// Trend state at bar i (as of the bar's date, r5 asOf): EGX30 close > its SMA50 (strict) AND EGX100 breadth (share above own SMA50)
//   >= X%. Unmeasurable breadth (< 10 stocks) or no SMA50 -> trend false. "At entry" = at the signal bar (the close that triggers
//   the next-open entry).
// Family T (12 variants): trend at entry -> the trade is managed as F-04; else as an H2 trade. X in {40, 50, 60}; static / dynamic.
//   The protocol names the non-trend management "H2-05" and describes it as "1/3 at +3 ATR, 1/3 on SMA20, 1/3 on CHoCH or breadth".
//   H2-05's real runner is low20|choch|ma|mb, so both readings are run, declared here before any result: tail a = H2-05 exactly;
//   tail b = H2 with runner choch | mb. (12 = 2 tails x 3 X x static/dynamic.)
//   Dynamic: in a trade that started in trend (full hold), the first close at which the trend state is false switches it: from the
//   next bar, 1/3 is banked at entry + 3 ATR on the next bar whose high clears the buffered level (if the trade has not yet been
//   activated, that is the activation bar itself); the other 2/3 keep F-04's runner. If the runner exits before that touch, the
//   unbanked third exits with it. Same-bar order: stop first (pessimistic), then the bank touch, then the runner.
// Family E (8 variants): only while the trend state (at that bar) is false; on bar k with k - entryBar <= N (N in {5, 10}), and no
//   bar entryBar+1..k has had a high >= entry + 1.5 ATR (ATR of the signal bar, as the stop): E1 close < entry - 1.5 ATR;
//   E2 ICT internal bearish CHoCH state at k. Exit the whole position at the next open. Checked after the stop and the +3 ATR
//   activation test on that bar (a bar that activates has reached +1.5 ATR anyway).
//   E01-E04 = {E1, E2} x {5, 10} on F-04L with trend X = 50 (F-04L has no X; the middle value is fixed here).
//   E05-E08 = the same four rules on the BEST T variant of the training window, with that variant's X.
// Family C (1 variant): C01 = the best T variant + the rule of the best E variant (best among E01-E08), same window. It can
//   coincide with one of E05-E08; that is harmless for a max.
// Variants in the log: T 12 + E 8 + C 1 = 21 of the cap of 30.
// Selection (protocol): for test year Y the training rows of every variant are its trades CLOSED before Y-01-01 (close-date cut:
//   no price from Y onwards). Score = sized CAGR; eligible only if the sized max DD is not deeper than ONE's on the same training
//   rows by more than 2 pts. Best T / best E = the eligible one with the highest score (if none is eligible: the highest score,
//   used only to define the E05-E08 / C01 slots, which must still be eligible themselves). Pick = the eligible slot with the
//   highest score among the 21; ties -> the earlier slot; nothing eligible -> F-04L. Training sized sim from 2001-01-01 (all data;
//   the same start for every variant, so it does not change the ranking).
// Walk-forward record: test years 2008..2026 (19). Year Y takes the trades of pick(Y) OPENED (signal date) in Y. Across a year
//   boundary a trade is dropped if the same stock's previous record trade closes on or after its signal date (the stock is busy).
//   ONE's record = ONE's trades opened 2008..2026 (no selection).
// Sized sim: rd-audit eqSim, 1% risk at the initial stop, 10 slots, 1x gross (noLev); record from 2008-01-01. Year Y's sized return
//   and DD = eqSim on that year's record trades alone, starting at 1.0 on Y-01-01 (trades closing after Y count in full).
// Gate (protocol, record vs ONE's record, r6 fills):
//   1 sized CAGR higher AND net higher AND net w/o top 5% of winners higher;
//   2 sized max DD not deeper by more than 2 pts AND longest losing streak <= ONE's + 2;
//   3 median win >= |median loss| AND total loss not worse AND average loser not worse;
//   4 in >= 12 of the 19 years, the year's sized DD is not worse than ONE's by more than 3 pts.
//   PASS = 1-4. PROMISING = 1 and 3 met, and every missed item among 2 / 4 is missed by a small margin: item 2 with the streak part
//   met and the DD at most 2 pts beyond its allowance (<= 4 pts deeper); item 4 with >= 10 years. Else FAIL.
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
import { eqSim } from './rd-audit.mjs';
import { mz, HEAD, plain, cmp } from './r4-exit-intel.mjs';
import { asOf, buildMarket, ctx, runH, variantsHF, ONE_H, describe as describeH, streakAt } from './r5-hybrid.mjs';

const COMM = 0.30, MKT = new Set(['ma', 'mb']);
export const TRAIN_FROM = '2001-01-01', WF_FROM = '2008-01-01';
export const YEARS = Array.from({ length: 19 }, (_, k) => 2008 + k);
export const CAP = 30;

// ---- configs -------------------------------------------------------------------------------------------------------------------
const HF = Object.fromEntries(variantsHF().map((v) => [v.id, v.cfg]));
export const F04 = Object.freeze({ ...HF['F-04'] });
export const F01 = Object.freeze({ ...HF['F-01'] });
export const H205 = Object.freeze({ ...HF['H2-05'] });
export const H2CM = Object.freeze({ ...H205, runner: ['choch', 'mb'] });
// model: { hold: legCfg, other: legCfg | null, x: trend threshold | null, dyn: bool, early: { rule, n, x } | null }
export const M = (hold, extra = {}) => ({ hold, other: null, x: null, dyn: false, early: null, ...extra });
export const ONE_M = M(ONE_H), F04_M = M(F04), F01_M = M(F01);
export const TVARS = (() => {
  const out = []; let k = 0;
  for (const [tail, other] of [['a', H205], ['b', H2CM]]) for (const x of [40, 50, 60]) for (const dyn of [false, true])
    out.push({ id: `T${String(++k).padStart(2, '0')}`, fam: 'T', tail, model: M(F04, { other, x, dyn }) });
  return out;
})();
export const ERULES = [['E1', 5], ['E1', 10], ['E2', 5], ['E2', 10]].map(([rule, n]) => ({ key: `${rule}-${n}`, rule, n }));
export const withE = (model, er, x) => ({ ...model, early: { rule: er.rule, n: er.n, x } });
export const SLOTS = [...TVARS.map((t) => t.id), 'E01', 'E02', 'E03', 'E04', 'E05', 'E06', 'E07', 'E08', 'C01'];
if (SLOTS.length > CAP) throw new Error('variant cap exceeded');
// every concrete model the walk-forward can need: F-04L, the 12 T, E on F-04L, E on every T
export function concreteModels() {
  const m = { ONE: ONE_M, F04L: F04_M, F01L: F01_M };
  for (const t of TVARS) m[t.id] = t.model;
  for (const er of ERULES) { m[`F04L+${er.key}`] = withE(F04_M, er, 50); for (const t of TVARS) m[`${t.id}+${er.key}`] = withE(t.model, er, t.model.x); }
  return m;
}
export function describeM(mo) {
  let s = mo.other ? `trend(EGX30>SMA50 & breadth≥${mo.x}%) ? F-04 : ${mo.other === H205 || mo.other.runner.length === 4 ? 'H2-05' : 'H2 (choch|mb)'}${mo.dyn ? ', dynamic' : ''}`
    : mo.hold === ONE_H ? 'ONE' : describeH(mo.hold);
  if (mo.early) s += `; ${mo.early.rule} N=${mo.early.n} (trend X ${mo.early.x})`;
  return s;
}

// ---- trend state ---------------------------------------------------------------------------------------------------------------
export function trendSeries(bars, Mk) {
  const n = bars.length, up = new Uint8Array(n), br = new Float64Array(n).fill(NaN);
  for (let i = 0; i < n; i++) {
    const d = bars[i].date, k = asOf(Mk.IX.dates, d), kb = asOf(Mk.BR.dates, d);
    up[i] = k >= 0 && Number.isFinite(Mk.IX.s50[k]) && Mk.IX.c[k] > Mk.IX.s50[k] ? 1 : 0;
    if (kb >= 0) br[i] = Mk.BR.b50[kb];
  }
  return { up, br };
}
export const trendAt = (tr, i, x) => tr.up[i] === 1 && tr.br[i] >= x;
export function ctx6(S, Mk) { const X = ctx(S, Mk); X.T = {}; for (const s of S.symbols) X.T[s] = trendSeries(S.bars[s], Mk); return X; }

// ---- simulator -----------------------------------------------------------------------------------------------------------------
export const FILLS6 = {
  base: {},
  same: { nextOpen: true, slip: true, tgtBuf: true },
  r6: { nextOpen: true, slip: true, tgtBuf: true, mktNext: true },
  r6all: { nextOpen: true, slip: true, tgtBuf: true, mktNext: true, allNext: true },
};
export function simR6(sym, p, ict, d, tr, model, opt = {}) {
  const C = p.C, H = p.H, O = p.O, n = C.length, hi = p.hiN[120], allNext = !!opt.allNext, mktNext = !!opt.mktNext;
  const slip = opt.slip ? slipFor(sym) / 100 : 0, tick = opt.mintick ?? 0.01, buf = (x) => (opt.tgtBuf ? x + Math.max(tick, 0.001 * x) : x);
  const boHit = (k) => k >= 2 && C[k] > hi[k - 1] && C[k - 1] <= hi[k - 2];
  const signal = (i) => (boHit(i) ? 'BO' : ict?.PB?.has(i) ? 'PB' : ict?.TR?.has(i) ? 'TR' : null);
  const exitAt = (i0, e, a, sd, c, dynX, early) => {
    if (c.stop && c.stop !== 'atr') throw new Error('only the 3-ATR stop is used in round 6');
    const N = c.cap == null ? Infinity : c.cap;
    const runLabel = c.runner.length === 1 && c.runner[0] === 'sma20' ? 'Trail' : 'Runner';
    const sDet = c.runner.filter((k) => !MKT.has(k)), mDet = c.runner.filter((k) => MKT.has(k));
    let stp = e - sd, act = -1, banked = 0, acc = 0, pw = 0, pwhy = '', last = '';
    let wb = c.partial === 'p3' ? 1 / 3 : 0;
    const wMid = c.mid ? 1 / 3 : 0;
    let wRun = 1 - wb - wMid, mid = wMid > 0 ? 1 : 0, run = 1, bankDue = 0, reached = false, switched = false;
    const actLvl = e + 3 * a, actHit = buf(actLvl), eLvl = e + 1.5 * a, qx = [];
    const held = () => mid * wMid + run * wRun + bankDue;
    const doneWhy = () => 'Target, then ' + (c.mid ? (last === 'SMA20' ? 'SMA20 last' : 'Runner last') : last);
    const sw = (i) => {
      if (dynX == null || switched || run !== 1 || pw > 0 || trendAt(tr, i, dynX)) return;
      switched = true; wRun = 2 / 3;
      if (act < 0) wb = 1 / 3; else bankDue = 1 / 3;
    };
    for (let i = i0 + 1; i < n; i++) {
      if (pw > 0) { // orders placed at the previous close fill at this open
        if (act < 0) return { j: i, price: O[i], reason: pwhy, qx };
        acc += pw * O[i]; pw = 0;
        if (held() === 0) return { j: i, price: banked + acc, tBar: act, reason: pwhy, qx };
      }
      if (i > i0 + N) return null; // unreachable: everything exits at the cap bar
      if (act < 0) {
        if (H[i] >= eLvl) reached = true;
        if (C[i] <= stp) { if (allNext) { pw = 1; pwhy = 'Stop'; continue; } return { j: i, price: C[i], reason: 'Stop', qx }; }
        if (H[i] >= actHit) {
          act = i; banked = wb * actLvl;
          if (i === i0 + N) {
            if (allNext) { mid = 0; run = 0; pw = wMid + wRun; pwhy = 'Target, then Time'; continue; }
            return { j: i, price: banked + (wMid + wRun) * C[i], tBar: i, reason: 'Target, then Time', qx };
          }
          sw(i);
          continue;
        }
        if (early && i - i0 <= early.n && !reached && !trendAt(tr, i, early.x) && (early.rule === 'E1' ? C[i] < e - 1.5 * a : d.st.choch[i] === 1)) {
          pw = 1; pwhy = 'Early'; continue;
        }
        if (i === i0 + N) { if (allNext) { pw = 1; pwhy = 'Time'; continue; } return { j: i, price: C[i], reason: 'Time', qx }; }
        sw(i);
        continue;
      }
      // order as simH: stop first, then the bank touch (dynamic), then the SMA20 / runner legs, then the cap
      if (C[i] <= stp) {
        const why = 'Target, then ' + (stp > e ? 'Lock' : 'Stop');
        if (allNext) { pw += held(); mid = 0; run = 0; bankDue = 0; pwhy = why; continue; }
        return { j: i, price: banked + acc + held() * C[i], tBar: act, reason: why, qx };
      }
      if (bankDue && H[i] >= actHit) { banked += bankDue * actLvl; bankDue = 0; }
      if (i > i0 + 3) {
        if (mid && C[i] < p.sma20[i]) { mid = 0; last = 'SMA20'; qx.push(i); if (allNext) pw += wMid; else acc += wMid * C[i]; }
        if (run) {
          const s = sDet.some((k) => d.st[k][i]), m = mDet.some((k) => d.st[k][i]);
          if (s || m) {
            const w = wRun + bankDue; run = 0; bankDue = 0; last = runLabel; qx.push(i);
            if (allNext || (mktNext && m && !s)) pw += w; else acc += w * C[i];
          }
        }
        if (!mid && !run && !bankDue) {
          if (pw > 0) { pwhy = doneWhy(); continue; }
          return { j: i, price: banked + acc, tBar: act, reason: doneWhy(), qx };
        }
      }
      if (i === i0 + N) {
        const w = held(); mid = 0; run = 0; bankDue = 0;
        if (!allNext && pw === 0) return { j: i, price: banked + acc + w * C[i], tBar: act, reason: 'Target, then Time', qx };
        if (allNext) pw += w; else acc += w * C[i];
        pwhy = 'Target, then Time'; continue;
      }
      if (c.lock && C[i] >= e + 3 * sd) stp = Math.max(stp, e + sd);
      sw(i);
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
    const trend0 = model.x != null && trendAt(tr, i, model.x);
    const c = model.other && !trend0 ? model.other : model.hold;
    const dynX = model.dyn && model.other && trend0 ? model.x : null;
    const sd = 3 * a, x = exitAt(i, e, a, sd, c, dynX, model.early);
    if (!x) continue;
    busyUntil = x.j;
    const pnl = 100 * ((x.price * (1 - slip)) / (e * (1 + slip)) - 1) - COMM, stopPct = 100 * sd / e;
    rows.push({ sym, open: p.bars[i].date, close: p.bars[x.j].date, t: p.bars[i].time, pnl, R: pnl / stopPct, stopPct, bars: x.j - i, src,
      reason: x.reason, targetHit: x.tBar !== undefined, openIdx: i, closeIdx: x.j, qx: x.qx, mode: model.other ? (trend0 ? 'hold' : 'h2') : 'base' });
  }
  return rows;
}
export function run6(S, X, model, fills = 'r6', liq = false) {
  const rows = [];
  for (const s of S.symbols) for (const r of simR6(s, X.prep[s], X.ict[s], X.D[s], X.T[s], model, { mintick: S.meta[s]?.mintick ?? 0.01, ...FILLS6[fills] }))
    if (!spansJump(X.jumps, r) && (!liq || liquidAt(S.bars[s], r.openIdx))) rows.push(r);
  return rows;
}

// ---- walk-forward ----------------------------------------------------------------------------------------------------------------
const yOf = (r) => +r.open.slice(0, 4);
export const trainRows = (rows, Y) => rows.filter((r) => r.close < `${Y}-01-01`);
const simOf = (rows, from) => (rows.length ? eqSim(rows, { risk: 0.01, maxPos: 10, noLev: true, from }) : { cagr: 0, dd: 0, final: 1 });
// rowsOf(concreteId) -> rows (r6 fills, combined universe). Returns the year's picks and every slot's training score.
export function selectYear(Y, rowsOf) {
  const cache = new Map();
  const score = (id) => { if (!cache.has(id)) { const s = simOf(trainRows(rowsOf(id), Y), TRAIN_FROM); cache.set(id, { id, cagr: s.cagr, dd: s.dd }); } return cache.get(id); };
  const one = score('ONE'), elig = (s) => s.dd >= one.dd - 2;
  const best = (ids) => { const sc = ids.map(score), e = sc.filter(elig), pool = e.length ? e : sc; return pool.reduce((b, s) => (s.cagr > b.cagr ? s : b), pool[0]); };
  const bestT = best(TVARS.map((t) => t.id)).id;
  const slot = { };
  for (const t of TVARS) slot[t.id] = t.id;
  ERULES.forEach((er, k) => { slot[`E0${k + 1}`] = `F04L+${er.key}`; slot[`E0${k + 5}`] = `${bestT}+${er.key}`; });
  const bestE = best(['E01', 'E02', 'E03', 'E04', 'E05', 'E06', 'E07', 'E08'].map((k) => slot[k])).id, bestRule = bestE.split('+')[1];
  slot.C01 = `${bestT}+${bestRule}`;
  const scores = SLOTS.map((k) => ({ slot: k, ...score(slot[k]), eligible: elig(score(slot[k])) }));
  const el = scores.filter((s) => s.eligible);
  const top = el.reduce((b, s) => (!b || s.cagr > b.cagr ? s : b), null);
  return { Y, one, bestT, bestE, slot, scores, pickSlot: top ? top.slot : 'F04L', pick: top ? top.id : 'F04L', fallback: !top };
}
export function chain(picks, rowsOf) {
  const out = [], lastClose = new Map();
  for (const pk of picks) {
    const rows = rowsOf(pk.pick).filter((r) => yOf(r) === pk.Y).sort((a, b) => a.t - b.t || (a.sym < b.sym ? -1 : 1));
    for (const r of rows) { const lc = lastClose.get(r.sym); if (lc && r.open <= lc) continue; out.push({ ...r, wfYear: pk.Y, wfPick: pk.pick }); lastClose.set(r.sym, r.close); }
  }
  return out;
}
export function yearly(rows) {
  const o = {};
  for (const Y of YEARS) { const a = rows.filter((r) => yOf(r) === Y), s = simOf(a, `${Y}-01-01`); o[Y] = { n: a.length, ret: 100 * (s.final - 1), dd: s.dd, net: a.reduce((x, r) => x + r.pnl, 0), wr: a.length ? 100 * a.filter((r) => r.pnl > 0).length / a.length : 0 }; }
  return o;
}

// ---- gate ---------------------------------------------------------------------------------------------------------------------------
export const RULES6 = { g1: '1 sized CAGR, net, net w/o top 5% higher', g2: '2 sized DD ≤ 2 pts deeper, streak ≤ ONE + 2', g3: '3 med win ≥ |med loss|, total loss & avg loser not worse', g4: '4 ≥ 12 of 19 years: year DD ≤ 3 pts worse' };
export function gate6(b, v, yb, yv) {
  const yearsOk = YEARS.filter((Y) => yv[Y].dd >= yb[Y].dd - 3).length;
  const st = v.streak <= b.streak + 2;
  const g = {
    g1: v.sim.cagr > b.sim.cagr && v.net > b.net && v.top5 > b.top5,
    g2: v.sim.dd >= b.sim.dd - 2 && st,
    g3: v.medWin >= Math.abs(v.medLoss) && v.loss >= b.loss && v.avgLoss >= b.avgLoss,
    g4: yearsOk >= 12,
    yearsOk,
  };
  const small2 = g.g2 || (st && v.sim.dd >= b.sim.dd - 4), small4 = g.g4 || yearsOk >= 10;
  g.verdict = g.g1 && g.g2 && g.g3 && g.g4 ? 'PASS' : g.g1 && g.g3 && small2 && small4 ? 'PROMISING' : 'FAIL';
  return g;
}

// ---- formatting ---------------------------------------------------------------------------------------------------------------------
const fi = (x) => Math.round(x).toLocaleString('en-US');
const sg = (x, d = 0) => (x >= 0 ? '+' : '-') + (d ? Math.abs(x).toFixed(d) : fi(Math.abs(x)));
const yn = (x) => (x ? '✅' : '❌');
const keyOf = (r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(9)}`;
export function parity(a, b) { const A = new Set(a.map(keyOf)), B = new Set(b.map(keyOf)); return [...A].filter((k) => !B.has(k)).length + [...B].filter((k) => !A.has(k)).length; }

// ---- steps ----------------------------------------------------------------------------------------------------------------------------
function load(args) {
  const dataDir = path.resolve(args.data || 'data/egx-div'), extraDir = path.resolve(args.extra || path.join(path.dirname(dataDir), 'egx-div-extra'));
  const U = loadEgx100(dataDir), Mk = buildMarket(U), X = ctx6(U, Mk);
  const E = loadList(splitExtra(extraDir).open, extraDir, dataDir), XE = ctx6(E, Mk);
  const both = U.symbols.filter((s) => E.symbols.includes(s)); if (both.length) throw new Error('EGX100 and extras overlap: ' + both);
  return { U, X, E, XE, Mk, dataDir, extraDir };
}
const runBoth = (L, model, fills) => ({ egx: run6(L.U, L.X, model, fills), ext: run6(L.E, L.XE, model, fills, true) });
const sets = (R) => ({ 'EGX100 all years': [R.egx, undefined], 'EGX100 opened 2020+': [R.egx.filter((r) => r.open >= CUT), CUT],
  'Extras (96 OPEN, liquid) all years': [R.ext, undefined], 'Combined, opened 2008+ (walk-forward window)': [[...R.egx, ...R.ext].filter((r) => r.open >= WF_FROM), WF_FROM] });

function stepBaseline(L, o) {
  const J = { parity: {}, sets: {} };
  o('## 1. Parity and reproduction', '');
  for (const fl of ['base', 'same']) {
    const ref = runSet(L.U, L.X, DEFAULT, fl === 'base' ? {} : FILLS6.same).rows, mine = run6(L.U, L.X, ONE_M, fl), mine6 = run6(L.U, L.X, ONE_M, fl === 'base' ? 'base' : 'r6');
    const d1 = parity(ref, mine), d2 = parity(ref, mine6), m = met(ref);
    J.parity['ONE ' + fl] = { n: ref.length, d1, d2 };
    o(`- ONE, ${fl === 'base' ? 'base' : 'real'} fills: simOne ${fi(ref.length)} trades (WR ${m.wr.toFixed(1)}%, PF ${m.pf.toFixed(2)}); simR6(ONE) ${fl === 'base' ? '' : 'same-close and r6 fills: '}${d1}${fl === 'base' ? '' : ' / ' + d2} differ: **${d1 + d2 ? 'DIFFERENT' : 'identical'}**.`);
    if (d1 + d2) throw new Error('ONE parity failed');
  }
  for (const [id, cfg, mo] of [['F-04', F04, F04_M], ['F-01', F01, F01_M], ['H2-05', H205, M(H205)]]) {
    const a = runH(L.U, L.X, cfg, 'real'), b = run6(L.U, L.X, mo, 'same'), a2 = runH(L.E, L.XE, cfg, 'real', true), b2 = run6(L.E, L.XE, mo, 'same', true);
    const dd = parity(a, b) + parity(a2, b2); J.parity[id] = { n: a.length + a2.length, diff: dd };
    o(`- ${id}, same-close fills: r5 simH ${fi(a.length)} + ${fi(a2.length)} (extras) trades; simR6 ${dd} differ: **${dd ? 'DIFFERENT' : 'identical'}**.`);
    if (dd) throw new Error(id + ' parity failed');
  }
  const f4 = runBoth(L, F04_M, 'same'), c1 = mz(f4.egx.filter((r) => r.open >= CUT), CUT), c2 = mz(f4.ext);
  o('', `Round-5 published (info-confirm, real fills): F-04 CONFIRM-1 1,393 trades, sized 26.0% / −20.6%; CONFIRM-2 sized 14.7%. Here: CONFIRM-1 ${fi(c1.n)} trades, sized ${c1.sim.cagr.toFixed(1)}% / ${c1.sim.dd.toFixed(1)}%; CONFIRM-2 ${fi(c2.n)} trades, sized ${c2.sim.cagr.toFixed(1)}% / ${c2.sim.dd.toFixed(1)}%.`, '');
  J.repro = { c1: { n: c1.n, cagr: c1.sim.cagr, dd: c1.sim.dd }, c2: { n: c2.n, cagr: c2.sim.cagr, dd: c2.sim.dd } };
  o('## 2. Baselines under the round-6 fills (r6 = market exits at the next open; the gate fills)', '',
    'same = round 5 (every exit at the signal close); r6all = every exit at the next open (report only). ONE has no market exit, so ONE r6 = ONE same.', '');
  const runs = { 'ONE (r6)': runBoth(L, ONE_M, 'r6'), 'ONE (r6all)': runBoth(L, ONE_M, 'r6all'), 'F-04 (same)': f4, 'F-04L (r6)': runBoth(L, F04_M, 'r6'), 'F-04 (r6all)': runBoth(L, F04_M, 'r6all'),
    'F-01 (same)': runBoth(L, F01_M, 'same'), 'F-01L (r6)': runBoth(L, F01_M, 'r6'), 'F-01 (r6all)': runBoth(L, F01_M, 'r6all') };
  const setNames = Object.keys(sets(runs['ONE (r6)']));
  for (const sn of setNames) {
    o(`### ${sn}`, '', ...HEAD('ONE (r6) → model'));
    const [br, bf] = sets(runs['ONE (r6)'])[sn], b = mz(br, bf); o(plain('ONE (r6)', b));
    J.sets[sn] = { 'ONE (r6)': b };
    for (const [id, R] of Object.entries(runs)) { if (id === 'ONE (r6)') continue; const [rr, ff] = sets(R)[sn], v = mz(rr, ff); J.sets[sn][id] = v; o(cmp(id, b, v)); }
    o('');
  }
  o('### F-04: what the next-open market fill costs (r6 vs same-close)', '', '| Set | Net same → r6 | Net w/o top 5% | Sized CAGR / DD same → r6 | Trades with a market exit (r6) |', '|---|---|---|---|---|');
  for (const sn of setNames) {
    const a = J.sets[sn]['F-04 (same)'], b = J.sets[sn]['F-04L (r6)'], rr = sets(runs['F-04L (r6)'])[sn][0];
    const mk = rr.filter((r) => r.bars > 0 && r.reason === 'Target, then Runner' && r.qx?.length && r.closeIdx === r.qx[r.qx.length - 1] + 1).length;
    o(`| ${sn} | ${sg(a.net)}% → ${sg(b.net)}% | ${sg(a.top5)}% → ${sg(b.top5)}% | ${a.sim.cagr.toFixed(1)}% / ${a.sim.dd.toFixed(1)}% → ${b.sim.cagr.toFixed(1)}% / ${b.sim.dd.toFixed(1)}% | ${fi(mk)} of ${fi(rr.length)} |`);
  }
  o('');
  return J;
}

function stepWf(L, o, logPath) {
  const models = concreteModels(), cache = new Map();
  const rowsOf = (id, fills = 'r6') => { const k = id + '|' + fills; if (!cache.has(k)) { const R = runBoth(L, models[id], fills); cache.set(k, [...R.egx, ...R.ext]); } return cache.get(k); };
  const extSet = new Set(L.E.symbols);
  // per-variant per-year log (every concrete model)
  const log = {};
  for (const id of Object.keys(models)) log[id] = { describe: describeM(models[id]), years: yearly(rowsOf(id).filter((r) => r.open >= WF_FROM)) };
  // walk-forward picks
  const picks = YEARS.map((Y) => selectYear(Y, (id) => rowsOf(id)));
  const rec = chain(picks, (id) => rowsOf(id)), one = rowsOf('ONE').filter((r) => r.open >= WF_FROM && yOf(r) <= 2026), f4 = rowsOf('F04L').filter((r) => r.open >= WF_FROM);
  const mb = mz(one, WF_FROM), mv = mz(rec, WF_FROM), mf = mz(f4, WF_FROM), yb = yearly(one), yv = yearly(rec), yf = yearly(f4);
  const g = gate6(mb, mv, yb, yv), gf = gate6(mb, mf, yb, yf);
  if (logPath) fs.writeFileSync(logPath, JSON.stringify({ log, picks }, null, 1));
  o('## Walk-forward picks (each from trades CLOSED before the test year; r6 fills; combined universe)', '',
    '| Test year | ONE train DD | Best T | Best E | Pick (slot → model) | Train CAGR / DD of pick | Eligible slots |', '|---|---|---|---|---|---|---|');
  for (const pk of picks) {
    const ps = pk.scores.find((s) => s.slot === pk.pickSlot);
    o(`| ${pk.Y} | ${pk.one.dd.toFixed(1)}% | ${pk.bestT} | ${pk.bestE} | ${pk.fallback ? 'none eligible → F04L' : `${pk.pickSlot} → ${pk.pick}`} | ${ps ? `${ps.cagr.toFixed(1)}% / ${ps.dd.toFixed(1)}%` : '—'} | ${pk.scores.filter((s) => s.eligible).length} / ${SLOTS.length} |`);
  }
  o('', '## Per-year table (sized: 1% risk, 10 slots, 1×; each year starts at 1.0)', '', '| Year | ONE ret / DD | Pick ret / DD | F-04L ret / DD | Pick DD ≤ ONE + 3? | Pick |', '|---|---|---|---|---|---|');
  for (const Y of YEARS) o(`| ${Y} | ${sg(yb[Y].ret, 1)}% / ${yb[Y].dd.toFixed(1)}% | ${sg(yv[Y].ret, 1)}% / ${yv[Y].dd.toFixed(1)}% | ${sg(yf[Y].ret, 1)}% / ${yf[Y].dd.toFixed(1)}% | ${yn(yv[Y].dd >= yb[Y].dd - 3)} | ${picks.find((p) => p.Y === Y).pick} |`);
  o('', '## Full metrics, 2008–2026, r6 fills', '', ...HEAD('ONE → model'), plain('ONE (record)', mb), cmp('Walk-forward pick (record)', mb, mv), cmp('F-04L (no selection)', mb, mf), '');
  const split = (f, from) => [mz(one.filter(f), from), mz(rec.filter(f), from), mz(f4.filter(f), from)];
  const S = { '2020+ (opened)': split((r) => r.open >= CUT, CUT), 'Extras only (96 OPEN, liquid)': split((r) => extSet.has(r.sym), WF_FROM), 'EGX100 only': split((r) => !extSet.has(r.sym), WF_FROM) };
  for (const [k, [a, b, c]] of Object.entries(S)) o(`### ${k}`, '', ...HEAD('ONE → model'), plain('ONE', a), cmp('Walk-forward pick', a, b), cmp('F-04L', a, c), '');
  o('## Gate (record vs ONE record, r6 fills, 2008–2026)', '', `| Model | ${Object.values(RULES6).join(' | ')} | Years ok | Verdict |`, '|---|' + '---|'.repeat(6));
  o(`| Walk-forward pick | ${['g1', 'g2', 'g3', 'g4'].map((k) => yn(g[k])).join(' | ')} | ${g.yearsOk}/19 | **${g.verdict}** |`);
  o(`| F-04L (information, no selection) | ${['g1', 'g2', 'g3', 'g4'].map((k) => yn(gf[k])).join(' | ')} | ${gf.yearsOk}/19 | ${gf.verdict} |`, '');
  // information: the same picks under r6all fills
  const recA = chain(picks, (id) => rowsOf(id, 'r6all')), oneA = rowsOf('ONE', 'r6all').filter((r) => r.open >= WF_FROM);
  const ma = mz(oneA, WF_FROM), va = mz(recA, WF_FROM), ga = gate6(ma, va, yearly(oneA), yearly(recA));
  o('### Information: the same picks with every exit at the next open (r6all)', '', ...HEAD('ONE → model'), plain('ONE (r6all)', ma), cmp('Walk-forward pick (r6all)', ma, va), '',
    `Gate items under r6all (information): ${['g1', 'g2', 'g3', 'g4'].map((k) => `${k} ${yn(ga[k])}`).join(', ')}, years ok ${ga.yearsOk}/19 → ${ga.verdict}.`, '');
  // per-variant per-year log, fixed slots
  o('## Per-variant per-year log (r6 fills; sized return / DD of trades opened that year; every concrete model is in the JSON log)', '');
  const ids = ['ONE', 'F04L', 'F01L', ...TVARS.map((t) => t.id), ...ERULES.map((er) => `F04L+${er.key}`)];
  o('| Model | ' + YEARS.join(' | ') + ' |', '|---|' + '---|'.repeat(YEARS.length));
  for (const id of ids) o(`| ${id} | ` + YEARS.map((Y) => `${sg(log[id].years[Y].ret, 0)} / ${log[id].years[Y].dd.toFixed(0)}`).join(' | ') + ' |');
  o('', 'Models: ' + ids.map((id) => `${id} = ${log[id].describe}`).join('; ') + '.', '');
  // whole-period metrics of every fixed slot (information; selection never used these)
  o('## Whole-window metrics of each fixed model, 2008–2026 (information; hindsight, NOT a selection)', '', ...HEAD('ONE → model'), plain('ONE', mb));
  for (const id of ids.slice(1)) o(cmp(id, mb, mz(rowsOf(id).filter((r) => r.open >= WF_FROM), WF_FROM)));
  o('');
  const mix = {}; for (const r of rec) { const k = r.mode; mix[k] = (mix[k] || 0) + 1; }
  o(`Record trade modes: ${Object.entries(mix).map(([k, v]) => `${k} ${v}`).join(', ')}. Record exit reasons: ${Object.entries(rec.reduce((a, r) => ((a[r.reason] = (a[r.reason] || 0) + 1), a), {})).map(([k, v]) => `${k} ${v}`).join('; ')}.`, '');
  // information only, added after the first wf run was read (no rule, variant or selection change): where each longest losing run sits
  const sa = (rows) => { const s = streakAt(rows); return `${s.n} (entries ${s.from} → ${s.to})`; };
  o(`Longest losing run (entry order; information): ONE ${sa(one)}; record ${sa(rec)}; F-04L ${sa(f4)}.`, '');
  return { picks: picks.map((p) => ({ Y: p.Y, pick: p.pick, slot: p.pickSlot, bestT: p.bestT, bestE: p.bestE, fallback: p.fallback, oneTrainDd: p.one.dd })), one: mb, rec: mv, f04l: mf, yb, yv, yf, gate: g, gateF04L: gf, splits: S, r6all: { one: ma, rec: va, gate: ga } };
}

// EXAM entry point (coordinator only): the walk-forward record's last pick and F-04L vs ONE on the EXAM stocks. Never run here.
function stepExam(L, o, args) {
  if (!args['confirm-exam']) throw new Error('EXAM is run once by the coordinator: add --confirm-exam');
  const S = loadList(splitExtra(L.extraDir).exam, L.extraDir, L.dataDir), XS = ctx6(S, L.Mk), id = args.model || 'F04L', mo = concreteModels()[id];
  if (!mo) throw new Error('unknown --model ' + id);
  const b = mz(run6(S, XS, ONE_M, 'r6', true)), v = mz(run6(S, XS, mo, 'r6', true));
  o(`## EXAM: ${id} vs ONE on ${S.symbols.length} stocks, r6 fills, liquid entries`, '', ...HEAD('ONE → ' + id), plain('ONE', b), cmp(id, b, v), '');
  return { b, v };
}

function main() {
  const args = parseArgs(), t0 = Date.now(), Lo = [], o = (...s) => Lo.push(...(s.length ? s : ['']));
  const step = args.step || 'baseline';
  const L = load(args);
  o(`<!-- r6-f04.mjs --step ${step} | ${L.U.symbols.length} EGX100 + ${L.E.symbols.length} OPEN extra stocks -->`, '');
  const J = args.exam ? stepExam(L, o, args) : step === 'baseline' ? stepBaseline(L, o) : step === 'wf' ? stepWf(L, o, args.log) : (() => { throw new Error('unknown --step'); })();
  o(`<!-- run time ${((Date.now() - t0) / 1000).toFixed(0)} s -->`);
  const text = Lo.join('\n');
  if (args.out) fs.writeFileSync(args.out, text + '\n');
  if (args.json) fs.writeFileSync(args.json, JSON.stringify(J, null, 1));
  process.stdout.write(text + '\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) main();
