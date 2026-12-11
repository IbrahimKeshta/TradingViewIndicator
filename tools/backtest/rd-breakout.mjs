// EGX redesign program, track 3 "breakout" (docs/backtests/2026-12-11-rd-breakout.md, protocol
// docs/backtests/2026-12-11-egx-redesign-protocol.md). A base / volatility-contraction breakout with a structure stop,
// designed from scratch and compared with ONE on the same sets. Research only: nothing shipped is changed.
//
//   node tools/backtest/rd-breakout.mjs --data <egx-div> --step measure    [--out f.md]   # DISCOVERY base statistics
//   node tools/backtest/rd-breakout.mjs --data <egx-div> --step discovery  [--out f.md] [--json f.json]   # variant log
//   node tools/backtest/rd-breakout.mjs --data <egx-div> --extra <egx-div-extra> --step confirm [--out f.md] [--json f.json]
//   node tools/backtest/rd-breakout.mjs --data <egx-div> --extra <egx-div-extra> --finalist F1 --symbols-from exam   # coordinator only
//   node tools/backtest/rd-breakout.mjs --data <egx-div> --finalist F1 --symbols SYM1,SYM2 [--dir <csv dir>]      # any list
//
// Sets (research-split.mjs): DISCOVERY = UNIVERSE trades opened before CUT; CONFIRM-1 = UNIVERSE trades opened from CUT;
// CONFIRM-2 = the OPEN half of the extra stocks, trades whose entry passes the point-in-time liquidity filter (liquidAt).
// The EXAM half is never loaded by the discovery / confirm steps (only its file names are hashed by splitExtra).
//
// Conventions as one-validate.mjs: entry at the signal close, % of entry minus 0.30% commission, summed; stops are a
// CLOSE at or below the stop (filled at that close); the partial target fills on the intraday high only if the high clears
// it by max(one tick, 0.1%) (protocol); trades spanning an unadjusted restructuring are dropped (spansJump).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from './egx100-common.mjs';
import { jumpDays, spansJump } from './standard-report.mjs';
import { loadSymbol, loadMeta, loadIndexBars } from './data.mjs';
import { prepBo } from './bo-model.mjs';
import { loadEgx100 } from './win-loss-search.mjs';
import { DEFAULT, context, runSet, met, dropTopWinners, rng } from './one-validate.mjs';
import { liquidAt } from './loss-before-target.mjs';
import { splitExtra, CUT } from './research-split.mjs';

const COMM = 0.30;

// ---- series ------------------------------------------------------------------------------------------------------------------
const smaS = (a, n) => { const o = new Float64Array(a.length).fill(NaN); let s = 0; for (let i = 0; i < a.length; i++) { s += a[i]; if (i >= n) s -= a[i - n]; if (i >= n - 1) o[i] = s / n; } return o; };
// adds the breakout-track series to a prepBo object (idempotent)
export function prepRd(p) {
  if (p.rd) return p;
  const { C, H, L, bars } = p, n = C.length;
  const TR = new Float64Array(n); for (let i = 0; i < n; i++) TR[i] = i ? Math.max(H[i] - L[i], Math.abs(H[i] - C[i - 1]), Math.abs(L[i] - C[i - 1])) : H[i] - L[i];
  p.O = p.O || Float64Array.from(bars, (b) => b.open);
  p.atr10 = smaS(TR, 10); p.atr50 = smaS(TR, 50); p.vol50 = smaS(p.V, 50);
  p.rd = true;
  return p;
}
const hiIdx = (H, a, b) => { let k = a; for (let j = a + 1; j <= b; j++) if (H[j] >= H[k]) k = j; return k; }; // last max
const lo = (L, a, b) => { let m = Infinity; for (let j = a; j <= b; j++) m = Math.min(m, L[j]); return m; };
const hi = (H, a, b) => { let m = -Infinity; for (let j = a; j <= b; j++) m = Math.max(m, H[j]); return m; };
const avg = (V, a, b) => { let s = 0; for (let j = a; j <= b; j++) s += V[j]; return s / (b - a + 1); };

// the 120-bar breakout of ONE: first close above the prior `look`-bar high
const highest = (a, n) => { const o = new Float64Array(a.length).fill(NaN); for (let i = n - 1; i < a.length; i++) { let h = -Infinity; for (let k = i - n + 1; k <= i; k++) h = Math.max(h, a[k]); o[i] = h; } return o; };
export const hiSeries = (p, look) => (p.hi[look] ||= highest(p.H, look));
export const isBo = (p, i, look = 120) => { const h = hiSeries(p, look); return i >= 2 && p.C[i] > h[i - 1] && p.C[i - 1] <= h[i - 2]; };

// base features at a breakout bar i (all from bars <= i)
export function baseAt(p, i, look = 120) {
  const { C, H, L, V, atr } = p, a = atr[i];
  const k = hiIdx(H, i - look, i - 1), level = H[k], bLow = lo(L, k, i - 1);
  return {
    level, len: i - k, depthPct: 100 * (level - bLow) / level, depthAtr: (level - bLow) / a,
    tight10: (hi(H, i - 10, i - 1) - lo(L, i - 10, i - 1)) / a, tight20: (hi(H, i - 20, i - 1) - lo(L, i - 20, i - 1)) / a,
    contr: p.atr10[i - 1] / p.atr50[i - 1],
    volDry: avg(V, i - 10, i - 1) / Math.max(1e-9, avg(V, i - 60, i - 11)), volBo: V[i] / Math.max(1e-9, p.vol50[i - 1]),
    d10: (C[i] - lo(L, i - 10, i - 1)) / a, d20: (C[i] - lo(L, i - 20, i - 1)) / a, dBase: (C[i] - bLow) / a,
    ext: (C[i] - level) / a, boBar: (C[i] - C[i - 1]) / a, atrPct: 100 * a / C[i],
  };
}

