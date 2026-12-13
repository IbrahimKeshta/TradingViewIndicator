// R9 skeptic s1b: which trades differ between the full and the truncated run (ONE, F04L), and why.
import { load9, T9, key } from './lib9.mjs';
const D = process.argv[2] || '2013-12-31';
const Lf = load9(), Lt = load9(D);
const jf = new Map(), jt = new Map();
for (const [L, M] of [[Lf, jf], [Lt, jt]]) for (const [S, X] of [[L.U, L.X], [L.E, L.XE]]) for (const s of S.symbols) M.set(s, X.jumps?.[s] ?? X.jumps);
for (const id of ['ONE', 'F04L']) {
  const raw = (L) => { const out = []; for (const st of L.stocks) for (const r of T9.simStock(st, T9.fixedRule(id), L.cuts)) out.push({ r, ok: st.valid(r), st }); return out; };
  const A = raw(Lf), Bt = raw(Lt);
  const ka = new Map(A.map((x) => [key(x.r), x])), kb = new Map(Bt.map((x) => [key(x.r), x]));
  console.log(`## ${id}: raw trades closed <= D full ${A.filter((x) => x.r.close <= D).length}, trunc ${Bt.filter((x) => x.r.close <= D).length}`);
  for (const [k, x] of kb) if (x.r.close <= D && (!ka.has(k) || ka.get(k).ok !== x.ok)) {
    const f = ka.get(k);
    console.log(`  ${k}  trunc valid=${x.ok}  full: ${f ? 'same trade, valid=' + f.ok : 'absent'}  liq=${x.st.liq}`);
  }
  for (const [k, x] of ka) if (x.r.close <= D && !kb.has(k)) console.log(`  only in full: ${k} valid=${x.ok}`);
}
// jumps near D: how is a jump defined, and does the full run know about jumps the truncated run cannot see?
const X = Lf.X; console.log('jumps object keys sample:', Object.keys(X.jumps || {}).slice(0, 5), typeof X.jumps);
