// Six "popular algorithmic strategies" on EGX daily, long-only (info only). Protocol: docs/backtests/2026-12-24-algo6-protocol.md
// Fills: signal at bar close, entry at the next open; close-triggered exits at the triggering close.
// Costs: 0.30% commission round trip + slippage per side (0.1% EGX30-listed, 0.2% otherwise).
// Usage: node algo6.mjs            -> out/<variant>.json for all 22 variants
//        node algo6.mjs --rand <variant> --seeds 1,2,3,4,5  -> out/<variant>_rand<seed>.json (same exits, random entries)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSymbol, loadMeta } from '../../data.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DATA = process.env.EGX_DATA || 'G:/tradingViewIndicator/data/egx-div';
const OUT = path.join(HERE, 'out'); fs.mkdirSync(OUT, { recursive: true });
const COMM = 0.30;
const START = '2008-01-01';

// ---------- indicators ----------
export function sma(a, n) {
  const o = new Float64Array(a.length).fill(NaN); let s = 0;
  for (let i = 0; i < a.length; i++) { s += a[i]; if (i >= n) s -= a[i - n]; if (i >= n - 1) o[i] = s / n; }
  return o;
}
export function sd(a, n) {
  const o = new Float64Array(a.length).fill(NaN);
  for (let i = n - 1; i < a.length; i++) { let m = 0; for (let k = i - n + 1; k <= i; k++) m += a[k]; m /= n; let v = 0; for (let k = i - n + 1; k <= i; k++) v += (a[k] - m) ** 2; o[i] = Math.sqrt(v / n); }
  return o;
}
export function ema(a, n) {
  const o = new Float64Array(a.length).fill(NaN); const k = 2 / (n + 1); let e = NaN;
  for (let i = 0; i < a.length; i++) { e = i === 0 ? a[0] : a[i] * k + e * (1 - k); if (i >= n - 1) o[i] = e; }
  return o;
}
export function atr14(bars) {
  const tr = new Float64Array(bars.length);
  for (let i = 0; i < bars.length; i++) { const b = bars[i], pc = i ? bars[i - 1].close : b.close; tr[i] = Math.max(b.high - b.low, Math.abs(b.high - pc), Math.abs(b.low - pc)); }
  return sma(tr, 14);
}
const hiN = (H, i, n) => { let m = -Infinity; for (let k = i - n; k < i; k++) m = Math.max(m, H[k]); return m; };
const loN = (L, i, n) => { let m = Infinity; for (let k = i - n; k < i; k++) m = Math.min(m, L[k]); return m; };

function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

// ---------- generic single-position engine ----------
// strat = { warm, entry(i) -> bool, exit(pos, i) -> reason|null, cap }
export function runSingle(sym, bars, slip, strat, randP = 0, rnd = null) {
  const C = bars.map((b) => b.close), A = atr14(bars);
  const rows = []; let pos = null, flat = 0;
  for (let i = strat.warm; i < bars.length; i++) {
    if (pos) {
      if (i < pos.ei) continue;
      let r = strat.exit(pos, i, C, A);
      if (!r && strat.stopAtr && C[i] <= pos.entry - strat.stopAtr * pos.atr) r = 'stop';
      if (!r && strat.cap && i - pos.ei >= strat.cap) r = 'cap';
      if (r) {
        const px = C[i] * (1 - slip / 100);
        rows.push({ sym, open: bars[pos.ei].date, close: bars[i].date, entry_i: pos.ei, exit_i: i, held: i - pos.ei, reason: r,
          pnl: 100 * (px / pos.entry - 1) - COMM });
        pos = null;
      }
      continue;
    }
    if (i + 1 >= bars.length || !(A[i] > 0)) continue;
    if (bars[i + 1].date < START) { continue; }
    flat++;
    const go = rnd ? rnd() < randP : strat.entry(i, C, A);
    if (go) pos = { ei: i + 1, entry: bars[i + 1].open * (1 + slip / 100), atr: A[i], si: i };
  }
  return { rows, flat };
}