// ---- configuration -------------------------------------------------------------------------------------------------------------
// base: filters on the breakout bar (null = off).  stop: kind 'low' = lowest low of the `n` bars before the entry bar minus
// buf ATR; 'atr' = entry - k ATR.  If the stop is wider than maxAtr ATR: skip (wide 'skip') or clip (wide 'clip'); never
// closer than minAtr.  tgt: partial `bank` at entry + R * risk (R) or + atr ATR.  after the partial: be 'now' = stop to entry
// (+ cost) at once, 'hl' = stop to entry only after a confirmed higher swing low (3-bar pivot above entry), null = keep stop;
// trail of the rest: 'sma20' | 'sma50' | 'low10' | 'low20' (close below the lowest low of the previous n bars), from bar 4.
export const BASE_CFG = Object.freeze({
  look: 120,
  base: { maxTight10: null, maxTight20: null, maxDepthAtr: null, minLen: null, maxContr: null, minVolBo: null, maxVolDry: null, maxDBase: null, maxExt: null, minExt: null, maxAtrPct: null, minD10: null },
  entry: 'close', retest: { within: 10, tol: 0.5 },
  stop: { kind: 'low', n: 10, buf: 0.25, minAtr: 1, maxAtr: 3, wide: 'skip' },
  tgt: { R: 1 }, bank: 1 / 3,
  after: { be: 'now', trail: 'sma20' },
  cap: 120,
});
export const mk = (over = {}) => {
  const c = JSON.parse(JSON.stringify(BASE_CFG));
  for (const [k, v] of Object.entries(over)) c[k] = v && typeof v === 'object' && !Array.isArray(v) && c[k] && typeof c[k] === 'object' ? { ...c[k], ...v } : v;
  return c;
};
export function passBase(b, f) {
  if (f.maxTight10 != null && !(b.tight10 <= f.maxTight10)) return false;
  if (f.maxTight20 != null && !(b.tight20 <= f.maxTight20)) return false;
  if (f.maxVolDry != null && !(b.volDry <= f.maxVolDry)) return false;
  if (f.minExt != null && !(b.ext >= f.minExt)) return false;
  if (f.maxAtrPct != null && !(b.atrPct <= f.maxAtrPct)) return false;
  if (f.minD10 != null && !(b.d10 >= f.minD10)) return false;
  if (f.maxDepthAtr != null && !(b.depthAtr <= f.maxDepthAtr)) return false;
  if (f.minLen != null && !(b.len >= f.minLen)) return false;
  if (f.maxContr != null && !(b.contr <= f.maxContr)) return false;
  if (f.minVolBo != null && !(b.volBo >= f.minVolBo)) return false;
  if (f.maxDBase != null && !(b.dBase <= f.maxDBase)) return false;
  if (f.maxExt != null && !(b.ext <= f.maxExt)) return false;
  return true;
}
export function stopFor(p, i, cfg, e, a, lowFrom = null) {
  const s = cfg.stop;
  let stp = s.kind === 'atr' ? e - s.k * a : lo(p.L, lowFrom ?? i - s.n, i - 1) - s.buf * a;
  if (s.kind !== 'atr' && lowFrom != null) stp = Math.min(stp, p.L[i] - s.buf * a); // retest: below the retest bar too
  stp = Math.min(stp, e - s.minAtr * a);
  if (e - stp > s.maxAtr * a) { if (s.wide === 'skip') return null; stp = e - s.maxAtr * a; }
  return stp;
}

