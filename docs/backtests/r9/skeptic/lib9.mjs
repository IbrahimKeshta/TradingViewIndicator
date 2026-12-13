// R9/R10 skeptic audit library. Loads the round-9 universe (EGX100 + OPEN extras) exactly as r9-stocks.mjs load(), optionally
// truncated at a date D (every stock, extra and index bar after D removed BEFORE any context, breadth, ICT set, feature or
// cut-off is built). Used by the truncation test (s1) and the independent re-runs.
export const B = 'file:///G:/tradingViewIndicator/.worktrees/r9-stock-failures/tools/backtest/';
export const T9 = await import(B + 'r9-stocks.mjs');
export const T10 = await import(B + 'r10-beta.mjs');
const { buildMarket } = await import(B + 'r5-hybrid.mjs');
const { loadEgx100 } = await import(B + 'win-loss-search.mjs');
const { loadList } = await import(B + 'rd-breakout.mjs');
const { splitExtra } = await import(B + 'research-split.mjs');
export const R6 = await import(B + 'r6-f04.mjs');
export const R7 = await import(B + 'r7-f04.mjs');
export const R8 = await import(B + 'r8-f04.mjs');
export const DATA = 'G:/tradingViewIndicator/data/egx-div', EXTRA = 'G:/tradingViewIndicator/data/egx-div-extra';

export const cutSet = (S, D) => {
  const bars = Object.fromEntries(S.symbols.map((s) => [s, S.bars[s].filter((b) => b.date <= D)]));
  return { ...S, symbols: S.symbols.filter((s) => bars[s].length > 0), bars,
    indexBars: Object.fromEntries(Object.entries(S.indexBars || {}).map(([k, v]) => [k, Array.isArray(v) ? v.filter((b) => b.date <= D) : v])) };
};

export function load9(D = null) {
  let U = loadEgx100(DATA); const sp = splitExtra(EXTRA); let E = loadList(sp.open, EXTRA, DATA);
  const examHit = [...U.symbols, ...E.symbols].filter((s) => sp.exam.includes(s));
  if (D) { U = cutSet(U, D); E = cutSet(E, D); }
  const Mk = buildMarket(U), X = R6.ctx6(U, Mk), XE = R6.ctx6(E, Mk);
  const L = { U, X, E, XE, Mk, dataDir: DATA, extraDir: EXTRA };
  L.stocks = R7.stocksOf(L);
  for (const st of L.stocks) st.IX = Mk.IX;
  L.cuts = T9.yearCuts(L.stocks);
  L.examHit = examHit; L.examN = sp.exam.length; L.openN = sp.open.length;
  return L;
}
export const key = (r) => `${r.sym}|${r.open}|${r.close}|${r.src}|${r.reason}|${r.pnl.toFixed(6)}|${r.mult}`;
