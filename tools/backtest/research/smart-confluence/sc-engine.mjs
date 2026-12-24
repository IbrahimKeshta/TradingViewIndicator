// Smart Confluence v03.22 (AhmedElmasry700/smart-indicator @ 63e10ea, Smart_Confluence.pine) ported 1:1 to Node, EGX path only.
// Source of truth = the Pine. Every block cites the Pine line it ports. EGX symbols only (is_egx_sym = true), daily chart, default inputs:
// Max Add Lots 0 (quick lots off), Dip Lot on, Give-Back on, regime index EGX:EGX70EWI, VWAP 3-Month, commission 0.15 %/side.
//
//   runSc(sym, bars, { index, mintick, fromBar }) -> { trades, lots }
//     bars  : [{ date 'YYYY-MM-DD', open, high, low, close, volume }] ascending
//     index : bars of the regime index (EGX70EWI), merged by date like request.security (last index bar on or before the chart bar)
//     fromBar: first chart bar to compute (TradingView's calc_bars_count window): bar_index 0 = bars[fromBar]
//   trade row: { sym, type 'main'|'dip', entryIdx, exitIdx, open, close, entry, exitPx, reason, trig, size, held,
//                pnlFirst (gross % of the first buy), pnl (net: size x (first buy - 0.30 + Profit Ladder adds after fees)) }
//
// Pine semantics kept: na propagates through ta.*; comparisons with na are false; `!=` with na is false (v6), so neq() below.

const COMM = 0.15;                      // in_trade_commission_pct, per side
const nan = NaN;
const isna = (v) => v !== v;
const nz = (v, d = 0) => (v !== v ? d : v);
const neq = (a, b) => !isna(a) && !isna(b) && a !== b;
const mk = (n) => new Float64Array(n).fill(NaN);

// ---- ta.* (same conventions as ict-engine.mjs, verified there against TradingView) -------------------------------------
function sma(src, len) {
  const n = src.length, out = mk(n);
  let s = 0, bad = 0;
  for (let i = 0; i < n; i++) {
    const v = src[i]; if (isna(v)) bad++; else s += v;
    if (i >= len) { const w = src[i - len]; if (isna(w)) bad--; else s -= w; }
    if (i >= len - 1 && bad === 0) out[i] = s / len;
  }
  // re-sum exactly every bar would be slower; drift is negligible but recompute where it matters (stdev uses its own loop)
  return out;
}
function smaExact(src, len) {
  const n = src.length, out = mk(n);
  for (let i = len - 1; i < n; i++) { let s = 0, bad = false; for (let j = i - len + 1; j <= i; j++) { const v = src[j]; if (isna(v)) { bad = true; break; } s += v; } if (!bad) out[i] = s / len; }
  return out;
}
function rma(src, len) {
  const n = src.length, out = mk(n), seed = smaExact(src, len), a = 1 / len;
  for (let i = 0; i < n; i++) { const p = i > 0 ? out[i - 1] : nan; out[i] = isna(p) ? seed[i] : a * src[i] + (1 - a) * p; }
  return out;
}
function ema(src, len) {
  const n = src.length, out = mk(n), a = 2 / (len + 1);
  for (let i = 0; i < n; i++) { const p = i > 0 ? out[i - 1] : nan; out[i] = isna(p) ? src[i] : a * src[i] + (1 - a) * p; }
  return out;
}
function wma(src, len) {
  const n = src.length, out = mk(n), den = len * (len + 1) / 2;
  for (let i = len - 1; i < n; i++) { let s = 0, bad = false; for (let k = 0; k < len; k++) { const v = src[i - k]; if (isna(v)) { bad = true; break; } s += v * (len - k); } if (!bad) out[i] = s / den; }
  return out;
}
function hma(src, len) {
  const half = wma(src, Math.floor(len / 2)), full = wma(src, len), n = src.length, d = mk(n);
  for (let i = 0; i < n; i++) d[i] = 2 * half[i] - full[i];
  return wma(d, Math.floor(Math.sqrt(len)));
}
function stdev(src, len) {           // ta.stdev, biased (population), around the SMA
  const n = src.length, out = mk(n), m = smaExact(src, len);
  for (let i = len - 1; i < n; i++) { if (isna(m[i])) continue; let s = 0; for (let j = i - len + 1; j <= i; j++) { const d = src[j] - m[i]; s += d * d; } out[i] = Math.sqrt(s / len); }
  return out;
}
function highest(src, len) {
  const n = src.length, out = mk(n);
  for (let i = len - 1; i < n; i++) { let m = -Infinity, any = false; for (let j = i - len + 1; j <= i; j++) { const v = src[j]; if (!isna(v)) { any = true; if (v > m) m = v; } } if (any) out[i] = m; }
  return out;
}
function lowest(src, len) {
  const n = src.length, out = mk(n);
  for (let i = len - 1; i < n; i++) { let m = Infinity, any = false; for (let j = i - len + 1; j <= i; j++) { const v = src[j]; if (!isna(v)) { any = true; if (v < m) m = v; } } if (any) out[i] = m; }
  return out;
}
function sum(src, len) {             // math.sum: na until len bars, na if any value in the window is na
  return Float64Array.from(smaExact(src, len), (v) => v * len);
}
function atr(H, L, C, len) {
  const n = H.length, tr = mk(n);
  for (let i = 0; i < n; i++) tr[i] = i === 0 ? H[i] - L[i] : Math.max(H[i] - L[i], Math.abs(H[i] - C[i - 1]), Math.abs(L[i] - C[i - 1]));
  return rma(tr, len);
}
function pivots(src, L, isHigh) {    // ta.pivothigh/low(L, L): ties allowed on the left, strict on the right (verified on TradingView, ict-engine.mjs)
  const n = src.length, out = mk(n);
  for (let i = 2 * L; i < n; i++) {
    const c = i - L, v = src[c]; if (isna(v)) continue;
    let ok = true;
    for (let j = i - 2 * L; j <= i && ok; j++) {
      if (j === c) continue;
      const w = src[j]; if (isna(w)) { ok = false; break; }
      const strict = j > c;
      if (isHigh ? (strict ? w >= v : w > v) : (strict ? w <= v : w < v)) ok = false;
    }
    if (ok) out[i] = v;
  }
  return out;
}
function barssince(cond) {           // cond: array of booleans; na (NaN) until the condition was true once
  const n = cond.length, out = mk(n); let last = -1;
  for (let i = 0; i < n; i++) { if (cond[i]) last = i; if (last >= 0) out[i] = i - last; }
  return out;
}
function percentrank(src, len) {     // % of the previous `len` values <= the current value
  const n = src.length, out = mk(n);
  for (let i = len; i < n; i++) { const v = src[i]; if (isna(v)) continue; let c = 0; for (let k = 1; k <= len; k++) if (src[i - k] <= v) c++; out[i] = 100 * c / len; }
  return out;
}
function median(arr) { const a = arr.filter((v) => !isna(v)).sort((x, y) => x - y); if (!a.length) return nan; const m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; }
const shift = (a, k) => { const out = mk(a.length); for (let i = k; i < a.length; i++) out[i] = a[i - k]; return out; };

