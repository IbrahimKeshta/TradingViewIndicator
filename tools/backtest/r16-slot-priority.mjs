// Round 16 "slot priority for ONE" (protocol docs/backtests/2026-12-16-r16-slot-priority-protocol.md, commit 355d3d0). Research only:
// Pine, ThndrX and the shipped model are not touched. EXAM stocks are never loaded by the researcher.
//
//   node tools/backtest/r16-slot-priority.mjs --data <egx-div> --extra <egx-div-extra> --step parity    [--out f.md] [--json f.json] [--cut YYYY-MM-DD]
//   node tools/backtest/r16-slot-priority.mjs --data <egx-div> --extra <egx-div-extra> --step log       [--out f.md] [--json f.json]
//   node tools/backtest/r16-slot-priority.mjs --data <egx-div> --extra <egx-div-extra> --step wf        [--out f.md] [--json f.json] [--cut YYYY-MM-DD]
//   node tools/backtest/r16-slot-priority.mjs --data <egx-div> --extra <egx-div-extra> --step synthetic [--out f.md] [--json f.json]
//   node tools/backtest/r16-slot-priority.mjs ... --exam --confirm-exam --model <id>   # coordinator only; never run by the researcher
//   --cut YYYY-MM-DD truncates every bar series at that date before anything is computed (truncation test).
//
// ---- Operational definitions, written and committed before any round-16 result was read ----------------------------------------------
// Signals, exits, fills: ONE's, unchanged (rounds 6-15). Universe EGX100 + the 96 OPEN extras (point-in-time liquid entries). The
//   candidate set of the book = ONE's valid trades (r15 runAll15 at the base setting = run6(ONE_M, 'r6'), asserted 0 differ): each row
//   is one ONE signal (signal bar i, entry O[i+1], 3-ATR stop, 1/3 at +3 ATR when the high clears it by max(tick, 0.1%), SMA20 runner
//   from signal+4, cap signal+120; slippage 0.1% EGX30 / 0.2% others per side; 0.30% commission). Only the BOOK's choice changes.
// Book (book16): the r12 eqSim12 sized sim made explicit day by day. 1% risk on the 3-ATR stop, maxPos slots (8 primary, 10 reported),
//   1x gross (notional <= free cash = E - sum of open notionals; skip if < 1% of E). On each date d: positions whose close date <= d are
//   settled first (close order; E += notional x pnl); then the day's candidates are ranked and take free slots in rank order. Candidate
//   = a ONE signal whose signal date is d (fresh) or a waiting signal (queue). One position per stock (a candidate whose stock is held
//   is not taken that day). Rank = the variant's key, then the signal bar's time, then the tie key: seed s = rng(9000 + s) drawn once
//   per input row in array order (exactly eqSim12's draw, so B-RND seed s = shuf12's tie order s, asserted), or alphabetical (sym).
//   Sized metrics are the mean of the 20 tie orders s = 1..20 (and min / max); trade stats are those of the trades the book TAKES,
//   averaged over the 20 tie orders. CAGR years = from `from` to the last close of the candidate rows (eqSim12's rule).
// Ranking keys (on the signal bar i, bars <= i only; NaN ranks last):
//   K1 signal type: BO / PB / TR by ONE's net per trade in the training window (ONE trades opened >= 2001, closed before the test
//      year; ties in declared order BO, PB, TR). Whole-record (hindsight) rows use ONE's 2008-2026 record. The order is re-learned
//      each walk-forward year and used for that year's signals.
//   K2 Astra long score (astraSeries, script defaults), higher first.  K3 beta to EGX30, 250 bars (r10 features.beta, computed as a
//      rolling series, equal to betaAt to 1e-8, asserted), lower first.  K4 distance below the 52-week high = 1 - C[i] / max(H[i-249..i]),
//      closer (smaller) first.  K5 stop distance 3 x ATR[i] / C[i], smaller first.  K6 60-bar median traded value (close x volume,
//      bars i-59..i), higher first.
//   KC composite = sum over K2..K5 of the signal's cross-sectional percentile on its signal date (direction-adjusted, 1 = best;
//      percentile = (members worse + 0.5 x members equal) / members); members = every universe stock with a bar on that date, bar
//      index >= 260 and all four keys finite. A missing component counts 0.5. KC percentile = the same formula on the members' KC.
//   B-RND = no key (tie order only) = today's sim.  B-FAM = EGX30 members (today's EGX30 list; hindsight membership, stated) first,
//      then K6 higher first.  RS (random-score control) = a uniform score per row from rng(160000 + seed), drawn in input-row order.
// Queue W (W0 / W3 / W5): an unfilled signal stays eligible on its stock's bars q = i+1 .. i+W. On a date d where the stock has bar q
//   it competes (same key, ranked with that day's fresh signals) and, if it gets a slot, is bought at O[q+1] and managed as a ONE trade
//   from that fill: exit12 anchored at q (stop = fill - 3 x ATR[i], 1/3 at fill + 3 x ATR[i], runner from q+4, cap q+120), signal-bar
//   ATR, own costs; the row's open = date(q). It is dropped for good when C[q] > C[i] + ATR[i], when q > i + W, when the delayed trade
//   would still be open at the data end, or when it spans an unadjusted restructuring or fails point-in-time liquidity at q. Under a
//   W0 rule the queue is empty (the rule of the day's year applies).
// Swap S (KC, W0, hold age H in {10, 20, 40}): when all slots are full and a FRESH signal's KC percentile >= 2/3, close the weakest
//   eligible open position and buy the signal. Eligible: on the position stock's last bar idx <= d: held >= H bars (idx - signal bar,
//   the entry bar counting 1), C[idx] < fill, and no close on entry bar..idx at or above fill + ATR. Weakest = the lowest C[idx] / fill
//   (ties: the earlier entry). The position is sold at O[idx+1] (its row becomes a 'Swap' trade, close = date(idx+1), costs as any
//   exit; a 1/3 already banked at +3 ATR is kept), and settles on that date; its slot and cash are free for the new signal at once. No
//   swap if no position is eligible or the new signal still cannot be sized. Swapped trades are counted as trades.
// Variants: 7 keys x 3 windows = 21 (`K1-W0` .. `KC-W5`) + `S10`, `S20`, `S40` = 24 (cap 24, asserted). Neighbours: adjacent W at the
//   same key; adjacent hold age for S. Baselines B-RND, B-FAM (reference); RS controls are not selectable.
// Training windows (selection): one book per variant and tie order from 2001-01-01 on all ONE signals; the window for test year Y is
//   that book's own path up to Y-01-01: trades taken and CLOSED before Y, equity and DD from the book's settlements before Y, CAGR
//   years to the last candidate close before Y (decisions are causal, so this equals a book stopped at Y; trades still open at Y are
//   excluded, as rows not closed). 8 slots.
// Selection (per window, vs B-RND on that window): qualifies when CAGR (mean of 20) > B-RND's 20-seed MAX; DD (mean) >= B-RND's mean;
//   WR >= B-RND's mean - 0.5; loss/trade and avg loser >= B-RND's means; median win >= B-RND's - 0.5 pt; mean shuffled entry-order
//   streak (each tie order's own key breaks entry ties) <= B-RND's mean; the variant's and every neighbour's CAGR > B-RND's mean.
//   Score = CAGR; pick = best qualifying (ties: declared order). None -> B-RND. 2008 FORCED TO B-RND (asserted).
// Record: one continuous 8-slot book from 2008-01-01 on ONE's 2008-2026 signals; on date d the rule of pick(year(d)) applies (K1 with
//   that year's order). Mean of 20 tie orders. Per-year DD = the book's own path within the calendar year (peak reset to the year's
//   opening equity), mean of 20. Periods: 2008-2019 = path to the last settlement before 2020 (CAGR from 2008-01-01); 2020-2026 = E_end
//   / E at 2020-01-01 (CAGR from 2020-01-01); trade stats of trades opened in the period.
// Gate (record vs B-RND record, 8 slots): 1 CAGR > B-RND's 20-seed max AND > B-FAM's mean, final equity (mean) > B-RND's max final;
//   2 loss/trade, avg loser and total loss of taken trades better (strictly) than B-RND's means; 3 DD (mean) shallower than B-RND's mean
//   AND per-year DD >= B-RND's per-year mean - 2 in >= 15/19 years; 4 WR >= B-RND's mean, mean shuffled entry AND exit streaks <=
//   B-RND's, median win >= B-RND's - 0.5; 5 2008-2019 and 2020-2026 each: period CAGR > B-RND's mean and > B-FAM's, and item 4;
//   6 random-score record control (picked years ranked by RS with the same W / S; 20 seeds) below the pick's CAGR in >= 18/20, AND the
//   10-slot record keeps CAGR > B-RND10's mean (does not reverse item 1); double costs (0.60%, 2x slippage, same picks) reported;
//   7 every picked year's pick had passing neighbours AND every picked model qualified in >= 1 window ending <= 2017 (test year <= 2018).
//   PASS = 1-7. PROMISING = 2 and 4 hold and misses only by: 1 CAGR > B-RND's mean (not max) with final > mean; 3 DD >= mean - 1 and
//   >= 13/19 years; 6 >= 16/20 with the 10-slot item kept; 7 <= 2 years without passing neighbours with the pre-2018 test met; 5 has no
//   margin. Else FAIL.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from './egx100-common.mjs';
import { spansJump } from './standard-report.mjs';
import { slipFor, rng, dropTopWinners } from './one-validate.mjs';
import { liquidAt } from './loss-before-target.mjs';
import { splitExtra, CUT } from './research-split.mjs';
import { loadList } from './rd-breakout.mjs';
import { streakAt, asOf } from './r5-hybrid.mjs';
import { ctx6, run6, ONE_M, parity, YEARS, WF_FROM, TRAIN_FROM } from './r6-f04.mjs';
import { streakExit } from './r8-f04.mjs';
import { E30, shuffleBars, REC_TO, features as features9 } from './r9-stocks.mjs';
import { exit12, ONE_K, shuf12, eqSim12 } from './r12-one-loss.mjs';
import { load13 } from './r13-entry-select.mjs';
import { runAll15, rec15, COMM } from './r15-in-trade-adds.mjs';
import { astraSeries } from './research/astra/astra-check.mjs';

