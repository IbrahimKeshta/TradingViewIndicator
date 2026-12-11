// node --test tools/backtest/f2-scan.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { simF2, runF2Universe, newF2Log, updateF2Log, f2Record, renderF2Latest, jumpDates, spansJump, F2_CFG } from './f2-scan.mjs';

const fixDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', 'f2');
const fixtures = fs.readdirSync(fixDir).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(fixDir, f), 'utf8')));
const toBars = (rows) => rows.map(([date, time, open, high, low, close, volume]) => ({ date, time, open, high, low, close, volume: volume ?? NaN }));

test('parity: the port makes exactly the trades of research simBk F2 on the committed fixtures', () => {
  assert.ok(fixtures.length >= 3, 'fixtures present');
  let n = 0;
  for (const fx of fixtures) {
    assert.equal(fx.cfg.look, F2_CFG.look); assert.equal(fx.cfg.tgt.R, F2_CFG.tgtR); assert.equal(fx.cfg.stop.wide, 'clip');
    const rows = simF2(fx.symbol, toBars(fx.bars), { mintick: fx.mintick });
    const got = rows.map((r) => ({ open: r.open, close: r.close, pnl: r.pnl, R: r.R, stopAtr: r.stopAtr, bars: r.bars, reason: r.reason, targetHit: r.targetHit }));
    assert.deepEqual(got, fx.trades, fx.symbol);
    n += got.length;
  }
  const reasons = new Set(fixtures.flatMap((fx) => fx.trades.map((t) => t.reason)));
  for (const r of ['Stop', 'Target, then Trail', 'Target, then Breakeven']) assert.ok(reasons.has(r), `fixtures cover ${r}`);
  assert.ok(n >= 20, `${n} trades compared`);
});

test('live mode: closed trades equal the backtest rows, and the running trade is the open position', () => {
  for (const fx of fixtures) {
    const bars = toBars(fx.bars), bt = simF2(fx.symbol, bars, { mintick: fx.mintick }), live = simF2(fx.symbol, bars, { mintick: fx.mintick, live: true });
    assert.deepEqual(live.map((r) => r.open + r.close + r.pnl), bt.slice(0, live.length).map((r) => r.open + r.close + r.pnl), fx.symbol);
    if (live.openPos) assert.ok(live.openPos.openIdx > (live.at(-1)?.closeIdx ?? -1));
  }
});

// 300 quiet bars around 10 (a 1% daily range), then the given tail: a close, or { close, high } for a custom bar.
function bars(tail, { volume = 1000, start = 0 } = {}) {
  const out = [];
  let t = Date.UTC(2020, 0, 1) / 1000 + start * 86400;
  const push = (x) => {
    const c = typeof x === 'number' ? x : x.close, h = typeof x === 'number' ? c * 1.005 : x.high;
    out.push({ time: t, date: new Date(t * 1000).toISOString().slice(0, 10), open: c, high: h, low: c * 0.995, close: c, volume });
    t += 86400;
  };
  for (let i = 0; i < 300; i++) push(10 + 0.05 * Math.sin(i / 3));
  for (const x of tail) push(x);
  return out;
}

test('a breakout on the last bar is an open position: stop 1-3 ATR below, target at +0.5R', () => {
  const b = bars([10.5]);
  const rows = simF2('AAA', b, { live: true }), o = rows.openPos;
  assert.equal(rows.length, 0);
  assert.ok(o); assert.equal(o.open, b.at(-1).date); assert.equal(o.barsHeld, 0); assert.equal(o.barsLeft, 120);
  const risk = o.entry - o.stop0;
  assert.ok(risk >= o.atr - 1e-9 && risk <= 3 * o.atr + 1e-9);
  assert.ok(Math.abs(o.target - (o.entry + 0.5 * risk)) < 1e-12);
  assert.equal(simF2('AAA', b).openPos, null, 'backtest mode does not open on the last bars');
});

test('stop is checked before the target on the same bar', () => {
  const rows = simF2('AAA', bars([10.5, { close: 9.0, high: 12 }, 9, 9]), { live: true });
  assert.equal(rows[0].reason, 'Stop'); assert.equal(rows[0].targetHit, false); assert.equal(rows[0].exit, 9);
});

test('partial at the target, then a close at or below entry x 1.003 exits the rest', () => {
  const rows = simF2('AAA', bars([10.5, { close: 10.6, high: 11.5 }, 10.52, 10.5]), { live: true });
  const r = rows[0];
  assert.equal(r.reason, 'Target, then Breakeven'); assert.equal(r.targetHit, true); assert.equal(r.bars, 2);
  assert.ok(Math.abs(r.exit - (r.target / 3 + (2 / 3) * 10.52)) < 1e-12);
  assert.ok(Math.abs(r.pnl - (100 * (r.exit / 10.5 - 1) - 0.3)) < 1e-12);
});

