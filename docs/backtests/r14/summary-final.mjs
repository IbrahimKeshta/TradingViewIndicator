// R14 user-summary tables: marks vs ONE generated here, never by hand.
// Usage: node docs/backtests/r14/summary-final.mjs [file]  (with a file: replaces TABLES_PLACEHOLDER in it)
// Rows: ONE (baseline), PICK (walk-forward record), best sized-CAGR variant per family (K, Q, M, H, R; whole record, hindsight).
// STK = mean over 20 shuffled same-day tie orders of the entry-order losing streak (ss.e). CAGR/SDD = sized 10-slot book, shuffle mean. Tie-noise band +-3 pt on CAGR and SDD.
import fs from 'fs';
const d = new URL('.', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const log = JSON.parse(fs.readFileSync(d + 'log.json', 'utf8'));
const wf = JSON.parse(fs.readFileSync(d + 'wf.json', 'utf8'));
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
const famOf = (id) => id.startsWith('R-') ? 'R' : id.includes('+') ? 'H' : id[0];
const skip = new Set(['ONE', 'Q-B70', 'Q-S20']); // neighbour-only runs are not family candidates
const fam = {};
for (const id of Object.keys(W)) { if (skip.has(id)) continue; const k = famOf(id); if (!fam[k] || W[id].m.shf.cagr > W[fam[k]].m.shf.cagr) fam[k] = id; }
const best = ['K', 'Q', 'M', 'H', 'R'].map((k) => fam[k]);
const rows = [['ONE', W.ONE.m], ['PICK', wf.rec], ...best.map((id) => [id, W[id].m])];
const out = `Family bests (highest sized CAGR in each family, whole record, hindsight): ${best.join(', ')}\n\n(a) Trade quality\n\n${table(rows, A)}\n(b) Money, streak, drawdown, sizing\n\n${table(rows, B)}`;
const file = process.argv[2];
if (file) fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('TABLES_PLACEHOLDER', out));
else console.log(out);
