// R11 skeptic s2: look-ahead.
//   (A) Truncation test: node s2-trunc.mjs 2013-12-31   (and 2019-12-31)
//       The universe is rebuilt with every bar after D removed BEFORE any context. Then: (1) every variant's trades closed <= D equal
//       the full run's (end-of-data artefacts explained as in the r9 audit); (2) the walk-forward selection for every test year
//       Y <= year(D) + 1 (training = trades closed before Y) gives the same pick and the same score for every slot.
//   (B) Future-poisoning test (full data): for 5 random cut bars K per stock, every array exitR11 reads (C, H, O, atr, SMA20 flag, calm
//       flag) is replaced with random garbage after K. For every signal i0 in [K-300, K) and every variant: an exit at j <= K must be
//       unchanged (bar and price), and an exit at j > K must still be > K.
import fs from 'node:fs';
import { load11, T11, T9, R6, R7, rng, key } from './lib11.mjs';
const { slipFor } = await import('file:///G:/tradingViewIndicator/.worktrees/r11-sc-exit/tools/backtest/one-validate.mjs');
const D = process.argv[2] || '2013-12-31', YD = +D.slice(0, 4) + 1, t0 = Date.now(), out = []; const o = (...s) => { for (const x of s) { out.push(x); console.log(x); } };
const Lf = load11(), Lt = load11(D);
o(`# R11 skeptic s2: truncation test at D = ${D} (test years 2008..${YD}) and future poisoning`, '', `EXAM symbols loaded: ${Lf.examHit.length}; stocks full ${Lf.stocks.length}, truncated ${Lt.stocks.length}`, '');
const ids = ['ONE', ...Object.keys(T11.FIXED)];
const RF = new Map(), RT = new Map(), RAW = new Map(); let EXPL = 0;
const full = (id) => { if (!RF.has(id)) RF.set(id, T11.runAll11(Lf.stocks, T11.knobsOf(id))); return RF.get(id); };
// straddlers from the RAW full run (validity filter not applied): a full-run trade dropped as invalid (e.g. spanning a data jump after D)
// still keeps its stock busy, so it explains truncated-only trades just as a valid straddler does (s2b-daph.txt shows the case).
const rawFull = (id) => { if (!RAW.has(id)) RAW.set(id, Lf.stocks.flatMap((st) => T11.simStock11(st, T11.knobsOf(id)))); return RAW.get(id); };
const trunc = (id) => {
  if (!RT.has(id)) {
    const fr = full(id), tr = T11.runAll11(Lt.stocks, T11.knobsOf(id)), fk = new Set(fr.map(key)), strad = rawFull(id).filter((x) => x.close > D);
    const kept = tr.filter((r) => fk.has(key(r)) || r.close > D || !strad.some((x) => x.sym === r.sym && x.open < r.open));
    EXPL += tr.length - kept.length; RT.set(id, kept);
  }
  return RT.get(id);
};
let bad = 0, nCmp = 0;
for (const id of ids) {
  const a = full(id).filter((r) => r.close <= D).map(key).sort(), b = trunc(id).filter((r) => r.close <= D).map(key).sort();
  nCmp += a.length; const sa = new Set(a), sb = new Set(b), d1 = a.filter((x) => !sb.has(x)), d2 = b.filter((x) => !sa.has(x));
  if (d1.length || d2.length) { bad++; o(`  ${id}: full-only ${d1.length}, trunc-only ${d2.length}; e.g. ${d1[0] ?? ''} / ${d2[0] ?? ''}`); }
}
o(`(1) Trades closed <= ${D}: ${nCmp.toLocaleString()} compared over ${ids.length} models; models with any difference: ${bad}. Truncated-only trades removed as end-of-data artefacts (a raw full-run trade on the stock opened earlier and closing after D): ${EXPL}.`, '');
o('(2) Selection per test year (tool selectYear11 on full vs truncated rows)', '', '| Test year | Pick full | Pick truncated | Slots scored | Slots with any score difference |', '|---|---|---|---|---|');
let selBad = 0;
const cmpS = (x, y) => ['n', 'wr', 'medWin', 'medLoss', 'streak', 'loss', 'dd', 'cagr'].every((k) => x[k] === y[k] || Math.abs(x[k] - y[k]) < 1e-9) && x.qualifies === y.qualifies;
for (let Y = 2008; Y <= YD; Y++) {
  const a = T11.selectYear11(Y, full), b = T11.selectYear11(Y, trunc);
  const mb = new Map(b.scores.map((s) => [s.slot + '|' + s.id, s])); let dif = 0;
  for (const s of a.scores) { const t = mb.get(s.slot + '|' + s.id); if (!t || !cmpS(s, t)) dif++; }
  if (a.scores.length !== b.scores.length) dif++;
  if (dif || a.pick !== b.pick) selBad++;
  o(`| ${Y} | ${a.pick} | ${b.pick} | ${a.scores.length} / ${b.scores.length} | ${dif} |`);
}
o('', `Selection years with any difference: ${selBad}.`, '');

