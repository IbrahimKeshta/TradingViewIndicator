// R10 skeptic s5: why F:B1-x never qualified (per year: base and B1/B2 training lines), from the committed r10/wf.json.
import fs from 'node:fs';
const J = JSON.parse(fs.readFileSync('../../r10/wf.json', 'utf8'));
for (const b of ['F', 'O']) {
  console.log(`\n## base ${b}`);
  for (const p of J.bases[b].picks) {
    const base = p.scores.find((s) => s.slot === (b === 'O' ? 'ONE' : 'F04L'));
    const show = p.scores.filter((s) => /B1-|B2-/.test(s.slot)).map((s) => `${s.slot.split(':')[1]} l/t ${s.lossPT.toFixed(2)} n/t ${s.netPT.toFixed(2)} wr ${s.wr.toFixed(1)} st ${s.streak} dd ${s.dd.toFixed(2)} rob ${s.robust ? 1 : 0} q ${s.q ? 1 : 0}`);
    console.log(`${p.Y} pick ${p.pick} | ${show.join(' ; ')}`);
  }
}
