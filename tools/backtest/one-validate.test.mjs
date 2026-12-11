// node --test tools/backtest/one-validate.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { runBo, prepBo, ONE_CFG } from './bo-model.mjs';
import { DEFAULT, AXES, grid, neighbours, parseParams, paramKey, selectParams, simOne, extendPrep, dropTopWinners, streakDd, met, FILLS, slipFor, rng } from './one-validate.mjs';

// 300 quiet bars around 10, then a random walk with drift (enough breakouts, targets and stops for a parity check)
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

test('grid has 81 combinations and contains the default', () => {
  const g = grid();
  assert.equal(g.length, 81);
  assert.equal(new Set(g.map(paramKey)).size, 81);
  assert.ok(g.some((p) => paramKey(p) === '3/3/20/120'));
});

test('the default has 8 one-step neighbours, each one parameter off by one grid step', () => {
  const nb = neighbours();
  assert.equal(nb.length, 8);
  for (const p of nb) {
    const diff = Object.keys(DEFAULT).filter((k) => p[k] !== DEFAULT[k]);
    assert.equal(diff.length, 1);
    const k = diff[0], a = AXES[k];
    assert.equal(Math.abs(a.indexOf(p[k]) - a.indexOf(DEFAULT[k])), 1);
  }
  // an edge default has fewer neighbours
  assert.equal(neighbours({ tAtr: 2, sAtr: 2.5, sma: 15, look: 90 }).length, 4);
});

test('parseParams: positional, JSON override, default and errors', () => {
  assert.deepEqual(parseParams('2,3.5,30,90'), { tAtr: 2, sAtr: 3.5, sma: 30, look: 90 });
  assert.deepEqual(parseParams('{"tAtr":4}'), { ...DEFAULT, tAtr: 4 });
  assert.deepEqual(parseParams(undefined), { ...DEFAULT });
  assert.deepEqual(parseParams(true), { ...DEFAULT });
  assert.throws(() => parseParams('3,3,20'));
  assert.throws(() => parseParams('{"sma":0}'));
});

test('selectParams: highest PF among WR >= 60 and n >= 100, else the default', () => {
  const c = (k, n, wr, pf) => ({ params: parseParams(k), m: { n, wr, pf } });
  const cands = [c('2,3,20,120', 500, 70, 2.1), c('4,3,20,120', 500, 55, 3.5), c('3,3,30,90', 90, 80, 5), c('2,3.5,30,90', 400, 61, 2.6)];
  assert.deepEqual(selectParams(cands), { params: parseParams('2,3.5,30,90'), fallback: false });
  assert.deepEqual(selectParams([c('4,3,20,120', 500, 55, 3.5)]), { params: { ...DEFAULT }, fallback: true });
  // tie on PF: higher WR wins
  assert.equal(paramKey(selectParams([c('2,3,20,120', 200, 62, 2), c('2,3,30,120', 200, 66, 2)]).params), '2/3/30/120');
});

test('simOne with the default parameters returns exactly runBo(ONE_CFG) (BO only, no ICT sets)', () => {
  for (const seed of [3, 5, 11]) {
    const b = bars(1500, seed), p = extendPrep(prepBo(b));
    const ref = runBo('AAA', b, { ...ONE_CFG, mode: 'BO|PB|TR' }, { ictOpens: { PB: new Set(), TR: new Set() }, prep: p });
    const mine = simOne('AAA', p, { PB: new Set(), TR: new Set() }, DEFAULT).rows;
    assert.ok(ref.length > 3, 'fixture must trade');
    assert.deepEqual(mine.map((r) => [r.open, r.close, r.pnl, r.reason]), ref.map((r) => [r.open, r.close, r.pnl, r.reason]));
  }
});

test('simOne parameters reach the simulation: other grid values change the trades', () => {
  const b = bars(1500, 5), p = extendPrep(prepBo(b));
  const base = JSON.stringify(simOne('AAA', p, null, DEFAULT).rows.map((r) => [r.open, r.close, r.pnl]));
  for (const nb of neighbours()) assert.notEqual(JSON.stringify(simOne('AAA', p, null, nb).rows.map((r) => [r.open, r.close, r.pnl])), base, paramKey(nb));
  // the stop distance follows sAtr
  const r = simOne('AAA', p, null, { ...DEFAULT, sAtr: 2.5 }).rows[0];
  assert.ok(Math.abs(r.stopPct - 100 * 2.5 * p.atr[r.openIdx] / p.C[r.openIdx]) < 1e-9);
});

test('fill options: slippage lowers every result, next-open enters at the next open', () => {
  const b = bars(1500, 3), p = extendPrep(prepBo(b));
  const a = simOne('ZZZZ', p, null, DEFAULT).rows, s = simOne('ZZZZ', p, null, DEFAULT, FILLS.slip).rows;
  assert.equal(slipFor('COMI'), 0.1); assert.equal(slipFor('ZZZZ'), 0.2);
  assert.equal(a.length, s.length);
  for (let k = 0; k < a.length; k++) assert.ok(s[k].pnl < a[k].pnl);
  const nx = simOne('ZZZZ', p, null, DEFAULT, FILLS.nextOpen).rows;
  assert.ok(nx.length > 0);
  const t = nx[0], e = p.O[t.openIdx + 1];
  assert.ok(Math.abs(t.stopPct - 100 * 3 * p.atr[t.openIdx] / e) < 1e-9);
});

test('random entries are reproducible per seed and respect one position at a time', () => {
  const b = bars(1500, 7), p = extendPrep(prepBo(b));
  const run = (seed) => simOne('AAA', p, null, DEFAULT, { mode: 'random', q: 0.05, rand: rng(seed) }).rows;
  assert.deepEqual(run(1), run(1));
  assert.notDeepEqual(run(1).map((r) => r.open), run(2).map((r) => r.open));
  const r = run(1);
  for (let k = 1; k < r.length; k++) assert.ok(r[k].openIdx > r[k - 1].closeIdx);
});

test('metrics helpers: streak, drawdown, top-5% removal', () => {
  assert.deepEqual(streakDd([1, -1, -2, -3, 5, -1]), { streak: 3, dd: -6 });
  const rows = Array.from({ length: 40 }, (_, k) => ({ sym: 'A', t: k, pnl: k < 20 ? k + 1 : -1, R: 0 }));
  const kept = dropTopWinners(rows);
  assert.equal(rows.length - kept.length, 1); // ceil(5% of 20 winners)
  assert.ok(!kept.some((r) => r.pnl === 20));
  const m = met(rows);
  assert.equal(m.n, 40); assert.equal(m.wins, 20); assert.equal(m.wr, 50);
});
