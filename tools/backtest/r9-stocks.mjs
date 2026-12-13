// Round 9 "why good EGX stocks trade badly: per-stock loss autopsy and tested mitigations"
// (protocol docs/backtests/2026-12-13-r9-stock-failures-protocol.md, commit 9ad2343). Research only: Pine, ThndrX and the shipped
// model are not touched. EXAM stocks (research-split.mjs splitExtra().exam) are never loaded.
//
//   node tools/backtest/r9-stocks.mjs --data <egx-div> --extra <egx-div-extra> --step sample  [--json f.json]   # the seeded draw
//   node tools/backtest/r9-stocks.mjs --data <egx-div> --extra <egx-div-extra> --step parity  [--out f.md]
//   node tools/backtest/r9-stocks.mjs --data <egx-div> --extra <egx-div-extra> --step phase-a [--out f.md] [--json f.json]
//   node tools/backtest/r9-stocks.mjs --data <egx-div> --extra <egx-div-extra> --step wf      [--out f.md] [--json f.json]
//   node tools/backtest/r9-stocks.mjs --data <egx-div> --extra <egx-div-extra> --step synthetic [--out f.md]
//   node tools/backtest/r9-stocks.mjs ... --exam --confirm-exam --model <id>   # coordinator only; never run by the researcher
//
// ---- Operational definitions, written and committed before any round-9 result was read ------------------------------------------
// Universe. The walk-forward record runs on the round 6-8 universe so the published baselines reproduce: EGX100 (loadEgx100, not
//   liquidity-filtered) + the 96 OPEN extras (point-in-time liquid entries, liquidAt); breadth and EGX30 from EGX100 / _EGX30.csv.
//   Trades spanning an unadjusted restructuring, or still open at the data end, are dropped (as r6-r8). Record = trades whose
//   signal date is 2008-01-01 .. 2026-12-31.
//   Groups (protocol "Universe and samples"): EGX30 = every EGX30_LIST stock with data (31); EGX70 sample = 25 stocks of EGX70_LIST
//   drawn by drawSample() with the seed string 'egx-r9-2026-12-13' (FNV-1a 32-bit -> one-validate rng; partial Fisher-Yates over the
//   alphabetically sorted list); named = EFIH, EMFD, BTFH, MASR, ABUK, TMGH.
// Fills (round 7/8, unchanged): signal at a close, entry at the next open; slippage 0.1% EGX30 / 0.2% others per side; 0.30%
//   commission; the +3 ATR target / arm counts only when the high clears it by max(tick, 0.1%); stops, SMA20 trail, CHoCH and the
//   120-bar cap fill at the signal close; F-04L's breadth (< 35%) exit fills at the next open.
// Bases. ONE = One Position (1/3 at +3 ATR; rest on the first close < SMA20 from bar entry+4 after the target; stop on a close <=
//   entry - 3 ATR; 120-bar cap): exitOne() mirrors r6 simR6(ONE_M, 'r6') and must equal it trade for trade on the real data.
//   F-04L = r7 exitR7 with DEF knobs: must equal r7 runBook(DEF) trade for trade. The run stops on any difference.
// Rhythm features (causal: bar i uses bars <= i only; i = the signal bar):
//   atrPct(i)   = ATR(14, SMA of TR, the repo's ATR) / close, in %.
//   pull20(k)   = deepest drop inside the 20-bar window ending at k: max over j in k-19..k of (max(H[k-19..j]) - L[j]), in ATR(k).
//   medPull(i)  = median of pull20(k) over k = i, i-5, ..., i-495 (k >= 40) restricted to rising-trend windows (SMA50[k] >
//                 SMA50[k-20]); NaN if fewer than 20 such windows. "Typical pullback depth in a trend", in ATR.
//   events      = every candidate signal bar k (ONE's BO > PB > TR priority and entry-bar filters, k >= 260, next open > 0) with its
//                 outcome from the signal close C[k] and ATR(k): win if a later high >= C[k] + 3 ATR before a close <= C[k] - 3 ATR
//                 (the close test first on a bar), loss on the reverse; unresolved after 250 bars = not counted. An event counts
//                 from its resolution bar.
//   ftBO(i)     = wins / resolved over BO events resolved at bars <= i (Phase A); >= 5 resolved, else NaN. "Breakout follow-
//                 through rate". ftAsOf(src, Y) = the same over the source's events resolved on dates < Y-01-01 (prior years only).
//   vr(i)       = variance ratio over the trailing 120 bars: var(overlapping 5-bar log returns) / (5 x var(1-bar log returns)).
//                 > 1 trend-persistent, < 1 mean-reverting.
//   gap(i)      = share of the trailing 250 bars k with |O[k] - C[k-1]| > 0.5 x ATR(k-1), in %.
//   adv(i)      = mean close x volume over bars i-19..i, EGP millions.
//   beta(i)     = OLS beta of the stock's daily log returns on EGX30's (matched by date) over the trailing 250 bars.
// Loss autopsy (Phase A, every losing trade, pnl <= 0). Flags (a trade can carry several):
//   F1 failed immediately: no close in entry bar .. exit bar above entry + 1 ATR (entry = the fill price, ATR = signal bar's).
//   F2 ran then reversed: some high in entry bar .. exit bar >= entry + 1.5 ATR.
//   F3 gap-through stop: a stop exit (reason ending "Stop") whose exit-bar close is below the stop level by > 0.5 ATR. (Stops fill
//      at the close here, so the protocol's "exit open" is read as the exit fill close.)
//   F4 market-wide drop: EGX30 close on the exit date <= 0.95 x its close on the signal date, or EGX100 breadth < 35% on the exit date.
//   F5 stopped then recovered: some close in the 20 bars after the exit bar > entry.
//   F6 slow bleed: held > 40 bars and no high >= entry + 1.5 ATR.
//   Primary category (for the % mixes; fixed precedence): F4 > F3 > F2 > F5 > F6 > F1 > "other".
// Phase B (cap 40; exact grid fixed here). Variant id '<base>:<fam>-<value>', base O (ONE) or F (F-04L). Knobs:
//   S1 stop = k x medPull(i) ATR, clipped to [2, 5] ATR (3 ATR when medPull is NaN). k in {1.0, 1.25, 1.5}.
//   S2 per stock and entry source (BO / PB / TR): take a signal only if ftAsOf(source, signal year) >= X (sources with < 5 resolved
//      events are allowed). X in {45, 50, 55}%.
//   S3 skip every signal of a stock whose ftAsOf(BO, Y) is below the year's cross-sectional cut (percentile q of ftAsOf(BO, Y) over
//      every stock of the universe with >= 5 resolved BO events; linear-interpolated quantile). q = 33.3 (the tercile; selectable),
//      neighbours 25 and 40 (robustness only, never selectable). Stocks with < 5 events are never skipped.
//   S4 if gap(i) >= the year's cut (67th percentile of gap at each stock's last bar before Y-01-01, stocks with >= 250 bars), the
//      stop is s ATR, s in {3.5, 4.0}. Position size is risk-equalised in the sized sim (1% risk at the initial stop).
//   S5 after a pre-target stop exit at bar j, if a close in j+1 .. j+N is above the stopped trade's entry (and the stock is free),
//      re-enter once at the next open (source RE, the original trade's source for S2), same base exits and stop rule. A regular
//      signal on the same bar takes priority; any new trade closes the window; a re-entry never opens another window. N in {10, 20}.
//   S6 per training window: the best qualifying variants of the two best families (by training score) combined; S1 + S4 together
//      use the wider of the two stops.
//   A filtered signal is not a signal (the stock stays free). Per base: 12 selectable slots (S1 x3, S2 x3, S3-33, S4 x2, S5 x2,
//   S6) + 2 robustness-only neighbours (S3-25, S3-40) = 14; both bases = 28 <= 40.
//   Neighbours: S1 1.0<->1.25<->1.5; S2 45<->50<->55; S3-33 {25, 40}; S4 3.5<->4.0; S5 10<->20; S6: its two components.
// Walk-forward (per base separately; test years 2008..2026). Training rows = trades CLOSED before Y-01-01 (full history from 2001;
//   features are causal). Relative to the base's training rows a variant qualifies if: total loss smaller (in size), loss per trade
//   smaller, net per trade higher, WR >= base - 3 (ONE) / >= base (F-04L), exit-order streak <= base's, deterministic sized DD (1%
//   risk, 10 slots, 1x, from 2001) not deeper; AND in-window robustness: every neighbour has loss per trade smaller and net per
//   trade higher than the base. Score = training sized CAGR. Pick = highest-scoring qualifying slot (ties: earlier slot); none ->
//   the base. Record: r6 chain() (year Y takes pick(Y)'s trades opened in Y; a stock still busy with the previous record trade is
//   skipped). Base record = the base's own trades opened 2008..2026.
// Gate (record vs its own base record, real fills, 2008-2026; sized lines = mean of 20 same-day tie-order shuffles of eqSim,
//   seeds 9001..9020, for both sides):
//   G1 total loss smaller AND loss per trade smaller;  G2 net per trade higher;  G3 WR >= base - 3 (ONE) / >= base (F-04L);
//   G4 exit-order streak <= base's;  G5 sized CAGR higher AND sized DD not deeper;
//   G6 split: on the EGX30 group AND on the EGX70 sample, total loss smaller, loss per trade smaller and net per trade higher;
//   G7 named: >= 4 of the 6 named stocks have net per trade higher AND total loss smaller (0 trades = not improved), AND every
//      other record stock together has net >= the base's;
//   G8 controls: (a) random entry, same stocks: per stock, as many bars as the record has trades on it, drawn without replacement
//      from its eligible bars 2008..2026 (r7 barOk; extras liquidAt), seeds 9101..9120, run with each year's pick exits (stop rule
//      and S5 re-entry; S2 / S3 entry filters do not apply to random entries); PICK shuffle-mean CAGR >= control mean + 1 pt AND
//      PICK net per trade > control mean; (b) equal-count top-trade removal at 5% (r7 equalCount vs the base record): fails if
//      PICK leads the base on sized CAGR with all trades and not after.
//   PASS = G1-G8. PROMISING = G1 and at most one other item missed, narrowly: G2 by <= 0.10 pct-pt; G3 by <= 1 pt; G4 by 1; G5
//   CAGR <= 0.5 pt short and / or DD <= 1 pt deeper; G6 one group failing one line; G7 3 of 6 or the others' net <= 1% short; G8
//   random-control CAGR >= mean + 0.5 with per-trade met and the equal-count flip <= 1 pt. Else FAIL.
// Shuffle tie-order means, random-entry seeds and the sample seed are fixed above.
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
import { buildMarket, streakAt, asOf } from './r5-hybrid.mjs';
import { ctx6, run6, ONE_M, chain, trainRows, parity, YEARS, WF_FROM, TRAIN_FROM } from './r6-f04.mjs';
import { DEF, exitR7, barOk, runBook, stocksOf, equalCount } from './r7-f04.mjs';
import { streakExit } from './r8-f04.mjs';
import { EGX30_LIST, EGX70_LIST } from './ict-engine.mjs';