export const CAP = 24;
export const KEYS = ['K1', 'K2', 'K3', 'K4', 'K5', 'K6', 'KC'];
export const WS = [0, 3, 5];
export const HS = [10, 20, 40];
export const SEEDS = 20;
export const SLOTS = [...KEYS.flatMap((k) => WS.map((w) => `${k}-W${w}`)), ...HS.map((h) => `S${h}`)];
export const BASE = 'B-RND', FAM = 'B-FAM';
export const SRC0 = ['BO', 'PB', 'TR'];
export const E30SET = new Set(E30);
export function knobsOf(id, order = SRC0) {
  if (id === BASE) return Object.freeze({ key: 'RND', W: 0, S: null });
  if (id === FAM) return Object.freeze({ key: 'FAM', W: 0, S: null });
  let m = /^(K[1-6C])-W(\d)$/.exec(id);
  if (m && KEYS.includes(m[1]) && WS.includes(+m[2])) return Object.freeze({ key: m[1], W: +m[2], S: null, ...(m[1] === 'K1' ? { order: [...order] } : {}) });
  m = /^S(\d+)$/.exec(id);
  if (m && HS.includes(+m[1])) return Object.freeze({ key: 'KC', W: 0, S: +m[1] });
  throw new Error('unknown variant ' + id);
}
export function neighbours(id) {
  if (id === BASE || id === FAM) return [];
  const m = /^(K[1-6C])-W(\d)$/.exec(id);
  if (m) { const k = WS.indexOf(+m[2]); return [WS[k - 1], WS[k + 1]].filter((x) => x != null).map((w) => `${m[1]}-W${w}`); }
  const k = HS.indexOf(+id.slice(1)); return [HS[k - 1], HS[k + 1]].filter((x) => x != null).map((h) => `S${h}`);
}
export const famOf = (id) => (id === BASE || id === FAM ? id : id[0] === 'S' ? 'S' : id.split('-')[0]);
const KDESC = { K1: 'signal type by training net/trade', K2: 'Astra long score, higher first', K3: 'beta to EGX30 (250 d), lower first', K4: 'distance below the 52-week high, closer first',
  K5: 'stop distance 3 ATR / close, smaller first', K6: '60-day median traded value, higher first', KC: 'composite rank of K2+K3+K4+K5' };
export function describe(id) {
  if (id === BASE) return 'ONE, same-day ties in random order (today\'s sim)';
  if (id === FAM) return 'ONE, EGX30 members first, then higher 60-day median traded value';
  const k = knobsOf(id);
  if (k.S) return `ONE ranked by KC (${KDESC.KC}), same day only; when full, swap out the weakest position under water ≥ ${k.S} bars that never closed ≥ entry + 1 ATR for a KC top-third signal`;
  return `ONE ranked by ${k.key} (${KDESC[k.key]}), ${k.W ? `signals wait up to ${k.W} bars for a slot` : 'same day only'}`;
}

// ---- features --------------------------------------------------------------------------------------------------------------------------
// rolling 250-bar beta (window k in [i-249, i], i >= 251, >= 150 valid pairs), the same pairs as r9 features.beta
export function betaSeries(st) {
  if (st._beta16) return st._beta16;
  const p = st.p, C = p.C, n = C.length, IX = st.IX, dates = p.bars.map((b) => b.date), out = new Float64Array(n).fill(NaN);
  if (!IX) { st._beta16 = out; return out; }
  const ok = new Uint8Array(n), xs = new Float64Array(n), ys = new Float64Array(n);
  for (let k = 1; k < n; k++) {
    const a = asOf(IX.dates, dates[k]), b = asOf(IX.dates, dates[k - 1]);
    if (a < 1 || b < 0 || a === b || IX.dates[a] !== dates[k]) continue;
    ok[k] = 1; xs[k] = Math.log(IX.c[a] / IX.c[b]); ys[k] = Math.log(C[k] / C[k - 1]);
  }
  let c = 0, bad = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
  const add = (k, s) => { if (!ok[k]) return; if (!Number.isFinite(xs[k]) || !Number.isFinite(ys[k])) { bad += s; c += s; return; } c += s; sx += s * xs[k]; sy += s * ys[k]; sxx += s * xs[k] * xs[k]; sxy += s * xs[k] * ys[k]; };
  for (let i = 0; i < n; i++) {
    add(i, 1); if (i - 250 >= 0) add(i - 250, -1);
    if (i < 251 || c < 150) continue;
    if (bad) { out[i] = NaN; continue; }
    // exact two-pass on the window (the running sums select the bars; the value is recomputed centred for 1e-12 agreement)
    let mx = 0, my = 0, m = 0; for (let k = i - 249; k <= i; k++) if (ok[k]) { mx += xs[k]; my += ys[k]; m++; }
    mx /= m; my /= m; let a = 0, b = 0; for (let k = i - 249; k <= i; k++) if (ok[k]) { a += (xs[k] - mx) * (ys[k] - my); b += (xs[k] - mx) ** 2; }
    out[i] = b > 0 ? a / b : NaN;
  }
  st._beta16 = out; return out;
}
export function dist52Series(st) {
  if (st._d16) return st._d16;
  const p = st.p, C = p.C, H = p.H, n = C.length, out = new Float64Array(n).fill(NaN), dq = [];
  for (let i = 0; i < n; i++) {
    while (dq.length && H[dq[dq.length - 1]] <= H[i]) dq.pop(); dq.push(i); while (dq[0] <= i - 250) dq.shift();
    if (i >= 249 && H[dq[0]] > 0) out[i] = 1 - C[i] / H[dq[0]];
  }
  st._d16 = out; return out;
}
export function tv60(st, i) {
  if (i < 59) return NaN; const a = []; for (let k = i - 59; k <= i; k++) a.push(st.bars[k].close * (st.bars[k].volume || 0));
  a.sort((x, y) => x - y); return (a[29] + a[30]) / 2;
}
export function dateIdx(st) {
  if (!st._di16) { st._di16 = new Map(st.p.bars.map((b, k) => [b.date, k])); st._dates16 = st.p.bars.map((b) => b.date); }
  return st._di16;
}
export function lastLE(st, d) { dateIdx(st); const D = st._dates16; let lo = 0, hi = D.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (D[m] <= d) { r = m; lo = m + 1; } else hi = m - 1; } return r; }
// raw key values of a stock at bar i: [K2, K3, K4, K5] with direction (+1 higher better, -1 lower better)
export const XDIR = [1, -1, -1, -1];
export function rawKeys(st, i) { const p = st.p; return [st.astra?.ls?.[i] ?? NaN, betaSeries(st)[i], dist52Series(st)[i], 3 * p.atr[i] / p.C[i]]; }
export function pctOf(sorted, v, dir) {   // sorted ascending; share of members worse than v (+ half the ties)
  if (!Number.isFinite(v) || !sorted.length) return 0.5;
  let lo = 0, hi = sorted.length; while (lo < hi) { const m = (lo + hi) >> 1; if (sorted[m] < v) lo = m + 1; else hi = m; } const below = lo;
  lo = below; hi = sorted.length; while (lo < hi) { const m = (lo + hi) >> 1; if (sorted[m] <= v) lo = m + 1; else hi = m; } const eq = lo - below, above = sorted.length - below - eq;
  return ((dir > 0 ? below : above) + 0.5 * eq) / sorted.length;
}
// cross-section of a date: per key the sorted member values, and the members' sorted KC values
export function crossSection(stocks, d) {
  const vals = [[], [], [], []], mem = [];
  for (const st of stocks) { const i = dateIdx(st).get(d); if (i === undefined || i < 260) continue; const v = rawKeys(st, i); if (v.every(Number.isFinite)) { mem.push(v); v.forEach((x, k) => vals[k].push(x)); } }
  for (const a of vals) a.sort((x, y) => x - y);
  const kcOf = (v) => v.reduce((s, x, k) => s + pctOf(vals[k], x, XDIR[k]), 0);
  const kcs = mem.map(kcOf).sort((x, y) => x - y);
  return { n: mem.length, vals, kcs, kcOf };
}
// features of every candidate row (cached by sym|signal bar)
export function featFactory(stocks) {
  const bySym = new Map(stocks.map((s) => [s.sym, s])), xs = new Map(), cache = new Map();
  const xsOf = (d) => { if (!xs.has(d)) xs.set(d, crossSection(stocks, d)); return xs.get(d); };
  const f = (r) => {
    const k = `${r.sym}|${r.sigIdx ?? r.openIdx}`;
    if (!cache.has(k)) {
      const st = bySym.get(r.sym), i = r.sigIdx ?? r.openIdx, v = rawKeys(st, i), X = xsOf(st.p.bars[i].date), kc = X.kcOf(v);
      cache.set(k, { src: r.src, k2: v[0], k3: v[1], k4: v[2], k5: v[3], k6: tv60(st, i), kc, kcPct: pctOf(X.kcs, kc, 1), xsN: X.n, e30: E30SET.has(r.sym) });
    }
    return cache.get(k);
  };
  return { f, bySym, xsOf };
}
// K1 order: ONE's net per trade by source on the given rows (ties: BO, PB, TR)
export function srcOrder(rows) {
  const s = Object.fromEntries(SRC0.map((x) => [x, { n: 0, net: 0 }]));
  for (const r of rows) if (s[r.src]) { s[r.src].n++; s[r.src].net += r.pnl; }
  const npt = (x) => (s[x].n ? s[x].net / s[x].n : -Infinity);
  return [...SRC0].sort((a, b) => npt(b) - npt(a) || SRC0.indexOf(a) - SRC0.indexOf(b));
}
export const orderAsOf = (oneRows, Y) => srcOrder(oneRows.filter((r) => r.open >= TRAIN_FROM && r.close < `${Y}-01-01`));
// rank vector (smaller = earlier); NaN -> last
const fin = (x) => (Number.isFinite(x) ? x : Infinity);
export function rankVec(kn, ft, score) {
  switch (kn.key) {
    case 'RND': return [0];
    case 'FAM': return [ft.e30 ? 0 : 1, fin(-ft.k6)];
    case 'K1': { const k = kn.order.indexOf(ft.src); return [k < 0 ? Infinity : k]; }
    case 'K2': return [fin(-ft.k2)];
    case 'K3': return [fin(ft.k3)];
    case 'K4': return [fin(ft.k4)];
    case 'K5': return [fin(ft.k5)];
    case 'K6': return [fin(-ft.k6)];
    case 'KC': return [fin(-ft.kc)];
    case 'RS': return [fin(-score)];
    default: throw new Error('unknown key ' + kn.key);
  }
}