// ---- simulator -----------------------------------------------------------------------------------------------------------------
export function simBk(sym, p, cfg, opt = {}) {
  prepRd(p);
  const { C, H, L } = p, n = C.length, tick = opt.mintick ?? 0.01, N = cfg.cap;
  const trailS = cfg.after.trail === 'sma50' ? p.sma50 : p.sma20;
  const trailOut = (i, i0) => {
    if (i <= i0 + 3) return false;
    const t = cfg.after.trail;
    if (t === 'sma20' || t === 'sma50') return C[i] < trailS[i];
    const m = t === 'low20' ? 20 : 10; return C[i] < lo(L, i - m, i - 1);
  };
  const exitAt = (i0, e, stp0, tgt) => {
    const hitLvl = tgt + Math.max(tick, 0.001 * tgt);
    let stp = stp0, tBar = -1;
    for (let i = i0 + 1; i < n && i <= i0 + N; i++) {
      if (tBar < 0) {
        if (C[i] <= stp) return { j: i, price: C[i], reason: 'Stop' };
        if (H[i] >= hitLvl) {
          tBar = i;
          if (cfg.after.be === 'now') stp = Math.max(stp, e * (1 + COMM / 100));
          if (i === i0 + N) return { j: i, price: cfg.bank * tgt + (1 - cfg.bank) * C[i], tBar, reason: 'Target, then Time' };
          continue;
        }
        if (i === i0 + N) return { j: i, price: C[i], reason: 'Time' };
      } else {
        // rest after the partial: stop (or break-even), trail, cap
        if (cfg.after.be === 'hl' && stp < e && i >= 2 && L[i - 1] < L[i - 2] && L[i - 1] < L[i] && L[i - 1] > e && i - 1 > tBar) stp = e * (1 + COMM / 100);
        const out = trailOut(i, i0);
        if (C[i] <= stp || out || i === i0 + N) return { j: i, price: cfg.bank * tgt + (1 - cfg.bank) * C[i], tBar, reason: 'Target, then ' + (C[i] <= stp ? (stp >= e ? 'Breakeven' : 'Stop') : out ? 'Trail' : 'Time') };
      }
    }
    return null;
  };
  const rows = [];
  let busyUntil = -1, pend = null, flat = 0; // pend = pending retest setup; flat = flat eligible bars
  for (let i = 260; i < n - 2; i++) {
    if (i <= busyUntil) { pend = null; continue; }
    if (!(p.atr[i] / C[i] >= 0.005) || !(p.vol20[i - 1] > 0)) continue;
    flat++;
    let entry = null;
    if (opt.rand) { if (opt.rand() < opt.q) entry = { i, lowFrom: null, src: 'RND' }; }
    else {
    if (cfg.entry === 'retest' && pend) {
      const a = p.atr[i];
      if (i > pend.b + cfg.retest.within || C[i] < pend.level - cfg.stop.minAtr * a) pend = null; // expired / failed breakout
      else if (L[i] <= pend.level + cfg.retest.tol * a && C[i] > pend.level && C[i] < pend.hiC) entry = { i, lowFrom: pend.b, src: 'RT' };
      else pend.hiC = Math.max(pend.hiC, C[i]);
    }
    if (!entry && isBo(p, i, cfg.look)) {
      const b = baseAt(p, i, cfg.look);
      if (passBase(b, cfg.base)) {
        if (cfg.entry === 'retest') { pend = { b: i, level: b.level, hiC: C[i] }; continue; }
        entry = { i, lowFrom: null, src: 'BO' };
      }
    }
    }
    if (!entry) continue;
    const a = p.atr[i], e = C[i];
    const stp = stopFor(p, i, cfg, e, a, entry.lowFrom);
    if (stp == null) { if (cfg.entry === 'retest') pend = null; continue; }
    const risk = e - stp, tgt = cfg.tgt.R != null ? e + cfg.tgt.R * risk : e + cfg.tgt.atr * a;
    const x = exitAt(i, e, stp, tgt);
    if (!x) continue;
    busyUntil = x.j; pend = null;
    const pnl = 100 * (x.price / e - 1) - COMM, stopPct = 100 * risk / e;
    rows.push({ sym, open: p.bars[i].date, close: p.bars[x.j].date, t: p.bars[i].time, pnl, R: pnl / stopPct, stopPct, stopAtr: risk / a, bars: x.j - i, src: entry.src,
      reason: x.reason, targetHit: x.tBar !== undefined, openIdx: i, closeIdx: x.j });
  }
  rows.flat = flat;
  return rows;
}

// ---- universes -----------------------------------------------------------------------------------------------------------------
export function loadList(symbols, dir, indexDir) {
  const meta = loadMeta(dir), m = {};
  for (const s of symbols) m[s] = meta[s];
  return { symbols, bars: Object.fromEntries(symbols.map((s) => [s, loadSymbol(s, dir)])), meta: m, indexBars: loadIndexBars(indexDir) };
}
export function prepSet(S) {
  const prep = {};
  for (const s of S.symbols) prep[s] = prepRd(prepBo(S.bars[s], S.indexBars));
  return { prep, jumps: jumpDays(S) };
}
export function runBk(S, P, cfg, perSym = null) {
  const rows = [];
  rows.flat = {};
  for (const s of S.symbols) {
    const r = simBk(s, P.prep[s], cfg, { mintick: S.meta[s]?.mintick ?? 0.01, ...(perSym ? perSym(s) : {}) });
    rows.flat[s] = { n: r.length, flat: r.flat };
    for (const t of r) if (!spansJump(P.jumps, t)) rows.push(t);
  }
  return rows;
}

// ---- metrics and the protocol gate --------------------------------------------------------------------------------------------
export function mx(rows) {
  const m = met(rows), losers = rows.filter((r) => r.pnl <= 0);
  const per = {}; for (const r of rows) per[r.sym] = (per[r.sym] || 0) + r.pnl;
  const traded = Object.keys(per).length, prof = Object.values(per).filter((x) => x > 0).length;
  return { ...m, avgLoss: m.lost ? m.loss / m.lost : 0, stopShare: m.lost ? 100 * losers.filter((r) => r.reason === 'Stop').length / m.lost : 0,
    top5: met(dropTopWinners(rows)).net, traded, profShare: traded ? 100 * prof / traded : 0 };
}
export const GATE = { wr: '1 WR ≥ 65%', loss: '2 total & avg loss ≤ ONE', streakDd: '3 streak & DD ≤ ONE', top5: '4 net w/o top 5% ≥ ONE', pf: '5 PF ≥ ONE', count: '6 trades ≥ 50% ONE', stocks: '7 ≥ 60% stocks profitable (C-2)' };
export function gate(one, v, set) {
  const r = {
    wr: v.wr >= 65,
    loss: v.loss >= one.loss && v.avgLoss >= one.avgLoss,
    streakDd: v.streak <= one.streak && v.dd >= one.dd,
    top5: v.top5 >= one.top5,
    pf: v.pf >= one.pf,
    count: v.n >= 0.5 * one.n,
    stocks: set === 'CONFIRM-2' ? v.profShare >= 60 : true,
  };
  const core = r.wr && r.loss && r.streakDd && r.stocks;
  return { ...r, verdict: core && r.top5 && r.pf && r.count ? 'PASS' : core ? 'PROMISING' : 'FAIL' };
}

