// node docs/backtests/r14/trunc-cmp.mjs  -> compares the truncated walk-forward picks and slot scores with the full run (information)
import fs from 'node:fs';
const dir = new URL('.', import.meta.url), rd = (f) => JSON.parse(fs.readFileSync(new URL(f, dir), 'utf8'));
const full = rd('wf.json'), out = [];
for (const c of ['2013-12-31', '2019-12-31']) {
  const t = rd(`trunc-${c}.json`);
  let same = 0, scoreSame = 0, scoreN = 0;
  for (const p of t.picks) {
    const f = full.picks.find((x) => x.Y === p.Y);
    if (f.pick === p.pick && f.fallback === p.fallback) same++;
    for (const s of p.scores) { scoreN++; const g = f.scores.find((x) => x.slot === s.slot && x.id === s.id); if (g && JSON.stringify(g) === JSON.stringify(s)) scoreSame++; }
  }
  out.push(`- --cut ${c}: picks identical in ${same}/${t.picks.length} test years (${t.picks.map((p) => `${p.Y} ${p.pick}`).join(', ')}); slot-score records identical ${scoreSame}/${scoreN}.`);
}
console.log(out.join('\n'));