// ---------- strategy definitions ----------
function momStrat(bars, k, stop) {
  const C = bars.map((b) => b.close);
  const monthStart = (i) => i > 0 && bars[i].date.slice(0, 7) !== bars[i - 1].date.slice(0, 7);
  return { warm: k + 1, stopAtr: stop ? 3 : 0,
    entry: (i) => monthStart(i) && C[i] / C[i - k] - 1 > 0,
    exit: (p, i) => (monthStart(i) && C[i] / C[i - k] - 1 <= 0 ? 'mom<=0' : null) };
}
function mrStrat(bars, n, zE) {
  const C = bars.map((b) => b.close), m = sma(C, n), s = sd(C, n);
  const z = (i) => (s[i] > 0 ? (C[i] - m[i]) / s[i] : 0);
  return { warm: n, stopAtr: 3, cap: 20, entry: (i) => z(i) <= -zE, exit: (p, i) => (z(i) >= 0 ? 'z>=0' : null) };
}
function tfStrat(bars, f, sl, stop) {
  const C = bars.map((b) => b.close), ef = ema(C, f), es = ema(C, sl);
  return { warm: sl + 1, stopAtr: stop ? 3 : 0,
    entry: (i) => ef[i] > es[i] && ef[i - 1] <= es[i - 1],
    exit: (p, i) => (ef[i] < es[i] ? 'cross' : null) };
}
function boStrat(bars, n, m) {
  const C = bars.map((b) => b.close), H = bars.map((b) => b.high), L = bars.map((b) => b.low);
  return { warm: Math.max(n, m) + 1, stopAtr: 2,
    entry: (i) => C[i] > hiN(H, i, n), exit: (p, i) => (C[i] < loN(L, i, m) ? 'lowM' : null) };
}

// ---------- martingale (own engine: several lots) ----------
export function runMart(sym, bars, slip, s, randP = 0, rnd = null) {
  const C = bars.map((b) => b.close), A = atr14(bars), m20 = sma(C, 20);
  const M = 2, LV = 4, BUDGET = 1 + 2 + 4 + 8, CAP = 120;
  const rows = []; let pos = null, flat = 0;
  for (let i = 21; i < bars.length; i++) {
    if (pos) {
      if (i < pos.ei) continue;
      if (pos.pending) { pos.lots.push({ px: bars[i].open * (1 + slip / 100), u: pos.pending }); pos.pending = 0; }
      const units = pos.lots.reduce((a, l) => a + l.u, 0), cost = pos.lots.reduce((a, l) => a + l.u * l.px, 0);
      const avg = cost / units, last = pos.lots[pos.lots.length - 1].px;
      let r = null;
      if (C[i] >= avg + pos.atr) r = 'tp';
      else if (pos.lots.length >= LV && C[i] <= last - s * pos.atr) r = 'stop';
      else if (i - pos.ei >= CAP) r = 'cap';
      if (r) {
        const px = C[i] * (1 - slip / 100);
        // money per unit = first lot's money; P&L in units of that money
        const pl = pos.lots.reduce((a, l) => a + l.u * (px / l.px - 1) - l.u * COMM / 100, 0);
        rows.push({ sym, open: bars[pos.ei].date, close: bars[i].date, entry_i: pos.ei, exit_i: i, held: i - pos.ei, reason: r,
          levels: pos.lots.length, pnl: 100 * pl / BUDGET, pnlDeployed: 100 * pl / units });
        pos = null; continue;
      }
      if (pos.lots.length < LV && C[i] <= last - s * pos.atr && i + 1 < bars.length) pos.pending = M ** pos.lots.length;
      continue;
    }
    if (i + 1 >= bars.length || !(A[i] > 0) || bars[i + 1].date < START) continue;
    flat++;
    const go = rnd ? rnd() < randP : C[i] < m20[i] && C[i - 1] >= m20[i - 1];
    if (go) pos = { ei: i + 1, atr: A[i], lots: [{ px: bars[i + 1].open * (1 + slip / 100), u: 1 }], pending: 0 };
  }
  return { rows, flat };
}

