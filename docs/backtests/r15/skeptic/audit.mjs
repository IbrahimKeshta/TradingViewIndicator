// R15 skeptic audit (information; the skeptic's own code, research code untouched). Rules fixed here before running:
//  A. Independent re-implementation of the r15 simulator (base = ONE busy logic; adds on signalAt bars with i+X <= q < j, < N adds
//     open, trust T re-derived from raw bars <= q). Must equal runAll15 key for key on 6 slots. Every add row is audited: real trigger,
//     inside the open base, entry = O[q+1], own ATR, trust true on bars <= q (T1 re-derived by scanning highs, not exit12's act).
//  B. Astra look-ahead: astraSeries on bars truncated at a cut equals the full series up to the cut (12 stocks x 2 cuts).
//  C. Overlay mode (protocol conflict): adds never block a new base, so base legs == ONE exactly. Whole-record sized CAGR / DD and
//     per-trade loss lines for all 30 slots vs ONE (hindsight). Shows whether the FAIL depends on the researcher's blocking reading.
//  D. Capacity: ONE vs 4 slots in the sized sim at 10 slots (gate) and 20 slots (information), mean of 20 tie orders.
//  E. No-neighbour-rule what-if: per year pick the best slot that misses ONLY the neighbour rule; chain; compare with ONE.
//  F. Double costs and per-period sized figures for the hindsight-best slot X10-T4-N1 (information).
//  G. Per-stock concentration of the sized-DD gap (hindsight-best slot): summed-net diff by stock and without the best stock.
//   node docs/backtests/r15/skeptic/audit.mjs --data <egx-div> --extra <egx-div-extra> --wf <wf json> [--out f.md]
import fs from 'node:fs';
import { parseArgs } from '../../../../tools/backtest/egx100-common.mjs';
import { rng, slipFor } from '../../../../tools/backtest/one-validate.mjs';
import { WF_FROM } from '../../../../tools/backtest/r6-f04.mjs';
import { signalAt, basic } from '../../../../tools/backtest/r9-stocks.mjs';
import { exit12, ONE_K, shuf12 } from '../../../../tools/backtest/r12-one-loss.mjs';
import { metrics14 } from '../../../../tools/backtest/r14-regime-gate.mjs';
import { CUT } from '../../../../tools/backtest/research-split.mjs';
import { astraSeries } from '../../../../tools/backtest/research/astra/astra-check.mjs';
import { load15, runAll15, knobsOf, rec15, eqSim15, addLegs, baseLegs, chain15, canon, ALL_SLOTS } from '../../../../tools/backtest/r15-in-trade-adds.mjs';

const args = parseArgs(), L = load15(args), Lo = [], o = (...s) => Lo.push(...(s.length ? s : ['']));
const t0 = Date.now(), f2 = (x) => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(2), f0 = (x) => (x >= 0 ? '+' : '−') + Math.round(Math.abs(x)).toLocaleString('en-US');
const key = (r) => `${r.sym}|${r.leg}|${r.open}|${r.close}|${r.pnl.toFixed(9)}`;
const COMM = 0.30, SIG = new WeakMap();