// ---- trades: delayed (queue) and swapped -------------------------------------------------------------------------------------------
const bufOf = (st) => { const tick = st.mintick ?? 0.01; return (x) => x + Math.max(tick, 0.001 * x); };
const costOf = (st, cost) => ({ comm: cost?.comm ?? COMM, slip: (slipFor(st.sym) / 100) * (cost?.slipMul ?? 1) });
export function delayedTrade(st, r, q, cost = null) {
  if (!st._dl16) st._dl16 = new Map();
  const ck = `${r.sigIdx ?? r.openIdx}|${q}|${cost ? `${cost.comm}/${cost.slipMul}` : ''}`;
  if (!st._dl16.has(ck)) st._dl16.set(ck, delayed0(st, r, q, cost));
  return st._dl16.get(ck);
}
function delayed0(st, r, q, cost) {
  const p = st.p, i = r.sigIdx ?? r.openIdx, a = p.atr[i], n = p.C.length;
  if (q + 1 >= n) return null;
  const ef = p.O[q + 1]; if (!(ef > 0)) return null;
  const x = exit12(p, st.d, q, q + 1, ef, true, ef, a, ONE_K, 1, bufOf(st));
  if (!x) return null;
  const { comm, slip } = costOf(st, cost), pnl = 100 * ((x.legs[0].val * (1 - slip)) / (ef * (1 + slip)) - 1) - comm, stopPct = 100 * 3 * a / ef;
  const row = { sym: st.sym, open: p.bars[q].date, close: p.bars[x.j].date, t: p.bars[q].time, pnl, R: pnl / stopPct, stopPct, bars: x.j - q, src: r.src, reason: x.reason,
    targetHit: x.act >= 0, openIdx: q, closeIdx: x.j, entryIdx: q + 1, sigIdx: i, sigDate: p.bars[i].date, e: ef, e1: ef, a, act: x.act, dep: 1, delay: q - i, orig: r.orig ?? r };
  return st.valid(row) ? row : null;
}
// swap-eligibility of an open row on the stock's bar idx (<= d)
export function swapOk(st, r, idx, H) {
  const p = st.p, C = p.C;
  if (idx < 0 || idx + 1 >= p.C.length || idx + 1 > r.closeIdx || !(p.O[idx + 1] > 0)) return false;
  if (idx - r.openIdx < H) return false;
  if (!(C[idx] < r.e)) return false;
  for (let k = r.entryIdx; k <= idx; k++) if (C[k] >= r.e + r.a) return false;
  return true;
}
export function swapRow(st, r, idx, cost = null) {
  const p = st.p, Os = p.O[idx + 1], lvl = r.e1 + 3 * r.a, armed = r.act >= 0 && r.act <= idx, val = armed ? lvl / 3 + (2 / 3) * Os : Os;
  const { comm, slip } = costOf(st, cost), pnl = 100 * ((val * (1 - slip)) / (r.e * (1 + slip)) - 1) - comm;
  return { ...r, close: p.bars[idx + 1].date, closeIdx: idx + 1, pnl, R: pnl / r.stopPct, bars: idx + 1 - r.openIdx, reason: armed ? 'Target, then Swap' : 'Swap', swapped: true, orig: r.orig ?? r };
}

// ---- the book ------------------------------------------------------------------------------------------------------------------------
// rows: candidate ONE rows (canonical engine order). o: { maxPos, from, seed (null = alphabetical ties), ruleAt(d) -> knobs, feat(row),
//   bySym, cost, scoreSeed (RS), noLev, risk, calendar }
export function book16(rows, o) {
  const { maxPos = 8, from = WF_FROM, seed = null, ruleAt, feat, bySym, cost = null, scoreSeed = null, noLev = true, risk = 0.01 } = o;
  const tie = new Map(); if (seed != null) { const r = rng(seed); for (const x of rows) tie.set(x, r()); }
  const score = new Map(); if (scoreSeed != null) { const r = rng(160000 + scoreSeed); for (const x of rows) score.set(x, r()); }
  const T = rows.filter((r) => r.open >= from), byDate = new Map();
  for (const r of T) { if (!byDate.has(r.open)) byDate.set(r.open, []); byDate.get(r.open).push(r); }
  let last = T.reduce((m, r) => (r.close > m ? r.close : m), from);
  const cal = o.calendar ? o.calendar.filter((d) => d >= from) : [...byDate.keys()].sort();
  let E = 1, peak = 1, dd = 0, nSwap = 0, nDelay = 0, nDrop = 0;
  const open = [], closing = [], taken = [], ev = [], held = new Set();
  let queue = [];
  const settleOne = (x) => { E += x.notional * x.row.pnl / 100; if (E > peak) peak = E; dd = Math.min(dd, E / peak - 1); ev.push({ d: x.row.close, E, dd, peak }); };
  const settle = (d) => {
    const byC = (a, b) => (a.row.close < b.row.close ? -1 : a.row.close > b.row.close ? 1 : 0);
    open.sort(byC); closing.sort(byC);
    for (;;) {
      const a = open.length && open[0].row.close <= d ? open[0] : null, b = closing.length && closing[0].row.close <= d ? closing[0] : null;
      if (!a && !b) break;
      if (a && (!b || a.row.close <= b.row.close)) { open.shift(); held.delete(a.row.sym); settleOne(a); } else { closing.shift(); settleOne(b); }
    }
  };
  const tieCmp = seed != null ? (a, b) => tie.get(a.base) - tie.get(b.base) : (a, b) => (a.r.sym < b.r.sym ? -1 : a.r.sym > b.r.sym ? 1 : 0);
  const usedCash = () => open.reduce((s, x) => s + x.notional * (x.row.dep ?? 1), 0);
  const sizeOf = (row, used) => { const dep = row.dep ?? 1; let nt = risk * E / (row.stopPct / 100); if (noLev) { nt = Math.min(nt, Math.max(0, E - used) / dep); if (nt * dep < 0.01 * E) return 0; } return nt; };
  for (const d of cal) {
    const fresh = byDate.get(d);
    if (!fresh && !queue.length) continue;
    settle(d);
    const kn = ruleAt(d);
    if (!kn.W) queue = [];
    const cands = [];
    if (fresh) for (const r of fresh) cands.push({ r, base: r, fresh: true, st: bySym.get(r.sym), q: r.openIdx });
    if (kn.W) {
      for (const w of queue) {
        const st = w.st, i = w.r.openIdx, q = dateIdx(st).get(d);
        if (q === undefined) { if (lastLE(st, d) > i + kn.W) w.dead = true; continue; }
        if (q <= i) continue;
        if (q > i + kn.W) { w.dead = true; continue; }
        if (st.p.C[q] > st.p.C[i] + st.p.atr[i]) { w.dead = true; nDrop++; continue; }
        cands.push({ r: w.r, base: w.r, fresh: false, st, q, w });
      }
      queue = queue.filter((w) => !w.dead);
    }
    if (!cands.length) continue;
    for (const c of cands) { c.ft = kn.key === 'RND' || kn.key === 'RS' ? null : feat(c.r); c.v = rankVec(kn, c.ft, score.get(c.base)); }
    cands.sort((a, b) => { for (let k = 0; k < a.v.length; k++) if (a.v[k] !== b.v[k]) return a.v[k] < b.v[k] ? -1 : 1; return a.base.t - b.base.t || tieCmp(a, b); });
    const toQueue = (c) => { if (c.fresh && kn.W) queue.push({ r: c.r, st: c.st }); };
    for (const c of cands) {
      if (held.has(c.r.sym)) { toQueue(c); continue; }
      let swapOut = null;
      if (open.length >= maxPos) {
        const top3 = kn.S && c.fresh && (kn.key === 'RS' ? score.get(c.base) >= 2 / 3 : (c.ft ?? feat(c.r)).kcPct >= 2 / 3);
        if (!top3) { toQueue(c); continue; }
        let best = null;
        for (const x of open) {
          const sx = bySym.get(x.row.sym), idx = lastLE(sx, d);
          if (!swapOk(sx, x.row, idx, kn.S)) continue;
          const u = sx.p.C[idx] / x.row.e;
          if (!best || u < best.u || (u === best.u && x.row.open < best.x.row.open)) best = { x, u, idx, sx };
        }
        if (!best) continue;
        swapOut = best;
      }
      let row = c.r;
      if (!c.fresh) { row = delayedTrade(c.st, c.r, c.q, cost); if (!row) { c.w.dead = true; nDrop++; continue; } }
      const used = usedCash() - (swapOut ? swapOut.x.notional * (swapOut.x.row.dep ?? 1) : 0);
      const nt = sizeOf(row, used);
      if (!nt) { if (c.fresh) toQueue(c); continue; }
      if (swapOut) {
        const k = open.indexOf(swapOut.x); open.splice(k, 1); held.delete(swapOut.x.row.sym);
        swapOut.x.row = { ...swapRow(swapOut.sx, swapOut.x.row, swapOut.idx, cost), swapAt: d }; closing.push(swapOut.x); nSwap++;
      }
      if (!c.fresh) { c.w.dead = true; nDelay++; }
      const pos = { row, notional: nt, base: c.base };
      open.push(pos); taken.push(pos); held.add(row.sym);
    }
    queue = queue.filter((w) => !w.dead);
  }
  settle('9999');
  for (const x of taken) if (x.row.close > last) last = x.row.close;
  const yrs = (Date.parse(last) - Date.parse(from)) / (365.25 * 864e5);
  return { taken, ev, from, last, final: E, cagr: 100 * (Math.pow(Math.max(E, 1e-9), 1 / yrs) - 1), dd: 100 * dd, nSwap, nDelay, nDrop, tie, seed, rows: T };
}

