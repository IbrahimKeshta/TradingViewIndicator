// stage 3: truncation test of the circuit breaker (tool runBook and own book) + pause state at D
import * as A from './lib7.mjs';
const T7 = await import(A.B + 'r7-f04.mjs');
const ids = ['K01', 'K02', 'K03', 'K04', 'K05', 'K06'];
const full = A.loadAll(), TSf = T7.stocksOf({ U: full.U, X: full.X, E: full.E, XE: full.XE });
const cuts = [['2018-05-20', '2018-04-30'], ['2019-09-15', '2019-08-25'], ['2024-04-28', '2024-04-07'], ['2011-02-10', '2011-01-20']];
const probeSet = new Set(cuts.map((c) => c[0]));
// pick probe dates that are signal days: use the nearest signal day <= D per run (book probes only fire on signal days); add all days of the 10 days before each cut
const allDays = new Set(); for (const st of full.stocks) for (const b of st.bars) allDays.add(b.date);
const daysSorted = [...allDays].sort(); const probes = new Set(); for (const [D] of cuts) { const k = daysSorted.findIndex((d) => d > D); for (let j = Math.max(0, k - 8); j < k; j++) probes.add(daysSorted[j]); }
const F = {}; for (const id of ids) F[id] = { tool: T7.runBook(TSf, T7.knobs(id), full.Mk).rows, mine: A.book(full, id, { probe: probes }) };
for (const [D, safe] of cuts) {
  const W = A.loadAll(D), TS = T7.stocksOf({ U: W.U, X: W.X, E: W.E, XE: W.XE });
  for (const id of ids) {
    const t = T7.runBook(TS, T7.knobs(id), W.Mk).rows, m = A.book(W, id, { probe: probes });
    const a = F[id].tool.filter((r) => r.close <= safe).map(A.key), b = t.filter((r) => r.close <= safe).map(A.key), As = new Set(a), Bs = new Set(b);
    const onlyFull = a.filter((k) => !Bs.has(k)), onlyTr = b.filter((k) => !As.has(k));
    const expl = onlyTr.filter((k) => { const [s, o] = k.split('|'); return F[id].tool.some((r) => r.sym === s && r.open < o && r.close >= o && r.close > safe); }).length;
    const pf = F[id].mine.probes, pt = m.probes, days = Object.keys(pt).filter((d) => d <= D).sort();
    const pdiff = days.filter((d) => pf[d] && (pf[d].blocked !== pt[d].blocked)).map((d) => `${d}: full ${pf[d].blocked} trunc ${pt[d].blocked}`);
    const pausesF = F[id].mine.pauses.filter((p) => p.from <= safe).map((p) => p.from).join(','), pausesT = m.pauses.filter((p) => p.from <= safe).map((p) => p.from).join(',');
    console.log(D, id, 'tool trades closed<=', safe, a.length, b.length, 'only-full', onlyFull.length, 'only-trunc', onlyTr.length, '(explained by open-at-cut trade', expl + ')', '| own vs tool on cut data diff', A.diff(m.rows, t),
      '| pause starts <= safe identical:', pausesF === pausesT, '| blocked-state at probe days <= D:', days.length, 'days,', pdiff.length ? 'DIFF ' + pdiff.join('; ') : 'identical', days.length ? `(state at ${days[days.length - 1]}: ${pt[days[days.length - 1]].blocked ? 'paused' : 'open'})` : '');
  }
}
