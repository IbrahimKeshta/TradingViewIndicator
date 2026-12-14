// node docs/backtests/r14/summary-tables.mjs > docs/backtests/r14/summary-tables.md
// Compact whole-record tables (HINDSIGHT) and the gate-set state table from log.json / wf.json; marks vs ONE generated here.
import fs from 'node:fs';
const dir = new URL('.', import.meta.url), rd = (f) => JSON.parse(fs.readFileSync(new URL(f, dir), 'utf8'));
const L = rd('log.json'), W = rd('wf.json');
const fx = (x, d) => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(d);
const fi = (x) => (x < 0 ? '−' : '') + Math.round(Math.abs(x)).toLocaleString('en-US');
// [header, value fn, format fn, direction (+1 higher better, -1 lower better, 0 none)]
const A = [['Trades', (m) => m.n, (v) => fi(v), 0], ['WR', (m) => m.wr, (v) => v.toFixed(1) + '%', 1], ['Med win', (m) => m.medWin, (v) => fx(v, 2) + '%', 1],
  ['Med loss', (m) => m.medLoss, (v) => fx(v, 2) + '%', 1], ['Payoff', (m) => m.payoff, (v) => v.toFixed(2), 1], ['0–2% wins', (m) => m.share02, (v) => v.toFixed(1) + '%', -1],
  ['Avg loser', (m) => m.avgLoss, (v) => fx(v, 2) + '%', 1], ['Total loss', (m) => m.loss, (v) => fi(v) + '%', 1], ['Loss/t', (m) => m.lossPT, (v) => fx(v, 2) + '%', 1]];
const B = [['Net', (m) => m.net, (v) => (v >= 0 ? '+' : '') + fi(v) + '%', 1], ['Net/t', (m) => m.netPT, (v) => fx(v, 2) + '%', 1], ['Net w/o top 5%', (m) => m.top5, (v) => (v >= 0 ? '+' : '') + fi(v) + '%', 1],
  ['PF', (m) => m.pf, (v) => v.toFixed(2), 1], ['Streak E (shuf)', (m) => m.ss.e, (v) => v.toFixed(1), -1], ['Streak X (shuf)', (m) => m.ss.x, (v) => v.toFixed(1), -1],
  ['Sized CAGR', (m) => m.shf.cagr, (v) => v.toFixed(1) + '%', 1], ['Sized DD', (m) => m.shf.dd, (v) => v.toFixed(1) + '%', 1]];
function table(rows, cols, base) {
  const o = [`| Model | ${cols.map((c) => c[0]).join(' | ')} |`, '|---|' + '---|'.repeat(cols.length)];
  for (const [lab, m] of rows) {
    const isB = m === base;
    const cells = cols.map(([, f, fmt, dir]) => { const v = f(m), b = f(base), s = fmt(v); if (isB) return `**${s}**`; const vr = +fmt(v).replace(/[^0-9.\-−]/g, '').replace('−', '-'), br = +fmt(b).replace(/[^0-9.\-−]/g, '').replace('−', '-'); return !dir || vr === br ? s : s + ((dir > 0 ? vr > br : vr < br) ? ' 🟢' : ' 🔴'); });
    o.push(`| ${isB ? `**${lab}**` : lab} | ${cells.join(' | ')} |`);
  }
  return o.join('\n');
}
const ids = Object.keys(L.whole), base = L.whole.ONE.m, rows = ids.map((id) => [id + (L.whole[id].q ? ' Q' : ''), L.whole[id].m]);
console.log('## Whole record 2008–2026 per variant (HINDSIGHT; `log.json`; Q = meets the selection rule on the whole window)\n');
console.log('(a) Trade quality and losses\n'); console.log(table(rows, A, base));
console.log('\n(b) Money, streaks (mean of 20 shuffled tie orders), sized book (1% risk, 10 slots, 1×, mean of 20 tie orders)\n'); console.log(table(rows, B, base));
const S = W.sets['A. Whole record, 2008–2026 (the gate set)'], srows = [['ONE', S.ONE], ['PICK', S.PICK], ['F-04L', S['F-04L']]];
console.log('\n## Gate set: walk-forward PICK vs ONE (F-04L reference), 2008–2026 (`wf.json`)\n');
console.log('(a)\n'); console.log(table(srows, A, S.ONE)); console.log('\n(b)\n'); console.log(table(srows, B, S.ONE));
for (const k of ['B. Opened before 2020', 'C. Opened 2020 or later']) {
  const T = W.sets[k], r = [['ONE', T.ONE], ['PICK', T.PICK], ['F-04L', T['F-04L']]];
  console.log(`\n### ${k}\n`); console.log(table(r, A, T.ONE)); console.log(''); console.log(table(r, B, T.ONE));
}