const COMM = 0.30;
export const CAP = 40;
export const REC_TO = '2026-12-31';
export const SEED_STR = 'egx-r9-2026-12-13';
export const NAMED = ['EFIH', 'EMFD', 'BTFH', 'MASR', 'ABUK', 'TMGH'];
export const E30 = EGX30_LIST.split(',').filter(Boolean);
export const E70 = EGX70_LIST.split(',').filter(Boolean);

// ---- seeded sample ---------------------------------------------------------------------------------------------------------------
export function fnv1a(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h >>> 0; }
export function drawSample(list, n = 25, seed = SEED_STR) {
  const a = [...list].sort(), r = rng(fnv1a(seed));
  for (let k = 0; k < n; k++) { const j = k + Math.floor(r() * (a.length - k)); [a[k], a[j]] = [a[j], a[k]]; }
  return a.slice(0, n).sort();
}

// ---- variants ----------------------------------------------------------------------------------------------------------------------
const FAMV = { S1: [1.0, 1.25, 1.5], S2: [45, 50, 55], S3: [33.3], S4: [3.5, 4.0], S5: [10, 20] };
const S3NB = [25, 40];
export const FAMS = ['S1', 'S2', 'S3', 'S4', 'S5'];
const vid = (b, f, v) => `${b}:${f}-${v}`;
export const slotsOf = (b) => [...FAMS.flatMap((f) => FAMV[f].map((v) => vid(b, f, v))), `${b}:S6`];
export const nbsOf = (b) => S3NB.map((v) => vid(b, 'S3', v));
export const SLOTS = { O: slotsOf('O'), F: slotsOf('F') };
export const VARIANTS = [...SLOTS.O, ...nbsOf('O'), ...SLOTS.F, ...nbsOf('F')];
if (VARIANTS.length > CAP) throw new Error('variant cap exceeded');
export const BASE_ID = { O: 'ONE', F: 'F04L' };
export function neighbours(id) {
  const [b, fv] = id.split(':'), [f, vs] = fv.split('-'), v = +vs;
  if (f === 'S3') return v === 33.3 ? S3NB.map((x) => vid(b, 'S3', x)) : [];
  const g = FAMV[f], k = g.indexOf(v); if (k < 0) throw new Error('unknown ' + id);
  return [g[k - 1], g[k + 1]].filter((x) => x != null).map((x) => vid(b, f, x));
}
// knobs of a concrete id: 'ONE' | 'F04L' | '<b>:<f>-<v>' | '<b>:<f>-<v>+<f>-<v>' (S6 combos)
export function spec(id) {
  if (id === 'ONE') return { base: 'O', k: {} };
  if (id === 'F04L') return { base: 'F', k: {} };
  const [b, rest] = id.split(':'), k = {};
  if (!BASE_ID[b]) throw new Error('unknown base ' + id);
  for (const part of rest.split('+')) {
    const [f, vs] = part.split('-'), v = +vs;
    if (f === 'S1') k.s1 = v; else if (f === 'S2') k.s2 = v; else if (f === 'S3') k.s3 = v; else if (f === 'S4') k.s4 = v; else if (f === 'S5') k.s5 = v;
    else throw new Error('unknown family ' + id);
  }
  return { base: b, k: Object.freeze(k) };
}
export function describe(id) {
  if (id === 'ONE') return 'One Position'; if (id === 'F04L') return 'F-04L';
  if (id.endsWith(':S6')) return `${BASE_ID[id[0]]}; per training window, the best qualifying variants of the two best families combined`;
  const s = spec(id), p = [];
  if (s.k.s1 != null) p.push(`stop ${s.k.s1}× median trend pullback (2–5 ATR)`);
  if (s.k.s2 != null) p.push(`only sources with prior follow-through ≥ ${s.k.s2}%`);
  if (s.k.s3 != null) p.push(`skip stocks below the ${s.k.s3}th pct of BO follow-through`);
  if (s.k.s4 != null) p.push(`stop ${s.k.s4} ATR on gappy stocks (top tercile)`);
  if (s.k.s5 != null) p.push(`re-enter once if close > entry within ${s.k.s5} bars of a stop`);
  return `${BASE_ID[s.base]}; ${p.join('; ')}`;
}

// ---- features ----------------------------------------------------------------------------------------------------------------------
const median = (a) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export function quantile(xs, q) { const a = xs.filter(Number.isFinite).sort((x, y) => x - y); if (!a.length) return NaN; const k = (a.length - 1) * q, lo = Math.floor(k), hi = Math.ceil(k); return a[lo] + (a[hi] - a[lo]) * (k - lo); }
const boHitOf = (p) => { const C = p.C, hi = p.hiN[120]; return (k) => k >= 2 && C[k] > hi[k - 1] && C[k - 1] <= hi[k - 2]; };
// ONE's signal at bar i (BO > PB > TR) with its entry-bar filters, or null
export function signalAt(p, ict, i, boHit = boHitOf(p)) {
  if (!(p.atr[i] / p.C[i] >= 0.005) || !(p.vol20[i - 1] > 0)) return null;
  const src = boHit(i) ? 'BO' : ict?.PB?.has(i) ? 'PB' : ict?.TR?.has(i) ? 'TR' : null;
  return src && p.O[i + 1] > 0 ? src : null;
}
export function features(st, IX0 = null) {
  if (st._f) return st._f;
  const IX = IX0 ?? st.IX ?? null;
  const p = st.p, C = p.C, H = p.H, L = p.L, O = p.O, n = C.length, atr = p.atr, dates = p.bars.map((b) => b.date);
  const pull = new Float64Array(n).fill(NaN), trend = new Uint8Array(n);
  for (let k = 19; k < n; k++) {
    if (!(atr[k] > 0)) continue;
    let run = -Infinity, dd = 0;
    for (let j = k - 19; j <= k; j++) { if (H[j] > run) run = H[j]; if (run - L[j] > dd) dd = run - L[j]; }
    pull[k] = dd / atr[k];
    trend[k] = k >= 20 && Number.isFinite(p.sma50[k]) && Number.isFinite(p.sma50[k - 20]) && p.sma50[k] > p.sma50[k - 20] ? 1 : 0;
  }
  // events
  const boHit = boHitOf(p), ev = [];
  for (let k = 260; k < n - 2; k++) {
    const src = signalAt(p, st.ict, k, boHit); if (!src) continue;
    const ref = C[k], a = atr[k]; let res = null;
    for (let m = k + 1; m < n && m <= k + 250; m++) { if (C[m] <= ref - 3 * a) { res = [m, 0]; break; } if (H[m] >= ref + 3 * a) { res = [m, 1]; break; } }
    if (res) ev.push({ k, src, m: res[0], date: dates[res[0]], win: res[1] });
  }
  ev.sort((a, b) => a.m - b.m);
  const bySrc = { BO: ev.filter((e) => e.src === 'BO'), PB: ev.filter((e) => e.src === 'PB'), TR: ev.filter((e) => e.src === 'TR') };
  const cum = (list) => { const w = new Int32Array(list.length + 1); list.forEach((e, q) => (w[q + 1] = w[q] + e.win)); return w; };
  const cw = { BO: cum(bySrc.BO), PB: cum(bySrc.PB), TR: cum(bySrc.TR) };
  const countBy = (list, test) => { let lo = 0, hi = list.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (test(list[mid])) lo = mid + 1; else hi = mid; } return lo; };
  const rate = (src, cnt) => (cnt >= 5 ? 100 * cw[src][cnt] / cnt : NaN);
  const F = {
    pull, trend, ev, bySrc,
    atrPct: (i) => 100 * atr[i] / C[i],
    medPull: (i) => { const a = []; for (let k = i; k >= Math.max(40, i - 495); k -= 5) if (trend[k] && Number.isFinite(pull[k])) a.push(pull[k]); return a.length >= 20 ? median(a) : NaN; },
    ftAt: (src, i) => rate(src, countBy(bySrc[src], (e) => e.m <= i)),
    ftAsOf: (src, Y) => { const d = `${Y}-01-01`; return rate(src, countBy(bySrc[src], (e) => e.date < d)); },
    vr: (i) => {
      if (i < 125) return NaN; const r = []; for (let k = i - 119; k <= i; k++) r.push(Math.log(C[k] / C[k - 1]));
      const m1 = r.reduce((s, x) => s + x, 0) / r.length, v1 = r.reduce((s, x) => s + (x - m1) ** 2, 0) / (r.length - 1);
      const r5 = []; for (let k = 4; k < r.length; k++) r5.push(r[k] + r[k - 1] + r[k - 2] + r[k - 3] + r[k - 4]);
      const m5 = r5.reduce((s, x) => s + x, 0) / r5.length, v5 = r5.reduce((s, x) => s + (x - m5) ** 2, 0) / (r5.length - 1);
      return v1 > 0 ? v5 / (5 * v1) : NaN;
    },
    gap: (i) => { if (i < 251) return NaN; let g = 0, c = 0; for (let k = i - 249; k <= i; k++) { if (!(atr[k - 1] > 0)) continue; c++; if (Math.abs(O[k] - C[k - 1]) > 0.5 * atr[k - 1]) g++; } return c >= 200 ? 100 * g / c : NaN; },
    adv: (i) => { let s = 0, c = 0; for (let k = Math.max(0, i - 19); k <= i; k++) { s += C[k] * (p.bars[k].volume ?? 0); c++; } return c ? s / c / 1e6 : NaN; },
    beta: (i) => {
      if (!IX || i < 251) return NaN; const xs = [], ys = [];
      for (let k = i - 249; k <= i; k++) {
        const a = asOf(IX.dates, dates[k]), b = asOf(IX.dates, dates[k - 1]);
        if (a < 1 || b < 0 || a === b || IX.dates[a] !== dates[k]) continue;
        xs.push(Math.log(IX.c[a] / IX.c[b])); ys.push(Math.log(C[k] / C[k - 1]));
      }
      if (xs.length < 150) return NaN;
      const mx = xs.reduce((s, x) => s + x, 0) / xs.length, my = ys.reduce((s, x) => s + x, 0) / ys.length;
      let sxy = 0, sxx = 0; for (let q = 0; q < xs.length; q++) { sxy += (xs[q] - mx) * (ys[q] - my); sxx += (xs[q] - mx) ** 2; }
      return sxx > 0 ? sxy / sxx : NaN;
    },
    lastBefore: (d) => { let lo = 0, hi = n - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (dates[m] < d) { r = m; lo = m + 1; } else hi = m - 1; } return r; },
  };
  st._f = F; return F;
}
// per-year cross-sectional cut-offs from prior years only
export function yearCuts(stocks, years = Array.from({ length: 26 }, (_, k) => 2001 + k)) {
  const out = {};
  for (const Y of years) {
    const ft = [], gp = [];
    for (const st of stocks) {
      const F = features(st), f = F.ftAsOf('BO', Y); if (Number.isFinite(f)) ft.push(f);
      const i = F.lastBefore(`${Y}-01-01`); if (i >= 250) { const g = F.gap(i); if (Number.isFinite(g)) gp.push(g); }
    }
    out[Y] = { ft: { 25: quantile(ft, 0.25), 33.3: quantile(ft, 1 / 3), 40: quantile(ft, 0.40) }, ftN: ft.length, gap67: quantile(gp, 2 / 3), gapN: gp.length };
  }
  return out;
}

