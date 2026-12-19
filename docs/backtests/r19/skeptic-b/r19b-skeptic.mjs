// R19 Phase B skeptic checks (egx-skeptic, t_f41b6054). Information only; research code untouched.
//   node docs/backtests/r19/skeptic-b/r19b-skeptic.mjs --data <egx-div> --extra <egx-div-extra> --cut 2026-12-16 [--part a|b|all]
// Fixed before running:
//  A1 forced-true: X-IDX built through the SAME code path (engine requireIndexTrend + indexRegime BO filter) on a fake, always-rising
//     EGX30/EGX70 must equal ONE trade for trade (0 differ) and bar for bar.
//  A2 independent index regime (own SMA, own date merge) vs indexRegime: 0 differ expected.
//  A3 perturbation: index closes dated > D scrambled; regime and X-IDX signal arrays at stock bars dated <= D must be unchanged.
//  A4 PB re-run evidence: variant PB open bars not in ONE's PB open set (a pure filter of ONE's PB would give 0).
//  A5 X-IDX paired t recomputed from rows (own code); control per-year counts vs X-IDX; 50 extra control seeds (21..70) information.
//  B1 plateau: U5 at CMF cut 0.15 / 0.17 / 0.23 / 0.25 (about +-20%, the cut was never varied); X-IDX at SMA 40 / 60 and slope 5 / 15
//     (the "no knobs" rule has two). Each: whole-record metrics, 20-seed matched control (beats net/t AND loss/t), paired t.
//  Useful = the headline must hold across the neighbourhood; a spike at the chosen value is fitted noise.
import fs from 'node:fs';
import { parseArgs } from '../../../../tools/backtest/egx100-common.mjs';
import { runEngine, TA } from '../../../../tools/backtest/ict-engine.mjs';
import { EGX_CFG } from '../../../../tools/backtest/scan-core.mjs';
import { indexRegime } from '../../../../tools/backtest/r19-entry-points.mjs';
import { rec18, lens, canon18 } from '../../../../tools/backtest/r18-full-capital.mjs';
import { YEARS } from '../../../../tools/backtest/r6-f04.mjs';
import { load19, rowsFactory, baseState, sigArray, variantSig, runSig, metricsB } from '../../../../tools/backtest/r19-phase-b.mjs';

