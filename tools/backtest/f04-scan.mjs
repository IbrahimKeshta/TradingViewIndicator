// Paper forward scan of model F-04 (round 5, tools/backtest/r5-hybrid.mjs variant F-04; docs/backtests/2026-12-11-r5-*.md).
// Paper only: nothing shipped (Pine, ThndrX, ONE) depends on it. F-04 FAILED the round-5 gate on DISCOVERY (2/7) and is not a
// candidate; this log only watches how it behaves on unseen days next to the ONE and F2 logs.
//
// Rules, daily dividend-adjusted EGX bars, long only, one position per stock (r5 config
// { partial: 'none', mid: null, runner: ['choch', 'mb'], lock: false, cap: null, stop: 'atr' }):
//   eligible bar i: i >= 260, ATR14 >= 0.5% of the close, the prior bar's 20-bar volume SMA > 0, flat in the stock.
//   signal: One Position's entries, the first of BO (first close above the prior 120-bar high), ICT PB, ICT TR (EGX Daily
//           preset; BO wins a tie).
//   entry:  at the NEXT open (bar i+1), + 0.1% (EGX30) / 0.2% (others) slippage.
//   stop:   entry open - 3 ATR14 (ATR of the signal bar). A close at or below it -> sell everything at the next open.
//   runner: no partial sale. Once the high has cleared entry + 3 ATR by max(tick, 0.1%) ("armed"), and from bar i+4 on, the
//           first close where an ICT internal bearish CHoCH prints OR EGX100 breadth (share of EGX100 stocks closing above
//           their own SMA50) is below 35% -> sell everything at the next open. No time cap, no profit lock.
//   result % = exit open vs entry open with slippage both sides - 0.30% commission.
// So every exit is decided on a close and filled at the next open: when the signal is on the last finished bar the
// position is still open with "exit pending at the next open", and a signal on the last bar is a "buy at the next open".
//
// Signals and detector states come from r5-hybrid.mjs ctx (bo-model prep, the ICT engine, r4 detSeries, breadth); the trade
// walk below is a standalone re-implementation of simH for this one config with a live mode. f04-scan.test.mjs holds it to
// simH trade for trade over the whole EGX100 history under both exit fills (paper: next open; research: at the close).
import { ctx, buildMarket } from './r5-hybrid.mjs';
import { slipFor } from './one-validate.mjs';
import { spansJump } from './standard-report.mjs';

export const F04_CFG = Object.freeze({ partial: 'none', mid: null, runner: ['choch', 'mb'], lock: false, cap: null, stop: 'atr' });
export const F04_RULES = Object.freeze({ firstBar: 260, minAtrPct: 0.005, look: 120, sAtr: 3, actAtr: 3, runnerFrom: 4, comm: 0.30, breadthTh: 35 });
// fills: paper = the forward log (next-open entry and exits); research = r5 "real" (next-open entry, exits at the close)
export const F04_FILLS = Object.freeze({
  paper: Object.freeze({ nextOpen: true, slip: true, tgtBuf: true, exitNextOpen: true }),
  research: Object.freeze({ nextOpen: true, slip: true, tgtBuf: true }),
});
export const F04_START = '2026-12-13';

// S: { symbols, bars, meta, indexBars } over the EGX100 universe (breadth is measured on S itself).
export function f04Context(S) { const M = buildMarket(S); return { X: ctx(S, M), M }; }

