// R12 user-summary tables: marks vs ONE are generated here, never by hand.
// Usage: node docs/backtests/r12/summary-final.mjs [file]   (with a file: replaces TABLES_PLACEHOLDER in it)
// Rows: ONE (baseline), PICK (walk-forward record), best-NET variant of each family (whole record, hindsight).
import fs from 'fs';
const d = new URL('.', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const log = JSON.parse(fs.readFileSync(d + 'log.json', 'utf8'));
const wf = JSON.parse(fs.readFileSync(d + 'wf.json', 'utf8'));
const W = log.whole;
const TOL = 3; // pt, sized tie-order noise (CAGR, SDD)
const f = (x, n = 1) => Number(x).toLocaleString('en-US', { minimumFractionDigits: n, maximumFractionDigits: n });
const pct = (x, n = 1, s = false) => (s && x > 0 ? '+' : x < 0 ? '−' : '') + f(Math.abs(x), n) + '%';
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
  ['NET', (m) => m.net, (m) => pct(m.net, 0, true), 1],
  ['w/o top5', (m) => m.top5, (m) => pct(m.top5, 0, true), 1],
  ['PF', (m) => m.pf, (m) => f(m.pf, 2), 1],
  ['STK', (m) => m.streakE, (m) => f(m.streakE, 0), -1],
  ['DD', (m) => Math.abs(m.dd), (m) => pct(m.dd, 0), -1],
  ['CAGR', (m) => m.shf.cagr, (m) => pct(m.shf.cagr), 1, TOL],
  ['SDD', (m) => Math.abs(m.shf.dd), (m) => pct(m.shf.dd), -1, TOL],
];
const mark = (v, b, dir, noise) => {
  if (dir === 0) return '';
  if (Math.abs(v - b) < 1e-9 || (noise && Math.abs(v - b) <= noise)) return ' ⚪';
  return (dir > 0) === (v > b) ? ' 🟢' : ' 🔴';
};
const table = (rows, cols) => {
  const one = rows[0][1];
  let o = '| M | ' + cols.map((c) => c[0]).join(' | ') + ' |\n|' + '---|'.repeat(cols.length + 1) + '\n';
  rows.forEach(([id, m], i) => {
    const base = i === 0;
    const cells = cols.map((c) => {
      if (base) return `**${c[2](m)}**`;
      if (c[2](m) === c[2](one)) return c[2](m) + ' ⚪';
      return c[2](m) + mark(c[1](m), c[1](one), c[3], c[4]);
    });
    o += `| ${base ? `**${id}**` : id} | ${cells.join(' | ')} |\n`;
  });
  return o;
};
const ids = Object.keys(W).filter((k) => k !== 'ONE');
const fam = {};
for (const id of ids) { const k = id[0]; if (!fam[k] || W[id].m.net > W[fam[k]].m.net) fam[k] = id; }
const best = Object.values(fam);
const rows = [['ONE', W.ONE.m], ['PICK', wf.rec], ...best.map((id) => [id, W[id].m]), ['D04', W.D04.m]]; // D04 = skeptic's equal-DD heat-exit lead (extra row)
const out = `Family bests (highest NET in each family): ${best.join(', ')}\n\n(a) Trade quality\n\n${table(rows, A)}\n(b) Money, streak, drawdown, sizing\n\n${table(rows, B)}`;
const file = process.argv[2];
if (file) fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('TABLES_PLACEHOLDER', out));
else console.log(out);
