// R12 skeptic s1: independent re-run (checks 1, 2, 4-heat, 6, 11).
//   node s1-indep.mjs  -> s1.txt (+ scratch s1-rows.json)
// (1) my chronological simulator (lib12 myBook) vs the tool's runAll12 for ONE + every fixed variant, trade for trade;
// (2) heat fire dates: my single-pass chronological decision vs the tool's fixed-point iteration;
// (3) whole-record metrics vs the researcher's log.json; (4) my own selection rule per walk-forward year vs wf.json;
// (5) causal heat count, add at next open, limit-touch buffer, full cash reservation for scale-ins (sensitivities).
import fs from 'node:fs';
import { load12, myBook, myMetrics, sized, T12, R6, key, f } from './lib12.mjs';
const t0 = Date.now(), out = []; const o = (...s) => { for (const x of s) { out.push(x); console.log(x); } };
const L = load12();
o('# R12 skeptic s1: independent simulator, selection and gate inputs', '', `EXAM symbols loaded: ${L.examHit.length}; stocks ${L.stocks.length} (EGX100 ${L.U.symbols.length} + extras ${L.E.symbols.length})`, '');
const ids = ['ONE', ...T12.activeIds()];
const LOG = JSON.parse(fs.readFileSync(new URL('../log.json', import.meta.url))), WF = JSON.parse(fs.readFileSync(new URL('../wf.json', import.meta.url)));
const rec08 = (rows) => rows.filter((r) => r.open >= '2008-01-01' && r.open <= '2026-12-31');
const TOOL = new Map(), MINE = new Map(), FIRE = new Map();
o('## 1. Trade-for-trade parity: my chronological book vs tool runAll12 (all years, combined universe)', '', '| Model | Tool trades | Mine | Tool-only | Mine-only | Fire dates tool / mine / differ | ATR mismatches |', '|---|---|---|---|---|---|---|');
for (const id of ids) {
  const kn = T12.knobsOf(id), st = {};
  const tr = T12.runAll12(L.stocks, kn, { stats: st });
  const vset = new Set(tr.map((r) => r.sym + '|' + r.openIdx));
  const me = myBook(L, kn, { validOracle: (s, i0) => vset.has(s + '|' + i0) });
  TOOL.set(id, tr); MINE.set(id, me.rows); FIRE.set(id, { tool: st.fireDates || [], mine: me.fires });
  const a = new Set(tr.map(key)), b = new Set(me.rows.map(key)), d1 = tr.filter((r) => !b.has(key(r))), d2 = me.rows.filter((r) => !a.has(key(r)));
  const fd = kn.heat ? (() => { const x = new Set(st.fireDates), y = new Set(me.fires); return `${x.size} / ${y.size} / ${[...x].filter((q) => !y.has(q)).length + [...y].filter((q) => !x.has(q)).length}`; })() : '—';
  o(`| ${id} | ${tr.length} | ${me.rows.length} | ${d1.length}${d1.length ? ' e.g. ' + key(d1[0]) : ''} | ${d2.length}${d2.length ? ' e.g. ' + key(d2[0]) : ''} | ${fd} | ${me.stats.atrDiff} |`);
}
o('');
// 3. whole-record metrics vs log.json
o('## 2. Whole-record metrics (2008-2026 signals): my metrics on MY rows vs researcher log.json', '', '| Model | n | WR | med win | med loss | 0-2% | total loss | loss/t | avg loser | net | w/o top5 | streak E/X | sized CAGR / DD (shuffle mean) | max |diff| vs log.json |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
const M = {};
for (const id of ids) {
  const m = myMetrics(rec08(MINE.get(id)), '2008-01-01'); M[id] = m;
  const g = LOG.whole[id].m, cmp = [['n', m.n, g.n], ['wr', m.wr, g.wr], ['medWin', m.medWin, g.medWin], ['medLoss', m.medLoss, g.medLoss], ['loss', m.loss, g.loss], ['net', m.net, g.net], ['top5', m.top5, g.top5], ['avgLoss', m.avgLoss, g.avgLoss], ['share02', m.share02, g.share02], ['streakE', m.streakE, g.streakE], ['streakX', m.streakX, g.streakX], ['cagr', m.sz.cagr, g.shf.cagr], ['dd', m.sz.dd, g.shf.dd]];
  const mx = cmp.reduce((x, [k, a, b]) => (Math.abs(a - b) > x[1] ? [k, Math.abs(a - b)] : x), ['', 0]);
  o(`| ${id} | ${m.n} | ${m.wr.toFixed(2)} | ${f(m.medWin)} | ${f(m.medLoss)} | ${m.share02.toFixed(1)} | ${f(m.loss, 0)} | ${f(m.lossPT, 3)} | ${f(m.avgLoss)} | ${f(m.net, 0)} | ${f(m.top5, 0)} | ${m.streakE}/${m.streakX} | ${m.sz.cagr.toFixed(2)} / ${m.sz.dd.toFixed(2)} | ${mx[0]} ${mx[1].toExponential(1)} |`);
}
o('');
// 4. my selection
o('## 3. My selection rule per test year (protocol text; my rows, my metrics, my sized sim) vs wf.json', '');
const ONE_TR = (Y, id) => MINE.get(id).filter((r) => r.close < `${Y}-01-01`);
let agreeAll = 0, slotDiff = 0, maxScoreDiff = 0; const near = [];
o('| Year | My qualifiers | Tool qualifiers | Slots whose pass/fail differs | max |score diff| (n, WR, medWin, loss, CAGR, DD) | Closest miss (fewest failed rules) |', '|---|---|---|---|---|---|');
for (const Y of R6.YEARS) {
  const cache = new Map(); const sc = (id) => { if (!cache.has(id)) { const rr = ONE_TR(Y, id), m = myMetrics(rr, '2001-01-01', { sim: false }), s = sized(rr, '2001-01-01'); cache.set(id, { ...m, cagr: s.cagr, dd: s.dd }); } return cache.get(id); };
  const one = sc('ONE'), q = [], fails = {};
  for (const id of T12.activeIds()) {
    const s = sc(id), why = [];
    if (!(s.wr >= one.wr)) why.push('WR'); if (!(s.medWin >= one.medWin - 0.5)) why.push('medWin'); if (!(s.streakE <= one.streakE)) why.push('streak');
    if (!(s.loss > one.loss)) why.push('loss'); if (!(s.lossPT >= one.lossPT)) why.push('lossPT'); if (!(s.dd >= one.dd)) why.push('DD'); if (!(s.net >= one.net)) why.push('net');
    if (!(s.cagr > one.cagr)) why.push('CAGR'); if (!T12.neighbours(id).every((x) => sc(x).cagr > one.cagr)) why.push('nb');
    fails[id] = why; if (!why.length) q.push(id);
  }
  const wp = WF.picks.find((p) => p.Y === Y), tq = wp.scores.filter((s) => s.q).map((s) => s.id);
  let dif = 0, msd = 0;
  for (const s of wp.scores) { if (s.slot.startsWith('C2')) continue; const mine = fails[s.id]; if (!mine) continue; if (mine.join('+') !== s.why.join('+')) dif++; const m = sc(s.id);
    for (const [a, b] of [[m.n, s.n], [m.wr, s.wr], [m.medWin, s.medWin], [m.loss, s.loss], [m.cagr, s.cagr], [m.dd, s.dd]]) msd = Math.max(msd, Math.abs(a - b)); }
  slotDiff += dif; maxScoreDiff = Math.max(maxScoreDiff, msd); if (!dif && q.join() === tq.join()) agreeAll++;
  const best = Object.entries(fails).sort((a, b) => a[1].length - b[1].length)[0];
  near.push([Y, best]);
  o(`| ${Y} | ${q.join(', ') || 'none'} | ${tq.join(', ') || 'none'} | ${dif} | ${msd.toExponential(1)} | ${best[0]}: ${best[1].join('+')} |`);
}
o('', `Years where my selection agrees with the tool on every slot's pass/fail and on the qualifier set: ${agreeAll}/19; slot disagreements ${slotDiff}; max score difference ${maxScoreDiff.toExponential(1)}.`, '');
o('2008 forced to ONE: wf.json 2008 entry: ' + JSON.stringify((({ Y, pick, forced, wouldPick }) => ({ Y, pick, forced, wouldPick }))(WF.picks[0])), '');
// failure tally per rule over all years and the rules that alone block each family
const tally = {}; for (const Y of R6.YEARS) { const wp = WF.picks.find((p) => p.Y === Y); for (const s of wp.scores) for (const w of s.why) tally[s.id[0] + ':' + w] = (tally[s.id[0] + ':' + w] || 0) + 1; }
o('Rule failures per family summed over 19 windows (tool wf.json, my selection agrees): ' + Object.entries(tally).sort().map(([k, v]) => `${k} ${v}`).join(', ') + '.', '');
// 5. sensitivities
o('## 4. Sensitivities (whole record 2008-2026; my simulator)', '');
const sens = [];
for (const id of ['D01', 'D02', 'D03', 'D04', 'D05', 'D06']) {
  const me = myBook(L, T12.knobsOf(id), { causal: true }), a = new Set(MINE.get(id).map(key)), b = new Set(me.rows.map(key));
  const m = myMetrics(rec08(me.rows), '2008-01-01');
  sens.push(`- ${id} causal heat count (jump-spanning positions counted until the jump happens): fires ${me.fires.length} vs ${FIRE.get(id).mine.length}; trades differing ${[...a].filter((x) => !b.has(x)).length + [...b].filter((x) => !a.has(x)).length}; WR ${m.wr.toFixed(2)} vs ${M[id].wr.toFixed(2)}, net ${f(m.net, 0)} vs ${f(M[id].net, 0)}, total loss ${f(m.loss, 0)} vs ${f(M[id].loss, 0)}, sized ${m.sz.cagr.toFixed(2)}/${m.sz.dd.toFixed(2)} vs ${M[id].sz.cagr.toFixed(2)}/${M[id].sz.dd.toFixed(2)}.`);
}
for (const id of ['A01', 'A02', 'A03', 'A04', 'A05']) {
  const me = myBook(L, T12.knobsOf(id), { addNextOpen: true }), m = myMetrics(rec08(me.rows), '2008-01-01');
  const full = sized(rec08(MINE.get(id)), '2008-01-01', 20, { depOverride: (r) => r.sc });
  sens.push(`- ${id}: add at the NEXT OPEN instead of the trigger close: WR ${m.wr.toFixed(2)} vs ${M[id].wr.toFixed(2)}, med win ${f(m.medWin)} vs ${f(M[id].medWin)}, net ${f(m.net, 0)} vs ${f(M[id].net, 0)}, total loss ${f(m.loss, 0)} vs ${f(M[id].loss, 0)}. Cash reserved for the full position from entry (header convention): sized ${full.cagr.toFixed(2)}/${full.dd.toFixed(2)} vs code ${M[id].sz.cagr.toFixed(2)}/${M[id].sz.dd.toFixed(2)}.`);
}
for (const id of ['C01', 'C02', 'C03', 'C04', 'C05', 'C06', 'C07', 'C08']) {
  const me = myBook(L, T12.knobsOf(id), { limitBuf: true }), m = myMetrics(rec08(me.rows), '2008-01-01');
  sens.push(`- ${id}: limit needs low <= limit - max(tick, 0.1%): n ${m.n} vs ${M[id].n}, WR ${m.wr.toFixed(2)} vs ${M[id].wr.toFixed(2)}, net ${f(m.net, 0)} vs ${f(M[id].net, 0)}, total loss ${f(m.loss, 0)} vs ${f(M[id].loss, 0)}, loss/t ${f(m.lossPT, 3)} vs ${f(M[id].lossPT, 3)}.`);
}
o(...sens, '');
fs.writeFileSync('C:/Users/PC/AppData/Local/hermes/profiles/egx-skeptic/cache/scratch/r12/s1-metrics.json', JSON.stringify(Object.fromEntries(Object.entries(M).map(([k, m]) => [k, { ...m }]))));
o(`run time ${((Date.now() - t0) / 1000).toFixed(0)} s`);
fs.writeFileSync(new URL('./s1.txt', import.meta.url), out.join('\n') + '\n');
