// Breakout model v2 (docs/superpowers/plans/2026-11-28-bo-v2-search.md). Long only, daily, one position per stock (plus an
// optional pyramid add). The defaults are BO F2b of breakout-oneshot.mjs: first close above the prior 120-day high, half banked at
// +2 ATR, the rest exits on a close below SMA20 (from the 4th bar), stop = close <= entry - 3 ATR, 120-bar cap.
//
//   runBo(bars, cfg, { indexBars, ictOpens }) -> rows { sym, open, close, t, pnl, bars, src, add }

const COMM = 0.30; // % round trip, the tradePct convention of standard-report.mjs
// The one-position model, frozen on 2026-11-29 (forward log from that date): one position per stock, BO | PB | TR,
// 1/3 at +3 ATR, the rest on SMA20, 3-ATR close stop, 120-bar cap. Here rather than in one-scan.mjs so the ThndrX
// bundle (no Node built-ins) can import it.
export const ONE_CFG = Object.freeze({ mode: 'BO|PB|TR', bank: 1 / 3, tAtr: 3 });

export const BO_DEFAULTS = {
  mode: 'BO', look: 120, volMult: 0, rearm: false, ictNear: 0, contin: false,
  trail: 'sma20', bank: 0.5, tAtr: 2, sAtr: 3, maxBars: 120, pyramid: false,
  regime: 'off', gemsRs: 0.10, squeeze: false, baseStop: false, rs: false, obv: false, trsi: false,
};

// ---- series ------------------------------------------------------------------------------------------------------------
const sma = (a, n) => { const o = new Float64Array(a.length).fill(NaN); let s = 0; for (let i = 0; i < a.length; i++) { s += a[i]; if (i >= n) s -= a[i - n]; if (i >= n - 1) o[i] = s / n; } return o; };
const highest = (a, n) => { const o = new Float64Array(a.length).fill(NaN); for (let i = n - 1; i < a.length; i++) { let h = -Infinity; for (let k = i - n + 1; k <= i; k++) h = Math.max(h, a[k]); o[i] = h; } return o; };
function rsi(c, n) {
  const o = new Float64Array(c.length).fill(NaN); let ag = 0, al = 0;
  for (let i = 1; i < c.length; i++) {
    const d = c[i] - c[i - 1], g = d > 0 ? d : 0, l = d < 0 ? -d : 0;
    if (i <= n) { ag += g / n; al += l / n; if (i === n) o[i] = al === 0 ? 100 : 100 - 100 / (1 + ag / al); }
    else { ag = (ag * (n - 1) + g) / n; al = (al * (n - 1) + l) / n; o[i] = al === 0 ? 100 : 100 - 100 / (1 + ag / al); }
  }
  return o;
}
function atr14(bars) {
  const tr = new Float64Array(bars.length);
  for (let i = 0; i < bars.length; i++) { const b = bars[i], pc = i ? bars[i - 1].close : b.close; tr[i] = Math.max(b.high - b.low, Math.abs(b.high - pc), Math.abs(b.low - pc)); }
  return sma(tr, 14);
}
// index close and SMA200 aligned to the stock's dates (last index close on or before the date)
function alignIndex(bars, ix) {
  const n = bars.length, c = new Float64Array(n).fill(NaN), s = new Float64Array(n).fill(NaN);
  if (!ix || !ix.length) return { c, s };
  const ixC = Float64Array.from(ix, (b) => b.close), ixS = sma(ixC, 200);
  let k = -1;
  for (let i = 0; i < n; i++) { while (k + 1 < ix.length && ix[k + 1].date <= bars[i].date) k++; if (k >= 0) { c[i] = ixC[k]; s[i] = ixS[k]; } }
  return { c, s };
}
export function prepBo(bars, indexBars) {
  const n = bars.length;
  const C = Float64Array.from(bars, (b) => b.close), H = Float64Array.from(bars, (b) => b.high), L = Float64Array.from(bars, (b) => b.low);
  const V = Float64Array.from(bars, (b) => (Number.isFinite(b.volume) ? b.volume : 0));
  const sma20 = sma(C, 20);
  // Bollinger width percentile over the last 120 bars
  const bw = new Float64Array(n).fill(NaN);
  for (let i = 19; i < n; i++) { let m = 0, q = 0; for (let k = i - 19; k <= i; k++) m += C[k]; m /= 20; for (let k = i - 19; k <= i; k++) q += (C[k] - m) ** 2; bw[i] = m > 0 ? 4 * Math.sqrt(q / 20) / m : NaN; }
  const bwRank = new Float64Array(n).fill(NaN);
  for (let i = 138; i < n; i++) { let below = 0, cnt = 0; for (let k = i - 119; k <= i; k++) if (Number.isFinite(bw[k])) { cnt++; if (bw[k] <= bw[i]) below++; } bwRank[i] = cnt ? below / cnt : NaN; }
  const obv = new Float64Array(n); for (let i = 1; i < n; i++) obv[i] = obv[i - 1] + (C[i] > C[i - 1] ? V[i] : C[i] < C[i - 1] ? -V[i] : 0);
  const ix = alignIndex(bars, indexBars?.EGX30);
  return { bars, C, H, L, V, sma20, sma50: sma(C, 50), sma200: sma(C, 200), atr: atr14(bars), vol20: sma(V, 20),
    hi: { 120: highest(H, 120), 250: highest(H, 250) }, hi20: highest(H, 20), bwRank, obv, obvHi: highest(obv, 120),
    r5: rsi(C, 5), r14: rsi(C, 14), r21: rsi(C, 21), ixC: ix.c, ixS: ix.s };
}

