// R9 skeptic s8: build the review's state table (with 🟢/🔴 marks vs the base row of each block) from s2.txt by script.
import fs from 'node:fs';
const T = fs.readFileSync('s2.txt', 'utf8').split(/\r?\n/);
const block = (title) => { const k = T.findLastIndex((l) => l === `### ${title}`); const rows = []; for (let j = k + 4; j < T.length && T[j].startsWith('|'); j++) rows.push(T[j].split('|').slice(1, -1).map((x) => x.trim())); return rows; };
const get = (title, lab) => block(title).find((r) => r[0] === lab || r[0] === `**${lab}**`);
// columns in s2: Model n WR MedWin MedLoss Payoff 0-2 TotalLoss Loss/t Net/t Top5 StreakX StreakE CAGR DD meanR t
const cols = [[1, 0, (x) => (+x).toLocaleString('en-US')], [2, 1], [3, 1, (x) => (+x >= 0 ? '+' : '') + x], [4, 1, (x) => x.replace('-', '−')], [5, 1], [6, -1], [8, 1, (x) => x.replace('-', '−')], [9, 1, (x) => '+' + x], [7, 1, (x) => (+x).toLocaleString('en-US').replace('-', '−')]];
const mk = (v, b, d) => (!d || +v === +b ? '' : (d > 0 ? +v > +b : +v < +b) ? ' 🟢' : ' 🔴');
const line = (set, lab, r, b) => {
  const cells = cols.map(([k, d, f]) => (f ? f(r[k]) : r[k]) + (r === b ? '' : mk(r[k], b[k], d)));
  const st = `${r[11]}${r === b ? '' : mk(r[11], b[11], -1)} / ${r[12]}${r === b ? '' : mk(r[12], b[12], -1)}`, sz = `${r[13]}${r === b ? '' : mk(r[13], b[13], 1)} / ${r[14].replace('-', '−')}${r === b ? '' : mk(r[14], b[14], 1)}`;
  const all = [set, lab, ...cells, st, sz];
  return '| ' + (r === b ? all.map((x, i) => (i === 0 ? x : `**${x}**`)) : all).join(' | ') + ' |';
};
const out = ['| Set | Model | n | WR | Med win | Med loss | Payoff | 0–2% wins | Loss/t | Net/t | Total loss | Streak exit / entry | Sized CAGR / DD |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|'];
const add = (set, title, list) => { const b = get(title, list[0][1]); for (const [lab, id] of list) { const r = id === list[0][1] ? b : get(title, id); out.push(line(set, lab, r, b)); } };
add('2008–26', 'F04L, 2008–2026', [['F04L', 'F04L'], ['B80', 'F:B1-80'], ['B75', 'F:B1-75'], ['B85', 'F:B1-85'], ['W200', 'F:B1-80/w200'], ['W300', 'F:B1-80/w300'], ['ADV', 'F:ADV20-80'], ['ATR', 'F:ATR%-80']]);
add('2008–26', 'F04L vs F:B1-80 at double costs, 2008–2026', [['F04L×2', 'F04L'], ['B80×2', 'F:B1-80']]);
add('2008–19', 'F04L, 2008–2019', [['F04L', 'F04L'], ['B80', 'F:B1-80'], ['ADV', 'F:ADV20-80']]);
add('2020+', 'F04L, 2020+', [['F04L', 'F04L'], ['B80', 'F:B1-80'], ['ADV', 'F:ADV20-80']]);
console.log(out.join('\n'));
