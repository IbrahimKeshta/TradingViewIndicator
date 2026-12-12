// node --test tools/backtest/r8-f04.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { prepBo } from './bo-model.mjs';
import { rng, extendPrep } from './one-validate.mjs';
import { detSeries } from './r4-exit-intel.mjs';
import { YEARS } from './r6-f04.mjs';
import { DEF, runBook, knobs as knobs7 } from './r7-f04.mjs';
import { SLOTS, NBS, VARIANTS, CAP, NEIGH, spec, baseOf, neighbours, bookWalk, fixedRule, recordRule, walkRecord, allowed, adv20, streakExit,
  openPositions, selectYear8, robustWhole, randomBars8, gate8, BASES } from './r8-f04.mjs';

// ---- random multi-stock fixture on one calendar (as r7-f04.test.mjs) ----------------------------------------------------------------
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
function world(seed) {
  const p = extendPrep(prepBo(bars(1500, seed))), n = p.C.length, d = detSeries(p, []), r = rng(seed + 100), r2 = rng(seed + 7);
  const tr = { up: Uint8Array.from({ length: n }, () => (r2() < 0.6 ? 1 : 0)), br: Float64Array.from({ length: n }, () => (r2() < 0.05 ? NaN : 100 * r2())) };
  d.st.choch = Uint8Array.from({ length: n }, () => (r() < 0.04 ? 1 : 0));
  return { sym: 'S' + seed, p, ict: null, d, tr, mintick: 0.01, valid: () => true };
}
const key = (r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(9)}`;
const cal = (dates, b = 40) => ({ BR: { dates, b50: new Float64Array(dates.length).fill(b) } });

test('variant log: 18 slots + 10 neighbours = 28 within the cap of 30; specs and neighbours', () => {
  assert.equal(SLOTS.length, 18); assert.equal(NBS.length, 10); assert.equal(VARIANTS.length, 28); assert.ok(VARIANTS.length <= CAP);
  assert.deepEqual(spec('L.U5T8').cap, { u: 5, t: 8 }); assert.equal(spec('B.N2/5').kn.brExit, 30); assert.equal(spec('L.T6').kn.brExit, 35);
  assert.equal(baseOf('B.U3'), 'F04B30'); assert.equal(baseOf('L.U3'), 'F04L');
  assert.deepEqual(neighbours('B.U3'), ['B.U2', 'B.U4']); assert.deepEqual(neighbours('L.U8'), ['L.U6']); assert.deepEqual(neighbours('L.N4/10'), ['L.N2/5']);
  for (const s of SLOTS) for (const nb of neighbours(s)) assert.ok(VARIANTS.includes(nb), nb);
  assert.deepEqual(BASES.B, knobs7('P05')); assert.deepEqual(BASES.L, DEF);
  for (const c of Object.keys(NEIGH)) assert.ok(SLOTS.includes('L.' + c));
});

test('parity: every cap off, the book walk equals r7 runBook (DEF and P05) trade for trade on a multi-stock book', () => {
  const stocks = [3, 5, 11, 13].map(world), Mk = cal(stocks[0].p.bars.map((b) => b.date));
  for (const [id, kn] of [['F04L', DEF], ['F04B30', knobs7('P05')]]) {
    const a = bookWalk(stocks, fixedRule(id), Mk).rows.map(key).sort(), b = runBook(stocks, kn).rows.map(key).sort();
    assert.deepEqual(a, b, id); assert.ok(a.length > 20, String(a.length));
  }
  // with an invalid-row filter (busy kept, as r7)
  const st2 = [3, 5].map(world).map((s) => ({ ...s, valid: (r) => r.openIdx % 3 !== 0 }));
  assert.deepEqual(bookWalk(st2, fixedRule('F04L'), Mk).rows.map(key).sort(), runBook(st2, DEF).rows.map(key).sort());
  // a cap set so high it never binds also equals the uncapped walk
  const big = () => ({ kn: DEF, cap: { u: 99, t: 99, n: 99, w: 5 } });
  assert.deepEqual(bookWalk(stocks, big, Mk).rows.map(key), bookWalk(stocks, fixedRule('F04L'), Mk).rows.map(key));
});

// ---- handcrafted stocks (as r7-f04.test.mjs): one breakout signal at bar s, entry 101 at the next open, ATR 1 ---------------------
function hand(edit, s = 270, n = 340, vol = 1) {
  const C = new Float64Array(n).fill(100), H = new Float64Array(n).fill(100.2), O = new Float64Array(n).fill(100), L = new Float64Array(n).fill(99.8);
  const hi120 = new Float64Array(n).fill(100.5); for (let i = s; i < n; i++) hi120[i] = 1e9;
  C[s] = 101; H[s] = 101.2;
  for (let i = s + 1; i < n; i++) { C[i] = 101; H[i] = 101.2; O[i] = 101; L[i] = 100.8; }
  const st = { choch: new Uint8Array(n), mb: new Uint8Array(n), ma: new Uint8Array(n) };
  const tr = { up: new Uint8Array(n).fill(1), br: new Float64Array(n).fill(55) };
  const S = { C, H, O, L, st, tr, s };
  edit(S);
  const bars = Array.from({ length: n }, (_, i) => ({ time: i * 86400, date: new Date(Date.UTC(2015, 0, 1) + i * 864e5).toISOString().slice(0, 10), volume: vol }));
  const p = { C, H, O, L, bars, hiN: { 120: hi120 }, atr: new Float64Array(n).fill(1), vol20: new Float64Array(n).fill(1), sma20: new Float64Array(n).fill(0) };
  return { p, d: { st }, tr };
}
// kind: 'lose' = stopped (close 97) at s + after, never armed; 'win' = armed at s + 1, CHoCH exit at s + max(after, 5); 'hold' = armed at s + armAt, exit at s + after
function stk(sym, s, kind = 'lose', after = 2, vol = 1, armAt = 1) {
  const h = hand((S) => {
    if (kind === 'lose') S.C[s + after] = 97;
    else if (kind === 'win') { S.H[s + 1] = 104.5; S.C[s + 1] = 104; for (let i = s + 2; i < S.C.length; i++) S.C[i] = 106; S.st.choch[s + Math.max(after, 5)] = 1; }
    else { S.H[s + armAt] = 104.5; S.C[s + armAt] = 104; for (let i = s + armAt + 1; i < S.C.length; i++) S.C[i] = 106; S.st.choch[s + after] = 1; }
  }, s, 340, vol);
  return { sym, p: h.p, ict: null, d: h.d, tr: h.tr, mintick: 0.01, valid: () => true };
}
const Mk = cal(Array.from({ length: 340 }, (_, i) => new Date(Date.UTC(2015, 0, 1) + i * 864e5).toISOString().slice(0, 10)));
const capRule = (cap) => () => ({ kn: DEF, cap });
const taken = (b) => b.rows.map((r) => r.sym).sort().join(',');

test('U cap: unarmed open positions block; armed ones do not; same-day ties by ADV20 then symbol', () => {
  // A, B open unarmed (stop at 280); C signals at 275 -> U2 blocks, U3 allows
  const A = stk('A', 270, 'lose', 10), B = stk('B', 271, 'lose', 9), C = stk('C', 275, 'lose', 3);
  assert.equal(taken(bookWalk([A, B, C], capRule({ u: 2 }), Mk)), 'A,B');
  assert.equal(taken(bookWalk([A, B, C], capRule({ u: 3 }), Mk)), 'A,B,C');
  // A armed at 271 (date <= C's signal date) -> only B is unarmed -> C taken under U2
  const Aw = stk('A', 270, 'hold', 30, 1, 1);
  assert.equal(taken(bookWalk([Aw, B, C], capRule({ u: 2 }), Mk)), 'A,B,C');
  // A arms exactly on C's signal bar (275): arming is processed first -> armed
  assert.equal(taken(bookWalk([stk('A', 270, 'hold', 30, 1, 5), B, C], capRule({ u: 2 }), Mk)), 'A,B,C');
  // A arms the bar after C's signal (276) -> still unarmed at 275 -> blocked
  assert.equal(taken(bookWalk([stk('A', 270, 'hold', 30, 1, 6), B, C], capRule({ u: 2 }), Mk)), 'A,B');
  // three same-day signals, U2: the two highest ADV20 taken, symbol breaks an ADV tie
  const day = [stk('X', 280, 'lose', 3, 5), stk('Y', 280, 'lose', 3, 9), stk('Z', 280, 'lose', 3, 7)];
  const w = bookWalk(day, capRule({ u: 2 }), Mk); assert.equal(taken(w), 'Y,Z'); assert.equal(w.skips[0].sym, 'X'); assert.equal(w.skips[0].why, 'U');
  assert.equal(taken(bookWalk([stk('X', 280, 'lose', 3, 5), stk('W', 280, 'lose', 3, 5), stk('V', 280, 'lose', 3, 1)], capRule({ u: 1 }), Mk)), 'W');
  assert.ok(adv20(day[1], 280) > adv20(day[2], 280));
});

test('exits first: a position closing on the signal date frees capacity; a next-open breadth exit still counts', () => {
  // A stopped at the close of 275 (C's signal date) -> free; T1
  assert.equal(taken(bookWalk([stk('A', 270, 'lose', 5), stk('C', 275, 'lose', 3)], capRule({ t: 1 }), Mk)), 'A,C');
  assert.equal(taken(bookWalk([stk('A', 270, 'lose', 6), stk('C', 275, 'lose', 3)], capRule({ t: 1 }), Mk)), 'A');
  // breadth exit ordered at the close of 275 fills at 276 -> A still open at 275
  const A = stk('A', 270, 'hold', 60, 1, 1); A.tr.br[275] = 30; // armed at 271; breadth < 35 at 275 (k = 5 >= 4) -> exit at the 276 open
  const b = bookWalk([A, stk('C', 275, 'lose', 3)], capRule({ t: 1 }), Mk); assert.equal(taken(b), 'A'); assert.equal(b.rows[0].closeIdx, 276);
  assert.equal(taken(bookWalk([A, stk('C', 276, 'lose', 3)], capRule({ t: 1 }), Mk)), 'A,C');
});

test('T cap counts armed and unarmed; N cap counts entries on the last W calendar bars', () => {
  const A = stk('A', 270, 'hold', 40, 1, 1), B = stk('B', 271, 'hold', 40, 1, 1), C = stk('C', 275, 'lose', 3);
  assert.equal(taken(bookWalk([A, B, C], capRule({ t: 2 }), Mk)), 'A,B'); assert.equal(taken(bookWalk([A, B, C], capRule({ u: 2 }), Mk)), 'A,B,C');
  // N 2 per 5 bars: entries (signals) at 270, 272 -> 274 blocked (270..274), 275 allowed (271..275 has one)
  const n = [stk('A', 270), stk('B', 272), stk('C', 274), stk('D', 275)];
  const b = bookWalk(n, capRule({ n: 2, w: 5 }), Mk); assert.equal(taken(b), 'A,B,D'); assert.equal(b.skips[0].why, 'N');
  // UT: both apply
  assert.deepEqual(allowed({ u: 5, t: 2 }, [{ close: '9', arm: '0' }, { close: '9', arm: '0' }], '5', [], 0), { ok: false, why: 'T' });
  assert.deepEqual(allowed({ u: 1, t: 8 }, [{ close: '9', arm: null }], '5', [], 0), { ok: false, why: 'U' });
  assert.deepEqual(allowed(null, [], '5', [], 0), { ok: true });
});

test('a capped-out signal is dropped and the stock stays free; a later signal of it is taken', () => {
  const A = stk('A', 270, 'lose', 10), X = stk('X', 272, 'lose', 3, 1);
  // X has a second breakout later: rebuild X with two signals (272 and 285)
  X.p.hiN[120].fill(100.5); X.p.C[272] = 101; X.p.C[273] = 100; X.p.C[284] = 100; X.p.C[285] = 101;
  for (let i = 0; i < 340; i++) X.p.hiN[120][i] = i < 272 ? 100.5 : i < 285 ? 101.5 : 1e9;
  X.p.C[285] = 102; X.p.O[286] = 101; X.p.C[290] = 97;
  const b = bookWalk([A, X], capRule({ t: 1 }), Mk);
  assert.equal(b.skips.length, 1); assert.equal(b.skips[0].openIdx, 272);
  assert.ok(b.rows.some((r) => r.sym === 'X' && r.openIdx === 285));
});

test('random tie-break: deterministic per seed, and different seeds can pick different stocks', () => {
  const day = () => ['P', 'Q', 'R', 'S'].map((s, k) => stk(s, 280, 'lose', 3, 1 + k));
  const pickBy = (seed) => taken(bookWalk(day(), capRule({ u: 1 }), Mk, { tie: rng(seed) }));
  assert.equal(pickBy(1), pickBy(1));
  assert.ok(new Set([1, 2, 3, 4, 5, 6, 7, 8].map(pickBy)).size > 1);
  assert.equal(taken(bookWalk(day(), capRule({ u: 1 }), Mk)), 'S'); // ADV20 rank: highest volume
});

test('record rule switches cap and exits by the signal year; earlier positions count toward the new cap', () => {
  const rule = recordRule([{ Y: 2014, pick: 'F04L' }, { Y: 2015, pick: 'B.U3' }]);
  assert.equal(rule('2014-12-31').cap, null); assert.equal(rule('2015-01-02').cap.u, 3); assert.equal(rule('2015-06-01').kn.brExit, 30);
  assert.throws(() => rule('2016-01-01'));
  const A = stk('A', 270, 'lose', 10), B = stk('B', 275, 'lose', 3);
  const r1 = bookWalk([A, B], (d) => ({ kn: DEF, cap: d < B.p.bars[275].date ? null : { t: 1 } }), Mk);
  assert.equal(taken(r1), 'A');
});

test('streak in exit order (close date, then symbol) and open-position counts', () => {
  const R = (sym, open, close, pnl) => ({ sym, open, close, pnl, t: Date.parse(open) / 1000 });
  const rows = [R('A', '2015-01-01', '2015-01-10', -1), R('B', '2015-01-02', '2015-01-05', 2), R('C', '2015-01-03', '2015-01-12', -1), R('D', '2015-01-04', '2015-01-11', -1)];
  const s = streakExit(rows); assert.equal(s.n, 3); assert.equal(s.from, '2015-01-01'); assert.equal(s.to, '2015-01-04');
  const dates = Array.from({ length: 20 }, (_, i) => new Date(Date.UTC(2015, 0, 1) + i * 864e5).toISOString().slice(0, 10));
  const op = openPositions([R('A', '2015-01-01', '2015-01-03', 1), R('B', '2015-01-02', '2015-01-03', 1)], dates, '2015-01-01');
  assert.equal(op.peak, 2); assert.ok(Math.abs(op.avg - 3 / 3) < 1e-9); // 01: 0, 02: 1, 03: 2 -> avg 1
});

// ---- selection, robustness, controls, gate -------------------------------------------------------------------------------------------
function fakeRows(seed, bias, from = 2001, to = 2026) {
  const r = rng(seed), out = [];
  for (let y = from; y <= to; y++) for (let k = 0; k < 40; k++) {
    const d0 = Date.UTC(y, 0, 2) + Math.floor(r() * 330) * 864e5, len = 5 + Math.floor(r() * 60), d1 = d0 + len * 864e5, pnl = (r() - 0.45 + bias) * 20;
    out.push({ sym: 'S' + Math.floor(r() * 30), open: new Date(d0).toISOString().slice(0, 10), close: new Date(d1).toISOString().slice(0, 10), t: d0 / 1000, pnl, stopPct: 10, R: pnl / 10 });
  }
  return out;
}
const scale = (rows, w, l = 1) => rows.map((r) => ({ ...r, pnl: r.pnl > 0 ? r.pnl * w : r.pnl * l }));

test('selection: uses only trades closed before Y; highest CAGR among qualifying; in-window robustness needs self and neighbours > base', () => {
  const base = fakeRows(6, 0.05), ONE = scale(base, 0.5, 2.5); // ONE: weak, deep DD and long streaks -> limits are loose
  const W = { ONE, F04L: base, F04B30: base };
  const world2 = (over) => (id) => over[id] || W[id] || base;
  // L.U5 best (x1.6) but neighbour L.U6 below base -> not robust; L.U3 (x1.3) with neighbours U2, U4 above base -> pick
  const over = { 'L.U5': scale(base, 1.6, 0.9), 'L.U6': scale(base, 0.7), 'L.U4': scale(base, 1.2, 0.9), 'L.U2': scale(base, 1.1, 0.9), 'L.U3': scale(base, 1.3, 0.9) };
  const s = selectYear8(2012, world2(over));
  const u5 = s.scores.find((x) => x.slot === 'L.U5'), u3 = s.scores.find((x) => x.slot === 'L.U3');
  assert.equal(u5.robust, false); assert.equal(u3.robust, true); assert.ok(u5.cagr > u3.cagr);
  assert.equal(s.pick, 'L.U3');
  // nothing beats its base -> F04L fallback
  const s2 = selectYear8(2012, world2({})); assert.equal(s2.pick, 'F04L'); assert.equal(s2.fallback, true);
  // only trades closed before Y are read
  const alt = (id) => world2(over)(id).map((r) => (r.close >= '2012-01-01' ? { ...r, pnl: id === 'L.U5' ? 99 : -99 } : r));
  assert.equal(JSON.stringify(selectYear8(2012, world2(over))), JSON.stringify(selectYear8(2012, alt)));
  // DD / streak limits disqualify: ONE with no losses -> its streak 0 and DD 0
  const s3 = selectYear8(2012, world2({ ...over, ONE: base.map((r) => ({ ...r, pnl: Math.abs(r.pnl) + 0.1 })) })); assert.equal(s3.pick, 'F04L');
});

test('whole-record robustness: self and every neighbour beat the base on sized CAGR', () => {
  const whole = { F04L: { cagr: 10 }, F04B30: { cagr: 12 } };
  for (const v of VARIANTS) whole[v] = { cagr: 11 };
  assert.equal(robustWhole('L.U3', whole).robust, true); assert.equal(robustWhole('B.U3', whole).robust, false);
  whole['L.U4'] = { cagr: 9 }; assert.equal(robustWhole('L.U3', whole).robust, false); assert.equal(robustWhole('L.U8', whole).robust, true);
  assert.equal(robustWhole('F04L', whole).robust, true);
});

test('random bars: same stock-years and counts as the record, deterministic per seed', () => {
  const st = world(3); st.liq = false;
  const yr = st.p.bars[800].date.slice(0, 4), rec = [{ sym: st.sym, open: st.p.bars[800].date }, { sym: st.sym, open: st.p.bars[820].date }];
  const a = randomBars8([st], rec, 1), b = randomBars8([st], rec, 1);
  assert.deepEqual(a.get(0), b.get(0)); assert.equal(a.get(0).length, 2);
  for (const [i] of a.get(0)) assert.ok(st.p.bars[i].date.startsWith(yr));
});

test('gate8: PASS / PROMISING / FAIL per the protocol', () => {
  const Y0 = Object.fromEntries(YEARS.map((Y) => [Y, { dd: -10 }]));
  const one = { sim: { cagr: 14, dd: -31 }, loss: -22000, top5: 10000, streakX: 16 }, f4 = { lossPT: -6, netPT: 8.6 };
  const v = { sim: { cagr: 16, dd: -30 }, streakX: 15, loss: -15000, lossPT: -5.5, netPT: 9, top5: 11000, medWin: 15, medLoss: -12 };
  const eq = { ok: true, margin: -1 }, rnd = { cagr: 14, netPT: 8 };
  const G = (vv = v, e = eq, r = rnd, y = Y0, rob = true) => gate8(one, f4, vv, Y0, y, e, r, rob).verdict;
  assert.equal(G(), 'PASS');
  assert.equal(G({ ...v, streakX: 17 }), 'PROMISING');
  assert.equal(G({ ...v, streakX: 18 }), 'FAIL');
  assert.equal(G({ ...v, loss: -23000 }), 'FAIL');
  assert.equal(G({ ...v, lossPT: -6.1 }), 'FAIL');
  assert.equal(G({ ...v, sim: { cagr: 16, dd: -31.5 } }), 'FAIL');
  assert.equal(G({ ...v, sim: { cagr: 14.9, dd: -30 } }), 'FAIL');
  assert.equal(G({ ...v, netPT: 8.5 }), 'FAIL');
  assert.equal(G({ ...v, top5: 9000 }), 'FAIL');
  assert.equal(G({ ...v, medWin: 11 }), 'FAIL');
  assert.equal(G(v, eq, rnd, Y0, false), 'FAIL');
  assert.equal(G(v, eq, { cagr: 15.5, netPT: 8 }), 'PROMISING'); // CAGR margin missed by 0.5
  assert.equal(G(v, eq, { cagr: 16.5, netPT: 8 }), 'FAIL');
  assert.equal(G(v, eq, { cagr: 14, netPT: 9.5 }), 'FAIL'); // per trade has no margin
  assert.equal(G(v, { ok: false, margin: 0.8 }), 'PROMISING');
  assert.equal(G(v, { ok: false, margin: 1.2 }), 'FAIL');
  const y14 = Object.fromEntries(YEARS.map((Y, k) => [Y, { dd: k < 5 ? -14 : -10 }])), y12 = Object.fromEntries(YEARS.map((Y, k) => [Y, { dd: k < 7 ? -14 : -10 }]));
  assert.equal(gate8(one, f4, v, Y0, y14, eq, rnd, true).yearsOk, 14); assert.equal(G(v, eq, rnd, y14), 'PROMISING'); assert.equal(G(v, eq, rnd, y12), 'FAIL');
  assert.equal(G(v, { ok: false, margin: 0.5 }, rnd, y14), 'FAIL'); // both 5 and 6 missed
  assert.equal(G({ ...v, streakX: 17 }, { ok: false, margin: 0.5 }), 'PROMISING'); // streak <= 17 and one small miss (protocol wording)
  assert.equal(G({ ...v, streakX: 17 }, { ok: false, margin: 0.5 }, rnd, y14), 'FAIL');
});
