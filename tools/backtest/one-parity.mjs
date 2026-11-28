// Parity of the one-position model between the Pine script (Preset "EGX Daily · One Position", Log Closed Trades on) and
// the Node port (bo-model.mjs, ONE_CFG), trade for trade.
//
//   node tools/backtest/one-parity.mjs --data <egx-div> --symbol COMI --log <Pine Logs export.csv>
//
// The Pine line (logged when the one-position slot closes), times as str.format_time(..., "yyyy-MM-dd HH:mm"):
//   ONE,{ticker},{tf},{open},{close},{src},{entry},{stop},{target},{targetHit 0|1},{reason},{exit},{pnl}
// The reason has no comma in the log: "Target, then Trail" is written "Target+Trail".
import fs from 'node:fs';
import path from 'node:path';
import { runEngine } from './ict-engine.mjs';
import { loadSymbol, loadMeta, loadIndexBars } from './data.mjs';
import { EGX_CFG } from './scan-core.mjs';
import { parseArgs } from './egx100-common.mjs';
import { runBo, prepBo } from './bo-model.mjs';
import { ONE_CFG } from './one-scan.mjs';

export const logReason = (reason) => reason.replace(', then ', '+');
const fromLogReason = (s) => (s.includes('+') ? s.replace('+', ', then ') : s);

export function parseOneLog(text) {
  return text.split(/\r?\n/).slice(1).map((l) => { const m = /"(ONE,.*)"/.exec(l); return m ? m[1].split(',') : null; }).filter(Boolean)
    .map((c) => ({ symbol: c[1], open: c[3].slice(0, 10), close: c[4].slice(0, 10), src: c[5], entry: +c[6], stop: +c[7], target: +c[8],
      targetHit: c[9] === '1', reason: fromLogReason(c[10]), exit: +c[11], pnl: +c[12] }));
}

const near = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));
export function diffOne(tv, port, log = console.log) {
  const byOpen = (rs) => new Map(rs.map((r) => [r.open, r]));
  const a = byOpen(tv), b = byOpen(port);
  let matched = 0, mismatched = 0, onlyTv = 0, onlyPort = 0;
  for (const [k, t] of a) {
    const p = b.get(k);
    if (!p) { onlyTv++; log(`only TradingView: ${k} ${t.src} -> ${t.close} ${t.reason} ${t.pnl}`); continue; }
    const bad = ['src', 'close', 'reason', 'targetHit'].filter((f) => t[f] !== p[f]).concat(['entry', 'stop', 'target', 'exit'].filter((f) => !near(t[f], p[f])));
    if (bad.length) { mismatched++; log(`differs ${k}: ${bad.map((f) => `${f} tv=${t[f]} port=${p[f]}`).join(', ')}`); } else matched++;
  }
  for (const [k, p] of b) if (!a.has(k)) { onlyPort++; log(`only port: ${k} ${p.src} -> ${p.close} ${p.reason} ${p.pnl.toFixed(3)}`); }
  log(`matched ${matched}, differ ${mismatched}, only TradingView ${onlyTv}, only port ${onlyPort}`);
  return { matched, mismatched, onlyTv, onlyPort };
}

function main() {
  const args = parseArgs();
  const dir = path.resolve(args.data), sym = args.symbol;
  const bars = loadSymbol(sym, dir), meta = loadMeta(dir), indexBars = loadIndexBars(dir);
  const res = runEngine(bars, EGX_CFG(true), { symbol: sym, mintick: meta[sym]?.mintick ?? 0.01, indexBars });
  const longs = res.opens.filter((o) => o.side === 'long');
  const ictOpens = { all: new Set(longs.map((o) => o.bar)), PB: new Set(longs.filter((o) => o.model === 'PB').map((o) => o.bar)), TR: new Set(longs.filter((o) => o.model === 'TR').map((o) => o.bar)) };
  const port = runBo(sym, bars, ONE_CFG, { indexBars, ictOpens, prep: prepBo(bars, indexBars), live: true })
    .map((r) => ({ symbol: sym, open: r.open, close: r.close, src: r.src, entry: r.entry, stop: r.stop, target: r.target, targetHit: r.targetHit, reason: r.reason, exit: r.exit, pnl: r.pnl }));
  const tv = parseOneLog(fs.readFileSync(args.log, 'utf8')).filter((t) => t.symbol === sym || t.symbol.endsWith(':' + sym));
  // TradingView only logs trades closed on bars it loaded; compare from its first logged open.
  const from = tv.length ? tv[0].open : '9999';
  const r = diffOne(tv, port.filter((p) => p.open >= from));
  process.exitCode = r.mismatched || r.onlyTv || r.onlyPort ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))) main();
