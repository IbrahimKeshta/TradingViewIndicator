// R19 Phase B skeptic: recompute picks, gate items and the results.md gate table from phase-b.json with own code (information).
//   node docs/backtests/r19/skeptic-b/r19b-json-check.mjs
import fs from 'node:fs';
const J = JSON.parse(fs.readFileSync(new URL('../phase-b/phase-b.json', import.meta.url), 'utf8'));
const out = [], o = (...s) => { out.push(...s); console.log(...s); };
// 1. selection applied literally
let bad = 0;
for (const p of J.wf.picks) {
  const one = p.one;
  for (const s of p.scores) {
    const fails = [];
    if (!(s.n > 0 && s.wr >= one.wr)) fails.push('WR');
    if (!(s.n > 0 && s.netPT >= one.netPT)) fails.push('netPT');
    if (!(s.n > 0 && s.lossPT >= one.lossPT)) fails.push('lossPT');
    if (!(s.n > 0 && s.mW >= one.mW - 0.5)) fails.push('mW');
    if (!fails.length && !(s.stk <= one.stk)) fails.push('STK');
    if (!s.nb.every((x) => x.ok && x.netPT > one.netPT)) fails.push('nb');
    if ((!fails.length) !== s.q) { bad++; o(`  mismatch ${p.Y} ${s.id}: mine ${fails} theirs ${s.why}`); }
  }
  const q = p.scores.filter((s) => s.q), top = q.reduce((x, s) => (!x || s.netPT > x.netPT ? s : x), null);
  const mine = p.Y === 2008 ? 'ONE' : top ? top.id : 'ONE';
  if (mine !== p.pick) { bad++; o(`  pick mismatch ${p.Y}: mine ${mine} theirs ${p.pick}`); }
}
o(`- selection recomputed from stored training stats: ${bad} mismatches; picks: ${J.wf.picks.map((p) => `${p.Y} ${p.pick}`).join(', ')}`);
o(`- 2008: forced ${J.wf.picks[0].forced}, pick ${J.wf.picks[0].pick}, rule would pick ${J.wf.picks[0].wouldPick}`);
// 2. gate items from stored metrics
const gate = (b, v, beat, t) => ({ g1: v.cagr > b.cagr && v.netPT > b.netPT, g2: v.loss > b.loss && v.lossPT > b.lossPT, g3: v.dd >= b.dd, g4: v.wr >= b.wr, g5: v.stk <= b.stk, g6: v.mW >= b.mW - 0.5,
  g7: v.preWR >= b.preWR && v.preLossPT >= b.preLossPT && v.postWR >= b.postWR && v.postLossPT >= b.postLossPT, g8: beat >= 18, g10: t >= 3 });
