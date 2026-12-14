// node --test tools/backtest/r14-regime-gate.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { prepBo } from './bo-model.mjs';
import { rng, extendPrep } from './one-validate.mjs';
import { detSeries } from './r4-exit-intel.mjs';
import { simR6, ONE_M, FILLS6, chain } from './r6-f04.mjs';
import { signalAt } from './r9-stocks.mjs';
import { cuts10, betaAt } from './r10-beta.mjs';
import { exit12, ONE_K } from './r12-one-loss.mjs';
import { simStock13 } from './r13-entry-select.mjs';
import { astraSeries } from './research/astra/astra-check.mjs';
import { CAP, FIXED, ONE_G, SB80, BASE_SLOTS, K_SLOTS, Q_SLOTS, M_SLOTS, R_ROWS, NB_ONLY, knobsOf, neighbours, describe, famOf, isH, hParts, hId,
  periodKey, periodStart, periodKeys, scoreMean, featAt, blockCuts, blockState, blockedSet, pooledShare, blockCoin, buildBreadth14, attachBreadth, mOn, mSeries,
  periodCoin, gateOk, simStock14, runAll14, coinFactory, streakShuf, selectYear14, selectWin14, gate14 } from './r14-regime-gate.mjs';
import { filterOk } from './r13-entry-select.mjs';

