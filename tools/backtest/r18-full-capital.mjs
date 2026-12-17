// Round 18 "the full-capital lens: make each ONE trade lose less" (protocol docs/backtests/2026-12-16-r18-full-capital-protocol.md,
// commit 9d7df76). Research only: Pine, ThndrX and the shipped model are not touched. EXAM stocks are never loaded by the researcher.
//
//   node tools/backtest/r18-full-capital.mjs --data <egx-div> --extra <egx-div-extra> --step parity    [--out f.md] [--json f.json] [--cut YYYY-MM-DD]
//   node tools/backtest/r18-full-capital.mjs --data <egx-div> --extra <egx-div-extra> --step repro --cut YYYY-MM-DD --rounds r10,r11 [--out f.md] [--json f.json]
//   node tools/backtest/r18-full-capital.mjs --data <egx-div> --extra <egx-div-extra> --step rescore   [--out f.md] [--json f.json]
//   node tools/backtest/r18-full-capital.mjs --data <egx-div> --extra <egx-div-extra> --step phasea    [--out f.md] [--json f.json]
//   node tools/backtest/r18-full-capital.mjs --data <egx-div> --extra <egx-div-extra> --step log       [--out f.md] [--json f.json]
//   node tools/backtest/r18-full-capital.mjs --data <egx-div> --extra <egx-div-extra> --step wf        [--out f.md] [--json f.json] [--cut YYYY-MM-DD]
//   node tools/backtest/r18-full-capital.mjs --data <egx-div> --extra <egx-div-extra> --step synthetic [--out f.md] [--json f.json]
//   node tools/backtest/r18-full-capital.mjs ... --exam --confirm-exam --model <id>   # coordinator only; never run by the researcher
//   --cut YYYY-MM-DD truncates every bar series (stocks, EGX30, EGX70) at that date before anything is computed (load13).
//
// ---- Operational definitions, written and committed before any round-18 result was read ---------------------------------------------
// Universe, fills, record: rounds 6-17 unchanged. EGX100 + the 96 OPEN extras (point-in-time liquid entries: liquidAt at the signal bar);
//   signal = ONE's (r9 signalAt via r15 sigOf); entry next open O[i+1]; slippage 0.1% EGX30 / 0.2% others per side; commission 0.30% per
//   round trip; ATR = the repo ATR (14-bar SMA of true range, p.atr). Trades spanning an unadjusted restructuring, illiquid at entry, or
//   still open at the data end are dropped (as ONE). Record = trades opened 2008-01-01..2026-12-31.
// THE LENS (per trade, pnl % after costs, every trade = 100% of capital, one at a time): aL = mean pnl of trades with pnl <= 0 (ONE's
//   loser convention); mL = median of those; L10 = share of ALL trades with pnl < -10; worst = min pnl; G = mean ln(1 + pnl/100) (shown x100);
//   net per trade; WR; mW = median pnl of trades with pnl > 0; STK = mean of 20 shuffled tie orders of the longest losing run, entry order
//   (r14 streakShuf, seeds 14701..14720); exit order and alphabetical ties reported beside it. The sized 10-slot book (eqSim12, 1% risk,
//   10 slots, 1x, shuffle mean of 20 tie orders, seeds 9001..9020) is information only.
// PART 1 (re-score, no new rules). Concrete variants rebuilt with each round's own engine, namespaced '<round>:<id>':
//   r7:F04L (runBook DEF; the F-04L reference); r10: O/F x B1/B2 x {70,80,90} (12; the per-window ':C' slots are not concrete);
//   r11: its 21 FIXED (T, L, P, H; T02 and L06 are the same model); r12: its 27 FIXED (A-E); r13: its 24 FIXED (S, B, W and combos);
//   r14: its 19 FIXED (K, Q, M, R rows, incl. the neighbour-only Q-B70 / Q-S20); r17: its 20 (R / RC / H50).  = 124 eligible.
//   Concrete models whose composition the earlier round chose on its WHOLE record (r11's '~' K-deltas and '&' combos built on the
//   whole-window family best, r14's 3 hybrids) are re-scored for information but are NOT eligible in the walk-forward (their composition
//   used the test years). Neighbours = each round's own neighbours(); a variant without declared neighbours passes the neighbour test
//   (as in rounds 11-17). Reproduction: each round's concrete rows, run at that round's data end (--cut), must reproduce that round's
//   published whole-record n / WR / net / total loss / median win (tolerance 1e-6) before the re-score on today's data.
// PART 2 (new dynamic stops; ONE's exit otherwise unchanged: 1/3 at +3 ATR when the high clears it by max(tick, 0.1%); SMA20 runner from
//   bar signal+4 after the target; 120-bar cap). Base stop: close <= entry fill - 3 x ATR[signal] -> exit at that close. a = ATR[signal],
//   ef = entry fill (O[signal+1]). Every rule only RAISES the stop (stop = max of the active levels); exits fill at the bar's close.
//   TT-N<N>-m<m>  after N bars (bar signal+N, counted at its close) without any close >= ef + 1 x a (bars signal+1..signal+N), the stop
//                 rises to ef - m x a for the rest of the trade. N {10, 20} x m {2, 1.5}.
//   MA-<T>-m<m>   on bar i, if the market was under stress at the last market close strictly before bar i's date, and the trade is not yet
//                 armed (target not hit), the stop for bar i is ef - m x a. T = B: EGX100 breadth (r5 buildBreadth b50: % of EGX100 stocks
//                 closing above their SMA50) < 35%; T = X: EGX30 5-bar return (close k / close k-5 - 1) <= -3%. m {2, 1.5}.
//   VS<X>         skip the signal when 3 x a > X% of ef (the stock stays free; the next signal can trade). X {8, 10, 12}.
//   VK<X>         when 3 x a > X% of ef, the stop is ef x (1 - X/100) from the entry bar on. X {8, 10, 12}.
//   PA-a<a>-b<b>  once a bar's high reaches ef + a x a buffered as ONE's target (+ max(tick, 0.1%)), the stop rises to ef - b x a from that
//                 bar's close on. (a, b) in {(1,1.5), (1.5,1.5), (1.5,1), (2,1)}.
//   18 fixed variants. Neighbours: TT adjacent N (same m) and adjacent m (same N); MA adjacent m (same trigger); VS/VK adjacent X (same
//   type) and VS<->VK at the same X; PA adjacent pairs in the declared order. Families: TT, MA, VC (VS + VK), PA.
//   C (combos, cap 6 concrete): per training window, the best qualifier of each part-2 family (smallest aL, ties higher G); for the
//   families with a qualifier, the pairs (family order TT, MA, VC, PA) and, when >= 3 families qualify, the full set of their bests.
//   A combo stacks its components' rules (stop = max of all active levels; VS skips). A combo is simulated the first time a window needs
//   it while fewer than 6 combos exist (else it is logged 'not built (cap)'); it must qualify on its own rows; its neighbour test is
//   vacuous (each component already passed its own). Total new concrete variants <= 24 (asserted).
//   Parity: no knob = ONE trade for trade vs round-6 run6(ONE_M, 'r6') (asserted, 0 differ).
// Selection (per test year Y; training rows = trades CLOSED before Y-01-01, from 2001; vs ONE on the same window):
//   qualifies(v): WR >= 58%; G >= ONE's; net/trade >= ONE's; mW >= ONE's - 1 pt; STK <= ONE's + 2; trades >= 30% of ONE's; aL smaller than
//   ONE's (|aL| lower; the protocol picks the smallest aL, and a pick with a larger loser than ONE would defeat the round's aim: the
//   stricter reading); every declared neighbour's aL smaller than ONE's. Pick = the smallest |aL| (ties: higher G, then declared order).
//   None -> ONE. 2008 IS FORCED TO ONE (asserted). Record: r6 chain, then canonical order (stock index, signal bar).
// Matched random-rule controls (20 seeds; u = rng(180000 + 1000 x seed + stock index)):
//   VS: each considered signal (free stock, ONE signal) is skipped with probability = the variant's skipped share in that signal year.
//   VK: each trade, with probability = the variant's capped share in that signal year, gets stop = ef - rho x 3a with rho drawn uniformly
//       from that year's capped trades' rho = (ef - stop)/(3a).
//   TT / PA (a one-time switch): discrete hazard matched per signal year and bar offset d = bar - signal: h(Y, d) = switches of the
//       variant at d / variant trades alive and not yet switched at d; the control switches an alive, unswitched trade at d with
//       probability h(Y, d) (same level ef - m x a / ef - b x a). Which trades switch is random; the timing profile is the variant's.
//   MA: each unarmed bar is a stress bar with probability = the variant's stress share of unarmed bars in that signal year.
//   Combos: every component replaced by its own control. Record control = the record chained with each picked year's control rows.
//   Item 6 compares the record's aL with each seed's record-control aL (PICK must be smaller in >= 18/20).
// Paired t (item 7): over entries present in both records (same stock and signal date), d = min(pnl_PICK, 0) - min(pnl_ONE, 0);
//   t = mean(d) / sd(d) x sqrt(n). The per-year paired t of aL is reported as information.
// Candidate count = eligible part-1 variants + part-2 variants simulated (fixed + combos built); > 100 -> the t >= 3 bar applies.
// Gate (record vs ONE record, 2008-2026), verbatim from the protocol: 1 aL and mL smaller, L10 lower; 2 WR >= 58%; 3 G >= ONE's and
//   net/trade >= ONE's; 4 mW >= ONE's - 1 pt, STK (entry, shuffled mean) <= ONE's + 2; 5 opened 2008-2019 and 2020-2026 each keep 1 and 2;
//   6 controls >= 18/20 seeds (+ synthetic sanity, double costs reported); 7 every picked year's pick had passing neighbours, each picked
//   model qualified in >= 1 window ending <= 2017 (test year <= 2018), paired t >= 3 when candidates > 100.
//   PASS = 1-7. PROMISING = 1 and 2 hold and 3-7 hold or miss by the small margins: 3 G and net/trade each >= ONE's - 5% of |ONE's|;
//   6 >= 16/20; 7 <= 2 picked years without passing neighbours, pre-2018 met, t >= 2.5; 4 and 5 have no stated margin. Else FAIL.
// Double costs: 0.60% commission and 2x slippage on the same picks (engines with a cost option re-run; r7 / r10 rows re-priced exactly:
//   gross g = (pnl + comm)/100 + 1 scaled by (1 - 2s)(1 + s) / ((1 - s)(1 + 2s)), s = slippage).
// Phase A (information only; the protocol declares no drop rule, so nothing is dropped): where ONE's record losses sit with respect to
//   each mechanism (stop width 3a/ef, progress by bar 10/20, stress at entry / while held, high reached before a losing exit).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from './egx100-common.mjs';
import { spansJump } from './standard-report.mjs';
import { slipFor, rng } from './one-validate.mjs';
import { liquidAt } from './loss-before-target.mjs';
import { splitExtra, CUT } from './research-split.mjs';
import { loadList } from './rd-breakout.mjs';
import { asOf, streakAt } from './r5-hybrid.mjs';
import { ctx6, run6, ONE_M, chain, trainRows, parity, YEARS, WF_FROM, TRAIN_FROM } from './r6-f04.mjs';
import { streakExit } from './r8-f04.mjs';
import { runAll as runAll9, yearCuts, shuffleBars, REC_TO } from './r9-stocks.mjs';
import { spec10, makeHook, SLOTS10, neighbours10, describe10 as R10describe } from './r10-beta.mjs';
import * as R11 from './r11-sc-exit.mjs';
import * as R12 from './r12-one-loss.mjs';
import * as R13 from './r13-entry-select.mjs';
import * as R14 from './r14-regime-gate.mjs';
import * as R17 from './r17-trigger-hold.mjs';
import { eqSim12, shuf12, yearly12 } from './r12-one-loss.mjs';
import { streakShuf, metrics14, load14 } from './r14-regime-gate.mjs';
import { sigOf } from './r15-in-trade-adds.mjs';
import { astraSeries } from './research/astra/astra-check.mjs';

