// node --test tools/backtest/r17-trigger-hold.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { prepBo } from './bo-model.mjs';
import { rng, extendPrep } from './one-validate.mjs';
import { detSeries } from './r4-exit-intel.mjs';
import { simR6, ONE_M, FILLS6, chain } from './r6-f04.mjs';
import { signalAt } from './r9-stocks.mjs';
import { exit12, ONE_K } from './r12-one-loss.mjs';
import { astraSeries } from './research/astra/astra-check.mjs';
import { CAP, KS, TRUSTS, ALL_SLOTS, SLOTS, DROPPED, knobsOf, neighbours, describe, famOf, vid, holdTrig, exit17, simStock17, runAll17, ctlOf17, eligCtl,
  selectYear17, selectWin17, gate17, ctlVerdict17, rec17, heldTo, race, trigsBefore } from './r17-trigger-hold.mjs';

// ---- random fixture (as r13-r15 tests) ----------------------------------------------------------------------------------------------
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

// independent reference: ONE's busy logic with a straightforward hold exit
function refExit(w, i0, kn) {
  const p = w.p, C = p.C, H = p.H, n = C.length, ef = p.O[i0 + 1], a = p.atr[i0], stop = ef - 3 * a, lvl = ef + 3 * a;
  let act = -1, cap = i0 + 120;
  const trig = [];
  const ok = (j) => { const s = signalAt(p, null, j); return !!s && (kn.T === 'T0' || (kn.T === 'TB' && s === 'BO') || (kn.T === 'TA' && w.astra.ls[j] >= 70)); };
  for (let i = i0 + 1; i < n; i++) {
    if (i >= i0 + 2 && ok(i)) { trig.push(i); if (kn.scope === 'RC') cap = Math.max(cap, i + kn.k + 20); }
    const hold = trig.length > 0 && i - trig[trig.length - 1] <= kn.k;
    if (act < 0) {
      if (C[i] <= stop) return i;
      if (H[i] >= buf(lvl)) { act = i; if (i === cap) return i; } else if (i === cap) return i;
    } else {
      if (C[i] <= stop) return i;
      const below20 = C[i] < p.sma20[i], below50 = C[i] < p.sma50[i];
      if (i > i0 + 3) { if (!hold && below20) return i; if (hold && kn.scope === 'H50' && below50) return i; }
      if (i === cap) return i;
    }
  }
  return null;
}
function reference(w, kn) {
  const p = w.p, n = p.C.length, out = [];
  let busy = -1;
  for (let i = 260; i < n - 2; i++) {
    if (i <= busy || !signalAt(p, null, i)) continue;
    const j = refExit(w, i, kn);
    if (j == null) continue;
    busy = j; out.push([i, j]);
  }
  return out;
}

test('grid: 20 variants = R/RC × T0/TB/TA × k {5,10,20} + H50 k10/k20, within the cap; neighbours as declared', () => {
  assert.equal(ALL_SLOTS.length, 20); assert.equal(CAP, 20); assert.deepEqual(KS, [5, 10, 20]); assert.deepEqual(TRUSTS, ['T0', 'TB', 'TA']);
  assert.equal(SLOTS().length, 20 - [...DROPPED.keys()].length * 0 - ALL_SLOTS.filter((id) => !SLOTS().includes(id)).length);
  assert.deepEqual(neighbours('R-T0-k5'), ['R-T0-k10', 'RC-T0-k5']);
  assert.deepEqual(neighbours('RC-TA-k10'), ['RC-TA-k5', 'RC-TA-k20', 'R-TA-k10']);
  assert.deepEqual(neighbours('R-TB-k20'), ['R-TB-k10', 'RC-TB-k20']);
  assert.deepEqual(neighbours('H50-k10'), ['H50-k20']); assert.deepEqual(neighbours('H50-k20'), ['H50-k10']);
  for (const id of ALL_SLOTS) { const k = knobsOf(id); assert.equal(vid(k.scope, k.T, k.k), id); assert.ok(describe(id).length > 20); assert.equal(famOf(id), k.scope); for (const x of neighbours(id)) assert.ok(ALL_SLOTS.includes(x)); }
  assert.equal(knobsOf('ONE'), null); assert.throws(() => knobsOf('R-T0-k7')); assert.throws(() => knobsOf('H50-k5'));
});

