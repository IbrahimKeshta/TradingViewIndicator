// R17 skeptic audit (information; the skeptic's own code, research code untouched). Rules fixed here before running:
//  A. Independent re-implementation of the r17 hold simulator from raw arrays (own SMA20 / SMA50 from closes, own trigger list from
//     r9 signalAt, ONE busy logic, ONE pnl formula). Must equal runAll17 key for key (sym|open|close|pnl 9 dp) for ONE and all 20
//     variants on the real data (EGX100 + 96 OPEN extras, all years). Every same-entry trade is audited: the 1/3-partial bar equals
//     ONE's, a ONE 'Stop' / 'Target, then Stop' trade is unchanged, every used trigger is a real signal bar in [entry + 2, exit].
//  B. Next-open look-ahead inside the trigger: signalAt requires O[i+1] > 0 (one bar ahead). Count bars where that check alone decides
//     a trigger, and re-run the independent sim with the check removed from the TRIGGER (entries unchanged). Must give 0 differences.
//  C. Per-trade judgement (check 7): same-entry trades (variant vs ONE): changed exits, mean / median pnl change, share improved,
//     WR and median win among the same entries, exit-reason transitions (winner -> 'Target, then Stop' = partial then full stop).
//     Same figures for the matched random-hold control (20 seeds, ctlOf17) -> does the trigger beat a random hold per trade?
//     t-stat of the per-trade pnl change (changed trades).
//  D. Capacity in the sized book: ONE and every variant at 8 / 10 / 20 / 40 slots (1% risk, 1x, mean of 20 tie orders, seeds 9001..9020),
//     trades taken. If the CAGR loss is capacity, it shrinks as slots grow.
//  E. Selection margins per window (from the skeptic's wf re-run json): slots failing exactly one rule, by rule.
//   node docs/backtests/r17/skeptic/audit.mjs --data <egx-div> --extra <egx-div-extra> --wf <wf json> [--out f.md]
import fs from 'node:fs';
import { parseArgs } from '../../../../tools/backtest/egx100-common.mjs';
import { rng, slipFor } from '../../../../tools/backtest/one-validate.mjs';
import { WF_FROM } from '../../../../tools/backtest/r6-f04.mjs';
import { signalAt } from '../../../../tools/backtest/r9-stocks.mjs';
import { eqSim12 } from '../../../../tools/backtest/r12-one-loss.mjs';
import { canon } from '../../../../tools/backtest/r15-in-trade-adds.mjs';
import { load17, runAll17, knobsOf, ALL_SLOTS, rec17, ctlOf17 } from '../../../../tools/backtest/r17-trigger-hold.mjs';

