// R7 skeptic audit library: independent re-implementation of the round-7 F-04 knobs, book, circuit breaker, metrics and sized sim.
// Repo used only for: data loading, prep (OHLC/ATR/hi120/vol20), ICT PB/TR entry sets and CHoCH events, liquidity, jumps, slippage list, rng.
import fs from 'node:fs';
export const B = 'file:///G:/tradingViewIndicator/.worktrees/r7-f04/tools/backtest/';
const R6 = await import(B + 'r6-f04.mjs');
const { buildMarket } = await import(B + 'r5-hybrid.mjs');
const { loadEgx100 } = await import(B + 'win-loss-search.mjs');
const { loadList } = await import(B + 'rd-breakout.mjs');
const { splitExtra } = await import(B + 'research-split.mjs');
const { liquidAt } = await import(B + 'loss-before-target.mjs');
const { spansJump } = await import(B + 'standard-report.mjs');
const { slipFor, rng } = await import(B + 'one-validate.mjs');
export { R6, liquidAt, rng };
export const DATA = 'G:/tradingViewIndicator/data/egx-div', EXTRA = 'G:/tradingViewIndicator/data/egx-div-extra';

export const cutSet = (S, D) => ({ ...S, symbols: S.symbols.filter((s) => S.bars[s].some((b) => b.date <= D)), bars: Object.fromEntries(S.symbols.map((s) => [s, S.bars[s].filter((b) => b.date <= D)])), indexBars: Object.fromEntries(Object.entries(S.indexBars || {}).map(([k, v]) => [k, Array.isArray(v) ? v.filter((b) => b.date <= D) : v])) });

export function loadAll(D = null) {
  let U = loadEgx100(DATA); const sp = splitExtra(EXTRA); let E = loadList(sp.open, EXTRA, DATA);
  const examHit = E.symbols.filter((s) => sp.exam.includes(s)).length + U.symbols.filter((s) => sp.exam.includes(s)).length;
  let UB = U;
  if (D) { UB = cutSet(U, D); U = { ...UB, symbols: U.symbols.filter((s) => UB.bars[s].length > 0) }; E = cutSet(E, D); E = { ...E, symbols: E.symbols.filter((s) => E.bars[s].length > 0) }; }
  const Mk = buildMarket(UB), X = R6.ctx6(U, Mk), XE = R6.ctx6(E, Mk);
  // ---- own market series ----
  const sma = (a, n, i) => { if (i < n - 1) return NaN; let s = 0; for (let k = i - n + 1; k <= i; k++) s += a[k]; return s / n; };
  const byDate = new Map();
  for (const s of UB.symbols) { const b = UB.bars[s], c = b.map((x) => x.close); for (let i = 49; i < b.length; i++) { const m = sma(c, 50, i); const o = byDate.get(b[i].date) || [0, 0]; o[0]++; if (c[i] > m) o[1]++; byDate.set(b[i].date, o); } }
  const brDates = [...new Set(UB.symbols.flatMap((s) => UB.bars[s].map((b) => b.date)))].sort();
  const brVal0 = brDates.map((d) => { const o = byDate.get(d); return o && o[0] >= 10 ? 100 * o[1] / o[0] : NaN; });
  const brVal = process.env.TOOLTR ? brDates.map((d, k) => { const j = Mk.BR.dates.indexOf(d); return j >= 0 ? Mk.BR.b50[j] : NaN; }) : brVal0;
  const ix = [...UB.indexBars.EGX30].sort((a, b) => (a.date < b.date ? -1 : 1)), ixc = ix.map((b) => b.close), ixD = ix.map((b) => b.date);
  const ixDown = ixD.map((d, i) => { const m = sma(ixc, 50, i); return Number.isFinite(m) && ixc[i] < m; });
  const lastLE = (arr, d) => { let lo = 0, hi = arr.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (arr[m] <= d) { r = m; lo = m + 1; } else hi = m - 1; } return r; };
  const stocks = []; let mism = 0;
  for (const [S, XX, liq] of [[U, X, false], [E, XE, true]]) for (const s of S.symbols) {
    const bars = S.bars[s], br = Float64Array.from(bars, (b) => { const k = lastLE(brDates, b.date); return k >= 0 ? brVal[k] : NaN; });
    const dn = Uint8Array.from(bars, (b) => { const k = lastLE(ixD, b.date); return k >= 0 && ixDown[k] ? 1 : 0; });
    const tb = XX.T[s].br, tma = XX.D[s].st.ma; for (let i = 0; i < bars.length; i++) { if (!((isNaN(br[i]) && isNaN(tb[i])) || Math.abs(br[i] - tb[i]) < 1e-9) || dn[i] !== tma[i]) mism++; }
    stocks.push({ sym: s, bars, p: XX.prep[s], ict: XX.ict[s], ch: XX.D[s].st.choch, br: process.env.TOOLTR ? tb : br, dn, tick: S.meta[s]?.mintick ?? 0.01, liq, jumps: XX.jumps, slip: slipFor(s) / 100 });
  }
  return { U, E, UB, Mk, X, XE, stocks, brDates, brVal, examHit, mism, lastLE, sp };
}