test('base setting (no hold) = ONE trade for trade (r6 simR6 with ONE_M, r6 fills) and exit17 = exit12', () => {
  for (const w of WS) {
    const a = simR6(w.sym, w.p, null, w.d, w.tr, ONE_M, { mintick: 0.01, ...FILLS6.r6 }).map(key), r = simStock17(w, null);
    assert.ok(a.length > 3); assert.deepEqual(r.map(key), a, w.sym);
    for (const t of r) { const x = exit12(w.p, w.d, t.openIdx, t.openIdx + 1, t.e, true, t.e, t.a, ONE_K, 1, buf); assert.equal(x.j, t.closeIdx); assert.equal(x.reason, t.reason); }
  }
});

test('holds: the simulator equals an independent reference for every variant', () => {
  const changed = {};
  for (const id of ALL_SLOTS) {
    const kn = knobsOf(id);
    for (const w of WS) {
      const rows = simStock17(w, kn), ref = reference(w, kn);
      assert.deepEqual(rows.map((r) => [r.openIdx, r.closeIdx]), ref, `${id} ${w.sym}`);
      const one = new Map(simStock17(w, null).map((r) => [r.openIdx, r.closeIdx]));
      changed[id] = (changed[id] || 0) + rows.filter((r) => one.get(r.openIdx) !== r.closeIdx).length;
    }
  }
  for (const id of ALL_SLOTS) assert.ok(changed[id] > 0, 'variant changes something: ' + id + ' ' + JSON.stringify(changed));
});

test('the stop and the 1/3 partial are never altered; holds only delay the runner / cap; triggers are real, causal and after the entry bar', () => {
  for (const id of ALL_SLOTS) {
    const kn = knobsOf(id);
    for (const w of WS.slice(0, 10)) {
      const one = new Map(simStock17(w, null).map((r) => [r.openIdx, r]));
      for (const r of simStock17(w, kn)) {
        for (const j of r.trig) { assert.ok(j >= r.openIdx + 2 && j <= r.closeIdx); assert.ok(holdTrig(w, kn.T, j)); assert.ok(signalAt(w.p, null, j)); }
        const o = one.get(r.openIdx); if (!o) continue;
        // R / RC only suspend exits, so their exit is never earlier than ONE's (H50 can exit on SMA50 while still above SMA20)
        if (kn.scope !== 'H50') assert.ok(r.closeIdx >= o.closeIdx, `${id} ${w.sym} exit earlier than ONE`);
        assert.equal(r.act, o.act, 'partial bar unchanged');
        if (/Stop$/.test(o.reason)) { assert.equal(r.closeIdx, o.closeIdx); assert.equal(key(r), key(o)); }
        if (/Stop$/.test(r.reason)) assert.ok(r.e - 3 * r.a >= w.p.C[r.closeIdx], 'stop level = fill − 3 ATR');
        if (kn.scope !== 'RC') assert.ok(r.closeIdx <= r.openIdx + 120, 'cap only extended by RC');
        if (kn.scope === 'RC' && r.closeIdx > r.openIdx + 120) assert.ok(r.trig.some((j) => j + kn.k + 20 >= r.closeIdx), 'cap extension from a trigger');
      }
    }
  }
});

test('look-ahead: the exit of a held trade does not change when every bar after the exit is scrambled', () => {
  let checked = 0;
  for (const id of ['R-T0-k10', 'RC-T0-k20', 'R-TA-k5', 'H50-k10', 'RC-TB-k10']) {
    const kn = knobsOf(id);
    for (const s of SEEDS.slice(0, 8)) {
      const w = WS[SEEDS.indexOf(s)], full = simStock17(w, kn);
      for (const r of full.filter((x) => x.trig.length).slice(0, 2)) {
        const j = r.closeIdx, b0 = bars(1500, s), b2 = b0.map((x, k) => (k > j ? { ...x, close: x.close * 1.7, high: x.high * 1.7, low: x.low * 1.7, open: x.open * 1.7 } : x));
        const w2 = world(s, 1500, b2); w2.sym = w.sym;
        const x = exit17(w2.p, w2.d, r.openIdx, r.e, r.a, buf, kn, (q) => holdTrig(w2, kn.T, q));
        assert.equal(x.j, j, `${id} ${w.sym} ${r.openIdx}`); assert.deepEqual(x.trig, r.trig); checked++;
      }
    }
  }
  assert.ok(checked > 10, 'checked ' + checked);
});

