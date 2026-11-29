// BO v2 search, by docs/superpowers/plans/2026-11-28-bo-v2-search.md.
//
//   node tools/backtest/bo-v2-search.mjs --data <egx-div> --verify            # base = BO F2b (pre-2020 and full history)
//   node tools/backtest/bo-v2-search.mjs --data <egx-div> [--out f.md]        # stage 1 + 2 on bars cut at 2019-12-31
//   node tools/backtest/bo-v2-search.mjs --data <egx-div> --final-dir <egx-final> --check '<json>' [--out f.md]   # once
import fs from 'node:fs';
import path from 'node:path';
import { runEngine } from './ict-engine.mjs';
import { cutBars } from './data.mjs';
import { EGX_CFG } from './scan-core.mjs';
import { parseArgs } from './egx100-common.mjs';
import { jumpDays, spansJump } from './standard-report.mjs';
import { loadEgx100, loadFinal, rowsOf } from './win-loss-search.mjs';
import { runBo, prepBo } from './bo-model.mjs';
import { met, verdict } from './breakout-oneshot.mjs';

const CUT = '2019-12-31', SPLIT = '2015-01-01';
export const GRID = [
  ['rearm', 're-arm: any close above the 120-day high while flat', { rearm: true }],
  ['ictNear', 'ICT entries within 5% of the 120-day high', { ictNear: 0.05 }],
  ['ictNear', 'ICT entries within 10% of the 120-day high', { ictNear: 0.10 }],
  ['contin', 'continuation: pullback to SMA20 in a breakout trend', { contin: true }],
  ['trail', 'second half trails SMA50', { trail: 'sma50' }],
  ['trail', 'second half trails 3-ATR chandelier', { trail: 'chand3' }],
  ['bank', 'bank a third at +2 ATR', { bank: 1 / 3 }],
  ['pyramid', 'add one unit on a 20-day high after the target', { pyramid: true }],
  ['regime', 'regime: no entries while EGX30 < SMA200', { regime: 'block' }],
  ['regime', 'regime "gems": in bear markets only leaders (above own SMA200, RS60 >= +10 pts)', { regime: 'gems' }],
  ['squeeze', 'volatility squeeze in the last 10 bars', { squeeze: true }],
  ['baseStop', 'stop under the 10-bar base (between 1 and 3 ATR)', { baseStop: true }],
  ['rs', 'relative strength: 60-day return above EGX30', { rs: true }],
  ['obv', 'OBV at a 120-bar high', { obv: true }],
  ['trsi', 'triple RSI 5/14/21 > 50 and stacked', { trsi: true }],
];

export function universe(U, cut) {
  const bars = cut ? Object.fromEntries(U.symbols.map((s) => [s, cutBars(U.bars[s], { endDate: cut })])) : U.bars;
  const indexBars = cut ? Object.fromEntries(Object.entries(U.indexBars).map(([k, b]) => [k, cutBars(b, { endDate: cut })])) : U.indexBars;
  const symbols = U.symbols.filter((s) => bars[s].length > 0);
  if (cut) for (const s of symbols) if (bars[s].at(-1).date > cut) throw new Error('cut failed ' + s);
  return { ...U, symbols, bars, indexBars };
}
export function boContext(S) {
  const ict = {}, prep = {};
  for (const s of S.symbols) {
    const res = runEngine(S.bars[s], EGX_CFG(true), { symbol: s, mintick: S.meta[s]?.mintick ?? 0.01, indexBars: S.indexBars });
    const longs = res.opens.filter((o) => o.side === 'long');
    ict[s] = { all: new Set(longs.map((o) => o.bar)), PB: new Set(longs.filter((o) => o.model === 'PB').map((o) => o.bar)), TR: new Set(longs.filter((o) => o.model === 'TR').map((o) => o.bar)) };
    prep[s] = prepBo(S.bars[s], S.indexBars);
  }
  return { ict, prep, jumps: jumpDays(S) };
}
export function boRows(S, X, cfg) {
  const rows = [];
  for (const s of S.symbols) for (const r of runBo(s, S.bars[s], cfg, { indexBars: S.indexBars, ictOpens: X.ict[s], prep: X.prep[s] })) if (!spansJump(X.jumps, r)) rows.push(r);
  return rows;
}
const keeper = (c, b) => c.wr >= 70 && c.net > b.net && c.pf >= 0.95 * b.pf;
const whyNot = (c, b) => [c.wr >= 70 ? '' : 'WR', c.net > b.net ? '' : 'net', c.pf >= 0.95 * b.pf ? '' : 'PF'].filter(Boolean).join(', ');
const cells = (x) => [x.n, x.wr.toFixed(1) + '%', x.pf.toFixed(2), Math.round(x.loss).toLocaleString('en-US') + '%', '+' + Math.round(x.net).toLocaleString('en-US') + '%', (x.net / (x.n || 1)).toFixed(2) + '%'];