export const COMM = 0.30;
export const CAP = 24, COMBO_CAP = 6, WR_FLOOR = 58;
// ---- part 2 grid ---------------------------------------------------------------------------------------------------------------------
export const TT_N = [10, 20], TT_M = [2, 1.5], MA_T = ['B', 'X'], MA_M = [2, 1.5], VC_X = [8, 10, 12], PA_AB = [[1, 1.5], [1.5, 1.5], [1.5, 1], [2, 1]];
export const FAMS2 = ['TT', 'MA', 'VC', 'PA'];
export const P2_FIXED = [
  ...TT_N.flatMap((N) => TT_M.map((m) => `TT-N${N}-m${m}`)),
  ...MA_T.flatMap((t) => MA_M.map((m) => `MA-${t}-m${m}`)),
  ...VC_X.map((x) => `VS${x}`), ...VC_X.map((x) => `VK${x}`),
  ...PA_AB.map(([a, b]) => `PA-a${a}-b${b}`),
];
if (P2_FIXED.length !== 18) throw new Error('part-2 grid must have 18 fixed variants');
const comp = (id) => {
  let m = /^TT-N(\d+)-m([\d.]+)$/.exec(id); if (m && TT_N.includes(+m[1]) && TT_M.includes(+m[2])) return { fam: 'TT', tt: { N: +m[1], m: +m[2] } };
  m = /^MA-([BX])-m([\d.]+)$/.exec(id); if (m && MA_M.includes(+m[2])) return { fam: 'MA', ma: { trig: m[1], m: +m[2] } };
  m = /^V([SK])(\d+)$/.exec(id); if (m && VC_X.includes(+m[2])) return m[1] === 'S' ? { fam: 'VC', vs: +m[2] } : { fam: 'VC', vk: +m[2] };
  m = /^PA-a([\d.]+)-b([\d.]+)$/.exec(id); if (m && PA_AB.some(([a, b]) => a === +m[1] && b === +m[2])) return { fam: 'PA', pa: { a: +m[1], b: +m[2] } };
  throw new Error('unknown part-2 variant ' + id);
};
export const isCombo = (id) => id.startsWith('C[');
export const comboId = (parts) => `C[${[...parts].sort((x, y) => FAMS2.indexOf(comp(x).fam) - FAMS2.indexOf(comp(y).fam)).join('+')}]`;
export const comboParts = (id) => id.slice(2, -1).split('+');
export function knobs2(id) {
  if (id === 'ONE') return null;
  const parts = isCombo(id) ? comboParts(id) : [id], k = { tt: null, ma: null, vs: null, vk: null, pa: null, fams: [] };
  for (const p of parts) { const c = comp(p); if (k.fams.includes(c.fam)) throw new Error('two components of one family ' + id); k.fams.push(c.fam); Object.assign(k, Object.fromEntries(Object.entries(c).filter(([x]) => x !== 'fam'))); }
  return Object.freeze(k);
}
export const fam2 = (id) => (isCombo(id) ? 'C' : comp(id).fam);
export function neighbours2(id) {
  if (isCombo(id)) return [];
  const c = comp(id), adj = (arr, v) => { const q = arr.indexOf(v); return [arr[q - 1], arr[q + 1]].filter((x) => x != null); };
  if (c.tt) return [...adj(TT_N, c.tt.N).map((N) => `TT-N${N}-m${c.tt.m}`), ...adj(TT_M, c.tt.m).map((m) => `TT-N${c.tt.N}-m${m}`)];
  if (c.ma) return adj(MA_M, c.ma.m).map((m) => `MA-${c.ma.trig}-m${m}`);
  if (c.vs != null) return [...adj(VC_X, c.vs).map((x) => `VS${x}`), `VK${c.vs}`];
  if (c.vk != null) return [...adj(VC_X, c.vk).map((x) => `VK${x}`), `VS${c.vk}`];
  const q = PA_AB.findIndex(([a, b]) => a === c.pa.a && b === c.pa.b);
  return [PA_AB[q - 1], PA_AB[q + 1]].filter(Boolean).map(([a, b]) => `PA-a${a}-b${b}`);
}
export function describe2(id) {
  if (id === 'ONE') return 'ONE (next-open entry, 1/3 at +3 ATR, SMA20 runner, 3-ATR close stop, cap 120)';
  if (isCombo(id)) return comboParts(id).map(describe2).join(' AND ');
  const c = comp(id);
  if (c.tt) return `after ${c.tt.N} bars without a close ≥ entry + 1 ATR, stop → entry − ${c.tt.m} ATR`;
  if (c.ma) return `while ${c.ma.trig === 'B' ? 'EGX100 breadth (% > SMA50) < 35%' : 'EGX30 5-bar return ≤ −3%'} at the prior close, unarmed stop → entry − ${c.ma.m} ATR`;
  if (c.vs != null) return `skip the signal when 3 ATR > ${c.vs}% of the entry`;
  if (c.vk != null) return `when 3 ATR > ${c.vk}% of the entry, stop at entry − ${c.vk}%`;
  return `once the high clears entry + ${c.pa.a} ATR, stop → entry − ${c.pa.b} ATR`;
}

// ---- part 1 registry -------------------------------------------------------------------------------------------------------------------
const R11_INFO = ['L06~t15', 'L06~t25', 'L06~g25', 'L06~g40', 'L06~k10', 'L06~k16', 'P06~t15', 'P06~t25', 'P06~g25', 'P06~g40', 'P06~k10', 'P06~k16',
  'L06&P06', 'L06&H06', 'L06&L06~g25', 'P06&H06', 'P06&L06~g25', 'H06&L06~g25', 'L06&P06&H06&L06~g25'];
const R14_INFO = ['K-B80+M<40', 'Q-S30+M<40', 'Q-S30+M<30'];
export const P1 = [
  { r: 'r7', ids: ['F04L'], info: [] },
  { r: 'r10', ids: [...SLOTS10.O, ...SLOTS10.F].filter((x) => !x.endsWith(':C')), info: [] },
  { r: 'r11', ids: Object.keys(R11.FIXED), info: R11_INFO },
  { r: 'r12', ids: Object.keys(R12.FIXED), info: [] },
  { r: 'r13', ids: [...R13.SLOTS], info: [] },
  { r: 'r14', ids: Object.keys(R14.FIXED), info: R14_INFO },
  { r: 'r17', ids: [...R17.ALL_SLOTS], info: [] },
];
export const P1_ELIG = P1.flatMap((g) => g.ids.map((id) => `${g.r}:${id}`));
export const P1_INFO = P1.flatMap((g) => g.info.map((id) => `${g.r}:${id}`));
if (P1_ELIG.length !== 124) throw new Error('part-1 eligible count changed: ' + P1_ELIG.length);
export const isP1 = (gid) => /^r\d+:/.test(gid);
const split1 = (gid) => { const k = gid.indexOf(':'); return [gid.slice(0, k), gid.slice(k + 1)]; };
export function neighbours1(gid) {
  const [r, id] = split1(gid);
  const nb = r === 'r7' ? [] : r === 'r10' ? neighbours10(id) : r === 'r11' ? R11.neighbours(id) : r === 'r12' ? R12.neighbours(id) : r === 'r13' ? R13.neighbours(id)
    : r === 'r14' ? R14.neighbours(id) : r === 'r17' ? R17.neighbours(id) : (() => { throw new Error('unknown round ' + gid); })();
  return nb.map((x) => `${r}:${x}`);
}
export const neighboursAny = (id) => (id === 'ONE' ? [] : isP1(id) ? neighbours1(id) : neighbours2(id));
export const famAny = (id) => (id === 'ONE' ? 'ONE' : isP1(id) ? split1(id)[0] : fam2(id));
export function describeAny(id) {
  if (id === 'ONE' || !isP1(id)) return describe2(id);
  const [r, x] = split1(id);
  try { return r === 'r7' ? 'F-04L (round 7 runBook DEF)' : r === 'r10' ? R10describe(x) : r === 'r11' ? R11.describe(x) : r === 'r12' ? R12.describe(x) : r === 'r13' ? R13.describe(x) : r === 'r14' ? R14.describe(x) : R17.describe(x); }
  catch { return id; }
}

// ---- market stress ---------------------------------------------------------------------------------------------------------------------
// per stock: Uint8Array stress flag for bar i read on the last market date STRICTLY before bar i's date
export function stressOf(st, trig, Mk) {
  st._str18 ||= {};
  if (st._str18[trig]) return st._str18[trig];
  const n = st.bars.length, out = new Uint8Array(n), S = trig === 'B' ? Mk.BR : Mk.IX;
  for (let i = 0; i < n; i++) {
    const d = st.bars[i].date; let k = asOf(S.dates, d); if (k >= 0 && S.dates[k] === d) k--;
    if (k < 0) continue;
    if (trig === 'B') { const v = Mk.BR.b50[k]; out[i] = Number.isFinite(v) && v < 35 ? 1 : 0; }
    else if (k >= 5) { const r = Mk.IX.c[k] / Mk.IX.c[k - 5] - 1; out[i] = r <= -0.03 ? 1 : 0; }
  }
  st._str18[trig] = out;
  return out;
}

