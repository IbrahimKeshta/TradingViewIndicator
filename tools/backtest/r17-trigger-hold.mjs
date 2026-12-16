// Round 17 "a fresh ONE trigger inside an open ONE trade = keep holding" (protocol docs/backtests/2026-12-16-r17-trigger-hold-protocol.md,
// commit a26bbb1). Research only: Pine, ThndrX and the shipped model are not touched. EXAM stocks are never loaded by the researcher.
//
//   node tools/backtest/r17-trigger-hold.mjs --data <egx-div> --extra <egx-div-extra> --step parity    [--out f.md] [--json f.json] [--cut YYYY-MM-DD]
//   node tools/backtest/r17-trigger-hold.mjs --data <egx-div> --extra <egx-div-extra> --step phasea    [--out f.md] [--json f.json]
//   node tools/backtest/r17-trigger-hold.mjs --data <egx-div> --extra <egx-div-extra> --step log       [--out f.md] [--json f.json]
//   node tools/backtest/r17-trigger-hold.mjs --data <egx-div> --extra <egx-div-extra> --step wf        [--out f.md] [--json f.json] [--cut YYYY-MM-DD]
//   node tools/backtest/r17-trigger-hold.mjs --data <egx-div> --extra <egx-div-extra> --step synthetic [--models id,id] [--out f.md] [--json f.json]
//   node tools/backtest/r17-trigger-hold.mjs ... --exam --confirm-exam --model <id>   # coordinator only; never run by the researcher
//   --cut YYYY-MM-DD truncates every bar series (stocks, EGX30, EGX70) at that date before anything is computed (truncation test).
//
// ---- Operational definitions, written and committed before any round-17 result was read ----------------------------------------------
// Universe, fills, record: rounds 6-15 unchanged. EGX100 + the 96 OPEN extras (point-in-time liquid entries: liquidAt at the signal bar);
//   signal = ONE's (r9 signalAt: BO > PB > TR, ATR/close >= 0.5%, volume, next open > 0); entry next open O[i+1]; slippage 0.1% EGX30 /
//   0.2% others per side; commission 0.30% per round trip; ATR = the repo ATR (14-bar SMA of true range, p.atr). A trade spanning an
//   unadjusted restructuring, illiquid at entry, or still open at the data end is dropped (as ONE).
// ONE's exits (exit12 / ONE_K, copied into exit17 with the same float expressions): 3-ATR stop on the close (stop = fill - 3 x ATR[signal]);
//   1/3 at +3 ATR when the high clears it by max(tick, 0.1%); the rest exits on a close below SMA20 from bar signal+4 (after the target);
//   120-bar cap (bar signal + 120, before or after the target).
// Trigger (the hold source): a ONE signal (signalAt) on the SAME stock at bar j with j > entry bar (j >= signal + 2) and j <= the current
//   bar i (causal: the trigger is known at the close of j and every exit decision is taken at a close). Trust on bar j:
//     T0 any trigger; TB only BO triggers (signalAt source 'BO'); TA Astra long score (astraSeries, script defaults, rounds 13-15) >= 70 on j.
//   A hold is ACTIVE on bar i if the latest qualifying trigger j satisfies i - j <= k.
// Scopes (while a hold is active; the 3-ATR stop and the 1/3 partial are NEVER altered):
//   R    the SMA20 runner exit is suspended (only after the target, as the SMA20 exit itself); the runner resumes SMA20 when the hold expires
//        (the first non-hold bar with a close below SMA20 exits).
//   RC   as R, and the cap is extended: on every qualifying trigger j, cap = max(cap, j + k + 20) (the cap is a number that only grows;
//        it applies before and after the target, as ONE's cap; a trigger on the cap bar itself extends it). Causal: set at bar j.
//   H50  while a hold is active the runner trails SMA50 instead of SMA20 (exit on a close below SMA50 after the target); scope R
//        otherwise (no cap change), trust T0.
// Variants (cap 20, ids): `<scope>-<T>-k<k>` for scope R / RC x T0 / TB / TA x k 5 / 10 / 20 (18) + `H50-k10`, `H50-k20` (2) = 20.
//   Neighbours: adjacent k at the same scope / trust; the other scope (R <-> RC) at the same k / trust; H50 k10 <-> k20.
//   Families (win-size audit, controls): scope (R / RC / H50); a second audit by trust.
// Simulator (simStock17): ONE's busy logic: on a free bar i with a ONE signal, a trade with the variant's exit; busy until its exit bar.
//   A longer hold therefore blocks later ONE signals on the same stock (the variant's trade list can differ from ONE's; reported).
//   At the base setting (no hold) the trade list = ONE trade for trade (parity vs round-6 run6(ONE_M, 'r6'), asserted).
// Phase A (information; descriptive; may only DROP a scope or a trust condition; rule declared here):
//   On ONE's 2008-2026 record, for every SMA20 runner exit ('Target, then Trail') and every cap exit ('Time', 'Target, then Time') at bar x:
//   triggers j (signalAt, j >= signal + 2, j <= x) with x - j <= k for k = 5 / 10 / 20; groups: T0 (any), TB (a BO trigger), TA (a trigger
//   with Astra >= 70), source of the latest trigger (BO / PB / TR), and NO-TRIGGER exits (no trigger with x - j <= k).
//   After-exit measures (research/after-exit.mjs conventions, 60 bars, from the exit close C[x]; exits with x + 60 beyond the data end are
//   not measured): share reaching +10% before -10% (intraday high / low; same bar = reversal), +20% before -20%, median highest high;
//   "held to the next SMA20 exit": exit at the first bar > x with a close below SMA20 that follows a close at or above SMA20 (or at once if
//   C[x] is at or above SMA20), or a close at or below the trade's 3-ATR stop, cap 60 bars, return close-to-close vs C[x] (no costs);
//   "held to the next SMA50 exit": the first bar > x with a close below SMA50 or at or below the stop, cap 60 bars.
//   Random-day control: every 5th bar from bar 260, dates 2008-01-01..2026-12-31, same stocks, stop = C - 3 x ATR.
//   Item 3: trades with a trigger while not yet armed (j < target bar or no target), trades that ended before the target (Stop / Time)
//   with a trigger inside (the R rule cannot act on them), and the bars a hold adds per trade (the variant exit of the SAME trade vs ONE's,
//   no busy effects) per scope / trust / k.
//   DROP RULE (measures M1 = share +10% before -10%, M2 = median highest high, on SMA20 runner exits): a trust condition T is dropped iff
//   at every k (5, 10, 20) whose T-group has n >= 30, M1(T-group) <= M1(no-trigger runner exits at that k) AND M2(T-group) <= M2(no-trigger);
//   a T with no k at n >= 30 cannot be judged and is kept. Scope RC is dropped iff the same holds on cap exits with a T0 trigger vs cap exits
//   without one. If T0 is dropped, H50 (T0) is dropped with it. No other drop, no addition, no re-tuning.
// Streaks: entry order (signal time) and exit order (close date); alphabetical ties AND the mean of 20 shuffled tie orders (r14 streakShuf,
//   seeds 14701..14720). Sized = eqSim12 1% risk / 10 slots / 1x (noLev), shuffle mean of 20 tie orders (shuf12, seeds 9001..9020); the
//   8-slot book = the same with 8 slots.
// Record = trades opened 2008-01-01..2026-12-31.
// Selection (per test year Y; training rows = trades CLOSED before Y-01-01, from 2001; vs ONE on the same window):
//   qualifies(v): WR >= ONE's - 0.5; median win >= ONE's; loss per trade and average loser not worse (>=); mean shuffled entry-order streak
//   <= ONE's; summed net higher (strict); sized DD not deeper (>=); v's sized CAGR > ONE's AND every neighbour's > ONE's. Score = sized CAGR;
//   pick = the highest-scoring qualifying slot (ties: declared order). None -> ONE. 2008 IS FORCED TO ONE (asserted).
// Record: r6 chain (year Y takes pick(Y)'s trades opened in Y; a trade is skipped while an earlier record trade of the stock is open),
//   then canon() (engine order) before any tie-shuffled metric.
// Random-hold control (not selectable; 20 seeds): the same hold mechanics, triggered on random NON-trigger bars inside open trades, matched
//   per trade: for a trade with signal bar i0, m = the number of qualifying triggers the VARIANT's own trade at i0 used (j >= i0 + 2, up to
//   its exit) and jmax = the last of them (no variant trade at i0 -> m = 0, no hold). Eligible bars q in [i0 + 2, jmax]: no ONE signal,
//   bar quality as signalAt without the trigger (barOk), and for TA Astra >= 70 on q. Sequential sampling without replacement while the
//   trade is open: on each eligible bar a fake trigger fires with probability remaining-m / remaining-eligible (exactly m fire, uniform, if
//   the trade lives to jmax; fewer if it ends earlier: reported as fired / real). u = rng(170000 + 1000 x seed + stock index), causal.
//   Record control = the record chained with each picked year's control rows (ONE years stay ONE).
// Gate (record vs ONE record, 2008-2026; sized = shuffle mean of 20 tie orders for both):
//   1 net: summed net and net w/o top 5% higher AND sized CAGR higher (a gain <= 3 pts is labelled 'tie'; it passes item 1 only with the
//     two net lines);
//   2 win size: median win and average win higher (strict); 0-2% share (of all trades) not higher;
//   3 losses: loss per trade and average loser not worse; total loss not worse (>=);
//   4 drawdown: sized DD not deeper AND per-year sized DD >= ONE's - 2 in >= 15/19 years;
//   5 keep: WR >= ONE's - 0.5; mean shuffled streak, entry AND exit order, <= ONE's;
//   6 both periods (opened < 2020 / >= 2020) each keep items 2, 3 and 5;
//   7 controls: beats the record random-hold control on sized CAGR AND median win in >= 18/20 seeds; double costs (0.60%, 2x slippage,
//     same picks) reported; equal-count top-trade removal (k = ceil(5% x the larger count)) keeps the sized-CAGR lead; 8-slot book: the
//     sized-CAGR lead is kept (does not reverse item 1);
//   8 robustness: every picked year's pick had passing neighbours in its window AND each picked model qualified in >= 1 training window
//     ending <= 2017 (test year <= 2018).
//   PASS = 1-8. PROMISING = 2, 3 and 5 hold and each missed item among 1, 4, 6, 7, 8 is missed by the protocol's small margin: 1 CAGR >=
//   ONE's - 1 pt with both net lines higher; 4 DD >= ONE's - 1 pt and >= 13/19 years; 7 >= 16/20 seeds with equal count and 8-slot kept;
//   8 <= 2 picked years without passing neighbours and the pre-2018 test met; 6 has no stated margin. Else FAIL.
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
import { tables, slim, basic, shuffleBars, REC_TO } from './r9-stocks.mjs';
import { eqSim12, shuf12, yearly12 } from './r12-one-loss.mjs';
import { load13, equalCount13, readAstraRef } from './r13-entry-select.mjs';
import { streakShuf, metrics14 } from './r14-regime-gate.mjs';
import { sigOf, barOk, canon } from './r15-in-trade-adds.mjs';
import { astraSeries } from './research/astra/astra-check.mjs';

