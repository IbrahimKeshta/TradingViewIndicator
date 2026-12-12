// R8 skeptic audit library: independent re-implementation of the round-8 capped book walk, caps, ADV20 tie-break,
// selection with in-window robustness, metrics and sized sim. Builds on the R7 skeptic trade/signal code (lib7, copied).
// Repo used only for: data loading, prep (OHLC/ATR/hi120/vol20), ICT PB/TR sets, CHoCH events, breadth (tool values; R7 audit
// checked them), liquidity, jumps, slippage list, seeded rng, ONE's trade list (run6).
import fs from 'node:fs';
export const B = 'file:///G:/tradingViewIndicator/.worktrees/r8-f04/tools/backtest/';
const R6 = await import(B + 'r6-f04.mjs');
const { buildMarket } = await import(B + 'r5-hybrid.mjs');
const { loadEgx100 } = await import(B + 'win-loss-search.mjs');
const { loadList } = await import(B + 'rd-breakout.mjs');
const { splitExtra } = await import(B + 'research-split.mjs');
const { liquidAt } = await import(B + 'loss-before-target.mjs');
const { spansJump } = await import(B + 'standard-report.mjs');
const { slipFor, rng } = await import(B + 'one-validate.mjs');
export { R6, liquidAt, rng, spansJump };
export const DATA = 'G:/tradingViewIndicator/data/egx-div', EXTRA = 'G:/tradingViewIndicator/data/egx-div-extra';

export const cutSet = (S, D) => ({ ...S, symbols: S.symbols.filter((s) => S.bars[s].some((b) => b.date <= D)), bars: Object.fromEntries(S.symbols.map((s) => [s, S.bars[s].filter((b) => b.date <= D)])), indexBars: Object.fromEntries(Object.entries(S.indexBars || {}).map(([k, v]) => [k, Array.isArray(v) ? v.filter((b) => b.date <= D) : v])) });
export const lastLE = (arr, d) => { let lo = 0, hi = arr.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (arr[m] <= d) { r = m; lo = m + 1; } else hi = m - 1; } return r; };

export function loadAll(D = null) {
  let U = loadEgx100(DATA); const sp = splitExtra(EXTRA); let E = loadList(sp.open, EXTRA, DATA);
  const examHit = E.symbols.filter((s) => sp.exam.includes(s)).length + U.symbols.filter((s) => sp.exam.includes(s)).length;
  let UB = U;
  if (D) { UB = cutSet(U, D); U = { ...UB, symbols: U.symbols.filter((s) => UB.bars[s].length > 0) }; E = cutSet(E, D); E = { ...E, symbols: E.symbols.filter((s) => E.bars[s].length > 0) }; }
  const Mk = buildMarket(UB), X = R6.ctx6(U, Mk), XE = R6.ctx6(E, Mk);
  const brDates = Mk.BR.dates;
  const stocks = [];
  for (const [S, XX, liq] of [[U, X, false], [E, XE, true]]) for (const s of S.symbols) {
    stocks.push({ sym: s, bars: S.bars[s], p: XX.prep[s], ict: XX.ict[s], ch: XX.D[s].st.choch, br: XX.T[s].br, tick: S.meta[s]?.mintick ?? 0.01, liq, jumps: XX.jumps, slip: slipFor(s) / 100 });
  }
  return { U, E, UB, Mk, X, XE, stocks, brDates, examHit, sp, examList: sp.exam };
}

export const KN = { L: { stop: 3, arm: 3, brExit: 35, bar: 4 }, B: { stop: 3, arm: 3, brExit: 30, bar: 4 } };
// cap table written from the protocol text
export const CAPS = { U2: { u: 2 }, U3: { u: 3 }, U4: { u: 4 }, U5: { u: 5 }, U6: { u: 6 }, U8: { u: 8 }, T6: { t: 6 }, T7: { t: 7 }, T8: { t: 8 }, T10: { t: 10 },
  'N2/5': { n: 2, w: 5 }, 'N4/10': { n: 4, w: 10 }, U5T8: { u: 5, t: 8 }, U3T8: { u: 3, t: 8 } };
