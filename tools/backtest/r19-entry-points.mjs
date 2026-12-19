// Round 19 Phase A "what each pillar, point and indicator really does at the entry" (protocol
// docs/backtests/2026-12-17-r19-entry-points-protocol.md, commits 1a37700 + amendment 1 5a99187). Research only: Pine, ThndrX and
// the shipped model are not touched. Descriptive, no tuning. EXAM stocks are never loaded (splitExtra(...).open only, via load18).
//
//   node tools/backtest/r19-entry-points.mjs --data <egx-div> --extra <egx-div-extra> --cut 2026-12-16 --step phasea    [--out f.md] [--json f.json]
//   node tools/backtest/r19-entry-points.mjs --data <egx-div> --extra <egx-div-extra> --cut 2026-12-16 --step synthetic [--out f.md] [--json f.json]
//   node tools/backtest/r19-entry-points.mjs ... --exam --confirm-exam     # coordinator only; never run by the researcher
//
// ---- Operational definitions, written and committed before any round-19 result was read ----------------------------------------------
// Data end: --cut 2026-12-16 (load13 truncation), the data end of the published round-18 baseline, so the reproduction is exact and a
//   re-run on a later data folder gives the same numbers. Universe, fills: rounds 6-18 unchanged (EGX100 + 96 OPEN extras, extras need
//   point-in-time liquidity at the signal bar; entry at O[i+1]; slippage 0.1% EGX30 / 0.2% others per side; 0.30% commission; ONE's
//   exit = r18 exit18 with no knob: 1/3 at ef + 3a when the high clears it by max(tick, 0.1%), the rest on close < SMA20 from bar i+4,
//   close <= ef - 3a stop, 120-bar cap; a = repo ATR (SMA14 of true range) at the signal bar). spansJump / illiquid / still-open dropped.
// Record = signal date 2008-01-01..2026-12-31. P1 = signal 2008-2019, P2 = signal 2020-2026.
// Engine state per bar: one extra runEngine pass per stock with the EGX Daily preset (EGX_CFG(true), as ONE's ICT opens) and an onBar
//   hook that copies the bar's structure / zone-touch / point state. Nothing in that state depends on the trade slots.
// S (A0.2): bars with a bullish zone touch (effBullHit; Confirmation off in the preset), internal trend 'up', and the engine's own PB
//   open mechanics (close > zone bottom - 0.25 x structAtr, risk >= 1 x structAtr and >= 10 ticks), any score (minScore 0), in range or
//   not (range recorded). HTF / index / AVWAP / displacement are off in the preset, so they are features only. Each setup is simulated
//   independently from its next open (no slot, no busy stock). S' (A0.3) = the same with internal trend not 'up' (down or none).
// U (amendment 1): every bar where ONE's signal rule fires (r9 signalAt via r15 sigOf: BO first, else an ICT PB open, else an ICT TR
//   open), each simulated independently (no busy stock). Source = BO / PB / TR. Zone features (P-CONF, P-DISP) are n/a on U.
// Features (each computed from bars <= the signal bar; NaN compares false as in Pine):
//   P-TREND internal trend up (S analysis: S vs S'; U: the bar's trend)   P-RANGE not inside a major range (the pillar holds)
//   P-CONF  Require Confirmation would confirm within 3 bars (engine rule: bar k = t+1..t+3, fail if close < zone bottom - 0.25 x
//           structAtr[k], confirm on the first bullish candle). TRUE side = the trade simulated from the CONFIRMING bar; FALSE side = the
//           touch-bar trade. Its random band uses touch-bar trades on both sides (it measures the split, not the timing).
//   P-HTF   1W bias = 1 (tools/thndrx/htf.mjs htfBiasSeries: last CLOSED week, swing length 5)
//   P-IDX   index regime not Down and not na (engine rule: own index EGX70 for EGX70-only names with the EGX30 proxy until ready;
//           close vs SMA50 vs SMA50 10 bars back; read on the last index bar dated <= the bar)
//   P-AVWAP close > swing-low anchored VWAP (engine series avwapLow)
//   P-DISP  the touched zone was a displacement zone (FVG: gap >= 0.3 x structAtr and middle-candle body >= 1 x structAtr at its
//           creation bar; OB: break-candle body >= 1 x structAtr)
//   PT-MOM / PT-MA / PT-MAJ / PT-BRK / PT-PART / PT-ICHI: the engine's own point booleans (PART and ICHI only when the point is on);
//           killzone is earned on every bar (reported as constant). Score6 = points earned of these 6.
//   M-RSI<L>-<T>: ta.rsi(close, L) > T, L {9,14,21} x T {45,50,55} (M-RSI14-50 = the momentum member); M-MACD = ta.macd(12,26,9) line >
//           signal; M-MACD8 = (8,17,9); M-STOCH = SMA3(stoch14) > SMA3 of that. All via the engine's own ta.* code (TA export).
//   V-S12 / V-S15 / V-S20: volume >= k x SMA20(volume, na = 0) with the engine's volume-ready rule; V-CL: the engine climax rule
//           (3 bars); V-PART = PT-PART; V-DRY: SMA5(vol) <= 0.8 x SMA50(vol); V-OBV: OBV > SMA20(OBV); V-CMF: CMF(20) > 0 (engine taCmf);
//           V-MFI: MFI(14) > 50 (engine taMfi); V-UPV: volume on up-close bars / total volume over the last 20 bars > 0.5.
//   Continuous (C-VR volume ratio, C-RSI RSI14, C-MFI, C-CMF, C-UPV): quintiles; cut points = 20/40/60/80% quantiles (linear) of the
//           population's record items whose trade CLOSED before 2020-01-01; U per-source tables reuse the pooled U cuts. The A3 test of a
//           continuous feature is Q5 (true) vs Q1 (false), the random band split drawn on Q1 u Q5.
//   D-RvM   RSI14>50 vs MACD(12,26,9) disagreement: population = items where exactly one is true; TRUE = RSI only, FALSE = MACD only.
// A2 per side: trades, WR, median win, median loss, early-stop rate (reason Stop: closed by the stop before the +3 ATR target),
//   net per trade, G = mean ln(1 + pnl/100) (x100); also payoff and the 0-2% win share.
// A3 (verbatim): counts iff (1) sign(dNet) P1 = sign(dNet) P2 AND sign(dEarly) P1 = sign(dEarly) P2 (a zero difference has no sign:
//   fails); (2) in P1 BOTH dNet and dEarly lie outside the 5-95% band (linear quantiles) of 20 random features (coin per item with the
//   feature's P1 true-share; seeds rng(190000 + 1000 x seed + feature index)); (3) each side >= 100 items in P1 and in P2.
//   Direction = sign of P1 dNet: "counts (+)" keep / "counts (-)" drop or invert.
// Amendment 1: on U the rule runs pooled and per source; "source-specific" = counts pooled but some source's whole-record dNet has
//   the opposite sign of the pooled whole-record dNet. U shortlist = counts pooled and not source-specific.
// A4 (verbatim): volume = <= 3 of the ten V-* codes that count on S, ranked by P1 dNet (descending); momentum = RSI-only, MACD-only,
//   Stoch-only always, plus the M-RSI<L>-<T> / M-MACD8 settings that count on S; pillars / points = every P-* / PT-* that counts on S
//   (+ keep, - drop/invert). Nothing counts -> the reduced Phase B (leave-one-out + momentum members).
// Synthetic (skill checklist): every stock's bars shuffled (r9 shuffleBars, seeds 9500 + k EGX100 / 9700 + k extras; market series
//   real), the whole Phase A rerun; no feature should count.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from './egx100-common.mjs';
import { spansJump } from './standard-report.mjs';
import { slipFor, rng } from './one-validate.mjs';
import { liquidAt } from './loss-before-target.mjs';
import { runEngine, DEFAULTS, EGX30_LIST, EGX70_LIST, TA } from './ict-engine.mjs';
import { EGX_CFG } from './scan-core.mjs';
import { htfBiasSeries } from '../thndrx/htf.mjs';
import { ctx6, run6, ONE_M, parity, WF_FROM } from './r6-f04.mjs';
import { REC_TO, shuffleBars } from './r9-stocks.mjs';
import { sigOf } from './r15-in-trade-adds.mjs';
import { load18, runAll18, exit18, full } from './r18-full-capital.mjs';