const args = parseArgs(), part = args.part || 'all', L = load19(args), out = [], o = (...s) => { out.push(...s); console.log(...s); };
const F = rowsFactory(L), keyOf = (r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(9)}`;
const opensOf = (res) => { const l = res.opens.filter((x) => x.side === 'long'); return { PB: new Set(l.filter((x) => x.model === 'PB').map((x) => x.bar)), TR: new Set(l.filter((x) => x.model === 'TR').map((x) => x.bar)) }; };
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const yr = (r) => +r.open.slice(0, 4);
const perYear = (rows) => YEARS.map((Y) => { const a = rows.filter((r) => yr(r) === Y); const n = a.length, net = a.reduce((s, r) => s + r.pnl, 0), loss = a.reduce((s, r) => s + Math.min(0, r.pnl), 0); return { Y, n, netPT: n ? net / n : 0, lossPT: n ? loss / n : 0 }; });
function pairedT(v, b, k = 'netPT') { const A = perYear(v), B = perYear(b), d = A.map((x, i) => x[k] - B[i][k]), m = mean(d), sd = Math.sqrt(d.reduce((s, x) => s + (x - m) ** 2, 0) / (d.length - 1)); return { m, sd, t: (m / sd) * Math.sqrt(d.length), d }; }
const diffRows = (a, b) => { const A = new Set(a.map(keyOf)), B = new Set(b.map(keyOf)); return a.filter((r) => !B.has(keyOf(r))).length + b.filter((r) => !A.has(keyOf(r))).length; };
// regime with its own code: SMA(len) of index close, slope = SMA[j - s]; value at the last index bar dated <= stock bar
function myRegimeSeries(ib, len, s) {
  const c = ib.map((b) => b.close), m = c.map((_, j) => (j + 1 >= len ? c.slice(j + 1 - len, j + 1).reduce((x, y) => x + y, 0) / len : NaN));
  return { d: ib.map((b) => b.date), c, m, p: m.map((_, j) => (j >= s ? m[j - s] : NaN)) };
}
const EGX30L = fs.readFileSync(new URL('../../../../tools/backtest/ict-engine.mjs', import.meta.url), 'utf8');
function myRegime(st, ib, len = 50, s = 10) {
  const n = st.bars.length, out = new Int8Array(n).fill(2); if (!ib?.EGX30) return out;
  // own-index choice copied from the engine's Auto rule (EGX70 for EGX70-only members), via indexRegime on a probe: use the engine lists
  const own70 = OWN70.get(st.sym);
  const at = (S, date) => { let lo = 0, hi = S.d.length - 1, j = -1; while (lo <= hi) { const mid = (lo + hi) >> 1; if (S.d[mid] <= date) { j = mid; lo = mid + 1; } else hi = mid - 1; } return j; };
  const s30 = myRegimeSeries(ib.EGX30, len, s), s70 = own70 && ib.EGX70 ? myRegimeSeries(ib.EGX70, len, s) : null;
  for (let i = 0; i < n; i++) {
    const dt = st.bars[i].date; let S = s70 || s30, j = at(S, dt);
    const ok = (S, j) => j >= 0 && Number.isFinite(S.c[j]) && Number.isFinite(S.m[j]) && Number.isFinite(S.p[j]);
    if (s70 && !ok(S, j)) { S = s30; j = at(S, dt); }
    if (!ok(S, j)) continue;
    const c = S.c[j], m = S.m[j], p = S.p[j]; out[i] = c > m && m > p ? 1 : c < m && m < p ? -1 : 0;
  }
  return out;
}
const OWN70 = new Map();
{ // the engine's Auto mode: EGX70 for symbols on EGX70_LIST and not on EGX30_LIST (read the lists from the engine source text)
  const grab = (name) => { const m = EGX30L.match(new RegExp(`${name}\\s*=\\s*'([^']*)'`)); return m ? m[1] : null; };
  const l30 = grab('EGX30_LIST'), l70 = grab('EGX70_LIST');
  for (const st of L.stocks) OWN70.set(st.sym, l30 && l70 ? l70.includes(',' + st.sym + ',') && !l30.includes(',' + st.sym + ',') : null);
  o(`(EGX30/EGX70 lists read from engine source: ${l30 ? 'yes' : 'NO'})`);
}
// X-IDX signal arrays with given index bars / parameters (same path as variantSig 'X-IDX')
function xidxSig(st, ib, len = 50, s = 10, regimeFn = null) {
  const v = opensOf(runEngine(st.bars, { ...EGX_CFG(true), requireIndexTrend: true, idxRegimeLen: len, idxSlopeLen: s }, { symbol: st.sym, mintick: st.mintick, indexBars: ib }));
  const reg = regimeFn ? regimeFn(st, ib, len, s) : len === 50 && s === 10 ? indexRegime(st.bars, st.sym, ib) : myRegime(st, ib, len, s);
  return sigArray(st.p, v, (i) => reg[i] !== 2 && reg[i] !== -1);
}
const sigDiff = (A, B) => { let d = 0; A.forEach((a, k) => { for (let i = 0; i < a.length; i++) if ((a[i] ?? null) !== (B[k][i] ?? null)) d++; }); return d; };
const custom = (sigsOf) => rowsFactory(L, null, { sigsOf });
function judge(lab, Fx, id, one) {
  const rec = Fx.recOf(id), m = metricsB(rec), c = [];
  for (let s = 1; s <= 20; s++) { const r = rec18(Fx.ctlRows(id, s)), q = lens(r); c.push({ netPT: q.netPT, lossPT: q.n ? q.loss / q.n : 0 }); }
  const beat = c.filter((x) => m.netPT > x.netPT && m.lossPT > x.lossPT).length, t = pairedT(rec, one);
  return `| ${lab} | ${m.n} | ${m.wr.toFixed(2)}% | ${m.mW.toFixed(2)}% | ${(m.s02).toFixed(1)}% | ${m.netPT.toFixed(2)}% | ${m.lossPT.toFixed(2)}% | ${m.stk.toFixed(1)} | ${m.cagr.toFixed(2)}% | ${m.dd.toFixed(1)}% | ${m.preWR.toFixed(1)}% / ${m.postWR.toFixed(1)}% | ${m.preLossPT.toFixed(2)}% / ${m.postLossPT.toFixed(2)}% | ${beat}/20 | ${t.t.toFixed(2)} |`;
}
const HDR = ['| Model | T | WR | mW | 0-2% | net/t | loss/t | STK | CAGR | DD | WR <2020 / 2020+ | loss/t <2020 / 2020+ | ctl beat both | t (years) |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|'];

