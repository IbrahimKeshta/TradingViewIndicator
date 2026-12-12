// node --test tools/backtest/r6-f04.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { prepBo } from './bo-model.mjs';
import { rng, simOne, extendPrep, DEFAULT } from './one-validate.mjs';
import { detSeries } from './r4-exit-intel.mjs';
import { simH, ONE_H, buildIndex } from './r5-hybrid.mjs';
import { simR6, M, ONE_M, F04, F01, H205, H2CM, F04_M, FILLS6, trendSeries, trendAt, TVARS, ERULES, SLOTS, CAP, concreteModels,
  selectYear, chain, trainRows, gate6, YEARS, withE } from './r6-f04.mjs';

// ---- random fixture (as r5-hybrid.test.mjs) -------------------------------------------------------------------------------------
function bars(n = 1500, seed = 3) {
  const r = rng(seed), out = [];
  let t = Date.UTC(2010, 0, 1) / 1000, c = 10;
  for (let i = 0; i < n; i++) {
    const o = c; c = Math.max(0.5, c * (1 + (i < 300 ? 0.002 * Math.sin(i / 3) : 0.03 * (r() - 0.47))));
    out.push({ time: t, date: new Date(t * 1000).toISOString().slice(0, 10), open: o * (1 + 0.004 * (r() - 0.5)), high: Math.max(o, c) * (1 + 0.01 * r()), low: Math.min(o, c) * (1 - 0.01 * r()), close: c, volume: 1000 * (1 + 3 * r()) });
    t += 86400;
  }
  return out;
}
const prep = (seed) => extendPrep(prepBo(bars(1500, seed)));
const key = (r) => `${r.open}|${r.close}|${r.pnl.toFixed(9)}|${r.reason}`;
const dets = (p, seed) => {
  const d = detSeries(p, []), r = rng(seed + 100), n = p.C.length;
  d.st.ma = Uint8Array.from({ length: n }, () => (r() < 0.05 ? 1 : 0)); d.st.mb = Uint8Array.from({ length: n }, () => (r() < 0.03 ? 1 : 0));
  d.st.choch = Uint8Array.from({ length: n }, () => (r() < 0.04 ? 1 : 0));
  return d;
};
const trR = (n, seed) => { const r = rng(seed + 7); return { up: Uint8Array.from({ length: n }, () => (r() < 0.6 ? 1 : 0)), br: Float64Array.from({ length: n }, () => (r() < 0.05 ? NaN : 100 * r())) }; };
const SEEDS = [3, 5, 11, 13];

test('ONE model reproduces one-validate simOne trade for trade (base, same-close and r6 fills)', () => {
  let total = 0;
  for (const seed of SEEDS) for (const [fl, ref] of [['base', {}], ['same', FILLS6.same], ['r6', FILLS6.same]]) {
    const p = prep(seed), d = dets(p, seed), tr = trR(p.C.length, seed);
    const a = simR6('X', p, null, d, tr, ONE_M, FILLS6[fl]).map(key), b = simOne('X', p, null, DEFAULT, ref).rows.map(key);
    assert.deepEqual(a, b, `${seed} ${fl}`); total += a.length;
  }
  assert.ok(total > 10);
});

test('same-close fills equal round-5 simH for F-04, F-01, H2-05 and an H1 config (base and real)', () => {
  for (const seed of SEEDS) for (const cfg of [F04, F01, H205, H2CM, { partial: 'p3', mid: null, runner: ['choch', 'mb'], lock: false, cap: null, stop: 'atr' }]) for (const [fl, r5] of [['base', {}], ['same', FILLS6.same]]) {
    const p = prep(seed), d = dets(p, seed), tr = trR(p.C.length, seed);
    assert.deepEqual(simR6('X', p, null, d, tr, M(cfg), FILLS6[fl]).map(key), simH('X', p, null, d, null, cfg, r5).map(key), `${seed} ${fl} ${JSON.stringify(cfg.runner)}`);
  }
});

