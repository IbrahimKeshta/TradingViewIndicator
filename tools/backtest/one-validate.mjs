// Validation of the one-position model (ONE) by the pre-declared protocol in docs/backtests/2026-12-11-one-validation.md.
// The model itself is not changed: `simOne` re-implements runBo (bo-model.mjs) for mode BO|PB|TR with the grid parameters
// and the fill/cost options as arguments, and `--test verify` proves that with the defaults it returns exactly the trades
// of runBo(ONE_CFG) (open, close, result) on every stock.
//
//   node tools/backtest/one-validate.mjs --data data/egx-div --test verify
//   node tools/backtest/one-validate.mjs --data data/egx-div --test random [--seeds 200]
//   node tools/backtest/one-validate.mjs --data data/egx-div --test walkforward [--from 2010 --to 2026]
//   node tools/backtest/one-validate.mjs --data data/egx-div --test sensitivity
//   node tools/backtest/one-validate.mjs --data data/egx-div --test extra [--extra data/egx-div-extra]
//   node tools/backtest/one-validate.mjs --data data/egx-div --test fills
//   node tools/backtest/one-validate.mjs --data data/egx-div --test regime [--shuffles 10000]
//   node tools/backtest/one-validate.mjs --data data/egx-div --test all [--out report.md] [--json out.json]
//   ... --params 3,3,20,120     (target ATR, stop ATR, SMA exit, BO lookback; any test that runs one parameter set)
//
// Every trade is % of entry minus 0.30% commission (the tradePct convention), summed, not compounded. Trades held across
// an unadjusted restructuring (jumpDays / spansJump) are left out, as everywhere in this folder.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EGX30_LIST } from './ict-engine.mjs';
import { UNIVERSE, EGX_CFG } from './scan-core.mjs';
import { parseArgs } from './egx100-common.mjs';
import { jumpDays, spansJump } from './standard-report.mjs';
import { loadSymbol, loadMeta, loadIndexBars } from './data.mjs';
import { loadEgx100, rowsOf } from './win-loss-search.mjs';
import { boContext, boRows } from './bo-v2-search.mjs';
import { ONE_CFG } from './bo-model.mjs';

const COMM = 0.30, BANK = ONE_CFG.bank; // 1/3, the same expression as runBo so results match to the bit
const E30 = new Set(EGX30_LIST.split(',').filter(Boolean));

// ---- parameters ------------------------------------------------------------------------------------------------------------
export const DEFAULT = Object.freeze({ tAtr: 3, sAtr: 3, sma: 20, look: 120 });
export const AXES = Object.freeze({ tAtr: [2, 3, 4], sAtr: [2.5, 3, 3.5], sma: [15, 20, 30], look: [90, 120, 150] });
export const paramKey = (p) => `${p.tAtr}/${p.sAtr}/${p.sma}/${p.look}`;
export function grid(axes = AXES) {
  const out = [];
  for (const tAtr of axes.tAtr) for (const sAtr of axes.sAtr) for (const sma of axes.sma) for (const look of axes.look) out.push({ tAtr, sAtr, sma, look });
  return out;
}
// one-step neighbours: one parameter moved one grid step, the others at the default
export function neighbours(def = DEFAULT, axes = AXES) {
  const out = [];
  for (const k of Object.keys(axes)) {
    const a = axes[k], i = a.indexOf(def[k]);
    if (i < 0) throw new Error(`default ${k}=${def[k]} not on the grid`);
    for (const j of [i - 1, i + 1]) if (j >= 0 && j < a.length) out.push({ ...def, [k]: a[j] });
  }
  return out;
}
// "3,3,20,120" or '{"tAtr":4}' -> full parameter object
export function parseParams(s) {
  if (s === undefined || s === true || s === '') return { ...DEFAULT };
  const t = String(s).trim();
  let p;
  if (t.startsWith('{')) p = { ...DEFAULT, ...JSON.parse(t) };
  else {
    const v = t.split(',').map(Number);
    if (v.length !== 4 || v.some((x) => !Number.isFinite(x))) throw new Error('--params wants tAtr,sAtr,sma,look, e.g. 3,3,20,120');
    p = { tAtr: v[0], sAtr: v[1], sma: v[2], look: v[3] };
  }
  for (const k of Object.keys(DEFAULT)) if (!(Number.isFinite(p[k]) && p[k] > 0)) throw new Error(`bad parameter ${k}`);
  return p;
}
// Walk-forward pick (pre-declared): among the candidates whose training trades have WR >= 60% and n >= 100, the highest PF
// (ties: higher WR, then grid order). No candidate qualifies -> the frozen default, flagged.
export function selectParams(cands, { minWr = 60, minN = 100, fallback = DEFAULT } = {}) {
  const ok = cands.filter((c) => c.m.n >= minN && c.m.wr >= minWr);
  if (!ok.length) return { params: { ...fallback }, fallback: true };
  const best = ok.reduce((b, c) => (c.m.pf > b.m.pf || (c.m.pf === b.m.pf && c.m.wr > b.m.wr) ? c : b));
  return { params: best.params, fallback: false };
}
// realistic-fill options: slippage % per side by index, target buffer, next-bar-open entry
export const FILLS = Object.freeze({
  base: {},
  slip: { slip: true },
  tgtBuf: { tgtBuf: true },
  nextOpen: { nextOpen: true },
  combined: { slip: true, tgtBuf: true, nextOpen: true },
});
export const slipFor = (sym) => (E30.has(sym) ? 0.1 : 0.2);

