// R18 skeptic audit 2 (information; rules fixed before running):
//  F. Per picked family, PICK record vs ONE record on the test years that family was picked (trades opened in those years):
//     n, WR, aL, mW, G, net/trade. For entry filters that keep ONE's own entries (r10, r14): ONE losers the PICK skipped vs kept
//     (Welch t). r13 W waits enter later, so they share no entry with ONE (the paired t of item 7 cannot see them).
//  G. Data-end handling: a ONE trade still open at the data end is dropped WITHOUT blocking the stock (engine 'if (!x) continue'), so
//     later signals in the same stock can open overlapping trades. Count such record trades in the full ONE record (real data end).
//   node docs/backtests/r18/skeptic/audit2.mjs --data <egx-div> --extra <egx-div-extra> --wf <wf json> [--out f.md]
import fs from 'node:fs';
import { parseArgs } from '../../../../tools/backtest/egx100-common.mjs';
import { WF_FROM } from '../../../../tools/backtest/r6-f04.mjs';
import { REC_TO } from '../../../../tools/backtest/r9-stocks.mjs';
import { sigOf } from '../../../../tools/backtest/r15-in-trade-adds.mjs';
import { load18, runAll18, simStock18, lens } from '../../../../tools/backtest/r18-full-capital.mjs';

const args = parseArgs(), Lo = [], o = (...s) => Lo.push(...(s.length ? s : ['']));
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const sd = (a) => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, a.length - 1)); };
const L = load18(args), W = JSON.parse(fs.readFileSync(args.wf, 'utf8'));
const all = runAll18(L.stocks, null), one = all.filter((r) => r.open >= WF_FROM && r.open <= REC_TO), R = W.recTrades;
const fam = (id) => id.split(':')[0];
const yearsOf = {}; for (const p of W.picks) (yearsOf[p.fallback ? 'ONE' : fam(p.pick)] ||= []).push(p.Y);
o('## F. PICK vs ONE on the years each family was picked (trades opened in those years)', '', '| Family | Years | ONE n / WR / aL / mW / G×100 / net/t | PICK n / WR / aL / mW / G×100 / net/t | Selection t (r10 / r14 only) |', '|---|---|---|---|---|');
const c = (m) => `${m.n} / ${m.wr.toFixed(1)}% / ${m.aL.toFixed(2)}% / ${m.mW.toFixed(2)}% / ${m.G.toFixed(3)} / ${m.netPT.toFixed(2)}%`;
for (const [f, ys] of Object.entries(yearsOf)) {
  const inY = (r) => ys.includes(+r.open.slice(0, 4)), a = one.filter(inY), b = R.filter(inY);
  let sel = '—';
  if (f === 'r10' || f === 'r14') {
    const K = new Set(b.map((r) => `${r.sym}|${r.open}`)), los = a.filter((r) => r.pnl <= 0), k = los.filter((r) => K.has(`${r.sym}|${r.open}`)).map((r) => r.pnl), s = los.filter((r) => !K.has(`${r.sym}|${r.open}`)).map((r) => r.pnl);
    sel = `kept ${k.length} aL ${mean(k).toFixed(2)} vs skipped ${s.length} aL ${mean(s).toFixed(2)}; t ${((mean(k) - mean(s)) / Math.sqrt(sd(k) ** 2 / k.length + sd(s) ** 2 / s.length)).toFixed(2)}`;
  }
  o(`| ${f} | ${ys.join(', ')} | ${c(lens(a))} | ${c(lens(b))} | ${sel} |`);
}
o('');
// G. overlapping trades after a dropped open-at-end trade
let dropped = 0, overl = 0; const ex = [];
for (const st of L.stocks) {
  const sig = sigOf(st), n = st.p.C.length, raw = simStock18(st, null), mine = all.filter((r) => r.sym === st.sym);
  // unfiltered rows (before the validity filter): a signal outside every raw row's [openIdx, closeIdx] = an exit that never came
  const inside = (i) => raw.some((r) => i >= r.openIdx && i <= r.closeIdx);
  let first = -1; for (let i = 260; i < n - 2; i++) if (sig[i] && !inside(i)) { first = i; break; }
  if (first < 0) continue;
  dropped++;
  const later = mine.filter((r) => r.openIdx > first && r.open >= WF_FROM && r.open <= REC_TO); overl += later.length; for (const r of later) ex.push(`${r.sym} ${r.open}→${r.close} ${r.pnl.toFixed(2)}%`);
}
o('## G. Data-end handling (full data, ONE)', '', `Stocks whose first unrecorded signal is still open at the data end: ${dropped}; record trades opened later in the same stock while that position would still be held: ${overl}${ex.length ? ' (' + ex.join('; ') + ')' : ''}.`, '');
const t = Lo.join('\n'); if (args.out) fs.writeFileSync(args.out, t + '\n'); console.log(t);
