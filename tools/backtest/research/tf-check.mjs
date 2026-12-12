// Information-only check: does the ICT script (EGX Daily preset: PB + TR models, and the One Position slot "ONE") work on
// EGX weekly and 4h bars, or only on daily? Rules fixed before running (2026-12-12):
//
//   Engine    tools/backtest/ict-engine.mjs + bo-model.mjs exactly as the daily forward scan runs them (one-scan.mjs):
//             EGX_CFG(true) for PB/TR, ONE_CFG for ONE. Every length in both is in BARS (120-bar high, SMA20, 3 ATR, 120-bar
//             cap), as in the Pine script, so on weekly the 120-bar cap is ~2.3 years and on 4h ~60 trading days.
//             No setting is re-tuned per timeframe: this asks "how does the shipped preset behave", not "what is best".
//   Data      101 EGX100 stocks of data/egx-div (no EXAM/extra stocks), dividend-adjusted, fetched with fetch-egx.mjs:
//             daily = data/egx-div, weekly = data/wk-div (--tf 1W), 4h = data/h4-div (--tf 240), 30m = data/m30-div (--tf 30).
//   Result    per trade % of entry net of 0.30% commission (standard-report tradePct for PB/TR; bo-model pnl for ONE).
//             Entry at the signal bar's close (the repo's convention; no slippage), so all three timeframes share one fill model.
//   Excluded  trades held across an unadjusted restructuring, found on DAILY bars (close move beyond x1.45 / x0.6) and applied
//             by date to every timeframe; open trades at the data end (counted separately).
//   Sets      weekly vs daily: pre-2020 / 2020+ / all, trades by entry date. Intraday (4h, 30m): only its own history (intraday history on the
//             free feed is short), compared with daily trades of the same stocks opened inside the same window.
//   Min bars  a stock needs 262 bars on daily and intraday (as one-scan.mjs), 130 on weekly (120-bar high + warm-up; 262 weekly bars
//             would drop every stock listed after 2021).
//
//   node tools/backtest/research/tf-check.mjs --daily <dir> --weekly <dir> [--intra <dir> --tag M30] [--out report.md]
import fs from 'node:fs';
import path from 'node:path';
import { runEngine } from '../ict-engine.mjs';
import { loadSymbol, loadMeta, loadIndexBars } from '../data.mjs';
import { EGX_CFG } from '../scan-core.mjs';
import { runBo, prepBo, ONE_CFG } from '../bo-model.mjs';
import { tradePct, jumpDays, spansJump } from '../standard-report.mjs';
import { parseArgs } from '../egx100-common.mjs';

const args = parseArgs();
const SPLIT = '2020-01-01';

function loadU(dir) {
  dir = path.resolve(dir);
  const symbols = fs.readdirSync(dir).filter((f) => f.endsWith('.csv') && !f.startsWith('_')).map((f) => f.slice(0, -4)).sort();
  return { dir, symbols, bars: Object.fromEntries(symbols.map((s) => [s, loadSymbol(s, dir)])), meta: loadMeta(dir), indexBars: loadIndexBars(dir) };
}

// All closed trades of PB, TR and ONE on one universe, plus counts of positions still open at the data end.
function runAll(U, minBars) {
  const rows = [], open = { PB: 0, TR: 0, ONE: 0 };
  for (const s of U.symbols) {
    const bars = U.bars[s];
    if (bars.length < minBars) continue;
    const res = runEngine(bars, EGX_CFG(true), { symbol: s, mintick: U.meta[s]?.mintick ?? 0.01, indexBars: U.indexBars });
    for (const t of res.trades) {
      if (t.side !== 'long') continue;
      rows.push({ model: t.model, sym: s, open: t.openDate, close: t.closeDate, t: t.openTime, pnl: tradePct(t), bars: t.bars });
    }
    for (const t of res.openTrades) if (t.side === 'long' || t.side === undefined) open[t.chandelier ? 'TR' : 'PB']++;
    const longs = res.opens.filter((o) => o.side === 'long');
    const ictOpens = { all: new Set(longs.map((o) => o.bar)), PB: new Set(longs.filter((o) => o.model === 'PB').map((o) => o.bar)), TR: new Set(longs.filter((o) => o.model === 'TR').map((o) => o.bar)) };
    const one = runBo(s, bars, ONE_CFG, { indexBars: U.indexBars, ictOpens, prep: prepBo(bars, U.indexBars), live: true });
    for (const r of one) rows.push({ model: 'ONE', sym: s, open: r.open, close: r.close, t: r.t, pnl: r.pnl, bars: r.bars, src: r.src });
    if (one.openPos) open.ONE++;
  }
  return { rows, open };
}

