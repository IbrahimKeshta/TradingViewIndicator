// "Loss before target" study for the one-position model (ONE): pre-declared candidate exits/stops that act before the 1/3
// target fills, judged on fixed pass rules (docs/backtests/2026-12-11-one-loss-before-target.md). The shipped model is not
// changed. `simLbt` is `simOne` of one-validate.mjs (default parameters, base fills) with one extra hook per family; with
// no variant it returns exactly simOne's trades, and simOne returns exactly runBo(ONE_CFG)'s (`--check` proves both).
//
//   node tools/backtest/loss-before-target.mjs --data data/egx-div [--extra data/egx-div-extra] [--out report.md] [--json f.json]
//
// Families (each changes ONE thing; every exit is decided on the daily CLOSE and filled at that close):
//   F1 SMA exit before target: close < SMA{20,30} from bar {4,10} after entry, also before the target fills
//   F2 structure stop: lowest low of the {10,20} bars before entry - 0.25 ATR, clipped to 1.5..3 ATR below entry
//   F3 progress exit: target not hit and close < entry from bar {10,20,30} after entry on -> exit
//   F4 breakeven: once a close >= entry + {1.0,1.5} ATR (before the target), the stop moves to entry (close <= entry)
//   F5 control: fixed stop {2.0,2.5} ATR
// Sets: DISCOVERY = EGX100 trades opened before 2020-01-01; CONFIRM-1 = EGX100 opened 2020-01-01 on; CONFIRM-2 = extra stocks,
// trades whose entry passes the point-in-time liquidity filter (>= 262 bars before entry and median close x volume of the 250
// bars before entry >= 100,000 EGP).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from './egx100-common.mjs';
import { spansJump } from './standard-report.mjs';
import { loadEgx100 } from './win-loss-search.mjs';
import { ONE_CFG } from './bo-model.mjs';
import { DEFAULT, context, runSet, met, dropTopWinners, loadExtra, THIN_TURNOVER } from './one-validate.mjs';

const COMM = 0.30, BANK = ONE_CFG.bank, N = 120;
export const CUT = '2020-01-01';
export const AXES_LBT = Object.freeze({ tAtr: [3], sAtr: [2, 2.5, 3], sma: [20, 30], look: [120] }); // series needed

// ---- variants (pre-declared) ---------------------------------------------------------------------------------------------------
export const FAMILIES = Object.freeze({
  F1: { name: 'SMA exit before target', variants: [{ preSma: { n: 20, from: 4 } }, { preSma: { n: 20, from: 10 } }, { preSma: { n: 30, from: 4 } }, { preSma: { n: 30, from: 10 } }] },
  F2: { name: 'Structure stop', variants: [{ struct: 10 }, { struct: 20 }] },
  F3: { name: 'Time/progress exit', variants: [{ progress: 10 }, { progress: 20 }, { progress: 30 }] },
  F4: { name: 'Breakeven', variants: [{ be: 1.0 }, { be: 1.5 }] },
  F5: { name: 'Fixed stop (control)', variants: [{ sAtr: 2.0 }, { sAtr: 2.5 }] },
});
export function vKey(v) {
  const p = [];
  if (v.preSma) p.push(`close<SMA${v.preSma.n} from bar ${v.preSma.from}`);
  if (v.struct) p.push(`structure stop ${v.struct}-bar low`);
  if (v.progress) p.push(`close<entry from bar ${v.progress}`);
  if (v.be) p.push(`breakeven at +${v.be.toFixed(1)} ATR`);
  if (v.sAtr) p.push(`stop ${v.sAtr.toFixed(1)} ATR`);
  return p.length ? p.join(' + ') : 'baseline';
}
// combination of two variants: fields merged; if both set the initial stop (F2 and F5), the tighter (higher) stop is used
export const combine = (a, b) => ({ ...a, ...b });