export const CAP = 20;
export const COMM = 0.30;
export const KS = [5, 10, 20], SCOPES = ['R', 'RC'], TRUSTS = ['T0', 'TB', 'TA'], H50K = [10, 20];
// Phase A decision (docs/backtests/2026-12-16-r17-phase-a.md): scopes / trust conditions dropped by the declared rule, with the reason.
export const DROPPED = new Map([]);
export const vid = (sc, t, k) => (sc === 'H50' ? `H50-k${k}` : `${sc}-${t}-k${k}`);
export const ALL_SLOTS = [...SCOPES.flatMap((s) => TRUSTS.flatMap((t) => KS.map((k) => vid(s, t, k)))), ...H50K.map((k) => vid('H50', 'T0', k))];
export function knobsOf(id) {
  if (id === 'ONE') return null;
  let m = /^(R|RC)-(T0|TB|TA)-k(\d+)$/.exec(id);
  if (m && KS.includes(+m[3])) return Object.freeze({ scope: m[1], T: m[2], k: +m[3] });
  m = /^H50-k(\d+)$/.exec(id);
  if (m && H50K.includes(+m[1])) return Object.freeze({ scope: 'H50', T: 'T0', k: +m[1] });
  throw new Error('unknown variant ' + id);
}
export const isDropped = (id) => { const kn = knobsOf(id); return DROPPED.has(kn.T) || (kn.scope !== 'H50' && DROPPED.has(kn.scope)); };
export const SLOTS = () => ALL_SLOTS.filter((id) => !isDropped(id));
export function neighbours(id) {
  if (id === 'ONE') return [];
  const { scope, T, k } = knobsOf(id);
  if (scope === 'H50') return H50K.filter((x) => x !== k).map((x) => vid('H50', 'T0', x));
  const q = KS.indexOf(k), out = [];
  for (const x of [KS[q - 1], KS[q + 1]]) if (x != null) out.push(vid(scope, T, x));
  out.push(vid(scope === 'R' ? 'RC' : 'R', T, k));
  return out;
}
export const famOf = (id) => (id === 'ONE' ? 'ONE' : knobsOf(id).scope);
export const trustOf = (id) => (id === 'ONE' ? 'ONE' : knobsOf(id).T);
export const TDESC = { T0: 'any ONE trigger', TB: 'BO triggers only', TA: 'Astra long score ≥ 70 on the trigger bar' };
export const SDESC = { R: 'SMA20 runner exit suspended', RC: 'SMA20 runner exit suspended and the cap extended to max(cap, j + k + 20)', H50: 'runner trails SMA50 instead of SMA20' };
export function describe(id) {
  if (id === 'ONE') return 'ONE (next-open entry, 1/3 at +3 ATR, SMA20 runner, 3-ATR stop, cap 120)';
  const { scope, T, k } = knobsOf(id);
  return `while a qualifying trigger (${TDESC[T]}) fired ≤ ${k} bars ago (after the entry bar): ${SDESC[scope]}`;
}

// ---- simulator ---------------------------------------------------------------------------------------------------------------------
export function holdTrig(st, T, j) {
  const s = sigOf(st)[j];
  if (!s) return false;
  return T === 'T0' ? true : T === 'TB' ? s === 'BO' : T === 'TA' ? st.astra.ls[j] >= 70 : (() => { throw new Error('unknown trust ' + T); })();
}
// ONE's exit (exit12 with ONE_K, same float expressions) plus the hold. trigAt(i) -> bool (a qualifying trigger on bar i; called once per
// bar i >= i0 + 2 while the trade is open, in bar order).
export function exit17(p, d, i0, ef, a, buf, kn = null, trigAt = null) {
  const C = p.C, H = p.H, n = C.length, s20 = d.st.sma20, s50 = d.st.sma50;
  const stop = ef - 3 * a, actLvl = ef + 3 * a, actHit = buf(actLvl);
  let val = 0, held = 1, act = -1, cap = i0 + 120, lastJ = -Infinity, sus = 0;
  const trig = [];
  const out = (j, X, reason) => { val += held * X; held = 0; return { j, val, reason, act, sus, trig, cap }; };
  for (let i = i0 + 1; i < n; i++) {
    if (kn && i >= i0 + 2 && trigAt(i)) { lastJ = i; trig.push(i); if (kn.scope === 'RC' && i + kn.k + 20 > cap) cap = i + kn.k + 20; }
    const hold = !!kn && i - lastJ <= kn.k;
    if (act < 0) {
      if (C[i] <= stop) return out(i, C[i], 'Stop');
      if (H[i] >= actHit) { act = i; val += held * (1 / 3) * actLvl; held = held * (1 - 1 / 3); if (i === cap) return out(i, C[i], 'Target, then Time'); }
      else if (i === cap) return out(i, C[i], 'Time');
    } else {
      if (C[i] <= stop) return out(i, C[i], 'Target, then Stop');
      if (i > i0 + 3) {
        if (!hold) { if (s20[i]) return out(i, C[i], 'Target, then Trail'); }
        else if (kn.scope === 'H50') { if (s50[i]) return out(i, C[i], 'Target, then Trail50'); if (s20[i]) sus++; }
        else if (s20[i]) sus++;
      }
      if (i === cap) return out(i, C[i], 'Target, then Time');
    }
  }
  return null;
}
function row17(st, i, x, ef, a, src, slip, comm) {
  const p = st.p, pnl = 100 * ((x.val * (1 - slip)) / (ef * (1 + slip)) - 1) - comm, stopPct = 100 * 3 * a / ef;
  return { sym: st.sym, open: p.bars[i].date, close: p.bars[x.j].date, t: p.bars[i].time, pnl, R: pnl / stopPct, stopPct, bars: x.j - i, src, reason: x.reason,
    targetHit: x.act >= 0, openIdx: i, closeIdx: x.j, entryIdx: i + 1, sigIdx: i, sigDate: p.bars[i].date, e: ef, e1: ef, a, act: x.act, dep: 1,
    sus: x.sus, trig: x.trig, capEnd: x.cap };
}
// eligible bar for a fake trigger (control)
export const eligCtl = (st, T, q) => !sigOf(st)[q] && barOk(st.p, q) && (T !== 'TA' || st.astra.ls[q] >= 70);
// opt.cost { comm, slipMul }; opt.ctl { r, match: Map(i0 -> { m, jmax }), stat: { real, fired } } (random-hold control)
export function simStock17(st, kn, opt = {}) {
  const p = st.p, O = p.O, n = p.C.length, sig = sigOf(st), rows = [], tick = st.mintick ?? 0.01, buf = (x) => x + Math.max(tick, 0.001 * x);
  const comm = opt.cost?.comm ?? COMM, slip = (slipFor(st.sym) / 100) * (opt.cost?.slipMul ?? 1), ctl = opt.ctl;
  let busy = -1;
  for (let i = 260; i < n - 2; i++) {
    if (i <= busy) continue;
    const src = sig[i];
    if (!src) continue;
    const a = p.atr[i], ef = O[i + 1];
    let trigAt = null;
    if (kn && !ctl) trigAt = (q) => holdTrig(st, kn.T, q);
    else if (kn && ctl) {
      const M = ctl.match.get(i);
      if (!M || !M.m) trigAt = () => false;
      else {
        let remain = M.m, remE = 0; for (let q = i + 2; q <= M.jmax && q < n; q++) if (eligCtl(st, kn.T, q)) remE++;
        trigAt = (q) => {
          if (q > M.jmax || remain <= 0 || !eligCtl(st, kn.T, q)) return false;
          const fire = ctl.r() < remain / remE; remE--; if (fire) remain--; return fire;
        };
      }
    }
    const x = exit17(p, st.d, i, ef, a, buf, kn, trigAt);
    if (!x) continue;
    busy = x.j;
    const r = row17(st, i, x, ef, a, src, slip, comm);
    if (ctl) { const M = ctl.match.get(i); r.ctlReal = M ? M.m : 0; r.ctlFired = x.trig.length; }
    rows.push(r);
  }
  return rows;
}
export function runAll17(stocks, kn, opt = {}) {
  const out = [];
  stocks.forEach((st, k) => {
    const ctl = opt.ctlOf ? opt.ctlOf(st, k) : null;
    const rows = simStock17(st, kn, { cost: opt.cost, ctl });
    if (opt.match) opt.match.set(st.sym, new Map(rows.map((r) => [r.openIdx, { m: r.trig.length, jmax: r.trig.length ? r.trig[r.trig.length - 1] : -1 }])));
    for (const r of rows) if (st.valid(r)) out.push(r);
  });
  return out;
}
export function ctlOf17(match, seed) {
  return (st, k) => ({ r: rng(170000 + 1000 * seed + k), match: match.get(st.sym) ?? new Map() });
}
export const rec17 = (rows) => rows.filter((r) => r.open >= WF_FROM && r.open <= REC_TO);