// ---- stats ---------------------------------------------------------------------------------------------------------------------------
const median = (a) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
function runMax(a) { let best = 0, cur = 0; for (const r of a) { if (r.pnl <= 0) { cur++; if (cur > best) best = cur; } else cur = 0; } return best; }
// trade stats of a list of taken positions (pos.row, pos.base) with the book's tie key
export function tstats(pos, tie = null) {
  const rows = pos.map((x) => x.row), n = rows.length, W = rows.filter((r) => r.pnl > 0).map((r) => r.pnl), Lq = rows.filter((r) => r.pnl <= 0).map((r) => r.pnl);
  const win = W.reduce((x, y) => x + y, 0), loss = Lq.reduce((x, y) => x + y, 0), net = win + loss, avgWin = W.length ? win / W.length : 0, avgLoss = Lq.length ? loss / Lq.length : 0;
  const tk = new Map(pos.map((x) => [x.row, tie && tie.size ? tie.get(x.base) : 0]));
  const sE = runMax([...rows].sort((a, b) => a.t - b.t || (tie && tie.size ? tk.get(a) - tk.get(b) : a.sym < b.sym ? -1 : 1)));
  const sX = runMax([...rows].sort((a, b) => (a.close < b.close ? -1 : a.close > b.close ? 1 : tie && tie.size ? tk.get(a) - tk.get(b) : a.sym < b.sym ? -1 : 1)));
  return { n, wins: W.length, wr: n ? 100 * W.length / n : 0, medWin: median(W), medLoss: median(Lq), avgWin, avgLoss, payoff: avgLoss ? avgWin / -avgLoss : 0,
    share02: n ? 100 * W.filter((x) => x <= 2).length / n : 0, win, loss, lossPT: n ? loss / n : 0, net, netPT: n ? net / n : 0,
    top5: n ? dropTopWinners(rows).reduce((s, r) => s + r.pnl, 0) : 0, pf: loss ? win / -loss : n ? 99 : 0,
    streakE: n ? streakAt(rows).n : 0, streakX: n ? streakExit(rows).n : 0, sE, sX, meanR: n ? mean(rows.map((r) => r.R)) : 0,
    swaps: rows.filter((r) => r.swapped).length, delayed: rows.filter((r) => r.delay).length };
}
// equity path helpers
const evBefore = (ev, d) => { let lo = 0, hi = ev.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (ev[m].d < d) { r = m; lo = m + 1; } else hi = m - 1; } return r; };
const yrsOf = (a, b) => (Date.parse(b) - Date.parse(a)) / (365.25 * 864e5);
export function pathYear(run, Y) {
  const k0 = evBefore(run.ev, `${Y}-01-01`), E0 = k0 >= 0 ? run.ev[k0].E : 1;
  let peak = E0, dd = 0, E = E0;
  for (let k = k0 + 1; k < run.ev.length && run.ev[k].d < `${Y + 1}-01-01`; k++) { E = run.ev[k].E; if (E > peak) peak = E; dd = Math.min(dd, E / peak - 1); }
  return { dd: 100 * dd, ret: 100 * (E / E0 - 1) };
}
// window ending at Y-01-01 (training): trades closed before Y; lastClose = last candidate close before Y
export function windowOf(run, Y, lastClose) {
  const D = `${Y}-01-01`, k = evBefore(run.ev, D), E = k >= 0 ? run.ev[k].E : 1, dd = k >= 0 ? run.ev[k].dd : 0, yrs = yrsOf(run.from, lastClose);
  return { ...tstats(run.taken.filter((x) => x.row.close < D), run.tie), cagr: 100 * (Math.pow(Math.max(E, 1e-9), 1 / yrs) - 1), dd: 100 * dd, final: E };
}
export function wholeOf(run) { return { ...tstats(run.taken, run.tie), cagr: run.cagr, dd: run.dd, final: run.final, nSwap: run.nSwap, nDelay: run.nDelay, nDrop: run.nDrop }; }
export function periodOf(run, k, lastPre, lastPost) {
  const kP = evBefore(run.ev, CUT), Epre = kP >= 0 ? run.ev[kP].E : 1;
  if (k === 'pre') {
    let peak = 1, dd = 0; for (let q = 0; q <= kP; q++) { const E = run.ev[q].E; if (E > peak) peak = E; dd = Math.min(dd, E / peak - 1); }
    return { ...tstats(run.taken.filter((x) => x.row.open < CUT), run.tie), cagr: 100 * (Math.pow(Epre, 1 / yrsOf(run.from, lastPre)) - 1), dd: 100 * dd, final: Epre };
  }
  let peak = Epre, dd = 0, E = Epre; for (let q = kP + 1; q < run.ev.length; q++) { E = run.ev[q].E; if (E > peak) peak = E; dd = Math.min(dd, E / peak - 1); }
  return { ...tstats(run.taken.filter((x) => x.row.open >= CUT), run.tie), cagr: 100 * (Math.pow(Math.max(E / Epre, 1e-9), 1 / yrsOf(CUT, lastPost)) - 1), dd: 100 * dd, final: E / Epre };
}
// mean over tie orders (+ min / max of the sized lines)
export function agg(list) {
  const out = {};
  for (const k of Object.keys(list[0])) if (typeof list[0][k] === 'number') out[k] = mean(list.map((x) => x[k]));
  for (const k of ['cagr', 'dd', 'final', 'streakE', 'streakX', 'sE', 'sX', 'n']) if (k in out) { out[k + 'Min'] = Math.min(...list.map((x) => x[k])); out[k + 'Max'] = Math.max(...list.map((x) => x[k])); }
  out.seeds = list.length;
  return out;
}

// ---- selection ---------------------------------------------------------------------------------------------------------------------------
export const WHY = ['CAGRmax', 'DD', 'WR', 'lossPT', 'avgLoss', 'medWin', 'streak', 'CAGRmean', 'nb'];
// sc(id) -> aggregated window stats of a slot or B-RND
export function selectWin16(sc, { forceBase = false, slots = SLOTS } = {}) {
  const b = sc(BASE);
  const tests = (s) => ({ CAGRmax: s.cagr > b.cagrMax, DD: s.dd >= b.dd, WR: s.wr >= b.wr - 0.5, lossPT: s.lossPT >= b.lossPT, avgLoss: s.avgLoss >= b.avgLoss,
    medWin: s.medWin >= b.medWin - 0.5, streak: s.sE <= b.sE, CAGRmean: s.cagr > b.cagr });
  const scores = slots.map((id) => {
    const s = sc(id), t = tests(s), nb = neighbours(id).map((x) => ({ id: x, ok: sc(x).n > 0 && sc(x).cagr > b.cagr }));
    const why = WHY.filter((w) => (w === 'nb' ? !nb.every((x) => x.ok) : !t[w]));
    return { id, ...s, nb, qualifies: s.n > 0 && !why.length, why };
  });
  const top = scores.filter((s) => s.qualifies).reduce((x, s) => (!x || s.cagr > x.cagr ? s : x), null);
  const pick = forceBase ? null : top;
  return { base: b, scores, pick: pick ? pick.id : BASE, fallback: !pick, forced: forceBase, wouldPick: top ? top.id : BASE };
}
export const selectYear16 = (Y, scOf, opt = {}) => ({ Y, ...selectWin16((id) => scOf(id, Y), { forceBase: Y === 2008, ...opt }) });

// ---- gate ---------------------------------------------------------------------------------------------------------------------------------
const g4of = (v, b) => v.wr >= b.wr && v.sE <= b.sE && v.sX <= b.sX && v.medWin >= b.medWin - 0.5;
export const RULES16 = { g1: '1 CAGR > B-RND max & B-FAM, final ↑', g2: '2 loss/t, avg loser, total loss ↓', g3: '3 DD shallower, ≥15/19 yrs', g4: '4 WR, streaks, med win', g5: '5 both periods 1 (vs mean) + 4', g6: '6 RS control ≥18/20, 10-slot', g7: '7 robust, pre-2018' };
// b, v, f: aggregated record stats (B-RND, PICK, B-FAM); yb / yv: per-year { dd } means; sp: { pre: [b, v, f], post: [b, v, f] }; ctl: { beat }; s10: { v, b }
export function gate16(b, v, f, yb, yv, sp, ctl, s10, robust) {
  const yearsOk = YEARS.filter((Y) => yv[Y].dd >= yb[Y].dd - 2).length;
  const dD = v.dd - b.dd;
  const per = ['pre', 'post'].map((k) => { const [pb, pv, pf] = sp[k]; return { k, g1: pv.cagr > pb.cagr && pv.cagr > pf.cagr && pv.final > pb.final, g4: g4of(pv, pb) }; });
  const g = {
    g1: v.cagr > b.cagrMax && v.cagr > f.cagr && v.final > b.finalMax,
    g2: v.lossPT > b.lossPT && v.avgLoss > b.avgLoss && v.loss > b.loss,
    g3: dD > 0 && yearsOk >= 15,
    g4: g4of(v, b),
    g5: per.every((x) => x.g1 && x.g4),
    g6: ctl ? ctl.beat >= 18 && s10.v.cagr > s10.b.cagr : null,
    g7: robust.bad === 0 && robust.pre2018,
    yearsOk, dD, dC: v.cagr - b.cagr, dCmax: v.cagr - b.cagrMax, per,
  };
  const s1 = g.g1 || (v.cagr > b.cagr && v.final > b.final), s3 = g.g3 || (dD >= -1 && yearsOk >= 13), s5 = g.g5;
  const s6 = g.g6 === null || g.g6 || (ctl.beat >= 16 && s10.v.cagr > s10.b.cagr), s7 = g.g7 || (robust.bad <= 2 && robust.pre2018);
  const keys = ['g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7'].filter((k) => g[k] !== null);
  g.verdict = keys.every((k) => g[k]) ? 'PASS' : g.g2 && g.g4 && s1 && s3 && s5 && s6 && s7 ? 'PROMISING' : 'FAIL';
  g.miss = keys.filter((k) => !g[k]);
  return g;
}

// ---- formatting -----------------------------------------------------------------------------------------------------------------------
const fi = (x) => Math.round(x).toLocaleString('en-US');
const sg = (x, d = 0) => (!Number.isFinite(x) ? '—' : (x >= 0 ? '+' : '−') + (d ? Math.abs(x).toFixed(d) : fi(Math.abs(x))));
const pc = (x, d = 0) => (Number.isFinite(x) ? x.toFixed(d) + '%' : '—');
const yn = (x) => (x === null ? '—' : x ? '✅' : '❌');
const mk = (v, b, dir) => (!dir || v === b ? '' : (dir > 0 ? v > b : v < b) ? ' 🟢' : ' 🔴');
// [header, text, comparable value (rounded as shown), direction]
const COLA = [['Taken', (m) => fi(m.n), null, 0], ['WR', (m) => m.wr.toFixed(1) + '%', (m) => +m.wr.toFixed(1), 1], ['Med win', (m) => sg(m.medWin, 2) + '%', (m) => +m.medWin.toFixed(2), 1],
  ['Med loss', (m) => sg(m.medLoss, 2) + '%', (m) => +m.medLoss.toFixed(2), 1], ['Payoff', (m) => m.payoff.toFixed(2), (m) => +m.payoff.toFixed(2), 1],
  ['0–2% wins', (m) => m.share02.toFixed(1) + '%', (m) => +m.share02.toFixed(1), -1], ['Avg loser', (m) => sg(m.avgLoss, 2) + '%', (m) => +m.avgLoss.toFixed(2), 1],
  ['Loss/trade', (m) => sg(m.lossPT, 2) + '%', (m) => +m.lossPT.toFixed(2), 1], ['Total loss', (m) => sg(m.loss) + '%', (m) => Math.round(m.loss), 1]];
