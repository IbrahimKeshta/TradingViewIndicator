// Standard-table report: current ICT (PB + TR) vs "all three signals, each its own position, all with the breakout exit"
// (PB, TR and BO entries; sell 1/3 at +3 ATR, the rest on a close below SMA20, stop = close <= entry - 3 ATR, 120-bar cap).
//
//   node tools/backtest/combo-report.mjs --data <egx-div> --final-dir <egx-final> [--out report.md]
import fs from 'node:fs';
import path from 'node:path';
import { EGX30_LIST } from './ict-engine.mjs';
import { EGX_CFG } from './scan-core.mjs';
import { parseArgs } from './egx100-common.mjs';
import { metrics, compareCells, columns, HEADER_COLS } from './standard-report.mjs';
import { loadEgx100, loadFinal, rowsOf } from './win-loss-search.mjs';
import { universe, boContext, boRows } from './bo-v2-search.mjs';

const EXIT = { bank: 1 / 3, tAtr: 3 };
const E30 = new Set(EGX30_LIST.split(',').filter(Boolean));
const withT = (rs) => rs.map((r) => ({ ...r, t: r.t ?? Date.parse(r.open) / 1000, idx: E30.has(r.sym) ? 'EGX30' : 'EGX70' }));
const fmt = (x) => Math.round(x).toLocaleString('en-US');
const mk = (o, n, dir) => (o === n ? '' : (n - o) * dir > 0 ? ' 🟢' : ' 🔴');

function main() {
  const args = parseArgs();
  const U = loadEgx100(path.resolve(args.data));
  const full = universe(U, null), X = boContext(full);
  const ict = withT(rowsOf(full, EGX_CFG(true), X.jumps));
  const combo = withT([...boRows(full, X, { mode: 'PB', ...EXIT }).map((r) => ({ ...r, model: 'PB' })), ...boRows(full, X, { mode: 'TR', ...EXIT }).map((r) => ({ ...r, model: 'TR' })), ...boRows(full, X, EXIT).map((r) => ({ ...r, model: 'BO' }))]);
  let F = null;
  if (args['final-dir']) {
    const S = loadFinal(path.resolve(args['final-dir']), path.resolve(args.data)), XF = boContext(S);
    F = { ict: withT(rowsOf(S, EGX_CFG(true), XF.jumps)), combo: withT([...boRows(S, XF, { mode: 'PB', ...EXIT }), ...boRows(S, XF, { mode: 'TR', ...EXIT }), ...boRows(S, XF, EXIT)]) };
  }
  const newest = Math.max(...ict.map((r) => r.t)), hold = newest - 365 * 86400;
  const sets = [
    ['🌐 EGX100 (101 stocks), 2001–2026', () => true, ict, combo],
    ['EGX30 stocks', (r) => r.idx === 'EGX30', ict, combo],
    ['EGX70 stocks', (r) => r.idx === 'EGX70', ict, combo],
    ['Entries before 2020', (r) => r.open < '2020-01-01', ict, combo],
    ['Entries 2020 onward', (r) => r.open >= '2020-01-01', ict, combo],
    ['Last 12 months', (r) => r.t >= hold, ict, combo],
  ];
  if (F) sets.push(['60 stocks outside EGX100, full history', () => true, F.ict, F.combo]);

  const L = [], o = (...s) => L.push(...(s.length ? s : ['']));
  o(`# ICT today vs all three signals with the breakout exit — standard table (${new Date().toLocaleDateString('en-CA')})`, '');
  o('> **before** = current ICT, Preset EGX Daily (PB + TR, two positions per stock). **after** = PB, TR and breakout (BO: first close above the '
    + 'prior 120-day high) entries, each in its own position, all with the breakout exit: sell 1/3 at +3 ATR, the rest on a close below SMA20 '
    + '(from the 4th bar), stop = a close at or below entry − 3 ATR, 120-bar cap.', '');
  o('> Each trade in % of entry minus 0.30% commission, summed, not compounded; Won = result > 0. Losing Streak and Max Drawdown: all stocks '
    + 'together in entry order. 🟢 better / 🔴 worse (fewer losses, a smaller total loss, a shorter streak and a shallower drawdown are better; '
    + 'more Won and fewer Lost are better; Total Trades has no mark). Trades held across an unadjusted restructuring are left out. Every set has been '
    + 'looked at in earlier tests: backtest evidence, not out-of-sample proof.', '');
  o('## 🏆 Before → after', '');
  o('| Set | 🔢 Total Trades | ✅ Won | ❌ Lost | ' + HEADER_COLS.split('|').slice(1).join('|'), '| :--- |' + ' :---: |'.repeat(11));
  for (const [name, keep, a0, b0] of sets) {
    const a = a0.filter(keep), b = b0.filter(keep), ma = metrics(a), mb = metrics(b);
    const wa = a.filter((r) => r.pnl > 0).length, wb = b.filter((r) => r.pnl > 0).length;
    const c = compareCells(ma, mb);
    o(`| ${name} | ${c[0]} | ${fmt(wa)} → **${fmt(wb)}**${mk(wa, wb, 1)} | ${fmt(a.length - wa)} → **${fmt(b.length - wb)}**${mk(a.length - wa, b.length - wb, -1)} | ${c.slice(1).join(' | ')} |`);
  }
  o();
  o('## after, by entry signal (EGX100, 2001–2026)', '', '| Signal | Won | Lost | ' + HEADER_COLS, '| :--- |' + ' :---: |'.repeat(11));
  for (const m of ['PB', 'TR', 'BO']) { const r = combo.filter((x) => x.model === m), w = r.filter((x) => x.pnl > 0).length; o(`| ${m} | ${fmt(w)} | ${fmt(r.length - w)} | ` + columns(metrics(r)).map((c) => c[0]).join(' | ') + ' |'); }
  const w = combo.filter((x) => x.pnl > 0).length;
  o(`| **ALL** | **${fmt(w)}** | **${fmt(combo.length - w)}** | ` + columns(metrics(combo)).map((c) => `**${c[0]}**`).join(' | ') + ' |', '');
  o('## before, by entry signal (EGX100, 2001–2026)', '', '| Signal | Won | Lost | ' + HEADER_COLS, '| :--- |' + ' :---: |'.repeat(11));
  for (const m of ['PB', 'TR']) { const r = ict.filter((x) => x.model === m), w2 = r.filter((x) => x.pnl > 0).length; o(`| ${m} | ${fmt(w2)} | ${fmt(r.length - w2)} | ` + columns(metrics(r)).map((c) => c[0]).join(' | ') + ' |'); }
  const w3 = ict.filter((x) => x.pnl > 0).length;
  o(`| **ALL** | **${fmt(w3)}** | **${fmt(ict.length - w3)}** | ` + columns(metrics(ict)).map((c) => `**${c[0]}**`).join(' | ') + ' |', '');
  const text = L.join('\n');
  if (args.out) fs.writeFileSync(args.out, text + '\n');
  process.stdout.write(text + '\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))) main();
