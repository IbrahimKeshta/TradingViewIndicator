// R16 skeptic audit (the skeptic's own code; research code untouched). Rules fixed here before running:
//  A. Independent features: K3 beta, K4 52-week distance, K5 stop %, K6 60-day median traded value and the KC composite / percentile
//     re-derived from raw bars with code written from the protocol (direct per-bar loops, bars <= signal bar only). Must equal the tool's
//     featFactory on every record signal (max |diff| reported). K2 Astra: truncation test (series on bars[0..i] at i == full series at i).
//  B. Independent book: a fresh day-by-day 8-slot book written from the protocol text (ranking, W queue with the > 1 ATR drop, S swap,
//     1x gross, 1% risk). For each variant and 20 tie orders it must take the SAME trades (sym|open|close|pnl) and end at the same equity
//     as book16. Variants: B-RND, B-FAM, K1-W0, K2-W0, K5-W3, KC-W5, S10, S40, RS-W3 and RS-S40 controls, and the walk-forward record
//     rule (S40 in 2020, B-RND otherwise). 10 slots for B-RND and the record.
//  C. Causality audits on the independent book's own log: concurrent open positions <= slots on every date (a position holds its slot
//     from its decision date until its close date; a close on d frees the slot for d's decisions); every delayed fill: i < q <= i + W,
//     C[q] <= C[i] + ATR[i] on the decision bar q, entry at O[q+1] after the decision date, the decision date is a date on which
//     a slot was free; every swap: decision date d, sale at O[idx+1] with date(idx+1) > d, held >= H, under water at C[idx],
//     never closed >= entry + 1 ATR before idx, and the swapped row is counted in the taken trades.
//   node docs/backtests/r16/skeptic/audit.mjs --data <egx-div> --extra <egx-div-extra> [--out f.md]
import fs from 'node:fs';
import { parseArgs } from '../../../../tools/backtest/egx100-common.mjs';
import { rng, slipFor } from '../../../../tools/backtest/one-validate.mjs';
import { WF_FROM } from '../../../../tools/backtest/r6-f04.mjs';
import { E30 } from '../../../../tools/backtest/r9-stocks.mjs';
import { exit12, ONE_K } from '../../../../tools/backtest/r12-one-loss.mjs';
import { astraSeries } from '../../../../tools/backtest/research/astra/astra-check.mjs';
import { load16, factory16, book16, knobsOf, recordRule, rsRule } from '../../../../tools/backtest/r16-slot-priority.mjs';

