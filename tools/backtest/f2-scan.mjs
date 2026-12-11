// Paper forward scan of the "breakout F2" model (EGX redesign program finalist, docs/backtests/2026-12-11-egx-redesign-results.md
// on research/egx-redesign). Paper only: nothing shipped (Pine, ThndrX, ONE) depends on it.
//
// Rules, daily dividend-adjusted EGX bars, long only, one position per stock:
//   eligible bar i: i >= 260, ATR14 >= 0.5% of the close, the prior bar's 20-bar volume SMA > 0, flat in the stock.
//   entry: the first close above the highest high of the previous 50 bars (C[i] > HH50[i-1] and C[i-1] <= HH50[i-2]),
//          at that close.
//   stop:  lowest low of the 10 bars before the entry bar - 0.25 ATR, its distance clipped to [1, 3] ATR below the entry;
//          a CLOSE at or below the stop exits the whole position at that close.
//   partial: 1/3 at entry + 0.5R (R = entry - stop), filled at the target when the high reaches target + max(tick, 0.1%).
//          The stop is checked before the target on the same bar.
//   after the partial: the stop moves to entry * 1.003 (close-based); the rest exits on the first close < SMA20 (from the
//          4th bar after the entry), on the stop, or at the 120-bar cap.
//   result % = blended exit vs entry - 0.30% commission.
// ATR14 is the repo's backtest ATR (bo-model.mjs atr14: 14-bar SMA of the true range), which is what the research
// simulator used; the parity test (f2-scan.test.mjs) holds the port to simBk F2 trade for trade.
//
// This file is a standalone port of simBk + FINALISTS.F2 (tools/backtest/rd-breakout.mjs on research/egx-redesign); it has
// no dependency on research files. Pure functions; the CLI is scan-f2.mjs.
import { riskPct } from './scan-core.mjs';

export const F2_CFG = Object.freeze({
  look: 50, firstBar: 260, minAtrPct: 0.005, stopLowN: 10, stopBuf: 0.25, minAtr: 1, maxAtr: 3,
  tgtR: 0.5, bank: 1 / 3, comm: 0.30, trailFrom: 4, cap: 120,
});
export const F2_START = '2026-12-13';
export const F2_REF = 'EGX100 in-sample 71.0% WR / PF 2.72; EXAM 70.3% / 2.54; realistic fills (next open + slippage) ~66% WR';

// ---- series (same arithmetic as bo-model.mjs prepBo, so results are bit-identical) -------------------------------------------
const sma = (a, n) => { const o = new Float64Array(a.length).fill(NaN); let s = 0; for (let i = 0; i < a.length; i++) { s += a[i]; if (i >= n) s -= a[i - n]; if (i >= n - 1) o[i] = s / n; } return o; };
const highest = (a, n) => { const o = new Float64Array(a.length).fill(NaN); for (let i = n - 1; i < a.length; i++) { let h = -Infinity; for (let k = i - n + 1; k <= i; k++) h = Math.max(h, a[k]); o[i] = h; } return o; };
function atr14(bars) {
  const tr = new Float64Array(bars.length);
  for (let i = 0; i < bars.length; i++) { const b = bars[i], pc = i ? bars[i - 1].close : b.close; tr[i] = Math.max(b.high - b.low, Math.abs(b.high - pc), Math.abs(b.low - pc)); }
  return sma(tr, 14);
}
const lo = (L, a, b) => { let m = Infinity; for (let j = a; j <= b; j++) m = Math.min(m, L[j]); return m; };

export function prepF2(bars, cfg = F2_CFG) {
  const C = Float64Array.from(bars, (b) => b.close), H = Float64Array.from(bars, (b) => b.high), L = Float64Array.from(bars, (b) => b.low);
  const V = Float64Array.from(bars, (b) => (Number.isFinite(b.volume) ? b.volume : 0));
  return { bars, C, H, L, V, atr: atr14(bars), sma20: sma(C, 20), vol20: sma(V, 20), hh: highest(H, cfg.look) };
}

