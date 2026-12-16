// R16 skeptic: truncation window-score comparison (information; reads JSON only).
//   node docs/backtests/r16/skeptic/trunc-cmp.mjs
import fs from 'node:fs';
const dir = 'docs/backtests/r16/skeptic/', full = JSON.parse(fs.readFileSync(dir + 'wf-rerun.json', 'utf8'));
for (const cut of ['2013-12-31', '2019-12-31']) {
  const t = JSON.parse(fs.readFileSync(`${dir}trunc-${cut}.json`, 'utf8'));
  let years = 0, pickSame = 0, scoreCells = 0, scoreDiff = 0, maxd = 0;
  for (const p of t.picks) {
    const f = full.picks.find((x) => x.Y === p.Y); years++; if (f.pick === p.pick && f.wouldPick === p.wouldPick) pickSame++;
    for (const s of p.scores) {
      const g = f.scores.find((x) => x.id === s.id);
      for (const k of ['n', 'wr', 'medWin', 'lossPT', 'avgLoss', 'sE', 'dd', 'cagr']) { scoreCells++; const d = Math.abs(s[k] - g[k]); if (d > 0) scoreDiff++; maxd = Math.max(maxd, d); }
      if (s.q !== g.q || s.why.join() !== g.why.join()) scoreDiff++;
    }
    for (const k of Object.keys(p.base)) { scoreCells++; const d = Math.abs(p.base[k] - f.base[k]); if (d > 0) scoreDiff++; maxd = Math.max(maxd, d); }
    if (p.order.join() !== f.order.join()) scoreDiff++;
  }
  console.log(`--cut ${cut}: test years ${years}; picks (and would-pick) identical ${pickSame}/${years}; window cells compared ${scoreCells} (24 slots x 8 stats + B-RND stats + K1 order + why lists): differing ${scoreDiff}, max |diff| ${maxd.toExponential(2)}`);
}
