// Round 13 "entry selection for ONE" (protocol docs/backtests/2026-12-14-r13-entry-select-protocol.md, commit f7110aa). Research only:
// Pine, ThndrX and the shipped model are not touched. EXAM stocks are never loaded by the researcher.
//
//   node tools/backtest/r13-entry-select.mjs --data <egx-div> --extra <egx-div-extra> --step parity    [--out f.md] [--json f.json] [--cut YYYY-MM-DD]
//   node tools/backtest/r13-entry-select.mjs --data <egx-div> --extra <egx-div-extra> --step log       [--out f.md] [--json f.json]
//   node tools/backtest/r13-entry-select.mjs --data <egx-div> --extra <egx-div-extra> --step wf        [--out f.md] [--json f.json] [--cut YYYY-MM-DD]
//   node tools/backtest/r13-entry-select.mjs --data <egx-div> --extra <egx-div-extra> --step synthetic [--out f.md] [--json f.json]
//   node tools/backtest/r13-entry-select.mjs ... --exam --confirm-exam --model <id>   # coordinator only; never run by the researcher
//   --cut YYYY-MM-DD truncates every bar series (stocks, EGX30, EGX70) at that date before anything is computed (truncation test).
//
// ---- Operational definitions, written and committed before any round-13 variant was run -----------------------------------------
// Universe, record, fills: rounds 6-12 unchanged (r6-f04.mjs / r9-stocks.mjs / r12-one-loss.mjs headers). EGX100 + the 96 OPEN extras
//   (point-in-time liquid entries, liquidAt at the row's openIdx); EGX30 from EGX100/_EGX30.csv. Signal = ONE's (r9 signalAt: BO > PB >
//   TR, ATR/close >= 0.5%, volume, next open > 0). Slippage 0.1% EGX30 / 0.2% others per side, commission 0.30% per round trip. A trade
//   spanning an unadjusted restructuring, or still open at the data end, is dropped. Record = rows with open date 2008-01-01..2026-12-31.
//   a = ATR14 at the SIGNAL bar i (the repo ATR: 14-bar SMA of true range, p.atr).
// Exits = ONE's, through r12 exit12 with ONE_K (1/3 at +3 ATR when the high clears it by max(tick, 0.1%); stop line = fill - 3a on the
//   close; after the target the SMA20 close exit from anchor+4; cap = close of anchor+120), anchored at the decision bar (see W).
// Simulator (simStock13, per stock, sequential; ONE's per-stock busy logic re-run with the filter, never a post-hoc deletion):
//   for each free bar i (i > busy) with a ONE signal:
//   1. S / B skip test (pairs: both must pass). Fails -> the signal is not taken and the stock STAYS FREE (bar i+1 may signal).
//      S-t: skip if Astra longScore(i) < t (astraSeries imported from research/astra/astra-check.mjs: script defaults, causal, bars <= i).
//      B-q: skip if beta(i) >= cut(Y, q) (r10 betaAt / cuts10: 250-bar beta to EGX30 at bar i; cut = q-th percentile of each universe
//      stock's beta at its last bar before Y-01-01, Y = the signal year; prior years only). NaN beta or cut never skips.
//   2. W-n-x (no-pullback confirmation): the stock is PENDING (busy) on bars i+1 .. i+n; ONE signals there are ignored. Decision at the
//      close of bar dec = i+n: pass iff every low L[k] > C[i] - x*a for k in i+1..dec ("stayed above", as round-12 Phase A). Pass ->
//      entry at the open of dec+1 (fill ef = O[dec+1]); fail -> no trade, the stock is free from dec+1. Not enough bars -> no trade.
//      Stop = ef - 3a, target = ef + 3a, SMA20 exit from dec+4, cap dec+120 (ONE's exits from the fill; anchor = dec). Without W the
//      anchor is i and ef = O[i+1] (ONE exactly).
//   Row: open / t / openIdx = the anchor bar (the bar whose close decides the order; ONE: the signal bar); sigIdx / sigDate = the signal
//   bar; stopPct = 100 x 3a / ef; R = pnl / stopPct; pnl as ONE (one leg, weight 1). The stock is busy until the exit bar.
// Variants (protocol "Families"; 24 concrete selectable variants <= the cap of 30, every one logged):
//   S60 S65 S70 S75 S80 | B70 B80 B90 | W3-0.5 W3-1 W5-0.5 W5-1 |
//   S60+B80 S65+B80 S70+B80 S75+B80 S80+B80 S70+B70 S70+B90 | S70+W3-0.5 S70+W3-1 S70+W5-0.5 S70+W5-1 | B80+W5-0.5.
// Neighbours (robustness): S adjacent thresholds (S60 [S65], S65 [S60, S70] ... S80 [S75]); B adjacent percentiles (B70 [B80],
//   B80 [B70, B90], B90 [B80]); W the same wait with the other depth and the same depth with the other wait (W3-0.5 [W3-1, W5-0.5]...).
//   Pairs: (i) every DECLARED pair obtained by moving one component one step (e.g. S70+B80 -> S65+B80, S75+B80, S70+B70, S70+B90), and
//   (ii) every single-family neighbour of each component (S70+B80 -> S65, S75, B70, B90). Undeclared pair neighbours (e.g. S65+W3-0.5)
//   are not run (cap); (ii) stands in for them. B80+W5-0.5 has no declared pair neighbour, so it is judged on B70, B90, W5-1, W3-0.5.
// By-construction exclusions (round-12 review M1): none. Every slot changes which signals are taken (S/B) or the entry and its levels
//   (W), so WR, median win, streak, loss and loss per trade can move either way; every slot has >= 1 neighbour. Note (fewer-trades
//   illusion): a skip filter tends to shrink TOTAL loss just by trading less; the per-trade lines and the sized book are the honest test.
// Selection (per test year Y; training rows = trades CLOSED before Y-01-01, from 2001, combined universe; sized = eqSim12 1% risk / 10
//   slots / 1x from 2001-01-01, mean of 20 tie orders (seeds 9001..9020)). qualifies(v) vs ONE on the same window: WR >= ONE's;
//   entry-order streak <= ONE's; median win >= ONE's - 0.5 pt; total loss smaller (strictly) AND loss per trade smaller (strictly);
//   net per trade higher (strictly); sized DD not deeper; v's sized CAGR > ONE's AND every neighbour's sized CAGR > ONE's. Score = sized
//   CAGR; pick = the highest-scoring qualifying slot (ties: earlier slot in the order above). None -> ONE. 2008 IS FORCED TO ONE.
// Record: r6 chain() (year Y takes pick(Y)'s trades whose open/anchor date is in Y; a stock still busy with the previous record trade is
//   skipped).
// Controls (R, not selectable). Tallies from the variant's own full-history run, per stock-year of the SIGNAL bar: the S/B pass share
//   (signals passing / signals tested) and the W pass share (waits passing / waits). Control run = the same simulator and busy logic
//   with the S/B test replaced by a coin with the S/B pass share and/or the W pullback test replaced by a coin with the W pass share
//   (waiting n bars as W does). A stock-year the variant never tested uses the variant's overall share. Coin streams: rng(130000 +
//   1000 x seed + stock index), seeds 1..20. Mode 'all' replaces every test (matched random skip + W coin); mode 'w' replaces only the
//   W test (the W coin control). Each control row set is chained with the same picks (ONE years stay ONE).
// Gate (record vs ONE's record, 2008-2026; sized = shuffle mean of 20 tie orders for both):
//   1 net: sized CAGR higher (labelled 'tie' when the gain is <= 3 pts) AND net per trade higher;
//   2 losses: total loss, loss per trade and average loser smaller (strictly);
//   3 drawdown: sized DD shallower (shuffle mean) AND per-year sized DD (trades opened that year, start 1.0) >= ONE's - 2 in >= 15/19;
//   4 keep: WR >= ONE's; entry- and exit-order streak <= ONE's; median win >= ONE's - 0.5 pt;
//   5 both periods (opened < 2020 / >= 2020) each keep items 2 and 4, WR may dip <= 1 pt below ONE's in at most one period;
//   6 controls: the record beats its mode-'all' control on sized CAGR AND on loss per trade in >= 18/20 seeds, and (if any pick has W)
//     its mode-'w' control likewise; equal-count removal (k = ceil(5% x the larger count) best trades from each) keeps PICK's sized-CAGR
//     lead (PICK > ONE after removal); double costs (0.60%, 2x slippage, same picks) reported, 'cost-fragile' if an item 1-5 fails only
//     there;
//   7 robustness: every picked year's pick passed its neighbours in its window.
//   PASS = 1-7. PROMISING = 2 and 4 hold and every missed item among 1, 3, 5, 6, 7 is missed by the protocol's small margin:
//   1 CAGR >= ONE's - 1 pt with net per trade still higher; 3 DD >= ONE's - 1 pt and >= 13 years; 6 >= 16/20 seeds (equal count must
//   hold); 7 at most 2 picked years without passing neighbours; 5 has no stated margin, so a miss there is not small. Else FAIL.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from './egx100-common.mjs';
import { spansJump } from './standard-report.mjs';
import { slipFor, rng } from './one-validate.mjs';
import { liquidAt } from './loss-before-target.mjs';
import { splitExtra, CUT } from './research-split.mjs';
import { loadList } from './rd-breakout.mjs';
import { loadEgx100 } from './win-loss-search.mjs';
import { buildMarket, streakAt } from './r5-hybrid.mjs';
import { ctx6, run6, ONE_M, chain, trainRows, parity, YEARS, WF_FROM, TRAIN_FROM } from './r6-f04.mjs';
import { stocksOf } from './r7-f04.mjs';
import { streakExit } from './r8-f04.mjs';
import { tables, slim, basic, rec08, signalAt, shuffleBars, metrics } from './r9-stocks.mjs';
import { betaAt, cuts10 } from './r10-beta.mjs';
import { exit12, ONE_K, metrics12, shuf12, yearly12 } from './r12-one-loss.mjs';
import { astraSeries } from './research/astra/astra-check.mjs';