// ---- series -------------------------------------------------------------------------------------------------------------------
const smaS = (a, n) => { const o = new Float64Array(a.length).fill(NaN); let s = 0; for (let i = 0; i < a.length; i++) { s += a[i]; if (i >= n) s -= a[i - n]; if (i >= n - 1) o[i] = s / n; } return o; };
const highest = (a, n) => { const o = new Float64Array(a.length).fill(NaN); for (let i = n - 1; i < a.length; i++) { let h = -Infinity; for (let k = i - n + 1; k <= i; k++) h = Math.max(h, a[k]); o[i] = h; } return o; };
// extends prepBo's series (bo-model.mjs) with the grid's SMA and lookback lengths and the open
export function extendPrep(p, axes = AXES) {
  p.O = Float64Array.from(p.bars, (b) => b.open);
  p.smaN = {}; for (const n of new Set([20, ...axes.sma])) p.smaN[n] = n === 20 ? p.sma20 : smaS(p.C, n);
  p.hiN = {}; for (const n of new Set([120, ...axes.look])) p.hiN[n] = p.hi[n] || highest(p.H, n);
  return p;
}

// ---- RNG -----------------------------------------------------------------------------------------------------------------------
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---- simulator (mirror of runBo / exitAt for the one-trade modes) ----------------------------------------------------------------
// mode: 'BO|PB|TR' (ONE), 'BO', 'PB', 'TR', or 'random' (opt.q = entry probability per flat eligible bar, opt.rand).
// Returns { rows, flatEligible } where flatEligible counts the eligible bars on which the stock was flat.
export function simOne(sym, p, ict, params = DEFAULT, opt = {}) {
  const { tAtr, sAtr, sma, look } = params, mode = opt.mode || 'BO|PB|TR', N = 120;
  const C = p.C, H = p.H, n = C.length, hi = p.hiN[look], trail = p.smaN[sma];
  if (!hi || !trail) throw new Error(`series missing for look ${look} / sma ${sma}: run extendPrep with these axes`);
  const slip = opt.slip ? slipFor(sym) / 100 : 0, tick = opt.mintick ?? 0.01;
  const boHit = (k) => k >= 2 && C[k] > hi[k - 1] && C[k - 1] <= hi[k - 2];
  const pb = (k) => !!ict?.PB?.has(k), tr = (k) => !!ict?.TR?.has(k);
  const signal = (i) => {
    if (mode === 'random') return opt.rand() < opt.q ? 'RND' : null;
    if (mode === 'BO') return boHit(i) ? 'BO' : null;
    if (mode === 'PB') return pb(i) ? 'PB' : null;
    if (mode === 'TR') return tr(i) ? 'TR' : null;
    return boHit(i) ? 'BO' : pb(i) ? 'PB' : tr(i) ? 'TR' : null;
  };
  const exitAt = (i0, e, stp, tgt) => {
    const hitLvl = opt.tgtBuf ? tgt + Math.max(tick, 0.001 * tgt) : tgt;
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
      if (H[i] >= hitLvl) { const r = rest(i); return r ? { j: r.j, price: BANK * tgt + (1 - BANK) * r.price, tBar: i, reason: 'Target, then ' + r.reason } : null; }
      if (i === i0 + N) return { j: i, price: C[i], reason: 'Time' };
    }
    return null;
  };
  const rows = [];
  let busyUntil = -1, flatEligible = 0;
  for (let i = 260; i < n - 2; i++) {
    if (i <= busyUntil) continue;
    if (!(p.atr[i] / C[i] >= 0.005) || !(p.vol20[i - 1] > 0)) continue;
    flatEligible++;
    const src = signal(i);
    if (!src) continue;
    const a = p.atr[i], e = opt.nextOpen ? p.O[i + 1] : C[i];
    if (!(e > 0)) continue;
    const stp = e - sAtr * a, tgt = e + tAtr * a;
    const x = exitAt(i, e, stp, tgt);
    if (!x) continue;
    busyUntil = x.j;
    const pnl = 100 * ((x.price * (1 - slip)) / (e * (1 + slip)) - 1) - COMM, stopPct = 100 * (e - stp) / e;
    rows.push({ sym, open: p.bars[i].date, close: p.bars[x.j].date, t: p.bars[i].time, pnl, R: pnl / stopPct, stopPct, bars: x.j - i, src,
      reason: x.reason, targetHit: x.tBar !== undefined, openIdx: i, closeIdx: x.j,
      ixUp: Number.isFinite(p.ixS[i]) ? p.ixC[i] > p.ixS[i] : null });
  }
  return { rows, flatEligible };
}

