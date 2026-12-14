// node --test tools/backtest/r12-one-loss.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { prepBo } from './bo-model.mjs';
import { rng, extendPrep } from './one-validate.mjs';
import { detSeries } from './r4-exit-intel.mjs';
import { simR6, ONE_M, FILLS6, chain } from './r6-f04.mjs';
import { eqSim } from './rd-audit.mjs';
import { CAP, FIXED, ONE_K, SLOTS, FAMS, C2N, knobsOf, comboId, neighbours, describe, exit12, simStock12, runAll12, fires, heatFlags, rollover,
  eqSim12, selectYear12, selectWin12, gate12, equalCount12, randomControl12, metrics12, keyOfKnobs, DROPPED } from './r12-one-loss.mjs';

// ---- random fixture (as r11-sc-exit.test.mjs) ----------------------------------------------------------------------------------------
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
const BRF = (() => { const r = rng(77); return { dates: IXF.dates, b50: Float64Array.from(IXF.dates, (_, k) => 50 + 40 * Math.sin(k / 9) + 5 * r()) }; })();
function world(seed) {
  const p = extendPrep(prepBo(bars(1500, seed))), n = p.C.length, d = detSeries(p, []);
  const tr = { up: new Uint8Array(n), br: new Float64Array(n).fill(50) };
  return { sym: 'S' + seed, p, ict: null, d, tr, mintick: 0.01, liq: false, bars: p.bars, IX: IXF, BR: BRF, valid: () => true };
}
const key = (r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(9)}`;
// hand-made bars: a = 2 (constant ATR), signal bar 0 (close closes[0]), dates 2020-01-01 + k days
function mk(closes, { highs = null, opens = null, lows = null, sma = [] } = {}) {
  const n = closes.length, C = Float64Array.from(closes), H = Float64Array.from(highs || closes), O = Float64Array.from(opens || closes), L = Float64Array.from(lows || closes.map((c, k) => Math.min(c, (opens || closes)[k])));
  const s = new Uint8Array(n); for (const i of sma) s[i] = 1;
  const bs = closes.map((_, k) => ({ date: new Date(Date.UTC(2020, 0, 1 + k)).toISOString().slice(0, 10) }));
  return { p: { C, H, O, L, atr: new Float64Array(n).fill(2), bars: bs }, d: { st: { sma20: s } } };
}
const nb = (x) => x;
const pnlOf = (legs, slip = 0, comm = 0) => legs.reduce((s, l) => s + l.w * (100 * ((l.val * (1 - slip)) / (l.P * (1 + slip)) - 1) - comm), 0);

test('variant slots within the cap; knobs, merges, neighbours', () => {
  assert.equal(Object.keys(FIXED).length, 27); assert.equal(C2N, 8); assert.ok(Object.keys(FIXED).length + C2N <= CAP);
  assert.equal(SLOTS().length, 35 - DROPPED.size);
  for (const f of FAMS) assert.ok(Object.keys(FIXED).some((k) => k[0] === f));
  for (const id of Object.keys(FIXED)) { assert.ok(describe(id).length > 5); for (const x of neighbours(id)) assert.ok(FIXED[x], id + ' -> ' + x); }
  assert.deepEqual(neighbours('C02'), ['C01', 'C03', 'C07'].filter((x) => !DROPPED.has(x)));
  assert.deepEqual(neighbours('D05'), ['D04', 'D06', 'D02']);
  const c = knobsOf(comboId(['E01', 'A02', 'D04', 'C05']));
  assert.equal(comboId(['E01', 'A02', 'D04', 'C05']), 'A02&C05&D04&E01');
  assert.equal(c.start, 1 / 2); assert.deepEqual(c.add, { m: 1.5 }); assert.deepEqual(c.limit, FIXED.C05.limit); assert.deepEqual(c.heat, FIXED.D04.heat); assert.deepEqual(c.size, FIXED.E01.size); assert.equal(c.sell, null);
  assert.throws(() => knobsOf('A01&A02')); assert.deepEqual(neighbours('A01&B01'), []);
  assert.equal(keyOfKnobs(knobsOf('ONE')), keyOfKnobs(ONE_K));
});

test('base setting = ONE trade for trade (r6 simR6 with ONE_M, r6 fills) on random fixtures', () => {
  for (const seed of [3, 5, 11, 13, 17, 19, 23]) {
    const w = world(seed);
    const a = simR6(w.sym, w.p, null, w.d, w.tr, ONE_M, { mintick: 0.01, ...FILLS6.r6 }).map(key), b = simStock12(w, ONE_K).map(key);
    assert.ok(a.length > 3, 'fixture has trades');
    assert.deepEqual(b, a, 'seed ' + seed);
  }
});

test('eqSim12 = rd-audit eqSim when every leg weight is 1; a half-weight trade reserves half the cash', () => {
  const w = world(5), rows = simStock12(w, ONE_K);
  for (const rand of [null, rng(9001)]) {
    const a = eqSim(rows, { risk: 0.01, maxPos: 10, noLev: true, from: '2004-01-01', rand: rand ? rng(9001) : null }), b = eqSim12(rows, { risk: 0.01, maxPos: 10, noLev: true, from: '2004-01-01', rand: rand ? rng(9001) : null });
    assert.equal(b.cagr, a.cagr); assert.equal(b.dd, a.dd); assert.equal(b.final, a.final);
  }
  // two simultaneous trades with stopPct 1%: full trade wants notional 1.0 x E; dep 0.5 lets the second fit
  const t = (sym, dep) => ({ sym, open: '2020-01-01', close: '2020-02-01', t: 1, pnl: 10, stopPct: 1, dep });
  const full = eqSim12([t('A', 1), t('B', 1)], { risk: 0.01, maxPos: 10, noLev: true, from: '2019-01-01' });
  const half = eqSim12([t('A', 0.5), t('B', 0.5)], { risk: 0.01, maxPos: 10, noLev: true, from: '2019-01-01' });
  assert.equal(full.taken, 1); assert.equal(half.taken, 2);
});

test('A scale-in: a stopped 1/2 starter books half the move; the add buys the rest at the trigger close', () => {
  const kA = FIXED.A01; // 1/2, add at close >= e + 1 ATR = 102
  let { p, d } = mk([100, 99, 96, 93.9]);
  let x = exit12(p, d, 0, 1, 100, true, 100, 2, kA, 1, nb);
  assert.equal(x.reason, 'Stop'); assert.equal(x.legs.length, 1); assert.ok(Math.abs(pnlOf(x.legs) - 0.5 * -6.1) < 1e-9);
  ({ p, d } = mk([100, 101, 102.5, 95, 93.9]));
  x = exit12(p, d, 0, 1, 100, true, 100, 2, kA, 1, nb);
  assert.equal(x.addBar, 2); assert.equal(x.legs.length, 2); assert.equal(x.legs[1].P, 102.5);
  assert.ok(Math.abs(pnlOf(x.legs) - (0.5 * -6.1 + 0.5 * 100 * (93.9 / 102.5 - 1))) < 1e-9);
  // no add after bar i0 + 20
  const cl = [100, ...Array(20).fill(100.5), 103, 93]; ({ p, d } = mk(cl));
  x = exit12(p, d, 0, 1, 100, true, 100, 2, kA, 1, nb); assert.equal(x.addBar, -1);
  // A05: first close > signal-bar high after bar 2
  ({ p, d } = mk([100, 101.5, 101.6, 101.2, 101.7, 93], { highs: [101, 101.5, 101.6, 101.2, 101.7, 93] }));
  x = exit12(p, d, 0, 1, 100, true, 100, 2, FIXED.A05, 1, nb); assert.equal(x.addBar, 3, 'bars 1-2 are too early; bar 3 closes 101.2 > 101');
  // costs per leg: one-leg weight-1 trade = ONE's formula
  ({ p, d } = mk([100, 99, 93.9]));
  x = exit12(p, d, 0, 1, 100, true, 100, 2, ONE_K, 1, nb);
  assert.ok(Math.abs(pnlOf(x.legs, 0.002, 0.3) - (100 * ((93.9 * 0.998) / (100 * 1.002) - 1) - 0.3)) < 1e-12);
});

test('B scale-out, target thirds of what is held, E half size', () => {
  let { p, d } = mk([100, 98, 96.5, 99, 93]);
  let x = exit12(p, d, 0, 1, 100, true, 100, 2, FIXED.B01, 1, nb); // sell 1/3 at close <= 97
  assert.equal(x.sellBar, 2); assert.ok(Math.abs(pnlOf(x.legs) - 100 * ((96.5 / 3 + (2 / 3) * 93) / 100 - 1)) < 1e-9);
  // target: high 106.2 clears 106 by the buffer -> 1/3 of the held position at 106; SMA exit from i0+4
  ({ p, d } = mk([100, 104, 105, 104, 103, 102], { highs: [100, 106.2, 105, 104, 103, 102], sma: [4] }));
  x = exit12(p, d, 0, 1, 100, true, 100, 2, ONE_K, 1, (v) => v + 0.1);
  assert.equal(x.reason, 'Target, then Trail'); assert.equal(x.j, 4); assert.ok(Math.abs(x.legs[0].val - (106 / 3 + (2 / 3) * 103)) < 1e-9);
  ({ p, d } = mk([100, 99, 93.9]));
  x = exit12(p, d, 0, 1, 100, true, 100, 2, ONE_K, 0.5, nb); assert.ok(Math.abs(pnlOf(x.legs) - 0.5 * -6.1) < 1e-9);
  assert.equal(rollover({ dates: ['a', 'b', 'c'], b50: Float64Array.from([70, 60, 50]) }, 'c', { drop: 15, max60: true }), true);
  assert.equal(rollover({ dates: ['a', 'b', 'c'], b50: Float64Array.from([55, 50, 39]) }, 'c', { drop: 15, max60: true }), false, 'max 55 < 60');
  assert.equal(rollover({ dates: ['a', 'b', 'c'], b50: Float64Array.from([55, 50, 39]) }, 'c', { drop: 15, max60: false }), true);
  assert.equal(rollover({ dates: ['a', 'b', 'c'], b50: Float64Array.from([55, 50, 41]) }, 'c', { drop: 15, max60: false }), false);
});

test('C limit fill: low <= limit, fill = min(open, limit), target on the fill bar only after an open fill; M miss / F late buy', () => {
  // exit12 on a fill bar with an intraday fill: the bar's high does not count for the target
  let { p, d } = mk([100, 104, 104], { highs: [100, 106.5, 104] });
  let x = exit12(p, d, 0, 1, 99, false, 100, 2, ONE_K, 1, (v) => v + 0.1); assert.equal(x, null, 'no target on bar 1, nothing else fires');
  x = exit12(p, d, 0, 1, 99, true, 100, 2, ONE_K, 1, (v) => v + 0.1); assert.equal(x, null); 
  ({ p, d } = mk([100, 104, 103, 102, 101], { highs: [100, 106.5, 103, 102, 101], sma: [4] }));
  x = exit12(p, d, 0, 1, 99, true, 100, 2, ONE_K, 1, (v) => v + 0.1); assert.equal(x.reason, 'Target, then Trail'); assert.equal(x.act, 1); assert.equal(x.j, 4);
  x = exit12(p, d, 0, 1, 99, false, 100, 2, ONE_K, 1, (v) => v + 0.1); assert.equal(x, null, 'intraday fill: target not counted on bar 1; later highs < target');
  // simStock12 with a forced candidate bar: compare with an independent computation of the rule
  const w = world(11), P = w.p;
  let checked = 0;
  for (let i = 300; i < P.C.length - 10 && checked < 40; i += 23) {
    if (!(P.atr[i] / P.C[i] >= 0.005) || !(P.vol20[i - 1] > 0) || !(P.O[i + 1] > 0)) continue;
    const cand = new Map([[i, 'RND']]);
    for (const mode of ['M', 'F']) {
      const kn = { ...ONE_K, limit: { x: 0.5, n: 5, mode } }, S = {};
      const rows = simStock12(w, kn, { cand, stats: S }), lim = P.C[i] - 0.5 * P.atr[i];
      let k = -1; for (let q = i + 1; q <= i + 5; q++) if (P.L[q] <= lim) { k = q; break; }
      if (k >= 0) { if (rows.length) { assert.equal(rows[0].entryIdx, k); assert.equal(rows[0].e, Math.min(P.O[k], lim)); assert.equal(rows[0].fill, 'limit'); } }
      else if (mode === 'M') { assert.equal(rows.length, 0); assert.equal(S.miss, 1); }
      else if (rows.length) { assert.equal(rows[0].entryIdx, i + 6); assert.equal(rows[0].e, P.O[i + 6]); assert.equal(rows[0].fill, 'late'); }
      if (rows.length) assert.equal(rows[0].e1, P.O[i + 1], 'levels stay ONE\'s');
    }
    checked++;
  }
  assert.ok(checked > 10);
});

test('D heat: flags map a fire date to the next bar; fires count only open, unarmed positions under entry - 1.5 ATR; heat exit at the open', () => {
  const st = { p: { C: [1, 1, 1], bars: [{ date: '2020-01-01' }, { date: '2020-01-02' }, { date: '2020-01-05' }] } };
  assert.deepEqual([...heatFlags(st, ['2020-01-03'])], [0, 0, 1]);
  assert.deepEqual([...heatFlags(st, ['2020-01-02'])], [0, 0, 1]);
  assert.deepEqual([...heatFlags(st, ['2020-01-01'])], [0, 1, 0]);
  assert.deepEqual([...heatFlags(st, ['2019-12-31'])], [0, 0, 0]);
  // 3 positions, each bar dated 2020-01-01.., closes below 100 - 3 = 97 on day 3 (index 3) for two of them, the third armed
  const mkS = (sym, closes) => ({ sym, p: { C: Float64Array.from(closes), bars: closes.map((_, k) => ({ date: `2020-01-0${k + 1}` })) } });
  const S = [mkS('X', [100, 100, 99, 96, 96, 96]), mkS('Y', [100, 100, 99, 96.5, 96, 96]), mkS('Z', [100, 100, 99, 96, 96, 96])];
  const by = new Map(S.map((s) => [s.sym, s]));
  const row = (sym, act, close = 5) => ({ sym, entryIdx: 1, closeIdx: close, act, e: 100, a: 2 });
  const IX = { dates: ['2020-01-01', '2020-01-02', '2020-01-03', '2020-01-04', '2020-01-05', '2020-01-06'].map((x, k) => x), c: [100, 100, 100, 100, 100, 100] };
  // index condition: day 4 (k = 3) needs k >= 5 for a 5-bar lookback -> extend
  const IX2 = { dates: ['2019-12-26', '2019-12-27', '2019-12-28', '2019-12-29', '2019-12-30', ...IX.dates], c: [100, 100, 100, 100, 100, 100, 100, 100, 94, 94, 94] };
  assert.deepEqual(fires([row('X', -1), row('Y', -1), row('Z', -1)], { k: 3, drop: 5 }, by, IX2), ['2020-01-04', '2020-01-05']);
  assert.deepEqual(fires([row('X', -1), row('Y', -1), row('Z', 3)], { k: 3, drop: 5 }, by, IX2), [], 'Z armed on bar 3: counts only bars 1-2');
  assert.deepEqual(fires([row('X', -1), row('Y', -1), row('Z', -1, 3)], { k: 3, drop: 5 }, by, IX2), [], 'Z exits at bar 3: not open after that close');
  assert.deepEqual(fires([row('X', -1), row('Y', -1), row('Z', -1)], { k: 3, drop: 7 }, by, IX2), [], 'index only −6%');
  void IX;
  // exit12: a heat flag on bar 2 exits an unarmed position at the open of bar 2; never on the entry bar
  const { p, d } = mk([100, 99, 98, 97], { opens: [100, 100, 97.5, 97] });
  let x = exit12(p, d, 0, 1, 100, true, 100, 2, FIXED.D01, 1, nb, (i) => i === 2);
  assert.equal(x.reason, 'Heat'); assert.equal(x.j, 2); assert.equal(x.legs[0].val, 97.5);
  x = exit12(p, d, 0, 1, 100, true, 100, 2, FIXED.D01, 1, nb, (i) => i === 1); assert.equal(x, null);
});

test('harness: heat fixed point converges; 2008 forced to ONE; record chain; gate; controls', () => {
  const stocks = [3, 5, 11, 13, 17, 19].map(world);
  const S = {}; const h = runAll12(stocks, FIXED.D01, { stats: S }); assert.ok(Array.isArray(h)); assert.ok(S.iter >= 1);
  const cache = new Map(), rowsOf = (id) => { if (!cache.has(id)) cache.set(id, runAll12(stocks, knobsOf(id))); return cache.get(id); };
  const p08 = selectYear12(2008, rowsOf);
  assert.equal(p08.pick, 'ONE'); assert.equal(p08.forced, true); assert.equal(p08.fallback, true); assert.ok(p08.scores.length >= 27 - DROPPED.size);
  const p09 = selectYear12(2009, rowsOf); assert.equal(p09.forced, false); knobsOf(p09.pick);
  // selection rule mechanics on stub rows: a variant with fewer losses per trade and higher net qualifies only with its neighbours
  const w = selectWin12((id) => rowsOf(id), '2004-01-01'); assert.ok(typeof w.pick === 'string');
  const rec = chain([p08, p09].map((p) => ({ Y: p.Y, pick: p.pick })), rowsOf);
  const base = rowsOf('ONE');
  const eq = equalCount12(rowsOf('B03'), base, '2004-01-01'); assert.ok(eq.k >= 1);
  const rc = randomControl12(stocks, rec.length ? rec : base.slice(0, 20), [p08, p09], 2); assert.equal(rc.seeds.length, 2);
  const m = metrics12(base, '2004-01-01'); assert.ok(m.shf && Number.isFinite(m.shf.cagr));
  // gate on stub metrics
  const yb = {}, yv = {}; for (let Y = 2008; Y <= 2026; Y++) { yb[Y] = { dd: -10 }; yv[Y] = { dd: -11 }; }
  const b = { wr: 60, medWin: 10, loss: -1000, lossPT: -5, avgLoss: -14, streakE: 16, streakX: 23, net: 2000, top5: 1000, shf: { cagr: 14, dd: -36 } };
  const v = { ...b, wr: 60.5, medWin: 9.6, loss: -900, lossPT: -4.5, avgLoss: -13, net: 2100, top5: 1100, shf: { cagr: 15, dd: -32 } };
  const okEq = { ok: true, small: true }, sp = { pre: [{ loss: -1, lossPT: -1, avgLoss: -1, wr: 60 }, { loss: -0.5, lossPT: -0.5, avgLoss: -0.5, wr: 59.5 }], post: [{ loss: -1, lossPT: -1, avgLoss: -1, wr: 60 }, { loss: -0.5, lossPT: -0.5, avgLoss: -0.5, wr: 60 }] };
  assert.equal(gate12(b, v, yb, yv, okEq, sp, 0).verdict, 'PASS');
  assert.equal(gate12(b, { ...v, shf: { cagr: 15, dd: -33.5 } }, yb, yv, okEq, sp, 0).verdict, 'PROMISING', 'DD +2.5 pts = tie, small miss');
  assert.equal(gate12(b, { ...v, shf: { cagr: 15, dd: -35 } }, yb, yv, okEq, sp, 0).verdict, 'FAIL', 'DD +1 pt: miss beyond the margin');
  assert.equal(gate12(b, { ...v, wr: 59.9 }, yb, yv, okEq, sp, 0).verdict, 'FAIL', 'WR is a keep item without margin');
  assert.equal(gate12(b, { ...v, medWin: 9.4 }, yb, yv, okEq, sp, 0).verdict, 'FAIL');
  assert.equal(gate12(b, { ...v, loss: -1000 }, yb, yv, okEq, sp, 0).verdict, 'FAIL', 'total loss must be smaller');
  assert.equal(gate12(b, { ...v, net: 1960 }, yb, yv, okEq, sp, 0).verdict, 'PROMISING', 'net within 3%');
  assert.equal(gate12(b, { ...v, streakX: 24 }, yb, yv, okEq, sp, 0).verdict, 'FAIL');
});