// Hybrid delta volume (calculate_delta_volume, default mode), Pine 311-334
function delta(h, l, o, c, v) {
  const r = h - l, sv = nz(v, 0);
  if (!(r > 0 && sv > 0)) return 0;
  const body = c - o, lw = Math.min(o, c) - l, uw = h - Math.max(o, c);
  return sv * Math.max(-1, Math.min(1, (body + 0.5 * (lw - uw)) / r));
}

// f_index_block_code() on the index's own bars, Pine 1207-1216
function indexSeries(ix) {
  const n = ix.length, C = Float64Array.from(ix, (b) => b.close);
  const move = mk(n), down = mk(n);
  for (let i = 1; i < n; i++) { move[i] = C[i] / C[i - 1] - 1; down[i] = move[i] <= -0.01 ? 1 : 0; }
  const downDays = sum(down, 20), calmer = Float64Array.from(percentrank(stdev(move, 20), 499), (v) => v * 4.99);
  const avg20 = smaExact(C, 20), high60 = highest(C, 60), ma200 = smaExact(C, 200), ma50 = smaExact(C, 50), c20 = shift(C, 20);
  const code = new Int8Array(n);
  for (let i = 0; i < n; i++) {
    const falling = downDays[i] >= 6 || calmer[i] >= 449.5;
    const trap = downDays[i] >= 5 && C[i] >= avg20[i] && C[i] <= high60[i] * 0.92;
    code[i] = i < 520 ? 0 : falling ? 2 : trap ? 1 : 0;
  }
  return { dates: ix.map((b) => b.date), C, ma200, ma50, c20, code };
}