// ---- simulator ---------------------------------------------------------------------------------------------------------------------------
// ONE's exit (exit17 base, same float expressions) with dynamic stop levels. hk = { tt(i, d, prog) -> bool (switch now), pa(i, d) -> bool,
// ma(i) -> bool (stress on bar i) }; levels tt / pa / ma in price; stop0 = the initial stop (ef - 3a, or the VK level).
export function exit18(p, d, i0, ef, a, buf, stop0, kn, hk) {
  const C = p.C, H = p.H, n = C.length, s20 = d.st.sma20;
  const actLvl = ef + 3 * a, actHit = buf(actLvl), cap = i0 + 120, lv1 = ef + a;
  const ttL = kn?.tt ? ef - kn.tt.m * a : null, paL = kn?.pa ? ef - kn.pa.b * a : null, maL = kn?.ma ? ef - kn.ma.m * a : null;
  let val = 0, held = 1, act = -1, prog = false, tt = -1, pa = -1, maBars = 0, unarmed = 0;
  const out = (j, X, reason, kind) => { val += held * X; held = 0; return { j, val, reason, act, tt, pa, maBars, unarmed, kind }; };
  for (let i = i0 + 1; i < n; i++) {
    if (C[i] >= lv1) prog = true;
    if (ttL !== null && tt < 0 && hk.tt(i, i - i0, prog)) tt = i;
    if (paL !== null && pa < 0 && hk.pa(i, i - i0)) pa = i;
    let stop = stop0, kind = 'base';
    if (tt >= 0 && ttL > stop) { stop = ttL; kind = 'TT'; }
    if (pa >= 0 && paL > stop) { stop = paL; kind = 'PA'; }
    if (act < 0) {
      unarmed++;
      if (maL !== null && hk.ma(i)) { maBars++; if (maL > stop) { stop = maL; kind = 'MA'; } }
      if (C[i] <= stop) return out(i, C[i], 'Stop', kind);
      if (H[i] >= actHit) { act = i; val += held * (1 / 3) * actLvl; held = held * (1 - 1 / 3); if (i === cap) return out(i, C[i], 'Target, then Time'); }
      else if (i === cap) return out(i, C[i], 'Time');
    } else {
      if (C[i] <= stop) return out(i, C[i], 'Target, then Stop', kind);
      if (i > i0 + 3) { if (s20[i]) return out(i, C[i], 'Target, then Trail'); }
      if (i === cap) return out(i, C[i], 'Target, then Time');
    }
  }
  return null;
}
// opt.cost { comm, slipMul }; opt.ctl = control spec (ctlSpec) with opt.r = rng; opt.stats = collector
export function simStock18(st, kn, opt = {}) {
  const p = st.p, O = p.O, H = p.H, n = p.C.length, sig = sigOf(st), rows = [], tick = st.mintick ?? 0.01, buf = (x) => x + Math.max(tick, 0.001 * x);
  const comm = opt.cost?.comm ?? COMM, slip = (slipFor(st.sym) / 100) * (opt.cost?.slipMul ?? 1), K = opt.ctl, u = opt.r, S = opt.stats;
  const str = kn?.ma && !K ? stressOf(st, kn.ma.trig, st.Mk) : null;
  let busy = -1;
  for (let i = 260; i < n - 2; i++) {
    if (i <= busy) continue;
    const src = sig[i];
    if (!src) continue;
    const a = p.atr[i], ef = O[i + 1], Y = +p.bars[i].date.slice(0, 4), wide = 100 * 3 * a / ef;
    if (kn?.vs != null) {
      const skip = K ? u() < (K.vs.get(Y) ?? 0) : wide > kn.vs;
      if (S) { const s = (S.vs[Y] ||= [0, 0]); s[0]++; if (skip) s[1]++; }
      if (skip) continue;
    }
    let stop0 = ef - 3 * a, vk = false;
    if (kn?.vk != null) {
      if (K) { const z = K.vk.get(Y); if (z && u() < z.share) { const rho = z.rho[Math.floor(u() * z.rho.length)]; stop0 = ef - rho * 3 * a; vk = true; } }
      else if (wide > kn.vk) { stop0 = ef * (1 - kn.vk / 100); vk = true; }
    }
    const paHit = kn?.pa ? buf(ef + kn.pa.a * a) : Infinity;
    const hk = K ? {
      tt: (q, dd) => { const h = K.tt?.get(Y)?.get(dd) ?? 0; return h > 0 && u() < h; },
      pa: (q, dd) => { const h = K.pa?.get(Y)?.get(dd) ?? 0; return h > 0 && u() < h; },
      ma: () => { const s = K.ma?.get(Y) ?? 0; return s > 0 && u() < s; },
    } : { tt: (q, dd, prog) => !prog && dd >= kn.tt.N, pa: (q) => H[q] >= paHit, ma: (q) => str[q] === 1 };
    const x = exit18(p, st.d, i, ef, a, buf, stop0, kn, hk);
    if (!x) continue;
    busy = x.j;
    const pnl = 100 * ((x.val * (1 - slip)) / (ef * (1 + slip)) - 1) - comm, stopPct = 100 * (ef - stop0) / ef;
    rows.push({ sym: st.sym, open: p.bars[i].date, close: p.bars[x.j].date, t: p.bars[i].time, pnl, R: pnl / stopPct, stopPct, bars: x.j - i, src, reason: x.reason,
      targetHit: x.act >= 0, openIdx: i, closeIdx: x.j, entryIdx: i + 1, sigIdx: i, sigDate: p.bars[i].date, e: ef, e1: ef, a, act: x.act, dep: 1,
      kind: x.kind, tt: x.tt, pa: x.pa, maBars: x.maBars, unarmed: x.unarmed, vk, rho: (ef - stop0) / (3 * a), wide, Y });
  }
  return rows;
}
export function runAll18(stocks, kn, opt = {}) {
  const out = [];
  stocks.forEach((st, k) => {
    const r = opt.ctl ? rng(180000 + 1000 * opt.seed + k) : null;
    for (const row of simStock18(st, kn, { cost: opt.cost, ctl: opt.ctl, r, stats: opt.stats })) if (st.valid(row)) out.push(row);
  });
  return out;
}
// control spec from a variant's rows + stats (all years; keyed by signal year)
export function ctlSpec(kn, rows, stats) {
  const K = { vs: new Map(), vk: new Map(), tt: null, pa: null, ma: null };
  if (kn.vs != null) for (const [Y, [c, s]] of Object.entries(stats.vs || {})) K.vs.set(+Y, c ? s / c : 0);
  const byY = new Map(); for (const r of rows) { if (!byY.has(r.Y)) byY.set(r.Y, []); byY.get(r.Y).push(r); }
  if (kn.vk != null) for (const [Y, a] of byY) { const v = a.filter((r) => r.vk); K.vk.set(Y, { share: v.length / a.length, rho: v.map((r) => r.rho) }); }
  const hazard = (f) => {
    const M = new Map();
    for (const [Y, a] of byY) {
      const sw = new Map(), alive = new Map();
      for (const r of a) {
        const life = r.closeIdx - r.openIdx, s = r[f] >= 0 ? r[f] - r.openIdx : Infinity;
        for (let d = 1; d <= Math.min(life, s); d++) alive.set(d, (alive.get(d) || 0) + 1);
        if (Number.isFinite(s)) sw.set(s, (sw.get(s) || 0) + 1);
      }
      M.set(Y, new Map([...sw].map(([d, c]) => [d, c / alive.get(d)])));
    }
    return M;
  };
  if (kn.tt) K.tt = hazard('tt');
  if (kn.pa) K.pa = hazard('pa');
  if (kn.ma) { K.ma = new Map(); for (const [Y, a] of byY) { const u = a.reduce((s, r) => s + r.unarmed, 0), m = a.reduce((s, r) => s + r.maBars, 0); K.ma.set(Y, u ? m / u : 0); } }
  return K;
}

// ---- metrics ------------------------------------------------------------------------------------------------------------------------------
const median = (a) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
export const rec18 = (rows) => rows.filter((r) => r.open >= WF_FROM && r.open <= REC_TO);
export function lens(rows) {
  const n = rows.length, W = [], Lq = []; let g = 0, net = 0, l10 = 0, worst = Infinity;
  for (const r of rows) { if (r.pnl > 0) W.push(r.pnl); else Lq.push(r.pnl); g += Math.log(1 + r.pnl / 100); net += r.pnl; if (r.pnl < -10) l10++; if (r.pnl < worst) worst = r.pnl; }
  const loss = Lq.reduce((s, x) => s + x, 0), win = W.reduce((s, x) => s + x, 0), aL = Lq.length ? loss / Lq.length : 0, aW = W.length ? win / W.length : 0;
  return { n, wr: n ? 100 * W.length / n : 0, mW: median(W), mL: median(Lq), aL, aW, payoff: aL ? aW / -aL : 0, share02: n ? 100 * W.filter((x) => x <= 2).length / n : 0,
    L10: n ? 100 * l10 / n : 0, worst: n ? worst : 0, G: n ? 100 * g / n : 0, net, netPT: n ? net / n : 0, loss, win, nL: Lq.length };
}
// full metrics: metrics14 (top5, pf, streaks alpha + shuffled, sized shuffle mean) + the lens
export function full(rows, from = WF_FROM, sh = true) { const m = metrics14(rows, from, { sh }); return { ...m, ...lens(rows), ss: m.ss, streakE: m.streakE, streakX: m.streakX }; }
export const slimF = (m) => ({ n: m.n, wr: m.wr, mW: m.mW, mL: m.mL, aL: m.aL, aW: m.aW, payoff: m.payoff, share02: m.share02, L10: m.L10, worst: m.worst, G: m.G, net: m.net, netPT: m.netPT,
  loss: m.loss, win: m.win, top5: m.top5, pf: m.pf, streakE: m.streakE, streakX: m.streakX, ssE: m.ss?.e, ssX: m.ss?.x, cagr: m.shf?.cagr, dd: m.shf?.dd });
// window stats for selection; STK computed lazily (only when the cheap tests pass, or when asked)
export function wstats18(rows) { const m = lens(rows); let s = null; return { ...m, stk: () => (s ??= rows.length ? streakShuf(rows).e : 0) }; }

// ---- selection ---------------------------------------------------------------------------------------------------------------------------
export const WHY = ['WR', 'G', 'netPT', 'mW', 'n30', 'aL', 'STK', 'nb'];
// trainOf(id) -> rows; slots = eligible ids in declared order; combos: { make(parts) -> id | null } (null = cap reached)
export function selectWin18(trainOf, { forceOne = false, slots, combos = null } = {}) {
  const cache = new Map(), sc = (id) => { if (!cache.has(id)) cache.set(id, wstats18(trainOf(id))); return cache.get(id); };
  const one = sc('ONE'), oneStk = one.stk();
  const cheap = (s) => ({ WR: s.wr >= WR_FLOOR, G: s.G >= one.G, netPT: s.netPT >= one.netPT, mW: s.mW >= one.mW - 1, n30: s.n >= 0.3 * one.n, aL: s.n > 0 && s.aL > one.aL });
  const score = (id, nbVacuous = false) => {
    const s = sc(id), t = cheap(s), why = Object.keys(t).filter((k) => !t[k]);
    let stk = null; if (!why.length) { stk = s.stk(); if (!(stk <= oneStk + 2)) why.push('STK'); }
    const nb = nbVacuous ? [] : neighboursAny(id).map((x) => ({ id: x, aL: sc(x).aL, ok: sc(x).n > 0 && sc(x).aL > one.aL }));
    if (!nb.every((x) => x.ok)) why.push('nb');
    return { id, n: s.n, wr: s.wr, G: s.G, netPT: s.netPT, mW: s.mW, aL: s.aL, mL: s.mL, L10: s.L10, stk, nb, why, qualifies: !why.length };
  };
  const scores = slots.map((id) => score(id));
  const better = (x, s) => !x || s.aL > x.aL || (s.aL === x.aL && s.G > x.G);
  const built = [], skipped = [];
  if (combos) {
    const best = {};
    for (const f of FAMS2) best[f] = scores.filter((s) => s.qualifies && !isP1(s.id) && !isCombo(s.id) && fam2(s.id) === f).reduce((x, s) => (better(x, s) ? s : x), null);
    const fs_ = FAMS2.filter((f) => best[f]), sets = [];
    for (let i = 0; i < fs_.length; i++) for (let j = i + 1; j < fs_.length; j++) sets.push([fs_[i], fs_[j]]);
    if (fs_.length >= 3) sets.push(fs_);
    for (const set of sets) {
      const id = combos.make(set.map((f) => best[f].id));
      if (!id) { skipped.push(comboId(set.map((f) => best[f].id))); continue; }
      const s = score(id, true); scores.push(s); built.push(id);
    }
  }
  const top = scores.filter((s) => s.qualifies).reduce((x, s) => (better(x, s) ? s : x), null);
  const pick = forceOne ? null : top;
  return { one: { ...one, stk: oneStk }, scores, pick: pick ? pick.id : 'ONE', fallback: !pick, forced: forceOne, wouldPick: top ? top.id : 'ONE', combosBuilt: built, combosSkipped: skipped };
}