// (B) poisoning (only run for the first cut to save time)
if (D === '2013-12-31') {
  const vids = ['ONE', ...Object.keys(T11.FIXED), 'L05~k10', 'P03~g25', 'L06&P05&H02', 'L07&P05&H02&P03~k10'];
  const r = rng(424242); let nSim = 0, nBad = 0; const ex = [];
  for (const st of Lf.stocks) {
    const p = st.p, n = p.C.length, calm = T11.calmSeries(st), smaF = st.d.st.sma20, tick = st.mintick ?? 0.01, buf = (x) => x + Math.max(tick, 0.001 * x);
    const slip = slipFor(st.sym) / 100, cost = { slip, comm: 0.30 };
    if (n < 600) continue;
    for (let c = 0; c < 5; c++) {
      const K = 400 + Math.floor(r() * (n - 420));
      const junk = (arr, f) => { const z = Float64Array.from(arr); for (let i = K + 1; i < n; i++) z[i] = f(arr[i]); return z; };
      const pp = { ...p, C: junk(p.C, (x) => x * (0.5 + r())), H: null, O: junk(p.O, (x) => x * (0.5 + r())), atr: junk(p.atr, (x) => x * 3 * r()) };
      pp.H = Float64Array.from(pp.C, (x, i) => (i > K ? x * (1 + r() * 0.3) : p.H[i]));
      const dd = { ...st.d, st: { ...st.d.st, sma20: Uint8Array.from(smaF, (x, i) => (i > K ? (r() < 0.5 ? 1 : 0) : x)) } };
      const cc = Uint8Array.from(calm, (x, i) => (i > K ? (r() < 0.5 ? 1 : 0) : x));
      for (let i0 = Math.max(260, K - 300); i0 < K; i0++) {
        if (!T9.signalAt(p, st.ict, i0)) continue;
        const e = p.O[i0 + 1], a = p.atr[i0];
        for (const id of vids) {
          const kn = T11.knobsOf(id), x = T11.exitR11(p, st.d, calm, i0, e, a, kn, cost, buf), y = T11.exitR11(pp, dd, cc, i0, e, a, kn, cost, buf);
          nSim++;
          const okk = x && x.j <= K ? y && y.j === x.j && Math.abs(y.price - x.price) < 1e-12 && y.reason === x.reason : !y || y.j > K;
          if (!okk) { nBad++; if (ex.length < 5) ex.push({ sym: st.sym, id, K, i0, real: x && [x.j, x.price, x.reason], pois: y && [y.j, y.price, y.reason] }); }
        }
      }
    }
  }
  o(`(B) Future poisoning: ${nSim.toLocaleString()} exit simulations (5 random cut bars per stock, ${vids.length} models, signals in the 300 bars before each cut): ${nBad} violations.${ex.length ? ' e.g. ' + JSON.stringify(ex) : ''}`, '');
}
o(`run time ${((Date.now() - t0) / 1000).toFixed(0)} s`);
fs.writeFileSync(new URL(`./s2-${D.slice(0, 4)}.txt`, import.meta.url), out.join('\n') + '\n');