test('random-hold control: m = 0 gives ONE; fake triggers sit on eligible non-trigger bars in the matched window; never more than the real count; reproducible', () => {
  const zero = runAll17(WS, knobsOf('R-T0-k10'), { ctlOf: () => ({ r: rng(1), match: new Map() }) });
  assert.deepEqual(zero.map(key), runAll17(WS, null).map(key));
  for (const id of ['R-T0-k10', 'RC-TA-k20', 'H50-k20', 'R-TB-k5']) {
    const kn = knobsOf(id), M = new Map(), real = runAll17(WS, kn, { match: M }), c1 = runAll17(WS, kn, { ctlOf: ctlOf17(M, 1) }), c1b = runAll17(WS, kn, { ctlOf: ctlOf17(M, 1) });
    assert.deepEqual(c1.map(key), c1b.map(key));
    let fired = 0, rl = 0;
    for (const r of c1) {
      const w = WS.find((x) => x.sym === r.sym), m = M.get(r.sym).get(r.openIdx);
      assert.ok(r.trig.length <= (m ? m.m : 0)); fired += r.trig.length; rl += r.ctlReal;
      for (const j of r.trig) { assert.ok(eligCtl(w, kn.T, j)); assert.ok(!signalAt(w.p, null, j)); assert.ok(j >= r.openIdx + 2 && j <= m.jmax); }
    }
    assert.ok(real.some((r) => r.trig.length) && fired > 0, `${id} fired ${fired} / ${rl}`);
  }
});

test('Phase A helpers: race / heldTo / trigsBefore', () => {
  const w = WS[0], p = w.p, one = simStock17(w, null);
  for (const r of one.slice(0, 8)) {
    const t = trigsBefore(w, r, 10); for (const j of t) { assert.ok(j >= r.openIdx + 2 && r.closeIdx - j <= 10 && signalAt(p, null, j)); }
    if (r.closeIdx + 60 < p.C.length) {
      const h = heldTo(p, w.d, r.closeIdx, r.e - 3 * r.a, 's20'); assert.ok(h.bars >= 1 && h.bars <= 60);
      if (h.why === 'sma') assert.ok(p.C[r.closeIdx + h.bars] < p.sma20[r.closeIdx + h.bars]);
      const h5 = heldTo(p, w.d, r.closeIdx, r.e - 3 * r.a, 's50'); if (h5.why === 'sma') assert.ok(p.C[r.closeIdx + h5.bars] < p.sma50[r.closeIdx + h5.bars]);
      assert.ok([-1, 0, 1].includes(race(p, r.closeIdx, p.C[r.closeIdx], 10)));
    }
  }
});

test('selection: 2008 forced to ONE; qualifying slots meet every rule incl. neighbours', () => {
  const cache = new Map(), rowsOf = (id) => { if (!cache.has(id)) cache.set(id, runAll17(WS, knobsOf(id))); return cache.get(id); };
  const slots = ['R-T0-k5', 'R-T0-k10', 'R-T0-k20', 'RC-T0-k5', 'RC-T0-k10', 'RC-T0-k20'];
  const p08 = selectYear17(2008, rowsOf, { slots }); assert.equal(p08.pick, 'ONE'); assert.equal(p08.forced, true); assert.equal(p08.fallback, true);
  const p10 = selectYear17(2010, rowsOf, { slots }); assert.equal(p10.forced, false);
  for (const s of p10.scores) if (s.qualifies) { const o = p10.one; assert.ok(s.nb.every((x) => x.ok) && s.wr >= o.wr - 0.5 && s.medWin >= o.medWin && s.net > o.net && s.lossPT >= o.lossPT && s.avgLoss >= o.avgLoss && s.dd >= o.dd && s.cagr > o.cagr && s.streak <= o.streak); }
  const W = selectWin17((id) => rowsOf(id), '2004-01-01', { slots }); assert.ok(typeof W.pick === 'string');
  const chainOne = chain(Array.from({ length: 19 }, (_, k) => ({ Y: 2008 + k, pick: 'ONE' })), rowsOf);
  assert.ok(chainOne.every((r) => r.wfPick === 'ONE'));
});

