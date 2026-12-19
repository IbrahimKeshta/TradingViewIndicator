// node --test tools/backtest/r19-entry-points.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { prepBo } from './bo-model.mjs';
import { rng, extendPrep } from './one-validate.mjs';
import { detSeries } from './r4-exit-intel.mjs';
import { runEngine, DEFAULTS, TA } from './ict-engine.mjs';
import { EGX_CFG } from './scan-core.mjs';
import { runAll18 } from './r18-full-capital.mjs';
import { stockState, simAt, a3, quantile, cutsOf, qOf, band, side, pairsOf, FEATS, ZONE_ONLY, shortlist } from './r19-entry-points.mjs';

// ---- random fixture (as r13-r18 tests) ----------------------------------------------------------------------------------------------
function bars(n = 1500, seed = 3, vol = 0.03) {
  const r = rng(seed), out = [];
  let t = Date.UTC(2004, 0, 1) / 1000, c = 10;
  for (let i = 0; i < n; i++) {
    const o = c; c = Math.max(0.5, c * (1 + (i < 300 ? 0.002 * Math.sin(i / 3) : vol * (r() - 0.47))));
    out.push({ time: t, date: new Date(t * 1000).toISOString().slice(0, 10), open: o * (1 + 0.004 * (r() - 0.5)), high: Math.max(o, c) * (1 + 0.01 * r()), low: Math.min(o, c) * (1 - 0.01 * r()), close: c, volume: 1000 * (1 + 3 * r()) });
    t += 86400;
  }
  return out;
}
const IX = { EGX30: bars(1600, 777, 0.01), EGX70: bars(1600, 778, 0.01) };
const SEEDS = [3, 5, 11, 13];
const WS = SEEDS.map((s) => { const b = bars(1500, s), p = extendPrep(prepBo(b)); return { sym: 'S' + s, b, p, d: detSeries(p, []), ict: null, mintick: 0.01, valid: () => true, bars: b }; });

test('relaxRange: default leaves the engine unchanged; relaxRange + minScore 0 opens PB only on S bars', () => {
  for (const w of WS) {
    const a = runEngine(w.b, EGX_CFG(true), { symbol: w.sym, mintick: 0.01 }), b = runEngine(w.b, { ...EGX_CFG(true), relaxRange: false }, { symbol: w.sym, mintick: 0.01 });
    assert.deepEqual(a.trades.map((t) => [t.openIdx, t.closeIdx, t.r]), b.trades.map((t) => [t.openIdx, t.closeIdx, t.r]));
    const ss = stockState(w.b, w.sym, 0.01, null), r = runEngine(w.b, { ...EGX_CFG(true), relaxRange: true, minScore: 0 }, { symbol: w.sym, mintick: 0.01 });
    const pb = r.opens.filter((o) => o.model === 'PB' && o.side === 'long');
    assert.ok(pb.length > 0);
    for (const o of pb) assert.ok(ss.E.touch[o.bar] && ss.E.riskOk[o.bar] && ss.E.trend[o.bar] === 1, `PB open at ${o.bar} not in S`);
    // and today's PB opens are S bars outside a range with score >= 5
    for (const o of a.opens.filter((x) => x.model === 'PB' && x.side === 'long')) assert.ok(ss.E.touch[o.bar] && ss.E.riskOk[o.bar] && ss.E.trend[o.bar] === 1 && !ss.E.inRange[o.bar] && ss.E.score[o.bar] >= 5);
  }
});

test('RSI and MACD are the engine\'s own (Pine ta.rsi / ta.macd)', () => {
  for (const w of WS) {
    const ss = stockState(w.b, w.sym, 0.01, null), C = Float64Array.from(w.b, (x) => x.close);
    assert.deepEqual([...ss.rsi14].map((v) => (Number.isNaN(v) ? 'na' : v)), [...ss.engRsi].map((v) => (Number.isNaN(v) ? 'na' : v)));
    let seen = null;
    runEngine(w.b, { ...EGX_CFG(true), momRsi: false, momStoch: false }, { symbol: w.sym, mintick: 0.01, onBar: (i, s) => { (seen ||= [])[i] = s.csL.momOk ? 1 : 0; } });
    for (let i = 0; i < C.length; i++) assert.equal(ss.macd[i], seen[i], `MACD at ${i}`);
    assert.equal(TA.taRsi(C, 14).length, C.length);
  }
});

test('features are causal: the bar-i features do not change when later bars are removed', () => {
  const w = WS[0], ss = stockState(w.b, w.sym, 0.01, IX);
  for (const i of [400, 700, 1100, 1450]) {
    const ixCut = Object.fromEntries(Object.entries(IX).map(([k, v]) => [k, v.filter((x) => x.date <= w.b[i].date)]));
    const st2 = stockState(w.b.slice(0, i + 1), w.sym, 0.01, ixCut);
    const f1 = ss.F(i), f2 = st2.F(i);
    for (const k of Object.keys(f1)) assert.ok(Object.is(f1[k], f2[k]) || f1[k] === f2[k], `${k} at ${i}: ${f1[k]} vs ${f2[k]}`);
    for (const k of ['touch', 'riskOk', 'trend', 'inRange', 'score']) assert.equal(ss.E[k][i], st2.E[k][i], `${k} at ${i}`);
  }
});

