// Regenerates the F2 parity fixtures (f2-scan.test.mjs) from the research simulator. Not run by the tests: it needs a
// checkout of research/egx-redesign (for rd-breakout.mjs simBk + FINALISTS.F2) and the gitignored data folder.
//
//   node tools/backtest/fixtures/f2/make-fixture.mjs --rd G:/tradingViewIndicator/.worktrees/egx-redesign \
//        --data G:/tradingViewIndicator/data/egx-div [--symbols COMI,ORAS,ABUK,HRHO] [--bars 900]
//
// Each fixture holds the last --bars daily bars of one stock and the trades simBk F2 makes on exactly those bars
// (backtest mode, no jump filter), so the test compares the port with the research code on identical input.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from '../../egx100-common.mjs';
import { loadSymbol, loadMeta } from '../../data.mjs';

const args = parseArgs();
if (!args.rd || !args.data) throw new Error('need --rd <research/egx-redesign checkout> and --data <egx-div>');
const rdDir = path.resolve(args.rd, 'tools', 'backtest');
const { simBk, FINALISTS, mk } = await import(pathToFileURL(path.join(rdDir, 'rd-breakout.mjs')).href);
const { prepBo } = await import(pathToFileURL(path.join(rdDir, 'bo-model.mjs')).href);
const here = path.dirname(fileURLToPath(import.meta.url));
const symbols = String(args.symbols || 'COMI,ORAS,ABUK,HRHO').split(',');
const nBars = +(args.bars || 900);
const meta = loadMeta(args.data);
for (const s of symbols) {
  const bars = loadSymbol(s, args.data).slice(-nBars);
  const mintick = meta[s]?.mintick ?? 0.01;
  const rows = simBk(s, prepBo(bars), mk(FINALISTS.F2.cfg), { mintick });
  const trades = rows.map((r) => ({ open: r.open, close: r.close, pnl: r.pnl, R: r.R, stopAtr: r.stopAtr, bars: r.bars, reason: r.reason, targetHit: r.targetHit }));
  const out = { symbol: s, mintick, source: 'research/egx-redesign rd-breakout.mjs simBk(mk(FINALISTS.F2.cfg))', cfg: FINALISTS.F2.cfg,
    bars: bars.map((b) => [b.date, b.time, b.open, b.high, b.low, b.close, Number.isFinite(b.volume) ? b.volume : null]), trades };
  fs.writeFileSync(path.join(here, `${s}.json`), JSON.stringify(out) + '\n');
  console.log(`${s}: ${bars.length} bars ${bars[0].date}..${bars.at(-1).date}, ${trades.length} trades: ${[...new Set(trades.map((t) => t.reason))].join(', ')}`);
}
