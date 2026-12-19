// Round 19 Phase B "entry pillars, points and indicators as variants through ONE's book" (protocol
// docs/backtests/2026-12-17-r19-entry-points-protocol.md, commits 1a37700 + amendment 1 5a99187 + amendment 2 5449c18; Phase A results
// 2026-12-17-r19-phase-a.md with the skeptic corrections of 2026-12-17-r19-phase-a-review.md). Research only: Pine, ThndrX and the
// shipped model are not touched. EXAM stocks are never loaded by the researcher (load18 = EGX100 + splitExtra(...).open).
//
//   node tools/backtest/r19-phase-b.mjs --data <egx-div> --extra <egx-div-extra> --cut 2026-12-16 --step parity [--out f.md] [--json f.json]
//   node tools/backtest/r19-phase-b.mjs --data <egx-div> --extra <egx-div-extra> --cut 2026-12-16 --step all --outdir <dir>
//        (writes <dir>/phase-b-raw.md, x-idx-raw.md, wf-raw.md and phase-b.json)
//   node tools/backtest/r19-phase-b.mjs ... --exam --confirm-exam --model <id>   # coordinator only; never run by the researcher
//
// ---- Operational definitions (also in docs/backtests/2026-12-17-r19-log.md, "Phase B log"), committed before any Phase B result -----
// Harness (one for every Phase B number): r18 simStock18 with no knob = ONE's book (r6 fills: next open, 0.1% / 0.2% slippage per side,
//   0.30% commission; one position per stock; ONE's exit; spansJump / illiquid / still-open dropped). A variant changes only the per-bar
//   signal array: BO = r9 boHit (with signalAt's ATR >= 0.5% / volume / next-open guards), PB / TR = the long opens of an ict-engine run
//   (EGX_CFG(true) + the variant's changes; each model keeps its own hidden slot inside the engine). Priority BO -> PB -> TR.
//   PB-family variants (P, M, V, PT, combos): PB from the variant run; BO and the base run's TR unchanged.
//   U / X variants: TR from the variant run (gate inside the engine), BO filtered at the signal bar; a rejected BO falls through to
//   PB then TR on the same bar (the stock stays free).
// Variants: VARIANTS below (38 concrete before combos; cap 50 asserted). Neighbours as declared there; a neighbour equal to ONE's own
//   setting is not listed.
// Selection per test year Y (training = trades CLOSED before Y-01-01, from 2001; vs ONE on the same window): WR >= ONE; net/trade >= ONE;
//   loss/trade (sum of pnl <= 0 over all trades / trades) >= ONE's (no worse); median win >= ONE's - 0.5; STK (mean of 20 shuffled
//   entry orders, r14 streakShuf) <= ONE's; every neighbour's net/trade > ONE's -> highest net/trade (ties: declared order); none -> ONE.
//   Combos: per window the best qualifier of P, M, V, PT; pairs (family order) and the full set when >= 3 qualify; cap 6 built.
//   2008 forced to ONE (asserted). Record = r6 chain of the picks, canonical order (stock, signal date).
// Gate (record vs ONE, 2008-2026): 1 sized 10-slot CAGR and net/trade higher; 2 total loss and loss/trade smaller; 3 sized DD not deeper;
//   4 WR >= ONE; 5 STK <= ONE; 6 mW >= ONE - 0.5; 7 2008-19 and 2020-26 each: WR >= and loss/trade no worse than ONE's same period;
//   8 matched random skip control beaten on net/trade AND loss/trade in >= 18/20; 9 double costs reported; 10 t >= 3 (candidates =
//   197 Phase A tests + Phase B candidates > 100; amendment 2). t = paired over the 19 signal years: d_Y = net/trade(v, Y) - ONE's.
//   PROMISING: 2, 4, 7 hold; 1, 3, 5, 6 hold or within 5% of |ONE's value|; 8 >= 16/20; t >= 2.5. Else FAIL.
// Matched control: r18 calibrated random skip of ONE's signals (VS knob with a per-signal-year skip share; calibration run seed 100,
//   control seeds 100 + s, s = 1..20), trades per year matched to the variant (share 0 in years where it trades more than ONE).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from './egx100-common.mjs';
import { spansJump } from './standard-report.mjs';
import { rng } from './one-validate.mjs';
import { liquidAt } from './loss-before-target.mjs';
import { splitExtra, CUT } from './research-split.mjs';
import { loadList } from './rd-breakout.mjs';
import { runEngine, TA } from './ict-engine.mjs';
import { EGX_CFG } from './scan-core.mjs';
import { htfBiasSeries } from '../thndrx/htf.mjs';
import { ctx6, run6, ONE_M, parity, chain, trainRows, yearly, YEARS, WF_FROM } from './r6-f04.mjs';
import { REC_TO, shuffleBars } from './r9-stocks.mjs';
import { streakAt } from './r5-hybrid.mjs';
import { streakExit } from './r8-f04.mjs';
import { streakShuf } from './r14-regime-gate.mjs';
import { sigOf } from './r15-in-trade-adds.mjs';
import { load18, simStock18, knobs2, full, lens, canon18, rec18 } from './r18-full-capital.mjs';
import { indexRegime } from './r19-entry-points.mjs';

export const CAP = 50, COMBO_CAP = 6, T_BAR = 3, PHASE_A_TESTS = 197;
const DOCS = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../docs/backtests');