export const COMM = 0.30, P2_FROM = '2020-01-01', MIN_SIDE = 100, SEEDS = 20;
const isNa = (x) => x !== x || x === null || x === undefined;

// ---- per-stock series -------------------------------------------------------------------------------------------------------------
function macdAbove(C, f, s, g) {
  const ef = TA.taEma(C, f), es = TA.taEma(C, s), line = Float64Array.from(ef, (v, i) => v - es[i]), sig = TA.taEma(line, g);
  return Uint8Array.from(line, (v, i) => (v > sig[i] ? 1 : 0));
}
export function indexRegime(bars, sym, indexBars) {
  const n = bars.length, out = new Int8Array(n).fill(2);
  if (!indexBars?.EGX30) return out;
  const ser = (ib) => {
    const c = Float64Array.from(ib, (b) => b.close), m = TA.taSma(c, 50), p = new Float64Array(c.length).fill(NaN);
    for (let i = 10; i < c.length; i++) p[i] = m[i - 10];
    const C = new Float64Array(n).fill(NaN), M = new Float64Array(n).fill(NaN), P = new Float64Array(n).fill(NaN); let j = -1;
    for (let i = 0; i < n; i++) { while (j + 1 < ib.length && ib[j + 1].date <= bars[i].date) j++; if (j >= 0) { C[i] = c[j]; M[i] = m[j]; P[i] = p[j]; } }
    return { C, M, P };
  };
  const own70 = EGX70_LIST.includes(',' + sym + ',') && !EGX30_LIST.includes(',' + sym + ',');
  const m30 = ser(indexBars.EGX30), mOwn = own70 && indexBars.EGX70 ? ser(indexBars.EGX70) : m30;
  for (let i = 0; i < n; i++) {
    const ready = !isNa(mOwn.C[i]) && !isNa(mOwn.M[i]) && !isNa(mOwn.P[i]), s = own70 && !ready ? m30 : mOwn;
    const c = s.C[i], m = s.M[i], p = s.P[i];
    out[i] = isNa(m) || isNa(p) || isNa(c) ? 2 : c > m && m > p ? 1 : c < m && m < p ? -1 : 0;
  }
  return out;
}
// Everything Phase A reads at a bar, for every bar of one stock. Engine state comes from the onBar hook (EGX Daily preset).
export function stockState(bars, sym, mintick, indexBars) {
  const cfg = { ...DEFAULTS, ...EGX_CFG(true) }, n = bars.length;
  const O = Float64Array.from(bars, (b) => b.open), H = Float64Array.from(bars, (b) => b.high), L = Float64Array.from(bars, (b) => b.low), C = Float64Array.from(bars, (b) => b.close);
  const V = Float64Array.from(bars, (b) => (b.volume === null || b.volume === undefined ? NaN : b.volume));
  const E = { trend: new Int8Array(n), inRange: new Uint8Array(n), touch: new Uint8Array(n), riskOk: new Uint8Array(n), zTop: new Float64Array(n).fill(NaN),
    zBot: new Float64Array(n).fill(NaN), zTier: new Array(n).fill(null), zBar: new Int32Array(n).fill(-1), mom: new Uint8Array(n), ma: new Uint8Array(n),
    maj: new Uint8Array(n), brk: new Uint8Array(n), part: new Uint8Array(n), ichi: new Uint8Array(n), kz: new Uint8Array(n), score: new Int8Array(n), longSetup: new Uint8Array(n) };
  const res = runEngine(bars, cfg, { symbol: sym, mintick, indexBars, onBar: (i, s) => {
    E.trend[i] = s.intTrend === 'up' ? 1 : s.intTrend === 'down' ? -1 : 0; E.inRange[i] = s.inRange ? 1 : 0;
    const cs = s.csL; E.mom[i] = cs.momOk ? 1 : 0; E.ma[i] = cs.maOk ? 1 : 0; E.maj[i] = cs.maj ? 1 : 0; E.brk[i] = cs.brk ? 1 : 0;
    E.part[i] = cs.partOn && cs.partOk ? 1 : 0; E.ichi[i] = cs.ichiOn && cs.ichiOk ? 1 : 0; E.kz[i] = cs.kz ? 1 : 0; E.score[i] = s.scoreLong; E.longSetup[i] = s.longSetup ? 1 : 0;
    const t = s.bullTouch;
    if (s.effBullHit) {
      E.touch[i] = 1; E.zTop[i] = t.top; E.zBot[i] = t.bottom; E.zTier[i] = t.tier; E.zBar[i] = t.bar;
      const st = t.bottom - cfg.stopBufferMult * s.structAtr, risk = C[i] - st;
      E.riskOk[i] = C[i] > st && risk > 0 && !isNa(s.structAtr) && risk >= cfg.minRiskAtr * s.structAtr && (!(cfg.minRiskTicks > 0) || risk >= cfg.minRiskTicks * mintick) ? 1 : 0;
    }
  } });
  const sa = res.series.structAtr, avL = res.series.avwapLow;
  const rsi = { 9: TA.taRsi(C, 9), 14: TA.taRsi(C, 14), 21: TA.taRsi(C, 21) };
  const macd = macdAbove(C, 12, 26, 9), macd8 = macdAbove(C, 8, 17, 9);
  const hh = TA.taHighest(H, 14), ll = TA.taLowest(L, 14), raw = Float64Array.from(C, (v, i) => 100 * (v - ll[i]) / (hh[i] - ll[i]));
  const k = TA.taSma(raw, 3), d = TA.taSma(k, 3), stoch = Uint8Array.from(k, (v, i) => (v > d[i] ? 1 : 0));
  const volNz = Float64Array.from(V, (v) => (v !== v ? 0 : v)), va20 = TA.taSma(volNz, 20), va5 = TA.taSma(volNz, 5), va50 = TA.taSma(volNz, 50);
  const seen = new Uint8Array(n); { let s = false; for (let i = 0; i < n; i++) { if (V[i] === V[i] && V[i] > 0) s = true; seen[i] = s ? 1 : 0; } }
  const ready = (i) => seen[i] === 1 && !isNa(va20[i]) && va20[i] > 0;
  const obv = new Float64Array(n); for (let i = 1; i < n; i++) obv[i] = obv[i - 1] + (C[i] > C[i - 1] ? volNz[i] : C[i] < C[i - 1] ? -volNz[i] : 0);
  const obvS = TA.taSma(obv, 20), hlc3 = Float64Array.from(C, (v, i) => (H[i] + L[i] + v) / 3);
  const cmf = TA.taCmf(H, L, C, V, 20), mfi = TA.taMfi(hlc3, V, 14);
  const upv = new Float64Array(n).fill(NaN);
  for (let i = 20; i < n; i++) { let u = 0, t = 0; for (let j = i - 19; j <= i; j++) { t += volNz[j]; if (C[j] > C[j - 1]) u += volNz[j]; } if (t > 0) upv[i] = u / t; }
  const climax = (i) => {
    if (!ready(i)) return false;
    for (let q = 0; q <= 2; q++) {
      const j = i - q; if (j < 0 || isNa(sa[j])) continue; const rg = H[j] - L[j];
      if (rg > 0 && C[j] < O[j] && C[j] <= L[j] + rg / 3 && rg >= 2 * sa[j] && V[j] >= 2 * va20[j]) return true;
    }
    return false;
  };
  const htf = htfBiasSeries(bars, { htfBiasTf: '1W', htfSwingLen: 5 }, '1D').bias, idx = indexRegime(bars, sym, indexBars);
  const F = (i) => {
    const vr = ready(i) ? V[i] / va20[i] : NaN;
    const f = {
      'P-TREND': E.trend[i] === 1, 'P-RANGE': !E.inRange[i], 'P-HTF': htf[i] === 1, 'P-IDX': idx[i] !== 2 && idx[i] !== -1, 'P-AVWAP': !isNa(avL[i]) && C[i] > avL[i],
      'PT-MOM': !!E.mom[i], 'PT-MA': !!E.ma[i], 'PT-MAJ': !!E.maj[i], 'PT-BRK': !!E.brk[i], 'PT-PART': !!E.part[i], 'PT-ICHI': !!E.ichi[i],
      'M-MACD': !!macd[i], 'M-MACD8': !!macd8[i], 'M-STOCH': !!stoch[i],
      'V-S12': ready(i) && V[i] >= 1.2 * va20[i], 'V-S15': ready(i) && V[i] >= 1.5 * va20[i], 'V-S20': ready(i) && V[i] >= 2.0 * va20[i], 'V-CL': climax(i), 'V-PART': !!E.part[i],
      'V-DRY': va5[i] <= 0.8 * va50[i], 'V-OBV': obv[i] > obvS[i], 'V-CMF': cmf[i] > 0, 'V-MFI': mfi[i] > 50, 'V-UPV': upv[i] > 0.5,
      'C-VR': vr, 'C-RSI': rsi[14][i], 'C-MFI': mfi[i], 'C-CMF': cmf[i], 'C-UPV': upv[i],
      kz: !!E.kz[i], score6: E.mom[i] + E.ma[i] + E.maj[i] + E.brk[i] + E.part[i] + E.ichi[i],
    };
    for (const Lx of [9, 14, 21]) for (const T of [45, 50, 55]) f[`M-RSI${Lx}-${T}`] = rsi[Lx][i] > T;
    return f;
  };
  // engine-consistency counters (asserted by the caller): V-PART vs V-S15 | V-CL, momentum point vs 2 of 3 members
  const confirmAt = (t) => {
    for (let q = t + 1; q <= t + 3; q++) { if (q >= n) return -2; if (C[q] < E.zBot[t] - cfg.stopBufferMult * sa[q]) return -1; if (C[q] > O[q]) return q; }
    return -1;
  };
  const dispZone = (t) => {
    const b = E.zBar[t]; if (b < 2 || !(sa[b] > 0)) return false;
    return E.zTier[t] === '' ? L[b] - H[b - 2] >= cfg.fvgMinAtr * sa[b] && C[b - 1] - O[b - 1] >= cfg.dispMult * sa[b] : Math.abs(C[b] - O[b]) >= cfg.dispMult * sa[b];
  };
  return { n, E, F, confirmAt, dispZone, rsi14: rsi[14], engRsi: res.series.rsi, macd, stoch, ready, climax, opens: res.opens };
}