export const CAP = 30;
export const COMM = 0.30;
export const ONE_KN = Object.freeze({ s: null, b: null, w: null });
const K = (x) => Object.freeze({ ...ONE_KN, ...x });
const S_T = [60, 65, 70, 75, 80], B_Q = [70, 80, 90], W_N = [3, 5], W_X = [0.5, 1];
const wid = (n, x) => `W${n}-${x}`;
export const FIXED = {};
for (const t of S_T) FIXED[`S${t}`] = K({ s: t });
for (const q of B_Q) FIXED[`B${q}`] = K({ b: q });
for (const n of W_N) for (const x of W_X) FIXED[wid(n, x)] = K({ w: { n, x } });
for (const t of S_T) FIXED[`S${t}+B80`] = K({ s: t, b: 80 });
FIXED['S70+B70'] = K({ s: 70, b: 70 }); FIXED['S70+B90'] = K({ s: 70, b: 90 });
for (const n of W_N) for (const x of W_X) FIXED[`S70+${wid(n, x)}`] = K({ s: 70, w: { n, x } });
FIXED['B80+W5-0.5'] = K({ b: 80, w: { n: 5, x: 0.5 } });
export const SLOTS = Object.keys(FIXED);
if (SLOTS.length > CAP) throw new Error('variant cap exceeded');
export const famOf = (id) => (id === 'ONE' ? 'ONE' : id.includes('+') ? 'X' : id[0]);
// single-component neighbours
function nb1(c) {
  const adj = (arr, v, f) => { const k = arr.indexOf(v); return [arr[k - 1], arr[k + 1]].filter((x) => x != null).map(f); };
  if (c[0] === 'S') return adj(S_T, +c.slice(1), (t) => `S${t}`);
  if (c[0] === 'B') return adj(B_Q, +c.slice(1), (q) => `B${q}`);
  if (c[0] === 'W') { const [n, x] = c.slice(1).split('-').map(Number); return [wid(n, W_X.find((y) => y !== x)), wid(W_N.find((y) => y !== n), x)]; }
  throw new Error('unknown component ' + c);
}
export function neighbours(id) {
  if (id === 'ONE') return [];
  const comps = id.split('+');
  if (comps.length === 1) return nb1(id);
  const out = [];
  comps.forEach((c, k) => { for (const c2 of nb1(c)) { const p = [...comps]; p[k] = c2; const pid = p.join('+'); if (FIXED[pid] && !out.includes(pid)) out.push(pid); } });
  for (const c of comps) for (const c2 of nb1(c)) if (!out.includes(c2)) out.push(c2);
  return out.filter((x) => x !== id);
}
export function knobsOf(id) { if (id === 'ONE') return ONE_KN; const k = FIXED[id]; if (!k) throw new Error('unknown variant ' + id); return k; }
export function describe(id) {
  if (id === 'ONE') return 'ONE (next-open entry, 1/3 at +3 ATR, SMA20 runner, 3-ATR stop, cap 120)';
  const k = knobsOf(id), s = [];
  if (k.s != null) s.push(`skip if Astra long score < ${k.s}`);
  if (k.b != null) s.push(`skip if beta ≥ prior-year ${k.b}th pct`);
  if (k.w) s.push(`wait ${k.w.n} bars; enter next open only if no low ≤ signal close − ${k.w.x} ATR`);
  return s.join('; ');
}
export const keyOfKnobs = (k) => JSON.stringify(k);

// ---- simulator ---------------------------------------------------------------------------------------------------------------------
export function filterOk(st, kn, i) {
  if (kn.s != null && !(st.astra.ls[i] >= kn.s)) return false;
  if (kn.b != null) { const Y = +st.p.bars[i].date.slice(0, 4), cut = st.C10?.[Y]?.beta?.[kn.b], v = betaAt(st, i); if (Number.isFinite(v) && Number.isFinite(cut) && v >= cut) return false; }
  return true;
}
export function wPass(p, i, n, x) { const lim = p.C[i] - x * p.atr[i]; for (let k = i + 1; k <= i + n; k++) if (!(p.L[k] > lim)) return false; return true; }
const bump = (m, key, ok) => { const t = m.get(key) || { ev: 0, pass: 0 }; t.ev++; if (ok) t.pass++; m.set(key, t); };
// opt.cost { comm, slipMul }; opt.tally { sb: Map, w: Map } accumulates the pass shares; opt.coin { r: rand, mode: 'all' | 'w', sb(key), w(key) }
export function simStock13(st, kn, opt = {}) {
  const p = st.p, C = p.C, O = p.O, n = C.length, rows = [], tick = st.mintick ?? 0.01, buf = (x) => x + Math.max(tick, 0.001 * x);
  const comm = opt.cost?.comm ?? COMM, slip = (slipFor(st.sym) / 100) * (opt.cost?.slipMul ?? 1), T = opt.tally, coin = opt.coin;
  const hasSB = kn.s != null || kn.b != null;
  let busy = -1;
  for (let i = 260; i < n - 2; i++) {
    if (i <= busy) continue;
    const src = signalAt(p, st.ict, i);
    if (!src) continue;
    const key = st.sym + '|' + p.bars[i].date.slice(0, 4);
    if (hasSB) {
      const ok = coin && coin.mode === 'all' ? coin.r() < coin.sb(key) : filterOk(st, kn, i);
      if (T) bump(T.sb, key, ok);
      if (!ok) continue;
    }
    const a = p.atr[i];
    let i0 = i;
    if (kn.w) {
      const dec = i + kn.w.n;
      if (dec + 1 >= n) { busy = n; continue; }
      const ok = coin ? coin.r() < coin.w(key) : wPass(p, i, kn.w.n, kn.w.x);
      if (T) bump(T.w, key, ok);
      if (!ok || !(O[dec + 1] > 0)) { busy = dec; continue; }
      i0 = dec;
    }
    const kb = i0 + 1, ef = O[kb];
    const x = exit12(p, st.d, i0, kb, ef, true, ef, a, ONE_K, 1, buf);
    if (!x) continue;
    busy = x.j;
    const l = x.legs[0], pnl = 100 * ((l.val * (1 - slip)) / (ef * (1 + slip)) - 1) - comm, stopPct = 100 * 3 * a / ef;
    rows.push({ sym: st.sym, open: p.bars[i0].date, close: p.bars[x.j].date, t: p.bars[i0].time, pnl, R: pnl / stopPct, stopPct, bars: x.j - i0, src,
      reason: x.reason, targetHit: x.act >= 0, openIdx: i0, closeIdx: x.j, entryIdx: kb, sigIdx: i, sigDate: p.bars[i].date, e: ef, e1: ef, a, act: x.act, dep: 1 });
  }
  return rows;
}
export function runAll13(stocks, kn, opt = {}) {
  const out = [];
  stocks.forEach((st, k) => {
    const coin = opt.coinOf ? opt.coinOf(st, k) : null;
    for (const r of simStock13(st, kn, { cost: opt.cost, tally: opt.tally, coin })) if (st.valid(r)) out.push(r);
  });
  return out;
}
// coin factory from a variant's tallies
export function coinOf(tally, seed, mode) {
  const share = (m) => { let e = 0, q = 0; for (const t of m.values()) { e += t.ev; q += t.pass; } return e ? q / e : 1; };
  const gs = share(tally.sb), gw = share(tally.w);
  const look = (m, g) => (key) => { const t = m.get(key); return t && t.ev ? t.pass / t.ev : g; };
  return (st, k) => ({ r: rng(130000 + 1000 * seed + k), mode, sb: look(tally.sb, gs), w: look(tally.w, gw) });
}