// ---- A. independent simulator -------------------------------------------------------------------------------------------------
function mySim(st, kn, { overlay = false, cost = null } = {}) {
  const p = st.p, O = p.O, H = p.H, C = p.C, n = C.length, out = [], tick = st.mintick ?? 0.01, buf = (x) => x + Math.max(tick, 0.001 * x);
  const comm = cost?.comm ?? COMM, slip = (slipFor(st.sym) / 100) * (cost?.slipMul ?? 1);
  if (!SIG.has(st)) { const s = new Array(n).fill(null); for (let i = 260; i < n - 2; i++) s[i] = signalAt(p, st.ict, i); SIG.set(st, s); }
  const sig = SIG.get(st);
  const row = (i, x, ef, a, leg, grp, extra) => { const v = x.legs[0].val, pnl = 100 * ((v * (1 - slip)) / (ef * (1 + slip)) - 1) - comm;
    return { sym: st.sym, open: p.bars[i].date, close: p.bars[x.j].date, t: p.bars[i].time, pnl, stopPct: 300 * a / ef, R: pnl / (300 * a / ef), openIdx: i, closeIdx: x.j, leg, grp, dep: 1, ...extra }; };
  let busy = -1, audit = { adds: 0, bad: 0, why: [] };
  for (let i = 260; i < n - 2; i++) {
    if (i <= busy || !sig[i]) continue;
    const a = p.atr[i], ef = O[i + 1], x = exit12(p, st.d, i, i + 1, ef, true, ef, a, ONE_K, 1, buf);
    if (!x) continue;
    busy = x.j; const grp = `${st.sym}|${i}`;
    out.push(row(i, x, ef, a, 'base', grp, { baseOpen: p.bars[i].date }));
    if (!kn) continue;
    const ends = [], hit = buf(ef + 3 * a);
    for (let q = i + kn.X; q < x.j && q < n - 2; q++) {
      if (ends.filter((e) => e >= q).length >= kn.N || !sig[q]) continue;
      let armed = false; for (let b = i + 1; b <= q; b++) if (H[b] >= hit) { armed = true; break; }
      const ok = kn.T === 'T0' ? true : kn.T === 'T1' ? armed : kn.T === 'T2' ? C[q] >= ef + a : kn.T === 'T3' ? st.astra.ls[q] >= 70 : C[q] - 3 * p.atr[q] >= ef;
      if (!ok) continue;
      const aq = p.atr[q], ea = O[q + 1], xa = exit12(p, st.d, q, q + 1, ea, true, ea, aq, ONE_K, 1, buf);
      if (!xa) { ends.push(Infinity); if (!overlay) busy = n; continue; }
      out.push(row(q, xa, ea, aq, 'add', grp, { baseOpen: p.bars[i].date, k: q - i }));
      ends.push(xa.j); if (!overlay && xa.j > busy) busy = xa.j;
      audit.adds++;
      if (!(q > i && q < x.j && q - i >= kn.X && xa.j >= q + 1 && ea === O[q + 1])) { audit.bad++; audit.why.push(`${st.sym}@${q}`); }
    }
  }
  return { rows: out, audit };
}
function myAll(kn, opt) {
  const out = [], au = { adds: 0, bad: 0 };
  for (const st of L.stocks) { let ok = null; const r = mySim(st, kn, opt); au.adds += r.audit.adds; au.bad += r.audit.bad;
    for (const x of r.rows) { if (x.leg === 'base') { ok = st.valid(x) ? x.grp : null; if (ok) out.push(x); } else if (x.grp === ok && st.valid(x)) out.push(x); } }
  return { rows: out, au };
}
o('# R15 skeptic audit (information)', '', '## A. Independent simulator vs runAll15 (all years, EGX100 + 96 OPEN extras)', '', '| Slot | runAll15 rows (adds) | skeptic rows (adds) | only in runAll15 | only in skeptic | add rows audited / bad |', '|---|---|---|---|---|---|');
const AS = ['ONE', 'X5-T0-N1', 'X10-T4-N1', 'X20-T1-N1', 'X5-T2-N2', 'X10-T3-N1', 'X5-T0-N2'];
const resA = {};
for (const id of AS) {
  const kn = id === 'ONE' ? null : knobsOf(id), R = runAll15(L.stocks, kn), M = myAll(kn);
  const A = new Set(R.map(key)), B = new Set(M.rows.map(key)), oa = [...A].filter((k) => !B.has(k)).length, ob = [...B].filter((k) => !A.has(k)).length;
  resA[id] = { oa, ob };
  o(`| ${id} | ${R.length} (${addLegs(R).length}) | ${M.rows.length} (${M.rows.filter((r) => r.leg === 'add').length}) | ${oa} | ${ob} | ${M.au.adds} / ${M.au.bad} |`);
}
o('');

// ---- B. Astra causality ------------------------------------------------------------------------------------------------------------
o('## B. Astra long score causality (series on bars truncated at a cut vs the full series, bars <= cut)', '');
let bChk = 0, bDiff = 0; const bs = L.stocks.filter((s) => s.bars.length > 2500).slice(0, 12);
for (const st of bs) for (const frac of [0.5, 0.8]) {
  const c = Math.floor(st.bars.length * frac), tr = astraSeries(st.bars.slice(0, c + 1));
  for (let q = 0; q <= c; q++) { const u = tr.ls[q], v = st.astra.ls[q]; if (u == null && v == null) continue; bChk++; if (!(Math.abs((u ?? NaN) - (v ?? NaN)) < 1e-9) && !(Number.isNaN(u) && Number.isNaN(v))) bDiff++; }
}
o(`- ${bs.length} stocks × 2 cuts (50%, 80% of history): ${bChk.toLocaleString('en-US')} bar values compared, ${bDiff} differ.`, '');

// ---- C. overlay mode ------------------------------------------------------------------------------------------------------------------
const one = rec15(runAll15(L.stocks, null)), mOne = metrics14(one, WF_FROM);
const avgL = (m) => m.avgLoss;
o('## C. Overlay reading of the protocol (adds never block a new base: base legs = ONE exactly), whole record 2008–2026, HINDSIGHT', '',
  '| Slot | Legs (adds) | WR | Med win | Loss/trade | Avg loser | Net | Net/trade | StkE / StkX (shuffled) | Sized CAGR | Sized DD | CAGR vs ONE | Blocking-mode CAGR (researcher) |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|',
  `| **ONE** | ${one.length} | ${mOne.wr.toFixed(2)}% | ${f2(mOne.medWin)}% | ${f2(mOne.lossPT)}% | ${f2(avgL(mOne))}% | ${f0(mOne.net)}% | ${f2(mOne.netPT)}% | ${mOne.ss.e.toFixed(1)} / ${mOne.ss.x.toFixed(1)} | ${mOne.shf.cagr.toFixed(2)}% | ${mOne.shf.dd.toFixed(2)}% | — | — |`);
