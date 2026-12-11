// After-exit behaviour: for every ONE and F2 exit on EGX100 (base fills), what did the stock do in the next 60 bars?
//   cont+X : reached X% above the exit price BEFORE falling X% below it (the move continued)
//   rev-X  : fell X% below the exit price first (the exit was right)
//   missed : median of the highest high in the next 60 bars vs the exit price
// Also the same for the partial sale (ONE: +3 ATR; F2: +0.5R), and the trade's full run (MFE) vs what was captured.
import fs from 'node:fs';
import { UNIVERSE } from '../scan-core.mjs';
import { loadList, prepSet, runBk, FINALISTS, mk } from '../rd-breakout.mjs';
import { loadEgx100 } from '../win-loss-search.mjs';
import { context, runSet } from '../one-validate.mjs';
const D = 'G:/tradingViewIndicator/data/egx-div', AFTER = 60;
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
const race = (p, j, px, x) => { // which comes first after bar j: +x% or -x% (intraday high/low)
  for (let k = j + 1; k < Math.min(p.C.length, j + 1 + AFTER); k++) {
    const up = p.H[k] >= px * (1 + x / 100), dn = p.L[k] <= px * (1 - x / 100);
    if (dn) return -1; if (up) return 1; // same bar: count as reversal (pessimistic for "continued")
  }
  return 0;
};
const after = (p, j, px) => { let hi = -Infinity; for (let k = j + 1; k < Math.min(p.C.length, j + 1 + AFTER); k++) hi = Math.max(hi, p.H[k]); return 100 * (hi / px - 1); };
function report(name, rows, prepOf, tgtOf) {
  const groups = {};
  const add = (g, p, j, px) => { if (j + AFTER >= p.C.length) return; (groups[g] ||= []).push({ c10: race(p, j, px, 10), c20: race(p, j, px, 20), miss: after(p, j, px) }); };
  let runs = [];
  for (const t of rows) {
    const p = prepOf(t.sym), j = t.closeIdx, i = t.openIdx, e = p.C[i];
    const r = t.reason.replace('Target, then ', '');
    add(r === 'Stop' ? (t.targetHit ? 'Rest: stop/breakeven' : 'Full stop-out') : r === 'Breakeven' ? 'Rest: stop/breakeven' : r === 'Trail' ? 'Rest: SMA20 trail exit' : 'Time cap', p, j, p.C[j]);
    if (t.targetHit) { // partial sale bar
      const tgt = tgtOf(t, p), buf = tgt + Math.max(0.01, 0.001 * tgt);
      for (let k = i + 1; k <= j; k++) if (p.H[k] >= buf) { add('Partial (1/3 sold)', p, k, tgt); break; }
    }
    let mfe = 0; for (let k = i + 1; k <= Math.min(p.C.length - 1, i + 250); k++) mfe = Math.max(mfe, p.H[k] / e - 1);
    if (t.pnl > 0) runs.push({ mfe: 100 * mfe, got: t.pnl });
  }
  console.log(`\n## ${name}: what the stock did in the ${AFTER} bars AFTER each exit`);
  console.log('| Exit | n | went +10% before -10% | fell -10% first | went +20% before -20% | median highest high after exit |');
  console.log('|---|---|---|---|---|---|');
  for (const [g, a] of Object.entries(groups)) {
    const pc = (f) => (100 * a.filter(f).length / a.length).toFixed(0) + '%';
    console.log(`| ${g} | ${a.length} | ${pc((x) => x.c10 === 1)} | ${pc((x) => x.c10 === -1)} | ${pc((x) => x.c20 === 1)} | +${med(a.map((x) => x.miss)).toFixed(1)}% |`);
  }
  console.log(`Winners: median result +${med(runs.map((x) => x.got)).toFixed(1)}%, median best run from entry within 250 bars +${med(runs.map((x) => x.mfe)).toFixed(1)}%; winners whose run reached +20%: ${(100 * runs.filter((x) => x.mfe >= 20).length / runs.length).toFixed(0)}%, +30%: ${(100 * runs.filter((x) => x.mfe >= 30).length / runs.length).toFixed(0)}%`);
}
const syms = UNIVERSE.filter((s) => fs.existsSync(`${D}/${s}.csv`));
const S = loadList(syms, D, D), P = prepSet(S);
{ // random-day control: every 5th bar from 260 on, same stocks, same measure
  const a = [];
  for (const s of syms) { const p = P.prep[s]; for (let j = 260; j + AFTER < p.C.length; j += 5) a.push({ c10: race(p, j, p.C[j], 10), c20: race(p, j, p.C[j], 20), miss: after(p, j, p.C[j]) }); }
  const pc = (f) => (100 * a.filter(f).length / a.length).toFixed(0) + '%';
  console.log(`\n## Control: random days (n ${a.length}): +10% before -10% ${pc((x) => x.c10 === 1)} | -10% first ${pc((x) => x.c10 === -1)} | +20% before -20% ${pc((x) => x.c20 === 1)} | median highest high next ${AFTER} bars +${med(a.map((x) => x.miss)).toFixed(1)}%`);
}
report('F2', runBk(S, P, mk(FINALISTS.F2.cfg)), (s) => P.prep[s], (t, p) => p.C[t.openIdx] * (1 + 0.5 * t.stopPct / 100));
const S1 = loadEgx100(D), X = context(S1);
report('ONE', runSet(S1, X).rows, (s) => X.prep[s], (t, p) => p.C[t.openIdx] + 3 * p.atr[t.openIdx]);