const COLB = [['Net', (m) => sg(m.net) + '%', (m) => Math.round(m.net), 1], ['Net w/o top 5%', (m) => sg(m.top5) + '%', (m) => Math.round(m.top5), 1], ['PF', (m) => m.pf.toFixed(2), (m) => +m.pf.toFixed(2), 1],
  ['Streak E alpha / shuf', (m) => `${m.streakE.toFixed(1)} / ${m.sE.toFixed(1)}`, (m) => +m.sE.toFixed(1), -1], ['Streak X alpha / shuf', (m) => `${m.streakX.toFixed(1)} / ${m.sX.toFixed(1)}`, (m) => +m.sX.toFixed(1), -1],
  ['CAGR mean (min…max)', (m) => `${m.cagr.toFixed(2)}% (${m.cagrMin.toFixed(1)}…${m.cagrMax.toFixed(1)})`, (m) => +m.cagr.toFixed(2), 1], ['DD mean', (m) => m.dd.toFixed(2) + '%', (m) => +m.dd.toFixed(2), 1],
  ['Final', (m) => m.final.toFixed(2), (m) => +m.final.toFixed(2), 1]];
export function table16(o, list, ref = 0, cols = [['(a) Taken trades: quality', COLA], ['(b) Money, streaks, sized book (mean of 20 tie orders)', COLB]]) {
  const b = list[ref][1];
  for (const [title, C] of cols) {
    o(title, '', `| Model | ${C.map((c) => c[0]).join(' | ')} |`, '|---|' + '---|'.repeat(C.length));
    list.forEach(([lab, m], k) => o(`| ${k === ref ? `**${lab}**` : lab} | ${C.map(([, f, val, dir]) => (k === ref ? `**${f(m)}**` : f(m) + (val ? mk(val(m), val(b), dir) : ''))).join(' | ')} |`));
    o('');
  }
}
const slimA = (m) => Object.fromEntries(Object.entries(m).filter(([, v]) => typeof v === 'number').map(([k, v]) => [k, +v.toFixed(6)]));

// ---- loading and the run factory ----------------------------------------------------------------------------------------------------------
export function load16(args) { const L = load13(args); L.stockIdx = new Map(L.stocks.map((s, k) => [s.sym, k])); return L; }
export function calendarOf(stocks) { const s = new Set(); for (const st of stocks) for (const b of st.p.bars) s.add(b.date); return [...s].sort(); }
export function factory16(L, cost = null) {
  const F = featFactory(L.stocks), cal = L.calendar ?? (L.calendar = calendarOf(L.stocks));
  const all = runAll15(L.stocks, null, { cost }), rec = rec15(all), train = all.filter((r) => r.open >= TRAIN_FROM && r.open <= REC_TO);
  const closes = train.map((r) => r.close).sort();
  const lastBefore = (d) => { let lo = 0, hi = closes.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (closes[m] < d) { r = m; lo = m + 1; } else hi = m - 1; } return r >= 0 ? closes[r] : TRAIN_FROM; };
  const cache = new Map();
  const runs = (key, mkRule, { start = 'rec', maxPos = 8, rs = false, seeds = SEEDS } = {}) => {
    const ck = `${key}|${start}|${maxPos}|${rs}|${seeds}`;
    if (!cache.has(ck)) {
      const rows = start === 'rec' ? rec : train, from = start === 'rec' ? WF_FROM : TRAIN_FROM, out = [];
      for (let s = 1; s <= seeds; s++) out.push(book16(rows, { maxPos, from, seed: 9000 + s, ruleAt: mkRule, feat: F.f, bySym: F.bySym, cost, calendar: cal, scoreSeed: rs ? s : null }));
      cache.set(ck, out);
    }
    return cache.get(ck);
  };
  const fixed = (id, order) => { const kn = knobsOf(id, order); return () => kn; };
  return { F, all, rec, train, runs, fixed, lastBefore, cal, cost, cacheSize: () => cache.size };
}

