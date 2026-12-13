// R9/R10 skeptic s2: independent re-implementation of ONE, F-04L and the beta skip (B1-q), plus post-hoc information checks:
// double costs, parameter shift (q 75/85, beta window 200/300), feature-matched skips (ATR%, 250-day volatility, traded value),
// concentration by year and by stock, entry-order streak.
// Own code: signals, both exits, beta, year cut-offs, skip rule, metrics, sized sim, streaks. Repo used only for: data loading,
// prep arrays (OHLC, ATR, hi120, vol20), ICT PB/TR sets, CHoCH series, breadth series, jump days, liquidity test, slippage list.
//   node s2-indep.mjs > s2.txt
import fs from 'node:fs';
import { load9, B } from './lib9.mjs';
const { slipFor } = await import(B + 'one-validate.mjs');
const { liquidAt } = await import(B + 'loss-before-target.mjs');
const { spansJump } = await import(B + 'standard-report.mjs');
const J9 = JSON.parse(fs.readFileSync('../wf.json', 'utf8')), J10 = JSON.parse(fs.readFileSync('../../r10/wf.json', 'utf8'));
const L = load9(), IX = L.Mk.IX, ixMap = new Map(IX.dates.map((d, k) => [d, IX.c[k]]));
const t0 = Date.now(), log = (...a) => console.log(...a);
// ---- stocks ---------------------------------------------------------------------------------------------------------------
const S = [];
for (const [U, X, liq] of [[L.U, L.X, false], [L.E, L.XE, true]]) for (const s of U.symbols) {
  const p = X.prep[s], C = p.C, n = C.length, sma = new Float64Array(n).fill(NaN);
  let acc = 0; for (let i = 0; i < n; i++) { acc += C[i]; if (i >= 20) acc -= C[i - 20]; if (i >= 19) sma[i] = acc / 20; }
  S.push({ sym: s, bars: U.bars[s], p, ict: X.ict[s], ch: X.D[s].st.choch, br: X.T[s].br, sma, tick: U.meta[s]?.mintick ?? 0.01, liq, jumps: X.jumps, slip: slipFor(s) / 100, dates: U.bars[s].map((b) => b.date) });
}
const signals = (st) => {
  const { p, ict } = st, C = p.C, n = C.length, hi = p.hiN[120], out = [];
  for (let i = 260; i < n - 2; i++) {
    if (!(p.atr[i] / C[i] >= 0.005) || !(p.vol20[i - 1] > 0) || !(p.O[i + 1] > 0)) continue;
    const src = C[i] > hi[i - 1] && C[i - 1] <= hi[i - 2] ? 'BO' : ict?.PB?.has(i) ? 'PB' : ict?.TR?.has(i) ? 'TR' : null;
    if (src) out.push([i, src]);
  }
  return out;
};
for (const st of S) st.sig = signals(st);
// ---- exits ----------------------------------------------------------------------------------------------------------------
function exitF(st, i) { // F-04L: stop close <= e-3ATR; arm when high clears e+3ATR by max(tick,0.1%); after bar i+4: CHoCH close exit, breadth<35 -> next open
  const { p, ch, br } = st, C = p.C, H = p.H, O = p.O, n = C.length, a = p.atr[i], e = O[i + 1], lvl = e + 3 * a, hit = lvl + Math.max(st.tick, 0.001 * lvl), stop = e - 3 * a;
  let arm = false, pend = false;
  for (let k = i + 1; k < n; k++) {
    if (pend) return { j: k, px: O[k], why: 'Breadth' };
    if (C[k] <= stop) return { j: k, px: C[k], why: arm ? 'ArmedStop' : 'Stop' };
    if (!arm) { if (H[k] >= hit) arm = true; continue; }
    if (k - i >= 4) { if (ch[k] === 1) return { j: k, px: C[k], why: 'CHoCH' }; if (Number.isFinite(br[k]) && br[k] < 35) pend = true; }
  }
  return null;
}
function exitO(st, i) { // ONE: 1/3 banked at e+3ATR (high clears it by the buffer); rest on first close < SMA20 after bar i+3; stop close <= e-3ATR; 120 bars
  const { p, sma } = st, C = p.C, H = p.H, O = p.O, n = C.length, a = p.atr[i], e = O[i + 1], lvl = e + 3 * a, hit = lvl + Math.max(st.tick, 0.001 * lvl), stop = e - 3 * a;
  let t = -1;
  for (let k = i + 1; k < n; k++) {
    if (t < 0) {
      if (C[k] <= stop) return { j: k, px: C[k], why: 'Stop' };
      if (H[k] >= hit) { t = k; if (k === i + 120) return { j: k, px: lvl / 3 + 2 / 3 * C[k], why: 'T-Time' }; continue; }
      if (k === i + 120) return { j: k, px: C[k], why: 'Time' };
      continue;
    }
    if (C[k] <= stop) return { j: k, px: lvl / 3 + 2 / 3 * C[k], why: 'T-Stop' };
    if (k > i + 3 && C[k] < sma[k]) return { j: k, px: lvl / 3 + 2 / 3 * C[k], why: 'T-Trail' };
    if (k === i + 120) return { j: k, px: lvl / 3 + 2 / 3 * C[k], why: 'T-Time' };
  }
  return null;
}
// ---- own beta and friends ---------------------------------------------------------------------------------------------------
const W0 = { win: 250, min: 150 };
function betaOf(st, i, win = 250, min = 150) { // OLS slope of stock log returns on EGX30 log returns, days k where both day k and day k-1 are EGX30 days
  if (i < win + 1) return NaN; const xs = [], ys = [], C = st.p.C, d = st.dates;
  for (let k = i - win + 1; k <= i; k++) { const a = ixMap.get(d[k]), b = ixMap.get(d[k - 1]); if (a == null || b == null) continue; xs.push(Math.log(a / b)); ys.push(Math.log(C[k] / C[k - 1])); }
  if (xs.length < min) return NaN; const n = xs.length, mx = xs.reduce((s, x) => s + x, 0) / n, my = ys.reduce((s, y) => s + y, 0) / n;
  let sxy = 0, sxx = 0; for (let q = 0; q < n; q++) { sxy += (xs[q] - mx) * (ys[q] - my); sxx += (xs[q] - mx) ** 2; } return sxx > 0 ? sxy / sxx : NaN;
}
const atrPct = (st, i) => 100 * st.p.atr[i] / st.p.C[i];
function vol250(st, i) { if (i < 251) return NaN; const C = st.p.C, r = []; for (let k = i - 249; k <= i; k++) r.push(Math.log(C[k] / C[k - 1])); const m = r.reduce((s, x) => s + x, 0) / r.length; return Math.sqrt(r.reduce((s, x) => s + (x - m) ** 2, 0) / (r.length - 1)); }
function adv20(st, i) { let s = 0; for (let k = i - 19; k <= i; k++) s += st.p.C[k] * (st.bars[k].volume ?? 0); return s / 20; }
const quant = (xs, q) => { const a = xs.filter(Number.isFinite).sort((x, y) => x - y); if (!a.length) return NaN; const k = (a.length - 1) * q, lo = Math.floor(k), hi = Math.ceil(k); return a[lo] + (a[hi] - a[lo]) * (k - lo); };
const lastBefore = (d, D) => { let lo = 0, hi = d.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (d[m] < D) { r = m; lo = m + 1; } else hi = m - 1; } return r; };
function featureRule(name, fn, q) { // skip if feature(i) >= the q-quantile of every stock's feature at its last bar before Y-01-01 (prior years only)
  const memo = new Map(), f = (st, i) => { const k = st.sym + '|' + i; if (!memo.has(k)) memo.set(k, fn(st, i)); return memo.get(k); }, cut = {};
  for (let Y = 2001; Y <= 2026; Y++) { const v = []; for (const st of S) { const i = lastBefore(st.dates, `${Y}-01-01`); if (i >= 251) v.push(f(st, i)); } cut[Y] = quant(v, q); }
  return { name, cut, skip: (st, i) => { const v = f(st, i), c = cut[+st.dates[i].slice(0, 4)]; return Number.isFinite(v) && Number.isFinite(c) && v >= c; } };
}
// ---- per-stock sequential sim --------------------------------------------------------------------------------------------
function run(base, rule = null, cost = { comm: 0.30, slipX: 1 }) {
  const rows = [];
  for (const st of S) {
    let free = -1;
    for (const [i, src] of st.sig) {
      if (i <= free) continue;
      if (rule && rule.skip(st, i)) continue;
      const x = base === 'O' ? exitO(st, i) : exitF(st, i); if (!x) continue;
      free = x.j;
      const e = st.p.O[i + 1], sl = st.slip * cost.slipX, pnl = 100 * ((x.px * (1 - sl)) / (e * (1 + sl)) - 1) - cost.comm;
      const r = { sym: st.sym, open: st.dates[i], close: st.dates[x.j], t: st.bars[i].time, pnl, stopPct: 100 * 3 * st.p.atr[i] / e, why: x.why, openIdx: i, e, px: x.px, slip: st.slip };
      if (spansJump(st.jumps, r) || (st.liq && !liquidAt(st.bars, i))) continue;
      rows.push(r);
    }
  }
  return rows.filter((r) => r.open >= '2008-01-01' && r.open <= '2026-12-31');
}
// ---- metrics ----------------------------------------------------------------------------------------------------------------
const med = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2) : NaN; };
function sized(rows, from) {
  const T = rows.filter((r) => r.open >= from).sort((a, b) => a.t - b.t || (a.sym < b.sym ? -1 : 1));
  let eq = 1, pk = 1, dd = 0; const open = [];
  const settle = (d) => { open.sort((a, b) => (a.close < b.close ? -1 : a.close > b.close ? 1 : 0)); while (open.length && open[0].close <= d) { const x = open.shift(); eq += x.n * x.pnl / 100; pk = Math.max(pk, eq); dd = Math.min(dd, eq / pk - 1); } };
  for (const r of T) { settle(r.open); if (open.length >= 10) continue; let n = 0.01 * eq / (r.stopPct / 100); const used = open.reduce((s, x) => s + x.n, 0); n = Math.min(n, Math.max(0, eq - used)); if (n < 0.01 * eq) continue; open.push({ ...r, n }); }
  settle('9999');
  const last = T.reduce((m, r) => (r.close > m ? r.close : m), from), yrs = (Date.parse(last) - Date.parse(from)) / (365.25 * 864e5);
  return { cagr: T.length ? 100 * (Math.pow(Math.max(eq, 1e-9), 1 / yrs) - 1) : 0, dd: 100 * dd };
}
const streak = (rows, by) => { const a = [...rows].sort(by); let b = 0, c = 0; for (const r of a) { c = r.pnl <= 0 ? c + 1 : 0; b = Math.max(b, c); } return b; };
const byExit = (x, y) => (x.close < y.close ? -1 : x.close > y.close ? 1 : x.sym < y.sym ? -1 : x.sym > y.sym ? 1 : 0), byEntry = (x, y) => x.t - y.t || (x.sym < y.sym ? -1 : 1);
function stats(rows, from = '2008-01-01') {
  const W = rows.filter((r) => r.pnl > 0).map((r) => r.pnl), Lo = rows.filter((r) => r.pnl <= 0).map((r) => r.pnl), sum = (a) => a.reduce((x, y) => x + y, 0), n = rows.length;
  const ws = rows.filter((r) => r.pnl > 0).sort((a, b) => b.pnl - a.pnl), cut = new Set(ws.slice(0, Math.ceil(0.05 * ws.length))), sz = sized(rows, from);
  const R = rows.map((r) => r.pnl / r.stopPct), mR = sum(R) / n, sdR = Math.sqrt(sum(R.map((x) => (x - mR) ** 2)) / (n - 1));
  return { n, wr: 100 * W.length / n, medWin: med(W), medLoss: med(Lo), payoff: (sum(W) / W.length) / -(sum(Lo) / Lo.length), s02: 100 * W.filter((x) => x <= 2).length / n,
    loss: sum(Lo), lossPT: sum(Lo) / n, net: sum(W) + sum(Lo), netPT: (sum(W) + sum(Lo)) / n, top5: sum(rows.filter((r) => !cut.has(r)).map((r) => r.pnl)),
    sx: streak(rows, byExit), se: streak(rows, byEntry), cagr: sz.cagr, dd: sz.dd, mR, tR: mR / sdR * Math.sqrt(n) };
}
const H = '| Model | n | WR | Med win | Med loss | Payoff | 0–2% | Total loss | Loss/t | Net/t | Net w/o top5 | Streak exit | Streak entry | Sized CAGR | Sized DD | mean R | t(R) |';
const line = (lab, s) => `| ${lab} | ${s.n} | ${s.wr.toFixed(1)} | ${s.medWin.toFixed(2)} | ${s.medLoss.toFixed(2)} | ${s.payoff.toFixed(2)} | ${s.s02.toFixed(1)} | ${s.loss.toFixed(0)} | ${s.lossPT.toFixed(2)} | ${s.netPT.toFixed(2)} | ${s.top5.toFixed(0)} | ${s.sx} | ${s.se} | ${s.cagr.toFixed(1)} | ${s.dd.toFixed(1)} | ${s.mR.toFixed(3)} | ${s.tR.toFixed(2)} |`;
const tbl = (title, list) => { log(`\n### ${title}\n\n${H}\n|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|`); for (const [l, s] of list) log(line(l, s)); };
const periods = [['2008–2026', () => true, '2008-01-01'], ['2008–2019', (r) => r.open < '2020-01-01', '2008-01-01'], ['2020+', (r) => r.open >= '2020-01-01', '2020-01-01']];

