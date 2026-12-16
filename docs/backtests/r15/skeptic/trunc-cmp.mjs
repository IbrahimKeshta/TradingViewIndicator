// R15 skeptic: truncation test on the per-slot training SCORES (stronger than the picks): for every test year <= cut, every slot's
// training metrics in the truncated run must equal the full run's. Also lists the slot-windows that missed ONLY the neighbour rule.
//   node docs/backtests/r15/skeptic/trunc-cmp.mjs <full wf json> <trunc json> [<trunc json> ...]
import fs from 'node:fs';
const [full, ...cuts] = process.argv.slice(2), F = JSON.parse(fs.readFileSync(full, 'utf8'));
const K = ['n', 'adds', 'wr', 'medWin', 'streak', 'loss', 'lossPT', 'avgLoss', 'net', 'netPT', 'dd', 'cagr'];
for (const c of cuts) {
  const T = JSON.parse(fs.readFileSync(c, 'utf8'));
  let years = 0, cells = 0, diff = 0, pickDiff = 0;
  for (const pt of T.picks) {
    const pf = F.picks.find((p) => p.Y === pt.Y); years++;
    if (pf.pick !== pt.pick) pickDiff++;
    for (const k of Object.keys(pt.one)) if (typeof pt.one[k] === 'number') { cells++; if (pt.one[k] !== pf.one[k]) diff++; }
    for (const s of pt.scores) { const g = pf.scores.find((x) => x.slot === s.slot); for (const k of K) { cells++; if (s[k] !== g[k]) diff++; } cells++; if (s.q !== g.q || s.why.join() !== g.why.join()) diff++; }
  }
  console.log(`${c}: ${years} test years, picks differing ${pickDiff}, score cells compared ${cells}, differing ${diff}`);
}
const nb = []; for (const p of F.picks) for (const s of p.scores) if (s.why.length === 1 && s.why[0] === 'nb') nb.push(`${p.Y} ${s.slot} (CAGR ${s.cagr.toFixed(2)} vs ONE ${p.one.cagr.toFixed(2)}; failing nb ${s.nb.filter((x) => !x.ok).map((x) => x.id).join('/')})`);
console.log(`slot-windows missing only the neighbour rule: ${nb.length}\n  ${nb.join('\n  ')}`);
const two = []; for (const p of F.picks) for (const s of p.scores) if (s.why.length === 2 && s.why.includes('nb')) two.push(`${p.Y} ${s.slot} ${s.why.join('+')}`);
console.log(`slot-windows missing the neighbour rule + one other: ${two.length}: ${two.join('; ')}`);
const pre = []; for (const p of F.picks) if (p.Y <= 2018) for (const s of p.scores) if (s.why.length <= 2) pre.push(`${p.Y} ${s.slot} ${s.why.join('+')}`);
console.log(`test years <= 2018, slot-windows missing <= 2 rules: ${pre.length}: ${pre.join('; ')}`);