// ---- formatting -------------------------------------------------------------------------------------------------------------------
const fi = (x) => Math.round(x).toLocaleString('en-US');
const sg = (x, d = 0) => (x >= 0 ? '+' : '-') + (d ? Math.abs(x).toFixed(d) : fi(Math.abs(x)));
function cols(m) {
  return [
    ['Trades', fi(m.n), m.n, 0], ['W / L', `${fi(m.wins)} / ${fi(m.lost)}`, 0, 0],
    ['WR', m.wr.toFixed(1) + '%', +m.wr.toFixed(1), 1], ['PF', m.pf.toFixed(2), +m.pf.toFixed(2), 1],
    ['Total Win', sg(m.win) + '%', Math.round(m.win), 1], ['Total Loss', sg(m.loss) + '%', Math.round(m.loss), 1],
    ['Net', sg(m.net) + '%', Math.round(m.net), 1], ['Avg Loss', sg(m.avgLoss, 2) + '%', +m.avgLoss.toFixed(2), 1],
    ['Avg R', sg(m.avgR, 2), +m.avgR.toFixed(2), 1], ['Streak', String(m.streak), m.streak, -1], ['Max DD', sg(m.dd) + '%', Math.round(m.dd), 1],
    ['Net w/o top 5%', sg(m.top5) + '%', Math.round(m.top5), 1],
  ];
}
export const HEAD = (first) => [`| ${first} | ` + cols(mx([])).map((c) => c[0]).join(' | ') + ' |', '| :--- |' + ' :---: |'.repeat(cols(mx([])).length)];
export const plain = (label, m) => `| ${label} | ` + cols(m).map((c) => c[1]).join(' | ') + ' |';
const mark = (o, nv, dir) => (dir === 0 || o === nv ? '' : (nv - o) * dir > 0 ? ' 🟢⬆' : ' 🔴⬇');
export const cmp = (label, b, v) => `| ${label} | ` + cols(b).map((c, k) => { const x = cols(v)[k]; return c[1] === x[1] ? x[1] : `${c[1]} → **${x[1]}**${mark(c[2], x[2], c[3])}`; }).join(' | ') + ' |';
const yn = (x) => (x ? '✅' : '❌');

