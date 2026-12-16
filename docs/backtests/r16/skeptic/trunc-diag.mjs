// R16 skeptic: why do truncated window stats differ from the full run's? (diagnostic; reads JSON only)
import fs from 'node:fs';
const dir = 'docs/backtests/r16/skeptic/', f = JSON.parse(fs.readFileSync(dir + 'wf-rerun.json', 'utf8'));
for (const cut of ['2013-12-31', '2019-12-31']) {
  const t = JSON.parse(fs.readFileSync(`${dir}trunc-${cut}.json`, 'utf8'));
  for (const p of t.picks) {
    const a = f.picks.find((x) => x.Y === p.Y), keys = Object.keys(p.base).filter((k) => p.base[k] !== a.base[k]);
    const sl = p.scores.filter((s) => { const g = a.scores.find((x) => x.id === s.id); return ['n', 'wr', 'medWin', 'lossPT', 'avgLoss', 'sE', 'dd', 'cagr'].some((k) => s[k] !== g[k]); }).map((s) => s.id);
    console.log(`cut ${cut} Y ${p.Y}: B-RND keys differing [${keys.join(',')}] e.g. cagr ${a.base.cagr} vs ${p.base.cagr}, n ${a.base.n} vs ${p.base.n}, dd ${a.base.dd} vs ${p.base.dd}; slots differing ${sl.length}: ${sl.join(',')}`);
  }
}
