// R19 Phase B user-summary tables. Marks vs ONE are generated here, never by hand.
// Usage: node docs/backtests/r19/phase-b-summary-final.mjs   (reads r19/phase-b/phase-b.json and ctl-whole.json; writes docs/backtests/2026-12-17-r19-phase-b-summary.md by replacing TABLES_PLACEHOLDER in -summary.tpl.md if --tpl given, else prints)
import fs from 'node:fs';
const J = JSON.parse(fs.readFileSync('docs/backtests/r19/phase-b/phase-b.json', 'utf8'));
const C = JSON.parse(fs.readFileSync('docs/backtests/r19/phase-b/ctl-whole.json', 'utf8'));
const f = (x, n = 1) => Number(x).toLocaleString('en-US', { minimumFractionDigits: n, maximumFractionDigits: n });
const pct = (x, n = 2, s = false) => (s && x > 0 ? '+' : x < 0 ? '−' : '') + f(Math.abs(x), n) + '%';
const mean = (a, k) => a.reduce((s, x) => s + x[k], 0) / a.length;
// family best = highest whole-record net/t among the walk-forward candidates (as in summary-tables.mjs): P-IDX, M-OFF, V-OFF, PT-BRK0, U5
const fam = [['P-IDX', 'P-IDX'], ['M-OFF', 'M-OFF'], ['V-OFF', 'V-OFF'], ['PT-BRK0', 'PT-BRK0'], ['U5', 'U5']];
const ctlBeat = { 'X-IDX': `${J.xidx.beat}/20`, PICK: '9/20' };
for (const [id] of fam) ctlBeat[id] = C[id] ? `${C[id].beat}/20` : 'n/a';
const rows = [['ONE', J.whole.ONE], ['X-IDX', J.whole['X-IDX']], ['PICK', J.wf.rec], ...fam.map(([id]) => [id, J.whole[id]])];
const one = J.whole.ONE;
// columns: code, getter, format, dir (1 higher better, -1 lower better, 0 none), tie (abs tolerance -> neutral)
const A = [['T', (m) => m.n, (m) => f(m.n, 0), 0], ['W', (m) => m.w, (m) => f(m.w, 0), 1], ['L', (m) => m.l, (m) => f(m.l, 0), -1], ['WR', (m) => m.wr, (m) => pct(m.wr), 1],
  ['mW', (m) => m.mW, (m) => pct(m.mW, 2, true), 1], ['mL', (m) => Math.abs(m.mL), (m) => pct(-Math.abs(m.mL)), -1], ['pay', (m) => m.payoff, (m) => f(m.payoff, 2), 1],
  ['aW', (m) => m.aW, (m) => pct(m.aW, 2, true), 1], ['aL', (m) => Math.abs(m.aL), (m) => pct(-Math.abs(m.aL)), -1], ['0-2%', (m) => m.s02, (m) => pct(m.s02, 1), -1]];
const B = [['TW', (m) => m.win, (m) => pct(m.win, 0, true), 1], ['TL', (m) => Math.abs(m.loss), (m) => pct(-Math.abs(m.loss), 0), -1], ['NET', (m) => m.net, (m) => pct(m.net, 0, true), 1],
  ['w/o top5', (m) => m.top5, (m) => pct(m.top5, 0, true), 1], ['PF', (m) => m.pf, (m) => f(m.pf, 2), 1], ['net/t', (m) => m.netPT, (m) => pct(m.netPT, 2, true), 1],
  ['L/t', (m) => Math.abs(m.lossPT), (m) => pct(-Math.abs(m.lossPT), 2), -1], ['STK', (m) => m.stk, (m) => f(Math.floor(m.stk * 10 + 1e-6) / 10, 1), -1],
  ['DD', (m) => Math.abs(m.dd), (m) => pct(m.dd, 1), -1, 3], ['CAGR', (m) => m.cagr, (m) => pct(m.cagr), 1, 3]];
const mark = (v, b, dir, tie = 0) => (Math.abs(v - b) <= Math.max(1e-9, tie) ? ' ⚪' : (dir > 0) === (v > b) ? ' 🟢' : ' 🔴');
// crown: highest net/t among non-baseline rows whose WR >= ONE's
const crown = rows.slice(1).filter(([, m]) => m.wr >= one.wr).reduce((a, r) => (!a || r[1].netPT > a[1].netPT ? r : a), null)[0];
const hind = new Set(fam.map(([id]) => id).concat(['X-IDX']));
const label = (nm) => (nm === 'ONE' ? '**ONE**' : (nm === crown ? '👑 ' : '') + nm);
// control rows: only n, WR, mW, net/t, loss/t exist per seed; other cells are not recorded
const ctlRow = (nm, arr, has) => ({ nm, v: { n: mean(arr, 'n'), wr: mean(arr, 'wr'), netPT: mean(arr, 'netPT'), lossPT: mean(arr, 'lossPT'), ...(has ? { mW: mean(arr, 'mW') } : {}) } });
const ctls = [ctlRow('CTL-X', J.xidx.ctl, true), ctlRow('CTL-P', J.wf.ctl, false)];
function table(title, cols, isB) {
  let o = `${title}\n\n| M | ${cols.map((c) => c[0]).join(' | ')}${isB ? ' | ctrl' : ''} |\n|${'---|'.repeat(cols.length + 1 + (isB ? 1 : 0))}\n`;
  for (const [nm, m] of rows) {
    const cells = cols.map((c) => (nm === 'ONE' ? `**${c[2](m)}**` : c[2](m) + (c[3] === 0 ? '' : mark(c[1](m), c[1](one), c[3], c[4] || 0))));
    o += `| ${label(nm)} | ${cells.join(' | ')}${isB ? ` | ${nm === 'ONE' ? '**–**' : ctlBeat[nm] || '–'}` : ''} |\n`;
  }
  for (const { nm, v } of ctls) {
    const cells = cols.map((c) => { const probe = (() => { try { const x = c[1](v); return Number.isFinite(x) ? x : null; } catch { return null; } })(); const key = { T: 'n', WR: 'wr', mW: 'mW', 'net/t': 'netPT', 'L/t': 'lossPT' }[c[0]];
      if (!key || v[key] === undefined) return '–'; return c[2](v) + (c[3] === 0 ? '' : mark(c[1](v), c[1](one), c[3])); });
    o += `| ${nm} | ${cells.join(' | ')}${isB ? ' | –' : ''} |\n`;
  }
  return o;
}
const out = [table('(a) Trades and win size', A, false), table('(b) Money, streak, sized book', B, true)].join('\n');
const tpl = fs.readFileSync('docs/backtests/r19/phase-b-summary.tpl.md', 'utf8');
fs.writeFileSync('docs/backtests/2026-12-17-r19-phase-b-summary.md', tpl.replace('TABLES_PLACEHOLDER', out));
console.log('crown', crown);
