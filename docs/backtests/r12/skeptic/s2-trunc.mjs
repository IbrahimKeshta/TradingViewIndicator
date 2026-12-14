// R12 skeptic s2: look-ahead.
//   node s2-trunc.mjs 2013-12-31   (and 2019-12-31)
// (A) Truncation: the universe is rebuilt with every stock, extra and index bar after D removed BEFORE any context (ATR, SMA, ICT,
//     breadth, EGX30). (1) every model's trades closed <= D equal the full run's (straddler artefacts explained as in the r11 audit:
//     a raw full-run trade on the stock that opened earlier and closes after D keeps the stock busy); (2) heat fire dates <= D equal;
//     (3) the tool's selectYear12 for every test year Y <= year(D) + 1 gives the same pick and the same score in every slot.
// (B) Future poisoning (full data, run with the 2013 cut only): for 5 random cut bars K per stock, every per-stock array simStock12
//     reads after K (O, H, L, C, ATR, SMA20 flag, breadth after date(K)) is replaced with garbage. Every trade whose exit bar is <= K
//     must be unchanged and no new trade may close <= K. Models: every non-heat variant (heat is covered by (A) and by s1's
//     single-pass chronological book, which matches the fixed-point fire dates exactly).
import fs from 'node:fs';
import { load12, T12, R6, rng, key } from './lib12.mjs';
const D = process.argv[2] || '2013-12-31', YD = +D.slice(0, 4) + 1, t0 = Date.now(), out = []; const o = (...s) => { for (const x of s) { out.push(x); console.log(x); } };
const Lf = load12(), Lt = load12(D);
o(`# R12 skeptic s2: truncation at D = ${D} (test years 2008..${YD}) and future poisoning`, '', `EXAM symbols loaded: ${Lf.examHit.length}; stocks full ${Lf.stocks.length}, truncated ${Lt.stocks.length}`, '');
const ids = ['ONE', ...T12.activeIds()];
const RF = new Map(), RT = new Map(), RAW = new Map(), SF = new Map(), ST = new Map(); let EXPL = 0;
const full = (id) => { if (!RF.has(id)) { const s = {}; RF.set(id, T12.runAll12(Lf.stocks, T12.knobsOf(id), { stats: s })); SF.set(id, s); } return RF.get(id); };
const rawFull = (id) => { if (!RAW.has(id)) { full(id); const kn = T12.knobsOf(id), fl = kn.heat ? new Map(Lf.stocks.map((s) => [s, T12.heatFlags(s, SF.get(id).fireDates)])) : null; RAW.set(id, Lf.stocks.flatMap((st) => T12.simStock12(st, kn, { heatFlags: fl ? fl.get(st) : null }))); } return RAW.get(id); };
const trunc = (id) => {
  if (!RT.has(id)) {
    const fr = full(id), s = {}, tr = T12.runAll12(Lt.stocks, T12.knobsOf(id), { stats: s }), fk = new Set(fr.map(key)), strad = rawFull(id).filter((x) => x.close > D);
    const kept = tr.filter((r) => fk.has(key(r)) || r.close > D || !strad.some((x) => x.sym === r.sym && x.open < r.open));
    EXPL += tr.length - kept.length; RT.set(id, kept); ST.set(id, s);
  }
  return RT.get(id);
};
let bad = 0, nCmp = 0, fireBad = 0;
for (const id of ids) {
  const a = full(id).filter((r) => r.close <= D).map(key).sort(), b = trunc(id).filter((r) => r.close <= D).map(key).sort();
  nCmp += a.length; const sa = new Set(a), sb = new Set(b), d1 = a.filter((x) => !sb.has(x)), d2 = b.filter((x) => !sa.has(x));
  if (d1.length || d2.length) { bad++; o(`  ${id}: full-only ${d1.length}, trunc-only ${d2.length}; e.g. ${d1[0] ?? ''} / ${d2[0] ?? ''}`); }
  if (T12.knobsOf(id).heat) { const fa = SF.get(id).fireDates.filter((x) => x <= D).join(), fb = ST.get(id).fireDates.filter((x) => x <= D).join(); if (fa !== fb) { fireBad++; o(`  ${id}: fire dates <= D differ`); } }
}
o(`(1) Trades closed <= ${D}: ${nCmp.toLocaleString()} compared over ${ids.length} models; models with any difference: ${bad}. Truncated-only end-of-data artefacts removed: ${EXPL}.`, `(2) Heat models whose fire dates <= ${D} differ: ${fireBad} of 6.`, '');
o('(3) Selection per test year (tool selectYear12 on full vs truncated rows)', '', '| Test year | Pick full | Pick truncated | Slots scored | Slots with any score difference |', '|---|---|---|---|---|');
let selBad = 0;
const cmpS = (x, y) => ['n', 'wr', 'medWin', 'medLoss', 'streak', 'loss', 'lossPT', 'net', 'dd', 'cagr'].every((k) => x[k] === y[k] || Math.abs(x[k] - y[k]) < 1e-9) && x.qualifies === y.qualifies;
for (let Y = 2008; Y <= YD; Y++) {
  const a = T12.selectYear12(Y, full), b = T12.selectYear12(Y, trunc);
  const mb = new Map(b.scores.map((s) => [s.slot + '|' + s.id, s])); let dif = 0;
  for (const s of a.scores) { const t = mb.get(s.slot + '|' + s.id); if (!t || !cmpS(s, t)) dif++; }
  if (a.scores.length !== b.scores.length) dif++;
  if (dif || a.pick !== b.pick) selBad++;
  o(`| ${Y} | ${a.pick} | ${b.pick} | ${a.scores.length} / ${b.scores.length} | ${dif} |`);
}
o('', `Selection years with any difference: ${selBad}.`, '');

