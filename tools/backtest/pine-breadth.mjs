// Prints EGX100 breadth regimes (share of EGX100 stocks closing above their own SMA50; the F-04 market exit, r5-hybrid.mjs
// buildBreadth) as compact date ranges for the Pine visual of F-04 in src/ict-rsi-ma-indicator.pine.
// TradingView cannot compute EGX100 breadth itself (100 request.security calls), so the indicator embeds these ranges.
// Usage: node tools/backtest/pine-breadth.mjs [--data G:/tradingViewIndicator/data/egx-div]
import { loadEgx100 } from './win-loss-search.mjs';
import { buildBreadth } from './r5-hybrid.mjs';
const i = process.argv.indexOf('--data');
const U = loadEgx100(i > 0 ? process.argv[i + 1] : 'G:/tradingViewIndicator/data/egx-div');
const { dates, b50 } = buildBreadth(U);
const ymd = (d) => d.replaceAll('-', '');
for (const th of [35, 30]) {
  const out = []; let start = null, prev = null;
  for (let k = 0; k < dates.length; k++) {
    const below = Number.isFinite(b50[k]) && b50[k] < th;
    if (below && start === null) start = dates[k];
    if (!below && start !== null) { out.push(`${ymd(start)}-${ymd(prev)}`); start = null; }
    prev = dates[k];
  }
  if (start !== null) out.push(`${ymd(start)}-${ymd(prev)}`);
  console.log(`// below ${th}%: ${out.length} ranges`);
  console.log(`BREADTH_LT${th} = "${out.join(',')}"`);
}
console.log(`BREADTH_THROUGH = ${ymd(dates[dates.length - 1])}`);
console.log(`// last breadth ${b50[b50.length - 1].toFixed(1)}% on ${dates[dates.length - 1]}`);
