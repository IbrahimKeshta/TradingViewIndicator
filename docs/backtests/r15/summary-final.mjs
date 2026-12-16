// R15 user-summary tables: marks vs ONE generated here, never by hand.
// Usage: node docs/backtests/r15/summary-final.mjs [file]  (with a file: replaces TABLES_PLACEHOLDER in it)
// Rows: ONE (baseline), PICK (walk-forward record), best sized-CAGR variant per family T0..T4 (whole record, hindsight), X5-T0-N2 (most adds).
// STK = mean over 20 shuffled same-day tie orders of the entry-order losing streak (ss.e). CAGR/SDD = sized 10-slot book, shuffle mean. Tie-noise band +-3 pt on CAGR and SDD.
// Base-leg rows (view c) parse the per-variant base WR/net from log-raw.md section 3, because log.json keeps only the displaced/extra counts for base legs.
import fs from 'fs';
const d = new URL('.', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const log = JSON.parse(fs.readFileSync(d + 'log.json', 'utf8'));
const wf = JSON.parse(fs.readFileSync(d + 'wf.json', 'utf8'));
const raw = fs.readFileSync(d + 'log-raw.md', 'utf8');
const W = log.whole, TOL = 3;
const f = (x, n = 1) => Number(x).toLocaleString('en-US', { minimumFractionDigits: n, maximumFractionDigits: n });
const pct = (x, n = 1, s = false) => (s && x > 0 ? '+' : x < 0 ? '−' : '') + f(Math.abs(x), n) + '%';
const A = [
  ['T', (m) => m.n, (m) => f(m.n, 0), 0], ['W', (m) => m.wins, (m) => f(m.wins, 0), 1], ['L', (m) => m.n - m.wins, (m) => f(m.n - m.wins, 0), -1],
  ['WR', (m) => m.wr, (m) => pct(m.wr), 1], ['mW', (m) => m.medWin, (m) => pct(m.medWin, 2, true), 1],
  ['mL', (m) => Math.abs(m.medLoss), (m) => pct(m.medLoss, 2), -1], ['pay', (m) => m.payoff, (m) => f(m.payoff, 2), 1],
  ['aW', (m) => m.avgWin, (m) => pct(m.avgWin, 2, true), 1], ['aL', (m) => Math.abs(m.avgLoss), (m) => pct(m.avgLoss, 2), -1],
  ['0-2%', (m) => m.share02, (m) => pct(m.share02), -1]];
const B = [
  ['TW', (m) => m.win, (m) => pct(m.win, 0, true), 1], ['TL', (m) => Math.abs(m.loss), (m) => pct(m.loss, 0), -1],
  ['NETs', (m) => m.net, (m) => pct(m.net, 0, true), 1], ['w/o top5', (m) => m.top5, (m) => pct(m.top5, 0, true), 1],
  ['PF', (m) => m.pf, (m) => f(m.pf, 2), 1], ['avgR', (m) => m.netPT / Math.abs(m.avgLoss), (m) => f(m.netPT / Math.abs(m.avgLoss), 2), 1],
  ['STK', (m) => m.ss.e, (m) => f(m.ss.e, 1), -1], ['DD', (m) => Math.abs(m.dd), (m) => pct(m.dd, 0), -1],
  ['CAGR', (m) => m.shf.cagr, (m) => pct(m.shf.cagr), 1, TOL], ['SDD', (m) => Math.abs(m.shf.dd), (m) => pct(m.shf.dd), -1, TOL]];
const mark = (v, b, dir, noise) => (Math.abs(v - b) < 1e-9 || (noise && Math.abs(v - b) <= noise)) ? ' ⚪' : (dir > 0) === (v > b) ? ' 🟢' : ' 🔴';
const table = (rows, cols) => {
  const one = rows[0][1];
  let o = '| M | ' + cols.map((c) => c[0]).join(' | ') + ' |\n|' + '---|'.repeat(cols.length + 1) + '\n';
  rows.forEach(([id, m], i) => {
    const cells = cols.map((c) => i === 0 ? `**${c[2](m)}**` : c[3] === 0 ? c[2](m) : c[2](m) + (c[2](m) === c[2](one) ? ' ⚪' : mark(c[1](m), c[1](one), c[3], c[4])));
    o += `| ${i === 0 ? `**${id}**` : id} | ${cells.join(' | ')} |\n`;
  });
  return o;
};
const best = log.familyBest, ids = [...best, 'X5-T0-N2'];
const rows = [['ONE', W.ONE.m], ['PICK', wf.rec], ...ids.map((id) => [id, W[id].m])];

// view c: base legs and add legs, parsed from log-raw.md section 3
const baseOf = (id) => {
  const line = raw.split('\n').find((l) => l.startsWith(`| ${id} | `) && l.includes(' (−'));
  const c = line.split('|').map((s) => s.trim());
  const [bn, bwr, bnet] = [c[2].match(/^([\d,]+) \(−(\d+) \/ \+(\d+)\)/), c[3].match(/^([\d.]+)% \/ ([+−][\d,]+)%/), 0];
  return { n: +bn[1].replace(/,/g, ''), missing: +bn[2], extra: +bn[3], wr: +bwr[1], net: (bwr[2][0] === '−' ? -1 : 1) * +bwr[2].slice(1).replace(/,/g, '') };
};
const one = W.ONE.m;
const C = [['bT', (r) => r.b.n, (r) => f(r.b.n, 0), 0], ['bMiss', (r) => r.b.missing, (r) => (r.b.missing ? '−' : '') + f(r.b.missing, 0), 0], ['bWR', (r) => r.b.wr, (r) => pct(r.b.wr), 1],
  ['bNET', (r) => r.b.net, (r) => pct(r.b.net, 0, true), 1], ['aT', (r) => r.a.n, (r) => f(r.a.n, 0), 0], ['aWR', (r) => r.a.wr, (r) => pct(r.a.wr), 1],
  ['amW', (r) => r.a.medWin, (r) => pct(r.a.medWin, 2, true), 1], ['amL', (r) => Math.abs(r.a.medLoss), (r) => pct(r.a.medLoss, 2), -1],
  ['aaL', (r) => Math.abs(r.a.avgLoss), (r) => pct(r.a.avgLoss, 2), -1], ['aL/t', (r) => Math.abs(r.a.lossPT), (r) => pct(r.a.lossPT, 2), -1],
  ['aNET', (r) => r.a.net, (r) => pct(r.a.net, 0, true), 0]];
const oneR = { b: { n: one.n, missing: 0, wr: one.wr, net: one.net }, a: { n: 0, wr: one.wr, medWin: one.medWin, medLoss: one.medLoss, avgLoss: one.avgLoss, lossPT: one.lossPT, net: one.net } };
const vrows = [['ONE', oneR], ...ids.map((id) => [id, { b: baseOf(id), a: log.views[id].add }])];
// ONE row in the add-leg columns shows ONE's own per-trade figures as the yardstick; its total columns are dashes
let c = '| M | ' + C.map((x) => x[0]).join(' | ') + ' |\n|' + '---|'.repeat(C.length + 1) + '\n';
vrows.forEach(([id, r], i) => {
  const cells = C.map((x, k) => {
    if (i === 0) return k >= 4 && (x[0] === 'aT' || x[0] === 'aNET') ? '**—**' : `**${x[2](r)}**`;
    return x[3] === 0 ? x[2](r) : x[2](r) + (x[2](r) === x[2](vrows[0][1]) ? ' ⚪' : mark(x[1](r), x[1](vrows[0][1]), x[3]));
  });
  c += `| ${i === 0 ? '**ONE**' : id} | ${cells.join(' | ')} |\n`;
});
const out = `Family bests (highest sized CAGR in each trust family, whole record, hindsight): ${best.join(', ')}; plus X5-T0-N2 (most adds)\n\n(a) Trade quality, combined book (base + add legs)\n\n${table(rows, A)}\n(b) Money, streak, drawdown, sizing, combined book\n\n${table(rows, B)}\n(c) Base legs (b…) and add legs (a…) apart. Add-leg marks are vs ONE's own per-trade figures (ONE row repeats them)\n\n${c}`;
const file = process.argv[2];
if (file) fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('TABLES_PLACEHOLDER', out));
else console.log(out);