// ---- variants ------------------------------------------------------------------------------------------------------------------
// The DISCOVERY log: every variant tried, in the order tried (cap 40). Appended as the work went on; never edited after
// its result was read.
export const VARIANTS = [
  // batch 1: the hypothesis as briefed (structure stop below the last 10 bars, partial, break-even, SMA20 trail)
  { id: 'V01', note: 'every BO; stop 10-bar low − 0.25 ATR clipped to 1–3 ATR; 1/3 at +1R; BE at once; SMA20 trail', cfg: { stop: { wide: 'clip' } } },
  { id: 'V02', note: 'V01, stop wider than 3 ATR → skip', cfg: {} },
  { id: 'V03', note: 'V01, tight base only (10-bar range ≤ 2.5 ATR)', cfg: { stop: { wide: 'clip' }, base: { maxTight10: 2.5 } } },
  { id: 'V04', note: 'V01, partial at +0.5R', cfg: { stop: { wide: 'clip' }, tgt: { R: 0.5 } } },
  { id: 'V05', note: 'V04, BE only after a higher swing low', cfg: { stop: { wide: 'clip' }, tgt: { R: 0.5 }, after: { be: 'hl' } } },
  { id: 'V06', note: 'V04, no BE (stop stays, as ONE)', cfg: { stop: { wide: 'clip' }, tgt: { R: 0.5 }, after: { be: null } } },
  { id: 'V07', note: 'V01, pullback entry: retest of the broken high within 10 bars (low ≤ level + 0.5 ATR, close > level)', cfg: { stop: { wide: 'clip' }, entry: 'retest' } },
  { id: 'V08', note: 'ONE-shaped control on BO only: stop 3 ATR, 1/3 at +3 ATR, no BE, SMA20', cfg: { stop: { kind: 'atr', k: 3, maxAtr: 3 }, tgt: { R: null, atr: 3 }, after: { be: null } } },
  // batch 2: V04 is the only shape with WR >= 65% and smaller losses on every count; its gap is net w/o top 5% (fewer trades
  // than ONE, banked early). One change each, aimed at more trades or a longer-running rest.
  { id: 'V09', note: 'V04, 60-bar breakout instead of 120', cfg: { look: 60, stop: { wide: 'clip' }, tgt: { R: 0.5 } } },
  { id: 'V10', note: 'V04, rest trailed by SMA50', cfg: { stop: { wide: 'clip' }, tgt: { R: 0.5 }, after: { trail: 'sma50' } } },
  { id: 'V11', note: 'V04, rest trailed by close < 20-bar low', cfg: { stop: { wide: 'clip' }, tgt: { R: 0.5 }, after: { trail: 'low20' } } },
  { id: 'V12', note: 'V04, cap 250 bars', cfg: { stop: { wide: 'clip' }, tgt: { R: 0.5 }, cap: 250 } },
  { id: 'V13', note: 'V04, stop below the 20-bar low', cfg: { stop: { wide: 'clip', n: 20 }, tgt: { R: 0.5 } } },
  { id: 'V14', note: 'V04, partial at +0.75R', cfg: { stop: { wide: 'clip' }, tgt: { R: 0.75 } } },
  { id: 'V15', note: 'V04, stop clipped at 2.5 ATR', cfg: { stop: { wide: 'clip', maxAtr: 2.5 }, tgt: { R: 0.5 } } },
  { id: 'V16', note: 'V04, partial 1/4 instead of 1/3', cfg: { stop: { wide: 'clip' }, tgt: { R: 0.5 }, bank: 0.25 } },
  // batch 3: V09 (60-bar breakout) comes closest on net w/o top 5%; V10/V11 make the most per trade. Combine and probe.
  { id: 'V17', note: 'V09 + rest trailed by close < 20-bar low', cfg: { look: 60, stop: { wide: 'clip' }, tgt: { R: 0.5 }, after: { trail: 'low20' } } },
  { id: 'V18', note: 'V09 + rest trailed by SMA50', cfg: { look: 60, stop: { wide: 'clip' }, tgt: { R: 0.5 }, after: { trail: 'sma50' } } },
  { id: 'V19', note: 'V04 with a 40-bar breakout', cfg: { look: 40, stop: { wide: 'clip' }, tgt: { R: 0.5 } } },
  { id: 'V20', note: 'V17 with a 40-bar breakout', cfg: { look: 40, stop: { wide: 'clip' }, tgt: { R: 0.5 }, after: { trail: 'low20' } } },
  // batch 4: V19 meets every gate rule on DISCOVERY. Neighbours (is it a spike?) and the track's own ideas on top of it.
  { id: 'V21', note: 'V19 neighbour: 30-bar breakout', cfg: { look: 30, stop: { wide: 'clip' }, tgt: { R: 0.5 } } },
  { id: 'V22', note: 'V19 neighbour: 50-bar breakout', cfg: { look: 50, stop: { wide: 'clip' }, tgt: { R: 0.5 } } },
  { id: 'V23', note: 'V19 with the pullback (retest) entry', cfg: { look: 40, stop: { wide: 'clip' }, tgt: { R: 0.5 }, entry: 'retest' } },
  { id: 'V24', note: 'V19 + volume dry-up (10-bar vol / prior 50 ≤ 1.06)', cfg: { look: 40, stop: { wide: 'clip' }, tgt: { R: 0.5 }, base: { maxVolDry: 1.06 } } },
  { id: 'V25', note: 'V19 + BE only after a higher swing low', cfg: { look: 40, stop: { wide: 'clip' }, tgt: { R: 0.5 }, after: { be: 'hl' } } },
  { id: 'V26', note: 'V19 + stop below the 20-bar low', cfg: { look: 40, stop: { wide: 'clip', n: 20 }, tgt: { R: 0.5 } } },
  { id: 'V27', note: 'V19 + tight base (10-bar range ≤ 3.06 ATR)', cfg: { look: 40, stop: { wide: 'clip' }, tgt: { R: 0.5 }, base: { maxTight10: 3.06 } } },
  { id: 'V28', note: 'V19 + stop clipped at 2.5 ATR', cfg: { look: 40, stop: { wide: 'clip', maxAtr: 2.5 }, tgt: { R: 0.5 } } },
  // batch 5: the strongest step-1 predictor (ATR % of price, top quintile worst) as a filter on V19
  { id: 'V29', note: 'V19 + ATR14 ≤ 5.1% of price', cfg: { look: 40, stop: { wide: 'clip' }, tgt: { R: 0.5 }, base: { maxAtrPct: 5.1 } } },
];
// Finalists: chosen on DISCOVERY only and committed before the confirm step was run.
// Selection rule (fixed before CONFIRM was run): among DISCOVERY variants whose gate verdict vs ONE is PASS (V19, V22, V26),
// F1 = the largest net after removing the top 5% of winners, F2 = the smallest total loss among the others.
const vcfg = (id) => VARIANTS.find((v) => v.id === id).cfg;
export const FINALISTS = {
  F1: { from: 'V19', note: '40-bar breakout; stop 10-bar low − 0.25 ATR clipped to 1–3 ATR; 1/3 at +0.5R; then stop to entry; rest on close < SMA20; 120-bar cap', cfg: vcfg('V19') },
  F2: { from: 'V22', note: '50-bar breakout; otherwise as F1', cfg: vcfg('V22') },
};

