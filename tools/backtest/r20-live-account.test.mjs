// node --test tools/backtest/r20-live-account.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { prepBo } from './bo-model.mjs';
import { rng, extendPrep } from './one-validate.mjs';
import { detSeries } from './r4-exit-intel.mjs';
import { runEngine } from './ict-engine.mjs';
import { EGX_CFG } from './scan-core.mjs';
import { sigArray, runSig } from './r19-phase-b.mjs';
import { indicatorTrades, researchRows, buildWorld, simAccount, runStats, curveStats, OFF, LIVE } from './r20-live-account.mjs';

// ---- hand-made worlds --------------------------------------------------------------------------------------------------------------
// rows: n bars of [o, h, l, c, v]; default flat 100, volume 1e6. sma20: bars where the close is below SMA20 (trail flag)
function stock(sym, n, patch = {}, sma20 = []) {
  const bars = [];
  for (let k = 0; k < n; k++) {
    const [o, h, l, c, v] = patch[k] || [100, 100, 100, 100, 1e6];
    bars.push({ date: new Date(Date.UTC(2010, 0, 3 + k)).toISOString().slice(0, 10), open: o, high: h, low: l, close: c, volume: v });
  }
  const f = (key) => Float64Array.from(bars, (b) => b[key]);
  const s20 = new Uint8Array(n); for (const k of sma20) s20[k] = 1;
  return { sym, bars, p: { O: f('open'), H: f('high'), L: f('low'), C: f('close') }, d: { st: { sma20: s20 } }, mintick: 0.01, liq: false, jumps: [] };
}
const trade = (st, i, a = 2, x = {}) => ({ i, src: 'BO', ef: st.p.O[i + 1], a, closeIdx: 1e9, pnl: 0, open: st.bars[i].date, close: null, liquid: true, jump: false, adv: 1e12, ...x });
const run = (stocks, trades, cfg = {}, opt = {}) => simAccount(buildWorld(stocks, { M: trades }), 'M', { costs: false, ...cfg }, { from: '2000-01-01', ...opt });
const dOf = (st, k) => st.bars[k].date;

test('next-open exit: a stop trigger at the close sells at the next open (Mode OPEN); research order sells at the trigger close', () => {
  const A = stock('AAA', 20, { 8: [100, 100, 93, 93, 1e6], 9: [95, 95, 95, 95, 1e6] });
  const r = run([A], [[trade(A, 5)]]);
  assert.equal(r.trades.length, 1);
  const t = r.trades[0];
  assert.equal(t.entry, dOf(A, 6)); assert.equal(t.exit, dOf(A, 9)); assert.equal(t.reason, 'Stop');
  assert.ok(Math.abs(t.pnl - -5) < 1e-9, 'sold at O[9] = 95: ' + t.pnl);
  const r0 = run([A], [[trade(A, 5)]], { timing: false });
  assert.equal(r0.trades[0].exit, dOf(A, 8)); assert.ok(Math.abs(r0.trades[0].pnl - -7) < 1e-9);
});

test('target limit: filled at the target when the high clears it, at the open when the open gaps above it', () => {
  const tail = { 9: [105, 105, 105, 105, 1e6], 10: [105, 105, 105, 105, 1e6], 11: [105, 105, 105, 105, 1e6], 12: [105, 105, 105, 105, 1e6], 13: [105, 105, 105, 105, 1e6], 14: [105, 105, 105, 105, 1e6] };
  const G = stock('GAP', 20, { 8: [110, 111, 109, 110, 1e6], ...tail }, [12]);
  const N = stock('NRM', 20, { 8: [101, 107, 100, 105, 1e6], ...tail }, [12]);
  const g = run([G], [[trade(G, 5)]]).trades[0], nr = run([N], [[trade(N, 5)]]).trades[0];
  // 1,250 shares (125,000 / 100); tranche round(1250 / 3) = 417; rest 833 sold at O[13] = 105 after the SMA20 trigger at bar 12
  assert.equal(g.reason, 'Target, then Trail'); assert.equal(g.exit, dOf(G, 13));
  assert.ok(Math.abs(g.proceeds - (417 * 110 + 833 * 105)) < 1e-6, 'gap: third at the open 110 ' + g.proceeds);
  assert.ok(Math.abs(nr.proceeds - (417 * 106 + 833 * 105)) < 1e-6, 'normal: third at the target 106 ' + nr.proceeds);
});