// p = X.prep[sym], ict = X.ict[sym], d = X.D[sym] (d.st.choch, d.st.mb). opt: fills flags, mintick, live.
// Backtest mode = simH(F04_CFG): signals up to bar n-3, a trade without an exit fill in the data is skipped.
// Live mode: signals up to the last bar; returns rows plus rows.openPos (still held, maybe exit pending) and rows.pendingEntry.
export function simF04(sym, p, ict, d, opt = {}) {
  const R = F04_RULES, { C, H, O } = p, n = C.length, hi = p.hiN[R.look], bars = p.bars;
  const slip = opt.slip ? slipFor(sym) / 100 : 0, tick = opt.mintick ?? 0.01, buf = (x) => (opt.tgtBuf ? x + Math.max(tick, 0.001 * x) : x);
  const boHit = (k) => k >= 2 && C[k] > hi[k - 1] && C[k - 1] <= hi[k - 2];
  const signal = (i) => (boHit(i) ? 'BO' : ict?.PB?.has(i) ? 'PB' : ict?.TR?.has(i) ? 'TR' : null);
  const why = (i) => [d.st.choch[i] ? 'CHoCH' : '', d.st.mb[i] ? 'breadth < 35%' : ''].filter(Boolean).join(' + ');
  // walk from the signal bar i0: the exit SIGNAL bar, or null when the data ends first
  const walk = (i0, e, a) => {
    const stp = e - R.sAtr * a, armAt = buf(e + R.actAtr * a);
    let act = -1;
    for (let i = i0 + 1; i < n; i++) {
      if (act < 0) {
        if (C[i] <= stp) return { j: i, act, reason: 'Stop' };
        if (H[i] >= armAt) act = i;
        continue;
      }
      if (C[i] <= stp) return { j: i, act, reason: 'Target, then Stop' };
      if (i > i0 + R.runnerFrom - 1 && (d.st.choch[i] || d.st.mb[i])) return { j: i, act, reason: 'Target, then Runner', why: why(i) };
    }
    return { j: -1, act };
  };
  const rows = [];
  rows.openPos = null; rows.pendingEntry = null;
  const end = opt.live ? n : n - 2;
  let busyUntil = -1;
  for (let i = R.firstBar; i < end; i++) {
    if (i <= busyUntil) continue;
    if (!(p.atr[i] / C[i] >= R.minAtrPct) || !(p.vol20[i - 1] > 0)) continue;
    const src = signal(i);
    if (!src) continue;
    const a = p.atr[i];
    if (opt.nextOpen && i + 1 >= n) { // live: signal on the last finished bar
      rows.pendingEntry = { sym, src, signalDate: bars[i].date, signalIdx: i, atr: a, lastClose: C[i], stopDistance: R.sAtr * a };
      break;
    }
    const e = opt.nextOpen ? O[i + 1] : C[i];
    if (!(e > 0)) continue;
    const sd = R.sAtr * a, x = walk(i, e, a), entryIdx = opt.nextOpen ? i + 1 : i;
    const fillIdx = x.j < 0 ? -1 : opt.exitNextOpen ? x.j + 1 : x.j;
    if (x.j < 0 || fillIdx >= n) {
      if (!opt.live) { if (x.j >= 0) busyUntil = x.j; continue; } // simH: no exit fill in the data -> skipped
      const last = n - 1;
      rows.openPos = { sym, src, signalDate: bars[i].date, signalIdx: i, open: bars[entryIdx].date, openIdx: entryIdx, entry: e, stop: e - sd, atr: a,
        stopPct: 100 * sd / e, armLevel: buf(e + R.actAtr * a), armed: x.act >= 0, armedDate: x.act >= 0 ? bars[x.act].date : null,
        runnerLive: x.act >= 0 && last > i + R.runnerFrom - 1, lastDate: bars[last].date, lastClose: C[last], barsHeld: last - entryIdx,
        choch: !!d.st.choch[last], mb: !!d.st.mb[last],
        exitPending: x.j >= 0 ? { signalDate: bars[x.j].date, reason: x.reason, why: x.why || (x.reason === 'Stop' || x.reason === 'Target, then Stop' ? 'close <= stop' : '') } : null };
      break;
    }
    busyUntil = x.j;
    const price = opt.exitNextOpen ? O[fillIdx] : C[fillIdx];
    const pnl = 100 * ((price * (1 - slip)) / (e * (1 + slip)) - 1) - R.comm, stopPct = 100 * sd / e;
    rows.push({ sym, src, open: bars[i].date, close: bars[fillIdx].date, entryDate: bars[entryIdx].date, exitSignalDate: bars[x.j].date, pnl, R: pnl / stopPct,
      stopPct, bars: fillIdx - i, reason: x.reason, why: x.why || '', targetHit: x.act >= 0, openIdx: i, closeIdx: fillIdx, entry: e, stop: e - sd, exit: price });
  }
  return rows;
}