test('r6 fills: a runner exit on a market state alone fills at the next open; a stock detector on that bar fills at its close', () => {
  let nMkt = 0, nStock = 0;
  for (const seed of SEEDS) for (const cfg of [F04, F01]) {
    const p = prep(seed), d = dets(p, seed), tr = trR(p.C.length, seed);
    for (const r of simR6('X', p, null, d, tr, M(cfg), FILLS6.r6)) {
      if (r.reason !== 'Target, then Runner') continue;
      const k = r.qx[r.qx.length - 1], stock = cfg.runner.filter((x) => x !== 'ma' && x !== 'mb').some((x) => d.st[x][k]);
      assert.equal(r.closeIdx, stock ? k : k + 1);
      const px = stock ? p.C[k] : p.O[k + 1], e = p.O[r.openIdx + 1], sl = 0.002;
      assert.ok(Math.abs(r.pnl - (100 * ((px * (1 - sl)) / (e * (1 + sl)) - 1) - 0.3)) < 1e-9);
      if (stock) nStock++; else nMkt++;
    }
  }
  assert.ok(nMkt > 3 && nStock > 3, `${nMkt} ${nStock}`);
});

test('r6all fills: stops and every exit fill at the open after the signal close', () => {
  let n = 0;
  for (const seed of SEEDS) {
    const p = prep(seed), d = dets(p, seed), tr = trR(p.C.length, seed);
    for (const r of simR6('X', p, null, d, tr, ONE_M, FILLS6.r6all)) {
      if (r.reason !== 'Stop') continue;
      const e = p.O[r.openIdx + 1], a = p.atr[r.openIdx];
      assert.ok(p.C[r.closeIdx - 1] <= e - 3 * a); for (let k = r.openIdx + 1; k < r.closeIdx - 1; k++) assert.ok(p.C[k] > e - 3 * a);
      assert.ok(Math.abs(r.pnl - (100 * ((p.O[r.closeIdx] * 0.998) / (e * 1.002) - 1) - 0.3)) < 1e-9); n++;
    }
  }
  assert.ok(n > 3);
});

// ---- handcrafted fixture: one breakout signal at bar 270, entry at its close (base fills), ATR 1, e = 101 ----------------------------
function hand(edit) {
  const n = 320, C = new Float64Array(n).fill(100), H = new Float64Array(n).fill(100.2), O = new Float64Array(n).fill(100), L = new Float64Array(n).fill(99.8);
  const hi120 = new Float64Array(n).fill(100.5); for (let i = 270; i < n; i++) hi120[i] = 1e9;
  C[270] = 101; H[270] = 101.2;
  for (let i = 271; i < n; i++) { C[i] = 101; H[i] = 101.2; O[i] = 101; L[i] = 100.8; }
  const st = { choch: new Uint8Array(n), mb: new Uint8Array(n), ma: new Uint8Array(n), low20: new Uint8Array(n), sma20: new Uint8Array(n) };
  const tr = { up: new Uint8Array(n).fill(1), br: new Float64Array(n).fill(55) };
  const s = { C, H, O, L, st, tr };
  edit(s);
  const bars = Array.from({ length: n }, (_, i) => ({ time: i * 86400, date: new Date(Date.UTC(2015, 0, 1) + i * 864e5).toISOString().slice(0, 10) }));
  const p = { C, H, O, L, bars, hiN: { 120: hi120 }, atr: new Float64Array(n).fill(1), vol20: new Float64Array(n).fill(1), sma20: new Float64Array(n).fill(0) };
  return { p, d: { st }, tr };
}
const one = (s, model, fills = 'base') => { const r = simR6('X', s.p, null, s.d, s.tr, model, FILLS6[fills]); assert.equal(r.length, 1); return r[0]; };
const px = (r) => (r.pnl + 0.3) / 100 + 1; // base fills: price / entry

test('handcrafted: market exit at the next open (r6) vs the close (same)', () => {
  const s = hand(({ C, H, O, st }) => { H[272] = 104.5; C[272] = 104; for (let i = 273; i < 320; i++) { C[i] = 106; H[i] = 106.5; O[i] = 105.5; } st.mb[280] = 1; O[281] = 103.7; });
  const a = one(s, F04_M, 'base'), b = simR6('X', s.p, null, s.d, s.tr, F04_M, { mktNext: true })[0];
  assert.equal(a.closeIdx, 280); assert.ok(Math.abs(px(a) - 106 / 101) < 1e-12);
  assert.equal(b.closeIdx, 281); assert.ok(Math.abs(px(b) - 103.7 / 101) < 1e-12);
  // a market signal on the last bar cannot fill: the trade is dropped
  const s2 = hand(({ C, H, st }) => { H[272] = 104.5; C[272] = 104; st.mb[319] = 1; });
  assert.equal(simR6('X', s2.p, null, s2.d, s2.tr, F04_M, { mktNext: true }).length, 0);
});