// ---- steps -------------------------------------------------------------------------------------------------------------------------
const quant = (xs, q) => { const a = [...xs].sort((x, y) => x - y); if (!a.length) return NaN; const k = (a.length - 1) * q, l = Math.floor(k), h = Math.ceil(k); return a[l] + (a[h] - a[l]) * (k - l); };
// per breakout event (no position logic): the race between +1R and the stop for several stop rules, and the ONE race
// (+3 ATR before a close <= entry - 3 ATR)
export function race(p, i, stp, tgt, N = 120) {
  const hitLvl = tgt * 1.001;
  for (let j = i + 1; j < p.C.length && j <= i + N; j++) { if (p.C[j] <= stp) return 0; if (p.H[j] >= hitLvl) return 1; }
  return null;
}
function stepMeasure(S, P, o) {
  const ev = [];
  for (const s of S.symbols) {
    const p = P.prep[s];
    for (let i = 260; i < p.C.length - 2; i++) {
      if (p.bars[i].date >= CUT) break;
      if (!(p.atr[i] / p.C[i] >= 0.005) || !(p.vol20[i - 1] > 0) || !isBo(p, i)) continue;
      const b = baseAt(p, i), a = p.atr[i], e = p.C[i];
      const one = race(p, i, e - 3 * a, e + 3 * a);
      const s10 = lo(p.L, i - 10, i - 1) - 0.25 * a, s20 = lo(p.L, i - 20, i - 1) - 0.25 * a;
      ev.push({ s, i, ...b, one, r10: race(p, i, s10, e + (e - s10)), r20: race(p, i, s20, e + (e - s20)), r10h: race(p, i, s10, e + 0.5 * (e - s10)) });
    }
  }
  const ok = ev.filter((x) => x.one !== null);
  o('## Step 1: what a breakout base looks like (DISCOVERY, every 120-bar breakout event, no position logic)', '');
  o(`${fi(ok.length)} BO events (first close above the prior 120-bar high, ONE's eligibility) on ${S.symbols.length} stocks, opened before ${CUT}. `
    + 'Outcome columns are first-touch races from the breakout close, independent of positions: **ONE race** = high reaches entry + 3 ATR before a close ≤ entry − 3 ATR (ONE\'s target vs its stop); '
    + '**10-low 1R** = +1R before a close ≤ 10-bar low − 0.25 ATR (R = that stop distance); **10-low ½R** = +0.5R vs the same stop; **20-low 1R** = the same with the 20-bar low.', '');
  const all = { one: 100 * ok.filter((x) => x.one).length / ok.length };
  const rate = (xs, k) => { const v = xs.filter((x) => x[k] !== null); return v.length ? 100 * v.filter((x) => x[k]).length / v.length : NaN; };
  o(`All events: ONE race ${rate(ok, 'one').toFixed(1)}%, 10-low 1R ${rate(ok, 'r10').toFixed(1)}%, 10-low ½R ${rate(ok, 'r10h').toFixed(1)}%, 20-low 1R ${rate(ok, 'r20').toFixed(1)}%.`, '');
  const feats = [['len', 'Base length (bars since the broken high)'], ['depthAtr', 'Base depth (ATR)'], ['depthPct', 'Base depth (%)'], ['tight10', '10-bar range before BO (ATR)'], ['tight20', '20-bar range before BO (ATR)'],
    ['contr', 'ATR10 / ATR50 before BO'], ['volDry', 'Volume 10 bars before / the 50 before that'], ['volBo', 'BO-bar volume / 50-bar avg'], ['d10', 'Entry − 10-bar low (ATR)'], ['dBase', 'Entry − base low (ATR)'],
    ['ext', 'Close above the broken high (ATR)'], ['atrPct', 'ATR14 % of price']];
  const J = { n: ok.length, all, feats: {} };
  for (const [k, lab] of feats) {
    const qs = [0.2, 0.4, 0.6, 0.8].map((q) => quant(ok.map((x) => x[k]), q));
    o(`### ${lab}`, '', '| Quintile | Range | Events | ONE race | 10-low 1R | 10-low ½R | 20-low 1R | median 10-low stop (ATR) |', '|---|---|---|---|---|---|---|---|');
    J.feats[k] = [];
    for (let q = 0; q < 5; q++) {
      const lo_ = q ? qs[q - 1] : -Infinity, hi_ = q < 4 ? qs[q] : Infinity, xs = ok.filter((x) => x[k] > lo_ && x[k] <= hi_);
      const row = { q: q + 1, lo: lo_, hi: hi_, n: xs.length, one: rate(xs, 'one'), r10: rate(xs, 'r10'), r10h: rate(xs, 'r10h'), r20: rate(xs, 'r20'), d10: quant(xs.map((x) => x.d10), 0.5) };
      J.feats[k].push(row);
      o(`| Q${q + 1} | ${Number.isFinite(lo_) ? lo_.toFixed(2) : '−∞'} – ${Number.isFinite(hi_) ? hi_.toFixed(2) : '∞'} | ${xs.length} | ${row.one.toFixed(1)}% | ${row.r10.toFixed(1)}% | ${row.r10h.toFixed(1)}% | ${row.r20.toFixed(1)}% | ${row.d10.toFixed(2)} |`);
    }
    o('');
  }
  return J;
}

function sets(SU, PU, rowsFn, E, PE) {
  const u = rowsFn(SU, PU), out = { DISCOVERY: u.filter((r) => r.open < CUT), 'CONFIRM-1': u.filter((r) => r.open >= CUT) };
  if (E) out['CONFIRM-2'] = rowsFn(E, PE).filter((r) => liquidAt(E.bars[r.sym], r.openIdx));
  return out;
}
const oneRows = (S, X) => runSet(S, X, DEFAULT).rows;

