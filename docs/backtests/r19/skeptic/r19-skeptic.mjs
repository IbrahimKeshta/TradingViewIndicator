// Round 19 Phase A skeptic checks (egx-skeptic). Information / audit only; research code untouched.
//   node docs/backtests/r19/skeptic/r19-skeptic.mjs --data G:/tradingViewIndicator/data/egx-div --extra G:/tradingViewIndicator/data/egx-div-extra --cut 2026-12-16 --out <f.md>
// Uses the researcher's population builder (buildPopulations, audited by reading + the truncation test below) but recomputes
// every A2/A3 number with its own code, and adds: Pine RSI/MACD/Stoch re-implementation, real-data truncation causality test,
// stability of the 20-seed band, clustered (stock-month / calendar-month) null bands, the chance rate of the A3 rule for a
// persistent random feature, within-month stratified differences, P-CONF decision-relevant split, source composition of C-CMF.
// EXAM never loaded (load18 = EGX100 + splitExtra(...).open).
import fs from 'node:fs';
import { buildPopulations, stockState, FEATS, ZONE_ONLY } from '../../../../tools/backtest/r19-entry-points.mjs';
import { load18 } from '../../../../tools/backtest/r18-full-capital.mjs';
import { parseArgs } from '../../../../tools/backtest/egx100-common.mjs';
import { rng } from '../../../../tools/backtest/one-validate.mjs';

const args = parseArgs(), out = [], o = (...s) => out.push(...(s.length ? s : ['']));
const t0 = Date.now();
const L = load18(args);
for (const st of L.stocks) st.indexBars = L.U.indexBars;
const P = buildPopulations(L.stocks, null);
const R = JSON.parse(fs.readFileSync('docs/backtests/r19/phase-a.json', 'utf8')).J;
const bySym = new Map(L.stocks.map((s) => [s.sym, s]));

// ---------- own statistics ----------
const P2F = '2020-01-01';
const per = (r) => (r.open < P2F ? 1 : 2);
const med = (a) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
function stats(rows) {
  const n = rows.length; if (!n) return { n: 0 };
  const W = rows.filter((r) => r.pnl > 0).map((r) => r.pnl), Lo = rows.filter((r) => r.pnl <= 0).map((r) => r.pnl);
  const aW = W.length ? W.reduce((a, b) => a + b, 0) / W.length : 0, aL = Lo.length ? Lo.reduce((a, b) => a + b, 0) / Lo.length : 0;
  return { n, wr: 100 * W.length / n, mW: med(W), mL: med(Lo), payoff: aL ? aW / -aL : NaN, s02: 100 * W.filter((x) => x <= 2).length / n,
    early: 100 * rows.filter((r) => r.early).length / n, net: rows.reduce((a, r) => a + r.pnl, 0) / n };
}
function qtl(sorted, q) { const h = (sorted.length - 1) * q, lo = Math.floor(h), hi = Math.min(lo + 1, sorted.length - 1); return sorted[lo] + (h - lo) * (sorted[hi] - sorted[lo]); }
const sgn = (x) => (x > 0 ? 1 : x < 0 ? -1 : 0);

