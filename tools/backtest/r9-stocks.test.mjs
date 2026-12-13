// node --test tools/backtest/r9-stocks.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { prepBo } from './bo-model.mjs';
import { rng, extendPrep } from './one-validate.mjs';
import { detSeries } from './r4-exit-intel.mjs';
import { simR6, ONE_M, FILLS6 } from './r6-f04.mjs';
import { DEF, runBook } from './r7-f04.mjs';
import { SLOTS, VARIANTS, CAP, neighbours, spec, combo, drawSample, fnv1a, simStock, fixedRule, exitOne, features, lossFlags, quantile, gate9,
  groupCheck, namedCheck, E70, stopMult, entryOk, yearCuts, runAll, selectYear9, randomControl9, BASE_ID } from './r9-stocks.mjs';
import { chain } from './r6-f04.mjs';

// ---- random fixture (as r8-f04.test.mjs) -------------------------------------------------------------------------------------------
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
function world(seed) {
  const p = extendPrep(prepBo(bars(1500, seed))), n = p.C.length, d = detSeries(p, []), r = rng(seed + 100), r2 = rng(seed + 7);
  const tr = { up: Uint8Array.from({ length: n }, () => (r2() < 0.6 ? 1 : 0)), br: Float64Array.from({ length: n }, () => (r2() < 0.05 ? NaN : 100 * r2())) };
  d.st.choch = Uint8Array.from({ length: n }, () => (r() < 0.04 ? 1 : 0));
  return { sym: 'S' + seed, p, ict: null, d, tr, mintick: 0.01, valid: () => true };
}
const key = (r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(9)}`;

test('variant log: 12 selectable slots per base + 2 neighbours each = 28 <= 40; ids, specs, neighbours, combos', () => {
  assert.equal(SLOTS.O.length, 12); assert.equal(SLOTS.F.length, 12); assert.equal(VARIANTS.length, 28); assert.ok(VARIANTS.length <= CAP);
  assert.deepEqual(neighbours('O:S1-1.25'), ['O:S1-1', 'O:S1-1.5']); assert.deepEqual(neighbours('F:S1-1'), ['F:S1-1.25']);
  assert.deepEqual(neighbours('O:S3-33.3'), ['O:S3-25', 'O:S3-40']); assert.deepEqual(neighbours('F:S5-20'), ['F:S5-10']); assert.deepEqual(neighbours('O:S4-3.5'), ['O:S4-4']);
  assert.deepEqual(spec('F:S1-1.5').k, { s1: 1.5 }); assert.equal(spec('O:S2-50').base, 'O'); assert.deepEqual(spec('O:S3-33.3').k, { s3: 33.3 });
  assert.equal(combo('O:S5-10', 'O:S1-1.25'), 'O:S1-1.25+S5-10'); assert.deepEqual(spec('O:S1-1.25+S5-10').k, { s1: 1.25, s5: 10 });
  for (const b of ['O', 'F']) for (const s of SLOTS[b]) if (!s.endsWith('S6')) for (const nb of neighbours(s)) assert.ok(VARIANTS.includes(nb), nb);
});

test('seeded EGX70 sample: deterministic, 25 distinct members of EGX70', () => {
  const a = drawSample(E70), b = drawSample(E70);
  assert.deepEqual(a, b); assert.equal(a.length, 25); assert.equal(new Set(a).size, 25); for (const s of a) assert.ok(E70.includes(s));
  assert.notDeepEqual(drawSample(E70, 25, 'other-seed'), a); assert.equal(fnv1a('a'), 0xe40c292c);
});

test('harness smoke: cut-offs, every variant, per-year selection, record chain, random control on a synthetic book', () => {
  const stocks = [3, 5, 11, 13, 17, 19].map(world).map((s) => ({ ...s, bars: s.p.bars, liq: false }));
  const cuts = yearCuts(stocks), cache = new Map();
  const rowsOf = (id) => { if (!cache.has(id)) cache.set(id, runAll(stocks, fixedRule(id), cuts)); return cache.get(id); };
  for (const id of VARIANTS.filter((x) => !x.endsWith(':S6'))) assert.ok(Array.isArray(rowsOf(id)), id);
  for (const b of ['O', 'F']) {
    const picks = [2012, 2013, 2014].map((Y) => selectYear9(Y, b, rowsOf));
    for (const p of picks) { assert.ok(typeof p.pick === 'string'); assert.ok(p.scores.length >= 11); spec(p.pick); }
    const rec = chain(picks.map((p) => ({ Y: p.Y, pick: p.pick })), rowsOf);
    const rc = randomControl9(stocks, cuts, rec.length ? rec : rowsOf(BASE_ID[b]).slice(0, 20), picks, 2);
    assert.equal(rc.seeds.length, 2);
  }
});

test('parity: knobs off, r9 ONE equals r6 simR6(ONE_M, r6 fills) and r9 F-04L equals r7 runBook(DEF) trade for trade', () => {
  for (const seed of [3, 5, 11, 13, 17]) {
    const st = world(seed);
    const a = simStock(st, fixedRule('ONE'), {}).map(key), b = simR6(st.sym, st.p, st.ict, st.d, st.tr, ONE_M, { mintick: 0.01, ...FILLS6.r6 }).map(key);
    assert.deepEqual(a, b, 'ONE ' + seed); assert.ok(a.length >= 5, String(a.length));
    const c = simStock(st, fixedRule('F04L'), {}).map(key).sort(), d = runBook([st], DEF).rows.map(key).sort();
    assert.deepEqual(c, d, 'F04L ' + seed); assert.ok(c.length > 10);
  }
});

// ---- handcrafted stock: breakout at bar s, entry 101 at the next open, ATR 1 ------------------------------------------------------
function hand(edit, s = 270, n = 340) {
  const C = new Float64Array(n).fill(100), H = new Float64Array(n).fill(100.2), O = new Float64Array(n).fill(100), L = new Float64Array(n).fill(99.8);
  const hi120 = new Float64Array(n).fill(100.5); for (let i = s; i < n; i++) hi120[i] = 1e9;
  C[s] = 101; H[s] = 101.2;
  for (let i = s + 1; i < n; i++) { C[i] = 101; H[i] = 101.2; O[i] = 101; L[i] = 100.8; }
  const st = { choch: new Uint8Array(n), mb: new Uint8Array(n), ma: new Uint8Array(n), sma20: new Uint8Array(n) };
  const tr = { up: new Uint8Array(n).fill(1), br: new Float64Array(n).fill(55) };
  const S = { C, H, O, L, st, tr, s };
  edit(S);
  const bars = Array.from({ length: n }, (_, i) => ({ time: i * 86400, date: new Date(Date.UTC(2015, 0, 1) + i * 864e5).toISOString().slice(0, 10), volume: 1 }));
  const p = { C, H, O, L, bars, hiN: { 120: hi120 }, atr: new Float64Array(n).fill(1), vol20: new Float64Array(n).fill(1), sma20: new Float64Array(n).fill(0), sma50: new Float64Array(n).fill(NaN) };
  return { sym: 'X', p, ict: null, d: { st }, tr, mintick: 0.01, valid: () => true };
}
const buf = (x) => x + Math.max(0.01, 0.001 * x);

test('exitOne: 3-ATR stop, 1/3 at +3 ATR, trail on SMA20 from entry+4, 120-bar cap; the stop distance is a parameter', () => {
  let h = hand((S) => { S.C[275] = 97.9; });
  assert.equal(exitOne(h.p, h.d, 270, 101, 1, 3, buf).j, 275);
  assert.equal(exitOne(h.p, h.d, 270, 101, 1, 4, buf), null); // 4 ATR stop (97) not hit; the 120-bar cap lies beyond the data -> open
  h = hand((S) => { S.H[272] = 104.5; S.C[272] = 104; for (let i = 273; i < 340; i++) S.C[i] = 105; S.st.sma20[276] = 1; });
  const x = exitOne(h.p, h.d, 270, 101, 1, 3, buf); assert.equal(x.reason, 'Target, then Trail'); assert.equal(x.j, 276); assert.ok(Math.abs(x.price - (104 / 3 + 2 / 3 * 105)) < 1e-9);
});

test('S1 / S4 stop multiple; S2 / S3 entry filters; S5 re-entry once after a stop when the close comes back above entry', () => {
  // S5: stopped at 275 (close 97.9 <= 98), close 101.5 > 101 at 280 -> RE signal at 280, entry at the 281 open
  const h = hand((S) => { S.C[275] = 97.9; for (let i = 276; i < 280; i++) S.C[i] = 99; S.C[280] = 101.5; S.C[300] = 97; });
  const base = simStock(h, fixedRule('O:S1-1'), {}); // S1 with NaN medPull -> 3 ATR, no re-entry
  assert.equal(base.length, 1);
  h._f = null;
  const re = simStock(hand((S) => { S.C[275] = 97.9; for (let i = 276; i < 280; i++) S.C[i] = 99; S.C[280] = 101.5; S.C[300] = 97; }), fixedRule('O:S5-10'), {});
  assert.equal(re.length, 2); assert.equal(re[1].src, 'RE'); assert.equal(re[1].openIdx, 280); assert.equal(re[1].from, 'BO');
  // window too short: the close above entry comes 25 bars after the stop
  const late = simStock(hand((S) => { S.C[275] = 97.9; for (let i = 276; i < 300; i++) S.C[i] = 99; S.C[300] = 101.5; }), fixedRule('O:S5-20'), {});
  assert.equal(late.length, 1);
  // a re-entry that is stopped does not open another window
  const two = simStock(hand((S) => { S.C[275] = 97.9; for (let i = 276; i < 280; i++) S.C[i] = 99; S.C[280] = 101.5; S.C[290] = 97; for (let i = 291; i < 300; i++) S.C[i] = 99; S.C[300] = 101.5; S.C[310] = 97; }), fixedRule('O:S5-20'), {});
  assert.equal(two.length, 2);
  // S4: gappy stock (gap cut 0) -> stop 4 ATR; S1+S4 -> wider of the two
  const g = hand((S) => { for (let i = 1; i < 340; i++) S.O[i] = S.C[i - 1] + (i % 2 ? 0.8 : -0.8); });
  assert.equal(stopMult(g, { s4: 4 }, 300, { 2015: { gap67: 0 } }), 4);
  assert.equal(stopMult(g, { s4: 4 }, 300, { 2015: { gap67: 101 } }), 3);
  assert.equal(stopMult(g, { s1: 1.5 }, 300, {}), 3); // medPull NaN (no rising trend) -> 3
  // S3 / S2 with prior-year follow-through below the cut -> filtered; < 5 events -> allowed
  const f = hand(() => {}); const F = features(f);
  F.ftAsOf = (src, Y) => (src === 'BO' ? 20 : 60);
  assert.equal(entryOk(f, { s3: 33.3 }, 300, 'BO', { 2015: { ft: { 33.3: 40 } } }), false);
  assert.equal(entryOk(f, { s3: 33.3 }, 300, 'BO', { 2015: { ft: { 33.3: 10 } } }), true);
  assert.equal(entryOk(f, { s2: 50 }, 300, 'BO', {}), false); assert.equal(entryOk(f, { s2: 50 }, 300, 'PB', {}), true);
  F.ftAsOf = () => NaN; assert.equal(entryOk(f, { s2: 50, s3: 33.3 }, 300, 'BO', { 2015: { ft: { 33.3: 40 } } }), true);
});

test('features: pullback depth, follow-through events counted from their resolution, gap share, quantile', () => {
  const h = hand((S) => { S.H[300] = 104.5; S.L[305] = 100.5; S.O[310] = 103; });
  const F = features(h);
  // window ending 305: run high 104.5 at 300, low 100.5 at 305 -> 4 ATR
  assert.ok(Math.abs(F.pull[305] - 4) < 1e-9);
  assert.equal(F.ev.length, 1); assert.equal(F.ev[0].src, 'BO'); assert.equal(F.ev[0].win, 1); assert.equal(F.ev[0].m, 300);
  assert.ok(Number.isNaN(F.ftAt('BO', 339))); // fewer than 5 events
  assert.ok(Math.abs(F.gap(339) - 100 / 250) < 1e-9); // one gap (bar 310) in 250 bars
  assert.equal(quantile([1, 2, 3, 4, 5], 0.5), 3); assert.equal(quantile([0, 10], 0.25), 2.5);
});

test('loss flags and primary category precedence', () => {
  const h = hand((S) => { S.C[275] = 96.5; for (let i = 276; i < 290; i++) S.C[i] = 99; S.C[290] = 101.5; });
  const Mk = { IX: { dates: h.p.bars.map((b) => b.date), c: new Float64Array(340).fill(1000) }, BR: { dates: h.p.bars.map((b) => b.date), b50: new Float64Array(340).fill(55) } };
  const r = { reason: 'Stop', openIdx: 270, closeIdx: 275, e: 101, a: 1, mult: 3, bars: 5, open: h.p.bars[270].date, close: h.p.bars[275].date };
  let f = lossFlags(r, h.p, Mk);
  assert.equal(f.F1, true); assert.equal(f.F2, false); assert.equal(f.F3, true); assert.equal(f.F5, true); assert.equal(f.F4, false); assert.equal(f.cat, 'F3 gap-through');
  Mk.BR.b50[275] = 30; f = lossFlags(r, h.p, Mk); assert.equal(f.cat, 'F4 market drop');
});

test('gate and checks', () => {
  const m = (o) => ({ loss: -100, lossPT: -5, netPT: 2, wr: 60, streakX: 10, shf: { cagr: 10, dd: -20 }, ...o });
  const ok = { e30: { ok: true, misses: 0 }, e70: { ok: true, misses: 0 } }, nm = { ok: true, narrow: true }, rnd = { cagr: 5, netPT: 1 }, eq = { ok: true, margin: 0 };
  const b = m({}), v = m({ loss: -90, lossPT: -4.5, netPT: 2.1, wr: 58, streakX: 10, shf: { cagr: 11, dd: -19 } });
  assert.equal(gate9(b, v, true, ok, nm, rnd, eq).verdict, 'PASS');
  assert.equal(gate9(b, v, false, ok, nm, rnd, eq).verdict, 'FAIL'); // WR 2 pts lower on the F-04L base, beyond the 1-pt narrow margin
  assert.equal(gate9(b, { ...v, wr: 59.5 }, false, ok, nm, rnd, eq).verdict, 'PROMISING');
  assert.equal(gate9(b, { ...v, lossPT: -6 }, true, ok, nm, rnd, eq).verdict, 'FAIL');
  const rows = (s, pnls) => pnls.map((x) => ({ sym: s, pnl: x }));
  const g = groupCheck([...rows('A', [5, -2])], [...rows('A', [5, -3])], ['A']); assert.equal(g.ok, true);
  const n = namedCheck([...rows('EFIH', [3, -1]), ...rows('Z', [1])], [...rows('EFIH', [3, -2]), ...rows('Z', [1])]); assert.equal(n.nOk, 1); assert.equal(n.othersOk, true);
});
