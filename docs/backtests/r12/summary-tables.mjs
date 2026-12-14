// Builds the R12 results tables (marks vs ONE, generated, never by hand) from log.json + wf.json.
// Run: node docs/backtests/r12/summary-tables.mjs > docs/backtests/r12/tables.md
import fs from 'fs';
const d = new URL('.', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const log = JSON.parse(fs.readFileSync(d + 'log.json', 'utf8'));
const wf = JSON.parse(fs.readFileSync(d + 'wf.json', 'utf8'));
const W = log.whole;
const TOL = 3; // pt, sized tie-order noise (CAGR, SDD)
const f = (x, n = 1) => Number(x).toLocaleString('en-US', { minimumFractionDigits: n, maximumFractionDigits: n });
const pct = (x, n = 1, s = false) => (s && x > 0 ? '+' : x < 0 ? '−' : '') + f(Math.abs(x), n) + '%';
// col: [header, getter, formatter, dir (+1 higher better, -1 lower better, 0 none), noise]
const A = [
  ['T', (m) => m.n, (m) => f(m.n, 0), 0],
  ['W', (m) => m.wins, (m) => f(m.wins, 0), 1],
  ['L', (m) => m.n - m.wins, (m) => f(m.n - m.wins, 0), -1],
  ['WR', (m) => m.wr, (m) => pct(m.wr), 1],
  ['mW', (m) => m.medWin, (m) => pct(m.medWin, 2, true), 1],
  ['mL', (m) => Math.abs(m.medLoss), (m) => pct(m.medLoss, 2), -1],
  ['pay', (m) => m.payoff, (m) => f(m.payoff, 2), 1],
  ['aW', (m) => m.avgWin, (m) => pct(m.avgWin, 2, true), 1],
  ['aL', (m) => Math.abs(m.avgLoss), (m) => pct(m.avgLoss, 2), -1],
  ['0-2%', (m) => m.share02, (m) => pct(m.share02), -1],
];
const B = [
  ['TW', (m) => m.win, (m) => pct(m.win, 0, true), 1],
  ['TL', (m) => Math.abs(m.loss), (m) => pct(m.loss, 0), -1],
  ['L/T', (m) => Math.abs(m.lossPT), (m) => pct(m.lossPT, 2), -1],
  ['NET', (m) => m.net, (m) => pct(m.net, 0, true), 1],
  ['w/o5', (m) => m.top5, (m) => pct(m.top5, 0, true), 1],
  ['PF', (m) => m.pf, (m) => f(m.pf, 2), 1],
  ['STKe', (m) => m.streakE, (m) => f(m.streakE, 0), -1],
  ['STKx', (m) => m.streakX, (m) => f(m.streakX, 0), -1],
  ['DD', (m) => Math.abs(m.dd), (m) => pct(m.dd, 0), -1],
  ['CAGR', (m) => m.shf.cagr, (m) => pct(m.shf.cagr), 1, TOL],
  ['SDD', (m) => Math.abs(m.shf.dd), (m) => pct(m.shf.dd), -1, TOL],
];
const mark = (v, b, dir, noise) => {
  if (dir === 0) return '';
  if (Math.abs(v - b) < 1e-9) return ' ⚪';
  if (noise && Math.abs(v - b) <= noise) return ' ⚪';
  return (dir > 0) === (v > b) ? ' 🟢' : ' 🔴';
};
const table = (rows, cols) => {
  const one = rows[0][1];
  let o = '| M | ' + cols.map((c) => c[0]).join(' | ') + ' |\n|' + '---|'.repeat(cols.length + 1) + '\n';
  rows.forEach(([id, m], i) => {
    const base = i === 0;
    const cells = cols.map((c) => { if (base) return `**${c[2](m)}**`; const tie = c[2](m) === c[2](one); return c[2](m) + (tie ? ' ⚪' : mark(c[1](m), c[1](one), c[3], c[4])); });
    o += `| ${base ? `**${id}**` : id} | ${cells.join(' | ')} |\n`;
  });
  return o;
};
const both = (title, rows) => `### ${title}\n\n(a) Trade quality\n\n${table(rows, A)}\n(b) Money, streak, drawdown, sizing\n\n${table(rows, B)}\n`;
const gateRows = [['ONE', wf.one], ['PICK', wf.rec], ['F-04L', wf.f04l]];
const ids = Object.keys(W).filter((k) => k !== 'ONE');
const varRows = [['ONE', W.ONE.m], ...ids.map((id) => [id, W[id].m])];
const gateTxt = both('Gate set: walk-forward record (PICK) vs ONE, 2008–2026; F-04L reference', gateRows);
const varTxt = both('Every variant on the whole record, 2008–2026 (HINDSIGHT, information)', varRows);
// --splice <file>: replace TABLES_PLACEHOLDER in <file> with the whole-record tables (no hand transcription)
const sp = process.argv.indexOf('--splice');
if (sp > 0) {
  const file = process.argv[sp + 1], r = fs.readFileSync(file, 'utf8');
  if (!r.includes('TABLES_PLACEHOLDER')) throw new Error('no placeholder in ' + file);
  fs.writeFileSync(file, r.replace('TABLES_PLACEHOLDER', varTxt.slice(varTxt.indexOf('\n') + 1).trim()));
} else console.log(gateTxt + '\n' + varTxt);
