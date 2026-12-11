// node --test tools/backtest/r2-exits.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { prepBo } from './bo-model.mjs';
import { rng } from './one-validate.mjs';
import { prepRd, simBk, mk, FINALISTS as BK } from './rd-breakout.mjs';
import { simR, cfgOf, gate, pickFinalists, VARIANTS } from './r2-exits.mjs';

function bars(n = 1500, seed = 3) {
  const r = rng(seed), out = [];
  let t = Date.UTC(2010, 0, 1) / 1000, c = 10;
  for (let i = 0; i < n; i++) {
    const o = c; c = Math.max(0.5, c * (1 + (i < 300 ? 0.002 * Math.sin(i / 3) : 0.03 * (r() - 0.47))));
    out.push({ time: t, date: new Date(t * 1000).toISOString().slice(0, 10), open: o * (1 + 0.004 * (r() - 0.5)), high: Math.max(o, c) * (1 + 0.01 * r()), low: Math.min(o, c) * (1 - 0.01 * r()), close: c, volume: 1000 });
    t += 86400;
  }
  return out;
}
const prep = (seed) => prepRd(prepBo(bars(1500, seed)));
const key = (r) => `${r.open}|${r.close}|${r.pnl.toFixed(9)}`;

test('simR with the F2 config reproduces rd-breakout simBk trade for trade (base fills)', () => {
  let total = 0;
  for (const seed of [3, 5, 11, 13]) {
    const a = simR('X', prep(seed), cfgOf()).map(key), b = simBk('X', prep(seed), mk(BK.F2.cfg)).map(key);
    assert.deepEqual(a, b); total += a.length;
  }
  assert.ok(total > 10, `too few trades in the fixture (${total})`);
});

test('real fills: entry at the next open, slippage lowers every trade', () => {
  for (const seed of [3, 5]) {
    const p = prep(seed), base = simR('X', p, cfgOf(), { nextOpen: true }), slip = simR('X', p, cfgOf(), { nextOpen: true, slip: true });
    assert.equal(base.length, slip.length);
    for (let k = 0; k < base.length; k++) assert.ok(slip[k].pnl < base[k].pnl);
  }
});

test('management variants keep the entry rule: same first entry, exits only change after the partial', () => {
  for (const v of VARIANTS.filter((x) => x.fam !== 'F')) {
    for (const seed of [3, 11]) {
      const f2 = simR('X', prep(seed), cfgOf()), x = simR('X', prep(seed), cfgOf(v.cfg));
      if (!f2.length) continue;
      assert.equal(x[0].open, f2[0].open, v.id);
      if (f2[0].reason === 'Stop') assert.equal(key(x[0]), key(f2[0]), v.id); // pre-target losers are untouched
    }
  }
});

test('second partial and lock stair produce their own exit reasons; re-entries follow a break-even exit', () => {
  const reasons = new Set(), seeds = [3, 5, 7, 11, 13, 17, 19, 23];
  for (const seed of seeds) for (const r of simR('X', prep(seed), cfgOf({ tgt2: { R: 2, bank: 1 / 3, trail: 'sma20' }, lock: [[2, 1]] }))) reasons.add(r.reason.split(',')[0]);
  assert.ok([...reasons].some((x) => x.startsWith('Target')));
  for (const seed of seeds) {
    const rows = simR('X', prep(seed), cfgOf({ reentry: { within: 60 } }));
    rows.forEach((r, k) => { if (r.src === 'RE') { assert.ok(k > 0); assert.match(rows[k - 1].reason, /Breakeven$/); assert.equal(rows[k - 1].src, 'BO'); } });
  }
});

test('gate: rules and verdicts', () => {
  const b = { n: 100, net: 1000, top5: 500, win: 2000, loss: -1000, avgLoss: -10, streak: 8, dd: -200, wr: 70 };
  const sb = { cagr: 20, dd: -25 };
  assert.equal(gate(b, { ...b, net: 1100, top5: 600, win: 2100 }, sb, { cagr: 21, dd: -25.5 }).verdict, 'PASS');
  assert.equal(gate(b, { ...b, net: 1050, win: 2100 }, sb, { cagr: 21, dd: -25 }).verdict, 'PROMISING');
  assert.equal(gate(b, { ...b, streak: 9, net: 2000, top5: 900, win: 3000 }, sb, { cagr: 30, dd: -20 }).verdict, 'FAIL');
  assert.equal(gate(b, b, sb, { cagr: 21, dd: -26.5 }).r5, false);
});

test('finalist pick: best net w/o top 5% among rules 3-6, second from another family, fallback pool', () => {
  const g = (ok) => ({ r3: ok, r4: ok, r5: ok, r6: ok });
  const L = [
    { id: 'A1', fam: 'A', real: { m: { top5: 10 } }, g: g(true) }, { id: 'A2', fam: 'A', real: { m: { top5: 30 } }, g: g(true) },
    { id: 'B1', fam: 'B', real: { m: { top5: 20 } }, g: g(true) }, { id: 'C1', fam: 'C', real: { m: { top5: 99 } }, g: g(false) },
  ];
  assert.deepEqual(pickFinalists(L).picks, ['A2', 'B1']);
  const F = L.map((x) => ({ ...x, g: { ...x.g, r5: false, r3: x.id === 'C1' || x.g.r3, r4: true, r6: true } }));
  const p = pickFinalists(F);
  assert.equal(p.fallback, true); assert.equal(p.picks[0], 'C1');
});
