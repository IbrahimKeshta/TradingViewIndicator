// R17 skeptic: second synthetic random-walk sanity with NEW shuffle seeds (9600 + k; the researcher used 9500 + k). Information.
// Rule fixed before running: on noise, a trigger hold must not beat its matched random-hold control on sized CAGR in >= 18/20 seeds,
// and must not beat ONE on sized CAGR by more than the +-3 pt tie-order noise. Either would point to a look-ahead / fill bug.
//   node docs/backtests/r17/skeptic/synth2.mjs --data <egx-div> --extra <egx-div-extra> [--out f.md]
import fs from 'node:fs';
import { parseArgs } from '../../../../tools/backtest/egx100-common.mjs';
import { spansJump } from '../../../../tools/backtest/standard-report.mjs';
import { ctx6 } from '../../../../tools/backtest/r6-f04.mjs';
import { shuffleBars } from '../../../../tools/backtest/r9-stocks.mjs';
import { shuf12 } from '../../../../tools/backtest/r12-one-loss.mjs';
import { WF_FROM } from '../../../../tools/backtest/r6-f04.mjs';
import { astraSeries } from '../../../../tools/backtest/research/astra/astra-check.mjs';
import { load17, runAll17, knobsOf, rec17, ctlOf17 } from '../../../../tools/backtest/r17-trigger-hold.mjs';
const args = parseArgs(), L = load17(args), Lo = [], o = (...s) => Lo.push(...(s.length ? s : ['']));
const S = { ...L.U, bars: Object.fromEntries(L.U.symbols.map((s, k) => [s, shuffleBars(L.U.bars[s], 9600 + k)])) }, X = ctx6(S, L.Mk);
const stocks = S.symbols.map((s) => ({ sym: s, p: X.prep[s], ict: X.ict[s], d: X.D[s], tr: X.T[s], bars: S.bars[s], mintick: S.meta[s]?.mintick ?? 0.01, liq: false, valid: (r) => !spansJump(X.jumps, r) }));
for (const st of stocks) st.astra = astraSeries(st.bars);
const median = (a) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const st8 = (r) => ({ n: r.length, wr: 100 * r.filter((x) => x.pnl > 0).length / r.length, mw: median(r.filter((x) => x.pnl > 0).map((x) => x.pnl)), c: shuf12(r, WF_FROM).cagr });
const one = st8(rec17(runAll17(stocks, null)));
o('# R17 skeptic synthetic sanity, new shuffle seeds 9600+k (EGX100 bars shuffled; EGX30 real; Astra recomputed)', '', '| Model | Trades | WR | Med win | Sized CAGR | Δ CAGR vs ONE | Control CAGR mean (min…max) | Beats control CAGR | Beats control med win |', '|---|---|---|---|---|---|---|---|---|',
  `| ONE | ${one.n} | ${one.wr.toFixed(1)}% | +${one.mw.toFixed(2)}% | ${one.c.toFixed(2)}% | — | — | — | — |`);
const J = { one };
for (const id of ['R-T0-k10', 'R-T0-k20', 'RC-T0-k20', 'H50-k20', 'R-TA-k20']) {
  const kn = knobsOf(id), M = new Map(), v = st8(rec17(runAll17(stocks, kn, { match: M }))), cs = [];
  for (let s = 1; s <= 20; s++) cs.push(st8(rec17(runAll17(stocks, kn, { ctlOf: ctlOf17(M, s) }))));
  const bc = cs.filter((c) => v.c > c.c).length, bw = cs.filter((c) => v.mw > c.mw).length;
  J[id] = { v, bc, bw, ctl: mean(cs.map((c) => c.c)) };
  o(`| ${id} | ${v.n} | ${v.wr.toFixed(1)}% | +${v.mw.toFixed(2)}% | ${v.c.toFixed(2)}% | ${(v.c - one.c >= 0 ? '+' : '−') + Math.abs(v.c - one.c).toFixed(2)} | ${mean(cs.map((c) => c.c)).toFixed(2)}% (${Math.min(...cs.map((c) => c.c)).toFixed(2)}…${Math.max(...cs.map((c) => c.c)).toFixed(2)}) | ${bc}/20 | ${bw}/20 |`);
}
const text = Lo.join('\n');
if (args.out) { fs.writeFileSync(args.out, text + '\n'); fs.writeFileSync(args.out.replace(/\.md$/, '.json'), JSON.stringify(J, null, 1)); }
process.stdout.write(text + '\n');