// ---- metrics and selection ---------------------------------------------------------------------------------------------------------
const median = (a) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export function wstats13(rows, from) {
  const b = basic(rows), W = rows.filter((r) => r.pnl > 0).map((r) => r.pnl), sh = rows.length ? shuf12(rows, from) : { cagr: 0, dd: 0 };
  return { n: b.n, wr: b.wr, loss: b.loss, lossPT: b.lossPT, net: b.net, netPT: b.netPT, medWin: median(W), streak: streakAt(rows).n, cagr: sh.cagr, dd: sh.dd };
}
export const WHY = ['WR', 'streak', 'medWin', 'loss', 'lossPT', 'netPT', 'DD', 'CAGR', 'nb'];
export function selectWin13(trainOf, from, { forceOne = false, slots = SLOTS } = {}) {
  const cache = new Map();
  const sc = (id) => { if (!cache.has(id)) cache.set(id, { id, ...wstats13(trainOf(id), from) }); return cache.get(id); };
  const one = sc('ONE');
  const tests = (s) => ({ WR: s.wr >= one.wr, streak: s.streak <= one.streak, medWin: s.medWin >= one.medWin - 0.5, loss: s.loss > one.loss, lossPT: s.lossPT > one.lossPT,
    netPT: s.netPT > one.netPT, DD: s.dd >= one.dd, CAGR: s.cagr > one.cagr });
  const scores = slots.map((id) => {
    const s = sc(id), t = tests(s), nb = neighbours(id).map((x) => ({ id: x, ok: sc(x).n > 0 && sc(x).cagr > one.cagr }));
    const why = WHY.filter((w) => (w === 'nb' ? !nb.every((x) => x.ok) : !t[w]));
    return { slot: id, ...s, nb, qualifies: s.n > 0 && !why.length, why };
  });
  const top = scores.filter((s) => s.qualifies).reduce((x, s) => (!x || s.cagr > x.cagr ? s : x), null);
  const pick = forceOne ? null : top;
  return { one, scores, pick: pick ? pick.id : 'ONE', fallback: !pick, forced: forceOne, wouldPick: top ? top.id : 'ONE', nbOnly: [...cache.keys()].filter((x) => x !== 'ONE' && !slots.includes(x)) };
}
export const selectYear13 = (Y, rowsOf) => ({ Y, ...selectWin13((id) => trainRows(rowsOf(id), Y), TRAIN_FROM, { forceOne: Y === 2008 }) });

// ---- gate -------------------------------------------------------------------------------------------------------------------------------
const g2of = (v, b) => v.loss > b.loss && v.lossPT > b.lossPT && v.avgLoss > b.avgLoss;
const g4of = (v, b, wrTol = 0) => v.wr >= b.wr - wrTol && v.streakE <= b.streakE && v.streakX <= b.streakX && v.medWin >= b.medWin - 0.5;
export function equalCount13(pick, one, from = WF_FROM) {
  const k = Math.ceil(0.05 * Math.max(pick.length, one.length));
  const drop = (rows) => { const cut = new Set([...rows].sort((a, b) => b.pnl - a.pnl).slice(0, k)); return rows.filter((r) => !cut.has(r)); };
  const p0 = shuf12(pick, from).cagr, o0 = shuf12(one, from).cagr, pk = drop(pick), ok = drop(one), p1 = shuf12(pk, from).cagr, o1 = shuf12(ok, from).cagr;
  return { k, pick0: p0, one0: o0, pickK: p1, oneK: o1, netPickK: basic(pk).net, netOneK: basic(ok).net, ok: p1 > o1 };
}
// ctl: [{ mode, seeds: [{ cagr, lossPT }] , beatC, beatL }]; v = PICK metrics12 (shf)
export function ctlVerdict(v, ctl) {
  const per = ctl.map((c) => ({ ...c, beatC: c.seeds.filter((s) => v.shf.cagr > s.cagr).length, beatL: c.seeds.filter((s) => v.lossPT > s.lossPT).length }));
  return { per, ok: per.every((c) => c.beatC >= 18 && c.beatL >= 18), small: per.every((c) => c.beatC >= 16 && c.beatL >= 16) };
}
export const RULES13 = { g1: '1 CAGR ↑, net/t ↑', g2: '2 loss, loss/t, avg loser ↓', g3: '3 DD shallower, ≥15/19 yrs', g4: '4 WR, streaks, med win', g5: '5 both periods keep 2+4', g6: '6 controls', g7: '7 robust' };
export function gate13(b, v, yb, yv, sp, cv, eq, robustBad) {
  const yearsOk = YEARS.filter((Y) => yv[Y].dd >= yb[Y].dd - 2).length;
  const dC = v.shf.cagr - b.shf.cagr, dD = v.shf.dd - b.shf.dd;
  const per = ['pre', 'post'].map((k) => ({ k, g2: g2of(sp[k][1], sp[k][0]), g4: g4of(sp[k][1], sp[k][0], 1), dip: sp[k][1].wr < sp[k][0].wr }));
  const g = {
    g1: dC > 0 && v.netPT > b.netPT,
    g2: g2of(v, b),
    g3: dD > 0 && yearsOk >= 15,
    g4: g4of(v, b),
    g5: per.every((x) => x.g2 && x.g4) && per.filter((x) => x.dip).length <= 1,
    g6: cv ? cv.ok && eq.ok : null,
    g7: robustBad === 0,
    yearsOk, dC, dD, per,
    cagrLabel: dC > 3 ? 'higher' : dC > 0 ? 'higher, inside the ±3 pt tie-order noise (tie)' : dC >= -3 ? 'lower, inside the ±3 pt noise (tie)' : 'lower',
    ddLabel: dD > 3 ? 'shallower' : dD > 0 ? 'shallower, inside the ±3 pt noise (tie)' : dD >= -3 ? 'deeper, inside the ±3 pt noise (tie)' : 'deeper',
  };
  const s1 = g.g1 || (dC >= -1 && v.netPT > b.netPT), s3 = g.g3 || (dD >= -1 && yearsOk >= 13), s5 = g.g5;
  const s6 = g.g6 === null || g.g6 || (cv.small && eq.ok), s7 = g.g7 || robustBad <= 2;
  const keys = ['g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7'].filter((k) => g[k] !== null);
  g.verdict = keys.every((k) => g[k]) ? 'PASS' : g.g2 && g.g4 && s1 && s3 && s5 && s6 && s7 ? 'PROMISING' : 'FAIL';
  g.miss = keys.filter((k) => !g[k]);
  return g;
}

