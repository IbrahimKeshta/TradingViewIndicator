// Run the Node port of Smart Confluence v03.22 (sc-engine.mjs) on every stock in data/egx-div. Writes out/scport_rows.json
// in the comparison format of convert.py (sym, open, close, pnl, held, reason, trig, type, nopen, entry_i, exit_i, ...).
//   pnl       = net % of the first buy: size x (first buy - 0.30 + Profit Ladder adds after fees)  (his backtest's convention)
//   pnlFirst  = gross % of the first buy only (what the Pine trade label shows)
//   nopen     = pnl with the entry at the next bar's open instead of the signal close
// Usage: node run_port.mjs [--from-last N]   (N = TradingView calc window; default full history)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runSc } from './sc-engine.mjs';
import { loadSymbol, loadCsv, loadMeta } from '../../data.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DATA = process.env.EGX_DATA || 'G:/tradingViewIndicator/data/egx-div';
const OUT = path.join(HERE, 'out'); fs.mkdirSync(OUT, { recursive: true });
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
const lastN = arg('--from-last') ? +arg('--from-last') : 0;
const only = arg('--sym');
const randSeed = arg('--rand') ? +arg('--rand') : 0;
const lockFill = process.argv.includes('--gap-fill') ? 'gap' : undefined;   // information: armed lock fills at the open on a gap under the floor   // control: random entries (2% of flat bars), same exits
const index = loadCsv(path.join(DATA, '_EGX70EWI.csv'));
const meta = loadMeta(DATA);
const syms = only ? [only] : fs.readdirSync(DATA).filter((f) => f.endsWith('.csv') && !f.startsWith('_')).map((f) => f.slice(0, -4));
const rows = [], open = [];
for (const s of syms) {
  const bars = loadSymbol(s, DATA);
  if (bars.length < 120) continue;
  const fromBar = lastN && bars.length > lastN ? bars.length - lastN : 0;
  const r = runSc(s, bars, { index, mintick: meta[s]?.mintick || 0.01, fromBar, rand: randSeed ? { p: 0.02, seed: randSeed } : undefined, lockFill });
  for (const t of r.trades) {
    const nx = bars[t.entryIdx + 1];
    const nopen = nx ? t.size * ((1 + (t.pnl / t.size + 0.3) / 100) * t.entry / nx.open * 100 - 100 - 0.3) : t.pnl;
    const pnl1 = t.size * (t.pnlFirst - 0.3);
    const nopen1 = nx ? t.size * ((1 + t.pnlFirst / 100) * t.entry / nx.open * 100 - 100 - 0.3) : pnl1;
    rows.push({ ...t, entry_i: t.entryIdx, exit_i: t.exitIdx, nopen, pnl1, nopen1 });
  }
  open.push(...r.open);
}
const tag = (only ? `scport_${only}` : lastN ? `scport_last${lastN}` : randSeed ? `scport_rand${randSeed}` : 'scport') + (lockFill ? '_gap' : '');
fs.writeFileSync(path.join(OUT, tag + '_rows.json'), JSON.stringify(rows));
fs.writeFileSync(path.join(OUT, tag + '_open.json'), JSON.stringify(open));
const w = rows.filter((r) => r.pnl > 0).length, loss = rows.filter((r) => r.pnl <= 0).reduce((a, r) => a + r.pnl, 0);
console.log(`${tag}: ${rows.length} trades (${rows.filter((r) => r.type === 'main').length} main, ${rows.filter((r) => r.type === 'dip').length} dip), ` +
  `WR ${(100 * w / rows.length).toFixed(1)}%, net ${rows.reduce((a, r) => a + r.pnl, 0).toFixed(0)}%, total loss ${loss.toFixed(0)}%, open ${open.length}`);
