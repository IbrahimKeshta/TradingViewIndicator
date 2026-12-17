// R18 skeptic: truncation and walk-forward facts from the re-run JSON (information).
//   node docs/backtests/r18/skeptic/trunc-cmp.mjs
import fs from 'node:fs';
const S = 'docs/backtests/r18/skeptic/', rd = (f) => JSON.parse(fs.readFileSync(S + f, 'utf8'));
const W = rd('wf-rerun.json'), out = [];
const sc = (p) => JSON.stringify(p.scores.map((s) => [s.id, s.q, s.why, +s.aL.toFixed(9), +s.G.toFixed(9)]));
for (const c of ['2013-12-31', '2019-12-31']) {
  const T = rd(`trunc-${c}.json`); let same = 0, scoreSame = 0;
  for (const p of T.picks) { const f = W.picks.find((x) => x.Y === p.Y); if (f.pick === p.pick) same++; if (sc(f) === sc(p)) scoreSame++; }
  out.push(`cut ${c}: ${T.picks.length} test years (${T.picks[0].Y}-${T.picks.at(-1).Y}); picks identical ${same}/${T.picks.length}; every candidate's qualify flag / reasons / aL / G identical ${scoreSame}/${T.picks.length}`);
}
out.push('', 'Picks: ' + W.picks.map((p) => `${p.Y} ${p.forced ? 'ONE(forced; would ' + p.wouldPick + ')' : p.pick}`).join('; '));
out.push('', 'Years each PICKED model qualified (test year): ' + [...new Set(W.used)].map((id) => `${id}: ${(W.qualYears[id] || []).join(',')}`).join('; '));
const p2 = Object.keys(W.qualYears).filter((id) => !/^r\d+:/.test(id));
out.push('', `Part-2 ids that qualified in any window: ${p2.length ? p2.join(', ') : 'none'}; combos built: ${W.combos.length}`);
// how close part-2 came: per year, part-2 scores failing the fewest tests
const near = W.picks.map((p) => { const a = p.scores.filter((s) => !/^r\d+:/.test(s.id)).sort((x, y) => x.why.length - y.why.length); return `${p.Y} ${a[0].id}(${a[0].why.join('+')})`; });
out.push('', 'Closest part-2 variant per year (fewest failed tests): ' + near.join('; '));
// counts of part-2 failure reasons over all years
const cnt = {}; for (const p of W.picks) for (const s of p.scores) if (!/^r\d+:/.test(s.id)) for (const w of s.why) cnt[w] = (cnt[w] || 0) + 1;
out.push('', 'Part-2 failure reasons summed over 19 windows x 18 variants: ' + JSON.stringify(cnt));
out.push('', `gate: ${JSON.stringify(W.gate)}`, `pt: ${JSON.stringify(W.pt)}`, `yT: ${JSON.stringify(W.yT)}`, `robustBad ${W.robustBad}, pre2018 ${W.pre2018}, cands ${W.cands}`);
out.push('', 'split pre (ONE, PICK) wr: ' + W.split.pre.map((m) => m.wr.toFixed(2)).join(' / ') + '; post: ' + W.split.post.map((m) => m.wr.toFixed(2)).join(' / '));
out.push('doubleCost one/rec: ' + ['wr', 'aL', 'mL', 'L10', 'G', 'netPT', 'mW'].map((k) => `${k} ${W.doubleCost.one[k].toFixed(3)}/${W.doubleCost.rec[k].toFixed(3)}`).join(', '));
out.push('control: ' + (W.ctl ? `beat ${W.ctl.beat}; n mean ${(W.ctl.seeds.reduce((s, x) => s + x.n, 0) / 20).toFixed(0)}; aL ${Math.min(...W.ctl.seeds.map((x) => x.aL)).toFixed(3)}..${Math.max(...W.ctl.seeds.map((x) => x.aL)).toFixed(3)}; G mean ${(W.ctl.seeds.reduce((s, x) => s + x.G, 0) / 20).toFixed(3)}; netPT mean ${(W.ctl.seeds.reduce((s, x) => s + x.netPT, 0) / 20).toFixed(3)}` : 'none'));
// plateau
for (const [id, P] of Object.entries(W.plateau)) out.push(`plateau ${id}: ` + Object.entries(P).map(([k, m]) => `${k} n${m.n} wr${m.wr.toFixed(1)} aL${m.aL.toFixed(2)} G${m.G.toFixed(3)} npt${m.netPT.toFixed(2)} mW${m.mW.toFixed(2)}`).join(' | '));
// per-pick-year: did the pick's own training-window margins exceed noise? (margin of aL over ONE in the window)
out.push('', 'Training-window margins of each pick (aL pick - aL ONE, G pick - G ONE): ' + W.picks.filter((p) => !p.fallback).map((p) => { const s = p.scores.find((x) => x.id === p.pick); return `${p.Y} ${p.pick} ${(s.aL - p.one.aL).toFixed(2)}/${(s.G - p.one.G).toFixed(3)} n${s.n}/${p.one.n}`; }).join('; '));
// log: VS controls (G, netPT) and synthetic
const Lg = rd('log-rerun.json'), m2 = (a, k) => a.reduce((s, x) => s + x[k], 0) / a.length;
out.push('', 'Whole-record part-2 vs matched random control (mean of 20): ' + Object.entries(Lg.ctl).map(([id, c]) => `${id} aL ${Lg.whole[id].m.aL.toFixed(2)} vs ${m2(c.seeds, 'aL').toFixed(2)} (${c.beatA}/20), G ${Lg.whole[id].m.G.toFixed(3)} vs ${m2(c.seeds, 'G').toFixed(3)}, net/t ${Lg.whole[id].m.netPT.toFixed(2)} vs ${m2(c.seeds, 'netPT').toFixed(2)}, n ${Lg.whole[id].m.n} vs ${m2(c.seeds, 'n').toFixed(0)}`).join('\n'));
const Sy = rd('synthetic-rerun.json');
out.push('', 'Synthetic: ' + Object.entries(Sy).map(([id, m]) => `${id} n${m.n} aL ${m.aL.toFixed(2)} G ${m.G.toFixed(3)} npt ${m.netPT.toFixed(2)}` + (m.ctl ? ` | ctl aL ${m.ctl.aL.toFixed(2)} G ${m.ctl.G.toFixed(3)} beat ${m.ctl.beatA}` : '')).join('\n'));
const t = out.join('\n'); fs.writeFileSync(S + 'trunc-cmp.txt', t + '\n'); console.log(t);
