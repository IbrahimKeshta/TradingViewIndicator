// R13 skeptic audit (egx-skeptic, 2026-12-14). Information only; no research code is changed.
//   node docs/backtests/r13/skeptic/audit.mjs --data G:/tradingViewIndicator/data/egx-div > docs/backtests/r13/skeptic/audit.md
// Checks fixed before running:
//  A  independent metrics of the walk-forward record and ONE (own WR / loss / loss per trade / avg loser / median win / payoff /
//     0-2% wins / entry-order streak) vs the tool's wf.json;
//  B  independent re-derivation of every year's pick from training rows with own metric code (CAGR / DD from shuf12 only);
//  C  Astra causality: 300 sampled signal bars, ls[i] recomputed on bars[0..i] only; beta causality: 300 sampled bars, beta(i)
//     recomputed after scrambling every close after i;
//  D  W structure: every W row has openIdx = sigIdx + n, entryIdx = openIdx + 1, e = O[openIdx + 1], and the pullback test on
//     bars sigIdx+1..openIdx passes;
//  E  substitution: every S60 / B80 row absent from ONE is explained by a skipped ONE signal on the same stock;
//  F  coin matching: realised coin pass share per stock-year vs the variant's share (20 seeds);
//  G  control bias: pooled-share coin (one share for all stock-years, no in-year information) for S60, S70, B80, S70+B80 and for
//     the walk-forward record (20 seeds), next to the per-stock-year coin;
//  H  entry-order streak under 20 random same-day orders (ONE vs PICK);
//  I  plateau of the record: the picked knobs one step either side (S55 / S65 for S60, B70 / B90 for B80), chained with the same years.
import { parseArgs } from '../../../../tools/backtest/egx100-common.mjs';
import { load13, runAll13, simStock13, knobsOf, coinOf, wPass, selectWin13, neighbours, SLOTS, ONE_KN } from '../../../../tools/backtest/r13-entry-select.mjs';
import { chain, trainRows, TRAIN_FROM, WF_FROM } from '../../../../tools/backtest/r6-f04.mjs';
import { rec08 } from '../../../../tools/backtest/r9-stocks.mjs';
import { shuf12 } from '../../../../tools/backtest/r12-one-loss.mjs';
import { rng } from '../../../../tools/backtest/one-validate.mjs';
import { astraSeries } from '../../../../tools/backtest/research/astra/astra-check.mjs';
import { features } from '../../../../tools/backtest/r9-stocks.mjs';
import fs from 'node:fs';

const args = parseArgs(), L = load13(args), out = [], o = (...s) => out.push(...s);
const WF = JSON.parse(fs.readFileSync(new URL('../wf.json', import.meta.url), 'utf8'));
const picks = WF.picks.map((p) => ({ Y: p.Y, pick: p.pick }));
const cache = new Map();
const rowsK = (key, kn, opt = {}) => { if (!cache.has(key)) cache.set(key, runAll13(L.stocks, kn, opt)); return cache.get(key); };
const rowsOf = (id) => rowsK(id, knobsOf(id));
const kOf = (id) => id;

// ---- own metrics ----
const med = (a) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
function mine(rows) {
  const n = rows.length, W = rows.filter((r) => r.pnl > 0).map((r) => r.pnl), Ls = rows.filter((r) => r.pnl <= 0).map((r) => r.pnl);
  const loss = Ls.reduce((a, b) => a + b, 0), win = W.reduce((a, b) => a + b, 0);
  const s = [...rows].sort((a, b) => a.t - b.t || (a.sym < b.sym ? -1 : a.sym > b.sym ? 1 : 0)); let cur = 0, st = 0; for (const r of s) { if (r.pnl <= 0) { cur++; st = Math.max(st, cur); } else cur = 0; }
  return { n, wr: 100 * W.length / n, loss, lossPT: loss / n, avgLoss: loss / Ls.length, net: win + loss, netPT: (win + loss) / n, medWin: med(W), medLoss: med(Ls),
    payoff: (win / W.length) / Math.abs(loss / Ls.length), s02: 100 * W.filter((x) => x <= 2).length / W.length, streak: st };
}
const f = (x, d = 3) => (Number.isFinite(x) ? x.toFixed(d) : String(x));