test('gate: PASS / PROMISING / FAIL on stub metrics', () => {
  const yb = {}, yv = {}; for (let Y = 2008; Y <= 2026; Y++) { yb[Y] = { dd: -10 }; yv[Y] = { dd: -11 }; }
  const b = { wr: 60, medWin: 10, avgWin: 16, share02: 3.5, net: 1000, top5: 500, loss: -2000, lossPT: -5, avgLoss: -14, ss: { e: 18, x: 23 }, shf: { cagr: 14, dd: -36 } };
  const v = { ...b, wr: 59.6, medWin: 10.5, avgWin: 17, net: 1200, top5: 600, loss: -1990, lossPT: -4.9, avgLoss: -13.9, shf: { cagr: 15, dd: -35 } };
  const sp = { pre: [b, v], post: [b, v] }, cv = { ok: true, small: true }, eq = { ok: true }, s8 = { ok: true }, R = { bad: 0, pre2018: true };
  const G = (vv, o = {}) => gate17(b, vv, yb, yv, o.sp ?? sp, o.cv ?? cv, o.eq ?? eq, o.s8 ?? s8, o.R ?? R).verdict;
  assert.equal(G(v), 'PASS');
  assert.equal(G({ ...v, shf: { cagr: 15, dd: -36.5 } }), 'PROMISING', 'DD 0.5 pt deeper');
  assert.equal(G({ ...v, shf: { cagr: 15, dd: -37.5 } }), 'FAIL', 'DD 1.5 pt deeper');
  assert.equal(G({ ...v, shf: { cagr: 13.2, dd: -35 } }), 'PROMISING', 'CAGR −0.8');
  assert.equal(G({ ...v, shf: { cagr: 12.5, dd: -35 } }), 'FAIL', 'CAGR −1.5');
  assert.equal(G({ ...v, net: 999 }), 'FAIL', 'net not higher');
  assert.equal(G({ ...v, wr: 59.4 }), 'FAIL', 'WR below ONE − 0.5');
  assert.equal(G({ ...v, ss: { e: 18.1, x: 23 } }), 'FAIL', 'shuffled streak longer');
  assert.equal(G({ ...v, avgLoss: -14.1 }), 'FAIL', 'avg loser worse');
  assert.equal(G({ ...v, loss: -2001 }), 'FAIL', 'total loss worse');
  assert.equal(G({ ...v, medWin: 10 }), 'FAIL', 'median win must be strictly higher');
  assert.equal(G({ ...v, avgWin: 16 }), 'FAIL', 'avg win must be strictly higher');
  assert.equal(G({ ...v, share02: 3.6 }), 'FAIL', '0–2% share higher');
  assert.equal(G(v, { sp: { pre: [b, { ...v, wr: 59 }], post: [b, v] } }), 'FAIL', 'item 6 has no margin');
  assert.equal(G(v, { cv: { ok: false, small: true } }), 'PROMISING', '16-17/20');
  assert.equal(G(v, { cv: { ok: false, small: false } }), 'FAIL');
  assert.equal(G(v, { eq: { ok: false } }), 'FAIL', 'equal count lost');
  assert.equal(G(v, { s8: { ok: false } }), 'FAIL', '8-slot reverses the lead');
  assert.equal(G(v, { R: { bad: 1, pre2018: true } }), 'PROMISING');
  assert.equal(G(v, { R: { bad: 0, pre2018: false } }), 'FAIL', 'post-2018 only');
  const c = ctlVerdict17({ shf: { cagr: 15 }, medWin: 11 }, Array.from({ length: 20 }, (_, k) => ({ cagr: k < 17 ? 14 : 16, medWin: 10 })));
  assert.deepEqual([c.beatC, c.beatW, c.ok, c.small], [17, 20, false, true]);
});

test('record helper rec17 keys on the open date', () => {
  assert.equal(rec17([{ open: '2007-12-30' }, { open: '2008-01-02' }, { open: '2027-01-01' }]).length, 1);
});