const oneRec = F.recOf('ONE');
if (part === 'a' || part === 'all') {
  o('## A1 forced-true X-IDX (fake rising index) vs ONE');
  const fake = (st) => { const b = st.bars.map((x, k) => ({ ...x, open: 100 * 1.001 ** k, high: 100 * 1.001 ** k, low: 100 * 1.001 ** k, close: 100 * 1.001 ** k })); return { EGX30: b, EGX70: b }; };
  const S1 = L.stocks.map((st) => xidxSig(st, fake(st)));
  const r1 = runSig(L.stocks, S1), r0 = F.rowsOf('ONE');
  o(`- signal bars differ vs ONE: ${sigDiff(S1, F.sigsOf('ONE'))}; trades ${r1.length} vs ${r0.length}, differ ${diffRows(r1, r0)}`);

  o('## A2 independent regime vs indexRegime (real index)');
  let d2 = 0, tot = 0, na = 0, dn = 0; for (const st of L.stocks) { const a = myRegime(st, st.idxBars), b = baseState(st).idx; for (let i = 0; i < a.length; i++) { tot++; if (a[i] !== b[i]) d2++; if (b[i] === 2) na++; if (b[i] === -1) dn++; } }
  o(`- bars ${tot}, differ ${d2}; na ${na}, Down ${dn}`);

  o('## A3 perturbation of index bars dated after D');
  for (const D of ['2013-12-31', '2019-12-31']) {
    let dr = 0, ds = 0, nb = 0;
    for (const st of L.stocks) {
      const pert = (arr) => arr.map((b, k) => (b.date > D ? { ...b, close: b.close * (1 + 0.4 * Math.sin(k)), open: b.open * 1.3, high: b.high * 1.5, low: b.low * 0.5 } : b));
      const ib = { EGX30: pert(st.idxBars.EGX30), EGX70: st.idxBars.EGX70 ? pert(st.idxBars.EGX70) : undefined };
      const a = indexRegime(st.bars, st.sym, ib), b = baseState(st).idx, sa = xidxSig(st, ib), sb = variantSig(st, 'X-IDX', L.cmfCut);
      for (let i = 0; i < st.bars.length; i++) if (st.bars[i].date <= D) { nb++; if (a[i] !== b[i]) dr++; if ((sa[i] ?? null) !== (sb[i] ?? null)) ds++; }
    }
    o(`- D ${D}: stock bars <= D ${nb}; regime differ ${dr}; X-IDX signal differ ${ds}`);
  }

  o('## A4 PB re-run evidence (variant PB open bars outside ONE PB open set)');
  for (const id of ['P-IDX', 'X-IDX', 'PT-MS4', 'M-OFF', 'U5']) {
    let extra = 0, kept = 0, tot0 = 0; L.stocks.forEach((st, k) => { const a = F.sigsOf(id)[k], base = baseState(st).ict.PB; tot0 += base.size; for (let i = 0; i < a.length; i++) if (a[i] === 'PB') { if (base.has(i)) kept++; else extra++; } });
    o(`- ${id}: PB signal bars in base set ${kept}, NOT in ONE's PB set ${extra} (ONE PB opens ${tot0})`);
  }

  o('## A5 X-IDX t (own code), control matching, extra seeds');
  const x = F.recOf('X-IDX'), tN = pairedT(x, oneRec), tL = pairedT(x, oneRec, 'lossPT');
  o(`- paired t net/t ${tN.t.toFixed(3)} (mean ${tN.m.toFixed(3)}, sd ${tN.sd.toFixed(3)}); loss/t t ${tL.t.toFixed(3)}; years X-IDX > ONE: ${tN.d.filter((d) => d > 0).length}/19`);
  const xv = metricsB(x), py = perYear(x); let maxd = 0; const cs = [];
  for (let s = 1; s <= 70; s++) { const r = rec18(F.ctlRows('X-IDX', s)), q = lens(r); cs.push({ s, netPT: q.netPT, lossPT: q.n ? q.loss / q.n : 0, n: q.n }); if (s <= 20) { const pc = perYear(r); pc.forEach((p, i) => { maxd = Math.max(maxd, Math.abs(p.n - py[i].n)); }); } }
  const b20 = cs.slice(0, 20).filter((c) => xv.netPT > c.netPT && xv.lossPT > c.lossPT).length, b70 = cs.filter((c) => xv.netPT > c.netPT && xv.lossPT > c.lossPT).length;
  o(`- control seeds 1-20 beat both ${b20}/20; seeds 1-70 ${b70}/70 (${(100 * b70 / 70).toFixed(0)}%); max per-year trade-count gap seeds 1-20 ${maxd}; control n ${Math.min(...cs.map((c) => c.n))}..${Math.max(...cs.map((c) => c.n))} vs ${xv.n}`);
  o(`- net/t margins over control (seeds 1-70): X-IDX ${xv.netPT.toFixed(3)} vs ctl mean ${mean(cs.map((c) => c.netPT)).toFixed(3)} sd ${Math.sqrt(mean(cs.map((c) => (c.netPT - mean(cs.map((q) => q.netPT))) ** 2))).toFixed(3)}; loss/t ${xv.lossPT.toFixed(3)} vs ${mean(cs.map((c) => c.lossPT)).toFixed(3)}`);
}
if (part === 'b' || part === 'all') {
  o('## B1 plateau');
  o(...HDR);
  o(judge('ONE', F, 'ONE', oneRec).replace(/\| \d+\/20 \| [-\d.]+ \|$/, '| — | — |'));
  o(judge('U5 cut 0.199 (as run)', F, 'U5', oneRec));
  for (const cut of [0.15, 0.17, 0.23, 0.25]) {
    const sig = new Map(); const Fx = custom((id) => { if (id === 'ONE') return F.sigsOf('ONE'); if (!sig.has(id)) sig.set(id, L.stocks.map((st) => variantSig(st, 'U5', cut))); return sig.get(id); });
    o(judge(`U5 cut ${cut}`, Fx, 'U5c', oneRec));
  }
  o(judge('X-IDX SMA50 slope10 (as run)', F, 'X-IDX', oneRec));
  for (const [len, s] of [[40, 10], [60, 10], [50, 5], [50, 15]]) {
    const sig = new Map(); const Fx = custom((id) => { if (id === 'ONE') return F.sigsOf('ONE'); if (!sig.has(id)) sig.set(id, L.stocks.map((st) => xidxSig(st, st.idxBars, len, s))); return sig.get(id); });
    o(judge(`X-IDX SMA${len} slope${s}`, Fx, 'Xn', oneRec));
  }
}
fs.writeFileSync(new URL(`./skeptic-b-${part}.md`, import.meta.url), out.join('\n') + '\n');
