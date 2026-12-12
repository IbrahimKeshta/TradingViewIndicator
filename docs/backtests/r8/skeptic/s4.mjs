// s4: (1) alternative skip semantics "block" (a capped-out stock is ignored until its skipped trade would have exited = a true
//     'no later entry'; causal: a virtual position tracked bar by bar), full walk-forward + record + gate inputs (information).
//     (2) which of the F-04 base trades did PICK keep / drop (overall, per year, per cluster); PICK-only entries.
//     (3) longest exit-order losing runs (top 3 episodes) of PICK, F-04L, F-04B30, ONE.
import fs from 'node:fs';
import * as A from './lib8.mjs';
const log = (...a) => console.log(...a);
const W = A.loadAll(), S1 = JSON.parse(fs.readFileSync(A.SC + 's1.json', 'utf8')), picks = S1.picks, rec = S1.rec, ONE = S1.one;
const ONEfull = [...A.R6.run6(W.U, W.X, A.R6.ONE_M, 'r6'), ...A.R6.run6(W.E, W.XE, A.R6.ONE_M, 'r6', true)];
const ALL = ['F04L', 'F04B30', ...A.SLOTS, ...['L', 'B'].flatMap((b) => ['U2', 'U4', 'U6', 'T7', 'T10'].map((c) => b + '.' + c))];
// (1)
const rows = new Map(ALL.map((id) => [id, A.walk(W, A.fixed(id), { skipMode: 'block' }).rows])); rows.set('ONE', ONEfull);
const pk2 = [];
for (let Y = 2008; Y <= 2026; Y++) {
  const sc = (id) => { const tr = rows.get(id).filter((r) => r.close < `${Y}-01-01`), s = A.mySized(tr, '2001-01-01'); return { id, cagr: s.cagr, dd: s.dd, sx: A.streakX(tr).n }; };
  const one = sc('ONE'), q = A.SLOTS.map((id) => { const s = sc(id), b = sc(A.baseId(id)); return { ...s, ok: s.cagr > b.cagr && A.nbs(id).every((n) => sc(n).cagr > b.cagr) && s.dd >= one.dd && s.sx <= one.sx }; });
  const top = q.filter((x) => x.ok).reduce((b, x) => (!b || x.cagr > b.cagr ? x : b), null); pk2.push({ Y, pick: top ? top.id : 'F04L' });
}
log('(1) block-semantics picks:', pk2.map((p) => `${p.Y}:${p.pick}`).join(' '));
const R2 = A.walk(W, A.byYear(pk2), { from: '2008-01-01', to: '2026-12-31', skipMode: 'block' }), s2 = A.stats(R2.rows), one = A.stats(ONE), f4 = A.stats(S1.f4);
log('    block PICK:', A.fmt(s2));
const yb = A.yearsOf(ONE), yv = A.yearsOf(R2.rows), yOk = Object.keys(yb).filter((Y) => yv[Y].dd >= yb[Y].dd - 3).length;
log(`    gate: g1 ${s2.sx <= 16}; g2 loss ${s2.loss > one.loss} l/t ${s2.lossPT.toFixed(3)} vs ${f4.lossPT.toFixed(3)} ${s2.lossPT >= f4.lossPT} DD ${s2.dd.toFixed(2)} vs ${one.dd.toFixed(2)} ${s2.dd >= one.dd}; g3 CAGR ${s2.cagr >= one.cagr + 1} n/t ${s2.netPT.toFixed(3)} vs ${f4.netPT.toFixed(3)} ${s2.netPT >= f4.netPT} top5 ${s2.top5.toFixed(0)} ${s2.top5 >= one.top5}; g4 ${s2.medWin >= -s2.medLoss}; g5 ${yOk}/19`);
const wc = (id) => A.mySized(A.rec08(rows.get(id)), '2008-01-01').cagr;
for (const id of [...new Set(pk2.map((p) => p.pick))].filter((x) => x.includes('.'))) log(`    whole robust ${id}: ${wc(id).toFixed(2)} vs base ${wc(A.baseId(id)).toFixed(2)}; nb ${A.nbs(id).map((n) => `${n} ${wc(n).toFixed(2)}`).join(', ')}`);
// (2)
const baseRows = [...S1.f4.filter((r) => picks.find((p) => p.Y === +r.open.slice(0, 4)).pick.startsWith('L')), ...S1.b30.filter((r) => picks.find((p) => p.Y === +r.open.slice(0, 4)).pick.startsWith('B'))];
const k = (r) => `${r.sym}|${r.open}`, pkSet = new Set(rec.map(k)), bSet = new Set(baseRows.map(k));
const kept = baseRows.filter((r) => pkSet.has(k(r))), dropped = baseRows.filter((r) => !pkSet.has(k(r))), only = rec.filter((r) => !bSet.has(k(r)));
const sm = (a) => `${a.length} / losers ${a.filter((r) => r.pnl <= 0).length} / sum ${a.reduce((x, r) => x + r.pnl, 0).toFixed(0)}% / mean ${(a.reduce((x, r) => x + r.pnl, 0) / Math.max(1, a.length)).toFixed(2)}%`;
log(`(2) F-04 yearly-base trades (uncapped) ${baseRows.length}: kept by PICK ${sm(kept)}; dropped ${sm(dropped)}; PICK entries not in the base ${sm(only)}`);
for (let Y = 2008; Y <= 2026; Y++) { const f = (a) => a.filter((r) => +r.open.slice(0, 4) === Y); log(`    ${Y}: kept ${sm(f(kept))} | dropped ${sm(f(dropped))} | PICK-only ${sm(f(only))}`); }
for (const [nm, a, b] of [['2018-04', '2018-04-01', '2018-05-31'], ['2019-08', '2019-08-01', '2019-09-30'], ['2024-04', '2024-04-01', '2024-05-31'], ['2026-08', '2026-08-01', '2026-09-30']]) {
  const f = (x) => x.filter((r) => r.open >= a && r.open <= b), F4 = S1.f4.filter((r) => r.open >= a && r.open <= b);
  log(`    cluster ${nm}: F-04L ${sm(F4)} run ${A.streakX(F4).n} | base kept ${sm(f(kept))} | base dropped ${sm(f(dropped))} | PICK-only ${sm(f(only))} | PICK all ${sm(f(rec))} run ${A.streakX(f(rec)).n}`);
}
// (3)
function runsX(rows) { const a = [...rows].sort((x, y) => (x.close < y.close ? -1 : x.close > y.close ? 1 : x.sym < y.sym ? -1 : 1)), out = []; let cur = []; for (const r of a) { if (r.pnl <= 0) cur.push(r); else { if (cur.length) out.push(cur); cur = []; } } if (cur.length) out.push(cur); return out.sort((x, y) => y.length - x.length).slice(0, 3).map((c) => `${c.length} (exits ${c[0].close}..${c.at(-1).close}; entries ${c.map((r) => r.open).sort()[0]}..${c.map((r) => r.open).sort().at(-1)}; sum ${c.reduce((x, r) => x + r.pnl, 0).toFixed(0)}%)`); }
for (const [nm, r] of [['ONE', ONE], ['F-04L', S1.f4], ['F-04B30', S1.b30], ['PICK', rec], ['PICK block', R2.rows]]) log(`(3) ${nm} top exit-order losing runs: ${runsX(r).join(' | ')}`);
