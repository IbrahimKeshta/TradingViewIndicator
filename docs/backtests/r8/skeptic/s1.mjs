// s1: independent re-run. Parity of my walk with the tool's bookWalk on every variant, my own walk-forward selection
// (in-window robustness), my record vs the tool's record, gate inputs, whole-record robustness, and the two end-of-data /
// validity semantics (information).
import fs from 'node:fs';
import * as A from './lib8.mjs';
const T8 = await import(A.B + 'r8-f04.mjs'), T7 = await import(A.B + 'r7-f04.mjs');
const log = (...a) => console.log(...a);
const t0 = Date.now();
const W = A.loadAll();
log('EGX100', W.U.symbols.length, 'extras', W.E.symbols.length, 'EXAM symbols loaded', W.examHit, 'exam list', W.examList.length);
const L = { U: W.U, X: W.X, E: W.E, XE: W.XE, Mk: W.Mk }; const TS = T7.stocksOf(L);
const ONE = [...A.R6.run6(W.U, W.X, A.R6.ONE_M, 'r6'), ...A.R6.run6(W.E, W.XE, A.R6.ONE_M, 'r6', true)];
const mine = new Map(), skipsOf = new Map();
const rowsOf = (id) => { if (id === 'ONE') return ONE; if (!mine.has(id)) { const w = A.walk(W, A.fixed(id)); mine.set(id, w.rows); skipsOf.set(id, w.skips.length); } return mine.get(id); };
const ALL = ['F04L', 'F04B30', ...A.SLOTS, ...['L', 'B'].flatMap((b) => ['U2', 'U4', 'U6', 'T7', 'T10'].map((c) => b + '.' + c))];
let totDiff = 0;
for (const id of ALL) {
  const t = T8.bookWalk(TS, T8.fixedRule(id), W.Mk), m = rowsOf(id), d = A.diff(m, t.rows);
  totDiff += d; log(`parity ${id}: mine ${m.length} tool ${t.rows.length} diff ${d}; skips mine ${skipsOf.get(id)} tool ${t.stats.capped}`);
}
log('TOTAL parity diffs over', ALL.length, 'walks:', totDiff);
// my selection
const YEARS = Array.from({ length: 19 }, (_, k) => 2008 + k);
const J = JSON.parse(fs.readFileSync(new URL('../wf.json', import.meta.url), 'utf8'));
const picks = [];
for (const Y of YEARS) {
  const memo = new Map(), sc = (id) => { if (!memo.has(id)) { const tr = rowsOf(id).filter((r) => r.close < `${Y}-01-01`), s = A.mySized(tr, '2001-01-01'); memo.set(id, { id, cagr: s.cagr, dd: s.dd, sx: A.streakX(tr).n, maxClose: tr.reduce((m, r) => (r.close > m ? r.close : m), '') }); } return memo.get(id); };
  const one = sc('ONE');
  const q = A.SLOTS.map((id) => { const s = sc(id), b = sc(A.baseId(id)), rob = s.cagr > b.cagr && A.nbs(id).every((n) => sc(n).cagr > b.cagr); return { ...s, rob, ok: rob && s.dd >= one.dd && s.sx <= one.sx }; });
  const top = q.filter((x) => x.ok).reduce((b, x) => (!b || x.cagr > b.cagr ? x : b), null);
  const maxClose = [...memo.values()].reduce((m, s) => (s.maxClose > m ? s.maxClose : m), '');
  const tp = J.picks.find((p) => p.Y === Y).pick;
  picks.push({ Y, pick: top ? top.id : 'F04L' });
  log(`select ${Y}: mine ${top ? top.id : 'F04L(fallback)'} tool ${tp} ${top && top.id === tp ? 'SAME' : 'DIFF'}; qualifying ${q.filter((x) => x.ok).length}, robust ${q.filter((x) => x.rob).length}; ONE train sx ${one.sx} dd ${one.dd.toFixed(1)}; latest training close ${maxClose}`);
}
// record
const R = A.walk(W, A.byYear(picks), { from: '2008-01-01', to: '2026-12-31' });
const rk = (r) => `${r.sym}|${r.open}|${r.close}`, tk = new Set(J.recTrades.map(rk)), mk = new Set(R.rows.map(rk));
log(`record: mine ${R.rows.length} trades, ${R.skips.length} skips; tool ${J.recTrades.length} / ${J.recSkips.length}; trades only-mine ${[...mk].filter((k) => !tk.has(k)).length} only-tool ${[...tk].filter((k) => !mk.has(k)).length}`);
const pnlMax = Math.max(...R.rows.map((r) => Math.abs(r.pnl - (J.recTrades.find((x) => rk(x) === rk(r))?.pnl ?? 99))));
log('max |pnl diff| vs tool record', pnlMax.toFixed(5));
const one = A.stats(A.rec08(ONE)), f4 = A.stats(A.rec08(rowsOf('F04L'))), b30 = A.stats(A.rec08(rowsOf('F04B30'))), pk = A.stats(R.rows);
log('ONE   ', A.fmt(one)); log('F04L  ', A.fmt(f4)); log('F04B30', A.fmt(b30)); log('PICK  ', A.fmt(pk));
// gate
const yb = A.yearsOf(A.rec08(ONE)), yv = A.yearsOf(R.rows), yOk = Object.keys(yb).filter((Y) => yv[Y].dd >= yb[Y].dd - 3).length;
const k = Math.ceil(0.05 * Math.max(R.rows.length, A.rec08(ONE).length)), drop = (rows, kk) => { const s = new Set([...rows].sort((a, b) => b.pnl - a.pnl).slice(0, kk)); return rows.filter((r) => !s.has(r)); };
const eqP = A.mySized(drop(R.rows, k), '2008-01-01').cagr, eqO = A.mySized(drop(A.rec08(ONE), k), '2008-01-01').cagr;
const kP = Math.ceil(0.05 * R.rows.length), kO = Math.ceil(0.05 * A.rec08(ONE).length);
const ownP = A.mySized(drop(R.rows, kP), '2008-01-01').cagr, ownO = A.mySized(drop(A.rec08(ONE), kO), '2008-01-01').cagr;
log(`gate1 streakX ${pk.sx} <=16 ${pk.sx <= 16} (sym-desc tie order: ${pk.sxDesc}); ONE sx ${one.sx}/${one.sxDesc} F04L ${f4.sx}/${f4.sxDesc}`);
log(`gate2 loss ${pk.loss.toFixed(0)} vs ONE ${one.loss.toFixed(0)}: ${pk.loss > one.loss}; l/t ${pk.lossPT.toFixed(3)} vs F04L ${f4.lossPT.toFixed(3)}: ${pk.lossPT >= f4.lossPT}; DD ${pk.dd.toFixed(2)} vs ONE ${one.dd.toFixed(2)}: ${pk.dd >= one.dd}`);
log(`gate3 cagr ${pk.cagr.toFixed(2)} vs ${(one.cagr + 1).toFixed(2)}: ${pk.cagr >= one.cagr + 1}; n/t ${pk.netPT.toFixed(3)} vs ${f4.netPT.toFixed(3)}: ${pk.netPT >= f4.netPT}; top5 ${pk.top5.toFixed(0)} vs ${one.top5.toFixed(0)}: ${pk.top5 >= one.top5}`);
log(`gate4 med ${pk.medWin.toFixed(2)} vs ${pk.medLoss.toFixed(2)}; gate5 years ok ${yOk}/19`);
log(`equal-count k=${k}: PICK ${eqP.toFixed(2)} ONE ${eqO.toFixed(2)} (flip ${pk.cagr > one.cagr && !(eqP > eqO)}); own-5% each (k ${kP}/${kO}): PICK ${ownP.toFixed(2)} ONE ${ownO.toFixed(2)}`);
// whole-record robustness
const wc = (id) => A.mySized(A.rec08(rowsOf(id)), '2008-01-01').cagr;
for (const id of [...new Set(picks.map((p) => p.pick))]) { const b = wc(A.baseId(id)); log(`whole robust ${id}: ${wc(id).toFixed(2)} vs base ${b.toFixed(2)}; nb ${A.nbs(id).map((n) => `${n} ${wc(n).toFixed(2)}`).join(', ')}`); }
// semantics alternatives (information): open-at-end trades held; invalid trades occupy capacity
for (const [nm, o] of [['endOpen=hold', { endOpen: 'hold' }], ['invalid=count', { invalid: 'count' }], ['both', { endOpen: 'hold', invalid: 'count' }]]) {
  const R2 = A.walk(W, A.byYear(picks), { from: '2008-01-01', to: '2026-12-31', ...o }), s2 = A.stats(R2.rows), m2 = new Set(R2.rows.map(rk));
  const dif = [...m2].filter((x) => !mk.has(x)).length + [...mk].filter((x) => !m2.has(x)).length, first = [...R2.rows, ...R.rows].filter((r) => !(m2.has(rk(r)) && mk.has(rk(r)))).map((r) => r.open).sort()[0];
  log(`alt ${nm}: diff ${dif} trades (first differing entry ${first}); invalid occupying ${R2.invalidRows.length}; ${A.fmt(s2)}`);
}
log('invalid trades in record window (tool semantics, never counted):', R.invalidRows.length, 'of which spansJump', R.invalidRows.filter((r) => A.spansJump(W.X.jumps, r) || A.spansJump(W.XE.jumps, r)).length);
fs.writeFileSync(A.SC + 's1.json', JSON.stringify({ picks, rec: R.rows, skips: R.skips, one: A.rec08(ONE), f4: A.rec08(rowsOf('F04L')), b30: A.rec08(rowsOf('F04B30')) }));
log('run time', ((Date.now() - t0) / 1000).toFixed(0), 's');
