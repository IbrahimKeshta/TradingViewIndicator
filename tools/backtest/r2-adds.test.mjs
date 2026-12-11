// node --test tools/backtest/r2-adds.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { prepBo } from './bo-model.mjs';
import { rng } from './one-validate.mjs';
import { prepRd, simBk } from './rd-breakout.mjs';
import { simCore, simAdds, recentDrop, eqSim, gate, episodes, VARIANTS, F2CFG } from './r2-adds.mjs';

function bars(n = 2000, seed = 3) {
  const r = rng(seed), out = [];
  let t = Date.UTC(2010, 0, 1) / 1000, c = 10;
  for (let i = 0; i < n; i++) {
    const o = c; c = Math.max(0.5, c * (1 + (i < 300 ? 0.002 * Math.sin(i / 3) : 0.03 * (r() - 0.46))));
    out.push({ time: t, date: new Date(t * 1000).toISOString().slice(0, 10), open: o * (1 + 0.004 * (r() - 0.5)), high: Math.max(o, c) * (1 + 0.01 * r()), low: Math.min(o, c) * (1 - 0.01 * r()), close: c, volume: 1000 });
    t += 86400;
  }
  return out;
}
const prep = (seed) => prepRd(prepBo(bars(2000, seed)));
const SEEDS = [3, 5, 11, 13, 17, 23];

test('core with base fills equals rd-breakout simBk F2 trade for trade', () => {
  for (const seed of SEEDS) {
    const p = prep(seed), a = simCore('X', p, F2CFG), b = simBk('X', p, F2CFG);
    assert.equal(a.length, b.length);
    a.forEach((r, k) => { assert.equal(r.open, b[k].open); assert.equal(r.close, b[k].close); assert.equal(r.pnl, b[k].pnl); });
  }
});

test('adds follow the add-on rules for every variant and both fills', () => {
  let total = 0;
  for (const seed of SEEDS) for (const real of [false, true]) {
    const p = prep(seed), cores = simCore('X', p, F2CFG, { real });
    for (const v of VARIANTS) {
      const adds = simAdds('X', p, cores, v.add, { real });
      total += adds.length;
      let prevClose = -1;
      for (const r of adds) {
        const c = cores.find((x) => x.ep === r.ep);
        assert.ok(c.tBar >= 0 && r.openIdx >= c.tBar && r.openIdx < c.closeIdx, 'add only while the core stop >= entry');
        assert.ok(r.openIdx > prevClose, 'at most one add open (2 units per stock)');
        prevClose = r.closeIdx;
        assert.ok(!recentDrop(p, r.openIdx), 'no add after a > 1 ATR down close in the last 5 bars');
        assert.ok(r.stopPct > 0);
        assert.equal(r.pnl, r.size * r.rawPnl);
        if (v.add.fam === 'D1') { assert.ok(p.C[r.openIdx] > p.hi20[r.openIdx - 1]); assert.ok(r.closeIdx <= c.closeIdx, 'D1 rides with the core'); }
        else assert.ok(r.closeIdx - r.openIdx <= v.add.maxBars, 'D2 max bars');
      }
      if (v.add.maxAdds === 1) { const per = {}; for (const r of adds) per[r.ep] = (per[r.ep] || 0) + 1; assert.ok(Object.values(per).every((x) => x <= 1)); }
    }
  }
  assert.ok(total > 0, 'synthetic data produced adds');
});

test('D1 add stop is never below the core entry', () => {
  for (const seed of SEEDS) {
    const p = prep(seed), cores = simCore('X', p, F2CFG);
    for (const r of simAdds('X', p, cores, VARIANTS[0].add)) {
      const c = cores.find((x) => x.ep === r.ep), ea = p.C[r.openIdx], stp = ea * (1 - r.stopPct / 100);
      assert.ok(stp >= c.e - 1e-9);
    }
  }
});

test('eqSim: size scales risk; a 1x gross cap binds', () => {
  const mkR = (sym, d0, d1, pnl, size = 1) => ({ sym, open: d0, close: d1, t: Date.parse(d0) / 1000, pnl: size * pnl, rawPnl: pnl, stopPct: 5, size, kind: 'core' });
  const one = eqSim([mkR('A', '2010-01-01', '2010-02-01', 10)], { from: '2005-01-01', noLev: false });
  const half = eqSim([mkR('A', '2010-01-01', '2010-02-01', 10, 0.5)], { from: '2005-01-01', noLev: false });
  assert.ok(Math.abs(one.final - 1.02) < 1e-12); assert.ok(Math.abs(half.final - 1.01) < 1e-12);
  const tight = { ...mkR('A', '2010-01-01', '2010-02-01', 10), stopPct: 0.5 }; // 2x notional wanted, capped at 1x
  assert.ok(Math.abs(eqSim([tight], { from: '2005-01-01' }).final - 1.1) < 1e-12);
});

test('gate and episodes', () => {
  const m = (o) => ({ n: 100, wr: 70, net: 1000, top5: 500, win: 2000, loss: -1000, avgLoss: -10, streak: 5, dd: -100, avg: 1, ...o });
  const f2 = m({}), s = { cagr: 20, dd: -20 };
  assert.equal(gate(f2, m({ net: 1200, top5: 600, win: 2200, loss: -1000 }), f2, m({ wr: 70, avg: 1 }), s, { cagr: 21, dd: -20.5 }).verdict, 'PASS');
  assert.equal(gate(f2, m({ net: 1050 }), f2, m({}), s, { cagr: 21, dd: -20.5 }).verdict, 'PROMISING');
  assert.equal(gate(f2, m({ net: 1200, top5: 600, win: 2200, loss: -1100 }), f2, m({}), s, { cagr: 21, dd: -20 }).verdict, 'FAIL');
  const e = episodes([{ ep: 'a', pnl: -10 }, { ep: 'b', pnl: 5 }], [{ ep: 'b', pnl: -30 }]);
  assert.equal(e.worst, -25); assert.equal(e.worstCore, -10); assert.equal(e.below20, 1); assert.equal(e.episodesWithAdd, 1);
});