// ---- after-exit helpers (Phase A; research/after-exit.mjs conventions) ------------------------------------------------------------
export const AFTER = 60;
export function race(p, x, px, X) {
  for (let k = x + 1; k < Math.min(p.C.length, x + 1 + AFTER); k++) {
    const up = p.H[k] >= px * (1 + X / 100), dn = p.L[k] <= px * (1 - X / 100);
    if (dn) return -1; if (up) return 1;
  }
  return 0;
}
export function afterHigh(p, x, px) { let hi = -Infinity; for (let k = x + 1; k < Math.min(p.C.length, x + 1 + AFTER); k++) hi = Math.max(hi, p.H[k]); return 100 * (hi / px - 1); }
// held to the next SMA20 (kind 's20') / SMA50 (kind 's50') exit or the stop, cap AFTER bars; close-to-close vs C[x]
export function heldTo(p, d, x, stop, kind) {
  const C = p.C, s20 = d.st.sma20, s50 = d.st.sma50, end = Math.min(C.length - 1, x + AFTER);
  let armed = kind === 's20' ? !s20[x] : true;
  for (let k = x + 1; k <= end; k++) {
    if (C[k] <= stop) return { ret: 100 * (C[k] / C[x] - 1), bars: k - x, why: 'stop' };
    if (kind === 's20') { if (!s20[k]) armed = true; else if (armed) return { ret: 100 * (C[k] / C[x] - 1), bars: k - x, why: 'sma' }; }
    else if (s50[k]) return { ret: 100 * (C[k] / C[x] - 1), bars: k - x, why: 'sma' };
  }
  return { ret: 100 * (C[end] / C[x] - 1), bars: end - x, why: 'cap' };
}
export function measure(st, x, stop) {
  const p = st.p, px = p.C[x];
  if (x + AFTER >= p.C.length) return null;
  return { c10: race(p, x, px, 10), c20: race(p, x, px, 20), hi: afterHigh(p, x, px), h20: heldTo(p, st.d, x, stop, 's20'), h50: heldTo(p, st.d, x, stop, 's50') };
}
// triggers of a ONE trade usable at its exit bar x within k bars
export function trigsBefore(st, r, k) {
  const sig = sigOf(st), out = [];
  for (let j = Math.max(r.openIdx + 2, r.closeIdx - k); j <= r.closeIdx; j++) if (sig[j]) out.push(j);
  return out;
}

// ---- metrics ----------------------------------------------------------------------------------------------------------------------
const median = (a) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
export function shufN(rows, from, maxPos, n = 20, seed0 = 9000) {
  const c = [], d = [];
  for (let s = 1; s <= n; s++) { const m = rows.length ? eqSim12(rows, { risk: 0.01, maxPos, noLev: true, from, rand: rng(seed0 + s) }) : { cagr: 0, dd: 0 }; c.push(m.cagr); d.push(m.dd); }
  return { cagr: mean(c), dd: mean(d) };
}
export function wstats17(rows, from) {
  const b = basic(rows), W = rows.filter((r) => r.pnl > 0).map((r) => r.pnl), Lq = rows.filter((r) => r.pnl <= 0).map((r) => r.pnl), sh = rows.length ? shuf12(rows, from) : { cagr: 0, dd: 0 };
  return { n: b.n, wr: b.wr, loss: b.loss, lossPT: b.lossPT, avgLoss: Lq.length ? b.loss / Lq.length : 0, net: b.net, netPT: b.netPT, medWin: median(W), avgWin: W.length ? mean(W) : 0,
    streak: rows.length ? streakShuf(rows).e : 0, cagr: sh.cagr, dd: sh.dd };
}
// ---- selection ------------------------------------------------------------------------------------------------------------------------
export const WHY = ['WR', 'medWin', 'lossPT', 'avgLoss', 'streak', 'net', 'DD', 'CAGR', 'nb'];
export function selectWin17(trainOf, from, { forceOne = false, slots = SLOTS() } = {}) {
  const cache = new Map();
  const sc = (id) => { if (!cache.has(id)) cache.set(id, { id, ...wstats17(trainOf(id), from) }); return cache.get(id); };
  const one = sc('ONE');
  const tests = (s) => ({ WR: s.wr >= one.wr - 0.5, medWin: s.medWin >= one.medWin, lossPT: s.lossPT >= one.lossPT, avgLoss: s.avgLoss >= one.avgLoss, streak: s.streak <= one.streak,
    net: s.net > one.net, DD: s.dd >= one.dd, CAGR: s.cagr > one.cagr });
  const scores = slots.map((id) => {
    const s = sc(id), t = tests(s), nb = neighbours(id).filter((x) => slots.includes(x)).map((x) => ({ id: x, ok: sc(x).n > 0 && sc(x).cagr > one.cagr }));
    const why = WHY.filter((w) => (w === 'nb' ? !nb.every((x) => x.ok) : !t[w]));
    return { slot: id, ...s, nb, qualifies: s.n > 0 && !why.length, why };
  });
  const top = scores.filter((s) => s.qualifies).reduce((x, s) => (!x || s.cagr > x.cagr ? s : x), null);
  const pick = forceOne ? null : top;
  return { one, scores, pick: pick ? pick.id : 'ONE', fallback: !pick, forced: forceOne, wouldPick: top ? top.id : 'ONE' };
}
export const selectYear17 = (Y, rowsOf, opt = {}) => ({ Y, ...selectWin17((id) => trainRows(rowsOf(id), Y), TRAIN_FROM, { forceOne: Y === 2008, ...opt }) });

// ---- gate -------------------------------------------------------------------------------------------------------------------------------
const g2of = (v, b) => v.medWin > b.medWin && v.avgWin > b.avgWin && v.share02 <= b.share02;
const g3of = (v, b) => v.lossPT >= b.lossPT && v.avgLoss >= b.avgLoss && v.loss >= b.loss;
const g5of = (v, b) => v.wr >= b.wr - 0.5 && v.ss.e <= b.ss.e && v.ss.x <= b.ss.x;
export const RULES17 = { g1: '1 net, w/o top 5%, CAGR ↑', g2: '2 med win, avg win ↑, 0–2% ≤', g3: '3 loss/t, avg loser, total loss', g4: '4 DD, ≥15/19 yrs', g5: '5 WR −0.5, shuffled streaks', g6: '6 both periods 2+3+5', g7: '7 controls', g8: '8 robust, pre-2018' };
// b / v: metrics14 (with shf); yb / yv: yearly12; sp: { pre: [b, v], post: [b, v] }; cv: ctl verdict | null; eq: equalCount13 | null; s8: { ok } | null
export function gate17(b, v, yb, yv, sp, cv, eq, s8, robust) {
  const yearsOk = YEARS.filter((Y) => yv[Y].dd >= yb[Y].dd - 2).length;
  const dC = v.shf.cagr - b.shf.cagr, dD = v.shf.dd - b.shf.dd, nets = v.net > b.net && v.top5 > b.top5;
  const per = ['pre', 'post'].map((k) => ({ k, g2: g2of(sp[k][1], sp[k][0]), g3: g3of(sp[k][1], sp[k][0]), g5: g5of(sp[k][1], sp[k][0]) }));
  const g = {
    g1: nets && dC > 0,
    g2: g2of(v, b),
    g3: g3of(v, b),
    g4: dD >= 0 && yearsOk >= 15,
    g5: g5of(v, b),
    g6: per.every((x) => x.g2 && x.g3 && x.g5),
    g7: cv ? cv.ok && eq.ok && s8.ok : null,
    g8: robust.bad === 0 && robust.pre2018,
    yearsOk, dC, dD, per,
    cagrLabel: dC > 3 ? 'higher' : dC > 0 ? 'higher, inside the ±3 pt tie-order noise (tie)' : dC >= -3 ? 'lower, inside the ±3 pt noise (tie)' : 'lower',
    ddLabel: dD > 3 ? 'shallower' : dD >= 0 ? 'not deeper (inside the ±3 pt noise)' : dD >= -3 ? 'deeper, inside the ±3 pt noise' : 'deeper',
  };
  const s1 = g.g1 || (dC >= -1 && nets), s4 = g.g4 || (dD >= -1 && yearsOk >= 13), s6 = g.g6;
  const s7 = g.g7 === null || g.g7 || (cv.small && eq.ok && s8.ok), s8r = g.g8 || (robust.bad <= 2 && robust.pre2018);
  const keys = ['g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7', 'g8'].filter((k) => g[k] !== null);
  g.verdict = keys.every((k) => g[k]) ? 'PASS' : g.g2 && g.g3 && g.g5 && s1 && s4 && s6 && s7 && s8r ? 'PROMISING' : 'FAIL';
  g.miss = keys.filter((k) => !g[k]);
  return g;
}
// seeds [{ cagr, medWin }]; v = record metrics14
export function ctlVerdict17(v, seeds) {
  const beatC = seeds.filter((s) => v.shf.cagr > s.cagr).length, beatW = seeds.filter((s) => v.medWin > s.medWin).length;
  return { beatC, beatW, ok: beatC >= 18 && beatW >= 18, small: beatC >= 16 && beatW >= 16 };
}

// ---- formatting -----------------------------------------------------------------------------------------------------------------------
const fi = (x) => Math.round(x).toLocaleString('en-US');
const sg = (x, d = 0) => (!Number.isFinite(x) ? '—' : (x >= 0 ? '+' : '−') + (d ? Math.abs(x).toFixed(d) : fi(Math.abs(x))));
const pc = (x, d = 0) => (Number.isFinite(x) ? x.toFixed(d) + '%' : '—');
const yn = (x) => (x === null ? '—' : x ? '✅' : '❌');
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
const tables17 = (o, list) => { tables(o, list); streakTable(o, list); };
const slim17 = (m) => ({ ...slim(m), ss: m.ss });
function sub(rows) {
  const b = basic(rows), W = rows.filter((r) => r.pnl > 0).map((r) => r.pnl), Lq = rows.filter((r) => r.pnl <= 0).map((r) => r.pnl);
  const aw = W.length ? mean(W) : 0, al = Lq.length ? b.loss / Lq.length : 0;
  return { ...b, medWin: median(W), medLoss: median(Lq), avgWin: aw, avgLoss: al, payoff: al ? aw / -al : 0, share02: b.n ? 100 * W.filter((x) => x <= 2).length / b.n : 0,
    sE: rows.length ? streakShuf(rows).e : 0 };
}
const subCell = (m) => `${fi(m.n)} / ${m.wr.toFixed(1)}% / ${sg(m.medWin, 2)}% / ${sg(m.avgWin, 2)}% / ${sg(m.medLoss, 2)}% / ${sg(m.avgLoss, 2)}% / ${sg(m.loss)}% / ${sg(m.net)}% / ${m.sE.toFixed(1)}`;
const SUBH = 'n / WR / med win / avg win / med loss / avg loser / total loss / net / streak (shuffled mean)';
const slimSub = (m) => ({ n: m.n, wr: m.wr, net: m.net, netPT: m.netPT, loss: m.loss, lossPT: m.lossPT, medWin: m.medWin, avgWin: m.avgWin, medLoss: m.medLoss, avgLoss: m.avgLoss, payoff: m.payoff, share02: m.share02, sE: m.sE });

