// node --test tools/backtest/r5-hybrid.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { prepBo } from './bo-model.mjs';
import { rng, simOne, extendPrep, DEFAULT } from './one-validate.mjs';
import { detSeries, simX } from './r4-exit-intel.mjs';
import { simH, ONE_H, structDist, pivotSeries, marketStates, buildIndex, gate, combine, variantsHF, variantS, bestH, pickFinalists, CAP, FINALISTS } from './r5-hybrid.mjs';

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
const dets = (p, seed) => {
  const d = detSeries(p, []), r = rng(seed + 100), n = p.C.length;
  d.st.ma = Uint8Array.from({ length: n }, () => (r() < 0.05 ? 1 : 0)); d.st.mb = Uint8Array.from({ length: n }, () => (r() < 0.03 ? 1 : 0));
  return d;
};
const FILL = [{}, { nextOpen: true, slip: true, tgtBuf: true }];

test('simH with the ONE config reproduces one-validate simOne trade for trade (base and real fills)', () => {
  let total = 0;
  for (const seed of [3, 5, 11, 13]) for (const opt of FILL) {
    const p = prep(seed), d = dets(p, seed), piv = pivotSeries(p.L);
    const a = simH('X', p, null, d, piv, ONE_H, opt).map(key), b = simOne('X', p, null, DEFAULT, opt).rows.map(key);
    assert.deepEqual(a, b); total += a.length;
  }
  assert.ok(total > 10, `too few trades in the fixture (${total})`);
});

test('single-detector H1 equals round-4 simX (1/3 at +3 ATR, same runner, cap 120 / none, lock)', () => {
  for (const seed of [3, 11]) for (const opt of FILL) for (const k of ['low20', 'swing', 'ma']) for (const cap of [120, null]) for (const lock of [false, true]) {
    const p = prep(seed), d = dets(p, seed), piv = pivotSeries(p.L);
    const a = simH('X', p, null, d, piv, { partial: 'p3', mid: null, runner: [k], lock, cap, stop: 'atr' }, opt).map(key);
    const b = simX('X', p, null, d, { partial: 'p3', runner: [k], lock, cap }, opt).map(key);
    assert.deepEqual(a, b, `${k} ${cap} ${lock}`);
    const a0 = simH('X', p, null, d, piv, { partial: 'none', mid: null, runner: [k], lock, cap, stop: 'atr' }, opt).map(key);
    const b0 = simX('X', p, null, d, { partial: 'none', runner: [k], lock, cap }, opt).map(key);
    assert.deepEqual(a0, b0, `none ${k} ${cap} ${lock}`);
  }
});

test('H2 with an SMA20 runner equals ONE without a cap (the two 1/3 legs exit together)', () => {
  for (const seed of [3, 5]) {
    const p = prep(seed), d = dets(p, seed), piv = pivotSeries(p.L);
    const a = simH('X', p, null, d, piv, { ...ONE_H, mid: 'sma20', cap: null }, {}), b = simH('X', p, null, d, piv, { ...ONE_H, cap: null }, {});
    assert.deepEqual(a.map((r) => `${r.open}|${r.close}|${r.pnl.toFixed(9)}`), b.map((r) => `${r.open}|${r.close}|${r.pnl.toFixed(9)}`));
  }
});

test('structural stop: swing low − 0.25 ATR clipped to [1.5, 3] ATR; no pivot = 3 ATR; pivot usable 3 bars later', () => {
  assert.equal(structDist(100, 2, NaN), 6);
  assert.equal(structDist(100, 2, 97), 3.5);          // 100 − (97 − 0.5)
  assert.equal(structDist(100, 2, 99.5), 3);          // 1.0 → clipped up to 1.5 ATR = 3
  assert.equal(structDist(100, 2, 90), 6);            // 10.5 → clipped down to 3 ATR
  const L = [10, 9, 8, 5, 8, 9, 10, 11, 12];
  const pv = pivotSeries(L);
  assert.ok(Number.isNaN(pv[5])); assert.equal(pv[6], 5);
  const p = prep(7), d = detSeries(p, []), piv = pivotSeries(p.L);
  for (let i = 0; i < p.C.length; i++) assert.equal(d.st.swing[i], Number.isFinite(piv[i]) && p.C[i] < piv[i] ? 1 : 0);
  const rows = simH('X', p, null, dets(p, 7), piv, { ...ONE_H, stop: 'struct' }, {});
  for (const r of rows) { const a = p.atr[r.openIdx], e = p.C[r.openIdx]; assert.ok(r.stopPct >= 100 * 1.5 * a / e - 1e-9 && r.stopPct <= 100 * 3 * a / e + 1e-9); }
});

