// R17 user-summary tables: marks vs ONE generated here, never by hand. Usage: node docs/backtests/r17/summary-final.mjs [file] (replaces TABLES_PLACEHOLDER)
// Rows: ONE (baseline, bold), PICK (walk-forward record = ONE, 19/19 fallback), family bests by mean sized CAGR (whole record, hindsight), R-T0-k20 (largest median win).
// Sized figures = 10-slot book, mean of 20 shuffled tie orders (CAGR, DD); SDD = worst DD of the 20 orders. STK = mean shuffled ENTRY streak. NET = summed % of all record trades.
// Noise band +-3 pt on CAGR, DD, SDD. avgR is not produced by the r17 tool; NPT (net per trade, %) replaces it.
import fs from 'fs';
const d = new URL('.', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const log = JSON.parse(fs.readFileSync(d + 'log.json', 'utf8'));
const wf = JSON.parse(fs.readFileSync(d + 'wf.json', 'utf8'));
const TOL = 3;
const f = (x, n = 1) => Number(x).toLocaleString('en-US', { minimumFractionDigits: n, maximumFractionDigits: n });
const pct = (x, n = 1, s = false) => (s && x > 0 ? '+' : x < 0 ? '−' : '') + f(Math.abs(x), n) + '%';
const A = [['T', m => m.n, m => f(m.n, 0), 0], ['W', m => m.wins, m => f(m.wins, 0), 1], ['L', m => m.n - m.wins, m => f(m.n - m.wins, 0), -1],
  ['WR', m => m.wr, m => pct(m.wr), 1], ['mW', m => m.medWin, m => pct(m.medWin, 2, true), 1], ['mL', m => Math.abs(m.medLoss), m => pct(m.medLoss, 2), -1],
  ['pay', m => m.payoff, m => f(m.payoff, 2), 1], ['aW', m => m.avgWin, m => pct(m.avgWin, 2, true), 1], ['aL', m => Math.abs(m.avgLoss), m => pct(m.avgLoss, 2), -1],
  ['0-2%', m => m.share02, m => pct(m.share02), -1]];
const B = [['TW', m => m.win, m => pct(m.win, 0, true), 1], ['TL', m => Math.abs(m.loss), m => pct(m.loss, 0), -1], ['NET', m => m.net, m => pct(m.net, 0, true), 1],
  ['w/o top5', m => m.top5, m => pct(m.top5, 0, true), 1], ['PF', m => m.pf, m => f(m.pf, 2), 1], ['NPT', m => m.netPT, m => pct(m.netPT, 2, true), 1],
  ['STK', m => m.ss.e, m => f(m.ss.e, 1), -1], ['DD', m => Math.abs(m.shf.dd), m => pct(m.shf.dd), -1, TOL], ['CAGR', m => m.shf.cagr, m => pct(m.shf.cagr), 1, TOL],
  ['SDD', m => Math.abs(m.shf.ddMin), m => pct(m.shf.ddMin), -1, TOL]];
const mark = (v, b, dir, noise) => (Math.abs(v - b) < 1e-9 || (noise && Math.abs(v - b) <= noise)) ? ' ⚪' : (dir > 0) === (v > b) ? ' 🟢' : ' 🔴';
const W = log.whole;
const fam = { R: Object.keys(W).filter(k => k.startsWith('R-')), RC: Object.keys(W).filter(k => k.startsWith('RC-')), H50: Object.keys(W).filter(k => k.startsWith('H50')) };
const best = Object.values(fam).map(ids => ids.reduce((a, b) => (W[b].m.shf.cagr > W[a].m.shf.cagr ? b : a)));
const ids = [...new Set([...best, 'R-T0-k20'])];
const rows = [['ONE', W.ONE.m], ['PICK', wf.rec], ...ids.map(i => [i, W[i].m])];
if (!wf.rec.shf || !wf.rec.ss) throw new Error('PICK lacks shf/ss');
const table = (cols) => {
  const one = rows[0][1];
  let o = '| M | ' + cols.map(c => c[0]).join(' | ') + ' |\n|' + '---|'.repeat(cols.length + 1) + '\n';
  rows.forEach(([id, m], i) => {
    const cells = cols.map(c => {
      let s = c[2](m);
      if (i === 0) return `**${s}**`;
      if (c[3] === 0) return s;
      return s + (s === c[2](one) ? ' ⚪' : mark(c[1](m), c[1](one), c[3], c[4]));
    });
    o += `| ${i === 0 ? '**ONE**' : id} | ${cells.join(' | ')} |\n`;
  });
  return o;
};
const out = `Rows: ${rows.map(r => r[0]).join(', ')}. Family bests = highest mean sized CAGR in R, RC and H50 (whole record, hindsight).\n\n(a) Trade quality\n\n${table(A)}\n(b) Money, streak, drawdown, sizing\n\n${table(B)}`;
const file = process.argv[2];
if (file) fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('TABLES_PLACEHOLDER', out)); else console.log(out);