test('the target needs the high to clear it by max(tick, 0.1%)', () => {
  const o = simF2('AAA', bars([10.5]), { live: true }).openPos;
  const just = simF2('AAA', bars([10.5, { close: 10.5, high: o.target * 1.0005 }]), { live: true }).openPos;
  assert.equal(just.targetHit, false);
  const clear = simF2('AAA', bars([10.5, { close: 10.6, high: o.target * 1.002 }]), { live: true }).openPos;
  assert.equal(clear.targetHit, true); assert.ok(Math.abs(clear.stop - 10.5 * 1.003) < 1e-12);
});

test('no volume, no signal', () => {
  const rows = simF2('AAA', bars([10.5, 10.6], { volume: NaN }), { live: true });
  assert.equal(rows.length, 0); assert.equal(rows.openPos, null);
});

test('trades held across an unadjusted restructuring are excluded', () => {
  const b = bars([10.5, 10.6, 21.2, 21.3, 21.4]);
  assert.deepEqual(jumpDates(b), [b[302].date]);
  assert.ok(spansJump(jumpDates(b), b[300].date, b[303].date));
  const u = runF2Universe({ AAA: b });
  assert.equal(u.excluded, 1); assert.equal(u.openAll.length + u.closedAll.length, 0);
});

const T = (o) => ({ symbol: 'AAA', openDate: '2026-12-14', entry: 10, stop: 9, curStop: 9, target: 10.5, targetHit: false, targetDate: null, lastClose: 10.2, openPct: 2, ...o });

test('the log is append-only, filtered by the start; partial and close are recorded once', () => {
  const log = newF2Log('2026-12-10', '2026-12-13');
  updateF2Log(log, [], [T(), T({ symbol: 'BBB', openDate: '2026-12-01' })], '2026-12-14');
  assert.deepEqual(Object.keys(log.trades), ['AAA|2026-12-14|F2']);
  assert.equal(log.trades['AAA|2026-12-14|F2'].rPct, 10);
  updateF2Log(log, [], [T({ entry: 10.001, targetHit: true, targetDate: '2026-12-15', curStop: 10.03 })], '2026-12-15');
  updateF2Log(log, [], [T({ targetHit: true, targetDate: '2026-12-16', curStop: 10.03 })], '2026-12-16');
  const e = log.trades['AAA|2026-12-14|F2'];
  assert.equal(e.entry, 10, 'first-seen prices are never rewritten');
  assert.equal(e.targetDate, '2026-12-15', 'the partial is recorded once');
  const closed = T({ closeDate: '2026-12-17', exit: 10.4, reason: 'Target, then Trail', targetHit: true, targetDate: '2026-12-15', pnl: 3.7, R: 0.37 });
  updateF2Log(log, [closed], [], '2026-12-17');
  updateF2Log(log, [{ ...closed, pnl: 99 }], [], '2026-12-18');
  assert.equal(e.status, 'closed'); assert.equal(e.pnl, 3.7);
  assert.ok(!e.revised, 'a 0.01% move is not a revision');
});

test('revised and vanished flags; record: WR, PF, total loss, streak', () => {
  const log = newF2Log('2026-12-10', '2026-12-13');
  updateF2Log(log, [], [T(), T({ symbol: 'CCC' })], '2026-12-14');
  updateF2Log(log, [], [T({ stop: 8 })], '2026-12-15');
  assert.ok(log.trades['AAA|2026-12-14|F2'].revised);
  assert.equal(log.trades['CCC|2026-12-14|F2'].vanished, '2026-12-15');
  const c = (s, d, pnl) => T({ symbol: s, closeDate: d, exit: 10, reason: 'Stop', pnl, R: pnl / 10 });
  updateF2Log(log, [c('D1', '2026-12-20', 5), c('D2', '2026-12-21', -2), c('D3', '2026-12-22', -3), c('D4', '2026-12-23', 4), c('D5', '2026-12-24', -1)], [T({ stop: 8 })], '2026-12-24');
  const r = f2Record(log);
  assert.equal(r.closed, 5); assert.equal(r.wins, 2); assert.equal(r.wr, 40);
  assert.equal(r.totalLoss, -6); assert.equal(r.pf, 9 / 6); assert.equal(r.streak, 2); assert.equal(r.curStreak, 1);
  assert.deepEqual(r.flagged.sort(), ['AAA 2026-12-14 revised', 'CCC 2026-12-14 vanished']);
});

test('runF2Universe and the report run end to end on synthetic bars', () => {
  const b = bars([10.5]);
  const { closedAll, openAll } = runF2Universe({ AAA: b, BBB: b.slice(0, 100) });
  assert.equal(openAll.length, 1); assert.equal(openAll[0].symbol, 'AAA');
  const s = b.at(-1).date, log = updateF2Log(newF2Log(s, s), closedAll, openAll, s);
  const text = renderF2Latest({ session: s, symbols: ['AAA', 'BBB'], closedAll, openAll, log });
  assert.match(text, /## Buy: new entries at this session's close \(1\)/);
  assert.match(text, /\| AAA \| 10\.500 \|/);
  assert.match(text, /## Forward record since/);
  assert.match(text, /71\.0% WR \/ PF 2\.72/);
});