// A
const one = rec08(rowsOf('ONE')), rec = chain(picks, rowsOf);
const mo = mine(one), mp = mine(rec);
o('## A. Independent metrics, record 2008-2026 (own code)', '', '| Metric | ONE | PICK | tool ONE | tool PICK |', '|---|---|---|---|---|');
for (const k of ['n', 'wr', 'loss', 'lossPT', 'avgLoss', 'net', 'netPT', 'medWin', 'medLoss', 'payoff', 's02', 'streak']) {
  const tk = k === 'streak' ? 'streakE' : k === 's02' ? 'share02' : k;
  o(`| ${k} | ${f(mo[k])} | ${f(mp[k])} | ${f(WF.one[tk])} | ${f(WF.rec[tk])} |`);
}
const recSame = rec.length === WF.recTrades.length && rec.every((r, k) => r.sym === WF.recTrades[k].sym && r.open === WF.recTrades[k].open && Math.abs(r.pnl - WF.recTrades[k].pnl) < 1e-3);
o('', `Record rows identical to wf.json recTrades (sym, open, pnl): ${recSame} (${rec.length} vs ${WF.recTrades.length}).`, '');
for (const [k, lo, hi] of [['pre', '0000', '2019-12-31'], ['post', '2020-01-01', '9999']]) {
  const a = mine(one.filter((r) => r.open >= lo && r.open <= hi)), b = mine(rec.filter((r) => r.open >= lo && r.open <= hi));
  o(`- ${k}: ONE n ${a.n} WR ${f(a.wr, 2)} loss/t ${f(a.lossPT)} avgLoss ${f(a.avgLoss)} loss ${f(a.loss, 0)} medWin ${f(a.medWin, 2)} streak ${a.streak} | PICK n ${b.n} WR ${f(b.wr, 2)} loss/t ${f(b.lossPT)} avgLoss ${f(b.avgLoss)} loss ${f(b.loss, 0)} medWin ${f(b.medWin, 2)} streak ${b.streak}`);
}
o('');

// B: independent selection
o('## B. Independent re-derivation of the picks (own metrics; CAGR/DD from shuf12)', '');
let bad = 0;
const oneTr = (Y) => trainRows(rowsOf('ONE'), Y);
for (const P of WF.picks) {
  const Y = P.Y, b = mine(oneTr(Y)), bs = shuf12(oneTr(Y), TRAIN_FROM), q = [];
  const sc = new Map(); const S = (id) => { if (!sc.has(id)) { const r = trainRows(rowsOf(id), Y); sc.set(id, { ...mine(r), ...(r.length ? shuf12(r, TRAIN_FROM) : { cagr: -1e9, dd: -1e9 }) }); } return sc.get(id); };
  for (const id of SLOTS) {
    const s = S(id);
    const ok = s.n > 0 && s.wr >= b.wr && s.streak <= b.streak && s.medWin >= b.medWin - 0.5 && s.loss > b.loss && s.lossPT > b.lossPT && s.netPT > b.netPT && s.dd >= bs.dd && s.cagr > bs.cagr
      && neighbours(id).every((x) => S(x).n > 0 && S(x).cagr > bs.cagr);
    if (ok) q.push([id, s.cagr]);
  }
  const top = q.reduce((x, s) => (!x || s[1] > x[1] ? s : x), null), myPick = Y === 2008 ? 'ONE' : top ? top[0] : 'ONE';
  const toolQ = P.scores.filter((s) => s.q).map((s) => s.slot).sort().join(','), myQ = q.map((x) => x[0]).sort().join(',');
  if (myPick !== P.pick || toolQ !== myQ) bad++;
  o(`- ${Y}: mine ${myPick} [${myQ || '-'}] tool ${P.pick} [${toolQ || '-'}]${myPick !== P.pick || toolQ !== myQ ? ' **DIFF**' : ''}`);
}
o('', `Years differing: ${bad}.`, '');

// C causality
const r0 = rng(424242);
const sig = rowsOf('ONE').filter((r) => r.open >= '2005-01-01');
let aBad = 0, aN = 0, bBad = 0, bN = 0;
for (let k = 0; k < 300; k++) {
  const r = sig[Math.floor(r0() * sig.length)], st = L.bySym.get(r.sym), i = r.sigIdx;
  const pre = astraSeries(st.bars.slice(0, i + 1)).ls[i]; aN++; if (!(Math.abs(pre - st.astra.ls[i]) < 1e-9)) aBad++;
  const full = features(st).beta(i);
  const C2 = Float64Array.from(st.p.C, (c, j) => (j > i ? c * (0.5 + r0()) : c));
  const st2 = { ...st, p: { ...st.p, C: C2 }, _f: null }; delete st2._f;
  const b2 = features(st2).beta(i); bN++; if (!(Number.isFinite(full) ? Math.abs(full - b2) < 1e-12 : !Number.isFinite(b2))) bBad++;
}
o('## C. Causality probes', '', `- Astra long score recomputed on bars[0..signal] only: ${aN - aBad}/${aN} identical.`, `- Beta(i) after scrambling every close after i: ${bN - bBad}/${bN} identical.`);
const cutYears = Object.keys(L.C10).map(Number); const leak = cutYears.filter((Y) => L.stocks.some((st) => { const i = features(st).lastBefore(`${Y}-01-01`); return i >= 0 && st.p.bars[i].date >= `${Y}-01-01`; }));
o(`- Beta cut-off bars: every stock's cut bar for year Y is dated before Y-01-01 in ${cutYears.length - leak.length}/${cutYears.length} years.`, '');

