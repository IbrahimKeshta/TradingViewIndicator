// information only (post-hoc): record with P05 -> breadth exit 25; does it clear the controls?
import fs from 'node:fs';
import * as A from './lib7.mjs';
const W = A.loadAll();
const ONE = A.rec08([...A.R6.run6(W.U, W.X, A.R6.ONE_M, 'r6'), ...A.R6.run6(W.E, W.XE, A.R6.ONE_M, 'r6', true)]);
const picks = JSON.parse(fs.readFileSync('s2.json', 'utf8')).picks.map(([Y, pick]) => ({ Y, pick }));
const alt = (id) => (id === 'P05' ? { brExit: 25 } : id), cache = new Map();
const rowsOf = (id) => { const k = JSON.stringify(alt(id)); if (!cache.has(k)) cache.set(k, A.book(W, alt(id)).rows); return cache.get(k); };
const yOf = (r) => +r.open.slice(0, 4);
function chain(rf) { const out = [], lc = new Map(); for (const p of picks) for (const r of A.ord(rf(p.pick).filter((x) => yOf(x) === p.Y))) { const l = lc.get(r.sym); if (l && r.open <= l) continue; out.push(r); lc.set(r.sym, r.close); } return out; }
const rec = chain(rowsOf), s = A.stats(rec); console.log('REC25', A.fmt(s));
const k = Math.ceil(0.05 * Math.max(rec.length, ONE.length)), drop = (rows) => { const c = new Set([...rows].sort((a, b) => b.pnl - a.pnl).slice(0, k)); return rows.filter((r) => !c.has(r)); };
console.log('equal-count', k, 'REC25', A.mySized(drop(rec), '2008-01-01').cagr.toFixed(2), 'ONE', A.mySized(drop(ONE), '2008-01-01').cagr.toFixed(2));
const res = [];
for (let sd = 7001; sd <= 7020; sd++) {
  const r = A.rng(sd), need = new Map(); for (const t of rec) { const kk = t.sym + '|' + t.open.slice(0, 4); need.set(kk, (need.get(kk) || 0) + 1); }
  const bySym = new Map(W.stocks.map((x, i) => [x.sym, i])), RB = new Map();
  for (const [kk, n] of [...need.entries()].sort()) { const [sym, ys] = kk.split('|'), si = bySym.get(sym), st = W.stocks[si], p = st.p, el = [];
    for (let i = 260; i < p.C.length - 2; i++) if (st.bars[i].date.startsWith(ys) && p.atr[i] / p.C[i] >= 0.005 && p.vol20[i - 1] > 0 && p.O[i + 1] > 0 && (!st.liq || A.liquidAt(st.bars, i))) el.push(i);
    for (let m = 0; m < n && el.length; m++) { const j = Math.floor(r() * el.length); if (!RB.has(si)) RB.set(si, []); RB.get(si).push([el[j], 'RND']); el.splice(j, 1); } }
  for (const v of RB.values()) v.sort((a, b) => a[0] - b[0]);
  const c = new Map(), rf = (id) => { const kk = JSON.stringify(alt(id)); if (!c.has(kk)) c.set(kk, A.book(W, alt(id), { sig: (st, i) => RB.get(i) || [] }).rows); return c.get(kk); };
  const rr = chain(rf); res.push({ n: rr.length, net: rr.reduce((x, y) => x + y.pnl, 0), cagr: A.mySized(rr, '2008-01-01').cagr });
}
const m = (f) => res.reduce((a, x) => a + x[f], 0) / res.length;
console.log('random (20 seeds) n', m('n').toFixed(0), 'net', m('net').toFixed(0), 'cagr', m('cagr').toFixed(2), '| REC25 net', s.net.toFixed(0), 'cagr', s.cagr.toFixed(2), 'seeds below REC25', res.filter((x) => x.cagr < s.cagr).length);
