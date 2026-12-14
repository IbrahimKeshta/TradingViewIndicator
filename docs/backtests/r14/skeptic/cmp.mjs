// R14 skeptic: byte/JSON compare of the re-runs with the researcher's outputs, and my own truncation comparison.
//   node docs/backtests/r14/skeptic/cmp.mjs
import fs from 'node:fs';
const S = 'docs/backtests/r14/skeptic', R = 'docs/backtests/r14';
const strip = (t) => t.split('\n').filter((l) => !l.includes('run time')).join('\n');
for (const [a, b] of [['wf-rerun', 'wf-raw'], ['trunc-2013-12-31', 'trunc-2013-12-31'], ['trunc-2019-12-31', 'trunc-2019-12-31'], ['synthetic-rerun', 'synthetic']]) {
  const md = strip(fs.readFileSync(`${S}/${a}.md`, 'utf8')) === strip(fs.readFileSync(`${R}/${b}.md`, 'utf8'));
  const jb = b === 'wf-raw' ? 'wf' : b;
  const js = fs.readFileSync(`${S}/${a}.json`, 'utf8') === fs.readFileSync(`${R}/${jb}.json`, 'utf8');
  console.log(`${a}.md vs ${b}.md (run-time line removed): ${md ? 'IDENTICAL' : 'DIFFERENT'}; ${a}.json vs ${jb}.json bytes: ${js ? 'IDENTICAL' : 'DIFFERENT'}`);
}
// truncation: picks and every slot score for test years <= cut, my truncated runs vs my full run
const full = JSON.parse(fs.readFileSync(`${S}/wf-rerun.json`, 'utf8'));
for (const cut of ['2013-12-31', '2019-12-31']) {
  const t = JSON.parse(fs.readFileSync(`${S}/trunc-${cut}.json`, 'utf8'));
  let pk = 0, pkSame = 0, sc = 0, scSame = 0; const diffs = [];
  for (const p of t.picks) {
    const g = full.picks.find((x) => x.Y === p.Y); pk++; if (g.pick === p.pick && g.wouldPick === p.wouldPick) pkSame++; else diffs.push(`${p.Y}: ${p.pick} vs ${g.pick}`);
    for (const s of p.scores) { const h = g.scores.find((x) => x.slot === s.slot && x.id === s.id); sc++; if (h && JSON.stringify(h) === JSON.stringify(s)) scSame++; else diffs.push(`${p.Y} ${s.slot}`); }
  }
  console.log(`cut ${cut}: years ${t.picks.map((p) => p.Y).join(',')}; picks identical ${pkSame}/${pk}; slot scores identical ${scSame}/${sc}${diffs.length ? '; diffs: ' + diffs.join('; ') : ''}`);
}
// picks and qualification years from the full re-run
console.log('picks: ' + full.picks.map((p) => `${p.Y} ${p.pick}${p.forced ? ' (forced; would ' + p.wouldPick + ')' : ''}`).join(', '));
console.log('qualifying years: ' + Object.entries(full.qualYears).map(([k, v]) => `${k}: ${v.join(',')}`).join('; '));
for (const p of full.picks) if (p.pick !== 'ONE') { const s = p.scores.find((x) => x.id === p.pick); console.log(`${p.Y} ${p.pick}: nb ${s.nb.map((x) => `${x.id} ${x.ok}`).join(', ')}; cagr ${s.cagr.toFixed(2)} vs ONE ${p.one.cagr.toFixed(2)}; dd ${s.dd.toFixed(2)} vs ${p.one.dd.toFixed(2)}`); }
const g = full.gate; console.log('gate: ' + ['g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7'].map((k) => `${k} ${g[k]}`).join(', ') + `; verdict ${g.verdict}; dC ${g.dC.toFixed(3)} dD ${g.dD.toFixed(3)} yearsOk ${g.yearsOk}`);
console.log('double cost gate: ' + ['g1', 'g2', 'g3', 'g4', 'g5'].map((k) => `${k} ${full.doubleCost.gate[k]}`).join(', ') + `; fragile ${full.doubleCost.fragile}`);
console.log('per period: ' + JSON.stringify(g.per));
