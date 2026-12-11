// node --test tools/backtest/rd-pullback.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { rng } from './one-validate.mjs';
import { prepPb, simPb, mkCfg, gate, netLock, FINALISTS, VARIANTS, finalistCfg, pullbackAt, mx } from './rd-pullback.mjs';

function bars(n = 1600, seed = 3) {
  const r = rng(seed), out = [];
  let t = Date.UTC(2005, 0, 1) / 1000, c = 10;
  for (let i = 0; i < n; i++) {
    const o = c; c = Math.max(0.5, c * (1 + 0.004 * Math.sin(i / 40) + 0.025 * (r() - 0.48)));
    out.push({ time: t, date: new Date(t * 1000).toISOString().slice(0, 10), open: o, high: Math.max(o, c) * (1 + 0.012 * r()), low: Math.min(o, c) * (1 - 0.012 * r()), close: c, volume: 1000 });
    t += 86400;
  }
  return out;
}
const prep = (b) => prepPb(b, { EGX30: b });
const V11 = mkCfg(VARIANTS.find((v) => v.id === 'V11').over);

test('finalists are frozen copies of their DISCOVERY variants', () => {
  assert.deepEqual(FINALISTS.F1.over, VARIANTS.find((v) => v.id === 'V22').over);
  assert.deepEqual(FINALISTS.F2.over, VARIANTS.find((v) => v.id === 'V33').over);
  assert.equal(finalistCfg('F2').exit.bank, 1 / 3);
  assert.throws(() => finalistCfg('F9'));
});

test('causal: cutting the future off does not change any trade that closed before the cut', () => {
  for (const seed of [3, 7, 11]) {
    const b = bars(1600, seed), full = simPb('AAA', prep(b), V11);
    assert.ok(full.length > 5, `seed ${seed}: ${full.length} trades`);
    const cut = 1200, part = simPb('AAA', prep(b.slice(0, cut)), V11);
    const done = full.filter((r) => r.closeIdx < cut - 3);
    assert.deepEqual(part.slice(0, done.length).map((r) => [r.open, r.close, r.pnl]), done.map((r) => [r.open, r.close, r.pnl]));
  }
});

test('trade rules: stop-outs lose at least 1R, entries sit on a qualifying pullback, one position at a time', () => {
  const b = bars(1600, 5), p = prep(b), rows = simPb('AAA', p, V11);
  assert.ok(rows.length > 3);
  let prevClose = -1;
  for (const r of rows) {
    assert.ok(r.openIdx > prevClose); prevClose = r.closeIdx;
    assert.ok(r.stopAtr >= 2 - 1e-9 && r.stopAtr <= 3 + 1e-9);
    assert.ok(pullbackAt(p, r.openIdx, V11.pb));
    if (r.reason === 'Stop') assert.ok(r.R <= -1 + 1e-9, `R ${r.R}`);
    if (r.reason.startsWith('Target')) assert.ok(r.targetHit);
  }
});

test('net lock level makes the whole trade net +0.1%', () => {
  const e = 100, tgt = 104, bank = 1 / 3, x = netLock(e, tgt, bank);
  const pnl = 100 * ((bank * tgt + (1 - bank) * x) / e - 1) - 0.3;
  assert.ok(Math.abs(pnl - 0.1) < 1e-9);
});

test('gate: PASS, PROMISING and FAIL', () => {
  const one = { wr: 62, loss: -1000, avgLoss: -12, streak: 10, dd: -300, top5: 500, pf: 2, n: 100, profShare: 70 };
  assert.equal(gate(one, { ...one, wr: 70, loss: -800, avgLoss: -9, streak: 8, dd: -200, top5: 600, pf: 2.5, n: 80 }, true).verdict, 'PASS');
  assert.equal(gate(one, { ...one, wr: 70, loss: -800, avgLoss: -9, streak: 8, dd: -200, top5: 300, pf: 2.5, n: 80 }, true).verdict, 'PROMISING');
  assert.equal(gate(one, { ...one, wr: 64, loss: -800, avgLoss: -9, streak: 8, dd: -200, top5: 600, pf: 2.5, n: 80 }, true).verdict, 'FAIL');
  assert.equal(gate(one, { ...one, wr: 70, loss: -800, avgLoss: -9, streak: 8, dd: -200, top5: 600, pf: 2.5, n: 80, profShare: 50 }, true).verdict, 'FAIL');
  assert.equal(gate(one, { ...one, wr: 70, loss: -800, avgLoss: -9, streak: 8, dd: -200, top5: 600, pf: 2.5, n: 80, profShare: 50 }, false).verdict, 'PASS');
  assert.equal(mx([]).n, 0);
});