// ---- gate ----------------------------------------------------------------------------------------------------------------------------
export const RULES18 = { g1: '1 aL, mL smaller; L10 lower', g2: '2 WR ≥ 58%', g3: '3 G, net/trade ≥ ONE', g4: '4 mW ≥ ONE − 1; STK ≤ ONE + 2', g5: '5 both periods keep 1+2', g6: '6 controls ≥ 18/20', g7: '7 robust, pre-2018, t' };
const g1of = (v, b) => v.aL > b.aL && v.mL > b.mL && v.L10 < b.L10;
const g2of = (v) => v.wr >= WR_FLOOR;
// v / b: full(); sp: { pre: [b, v], post: [b, v] }; cv: { beat } | null; robust: { bad, pre2018, t, cands }
export function gate18(b, v, sp, cv, robust) {
  const tBar = robust.cands > 100 ? 3 : 2;
  const g = {
    g1: g1of(v, b), g2: g2of(v), g3: v.G >= b.G && v.netPT >= b.netPT, g4: v.mW >= b.mW - 1 && v.ss.e <= b.ss.e + 2,
    g5: ['pre', 'post'].every((k) => g1of(sp[k][1], sp[k][0]) && g2of(sp[k][1])),
    g6: cv ? cv.beat >= 18 : null,
    g7: robust.bad === 0 && robust.pre2018 && robust.t >= tBar, tBar,
  };
  const s3 = g.g3 || (v.G >= b.G - 0.05 * Math.abs(b.G) && v.netPT >= b.netPT - 0.05 * Math.abs(b.netPT));
  const s6 = g.g6 === null || g.g6 || cv.beat >= 16;
  const s7 = g.g7 || (robust.bad <= 2 && robust.pre2018 && robust.t >= 2.5);
  const keys = ['g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7'].filter((k) => g[k] !== null);
  g.verdict = keys.every((k) => g[k]) ? 'PASS' : g.g1 && g.g2 && s3 && g.g4 && g.g5 && s6 && s7 ? 'PROMISING' : 'FAIL';
  g.miss = keys.filter((k) => !g[k]);
  return g;
}
const keyE = (r) => `${r.sym}|${r.open}`;
export function pairedT(rec, one) {
  const A = new Map(one.map((r) => [keyE(r), r])), d = [];
  for (const r of rec) { const o = A.get(keyE(r)); if (o) d.push(Math.min(r.pnl, 0) - Math.min(o.pnl, 0)); }
  const m = mean(d), sd = Math.sqrt(d.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, d.length - 1));
  return { n: d.length, mean: m, sd, t: sd > 0 ? (m / sd) * Math.sqrt(d.length) : 0 };
}

// ---- loading / rows ----------------------------------------------------------------------------------------------------------------
export function load18(args) {
  const L = load14(args);   // EGX100 + splitExtra(...).open only (load13: --cut, Astra, r10 cuts); r14 breadth / block cuts attached
  L.cuts = yearCuts(L.stocks); L.hook10 = makeHook(L.C10);
  L.stockIdx = new Map(L.stocks.map((s, k) => [s.sym, k]));
  for (const st of L.stocks) st.Mk = L.Mk;
  return L;
}
export const canon18 = (rows, stockIdx) => [...rows].sort((a, b) => stockIdx.get(a.sym) - stockIdx.get(b.sym) || (a.open < b.open ? -1 : a.open > b.open ? 1 : 0) || (a.openIdx ?? 0) - (b.openIdx ?? 0));
function reprice(rows, slipMul, comm) {
  return rows.map((r) => { const s = slipFor(r.sym) / 100, g = (r.pnl + COMM) / 100 + 1, g2 = g * ((1 - slipMul * s) * (1 + s)) / ((1 - s) * (1 + slipMul * s)); return { ...r, pnl: 100 * (g2 - 1) - comm }; });
}
export function p1Rows(L, gid, cost = null) {
  const [r, id] = split1(gid);
  if (r === 'r7') { const rows = L.r7.runBook(L.stocks, L.r7.DEF, L.Mk).rows; return cost ? reprice(rows, cost.slipMul, cost.comm) : rows; }
  if (r === 'r10') { const s = spec10(id), rule = { base: s.base, k: s.k }, rows = runAll9(L.stocks, () => rule, L.cuts, { hook: L.hook10 }); return cost ? reprice(rows, cost.slipMul, cost.comm) : rows; }
  if (r === 'r11') return R11.runAll11(L.stocks, R11.knobsOf(id), { cost });
  if (r === 'r12') return R12.runAll12(L.stocks, R12.knobsOf(id), { cost });
  if (r === 'r13') return R13.runAll13(L.stocks, R13.knobsOf(id), { cost });
  if (r === 'r14') return R14.runAll14(L.stocks, R14.knobsOf(id), { cost, cuts: L.CUTS });
  if (r === 'r17') return R17.runAll17(L.stocks, R17.knobsOf(id), { cost });
  throw new Error('unknown part-1 id ' + gid);
}
function rowsFactory(L, cost = null) {
  const cache = new Map(), stats = new Map(), ctl = new Map(), p2 = new Set();
  const rowsOf = (id) => {
    if (!cache.has(id)) {
      if (id === 'ONE' || !isP1(id)) {
        const S = { vs: {} };
        cache.set(id, runAll18(L.stocks, knobs2(id), { cost, stats: S })); stats.set(id, S);
        if (id !== 'ONE') { p2.add(id); if (p2.size > CAP) throw new Error(`new concrete variant cap ${CAP} exceeded: ${[...p2].join(', ')}`); if ([...p2].filter(isCombo).length > COMBO_CAP) throw new Error('combo cap exceeded'); }
      } else cache.set(id, p1Rows(L, id, cost));
    }
    return cache.get(id);
  };
  const recOf = (id) => canon18(rec18(rowsOf(id)), L.stockIdx);
  const ctlRows = (id, seed) => {
    if (id === 'ONE') return rowsOf(id);
    const key = `${id}|${seed}`;
    if (ctl.has(key)) return ctl.get(key);
    if (isP1(id)) {
      // part-1 picks (added after the first wf run showed only part-1 picks, so the protocol's item-6 control exists for them):
      // r17 holds -> round 17's own matched random-hold control (ctlOf17); entry filters / blocks (r10, r13, r14) -> random skip of the
      // same share per signal year (share_Y = 1 - variant trades / ONE trades, by signal year); other rounds: no control (null).
      const [r, x] = split1(id);
      if (r === 'r17') { const M = new Map(); R17.runAll17(L.stocks, R17.knobsOf(x), { cost, match: M }); ctl.set(key, R17.runAll17(L.stocks, R17.knobsOf(x), { cost, ctlOf: R17.ctlOf17(M, seed) })); }
      else if (r === 'r10' || r === 'r13' || r === 'r14') {
        const cnt = (rows) => { const m = new Map(); for (const q of rows) { const Y = +q.open.slice(0, 4); m.set(Y, (m.get(Y) || 0) + 1); } return m; };
        if (!ctl.has(`${id}|K`)) {
          // share calibrated so the control's trade count per signal year matches the variant's: s1 = 1 - n_var / n_ONE, one calibration run
          // (seed 0), then keep_2 = keep_1 x n_var / n_ctl1 (a skip frees the stock, so random skipping alone takes more trades)
          const a = cnt(rowsOf(id)), b = cnt(rowsOf('ONE')), K1 = { vs: new Map([...b].map(([Y, n]) => [Y, Math.max(0, 1 - (a.get(Y) || 0) / n)])), vk: new Map() };
          const c1 = cnt(runAll18(L.stocks, knobs2('VS8'), { cost, ctl: K1, seed: 100 }));
          ctl.set(`${id}|K`, { vs: new Map([...K1.vs].map(([Y, s]) => [Y, Math.min(1, Math.max(0, 1 - (1 - s) * (a.get(Y) || 0) / Math.max(1, c1.get(Y) || 0)))])), vk: new Map() });
        }
        ctl.set(key, runAll18(L.stocks, knobs2('VS8'), { cost, ctl: ctl.get(`${id}|K`), seed: 100 + seed }));
      } else ctl.set(key, null);
      return ctl.get(key);
    }
    const kn = knobs2(id), K = ctlSpec(kn, rowsOf(id), stats.get(id)); ctl.set(key, runAll18(L.stocks, kn, { cost, ctl: K, seed }));
    return ctl.get(key);
  };
  return { rowsOf, recOf, ctlRows, statsOf: (id) => stats.get(id), p2: () => [...p2] };
}
const keyOf = (r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(9)}`;

// ---- formatting ---------------------------------------------------------------------------------------------------------------------
const fi = (x) => Math.round(x).toLocaleString('en-US');
const sg = (x, d = 0) => (!Number.isFinite(x) ? '—' : (x >= 0 ? '+' : '−') + (d ? Math.abs(x).toFixed(d) : fi(Math.abs(x))));
const pc = (x, d = 1) => (Number.isFinite(x) ? x.toFixed(d) + '%' : '—');
const yn = (x) => (x === null || x === undefined ? '—' : x ? '✅' : '❌');
// column: [header, key, fmt, dir(+1 higher better, -1 lower better, 0 none)]
const COLS = {
  a: [['Trades', 'n', (x) => fi(x), 0], ['WR', 'wr', (x) => pc(x, 1), 1], ['Med win', 'mW', (x) => sg(x, 2) + '%', 1], ['Med loss', 'mL', (x) => sg(x, 2) + '%', 1], ['Payoff', 'payoff', (x) => x.toFixed(2), 1],
    ['Avg win', 'aW', (x) => sg(x, 2) + '%', 1], ['Avg loser (aL)', 'aL', (x) => sg(x, 2) + '%', 1], ['0–2% wins', 'share02', (x) => pc(x, 1), -1], ['L10', 'L10', (x) => pc(x, 1), -1], ['Worst', 'worst', (x) => sg(x, 1) + '%', 1]],
  b: [['Total win', 'win', (x) => sg(x) + '%', 1], ['Total loss', 'loss', (x) => sg(x) + '%', 1], ['Net', 'net', (x) => sg(x) + '%', 1], ['Net/trade', 'netPT', (x) => sg(x, 2) + '%', 1], ['Net w/o top 5%', 'top5', (x) => sg(x) + '%', 1],
    ['PF', 'pf', (x) => x.toFixed(2), 1], ['G ×100', 'G', (x) => sg(x, 3), 1], ['Sized CAGR', 'cagr', (x) => pc(x, 2), 1], ['Sized DD', 'dd', (x) => pc(x, 1), 1]],
  c: [['Entry streak (alpha)', 'streakE', (x) => String(x), -1], ['Entry STK (shuffled mean)', 'ssE', (x) => x.toFixed(1), -1], ['Exit streak (alpha)', 'streakX', (x) => String(x), -1], ['Exit (shuffled mean)', 'ssX', (x) => x.toFixed(1), -1]],
};
const mark = (v, b, dir, d = 6) => { if (!dir || !Number.isFinite(v) || !Number.isFinite(b)) return ''; const x = +v.toFixed(d), y = +b.toFixed(d); return x === y ? '' : (dir > 0 ? x > y : x < y) ? ' 🟢' : ' 🔴'; };
// list: [[label, slimF], ...]; ref index 0 = baseline (bold)
export function tables18(o, list, legend = '') {
  const b = list[0][1];
  for (const [key, title] of [['a', '(a) Trade quality and the lens'], ['b', '(b) Money, compounding, sized book (info)'], ['c', '(c) Losing streaks (lower is better)']]) {
    const C = COLS[key];
    o(`${title}${legend ? ' — ' + legend : ''}`, '', `| Model | ${C.map((c) => c[0]).join(' | ')} |`, '|' + '---|'.repeat(C.length + 1));
    list.forEach(([lab, m], k) => {
      const cells = C.map(([, f, fmt, dir]) => { const v = m[f]; const s = Number.isFinite(v) ? fmt(v) : '—'; return k === 0 ? `**${s}**` : s + mark(v, b[f], dir); });
      o(`| ${k === 0 ? `**${lab}**` : lab} | ${cells.join(' | ')} |`);
    });
    o('');
  }
}

// ---- parity ------------------------------------------------------------------------------------------------------------------------------
function checkParity(L, F, o) {
  const one6 = [...run6(L.U, L.X, ONE_M, 'r6'), ...run6(L.E, L.XE, ONE_M, 'r6', true)], mine = F.rowsOf('ONE'), dif = parity(one6, mine);
  o(`- Parity: r18 engine at the base setting (no knob) ${fi(mine.length)} trades vs round-6 run6(ONE_M, 'r6') ${fi(one6.length)} trades (EGX100 + 96 OPEN extras, all years): ${dif} differ: **${dif ? 'DIFFERENT' : 'identical'}**.`);
  if (dif) throw new Error('ONE parity failed');
  const r17 = R17.runAll17(L.stocks, null), d17 = parity(r17, mine);
  o(`- Cross-check: r17 engine at its base setting ${fi(r17.length)} trades: ${d17} differ.`);
  if (d17) throw new Error('r17 parity failed');
  const P = YEARS.map((Y) => ({ Y, pick: 'ONE' })), chA = chain(P, () => one6), chB = canon18(chain(P, () => mine), L.stockIdx), dch = parity(chA, chB);
  o(`- Record chain: chain with ONE every year ${fi(chB.length)} trades vs r6 chain on run6 ${fi(chA.length)}: ${dch} differ.`);
  if (dch) throw new Error('chain parity failed');
  const one = full(F.recOf('ONE'));
  o('- Published (round 17, data to 2026-12-16): ONE 4,268 trades 2008–2026, WR 61.88%, net +21,479%, total loss −22,873%, avg loser −14.058%, median win +11.20%, |median loss| 13.73%, entry streak 16 / 17.9 shuffled mean, shuffle-mean sized 13.18% / −35.72%. Protocol: WR 61.9%, mW +11.20%, mL −13.73%, aL −14.06%, 4,268 trades.',
    `- Here: ONE ${fi(one.n)} trades, WR ${one.wr.toFixed(2)}%, net ${sg(one.net)}%, net/trade ${sg(one.netPT, 3)}%, total loss ${sg(one.loss)}%, aL ${sg(one.aL, 3)}%, mL ${sg(one.mL, 2)}%, mW ${sg(one.mW, 2)}%, L10 ${one.L10.toFixed(2)}%, worst ${sg(one.worst, 2)}%, G×100 ${sg(one.G, 4)}, entry streak ${one.streakE} / ${one.ss.e.toFixed(1)} shuffled mean, exit ${one.streakX} / ${one.ss.x.toFixed(1)}, sized (shuffle mean) ${one.shf.cagr.toFixed(2)}% / ${one.shf.dd.toFixed(2)}%.`, '');
  return { n6: one6.length, n: mine.length, dif, d17, chain: dch, one: slimF(one) };
}
function stepParity(L, o) { const F = rowsFactory(L); o('## Parity and baseline reproduction', ''); return { parity: checkParity(L, F, o) }; }

// ---- part 1: reproduction at each round's own data end ----------------------------------------------------------------------------
const DOCS = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../docs/backtests');
function published(r) {
  const J = (f) => JSON.parse(fs.readFileSync(path.join(DOCS, f), 'utf8'));
  const pick = (m) => ({ n: m.n, wr: m.wr, net: m.net, loss: m.loss, medWin: m.medWin });
  if (r === 'r7') { const w = J('r17/wf.json'); return { ONE: pick(w.one), F04L: pick(w.f04l) }; }
  if (r === 'r10') { const w = J('r10/wf.json'), out = {}; for (const b of ['O', 'F']) for (const [id, m] of Object.entries(w.bases[b].log)) out[id] = pick(m); return out; }
  const w = J(`${r}/log.json`).whole, out = {};
  for (const [id, x] of Object.entries(w)) out[id] = pick(x.m);
  return out;
}
function stepRepro(L, o, args) {
  const rounds = String(args.rounds || '').split(',').filter(Boolean), J = {};
  o(`## Reproduction at data end ${L.cut ?? '(none)'} (rounds ${rounds.join(', ')})`, '', '| Variant | Here n / WR / net / total loss / med win | Published | Max abs diff | Match |', '|---|---|---|---|---|');
  const F = rowsFactory(L);
  for (const r of rounds) {
    const pub = published(r), g = P1.find((x) => x.r === r);
    for (const id of ['ONE', ...g.ids, ...g.info]) {
      const key = id === 'ONE' ? 'ONE' : r === 'r7' ? 'F04L' : id;
      if (!pub[key]) { o(`| ${r}:${id} | — | not published | — | — |`); continue; }
      const rows = id === 'ONE' ? rec18(F.rowsOf('ONE')) : rec18(p1Rows(L, `${r}:${id}`)), b = lens(rows), W = rows.filter((x) => x.pnl > 0).map((x) => x.pnl);
      const here = { n: b.n, wr: b.wr, net: b.net, loss: b.loss, medWin: median(W) }, p = pub[key];
      // exact = every field equal up to float summation order (|diff| <= 1e-9 x max(1, |published|)); close = trades within 0.1% and
      // net / total loss within 0.2% (relative) — reported separately, never counted as exact
      const rel = Math.max(...Object.keys(here).map((k) => Math.abs(here[k] - p[k]) / Math.max(1, Math.abs(p[k]))));
      const close = Math.abs(here.n - p.n) <= 0.001 * p.n && Math.abs(here.net - p.net) <= 0.002 * Math.abs(p.net) && Math.abs(here.loss - p.loss) <= 0.002 * Math.abs(p.loss);
      const ok = rel <= 1e-9, lab = ok ? '✅ exact' : close ? '≈ within 0.1% / 0.2%' : '❌';
      o(`| ${r}:${id} | ${fi(here.n)} / ${here.wr.toFixed(3)}% / ${sg(here.net, 2)}% / ${sg(here.loss, 2)}% / ${sg(here.medWin, 3)}% | ${fi(p.n)} / ${p.wr.toFixed(3)}% / ${sg(p.net, 2)}% / ${sg(p.loss, 2)}% / ${sg(p.medWin, 3)}% | ${rel.toExponential(2)} | ${lab} |`);
      J[`${r}:${id}`] = { here, pub: p, rel, ok, close };
    }
  }
  const bad = Object.entries(J).filter(([, x]) => !x.ok).map(([k]) => k), far = Object.entries(J).filter(([, x]) => !x.ok && !x.close).map(([k]) => k);
  o('', `Exact: ${Object.keys(J).length - bad.length} of ${Object.keys(J).length}${bad.length ? `; not exact: ${bad.join(', ')}` : ''}. Outside 0.1% trades / 0.2% net and total loss: ${far.length ? far.join(', ') : 'none'}.`, '');
  return { cut: L.cut, rows: J, bad, far };
}

