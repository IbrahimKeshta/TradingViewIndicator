// Round 15 diagnostic (information): why summed net rises but sized CAGR falls when adds are taken.
// Sized-sim slot use (1% risk per leg / 10 slots / 1x, eqSim15 = eqSim12 equity path) for ONE and the variants named on the command line,
// whole record 2008-2026 (rec15), mean of 20 tie orders (seeds 9001..9020, as shuf12), plus the net of ONE trades the variant displaced.
//   node tools/backtest/research/r15-slot-diag.mjs --data <egx-div> --extra <egx-div-extra> [--models X10-T4-N1,X5-T0-N1] [--out f.md]
import fs from 'node:fs';
import { parseArgs } from '../egx100-common.mjs';
import { rng } from '../one-validate.mjs';
import { WF_FROM } from '../r6-f04.mjs';
import { load15, runAll15, knobsOf, rec15, eqSim15, addLegs, baseLegs } from '../r15-in-trade-adds.mjs';

const args = parseArgs(), L = load15(args), Lo = [], o = (...s) => Lo.push(...(s.length ? s : ['']));
const ids = ['ONE', ...(typeof args.models === 'string' ? args.models.split(',') : ['X10-T4-N1', 'X5-T0-N1', 'X5-T0-N2', 'X20-T1-N1'])];
const key = (r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(9)}`;
const one = rec15(runAll15(L.stocks, null)), oneKeys = new Set(one.map(key));
o('## Sized-sim slot use, whole record 2008–2026 (mean of 20 tie orders)', '', '| Model | Legs | Taken | Skipped (slots full or no cash) | Taken share | Adds taken / adds | Base legs taken | Final equity | CAGR | DD | ONE trades displaced: n / their summed net | Extra base legs: n / net |', '|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const id of ids) {
  const r = rec15(runAll15(L.stocks, knobsOf(id))), a = addLegs(r).length, bk = new Set(baseLegs(r).map(key));
  let t = 0, s = 0, at = 0, f = 0, c = 0, d = 0; const n = 20;
  for (let k = 1; k <= n; k++) { const m = eqSim15(r, { from: WF_FROM, rand: rng(9000 + k) }); t += m.taken; s += m.skipped; at += m.addsTaken; f += m.final; c += m.cagr; d += m.dd; }
  const miss = one.filter((x) => !bk.has(key(x))), extra = baseLegs(r).filter((x) => !oneKeys.has(key(x)));
  const sum = (a) => a.reduce((x, y) => x + y.pnl, 0);
  o(`| ${id} | ${r.length} | ${(t / n).toFixed(0)} | ${(s / n).toFixed(0)} | ${(100 * t / n / r.length).toFixed(1)}% | ${(at / n).toFixed(0)} / ${a} | ${((t - at) / n).toFixed(0)} | ${(f / n).toFixed(2)} | ${(c / n).toFixed(2)}% | ${(d / n).toFixed(2)}% | ${miss.length} / ${sum(miss) >= 0 ? '+' : ''}${sum(miss).toFixed(0)}% | ${extra.length} / ${sum(extra) >= 0 ? '+' : ''}${sum(extra).toFixed(0)}% |`);
}
o('');
const text = Lo.join('\n'); if (args.out) fs.writeFileSync(args.out, text + '\n'); process.stdout.write(text + '\n');
