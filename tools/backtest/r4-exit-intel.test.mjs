// node --test tools/backtest/r4-exit-intel.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { prepBo } from './bo-model.mjs';
import { rng, simOne, extendPrep, DEFAULT } from './one-validate.mjs';
import { detSeries, simX, ONE_X, batch1, batch2, gate, pickFinalists, PHASE_A, DETS } from './r4-exit-intel.mjs';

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

test('simX with the ONE config reproduces one-validate simOne trade for trade (base and real fills)', () => {
  let total = 0;
  for (const seed of [3, 5, 11, 13]) for (const opt of [{}, { nextOpen: true, slip: true, tgtBuf: true }]) {
    const p = prep(seed), d = detSeries(p, []);
    const a = simX('X', p, null, d, ONE_X, opt).map(key), b = simOne('X', p, null, DEFAULT, opt).rows.map(key);
    assert.deepEqual(a, b); total += a.length;
  }
  assert.ok(total > 10, `too few trades in the fixture (${total})`);
});

test('detector events are the bar the state turns true; event-only detectors equal their state', () => {
  const p = prep(7), d = detSeries(p, [{ bar: 400, tier: 'internal', type: 'CHoCH', side: 'bear' }, { bar: 401, tier: 'major', type: 'CHoCH', side: 'bear' }]);
  for (const k of ['swing', 'low10', 'low20', 'sma20', 'sma50']) for (let i = 1; i < p.C.length; i++) assert.equal(d.ev[k][i], d.st[k][i] && !d.st[k][i - 1] ? 1 : 0, k);
  assert.equal(d.st.choch[400], 1); assert.equal(d.st.choch[401], 0);
  for (let i = 0; i < p.C.length; i++) assert.equal(d.ev.hvd[i], d.st.hvd[i]);
});

test('runner variants keep the entry and the pre-activation exits of ONE', () => {
  for (const v of batch1(PHASE_A.picks)) for (const seed of [3, 11]) {
    const p = prep(seed), d = detSeries(p, []);
    const one = simX('X', p, null, d, ONE_X), x = simX('X', p, null, d, v.cfg);
    if (!one.length) continue;
    assert.equal(x[0].open, one[0].open, v.id);
    if (one[0].reason === 'Stop') assert.equal(key(x[0]), key(one[0]), v.id);
  }
});

test('variant cap and gate verdicts', () => {
  const b1 = batch1(['choch', 'swing', 'low20']);
  assert.equal(b1.length, 12);
  const fake = b1.map((v, k) => ({ ...v, real: { top5: k }, g: { g3: k % 2 === 0, g4: true } }));
  const b2 = batch2(fake);
  assert.equal(b2.length, 9); assert.ok(b1.length + b2.length <= 24);
  assert.deepEqual([...new Set(b2.map((v) => v.from))], ['B11', 'B09', 'B07']);
  const b = { medWin: 5, medLoss: -6, payoff: 1.2, net: 100, top5: 50, loss: -100, avgLoss: -5, streak: 10, dd: -50, wr: 62, n: 100, sim: { cagr: 10, dd: -20 } };
  const good = { ...b, medWin: 7, payoff: 1.5, net: 120, top5: 60, loss: -90, avgLoss: -4.5, streak: 9, dd: -40, wr: 64, n: 95, sim: { cagr: 12, dd: -20.5 } };
  assert.equal(gate(b, good, 6).verdict, 'PASS');
  assert.equal(gate(b, { ...good, net: 90 }, 6).verdict, 'PROMISING');
  assert.equal(gate(b, good, 4).verdict, 'FAIL');
  assert.equal(gate(b, { ...good, n: 80 }, 6).verdict, 'FAIL');
  assert.ok(DETS.includes('chand'));
  const log = [{ id: 'A', cfg: { runner: ['x'] }, real: { top5: 5 }, g: { g1: 1, g3: 1, g4: 1, g6: 1, g7: 1 } }, { id: 'B', cfg: { runner: ['x'] }, real: { top5: 9 }, g: { g1: 1, g3: 1, g4: 1, g6: 1, g7: 1 } }, { id: 'C', cfg: { runner: ['y'] }, real: { top5: 1 }, g: { g1: 1, g3: 1, g4: 1, g6: 1, g7: 1 } }];
  assert.deepEqual(pickFinalists(log), { picks: ['B', 'C'], fallback: false });
});
