// node --test tools/backtest/f04-scan.test.mjs
// The parity tests need the EGX data (data/egx-div, only in the main checkout); set F04_DATA to point elsewhere. They are
// skipped when the data is missing.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadEgx100 } from './win-loss-search.mjs';
import { spansJump } from './standard-report.mjs';
import { simH, runH, disc, conf1 } from './r5-hybrid.mjs';
import { met } from './one-validate.mjs';
import { simF04, runF04Universe, f04Context, newF04Log, updateF04Log, f04Record, renderF04Latest, F04_CFG, F04_FILLS } from './f04-scan.mjs';

const DATA = process.env.F04_DATA || 'G:/tradingViewIndicator/data/egx-div';
const hasData = fs.existsSync(DATA + '/COMI.csv');
let cache = null;
const full = () => (cache ||= (() => { const U = loadEgx100(DATA); return { U, C: f04Context(U) }; })());
const key = (r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(9)}|${r.reason}`;

test('parity: backtest-mode simF04 = simH(F-04) trade for trade over the whole EGX100 history, paper and research fills', { skip: !hasData && 'no data' }, () => {
  const { U, C: { X } } = full();
  for (const [name, F] of Object.entries(F04_FILLS)) {
    const mine = [], ref = [];
    for (const s of U.symbols) {
      const o = { ...F, mintick: U.meta[s]?.mintick ?? 0.01 };
      for (const r of simF04(s, X.prep[s], X.ict[s], X.D[s], o)) if (!spansJump(X.jumps, r)) mine.push(r);
      for (const r of simH(s, X.prep[s], X.ict[s], X.D[s], X.piv[s], F04_CFG, o)) if (!spansJump(X.jumps, r)) ref.push(r);
    }
    assert.ok(ref.length > 3000, `${name}: ${ref.length} reference trades`);
    assert.deepEqual(mine.map(key), ref.map(key), name);
    const reasons = new Set(ref.map((r) => r.reason));
    for (const k of ['Stop', 'Target, then Runner', 'Target, then Stop']) assert.ok(reasons.has(k), `${name} covers ${k}`);
    console.log(`# ${name} fills: ${ref.length} trades identical; WR ${met(ref).wr.toFixed(1)}%`);
  }
});

test('the research fills reproduce the published round-5 F-04 rows (DISCOVERY 1,611 / 49.4%; CONFIRM-1 1,393 / 55.3%)', { skip: !hasData && 'no data' }, () => {
  const { U, C: { X } } = full();
  const rows = runH(U, X, F04_CFG, 'real'), d = met(disc(rows)), c = met(conf1(rows));
  assert.equal(d.n, 1611); assert.equal(d.wr.toFixed(1), '49.4');
  assert.equal(c.n, 1393); assert.equal(c.wr.toFixed(1), '55.3');
});

test('live mode on the full data: closed trades = the backtest trades; open positions start after them', { skip: !hasData && 'no data' }, () => {
  const { U, C } = full();
  const u = runF04Universe(U, { context: C });
  const bt = [];
  for (const s of U.symbols) for (const r of simF04(s, C.X.prep[s], C.X.ict[s], C.X.D[s], { ...F04_FILLS.paper, mintick: U.meta[s]?.mintick ?? 0.01 })) if (!spansJump(C.X.jumps, r)) bt.push(r);
  // simH skips a trade that has no exit by the data end WITHOUT blocking the stock, so near the end it can make a later,
  // overlapping trade while the first one is still held. Live mode holds the first one (as a real position would); those
  // overlapping backtest trades are the only allowed difference.
  const held = Object.fromEntries(u.openAll.map((o) => [o.symbol, o.signalDate]));
  const btLive = bt.filter((r) => !(held[r.sym] && r.open > held[r.sym]));
  console.log(`# live: ${bt.length - btLive.length} backtest trade(s) overlap a still-held position: ${bt.filter((r) => !btLive.includes(r)).map((r) => r.sym + ' ' + r.open).join(', ')}`);
  assert.ok(bt.length - btLive.length <= 5);
  assert.deepEqual(u.closedAll.map((t) => `${t.symbol}|${t.signalDate}|${t.closeDate}|${t.pnl}`), btLive.map((r) => `${r.sym}|${r.open}|${r.close}|${r.pnl}`));
  for (const o of u.openAll) {
    const last = u.closedAll.filter((t) => t.symbol === o.symbol).at(-1);
    assert.ok(!last || last.closeDate <= o.openDate, o.symbol);
  }
  console.log(`# live: ${u.closedAll.length} closed, ${u.openAll.length} open, ${u.pending.length} pending buys, breadth ${u.breadth.value.toFixed(1)}% on ${u.breadth.date}`);
});