// ---- loading ------------------------------------------------------------------------------------------------------------------------
export function load17(args) { const L = load13(args); L.stockIdx = new Map(L.stocks.map((s, k) => [s.sym, k])); return L; }   // EGX100 + splitExtra(...).open only; Astra attached
function rowsFactory(L, cost = null) {
  const cache = new Map(), matches = new Map(), ctl = new Map();
  const rowsOf = (id) => {
    if (!cache.has(id)) {
      const M = new Map(); cache.set(id, runAll17(L.stocks, knobsOf(id), { cost, match: M })); matches.set(id, M);
      const conc = [...cache.keys()].filter((x) => x !== 'ONE');
      if (conc.length > CAP) throw new Error(`concrete variant cap ${CAP} exceeded: ${conc.join(', ')}`);
    }
    return cache.get(id);
  };
  const matchOf = (id) => { rowsOf(id); return matches.get(id); };
  const ctlRows = (id, seed) => {
    const key = `${id}|${seed}`;
    if (!ctl.has(key)) ctl.set(key, id === 'ONE' ? rowsOf('ONE') : runAll17(L.stocks, knobsOf(id), { cost, ctlOf: ctlOf17(matchOf(id), seed) }));
    return ctl.get(key);
  };
  return { rowsOf, ctlRows, computed: () => [...cache.keys()] };
}
const keyOf = (r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(9)}`;
function vsOne(rows, one) { const A = new Set(one.map(keyOf)), B = new Set(rows.map((r) => `${r.sym}|${r.open}`)), Bk = new Set(rows.map(keyOf)), Ao = new Set(one.map((r) => `${r.sym}|${r.open}`));
  return { sameEntry: rows.filter((r) => Ao.has(`${r.sym}|${r.open}`)).length, identical: rows.filter((r) => A.has(keyOf(r))).length, missing: one.filter((r) => !B.has(`${r.sym}|${r.open}`)).length, extra: rows.filter((r) => !Ao.has(`${r.sym}|${r.open}`)).length, keys: Bk.size }; }

// ---- parity ----------------------------------------------------------------------------------------------------------------------------
function checkParity(L, F, o) {
  const one6 = [...run6(L.U, L.X, ONE_M, 'r6'), ...run6(L.E, L.XE, ONE_M, 'r6', true)], mine = F.rowsOf('ONE'), dif = parity(one6, mine);
  o(`- Parity: r17 engine at the base setting (no hold) ${fi(mine.length)} trades vs round-6 run6(ONE_M, 'r6') ${fi(one6.length)} trades (EGX100 + 96 OPEN extras, all years): ${dif} differ: **${dif ? 'DIFFERENT' : 'identical'}**.`);
  if (dif) throw new Error('ONE parity failed');
  const P = YEARS.map((Y) => ({ Y, pick: 'ONE' })), chA = chain(P, () => one6), chB = canon(chain(P, () => mine), L.stockIdx), dch = parity(chA, chB);
  o(`- Record chain: chain with ONE every year ${fi(chB.length)} trades vs r6 chain on run6 ${fi(chA.length)}: ${dch} differ.`);
  if (dch) throw new Error('chain parity failed');
  const one = metrics14(rec17(mine), WF_FROM);
  o('- Published (round 15, data to 2026-12-16): ONE 4,268 trades 2008–2026, WR 61.88%, net +21,479%, total loss −22,873%, loss/trade −5.359%, avg loser −14.058%, median win +11.20%, |median loss| 13.73%, entry streak 16 / 17.9 shuffled mean, exit streak 23 / 22.8, sized 14.55% / −31.08% (alphabetical ties), shuffle mean 13.18% / −35.72%.',
    `- Here: ONE ${fi(one.n)} trades, WR ${one.wr.toFixed(2)}%, net ${sg(one.net)}%, net/trade ${sg(one.netPT, 3)}%, total loss ${sg(one.loss)}%, loss/trade ${sg(one.lossPT, 3)}%, avg loser ${sg(one.avgLoss, 3)}%, median win ${sg(one.medWin, 2)}%, avg win ${sg(one.avgWin, 2)}%, |median loss| ${Math.abs(one.medLoss).toFixed(2)}%, 0–2% wins ${one.share02.toFixed(2)}%, entry streak ${one.streakE} (alphabetical) / ${one.ss.e.toFixed(1)} (shuffled mean, ${one.ss.eMin}…${one.ss.eMax}), exit streak ${one.streakX} / ${one.ss.x.toFixed(1)}, sized ${one.sim.cagr.toFixed(2)}% / ${one.sim.dd.toFixed(2)}% (alphabetical ties), shuffle mean ${one.shf.cagr.toFixed(2)}% / ${one.shf.dd.toFixed(2)}%.`, '');
  return { n6: one6.length, n: mine.length, dif, chain: dch, one: slim17(one) };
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
const AH = '| Group | n | +10% before −10% | −10% first | +20% before −20% | Median highest high (60 bars) | Held to next SMA20 exit: median / mean return, median bars | Held to next SMA50 exit: median / mean return, median bars |';
const AS = '|---|---|---|---|---|---|---|---|';
function aggA(a) {
  const n = a.length, sh = (f) => (n ? 100 * a.filter(f).length / n : NaN);
  return { n, c10: sh((x) => x.c10 === 1), r10: sh((x) => x.c10 === -1), c20: sh((x) => x.c20 === 1), hi: median(a.map((x) => x.hi)),
    h20m: median(a.map((x) => x.h20.ret)), h20a: mean(a.map((x) => x.h20.ret)), h20b: median(a.map((x) => x.h20.bars)), h50m: median(a.map((x) => x.h50.ret)), h50a: mean(a.map((x) => x.h50.ret)), h50b: median(a.map((x) => x.h50.bars)) };
}
const rowA = (lab, m) => (m.n ? `| ${lab} | ${fi(m.n)} | ${pc(m.c10, 1)} | ${pc(m.r10, 1)} | ${pc(m.c20, 1)} | ${sg(m.hi, 1)}% | ${sg(m.h20m, 2)}% / ${sg(m.h20a, 2)}%, ${m.h20b} | ${sg(m.h50m, 2)}% / ${sg(m.h50a, 2)}%, ${m.h50b} |` : `| ${lab} | 0 | — | — | — | — | — | — |`);
function stepPhaseA(L, o) {
  const F = rowsFactory(L), J = {};
  o('## 1. Parity and baseline reproduction', ''); J.parity = checkParity(L, F, o); J.astra = astraParity(L, o);
  const one = rec17(F.rowsOf('ONE')), bySym = L.bySym;
  const isRun = (r) => r.reason === 'Target, then Trail', isCap = (r) => r.reason === 'Time' || r.reason === 'Target, then Time';
  // exit events
  const ex = [];
  for (const r of one) {
    if (!isRun(r) && !isCap(r)) continue;
    const st = bySym.get(r.sym), m = measure(st, r.closeIdx, r.e - 3 * r.a);
    const t = {}; for (const k of KS) t[k] = trigsBefore(st, r, k);
    ex.push({ r, st, type: isRun(r) ? 'RUN' : 'CAP', m, t, pre: r.open < CUT });
  }
  const meas = ex.filter((e) => e.m);
  // random-day control
  const rnd = [];
  for (const st of L.stocks) { const p = st.p; for (let x = 260; x + AFTER < p.C.length; x += 5) { const d = p.bars[x].date; if (d < WF_FROM || d > REC_TO) continue; const m = measure(st, x, p.C[x] - 3 * p.atr[x]); if (m) rnd.push({ m, pre: d < CUT }); } }
  const gT = (e, k, T) => e.t[k].some((j) => (T === 'T0' ? true : T === 'TB' ? sigOf(e.st)[j] === 'BO' : e.st.astra.ls[j] >= 70));
  const lastSrc = (e, k) => (e.t[k].length ? sigOf(e.st)[e.t[k][e.t[k].length - 1]] : null);
  const nR = one.filter(isRun).length, nC = one.filter(isCap).length;
  o('## 2. After-exit test: SMA20 runner exits and cap exits with / without a fresh ONE trigger (2008–2026 ONE record, EGX100 + 96 OPEN extras, real fills)', '',
    `ONE record trades: ${fi(one.length)}; SMA20 runner exits ('Target, then Trail'): ${fi(nR)}; cap exits ('Time' + 'Target, then Time'): ${fi(nC)} (${fi(one.filter((r) => r.reason === 'Time').length)} before the target, ${fi(one.filter((r) => r.reason === 'Target, then Time').length)} after). Exits measurable (exit bar + 60 inside the data): ${fi(meas.length)} of ${fi(ex.length)}.`, '',
    'Trigger = a ONE signal (r9 signalAt) on the same stock at bar j, signal + 2 ≤ j ≤ exit bar x, x − j ≤ k. Measures from the exit close, next 60 bars: +10% before −10% (intraday, same bar = reversal), +20% before −20%, median highest high, and the close-to-close return if held to the next SMA20 exit (a close below SMA20 after a close at or above it) or to the next close below SMA50; both stop at the trade\'s 3-ATR stop, cap 60 bars. Random-day control: every 5th bar, same stocks, 2008–2026, stop = close − 3 ATR.', '');
  J.A = {};
  const ctlAll = aggA(rnd.map((x) => x.m)); J.A.random = ctlAll;
  for (const type of ['RUN', 'CAP']) {
    const E = meas.filter((e) => e.type === type);
    o(`### 2${type === 'RUN' ? 'a' : 'b'}. ${type === 'RUN' ? 'SMA20 runner exits' : 'Cap exits (120 bars)'}`, '', AH, AS, rowA('Random-day control', ctlAll), rowA(`All ${type === 'RUN' ? 'runner' : 'cap'} exits`, aggA(E.map((e) => e.m))));
    J.A[type] = { all: aggA(E.map((e) => e.m)) };
    for (const k of KS) {
      const G = [['T0 any trigger', (e) => gT(e, k, 'T0')], ['TB BO trigger', (e) => gT(e, k, 'TB')], ['TA Astra ≥ 70 trigger', (e) => gT(e, k, 'TA')],
        ['latest trigger BO', (e) => lastSrc(e, k) === 'BO'], ['latest trigger PB', (e) => lastSrc(e, k) === 'PB'], ['latest trigger TR', (e) => lastSrc(e, k) === 'TR'], ['NO trigger', (e) => !e.t[k].length]];
      J.A[type][k] = {};
      for (const [lab, f] of G) { const m = aggA(E.filter(f).map((e) => e.m)); J.A[type][k][lab] = m; o(rowA(`k ${k} · ${lab}`, m)); }
    }
    o('');
  }
  // item 3
  o('## 3. Where the rule can act, and the bars a hold adds', '');
  let preT = 0, preTr = 0, preEnd = 0, any = 0;
  for (const r of one) {
    const st = bySym.get(r.sym), sig = sigOf(st); let a = false, b = false;
    for (let j = r.openIdx + 2; j <= r.closeIdx; j++) if (sig[j]) { a = true; if (r.act < 0 || j < r.act) b = true; }
    if (a) any++; if (b) preT++;
    if (a && (r.reason === 'Stop' || r.reason === 'Time')) { preTr++; }
    if (r.reason === 'Stop' || r.reason === 'Time') preEnd++;
  }
  o(`- ONE record trades with ≥ 1 trigger (signal + 2 ≤ j ≤ exit bar): ${fi(any)} of ${fi(one.length)} (${pc(100 * any / one.length, 1)}). Trades with a trigger while NOT yet armed (before the +3 ATR target or no target): ${fi(preT)}. Trades that ended before the target (Stop / Time): ${fi(preEnd)}; of these with a trigger inside: ${fi(preTr)} — scopes R and H50 cannot act on them (no runner yet); RC can act only on the 'Time' ones through the cap.`, '');
  o('Bars a hold adds per trade (each ONE record trade re-run with the variant exit from the SAME entry; no busy effects, so later entries are not displaced here; information only — outcomes are not shown):', '', '| Scope · trust · k | Trades whose exit changes | Bars added (sum) | Mean bars added per changed trade | Share of ONE record bars |', '|---|---|---|---|---|');
  const oneBars = one.reduce((s, r) => s + (r.closeIdx - r.openIdx), 0); J.slot = {};
  for (const id of ALL_SLOTS) {
    const kn = knobsOf(id); let ch = 0, add = 0;
    for (const r of one) {
      const st = bySym.get(r.sym), tick = st.mintick ?? 0.01, buf = (x) => x + Math.max(tick, 0.001 * x);
      const x = exit17(st.p, st.d, r.openIdx, r.e, r.a, buf, kn, (q) => holdTrig(st, kn.T, q));
      if (!x) { ch++; add += st.p.C.length - 1 - r.closeIdx; continue; }
      if (x.j !== r.closeIdx) { ch++; add += x.j - r.closeIdx; }
    }
    J.slot[id] = { ch, add };
    o(`| ${id} | ${fi(ch)} | ${sg(add)} | ${ch ? sg(add / ch, 1) : '—'} | ${pc(100 * add / oneBars, 1)} |`);
  }
  o('', `ONE record bars in trades (sum of exit bar − signal bar): ${fi(oneBars)}. A trade a hold pushes past the data end counts its bars to the data end.`, '');
  // item 4: split
  o('## 4. Pre-2020 vs 2020+ (exit opened in the period; SMA20 runner exits)', '', AH, AS);
  J.split = {};
  for (const [lab, f] of [['< 2020', (x) => x.pre], ['2020+', (x) => !x.pre]]) {
    const rc = aggA(rnd.filter(f).map((x) => x.m)), E = meas.filter((e) => e.type === 'RUN' && f(e));
    o(rowA(`${lab} · random-day control`, rc), rowA(`${lab} · all runner exits`, aggA(E.map((e) => e.m))));
    J.split[lab] = { random: rc };
    for (const k of KS) for (const [l2, g] of [['T0', (e) => gT(e, k, 'T0')], ['TB', (e) => gT(e, k, 'TB')], ['TA', (e) => gT(e, k, 'TA')], ['NO trigger', (e) => !e.t[k].length]]) {
      const m = aggA(E.filter(g).map((e) => e.m)); J.split[lab][`${k}|${l2}`] = m; o(rowA(`${lab} · k ${k} · ${l2}`, m));
    }
  }
  o('');
  // drop rule
  o('## 5. The declared drop rule (tool header, committed before this run)', '',
    'A trust condition T is dropped iff at every k whose T-group of SMA20 runner exits has n ≥ 30, BOTH its +10%-before-−10% share and its median highest high are ≤ those of the no-trigger runner exits at that k (a T with no judgeable k is kept). Scope RC is dropped iff the same holds for cap exits with a T0 trigger vs cap exits without one. If T0 is dropped, H50 goes with it.', '',
    '| Condition | k | n | +10% first (group / no trigger) | Median high (group / no trigger) | Better on either? |', '|---|---|---|---|---|---|');
  const drop = [];
  const judge = (lab, type, T) => {
    let judged = 0, better = 0;
    for (const k of KS) {
      const E = meas.filter((e) => e.type === type), g = aggA(E.filter((e) => gT(e, k, T)).map((e) => e.m)), nt = aggA(E.filter((e) => !e.t[k].length).map((e) => e.m));
      const ok = g.n >= 30, b = ok && (g.c10 > nt.c10 || g.hi > nt.hi);
      if (ok) { judged++; if (b) better++; }
      o(`| ${lab} | ${k} | ${fi(g.n)} | ${pc(g.c10, 1)} / ${pc(nt.c10, 1)} | ${sg(g.hi, 1)}% / ${sg(nt.hi, 1)}% | ${ok ? (b ? 'yes' : 'no') : 'n < 30, not judged'} |`);
    }
    return judged > 0 && better === 0;
  };
  for (const T of TRUSTS) if (judge(`${T} (runner exits)`, 'RUN', T)) drop.push([T, `${T}'s runner exits are no better than no-trigger exits on both measures at every judgeable k`]);
  if (judge('RC (cap exits, T0)', 'CAP', 'T0')) drop.push(['RC', 'cap exits with a trigger are no better than cap exits without on both measures at every judgeable k']);
  o('', `Drop decision by the rule: ${drop.length ? drop.map(([t, r]) => `${t} dropped (${r})`).join('; ') : 'none — every scope and trust condition is kept; the grid stays at 20 variants'}.`, '');
  J.drop = drop;
  return J;
}

