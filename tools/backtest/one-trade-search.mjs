// One script, one trade: by docs/superpowers/plans/2026-11-28-one-trade-model-search.md.
//
//   node tools/backtest/one-trade-search.mjs --data <egx-div> [--out f.md]                                  # search (cut 2019-12-31)
//   node tools/backtest/one-trade-search.mjs --data <egx-div> --final-dir <egx-final> --check '<json>' [--out f.md]   # once
import fs from 'node:fs';
import path from 'node:path';
import { EGX_CFG } from './scan-core.mjs';
import { parseArgs } from './egx100-common.mjs';
import { loadEgx100, loadFinal, rowsOf } from './win-loss-search.mjs';
import { universe, boContext, boRows } from './bo-v2-search.mjs';
import { met } from './breakout-oneshot.mjs';

const CUT = '2019-12-31', SPLIT = '2015-01-01';
const MODES = ['BO', 'BO|PB', 'BO|PB|TR', 'BO+conf', 'conf2'];
export const GRID = [];
for (const mode of MODES) for (const bank of [0.5, 1 / 3]) for (const tAtr of [2, 3]) for (const trail of ['sma20', 'sma50', 'chand3']) for (const pyramid of [false, 'inside']) {
  GRID.push({ mode, bank, tAtr, trail, pyramid });
}
const label = (c) => `${c.mode}, bank ${c.bank === 0.5 ? '1/2' : '1/3'} at +${c.tAtr} ATR, ${c.trail}${c.pyramid ? ', add' : ''}`;
export const qualifies = (c, ict) => c.wr >= 60 && c.net > ict.net && c.pf > ict.pf && c.loss > ict.loss && c.n >= 0.5 * ict.n;
const why = (c, ict) => [c.wr >= 60 ? '' : 'WR', c.net > ict.net ? '' : 'net', c.pf > ict.pf ? '' : 'PF', c.loss > ict.loss ? '' : 'loss', c.n >= 0.5 * ict.n ? '' : 'n'].filter(Boolean).join(',');
const cells = (x) => [x.n, x.wr.toFixed(1) + '%', x.pf.toFixed(2), Math.round(x.loss).toLocaleString('en-US') + '%', (x.net >= 0 ? '+' : '') + Math.round(x.net).toLocaleString('en-US') + '%'];

function main() {
  const args = parseArgs();
  const L = [], o = (...s) => L.push(...(s.length ? s : ['']));
  const U = loadEgx100(path.resolve(args.data));
  if (args.check) {
    const over = JSON.parse(args.check);
    o('## Check (second look, run once)', '', `Pick: \`${JSON.stringify(over)}\` (${label({ bank: 0.5, tAtr: 2, trail: 'sma20', pyramid: false, ...over })})`, '');
    const sets = [
      ['(a) EGX100, trades opened 2020 onward', universe(U, null), (r) => r.open >= '2020-01-01'],
      ['(b) 60 stocks outside EGX100, full history', loadFinal(path.resolve(args['final-dir']), path.resolve(args.data)), () => true],
    ];
    for (const [name, S, keep] of sets) {
      const X = boContext(S), ict = met(rowsOf(S, EGX_CFG(true), X.jumps).filter(keep)), x = met(boRows(S, X, over).filter(keep));
      o(`### ${name}`, '', '| Model | Trades | Win rate | PF | Total loss | Net | Net/trade |', '|---|---|---|---|---|---|---|');
      o(`| current ICT (PB + TR, two slots) | ${cells(ict).join(' | ')} | ${(ict.net / ict.n).toFixed(2)}% |`);
      o(`| **one-trade pick** | ${cells(x).join(' | ')} | ${(x.net / x.n).toFixed(2)}% |`, '');
      o(`**${qualifies(x, ict) ? 'PASS' : 'FAIL (' + why(x, ict) + ')'}**`, '');
    }
  } else {
    const S = universe(U, CUT), X = boContext(S);
    const ictRows = rowsOf(S, EGX_CFG(true), X.jumps);
    const it = met(ictRows.filter((r) => r.open < SPLIT)), iv = met(ictRows.filter((r) => r.open >= SPLIT));
    const res = GRID.map((c) => {
      const rs = boRows(S, X, c), t = met(rs.filter((r) => r.open < SPLIT)), v = met(rs.filter((r) => r.open >= SPLIT));
      return { c, t, v, ok: qualifies(t, it) && qualifies(v, iv), score: Math.min(t.net / it.net, v.net / iv.net) };
    });
    o(`## Search (bars cut at ${CUT}; TUNE 2001-14 | VAL 2015-19), ${GRID.length} configurations`, '');
    o('| Config | TUNE trades | WR | PF | Total loss | Net | VAL trades | WR | PF | Total loss | Net | min net ÷ ICT | Qualifies |', '|' + '---|'.repeat(13));
    o(`| **current ICT (PB + TR)** | ${cells(it).join(' | ')} | ${cells(iv).join(' | ')} | 1.00 | |`);
    const sorted = [...res].sort((a, b) => b.score - a.score);
    for (const r of sorted) o(`| ${label(r.c)} | ${cells(r.t).join(' | ')} | ${cells(r.v).join(' | ')} | ${r.score.toFixed(2)} | ${r.ok ? '**yes**' : 'no: ' + [why(r.t, it) && 'T ' + why(r.t, it), why(r.v, iv) && 'V ' + why(r.v, iv)].filter(Boolean).join('; ')} |`);
    o();
    const q = sorted.filter((r) => r.ok);
    o(`Qualifiers: ${q.length} of ${GRID.length}.`, '');
    if (q.length) o(`**Pick:** \`${JSON.stringify(q[0].c)}\` (${label(q[0].c)})`);
    else o('No qualifier: no pick.');
  }
  const text = L.join('\n');
  if (args.out) fs.writeFileSync(args.out, text + '\n');
  process.stdout.write(text + '\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))) main();