test('no look-ahead: a scan on data cut at a past date closes only trades the full history also makes, with the same result', { skip: !hasData && 'no data' }, () => {
  const { U, C } = full(), F = runF04Universe(U, { context: C });
  const fullKeys = new Map(F.closedAll.map((t) => [`${t.symbol}|${t.openDate}`, t]));
  for (const cut of ['2022-06-30', '2025-03-31']) {
    const cutB = (b) => b.filter((x) => x.date <= cut);
    const S = { ...U, bars: Object.fromEntries(U.symbols.map((s) => [s, cutB(U.bars[s])])), indexBars: Object.fromEntries(Object.entries(U.indexBars).map(([k, b]) => [k, cutB(b)])) };
    const u = runF04Universe(S);
    let n = 0, pend = 0;
    for (const t of u.closedAll) {
      const g = fullKeys.get(`${t.symbol}|${t.openDate}`);
      assert.ok(g, `${cut}: ${t.symbol} ${t.openDate} closed in the cut scan but missing from the full history`);
      assert.equal(g.closeDate, t.closeDate, `${cut} ${t.symbol} ${t.openDate}`); assert.equal(g.pnl, t.pnl); n++;
    }
    for (const o of u.openAll) {
      const g = fullKeys.get(`${o.symbol}|${o.openDate}`) || F.openAll.find((x) => x.symbol === o.symbol && x.openDate === o.openDate);
      assert.ok(g, `${cut}: open ${o.symbol} ${o.openDate} not in the full history`);
      assert.ok(Math.abs(g.entry - o.entry) < 1e-9);
      if (o.exitPending) { pend++; assert.equal(g.exitSignalDate, o.exitPending.signalDate, `${cut} pending ${o.symbol}`); }
      else if (g.exitSignalDate) assert.ok(g.exitSignalDate > cut, `${cut} ${o.symbol}: the full history exits on ${g.exitSignalDate}`);
    }
    for (const p of u.pending) assert.ok(fullKeys.has(`${p.symbol}|${U.bars[p.symbol].find((b) => b.date > cut).date}`) || F.openAll.some((x) => x.symbol === p.symbol && x.signalDate === p.signalDate), `${cut}: pending ${p.symbol}`);
    assert.ok(n > 1000, `${cut}: ${n} closed trades compared`);
    console.log(`# cut ${cut}: ${n} closed identical, ${u.openAll.length} open (${pend} exit pending), ${u.pending.length} pending buys`);
  }
});

