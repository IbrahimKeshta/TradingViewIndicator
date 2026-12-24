// Parity: Node port (sc-engine.mjs) vs the TradingView Strategy Tester of Smart_Confluence_Backtest.pine (same v03.22 code).
// Input: tv_<SYM>.json written by the ego lite round (report trades with bar indices; bar 0 = the chart's first bar).
// The strategy books main trades ("SC Long", comment BUY, exit EXIT) and ladder adds ("SC Add"); dip lots are not in it.
// Usage: node parity.mjs <dir with tv_*.json> [SYM ...]
import fs from 'node:fs';
import path from 'node:path';
import { runSc } from './sc-engine.mjs';
import { loadSymbol, loadCsv, loadMeta } from '../../data.mjs';

const DATA = process.env.EGX_DATA || 'G:/tradingViewIndicator/data/egx-div';
const dir = process.argv[2];
const files = fs.readdirSync(dir).filter((f) => /^tv_.*\.json$/.test(f));
const want = process.argv.slice(3);
const index = process.env.NO_INDEX ? [] : loadCsv(path.join(DATA, '_EGX70EWI.csv')), meta = loadMeta(DATA);
let tot = { tv: 0, node: 0, same: 0 };
for (const f of files) {
  const sym = f.slice(3, -5); if (want.length && !want.includes(sym)) continue;
  const tv = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  const bars = loadSymbol(sym, DATA);
  // align: TV bar 0 = first chart bar; find it in our CSV by the time of the last chart bar and the bar count
  const lastT = tv.bars.at(-1)[0], lastOurs = bars.findIndex((b) => b.time === lastT);
  const offset = lastOurs >= 0 ? lastOurs - (tv.lastIndex ?? (lastOurs)) : 0;
  const tvMain = tv.trades.filter((t) => t.ec === 'BUY').map((t) => ({ e: t.eb, x: t.xc === 'ADD STOP' ? 'addstop' : (t.xc ? t.xb : null), ep: t.ep, xp: t.xp }));
  const r = runSc(sym, bars, { index, mintick: meta[sym]?.mintick || 0.01 });
  const nd = r.trades.filter((t) => t.type === 'main').map((t) => ({ e: t.entryIdx, x: t.exitIdx, ep: t.entry, xp: t.exitPx, reason: t.reason, trig: t.trig }));
  for (const t of r.open.filter((o) => o.type === 'main')) nd.push({ e: t.entryIdx, x: null, ep: t.entry, reason: 'open', trig: t.trig });
  // the strategy twin's strategy.close("SC Add") closes FIFO, so an add stop can book the first BUY as closed while the engine's trade runs on:
  // such a TV row matches a Node trade with the same entry bar whatever its exit
  const key = (t) => t.e + '-' + t.x;
  const tvK = new Set(tvMain.map(key)), ndK = new Set(nd.map(key)), ndE = new Set(nd.map((t) => t.e));
  const hit = (t) => (t.x === 'addstop' ? ndE.has(t.e) : ndK.has(key(t)));
  const same = tvMain.filter(hit).length;
  tot.tv += tvMain.length; tot.node += nd.length; tot.same += same;
  console.log(`${sym}: TV ${tvMain.length} main trades, Node ${nd.length}, identical entry+exit bar ${same}`);
  const d = (i) => (i == null ? 'open' : bars[i]?.date);
  const onlyTv = tvMain.filter((t) => !hit(t)), tvE = new Set(tvMain.map((t) => t.e));
  const onlyNd = nd.filter((t) => !tvK.has(key(t)) && !(tvE.has(t.e) && tvMain.some((u) => u.e === t.e && u.x === 'addstop')));
  for (const t of onlyTv.slice(0, 8)) console.log(`   TV only : ${d(t.e)} -> ${d(t.x)}  ${t.ep} -> ${t.xp}`);
  for (const t of onlyNd.slice(0, 8)) console.log(`   Node only: ${d(t.e)} -> ${d(t.x)}  ${t.ep.toFixed(3)} -> ${t.xp?.toFixed?.(3)} ${t.reason} ${t.trig}`);
}
console.log(`TOTAL: TV ${tot.tv}, Node ${tot.node}, identical ${tot.same}`);