export const SLOTCAPS = ['U3', 'U5', 'U8', 'N2/5', 'N4/10', 'T6', 'T8', 'U5T8', 'U3T8'];
export const SLOTS = ['L', 'B'].flatMap((b) => SLOTCAPS.map((c) => `${b}.${c}`));
export const NBR = { U3: ['U2', 'U4'], U5: ['U4', 'U6'], U8: ['U6'], T6: ['T7'], T8: ['T7', 'T10'], 'N2/5': ['N4/10'], 'N4/10': ['N2/5'], U5T8: ['U3T8'], U3T8: ['U5T8'] };
export const ruleOf = (id) => { if (id === 'F04L') return { kn: KN.L, cap: null }; if (id === 'F04B30') return { kn: KN.B, cap: null }; const [b, c] = id.split('.'); return { kn: KN[b], cap: CAPS[c] }; };
export const baseId = (id) => (id.startsWith('B') ? 'F04B30' : 'F04L');
export const nbs = (id) => (NBR[id.split('.')[1]] || []).map((c) => id.split('.')[0] + '.' + c);

// one trade from signal i (entry at O[i+1]); returns arm bar too
export function trade(st, i, kn) {
  const { p, ch, br } = st, C = p.C, H = p.H, O = p.O, n = C.length, a = p.atr[i], e = O[i + 1];
  const lvl = e + kn.arm * a, hit = lvl + Math.max(st.tick, 0.001 * lvl);
  let stop = e - kn.stop * a, armJ = -1, pend = false;
  for (let k = i + 1; k < n; k++) {
    if (pend) return { j: k, px: O[k], why: 'Breadth', armJ };
    if (C[k] <= stop) return { j: k, px: C[k], why: armJ >= 0 ? 'ArmedStop' : 'Stop', armJ };
    if (armJ < 0) { if (H[k] >= hit) armJ = k; continue; }
    if (k - i >= kn.bar) {
      if (ch[k] === 1) return { j: k, px: C[k], why: 'CHoCH', armJ };
      if (Number.isFinite(br[k]) && br[k] < kn.brExit) pend = true;
    }
  }
  return { open: true, armJ };
}
export function signals(st) {
  const { p, ict } = st, C = p.C, n = C.length, hi = p.hiN[120], out = [];
  for (let i = 260; i < n - 2; i++) {
    if (!(p.atr[i] / C[i] >= 0.005) || !(p.vol20[i - 1] > 0) || !(p.O[i + 1] > 0)) continue;
    const bo = C[i] > hi[i - 1] && C[i - 1] <= hi[i - 2];
    const src = bo ? 'BO' : ict?.PB?.has(i) ? 'PB' : ict?.TR?.has(i) ? 'TR' : null;
    if (src) out.push([i, src]);
  }
  return out;
}
export const validOf = (st, r) => !spansJump(st.jumps, r) && (!st.liq || liquidAt(st.bars, r.openIdx));
// my ADV20: mean close*volume over bars i-19..i of the stock's own bars
export function adv(st, i) { let s = 0, c = 0; for (let k = Math.max(0, i - 19); k <= i; k++) { s += st.bars[k].close * (st.bars[k].volume ?? 0); c++; } return s / c; }