test('handcrafted: trend state picks F-04 or H2 at entry; strict EGX30 > SMA50, breadth >= X, NaN breadth = no trend', () => {
  const T = TVARS.find((t) => t.tail === 'a' && t.model.x === 50 && !t.model.dyn).model;
  const path = ({ C, H, st }) => { H[272] = 104.5; C[272] = 104; for (let i = 273; i < 320; i++) C[i] = 105; st.choch[290] = 1; C[300] = 97; };
  let r = one(hand(path), T); assert.equal(r.mode, 'hold'); assert.equal(r.closeIdx, 290); assert.ok(Math.abs(px(r) - 105 / 101) < 1e-12);
  // breadth 49.9 < 50 at the signal bar -> H2-05: 1/3 at 104, runner 1/3 on choch at 290 (105), SMA20 third never fires -> stop at 300 (97)
  r = one(hand((s) => { path(s); s.tr.br[270] = 49.9; }), T); assert.equal(r.mode, 'h2'); assert.equal(r.closeIdx, 300);
  assert.ok(Math.abs(px(r) - (104 / 3 + 105 / 3 + (1 - 2 / 3) * 97) / 101) < 1e-12);
  r = one(hand((s) => { path(s); s.tr.up[270] = 0; }), T); assert.equal(r.mode, 'h2');
  const tr = trendSeries([{ date: '2020-02-19' }, { date: '2020-02-25' }, { date: '2020-03-01' }], {
    IX: buildIndex(Array.from({ length: 60 }, (_, k) => ({ date: new Date(Date.UTC(2020, 0, 1 + k)).toISOString().slice(0, 10), close: k < 55 ? 100 + k : 50 }))),
    BR: { dates: ['2020-02-19', '2020-02-25'], b50: Float64Array.from([60, NaN]) } });
  assert.deepEqual([...tr.up], [1, 0, 0]);
  assert.equal(trendAt(tr, 0, 60), true); assert.equal(trendAt(tr, 0, 60.1), false); assert.equal(trendAt(tr, 1, 0), false);
});

test('handcrafted: E1 / E2 early exits fire only in N bars, before +1.5 ATR, while the trend state is false; fill next open', () => {
  const base = ({ C, H, O, tr }) => { for (let i = 270; i < 320; i++) tr.up[i] = 0; C[272] = 99.4; O[273] = 99.2; };
  const E = (rule, n) => withE(F04_M, { rule, n }, 50);
  let r = one(hand(base), E('E1', 5)); assert.equal(r.reason, 'Early'); assert.equal(r.closeIdx, 273); assert.ok(Math.abs(px(r) - 99.2 / 101) < 1e-12);
  // trend true -> no early exit (trade then open to the end -> dropped)
  assert.equal(simR6('X', hand((s) => { base(s); s.tr.up.fill(1); }).p, null, hand(base).d, hand((s) => { base(s); s.tr.up.fill(1); }).tr, E('E1', 5), {}).length, 0);
  // +1.5 ATR reached first -> no early exit
  const s3 = hand((s) => { base(s); s.H[271] = 102.6; });
  assert.equal(simR6('X', s3.p, null, s3.d, s3.tr, E('E1', 5), {}).length, 0);
  // bar 7 after entry: N 5 no, N 10 yes
  const late = (s) => { for (let i = 270; i < 320; i++) s.tr.up[i] = 0; s.C[277] = 99.4; s.O[278] = 99.3; };
  assert.equal(simR6('X', hand(late).p, null, hand(late).d, hand(late).tr, E('E1', 5), {}).length, 0);
  r = one(hand(late), E('E1', 10)); assert.equal(r.closeIdx, 278);
  // E2 on a CHoCH
  const ch = (s) => { for (let i = 270; i < 320; i++) s.tr.up[i] = 0; s.st.choch[273] = 1; s.O[274] = 100.5; };
  r = one(hand(ch), E('E2', 5)); assert.equal(r.reason, 'Early'); assert.equal(r.closeIdx, 274);
  // no early rule -> no exit (open to the end, dropped)
  assert.equal(simR6('X', hand(ch).p, null, hand(ch).d, hand(ch).tr, F04_M, {}).length, 0);
  // the 3-ATR close stop beats E1 on the same bar (fills at that close)
  r = one(hand((s) => { base(s); s.C[272] = 97.9; }), E('E1', 5)); assert.equal(r.reason, 'Stop'); assert.equal(r.closeIdx, 272);
});

