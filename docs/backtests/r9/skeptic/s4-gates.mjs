// R9/R10 skeptic s4: own chain, gate lines, split / named checks and sized sims for the four walk-forward records (r9 ONE, r9 F-04L,
// r10 ONE, r10 F-04L), from the tool's per-variant trade lists and the committed picks (wf.json). Own code: chain, metrics, streaks,
// group / named checks, sized sim (alphabetical ties and 20 seeded tie shuffles with my own RNG), the order-dependence probe.
import fs from 'node:fs';
import { load9, T9, T10 } from './lib9.mjs';
const L = load9(), J9 = JSON.parse(fs.readFileSync('../wf.json', 'utf8')), J10 = JSON.parse(fs.readFileSync('../../r10/wf.json', 'utf8'));
const SAMPLE = JSON.parse(fs.readFileSync('../sample.json', 'utf8'));
const C10 = T10.cuts10(L.stocks), hook = T10.makeHook(C10), cache = new Map();
const rowsOf = (id) => { if (!cache.has(id)) { const s = T10.spec10(id); cache.set(id, T9.runAll(L.stocks, () => ({ base: s.base, k: s.k }), L.cuts, { hook })); } return cache.get(id); };
const rec08 = (a) => a.filter((r) => r.open >= '2008-01-01' && r.open <= '2026-12-31');
function chain(picks) { // year Y: pick(Y)'s trades opened in Y; skip a trade whose stock is still in an earlier record trade
  const out = [], last = new Map();
  for (const p of [...picks].sort((a, b) => a.Y - b.Y)) {
    const rows = rowsOf(p.pick).filter((r) => +r.open.slice(0, 4) === p.Y).sort((a, b) => a.t - b.t || (a.sym < b.sym ? -1 : 1));
    for (const r of rows) { const lc = last.get(r.sym); if (lc && r.open <= lc) continue; out.push(r); last.set(r.sym, r.close); }
  }
  return out;
}
const sum = (a) => a.reduce((x, y) => x + y, 0);
function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function sized(rows, from, rand = null) {
  const tie = new Map(rows.map((r) => [r, rand ? rand() : 0]));
  const T = rows.filter((r) => r.open >= from).sort((a, b) => a.t - b.t || (rand ? tie.get(a) - tie.get(b) : a.sym < b.sym ? -1 : 1));
  let eq = 1, pk = 1, dd = 0; const open = [];
  const settle = (d) => { open.sort((a, b) => (a.close < b.close ? -1 : a.close > b.close ? 1 : 0)); while (open.length && open[0].close <= d) { const x = open.shift(); eq += x.n * x.pnl / 100; pk = Math.max(pk, eq); dd = Math.min(dd, eq / pk - 1); } };
  for (const r of T) { settle(r.open); if (open.length >= 10) continue; let n = 0.01 * eq / (r.stopPct / 100); const used = sum(open.map((x) => x.n)); n = Math.min(n, Math.max(0, eq - used)); if (n < 0.01 * eq) continue; open.push({ ...r, n }); }
  settle('9999');
  const last = T.reduce((m, r) => (r.close > m ? r.close : m), from), yrs = (Date.parse(last) - Date.parse(from)) / (365.25 * 864e5);
  return { cagr: 100 * (Math.pow(Math.max(eq, 1e-9), 1 / yrs) - 1), dd: 100 * dd };
}
const shufMean = (rows, from, seeds = 20) => { const c = [], d = []; for (let s = 1; s <= seeds; s++) { const r = sized(rows, from, mulberry(777 + s)); c.push(r.cagr); d.push(r.dd); } return { cagr: sum(c) / seeds, dd: sum(d) / seeds, cmin: Math.min(...c), cmax: Math.max(...c), dmin: Math.min(...d), dmax: Math.max(...d) }; };
const streakX = (rows) => { const a = [...rows].sort((x, y) => (x.close < y.close ? -1 : x.close > y.close ? 1 : x.sym < y.sym ? -1 : 1)); let b = 0, c = 0; for (const r of a) { c = r.pnl <= 0 ? c + 1 : 0; b = Math.max(b, c); } return b; };
const streakE = (rows) => { const a = [...rows].sort((x, y) => x.t - y.t || (x.sym < y.sym ? -1 : 1)); let b = 0, c = 0; for (const r of a) { c = r.pnl <= 0 ? c + 1 : 0; b = Math.max(b, c); } return b; };
const basic = (a) => { const lo = sum(a.filter((r) => r.pnl <= 0).map((r) => r.pnl)), net = sum(a.map((r) => r.pnl)); return { n: a.length, wr: 100 * a.filter((r) => r.pnl > 0).length / a.length, loss: lo, lossPT: lo / a.length, net, netPT: net / a.length }; };
const f2 = (x) => x.toFixed(2);
const E30 = SAMPLE.e30, E70 = SAMPLE.sample, NAMED = ['EFIH', 'EMFD', 'BTFH', 'MASR', 'ABUK', 'TMGH'];
console.log(`Groups from r9/sample.json: EGX30 ${E30.length}, EGX70 sample ${E70.length} (${E70.join(',')})`);
for (const [rnd, J] of [['r9', J9], ['r10', J10]]) for (const b of ['O', 'F']) {
  const bid = b === 'O' ? 'ONE' : 'F04L', picks = J.bases[b].picks.map((p) => ({ Y: p.Y, pick: p.pick })), rec = chain(picks), base = rec08(rowsOf(bid));
  const v = basic(rec), a = basic(base), tv = J.bases[b].rec, tb = J.bases[b].base;
  const sv = shufMean(rec, '2008-01-01'), sa = shufMean(base, '2008-01-01'), dv = sized(rec, '2008-01-01'), da = sized(base, '2008-01-01');
  console.log(`\n## ${rnd} ${bid}: picks used ${[...new Set(picks.map((p) => p.pick))].join(', ')}`);
  console.log(`- PICK own: n ${v.n} (tool ${tv.n}), WR ${f2(v.wr)} (${f2(tv.wr)}), loss ${v.loss.toFixed(0)} (${tv.loss.toFixed(0)}), loss/t ${v.lossPT.toFixed(3)} (${tv.lossPT.toFixed(3)}), net/t ${v.netPT.toFixed(3)} (${tv.netPT.toFixed(3)}), streak exit ${streakX(rec)} (${tv.streakX}), entry ${streakE(rec)} (${tv.streakE}); sized alphabetical ${f2(dv.cagr)}/${f2(dv.dd)} (tool ${f2(tv.cagr)}/${f2(tv.sdd)}); own 20-shuffle mean ${f2(sv.cagr)}/${f2(sv.dd)} [CAGR ${f2(sv.cmin)}..${f2(sv.cmax)}, DD ${f2(sv.dmin)}..${f2(sv.dmax)}] (tool shuffle ${f2(tv.shf.cagr)}/${f2(tv.shf.dd)})`);
  console.log(`- BASE own: n ${a.n}, WR ${f2(a.wr)}, loss ${a.loss.toFixed(0)}, loss/t ${a.lossPT.toFixed(3)}, net/t ${a.netPT.toFixed(3)}, streak exit ${streakX(base)} entry ${streakE(base)}; sized alphabetical ${f2(da.cagr)}/${f2(da.dd)}; own 20-shuffle ${f2(sa.cagr)}/${f2(sa.dd)} [CAGR ${f2(sa.cmin)}..${f2(sa.cmax)}, DD ${f2(sa.dmin)}..${f2(sa.dmax)}] (tool shuffle ${f2(tb.shf.cagr)}/${f2(tb.shf.dd)})`);
  const G = { G1: v.loss > a.loss && v.lossPT > a.lossPT, G2: v.netPT > a.netPT, G3: v.wr >= (b === 'O' ? a.wr - 3 : a.wr), G4: streakX(rec) <= streakX(base), G5own: sv.cagr > sa.cagr && sv.dd >= sa.dd, G5alpha: dv.cagr > da.cagr && dv.dd >= da.dd };
  const grp = (S) => { const s = new Set(S), x = basic(rec.filter((r) => s.has(r.sym))), y = basic(base.filter((r) => s.has(r.sym))); return { ok: x.loss > y.loss && x.lossPT > y.lossPT && x.netPT > y.netPT, txt: `loss ${x.loss.toFixed(0)}/${y.loss.toFixed(0)}, l/t ${f2(x.lossPT)}/${f2(y.lossPT)}, n/t ${f2(x.netPT)}/${f2(y.netPT)}` }; };
  const g30 = grp(E30), g70 = grp(E70);
  const per = NAMED.map((s) => { const x = rec.filter((r) => r.sym === s), y = base.filter((r) => r.sym === s), bx = basic(x), by = basic(y); return { s, ok: x.length > 0 && bx.netPT > by.netPT && bx.loss > by.loss, txt: `${s} ${x.length}/${y.length} tr n/t ${x.length ? f2(bx.netPT) : '—'}/${f2(by.netPT)} loss ${bx.loss.toFixed(0)}/${by.loss.toFixed(0)}` }; });
  const N = new Set(NAMED), on = sum(rec.filter((r) => !N.has(r.sym)).map((r) => r.pnl)), ob = sum(base.filter((r) => !N.has(r.sym)).map((r) => r.pnl));
  console.log(`- Own gate lines: ${JSON.stringify(G)}; tool gate: ${JSON.stringify(Object.fromEntries(Object.entries(J.bases[b].gate).filter(([k]) => /^G\d$/.test(k))))} verdict ${J.bases[b].gate.verdict}`);
  console.log(`- Split: EGX30 ${g30.ok ? 'OK' : 'FAIL'} (${g30.txt}); EGX70 sample ${g70.ok ? 'OK' : 'FAIL'} (${g70.txt}); tool ${J.bases[b].split.e30.ok}/${J.bases[b].split.e70.ok}`);
  console.log(`- Named: ${per.filter((x) => x.ok).length}/6 [${per.map((x) => (x.ok ? '+' : '-') + x.txt).join('; ')}]; others' net ${on.toFixed(0)} vs ${ob.toFixed(0)}; tool ${J.bases[b].named.nOk}/6 others ${J.bases[b].named.othersNet.toFixed(0)}/${J.bases[b].named.othersBase.toFixed(0)}`);
  // order-dependence of the tool's shuffle mean: same rows, two input orders
  const shufTool = (rows) => T9.shuf(rows, '2008-01-01');
  const o1 = shufTool(base), o2 = shufTool([...base].sort((x, y) => x.t - y.t || (x.sym < y.sym ? -1 : 1))), o3 = shufTool([...base].reverse());
  console.log(`- Tool shuffle mean of the SAME base rows in three input orders: ${f2(o1.cagr)}/${f2(o1.dd)}, ${f2(o2.cagr)}/${f2(o2.dd)}, ${f2(o3.cagr)}/${f2(o3.dd)}`);
}