// whole universe (EGX100 S), paper fills by default. Closed trades of the full history, open positions and pending buys;
// trades held across an unadjusted restructuring (jumpDays) are left out.
export function runF04Universe(S, { fills = 'paper', context } = {}) {
  const { X, M } = context || f04Context(S), F = F04_FILLS[fills];
  const closedAll = [], openAll = [], pending = [], lastDate = {};
  let excluded = 0;
  for (const s of S.symbols) {
    const bars = S.bars[s];
    if (!bars.length) continue;
    lastDate[s] = bars[bars.length - 1].date;
    const rows = simF04(s, X.prep[s], X.ict[s], X.D[s], { ...F, mintick: S.meta[s]?.mintick ?? 0.01, live: true });
    for (const r of rows) {
      if (spansJump(X.jumps, r)) { excluded++; continue; }
      closedAll.push({ symbol: s, src: r.src, signalDate: r.open, openDate: r.entryDate, closeDate: r.close, exitSignalDate: r.exitSignalDate, entry: r.entry,
        stop: r.stop, exit: r.exit, reason: r.reason, why: r.why, armed: r.targetHit, pnl: r.pnl, R: r.R, bars: r.bars });
    }
    const o = rows.openPos;
    if (o) {
      if (spansJump(X.jumps, { sym: s, open: o.signalDate, close: o.lastDate })) { excluded++; }
      else openAll.push({ symbol: s, src: o.src, signalDate: o.signalDate, openDate: o.open, entry: o.entry, stop: o.stop, stopPct: o.stopPct, armLevel: o.armLevel,
        armed: o.armed, armedDate: o.armedDate, runnerLive: o.runnerLive, lastClose: o.lastClose, bars: o.barsHeld, choch: o.choch, mb: o.mb,
        exitPending: o.exitPending, openPct: 100 * (o.lastClose / o.entry - 1) });
    }
    if (rows.pendingEntry) pending.push({ symbol: s, ...rows.pendingEntry });
  }
  const k = M.BR.dates.length - 1;
  return { closedAll, openAll, pending, lastDate, excluded, breadth: { date: M.BR.dates[k], value: M.BR.b50[k] } };
}

// ---- forward log (append-only, as f2-scan.mjs / one-scan.mjs) -----------------------------------------------------------------
export const f04Key = (sym, openDate) => `${sym}|${openDate}|F04`;
export function newF04Log(session, start = F04_START) {
  return { model: 'F-04 (paper)', config: F04_CFG, fills: 'entry and every exit at the next open after the signal close; 0.1%/0.2% slippage per side; 0.30% commission',
    data: 'TradingView daily, dividend-adjusted (data/egx-div, EGX100)', start, created: session, trades: {} };
}
const rpct = (t) => +(100 * (t.entry - t.stop) / t.entry).toFixed(3);
// openDate = the entry fill date (next open after the signal). A trade is written the first time it is seen and never
// rewritten; its close is added once; a recomputed trade whose risk % moved by more than 1 pt of entry is flagged `revised`,
// a missing open one `vanished`. The first run also stores the open positions as context (before the start, never counted).
export function updateF04Log(log, closedAll, openAll, session) {
  if (!log.contextAtStart) log.contextAtStart = { session, positions: openAll.filter((t) => t.openDate < log.start).map((t) => ({ symbol: t.symbol, src: t.src, openDate: t.openDate,
    entry: +t.entry.toFixed(4), stop: +t.stop.toFixed(4), bars: t.bars, openPct: +t.openPct.toFixed(2), armed: t.armed, exitPending: t.exitPending })) };
  const seen = new Set();
  const upsert = (t, closed) => {
    const k = f04Key(t.symbol, t.openDate);
    seen.add(k);
    let e = log.trades[k];
    if (!e) e = log.trades[k] = { symbol: t.symbol, src: t.src, signalDate: t.signalDate, openDate: t.openDate, firstSeen: session, entry: t.entry, stop: t.stop, rPct: rpct(t), status: 'open' };
    else if (Math.abs(e.rPct - rpct(t)) > 1 && !e.revised) e.revised = { on: session, entry: t.entry, stop: t.stop };
    if (t.armed && !e.armedSeen && e.status === 'open') e.armedSeen = session;
    if (closed && e.status === 'open') Object.assign(e, { status: 'closed', closeDate: t.closeDate, exitSignalDate: t.exitSignalDate, closedSeen: session, reason: t.reason,
      why: t.why, exit: t.exit, pnl: +t.pnl.toFixed(3), R: +t.R.toFixed(3) });
    else if (!closed && e.status === 'open') Object.assign(e, { lastSeen: session, armed: t.armed, lastClose: t.lastClose, openPct: +t.openPct.toFixed(2), bars: t.bars,
      exitPending: t.exitPending || null });
  };
  for (const t of closedAll) if (t.openDate >= log.start) upsert(t, true);
  for (const t of openAll) if (t.openDate >= log.start) upsert(t, false);
  for (const [k, e] of Object.entries(log.trades)) if (!seen.has(k) && e.status === 'open' && !e.vanished) e.vanished = session;
  log.updated = session;
  log.lastRun = new Date().toISOString();
  return log;
}

