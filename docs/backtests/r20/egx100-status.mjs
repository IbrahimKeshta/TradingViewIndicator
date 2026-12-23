// Standard status tables (user format, 2026-12-17): ONE vs U5-early, EGX100 only, round-20 live account (Mode OPEN, LIVE,
// 1,000,000 EGP, 8 positions, 20 priority orders). Dumps per-seed account trades (pnl %) and curve stats; tables are built in
// status-table.py from this JSON.
//   node docs/backtests/r20/egx100-status.mjs --data .../egx-div --extra .../egx-div-extra --cut 2026-12-16 --json out.json
import fs from 'node:fs';
import { parseArgs } from '../../../tools/backtest/egx100-common.mjs';
import { load20, buildWorld, simAccount, runStats, PERIODS, SEEDS, LIVE } from '../../../tools/backtest/r20-live-account.mjs';

const args = parseArgs();
const L = load20(args), U = new Set(L.U.symbols);
const keep = L.stocks.map((st, k) => (U.has(st.sym) ? k : -1)).filter((k) => k >= 0);
const MODELS = ['ONE', 'U5-early'];
const W = buildWorld(keep.map((k) => L.stocks[k]), Object.fromEntries(MODELS.map((m) => [m, keep.map((k) => L.trades[m][k])])));
const out = { cut: L.cuts.early, nStocks: keep.length, runs: {} };
for (const P of PERIODS) for (const m of MODELS) {
  const seeds = [];
  for (let s = 1; s <= SEEDS; s++) {
    const res = simAccount(W, m, { ...LIVE }, { seed: s, from: P.from }), st = runStats(res);
    seeds.push({ dd: st.dd, cagr: st.cagr, end: st.end, stk: st.stk, pnl: res.trades.map((t) => +t.pnl.toFixed(4)), egp: res.trades.map((t) => Math.round(t.egp)) });
  }
  (out.runs[P.id] ??= {})[m] = seeds;
  console.error(`${P.id} ${m} done`);
}
fs.writeFileSync(args.json, JSON.stringify(out));