// ---- variants -----------------------------------------------------------------------------------------------------------------------
// spec: { fam, role: 'cand' | 'nb' | 'info', cfg (engine overrides), htf (pass the 1W bias), gate ('U4' | 'U5' | null: engine longGate
//   and BO filter), boScore (k: BO skipped when base scoreLong < k), boIdx (BO skipped when the index regime is Down / na), tr ('base' |
//   'variant'), nb: [ids], desc }
const P = (id, cfg, desc, x = {}) => [id, { fam: 'P', role: 'cand', cfg, tr: 'base', nb: [], desc, ...x }];
const Mo = (id, cfg, desc, nb = [], role = 'cand') => [id, { fam: 'M', role, cfg, tr: 'base', nb, desc }];
const rsiId = (L, T) => `M-RSI${L}-${T}`;
const RSI_L = [9, 14, 21], RSI_T = [45, 50, 55];
const rsiNb = (L, T) => {
  const a = (arr, v) => { const q = arr.indexOf(v); return [arr[q - 1], arr[q + 1]].filter((x) => x != null); };
  return [...a(RSI_L, L).map((l) => [l, T]), ...a(RSI_T, T).map((t) => [L, t])].filter(([l, t]) => !(l === 14 && t === 50)).map(([l, t]) => rsiId(l, t));
};
const rsiV = (L, T, role = 'cand') => Mo(rsiId(L, T), { momRsiLen: L, momRsiThr: T }, `momentum RSI member = RSI(${L}) > ${T} (MACD, Stoch unchanged; 2 of 3)`, role === 'cand' ? rsiNb(L, T) : [], role);
export const VARIANTS = new Map([
  P('P-RNG', { relaxRange: true }, 'range pillar off'),
  P('P-CONF', { requireConfirmation: true }, 'Require Confirmation on (3 bars)'),
  P('P-HTF', { requireHtfBias: true, htfBiasTf: '1W' }, 'HTF bias 1W required', { htf: true }),
  P('P-IDX', { requireIndexTrend: true }, 'index trend not Down (PB only) = X-IDX-PB'),
  P('P-AVWAP', { requireAvwap: true }, 'close above the swing-low AVWAP (PB only)'),
  P('P-DISP', { requireDisplacement: true }, 'displacement zones only'),
  Mo('M-RSI', { momMacd: false, momStoch: false }, 'momentum point = RSI(14) > 50 only'),
  Mo('M-MACD', { momRsi: false, momStoch: false }, 'momentum point = MACD(12,26,9) > signal only'),
  Mo('M-STOCH', { momRsi: false, momMacd: false }, 'momentum point = Stoch K > D only'),
  Mo('M-R+M', { momStoch: false, momNeedAll: true }, 'momentum point = RSI(14) > 50 AND MACD > signal'),
  Mo('M-OFF', { scoreMomentum: false }, 'momentum point off (minScore 5)'),
  Mo('M-MACD8', { macdFast: 8, macdSlow: 17 }, 'momentum MACD member (8,17,9) (RSI, Stoch unchanged; 2 of 3)'),
  rsiV(14, 55), rsiV(21, 55), rsiV(21, 50), rsiV(9, 45),
  rsiV(9, 55, 'nb'), rsiV(21, 45, 'nb'), rsiV(14, 45, 'nb'), rsiV(9, 50, 'nb'),
  ['V-OFF', { fam: 'V', role: 'cand', cfg: { scoreParticipation: false }, tr: 'base', nb: [], desc: 'Participation point off' }],
  ['PT-MA0', { fam: 'PT', role: 'cand', cfg: { scoreMa: false }, tr: 'base', nb: [], desc: 'MA point left out (minScore 5)' }],
  ['PT-MAJ0', { fam: 'PT', role: 'cand', cfg: { scoreMajorAgree: false }, tr: 'base', nb: [], desc: 'major-agreement point left out' }],
  ['PT-BRK0', { fam: 'PT', role: 'cand', cfg: { scoreBreakStrength: false }, tr: 'base', nb: [], desc: 'break-strength point left out' }],
  ['PT-ICHI0', { fam: 'PT', role: 'cand', cfg: { scoreIchimoku: false }, tr: 'base', nb: [], desc: 'Ichimoku point left out' }],
  ['PT-MS4', { fam: 'PT', role: 'cand', cfg: { minScore: 4 }, tr: 'base', nb: ['PT-MS3'], desc: 'PB minScore 4' }],
  ['PT-MS6', { fam: 'PT', role: 'cand', cfg: { minScore: 6 }, tr: 'base', nb: ['PT-MS7'], desc: 'PB minScore 6' }],
  ['PT-MS3', { fam: 'PT', role: 'nb', cfg: { minScore: 3 }, tr: 'base', nb: [], desc: 'PB minScore 3' }],
  ['PT-MS7', { fam: 'PT', role: 'nb', cfg: { minScore: 7 }, tr: 'base', nb: [], desc: 'PB minScore 7' }],
  ['U0', { fam: 'U', role: 'cand', cfg: { minScore: 0 }, tr: 'base', nb: [], desc: 'no score anywhere (PB minScore 0)' }],
  ['U1', { fam: 'U', role: 'cand', cfg: { minScore: 5, trailUseScore: true }, tr: 'variant', boScore: 5, nb: ['U2', 'U3'], desc: "today's score ≥ 5 on BO, PB and TR" }],
  ['U2', { fam: 'U', role: 'cand', cfg: { minScore: 4, trailUseScore: true }, tr: 'variant', boScore: 4, nb: ['U1'], desc: "today's score ≥ 4 on BO, PB and TR" }],
  ['U3', { fam: 'U', role: 'cand', cfg: { minScore: 6, trailUseScore: true }, tr: 'variant', boScore: 6, nb: ['U1'], desc: "today's score ≥ 6 on BO, PB and TR" }],
  ['U4', { fam: 'U', role: 'cand', cfg: { minScore: 0 }, tr: 'variant', gate: 'U4', nb: ['U5'], desc: 'P-IDX or CMF(20) > 0.199 on BO, PB and TR (PB score off)' }],
  ['U5', { fam: 'U', role: 'cand', cfg: { minScore: 0 }, tr: 'variant', gate: 'U5', nb: ['U4'], desc: 'P-IDX and CMF(20) > 0.199 on BO, PB and TR (PB score off)' }],
  ['X-IDX', { fam: 'X', role: 'cand', cfg: { requireIndexTrend: true }, tr: 'variant', boIdx: true, nb: [], desc: 'index trend not Down on BO, PB and TR' }],
  ['X-IDX-BO', { fam: 'X', role: 'info', cfg: {}, tr: 'base', boIdx: true, nb: [], desc: 'index trend not Down on BO only' }],
  ['X-IDX-TR', { fam: 'X', role: 'info', cfg: { requireIndexTrend: true }, tr: 'variant', pbBase: true, nb: [], desc: 'index trend not Down on TR only' }],
]);
if (VARIANTS.size !== 38) throw new Error('declared 38 concrete variants before combos, got ' + VARIANTS.size);
export const CANDS = [...VARIANTS].filter(([, v]) => v.role === 'cand').map(([id]) => id);
if (CANDS.length !== 30) throw new Error('declared 30 walk-forward candidates, got ' + CANDS.length);
export const FAMS_C = ['P', 'M', 'V', 'PT'];
export const isCombo = (id) => id.startsWith('C[');
export const comboId = (parts) => `C[${[...parts].sort((x, y) => FAMS_C.indexOf(VARIANTS.get(x).fam) - FAMS_C.indexOf(VARIANTS.get(y).fam)).join('+')}]`;
export const comboParts = (id) => id.slice(2, -1).split('+');
export function specOf(id) {
  if (id === 'ONE') return { fam: 'ONE', role: 'base', cfg: {}, tr: 'base', nb: [], desc: "ONE (today's preset)" };
  if (isCombo(id)) {
    const parts = comboParts(id).map((x) => specOf(x));
    if (parts.some((p) => !FAMS_C.includes(p.fam))) throw new Error('combo of a non-PB family ' + id);
    return { fam: 'C', role: 'cand', cfg: Object.assign({}, ...parts.map((p) => p.cfg)), htf: parts.some((p) => p.htf), tr: 'base', nb: [], desc: parts.map((p) => p.desc).join(' AND ') };
  }
  const s = VARIANTS.get(id); if (!s) throw new Error('unknown variant ' + id); return s;
}
export const neighbours = (id) => (id === 'ONE' || isCombo(id) ? [] : specOf(id).nb);

