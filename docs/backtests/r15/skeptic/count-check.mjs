// R15 skeptic: re-count the hindsight claims in the results doc from log.json (whole record, 30 slots vs ONE).
//   node docs/backtests/r15/skeptic/count-check.mjs docs/backtests/r15/log.json
import fs from 'node:fs';
const J = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), W = J.whole, o = W.ONE.m, c = {};
const inc = (k, b) => { c[k] = (c[k] || 0) + (b ? 1 : 0); };
for (const [id, v] of Object.entries(W)) {
  if (id === 'ONE') continue; const m = v.m;
  inc('avgLoss worse', m.avgLoss < o.avgLoss); inc('avgLoss better', m.avgLoss > o.avgLoss); inc('lossPT worse', m.lossPT < o.lossPT);
  inc('exit streak (shuffled) worse', m.ss.x > o.ss.x); inc('entry streak (shuffled) worse', m.ss.e > o.ss.e);
  inc('sized CAGR lower', m.shf.cagr < o.shf.cagr); inc('sized CAGR lower by > 3 pt (outside the declared tie band)', m.shf.cagr < o.shf.cagr - 3);
  inc('sized DD deeper', m.shf.dd < o.shf.dd); inc('summed net higher', m.net > o.net); inc('net w/o top 5% higher', m.top5 > o.top5);
  inc('WR >= ONE - 0.5', m.wr >= o.wr - 0.5); inc('median win >= ONE - 0.5', m.medWin >= o.medWin - 0.5);
}
const d = Object.entries(W).filter(([id]) => id !== 'ONE').map(([id, v]) => [id, v.m.shf.cagr - o.shf.cagr]).sort((a, b) => b[1] - a[1]);
console.log(c);
console.log('CAGR delta vs ONE (best 5):', d.slice(0, 5).map(([id, x]) => `${id} ${x.toFixed(2)}`).join(', '));
console.log('CAGR delta vs ONE (worst 5):', d.slice(-5).map(([id, x]) => `${id} ${x.toFixed(2)}`).join(', '));
console.log('ONE avgLoss', o.avgLoss, 'X20-T3-N1 avgLoss', W['X20-T3-N1'].m.avgLoss);