// ---- part 1: re-score on today's data -------------------------------------------------------------------------------------------------
function rankedTable(o, F, ids, legend) {
  const M = {}; for (const id of ['ONE', ...ids]) M[id] = slimF(full(F.recOf(id)));
  const order = ids.slice().sort((x, y) => M[y].aL - M[x].aL);
  tables18(o, [['ONE', M.ONE], ...order.map((id) => [id, M[id]])], legend);
  return M;
}
function stepRescore(L, o) {
  const F = rowsFactory(L), J = {};
  o('## 1. Parity and baseline reproduction', ''); J.parity = checkParity(L, F, o);
  o('## 2. Part-1 variants re-scored under the full-capital lens (2008–2026 record, today\'s data; HINDSIGHT, information — the walk-forward reads only training windows)', '',
    `Eligible part-1 candidates: ${P1_ELIG.length} (${P1.map((g) => `${g.r} ${g.ids.length}`).join(', ')}). Information-only rows (composition chosen on an earlier round's whole record): ${P1_INFO.length}. Rows ranked by average loser (smallest first); 🟢/🔴 vs ONE (first row, bold). G = mean ln(1 + pnl/100) × 100. L10 = share of trades worse than −10%. Sized = eqSim12 1% risk / 10 slots / 1×, shuffle mean of 20 tie orders (information).`, '');
  J.M = rankedTable(o, F, [...P1_ELIG, ...P1_INFO.map((x) => x)], 'whole record, ranked by aL');
  // lens summary: who beats ONE on aL with WR >= 58
  const one = J.M.ONE, ids = [...P1_ELIG, ...P1_INFO];
  const lensOk = ids.filter((id) => J.M[id].aL > one.aL && J.M[id].wr >= WR_FLOOR);
  const allOk = lensOk.filter((id) => J.M[id].G >= one.G && J.M[id].netPT >= one.netPT && J.M[id].mW >= one.mW - 1 && J.M[id].ssE <= one.ssE + 2 && J.M[id].n >= 0.3 * one.n);
  o('## 3. Lens summary (whole record; hindsight)', '',
    `- Smaller average loser than ONE and WR ≥ 58%: ${lensOk.length} of ${ids.length}: ${lensOk.join(', ') || 'none'}.`,
    `- Of these, also G ≥ ONE, net/trade ≥ ONE, mW ≥ ONE − 1, STK ≤ ONE + 2, trades ≥ 30% of ONE (the selection rule's tests without neighbours): ${allOk.length}: ${allOk.join(', ') || 'none'}.`, '');
  J.lensOk = lensOk; J.allOk = allOk;
  o('## 4. Pre-2020 / 2020+ (lens, hindsight)', '', '| Variant | < 2020: n / WR / mW / aL / mL / L10 / G×100 / net/trade | 2020+: (same) |', '|---|---|---|');
  const cell = (m) => `${fi(m.n)} / ${m.wr.toFixed(1)}% / ${sg(m.mW, 2)}% / ${sg(m.aL, 2)}% / ${sg(m.mL, 2)}% / ${m.L10.toFixed(1)}% / ${sg(m.G, 3)} / ${sg(m.netPT, 2)}%`;
  J.split = {};
  for (const id of ['ONE', ...ids]) { const r = F.recOf(id), a = lens(r.filter((x) => x.open < CUT)), b = lens(r.filter((x) => x.open >= CUT)); o(`| ${id} | ${cell(a)} | ${cell(b)} |`); J.split[id] = { pre: a, post: b }; }
  o('', 'Definitions: ' + ids.map((id) => `${id} = ${describeAny(id)}`).join('; ') + '.', '');
  return J;
}