// ---- per-stock base state and signal arrays ----------------------------------------------------------------------------------------
const boHitOf = (p) => { const C = p.C, hi = p.hiN[120]; return (k) => k >= 2 && C[k] > hi[k - 1] && C[k - 1] <= hi[k - 2]; };
const opensOf = (res) => { const longs = res.opens.filter((o) => o.side === 'long'); return { PB: new Set(longs.filter((o) => o.model === 'PB').map((o) => o.bar)), TR: new Set(longs.filter((o) => o.model === 'TR').map((o) => o.bar)) }; };
// B: { score Int8Array (base scoreLong), idx Int8Array (index regime), cmf Float64Array, ict (base opens) }
export function baseState(st) {
  if (st._b19) return st._b19;
  const n = st.bars.length, score = new Int8Array(n);
  const res = runEngine(st.bars, EGX_CFG(true), { symbol: st.sym, mintick: st.mintick, indexBars: st.idxBars, onBar: (i, s) => { score[i] = s.scoreLong; } });
  const H = Float64Array.from(st.bars, (b) => b.high), L = Float64Array.from(st.bars, (b) => b.low), C = Float64Array.from(st.bars, (b) => b.close);
  const V = Float64Array.from(st.bars, (b) => (b.volume === null || b.volume === undefined ? NaN : b.volume));
  st._b19 = { score, idx: indexRegime(st.bars, st.sym, st.idxBars), cmf: TA.taCmf(H, L, C, V, 20), ict: opensOf(res) };
  return st._b19;
}
export function gateFn(kind, B, cmfCut) {
  const idxOk = (i) => B.idx[i] !== 2 && B.idx[i] !== -1, cmfOk = (i) => B.cmf[i] > cmfCut;
  return kind === 'U4' ? (i) => idxOk(i) || cmfOk(i) : kind === 'U5' ? (i) => idxOk(i) && cmfOk(i) : null;
}
// signal array: BO (if boOk) -> PB -> TR, with signalAt's guards
export function sigArray(p, ict, boOk = null) {
  const n = p.C.length, a = new Array(n).fill(null), bo = boHitOf(p);
  for (let i = 260; i < n - 2; i++) {
    if (!(p.atr[i] / p.C[i] >= 0.005) || !(p.vol20[i - 1] > 0) || !(p.O[i + 1] > 0)) continue;
    a[i] = bo(i) && (!boOk || boOk(i)) ? 'BO' : ict.PB.has(i) ? 'PB' : ict.TR.has(i) ? 'TR' : null;
  }
  return a;
}
export function variantSig(st, id, cmfCut) {
  const s = specOf(id), B = baseState(st);
  if (id === 'ONE') return sigArray(st.p, B.ict);
  const needRun = Object.keys(s.cfg).length > 0 || s.htf || s.gate;
  let ict = B.ict;
  if (needRun) {
    const opts = { symbol: st.sym, mintick: st.mintick, indexBars: st.idxBars };
    if (s.htf) { const h = htfBiasSeries(st.bars, { htfBiasTf: '1W', htfSwingLen: 5 }, '1D'); opts.htfBias = h.bias; opts.htfActive = h.active; }
    if (s.gate) opts.longGate = gateFn(s.gate, B, cmfCut);
    const v = opensOf(runEngine(st.bars, { ...EGX_CFG(true), ...s.cfg }, opts));
    ict = { PB: s.pbBase ? B.ict.PB : v.PB, TR: s.tr === 'variant' ? v.TR : B.ict.TR };
  }
  const boOk = s.boIdx ? (i) => B.idx[i] !== 2 && B.idx[i] !== -1 : s.boScore != null ? (i) => B.score[i] >= s.boScore : s.gate ? gateFn(s.gate, B, cmfCut) : null;
  return sigArray(st.p, ict, boOk);
}
// run simStock18 on given signal arrays (sigs[k] for stocks[k]); opt { cost, ctl, seed }
export function runSig(stocks, sigs, opt = {}) {
  const out = [];
  stocks.forEach((st, k) => {
    const keep = st._sig15; st._sig15 = sigs[k];
    try {
      const r = opt.ctl ? rng(180000 + 1000 * opt.seed + k) : null;
      for (const row of simStock18(st, opt.ctl ? knobs2('VS8') : null, { cost: opt.cost, ctl: opt.ctl, r })) if (st.valid(row)) out.push(row);
    } finally { st._sig15 = keep; }
  });
  return out;
}

// ---- metrics ------------------------------------------------------------------------------------------------------------------------
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const yr = (r) => +r.open.slice(0, 4);
export function wstats(rows) { const m = lens(rows); let s = null; return { ...m, lossPT: m.n ? m.loss / m.n : 0, stk: () => (s ??= rows.length ? streakShuf(rows).e : 0) }; }
export function metricsB(rows, from = WF_FROM) {
  const m = full(rows, from), pre = lens(rows.filter((r) => r.open < CUT)), post = lens(rows.filter((r) => r.open >= CUT));
  return { n: m.n, w: m.n - m.nL, l: m.nL, wr: m.wr, mW: m.mW, mL: m.mL, payoff: m.payoff, aW: m.aW, aL: m.aL, s02: m.share02, win: m.win, loss: m.loss, net: m.net, top5: m.top5,
    pf: m.pf, netPT: m.netPT, lossPT: m.n ? m.loss / m.n : 0, stk: m.ss.e, streakE: m.streakE, cagr: m.shf?.cagr ?? 0, dd: m.shf?.dd ?? 0,
    preNetPT: pre.netPT, preWR: pre.wr, preLossPT: pre.n ? pre.loss / pre.n : 0, postNetPT: post.netPT, postWR: post.wr, postLossPT: post.n ? post.loss / post.n : 0, preN: pre.n, postN: post.n };
}
// paired over signal years: d_Y = f(v, Y) - f(ONE, Y)
export function yearT(rec, one, f = (m) => m.netPT, years = YEARS) {
  const d = years.map((Y) => { const a = lens(rec.filter((r) => yr(r) === Y)), b = lens(one.filter((r) => yr(r) === Y)); return f({ ...a, lossPT: a.n ? a.loss / a.n : 0 }) - f({ ...b, lossPT: b.n ? b.loss / b.n : 0 }); });
  const m = mean(d), sd = Math.sqrt(d.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, d.length - 1));
  return { n: d.length, mean: m, sd, t: sd > 0 ? (m / sd) * Math.sqrt(d.length) : 0, d };
}

// ---- selection ------------------------------------------------------------------------------------------------------------------------
export const WHY = ['WR', 'netPT', 'lossPT', 'mW', 'STK', 'nb'];
export function selectWin19(trainOf, { forceOne = false, slots, combos = null } = {}) {
  const cache = new Map(), sc = (id) => { if (!cache.has(id)) cache.set(id, wstats(trainOf(id))); return cache.get(id); };
  const one = sc('ONE'), oneStk = one.stk();
  const score = (id, nbVacuous = false) => {
    const s = sc(id), t = { WR: s.n > 0 && s.wr >= one.wr, netPT: s.n > 0 && s.netPT >= one.netPT, lossPT: s.n > 0 && s.lossPT >= one.lossPT, mW: s.n > 0 && s.mW >= one.mW - 0.5 };
    const why = Object.keys(t).filter((k) => !t[k]);
    let stk = null; if (!why.length) { stk = s.stk(); if (!(stk <= oneStk)) why.push('STK'); }
    const nb = nbVacuous ? [] : neighbours(id).map((x) => ({ id: x, netPT: sc(x).netPT, ok: sc(x).n > 0 && sc(x).netPT > one.netPT }));
    if (!nb.every((x) => x.ok)) why.push('nb');
    return { id, n: s.n, wr: s.wr, netPT: s.netPT, lossPT: s.lossPT, mW: s.mW, stk, nb, why, qualifies: !why.length };
  };
  const scores = slots.map((id) => score(id));
  const better = (x, s) => !x || s.netPT > x.netPT;
  const built = [], skipped = [];
  if (combos) {
    const best = {};
    for (const f of FAMS_C) best[f] = scores.filter((s) => s.qualifies && !isCombo(s.id) && specOf(s.id).fam === f).reduce((x, s) => (better(x, s) ? s : x), null);
    const fs_ = FAMS_C.filter((f) => best[f]), sets = [];
    for (let i = 0; i < fs_.length; i++) for (let j = i + 1; j < fs_.length; j++) sets.push([fs_[i], fs_[j]]);
    if (fs_.length >= 3) sets.push(fs_);
    for (const set of sets) {
      const id = combos.make(set.map((f) => best[f].id));
      if (!id) { skipped.push(comboId(set.map((f) => best[f].id))); continue; }
      scores.push(score(id, true)); built.push(id);
    }
  }
  const top = scores.filter((s) => s.qualifies).reduce((x, s) => (better(x, s) ? s : x), null);
  const pick = forceOne ? null : top;
  return { one: { n: one.n, wr: one.wr, netPT: one.netPT, lossPT: one.lossPT, mW: one.mW, stk: oneStk }, scores, pick: pick ? pick.id : 'ONE', fallback: !pick, forced: forceOne, wouldPick: top ? top.id : 'ONE', combosBuilt: built, combosSkipped: skipped };
}
export function wfPicks19(rowsOf, years, slots) {
  const combos = { built: new Set(), skipped: [], make(parts) { const id = comboId(parts); if (this.built.has(id)) return id; if (this.built.size >= COMBO_CAP) { this.skipped.push(id); return null; } this.built.add(id); return id; } };
  const picks = years.map((Y) => ({ Y, ...selectWin19((id) => trainRows(rowsOf(id), Y), { forceOne: Y === 2008, slots, combos }) }));
  if (picks[0].Y !== 2008 || picks[0].pick !== 'ONE' || !picks[0].forced) throw new Error('2008 must be forced to ONE');
  return { picks, combos: [...combos.built], combosSkipped: [...new Set(combos.skipped)] };
}

