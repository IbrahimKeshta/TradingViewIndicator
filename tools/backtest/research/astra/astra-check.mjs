// Quick information-only check: "GPT-6.3 Astra Indicator" (github.com/roan-maverick/tradingview-indicator-for-GPT-6.3-ASTRA,
// gpt-6.3-astra-indicator.pine copied next to this file) vs One Position (ONE) on EGX daily. Research only; nothing ships.
//
//   node tools/backtest/research/astra/astra-check.mjs --data G:/tradingViewIndicator/data/egx-div --extra G:/tradingViewIndicator/data/egx-div-extra --out f.md --json f.json
//
// ---- Rules fixed BEFORE any result was read --------------------------------------------------------------------------------------
// Data: the round-6 gate set. EGX100 (loadEgx100) + the 96 OPEN extra stocks (splitExtra().open, point-in-time liquid entries);
//   EXAM is never loaded. Trades opened 2008-01-01..2026 are reported; splits: pre-2020 (2008-2019) and 2020+. Every set was seen
//   in earlier rounds: nothing here is out of sample. Trades spanning an unadjusted restructuring are dropped (spansJump).
// Port (1:1 at the script's default inputs, long side only, EGX is long-only):
//   EMA 20/50/200, RSI 14 (OB 75), MACD 12/26/9 histogram, DMI/ADX 14 (trend 20), ATR 14 (Pine ta.atr = RMA, NOT the repo ATR),
//   ATR percentrank over 100 (HIGH_VOL at >= 90), volume SMA 20. Pine seeds EMA/RMA with the SMA of the first `len` values.
//   HTF default "240" is below the daily chart, so htfValid = false and the HTF factor is the neutral 10 points on every bar.
//   longScore = trend(7+7+6) + momentum(RSI>50: 10, or 4 if >= 75; hist>0: 5; hist rising: 5) + DMI(+DI>-DI: 10; and ADX>=20: 10)
//     + volume(bull bar & relVol>=1.5: 20; >=1.0: 12; bull: 6) + HTF 10. shortScore mirrored.
//   regime: HIGH_VOL if ATR pct >= 90, else TREND_UP (close>EMA200, EMA200 rising over 5 bars, ADX>=20), else TREND_DOWN, else RANGE.
//   longSig(i) = longScore crosses up through 70 AND regime != TREND_DOWN AND regime != HIGH_VOL AND NOT shortCond(i).
//   shortCond(i) = shortScore crosses up through 70 AND regime != TREND_UP AND regime != HIGH_VOL.
// A. Astra standalone (long-only). Levels as the script: stop = signal close - 1.5 ATR, T1 = +1.5R (status only, no action),
//   T2 = +3R. Realistic fills as the round-6 gate: entry at the NEXT open, slippage 0.1% (EGX30) / 0.2% per side, 0.30% commission.
//   On each later bar: stop first (low <= stop -> fill at min(open, stop)), then T2 (high >= T2 + max(tick, 0.1%) -> fill at
//   max(open, T2)). A short setup (shortSig) while long closes the long at the next open (the script replaces the trade with the
//   short; long-only = flat). A new long setup while long is ignored. No time cap. One trade per stock at a time; a new setup may
//   fire on the bar a stop/target exit happens (as the script). A trade still open at the data end is dropped. Sizing risk =
//   planned 1.5 ATR / entry. Signals only from bar 260 (as ONE; EMA200 warm-up).
// A-ctl. Random-entry control with Astra's exits: per stock, every flat bar >= 260 enters with probability q_s = (Astra trades on
//   that stock) / (flat bars), same exit rules; 20 seeds. Astra's entries must beat the seed band to show an entry edge.
// B. Astra as a filter on ONE's own trades (ONE = round-6 ONE, r6 fills), state on ONE's signal bar:
//   F1 longScore >= 70; F2 Astra regime allows longs (not TREND_DOWN, not HIGH_VOL); F3 = F1 and F2.
//   Trades are simply removed (no re-entry substitution: an approximation, stated).
//   A filter counts as useful only if ALL hold: kept trades' mean R > dropped trades' mean R in BOTH pre-2020 and 2020+;
//   filtered ONE sized CAGR beats 19 of 20 random-drop seeds (same drop fraction); filtered sized DD not deeper than ONE by > 2 pts.
// Verdict for A: the round-6 gate (gate6) vs ONE on 2008-2026. F-04L is shown for information only.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from '../../egx100-common.mjs';
import { spansJump } from '../../standard-report.mjs';
import { loadEgx100 } from '../../win-loss-search.mjs';
import { slipFor } from '../../one-validate.mjs';
import { liquidAt } from '../../loss-before-target.mjs';
import { splitExtra, CUT } from '../../research-split.mjs';
import { loadList } from '../../rd-breakout.mjs';
import { eqSim } from '../../rd-audit.mjs';
import { mz, HEAD, plain, cmp } from '../../r4-exit-intel.mjs';
import { buildMarket } from '../../r5-hybrid.mjs';
import { ctx6, run6, ONE_M, F04_M, gate6, yearly, RULES6, WF_FROM } from '../../r6-f04.mjs';