const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null; };
export function f04Record(log) {
  const all = Object.values(log.trades);
  const c = all.filter((e) => e.status === 'closed').sort((a, b) => (a.closeDate + a.openDate + a.symbol < b.closeDate + b.openDate + b.symbol ? -1 : 1));
  const W = c.filter((e) => e.pnl > 0).map((e) => e.pnl), Lo = c.filter((e) => e.pnl <= 0).map((e) => e.pnl), sum = (a) => a.reduce((x, y) => x + y, 0);
  let streak = 0, run = 0;
  for (const e of c) { run = e.pnl > 0 ? 0 : run + 1; streak = Math.max(streak, run); }
  const avgW = W.length ? sum(W) / W.length : null, avgL = Lo.length ? sum(Lo) / Lo.length : null;
  return { closed: c.length, wins: W.length, wr: c.length ? 100 * W.length / c.length : null, net: sum([...W, ...Lo]), avg: c.length ? sum([...W, ...Lo]) / c.length : null,
    medWin: med(W), medLoss: med(Lo), payoff: avgW !== null && avgL ? avgW / -avgL : null, share02: c.length ? 100 * W.filter((x) => x <= 2).length / c.length : null,
    totalLoss: sum(Lo), pf: Lo.length && sum(Lo) < 0 ? sum(W) / -sum(Lo) : null, streak, curStreak: run, open: all.filter((e) => e.status === 'open').length,
    flagged: all.filter((e) => e.revised || e.vanished).map((e) => `${e.symbol} ${e.openDate} ${e.vanished ? 'vanished' : 'revised'}`) };
}

// ---- report ------------------------------------------------------------------------------------------------------------------
export const F04_REF = 'paper fills (next-open entry and exits), NOT out-of-sample: DISCOVERY (EGX100, closed before 2020, in-sample) 1,610 trades, 48.6% WR, '
  + 'median win +16.1% / median loss -12.0%, payoff 2.64, streak 21; CONFIRM-1 (EGX100, opened 2020+, quasi-OOS, reused) 1,391 trades, 55.5% WR, +16.9% / -11.8%, '
  + 'streak 11. F-04 FAILED the round-5 gate (2/7 on DISCOVERY)';
