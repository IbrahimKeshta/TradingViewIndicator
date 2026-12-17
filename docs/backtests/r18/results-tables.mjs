// Generates the compact tables of docs/backtests/2026-12-16-r18-results.md from the committed raw JSON outputs (no hand-typed numbers).
//   node docs/backtests/r18/results-tables.mjs > docs/backtests/r18/results-tables.md
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const D = path.dirname(fileURLToPath(import.meta.url)), J = (f) => JSON.parse(fs.readFileSync(path.join(D, f), 'utf8'));
const R = J('rescore.json'), G = J('log.json'), W = J('wf.json'), S = J('synthetic.json');
const out = [], o = (...s) => out.push(...s);
const sg = (x, d = 2) => (Number.isFinite(x) ? (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(d) : '—');
const fi = (x) => Math.round(x).toLocaleString('en-US');
const mark = (v, b, dir) => { const x = +v.toFixed(6), y = +b.toFixed(6); return !dir || x === y ? '' : (dir > 0 ? x > y : x < y) ? ' 🟢' : ' 🔴'; };
// lens columns: [header, key, fmt, dir]
const C1 = [['Trades', 'n', (x) => fi(x), 0], ['WR', 'wr', (x) => x.toFixed(1) + '%', 1], ['mW', 'mW', (x) => sg(x) + '%', 1], ['mL', 'mL', (x) => sg(x) + '%', 1], ['Payoff', 'payoff', (x) => x.toFixed(2), 1],
  ['aL', 'aL', (x) => sg(x) + '%', 1], ['0–2%', 'share02', (x) => x.toFixed(1) + '%', -1], ['L10', 'L10', (x) => x.toFixed(1) + '%', -1], ['Worst', 'worst', (x) => sg(x, 1) + '%', 1]];
const C2 = [['Total loss', 'loss', (x) => sg(x, 0) + '%', 1], ['Net', 'net', (x) => sg(x, 0) + '%', 1], ['Net/t', 'netPT', (x) => sg(x) + '%', 1], ['Net w/o top 5%', 'top5', (x) => sg(x, 0) + '%', 1], ['PF', 'pf', (x) => x.toFixed(2), 1],
  ['G×100', 'G', (x) => sg(x, 3), 1], ['STK entry', 'ssE', (x) => x.toFixed(1), -1], ['STK exit', 'ssX', (x) => x.toFixed(1), -1], ['Sized CAGR', 'cagr', (x) => x.toFixed(2) + '%', 1], ['Sized DD', 'dd', (x) => x.toFixed(1) + '%', 1]];
function table(rows, cols) {
  const b = rows[0][1];
  o(`| Model | ${cols.map((c) => c[0]).join(' | ')} |`, '|' + '---|'.repeat(cols.length + 1));
  rows.forEach(([lab, m], k) => o(`| ${k ? lab : `**${lab}**`} | ${cols.map(([, f, fmt, dir]) => (Number.isFinite(m[f]) ? (k ? fmt(m[f]) + mark(m[f], b[f], dir) : `**${fmt(m[f])}**`) : '—')).join(' | ')} |`));
  o('');
}
// 1. gate set
o('### T1. Gate set: walk-forward record 2008–2026 (ONE bold; PICK = walk-forward record; F-04L = reference, no selection)', '');
const gl = [['ONE', W.one], ['PICK', W.rec], ['F-04L', W.f04l]];
table(gl, C1); table(gl, C2);
o('### T2. By period (item 5)', '');
for (const [k, lab] of [['pre', 'opened 2008–2019'], ['post', 'opened 2020–2026']]) { o(`${lab}:`, ''); table([['ONE', W.split[k][0]], ['PICK', W.split[k][1]]], C1.concat([['G×100', 'G', (x) => sg(x, 3), 1], ['Net/t', 'netPT', (x) => sg(x) + '%', 1]])); }
o('### T3. Double costs (0.60% commission, 2× slippage, same picks)', '');
table([['ONE', W.doubleCost.one], ['PICK', W.doubleCost.rec]], C1.concat([['G×100', 'G', (x) => sg(x, 3), 1], ['Net/t', 'netPT', (x) => sg(x) + '%', 1]]));
// 2. whole-record per variant (hindsight)
o('### T4. Part 2, whole record per variant (HINDSIGHT, information), ranked by aL', '');
const ids2 = Object.keys(G.whole).filter((x) => x !== 'ONE').sort((a, b) => G.whole[b].m.aL - G.whole[a].m.aL);
table([['ONE', G.whole.ONE.m], ...ids2.map((id) => [id, G.whole[id].m])], C1);
table([['ONE', G.whole.ONE.m], ...ids2.map((id) => [id, G.whole[id].m])], C2);
o('### T5. Part 1, whole record: the 15 smallest average losers among rows with WR ≥ 58% (HINDSIGHT, information)', '');
const ids1 = Object.keys(R.M).filter((x) => x !== 'ONE' && R.M[x].wr >= 58).sort((a, b) => R.M[b].aL - R.M[a].aL).slice(0, 15);
table([['ONE', R.M.ONE], ...ids1.map((id) => [id, R.M[id]])], C1);
table([['ONE', R.M.ONE], ...ids1.map((id) => [id, R.M[id]])], C2);
// 3. win-size audit per family
o('### T6. Win-size audit per family (whole record, hindsight; part 1 by round, part 2 by family)', '', '| Family | Variants | mW range | mW ≥ ONE − 1 | mW ≥ |mL| | Payoff range | 0–2% range | 0–2% ≤ ONE | WR range | WR ≥ 58% | aL range | aL < ONE |', '|---|---|---|---|---|---|---|---|---|---|---|---|');
const all = { ...R.M, ...Object.fromEntries(ids2.map((id) => [id, G.whole[id].m])) }, one = R.M.ONE;
const famOf = (id) => (/^r\d+:/.test(id) ? id.split(':')[0] : id.slice(0, 2) === 'VS' || id.slice(0, 2) === 'VK' ? 'VC' : id.split('-')[0]);
const rg = (a, f, d = 1) => `${Math.min(...a.map(f)).toFixed(d)} … ${Math.max(...a.map(f)).toFixed(d)}`;
for (const f of ['r7', 'r10', 'r11', 'r12', 'r13', 'r14', 'r17', 'TT', 'MA', 'VC', 'PA']) {
  const a = Object.keys(all).filter((id) => id !== 'ONE' && famOf(id) === f).map((id) => all[id]); if (!a.length) continue;
  o(`| ${f} | ${a.length} | ${rg(a, (m) => m.mW, 2)}% | ${a.filter((m) => m.mW >= one.mW - 1).length}/${a.length} | ${a.filter((m) => m.mW >= Math.abs(m.mL)).length}/${a.length} | ${rg(a, (m) => m.payoff, 2)} | ${rg(a, (m) => m.share02)}% | ${a.filter((m) => m.share02 <= one.share02).length}/${a.length} | ${rg(a, (m) => m.wr)}% | ${a.filter((m) => m.wr >= 58).length}/${a.length} | ${rg(a, (m) => m.aL, 2)}% | ${a.filter((m) => m.aL > one.aL).length}/${a.length} |`);
}
o(`| ONE | 1 | ${one.mW.toFixed(2)}% | — | ${one.mW >= Math.abs(one.mL) ? 'yes' : 'no'} | ${one.payoff.toFixed(2)} | ${one.share02.toFixed(1)}% | — | ${one.wr.toFixed(1)}% | — | ${one.aL.toFixed(2)}% | — |`, '');
// 4. picks
o('### T7. Picks per test year', '', '| Year | Pick | Qualifying candidates |', '|---|---|---|');
for (const p of W.picks) o(`| ${p.Y} | ${p.forced ? `ONE (forced; rule: ${p.wouldPick})` : p.pick} | ${p.scores.filter((s) => s.q).length} / ${p.scores.length} |`);
o('', `Part-2 qualifiers in any training window: ${[...new Set(W.picks.flatMap((p) => p.scores.filter((s) => s.q && !/^r\d+:/.test(s.id)).map((s) => s.id)))].join(', ') || 'none'}.`, '');
// 5. synthetic
o('### T8. Synthetic noise (shuffled EGX100 bars)', '', '| Model | Trades | WR | aL | G×100 | Net/t | Control aL | Beats aL |', '|---|---|---|---|---|---|---|---|');
for (const [id, m] of Object.entries(S)) o(`| ${id} | ${fi(m.n)} | ${m.wr.toFixed(1)}% | ${sg(m.aL)}% | ${sg(m.G, 3)} | ${sg(m.netPT)}% | ${m.ctl ? sg(m.ctl.aL) + '%' : '—'} | ${m.ctl ? m.ctl.beatA + '/20' : '—'} |`);
o('');
process.stdout.write(out.join('\n') + '\n');
