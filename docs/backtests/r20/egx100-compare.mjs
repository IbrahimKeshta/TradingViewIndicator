// User follow-up to round 20 (2026-12-17): ONE vs U5-E on the EGX100 stocks only (no OPEN extras).
// Part 1: each EGX100 stock alone (research rows: one position per stock, next-open entry, r6-style exits; no account).
// Part 2: the round-20 live account (Mode OPEN, LIVE mechanics, 1,000,000 EGP, 8 positions, 20 priority orders) on EGX100 only.
// Nothing is tuned: the models, cut (U5-early, fitted 2008-2015) and mechanics are round 20's.
//   node docs/backtests/r20/egx100-compare.mjs --data G:/tradingViewIndicator/data/egx-div --extra G:/tradingViewIndicator/data/egx-div-extra --cut 2026-12-16 --json out.json
import fs from 'node:fs';
import { parseArgs } from '../../../tools/backtest/egx100-common.mjs';
import { load20, buildWorld, simAccount, runStats, researchRows, PERIODS, SEEDS, LIVE } from '../../../tools/backtest/r20-live-account.mjs';

const args = parseArgs();
const L = load20(args);
const U = new Set(L.U.symbols);
const keep = L.stocks.map((st, k) => (U.has(st.sym) ? k : -1)).filter((k) => k >= 0);
const MODELS = ['ONE', 'U5-early'];
const out = { cut: L.cuts.early, nStocks: keep.length, perStock: {}, pooled: {}, account: {} };

// ---- part 1: per stock, research rows ----
const stat = (rows) => {
  const n = rows.length, W = rows.filter((r) => r.pnl > 0), Ls = rows.filter((r) => r.pnl <= 0);
  const s = (a) => a.reduce((x, y) => x + y, 0), med = (a) => { if (!a.length) return null; const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
  return { n, w: W.length, l: Ls.length, wr: n ? (100 * W.length) / n : null, net: s(rows.map((r) => r.pnl)), netPT: n ? s(rows.map((r) => r.pnl)) / n : null,
    mW: med(W.map((r) => r.pnl)), mL: med(Ls.map((r) => r.pnl)), aW: W.length ? s(W.map((r) => r.pnl)) / W.length : null, aL: Ls.length ? s(Ls.map((r) => r.pnl)) / Ls.length : null,
    tw: s(W.map((r) => r.pnl)), tl: s(Ls.map((r) => r.pnl)) };
};
for (const P of PERIODS) {
  const pooled = {};
  for (const m of MODELS) {
    const all = [];
    for (const k of keep) {
      const st = L.stocks[k], rows = researchRows(st, L.trades[m][k]).filter((r) => r.open >= P.from);
      all.push(...rows);
      ((out.perStock[P.id] ??= {})[st.sym] ??= {})[m] = stat(rows);
    }
    pooled[m] = stat(all);
  }
  out.pooled[P.id] = pooled;
}

// ---- part 2: live account on EGX100 only ----
const stocks = keep.map((k) => L.stocks[k]);
const trades = Object.fromEntries(MODELS.map((m) => [m, keep.map((k) => L.trades[m][k])]));
const W = buildWorld(stocks, trades);
const pick = ['end', 'cagr', 'dd', 'worstYear', 'worstMonth', 'uwDays', 'n', 'w', 'l', 'wr', 'mW', 'mL', 'aW', 'aL', 'aLE', 'stk', 'pf', 'win', 'loss', 'net', 'top5', 'netPT', 'netResPT'];
const median = (a) => { const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
const pct = (a, q) => { const b = [...a].sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.max(0, Math.round(q * (b.length - 1))))]; };
for (const P of PERIODS) for (const m of MODELS) {
  const runs = [];
  for (let s = 1; s <= SEEDS; s++) runs.push(runStats(simAccount(W, m, { ...LIVE }, { seed: s, from: P.from })));
  const med = Object.fromEntries(pick.map((f) => [f, median(runs.map((r) => r[f]))]));
  med.cagrP10 = pct(runs.map((r) => r.cagr), 0.1); med.cagrP90 = pct(runs.map((r) => r.cagr), 0.9);
  med.ddP10 = pct(runs.map((r) => r.dd), 0.1); med.ddP90 = pct(runs.map((r) => r.dd), 0.9);
  med.years = Object.fromEntries(Object.keys(runs[0].years).map((y) => [y, median(runs.map((r) => r.years[y] ?? 0))]));
  (out.account[P.id] ??= {})[m] = med;
  console.error(`${P.id} ${m} done`);
}
if (args.json) fs.writeFileSync(args.json, JSON.stringify(out, null, 1));
console.log(JSON.stringify({ cut: out.cut, nStocks: out.nStocks, pooled: out.pooled, account: Object.fromEntries(Object.entries(out.account).map(([p, v]) => [p, Object.fromEntries(Object.entries(v).map(([m, x]) => [m, { end: x.end, cagr: x.cagr, dd: x.dd, wr: x.wr, n: x.n }]))])) }, null, 1));