log(`# R9/R10 skeptic s2 — independent re-run (own signals, exits, beta, cut-offs, skip, metrics, sized sim; alphabetical ties)`);
// 1. bases and B1 vs the tool
const beta = (q, win = 250, min = 150) => featureRule(`B1-${q}${win !== 250 ? '/w' + win : ''}`, (st, i) => betaOf(st, i, win, min), q / 100);
const RU = { 'B1-70': beta(70), 'B1-80': beta(80), 'B1-90': beta(90) };
const base = { O: run('O'), F: run('F') };
log('\n## 1. Reproduction against the tool (whole record; tool sized = alphabetical ties)\n');
const tool = { O: J10.bases.O.log, F: J10.bases.F.log };
for (const b of ['O', 'F']) {
  const bid = b === 'O' ? 'ONE' : 'F04L', rows = { [bid]: base[b] };
  for (const q of ['B1-70', 'B1-80', 'B1-90']) rows[`${b}:${q}`] = run(b, RU[q]);
  for (const [id, r] of Object.entries(rows)) { const s = stats(r), t = tool[b][id]; log(`- ${id}: own n ${s.n} / tool ${t.n}; net ${s.net.toFixed(1)} / ${t.net.toFixed(1)}; loss ${s.loss.toFixed(1)} / ${t.loss.toFixed(1)}; WR ${s.wr.toFixed(2)} / ${t.wr.toFixed(2)}; streak ${s.sx} / ${t.streakX}; entry streak ${s.se} / ${t.streakE}; sized ${s.cagr.toFixed(2)}/${s.dd.toFixed(2)} / tool ${t.cagr.toFixed(2)}/${t.sdd.toFixed(2)}`); }
}
log(`\nCut-offs, own vs tool (beta 80th pct): ${[2008, 2012, 2016, 2020, 2024, 2026].map((Y) => `${Y} ${RU['B1-80'].cut[Y].toFixed(3)} / ${J10.cuts[Y].beta[80].toFixed(3)}`).join('; ')}`);
// 2. state tables by period, both bases
log('\n## 2. Own state tables (B1-80 vs base), by period');
for (const b of ['O', 'F']) for (const [nm, f, from] of periods) {
  const bid = b === 'O' ? 'ONE' : 'F04L', list = [[`**${bid}**`, stats(base[b].filter(f), from)]];
  for (const q of ['B1-70', 'B1-80', 'B1-90']) list.push([`${b}:${q}`, stats(run(b, RU[q]).filter(f), from)]);
  tbl(`${bid}, ${nm}`, list);
}
// 3. double costs
log('\n## 3. Double costs (0.60% commission, 2x slippage), information');
for (const b of ['O', 'F']) for (const [nm, f, from] of periods) {
  const c2 = { comm: 0.60, slipX: 2 }, bid = b === 'O' ? 'ONE' : 'F04L';
  tbl(`${bid} vs ${b}:B1-80 at double costs, ${nm}`, [[`**${bid}**`, stats(run(b, null, c2).filter(f), from)], [`${b}:B1-80`, stats(run(b, RU['B1-80'], c2).filter(f), from)]]);
}
// 4. parameter shift and feature-matched skips (F-04L and ONE)
log('\n## 4. Parameter shift and feature-matched skips (post-hoc information; every rule uses prior-year cross-sectional cuts)');
const ALT = [beta(75), beta(85), beta(80, 200, 120), beta(80, 300, 180), featureRule('ATR%-80', atrPct, 0.8), featureRule('Vol250-80', vol250, 0.8), featureRule('ADV20-80', adv20, 0.8)];
for (const b of ['O', 'F']) for (const [nm, f, from] of periods) {
  const bid = b === 'O' ? 'ONE' : 'F04L', list = [[`**${bid}**`, stats(base[b].filter(f), from)], [`${b}:B1-80`, stats(run(b, RU['B1-80']).filter(f), from)]];
  for (const R of ALT) list.push([`${b}:${R.name}`, stats(run(b, R).filter(f), from)]);
  tbl(`${bid}, ${nm}`, list);
}
// 5. concentration (F-04L and ONE, B1-80): by year, by stock
log('\n## 5. Concentration of the B1-80 gain');
for (const b of ['F', 'O']) {
  const bid = b === 'O' ? 'ONE' : 'F04L', A = base[b], V = run(b, RU['B1-80']);
  log(`\n### ${bid} vs ${b}:B1-80, by year (n, net/trade, loss/trade, net)\n\n| Year | n base | n B1 | net/t base | net/t B1 | loss/t base | loss/t B1 | net base | net B1 | Δnet |\n|---|---|---|---|---|---|---|---|---|---|`);
  let better = 0;
  for (let Y = 2008; Y <= 2026; Y++) {
    const a = A.filter((r) => +r.open.slice(0, 4) === Y), v = V.filter((r) => +r.open.slice(0, 4) === Y), sa = a.reduce((s, r) => s + r.pnl, 0), sv = v.reduce((s, r) => s + r.pnl, 0);
    const la = a.filter((r) => r.pnl <= 0).reduce((s, r) => s + r.pnl, 0), lv = v.filter((r) => r.pnl <= 0).reduce((s, r) => s + r.pnl, 0);
    if (v.length && a.length && sv / v.length > sa / a.length) better++;
    log(`| ${Y} | ${a.length} | ${v.length} | ${(sa / a.length).toFixed(2)} | ${(sv / v.length).toFixed(2)} | ${(la / a.length).toFixed(2)} | ${(lv / v.length).toFixed(2)} | ${sa.toFixed(0)} | ${sv.toFixed(0)} | ${(sv - sa).toFixed(0)} |`);
  }
  log(`\nYears where B1-80 net/trade beats the base: ${better} of 19.`);
  // leave-one-year-out
  const lo = []; for (let Y = 2008; Y <= 2026; Y++) { const a = stats(A.filter((r) => +r.open.slice(0, 4) !== Y)), v = stats(V.filter((r) => +r.open.slice(0, 4) !== Y)); lo.push(`${Y}: Δnet/t ${(v.netPT - a.netPT).toFixed(2)}, Δloss/t ${(v.lossPT - a.lossPT).toFixed(2)}, CAGR ${v.cagr.toFixed(1)} vs ${a.cagr.toFixed(1)}`); }
  log(`\nLeave-one-year-out (B1-80 minus base): ${lo.join('; ')}.`);
  // by stock: skipped base trades' net per stock
  const vk = new Set(V.map((r) => r.sym + r.open)), skipped = A.filter((r) => !vk.has(r.sym + r.open)), per = new Map();
  for (const r of skipped) { const x = per.get(r.sym) || { n: 0, net: 0 }; x.n++; x.net += r.pnl; per.set(r.sym, x); }
  const ranked = [...per.entries()].sort((x, y) => x[1].net - y[1].net);
  const tot = skipped.reduce((s, r) => s + r.pnl, 0);
  log(`\nBase trades removed by B1-80 (absent from the B1-80 record): ${skipped.length}, net ${tot.toFixed(0)}% (net/trade ${(tot / skipped.length).toFixed(2)}%, WR ${(100 * skipped.filter((r) => r.pnl > 0).length / skipped.length).toFixed(1)}%) from ${per.size} stocks. Added trades (freed stocks): ${V.filter((r) => !new Set(A.map((x) => x.sym + x.open)).has(r.sym + r.open)).length}.`);
  log(`Most negative stocks among removed trades: ${ranked.slice(0, 8).map(([s, x]) => `${s} ${x.n} tr ${x.net.toFixed(0)}%`).join(', ')}. Most positive: ${ranked.slice(-6).reverse().map(([s, x]) => `${s} ${x.n} tr +${x.net.toFixed(0)}%`).join(', ')}.`);
  const worst5 = new Set(ranked.slice(0, 5).map((x) => x[0]));
  const a5 = stats(A.filter((r) => !worst5.has(r.sym))), v5 = stats(V.filter((r) => !worst5.has(r.sym)));
  log(`Drop the 5 stocks whose removed trades lost most (${[...worst5].join(', ')}) from both sides: net/t ${v5.netPT.toFixed(2)} vs ${a5.netPT.toFixed(2)}, loss/t ${v5.lossPT.toFixed(2)} vs ${a5.lossPT.toFixed(2)}, streak ${v5.sx} vs ${a5.sx}, sized ${v5.cagr.toFixed(1)}/${v5.dd.toFixed(1)} vs ${a5.cagr.toFixed(1)}/${a5.dd.toFixed(1)}.`);
  // removed trades by market regime: share of removed losers that are market-drop (EGX30 -5% open->close)
  const mdrop = (r) => { const a = IX.c[lastLE(IX.dates, r.open)], z = IX.c[lastLE(IX.dates, r.close)]; return z <= 0.95 * a; };
  const rl = skipped.filter((r) => r.pnl <= 0), kl = V.filter((r) => r.pnl <= 0);
  log(`Removed losers with EGX30 -5% open->exit: ${(100 * rl.filter(mdrop).length / rl.length).toFixed(0)}% (${rl.length}); kept losers: ${(100 * kl.filter(mdrop).length / kl.length).toFixed(0)}%.`);
}
function lastLE(arr, d) { let lo = 0, hi = arr.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (arr[m] <= d) { r = m; lo = m + 1; } else hi = m - 1; } return r; }
log(`\nrun time ${((Date.now() - t0) / 1000).toFixed(0)} s`);
