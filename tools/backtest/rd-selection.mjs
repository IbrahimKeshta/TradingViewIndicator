// EGX redesign program, track 1 "selection" (protocol: docs/backtests/2026-12-11-egx-redesign-protocol.md).
// ONE's trade mechanics are kept exactly (simOne of one-validate.mjs, 3/3/20/120, base fills); a causal gate decides at the
// signal close whether a signal is taken. A skipped signal leaves the stock flat, so a later signal on it can still be taken.
// With no gate `simSel` returns exactly simOne's trades (= runBo(ONE_CFG)); the test file and `--phase check` prove it.
//
//   node tools/backtest/rd-selection.mjs --phase discovery --data G:/.../data/egx-div [--out f.md] [--json f.json]
//   node tools/backtest/rd-selection.mjs --phase confirm   --data G:/.../data/egx-div --extra G:/.../data/egx-div-extra [--out f.md]
//   node tools/backtest/rd-selection.mjs --phase exam --finalist F1 --symbols-from exam --confirm-exam \
//        --data G:/.../data/egx-div --extra G:/.../data/egx-div-extra [--out f.md]      # coordinator only, run once
//   (--symbols-from open | exam | SYM1,SYM2,...; the market state always comes from the EGX30/EGX70 UNIVERSE)
//
// Market-wide inputs (breadth, cross-sectional relative-strength rank, the "shadow ONE" loss-cluster and equity filters)
// are built from the UNIVERSE stocks only (today's EGX30/EGX70 list: survivorship, see the report). The shadow ONE is the
// unfiltered ONE on the UNIVERSE; only its trades closed strictly before the signal date are used.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from './egx100-common.mjs';
import { spansJump } from './standard-report.mjs';
import { loadEgx100 } from './win-loss-search.mjs';
import { loadSymbol, loadMeta, loadIndexBars } from './data.mjs';
import { ONE_CFG } from './bo-model.mjs';
import { DEFAULT, context, runSet, met, dropTopWinners } from './one-validate.mjs';
import { liquidAt } from './loss-before-target.mjs';
import { splitExtra, CUT } from './research-split.mjs';

const COMM = 0.30, BANK = ONE_CFG.bank, N = 120;
export const AXES_SEL = Object.freeze({ tAtr: [3], sAtr: [3], sma: [20], look: [120] });

// ---- loading: only the symbols asked for are read ------------------------------------------------------------------------
export function loadSymbols(dir, indexDir, symbols) {
  return { symbols: [...symbols].sort(), bars: Object.fromEntries(symbols.map((s) => [s, loadSymbol(s, dir)])), meta: { ...loadMeta(dir) }, indexBars: loadIndexBars(indexDir) };
}

