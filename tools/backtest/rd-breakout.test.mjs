// node --test tools/backtest/rd-breakout.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { prepBo } from './bo-model.mjs';
import { rng } from './one-validate.mjs';
import { simBk, prepRd, mk, stopFor, gate, isBo, VARIANTS, FINALISTS, BASE_CFG } from './rd-breakout.mjs';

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
const prep = (seed) => prepRd(prepBo(bars(1500, seed)));

test('mk merges nested overrides without touching the base config', () => {
  const c = mk({ look: 40, stop: { wide: 'clip' }, tgt: { R: 0.5 } });
  assert.equal(c.look, 40); assert.equal(c.stop.wide, 'clip'); assert.equal(c.stop.n, 10); assert.equal(c.tgt.R, 0.5);
  assert.equal(BASE_CFG.stop.wide, 'skip'); assert.equal(BASE_CFG.look, 120);
});

test('stop: structure low clipped or skipped at maxAtr, never closer than minAtr', () => {
  const p = prep(5), i = 600, a = p.atr[i], e = p.C[i];
  const clip = stopFor(p, i, mk({ stop: { wide: 'clip' } }), e, a);
  assert.ok(e - clip <= 3 * a + 1e-9 && e - clip >= 1 * a - 1e-9);
  const skip = stopFor(p, i, mk({}), e, a);
  if (skip !== null) assert.equal(skip, clip);
  const far = stopFor(p, i, mk({ stop: { wide: 'skip', maxAtr: 0.01, minAtr: 0 } }), e, a);
  assert.equal(far, null);
});

test('trades follow their rules: one position, stop, partial then break-even, pnl', () => {
  let total = 0;
  for (const seed of [3, 5, 11, 13]) {
    const p = prep(seed);
    for (const f of Object.values(FINALISTS)) {
      const cfg = mk(f.cfg), rows = simBk('AAA', p, cfg);
      total += rows.length;
      for (let k = 1; k < rows.length; k++) assert.ok(rows[k].openIdx > rows[k - 1].closeIdx, 'one position at a time');
      for (const r of rows) {
        assert.ok(isBo(p, r.openIdx, cfg.look), 'entry on a breakout bar');
        const e = p.C[r.openIdx], stp = e - r.stopPct / 100 * e;
        if (r.reason === 'Stop') { assert.ok(p.C[r.closeIdx] <= stp + 1e-9); assert.ok(Math.abs(r.pnl - (100 * (p.C[r.closeIdx] / e - 1) - 0.3)) < 1e-9); }
        if (r.reason === 'Target, then Breakeven') assert.ok(p.C[r.closeIdx] <= e * 1.003 + 1e-9);
        if (r.targetHit) assert.ok(r.pnl > (cfg.bank * cfg.tgt.R * r.stopPct) + (1 - cfg.bank) * (100 * (p.C[r.closeIdx] / e - 1)) - 0.3 - 1e-6);
        assert.ok(r.bars <= cfg.cap);
      }
    }
  }
  assert.ok(total > 10);
});

test('random-entry mode uses the same exits and reports flat bars', () => {
  const p = prep(7), rows = simBk('AAA', p, mk(FINALISTS.F1.cfg), { q: 0.02, rand: rng(1) });
  assert.ok(rows.length > 3 && rows.flat > rows.length);
  assert.ok(rows.every((r) => r.src === 'RND'));
});

test('gate: PASS / PROMISING / FAIL per the protocol', () => {
  const one = { wr: 62, loss: -100, avgLoss: -13, streak: 11, dd: -50, top5: 100, pf: 2, n: 100, profShare: 60 };
  assert.equal(gate(one, { ...one, wr: 66, loss: -80, avgLoss: -10, top5: 120, pf: 2.5 }, 'CONFIRM-1').verdict, 'PASS');
  assert.equal(gate(one, { ...one, wr: 66, loss: -80, avgLoss: -10, top5: 90, pf: 2.5 }, 'CONFIRM-1').verdict, 'PROMISING');
  assert.equal(gate(one, { ...one, wr: 64, loss: -80, avgLoss: -10, top5: 120, pf: 2.5 }, 'CONFIRM-1').verdict, 'FAIL');
  assert.equal(gate(one, { ...one, wr: 66, loss: -80, avgLoss: -10, top5: 120, pf: 2.5, profShare: 50 }, 'CONFIRM-2').verdict, 'FAIL');
  assert.equal(gate(one, { ...one, wr: 66, loss: -80, avgLoss: -10, top5: 120, pf: 2.5, streak: 12 }, 'CONFIRM-1').verdict, 'FAIL');
});

test('discipline: at most 40 variants, at most 2 finalists, each finalist is a logged variant', () => {
  assert.ok(VARIANTS.length <= 40);
  assert.equal(new Set(VARIANTS.map((v) => v.id)).size, VARIANTS.length);
  assert.ok(Object.keys(FINALISTS).length <= 2);
  for (const f of Object.values(FINALISTS)) assert.deepEqual(f.cfg, VARIANTS.find((v) => v.id === f.from).cfg);
});
