// Info-only (2026-12-16): ONE through books with 8 / 10 / unlimited slots and 1% / 0.5% / 0.25% risk, with the usual trade-quality
// and money tables computed on the trades each book actually TAKES (mean over 20 same-day tie orders).
//   node tools/backtest/research/no-slot-cap-tables.mjs --data <egx-div> --extra <egx-div-extra> [--out f.md]
import fs from 'node:fs';
import { parseArgs } from '../egx100-common.mjs';
import { rng } from '../one-validate.mjs';
import { WF_FROM } from '../r6-f04.mjs';
import { load13 } from '../r13-entry-select.mjs';
import { runAll15, rec15, canon } from '../r15-in-trade-adds.mjs';

const args = parseArgs();
const L = load13(args); L.stockIdx = new Map(L.stocks.map((s, k) => [s.sym, k]));
const rows = canon(rec15(runAll15(L.stocks, null)), L.stockIdx);

// eqSim12's book (1x gross, settle by close date, skip when full or cash < notional), returning the taken rows.
function book(rows, { risk, maxPos, rand }) {
  const tie = new Map(rows.map((r) => [r, rand()]));
  const T = rows.filter((r) => r.open >= WF_FROM).sort((a, b) => a.t - b.t || tie.get(a) - tie.get(b));
  let E = 1, peak = 1, dd = 0, maxOpen = 0, openSum = 0, openDays = 0;
  const open = [], taken = [];
  const settle = (d) => {
    open.sort((a, b) => (a.close < b.close ? -1 : a.close > b.close ? 1 : 0));
    while (open.length && open[0].close <= d) { const x = open.shift(); E += x.notional * x.pnl / 100; if (E > peak) peak = E; dd = Math.min(dd, E / peak - 1); }
  };
  for (const r of T) {
    settle(r.open);
    if (open.length >= maxPos) continue;
    let notional = risk * E / (r.stopPct / 100);
    const used = open.reduce((s, x) => s + x.notional, 0);
    notional = Math.min(notional, Math.max(0, E - used));
    if (notional < 0.01 * E) continue;
    open.push({ ...r, notional }); taken.push(r);
    maxOpen = Math.max(maxOpen, open.length); openSum += open.length; openDays++;
  }
  settle('9999');
  const last = T.reduce((m, r) => (r.close > m ? r.close : m), WF_FROM), yrs = (Date.parse(last) - Date.parse(WF_FROM)) / (365.25 * 864e5);
  return { taken, cagr: 100 * (Math.pow(E, 1 / yrs) - 1), dd: 100 * dd, maxOpen, avgOpen: openSum / Math.max(1, openDays) };
}
const med = (a) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
function stats(tr) {
  const p = tr.map((r) => r.pnl), W = p.filter((x) => x > 0), Lo = p.filter((x) => x <= 0);
  const tw = W.reduce((a, b) => a + b, 0), tl = Lo.reduce((a, b) => a + b, 0), aW = W.length ? tw / W.length : 0, aL = Lo.length ? tl / Lo.length : 0;
  const top = [...W].sort((a, b) => b - a).slice(0, Math.round(0.05 * W.length)).reduce((a, b) => a + b, 0);
  const ord = [...tr].sort((a, b) => (a.open < b.open ? -1 : a.open > b.open ? 1 : a.sym < b.sym ? -1 : 1));
  let s = 0, stk = 0, eq = 0, pk = 0, sdd = 0;
  for (const r of ord) { s = r.pnl <= 0 ? s + 1 : 0; stk = Math.max(stk, s); eq += r.pnl; pk = Math.max(pk, eq); sdd = Math.min(sdd, eq - pk); }
  return { T: p.length, W: W.length, L: Lo.length, WR: 100 * W.length / p.length, mW: med(W), mL: med(Lo), pay: aW / Math.abs(aL), aW, aL,
    s02: 100 * p.filter((x) => x > 0 && x <= 2).length / p.length, TW: tw, TL: tl, NET: tw + tl, x5: tw + tl - top, PF: tw / Math.abs(tl),
    avgR: mean(tr.map((r) => r.pnl / r.stopPct)), STK: stk, DD: sdd };
}
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const BOOKS = [['A', '8 slots, 1%', 8, 0.01], ['B', '10 slots, 1%', 10, 0.01], ['C', 'no limit, 1%', 1e9, 0.01], ['D', 'no limit, 0.5%', 1e9, 0.005], ['E', 'no limit, 0.25%', 1e9, 0.0025]];
const res = [['ALL', 'every ONE signal (no book)', { ...stats(rows), CAGR: NaN, SDD: NaN, maxOpen: NaN, avgOpen: NaN }]];
for (const [id, lab, maxPos, risk] of BOOKS) {
  const runs = Array.from({ length: 20 }, (_, s) => book(rows, { risk, maxPos, rand: rng(9001 + s) }));
  const st = runs.map((r) => stats(r.taken)), keys = Object.keys(st[0]);
  const m = Object.fromEntries(keys.map((k) => [k, mean(st.map((x) => x[k]))]));
  m.CAGR = mean(runs.map((r) => r.cagr)); m.SDD = mean(runs.map((r) => r.dd)); m.maxOpen = mean(runs.map((r) => r.maxOpen)); m.avgOpen = mean(runs.map((r) => r.avgOpen));
  res.push([id, lab, m]);
}
const f = (x, d = 0, pct = false, sign = false) => (Number.isFinite(x) ? (sign && x > 0 ? '+' : '') + x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }) + (pct ? '%' : '') : '—');
const out = [];
const o = (s = '') => { out.push(s); console.log(s); };
o('<!-- research/no-slot-cap-tables.mjs | ONE, info only, hindsight; trades the book takes, mean of 20 tie orders -->');
o('| M | Book | Open (avg / max) |'); o('|---|---|---|');
for (const [id, lab, m] of res) o(`| ${id} | ${lab} | ${f(m.avgOpen, 1)} / ${f(m.maxOpen, 0)} |`);
o(''); o('| M | T | W | L | WR | mW | mL | pay | aW | aL | 0-2% |'); o('|---|---|---|---|---|---|---|---|---|---|---|');
for (const [id, , m] of res) o(`| ${id} | ${f(m.T)} | ${f(m.W)} | ${f(m.L)} | ${f(m.WR, 1, true)} | ${f(m.mW, 2, true, true)} | ${f(m.mL, 2, true)} | ${f(m.pay, 2)} | ${f(m.aW, 2, true, true)} | ${f(m.aL, 2, true)} | ${f(m.s02, 1, true)} |`);
o(''); o('| M | TW | TL | NET | w/o top5 | PF | avgR | STK | DD | CAGR | SDD |'); o('|---|---|---|---|---|---|---|---|---|---|---|');
for (const [id, , m] of res) o(`| ${id} | ${f(m.TW, 0, true, true)} | ${f(m.TL, 0, true)} | ${f(m.NET, 0, true, true)} | ${f(m.x5, 0, true, true)} | ${f(m.PF, 2)} | ${f(m.avgR, 2, false, true)} | ${f(m.STK, 1)} | ${f(m.DD, 0, true)} | ${f(m.CAGR, 1, true)} | ${f(m.SDD, 1, true)} |`);
if (args.out) fs.writeFileSync(args.out, out.join('\n') + '\n');