// ---- Phase A (descriptive) -----------------------------------------------------------------------------------------------------------
function stepPhaseA(L, o) {
  const F = rowsFactory(L), J = {};
  o('## 1. Parity and baseline reproduction', ''); J.parity = checkParity(L, F, o);
  const one = F.recOf('ONE'), bySym = new Map(L.stocks.map((s) => [s.sym, s]));
  const grp = (lab, rows) => { const m = lens(rows); return `| ${lab} | ${fi(m.n)} | ${m.wr.toFixed(1)}% | ${sg(m.aL, 2)}% | ${sg(m.mL, 2)}% | ${m.L10.toFixed(1)}% | ${sg(m.loss)}% | ${sg(m.mW, 2)}% | ${sg(m.G, 3)} |`; };
  const H = '| Group | Trades | WR | aL | mL | L10 | Total loss | mW | G×100 |', S = '|---|---|---|---|---|---|---|---|---|';
  const totLoss = lens(one).loss;
  o('## 2. Stop width: 3 ATR as % of the entry (VS / VK act here)', '', H, S, grp('All ONE record trades', one));
  for (const [lo, hi] of [[0, 8], [8, 10], [10, 12], [12, 15], [15, 20], [20, 1e9]]) o(grp(`3 ATR ${lo}–${hi > 100 ? '∞' : hi}%`, one.filter((r) => { const w = 100 * 3 * r.a / r.e; return w > lo && w <= hi; })));
  J.wide = Object.fromEntries([8, 10, 12].map((x) => { const a = one.filter((r) => 100 * 3 * r.a / r.e > x); return [x, { n: a.length, share: 100 * a.length / one.length, lossShare: 100 * lens(a).loss / totLoss }]; }));
  o('', 'Share of trades / of total loss with 3 ATR > X%: ' + [8, 10, 12].map((x) => `${x}%: ${pc(J.wide[x].share)} of trades, ${pc(J.wide[x].lossShare)} of total loss`).join('; ') + '.', '');
  o('## 3. Progress: a close ≥ entry + 1 ATR within N bars (TT acts on the trades without it)', '', H, S);
  J.prog = {};
  for (const N of TT_N) {
    const has = (r) => { const p = bySym.get(r.sym).p; for (let i = r.openIdx + 1; i <= Math.min(r.closeIdx, r.openIdx + N); i++) if (p.C[i] >= r.e + r.a) return true; return false; };
    const alive = one.filter((r) => r.closeIdx - r.openIdx >= N), A = alive.filter(has), B = alive.filter((r) => !has(r));
    o(grp(`alive at bar ${N}, progress by ${N}`, A), grp(`alive at bar ${N}, NO progress by ${N}`, B), grp(`ended before bar ${N}`, one.filter((r) => r.closeIdx - r.openIdx < N)));
    J.prog[N] = { with: lens(A), without: lens(B), lossShare: 100 * lens(B).loss / totLoss };
  }
  o('', 'Share of total loss in trades alive without progress at bar N: ' + TT_N.map((N) => `N ${N}: ${pc(J.prog[N].lossShare)}`).join('; ') + '.', '');
  o('## 4. Market stress (MA acts while unarmed during stress, read on the prior close)', '', H, S);
  J.stress = {};
  for (const T of MA_T) {
    const st = (r) => stressOf(bySym.get(r.sym), T, L.Mk);
    const any = (r) => { const s = st(r), end = r.act >= 0 ? Math.min(r.act, r.closeIdx) : r.closeIdx; for (let i = r.openIdx + 1; i <= end; i++) if (s[i]) return true; return false; };
    const A = one.filter(any), B = one.filter((r) => !any(r));
    o(grp(`${T === 'B' ? 'breadth < 35%' : 'EGX30 5-bar ≤ −3%'}: stress on ≥ 1 unarmed bar`, A), grp(`${T === 'B' ? 'breadth' : 'EGX30'}: no stress while unarmed`, B));
    J.stress[T] = { with: lens(A), without: lens(B), lossShare: 100 * lens(A).loss / totLoss };
  }
  o('', 'Share of total loss in trades with stress while unarmed: ' + MA_T.map((T) => `${T}: ${pc(J.stress[T].lossShare)}`).join('; ') + '.', '');
  o('## 5. Losers whose high reached entry + a ATR before the losing exit (PA acts on them)', '', H, S);
  J.pa = {};
  const losers = one.filter((r) => r.pnl <= 0);
  for (const aa of [1, 1.5, 2]) {
    const hit = (r) => { const st = bySym.get(r.sym), p = st.p, lv = r.e + aa * r.a, b = lv + Math.max(st.mintick ?? 0.01, 0.001 * lv); for (let i = r.openIdx + 1; i <= r.closeIdx; i++) if (p.H[i] >= b) return true; return false; };
    const A = one.filter(hit);
    o(grp(`all trades whose high cleared entry + ${aa} ATR`, A), grp(`  of which losers`, A.filter((r) => r.pnl <= 0)));
    J.pa[aa] = { n: A.length, losers: A.filter((r) => r.pnl <= 0).length, lossShare: 100 * lens(losers.filter(hit)).loss / totLoss };
  }
  o('', 'Share of total loss in losers whose high cleared entry + a ATR: ' + [1, 1.5, 2].map((aa) => `a ${aa}: ${pc(J.pa[aa].lossShare)}`).join('; ') + '.', '',
    'Information only: the protocol declares no drop rule for round 18, so every part-2 family and variant is run.', '');
  return J;
}

// ---- log ---------------------------------------------------------------------------------------------------------------------------
function variantControl(F, id, seeds = 20) {
  const out = [];
  for (let s = 1; s <= seeds; s++) { const r = rec18(F.ctlRows(id, s)), m = lens(r); out.push({ seed: s, n: m.n, wr: m.wr, aL: m.aL, mL: m.mL, L10: m.L10, mW: m.mW, G: m.G, netPT: m.netPT }); }
  return out;
}
const band = (a, k, d = 2) => `${Math.min(...a.map((x) => x[k])).toFixed(d)} … ${Math.max(...a.map((x) => x[k])).toFixed(d)} (mean ${mean(a.map((x) => x[k])).toFixed(d)})`;
function stepLog(L, o) {
  const F = rowsFactory(L), J = {};
  o('## 1. Parity and baseline reproduction', ''); J.parity = checkParity(L, F, o);
  const ids = P2_FIXED, M = {};
  for (const id of ['ONE', ...ids]) M[id] = slimF(full(F.recOf(id)));
  const W = selectWin18((id) => F.recOf(id), { slots: ids }), q = new Map(W.scores.map((s) => [s.id, s]));
  o('## 2. Part-2 whole-record log of every variant run (2008–2026; HINDSIGHT, information — the walk-forward never reads this), ranked by average loser', '',
    `${ids.length} fixed variants (cap ${CAP} incl. ≤ ${COMBO_CAP} combos). Q = meets the round's selection rule on the whole window (WR ≥ 58%, G ≥ ONE, net/trade ≥ ONE, mW ≥ ONE − 1, STK ≤ ONE + 2, trades ≥ 30% of ONE, aL smaller than ONE and every neighbour's aL smaller than ONE). 🟢/🔴 vs ONE (first row).`, '');
  const order = ids.slice().sort((x, y) => M[y].aL - M[x].aL);
  tables18(o, [['ONE', M.ONE], ...order.map((id) => [`${id}${q.get(id)?.qualifies ? ' Q' : ''}`, M[id]])], 'ranked by aL');
  o('Why each variant misses the rule on the whole window: ' + W.scores.map((s) => `${s.id} ${s.qualifies ? 'Q' : s.why.join('+')}`).join('; ') + '.', '');
  o('Definitions: ' + ids.map((id) => `${id} = ${describe2(id)}`).join('; ') + '.', '', 'Neighbours: ' + ids.map((id) => `${id} [${neighbours2(id).join(', ')}]`).join('; ') + '.', '');
  o('## 3. What each mechanism did (whole record)', '', '| Variant | Trades | Same entry as ONE / identical | ONE trades missing / new entries | Stop exits by the new level (TT / MA / PA / VK) | Trades where the rule acted | Signals skipped (VS) |', '|---|---|---|---|---|---|---|');
  const one = F.recOf('ONE'), A = new Set(one.map(keyOf)), Ao = new Set(one.map(keyE));
  J.mech = {};
  for (const id of ids) {
    const r = F.recOf(id), B = new Set(r.map(keyE)), kinds = ['TT', 'MA', 'PA', 'VK'].map((k) => r.filter((x) => /Stop$/.test(x.reason) && x.kind === k).length);
    const acted = r.filter((x) => x.tt >= 0 || x.pa >= 0 || x.maBars > 0 || x.vk).length, S = F.statsOf(id), sk = Object.entries(S.vs).filter(([Y]) => +Y >= 2008).reduce((s, [, v]) => s + v[1], 0);
    const m = { same: r.filter((x) => Ao.has(keyE(x))).length, ident: r.filter((x) => A.has(keyOf(x))).length, miss: one.filter((x) => !B.has(keyE(x))).length, extra: r.filter((x) => !Ao.has(keyE(x))).length, kinds, acted, skipped: sk };
    J.mech[id] = m;
    o(`| ${id} | ${fi(r.length)} | ${fi(m.same)} / ${fi(m.ident)} | ${fi(m.miss)} / ${fi(m.extra)} | ${kinds.join(' / ')} | ${fi(acted)} | ${knobs2(id).vs != null ? fi(sk) : '—'} |`);
  }
  o('');
  o('## 4. Matched random-rule controls (whole record; 20 seeds each; information — the gate uses the walk-forward record\'s control)', '',
    'Control: the same stop change on random trades / bars with the variant\'s own per-year frequency (VS: random skips; VK: random caps with the year\'s rho; TT / PA: per-year hazard by bar offset; MA: random stress bars at the year\'s share). Beats = seeds where the variant\'s value is better (aL: smaller loser).', '',
    '| Variant | aL | Control aL (min … max, mean) | Beats aL | WR | Control WR (mean) | G×100 | Control G×100 (mean) | mW | Control mW (mean) | L10 | Control L10 (mean) |', '|---|---|---|---|---|---|---|---|---|---|---|---|');
  J.ctl = {};
  for (const id of ids) {
    const c = variantControl(F, id), m = M[id], bA = c.filter((s) => m.aL > s.aL).length;
    o(`| ${id} | ${sg(m.aL, 2)}% | ${band(c, 'aL')}% | ${bA}/20 | ${m.wr.toFixed(2)}% | ${mean(c.map((x) => x.wr)).toFixed(2)}% | ${sg(m.G, 3)} | ${sg(mean(c.map((x) => x.G)), 3)} | ${sg(m.mW, 2)}% | ${sg(mean(c.map((x) => x.mW)), 2)}% | ${m.L10.toFixed(2)}% | ${mean(c.map((x) => x.L10)).toFixed(2)}% |`);
    J.ctl[id] = { beatA: bA, seeds: c };
  }
  o('');
  const rg = (a, f, d = 2) => `${Math.min(...a.map(f)).toFixed(d)} … ${Math.max(...a.map(f)).toFixed(d)}`;
  o('## 5. Win-size audit by family (whole record; information)', '', '| Family | Variants | Median win (range) | ≥ ONE − 1? | ≥ |median loss|? | Avg win (range) | |Median loss| (range) | Payoff (range) | 0–2% wins (range) | ≤ ONE? | WR (range) | aL (range) |', '|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const f of ['ONE', ...FAMS2]) {
    const a = (f === 'ONE' ? ['ONE'] : ids.filter((id) => fam2(id) === f)).map((id) => M[id]);
    o(`| ${f} | ${a.length} | ${rg(a, (m) => m.mW)}% | ${a.filter((m) => m.mW >= M.ONE.mW - 1).length}/${a.length} | ${a.filter((m) => m.mW >= Math.abs(m.mL)).length}/${a.length} | ${rg(a, (m) => m.aW)}% | ${rg(a, (m) => Math.abs(m.mL))}% | ${rg(a, (m) => m.payoff)} | ${rg(a, (m) => m.share02, 1)}% | ${a.filter((m) => m.share02 <= M.ONE.share02).length}/${a.length} | ${rg(a, (m) => m.wr, 1)}% | ${rg(a, (m) => m.aL)}% |`);
  }
  o('');
  o('## 6. Pre-2020 / 2020+ per variant (lens; information)', '', '| Variant | < 2020: n / WR / mW / aL / mL / L10 / G×100 / net/trade | 2020+: (same) |', '|---|---|---|');
  const cell = (m) => `${fi(m.n)} / ${m.wr.toFixed(1)}% / ${sg(m.mW, 2)}% / ${sg(m.aL, 2)}% / ${sg(m.mL, 2)}% / ${m.L10.toFixed(1)}% / ${sg(m.G, 3)} / ${sg(m.netPT, 2)}%`;
  J.split = {};
  for (const id of ['ONE', ...ids]) { const r = F.recOf(id), a = lens(r.filter((x) => x.open < CUT)), b = lens(r.filter((x) => x.open >= CUT)); o(`| ${id} | ${cell(a)} | ${cell(b)} |`); J.split[id] = { pre: a, post: b }; }
  o('', `Concrete part-2 models simulated in this step: ${F.p2().length} (cap ${CAP}): ${F.p2().join(', ')}; plus ${ids.length} × 20 random-rule control runs. Combos are built only inside the walk-forward (per training window).`, '');
  J.whole = Object.fromEntries(['ONE', ...ids].map((id) => [id, { describe: describe2(id), m: M[id], q: !!q.get(id)?.qualifies, why: q.get(id)?.why ?? null }]));
  return J;
}