test('locked days: no sale on a locked-down day (carried to the next open); no buy on a locked-up open (carried)', () => {
  const A = stock('LCK', 20, { 8: [100, 100, 93, 93, 1e6], 9: [84, 84, 84, 84, 1e6], 10: [85, 85, 85, 85, 1e6] });
  const t = run([A], [[trade(A, 5)]]).trades[0];
  assert.equal(t.exit, dOf(A, 10)); assert.ok(Math.abs(t.pnl - -15) < 1e-9);
  const off = run([A], [[trade(A, 5)]], { locked: false }).trades[0];
  assert.equal(off.exit, dOf(A, 9)); assert.ok(Math.abs(off.pnl - -16) < 1e-9);
  const U = stock('LUP', 20, { 6: [110, 110, 110, 110, 1e6], 7: [110, 112, 109, 111, 1e6] });
  const r = run([U], [[trade(U, 5)]]);
  assert.equal(r.carriedEntries, 1); assert.equal((r.trades[0] || r.openAtEnd[0]).entry, dOf(U, 7));
});

test('T+2: sale proceeds are usable two trading days after the sale', () => {
  const A = stock('AAA', 20, { 8: [100, 100, 93, 93, 1e6], 9: [95, 95, 95, 95, 1e6] }), B = stock('BBB', 20);
  const sig9 = [[trade(A, 5)], [trade(B, 9)]], sig11 = [[trade(A, 5)], [trade(B, 11)]];
  const r = run([A, B], sig9, {}, { maxPos: 1 });
  assert.equal(r.miss.cash, 1, 'signal at the sale day close: cash not settled');
  assert.equal(run([A, B], sig9, { t2: false }, { maxPos: 1 }).miss.cash, 0);
  const r11 = run([A, B], sig11, {}, { maxPos: 1 });
  assert.equal(r11.miss.cash, 0); assert.equal(r11.trades.length + r11.openAtEnd.length, 2);
  // equity is continuous across the settlement (unsettled cash counted)
  assert.ok(Math.abs(r.eq[9] - (1e6 - 1e6 * 0.05)) < 1, 'equity after the sale = 950,000: ' + r.eq[9]);
});

test('liquidity: entry capped at 5% of the 20-bar traded value (partial fill); exit capped at 10% of the day value, rest carried', () => {
  const A = stock('ADV', 20, { 8: [100, 100, 93, 93, 1e6], 9: [95, 95, 95, 95, 1000], 10: [96, 96, 96, 96, 1e6] });
  const r = run([A], [[trade(A, 5, 2, { adv: 400000 })]]);
  assert.equal(r.partial.liq, 1);
  const t = r.trades[0];
  assert.ok(Math.abs(t.buy - 20000) < 1e-6, '200 shares x 100: ' + t.buy);
  // bar 9 value 95,000 -> 10% = 9,500 EGP = 100 shares at 95; the other 100 at O[10] = 96
  assert.equal(t.exit, dOf(A, 10)); assert.ok(Math.abs(t.proceeds - (100 * 95 + 100 * 96)) < 1e-6);
  assert.ok(r.carriedExits >= 1);
  assert.equal(run([A], [[trade(A, 5, 2, { adv: 100000 })]]).miss.liquidity, 1, 'allowed size below 10,000 EGP: skipped');
});