// ---- parity -------------------------------------------------------------------------------------------------------------------------------
const keyOf = (r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(9)}`;
function checkParity(L, R, o) {
  const one6 = [...run6(L.U, L.X, ONE_M, 'r6'), ...run6(L.E, L.XE, ONE_M, 'r6', true)], dif = parity(one6, R.all);
  o(`- Parity: the candidate set (r15 engine at the base setting) ${fi(R.all.length)} trades vs round-6 run6(ONE_M, 'r6') ${fi(one6.length)} trades (EGX100 + 96 OPEN extras, all years): ${dif} differ: **${dif ? 'DIFFERENT' : 'identical'}**.`);
  if (dif) throw new Error('ONE parity failed');
  // book16 at B-RND reproduces eqSim12 (r12 / r15 sized sim) per tie order, at 10 and 8 slots, and alphabetical
  const J = { n6: one6.length, n: R.all.length, dif, rec: R.rec.length };
  for (const mp of [10, 8]) {
    let maxd = 0; const c = [], d = [];
    const runs = R.runs(BASE, R.fixed(BASE), { maxPos: mp });
    runs.forEach((run, k) => {
      const e = eqSim12(R.rec, { risk: 0.01, maxPos: mp, noLev: true, from: WF_FROM, rand: rng(9000 + k + 1) });
      maxd = Math.max(maxd, Math.abs(e.cagr - run.cagr), Math.abs(e.dd - run.dd), Math.abs(e.final - run.final), Math.abs(e.taken - run.taken.length));
      c.push(run.cagr); d.push(run.dd);
    });
    const a = book16(R.rec, { maxPos: mp, from: WF_FROM, seed: null, ruleAt: R.fixed(BASE), feat: R.F.f, bySym: R.F.bySym, calendar: R.cal }), ea = eqSim12(R.rec, { risk: 0.01, maxPos: mp, noLev: true, from: WF_FROM });
    const da = Math.max(Math.abs(a.cagr - ea.cagr), Math.abs(a.dd - ea.dd), Math.abs(a.taken.length - ea.taken));
    const sh = mp === 10 ? shuf12(R.rec, WF_FROM) : null;
    o(`- B-RND book at ${mp} slots vs eqSim12 (same tie draws rng(9000+s), s = 1..20): max |difference| over CAGR / DD / final / taken = ${maxd.toExponential(2)}; alphabetical ties ${da.toExponential(2)} (book ${a.cagr.toFixed(4)}% / ${a.dd.toFixed(4)}%, ${a.taken.length} taken). B-RND ${mp} slots: CAGR mean ${mean(c).toFixed(2)}% (min ${Math.min(...c).toFixed(2)}, max ${Math.max(...c).toFixed(2)}), DD mean ${mean(d).toFixed(2)}%, taken ${mean(runs.map((x) => x.taken.length)).toFixed(1)} of ${fi(R.rec.length)} (${pc(100 * mean(runs.map((x) => x.taken.length)) / R.rec.length, 1)}).${sh ? ` shuf12 (rounds 12–15 function): ${sh.cagr.toFixed(2)}% / ${sh.dd.toFixed(2)}%.` : ''}`);
    if (maxd > 1e-9 || da > 1e-9) throw new Error(`B-RND book parity failed at ${mp} slots`);
    J[`s${mp}`] = { maxd, alpha: da, cagr: mean(c), cagrMin: Math.min(...c), cagrMax: Math.max(...c), dd: mean(d), taken: mean(runs.map((x) => x.taken.length)) };
  }
  o('- Published (round 15, data to 2026-12-16): ONE 4,268 record trades; 10-slot sized shuffle mean 13.18% / −35.72%; the book takes 1,049 (24.6%).', '');
  return J;
}
function betaParity(L, R, o) {
  let mx = 0, cnt = 0;
  for (const r of R.rec) { const st = R.F.bySym.get(r.sym), a = betaSeries(st)[r.openIdx], b = features9(st).beta(r.openIdx); if (Number.isFinite(a) !== Number.isFinite(b)) mx = Infinity; else if (Number.isFinite(a)) { mx = Math.max(mx, Math.abs(a - b)); cnt++; } }
  o(`- K3 beta series vs r9/r10 features.beta on every record signal bar: ${cnt} finite, max |difference| ${mx.toExponential(2)} (NaN pattern ${Number.isFinite(mx) ? 'identical' : 'DIFFERENT'}).`);
  if (!(mx < 1e-8)) throw new Error('beta parity failed');
  const ft = R.rec.map((r) => R.F.f(r)), fin2 = (k) => ft.filter((x) => Number.isFinite(x[k])).length;
  o(`- Key coverage on the ${fi(R.rec.length)} record signals: K2 ${fin2('k2')}, K3 ${fin2('k3')}, K4 ${fin2('k4')}, K5 ${fin2('k5')}, K6 ${fin2('k6')} finite; cross-section size per signal date ${Math.min(...ft.map((x) => x.xsN))}…${Math.max(...ft.map((x) => x.xsN))} (mean ${mean(ft.map((x) => x.xsN)).toFixed(1)}); KC top third (percentile ≥ 2/3): ${ft.filter((x) => x.kcPct >= 2 / 3).length}; EGX30 signals ${ft.filter((x) => x.e30).length}.`, '');
  return { beta: mx, cnt };
}
function stepParity(L, o) {
  const R = factory16(L); o('## Parity and baseline reproduction', '');
  const J = { parity: checkParity(L, R, o) }; J.beta = betaParity(L, R, o);
  const ties = new Map(); for (const r of R.rec) { if (!ties.has(r.open)) ties.set(r.open, new Set()); ties.get(r.open).add(r.t); }
  const multiT = [...ties.values()].filter((s) => s.size > 1).length;
  o(`- Signal dates with more than one bar time among their signals: ${multiT} (0 = same-day signals compete only through the key and the tie order).`, '');
  J.multiT = multiT;
  return J;
}

// ---- log (whole record, hindsight) --------------------------------------------------------------------------------------------------------
function recStats(runs) { return agg(runs.map(wholeOf)); }
function stepLog(L, o) {
  const R = factory16(L), J = {};
  o('## 1. Parity and baseline reproduction', ''); J.parity = checkParity(L, R, o); J.beta = betaParity(L, R, o);
  const ordW = srcOrder(R.rec);
  o(`K1 order on the whole record (hindsight, ONE's 2008–2026 net per trade by source): ${ordW.join(' > ')}.`, '');
  const ids = [BASE, FAM, ...SLOTS], M = { 8: {}, 10: {} }, RUN = { 8: {}, 10: {} };
  for (const mp of [8, 10]) for (const id of ids) { RUN[mp][id] = R.runs(id + (id.startsWith('K1') ? ordW.join('') : ''), R.fixed(id, ordW), { maxPos: mp }); M[mp][id] = recStats(RUN[mp][id]); }
  const W = selectWin16((id) => M[8][id]);
  const q = new Map(W.scores.map((s) => [s.id, s]));
  o('## 2. Whole-record log of every variant run (2008–2026 signals, EGX100 + 96 OPEN extras, real fills; HINDSIGHT, information — the walk-forward never reads this)', '',
    `${SLOTS.length} concrete variants (cap ${CAP}) + B-RND + B-FAM. Stats are of the trades the book TAKES, mean of 20 tie orders (rng(9000+s)); CAGR min…max over the 20. Streak alpha = alphabetical ties, shuf = each tie order's own key (mean of 20). Q = meets the round's selection rule on the whole window vs B-RND (CAGR > B-RND's 20-seed max, DD not deeper than its mean, WR ≥ mean − 0.5, loss/trade and avg loser not worse, median win ≥ − 0.5, shuffled entry streak ≤, variant and neighbours' CAGR > B-RND's mean). 🟢/🔴 vs B-RND (first row). 0–2% wins = share of ALL taken trades.`, '');
  for (const mp of [8, 10]) {
    o(`### ${mp} slots${mp === 8 ? ' (primary)' : ' (reported)'}`, '');
    table16(o, ids.map((id) => [`${id}${mp === 8 && q.get(id)?.qualifies ? ' Q' : ''}`, M[mp][id]]));
  }
  o('Why each slot misses the selection rule on the whole window (8 slots): ' + W.scores.map((s) => `${s.id} ${s.qualifies ? 'Q' : s.why.join('+')}`).join('; ') + '.', '');
  o('Variant definitions: ' + ids.map((id) => `${id} = ${describe(id)}`).join('; ') + '.', '');
  o('Neighbours: ' + SLOTS.map((id) => `${id} [${neighbours(id).join(', ')}]`).join('; ') + '.', '');
  // mechanism counters
  o('## 3. What each mechanism did (8 slots, mean of 20 tie orders)', '', '| Variant | Taken | Delayed fills (queue) | Queue drops (close > signal close + 1 ATR, or no valid trade) | Swaps | Taken also in B-RND (seed-matched mean share) | Taken signals by source BO / PB / TR | EGX30 share of taken |', '|---|---|---|---|---|---|---|---|');
  J.mech = {};
  for (const id of ids) {
    const runs = RUN[8][id], br = RUN[8][BASE];
    const ov = mean(runs.map((run, k) => { const S = new Set(br[k].taken.map((x) => x.base)); return run.taken.length ? 100 * run.taken.filter((x) => S.has(x.base)).length / run.taken.length : 0; }));
    const src = (s) => mean(runs.map((run) => run.taken.filter((x) => x.row.src === s).length));
    const e30 = mean(runs.map((run) => (run.taken.length ? 100 * run.taken.filter((x) => E30SET.has(x.row.sym)).length / run.taken.length : 0)));
    o(`| ${id} | ${M[8][id].n.toFixed(1)} | ${mean(runs.map((r) => r.nDelay)).toFixed(1)} | ${mean(runs.map((r) => r.nDrop)).toFixed(1)} | ${mean(runs.map((r) => r.nSwap)).toFixed(1)} | ${ov.toFixed(1)}% | ${src('BO').toFixed(0)} / ${src('PB').toFixed(0)} / ${src('TR').toFixed(0)} | ${e30.toFixed(1)}% |`);
    J.mech[id] = { delayed: mean(runs.map((r) => r.nDelay)), drops: mean(runs.map((r) => r.nDrop)), swaps: mean(runs.map((r) => r.nSwap)), overlap: ov, e30 };
  }
  o('');
  // random-score controls per mechanism
  o('## 4. Random-score controls per mechanism (whole record, 8 slots; 20 seeds: score rng(160000+s), tie order s; information — the gate uses the walk-forward record\'s control)', '',
    'RS = every signal ranked by a uniform random score, with the same queue window / swap rule (swap fires for a random score ≥ 2/3). Beats = RS seeds whose CAGR is below the variant\'s mean CAGR.', '',
    '| Mechanism | RS CAGR min … max (mean) | RS DD mean | RS WR mean | RS loss/trade mean | Variants with this mechanism: beats RS seeds (of 20) |', '|---|---|---|---|---|---|');
  J.rs = {};
  const mechs = [['W0', { key: 'RS', W: 0, S: null }, SLOTS.filter((x) => x.endsWith('-W0'))], ['W3', { key: 'RS', W: 3, S: null }, SLOTS.filter((x) => x.endsWith('-W3'))], ['W5', { key: 'RS', W: 5, S: null }, SLOTS.filter((x) => x.endsWith('-W5'))],
    ...HS.map((h) => [`S${h}`, { key: 'RS', W: 0, S: h }, [`S${h}`]])];
  for (const [lab, kn, vs] of mechs) {
    const runs = R.runs(`RS-${lab}`, () => kn, { maxPos: 8, rs: true }), w = runs.map(wholeOf), c = w.map((x) => x.cagr);
    const beats = vs.map((id) => `${id} ${c.filter((x) => x < M[8][id].cagr).length}`);
    o(`| ${lab} | ${Math.min(...c).toFixed(2)} … ${Math.max(...c).toFixed(2)}% (${mean(c).toFixed(2)}) | ${mean(w.map((x) => x.dd)).toFixed(2)}% | ${mean(w.map((x) => x.wr)).toFixed(1)}% | ${sg(mean(w.map((x) => x.lossPT)), 2)}% | ${beats.join(', ')} |`);
    J.rs[lab] = { cagr: c, dd: w.map((x) => x.dd), beats };
  }
  o('', `B-RND for reference: CAGR ${M[8][BASE].cagrMin.toFixed(2)} … ${M[8][BASE].cagrMax.toFixed(2)}% (${M[8][BASE].cagr.toFixed(2)}).`, '');
  // win-size audit per family
  o('## 5. Win-size audit by family (whole record, 8 slots, taken trades; information)', '', '| Family | Variants | Median win (range) | ≥ B-RND − 0.5? | ≥ |median loss|? | |Median loss| (range) | Payoff (range) | 0–2% wins (range) | WR (range) | Avg loser (range) |', '|---|---|---|---|---|---|---|---|---|---|');
  const rg = (a, f, d = 1) => `${Math.min(...a.map(f)).toFixed(d)} … ${Math.max(...a.map(f)).toFixed(d)}`;
  for (const fm of [BASE, FAM, ...KEYS, 'S']) {
    const list = ids.filter((id) => famOf(id) === fm), a = list.map((id) => M[8][id]);
    o(`| ${fm} | ${a.length} | ${rg(a, (m) => m.medWin, 2)}% | ${a.filter((m) => m.medWin >= M[8][BASE].medWin - 0.5).length}/${a.length} | ${a.filter((m) => m.medWin >= Math.abs(m.medLoss)).length}/${a.length} | ${rg(a, (m) => Math.abs(m.medLoss), 2)}% | ${rg(a, (m) => m.payoff, 2)} | ${rg(a, (m) => m.share02)}% | ${rg(a, (m) => m.wr)}% | ${rg(a, (m) => m.avgLoss, 2)}% |`);
  }
  o('');
  // period split
  const lastPre = R.lastBefore(CUT), lastPost = R.rec.reduce((m, r) => (r.close > m ? r.close : m), '');
  o('## 6. Pre-2020 / 2020+ split per variant (whole record, 8 slots, taken trades opened in the period; period CAGR / DD from the book\'s own path; information)', '',
    '| Variant | < 2020: taken / WR / med win / loss/trade / avg loser / shuffled streak E / CAGR / DD | 2020+: same |', '|---|---|---|');
  const cellP = (m) => `${m.n.toFixed(0)} / ${m.wr.toFixed(1)}% / ${sg(m.medWin, 2)}% / ${sg(m.lossPT, 2)}% / ${sg(m.avgLoss, 2)}% / ${m.sE.toFixed(1)} / ${m.cagr.toFixed(2)}% / ${m.dd.toFixed(1)}%`;
  J.split = {};
  for (const id of ids) {
    const pre = agg(RUN[8][id].map((r) => periodOf(r, 'pre', lastPre, lastPost))), post = agg(RUN[8][id].map((r) => periodOf(r, 'post', lastPre, lastPost)));
    o(`| ${id} | ${cellP(pre)} | ${cellP(post)} |`); J.split[id] = { pre: slimA(pre), post: slimA(post) };
  }
  o('', `Concrete variants simulated in this step: ${SLOTS.length} (cap ${CAP}): ${SLOTS.join(', ')}; plus B-RND, B-FAM and ${mechs.length} × 20 random-score control runs; 8 and 10 slots.`, '');
  J.whole = Object.fromEntries(ids.map((id) => [id, { describe: describe(id), m8: slimA(M[8][id]), m10: slimA(M[10][id]), q: !!q.get(id)?.qualifies, why: q.get(id)?.why ?? null }]));
  J.k1order = ordW;
  return J;
}

