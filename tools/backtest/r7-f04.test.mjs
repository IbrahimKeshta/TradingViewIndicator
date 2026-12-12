// node --test tools/backtest/r7-f04.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { prepBo } from './bo-model.mjs';
import { rng, extendPrep } from './one-validate.mjs';
import { detSeries } from './r4-exit-intel.mjs';
import { simR6, F04_M, FILLS6, YEARS } from './r6-f04.mjs';
import { DEF, FAMS, FIXED, SLOTS, CSLOTS, CAP, NEIGH, knobs, comboId, simR7, runBook, candidates, crossUp, selectYear7, robustness, walkForward,
  equalCount, randomBars, gate7, BYID } from './r7-f04.mjs';

// ---- random fixture (as r6-f04.test.mjs), market states consistent with the breadth series --------------------------------------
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
const key = (r) => `${r.open}|${r.close}|${r.pnl.toFixed(9)}`;
function world(seed) {
  const p = prep(seed), n = p.C.length, d = detSeries(p, []), r = rng(seed + 100), r2 = rng(seed + 7);
  const tr = { up: Uint8Array.from({ length: n }, () => (r2() < 0.6 ? 1 : 0)), br: Float64Array.from({ length: n }, () => (r2() < 0.05 ? NaN : 100 * r2())) };
  d.st.choch = Uint8Array.from({ length: n }, () => (r() < 0.04 ? 1 : 0));
  d.st.mb = Uint8Array.from(tr.br, (b) => (Number.isFinite(b) && b < 35 ? 1 : 0));
  d.st.ma = Uint8Array.from({ length: n }, () => (r() < 0.3 ? 1 : 0));
  return { p, d, tr };
}
const SEEDS = [3, 5, 11, 13];

test('parity: every knob at default equals round-6 simR6(F-04L, r6 fills) trade for trade', () => {
  let total = 0;
  for (const seed of SEEDS) {
    const { p, d, tr } = world(seed);
    const a = simR7('X', p, null, d, tr, DEF).map(key), b = simR6('X', p, null, d, tr, F04_M, FILLS6.r6).map(key);
    assert.deepEqual(a, b, String(seed)); total += a.length;
  }
  assert.ok(total > 10, String(total));
});

test('variant log: 25 fixed + 11 C slots = 36 within the cap of 40; knobs merge without conflict', () => {
  assert.equal(FIXED.length, 25); assert.equal(CSLOTS.length, 11); assert.equal(SLOTS.length, 36); assert.ok(SLOTS.length <= CAP);
  assert.deepEqual(Object.fromEntries(Object.entries(FAMS).map(([k, v]) => [k, v.length])), { P: 8, G: 4, K: 6, S: 3, B: 4 });
  const k = knobs(comboId(['B03', 'P02', 'K01']));
  assert.equal(k.stop, 3.5); assert.equal(k.prot.lvl, 2); assert.equal(k.cb.n, 4); assert.equal(k.arm, 3); assert.equal(comboId(['B03', 'P02', 'K01']), 'P02+K01+B03');
  for (const v of FIXED) if (v.fam !== 'S') assert.ok(NEIGH[v.id], v.id);
});

