// R16 user-summary tables: marks vs B-RND generated here, never by hand.
// Usage: node docs/backtests/r16/summary-final.mjs [file]  (with a file: replaces TABLES_PLACEHOLDER in it)
// Rows: B-RND (baseline, bold), B-FAM, PICK (walk-forward record), best sized-CAGR variant per family (whole record, 8 slots, hindsight).
// All stats are of the trades the 8-slot book takes, mean of 20 shuffled tie orders. STK = mean of the 20 shuffled-order entry streaks (sE).
// NET = summed % of taken trades. SNET = sized-book net = (final equity - 1), mean of 20. CAGR / DD = sized 8-slot book (mean); SDD = worst DD of the 20 orders.
// Tie-noise band: +-3 pt on CAGR, DD, SDD (B-RND's own 20-seed range is 8.3...12.8 CAGR).
import fs from 'fs';
const d = new URL('.', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const log = JSON.parse(fs.readFileSync(d + 'log.json', 'utf8'));
const wf = JSON.parse(fs.readFileSync(d + 'wf.json', 'utf8'));
const TOL = 3;
const f = (x, n = 1) => Number(x).toLocaleString('en-US', { minimumFractionDigits: n, maximumFractionDigits: n });
const pct = (x, n = 1, s = false) => (s && x > 0 ? '+' : x < 0 ? '−' : '') + f(Math.abs(x), n) + '%';
const A = [
  ['T', (m) => m.n, (m) => f(m.n, 0), 0], ['W', (m) => m.wins, (m) => f(m.wins, 0), 1], ['L', (m) => m.n - m.wins, (m) => f(m.n - m.wins, 0), -1],
  ['WR', (m) => m.wr, (m) => pct(m.wr), 1], ['mW', (m) => m.medWin, (m) => pct(m.medWin, 2, true), 1],
  ['mL', (m) => Math.abs(m.medLoss), (m) => pct(m.medLoss, 2), -1], ['pay', (m) => m.payoff, (m) => f(m.payoff, 2), 1],
  ['aW', (m) => m.avgWin, (m) => pct(m.avgWin, 2, true), 1], ['aL', (m) => Math.abs(m.avgLoss), (m) => pct(m.avgLoss, 2), -1],
  ['0-2%', (m) => m.share02, (m) => pct(m.share02), -1]];
const ddW = (m) => (m.ddMin !== undefined ? m.ddMin : m.dd);
const B = [
  ['TW', (m) => m.win, (m) => pct(m.win, 0, true), 1], ['TL', (m) => Math.abs(m.loss), (m) => pct(m.loss, 0), -1],
  ['NET', (m) => m.net, (m) => pct(m.net, 0, true), 1], ['w/o top5', (m) => m.top5, (m) => pct(m.top5, 0, true), 1],
  ['PF', (m) => m.pf, (m) => f(m.pf, 2), 1], ['avgR', (m) => m.meanR, (m) => f(m.meanR, 3), 1],
  ['STK', (m) => m.sE, (m) => f(m.sE, 1), -1],
  ['SNET', (m) => (m.final - 1) * 100, (m) => pct((m.final - 1) * 100, 0, true), 1],
  ['CAGR', (m) => m.cagr, (m) => pct(m.cagr), 1, TOL], ['DD', (m) => Math.abs(m.dd), (m) => pct(m.dd), -1, TOL],
  ['SDD', (m) => Math.abs(ddW(m)), (m) => pct(ddW(m)), -1, TOL]];
const mark = (v, b, dir, noise) => (Math.abs(v - b) < 1e-9 || (noise && Math.abs(v - b) <= noise)) ? ' ⚪' : (dir > 0) === (v > b) ? ' 🟢' : ' 🔴';
const table = (rows, cols) => {
  const one = rows[0][1];
  let o = '| M | ' + cols.map((c) => c[0]).join(' | ') + ' |\n|' + '---|'.repeat(cols.length + 1) + '\n';
  rows.forEach(([id, m], i) => {
    const cells = cols.map((c) => {
      let s = c[2](m);
      if (i === 0) { if (c[0] === 'CAGR') s += ` (${f(m.cagrMin)}…${f(m.cagrMax)})`; return `**${s}**`; }
      if (c[3] === 0) return s;
      return s + (s === c[2](one) ? ' ⚪' : mark(c[1](m), c[1](one), c[3], c[4]));
    });
    o += `| ${i === 0 ? `**${id}**` : id} | ${cells.join(' | ')} |\n`;
  });
  return o;
};
const W = log.whole;
// family best = highest mean sized CAGR among that family's variants (8 slots, whole record)
const fams = { K1: ['K1-W0', 'K1-W3', 'K1-W5'], K2: ['K2-W0', 'K2-W3', 'K2-W5'], K3: ['K3-W0', 'K3-W3', 'K3-W5'], K4: ['K4-W0', 'K4-W3', 'K4-W5'],
  K5: ['K5-W0', 'K5-W3', 'K5-W5'], K6: ['K6-W0', 'K6-W3', 'K6-W5'], KC: ['KC-W0', 'KC-W3', 'KC-W5'], S: ['S10', 'S20', 'S40'] };
const best = Object.values(fams).map((ids) => ids.reduce((a, b) => (W[b].m8.cagr > W[a].m8.cagr ? b : a)));
const rows = [['B-RND', W['B-RND'].m8], ['B-FAM', W['B-FAM'].m8], ['PICK', wf.rec], ...best.map((id) => [id, W[id].m8])];
const t10 = `10 slots (same books, 20 tie orders): B-RND CAGR ${pct(wf.s10.b.cagr, 2)} / DD ${pct(wf.s10.b.dd, 1)} (range ${f(wf.s10.b.cagrMin)}…${f(wf.s10.b.cagrMax)}); PICK ${pct(wf.s10.v.cagr, 2)} / ${pct(wf.s10.v.dd, 1)}; B-FAM ${pct(wf.s10.f.cagr, 2)} / ${pct(wf.s10.f.dd, 1)}.`;
const out = `Family bests (highest sized CAGR in each family, whole record, hindsight): ${best.join(', ')}\n\n(a) Trade quality, trades the 8-slot book takes\n\n${table(rows, A)}\n(b) Money, streak, drawdown, sizing\n\n${table(rows, B)}\n${t10}\n`;
const file = process.argv[2];
if (file) fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('TABLES_PLACEHOLDER', out));
else console.log(out);