// ---- log ---------------------------------------------------------------------------------------------------------------------------------
function variantControl(F, id, seeds = 20) {
  const out = [];
  for (let s = 1; s <= seeds; s++) {
    const r = rec17(F.ctlRows(id, s)), m = sub(r), sh = shuf12(r, WF_FROM);
    out.push({ seed: s, n: m.n, wr: m.wr, medWin: m.medWin, avgWin: m.avgWin, lossPT: m.lossPT, avgLoss: m.avgLoss, net: m.net, cagr: sh.cagr, dd: sh.dd,
      real: r.reduce((x, q) => x + (q.ctlReal || 0), 0), fired: r.reduce((x, q) => x + (q.ctlFired || 0), 0) });
  }
  return out;
}
const band = (a, k, d = 2) => `${Math.min(...a.map((x) => x[k])).toFixed(d)} … ${Math.max(...a.map((x) => x[k])).toFixed(d)} (mean ${mean(a.map((x) => x[k])).toFixed(d)})`;
function mechRow(id, rows, one) {
  const v = vsOne(rows, one), held = rows.filter((r) => r.sus > 0), bars = rows.reduce((s, r) => s + r.bars, 0), ob = one.reduce((s, r) => s + r.bars, 0);
  const t8 = mean(Array.from({ length: 20 }, (_, s) => eqSim12(rows, { risk: 0.01, maxPos: 10, noLev: true, from: WF_FROM, rand: rng(9001 + s) }).taken));
  return { v, held: held.length, bars, ob, taken: t8, cell: `| ${id} | ${fi(rows.length)} | ${fi(v.sameEntry)} / ${fi(v.identical)} | ${fi(v.missing)} / ${fi(v.extra)} | ${fi(held.length)} | ${fi(rows.filter((r) => r.trig.length).length)} | ${fi(bars)} (${sg(100 * (bars / ob - 1), 1)}%) | ${t8.toFixed(0)} | ${rows.filter((r) => r.reason === 'Target, then Trail50').length} / ${rows.filter((r) => /Time$/.test(r.reason)).length} |` };
}
const MECHH = ['| Variant | Trades | Same entry as ONE / identical to ONE | ONE trades missing / new entries | Trades with ≥ 1 suspended SMA20 exit | Trades with ≥ 1 qualifying trigger | Slot-days (sum of bars) vs ONE | Trades taken by the sized sim (mean of 20) | SMA50 exits / cap exits |', '|---|---|---|---|---|---|---|---|---|'];
function stepLog(L, o) {
  const F = rowsFactory(L), J = {};
  o('## 1. Parity and baseline reproduction', ''); J.parity = checkParity(L, F, o); J.astra = astraParity(L, o);
  if (DROPPED.size) o(`Phase A dropped: ${[...DROPPED].map(([t, r]) => `${t} (${r})`).join('; ')}.`, '');
  const slots = SLOTS(), ids = ['ONE', ...slots], M = {}, R = {};
  for (const id of ids) { R[id] = canon(rec17(F.rowsOf(id)), L.stockIdx); M[id] = metrics14(R[id], WF_FROM); }
  const W = selectWin17((id) => R[id], WF_FROM, { slots }), q = new Map(W.scores.map((s) => [s.id, s]));
  o('## 2. Whole-record log of every variant run (2008–2026, EGX100 + 96 OPEN extras, real fills; HINDSIGHT, information — the walk-forward never reads this)', '',
    `${slots.length} concrete variants (cap ${CAP}). Q = meets the round's selection rule on the whole window (WR ≥ ONE − 0.5, median win ≥ ONE, loss/trade and avg loser not worse, mean shuffled entry streak ≤ ONE, summed net higher, sized DD not deeper, sized CAGR and every neighbour's > ONE). 🟢/🔴 vs ONE (first row). Sized = eqSim12 1% risk / 10 slots / 1×, shuffle mean of 20 tie orders. 0–2% wins = share of ALL trades.`, '');
  tables17(o, ids.map((id) => [`${id}${q.get(id)?.qualifies ? ' Q' : ''}`, M[id]]));
  o('Why each slot misses the selection rule on the whole window: ' + W.scores.map((s) => `${s.slot} ${s.qualifies ? 'Q' : s.why.join('+')}`).join('; ') + '.', '');
  o('Variant definitions: ' + ids.map((id) => `${id} = ${describe(id)}`).join('; ') + '.', '');
  o('Neighbours: ' + slots.map((id) => `${id} [${neighbours(id).join(', ')}]`).join('; ') + '.', '');
  o('## 3. What each mechanism did (whole record)', '', 'Same entry = record trades whose (stock, signal date) is a ONE record trade; identical = same entry, exit and pnl. Missing = ONE record trades with no trade at that entry (blocked because a held trade was still open); new entries = trades on signals ONE skipped (its own trade was still open then).', '', ...MECHH);
  J.mech = {};
  for (const id of ids) { const m = mechRow(id, R[id], R.ONE); o(m.cell); J.mech[id] = { ...m.v, held: m.held, bars: m.bars, taken: m.taken }; }
  o('');
  // random-hold controls for every variant (whole record, hindsight)
  o('## 4. Random-hold controls for every variant (whole record; 20 seeds each; information — the gate uses the walk-forward record\'s control)', '',
    'Control: the same hold mechanics, but the triggers are random NON-trigger bars inside the same trade (matched per trade on count and window [signal + 2, the variant trade\'s last trigger]; TA: Astra ≥ 70 on the bar). Beats = seeds with a lower value than the variant. Fired / real = fake triggers that fired / real triggers matched (lower when the control trade ended before its fake trigger bars).', '',
    '| Variant | Sized CAGR | Control CAGR (min … max, mean) | Beats CAGR | Median win | Control median win (min … max, mean) | Beats med win | Control WR (mean) | Control avg loser (mean) | Control net (mean) | Fired / real (mean) |', '|---|---|---|---|---|---|---|---|---|---|---|');
  J.ctl = {};
  for (const id of slots) {
    const c = variantControl(F, id), m = M[id], bc = c.filter((s) => m.shf.cagr > s.cagr).length, bw = c.filter((s) => m.medWin > s.medWin).length;
    o(`| ${id} | ${m.shf.cagr.toFixed(2)}% | ${band(c, 'cagr')}% | ${bc}/20 | ${sg(m.medWin, 2)}% | ${band(c, 'medWin')}% | ${bw}/20 | ${mean(c.map((x) => x.wr)).toFixed(2)}% | ${sg(mean(c.map((x) => x.avgLoss)), 2)}% | ${sg(mean(c.map((x) => x.net)))}% | ${fi(mean(c.map((x) => x.fired)))} / ${fi(mean(c.map((x) => x.real)))} |`);
    J.ctl[id] = { beatC: bc, beatW: bw, seeds: c };
  }
  o('');
  // win-size audit
  const rg = (a, f, d = 1) => `${Math.min(...a.map(f)).toFixed(d)} … ${Math.max(...a.map(f)).toFixed(d)}`;
  for (const [title, fOf] of [['scope', famOf], ['trust', trustOf]]) {
    o(`## 5${title === 'scope' ? 'a' : 'b'}. Win-size audit by ${title} (whole record; information)`, '', '| Family | Variants | Median win (range) | > ONE? | ≥ |median loss|? | Avg win (range) | > ONE? | |Median loss| (range) | Payoff (range) | 0–2% wins (range) | ≤ ONE? | WR (range) | Avg loser (range) |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|');
    for (const f of ['ONE', ...new Set(slots.map(fOf))]) {
      const list = ids.filter((id) => fOf(id) === f), a = list.map((id) => M[id]);
      o(`| ${f} | ${a.length} | ${rg(a, (m) => m.medWin, 2)}% | ${a.filter((m) => m.medWin > M.ONE.medWin).length}/${a.length} | ${a.filter((m) => m.medWin >= Math.abs(m.medLoss)).length}/${a.length} | ${rg(a, (m) => m.avgWin, 2)}% | ${a.filter((m) => m.avgWin > M.ONE.avgWin).length}/${a.length} | ${rg(a, (m) => Math.abs(m.medLoss), 2)}% | ${rg(a, (m) => m.payoff, 2)} | ${rg(a, (m) => m.share02)}% | ${a.filter((m) => m.share02 <= M.ONE.share02).length}/${a.length} | ${rg(a, (m) => m.wr)}% | ${rg(a, (m) => m.avgLoss, 2)}% |`);
    }
    o('');
  }
  o('## 6. Pre-2020 / 2020+ split per variant (whole record; information)', '', `| Variant | < 2020: ${SUBH} | 2020+: (same) |`, '|---|---|---|');
  J.split = {};
  for (const id of ids) {
    const r = R[id], a = sub(r.filter((x) => x.open < CUT)), b = sub(r.filter((x) => x.open >= CUT));
    o(`| ${id} | ${subCell(a)} | ${subCell(b)} |`);
    J.split[id] = { pre: slimSub(a), post: slimSub(b) };
  }
  const conc = F.computed().filter((x) => x !== 'ONE');
  o('', `Concrete models simulated in this step: ${conc.length} (cap ${CAP}): ${conc.join(', ')}; plus ${Object.keys(J.ctl).length} × 20 random-hold control runs.`, '');
  J.whole = Object.fromEntries(ids.map((id) => [id, { describe: describe(id), m: slim17(M[id]), q: !!q.get(id)?.qualifies, why: q.get(id)?.why ?? null }]));
  J.concrete = conc;
  return J;
}

