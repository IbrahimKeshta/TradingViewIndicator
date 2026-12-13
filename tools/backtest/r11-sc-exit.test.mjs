// node --test tools/backtest/r11-sc-exit.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { prepBo } from './bo-model.mjs';
import { rng, extendPrep, slipFor } from './one-validate.mjs';
import { detSeries } from './r4-exit-intel.mjs';
import { simR6, ONE_M, FILLS6, chain } from './r6-f04.mjs';
import { SLOTS, CAP, FIXED, ONE_K, G0, knobsOf, comboId, neighbours, exitR11, simStock11, runAll11, selectYear11, gate11, equalCount11,
  randomControl11, calmSeries, describe, KDELTA, keyOfKnobs } from './r11-sc-exit.mjs';

// ---- random fixture (as r9-stocks.test.mjs) ----------------------------------------------------------------------------------------
function bars(n = 1500, seed = 3) {
  const r = rng(seed), out = [];
  let t = Date.UTC(2004, 0, 1) / 1000, c = 10;
  for (let i = 0; i < n; i++) {
    const o = c; c = Math.max(0.5, c * (1 + (i < 300 ? 0.002 * Math.sin(i / 3) : 0.03 * (r() - 0.47))));
    out.push({ time: t, date: new Date(t * 1000).toISOString().slice(0, 10), open: o * (1 + 0.004 * (r() - 0.5)), high: Math.max(o, c) * (1 + 0.01 * r()), low: Math.min(o, c) * (1 - 0.01 * r()), close: c, volume: 1000 * (1 + 3 * r()) });
    t += 86400 * 2;
  }
  return out;
}
const IXF = (() => { const b = bars(2600, 99); return { dates: b.map((x) => x.date), c: Float64Array.from(b, (x) => x.close) }; })();
function world(seed) {
  const p = extendPrep(prepBo(bars(1500, seed))), n = p.C.length, d = detSeries(p, []);
  const tr = { up: new Uint8Array(n), br: new Float64Array(n).fill(50) };
  return { sym: 'S' + seed, p, ict: null, d, tr, mintick: 0.01, liq: false, bars: p.bars, IX: IXF, valid: () => true };
}
const key = (r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(9)}`;

// ---- hand-made bars for exitR11 ------------------------------------------------------------------------------------------------------
// e = 100, a = 2 (constant ATR), sma20 flag off unless given; cost: slip 0, commission 0 so px(x) = e (1 + x / 100)
function mk(closes, { highs = null, opens = null, sma = [] } = {}) {
  const n = closes.length, C = Float64Array.from(closes), H = Float64Array.from(highs || closes), O = Float64Array.from(opens || closes);
  const s = new Uint8Array(n); for (const i of sma) s[i] = 1;
  return { p: { C, H, O, atr: new Float64Array(n).fill(2) }, d: { st: { sma20: s } } };
}
const Z = { slip: 0, comm: 0 }, nb = (x) => x, ALL = (n) => new Uint8Array(n).fill(1);

test('variant log: 40 slots = the cap; ids, knobs, merges, neighbours', () => {
  assert.equal(SLOTS.length, 40); assert.ok(SLOTS.length <= CAP);
  assert.equal(SLOTS.filter((s) => s[0] === 'T').length, 2); assert.equal(SLOTS.filter((s) => s[0] === 'L').length, 7);
  assert.equal(SLOTS.filter((s) => s[0] === 'P').length, 6); assert.equal(SLOTS.filter((s) => s[0] === 'H').length, 6);
  assert.equal(SLOTS.filter((s) => s.startsWith('K')).length, 12); assert.equal(SLOTS.filter((s) => s[0] === 'C').length, 7);
  assert.equal(keyOfKnobs(FIXED.T02), keyOfKnobs(FIXED.L06), 'T02 and L06 are one concrete model');
  assert.equal(FIXED.T01.stop, 'pct11'); assert.equal(FIXED.T01.cap, null); assert.equal(FIXED.T01.partial, 'none'); assert.deepEqual(FIXED.T01.gb, G0);
  assert.deepEqual(knobsOf('L03~t15').gb, { t: 15, g: 0.33, k: 13 }); assert.deepEqual(knobsOf('P04~g40').gb, { t: 20, g: 0.4, k: 13 }); assert.deepEqual(knobsOf('L01~k16').gb, { t: 20, g: 0.33, k: 16 });
  assert.throws(() => knobsOf('H01~t15'));
  const c = knobsOf(comboId(['H02', 'P03', 'L03', 'L05~k10']));
  assert.equal(comboId(['H02', 'P03', 'L03', 'L05~k10']), 'L03&P03&H02&L05~k10');
  assert.equal(c.partial, 'p3'); assert.equal(c.ladder, true); assert.equal(c.cap, 120); assert.deepEqual(c.locks, FIXED.L03.locks); assert.equal(c.hlock, 1); assert.deepEqual(c.gb, { t: 20, g: 0.33, k: 10 });
  const hk = knobsOf('H04&P01~t25'); assert.equal(hk.runner, 'sma'); assert.equal(hk.cap, null); assert.deepEqual(hk.gb, { t: 25, g: 0.33, k: 13 });
  const lh = knobsOf('L06&H01'); assert.equal(lh.partial, 'none'); assert.equal(lh.calm, true); assert.equal(lh.hlock, 0.5);
  assert.deepEqual(neighbours('L03'), ['L02', 'L04']); assert.deepEqual(neighbours('L03~t15'), ['L03']); assert.deepEqual(neighbours('H05'), ['H04', 'H06']);
  assert.deepEqual(neighbours('P05'), ['P06']); assert.deepEqual(neighbours('T01'), []); assert.deepEqual(neighbours('L03&P01'), []);
  for (const id of Object.keys(FIXED)) assert.ok(describe(id).length > 5);
  assert.equal(KDELTA.length, 6);
});

test('base setting = ONE trade for trade (r6 simR6 with ONE_M, r6 fills) on random fixtures', () => {
  for (const seed of [3, 5, 11, 13, 17, 19, 23]) {
    const w = world(seed);
    const a = simR6(w.sym, w.p, null, w.d, w.tr, ONE_M, { mintick: 0.01, ...FILLS6.r6 }).map(key), b = simStock11(w, ONE_K).map(key);
    assert.ok(a.length > 3, 'fixture has trades');
    assert.deepEqual(b, a, 'seed ' + seed);
  }
});

test('lock floors: % levels are after costs, ATR levels raw; close-based; fill at the signal close', () => {
  // no partial, lock (2 ATR -> +1 ATR): trigger 104, floor 102; stop 94
  const kn = { ...ONE_K, partial: 'none', runner: 'none', cap: null, locks: [{ a: 2, au: 'atr', f: 1, fu: 'atr' }] };
  let { p, d } = mk([100, 101, 103.9, 102.5, 101.9, 99]);
  let x = exitR11(p, d, ALL(6), 0, 100, 2, kn, Z, nb); assert.equal(x, null, 'peak 103.9 < trigger 104: no lock, never stops');
  ({ p, d } = mk([100, 101, 104, 102.5, 102, 99]));
  x = exitR11(p, d, ALL(6), 0, 100, 2, kn, Z, nb); assert.equal(x.j, 4); assert.equal(x.price, 102); assert.equal(x.reason, 'Lock');
  // % rung with costs: px(1.5) = e (1+s)/(1-s) (1 + (1.5 + 0.3)/100)
  const s = 0.002, kp = { ...kn, locks: [{ a: 2.75, au: 'pct', f: 1.5, fu: 'pct' }] }, fl = 100 * (1 + s) / (1 - s) * 1.018, tg = 100 * (1 + s) / (1 - s) * 1.0305;
  ({ p, d } = mk([100, 101, tg + 0.01, fl + 0.01, fl - 0.01]));
  x = exitR11(p, d, ALL(5), 0, 100, 2, kp, { slip: s, comm: 0.3 }, nb);
  assert.equal(x.j, 4); const net = 100 * ((x.price * (1 - s)) / (100 * (1 + s)) - 1) - 0.3; assert.ok(net > 1.48 && net < 1.5, 'books about +1.5% after costs: ' + net);
});

test('calm lock: active only on calm bars, fills at the next open; a stock exit on the same bar wins', () => {
  const kn = { ...ONE_K, partial: 'none', runner: 'none', cap: null, calm: true, locks: [{ a: 2, au: 'atr', f: 1, fu: 'atr' }] };
  const { p, d } = mk([100, 104, 101, 101, 100], { opens: [100, 100, 100, 99, 98] });
  const calm = Uint8Array.from([1, 1, 0, 1, 1]);
  const x = exitR11(p, d, calm, 0, 100, 2, kn, Z, nb);
  assert.equal(x.j, 4, 'bar 2 not calm (no exit); bar 3 calm and 101 <= 102 -> fill at the open of bar 4'); assert.equal(x.price, 98); assert.match(x.reason, /next open/);
  const y = exitR11(p, d, ALL(5), 0, 100, 2, kn, Z, nb); assert.equal(y.j, 3); assert.equal(y.price, 99);
  // the same bar also breaks a non-calm stock-level stop -> close fill
  const { p: p2, d: d2 } = mk([100, 104, 93]);
  const z = exitR11(p2, d2, ALL(3), 0, 100, 2, kn, Z, nb); assert.equal(z.j, 2); assert.equal(z.price, 93); assert.equal(z.reason, 'Stop');
});

test('give-back, ladder floor, 11% stop, cap', () => {
  const kn = { ...ONE_K, partial: 'none', runner: 'none', cap: null, gb: { t: 20, g: 0.33, k: 13 }, ladder: true };
  // peak 130 (>= +20%): line = max(130 x 0.67 = 87.1, 130 - 26 = 104) = 104 -> exit on 103.9
  let { p, d } = mk([100, 110, 130, 105, 103.9]);
  let x = exitR11(p, d, ALL(5), 0, 100, 2, kn, Z, nb); assert.equal(x.j, 4); assert.equal(x.reason, 'GiveBack');
  // peak 119.9: no give-back; stop 94
  ({ p, d } = mk([100, 119.9, 95, 94]));
  x = exitR11(p, d, ALL(4), 0, 100, 2, kn, Z, nb); assert.equal(x.j, 3); assert.equal(x.reason, 'Stop');
  // ladder: peak 150 -> floor 120 (k huge so the give-back line stays lower: 150 - 13*2 = 124 > 120 -> give-back first)
  ({ p, d } = mk([100, 150, 125, 119]));
  x = exitR11(p, d, ALL(4), 0, 100, 2, { ...kn, gb: { t: 20, g: 0.33, k: 40 } }, Z, nb); assert.equal(x.j, 3); assert.equal(x.reason, 'Ladder'); assert.equal(x.price, 119);
  // 11% stop: 89; sd 11 -> stop distance used for R
  ({ p, d } = mk([100, 95, 90, 89]));
  x = exitR11(p, d, ALL(4), 0, 100, 2, { ...kn, stop: 'pct11' }, Z, nb); assert.equal(x.j, 3); assert.ok(Math.abs(x.sd - 11) < 1e-9);
  // cap 3 bars with the partial: target at bar 1 (high 106 >= 106), exit at bar 3 close
  ({ p, d } = mk([100, 101, 102, 103, 104], { highs: [100, 106.2, 102, 103, 104] }));
  x = exitR11(p, d, ALL(5), 0, 100, 2, { ...ONE_K, cap: 3, runner: 'none' }, Z, (v) => v + 0.1);
  assert.equal(x.j, 3); assert.equal(x.reason, 'Target, then Time'); assert.ok(Math.abs(x.price - (106 / 3 + (2 / 3) * 103)) < 1e-9);
});

test('H lock after the partial; smaG runner switches from SMA20 to G at +t%', () => {
  const kn = { ...ONE_K, hlock: 1 };
  // target at bar 1 (high clears 106 by the buffer); the H lock (102) applies from bar 2; bar 2 closes 103, bar 3 closes 101.9 <= 102
  let { p, d } = mk([100, 104, 103, 101.9], { highs: [100, 106.5, 103, 102] });
  let x = exitR11(p, d, ALL(4), 0, 100, 2, kn, Z, (v) => v + 0.1); assert.equal(x.j, 3); assert.equal(x.reason, 'Target, then Lock');
  // smaG: peak below +20% -> SMA20 exit (bar 5, i > i0 + 3); peak above -> SMA ignored
  const kg = { ...ONE_K, runner: 'smaG', gb: G0 };
  ({ p, d } = mk([100, 104, 110, 112, 111, 109, 108], { highs: [100, 106.5, 110, 112, 111, 109, 108], sma: [4, 5, 6] }));
  x = exitR11(p, d, ALL(7), 0, 100, 2, kg, Z, (v) => v + 0.1); assert.equal(x.j, 4); assert.equal(x.reason, 'Target, then Trail');
  ({ p, d } = mk([100, 104, 121, 122, 121, 120, 119], { highs: [100, 106.5, 121, 122, 121, 120, 119], sma: [4, 5, 6] }));
  x = exitR11(p, d, ALL(7), 0, 100, 2, kg, Z, (v) => v + 0.1); assert.equal(x, null, 'peak +22%: SMA ignored, G line 122 - 26 = 96 not hit');
});

test('harness smoke: calm series, selection, record chain, gate, controls on a synthetic book', () => {
  const stocks = [3, 5, 11, 13, 17, 19].map(world);
  const c = calmSeries(stocks[0]); assert.equal(c.length, stocks[0].p.C.length); assert.ok(c.some((x) => x === 1) && c.some((x) => x === 0));
  const cache = new Map(), rowsOf = (id) => { if (!cache.has(id)) cache.set(id, runAll11(stocks, knobsOf(id))); return cache.get(id); };
  for (const id of ['ONE', ...Object.keys(FIXED)]) assert.ok(Array.isArray(rowsOf(id)), id);
  const picks = [2008, 2009].map((Y) => selectYear11(Y, rowsOf));
  for (const p of picks) { assert.ok(typeof p.pick === 'string'); assert.ok(p.scores.length >= 21); knobsOf(p.pick); }
  const rec = chain(picks.map((p) => ({ Y: p.Y, pick: p.pick })), rowsOf);
  const rc = randomControl11(stocks, rec.length ? rec : rowsOf('ONE').slice(0, 20), picks, 2); assert.equal(rc.seeds.length, 2);
  const eq = equalCount11(rowsOf('T01'), rowsOf('ONE'), '2004-01-01'); assert.ok(eq.k >= 1);
  // gate logic on stub metrics
  const yb = {}, yv = {}; for (let Y = 2008; Y <= 2026; Y++) { yb[Y] = { dd: -10 }; yv[Y] = { dd: -11 }; }
  const b = { wr: 60, medWin: 8, medLoss: -6, share02: 4, loss: -1000, avgLoss: -6, streakE: 16, net: 2000, top5: 1000, netPT: 0.5, shf: { cagr: 14, dd: -31 } };
  const v = { ...b, wr: 58, share02: 6, loss: -900, avgLoss: -5.5, streakE: 15, net: 2100, top5: 1100, netPT: 0.6, shf: { cagr: 15, dd: -32 } };
  const g = gate11(b, v, yb, yv, { cagr: 5, netPT: 0.1 }, { ok: true, margin: -1 }, true); assert.equal(g.verdict, 'PASS');
  assert.equal(gate11(b, { ...v, wr: 56.5 }, yb, yv, { cagr: 5, netPT: 0.1 }, { ok: true }, true).verdict, 'PROMISING');
  assert.equal(gate11(b, { ...v, wr: 55 }, yb, yv, { cagr: 5, netPT: 0.1 }, { ok: true }, true).verdict, 'FAIL');
  assert.equal(gate11(b, { ...v, medWin: 5 }, yb, yv, { cagr: 5, netPT: 0.1 }, { ok: true }, true).verdict, 'FAIL', 'win-size item has no margin');
  assert.equal(gate11(b, { ...v, streakE: 17 }, yb, yv, { cagr: 5, netPT: 0.1 }, { ok: true }, true).verdict, 'PROMISING');
  assert.equal(gate11(b, { ...v, streakE: 18 }, yb, yv, { cagr: 5, netPT: 0.1 }, { ok: true }, true).verdict, 'FAIL');
  void slipFor;
});
