// Information only, added AFTER the round-13 log was read (no rule, variant or selection changed): why does a random skip with
// substitution (the matched coin control) lift net per trade over ONE, on real data and on shuffled bars alike?
// Compares ONE's record trades with the S70 coin control's (seed 1..5): mean stop % (3 ATR / entry), mean bars held, share of signals
// taken within 3 bars of a previous exit on the same stock ("re-entry"), and net per trade split by re-entry vs fresh.
//   node docs/backtests/r13/coin-diag.mjs --data <egx-div> --extra <egx-div-extra>
import { parseArgs } from '../../../tools/backtest/egx100-common.mjs';
import { load13, runAll13, knobsOf, coinOf } from '../../../tools/backtest/r13-entry-select.mjs';
import { rec08, basic } from '../../../tools/backtest/r9-stocks.mjs';
import { shuf12 } from '../../../tools/backtest/r12-one-loss.mjs';

const args = parseArgs(), L = load13(args);
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
function profile(rows) {
  const bySym = new Map(); for (const r of rows) { if (!bySym.has(r.sym)) bySym.set(r.sym, []); bySym.get(r.sym).push(r); }
  const re = [], fresh = [];
  for (const a of bySym.values()) { a.sort((x, y) => x.sigIdx - y.sigIdx); a.forEach((r, k) => ((k && r.sigIdx - a[k - 1].closeIdx <= 3) ? re : fresh).push(r)); }
  const b = basic(rows), br = basic(re), bf = basic(fresh);
  return { n: b.n, netPT: b.netPT, cagr: shuf12(rows, '2008-01-01').cagr, lossPT: b.lossPT, stop: mean(rows.map((r) => r.stopPct)), bars: mean(rows.map((r) => r.bars)), reShare: 100 * re.length / rows.length, reNetPT: br.netPT, freshNetPT: bf.netPT };
}
const T = { sb: new Map(), w: new Map() };
const one = rec08(runAll13(L.stocks, knobsOf('ONE'))), s70 = rec08(runAll13(L.stocks, knobsOf('S70'), { tally: T }));
const line = (lab, p) => `| ${lab} | ${p.n} | ${p.netPT.toFixed(2)}% | ${p.lossPT.toFixed(2)}% | ${p.cagr.toFixed(2)}% | ${p.stop.toFixed(2)}% | ${p.bars.toFixed(1)} | ${p.reShare.toFixed(1)}% | ${p.reNetPT.toFixed(2)}% | ${p.freshNetPT.toFixed(2)}% |`;
const out = ['| Rows (record 2008–2026) | Trades | Net/trade | Loss/trade | Sized CAGR (shuffle mean) | Mean stop % | Mean bars | Re-entries (signal ≤ 3 bars after the previous exit) | Re-entry net/trade | Fresh net/trade |', '|---|---|---|---|---|---|---|---|---|---|',
  line('ONE', profile(one)), line('S70', profile(s70))];
for (let s = 1; s <= 5; s++) out.push(line(`S70 coin seed ${s}`, profile(rec08(runAll13(L.stocks, knobsOf('S70'), { coinOf: coinOf(T, s, 'all') })))));
// same coins with ONE pooled pass share (no stock-year information): every key misses, so coinOf falls back to the overall share
let ev = 0, pass = 0; for (const t of T.sb.values()) { ev += t.ev; pass += t.pass; }
const G = { sb: new Map([['pooled', { ev, pass }]]), w: new Map() };
for (let s = 1; s <= 5; s++) out.push(line(`S70 pooled-share coin seed ${s}`, profile(rec08(runAll13(L.stocks, knobsOf('S70'), { coinOf: coinOf(G, s, 'all') })))));
console.log(`S70 pass share overall ${(100 * pass / ev).toFixed(1)}% (${pass} / ${ev} tests).\n`);
console.log(out.join('\n'));