// ---- gate -------------------------------------------------------------------------------------------------------------------------------
export const RULES19 = { g1: '1 CAGR & net/t ↑', g2: '2 total loss & loss/t ↓', g3: '3 DD not deeper', g4: '4 WR ≥ ONE', g5: '5 STK ≤ ONE', g6: '6 mW ≥ ONE − 0.5', g7: '7 both periods WR & loss/t', g8: '8 control ≥ 18/20', g10: '10 t ≥ 3' };
// b, v: metricsB; cv: { beat } | null; t: number
export function gate19(b, v, cv, t) {
  const g = {
    g1: v.cagr > b.cagr && v.netPT > b.netPT, g2: v.loss > b.loss && v.lossPT > b.lossPT, g3: v.dd >= b.dd, g4: v.wr >= b.wr, g5: v.stk <= b.stk, g6: v.mW >= b.mW - 0.5,
    g7: v.preWR >= b.preWR && v.preLossPT >= b.preLossPT && v.postWR >= b.postWR && v.postLossPT >= b.postLossPT, g8: cv ? cv.beat >= 18 : null, g10: t >= T_BAR,
  };
  const w5 = (x, y) => x >= y - 0.05 * Math.abs(y);
  const s1 = g.g1 || (w5(v.cagr, b.cagr) && w5(v.netPT, b.netPT)), s3 = g.g3 || w5(v.dd, b.dd), s5 = g.g5 || v.stk <= b.stk + 0.05 * Math.abs(b.stk), s6 = g.g6 || v.mW >= b.mW - 0.5 - 0.05 * Math.abs(b.mW);
  const s8 = g.g8 === null || g.g8 || cv.beat >= 16, s10 = g.g10 || t >= 2.5;
  const keys = Object.keys(RULES19).filter((k) => g[k] !== null);
  g.verdict = keys.every((k) => g[k]) ? 'PASS' : g.g2 && g.g4 && g.g7 && s1 && s3 && s5 && s6 && s8 && s10 ? 'PROMISING' : 'FAIL';
  g.miss = keys.filter((k) => !g[k]);
  return g;
}

