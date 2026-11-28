// Forward scan of the one-position model ("ONE"): one position per stock, opened by the first of a breakout (first close
// above the prior 120-day high), an ICT PB entry or an ICT TR entry (EGX Daily preset; the breakout wins a tie). Sell 1/3
// at entry + 3 ATR (a resting limit: the target is reached on an intraday high), the rest exits at the first close below
// SMA20 (from the 4th bar), stop = a close at or below entry - 3 ATR, 120-bar cap.
// Backtest and choice: docs/superpowers/plans/2026-11-28-one-trade-model-search.md and the 2026-11-28 reports in
// docs/backtests/. Pure functions, shared by scan-egx.mjs and the dashboard, like scan-core.mjs for ICT.
import { runEngine } from './ict-engine.mjs';
import { EGX_CFG, riskPct } from './scan-core.mjs';
import { runBo, prepBo } from './bo-model.mjs';

export const ONE_CFG = { mode: 'BO|PB|TR', bank: 1 / 3, tAtr: 3 };
export const ONE_START = '2026-11-29';
export const ONE_REF = 'EGX100 2001-2026 in-sample: 3,634 trades, 63.7% wins, PF 2.28, +6.11% per trade (2020 onward: 65.8% wins, +6.91% per trade)';

// barsBySym: { SYM: bars[] }. Returns closed trades (full history) and the open position per stock, if any.
export function runOneUniverse(barsBySym, meta, indexBars) {
  const closedAll = [], openAll = [];
  for (const [s, bars] of Object.entries(barsBySym)) {
    if (bars.length < 262) continue;
    const res = runEngine(bars, EGX_CFG(true), { symbol: s, mintick: meta[s]?.mintick ?? 0.01, indexBars });
    const longs = res.opens.filter((o) => o.side === 'long');
    const ictOpens = { all: new Set(longs.map((o) => o.bar)), PB: new Set(longs.filter((o) => o.model === 'PB').map((o) => o.bar)), TR: new Set(longs.filter((o) => o.model === 'TR').map((o) => o.bar)) };
    const rows = runBo(s, bars, ONE_CFG, { indexBars, ictOpens, prep: prepBo(bars, indexBars), live: true });
    for (const r of rows) closedAll.push({ symbol: s, src: r.src, openDate: r.open, closeDate: r.close, entry: r.entry, stop: r.stop, target: r.target, targetHit: r.targetHit, exit: r.exit, reason: r.reason, pnl: r.pnl, bars: r.bars });
    const o = rows.openPos;
    if (o) openAll.push({ symbol: s, src: o.src, openDate: o.open, entry: o.entry, stop: o.stop, target: o.target, targetHit: o.targetHit, targetDate: o.targetDate,
      lastClose: o.lastClose, trailLine: o.trailLine, bars: o.barsHeld, barsLeft: 120 - o.barsHeld, openPct: 100 * (o.lastClose / o.entry - 1) });
  }
  return { closedAll, openAll };
}

export const oneKey = (sym, openDate) => `${sym}|${openDate}|ONE`;
export function newOneLog(session, start = ONE_START) {
  return { model: 'ONE', config: ONE_CFG, data: 'TradingView daily, dividend-adjusted', start, created: session, trades: {} };
}

// Append-only, as updateLog in scan-core.mjs: a trade is written the first time it is seen and never rewritten; its close
// is added once; a recomputed trade whose risk moved by more than 1% of entry is flagged `revised`, a missing one `vanished`.
export function updateOneLog(log, closedAll, openAll, session) {
  const seen = new Set();
  const upsert = (t, closed) => {
    const k = oneKey(t.symbol, t.openDate);
    seen.add(k);
    let e = log.trades[k];
    if (!e) e = log.trades[k] = { symbol: t.symbol, src: t.src, openDate: t.openDate, firstSeen: session, entry: t.entry, stop: t.stop, target: t.target, status: 'open' };
    else if (Math.abs(riskPct(e.entry, e.stop) - riskPct(t.entry, t.stop)) > 0.01 && !e.revised) e.revised = { on: session, entry: t.entry, stop: t.stop };
    if (closed && e.status === 'open') Object.assign(e, { status: 'closed', closeDate: t.closeDate, closedSeen: session, reason: t.reason, exit: t.exit, targetHit: t.targetHit, pnl: +t.pnl.toFixed(3) });
    else if (!closed && e.status === 'open') Object.assign(e, { lastSeen: session, targetHit: t.targetHit, lastClose: t.lastClose, openPct: +t.openPct.toFixed(2) });
  };
  for (const t of closedAll) if (t.openDate >= log.start) upsert(t, true);
  for (const t of openAll) if (t.openDate >= log.start) upsert(t, false);
  for (const [k, e] of Object.entries(log.trades)) if (!seen.has(k) && e.status === 'open' && !e.vanished) e.vanished = session;
  log.updated = session;
  log.lastRun = new Date().toISOString();
  return log;
}