const COMM = 0.30, THR = 70;

// ---- Pine primitives -------------------------------------------------------------------------------------------------------------
function smaSeeded(src, len, alpha) { // Pine ema/rma: first value = SMA of the first len valid values
  const out = new Array(src.length).fill(NaN); let start = -1, cnt = 0, sum = 0;
  for (let i = 0; i < src.length; i++) {
    const x = src[i];
    if (start < 0) { if (Number.isFinite(x)) { sum += x; cnt++; if (cnt === len) { start = i; out[i] = sum / len; } } else { sum = 0; cnt = 0; } continue; }
    out[i] = Number.isFinite(x) ? alpha * x + (1 - alpha) * out[i - 1] : out[i - 1];
  }
  return out;
}
export const ema = (s, n) => smaSeeded(s, n, 2 / (n + 1));
export const rma = (s, n) => smaSeeded(s, n, 1 / n);
export function sma(s, n) { const o = new Array(s.length).fill(NaN); let sum = 0; for (let i = 0; i < s.length; i++) { sum += s[i]; if (i >= n) sum -= s[i - n]; if (i >= n - 1) o[i] = sum / n; } return o; }

export function astraSeries(bars) {
  const n = bars.length, O = bars.map((b) => b.open), H = bars.map((b) => b.high), L = bars.map((b) => b.low), C = bars.map((b) => b.close), V = bars.map((b) => b.volume || 0);
  const emaF = ema(C, 20), emaM = ema(C, 50), emaS = ema(C, 200);
  const up = C.map((c, i) => (i ? Math.max(c - C[i - 1], 0) : NaN)), dn = C.map((c, i) => (i ? Math.max(C[i - 1] - c, 0) : NaN));
  const ru = rma(up, 14), rd = rma(dn, 14), rsi = ru.map((u, i) => (rd[i] === 0 ? 100 : u === 0 ? 0 : 100 - 100 / (1 + u / rd[i])));
  const e12 = ema(C, 12), e26 = ema(C, 26), macd = C.map((_, i) => e12[i] - e26[i]), sig = ema(macd, 9), hist = macd.map((m, i) => m - sig[i]);
  const trNa = C.map((_, i) => (i ? Math.max(H[i] - L[i], Math.abs(H[i] - C[i - 1]), Math.abs(L[i] - C[i - 1])) : NaN));
  const trAtr = trNa.map((t, i) => (i ? t : H[0] - L[0]));
  const atr = rma(trAtr, 14);
  const pdm = H.map((h, i) => { if (!i) return NaN; const u = h - H[i - 1], d = L[i - 1] - L[i]; return u > d && u > 0 ? u : 0; });
  const mdm = H.map((h, i) => { if (!i) return NaN; const u = h - H[i - 1], d = L[i - 1] - L[i]; return d > u && d > 0 ? d : 0; });
  const trur = rma(trNa, 14), pr = rma(pdm, 14), mr = rma(mdm, 14);
  const dip = pr.map((x, i) => 100 * x / trur[i]), dim = mr.map((x, i) => 100 * x / trur[i]);
  const adx = rma(dip.map((p, i) => { const s = p + dim[i]; return Math.abs(p - dim[i]) / (s === 0 ? 1 : s); }), 14).map((x) => 100 * x);
  const atrPct = atr.map((a, i) => { if (i < 100 || !Number.isFinite(a)) return NaN; let c = 0; for (let j = 1; j <= 100; j++) if (atr[i - j] <= a) c++; return c; });
  const vAvg = sma(V, 20), relVol = V.map((v, i) => (vAvg[i] > 0 ? v / vAvg[i] : NaN));
  const ls = new Array(n).fill(NaN), ss = new Array(n).fill(NaN), regime = new Array(n).fill('');
  for (let i = 0; i < n; i++) {
    const bull = C[i] > O[i], bear = C[i] < O[i];
    const lT = (emaF[i] > emaM[i] ? 7 : 0) + (emaM[i] > emaS[i] ? 7 : 0) + (C[i] > emaF[i] ? 6 : 0);
    const sT = (emaF[i] < emaM[i] ? 7 : 0) + (emaM[i] < emaS[i] ? 7 : 0) + (C[i] < emaF[i] ? 6 : 0);
    const lM = (rsi[i] > 50 ? (rsi[i] >= 75 ? 4 : 10) : 0) + (hist[i] > 0 ? 5 : 0) + (i && hist[i] > hist[i - 1] ? 5 : 0);
    const sM = (rsi[i] < 50 ? (rsi[i] <= 25 ? 4 : 10) : 0) + (hist[i] < 0 ? 5 : 0) + (i && hist[i] < hist[i - 1] ? 5 : 0);
    const lS = (dip[i] > dim[i] ? 10 : 0) + (dip[i] > dim[i] && adx[i] >= 20 ? 10 : 0);
    const sS = (dim[i] > dip[i] ? 10 : 0) + (dim[i] > dip[i] && adx[i] >= 20 ? 10 : 0);
    const lV = bull && relVol[i] >= 1.5 ? 20 : bull && relVol[i] >= 1.0 ? 12 : bull ? 6 : 0;
    const sV = bear && relVol[i] >= 1.5 ? 20 : bear && relVol[i] >= 1.0 ? 12 : bear ? 6 : 0;
    ls[i] = lT + lM + lS + lV + 10; ss[i] = sT + sM + sS + sV + 10;
    const tUp = C[i] > emaS[i] && i >= 5 && emaS[i] > emaS[i - 5] && adx[i] >= 20, tDn = C[i] < emaS[i] && i >= 5 && emaS[i] < emaS[i - 5] && adx[i] >= 20;
    regime[i] = atrPct[i] >= 90 ? 'HIGH_VOL' : tUp ? 'TREND_UP' : tDn ? 'TREND_DOWN' : 'RANGE';
  }
  const longCond = (i) => i > 0 && ls[i] >= THR && ls[i - 1] < THR && regime[i] !== 'TREND_DOWN' && regime[i] !== 'HIGH_VOL';
  const shortCond = (i) => i > 0 && ss[i] >= THR && ss[i - 1] < THR && regime[i] !== 'TREND_UP' && regime[i] !== 'HIGH_VOL';
  const longSig = ls.map((_, i) => longCond(i) && !shortCond(i)), shortSig = ls.map((_, i) => shortCond(i) && !longCond(i));
  return { O, H, L, C, atr, ls, ss, regime, longSig, shortSig };
}