test('handcrafted: dynamic T banks 1/3 at +3 ATR after the trend state is lost (before and after activation)', () => {
  const T = (dyn) => TVARS.find((t) => t.tail === 'b' && t.model.x === 50 && t.model.dyn === dyn).model;
  // lost at 272 (before activation at 275)
  const pre = (s) => { s.tr.br[272] = 30; s.H[275] = 104.5; s.C[275] = 104; for (let i = 276; i < 320; i++) s.C[i] = 108; s.st.choch[285] = 1; };
  let r = one(hand(pre), T(true)); assert.ok(Math.abs(px(r) - (104 / 3 + (2 / 3) * 108) / 101) < 1e-12); assert.equal(r.closeIdx, 285);
  r = one(hand(pre), T(false)); assert.ok(Math.abs(px(r) - 108 / 101) < 1e-12);
  // lost at 274 after activation at 272: banks at the next touch (276 high >= 104 buffered? base fills: no buffer)
  const post = (s) => { s.H[272] = 104.5; s.C[272] = 104; for (let i = 273; i < 320; i++) { s.C[i] = 103; s.H[i] = 103.5; } s.tr.br[274] = 30; s.H[276] = 104.2; s.C[276] = 103.5; s.st.choch[285] = 1; };
  r = one(hand(post), T(true)); assert.ok(Math.abs(px(r) - (104 / 3 + (2 / 3) * 103) / 101) < 1e-12);
  // runner exits before the touch: the unbanked third exits with it
  const noTouch = (s) => { post(s); s.H[276] = 103.5; };
  r = one(hand(noTouch), T(true)); assert.ok(Math.abs(px(r) - 103 / 101) < 1e-12);
});

// ---- walk-forward selector -------------------------------------------------------------------------------------------------------------
function fakeRows(seed, bias, from = 2001, to = 2026) {
  const r = rng(seed), out = [];
  for (let y = from; y <= to; y++) for (let k = 0; k < 40; k++) {
    const d0 = Date.UTC(y, 0, 2) + Math.floor(r() * 330) * 864e5, len = 5 + Math.floor(r() * 60), d1 = d0 + len * 864e5;
    const pnl = (r() - 0.45 + bias) * 20;
    out.push({ sym: 'S' + Math.floor(r() * 30), open: new Date(d0).toISOString().slice(0, 10), close: new Date(d1).toISOString().slice(0, 10), t: d0 / 1000, pnl, stopPct: 10, R: pnl / 10 });
  }
  return out;
}
function fakeWorld(over = {}) {
  const ids = Object.keys(concreteModels()), W = {};
  ids.forEach((id, k) => { W[id] = fakeRows(1000 + k, 0); });
  Object.assign(W, over);
  return (id) => W[id];
}

test('variant log: 21 slots within the cap of 30; concrete models cover every slot resolution', () => {
  assert.equal(SLOTS.length, 21); assert.ok(SLOTS.length <= CAP); assert.equal(TVARS.length, 12); assert.equal(ERULES.length, 4);
  const m = concreteModels();
  for (const t of TVARS) for (const er of ERULES) assert.ok(m[`${t.id}+${er.key}`]);
  assert.deepEqual(YEARS, Array.from({ length: 19 }, (_, k) => 2008 + k));
});