// ---- formatting -----------------------------------------------------------------------------------------------------------------------
const fi = (x) => Math.round(x).toLocaleString('en-US');
const sg = (x, d = 0) => (!Number.isFinite(x) ? '—' : (x >= 0 ? '+' : '−') + (d ? Math.abs(x).toFixed(d) : fi(Math.abs(x))));
const pc = (x, d = 0) => (Number.isFinite(x) ? x.toFixed(d) + '%' : '—');
const yn = (x) => (x === null ? '—' : x ? '✅' : '❌');
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);

// ---- loading ------------------------------------------------------------------------------------------------------------------------
function truncSet(S, cut) {
  if (!cut) return S;
  const bars = {}, symbols = [];
  for (const s of S.symbols) { const b = S.bars[s].filter((x) => x.date <= cut); if (b.length >= 30) { bars[s] = b; symbols.push(s); } }
  const indexBars = Object.fromEntries(Object.entries(S.indexBars || {}).map(([k, v]) => [k, v.filter((x) => x.date <= cut)]));
  return { ...S, symbols, bars, indexBars };
}
export function load13(args) {
  const dataDir = path.resolve(args.data || 'data/egx-div'), extraDir = path.resolve(args.extra || path.join(path.dirname(dataDir), 'egx-div-extra'));
  const cut = typeof args.cut === 'string' ? args.cut : null;
  const U = truncSet(loadEgx100(dataDir), cut), Mk = buildMarket(U), X = ctx6(U, Mk);
  const E = truncSet(loadList(splitExtra(extraDir).open, extraDir, dataDir), cut), XE = ctx6(E, Mk);
  const both = U.symbols.filter((s) => E.symbols.includes(s)); if (both.length) throw new Error('EGX100 and extras overlap: ' + both);
  const L = { U, X, E, XE, Mk, dataDir, extraDir, cut };
  L.stocks = stocksOf(L);
  for (const st of L.stocks) {
    st.IX = Mk.IX; st.BR = Mk.BR;
    if (st.p.C.length !== st.bars.length) throw new Error('prep / bars length mismatch ' + st.sym);
    st.astra = astraSeries(st.bars);
  }
  const C10 = cuts10(L.stocks); for (const st of L.stocks) st.C10 = C10;
  L.C10 = C10; L.bySym = new Map(L.stocks.map((s) => [s.sym, s]));
  return L;
}
function rowsFactory(L, cost = null) {
  const cache = new Map(), tallies = new Map(), ctl = new Map();
  const rowsOf = (id) => {
    if (!cache.has(id)) { const T = { sb: new Map(), w: new Map() }; cache.set(id, runAll13(L.stocks, knobsOf(id), { cost, tally: T })); tallies.set(id, T); }
    return cache.get(id);
  };
  const tallyOf = (id) => { rowsOf(id); return tallies.get(id); };
  const ctlRows = (id, seed, mode) => {
    const key = `${id}|${seed}|${mode}`;
    if (!ctl.has(key)) {
      const kn = knobsOf(id);
      ctl.set(key, id === 'ONE' || (mode === 'w' && !kn.w) ? rowsOf(id) : runAll13(L.stocks, kn, { cost, coinOf: coinOf(tallyOf(id), seed, mode) }));
    }
    return ctl.get(key);
  };
  return { rowsOf, tallyOf, ctlRows, computed: () => cache.size };
}
const sumT = (m) => { let ev = 0, pass = 0; for (const t of m.values()) { ev += t.ev; pass += t.pass; } return { ev, pass, share: ev ? 100 * pass / ev : NaN }; };

// ---- parity ----------------------------------------------------------------------------------------------------------------------------
function checkParity(L, rowsOf, o) {
  const one6 = [...run6(L.U, L.X, ONE_M, 'r6'), ...run6(L.E, L.XE, ONE_M, 'r6', true)], mine = rowsOf('ONE'), dif = parity(one6, mine);
  o(`- Parity: r13 engine at the base setting (no S / B / W) ${fi(mine.length)} trades vs round-6 run6(ONE_M, 'r6') ${fi(one6.length)} trades (EGX100 + 96 OPEN extras, all years): ${dif} differ: **${dif ? 'DIFFERENT' : 'identical'}**.`);
  if (dif) throw new Error('ONE parity failed');
  const one = metrics12(rec08(mine), WF_FROM);
  o('- Published (rounds 6–12, 2008–2026 record, real fills): ONE 4,263 trades, net +21,522%, total loss −22,814%, entry-order streak 16, sized 14.7% / −31.1% (alphabetical ties); round-12 shuffle mean 13.38% / −36.71%.',
    `- Here: ONE ${fi(one.n)} trades, WR ${one.wr.toFixed(2)}%, net ${sg(one.net)}%, total loss ${sg(one.loss)}%, entry-order streak ${one.streakE}, exit-order streak ${one.streakX}, sized ${one.sim.cagr.toFixed(2)}% / ${one.sim.dd.toFixed(2)}% (alphabetical ties), shuffle mean ${one.shf.cagr.toFixed(2)}% / ${one.shf.dd.toFixed(2)}%.`, '');
  return { n6: one6.length, n: mine.length, dif, one: slim(one) };
}
// Astra score parity with astra-check.mjs's own output ("Threshold plateau": ONE trades opened 2008+ kept at each threshold). The data
// folder gains a bar every trading day (forward scan), so the reference is astra-check re-run on the SAME data (--astra-ref <its .md>,
// default docs/backtests/r13/astra-check-rerun-2026-12-14.md). The 2026-12-13 file (one data day earlier) is shown for information.
export const ASTRA_SAVED_1213 = { 60: 3686, 65: 3469, 70: 2938, 75: 2440, 80: 1807 };
export function readAstraRef(file) {
  const txt = fs.readFileSync(file, 'utf8'), out = {};
  for (const m of txt.matchAll(/^\| ≥ (\d+) \| [^|]+\| [^|]+\| (\d+) \|/gm)) out[+m[1]] = +m[2];
  return out;
}
function astraParity(L, o) {
  const one = [...run6(L.U, L.X, ONE_M, 'r6'), ...run6(L.E, L.XE, ONE_M, 'r6', true)].filter((r) => r.open >= WF_FROM);
  const cnt = Object.fromEntries(S_T.map((t) => [t, one.filter((r) => L.bySym.get(r.sym).astra.ls[r.openIdx] >= t).length]));
  const refFile = L.astraRef, ref = readAstraRef(refFile), ok = S_T.every((t) => cnt[t] === ref[t]);
  o(`- Astra score parity (astraSeries imported from research/astra/astra-check.mjs): ONE trades opened 2008+ (${fi(one.length)}, as astra-check) with long score ≥ t: ${S_T.map((t) => `${t}: ${cnt[t]} (astra-check ${ref[t]})`).join('; ')} → **${ok ? 'identical' : 'DIFFERENT'}** (reference: astra-check.mjs re-run on the same data, ${path.basename(refFile)}). The 2026-12-13 file, one data day earlier: ${S_T.map((t) => ASTRA_SAVED_1213[t]).join(' / ')}.`, '');
  if (!ok) throw new Error('Astra parity failed: ' + JSON.stringify({ n: one.length, cnt, ref }));
  return { n: one.length, cnt, ref, ok };
}
function stepParity(L, o) {
  const F = rowsFactory(L); o('## Parity and baseline reproduction', '');
  const J = { parity: checkParity(L, F.rowsOf, o) };
  if (!L.cut) J.astra = astraParity(L, o);
  return J;
}

