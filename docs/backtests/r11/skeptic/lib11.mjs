// R11 skeptic audit library (egx-skeptic, 2026-12-14). Not research code: audit only.
// load11(D): the round-11 universe (EGX100 + 96 OPEN extras) built exactly as r9-stocks.mjs load(), optionally truncated at date D
//   (every stock, extra and index bar after D removed BEFORE market context, breadth, ICT sets, ATR or SMA are built).
// myExit / myRun: an INDEPENDENT exit simulator written from the protocol text (docs/backtests/2026-12-13-r11-sc-exit-protocol.md),
//   not from exitR11. It reuses only ONE's entry scan (signalAt / barOk / validity), because entries are not under test.
// myMetrics / mySelect / myGate: independent metrics, selection rule and gate; the sized sim is the repo eqSim (rd-audit.mjs) called
//   directly with the same 20 tie-order seeds as r9 shuf (rng(9001..9020)).
export const B = 'file:///G:/tradingViewIndicator/.worktrees/r11-sc-exit/tools/backtest/';
export const T11 = await import(B + 'r11-sc-exit.mjs');
export const T9 = await import(B + 'r9-stocks.mjs');
export const R6 = await import(B + 'r6-f04.mjs');
export const R7 = await import(B + 'r7-f04.mjs');
const { buildMarket } = await import(B + 'r5-hybrid.mjs');
const { loadEgx100 } = await import(B + 'win-loss-search.mjs');
const { loadList } = await import(B + 'rd-breakout.mjs');
const { splitExtra } = await import(B + 'research-split.mjs');
const { eqSim } = await import(B + 'rd-audit.mjs');
const { slipFor, rng } = await import(B + 'one-validate.mjs');
export { rng };
export const DATA = 'G:/tradingViewIndicator/data/egx-div', EXTRA = 'G:/tradingViewIndicator/data/egx-div-extra';

