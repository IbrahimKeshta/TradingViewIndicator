// The 2026-11-28 win/loss search, by the protocol in docs/superpowers/plans/2026-11-28-ict-win-loss-search.md.
//
//   node tools/backtest/win-loss-search.mjs --data <egx-div> [--out file.md]                       # stage 1 + 2 + robustness (Tuning only)
//   node tools/backtest/win-loss-search.mjs --data <egx-div> --check '<json overrides>'            # Check, once, the finalist
//   node tools/backtest/win-loss-search.mjs --final-dir <egx-final> --index <egx-div> --final '<json>'   # Final, once
//
// Rows are % of entry as standard-report.mjs (tradePct, jump clean-up); R is the engine's net R (costs on).
import fs from 'node:fs';
import path from 'node:path';
import { runEngine } from './ict-engine.mjs';
import { loadCsv, loadSymbol, loadMeta, loadIndexBars } from './data.mjs';
import { EGX_CFG, UNIVERSE } from './scan-core.mjs';
import { parseArgs } from './egx100-common.mjs';
import { tradePct, jumpDays, spansJump } from './standard-report.mjs';

const SPLIT = '2020-01-01';
export const GRID = [
  ['scaleout', 'bankLegs 1 (bank TP1 only, 2/3 ride)', { bankLegs: 1 }],
  ['scaleout', 'bankLegs 0 (no partials, all rides)', { bankLegs: 0 }],
  ['scaleout', 'scoreRunnerMin 6', { scoreRunnerMin: 6 }],
  ['scaleout', 'scoreRunnerMin 7', { scoreRunnerMin: 7 }],
  ['minTarget', 'min target 1.5R (PB + TR)', { minTargetR: 1.5, trailMinTargetR: 1.5 }],
  ['minTarget', 'min target 2.0R (PB + TR)', { minTargetR: 2.0, trailMinTargetR: 2.0 }],
  ['tpAtr', 'ATR targets k=1.5', { tpAtrMult: 1.5 }],
  ['tpAtr', 'ATR targets k=2', { tpAtrMult: 2 }],
  ['tpAtr', 'ATR targets k=3', { tpAtrMult: 3 }],
  ['trailBuf', 'trail buffer 0.5 ATR', { trailBufferMult: 0.5 }],
  ['trailBuf', 'trail buffer 1.0 ATR', { trailBufferMult: 1.0 }],
  ['trailTier', 'trail tier Internal', { trailTier: 'Internal' }],
  ['runnerAtr', 'runner ATR trail k=3 from TP2', { runnerAtrTrail: 3 }],
  ['runnerAtr', 'runner ATR trail k=4 from TP2', { runnerAtrTrail: 4 }],
  ['runnerAtr', 'runner ATR trail k=6 from TP2', { runnerAtrTrail: 6 }],
  ['invAfterTp', 'no CHoCH exit after TP1', { invalidationAfterTp: 'off' }],
  ['invAfterTp', 'CHoCH exit after TP1 on Major only', { invalidationAfterTp: 'major' }],
  ['be', 'breakeven at +0.75R', { beAtR: 0.75 }],
  ['be', 'breakeven at +1.0R', { beAtR: 1.0 }],
  ['be', 'breakeven at +1.5R', { beAtR: 1.5 }],
  ['trAtr', 'TR chandelier 2.5 ATR', { trailAtrMult: 2.5 }],
  ['trAtr', 'TR chandelier 3 ATR', { trailAtrMult: 3 }],
  ['trLook', 'TR lookback 14', { trailLookback: 14 }],
  ['trLook', 'TR lookback 30', { trailLookback: 30 }],
  ['reentry', 're-entry within 5 bars', { reentryBars: 5 }],
  ['reentry', 're-entry within 10 bars', { reentryBars: 10 }],
  ['reentry', 're-entry within 20 bars', { reentryBars: 20 }],
  ['minRisk', 'min risk 0.75 ATR', { minRiskAtr: 0.75 }],
  ['minRisk', 'min risk 1.25 ATR', { minRiskAtr: 1.25 }],
];