function stepDiscovery(S, P, X, o) {
  const one = mx(oneRows(S, X).filter((r) => r.open < CUT));
  o('## Step 2: DISCOVERY variant log (EGX30/EGX70, trades opened before 2020-01-01)', '', `Every variant tried, in order (${VARIANTS.length} of the 40 allowed). ONE on the same trades window is the reference row.`, '');
  o(...HEAD('ONE → variant'), plain('ONE (shipped)', one));
  const J = { one, variants: [] };
  for (const v of VARIANTS) {
    const m = mx(runBk(S, P, mk(v.cfg)).filter((r) => r.open < CUT));
    J.variants.push({ id: v.id, note: v.note, cfg: v.cfg, m });
    o(cmp(`${v.id} ${v.note}`, one, m));
  }
  o('');
  o('| Variant | Gate on DISCOVERY (information) | ' + Object.values(GATE).slice(0, 6).join(' | ') + ' |', '|---|---|' + '---|'.repeat(6));
  for (const v of J.variants) { const g = gate(one, v.m, 'DISCOVERY'); o(`| ${v.id} | ${g.verdict} | ${['wr', 'loss', 'streakDd', 'top5', 'pf', 'count'].map((k) => yn(g[k])).join(' | ')} |`); }
  o('');
  // finalists on DISCOVERY: random-entry control with the same exits, and per year (information, no pass rule)
  const seeds = 50; J.finalists = {};
  for (const [id, f] of Object.entries(FINALISTS)) {
    const act = runBk(S, P, mk(f.cfg)), ma = mx(act.filter((r) => r.open < CUT));
    const q = Object.fromEntries(Object.entries(act.flat).map(([s, x]) => [s, x.flat ? x.n / x.flat : 0])), rs = [];
    for (let seed = 1; seed <= seeds; seed++) {
      const idx = Object.fromEntries(S.symbols.map((s, k) => [s, k]));
      rs.push(mx(runBk(S, P, mk(f.cfg), (s) => ({ q: q[s], rand: rng(seed * 7919 + idx[s] * 104729) })).filter((r) => r.open < CUT)));
    }
    const med = (k) => quant(rs.map((m) => m[k]), 0.5), geq = rs.filter((m) => m.wr >= ma.wr).length;
    o(`### ${id} (= ${f.from}) on DISCOVERY: ${f.note}`, '', ...HEAD('Rows'), plain('ONE', one), plain(id, ma),
      `| Random entries, same exits (median of ${seeds} seeds; same per-stock density) | ${fi(med('n'))} | — | ${med('wr').toFixed(1)}% | ${med('pf').toFixed(2)} | ${sg(med('win'))}% | ${sg(med('loss'))}% | ${sg(med('net'))}% | ${sg(med('avgLoss'), 2)}% | ${sg(med('avgR'), 2)} | ${med('streak')} | ${sg(med('dd'))}% | ${sg(med('top5'))}% |`, '');
    o(`Seeds with WR ≥ ${id}'s: ${geq} / ${seeds}; ${id} − random median: WR ${sg(ma.wr - med('wr'), 1)} pts, PF ${sg(ma.pf - med('pf'), 2)}.`, '');
    const yrs = [...new Set(act.filter((r) => r.open < CUT).map((r) => r.open.slice(0, 4)))].sort(), oneAll = oneRows(S, X);
    o('Per entry year (trades / WR / PF / total loss / net / streak):', '', `| Year | ONE | ${id} |`, '|---|---|---|');
    const cell = (m) => `${m.n} / ${m.wr.toFixed(1)}% / ${m.pf.toFixed(2)} / ${sg(m.loss)} / ${sg(m.net)} / ${m.streak}`;
    for (const y of yrs) o(`| ${y} | ${cell(mx(oneAll.filter((r) => r.open.startsWith(y))))} | ${cell(mx(act.filter((r) => r.open.startsWith(y))))} |`);
    o('');
    const losers = act.filter((r) => r.open < CUT && r.pnl <= 0), g = {};
    for (const r of losers) (g[r.reason] ||= []).push(r);
    o('Losers by exit:', '', '| Exit | Losers | Avg loss % | Total % | Avg stop distance (ATR) |', '|---|---|---|---|---|');
    for (const [k, xs] of Object.entries(g).sort((a, b) => b[1].length - a[1].length)) o(`| ${k} | ${xs.length} | ${sg(xs.reduce((s2, r) => s2 + r.pnl, 0) / xs.length, 2)} | ${sg(xs.reduce((s2, r) => s2 + r.pnl, 0))} | ${(xs.reduce((s2, r) => s2 + r.stopAtr, 0) / xs.length).toFixed(2)} |`);
    o('');
    J.finalists[id] = { m: ma, random: { n: med('n'), wr: med('wr'), pf: med('pf'), net: med('net'), geq } };
  }
  return J;
}