export const cutSet = (S, D) => {
  const bars = Object.fromEntries(S.symbols.map((s) => [s, S.bars[s].filter((b) => b.date <= D)]));
  return { ...S, symbols: S.symbols.filter((s) => bars[s].length > 0), bars,
    indexBars: Object.fromEntries(Object.entries(S.indexBars || {}).map(([k, v]) => [k, Array.isArray(v) ? v.filter((b) => b.date <= D) : v])) };
};
export function load11(D = null) {
  let U = loadEgx100(DATA); const sp = splitExtra(EXTRA); let E = loadList(sp.open, EXTRA, DATA);
  const examHit = [...U.symbols, ...E.symbols].filter((s) => sp.exam.includes(s));
  if (D) { U = cutSet(U, D); E = cutSet(E, D); }
  const Mk = buildMarket(U), X = R6.ctx6(U, Mk), XE = R6.ctx6(E, Mk);
  const L = { U, X, E, XE, Mk, dataDir: DATA, extraDir: EXTRA };
  L.stocks = R7.stocksOf(L);
  for (const st of L.stocks) st.IX = Mk.IX;
  L.examHit = examHit; L.examN = sp.exam.length; L.openN = sp.open.length;
  return L;
}
export const key = (r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(8)}`;

// ---------------- independent exit simulator ----------------
// my own calm flag: EGX30 close on the latest index date <= the stock bar's date, vs the index close 20 index rows earlier.
function myCalm(st) {
  const p = st.p, IX = st.IX, out = new Uint8Array(p.C.length);
  let k = -1;
  for (let i = 0; i < p.C.length; i++) {
    const d = p.bars[i].date;
    while (k + 1 < IX.dates.length && IX.dates[k + 1] <= d) k++;
    out[i] = k >= 20 && IX.c[k] / IX.c[k - 20] - 1 <= 0.05 ? 1 : 0;
  }
  return out;
}
// my own SMA20 of closes (simple), to avoid depending on the engine's runner flag
function mySma20(C) { const o = new Float64Array(C.length).fill(NaN); let s = 0; for (let i = 0; i < C.length; i++) { s += C[i]; if (i >= 20) s -= C[i - 20]; if (i >= 19) o[i] = s / 20; } return o; }
// my own ATR14: 14-bar SMA of true range (repo convention)
function myAtr(p) { const n = p.C.length, tr = new Float64Array(n), o = new Float64Array(n).fill(NaN); for (let i = 0; i < n; i++) tr[i] = i ? Math.max(p.H[i] - p.L[i], Math.abs(p.H[i] - p.C[i - 1]), Math.abs(p.L[i] - p.C[i - 1])) : p.H[i] - p.L[i]; let s = 0; for (let i = 0; i < n; i++) { s += tr[i]; if (i >= 14) s -= tr[i - 14]; if (i >= 13) o[i] = s / 14; } return o; }
export function prepStock(st) {
  if (st._my) return st._my;
  st._my = { calm: myCalm(st), sma: mySma20(st.p.C), atr: myAtr(st.p) };
  return st._my;
}
// kn: the tool's knob object (definitions are the protocol's; the object is only a container)
export function myExit(st, i0, kn, cost, atrSrc = 'repo') {
  const p = st.p, C = p.C, H = p.H, O = p.O, n = C.length, M = prepStock(st);
  const A = atrSrc === 'mine' ? M.atr : p.atr;
  const s = cost.slip, cm = cost.comm, e = O[i0 + 1], a = A[i0];
  const pricePct = (x) => (e * (1 + s) / (1 - s)) * (1 + (x + cm) / 100);      // close price that books x% after costs
  const level = (m, u) => (u === 'atr' ? e + m * a : pricePct(m));
  const tick = st.mintick ?? 0.01, tgt = e + 3 * a, tgtNeed = tgt + Math.max(tick, 0.001 * tgt);
  const stopDist = kn.stop === 'pct11' ? 0.11 * e : 3 * a;
  const cap = kn.cap == null ? Infinity : kn.cap;
  const rungs = kn.locks.map((r) => [level(r.a, r.au), level(r.f, r.fu)]);
  let peak = -Infinity, tBar = -1, bank = 0, w = 1, pending = false;
  const done = (j, px, why) => ({ j, value: bank + w * px, why: tBar >= 0 && kn.partial === 'p3' ? 'T+' + why : why, stopDist });
  for (let i = i0 + 1; i < n; i++) {
    if (pending) return done(i, O[i], 'CalmLock');
    peak = Math.max(peak, C[i]);
    // stock-level floor
    let fl = e - stopDist;
    if (!kn.calm) for (const [tg, f] of rungs) if (peak >= tg) fl = Math.max(fl, f);
    if (kn.ladder && peak >= pricePct(50)) fl = Math.max(fl, pricePct(20));
    if (kn.hlock != null && tBar >= 0 && i > tBar) fl = Math.max(fl, e + kn.hlock * a);
    if (C[i] <= fl) return done(i, C[i], 'Floor');
    if (kn.gb && peak >= pricePct(kn.gb.t)) { const line = Math.max(peak * (1 - kn.gb.g), peak - kn.gb.k * A[i]); if (C[i] < line) return done(i, C[i], 'GB'); }
    if (kn.calm && M.calm[i]) { let f = -Infinity; for (const [tg, ff] of rungs) if (peak >= tg) f = Math.max(f, ff); if (C[i] <= f) { pending = true; continue; } }
    if (tBar < 0) {
      if (H[i] >= tgtNeed) { tBar = i; if (kn.partial === 'p3') { bank = tgt / 3; w = 2 / 3; } }
      if (i - i0 === cap) return done(i, C[i], 'Cap');
      continue;
    }
    if (kn.partial === 'p3' && i - i0 >= 4 && C[i] < M.sma[i]) {
      const smaOn = kn.runner === 'sma' || (kn.runner === 'smaG' && !(kn.gb && peak >= pricePct(kn.gb.t)));
      if (smaOn) return done(i, C[i], 'SMA');
    }
    if (i - i0 === cap) return done(i, C[i], 'Cap');
  }
  return null;
}
export function myRun(stocks, kn, opt = {}) {
  const out = [];
  for (const st of stocks) {
    const p = st.p, n = p.C.length, slip = (slipFor(st.sym) / 100) * (opt.slipMul ?? 1), comm = opt.comm ?? 0.30, cand = opt.candOf ? opt.candOf(st) : null;
    if (opt.candOf && !cand) continue;
    let free = 260;
    for (let i = 260; i < n - 2; i++) {
      if (i < free) continue;
      const src = cand ? (cand.has(i) && R7.barOk(p, i) ? cand.get(i) : null) : T9.signalAt(p, st.ict, i);
      if (!src) continue;
      const x = myExit(st, i, kn, { slip, comm }, opt.atrSrc);
      if (!x) continue;
      free = x.j + 1;
      const e = p.O[i + 1], pnl = 100 * (x.value * (1 - slip) / (e * (1 + slip)) - 1) - comm, sp = 100 * x.stopDist / e;
      const r = { sym: st.sym, open: p.bars[i].date, close: p.bars[x.j].date, t: p.bars[i].time, pnl, R: pnl / sp, stopPct: sp, bars: x.j - i, src, reason: x.why, openIdx: i, closeIdx: x.j };
      if (st.valid(r)) out.push(r);
    }
  }
  return out;
}

// ---------------- independent metrics ----------------
const med = (a) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export function entryStreak(rows) {
  const a = [...rows].sort((x, y) => x.t - y.t || (x.sym < y.sym ? -1 : x.sym > y.sym ? 1 : 0)); let b = 0, c = 0;
  for (const r of a) { if (r.pnl <= 0) { c++; b = Math.max(b, c); } else c = 0; } return b;
}
export function sized(rows, from, seeds = 20) {
  if (!rows.length) return { cagr: 0, dd: 0, alpha: { cagr: 0, dd: 0 } };
  const c = [], d = []; for (let s = 1; s <= seeds; s++) { const m = eqSim(rows, { risk: 0.01, maxPos: 10, noLev: true, from, rand: rng(9000 + s) }); c.push(m.cagr); d.push(m.dd); }
  const al = eqSim(rows, { risk: 0.01, maxPos: 10, noLev: true, from });
  const mean = (x) => x.reduce((p, q) => p + q, 0) / x.length;
  return { cagr: mean(c), dd: mean(d), cmin: Math.min(...c), cmax: Math.max(...c), alpha: { cagr: al.cagr, dd: al.dd } };
}
export function myMetrics(rows, from, { sim = true } = {}) {
  const W = rows.filter((r) => r.pnl > 0).map((r) => r.pnl), Lo = rows.filter((r) => r.pnl <= 0).map((r) => r.pnl), n = rows.length;
  const win = W.reduce((a, b) => a + b, 0), loss = Lo.reduce((a, b) => a + b, 0);
  const k5 = Math.ceil(0.05 * W.length), topSet = new Set([...rows].filter((r) => r.pnl > 0).sort((a, b) => b.pnl - a.pnl).slice(0, k5));
  const Rs = rows.map((r) => r.R), mR = Rs.reduce((a, b) => a + b, 0) / (n || 1), sdR = Math.sqrt(Rs.reduce((a, b) => a + (b - mR) ** 2, 0) / Math.max(1, n - 1));
  return { n, wins: W.length, wr: n ? 100 * W.length / n : 0, medWin: med(W), medLoss: med(Lo), avgWin: W.length ? win / W.length : 0, avgLoss: Lo.length ? loss / Lo.length : 0,
    payoff: Lo.length && W.length ? (win / W.length) / (-loss / Lo.length) : 0, share02: n ? 100 * W.filter((x) => x <= 2).length / n : 0,
    win, loss, net: win + loss, netPT: n ? (win + loss) / n : 0, top5: rows.filter((r) => !topSet.has(r)).reduce((a, r) => a + r.pnl, 0),
    pf: loss ? win / -loss : 0, streakE: entryStreak(rows), meanR: mR, sdR, tR: n > 1 ? (mR / sdR) * Math.sqrt(n) : 0, sz: sim ? sized(rows, from) : null };
}
export const f = (x, d = 2) => (x >= 0 ? '+' : '') + x.toFixed(d);