// Independent capped book walk.
// rule(d) -> { kn, cap }. opts: from/to (signal date window), sig(st,k) -> [[i,src]], tie: null | rnd fn,
//   endOpen: 'drop' (tool semantics: a trade open at data end is not a trade) | 'hold' (it stays open forever, counts toward caps),
//   invalid: 'free' (tool: invalid trades never count toward caps, stock busy) | 'count' (invalid trades occupy capacity, not recorded),
//   probe: Set of dates -> book state recorded at those dates BEFORE that date's entries.
export function walk(W, rule, opts = {}) {
  const { from = '0000', to = '9999', tie = null, endOpen = 'drop', invalid = 'free' } = opts, { stocks, brDates } = W;
  const byDay = new Map();
  stocks.forEach((st, k) => { for (const [i, src] of opts.sig ? opts.sig(st, k) : signals(st)) { const d = st.bars[i].date; if (d < from || d > to) continue; if (!byDay.has(d)) byDay.set(d, []); byDay.get(d).push({ k, i, src }); } });
  const days = [...byDay.keys()].sort();
  const freeAt = new Array(stocks.length).fill(-1); // last busy bar index
  let book = []; // { exitDate, armDate|null, sigIdx (breadth idx of signal), counts }
  const entIdx = []; // breadth idx of every counted entry
  const rows = [], skips = [], probes = {}, invalidRows = [], held = [];
  for (const d of days) {
    const bi = lastLE(brDates, d);
    book = book.filter((x) => x.exitDate > d); // exits filled on or before d are gone
    const unarmed = () => book.filter((x) => !(x.armDate && x.armDate <= d)).length;
    if (opts.probe?.has(d)) probes[d] = { open: book.length, unarmed: unarmed(), recentEntries: entIdx.filter((x) => x > bi - 10).length };
    probes.last = { d, open: book.length, unarmed: unarmed() };
    const cands = [];
    for (const s of byDay.get(d)) {
      const st = stocks[s.k];
      if (s.i <= freeAt[s.k]) continue;
      const x = trade(st, s.i, rule(d).kn);
      if (x.open) { if (endOpen === 'hold') { const rr = { sym: st.sym, open: d, close: st.bars.at(-1).date, openIdx: s.i }; if (!validOf(st, rr)) { freeAt[s.k] = Infinity; continue; } cands.push({ s, st, hold: true, armDate: x.armJ >= 0 ? st.bars[x.armJ].date : null, a: adv(st, s.i) }); } continue; }
      const kn = rule(d).kn, e = st.p.O[s.i + 1], a = st.p.atr[s.i], stopPct = 100 * kn.stop * a / e;
      const pnl = 100 * ((x.px * (1 - st.slip)) / (e * (1 + st.slip)) - 1) - 0.30;
      const r = { sym: st.sym, open: d, close: st.bars[x.j].date, t: st.bars[s.i].time, pnl, stopPct, why: x.why, src: s.src, openIdx: s.i, closeIdx: x.j, arm: x.armJ >= 0 ? st.bars[x.armJ].date : null };
      if (!validOf(st, r)) { if (invalid === 'free') { freeAt[s.k] = x.j; invalidRows.push(r); continue; } cands.push({ s, st, r, inv: true, a: adv(st, s.i) }); continue; }
      cands.push({ s, st, r, a: adv(st, s.i) });
    }
    if (tie) { for (const c of cands) c.rk = tie(); cands.sort((u, v) => u.rk - v.rk || (u.st.sym < v.st.sym ? -1 : 1)); }
    else cands.sort((u, v) => v.a - u.a || (u.st.sym < v.st.sym ? -1 : u.st.sym > v.st.sym ? 1 : 0));
    const cap = rule(d).cap;
    for (const c of cands) {
      let ok = true, why = null;
      if (cap) {
        if (cap.t != null && book.length >= cap.t) { ok = false; why = 'T'; }
        if (ok && cap.u != null && unarmed() >= cap.u) { ok = false; why = 'U'; }
        if (ok && cap.n != null && entIdx.filter((x) => x > bi - cap.w).length >= cap.n) { ok = false; why = 'N'; }
      }
      if (!ok) { if (c.r) skips.push({ ...c.r, whyCap: why }); if (opts.skipMode === 'block') freeAt[c.s.k] = c.r ? c.r.closeIdx : Infinity; continue; }
      if (c.hold) { freeAt[c.s.k] = Infinity; book.push({ exitDate: '9999', armDate: c.armDate }); entIdx.push(bi); held.push({ sym: c.st.sym, open: d }); continue; }
      freeAt[c.s.k] = c.r.closeIdx; book.push({ exitDate: c.r.close, armDate: c.r.arm }); entIdx.push(bi);
      if (c.inv) invalidRows.push(c.r); else rows.push(c.r);
    }
  }
  return { rows, skips, probes, invalidRows, held };
}
export const fixed = (id) => { const r = ruleOf(id); return () => r; };
export const byYear = (picks) => { const m = new Map(picks.map((p) => [String(p.Y), ruleOf(p.pick)])); return (d) => m.get(d.slice(0, 4)); };