function stepConfirm(SU, PU, XU, E, PE, XE, o) {
  const ONE = sets(SU, XU, (S, X) => oneRows(S, X), E, XE);
  const B = Object.fromEntries(Object.entries(ONE).map(([k, r]) => [k, mx(r)]));
  const J = { one: B, finalists: {} };
  o('## Step 3: CONFIRM-1 and CONFIRM-2 (run once, finalists fixed before)', '');
  o(...HEAD('Set'), ...Object.entries(B).map(([k, m]) => plain(`ONE, ${k}`, m)), '');
  o(`CONFIRM-2: ${E.symbols.length} OPEN extra stocks loaded; ONE traded ${B['CONFIRM-2'].traded} after the liquidity filter, ${B['CONFIRM-2'].profShare.toFixed(1)}% net-profitable.`, '');
  for (const [id, f] of Object.entries(FINALISTS)) {
    const R = sets(SU, PU, (S, P) => runBk(S, P, mk(f.cfg)), E, PE), M = Object.fromEntries(Object.entries(R).map(([k, r]) => [k, mx(r)]));
    o(`### ${id}: ${f.note}`, '', ...HEAD('ONE → ' + id));
    for (const k of Object.keys(M)) o(cmp(k, B[k], M[k]));
    o('', `| Set | ${Object.values(GATE).join(' | ')} | Verdict |`, '|---|' + '---|'.repeat(Object.keys(GATE).length + 1));
    const G = {};
    for (const k of ['CONFIRM-1', 'CONFIRM-2']) { G[k] = gate(B[k], M[k], k); o(`| ${k} | ${Object.keys(GATE).map((g) => yn(G[k][g])).join(' | ')} | **${G[k].verdict}** |`); }
    const order = ['FAIL', 'PROMISING', 'PASS'], verdict = order[Math.min(...['CONFIRM-1', 'CONFIRM-2'].map((k) => order.indexOf(G[k].verdict)))];
    o('', `CONFIRM-2: ${M['CONFIRM-2'].traded} stocks traded, ${M['CONFIRM-2'].profShare.toFixed(1)}% net-profitable. **${id}: ${verdict}**`, '');
    J.finalists[id] = { m: M, gate: G, verdict };
  }
  return J;
}

// EXAM / arbitrary list entry point for the coordinator: one finalist and ONE on the same symbols, point-in-time liquid trades
export function runFinalist(id, S) {
  const f = FINALISTS[id]; if (!f) throw new Error(`unknown finalist ${id}; known: ${Object.keys(FINALISTS).join(', ')}`);
  const P = prepSet(S), X = context(S);
  const liq = (r) => liquidAt(S.bars[r.sym], r.openIdx);
  return { finalist: mx(runBk(S, P, mk(f.cfg)).filter(liq)), one: mx(oneRows(S, X).filter(liq)) };
}

// ---- main ----------------------------------------------------------------------------------------------------------------------------
function main() {
  const args = parseArgs(), t0 = Date.now();
  const dataDir = path.resolve(args.data || 'data/egx-div'), extraDir = path.resolve(args.extra || path.join(path.dirname(dataDir), 'egx-div-extra'));
  const L = [], o = (...s) => L.push(...(s.length ? s : ['']));
  const finish = (J) => {
    o(`<!-- run time ${((Date.now() - t0) / 1000).toFixed(0)} s -->`);
    const text = L.join('\n');
    if (args.out) fs.writeFileSync(args.out, text + '\n');
    if (args.json) fs.writeFileSync(args.json, JSON.stringify(J, null, 1));
    process.stdout.write(text + '\n');
  };
  if (args.finalist) {
    let symbols, dir = dataDir;
    if (args['symbols-from'] === 'exam') { symbols = splitExtra(extraDir).exam; dir = extraDir; }
    else if (args['symbols-from'] === 'open') { symbols = splitExtra(extraDir).open; dir = extraDir; }
    else if (args.symbols) { symbols = String(args.symbols).split(',').filter(Boolean); dir = path.resolve(args.dir || dataDir); }
    else throw new Error('--finalist needs --symbols-from exam|open or --symbols A,B,C [--dir <csv dir>]');
    const S = loadList(symbols, dir, dataDir), r = runFinalist(args.finalist, S);
    o(`## ${args.finalist} vs ONE on ${symbols.length} stocks (${args['symbols-from'] || 'list'}), point-in-time liquid trades, all years`, '', ...HEAD('ONE → ' + args.finalist), plain('ONE', r.one), cmp(args.finalist, r.one, r.finalist));
    const g = gate(r.one, r.finalist, 'CONFIRM-2');
    o('', `| ${Object.values(GATE).join(' | ')} | Verdict |`, '|' + '---|'.repeat(Object.keys(GATE).length + 1), `| ${Object.keys(GATE).map((k) => yn(g[k])).join(' | ')} | **${g.verdict}** |`, '');
    o(`${r.finalist.traded} stocks traded, ${r.finalist.profShare.toFixed(1)}% net-profitable (ONE: ${r.one.traded}, ${r.one.profShare.toFixed(1)}%).`, '');
    return finish({ ...r, gate: g });
  }
  const step = args.step || 'discovery';
  const S = loadEgx100(dataDir), P = prepSet(S);
  o(`<!-- rd-breakout.mjs --step ${step} | ${S.symbols.length} UNIVERSE stocks -->`, '');
  if (step === 'measure') return finish(stepMeasure(S, P, o));
  const X = context(S);
  if (step === 'discovery') return finish(stepDiscovery(S, P, X, o));
  if (step === 'confirm') {
    const open = splitExtra(extraDir).open, E = loadList(open, extraDir, dataDir);
    return finish(stepConfirm(S, P, X, E, prepSet(E), context(E), o));
  }
  throw new Error('unknown --step');
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) main();