// ---- simulator: simOne (mode BO|PB|TR, 3/3/20/120, base fills) + gate ------------------------------------------------------
// gate(i, src) -> true to take the signal on bar i (decided with data up to bar i's close)
export function simSel(sym, p, ict, gate = null) {
  const C = p.C, H = p.H, n = C.length, hi = p.hiN[120], trail = p.smaN[20];
  const boHit = (k) => k >= 2 && C[k] > hi[k - 1] && C[k - 1] <= hi[k - 2];
  const signal = (i) => (boHit(i) ? 'BO' : ict?.PB?.has(i) ? 'PB' : ict?.TR?.has(i) ? 'TR' : null);
  const exitAt = (i0, stp, tgt) => {
    const rest = (j0) => {
      if (j0 >= i0 + N) return { j: j0, price: C[j0], reason: 'Time' };
      for (let i = j0 + 1; i < n && i <= i0 + N; i++) {
        const out = i > i0 + 3 && C[i] < trail[i];
        if (C[i] <= stp || out || i === i0 + N) return { j: i, price: C[i], reason: C[i] <= stp ? 'Stop' : out ? 'Trail' : 'Time' };
      }
      return null;
    };
    for (let i = i0 + 1; i < n && i <= i0 + N; i++) {
      if (C[i] <= stp) return { j: i, price: C[i], reason: 'Stop' };
      if (H[i] >= tgt) { const r = rest(i); return r ? { j: r.j, price: BANK * tgt + (1 - BANK) * r.price, tBar: i, reason: 'Target, then ' + r.reason } : null; }
      if (i === i0 + N) return { j: i, price: C[i], reason: 'Time' };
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
    if (gate && !gate(i, src)) continue;
    const a = p.atr[i], e = C[i];
    if (!(e > 0)) continue;
    const stp = e - DEFAULT.sAtr * a, tgt = e + DEFAULT.tAtr * a;
    const x = exitAt(i, stp, tgt);
    if (!x) continue;
    busyUntil = x.j;
    const pnl = 100 * (x.price / e - 1) - COMM, stopPct = 100 * (e - stp) / e;
    rows.push({ sym, open: p.bars[i].date, close: p.bars[x.j].date, t: p.bars[i].time, pnl, R: pnl / stopPct, stopPct, bars: x.j - i, src,
      reason: x.reason, targetHit: x.tBar !== undefined, openIdx: i, closeIdx: x.j });
  }
  return rows;
}
// gateFor(sym) -> gate function or null
export function runSel(S, X, gateFor = () => null) {
  const rows = [];
  for (const s of S.symbols) for (const t of simSel(s, X.prep[s], X.ict[s], gateFor(s))) if (!spansJump(X.jumps, t)) rows.push(t);
  return rows;
}

// ---- market state (UNIVERSE only) ----------------------------------------------------------------------------------------------
export function asOf(sorted, d) { // index of the last element <= d, -1 if none
  let lo = 0, hi = sorted.length - 1, r = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (sorted[m] <= d) { r = m; lo = m + 1; } else hi = m - 1; }
  return r;
}
const pctRank = (sortedArr, x) => { let lo = 0, hi = sortedArr.length; while (lo < hi) { const m = (lo + hi) >> 1; if (sortedArr[m] < x) lo = m + 1; else hi = m; } return 100 * lo / sortedArr.length; };
export const MIN_BREADTH = 10; // fewer measurable UNIVERSE stocks on a date -> market filters pass (no information)