const args = parseArgs(), L = load16(args), R = factory16(L), Lo = [], o = (...s) => Lo.push(...(s.length ? s : ['']));
const t0 = Date.now(), key = (r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(9)}`, E30S = new Set(E30);
const stocks = L.stocks, bySym = new Map(stocks.map((s) => [s.sym, s]));
o('# R16 skeptic audit (independent features, independent book, causality)', '', `<!-- ${stocks.length} stocks; ${R.rec.length} record signals -->`, '');

// ---- A. independent features ------------------------------------------------------------------------------------------------------
const IXd = new Map(L.Mk.IX.dates.map((d, k) => [d, k])), IXD = L.Mk.IX.dates, IXC = L.Mk.IX.c;
const lastIx = (d) => { let lo = 0, hi = IXD.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (IXD[m] <= d) { r = m; lo = m + 1; } else hi = m - 1; } return r; };
function myBeta(st, i) {
  if (i < 251) return NaN;
  const b = st.bars, xs = [], ys = [];
  for (let k = Math.max(1, i - 249); k <= i; k++) {
    const a = IXd.get(b[k].date); if (a === undefined) continue;
    const c = lastIx(b[k - 1].date); if (c < 0 || c === a) continue;
    const x = Math.log(IXC[a] / IXC[c]), y = Math.log(st.p.C[k] / st.p.C[k - 1]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return NaN;
    xs.push(x); ys.push(y);
  }
  if (xs.length < 150) return NaN;
  const mx = xs.reduce((s, v) => s + v, 0) / xs.length, my = ys.reduce((s, v) => s + v, 0) / ys.length;
  let cv = 0, vx = 0; for (let k = 0; k < xs.length; k++) { cv += (xs[k] - mx) * (ys[k] - my); vx += (xs[k] - mx) ** 2; }
  return vx > 0 ? cv / vx : NaN;
}
const myD52 = (st, i) => { if (i < 249) return NaN; let h = -Infinity; for (let k = i - 249; k <= i; k++) h = Math.max(h, st.p.H[k]); return h > 0 ? 1 - st.p.C[i] / h : NaN; };
const myK5 = (st, i) => 3 * st.p.atr[i] / st.p.C[i];
const myK6 = (st, i) => { if (i < 59) return NaN; const a = st.bars.slice(i - 59, i + 1).map((b) => b.close * (b.volume || 0)).sort((x, y) => x - y); return (a[29] + a[30]) / 2; };
const DI = new Map(stocks.map((st) => [st.sym, new Map(st.bars.map((b, k) => [b.date, k]))]));
const RAW = new Map(); const raw = (st, i) => { const k = st.sym + '|' + i; if (!RAW.has(k)) RAW.set(k, [st.astra.ls[i], myBeta(st, i), myD52(st, i), myK5(st, i)]); return RAW.get(k); };
const DIR = [1, -1, -1, -1];
function pct(arr, v, dir) { if (!Number.isFinite(v)) return 0.5; let w = 0, e = 0; for (const x of arr) { if (x === v) e++; else if (dir > 0 ? x < v : x > v) w++; } return (w + 0.5 * e) / arr.length; }
const XS = new Map();
function myXS(d) {
  if (XS.has(d)) return XS.get(d);
  const mem = [];
  for (const st of stocks) { const i = DI.get(st.sym).get(d); if (i === undefined || i < 260) continue; const v = raw(st, i); if (v.every(Number.isFinite)) mem.push(v); }
  const cols = [0, 1, 2, 3].map((k) => mem.map((v) => v[k])), kcOf = (v) => v.reduce((s, x, k) => s + pct(cols[k], x, DIR[k]), 0), kcs = mem.map(kcOf);
  const out = { n: mem.length, kcOf, kcs }; XS.set(d, out); return out;
}
const MYF = new Map();
function myFeat(r) {
  const k = key(r) + r.openIdx; if (MYF.has(k)) return MYF.get(k);
  const st = bySym.get(r.sym), i = r.sigIdx ?? r.openIdx, v = raw(st, i), X = myXS(st.bars[i].date), kc = X.kcOf(v);
  const f = { src: r.src, k2: v[0], k3: v[1], k4: v[2], k5: v[3], k6: myK6(st, i), kc, kcPct: pct(X.kcs, kc, 1), e30: E30S.has(r.sym) };
  MYF.set(k, f); return f;
}
{
  const ks = ['k2', 'k3', 'k4', 'k5', 'k6', 'kc', 'kcPct'], mx = Object.fromEntries(ks.map((k) => [k, 0])); let nanBad = 0;
  for (const r of R.rec) { const a = myFeat(r), b = R.F.f(r); for (const k of ks) { if (Number.isFinite(a[k]) !== Number.isFinite(b[k])) nanBad++; else if (Number.isFinite(a[k])) mx[k] = Math.max(mx[k], Math.abs(a[k] - b[k]) / (k === 'k6' ? Math.max(1, Math.abs(b[k])) : 1)); } }
  o('## A. Features re-derived independently (all record signals)', '', `- ${R.rec.length} record signals; NaN-pattern mismatches ${nanBad}; max |mine − tool| (K6 relative): ` + ks.map((k) => `${k} ${mx[k].toExponential(1)}`).join(', ') + '.');
  // Astra truncation: 15 stocks x 3 cuts
  let amx = 0, an = 0;
  for (const st of stocks.filter((_, k) => k % 13 === 0)) for (const f of [0.4, 0.7, 0.9]) {
    const i = Math.floor(st.bars.length * f); const a = astraSeries(st.bars.slice(0, i + 1)).ls; for (let k = Math.max(0, i - 20); k <= i; k++) { if (Number.isFinite(a[k]) && Number.isFinite(st.astra.ls[k])) { amx = Math.max(amx, Math.abs(a[k] - st.astra.ls[k])); an++; } else if (Number.isFinite(a[k]) !== Number.isFinite(st.astra.ls[k])) amx = Infinity; }
  }
  o(`- K2 Astra truncation: series on bars[0..i] vs full series at the last 21 bars before each cut, ${an} values: max |diff| ${amx.toExponential(1)}.`, '');
}

// ---- B. independent book ------------------------------------------------------------------------------------------------------------
const COMM = 0.30;
function delayed(st, r, q) {
  const p = st.p, i = r.openIdx, a = p.atr[i];
  if (q + 1 >= p.C.length || !(p.O[q + 1] > 0)) return null;
  const ef = p.O[q + 1], tick = st.mintick ?? 0.01, x = exit12(p, st.d, q, q + 1, ef, true, ef, a, ONE_K, 1, (v) => v + Math.max(tick, 0.001 * v));
  if (!x) return null;
  const slip = slipFor(st.sym) / 100, pnl = 100 * ((x.legs[0].val * (1 - slip)) / (ef * (1 + slip)) - 1) - COMM, stopPct = 300 * a / ef;
  const row = { sym: st.sym, open: p.bars[q].date, close: p.bars[x.j].date, t: p.bars[q].time, pnl, R: pnl / stopPct, stopPct, openIdx: q, closeIdx: x.j, entryIdx: q + 1, sigIdx: i, e: ef, e1: ef, a, act: x.act, dep: 1, src: r.src, delay: q - i };
  return st.valid(row) ? row : null;
}
function myBook(rows, { maxPos = 8, from = WF_FROM, seed, rule, rsSeed = null, log = null }) {
  const u = new Map(); { const g = rng(seed); for (const r of rows) u.set(r, g()); }
  const sc = new Map(); if (rsSeed != null) { const g = rng(160000 + rsSeed); for (const r of rows) sc.set(r, g()); }
  const T = rows.filter((r) => r.open >= from), day = new Map(); for (const r of T) (day.get(r.open) ?? day.set(r.open, []).get(r.open)).push(r);
  let E = 1, peak = 1, dd = 0; const live = [], gone = [], taken = []; let queue = [];
  const book = (x) => { E += x.nt * x.row.pnl / 100; peak = Math.max(peak, E); dd = Math.min(dd, E / peak - 1); };
  const val = (kn, r) => {
    if (kn.key === 'RND') return [0];
    if (kn.key === 'RS') return [-sc.get(r)];
    const f = myFeat(r), z = (x) => (Number.isFinite(x) ? x : Infinity);
    switch (kn.key) { case 'FAM': return [f.e30 ? 0 : 1, z(-f.k6)]; case 'K1': { const k = kn.order.indexOf(f.src); return [k < 0 ? Infinity : k]; }
      case 'K2': return [z(-f.k2)]; case 'K3': return [z(f.k3)]; case 'K4': return [z(f.k4)]; case 'K5': return [z(f.k5)]; case 'K6': return [z(-f.k6)]; case 'KC': return [z(-f.kc)]; }
    throw new Error(kn.key);
  };
  const cal = R.cal.filter((d) => d >= from);
  for (const d of cal) {
    // settle everything that closed on or before d
    const due = [...live.filter((x) => x.row.close <= d), ...gone.filter((x) => x.row.close <= d)].sort((a, b) => (a.row.close < b.row.close ? -1 : a.row.close > b.row.close ? 1 : 0));
    for (const x of due) { book(x); const k1 = live.indexOf(x); if (k1 >= 0) live.splice(k1, 1); else gone.splice(gone.indexOf(x), 1); }
    const kn = rule(d); if (!kn.W) queue = [];
    const C = (day.get(d) || []).map((r) => ({ r, fresh: true }));
    const keep = [];
    for (const w of queue) {
      const st = bySym.get(w.r.sym), i = w.r.openIdx, q = DI.get(st.sym).get(d);
      if (q === undefined) { const lq = st.bars.findLastIndex((b) => b.date <= d); if (lq <= i + kn.W) keep.push(w); continue; }
      if (q > i + kn.W || st.p.C[q] > st.p.C[i] + st.p.atr[i]) continue;
      keep.push(w); C.push({ r: w.r, fresh: false, q, w });
    }
    queue = keep;
    C.forEach((c) => { c.v = val(kn, c.r); });
    C.sort((a, b) => { for (let k = 0; k < a.v.length; k++) if (a.v[k] !== b.v[k]) return a.v[k] - b.v[k] < 0 ? -1 : 1; return a.r.t - b.r.t || u.get(a.r) - u.get(b.r); });
    for (const c of C) {
      const wait = () => { if (c.fresh && kn.W) queue.push({ r: c.r }); };
      if (live.some((x) => x.row.sym === c.r.sym)) { wait(); continue; }
      let sw = null;
      if (live.length >= maxPos) {
        const hot = kn.S && c.fresh && (kn.key === 'RS' ? sc.get(c.r) >= 2 / 3 : myFeat(c.r).kcPct >= 2 / 3);
        if (!hot) { wait(); continue; }
        for (const x of live) {
          const st = bySym.get(x.row.sym), idx = st.bars.findLastIndex((b) => b.date <= d), p = st.p, rw = x.row;
          if (idx + 1 >= p.C.length || idx + 1 > rw.closeIdx || !(p.O[idx + 1] > 0) || idx - rw.openIdx < kn.S || !(p.C[idx] < rw.e)) continue;
          let up = false; for (let k = rw.entryIdx; k <= idx; k++) if (p.C[k] >= rw.e + rw.a) { up = true; break; } if (up) continue;
          const uw = p.C[idx] / rw.e; if (!sw || uw < sw.uw || (uw === sw.uw && rw.open < sw.x.row.open)) sw = { x, uw, idx, st };
        }
        if (!sw) continue;
      }
      let row = c.r;
      if (!c.fresh) { row = delayed(bySym.get(c.r.sym), c.r, c.q); if (!row) { c.w.dead = true; continue; } }
      const used = live.reduce((s, x) => s + x.nt, 0) - (sw ? sw.x.nt : 0);
      let nt = Math.min(0.01 * E / (row.stopPct / 100), Math.max(0, E - used)); if (nt < 0.01 * E) { wait(); continue; }
      if (sw) {
        live.splice(live.indexOf(sw.x), 1);
        const p = sw.st.p, rw = sw.x.row, Os = p.O[sw.idx + 1], armed = rw.act >= 0 && rw.act <= sw.idx, v = armed ? (rw.e1 + 3 * rw.a) / 3 + (2 / 3) * Os : Os, slip = slipFor(rw.sym) / 100;
        const pnl = 100 * ((v * (1 - slip)) / (rw.e * (1 + slip)) - 1) - COMM;
        sw.x.row = { ...rw, close: p.bars[sw.idx + 1].date, closeIdx: sw.idx + 1, pnl, R: pnl / rw.stopPct, swapped: true, swapAt: d, swapIdx: sw.idx, held: sw.idx - rw.openIdx };
        gone.push(sw.x);
      }
      if (!c.fresh) c.w.dead = true;
      const x = { row, nt, at: d, fresh: c.fresh }; live.push(x); taken.push(x);
      if (log) log.push({ d, row, fresh: c.fresh, q: c.q, sig: c.r });
    }
    queue = queue.filter((w) => !w.dead);
  }
  for (const x of [...live, ...gone].sort((a, b) => (a.row.close < b.row.close ? -1 : 1))) book(x);
  let last = T.reduce((m, r) => (r.close > m ? r.close : m), from); for (const x of taken) if (x.row.close > last) last = x.row.close;
  const yrs = (Date.parse(last) - Date.parse(from)) / (365.25 * 864e5);
  return { taken, final: E, dd: 100 * dd, cagr: 100 * (Math.pow(Math.max(E, 1e-9), 1 / yrs) - 1) };
}
const ORD = ['BO', 'TR', 'PB'];
const P = [{ Y: 2020, pick: 'S40' }], ORDERS = {};
const cases = [['B-RND', () => knobsOf('B-RND'), 8], ['B-FAM', () => knobsOf('B-FAM'), 8], ['K1-W0', () => knobsOf('K1-W0', ORD), 8], ['K2-W0', () => knobsOf('K2-W0'), 8], ['K5-W3', () => knobsOf('K5-W3'), 8],
  ['KC-W5', () => knobsOf('KC-W5'), 8], ['S10', () => knobsOf('S10'), 8], ['S40', () => knobsOf('S40'), 8], ['RS-W3', () => ({ key: 'RS', W: 3, S: null }), 8, true], ['RS-S40', () => ({ key: 'RS', W: 0, S: 40 }), 8, true],
  ['WF record', recordRule(P, ORDERS), 8], ['WF RS control', rsRule(P), 8, true], ['B-RND 10', () => knobsOf('B-RND'), 10], ['WF record 10', recordRule(P, ORDERS), 10]];
o('## B. Independent book vs book16 (record 2008–2026, 20 tie orders each)', '', '| Case | Slots | Seeds with identical taken set | Max |Δ final| | Max |Δ CAGR| | Max |Δ DD| | Mean CAGR mine / tool | Mean taken |', '|---|---|---|---|---|---|---|---|');
const LOGS = {};
for (const [lab, rule, mp, rs] of cases) {
  const kn0 = rule('2020-06-01'), ruleFn = (d) => { const k = rule(d); return k; };
  let same = 0, dF = 0, dC = 0, dD = 0; const cm = [], ct = [], nT = [];
  for (let s = 1; s <= 20; s++) {
    const log = s === 1 ? [] : null;
    const a = myBook(R.rec, { maxPos: mp, seed: 9000 + s, rule: ruleFn, rsSeed: rs ? s : null, log });
    const b = book16(R.rec, { maxPos: mp, from: WF_FROM, seed: 9000 + s, ruleAt: ruleFn, feat: R.F.f, bySym: R.F.bySym, calendar: R.cal, scoreSeed: rs ? s : null });
    const ka = a.taken.map((x) => key(x.row)).sort().join('\n'), kb = b.taken.map((x) => key(x.row)).sort().join('\n');
    if (ka === kb) same++;
    dF = Math.max(dF, Math.abs(a.final - b.final)); dC = Math.max(dC, Math.abs(a.cagr - b.cagr)); dD = Math.max(dD, Math.abs(a.dd - b.dd));
    cm.push(a.cagr); ct.push(b.cagr); nT.push(a.taken.length);
    if (log) LOGS[lab] = { log, kn: kn0, mp, run: a };
  }
  const mn = (x) => x.reduce((s, v) => s + v, 0) / x.length;
  o(`| ${lab} | ${mp} | ${same}/20 | ${dF.toExponential(1)} | ${dC.toExponential(1)} | ${dD.toExponential(1)} | ${mn(cm).toFixed(2)}% / ${mn(ct).toFixed(2)}% | ${mn(nT).toFixed(1)} |`);
}
o('');

// ---- C. causality audits on the independent book's logs (tie order 1) ----------------------------------------------------------------
o('## C. Causality audits (independent book, tie order 1)', '', '| Case | Max concurrent open (slots) | Delayed fills | Delayed-fill violations | Swaps | Swap violations | Swapped rows in taken |', '|---|---|---|---|---|---|---|');
for (const [lab, { log, kn, mp, run }] of Object.entries(LOGS)) {
  // concurrency: decision date at -> close date (a close on d frees the slot on d)
  const iv = run.taken.map((x) => [x.at, x.row.swapped ? x.row.swapAt : x.row.close]), dates = [...new Set(iv.map((v) => v[0]))].sort();
  let mx = 0; for (const d of dates) { const n = iv.filter(([a, c]) => a <= d && c > d).length; mx = Math.max(mx, n); }
  let nd = 0, bd = 0, ns = 0, bs = 0;
  for (const e of log) if (!e.fresh) {
    nd++; const st = bySym.get(e.row.sym), i = e.sig.openIdx, q = e.q, p = st.p, W = kn.W;
    const ok = q > i && q - i <= W && p.C[q] <= p.C[i] + p.atr[i] && e.row.entryIdx === q + 1 && st.bars[q].date === e.d && st.bars[q + 1].date > e.d && e.row.e === p.O[q + 1];
    if (!ok) bd++;
  }
  const sw = run.taken.filter((x) => x.row.swapped);
  for (const x of sw) {
    ns++; const st = bySym.get(x.row.sym), p = st.p, r = x.row; let up = false; for (let k = r.entryIdx; k <= r.swapIdx; k++) if (p.C[k] >= r.e + r.a) up = true;
    const ok = st.bars[r.swapIdx + 1].date > r.swapAt && st.bars[r.swapIdx].date <= r.swapAt && r.held >= kn.S && p.C[r.swapIdx] < r.e && !up && r.closeIdx === r.swapIdx + 1;
    if (!ok) bs++;
  }
  o(`| ${lab} | ${mx} (${mp}) | ${nd} | ${bd} | ${ns} | ${bs} | ${sw.length} |`);
}
o('', `<!-- run time ${((Date.now() - t0) / 1000).toFixed(0)} s -->`);
const text = Lo.join('\n'); if (args.out) fs.writeFileSync(args.out, text + '\n'); process.stdout.write(text + '\n');
