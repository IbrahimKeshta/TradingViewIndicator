// node --test tools/backtest/r10-beta.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { prepBo } from './bo-model.mjs';
import { rng, extendPrep } from './one-validate.mjs';
import { detSeries } from './r4-exit-intel.mjs';
import { chain } from './r6-f04.mjs';
import { runAll, yearCuts, fixedRule, randomControl9, BASE_ID } from './r9-stocks.mjs';
import { SLOTS10, CAP, neighbours10, spec10, corrAt, betaAt, cuts10, makeHook, selectYear10, recordRule10 } from './r10-beta.mjs';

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
const IXof = (b) => ({ dates: b.map((x) => x.date), c: b.map((x) => x.close) });
function world(seed, ix) {
  const p = extendPrep(prepBo(bars(1500, seed))), n = p.C.length, d = detSeries(p, []), r = rng(seed + 100), r2 = rng(seed + 7);
  const tr = { up: Uint8Array.from({ length: n }, () => (r2() < 0.6 ? 1 : 0)), br: Float64Array.from({ length: n }, () => (r2() < 0.05 ? NaN : 100 * r2())) };
  d.st.choch = Uint8Array.from({ length: n }, () => (r() < 0.04 ? 1 : 0));
  return { sym: 'S' + seed, p, ict: null, d, tr, mintick: 0.01, valid: () => true, bars: p.bars, liq: false, IX: ix };
}

test('round-10 slots: 7 per base, 14 <= 20; neighbours; specs incl. combos with round-9 knobs', () => {
  assert.equal(SLOTS10.O.length, 7); assert.ok(SLOTS10.O.length + SLOTS10.F.length <= CAP);
  assert.deepEqual(neighbours10('O:B1-80'), ['O:B1-70', 'O:B1-90']); assert.deepEqual(neighbours10('F:B2-70'), ['F:B2-80']);
  assert.deepEqual(spec10('O:B2-90').k, { b2: 90 }); assert.deepEqual(spec10('F:B1-70+S2-55').k, { s2: 55, b1: 70 }); assert.equal(spec10('F:B1-70+S2-55').base, 'F');
  assert.deepEqual(spec10('ONE').k, {});
});

test('beta / correlation: a stock equal to the index has corr 1 and beta 1; a scaled copy has beta 2', () => {
  const ib = bars(600, 9), ix = IXof(ib);
  const mk = (scale) => { const b = ib.map((x, i) => ({ ...x, close: i ? ib[0].close * Math.pow(x.close / ib[0].close, scale) : x.close })); const p = extendPrep(prepBo(b)); return { sym: 'Z' + scale, p, bars: b, IX: ix }; };
  const a = mk(1), b2 = mk(2);
  assert.ok(Math.abs(corrAt(a, 500) - 1) < 1e-9); assert.ok(Math.abs(betaAt(a, 500) - 1) < 1e-9); assert.ok(Math.abs(betaAt(b2, 500) - 2) < 1e-9); assert.ok(Math.abs(corrAt(b2, 500) - 1) < 1e-9);
  assert.ok(Number.isNaN(corrAt(a, 100)));
});

test('hook: skip when the value is at or above the year cut; NaN never skips; no B knob never skips', () => {
  const st = { p: { bars: Array.from({ length: 10 }, () => ({ date: '2015-06-01' })) }, _b10: new Map([[5, 1.2], [6, NaN]]), _c10: new Map([[5, 0.5]]) };
  const h = makeHook({ 2015: { beta: { 70: 1.0, 80: 1.3, 90: 1.5 }, corr: { 70: 0.4, 80: 0.6, 90: 0.7 } } });
  assert.equal(h(st, { b1: 70 }, 5), false); assert.equal(h(st, { b1: 80 }, 5), true); assert.equal(h(st, { b1: 70 }, 6), true);
  assert.equal(h(st, { b2: 70 }, 5), false); assert.equal(h(st, { b2: 80 }, 5), true); assert.equal(h(st, {}, 5), true);
});

test('harness smoke: cut-offs, B variants via the hook, per-year selection incl. C, record chain, random control', () => {
  const ix = IXof(bars(1500, 99)), stocks = [3, 5, 11, 13, 17, 19].map((s) => world(s, ix));
  const cuts = yearCuts(stocks), C10 = cuts10(stocks), hook = makeHook(C10), cache = new Map();
  const rowsOf = (id) => { if (!cache.has(id)) { const s = spec10(id), r = { base: s.base, k: s.k }; cache.set(id, runAll(stocks, () => r, cuts, { hook })); } return cache.get(id); };
  // with no B knob the hook changes nothing
  assert.deepEqual(rowsOf('ONE').map((r) => r.open), runAll(stocks, fixedRule('ONE'), cuts).map((r) => r.open));
  assert.ok(rowsOf('O:B1-70').length <= rowsOf('ONE').length);
  for (const b of ['O', 'F']) {
    const picks = [2012, 2013, 2014].map((Y) => selectYear10(Y, b, rowsOf));
    for (const p of picks) { spec10(p.pick); assert.ok(p.scores.length >= 6); }
    const rec = chain(picks.map((p) => ({ Y: p.Y, pick: p.pick })), rowsOf);
    assert.equal(randomControl9(stocks, cuts, rec.length ? rec : rowsOf(BASE_ID[b]).slice(0, 20), picks, 2, recordRule10).seeds.length, 2);
  }
});
