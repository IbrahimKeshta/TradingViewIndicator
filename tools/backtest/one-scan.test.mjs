// node --test tools/backtest/one-scan.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { runBo } from './bo-model.mjs';
import { runOneUniverse, newOneLog, updateOneLog, oneRecord, renderOneLatest, ONE_CFG } from './one-scan.mjs';

// 300 quiet bars around 10 (a 1% daily range), then the given closes.
function bars(tail) {
  const out = [];
  let t = Date.UTC(2020, 0, 1) / 1000;
  const push = (c) => { const d = new Date(t * 1000).toISOString().slice(0, 10); out.push({ time: t, date: d, open: c, high: c * 1.005, low: c * 0.995, close: c, volume: 1000 }); t += 86400; };
  for (let i = 0; i < 300; i++) push(10 + 0.05 * Math.sin(i / 3));
  for (const c of tail) push(c);
  return out;
}

test('live mode: a breakout on the last bar is an open position with target and stop at 3 ATR', () => {
  const b = bars([10.5]);
  const rows = runBo('AAA', b, ONE_CFG, { live: true });
  assert.equal(rows.length, 0);
  const o = rows.openPos;
  assert.ok(o, 'open position');
  assert.equal(o.open, b.at(-1).date);
  assert.equal(o.src, 'BO');
  assert.ok(Math.abs(o.target - (o.entry + 3 * o.atr)) < 1e-9);
  assert.ok(Math.abs(o.stop - (o.entry - 3 * o.atr)) < 1e-9);
  assert.equal(o.targetHit, false);
  // the backtest mode skips the last two bars, so nothing opens there
  assert.equal(runBo('AAA', b, ONE_CFG).openPos, null);
});

test('a close at or below the stop closes the whole position with reason Stop', () => {
  const rows = runBo('AAA', bars([10.5, 10.4, 9.0, 9.0]), ONE_CFG, { live: true });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].reason, 'Stop');
  assert.equal(rows[0].targetHit, false);
  assert.ok(rows[0].pnl < 0);
  assert.equal(rows.openPos, null);
});

test('the forward log is append-only, filtered by the start, and records a close once', () => {
  const log = newOneLog('2026-11-26', '2026-11-29');
  const open = { symbol: 'AAA', src: 'BO', openDate: '2026-11-30', entry: 10, stop: 9, target: 11, targetHit: false, lastClose: 10.2, openPct: 2 };
  const early = { ...open, symbol: 'BBB', openDate: '2026-11-20' };
  updateOneLog(log, [], [open, early], '2026-11-30');
  assert.deepEqual(Object.keys(log.trades), ['AAA|2026-11-30|ONE']);
  updateOneLog(log, [], [{ ...open, entry: 10.001, lastClose: 10.4, openPct: 4 }], '2026-12-01');
  assert.equal(log.trades['AAA|2026-11-30|ONE'].entry, 10, 'first-seen prices are never rewritten');
  assert.equal(log.trades['AAA|2026-11-30|ONE'].openPct, 4);
  const closed = { ...open, closeDate: '2026-12-02', exit: 11.5, reason: 'Target, then Trail', targetHit: true, pnl: 14.7 };
  updateOneLog(log, [closed], [], '2026-12-02');
  updateOneLog(log, [{ ...closed, pnl: 99 }], [], '2026-12-03');
  const e = log.trades['AAA|2026-11-30|ONE'];
  assert.equal(e.status, 'closed');
  assert.equal(e.pnl, 14.7, 'a close is recorded once');
  const r = oneRecord(log);
  assert.equal(r.closed, 1); assert.equal(r.wins, 1); assert.equal(r.open, 0);
});

test('an open trade that disappears from a later scan is flagged vanished, not deleted', () => {
  const log = newOneLog('2026-11-26', '2026-11-29');
  updateOneLog(log, [], [{ symbol: 'AAA', src: 'PB', openDate: '2026-11-30', entry: 10, stop: 9, target: 11, targetHit: false, lastClose: 10, openPct: 0 }], '2026-11-30');
  updateOneLog(log, [], [], '2026-12-01');
  assert.equal(log.trades['AAA|2026-11-30|ONE'].vanished, '2026-12-01');
});

test('runOneUniverse and the report run end to end on synthetic bars', () => {
  const b = bars([10.5]);
  const { closedAll, openAll } = runOneUniverse({ AAA: b, BBB: b.slice(0, 100) }, {}, {});
  assert.equal(openAll.length, 1);
  assert.equal(openAll[0].symbol, 'AAA');
  const log = updateOneLog(newOneLog(b.at(-1).date, b.at(-1).date), closedAll, openAll, b.at(-1).date);
  const text = renderOneLatest({ session: b.at(-1).date, symbols: ['AAA', 'BBB'], closedAll, openAll, log });
  assert.match(text, /## Buy: new entries at this session's close \(1\)/);
  assert.match(text, /\| AAA \| BO \|/);
});