// ---- simulator ---------------------------------------------------------------------------------------------------------------
// Backtest mode (default) is simBk exactly: entries up to bar n-3, a trade that has not exited by the last bar is skipped.
// Live mode (opt.live): entries up to the last bar, and a trade still running at the last bar is returned as rows.openPos
// (it blocks the stock from then on, as a real position would).
export function simF2(sym, bars, opt = {}) {
  const cfg = opt.cfg || F2_CFG, p = opt.prep || prepF2(bars, cfg);
  const { C, H, L, atr, sma20, vol20, hh } = p, n = C.length, tick = opt.mintick ?? 0.01, N = cfg.cap, COMM = cfg.comm;
  const isBo = (i) => i >= 2 && C[i] > hh[i - 1] && C[i - 1] <= hh[i - 2];
  // walks the trade from the entry bar i0; returns the exit, or the live state when the data ends first
  const walk = (i0, e, stp0, tgt) => {
    const hitLvl = tgt + Math.max(tick, 0.001 * tgt);
    let stp = stp0, tBar = -1, i = i0 + 1;
    for (; i < n && i <= i0 + N; i++) {
      if (tBar < 0) {
        if (C[i] <= stp) return { j: i, price: C[i], reason: 'Stop' };
        if (H[i] >= hitLvl) {
          tBar = i;
          stp = Math.max(stp, e * (1 + COMM / 100));
          if (i === i0 + N) return { j: i, price: cfg.bank * tgt + (1 - cfg.bank) * C[i], tBar, reason: 'Target, then Time' };
          continue;
        }
        if (i === i0 + N) return { j: i, price: C[i], reason: 'Time' };
      } else {
        const out = i > i0 + cfg.trailFrom - 1 && C[i] < sma20[i];
        if (C[i] <= stp || out || i === i0 + N) return { j: i, price: cfg.bank * tgt + (1 - cfg.bank) * C[i], tBar, reason: 'Target, then ' + (C[i] <= stp ? (stp >= e ? 'Breakeven' : 'Stop') : out ? 'Trail' : 'Time') };
      }
    }
    return { open: true, stp, tBar, last: n - 1 };
  };
  const rows = [];
  rows.openPos = null;
  const end = opt.live ? n : n - 2;
  let busyUntil = -1;
  for (let i = cfg.firstBar; i < end; i++) {
    if (i <= busyUntil) continue;
    if (!(atr[i] / C[i] >= cfg.minAtrPct) || !(vol20[i - 1] > 0)) continue;
    if (!isBo(i)) continue;
    const a = atr[i], e = C[i];
    let stp = lo(L, i - cfg.stopLowN, i - 1) - cfg.stopBuf * a;
    stp = Math.min(stp, e - cfg.minAtr * a);
    if (e - stp > cfg.maxAtr * a) stp = e - cfg.maxAtr * a;
    const risk = e - stp, tgt = e + cfg.tgtR * risk;
    const x = walk(i, e, stp, tgt);
    if (x.open) {
      if (!opt.live) continue; // simBk: a trade without an exit in the data is dropped
      const last = x.last, held = last - i;
      rows.openPos = { sym, open: bars[i].date, openIdx: i, entry: e, stop0: stp, stop: x.stp, target: tgt, atr: a, risk,
        targetHit: x.tBar >= 0, targetDate: x.tBar >= 0 ? bars[x.tBar].date : null, lastClose: C[last], lastDate: bars[last].date,
        sma20: sma20[last], barsHeld: held, barsLeft: N - held, trailActive: x.tBar >= 0 && held + 1 >= cfg.trailFrom };
      break;
    }
    busyUntil = x.j;
    const pnl = 100 * (x.price / e - 1) - COMM, stopPct = 100 * risk / e;
    rows.push({ sym, open: bars[i].date, close: bars[x.j].date, pnl, R: pnl / stopPct, stopPct, stopAtr: risk / a, bars: x.j - i, src: 'BO',
      reason: x.reason, targetHit: x.tBar !== undefined, openIdx: i, closeIdx: x.j, entry: e, stop: stp, target: tgt, exit: x.price,
      targetDate: x.tBar !== undefined ? bars[x.tBar].date : null });
  }
  return rows;
}