export function buildMarket(U, XU, shadowRows) {
  const dset = new Set(); for (const s of U.symbols) for (const b of U.bars[s]) dset.add(b.date);
  const dates = [...dset].sort(), di = new Map(dates.map((d, k) => [d, k])), D = dates.length;
  const z = () => new Int32Array(D);
  const c50 = z(), u50 = z(), c200 = z(), u200 = z(), cNh = z(), uNh = z();
  const rs126 = Array.from({ length: D }, () => []), rs250 = Array.from({ length: D }, () => []);
  for (const s of U.symbols) {
    const p = XU.prep[s], C = p.C, hi = p.hiN[120];
    let lastNh = -1e9;
    for (let i = 0; i < C.length; i++) {
      const k = di.get(p.bars[i].date);
      if (i >= 121 && C[i] > hi[i - 1]) lastNh = i;
      if (Number.isFinite(p.sma50[i])) { c50[k]++; if (C[i] > p.sma50[i]) u50[k]++; }
      if (Number.isFinite(p.sma200[i])) { c200[k]++; if (C[i] > p.sma200[i]) u200[k]++; }
      if (i >= 140) { cNh[k]++; if (i - lastNh < 20) uNh[k]++; }
      if (i >= 126 && C[i - 126] > 0) rs126[k].push(C[i] / C[i - 126] - 1);
      if (i >= 250 && C[i - 250] > 0) rs250[k].push(C[i] / C[i - 250] - 1);
    }
  }
  for (let k = 0; k < D; k++) { rs126[k].sort((a, b) => a - b); rs250[k].sort((a, b) => a - b); }
  const ratio = (u, c) => Float64Array.from(u, (x, k) => (c[k] >= MIN_BREADTH ? 100 * x / c[k] : NaN));
  const b50 = ratio(u50, c50), b200 = ratio(u200, c200), nh = ratio(uNh, cNh);
  // EGX30 realized volatility: stdev of 20 daily log returns, percentile within the last 500 values
  const ix = U.indexBars?.EGX30 || [], ixDates = ix.map((b) => b.date), rv = new Float64Array(ix.length).fill(NaN), rvPct = new Float64Array(ix.length).fill(NaN);
  for (let i = 20; i < ix.length; i++) { let m = 0, q = 0; const r = []; for (let k = i - 19; k <= i; k++) r.push(Math.log(ix[k].close / ix[k - 1].close)); for (const x of r) m += x; m /= 20; for (const x of r) q += (x - m) ** 2; rv[i] = Math.sqrt(q / 19); }
  for (let i = 520; i < ix.length; i++) { let le = 0; for (let k = i - 499; k <= i; k++) if (rv[k] <= rv[i]) le++; rvPct[i] = 100 * le / 500; }
  // shadow ONE (unfiltered, UNIVERSE): full stop-outs, equity and rolling WR by close date
  const stops = new Float64Array(D + 1), eqAdd = new Float64Array(D);
  const byClose = [...shadowRows].sort((a, b) => (a.close < b.close ? -1 : a.close > b.close ? 1 : 0));
  for (const r of byClose) { const k = asOf(dates, r.close); if (k < 0) continue; if (r.reason === 'Stop') stops[k + 1]++; eqAdd[k] += r.pnl; }
  for (let k = 1; k <= D; k++) stops[k] += stops[k - 1]; // stops[k] = stop-outs closed on dates[0..k-1]
  const eq = new Float64Array(D); { let s = 0; for (let k = 0; k < D; k++) { s += eqAdd[k]; eq[k] = s; } }
  const wr20 = new Float64Array(D).fill(NaN); { let j = 0; const last = []; for (let k = 0; k < D; k++) { while (j < byClose.length && byClose[j].close <= dates[k]) { last.push(byClose[j].pnl > 0 ? 1 : 0); if (last.length > 20) last.shift(); j++; } if (last.length === 20) wr20[k] = 100 * last.reduce((a, b) => a + b, 0) / 20; } }
  return { dates, b50, b200, nh, rs126, rs250, ixDates, rvPct, stops, eq, wr20 };
}
// market index for a signal date: m = as-of index; mp = last index strictly before the date (shadow trades closed before it)
export function mIdx(M, d) { const m = asOf(M.dates, d); return { m, mp: m >= 0 && M.dates[m] === d ? m - 1 : m }; }
export const stopsBefore = (M, mp, nDays) => (mp < 0 ? 0 : M.stops[mp + 1] - M.stops[Math.max(0, mp + 1 - nDays)]);
export function eqBelowSma(M, mp, L) {
  if (mp < L - 1) return false; let s = 0; for (let k = mp - L + 1; k <= mp; k++) s += M.eq[k];
  return M.eq[mp] < s / L;
}

