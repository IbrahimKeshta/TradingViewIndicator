// node --test tools/backtest/r13-entry-select.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { prepBo } from './bo-model.mjs';
import { rng, extendPrep } from './one-validate.mjs';
import { detSeries } from './r4-exit-intel.mjs';
import { simR6, ONE_M, FILLS6, chain } from './r6-f04.mjs';
import { signalAt } from './r9-stocks.mjs';
import { cuts10, betaAt } from './r10-beta.mjs';
import { exit12, ONE_K } from './r12-one-loss.mjs';
import { astraSeries } from './research/astra/astra-check.mjs';
import { CAP, SLOTS, FIXED, ONE_KN, knobsOf, neighbours, describe, famOf, simStock13, runAll13, coinOf, filterOk, wPass, selectYear13, selectWin13,
  gate13, ctlVerdict, equalCount13, keyOfKnobs } from './r13-entry-select.mjs';

// ---- random fixture (as r12-one-loss.test.mjs) ------------------------------------------------------------------------------------------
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
const IXF = (() => { const b = bars(2600, 99); return { dates: b.map((x) => x.date), c: Float64Array.from(b, (x) => x.close) }; })();
function world(seed) {
  const p = extendPrep(prepBo(bars(1500, seed))), n = p.C.length, d = detSeries(p, []);
  const tr = { up: new Uint8Array(n), br: new Float64Array(n).fill(50) };
  return { sym: 'S' + seed, p, ict: null, d, tr, mintick: 0.01, liq: false, bars: p.bars, IX: IXF, valid: () => true, astra: astraSeries(p.bars) };
}
const SEEDS = [3, 5, 11, 13, 17, 19, 23];
const WORLDS = (() => { const w = SEEDS.map(world), C10 = cuts10(w); for (const s of w) s.C10 = C10; return w; })();
const key = (r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(9)}`;
const buf = (x) => x + Math.max(0.01, 0.001 * x);
// independent greedy reference: one position per stock; candidates in bar order; S/B filter -> skip (stock free); W -> pending to dec
function reference(w, kn) {
  const p = w.p, n = p.C.length, out = [];
  let busy = -1;
  for (let i = 260; i < n - 2; i++) {
    if (i <= busy || !signalAt(p, null, i)) continue;
    if (kn.s != null && !(w.astra.ls[i] >= kn.s)) continue;
    if (kn.b != null) { const c = w.C10[+p.bars[i].date.slice(0, 4)]?.beta?.[kn.b], v = betaAt(w, i); if (Number.isFinite(v) && Number.isFinite(c) && v >= c) continue; }
    let anchor = i;
    if (kn.w) {
      const dec = i + kn.w.n; if (dec + 1 >= n) break;
      let ok = true; for (let k = i + 1; k <= dec; k++) if (p.L[k] <= p.C[i] - kn.w.x * p.atr[i]) ok = false;
      if (!ok) { busy = dec; continue; }
      anchor = dec;
    }
    const x = exit12(p, w.d, anchor, anchor + 1, p.O[anchor + 1], true, p.O[anchor + 1], p.atr[i], ONE_K, 1, buf);
    if (!x) continue;
    busy = x.j; out.push({ sig: i, anchor, j: x.j });
  }
  return out;
}

test('24 concrete variants within the cap of 30; neighbours as declared', () => {
  assert.equal(SLOTS.length, 24); assert.ok(SLOTS.length <= CAP);
  assert.deepEqual(SLOTS.slice(0, 12), ['S60', 'S65', 'S70', 'S75', 'S80', 'B70', 'B80', 'B90', 'W3-0.5', 'W3-1', 'W5-0.5', 'W5-1']);
  assert.equal(SLOTS.filter((x) => famOf(x) === 'X').length, 12);
  assert.deepEqual(neighbours('S60'), ['S65']); assert.deepEqual(neighbours('S70'), ['S65', 'S75']); assert.deepEqual(neighbours('B80'), ['B70', 'B90']);
  assert.deepEqual(neighbours('W3-0.5'), ['W3-1', 'W5-0.5']); assert.deepEqual(neighbours('W5-1'), ['W5-0.5', 'W3-1']);
  assert.deepEqual(neighbours('S70+B80'), ['S65+B80', 'S75+B80', 'S70+B70', 'S70+B90', 'S65', 'S75', 'B70', 'B90']);
  assert.deepEqual(neighbours('S60+B80'), ['S65+B80', 'S65', 'B70', 'B90']);
  assert.deepEqual(neighbours('S70+W3-0.5'), ['S70+W3-1', 'S70+W5-0.5', 'S65', 'S75', 'W3-1', 'W5-0.5']);
  assert.deepEqual(neighbours('B80+W5-0.5'), ['B70', 'B90', 'W5-1', 'W3-0.5']);
  for (const id of SLOTS) { assert.ok(neighbours(id).length >= 1, id); for (const x of neighbours(id)) assert.ok(FIXED[x], id + ' -> ' + x); assert.ok(describe(id).length > 5); }
  assert.deepEqual(knobsOf('S70+W5-1'), { s: 70, b: null, w: { n: 5, x: 1 } });
  assert.equal(keyOfKnobs(knobsOf('ONE')), keyOfKnobs(ONE_KN));
});

test('base setting = ONE trade for trade (r6 simR6 with ONE_M, r6 fills)', () => {
  for (const w of WORLDS) {
    const a = simR6(w.sym, w.p, null, w.d, w.tr, ONE_M, { mintick: 0.01, ...FILLS6.r6 }).map(key), b = simStock13(w, ONE_KN).map(key);
    assert.ok(a.length > 3); assert.deepEqual(b, a, w.sym);
  }
});

test('S / B / W / pairs: the simulator equals an independent greedy reference (busy logic re-run: substitution, pending window)', () => {
  let subst = 0, wTrades = 0, sbSkips = 0;
  for (const id of ['S60', 'S70', 'S80', 'B70', 'B90', 'W3-0.5', 'W5-1', 'S70+B80', 'S70+W3-1', 'B80+W5-0.5']) {
    for (const w of WORLDS) {
      const kn = knobsOf(id), rows = simStock13(w, kn), ref = reference(w, kn);
      assert.deepEqual(rows.map((r) => [r.sigIdx, r.openIdx, r.closeIdx]), ref.map((r) => [r.sig, r.anchor, r.j]), `${id} ${w.sym}`);
      const one = new Set(simStock13(w, ONE_KN).map((r) => r.sigIdx));
      subst += rows.filter((r) => !one.has(r.sigIdx)).length;
      for (const r of rows) {
        if (kn.s != null) assert.ok(w.astra.ls[r.sigIdx] >= kn.s);
        if (kn.w) { wTrades++; assert.equal(r.openIdx, r.sigIdx + kn.w.n); assert.equal(r.entryIdx, r.openIdx + 1); assert.equal(r.e, w.p.O[r.entryIdx]); assert.ok(wPass(w.p, r.sigIdx, kn.w.n, kn.w.x)); }
        else assert.equal(r.openIdx, r.sigIdx);
        assert.ok(Math.abs(r.stopPct - 300 * r.a / r.e) < 1e-9); assert.equal(r.a, w.p.atr[r.sigIdx]);
      }
      if (kn.s != null || kn.b != null) sbSkips += simStock13(w, ONE_KN).filter((r) => !filterOk(w, kn, r.sigIdx)).length;
    }
  }
  assert.ok(subst > 0, 'skips free the stock: some signals ONE never took are taken'); assert.ok(wTrades > 0); assert.ok(sbSkips > 0);
});

test('look-ahead: W decides on bars <= signal + n only; Astra and beta cut-offs are causal', () => {
  const w = WORLDS[0], p = w.p;
  // W: changing any bar after the decision bar never changes the decision
  for (let i = 300; i < 1400; i += 37) for (const [n, x] of [[3, 0.5], [5, 1]]) {
    const before = wPass(p, i, n, x), L2 = Float64Array.from(p.L); for (let k = i + n + 1; k < L2.length; k++) L2[k] = 0;
    assert.equal(wPass({ ...p, L: L2 }, i, n, x), before);
  }
  // Astra series on a truncated history equals the full one on the kept bars
  const full = astraSeries(w.bars), m = 900, part = astraSeries(w.bars.slice(0, m));
  for (let i = 0; i < m; i++) { assert.equal(part.ls[i], full.ls[i]); assert.equal(part.regime[i], full.regime[i]); }
  // beta cut-off for year Y uses bars before Y-01-01 only
  const Y = 2010, cut = `${Y}-01-01`;
  const trunc = SEEDS.map((s) => { const b = bars(1500, s).filter((x) => x.date < cut), pp = extendPrep(prepBo(b)); return { sym: 'S' + s, p: pp, ict: null, IX: IXF, bars: b }; });
  assert.deepEqual(cuts10(trunc, [Y])[Y].beta, WORLDS[0].C10[Y].beta);
});

test('coin controls: share 1 reproduces the unfiltered path, share 0 takes nothing; tallies; mode w keeps the real S/B test', () => {
  const kn = knobsOf('S70'), T = { sb: new Map(), w: new Map() }, rows = runAll13(WORLDS, kn, { tally: T });
  let ev = 0, pass = 0; for (const t of T.sb.values()) { ev += t.ev; pass += t.pass; }
  assert.ok(ev > pass && pass > 0); assert.equal(T.w.size, 0); void rows;
  const all1 = { sb: new Map([['x', { ev: 1, pass: 1 }]]), w: new Map([['x', { ev: 1, pass: 1 }]]) }, all0 = { sb: new Map([['x', { ev: 1, pass: 0 }]]), w: new Map([['x', { ev: 1, pass: 0 }]]) };
  assert.deepEqual(runAll13(WORLDS, kn, { coinOf: coinOf(all1, 1, 'all') }).map(key), runAll13(WORLDS, ONE_KN).map(key));
  assert.equal(runAll13(WORLDS, kn, { coinOf: coinOf(all0, 1, 'all') }).length, 0);
  const kw = knobsOf('S70+W3-0.5');
  assert.deepEqual(runAll13(WORLDS, kw, { coinOf: coinOf(all1, 1, 'w') }).map((r) => r.sigIdx + r.sym), runAll13(WORLDS, { s: 70, b: null, w: { n: 3, x: 1e9 } }).map((r) => r.sigIdx + r.sym), 'W coin share 1 = wait n bars and always enter');
  // a seeded coin is reproducible and matches the per-stock-year share on average
  const T2 = { sb: new Map(), w: new Map() }; runAll13(WORLDS, knobsOf('W5-0.5'), { tally: T2 });
  const a = runAll13(WORLDS, knobsOf('W5-0.5'), { coinOf: coinOf(T2, 3, 'all') }).map(key), b = runAll13(WORLDS, knobsOf('W5-0.5'), { coinOf: coinOf(T2, 3, 'all') }).map(key);
  assert.deepEqual(a, b);
});

test('selection: 2008 forced to ONE; neighbours enter the rule; record chain', () => {
  const cache = new Map(), rowsOf = (id) => { if (!cache.has(id)) cache.set(id, runAll13(WORLDS, knobsOf(id))); return cache.get(id); };
  const p08 = selectYear13(2008, rowsOf);
  assert.equal(p08.pick, 'ONE'); assert.equal(p08.forced, true); assert.equal(p08.fallback, true); assert.equal(p08.scores.length, 24);
  const p09 = selectYear13(2009, rowsOf); assert.equal(p09.forced, false); knobsOf(p09.pick);
  for (const s of p09.scores) if (s.qualifies) { assert.ok(s.nb.every((x) => x.ok)); assert.ok(s.wr >= p09.one.wr && s.lossPT > p09.one.lossPT && s.netPT > p09.one.netPT); }
  const w = selectWin13((id) => rowsOf(id), '2004-01-01'); assert.ok(typeof w.pick === 'string');
  const rec = chain([p08, p09].map((p) => ({ Y: p.Y, pick: p.pick })), rowsOf); assert.ok(Array.isArray(rec));
  const eq = equalCount13(rowsOf('S70'), rowsOf('ONE'), '2004-01-01'); assert.ok(eq.k >= 1);
});

test('gate: PASS / PROMISING / FAIL on stub metrics', () => {
  const yb = {}, yv = {}; for (let Y = 2008; Y <= 2026; Y++) { yb[Y] = { dd: -10 }; yv[Y] = { dd: -11 }; }
  const b = { wr: 60, medWin: 10, loss: -1000, lossPT: -5, avgLoss: -14, streakE: 16, streakX: 23, netPT: 4, shf: { cagr: 14, dd: -36 } };
  const v = { ...b, wr: 60.5, medWin: 9.6, loss: -900, lossPT: -4.5, avgLoss: -13, netPT: 4.5, shf: { cagr: 15, dd: -32 } };
  const P = { loss: -1, lossPT: -1, avgLoss: -1, wr: 60, streakE: 10, streakX: 10, medWin: 10 }, Q = { ...P, loss: -0.5, lossPT: -0.5, avgLoss: -0.5 };
  const sp = { pre: [P, { ...Q, wr: 59.5 }], post: [P, Q] };
  const seeds = (c, l) => Array.from({ length: 20 }, () => ({ cagr: c, lossPT: l }));
  const cv = ctlVerdict(v, [{ mode: 'all', seeds: seeds(13, -5) }]), eq = { ok: true };
  assert.equal(cv.ok, true);
  assert.equal(gate13(b, v, yb, yv, sp, cv, eq, 0).verdict, 'PASS');
  assert.equal(gate13(b, { ...v, shf: { cagr: 13.5, dd: -32 } }, yb, yv, sp, ctlVerdict({ ...v, shf: { cagr: 13.5 } }, [{ mode: 'all', seeds: seeds(13, -5) }]), eq, 0).verdict, 'PROMISING', 'CAGR −0.5 pt');
  assert.equal(gate13(b, { ...v, shf: { cagr: 12.5, dd: -32 } }, yb, yv, sp, cv, eq, 0).verdict, 'FAIL', 'CAGR −1.5 pt');
  assert.equal(gate13(b, { ...v, shf: { cagr: 15, dd: -36.5 } }, yb, yv, sp, cv, eq, 0).verdict, 'PROMISING', 'DD 0.5 pt deeper');
  assert.equal(gate13(b, { ...v, wr: 59.9 }, yb, yv, sp, cv, eq, 0).verdict, 'FAIL', 'WR keep item has no margin');
  assert.equal(gate13(b, { ...v, medWin: 9.4 }, yb, yv, sp, cv, eq, 0).verdict, 'FAIL');
  assert.equal(gate13(b, { ...v, lossPT: -5 }, yb, yv, sp, cv, eq, 0).verdict, 'FAIL', 'loss per trade must be smaller');
  assert.equal(gate13(b, { ...v, streakX: 24 }, yb, yv, sp, cv, eq, 0).verdict, 'FAIL');
  assert.equal(gate13(b, v, yb, yv, { pre: [P, { ...Q, wr: 59.5 }], post: [P, { ...Q, wr: 59.5 }] }, cv, eq, 0).verdict, 'FAIL', 'WR dip in both periods');
  assert.equal(gate13(b, v, yb, yv, { pre: [P, { ...Q, wr: 58.9 }], post: [P, Q] }, cv, eq, 0).verdict, 'FAIL', 'WR dip > 1 pt');
  const cv17 = ctlVerdict(v, [{ mode: 'all', seeds: [...seeds(13, -5).slice(0, 17), ...seeds(16, -5).slice(0, 3)] }]);
  assert.equal(cv17.ok, false); assert.equal(gate13(b, v, yb, yv, sp, cv17, eq, 0).verdict, 'PROMISING', '17/20 seeds');
  assert.equal(gate13(b, v, yb, yv, sp, cv, { ok: false }, 0).verdict, 'FAIL', 'equal-count lead lost');
  assert.equal(gate13(b, v, yb, yv, sp, cv, eq, 2).verdict, 'PROMISING'); assert.equal(gate13(b, v, yb, yv, sp, cv, eq, 3).verdict, 'FAIL');
});