// F2 stop level: lowest low of the `look` bars before entry (i-look .. i-1) minus 0.25 ATR, clipped to [e - 3a, e - 1.5a]
export function structStop(L, i, look, e, a) {
  let lo = Infinity; for (let k = i - look; k < i; k++) lo = Math.min(lo, L[k]);
  return Math.min(e - 1.5 * a, Math.max(e - 3 * a, lo - 0.25 * a));
}
export function initialStop(p, i, v, e, a) {
  const fixed = e - (v.sAtr ?? DEFAULT.sAtr) * a;
  if (!v.struct) return fixed;
  const s = structStop(p.L, i, v.struct, e, a);
  return v.sAtr ? Math.max(s, fixed) : s;
}

// ---- simulator: simOne (mode BO|PB|TR, params 3/3/20/120, base fills) plus the pre-target hooks -----------------------------
export function simLbt(sym, p, ict, v = {}) {
  const C = p.C, H = p.H, n = C.length, hi = p.hiN[120], trail = p.smaN[20];
  const preS = v.preSma ? p.smaN[v.preSma.n] : null;
  if (v.preSma && !preS) throw new Error(`SMA${v.preSma.n} missing: run extendPrep with AXES_LBT`);
  const boHit = (k) => k >= 2 && C[k] > hi[k - 1] && C[k - 1] <= hi[k - 2];
  const signal = (i) => (boHit(i) ? 'BO' : ict?.PB?.has(i) ? 'PB' : ict?.TR?.has(i) ? 'TR' : null);
  const exitAt = (i0, e, a, stp, tgt) => {
    const rest = (j0) => {
      if (j0 >= i0 + N) return { j: j0, price: C[j0], reason: 'Time' };
      for (let i = j0 + 1; i < n && i <= i0 + N; i++) {
        const out = i > i0 + 3 && C[i] < trail[i];
        if (C[i] <= stp || out || i === i0 + N) return { j: i, price: C[i], reason: C[i] <= stp ? 'Stop' : out ? 'Trail' : 'Time' };
      }
      return null;
    };
    let beOn = false;
    for (let i = i0 + 1; i < n && i <= i0 + N; i++) {
      const k = i - i0;
      // close-based exits are tested before the intraday target on the same bar (pessimistic, as the baseline's stop)
      if (C[i] <= stp) return { j: i, price: C[i], reason: 'Stop' };
      if (beOn && C[i] <= e) return { j: i, price: C[i], reason: 'Breakeven' };
      if (preS && k >= v.preSma.from && C[i] < preS[i]) return { j: i, price: C[i], reason: 'SMA pre-target' };
      if (v.progress && k >= v.progress && C[i] < e) return { j: i, price: C[i], reason: 'Progress' };
      if (H[i] >= tgt) { const r = rest(i); return r ? { j: r.j, price: BANK * tgt + (1 - BANK) * r.price, tBar: i, reason: 'Target, then ' + r.reason } : null; }
      if (i === i0 + N) return { j: i, price: C[i], reason: 'Time' };
      if (v.be && C[i] >= e + v.be * a) beOn = true; // active from the next bar
    }
    return null;
  };
  const rows = [];
  let busyUntil = -1;
  for (let i = 260; i < n - 2; i++) {
    if (i <= busyUntil) continue;
    if (!(p.atr[i] / C[i] >= 0.005) || !(p.vol20[i - 1] > 0)) continue;
    const src = signal(i);
    if (!src) continue;
    const a = p.atr[i], e = C[i];
    if (!(e > 0)) continue;
    const stp = initialStop(p, i, v, e, a), tgt = e + DEFAULT.tAtr * a;
    const x = exitAt(i, e, a, stp, tgt);
    if (!x) continue;
    busyUntil = x.j;
    const pnl = 100 * (x.price / e - 1) - COMM, stopPct = 100 * (e - stp) / e;
    rows.push({ sym, open: p.bars[i].date, close: p.bars[x.j].date, t: p.bars[i].time, pnl, R: pnl / stopPct, stopPct, bars: x.j - i, src,
      reason: x.reason, targetHit: x.tBar !== undefined, openIdx: i, closeIdx: x.j });
  }
  return rows;
}
export function runLbt(S, X, v = {}) {
  const rows = [];
  for (const s of S.symbols) for (const t of simLbt(s, X.prep[s], X.ict[s], v)) if (!spansJump(X.jumps, t)) rows.push(t);
  return rows;
}