// ---- walk-forward ----------------------------------------------------------------------------------------------------------------------
function recordControl(F, picks, stockIdx, seeds = 20) {
  const out = [];
  for (let s = 1; s <= seeds; s++) { const rec = canon18(chain(picks.map((p) => ({ Y: p.Y, pick: p.pick })), (id) => F.ctlRows(id, s)), stockIdx), m = lens(rec); out.push({ seed: s, ...m }); }
  return out;
}
export function wfPicks(F, years, slots) {
  const combos = { n: 0, built: new Set(), skipped: [],
    make(parts) { const id = comboId(parts); if (this.built.has(id)) return id; if (this.built.size >= COMBO_CAP) { this.skipped.push(id); return null; } this.built.add(id); return id; } };
  const picks = years.map((Y) => ({ Y, ...selectWin18((id) => trainRows(F.rowsOf(id), Y), { forceOne: Y === 2008, slots, combos }) }));
  if (picks[0].Y !== 2008 || picks[0].pick !== 'ONE' || !picks[0].forced) throw new Error('2008 must be forced to ONE');
  return { picks, combos: [...combos.built], combosSkipped: [...new Set(combos.skipped)] };
}
function stepWf(L, o) {
  const F = rowsFactory(L), J = {}, extSet = new Set(L.E.symbols), slots = [...P1_ELIG, ...P2_FIXED];
  o('## 1. Parity and baseline reproduction', ''); J.parity = checkParity(L, F, o);
  const years = L.cut ? YEARS.filter((Y) => `${Y}-01-01` <= L.cut) : YEARS;
  const W = wfPicks(F, years, slots), picks = W.picks;
  const cands = P1_ELIG.length + F.p2().length;
  o('## 2. Walk-forward picks (each from trades CLOSED before the test year; real fills; lens window stats; STK = mean of 20 shuffled tie orders, entry order)', '',
    `Candidates: ${P1_ELIG.length} part-1 + ${P2_FIXED.length} part-2 fixed + ${W.combos.length} combos built (${W.combos.join(', ') || 'none'}) = ${cands}${W.combosSkipped.length ? `; combos not built (cap): ${W.combosSkipped.join(', ')}` : ''}.`, '',
    '| Test year | ONE train n / WR / mW / aL / G×100 / net/trade / STK | Pick | Pick train n / WR / mW / aL / G×100 / net/trade / STK | Qualifying |', '|---|---|---|---|---|');
  const cell = (s) => `${fi(s.n)} / ${s.wr.toFixed(1)}% / ${sg(s.mW, 2)}% / ${sg(s.aL, 2)}% / ${sg(s.G, 3)} / ${sg(s.netPT, 2)}% / ${typeof s.stk === 'number' ? s.stk.toFixed(1) : '—'}`;
  for (const pk of picks) {
    const ps = pk.scores.find((s) => s.id === pk.pick);
    o(`| ${pk.Y} | ${cell(pk.one)} | ${pk.forced ? `forced → ONE (rule would pick ${pk.wouldPick})` : pk.fallback ? 'none qualifies → ONE' : pk.pick} | ${ps ? cell(ps) : '—'} | ${pk.scores.filter((s) => s.qualifies).length} / ${pk.scores.length} |`);
  }
  const fb = picks.filter((p) => p.fallback).length;
  o('', `Fallback years (→ ONE): ${fb} of ${picks.length} (${picks.filter((p) => p.fallback).map((p) => p.Y + (p.forced ? ' forced' : '')).join(', ')}).`, '');
  o('Candidates failing each test per year (' + WHY.join(' / ') + '): ' + picks.map((pk) => `${pk.Y} ${WHY.map((w) => pk.scores.filter((s) => s.why.includes(w)).length).join('/')}`).join('; ') + '.', '');
  const qualYears = {}; for (const pk of picks) for (const s of pk.scores) if (s.qualifies) (qualYears[s.id] ||= []).push(pk.Y);
  o('Years in which each candidate qualified (test year): ' + (Object.entries(qualYears).map(([id, ys]) => `${id}: ${ys.join(', ')}`).join('; ') || 'none') + '.', '');
  // near misses: candidates failing only one test, per year (information)
  o('Near misses (fail exactly one test) per year: ' + picks.map((pk) => `${pk.Y} ${pk.scores.filter((s) => s.why.length === 1).map((s) => `${s.id}(${s.why[0]})`).join(', ') || '—'}`).join('; ') + '.', '');
  J.picks = picks.map((p) => ({ Y: p.Y, pick: p.pick, fallback: p.fallback, forced: p.forced, wouldPick: p.wouldPick, one: { ...p.one, stk: p.one.stk }, combosBuilt: p.combosBuilt,
    scores: p.scores.map((s) => ({ id: s.id, n: s.n, wr: s.wr, G: s.G, netPT: s.netPT, mW: s.mW, aL: s.aL, stk: s.stk, q: s.qualifies, why: s.why })) }));
  J.fallbackYears = fb; J.qualYears = qualYears; J.cands = cands; J.combos = W.combos; J.combosSkipped = W.combosSkipped;
  if (L.cut) { o(`Truncated run (--cut ${L.cut}): picks only; nothing else is computed.`, ''); return J; }
  const P = picks.map((p) => ({ Y: p.Y, pick: p.pick })), rec = canon18(chain(P, F.rowsOf), L.stockIdx), oneR = F.recOf('ONE');
  if (picks.every((p) => p.pick === 'ONE') && rec.some((r, k) => keyOf(r) !== keyOf(oneR[k]))) throw new Error('all-ONE record must equal ONE row for row');
  const mb = full(oneR), mv = full(rec), f4r = F.recOf('r7:F04L'), f4 = full(f4r);
  const used = [...new Set(picks.filter((p) => !p.fallback).map((p) => p.pick))];
  const robustBad = picks.filter((p) => !p.fallback && !p.scores.find((s) => s.id === p.pick)?.nb.every((x) => x.ok)).length;
  const pre2018 = used.length > 0 && used.every((id) => (qualYears[id] || []).some((Y) => Y <= 2018));
  const pt = pairedT(rec, oneR);
  const yT = (() => { const d = YEARS.map((Y) => { const a = lens(rec.filter((r) => +r.open.slice(0, 4) === Y)), b = lens(oneR.filter((r) => +r.open.slice(0, 4) === Y)); return a.aL - b.aL; }); const m = mean(d), sd = Math.sqrt(d.reduce((s, x) => s + (x - m) ** 2, 0) / (d.length - 1)); return { m, sd, t: sd ? m / sd * Math.sqrt(d.length) : 0 }; })();
  const sp = { pre: [full(oneR.filter((r) => r.open < CUT), WF_FROM, false), full(rec.filter((r) => r.open < CUT), WF_FROM, false)], post: [full(oneR.filter((r) => r.open >= CUT), CUT, false), full(rec.filter((r) => r.open >= CUT), CUT, false)] };
  const ctlOk = used.length && used.every((id) => F.ctlRows(id, 1) !== null);
  const ctlSeeds = ctlOk ? recordControl(F, picks, L.stockIdx) : null, cv = ctlSeeds ? { beat: ctlSeeds.filter((s) => mv.aL > s.aL).length } : null;
  const g = gate18(mb, mv, sp, cv, { bad: robustBad, pre2018, t: pt.t, cands });
  const D = rowsFactory(L, { comm: 0.60, slipMul: 2 }), recD = canon18(chain(P, D.rowsOf), L.stockIdx), oneD = D.recOf('ONE'), mbD = full(oneD), mvD = full(rec.length ? recD : []);
  o('## 3. Per-year table (lens; trades opened that year)', '', '| Year | Pick | ONE n / WR / aL / mL / L10 / G×100 | PICK n / WR / aL / mL / L10 / G×100 | aL smaller? |', '|---|---|---|---|---|');
  const yc = (m) => `${m.n} / ${m.wr.toFixed(1)}% / ${sg(m.aL, 2)}% / ${sg(m.mL, 2)}% / ${m.L10.toFixed(1)}% / ${sg(m.G, 3)}`;
  J.years = {};
  for (const Y of YEARS) { const a = lens(oneR.filter((r) => +r.open.slice(0, 4) === Y)), b = lens(rec.filter((r) => +r.open.slice(0, 4) === Y)); o(`| ${Y} | ${picks.find((p) => p.Y === Y)?.pick ?? '—'} | ${yc(a)} | ${yc(b)} | ${yn(b.aL > a.aL)} |`); J.years[Y] = { one: a, pick: b }; }
  o('', '## 4. Full metrics (ONE = One Position record; PICK = walk-forward record; F-04L = reference row, no selection)', '');
  const setsDef = [['A. Whole record, 2008–2026 (the gate set)', () => true, WF_FROM], ['B. Opened before 2020', (r) => r.open < CUT, WF_FROM], ['C. Opened 2020 or later', (r) => r.open >= CUT, CUT], ['D. Extra stocks only (96 OPEN, liquid)', (r) => extSet.has(r.sym), WF_FROM], ['E. EGX100 only', (r) => !extSet.has(r.sym), WF_FROM]];
  J.sets = {};
  for (const [name, f, from] of setsDef) {
    const list = [['ONE', slimF(full(oneR.filter(f), from))], ['PICK', slimF(full(rec.filter(f), from))], ['F-04L', slimF(full(f4r.filter(f), from))]];
    o(`### ${name}`, ''); tables18(o, list);
    J.sets[name] = Object.fromEntries(list);
  }
  o('## 5. Controls and robustness', '');
  if (ctlSeeds) o(`- Record random-rule control (each picked year's rule replaced by its matched random rule: part-2 rules as declared; r17 holds by round 17's random-hold control; r10 / r13 / r14 entry filters by a random skip of the same share per signal year; ONE years unchanged; 20 seeds): control aL ${band(ctlSeeds, 'aL', 3)}% vs PICK ${sg(mv.aL, 3)}% → PICK smaller in ${cv.beat}/20; control WR mean ${mean(ctlSeeds.map((s) => s.wr)).toFixed(2)}% vs ${mv.wr.toFixed(2)}%; control G×100 mean ${sg(mean(ctlSeeds.map((s) => s.G)), 3)} vs ${sg(mv.G, 3)}; control L10 mean ${mean(ctlSeeds.map((s) => s.L10)).toFixed(2)}% vs ${mv.L10.toFixed(2)}%; control trades mean ${fi(mean(ctlSeeds.map((s) => s.n)))} vs ${fi(mv.n)}.`);
  else o(`- ${used.length ? 'A picked model has no matched random rule implemented (r7 / r11 / r12)' : 'No year picked a variant (record = ONE)'}: no record random-rule control.`);
  o(`- Paired t of the loss cut (entries in both records: ${fi(pt.n)}; d = min(pnl_PICK, 0) − min(pnl_ONE, 0)): mean ${sg(pt.mean, 4)} pts, sd ${pt.sd.toFixed(3)}, t = ${pt.t.toFixed(2)} (bar ${g.tBar}: candidates ${cands} ${cands > 100 ? '> 100' : '≤ 100'}). Per-year paired t of aL (19 years, information): mean ${sg(yT.m, 3)}, t = ${yT.t.toFixed(2)}.`,
    `- Picked years without passing neighbours: ${robustBad}; every picked model qualified in a window ending ≤ 2017: ${used.length ? (pre2018 ? 'yes' : 'NO') : '— (no pick)'}.`,
    `- Double costs (0.60% commission, 2× slippage, same picks): ONE ${fi(mbD.n)} trades, WR ${mbD.wr.toFixed(2)}%, aL ${sg(mbD.aL, 3)}%, mL ${sg(mbD.mL, 2)}%, L10 ${mbD.L10.toFixed(2)}%, G×100 ${sg(mbD.G, 3)}, net/trade ${sg(mbD.netPT, 3)}%; PICK ${fi(mvD.n)} trades, WR ${mvD.wr.toFixed(2)}%, aL ${sg(mvD.aL, 3)}%, mL ${sg(mvD.mL, 2)}%, L10 ${mvD.L10.toFixed(2)}%, G×100 ${sg(mvD.G, 3)}, net/trade ${sg(mvD.netPT, 3)}%. Item 1 at double costs ${yn(g1of(mvD, mbD))}, item 2 ${yn(g2of(mvD))}, item 3 ${yn(mvD.G >= mbD.G && mvD.netPT >= mbD.netPT)}.`,
    `- Sized 10-slot book (information, not gated; eqSim12 1% risk / 10 slots / 1×, shuffle mean of 20): PICK ${mv.shf.cagr.toFixed(2)}% / ${mv.shf.dd.toFixed(2)}% vs ONE ${mb.shf.cagr.toFixed(2)}% / ${mb.shf.dd.toFixed(2)}%.`, '');
  o('## 6. Plateau: each picked model and its neighbours on the whole record (hindsight, information)', '');
  J.plateau = {};
  for (const id of used) {
    const list = [['ONE', slimF(mb)], [id, slimF(full(F.recOf(id)))], ...neighboursAny(id).map((x) => [`${x} (nb)`, slimF(full(F.recOf(x)))])];
    o(`### ${id} — ${describeAny(id)}`, ''); tables18(o, list);
    J.plateau[id] = Object.fromEntries(list);
  }
  if (!used.length) o('No year picked a variant; nothing to show.', '');
  o('## 7. Gate (PICK record vs ONE record, real fills, 2008–2026)', '', `| ${Object.values(RULES18).join(' | ')} | Verdict |`, '|' + '---|'.repeat(8));
  o(`| ${['g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7'].map((k) => yn(g[k])).join(' | ')} | **${g.verdict}** |`, '');
  o(`Gate inputs: aL ${sg(mv.aL, 3)}% vs ${sg(mb.aL, 3)}%; mL ${sg(mv.mL, 3)}% vs ${sg(mb.mL, 3)}%; L10 ${mv.L10.toFixed(2)}% vs ${mb.L10.toFixed(2)}%; WR ${mv.wr.toFixed(2)}% (floor 58%) vs ONE ${mb.wr.toFixed(2)}%; G×100 ${sg(mv.G, 4)} vs ${sg(mb.G, 4)}; net/trade ${sg(mv.netPT, 3)}% vs ${sg(mb.netPT, 3)}%; mW ${sg(mv.mW, 2)}% vs ${sg(mb.mW, 2)}% (floor ${sg(mb.mW - 1, 2)}%); STK entry ${mv.ss.e.toFixed(2)} vs ${mb.ss.e.toFixed(2)} (ceiling ${(mb.ss.e + 2).toFixed(2)}), exit ${mv.ss.x.toFixed(2)} vs ${mb.ss.x.toFixed(2)}; trades ${fi(mv.n)} vs ${fi(mb.n)}.`, '');
  o('Item 5 by period: ' + ['pre', 'post'].map((k) => { const [b, v] = sp[k]; return `${k === 'pre' ? 'opened 2008–2019' : 'opened 2020–2026'}: aL ${sg(v.aL, 3)} vs ${sg(b.aL, 3)}, mL ${sg(v.mL, 3)} vs ${sg(b.mL, 3)}, L10 ${v.L10.toFixed(2)}% vs ${b.L10.toFixed(2)}%, WR ${v.wr.toFixed(2)}% → item 1 ${yn(g1of(v, b))}, item 2 ${yn(g2of(v))}`; }).join('; ') + '.', '');
  const sa = streakAt(rec), sb = streakAt(oneR), xa = streakExit(rec), xb = streakExit(oneR);
  o(`Longest losing run (alphabetical ties): entry order PICK ${sa.n} (${sa.from} → ${sa.to}), ONE ${sb.n} (${sb.from} → ${sb.to}); exit order PICK ${xa.n}, ONE ${xb.n}.`, '',
    `Concrete part-2 models simulated: ${F.p2().length} (${F.p2().join(', ')}).`, '');
  Object.assign(J, { one: slimF(mb), rec: slimF(mv), f04l: slimF(f4), pt, yT, ctl: cv ? { beat: cv.beat, seeds: ctlSeeds } : null, gate: g, used, robustBad, pre2018,
    doubleCost: { one: slimF(mbD), rec: slimF(mvD) }, split: { pre: sp.pre.map(slimF), post: sp.post.map(slimF) },
    recTrades: rec.map((r) => ({ sym: r.sym, open: r.open, close: r.close, pnl: +r.pnl.toFixed(4), reason: r.reason, wfPick: r.wfPick })) });
  return J;
}

