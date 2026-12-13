// ONE (One Position, the live model) on data/egx-div, every symbol, full history. Writes out/one_current.json.
import fs from 'node:fs';
import path from 'node:path';
const { runBo, ONE_CFG } = await import('../../bo-model.mjs');
const { loadSymbol, loadIndexBars } = await import('../../data.mjs');
const DATA = process.env.EGX_DATA || 'G:/tradingViewIndicator/data/egx-div';
const OUT = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), 'out');
fs.mkdirSync(OUT, { recursive: true });
const indexBars = loadIndexBars(DATA);
const syms = fs.readdirSync(DATA).filter((f) => f.endsWith('.csv') && !f.startsWith('_')).map((f) => f.slice(0, -4));
const rows = [];
for (const s of syms) {
  const bars = loadSymbol(s, DATA);
  if (bars.length < 260) continue;
  for (const r of runBo(s, bars, ONE_CFG, { indexBars })) {
    if (r.add) continue;
    const oNext = bars[r.openIdx + 1]?.open;
    const nopen = oNext ? r.pnl + 100 * (r.exit / oNext - r.exit / r.entry) : r.pnl;
    rows.push({ sym: s, entry_i: r.openIdx, exit_i: r.closeIdx, open: r.open, close: r.close, pnl: r.pnl, held: r.bars, reason: r.reason, trig: r.src, nopen });
  }
}
fs.writeFileSync(path.join(OUT, 'one_current.json'), JSON.stringify(rows));
const w = rows.filter((r) => r.pnl > 0).length;
console.log(`ONE: ${rows.length} trades, WR ${(100 * w / rows.length).toFixed(1)}%, net ${rows.reduce((a, r) => a + r.pnl, 0).toFixed(0)}%`);