test('selection for year Y uses only trades closed before Y (changing later trades changes nothing)', () => {
  const rowsOf = fakeWorld();
  const alt = (id) => rowsOf(id).map((r) => (r.close >= '2015-01-01' ? { ...r, pnl: id === 'T03' ? 50 : -50 } : r));
  for (const Y of [2008, 2012, 2015]) assert.deepEqual(selectYear(Y, rowsOf), selectYear(Y, alt));
  assert.equal(trainRows([{ close: '2014-12-31' }, { close: '2015-01-01' }], 2015).length, 1);
});

test('selection: the highest-CAGR eligible slot wins; a DD deeper than ONE − 2 pts is ineligible; none eligible -> F04L', () => {
  const good = fakeRows(77, 0.25);
  const deep = good.map((r, k) => (r.open < '2005-06-01' && r.open > '2005-01-01' ? { ...r, pnl: -60 } : r));
  let s = selectYear(2010, fakeWorld({ T05: good }));
  assert.equal(s.pick, 'T05'); assert.equal(s.bestT, 'T05');
  s = selectYear(2010, fakeWorld({ T05: deep, ONE: fakeRows(5, 0.3) }));
  assert.notEqual(s.pick, 'T05'); assert.equal(s.scores.find((x) => x.slot === 'T05').eligible, false);
  // ONE with no drawdown and every variant losing heavily -> nothing eligible
  const lose = fakeRows(9, -0.3), up = fakeRows(9, 0.6).map((r) => ({ ...r, pnl: Math.abs(r.pnl) + 1 }));
  const allLose = (id) => (id === 'ONE' ? up : lose);
  s = selectYear(2010, allLose); assert.equal(s.pick, 'F04L'); assert.equal(s.fallback, true);
});

test('chain: year Y takes the pick\'s trades opened in Y; a trade overlapping the previous record trade on the stock is dropped', () => {
  const A = [{ sym: 'X', open: '2008-12-20', close: '2009-01-10', t: 1, pnl: 1 }], B = [{ sym: 'X', open: '2009-01-05', close: '2009-02-01', t: 2, pnl: 1 }, { sym: 'X', open: '2009-01-11', close: '2009-03-01', t: 3, pnl: 1 }, { sym: 'Y', open: '2008-05-01', close: '2008-06-01', t: 0, pnl: 1 }];
  const rec = chain([{ Y: 2008, pick: 'A' }, { Y: 2009, pick: 'B' }], (id) => (id === 'A' ? A : B));
  assert.deepEqual(rec.map((r) => r.open), ['2008-12-20', '2009-01-11']);
});

test('gate6: PASS / PROMISING / FAIL per the protocol', () => {
  const Y0 = Object.fromEntries(YEARS.map((Y) => [Y, { dd: -10 }]));
  const b = { sim: { cagr: 10, dd: -25 }, net: 100, top5: 50, streak: 10, medWin: 10, medLoss: -12, loss: -500, avgLoss: -12 };
  const v = { sim: { cagr: 12, dd: -26 }, net: 120, top5: 60, streak: 12, medWin: 13, medLoss: -12, loss: -480, avgLoss: -11 };
  assert.equal(gate6(b, v, Y0, Y0).verdict, 'PASS');
  assert.equal(gate6(b, { ...v, sim: { cagr: 12, dd: -28.5 } }, Y0, Y0).verdict, 'PROMISING');
  assert.equal(gate6(b, { ...v, sim: { cagr: 12, dd: -29.5 } }, Y0, Y0).verdict, 'FAIL');
  assert.equal(gate6(b, { ...v, streak: 13 }, Y0, Y0).verdict, 'FAIL');
  const bad = Object.fromEntries(YEARS.map((Y, k) => [Y, { dd: k < 8 ? -14 : -10 }]));
  assert.equal(gate6(b, v, Y0, bad).yearsOk, 11); assert.equal(gate6(b, v, Y0, bad).verdict, 'PROMISING');
  const worse = Object.fromEntries(YEARS.map((Y, k) => [Y, { dd: k < 10 ? -14 : -10 }]));
  assert.equal(gate6(b, v, Y0, worse).verdict, 'FAIL');
  assert.equal(gate6(b, { ...v, top5: 50 }, Y0, Y0).verdict, 'FAIL');
  assert.equal(gate6(b, { ...v, medWin: 11 }, Y0, Y0).verdict, 'FAIL');
});
