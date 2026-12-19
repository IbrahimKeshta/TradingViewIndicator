// R19 Phase B skeptic: truncation test. Picks (and the stored training stats) for every test year <= cut must equal the full run.
//   node docs/backtests/r19/skeptic-b/r19b-trunc-check.mjs
import fs from 'node:fs';
const f = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), 'utf8')).wf.picks;
const full = f('../phase-b/phase-b.json') /* byte-identical to the skeptic re-run (rerun-hashes.md) */, out = [];
for (const c of ['2013-12-31', '2019-12-31']) {
  const t = f(`./trunc-${c}/phase-b.json`); let d = 0, dd = 0;
  for (const p of t) { const q = full.find((x) => x.Y === p.Y); if (q.pick !== p.pick) d++; if (JSON.stringify(q.scores) !== JSON.stringify(p.scores) || JSON.stringify(q.one) !== JSON.stringify(p.one)) dd++; }
  out.push(`- cut ${c}: years ${t.map((p) => `${p.Y}:${p.pick}`).join(' ')} | pick differ ${d} | training-stat rows differ ${dd}`);
}
console.log(out.join('\n'));
fs.writeFileSync(new URL('./trunc-check.md', import.meta.url), out.join('\n') + '\n');