// ---- controls -------------------------------------------------------------------------------------------------------------------------
// one variant (whole record) vs its controls: per seed shuffle-mean CAGR and loss per trade
function variantControl(F, id, mode, seeds = 20) {
  const out = [];
  for (let s = 1; s <= seeds; s++) { const r = rec08(F.ctlRows(id, s, mode)), b = basic(r), sh = shuf12(r, WF_FROM); out.push({ seed: s, n: b.n, wr: b.wr, lossPT: b.lossPT, netPT: b.netPT, loss: b.loss, cagr: sh.cagr, dd: sh.dd }); }
  return out;
}
function recordControl(F, picks, mode, seeds = 20) {
  const out = [];
  for (let s = 1; s <= seeds; s++) {
    const rec = chain(picks.map((p) => ({ Y: p.Y, pick: p.pick })), (id) => F.ctlRows(id, s, mode)), b = basic(rec), sh = shuf12(rec, WF_FROM);
    out.push({ seed: s, n: b.n, wr: b.wr, lossPT: b.lossPT, netPT: b.netPT, loss: b.loss, cagr: sh.cagr, dd: sh.dd });
  }
  return out;
}
const band = (a, k, d = 2) => `${Math.min(...a.map((x) => x[k])).toFixed(d)} … ${Math.max(...a.map((x) => x[k])).toFixed(d)} (mean ${mean(a.map((x) => x[k])).toFixed(d)})`;

// ---- log ---------------------------------------------------------------------------------------------------------------------------------
function stepLog(L, o) {
  const F = rowsFactory(L), J = { variants: {} };
  o('## 1. Parity and baseline reproduction', ''); J.parity = checkParity(L, F.rowsOf, o); J.astra = astraParity(L, o);
  const ids = ['ONE', ...SLOTS], M = {};
  for (const id of ids) M[id] = metrics12(rec08(F.rowsOf(id)), WF_FROM);
  const W = selectWin13((id) => rec08(F.rowsOf(id)), WF_FROM);
  const q = new Map(W.scores.map((s) => [s.id, s]));
  o('## 2. Whole-record log of every variant run (2008–2026, EGX100 + 96 OPEN extras, real fills; HINDSIGHT, information — the walk-forward never reads this)', '',
    `${ids.length - 1} concrete variants (cap ${CAP}); no neighbour-only runs were needed. Q = meets the round's selection rule on the whole window (WR ≥ ONE, entry streak ≤ ONE, median win ≥ ONE − 0.5, total loss and loss/trade smaller, net/trade higher, sized DD not deeper, sized CAGR and every neighbour's > ONE). 🟢/🔴 vs ONE (first row). Sized = eqSim12 1% risk / 10 slots / 1×, shuffle mean of 20 tie orders. Streak (entry) = signal/decision-date order; streak (exit) = exit-date order.`, '');
  tables(o, ids.map((id) => [`${id}${q.get(id)?.qualifies ? ' Q' : ''}`, M[id]]));
  o('Why each slot misses the selection rule on the whole window: ' + W.scores.map((s) => `${s.slot} ${s.qualifies ? 'Q' : s.why.join('+')}`).join('; ') + '.', '');
  o('Variant definitions: ' + ids.map((id) => `${id} = ${describe(id)}`).join('; ') + '.', '');
  o('Neighbours: ' + SLOTS.map((id) => `${id} [${neighbours(id).join(', ')}]`).join('; ') + '.', '');
  // mechanism counters
  o('## 3. What each mechanism did (all years, every signal the simulator met while the stock was free)', '', '| Variant | S/B tests | S/B pass share | W waits | W pass share | Record trades | vs ONE |', '|---|---|---|---|---|---|---|');
  J.mech = {};
  for (const id of SLOTS) {
    const T = F.tallyOf(id), a = sumT(T.sb), b = sumT(T.w);
    o(`| ${id} | ${a.ev ? fi(a.ev) : '—'} | ${a.ev ? pc(a.share, 1) : '—'} | ${b.ev ? fi(b.ev) : '—'} | ${b.ev ? pc(b.share, 1) : '—'} | ${fi(M[id].n)} | ${sg(M[id].n - M.ONE.n)} |`);
    J.mech[id] = { sb: a, w: b };
  }
  o('');
  // controls per variant
  o('## 4. Matched random controls per variant (whole record; 20 seeds each; information — the gate uses the walk-forward record\'s controls)', '',
    'Control = the same simulator with every S/B test replaced by a coin of the variant\'s S/B pass share and the W test by a coin of its W pass share, per stock-year of the signal (mode \'all\'); for W-containing variants also mode \'w\' (only the W test replaced). Beats = seeds with a lower sized CAGR (resp. a worse loss per trade) than the variant.', '',
    '| Variant | Mode | Variant sized CAGR | Control CAGR (min … max, mean) | Beats CAGR | Variant loss/trade | Control loss/trade | Beats loss/t | Variant net/trade | Control net/trade | Control WR |', '|---|---|---|---|---|---|---|---|---|---|---|');
  J.ctl = {};
  for (const id of SLOTS) {
    const modes = knobsOf(id).w && (knobsOf(id).s != null || knobsOf(id).b != null) ? ['all', 'w'] : ['all'];
    for (const mode of modes) {
      const c = variantControl(F, id, mode), m = M[id];
      const bc = c.filter((s) => m.shf.cagr > s.cagr).length, bl = c.filter((s) => m.lossPT > s.lossPT).length;
      o(`| ${id} | ${mode} | ${m.shf.cagr.toFixed(2)}% | ${band(c, 'cagr')}% | ${bc}/20 | ${sg(m.lossPT, 2)}% | ${band(c, 'lossPT')}% | ${bl}/20 | ${sg(m.netPT, 2)}% | ${sg(mean(c.map((x) => x.netPT)), 2)}% | ${mean(c.map((x) => x.wr)).toFixed(1)}% |`);
      J.ctl[`${id}|${mode}`] = { beatC: bc, beatL: bl, seeds: c };
    }
  }
  o('');
  // win-size audit
  o('## 5. Win-size audit by family (whole record; information)', '', '| Family | Variants | Median win (range) | Median win ≥ ONE − 0.5? | |Median loss| (range) | Payoff (range) | 0–2% wins (range) | WR (range) | Avg loser (range) |', '|---|---|---|---|---|---|---|---|---|');
  const rg = (a, f, d = 1) => `${Math.min(...a.map(f)).toFixed(d)} … ${Math.max(...a.map(f)).toFixed(d)}`;
  for (const f of ['ONE', 'S', 'B', 'W', 'X']) {
    const a = ids.filter((id) => famOf(id) === f).map((id) => M[id]); if (!a.length) continue;
    o(`| ${f} | ${a.length} | ${rg(a, (m) => m.medWin, 2)}% | ${a.filter((m) => m.medWin >= M.ONE.medWin - 0.5).length}/${a.length} | ${rg(a, (m) => Math.abs(m.medLoss), 2)}% | ${rg(a, (m) => m.payoff, 2)} | ${rg(a, (m) => m.share02)}% | ${rg(a, (m) => m.wr)}% | ${rg(a, (m) => m.avgLoss, 2)}% |`);
  }
  o('');
  // split
  o('## 6. Pre-2020 / 2020+ split per variant (whole record; information)', '', '| Variant | <2020 trades / WR / med win / net per trade / total loss / loss per trade / streak (entry) | 2020+ trades / WR / med win / net per trade / total loss / loss per trade / streak (entry) |', '|---|---|---|');
  J.split = {};
  for (const id of ids) {
    const r = rec08(F.rowsOf(id)), a = metrics(r.filter((x) => x.open < CUT), WF_FROM, { sh: false }), b = metrics(r.filter((x) => x.open >= CUT), CUT, { sh: false });
    const cell = (m) => `${fi(m.n)} / ${m.wr.toFixed(1)}% / ${sg(m.medWin, 2)}% / ${sg(m.netPT, 2)}% / ${sg(m.loss)}% / ${sg(m.lossPT, 2)}% / ${m.streakE}`;
    o(`| ${id} | ${cell(a)} | ${cell(b)} |`);
    J.split[id] = { pre: slim({ ...a, sim: { cagr: 0, dd: 0 } }), post: slim({ ...b, sim: { cagr: 0, dd: 0 } }) };
  }
  o('', `Concrete models simulated in this step: ${F.computed()} (ONE + ${F.computed() - 1} variants), plus ${Object.keys(J.ctl).length} × 20 control runs.`, '');
  J.whole = Object.fromEntries(ids.map((id) => [id, { describe: describe(id), m: slim(M[id]), q: !!q.get(id)?.qualifies, why: q.get(id)?.why ?? null }]));
  return J;
}

