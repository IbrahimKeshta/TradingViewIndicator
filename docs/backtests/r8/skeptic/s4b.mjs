// s4b: capped-out signals of the PICK record by year (all, and unique by stock + would-be exit), to reconcile with s4 (2)
import fs from 'node:fs';
import * as A from './lib8.mjs';
const S1 = JSON.parse(fs.readFileSync(A.SC + 's1.json', 'utf8'));
for (let Y = 2008; Y <= 2026; Y++) {
  const a = S1.skips.filter((s) => +s.open.slice(0, 4) === Y), u = new Map(); for (const s of a) if (!u.has(`${s.sym}|${s.close}`)) u.set(`${s.sym}|${s.close}`, s);
  const U = [...u.values()], m = (x) => (x.reduce((p, r) => p + r.pnl, 0) / Math.max(1, x.length)).toFixed(2);
  console.log(`${Y}: skipped ${a.length} mean ${m(a)}% WR ${(100 * a.filter((r) => r.pnl > 0).length / Math.max(1, a.length)).toFixed(0)}% | unique ${U.length} mean ${m(U)}% WR ${(100 * U.filter((r) => r.pnl > 0).length / Math.max(1, U.length)).toFixed(0)}% | by cap U ${a.filter((s) => s.whyCap === 'U').length} N ${a.filter((s) => s.whyCap === 'N').length}`);
}
const all = new Map(); for (const s of S1.skips) if (!all.has(`${s.sym}|${s.close}`)) all.set(`${s.sym}|${s.close}`, s);
const U = [...all.values()]; console.log('all years unique', U.length, 'mean', (U.reduce((p, r) => p + r.pnl, 0) / U.length).toFixed(2), 'median', A.med(U.map((r) => r.pnl)).toFixed(2));