const resC = {}; let cBeat = 0, cBase = 0;
for (const id of ALL_SLOTS) {
  const M = myAll(knobsOf(id), { overlay: true }), r = rec15(M.rows), m = metrics14(r, WF_FROM), bl = baseLegs(r);
  const baseEq = bl.length === one.length && bl.every((x, k) => key(x) === key(one[k]));
  if (baseEq) cBase++;
  const blk = metrics14(rec15(runAll15(L.stocks, knobsOf(id))), WF_FROM).shf.cagr;
  if (m.shf.cagr > mOne.shf.cagr) cBeat++;
  resC[id] = { cagr: m.shf.cagr, dd: m.shf.dd, lossPT: m.lossPT, avgLoss: m.avgLoss, wr: m.wr, medWin: m.medWin, net: m.net, ssE: m.ss.e, ssX: m.ss.x, blk, baseEq };
  o(`| ${id} | ${r.length} (${addLegs(r).length}) | ${m.wr.toFixed(2)}% | ${f2(m.medWin)}% | ${f2(m.lossPT)}% | ${f2(m.avgLoss)}% | ${f0(m.net)}% | ${f2(m.netPT)}% | ${m.ss.e.toFixed(1)} / ${m.ss.x.toFixed(1)} | ${m.shf.cagr.toFixed(2)}% | ${m.shf.dd.toFixed(2)}% | ${f2(m.shf.cagr - mOne.shf.cagr)} | ${blk.toFixed(2)}% |`);
}
o('', `- Base legs equal ONE row for row in ${cBase}/30 overlay slots. Overlay slots with sized CAGR above ONE: ${cBeat}/30.`, '');

// ---- D. capacity ------------------------------------------------------------------------------------------------------------------------
o('## D. Capacity: sized sim at 10 slots (gate) and 20 slots (information), 1% risk per leg, 1×, mean of 20 tie orders (seeds 9001–9020)', '', '| Model | 10 slots CAGR / DD / taken | 20 slots CAGR / DD / taken |', '|---|---|---|');
const sz = (rows, maxPos) => { let c = 0, d = 0, t = 0; for (let s = 1; s <= 20; s++) { const m = eqSim15(rows, { from: WF_FROM, maxPos, rand: rng(9000 + s) }); c += m.cagr; d += m.dd; t += m.taken; } return [c / 20, d / 20, t / 20]; };
const resD = {};
for (const id of ['ONE', 'X10-T4-N1', 'X20-T1-N1', 'X5-T0-N1', 'X5-T0-N2']) {
  const r = id === 'ONE' ? one : rec15(runAll15(L.stocks, knobsOf(id))), a = sz(r, 10), b = sz(r, 20);
  resD[id] = { s10: a, s20: b };
  o(`| ${id} | ${a[0].toFixed(2)}% / ${a[1].toFixed(2)}% / ${a[2].toFixed(0)} | ${b[0].toFixed(2)}% / ${b[1].toFixed(2)}% / ${b[2].toFixed(0)} |`);
}
o('', `- Check: ONE at 10 slots via eqSim15 ${resD.ONE.s10[0].toFixed(4)}% vs shuf12 ${mOne.shf.cagr.toFixed(4)}%.`, '');