// ---- walk-forward ------------------------------------------------------------------------------------------------------------------------
function stepWf(L, o) {
  const F = rowsFactory(L), { rowsOf } = F, J = {}, extSet = new Set(L.E.symbols);
  o('## 1. Parity and baseline reproduction', ''); J.parity = checkParity(L, rowsOf, o);
  const years = L.cut ? YEARS.filter((Y) => `${Y}-01-01` <= L.cut) : YEARS;
  const picks = years.map((Y) => selectYear13(Y, rowsOf));
  if (picks[0].Y !== 2008 || picks[0].pick !== 'ONE') throw new Error('2008 must be forced to ONE');
  o('## 2. Walk-forward picks (each from trades CLOSED before the test year; real fills; combined universe; sized = eqSim12 shuffle mean of 20 tie orders, from 2001)', '',
    '| Test year | ONE train WR / med win / streak / loss / loss per trade / net per trade / DD / CAGR | Pick | Pick train WR / med win / streak / loss / loss per trade / net per trade / DD / CAGR | Qualifying slots |', '|---|---|---|---|---|');
  for (const pk of picks) {
    const ps = pk.scores.find((s) => s.id === pk.pick), B = pk.one, cell = (s) => `${s.wr.toFixed(1)}% / ${sg(s.medWin, 2)}% / ${s.streak} / ${sg(s.loss)}% / ${sg(s.lossPT, 2)}% / ${sg(s.netPT, 2)}% / ${s.dd.toFixed(1)}% / ${s.cagr.toFixed(1)}%`;
    o(`| ${pk.Y} | ${cell(B)} | ${pk.forced ? `forced → ONE (rule would pick ${pk.wouldPick})` : pk.fallback ? 'none qualifies → ONE' : pk.pick} | ${ps ? cell(ps) : '—'} | ${pk.scores.filter((s) => s.qualifies).length} / ${pk.scores.length} |`);
  }
  const fb = picks.filter((p) => p.fallback).length;
  o('', `Fallback years (→ ONE): ${fb} of ${picks.length} (${picks.filter((p) => p.fallback).map((p) => p.Y + (p.forced ? ' forced' : '')).join(', ')}).`, '');
  o('Slots missing each rule per year (' + WHY.join(' / ') + `, of ${SLOTS.length}): ` + picks.map((pk) => `${pk.Y} ${WHY.map((w) => pk.scores.filter((s) => s.why.includes(w)).length).join('/')}`).join('; ') + '.', '');
  o('Per-year qualifying slots: ' + picks.map((pk) => `${pk.Y} ${pk.scores.filter((s) => s.qualifies).map((s) => s.slot).join(', ') || '—'}`).join('; ') + '.', '');
  J.picks = picks.map((p) => ({ Y: p.Y, pick: p.pick, fallback: p.fallback, forced: p.forced, wouldPick: p.wouldPick, one: p.one,
    scores: p.scores.map((s) => ({ slot: s.slot, n: s.n, wr: s.wr, medWin: s.medWin, streak: s.streak, loss: s.loss, lossPT: s.lossPT, netPT: s.netPT, dd: s.dd, cagr: s.cagr, q: s.qualifies, why: s.why, nb: s.nb })) }));
  J.fallbackYears = fb;
  if (L.cut) { o(`Truncated run (--cut ${L.cut}): picks only; nothing else is computed.`, ''); return J; }
  const rec = chain(picks.map((p) => ({ Y: p.Y, pick: p.pick })), rowsOf), oneR = rec08(rowsOf('ONE'));
  const mb = metrics12(oneR, WF_FROM), mv = metrics12(rec, WF_FROM), yb = yearly12(oneR), yv = yearly12(rec);
  const { runBook, DEF } = L.r7; const f4r = rec08(runBook(L.stocks, DEF, L.Mk).rows), f4 = metrics12(f4r, WF_FROM);
  const used = [...new Set(picks.filter((p) => !p.fallback).map((p) => p.pick))];
  const robustBad = picks.filter((p) => !p.fallback && !p.scores.find((s) => s.slot === p.pick)?.nb.every((x) => x.ok)).length;
  const eq = equalCount13(rec, oneR);
  const sp = { pre: [metrics12(oneR.filter((r) => r.open < CUT), WF_FROM, { sh: false }), metrics12(rec.filter((r) => r.open < CUT), WF_FROM, { sh: false })],
    post: [metrics12(oneR.filter((r) => r.open >= CUT), CUT, { sh: false }), metrics12(rec.filter((r) => r.open >= CUT), CUT, { sh: false })] };
  const modes = ['all', ...(used.some((id) => knobsOf(id).w) ? ['w'] : [])];
  const ctl = modes.map((mode) => ({ mode, seeds: recordControl(F, picks, mode) })), cv = ctlVerdict(mv, ctl);
  const g = gate13(mb, mv, yb, yv, sp, cv, eq, robustBad);
  const D = rowsFactory(L, { comm: 0.60, slipMul: 2 }), recD = chain(picks.map((p) => ({ Y: p.Y, pick: p.pick })), D.rowsOf), oneD = rec08(D.rowsOf('ONE'));
  const mbD = metrics12(oneD, WF_FROM), mvD = metrics12(recD, WF_FROM);
  const spD = { pre: [metrics12(oneD.filter((r) => r.open < CUT), WF_FROM, { sh: false }), metrics12(recD.filter((r) => r.open < CUT), WF_FROM, { sh: false })],
    post: [metrics12(oneD.filter((r) => r.open >= CUT), CUT, { sh: false }), metrics12(recD.filter((r) => r.open >= CUT), CUT, { sh: false })] };
  const gD = gate13(mbD, mvD, yearly12(oneD), yearly12(recD), spD, null, null, robustBad);
  const fragile = ['g1', 'g2', 'g3', 'g4', 'g5'].filter((k) => g[k] && !gD[k]);
  o('## 3. Per-year table (sized: 1% risk, 10 slots, 1×; each year starts at 1.0; DD = shuffle mean of 20 tie orders; trades opened that year)', '',
    '| Year | ONE ret / DD | PICK ret / DD | PICK DD ≥ ONE − 2? | ONE trades / WR | PICK trades / WR / net | Pick |', '|---|---|---|---|---|---|---|');
  for (const Y of YEARS) o(`| ${Y} | ${sg(yb[Y].ret, 1)}% / ${yb[Y].dd.toFixed(1)}% | ${sg(yv[Y].ret, 1)}% / ${yv[Y].dd.toFixed(1)}% | ${yn(yv[Y].dd >= yb[Y].dd - 2)} | ${yb[Y].n} / ${yb[Y].wr.toFixed(1)}% | ${yv[Y].n} / ${yv[Y].wr.toFixed(1)}% / ${sg(yv[Y].net)}% | ${picks.find((p) => p.Y === Y).pick} |`);
  o('', '## 4. Full metrics (ONE = One Position record; PICK = walk-forward record; F-04L = reference row, no selection)', '');
  const setsDef = [['A. Whole record, 2008–2026 (the gate set)', () => true, WF_FROM], ['B. Opened before 2020', (r) => r.open < CUT, WF_FROM], ['C. Opened 2020 or later', (r) => r.open >= CUT, CUT], ['D. Extra stocks only (96 OPEN, liquid)', (r) => extSet.has(r.sym), WF_FROM], ['E. EGX100 only', (r) => !extSet.has(r.sym), WF_FROM]];
  J.sets = {};
  for (const [name, f, from] of setsDef) {
    const list = [['ONE', metrics12(oneR.filter(f), from)], ['PICK', metrics12(rec.filter(f), from)], ['F-04L', metrics12(f4r.filter(f), from)]];
    o(`### ${name}`, ''); tables(o, list);
    J.sets[name] = Object.fromEntries(list.map(([k, m]) => [k, slim(m)]));
  }
  o('## 5. Controls', '');
  for (const c of cv.per) o(`- Matched random control, mode '${c.mode}' (${c.mode === 'all' ? 'every S/B test and W test of each year\'s pick replaced by coins of the pick\'s per-stock-year pass shares' : 'only the W pullback test replaced by a coin of the same per-stock-year pass share'}; same picks, ONE years unchanged; 20 seeds): control sized CAGR ${band(c.seeds, 'cagr')}% vs PICK ${mv.shf.cagr.toFixed(2)}% → PICK beats ${c.beatC}/20; control loss/trade ${band(c.seeds, 'lossPT', 3)}% vs PICK ${sg(mv.lossPT, 3)}% → beats ${c.beatL}/20; control net/trade mean ${sg(mean(c.seeds.map((s) => s.netPT)), 3)}% vs PICK ${sg(mv.netPT, 3)}%; control trades mean ${fi(mean(c.seeds.map((s) => s.n)))} vs PICK ${fi(mv.n)}.`);
  o(`- Equal-count top-trade removal (k = ${eq.k} best trades by pnl from each): sized CAGR (shuffle mean) PICK ${eq.pick0.toFixed(2)}% vs ONE ${eq.one0.toFixed(2)}% → after removal ${eq.pickK.toFixed(2)}% vs ${eq.oneK.toFixed(2)}%: lead ${eq.ok ? 'kept' : 'NOT kept'}; summed net after removal ${sg(eq.netPickK)}% vs ${sg(eq.netOneK)}%.`,
    `- Double costs (0.60% commission, 2× slippage, same picks): ONE ${fi(mbD.n)} trades, WR ${mbD.wr.toFixed(2)}%, net ${sg(mbD.net)}%, net/trade ${sg(mbD.netPT, 3)}%, total loss ${sg(mbD.loss)}%, sized ${mbD.shf.cagr.toFixed(2)}% / ${mbD.shf.dd.toFixed(2)}%; PICK ${fi(mvD.n)} trades, WR ${mvD.wr.toFixed(2)}%, net ${sg(mvD.net)}%, net/trade ${sg(mvD.netPT, 3)}%, total loss ${sg(mvD.loss)}%, sized ${mvD.shf.cagr.toFixed(2)}% / ${mvD.shf.dd.toFixed(2)}%. Items 1–5 at double costs: ${['g1', 'g2', 'g3', 'g4', 'g5'].map((k) => `${k} ${yn(gD[k])}`).join(', ')} (years ok ${gD.yearsOk}/19). Cost-fragile items (pass at normal costs, fail at double): ${fragile.join(', ') || 'none'}.`,
    `- Tie-order shuffle (20 seeds): PICK sized CAGR ${mv.shf.cagrMin.toFixed(2)}…${mv.shf.cagrMax.toFixed(2)}% (mean ${mv.shf.cagr.toFixed(2)}), DD ${mv.shf.ddMin.toFixed(2)}…${mv.shf.ddMax.toFixed(2)}% (mean ${mv.shf.dd.toFixed(2)}); ONE CAGR ${mb.shf.cagrMin.toFixed(2)}…${mb.shf.cagrMax.toFixed(2)}% (mean ${mb.shf.cagr.toFixed(2)}), DD ${mb.shf.ddMin.toFixed(2)}…${mb.shf.ddMax.toFixed(2)}% (mean ${mb.shf.dd.toFixed(2)}).`, '');
  o('## 6. Plateau: each picked model and its neighbours on the whole record (hindsight, information; selection used only the training windows)', '');
  J.plateau = {};
  for (const id of used) {
    const list = [['ONE', mb], [id, metrics12(rec08(rowsOf(id)), WF_FROM)], ...neighbours(id).map((x) => [`${x} (nb)`, metrics12(rec08(rowsOf(x)), WF_FROM)])];
    o(`### ${id} — ${describe(id)}`, ''); tables(o, list);
    J.plateau[id] = Object.fromEntries(list.map(([k, m]) => [k, slim(m)]));
  }
  if (!used.length) o('No year picked a variant; nothing to show.', '');
  o('## 7. Gate (PICK record vs ONE record, real fills, 2008–2026)', '', `| ${Object.values(RULES13).join(' | ')} | Years ok | CAGR | DD | Verdict |`, '|' + '---|'.repeat(11));
  o(`| ${['g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7'].map((k) => yn(g[k])).join(' | ')} | ${g.yearsOk}/19 | ${g.cagrLabel} | ${g.ddLabel} | **${g.verdict}** |`, '');
  o(`Gate inputs: sized CAGR ${mv.shf.cagr.toFixed(2)}% vs ${mb.shf.cagr.toFixed(2)}% (Δ ${sg(g.dC, 2)}); net/trade ${sg(mv.netPT, 3)}% vs ${sg(mb.netPT, 3)}%; summed net ${sg(mv.net)}% vs ${sg(mb.net)}%; net w/o top 5% ${sg(mv.top5)}% vs ${sg(mb.top5)}%; total loss ${sg(mv.loss)}% vs ${sg(mb.loss)}%; loss/trade ${sg(mv.lossPT, 3)} vs ${sg(mb.lossPT, 3)}; avg loser ${sg(mv.avgLoss, 3)} vs ${sg(mb.avgLoss, 3)}; sized DD ${mv.shf.dd.toFixed(2)}% vs ${mb.shf.dd.toFixed(2)}% (Δ ${sg(g.dD, 2)}); years ok ${g.yearsOk}/19; WR ${mv.wr.toFixed(2)}% vs ${mb.wr.toFixed(2)}%; entry-order streak ${mv.streakE} vs ${mb.streakE}; exit-order streak ${mv.streakX} vs ${mb.streakX}; median win ${sg(mv.medWin, 2)}% vs ${sg(mb.medWin, 2)}% (floor ${sg(mb.medWin - 0.5, 2)}%); picked years without passing neighbours ${robustBad}.`, '');
  o('Item 5 by period: ' + g.per.map((x) => `${x.k === 'pre' ? 'opened < 2020' : 'opened ≥ 2020'}: items 2 ${yn(x.g2)}, 4 (WR −1 pt allowed) ${yn(x.g4)}, WR below ONE ${x.dip ? 'yes' : 'no'}`).join('; ') + `. Pre-2020: WR ${sp.pre[1].wr.toFixed(2)}% vs ${sp.pre[0].wr.toFixed(2)}%, total loss ${sg(sp.pre[1].loss)}% vs ${sg(sp.pre[0].loss)}%, loss/trade ${sg(sp.pre[1].lossPT, 3)} vs ${sg(sp.pre[0].lossPT, 3)}, avg loser ${sg(sp.pre[1].avgLoss, 3)} vs ${sg(sp.pre[0].avgLoss, 3)}, streak E/X ${sp.pre[1].streakE}/${sp.pre[1].streakX} vs ${sp.pre[0].streakE}/${sp.pre[0].streakX}, median win ${sg(sp.pre[1].medWin, 2)}% vs ${sg(sp.pre[0].medWin, 2)}%. 2020+: WR ${sp.post[1].wr.toFixed(2)}% vs ${sp.post[0].wr.toFixed(2)}%, total loss ${sg(sp.post[1].loss)}% vs ${sg(sp.post[0].loss)}%, loss/trade ${sg(sp.post[1].lossPT, 3)} vs ${sg(sp.post[0].lossPT, 3)}, avg loser ${sg(sp.post[1].avgLoss, 3)} vs ${sg(sp.post[0].avgLoss, 3)}, streak E/X ${sp.post[1].streakE}/${sp.post[1].streakX} vs ${sp.post[0].streakE}/${sp.post[0].streakX}, median win ${sg(sp.post[1].medWin, 2)}% vs ${sg(sp.post[0].medWin, 2)}%.`, '');
  const sa = streakAt(rec), sb = streakAt(oneR), xa = streakExit(rec), xb = streakExit(oneR);
  o(`Longest losing run: entry order PICK ${sa.n} (${sa.from} → ${sa.to}), ONE ${sb.n} (${sb.from} → ${sb.to}); exit order PICK ${xa.n} (entries ${xa.from} → ${xa.to}), ONE ${xb.n} (entries ${xb.from} → ${xb.to}).`, '', `Concrete models simulated (distinct variants, real fills): ${F.computed()}.`, '');
  Object.assign(J, { one: slim(mb), rec: slim(mv), f04l: slim(f4), yb, yv, eq, ctl: cv.per.map((c) => ({ mode: c.mode, beatC: c.beatC, beatL: c.beatL, seeds: c.seeds })), gate: g,
    doubleCost: { one: slim(mbD), rec: slim(mvD), gate: gD, fragile }, used, robustBad, split: { pre: sp.pre.map(slim), post: sp.post.map(slim) },
    recTrades: rec.map((r) => ({ sym: r.sym, open: r.open, close: r.close, pnl: +r.pnl.toFixed(4), reason: r.reason, wfPick: r.wfPick })) });
  return J;
}

