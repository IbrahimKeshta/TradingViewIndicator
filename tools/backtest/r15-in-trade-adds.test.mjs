// node --test tools/backtest/r15-in-trade-adds.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { prepBo } from './bo-model.mjs';
import { rng, extendPrep } from './one-validate.mjs';
import { detSeries } from './r4-exit-intel.mjs';
import { simR6, ONE_M, FILLS6, chain } from './r6-f04.mjs';
import { signalAt } from './r9-stocks.mjs';
import { exit12, ONE_K, eqSim12 } from './r12-one-loss.mjs';
import { astraSeries } from './research/astra/astra-check.mjs';
import { CAP, XS, NS, TS, ALL_SLOTS, SLOTS, DROPPED, knobsOf, neighbours, describe, famOf, vid, trustOk, barOk, sigOf, simStock15, runAll15, coinOf15, phaseAEvents,
  chain15, canon, eqSim15, selectYear15, selectWin15, gate15, ctlVerdict15, rec15, addLegs, baseLegs } from './r15-in-trade-adds.mjs';

// ---- random fixture (as r13 / r14 tests) ----------------------------------------------------------------------------------------------
function bars(n = 1500, seed = 3) {
  const r = rng(seed), out = [];
  let t = Date.UTC(2004, 0, 1) / 1000, c = 10;
  for (let i = 0; i < n; i++) {
    const o = c; c = Math.max(0.5, c * (1 + (i < 300 ? 0.002 * Math.sin(i / 3) : 0.03 * (r() - 0.47))));
    out.push({ time: t, date: new Date(t * 1000).toISOString().slice(0, 10), open: o * (1 + 0.004 * (r() - 0.5)), high: Math.max(o, c) * (1 + 0.01 * r()), low: Math.min(o, c) * (1 - 0.01 * r()), close: c, volume: 1000 * (1 + 3 * r()) });
    t += 86400 * 2;
  }
  return out;
}
function world(seed, n = 1500, b0 = null) {
  const b = b0 ?? bars(n, seed), p = extendPrep(prepBo(b)), d = detSeries(p, []), m = p.C.length;
  const tr = { up: new Uint8Array(m), br: new Float64Array(m).fill(50) };
  return { sym: 'S' + seed, p, ict: null, d, tr, mintick: 0.01, liq: false, bars: p.bars, valid: () => true, astra: astraSeries(p.bars) };
}
const SEEDS = [3, 5, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89];
const WS = SEEDS.map((s) => world(s));
const key = (r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(9)}`;
const buf = (x) => x + Math.max(0.01, 0.001 * x);

// independent reference: ONE base, adds by a direct scan, busy = latest leg exit
function reference(w, kn) {
  const p = w.p, n = p.C.length, out = [];
  let busy = -1;
  for (let i = 260; i < n - 2; i++) {
    if (i <= busy || !signalAt(p, null, i)) continue;
    const x = exit12(p, w.d, i, i + 1, p.O[i + 1], true, p.O[i + 1], p.atr[i], ONE_K, 1, buf);
    if (!x) continue;
    busy = x.j; out.push(['B', i, x.j]);
    if (!kn) continue;
    const ends = [];
    for (let q = i + kn.X; q < x.j && q < n - 2; q++) {
      if (!signalAt(p, null, q)) continue;
      if (ends.filter((e) => e >= q).length >= kn.N) continue;
      let ok = true;
      if (kn.T === 'T1') ok = x.act >= 0 && x.act <= q;
      if (kn.T === 'T2') ok = p.C[q] >= p.O[i + 1] + p.atr[i];
      if (kn.T === 'T3') ok = w.astra.ls[q] >= 70;
      if (kn.T === 'T4') ok = p.C[q] - 3 * p.atr[q] >= p.O[i + 1];
      if (!ok) continue;
      const xa = exit12(p, w.d, q, q + 1, p.O[q + 1], true, p.O[q + 1], p.atr[q], ONE_K, 1, buf);
      if (!xa) { ends.push(Infinity); busy = n; continue; }
      ends.push(xa.j); busy = Math.max(busy, xa.j); out.push(['A', q, xa.j]);
    }
  }
  return out;
}

test('grid: 30 slots = X {5,10,20} × T0–T4 × N {1,2}, within the cap; neighbours as declared', () => {
  assert.equal(ALL_SLOTS.length, 30); assert.ok(ALL_SLOTS.length <= CAP); assert.deepEqual(XS, [5, 10, 20]); assert.deepEqual(NS, [1, 2]); assert.equal(TS.length, 5);
  assert.equal(SLOTS().length, 30 - 6 * DROPPED.size);
  assert.deepEqual(neighbours('X5-T1-N1'), ['X10-T1-N1', 'X5-T1-N2']);
  assert.deepEqual(neighbours('X10-T3-N2'), ['X5-T3-N2', 'X20-T3-N2', 'X10-T3-N1']);
  assert.deepEqual(neighbours('X20-T0-N1'), ['X10-T0-N1', 'X20-T0-N2']);
  for (const id of ALL_SLOTS) { assert.equal(vid(knobsOf(id).X, knobsOf(id).T, knobsOf(id).N), id); assert.ok(describe(id).length > 20); assert.equal(famOf(id), knobsOf(id).T); for (const x of neighbours(id)) assert.ok(ALL_SLOTS.includes(x)); }
  assert.equal(knobsOf('ONE'), null); assert.throws(() => knobsOf('X7-T0-N1'));
});

test('base setting (no adds) = ONE trade for trade (r6 simR6 with ONE_M, r6 fills); every row is a base leg', () => {
  for (const w of WS) {
    const a = simR6(w.sym, w.p, null, w.d, w.tr, ONE_M, { mintick: 0.01, ...FILLS6.r6 }).map(key), r = simStock15(w, null);
    assert.ok(a.length > 3); assert.deepEqual(r.map(key), a, w.sym); assert.ok(r.every((x) => x.leg === 'base'));
  }
});

test('adds: the simulator equals an independent reference for every slot (busy = latest leg exit; N counts open adds)', () => {
  let adds = 0; const perT = {};
  for (const id of ALL_SLOTS) {
    const kn = knobsOf(id);
    for (const w of WS) {
      const rows = simStock15(w, kn), ref = reference(w, kn);
      assert.deepEqual(rows.map((r) => [r.leg === 'add' ? 'A' : 'B', r.openIdx, r.closeIdx]), ref, `${id} ${w.sym}`);
      const a = rows.filter((r) => r.leg === 'add'); adds += a.length; perT[kn.T] = (perT[kn.T] || 0) + a.length;
    }
  }
  assert.ok(adds > 0); for (const t of TS) assert.ok(perT[t] > 0, 'trust adds something: ' + t + ' ' + JSON.stringify(perT));
});

test('add legs: real signalAt bars inside an open base window, q − i ≥ X, < N open, trust true, own fill/ATR; base unchanged by its adds', () => {
  for (const id of ['X5-T0-N2', 'X10-T1-N1', 'X5-T4-N2', 'X20-T3-N1', 'X5-T2-N1']) {
    const kn = knobsOf(id);
    for (const w of WS) {
      const rows = simStock15(w, kn), bases = new Map(rows.filter((r) => r.leg === 'base').map((r) => [r.grp, r]));
      for (const a of rows.filter((r) => r.leg === 'add')) {
        const b = bases.get(a.grp);
        assert.ok(signalAt(w.p, null, a.openIdx), 'trigger bar'); assert.ok(a.openIdx - b.openIdx >= kn.X && a.openIdx < b.closeIdx, 'inside the window');
        assert.equal(a.k, a.openIdx - b.openIdx); assert.equal(a.e, w.p.O[a.openIdx + 1]); assert.equal(a.a, w.p.atr[a.openIdx]);
        assert.ok(trustOk(w, kn.T, { i: b.openIdx, ef: b.e, a: b.a, act: b.act }, a.openIdx));
        const open = rows.filter((r) => r.leg === 'add' && r.grp === a.grp && r.openIdx < a.openIdx && r.closeIdx >= a.openIdx).length;
        assert.ok(open < kn.N, 'N limit');
      }
      // every base leg is a ONE trade computed exactly as ONE would (same exit from the same signal)
      const one = new Map(simStock15(w, null).map((r) => [r.openIdx, key(r)]));
      for (const b of bases.values()) if (one.has(b.openIdx)) assert.equal(key(b), one.get(b.openIdx));
    }
  }
});

test('look-ahead: trust and add decisions on bar q do not change when every bar after q is scrambled', () => {
  let checked = 0;
  for (const id of ['X5-T0-N1', 'X5-T1-N2', 'X10-T2-N1', 'X5-T3-N1', 'X5-T4-N2']) {
    const kn = knobsOf(id);
    for (const s of SEEDS.slice(0, 8)) {
      const w = WS[SEEDS.indexOf(s)], full = simStock15(w, kn);
      for (const a of full.filter((r) => r.leg === 'add').slice(0, 3)) {
        const q = a.openIdx, b0 = bars(1500, s), b2 = b0.map((x, k) => (k > q + 1 ? { ...x, close: x.close * 0.3, high: x.high * 0.3, low: x.low * 0.3, open: x.open * 0.3 } : x));
        const w2 = world(s, 1500, b2); w2.sym = w.sym;
        const base = full.find((r) => r.leg === 'base' && r.grp === a.grp), bb = { i: base.openIdx, ef: base.e, a: base.a, act: base.act >= 0 && base.act <= q ? base.act : -1 };
        assert.equal(trustOk(w2, kn.T, bb, q), true, `${id} trust at ${q}`); assert.ok(signalAt(w2.p, null, q)); checked++;
      }
    }
  }
  assert.ok(checked > 10, 'checked ' + checked);
});

test('validity: an invalid base drops its whole group; an invalid add alone', () => {
  const w = { ...WS[0] }, kn = knobsOf('X5-T0-N2'), all = simStock15(w, kn), b = all.find((r) => r.leg === 'base' && all.some((a) => a.leg === 'add' && a.grp === r.grp));
  assert.ok(b);
  w.valid = (r) => !(r.leg === 'base' && r.grp === b.grp); const out = runAll15([w], kn);
  assert.ok(!out.some((r) => r.grp === b.grp)); assert.equal(out.length, all.filter((r) => r.grp !== b.grp).length);
  const a1 = all.find((r) => r.leg === 'add'); w.valid = (r) => r !== undefined && !(r.leg === 'add' && r.openIdx === a1.openIdx && r.grp === a1.grp);
  assert.equal(runAll15([w], kn).length, all.length - 1);
});

test('random-add control: coin p = 0 gives the base-only run; adds sit on non-trigger, state-matched bars; reproducible; count near the variant', () => {
  const kn = knobsOf('X5-T0-N1'), zero = runAll15(WS, kn, { coinOf: () => ({ r: rng(1), p: 0 }) });
  assert.ok(zero.every((r) => r.leg === 'base')); assert.deepEqual(zero.map(key), runAll15(WS, null).map(key));
  for (const id of ['X5-T0-N1', 'X10-T2-N2', 'X5-T3-N1']) {
    const k = knobsOf(id), T = new Map(), real = runAll15(WS, k, { tally: T }), c1 = runAll15(WS, k, { coinOf: coinOf15(T, 1) }), c1b = runAll15(WS, k, { coinOf: coinOf15(T, 1) });
    assert.deepEqual(c1.map(key), c1b.map(key));
    const bases = new Map(c1.filter((r) => r.leg === 'base').map((r) => [r.grp, r]));
    for (const a of addLegs(c1)) {
      const w = WS.find((x) => x.sym === a.sym), b = bases.get(a.grp);
      assert.equal(a.src, 'RND'); assert.ok(!signalAt(w.p, null, a.openIdx)); assert.ok(barOk(w.p, a.openIdx)); assert.ok(a.openIdx - b.openIdx >= k.X && a.openIdx < b.closeIdx);
      assert.ok(trustOk(w, k.T, { i: b.openIdx, ef: b.e, a: b.a, act: b.act }, a.openIdx));
    }
    let n = 0; for (let s = 1; s <= 10; s++) n += addLegs(runAll15(WS, k, { coinOf: coinOf15(T, s) })).length;
    const ra = addLegs(real).length; assert.ok(ra > 0 && Math.abs(n / 10 - ra) / ra < 0.35, `${id} control adds ${n / 10} vs ${ra}`);
  }
});

test('Phase A events: every trigger inside an open valid ONE base, independent ONE trades', () => {
  let n = 0;
  for (const w of WS) {
    const ev = phaseAEvents(w), one = simStock15(w, null);
    for (const e of ev) { const b = one.find((r) => r.grp === e.grp); assert.ok(b && e.openIdx > b.openIdx && e.openIdx < b.closeIdx); assert.ok(signalAt(w.p, null, e.openIdx)); assert.equal(e.k, e.openIdx - b.openIdx); n++; }
    const kn = knobsOf('X5-T0-N2'); for (const a of addLegs(simStock15(w, kn))) if (one.some((r) => r.grp === a.grp)) assert.ok(ev.some((e) => e.openIdx === a.openIdx && e.grp === a.grp && key(e) === key(a)));
  }
  assert.ok(n > 0);
});

test('chain15: all-ONE picks equal r6 chain; a base is skipped while an earlier record leg of the stock is open; adds follow their base', () => {
  const one = runAll15(WS, null), P = Array.from({ length: 19 }, (_, k) => ({ Y: 2008 + k, pick: 'ONE' }));
  assert.deepEqual(chain15(P, () => one).map(key), chain(P, () => one).map(key));
  const rows = runAll15(WS, knobsOf('X5-T0-N2')), cache = { ONE: one, V: rows };
  const P2 = [2008, 2009, 2010, 2011].map((Y, k) => ({ Y, pick: k % 2 ? 'V' : 'ONE' })), rec = chain15(P2, (id) => cache[id]);
  const last = new Map();
  for (const r of [...rec].sort((a, b) => a.t - b.t)) if (r.leg !== 'add') { const lc = last.get(r.sym); assert.ok(!lc || r.open > lc); const legs = rec.filter((x) => x.grp === r.grp && x.wfPick === r.wfPick); last.set(r.sym, legs.reduce((m, x) => (x.close > m ? x.close : m), r.close)); }
  for (const a of addLegs(rec)) assert.ok(rec.some((b) => b.leg === 'base' && b.grp === a.grp));
});

test('eqSim15 has the same equity path as r12 eqSim12 (any tie order); leg statistics', () => {
  const rows = rec15(runAll15(WS, knobsOf('X5-T0-N2'))).filter((r) => r.open >= '2005-01-01');
  for (const s of [null, 1, 2]) {
    const a = eqSim12(rows, { risk: 0.01, maxPos: 10, noLev: true, from: '2005-01-01', rand: s ? rng(9000 + s) : null }), b = eqSim15(rows, { from: '2005-01-01', rand: s ? rng(9000 + s) : null });
    assert.equal(b.cagr, a.cagr); assert.equal(b.dd, a.dd); assert.equal(b.taken, a.taken);
    assert.ok(b.maxLegs >= 1 && b.ddMulti <= b.ddEv);
  }
});

test('selection: 2008 forced to ONE; qualifying slots meet every rule incl. neighbours', () => {
  const cache = new Map(), rowsOf = (id) => { if (!cache.has(id)) cache.set(id, runAll15(WS, knobsOf(id))); return cache.get(id); };
  const slots = ['X5-T0-N1', 'X10-T0-N1', 'X20-T0-N1', 'X5-T0-N2', 'X10-T0-N2', 'X20-T0-N2'];
  const p08 = selectYear15(2008, rowsOf, { slots }); assert.equal(p08.pick, 'ONE'); assert.equal(p08.forced, true); assert.equal(p08.fallback, true);
  const p10 = selectYear15(2010, rowsOf, { slots }); assert.equal(p10.forced, false);
  for (const s of p10.scores) if (s.qualifies) { const o = p10.one; assert.ok(s.nb.every((x) => x.ok) && s.wr >= o.wr - 0.5 && s.net > o.net && s.lossPT >= o.lossPT && s.avgLoss >= o.avgLoss && s.netPT >= o.netPT - 0.25 && s.dd >= o.dd && s.cagr > o.cagr && s.streak <= o.streak); }
  const W = selectWin15((id) => rowsOf(id), '2004-01-01', { slots }); assert.ok(typeof W.pick === 'string');
});

test('gate: PASS / PROMISING / FAIL on stub metrics', () => {
  const yb = {}, yv = {}; for (let Y = 2008; Y <= 2026; Y++) { yb[Y] = { dd: -10 }; yv[Y] = { dd: -11 }; }
  const b = { wr: 60, medWin: 10, net: 1000, top5: 500, lossPT: -5, avgLoss: -14, ss: { e: 18, x: 23 }, shf: { cagr: 14, dd: -36 } };
  const v = { ...b, wr: 59.6, medWin: 9.6, net: 1200, top5: 600, lossPT: -4.9, avgLoss: -13.9, shf: { cagr: 15, dd: -35 } }, a = { n: 100, wr: 58, lossPT: -5.4 };
  const sp = { pre: [b, v, a], post: [b, v, a] }, cv = { ok: true, small: true }, eq = { ok: true }, R = { bad: 0, pre2018: true };
  assert.equal(gate15(b, v, a, yb, yv, sp, cv, eq, R).verdict, 'PASS');
  assert.equal(gate15(b, { ...v, shf: { cagr: 15, dd: -36.5 } }, a, yb, yv, sp, cv, eq, R).verdict, 'PROMISING', 'DD 0.5 pt deeper');
  assert.equal(gate15(b, { ...v, shf: { cagr: 15, dd: -37.5 } }, a, yb, yv, sp, cv, eq, R).verdict, 'FAIL', 'DD 1.5 pt deeper');
  assert.equal(gate15(b, { ...v, shf: { cagr: 13.2, dd: -35 } }, a, yb, yv, sp, cv, eq, R).verdict, 'PROMISING', 'CAGR −0.8');
  assert.equal(gate15(b, { ...v, shf: { cagr: 12.5, dd: -35 } }, a, yb, yv, sp, cv, eq, R).verdict, 'FAIL', 'CAGR −1.5');
  assert.equal(gate15(b, { ...v, net: 999 }, a, yb, yv, sp, cv, eq, R).verdict, 'FAIL', 'net not higher and CAGR margin needs both net lines');
  assert.equal(gate15(b, { ...v, wr: 59.4 }, a, yb, yv, sp, cv, eq, R).verdict, 'FAIL', 'WR below ONE − 0.5');
  assert.equal(gate15(b, { ...v, ss: { e: 18.1, x: 23 } }, a, yb, yv, sp, cv, eq, R).verdict, 'FAIL', 'shuffled streak longer');
  assert.equal(gate15(b, { ...v, avgLoss: -14.1 }, a, yb, yv, sp, cv, eq, R).verdict, 'FAIL', 'avg loser worse');
  assert.equal(gate15(b, v, { ...a, wr: 56.9 }, yb, yv, sp, cv, eq, R).verdict, 'FAIL', 'add-leg WR below ONE − 3');
  assert.equal(gate15(b, v, { ...a, lossPT: -5.6 }, yb, yv, sp, cv, eq, R).verdict, 'FAIL', 'add-leg loss/trade worse than ONE − 0.5');
  assert.equal(gate15(b, v, a, yb, yv, { pre: [b, { ...v, wr: 59 }, a], post: [b, v, a] }, cv, eq, R).verdict, 'FAIL', 'item 5 has no margin');
  assert.equal(gate15(b, v, a, yb, yv, sp, { ok: false, small: true }, eq, R).verdict, 'PROMISING', '16-17/20');
  assert.equal(gate15(b, v, a, yb, yv, sp, { ok: false, small: false }, eq, R).verdict, 'FAIL');
  assert.equal(gate15(b, v, a, yb, yv, sp, cv, { ok: false }, R).verdict, 'FAIL', 'equal count lost');
  assert.equal(gate15(b, v, a, yb, yv, sp, cv, eq, { bad: 1, pre2018: true }).verdict, 'PROMISING');
  assert.equal(gate15(b, v, a, yb, yv, sp, cv, eq, { bad: 0, pre2018: false }).verdict, 'FAIL', 'post-2018 only');
  const c = ctlVerdict15({ shf: { cagr: 15 } }, { netPT: 3 }, Array.from({ length: 20 }, (_, k) => ({ cagr: k < 17 ? 14 : 16, addNetPT: 2 })));
  assert.deepEqual([c.beatC, c.beatA, c.ok, c.small], [17, 20, false, true]);
});

test('record helpers: rec15 keys on the base open; base / add views; canon restores the engine order', () => {
  const rows = [{ leg: 'base', open: '2007-12-30', baseOpen: '2007-12-30' }, { leg: 'add', open: '2008-01-05', baseOpen: '2007-12-30' }, { leg: 'base', open: '2008-02-01' }];
  assert.equal(rec15(rows).length, 1); assert.equal(baseLegs(rows).length, 2); assert.equal(addLegs(rows).length, 1);
  assert.equal(sigOf(WS[0]).length, WS[0].p.C.length);
  const idx = new Map(WS.map((s, k) => [s.sym, k]));
  for (const kn of [null, knobsOf('X5-T0-N2')]) {
    const r = runAll15(WS, kn), shuffled = [...r].sort((a, b) => a.t - b.t || (a.sym < b.sym ? 1 : -1));
    assert.deepEqual(canon(shuffled, idx).map(key), r.map(key));
  }
});