// ---- exit ------------------------------------------------------------------------------------------------------------------
function exitAt(p, i0, e, a, stp, cfg) {
  const N = cfg.maxBars, tgt = e + cfg.tAtr * a;
  const rest = (j0) => {
    if (j0 >= i0 + N) return { j: j0, price: p.C[j0], reason: 'Time' }; // target reached on the last allowed bar: the rest goes at that close
    let hc = -Infinity; for (let k = i0; k <= j0; k++) hc = Math.max(hc, p.C[k]);
    for (let i = j0 + 1; i < p.C.length && i <= i0 + N; i++) {
      const late = i > i0 + 3;
      const trailOut = cfg.trail === 'sma20' ? late && p.C[i] < p.sma20[i] : cfg.trail === 'sma50' ? late && p.C[i] < p.sma50[i] : late && p.C[i] < hc - 3 * p.atr[i];
      if (p.C[i] <= stp || trailOut || i === i0 + N) return { j: i, price: p.C[i], reason: p.C[i] <= stp ? 'Stop' : trailOut ? 'Trail' : 'Time' };
      hc = Math.max(hc, p.C[i]);
    }
    return null;
  };
  for (let i = i0 + 1; i < p.C.length && i <= i0 + N; i++) {
    if (p.C[i] <= stp) return { j: i, price: p.C[i], reason: 'Stop' };
    if (p.H[i] >= tgt) { const r = rest(i); return r ? { j: r.j, price: cfg.bank * tgt + (1 - cfg.bank) * r.price, restPrice: r.price, tBar: i, reason: 'Target, then ' + r.reason } : null; }
    if (i === i0 + N) return { j: i, price: p.C[i], reason: 'Time' };
  }
  return null;
}

// ---- signals -------------------------------------------------------------------------------------------------------------
function signal(p, i, cfg, ictSet) {
  const hi = p.hi[cfg.look];
  const above = p.C[i] > hi[i - 1];
  let src = null;
  const ict = ictSet instanceof Set ? { all: ictSet } : (ictSet || {});
  if (cfg.mode !== 'BO') {
    // one-trade modes (2026-11-28-one-trade-model-search.md): BO, ICT PB and ICT TR entry bars feed one position
    const boHit = (k) => k >= 2 && p.C[k] > hi[k - 1] && p.C[k - 1] <= hi[k - 2] && (cfg.volMult === 0 || p.V[k] > cfg.volMult * p.vol20[k - 1]);
    const pbHit = (k) => !!ict.PB?.has(k), trHit = (k) => !!ict.TR?.has(k);
    const first = (k, useTr) => (boHit(k) ? 'BO' : pbHit(k) ? 'PB' : useTr && trHit(k) ? 'TR' : null);
    if (cfg.mode === 'PB') src = pbHit(i) ? 'PB' : null;
    else if (cfg.mode === 'TR') src = trHit(i) ? 'TR' : null;
    else if (cfg.mode === 'BO|PB') src = first(i, false);
    else if (cfg.mode === 'BO|PB|TR') src = first(i, true);
    else if (cfg.mode === 'BO+conf') { if (boHit(i)) for (let k = i - 20; k <= i && !src; k++) if (pbHit(k) || trHit(k)) src = 'BO'; }
    else if (cfg.mode === 'conf2') {
      const today = first(i, true);
      if (today) { let b = 0, q = 0, r = 0; for (let k = i - 9; k <= i; k++) { b |= boHit(k); q |= pbHit(k); r |= trHit(k); } if (b + q + r >= 2) src = today; }
    } else throw new Error('bad mode ' + cfg.mode);
  } else if (above && (cfg.rearm || p.C[i - 1] <= hi[i - 2]) && (cfg.volMult === 0 || p.V[i] > cfg.volMult * p.vol20[i - 1])) src = 'BO';
  else if (cfg.ictNear > 0 && ict.all && ict.all.has(i) && p.C[i] >= (1 - cfg.ictNear) * hi[i - 1]) src = 'ICT';
  else if (cfg.contin && p.C[i] > p.sma50[i] && p.sma50[i] > p.sma200[i] && p.C[i] > p.H[i - 1] && p.C[i] > p.sma20[i]) {
    let touched = false; for (let k = i - 3; k < i; k++) if (p.L[k] <= p.sma20[k]) touched = true;
    let recentHigh = false; for (let k = i - 40; k < i && !recentHigh; k++) if (k > 0 && p.C[k] > hi[k - 1]) recentHigh = true;
    if (touched && recentHigh) src = 'CONT';
  }
  if (!src) return null;
  if (cfg.regime !== 'off' && p.ixC[i] < p.ixS[i]) {
    if (cfg.regime === 'block') return null;
    if (cfg.regime === 'gems') {
      const rs60 = i >= 60 && p.C[i - 60] > 0 && p.ixC[i - 60] > 0 ? (p.C[i] / p.C[i - 60]) - (p.ixC[i] / p.ixC[i - 60]) : NaN;
      if (!(p.C[i] > p.sma200[i] && rs60 >= cfg.gemsRs)) return null;
    }
  }
  if (cfg.squeeze) { let sq = false; for (let k = i - 9; k <= i; k++) if (p.bwRank[k] <= 0.30) sq = true; if (!sq) return null; }
  if (cfg.rs) { const rs60 = i >= 60 && p.C[i - 60] > 0 && p.ixC[i - 60] > 0 ? (p.C[i] / p.C[i - 60]) - (p.ixC[i] / p.ixC[i - 60]) : NaN; if (!(rs60 > 0)) return null; }
  if (cfg.obv && !(p.obv[i] >= p.obvHi[i])) return null;
  if (cfg.trsi && !(p.r5[i] > 50 && p.r14[i] > 50 && p.r21[i] > 50 && p.r5[i] > p.r14[i] && p.r14[i] > p.r21[i])) return null;
  return src;
}