// ---------- pairs (long-only) ----------
function logRets(bars) { const o = new Map(); for (let i = 1; i < bars.length; i++) o.set(bars[i].date, Math.log(bars[i].close / bars[i - 1].close)); return o; }
export function pickPairs(U, top = 20) {
  const days = new Set(); for (const s of Object.keys(U)) for (const b of U[s]) if (b.date >= '2010-01-01' && b.date < '2020-01-01') days.add(b.date);
  const nd = days.size, R = {};
  for (const [s, bars] of Object.entries(U)) { const r = logRets(bars); let c = 0; for (const d of days) if (r.has(d)) c++; if (c >= 0.9 * nd) R[s] = r; }
  const syms = Object.keys(R), out = [];
  for (let a = 0; a < syms.length; a++) for (let b = a + 1; b < syms.length; b++) {
    const ra = R[syms[a]], rb = R[syms[b]]; let n = 0, sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0;
    for (const d of days) { const x = ra.get(d), y = rb.get(d); if (x === undefined || y === undefined) continue; n++; sa += x; sb += y; saa += x * x; sbb += y * y; sab += x * y; }
    const cv = sab / n - (sa / n) * (sb / n), r = cv / Math.sqrt((saa / n - (sa / n) ** 2) * (sbb / n - (sb / n) ** 2));
    out.push({ a: syms[a], b: syms[b], r });
  }
  return out.sort((x, y) => y.r - x.r).slice(0, top);
}
// returns per-leg-stock rows. z computed on dates where both trade.
export function runPair(pair, U, meta, zE, rnd = null, randP = {}) {
  const A = U[pair.a], B = U[pair.b];
  const ib = new Map(B.map((b, i) => [b.date, i]));
  const ia = new Map(A.map((b, i) => [b.date, i]));
  const common = A.filter((b) => ib.has(b.date)).map((b) => b.date);
  const la = common.map((d) => Math.log(A[ia.get(d)].close)), lb = common.map((d) => Math.log(B[ib.get(d)].close));
  const W = 250, Z = 60, n = common.length, z = new Float64Array(n).fill(NaN);
  for (let t = W; t < n; t++) {
    let mx = 0, my = 0; for (let k = t - W + 1; k <= t; k++) { mx += lb[k]; my += la[k]; } mx /= W; my /= W;
    let cxy = 0, cxx = 0; for (let k = t - W + 1; k <= t; k++) { cxy += (lb[k] - mx) * (la[k] - my); cxx += (lb[k] - mx) ** 2; }
    const beta = cxx > 0 ? cxy / cxx : 1;
    let m = 0; const sp = []; for (let k = t - Z + 1; k <= t; k++) { const v = la[k] - beta * lb[k]; sp.push(v); m += v; } m /= Z;
    let v = 0; for (const x of sp) v += (x - m) ** 2; v = Math.sqrt(v / Z);
    z[t] = v > 0 ? (sp[Z - 1] - m) / v : NaN;
  }
  const rows = [], flat = {};
  for (const [leg, bars, idx, sign] of [[pair.a, A, ia, -1], [pair.b, B, ib, +1]]) {
    // leg A is bought when z <= -zE (A cheap); leg B when z >= +zE (B cheap)
    const C = bars.map((b) => b.close), At = atr14(bars), slip = slipOf(meta, leg);
    let pos = null; flat[leg] = 0;
    for (let t = W; t < n; t++) {
      const i = idx.get(common[t]);
      if (pos) {
        if (i < pos.ei) continue;
        let r = null;
        if (sign < 0 ? z[t] >= 0 : z[t] <= 0) r = 'z0';
        else if (C[i] <= pos.entry - 3 * pos.atr) r = 'stop';
        else if (i - pos.ei >= 60) r = 'cap';
        if (r) {
          const px = C[i] * (1 - slip / 100);
          rows.push({ sym: leg, pair: `${pair.a}/${pair.b}`, open: bars[pos.ei].date, close: bars[i].date, entry_i: pos.ei, exit_i: i, held: i - pos.ei, reason: r, pnl: 100 * (px / pos.entry - 1) - COMM });
          pos = null;
        }
        continue;
      }
      if (i + 1 >= bars.length || !(At[i] > 0) || bars[i + 1].date < START || !Number.isFinite(z[t])) continue;
      flat[leg]++;
      const go = rnd ? rnd() < (randP[leg] || 0) : (sign < 0 ? z[t] <= -zE : z[t] >= zE);
      if (go) pos = { ei: i + 1, entry: bars[i + 1].open * (1 + slip / 100), atr: At[i] };
    }
  }
  return { rows, flat };
}