export function renderF04Latest({ session, symbols, stale = [], missing = [], closedAll, openAll, pending = [], log, excluded = 0, breadth, reference = F04_REF }) {
  const f = (x, dd = 3) => (Number.isFinite(x) ? x.toFixed(dd) : '-');
  const sg = (x, dd = 1) => (Number.isFinite(x) ? (x >= 0 ? '+' : '') + x.toFixed(dd) : '-');
  const counted = (t) => (t.openDate >= log.start ? '' : ' (before start)');
  const L = [];
  L.push(`# F-04 paper scan: session ${session}`, '');
  L.push(`Paper forward log, not a shipped model (F-04 failed the round-5 gate; this only watches it). One position per stock over ${symbols.length} EGX30/EGX70 stocks, dividend-adjusted daily bars.`);
  L.push('**Entry:** One Position\'s signals (first close above the prior 120-bar high, ICT PB, ICT TR), bought at the **next open**. **Stop:** entry - 3 ATR14; a close at or below it sells everything at the next open. **No partial sale.** Once the high has cleared entry + 3 ATR ("armed") and from the 4th bar, the first close with an ICT bearish CHoCH or EGX100 breadth below 35% sells everything at the next open. No time cap.');
  L.push('Result % = exit open vs entry open with 0.1% (EGX30) / 0.2% (others) slippage per side, minus 0.30% commission. Open % is the raw price move from the entry open.');
  if (breadth) L.push('', `EGX100 breadth (share above own SMA50) on ${breadth.date}: **${f(breadth.value, 1)}%**${breadth.value < F04_RULES.breadthTh ? ' - BELOW 35%: every armed position exits at the next open' : ' (exit line 35%)'}.`);
  if (stale.length || missing.length) L.push('', `Data: ${stale.length ? `stale (last bar before ${session}): ${stale.join(', ')}` : ''}${stale.length && missing.length ? '; ' : ''}${missing.length ? `no CSV: ${missing.join(', ')}` : ''}.`);
  if (excluded) L.push('', `${excluded} trade(s) in the full history held across an unadjusted share restructuring are left out of the scan and the log.`);
  L.push('');
  L.push(`## Buy at the next open (${pending.length})`, '', 'Signal on this session\'s close. Stop = the fill price - the 3-ATR distance shown.', '');
  if (pending.length) {
    L.push('| Stock | Signal | Last close | ATR14 | Stop distance (3 ATR) | Stop if filled at the last close | Stop % |', '|---|---|---|---|---|---|---|');
    for (const t of pending) L.push(`| ${t.symbol} | ${t.src} | ${f(t.lastClose)} | ${f(t.atr)} | ${f(t.stopDistance)} | ${f(t.lastClose - t.stopDistance)} | ${f(100 * t.stopDistance / t.lastClose, 1)} |`);
  } else L.push('None.');
  L.push('');
  const ex = openAll.filter((t) => t.exitPending);
  L.push(`## Sell at the next open: exit signalled on this session's close (${ex.length})`, '');
  if (ex.length) {
    L.push('| Stock | Opened | Bars | Entry | Stop | Reason | Last close | Open % |', '|---|---|---|---|---|---|---|---|');
    for (const t of ex) L.push(`| ${t.symbol} | ${t.openDate}${counted(t)} | ${t.bars} | ${f(t.entry)} | ${f(t.stop)} | ${t.exitPending.reason}${t.exitPending.why ? ` (${t.exitPending.why})` : ''} | ${f(t.lastClose)} | ${sg(t.openPct)} |`);
  } else L.push('None.');
  L.push('');
  const cl = closedAll.filter((t) => t.closeDate === session);
  L.push(`## Closed at this session's open (${cl.length})`, '');
  if (cl.length) {
    L.push('| Stock | Opened | Bars | Reason | Entry | Exit (open) | Result % | R |', '|---|---|---|---|---|---|---|---|');
    for (const t of cl) L.push(`| ${t.symbol} | ${t.openDate}${counted(t)} | ${t.bars} | ${t.reason}${t.why ? ` (${t.why})` : ''} | ${f(t.entry)} | ${f(t.exit)} | ${sg(t.pnl)} | ${sg(t.R, 2)} |`);
  } else L.push('None.');
  L.push('');
  L.push(`## Open positions (${openAll.length})`, '');
  if (openAll.length) {
    L.push('| Stock | Src | Opened | Days held | Entry | Stop (close at or below) | Armed (+3 ATR) | Next action | Last close | Open % |', '|---|---|---|---|---|---|---|---|---|---|');
    for (const t of [...openAll].sort((a, b) => (a.openDate < b.openDate ? 1 : a.openDate > b.openDate ? -1 : a.symbol < b.symbol ? -1 : 1))) {
      const next = t.exitPending ? `**SELL at the next open** (${t.exitPending.reason})`
        : t.armed ? `out on a close <= stop, a CHoCH or breadth < 35%${t.runnerLive ? '' : ' (from bar 4)'}` : `out on a close <= stop; arms at a high >= ${f(t.armLevel)}`;
      L.push(`| ${t.symbol} | ${t.src} | ${t.openDate}${counted(t)} | ${t.bars} | ${f(t.entry)} | ${f(t.stop)} | ${t.armed ? 'yes ' + t.armedDate : 'no'} | ${next} | ${f(t.lastClose)} | ${sg(t.openPct)} |`);
    }
  } else L.push('None.');
  L.push('');
  const r = f04Record(log);
  L.push(`## Forward record since ${log.start}`, '');
  L.push(`Trades whose entry fill is on or after ${log.start}, logged on the day they were seen (\`forward/f04-paper-log.json\`). Positions opened before the start are shown above for reference and never counted.`, '');
  L.push(`- Closed ${r.closed}, wins ${r.wins}${r.closed ? ` (${r.wr.toFixed(1)}%)` : ''}; median win ${r.medWin === null ? '-' : sg(r.medWin) + '%'}, median loss ${r.medLoss === null ? '-' : sg(r.medLoss) + '%'}, payoff ${r.payoff === null ? '-' : r.payoff.toFixed(2)}, wins of 0-2% ${r.share02 === null ? '-' : r.share02.toFixed(0) + '% of trades'}.`);
  L.push(`- Net ${r.closed ? sg(r.net) + '%' : '-'} (average ${r.closed ? sg(r.avg, 2) + '%' : '-'}), total loss ${r.closed ? sg(r.totalLoss) + '%' : '-'}, PF ${r.pf === null ? '-' : r.pf.toFixed(2)}, longest losing streak ${r.streak} (current ${r.curStreak}); still open ${r.open}.`);
  L.push(`- Reference: ${reference}. A few dozen closed trades are needed before the forward numbers mean much.`);
  if (r.flagged.length) L.push(`- Flagged (data revised after logging): ${r.flagged.join(', ')}`);
  L.push('');
  return L.join('\n');
}