export const DEF = { stop: 3, arm: 3, brExit: 35, bar: 4, gate: null, cb: null, drop: null, prot: null };
// own knob table (same protocol definitions, written independently)
export const KN = {
  P01: { stop: 2.5 }, P02: { stop: 3.5 }, P03: { arm: 2 }, P04: { arm: 4 }, P05: { brExit: 30 }, P06: { brExit: 40 }, P07: { bar: 2 }, P08: { bar: 6 },
  G01: { gate: { br: 30, ix: false } }, G02: { gate: { br: 40, ix: false } }, G03: { gate: { br: null, ix: true } }, G04: { gate: { br: 30, ix: true } },
  K01: { cb: { kind: 'streak', n: 4, bars: 20 } }, K02: { cb: { kind: 'streak', n: 4, bars: 40 } }, K03: { cb: { kind: 'streak', n: 6, bars: 20 } }, K04: { cb: { kind: 'streak', n: 6, bars: 40 } },
  K05: { cb: { kind: 'stops', m: 5 } }, K06: { cb: { kind: 'stops', m: 8 } },
  S01: { drop: 'BO' }, S02: { drop: 'PB' }, S03: { drop: 'TR' },
  B01: { prot: { lvl: 1.5, to: 'atr' } }, B02: { prot: { lvl: 1.5, to: 'pct' } }, B03: { prot: { lvl: 2, to: 'atr' } }, B04: { prot: { lvl: 2, to: 'pct' } },
};
export const knOf = (id) => (typeof id === 'object' ? { ...DEF, ...id } : id === 'F04L' ? { ...DEF } : Object.assign({ ...DEF }, ...id.split('+').map((x) => { if (!KN[x]) throw new Error(x); return KN[x]; })));

// one trade from signal i (entry at O[i+1])
function trade(st, i, kn) {
  const { p, ch, br } = st, C = p.C, H = p.H, O = p.O, n = C.length, a = p.atr[i], e = O[i + 1];
  const lvl = e + kn.arm * a, hit = lvl + Math.max(st.tick, 0.001 * lvl);
  let stop = e - kn.stop * a, armed = false, raised = false, pend = false;
  const pr = kn.prot, pl = pr ? e + pr.lvl * a : 0, pHit = pr ? pl + Math.max(st.tick, 0.001 * pl) : Infinity, pStop = pr ? (pr.to === 'atr' ? e - 0.5 * a : e * 1.003) : -Infinity;
  for (let k = i + 1; k < n; k++) {
    if (pend) return { j: k, px: O[k], why: 'Breadth' };
    if (C[k] <= stop) return { j: k, px: C[k], why: armed ? 'ArmedStop' : raised ? 'Protect' : 'Stop', armed, stopLike: true };
    if (!raised && H[k] >= pHit && pStop > stop) { stop = pStop; raised = true; }
    if (!armed) { if (H[k] >= hit) armed = true; continue; }
    if (k - i >= kn.bar) {
      if (ch[k] === 1) return { j: k, px: C[k], why: 'CHoCH' };
      if (Number.isFinite(br[k]) && br[k] < kn.brExit) pend = true;
    }
  }
  return null;
}
export function signals(st, kn) {
  const { p, ict } = st, C = p.C, n = C.length, hi = p.hiN[120], out = [];
  for (let i = 260; i < n - 2; i++) {
    if (!(p.atr[i] / C[i] >= 0.005) || !(p.vol20[i - 1] > 0) || !(p.O[i + 1] > 0)) continue;
    const bo = C[i] > hi[i - 1] && C[i - 1] <= hi[i - 2];
    let src = null;
    if (bo && kn.drop !== 'BO') src = 'BO'; else if (ict?.PB?.has(i) && kn.drop !== 'PB') src = 'PB'; else if (ict?.TR?.has(i) && kn.drop !== 'TR') src = 'TR';
    if (!src) continue;
    const g = kn.gate; if (g && ((g.br != null && Number.isFinite(st.br[i]) && st.br[i] < g.br) || (g.ix && st.dn[i] === 1))) continue;
    out.push([i, src]);
  }
  return out;
}
const validOf = (st, r) => !spansJump(st.jumps, r) && (!st.liq || liquidAt(st.bars, r.openIdx));

