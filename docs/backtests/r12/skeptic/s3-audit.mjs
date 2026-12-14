// R12 skeptic s3: win size, structural WR ceilings, fewer-trades / exposure illusion, t-stats, random-entry control on real data.
//   node s3-audit.mjs -> s3.txt
import fs from 'node:fs';
import { load12, myBook, myMetrics, sized, T12, R6, f } from './lib12.mjs';
const { randomCand11 } = await import('file:///G:/tradingViewIndicator/.worktrees/r12-one-loss/tools/backtest/r11-sc-exit.mjs');
const t0 = Date.now(), out = []; const o = (...s) => { for (const x of s) { out.push(x); console.log(x); } };
const L = load12(); const rec08 = (rows) => rows.filter((r) => r.open >= '2008-01-01' && r.open <= '2026-12-31');
const ids = ['ONE', ...T12.activeIds()], R = {}, M = {};
// heat models: causal count (every open position known at the close counts unless a restructuring jump already happened since
// its open); the tool's count differs only in jump-spanning / still-open positions (s1 §4: 11-63 trades)
for (const id of ids) { R[id] = rec08(myBook(L, T12.knobsOf(id), { causal: true }).rows); }
const WF = JSON.parse(fs.readFileSync(new URL('../wf.json', import.meta.url)));
o('# R12 skeptic s3: win size, WR ceilings, exposure, t-stats, random-entry control', '', `EXAM symbols loaded: ${L.examHit.length}`, '');
// 1. structural WR ceiling: same-signal families
o('## 1. Can A / B / E ever keep ONE\'s WR? (same signals as ONE; trades matched by stock and signal date)', '', '| Model | Matched | ONE loser -> variant winner | ONE winner -> variant loser | Net WR change (pts) |', '|---|---|---|---|---|');
const one = new Map(R.ONE.map((r) => [r.sym + '|' + r.open, r]));
for (const id of ids.filter((x) => 'ABE'.includes(x[0]))) {
  let m = 0, lw = 0, wl = 0; for (const r of R[id]) { const b = one.get(r.sym + '|' + r.open); if (!b) continue; m++; if (b.pnl <= 0 && r.pnl > 0) lw++; if (b.pnl > 0 && r.pnl <= 0) wl++; }
  o(`| ${id} | ${m} | ${lw} | ${wl} | ${f(100 * (lw - wl) / m)} |`);
}
o('', 'For A and B a loser can never become a winner: the add is bought above the starter and the scale-out sells below the entry, so both only move pnl down on trades that end below their fills. WR >= ONE\'s therefore needs zero flips, which no realistic setting gives. E keeps every sign, but halves the pnl of the trades it touches, and the median win is taken on the full intended position, so it falls mechanically.', '');
// which window failed the total-loss rule
const lossFails = []; for (const p of WF.picks) for (const s of p.scores) if (s.why.includes('loss')) lossFails.push(`${p.Y} ${s.id} (${f(s.loss, 0)} vs ONE ${f(p.one.loss, 0)})`);
o(`Selection windows where a slot failed the total-loss rule: ${lossFails.join('; ') || 'none'}.`, '');
// 2. metrics + t
o('## 2. Per-variant whole-record table with t-stats (2008-2026, hindsight)', '', 'tR = mean R / sd R x sqrt(n). Paired t = mean (variant - ONE) pnl on the same signal / its sd x sqrt(n) (A, B, E only). Welch t on R vs ONE for C, D.', '',
  '| Model | n | WR | med win | |med loss| | payoff | 0-2% | avg loser | loss/t | net | streak E | sized CAGR / DD | tR | t vs ONE |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const id of ids) {
  const m = myMetrics(R[id], '2008-01-01'); M[id] = m;
  let tv = '—';
  if (id !== 'ONE' && 'ABE'.includes(id[0])) { const d = []; for (const r of R[id]) { const b = one.get(r.sym + '|' + r.open); if (b) d.push(r.pnl - b.pnl); } const mu = d.reduce((a, b) => a + b, 0) / d.length, sd = Math.sqrt(d.reduce((a, b) => a + (b - mu) ** 2, 0) / (d.length - 1)); tv = `paired ${(mu / sd * Math.sqrt(d.length)).toFixed(1)}`; }
  else if (id !== 'ONE') { const a = M.ONE, se = Math.sqrt(m.sdR ** 2 / m.n + a.sdR ** 2 / a.n); tv = `Welch ${((m.meanR - a.meanR) / se).toFixed(1)}`; }
  o(`| ${id} | ${m.n} | ${m.wr.toFixed(1)} | ${f(m.medWin)} | ${Math.abs(m.medLoss).toFixed(2)} | ${m.payoff.toFixed(2)} | ${m.share02.toFixed(1)} | ${f(m.avgLoss)} | ${f(m.lossPT, 2)} | ${f(m.net, 0)} | ${m.streakE} | ${m.sz.cagr.toFixed(2)} / ${m.sz.dd.toFixed(2)} | ${m.tR.toFixed(1)} | ${tv} |`);
}
o('');
// 3. exposure illusion: ONE at a lower risk per trade matched to each variant's sized DD
o('## 3. Exposure check: ONE at a lower risk per trade, matched to each variant\'s sized DD (shuffle mean, 20 tie orders)', '', 'If ONE simply risking less reaches the same DD with a higher CAGR, the variant\'s shallower DD is less exposure, not a better book.', '',
  '| Model | Variant CAGR / DD | ONE risk for the same DD | ONE CAGR / DD at that risk | Variant - ONE CAGR at equal DD |', '|---|---|---|---|---|');