// ---- independent simulation with ONE's exit -------------------------------------------------------------------------------------------
export function simAt(st, i, cost = null) {
  const p = st.p, n = p.C.length;
  if (i < 260 || i >= n - 2 || !(p.atr[i] / p.C[i] >= 0.005) || !(p.vol20[i - 1] > 0) || !(p.O[i + 1] > 0)) return null;
  const a = p.atr[i], ef = p.O[i + 1], tick = st.mintick ?? 0.01, buf = (x) => x + Math.max(tick, 0.001 * x);
  const x = exit18(p, st.d, i, ef, a, buf, ef - 3 * a, null, null);
  if (!x) return null;
  const slip = (slipFor(st.sym) / 100) * (cost?.slipMul ?? 1), comm = cost?.comm ?? COMM;
  const pnl = 100 * ((x.val * (1 - slip)) / (ef * (1 + slip)) - 1) - comm;
  const row = { sym: st.sym, open: p.bars[i].date, close: p.bars[x.j].date, t: p.bars[i].time, pnl, early: x.reason === 'Stop', reason: x.reason, openIdx: i, closeIdx: x.j };
  return st.valid(row) ? row : null;
}
const inRec = (r) => r.open >= WF_FROM && r.open <= REC_TO;
const perOf = (r) => (r.open < P2_FROM ? 'P1' : 'P2');