// ---- context and universe runs -------------------------------------------------------------------------------------------------
export function context(S, axes = AXES) {
  const X = boContext(S);
  for (const s of S.symbols) extendPrep(X.prep[s], axes);
  return X;
}
export function runSet(S, X, params = DEFAULT, opt = {}) {
  const rows = [], flat = {};
  for (const s of S.symbols) {
    const r = simOne(s, X.prep[s], X.ict[s], params, { ...opt, mintick: S.meta[s]?.mintick ?? 0.01, ...(opt.perSym ? opt.perSym(s) : {}) });
    flat[s] = { n: 0, flat: r.flatEligible };
    for (const t of r.rows) if (!spansJump(X.jumps, t)) { rows.push(t); flat[s].n++; }
  }
  return { rows, flat };
}

// ---- metrics ---------------------------------------------------------------------------------------------------------------------
const byEntry = (rows) => [...rows].sort((a, b) => a.t - b.t || (a.sym < b.sym ? -1 : a.sym > b.sym ? 1 : 0));
export function streakDd(pnls) {
  let streak = 0, cur = 0, eq = 0, peak = 0, dd = 0;
  for (const x of pnls) { cur = x <= 0 ? cur + 1 : 0; if (cur > streak) streak = cur; eq += x; if (eq > peak) peak = eq; if (eq - peak < dd) dd = eq - peak; }
  return { streak, dd };
}
export function met(rows) {
  const n = rows.length;
  let win = 0, loss = 0, wins = 0, R = 0;
  for (const r of rows) { R += r.R ?? 0; if (r.pnl > 0) { win += r.pnl; wins++; } else loss += r.pnl; }
  const { streak, dd } = streakDd(byEntry(rows).map((r) => r.pnl));
  return { n, wins, lost: n - wins, wr: n ? 100 * wins / n : 0, pf: loss ? win / -loss : (n ? 99 : 0), avg: n ? (win + loss) / n : 0, win, loss, net: win + loss, avgR: n ? R / n : 0, streak, dd };
}
const quant = (xs, q) => { const a = [...xs].sort((x, y) => x - y); const k = (a.length - 1) * q, lo = Math.floor(k), hi = Math.ceil(k); return a[lo] + (a[hi] - a[lo]) * (k - lo); };

// ---- formatting --------------------------------------------------------------------------------------------------------------------
const fi = (x) => Math.round(x).toLocaleString('en-US');
const sg = (x, d = 0) => (x >= 0 ? '+' : '-') + (d ? Math.abs(x).toFixed(d) : fi(Math.abs(x)));
// [label, text, value, direction (+1 higher better, -1 lower better, 0 none)]
function cols(m) {
  return [
    ['Trades', fi(m.n), m.n, 0], ['Won', fi(m.wins), m.wins, 0], ['Lost', fi(m.lost), m.lost, 0],
    ['Win Rate', m.wr.toFixed(1) + '%', +m.wr.toFixed(1), 1], ['PF', m.pf.toFixed(2), +m.pf.toFixed(2), 1],
    ['Avg Return', sg(m.avg, 2) + '%', +m.avg.toFixed(2), 1], ['Avg R', sg(m.avgR, 2), +m.avgR.toFixed(2), 1],
    ['Total Win', sg(m.win) + '%', Math.round(m.win), 1], ['Total Loss', sg(m.loss) + '%', Math.round(m.loss), 1],
    ['Net', sg(m.net) + '%', Math.round(m.net), 1], ['Losing Streak', String(m.streak), m.streak, -1], ['Max DD', sg(m.dd) + '%', Math.round(m.dd), 1],
  ];
}
export const TABLE_HEAD = (first) => [`| ${first} | ` + cols(met([])).map((c) => c[0]).join(' | ') + ' |', '| :--- |' + ' :---: |'.repeat(12)];
export const plainRow = (label, m) => `| ${label} | ` + cols(m).map((c) => c[1]).join(' | ') + ' |';
const mark = (o, nv, dir) => (dir === 0 || o === nv ? '' : (nv - o) * dir > 0 ? ' 🟢⬆' : ' 🔴⬇');
export const cmpRow = (label, mb, mv) => `| ${label} | ` + cols(mb).map((c, k) => { const v = cols(mv)[k]; return `${c[1]} → **${v[1]}**${mark(c[2], v[2], c[3])}`; }).join(' | ') + ' |';