// ---- simulator ---------------------------------------------------------------------------------------------------------------------
// ONE's exit (mirror of r6 simR6 with ONE_M under r6 fills), stop distance sd
export function exitOne(p, d, i0, e, a, sd, buf) {
  const C = p.C, H = p.H, n = C.length, N = 120, sma = d.st.sma20, wb = 1 / 3, wRun = 1 - wb - 0;
  const stp = e - sd, actLvl = e + 3 * a, actHit = buf(actLvl);
  let act = -1, banked = 0;
  for (let i = i0 + 1; i < n; i++) {
    if (act < 0) {
      if (C[i] <= stp) return { j: i, price: C[i], reason: 'Stop' };
      if (H[i] >= actHit) { act = i; banked = wb * actLvl; if (i === i0 + N) return { j: i, price: banked + wRun * C[i], tBar: i, reason: 'Target, then Time' }; continue; }
      if (i === i0 + N) return { j: i, price: C[i], reason: 'Time' };
      continue;
    }
    if (C[i] <= stp) return { j: i, price: banked + 0 + wRun * C[i], tBar: act, reason: 'Target, then Stop' };
    if (i > i0 + 3 && sma[i]) return { j: i, price: banked + (0 + wRun * C[i]), tBar: act, reason: 'Target, then Trail' };
    if (i === i0 + N) return { j: i, price: banked + 0 + wRun * C[i], tBar: act, reason: 'Target, then Time' };
  }
  return null;
}
// stop multiple (in ATR) of a trade on signal bar i under knobs k
export function stopMult(st, k, i, cuts) {
  let m = 3;
  if (k.s1 != null) { const mp = features(st).medPull(i); if (Number.isFinite(mp)) m = Math.min(5, Math.max(2, k.s1 * mp)); }
  if (k.s4 != null) { const c = cuts?.[+st.p.bars[i].date.slice(0, 4)]?.gap67, g = features(st).gap(i); if (Number.isFinite(c) && Number.isFinite(g) && g >= c) m = k.s1 != null ? Math.max(m, k.s4) : k.s4; }
  return m;
}
export function entryOk(st, k, i, src, cuts) {
  const Y = +st.p.bars[i].date.slice(0, 4), F = (k.s2 != null || k.s3 != null) ? features(st) : null;
  if (k.s2 != null) { const f = F.ftAsOf(src, Y); if (Number.isFinite(f) && f < k.s2) return false; }
  if (k.s3 != null) { const f = F.ftAsOf('BO', Y), c = cuts?.[Y]?.ft?.[k.s3]; if (Number.isFinite(f) && Number.isFinite(c) && f < c) return false; }
  return true;
}
// one stock, sequential. ruleAt(date) -> { base: 'O' | 'F', k }. opts.cand: [[i, src]] replaces the signal scan (random control;
// entry filters off). Returns every simulated trade (validity filtering by the caller keeps busy, as r6-r8).
export function simStock(st, ruleAt, cuts, opts = {}) {
  const p = st.p, C = p.C, n = C.length, rows = [], tick = st.mintick ?? 0.01, buf = (x) => x + Math.max(tick, 0.001 * x), slip = slipFor(st.sym) / 100;
  const boHit = boHitOf(p), cset = opts.cand ? new Map(opts.cand.map(([i, s]) => [i, s])) : null;
  let busy = -1, re = null;
  for (let i = 260; i < n - 2; i++) {
    if (i <= busy) continue;
    const date = p.bars[i].date, rule = ruleAt(date), k = rule.k;
    let src = cset ? (cset.has(i) && barOk(p, i) ? cset.get(i) : null) : signalAt(p, st.ict, i, boHit), from = null;
    if (src && !cset && !entryOk(st, k, i, src, cuts)) src = null;
    if (src && !cset && opts.hook && !opts.hook(st, k, i, src)) src = null;
    if (!src && re && i <= re.until && C[i] > re.e && k.s5 != null && barOk(p, i)) {
      if (cset || (entryOk(st, k, i, re.src, cuts) && (!opts.hook || opts.hook(st, k, i, re.src)))) { src = 'RE'; from = re.src; }
    }
    if (re && i > re.until) re = null;
    if (!src) continue;
    const a = p.atr[i], e = p.O[i + 1], mult = stopMult(st, k, i, cuts), sd = mult * a;
    const x = rule.base === 'O' ? exitOne(p, st.d, i, e, a, sd, buf) : exitR7(p, st.d, st.tr, i, e, a, mult === DEF.stop ? DEF : { ...DEF, stop: mult }, buf);
    if (!x) continue;
    busy = x.j; re = null;
    const pnl = 100 * ((x.price * (1 - slip)) / (e * (1 + slip)) - 1) - COMM, stopPct = 100 * sd / e;
    const r = { sym: st.sym, open: date, close: p.bars[x.j].date, t: p.bars[i].time, pnl, R: pnl / stopPct, stopPct, bars: x.j - i, src, from,
      reason: x.reason, targetHit: x.tBar !== undefined, openIdx: i, closeIdx: x.j, e, a, mult, price: x.price, br: st.tr?.br?.[i] };
    rows.push(r);
    if (k.s5 != null && x.reason === 'Stop' && src !== 'RE') re = { e, until: x.j + k.s5, src };
  }
  return rows;
}
export function runAll(stocks, ruleAt, cuts, opts = {}) {
  const out = [];
  for (const st of stocks) { const c = opts.candOf ? opts.candOf(st) : undefined; if (opts.candOf && !c) continue; for (const r of simStock(st, ruleAt, cuts, { cand: c, hook: opts.hook })) if (st.valid(r)) out.push(r); }
  return out;
}
export const fixedRule = (id) => { const s = spec(id), r = { base: s.base, k: s.k }; return () => r; };

// ---- loss autopsy ------------------------------------------------------------------------------------------------------------------
export const CATS = ['F4 market drop', 'F3 gap-through', 'F2 ran then reversed', 'F5 stopped then recovered', 'F6 slow bleed', 'F1 failed immediately', 'other'];
export function lossFlags(r, p, Mk) {
  const C = p.C, H = p.H, i0 = r.openIdx, j = r.closeIdx, e = r.e, a = r.a;
  let maxC = -Infinity, maxH = -Infinity; for (let k = i0 + 1; k <= j; k++) { if (C[k] > maxC) maxC = C[k]; if (H[k] > maxH) maxH = H[k]; }
  const f = {};
  f.F1 = !(maxC > e + a);
  f.F2 = maxH >= e + 1.5 * a;
  f.F3 = /Stop$/.test(r.reason) && C[j] < e - r.mult * a - 0.5 * a;
  const k0 = asOf(Mk.IX.dates, r.open), k1 = asOf(Mk.IX.dates, r.close), kb = asOf(Mk.BR.dates, r.close);
  f.F4 = (k0 >= 0 && k1 >= 0 && Mk.IX.c[k1] <= 0.95 * Mk.IX.c[k0]) || (kb >= 0 && Number.isFinite(Mk.BR.b50[kb]) && Mk.BR.b50[kb] < 35);
  f.F5 = false; for (let k = j + 1; k <= Math.min(C.length - 1, j + 20); k++) if (C[k] > e) { f.F5 = true; break; }
  f.F6 = r.bars > 40 && !(maxH >= e + 1.5 * a);
  f.cat = f.F4 ? CATS[0] : f.F3 ? CATS[1] : f.F2 ? CATS[2] : f.F5 ? CATS[3] : f.F6 ? CATS[4] : f.F1 ? CATS[5] : CATS[6];
  return f;
}