// ---- rows factory -------------------------------------------------------------------------------------------------------------------
export function rowsFactory(L, cost = null, base = null) {
  const sigs = new Map(), cache = new Map(), ctl = new Map(), runs = new Set();
  const sigsOf = base ? base.sigsOf : (id) => {
    if (!sigs.has(id)) {
      if (id !== 'ONE') { runs.add(id); if (runs.size > CAP) throw new Error(`concrete variant cap ${CAP} exceeded`); if ([...runs].filter(isCombo).length > COMBO_CAP) throw new Error('combo cap exceeded'); }
      sigs.set(id, L.stocks.map((st) => variantSig(st, id, L.cmfCut)));
    }
    return sigs.get(id);
  };
  const rowsOf = (id) => { if (!cache.has(id)) cache.set(id, runSig(L.stocks, sigsOf(id), { cost })); return cache.get(id); };
  const recOf = (id) => canon18(rec18(rowsOf(id)), L.stockIdx);
  const cnt = (rows) => { const m = new Map(); for (const q of rows) m.set(yr(q), (m.get(yr(q)) || 0) + 1); return m; };
  const ctlRows = (id, seed) => {
    if (id === 'ONE') return rowsOf('ONE');
    const key = `${id}|${seed}`;
    if (!ctl.has(key)) {
      if (!ctl.has(`${id}|K`)) {
        const a = cnt(rowsOf(id)), b = cnt(rowsOf('ONE')), K1 = { vs: new Map([...b].map(([Y, n]) => [Y, Math.max(0, 1 - (a.get(Y) || 0) / n)])), vk: new Map() };
        const c1 = cnt(runSig(L.stocks, sigsOf('ONE'), { cost, ctl: K1, seed: 100 }));
        ctl.set(`${id}|K`, { vs: new Map([...K1.vs].map(([Y, s]) => [Y, Math.min(1, Math.max(0, 1 - (1 - s) * (a.get(Y) || 0) / Math.max(1, c1.get(Y) || 0)))])), vk: new Map() });
      }
      ctl.set(key, runSig(L.stocks, sigsOf('ONE'), { cost, ctl: ctl.get(`${id}|K`), seed: 100 + seed }));
    }
    return ctl.get(key);
  };
  return { sigsOf, rowsOf, recOf, ctlRows, runs: () => [...runs] };
}
const keyOf = (r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(9)}`;

// ---- formatting -----------------------------------------------------------------------------------------------------------------------
const fi = (x) => Math.round(x).toLocaleString('en-US');
const sg = (x, d = 0) => (!Number.isFinite(x) ? '—' : (x >= 0 ? '+' : '−') + (d ? Math.abs(x).toFixed(d) : fi(Math.abs(x))));
const pc = (x, d = 1) => (Number.isFinite(x) ? x.toFixed(d) + '%' : '—');
const yn = (x) => (x === null || x === undefined ? '—' : x ? '✅' : '❌');
// [header, key, fmt, dir]
export const COLS = {
  a: [['T', 'n', fi, 0], ['W', 'w', fi, 0], ['L', 'l', fi, 0], ['WR', 'wr', (x) => pc(x, 2), 1], ['mW', 'mW', (x) => sg(x, 2) + '%', 1], ['0-2%', 's02', (x) => pc(x, 1), -1],
    ['mL', 'mL', (x) => sg(x, 2) + '%', 1], ['pay', 'payoff', (x) => x.toFixed(2), 1], ['aW', 'aW', (x) => sg(x, 2) + '%', 1], ['aL', 'aL', (x) => sg(x, 2) + '%', 1]],
  b: [['TW', 'win', (x) => sg(x) + '%', 1], ['TL', 'loss', (x) => sg(x) + '%', 1], ['NET', 'net', (x) => sg(x) + '%', 1], ['w/o top5', 'top5', (x) => sg(x) + '%', 1], ['PF', 'pf', (x) => x.toFixed(2), 1],
    ['net/t', 'netPT', (x) => sg(x, 2) + '%', 1], ['loss/t', 'lossPT', (x) => sg(x, 2) + '%', 1], ['STK', 'stk', (x) => x.toFixed(1), -1], ['CAGR', 'cagr', (x) => pc(x, 2), 1], ['DD', 'dd', (x) => pc(x, 1), 1]],
  c: [['<2020 net/t', 'preNetPT', (x) => sg(x, 2) + '%', 1], ['<2020 WR', 'preWR', (x) => pc(x, 1), 1], ['<2020 loss/t', 'preLossPT', (x) => sg(x, 2) + '%', 1],
    ['2020+ net/t', 'postNetPT', (x) => sg(x, 2) + '%', 1], ['2020+ WR', 'postWR', (x) => pc(x, 1), 1], ['2020+ loss/t', 'postLossPT', (x) => sg(x, 2) + '%', 1]],
};
const mark = (v, b, dir) => { if (!dir || !Number.isFinite(v) || !Number.isFinite(b)) return ''; const x = +v.toFixed(6), y = +b.toFixed(6); return x === y ? '' : (dir > 0 ? x > y : x < y) ? ' 🟢' : ' 🔴'; };
// list [[label, metricsB]], first = baseline (bold)
export function tables19(o, list, titles = { a: '(a) Trades and win size', b: '(b) Money, streak, sized 10-slot book', c: '(c) By period (signal date)' }) {
  const b = list[0][1];
  for (const key of ['a', 'b', 'c']) {
    const C = COLS[key];
    o(titles[key], '', `| Model | ${C.map((c) => c[0]).join(' | ')} |`, '|' + '---|'.repeat(C.length + 1));
    list.forEach(([lab, m], k) => { const cells = C.map(([, f, fmt, dir]) => { const v = m[f]; const s = Number.isFinite(v) ? fmt(v) : '—'; return k === 0 ? `**${s}**` : s + mark(v, b[f], dir); }); o(`| ${k === 0 ? `**${lab}**` : lab} | ${cells.join(' | ')} |`); });
    o('');
  }
}

// ---- loading ---------------------------------------------------------------------------------------------------------------------------
export function load19(args) {
  const L = load18(args), u = new Set(L.U.symbols);
  for (const st of L.stocks) st.idxBars = u.has(st.sym) ? L.U.indexBars : L.E.indexBars;
  const pa = JSON.parse(fs.readFileSync(path.join(DOCS, 'r19/phase-a.json'), 'utf8'));
  L.cmfCut = pa.J.cuts.U['C-CMF'][3];
  if (!(Math.abs(L.cmfCut - 0.199) < 0.0005)) throw new Error('C-CMF cut is not the published 0.199: ' + L.cmfCut);
  return L;
}

// ---- steps ----------------------------------------------------------------------------------------------------------------------------
function checkParity(L, F, o) {
  const one6 = [...run6(L.U, L.X, ONE_M, 'r6'), ...run6(L.E, L.XE, ONE_M, 'r6', true)], mine = F.rowsOf('ONE'), dif = parity(one6, mine);
  // the base signal arrays equal ONE's (sigOf on the ctx6 opens) bar for bar
  let sdif = 0; L.stocks.forEach((st, k) => { const a = F.sigsOf('ONE')[k], b = sigOf(st); for (let i = 0; i < a.length; i++) if ((a[i] ?? null) !== (b[i] ?? null)) sdif++; });
  o(`- Parity: r19 Phase B harness at the base config ${fi(mine.length)} trades vs round-6 run6(ONE_M, 'r6') ${fi(one6.length)} trades (all years): **${dif} differ**; base signal arrays vs ONE's sigOf: ${sdif} bars differ.`);
  if (dif || sdif) throw new Error('ONE parity failed');
  const P0 = YEARS.map((Y) => ({ Y, pick: 'ONE' })), dch = parity(chain(P0, () => one6), canon18(chain(P0, () => mine), L.stockIdx));
  o(`- Record chain with ONE every year vs r6 chain on run6: ${dch} differ.`);
  if (dch) throw new Error('chain parity failed');
  const m = metricsB(F.recOf('ONE'));
  o('- Published (round 18 parity, data to 2026-12-16): record 4,268, WR 61.88%, net +21,479%, total loss −22,873%, mW +11.20%, mL −13.73%, entry streak 16 / 17.9 shuffled mean, sized 13.18% / −35.72%.',
    `- Here: record ${fi(m.n)}, WR ${m.wr.toFixed(2)}%, net ${sg(m.net)}%, total loss ${sg(m.loss)}%, mW ${sg(m.mW, 2)}%, mL ${sg(m.mL, 2)}%, entry streak ${m.streakE} / ${m.stk.toFixed(1)} shuffled mean, sized ${m.cagr.toFixed(2)}% / ${m.dd.toFixed(2)}%.`, '');
  return { n6: one6.length, n: mine.length, dif, sdif, chain: dch, one: m };
}
const famTitle = { ONE: 'Baseline', X: 'X: index filter on all triggers (amendment 2)', P: 'P: pillars (PB)', M: 'M: momentum (PB; skeptic H2: read mW and 0–2% first)', V: 'V: volume (PB)', PT: 'PT: points (PB)', U: 'U: unified gate (amendment 1)' };
function srcSplit(rows) { return ['BO', 'PB', 'TR'].map((s) => { const a = rows.filter((r) => r.src === s), m = lens(a); return { s, n: m.n, wr: m.wr, netPT: m.netPT, lossPT: m.n ? m.loss / m.n : 0, mW: m.mW }; }); }
function stepWhole(L, F, o, J) {
  const ids = [...VARIANTS.keys()];
  J.whole = { ONE: metricsB(F.recOf('ONE')) };
  for (const id of ids) J.whole[id] = metricsB(F.recOf(id));
  o('## 1. Whole-record row per variant (2008–2026, real fills, one harness; HINDSIGHT — the walk-forward reads only training windows)', '',
    'Legend: T trades · W/L wins/losses · WR win rate · mW/mL median win/loss · 0-2% share of trades that win 0–2% · pay avg win ÷ |avg loss| · aW/aL average win/loser · TW/TL total win/loss (summed %) · NET summed % · w/o top5 net without the top 5% of winners · PF profit factor · net/t, loss/t per trade · STK mean longest losing streak over 20 shuffled tie orders (entry order) · CAGR/DD sized 10-slot 1% risk book, mean of 20 tie orders · <2020 / 2020+ by signal date. 🟢/🔴 vs ONE (bold first row). Fewer trades show 🟢 on TL by construction: read loss/t, STK and DD for the honest loss check.', '');
  for (const fam of ['X', 'P', 'M', 'V', 'PT', 'U']) {
    const list = [['ONE', J.whole.ONE], ...ids.filter((id) => specOf(id).fam === fam).map((id) => [`${id}${specOf(id).role === 'nb' ? ' (nb)' : specOf(id).role === 'info' ? ' (info)' : ''}`, J.whole[id]])];
    o(`### ${famTitle[fam]}`, ''); tables19(o, list);
  }
  o('Definitions: ' + ids.map((id) => `${id} = ${specOf(id).desc}${specOf(id).nb.length ? ` [nb ${specOf(id).nb.join(', ')}]` : ''}`).join('; ') + '.', '');
  // mechanics: what each variant changed vs ONE
  const one = F.recOf('ONE'), A = new Set(one.map(keyOf)), Ao = new Set(one.map((r) => `${r.sym}|${r.open}`));
  o('### What each variant changed (record trades)', '', '| Variant | Trades | Same entry as ONE | Identical trade | ONE trades missing | New entries | BO / PB / TR trades | Signal bars BO / PB / TR (all years, before slots) |', '|---|---|---|---|---|---|---|---|');
  J.mech = {};
  for (const id of ['ONE', ...ids]) {
    const r = F.recOf(id), B = new Set(r.map((x) => `${x.sym}|${x.open}`)), sp = srcSplit(r), sb = { BO: 0, PB: 0, TR: 0 };
    for (const a of F.sigsOf(id)) for (const s of a) if (s) sb[s]++;
    const m = { n: r.length, same: r.filter((x) => Ao.has(`${x.sym}|${x.open}`)).length, ident: r.filter((x) => A.has(keyOf(x))).length, miss: one.filter((x) => !B.has(`${x.sym}|${x.open}`)).length, extra: r.filter((x) => !Ao.has(`${x.sym}|${x.open}`)).length, src: sp.map((x) => x.n), sig: sb };
    J.mech[id] = m;
    o(`| ${id} | ${fi(m.n)} | ${fi(m.same)} | ${fi(m.ident)} | ${fi(m.miss)} | ${fi(m.extra)} | ${m.src.map(fi).join(' / ')} | ${fi(sb.BO)} / ${fi(sb.PB)} / ${fi(sb.TR)} |`);
  }
  o('');
}
function controlSeeds(F, id, seeds = 20) {
  const out = [];
  for (let s = 1; s <= seeds; s++) { const r = rec18(F.ctlRows(id, s)), m = lens(r); out.push({ seed: s, n: m.n, wr: m.wr, netPT: m.netPT, lossPT: m.n ? m.loss / m.n : 0, mW: m.mW }); }
  return out;
}
function stepXidx(L, F, D, o, J) {
  const one = F.recOf('ONE'), x = F.recOf('X-IDX'), b = J.whole.ONE, v = J.whole['X-IDX'];
  o('## 2. X-IDX: index trend not Down on BO, PB and TR (fixed rule, no knobs; chosen AFTER Phase A — data-snooped, whole record = hindsight)', '');
  tables19(o, [['ONE', b], ['X-IDX', v], ['X-IDX-BO', J.whole['X-IDX-BO']], ['X-IDX-PB', J.whole['P-IDX']], ['X-IDX-TR', J.whole['X-IDX-TR']]]);
  const c = controlSeeds(F, 'X-IDX'), beat = c.filter((s) => v.netPT > s.netPT && v.lossPT > s.lossPT).length, bN = c.filter((s) => v.netPT > s.netPT).length, bL = c.filter((s) => v.lossPT > s.lossPT).length;
  const rg = (k, d = 2) => `${Math.min(...c.map((s) => s[k])).toFixed(d)} … ${Math.max(...c.map((s) => s[k])).toFixed(d)} (mean ${mean(c.map((s) => s[k])).toFixed(d)})`;
  o('### Matched random-skip control (same share of ONE\'s signals skipped per signal year, trades per year matched; 20 seeds)', '',
    `- Control trades ${rg('n', 0)} vs X-IDX ${fi(v.n)}; net/trade ${rg('netPT')}% vs ${sg(v.netPT, 2)}%; loss/trade ${rg('lossPT')}% vs ${sg(v.lossPT, 2)}%; WR ${rg('wr')}% vs ${v.wr.toFixed(2)}%; mW ${rg('mW')}% vs ${sg(v.mW, 2)}%.`,
    `- **X-IDX beats the control on net/trade AND loss/trade in ${beat}/20 seeds** (net/trade alone ${bN}/20, loss/trade alone ${bL}/20). Bar: ≥ 18/20.`, '');
  const tN = yearT(x, one), tL = yearT(x, one, (m) => m.lossPT);
  o(`### Paired t vs ONE (19 signal years, d_Y = X-IDX − ONE)`, '', `- net/trade: mean ${sg(tN.mean, 3)} pts, sd ${tN.sd.toFixed(3)}, **t = ${tN.t.toFixed(2)}** (bar ${T_BAR}); loss/trade: mean ${sg(tL.mean, 3)} pts, t = ${tL.t.toFixed(2)}.`,
    `- Per year d net/trade: ${YEARS.map((Y, k) => `${Y} ${sg(tN.d[k], 2)}`).join(', ')}.`, '');
  const bd = metricsB(D.recOf('ONE')), vd = metricsB(D.recOf('X-IDX'));
  o('### Double costs (0.60% commission, 2× slippage)', ''); tables19(o, [['ONE ×2 cost', bd], ['X-IDX ×2 cost', vd]]);
  o('### Decomposition by trigger (trades inside each book, whole record)', '', '| Book | Source | Trades | WR | mW | net/t | loss/t |', '|---|---|---|---|---|---|---|');
  for (const [lab, rows] of [['ONE', one], ['X-IDX', x]]) for (const s of srcSplit(rows)) o(`| ${lab} | ${s.s} | ${fi(s.n)} | ${pc(s.wr, 2)} | ${sg(s.mW, 2)}% | ${sg(s.netPT, 2)}% | ${sg(s.lossPT, 2)}% |`);
  o('', 'Rows X-IDX-BO / -PB / -TR above apply the filter to one trigger at a time (information, not candidates).', '');
  // why the sized DD moves the other way (information): per-year sized book, one tie order (r6 yearly: eqSim 1% risk / 10 slots / 1x)
  const yo = yearly(one), yx = yearly(x);
  o('### Sized book by year (information: r6 `yearly`, one tie order, 1% risk / 10 slots; trades opened that year)', '', '| Year | ONE n | ONE ret | ONE DD | X-IDX n | X-IDX ret | X-IDX DD |', '|---|---|---|---|---|---|---|');
  for (const Y of YEARS) o(`| ${Y} | ${yo[Y].n} | ${sg(yo[Y].ret, 1)}% | ${yo[Y].dd.toFixed(1)}% | ${yx[Y].n} | ${sg(yx[Y].ret, 1)}% | ${yx[Y].dd.toFixed(1)}% |`);
  o('');
  const g = gate19(b, v, { beat }, tN.t);
  o('### X-IDX fixed rule vs ONE: gate items (whole record; hindsight-chosen rule)', '', `| ${Object.values(RULES19).join(' | ')} | Verdict |`, '|' + '---|'.repeat(Object.keys(RULES19).length + 1),
    `| ${Object.keys(RULES19).map((k) => yn(g[k])).join(' | ')} | **${g.verdict}** |`, '');
  J.xidx = { ctl: c, beat, bN, bL, tN: { mean: tN.mean, sd: tN.sd, t: tN.t, d: tN.d }, tL: { mean: tL.mean, t: tL.t }, dbl: { one: bd, x: vd }, gate: g, src: { one: srcSplit(one), x: srcSplit(x) } };
}
function stepWf(L, F, D, o, J) {
  const years = YEARS.filter((Y) => `${Y}-01-01` <= (L.cut ?? '9999'));
  const W = wfPicks19(F.rowsOf, years, CANDS), picks = W.picks;
  const cands = CANDS.length + W.combos.length;
  o('## 3. Walk-forward 2008–2026 (each year picked from trades CLOSED before it; 2008 forced to ONE)', '',
    `Candidates: ${CANDS.length} fixed + ${W.combos.length} combos built (${W.combos.join(', ') || 'none'}) = ${cands}${W.combosSkipped.length ? `; not built (cap): ${W.combosSkipped.join(', ')}` : ''}. With the 197 Phase A tests: ${PHASE_A_TESTS + cands} > 100 → t bar ${T_BAR}.`, '',
    '| Test year | ONE train n / WR / mW / net/t / loss/t / STK | Pick | Pick train n / WR / mW / net/t / loss/t / STK | Qualifying |', '|---|---|---|---|---|');
  const cell = (s) => `${fi(s.n)} / ${s.wr.toFixed(1)}% / ${sg(s.mW, 2)}% / ${sg(s.netPT, 2)}% / ${sg(s.lossPT, 2)}% / ${typeof s.stk === 'number' ? s.stk.toFixed(1) : '—'}`;
  for (const pk of picks) {
    const ps = pk.scores.find((s) => s.id === pk.pick);
    o(`| ${pk.Y} | ${cell(pk.one)} | ${pk.forced ? `forced → ONE (rule would pick ${pk.wouldPick})` : pk.fallback ? 'none qualifies → ONE' : pk.pick} | ${ps ? cell(ps) : '—'} | ${pk.scores.filter((s) => s.qualifies).length} / ${pk.scores.length} |`);
  }
  const fb = picks.filter((p) => p.fallback).length;
  o('', `Fallback years (→ ONE): ${fb} of ${picks.length} (${picks.filter((p) => p.fallback).map((p) => p.Y + (p.forced ? ' forced' : '')).join(', ')}).`, '',
    'Candidates failing each test per year (' + WHY.join(' / ') + '): ' + picks.map((pk) => `${pk.Y} ${WHY.map((w) => pk.scores.filter((s) => s.why.includes(w)).length).join('/')}`).join('; ') + '.', '');
  const qualYears = {}; for (const pk of picks) for (const s of pk.scores) if (s.qualifies) (qualYears[s.id] ||= []).push(pk.Y);
  o('Years in which each candidate qualified (test year): ' + (Object.entries(qualYears).map(([id, ys]) => `${id}: ${ys.join(', ')}`).join('; ') || 'none') + '.', '',
    'Near misses (fail exactly one test): ' + picks.map((pk) => `${pk.Y} ${pk.scores.filter((s) => s.why.length === 1).map((s) => `${s.id}(${s.why[0]})`).join(', ') || '—'}`).join('; ') + '.', '');
  const used = [...new Set(picks.filter((p) => !p.fallback).map((p) => p.pick))];
  const early = used.map((id) => ({ id, pre: (qualYears[id] || []).some((Y) => Y <= 2018) }));
  o(`Picked models: ${used.join(', ') || 'none'}. Qualified in a window ending ≤ 2017 (test year ≤ 2018): ${early.map((e) => `${e.id} ${e.pre ? 'yes' : 'NO'}`).join(', ') || '—'}.`, '');
  const P0 = picks.map((p) => ({ Y: p.Y, pick: p.pick })), rec = canon18(chain(P0, F.rowsOf), L.stockIdx), oneR = F.recOf('ONE');
  if (picks.every((p) => p.pick === 'ONE') && rec.some((r, k) => keyOf(r) !== keyOf(oneR[k]))) throw new Error('all-ONE record must equal ONE row for row');
  const b = metricsB(oneR), v = metricsB(rec);
  const cs = used.length ? Array.from({ length: 20 }, (_, k) => { const r = canon18(chain(P0, (id) => F.ctlRows(id, k + 1)), L.stockIdx), m = lens(r); return { seed: k + 1, n: m.n, netPT: m.netPT, lossPT: m.n ? m.loss / m.n : 0, wr: m.wr }; }) : null;
  const cv = cs ? { beat: cs.filter((s) => v.netPT > s.netPT && v.lossPT > s.lossPT).length } : null;
  const tN = yearT(rec, oneR), tL = yearT(rec, oneR, (m) => m.lossPT), g = gate19(b, v, cv, tN.t);
  const recD = canon18(chain(P0, D.rowsOf), L.stockIdx), bd = metricsB(D.recOf('ONE')), vd = metricsB(recD);
  o('### Walk-forward record (PICK) vs ONE', ''); tables19(o, [['ONE', b], ['PICK', v], ['ONE ×2 cost', bd], ['PICK ×2 cost', vd]]);
  o(`- Record control (each picked year's model replaced by its matched random skip; ONE years unchanged; 20 seeds): ${cs ? `PICK beats it on net/trade AND loss/trade in ${cv.beat}/20; control net/trade mean ${sg(mean(cs.map((s) => s.netPT)), 2)}%, loss/trade mean ${sg(mean(cs.map((s) => s.lossPT)), 2)}%` : 'no year picked a variant (record = ONE): no control'}.`,
    `- Paired t over 19 signal years: net/trade mean ${sg(tN.mean, 3)}, t = ${tN.t.toFixed(2)}; loss/trade mean ${sg(tL.mean, 3)}, t = ${tL.t.toFixed(2)} (bar ${T_BAR}).`, '');
  o('### Per year (trades opened that year)', '', '| Year | Pick | ONE n / WR / net/t / loss/t | PICK n / WR / net/t / loss/t |', '|---|---|---|---|');
  const yc = (m) => `${m.n} / ${m.wr.toFixed(1)}% / ${sg(m.netPT, 2)}% / ${sg(m.n ? m.loss / m.n : 0, 2)}%`;
  for (const Y of YEARS) o(`| ${Y} | ${picks.find((p) => p.Y === Y)?.pick ?? '—'} | ${yc(lens(oneR.filter((r) => yr(r) === Y)))} | ${yc(lens(rec.filter((r) => yr(r) === Y)))} |`);
  o('');
  o('### Plateau: each picked model and its neighbours (whole record, hindsight)', '');
  J.plateau = {};
  for (const id of used) {
    const list = [['ONE', b], [id, metricsB(F.recOf(id))], ...neighbours(id).map((x) => [`${x} (nb)`, metricsB(F.recOf(x))])];
    o(`#### ${id} — ${specOf(id).desc}`, ''); tables19(o, list); J.plateau[id] = Object.fromEntries(list);
  }
  if (!used.length) o('No year picked a variant.', '');
  o('### Gate (PICK record vs ONE record)', '', `| ${Object.values(RULES19).join(' | ')} | Verdict |`, '|' + '---|'.repeat(Object.keys(RULES19).length + 1),
    `| ${Object.keys(RULES19).map((k) => yn(g[k])).join(' | ')} | **${g.verdict}** |`, '');
  const sa = streakAt(rec), sb = streakAt(oneR);
  o(`Longest losing run (alphabetical ties, entry order): PICK ${sa.n}, ONE ${sb.n}; exit order PICK ${streakExit(rec).n}, ONE ${streakExit(oneR).n}.`, '',
    `Concrete variants simulated in this run: ${F.runs().length} (cap ${CAP}): ${F.runs().join(', ')}.`, '');
  Object.assign(J, { wf: { picks: picks.map((p) => ({ Y: p.Y, pick: p.pick, fallback: p.fallback, forced: p.forced, wouldPick: p.wouldPick, one: p.one, combosBuilt: p.combosBuilt,
    scores: p.scores.map((s) => ({ id: s.id, n: s.n, wr: s.wr, netPT: s.netPT, lossPT: s.lossPT, mW: s.mW, stk: s.stk, nb: s.nb, q: s.qualifies, why: s.why })) })),
  fallback: fb, qualYears, cands, combos: W.combos, combosSkipped: W.combosSkipped, used, early, one: b, rec: v, ctl: cs, cv, tN: { mean: tN.mean, sd: tN.sd, t: tN.t, d: tN.d }, tL: { mean: tL.mean, t: tL.t }, gate: g, dbl: { one: bd, rec: vd } } });
}
function stepAll(L, o, args) {
  const F = rowsFactory(L), D = rowsFactory(L, { comm: 0.60, slipMul: 2 }, F), J = {}, outs = { whole: [], x: [], wf: [] };
  const oW = (...s) => outs.whole.push(...(s.length ? s : [''])), oX = (...s) => outs.x.push(...(s.length ? s : [''])), oF = (...s) => outs.wf.push(...(s.length ? s : ['']));
  oW('## 0. Parity', ''); J.parity = checkParity(L, F, oW);
  stepWhole(L, F, oW, J);
  stepXidx(L, F, D, oX, J);
  stepWf(L, F, D, oF, J);
  J.runs = F.runs();
  const dir = args.outdir;
  if (dir) {
    const head = (s) => `<!-- r19-phase-b.mjs --step all --cut ${L.cut} | ${L.U.symbols.length} EGX100 + ${L.E.symbols.length} OPEN extra stocks | ${s} -->\n\n`;
    fs.writeFileSync(path.join(dir, 'phase-b-raw.md'), head('whole record') + outs.whole.join('\n') + '\n');
    fs.writeFileSync(path.join(dir, 'x-idx-raw.md'), head('X-IDX') + outs.x.join('\n') + '\n');
    fs.writeFileSync(path.join(dir, 'wf-raw.md'), head('walk-forward') + outs.wf.join('\n') + '\n');
    fs.writeFileSync(path.join(dir, 'phase-b.json'), JSON.stringify(J, null, 1));
  }
  o(...outs.whole, ...outs.x, ...outs.wf);
  return J;
}
// Synthetic random-walk sanity (skill checklist; once per new rule type): every stock's bars shuffled (r9 shuffleBars, EGX100 seeds
// 9500 + k, extras 9700 + k, as Phase A); index and market series stay real. X-IDX, P-IDX, U5 and U1 against ONE and their matched
// random-skip controls. A filter that only times the (real) index may still separate on noise; a stock-level look-ahead would show
// as a large edge of the score / CMF rules over their controls.
function stepSynthetic(L, o) {
  const shuf = (S, s0) => ({ ...S, bars: Object.fromEntries(S.symbols.map((s, k) => [s, shuffleBars(S.bars[s], s0 + k)])) });
  const SU = shuf(L.U, 9500), SE = shuf(L.E, 9700), XU = ctx6(SU, L.Mk), XE = ctx6(SE, L.Mk), stocks = [];
  for (const [S, X, liq] of [[SU, XU, false], [SE, XE, true]]) for (const s of S.symbols)
    stocks.push({ sym: s, p: X.prep[s], ict: X.ict[s], d: X.D[s], tr: X.T[s], bars: S.bars[s], mintick: S.meta[s]?.mintick ?? 0.01, liq, Mk: L.Mk, idxBars: S.indexBars,
      valid: (r) => !spansJump(X.jumps, r) && (!liq || liquidAt(S.bars[s], r.openIdx)) });
  const E = { stocks, stockIdx: new Map(stocks.map((s, k) => [s.sym, k])), cmfCut: L.cmfCut }, F = rowsFactory(E), J = {};
  let sdif = 0; stocks.forEach((st, k) => { const a = F.sigsOf('ONE')[k], b = sigOf(st); for (let i = 0; i < a.length; i++) if ((a[i] ?? null) !== (b[i] ?? null)) sdif++; });
  if (sdif) throw new Error('synthetic base signals differ from sigOf: ' + sdif);
  o('## Synthetic random-walk sanity (shuffled stock bars; index real; information)', '', `Base signal arrays = ONE's sigOf on the shuffled bars: ${sdif} differ.`, '');
  const ids = ['X-IDX', 'P-IDX', 'U5', 'U1'], list = [['ONE', metricsB(F.recOf('ONE'))]];
  for (const id of ids) list.push([id, metricsB(F.recOf(id))]);
  tables19(o, list);
  o('| Variant | net/t | Control net/t (mean) | loss/t | Control loss/t (mean) | Beats both | Beats net/t |', '|---|---|---|---|---|---|---|');
  for (const id of ids) {
    const v = list.find((x) => x[0] === id)[1], c = controlSeeds(F, id), b2 = c.filter((s) => v.netPT > s.netPT && v.lossPT > s.lossPT).length, b1 = c.filter((s) => v.netPT > s.netPT).length;
    o(`| ${id} | ${sg(v.netPT, 2)}% | ${sg(mean(c.map((s) => s.netPT)), 2)}% | ${sg(v.lossPT, 2)}% | ${sg(mean(c.map((s) => s.lossPT)), 2)}% | ${b2}/20 | ${b1}/20 |`);
    J[id] = { m: v, beat: b2, beatN: b1 };
  }
  o('');
  J.ONE = list[0][1];
  return J;
}
// Whole-record matched random-skip control for named variants (information; hindsight rows): --step ctl --models U5,U3
function stepCtl(L, o, args) {
  const F = rowsFactory(L), ids = String(args.models || '').split(',').filter(Boolean), J = {};
  checkParity(L, F, o);
  o('## Whole-record matched random-skip control (information; the variants were not chosen by the walk-forward on these rows)', '', '| Variant | Trades | net/t | Control net/t (min … max, mean) | loss/t | Control loss/t (mean) | WR | Control WR (mean) | mW | Control mW (mean) | Beats both | Beats net/t | Paired t (years, net/t) |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const id of ids) {
    const v = metricsB(F.recOf(id)), c = controlSeeds(F, id), b2 = c.filter((s) => v.netPT > s.netPT && v.lossPT > s.lossPT).length, b1 = c.filter((s) => v.netPT > s.netPT).length, t = yearT(F.recOf(id), F.recOf('ONE'));
    o(`| ${id} | ${fi(v.n)} | ${sg(v.netPT, 2)}% | ${Math.min(...c.map((s) => s.netPT)).toFixed(2)} … ${Math.max(...c.map((s) => s.netPT)).toFixed(2)} (${sg(mean(c.map((s) => s.netPT)), 2)})% | ${sg(v.lossPT, 2)}% | ${sg(mean(c.map((s) => s.lossPT)), 2)}% | ${v.wr.toFixed(2)}% | ${mean(c.map((s) => s.wr)).toFixed(2)}% | ${sg(v.mW, 2)}% | ${sg(mean(c.map((s) => s.mW)), 2)}% | ${b2}/20 | ${b1}/20 | ${t.t.toFixed(2)} |`);
    J[id] = { m: v, beat: b2, beatN: b1, t: t.t, ctl: c };
  }
  o('');
  return J;
}
// EXAM entry point (coordinator only; never run by the researcher): a Phase B model vs ONE on the EXAM stocks.
function stepExam(L, o, args) {
  if (!args['confirm-exam']) throw new Error('EXAM is run once by the coordinator: add --confirm-exam');
  const S = loadList(splitExtra(L.extraDir).exam, L.extraDir, L.dataDir), X = ctx6(S, L.Mk), id = args.model || 'ONE';
  const st = S.symbols.map((x) => ({ sym: x, p: X.prep[x], ict: X.ict[x], d: X.D[x], tr: X.T[x], bars: S.bars[x], mintick: S.meta[x]?.mintick ?? 0.01, liq: true, Mk: L.Mk, idxBars: S.indexBars,
    valid: (r) => !spansJump(X.jumps, r) && liquidAt(S.bars[x], r.openIdx) }));
  const E = { stocks: st, stockIdx: new Map(st.map((s, k) => [s.sym, k])), cmfCut: L.cmfCut }, F = rowsFactory(E);
  const b = metricsB(F.recOf('ONE')), v = metricsB(F.recOf(id));
  o(`## EXAM (second look): ${id} vs ONE on ${S.symbols.length} stocks, real fills, liquid entries`, ''); tables19(o, [['ONE', b], [id, v]]);
  return { b, v };
}
function main() {
  const args = parseArgs(), t0 = Date.now(), Lo = [], o = (...s) => Lo.push(...(s.length ? s : ['']));
  const step = args.step || 'parity', L = load19(args);
  const J = args.exam ? stepExam(L, o, args) : step === 'parity' ? (() => { o('## Parity', ''); return checkParity(L, rowsFactory(L), o); })() : step === 'all' ? stepAll(L, o, args) : step === 'synthetic' ? stepSynthetic(L, o) : step === 'ctl' ? stepCtl(L, o, args) : (() => { throw new Error('unknown --step'); })();
  o(`<!-- run time ${((Date.now() - t0) / 1000).toFixed(0)} s -->`);
  const text = Lo.join('\n');
  if (args.out) fs.writeFileSync(args.out, text + '\n');
  if (args.json && step !== 'all') fs.writeFileSync(args.json, JSON.stringify(J, null, 1));
  process.stdout.write(text.length > 30000 ? text.slice(0, 30000) + '\n…(truncated)\n' : text + '\n');
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) main();