// ---- synthetic walker tests ---------------------------------------------------------------------------------------------------
// 300 flat bars at 10 (ATR 0.1 set directly, 120-bar high 10.05), a PB signal on bar 280, then the given tail of
// { o, h, c, choch, mb } bars from bar 281 on.
function mk(tail, { pbAt = 280, n0 = 281 } = {}) {
  const rows = [];
  for (let i = 0; i < n0; i++) rows.push({ o: 10, h: 10.05, c: 10 });
  rows.push(...tail);
  const n = rows.length, f = (k) => Float64Array.from(rows, (r) => r[k]);
  const bars = rows.map((r, i) => ({ date: new Date(Date.UTC(2020, 0, 1) + i * 864e5).toISOString().slice(0, 10), time: i, open: r.o, high: r.h, low: Math.min(r.o, r.c), close: r.c }));
  const p = { bars, C: f('c'), H: f('h'), O: f('o'), atr: new Float64Array(n).fill(0.1), vol20: new Float64Array(n).fill(1000), hiN: { 120: new Float64Array(n).fill(1e9) } };
  const d = { st: { choch: Uint8Array.from(rows, (r) => (r.choch ? 1 : 0)), mb: Uint8Array.from(rows, (r) => (r.mb ? 1 : 0)) } };
  return { p, ict: { PB: new Set([pbAt]), TR: new Set() }, d };
}
const P = F04_FILLS.paper;
const run = (x, o = {}) => simF04('ZZZ', x.p, x.ict, x.d, { ...P, ...o });
const bar = (c, o = {}) => ({ o: c, h: c, c, ...o });

test('entry at the next open; a close at or below entry - 3 ATR sells at the following open', () => {
  const x = mk([bar(10.2), bar(10.1), bar(9.85), bar(9.8), bar(9.5)]), r = run(x)[0];
  assert.equal(r.entry, 10.2); assert.ok(Math.abs(r.stop - 9.9) < 1e-12); assert.equal(r.entryDate, x.p.bars[281].date);
  assert.equal(r.reason, 'Stop'); assert.equal(r.exitSignalDate, x.p.bars[283].date); assert.equal(r.close, x.p.bars[284].date); assert.equal(r.exit, 9.8);
  assert.ok(Math.abs(r.pnl - (100 * ((9.8 * 0.998) / (10.2 * 1.002) - 1) - 0.3)) < 1e-12);
});

test('CHoCH / breadth only exit once armed (+3 ATR high cleared by max(tick, 0.1%)) and from bar 4', () => {
  // choch before arming is ignored; arming bar 282 (high 10.6 >= 10.3 + 0.0103); choch on bar 283 is before bar 4 (signal 280 -> from 284)
  const x = mk([bar(10.0), bar(10.4, { h: 10.6, choch: 1 }), bar(10.5, { choch: 1 }), bar(10.6, { mb: 1 }), bar(10.3)]);
  const r = run(x)[0];
  assert.equal(r.reason, 'Target, then Runner'); assert.equal(r.why, 'breadth < 35%');
  assert.equal(r.exitSignalDate, x.p.bars[284].date); assert.equal(r.close, x.p.bars[285].date); assert.equal(r.exit, 10.3);
  const notArmed = run(mk([bar(10.0), bar(10.2, { h: 10.305 }), bar(10.2), bar(10.2, { mb: 1, choch: 1 }), bar(10.2)]), { live: true });
  assert.equal(notArmed.length, 0); assert.ok(notArmed.openPos && !notArmed.openPos.armed && !notArmed.openPos.exitPending);
});

test('live: an exit signal on the last bar is "exit pending at the next open"; a signal on the last bar is a pending buy', () => {
  const x = mk([bar(10.0), bar(10.4, { h: 10.6 }), bar(10.5), bar(10.6, { choch: 1 })]);
  const rows = run(x, { live: true });
  assert.equal(rows.length, 0);
  const o = rows.openPos;
  assert.equal(o.openDate ?? o.open, x.p.bars[281].date); assert.equal(o.barsHeld, 3); assert.ok(o.armed);
  assert.deepEqual(o.exitPending, { signalDate: x.p.bars[284].date, reason: 'Target, then Runner', why: 'CHoCH' });
  assert.equal(run(x).length, 0, 'backtest mode drops a trade without an exit fill');
  const y = mk([], { pbAt: 280 }), pend = run(y, { live: true });
  assert.equal(pend.openPos, null); assert.equal(pend.pendingEntry.signalDate, y.p.bars[280].date); assert.ok(Math.abs(pend.pendingEntry.stopDistance - 0.3) < 1e-12);
});