// ---- walk-forward ------------------------------------------------------------------------------------------------------------------------
function recordControl(F, picks, stockIdx, seeds = 20) {
  const out = [];
  for (let s = 1; s <= seeds; s++) {
    const rec = canon(chain(picks.map((p) => ({ Y: p.Y, pick: p.pick })), (id) => F.ctlRows(id, s)), stockIdx), m = sub(rec), sh = shuf12(rec, WF_FROM);
    out.push({ seed: s, n: m.n, wr: m.wr, medWin: m.medWin, avgWin: m.avgWin, lossPT: m.lossPT, avgLoss: m.avgLoss, net: m.net, cagr: sh.cagr, dd: sh.dd, sE: m.sE });
  }
  return out;
}
function stepWf(L, o) {
  const F = rowsFactory(L), { rowsOf } = F, J = {}, extSet = new Set(L.E.symbols), slots = SLOTS();
  o('## 1. Parity and baseline reproduction', ''); J.parity = checkParity(L, F, o);
  if (DROPPED.size) o(`Phase A dropped: ${[...DROPPED].map(([t, r]) => `${t} (${r})`).join('; ')}.`, '');
  const years = L.cut ? YEARS.filter((Y) => `${Y}-01-01` <= L.cut) : YEARS;
  const picks = years.map((Y) => selectYear17(Y, rowsOf, { slots }));
  if (picks[0].Y !== 2008 || picks[0].pick !== 'ONE' || !picks[0].forced) throw new Error('2008 must be forced to ONE');
  o('## 2. Walk-forward picks (each from trades CLOSED before the test year; real fills; combined universe; sized = eqSim12 shuffle mean of 20 tie orders, from 2001; streak = mean of 20 shuffled tie orders, entry order)', '',
    '| Test year | ONE train n / WR / med win / streak / loss per trade / avg loser / net / DD / CAGR | Pick | Pick train n / WR / med win / streak / loss per trade / avg loser / net / DD / CAGR | Qualifying slots |', '|---|---|---|---|---|');
  const cell = (s) => `${fi(s.n)} / ${s.wr.toFixed(1)}% / ${sg(s.medWin, 2)}% / ${s.streak.toFixed(1)} / ${sg(s.lossPT, 2)}% / ${sg(s.avgLoss, 2)}% / ${sg(s.net)}% / ${s.dd.toFixed(1)}% / ${s.cagr.toFixed(1)}%`;
  for (const pk of picks) {
    const ps = pk.scores.find((s) => s.id === pk.pick);
    o(`| ${pk.Y} | ${cell(pk.one)} | ${pk.forced ? `forced → ONE (rule would pick ${pk.wouldPick})` : pk.fallback ? 'none qualifies → ONE' : pk.pick} | ${ps ? cell(ps) : '—'} | ${pk.scores.filter((s) => s.qualifies).length} / ${pk.scores.length} |`);
  }
  const fb = picks.filter((p) => p.fallback).length;
  o('', `Fallback years (→ ONE): ${fb} of ${picks.length} (${picks.filter((p) => p.fallback).map((p) => p.Y + (p.forced ? ' forced' : '')).join(', ')}).`, '');
  o('Slots missing each rule per year (' + WHY.join(' / ') + `, of ${slots.length}): ` + picks.map((pk) => `${pk.Y} ${WHY.map((w) => pk.scores.filter((s) => s.why.includes(w)).length).join('/')}`).join('; ') + '.', '');
  const qualYears = {}; for (const pk of picks) for (const s of pk.scores) if (s.qualifies) (qualYears[s.id] ||= []).push(pk.Y);
  o('Years in which each slot qualified (test year; window = trades closed before it): ' + (Object.entries(qualYears).map(([id, ys]) => `${id}: ${ys.join(', ')}`).join('; ') || 'none') + '.', '');
  J.picks = picks.map((p) => ({ Y: p.Y, pick: p.pick, fallback: p.fallback, forced: p.forced, wouldPick: p.wouldPick, one: p.one,
    scores: p.scores.map((s) => ({ slot: s.slot, n: s.n, wr: s.wr, medWin: s.medWin, avgWin: s.avgWin, streak: s.streak, loss: s.loss, lossPT: s.lossPT, avgLoss: s.avgLoss, net: s.net, dd: s.dd, cagr: s.cagr, q: s.qualifies, why: s.why, nb: s.nb })) }));
  J.fallbackYears = fb; J.qualYears = qualYears;
  if (L.cut) { o(`Truncated run (--cut ${L.cut}): picks only; nothing else is computed.`, ''); return J; }
  const P = picks.map((p) => ({ Y: p.Y, pick: p.pick })), rec = canon(chain(P, rowsOf), L.stockIdx), oneR = canon(rec17(rowsOf('ONE')), L.stockIdx);
  if (picks.every((p) => p.pick === 'ONE') && (parity(rec, oneR) || rec.some((r, k) => keyOf(r) !== keyOf(oneR[k])))) throw new Error('all-ONE record must equal ONE row for row');
  const mb = metrics14(oneR, WF_FROM), mv = metrics14(rec, WF_FROM), yb = yearly12(oneR), yv = yearly12(rec);
  const { runBook, DEF } = L.r7; const f4r = rec17(runBook(L.stocks, DEF, L.Mk).rows), f4 = metrics14(f4r, WF_FROM);
  const used = [...new Set(picks.filter((p) => !p.fallback).map((p) => p.pick))];
  const robustBad = picks.filter((p) => !p.fallback && !p.scores.find((s) => s.id === p.pick)?.nb.every((x) => x.ok)).length;
  const pre2018 = used.length > 0 && used.every((id) => (qualYears[id] || []).some((Y) => Y <= 2018));
  const eq = equalCount13(rec, oneR);
  const b8 = shufN(oneR, WF_FROM, 8), v8 = shufN(rec, WF_FROM, 8), s8 = { one: b8, pick: v8, ok: v8.cagr > b8.cagr };
  const spl = (rows, k) => (k === 'pre' ? metrics14(rows.filter((r) => r.open < CUT), WF_FROM, { sh: false }) : metrics14(rows.filter((r) => r.open >= CUT), CUT, { sh: false }));
  const sp = { pre: [spl(oneR, 'pre'), spl(rec, 'pre')], post: [spl(oneR, 'post'), spl(rec, 'post')] };
  const ctlSeeds = used.length ? recordControl(F, picks, L.stockIdx) : null, cv = ctlSeeds ? ctlVerdict17(mv, ctlSeeds) : null;
  const g = gate17(mb, mv, yb, yv, sp, cv, used.length ? eq : null, used.length ? s8 : null, { bad: robustBad, pre2018 });
  const D = rowsFactory(L, { comm: 0.60, slipMul: 2 }), recD = canon(chain(P, D.rowsOf), L.stockIdx), oneD = canon(rec17(D.rowsOf('ONE')), L.stockIdx);
  const mbD = metrics14(oneD, WF_FROM), mvD = metrics14(recD, WF_FROM);
  const spD = { pre: [spl(oneD, 'pre'), spl(recD, 'pre')], post: [spl(oneD, 'post'), spl(recD, 'post')] };
  const gD = gate17(mbD, mvD, yearly12(oneD), yearly12(recD), spD, null, null, null, { bad: robustBad, pre2018 });
  const fragile = ['g1', 'g2', 'g3', 'g4', 'g5', 'g6'].filter((k) => g[k] && !gD[k]);
  o('## 3. Per-year table (sized: 1% risk, 10 slots, 1×; each year starts at 1.0; DD = shuffle mean of 20 tie orders; trades opened that year)', '',
    '| Year | ONE ret / DD | PICK ret / DD | PICK DD ≥ ONE − 2? | ONE trades / WR | PICK trades / WR / net | Pick |', '|---|---|---|---|---|---|---|');
  for (const Y of YEARS) o(`| ${Y} | ${sg(yb[Y].ret, 1)}% / ${yb[Y].dd.toFixed(1)}% | ${sg(yv[Y].ret, 1)}% / ${yv[Y].dd.toFixed(1)}% | ${yn(yv[Y].dd >= yb[Y].dd - 2)} | ${yb[Y].n} / ${yb[Y].wr.toFixed(1)}% | ${yv[Y].n} / ${yv[Y].wr.toFixed(1)}% / ${sg(yv[Y].net)}% | ${picks.find((p) => p.Y === Y)?.pick ?? '—'} |`);
  o('', '## 4. Full metrics (ONE = One Position record; PICK = walk-forward record; F-04L = reference row, no selection)', '');
  const setsDef = [['A. Whole record, 2008–2026 (the gate set)', () => true, WF_FROM], ['B. Opened before 2020', (r) => r.open < CUT, WF_FROM], ['C. Opened 2020 or later', (r) => r.open >= CUT, CUT], ['D. Extra stocks only (96 OPEN, liquid)', (r) => extSet.has(r.sym), WF_FROM], ['E. EGX100 only', (r) => !extSet.has(r.sym), WF_FROM]];
  J.sets = {};
  for (const [name, f, from] of setsDef) {
    const list = [['ONE', metrics14(oneR.filter(f), from)], ['PICK', metrics14(rec.filter(f), from)], ['F-04L', metrics14(f4r.filter(f), from)]];
    o(`### ${name}`, ''); tables17(o, list);
    J.sets[name] = Object.fromEntries(list.map(([k, m]) => [k, slim17(m)]));
  }
  o('### What the hold did in the record', '', ...MECHH);
  const mO = mechRow('ONE', oneR, oneR), mP = mechRow('PICK', rec, oneR); o(mO.cell, mP.cell, '');
  J.mech = { one: { ...mO.v, held: mO.held, bars: mO.bars, taken: mO.taken }, pick: { ...mP.v, held: mP.held, bars: mP.bars, taken: mP.taken } };
  o('## 5. Controls', '');
  if (ctlSeeds) o(`- Record random-hold control (each picked year's trigger holds replaced by matched random non-trigger holds; ONE years unchanged; 20 seeds): control sized CAGR ${band(ctlSeeds, 'cagr')}% vs PICK ${mv.shf.cagr.toFixed(2)}% → PICK beats ${cv.beatC}/20; control median win ${band(ctlSeeds, 'medWin')}% vs PICK ${sg(mv.medWin, 2)}% → beats ${cv.beatW}/20; control WR mean ${mean(ctlSeeds.map((s) => s.wr)).toFixed(2)}% vs ${mv.wr.toFixed(2)}%; control avg loser mean ${sg(mean(ctlSeeds.map((s) => s.avgLoss)), 3)}% vs ${sg(mv.avgLoss, 3)}%; control shuffled entry streak mean ${mean(ctlSeeds.map((s) => s.sE)).toFixed(1)} vs ${mv.ss.e.toFixed(1)}.`);
  else o('- No year picked a variant (record = ONE): no record control to run.');
  o(`- Equal-count top-trade removal (k = ${eq.k} best trades by pnl from each): sized CAGR (shuffle mean) PICK ${eq.pick0.toFixed(2)}% vs ONE ${eq.one0.toFixed(2)}% → after removal ${eq.pickK.toFixed(2)}% vs ${eq.oneK.toFixed(2)}%: lead ${eq.ok ? 'kept' : 'NOT kept'}; summed net after removal ${sg(eq.netPickK)}% vs ${sg(eq.netOneK)}%.`,
    `- 8-slot book (1% risk, 8 slots, 1×, shuffle mean of 20): PICK ${v8.cagr.toFixed(2)}% / ${v8.dd.toFixed(2)}% vs ONE ${b8.cagr.toFixed(2)}% / ${b8.dd.toFixed(2)}%: CAGR lead ${s8.ok ? 'kept' : 'NOT kept'}.`,
    `- Double costs (0.60% commission, 2× slippage, same picks): ONE ${fi(mbD.n)} trades, WR ${mbD.wr.toFixed(2)}%, net ${sg(mbD.net)}%, total loss ${sg(mbD.loss)}%, median win ${sg(mbD.medWin, 2)}%, sized ${mbD.shf.cagr.toFixed(2)}% / ${mbD.shf.dd.toFixed(2)}%; PICK ${fi(mvD.n)} trades, WR ${mvD.wr.toFixed(2)}%, net ${sg(mvD.net)}%, total loss ${sg(mvD.loss)}%, median win ${sg(mvD.medWin, 2)}%, sized ${mvD.shf.cagr.toFixed(2)}% / ${mvD.shf.dd.toFixed(2)}%. Items 1–6 at double costs: ${['g1', 'g2', 'g3', 'g4', 'g5', 'g6'].map((k) => `${k} ${yn(gD[k])}`).join(', ')} (years ok ${gD.yearsOk}/19). Cost-fragile items (pass at normal costs, fail at double): ${fragile.join(', ') || 'none'}.`,
    `- Tie-order shuffle (20 seeds): PICK sized CAGR ${mv.shf.cagrMin.toFixed(2)}…${mv.shf.cagrMax.toFixed(2)}% (mean ${mv.shf.cagr.toFixed(2)}), DD ${mv.shf.ddMin.toFixed(2)}…${mv.shf.ddMax.toFixed(2)}% (mean ${mv.shf.dd.toFixed(2)}); ONE CAGR ${mb.shf.cagrMin.toFixed(2)}…${mb.shf.cagrMax.toFixed(2)}% (mean ${mb.shf.cagr.toFixed(2)}), DD ${mb.shf.ddMin.toFixed(2)}…${mb.shf.ddMax.toFixed(2)}% (mean ${mb.shf.dd.toFixed(2)}).`, '');
  o('## 6. Per-stock concentration (record vs ONE record)', '');
  const bySym = (rows) => { const m = new Map(); for (const r of rows) m.set(r.sym, (m.get(r.sym) || 0) + r.pnl); return m; };
  const nv = bySym(rec), nb0 = bySym(oneR), syms = [...new Set([...nv.keys(), ...nb0.keys()])], dl = syms.map((s) => [s, (nv.get(s) || 0) - (nb0.get(s) || 0)]).sort((a, b) => b[1] - a[1]);
  const tot = dl.reduce((x, [, d]) => x + d, 0);
  o(`- Summed-net difference PICK − ONE: ${sg(tot)}% over ${syms.length} stocks. Top 5 stocks by gain: ${dl.slice(0, 5).map(([s, d]) => `${s} ${sg(d)}%`).join(', ')}; bottom 5: ${dl.slice(-5).map(([s, d]) => `${s} ${sg(d)}%`).join(', ')}. Without the best stock the difference is ${sg(tot - (dl[0]?.[1] ?? 0))}%.`, '');
  J.conc = { tot, best: dl[0], top5: dl.slice(0, 5), bottom5: dl.slice(-5) };
  o('## 7. Plateau: each picked model and its neighbours on the whole record (hindsight, information; selection used only the training windows)', '');
  J.plateau = {};
  for (const id of used) {
    const list = [['ONE', mb], [id, metrics14(canon(rec17(rowsOf(id)), L.stockIdx), WF_FROM)], ...neighbours(id).filter((x) => slots.includes(x)).map((x) => [`${x} (nb)`, metrics14(canon(rec17(rowsOf(x)), L.stockIdx), WF_FROM)])];
    o(`### ${id} — ${describe(id)}`, ''); tables17(o, list);
    J.plateau[id] = Object.fromEntries(list.map(([k, m]) => [k, slim17(m)]));
  }
  if (!used.length) o('No year picked a variant; nothing to show.', '');
  o('## 8. Gate (PICK record vs ONE record, real fills, 2008–2026)', '', `| ${Object.values(RULES17).join(' | ')} | Years ok | CAGR | DD | Verdict |`, '|' + '---|'.repeat(12));
  o(`| ${['g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7', 'g8'].map((k) => yn(g[k])).join(' | ')} | ${g.yearsOk}/19 | ${g.cagrLabel} | ${g.ddLabel} | **${g.verdict}** |`, '');
  o(`Gate inputs: summed net ${sg(mv.net)}% vs ${sg(mb.net)}%; net w/o top 5% ${sg(mv.top5)}% vs ${sg(mb.top5)}%; sized CAGR ${mv.shf.cagr.toFixed(2)}% vs ${mb.shf.cagr.toFixed(2)}% (Δ ${sg(g.dC, 2)}); median win ${sg(mv.medWin, 2)}% vs ${sg(mb.medWin, 2)}%; avg win ${sg(mv.avgWin, 2)}% vs ${sg(mb.avgWin, 2)}%; 0–2% wins ${mv.share02.toFixed(2)}% vs ${mb.share02.toFixed(2)}%; loss/trade ${sg(mv.lossPT, 3)} vs ${sg(mb.lossPT, 3)}; avg loser ${sg(mv.avgLoss, 3)} vs ${sg(mb.avgLoss, 3)}; total loss ${sg(mv.loss)}% vs ${sg(mb.loss)}%; sized DD ${mv.shf.dd.toFixed(2)}% vs ${mb.shf.dd.toFixed(2)}% (Δ ${sg(g.dD, 2)}); years ok ${g.yearsOk}/19; WR ${mv.wr.toFixed(2)}% vs ${mb.wr.toFixed(2)}% (floor ${(mb.wr - 0.5).toFixed(2)}%); shuffled entry streak ${mv.ss.e.toFixed(2)} vs ${mb.ss.e.toFixed(2)} (alphabetical ${mv.streakE} vs ${mb.streakE}); shuffled exit streak ${mv.ss.x.toFixed(2)} vs ${mb.ss.x.toFixed(2)} (alphabetical ${mv.streakX} vs ${mb.streakX}); trades ${fi(mv.n)} vs ${fi(mb.n)}; picked years without passing neighbours ${robustBad}; every pick qualified in a window ending ≤ 2017: ${used.length ? (pre2018 ? 'yes' : 'NO (post-2018 only)') : '— (no pick)'}.`, '');
  o('Item 6 by period: ' + g.per.map((x) => `${x.k === 'pre' ? 'opened < 2020' : 'opened ≥ 2020'}: items 2 ${yn(x.g2)}, 3 ${yn(x.g3)}, 5 ${yn(x.g5)}`).join('; ') + '. ' + ['pre', 'post'].map((k) => { const [b, v] = sp[k]; return `${k === 'pre' ? 'Pre-2020' : '2020+'}: WR ${v.wr.toFixed(2)}% vs ${b.wr.toFixed(2)}%, median win ${sg(v.medWin, 2)}% vs ${sg(b.medWin, 2)}%, avg win ${sg(v.avgWin, 2)}% vs ${sg(b.avgWin, 2)}%, 0–2% ${v.share02.toFixed(2)}% vs ${b.share02.toFixed(2)}%, loss/trade ${sg(v.lossPT, 3)} vs ${sg(b.lossPT, 3)}, avg loser ${sg(v.avgLoss, 3)} vs ${sg(b.avgLoss, 3)}, total loss ${sg(v.loss)}% vs ${sg(b.loss)}%, shuffled streak E/X ${v.ss.e.toFixed(1)}/${v.ss.x.toFixed(1)} vs ${b.ss.e.toFixed(1)}/${b.ss.x.toFixed(1)}`; }).join('. ') + '.', '');
  const sa = streakAt(rec), sb = streakAt(oneR), xa = streakExit(rec), xb = streakExit(oneR);
  o(`Longest losing run (alphabetical ties): entry order PICK ${sa.n} (${sa.from} → ${sa.to}), ONE ${sb.n} (${sb.from} → ${sb.to}); exit order PICK ${xa.n} (entries ${xa.from} → ${xa.to}), ONE ${xb.n} (entries ${xb.from} → ${xb.to}).`, '',
    `Concrete models simulated (distinct variants, real fills): ${F.computed().filter((x) => x !== 'ONE').length} (${F.computed().filter((x) => x !== 'ONE').join(', ')}).`, '');
  Object.assign(J, { one: slim17(mb), rec: slim17(mv), f04l: slim17(f4), yb, yv, eq, s8, ctl: cv ? { beatC: cv.beatC, beatW: cv.beatW, seeds: ctlSeeds } : null, gate: g,
    doubleCost: { one: slim17(mbD), rec: slim17(mvD), gate: gD, fragile }, used, robustBad, pre2018, split: { pre: [slim17(sp.pre[0]), slim17(sp.pre[1])], post: [slim17(sp.post[0]), slim17(sp.post[1])] },
    recTrades: rec.map((r) => ({ sym: r.sym, open: r.open, close: r.close, pnl: +r.pnl.toFixed(4), reason: r.reason, wfPick: r.wfPick })) });
  return J;
}