// ---- filters (true = take the signal). ctx: { p, i, src, d, m, mp, M } -------------------------------------------------------
const brd = (arr, th) => (c) => { const v = c.m >= 0 ? arr(c.M)[c.m] : NaN; return !Number.isFinite(v) || v >= th; };
const rsRank = (len, th) => (c) => {
  const { C } = c.p, i = c.i, arr = c.m >= 0 ? c.M[len === 126 ? 'rs126' : 'rs250'][c.m] : [];
  if (i < len || arr.length < MIN_BREADTH || !(C[i - len] > 0)) return true;
  return pctRank(arr, C[i] / C[i - len] - 1) >= th;
};
const vsIndex = (len) => (c) => { const { C, ixC } = c.p, i = c.i; if (!(ixC?.[i] > 0) || !(ixC?.[i - len] > 0)) return true; return C[i] / C[i - len] > ixC[i] / ixC[i - len]; };
const above200Rising = (c) => { const { C, sma200 } = c.p, i = c.i; return C[i] > sma200[i] && sma200[i] > sma200[i - 20]; };
const atrPctOwn = (lo, hi) => (c) => {
  const { C, atr } = c.p, i = c.i, x = atr[i] / C[i]; let le = 0, cnt = 0;
  for (let k = Math.max(0, i - 249); k <= i; k++) { const v = atr[k] / C[k]; if (Number.isFinite(v)) { cnt++; if (v <= x) le++; } }
  const pc = cnt ? 100 * le / cnt : 50; return pc >= lo && pc <= hi;
};
const ixVol = (hi) => (c) => { const k = asOf(c.M.ixDates, c.d); const v = k >= 0 ? c.M.rvPct[k] : NaN; return !Number.isFinite(v) || v <= hi; };
const b50Rising = (c) => { if (c.m < 10) return true; const a = c.M.b50[c.m], b = c.M.b50[c.m - 10]; return !Number.isFinite(a) || !Number.isFinite(b) || a > b; };
const lossCluster = (k, nDays) => (c) => stopsBefore(c.M, c.mp, nDays) < k;
const eqFilter = (L) => (c) => !eqBelowSma(c.M, c.mp, L);
const wrFilter = (th) => (c) => { const v = c.mp >= 0 ? c.M.wr20[c.mp] : NaN; return !Number.isFinite(v) || v >= th; };
const onlyFor = (srcs, f) => (c) => (srcs.includes(c.src) ? f(c) : true);

// pre-declared single filters (26), see the report. ids are stable.
export const SINGLES = Object.freeze([
  { id: 'A1', fam: 'A', k: '% UNIVERSE above SMA50 ≥ 40', f: brd((M) => M.b50, 40) },
  { id: 'A2', fam: 'A', k: '% UNIVERSE above SMA50 ≥ 50', f: brd((M) => M.b50, 50) },
  { id: 'A3', fam: 'A', k: '% UNIVERSE above SMA200 ≥ 40', f: brd((M) => M.b200, 40) },
  { id: 'A4', fam: 'A', k: '% UNIVERSE above SMA200 ≥ 50', f: brd((M) => M.b200, 50) },
  { id: 'A5', fam: 'A', k: '% UNIVERSE with a new 120-bar closing high in the last 20 bars ≥ 10', f: brd((M) => M.nh, 10) },
  { id: 'A6', fam: 'A', k: '% above SMA50 higher than 10 bars ago', f: b50Rising },
  { id: 'B1', fam: 'B', k: '6-month return rank vs UNIVERSE ≥ 50th pct', f: rsRank(126, 50) },
  { id: 'B2', fam: 'B', k: '6-month return rank vs UNIVERSE ≥ 70th pct', f: rsRank(126, 70) },
  { id: 'B3', fam: 'B', k: '12-month return rank vs UNIVERSE ≥ 50th pct', f: rsRank(250, 50) },
  { id: 'B4', fam: 'B', k: '12-month return rank vs UNIVERSE ≥ 70th pct', f: rsRank(250, 70) },
  { id: 'B5', fam: 'B', k: '6-month return > EGX30 6-month return', f: vsIndex(126) },
  { id: 'B6', fam: 'B', k: 'close > SMA200 and SMA200 > SMA200 20 bars ago', f: above200Rising },
  { id: 'C1', fam: 'C', k: 'pause if ≥ 4 shadow-ONE stop-outs in the last 10 days', f: lossCluster(4, 10) },
  { id: 'C2', fam: 'C', k: 'pause if ≥ 6 shadow-ONE stop-outs in the last 20 days', f: lossCluster(6, 20) },
  { id: 'C3', fam: 'C', k: 'pause if ≥ 10 shadow-ONE stop-outs in the last 30 days', f: lossCluster(10, 30) },
  { id: 'C4', fam: 'C', k: 'pause if shadow-ONE equity < its 50-day SMA', f: eqFilter(50) },
  { id: 'C5', fam: 'C', k: 'pause if shadow-ONE equity < its 100-day SMA', f: eqFilter(100) },
  { id: 'C6', fam: 'C', k: 'pause if WR of the last 20 closed shadow-ONE trades < 50%', f: wrFilter(50) },
  { id: 'D1', fam: 'D', k: 'stock ATR% percentile (own 250 bars) ≤ 80', f: atrPctOwn(0, 80) },
  { id: 'D2', fam: 'D', k: 'stock ATR% percentile (own 250 bars) ≤ 60', f: atrPctOwn(0, 60) },
  { id: 'D3', fam: 'D', k: 'stock ATR% percentile (own 250 bars) ≥ 20', f: atrPctOwn(20, 100) },
  { id: 'D4', fam: 'D', k: 'EGX30 20-day realized vol percentile (500 days) ≤ 80', f: ixVol(80) },
  { id: 'D5', fam: 'D', k: 'EGX30 20-day realized vol percentile (500 days) ≤ 60', f: ixVol(60) },
  { id: 'E1', fam: 'E', k: 'BO only when % above SMA50 ≥ 50 (PB/TR always)', f: onlyFor(['BO'], brd((M) => M.b50, 50)) },
  { id: 'E2', fam: 'E', k: 'PB/TR only when % above SMA50 ≥ 50 (BO always)', f: onlyFor(['PB', 'TR'], brd((M) => M.b50, 50)) },
  { id: 'E3', fam: 'E', k: 'TR signals not taken (BO, PB only)', f: (c) => c.src !== 'TR' },
]);
export const byId = (id) => SINGLES.find((s) => s.id === id);
export function variant(ids) {
  const fs_ = ids.map(byId); if (fs_.some((x) => !x)) throw new Error('unknown filter ' + ids);
  return { id: ids.join('+'), ids, k: fs_.map((x) => `${x.id} ${x.k}`).join(' AND '), f: (c) => fs_.every((x) => x.f(c)) };
}

