// Information: per-window reasons each variant misses the selection rule, read from the walk-forward JSON.
//   node docs/backtests/r16/why-table.mjs docs/backtests/r16/wf.json > docs/backtests/r16/why-table.md
import fs from 'node:fs';
const J = JSON.parse(fs.readFileSync(process.argv[2] || 'docs/backtests/r16/wf.json', 'utf8'));
const ids = J.picks[0].scores.map((s) => s.id), years = J.picks.map((p) => p.Y);
const out = ['## Why each variant misses the selection rule, per training window (Q = qualifies)', '', `| Variant | ${years.join(' | ')} |`, '|---|' + years.map(() => '---|').join('')];
for (const id of ids) out.push(`| ${id} | ${J.picks.map((p) => { const s = p.scores.find((x) => x.id === id); return s.q ? 'Q' : s.why.join('+'); }).join(' | ')} |`);
out.push('', '## CAGR vs B-RND per window: variant mean − B-RND max (pts)', '', `| Variant | ${years.join(' | ')} |`, '|---|' + years.map(() => '---|').join(''));
for (const id of ids) out.push(`| ${id} | ${J.picks.map((p) => { const s = p.scores.find((x) => x.id === id); return (s.cagr - p.base.cagrMax).toFixed(2); }).join(' | ')} |`);
out.push('', '## WR and shuffled entry streak per window: variant − B-RND mean', '', `| Variant | ${years.join(' | ')} |`, '|---|' + years.map(() => '---|').join(''));
for (const id of ids) out.push(`| ${id} | ${J.picks.map((p) => { const s = p.scores.find((x) => x.id === id); return `${(s.wr - p.base.wr).toFixed(1)} / ${(s.sE - p.base.sE).toFixed(1)}`; }).join(' | ')} |`);
process.stdout.write(out.join('\n') + '\n');
