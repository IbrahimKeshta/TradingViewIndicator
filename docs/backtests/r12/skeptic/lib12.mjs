// R12 skeptic audit library (egx-skeptic, 2026-12-14). Audit only, not research code.
// load12(D): the round-12 universe (EGX100 + 96 OPEN extras) built as r9-stocks.mjs load() + r12 load12(), optionally truncated at
//   date D (every stock, extra and index bar after D removed BEFORE market context, breadth, ICT sets, ATR or SMA are built).
// myBook(L, kn): an INDEPENDENT, CHRONOLOGICAL book simulator written from the protocol text
//   (docs/backtests/2026-12-13-r12-one-loss-protocol.md), not from exit12/simStock12/runAll12. It walks every market date once,
//   advances every stock that has a bar that day, then takes the book-heat decision with only what is known at that close
//   (no fixed-point iteration). It reuses only ONE's entry scan (signalAt), because entries are not under test.
//   opts.causal: the heat count excludes a position only if a restructuring jump has ALREADY happened since its open and the
//   stock was illiquid at entry (the tool's count uses the final validity of each row, which needs the trade's close).
//   opts.addNextOpen: family A's add fills at the next open instead of the trigger close (sensitivity).
//   opts.limitBuf: family C needs low <= limit - max(tick, 0.1%) to fill (sensitivity, mirrors the target-touch buffer).
//   opts.depFull: sized-sim cash reservation of a scale-in = the full position even if the add never happens (the tool header's
//   stated convention; the code reserves only the legs actually bought).
import { rng as RNG } from 'file:///G:/tradingViewIndicator/.worktrees/r12-one-loss/tools/backtest/one-validate.mjs';
export const B = 'file:///G:/tradingViewIndicator/.worktrees/r12-one-loss/tools/backtest/';
export const T12 = await import(B + 'r12-one-loss.mjs');
export const T9 = await import(B + 'r9-stocks.mjs');
export const R6 = await import(B + 'r6-f04.mjs');
export const R7 = await import(B + 'r7-f04.mjs');
const { buildMarket } = await import(B + 'r5-hybrid.mjs');
const { loadEgx100 } = await import(B + 'win-loss-search.mjs');
const { loadList } = await import(B + 'rd-breakout.mjs');
const { splitExtra } = await import(B + 'research-split.mjs');
const { slipFor } = await import(B + 'one-validate.mjs');
const { liquidAt } = await import(B + 'loss-before-target.mjs');
export const rng = RNG;
export const DATA = 'G:/tradingViewIndicator/data/egx-div', EXTRA = 'G:/tradingViewIndicator/data/egx-div-extra';