// ---- point-in-time liquidity (the review's causal filter) ---------------------------------------------------------------------
export function liquidAt(bars, i, min = THIN_TURNOVER) {
  if (i < 262) return false;
  const t = bars.slice(i - 250, i).map((b) => b.close * b.volume).sort((x, y) => x - y);
  return (t[124] + t[125]) / 2 >= min;
}

// ---- metrics and rules -----------------------------------------------------------------------------------------------------------
export function mx(rows) {
  const m = met(rows), losers = rows.filter((r) => r.pnl <= 0);
  return { ...m, avgLoss: m.lost ? m.loss / m.lost : 0, stopShare: m.lost ? 100 * losers.filter((r) => r.reason === 'Stop').length / m.lost : 0, top5: met(dropTopWinners(rows)).net };
}
// PASS rules (pre-declared): all must hold, variant v vs baseline b on the same set
export function judge(b, v) {
  const r = {
    loss: -v.loss <= 0.9 * -b.loss,
    streak: v.streak <= b.streak,
    wr: v.wr >= 62,
    dd: v.dd >= b.dd,
    top5: v.top5 >= b.top5,
    count: v.n >= 0.5 * b.n,
  };
  return { ...r, pass: Object.values(r).every(Boolean) };
}
export const RULES = { loss: 'total loss ≥10% smaller', streak: 'streak ≤ base', wr: 'WR ≥ 62%', dd: 'DD not deeper', top5: 'net w/o top 5% ≥ base', count: 'trades ≥ 50% of base' };
// family pick on DISCOVERY: lowest total loss (closest to zero) among variants with WR >= 62%; none -> null (family fails)
export function pickVariant(cands, minWr = 62) {
  const ok = cands.filter((c) => c.m.wr >= minWr);
  if (!ok.length) return null;
  return ok.reduce((b, c) => (c.m.loss > b.m.loss ? c : b));
}
// "two best passing families" (fixed before the run): the largest relative total-loss reduction on DISCOVERY
export const lossCut = (b, v) => 100 * (1 - v.loss / b.loss);

// ---- formatting -------------------------------------------------------------------------------------------------------------------
const fi = (x) => Math.round(x).toLocaleString('en-US');
const sg = (x, d = 0) => (x >= 0 ? '+' : '-') + (d ? Math.abs(x).toFixed(d) : fi(Math.abs(x)));
function cols(m) {
  return [
    ['Trades', fi(m.n), m.n, 0], ['W / L', `${fi(m.wins)} / ${fi(m.lost)}`, 0, 0],
    ['WR', m.wr.toFixed(1) + '%', +m.wr.toFixed(1), 1], ['PF', m.pf.toFixed(2), +m.pf.toFixed(2), 1],
    ['Total Win', sg(m.win) + '%', Math.round(m.win), 1], ['Total Loss', sg(m.loss) + '%', Math.round(m.loss), 1],
    ['Net', sg(m.net) + '%', Math.round(m.net), 1], ['Avg Loss', sg(m.avgLoss, 2) + '%', +m.avgLoss.toFixed(2), 1],
    ['Avg R', sg(m.avgR, 2), +m.avgR.toFixed(2), 1], ['Streak', String(m.streak), m.streak, -1], ['Max DD', sg(m.dd) + '%', Math.round(m.dd), 1],
    ['Full stops % of losers', m.stopShare.toFixed(1) + '%', +m.stopShare.toFixed(1), -1], ['Net w/o top 5%', sg(m.top5) + '%', Math.round(m.top5), 1],
  ];
}
const HEAD = (first) => [`| ${first} | ` + cols(mx([])).map((c) => c[0]).join(' | ') + ' |', '| :--- |' + ' :---: |'.repeat(cols(mx([])).length)];
const plain = (label, m) => `| ${label} | ` + cols(m).map((c) => c[1]).join(' | ') + ' |';
const mark = (o, nv, dir) => (dir === 0 || o === nv ? '' : (nv - o) * dir > 0 ? ' 🟢⬆' : ' 🔴⬇');
const cmp = (label, b, v) => `| ${label} | ` + cols(b).map((c, k) => { const x = cols(v)[k]; return c[1] === x[1] ? x[1] : `${c[1]} → **${x[1]}**${mark(c[2], x[2], c[3])}`; }).join(' | ') + ' |';
const yesNo = (x) => (x ? '✅' : '❌');