// ---- tests -----------------------------------------------------------------------------------------------------------------------------
function testVerify(S, X, o) {
  const ref = boRows(S, X, ONE_CFG), mine = runSet(S, X, DEFAULT).rows;
  const key = (r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(9)}`;
  const a = new Set(ref.map(key)), b = new Set(mine.map(key));
  const onlyRef = [...a].filter((k) => !b.has(k)), onlyMine = [...b].filter((k) => !a.has(k));
  o('## Engine check', '', `simOne(default 3/3/20/120) vs runBo(ONE_CFG): ${mine.length} vs ${ref.length} trades; only in runBo ${onlyRef.length}, only in simOne ${onlyMine.length}: **${onlyRef.length + onlyMine.length === 0 ? 'identical' : 'DIFFERENT'}**.`, '');
  return { identical: onlyRef.length + onlyMine.length === 0, n: mine.length };
}

function testRandom(S, X, o, { seeds = 200, params = DEFAULT } = {}) {
  o('## Test 1: random-entry benchmark (in-sample universe; the benchmark itself is not tuned)', '');
  o(`Same 101 stocks and bars, same exits (${paramKey(params)}), same eligibility (260-bar warmup, ATR >= 0.5% of price, volume SMA20 > 0, one position at a time). `
    + `A random entry fires on each flat eligible bar with probability q = (the signal's trades on that stock) / (flat eligible bars in the signal's run), so each stock keeps the signal's entry density. ${seeds} seeds per row.`, '');
  o('| Entries | Actual trades | Actual WR | Actual PF | Actual net | Random trades (median) | Random WR median [5%–95%] | Random PF median [5%–95%] | Random net median | Seeds with WR >= actual | ΔWR vs median | ΔPF vs median |', '|---|---|---|---|---|---|---|---|---|---|---|---|');
  const out = {};
  for (const mode of ['BO|PB|TR', 'BO', 'PB', 'TR']) {
    const act = runSet(S, X, params, { mode }), ma = met(act.rows);
    const q = Object.fromEntries(Object.entries(act.flat).map(([s, f]) => [s, f.flat ? f.n / f.flat : 0]));
    const rs = [];
    for (let seed = 1; seed <= seeds; seed++) {
      const symIdx = Object.fromEntries(S.symbols.map((s, k) => [s, k]));
      const r = runSet(S, X, params, { mode: 'random', perSym: (s) => ({ q: q[s], rand: rng(seed * 7919 + symIdx[s] * 104729) }) });
      const m = met(r.rows); rs.push({ n: m.n, wr: m.wr, pf: m.pf, net: m.net });
    }
    const med = (k) => quant(rs.map((x) => x[k]), 0.5), p5 = (k) => quant(rs.map((x) => x[k]), 0.05), p95 = (k) => quant(rs.map((x) => x[k]), 0.95);
    const geq = rs.filter((x) => x.wr >= ma.wr).length;
    const dWr = ma.wr - med('wr'), dPf = ma.pf - med('pf');
    out[mode] = { actual: ma, randMedian: { n: med('n'), wr: med('wr'), pf: med('pf'), net: med('net') }, p5: { wr: p5('wr'), pf: p5('pf') }, p95: { wr: p95('wr'), pf: p95('pf') }, dWr, dPf, geq };
    o(`| ${mode === 'BO|PB|TR' ? '**ONE (BO \\| PB \\| TR)**' : mode + ' only'} | ${fi(ma.n)} | ${ma.wr.toFixed(1)}% | ${ma.pf.toFixed(2)} | ${sg(ma.net)}% | ${fi(med('n'))} | ${med('wr').toFixed(1)}% [${p5('wr').toFixed(1)}–${p95('wr').toFixed(1)}] | ${med('pf').toFixed(2)} [${p5('pf').toFixed(2)}–${p95('pf').toFixed(2)}] | ${sg(med('net'))}% | ${geq} / ${seeds} | ${sg(dWr, 1)} | ${sg(dPf, 2)} |`);
  }
  const one = out['BO|PB|TR'], pass = one.dWr >= 5 && one.dPf >= 0.3;
  o('', `**Verdict (rule: ONE beats the random median by >= 5 WR points AND >= 0.3 PF): ${pass ? 'PASS' : 'FAIL'}** (ΔWR ${sg(one.dWr, 1)} pts, ΔPF ${sg(one.dPf, 2)}). Label: in-sample universe and years; the random control removes the entry, not the data snooping.`, '');
  return { pass, ...out };
}

function allCombos(S, X) {
  const res = new Map();
  for (const p of grid()) res.set(paramKey(p), { params: p, rows: runSet(S, X, p).rows });
  return res;
}

