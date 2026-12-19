// Round 19 skeptic: synthetic random-walk sanity with NEW shuffle seeds (the researcher's stepSynthetic, seeds 9500/9700 + k,
// replicated with seed bases given by --s1 / --s2). Shows which synthetic counts recur (mechanical) and which are draw noise.
//   node docs/backtests/r19/skeptic/r19-skeptic-syn.mjs --data ... --extra ... --cut 2026-12-16 --s1 29500 --s2 29700 --out f.md
import fs from 'node:fs';
import { buildPopulations, phaseA, FEATS, ZONE_ONLY } from '../../../../tools/backtest/r19-entry-points.mjs';
import { load18 } from '../../../../tools/backtest/r18-full-capital.mjs';
import { parseArgs } from '../../../../tools/backtest/egx100-common.mjs';
import { ctx6 } from '../../../../tools/backtest/r6-f04.mjs';
import { shuffleBars } from '../../../../tools/backtest/r9-stocks.mjs';
import { spansJump } from '../../../../tools/backtest/standard-report.mjs';
import { liquidAt } from '../../../../tools/backtest/loss-before-target.mjs';

const args = parseArgs(), s1 = +args.s1, s2 = +args.s2, L = load18(args), Lo = [], o = (...s) => Lo.push(...(s.length ? s : ['']));
const shuf = (S, s0) => ({ ...S, bars: Object.fromEntries(S.symbols.map((s, k) => [s, shuffleBars(S.bars[s], s0 + k)])) });
const SU = shuf(L.U, s1), SE = shuf(L.E, s2), XU = ctx6(SU, L.Mk), XE = ctx6(SE, L.Mk), stocks = [];
for (const [S, X, liq] of [[SU, XU, false], [SE, XE, true]]) for (const s of S.symbols)
  stocks.push({ sym: s, p: X.prep[s], ict: X.ict[s], d: X.D[s], tr: X.T[s], bars: S.bars[s], mintick: S.meta[s]?.mintick ?? 0.01, liq, indexBars: L.U.indexBars, valid: (r) => !spansJump(X.jumps, r) && (!liq || liquidAt(S.bars[s], r.openIdx)) });
const P = buildPopulations(stocks, null), J = phaseA(P, o, { label: 'SYN ', detailTables: false });
const cnt = (grp) => FEATS.filter((F) => (grp === 'S' ? J.S[F.id] : J.U[grp][F.id])?.v?.counts).map((F) => `${F.id}(${(grp === 'S' ? J.S[F.id] : J.U[grp][F.id]).v.dir > 0 ? '+' : '−'})`);
const res = { S: cnt('S'), pooled: cnt('pooled'), BO: cnt('BO'), PB: cnt('PB'), TR: cnt('TR') };
const tot = Object.values(res).reduce((a, b) => a + b.length, 0);
const line = `seeds ${s1}/${s2}: |S| ${P.S.length}, |U| ${P.U.length}; counts ${tot} of ${FEATS.length + 4 * (FEATS.length - ZONE_ONLY.size)}: ` + Object.entries(res).map(([k, v]) => `${k}: ${v.join(', ') || '—'}`).join('; ');
fs.writeFileSync(args.out, Lo.join('\n') + '\n\n' + line + '\n');
console.log(line);