// book: day loop over the union calendar. opts.sig(st, k) overrides signals. opts.probe = Set of dates to record breaker state at.
export function book(W, id, opts = {}) {
  const kn = knOf(id), { stocks, brDates, brVal, lastLE } = W, cb = kn.cb;
  const sigBy = new Map();
  stocks.forEach((st, k) => { for (const [i, src] of opts.sig ? opts.sig(st, k) : signals(st, kn)) { const d = st.bars[i].date; if (!sigBy.has(d)) sigBy.set(d, []); sigBy.get(d).push({ k, i, src }); } });
  const days = [...sigBy.keys()].sort();
  const rows = [], inv = [], busy = new Int32Array(stocks.length).fill(-1), pending = [], probes = {}, pauses = [];
  let cnt = 0, paused = false, endIdx = -1, stopIdx = []; // stop-cluster: breadth idx of stop closes since last trigger
  let lastIdx = -1, nPaused = 0;
  // next cross-up strictly after idx
  const crossAfter = (idx) => { for (let k = idx + 1; k < brVal.length; k++) if (k >= 1 && brVal[k] > 50 && brVal[k - 1] <= 50) return k; return Infinity; };
  const advance = (idx) => { // process breadth dates lastIdx+1 .. idx
    for (let b = lastIdx + 1; b <= idx; b++) {
      const d = brDates[b];
      if (cb?.kind === 'streak' && paused && b >= endIdx) { paused = false; cnt = 0; }
      const due = pending.filter((r) => r.close <= d).sort((x, y) => (x.close < y.close ? -1 : x.close > y.close ? 1 : x.sym < y.sym ? -1 : x.sym > y.sym ? 1 : 0));
      for (const r of due) { pending.splice(pending.indexOf(r), 1);
        if (cb?.kind === 'streak') { cnt = r.pnl <= 0 ? cnt + 1 : 0; if (!paused && cnt >= cb.n) { paused = true; endIdx = Math.min(b + cb.bars, crossAfter(b)); pauses.push({ from: d, to: brDates[Math.min(endIdx, brDates.length - 1)] }); } }
        else if (cb?.kind === 'stops' && r.stopLike) stopIdx.push(lastLE(brDates, r.close));
      }
      if (cb?.kind === 'stops') { stopIdx = stopIdx.filter((x) => x >= b - 9); if (stopIdx.length >= cb.m) { endIdx = Math.max(endIdx, b + 10); stopIdx = []; pauses.push({ from: d, to: brDates[Math.min(endIdx, brDates.length - 1)] }); } }
    }
    lastIdx = Math.max(lastIdx, idx);
  };
  for (const d of days) {
    let idx = -1;
    if (cb) {
      idx = lastLE(brDates, d); advance(idx);
      if (idx >= 0 && brDates[idx] !== d) { // non-breadth date: register closes up to d without a new trigger index
        const due = pending.filter((r) => r.close <= d).sort((x, y) => (x.close < y.close ? -1 : x.close > y.close ? 1 : x.sym < y.sym ? -1 : 1));
        for (const r of due) { pending.splice(pending.indexOf(r), 1);
          if (cb.kind === 'streak') { cnt = r.pnl <= 0 ? cnt + 1 : 0; if (!paused && cnt >= cb.n) { paused = true; endIdx = Math.min(idx + cb.bars, crossAfter(idx)); pauses.push({ from: d, to: '?' }); } }
          else if (r.stopLike) stopIdx.push(lastLE(brDates, r.close)); }
      }
    }
    const blocked = !!cb && idx >= 0 && idx < endIdx && (cb.kind === 'stops' || paused);
    if (opts.probe?.has(d)) probes[d] = { blocked, cnt, endIdx: brDates[endIdx] ?? endIdx, pendingClosed: pending.filter((r) => r.close <= d).length };
    const L = sigBy.get(d).sort((a, b) => (stocks[a.k].sym < stocks[b.k].sym ? -1 : 1));
    for (const s of L) {
      if (s.i <= busy[s.k]) continue;
      if (blocked) { nPaused++; continue; }
      const st = stocks[s.k], x = trade(st, s.i, kn); if (!x) continue;
      busy[s.k] = x.j;
      const e = st.p.O[s.i + 1], a = st.p.atr[s.i], stopPct = 100 * kn.stop * a / e;
      const pnl = 100 * ((x.px * (1 - st.slip)) / (e * (1 + st.slip)) - 1) - 0.30;
      const r = { sym: st.sym, open: st.bars[s.i].date, close: st.bars[x.j].date, t: st.bars[s.i].time, pnl, stopPct, R: pnl / stopPct, why: x.why, stopLike: !!x.stopLike, src: s.src, openIdx: s.i, bars: x.j - s.i };
      if (validOf(st, r)) { rows.push(r); if (cb) pending.push(r); } else inv.push(r);
    }
  }
  return { rows, inv, probes, pauses, nPaused };
}