// ---- metrics -----------------------------------------------------------------------------------------------------------------------
export const simOf = (rows, from, rand = null) => (rows.length ? eqSim(rows, { risk: 0.01, maxPos: 10, noLev: true, from, rand }) : { cagr: 0, dd: 0, final: 1 });
export function shuf(rows, from, n = 20, seed0 = 9000) {
  const c = [], d = []; for (let s = 1; s <= n; s++) { const m = simOf(rows, from, rng(seed0 + s)); c.push(m.cagr); d.push(m.dd); }
  const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  return { cagr: mean(c), dd: mean(d), cagrMin: Math.min(...c), cagrMax: Math.max(...c), ddMin: Math.min(...d), ddMax: Math.max(...d) };
}
export function metrics(rows, from, { sh = true } = {}) {
  const m = mz(rows, from), sx = streakExit(rows), se = streakAt(rows);
  return { ...m, streakX: sx.n, sxFrom: sx.from, sxTo: sx.to, streakE: se.n, lossPT: m.n ? m.loss / m.n : 0, netPT: m.n ? m.net / m.n : 0,
    early: m.n ? 100 * rows.filter((r) => r.reason === 'Stop').length / m.n : 0, shf: sh && rows.length ? shuf(rows, from ?? WF_FROM) : null };
}
const netOf = (rows) => rows.reduce((s, r) => s + r.pnl, 0);
export function basic(rows) {
  let net = 0, loss = 0, w = 0; for (const r of rows) { net += r.pnl; if (r.pnl <= 0) loss += r.pnl; else w++; }
  const n = rows.length; return { n, net, loss, wr: n ? 100 * w / n : 0, lossPT: n ? loss / n : 0, netPT: n ? net / n : 0 };
}

// ---- selection ---------------------------------------------------------------------------------------------------------------------
export const famOf = (id) => id.split(':')[1].split('-')[0];
export function combo(a, b) { const [ba, ra] = a.split(':'), [, rb] = b.split(':'); const parts = [ra, rb].sort((x, y) => FAMS.indexOf(x.split('-')[0]) - FAMS.indexOf(y.split('-')[0])); return `${ba}:${parts.join('+')}`; }
// rowsOf(id) -> full-history rows. Returns the year's pick for base b.
export function selectYear9(Y, b, rowsOf) {
  const cache = new Map(), base = BASE_ID[b];
  const score = (id) => {
    if (!cache.has(id)) { const tr = trainRows(rowsOf(id), Y), s = simOf(tr, TRAIN_FROM); cache.set(id, { id, ...basic(tr), cagr: s.cagr, dd: s.dd, streak: streakExit(tr).n }); }
    return cache.get(id);
  };
  const B = score(base), wrMin = b === 'O' ? B.wr - 3 : B.wr;
  const better = (s) => s.n > 0 && s.lossPT > B.lossPT && s.netPT > B.netPT;
  const own = (s) => better(s) && s.loss > B.loss && s.wr >= wrMin && s.streak <= B.streak && s.dd >= B.dd;
  const judge = (id, nb) => { const s = score(id), nbs = nb.map((x) => ({ id: x, ok: better(score(x)) })); return { slot: id, ...s, nb: nbs, robust: nbs.every((x) => x.ok), qualifies: own(s) && nbs.every((x) => x.ok) }; };
  const fixed = SLOTS[b].filter((id) => !id.endsWith(':S6')).map((id) => judge(id, neighbours(id)));
  const famBest = {};
  for (const f of FAMS) { const q = fixed.filter((s) => famOf(s.slot) === f && s.qualifies); if (q.length) famBest[f] = q.reduce((x, y) => (y.cagr > x.cagr ? y : x)); }
  const tops = Object.values(famBest).sort((x, y) => y.cagr - x.cagr || FAMS.indexOf(famOf(x.slot)) - FAMS.indexOf(famOf(y.slot)));
  const scores = [...fixed];
  let s6 = null;
  if (tops.length >= 2) { const id = combo(tops[0].slot, tops[1].slot), s = score(id); s6 = { slot: `${b}:S6`, id, ...s, nb: [], robust: true, qualifies: own(s) }; scores.push(s6); }
  const top = scores.filter((s) => s.qualifies).reduce((x, s) => (!x || s.cagr > x.cagr ? s : x), null);
  return { Y, b, base: B, scores, famBest: Object.fromEntries(Object.entries(famBest).map(([f, s]) => [f, s.slot])), s6: s6?.id ?? null,
    pickSlot: top ? top.slot : base, pick: top ? (top.slot.endsWith(':S6') ? top.id : top.slot) : base, fallback: !top };
}

// ---- controls and gate ----------------------------------------------------------------------------------------------------------------
export function randomCand(stocks, rec, seed) {
  const r = rng(seed), need = new Map(); for (const t of rec) need.set(t.sym, (need.get(t.sym) || 0) + 1);
  const out = new Map();
  for (const st of stocks) {
    const n = need.get(st.sym); if (!n) continue;
    const p = st.p, el = [];
    for (let i = 260; i < p.C.length - 2; i++) { const d = p.bars[i].date; if (d >= WF_FROM && d <= REC_TO && barOk(p, i) && (!st.liq || liquidAt(st.bars, i))) el.push(i); }
    const pick = []; for (let m = 0; m < n && el.length; m++) { const j = Math.floor(r() * el.length); pick.push([el[j], 'RND']); el.splice(j, 1); }
    out.set(st, pick.sort((a, b) => a[0] - b[0]));
  }
  return out;
}
export const recordRule = (picks) => { const m = new Map(picks.map((p) => [String(p.Y), spec(p.pick)])); return (d) => m.get(d.slice(0, 4)) || m.get(String(picks[0].Y)); };
export function randomControl9(stocks, cuts, rec, picks, seeds = 20, ruleOf = recordRule) {
  const res = [], rule = ruleOf(picks);
  for (let s = 1; s <= seeds; s++) {
    const RC = randomCand(stocks, rec, 9100 + s), rr = runAll(stocks, rule, cuts, { candOf: (st) => RC.get(st) }).filter((r) => r.open >= WF_FROM && r.open <= REC_TO), sm = simOf(rr, WF_FROM), b = basic(rr);
    res.push({ seed: 9100 + s, n: b.n, net: b.net, netPT: b.netPT, cagr: sm.cagr, dd: sm.dd, wr: b.wr });
  }
  const mean = (k) => res.reduce((a, x) => a + x[k], 0) / res.length;
  return { seeds: res, n: mean('n'), net: mean('net'), netPT: mean('netPT'), cagr: mean('cagr'), dd: mean('dd'), wr: mean('wr') };
}
export function groupCheck(recRows, baseRows, syms) {
  const S = new Set(syms), a = basic(recRows.filter((r) => S.has(r.sym))), b = basic(baseRows.filter((r) => S.has(r.sym)));
  const lines = { loss: a.loss > b.loss, lossPT: a.n > 0 && a.lossPT > b.lossPT, netPT: a.n > 0 && a.netPT > b.netPT };
  return { a, b, lines, ok: lines.loss && lines.lossPT && lines.netPT, misses: Object.values(lines).filter((x) => !x).length };
}
export function namedCheck(recRows, baseRows, named = NAMED) {
  const per = named.map((s) => { const a = basic(recRows.filter((r) => r.sym === s)), b = basic(baseRows.filter((r) => r.sym === s)); return { sym: s, a, b, ok: a.n > 0 && a.netPT > b.netPT && a.loss > b.loss }; });
  const N = new Set(named), oa = netOf(recRows.filter((r) => !N.has(r.sym))), ob = netOf(baseRows.filter((r) => !N.has(r.sym)));
  const nOk = per.filter((x) => x.ok).length;
  return { per, nOk, othersNet: oa, othersBase: ob, othersOk: oa >= ob, ok: nOk >= 4 && oa >= ob, narrow: (nOk >= 3 && oa >= ob) || (nOk >= 4 && oa >= ob - 0.01 * Math.abs(ob)) };
}
export function gate9(b, v, isOne, split, named, rnd, eq) {
  const wrMin = isOne ? b.wr - 3 : b.wr;
  const G = {
    G1: v.loss > b.loss && v.lossPT > b.lossPT,
    G2: v.netPT > b.netPT,
    G3: v.wr >= wrMin,
    G4: v.streakX <= b.streakX,
    G5: v.shf.cagr > b.shf.cagr && v.shf.dd >= b.shf.dd,
    G6: split.e30.ok && split.e70.ok,
    G7: named.ok,
    G8: v.shf.cagr >= rnd.cagr + 1 && v.netPT > rnd.netPT && eq.ok,
  };
  const narrow = {
    G2: v.netPT > b.netPT - 0.10, G3: v.wr >= wrMin - 1, G4: v.streakX <= b.streakX + 1,
    G5: v.shf.cagr > b.shf.cagr - 0.5 && v.shf.dd >= b.shf.dd - 1,
    G6: [split.e30, split.e70].filter((x) => !x.ok).length === 1 && [split.e30, split.e70].every((x) => x.ok || x.misses === 1),
    G7: named.narrow, G8: v.shf.cagr >= rnd.cagr + 0.5 && v.netPT > rnd.netPT && (eq.ok || eq.margin <= 1),
  };
  const miss = Object.keys(G).filter((k) => !G[k]);
  G.verdict = !miss.length ? 'PASS' : G.G1 && miss.length === 1 && narrow[miss[0]] ? 'PROMISING' : 'FAIL';
  G.miss = miss;
  return G;
}
export const RULES9 = { G1: 'G1 total loss & loss/trade lower', G2: 'G2 net/trade higher', G3: 'G3 WR rule', G4: 'G4 streak ≤ base', G5: 'G5 sized CAGR ↑, DD not deeper', G6: 'G6 EGX30 & EGX70 sample', G7: 'G7 named ≥4/6, others ok', G8: 'G8 controls' };