// ---- E. no-neighbour what-if ------------------------------------------------------------------------------------------------------------
const WF = JSON.parse(fs.readFileSync(args.wf, 'utf8'));
const picksE = WF.picks.map((p) => { if (p.Y === 2008) return { Y: p.Y, pick: 'ONE' }; const c = p.scores.filter((s) => s.why.length === 1 && s.why[0] === 'nb'); const b = c.reduce((x, s) => (!x || s.cagr > x.cagr ? s : x), null); return { Y: p.Y, pick: b ? b.slot : 'ONE' }; });
const cacheE = new Map(), rowsOfE = (id) => { if (!cacheE.has(id)) cacheE.set(id, runAll15(L.stocks, knobsOf(id))); return cacheE.get(id); };
const recE = canon(chain15(picksE, rowsOfE), L.stockIdx), mE = metrics14(recE, WF_FROM), aE = basic(addLegs(recE));
o('## E. What if the neighbour rule did not exist (every other selection rule kept; picks from the researcher\'s per-window scores)', '',
  `- Picks: ${picksE.filter((p) => p.pick !== 'ONE').map((p) => `${p.Y} ${p.pick}`).join(', ') || 'none'} (other years ONE).`,
  `- Record: ${recE.length} legs (${aE.n} adds), WR ${mE.wr.toFixed(2)}% vs ${mOne.wr.toFixed(2)}%, net ${f0(mE.net)}% vs ${f0(mOne.net)}%, net w/o top 5% ${f0(mE.top5)}% vs ${f0(mOne.top5)}%, loss/trade ${f2(mE.lossPT)} vs ${f2(mOne.lossPT)}, avg loser ${f2(mE.avgLoss)} vs ${f2(mOne.avgLoss)}, median win ${f2(mE.medWin)} vs ${f2(mOne.medWin)}, shuffled streak E/X ${mE.ss.e.toFixed(1)}/${mE.ss.x.toFixed(1)} vs ${mOne.ss.e.toFixed(1)}/${mOne.ss.x.toFixed(1)}, sized CAGR ${mE.shf.cagr.toFixed(2)}% vs ${mOne.shf.cagr.toFixed(2)}%, sized DD ${mE.shf.dd.toFixed(2)}% vs ${mOne.shf.dd.toFixed(2)}%; add legs WR ${aE.n ? aE.wr.toFixed(2) + '%' : '—'}, loss/trade ${aE.n ? f2(aE.lossPT) : '—'}.`, '');

// ---- F. double costs / periods for X10-T4-N1 ---------------------------------------------------------------------------------------
const best = 'X10-T4-N1', rb = rec15(runAll15(L.stocks, knobsOf(best))), dc = { comm: 0.60, slipMul: 2 };
const oneD = rec15(runAll15(L.stocks, null, { cost: dc })), bD = rec15(runAll15(L.stocks, knobsOf(best), { cost: dc }));
const mOD = metrics14(oneD, WF_FROM), mBD = metrics14(bD, WF_FROM);
const per = (rows, pre) => { const r = rows.filter((x) => (pre ? x.open < CUT : x.open >= CUT)), m = metrics14(r, pre ? WF_FROM : CUT); return m; };
o(`## F. Hindsight-best slot ${best}: double costs and periods (information)`, '', '| Set | ONE CAGR / DD / L/t / avg L / WR | X10-T4-N1 CAGR / DD / L/t / avg L / WR |', '|---|---|---|');
const cell = (m) => `${m.shf.cagr.toFixed(2)}% / ${m.shf.dd.toFixed(2)}% / ${f2(m.lossPT)} / ${f2(m.avgLoss)} / ${m.wr.toFixed(2)}%`;
const mB = metrics14(rb, WF_FROM);
o(`| Normal costs 2008–2026 | ${cell(mOne)} | ${cell(mB)} |`, `| Double costs 2008–2026 | ${cell(mOD)} | ${cell(mBD)} |`, `| Opened < 2020 | ${cell(per(one, true))} | ${cell(per(rb, true))} |`, `| Opened ≥ 2020 | ${cell(per(one, false))} | ${cell(per(rb, false))} |`, '');

// ---- G. concentration -------------------------------------------------------------------------------------------------------------
const bySym = (rows) => { const m = new Map(); for (const r of rows) m.set(r.sym, (m.get(r.sym) || 0) + r.pnl); return m; };
const nv = bySym(rb), nb = bySym(one), syms = [...new Set([...nv.keys(), ...nb.keys()])], dl = syms.map((s) => [s, (nv.get(s) || 0) - (nb.get(s) || 0)]).sort((a, b) => b[1] - a[1]);
const tot = dl.reduce((x, [, d]) => x + d, 0);
o(`## G. ${best} vs ONE by stock (summed net, hindsight)`, '', `- Difference ${f0(tot)}% over ${syms.length} stocks; top 5 ${dl.slice(0, 5).map(([s, d]) => `${s} ${f0(d)}`).join(', ')}; bottom 5 ${dl.slice(-5).map(([s, d]) => `${s} ${f0(d)}`).join(', ')}; without the best stock ${f0(tot - dl[0][1])}%; stocks better / worse ${dl.filter(([, d]) => d > 0).length} / ${dl.filter(([, d]) => d < 0).length}.`, '');

o(`<!-- run time ${((Date.now() - t0) / 1000).toFixed(0)} s -->`);
const text = Lo.join('\n');
if (args.out) fs.writeFileSync(args.out, text + '\n');
fs.writeFileSync((args.out || 'audit.md').replace(/\.md$/, '.json'), JSON.stringify({ resA, bDiff, bChk, resC, resD, picksE, mE: { cagr: mE.shf.cagr, dd: mE.shf.dd, net: mE.net, lossPT: mE.lossPT, avgLoss: mE.avgLoss } }, null, 1));
process.stdout.write(text + '\n');
