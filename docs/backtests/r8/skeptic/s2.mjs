// s2: truncation tests. (a) Record: cut every price/index/breadth series at D, rebuild the engine, walk the record (picks fixed)
// with open-at-cut trades HELD (live semantics) and compare every entry decision on or before D and the book state at D with the
// full run. Also the tool's own bookWalk on the cut data (its end-of-data drop) for contrast. (b) Selection: cut at Y-1 year end,
// rebuild, rerun all 30 fixed walks (hold semantics) and the pick for Y; compare with the full-data pick and training scores.
import fs from 'node:fs';
import * as A from './lib8.mjs';
const T8 = await import(A.B + 'r8-f04.mjs'), T7 = await import(A.B + 'r7-f04.mjs');
const log = (...a) => console.log(...a);
const S1 = JSON.parse(fs.readFileSync(A.SC + 's1.json', 'utf8')), picks = S1.picks, full = S1.rec;
const rk = (r) => `${r.sym}|${r.open}`;
const FULL = A.loadAll();
const fullSig = new Map(); FULL.stocks.forEach((st) => fullSig.set(st.sym, new Set(A.signals(st).map(([i]) => st.bars[i].date))));
for (const D of ['2008-06-15', '2015-06-15', '2018-04-20', '2019-08-25', '2024-04-20', '2026-08-20']) {
  const W = A.loadAll(D);
  // signal causality: signals dated < D - 3 days identical?
  let sigDiff = 0; const lim = new Date(Date.parse(D) - 5 * 864e5).toISOString().slice(0, 10);
  for (const st of W.stocks) { const c = new Set(A.signals(st).map(([i]) => st.bars[i].date).filter((d) => d <= lim)), f = new Set([...fullSig.get(st.sym)].filter((d) => d <= lim)); for (const d of c) if (!f.has(d)) sigDiff++; for (const d of f) if (!c.has(d)) sigDiff++; }
  const Rc = A.walk(W, A.byYear(picks), { from: '2008-01-01', to: D, endOpen: 'hold', probe: new Set([D]) });
  // cut-run entries: closed rows + held rows are not in rows; rebuild entry set from probes is not enough -> rerun with a recorder
  const entC = new Set([...Rc.rows.map(rk), ...Rc.held.map(rk)]);
  // held entries: rerun with endOpen hold but capture via skips? simpler: entries in full with open<=D and close>D should be the held ones
  const fullLE = full.filter((r) => r.open <= D), fullClosed = fullLE.filter((r) => r.close <= W.stocks[0].bars.at(-1).date && r.close <= D);
  const closedMatch = fullClosed.filter((r) => entC.has(rk(r))).length, allMatch = fullLE.filter((r) => entC.has(rk(r))).length, extraC = [...entC].filter((k) => !new Set(fullLE.map(rk)).has(k)).length;
  // book state at D (before D's entries) from the full run
  const pl = Rc.probes.last, openFull = full.filter((r) => r.open < pl.d && r.close > pl.d), unFull = openFull.filter((r) => !(r.arm && r.arm <= pl.d)).length;
  const pr = { open: `${pl.open} (at ${pl.d})`, unarmed: pl.unarmed };
  const fullSet = new Set(fullLE.map(rk)), onlyF = fullLE.filter((r) => !entC.has(rk(r))).map((r) => `${r.sym}@${r.open}->${r.close}`), onlyC = [...entC].filter((k) => !fullSet.has(k));
  log(`   first only-full: ${onlyF.slice(0, 6).join(', ')} | first only-cut: ${onlyC.sort((a, b) => (a.split('|')[1] < b.split('|')[1] ? -1 : 1)).slice(0, 6).join(', ')}`);
  // tool on cut data (its semantics: open-at-end trades dropped)
  const TS = T7.stocksOf({ U: W.U, X: W.X, E: W.E, XE: W.XE }), Tw = T8.walkRecord(TS, picks, W.Mk, { to: D }).rows, tset = new Set(Tw.map(rk));
  const toolDiff = fullLE.filter((r) => !tset.has(rk(r))).length + Tw.filter((r) => !new Set(fullLE.map(rk)).has(rk(r))).length;
  const firstToolDiff = [...fullLE.filter((r) => !tset.has(rk(r))), ...Tw.filter((r) => !new Set(fullLE.map(rk)).has(rk(r)))].map((r) => r.open).sort()[0];
  log(`D ${D}: signal diffs (<= ${lim}) ${sigDiff}; full entries <= D ${fullLE.length}, of which closed by D ${fullClosed.length}, matched in cut run ${closedMatch}; all full entries <= D matched ${allMatch}/${fullLE.length}; cut-run entries not in full ${extraC}; ` +
    `book at D: full open ${openFull.length} unarmed ${unFull} | cut probe open ${pr.open} unarmed ${pr.unarmed}; tool-on-cut entries <= D differing from full: ${toolDiff} (first ${firstToolDiff ?? '-'})`);
}
// (b) selection truncation
const ALL = ['F04L', 'F04B30', ...A.SLOTS, ...['L', 'B'].flatMap((b) => ['U2', 'U4', 'U6', 'T7', 'T10'].map((c) => b + '.' + c))];
for (const Y of [2009, 2016, 2020, 2024]) {
  const W = A.loadAll(`${Y - 1}-12-31`);
  const ONE = [...A.R6.run6(W.U, W.X, A.R6.ONE_M, 'r6'), ...A.R6.run6(W.E, W.XE, A.R6.ONE_M, 'r6', true)];
  const rows = new Map(ALL.map((id) => [id, A.walk(W, A.fixed(id), { endOpen: 'hold' }).rows])); rows.set('ONE', ONE);
  const sc = (id) => { const tr = rows.get(id).filter((r) => r.close < `${Y}-01-01`), s = A.mySized(tr, '2001-01-01'); return { id, cagr: s.cagr, dd: s.dd, sx: A.streakX(tr).n, n: tr.length }; };
  const one = sc('ONE');
  const q = A.SLOTS.map((id) => { const s = sc(id), b = sc(A.baseId(id)); const rob = s.cagr > b.cagr && A.nbs(id).every((n) => sc(n).cagr > b.cagr); return { ...s, ok: rob && s.dd >= one.dd && s.sx <= one.sx }; });
  const top = q.filter((x) => x.ok).reduce((b, x) => (!b || x.cagr > b.cagr ? x : b), null);
  log(`select-truncated ${Y} (data cut ${Y - 1}-12-31): pick ${top ? top.id : 'F04L'} (full-data pick ${picks.find((p) => p.Y === Y).pick}); pick train CAGR ${top?.cagr.toFixed(3)} n ${top?.n}; ONE train sx ${one.sx} dd ${one.dd.toFixed(2)}`);
}