// ---- walk-forward -----------------------------------------------------------------------------------------------------------------------------
function trainScorer(R) {
  const cache = new Map();
  return (id, Y) => {
    const ord = id.startsWith('K1') ? orderAsOf(R.train, Y) : null, key = `${id}|${ord ? ord.join('') : ''}|${Y}`;
    if (!cache.has(key)) {
      const runs = R.runs(`${id}${ord ? ord.join('') : ''}`, R.fixed(id, ord ?? SRC0), { start: 'train', maxPos: 8 }), lc = R.lastBefore(`${Y}-01-01`);
      cache.set(key, agg(runs.map((r) => windowOf(r, Y, lc))));
    }
    return cache.get(key);
  };
}
export function recordRule(picks, orders) {
  const m = new Map(picks.map((p) => [String(p.Y), knobsOf(p.pick, orders?.[p.Y] ?? SRC0)])), b = knobsOf(BASE);
  return (d) => m.get(d.slice(0, 4)) || b;
}
export function rsRule(picks) {
  const m = new Map(picks.map((p) => { const k = knobsOf(p.pick); return [String(p.Y), p.pick === BASE ? k : { key: 'RS', W: k.W, S: k.S }]; })), b = knobsOf(BASE);
  return (d) => m.get(d.slice(0, 4)) || b;
}
function stepWf(L, o) {
  const R = factory16(L), J = {};
  o('## 1. Parity and baseline reproduction', ''); J.parity = checkParity(L, R, o);
  const years = L.cut ? YEARS.filter((Y) => `${Y}-01-01` <= L.cut) : YEARS, sc = trainScorer(R);
  const picks = years.map((Y) => selectYear16(Y, sc));
  if (picks[0].Y !== 2008 || picks[0].pick !== BASE || !picks[0].forced) throw new Error('2008 must be forced to B-RND');
  const orders = Object.fromEntries(years.map((Y) => [Y, orderAsOf(R.train, Y)]));
  o('## 2. Walk-forward picks (each from the 2001-start 8-slot book\'s trades CLOSED before the test year; mean of 20 tie orders)', '',
    '| Test year | K1 order | B-RND train: taken / WR / med win / loss/t / avg loser / streak / DD / CAGR mean (max) | Pick | Pick train: same | Qualifying |', '|---|---|---|---|---|---|');
  const cell = (s) => `${s.n.toFixed(0)} / ${s.wr.toFixed(1)}% / ${sg(s.medWin, 2)}% / ${sg(s.lossPT, 2)}% / ${sg(s.avgLoss, 2)}% / ${s.sE.toFixed(1)} / ${s.dd.toFixed(1)}% / ${s.cagr.toFixed(2)}% (${s.cagrMax.toFixed(2)})`;
  for (const pk of picks) {
    const ps = pk.scores.find((s) => s.id === pk.pick);
    o(`| ${pk.Y} | ${orders[pk.Y].join('>')} | ${cell(pk.base)} | ${pk.forced ? `forced → B-RND (rule would pick ${pk.wouldPick})` : pk.fallback ? 'none qualifies → B-RND' : pk.pick} | ${ps ? cell(ps) : '—'} | ${pk.scores.filter((s) => s.qualifies).length} / ${pk.scores.length} |`);
  }
  const fb = picks.filter((p) => p.fallback).length;
  o('', `Fallback years (→ B-RND): ${fb} of ${picks.length} (${picks.filter((p) => p.fallback).map((p) => p.Y + (p.forced ? ' forced' : '')).join(', ')}).`, '');
  o('Slots missing each rule per year (' + WHY.join(' / ') + `, of ${SLOTS.length}): ` + picks.map((pk) => `${pk.Y} ${WHY.map((w) => pk.scores.filter((s) => s.why.includes(w)).length).join('/')}`).join('; ') + '.', '');
  const qualYears = {}; for (const pk of picks) for (const s of pk.scores) if (s.qualifies) (qualYears[s.id] ||= []).push(pk.Y);
  o('Years in which each slot qualified (test year): ' + (Object.entries(qualYears).map(([id, ys]) => `${id}: ${ys.join(', ')}`).join('; ') || 'none') + '.', '');
  // best CAGR margin over B-RND max per year (information)
  o('Best slot per window by CAGR vs B-RND\'s mean / max (information): ' + picks.map((pk) => { const b = pk.scores.reduce((x, s) => (!x || s.cagr > x.cagr ? s : x), null); return `${pk.Y} ${b.id} ${b.cagr.toFixed(2)} vs ${pk.base.cagr.toFixed(2)} / ${pk.base.cagrMax.toFixed(2)}`; }).join('; ') + '.', '');
  J.picks = picks.map((p) => ({ Y: p.Y, pick: p.pick, fallback: p.fallback, forced: p.forced, wouldPick: p.wouldPick, base: slimA(p.base), order: orders[p.Y],
    scores: p.scores.map((s) => ({ id: s.id, n: s.n, wr: s.wr, medWin: s.medWin, lossPT: s.lossPT, avgLoss: s.avgLoss, sE: s.sE, dd: s.dd, cagr: s.cagr, q: s.qualifies, why: s.why, nb: s.nb })) }));
  J.fallbackYears = fb; J.qualYears = qualYears;
  if (L.cut) { o(`Truncated run (--cut ${L.cut}): picks only; nothing else is computed.`, ''); return J; }
  // record
  const P = picks.map((p) => ({ Y: p.Y, pick: p.pick })), allBase = picks.every((p) => p.pick === BASE);
  const recRuns = (Rx, mp) => Rx.runs(allBase ? BASE : `WF:${JSON.stringify(P)}`, allBase ? Rx.fixed(BASE) : recordRule(P, orders), { maxPos: mp });
  const base8 = R.runs(BASE, R.fixed(BASE), { maxPos: 8 }), fam8 = R.runs(FAM, R.fixed(FAM), { maxPos: 8 }), pick8 = recRuns(R, 8);
  if (allBase && pick8 !== base8) throw new Error('all-B-RND record must be the B-RND runs');
  const mb = recStats(base8), mv = recStats(pick8), mf = recStats(fam8);
  const f4rows = rec15(L.r7.runBook(L.stocks, L.r7.DEF, L.Mk).rows);
  const f4 = agg(Array.from({ length: SEEDS }, (_, k) => wholeOf(book16(f4rows, { maxPos: 8, from: WF_FROM, seed: 9001 + k, ruleAt: R.fixed(BASE), feat: R.F.f, bySym: R.F.bySym, calendar: R.cal }))));
  const yOf = (runs) => Object.fromEntries(YEARS.map((Y) => { const a = runs.map((r) => pathYear(r, Y)); return [Y, { dd: mean(a.map((x) => x.dd)), ret: mean(a.map((x) => x.ret)) }]; }));
  const yb = yOf(base8), yv = yOf(pick8);
  const lastPre = R.lastBefore(CUT), lastPost = R.rec.reduce((m, r) => (r.close > m ? r.close : m), '');
  const per = (runs, k) => agg(runs.map((r) => periodOf(r, k, lastPre, lastPost)));
  const sp = { pre: [per(base8, 'pre'), per(pick8, 'pre'), per(fam8, 'pre')], post: [per(base8, 'post'), per(pick8, 'post'), per(fam8, 'post')] };
  const used = [...new Set(picks.filter((p) => !p.fallback).map((p) => p.pick))];
  const robustBad = picks.filter((p) => !p.fallback && !p.scores.find((s) => s.id === p.pick)?.nb.every((x) => x.ok)).length;
  const pre2018 = used.length > 0 && used.every((id) => (qualYears[id] || []).some((Y) => Y <= 2018));
  // controls
  const ctlRuns = used.length ? R.runs(`WFRS:${JSON.stringify(P)}`, rsRule(P), { maxPos: 8, rs: true }) : null;
  const ctl = ctlRuns ? { cagr: ctlRuns.map((r) => r.cagr), beat: ctlRuns.filter((r) => r.cagr < mv.cagr).length } : null;
  const b10 = recStats(R.runs(BASE, R.fixed(BASE), { maxPos: 10 })), v10 = recStats(recRuns(R, 10)), f10 = recStats(R.runs(FAM, R.fixed(FAM), { maxPos: 10 }));
  const g = gate16(mb, mv, mf, yb, yv, sp, ctl, { v: v10, b: b10 }, { bad: robustBad, pre2018 });
  const D = factory16(L, { comm: 0.60, slipMul: 2 }), bD = recStats(D.runs(BASE, D.fixed(BASE), { maxPos: 8 })), vD = recStats(recRuns(D, 8)), fD = recStats(D.runs(FAM, D.fixed(FAM), { maxPos: 8 }));
  o('## 3. Per-year table (8 slots; the book\'s own path within each calendar year, mean of 20 tie orders)', '', '| Year | B-RND ret / DD | PICK ret / DD | PICK DD ≥ B-RND − 2? | Pick |', '|---|---|---|---|---|');
  for (const Y of YEARS) o(`| ${Y} | ${sg(yb[Y].ret, 1)}% / ${yb[Y].dd.toFixed(1)}% | ${sg(yv[Y].ret, 1)}% / ${yv[Y].dd.toFixed(1)}% | ${yn(yv[Y].dd >= yb[Y].dd - 2)} | ${picks.find((p) => p.Y === Y)?.pick ?? '—'} |`);
  o('', '## 4. Full metrics (B-RND = ONE through the 8-slot book with random same-day order; PICK = walk-forward record; B-FAM and F-04L = reference rows, no selection; taken trades, mean of 20 tie orders)', '');
  o('### A. Whole record 2008–2026, 8 slots (the gate set)', ''); table16(o, [[BASE, mb], ['PICK', mv], [FAM, mf], ['F-04L (B-RND book)', f4]]);
  o('### B. Opened before 2020 (period path)', ''); table16(o, [[BASE, sp.pre[0]], ['PICK', sp.pre[1]], [FAM, sp.pre[2]]]);
  o('### C. Opened 2020 or later (period path)', ''); table16(o, [[BASE, sp.post[0]], ['PICK', sp.post[1]], [FAM, sp.post[2]]]);
  o('### D. 10 slots', ''); table16(o, [[BASE, b10], ['PICK', v10], [FAM, f10]]);
  o('### E. Double costs (0.60% commission, 2× slippage; same picks), 8 slots', ''); table16(o, [[BASE, bD], ['PICK', vD], [FAM, fD]]);
  o('## 5. Controls', '');
  if (ctl) o(`- Record random-score control (picked years ranked by a uniform random score with the pick's queue / swap mechanics; B-RND years unchanged; 20 seeds): CAGR ${Math.min(...ctl.cagr).toFixed(2)} … ${Math.max(...ctl.cagr).toFixed(2)}% (mean ${mean(ctl.cagr).toFixed(2)}) vs PICK ${mv.cagr.toFixed(2)}% → PICK above ${ctl.beat}/20.`);
  else o('- No year picked a variant (record = B-RND): no record control to run.');
  o(`- 10 slots: PICK ${v10.cagr.toFixed(2)}% vs B-RND10 mean ${b10.cagr.toFixed(2)}% (max ${b10.cagrMax.toFixed(2)}%), B-FAM10 ${f10.cagr.toFixed(2)}%.`,
    `- Double costs: PICK ${vD.cagr.toFixed(2)}% / ${vD.dd.toFixed(2)}% vs B-RND ${bD.cagr.toFixed(2)}% (max ${bD.cagrMax.toFixed(2)}) / ${bD.dd.toFixed(2)}%, B-FAM ${fD.cagr.toFixed(2)}%.`,
    `- Taken trades of the record: mean R ${sg(mv.meanR, 3)} vs B-RND ${sg(mb.meanR, 3)}.`, '');
  o('## 6. Plateau: each picked model and its neighbours on the whole record (hindsight, 8 slots; selection used only the training windows)', '');
  J.plateau = {};
  const ordW = srcOrder(R.rec);
  for (const id of used) {
    const list = [[BASE, mb], ...[id, ...neighbours(id)].map((x) => [x === id ? id : `${x} (nb)`, recStats(R.runs(x + (x.startsWith('K1') ? ordW.join('') : ''), R.fixed(x, ordW), { maxPos: 8 }))])];
    o(`### ${id} — ${describe(id)}`, ''); table16(o, list);
    J.plateau[id] = Object.fromEntries(list.map(([k, m]) => [k, slimA(m)]));
  }
  if (!used.length) o('No year picked a variant; nothing to show.', '');
  o('## 7. Gate (PICK record vs B-RND record, 8 slots, real fills, 2008–2026)', '', `| ${Object.values(RULES16).join(' | ')} | Years ok | Verdict |`, '|' + '---|'.repeat(9));
  o(`| ${['g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7'].map((k) => yn(g[k])).join(' | ')} | ${g.yearsOk}/19 | **${g.verdict}** |`, '');
  o(`Gate inputs: CAGR ${mv.cagr.toFixed(2)}% vs B-RND mean ${mb.cagr.toFixed(2)}% / max ${mb.cagrMax.toFixed(2)}% / B-FAM ${mf.cagr.toFixed(2)}%; final ${mv.final.toFixed(3)} vs B-RND max ${mb.finalMax.toFixed(3)} (mean ${mb.final.toFixed(3)}); loss/trade ${sg(mv.lossPT, 3)} vs ${sg(mb.lossPT, 3)}; avg loser ${sg(mv.avgLoss, 3)} vs ${sg(mb.avgLoss, 3)}; total loss ${sg(mv.loss)}% vs ${sg(mb.loss)}% (taken ${mv.n.toFixed(1)} vs ${mb.n.toFixed(1)}); DD ${mv.dd.toFixed(2)}% vs ${mb.dd.toFixed(2)}%; years ok ${g.yearsOk}/19; WR ${mv.wr.toFixed(2)}% vs ${mb.wr.toFixed(2)}%; shuffled streak E ${mv.sE.toFixed(2)} vs ${mb.sE.toFixed(2)}, X ${mv.sX.toFixed(2)} vs ${mb.sX.toFixed(2)}; median win ${sg(mv.medWin, 2)}% vs ${sg(mb.medWin, 2)}% (|median loss| ${Math.abs(mv.medLoss).toFixed(2)}% vs ${Math.abs(mb.medLoss).toFixed(2)}%); picked years without passing neighbours ${robustBad}; every pick qualified in a window ending ≤ 2017: ${used.length ? (pre2018 ? 'yes' : 'NO') : '— (no pick)'}.`, '');
  o('Item 5 by period: ' + g.per.map((x) => `${x.k === 'pre' ? '2008–2019' : '2020–2026'}: item 1 vs mean ${yn(x.g1)}, item 4 ${yn(x.g4)}`).join('; ') + '. ' + ['pre', 'post'].map((k) => { const [b, v, f] = sp[k]; return `${k === 'pre' ? '2008–2019' : '2020–2026'}: CAGR ${v.cagr.toFixed(2)}% vs B-RND ${b.cagr.toFixed(2)}% / B-FAM ${f.cagr.toFixed(2)}%, WR ${v.wr.toFixed(2)}% vs ${b.wr.toFixed(2)}%, streak E/X ${v.sE.toFixed(1)}/${v.sX.toFixed(1)} vs ${b.sE.toFixed(1)}/${b.sX.toFixed(1)}, median win ${sg(v.medWin, 2)}% vs ${sg(b.medWin, 2)}%`; }).join('. ') + '.', '');
  Object.assign(J, { base: slimA(mb), rec: slimA(mv), fam: slimA(mf), f04l: slimA(f4), yb, yv, gate: g, ctl, s10: { b: slimA(b10), v: slimA(v10), f: slimA(f10) },
    doubleCost: { b: slimA(bD), v: slimA(vD), f: slimA(fD) }, used, robustBad, pre2018, split: { pre: sp.pre.map(slimA), post: sp.post.map(slimA) }, orders });
  return J;
}