const med = (a) => { if (!a.length) return NaN; const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
function metrics(rows) {
  const n = rows.length, w = rows.filter((r) => r.pnl > 0), l = rows.filter((r) => r.pnl <= 0);
  const tw = w.reduce((a, r) => a + r.pnl, 0), tl = l.reduce((a, r) => a + r.pnl, 0);
  const ord = [...rows].sort((a, b) => a.t - b.t || (a.sym < b.sym ? -1 : 1));
  let streak = 0, cur = 0, eq = 0, peak = 0, dd = 0;
  for (const r of ord) { cur = r.pnl <= 0 ? cur + 1 : 0; streak = Math.max(streak, cur); eq += r.pnl; peak = Math.max(peak, eq); dd = Math.min(dd, eq - peak); }
  const top = Math.ceil(0.05 * w.length), wSorted = w.map((r) => r.pnl).sort((a, b) => b - a);
  const days = rows.map((r) => (Date.parse(r.close) - Date.parse(r.open)) / 86400000);
  return {
    n, w: w.length, l: l.length, wr: n ? 100 * w.length / n : NaN, pf: tl ? tw / -tl : NaN,
    medW: med(w.map((r) => r.pnl)), medL: med(l.map((r) => r.pnl)),
    payoff: w.length && l.length ? (tw / w.length) / (-tl / l.length) : NaN,
    avgW: w.length ? tw / w.length : NaN, avgL: l.length ? tl / l.length : NaN,
    scratch: n ? 100 * w.filter((r) => r.pnl <= 2).length / n : NaN,
    tw, tl, net: tw + tl, netX5: tw + tl - wSorted.slice(0, top).reduce((a, x) => a + x, 0),
    avg: n ? (tw + tl) / n : NaN, streak, dd, holdD: med(days), holdB: med(rows.map((r) => r.bars)),
    perYr: (tw + tl) / (days.reduce((a, x) => a + x, 0) / 365), // net % earned per year a position slot is occupied
  };
}

const f1 = (x, s = '') => (Number.isFinite(x) ? x.toFixed(1) + s : '—');
const sg = (x, d = 1) => (Number.isFinite(x) ? (x >= 0 ? '+' : '') + x.toFixed(d) : '—');
const int = (x) => (Number.isFinite(x) ? Math.round(x).toLocaleString('en-US') : '—');
const sgi = (x) => (Number.isFinite(x) ? (x >= 0 ? '+' : '-') + int(Math.abs(x)) : '—');
const HEAD_A = '| Row | Trades | W | L | WR | MedW | MedL | Payoff | AvgW | AvgL | 0-2% | HoldD |';
const HEAD_B = '| Row | TotW | TotL | Net | NetX5 | PF | Avg% | %/SlotYr | Streak | DD |';
const lineA = (k, m) => `| ${k} | ${int(m.n)} | ${int(m.w)} | ${int(m.l)} | ${f1(m.wr, '%')} | ${sg(m.medW)} | ${sg(m.medL)} | ${m.payoff.toFixed(2)} | ${sg(m.avgW)} | ${sg(m.avgL)} | ${f1(m.scratch, '%')} | ${int(m.holdD)} |`;
const lineB = (k, m) => `| ${k} | ${sgi(m.tw)} | ${sgi(m.tl)} | ${sgi(m.net)} | ${sgi(m.netX5)} | ${m.pf.toFixed(2)} | ${sg(m.avg, 2)} | ${sg(m.perYr)} | ${m.streak} | ${sgi(m.dd)} |`;
function tables(title, groups) {
  const out = [`### ${title}`, '', HEAD_A, '|' + '---|'.repeat(12)];
  for (const [k, rows] of groups) out.push(lineA(k, metrics(rows)));
  out.push('', HEAD_B, '|' + '---|'.repeat(10));
  for (const [k, rows] of groups) out.push(lineB(k, metrics(rows)));
  out.push('');
  return out;
}

// ---- run ----
// --intra <dir> --tag <label>: one intraday timeframe compared with daily over its own window (e.g. --tag M30 for 30-minute
// bars; the first run used --tag H4 for 4h). --h4 <dir> is kept as an alias of --intra <dir> --tag H4.
const TAG = String(args.tag || (args.h4 ? 'H4' : 'M30'));
const D = loadU(args.daily), W = loadU(args.weekly), H = (args.intra || args.h4) ? loadU(args.intra || args.h4) : null;
const jumps = jumpDays(D);
const clean = (rows) => rows.filter((r) => !spansJump(jumps, r));
const rd = runAll(D, 262), rw = runAll(W, 130), rh = H ? runAll(H, 262) : null;
const by = (rows, m) => clean(rows).filter((r) => r.model === m);
const MODELS = ['ONE', 'PB', 'TR'];
const out = [`# ICT script on EGX weekly${H ? ' and ' + TAG : ''} vs daily (information only, ${new Date().toLocaleDateString('en-CA')})`, ''];
out.push('Rules: see the header of tools/backtest/research/tf-check.mjs. Same preset on every timeframe, nothing re-tuned.', '');
out.push(`Legend: D = daily, W = weekly${H ? ', ' + TAG + ' = the intraday timeframe' : ''}. MedW/MedL = median win/loss %, Payoff = avg win / |avg loss|, 0-2% = share of all trades that win 0-2%, HoldD = median calendar days held, NetX5 = net without the top 5% of winners, Streak = longest losing run (all stocks, entry order), DD = deepest fall of summed %, %/SlotYr = net % per year a position slot is held (compares capital use across timeframes).`, '');
out.push(`Open at data end (not counted): daily ${JSON.stringify(rd.open)}, weekly ${JSON.stringify(rw.open)}${rh ? ', ' + TAG + ' ' + JSON.stringify(rh.open) : ''}.`, '');
for (const [lbl, lo, hi] of [['pre-2020', '', SPLIT], ['2020+', SPLIT, '9999'], ['all years', '', '9999']]) {
  const g = [];
  for (const m of MODELS) {
    const inSet = (r) => r.open >= lo && r.open < hi;
    g.push([`D-${m}`, by(rd.rows, m).filter(inSet)], [`W-${m}`, by(rw.rows, m).filter(inSet)]);
  }
  out.push(...tables(`Weekly vs daily, trades opened ${lbl}`, g));
}
if (rh) {
  const iSyms = new Set(H.symbols.filter((s) => H.bars[s].length >= 262));
  const firstI = Object.fromEntries([...iSyms].map((s) => [s, H.bars[s][261].date])); // first date an intraday trade could open
  const lastI = [...iSyms].map((s) => H.bars[s].at(-1).date).sort().at(-1);
  const win = (r) => iSyms.has(r.sym) && r.open >= firstI[r.sym] && r.open <= lastI;
  const span = [...iSyms].map((s) => H.bars[s][0].date).sort();
  out.push(`${TAG} history: ${iSyms.size} stocks with 262+ bars, first bar ${span[0]} .. ${span.at(-1)}, last ${lastI}. Daily rows below are limited to the same stocks and to entries after each stock's 262nd ${TAG} bar. ${TAG} median bars held: ` + MODELS.map((m) => `${m} ${metrics(by(rh.rows, m)).holdB}`).join(', ') + '.', '');
  const g = [];
  for (const m of MODELS) g.push([`D-${m}`, by(rd.rows, m).filter(win)], [`${TAG}-${m}`, by(rh.rows, m)]);
  out.push(...tables(`${TAG} vs daily, same stocks and window`, g));
  // by year inside the window, ONE only, so a single year can't hide
  const yrs = [...new Set(by(rh.rows, 'ONE').map((r) => r.open.slice(0, 4)))].sort();
  out.push(`#### ONE by entry year (${TAG} window)`, '', `| Year | D trades | D WR | D net | ${TAG} trades | ${TAG} WR | ${TAG} net |`, '|---|---|---|---|---|---|---|');
  for (const y of yrs) {
    const d = metrics(by(rd.rows, 'ONE').filter(win).filter((r) => r.open.startsWith(y))), h = metrics(by(rh.rows, 'ONE').filter((r) => r.open.startsWith(y)));
    out.push(`| ${y} | ${d.n} | ${f1(d.wr, '%')} | ${sgi(d.net)} | ${h.n} | ${f1(h.wr, '%')} | ${sgi(h.net)} |`);
  }
  out.push('');
}
const text = out.join('\n');
if (args.out) fs.writeFileSync(path.resolve(args.out), text + '\n');
console.log(text);
