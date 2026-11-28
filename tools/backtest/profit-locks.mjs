// Profit locks + re-buy ticket (the Smart Confluence mechanism, github.com/AhmedElmasry700/smart-indicator
// tests/backtests/egx_best_options.py, rung values copied from there) applied to ICT EGX Daily, in that repo's table layout.
//
//   node tools/backtest/profit-locks.mjs --data <egx-div> --final-dir <egx-final> [--out file.md]
import fs from 'node:fs';
import path from 'node:path';
import { EGX_CFG } from './scan-core.mjs';
import { parseArgs } from './egx100-common.mjs';
import { jumpDays } from './standard-report.mjs';
import { loadEgx100, loadFinal, rowsOf } from './win-loss-search.mjs';

const R8 = [[8, 2.5]], R58 = [[5, 1], [8, 2.5]], R358 = [[3.5, 0.8], [5, 1], [8, 2.5]];
export const LOCK_VARIANTS = [
  ['current', {}],
  ['lock 8→2.5', { lockRungs: R8 }],
  ['lock 5→1, 8→2.5', { lockRungs: R58 }],
  ['lock 3.5→0.8, 5→1, 8→2.5', { lockRungs: R358 }],
  ['lock 8→2.5 + re-buy', { lockRungs: R8, lockTicketBars: 40 }],
  ['lock 5→1, 8→2.5 + re-buy', { lockRungs: R58, lockTicketBars: 40 }],
  ['lock 3.5→0.8, 5→1, 8→2.5 + re-buy', { lockRungs: R358, lockTicketBars: 40 }],
];

export function stats(rows) {
  let w = 0, l = 0, nw = 0, real = 0, R = 0;
  for (const r of rows) { R += r.R; if (r.pnl > 0) { w += r.pnl; nw++; if (r.pnl >= 1) real++; } else l += r.pnl; }
  let eq = 0, peak = 0, dd = 0;
  for (const r of [...rows].sort((a, b) => (a.open < b.open ? -1 : a.open > b.open ? 1 : a.sym < b.sym ? -1 : 1))) { eq += r.pnl; peak = Math.max(peak, eq); dd = Math.min(dd, eq - peak); }
  const n = rows.length;
  return { n, won: nw, lost: n - nw, real, wr: n ? 100 * nw / n : 0, pf: l ? w / -l : 99, loss: l, net: w + l, dd, r: n ? R / n : 0 };
}
// Net gain over current without the 5 stocks with the largest gain (the "w/o top-5" column of that repo).
function exTop5(rows, base) {
  const per = (rs) => { const o = {}; for (const r of rs) o[r.sym] = (o[r.sym] || 0) + r.pnl; return o; };
  const a = per(rows), b = per(base), syms = [...new Set([...Object.keys(a), ...Object.keys(b)])];
  const gains = syms.map((s) => [s, (a[s] || 0) - (b[s] || 0)]).sort((x, y) => y[1] - x[1]);
  return gains.slice(5).reduce((x, [, g]) => x + g, 0);
}

function main() {
  const args = parseArgs();
  const L = [], o = (...s) => L.push(...(s.length ? s : ['']));
  const fmt = (x) => Math.round(x).toLocaleString('en-US'), sg = (x) => (x >= 0 ? '+' : '') + fmt(x);
  const U = loadEgx100(path.resolve(args.data));
  const sets = [
    ['EGX100, trades opened before 2020 (where every earlier ICT setting was tuned)', U, (r) => r.open < '2020-01-01'],
    ['EGX100, trades opened 2020 onward', U, (r) => r.open >= '2020-01-01'],
    ['EGX100, full history 2001-2026', U, () => true],
    ['60 stocks outside EGX100, full history', args['final-dir'] ? loadFinal(path.resolve(args['final-dir']), path.resolve(args.data)) : null, () => true],
  ];
  o('# ICT EGX Daily with profit locks (the Smart Confluence rungs) — ' + new Date().toLocaleDateString('en-CA'), '');
  o('> Each trade in % of entry minus 0.30% commission (one position, no adds), summed. Won = result > 0; Real ≥1% = won by at least 1%. '
    + 'Lock: once the high is X% above entry, a resting stop at +Y% (fill at the floor or the open if lower, less 0.3% slippage). '
    + 'Re-buy: after a lock exit, buy again within 40 bars on a close above the earlier trade\'s high (stop = the earlier trade\'s risk). '
    + 'w/o top-5 = net gain over current without the 5 stocks that gained most. Trades held across an unadjusted restructuring are left out.', '');
  for (const [name, S, keep] of sets) {
    if (!S) continue;
    const J = jumpDays(S);
    const res = LOCK_VARIANTS.map(([k, over]) => [k, rowsOf(S, { ...EGX_CFG(true), ...over }, J).filter(keep)]);
    const base = res[0][1];
    o(`## ${name}`, '', '| Variant | Trades | Won | Lost | Real ≥1% | WR % | PF | Total loss | Net | DD | w/o top-5 | R/trade |', '|---|---|---|---|---|---|---|---|---|---|---|---|');
    for (const [k, rows] of res) {
      const x = stats(rows);
      o(`| ${k} | ${fmt(x.n)} | ${fmt(x.won)} | ${fmt(x.lost)} | ${fmt(x.real)} | ${x.wr.toFixed(1)} | ${x.pf.toFixed(2)} | ${sg(x.loss)}% | ${sg(x.net)}% | ${sg(x.dd)}% | ${k === 'current' ? '—' : sg(exTop5(rows, base)) + '%'} | ${x.r.toFixed(3)} |`);
    }
    o();
  }
  const text = L.join('\n');
  if (args.out) fs.writeFileSync(args.out, text + '\n');
  process.stdout.write(text + '\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))) main();