// D W structure
o('## D. W row structure', '');
for (const id of ['W3-0.5', 'W3-1', 'W5-0.5', 'W5-1']) {
  const kn = knobsOf(id); let okN = 0, n = 0;
  for (const r of rowsOf(id)) { const p = L.bySym.get(r.sym).p; n++; if (r.openIdx === r.sigIdx + kn.w.n && r.entryIdx === r.openIdx + 1 && r.e === p.O[r.openIdx + 1] && wPass(p, r.sigIdx, kn.w.n, kn.w.x) && Math.abs(r.a - p.atr[r.sigIdx]) < 1e-12) okN++; }
  o(`- ${id}: ${okN}/${n} rows: decision bar = signal + ${kn.w.n}, entry = next open, pullback test passes on bars signal+1..decision, ATR from the signal bar.`);
}
o('');

// E substitution
o('## E. Substitution (rows absent from ONE explained by a skipped ONE signal on the same stock)', '');
const allOne = rowsOf('ONE'), oneKey = new Set(allOne.map((r) => r.sym + '|' + r.sigIdx)), oneBy = new Map();
for (const r of allOne) { if (!oneBy.has(r.sym)) oneBy.set(r.sym, []); oneBy.get(r.sym).push(r); }
for (const id of ['S60', 'S70', 'B80', 'S70+B80']) {
  const kn = knobsOf(id), rows = rowsOf(id); let extra = 0, expl = 0, failF = 0;
  for (const r of rows) {
    const st = L.bySym.get(r.sym); if (kn.s != null && !(st.astra.ls[r.sigIdx] >= kn.s)) failF++;
    if (oneKey.has(r.sym + '|' + r.sigIdx)) continue; extra++;
    const cover = (oneBy.get(r.sym) || []).find((x) => x.sigIdx < r.sigIdx && r.sigIdx <= x.closeIdx);
    if (cover) { const okF = (() => { const k = { ...kn }; const S2 = L.bySym.get(r.sym); if (k.s != null && !(S2.astra.ls[cover.sigIdx] >= k.s)) return false; return true; })(); if (!okF || kn.b != null) expl++; }
  }
  o(`- ${id}: ${rows.length} rows, ${extra} not in ONE (substituted), ${expl} sit inside a ONE trade whose own signal the filter skipped (S part checked; B rows counted when covered); rows failing their own S test: ${failF}.`);
}
o('');

// F coin matching and G pooled-share control
o('## F/G. Coin controls: matched per stock-year share vs pooled share (20 seeds each; whole record 2008-2026)', '',
  '| Variant | Variant CAGR / net/t / loss/t / WR | Per-stock-year coin: mean CAGR / net/t / loss/t / WR; beats C, L | Pooled coin: mean CAGR / net/t / loss/t / WR; beats C, L | Share match (mean abs diff per stock-year, pp) |', '|---|---|---|---|---|');