// ---- unadjusted restructurings (standard-report.mjs jumpDays / spansJump) ----------------------------------------------------
// A one-day close move beyond x1.45 / x0.6 is a share restructuring the feed left unadjusted; a trade held across it is not real.
export function jumpDates(bars) {
  const out = [];
  for (let i = 1; i < bars.length; i++) { const r = bars[i].close / bars[i - 1].close; if (r > 1.45 || r < 0.6) out.push(bars[i].date); }
  return out;
}
export const spansJump = (jumps, open, close) => jumps.some((d) => d > open && d <= close);

// ---- universe ----------------------------------------------------------------------------------------------------------------
// barsBySym: { SYM: bars[] } (already cut to finished bars). Closed trades (full history) and the open position per stock;
// trades held across an unadjusted restructuring are left out (counted in `excluded`).
export function runF2Universe(barsBySym, meta = {}) {
  const closedAll = [], openAll = [], lastDate = {};
  let excluded = 0;
  for (const [s, bars] of Object.entries(barsBySym)) {
    if (!bars.length) continue;
    lastDate[s] = bars[bars.length - 1].date;
    if (bars.length < F2_CFG.firstBar + 1) continue;
    const jumps = jumpDates(bars);
    const rows = simF2(s, bars, { mintick: meta[s]?.mintick ?? 0.01, live: true });
    for (const r of rows) {
      if (spansJump(jumps, r.open, r.close)) { excluded++; continue; }
      closedAll.push({ symbol: s, openDate: r.open, closeDate: r.close, entry: r.entry, stop: r.stop, target: r.target, targetHit: r.targetHit,
        targetDate: r.targetDate, exit: r.exit, reason: r.reason, pnl: r.pnl, R: r.R, bars: r.bars });
    }
    const o = rows.openPos;
    if (o) {
      if (spansJump(jumps, o.open, o.lastDate)) { excluded++; continue; }
      openAll.push({ symbol: s, openDate: o.open, entry: o.entry, stop: o.stop0, curStop: o.stop, target: o.target, targetHit: o.targetHit,
        targetDate: o.targetDate, lastClose: o.lastClose, sma20: o.sma20, bars: o.barsHeld, barsLeft: o.barsLeft, trailActive: o.trailActive,
        openPct: 100 * (o.lastClose / o.entry - 1) });
    }
  }
  return { closedAll, openAll, lastDate, excluded };
}

// ---- forward log (append-only, as one-scan.mjs) ------------------------------------------------------------------------------
export const f2Key = (sym, openDate) => `${sym}|${openDate}|F2`;
export function newF2Log(session, start = F2_START) {
  return { model: 'breakout F2 (paper)', config: F2_CFG, data: 'TradingView daily, dividend-adjusted', start, created: session, trades: {} };
}

// A trade is written the first time it is seen and never rewritten; its partial and its close are added once; a recomputed
// trade whose initial risk moved by more than 1% of entry is flagged `revised`, a missing open one `vanished`.
export function updateF2Log(log, closedAll, openAll, session) {
  const seen = new Set();
  const upsert = (t, closed) => {
    const k = f2Key(t.symbol, t.openDate);
    seen.add(k);
    let e = log.trades[k];
    if (!e) e = log.trades[k] = { symbol: t.symbol, openDate: t.openDate, firstSeen: session, entry: t.entry, stop: t.stop, target: t.target,
      rPct: +(100 * riskPct(t.entry, t.stop)).toFixed(3), status: 'open' };
    else if (Math.abs(riskPct(e.entry, e.stop) - riskPct(t.entry, t.stop)) > 0.01 && !e.revised) e.revised = { on: session, entry: t.entry, stop: t.stop };
    if (t.targetHit && !e.targetDate && e.status === 'open') Object.assign(e, { targetDate: t.targetDate, targetSeen: session });
    if (closed && e.status === 'open') Object.assign(e, { status: 'closed', closeDate: t.closeDate, closedSeen: session, reason: t.reason, exit: t.exit,
      targetHit: t.targetHit, pnl: +t.pnl.toFixed(3), R: +t.R.toFixed(3) });
    else if (!closed && e.status === 'open') Object.assign(e, { lastSeen: session, targetHit: t.targetHit, curStop: t.curStop, lastClose: t.lastClose, openPct: +t.openPct.toFixed(2) });
  };
  for (const t of closedAll) if (t.openDate >= log.start) upsert(t, true);
  for (const t of openAll) if (t.openDate >= log.start) upsert(t, false);
  for (const [k, e] of Object.entries(log.trades)) if (!seen.has(k) && e.status === 'open' && !e.vanished) e.vanished = session;
  log.updated = session;
  log.lastRun = new Date().toISOString();
  return log;
}