function slipOf(meta, s) { return meta[s]?.list === 'EGX30' ? 0.1 : 0.2; }

// ---------- variants ----------
export const VARIANTS = {};
for (const k of [63, 126, 252]) for (const st of [0, 1]) VARIANTS[`MOM-${k}${st ? '-S' : ''}`] = { kind: 'single', mk: (b) => momStrat(b, k, st) };
for (const n of [20, 50]) for (const zE of [2, 2.5]) VARIANTS[`MR-${n}-${zE}`] = { kind: 'single', mk: (b) => mrStrat(b, n, zE) };
for (const [f, s] of [[10, 30], [20, 50], [50, 200]]) for (const st of [0, 1]) VARIANTS[`TF-${f}-${s}${st ? '-S' : ''}`] = { kind: 'single', mk: (b) => tfStrat(b, f, s, st) };
for (const zE of [2, 2.5]) VARIANTS[`PAIR-${zE}`] = { kind: 'pair', zE };
for (const [n, m] of [[20, 10], [55, 20]]) VARIANTS[`BO-${n}-${m}`] = { kind: 'single', mk: (b) => boStrat(b, n, m) };
for (const s of [1, 1.5]) VARIANTS[`MG-${s}`] = { kind: 'mart', s };

function loadU() {
  const meta = loadMeta(DATA), U = {};
  for (const f of fs.readdirSync(DATA)) if (f.endsWith('.csv') && !f.startsWith('_')) { const s = f.slice(0, -4), b = loadSymbol(s, DATA); if (b.length >= 260) U[s] = b; }
  return { U, meta };
}

export function runVariant(name, U, meta, rand = null) {
  const v = VARIANTS[name]; const rows = []; const flat = {};
  if (v.kind === 'pair') {
    const pairs = pickPairs(U);
    for (const p of pairs) { const r = runPair(p, U, meta, v.zE, rand && rng(rand.seed * 7919 + p.a.length * 31 + p.b.charCodeAt(0)), rand?.p || {}); rows.push(...r.rows); for (const [k, x] of Object.entries(r.flat)) flat[k] = (flat[k] || 0) + x; }
    return { rows, flat, pairs };
  }
  for (const [s, bars] of Object.entries(U)) {
    const slip = slipOf(meta, s), rnd = rand ? rng(rand.seed * 100003 + [...s].reduce((a, c) => a * 31 + c.charCodeAt(0), 7)) : null, p = rand ? rand.p[s] || 0 : 0;
    const r = v.kind === 'mart' ? runMart(s, bars, slip, v.s, p, rnd) : runSingle(s, bars, slip, v.mk(bars), p, rnd);
    rows.push(...r.rows); flat[s] = r.flat;
  }
  return { rows, flat };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
  const { U, meta } = loadU();
  const randName = arg('--rand');
  if (randName) {
    const base = runVariant(randName, U, meta);
    const per = {}; for (const r of base.rows) per[r.sym] = (per[r.sym] || 0) + 1;
    const p = {}; for (const [s, f] of Object.entries(base.flat)) p[s] = f ? (per[s] || 0) / f : 0;
    for (const seed of (arg('--seeds') || '1,2,3,4,5').split(',').map(Number)) {
      const r = runVariant(randName, U, meta, { seed, p });
      fs.writeFileSync(path.join(OUT, `${randName}_rand${seed}.json`), JSON.stringify(r.rows));
      console.log(`${randName} rand${seed}: ${r.rows.length} trades (base ${base.rows.length})`);
    }
  } else {
    const only = arg('--only');
    for (const name of Object.keys(VARIANTS)) {
      if (only && !only.split(',').includes(name)) continue;
      const t0 = Date.now(); const r = runVariant(name, U, meta);
      fs.writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify(r.rows));
      if (r.pairs) fs.writeFileSync(path.join(OUT, 'pairs.json'), JSON.stringify(r.pairs, null, 1));
      const w = r.rows.filter((x) => x.pnl > 0).length;
      console.log(`${name}: ${r.rows.length} trades, WR ${(100 * w / r.rows.length).toFixed(1)}%, net ${r.rows.reduce((a, x) => a + x.pnl, 0).toFixed(0)}% (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
    }
  }
}