const args = parseArgs(), L = load17(args), Lo = [], o = (...s) => Lo.push(...(s.length ? s : ['']));
const t0 = Date.now(), f2 = (x) => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(2), f0 = (x) => (x >= 0 ? '+' : '−') + Math.round(Math.abs(x)).toLocaleString('en-US');
const key = (r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(9)}`;
const median = (a) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const sd = (a) => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, a.length - 1)); };
const COMM = 0.30, CACHE = new WeakMap();

// ---- A. independent simulator --------------------------------------------------------------------------------------------------
function prep(st) {
  if (CACHE.has(st)) return CACHE.get(st);
  const p = st.p, C = p.C, n = C.length, sma = (len) => { const a = new Float64Array(n).fill(NaN); for (let i = len - 1; i < n; i++) { let s = 0; for (let k = i - len + 1; k <= i; k++) s += C[k]; a[i] = s / len; } return a; };
  const ones = new Float64Array(n + 2).fill(1), pNo = { ...p, O: ones };
  const sig = new Array(n).fill(null), sigNo = new Array(n).fill(null);
  for (let i = 260; i < n - 2; i++) { sig[i] = signalAt(p, st.ict, i); sigNo[i] = signalAt(pNo, st.ict, i); }
  // own SMA from closes differs from the engine's rolling-sum SMA only on exact float ties (flat prices; diag-a.mjs), so the comparison
  // uses the engine's numeric p.sma20 / p.sma50 with the skeptic's own 'close < SMA' test (--own-sma keeps the skeptic's mean).
  const x = args['own-sma'] ? { s20: sma(20), s50: sma(50), sig, sigNo } : { s20: p.sma20, s50: p.sma50, sig, sigNo };
  CACHE.set(st, x); return x;
}
function mySim(st, kn, { noNext = false } = {}) {
  const p = st.p, O = p.O, H = p.H, C = p.C, n = C.length, out = [], tick = st.mintick ?? 0.01, buf = (x) => x + Math.max(tick, 0.001 * x);
  const slip = slipFor(st.sym) / 100, P = prep(st), trigSig = noNext ? P.sigNo : P.sig;
  const trustOk = (j) => { const s = trigSig[j]; if (!s) return false; return kn.T === 'T0' || (kn.T === 'TB' && s === 'BO') || (kn.T === 'TA' && st.astra.ls[j] >= 70); };
  let busy = -1;
  for (let i = 260; i < n - 2; i++) {
    if (i <= busy || !P.sig[i]) continue;
    const ef = O[i + 1], a = p.atr[i], stop = ef - 3 * a, lvl = ef + 3 * a, hit = buf(lvl);
    let val = 0, held = 1, act = -1, cap = i + 120, last = -Infinity, J = -1, why = '';
    const trig = [];
    for (let q = i + 1; q < n; q++) {
      if (kn && q >= i + 2 && trustOk(q)) { last = q; trig.push(q); if (kn.scope === 'RC') cap = Math.max(cap, q + kn.k + 20); }
      const hold = !!kn && q - last <= kn.k;
      if (act < 0) {
        if (C[q] <= stop) { J = q; why = 'Stop'; break; }
        if (H[q] >= hit) { act = q; val += held * (1 / 3) * lvl; held = held * (1 - 1 / 3); if (q === cap) { J = q; why = 'Target, then Time'; break; } }
        else if (q === cap) { J = q; why = 'Time'; break; }
      } else {
        if (C[q] <= stop) { J = q; why = 'Target, then Stop'; break; }
        if (q > i + 3) {
          if (!hold && C[q] < P.s20[q]) { J = q; why = 'Target, then Trail'; break; }
          if (hold && kn.scope === 'H50' && C[q] < P.s50[q]) { J = q; why = 'Target, then Trail50'; break; }
        }
        if (q === cap) { J = q; why = 'Target, then Time'; break; }
      }
    }
    if (J < 0) continue;
    val += held * C[J];
    busy = J;
    const pnl = 100 * ((val * (1 - slip)) / (ef * (1 + slip)) - 1) - COMM;
    out.push({ sym: st.sym, open: p.bars[i].date, close: p.bars[J].date, t: p.bars[i].time, pnl, openIdx: i, closeIdx: J, entryIdx: i + 1, sigIdx: i, act, reason: why, trig, e: ef, a, stopPct: 300 * a / ef, R: pnl / (300 * a / ef), dep: 1 });
  }
  return out;
}
const myAll = (kn, opt) => { const out = []; for (const st of L.stocks) for (const r of mySim(st, kn, opt)) if (st.valid(r)) out.push(r); return out; };
const cmp = (A0, B0) => { const A = new Set(A0.map(key)), B = new Set(B0.map(key)); return [[...A].filter((k) => !B.has(k)).length, [...B].filter((k) => !A.has(k)).length]; };

o('# R17 skeptic audit (information)', '', '## A. Independent simulator vs runAll17 (all years, EGX100 + 96 OPEN extras, real fills)', '',
  '| Model | runAll17 rows | skeptic rows | only in runAll17 | only in skeptic | same-entry trades audited | partial bar ≠ ONE (not an RC-extended ONE \'Time\' trade) | stopped ONE trade changed | bad trigger |', '|---|---|---|---|---|---|---|---|---|');
const R = {}, mine = {}, resA = {};
const oneMine = myAll(null), oneR = runAll17(L.stocks, null), oneBy = new Map(oneMine.map((r) => [`${r.sym}|${r.open}`, r]));
for (const id of ['ONE', ...ALL_SLOTS]) {
  const kn = id === 'ONE' ? null : knobsOf(id), Rr = id === 'ONE' ? oneR : runAll17(L.stocks, kn), M = id === 'ONE' ? oneMine : myAll(kn), [oa, ob] = cmp(Rr, M);
  R[id] = Rr; mine[id] = M;
  let aud = 0, badAct = 0, badActX = 0, badStop = 0, badTrig = 0;
  if (kn) for (const r of M) {
    const b = oneBy.get(`${r.sym}|${r.open}`); if (!b) continue; aud++;
    if (b.act !== r.act) { badAct++; if (!(kn.scope === 'RC' && b.reason === 'Time' && b.act < 0)) badActX++; }
    if (/Stop$/.test(b.reason) && key(b) !== key(r)) badStop++;
    const P = prep(L.bySym.get(r.sym)); for (const j of r.trig) if (!(j >= r.openIdx + 2 && j <= r.closeIdx && P.sig[j])) badTrig++;
  }
  resA[id] = { n: Rr.length, my: M.length, oa, ob, aud, badAct, badActX, badStop, badTrig };
  o(`| ${id} | ${Rr.length} | ${M.length} | ${oa} | ${ob} | ${kn ? aud : '—'} | ${kn ? `${badAct} (${badActX})` : '—'} | ${kn ? badStop : '—'} | ${kn ? badTrig : '—'} |`);
}
o('');

// ---- B. next-open check inside the trigger -------------------------------------------------------------------------------------------
let nxt = 0; for (const st of L.stocks) { const P = prep(st); for (let i = 0; i < P.sig.length; i++) if (P.sigNo[i] && !P.sig[i]) nxt++; }
const resB = {};
for (const id of ['R-T0-k20', 'RC-T0-k20', 'H50-k20', 'R-TA-k10']) { const [a, b] = cmp(mine[id], myAll(knobsOf(id), { noNext: true })); resB[id] = a + b; }
o('## B. One-bar look-ahead inside the trigger (signalAt requires the NEXT open > 0)', '',
  `- Bars (260 … n−3, all stocks) where a signal exists only because O[i+1] > 0 decides it: ${nxt}.`,
  `- Independent sim with that check removed from the trigger (entries unchanged), rows differing vs the normal sim: ${Object.entries(resB).map(([k, v]) => `${k} ${v}`).join(', ')}.`, '');

// ---- C. per-trade judgement ------------------------------------------------------------------------------------------------------
const recOne = rec17(oneR), recOneBy = new Map(recOne.map((r) => [`${r.sym}|${r.open}`, r]));
function perTrade(rows) {
  const same = [], d = [];
  const tr = { winToLoss: 0, lossToWin: 0, toTS: 0 };
  for (const r of rec17(rows)) {
    const b = recOneBy.get(`${r.sym}|${r.open}`); if (!b) continue; same.push([b, r]);
    if (b.closeIdx !== r.closeIdx) { d.push(r.pnl - b.pnl); if (b.pnl > 0 && r.pnl <= 0) tr.winToLoss++; if (b.pnl <= 0 && r.pnl > 0) tr.lossToWin++; if (r.reason === 'Target, then Stop' && b.reason !== r.reason) tr.toTS++; }
  }
  const wr = (k) => 100 * same.filter((x) => x[k].pnl > 0).length / same.length, mw = (k) => median(same.map((x) => x[k].pnl).filter((x) => x > 0));
  return { same: same.length, ch: d.length, mean: mean(d), med: median(d), up: d.length ? 100 * d.filter((x) => x > 0).length / d.length : NaN, sum: d.reduce((s, x) => s + x, 0),
    t: d.length > 1 ? mean(d) / sd(d) * Math.sqrt(d.length) : NaN, wrO: wr(0), wrV: wr(1), mwO: mw(0), mwV: mw(1), ...tr };
}
o('## C. Per-trade judgement: same entries as ONE (record 2008–2026), variant exit vs ONE exit; matched random-hold control (20 seeds)', '',
  'Δ = variant pnl − ONE pnl on the same (stock, signal date), changed exits only. t = mean Δ ÷ sd Δ × √n. Win→loss = ONE winner the hold turned into a loser (mostly the 1/3 partial then the full 3-ATR stop). Control: the same table on the matched random-hold rows (mean over 20 seeds), and how many seeds have a summed Δ at least the trigger\'s.', '',
  '| Variant | Same entries | Changed | Mean Δ / median Δ | Improved | Sum Δ | t | WR same entries ONE → var | Med win same entries ONE → var | Win→loss / loss→win | Control: changed / mean Δ / sum Δ (mean) | Control: WR (mean) | Seeds with sum Δ ≥ trigger |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|');
const resC = {};
for (const id of ALL_SLOTS) {
  const kn = knobsOf(id), M = new Map(); runAll17(L.stocks, kn, { match: M });
  const v = perTrade(R[id]), cs = [];
  for (let s = 1; s <= 20; s++) cs.push(perTrade(runAll17(L.stocks, kn, { ctlOf: ctlOf17(M, s) })));
  const ge = cs.filter((c) => c.sum >= v.sum).length;
  resC[id] = { v, ctl: { ch: mean(cs.map((c) => c.ch)), mean: mean(cs.map((c) => c.mean)), sum: mean(cs.map((c) => c.sum)), wrV: mean(cs.map((c) => c.wrV)), ge } };
  o(`| ${id} | ${v.same} | ${v.ch} | ${f2(v.mean)} / ${f2(v.med)} | ${v.up.toFixed(1)}% | ${f0(v.sum)} | ${v.t.toFixed(2)} | ${v.wrO.toFixed(2)} → ${v.wrV.toFixed(2)} | ${f2(v.mwO)} → ${f2(v.mwV)} | ${v.winToLoss} / ${v.lossToWin} | ${resC[id].ctl.ch.toFixed(0)} / ${f2(resC[id].ctl.mean)} / ${f0(resC[id].ctl.sum)} | ${resC[id].ctl.wrV.toFixed(2)} | ${ge}/20 |`);
}
o('');

// ---- D. capacity ---------------------------------------------------------------------------------------------------------------------
const sz = (rows, maxPos) => { const c = [], d = [], t = []; for (let s = 1; s <= 20; s++) { const m = eqSim12(rows, { risk: 0.01, maxPos, noLev: true, from: WF_FROM, rand: rng(9000 + s) }); c.push(m.cagr); d.push(m.dd); t.push(m.taken); } return [mean(c), mean(d), mean(t)]; };
o('## D. Capacity: sized book at 8 / 10 / 20 / 40 slots (1% risk, 1×, mean of 20 tie orders, seeds 9001–9020), record 2008–2026', '', '| Model | Slot-days | 8 slots CAGR / DD / taken | 10 slots | 20 slots | 40 slots | CAGR − ONE at 8 / 10 / 20 / 40 |', '|---|---|---|---|---|---|---|');
const resD = {}, SL = [8, 10, 20, 40];
for (const id of ['ONE', ...ALL_SLOTS]) {
  const rows = canon(rec17(R[id]), L.stockIdx), v = SL.map((m) => sz(rows, m)), bars = rows.reduce((s, r) => s + r.closeIdx - r.openIdx, 0);
  resD[id] = { v, bars };
  const dl = id === 'ONE' ? '—' : v.map((x, k) => f2(x[0] - resD.ONE.v[k][0])).join(' / ');
  o(`| ${id} | ${bars.toLocaleString('en-US')} | ${v.map((x) => `${x[0].toFixed(2)}% / ${x[1].toFixed(1)}% / ${x[2].toFixed(0)}`).join(' | ')} | ${dl} |`);
}
o('', `- Variants with sized CAGR above ONE: 8 slots ${ALL_SLOTS.filter((id) => resD[id].v[0][0] > resD.ONE.v[0][0]).length}/20, 10 slots ${ALL_SLOTS.filter((id) => resD[id].v[1][0] > resD.ONE.v[1][0]).length}/20, 20 slots ${ALL_SLOTS.filter((id) => resD[id].v[2][0] > resD.ONE.v[2][0]).length}/20, 40 slots ${ALL_SLOTS.filter((id) => resD[id].v[3][0] > resD.ONE.v[3][0]).length}/20.`, '');

// ---- E. selection margins ------------------------------------------------------------------------------------------------------------
const WF = JSON.parse(fs.readFileSync(args.wf, 'utf8'));
const one1 = {}; let anyQ = 0;
for (const pk of WF.picks) for (const s of pk.scores) { if (s.q) anyQ++; if (s.why.length === 1) (one1[s.why[0]] ||= []).push(`${pk.Y} ${s.slot}`); }
const minWhy = WF.picks.map((pk) => `${pk.Y} ${Math.min(...pk.scores.map((s) => s.why.length))}`);
o('## E. Selection margins (skeptic wf re-run json)', '', `- Slot-windows qualifying: ${anyQ} of ${WF.picks.length * 20}.`,
  `- Slot-windows failing exactly one rule: ${Object.entries(one1).map(([w, a]) => `${w}: ${a.length} (${a.join(', ')})`).join('; ') || 'none'}.`,
  `- Fewest rules failed by any slot, per test year: ${minWhy.join('; ')}.`, '');

o(`<!-- run time ${((Date.now() - t0) / 1000).toFixed(0)} s -->`);
const text = Lo.join('\n');
if (args.out) fs.writeFileSync(args.out, text + '\n');
fs.writeFileSync((args.out || 'audit.md').replace(/\.md$/, '.json'), JSON.stringify({ resA, nxt, resB, resC, resD, one1, anyQ }, null, 1));
process.stdout.write(text + '\n');
