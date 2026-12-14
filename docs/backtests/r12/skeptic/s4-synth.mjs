// R12 skeptic s4: synthetic random-walk sanity with MY shuffle (lib12 shuffleLog: each stock's daily log returns shuffled with the
// bar shape travelling with its return, first price kept), EGX100 AND the 96 extras, two independent shuffles (seeds 77000, 88000).
// Market series (EGX30, breadth) stay real, so D and E read the real market against noise stocks.
// For every model: net/trade on the synthetic signals, and the same model on random entries (same stock-years, 10 seeds) on the same
// noise. A look-ahead or fill bug shows as a model beating its own random control, or as a mechanism improving ONE on signals by more
// than it does on random entries.
//   node s4-synth.mjs -> s4.txt
import fs from 'node:fs';
import { load12, myBook, T12, f } from './lib12.mjs';
const { randomCand11 } = await import('file:///G:/tradingViewIndicator/.worktrees/r12-one-loss/tools/backtest/r11-sc-exit.mjs');
const t0 = Date.now(), out = []; const o = (...s) => { for (const x of s) { out.push(x); console.log(x); } };
const rec08 = (rows) => rows.filter((r) => r.open >= '2008-01-01' && r.open <= '2026-12-31');
const bas = (rows) => { const n = rows.length, w = rows.filter((r) => r.pnl > 0).length, net = rows.reduce((a, r) => a + r.pnl, 0), loss = rows.filter((r) => r.pnl <= 0).reduce((a, r) => a + r.pnl, 0); return { n, wr: n ? 100 * w / n : 0, netPT: n ? net / n : 0, lossPT: n ? loss / n : 0 }; };
o('# R12 skeptic s4: synthetic random-walk sanity (my log-return shuffle, EGX100 + extras)', '');
for (const seed of [77000, 88000]) {
  const L = load12(null, { shuffleSeed: seed });
  o(`## Shuffle seed ${seed} (EXAM symbols loaded: ${L.examHit.length})`, '', '| Model | Signals: n / WR / net/t / loss/t | Random (10 seeds): WR / net/t (sd) / loss/t | Seeds with net/t >= signals | dNet/t vs ONE: signals / random |', '|---|---|---|---|---|');
  const ids = ['ONE', ...T12.activeIds()], sig = {}, rnd = {};
  for (const id of ids) sig[id] = bas(rec08(myBook(L, T12.knobsOf(id)).rows));
  const RC = []; for (let s = 1; s <= 10; s++) RC.push(randomCand11(L.stocks, rec08(myBook(L, T12.knobsOf('ONE')).rows), 31000 + s));
  for (const id of ids) {
    const a = RC.map((rc) => bas(rec08(T12.runAll12(L.stocks, T12.knobsOf(id), { candOf: (st) => rc.get(st) }))));
    const mu = (k) => a.reduce((x, y) => x + y[k], 0) / a.length, sd = Math.sqrt(a.reduce((x, y) => x + (y.netPT - mu('netPT')) ** 2, 0) / (a.length - 1));
    rnd[id] = { wr: mu('wr'), netPT: mu('netPT'), lossPT: mu('lossPT'), sd, ge: a.filter((x) => x.netPT >= sig[id].netPT).length };
  }
  for (const id of ids) {
    const s = sig[id], r = rnd[id];
    o(`| ${id} | ${s.n} / ${s.wr.toFixed(1)} / ${f(s.netPT)} / ${f(s.lossPT)} | ${r.wr.toFixed(1)} / ${f(r.netPT)} (${r.sd.toFixed(2)}) / ${f(r.lossPT)} | ${r.ge}/10 | ${f(s.netPT - sig.ONE.netPT)} / ${f(r.netPT - rnd.ONE.netPT)} |`);
  }
  o('');
}
o(`run time ${((Date.now() - t0) / 1000).toFixed(0)} s`);
fs.writeFileSync(new URL('./s4.txt', import.meta.url), out.join('\n') + '\n');