// ---- A. standalone sim (and the random-entry control with the same exits) -----------------------------------------------------------
export function simAstra(sym, bars, A, opt = {}) {
  const { O, H, L, C, atr } = A, n = C.length, slip = slipFor(sym) / 100, tick = opt.mintick ?? 0.01, rows = [];
  const rnd = opt.rand, q = opt.q ?? 0;
  let i = 260;
  while (i < n - 1) {
    const enter = rnd ? Number.isFinite(atr[i]) && atr[i] / C[i] >= 0.005 && rnd() < q : A.longSig[i];
    if (!enter || !(atr[i] > 0) || !(O[i + 1] > 0)) { i++; continue; }
    const e = O[i + 1], risk = 1.5 * atr[i], stop = C[i] - risk, t2 = C[i] + 3 * risk, t2Hit = t2 + Math.max(tick, 0.001 * t2);
    let x = null;
    for (let j = i + 1; j < n; j++) {
      if (L[j] <= stop) { x = { j, price: Math.min(O[j], stop), reason: 'Stop', next: j }; break; }
      if (H[j] >= t2Hit) { x = { j, price: Math.max(O[j], t2), reason: 'Target 2', next: j }; break; }
      if (A.shortSig[j]) { if (j + 1 < n) x = { j: j + 1, price: O[j + 1], reason: 'Short setup', next: j + 1 }; break; }
    }
    if (!x) break; // open at data end: dropped
    const pnl = 100 * ((x.price * (1 - slip)) / (e * (1 + slip)) - 1) - COMM, stopPct = 100 * risk / e;
    rows.push({ sym, open: bars[i].date, close: bars[x.j].date, t: bars[i].time, pnl, R: pnl / stopPct, stopPct, bars: x.j - i, reason: x.reason, openIdx: i, closeIdx: x.j });
    i = Math.max(x.next, i + 1);
  }
  return rows;
}
function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---- run ---------------------------------------------------------------------------------------------------------------------------
// (round 13: the run is wrapped in runAstraCheck() and only executes when this file is the entry script, so r13-entry-select.mjs can
//  import astraSeries without running the check; the body below is unchanged.)
export function runAstraCheck() {
const args = parseArgs(), Lo = [], o = (...s) => Lo.push(...(s.length ? s : ['']));
const dataDir = args.data || 'G:/tradingViewIndicator/data/egx-div', extraDir = args.extra || 'G:/tradingViewIndicator/data/egx-div-extra';
const U = loadEgx100(dataDir), Mk = buildMarket(U), X = ctx6(U, Mk);
const E = loadList(splitExtra(extraDir).open, extraDir, dataDir), XE = ctx6(E, Mk);
const lists = [[U, X, false], [E, XE, true]];
const AS = {}; for (const [S] of lists) for (const s of S.symbols) AS[s] = astraSeries(S.bars[s]);
const keep = (S, Xs, liq) => (r) => !spansJump(Xs.jumps, r) && (!liq || liquidAt(S.bars[r.sym], r.openIdx));
const win = (r) => r.open >= WF_FROM;
const runAll = (fn) => lists.flatMap(([S, Xs, liq]) => S.symbols.flatMap((s) => fn(S, s)).filter(keep(S, Xs, liq))).filter(win);

const one = lists.flatMap(([S, Xs, liq]) => run6(S, Xs, ONE_M, 'r6', liq)).filter(win);
const f04 = lists.flatMap(([S, Xs, liq]) => run6(S, Xs, F04_M, 'r6', liq)).filter(win);
const ast = runAll((S, s) => simAstra(s, S.bars[s], AS[s], { mintick: S.meta[s]?.mintick ?? 0.01 }));
const pre = (r) => r.open < CUT, post = (r) => r.open >= CUT;
const J = { counts: { egx: U.symbols.length, extra: E.symbols.length, one: one.length, astra: ast.length } };
o(`<!-- astra-check.mjs | ${U.symbols.length} EGX100 + ${E.symbols.length} OPEN extra stocks; trades opened ${WF_FROM}..2026; EXAM not loaded -->`, '');

o('## A. Astra standalone (long-only, defaults, next-open fills) vs ONE', '');
const setsA = [['2008–2026', () => true, WF_FROM], ['Pre-2020 (2008–2019)', pre, WF_FROM], ['2020+', post, CUT], ['Extras only', (r) => E.symbols.includes(r.sym), WF_FROM]];
J.A = {};
for (const [name, f, from] of setsA) {
  const b = mz(one.filter(f), from), v = mz(ast.filter(f), from), w = mz(f04.filter(f), from);
  J.A[name] = { one: b, astra: v, f04l: w };
  o(`### ${name}`, '', ...HEAD('ONE → model'), plain('ONE', b), cmp('ASTRA', b, v), cmp('F-04L (info)', b, w), '');
}
const reasons = ast.reduce((a, r) => ((a[r.reason] = (a[r.reason] || 0) + 1), a), {});
o(`Astra exit reasons: ${Object.entries(reasons).map(([k, v]) => `${k} ${v}`).join('; ')}. Median bars held: ${(() => { const b = ast.map((r) => r.bars).sort((x, y) => x - y); return b[b.length >> 1]; })()}.`, '');
const g = gate6(mz(one, WF_FROM), mz(ast, WF_FROM), yearly(one), yearly(ast));
J.A.gate = g;
o('### Gate (round-6 rules, ASTRA vs ONE, 2008–2026)', '', `| ${Object.values(RULES6).join(' | ')} | Years ok | Verdict |`, '|---|---|---|---|---|---|');
o(`| ${['g1', 'g2', 'g3', 'g4'].map((k) => (g[k] ? '✅' : '❌')).join(' | ')} | ${g.yearsOk}/19 | **${g.verdict}** |`, '');

// A-ctl random entries with Astra's exits
const flatCount = {}; for (const [S] of lists) for (const s of S.symbols) flatCount[s] = Math.max(1, S.bars[s].length - 261);
const perSym = {}; for (const r of ast) perSym[r.sym] = (perSym[r.sym] || 0) + 1;
const ctl = [];
for (let seed = 1; seed <= 20; seed++) {
  const rand = mulberry(seed * 7919);
  const rr = runAll((S, s) => {
    const avgHeld = perSym[s] ? ast.filter((r) => r.sym === s).reduce((a, r) => a + r.bars, 0) / perSym[s] : 0;
    const q = perSym[s] ? perSym[s] / Math.max(1, flatCount[s] - perSym[s] * avgHeld) : 0;
    return q > 0 ? simAstra(s, S.bars[s], AS[s], { mintick: S.meta[s]?.mintick ?? 0.01, rand, q }) : [];
  });
  const m = mz(rr, WF_FROM);
  ctl.push({ seed, n: m.n, wr: m.wr, avgR: m.avgR, net: m.net, cagr: m.sim.cagr, dd: m.sim.dd, streak: m.streak });
}
const ma = mz(ast, WF_FROM);
const band = (k) => { const v = ctl.map((c) => c[k]).sort((a, b) => a - b); return `${v[0].toFixed(2)} … ${v[v.length - 1].toFixed(2)} (median ${v[10].toFixed(2)})`; };
const beat = (k, val) => ctl.filter((c) => c[k] < val).length;
J.ctl = ctl;
o('### Random-entry control (same Astra exits, same per-stock density, 20 seeds)', '',
  '| Metric | ASTRA | Random band (min … max) | Seeds ASTRA beats |', '|---|---|---|---|',
  `| Trades | ${ma.n} | ${band('n')} | — |`, `| WR % | ${ma.wr.toFixed(2)} | ${band('wr')} | ${beat('wr', ma.wr)}/20 |`,
  `| Avg R | ${ma.avgR.toFixed(2)} | ${band('avgR')} | ${beat('avgR', ma.avgR)}/20 |`, `| Net % | ${ma.net.toFixed(0)} | ${band('net')} | ${beat('net', ma.net)}/20 |`,
  `| Sized CAGR % | ${ma.sim.cagr.toFixed(2)} | ${band('cagr')} | ${beat('cagr', ma.sim.cagr)}/20 |`, '');

// ---- B. filter on ONE's entries ---------------------------------------------------------------------------------------------------
o('## B. Astra as a filter on ONE\'s entries (state on ONE\'s signal bar; trades removed, no substitution)', '');
const st = (r) => { const A = AS[r.sym], i = r.openIdx; return { score: A.ls[i], reg: A.regime[i] }; };
const F = { F1: (r) => st(r).score >= THR, F2: (r) => !['TREND_DOWN', 'HIGH_VOL'].includes(st(r).reg), F3: (r) => st(r).score >= THR && !['TREND_DOWN', 'HIGH_VOL'].includes(st(r).reg) };
const desc = { F1: 'long score ≥ 70', F2: 'regime allows longs', F3: 'score ≥ 70 and regime allows' };
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const grp = (rows) => ({ n: rows.length, wr: rows.length ? 100 * rows.filter((r) => r.pnl > 0).length / rows.length : NaN, R: mean(rows.map((r) => r.R)), stop: rows.length ? 100 * rows.filter((r) => r.reason === 'Stop').length / rows.length : NaN, net: rows.reduce((a, r) => a + r.pnl, 0) });
const fmtG = (x) => `${x.n} / ${x.wr.toFixed(1)}% / ${x.R.toFixed(2)} / ${x.stop.toFixed(1)}%`;
J.B = {};
o('Kept vs dropped (trades / WR / mean R / stop-out rate):', '', '| Filter | Period | Kept | Dropped | Kept R > dropped R? |', '|---|---|---|---|---|');
const bOne = mz(one, WF_FROM);
const filtRows = [];
for (const [k, f] of Object.entries(F)) {
  const per = {};
  for (const [pn, pf] of [['pre-2020', pre], ['2020+', post]]) {
    const rows = one.filter(pf), kp = grp(rows.filter(f)), dp = grp(rows.filter((r) => !f(r)));
    per[pn] = { kept: kp, dropped: dp, ok: kp.R > dp.R };
    o(`| ${k} ${desc[k]} | ${pn} | ${fmtG(kp)} | ${fmtG(dp)} | ${kp.R > dp.R ? '✅' : '❌'} |`);
  }
  const kept = one.filter(f), mk = mz(kept, WF_FROM), frac = kept.length / one.length;
  const seeds = []; for (let s = 1; s <= 20; s++) { const rand = mulberry(s * 104729 + 17); seeds.push(mz(one.filter(() => rand() < frac), WF_FROM).sim.cagr); }
  const beats = seeds.filter((c) => c < mk.sim.cagr).length;
  const useful = per['pre-2020'].ok && per['2020+'].ok && beats >= 19 && mk.sim.dd >= bOne.sim.dd - 2;
  J.B[k] = { per, kept: mk, frac, seeds, beats, useful };
  filtRows.push([k, mk, frac, seeds, beats, useful]);
}
o('', '### Filtered ONE vs ONE, 2008–2026', '', ...HEAD('ONE → filtered'), plain('ONE', bOne));
for (const [k, mk] of filtRows) o(cmp(`ONE+${k}`, bOne, mk));
o('', '| Filter | Keeps | Sized CAGR | Random-drop CAGR band (20 seeds) | Beats | Useful (pre-declared rule) |', '|---|---|---|---|---|---|');
for (const [k, mk, frac, seeds, beats, useful] of filtRows) { const s = [...seeds].sort((a, b) => a - b); o(`| ${k} | ${(100 * frac).toFixed(0)}% | ${mk.sim.cagr.toFixed(1)}% | ${s[0].toFixed(1)} … ${s[19].toFixed(1)}% | ${beats}/20 | ${useful ? '✅' : '❌'} |`); }
o('');
// score buckets on ONE's entries (information)
o('ONE trades by Astra long score on the signal bar (information): trades / WR / mean R / stop-out rate', '', '| Score | pre-2020 | 2020+ |', '|---|---|---|');
for (const [lab, f] of [['< 50', (r) => st(r).score < 50], ['50–69', (r) => st(r).score >= 50 && st(r).score < 70], ['≥ 70', (r) => st(r).score >= 70]])
  o(`| ${lab} | ${fmtG(grp(one.filter((r) => pre(r) && f(r))))} | ${fmtG(grp(one.filter((r) => post(r) && f(r))))} |`);
o('');
// ---- INFORMATION, added after the first run was read (no rule above changed; a control bug fix and checks on F1 only) ----------
// 1. Control fix: the first run let random entries fire on suspended/flat bars (ATR ~ 0 -> R ~ 1e9). The control now requires
//    ATR/close >= 0.5% (ONE's own eligibility); Astra's own signals are unchanged.
// 2. F1 checks (skeptic checklist): threshold plateau 60/65/75/80; round-6 gate items and per-year DD for ONE+F1 vs ONE;
//    split by EGX100 / extras.
o('## C. Information (added after the first run): checks on F1', '');
const pl = [];
for (const t of [60, 65, 70, 75, 80]) {
  const per = [pre, post].map((pf) => { const rows = one.filter(pf); return [grp(rows.filter((r) => st(r).score >= t)), grp(rows.filter((r) => st(r).score < t))]; });
  const mk = mz(one.filter((r) => st(r).score >= t), WF_FROM);
  pl.push(`| ≥ ${t} | ${per.map(([k, d]) => `${k.R.toFixed(2)} vs ${d.R.toFixed(2)}`).join(' | ')} | ${mk.n} | ${mk.wr.toFixed(1)}% | ${mk.streak} | ${mk.sim.cagr.toFixed(1)}% / ${mk.sim.dd.toFixed(1)}% |`);
}
o('### Threshold plateau (kept vs dropped mean R; filtered ONE sized)', '', '| Score | pre-2020 R kept vs dropped | 2020+ R kept vs dropped | Trades | WR | Streak | Sized CAGR / DD |', '|---|---|---|---|---|---|---|', ...pl, '');
const f1 = one.filter(F.F1), g1 = gate6(bOne, mz(f1, WF_FROM), yearly(one), yearly(f1)), yo = yearly(one), y1 = yearly(f1);
J.C = { gateF1: g1, yo, y1 };
o('### Round-6 gate items, ONE+F1 vs ONE (information)', '', `| ${Object.values(RULES6).join(' | ')} | Years ok | Verdict |`, '|---|---|---|---|---|---|',
  `| ${['g1', 'g2', 'g3', 'g4'].map((k) => (g1[k] ? '✅' : '❌')).join(' | ')} | ${g1.yearsOk}/19 | ${g1.verdict} |`, '');
o('| Year | ONE ret / DD | ONE+F1 ret / DD |', '|---|---|---|');
for (const Y of Object.keys(yo)) o(`| ${Y} | ${yo[Y].ret.toFixed(1)}% / ${yo[Y].dd.toFixed(1)}% | ${y1[Y].ret.toFixed(1)}% / ${y1[Y].dd.toFixed(1)}% |`);
o('');
for (const [lab, f] of [['EGX100 only', (r) => !E.symbols.includes(r.sym)], ['Extras only', (r) => E.symbols.includes(r.sym)]]) {
  const b = mz(one.filter(f), WF_FROM), v = mz(f1.filter(f), WF_FROM);
  o(`### ${lab}`, '', ...HEAD('ONE → ONE+F1'), plain('ONE', b), cmp('ONE+F1', b, v), '');
}
const text = Lo.join('\n');
if (args.out) fs.writeFileSync(args.out, text + '\n');
if (args.json) fs.writeFileSync(args.json, JSON.stringify(J, null, 1));
process.stdout.write(text + '\n');
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) runAstraCheck();