// ---- handcrafted fixture: one breakout signal at bar s, entry at the next open (101), ATR 1 -----------------------------------------
function hand(edit, s = 270, n = 340) {
  const C = new Float64Array(n).fill(100), H = new Float64Array(n).fill(100.2), O = new Float64Array(n).fill(100), L = new Float64Array(n).fill(99.8);
  const hi120 = new Float64Array(n).fill(100.5); for (let i = s; i < n; i++) hi120[i] = 1e9;
  C[s] = 101; H[s] = 101.2;
  for (let i = s + 1; i < n; i++) { C[i] = 101; H[i] = 101.2; O[i] = 101; L[i] = 100.8; }
  const st = { choch: new Uint8Array(n), mb: new Uint8Array(n), ma: new Uint8Array(n) };
  const tr = { up: new Uint8Array(n).fill(1), br: new Float64Array(n).fill(55) };
  const S = { C, H, O, L, st, tr, s };
  edit(S);
  const bars = Array.from({ length: n }, (_, i) => ({ time: i * 86400, date: new Date(Date.UTC(2015, 0, 1) + i * 864e5).toISOString().slice(0, 10) }));
  const p = { C, H, O, L, bars, hiN: { 120: hi120 }, atr: new Float64Array(n).fill(1), vol20: new Float64Array(n).fill(1), sma20: new Float64Array(n).fill(0) };
  return { p, d: { st }, tr };
}
const run1 = (h, kn) => simR7('X', h.p, null, h.d, h.tr, kn);
const one = (h, kn) => { const r = run1(h, kn); assert.equal(r.length, 1); return r[0]; };
const px = (r) => ((r.pnl + 0.3) / 100 + 1) * 101 * 1.002 / 0.998; // exit price (entry 101, 0.2% slippage)
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`);
const armed = (S) => { S.H[272] = 104.5; S.C[272] = 104; for (let i = 273; i < S.C.length; i++) { S.C[i] = 106; S.H[i] = 106.5; S.O[i] = 105.5; } };

test('P: stop width, arm level, breadth-exit threshold and first exit bar', () => {
  // stop: close 97.5 is <= 101 - 3.5? no (97.5); 3 ATR stop at 98 -> exits; 3.5 ATR stop at 97.5 -> exits at 97.5 only when <= 97.5
  let h = hand((S) => { S.C[275] = 97.8; });
  assert.equal(one(h, DEF).closeIdx, 275); assert.equal(run1(h, knobs('P02')).length, 0); // 3.5 ATR: never stopped -> open at end, dropped
  h = hand((S) => { S.C[275] = 98.4; }); assert.equal(one(h, knobs('P01')).reason, 'Stop'); assert.equal(run1(h, DEF).length, 0);
  assert.equal(one(hand((S) => { S.C[275] = 98.4; }), knobs('P01')).stopPct, 100 * 2.5 / 101);
  // arm 2 ATR: high 103.3 arms (buffered 103.103), runner CHoCH at 285 exits; at arm 3 the CHoCH is ignored
  h = hand((S) => { S.H[272] = 103.3; S.st.choch[285] = 1; S.C[300] = 97; });
  assert.equal(one(h, knobs('P03')).closeIdx, 285); assert.equal(one(h, DEF).closeIdx, 300);
  // breadth exit: 38% at 280 -> P06 (40) exits at the next open; default 35 does not
  h = hand((S) => { armed(S); S.tr.br[280] = 38; S.O[281] = 103.7; S.C[310] = 97; });
  const r6 = one(h, knobs('P06')); assert.equal(r6.closeIdx, 281); near(px(r6), 103.7); assert.equal(one(h, DEF).closeIdx, 310);
  h = hand((S) => { armed(S); S.tr.br[280] = 32; S.C[310] = 97; }); assert.equal(one(h, DEF).closeIdx, 281); assert.equal(one(h, knobs('P05')).closeIdx, 310);
  // first exit bar: armed at 272, CHoCH at 272+... (signal 270): CHoCH at 272 (k=2): bar 2 exits; default (4) not; CHoCH at 274: default exits, bar 6 not
  h = hand((S) => { S.H[271] = 104.5; S.C[271] = 104; for (let i = 272; i < S.C.length; i++) S.C[i] = 105; S.st.choch[272] = 1; S.C[320] = 97; });
  assert.equal(one(h, knobs('P07')).closeIdx, 272); assert.equal(one(h, DEF).closeIdx, 320);
  h = hand((S) => { armed(S); S.st.choch[274] = 1; S.C[320] = 97; });
  assert.equal(one(h, DEF).closeIdx, 274); assert.equal(one(h, knobs('P08')).closeIdx, 320);
});

test('G: breadth / EGX30 gate skips the signal at the signal bar; NaN breadth never skips', () => {
  const path = (S) => { S.C[280] = 97; };
  assert.equal(run1(hand((S) => { path(S); S.tr.br[270] = 25; }), knobs('G01')).length, 0);
  assert.equal(run1(hand((S) => { path(S); S.tr.br[270] = 35; }), knobs('G01')).length, 1);
  assert.equal(run1(hand((S) => { path(S); S.tr.br[270] = 35; }), knobs('G02')).length, 0);
  assert.equal(run1(hand((S) => { path(S); S.tr.br[270] = NaN; }), knobs('G02')).length, 1);
  assert.equal(run1(hand((S) => { path(S); S.st.ma[270] = 1; }), knobs('G03')).length, 0);
  assert.equal(run1(hand((S) => { path(S); S.st.ma[270] = 1; }), knobs('G01')).length, 1);
  assert.equal(run1(hand((S) => { path(S); S.st.ma[270] = 1; }), knobs('G04')).length, 0);
  assert.equal(run1(hand((S) => { path(S); S.tr.br[270] = 25; }), knobs('G04')).length, 0);
  // gated signal leaves the stock free: a later signal is taken
  const h = hand((S) => { path(S); S.tr.br[270] = 25; });
  const c = candidates(h.p, { PB: new Set([275]), TR: new Set() }, h.d, h.tr, knobs('G01'));
  assert.deepEqual(c.map((x) => x[0]), [275]);
});

test('S: a dropped source is removed; the next source keeps its priority', () => {
  const h = hand(() => {}), ict = { PB: new Set([270, 290]), TR: new Set([300]) };
  assert.deepEqual(candidates(h.p, ict, h.d, h.tr, DEF).map((x) => x.join()), ['270,BO', '290,PB', '300,TR']);
  assert.deepEqual(candidates(h.p, ict, h.d, h.tr, knobs('S01')).map((x) => x.join()), ['270,PB', '290,PB', '300,TR']);
  assert.deepEqual(candidates(h.p, ict, h.d, h.tr, knobs('S02')).map((x) => x.join()), ['270,BO', '300,TR']);
  assert.deepEqual(candidates(h.p, ict, h.d, h.tr, knobs('S03')).map((x) => x.join()), ['270,BO', '290,PB']);
});

test('B: once the high clears +1.5 / +2 ATR the stop rises from the next bar; never lowered; stays after arming', () => {
  // high 102.7 at 272 (> 101+1.5 buffered 102.6015), close 100.4 at 274 <= entry-0.5 (100.5) -> Protect at that close
  let h = hand((S) => { S.H[272] = 102.7; S.C[274] = 100.4; S.C[300] = 97; });
  let r = one(h, knobs('B01')); assert.equal(r.reason, 'Protect'); assert.equal(r.closeIdx, 274); near(px(r), 100.4);
  assert.equal(one(h, knobs('B03')).closeIdx, 300); // 2 ATR level not reached
  assert.equal(one(h, DEF).closeIdx, 300);
  r = one(hand((S) => { S.H[272] = 102.7; S.C[272] = 101.5; S.C[273] = 101.5; S.C[274] = 101.2; S.C[275] = 101.25; }), knobs('B02')); assert.equal(r.closeIdx, 274); // 101.2 <= 101.303
  // the raise does not act on the bar that triggers it
  assert.equal(one(hand((S) => { S.H[272] = 102.7; S.C[272] = 100.3; S.C[300] = 97; }), knobs('B01')).closeIdx, 300);
  // after arming the raised stop still holds
  r = one(hand((S) => { S.H[272] = 104.5; S.C[272] = 104; S.C[273] = 100.4; }), knobs('B01')); assert.equal(r.reason, 'Target, then Protect'); assert.equal(r.closeIdx, 273);
});

// ---- circuit breaker: a book of handcrafted stocks ------------------------------------------------------------------------------------
// stock with one signal at bar s that hits the stop at bar s + 2 (close 97, loser) or wins via CHoCH (winner)
function stk(sym, s, kind = 'lose', exitAfter = 2) {
  const h = hand((S) => {
    if (kind === 'lose') S.C[s + exitAfter] = 97;
    else { S.H[s + 1] = 104.5; S.C[s + 1] = 104; for (let i = s + 2; i < S.C.length; i++) S.C[i] = 106; S.st.choch[s + Math.max(exitAfter, 5)] = 1; }
  }, s);
  return { sym, p: h.p, ict: null, d: h.d, tr: h.tr, mintick: 0.01, valid: () => true };
}
const calendar = (n = 340, b = 40) => ({ BR: { dates: Array.from({ length: n }, (_, i) => new Date(Date.UTC(2015, 0, 1) + i * 864e5).toISOString().slice(0, 10)), b50: new Float64Array(n).fill(b) } });
const taken = (book) => book.rows.map((r) => r.sym).sort().join(',');

test('K streak: only trades closed by the signal close count; the pause blocks that signal; ends after N bars or a breadth cross-up', () => {
  const Mk = calendar();
  const base = [stk('A', 270), stk('B', 271), stk('C', 272), stk('D', 273)]; // losers closing 272, 273, 274, 275
  // signal at 275 (date of the 4th loser close) -> blocked by K01; signal at 274 (3 closed) -> taken
  let b = runBook([...base, stk('E', 275), stk('F', 274)], knobs('K01'), Mk);
  assert.equal(taken(b), 'A,B,C,D,F'); assert.equal(b.stats.triggers, 1);
  // the 4th loser closes at 276 -> signal at 275 is taken
  b = runBook([stk('A', 270), stk('B', 271), stk('C', 272), stk('D', 273, 'lose', 3), stk('E', 275)], knobs('K01'), Mk);
  assert.ok(taken(b).includes('E'));
  // 20 bars: trigger idx 275 -> signals 275..294 blocked, 295 allowed
  b = runBook([...base, stk('G', 294), stk('H', 295, 'win')], knobs('K01'), Mk); assert.equal(taken(b), 'A,B,C,D,H');
  // 40 bars (K02): 295 blocked
  b = runBook([...base, stk('H', 295, 'win')], knobs('K02'), Mk); assert.equal(taken(b), 'A,B,C,D');
  // breadth crosses up at 280 (279 <= 50, 280 > 50): 279 blocked, 280 allowed
  const Mk2 = calendar(); for (let i = 280; i < 340; i++) Mk2.BR.b50[i] = 55;
  b = runBook([...base, stk('I', 279), stk('J', 280, 'win')], knobs('K01'), Mk2); assert.equal(taken(b), 'A,B,C,D,J');
  // breadth already above 50 at the trigger: no cross -> the bar limit ends it
  b = runBook([...base, stk('J', 280, 'win')], knobs('K01'), calendar(340, 60)); assert.equal(taken(b), 'A,B,C,D');
  // K03 needs 6 losers: 4 do not pause
  b = runBook([...base, stk('E', 275)], knobs('K03'), Mk); assert.equal(taken(b), 'A,B,C,D,E');
  // a winner in between resets the count
  b = runBook([stk('A', 270), stk('B', 271), stk('W', 268, 'win', 5), stk('C', 272), stk('D', 273), stk('E', 276)], knobs('K01'), Mk); // W closes 273, after B
  assert.ok(taken(b).includes('E'));
  // after the pause ends the count restarts at zero: losers closed during the pause do not re-trigger
  // (X1-X3 enter at 274 and lose at 284, inside the pause; Q loses at 298 after it; without the reset R at 299 would be blocked)
  b = runBook([...base, stk('X1', 274, 'lose', 10), stk('X2', 274, 'lose', 10), stk('X3', 274, 'lose', 10), stk('Q', 296), stk('R', 299, 'win')], knobs('K01'), Mk);
  assert.equal(taken(b), 'A,B,C,D,Q,R,X1,X2,X3'); assert.equal(b.stats.triggers, 1);
});

test('K stop cluster: >= m stops on the last 10 breadth dates blocks the next 10 bars', () => {
  const Mk = calendar(), five = [stk('A', 270), stk('B', 271), stk('C', 272), stk('D', 273), stk('E', 274)]; // stops close 272..276
  let b = runBook([...five, stk('F', 276), stk('G', 285), stk('H', 286, 'win')], knobs('K05'), Mk); // trigger at 276 -> 276..285 blocked
  assert.equal(taken(b), 'A,B,C,D,E,H'); assert.equal(b.stats.triggers, 1); // one cluster -> one pause
  b = runBook([...five, stk('F', 276)], knobs('K06'), Mk); assert.ok(taken(b).includes('F'));
  // stops spread over more than 10 dates do not trigger
  b = runBook([stk('A', 270), stk('B', 273), stk('C', 276), stk('D', 279), stk('E', 282), stk('F', 284)], knobs('K05'), Mk); assert.ok(taken(b).includes('F'));
});

test('crossUp: next index where breadth crosses above 50 from <= 50; NaN is no cross', () => {
  const x = crossUp(Float64Array.from([40, 55, 60, 50, NaN, 52, 45, 51]));
  assert.deepEqual([...x], [1, 7, 7, 7, 7, 7, 7, Infinity]);
});

// ---- selection, robustness, controls, gate ------------------------------------------------------------------------------------------
function fakeRows(seed, bias, from = 2001, to = 2026) {
  const r = rng(seed), out = [];
  for (let y = from; y <= to; y++) for (let k = 0; k < 40; k++) {
    const d0 = Date.UTC(y, 0, 2) + Math.floor(r() * 330) * 864e5, len = 5 + Math.floor(r() * 60), d1 = d0 + len * 864e5, pnl = (r() - 0.45 + bias) * 20;
    out.push({ sym: 'S' + Math.floor(r() * 30), open: new Date(d0).toISOString().slice(0, 10), close: new Date(d1).toISOString().slice(0, 10), t: d0 / 1000, pnl, stopPct: 10, R: pnl / 10 });
  }
  return out;
}
const fakeWorld = (over = {}) => { const W = {}; return (id) => { if (!W[id]) W[id] = over[id] || fakeRows(1000 + [...id].reduce((a, c) => a + c.charCodeAt(0), 0), 0); return W[id]; }; };

test('selection for year Y uses only trades closed before Y', () => {
  const rowsOf = fakeWorld();
  const alt = (id) => rowsOf(id).map((r) => (r.close >= '2015-01-01' ? { ...r, pnl: id === 'G02' ? 80 : -80 } : r));
  for (const Y of [2008, 2012, 2015]) assert.deepEqual(JSON.stringify(selectYear7(Y, rowsOf)), JSON.stringify(selectYear7(Y, alt)));
});

test('selection: the highest-net qualifying slot wins; streak / loss / DD disqualify; none -> F04L; C slots use family bests', () => {
  const ONE = fakeRows(5, 0.3), F04L = fakeRows(6, 0.0);
  const good = F04L.map((r) => ({ ...r, pnl: r.pnl > 0 ? r.pnl * 1.5 : r.pnl * 0.9 }));
  let s = selectYear7(2010, fakeWorld({ ONE, F04L, P03: good }));
  const sc = s.scores.find((x) => x.slot === 'P03');
  if (sc.qualifies) { assert.equal(s.famBest.P, 'P03'); assert.ok(s.pick.split('+').includes('P03') || s.scores.some((x) => x.qualifies && x.net >= sc.net)); }
  // every variant with a bigger total loss than F04L -> nothing qualifies
  const worse = F04L.map((r) => ({ ...r, pnl: r.pnl <= 0 ? r.pnl * 2 : r.pnl }));
  const all = (id) => (id === 'ONE' ? ONE : id === 'F04L' ? F04L : worse);
  s = selectYear7(2010, all); assert.equal(s.pick, 'F04L'); assert.equal(s.fallback, true);
  assert.equal(s.slot.C01, 'P01+G01'); // no member qualifies: the highest-scoring member defines the slot (ties -> first)
  // banned variants leave the pool and the C slots
  s = selectYear7(2010, all, new Set(['P01'])); assert.equal(s.slot.P01, undefined); assert.ok(!s.slot.C01.includes('P01'));
});

test('robustness: the value and its non-default neighbours must beat F-04L on net and total loss', () => {
  const whole = { F04L: { net: 100, loss: -50 } };
  for (const v of FIXED) whole[v.id] = { net: 120, loss: -40 };
  whole.G02 = { net: 90, loss: -40 }; whole.K04 = { net: 130, loss: -60 }; whole.P05 = { net: 101, loss: -51 };
  const r = robustness(whole);
  assert.equal(r.G01.robust, false); assert.equal(r.G02.robust, false); assert.equal(r.G03.robust, true); assert.equal(r.G04.robust, true); // its neighbours beat F-04L (G01 is not robust itself, but it beats)
  assert.equal(r.K01.robust, true); assert.equal(r.K02.robust, false); assert.equal(r.K03.robust, false); assert.equal(r.K04.robust, false);
  assert.equal(r.P05.robust, false); assert.equal(r.P06.robust, true); assert.equal(r.S01.robust, true);
  // walk-forward re-scores without overfit knobs
  const rob = Object.fromEntries(FIXED.map((v) => [v.id, { robust: v.id !== 'P03' }]));
  const ONE = fakeRows(5, 0.0), F04L = fakeRows(6, 0.0), good = F04L.map((x) => ({ ...x, pnl: x.pnl > 0 ? x.pnl * 3 : x.pnl * 0.5 }));
  const wf = walkForward(fakeWorld({ ONE, F04L, P03: good }), rob, [2010, 2011]);
  assert.ok(wf.picks.every((p) => !p.pick.split('+').includes('P03')));
});

test('equal-count removal drops the same number of best trades from both and flags a flipped lead', () => {
  const a = fakeRows(1, 0.2), b = fakeRows(2, 0.1), e = equalCount(a, b, '2001-01-01');
  assert.equal(e.k, Math.ceil(0.05 * Math.max(a.length, b.length)));
  assert.equal(e.ok, !(e.lead0 && !e.lead1));
});

test('random bars: same stock-years and counts as the record, deterministic per seed, inside the year', () => {
  const st = [], { p, d, tr } = world(3);
  st.push({ sym: 'X', p, d, tr, liq: false });
  const yr = p.bars[800].date.slice(0, 4), rec = [{ sym: 'X', open: p.bars[800].date }, { sym: 'X', open: p.bars[820].date }];
  const a = randomBars(st, rec, [{ Y: +yr, pick: 'F04L' }], 1), b = randomBars(st, rec, [{ Y: +yr, pick: 'F04L' }], 1);
  assert.deepEqual(a.get(0), b.get(0)); assert.equal(a.get(0).length, 2);
  for (const [i] of a.get(0)) assert.ok(p.bars[i].date.startsWith(yr));
});

test('gate7: PASS / PROMISING / FAIL per the protocol', () => {
  const Y0 = Object.fromEntries(YEARS.map((Y) => [Y, { dd: -10 }]));
  const one = { sim: { cagr: 14, dd: -31 }, streak: 16, loss: -22000 }, f4 = { win: 52000, net: 30000, top5: 15000, loss: -21000 };
  const v = { sim: { cagr: 15, dd: -32 }, streak: 15, loss: -20000, win: 51000, net: 31000, top5: 15500, medWin: 15, medLoss: -11 };
  const eq = { ok: true, margin: -1 }, rnd = { net: 1000, cagr: 2 };
  assert.equal(gate7(one, f4, v, Y0, Y0, true, eq, rnd).verdict, 'PASS');
  assert.equal(gate7(one, f4, { ...v, streak: 17 }, Y0, Y0, true, eq, rnd).verdict, 'FAIL');
  assert.equal(gate7(one, f4, { ...v, loss: -21500 }, Y0, Y0, true, eq, rnd).verdict, 'FAIL');
  assert.equal(gate7(one, f4, { ...v, sim: { cagr: 13.5, dd: -32 } }, Y0, Y0, true, eq, rnd).verdict, 'PROMISING');
  assert.equal(gate7(one, f4, { ...v, sim: { cagr: 12.5, dd: -32 } }, Y0, Y0, true, eq, rnd).verdict, 'FAIL');
  assert.equal(gate7(one, f4, { ...v, sim: { cagr: 15, dd: -34.5 } }, Y0, Y0, true, eq, rnd).verdict, 'PROMISING');
  assert.equal(gate7(one, f4, { ...v, sim: { cagr: 15, dd: -35.5 } }, Y0, Y0, true, eq, rnd).verdict, 'FAIL');
  assert.equal(gate7(one, f4, { ...v, net: 29000 }, Y0, Y0, true, eq, rnd).verdict, 'FAIL');
  assert.equal(gate7(one, f4, v, Y0, Y0, false, eq, rnd).verdict, 'FAIL');
  assert.equal(gate7(one, f4, v, Y0, Y0, true, { ok: false, margin: 0.5 }, rnd).verdict, 'PROMISING');
  assert.equal(gate7(one, f4, v, Y0, Y0, true, { ok: false, margin: 1.5 }, rnd).verdict, 'FAIL');
  assert.equal(gate7(one, f4, v, Y0, Y0, true, eq, { net: 40000, cagr: 2 }).verdict, 'FAIL');
  const yrs = Object.fromEntries(YEARS.map((Y, k) => [Y, { dd: k < 5 ? -14 : -10 }]));
  assert.equal(gate7(one, f4, v, Y0, yrs, true, eq, rnd).yearsOk, 14); assert.equal(gate7(one, f4, v, Y0, yrs, true, eq, rnd).verdict, 'PROMISING');
  assert.equal(gate7(one, f4, { ...v, medWin: 10 }, Y0, Y0, true, eq, rnd).verdict, 'FAIL');
  assert.ok(BYID.K05);
});