export function runSc(sym, allBars, opts = {}) {
  const from = opts.fromBar || 0, bars = allBars.slice(from), n = bars.length, mintick = opts.mintick || 0.01;
  const O = Float64Array.from(bars, (b) => b.open), H = Float64Array.from(bars, (b) => b.high), L = Float64Array.from(bars, (b) => b.low);
  const C = Float64Array.from(bars, (b) => b.close), V = Float64Array.from(bars, (b) => b.volume);
  const ohlc4 = mk(n), hlc3 = mk(n), hl2 = mk(n);
  for (let i = 0; i < n; i++) { ohlc4[i] = (O[i] + H[i] + L[i] + C[i]) / 4; hlc3[i] = (H[i] + L[i] + C[i]) / 3; hl2[i] = (H[i] + L[i]) / 2; }

  // ---- index (request.security(EGX70EWI, "D", ...), gaps off: last index bar dated on or before the chart bar) -- Pine 1217
  const ixC = mk(n), ixMa = mk(n), ixC20 = mk(n), ixMa50 = mk(n), ixCode = mk(n);
  if (opts.index && opts.index.length) {
    const s = indexSeries(opts.index); let j = -1;
    for (let i = 0; i < n; i++) {
      while (j + 1 < s.dates.length && s.dates[j + 1] <= bars[i].date) j++;
      if (j >= 0) { ixC[i] = s.C[j]; ixMa[i] = s.ma200[j]; ixC20[i] = s.c20[j]; ixMa50[i] = s.ma50[j]; ixCode[i] = s.code[j]; }
    }
  }

  // ---- 10. oscillators, Pine 343-388 -------------------------------------------------------------------------------
  const uUp = highest(ohlc4, 12), uLo = lowest(ohlc4, 12), diff = mk(n);
  for (let i = 0; i < n; i++) {
    const r = uUp[i] - uLo[i], d = ohlc4[i] - nz(i > 0 ? ohlc4[i - 1] : nan, ohlc4[i]);
    const pu = nz(i > 0 ? uUp[i - 1] : nan, uUp[i]), pl = nz(i > 0 ? uLo[i - 1] : nan, uLo[i]);
    diff[i] = uUp[i] > pu ? r : uLo[i] < pl ? -r : d;
  }
  const absDiff = Float64Array.from(diff, Math.abs), uNum = rma(diff, 12), uDen = rma(absDiff, 12), ursi = mk(n);
  for (let i = 0; i < n; i++) ursi[i] = neq(uDen[i], 0) ? uNum[i] / uDen[i] * 50 + 50 : 50;
  const tsiD = mk(n); for (let i = 1; i < n; i++) tsiD[i] = hl2[i] - hl2[i - 1];
  const tNum = ema(ema(tsiD, 25), 13), tDen = ema(ema(Float64Array.from(tsiD, Math.abs), 25), 13), tsi = mk(n);
  for (let i = 0; i < n; i++) tsi[i] = neq(tDen[i], 0) ? 100 * tNum[i] / tDen[i] : 0;
  const tsiSig = ema(tsi, 7);
  const bopRaw = mk(n);
  for (let i = 0; i < n; i++) { const r = H[i] - L[i]; bopRaw[i] = r > 0 ? (C[i] - nz(i > 0 ? C[i - 1] : nan, O[i])) / r : 0; }
  const bop14 = Float64Array.from(smaExact(bopRaw, 14), (v) => nz(v, 0));

  // VWAP 3-Month (quarters), Pine 391-417
  const pvV = mk(n); for (let i = 0; i < n; i++) pvV[i] = hlc3[i] * V[i];
  const rollNum = smaExact(pvV, 65), rollDen = smaExact(V, 65), avwap = mk(n);
  { let pv = 0, vol = 0, nb = 0, prevQ = null;
    for (let i = 0; i < n; i++) {
      const q = bars[i].date.slice(0, 4) + 'Q' + Math.floor((+bars[i].date.slice(5, 7) - 1) / 3);
      const isNew = prevQ !== null && q !== prevQ; prevQ = q;
      if (isNew) { pv = hlc3[i] * nz(V[i]); vol = nz(V[i]); nb = 1; } else { pv += hlc3[i] * nz(V[i]); vol += nz(V[i]); nb += 1; }
      const anch = vol > 0 ? pv / vol : hlc3[i], roll = rollNum[i] / rollDen[i];
      avwap[i] = nb < 15 ? (nb / 15) * anch + (1 - nb / 15) * roll : anch;
    } }

  // ---- 14. volume / ATR / pivots, Pine 435-440 -------------------------------------------------------------------------
  const xEMA = ema(V, 50), xHH = highest(V, 40), xATR = atr(H, L, C, 14), swH = pivots(H, 8, true), swL = pivots(L, 8, false);
  const atr10 = atr(H, L, C, 10), atr50 = atr(H, L, C, 50), xATRsma20 = smaExact(xATR, 20);
  const volEma20 = ema(V, 20), lowLL40 = lowest(L, 40), highHH40 = highest(H, 40);
  const ema20 = ema(C, 20), trendEma = wma(ohlc4, 52), macro = rma(L, 200), rawHma = hma(C, 42);
  const zLowM = smaExact(L, 50), zLowS = stdev(L, 50), zHlcM = smaExact(hlc3, 50), zHlcS = stdev(hlc3, 50);
  const hh20 = highest(H, 20), ll20c = lowest(C, 20), adr14 = smaExact(Float64Array.from(H, (h, i) => h - L[i]), 14);
  const chgAbs = mk(n); for (let i = 0; i < n; i++) chgAbs[i] = i > 0 ? Math.abs(nz(hl2[i] - hl2[i - 1], 0)) : 0;
  const erSum = sum(chgAbs, 50);
  const upVol = mk(n), dnVol = mk(n);
  for (let i = 0; i < n; i++) { const pc = nz(i > 0 ? C[i - 1] : nan, C[i]); upVol[i] = C[i] > pc ? V[i] : 0; dnVol[i] = C[i] < pc ? V[i] : 0; }
  const up20 = sum(upVol, 20), dn20 = sum(dnVol, 20);
  const sma100 = smaExact(C, 100), sma20 = smaExact(C, 20), sma200 = smaExact(C, 200), pAvgV50 = shift(smaExact(V, 50), 1);
  const ownLow120 = shift(lowest(C, 120), 1), pch60 = shift(highest(C, 60), 1), pch5 = shift(highest(C, 5), 1);
  const gapRaw = mk(n);
  for (let i = 0; i < n; i++) { const pc = nz(i > 0 ? C[i - 1] : nan, O[i]); gapRaw[i] = Math.abs(O[i] - pc) / Math.max(1e-8, pc); }
  const maxGap = highest(gapRaw, 20);
  const accDay = mk(n);
  for (let i = 0; i < n; i++) { const mv = C[i] / nz(i > 0 ? C[i - 1] : nan, C[i]) - 1; accDay[i] = V[i] > nz(i > 0 ? V[i - 1] : nan) && Math.abs(mv) >= 0.003 ? Math.sign(mv) : 0; }
  const accSum = sum(accDay, 25);
  const eatr = mk(n); for (let i = 0; i < n; i++) eatr[i] = Math.max(C[i] * 0.01, Math.min(C[i] * 0.12, nz(xATR[i], C[i] * 0.02)));
  const atrPct = Float64Array.from(eatr, (e, i) => e / C[i] * 100);

  // ---- per-bar sequential state that does not depend on the trade, Pine 532-1287 ----------------------------------------
  const ST = {
    lastTrapBar: -100, lastTrapHigh: nan, lastHeavyBar: -100, lastBreakoutBar: -100,
    LSH: nan, LSL: nan, LSHbar: nan, LSLbar: nan, swType: '', bias: 0, lastBearDiv: -100, lastBullDiv: -100,
    tslActive: true, hmaSl: nan,
    renkoTop: C[0], renkoBot: C[0] / 1.09, renkoUp: true, renkoStreak: 0,
    kDir: 0, kExt: C[0], kShoulder: nan, kWaist: nan, kYang: false,
    ownPeak: C[0], ownDeep: 0, ownArr: [],
  };
  const P = {             // per-bar outputs
    bias: new Int8Array(n), LSH: mk(n), LSL: mk(n), f382: mk(n), f500: mk(n), f618: mk(n), f786: mk(n), bearDiv: new Uint8Array(n),
    tslActive: new Uint8Array(n), kYang: new Uint8Array(n), renkoStrong: new Uint8Array(n), ownShare: mk(n), trapBar: new Int32Array(n),
    trapHigh: mk(n), breakoutBar: new Int32Array(n), structBreak: new Uint8Array(n),
  };
  let bullBarPrevFalseSeen = false, bearBarPrevFalseSeen = false;
  for (let i = 0; i < n; i++) {
    const o = O[i], h = H[i], l = L[i], c = C[i], v = V[i], flat = h === l;
    // climax, Pine 538-567
    const peak = !isna(i > 0 ? xHH[i - 1] : nan) && v > xHH[i - 1];
    const climax = h !== l && o !== c && (h - l) >= xATR[i] * 0.8 && (peak || v >= xEMA[i] * 1.8);
    if (climax) {
      const d = delta(h, l, o, c, v), rng = Math.max(mintick, h - l), uw = h - Math.max(o, c), lw = Math.min(o, c) - l, pos = (c - l) / rng;
      const top = uw >= 0.38 * rng || (c < o && uw >= 0.25 * rng && d < 0) || (pos <= 0.35 && h > nz(i > 0 ? H[i - 1] : nan, h));
      const bot = lw >= 0.38 * rng || (c >= o && lw >= 0.25 * rng && d > 0) || (pos >= 0.65 && l < nz(i > 0 ? L[i - 1] : nan, l));
      const kind = top ? 2 : bot ? 3 : (c >= o && d >= 0) ? 1 : 4;
      if (kind === 2) { ST.lastTrapBar = i; ST.lastTrapHigh = h; } else if (kind === 4) ST.lastHeavyBar = i; else if (kind === 1) ST.lastBreakoutBar = i;
    }
    P.trapBar[i] = ST.lastTrapBar; P.trapHigh[i] = ST.lastTrapHigh; P.breakoutBar[i] = ST.lastBreakoutBar;
    // swings, Pine 676-724
    const adr = nz(adr14[i], h - l);
    const newSH = !isna(swH[i]) && (i === 0 || isna(swH[i - 1]) || swH[i] !== swH[i - 1]);
    const newSL = !isna(swL[i]) && (i === 0 || isna(swL[i - 1]) || swL[i] !== swL[i - 1]);
    const prevLSH = i > 0 ? P.LSH[i - 1] : nan;
    if (newSH) {
      const pv = swH[i], ch = ST.LSH, cl = ST.LSL, leg = !isna(ch) && !isna(cl) ? Math.abs(ch - cl) : 0;
      if (ST.swType === '' || (ST.swType === 'H' && pv > ch) || (ST.swType === 'L' && ((pv - cl) >= 0.5 * leg || (pv - cl) >= adr))) { ST.LSH = pv; ST.LSHbar = i - 8; ST.swType = 'H'; }
    }
    if (newSL) {
      const pv = swL[i], ch = ST.LSH, cl = ST.LSL, leg = !isna(ch) && !isna(cl) ? Math.abs(ch - cl) : 0;
      if (ST.swType === '' || (ST.swType === 'L' && pv < cl) || (ST.swType === 'H' && ((ch - pv) >= 0.5 * leg || (ch - pv) >= adr))) { ST.LSL = pv; ST.LSLbar = i - 8; ST.swType = 'L'; }
    }
    P.LSH[i] = ST.LSH; P.LSL[i] = ST.LSL;
    const c1 = i > 0 ? C[i - 1] : nan, c2 = i > 1 ? C[i - 2] : nan;
    const bullBreak = !isna(prevLSH) && !isna(c1) && c > prevLSH && c1 <= prevLSH;
    const bull2 = !isna(prevLSH) && !isna(c2) && c > prevLSH && c1 > prevLSH && c2 <= prevLSH;
    P.structBreak[i] = bullBreak || bull2 ? 1 : 0;
    if (isna(ST.LSH) || isna(ST.LSL)) ST.bias = 0;
    else if (c > ST.LSH && nz(c1, c) > ST.LSH) ST.bias = 1;
    else if (c < ST.LSL && nz(c1, c) < ST.LSL) ST.bias = -1;
    P.bias[i] = ST.bias;
    if (!isna(ST.LSH) && !isna(ST.LSL) && !isna(ST.LSLbar) && !isna(ST.LSHbar)) {
      const bull = ST.LSLbar < ST.LSHbar, s0 = bull ? ST.LSL : ST.LSH, e0 = bull ? ST.LSH : ST.LSL, dd = (e0 - s0) * (bull ? -1 : 1);
      P.f382[i] = e0 + dd * 0.382; P.f500[i] = e0 + dd * 0.5; P.f618[i] = e0 + dd * 0.618; P.f786[i] = e0 + dd * 0.786;
    }
    // divergence (bear side feeds the score penalty), Pine 787-817
    const br4 = Math.max(1e-4, h - l), uw4 = h - Math.max(o, c), lw4 = Math.min(o, c) - l;
    const isHH = h >= (i > 0 ? highHH40[i - 1] : nan), isLL = l <= (i > 0 ? lowLL40[i - 1] : nan);
    const u1 = i > 0 ? ursi[i - 1] : nan;
    const bearRej = c < o || uw4 >= 0.35 * br4 || (ursi[i] < u1 && ursi[i] >= 65);
    const bullRev = c > o || lw4 >= 0.35 * br4 || (ursi[i] > u1 && ursi[i] <= 35);
    const bullDiv = isLL && bullRev && v < volEma20[i] * 0.8 && (i - ST.lastBullDiv) >= 5;
    const bearDiv = isHH && bearRej && v < volEma20[i] * 0.8 && (i - ST.lastBearDiv) >= 5;
    if (bullDiv) ST.lastBullDiv = i; if (bearDiv) ST.lastBearDiv = i;
    P.bearDiv[i] = bearDiv ? 1 : 0;
    // HMA trend state, Pine 898-963 (only tsl_trade_active is read on EGX)
    const e = eatr[i], raw = rawHma[i], rising = raw > nz(i > 0 ? rawHma[i - 1] : nan, raw), falling = raw < nz(i > 0 ? rawHma[i - 1] : nan, raw);
    const bullBar = !isna(raw) && c > raw + 0.3 * e, bearBar = !isna(raw) && c < raw - 1.3 * e;
    if (!bullBar) bullBarPrevFalseSeen = true; if (!bearBar) bearBarPrevFalseSeen = true;
    const bullConf = bullBarPrevFalseSeen && bullBar && rising, bearConf = bearBarPrevFalseSeen && bearBar && falling;
    const prevActive = i > 0 ? P.tslActive[i - 1] === 1 : true;
    const toBull = !prevActive && bullConf, toBear = prevActive && bearConf;
    if (flat && !isna(ST.hmaSl)) { ST.tslActive = prevActive; }
    else if (!isna(raw)) {
      if (toBull) ST.tslActive = true; else if (toBear) ST.tslActive = false;
      if (ST.tslActive) {
        let cand = Math.max(raw - 1.5 * e, hh20[i] - 2.4 * e); cand = Math.min(cand, c - e); cand = Math.min(cand, c * 0.99);
        ST.hmaSl = (toBull || isna(ST.hmaSl) || !prevActive) ? cand : Math.max(nz(ST.hmaSl, cand), cand);
      } else {
        let cand = Math.min(raw + 1.5 * e, ll20c[i] + 2.0 * e); cand = Math.max(cand, c + e); cand = Math.max(cand, c * 1.01);
        ST.hmaSl = (toBear || isna(ST.hmaSl) || prevActive) ? cand : Math.min(nz(ST.hmaSl, cand), cand);
      }
    }
    P.tslActive[i] = ST.tslActive ? 1 : 0;
    // Renko 9% / Kagi 7.5%, Pine 1233-1287
    while (ST.renkoUp && c >= ST.renkoTop * 1.09) { ST.renkoBot = ST.renkoTop; ST.renkoTop *= 1.09; ST.renkoStreak++; }
    while (!ST.renkoUp && c <= ST.renkoBot * 0.91) { ST.renkoTop = ST.renkoBot; ST.renkoBot *= 0.91; ST.renkoStreak++; }
    if (ST.renkoUp && c <= ST.renkoBot * 0.91) { ST.renkoUp = false; ST.renkoStreak = 1; ST.renkoTop = ST.renkoBot; ST.renkoBot *= 0.91; }
    else if (!ST.renkoUp && c >= ST.renkoTop * 1.09) { ST.renkoUp = true; ST.renkoStreak = 1; ST.renkoBot = ST.renkoTop; ST.renkoTop *= 1.09; }
    P.renkoStrong[i] = ST.renkoUp && ST.renkoStreak >= 2 ? 1 : 0;
    if (ST.kDir === 0) { if (c >= ST.kExt * 1.075) { ST.kDir = 1; ST.kExt = c; } else if (c <= ST.kExt * 0.925) { ST.kDir = -1; ST.kExt = c; } }
    else if (ST.kDir === 1) { if (c > ST.kExt) ST.kExt = c; else if (c <= ST.kExt * 0.925) { ST.kShoulder = ST.kExt; ST.kDir = -1; ST.kExt = c; } }
    else { if (c < ST.kExt) ST.kExt = c; else if (c >= ST.kExt * 1.075) { ST.kWaist = ST.kExt; ST.kDir = 1; ST.kExt = c; } }
    if (ST.kDir === 1 && c > ST.kShoulder) ST.kYang = true; else if (ST.kDir === -1 && c < ST.kWaist) ST.kYang = false;
    P.kYang[i] = ST.kYang ? 1 : 0;
    // own usual pullback, Pine 1315-1334
    if (i >= 120 && c < ST.ownPeak * 0.6) { ST.ownPeak = c; ST.ownDeep = 0; }
    if (c >= ST.ownPeak) {
      if (ST.ownDeep >= 5 && i >= 120 && c >= ownLow120[i] * 1.2) { ST.ownArr.push(ST.ownDeep); ST.ownArr.sort((a, b) => a - b); }
      ST.ownPeak = c; ST.ownDeep = 0;
    } else ST.ownDeep = Math.max(ST.ownDeep, (1 - c / ST.ownPeak) * 100);
    if (ST.ownArr.length >= 8) { const u = ST.ownArr[Math.floor(ST.ownArr.length * 85 / 100)]; P.ownShare[i] = 1 - Math.max(8, Math.min(33, u)) / 100; }
  }
  const atrMedBase = mk(n);
  for (let i = 59; i < n; i++) atrMedBase[i] = median(Array.from(atrPct.subarray(Math.max(0, i - Math.min(i + 1, 250) + 1), i + 1)));

  // ---- score and triggers (EGX, dir = 1), Pine 989-1463 ---------------------------------------------------------------
  const bullAbs = new Uint8Array(n), absCond = new Uint8Array(n), lai = mk(n), dVol = mk(n);
  for (let i = 0; i < n; i++) {
    const o = O[i], h = H[i], l = L[i], c = C[i], v = V[i], br = Math.max(mintick, h - l), lw = Math.min(o, c) - l, uw = h - Math.max(o, c);
    let sup = -1e18, res = 1e18;
    for (const lv of [P.f500[i], P.f618[i], P.LSH[i], P.LSL[i]]) if (!isna(lv) && lv > 0) { if (lv > c && lv < res) res = lv; else if (lv < c && lv > sup) sup = lv; }
    const support = sup > -1e17 ? sup : nan;
    const absVol = v > xEMA[i] * 1.5 || v > (i > 0 ? xHH[i - 1] : nan);
    const absSpread = (h - l) < xATR[i] || lw >= 0.4 * br || uw >= 0.4 * br;
    const ba = absVol && absSpread && (lw >= 0.4 * br || (!isna(support) && Math.abs(l - support) <= 0.35 * xATR[i]));
    bullAbs[i] = ba ? 1 : 0;
    const d = delta(h, l, o, c, v); dVol[i] = d;
    const nlw = br > 0 ? Math.max(0, lw - uw) / br : 0, bbr = c > o && br > 0 ? Math.max(0, (c - o) - uw) / br : 0;
    const spc = br > 0 ? Math.max(0, 1 - Math.abs(c - o) / br) : 0, spq = (d > 0 || ba) ? spc : 0;
    const ve = xEMA[i] > 0 ? Math.min(2.5, v / xEMA[i]) / 2.5 : 0.4, ev = (d < 0 && !ba) ? ve * 0.5 : ve;
    const aq = Math.max(nlw, Math.max(bbr, 0.4 * spq));
    lai[i] = Math.max(0, Math.min(100, aq * 50 + ev * 40 + (ba ? 10 : 0)));
    absCond[i] = ba || lai[i] >= 60 ? 1 : 0;
  }
  const bsAbsorb = barssince(absCond), laiPeak = mk(n), laiHi = highest(lai, 7), laiSma = smaExact(lai, 7);
  for (let i = 0; i < n; i++) laiPeak[i] = 0.85 * laiHi[i] + 0.15 * laiSma[i];
  const bosAge = barssince(P.structBreak);

  const S = new Array(n);
  for (let i = 0; i < n; i++) {
    const o = O[i], h = H[i], l = L[i], c = C[i], v = V[i], br = Math.max(mintick, h - l), lw = Math.min(o, c) - l, uw = h - Math.max(o, c);
    const buf = 0.25 * xATR[i], e20 = ema20[i], tr = trendEma[i], d = dVol[i], flat = h === l;
    const zl = !isna(zLowS[i]) && zLowS[i] > 0 && !isna(zLowM[i]) ? (l - zLowM[i]) / zLowS[i] : 0;
    const zh = !isna(zHlcS[i]) && zHlcS[i] > 0 && !isna(zHlcM[i]) ? (hlc3[i] - zHlcM[i]) / zHlcS[i] : 0;
    const z = (zl + zh) / 2, entryZ = z - 0.25;
    const net = Math.abs(hl2[i] - nz(i >= 50 ? hl2[i - 50] : nan, hl2[i])), er = erSum[i] > 0 ? Math.min(1, net / erSum[i]) : 0;
    const goldenTrend = tr >= macro[i] && c >= tr + buf;
    const markup = (c >= e20 - buf && e20 >= tr - buf) || goldenTrend;
    // fvg, Pine 1074-1086
    let fvg = false;
    for (let j = 0; j <= 15 && !fvg; j++) {
      if (i - j - 2 < 0) break;
      const fl = H[i - j - 2];
      if (L[i - j] > fl) { let ok = true; for (let k = 0; k <= j; k++) if (C[i - k] < fl) { ok = false; break; } if (ok) fvg = true; }
    }
    // calcConfluence(1), EGX, Pine 1088-1152
    const trendConf = c >= e20 - buf && e20 >= tr - buf && c >= tr + buf, macroOk = !isna(macro[i]) && c >= macro[i];
    const ptsTrend = trendConf && macroOk ? 20 : 0;
    const bos = nz(bosAge[i], 999), bias = P.bias[i];
    const ptsSmc = (fvg && bias === 1) ? 15 : ((bos <= 15 || fvg) ? 10 : (bias === 1 ? 4 : 0));
    const vd = !isna(avwap[i]) && xATR[i] > 0 ? (c - avwap[i]) / xATR[i] : 0.5;
    const ptsVwap = (vd >= 0 && vd <= 2.2) ? 11.25 : ((vd > 2.2 && vd <= 3.5) || (vd >= -0.5 && vd < 0)) ? 5.25 : 0;
    const isAbsorb = bsAbsorb[i] < 7, deltaOk = d > 0;
    const ud = dn20[i] > 0 ? up20[i] / dn20[i] : (up20[i] > 0 ? 2 : 1);
    const ptsVol = ud >= 1.25 ? 25 : ud >= 1.05 ? 15 : ((deltaOk || isAbsorb) ? 6.25 : 0);
    const bopRising = bop14[i] > nz(i > 0 ? bop14[i - 1] : nan, bop14[i]);
    const ptsMom = bop14[i] > 0 ? (bopRising ? 15 : 8) : 0;
    const atrRatio = !isna(atr10[i]) && !isna(atr50[i]) && atr50[i] > 0 ? atr10[i] / atr50[i] : 1;
    const ptsReg = (z >= 0 && z <= 2 ? 8 : (z >= -1 && z < 0) ? 4 : 0) + (atrRatio <= 0.95 ? 7 : 0);
    let pen = 0;
    if ((i - P.trapBar[i]) <= 25 && (isna(P.trapHigh[i]) || c <= P.trapHigh[i])) pen -= 50;
    const tsiAlign = tsi[i] >= tsiSig[i];
    if (P.bearDiv[i] || (tsi[i] > 35 && !tsiAlign)) pen -= 15;
    const bull = Math.max(0, Math.min(100, ptsVol + ptsTrend + ptsMom + ptsSmc + ptsReg + ptsVwap + pen));
    // gates and triggers, Pine 1390-1463
    const regimeOk = (isna(ixMa[i]) || (ixC[i] > ixMa[i] * 1.08 && ixC[i] < ixMa[i] * 1.30)) && (isna(ixC20[i]) || ixC[i] > ixC20[i] * 0.98);
    const curAtrPct = eatr[i] / Math.max(1e-8, c), gapRisk = maxGap[i] >= 0.05 || curAtrPct >= 0.035;
    const selected = (regimeOk && !gapRisk && bull >= 48) ||
      23.6 * curAtrPct + 0.092 * Math.min(8, v / xEMA[i]) + 1.1 * nz(ixC[i] / ixMa50[i] - 1) - (regimeOk ? 0 : 0.199) - (gapRisk ? 0.261 : 0) >= 1.302;
    const volHigh = v > xEMA[i] * 1.5;
    const trap = uw >= 0.45 * br && volHigh;
    const pinbar = lw >= 0.66 * br && Math.abs(c - o) <= 0.33 * br && (c >= o || c > (h + l) / 2);
    const c1 = i > 0 ? C[i - 1] : nan;
    const bodyBull = (c > o && c >= nz(c1, c)) || pinbar || bullAbs[i] === 1;
    const lsl = P.LSL[i];
    const bottom = !flat && !trap && (bullAbs[i] === 1 || (!isna(lsl) && l <= lsl && c > lsl)) && bodyBull && c >= nz(c1, c) && v >= xEMA[i] * 1.15 && (entryZ <= 0 || ursi[i] <= 48) && d > 0;
    const climaxBuy = (i - P.breakoutBar[i]) <= 2 && d > 0 && entryZ <= 1.8 && !trap;
    const hmaRising = rawHma[i] > nz(i > 0 ? rawHma[i - 1] : nan, rawHma[i]);
    const golden = goldenTrend && (hmaRising || c >= e20) && d > 0 && c > o && (c > nz(i > 0 ? H[i - 1] : nan, c) || l <= e20 * 1.025) && entryZ <= 1.55 && ursi[i] < 78 && !trap;
    const newHigh = !flat && !isna(pch60[i]) && c > pch60[i] && c > o && v >= 1.5 * xEMA[i] && entryZ <= 2.5 && !trap;
    const accum = !flat && !trap && accSum[i] >= 3 && nz(i > 0 ? accSum[i - 1] : nan) < 3 && !(ixC[i] > nz(ixC20[i], 1e9) * 1.15);
    const rescue = regimeOk && bull >= 70 && (climaxBuy || golden || (newHigh && !bottom));
    const knife = c < e20 && e20 < nz(i > 0 ? ema20[i - 1] : nan, e20) && !bottom;
    const master = (!trap && !knife && (climaxBuy || golden || bottom) && ursi[i] < (climaxBuy || golden ? 84 : (markup ? 82 : 78))) || newHigh || accum;
    const turningUp = tsi[i] > nz(i > 0 ? tsi[i - 1] : nan, tsi[i]);
    const secOk = markup ? (tsiAlign || turningUp) : (tsiAlign && tsi[i] < 25 && turningUp);
    const laiOk = markup ? (laiPeak[i] >= 40 || bullAbs[i] === 1 || pinbar || bull >= 60) : laiPeak[i] >= 70;
    const f382 = P.f382[i], f786 = P.f786[i];
    const fibOk = !isna(f382) && !isna(f786) ? (c >= Math.min(f382, f786) && c <= Math.max(f382, f786)) : true;
    const scoreOk = bull >= (markup ? 50 : 55);
    const stdGate = (er >= (markup ? 0.14 : 0.18) || turningUp) && secOk && entryZ <= (markup ? 1.4 : 1.2) && (laiOk || golden) && c >= avwap[i] && fibOk;
    const chop = (xATRsma20[i] > 0 && xATR[i] / xATRsma20[i] < 0.75) && er < 0.2;
    const strong = golden || bottom || climaxBuy || newHigh;
    const preGate = (selected || rescue) && tsiAlign && P.tslActive[i] === 1 && ((bull >= 40 && strong) || accum || (scoreOk && stdGate));
    // chasing signs / half size, Pine 1356-1360
    const c60 = i >= 60 ? C[i - 60] : nan, ix60 = i >= 60 ? ixC[i - 60] : nan;
    const chase = ((c / c60 - ixC[i] / ix60) * 100 > 15 ? 1 : 0) + (c > sma20[i] * 1.14 ? 1 : 0) + (c > sma200[i] * 1.3 ? 1 : 0) + (pAvgV50[i] > 0 && v > pAvgV50[i] * 5 ? 1 : 0);
    // Eid pause, Pine 1363-1366
    const dayIdx = Math.floor(Date.parse(bars[i].date + 'T00:00:00Z') / 86400000) + 492148;
    const hy = Math.floor((30 * dayIdx + 10646) / 10631), hd = dayIdx - ((hy - 1) * 354 + Math.floor((3 + 11 * hy) / 30));
    const marketPause = ixCode[i] === 2 || (ixCode[i] === 1 && i >= 250);
    const trig = climaxBuy ? 'climax_bo' : golden ? 'golden' : bottom ? 'bottom' : newHigh ? 'newhigh' : accum ? 'accum' : '';
    S[i] = { regular: master && !chop && !flat && preGate, trig, size: i >= 200 && chase >= 2 ? 0.5 : 1, eid: hd >= 266 && hd <= 279, marketPause };
  }

  // ---- trade state machine, Pine 1469-1622, and the dip lot, Pine 1631-1722 ------------------------------------------
  const calm = (i) => !(ixC[i] > nz(ixC20[i], 1e9) * 1.05);
  const bear = (i) => !(ixC[i] > ixMa[i]);
  const gbLevel = (i, hi, basis) => {     // f_egx_giveback_level, Pine 1297-1307
    const share = bear(i) && hi >= basis * 1.6 ? 0.765 : 0.67, gbAtr = ixC[i] > ixMa[i] ? 25 : 12;
    const lvl = Math.max(hi * share, hi - gbAtr * eatr[i]), base = atrMedBase[i];
    let wf = isna(base) ? 1 : Math.max(0.6, Math.min(1, Math.pow(4.6 / base, 1.5)));
    if (hi >= basis * 9 && !isna(base)) wf = Math.min(wf, Math.max(0.6, Math.min(1, 4 / base)));
    return hi - (hi - lvl) * wf;
  };
  const gbTrail = (tr, i, hi, basis) => {  // f_egx_giveback_trail, Pine 1335-1348
    if (H[i] !== L[i] && hi >= basis * 1.2) {
      if (isna(tr.high) || hi > tr.high) { tr.high = hi; tr.highBar = i; }
      if (!P.renkoStrong[i]) tr.level = Math.max(nz(tr.level), gbLevel(i, hi, basis));
      if (i - tr.highBar >= 160) tr.level = Math.max(nz(tr.level), hi * 0.75);
      if (hi < basis * 1.4 && C[i] < sma100[i]) tr.level = Math.max(nz(tr.level), hi * 0.8);
      if (bear(i) && hi >= basis * 1.5 && !isna(P.ownShare[i])) tr.level = Math.max(nz(tr.level), hi * P.ownShare[i]);
    }
    return tr.level;
  };
  // Pine fills an armed lock at floor x 0.997 (Pine 1576); opts.lockFill = 'gap' (information only) fills at the open when the bar opens under that price
  const lockFill = (i, lpx) => (opts.lockFill === 'gap' ? Math.min(O[i], lpx * 0.997) : lpx * 0.997);
  const lockPct = (i, gain) => calm(i) ? (gain >= 9 ? 3.25 : gain >= 8 ? 2 : gain >= 5 ? 1.5 : gain >= 2.75 ? -4.5 : nan) : nan;
  const rungGain = (k) => (k === 0 ? 1.45 : k === 1 ? 1.9 : 2.6), rungSize = (k) => (k === 0 ? 1.1 : k === 1 ? 1.5 : 2.8);
  const newLadder = () => ({ n: 0, px: nan, size: 0, units: 0, closed: 0 });
  const addsPnl = (lad, px) => (px * lad.units - lad.size) * 100 - 2 * COMM * lad.size;

  const trades = [];
  let state = 0, T = null, lossCount = 0, lastExitDay = nan, lastExitBar = nan, cooldown = 0, depth = 0;
  let bbHigh = nan, bbExitBar = nan, bbWindow = 30, exitWasLock = false, exitWasStop = false;
  let dipBest = nan, dipArmed = false, dipTried = false, slotUsed = false, lot = null;
  const dayOf = (i) => Date.parse(bars[i].date + 'T00:00:00Z') / 86400000;
  // control only: opts.rand = { p, seed } replaces every buy signal with a coin flip on flat bars (no gates, no buy-backs); exits unchanged
  let seed = opts.rand ? (opts.rand.seed * 2654435761 + sym.split('').reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7)) >>> 0 : 0;
  const rng = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  for (let i = 0; i < n; i++) {
    const c = C[i], h = H[i], l = L[i], flat = h === l, s = S[i];
    let exited = false;
    if (state === 0) {
      const lossPause = lossCount >= 3 && dayOf(i) - lastExitDay <= 120;
      const blocked = s.eid || s.marketPause || lossPause;
      const sinceExit = i - nz(lastExitBar, -100);
      const cool = (sinceExit <= 4 && (isna(P.LSH[i]) || c <= P.LSH[i])) || sinceExit <= cooldown;
      const regular = opts.rand ? (!flat && rng() < opts.rand.p) : (s.regular && !cool && !blocked);
      const buyback = !opts.rand && !blocked && !flat && !isna(bbHigh) && i - bbExitBar <= bbWindow && c > C[i - 1] && c > bbHigh * 1.06 && P.tslActive[i] === 1;
      if (regular || buyback) {
        depth = regular ? 0 : depth + 1;
        state = 1;
        T = { entryIdx: i, entry: c, sl: c * 0.89, size: s.size, high: h, gb: { high: nan, highBar: nan, level: nan }, lad: newLadder(), trig: regular ? s.trig : 'buyback', depth };
      }
    } else if (state === 1 || state === 2) {
      state = 2;
      const basis = T.entry, prevHigh = T.high;
      T.high = Math.max(nz(T.high, h), h);
      const hold = i - T.entryIdx;
      const stop = !flat && c < T.sl && i > T.entryIdx;
      const gbPx = gbTrail(T.gb, i, T.high, basis);
      const give = !flat && hold > 0 && basis > 0 && T.high >= basis * 1.2 && c < gbPx;
      const ladFloor = !flat && basis > 0 && T.lad.n >= 1 && c < basis * 1.165;
      const lp = lockPct(i, (nz(prevHigh) / basis - 1) * 100), lpx = basis * (1 + lp / 100);
      const armed = C[i - 1] <= lpx + basis * 0.04;
      const lock = !flat && !isna(lp) && (armed ? l <= lpx : c < lpx);
      if (opts.debug) opts.debug({ i, date: bars[i].date, c, high: T.high, gbPx, give, stop, ladFloor, lock, lp, rungs: T.lad.n, renko: P.renkoStrong[i], bear: bear(i), share: P.ownShare[i], base: atrMedBase[i], sma100: sma100[i] });
      if (stop || give || ladFloor || lock) {
        const px = lock && armed ? lockFill(i, lpx) : c;
        const first = (px / basis - 1) * 100;
        const adds = T.lad.closed + addsPnl(T.lad, px);
        lossCount = first - 2 * COMM + adds <= 0 ? lossCount + 1 : 0;
        lastExitDay = dayOf(i);
        exitWasLock = lock; exitWasStop = stop && !lock;
        const reason = lock ? 'lock' : stop ? 'stop' : give ? 'giveback' : 'lad_floor';
        trades.push({ sym, type: 'main', entryIdx: T.entryIdx + from, exitIdx: i + from, open: bars[T.entryIdx].date, close: bars[i].date, entry: basis, exitPx: px,
          reason, trig: T.trig, size: T.size, held: hold, rungs: T.lad.n, pnlFirst: first, pnl: T.size * (first - 2 * COMM + adds), high: T.high });
        state = 5; exited = true;
      } else {
        if (c < T.lad.px * 0.8) { T.lad.closed += addsPnl(T.lad, c); T.lad.px = nan; T.lad.size = 0; T.lad.units = 0; }
        else if (T.lad.n < 3 && c >= basis * rungGain(T.lad.n)) { T.lad.size += rungSize(T.lad.n); T.lad.units += rungSize(T.lad.n) / c; T.lad.n++; T.lad.px = c; }
      }
    } else if (state === 5) {
      lastExitBar = i;
      cooldown = exitWasLock ? Math.min(30, Math.round(eatr[i] / c * 100)) : 0;
      bbHigh = (exitWasLock || exitWasStop) && depth < 3 ? T.high : nan;
      bbWindow = exitWasStop ? 70 : 30;
      bbExitBar = i - 1;
      exitWasLock = exitWasStop = false; state = 0;
    }
    // dip lot arming, Pine 1637-1648 (state after this bar's engine step)
    let dipTurn = false;
    if (state === 2) {
      dipBest = Math.max(nz(dipBest, T.entry), c);
      if (dipArmed) { const turn = !dipTried && c > pch5[i] && calm(i) && !flat; dipTried = dipTried || turn; dipTurn = turn && i > 0 && P.kYang[i - 1] === 1; }
      else dipArmed = dipBest >= T.entry * 1.2 && c <= dipBest * 0.9;
    } else { dipBest = nan; dipArmed = false; dipTried = false; }
    if (state === 0) slotUsed = false;
    // dip lot slot, Pine 1666-1718
    if (lot) {
      const prevHigh = lot.high, hiSeen = Math.max(prevHigh, h);
      const lp = lockPct(i, (prevHigh / lot.entry - 1) * 100), lpx = lot.entry * (1 + lp / 100), armed = C[i - 1] <= lpx + lot.entry * 0.04;
      const stopX = c < lot.sl, gbPx = gbTrail(lot.gb, i, hiSeen, lot.entry), give = c < gbPx, floor = lot.lad.n >= 1 && c < lot.entry * 1.165;
      const lock = !isna(lp) && (armed ? l <= lpx : c < lpx);
      if (!flat && (stopX || give || floor || lock)) {
        const px = lock && armed ? lockFill(i, lpx) : c, first = (px / lot.entry - 1) * 100, adds = lot.lad.closed + addsPnl(lot.lad, px);
        const reason = stopX ? 'stop' : lock ? 'lock' : give ? 'giveback' : 'lad_floor';
        trades.push({ sym, type: 'dip', entryIdx: lot.entryIdx + from, exitIdx: i + from, open: bars[lot.entryIdx].date, close: bars[i].date, entry: lot.entry, exitPx: px,
          reason, trig: 'pullback_lot', size: 1, held: i - lot.entryIdx, rungs: lot.lad.n, pnlFirst: first, pnl: first - 2 * COMM + adds, high: hiSeen });
        lot = null;
      } else {
        lot.high = hiSeen;
        if (c < lot.lad.px * 0.8) { lot.lad.closed += addsPnl(lot.lad, c); lot.lad.px = nan; lot.lad.size = 0; lot.lad.units = 0; }
        else if (lot.lad.n < 3 && c >= lot.entry * rungGain(lot.lad.n)) { lot.lad.size += rungSize(lot.lad.n); lot.lad.units += rungSize(lot.lad.n) / c; lot.lad.n++; lot.lad.px = c; }
      }
    } else if (!slotUsed && dipTurn) {
      lot = { entryIdx: i, entry: c, high: h, sl: c * 0.89, gb: { high: nan, highBar: nan, level: nan }, lad: newLadder() };
      slotUsed = true;
    }
  }
  const open = [];
  if (state === 1 || state === 2) open.push({ sym, type: 'main', entryIdx: T.entryIdx + from, open: bars[T.entryIdx].date, entry: T.entry, size: T.size, trig: T.trig });
  if (lot) open.push({ sym, type: 'dip', entryIdx: lot.entryIdx + from, open: bars[lot.entryIdx].date, entry: lot.entry, size: 1, trig: 'pullback_lot' });
  return { trades, open };
}
