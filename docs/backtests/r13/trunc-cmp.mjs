import fs from 'node:fs';
const d = 'G:/tradingViewIndicator/.worktrees/r13-entry-select/docs/backtests/r13/';
const full = JSON.parse(fs.readFileSync(d + 'wf.json', 'utf8')).picks;
for (const c of ['2013-12-31', '2019-12-31']) {
  const t = JSON.parse(fs.readFileSync(d + `trunc-${c}.json`, 'utf8')).picks;
  let same = 0, scoreSame = 0, tot = 0;
  for (const p of t) {
    const f = full.find((x) => x.Y === p.Y); if (f.pick === p.pick) same++;
    for (const s of p.scores) { const g = f.scores.find((x) => x.slot === s.slot); tot++; if (Math.abs(g.cagr - s.cagr) < 1e-9 && g.n === s.n && g.q === s.q) scoreSame++; }
  }
  console.log(c, 'years', t.length, 'same pick', same, 'scores identical', scoreSame, '/', tot, t.map((p) => p.Y + ':' + p.pick).join(' '));
}