// ---- formatting ----------------------------------------------------------------------------------------------------------------------
const fi = (x) => Math.round(x).toLocaleString('en-US');
const sg = (x, d = 0) => (!Number.isFinite(x) ? '—' : (x >= 0 ? '+' : '−') + (d ? Math.abs(x).toFixed(d) : fi(Math.abs(x))));
const f1 = (x, d = 1) => (Number.isFinite(x) ? x.toFixed(d) : '—');
const yn = (x) => (x ? '✅' : '❌');
const mk = (v, b, dir) => (!dir || b == null || v === b ? '' : (dir > 0 ? v > b : v < b) ? ' 🟢' : ' 🔴');
const COLS = {
  a: [['Trades', (m) => fi(m.n), null, 0], ['W / L', (m) => `${fi(m.wins)} / ${fi(m.lost)}`, null, 0], ['WR', (m) => m.wr.toFixed(1) + '%', (m) => +m.wr.toFixed(1), 1],
    ['Med win', (m) => sg(m.medWin, 2) + '%', (m) => +m.medWin.toFixed(2), 1], ['Med loss', (m) => sg(m.medLoss, 2) + '%', (m) => +m.medLoss.toFixed(2), 1],
    ['Payoff', (m) => m.payoff.toFixed(2), (m) => +m.payoff.toFixed(2), 1], ['Avg win', (m) => sg(m.avgWin, 2) + '%', (m) => +m.avgWin.toFixed(2), 1],
    ['Avg loss', (m) => sg(m.avgLoss, 2) + '%', (m) => +m.avgLoss.toFixed(2), 1], ['0–2% wins', (m) => m.share02.toFixed(1) + '%', (m) => +m.share02.toFixed(1), -1]],
  b: [['Total win', (m) => sg(m.win) + '%', (m) => Math.round(m.win), 1], ['Total loss', (m) => sg(m.loss) + '%', (m) => Math.round(m.loss), 1],
    ['Loss/trade', (m) => sg(m.lossPT, 2) + '%', (m) => +m.lossPT.toFixed(2), 1], ['Net', (m) => sg(m.net) + '%', (m) => Math.round(m.net), 1],
    ['Net/trade', (m) => sg(m.netPT, 2) + '%', (m) => +m.netPT.toFixed(2), 1], ['Net w/o top 5%', (m) => sg(m.top5) + '%', (m) => Math.round(m.top5), 1],
    ['PF', (m) => m.pf.toFixed(2), (m) => +m.pf.toFixed(2), 1], ['Early stops', (m) => m.early.toFixed(1) + '%', (m) => +m.early.toFixed(1), -1]],
  c: [['Streak (exit)', (m) => String(m.streakX), (m) => m.streakX, -1], ['Streak (entry)', (m) => String(m.streakE), (m) => m.streakE, -1],
    ['Summed DD', (m) => sg(m.dd) + '%', (m) => Math.round(m.dd), 1], ['Sized CAGR (shuffle mean)', (m) => (m.shf ? m.shf.cagr.toFixed(1) + '%' : '—'), (m) => (m.shf ? +m.shf.cagr.toFixed(1) : null), 1],
    ['Sized DD (shuffle mean)', (m) => (m.shf ? m.shf.dd.toFixed(1) + '%' : '—'), (m) => (m.shf ? +m.shf.dd.toFixed(1) : null), 1],
    ['Sized CAGR / DD (alphabetical ties)', (m) => `${m.sim.cagr.toFixed(1)}% / ${m.sim.dd.toFixed(1)}%`, null, 0]],
};
export function tables(o, list, ref = 0) {
  const b = list[ref][1];
  for (const [key, title] of [['a', '(a) Trade quality'], ['b', '(b) Money'], ['c', '(c) Streak, drawdown, sizing']]) {
    const C = COLS[key];
    o(title, '', `| Model | ${C.map((c) => c[0]).join(' | ')} |`, '|---|' + '---|'.repeat(C.length));
    list.forEach(([lab, m], k) => o(`| ${k === ref ? `**${lab}**` : lab} | ${C.map(([, f, val, dir]) => (k === ref ? `**${f(m)}**` : f(m) + (val && val(m) != null ? mk(val(m), val(b), dir) : ''))).join(' | ')} |`));
    o('');
  }
}
export const slim = (m) => ({ n: m.n, wins: m.wins, wr: m.wr, medWin: m.medWin, medLoss: m.medLoss, payoff: m.payoff, avgWin: m.avgWin, avgLoss: m.avgLoss, share02: m.share02,
  win: m.win, loss: m.loss, lossPT: m.lossPT, net: m.net, netPT: m.netPT, top5: m.top5, pf: m.pf, early: m.early, streakX: m.streakX, sxFrom: m.sxFrom, sxTo: m.sxTo, streakE: m.streakE,
  dd: m.dd, cagr: m.sim.cagr, sdd: m.sim.dd, shf: m.shf });

// ---- load --------------------------------------------------------------------------------------------------------------------------
export function load(args) {
  const dataDir = path.resolve(args.data || 'data/egx-div'), extraDir = path.resolve(args.extra || path.join(path.dirname(dataDir), 'egx-div-extra'));
  const U = loadEgx100(dataDir), Mk = buildMarket(U), X = ctx6(U, Mk);
  const E = loadList(splitExtra(extraDir).open, extraDir, dataDir), XE = ctx6(E, Mk);
  const both = U.symbols.filter((s) => E.symbols.includes(s)); if (both.length) throw new Error('EGX100 and extras overlap: ' + both);
  const L = { U, X, E, XE, Mk, dataDir, extraDir };
  L.stocks = stocksOf(L);
  for (const st of L.stocks) st.IX = Mk.IX;
  L.sample = drawSample(E70.filter((s) => U.symbols.includes(s)));
  L.e30 = E30.filter((s) => U.symbols.includes(s));
  L.ext = new Set(E.symbols);
  L.cuts = yearCuts(L.stocks);
  return L;
}
export const rec08 = (rows) => rows.filter((r) => r.open >= WF_FROM && r.open <= REC_TO);
function rowsFactory(L) {
  const cache = new Map();
  const rowsOf = (id) => { if (!cache.has(id)) cache.set(id, runAll(L.stocks, fixedRule(id), L.cuts)); return cache.get(id); };
  return rowsOf;
}
export function checkParity(L, rowsOf, o) {
  const one6 = [...run6(L.U, L.X, ONE_M, 'r6'), ...run6(L.E, L.XE, ONE_M, 'r6', true)], f7 = runBook(L.stocks, DEF, L.Mk).rows;
  const dO = parity(one6, rowsOf('ONE')), dF = parity(f7, rowsOf('F04L'));
  o(`- Parity: r9 ONE ${fi(rowsOf('ONE').length)} trades vs round-6 run6(ONE_M, r6) ${fi(one6.length)} (${dO} differ); r9 F-04L ${fi(rowsOf('F04L').length)} vs round-7 runBook(DEF) ${fi(f7.length)} (${dF} differ): **${dO + dF ? 'DIFFERENT' : 'identical'}**.`);
  if (dO + dF) throw new Error('parity failed');
  const one = metrics(rec08(rowsOf('ONE')), WF_FROM), f4 = metrics(rec08(rowsOf('F04L')), WF_FROM);
  o('- Rounds 6-8 published (2008–2026 record, real fills): ONE 4,263 trades, net +21,522%, total loss −22,814%, exit-order streak 23, sized 14.7% / −31.1% (alphabetical ties), shuffled DD mean −36.9%; F-04L 3,560 trades, net +30,900%, total loss −21,390%, exit-order streak 23, sized 15.8% / −31.3%.',
    `- Here: ONE ${fi(one.n)} trades, net ${sg(one.net)}%, total loss ${sg(one.loss)}%, exit-order streak ${one.streakX}, sized ${one.sim.cagr.toFixed(1)}% / ${one.sim.dd.toFixed(1)}% (shuffle mean ${one.shf.cagr.toFixed(1)}% / ${one.shf.dd.toFixed(1)}%); F-04L ${fi(f4.n)} trades, net ${sg(f4.net)}%, total loss ${sg(f4.loss)}%, exit-order streak ${f4.streakX}, sized ${f4.sim.cagr.toFixed(1)}% / ${f4.sim.dd.toFixed(1)}% (shuffle mean ${f4.shf.cagr.toFixed(1)}% / ${f4.shf.dd.toFixed(1)}%).`, '');
  return { dO, dF, one: slim(one), f4: slim(f4) };
}

// ---- steps ------------------------------------------------------------------------------------------------------------------------------
function stepSample(L, o) {
  o(`EGX70 sample (seed '${SEED_STR}', FNV-1a ${fnv1a(SEED_STR)}): ${L.sample.join(', ')}.`, `EGX30 group (${L.e30.length}): ${L.e30.join(', ')}.`, `Named: ${NAMED.join(', ')} (in sample: ${NAMED.filter((s) => L.sample.includes(s)).join(', ') || 'none'}).`, '');
  return { seed: SEED_STR, sample: L.sample, e30: L.e30, named: NAMED };
}
function stepParity(L, o) { const rowsOf = rowsFactory(L); o('## Parity and baseline reproduction', ''); return checkParity(L, rowsOf, o); }

const spearman = (xs, ys) => {
  const idx = xs.map((x, k) => k).filter((k) => Number.isFinite(xs[k]) && Number.isFinite(ys[k]));
  const rk = (a) => { const o = idx.map((k) => [a[k], k]).sort((p, q) => p[0] - q[0]), r = new Map(); let q = 0; while (q < o.length) { let e = q; while (e + 1 < o.length && o[e + 1][0] === o[q][0]) e++; for (let z = q; z <= e; z++) r.set(o[z][1], (q + e) / 2); q = e + 1; } return r; };
  const rx = rk(xs), ry = rk(ys), n = idx.length; if (n < 5) return { rho: NaN, n };
  const mx = (n - 1) / 2; let sxy = 0, sxx = 0, syy = 0; for (const k of idx) { const a = rx.get(k) - mx, b = ry.get(k) - mx; sxy += a * b; sxx += a * a; syy += b * b; }
  return { rho: sxy / Math.sqrt(sxx * syy), n };
};
const FEAT = [['ATR%', 'atrPct'], ['Pullback (ATR)', 'medPull'], ['BO follow-through %', 'ft'], ['VR(5) 120', 'vr'], ['Gap %', 'gap'], ['Value EGP m', 'adv'], ['Beta', 'beta']];
function featAt(st, i, IX) { const F = features(st, IX); return { atrPct: F.atrPct(i), medPull: F.medPull(i), ft: F.ftAt('BO', i), vr: F.vr(i), gap: F.gap(i), adv: F.adv(i), beta: F.beta(i) }; }