export function oneRecord(log) {
  const all = Object.values(log.trades), c = all.filter((e) => e.status === 'closed');
  const win = c.filter((e) => e.pnl > 0), sum = (a) => a.reduce((x, e) => x + e.pnl, 0);
  const loss = -sum(c.filter((e) => e.pnl <= 0));
  return { closed: c.length, wins: win.length, wr: c.length ? 100 * win.length / c.length : null, net: sum(c), avg: c.length ? sum(c) / c.length : null,
    pf: loss > 0 ? sum(win) / loss : null, open: all.filter((e) => e.status === 'open').length,
    flagged: all.filter((e) => e.revised || e.vanished).map((e) => `${e.symbol} ${e.openDate} ${e.vanished ? 'vanished' : 'revised'}`) };
}

export function renderOneLatest({ session, symbols, closedAll, openAll, log }) {
  const f = (x, d = 3) => (Number.isFinite(x) ? x.toFixed(d) : '-');
  const sg = (x, d = 1) => (Number.isFinite(x) ? (x >= 0 ? '+' : '') + x.toFixed(d) : '-');
  const counted = (t) => (t.openDate >= log.start ? '' : ' (before start)');
  const L = [];
  L.push(`# One-position model scan: session ${session}`, '');
  L.push(`One position per stock over ${symbols.length} EGX30/EGX70 stocks, dividend-adjusted daily bars. Opened by the first of: **BO** (first close above the prior 120-day high), **PB** or **TR** (the EGX Daily preset's ICT entries); BO wins a tie, and no new signal is taken while a position is open.`);
  L.push('Exit: sell 1/3 at the **target** (entry + 3 ATR; a resting limit order, filled on an intraday high), the rest at the first **close below SMA20** (from the 4th bar), **stop** = a close at or below entry - 3 ATR, closed after 120 bars at most. Result % is the blended exit vs entry minus 0.30% commission.');
  L.push('');
  const nw = openAll.filter((t) => t.openDate === session);
  L.push(`## Buy: new entries at this session's close (${nw.length})`, '');
  if (nw.length) {
    L.push('| Stock | Signal | Entry | Stop (close at or below) | Risk % | Target (sell 1/3) |', '|---|---|---|---|---|---|');
    for (const t of nw) L.push(`| ${t.symbol} | ${t.src} | ${f(t.entry)} | ${f(t.stop)} | ${f(100 * riskPct(t.entry, t.stop), 1)} | ${f(t.target)} |`);
  } else L.push('None.');
  L.push('');
  const hit = openAll.filter((t) => t.targetDate === session);
  L.push(`## Target reached this session: 1/3 sold at the target (${hit.length})`, '');
  if (hit.length) { L.push('| Stock | Opened | Target | Rest exits on a close below SMA20 (now) |', '|---|---|---|---|'); for (const t of hit) L.push(`| ${t.symbol} | ${t.openDate}${counted(t)} | ${f(t.target)} | ${f(t.trailLine)} |`); }
  else L.push('None.');
  L.push('');
  const cl = closedAll.filter((t) => t.closeDate === session);
  L.push(`## Closed at this session's close (${cl.length})`, '');
  if (cl.length) { L.push('| Stock | Signal | Opened | Reason | Exit (blended) | Result % |', '|---|---|---|---|---|---|'); for (const t of cl) L.push(`| ${t.symbol} | ${t.src} | ${t.openDate}${counted(t)} | ${t.reason} | ${f(t.exit)} | ${sg(t.pnl)} |`); }
  else L.push('None.');
  L.push('');
  L.push(`## Open positions (${openAll.length})`, '');
  if (openAll.length) {
    L.push('| Stock | Signal | Opened | Bars | Entry | Stop | Target | Rest exit: close below SMA20 | Last close | Open % | Bars left |', '|---|---|---|---|---|---|---|---|---|---|---|');
    for (const t of [...openAll].sort((a, b) => (a.openDate < b.openDate ? 1 : -1)))
      L.push(`| ${t.symbol} | ${t.src} | ${t.openDate}${counted(t)} | ${t.bars} | ${f(t.entry)} | ${f(t.stop)} | ${t.targetHit ? 'done ' + t.targetDate : f(t.target)} | ${t.targetHit ? f(t.trailLine) : 'after the target'} | ${f(t.lastClose)} | ${sg(t.openPct)} | ${t.barsLeft} |`);
  }
  L.push('');
  const r = oneRecord(log);
  L.push(`## Forward record since ${log.start}`, '');
  L.push(`Trades opened on or after ${log.start}, logged on the day they were seen (\`forward/one-position-log.json\`). Positions opened before the start are shown above for reference and never counted.`, '');
  L.push(`- Closed ${r.closed}, wins ${r.wins}${r.closed ? ` (${r.wr.toFixed(1)}%)` : ''}, net ${sg(r.net)}%, average ${r.closed ? sg(r.avg, 2) + '%' : '-'} per trade, PF ${r.pf === null ? '-' : r.pf.toFixed(2)}; still open ${r.open}.`);
  L.push(`- In-sample reference: ${ONE_REF}. Expect a few dozen closed trades before the forward numbers mean much.`);
  if (r.flagged.length) L.push(`- Flagged (data revised after logging): ${r.flagged.join(', ')}`);
  L.push('');
  return L.join('\n');
}
