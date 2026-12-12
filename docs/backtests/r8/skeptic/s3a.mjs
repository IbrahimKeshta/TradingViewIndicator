// s3a: field check of ONE rows and stale-entry check of the PICK record
import fs from 'node:fs';
import * as A from './lib8.mjs';
const W = A.loadAll();
const ONE = A.R6.run6(W.U, W.X, A.R6.ONE_M, 'r6');
console.log(JSON.stringify(ONE[100]));
const S1 = JSON.parse(fs.readFileSync(A.SC + 's1.json', 'utf8'));
const bySym = new Map(W.stocks.map((s) => [s.sym, s]));
let stale = [];
for (const r of S1.rec) { const st = bySym.get(r.sym), i = r.openIdx, gap = (Date.parse(st.bars[i + 1].date) - Date.parse(st.bars[i].date)) / 864e5; if (gap > 10) stale.push(`${r.sym} ${r.open} -> entry ${st.bars[i + 1].date} (${gap} d) pnl ${r.pnl.toFixed(1)}`); }
console.log('PICK record trades whose next-open entry is > 10 calendar days after the signal:', stale.length); console.log(stale.join('\n'));