function testSensitivity(S, X, o, combos) {
  o('## Test 3: parameter sensitivity (81 combinations, EGX100 full history, in-sample)', '');
  o('Target ATR / stop ATR / SMA exit / BO lookback. **Bold** = default, ◆ = a one-step neighbour of the default.', '');
  o('| Params | Trades | WR | PF | Net % | Total loss % | Losing streak | Max DD % | Avg R |', '|---|---|---|---|---|---|---|---|---|');
  const nb = new Set(neighbours().map(paramKey)), table = [];
  for (const { params, rows } of combos.values()) {
    const m = met(rows), k = paramKey(params);
    table.push({ k, params, m, nb: nb.has(k) });
    const lab = k === paramKey(DEFAULT) ? `**${k}**` : nb.has(k) ? `${k} ◆` : k;
    o(`| ${lab} | ${fi(m.n)} | ${m.wr.toFixed(1)}% | ${m.pf.toFixed(2)} | ${sg(m.net)} | ${sg(m.loss)} | ${m.streak} | ${sg(m.dd)} | ${sg(m.avgR, 2)} |`);
  }
  const nbs = table.filter((t) => t.nb), fails = nbs.filter((t) => !(t.m.wr >= 60 && t.m.pf >= 2));
  const wrs = table.map((t) => t.m.wr), pfs = table.map((t) => t.m.pf);
  o('', `Whole grid: WR ${Math.min(...wrs).toFixed(1)}–${Math.max(...wrs).toFixed(1)}%, PF ${Math.min(...pfs).toFixed(2)}–${Math.max(...pfs).toFixed(2)}; ${table.filter((t) => t.m.wr >= 60 && t.m.pf >= 2).length} of 81 have WR >= 60% and PF >= 2.`, '');
  o('Neighbours of the default:', '', ...TABLE_HEAD('Default → neighbour'));
  const base = met(combos.get(paramKey(DEFAULT)).rows);
  for (const t of nbs) o(cmpRow(`3/3/20/120 → ${t.k}`, base, t.m));
  const pass = fails.length === 0;
  o('', `**Verdict (rule: every one-step neighbour has WR >= 60% and PF >= 2): ${pass ? 'PASS' : 'FAIL'}**${fails.length ? ' (failing: ' + fails.map((t) => `${t.k} WR ${t.m.wr.toFixed(1)}% PF ${t.m.pf.toFixed(2)}`).join('; ') + ')' : ''}. Label: in-sample.`, '');
  return { pass, table: table.map((t) => ({ k: t.k, n: t.m.n, wr: t.m.wr, pf: t.m.pf, loss: t.m.loss, net: t.m.net, streak: t.m.streak, dd: t.m.dd, nb: t.nb })), fails: fails.map((t) => t.k) };
}

function testWalkForward(S, X, o, combos, { from = 2010, to = 2026 } = {}) {
  o('## Test 2: anchored yearly walk-forward (out-of-sample for the parameter choice)', '');
  o(`For each test year Y (${from}–${to}): every one of the 81 combinations is scored on the trades **closed before Y-01-01** (all years from 2001). Pick = highest PF among combinations with training WR >= 60% and n >= 100 (ties: higher WR); none qualifying -> the frozen default 3/3/20/120 (flagged). The pick is then scored on the trades **opened in Y**. Trades come from one full-history run per combination: every series and the ICT engine are causal, so a trade closed before Y used bars before Y only.`, '');
  o('| Test year | Pick (tAtr/sAtr/SMA/look) | Train n | Train WR | Train PF | OOS trades | OOS WR | OOS PF | OOS net % | Default in Y: n / WR / PF |', '|---|---|---|---|---|---|---|---|---|---|');
  const oos = [], dflt = [], picks = [];
  for (let Y = from; Y <= to; Y++) {
    const cut = `${Y}-01-01`, next = `${Y + 1}-01-01`;
    const cands = [...combos.values()].map((c) => ({ params: c.params, m: met(c.rows.filter((r) => r.close < cut)) }));
    const sel = selectParams(cands), k = paramKey(sel.params), tm = cands.find((c) => paramKey(c.params) === k).m;
    const test = combos.get(k).rows.filter((r) => r.open >= cut && r.open < next), mt = met(test);
    const dRows = combos.get(paramKey(DEFAULT)).rows.filter((r) => r.open >= cut && r.open < next), md = met(dRows);
    oos.push(...test); dflt.push(...dRows); picks.push({ Y, k, fallback: sel.fallback, train: tm, test: mt });
    o(`| ${Y} | ${k}${sel.fallback ? ' (fallback)' : ''} | ${fi(tm.n)} | ${tm.wr.toFixed(1)}% | ${tm.pf.toFixed(2)} | ${fi(mt.n)} | ${mt.wr.toFixed(1)}% | ${mt.pf.toFixed(2)} | ${sg(mt.net)} | ${md.n} / ${md.wr.toFixed(1)}% / ${md.pf.toFixed(2)} |`);
  }
  const mo = met(oos), md = met(dflt);
  const cnt = {}; for (const p of picks) cnt[p.k] = (cnt[p.k] || 0) + 1;
  o('', ...TABLE_HEAD(`Pooled ${from}–${to}`), plainRow('Frozen default 3/3/20/120 (same years; in-sample choice)', md), plainRow('**Walk-forward picks (OOS)**', mo), cmpRow('default → walk-forward', md, mo));
  o('', `Pick stability: ${Object.entries(cnt).sort((a, b) => b[1] - a[1]).map(([k, c]) => `${k} x${c}`).join(', ')}.`, '');
  const pass = mo.wr >= 62 && mo.pf >= 2.0;
  o(`**Verdict (rule: pooled OOS WR >= 62% and PF >= 2.0): ${pass ? 'PASS' : 'FAIL'}** (WR ${mo.wr.toFixed(1)}%, PF ${mo.pf.toFixed(2)}, ${fi(mo.n)} trades). Label: OOS for the parameter choice; the model family, the signals and the grid were designed on these same years, so this is not a clean OOS test of the model.`, '');
  return { pass, oos: mo, dflt: md, picks: picks.map((p) => ({ Y: p.Y, k: p.k, fallback: p.fallback, trainN: p.train.n, trainWr: p.train.wr, trainPf: p.train.pf, n: p.test.n, wr: p.test.wr, pf: p.test.pf, net: p.test.net })) };
}