// State of a position still open on the last bar (live mode): whether the target was reached, the current trail line.
function openState(p, i0, e, a, stp, cfg) {
  const n = p.C.length, tgt = e + cfg.tAtr * a;
  let tBar = -1;
  for (let i = i0 + 1; i < n; i++) if (p.H[i] >= tgt) { tBar = i; break; }
  return { target: tgt, targetHit: tBar >= 0, targetDate: tBar >= 0 ? p.bars[tBar].date : null, targetIdx: tBar >= 0 ? tBar : null, stop: stp, lastClose: p.C[n - 1],
    trailLine: cfg.trail === 'sma50' ? p.sma50[n - 1] : p.sma20[n - 1], barsHeld: n - 1 - i0, capBar: i0 + cfg.maxBars };
}

// Returns the closed trades. With { live: true } every bar is scanned (the backtest stops two bars early) and the position
// still open on the last bar, if any, is attached as rows.openPos; later signals on that stock are ignored, since one
// position is open.
export function runBo(sym, bars, cfgIn, { indexBars, ictOpens, prep, live = false } = {}) {
  const cfg = { ...BO_DEFAULTS, ...cfgIn };
  const p = prep || prepBo(bars, indexBars), n = p.C.length, rows = [];
  rows.openPos = null;
  let busyUntil = -1;
  for (let i = 260; i < (live ? n : n - 2); i++) {
    if (i <= busyUntil) continue;
    if (!(p.atr[i] / p.C[i] >= 0.005) || !(p.vol20[i - 1] > 0)) continue;
    const src = signal(p, i, cfg, ictOpens);
    if (!src) continue;
    const e = p.C[i], a = p.atr[i];
    let stp = e - cfg.sAtr * a;
    if (cfg.baseStop) { let lo = Infinity; for (let k = i - 9; k <= i; k++) lo = Math.min(lo, p.L[k]); stp = Math.min(Math.max(stp, lo - 0.25 * a), e - a); }
    const x = exitAt(p, i, e, a, stp, cfg);
    if (!x && live) {
      rows.openPos = { sym, open: bars[i].date, openIdx: i, entry: e, atr: a, src, ...openState(p, i, e, a, stp, cfg), capDate: null };
      break;
    }
    if (!x) continue;
    busyUntil = x.j;
    const row = { sym, open: bars[i].date, close: bars[x.j].date, t: bars[i].time, pnl: 100 * (x.price / e - 1) - COMM, bars: x.j - i, src, add: false, stopPct: 100 * (e - stp) / e,
      entry: e, stop: stp, target: e + cfg.tAtr * a, targetHit: x.tBar !== undefined, exit: x.price, reason: x.reason,
      openIdx: i, closeIdx: x.j, targetIdx: x.tBar ?? null };
    rows.push(row);
    if (cfg.pyramid && x.tBar !== undefined) {
      for (let k = x.tBar + 1; k < x.j; k++) {
        if (p.C[k] > p.hi20[k - 1] && cfg.pyramid === 'inside') { row.pnl += 100 * (x.restPrice / p.C[k] - 1) - COMM; row.hasAdd = true; break; }
        if (p.C[k] > p.hi20[k - 1]) { rows.push({ sym, open: bars[k].date, close: bars[x.j].date, t: bars[k].time, pnl: 100 * (x.restPrice / p.C[k] - 1) - COMM, bars: x.j - k, src: 'ADD', add: true }); break; }
      }
    }
  }
  return rows;
}