export const key = (r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(3)}`;
export const diff = (a, b) => { const A = new Set(a.map(key)), Bs = new Set(b.map(key)); return [...A].filter((k) => !Bs.has(k)).length + [...Bs].filter((k) => !A.has(k)).length; };
export function mySized(rows, from) {
  const T = rows.filter((r) => r.open >= from).sort((a, b) => a.t - b.t || (a.sym < b.sym ? -1 : 1));
  let eq = 1, pk = 1, dd = 0, taken = 0; const open = [];
  const settle = (d) => { open.sort((a, b) => (a.close < b.close ? -1 : a.close > b.close ? 1 : 0)); while (open.length && open[0].close <= d) { const x = open.shift(); eq += x.n * x.pnl / 100; pk = Math.max(pk, eq); dd = Math.min(dd, eq / pk - 1); } };
  for (const r of T) { settle(r.open); if (open.length >= 10) continue; let n = 0.01 * eq / (r.stopPct / 100); const used = open.reduce((s, x) => s + x.n, 0); n = Math.min(n, Math.max(0, eq - used)); if (n < 0.01 * eq) continue; open.push({ ...r, n }); taken++; }
  settle('9999');
  const last = T.reduce((m, r) => (r.close > m ? r.close : m), from), yrs = (Date.parse(last) - Date.parse(from)) / (365.25 * 864e5);
  return { final: eq, cagr: T.length ? 100 * (Math.pow(Math.max(eq, 1e-9), 1 / yrs) - 1) : 0, dd: 100 * dd, taken, n: T.length };
}
export const med = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2) : NaN; };
export function streakX(rows, symDesc = false) { // exit order, ties by symbol
  const a = [...rows].sort((x, y) => (x.close < y.close ? -1 : x.close > y.close ? 1 : (x.sym < y.sym ? -1 : x.sym > y.sym ? 1 : 0) * (symDesc ? -1 : 1)));
  let b = 0, c = 0, f = null, bf = null; for (const r of a) { if (r.pnl <= 0) { if (!c) f = r; c++; if (c > b) { b = c; bf = f; } } else c = 0; } return { n: b, first: bf };
}
export function streakE(rows) { const a = [...rows].sort((x, y) => x.t - y.t || (x.sym < y.sym ? -1 : 1)); let b = 0, c = 0; for (const r of a) { c = r.pnl <= 0 ? c + 1 : 0; b = Math.max(b, c); } return b; }
export function stats(rows, from = '2008-01-01') {
  const W = rows.filter((r) => r.pnl > 0).map((r) => r.pnl), Lo = rows.filter((r) => r.pnl <= 0).map((r) => r.pnl), sum = (a) => a.reduce((x, y) => x + y, 0);
  const ws = rows.filter((r) => r.pnl > 0).sort((a, b) => b.pnl - a.pnl), cut = new Set(ws.slice(0, Math.ceil(0.05 * ws.length)));
  const s = mySized(rows, from), n = rows.length;
  return { n, wr: 100 * W.length / n, medWin: med(W), medLoss: med(Lo), payoff: (sum(W) / W.length) / -(sum(Lo) / Lo.length), share02: 100 * W.filter((x) => x <= 2).length / n,
    win: sum(W), loss: sum(Lo), net: sum(W) + sum(Lo), lossPT: sum(Lo) / n, netPT: (sum(W) + sum(Lo)) / n, top5: sum(rows.filter((r) => !cut.has(r)).map((r) => r.pnl)),
    sx: streakX(rows).n, sxDesc: streakX(rows, true).n, sxFirst: streakX(rows).first?.open, se: streakE(rows), cagr: s.cagr, dd: s.dd, simTaken: s.taken };
}
export const fmt = (s) => `n ${s.n} WR ${s.wr.toFixed(2)} med ${s.medWin.toFixed(2)}/${s.medLoss.toFixed(2)} payoff ${s.payoff.toFixed(2)} 0-2 ${s.share02.toFixed(1)} win ${s.win.toFixed(0)} loss ${s.loss.toFixed(0)} l/t ${s.lossPT.toFixed(3)} net ${s.net.toFixed(0)} n/t ${s.netPT.toFixed(3)} top5 ${s.top5.toFixed(0)} streakX ${s.sx}(${s.sxFirst}) [symDesc ${s.sxDesc}] streakE ${s.se} sized ${s.cagr.toFixed(2)}/${s.dd.toFixed(2)} simTaken ${s.simTaken}/${s.n}`;
export const rec08 = (rows) => rows.filter((r) => r.open >= '2008-01-01' && r.open <= '2026-12-31');
export const yearsOf = (rows) => { const o = {}; for (let Y = 2008; Y <= 2026; Y++) { const a = rows.filter((r) => +r.open.slice(0, 4) === Y), s = mySized(a, `${Y}-01-01`); o[Y] = { n: a.length, ret: 100 * (s.final - 1), dd: s.dd }; } return o; };
export const SC = 'C:/Users/PC/AppData/Local/hermes/profiles/egx-skeptic/cache/scratch/r8/';
fs.mkdirSync(SC, { recursive: true });
