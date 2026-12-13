// R9/R10 skeptic s1: truncation test for every stock-adaptive parameter and decision.
//   node s1-trunc.mjs 2013-12-31
// Builds the universe twice: full data, and with every bar after D removed before anything is computed. Then compares:
//   (1) year cut-offs (r9 BO follow-through 25/33.3/40th pct, gap 67th pct; r10 beta / corr 70/80/90th) for every Y <= year(D)+1;
//   (2) per-stock features at every bar <= D (medPull, ftAt BO/PB/TR, gap, beta, corr, VR, ADV, ATR%) and ftAsOf(src, Y<=year(D)+1);
//   (3) at every signal bar <= D: signalAt, and for every r9 / r10 knob set: entryOk, stopMult, beta/corr hook;
//   (4) every variant's trades closed <= D (r9 28 + r10 12 + bases), key = sym|open|close|src|reason|pnl|mult;
//   (5) the walk-forward selection for test year year(D)+1 (r9 selectYear9 and r10 selectYear10, both bases): pick and every score.
import { load9, T9, T10, key } from './lib9.mjs';
const D = process.argv[2] || '2013-12-31', Y = +D.slice(0, 4) + 1, t0 = Date.now();
const Lf = load9(), Lt = load9(D);
const out = []; const o = (s) => { out.push(s); console.log(s); };
o(`# Truncation test at D = ${D} (test year ${Y})`);
o(`EXAM symbols loaded: ${Lf.examHit.length} (EXAM list ${Lf.examN}, OPEN list ${Lf.openN}); stocks full ${Lf.stocks.length}, truncated ${Lt.stocks.length}`);
const eqv = (a, b) => (Number.isNaN(a) && Number.isNaN(b)) || a === b || (Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a)));
// (1) cut-offs
let cutBad = 0; const C10f = T10.cuts10(Lf.stocks), C10t = T10.cuts10(Lt.stocks);
for (let y = 2001; y <= Y; y++) {
  const a = Lf.cuts[y], b = Lt.cuts[y];
  const pairs = [[a.ft[25], b.ft[25]], [a.ft[33.3], b.ft[33.3]], [a.ft[40], b.ft[40]], [a.ftN, b.ftN], [a.gap67, b.gap67], [a.gapN, b.gapN],
    ...[70, 80, 90].flatMap((q) => [[C10f[y].beta[q], C10t[y].beta[q]], [C10f[y].corr[q], C10t[y].corr[q]]]), [C10f[y].n, C10t[y].n]];
  const bad = pairs.filter(([x, z]) => !eqv(x, z)).length; if (bad) { cutBad++; o(`  cut-off mismatch ${y}: ${JSON.stringify({ full: [a, C10f[y]], trunc: [b, C10t[y]] })}`); }
}
o(`(1) Year cut-offs 2001..${Y}: ${cutBad} years differ. Sample ${Y}: BO-FT 33rd pct ${Lt.cuts[Y].ft[33.3]?.toFixed(3)} vs ${Lf.cuts[Y].ft[33.3]?.toFixed(3)}; gap67 ${Lt.cuts[Y].gap67?.toFixed(3)} vs ${Lf.cuts[Y].gap67?.toFixed(3)}; beta80 ${C10t[Y].beta[80]?.toFixed(4)} vs ${C10f[Y].beta[80]?.toFixed(4)}`);
// (2)+(3)
const F = new Map(Lf.stocks.map((s) => [s.sym, s]));
const knobs = [...T9.VARIANTS, ...T10.SLOTS10.O, ...T10.SLOTS10.F].filter((id) => !/:(S6|C)$/.test(id)).map((id) => (/:B[12]-/.test(id) ? T10.spec10(id) : T9.spec(id)).k);
const hookF = T10.makeHook(C10f), hookT = T10.makeHook(C10t);
const fb = {}, bump = (k) => (fb[k] = (fb[k] || 0) + 1); let nFeat = 0, nSig = 0, nDec = 0, nAsOf = 0;
for (const st of Lt.stocks) {
  const sf = F.get(st.sym), Ft = T9.features(st), Ff = T9.features(sf), nT = st.p.C.length;
  if (sf.p.bars[nT - 1].date !== st.p.bars[nT - 1].date) { bump('bar alignment'); continue; }
  for (let i = 0; i < nT; i++) {
    if (i % 2 === 0) {
      nFeat++;
      const fs = [['medPull', Ft.medPull(i), Ff.medPull(i)], ['ftBO', Ft.ftAt('BO', i), Ff.ftAt('BO', i)], ['ftPB', Ft.ftAt('PB', i), Ff.ftAt('PB', i)], ['ftTR', Ft.ftAt('TR', i), Ff.ftAt('TR', i)],
        ['gap', Ft.gap(i), Ff.gap(i)], ['beta', T10.betaAt(st, i), T10.betaAt(sf, i)], ['corr', T10.corrAt(st, i), T10.corrAt(sf, i)], ['vr', Ft.vr(i), Ff.vr(i)], ['adv', Ft.adv(i), Ff.adv(i)], ['atrPct', Ft.atrPct(i), Ff.atrPct(i)]];
      for (const [k, a, b] of fs) if (!eqv(a, b)) bump('feature ' + k);
    }
    if (i >= 260 && i <= nT - 2) {
      const a = T9.signalAt(st.p, st.ict, i), b = T9.signalAt(sf.p, sf.ict, i);
      if (a !== b) bump('signalAt');
      if (a) {
        nSig++;
        for (const k of knobs) {
          nDec++;
          if (T9.entryOk(st, k, i, a, Lt.cuts) !== T9.entryOk(sf, k, i, a, Lf.cuts)) bump('entryOk');
          if (!eqv(T9.stopMult(st, k, i, Lt.cuts), T9.stopMult(sf, k, i, Lf.cuts))) bump('stopMult');
          if (hookT(st, k, i) !== hookF(sf, k, i)) bump('hook');
        }
      }
    }
  }
  for (let y = 2002; y <= Y; y++) for (const s of ['BO', 'PB', 'TR']) { nAsOf++; if (!eqv(Ft.ftAsOf(s, y), Ff.ftAsOf(s, y))) bump('ftAsOf'); }
}
o(`(2) Features compared at ${nFeat.toLocaleString()} stock-bars <= D (every 2nd bar), ftAsOf at ${nAsOf.toLocaleString()} stock-source-years; (3) ${nSig.toLocaleString()} signal bars x ${knobs.length} knob sets = ${nDec.toLocaleString()} decisions. Mismatches: ${JSON.stringify(fb)}`);
// (4) rows
const ids9 = ['ONE', 'F04L', ...T9.VARIANTS.filter((x) => !x.endsWith(':S6'))], ids10 = [...T10.SLOTS10.O, ...T10.SLOTS10.F].filter((x) => !x.endsWith(':C'));
const mk = (L, C10) => {
  const hook = T10.makeHook(C10), c9 = new Map(), c10 = new Map();
  return {
    r9: (id) => { if (!c9.has(id)) c9.set(id, T9.runAll(L.stocks, T9.fixedRule(id), L.cuts)); return c9.get(id); },
    r10: (id) => { if (!c10.has(id)) { const s = T10.spec10(id), r = { base: s.base, k: s.k }; c10.set(id, T9.runAll(L.stocks, () => r, L.cuts, { hook })); } return c10.get(id); },
  };
};
const RF = mk(Lf, C10f), RT0 = mk(Lt, C10t);
// End-of-data artefact: in the truncated run a trade still open at D returns null and leaves the stock free, so later signals
// before D open trades the full run never takes (the stock is busy). Such a truncated-only trade is "explained" when the full run
// of the same variant has a trade on that stock opened before it and closed after D. The selection check (5) runs on the
// truncated rows minus explained trades; any unexplained difference is reported.
let rowBad = 0, rowN = 0, expl = 0, unexpl = 0;
const fixed = new Map();
const RT = { r9: (id) => RT0.r9(id), r10: (id) => RT0.r10(id) };
for (const g of ['r9', 'r10']) {
  RT[g] = (id) => {
    const k = g + id; if (fixed.has(k)) return fixed.get(k);
    const full = RF[g](id), tr = RT0[g](id), fk = new Set(full.map(key)), strad = full.filter((f) => f.close > D);
    const keep = tr.filter((r) => fk.has(key(r)) || r.close > D || !strad.some((f) => f.sym === r.sym && f.open < r.open));
    fixed.set(k, keep); return keep;
  };
}
for (const [ids, g] of [[ids9, 'r9'], [ids10, 'r10']]) for (const id of ids) {
  const full = RF[g](id), strad = full.filter((f) => f.close > D);
  const a = new Set(full.filter((r) => r.close <= D).map(key)), braw = RT0[g](id).filter((r) => r.close <= D);
  const b = new Set(braw.map(key));
  rowN += a.size; let onlyF = 0, onlyT = 0, e = 0;
  for (const x of a) if (!b.has(x)) onlyF++;
  for (const r of braw) if (!a.has(key(r))) { onlyT++; if (strad.some((f) => f.sym === r.sym && f.open < r.open)) e++; }
  expl += e; unexpl += onlyF + (onlyT - e);
  if (onlyF || onlyT) { rowBad++; o(`  ${id}: full-only ${onlyF}, truncated-only ${onlyT} (explained by a full-run trade straddling D: ${e})`); }
}
o(`(4) Trades closed <= D, ${ids9.length + ids10.length} variants, ${rowN.toLocaleString()} full-run trades: ${rowBad} variants differ; truncated-only trades explained by the end-of-data artefact ${expl}, UNEXPLAINED differences ${unexpl}.`);
// (5) selection
const strip = (p) => JSON.stringify({ pick: p.pick, slot: p.pickSlot, fb: p.fallback, sc: p.scores.map((s) => [s.slot, s.id, s.n, +s.loss.toFixed(6), +s.netPT.toFixed(6), +s.wr.toFixed(6), s.streak, +s.dd.toFixed(6), +s.cagr.toFixed(6), s.robust, s.qualifies]) });
for (const b of ['O', 'F']) {
  const p9f = T9.selectYear9(Y, b, RF.r9), p9t = T9.selectYear9(Y, b, RT.r9);
  const r10f = (id) => (/B[12]-|:C|\+B/.test(id) || id.includes('B1') || id.includes('B2') ? RF.r10(id) : RF.r10(id)), r10t = (id) => RT.r10(id);
  const p10f = T10.selectYear10(Y, b, r10f), p10t = T10.selectYear10(Y, b, r10t);
  o(`(5) ${Y} base ${b}: r9 pick full ${p9f.pick} / trunc ${p9t.pick}, scores ${strip(p9f) === strip(p9t) ? 'IDENTICAL' : 'DIFFER'}; r10 pick full ${p10f.pick} / trunc ${p10t.pick}, scores ${strip(p10f) === strip(p10t) ? 'IDENTICAL' : 'DIFFER'}`);
}
o(`run time ${((Date.now() - t0) / 1000).toFixed(0)} s`);