// ---- populations ------------------------------------------------------------------------------------------------------------------------
// items: { sym, i, row (the trade of the item), row0 (trade used by the random band), f (features), src, kind: 'S' | "S'" | 'U' }
export function buildPopulations(stocks, indexBars) {
  const S = [], Sp = [], U = [], chk = { vpart: 0, mom: 0, rsi: 0, onePbOpens: 0, items: 0 };
  for (const st of stocks) {
    const ss = stockState(st.bars, st.sym, st.mintick, indexBars ?? st.indexBars), sig = sigOf(st), cache = new Map();
    const sim = (i) => { if (!cache.has(i)) cache.set(i, simAt(st, i)); return cache.get(i); };
    for (let i = 0; i < ss.n; i++) if (ss.rsi14[i] !== ss.engRsi[i] && !(isNa(ss.rsi14[i]) && isNa(ss.engRsi[i]))) chk.rsi++;
    for (let i = 260; i < ss.n - 2; i++) {
      const touchSetup = ss.E.touch[i] && ss.E.riskOk[i], src = sig[i];
      if (!touchSetup && !src) continue;
      const row = sim(i); if (!row || !inRec(row)) continue;
      const f = ss.F(i);
      chk.items++;
      if (ss.ready(i) && f['V-PART'] !== (f['V-S15'] || f['V-CL'])) chk.vpart++;
      if (f['PT-MOM'] !== (f['M-RSI14-50'] + f['M-MACD'] + f['M-STOCH'] >= 2)) chk.mom++;
      if (src) U.push({ sym: st.sym, i, row, row0: row, f, src, kind: 'U' });
      if (touchSetup) {
        const c = ss.confirmAt(i), rc = c >= 0 ? sim(c) : null;
        f['P-CONF'] = c === -2 ? null : c >= 0 ? (rc ? true : null) : false;
        f['P-DISP'] = ss.dispZone(i);
        const it = { sym: st.sym, i, row, row0: row, rowConf: rc, f, src: 'S', kind: ss.E.trend[i] === 1 ? 'S' : "S'", onePb: false, longSetup: !!ss.E.longSetup[i] };
        (it.kind === 'S' ? S : Sp).push(it);
      }
    }
  }
  return { S, Sp, U, chk };
}

// ---- metrics -----------------------------------------------------------------------------------------------------------------------------
const median = (a) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export function side(rows) {
  const n = rows.length; if (!n) return { n: 0, wr: NaN, mW: NaN, mL: NaN, early: NaN, netPT: NaN, G: NaN, payoff: NaN, s02: NaN };
  const W = [], Lq = []; let g = 0, net = 0, e = 0;
  for (const r of rows) { (r.pnl > 0 ? W : Lq).push(r.pnl); g += Math.log(1 + r.pnl / 100); net += r.pnl; if (r.early) e++; }
  const aW = W.length ? W.reduce((x, y) => x + y, 0) / W.length : 0, aL = Lq.length ? Lq.reduce((x, y) => x + y, 0) / Lq.length : 0;
  return { n, wr: 100 * W.length / n, mW: median(W), mL: median(Lq), early: 100 * e / n, netPT: net / n, G: 100 * g / n, payoff: aL ? aW / -aL : NaN, s02: 100 * W.filter((x) => x <= 2).length / n };
}
export function quantile(sorted, q) { if (!sorted.length) return NaN; const h = (sorted.length - 1) * q, lo = Math.floor(h); return sorted[lo] + (h - lo) * ((sorted[Math.min(lo + 1, sorted.length - 1)]) - sorted[lo]); }
export function cutsOf(items, key) {
  const v = items.filter((x) => x.row.close < P2_FROM && Number.isFinite(x.f[key])).map((x) => x.f[key]).sort((a, b) => a - b);
  return [0.2, 0.4, 0.6, 0.8].map((q) => quantile(v, q));
}
export const qOf = (x, cuts) => (!Number.isFinite(x) ? null : 1 + cuts.filter((c) => x > c).length);
// pairs: [{ val: bool, row (used for the real split), row0 (used for the random band), per }]
function dOf(pairs, rowKey) {
  const T = pairs.filter((x) => x.val).map((x) => x[rowKey]), Fz = pairs.filter((x) => !x.val).map((x) => x[rowKey]);
  const a = side(T), b = side(Fz); return { dNet: a.netPT - b.netPT, dEarly: a.early - b.early, nT: a.n, nF: b.n };
}
export function band(pairs, fIdx) {
  const p1 = pairs.filter((x) => x.per === 'P1'), share = p1.length ? p1.filter((x) => x.val).length / p1.length : 0, dn = [], de = [];
  for (let s = 1; s <= SEEDS; s++) {
    const r = rng(190000 + 1000 * s + fIdx), coin = p1.map((x) => ({ val: r() < share, row0: x.row0 }));
    const d = dOf(coin, 'row0'); dn.push(d.dNet); de.push(d.dEarly);
  }
  const sn = [...dn].sort((a, b) => a - b), se = [...de].sort((a, b) => a - b);
  return { share, net: [quantile(sn, 0.05), quantile(sn, 0.95)], early: [quantile(se, 0.05), quantile(se, 0.95)] };
}
const sgn = (x) => (x > 0 ? 1 : x < 0 ? -1 : 0);
// A3, verbatim
export function a3(d1, d2, bd) {
  const r1 = sgn(d1.dNet) !== 0 && sgn(d1.dNet) === sgn(d2.dNet) && sgn(d1.dEarly) !== 0 && sgn(d1.dEarly) === sgn(d2.dEarly);
  const out = (x, [lo, hi]) => Number.isFinite(x) && (x < lo || x > hi);
  const r2 = out(d1.dNet, bd.net) && out(d1.dEarly, bd.early);
  const r3 = Math.min(d1.nT, d1.nF, d2.nT, d2.nF) >= MIN_SIDE;
  const counts = r1 && r2 && r3, why = [];
  if (!r1) why.push('1 sign flips (net or early)'); if (!r2) why.push('2 inside random band'); if (!r3) why.push(`3 a side < ${MIN_SIDE}`);
  return { r1, r2, r3, counts, dir: counts ? sgn(d1.dNet) : 0, why: why.join('; ') || 'all hold' };
}
// one feature on one item list: pairs, A2 tables, A3 verdict
export function judge(pairs, fIdx) {
  const P1 = pairs.filter((x) => x.per === 'P1'), P2 = pairs.filter((x) => x.per === 'P2');
  const d1 = dOf(P1, 'row'), d2 = dOf(P2, 'row'), dA = dOf(pairs, 'row'), bd = band(pairs, fIdx);
  const tab = {};
  for (const [k, a] of [['P1', P1], ['P2', P2], ['ALL', pairs]]) tab[k] = { T: side(a.filter((x) => x.val).map((x) => x.row)), F: side(a.filter((x) => !x.val).map((x) => x.row)) };
  return { d1, d2, dA, bd, tab, v: a3(d1, d2, bd) };
}

