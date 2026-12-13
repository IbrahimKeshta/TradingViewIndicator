// R9/R10 skeptic s6: variant count (how many fixed variants beat their base on the whole record, hindsight) and a Welch t-test of
// the B1-80 skip: R of the base trades it removes vs the base trades it keeps (own sim via s2's definitions is not needed: the tool's
// rows are used, keyed by stock and signal date).
import fs from 'node:fs';
import { load9, T9, T10 } from './lib9.mjs';
const J9 = JSON.parse(fs.readFileSync('../wf.json', 'utf8')), J10 = JSON.parse(fs.readFileSync('../../r10/wf.json', 'utf8'));
for (const [nm, J] of [['r9', J9], ['r10', J10]]) for (const b of ['O', 'F']) {
  const log = J.bases[b].log, bid = b === 'O' ? 'ONE' : 'F04L', B = log[bid], ids = Object.keys(log).filter((k) => k !== bid);
  const perT = ids.filter((k) => log[k].lossPT > B.lossPT && log[k].netPT > B.netPT), all = perT.filter((k) => log[k].loss > B.loss && log[k].streakX <= B.streakX && log[k].shf.cagr > B.shf.cagr && log[k].shf.dd >= B.shf.dd && log[k].wr >= (b === 'O' ? B.wr - 3 : B.wr));
  console.log(`${nm} base ${bid}: ${ids.length} fixed variants; better loss/t AND net/t: ${perT.length} [${perT.join(', ')}]; also total loss, streak, shuffle CAGR/DD, WR rule: ${all.length} [${all.join(', ')}]`);
}
const L = load9(), C10 = T10.cuts10(L.stocks), hook = T10.makeHook(C10);
const run = (k) => T9.rec08(T9.runAll(L.stocks, () => k, L.cuts, { hook }));
for (const b of ['F', 'O']) {
  const base = run({ base: b, k: {} }), v = run({ base: b, k: { b1: 80 } }), vk = new Set(v.map((r) => r.sym + r.open));
  const rem = base.filter((r) => !vk.has(r.sym + r.open)), keep = base.filter((r) => vk.has(r.sym + r.open));
  const st = (a) => { const x = a.map((r) => r.R), m = x.reduce((s, y) => s + y, 0) / x.length, s2 = x.reduce((s, y) => s + (y - m) ** 2, 0) / (x.length - 1); return { n: x.length, m, s2 }; };
  const A = st(rem), K = st(keep), t = (K.m - A.m) / Math.sqrt(A.s2 / A.n + K.s2 / K.n);
  const pA = (a) => a.reduce((s, r) => s + r.pnl, 0) / a.length;
  console.log(`B1-80 on ${b}: removed ${A.n} base trades (mean R ${A.m.toFixed(3)}, net/t ${pA(rem).toFixed(2)}%) vs kept ${K.n} (mean R ${K.m.toFixed(3)}, net/t ${pA(keep).toFixed(2)}%); Welch t of the difference ${t.toFixed(2)}`);
  for (const [nm, f] of [['pre-2020', (r) => r.open < '2020-01-01'], ['2020+', (r) => r.open >= '2020-01-01']]) {
    const a = st(rem.filter(f)), k = st(keep.filter(f)); console.log(`   ${nm}: removed ${a.n} mean R ${a.m.toFixed(3)} vs kept ${k.n} ${k.m.toFixed(3)}, t ${((k.m - a.m) / Math.sqrt(a.s2 / a.n + k.s2 / k.n)).toFixed(2)}`);
  }
}
