// s2b: which entry signals change when the data is cut at D (signals dated at least 5 days before D)
import * as A from './lib8.mjs';
const FULL = A.loadAll(), fs = new Map(FULL.stocks.map((st) => [st.sym, new Map(A.signals(st).map(([i, s]) => [st.bars[i].date, s]))]));
for (const D of ['2008-06-15', '2015-06-15', '2024-04-20', '2026-08-20']) {
  const W = A.loadAll(D), lim = new Date(Date.parse(D) - 5 * 864e5).toISOString().slice(0, 10), out = [];
  for (const st of W.stocks) {
    const c = new Map(A.signals(st).map(([i, s]) => [st.bars[i].date, s]).filter(([d]) => d <= lim)), f = fs.get(st.sym);
    for (const [d, s] of c) if (!f.has(d) || f.get(d) !== s) out.push(`${st.sym} ${d} cut:${s} full:${f.get(d) ?? '-'}`);
    for (const [d, s] of f) if (d <= lim && !c.has(d)) out.push(`${st.sym} ${d} cut:- full:${s}`);
  }
  console.log(D, out.join('; '));
}