export const cutSet = (S, D) => {
  const bars = Object.fromEntries(S.symbols.map((s) => [s, S.bars[s].filter((b) => b.date <= D)]));
  return { ...S, symbols: S.symbols.filter((s) => bars[s].length > 0), bars,
    indexBars: Object.fromEntries(Object.entries(S.indexBars || {}).map(([k, v]) => [k, Array.isArray(v) ? v.filter((b) => b.date <= D) : v])) };
};
// log-return shuffle of one stock: the daily close-to-close return travels with its own bar shape (open/high/low relative to the
// PREVIOUS close), first bar kept. Same idea as r9 shuffleBars, re-written here with my own Fisher-Yates and seeds.
export function shuffleLog(bars, seed) {
  const r = rng(seed), t = [];
  for (let i = 1; i < bars.length; i++) { const c0 = bars[i - 1].close; t.push([Math.log(bars[i].close / c0), bars[i].open / c0, bars[i].high / c0, bars[i].low / c0, bars[i].volume]); }
  for (let k = t.length - 1; k > 0; k--) { const j = Math.floor(r() * (k + 1)); const x = t[k]; t[k] = t[j]; t[j] = x; }
  const out = [{ ...bars[0] }]; let c = bars[0].close;
  for (let i = 1; i < bars.length; i++) { const [lr, o, h, l, v] = t[i - 1]; out.push({ time: bars[i].time, date: bars[i].date, open: o * c, high: Math.max(h * c, o * c, c * Math.exp(lr)), low: Math.min(l * c, o * c, c * Math.exp(lr)), close: c * Math.exp(lr), volume: v }); c *= Math.exp(lr); }
  return out;
}
export function load12(D = null, { shuffleSeed = null } = {}) {
  let U = loadEgx100(DATA); const sp = splitExtra(EXTRA); let E = loadList(sp.open, EXTRA, DATA);
  const examHit = [...U.symbols, ...E.symbols].filter((s) => sp.exam.includes(s));
  if (D) { U = cutSet(U, D); E = cutSet(E, D); }
  const Mk = buildMarket(U);   // market (EGX30, breadth) always from the REAL EGX100
  if (shuffleSeed != null) {
    U = { ...U, bars: Object.fromEntries(U.symbols.map((s, k) => [s, shuffleLog(U.bars[s], shuffleSeed + k)])) };
    E = { ...E, bars: Object.fromEntries(E.symbols.map((s, k) => [s, shuffleLog(E.bars[s], shuffleSeed + 500 + k)])) };
  }
  const X = R6.ctx6(U, Mk), XE = R6.ctx6(E, Mk);
  const L = { U, X, E, XE, Mk, dataDir: DATA, extraDir: EXTRA };
  L.stocks = R7.stocksOf(L);
  for (const st of L.stocks) { st.IX = Mk.IX; st.BR = Mk.BR; st.jumps = (L.X.jumps?.[st.sym]) || (L.XE.jumps?.[st.sym]) || []; }
  L.bySym = new Map(L.stocks.map((s) => [s.sym, s]));
  L.examHit = examHit;
  return L;
}
export const key = (r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(8)}`;

// ---------------- independent helpers ----------------
function mySma20(C) { const o = new Float64Array(C.length).fill(NaN); let s = 0; for (let i = 0; i < C.length; i++) { s += C[i]; if (i >= 20) s -= C[i - 20]; if (i >= 19) o[i] = s / 20; } return o; }
function myAtr(p) { const n = p.C.length, tr = new Float64Array(n), o = new Float64Array(n).fill(NaN); for (let i = 0; i < n; i++) tr[i] = i ? Math.max(p.H[i] - p.L[i], Math.abs(p.H[i] - p.C[i - 1]), Math.abs(p.L[i] - p.C[i - 1])) : p.H[i] - p.L[i]; let s = 0; for (let i = 0; i < n; i++) { s += tr[i]; if (i >= 14) s -= tr[i - 14]; if (i >= 13) o[i] = s / 14; } return o; }
// breadth rollover read from the breadth series as of date dd: last breadth date <= dd
function myRoll(BR, dd, sz) {
  let lo = 0, hi = BR.dates.length - 1, k = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (BR.dates[m] <= dd) { k = m; lo = m + 1; } else hi = m - 1; }
  if (k < 0) return false; const b = BR.b50[k]; if (!(b > 0)) return false;
  let mx = -Infinity; for (let q = Math.max(0, k - 19); q <= k; q++) if (BR.b50[q] > mx) mx = BR.b50[q];
  return mx - b >= sz.drop && (!sz.max60 || mx >= 60);
}

// ---------------- independent chronological book simulator ----------------
export function myBook(L, kn, opt = {}) {
  const IX = L.Mk.IX, comm = opt.cost?.comm ?? 0.30, slipMul = opt.cost?.slipMul ?? 1;
  const S = L.stocks.map((st, si) => ({ st, si, i: 0, pos: null, pend: null, busy: -1, sma: mySma20(st.p.C), atr: myAtr(st.p), slip: (slipFor(st.sym) / 100) * slipMul, tick: st.mintick ?? 0.01 }));
  const ds = new Set(); for (const s of S) for (const b of s.st.p.bars) ds.add(b.date);
  const dates = [...ds].sort(), ixk = new Map(IX.dates.map((d, k) => [d, k]));
  const rows = [], fires = [], stats = { atrDiff: 0, phantom: 0 };
  const close = (s, i, X, why) => {
    const P = s.pos; for (const l of P.legs) { l.val += l.held * X; l.held = 0; }
    let pnl = 0, dep = 0; for (const l of P.legs) { pnl += l.w * (100 * (l.val * (1 - s.slip) / (l.P * (1 + s.slip)) - 1) - comm); dep += l.w; }
    if (opt.depFull && kn.add) dep = P.sc;
    const p = s.st.p, stopPct = 100 * 3 * P.a / P.e1;
    const r = { sym: s.st.sym, open: p.bars[P.i0].date, close: p.bars[i].date, t: p.bars[P.i0].time, pnl, R: pnl / stopPct, stopPct, bars: i - P.i0, reason: why,
      targetHit: P.act >= 0, openIdx: P.i0, closeIdx: i, entryIdx: P.kb, e: P.ef, e1: P.e1, a: P.a, act: P.act, dep, sc: P.sc, si: s.si, addBar: P.addBar, sellBar: P.sellBar };
    if (s.st.valid(r)) rows.push(r);
    s.pos = null; s.busy = i;
  };
  const openPos = (s, i0, kb, ef, fillOpen) => {
    const p = s.st.p, a = p.atr[i0], e1 = p.O[i0 + 1];
    if (Math.abs(a - s.atr[i0]) > 1e-9 * Math.max(1, a)) stats.atrDiff++;
    const sc = kn.size && myRoll(s.st.BR, p.bars[i0].date, kn.size) ? 0.5 : 1;
    s.pos = { i0, kb, ef, fillOpen, e1, a, sc, act: -1, heat: false, added: !kn.add, sold: !kn.sell, addBar: -1, sellBar: -1, addAt: -1,
      legs: [{ w: (kn.add ? kn.start : 1) * sc, P: ef, val: 0, held: 1 }],
      countable: !s.st.liq || liquidAt(s.st.bars, i0) };
  };
  const step = (s, i) => {
    const p = s.st.p, C = p.C, O = p.O, H = p.H, Lo = p.L, n = C.length;
    // (a) pending entry
    if (s.pend) {
      const q = s.pend;
      if (q.kind === 'open') { if (i === q.i0 + 1) { openPos(s, q.i0, i, O[i], true); s.pend = null; } }
      else if (i <= q.i0 + q.N) {
        const need = opt.limitBuf ? q.lim - Math.max(s.tick, 0.001 * q.lim) : q.lim;
        if (Lo[i] <= need) { openPos(s, q.i0, i, Math.min(O[i], q.lim), O[i] <= q.lim); s.pend = null; }
      } else { // window over (i = i0 + N + 1)
        s.pend = null;
        if (q.mode === 'F') openPos(s, q.i0, i, O[i], true); else s.busy = q.i0 + q.N;
      }
    }
    // (b) open position
    const P = s.pos;
    if (P) {
      if (P.heat && i > P.kb) { close(s, i, O[i], 'Heat'); return; }
      if (P.addAt === i) { P.legs.push({ w: (1 - kn.start) * P.sc, P: O[i], val: 0, held: 1 }); P.added = true; P.addBar = i; }
      const sell = (phi, X) => { for (const l of P.legs) { l.val += l.held * phi * X; l.held *= 1 - phi; } };
      const T = P.e1 + 3 * P.a, stop = P.e1 - 3 * P.a, cap = P.i0 + 120;
      if (P.act < 0) {
        if (C[i] <= stop) { close(s, i, C[i], 'Stop'); return; }
        if ((P.fillOpen || i > P.kb) && H[i] >= T + Math.max(s.tick, 0.001 * T)) { P.act = i; sell(1 / 3, T); if (i === cap) { close(s, i, C[i], 'Target, then Time'); return; } }
        else if (i === cap) { close(s, i, C[i], 'Time'); return; }
      } else {
        if (C[i] <= stop) { close(s, i, C[i], 'Target, then Stop'); return; }
        if (i > P.i0 + 3 && C[i] < s.sma[i]) { close(s, i, C[i], 'Target, then Trail'); return; }
        if (i === cap) { close(s, i, C[i], 'Target, then Time'); return; }
      }
      if (!P.sold && C[i] <= P.ef - kn.sell.m * P.a) { P.sold = true; P.sellBar = i; sell(kn.sell.q, C[i]); }
      if (!P.added && P.addAt < 0 && i <= P.i0 + 20) {
        const trig = kn.add.hi ? i >= P.i0 + 3 && C[i] > H[P.i0] : C[i] >= P.ef + kn.add.m * P.a;
        if (trig) { if (opt.addNextOpen) { if (i + 1 < n) P.addAt = i + 1; } else { P.added = true; P.addBar = i; P.legs.push({ w: (1 - kn.start) * P.sc, P: C[i], val: 0, held: 1 }); } }
      }
      return;
    }
    // (c) new signal (stock free)
    if (s.pend || i <= s.busy || i < 260 || i >= n - 2) return;
    const src = T9.signalAt(p, s.st.ict, i);
    if (!src) return;
    if (kn.limit) s.pend = { kind: 'limit', i0: i, lim: C[i] - kn.limit.x * p.atr[i], N: kn.limit.n, mode: kn.limit.mode };
    else s.pend = { kind: 'open', i0: i };
  };
  for (const d of dates) {
    const today = [];
    for (const s of S) { const bars = s.st.p.bars; if (s.i < bars.length && bars[s.i].date === d) { today.push(s); step(s, s.i); s.i++; } }
    if (kn.heat && ixk.has(d)) {
      const k = ixk.get(d);
      if (k >= 5 && IX.c[k] <= (1 - kn.heat.drop / 100) * IX.c[k - 5]) {
        let cnt = 0;
        for (const s of today) {
          const P = s.pos; if (!P || P.act >= 0) continue;
          if (!P.countable) continue;
          if (opt.causal) { const od = s.st.p.bars[P.i0].date; if (s.st.jumps.some((j) => j > od && j <= d)) continue; }
          else if (opt.validOracle && !opt.validOracle(s.st.sym, P.i0)) continue;
          if (s.st.p.C[s.i - 1] <= P.ef - 1.5 * P.a) cnt++;
        }
        if (cnt >= kn.heat.k) { fires.push(d); for (const s of S) if (s.pos && s.pos.act < 0) s.pos.heat = true; }
      }
    }
  }
  rows.sort((a, b) => a.si - b.si || a.openIdx - b.openIdx);
  return { rows, fires, stats };
}

// ---------------- independent metrics / sized sim ----------------
const med = (a) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export function entryStreak(rows) {
  const a = [...rows].sort((x, y) => x.t - y.t || (x.sym < y.sym ? -1 : x.sym > y.sym ? 1 : 0)); let b = 0, c = 0;
  for (const r of a) { if (r.pnl <= 0) { c++; b = Math.max(b, c); } else c = 0; } return b;
}
export function exitStreak(rows) {
  const a = [...rows].sort((x, y) => (x.close < y.close ? -1 : x.close > y.close ? 1 : x.t - y.t || (x.sym < y.sym ? -1 : 1))); let b = 0, c = 0;
  for (const r of a) { if (r.pnl <= 0) { c++; b = Math.max(b, c); } else c = 0; } return b;
}
// my sized sim: 1% risk on the full position's 3-ATR stop, 10 slots, 1x gross (cash = notional x dep), ties random per seed
export function mySim(rows, from, rand = null, { depOverride = null, risk = 0.01 } = {}) {
  const tie = new Map(rows.map((r) => [r, rand ? rand() : 0]));
  const T = rows.filter((r) => r.open >= from).sort((a, b) => a.t - b.t || (rand ? tie.get(a) - tie.get(b) : a.sym < b.sym ? -1 : 1));
  let E = 1, peak = 1, dd = 0; const open = [];
  const settle = (d) => { open.sort((a, b) => (a.close < b.close ? -1 : a.close > b.close ? 1 : 0)); while (open.length && open[0].close <= d) { const x = open.shift(); E += x.notional * x.pnl / 100; if (E > peak) peak = E; dd = Math.min(dd, E / peak - 1); } };
  for (const r of T) {
    settle(r.open); if (open.length >= 10) continue;
    const dep = depOverride ? depOverride(r) : (r.dep ?? 1);
    let notional = risk * E / (r.stopPct / 100);
    const used = open.reduce((s, x) => s + x.notional * x.dep, 0);
    notional = Math.min(notional, Math.max(0, E - used) / dep); if (notional * dep < 0.01 * E) continue;
    open.push({ close: r.close, pnl: r.pnl, notional, dep });
  }
  settle('9999');
  const last = T.reduce((m, r) => (r.close > m ? r.close : m), from), yrs = (Date.parse(last) - Date.parse(from)) / (365.25 * 864e5);
  return { cagr: 100 * (Math.pow(Math.max(E, 1e-9), 1 / yrs) - 1), dd: 100 * dd, final: E };
}
export function sized(rows, from, seeds = 20, o = {}) {
  if (!rows.length) return { cagr: 0, dd: 0 };
  const c = [], d = []; for (let s = 1; s <= seeds; s++) { const m = mySim(rows, from, rng(9000 + s), o); c.push(m.cagr); d.push(m.dd); }
  const mean = (x) => x.reduce((p, q) => p + q, 0) / x.length;
  return { cagr: mean(c), dd: mean(d), cmin: Math.min(...c), cmax: Math.max(...c), dmin: Math.min(...d), dmax: Math.max(...d) };
}
export function myMetrics(rows, from, { sim = true, simOpt = {} } = {}) {
  const W = rows.filter((r) => r.pnl > 0).map((r) => r.pnl), Lo = rows.filter((r) => r.pnl <= 0).map((r) => r.pnl), n = rows.length;
  const win = W.reduce((a, b) => a + b, 0), loss = Lo.reduce((a, b) => a + b, 0);
  const k5 = Math.ceil(0.05 * W.length), topSet = new Set([...rows].filter((r) => r.pnl > 0).sort((a, b) => b.pnl - a.pnl).slice(0, k5));
  const Rs = rows.map((r) => r.R), mR = Rs.reduce((a, b) => a + b, 0) / (n || 1), sdR = Math.sqrt(Rs.reduce((a, b) => a + (b - mR) ** 2, 0) / Math.max(1, n - 1));
  return { n, wins: W.length, wr: n ? 100 * W.length / n : 0, medWin: med(W), medLoss: med(Lo), avgWin: W.length ? win / W.length : 0, avgLoss: Lo.length ? loss / Lo.length : 0,
    payoff: Lo.length && W.length ? (win / W.length) / (-loss / Lo.length) : 0, share02: n ? 100 * W.filter((x) => x <= 2).length / n : 0,
    win, loss, net: win + loss, netPT: n ? (win + loss) / n : 0, lossPT: n ? loss / n : 0, top5: rows.filter((r) => !topSet.has(r)).reduce((a, r) => a + r.pnl, 0),
    pf: loss ? win / -loss : 0, streakE: entryStreak(rows), streakX: exitStreak(rows), meanR: mR, sdR, tR: n > 1 ? (mR / sdR) * Math.sqrt(n) : 0, sz: sim ? sized(rows, from, 20, simOpt) : null };
}
export const f = (x, d = 2) => (x >= 0 ? '+' : '') + x.toFixed(d);