function stepPhaseA(L, o) {
  const rowsOf = rowsFactory(L), J = { parity: null, models: {} }, bySym = new Map(L.stocks.map((s) => [s.sym, s])), IX = L.Mk.IX;
  o('## 1. Parity and baseline reproduction', ''); J.parity = checkParity(L, rowsOf, o);
  const groups = [['EGX30', L.e30], ['EGX70 sample', L.sample], ['Named', NAMED]];
  const allSyms = L.stocks.map((s) => s.sym), rest100 = L.U.symbols.filter((s) => !L.e30.includes(s) && !L.sample.includes(s));
  // features at every record trade (ONE) and per stock
  for (const [mid, id] of [['ONE', 'ONE'], ['F-04L', 'F04L']]) {
    const rows = rec08(rowsOf(id)); J.models[mid] = {};
    for (const r of rows) { const st = bySym.get(r.sym); r.f = featAt(st, r.openIdx, IX); if (r.pnl <= 0) r.lf = lossFlags(r, st.p, L.Mk); }
    const perStock = (syms) => syms.map((s) => {
      const a = rows.filter((r) => r.sym === s), m = a.length ? metrics(a, WF_FROM, { sh: false }) : null, lo = a.filter((r) => r.pnl <= 0);
      const mf = Object.fromEntries(FEAT.map(([, k]) => [k, median(a.map((r) => r.f[k]).filter(Number.isFinite))]));
      const cat = Object.fromEntries(CATS.map((c) => [c, lo.filter((r) => r.lf.cat === c).length]));
      const flags = Object.fromEntries(['F1', 'F2', 'F3', 'F4', 'F5', 'F6'].map((f) => [f, lo.filter((r) => r.lf[f]).length]));
      return { sym: s, m, mf, cat, flags, nLoss: lo.length, lossSum: netOf(lo) };
    });
    const agg = (syms) => { const S = new Set(syms), a = rows.filter((r) => S.has(r.sym)); return a.length ? metrics(a, WF_FROM, { sh: false }) : null; };
    o(`## 2. Per-stock tables — ${mid} (2008–2026 record, real fills; all data seen in earlier rounds)`, '',
      'Legend: n = trades; WR; Mwin / Mloss = median win / loss %; Pay = payoff (avg win ÷ |avg loss|); Net and Loss = summed %; N/t = net per trade; Strk = longest losing streak (exit order); Early = trades stopped before +3 ATR, % of trades. Rhythm columns = medians of the feature at that stock\'s entries: ATR% of price; Pull = typical 20-bar trend pullback in ATR; FT = prior BO follow-through %; VR = variance ratio (>1 trending); Gap = % of days gapping > 0.5 ATR; Val = 20-day traded value, EGP m; β = beta to EGX30.', '');
    for (const [gname, syms] of [...groups, ['Rest of EGX100 (not EGX30, not in the sample)', rest100]]) {
      const ps = perStock(syms); J.models[mid][gname] = ps.map((x) => ({ sym: x.sym, m: x.m && { n: x.m.n, wr: x.m.wr, medWin: x.m.medWin, medLoss: x.m.medLoss, payoff: x.m.payoff, net: x.m.net, loss: x.m.loss, netPT: x.m.netPT, streakX: x.m.streakX, early: x.m.early }, mf: x.mf, cat: x.cat, flags: x.flags, nLoss: x.nLoss }));
      if (gname.startsWith('Rest')) { const g = agg(syms); o(`Rest of EGX100 (${syms.length} stocks) total: ${g ? `${fi(g.n)} trades, WR ${g.wr.toFixed(1)}%, net/trade ${sg(g.netPT, 2)}%, early stops ${g.early.toFixed(1)}%` : 'none'}.`, ''); continue; }
      o(`### ${mid} — ${gname}`, '', '| Stock | n | WR | Mwin | Mloss | Pay | Net | Loss | N/t | Strk | Early | ATR% | Pull | FT | VR | Gap | Val | β |', '|---|' + '---|'.repeat(17));
      for (const x of ps.sort((a, b) => (b.m?.netPT ?? -99) - (a.m?.netPT ?? -99))) {
        const m = x.m; if (!m) { o(`| ${x.sym} | 0 |${' — |'.repeat(16)}`); continue; }
        o(`| ${NAMED.includes(x.sym) ? `**${x.sym}**` : x.sym} | ${m.n} | ${m.wr.toFixed(0)}% | ${sg(m.medWin, 1)} | ${sg(m.medLoss, 1)} | ${m.payoff.toFixed(2)} | ${sg(m.net)} | ${sg(m.loss)} | ${sg(m.netPT, 2)} | ${m.streakX} | ${m.early.toFixed(0)}% | ${f1(x.mf.atrPct)} | ${f1(x.mf.medPull)} | ${f1(x.mf.ft, 0)} | ${f1(x.mf.vr, 2)} | ${f1(x.mf.gap, 0)} | ${f1(x.mf.adv, 1)} | ${f1(x.mf.beta, 2)} |`);
      }
      const g = agg(syms); o(`| **Group** | ${fi(g.n)} | ${g.wr.toFixed(0)}% | ${sg(g.medWin, 1)} | ${sg(g.medLoss, 1)} | ${g.payoff.toFixed(2)} | ${sg(g.net)} | ${sg(g.loss)} | ${sg(g.netPT, 2)} | ${g.streakX} | ${g.early.toFixed(0)}% |${' |'.repeat(7)}`, '');
    }
    const all = agg(allSyms); o(`Whole record (${allSyms.length} stocks incl. extras): ${fi(all.n)} trades, WR ${all.wr.toFixed(1)}%, net/trade ${sg(all.netPT, 2)}%, early stops ${all.early.toFixed(1)}%.`, '');
    // loss taxonomy
    o(`## 3. Loss autopsy — ${mid}`, '', 'Primary category (fixed precedence F4 > F3 > F2 > F5 > F6 > F1 > other). "% losses" = share of losing trades; "% loss" = share of summed loss %. Flag incidence (a loser can carry several) after the slash.', '');
    const lossSets = [['All record', allSyms], ['EGX30', L.e30], ['EGX70 sample', L.sample], ['Named (6 together)', NAMED], ...NAMED.map((s) => [s, [s]])];
    o('| Set | Losers | Loss % | ' + CATS.map((c) => c).join(' | ') + ' |', '|---|---|---|' + '---|'.repeat(CATS.length));
    J.models[mid].tax = {};
    for (const [nm, syms] of lossSets) {
      const S = new Set(syms), lo = rows.filter((r) => S.has(r.sym) && r.pnl <= 0), tl = netOf(lo);
      const cells = CATS.map((c) => { const a = lo.filter((r) => r.lf.cat === c); return `${lo.length ? (100 * a.length / lo.length).toFixed(0) : 0}% / ${tl ? (100 * netOf(a) / tl).toFixed(0) : 0}%`; });
      o(`| ${nm} | ${lo.length} | ${sg(tl)} | ${cells.join(' | ')} |`);
      J.models[mid].tax[nm] = { n: lo.length, sum: tl, cats: Object.fromEntries(CATS.map((c) => { const a = lo.filter((r) => r.lf.cat === c); return [c, { n: a.length, sum: netOf(a) }]; })), flags: Object.fromEntries(['F1', 'F2', 'F3', 'F4', 'F5', 'F6'].map((f) => [f, lo.filter((r) => r.lf[f]).length])) };
    }
    o('', 'Cells: % of losers / % of total loss.', '', '| Set | F1 failed | F2 ran | F3 gap | F4 market | F5 recovered | F6 bleed |', '|---|---|---|---|---|---|---|');
    for (const [nm] of lossSets) { const t = J.models[mid].tax[nm]; o(`| ${nm} | ${['F1', 'F2', 'F3', 'F4', 'F5', 'F6'].map((f) => (t.n ? (100 * t.flags[f] / t.n).toFixed(0) + '%' : '—')).join(' | ')} |`); }
    o('', 'Flag incidence, % of losers (multi-label).', '');
    // trade-level feature quintiles (cut points from pre-2020 trades)
    o(`## 4. Rhythm features vs outcome — ${mid} (trade level; quintile cut points from trades opened before 2020, applied to both periods)`, '',
      'Each cell: early-stop rate / net per trade, pre-2020 → 2020+. A feature is informative only if the ordering is the same in both periods.', '');
    o('| Feature | Q1 (low) | Q2 | Q3 | Q4 | Q5 (high) |', '|---|---|---|---|---|---|');
    J.models[mid].quint = {};
    for (const [lab, k] of FEAT) {
      const pre = rows.filter((r) => r.open < CUT && Number.isFinite(r.f[k])), qs = [0.2, 0.4, 0.6, 0.8].map((q) => quantile(pre.map((r) => r.f[k]), q));
      const qOf = (x) => qs.filter((c) => x > c).length, cell = (a) => (a.length ? `${(100 * a.filter((r) => r.reason === 'Stop').length / a.length).toFixed(0)}% / ${sg(netOf(a) / a.length, 1)}` : '—');
      const out = [0, 1, 2, 3, 4].map((q) => { const a = rows.filter((r) => r.open < CUT && Number.isFinite(r.f[k]) && qOf(r.f[k]) === q), b = rows.filter((r) => r.open >= CUT && Number.isFinite(r.f[k]) && qOf(r.f[k]) === q); return { pre: a.length, post: b.length, txt: `${cell(a)} → ${cell(b)}`, ePre: a.length ? 100 * a.filter((r) => r.reason === 'Stop').length / a.length : NaN, ePost: b.length ? 100 * b.filter((r) => r.reason === 'Stop').length / b.length : NaN, nPre: a.length ? netOf(a) / a.length : NaN, nPost: b.length ? netOf(b) / b.length : NaN }; });
      J.models[mid].quint[k] = { cuts: qs, q: out };
      o(`| ${lab} (cuts ${qs.map((c) => f1(c, 2)).join(' / ')}) | ${out.map((x) => x.txt).join(' | ')} |`);
    }
    o('');
    // stock-level rank correlation
    const stockRows = allSyms.map((s) => { const a = rows.filter((r) => r.sym === s); return a.length >= 20 ? { s, early: 100 * a.filter((r) => r.reason === 'Stop').length / a.length, netPT: netOf(a) / a.length, f: Object.fromEntries(FEAT.map(([, k]) => [k, median(a.map((r) => r.f[k]).filter(Number.isFinite))])) } : null; }).filter(Boolean);
    o(`Stock level (${stockRows.length} stocks with ≥ 20 record trades): Spearman rank correlation of each stock's median feature with its early-stop rate / net per trade: ` +
      FEAT.map(([lab, k]) => { const a = spearman(stockRows.map((x) => x.f[k]), stockRows.map((x) => x.early)), b = spearman(stockRows.map((x) => x.f[k]), stockRows.map((x) => x.netPT)); return `${lab} ${f1(a.rho, 2)} / ${f1(b.rho, 2)}`; }).join('; ') + '.', '');
    J.models[mid].spearman = Object.fromEntries(FEAT.map(([, k]) => [k, { early: spearman(stockRows.map((x) => x.f[k]), stockRows.map((x) => x.early)).rho, netPT: spearman(stockRows.map((x) => x.f[k]), stockRows.map((x) => x.netPT)).rho }]));
    // named vs universe medians and winners' room
    if (mid === 'ONE') {
      o('## 5. Named stocks against the whole record (ONE)', '', 'Universe = median over every record trade. MAE = deepest close below entry before the +3 ATR target, in ATR, for trades that reached the target (how much room this stock\'s winners needed). Stop room = 3 ATR. Buy & hold = close at the last bar ÷ close at the first record bar (2008-01 or first bar ≥ 260), as a multiple.', '',
        '| Stock | First record trade | Trades | ATR% | Pull | FT | VR | Gap | β | Winners\' median MAE (ATR) | Winners with MAE > 2 ATR | Losers that recovered within 20 bars | Buy & hold × |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|');
      const mae = (r) => { const p = bySym.get(r.sym).p; let lo = 0; const end = r.closeIdx; for (let k = r.openIdx + 1; k <= end; k++) { if (p.H[k] >= r.e + 3 * r.a + 0) { break; } lo = Math.max(lo, (r.e - p.C[k]) / r.a); } return lo; };
      const line = (nm, a) => {
        const win = a.filter((r) => r.targetHit), lo = a.filter((r) => r.pnl <= 0), mf = Object.fromEntries(FEAT.map(([, k]) => [k, median(a.map((r) => r.f[k]).filter(Number.isFinite))]));
        const mm = win.map(mae), st = bySym.get(nm);
        let bh = '—'; if (st) { const p = st.p, i0 = Math.max(260, p.bars.findIndex((b) => b.date >= WF_FROM)); bh = (p.C[p.C.length - 1] / p.C[i0]).toFixed(1); }
        o(`| ${nm} | ${a.length ? a.reduce((m, r) => (r.open < m ? r.open : m), '9999') : '—'} | ${a.length} | ${f1(mf.atrPct)} | ${f1(mf.medPull)} | ${f1(mf.ft, 0)} | ${f1(mf.vr, 2)} | ${f1(mf.gap, 0)} | ${f1(mf.beta, 2)} | ${f1(median(mm), 2)} | ${mm.length ? (100 * mm.filter((x) => x > 2).length / mm.length).toFixed(0) + '%' : '—'} | ${lo.length ? (100 * lo.filter((r) => r.lf.F5).length / lo.length).toFixed(0) + '%' : '—'} | ${bh} |`);
        return { n: a.length, mf, maeMed: median(mm), mae2: mm.length ? mm.filter((x) => x > 2).length / mm.length : NaN, rec: lo.length ? lo.filter((r) => r.lf.F5).length / lo.length : NaN };
      };
      J.named = {};
      for (const s of NAMED) J.named[s] = line(s, rows.filter((r) => r.sym === s));
      J.named.ALL = line('All record', rows);
      o('');
    }
  }
  return J;
}

