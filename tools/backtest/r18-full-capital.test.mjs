// node --test tools/backtest/r18-full-capital.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { prepBo } from './bo-model.mjs';
import { rng, extendPrep } from './one-validate.mjs';
import { detSeries } from './r4-exit-intel.mjs';
import { signalAt } from './r9-stocks.mjs';
import { simStock17 } from './r17-trigger-hold.mjs';
import { CAP, COMBO_CAP, WR_FLOOR, P2_FIXED, P1_ELIG, P1_INFO, FAMS2, knobs2, neighbours2, comboId, comboParts, isCombo, fam2, exit18, simStock18, ctlSpec, stressOf,
  lens, selectWin18, gate18, pairedT, neighboursAny, wfPicks } from './r18-full-capital.mjs';

// ---- random fixture (as r13-r17 tests) ----------------------------------------------------------------------------------------------
function bars(n = 1500, seed = 3, vol = 0.03) {
  const r = rng(seed), out = [];
  let t = Date.UTC(2004, 0, 1) / 1000, c = 10;
  for (let i = 0; i < n; i++) {
    const o = c; c = Math.max(0.5, c * (1 + (i < 300 ? 0.002 * Math.sin(i / 3) : (seed % 2 ? vol : vol * (seed % 4 ? 4 : 2)) * (r() - 0.47))));
    out.push({ time: t, date: new Date(t * 1000).toISOString().slice(0, 10), open: o * (1 + 0.004 * (r() - 0.5)), high: Math.max(o, c) * (1 + 0.01 * r()), low: Math.min(o, c) * (1 - 0.01 * r()), close: c, volume: 1000 * (1 + 3 * r()) });
    t += 86400 * 2;
  }
  return out;
}
// synthetic market: daily dates, breadth oscillating, EGX30 random walk
function market() {
  const r = rng(999), dates = [], b50 = [], c = []; let t = Date.UTC(2004, 0, 1) / 1000, x = 1000;
  for (let k = 0; k < 3200; k++) { dates.push(new Date(t * 1000).toISOString().slice(0, 10)); b50.push(50 + 30 * Math.sin(k / 40) + 10 * (r() - 0.5)); x *= 1 + 0.02 * (r() - 0.5); c.push(x); t += 86400; }
  return { BR: { dates, b50: Float64Array.from(b50) }, IX: { dates, c } };
}
const MK = market();
function world(seed, n = 1500) {
  const b = bars(n, seed), p = extendPrep(prepBo(b)), d = detSeries(p, []), m = p.C.length;
  const tr = { up: new Uint8Array(m), br: new Float64Array(m).fill(50) };
  return { sym: 'S' + seed, p, ict: null, d, tr, mintick: 0.01, liq: false, bars: p.bars, valid: () => true, Mk: MK };
}
const SEEDS = [3, 5, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 4, 8, 10, 14];   // even seeds: twice the volatility (3 ATR beyond 8-12%)
const WS = SEEDS.map((s) => world(s));
const key = (r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(9)}`;
const buf = (x) => x + Math.max(0.01, 0.001 * x);

// independent reference: ONE's busy logic with a straightforward dynamic-stop exit (written separately from exit18)
function refStress(w, trig) {
  const out = []; for (let i = 0; i < w.bars.length; i++) {
    const d = w.bars[i].date; let k = -1; for (let q = 0; q < MK.BR.dates.length; q++) if (MK.BR.dates[q] < d) k = q; else break;
    out.push(k < 0 ? 0 : trig === 'B' ? (MK.BR.b50[k] < 35 ? 1 : 0) : k >= 5 && MK.IX.c[k] / MK.IX.c[k - 5] - 1 <= -0.03 ? 1 : 0);
  }
  return out;
}
function refExit(w, i0, kn, stress) {
  const p = w.p, C = p.C, H = p.H, n = C.length, ef = p.O[i0 + 1], a = p.atr[i0], lvl = ef + 3 * a;
  let stop0 = ef - 3 * a; if (kn.vk != null && 300 * a / ef > kn.vk) stop0 = ef * (1 - kn.vk / 100);
  let act = -1, ttOn = false, paOn = false, progress = false;
  for (let i = i0 + 1; i < n; i++) {
    if (C[i] >= ef + a) progress = true;
    if (kn.tt && !progress && i - i0 >= kn.tt.N) ttOn = true;
    if (kn.pa && H[i] >= buf(ef + kn.pa.a * a)) paOn = true;
    const lv = [stop0];
    if (ttOn) lv.push(ef - kn.tt.m * a);
    if (paOn) lv.push(ef - kn.pa.b * a);
    if (act < 0 && kn.ma && stress[i]) lv.push(ef - kn.ma.m * a);
    const stop = Math.max(...lv);
    if (C[i] <= stop) return i;
    if (act < 0) { if (H[i] >= buf(lvl)) act = i; if (i === i0 + 120) return i; }
    else { if (i > i0 + 3 && C[i] < p.sma20[i]) return i; if (i === i0 + 120) return i; }
  }
  return null;
}
function reference(w, kn) {
  const p = w.p, n = p.C.length, out = [], stress = kn.ma ? refStress(w, kn.ma.trig) : null;
  let busy = -1;
  for (let i = 260; i < n - 2; i++) {
    if (i <= busy || !signalAt(p, null, i)) continue;
    if (kn.vs != null && 300 * p.atr[i] / p.O[i + 1] > kn.vs) continue;
    const j = refExit(w, i, kn, stress);
    if (j == null) continue;
    busy = j; out.push([i, j]);
  }
  return out;
}

test('grid: 18 fixed part-2 variants, cap 24 with ≤ 6 combos, 124 eligible part-1 variants; neighbours as declared', () => {
  assert.equal(P2_FIXED.length, 18); assert.equal(CAP, 24); assert.equal(COMBO_CAP, 6); assert.equal(WR_FLOOR, 58);
  assert.equal(P1_ELIG.length, 124); assert.equal(P1_INFO.length, 22);
  assert.deepEqual(FAMS2, ['TT', 'MA', 'VC', 'PA']);
  assert.deepEqual(P2_FIXED.filter((x) => fam2(x) === 'TT').length, 4); assert.deepEqual(P2_FIXED.filter((x) => fam2(x) === 'VC').length, 6);
  assert.deepEqual(neighbours2('TT-N10-m2').sort(), ['TT-N10-m1.5', 'TT-N20-m2']);
  assert.deepEqual(neighbours2('MA-X-m1.5'), ['MA-X-m2']);
  assert.deepEqual(neighbours2('VS10').sort(), ['VK10', 'VS12', 'VS8']);
  assert.deepEqual(neighbours2('VK8').sort(), ['VK10', 'VS8']);
  assert.deepEqual(neighbours2('PA-a1.5-b1.5').sort(), ['PA-a1-b1.5', 'PA-a1.5-b1']);
  assert.deepEqual(neighbours2('PA-a2-b1'), ['PA-a1.5-b1']);
  for (const id of P2_FIXED) for (const nb of neighbours2(id)) assert.ok(neighbours2(nb).includes(id), `${id} <-> ${nb} symmetric`);
  assert.equal(comboId(['PA-a2-b1', 'TT-N10-m2']), 'C[TT-N10-m2+PA-a2-b1]'); assert.ok(isCombo('C[TT-N10-m2+PA-a2-b1]'));
  assert.deepEqual(comboParts('C[TT-N10-m2+PA-a2-b1]'), ['TT-N10-m2', 'PA-a2-b1']); assert.deepEqual(neighbours2('C[TT-N10-m2+PA-a2-b1]'), []);
  assert.throws(() => knobs2('C[VS8+VK8]'));
  assert.throws(() => knobs2('TT-N15-m2'));
  assert.deepEqual(neighboursAny('r13:S70'), ['r13:S65', 'r13:S75']);
  assert.deepEqual(neighboursAny('r7:F04L'), []);
});

test('base setting (no knob) = ONE trade for trade (r17 engine base, itself tested against r6)', () => {
  let n = 0;
  for (const w of WS) { const a = simStock18(w, null).map(key), b = simStock17(w, null).map(key); assert.deepEqual(a, b, w.sym); n += a.length; }
  assert.ok(n > 30, 'fixture has trades: ' + n);
});

test('every part-2 rule = an independent straightforward reference (entries and exit bars), and combos stack', () => {
  const ids = [...P2_FIXED, 'C[TT-N10-m1.5+PA-a1-b1.5]', 'C[MA-B-m2+VK10]', 'C[TT-N20-m2+MA-X-m1.5+VS12+PA-a2-b1]'];
  for (const id of ids) {
    const kn = knobs2(id); let changed = 0;
    for (const w of WS) {
      const mine = simStock18(w, kn).map((r) => [r.openIdx, r.closeIdx]), ref = reference(w, kn);
      assert.deepEqual(mine, ref, `${id} ${w.sym}`);
      const one = simStock18(w, null).map((r) => `${r.openIdx}|${r.closeIdx}`).join(','); if (mine.map((x) => x.join('|')).join(',') !== one) changed++;
    }
    assert.ok(changed > 0, `${id} changes something on the fixture`);
  }
});

test('stops only rise; a stop exit fills at the close of the bar that crossed the active level', () => {
  for (const id of P2_FIXED.filter((x) => !x.startsWith('VS'))) {
    const kn = knobs2(id);
    for (const w of WS.slice(0, 5)) for (const r of simStock18(w, kn)) {
      if (!/Stop$/.test(r.reason)) continue;
      const lvls = { base: r.e - 3 * r.a, TT: kn.tt ? r.e - kn.tt.m * r.a : null, PA: kn.pa ? r.e - kn.pa.b * r.a : null, MA: kn.ma ? r.e - kn.ma.m * r.a : null, VK: null };
      const C = w.p.C[r.closeIdx];
      if (r.kind === 'base') assert.ok(C <= r.e - r.stopPct / 100 * r.e + 1e-9);
      else if (lvls[r.kind] != null) assert.ok(C <= lvls[r.kind] + 1e-9 && lvls[r.kind] >= r.e - 3 * r.a - 1e-9, `${id} ${r.kind}`);
    }
  }
});

test('causality: truncating the bars after any exit bar leaves the trade (entry, exit) unchanged', () => {
  for (const id of ['TT-N10-m2', 'MA-B-m1.5', 'MA-X-m2', 'VK8', 'PA-a1-b1.5']) {
    const kn = knobs2(id);
    for (const s of [3, 11]) {
      const b = bars(1500, s), full = simStock18(world(s), kn);
      for (const r of full.slice(0, 6)) {
        const cut = b.slice(0, r.closeIdx + 3), p = extendPrep(prepBo(cut)), w = { sym: 'S' + s, p, ict: null, d: detSeries(p, []), tr: null, mintick: 0.01, bars: p.bars, valid: () => true, Mk: MK };
        const again = simStock18(w, kn).find((x) => x.openIdx === r.openIdx);
        assert.ok(again && again.closeIdx === r.closeIdx, `${id} trade at ${r.openIdx}`);
      }
    }
  }
});

test('market stress is read on the last market date strictly before the bar', () => {
  const w = world(5), sB = stressOf(w, 'B', MK), ref = refStress(w, 'B');
  assert.deepEqual([...sB], ref);
  const sX = stressOf(w, 'X', MK), refX = refStress(w, 'X');
  assert.deepEqual([...sX], refX);
});

test('random-rule control: matched frequencies; VS share per year; TT switch only at offset N; deterministic per seed', () => {
  const kn = knobs2('TT-N10-m2'), rows = WS.flatMap((w) => simStock18(w, kn)), K = ctlSpec(kn, rows, { vs: {} });
  for (const [, M] of K.tt) for (const d of M.keys()) assert.equal(d, 10);
  const c1 = WS.flatMap((w, k) => simStock18(w, kn, { ctl: K, r: rng(180000 + 1000 + k) })).map(key), c2 = WS.flatMap((w, k) => simStock18(w, kn, { ctl: K, r: rng(180000 + 1000 + k) })).map(key);
  assert.deepEqual(c1, c2);
  const sw = rows.filter((r) => r.tt >= 0).length, csw = WS.flatMap((w, k) => simStock18(w, kn, { ctl: K, r: rng(180000 + 1000 + k) })).filter((r) => r.tt >= 0).length;
  assert.ok(sw > 0 && Math.abs(csw - sw) <= Math.max(6, 0.5 * sw), `switches ${sw} vs control ${csw}`);
  const kv = knobs2('VS8'), S = { vs: {} }, rv = WS.flatMap((w) => simStock18(w, kv, { stats: S })), Kv = ctlSpec(kv, rv, S);
  for (const [Y, [c, s]] of Object.entries(S.vs)) assert.equal(Kv.vs.get(+Y), c ? s / c : 0);
  const km = knobs2('MA-B-m2'), rm = WS.flatMap((w) => simStock18(w, km)), Km = ctlSpec(km, rm, { vs: {} });
  for (const v of Km.ma.values()) assert.ok(v >= 0 && v <= 1);
});

test('lens metrics: aL, mL, L10, G, worst', () => {
  const rows = [10, -5, -15, 2, 1, -12].map((pnl, k) => ({ pnl, sym: 'A', open: `2010-01-0${k + 1}`, close: `2010-01-0${k + 2}`, t: k }));
  const m = lens(rows);
  assert.equal(m.n, 6); assert.equal(m.wr, 50); assert.equal(m.aL, -32 / 3); assert.equal(m.mL, -12); assert.equal(m.mW, 2);
  assert.equal(m.L10, 200 / 6); assert.equal(m.worst, -15); assert.ok(Math.abs(m.G - 100 * [10, -5, -15, 2, 1, -12].reduce((s, x) => s + Math.log(1 + x / 100), 0) / 6) < 1e-12);
  assert.equal(m.share02, 100 * 2 / 6);
});

// toy rows: n trades with given pnls, 2001..2007 closes
const toy = (pnls, sym = 'A') => pnls.map((pnl, k) => ({ pnl, sym, open: `2005-${String(1 + (k % 12)).padStart(2, '0')}-0${1 + (k % 9)}`, close: `2006-01-0${1 + (k % 9)}`, t: k }));
test('selection: WR floor 58, G / net per trade / mW / n / aL tests, neighbours aL, smallest aL picked, 2008 forced', () => {
  const one = toy([...Array(62).fill(10), ...Array(38).fill(-14)]);
  const good = toy([...Array(62).fill(10), ...Array(38).fill(-10)]), better = toy([...Array(62).fill(10), ...Array(38).fill(-8)]), lowWR = toy([...Array(55).fill(12), ...Array(45).fill(-5)]);
  const T = { ONE: one, 'TT-N10-m2': good, 'TT-N10-m1.5': better, 'TT-N20-m2': good, 'TT-N20-m1.5': good, 'VS8': lowWR, 'VS10': good, 'VK8': good };
  const slots = ['TT-N10-m2', 'TT-N10-m1.5', 'VS8', 'VK8'];
  const W = selectWin18((id) => T[id] ?? one, { slots });
  assert.equal(W.pick, 'TT-N10-m1.5');
  const vs8 = W.scores.find((s) => s.id === 'VS8'); assert.ok(vs8.why.includes('WR'), vs8.why.join());
  const F = selectWin18((id) => T[id] ?? one, { slots, forceOne: true }); assert.equal(F.pick, 'ONE'); assert.equal(F.wouldPick, 'TT-N10-m1.5');
  const none = selectWin18(() => one, { slots }); assert.equal(none.pick, 'ONE'); assert.ok(none.fallback);
});

test('walk-forward: 2008 forced to ONE (asserted), combos capped at 6', () => {
  const one = toy([...Array(62).fill(10), ...Array(38).fill(-14)]), good = toy([...Array(62).fill(10), ...Array(38).fill(-10)]);
  const F = { rowsOf: (id) => (id === 'ONE' ? one : good) };
  const { picks, combos } = wfPicks(F, [2008, 2009, 2010], P2_FIXED);
  assert.equal(picks[0].pick, 'ONE'); assert.ok(picks[0].forced); assert.notEqual(picks[1].pick, 'ONE');
  assert.ok(combos.length <= 6 && combos.length > 0);
});

test('gate: verdict logic and the paired t', () => {
  const b = { aL: -14, mL: -13.7, L10: 30, wr: 62, G: 3, netPT: 5, mW: 11.2, ss: { e: 18, x: 23 } };
  const v = { aL: -11, mL: -10, L10: 20, wr: 60, G: 3.1, netPT: 5.1, mW: 10.5, ss: { e: 19, x: 24 } };
  const sp = { pre: [b, v], post: [b, v] };
  assert.equal(gate18(b, v, sp, { beat: 19 }, { bad: 0, pre2018: true, t: 4, cands: 150 }).verdict, 'PASS');
  assert.equal(gate18(b, v, sp, { beat: 19 }, { bad: 0, pre2018: true, t: 2.7, cands: 150 }).verdict, 'PROMISING');
  assert.equal(gate18(b, v, sp, { beat: 19 }, { bad: 0, pre2018: true, t: 2.7, cands: 90 }).verdict, 'PASS');
  assert.equal(gate18(b, { ...v, wr: 57.9 }, sp, { beat: 19 }, { bad: 0, pre2018: true, t: 4, cands: 150 }).verdict, 'FAIL');
  assert.equal(gate18(b, { ...v, G: 2.9 }, sp, { beat: 19 }, { bad: 0, pre2018: true, t: 4, cands: 150 }).verdict, 'PROMISING');
  assert.equal(gate18(b, { ...v, G: 2.8 }, sp, { beat: 19 }, { bad: 0, pre2018: true, t: 4, cands: 150 }).verdict, 'FAIL');
  assert.equal(gate18(b, v, sp, { beat: 15 }, { bad: 0, pre2018: true, t: 4, cands: 150 }).verdict, 'FAIL');
  const one = toy([10, -14, -14, 5]), rec = toy([10, -10, -12, 5]);
  const pt = pairedT(rec, one); assert.equal(pt.n, 4); assert.equal(pt.mean, 1.5);
});