function main() {
  const args = parseArgs();
  const L = [], o = (...s) => L.push(...(s.length ? s : ['']));
  const U = loadEgx100(path.resolve(args.data));

  if (args.verify) {
    const S = universe(U, CUT), X = boContext(S), rs = boRows(S, X, {});
    const t = met(rs.filter((r) => r.open < SPLIT)), v = met(rs.filter((r) => r.open >= SPLIT));
    console.log(`base pre-2020: 2001-14 ${t.n} / ${t.wr.toFixed(1)}% / ${Math.round(t.net)}  2015-19 ${v.n} / ${v.wr.toFixed(1)}% / ${Math.round(v.net)}  (research F2b: 900 / 74.4% / 5535, 448 / 69.9% / 1729)`);
    const F = universe(U, null), XF = boContext(F), f = met(boRows(F, XF, {}));
    console.log(`base full history: ${f.n} / ${f.wr.toFixed(1)}% / ${Math.round(f.net)}  (breakout-oneshot F2b: 2503 / 73.2% / 14148)`);
    return;
  }

  if (args.check) {
    const over = JSON.parse(args.check);
    const sets = [
      ['(a) EGX100, trades opened 2020 onward', universe(U, null), (r) => r.open >= '2020-01-01'],
      ['(b) 60 stocks outside EGX100, full history', loadFinal(path.resolve(args['final-dir']), path.resolve(args.data)), () => true],
    ];
    o('## Check (second look, run once)', '', `Finalist: \`${JSON.stringify(over)}\``, '');
    for (const [name, S, keep] of sets) {
      const X = boContext(S);
      const cur = met(rowsOf(S, EGX_CFG(true), X.jumps).filter(keep));
      const base = met(boRows(S, X, {}).filter(keep)), fin = met(boRows(S, X, over).filter(keep));
      o(`### ${name}`, '', '| Model | Trades | Win rate | PF | Total loss | Net | Net/trade | Verdict vs ICT |', '|---|---|---|---|---|---|---|---|');
      o(`| current ICT | ${cells(cur).join(' | ')} | |`);
      o(`| BO F2b (v1) | ${cells(base).join(' | ')} | ${verdict(base, cur)} |`);
      o(`| **BO v2 finalist** | ${cells(fin).join(' | ')} | **${verdict(fin, cur)}** |`, '');
    }
  } else {
    const S = universe(U, CUT), X = boContext(S);
    const cache = new Map();
    const run = (over) => { const k = JSON.stringify(over); if (!cache.has(k)) { const rs = boRows(S, X, over); cache.set(k, [met(rs.filter((r) => r.open < SPLIT)), met(rs.filter((r) => r.open >= SPLIT)), rs]); } return cache.get(k); };
    const [bt, bv] = run({});
    o('## Stage 1 (bars cut at 2019-12-31; TUNE 2001-14 | VAL 2015-19)', '');
    o('| Candidate | Family | TUNE trades | WR | PF | Total loss | Net | Net/trade | VAL trades | WR | PF | Total loss | Net | Net/trade | Keeper |', '|' + '---|'.repeat(15));
    o(`| **BO F2b (base)** | | ${cells(bt).join(' | ')} | ${cells(bv).join(' | ')} | |`);
    const res = GRID.map(([fam, label, over]) => { const [t, v] = run(over); const ok = keeper(t, bt) && keeper(v, bv); return { fam, label, over, t, v, ok, gain: t.net - bt.net + v.net - bv.net }; });
    for (const c of res) o(`| ${c.label} | ${c.fam} | ${cells(c.t).join(' | ')} | ${cells(c.v).join(' | ')} | ${c.ok ? '**yes**' : 'no: ' + [whyNot(c.t, bt) && 'TUNE ' + whyNot(c.t, bt), whyNot(c.v, bv) && 'VAL ' + whyNot(c.v, bv)].filter(Boolean).join('; ')} |`);
    o();
    // information: BO base trades by market regime (the "hidden gems" question)
    const [, , baseRows] = run({});
    const bear = baseRows.filter((r) => { const p = X.prep[r.sym], i = S.bars[r.sym].findIndex((b) => b.date === r.open); return p.ixC[i] < p.ixS[i]; });
    const bull = baseRows.filter((r) => !bear.includes(r));
    o('Information: BO F2b trades by market regime at entry (EGX30 vs its SMA200), pre-2020', '', '| Regime | Trades | Win rate | PF | Total loss | Net | Net/trade |', '|---|---|---|---|---|---|---|');
    o(`| EGX30 above SMA200 | ${cells(met(bull)).join(' | ')} |`, `| EGX30 below SMA200 | ${cells(met(bear)).join(' | ')} |`, '');
    o('## Stage 2 (combination)', '');
    const ranked = res.filter((c) => c.ok).sort((a, b) => b.gain - a.gain);
    let combo = {};
    if (!ranked.length) o('No keeper: the finalist is BO F2b.');
    else {
      combo = { ...ranked[0].over }; const fams = new Set([ranked[0].fam]);
      const steps = [['start: ' + ranked[0].label, ...cells(run(combo)[0]), ...cells(run(combo)[1]), '']];
      for (const c of ranked.slice(1)) {
        if (fams.has(c.fam)) continue;
        const cand = { ...combo, ...c.over }, [pt, pv] = run(combo), [nt, nv] = run(cand);
        const ok = keeper(nt, pt) && keeper(nv, pv);
        steps.push([(ok ? 'add ' : 'skip ') + c.label, ...cells(nt), ...cells(nv), ok ? 'kept' : 'dropped: ' + [whyNot(nt, pt) && 'TUNE ' + whyNot(nt, pt), whyNot(nv, pv) && 'VAL ' + whyNot(nv, pv)].filter(Boolean).join('; ')]);
        if (ok) { combo = cand; fams.add(c.fam); }
      }
      o('| Step | TUNE trades | WR | PF | Total loss | Net | Net/trade | VAL trades | WR | PF | Total loss | Net | Net/trade | Result |', '|' + '---|'.repeat(14));
      for (const s of steps) o('| ' + s.join(' | ') + ' |');
      o();
    }
    o(`**Finalist:** \`${JSON.stringify(combo)}\``);
  }
  const text = L.join('\n');
  if (args.out) fs.writeFileSync(args.out, text + '\n');
  process.stdout.write(text + '\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))) main();
