// node --test tools/backtest/one-scan.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { runBo } from './bo-model.mjs';
import { runOneUniverse, newOneLog, updateOneLog, oneRecord, renderOneLatest, ONE_CFG } from './one-scan.mjs';
import { parseOneLog, diffOne } from './one-parity.mjs';

// 300 quiet bars around 10 (a 1% daily range), then the given tail: a close, or { close, high } for a custom bar.
function bars(tail, { volume = 1000 } = {}) {
  const out = [];
  let t = Date.UTC(2020, 0, 1) / 1000;
  const push = (x) => {
    const c = typeof x === 'number' ? x : x.close, h = typeof x === 'number' ? c * 1.005 : x.high;
    out.push({ time: t, date: new Date(t * 1000).toISOString().slice(0, 10), open: c, high: h, low: c * 0.995, close: c, volume });
    t += 86400;
  };
  for (let i = 0; i < 300; i++) push(10 + 0.05 * Math.sin(i / 3));
  for (const x of tail) push(x);
  return out;
}
const flat = (n, c) => Array.from({ length: n }, () => c);

test('exit bar does not reopen: a breakout on the bar the position closes is not taken', () => {
  // entry at 10.5 (bar 300), flat until the 120-bar cap (bar 420), whose close 10.6 is also a first close above the 120-day high
  const b = bars([10.5, ...flat(119, 10.5), 10.6, 10.6]);
  const rows = runBo('AAA', b, ONE_CFG, { live: true });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].reason, 'Time');
  assert.equal(rows[0].close, b[420].date);
  assert.ok(!rows.some((r) => r.open === b[420].date), 'nothing opens on the exit bar');
  assert.ok(!rows.openPos || rows.openPos.open !== b[420].date);
});

test('stop wins over target on the same bar', () => {
  const rows = runBo('AAA', bars([10.5, { close: 10.0, high: 11.0 }, 10.0, 10.0]), ONE_CFG, { live: true });
  assert.equal(rows[0].reason, 'Stop');
  assert.equal(rows[0].targetHit, false);
});

test('target on the 120th bar sells the rest at that close', () => {
  const rows = runBo('AAA', bars([10.5, ...flat(119, 10.5), { close: 10.55, high: 11.0 }, 10.55]), ONE_CFG, { live: true });
  assert.equal(rows[0].reason, 'Target, then Time');
  assert.equal(rows[0].bars, 120);
  assert.equal(rows[0].targetHit, true);
});

test('no volume, no signal', () => {
  const rows = runBo('AAA', bars([10.5, 10.6], { volume: NaN }), ONE_CFG, { live: true });
  assert.equal(rows.length, 0);
  assert.equal(rows.openPos, null);
});

test('parseOneLog reads the ONE line of the Pine Logs export', () => {
  const text = 'Date,Message\n2026-11-29 15:00,"ONE,COMI,1D,2026-10-01 00:00,2026-11-05 00:00,BO,100.5,94.5,106.5,1,Target+Trail,103.25,2.437"\n2026-11-29 15:00,"TRADE,PB,COMI,1D,x"\n';
  const [t] = parseOneLog(text);
  assert.deepEqual(t, { symbol: 'COMI', open: '2026-10-01', close: '2026-11-05', src: 'BO', entry: 100.5, stop: 94.5, target: 106.5, targetHit: true, reason: 'Target, then Trail', exit: 103.25, pnl: 2.437 });
  assert.equal(parseOneLog(text).length, 1);
});

test('diffOne matches by open date and reports differences', () => {
  const a = { symbol: 'X', open: '2026-01-01', close: '2026-02-01', src: 'BO', entry: 10, stop: 9, target: 11, targetHit: true, reason: 'Stop', exit: 9, pnl: -10.3 };
  const r = diffOne([a, { ...a, open: '2026-03-01' }], [{ ...a }, { ...a, open: '2026-04-01' }], () => {});
  assert.deepEqual([r.matched, r.onlyTv, r.onlyPort, r.mismatched], [1, 1, 1, 0]);
  assert.equal(diffOne([a], [{ ...a, exit: 9.5 }], () => {}).mismatched, 1);
});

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