const tallies = new Map();
const tallyOf = (id) => { if (!tallies.has(id)) { const T = { sb: new Map(), w: new Map() }; runAll13(L.stocks, knobsOf(id), { tally: T }); tallies.set(id, T); } return tallies.get(id); };
const pooledCoin = (T, seed) => { let e = 0, p = 0; for (const t of T.sb.values()) { e += t.ev; p += t.pass; } const g = e ? p / e : 1; return (st, k) => ({ r: rng(130000 + 1000 * seed + k), mode: 'all', sb: () => g, w: () => 1 }); };
const sum = (rows) => { const m = mine(rows), s = shuf12(rows, WF_FROM); return { ...m, cagr: s.cagr, dd: s.dd }; };
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const ctlRows = new Map();
for (const id of ['S60', 'S70', 'B80', 'S70+B80']) {
  const T = tallyOf(id), v = sum(rec08(rowsOf(id))), A = [], P = []; let diff = 0, dn = 0;
  for (let s = 1; s <= 20; s++) {
    const T2 = { sb: new Map(), w: new Map() };
    const ra = runAll13(L.stocks, knobsOf(id), { coinOf: coinOf(T, s, 'all'), tally: T2 }); A.push(sum(rec08(ra)));
    for (const [key, t] of T2.sb) { const t0 = T.sb.get(key); if (t0 && t.ev >= 3) { diff += Math.abs(t.pass / t.ev - t0.pass / t0.ev) * t.ev; dn += t.ev; } }
    const rp = runAll13(L.stocks, knobsOf(id), { coinOf: pooledCoin(T, s) }); ctlRows.set(`${id}|${s}`, rp); P.push(sum(rec08(rp)));
  }
  const cell = (a) => `${f(mean(a.map((x) => x.cagr)), 2)} / ${f(mean(a.map((x) => x.netPT)))} / ${f(mean(a.map((x) => x.lossPT)))} / ${f(mean(a.map((x) => x.wr)), 2)}; ${a.filter((x) => v.cagr > x.cagr).length}, ${a.filter((x) => v.lossPT > x.lossPT).length}`;
  o(`| ${id} | ${f(v.cagr, 2)} / ${f(v.netPT)} / ${f(v.lossPT)} / ${f(v.wr, 2)} | ${cell(A)} | ${cell(P)} | ${f(100 * diff / dn, 2)} |`);
}
// record with pooled coins
const R = [];
for (let s = 1; s <= 20; s++) R.push(sum(chain(picks, (id) => (id === 'ONE' ? rowsOf('ONE') : ctlRows.get(`${id}|${s}`) ?? (() => { const rp = runAll13(L.stocks, knobsOf(id), { coinOf: pooledCoin(tallyOf(id), s) }); ctlRows.set(`${id}|${s}`, rp); return rp; })()))));
const vr = sum(rec);
o('', `Record vs pooled-share coin record (same picks): PICK CAGR ${f(vr.cagr, 2)} loss/t ${f(vr.lossPT)} net/t ${f(vr.netPT)}; coin CAGR ${f(Math.min(...R.map((x) => x.cagr)), 2)}..${f(Math.max(...R.map((x) => x.cagr)), 2)} (mean ${f(mean(R.map((x) => x.cagr)), 2)}), loss/t mean ${f(mean(R.map((x) => x.lossPT)))}, net/t mean ${f(mean(R.map((x) => x.netPT)))}; PICK beats ${R.filter((x) => vr.cagr > x.cagr).length}/20 on CAGR, ${R.filter((x) => vr.lossPT > x.lossPT).length}/20 on loss/t.`, '');

// H streak tie order
o('## H. Entry-order streak under 20 random same-day orders', '');
const stk = (rows, seed) => { const r = rng(seed), key = new Map(rows.map((x) => [x, r()])); const s = [...rows].sort((a, b) => a.t - b.t || key.get(a) - key.get(b)); let c = 0, m = 0; for (const x of s) { if (x.pnl <= 0) { c++; m = Math.max(m, c); } else c = 0; } return m; };
const so = [], sp = []; for (let s = 1; s <= 20; s++) { so.push(stk(one, 7000 + s)); sp.push(stk(rec, 7000 + s)); }
o(`- ONE: ${so.join(' ')} (mean ${f(mean(so), 1)}); PICK: ${sp.join(' ')} (mean ${f(mean(sp), 1)}); PICK > ONE in ${so.filter((x, k) => sp[k] > x).length}/20, equal ${so.filter((x, k) => sp[k] === x).length}/20.`, '');

// I plateau of the record
o('## I. Record plateau: picked knobs one step either side (same years)', '', '| Record | n | WR | loss/t | avg loser | net/t | med win | streak | sized CAGR | sized DD |', '|---|---|---|---|---|---|---|---|---|---|');
const variants = [['PICK (B80 2018, S60 2019+)', {}], ['S55 for S60', { S60: { s: 55 } }], ['S65 for S60', { S60: { s: 65 } }], ['B70 for B80', { B80: { b: 70 } }], ['B90 for B80', { B80: { b: 90 } }], ['ONE', null]];
for (const [name, sub] of variants) {
  const rr = sub === null ? one : chain(picks, (id) => { const k = sub[id]; return k ? rowsK(JSON.stringify(k), { ...ONE_KN, ...k }) : rowsOf(id); });
  const m = sum(rr); o(`| ${name} | ${m.n} | ${f(m.wr, 2)} | ${f(m.lossPT)} | ${f(m.avgLoss)} | ${f(m.netPT)} | ${f(m.medWin, 2)} | ${m.streak} | ${f(m.cagr, 2)} | ${f(m.dd, 2)} |`);
}
o('', '- S55 and (S55 whole record) are information-only neighbours outside the declared grid.', '');
const s55 = sum(rec08(rowsK(JSON.stringify({ s: 55 }), { ...ONE_KN, s: 55 })));
o(`- S55 whole record: n ${s55.n} WR ${f(s55.wr, 2)} loss/t ${f(s55.lossPT)} net/t ${f(s55.netPT)} medWin ${f(s55.medWin, 2)} streak ${s55.streak} CAGR ${f(s55.cagr, 2)} DD ${f(s55.dd, 2)}.`, '');
process.stdout.write(out.join('\n') + '\n');