// ---- synthetic sanity -----------------------------------------------------------------------------------------------------------------
function stepSynthetic(L, o, args) {
  const S = { ...L.U, bars: Object.fromEntries(L.U.symbols.map((s, k) => [s, shuffleBars(L.U.bars[s], 9500 + k)])) }, XS6 = ctx6(S, L.Mk);
  const stocks = S.symbols.map((s) => ({ sym: s, p: XS6.prep[s], ict: XS6.ict[s], d: XS6.D[s], tr: XS6.T[s], bars: S.bars[s], mintick: S.meta[s]?.mintick ?? 0.01, liq: false, Mk: L.Mk, valid: (r) => !spansJump(XS6.jumps, r) }));
  const F = rowsFactory({ stocks, stockIdx: new Map(stocks.map((s, k) => [s.sym, k])) }), J = {};
  const models = typeof args.models === 'string' ? args.models.split(',').filter(Boolean) : ['TT-N10-m2', 'MA-B-m2', 'MA-X-m2', 'VS10', 'VK10', 'PA-a1.5-b1.5'];
  o('## Synthetic-data sanity (shuffled EGX100 bars, r9 shuffleBars seeds 9500+k; market series stay real; information)', '',
    'Each rule type on noise against ONE and its matched random-rule control (20 seeds). A look-ahead or fill bug would show as the rule clearly beating ONE on G / net per trade, or beating its own random rule on aL far beyond what it does on real data.', '',
    '| Model | Trades | WR | mW | aL | L10 | G×100 | Net/trade | Control aL (mean) | Beats aL | Control G×100 (mean) | Control WR (mean) |', '|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const id of ['ONE', ...models]) {
    const r = rec18(F.rowsOf(id)), m = lens(r);
    if (id === 'ONE') { o(`| ONE | ${fi(m.n)} | ${m.wr.toFixed(1)}% | ${sg(m.mW, 2)}% | ${sg(m.aL, 2)}% | ${m.L10.toFixed(1)}% | ${sg(m.G, 3)} | ${sg(m.netPT, 2)}% | — | — | — | — |`); J[id] = m; continue; }
    const c = variantControl(F, id), bA = c.filter((s) => m.aL > s.aL).length;
    o(`| ${id} | ${fi(m.n)} | ${m.wr.toFixed(1)}% | ${sg(m.mW, 2)}% | ${sg(m.aL, 2)}% | ${m.L10.toFixed(1)}% | ${sg(m.G, 3)} | ${sg(m.netPT, 2)}% | ${sg(mean(c.map((x) => x.aL)), 2)}% | ${bA}/20 | ${sg(mean(c.map((x) => x.G)), 3)} | ${mean(c.map((x) => x.wr)).toFixed(1)}% |`);
    J[id] = { ...m, ctl: { aL: mean(c.map((x) => x.aL)), G: mean(c.map((x) => x.G)), wr: mean(c.map((x) => x.wr)), beatA: bA } };
  }
  o('');
  return J;
}

// EXAM entry point (coordinator only): a part-2 model vs ONE on the EXAM stocks under the lens. Never run by the researcher.
function stepExam(L, o, args) {
  if (!args['confirm-exam']) throw new Error('EXAM is run once by the coordinator: add --confirm-exam');
  const S = loadList(splitExtra(L.extraDir).exam, L.extraDir, L.dataDir), XE6 = ctx6(S, L.Mk), id = args.model || 'ONE';
  if (isP1(id)) throw new Error('EXAM entry point covers part-2 models; part-1 models use their own round\'s EXAM entry point');
  const st = S.symbols.map((x) => ({ sym: x, p: XE6.prep[x], ict: XE6.ict[x], d: XE6.D[x], tr: XE6.T[x], bars: S.bars[x], mintick: S.meta[x]?.mintick ?? 0.01, liq: true, Mk: L.Mk,
    valid: (r) => !spansJump(XE6.jumps, r) && liquidAt(S.bars[x], r.openIdx) }));
  const b = slimF(full(runAll18(st, null))), v = slimF(full(runAll18(st, knobs2(id))));
  o(`## EXAM (second look): ${id} vs ONE on ${S.symbols.length} stocks, real fills, liquid entries`, ''); tables18(o, [['ONE', b], [id, v]]);
  return { b, v };
}

async function main() {
  const args = parseArgs(), t0 = Date.now(), Lo = [], o = (...s) => Lo.push(...(s.length ? s : ['']));
  const step = args.step || 'parity', L = load18(args);
  L.r7 = await import('./r7-f04.mjs');
  const lastBar = L.U.indexBars.EGX30?.reduce((m, b) => (b.date > m ? b.date : m), '') ?? '?';
  o(`<!-- r18-full-capital.mjs --step ${args.exam ? 'exam' : step}${L.cut ? ` --cut ${L.cut}` : ''}${args.rounds ? ` --rounds ${args.rounds}` : ''} | ${L.U.symbols.length} EGX100 + ${L.E.symbols.length} OPEN extra stocks | last EGX30 bar ${lastBar} -->`, '');
  const J = args.exam ? stepExam(L, o, args) : step === 'parity' ? stepParity(L, o) : step === 'repro' ? stepRepro(L, o, args) : step === 'rescore' ? stepRescore(L, o)
    : step === 'phasea' ? stepPhaseA(L, o) : step === 'log' ? stepLog(L, o) : step === 'wf' ? stepWf(L, o) : step === 'synthetic' ? stepSynthetic(L, o, args)
    : (() => { throw new Error('unknown --step'); })();
  o(`<!-- run time ${((Date.now() - t0) / 1000).toFixed(0)} s -->`);
  const text = Lo.join('\n');
  if (args.out) fs.writeFileSync(args.out, text + '\n');
  if (args.json) fs.writeFileSync(args.json, JSON.stringify(J, null, 1));
  process.stdout.write(text + '\n');
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) main();