const oneAt = new Map(); const sOne = (risk) => { const k = risk.toFixed(5); if (!oneAt.has(k)) oneAt.set(k, sized(R.ONE, '2008-01-01', 20, { risk })); return oneAt.get(k); };
for (const id of ids.filter((x) => x !== 'ONE')) {
  const v = M[id].sz; let lo = 0.002, hi = 0.012;
  for (let it = 0; it < 18; it++) { const mid = (lo + hi) / 2; if (sOne(mid).dd < v.dd) hi = mid; else lo = mid; }
  const r = (lo + hi) / 2, s = sOne(r);
  o(`| ${id} | ${v.cagr.toFixed(2)} / ${v.dd.toFixed(2)} | ${(100 * r).toFixed(3)}% | ${s.cagr.toFixed(2)} / ${s.dd.toFixed(2)} | ${f(v.cagr - s.cagr)} |`);
}
o('');
// 3b. the same equal-DD check inside each period (does the lead hold before and after 2020?)
o('### 3b. Equal-DD check per period (trades opened < 2020 from 2008-01-01; >= 2020 from 2020-01-01)', '', '| Model | <2020: variant CAGR / DD | ONE at equal DD | delta | 2020+: variant CAGR / DD | ONE at equal DD | delta |', '|---|---|---|---|---|---|---|');
const eqDD = (vr, br, from) => { const v = sized(vr, from); let lo = 0.002, hi = 0.012; const memo = new Map(); const s = (r) => { const k = r.toFixed(5); if (!memo.has(k)) memo.set(k, sized(br, from, 20, { risk: r })); return memo.get(k); };
  for (let it = 0; it < 16; it++) { const mid = (lo + hi) / 2; if (s(mid).dd < v.dd) hi = mid; else lo = mid; } const b = s((lo + hi) / 2); return [v, b]; };