test('market states read the latest index / breadth date on or before the bar (no look-ahead)', () => {
  const IX = buildIndex(Array.from({ length: 60 }, (_, k) => ({ date: new Date(Date.UTC(2020, 0, 1 + k)).toISOString().slice(0, 10), close: k < 55 ? 100 + k : 50 })));
  const BR = { dates: ['2020-02-20', '2020-02-25'], b50: Float64Array.from([40, 30]) };
  const B = [{ date: '2020-02-19' }, { date: '2020-02-24' }, { date: '2020-02-25' }, { date: '2020-02-26' }, { date: '2020-03-05' }];
  const { ma, mb } = marketStates(B, { IX, BR });
  assert.deepEqual([...mb], [0, 0, 1, 1, 1]);
  // index: SMA50 defined from day 50 (2020-02-19); closes rise to day 55 then drop to 50 from 2020-02-25
  assert.deepEqual([...ma], [0, 0, 1, 1, 1]);
});

test('variant list, cap, gate verdicts and finalist rule', () => {
  const v = variantsHF();
  assert.equal(v.filter((x) => x.fam === 'H1').length, 10); assert.equal(v.filter((x) => x.fam === 'H2').length, 5); assert.equal(v.filter((x) => x.fam === 'F').length, 8);
  assert.ok(v.length + 2 <= CAP);
  assert.ok(v.filter((x) => x.fam === 'F').every((x) => x.cfg.partial === 'none' && x.cfg.cap === null && x.cfg.runner.length === 2));
  const b = { medWin: 5, medLoss: -6, payoff: 1.2, top5: 50, loss: -100, avgLoss: -5, streak: 10, dd: -50, wr: 62, n: 100, sim: { cagr: 10, dd: -20 } };
  const good = { ...b, medWin: 7, medLoss: -6, payoff: 1.5, top5: 60, loss: -90, avgLoss: -4.5, streak: 10, dd: -40, wr: 59.5, n: 90, sim: { cagr: 12, dd: -21 } };
  assert.equal(gate(b, good).verdict, 'PASS');
  assert.equal(gate(b, { ...good, top5: 40 }).verdict, 'PROMISING');
  assert.equal(gate(b, { ...good, sim: { cagr: 9, dd: -20 } }).verdict, 'PROMISING');
  assert.equal(gate(b, { ...good, top5: 40, sim: { cagr: 9, dd: -20 } }).verdict, 'FAIL');
  assert.equal(gate(b, { ...good, wr: 58.9 }).verdict, 'FAIL');
  assert.equal(gate(b, { ...good, streak: 11 }).verdict, 'FAIL');
  assert.equal(gate(b, { ...good, medWin: 5.9 }).verdict, 'FAIL');
  assert.equal(combine(['PASS', 'PROMISING']), 'PROMISING'); assert.equal(combine(['PASS', 'FAIL']), 'FAIL'); assert.equal(combine(['PASS', 'PASS']), 'PASS');
  const log = [
    { id: 'H1-01', fam: 'H1', real: { sim: { cagr: 5 } }, g: { verdict: 'FAIL', met: 5 } },
    { id: 'H1-02', fam: 'H1', real: { sim: { cagr: 9 } }, g: { verdict: 'FAIL', met: 4 } },
    { id: 'H2-01', fam: 'H2', real: { sim: { cagr: 3 } }, g: { verdict: 'FAIL', met: 5 } },
    { id: 'F-01', fam: 'F', real: { sim: { cagr: 30 } }, g: { verdict: 'PROMISING', met: 6 } },
  ];
  assert.equal(bestH(log).id, 'H1-01');
  assert.deepEqual(variantS(bestH(log)).map((x) => x.cfg.stop), ['struct', 'struct']);
  assert.deepEqual(pickFinalists(log), { picks: ['F-01'], label: 'PROMISING' });
  assert.deepEqual(pickFinalists(log.map((x) => ({ ...x, g: { ...x.g, verdict: 'FAIL' } }))), { picks: [], label: 'none' });
  assert.equal(typeof FINALISTS, 'object');
});
