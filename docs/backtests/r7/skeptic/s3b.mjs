// truncation re-check with the open-at-cut artifact removed: in the cut run, a stock whose full-run trade is open across the cut
// gets no signals after that trade's entry (as in the full run, where it is busy).
import * as A from './lib7.mjs';
const ids = ['K01', 'K02', 'K03', 'K04', 'K05', 'K06'];
const full = A.loadAll();
const cuts = [['2018-05-20', '2018-04-30'], ['2019-09-15', '2019-08-25'], ['2024-04-28', '2024-04-07'], ['2011-02-10', '2011-01-20']];
const allDays = [...new Set(full.stocks.flatMap((st) => st.bars.map((b) => b.date)))].sort();
for (const [D] of cuts) {
  const k = allDays.findIndex((d) => d > D), probes = new Set(allDays.slice(Math.max(0, k - 40), k));
  const W = A.loadAll(D);
  for (const id of ids) {
    const f = A.book(full, id, { probe: probes }), kn = A.knOf(id);
    const openAt = new Map(); for (const r of [...f.rows, ...f.inv]) if (r.open <= D && r.close > D) openAt.set(r.sym, r.open);
    const t = A.book(W, id, { probe: probes, sig: (st) => A.signals(st, kn).filter(([i]) => !(openAt.has(st.sym) && st.bars[i].date > openAt.get(st.sym))) });
    const a = f.rows.filter((r) => r.close <= D).map(A.key), b = t.rows.filter((r) => r.close <= D).map(A.key);
    const days = Object.keys(t.probes).sort(), pd = days.filter((d) => f.probes[d] && f.probes[d].blocked !== t.probes[d].blocked);
    const ps = (x) => x.pauses.filter((p) => p.from <= D).map((p) => p.from).join(',');
    console.log(D, id, 'trades closed <= D', a.length, b.length, 'diff', A.diff(f.rows.filter((r) => r.close <= D), t.rows.filter((r) => r.close <= D)), '| pause starts <= D identical', ps(f) === ps(t), '| blocked state on', days.length, 'signal days before D:', pd.length ? 'DIFF ' + pd.join(',') : 'identical', `| at ${days[days.length - 1]}: ${t.probes[days[days.length - 1]]?.blocked ? 'paused' : 'open'}`);
  }
}
