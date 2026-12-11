// node --test tools/backtest/rd-selection.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { prepBo } from './bo-model.mjs';
import { DEFAULT, simOne, extendPrep, rng } from './one-validate.mjs';
import { simSel, AXES_SEL, asOf, mIdx, stopsBefore, eqBelowSma, gate, eligible, variant, SINGLES, FINALISTS } from './rd-selection.mjs';

function bars(n = 1500, seed = 3) {
  const r = rng(seed), out = [];
  let t = Date.UTC(2010, 0, 1) / 1000, c = 10;
  for (let i = 0; i < n; i++) {
    const o = c; c = Math.max(0.5, c * (1 + (i < 300 ? 0.002 * Math.sin(i / 3) : 0.03 * (r() - 0.47))));
    out.push({ time: t, date: new Date(t * 1000).toISOString().slice(0, 10), open: o, high: Math.max(o, c) * (1 + 0.01 * r()), low: Math.min(o, c) * (1 - 0.01 * r()), close: c, volume: 1000 });
    t += 86400;
  }
  return out;
}
const prep = (seed) => extendPrep(prepBo(bars(1500, seed)), AXES_SEL);
const sig = (rows) => rows.map((r) => [r.open, r.close, r.pnl, r.reason]);

test('no gate = simOne default, trade for trade', () => {
  for (const seed of [3, 5, 11]) {
    const p = prep(seed), ict = { PB: new Set(), TR: new Set() }, ref = simOne('AAA', p, ict, DEFAULT).rows;
    assert.ok(ref.length > 3);
    assert.deepEqual(sig(simSel('AAA', p, ict, null)), sig(ref));
    assert.deepEqual(sig(simSel('AAA', p, ict, () => true)), sig(ref));
  }
});

test('a skipped signal leaves the stock flat; taken trades keep ONE mechanics', () => {
  const p = prep(5), all = simSel('AAA', p, null), first = all[0].openIdx;
  const g = simSel('AAA', p, null, (i) => i !== first);
  assert.ok(!g.some((r) => r.openIdx === first));
  assert.ok(g.length >= 1 && g[0].openIdx > first);
  // every gated trade has the same exit as an ungated simulation started at that bar would (exits do not depend on the gate)
  for (const r of g) { const only = simSel('AAA', p, null, (i) => i === r.openIdx); assert.deepEqual(sig(only), sig([r])); }
});

test('gate sees only data up to the signal bar', () => {
  const p = prep(11), seen = [];
  simSel('AAA', p, null, (i) => { seen.push(i); return true; });
  assert.ok(seen.length > 0);
  // the gate is called with the bar index of the signal; trades open on exactly those bars
  const rows = simSel('AAA', p, null, () => true);
  for (const r of rows) assert.ok(seen.includes(r.openIdx));
});

test('market helpers are strictly causal', () => {
  const dates = ['2020-01-01', '2020-01-02', '2020-01-05'];
  assert.equal(asOf(dates, '2019-12-31'), -1);
  assert.equal(asOf(dates, '2020-01-03'), 1);
  const M = { dates, stops: Float64Array.from([0, 1, 3, 4]), eq: Float64Array.from([0, 5, -10]) };
  assert.deepEqual(mIdx(M, '2020-01-02'), { m: 1, mp: 0 });    // same date: shadow trades of that day not used
  assert.deepEqual(mIdx(M, '2020-01-03'), { m: 1, mp: 1 });    // between dates: last date counts
  assert.equal(stopsBefore(M, 1, 2), 3);                         // stop-outs closed on dates[0..1]
  assert.equal(stopsBefore(M, 0, 10), 1);
  assert.equal(stopsBefore(M, -1, 10), 0);
  assert.equal(eqBelowSma(M, 2, 3), true);                       // -10 < mean(0,5,-10)
});

test('gate rules', () => {
  const b = { wr: 62, loss: -100, avgLoss: -13, streak: 11, dd: -700, top5: 50, pf: 2.1, n: 100 };
  const v = { wr: 66, loss: -80, avgLoss: -12.9, streak: 9, dd: -500, top5: 55, pf: 2.3, n: 60, stocks: 10, profStocks: 6 };
  assert.ok(gate(b, v, 'CONFIRM-2').pass);
  assert.ok(!gate(b, { ...v, profStocks: 5 }, 'CONFIRM-2').pass);
  assert.ok(gate(b, { ...v, profStocks: 5 }, 'CONFIRM-1').pass);
  const lessProfit = gate(b, { ...v, top5: 10, pf: 2 }, 'CONFIRM-1');
  assert.ok(!lessProfit.pass && lessProfit.promising);
  assert.ok(!eligible(b, { ...v, avgLoss: -14 }));
  assert.ok(!eligible(b, { ...v, n: 49 }));
});

test('variants and finalists are well formed', () => {
  assert.equal(SINGLES.length, 26);
  assert.equal(new Set(SINGLES.map((s) => s.id)).size, 26);
  assert.match(variant(['A2', 'C1']).k, /A2 .* AND C1 /);
  assert.throws(() => variant(['ZZ']));
  for (const ids of Object.values(FINALISTS)) { assert.ok(ids.length >= 1 && ids.length <= 2); variant(ids); }
  assert.ok(Object.keys(FINALISTS).length <= 2);
});