function stepWf(L, o) {
  const rowsOf = rowsFactory(L), J = { bases: {} };
  o('## 1. Parity and baseline reproduction', ''); J.parity = checkParity(L, rowsOf, o);
  o(`Year cut-offs (prior years only): ` + [2008, 2012, 2016, 2020, 2024, 2026].map((Y) => `${Y}: BO-FT 25/33/40th pct ${f1(L.cuts[Y].ft[25], 0)}/${f1(L.cuts[Y].ft[33.3], 0)}/${f1(L.cuts[Y].ft[40], 0)}% (${L.cuts[Y].ftN} stocks), gap 67th pct ${f1(L.cuts[Y].gap67)}%`).join('; ') + '.', '');
  // whole-record log (information; the walk-forward never reads it)
  o('## 2. Whole-record log of every fixed variant (2008–2026, hindsight, information only; the walk-forward never reads this)', '');
  for (const b of ['O', 'F']) {
    const base = BASE_ID[b], list = [[base, metrics(rec08(rowsOf(base)), WF_FROM)]];
    for (const id of [...SLOTS[b].filter((x) => !x.endsWith(':S6')), ...nbsOf(b)]) list.push([id + (nbsOf(b).includes(id) ? ' (nb)' : ''), metrics(rec08(rowsOf(id)), WF_FROM)]);
    o(`### Base ${base}`, '', '🟢/🔴 vs the base (first row).', ''); tables(o, list);
    J.bases[b] = { log: Object.fromEntries(list.map(([k, m]) => [k, slim(m)])) };
  }
  o('Variant definitions: ' + VARIANTS.map((id) => `${id} = ${describe(id)}`).join('; ') + '.', '');
  // walk-forward per base
  for (const b of ['O', 'F']) {
    const base = BASE_ID[b], picks = YEARS.map((Y) => selectYear9(Y, b, rowsOf));
    const rec = chain(picks.map((p) => ({ Y: p.Y, pick: p.pick })), rowsOf), baseR = rec08(rowsOf(base));
    const mb = metrics(baseR, WF_FROM), mv = metrics(rec, WF_FROM);
    o(`## 3${b === 'O' ? 'a' : 'b'}. Walk-forward on base ${base} (picks from trades CLOSED before each test year; real fills)`, '',
      '| Year | Base train loss/t / net/t / WR / streak / DD | Family bests | S6 | Pick | Pick train loss/t / net/t / WR / streak / DD / CAGR | Qualifying |', '|---|---|---|---|---|---|---|');
    for (const pk of picks) {
      const ps = pk.scores.find((s) => s.slot === pk.pickSlot), B = pk.base;
      o(`| ${pk.Y} | ${sg(B.lossPT, 2)} / ${sg(B.netPT, 2)} / ${B.wr.toFixed(1)}% / ${B.streak} / ${B.dd.toFixed(1)}% | ${Object.values(pk.famBest).join(', ') || '—'} | ${pk.s6 || '—'} | ${pk.fallback ? `none → ${base}` : pk.pick} | ${ps ? `${sg(ps.lossPT, 2)} / ${sg(ps.netPT, 2)} / ${ps.wr.toFixed(1)}% / ${ps.streak} / ${ps.dd.toFixed(1)}% / ${ps.cagr.toFixed(1)}%` : '—'} | ${pk.scores.filter((s) => s.qualifies).length} / ${pk.scores.length} |`);
    }
    o('', 'Why fixed slots failed to qualify (counts per year: loss/t, net/t, total loss, WR, streak, DD, robustness): ' + picks.map((pk) => {
      const B = pk.base, fx = pk.scores.filter((s) => !s.slot.endsWith(':S6')), wrMin = b === 'O' ? B.wr - 3 : B.wr;
      return `${pk.Y} ${[fx.filter((s) => !(s.lossPT > B.lossPT)).length, fx.filter((s) => !(s.netPT > B.netPT)).length, fx.filter((s) => !(s.loss > B.loss)).length, fx.filter((s) => !(s.wr >= wrMin)).length, fx.filter((s) => !(s.streak <= B.streak)).length, fx.filter((s) => !(s.dd >= B.dd)).length, fx.filter((s) => !s.robust).length].join('/')}`;
    }).join('; ') + '.', '');
    // validation
    const split = { e30: groupCheck(rec, baseR, L.e30), e70: groupCheck(rec, baseR, L.sample) }, named = namedCheck(rec, baseR);
    const eq = equalCount(rec, baseR), rnd = randomControl9(L.stocks, L.cuts, rec, picks, 20);
    const rndBase = randomControl9(L.stocks, L.cuts, baseR, YEARS.map((Y) => ({ Y, pick: base })), 20);
    const g = gate9(mb, mv, b === 'O', split, named, rnd, eq);
    o(`### Full metrics (base ${base}; PICK = walk-forward record)`, '');
    const sets = [['A. Whole record 2008–2026 (gate set)', () => true, WF_FROM], ['B. Opened 2020+', (r) => r.open >= CUT, CUT], ['C. EGX30 group', (r) => L.e30.includes(r.sym), WF_FROM],
      ['D. EGX70 sample', (r) => L.sample.includes(r.sym), WF_FROM], ['E. Named six', (r) => NAMED.includes(r.sym), WF_FROM], ['F. Extras only', (r) => L.ext.has(r.sym), WF_FROM]];
    const JS = {};
    for (const [nm, f, from] of sets) { const list = [[base, metrics(baseR.filter(f), from)], ['PICK', metrics(rec.filter(f), from)]]; o(`#### ${nm}`, ''); tables(o, list); JS[nm] = Object.fromEntries(list.map(([k, m]) => [k, slim(m)])); }
    o('### Validation', '',
      `- Split check (total loss / loss per trade / net per trade vs base): EGX30 ${sg(split.e30.a.loss)}% vs ${sg(split.e30.b.loss)}%, ${sg(split.e30.a.lossPT, 2)} vs ${sg(split.e30.b.lossPT, 2)}, ${sg(split.e30.a.netPT, 2)} vs ${sg(split.e30.b.netPT, 2)} → ${yn(split.e30.ok)}; EGX70 sample ${sg(split.e70.a.loss)}% vs ${sg(split.e70.b.loss)}%, ${sg(split.e70.a.lossPT, 2)} vs ${sg(split.e70.b.lossPT, 2)}, ${sg(split.e70.a.netPT, 2)} vs ${sg(split.e70.b.netPT, 2)} → ${yn(split.e70.ok)}.`,
      `- Named stocks (net per trade and total loss vs base): ${named.per.map((x) => `${x.sym} ${x.a.n} tr ${sg(x.a.netPT, 2)} vs ${sg(x.b.netPT, 2)}, loss ${sg(x.a.loss)} vs ${sg(x.b.loss)} ${yn(x.ok)}`).join('; ')}. Improved ${named.nOk}/6; other stocks' net ${sg(named.othersNet)}% vs ${sg(named.othersBase)}% ${yn(named.othersOk)} → ${yn(named.ok)}.`,
      `- Random entry, same stocks (20 seeds, each year's pick exits): mean ${fi(rnd.n)} trades, WR ${rnd.wr.toFixed(1)}%, net/trade ${sg(rnd.netPT, 2)}%, sized ${rnd.cagr.toFixed(2)}% / ${rnd.dd.toFixed(1)}% (CAGR range ${Math.min(...rnd.seeds.map((s) => s.cagr)).toFixed(2)}…${Math.max(...rnd.seeds.map((s) => s.cagr)).toFixed(2)}%) vs PICK shuffle-mean ${mv.shf.cagr.toFixed(2)}%, net/trade ${sg(mv.netPT, 2)}% → needs ≥ ${(rnd.cagr + 1).toFixed(2)}% and > ${sg(rnd.netPT, 2)}%: ${yn(mv.shf.cagr >= rnd.cagr + 1 && mv.netPT > rnd.netPT)}. (Information: the base against its own same-stock random control: base ${mb.shf.cagr.toFixed(2)}% / ${sg(mb.netPT, 2)} vs random ${rndBase.cagr.toFixed(2)}% / ${sg(rndBase.netPT, 2)}.)`,
      `- Equal-count top-trade removal (k = ${eq.k}): sized CAGR PICK ${eq.pick0.toFixed(2)}% vs base ${eq.one0.toFixed(2)}% → after removal ${eq.pickK.toFixed(2)}% vs ${eq.oneK.toFixed(2)}%: **${eq.ok ? 'not flipped' : 'FLIPPED'}** (margin ${eq.margin.toFixed(2)}).`,
      `- Tie-order shuffle (20 seeds): PICK sized CAGR ${mv.shf.cagrMin.toFixed(1)}…${mv.shf.cagrMax.toFixed(1)}% (mean ${mv.shf.cagr.toFixed(2)}), DD ${mv.shf.ddMin.toFixed(1)}…${mv.shf.ddMax.toFixed(1)}% (mean ${mv.shf.dd.toFixed(2)}); base CAGR ${mb.shf.cagrMin.toFixed(1)}…${mb.shf.cagrMax.toFixed(1)}% (mean ${mb.shf.cagr.toFixed(2)}), DD ${mb.shf.ddMin.toFixed(1)}…${mb.shf.ddMax.toFixed(1)}% (mean ${mb.shf.dd.toFixed(2)}).`, '');
    o(`### Gate (base ${base})`, '', `| ${Object.values(RULES9).join(' | ')} | Verdict |`, '|' + '---|'.repeat(9), `| ${Object.keys(RULES9).map((k) => yn(g[k])).join(' | ')} | **${g.verdict}** |`, '',
      `Gate inputs: total loss ${sg(mv.loss)}% vs ${sg(mb.loss)}%; loss/trade ${sg(mv.lossPT, 3)} vs ${sg(mb.lossPT, 3)}; net/trade ${sg(mv.netPT, 3)} vs ${sg(mb.netPT, 3)}; WR ${mv.wr.toFixed(2)}% vs ${mb.wr.toFixed(2)}%; exit-order streak ${mv.streakX} vs ${mb.streakX}; sized CAGR (shuffle mean) ${mv.shf.cagr.toFixed(2)}% vs ${mb.shf.cagr.toFixed(2)}%; sized DD ${mv.shf.dd.toFixed(2)}% vs ${mb.shf.dd.toFixed(2)}%.`, '');
    const sa = streakExit(rec), sb = streakExit(baseR);
    o(`Longest exit-order losing run: PICK ${sa.n} (entries ${sa.from} → ${sa.to}, exits ${sa.closeFrom} → ${sa.closeTo}); base ${sb.n} (entries ${sb.from} → ${sb.to}).`, '');
    J.bases[b] = { ...J.bases[b], picks: picks.map((p) => ({ Y: p.Y, pick: p.pick, slot: p.pickSlot, fallback: p.fallback, famBest: p.famBest, s6: p.s6,
      scores: p.scores.map((s) => ({ slot: s.slot, id: s.id, n: s.n, loss: s.loss, lossPT: s.lossPT, netPT: s.netPT, wr: s.wr, streak: s.streak, dd: s.dd, cagr: s.cagr, robust: s.robust, q: s.qualifies })) })),
      base: slim(mb), rec: slim(mv), sets: JS, split: { e30: { ...split.e30.a, ok: split.e30.ok }, e70: { ...split.e70.a, ok: split.e70.ok } }, named: { nOk: named.nOk, ok: named.ok, per: named.per.map((x) => ({ sym: x.sym, a: x.a, b: x.b, ok: x.ok })), othersNet: named.othersNet, othersBase: named.othersBase },
      eq, rnd: { ...rnd, seeds: rnd.seeds }, rndBase: { n: rndBase.n, cagr: rndBase.cagr, netPT: rndBase.netPT }, gate: g, used: [...new Set(picks.map((p) => p.pick))] };
  }
  return J;
}