// thin rule of extra-dry-run.mjs (dull-elephant branch), copied verbatim: under 262 bars or median close x volume over the
// last 250 bars under 100,000 EGP
export const THIN_TURNOVER = 100000;
export function isThin(bars) {
  if (bars.length < 262) return true;
  const t = bars.slice(-250).map((b) => b.close * b.volume).sort((a, b) => a - b);
  return (t[124] + t[125]) / 2 < THIN_TURNOVER;
}
export function loadExtra(dir, indexDir) {
  const symbols = fs.readdirSync(dir).filter((f) => f.endsWith('.csv') && !f.startsWith('_')).map((f) => f.slice(0, -4)).filter((s) => !UNIVERSE.includes(s)).sort();
  return { symbols, bars: Object.fromEntries(symbols.map((s) => [s, loadSymbol(s, dir)])), meta: { ...loadMeta(dir) }, indexBars: loadIndexBars(indexDir) };
}

function testExtra(S0, o, extraDir, dataDir, params = DEFAULT) {
  o('## Test 4: the stocks outside EGX30/EGX70 (quasi-out-of-sample)', '');
  const E = loadExtra(extraDir, dataDir);
  const thin = new Set(E.symbols.filter((s) => isThin(E.bars[s]))), liquid = E.symbols.filter((s) => !thin.has(s));
  const X = context(E), { rows } = runSet(E, X, params);
  const L = rows.filter((r) => !thin.has(r.sym)), T = rows.filter((r) => thin.has(r.sym));
  const per = {}; for (const r of L) per[r.sym] = (per[r.sym] || 0) + r.pnl;
  const traded = Object.keys(per), prof = traded.filter((s) => per[s] > 0);
  const base = met(runSet(S0.S, S0.X, params).rows), ml = met(L);
  o(`${E.symbols.length} stocks in \`${path.basename(extraDir)}\` (not in UNIVERSE); thin = under 262 bars or median turnover (close x volume, last 250 bars) under ${fi(THIN_TURNOVER)} EGP (the \`isThin\` rule of \`extra-dry-run.mjs\`): ${thin.size} thin, **${liquid.length} liquid**. These stocks were dry-run once in aggregate (extra-dry-run.mjs) and never used for tuning.`, '');
  o(...TABLE_HEAD('Set'), plainRow('EGX100 (in-sample reference)', base), plainRow(`**Extra, liquid (${liquid.length} stocks)**`, ml), plainRow(`Extra, thin (${thin.size}, for information)`, met(T)), cmpRow('EGX100 → extra liquid', base, ml));
  const share = traded.length ? 100 * prof.length / traded.length : 0;
  o('', `Liquid stocks with at least one trade: ${traded.length}; net-profitable: ${prof.length} (${share.toFixed(1)}%). Worst: ${traded.sort((a, b) => per[a] - per[b]).slice(0, 5).map((s) => `${s} ${sg(per[s])}%`).join(', ')}.`, '');
  const top = met(dropTopWinners(L)), noBest = (() => { const best = traded.reduce((b, s) => (per[s] > per[b] ? s : b), traded[0]); return { best, m: met(L.filter((r) => r.sym !== best)) }; })();
  o(`Without the top 5% of winners: WR ${top.wr.toFixed(1)}%, PF ${top.pf.toFixed(2)}, net ${sg(top.net)}%. Without the best stock (${noBest.best}): WR ${noBest.m.wr.toFixed(1)}%, PF ${noBest.m.pf.toFixed(2)}.`, '');
  const pass = ml.wr >= 60 && share >= 60;
  o(`**Verdict (rule: liquid extra stocks WR >= 60% and >= 60% of stocks net-profitable): ${pass ? 'PASS' : 'FAIL'}** (WR ${ml.wr.toFixed(1)}%, ${share.toFixed(1)}% of stocks profitable). Label: quasi-out-of-sample (seen once in aggregate, not tuned).`, '');
  return { pass, liquid: liquid.length, thin: thin.size, m: ml, share, traded: traded.length, prof: prof.length, top5: top, base };
}