// ---- universe ------------------------------------------------------------------------------------------------------------
export function loadEgx100(dir) {
  const symbols = UNIVERSE.filter((s) => fs.existsSync(path.join(dir, s + '.csv')));
  return { symbols, bars: Object.fromEntries(symbols.map((s) => [s, loadSymbol(s, dir)])), meta: loadMeta(dir), indexBars: loadIndexBars(dir) };
}
const cairoDate = (t) => new Date(t * 1000).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
export function loadFinal(dir, indexDir) {
  const symbols = fs.readdirSync(dir).filter((f) => f.endsWith('_1D.csv')).map((f) => f.slice(0, -7)).sort();
  const metaRaw = JSON.parse(fs.readFileSync(path.join(dir, '_meta.json'), 'utf8'));
  const bars = {}, meta = {};
  for (const s of symbols) {
    bars[s] = loadCsv(path.join(dir, s + '_1D.csv')).map((b) => ({ ...b, date: cairoDate(b.time) }));
    meta[s] = { mintick: metaRaw[s]?.mintick ?? 0.01 };
  }
  return { symbols, bars, meta, indexBars: loadIndexBars(indexDir) };
}

// ---- rows and metrics --------------------------------------------------------------------------------------------------
export function rowsOf(U, cfg, jumps) {
  const rows = [];
  for (const s of U.symbols) {
    const res = runEngine(U.bars[s], cfg, { symbol: s, mintick: U.meta[s]?.mintick ?? 0.01, indexBars: U.indexBars });
    for (const t of res.trades) {
      const r = { sym: s, open: t.openDate, close: t.closeDate, pnl: tradePct(t), R: t.r, model: t.model };
      if (!spansJump(jumps, r)) rows.push(r);
    }
  }
  return rows;
}
export function m(rows) {
  let win = 0, loss = 0, nw = 0, R = 0;
  for (const r of rows) { R += r.R; if (r.pnl > 0) { win += r.pnl; nw++; } else loss += r.pnl; }
  const n = rows.length, nl = n - nw;
  const aw = nw ? win / nw : 0, al = nl ? loss / nl : 0;
  return { n, wr: n ? 100 * nw / n : 0, pf: loss ? win / -loss : 99, net: win + loss, aw, al, wl: al ? aw / -al : 99, r: n ? R / n : 0, totR: R };
}
export const passes = (c, ref) => c.wl > ref.wl && c.r > ref.r && c.pf > ref.pf && c.n >= 0.95 * ref.n;
const why = (c, ref) => [c.wl > ref.wl ? '' : 'W/L', c.r > ref.r ? '' : 'R', c.pf > ref.pf ? '' : 'PF', c.n >= 0.95 * ref.n ? '' : 'n'].filter(Boolean).join(', ');
const f2 = (x) => x.toFixed(2), f3 = (x) => x.toFixed(3), sg = (x, d = 2) => (x >= 0 ? '+' : '') + x.toFixed(d);
const rowCells = (x, ref) => [x.n, x.wr.toFixed(1), f2(x.pf), sg(x.aw), sg(x.al), f2(x.wl), f3(x.r), Math.round(x.net).toLocaleString('en-US'),
  ref ? sg(x.wl - ref.wl) : '', ref ? sg(x.r - ref.r, 3) : ''];
const HEAD = ['Trades', 'WR %', 'PF', 'Avg win %', 'Avg loss %', 'Win/Loss', 'R/trade', 'Net %', 'ΔW/L', 'ΔR'];

function robust(rowsC, rowsB) {
  const per = (rows) => { const o = {}; for (const r of rows) o[r.sym] = (o[r.sym] || 0) + r.R; return o; };
  const a = per(rowsC), b = per(rowsB);
  let top = null, best = -Infinity;
  for (const s of new Set([...Object.keys(a), ...Object.keys(b)])) { const g = (a[s] || 0) - (b[s] || 0); if (g > best) { best = g; top = s; } }
  const mc = m(rowsC.filter((r) => r.sym !== top)), mb = m(rowsB.filter((r) => r.sym !== top));
  return { top, gain: mc.r - mb.r, ok: mc.r - mb.r > 0 };
}