// ---- random fixture (as r13-entry-select.test.mjs) ------------------------------------------------------------------------------------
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
function world(seed, n = 1500) {
  const p = extendPrep(prepBo(bars(n, seed))), d = detSeries(p, []), m = p.C.length;
  const tr = { up: new Uint8Array(m), br: new Float64Array(m).fill(50) };
  return { sym: 'S' + seed, p, ict: null, d, tr, mintick: 0.01, liq: false, bars: p.bars, IX: IXF, valid: () => true, astra: astraSeries(p.bars) };
}
const SEEDS = [3, 5, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89];
function setup(ws) {
  const C10 = cuts10(ws); for (const s of ws) s.C10 = C10;
  const CUTS = { Y: blockCuts(ws, 'Y'), Q: blockCuts(ws, 'Q') }, BRA = buildBreadth14(ws);
  for (const s of ws) { s.CUTS = CUTS; attachBreadth(s, BRA); }
  const shares = new Map(); for (const id of Object.keys(FIXED)) { const b = FIXED[id].blk; if (b) shares.set(`${b.per}|${b.b ?? ''}|${b.s ?? ''}`, pooledShare(ws, b, CUTS)); }
  return { stocks: ws, CUTS, BRA, shares };
}
const W = setup(SEEDS.map((s) => world(s)));
const key = (r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(9)}`;
const buf = (x) => x + Math.max(0.01, 0.001 * x);
// independent greedy reference: one position per stock; candidates in bar order; a gated signal leaves the stock free
function reference(w, kn, blockedKeys, mState) {
  const p = w.p, n = p.C.length, out = [];
  let busy = -1;
  for (let i = 260; i < n - 2; i++) {
    if (i <= busy || !signalAt(p, null, i)) continue;
    const date = p.bars[i].date;
    if (kn.blk) { const k = kn.blk.per === 'Y' ? date.slice(0, 4) : `${date.slice(0, 4)}Q${Math.ceil(+date.slice(5, 7) / 3)}`; if (blockedKeys.has(k)) continue; }
    if (kn.m) {
      let j = -1; for (let q = 0; q < W.BRA.dates.length && W.BRA.dates[q] < date; q++) j = q;   // prior breadth date, by linear scan
      const on = j >= 0 && (mState ? mState[j] === 1 : mOn(kn.m, W.BRA.v[j]));
      if (on && !filterOk(w, SB80, i)) continue;
    }
    if (kn.sig && !filterOk(w, kn.sig, i)) continue;
    const x = exit12(p, w.d, i, i + 1, p.O[i + 1], true, p.O[i + 1], p.atr[i], ONE_K, 1, buf);
    if (!x) continue;
    busy = x.j; out.push([i, x.j]);
  }
  return out;
}

test('variants: 19 fixed concrete (15 selectable K/Q/M + 2 R + 2 neighbour-only) within the cap of 24; neighbours as declared', () => {
  assert.equal(Object.keys(FIXED).length, 19); assert.ok(Object.keys(FIXED).length + 5 <= CAP);
  assert.equal(K_SLOTS.length, 6); assert.equal(Q_SLOTS.length, 3); assert.equal(M_SLOTS.length, 6); assert.equal(R_ROWS.length, 2); assert.equal(NB_ONLY.length, 2);
  assert.deepEqual(BASE_SLOTS, [...K_SLOTS, ...Q_SLOTS, ...M_SLOTS]);
  assert.deepEqual(neighbours('K-B80&S30'), ['K-B70&S30', 'K-B70', 'K-S20']); assert.deepEqual(neighbours('M<40'), ['M<30', 'M<50']); assert.deepEqual(neighbours('M>=50'), ['M>=40']);
  assert.deepEqual(neighbours('Q-B80&S30'), ['Q-B70', 'Q-S20']);
  for (const id of BASE_SLOTS) { assert.ok(neighbours(id).length >= 1, id); for (const x of neighbours(id)) assert.ok(FIXED[x], id + ' -> ' + x); assert.ok(describe(id).length > 5); }
  const h = hId('K-B80', 'M<40'); assert.ok(isH(h)); assert.deepEqual(hParts(h), ['K-B80', 'M<40']); assert.equal(famOf(h), 'H');
  assert.deepEqual(neighbours(h), ['K-B70', 'M<30', 'M<50']); assert.deepEqual(knobsOf(h), { blk: { per: 'Y', b: 80 }, m: { dir: '<', x: 40 }, sig: null });
  assert.deepEqual(neighbours('R-S80+B80'), []); assert.deepEqual(knobsOf('ONE'), ONE_G);
});

test('base setting (no gate) = ONE trade for trade (r6 simR6 with ONE_M, r6 fills)', () => {
  for (const w of W.stocks) {
    const a = simR6(w.sym, w.p, null, w.d, w.tr, ONE_M, { mintick: 0.01, ...FILLS6.r6 }).map(key), b = simStock14(w, ONE_G).map(key);
    assert.ok(a.length > 3); assert.deepEqual(b, a, w.sym);
  }
});

test('reference rows equal round 13 simStock13 with the same knobs', () => {
  for (const id of R_ROWS) for (const w of W.stocks) assert.deepEqual(simStock14(w, knobsOf(id)).map(key), simStock13(w, knobsOf(id).sig).map(key), id + w.sym);
});

test('K / Q / M / H: the simulator equals an independent greedy reference (busy logic re-run: substitution)', () => {
  let subst = 0, blockedSignals = 0; const perFam = {};
  const extra = [['M>=10 (fixture)', { blk: null, m: { dir: '>=', x: 10 }, sig: null }], ['M<10 (fixture)', { blk: null, m: { dir: '<', x: 10 }, sig: null }], ['K-B80+M>=10 (fixture)', { blk: { per: 'Y', b: 80 }, m: { dir: '>=', x: 10 }, sig: null }]];
  for (const [id, kn] of [...[...BASE_SLOTS, ...NB_ONLY, hId('K-B80&S30', 'M<40'), hId('Q-S30', 'M>=40')].map((x) => [x, knobsOf(x)]), ...extra]) {
    const fam = id.includes('fixture') ? 'X' + id[0] : famOf(id);
    for (const w of W.stocks) {
      const bk = kn.blk ? blockedSet(w, kn.blk, W.CUTS) : new Set(), rows = simStock14(w, kn), ref = reference(w, kn, bk, null);
      assert.deepEqual(rows.map((r) => [r.sigIdx, r.closeIdx]), ref, `${id} ${w.sym}`);
      const one = simStock14(w, ONE_G), oneSig = new Set(one.map((r) => r.sigIdx));
      subst += rows.filter((r) => !oneSig.has(r.sigIdx)).length;
      const nb = one.filter((r) => !gateOk(w, kn, r.sigIdx, W.CUTS)).length; blockedSignals += nb; perFam[fam] = (perFam[fam] || 0) + nb;
      for (const r of rows) assert.ok(gateOk(w, kn, r.sigIdx, W.CUTS));
    }
  }
  assert.ok(blockedSignals > 0, 'some ONE signals are gated');
  for (const f of ['K', 'Q', 'M', 'H', 'XM', 'XK']) assert.ok(perFam[f] > 0, 'family gates something: ' + f + ' ' + JSON.stringify(perFam));
  { const v = W.BRA.v.filter(Number.isFinite); assert.ok(v.length > 500 && Math.max(...v) >= 10 && Math.min(...v) < 10, `fixture breadth crosses 10%: n ${v.length} min ${Math.min(...v)} max ${Math.max(...v)}`); }
  assert.ok(subst > 0, 'a gated signal frees the stock for a later one');
});

test('look-ahead: block features use bars dated before the block start only; cuts; breadth from the prior date', () => {
  const w = W.stocks[0];
  assert.equal(periodKey('2010-05-31', 'Q'), '2010Q2'); assert.equal(periodStart('2010Q2'), '2010-04-01'); assert.equal(periodStart('2011'), '2011-01-01'); assert.equal(periodKeys('Q').length, 104);
  // features for a period equal those computed on a series truncated before the start
  for (const key of ['2008', '2009Q3', '2010Q1', '2011']) {
    const st = periodStart(key), f = featAt(w, key), b = w.bars.filter((x) => x.date < st);
    if (b.length < 300) continue;
    const t = { sym: w.sym, p: extendPrep(prepBo(b)), ict: null, IX: IXF, bars: b }; t.astra = astraSeries(b);
    const g = featAt(t, key);
    assert.equal(g.i0, b.length - 1); assert.equal(f.i0, g.i0); assert.equal(f.beta, g.beta); assert.ok(Math.abs(f.score - g.score) < 1e-12, key);
    assert.equal(f.beta, betaAt(w, f.i0)); assert.equal(f.score, scoreMean(w, f.i0));
  }
  // 1-Jan beta cuts equal r10 cuts10 (round 13's B cut)
  for (const Y of [2006, 2008, 2010]) for (const q of [70, 80]) assert.equal(W.CUTS.Y[String(Y)].beta[q], W.stocks[0].C10[Y].beta[q]);
  // block decision for a period does not change when every bar from the start on is scrambled
  const key = '2009Q2', st0 = periodStart(key), before = W.stocks.map((s) => featAt(s, key));
  const ws2 = SEEDS.map((s) => { const b = bars(1500, s).map((x) => (x.date >= st0 ? { ...x, close: x.close * 3, high: x.high * 3, low: x.low * 3, open: x.open * 3 } : x)); const p = extendPrep(prepBo(b)); const o = { sym: 'S' + s, p, ict: null, IX: IXF, bars: b }; o.astra = astraSeries(b); return o; });
  ws2.forEach((s, k) => { const f = featAt(s, key); assert.equal(f.beta, before[k].beta); assert.ok(Math.abs(f.score - before[k].score) < 1e-9); });
  assert.deepEqual(blockCuts(ws2, 'Q')[key], W.CUTS.Q[key]);
  // breadth: a signal reads the last breadth date strictly before its own date
  for (const s of W.stocks) for (let i = 300; i < s.bars.length; i += 97) { const k = s.brK[i]; assert.ok(k >= 0 && W.BRA.dates[k] < s.bars[i].date); assert.ok(k + 1 >= W.BRA.dates.length || W.BRA.dates[k + 1] >= s.bars[i].date); }
});

test('block coin: share 0 = ONE, share 1 blocks every eligible stock-period; reproducible; causal draws', () => {
  const kn = knobsOf('K-B80'), sh0 = new Map([...W.shares].map(([k, v]) => [k, { ...v, share: 0 }])), sh1 = new Map([...W.shares].map(([k, v]) => [k, { ...v, share: 1 }]));
  assert.deepEqual(runAll14(W.stocks, kn, { cuts: W.CUTS, coinOf: coinFactory(W.stocks, kn, W.CUTS, W.BRA, 1, sh0) }).map(key), runAll14(W.stocks, ONE_G).map(key));
  const all1 = runAll14(W.stocks, kn, { cuts: W.CUTS, coinOf: coinFactory(W.stocks, kn, W.CUTS, W.BRA, 1, sh1) });
  for (const r of all1) { const st = W.stocks.find((s) => s.sym === r.sym); assert.equal(blockState(st, kn.blk, r.open.slice(0, 4), W.CUTS).elig, false); }
  const a = blockCoin(W.stocks, kn.blk, W.CUTS, 0.3, 5), b = blockCoin(W.stocks, kn.blk, W.CUTS, 0.3, 5);
  assert.deepEqual(a.map((s) => [...s]), b.map((s) => [...s]));
  const p = pooledShare(W.stocks, kn.blk, W.CUTS); assert.ok(p.elig > 0 && p.share > 0.1 && p.share < 0.35, JSON.stringify(p));
  let e = 0, x = 0; for (let seed = 1; seed <= 20; seed++) blockCoin(W.stocks, kn.blk, W.CUTS, p.share, seed).forEach((s) => (x += s.size)); e = 20 * p.elig;
  assert.ok(Math.abs(x / e - p.share) < 0.05, `coin share ${x / e} vs ${p.share}`);
});

test('period coin keeps the time share and every run length', () => {
  const r = rng(7), st = Uint8Array.from({ length: 3000 }, (_, k) => (Math.sin(k / 40) + 0.3 * r() > 0.4 ? 1 : 0));
  const runs = (a, from) => { const o = [[], []]; let c = a[from], l = 0; for (let k = from; k < a.length; k++) { if (a[k] === c) l++; else { o[c].push(l); c = a[k]; l = 1; } } o[c].push(l); return o.map((x) => x.sort((p, q) => p - q)); };
  for (const seed of [1, 2, 3]) {
    const c = periodCoin(st, seed, 100);
    assert.equal(c.length, st.length); assert.deepEqual([...c.slice(0, 100)], [...st.slice(0, 100)]);
    assert.equal(c.reduce((s, x) => s + x, 0), st.reduce((s, x) => s + x, 0));
    const a = runs(st, 100), b = runs(c, 100); assert.deepEqual(b, a);
    assert.notDeepEqual([...c], [...st]);
  }
  const m = { dir: '<', x: 30 }, s = mSeries(W.BRA, m); assert.equal(s.length, W.BRA.dates.length);
  const kn = knobsOf('M<30'), allOff = new Uint8Array(s.length);
  assert.deepEqual(runAll14(W.stocks, kn, { coinOf: () => ({ blk: null, m: allOff }) }).map(key), runAll14(W.stocks, ONE_G).map(key));
});

test('selection: 2008 forced to ONE; trades >= 40% and neighbours enter the rule; hybrids from qualifying bests; record chain', () => {
  const cache = new Map(), rowsOf = (id) => { if (!cache.has(id)) cache.set(id, runAll14(W.stocks, knobsOf(id), { cuts: W.CUTS })); return cache.get(id); };
  const p08 = selectYear14(2008, rowsOf);
  assert.equal(p08.pick, 'ONE'); assert.equal(p08.forced, true); assert.equal(p08.fallback, true); assert.ok(p08.scores.length >= 15);
  const p09 = selectYear14(2009, rowsOf); assert.equal(p09.forced, false);
  for (const s of p09.scores) if (s.qualifies) { assert.ok(s.nb.every((x) => x.ok)); assert.ok(s.n >= 0.4 * p09.one.n && s.wr >= p09.one.wr && s.lossPT > p09.one.lossPT && s.netPT > p09.one.netPT && s.streak <= p09.one.streak); }
  for (const h of p09.hybrids) { const [b, m] = hParts(h.id); assert.ok(p09.scores.find((s) => s.id === b).qualifies && p09.scores.find((s) => s.id === m).qualifies); }
  const w = selectWin14((id) => rowsOf(id), '2004-01-01'); assert.ok(typeof w.pick === 'string');
  const rec = chain([p08, p09].map((p) => ({ Y: p.Y, pick: p.pick })), rowsOf); assert.ok(Array.isArray(rec));
});

test('shuffled streaks: tie order only; alphabetical-free', () => {
  const rows = []; for (let d = 0; d < 30; d++) for (const s of ['A', 'B', 'C']) rows.push({ sym: s, t: d, open: String(d).padStart(3, '0'), close: String(d + 1).padStart(3, '0'), pnl: (d * 7 + s.charCodeAt(0)) % 3 ? -1 : 1 });
  const a = streakShuf(rows), b = streakShuf([...rows].reverse());
  assert.deepEqual(a, b); assert.ok(a.eMin <= a.e && a.e <= a.eMax);
  const allLoss = rows.map((r) => ({ ...r, pnl: -1 })); assert.equal(streakShuf(allLoss).e, 90);
});

test('gate: PASS / PROMISING / FAIL on stub metrics (DD must be > 1 pt shallower; shuffled streaks; pre-2018 rule)', () => {
  const yb = {}, yv = {}; for (let Y = 2008; Y <= 2026; Y++) { yb[Y] = { dd: -10 }; yv[Y] = { dd: -11 }; }
  const b = { wr: 60, medWin: 10, loss: -1000, lossPT: -5, avgLoss: -14, ss: { e: 18, x: 23 }, netPT: 4, shf: { cagr: 14, dd: -36 } };
  const v = { ...b, wr: 60.5, medWin: 9.6, loss: -900, lossPT: -4.5, avgLoss: -13, netPT: 4.5, shf: { cagr: 15, dd: -32 } };
  const P = { loss: -1, lossPT: -1, avgLoss: -1, wr: 60, ss: { e: 10, x: 10 }, medWin: 10 }, Q = { ...P, loss: -0.5, lossPT: -0.5, avgLoss: -0.5 };
  const sp = { pre: [P, { ...Q, wr: 59.5 }], post: [P, Q] };
  const seeds = (c, l) => Array.from({ length: 20 }, () => ({ cagr: c, lossPT: l }));
  const cvOf = (vv, c = 13) => ({ ok: [vv].every(() => true) && seeds(c, -5).every((s) => vv.shf.cagr > s.cagr && vv.lossPT > s.lossPT), small: true });
  const cv = cvOf(v), eq = { ok: true }, R = { bad: 0, pre2018: true };
  assert.equal(gate14(b, v, yb, yv, sp, cv, eq, R).verdict, 'PASS');
  assert.equal(gate14(b, { ...v, shf: { cagr: 15, dd: -35.5 } }, yb, yv, sp, cv, eq, R).verdict, 'PROMISING', 'DD only 0.5 pt shallower');
  assert.equal(gate14(b, { ...v, shf: { cagr: 15, dd: -36.5 } }, yb, yv, sp, cv, eq, R).verdict, 'FAIL', 'DD deeper');
  assert.equal(gate14(b, { ...v, shf: { cagr: 13.5, dd: -32 } }, yb, yv, sp, cv, eq, R).verdict, 'PROMISING', 'CAGR −0.5 pt');
  assert.equal(gate14(b, { ...v, shf: { cagr: 12.5, dd: -32 } }, yb, yv, sp, cv, eq, R).verdict, 'FAIL', 'CAGR −1.5 pt');
  assert.equal(gate14(b, { ...v, ss: { e: 18.1, x: 23 } }, yb, yv, sp, cv, eq, R).verdict, 'FAIL', 'shuffled entry streak longer');
  assert.equal(gate14(b, { ...v, wr: 59.9 }, yb, yv, sp, cv, eq, R).verdict, 'FAIL', 'WR keep item has no margin');
  assert.equal(gate14(b, { ...v, lossPT: -5 }, yb, yv, sp, cv, eq, R).verdict, 'FAIL', 'loss per trade must be smaller');
  assert.equal(gate14(b, v, yb, yv, sp, cv, eq, { bad: 0, pre2018: false }).verdict, 'FAIL', 'post-2018 only');
  assert.equal(gate14(b, v, yb, yv, sp, cv, eq, { bad: 2, pre2018: true }).verdict, 'PROMISING');
  assert.equal(gate14(b, v, yb, yv, sp, { ok: false, small: true }, eq, R).verdict, 'PROMISING', '16-17/20 seeds');
  assert.equal(gate14(b, v, yb, yv, sp, { ok: false, small: false }, eq, R).verdict, 'FAIL');
  assert.equal(gate14(b, v, yb, yv, sp, cv, { ok: false }, R).verdict, 'FAIL', 'equal-count lead lost');
  assert.equal(gate14(b, v, yb, yv, { pre: [P, { ...Q, wr: 59.5 }], post: [P, { ...Q, wr: 59.5 }] }, cv, eq, R).verdict, 'FAIL', 'WR dip in both periods');
});