function testFills(S, X, o, params = DEFAULT) {
  o('## Test 5: realistic fills and costs (in-sample)', '');
  o('(a) slippage per side: 0.1% on EGX30 names, 0.2% on EGX70 names, on entry and on both exit legs, on top of the 0.30% commission; (b) the target fills only if the high exceeds it by max(one tick, 0.1%) (filled at the target); (c) entry at the next bar\'s open instead of the signal close (stop and target re-anchored on that fill with the signal bar\'s ATR; exit timing unchanged).', '');
  const base = met(runSet(S, X, params).rows), out = {};
  o(...TABLE_HEAD('Baseline → variant'));
  for (const [name, opt] of Object.entries(FILLS)) { if (name === 'base') continue; const m = met(runSet(S, X, params, opt).rows); out[name] = m; o(cmpRow(name, base, m)); }
  const drop = base.wr - out.combined.wr, pass = drop <= 3;
  o('', `**Verdict (rule: combined WR drops <= 3 points): ${pass ? 'PASS' : 'FAIL'}** (WR ${base.wr.toFixed(1)}% → ${out.combined.wr.toFixed(1)}%, drop ${drop.toFixed(1)} pts; PF ${base.pf.toFixed(2)} → ${out.combined.pf.toFixed(2)}). Label: in-sample.`, '');
  return { pass, base, ...out, drop };
}

export function dropTopWinners(rows, frac = 0.05) {
  const w = rows.filter((r) => r.pnl > 0).sort((a, b) => b.pnl - a.pnl), k = Math.ceil(frac * w.length), cut = new Set(w.slice(0, k));
  return rows.filter((r) => !cut.has(r));
}

function testRegime(S, X, o, { shuffles = 10000, params = DEFAULT } = {}) {
  o('## Test 6: regime and loss profile (in-sample, no pass rule)', '');
  const rows = runSet(S, X, params).rows, base = met(rows);
  o('### By entry year', '', ...TABLE_HEAD('Year'));
  const years = [...new Set(rows.map((r) => r.open.slice(0, 4)))].sort(), perYear = {};
  for (const y of years) { const m = met(rows.filter((r) => r.open.startsWith(y))); perYear[y] = m; o(plainRow(y, m)); }
  o(plainRow('**All**', base), '');
  o('### By EGX30 regime at entry (index close vs its SMA200 on the signal date)', '', ...TABLE_HEAD('Regime'));
  const up = met(rows.filter((r) => r.ixUp === true)), dn = met(rows.filter((r) => r.ixUp === false)), na = met(rows.filter((r) => r.ixUp === null));
  o(plainRow('EGX30 above SMA200', up), plainRow('EGX30 below SMA200', dn), ...(na.n ? [plainRow('no index SMA200 yet', na)] : []), '');
  // Monte Carlo
  const pn = byEntry(rows).map((r) => r.pnl), R = rng(20261211), st = [], dd = [];
  const a = pn.slice();
  for (let s = 0; s < shuffles; s++) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
    const x = streakDd(a); st.push(x.streak); dd.push(x.dd);
  }
  const mc = { streakMed: quant(st, 0.5), streak95: quant(st, 0.95), ddMed: quant(dd, 0.5), dd95: quant(dd, 0.05), streakAct: base.streak, ddAct: base.dd,
    streakPctile: 100 * st.filter((x) => x <= base.streak).length / st.length, ddPctile: 100 * dd.filter((x) => x >= base.dd).length / dd.length };
  o(`### Monte Carlo: ${fi(shuffles)} shuffles of the trade order (summed %)`, '');
  o('| Measure | Actual (entry order) | Shuffled median | Shuffled 95th pct (worse) | Actual is milder than |', '|---|---|---|---|---|');
  o(`| Longest losing streak | ${mc.streakAct} | ${mc.streakMed} | ${mc.streak95} | ${(100 - mc.streakPctile).toFixed(1)}% of shuffles are longer |`);
  o(`| Max drawdown | ${sg(mc.ddAct)}% | ${sg(mc.ddMed)}% | ${sg(mc.dd95)}% | ${(100 - mc.ddPctile).toFixed(1)}% of shuffles are deeper |`, '');
  // concentration
  const top = met(dropTopWinners(rows)), nTop = rows.length - dropTopWinners(rows).length;
  // reference: the ICT EGX Daily preset (PB + TR, two slots) on the same bars, the model ONE replaced
  const ict = rowsOf(S, EGX_CFG(true), X.jumps).map((r) => ({ ...r, t: Date.parse(r.open) / 1000 })), mi = met(ict), miTop = met(dropTopWinners(ict));
  o(`### Concentration: without the top 5% of winners (${nTop} trades)`, '', ...TABLE_HEAD('Set'), plainRow('ONE, all trades', base), plainRow('ONE without the top 5% of winners', top), cmpRow('ONE: all → without top 5%', base, top),
    plainRow('ICT EGX Daily (PB + TR), all trades (reference)', mi), plainRow('ICT EGX Daily without its top 5% of winners', miTop), cmpRow('ICT without top 5% → ONE without top 5%', miTop, top), '',
    'Avg R for ICT is the engine net R (its own stop distance); for ONE it is the % result over the 3-ATR stop distance.', '');
  // loss autopsy
  o('### Loss autopsy (losing trades by exit)', '', '| Exit of the trade | Losers | Share | Avg loss % | Total loss % | Avg R |', '|---|---|---|---|---|---|');
  const losers = rows.filter((r) => r.pnl <= 0), groups = {};
  for (const r of losers) (groups[r.reason] ||= []).push(r);
  const aut = [];
  for (const [k, g] of Object.entries(groups).sort((x, y) => y[1].length - x[1].length)) {
    const tot = g.reduce((s, r) => s + r.pnl, 0), rr = g.reduce((s, r) => s + r.R, 0) / g.length;
    aut.push({ reason: k, n: g.length, avg: tot / g.length, tot, avgR: rr });
    o(`| ${k.replace('Trail', 'close < SMA' + params.sma).replace('Time', `${120}-bar cap`)} | ${g.length} | ${(100 * g.length / losers.length).toFixed(1)}% | ${sg(tot / g.length, 2)} | ${sg(tot)} | ${sg(rr, 2)} |`);
  }
  const tl = losers.reduce((s, r) => s + r.pnl, 0);
  o(`| **All losers** | ${losers.length} | 100% | ${sg(tl / losers.length, 2)} | ${sg(tl)} | ${sg(losers.reduce((s, r) => s + r.R, 0) / losers.length, 2)} |`, '');
  return { perYear: Object.fromEntries(Object.entries(perYear).map(([y, m]) => [y, { n: m.n, wr: m.wr, pf: m.pf, net: m.net }])), up, dn, na, mc, top, base, ict: mi, ictTop: miTop, autopsy: aut };
}