// ---- feature catalogue -----------------------------------------------------------------------------------------------------------------
const RSI_IDS = []; for (const Lx of [9, 14, 21]) for (const T of [45, 50, 55]) RSI_IDS.push(`M-RSI${Lx}-${T}`);
export const FEATS = [
  ...['P-TREND', 'P-RANGE', 'P-CONF', 'P-HTF', 'P-IDX', 'P-AVWAP', 'P-DISP'].map((id) => ({ id, fam: 'pillar' })),
  ...['PT-MOM', 'PT-MA', 'PT-MAJ', 'PT-BRK', 'PT-PART', 'PT-ICHI'].map((id) => ({ id, fam: 'point' })),
  ...RSI_IDS.map((id) => ({ id, fam: 'momentum' })), ...['M-MACD', 'M-MACD8', 'M-STOCH'].map((id) => ({ id, fam: 'momentum' })), { id: 'D-RvM', fam: 'momentum' },
  ...['V-S12', 'V-S15', 'V-S20', 'V-CL', 'V-PART', 'V-DRY', 'V-OBV', 'V-CMF', 'V-MFI', 'V-UPV'].map((id) => ({ id, fam: 'volume' })),
  ...['C-VR', 'C-RSI', 'C-MFI', 'C-CMF', 'C-UPV'].map((id) => ({ id, fam: 'continuous' })),
];
export const ZONE_ONLY = new Set(['P-CONF', 'P-DISP']);
// pairs of a feature on a population (items = S, or U / a U source); Sp = S' (P-TREND on S only); cuts for continuous
export function pairsOf(fid, items, { Sp = null, cuts = null } = {}) {
  const mk = (x, val, row = x.row) => ({ val, row, row0: x.row0, per: perOf(x.row0) });
  if (fid === 'P-TREND' && Sp) return [...items.map((x) => mk(x, true)), ...Sp.map((x) => mk(x, false))];
  if (fid === 'P-CONF') return items.filter((x) => x.f['P-CONF'] !== null && x.f['P-CONF'] !== undefined).map((x) => (x.f['P-CONF'] ? { val: true, row: x.rowConf, row0: x.row0, per: perOf(x.rowConf) } : mk(x, false)));
  if (fid === 'D-RvM') return items.filter((x) => x.f['M-RSI14-50'] !== x.f['M-MACD']).map((x) => mk(x, x.f['M-RSI14-50']));
  if (fid.startsWith('C-')) return items.map((x) => ({ x, q: qOf(x.f[fid], cuts[fid]) })).filter((z) => z.q === 1 || z.q === 5).map((z) => mk(z.x, z.q === 5));
  return items.map((x) => mk(x, !!x.f[fid]));
}

