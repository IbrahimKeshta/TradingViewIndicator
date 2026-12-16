// helper: per-variant period deltas from docs/backtests/r17/log.json (information; used for the r17 log / results docs)
//   node docs/backtests/r17/split-deltas.mjs
import fs from 'node:fs';
const J = JSON.parse(fs.readFileSync(new URL('./log.json', import.meta.url), 'utf8')), o = J.split.ONE, W1 = J.whole.ONE.m;
console.log('| Variant | < 2020 Δnet | < 2020 ΔWR | 2020+ Δnet | 2020+ ΔWR | whole Δnet | whole ΔWR | sized CAGR Δ | sized DD Δ | ctl beats CAGR / med win |');
console.log('|---|---|---|---|---|---|---|---|---|---|');
const f = (x, d = 0) => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(d);
for (const [id, s] of Object.entries(J.split)) {
  if (id === 'ONE') continue;
  const w = J.whole[id].m;
  console.log(`| ${id} | ${f(s.pre.net - o.pre.net)} | ${f(s.pre.wr - o.pre.wr, 2)} | ${f(s.post.net - o.post.net)} | ${f(s.post.wr - o.post.wr, 2)} | ${f(w.net - W1.net)} | ${f(w.wr - W1.wr, 2)} | ${f(w.shf.cagr - W1.shf.cagr, 2)} | ${f(w.shf.dd - W1.shf.dd, 2)} | ${J.ctl[id].beatC}/20 · ${J.ctl[id].beatW}/20 |`);
}
