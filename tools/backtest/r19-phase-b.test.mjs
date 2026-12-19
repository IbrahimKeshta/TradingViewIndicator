// node --test tools/backtest/r19-phase-b.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { prepBo } from './bo-model.mjs';
import { rng, extendPrep } from './one-validate.mjs';
import { detSeries } from './r4-exit-intel.mjs';
import { runEngine, TA } from './ict-engine.mjs';
import { EGX_CFG } from './scan-core.mjs';
import { runAll18 } from './r18-full-capital.mjs';
import { VARIANTS, CANDS, CAP, specOf, comboId, neighbours, sigArray, variantSig, baseState, runSig, selectWin19, wfPicks19, gate19, yearT, gateFn } from './r19-phase-b.mjs';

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
const opensOf = (res) => { const l = res.opens.filter((o) => o.side === 'long'); return { PB: new Set(l.filter((o) => o.model === 'PB').map((o) => o.bar)), TR: new Set(l.filter((o) => o.model === 'TR').map((o) => o.bar)) }; };
function world(seed) {
  const b = bars(1500, seed), p = extendPrep(prepBo(b)), ict = opensOf(runEngine(b, EGX_CFG(true), { symbol: 'S' + seed, mintick: 0.01, indexBars: IX }));
  return { sym: 'S' + seed, b, bars: b, p, d: detSeries(p, []), ict, mintick: 0.01, valid: () => true, idxBars: IX };
}
const WS = [3, 5, 11, 13].map(world);
const key = (r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(9)}`;

test('declared variants: 38 concrete, 30 candidates, cap 50; neighbours as declared; combos only of PB families', () => {
  assert.equal(VARIANTS.size, 38); assert.equal(CANDS.length, 30); assert.equal(CAP, 50);
  assert.deepEqual(neighbours('M-RSI14-55'), ['M-RSI9-55', 'M-RSI21-55']);
  assert.deepEqual(neighbours('M-RSI21-50'), ['M-RSI21-45', 'M-RSI21-55']);
  assert.deepEqual(neighbours('M-RSI9-45'), ['M-RSI14-45', 'M-RSI9-50']);
  assert.deepEqual(neighbours('M-MACD8'), []); assert.deepEqual(neighbours('PT-MS4'), ['PT-MS3']); assert.deepEqual(neighbours('U1'), ['U2', 'U3']);
  for (const [id, v] of VARIANTS) for (const nb of v.nb) assert.ok(VARIANTS.has(nb), `${id} neighbour ${nb} declared`);
  const c = comboId(['PT-MS4', 'P-IDX']); assert.equal(c, 'C[P-IDX+PT-MS4]');
  assert.deepEqual(specOf(c).cfg, { requireIndexTrend: true, minScore: 4 });
  assert.throws(() => specOf('C[U1+P-IDX]'));
});

test('new engine flags: defaults (and explicit Pine values, an always-true longGate) leave the opens unchanged', () => {
  for (const w of WS) {
    const a = runEngine(w.b, EGX_CFG(true), { symbol: w.sym, mintick: 0.01, indexBars: IX });
    const b = runEngine(w.b, { ...EGX_CFG(true), momRsiLen: 14, momRsiThr: 50, momNeedAll: false }, { symbol: w.sym, mintick: 0.01, indexBars: IX, longGate: () => true });
    assert.deepEqual(a.opens.map((o) => [o.model, o.bar]), b.opens.map((o) => [o.model, o.bar]));
    const z = runEngine(w.b, EGX_CFG(true), { symbol: w.sym, mintick: 0.01, indexBars: IX, longGate: () => false });
    assert.equal(z.opens.filter((o) => o.side === 'long').length, 0, 'a false gate blocks every long PB and TR open');
  }
});

test('momentum flags: RSI+MACD both required opens PB only where RSI(14) > 50 and MACD > signal; RSI threshold moves the member', () => {
  for (const w of WS) {
    const C = Float64Array.from(w.b, (x) => x.close), rsi = TA.taRsi(C, 14), ef = TA.taEma(C, 12), es = TA.taEma(C, 26), line = Float64Array.from(ef, (v, i) => v - es[i]), sig = TA.taEma(line, 9);
    const res = runEngine(w.b, { ...EGX_CFG(true), momStoch: false, momNeedAll: true, minScore: 7 }, { symbol: w.sym, mintick: 0.01, indexBars: IX });
    for (const o of res.opens.filter((x) => x.model === 'PB' && x.side === 'long')) assert.ok(rsi[o.bar] > 50 && line[o.bar] > sig[o.bar]);
    const r9 = TA.taRsi(C, 9), only = runEngine(w.b, { ...EGX_CFG(true), momMacd: false, momStoch: false, momRsiLen: 9, momRsiThr: 55, minScore: 7 }, { symbol: w.sym, mintick: 0.01, indexBars: IX });
    for (const o of only.opens.filter((x) => x.model === 'PB' && x.side === 'long')) assert.ok(r9[o.bar] > 55);
  }
});

test('harness: base signal array = ONE (signalAt on the engine opens) and runSig at base = runAll18 trade for trade', () => {
  for (const w of WS) { const s = variantSig(w, 'ONE', 0.199), ref = sigArray(w.p, w.ict); assert.deepEqual(s, ref); }
  const a = runAll18(WS, null), b = runSig(WS, WS.map((w) => variantSig(w, 'ONE', 0.199)));
  assert.deepEqual(a.map(key), b.map(key));
});

test('filters: X-IDX-BO never opens BO when the index is Down / na; PB variants keep BO and TR; U4 gate = idx or CMF', () => {
  for (const w of WS) {
    const B = baseState(w), base = variantSig(w, 'ONE', 0.199), xb = variantSig(w, 'X-IDX-BO', 0.199), pi = variantSig(w, 'P-IDX', 0.199);
    for (let i = 0; i < base.length; i++) {
      if (xb[i] === 'BO') assert.ok(B.idx[i] !== -1 && B.idx[i] !== 2);
      if (base[i] === 'BO') assert.equal(pi[i], 'BO');
      if (base[i] === 'TR' && pi[i] !== 'PB') assert.equal(pi[i], 'TR');
    }
    const g = gateFn('U4', B, 0.199), h = gateFn('U5', B, 0.199);
    for (let i = 0; i < base.length; i += 7) { const io = B.idx[i] !== 2 && B.idx[i] !== -1, co = B.cmf[i] > 0.199; assert.equal(g(i), io || co); assert.equal(h(i), io && co); }
    const u4 = variantSig(w, 'U4', 0.199); for (let i = 0; i < u4.length; i++) if (u4[i]) assert.ok(g(i), 'U4 signal only where the gate holds');
  }
});

const toy = (pnls, y0 = 2002) => pnls.map((pnl, k) => ({ pnl, sym: 'A' + (k % 5), open: `${y0 + (k % 6)}-0${1 + (k % 9)}-01`, close: `${y0 + (k % 6)}-0${1 + (k % 9)}-15`, t: k }));
test('selection: WR / net/t / loss/t / mW / STK / neighbours; highest net/t picked; none -> ONE; 2008 forced (asserted)', () => {
  const one = toy([5, -5, 5, -5, 5, 5, -5, 5, -5, 5]);
  const good = toy([6, -4, 6, -4, 6, 6, -4, 6, -4, 6]), better = toy([7, -4, 7, -4, 7, 7, -4, 7, -4, 7]), badLoss = toy([9, -9, 9, -9, 9, 9, -9, 9, -9, 9]);
  const rows = { ONE: one, 'P-RNG': good, 'P-CONF': better, 'P-HTF': badLoss, 'M-RSI14-55': better, 'M-RSI9-55': one, 'M-RSI21-55': better };
  const W = selectWin19((id) => rows[id], { slots: ['P-RNG', 'P-CONF', 'P-HTF', 'M-RSI14-55'] });
  assert.equal(W.pick, 'P-CONF');
  assert.ok(W.scores.find((s) => s.id === 'P-HTF').why.includes('lossPT'));
  assert.ok(W.scores.find((s) => s.id === 'M-RSI14-55').why.includes('nb'), 'neighbour M-RSI9-55 = ONE does not beat ONE');
  const N = selectWin19((id) => (id === 'ONE' ? one : badLoss), { slots: ['P-HTF'] }); assert.equal(N.pick, 'ONE'); assert.ok(N.fallback);
  const F = wfPicks19((id) => (rows[id] ?? one), [2008, 2009], ['P-CONF']);
  assert.equal(F.picks[0].pick, 'ONE'); assert.ok(F.picks[0].forced); assert.equal(F.picks[0].wouldPick, 'P-CONF');
});

test('gate: PASS / PROMISING / FAIL logic and the yearly paired t', () => {
  const b = { cagr: 10, netPT: 5, loss: -100, lossPT: -2, dd: -30, wr: 60, stk: 15, mW: 11, preWR: 55, preLossPT: -2.5, postWR: 65, postLossPT: -1.5 };
  const v = { ...b, cagr: 11, netPT: 5.5, loss: -90, lossPT: -1.8, dd: -29, wr: 61, stk: 14, mW: 11, preWR: 56, preLossPT: -2.4, postWR: 66, postLossPT: -1.4 };
  assert.equal(gate19(b, v, { beat: 19 }, 3.5).verdict, 'PASS');
  assert.equal(gate19(b, v, { beat: 17 }, 2.6).verdict, 'PROMISING');
  assert.equal(gate19(b, { ...v, wr: 59 }, { beat: 19 }, 3.5).verdict, 'FAIL');
  assert.equal(gate19(b, { ...v, cagr: 9 }, { beat: 19 }, 3.5).verdict, 'FAIL', 'CAGR 10% below ONE is outside the 5% margin');
  const rec = [], one = [];
  for (let Y = 2008; Y <= 2026; Y++) for (let k = 0; k < 4; k++) { const r = { sym: 'A', open: `${Y}-03-0${k + 1}`, pnl: k % 2 ? -5 : 6 }; one.push(r); rec.push({ ...r, pnl: r.pnl + 1 + 0.1 * (Y % 3) }); }
  const t = yearT(rec, one); assert.equal(t.n, 19); assert.ok(t.mean > 1 && t.t > 10);
});
