// Summary tables for docs/backtests/2026-12-17-r19-results.md and -phase-b.md, generated from phase-b.json (no hand-made marks).
//   node docs/backtests/r19/phase-b/summary-tables.mjs > docs/backtests/r19/phase-b/summary-tables.md
// "Best whole-record variant of each family" = highest whole-record net/trade among the family's walk-forward candidates (HINDSIGHT).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tables19, VARIANTS } from '../../../../tools/backtest/r19-phase-b.mjs';
const here = path.dirname(fileURLToPath(import.meta.url));
const J = JSON.parse(fs.readFileSync(path.join(here, 'phase-b.json'), 'utf8'));
const L = [], o = (...s) => L.push(...(s.length ? s : ['']));
const best = {};
for (const fam of ['P', 'M', 'V', 'PT', 'U']) {
  const ids = [...VARIANTS].filter(([, v]) => v.fam === fam && v.role === 'cand').map(([id]) => id);
  best[fam] = ids.reduce((x, id) => (!x || J.whole[id].netPT > J.whole[x].netPT ? id : x), null);
}
o('## Comparison table (one harness; ONE / X-IDX / best-of-family = whole record, HINDSIGHT; PICK = walk-forward record)', '',
  `Best whole-record variant per family (highest net/trade, hindsight): ${Object.entries(best).map(([f, id]) => `${f} ${id}`).join(', ')}.`, '');
tables19(o, [['ONE', J.whole.ONE], ['X-IDX', J.whole['X-IDX']], ['PICK (wf)', J.wf.rec], ...Object.values(best).map((id) => [`${id} (best ${VARIANTS.get(id).fam})`, J.whole[id]])]);
// plain money per 10 trades (wins x avg win - losses x avg loss), summed % per trade lens
o('### Money per 10 trades (summed %, wins × avg win − losses × |avg loss|, per 10 trades)', '', '| Model | Wins per 10 | Avg win | Losses per 10 | Avg loss | Net per 10 trades |', '|---|---|---|---|---|---|');
for (const [lab, m] of [['ONE', J.whole.ONE], ['X-IDX', J.whole['X-IDX']], ['PICK (wf)', J.wf.rec], ['U5', J.whole.U5]]) {
  const w = m.wr / 10, l = 10 - w;
  o(`| ${lab} | ${w.toFixed(2)} | ${m.aW.toFixed(2)}% | ${l.toFixed(2)} | ${m.aL.toFixed(2)}% | ${(w * m.aW + l * m.aL).toFixed(1)}% |`);
}
o('');
// Phase B run log: every concrete variant run (incl. neighbour-only, information and combos), its change, whole-record line and wf use
const runs = J.runs, qy = J.wf.qualYears, picked = {};
for (const p of J.wf.picks) if (!p.fallback) (picked[p.pick] ||= []).push(p.Y);
o('## Run log (every concrete Phase B run; whole record = hindsight)', '', '| # | Variant | Role | Change | T | WR | mW | net/t | loss/t | STK | CAGR | DD | WF years qualified | WF years picked |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
runs.forEach((id, k) => {
  const v = VARIANTS.get(id), m = J.whole[id];
  const desc = v ? v.desc : `combo: ${id.slice(2, -1).split('+').map((x) => VARIANTS.get(x).desc).join(' AND ')}`;
  const cell = m ? `${m.n.toLocaleString('en-US')} | ${m.wr.toFixed(2)}% | ${m.mW.toFixed(2)}% | ${m.netPT.toFixed(2)}% | ${m.lossPT.toFixed(2)}% | ${m.stk.toFixed(1)} | ${m.cagr.toFixed(2)}% | ${m.dd.toFixed(1)}%` : 'walk-forward only (training windows) | | | | | | | ';
  o(`| ${k + 1} | ${id} | ${v ? v.role : 'combo (wf)'} | ${desc} | ${cell} | ${(qy[id] || []).join(', ') || '—'} | ${(picked[id] || []).join(', ') || '—'} |`);
});
o('');
process.stdout.write(L.join('\n') + '\n');
