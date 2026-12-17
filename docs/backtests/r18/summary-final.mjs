// R18 user-summary tables: marks vs ONE generated here, never by hand. Usage: node docs/backtests/r18/summary-final.mjs [file] (replaces TABLES_PLACEHOLDER)
// Rows: ONE (baseline, bold), PICK (walk-forward record), family bests = smallest average loser among rows with WR >= 58% (whole record, hindsight), ranked by aL.
// Families: part 1 by round (r10, r11, r12, r13, r14, r17; r7 has no row at WR >= 58%) and part 2 by stop type (TT, MA, VS, VK, PA).
// Sized figures = 10-slot book, mean of 20 shuffled tie orders (CAGR, DD). SDD and avgR are not produced by the r18 tool: SDD is omitted, NPT (net per trade) replaces avgR.
// Noise band +-3 pt on CAGR and DD. G = mean ln-return per trade x100. STK = mean shuffled entry streak.
import fs from 'fs';
const d = new URL('.', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const J = f => JSON.parse(fs.readFileSync(d + f, 'utf8'));
const R = J('rescore.json'), G = J('log.json'), W = J('wf.json');
const TOL = 3;
const f = (x, n = 1) => Number(x).toLocaleString('en-US', { minimumFractionDigits: n, maximumFractionDigits: n });
const pct = (x, n = 1, s = false) => (s && x > 0 ? '+' : x < 0 ? '−' : '') + f(Math.abs(x), n) + '%';
const wins = m => Math.round(m.n * m.wr / 100);
const A = [['T', m => m.n, m => f(m.n, 0), 0], ['W', wins, m => f(wins(m), 0), 1], ['L', m => m.n - wins(m), m => f(m.n - wins(m), 0), -1],
  ['WR', m => m.wr, m => pct(m.wr), 1], ['mW', m => m.mW, m => pct(m.mW, 2, true), 1], ['mL', m => Math.abs(m.mL), m => pct(m.mL, 2), -1],
  ['pay', m => m.payoff, m => f(m.payoff, 2), 1], ['aW', m => m.aW, m => pct(m.aW, 2, true), 1], ['aL', m => Math.abs(m.aL), m => pct(m.aL, 2), -1],
  ['0-2%', m => m.share02, m => pct(m.share02), -1], ['L10', m => m.L10, m => pct(m.L10), -1], ['worst', m => Math.abs(m.worst), m => pct(m.worst), -1]];
const B = [['TW', m => m.win, m => pct(m.win, 0, true), 1], ['TL', m => Math.abs(m.loss), m => pct(m.loss, 0), -1], ['NET', m => m.net, m => pct(m.net, 0, true), 1],
  ['w/o top5', m => m.top5, m => pct(m.top5, 0, true), 1], ['PF', m => m.pf, m => f(m.pf, 2), 1], ['NPT', m => m.netPT, m => pct(m.netPT, 2, true), 1],
  ['G', m => m.G, m => f(m.G, 3), 1], ['STK', m => m.ssE, m => f(m.ssE, 1), -1], ['DD', m => Math.abs(m.dd), m => pct(m.dd), -1, TOL], ['CAGR', m => m.cagr, m => pct(m.cagr), 1, TOL]];
const mark = (v, b, dir, noise) => (Math.abs(v - b) < 1e-9 || (noise && Math.abs(v - b) <= noise)) ? ' ⚪' : (dir > 0) === (v > b) ? ' 🟢' : ' 🔴';
const all = { ...Object.fromEntries(Object.entries(R.M).filter(([k]) => k !== 'ONE')), ...Object.fromEntries(Object.entries(G.whole).filter(([k]) => k !== 'ONE').map(([k, v]) => [k, v.m])) };
const fam = id => /^r\d+:/.test(id) ? id.split(':')[0] : id.slice(0, 2);
const fams = {};
for (const [id, m] of Object.entries(all)) { if (m.wr < 58) continue; const k = fam(id); if (!fams[k] || Math.abs(m.aL) < Math.abs(all[fams[k]].aL)) fams[k] = id; }
const bests = Object.values(fams).sort((a, b) => Math.abs(all[a].aL) - Math.abs(all[b].aL));
const rows = [['ONE', R.M.ONE], ['PICK', W.rec], ...bests.map(i => [i, all[i]])];
const table = cols => {
  const one = rows[0][1];
  let o = '| M | ' + cols.map(c => c[0]).join(' | ') + ' |\n|' + '---|'.repeat(cols.length + 1) + '\n';
  rows.forEach(([id, m], i) => {
    const cells = cols.map(c => {
      const s = c[2](m);
      if (i === 0) return `**${s}**`;
      if (c[3] === 0) return s;
      return s + (s === c[2](one) ? ' ⚪' : mark(c[1](m), c[1](one), c[3], c[4]));
    });
    o += `| ${i === 0 ? '**ONE**' : id} | ${cells.join(' | ')} |\n`;
  });
  return o;
};
const out = `Rows: ${rows.map(r => r[0]).join(', ')}.\n\n(a) Trade quality\n\n${table(A)}\n(b) Money, streak, sizing\n\n${table(B)}`;
const file = process.argv[2];
if (file) fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('TABLES_PLACEHOLDER', out)); else console.log(out);