// ---- finalists (written after DISCOVERY, committed before CONFIRM is computed) ----------------------------------------------------
// picked on DISCOVERY by the pre-declared rule (report: docs/backtests/2026-12-11-rd-selection.md), committed before CONFIRM
export const FINALISTS = Object.freeze({
  F1: ['A2', 'C4'], // % of UNIVERSE above SMA50 >= 50 AND shadow-ONE equity not below its 50-day SMA
  F2: ['A2'],       // % of UNIVERSE above SMA50 >= 50
});

export function gateMaker(M, S, X, v) {
  if (!v) return () => null;
  return (sym) => { const p = X.prep[sym]; return (i, src) => { const d = p.bars[i].date, { m, mp } = mIdx(M, d); return v.f({ p, i, src, d, m, mp, M }); }; };
}

// ---- metrics, rules, formatting ----------------------------------------------------------------------------------------------------
export function mx(rows) {
  const m = met(rows), per = {};
  for (const r of rows) per[r.sym] = (per[r.sym] || 0) + r.pnl;
  const syms = Object.keys(per), best = syms.reduce((b, s) => (b === null || per[s] > per[b] ? s : b), null);
  return { ...m, avgLoss: m.lost ? m.loss / m.lost : 0, top5: met(dropTopWinners(rows)).net, stocks: syms.length, profStocks: syms.filter((s) => per[s] > 0).length,
    noBest: best ? met(rows.filter((r) => r.sym !== best)).net : 0 };
}
// protocol pass gate (vs ONE on the same set). rule 7 only on CONFIRM-2.
export function gate(b, v, set) {
  const r = {
    r1_wr: v.wr >= 65,
    r2_loss: v.loss >= b.loss && v.avgLoss >= b.avgLoss,
    r3_streak_dd: v.streak <= b.streak && v.dd >= b.dd,
    r4_top5: v.top5 >= b.top5,
    r5_pf: v.pf >= b.pf,
    r6_count: v.n >= 0.5 * b.n,
    r7_stocks: set === 'CONFIRM-2' ? (v.stocks ? 100 * v.profStocks / v.stocks >= 60 : false) : true,
  };
  const safe = r.r1_wr && r.r2_loss && r.r3_streak_dd && r.r7_stocks;
  return { ...r, pass: Object.values(r).every(Boolean), promising: safe };
}
// DISCOVERY eligibility (pre-declared): rules 2, 3, 6 vs ONE DISCOVERY
export const eligible = (b, v) => { const g = gate(b, v, 'DISCOVERY'); return g.r2_loss && g.r3_streak_dd && g.r6_count; };