const show = (lab, b, v, beat, t, theirs) => { const g = gate(b, v, beat, t), miss = Object.keys(g).filter((k) => !g[k]); o(`- ${lab}: my misses ${miss.join(',')} | theirs ${theirs.miss.join(',')} verdict ${theirs.verdict}`); o(`  ${lab} cagr ${v.cagr.toFixed(2)} dd ${v.dd.toFixed(1)} netPT ${v.netPT.toFixed(3)} lossPT ${v.lossPT.toFixed(3)} wr ${v.wr.toFixed(2)} mW ${v.mW.toFixed(2)} stk ${v.stk.toFixed(2)} pre ${v.preWR.toFixed(1)}/${v.preLossPT.toFixed(2)} post ${v.postWR.toFixed(1)}/${v.postLossPT.toFixed(2)} loss ${v.loss.toFixed(0)} n ${v.n} beat ${beat} t ${t.toFixed(2)}`); };
const b = J.whole.ONE;
o(`  ONE cagr ${b.cagr.toFixed(2)} dd ${b.dd.toFixed(1)} netPT ${b.netPT.toFixed(3)} lossPT ${b.lossPT.toFixed(3)} wr ${b.wr.toFixed(2)} mW ${b.mW.toFixed(2)} stk ${b.stk.toFixed(2)} pre ${b.preWR.toFixed(1)}/${b.preLossPT.toFixed(2)} post ${b.postWR.toFixed(1)}/${b.postLossPT.toFixed(2)} loss ${b.loss.toFixed(0)} n ${b.n}`);
show('PICK', J.wf.one, J.wf.rec, J.wf.cv.beat, J.wf.tN.t, J.wf.gate);
show('X-IDX', b, J.whole['X-IDX'], J.xidx.beat, J.xidx.tN.t, J.xidx.gate);
// t recomputed from stored d
const tOf = (d) => { const m = d.reduce((a, x) => a + x, 0) / d.length, sd = Math.sqrt(d.reduce((a, x) => a + (x - m) ** 2, 0) / (d.length - 1)); return (m / sd) * Math.sqrt(d.length); };
o(`- t from stored d: PICK ${tOf(J.wf.tN.d).toFixed(3)} (n ${J.wf.tN.d.length}), X-IDX ${tOf(J.xidx.tN.d).toFixed(3)}`);
// PROMISING margins (5%)
const w5 = (x, y) => x >= y - 0.05 * Math.abs(y);
for (const [lab, v] of [['PICK', J.wf.rec], ['X-IDX', J.whole['X-IDX']]]) o(`- ${lab} within 5%: CAGR ${w5(v.cagr, b.cagr)} netPT ${w5(v.netPT, b.netPT)} DD ${w5(v.dd, b.dd)} (DD bar ${(b.dd - 0.05 * Math.abs(b.dd)).toFixed(2)})`);
// PICK: years by model, record composition
const cnt = {}; for (const p of J.wf.picks) cnt[p.pick] = (cnt[p.pick] || 0) + 1; o(`- pick counts ${JSON.stringify(cnt)}; fallback ${J.wf.fallback}`);
// fewer-trades check: control means
const m = (a, k) => a.reduce((s, x) => s + x[k], 0) / a.length;
o(`- PICK control: netPT mean ${m(J.wf.ctl, 'netPT').toFixed(3)} (PICK ${J.wf.rec.netPT.toFixed(3)}, ONE ${b.netPT.toFixed(3)}), lossPT mean ${m(J.wf.ctl, 'lossPT').toFixed(3)} (PICK ${J.wf.rec.lossPT.toFixed(3)}), WR mean ${m(J.wf.ctl, 'wr').toFixed(2)} (PICK ${J.wf.rec.wr.toFixed(2)}), n ${Math.min(...J.wf.ctl.map((x) => x.n))}..${Math.max(...J.wf.ctl.map((x) => x.n))} vs ${J.wf.rec.n}`);
o(`- PICK control beats: netPT ${J.wf.ctl.filter((x) => J.wf.rec.netPT > x.netPT).length}/20, lossPT ${J.wf.ctl.filter((x) => J.wf.rec.lossPT > x.lossPT).length}/20`);
o(`- X-IDX control: netPT mean ${m(J.xidx.ctl, 'netPT').toFixed(3)}, lossPT mean ${m(J.xidx.ctl, 'lossPT').toFixed(3)}, WR mean ${m(J.xidx.ctl, 'wr').toFixed(2)} vs ${J.whole['X-IDX'].wr.toFixed(2)}, mW mean ${m(J.xidx.ctl, 'mW').toFixed(2)} vs ${J.whole['X-IDX'].mW.toFixed(2)}`);
// momentum family: mW and 0-2% vs ONE
o('- momentum family (whole record): id n wr mW s02 netPT');
for (const id of Object.keys(J.whole).filter((k) => k.startsWith('M-'))) { const v = J.whole[id]; o(`  ${id} ${v.n} ${v.wr.toFixed(2)} ${v.mW.toFixed(2)} ${v.s02.toFixed(2)} ${v.netPT.toFixed(3)} (Δnet/t ${(v.netPT - b.netPT).toFixed(3)})`); }
o(`  ONE s02 ${b.s02.toFixed(2)} mW ${b.mW.toFixed(2)}; X-IDX s02 ${J.whole['X-IDX'].s02.toFixed(2)}; PICK s02 ${J.wf.rec.s02.toFixed(2)} mW ${J.wf.rec.mW.toFixed(2)} mL ${J.wf.rec.mL.toFixed(2)} payoff ${J.wf.rec.payoff.toFixed(2)}`);
o(`- double costs: ONE ${J.wf.dbl.one.cagr.toFixed(2)}/${J.wf.dbl.one.netPT.toFixed(2)}/${J.wf.dbl.one.dd.toFixed(1)} PICK ${J.wf.dbl.rec.cagr.toFixed(2)}/${J.wf.dbl.rec.netPT.toFixed(2)}/${J.wf.dbl.rec.dd.toFixed(1)} X-IDX ${J.xidx.dbl.x.cagr.toFixed(2)}/${J.xidx.dbl.x.netPT.toFixed(2)}/${J.xidx.dbl.x.dd.toFixed(1)} ONEx ${J.xidx.dbl.one.dd.toFixed(1)}`);
fs.writeFileSync(new URL('./json-check.md', import.meta.url), out.join('\n') + '\n');