// own pairs: { val, pnl, early, p (period of the real row), pnl0, early0, p0, sym, month }
function mkPair(x, val, row) { return { val, pnl: row.pnl, early: row.early, p: per(row), pnl0: x.row0.pnl, early0: x.row0.early, p0: per(x.row0), sym: x.sym, month: x.row0.open.slice(0, 7), src: x.src, row }; }
function myCuts(items, key) {
  const v = items.filter((x) => x.row.close < P2F && Number.isFinite(x.f[key])).map((x) => x.f[key]).sort((a, b) => a - b);
  return [0.2, 0.4, 0.6, 0.8].map((q) => qtl(v, q));
}
function myPairs(fid, items, Sp, cuts) {
  if (fid === 'P-TREND' && Sp) return [...items.map((x) => mkPair(x, true, x.row)), ...Sp.map((x) => mkPair(x, false, x.row))];
  if (fid === 'P-CONF') return items.filter((x) => x.f['P-CONF'] === true || x.f['P-CONF'] === false).map((x) => (x.f['P-CONF'] ? mkPair(x, true, x.rowConf) : mkPair(x, false, x.row)));
  if (fid === 'D-RvM') return items.filter((x) => x.f['M-RSI14-50'] !== x.f['M-MACD']).map((x) => mkPair(x, !!x.f['M-RSI14-50'], x.row));
  if (fid.startsWith('C-')) {
    const c = cuts[fid], q = (v) => (Number.isFinite(v) ? 1 + c.filter((k) => v > k).length : 0);
    return items.filter((x) => q(x.f[fid]) === 1 || q(x.f[fid]) === 5).map((x) => mkPair(x, q(x.f[fid]) === 5, x.row));
  }
  return items.map((x) => mkPair(x, !!x.f[fid], x.row));
}
// period-specific difference with a given val vector (real rows)
function diff(pairs, val, p, useRow0 = false) {
  let nT = 0, nF = 0, sT = 0, sF = 0, eT = 0, eF = 0;
  for (let k = 0; k < pairs.length; k++) {
    const x = pairs[k]; if ((useRow0 ? x.p0 : x.p) !== p) continue;
    const pn = useRow0 ? x.pnl0 : x.pnl, e = useRow0 ? x.early0 : x.early;
    if (val[k]) { nT++; sT += pn; eT += e ? 1 : 0; } else { nF++; sF += pn; eF += e ? 1 : 0; }
  }
  return { nT, nF, dNet: sT / nT - sF / nF, dEarly: 100 * (eT / nT - eF / nF) };
}
// the protocol band (reproduced: same rng seeds, coin per P1 item in pair order, rows = row0)
function protoBand(pairs, fIdx, seeds = 20, seedBase = 190000) {
  const p1 = pairs.filter((x) => x.p0 === 1), share = p1.filter((x) => x.val).length / p1.length, dn = [], de = [];
  for (let s = 1; s <= seeds; s++) {
    const r = rng(seedBase + 1000 * s + fIdx), v = p1.map(() => r() < share), d = diff(p1, v, 1, true); dn.push(d.dNet); de.push(d.dEarly);
  }
  dn.sort((a, b) => a - b); de.sort((a, b) => a - b);
  return { share, net: [qtl(dn, 0.05), qtl(dn, 0.95)], early: [qtl(de, 0.05), qtl(de, 0.95)] };
}
// clustered band: one coin per cluster key (P1 items), share = P1 true share
function clusterBand(pairs, keyFn, seeds, seedBase) {
  const p1 = pairs.filter((x) => x.p0 === 1), share = p1.filter((x) => x.val).length / p1.length, keys = new Map();
  const kid = p1.map((x) => { const k = keyFn(x); if (!keys.has(k)) keys.set(k, keys.size); return keys.get(k); });
  const dn = [], de = [];
  for (let s = 1; s <= seeds; s++) {
    const r = rng(seedBase + s), c = Array.from({ length: keys.size }, () => r() < share), v = kid.map((k) => c[k]), d = diff(p1, v, 1, true);
    if (Number.isFinite(d.dNet)) { dn.push(d.dNet); de.push(d.dEarly); }
  }
  dn.sort((a, b) => a - b); de.sort((a, b) => a - b);
  return { net: [qtl(dn, 0.05), qtl(dn, 0.95)], early: [qtl(de, 0.05), qtl(de, 0.95)] };
}
const outside = (x, [lo, hi]) => Number.isFinite(x) && (x < lo || x > hi);
function a3(d1, d2, bd) {
  const r1 = sgn(d1.dNet) !== 0 && sgn(d1.dNet) === sgn(d2.dNet) && sgn(d1.dEarly) !== 0 && sgn(d1.dEarly) === sgn(d2.dEarly);
  const r2 = outside(d1.dNet, bd.net) && outside(d1.dEarly, bd.early), r3 = Math.min(d1.nT, d1.nF, d2.nT, d2.nF) >= 100;
  return { r1, r2, r3, counts: r1 && r2 && r3, dir: sgn(d1.dNet) };
}
// chance rate: a persistent random feature (coin per cluster, both periods) judged by the protocol rule against the protocol band
function chanceRate(pairs, bd, keyFn, seeds, seedBase) {
  const p1 = pairs.filter((x) => x.p0 === 1), share = p1.filter((x) => x.val).length / p1.length, keys = new Map();
  const kid = pairs.map((x) => { const k = keyFn(x); if (!keys.has(k)) keys.set(k, keys.size); return keys.get(k); });
  let hits = 0;
  for (let s = 1; s <= seeds; s++) {
    const r = rng(seedBase + s), c = Array.from({ length: keys.size }, () => r() < share), v = kid.map((k) => c[k]);
    if (a3(diff(pairs, v, 1), diff(pairs, v, 2), bd).counts) hits++;
  }
  return hits / seeds;
}
// within-month stratified difference (weights nT*nF/(nT+nF))
function strat(pairs, p) {
  const g = new Map();
  for (const x of pairs) { if (x.p !== p) continue; const k = x.row.open.slice(0, 7); if (!g.has(k)) g.set(k, { T: [], F: [] }); g.get(k)[x.val ? 'T' : 'F'].push(x); }
  let w = 0, sn = 0, se = 0;
  for (const { T, F } of g.values()) {
    if (!T.length || !F.length) continue; const ww = T.length * F.length / (T.length + F.length), m = (a, f) => a.reduce((s, x) => s + f(x), 0) / a.length;
    w += ww; sn += ww * (m(T, (x) => x.pnl) - m(F, (x) => x.pnl)); se += ww * 100 * (m(T, (x) => (x.early ? 1 : 0)) - m(F, (x) => (x.early ? 1 : 0)));
  }
  return { dNet: sn / w, dEarly: se / w };
}
const f2 = (x, d = 2) => (Number.isFinite(x) ? (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(d) : '—');
const pct = (x) => (100 * x).toFixed(1) + '%';

o('<!-- r19-skeptic.mjs | ' + L.U.symbols.length + ' EGX100 + ' + L.E.symbols.length + ' OPEN extras -->', '');
o(`Populations rebuilt: |S| ${P.S.length}, |S′| ${P.Sp.length}, |U| ${P.U.length} (researcher: 8,709 / 4,110 / 11,605).`, '');

// ---------- check 6: independent Pine RSI / MACD / Stoch ----------
{
  const sma = (a, n) => { const r = new Float64Array(a.length).fill(NaN); for (let i = n - 1; i < a.length; i++) { let s = 0; for (let j = i - n + 1; j <= i; j++) s += a[j]; r[i] = s / n; } return r; };  // NaN in the window -> NaN (Pine na)
  // Pine ta.rma: alpha 1/len, seeded with sma(src,len) of the first full window (na source on bar 0 -> window starts at bar 1)
  const rsiP = (C, n) => { const N = C.length, up = [], dn = []; for (let i = 1; i < N; i++) { const ch = C[i] - C[i - 1]; up.push(Math.max(ch, 0)); dn.push(Math.max(-ch, 0)); }
    const r = new Float64Array(N).fill(NaN); let u = NaN, d = NaN;
    for (let k = 0; k < up.length; k++) { if (k === n - 1) { u = up.slice(0, n).reduce((a, b) => a + b, 0) / n; d = dn.slice(0, n).reduce((a, b) => a + b, 0) / n; } else if (k >= n) { u = (u * (n - 1) + up[k]) / n; d = (d * (n - 1) + dn[k]) / n; }
      if (k >= n - 1) r[k + 1] = d === 0 ? 100 : u === 0 ? 0 : 100 - 100 / (1 + u / d); }
    return r; };
  // EMA: variant A seeded with the first value (Pine reference pine_ema), variant B seeded with sma(len) (built-in behaviour as often reported)
  const emaA = (a, n) => { const r = new Float64Array(a.length).fill(NaN), al = 2 / (n + 1); let e = NaN; for (let i = 0; i < a.length; i++) { if (!Number.isFinite(a[i])) continue; e = Number.isFinite(e) ? al * a[i] + (1 - al) * e : a[i]; r[i] = e; } return r; };
  const emaB = (a, n) => { const r = new Float64Array(a.length).fill(NaN), al = 2 / (n + 1); let e = NaN, cnt = 0, s = 0; for (let i = 0; i < a.length; i++) { if (!Number.isFinite(a[i])) continue; if (!Number.isFinite(e)) { s += a[i]; cnt++; if (cnt === n) { e = s / n; r[i] = e; } continue; } e = al * a[i] + (1 - al) * e; r[i] = e; } return r; };
  const macdP = (C, f, s, g, ema) => { const ef = ema(C, f), es = ema(C, s), line = Float64Array.from(ef, (v, i) => v - es[i]), sig = ema(line, g); return Uint8Array.from(line, (v, i) => (v > sig[i] ? 1 : 0)); };
  const cache = new Map(), feat = (sym) => {
    if (cache.has(sym)) return cache.get(sym); const b = bySym.get(sym).bars, C = b.map((x) => x.close), H = b.map((x) => x.high), Lw = b.map((x) => x.low);
    const N = C.length, st = new Float64Array(N).fill(NaN);
    for (let i = 13; i < N; i++) { let hh = -Infinity, ll = Infinity; for (let j = i - 13; j <= i; j++) { hh = Math.max(hh, H[j]); ll = Math.min(ll, Lw[j]); } st[i] = 100 * (C[i] - ll) / (hh - ll); }
    const k = sma(st, 3), d = sma(k, 3);
    const v = { rsi: { 9: rsiP(C, 9), 14: rsiP(C, 14), 21: rsiP(C, 21) }, mA: macdP(C, 12, 26, 9, emaA), mB: macdP(C, 12, 26, 9, emaB), m8A: macdP(C, 8, 17, 9, emaA), m8B: macdP(C, 8, 17, 9, emaB), stoch: Uint8Array.from(k, (x, i) => (x > d[i] ? 1 : 0)) };
    cache.set(sym, v); return v;
  };
  const items = [...P.S, ...P.Sp, ...P.U]; let bad = { rsi: 0, mA: 0, mB: 0, m8A: 0, m8B: 0, stoch: 0 }, maxRsiDiff = 0;
  for (const x of items) {
    const v = feat(x.sym);
    for (const Lx of [9, 14, 21]) for (const T of [45, 50, 55]) if ((v.rsi[Lx][x.i] > T) !== x.f[`M-RSI${Lx}-${T}`]) bad.rsi++;
    maxRsiDiff = Math.max(maxRsiDiff, Math.abs(v.rsi[14][x.i] - x.f['C-RSI']));
    if (!!v.mA[x.i] !== x.f['M-MACD']) bad.mA++; if (!!v.mB[x.i] !== x.f['M-MACD']) bad.mB++;
    if (!!v.m8A[x.i] !== x.f['M-MACD8']) bad.m8A++; if (!!v.m8B[x.i] !== x.f['M-MACD8']) bad.m8B++;
    if (!!v.stoch[x.i] !== x.f['M-STOCH']) bad.stoch++;
  }
  o('## Check 6: independent Pine RSI / MACD / Stoch (own code, every S, S′ and U item)', '',
    `Items ${items.length}. RSI flag mismatches (9 settings × items): ${bad.rsi}; max |RSI14 own − C-RSI| ${maxRsiDiff.toExponential(2)}.`,
    `MACD(12,26,9) mismatches: EMA seeded with first value ${bad.mA}, EMA seeded with SMA ${bad.mB}. MACD(8,17,9): ${bad.m8A} / ${bad.m8B}. Stoch K>D: ${bad.stoch}.`, '');
}

// ---------- check 3: causality on real data (truncate the series at the item bar) ----------
{
  const pick = [...new Set([...P.S, ...P.U].map((x) => x.sym))].map((s) => [s, [...P.S, ...P.Sp, ...P.U].filter((x) => x.sym === s)]).sort((a, b) => b[1].length - a[1].length);
  const chosen = [...pick.slice(0, 4), ...pick.slice(Math.floor(pick.length / 2), Math.floor(pick.length / 2) + 2), ...pick.slice(-12).filter((z) => z[1].length >= 10).slice(0, 2)];
  let tested = 0, diffs = [], confBad = 0, confN = 0;
  for (const [sym, its] of chosen) {
    const st = bySym.get(sym), full = stockState(st.bars, sym, st.mintick, L.U.indexBars);
    const step = Math.max(1, Math.floor(its.length / 12)), sample = its.filter((_, k) => k % step === 0).slice(0, 12);
    for (const x of sample) {
      const i = x.i, ix = Object.fromEntries(Object.entries(L.U.indexBars).map(([k, v]) => [k, v.filter((b) => b.date <= st.bars[i].date)]));
      const tr = stockState(st.bars.slice(0, i + 1), sym, st.mintick, ix), a = full.F(i), b = tr.F(i);
      for (const k of Object.keys(a)) if (!(Object.is(a[k], b[k]) || a[k] === b[k])) diffs.push(`${sym}@${st.bars[i].date} ${k}: ${a[k]} vs ${b[k]}`);
      for (const k of ['touch', 'riskOk', 'trend', 'inRange', 'score', 'zBot', 'zBar']) if (!Object.is(full.E[k][i], tr.E[k][i])) diffs.push(`${sym}@${st.bars[i].date} E.${k}: ${full.E[k][i]} vs ${tr.E[k][i]}`);
      if (full.E.touch[i] && full.dispZone(i) !== tr.dispZone(i)) diffs.push(`${sym}@${st.bars[i].date} P-DISP`);
      tested++;
    }
  }
  // P-CONF: the TRUE trade opens after the confirming bar c in (t, t+3], c is a bullish candle
  for (const x of P.S) if (x.f['P-CONF'] === true) { confN++; const st = bySym.get(x.sym), c = x.rowConf.openIdx, b = st.bars[c]; if (!(c > x.i && c <= x.i + 3 && b.close > b.open)) confBad++; }
  o('## Check 3: causality, real data truncation test', '', `${tested} item bars on ${chosen.length} stocks (${chosen.map((z) => z[0]).join(', ')}): stockState rerun on bars[0..i] with index bars dated <= bar i; every F(i) key, P-DISP and engine state (touch, riskOk, trend, inRange, score, zone bottom/bar) compared. Differences: ${diffs.length}${diffs.length ? ' — ' + diffs.slice(0, 10).join('; ') : ''}.`,
    `P-CONF true side: ${confN} trades; opened at a confirming bar c with i < c <= i+3 and close > open: ${confN - confBad} (bad ${confBad}).`, '');
}

// ---------- checks 1/4/5: own A3 recomputation, band stability, clustered nulls, chance rate ----------
const tests = [];
{
  const cutsS = Object.fromEntries(['C-VR', 'C-RSI', 'C-MFI', 'C-CMF', 'C-UPV'].map((k) => [k, myCuts(P.S, k)]));
  const cutsU = Object.fromEntries(['C-VR', 'C-RSI', 'C-MFI', 'C-CMF', 'C-UPV'].map((k) => [k, myCuts(P.U, k)]));
  FEATS.forEach((F, k) => tests.push({ pop: 'S', id: F.id, pairs: myPairs(F.id, P.S, P.Sp, cutsS), fIdx: k, ref: R.S[F.id] }));
  const uF = FEATS.filter((F) => !ZONE_ONLY.has(F.id)), srcs = ['BO', 'PB', 'TR'];
  for (const grp of ['pooled', ...srcs]) {
    const items = grp === 'pooled' ? P.U : P.U.filter((x) => x.src === grp);
    uF.forEach((F, k) => tests.push({ pop: 'U ' + grp, id: F.id, pairs: myPairs(F.id, items, null, cutsU), fIdx: 500 + 100 * (grp === 'pooled' ? 0 : srcs.indexOf(grp) + 1) + k, ref: R.U[grp][F.id] }));
  }
  let mism = 0, verdictMism = 0;
  for (const t of tests) {
    const v = t.pairs.map((x) => x.val);
    t.d1 = diff(t.pairs, v, 1); t.d2 = diff(t.pairs, v, 2); t.bd = protoBand(t.pairs, t.fIdx); t.v = a3(t.d1, t.d2, t.bd);
    const close = (a, b) => (Number.isNaN(a) && (b === null || Number.isNaN(b))) || Math.abs(a - b) < 1e-9;
    if (!(close(t.d1.dNet, t.ref.d1.dNet) && close(t.d2.dNet, t.ref.d2.dNet) && close(t.d1.dEarly, t.ref.d1.dEarly) && close(t.d2.dEarly, t.ref.d2.dEarly) && t.d1.nT === t.ref.d1.nT && t.d2.nF === t.ref.d2.nF && close(t.bd.net[0], t.ref.bd.net[0]) && close(t.bd.early[1], t.ref.bd.early[1]))) { mism++; t.mism = true; }
    if (t.v.counts !== t.ref.v.counts) verdictMism++;
  }
  o('## Checks 1/5: own A3 recomputation (own pairs, cuts, differences, rule; protocol band reproduced with the same seeds)', '',
    `${tests.length} tests (S ${FEATS.length}, U 4 × ${FEATS.length - ZONE_ONLY.size}). Numeric mismatches vs phase-a.json (d1/d2 dNet, dEarly, n, band): ${mism}${mism ? ' (' + tests.filter((t) => t.mism).map((t) => `${t.pop}:${t.id} band net own [${f2(t.bd.net[0])}, ${f2(t.bd.net[1])}] vs [${f2(t.ref.bd.net[0])}, ${f2(t.ref.bd.net[1])}], d1 ${f2(t.d1.dNet)} vs ${f2(t.ref.d1.dNet)}`).join('; ') + ')' : ''}. Verdict mismatches: ${verdictMism}. Counting: ${tests.filter((t) => t.v.counts).length} (${tests.filter((t) => t.v.counts).map((t) => t.pop + ':' + t.id).join(', ')}).`, '');
  // literal leg audit: for every counting test, every leg value
  o('### Every counting test, leg by leg (rule 1: same sign P1/P2 for dNet and dEarly; rule 2: P1 outside band on both; rule 3: min side n)', '',
    '| Pop | Feature | dNet P1 | dNet P2 | dEarly P1 | dEarly P2 | Band net | Band early | min n | coherent (dNet, dEarly opposite) |', '|---|---|---|---|---|---|---|---|---|---|');
  for (const t of tests.filter((x) => x.v.counts)) o(`| ${t.pop} | ${t.id} | ${f2(t.d1.dNet)} | ${f2(t.d2.dNet)} | ${f2(t.d1.dEarly)} | ${f2(t.d2.dEarly)} | [${f2(t.bd.net[0])}, ${f2(t.bd.net[1])}] | [${f2(t.bd.early[0])}, ${f2(t.bd.early[1])}] | ${Math.min(t.d1.nT, t.d1.nF, t.d2.nT, t.d2.nF)} | ${sgn(t.d1.dNet) !== sgn(t.d1.dEarly) ? 'yes' : 'NO'} |`);
  o('');
}
// band stability, clustered nulls (P1 bands; 200 draws each)
{
  const SEEDS = 200;
  o('## Check 4: random-band stability and dependence (counting tests + near misses)', '',
    'Columns: verdict with the protocol 20-seed band; with 200 iid seeds; with 200 coins drawn per stock-month (consecutive setups of one stock share a coin); with 200 coins per calendar month (all stocks in a month share a coin: the null for a market-timing feature). "Chance" = share of 200 persistent random features (coin per stock-month / per month, both periods) that pass the literal A3 rule against the protocol band.', '',
    '| Pop | Feature | Protocol | 200 iid | Stock-month | Month | Chance (stock-month) | Chance (month) |', '|---|---|---|---|---|---|---|---|');
  const sm = (x) => x.sym + '|' + x.month, mo = (x) => x.month;
  for (const t of tests) {
    const near = !t.v.counts && t.v.r1 && t.v.r3;  // sign-consistent and big enough, failed only the band
    if (!t.v.counts && !near) continue;
    const b200 = protoBand(t.pairs, t.fIdx, SEEDS, 7000000), bSM = clusterBand(t.pairs, sm, SEEDS, 8000000 + 1000 * t.fIdx), bM = clusterBand(t.pairs, mo, SEEDS, 9000000 + 1000 * t.fIdx);
    t.c200 = a3(t.d1, t.d2, b200).counts; t.cSM = a3(t.d1, t.d2, bSM).counts; t.cM = a3(t.d1, t.d2, bM).counts;
    t.chSM = chanceRate(t.pairs, t.bd, sm, SEEDS, 11000000 + 1000 * t.fIdx); t.chM = chanceRate(t.pairs, t.bd, mo, SEEDS, 12000000 + 1000 * t.fIdx);
    const yn = (b) => (b ? 'counts' : '—');
    o(`| ${t.pop} | ${t.id} | ${yn(t.v.counts)} | ${yn(t.c200)} | ${yn(t.cSM)} | ${yn(t.cM)} | ${pct(t.chSM)} | ${pct(t.chM)} |`);
  }
  o('');
  // chance rate of the rule for every test (iid coin, both periods) — the multiple-testing base rate
  let sIid = 0, sSM = 0, nT = 0;
  for (const t of tests) { nT++; sIid += chanceRate(t.pairs, t.bd, (x) => x, 100, 13000000 + 1000 * t.fIdx); sSM += chanceRate(t.pairs, t.bd, sm, 100, 14000000 + 1000 * t.fIdx); }
  o(`Base rate over all ${nT} tests: a random coin per setup passes the literal A3 rule in ${pct(sIid / nT)} of draws (expected false counts ${(sIid).toFixed(1)} of ${nT}); a random coin per stock-month passes in ${pct(sSM / nT)} (expected ${sSM.toFixed(1)} of ${nT}).`, '');
}
// within-month stratified differences and win-size quality of the counting tests
{
  o('## Within-month stratified differences (information: is the feature just timing the market?)', '', '| Pop | Feature | dNet P1 raw | dNet P1 within-month | dNet P2 raw | dNet P2 within-month | dEarly P1 raw | dEarly P1 within-month | dEarly P2 raw | dEarly P2 within-month |', '|---|---|---|---|---|---|---|---|---|---|');
  for (const t of tests.filter((x) => x.v.counts)) { const s1 = strat(t.pairs, 1), s2 = strat(t.pairs, 2); t.s1 = s1; t.s2 = s2; o(`| ${t.pop} | ${t.id} | ${f2(t.d1.dNet)} | ${f2(s1.dNet)} | ${f2(t.d2.dNet)} | ${f2(s2.dNet)} | ${f2(t.d1.dEarly)} | ${f2(s1.dEarly)} | ${f2(t.d2.dEarly)} | ${f2(s2.dEarly)} |`); }
  o('', '## Win-size quality of the counting tests (whole record, true vs false side)', '', '| Pop | Feature | Side | Trades | WR | Med win | Med loss | Payoff | 0–2% wins | Early stop | Net/trade |', '|---|---|---|---|---|---|---|---|---|---|---|');
  for (const t of tests.filter((x) => x.v.counts)) for (const sd of [true, false]) { const s = stats(t.pairs.filter((x) => x.val === sd).map((x) => x.row)); o(`| ${t.pop} | ${t.id} | ${sd ? 'true' : 'false'} | ${s.n} | ${s.wr.toFixed(1)}% | ${f2(s.mW)}% | ${f2(s.mL)}% | ${f2(s.payoff)} | ${s.s02.toFixed(1)}% | ${s.early.toFixed(1)}% | ${f2(s.net)}% |`); }
  o('');
}
// P-CONF decision-relevant split; C-CMF / C-RSI source composition; phi between counting S features
{
  const touches = P.S.filter((x) => x.f['P-CONF'] === true || x.f['P-CONF'] === false), conf = touches.filter((x) => x.f['P-CONF']);
  o('## P-CONF, decision-relevant comparison: wait for confirmation (enter at the confirming bar, skip the rest) vs enter every touch', '', '| Period | Wait: n | Wait: net/trade | Wait: early | Every touch: n | net/trade | early | dNet | dEarly |', '|---|---|---|---|---|---|---|---|---|');
  for (const p of [1, 2]) { const a = stats(conf.filter((x) => per(x.row) === p).map((x) => x.rowConf)), b = stats(touches.filter((x) => per(x.row) === p).map((x) => x.row)); o(`| P${p} | ${a.n} | ${f2(a.net)}% | ${a.early.toFixed(1)}% | ${b.n} | ${f2(b.net)}% | ${b.early.toFixed(1)}% | ${f2(a.net - b.net)} | ${f2(a.early - b.early)} |`); }
  o('', 'The same setups entered at the confirming bar vs at the touch (confirmed group only):', '', '| Period | at confirm: net/trade | at touch: net/trade | at confirm: early | at touch: early |', '|---|---|---|---|---|');
  for (const p of [1, 2]) { const a = stats(conf.filter((x) => per(x.row) === p).map((x) => x.rowConf)), b = stats(conf.filter((x) => per(x.row) === p).map((x) => x.row)); o(`| P${p} | ${f2(a.net)}% | ${f2(b.net)}% | ${a.early.toFixed(1)}% | ${b.early.toFixed(1)}% |`); }
  o('');
  o('## U pooled continuous features: source composition of Q5 vs Q1 and the source-stratified difference', '', '| Feature | Period | Q5 share BO/PB/TR | Q1 share BO/PB/TR | raw dNet | source-stratified dNet | raw dEarly | source-stratified dEarly |', '|---|---|---|---|---|---|---|---|');
  for (const id of ['C-CMF', 'C-RSI']) {
    const t = tests.find((x) => x.pop === 'U pooled' && x.id === id);
    for (const p of [1, 2]) {
      const a = t.pairs.filter((x) => x.p === p), sh = (v) => ['BO', 'PB', 'TR'].map((s) => pct(a.filter((x) => x.val === v && x.src === s).length / a.filter((x) => x.val === v).length)).join(' / ');
      let w = 0, sn = 0, se = 0;
      for (const s of ['BO', 'PB', 'TR']) { const T = a.filter((x) => x.src === s && x.val), F = a.filter((x) => x.src === s && !x.val); if (!T.length || !F.length) continue; const ww = T.length * F.length / (T.length + F.length), A = stats(T.map((x) => x.row)), B = stats(F.map((x) => x.row)); w += ww; sn += ww * (A.net - B.net); se += ww * (A.early - B.early); }
      const d = p === 1 ? t.d1 : t.d2; o(`| ${id} | P${p} | ${sh(true)} | ${sh(false)} | ${f2(d.dNet)} | ${f2(sn / w)} | ${f2(d.dEarly)} | ${f2(se / w)} |`);
    }
  }
  o('');
  const cs = tests.filter((t) => t.pop === 'S' && t.v.counts && !['P-TREND', 'P-CONF'].includes(t.id)).map((t) => t.id);
  o('## Overlap among the counting S features (phi on S items)', '', '| | ' + cs.join(' | ') + ' |', '|---|' + cs.map(() => '---|').join(''));
  for (const a of cs) { const row = cs.map((b) => { const x = P.S.map((z) => !!z.f[a]), y = P.S.map((z) => !!z.f[b]), n = x.length; let n11 = 0, n1 = 0, m1 = 0; for (let k = 0; k < n; k++) { n11 += x[k] && y[k]; n1 += x[k]; m1 += y[k]; } const phi = (n * n11 - n1 * m1) / Math.sqrt(n1 * (n - n1) * m1 * (n - m1)); return phi.toFixed(2); }); o(`| ${a} | ${row.join(' | ')} |`); }
  o('');
  // today's score on U per source: raw vs within-month (information for Phase B family U)
  o('## Today\'s score on U per source: raw vs within-month stratified (information)', '', '| Source | Split | Period | n T / F | dNet raw | dNet within-month | dEarly raw | dEarly within-month | Med win T / F |', '|---|---|---|---|---|---|---|---|---|');
  for (const s of ['BO', 'PB', 'TR']) for (const [nm, fn] of [['score ≥ 5 vs ≤ 4', (x) => x.f.score6 >= 5], ['score 6 vs ≤ 5', (x) => x.f.score6 === 6]]) {
    const pr = P.U.filter((x) => x.src === s).map((x) => mkPair(x, fn(x), x.row));
    for (const p of [1, 2]) { const v = pr.map((x) => x.val), d = diff(pr, v, p), st = strat(pr, p), T = stats(pr.filter((x) => x.p === p && x.val).map((x) => x.row)), F = stats(pr.filter((x) => x.p === p && !x.val).map((x) => x.row)); o(`| ${s} | ${nm} | P${p} | ${d.nT} / ${d.nF} | ${f2(d.dNet)} | ${f2(st.dNet)} | ${f2(d.dEarly)} | ${f2(st.dEarly)} | ${f2(T.mW)} / ${f2(F.mW)} |`); }
  }
  o('');
}
o(`<!-- run time ${((Date.now() - t0) / 1000).toFixed(0)} s -->`);
fs.writeFileSync(args.out || 'r19-skeptic.md', out.join('\n') + '\n');
console.log(out.join('\n'));
