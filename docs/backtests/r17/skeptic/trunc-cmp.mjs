// R17 skeptic: truncation and re-run comparisons (information).
//   node docs/backtests/r17/skeptic/trunc-cmp.mjs
// 1. Truncated wf runs (skeptic re-runs) vs the skeptic's full wf run: for every test year <= the cut, the pick AND every slot's
//    training score (n, WR, med win, streak, loss, net, DD, CAGR, qualifies) must be identical (all inputs end before the cut).
// 2. Skeptic re-run json vs the researcher's json (wf, log, phase A, synthetic, truncations): deep-equal after dropping run-time fields.
import fs from 'node:fs';
const dir = 'docs/backtests/r17', S = dir + '/skeptic', rd = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const full = rd(`${S}/wf-rerun.json`), byY = new Map(full.picks.map((p) => [p.Y, p]));
const F = ['n', 'wr', 'medWin', 'avgWin', 'streak', 'loss', 'lossPT', 'avgLoss', 'net', 'dd', 'cagr', 'q'];
for (const cut of ['2013-12-31', '2019-12-31']) {
  const t = rd(`${S}/trunc-${cut}.json`);
  let yrs = 0, pickDiff = 0, cells = 0, cellDiff = 0, oneDiff = 0;
  for (const p of t.picks) {
    const f = byY.get(p.Y); yrs++;
    if (p.pick !== f.pick) pickDiff++;
    for (const k of ['n', 'wr', 'medWin', 'net', 'dd', 'cagr', 'streak']) if (p.one[k] !== f.one[k]) oneDiff++;
    for (const s of p.scores) { const g = f.scores.find((x) => x.slot === s.slot); for (const k of F) { cells++; if (s[k] !== g[k]) cellDiff++; } }
  }
  console.log(`cut ${cut}: test years ${t.picks.map((p) => p.Y).join(',')} (${yrs}); picks ${t.picks.map((p) => p.pick).join(',')}; pick differences ${pickDiff}; ONE window stats differing ${oneDiff}; slot score cells compared ${cells}, differing ${cellDiff}`);
}
const strip = (o) => JSON.stringify(o, (k, v) => (k === 'runTime' ? undefined : v));
for (const [a, b] of [['wf.json', 'wf-rerun.json'], ['log.json', 'log-rerun.json'], ['phase-a.json', 'phasea-rerun.json'], ['synthetic.json', 'synthetic-rerun.json'], ['trunc-2013-12-31.json', 'trunc-2013-12-31.json'], ['trunc-2019-12-31.json', 'trunc-2019-12-31.json']]) {
  const x = fs.readFileSync(`${dir}/${a}`, 'utf8'), y = fs.readFileSync(`${S}/${b}`, 'utf8');
  console.log(`${a} vs skeptic ${b}: ${x === y ? 'byte-identical' : strip(JSON.parse(x)) === strip(JSON.parse(y)) ? 'identical content' : 'DIFFERENT'} (${x.length} / ${y.length} bytes)`);
}
for (const [a, b] of [['wf-raw.md', 'wf-rerun.md'], ['log-raw.md', 'log-rerun.md'], ['phase-a-raw.md', 'phasea-rerun.md'], ['synthetic.md', 'synthetic-rerun.md'], ['trunc-2013-12-31.md', 'trunc-2013-12-31.md'], ['trunc-2019-12-31.md', 'trunc-2019-12-31.md']]) {
  const clean = (s) => s.replace(/<!-- run time .* -->/g, '').trim();
  const x = clean(fs.readFileSync(`${dir}/${a}`, 'utf8')), y = clean(fs.readFileSync(`${S}/${b}`, 'utf8'));
  console.log(`${a} vs skeptic ${b}: ${x === y ? 'identical except run time' : 'DIFFERENT'}`);
}