// ---- synthetic sanity ------------------------------------------------------------------------------------------------------------------
function stepSynthetic(L, o) {
  const S = { ...L.U, bars: Object.fromEntries(L.U.symbols.map((s, k) => [s, shuffleBars(L.U.bars[s], 9500 + k)])) }, XS6 = ctx6(S, L.Mk);
  const stocks = S.symbols.map((s) => ({ sym: s, p: XS6.prep[s], ict: XS6.ict[s], d: XS6.D[s], tr: XS6.T[s], bars: S.bars[s], mintick: S.meta[s]?.mintick ?? 0.01, liq: false, IX: L.Mk.IX, BR: L.Mk.BR, valid: (r) => !spansJump(XS6.jumps, r) }));
  for (const st of stocks) st.astra = astraSeries(st.bars);
  const R = factory16({ stocks }), J = {};
  o('## Synthetic-data sanity (shuffled EGX100 bars, r9 shuffleBars seeds 9500+k; EGX30 stays real; keys recomputed on the noise; 8 slots; information)', '',
    'A look-ahead in a key or a fill bug would show as a key clearly beating the random-score ranking (same mechanics) on noise. K5 (smaller stop first) can move CAGR mechanically through sizing (smaller stop = larger position); that is not an edge in the signal.', '',
    '| Model | Candidates | Taken | WR | Loss/trade | CAGR mean (min…max) | DD | RS control CAGR (min…max, mean) | Beats RS |', '|---|---|---|---|---|---|---|---|---|');
  const ids = [BASE, 'K1-W0', 'K2-W0', 'K3-W0', 'K4-W0', 'K5-W0', 'K6-W0', 'KC-W0', 'KC-W5', 'S20'], ordW = srcOrder(R.rec);
  for (const id of ids) {
    const m = recStats(R.runs(id, R.fixed(id, ordW), { maxPos: 8 })), kn = knobsOf(id);
    const c = R.runs(`RS-${kn.W}-${kn.S}`, () => ({ key: 'RS', W: kn.W, S: kn.S }), { maxPos: 8, rs: true }).map((r) => r.cagr), beat = c.filter((x) => x < m.cagr).length;
    o(`| ${id} | ${fi(R.rec.length)} | ${m.n.toFixed(0)} | ${m.wr.toFixed(1)}% | ${sg(m.lossPT, 2)}% | ${m.cagr.toFixed(2)}% (${m.cagrMin.toFixed(2)}…${m.cagrMax.toFixed(2)}) | ${m.dd.toFixed(1)}% | ${Math.min(...c).toFixed(2)}…${Math.max(...c).toFixed(2)} (${mean(c).toFixed(2)}) | ${beat}/20 |`);
    J[id] = { m: slimA(m), rs: c, beat };
  }
  o('');
  return J;
}

// EXAM entry point (coordinator only): a fixed variant vs B-RND on the EXAM stocks through the 8-slot book. Never run by the researcher.
function stepExam(L, o, args) {
  if (!args['confirm-exam']) throw new Error('EXAM is run once by the coordinator: add --confirm-exam');
  const S = loadList(splitExtra(L.extraDir).exam, L.extraDir, L.dataDir), XE6 = ctx6(S, L.Mk), id = args.model || BASE;
  const stocks = S.symbols.map((x) => ({ sym: x, p: XE6.prep[x], ict: XE6.ict[x], d: XE6.D[x], tr: XE6.T[x], bars: S.bars[x], mintick: S.meta[x]?.mintick ?? 0.01, liq: true, IX: L.Mk.IX, BR: L.Mk.BR,
    valid: (r) => !spansJump(XE6.jumps, r) && liquidAt(S.bars[x], r.openIdx) }));
  for (const s of stocks) s.astra = astraSeries(s.bars);
  const R = factory16({ stocks }), ordW = srcOrder(R.rec), b = recStats(R.runs(BASE, R.fixed(BASE), { maxPos: 8 })), v = recStats(R.runs(id, R.fixed(id, ordW), { maxPos: 8 }));
  o(`## EXAM (second look): ${id} vs B-RND on ${S.symbols.length} stocks, 8-slot book, real fills, liquid entries`, ''); table16(o, [[BASE, b], [id, v]]);
  return { b: slimA(b), v: slimA(v) };
}

async function main() {
  const args = parseArgs(), t0 = Date.now(), Lo = [], o = (...s) => Lo.push(...(s.length ? s : ['']));
  const step = args.step || 'parity', L = load16(args);
  L.r7 = await import('./r7-f04.mjs');
  const lastBar = L.U.indexBars.EGX30?.reduce((m, b) => (b.date > m ? b.date : m), '') ?? '?';
  o(`<!-- r16-slot-priority.mjs --step ${args.exam ? 'exam' : step}${L.cut ? ` --cut ${L.cut}` : ''} | ${L.U.symbols.length} EGX100 + ${L.E.symbols.length} OPEN extra stocks | last EGX30 bar ${lastBar} -->`, '');
  const J = args.exam ? stepExam(L, o, args) : step === 'parity' ? stepParity(L, o) : step === 'log' ? stepLog(L, o) : step === 'wf' ? stepWf(L, o)
    : step === 'synthetic' ? stepSynthetic(L, o) : (() => { throw new Error('unknown --step'); })();
  o(`<!-- run time ${((Date.now() - t0) / 1000).toFixed(0)} s -->`);
  const text = Lo.join('\n');
  if (args.out) fs.writeFileSync(args.out, text + '\n');
  if (args.json) fs.writeFileSync(args.json, JSON.stringify(J, null, 1));
  process.stdout.write(text + '\n');
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) main();
