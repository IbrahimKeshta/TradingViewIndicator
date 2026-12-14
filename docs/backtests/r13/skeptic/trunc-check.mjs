// R13 skeptic: truncated-run picks and slot scores vs the full run (years <= cut). node docs/backtests/r13/skeptic/trunc-check.mjs
import fs from 'node:fs';
const rd = (f) => JSON.parse(fs.readFileSync(new URL(f, import.meta.url), 'utf8'));
const full = rd('./wf-rerun.json');
for (const c of ['2013-12-31', '2019-12-31']) {
  const t = rd(`./trunc-${c}.json`); let same = 0, sc = 0, scN = 0;
  for (const p of t.picks) {
    const q = full.picks.find((x) => x.Y === p.Y); if (q.pick === p.pick) same++;
    for (const s of p.scores) { scN++; const s2 = q.scores.find((x) => x.slot === s.slot); if (JSON.stringify(s) === JSON.stringify(s2)) sc++; }
  }
  console.log(`cut ${c}: years ${t.picks.length}, picks identical ${same}, slot score records identical ${sc}/${scN}; picks ${t.picks.map((p) => p.Y + ':' + p.pick).join(' ')}`);
}