// ---- synthetic sanity ------------------------------------------------------------------------------------------------------------------
function stepSynthetic(L, o) {
  const S = { ...L.U, bars: Object.fromEntries(L.U.symbols.map((s, k) => [s, shuffleBars(L.U.bars[s], 9500 + k)])) }, XS = ctx6(S, L.Mk);
  const stocks = S.symbols.map((s) => ({ sym: s, p: XS.prep[s], ict: XS.ict[s], d: XS.D[s], tr: XS.T[s], bars: S.bars[s], mintick: S.meta[s]?.mintick ?? 0.01, liq: false, IX: L.Mk.IX, BR: L.Mk.BR, valid: (r) => !spansJump(XS.jumps, r) }));
  for (const st of stocks) st.astra = astraSeries(st.bars);
  const C10 = cuts10(stocks); for (const st of stocks) st.C10 = C10;
  const F = rowsFactory({ stocks }), J = {};
  o('## Synthetic-data sanity (shuffled EGX100 bars, r9 shuffleBars seeds 9500+k; EGX30 stays real; information)', '',
    'Each model on noise against its own matched random control (mode \'all\', 20 seeds). A look-ahead or fill bug would show as a filter clearly beating its coin on noise.', '',
    '| Model | Trades | WR | Net/trade | Loss/trade | Sized CAGR | Control: WR | Control: net/trade | Control: loss/trade | Control: CAGR | Beats CAGR | Beats loss/t |', '|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const id of ['ONE', 'S70', 'B80', 'W5-0.5', 'W3-1', 'S70+B80']) {
    const r = rec08(F.rowsOf(id)), b = basic(r), sh = r.length ? shuf12(r, WF_FROM) : { cagr: 0 };
    if (id === 'ONE') { o(`| ONE | ${fi(b.n)} | ${b.wr.toFixed(1)}% | ${sg(b.netPT, 2)}% | ${sg(b.lossPT, 2)}% | ${sh.cagr.toFixed(2)}% | — | — | — | — | — | — |`); J[id] = { ...b, cagr: sh.cagr }; continue; }
    const c = variantControl(F, id, 'all');
    const bc = c.filter((s) => sh.cagr > s.cagr).length, bl = c.filter((s) => b.lossPT > s.lossPT).length;
    o(`| ${id} | ${fi(b.n)} | ${b.wr.toFixed(1)}% | ${sg(b.netPT, 2)}% | ${sg(b.lossPT, 2)}% | ${sh.cagr.toFixed(2)}% | ${mean(c.map((x) => x.wr)).toFixed(1)}% | ${sg(mean(c.map((x) => x.netPT)), 2)}% | ${sg(mean(c.map((x) => x.lossPT)), 2)}% | ${mean(c.map((x) => x.cagr)).toFixed(2)}% | ${bc}/20 | ${bl}/20 |`);
    J[id] = { ...b, cagr: sh.cagr, ctl: { wr: mean(c.map((x) => x.wr)), netPT: mean(c.map((x) => x.netPT)), lossPT: mean(c.map((x) => x.lossPT)), cagr: mean(c.map((x) => x.cagr)), beatC: bc, beatL: bl } };
  }
  o('');
  return J;
}

