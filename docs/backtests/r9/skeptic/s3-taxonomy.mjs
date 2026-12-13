// R9 skeptic s3: loss taxonomy audit. 50 random ONE losers (seed 4242) and 50 random F-04L losers re-classified from the raw CSV
// bars with my own ATR (14-bar SMA of true range), my own EGX30 series and my own EGX100 breadth (% above SMA50, >= 10 stocks),
// against the tool's lossFlags(). Then: literal-protocol readings (F2/F5 only for stop exits, F3 on the exit OPEN, F4 "during"),
// and the market-drop base rate among WINNERS (a control the Phase-A text does not give).
import fs from 'node:fs';
import path from 'node:path';
import { load9, T9, DATA, EXTRA } from './lib9.mjs';
const { rng } = await import('file:///G:/tradingViewIndicator/.worktrees/r9-stock-failures/tools/backtest/one-validate.mjs');
const L = load9(), ext = new Set(L.E.symbols);
const csv = (f) => fs.readFileSync(f, 'utf8').trim().split(/\r?\n/).slice(1).map((l) => { const [t, o, h, lo, c, v, d] = l.split(','); return { o: +o, h: +h, l: +lo, c: +c, d }; });
const raw = new Map(), bars = (s) => { if (!raw.has(s)) raw.set(s, csv(path.join(ext.has(s) ? EXTRA : DATA, s + '.csv'))); return raw.get(s); };
const atr = (B, i) => { let s = 0; for (let k = i - 13; k <= i; k++) { const pc = B[k - 1].c; s += Math.max(B[k].h - B[k].l, Math.abs(B[k].h - pc), Math.abs(B[k].l - pc)); } return s / 14; };
const IX = csv(path.join(DATA, '_EGX30.csv')).sort((a, b) => (a.d < b.d ? -1 : 1)), ixAt = (d) => { let r = -1, lo = 0, hi = IX.length - 1; while (lo <= hi) { const m = (lo + hi) >> 1; if (IX[m].d <= d) { r = m; lo = m + 1; } else hi = m - 1; } return r; };
// own breadth
const brUp = new Map(), brN = new Map();
for (const s of L.U.symbols) { const B = bars(s); let acc = 0; for (let i = 0; i < B.length; i++) { acc += B[i].c; if (i >= 50) acc -= B[i - 50].c; if (i >= 49) { const m = acc / 50; brN.set(B[i].d, (brN.get(B[i].d) || 0) + 1); if (B[i].c > m) brUp.set(B[i].d, (brUp.get(B[i].d) || 0) + 1); } } }
const breadth = (d) => { const n = brN.get(d) || 0; return n >= 10 ? 100 * (brUp.get(d) || 0) / n : NaN; };
const CATS = ['F4', 'F3', 'F2', 'F5', 'F6', 'F1'];
function own(r, lit = false) {
  const B = bars(r.sym), i0 = r.openIdx, j = r.closeIdx, e = B[i0 + 1].o, a = atr(B, i0);
  let maxC = -Infinity, maxH = -Infinity; for (let k = i0 + 1; k <= j; k++) { maxC = Math.max(maxC, B[k].c); maxH = Math.max(maxH, B[k].h); }
  const isStop = /Stop$/.test(r.reason), stop = e - 3 * a;
  const k0 = ixAt(B[i0].d), k1 = ixAt(B[j].d); let minIx = Infinity; for (let k = k0; k <= k1; k++) minIx = Math.min(minIx, IX[k].c);
  const f = {
    F1: !(maxC > e + a),
    F2: maxH >= e + 1.5 * a && (!lit || isStop),
    F3: isStop && (lit ? B[j].o < stop - 0.5 * a : B[j].c < stop - 0.5 * a),
    F4: (lit ? minIx <= 0.95 * IX[k0].c : IX[k1].c <= 0.95 * IX[k0].c) || breadth(B[j].d) < 35,
    F5: (!lit || isStop) && B.slice(j + 1, j + 21).some((b) => b.c > e),
    F6: j - i0 > 40 && !(maxH >= e + 1.5 * a),
  };
  f.cat = CATS.find((c) => f[c]) || 'other';
  return { f, e, a, maxC, maxH, ixChg: 100 * (IX[k1].c / IX[k0].c - 1), ixMin: 100 * (minIx / IX[k0].c - 1), br: breadth(B[j].d), exitC: B[j].c, exitO: B[j].o, stop };
}
const toolCat = (lf) => ({ 'F4 market drop': 'F4', 'F3 gap-through': 'F3', 'F2 ran then reversed': 'F2', 'F5 stopped then recovered': 'F5', 'F6 slow bleed': 'F6', 'F1 failed immediately': 'F1', other: 'other' })[lf.cat];
const st = new Map(L.stocks.map((s) => [s.sym, s]));
for (const id of ['ONE', 'F04L']) {
  const rows = T9.rec08(T9.runAll(L.stocks, T9.fixedRule(id), L.cuts)), lo = rows.filter((r) => r.pnl <= 0), wi = rows.filter((r) => r.pnl > 0);
  for (const r of rows) r.lf = T9.lossFlags(r, st.get(r.sym).p, L.Mk);
  const R = rng(4242), pick = [], pool = [...lo];
  for (let k = 0; k < 50; k++) pick.push(pool.splice(Math.floor(R() * pool.length), 1)[0]);
  console.log(`\n## ${id}: ${rows.length} trades, ${lo.length} losers. 50 random losers (seed 4242), own classification vs tool\n`);
  console.log('| # | Stock | Signal | Exit | Reason | P&L % | own ATR / tool ATR | max close (ATR from entry) | max high (ATR) | exit close vs stop (ATR) | EGX30 % (end / worst) | Breadth at exit | Closed > entry within 20 bars | Bars | Own | Tool | Flags own / tool |');
  console.log('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  let agree = 0, flagAgree = 0;
  pick.forEach((r, n) => {
    const x = own(r), tc = toolCat(r.lf), fo = CATS.filter((c) => x.f[c]).join(''), ft = CATS.filter((c) => r.lf[c]).join('');
    if (x.f.cat === tc) agree++; if (fo === ft) flagAgree++;
    const B = bars(r.sym), rec = B.slice(r.closeIdx + 1, r.closeIdx + 21).some((b) => b.c > x.e);
    console.log(`| ${n + 1} | ${r.sym} | ${r.open} | ${r.close} | ${r.reason} | ${r.pnl.toFixed(1)} | ${x.a.toFixed(3)} / ${r.a.toFixed(3)} | ${((x.maxC - x.e) / x.a).toFixed(2)} | ${((x.maxH - x.e) / x.a).toFixed(2)} | ${((x.exitC - x.stop) / x.a).toFixed(2)} | ${x.ixChg.toFixed(1)} / ${x.ixMin.toFixed(1)} | ${Number.isFinite(x.br) ? x.br.toFixed(0) : '—'} | ${rec ? 'yes' : 'no'} | ${r.closeIdx - r.openIdx} | ${x.f.cat} | ${tc} | ${fo} / ${ft} |`);
  });
  console.log(`\nPrimary category agreement: ${agree}/50; full flag-set agreement: ${flagAgree}/50.`);
  // all losers: own (tool definitions) vs tool, and literal readings
  const mix = (arr, fn) => { const m = Object.fromEntries([...CATS, 'other'].map((c) => [c, [0, 0]])); const tot = arr.reduce((s, r) => s + r.pnl, 0); for (const r of arr) { const c = fn(r); m[c][0]++; m[c][1] += r.pnl; } return Object.entries(m).map(([c, [n, s]]) => `${c} ${(100 * n / arr.length).toFixed(0)}%/${(100 * s / tot).toFixed(0)}%`).join(', '); };
  let allAgree = 0; for (const r of lo) if (own(r).f.cat === toolCat(r.lf)) allAgree++;
  console.log(`All ${lo.length} losers, own classification (tool definitions) equals tool: ${allAgree}/${lo.length}.`);
  console.log(`Mix, tool: ${mix(lo, (r) => toolCat(r.lf))}`);
  console.log(`Mix, literal protocol (F2/F5 only on stop exits, F3 on the exit open, F4 = EGX30 worst close in the trade <= -5% or breadth < 35 at exit): ${mix(lo, (r) => own(r, true).f.cat)}`);
  const nonStopF5 = lo.filter((r) => r.lf.F5 && !/Stop$/.test(r.reason)).length, reasons = {}; for (const r of lo) reasons[r.reason] = (reasons[r.reason] || 0) + 1;
  console.log(`Loser exit reasons: ${JSON.stringify(reasons)}. F5 flags on non-stop exits: ${nonStopF5} of ${lo.filter((r) => r.lf.F5).length}.`);
  // control: market-drop condition among winners
  const f4w = wi.filter((r) => own(r).f.F4).length, f4l = lo.filter((r) => r.lf.F4).length, f4wl = wi.filter((r) => own(r, true).f.F4).length, f4ll = lo.filter((r) => own(r, true).f.F4).length;
  console.log(`Control: the F4 market-drop condition holds for ${(100 * f4l / lo.length).toFixed(0)}% of losers and ${(100 * f4w / wi.length).toFixed(0)}% of WINNERS (literal "during" reading: ${(100 * f4ll / lo.length).toFixed(0)}% vs ${(100 * f4wl / wi.length).toFixed(0)}%).`);
  const mdl = rows.filter((r) => own(r).f.F4), nmd = rows.filter((r) => !own(r).f.F4);
  console.log(`Loss rate when F4 holds ${(100 * mdl.filter((r) => r.pnl <= 0).length / mdl.length).toFixed(0)}% (${mdl.length} trades) vs ${(100 * nmd.filter((r) => r.pnl <= 0).length / nmd.length).toFixed(0)}% when it does not (${nmd.length}).`);
  if (id === 'ONE') {
    for (const s of ['MASR', 'EMFD', 'BTFH', 'TMGH', 'ABUK', 'EFIH']) {
      const a = rows.filter((r) => r.sym === s), w = a.filter((r) => r.pnl > 0), l = a.filter((r) => r.pnl <= 0);
      console.log(`  ${s}: F4 on losers ${l.filter((r) => r.lf.F4).length}/${l.length}, on winners ${w.filter((r) => own(r).f.F4).length}/${w.length}; F2 on losers ${l.filter((r) => r.lf.F2).length}/${l.length}`);
    }
  }
}