test('Mode CLOSE: entry at the signal close up to 2% of that day\'s value, the rest at the next open; exit at the trigger close', () => {
  const A = stock('CLS', 20, { 5: [100, 100, 100, 100, 50000], 6: [102, 102, 102, 102, 1e6], 8: [100, 100, 93, 93, 1e6] });
  const r = run([A], [[trade(A, 5)]], { mode: 'CLOSE' }), t = r.trades[0];
  assert.equal(t.entry, dOf(A, 5)); assert.equal(t.exit, dOf(A, 8));
  // 2% of 100 x 50,000 = 100,000 EGP -> 1,000 shares at 100; remaining 25,000 EGP -> 245 shares at 102
  assert.ok(Math.abs(t.buy - (1000 * 100 + 245 * 102)) < 1e-6, 'buy ' + t.buy);
  assert.ok(Math.abs(t.proceeds - 1245 * 93) < 1e-6, 'sold at C[8] = 93: ' + t.proceeds);
  assert.equal(r.close2.cutEntry, 1); assert.equal(r.close2.topups, 1); assert.equal(r.close2.cutExit, 0);
  // exit capped by 2% of the day value: the rest goes to the next open
  const B = stock('CL2', 20, { 8: [100, 100, 93, 93, 10000], 9: [95, 95, 95, 95, 1e6] });
  const rb = run([B], [[trade(B, 4)]], { mode: 'CLOSE' }), tb = rb.trades[0];
  // entry at C[4] = 100, 1,250 shares; exit cap 2% x 93 x 10,000 = 18,600 EGP = 200 shares at 93, 1,050 at O[9] = 95
  assert.equal(rb.close2.cutExit, 1); assert.equal(tb.exit, dOf(B, 9)); assert.ok(Math.abs(tb.proceeds - (200 * 93 + 1050 * 95)) < 1e-6, 'proceeds ' + tb.proceeds);
  // a locked signal day gets no close fill: the whole order goes to the next open
  const C = stock('CL3', 20, { 4: [100, 100, 100, 100, 1e6], 5: [110, 110, 110, 110, 1e6], 6: [111, 112, 110, 111, 1e6] });
  const rc = run([C], [[trade(C, 5)]], { mode: 'CLOSE' });
  assert.equal(rc.close2.lockedEntry, 1); assert.equal((rc.trades[0] || rc.openAtEnd[0]).entry, dOf(C, 6));
});

test('curve stats: CAGR, drawdown with dates, under water, month and year returns', () => {
  const dates = ['2010-01-01', '2010-06-30', '2010-12-31', '2011-06-30', '2011-12-31'], eq = Float64Array.from([1e6, 1.2e6, 0.9e6, 1.3e6, 1.21e6]);
  const c = curveStats(dates, eq, 1e6);
  assert.ok(Math.abs(c.dd - -25) < 1e-9); assert.equal(c.ddPeak, '2010-06-30'); assert.equal(c.ddTrough, '2010-12-31');
  assert.ok(Math.abs(c.years['2010'] - -10) < 1e-9); assert.ok(Math.abs(c.years['2011'] - (1.21 / 0.9 - 1) * 100) < 1e-9);
  assert.equal(c.uwFrom, '2010-06-30'); assert.equal(c.uwTo, '2011-06-30');
});

// ---- parity on engine worlds (as the r19 tests) -------------------------------------------------------------------------------------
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
  return { sym: 'S' + seed, b, bars: b, p, d: detSeries(p, []), ict, mintick: 0.01, valid: () => true, idxBars: IX, liq: false, jumps: [] };
}
test('parity: every mechanic off and unlimited slots = the research rows trade for trade (0 differ)', () => {
  const WS = [3, 5, 11, 13].map(world), sigs = WS.map((w) => sigArray(w.p, w.ict));
  const res = runSig(WS, sigs), key = (r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(9)}`;
  const trades = WS.map((w, k) => indicatorTrades(w, sigs[k])), ind = WS.flatMap((w, k) => researchRows(w, trades[k]));
  assert.ok(res.length > 20, 'enough trades: ' + res.length);
  assert.deepEqual(ind.map(key).sort(), res.map(key).sort());
  const acc = simAccount(buildWorld(WS, { ONE: trades }), 'ONE', OFF, { from: '1900-01-01' }).trades.map((t) => ({ sym: t.sym, open: t.sig, close: t.exit, pnl: t.pnlRes }));
  assert.deepEqual(acc.map(key).sort(), res.map(key).sort());
  // the LIVE account on the same world runs, keeps cash >= 0 at the end and never holds more than 8 positions after a fill
  const W = buildWorld(WS, { ONE: trades });
  for (const mode of ['OPEN', 'CLOSE']) { const r = simAccount(W, 'ONE', { ...LIVE, mode }, { from: '2005-01-01' }), s = runStats(r); assert.ok(s.end > 0 && s.maxPos <= 8 + 1, mode + ' ' + JSON.stringify({ end: s.end, maxPos: s.maxPos })); }
});