// ---- formatting ------------------------------------------------------------------------------------------------------------------------
const fi = (x) => Math.round(x).toLocaleString('en-US');
const f2 = (x, d = 2) => (Number.isFinite(x) ? (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(d) : '—');
const f1 = (x) => (Number.isFinite(x) ? x.toFixed(1) : '—');
const sideCells = (s) => `${fi(s.n)} | ${f1(s.wr)}% | ${f2(s.mW)}% | ${f2(s.mL)}% | ${f2(s.payoff)} | ${f1(s.s02)}% | ${f1(s.early)}% | ${f2(s.netPT)}% | ${f2(s.G, 3)}`;
const SIDE_HEAD = '| Feature | Side | Period | Trades | WR | Med win | Med loss | Payoff | 0–2% wins | Early stop | Net/trade | G×100 |';
const verdictLabel = (v) => (v.counts ? (v.dir > 0 ? '**counts (+)**' : '**counts (−)**') : 'does not count');
const VHEAD = ['| Feature | n T / F (P1) | n T / F (P2) | dNet P1 | dNet P2 | dEarly P1 | dEarly P2 | Band dNet (P1) | Band dEarly (P1) | Verdict | Reason |', '|---|---|---|---|---|---|---|---|---|---|---|'];
const vrow = (id, J, extra = '') => `| ${id} | ${fi(J.d1.nT)} / ${fi(J.d1.nF)} | ${fi(J.d2.nT)} / ${fi(J.d2.nF)} | ${f2(J.d1.dNet)} | ${f2(J.d2.dNet)} | ${f2(J.d1.dEarly)} | ${f2(J.d2.dEarly)} | [${f2(J.bd.net[0])}, ${f2(J.bd.net[1])}] | [${f2(J.bd.early[0])}, ${f2(J.bd.early[1])}] | ${verdictLabel(J.v)}${extra} | ${J.v.why} |`;
function detail(o, id, J) { for (const p of ['P1', 'P2', 'ALL']) for (const sd of ['T', 'F']) o(`| ${id} | ${sd === 'T' ? 'true' : 'false'} | ${p} | ${sideCells(J.tab[p][sd])} |`); }

// ---- Phase A core (shared by the real and the synthetic run) --------------------------------------------------------------------------
export function phaseA(P, o, { label = '', detailTables = true } = {}) {
  const J = { S: {}, U: { pooled: {}, BO: {}, PB: {}, TR: {} }, cuts: {} };
  const contKeys = FEATS.filter((f) => f.fam === 'continuous').map((f) => f.id);
  J.cuts.S = Object.fromEntries(contKeys.map((k) => [k, cutsOf(P.S, k)]));
  J.cuts.U = Object.fromEntries(contKeys.map((k) => [k, cutsOf(P.U, k)]));
  // --- S ---
  o(`## ${label}A1–A3 on the PB setup population S (S′ only for P-TREND)`, '', 'Quintile cut points (record setups whose trade closed before 2020): ' + contKeys.map((k) => `${k} ${J.cuts.S[k].map((c) => c.toFixed(3)).join(' / ')}`).join('; ') + '.', '', ...VHEAD);
  FEATS.forEach((F, k) => { J.S[F.id] = judge(pairsOf(F.id, P.S, { Sp: P.Sp, cuts: J.cuts.S }), k); o(vrow(F.id, J.S[F.id])); });
  o('', `Killzone point: earned on ${f1(100 * P.S.filter((x) => x.f.kz).length / P.S.length)}% of S (constant on EGX daily, not tested).`, '');
  // P-CONF decomposition (information, added with the code before the first run was read: the FALSE side is known only after the
  // touch, so the A3 split carries hindsight; the decision-relevant comparison is "wait for confirmation" vs "enter every touch")
  {
    const yes = P.S.filter((x) => x.f['P-CONF'] === true), no = P.S.filter((x) => x.f['P-CONF'] === false), known = [...yes, ...no];
    o(`### ${label}S: P-CONF decomposition (information)`, '', '| Group | Period | Trades | WR | Med win | Med loss | Payoff | 0–2% wins | Early stop | Net/trade | G×100 |', '|---|---|---|---|---|---|---|---|---|---|---|');
    J.S.conf = {};
    for (const [nm, rows] of [['confirmed, entered at the confirming bar', yes.map((x) => x.rowConf)], ['confirmed, entered at the touch', yes.map((x) => x.row)], ['not confirmed, entered at the touch', no.map((x) => x.row)], ['every touch (S with a known outcome), entered at the touch', known.map((x) => x.row)]])
      for (const p of ['P1', 'P2', 'ALL']) { const s = side(rows.filter((r) => p === 'ALL' || perOf(r) === p)); (J.S.conf[nm] ||= {})[p] = s; o(`| ${nm} | ${p} | ${sideCells(s)} |`); }
    o('');
  }
  if (detailTables) { o(`### ${label}S: per-feature A2 tables (true vs false, per period)`, '', SIDE_HEAD, '|---|---|---|---|---|---|---|---|---|---|---|---|'); for (const F of FEATS) detail(o, F.id, J.S[F.id]); o(''); }
  // quintiles
  o(`### ${label}S: continuous features by quintile (cuts above)`, '', '| Feature | Quintile | Period | Trades | WR | Med win | Med loss | Payoff | 0–2% wins | Early stop | Net/trade | G×100 |', '|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const k of contKeys) for (let q = 1; q <= 5; q++) for (const p of ['P1', 'P2', 'ALL']) {
    const rows = P.S.filter((x) => qOf(x.f[k], J.cuts.S[k]) === q && (p === 'ALL' || perOf(x.row) === p)).map((x) => x.row);
    o(`| ${k} | Q${q} | ${p} | ${sideCells(side(rows))} |`);
  }
  o('');
  // RSI x MACD 4-way
  const four = (items, p) => { const a = items.filter((x) => p === 'ALL' || perOf(x.row) === p); return [['both', true, true], ['RSI only', true, false], ['MACD only', false, true], ['neither', false, false]].map(([nm, r, m]) => [nm, side(a.filter((x) => x.f['M-RSI14-50'] === r && x.f['M-MACD'] === m).map((x) => x.row))]); };
  o(`### ${label}S: RSI(14) > 50 × MACD(12,26,9) > signal, 4-way`, '', '| Cell | Period | Trades | WR | Med win | Med loss | Payoff | 0–2% wins | Early stop | Net/trade | G×100 |', '|---|---|---|---|---|---|---|---|---|---|---|');
  J.S.four = {};
  for (const p of ['P1', 'P2', 'ALL']) { J.S.four[p] = {}; for (const [nm, s] of four(P.S, p)) { J.S.four[p][nm] = s; o(`| ${nm} | ${p} | ${sideCells(s)} |`); } }
  const dis = (p) => { const a = P.S.filter((x) => p === 'ALL' || perOf(x.row) === p); return 100 * a.filter((x) => x.f['M-RSI14-50'] !== x.f['M-MACD']).length / a.length; };
  J.S.disagree = { P1: dis('P1'), P2: dis('P2'), ALL: dis('ALL') };
  o('', `RSI and MACD disagree on ${f1(J.S.disagree.P1)}% of S setups in 2008–2019, ${f1(J.S.disagree.P2)}% in 2020–2026, ${f1(J.S.disagree.ALL)}% overall. When they disagree, D-RvM (RSI-only minus MACD-only) is ${verdictLabel(J.S['D-RvM'].v)} (${J.S['D-RvM'].v.why}); whole-record dNet ${f2(J.S['D-RvM'].dA.dNet)} pts, dEarly ${f2(J.S['D-RvM'].dA.dEarly)} pts.`, '');
  // score buckets on S (information)
  const buckets = (items, title) => {
    o(title, '', '| Score6 | Period | Trades | WR | Med win | Med loss | Payoff | 0–2% wins | Early stop | Net/trade | G×100 |', '|---|---|---|---|---|---|---|---|---|---|---|');
    const out = {};
    for (let s = 0; s <= 6; s++) for (const p of ['P1', 'P2', 'ALL']) { const m = side(items.filter((x) => x.f.score6 === s && (p === 'ALL' || perOf(x.row) === p)).map((x) => x.row)); (out[s] ||= {})[p] = m; if (m.n) o(`| ${s} | ${p} | ${sideCells(m)} |`); }
    o(''); return out;
  };
  J.S.score = buckets(P.S, `### ${label}S: outcome by today's score (points earned of 6; killzone constant; information)`);
  // --- U (amendment 1) ---
  const srcs = ['BO', 'PB', 'TR'];
  o(`## ${label}Amendment 1: the same features on U (every ONE signal bar, BO / PB / TR, simulated independently)`, '', `U: ${srcs.map((s) => `${s} ${fi(P.U.filter((x) => x.src === s).length)}`).join(', ')} record signal bars (total ${fi(P.U.length)}). Cuts (pooled U, closed before 2020): ` + contKeys.map((k) => `${k} ${J.cuts.U[k].map((c) => c.toFixed(3)).join(' / ')}`).join('; ') + '.', '');
  const uFeats = FEATS.filter((F) => !ZONE_ONLY.has(F.id));
  for (const grp of ['pooled', ...srcs]) {
    const items = grp === 'pooled' ? P.U : P.U.filter((x) => x.src === grp);
    o(`### ${label}U ${grp}`, '', ...VHEAD);
    uFeats.forEach((F, k) => { J.U[grp][F.id] = judge(pairsOf(F.id, items, { cuts: J.cuts.U }), 500 + 100 * (grp === 'pooled' ? 0 : srcs.indexOf(grp) + 1) + k); });
    for (const F of uFeats) o(vrow(F.id, J.U[grp][F.id]));
    o('');
  }
  // source-specific labels need the per-source results: recompute after all groups
  o(`### ${label}U pooled: source-specific check (counts pooled, whole-record dNet sign per source)`, '', '| Feature | Pooled verdict | dNet whole: pooled | BO | PB | TR | Label |', '|---|---|---|---|---|---|---|');
  J.U.shortlist = [];
  for (const F of uFeats) {
    const pj = J.U.pooled[F.id], flips = srcs.filter((s) => sgn(J.U[s][F.id].dA.dNet) !== sgn(pj.dA.dNet));
    pj.flips = flips; pj.label = !pj.v.counts ? 'does not count' : flips.length ? `source-specific (flips in ${flips.join(', ')})` : 'unified-gate candidate';
    if (pj.v.counts && !flips.length) J.U.shortlist.push({ id: F.id, dir: pj.v.dir });
    if (pj.v.counts) o(`| ${F.id} | ${verdictLabel(pj.v)} | ${f2(pj.dA.dNet)} | ${f2(J.U.BO[F.id].dA.dNet)} | ${f2(J.U.PB[F.id].dA.dNet)} | ${f2(J.U.TR[F.id].dA.dNet)} | ${pj.label} |`);
  }
  if (!uFeats.some((F) => J.U.pooled[F.id].v.counts)) o('| (none counts pooled) | | | | | | |');
  o('');
  if (detailTables) {
    for (const grp of ['pooled', ...srcs]) { o(`### ${label}U ${grp}: per-feature A2 tables`, '', SIDE_HEAD, '|---|---|---|---|---|---|---|---|---|---|---|---|'); for (const F of uFeats) detail(o, F.id, J.U[grp][F.id]); o(''); }
  }
  J.U.score = {};
  for (const s of srcs) J.U.score[s] = buckets(P.U.filter((x) => x.src === s), `### ${label}U ${s}: outcome by today's score (points earned of 6; information)`);
  J.U.fourDis = {};
  for (const s of ['pooled', ...srcs]) { const a = s === 'pooled' ? P.U : P.U.filter((x) => x.src === s); J.U.fourDis[s] = 100 * a.filter((x) => x.f['M-RSI14-50'] !== x.f['M-MACD']).length / a.length; }
  o(`RSI / MACD disagreement on U: ${Object.entries(J.U.fourDis).map(([k, v]) => `${k} ${f1(v)}%`).join(', ')}.`, '');
  return J;
}

// ---- A4 shortlist (verbatim) ----------------------------------------------------------------------------------------------------------
export function shortlist(JS, JU) {
  const counted = (fam) => FEATS.filter((F) => F.fam === fam && JS[F.id].v.counts);
  const vol = counted('volume').sort((a, b) => JS[b.id].d1.dNet - JS[a.id].d1.dNet).slice(0, 3).map((F) => ({ id: F.id, dir: JS[F.id].v.dir }));
  const momSettings = FEATS.filter((F) => (F.id.startsWith('M-RSI') || F.id === 'M-MACD8') && JS[F.id].v.counts).map((F) => ({ id: F.id, dir: JS[F.id].v.dir }));
  const pp = FEATS.filter((F) => (F.fam === 'pillar' || F.fam === 'point') && JS[F.id].v.counts).map((F) => ({ id: F.id, dir: JS[F.id].v.dir }));
  const any = FEATS.some((F) => JS[F.id].v.counts);
  return { vol, mom: ['RSI only', 'MACD only', 'Stoch only'], momSettings, pp, nothing: !any, U: JU.shortlist };
}
function printShortlist(o, A, label = '') {
  const d = (x) => `${x.id} (${x.dir > 0 ? '+ keep' : '− drop/invert'})`;
  o(`## ${label}A4: Phase B shortlist (rule applied literally)`, '');
  if (A.nothing) o('- **Nothing counts on S.** Phase B is reduced to the leave-one-out and momentum-member variants (protocol A4).');
  o(`- Volume (≤ 3 counting V-* codes, by 2008–2019 dNet): ${A.vol.length ? A.vol.map(d).join(', ') : 'none'}.`,
    `- Momentum: ${A.mom.join(', ')} (always); RSI / MACD settings that count: ${A.momSettings.length ? A.momSettings.map(d).join(', ') : 'none'}.`,
    `- Pillars / points that count: ${A.pp.length ? A.pp.map(d).join(', ') : 'none'}.`,
    `- Amendment 1, U family (counts pooled on U and not source-specific): ${A.U.length ? A.U.map(d).join(', ') : 'none'}.`, '');
}

// ---- steps ------------------------------------------------------------------------------------------------------------------------------
function baseline(L, o) {
  const one6 = [...run6(L.U, L.X, ONE_M, 'r6'), ...run6(L.E, L.XE, ONE_M, 'r6', true)], mine = runAll18(L.stocks, null), dif = parity(one6, mine);
  o('## A0.1 Baseline: ONE trade for trade', '', `- simAt-family engine (r18 exit18, no knob) ${fi(mine.length)} trades vs round-6 run6(ONE_M, 'r6') ${fi(one6.length)} trades, all years: **${dif} differ**.`);
  if (dif) throw new Error('ONE parity failed');
  const rec = mine.filter(inRec), m = full(rec), split = (rows) => ['BO', 'PB', 'TR'].map((s) => `${s} ${fi(rows.filter((r) => r.src === s).length)}`).join(' · ');
  o(`- Source split, all years: ${split(mine)}; record 2008–2026: ${split(rec)}.`,
    `- Published (round 18 parity, data to 2026-12-16): 4,764 trades all years, record 4,268, WR 61.88%, net +21,479%, total loss −22,873%, aL −14.058%, mL −13.73%, mW +11.20%, entry streak 16 / 17.9 shuffled mean, shuffle-mean sized 13.18% / −35.72%.`,
    `- Here: record ${fi(m.n)} trades, WR ${m.wr.toFixed(2)}%, median win ${f2(m.mW)}%, median loss ${f2(m.mL)}%, payoff ${f2(m.payoff)}, 0–2% wins ${m.share02.toFixed(1)}%, net ${f2(m.net, 0)}%, net w/o top 5% ${f2(m.top5, 0)}%, total loss ${f2(m.loss, 0)}%, aL ${f2(m.aL, 3)}%, net/trade ${f2(m.netPT, 3)}%, G×100 ${f2(m.G, 4)}, entry streak ${m.streakE} / ${m.ss.e.toFixed(1)} shuffled mean, sized 10-slot 1% risk (shuffle mean) ${m.shf.cagr.toFixed(2)}% CAGR / ${m.shf.dd.toFixed(2)}% DD.`, '');
  return { mine, rec, m, dif };
}
function populations(L, P, base, o) {
  const pbKey = new Set(base.rec.filter((r) => r.src === 'PB').map((r) => `${r.sym}|${r.openIdx}`)), sKey = new Map(P.S.map((x) => [`${x.sym}|${x.i}`, x]));
  let inS = 0, pnlDiff = 0; for (const k of pbKey) { const x = sKey.get(k); if (x) { inS++; x.onePb = true; const r = base.rec.find((q) => `${q.sym}|${q.openIdx}` === k); if (Math.abs(r.pnl - x.row.pnl) > 1e-9 || r.close !== x.row.close) pnlDiff++; } }
  const uKey = new Map(P.U.map((x) => [`${x.sym}|${x.i}`, x])); let uIn = 0, uDiff = 0, uSrc = 0;
  for (const r of base.rec) { const x = uKey.get(`${r.sym}|${r.openIdx}`); if (x) { uIn++; if (Math.abs(r.pnl - x.row.pnl) > 1e-9 || r.close !== x.row.close) uDiff++; if (x.src !== r.src) uSrc++; } }
  const per = (a) => `${fi(a.filter((x) => perOf(x.row) === 'P1').length)} (2008–19) + ${fi(a.filter((x) => perOf(x.row) === 'P2').length)} (2020–26)`;
  o('## A0.2–A0.3 Populations (record = signal 2008–2026; every setup simulated independently with ONE’s exit)', '',
    `- |S| = ${fi(P.S.length)} = ${per(P.S)}; of these ${fi(P.S.filter((x) => x.f['P-RANGE']).length)} are outside a range (today's pillar holds) and ${fi(P.S.filter((x) => x.longSetup).length)} pass today's full PB gate (score ≥ 5, not in range).`,
    `- |S′| (trend not up) = ${fi(P.Sp.length)} = ${per(P.Sp)}.`,
    `- ONE PB trades in the record: ${fi(pbKey.size)}; found in S: ${fi(inS)} (${fi(pbKey.size - inS)} missing); their S simulation differs from the ONE trade in ${pnlDiff} cases. So ${fi(inS)} of ${fi(P.S.length)} S setups (${f1(100 * inS / P.S.length)}%) became ONE PB trades.`,
    `- |U| = ${fi(P.U.length)} = ${per(P.U)} (BO ${fi(P.U.filter((x) => x.src === 'BO').length)}, PB ${fi(P.U.filter((x) => x.src === 'PB').length)}, TR ${fi(P.U.filter((x) => x.src === 'TR').length)}); ONE record trades found in U: ${fi(uIn)} of ${fi(base.rec.length)}, pnl/close differ in ${uDiff}, source differs in ${uSrc}.`,
    `- Engine-consistency checks: my RSI(14) ≠ engine series.rsi on ${P.chk.rsi} bars; V-PART ≠ (V-S15 or V-CL) on ${P.chk.vpart} volume-ready items; PT-MOM ≠ (2 of RSI14>50, MACD, Stoch) on ${P.chk.mom} items (of ${fi(P.chk.items)}).`, '');
  o('### Population baselines (A2 columns)', '', '| Population | Period | Trades | WR | Med win | Med loss | Payoff | 0–2% wins | Early stop | Net/trade | G×100 |', '|---|---|---|---|---|---|---|---|---|---|---|');
  const pops = [['S', P.S], ["S′", P.Sp], ['S ∩ ONE PB', P.S.filter((x) => x.onePb)], ['S, today\'s gate', P.S.filter((x) => x.longSetup)], ['U pooled', P.U], ...['BO', 'PB', 'TR'].map((s) => [`U ${s}`, P.U.filter((x) => x.src === s)])];
  const J = {};
  for (const [nm, a] of pops) for (const p of ['P1', 'P2', 'ALL']) { const s = side(a.filter((x) => p === 'ALL' || perOf(x.row) === p).map((x) => x.row)); (J[nm] ||= {})[p] = s; o(`| ${nm} | ${p} | ${sideCells(s)} |`); }
  o('');
  if (pbKey.size - inS || pnlDiff || uDiff || uSrc || P.chk.rsi || P.chk.vpart || P.chk.mom) { throw new Error('population consistency failed ' + JSON.stringify({ miss: pbKey.size - inS, pnlDiff, uIn, uDiff, uSrc, chk: P.chk })); }
  return { nS: P.S.length, nSp: P.Sp.length, nU: P.U.length, onePb: pbKey.size, inS, pnlDiff, uIn, uDiff, base: J };
}
function stepPhaseA(L, o) {
  const base = baseline(L, o), P = buildPopulations(L.stocks, null), pop = populations(L, P, base, o);
  const J = phaseA(P, o), A = shortlist(J.S, J.U);
  printShortlist(o, A);
  const nCount = (o2) => Object.values(o2).filter((x) => x?.v?.counts).length;
  o(`Counting summary: S ${nCount(J.S)} of ${FEATS.length} features count; U pooled ${nCount(J.U.pooled)}, BO ${nCount(J.U.BO)}, PB ${nCount(J.U.PB)}, TR ${nCount(J.U.TR)} of ${FEATS.length - ZONE_ONLY.size}.`, '');
  return { baseline: { n: base.m.n, wr: base.m.wr, dif: base.dif }, pop, J: slimJ(J), A };
}
const slimJ = (J) => JSON.parse(JSON.stringify(J, (k, v) => (k === 'tab' ? undefined : v)));
// shuffled bars for every stock (EGX100 seeds 9500 + k, extras 9700 + k); market series stay real
function stepSynthetic(L, o) {
  const shuf = (S, s0) => ({ ...S, bars: Object.fromEntries(S.symbols.map((s, k) => [s, shuffleBars(S.bars[s], s0 + k)])) });
  const SU = shuf(L.U, 9500), SE = shuf(L.E, 9700), XU = ctx6(SU, L.Mk), XE = ctx6(SE, L.Mk), stocks = [];
  for (const [S, X, liq] of [[SU, XU, false], [SE, XE, true]]) for (const s of S.symbols)
    stocks.push({ sym: s, p: X.prep[s], ict: X.ict[s], d: X.D[s], tr: X.T[s], bars: S.bars[s], mintick: S.meta[s]?.mintick ?? 0.01, liq, valid: (r) => !spansJump(X.jumps, r) && (!liq || liquidAt(S.bars[s], r.openIdx)) });
  for (const st of stocks) st.indexBars = L.U.indexBars;
  const P = buildPopulations(stocks, null);
  o('## Synthetic random-walk sanity (every stock shuffled; market series real)', '', `|S| ${fi(P.S.length)}, |S′| ${fi(P.Sp.length)}, |U| ${fi(P.U.length)}.`, '');
  const J = phaseA(P, o, { label: 'SYNTHETIC ', detailTables: false });
  const cS = FEATS.filter((F) => J.S[F.id].v.counts).map((F) => F.id), cU = FEATS.filter((F) => !ZONE_ONLY.has(F.id) && J.U.pooled[F.id].v.counts).map((F) => F.id);
  o(`**Synthetic verdict:** features that count on shuffled prices: S ${cS.length ? cS.join(', ') : 'none'}; U pooled ${cU.length ? cU.join(', ') : 'none'}. Rule: none should.`, '');
  return { nS: P.S.length, nU: P.U.length, countsS: cS, countsU: cU, J: slimJ(J) };
}
// EXAM entry point (coordinator only; never run by the researcher): Phase A features on the EXAM stocks.
function stepExam(L, o, args) {
  if (!args['confirm-exam']) throw new Error('EXAM is run once by the coordinator: add --confirm-exam');
  throw new Error('round 19 Phase A has no EXAM run (descriptive phase); Phase B adds it');
}

function main() {
  const args = parseArgs(), t0 = Date.now(), Lo = [], o = (...s) => Lo.push(...(s.length ? s : ['']));
  const step = args.step || 'phasea', L = load18(args);
  // index bars for the per-bar state: EGX100's (the extras share them)
  for (const st of L.stocks) st.indexBars = L.U.indexBars;
  const lastIx = L.U.indexBars.EGX30.at(-1).date;
  o(`<!-- r19-entry-points.mjs --step ${step}${L.cut ? ' --cut ' + L.cut : ''} | ${L.U.symbols.length} EGX100 + ${L.E.symbols.length} OPEN extra stocks | last EGX30 bar ${lastIx} -->`, '');
  const J = args.exam ? stepExam(L, o, args) : step === 'phasea' ? stepPhaseA(L, o) : step === 'synthetic' ? stepSynthetic(L, o) : (() => { throw new Error('unknown --step'); })();
  o(`<!-- run time ${((Date.now() - t0) / 1000).toFixed(0)} s -->`);
  const text = Lo.join('\n');
  if (args.out) fs.writeFileSync(args.out, text + '\n');
  if (args.json) fs.writeFileSync(args.json, JSON.stringify(J, null, 1));
  process.stdout.write(text.length > 20000 ? text.slice(0, 20000) + '\n…(truncated on stdout; full text in --out)\n' : text + '\n');
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) main();