// Synthetic-data sanity (skeptic checklist; once per new rule type): every EGX100 stock's bars are shuffled as blocks (each bar's
// open / high / low / close relative to the previous close, with its volume; seed 9500 + stock index), the first price is kept, and
// the ICT context is rebuilt on the shuffled bars (breadth / EGX30 stay real). The bases and the middle value of every family are run
// with their own same-stock random-entry control (seeds 9101..9105). A real model shows no edge here.
export function shuffleBars(bars, seed) {
  const r = rng(seed), rel = [];
  for (let i = 1; i < bars.length; i++) { const c0 = bars[i - 1].close; rel.push([bars[i].open / c0, bars[i].high / c0, bars[i].low / c0, bars[i].close / c0, bars[i].volume]); }
  for (let k = rel.length - 1; k > 0; k--) { const j = Math.floor(r() * (k + 1)); [rel[k], rel[j]] = [rel[j], rel[k]]; }
  const out = [{ ...bars[0] }]; let c = bars[0].close;
  for (let i = 1; i < bars.length; i++) { const [o, h, l, cc, v] = rel[i - 1]; out.push({ time: bars[i].time, date: bars[i].date, open: o * c, high: h * c, low: l * c, close: cc * c, volume: v }); c = cc * c; }
  return out;
}
export function stepSynthetic(L, o) {
  const S = { ...L.U, bars: Object.fromEntries(L.U.symbols.map((s, k) => [s, shuffleBars(L.U.bars[s], 9500 + k)])) }, XS = ctx6(S, L.Mk);
  const stocks = S.symbols.map((s) => ({ sym: s, p: XS.prep[s], ict: XS.ict[s], d: XS.D[s], tr: XS.T[s], bars: S.bars[s], mintick: S.meta[s]?.mintick ?? 0.01, liq: false, IX: L.Mk.IX, valid: (r) => !spansJump(XS.jumps, r) }));
  const cuts = yearCuts(stocks), J = {};
  o('## Synthetic-data sanity (shuffled EGX100 bars; information)', '', '| Model | Trades | WR | Net/trade | Sized CAGR | Random: WR | Random: net/trade | Random: sized CAGR |', '|---|---|---|---|---|---|---|---|');
  for (const id of ['ONE', 'F04L', 'O:S1-1.25', 'O:S2-50', 'O:S3-33.3', 'O:S4-3.5', 'O:S5-10', 'F:S1-1.25', 'F:S2-50', 'F:S3-33.3', 'F:S4-3.5', 'F:S5-10']) {
    const rows = rec08(runAll(stocks, fixedRule(id), cuts)), b = basic(rows), sm = simOf(rows, WF_FROM);
    const rc = randomControl9(stocks, cuts, rows, YEARS.map((Y) => ({ Y, pick: id })), 5);
    o(`| ${id} | ${fi(b.n)} | ${b.wr.toFixed(1)}% | ${sg(b.netPT, 2)}% | ${sm.cagr.toFixed(1)}% | ${rc.wr.toFixed(1)}% | ${sg(rc.netPT, 2)}% | ${rc.cagr.toFixed(1)}% |`);
    J[id] = { n: b.n, wr: b.wr, netPT: b.netPT, cagr: sm.cagr, rnd: { wr: rc.wr, netPT: rc.netPT, cagr: rc.cagr } };
  }
  o('');
  return J;
}

// EXAM entry point (coordinator only): a fixed variant vs its base on the EXAM stocks. Never run by the researcher.
function stepExam(L, o, args) {
  if (!args['confirm-exam']) throw new Error('EXAM is run once by the coordinator: add --confirm-exam');
  const S = loadList(splitExtra(L.extraDir).exam, L.extraDir, L.dataDir), XS = ctx6(S, L.Mk), id = args.model || 'F04L', base = BASE_ID[spec(id).base];
  const st = S.symbols.map((s) => ({ sym: s, p: XS.prep[s], ict: XS.ict[s], d: XS.D[s], tr: XS.T[s], bars: S.bars[s], mintick: S.meta[s]?.mintick ?? 0.01, liq: true, valid: (r) => !spansJump(XS.jumps, r) && liquidAt(S.bars[s], r.openIdx) }));
  const cuts = yearCuts([...L.stocks, ...st]);
  const b = metrics(runAll(st, fixedRule(base), cuts)), v = metrics(runAll(st, fixedRule(id), cuts));
  o(`## EXAM (second look): ${id} vs ${base} on ${S.symbols.length} stocks, real fills, liquid entries`, ''); tables(o, [[base, b], [id, v]]);
  return { b: slim(b), v: slim(v) };
}

function main() {
  const args = parseArgs(), t0 = Date.now(), Lo = [], o = (...s) => Lo.push(...(s.length ? s : ['']));
  const step = args.step || 'parity', L = load(args);
  o(`<!-- r9-stocks.mjs --step ${args.exam ? 'exam' : step} | ${L.U.symbols.length} EGX100 + ${L.E.symbols.length} OPEN extra stocks -->`, '');
  const J = args.exam ? stepExam(L, o, args) : step === 'sample' ? stepSample(L, o) : step === 'parity' ? stepParity(L, o) : step === 'phase-a' ? stepPhaseA(L, o) : step === 'wf' ? stepWf(L, o) : step === 'synthetic' ? stepSynthetic(L, o) : (() => { throw new Error('unknown --step'); })();
  o(`<!-- run time ${((Date.now() - t0) / 1000).toFixed(0)} s -->`);
  const text = Lo.join('\n');
  if (args.out) fs.writeFileSync(args.out, text + '\n');
  if (args.json) fs.writeFileSync(args.json, JSON.stringify(J, null, 1));
  process.stdout.write(text + '\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) main();
