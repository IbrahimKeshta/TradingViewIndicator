// s3: mechanical effects and controls (information unless stated).
//  (a) sized-sim tie-order noise: same-day trade order shuffled (20 seeds) for ONE, F-04L, F-04B30, PICK
//  (b) ONE capped the same way as PICK (post-hoc on ONE's own trade list; PICK's yearly cap; ADV20 rank) vs F-04 bases capped post-hoc
//  (c) re-signals: PICK trades whose stock had a capped-out signal in the previous 10 bars
//  (d) random tie-break check (my walk, my seeds)
//  (e) random-entry controls: (i) protocol design re-run independently (n bars per PICK stock-year, my seeds);
//      (ii) density-matched random entries without stock-year hindsight (same count per year as F-04's candidate signals, any eligible
//      stock-bar of that year), same yearly caps and exits
import fs from 'node:fs';
import * as A from './lib8.mjs';
const log = (...a) => console.log(...a);
const W = A.loadAll(), S1 = JSON.parse(fs.readFileSync(A.SC + 's1.json', 'utf8')), picks = S1.picks, rec = S1.rec;
const bySym = new Map(W.stocks.map((s, k) => [s.sym, s])), kOf = new Map(W.stocks.map((s, k) => [s.sym, k]));
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
// (a)
function sizedR(rows, from, rnd) {
  const tie = new Map(rows.map((r) => [r, rnd()]));
  const T = rows.filter((r) => r.open >= from).sort((a, b) => a.t - b.t || tie.get(a) - tie.get(b));
  let eq = 1, pk = 1, dd = 0; const open = [];
  const settle = (d) => { open.sort((a, b) => (a.close < b.close ? -1 : a.close > b.close ? 1 : 0)); while (open.length && open[0].close <= d) { const x = open.shift(); eq += x.n * x.pnl / 100; pk = Math.max(pk, eq); dd = Math.min(dd, eq / pk - 1); } };
  for (const r of T) { settle(r.open); if (open.length >= 10) continue; let n = 0.01 * eq / (r.stopPct / 100); const used = open.reduce((s, x) => s + x.n, 0); n = Math.min(n, Math.max(0, eq - used)); if (n < 0.01 * eq) continue; open.push({ ...r, n }); }
  settle('9999');
  const last = T.reduce((m, r) => (r.close > m ? r.close : m), from), yrs = (Date.parse(last) - Date.parse(from)) / (365.25 * 864e5);
  return { cagr: 100 * (Math.pow(eq, 1 / yrs) - 1), dd: 100 * dd };
}
for (const [nm, rows] of [['ONE', S1.one], ['F04L', S1.f4], ['F04B30', S1.b30], ['PICK', rec]]) {
  const v = []; for (let s = 1; s <= 20; s++) v.push(sizedR(rows, '2008-01-01', A.rng(9100 + s)));
  const c = v.map((x) => x.cagr), d = v.map((x) => x.dd);
  log(`(a) sized tie-order noise ${nm}: CAGR alpha-order ${A.mySized(rows, '2008-01-01').cagr.toFixed(2)}; shuffled mean ${mean(c).toFixed(2)} range ${Math.min(...c).toFixed(2)}..${Math.max(...c).toFixed(2)}; DD mean ${mean(d).toFixed(1)} range ${Math.min(...d).toFixed(1)}..${Math.max(...d).toFixed(1)}`);
}
// (b) post-hoc cap on a trade list (arm = first bar whose high clears entry + 3 ATR + buffer, computed here for any list)
function armOf(r) { const st = bySym.get(r.sym), p = st.p, i = r.openIdx, e = p.O[i + 1], a = p.atr[i], lvl = e + 3 * a, hit = lvl + Math.max(st.tick, 0.001 * lvl); const j = st.bars.findIndex((b, k) => k > i && b.date <= r.close && p.H[k] >= hit); return j > 0 ? st.bars[j].date : null; }
function postCap(rows, capOf) {
  const byDay = new Map(); for (const r of rows) { if (!byDay.has(r.open)) byDay.set(r.open, []); byDay.get(r.open).push(r); }
  let book = []; const ent = [], out = [];
  for (const d of [...byDay.keys()].sort()) {
    const bi = A.lastLE(W.brDates, d), cap = capOf(d); book = book.filter((x) => x.close > d);
    const day = byDay.get(d).map((r) => ({ r, a: A.adv(bySym.get(r.sym), r.openIdx) })).sort((u, v) => v.a - u.a || (u.r.sym < v.r.sym ? -1 : 1));
    for (const { r } of day) {
      const un = book.filter((x) => !(x.arm && x.arm <= d)).length;
      if (cap && ((cap.t != null && book.length >= cap.t) || (cap.u != null && un >= cap.u) || (cap.n != null && ent.filter((x) => x > bi - cap.w).length >= cap.n))) continue;
      book.push({ close: r.close, arm: r._arm }); ent.push(bi); out.push(r);
    }
  }
  return out;
}
for (const r of [...S1.one, ...S1.f4, ...S1.b30]) r._arm = 'arm' in r ? r.arm : armOf(r);
const capY = (d) => A.ruleOf(picks.find((p) => p.Y === +d.slice(0, 4)).pick).cap;
const baseRows = [...S1.f4.filter((r) => picks.find((p) => p.Y === +r.open.slice(0, 4)).pick.startsWith('L')), ...S1.b30.filter((r) => picks.find((p) => p.Y === +r.open.slice(0, 4)).pick.startsWith('B'))];
for (const [nm, rows] of [['ONE uncapped', S1.one], ['ONE capped post-hoc (PICK yearly caps)', postCap(S1.one, capY)], ['F-04 yearly base uncapped', baseRows], ['F-04 yearly base capped post-hoc', postCap(baseRows, capY)], ['PICK (real walk)', rec]])
  log('(b)', nm.padEnd(40), A.fmt(A.stats(rows)));
