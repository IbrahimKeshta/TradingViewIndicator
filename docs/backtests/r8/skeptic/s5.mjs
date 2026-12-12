// s5: protocol line "The first year falls back to F-04L" read literally: the record with 2008 = F04L (uncapped), rest unchanged.
import fs from 'node:fs';
import * as A from './lib8.mjs';
const W = A.loadAll(), S1 = JSON.parse(fs.readFileSync(A.SC + 's1.json', 'utf8'));
const p2 = S1.picks.map((p) => (p.Y === 2008 ? { Y: 2008, pick: 'F04L' } : p));
const R = A.walk(W, A.byYear(p2), { from: '2008-01-01', to: '2026-12-31' }), s = A.stats(R.rows), one = A.stats(S1.one), f4 = A.stats(S1.f4);
console.log('2008=F04L record:', A.fmt(s));
console.log(`gate: g1 ${s.sx <= 16}; l/t ${s.lossPT.toFixed(3)} vs ${f4.lossPT.toFixed(3)}; DD ${s.dd.toFixed(2)} vs ${one.dd.toFixed(2)}; CAGR ${s.cagr.toFixed(2)} vs ${(one.cagr + 1).toFixed(2)}; n/t ${s.netPT.toFixed(3)} vs ${f4.netPT.toFixed(3)}; top5 ${s.top5.toFixed(0)} vs ${one.top5.toFixed(0)}`);
const yb = A.yearsOf(S1.one), yv = A.yearsOf(R.rows); console.log('years ok', Object.keys(yb).filter((Y) => yv[Y].dd >= yb[Y].dd - 3).length, '/19; 2008', yv[2008].ret.toFixed(1), yv[2008].dd.toFixed(1));