const fi = (x) => Math.round(x).toLocaleString('en-US');
const sg = (x, d = 0) => (x >= 0 ? '+' : '-') + (d ? Math.abs(x).toFixed(d) : fi(Math.abs(x)));
function cols(m) {
  return [
    ['Trades', fi(m.n), m.n, 0], ['W / L', `${fi(m.wins)} / ${fi(m.lost)}`, 0, 0],
    ['WR', m.wr.toFixed(1) + '%', +m.wr.toFixed(1), 1], ['PF', m.pf.toFixed(2), +m.pf.toFixed(2), 1],
    ['Total Win', sg(m.win) + '%', Math.round(m.win), 1], ['Total Loss', sg(m.loss) + '%', Math.round(m.loss), 1],
    ['Net', sg(m.net) + '%', Math.round(m.net), 1], ['Avg Loss', sg(m.avgLoss, 2) + '%', +m.avgLoss.toFixed(2), 1],
    ['Streak', String(m.streak), m.streak, -1], ['Max DD', sg(m.dd) + '%', Math.round(m.dd), 1], ['Net w/o top 5%', sg(m.top5) + '%', Math.round(m.top5), 1],
  ];
}
export const HEAD = (first) => [`| ${first} | ` + cols(mx([])).map((c) => c[0]).join(' | ') + ' |', '| :--- |' + ' :---: |'.repeat(cols(mx([])).length)];
export const plain = (label, m) => `| ${label} | ` + cols(m).map((c) => c[1]).join(' | ') + ' |';
const mark = (o, nv, dir) => (dir === 0 || o === nv ? '' : (nv - o) * dir > 0 ? ' 🟢⬆' : ' 🔴⬇');
export const cmp = (label, b, v) => `| ${label} | ` + cols(b).map((c, k) => { const x = cols(v)[k]; return c[1] === x[1] ? x[1] : `${c[1]} → **${x[1]}**${mark(c[2], x[2], c[3])}`; }).join(' | ') + ' |';
const yn = (x) => (x ? '✅' : '❌');
export const GATE_HEAD = ['| Set | 1 WR ≥ 65% | 2 loss & avg loss ≤ ONE | 3 streak & DD ≤ ONE | 4 net w/o top 5% ≥ ONE | 5 PF ≥ ONE | 6 trades ≥ 50% | 7 ≥ 60% stocks profitable | Verdict |', '|---|---|---|---|---|---|---|---|---|'];
export const gateRow = (label, g, r7 = true) => `| ${label} | ${yn(g.r1_wr)} | ${yn(g.r2_loss)} | ${yn(g.r3_streak_dd)} | ${yn(g.r4_top5)} | ${yn(g.r5_pf)} | ${yn(g.r6_count)} | ${r7 ? yn(g.r7_stocks) : 'n/a'} | **${g.pass ? 'PASS' : g.promising ? 'PROMISING' : 'FAIL'}** |`;