test('research fills exit at the signal close instead', () => {
  const r = simF04('ZZZ', ...Object.values(mk([bar(10.2), bar(10.1), bar(9.85), bar(9.8), bar(9.5)])), { ...F04_FILLS.research })[0];
  assert.equal(r.exit, 9.85); assert.equal(r.close, r.exitSignalDate);
});

// ---- log and report ------------------------------------------------------------------------------------------------------------
const T = (o) => ({ symbol: 'AAA', src: 'BO', signalDate: '2026-12-13', openDate: '2026-12-14', entry: 10, stop: 9, armed: false, lastClose: 10.2, openPct: 2, bars: 1, exitPending: null, ...o });

test('the log is append-only, counts entries filled on/after the start, keeps the start-day context, records the close once', () => {
  const log = newF04Log('2026-12-10', '2026-12-13');
  updateF04Log(log, [], [T(), T({ symbol: 'OLD', openDate: '2026-12-01' })], '2026-12-14');
  assert.deepEqual(Object.keys(log.trades), ['AAA|2026-12-14|F04']);
  assert.deepEqual(log.contextAtStart.positions.map((p) => p.symbol), ['OLD']);
  const e = log.trades['AAA|2026-12-14|F04'];
  assert.equal(e.rPct, 10);
  updateF04Log(log, [], [T({ entry: 10.01, exitPending: { signalDate: '2026-12-15', reason: 'Stop', why: 'close <= stop' } })], '2026-12-15');
  assert.equal(e.entry, 10); assert.equal(e.exitPending.reason, 'Stop'); assert.ok(!e.revised);
  const closed = T({ closeDate: '2026-12-16', exitSignalDate: '2026-12-15', exit: 8.9, reason: 'Stop', why: '', pnl: -11.7, R: -1.17 });
  updateF04Log(log, [closed], [], '2026-12-16');
  updateF04Log(log, [{ ...closed, pnl: 5 }], [], '2026-12-17');
  assert.equal(e.status, 'closed'); assert.equal(e.pnl, -11.7); assert.equal(log.contextAtStart.session, '2026-12-14');
});

test('record: WR, medians, payoff, 0-2% share, total loss, streak; revised and vanished flags', () => {
  const log = newF04Log('2026-12-10', '2026-12-13');
  updateF04Log(log, [], [T(), T({ symbol: 'CCC' })], '2026-12-14');
  updateF04Log(log, [], [T({ stop: 7 })], '2026-12-15');
  assert.ok(log.trades['AAA|2026-12-14|F04'].revised); assert.equal(log.trades['CCC|2026-12-14|F04'].vanished, '2026-12-15');
  const c = (s, d, pnl) => T({ symbol: s, closeDate: d, exit: 10, reason: 'Stop', pnl, R: pnl / 10 });
  updateF04Log(log, [c('D1', '2026-12-20', 20), c('D2', '2026-12-21', -10), c('D3', '2026-12-22', -12), c('D4', '2026-12-23', 1.5), c('D5', '2026-12-24', -8)], [T({ stop: 7 })], '2026-12-24');
  const r = f04Record(log);
  assert.equal(r.closed, 5); assert.equal(r.wins, 2); assert.equal(r.wr, 40);
  assert.equal(r.medWin, 10.75); assert.equal(r.medLoss, -10); assert.equal(r.share02, 20); assert.equal(r.totalLoss, -30); assert.equal(r.streak, 2); assert.equal(r.curStreak, 1);
  assert.ok(Math.abs(r.payoff - 10.75 / 10) < 1e-12);
  const text = renderF04Latest({ session: '2026-12-24', symbols: ['AAA'], closedAll: [], openAll: [T({ exitPending: { signalDate: '2026-12-24', reason: 'Target, then Runner', why: 'CHoCH' } })], pending: [], log, breadth: { date: '2026-12-24', value: 30 } });
  assert.match(text, /## Sell at the next open: exit signalled on this session's close \(1\)/);
  assert.match(text, /BELOW 35%/);
  assert.match(text, /median win \+10\.8%, median loss -10\.0%/);
});