// ---- synthetic sanity ------------------------------------------------------------------------------------------------------------------
function stepSynthetic(L, o, args) {
  const S = { ...L.U, bars: Object.fromEntries(L.U.symbols.map((s, k) => [s, shuffleBars(L.U.bars[s], 9500 + k)])) }, XS6 = ctx6(S, L.Mk);
  const stocks = S.symbols.map((s) => ({ sym: s, p: XS6.prep[s], ict: XS6.ict[s], d: XS6.D[s], tr: XS6.T[s], bars: S.bars[s], mintick: S.meta[s]?.mintick ?? 0.01, liq: false, IX: L.Mk.IX, BR: L.Mk.BR, valid: (r) => !spansJump(XS6.jumps, r) }));
  for (const st of stocks) st.astra = astraSeries(st.bars);
  const F = rowsFactory({ stocks }), J = {};
  const models = typeof args.models === 'string' ? args.models.split(',').filter(Boolean) : ['R-T0-k10', 'RC-T0-k10', 'R-TB-k10', 'R-TA-k10', 'H50-k10', 'RC-T0-k20'];
  o('## Synthetic-data sanity (shuffled EGX100 bars, r9 shuffleBars seeds 9500+k; EGX30 stays real; Astra recomputed on the noise; information)', '',
    'Each variant on noise against ONE and its own random-hold control (matched random non-trigger holds, 20 seeds). A look-ahead or fill bug would show as trigger holds clearly beating their random holds on noise.', '',
    '| Model | Trades | WR | Median win | Avg loser | Net/trade | Sized CAGR | Control: WR | Control: median win | Control: CAGR | Beats CAGR | Beats med win |', '|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const id of ['ONE', ...models]) {
    const r = rec17(F.rowsOf(id)), m = sub(r), sh = r.length ? shuf12(r, WF_FROM) : { cagr: 0 };
    if (id === 'ONE') { o(`| ONE | ${fi(m.n)} | ${m.wr.toFixed(1)}% | ${sg(m.medWin, 2)}% | ${sg(m.avgLoss, 2)}% | ${sg(m.netPT, 2)}% | ${sh.cagr.toFixed(2)}% | — | — | — | — | — |`); J[id] = { ...slimSub(m), cagr: sh.cagr }; continue; }
    const c = variantControl(F, id), bc = c.filter((s) => sh.cagr > s.cagr).length, bw = c.filter((s) => m.medWin > s.medWin).length;
    o(`| ${id} | ${fi(m.n)} | ${m.wr.toFixed(1)}% | ${sg(m.medWin, 2)}% | ${sg(m.avgLoss, 2)}% | ${sg(m.netPT, 2)}% | ${sh.cagr.toFixed(2)}% | ${mean(c.map((x) => x.wr)).toFixed(1)}% | ${sg(mean(c.map((x) => x.medWin)), 2)}% | ${mean(c.map((x) => x.cagr)).toFixed(2)}% | ${bc}/20 | ${bw}/20 |`);
    J[id] = { ...slimSub(m), cagr: sh.cagr, ctl: { wr: mean(c.map((x) => x.wr)), medWin: mean(c.map((x) => x.medWin)), cagr: mean(c.map((x) => x.cagr)), beatC: bc, beatW: bw } };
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
  const b = metrics14(runAll17(st, null)), v = metrics14(runAll17(st, knobsOf(id)));
  o(`## EXAM (second look): ${id} vs ONE on ${S.symbols.length} stocks, real fills, liquid entries`, ''); tables17(o, [['ONE', b], [id, v]]);
  return { b: slim17(b), v: slim17(v) };
}

async function main() {
  const args = parseArgs(), t0 = Date.now(), Lo = [], o = (...s) => Lo.push(...(s.length ? s : ['']));
  const step = args.step || 'parity', L = load17(args);
  L.r7 = await import('./r7-f04.mjs');
  L.astraRef = path.resolve(typeof args['astra-ref'] === 'string' ? args['astra-ref'] : path.join(path.dirname(fileURLToPath(import.meta.url)), '../../docs/backtests/r17/astra-check-rerun.md'));
  const lastBar = L.U.indexBars.EGX30?.reduce((m, b) => (b.date > m ? b.date : m), '') ?? '?';
  o(`<!-- r17-trigger-hold.mjs --step ${args.exam ? 'exam' : step}${L.cut ? ` --cut ${L.cut}` : ''} | ${L.U.symbols.length} EGX100 + ${L.E.symbols.length} OPEN extra stocks | last EGX30 bar ${lastBar} -->`, '');
  const J = args.exam ? stepExam(L, o, args) : step === 'parity' ? stepParity(L, o) : step === 'phasea' ? stepPhaseA(L, o) : step === 'log' ? stepLog(L, o) : step === 'wf' ? stepWf(L, o)
    : step === 'synthetic' ? stepSynthetic(L, o, args) : (() => { throw new Error('unknown --step'); })();
  o(`<!-- run time ${((Date.now() - t0) / 1000).toFixed(0)} s -->`);
  const text = Lo.join('\n');
  if (args.out) fs.writeFileSync(args.out, text + '\n');
  if (args.json) fs.writeFileSync(args.json, JSON.stringify(J, null, 1));
  process.stdout.write(text + '\n');
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) main();
