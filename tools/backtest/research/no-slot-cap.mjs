// Info-only (2026-12-16, after rounds 15-17): what if the book had no slot limit?
// Re-runs ONE and the round-15 / round-17 hindsight family bests through the same sized sim (eqSim12, 1x gross, 20 tie orders)
// with 8 / 10 / 20 / 40 / unlimited slots and 1% / 0.5% / 0.25% risk per trade. Nothing is selected; all rows are hindsight.
//   node tools/backtest/research/no-slot-cap.mjs --data <egx-div> --extra <egx-div-extra> [--out f.md]
import fs from 'node:fs';
import { parseArgs } from '../egx100-common.mjs';
import { rng } from '../one-validate.mjs';
import { WF_FROM } from '../r6-f04.mjs';
import { eqSim12 } from '../r12-one-loss.mjs';
import { load13 } from '../r13-entry-select.mjs';
import { runAll15, rec15, knobsOf as k15, canon } from '../r15-in-trade-adds.mjs';
import { runAll17, rec17, knobsOf as k17 } from '../r17-trigger-hold.mjs';

const args = parseArgs();
const L = load13(args); L.stockIdx = new Map(L.stocks.map((s, k) => [s.sym, k]));
const MODELS = [
  ['ONE', () => rec15(runAll15(L.stocks, null))],
  ['X10-T4-N1', () => rec15(runAll15(L.stocks, k15('X10-T4-N1')))],
  ['X5-T0-N1', () => rec15(runAll15(L.stocks, k15('X5-T0-N1')))],
  ['X20-T1-N1', () => rec15(runAll15(L.stocks, k15('X20-T1-N1')))],
  ['R-TA-k10', () => rec17(runAll17(L.stocks, k17('R-TA-k10')))],
  ['H50-k10', () => rec17(runAll17(L.stocks, k17('H50-k10')))],
  ['R-T0-k20', () => rec17(runAll17(L.stocks, k17('R-T0-k20')))],
];
const BOOKS = [[8, 0.01], [10, 0.01], [20, 0.01], [40, 0.01], [1e9, 0.01], [1e9, 0.005], [1e9, 0.0025]];
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const out = [];
const o = (s = '') => { out.push(s); console.log(s); };
o('<!-- research/no-slot-cap.mjs | info only, hindsight, after rounds 15-17 -->');
o('| Model | Rows | ' + BOOKS.map(([m, r]) => `${m > 1e6 ? '∞' : m} slots ${r * 100}%`).join(' | ') + ' |');
o('|---|---|' + BOOKS.map(() => '---|').join(''));
for (const [id, f] of MODELS) {
  const rows = canon(f(), L.stockIdx);
  const cells = BOOKS.map(([mp, risk]) => {
    const rs = Array.from({ length: 20 }, (_, s) => eqSim12(rows, { risk, maxPos: mp, noLev: true, from: WF_FROM, rand: rng(9001 + s) }));
    return `${mean(rs.map((x) => x.cagr)).toFixed(1)}% / ${mean(rs.map((x) => x.dd)).toFixed(1)}% (${(100 * mean(rs.map((x) => x.taken)) / rows.length).toFixed(0)}%)`;
  });
  o(`| ${id} | ${rows.length} | ${cells.join(' | ')} |`);
}
o('', 'Cell = sized CAGR / DD (mean of 20 same-day tie orders) and (share of the model\'s trades the book takes). 1x gross: a trade is skipped when free cash < its notional.');
if (args.out) fs.writeFileSync(args.out, out.join('\n') + '\n');