function main() {
  const args = parseArgs();
  const L = [], o = (...s) => L.push(...(s.length ? s : ['']));
  const tbl = (head, rows) => { o('| ' + head.join(' | ') + ' |', '|' + head.map(() => '---').join('|') + '|'); for (const r of rows) o('| ' + r.join(' | ') + ' |'); o(); };
  const base = EGX_CFG(true);

  if (args.final) {
    const over = JSON.parse(args.final);
    const U = loadFinal(path.resolve(args['final-dir']), path.resolve(args.index));
    const J = jumpDays(U);
    const rb = rowsOf(U, base, J), rc = rowsOf(U, { ...base, ...over }, J);
    const mb = m(rb), mc = m(rc);
    o(`## Final (${U.symbols.length} stocks outside EGX100, full history, run once)`, '', `Finalist: \`${JSON.stringify(over)}\``, '');
    tbl(['Config', ...HEAD], [['current', ...rowCells(mb)], ['finalist', ...rowCells(mc, mb)]]);
    o(`**Final: ${passes(mc, mb) ? 'PASS' : 'FAIL (' + why(mc, mb) + ')'}**`);
  } else {
    const U = loadEgx100(path.resolve(args.data));
    const J = jumpDays(U);
    const tune = (rows) => rows.filter((r) => r.open < SPLIT), chk = (rows) => rows.filter((r) => r.open >= SPLIT);
    if (args.check) {
      const over = JSON.parse(args.check);
      const rb = chk(rowsOf(U, base, J)), rc = chk(rowsOf(U, { ...base, ...over }, J));
      const mb = m(rb), mc = m(rc);
      o(`## Check (EGX100, trades opened ${SPLIT} onward, run once)`, '', `Finalist: \`${JSON.stringify(over)}\``, '');
      tbl(['Config', ...HEAD], [['current', ...rowCells(mb)], ['finalist', ...rowCells(mc, mb)]]);
      o(`**Check: ${passes(mc, mb) ? 'PASS' : 'FAIL (' + why(mc, mb) + ')'}**`);
    } else {
      const cache = new Map();
      const run = (over) => { const k = JSON.stringify(over); if (!cache.has(k)) cache.set(k, tune(rowsOf(U, { ...base, ...over }, J))); return cache.get(k); };
      const rb = run({}), mb = m(rb);
      o(`## Stage 1 (Tuning: EGX100, trades opened before ${SPLIT})`, '');
      const res = GRID.map(([fam, label, over]) => { const x = m(run(over)); return { fam, label, over, x, pass: passes(x, mb) }; });
      tbl(['Candidate', 'Family', ...HEAD, 'Pass'], [['**current**', '', ...rowCells(mb), ''],
        ...res.map((c) => [c.label, c.fam, ...rowCells(c.x, mb), c.pass ? '**PASS**' : 'fail: ' + why(c.x, mb)])]);
      const ranked = res.filter((c) => c.pass).sort((a, b) => (b.x.wl - mb.wl) - (a.x.wl - mb.wl));
      o('## Stage 2 (combination, Tuning)', '');
      if (!ranked.length) { o('No stage-1 passer: the answer is "no change".'); }
      let finalist = null;
      for (let tryNo = 0; tryNo < Math.min(3, ranked.length) && !finalist; tryNo++) {
        let combo = { ...ranked[tryNo].over }, fams = new Set([ranked[tryNo].fam]);
        o(`### Try ${tryNo + 1}: start from "${ranked[tryNo].label}"`, '');
        const steps = [['start: ' + ranked[tryNo].label, ...rowCells(m(run(combo)), mb), '']];
        for (const c of ranked) {
          if (fams.has(c.fam)) continue;
          const cand = { ...combo, ...c.over }, mc = m(run(cand)), mp = m(run(combo));
          const ok = passes(mc, mp);
          steps.push([(ok ? 'add ' : 'skip ') + c.label, ...rowCells(mc, mb), ok ? 'kept' : 'dropped: ' + why(mc, mp)]);
          if (ok) { combo = cand; fams.add(c.fam); }
        }
        tbl(['Step', ...HEAD, 'Result'], steps);
        const rob = robust(run(combo), rb);
        o(`Combination: \`${JSON.stringify(combo)}\`. Robustness: without ${rob.top} (largest total-R gain) the R/trade gain is ${sg(rob.gain, 3)}: ${rob.ok ? 'holds' : 'FAILS'}.`, '');
        if (rob.ok) finalist = combo;
      }
      if (finalist) o(`**Finalist:** \`${JSON.stringify(finalist)}\``);
      else if (ranked.length) o('No combination passed robustness in three tries: the answer is "no change".');
    }
  }
  const text = L.join('\n');
  if (args.out) fs.writeFileSync(args.out, text + '\n');
  process.stdout.write(text + '\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))) main();