test('simAt reproduces ONE\'s trade (r18 exit, no knob) at every ONE signal bar', () => {
  for (const w of WS) {
    const st = { sym: w.sym, p: w.p, d: w.d, ict: null, mintick: 0.01, valid: () => true, bars: w.b };
    const one = runAll18([st], null);
    assert.ok(one.length > 3);
    for (const r of one) { const x = simAt(st, r.openIdx); assert.ok(x); assert.equal(x.close, r.close); assert.ok(Math.abs(x.pnl - r.pnl) < 1e-12); assert.equal(x.early, r.reason === 'Stop'); }
  }
});

test('A3 rule, verbatim', () => {
  const bd = { net: [-1, 1], early: [-2, 2] }, d = (dNet, dEarly, n = 200) => ({ dNet, dEarly, nT: n, nF: n });
  assert.equal(a3(d(2, -3), d(1, -1), bd).counts, true);
  assert.equal(a3(d(2, -3), d(1, -1), bd).dir, 1);
  assert.equal(a3(d(-2, 3), d(-1, 1), bd).dir, -1);
  assert.equal(a3(d(2, -3), d(-1, -1), bd).r1, false);       // net flips
  assert.equal(a3(d(2, -3), d(1, 1), bd).r1, false);         // early flips
  assert.equal(a3(d(2, -1), d(1, -1), bd).r2, false);        // early inside its band
  assert.equal(a3(d(0.5, -3), d(1, -1), bd).r2, false);      // net inside its band
  assert.equal(a3(d(2, -3, 99), d(1, -1), bd).r3, false);    // a side < 100
  assert.equal(a3(d(0, -3), d(0, -1), bd).r1, false);        // zero has no sign
});

test('quantiles, cuts from trades closed before 2020, quintile index', () => {
  assert.equal(quantile([1, 2, 3, 4, 5], 0.5), 3);
  assert.equal(quantile([1, 2, 3, 4], 0.25), 1.75);
  const items = Array.from({ length: 100 }, (_, k) => ({ f: { x: k }, row: { close: k < 50 ? '2019-06-01' : '2021-01-01' } }));
  const c = cutsOf(items, 'x');
  assert.deepEqual(c.map((v) => +v.toFixed(6)), [9.8, 19.6, 29.4, 39.2]);
  assert.equal(qOf(5, c), 1); assert.equal(qOf(45, c), 5); assert.equal(qOf(NaN, c), null);
});

test('random band: deterministic, coin share = P1 true share; side metrics', () => {
  const r = rng(5), pairs = Array.from({ length: 600 }, (_, k) => ({ val: k % 3 === 0, row: { pnl: 10 * (r() - 0.45), early: r() < 0.4 }, per: k < 400 ? 'P1' : 'P2' }));
  for (const p of pairs) p.row0 = p.row;
  const a = band(pairs, 7), b = band(pairs, 7);
  assert.deepEqual(a, b);
  assert.ok(Math.abs(a.share - 134 / 400) < 1e-12);
  assert.ok(a.net[0] <= a.net[1] && a.early[0] <= a.early[1]);
  const s = side([{ pnl: 5, early: false }, { pnl: 1, early: false }, { pnl: -10, early: true }]);
  assert.equal(s.n, 3); assert.equal(s.mW, 3); assert.equal(s.mL, -10); assert.ok(Math.abs(s.early - 100 / 3) < 1e-9); assert.ok(Math.abs(s.s02 - 100 / 3) < 1e-9);
});

test('catalogue and pairs: P-TREND uses S vs S\', P-CONF uses the confirming-bar trade, D-RvM only disagreements', () => {
  assert.equal(new Set(FEATS.map((f) => f.id)).size, FEATS.length);
  assert.ok(ZONE_ONLY.has('P-CONF') && ZONE_ONLY.has('P-DISP'));
  const row = (d) => ({ pnl: 1, early: false, open: d, close: d });
  const mk = (f, d = '2010-01-01') => ({ f, row: row(d), row0: row(d), rowConf: row('2011-01-01') });
  const S = [mk({ 'P-CONF': true, 'M-RSI14-50': true, 'M-MACD': false }), mk({ 'P-CONF': false, 'M-RSI14-50': true, 'M-MACD': true }), mk({ 'P-CONF': null, 'M-RSI14-50': false, 'M-MACD': true })];
  assert.equal(pairsOf('P-TREND', S, { Sp: [mk({})] }).filter((x) => !x.val).length, 1);
  const pc = pairsOf('P-CONF', S);
  assert.equal(pc.length, 2); assert.equal(pc[0].row.open, '2011-01-01'); assert.equal(pc[0].row0.open, '2010-01-01');
  const dr = pairsOf('D-RvM', S);
  assert.deepEqual(dr.map((x) => x.val), [true, false]);
});

test('A4 shortlist, literal', () => {
  const J = {}; for (const F of FEATS) J[F.id] = { v: { counts: false, dir: 0 }, d1: { dNet: 0 } };
  let A = shortlist(J, { shortlist: [] });
  assert.equal(A.nothing, true); assert.deepEqual(A.vol, []); assert.deepEqual(A.mom, ['RSI only', 'MACD only', 'Stoch only']);
  for (const [id, dn] of [['V-OBV', 1], ['V-CMF', 3], ['V-MFI', 2], ['V-UPV', 0.5], ['PT-MA', -1], ['M-RSI9-45', 1]]) J[id] = { v: { counts: true, dir: Math.sign(dn) }, d1: { dNet: dn } };
  A = shortlist(J, { shortlist: [] });
  assert.deepEqual(A.vol.map((x) => x.id), ['V-CMF', 'V-MFI', 'V-OBV']);
  assert.deepEqual(A.pp.map((x) => [x.id, x.dir]), [['PT-MA', -1]]);
  assert.deepEqual(A.momSettings.map((x) => x.id), ['M-RSI9-45']);
});