// EXAM entry point (coordinator only): a concrete model vs ONE on the EXAM stocks. Never run by the researcher.
function stepExam(L, o, args) {
  if (!args['confirm-exam']) throw new Error('EXAM is run once by the coordinator: add --confirm-exam');
  const S = loadList(splitExtra(L.extraDir).exam, L.extraDir, L.dataDir), XS = ctx6(S, L.Mk), id = args.model || 'ONE';
  const st = S.symbols.map((x) => ({ sym: x, p: XS.prep[x], ict: XS.ict[x], d: XS.D[x], tr: XS.T[x], bars: S.bars[x], mintick: S.meta[x]?.mintick ?? 0.01, liq: true, IX: L.Mk.IX, BR: L.Mk.BR,
    valid: (r) => !spansJump(XS.jumps, r) && liquidAt(S.bars[x], r.openIdx) }));
  const C10 = cuts10([...L.stocks, ...st]);
  for (const s of st) { s.astra = astraSeries(s.bars); s.C10 = C10; }
  const b = metrics12(runAll13(st, ONE_KN)), v = metrics12(runAll13(st, knobsOf(id)));
  o(`## EXAM (second look): ${id} vs ONE on ${S.symbols.length} stocks, real fills, liquid entries`, ''); tables(o, [['ONE', b], [id, v]]);
  return { b: slim(b), v: slim(v) };
}

async function main() {
  const args = parseArgs(), t0 = Date.now(), Lo = [], o = (...s) => Lo.push(...(s.length ? s : ['']));
  const step = args.step || 'parity', L = load13(args);
  L.r7 = await import('./r7-f04.mjs');
  L.astraRef = path.resolve(typeof args['astra-ref'] === 'string' ? args['astra-ref'] : path.join(path.dirname(fileURLToPath(import.meta.url)), '../../docs/backtests/r13/astra-check-rerun-2026-12-14.md'));
  const lastBar = L.U.indexBars.EGX30?.reduce((m, b) => (b.date > m ? b.date : m), '') ?? '?';
  o(`<!-- r13-entry-select.mjs --step ${args.exam ? 'exam' : step}${L.cut ? ` --cut ${L.cut}` : ''} | ${L.U.symbols.length} EGX100 + ${L.E.symbols.length} OPEN extra stocks | last EGX30 bar ${lastBar} -->`, '');
  const J = args.exam ? stepExam(L, o, args) : step === 'parity' ? stepParity(L, o) : step === 'log' ? stepLog(L, o) : step === 'wf' ? stepWf(L, o)
    : step === 'synthetic' ? stepSynthetic(L, o) : (() => { throw new Error('unknown --step'); })();
  o(`<!-- run time ${((Date.now() - t0) / 1000).toFixed(0)} s -->`);
  const text = Lo.join('\n');
  if (args.out) fs.writeFileSync(args.out, text + '\n');
  if (args.json) fs.writeFileSync(args.json, JSON.stringify(J, null, 1));
  process.stdout.write(text + '\n');
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) main();