export const key = (r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(8)}`;
export const diff = (a, b) => { const A = new Set(a.map(key)), Bs = new Set(b.map(key)); return [...A].filter((k) => !Bs.has(k)).length + [...Bs].filter((k) => !A.has(k)).length; };
export function mySized(rows, from) {
  const T = rows.filter((r) => r.open >= from).sort((a, b) => a.t - b.t || (a.sym < b.sym ? -1 : 1));
  let eq = 1, pk = 1, dd = 0; const open = [];
  const settle = (d) => { open.sort((a, b) => (a.close < b.close ? -1 : a.close > b.close ? 1 : 0)); while (open.length && open[0].close <= d) { const x = open.shift(); eq += x.n * x.pnl / 100; pk = Math.max(pk, eq); dd = Math.min(dd, eq / pk - 1); } };
  for (const r of T) { settle(r.open); if (open.length >= 10) continue; let n = 0.01 * eq / (r.stopPct / 100); const used = open.reduce((s, x) => s + x.n, 0); n = Math.min(n, Math.max(0, eq - used)); if (n < 0.01 * eq) continue; open.push({ ...r, n }); }
  settle('9999');
  const last = T.reduce((m, r) => (r.close > m ? r.close : m), from), yrs = (Date.parse(last) - Date.parse(from)) / (365.25 * 864e5);
  return { final: eq, cagr: T.length ? 100 * (Math.pow(Math.max(eq, 1e-9), 1 / yrs) - 1) : 0, dd: 100 * dd };
}
const med = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2) : NaN; };
export const ord = (rows) => [...rows].sort((a, b) => a.t - b.t || (a.sym < b.sym ? -1 : a.sym > b.sym ? 1 : 0));
export function runs(rows) { const out = []; let cur = []; for (const r of ord(rows)) { if (r.pnl <= 0) cur.push(r); else { if (cur.length) out.push(cur); cur = []; } } if (cur.length) out.push(cur); return out.sort((a, b) => b.length - a.length); }
export function stats(rows, from = '2008-01-01', sized = true) {
  const W = rows.filter((r) => r.pnl > 0).map((r) => r.pnl), Lo = rows.filter((r) => r.pnl <= 0).map((r) => r.pnl), sum = (a) => a.reduce((x, y) => x + y, 0);
  let st = 0, c = 0, sFrom = null, cFrom = null; for (const r of ord(rows)) { if (r.pnl <= 0) { if (!c) cFrom = r.open; c++; if (c > st) { st = c; sFrom = cFrom; } } else c = 0; }
  const ws = rows.filter((r) => r.pnl > 0).sort((a, b) => b.pnl - a.pnl), cut = new Set(ws.slice(0, Math.ceil(0.05 * ws.length)));
  const s = sized ? mySized(rows, from) : { cagr: NaN, dd: NaN };
  return { n: rows.length, wr: 100 * W.length / rows.length, medWin: med(W), medLoss: med(Lo), payoff: (sum(W) / W.length) / -(sum(Lo) / Lo.length), share02: 100 * W.filter((x) => x <= 2).length / rows.length,
    win: sum(W), loss: sum(Lo), net: sum(W) + sum(Lo), top5: sum(rows.filter((r) => !cut.has(r)).map((r) => r.pnl)), streak: st, streakFrom: sFrom, cagr: s.cagr, dd: s.dd };
}
export const fmt = (s) => `n ${s.n} WR ${s.wr.toFixed(1)} med ${s.medWin.toFixed(2)}/${s.medLoss.toFixed(2)} payoff ${s.payoff.toFixed(2)} 0-2 ${s.share02.toFixed(1)} win ${s.win.toFixed(0)} loss ${s.loss.toFixed(0)} net ${s.net.toFixed(0)} top5 ${s.top5.toFixed(0)} streak ${s.streak}(${s.streakFrom}) sized ${s.cagr.toFixed(2)}/${s.dd.toFixed(2)}`;
export const rec08 = (rows) => rows.filter((r) => r.open >= '2008-01-01' && r.open < '2027-01-01');