// ---- main -----------------------------------------------------------------------------------------------------------------------------
function main() {
  const args = parseArgs();
  const dataDir = path.resolve(args.data || 'data/egx-div'), test = args.test || 'all', params = parseParams(args.params);
  const L = [], o = (...s) => L.push(...(s.length ? s : ['']));
  const t0 = Date.now();
  const U = loadEgx100(dataDir), S = { ...U }, X = context(S);
  const last = Math.max(...S.symbols.map((s) => S.bars[s].length ? Date.parse(S.bars[s].at(-1).date) : 0));
  o(`<!-- one-validate.mjs --test ${test} --data ${args.data || 'data/egx-div'} | ${S.symbols.length} stocks, bars to ${new Date(last).toISOString().slice(0, 10)} | params ${paramKey(params)} -->`, '');
  const J = {};
  const want = (t) => test === 'all' || test.split(',').includes(t);
  if (want('verify')) J.verify = testVerify(S, X, o);
  if (want('baseline') || test === 'all') { const m = met(runSet(S, X, params).rows); J.baseline = m; o('## Baseline (in-sample)', '', ...TABLE_HEAD('Set'), plainRow(`ONE ${paramKey(params)}, EGX100 2001–2026`, m), ''); }
  if (want('random')) J.random = testRandom(S, X, o, { seeds: +(args.seeds || 200), params });
  let combos = null;
  if (want('walkforward') || want('sensitivity')) combos = allCombos(S, X);
  if (want('walkforward')) J.walkforward = testWalkForward(S, X, o, combos, { from: +(args.from || 2010), to: +(args.to || 2026) });
  if (want('sensitivity')) J.sensitivity = testSensitivity(S, X, o, combos);
  if (want('extra')) J.extra = testExtra({ S, X }, o, path.resolve(args.extra || path.join(path.dirname(dataDir), 'egx-div-extra')), dataDir, params);
  if (want('fills')) J.fills = testFills(S, X, o, params);
  if (want('regime')) J.regime = testRegime(S, X, o, { shuffles: +(args.shuffles || 10000), params });
  o(`<!-- run time ${((Date.now() - t0) / 1000).toFixed(0)} s -->`);
  const text = L.join('\n');
  if (args.out) fs.writeFileSync(args.out, text + '\n');
  if (args.json) fs.writeFileSync(args.json, JSON.stringify(J, null, 1));
  process.stdout.write(text + '\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) main();
