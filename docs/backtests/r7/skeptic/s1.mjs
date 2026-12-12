// stage 1: EXAM check, market series, parity of every fixed variant (own book vs tool runBook), breaker activity
import fs from 'node:fs';
import * as A from './lib7.mjs';
const T7 = await import(A.B + 'r7-f04.mjs');
const t0 = Date.now();
const W = A.loadAll();
console.log('EGX100', W.U.symbols.length, 'extras', W.E.symbols.length, 'EXAM symbols loaded', W.examHit, 'exam list size', W.sp.exam.length, 'market-series mismatches vs tool', W.mism);
const L = { U: W.U, X: W.X, E: W.E, XE: W.XE }; const TS = T7.stocksOf(L);
const ids = ['F04L', ...Object.keys(A.KN)];
const out = {};
for (const id of ids) {
  const mine = A.book(W, id), tool = T7.runBook(TS, T7.knobs(id), W.Mk);
  const d = A.diff(mine.rows, tool.rows);
  const s = A.stats(A.rec08(mine.rows), '2008-01-01');
  out[id] = { n: mine.rows.length, diff: d, pauses: mine.pauses.length, toolTrig: tool.stats.triggers, nPaused: mine.nPaused, toolPaused: tool.stats.paused, s };
  console.log(id, 'mine', mine.rows.length, 'tool', tool.rows.length, 'diff', d, id[0] === 'K' ? `pauses ${mine.pauses.length}/${tool.stats.triggers} skipped ${mine.nPaused}/${tool.stats.paused}` : '', '|', A.fmt(s));
}
fs.writeFileSync('C:/Users/PC/AppData/Local/hermes/profiles/egx-skeptic/cache/scratch/r7/s1.json', JSON.stringify(out, null, 1));
console.log('time', ((Date.now() - t0) / 1000).toFixed(0), 's');
