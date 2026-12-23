// Standard status tables, full-trades lens: every EGX100 indicator trade (one position per stock, no account, no 8-slot / 1M cap),
// ONE vs U5-early. Rows = round-20 research rows (next-open entry, exits at the trigger close, slippage + 0.30% costs; closed, liquid,
// no restructuring). Summed-% drawdown on the cumulative sum in exit order; losing streak in entry order.
import fs from 'node:fs';
import { parseArgs } from '../../../tools/backtest/egx100-common.mjs';
import { load20, researchRows, PERIODS } from '../../../tools/backtest/r20-live-account.mjs';

const args = parseArgs(), L = load20(args), U = new Set(L.U.symbols), out = { models: {} };
for (const P of PERIODS) for (const m of ['ONE', 'U5-early']) {
  const rows = L.stocks.flatMap((st, k) => (U.has(st.sym) ? researchRows(st, L.trades[m][k]) : [])).filter((r) => r.open >= P.from);
  const byExit = [...rows].sort((a, b) => (a.close < b.close ? -1 : a.close > b.close ? 1 : 0));
  let cum = 0, peak = 0, dd = 0; for (const r of byExit) { cum += r.pnl; peak = Math.max(peak, cum); dd = Math.min(dd, cum - peak); }
  const byEntry = [...rows].sort((a, b) => (a.open < b.open ? -1 : a.open > b.open ? 1 : 0));
  let run = 0, stk = 0; for (const r of byEntry) { if (r.pnl <= 0) { run++; stk = Math.max(stk, run); } else run = 0; }
  (out.models[P.id] ??= {})[m] = [{ pnl: rows.map((r) => +r.pnl.toFixed(4)), dd, stk }];
}
fs.writeFileSync(args.json, JSON.stringify(out));
