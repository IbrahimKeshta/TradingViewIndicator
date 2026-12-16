// R17 skeptic: diagnose the few ONE rows where the skeptic's raw-SMA simulator differs from runAll17 (information).
//   node docs/backtests/r17/skeptic/diag-a.mjs --data <egx-div> --extra <egx-div-extra>
import { parseArgs } from '../../../../tools/backtest/egx100-common.mjs';
import { load17, runAll17 } from '../../../../tools/backtest/r17-trigger-hold.mjs';
const args = parseArgs(), L = load17(args);
const key = (r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(9)}`;
const R = runAll17(L.stocks, null), A = new Set(R.map(key));
// re-derive: for each runAll17 row, compare the SMA20 exit flags d.st.sma20 with C < own SMA20 over the trade
let flagDiff = 0, nonTie = 0, engDiff = 0; const ex = [];
for (const st of L.stocks) {
  const p = st.p, C = p.C, n = C.length, f = st.d.st.sma20;
  for (let i = 19; i < n; i++) {
    let s = 0; for (let k = i - 19; k <= i; k++) s += C[k];
    const mine = C[i] < s / 20, theirs = !!f[i];
    if (mine !== theirs && Math.abs(C[i] - s / 20) > 1e-9 * C[i]) nonTie++;
    if (!!f[i] !== (C[i] < p.sma20[i])) engDiff++;
    if (mine !== theirs) { flagDiff++; if (ex.length < 12) ex.push(`${st.sym} ${p.bars[i].date} C=${C[i]} ownSMA=${(s / 20).toFixed(6)} p.sma20=${p.sma20?.[i]} flag=${theirs}`); }
  }
}
console.log(`bars where d.st.sma20 (close-below-SMA20 flag) != (C < own 20-close mean): ${flagDiff}; of these NOT a float tie (|C - SMA| > 1e-9 C): ${nonTie}; bars where the flag != (C < p.sma20): ${engDiff}`);
for (const e of ex) console.log('  ' + e);
console.log('runAll17 ONE rows', R.length, 'distinct keys', A.size);
