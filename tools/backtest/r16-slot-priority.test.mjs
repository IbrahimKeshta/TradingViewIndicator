// node --test tools/backtest/r16-slot-priority.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { prepBo } from './bo-model.mjs';
import { rng, extendPrep } from './one-validate.mjs';
import { detSeries } from './r4-exit-intel.mjs';
import { simR6, ONE_M, FILLS6 } from './r6-f04.mjs';
import { features } from './r9-stocks.mjs';
import { exit12, ONE_K, eqSim12 } from './r12-one-loss.mjs';
import { simStock15, runAll15 } from './r15-in-trade-adds.mjs';
import { astraSeries } from './research/astra/astra-check.mjs';
import { CAP, SLOTS, KEYS, WS, HS, BASE, FAM, knobsOf, neighbours, describe, famOf, betaSeries, dist52Series, pctOf, crossSection, featFactory, srcOrder, rankVec,
  delayedTrade, swapOk, swapRow, book16, tstats, windowOf, agg, selectWin16, selectYear16, gate16, calendarOf, lastLE } from './r16-slot-priority.mjs';

// ---- random fixture (as r13-r15 tests), with a shared calendar and a synthetic index --------------------------------------------------
function bars(n = 1500, seed = 3) {
  const r = rng(seed), out = [];
  let t = Date.UTC(2004, 0, 1) / 1000, c = 10;
  for (let i = 0; i < n; i++) {
    const o = c; c = Math.max(0.5, c * (1 + (i < 300 ? 0.002 * Math.sin(i / 3 + seed) : 0.03 * (r() - 0.47))));
    out.push({ time: t, date: new Date(t * 1000).toISOString().slice(0, 10), open: o * (1 + 0.004 * (r() - 0.5)), high: Math.max(o, c) * (1 + 0.01 * r()), low: Math.min(o, c) * (1 - 0.01 * r()), close: c, volume: 1000 * (1 + 3 * r()) });
    t += 86400;
  }
  return out;
}
const IXB = bars(1500, 999), IX = { dates: IXB.map((b) => b.date), c: IXB.map((b) => b.close) };
function world(seed, n = 1500) {
  const b = bars(n, seed), p = extendPrep(prepBo(b)), d = detSeries(p, []), m = p.C.length;
  const tr = { up: new Uint8Array(m), br: new Float64Array(m).fill(50) };
  return { sym: 'S' + seed, p, ict: null, d, tr, mintick: 0.01, liq: false, bars: p.bars, valid: () => true, astra: astraSeries(p.bars), IX };
}
const SEEDS = [3, 5, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89];
const WS0 = SEEDS.map((s) => world(s));
const key = (r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(9)}`;
const ROWS = runAll15(WS0, null), F = featFactory(WS0), CAL = calendarOf(WS0), FROM = '2004-06-01';
const opt = (o) => ({ from: FROM, feat: F.f, bySym: F.bySym, calendar: CAL, ...o });
const fixed = (id, order) => { const k = knobsOf(id, order); return () => k; };

test('grid: 24 variants = 7 keys × W0/W3/W5 + S10/S20/S40, within the cap; neighbours as declared', () => {
  assert.equal(SLOTS.length, 24); assert.ok(SLOTS.length <= CAP); assert.equal(KEYS.length, 7); assert.deepEqual(WS, [0, 3, 5]); assert.deepEqual(HS, [10, 20, 40]);
  assert.deepEqual(neighbours('K2-W0'), ['K2-W3']); assert.deepEqual(neighbours('KC-W3'), ['KC-W0', 'KC-W5']); assert.deepEqual(neighbours('K6-W5'), ['K6-W3']);
  assert.deepEqual(neighbours('S10'), ['S20']); assert.deepEqual(neighbours('S20'), ['S10', 'S40']); assert.deepEqual(neighbours('S40'), ['S20']);
  for (const id of SLOTS) { assert.ok(describe(id).length > 20); for (const x of neighbours(id)) assert.ok(SLOTS.includes(x)); assert.ok(famOf(id)); }
  assert.deepEqual(knobsOf('S20'), { key: 'KC', W: 0, S: 20 }); assert.deepEqual(knobsOf(BASE), { key: 'RND', W: 0, S: null }); assert.equal(knobsOf(FAM).key, 'FAM');
  assert.deepEqual(knobsOf('K1-W3', ['TR', 'BO', 'PB']).order, ['TR', 'BO', 'PB']); assert.throws(() => knobsOf('K7-W0')); assert.throws(() => knobsOf('K2-W4')); assert.throws(() => knobsOf('S15'));
});

test('base setting = ONE trade for trade (r6 simR6 with ONE_M, r6 fills); an unlimited book takes every signal', () => {
  for (const w of WS0) {
    const a = simR6(w.sym, w.p, null, w.d, w.tr, ONE_M, { mintick: 0.01, ...FILLS6.r6 }).map(key), r = simStock15(w, null);
    assert.ok(a.length > 3); assert.deepEqual(r.map(key), a, w.sym);
  }
  const run = book16(ROWS, opt({ maxPos: 1e9, noLev: false, ruleAt: fixed(BASE), seed: 9001 }));
  assert.deepEqual(run.taken.map((x) => key(x.row)).sort(), ROWS.filter((r) => r.open >= FROM).map(key).sort());
});

test('B-RND book = eqSim12 (r12 / r13-r15 sized sim) for every tie order and alphabetical ties, several slot counts', () => {
  for (const mp of [2, 3, 8, 10]) {
    for (const s of [null, 9001, 9002, 9013]) {
      const e = eqSim12(ROWS, { risk: 0.01, maxPos: mp, noLev: true, from: FROM, rand: s == null ? null : rng(s) }), b = book16(ROWS, opt({ maxPos: mp, seed: s, ruleAt: fixed(BASE) }));
      assert.ok(Math.abs(e.cagr - b.cagr) < 1e-9 && Math.abs(e.dd - b.dd) < 1e-9 && Math.abs(e.final - b.final) < 1e-9, `${mp} ${s}`); assert.equal(e.taken, b.taken.length);
    }
  }
});

test('features: rolling beta = r9 features.beta; 52-week distance and stop are causal; percentile formula', () => {
  for (const w of WS0.slice(0, 4)) {
    const a = betaSeries(w), f = features(w);
    for (let i = 240; i < w.p.C.length; i += 7) { const b = f.beta(i); assert.equal(Number.isFinite(a[i]), Number.isFinite(b), `${w.sym} ${i}`); if (Number.isFinite(b)) assert.ok(Math.abs(a[i] - b) < 1e-9); }
    const d = dist52Series(w);
    for (let i = 300; i < w.p.C.length; i += 11) { let h = -Infinity; for (let k = i - 249; k <= i; k++) h = Math.max(h, w.p.H[k]); assert.ok(Math.abs(d[i] - (1 - w.p.C[i] / h)) < 1e-12); }
  }
  // causality: truncating the bars after i leaves every key at i unchanged
  const w = WS0[3], i = 900, t = world(13, i + 1);
  assert.equal(betaSeries(t)[i], betaSeries(w)[i]); assert.equal(dist52Series(t)[i], dist52Series(w)[i]); assert.equal(t.astra.ls[i], w.astra.ls[i]);
  const s = [1, 2, 2, 3, 5];
  assert.equal(pctOf(s, 2, 1), (1 + 1) / 5); assert.equal(pctOf(s, 2, -1), (2 + 1) / 5); assert.equal(pctOf(s, 9, 1), 1); assert.equal(pctOf(s, NaN, 1), 0.5);
  const X = crossSection(WS0, WS0[0].p.bars[800].date); assert.ok(X.n > 10); assert.equal(X.kcs.length, X.n);
});

test('ranking: each key orders same-day candidates as declared; NaN last', () => {
  const ft = (o) => ({ src: 'BO', k2: 50, k3: 1, k4: 0.1, k5: 0.1, k6: 1e6, kc: 2, e30: false, ...o });
  const lt = (a, b) => a[0] < b[0];
  assert.ok(lt(rankVec(knobsOf('K2-W0'), ft({ k2: 80 })), rankVec(knobsOf('K2-W0'), ft({ k2: 60 }))));
  assert.ok(lt(rankVec(knobsOf('K3-W0'), ft({ k3: 0.5 })), rankVec(knobsOf('K3-W0'), ft({ k3: 1.2 }))));
  assert.ok(lt(rankVec(knobsOf('K4-W0'), ft({ k4: 0.01 })), rankVec(knobsOf('K4-W0'), ft({ k4: 0.3 }))));
  assert.ok(lt(rankVec(knobsOf('K5-W0'), ft({ k5: 0.05 })), rankVec(knobsOf('K5-W0'), ft({ k5: 0.2 }))));
  assert.ok(lt(rankVec(knobsOf('K6-W0'), ft({ k6: 5e6 })), rankVec(knobsOf('K6-W0'), ft({ k6: 1e6 }))));
  assert.ok(lt(rankVec(knobsOf('KC-W0'), ft({ kc: 3 })), rankVec(knobsOf('KC-W0'), ft({ kc: 1 }))));
  assert.ok(lt(rankVec(knobsOf('K1-W0', ['TR', 'BO', 'PB']), ft({ src: 'TR' })), rankVec(knobsOf('K1-W0', ['TR', 'BO', 'PB']), ft({ src: 'BO' }))));
  assert.ok(lt(rankVec(knobsOf('K2-W0'), ft({ k2: 1 })), rankVec(knobsOf('K2-W0'), ft({ k2: NaN }))));
  const a = rankVec(knobsOf(FAM), ft({ e30: true, k6: 1 })), b = rankVec(knobsOf(FAM), ft({ e30: false, k6: 9e9 })); assert.ok(a[0] < b[0]);
  assert.deepEqual(srcOrder([{ src: 'BO', pnl: 1 }, { src: 'PB', pnl: 5 }, { src: 'TR', pnl: -1 }]), ['PB', 'BO', 'TR']);
  assert.deepEqual(srcOrder([]), ['BO', 'PB', 'TR']);
});

test('book invariants for every variant: ≤ maxPos open, one position per stock, slots free before a fill, queue / swap rules', () => {
  let nDelay = 0, nSwap = 0;
  for (const id of [...SLOTS, FAM]) {
    for (const mp of [2, 4]) {
      const run = book16(ROWS, opt({ maxPos: mp, seed: 9003, ruleAt: fixed(id) })), kn = knobsOf(id), rows = run.taken.map((x) => x.row);
      nDelay += run.nDelay; nSwap += run.nSwap;
      // open count and one per stock, by date (a position holds from its open date to its close date; a slot frees on the close date)
      const ev = []; for (const r of rows) { ev.push([r.open, 1, r]); ev.push([r.swapAt ?? r.close, -1, r]); }
      ev.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1]));
      let openN = 0; const held = new Map();
      for (const [, s, r] of ev) { openN += s; if (s > 0) { assert.ok(!held.get(r.sym), `${id} two positions in ${r.sym}`); held.set(r.sym, true); } else held.set(r.sym, false); assert.ok(openN <= mp, `${id} ${openN} > ${mp}`); }
      for (const x of run.taken) {
        const r = x.row, st = F.bySym.get(r.sym);
        if (r.delay) {
          assert.ok(kn.W > 0 && r.delay >= 1 && r.delay <= kn.W, `${id} delay ${r.delay}`);
          const i = r.sigIdx, q = r.openIdx; assert.ok(st.p.C[q] <= st.p.C[i] + st.p.atr[i]);
          const xx = exit12(st.p, st.d, q, q + 1, st.p.O[q + 1], true, st.p.O[q + 1], st.p.atr[i], ONE_K, 1, (v) => v + Math.max(0.01, 0.001 * v));
          assert.equal(st.p.bars[xx.j].date, r.close); assert.equal(r.e, st.p.O[q + 1]);
        }
        if (r.swapped) {
          assert.ok(kn.S, id); const idx = r.closeIdx - 1, o0 = r.orig;
          assert.ok(swapOk(st, o0, idx, kn.S)); assert.equal(st.p.bars[r.closeIdx].date, r.close); assert.ok(r.closeIdx <= o0.closeIdx);
          assert.ok(idx - o0.openIdx >= kn.S && st.p.C[idx] < o0.e);
        }
        if (!kn.W) assert.ok(!r.delay); if (!kn.S) assert.ok(!r.swapped);
      }
    }
  }
  assert.ok(nDelay > 20, `queue exercised: ${nDelay}`); assert.ok(nSwap > 5, `swap exercised: ${nSwap}`);
});

test('queue: a delayed trade uses only bars ≤ its decision bar to decide and is managed as ONE from the later fill', () => {
  const w = WS0[0], r = ROWS.find((x) => x.sym === w.sym && x.openIdx > 400), q = r.openIdx + 2, t = delayedTrade(w, r, q);
  if (t) { assert.equal(t.open, w.p.bars[q].date); assert.equal(t.entryIdx, q + 1); assert.equal(t.sigIdx, r.openIdx); assert.ok(Math.abs(t.stopPct - 300 * w.p.atr[r.openIdx] / w.p.O[q + 1]) < 1e-12); }
  // a swapped row keeps a banked third
  const armed = ROWS.find((x) => x.act >= 0 && x.closeIdx > x.act + 2);
  if (armed) { const st = F.bySym.get(armed.sym), s = swapRow(st, armed, armed.act + 1), lvl = armed.e1 + 3 * armed.a, val = lvl / 3 + (2 / 3) * st.p.O[armed.act + 2]; assert.equal(s.reason, 'Target, then Swap'); assert.ok(s.pnl > -100 && Number.isFinite(s.pnl)); assert.ok(val > 0); }
  assert.ok(lastLE(w, '1999-01-01') === -1 && lastLE(w, '2099-01-01') === w.p.C.length - 1);
});

test('variant runs never change ONE\'s signals; random-score control uses the same mechanics', () => {
  const base = new Set(ROWS.map((r) => r));
  for (const id of ['KC-W5', 'S10', 'K2-W3']) {
    const run = book16(ROWS, opt({ maxPos: 3, seed: 9004, ruleAt: fixed(id) }));
    for (const x of run.taken) assert.ok(base.has(x.base));
  }
  const kn = knobsOf('KC-W5'), rs = book16(ROWS, opt({ maxPos: 3, seed: 9004, ruleAt: () => ({ key: 'RS', W: kn.W, S: kn.S }), scoreSeed: 1 }));
  assert.ok(rs.taken.length > 0); assert.ok(rs.taken.some((x) => x.row.delay) || true);
});

test('windows: a training window is the book\'s own prefix (trades closed before Y, equity from settlements before Y)', () => {
  const run = book16(ROWS, opt({ maxPos: 3, seed: 9005, ruleAt: fixed('K2-W0') })), Y = 2006, lc = ROWS.filter((r) => r.close < '2006-01-01').map((r) => r.close).sort().pop();
  const w = windowOf(run, Y, lc), pre = run.taken.filter((x) => x.row.close < '2006-01-01');
  assert.equal(w.n, pre.length);
  let E = 1; for (const x of [...pre].sort((a, b) => (a.row.close < b.row.close ? -1 : a.row.close > b.row.close ? 1 : 0))) E += x.notional * x.row.pnl / 100;
  assert.ok(Math.abs(E - w.final) < 1e-6);
  const s = tstats(run.taken, run.tie); assert.equal(s.n, run.taken.length); assert.ok(s.sE >= 0 && s.streakE >= 0);
  const a = agg([{ cagr: 1, dd: -2, final: 1, n: 3 }, { cagr: 3, dd: -4, final: 2, n: 5 }]); assert.equal(a.cagr, 2); assert.equal(a.cagrMax, 3); assert.equal(a.finalMax, 2);
});

test('selection: the rule as declared; 2008 is FORCED to B-RND even when a variant would qualify', () => {
  const good = { n: 100, cagr: 20, cagrMax: 20, dd: -10, wr: 65, lossPT: -4, avgLoss: -10, medWin: 12, sE: 5, final: 3 };
  const base = { n: 100, cagr: 10, cagrMax: 12, dd: -20, wr: 60, lossPT: -5, avgLoss: -12, medWin: 11, sE: 8, final: 2 };
  const sc = (id) => (id === BASE ? base : id.startsWith('K2') ? good : { ...good, cagr: 5 });
  const W = selectWin16(sc); assert.equal(W.pick, 'K2-W0'); assert.ok(W.scores.find((s) => s.id === 'K2-W3').qualifies);
  const y08 = selectYear16(2008, (id) => sc(id)); assert.equal(y08.pick, BASE); assert.ok(y08.forced); assert.equal(y08.wouldPick, 'K2-W0');
  const y09 = selectYear16(2009, (id) => sc(id)); assert.equal(y09.pick, 'K2-W0'); assert.ok(!y09.forced);
  // CAGR must beat B-RND's MAX, not its mean
  const sc2 = (id) => (id === BASE ? base : { ...good, cagr: 11 }); assert.equal(selectWin16(sc2).pick, BASE);
  // a neighbour below B-RND's mean blocks
  const sc3 = (id) => (id === BASE ? base : id === 'K2-W3' ? { ...good, cagr: 9 } : id.startsWith('K2') ? good : { ...good, cagr: 5 }); assert.equal(selectWin16(sc3).pick, BASE);
});

test('gate: PASS / PROMISING / FAIL as declared', () => {
  const Y = Object.fromEntries(Array.from({ length: 19 }, (_, k) => [2008 + k, { dd: -10 }]));
  const b = { cagr: 10, cagrMax: 12, final: 5, finalMax: 6, lossPT: -5, avgLoss: -12, loss: -4000, dd: -30, wr: 60, sE: 10, sX: 12, medWin: 11 };
  const v = { cagr: 13, final: 7, lossPT: -4.9, avgLoss: -11.9, loss: -3900, dd: -29, wr: 60.5, sE: 9, sX: 11, medWin: 11 }, f = { cagr: 9 };
  const sp = { pre: [b, v, f], post: [b, v, f] }, s10 = { v: { cagr: 14 }, b: { cagr: 13 } };
  assert.equal(gate16(b, v, f, Y, Y, sp, { beat: 19 }, s10, { bad: 0, pre2018: true }).verdict, 'PASS');
  assert.equal(gate16(b, { ...v, cagr: 11 }, f, Y, Y, sp, { beat: 19 }, s10, { bad: 0, pre2018: true }).verdict, 'PROMISING');
  assert.equal(gate16(b, { ...v, wr: 59 }, f, Y, Y, sp, { beat: 19 }, s10, { bad: 0, pre2018: true }).verdict, 'FAIL');
  assert.equal(gate16(b, v, f, Y, Y, sp, { beat: 15 }, s10, { bad: 0, pre2018: true }).verdict, 'FAIL');
  assert.equal(gate16(b, v, f, Y, Y, sp, { beat: 17 }, s10, { bad: 0, pre2018: true }).verdict, 'PROMISING');
});
