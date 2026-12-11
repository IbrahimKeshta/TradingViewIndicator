// node --test tools/backtest/loss-before-target.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { prepBo } from './bo-model.mjs';
import { DEFAULT, simOne, extendPrep, rng } from './one-validate.mjs';
import { simLbt, structStop, judge, pickVariant, liquidAt, mx, AXES_LBT, FAMILIES, vKey, initialStop } from './loss-before-target.mjs';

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
const prep = (seed) => extendPrep(prepBo(bars(1500, seed)), AXES_LBT);
const sig = (rows) => rows.map((r) => [r.open, r.close, r.pnl, r.reason]);

test('no variant = simOne default, trade for trade', () => {
  for (const seed of [3, 5, 11]) {
    const p = prep(seed), ict = { PB: new Set(), TR: new Set() };
    const ref = simOne('AAA', p, ict, DEFAULT).rows;
    assert.ok(ref.length > 3);
    assert.deepEqual(sig(simLbt('AAA', p, ict, {})), sig(ref));
  }
});

test('fixed-stop control equals simOne with that sAtr', () => {
  const p = prep(5);
  for (const s of [2, 2.5]) assert.deepEqual(sig(simLbt('AAA', p, null, { sAtr: s })), sig(simOne('AAA', p, null, { ...DEFAULT, sAtr: s }).rows));
});

test('every variant changes the trades and its exits follow its rule', () => {
  const seeds = [3, 5, 11, 13, 17], ps = seeds.map(prep), base = ps.map((p) => JSON.stringify(sig(simLbt('AAA', p, null, {}))));
  for (const F of Object.values(FAMILIES)) for (const v of F.variants) assert.ok(ps.some((p, k) => JSON.stringify(sig(simLbt('AAA', p, null, v))) !== base[k]), vKey(v));
  const p = ps[1];
  for (const r of simLbt('AAA', p, null, { progress: 10 })) if (r.reason === 'Progress') { assert.ok(r.bars >= 10); assert.ok(p.C[r.closeIdx] < p.C[r.openIdx]); }
  for (const r of simLbt('AAA', p, null, { be: 1 })) if (r.reason === 'Breakeven') assert.ok(p.C[r.closeIdx] <= p.C[r.openIdx]);
  for (const r of simLbt('AAA', p, null, { preSma: { n: 30, from: 10 } })) if (r.reason === 'SMA pre-target') { assert.ok(r.bars >= 10); assert.ok(p.C[r.closeIdx] < p.smaN[30][r.closeIdx]); }
});

test('structure stop: lowest prior low - 0.25 ATR, clipped to 1.5..3 ATR', () => {
  const L = [9, 8, 9.5, 9.6, 9.7]; // entry index 5, look 5 -> low 8
  assert.equal(structStop(L, 5, 5, 10, 1), 7.75); // 8 - 0.25, inside [e - 3a, e - 1.5a] = [7, 8.5]
  assert.equal(structStop([9.9, 9.9], 2, 2, 10, 1), 8.5); // too close -> 1.5 ATR
  assert.equal(structStop([5, 9], 2, 2, 10, 1), 7); // too far -> 3 ATR
  assert.equal(initialStop({ L: [5, 9] }, 2, { struct: 2, sAtr: 2 }, 10, 1), 8); // combined with F5: tighter stop
});

test('judge, pick and liquidity', () => {
  const b = { loss: -1000, streak: 10, wr: 63, dd: -500, top5: 100, n: 1000 };
  assert.equal(judge(b, { loss: -900, streak: 10, wr: 62, dd: -500, top5: 100, n: 500 }).pass, true);
  assert.equal(judge(b, { loss: -901, streak: 10, wr: 62, dd: -500, top5: 100, n: 500 }).loss, false);
  assert.equal(judge(b, { loss: -500, streak: 11, wr: 70, dd: -100, top5: 900, n: 900 }).pass, false);
  const c = (k, wr, loss) => ({ k, m: { wr, loss } });
  assert.equal(pickVariant([c('a', 61, -10), c('b', 62, -500), c('c', 70, -600)]).k, 'b');
  assert.equal(pickVariant([c('a', 61, -10)]), null);
  const bs = Array.from({ length: 300 }, (_, i) => ({ close: 10, volume: i < 100 ? 100000 : 1000 }));
  assert.equal(liquidAt(bs, 261), false); // under 262 bars of history
  assert.equal(liquidAt(bs, 270), false); // median of bars 20..269 = 10 x 1000
  const rich = bs.map((x) => ({ ...x, volume: 20000 }));
  assert.equal(liquidAt(rich, 262), true);
  const m = mx([{ pnl: 5, R: 1, t: 1, sym: 'A', reason: 'x' }, { pnl: -3, R: -1, t: 2, sym: 'A', reason: 'Stop' }, { pnl: -1, R: 0, t: 3, sym: 'A', reason: 'Progress' }]);
  assert.equal(m.stopShare, 50); assert.equal(m.avgLoss, -2);
});