for (const id of ['A01', 'A05', 'B03', 'D01', 'D04', 'D05', 'D06', 'E01']) {
  const cells = [];
  for (const [fl, from] of [[(r) => r.open < '2020-01-01', '2008-01-01'], [(r) => r.open >= '2020-01-01', '2020-01-01']]) { const [v, b] = eqDD(R[id].filter(fl), R.ONE.filter(fl), from); cells.push(`${v.cagr.toFixed(2)} / ${v.dd.toFixed(2)} | ${b.cagr.toFixed(2)} / ${b.dd.toFixed(2)} | ${f(v.cagr - b.cagr)}`); }
  o(`| ${id} | ${cells.join(' | ')} |`);
}
o('', `Tie-order spread of ONE's sized CAGR (20 orders, 1% risk): ${M.ONE.sz.cmin.toFixed(2)} … ${M.ONE.sz.cmax.toFixed(2)}.`, '');
// 4. random-entry control on real data: does each mechanism do the same to random entries?
o('## 4. Mechanism on random entries (real data; ONE\'s record stock-years, 20 seeds 12001-12020; tool runAll12 on random candidates, which equals my book at ONE)', '', 'Delta = variant - ONE exits on the same random bars. "Signals" columns = the same deltas on ONE\'s real signals.', '',
  '| Model | Random: dWR | dNet/t | dLoss/t | dSized DD | Signals: dWR | dNet/t | dLoss/t | dSized DD |', '|---|---|---|---|---|---|---|---|---|');
const reps = ['A01', 'A03', 'B02', 'B03', 'C02', 'C05', 'D04', 'D05', 'E01', 'E04'];
const RC = []; for (let s = 1; s <= 20; s++) RC.push(randomCand11(L.stocks, R.ONE, 12000 + s));
const rr = (id, k) => rec08(T12.runAll12(L.stocks, T12.knobsOf(id), { candOf: (st) => RC[k].get(st) }));
const bas = (rows) => { const n = rows.length, w = rows.filter((r) => r.pnl > 0).length, net = rows.reduce((a, r) => a + r.pnl, 0), loss = rows.filter((r) => r.pnl <= 0).reduce((a, r) => a + r.pnl, 0); return { wr: 100 * w / n, netPT: net / n, lossPT: loss / n }; };
const base = []; for (let k = 0; k < 20; k++) { const rows = rr('ONE', k); base.push({ ...bas(rows), dd: sized(rows, '2008-01-01', 5).dd }); }
for (const id of reps) {
  const d = { wr: 0, netPT: 0, lossPT: 0, dd: 0 };
  for (let k = 0; k < 20; k++) { const rows = rr(id, k), b = bas(rows), dd = sized(rows, '2008-01-01', 5).dd; d.wr += (b.wr - base[k].wr) / 20; d.netPT += (b.netPT - base[k].netPT) / 20; d.lossPT += (b.lossPT - base[k].lossPT) / 20; d.dd += (dd - base[k].dd) / 20; }
  const a = M[id], b0 = M.ONE;
  o(`| ${id} | ${f(d.wr, 1)} | ${f(d.netPT)} | ${f(d.lossPT)} | ${f(d.dd, 1)} | ${f(a.wr - b0.wr, 1)} | ${f(a.netPT - b0.netPT)} | ${f(a.lossPT - b0.lossPT)} | ${f(a.sz.dd - b0.sz.dd, 1)} |`);
}
// 4b. equal-DD CAGR advantage on random entries (does the heat exit's sized gain need ONE's signals?)
o('', '### 4b. Equal-DD CAGR delta on random entries (first 8 seeds; the same bisection as §3b)', '', '| Model | Random seeds: delta per seed | mean | Signals delta |', '|---|---|---|---|');
for (const id of ['A05', 'D01', 'D04', 'D05', 'D06', 'E01']) {
  const ds = [];
  for (let k = 0; k < 8; k++) { const vr = rr(id, k), br = rr('ONE', k), [v, b] = eqDD(vr, br, '2008-01-01'); ds.push(v.cagr - b.cagr); }
  const [v0, b0] = eqDD(R[id], R.ONE, '2008-01-01');
  o(`| ${id} | ${ds.map((x) => f(x)).join(' ')} | ${f(ds.reduce((a, b) => a + b, 0) / ds.length)} | ${f(v0.cagr - b0.cagr)} |`);
}
o('', `Variant count: ${T12.activeIds().length} fixed variants + ONE = ${ids.length} concrete models simulated by the researcher (C2 slots: 0 built). Phase A dropped none.`, '');
o(`run time ${((Date.now() - t0) / 1000).toFixed(0)} s`);
fs.writeFileSync(new URL('./s3.txt', import.meta.url), out.join('\n') + '\n');