// ---- main -------------------------------------------------------------------------------------------------------------------------
export const SETS = ['DISCOVERY', 'CONFIRM-1', 'CONFIRM-2'];
function main() {
  const args = parseArgs(), t0 = Date.now();
  const dataDir = path.resolve(args.data || 'data/egx-div'), extraDir = path.resolve(args.extra || path.join(path.dirname(dataDir), 'egx-div-extra'));
  const L = [], o = (...s) => L.push(...(s.length ? s : ['']));
  const S = loadEgx100(dataDir), X = context(S, AXES_LBT);
  const E = loadExtra(extraDir, dataDir), XE = context(E, AXES_LBT);
  const last = (U) => new Date(Math.max(...U.symbols.map((s) => (U.bars[s].length ? Date.parse(U.bars[s].at(-1).date) : 0)))).toISOString().slice(0, 10);
  o(`<!-- loss-before-target.mjs | EGX100 ${S.symbols.length} stocks to ${last(S)} | extra ${E.symbols.length} stocks to ${last(E)} -->`, '');

  // split of one full-history run into the three sets
  const split = (rowsU, rowsE) => ({
    DISCOVERY: rowsU.filter((r) => r.open < CUT),
    'CONFIRM-1': rowsU.filter((r) => r.open >= CUT),
    'CONFIRM-2': rowsE.filter((r) => liquidAt(E.bars[r.sym], r.openIdx)),
  });
  const run = (v) => { const u = runLbt(S, X, v), e = runLbt(E, XE, v); return { all: u, sets: split(u, e), allE: e }; };

  // engine check
  const key = (r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(9)}`;
  const base = run({});
  const ref = runSet(S, X, DEFAULT).rows, refE = runSet(E, XE, DEFAULT).rows;
  const same = (a, b) => { const A = new Set(a.map(key)), B = new Set(b.map(key)); return [...A].filter((k) => !B.has(k)).length + [...B].filter((k) => !A.has(k)).length; };
  const dU = same(base.all, ref), dE = same(base.allE, refE);
  o('## Engine check', '', `simLbt(no variant) vs simOne(3/3/20/120): EGX100 ${base.all.length} vs ${ref.length} trades, ${dU} differ; extra ${base.allE.length} vs ${refE.length}, ${dE} differ: **${dU + dE === 0 ? 'identical' : 'DIFFERENT'}** (simOne = runBo(ONE_CFG), one-validate.mjs --test verify).`, '');
  const B = Object.fromEntries(SETS.map((s) => [s, mx(base.sets[s])]));
  o('## Baselines (shipped ONE, 3/3/20/120)', '', ...HEAD('Set'), plain('EGX100 all years (reference)', mx(base.all)), ...SETS.map((s) => plain(s, B[s])), '');
  o(`CONFIRM-2 liquid stocks traded: ${new Set(base.sets['CONFIRM-2'].map((r) => r.sym)).size}.`, '');

  // all variants
  const J = { baseline: B, families: {} }, picks = {};
  for (const [fk, F] of Object.entries(FAMILIES)) {
    o(`## ${fk}: ${F.name}`, '');
    const res = F.variants.map((v) => { const r = run(v); return { v, k: vKey(v), r, m: Object.fromEntries(SETS.map((s) => [s, mx(r.sets[s])])) }; });
    for (const s of SETS) {
      o(`### ${s}`, '', ...HEAD('Baseline → variant'));
      for (const x of res) o(cmp(x.k, B[s], x.m[s]));
      o('');
    }
    const pick = pickVariant(res.map((x) => ({ ...x, m: x.m.DISCOVERY })));
    o('**Selection on DISCOVERY** (lowest total loss among variants with WR ≥ 62%):', '', '| Variant | WR | Total loss | Eligible | Pick |', '|---|---|---|---|---|');
    for (const x of res) o(`| ${x.k} | ${x.m.DISCOVERY.wr.toFixed(1)}% | ${sg(x.m.DISCOVERY.loss)}% | ${yesNo(x.m.DISCOVERY.wr >= 62)} | ${pick && pick.k === x.k ? '**◆**' : ''} |`);
    o('');
    J.families[fk] = { name: F.name, variants: res.map((x) => ({ k: x.k, v: x.v, m: x.m })), pick: pick?.k ?? null };
    // information only (the verdict uses the pick): every variant against every rule on every set
    o('Rule check of every variant (information; the verdict uses the DISCOVERY pick only):', '', `| Variant | Set | ${Object.values(RULES).join(' | ')} | All |`, '|---|---|' + '---|'.repeat(Object.keys(RULES).length + 1));
    for (const x of res) for (const s of SETS) { const j = judge(B[s], x.m[s]); o(`| ${x.k} | ${s} | ${Object.keys(RULES).map((r) => yesNo(j[r])).join(' | ')} | ${j.pass ? 'PASS' : 'FAIL'} |`); }
    o('');
    J.families[fk].ruleCheck = Object.fromEntries(res.map((x) => [x.k, Object.fromEntries(SETS.map((s) => [s, judge(B[s], x.m[s])]))]));
    if (!pick) {
      o(`**${fk}: FAIL** — no variant reaches WR ≥ 62% on DISCOVERY.`, '');
      const info = pickVariant(res.map((x) => ({ ...x, m: x.m.DISCOVERY })), -Infinity), xi = res.find((y) => y.k === info.k);
      picks[fk] = { pass: false, none: true, info: xi };
      continue;
    }
    const x = res.find((y) => y.k === pick.k), jd = Object.fromEntries(SETS.map((s) => [s, judge(B[s], x.m[s])])), pass = SETS.every((s) => jd[s].pass);
    o(`**Pick: ${x.k}.** Rules per set:`, '', `| Set | ${Object.values(RULES).join(' | ')} | All |`, '|---|' + '---|'.repeat(Object.keys(RULES).length + 1));
    for (const s of SETS) o(`| ${s} | ${Object.keys(RULES).map((r) => yesNo(jd[s][r])).join(' | ')} | **${jd[s].pass ? 'PASS' : 'FAIL'}** |`);
    o('', `**${fk} (${x.k}): ${pass ? 'PASS' : 'FAIL'}**`, '');
    picks[fk] = { pass, x, jd };
    J.families[fk].judge = jd; J.families[fk].pass = pass;
  }

  // combination ("second look")
  const passing = Object.entries(picks).filter(([, p]) => p.pass).sort((a, b) => lossCut(B.DISCOVERY, b[1].x.m.DISCOVERY) - lossCut(B.DISCOVERY, a[1].x.m.DISCOVERY));
  o('## Combination (second look)', '');
  if (passing.length < 2) o(`Only ${passing.length} famil${passing.length === 1 ? 'y passes' : 'ies pass'}: no combination test (protocol: only if ≥ 2 pass).`, '');
  else {
    const [[fa, a], [fb, b]] = passing, v = combine(a.x.v, b.x.v), r = run(v), m = Object.fromEntries(SETS.map((s) => [s, mx(r.sets[s])]));
    const jd = Object.fromEntries(SETS.map((s) => [s, judge(B[s], m[s])])), pass = SETS.every((s) => jd[s].pass);
    o(`The two passing families with the largest DISCOVERY total-loss cut: ${fa} and ${fb} → **${vKey(v)}**.`, '', ...HEAD('Set: baseline → combination'));
    for (const s of SETS) o(cmp(s, B[s], m[s]));
    o('', `| Set | ${Object.values(RULES).join(' | ')} | All |`, '|---|' + '---|'.repeat(Object.keys(RULES).length + 1));
    for (const s of SETS) o(`| ${s} | ${Object.keys(RULES).map((k) => yesNo(jd[s][k])).join(' | ')} | **${jd[s].pass ? 'PASS' : 'FAIL'}** |`);
    o('', `**Second look (${vKey(v)}): ${pass ? 'PASS' : 'FAIL'}**`, '');
    J.combo = { k: vKey(v), m, jd, pass };
  }

  // per-year, EGX100, picks vs baseline
  // the family's pick; a family without a pick is shown with its lowest-loss DISCOVERY variant ignoring the WR gate, marked †
  const pk = Object.entries(picks).map(([f, p]) => [f, p.x ? p : { x: p.info, info: true }]).filter(([, p]) => p.x);
  o('## Per year, EGX100 (picks vs baseline; every year in-sample)', '');
  o('Each cell: trades / WR / PF / total loss / net / streak. Bold = the variant made the year\'s total loss smaller. † = the family has no pick (no variant reached WR ≥ 62% on DISCOVERY); shown for information is its lowest-loss DISCOVERY variant with the WR gate ignored.', '');
  o(`| Year | Baseline | ${pk.map(([f, p]) => `${f}: ${p.x.k}${p.info ? ' †' : ''}`).join(' | ')} |`, '|---|' + '---|'.repeat(pk.length + 1));
  const years = [...new Set(base.all.map((r) => r.open.slice(0, 4)))].sort();
  const cell = (m) => `${m.n} / ${m.wr.toFixed(1)}% / ${m.pf.toFixed(2)} / ${sg(m.loss)} / ${sg(m.net)} / ${m.streak}`;
  J.perYear = {};
  for (const y of years) {
    const mb = mx(base.all.filter((r) => r.open.startsWith(y)));
    const vs = pk.map(([, p]) => mx(p.x.r.all.filter((r) => r.open.startsWith(y))));
    J.perYear[y] = { base: mb, picks: Object.fromEntries(pk.map(([f], k) => [f, vs[k]])) };
    o(`| ${y} | ${cell(mb)} | ${vs.map((m) => (m.loss > mb.loss ? `**${cell(m)}**` : cell(m))).join(' | ')} |`);
  }
  o('');

  // where each pick acts: trades with the same stock and entry date in both runs (EGX100, all years)
  o('## Where each pick acts (EGX100 all years, trades with the same stock and entry date in both runs)', '');
  o('| Pick | Common entries | Baseline losers made smaller | Loss saved % | Baseline winners turned into losers | Baseline winners made smaller (still winners) | Win given up % | Net of the common trades % |', '|---|---|---|---|---|---|---|---|');
  const bmap = new Map(base.all.map((r) => [r.sym + '|' + r.open, r]));
  for (const [f, p] of pk) {
    let n = 0, sv = 0, saved = 0, flip = 0, shr = 0, gave = 0, d = 0;
    for (const r of p.x.r.all) {
      const b0 = bmap.get(r.sym + '|' + r.open); if (!b0) continue; n++; d += r.pnl - b0.pnl;
      if (b0.pnl <= 0 && r.pnl > b0.pnl) { sv++; saved += r.pnl - b0.pnl; }
      if (b0.pnl > 0 && r.pnl <= 0) { flip++; gave += b0.pnl - r.pnl; } else if (b0.pnl > 0 && r.pnl < b0.pnl) { shr++; gave += b0.pnl - r.pnl; }
    }
    o(`| ${f}: ${p.x.k}${p.info ? ' †' : ''} | ${fi(n)} | ${fi(sv)} | ${sg(saved)} | ${fi(flip)} | ${fi(shr)} | ${sg(-gave)} | ${sg(d)} |`);
  }
  o('', `<!-- run time ${((Date.now() - t0) / 1000).toFixed(0)} s -->`);
  const text = L.join('\n');
  if (args.out) fs.writeFileSync(args.out, text + '\n');
  if (args.json) fs.writeFileSync(args.json, JSON.stringify(J, null, 1));
  process.stdout.write(text + '\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) main();