export function f2Record(log) {
  const all = Object.values(log.trades);
  const c = all.filter((e) => e.status === 'closed').sort((a, b) => (a.closeDate + a.openDate + a.symbol < b.closeDate + b.openDate + b.symbol ? -1 : 1));
  const win = c.filter((e) => e.pnl > 0), sum = (a) => a.reduce((x, e) => x + e.pnl, 0);
  const loss = -sum(c.filter((e) => e.pnl <= 0));
  let streak = 0, run = 0;
  for (const e of c) { run = e.pnl > 0 ? 0 : run + 1; streak = Math.max(streak, run); }
  return { closed: c.length, wins: win.length, wr: c.length ? 100 * win.length / c.length : null, net: sum(c), avg: c.length ? sum(c) / c.length : null,
    totalLoss: -loss, pf: loss > 0 ? sum(win) / loss : null, streak, curStreak: run, open: all.filter((e) => e.status === 'open').length,
    flagged: all.filter((e) => e.revised || e.vanished).map((e) => `${e.symbol} ${e.openDate} ${e.vanished ? 'vanished' : 'revised'}`) };
}

// ---- report ------------------------------------------------------------------------------------------------------------------
export function renderF2Latest({ session, symbols, stale = [], missing = [], closedAll, openAll, log, excluded = 0 }) {
  const f = (x, d = 3) => (Number.isFinite(x) ? x.toFixed(d) : '-');
  const sg = (x, d = 1) => (Number.isFinite(x) ? (x >= 0 ? '+' : '') + x.toFixed(d) : '-');
  const counted = (t) => (t.openDate >= log.start ? '' : ' (before start)');
  const L = [];
  L.push(`# Breakout F2 paper scan: session ${session}`, '');
  L.push(`Paper forward log, not a shipped model. One position per stock over ${symbols.length} EGX30/EGX70 stocks, dividend-adjusted daily bars. **Entry:** the first close above the highest high of the previous 50 bars, at that close (ATR14 at least 0.5% of price). **Stop:** the 10-bar low - 0.25 ATR, kept 1-3 ATR below the entry; a close at or below it exits everything.`);
  L.push('**Partial:** sell 1/3 at the **target** = entry + 0.5R (R = entry - stop; a resting limit, counted when the high clears it by max(tick, 0.1%)). Then the stop moves to entry x 1.003 and the rest exits on the first **close below SMA20** (from the 4th bar), the stop, or after 120 bars. Result % = blended exit vs entry minus 0.30% commission.');
  if (stale.length || missing.length) L.push('', `Data: ${stale.length ? `stale (last bar before ${session}): ${stale.join(', ')}` : ''}${stale.length && missing.length ? '; ' : ''}${missing.length ? `no CSV: ${missing.join(', ')}` : ''}.`);
  if (excluded) L.push('', `${excluded} trade(s) in the full history held across an unadjusted share restructuring are left out of the scan and the log.`);
  L.push('');
  const nw = openAll.filter((t) => t.openDate === session);
  L.push(`## Buy: new entries at this session's close (${nw.length})`, '');
  if (nw.length) {
    L.push('| Stock | Entry | Stop (close at or below) | Target (sell 1/3) | R % |', '|---|---|---|---|---|');
    for (const t of nw) L.push(`| ${t.symbol} | ${f(t.entry)} | ${f(t.stop)} | ${f(t.target)} | ${f(100 * riskPct(t.entry, t.stop), 1)} |`);
  } else L.push('None.');
  L.push('');
  const hit = [...openAll, ...closedAll].filter((t) => t.targetDate === session);
  L.push(`## Partial hit this session: 1/3 sold at the target (${hit.length})`, '');
  if (hit.length) {
    L.push('| Stock | Opened | Entry | Target | New stop (entry x 1.003) |', '|---|---|---|---|---|');
    for (const t of hit) L.push(`| ${t.symbol} | ${t.openDate}${counted(t)} | ${f(t.entry)} | ${f(t.target)} | ${f(t.entry * (1 + F2_CFG.comm / 100))} |`);
  } else L.push('None.');
  L.push('');
  const cl = closedAll.filter((t) => t.closeDate === session);
  L.push(`## Closed at this session's close (${cl.length})`, '');
  if (cl.length) {
    L.push('| Stock | Opened | Bars | Reason | Entry | Exit (blended) | Result % | R |', '|---|---|---|---|---|---|---|---|');
    for (const t of cl) L.push(`| ${t.symbol} | ${t.openDate}${counted(t)} | ${t.bars} | ${t.reason} | ${f(t.entry)} | ${f(t.exit)} | ${sg(t.pnl)} | ${sg(t.R, 2)} |`);
  } else L.push('None.');
  L.push('');
  L.push(`## Open positions (${openAll.length})`, '');
  if (openAll.length) {
    L.push('| Stock | Opened | Bars | Entry | Stop now (close at or below) | Target | Next action | Last close | Open % | Bars left |', '|---|---|---|---|---|---|---|---|---|---|');
    for (const t of [...openAll].sort((a, b) => (a.openDate < b.openDate ? 1 : a.openDate > b.openDate ? -1 : a.symbol < b.symbol ? -1 : 1))) {
      const next = !t.targetHit ? `sell 1/3 at ${f(t.target)}; all out on a close <= ${f(t.curStop)}`
        : `rest out on a close < SMA20 (${f(t.sma20)})${t.trailActive ? '' : ' from bar 4'} or <= ${f(t.curStop)}`;
      L.push(`| ${t.symbol} | ${t.openDate}${counted(t)} | ${t.bars} | ${f(t.entry)} | ${f(t.curStop)} | ${t.targetHit ? 'done ' + t.targetDate : f(t.target)} | ${next} | ${f(t.lastClose)} | ${sg(t.openPct)} | ${t.barsLeft} |`);
    }
  } else L.push('None.');
  L.push('');
  const r = f2Record(log);
  L.push(`## Forward record since ${log.start}`, '');
  L.push(`Trades opened on or after ${log.start}, logged on the day they were seen (\`forward/f2-paper-log.json\`). Positions opened before the start are shown above for reference and never counted.`, '');
  L.push(`- Closed ${r.closed}, wins ${r.wins}${r.closed ? ` (${r.wr.toFixed(1)}%)` : ''}, PF ${r.pf === null ? '-' : r.pf.toFixed(2)}, net ${r.closed ? sg(r.net) + '%' : '-'}, average ${r.closed ? sg(r.avg, 2) + '%' : '-'} per trade, total loss ${r.closed ? sg(r.totalLoss) + '%' : '-'}, longest losing streak ${r.streak} (current ${r.curStreak}); still open ${r.open}.`);
  L.push(`- Reference: ${F2_REF}. Partial-then-breakeven exits make many small scratches, so expect the forward WR nearer the realistic-fills figure; a few dozen closed trades are needed before the numbers mean much.`);
  if (r.flagged.length) L.push(`- Flagged (data revised after logging): ${r.flagged.join(', ')}`);
  L.push('');
  return L.join('\n');
}