// (c) re-signals after a skip
const skipBy = new Map(); for (const s of S1.skips) { if (!skipBy.has(s.sym)) skipBy.set(s.sym, []); skipBy.get(s.sym).push(s.openIdx); }
const re = rec.filter((r) => (skipBy.get(r.sym) || []).some((i) => i < r.openIdx && r.openIdx - i <= 10)), fresh = rec.filter((r) => !re.includes(r));
log(`(c) PICK trades whose stock had a capped-out signal 1-10 bars earlier: ${re.length} of ${rec.length}`); log('   re-signals:', A.fmt(A.stats(re))); log('   others    :', A.fmt(A.stats(fresh)));
const uniqSk = new Map(); for (const s of S1.skips) uniqSk.set(`${s.sym}|${s.close}`, s);
log(`   capped-out signals ${S1.skips.length}; unique (stock, would-be exit) ${uniqSk.size}; unique ones: winners ${[...uniqSk.values()].filter((s) => s.pnl > 0).length}, sum ${[...uniqSk.values()].reduce((x, s) => x + s.pnl, 0).toFixed(0)}%, mean ${mean([...uniqSk.values()].map((s) => s.pnl)).toFixed(2)}%`);
// (d) random tie-break
const tv = []; for (let s = 1; s <= 20; s++) { const R = A.walk(W, A.byYear(picks), { from: '2008-01-01', to: '2026-12-31', tie: A.rng(9300 + s) }), st = A.stats(R.rows); tv.push(st); }
log(`(d) random tie-break (20 seeds, mine): trades mean ${mean(tv.map((x) => x.n)).toFixed(0)}; CAGR mean ${mean(tv.map((x) => x.cagr)).toFixed(2)} range ${Math.min(...tv.map((x) => x.cagr)).toFixed(2)}..${Math.max(...tv.map((x) => x.cagr)).toFixed(2)}; DD mean ${mean(tv.map((x) => x.dd)).toFixed(1)} range ${Math.min(...tv.map((x) => x.dd)).toFixed(1)}..${Math.max(...tv.map((x) => x.dd)).toFixed(1)}; streakX range ${Math.min(...tv.map((x) => x.sx))}..${Math.max(...tv.map((x) => x.sx))} (seeds >16: ${tv.filter((x) => x.sx > 16).length}); net/trade mean ${mean(tv.map((x) => x.netPT)).toFixed(2)}; loss/trade mean ${mean(tv.map((x) => x.lossPT)).toFixed(2)}; seeds with ADV20 CAGR above: ${tv.filter((x) => x.cagr < 15.90).length}/20`);
// (e) random entries
const okBar = (st, i) => i >= 260 && i < st.p.C.length - 2 && st.p.atr[i] / st.p.C[i] >= 0.005 && st.p.vol20[i - 1] > 0 && st.p.O[i + 1] > 0 && (!st.liq || A.liquidAt(st.bars, i));
function ctl(seedBase, design) {
  const res = [];
  for (let s = 1; s <= 20; s++) {
    const rnd = A.rng(seedBase + s), sig = new Map();
    if (design === 'stockyear') {
      const need = new Map(); for (const r of rec) { const k = r.sym + '|' + r.open.slice(0, 4); need.set(k, (need.get(k) || 0) + 1); }
      for (const [k, n] of [...need].sort()) { const [sym, y] = k.split('|'), st = bySym.get(sym), el = []; st.bars.forEach((b, i) => { if (b.date.startsWith(y) && okBar(st, i)) el.push(i); }); for (let m = 0; m < n && el.length; m++) { const j = Math.floor(rnd() * el.length); const kk = kOf.get(sym); if (!sig.has(kk)) sig.set(kk, []); sig.get(kk).push([el[j], 'RND']); el.splice(j, 1); } }
    } else {
      const cnt = new Map(); W.stocks.forEach((st) => A.signals(st).forEach(([i]) => { const y = st.bars[i].date.slice(0, 4); if (y >= '2008') cnt.set(y, (cnt.get(y) || 0) + 1); }));
      for (const [y, n] of [...cnt].sort()) { const el = []; W.stocks.forEach((st, k) => st.bars.forEach((b, i) => { if (b.date.startsWith(y) && okBar(st, i)) el.push([k, i]); })); for (let m = 0; m < n && el.length; m++) { const j = Math.floor(rnd() * el.length), [k, i] = el[j]; if (!sig.has(k)) sig.set(k, []); sig.get(k).push([i, 'RND']); el.splice(j, 1); } }
    }
    for (const v of sig.values()) v.sort((a, b) => a[0] - b[0]);
    const R = A.walk(W, A.byYear(picks), { from: '2008-01-01', to: '2026-12-31', sig: (st, k) => sig.get(k) || [] }), st = A.stats(R.rows);
    res.push({ ...st, skips: R.skips.length, cand: [...sig.values()].reduce((x, v) => x + v.length, 0) });
  }
  return res;
}
const P = A.stats(rec);
for (const [nm, des, sb] of [['stock-year (protocol design, my seeds)', 'stockyear', 9500], ['density-matched, no stock-year hindsight', 'density', 9700]]) {
  const r = ctl(sb, des);
  log(`(e) ${nm}: candidates ${mean(r.map((x) => x.cand)).toFixed(0)}, capped-out ${mean(r.map((x) => x.skips)).toFixed(0)}, trades ${mean(r.map((x) => x.n)).toFixed(0)}, WR ${mean(r.map((x) => x.wr)).toFixed(1)}, net/trade ${mean(r.map((x) => x.netPT)).toFixed(2)}, loss/trade ${mean(r.map((x) => x.lossPT)).toFixed(2)}, CAGR mean ${mean(r.map((x) => x.cagr)).toFixed(2)} range ${Math.min(...r.map((x) => x.cagr)).toFixed(2)}..${Math.max(...r.map((x) => x.cagr)).toFixed(2)}, DD mean ${mean(r.map((x) => x.dd)).toFixed(1)}, streakX mean ${mean(r.map((x) => x.sx)).toFixed(1)}; seeds below PICK CAGR ${r.filter((x) => x.cagr < P.cagr).length}/20, below PICK net/trade ${r.filter((x) => x.netPT < P.netPT).length}/20`);
}