if (D === '2013-12-31') {
  const vids = ids.filter((id) => !T12.knobsOf(id).heat);
  const r = rng(121212); let nTr = 0, nBad = 0; const ex = [];
  for (const st of Lf.stocks) {
    const p = st.p, n = p.C.length; if (n < 700) continue;
    for (let c = 0; c < 5; c++) {
      const K = 500 + Math.floor(r() * (n - 520)), dK = p.bars[K].date;
      const junk = (arr, g) => { const z = Float64Array.from(arr); for (let i = K + 1; i < n; i++) z[i] = g(arr[i]); return z; };
      const C2 = junk(p.C, (x) => x * (0.5 + r())), O2 = junk(p.O, (x) => x * (0.5 + r()));
      const H2 = Float64Array.from(C2, (x, i) => (i > K ? Math.max(x, O2[i]) * (1 + r() * 0.3) : p.H[i])), L2 = Float64Array.from(C2, (x, i) => (i > K ? Math.min(x, O2[i]) * (1 - r() * 0.3) : p.L[i]));
      const pp = { ...p, C: C2, O: O2, H: H2, L: L2, atr: junk(p.atr, (x) => x * 3 * r()) };
      const sma = st.d.st.sma20, dd = { ...st.d, st: { ...st.d.st, sma20: Uint8Array.from(sma, (x, i) => (i > K ? (r() < 0.5 ? 1 : 0) : x)) } };
      const BR = { dates: st.BR.dates, b50: Float64Array.from(st.BR.b50, (x, k) => (st.BR.dates[k] > dK ? 100 * r() : x)) };
      // signals must stay the real ones up to K (entries are not under test); signals after K may change, which is fine
      const sp = { ...st, p: pp, d: dd, BR };
      for (const id of vids) {
        const kn = T12.knobsOf(id), a = T12.simStock12(st, kn).filter((x) => x.closeIdx <= K), b = T12.simStock12(sp, kn).filter((x) => x.closeIdx <= K);
        nTr += a.length; const ka = new Set(a.map(key)), kb = new Set(b.map(key)), d1 = a.filter((x) => !kb.has(key(x))), d2 = b.filter((x) => !ka.has(key(x)));
        if (d1.length || d2.length) { nBad += d1.length + d2.length; if (ex.length < 5) ex.push({ sym: st.sym, id, K: dK, real: d1[0] && key(d1[0]), pois: d2[0] && key(d2[0]) }); }
      }
    }
  }
  o(`(B) Future poisoning: ${nTr.toLocaleString()} trades closed at or before a random cut (5 cuts per stock, ${vids.length} non-heat models incl. ONE; O/H/L/C, ATR, SMA20 flag and breadth poisoned after the cut): ${nBad} violations.${ex.length ? ' e.g. ' + JSON.stringify(ex) : ''}`, '');
}
o(`run time ${((Date.now() - t0) / 1000).toFixed(0)} s`);
fs.writeFileSync(new URL(`./s2-${D.slice(0, 4)}.txt`, import.meta.url), out.join('\n') + '\n');