// ---- main ------------------------------------------------------------------------------------------------------------------------------
function universeCtx(dataDir) {
  const U = loadEgx100(dataDir), XU = context(U, AXES_SEL);
  const shadow = runSel(U, XU);
  return { U, XU, shadow, M: buildMarket(U, XU, shadow) };
}
function resolveSymbols(spec, extraDir) {
  if (spec === 'open') return splitExtra(extraDir).open;
  if (spec === 'exam') return splitExtra(extraDir).exam;
  return String(spec).split(',').map((s) => s.trim()).filter(Boolean);
}

function main() {
  const args = parseArgs(), t0 = Date.now(), phase = args.phase || 'discovery';
  const dataDir = path.resolve(args.data || 'data/egx-div'), extraDir = path.resolve(args.extra || path.join(path.dirname(dataDir), 'egx-div-extra'));
  const L = [], o = (...s) => L.push(...(s.length ? s : ['']));
  const J = {};
  const { U, XU, shadow, M } = universeCtx(dataDir);
  const ref = runSet(U, XU, DEFAULT).rows, key = (r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(9)}`;
  const A = new Set(ref.map(key)), B = new Set(shadow.map(key)), diff = [...A].filter((k) => !B.has(k)).length + [...B].filter((k) => !A.has(k)).length;
  o(`<!-- rd-selection.mjs --phase ${phase} | UNIVERSE ${U.symbols.length} stocks -->`, '', `Engine check: simSel(no gate) vs simOne(3/3/20/120) on UNIVERSE: ${shadow.length} vs ${ref.length} trades, ${diff} differ: **${diff === 0 ? 'identical' : 'DIFFERENT'}**.`, '');
  if (diff) throw new Error('engine mismatch');
  const runU = (v) => runSel(U, XU, gateMaker(M, U, XU, v));

  if (phase === 'discovery') {
    const disc = (rows) => mx(rows.filter((r) => r.open < CUT));
    const b = disc(shadow); J.base = b;
    o('## ONE on DISCOVERY', '', ...HEAD('Set'), plain('ONE, DISCOVERY', b), '');
    const res = [];
    const runV = (v) => { const m = disc(runU(v)); const x = { id: v.id, k: v.k, m, elig: eligible(b, m) }; res.push(x); return x; };
    for (const s of SINGLES) runV(variant([s.id]));
    // pairs: top 5 eligible singles by WR (if fewer than 2 eligible: top 5 by WR with trades >= 50%), different families
    const singles = res.slice();
    let pool = singles.filter((x) => x.elig);
    if (pool.length < 2) pool = singles.filter((x) => x.m.n >= 0.5 * b.n);
    pool = pool.sort((p, q) => q.m.wr - p.m.wr).slice(0, 5);
    for (let a = 0; a < pool.length; a++) for (let c = a + 1; c < pool.length; c++) if (byId(pool[a].id).fam !== byId(pool[c].id).fam) runV(variant([pool[a].id, pool[c].id]));
    o(`## Every variant on DISCOVERY (${res.length} variants; cap 40)`, '', ...HEAD('ONE → variant'));
    for (const x of res) o(cmp(`${x.id}${x.elig ? ' ✔' : ''}: ${x.k}`, b, x.m));
    o('', '✔ = eligible on DISCOVERY (total loss and avg loss not larger, streak and DD not worse, trades ≥ 50% of ONE).', '');
    const el = res.filter((x) => x.elig).sort((p, q) => q.m.wr - p.m.wr || q.m.top5 - p.m.top5);
    const f1 = el[0] || null;
    const f2 = el.filter((x) => x !== f1 && x.m.wr >= b.wr + 2).sort((p, q) => q.m.top5 - p.m.top5)[0] || null;
    o('## Finalist pick (pre-declared rule)', '', `F1 = highest WR among eligible: **${f1 ? f1.id : 'none'}**. F2 = highest net w/o top 5% among the other eligible variants with WR ≥ ONE + 2 pts: **${f2 ? f2.id : 'none'}**.`, '');
    o('| Variant | Trades | WR | PF | Total loss | Avg loss | Streak | DD | Net w/o top 5% | Net w/o best stock |', '|---|---|---|---|---|---|---|---|---|---|');
    for (const x of [{ id: 'ONE', m: b }, ...el]) o(`| ${x.id} | ${fi(x.m.n)} | ${x.m.wr.toFixed(1)}% | ${x.m.pf.toFixed(2)} | ${sg(x.m.loss)}% | ${sg(x.m.avgLoss, 2)}% | ${x.m.streak} | ${sg(x.m.dd)}% | ${sg(x.m.top5)}% | ${sg(x.m.noBest)}% |`);
    o('');
    J.variants = res.map((x) => ({ id: x.id, k: x.k, elig: x.elig, m: x.m })); J.f1 = f1?.id ?? null; J.f2 = f2?.id ?? null;
  } else if (phase === 'confirm' || phase === 'exam') {
    const names = phase === 'exam' ? [args.finalist] : Object.keys(FINALISTS);
    if (!names.length || names.some((nm) => !FINALISTS[nm])) throw new Error('no such finalist; FINALISTS = ' + Object.keys(FINALISTS).join(','));
    const sets = {};
    if (phase === 'confirm') {
      const E = loadSymbols(extraDir, dataDir, splitExtra(extraDir).open), XE = context(E, AXES_SEL);
      sets['CONFIRM-1'] = { S: U, X: XU, keep: (r) => r.open >= CUT };
      sets['CONFIRM-2'] = { S: E, X: XE, keep: (r) => liquidAt(E.bars[r.sym], r.openIdx) };
    } else {
      const spec = args['symbols-from'] || 'exam';
      if (spec === 'exam' && !args['confirm-exam']) throw new Error('EXAM is run once, by the coordinator: add --confirm-exam');
      const syms = resolveSymbols(spec, extraDir), E = loadSymbols(extraDir, dataDir, syms), XE = context(E, AXES_SEL);
      sets[spec === 'exam' ? 'EXAM' : 'SYMBOLS'] = { S: E, X: XE, keep: (r) => liquidAt(E.bars[r.sym], r.openIdx) };
    }
    for (const [set, { S, X, keep }] of Object.entries(sets)) {
      const b = mx(runSel(S, X).filter(keep)); J[set] = { ONE: b };
      o(`## ${set}`, '', `ONE: ${b.stocks} stocks traded, ${b.profStocks} net-profitable (${b.stocks ? (100 * b.profStocks / b.stocks).toFixed(1) : 0}%); net w/o best stock ${sg(b.noBest)}%.`, '', ...HEAD('ONE → finalist'), plain('ONE', b));
      const gs = [];
      for (const nm of names) {
        const v = variant(FINALISTS[nm]), m = mx(runSel(S, X, gateMaker(M, S, X, v)).filter(keep)), g = gate(b, m, set === 'CONFIRM-1' ? 'CONFIRM-1' : 'CONFIRM-2');
        o(cmp(`${nm}: ${v.id}`, b, m)); gs.push([nm, m, g]); J[set][nm] = { m, g };
      }
      o('', ...GATE_HEAD.map((x, k) => (k === 0 ? x.replace('| Set |', '| Finalist |') : x)));
      for (const [nm, m, g] of gs) o(gateRow(`${nm} (${m.stocks ? (100 * m.profStocks / m.stocks).toFixed(0) : 0}% of ${m.stocks} stocks profitable)`, g, set !== 'CONFIRM-1'));
      o('');
    }
  } else throw new Error('--phase discovery | confirm | exam');
  o(`<!-- run time ${((Date.now() - t0) / 1000).toFixed(0)} s -->`);
  const text = L.join('\n');
  if (args.out) fs.writeFileSync(args.out, text + '\n');
  if (args.json) fs.writeFileSync(args.json, JSON.stringify(J, null, 1));
  process.stdout.write(text + '\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) main();
