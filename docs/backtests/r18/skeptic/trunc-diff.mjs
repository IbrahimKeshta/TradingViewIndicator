// R18 skeptic: which candidate cells differ between the full walk-forward and the truncated runs (look-ahead probe).
//   node docs/backtests/r18/skeptic/trunc-diff.mjs
import fs from 'node:fs';
const S = 'docs/backtests/r18/skeptic/', rd = (f) => JSON.parse(fs.readFileSync(S + f, 'utf8')), W = rd('wf-rerun.json'), out = [];
for (const c of ['2013-12-31', '2019-12-31']) {
  const T = rd(`trunc-${c}.json`);
  for (const p of T.picks) {
    const f = W.picks.find((x) => x.Y === p.Y), F = new Map(f.scores.map((s) => [s.id, s]));
    if (JSON.stringify(f.one) !== JSON.stringify(p.one)) out.push(`cut ${c} Y${p.Y}: ONE window differs ${JSON.stringify(f.one)} vs ${JSON.stringify(p.one)}`);
    for (const s of p.scores) {
      const g = F.get(s.id), d = ['n', 'wr', 'G', 'netPT', 'mW', 'aL', 'stk', 'q'].filter((k) => (typeof s[k] === 'number' ? Math.abs(s[k] - g[k]) > 1e-9 : s[k] !== g[k]) || JSON.stringify(s.why) !== JSON.stringify(g.why));
      if (d.length) out.push(`cut ${c} Y${p.Y} ${s.id}: ` + ['n', 'wr', 'aL', 'G', 'netPT', 'mW', 'stk', 'q'].map((k) => `${k} ${typeof g[k] === 'number' ? +g[k].toFixed(4) : g[k]}→${typeof s[k] === 'number' ? +s[k].toFixed(4) : s[k]}`).join(' ') + ` why ${g.why.join('+') || '-'}→${s.why.join('+') || '-'}`);
    }
  }
}
const t = out.join('\n') || 'no differences'; fs.writeFileSync(S + 'trunc-diff.txt', t + '\n'); console.log(t);
