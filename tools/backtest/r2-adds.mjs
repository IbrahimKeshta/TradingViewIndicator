// Breakout F2 round 2, track "adds" (protocol: docs/backtests/2026-12-11-f2-round2-protocol.md, families D1 and D2;
// report: docs/backtests/2026-12-11-r2-adds.md). The core F2 trade is never changed; add-on units are extra rows tagged 'add'.
//
//   node tools/backtest/r2-adds.mjs --data <egx-div> --extra <egx-div-extra> --step baseline        # F2 reproduction + parity
//   node tools/backtest/r2-adds.mjs --data <egx-div> --step discovery [--out f.md] [--json f.json]  # variant log, EGX100 < 2020
//   node tools/backtest/r2-adds.mjs --data <egx-div> --extra <egx-div-extra> --step confirm [--out f.md] [--json f.json]
//   node tools/backtest/r2-adds.mjs --data <egx-div> --extra <egx-div-extra> --finalist A1 --symbols-from exam   # coordinator only
//
// Sets (research-split.mjs), all with the point-in-time liquidity filter on the CORE entry (liquidAt); an add belongs to the set
// of its core trade: DISCOVERY = EGX100 cores opened before CUT; CONFIRM-1 = EGX100 cores from CUT; CONFIRM-2 = OPEN extras.
// The EXAM half is loaded only by --finalist ... --symbols-from exam.
//
// Fills: 'base' = rd-breakout.mjs simBk (entry at the signal close); 'real' = rd-audit.mjs simBkX (next-open entry, per-side
// slippage 0.1% EGX30 / 0.2% others, slipFor). 0.30% commission per round trip on every row. Targets fill only if the high
// clears them by max(tick, 0.1%); stops are a close at/below the stop, filled at that close. spansJump trades dropped.
//
// Add-on rules (protocol): at most 2 units per stock (core + one open add), adds only while the core stop >= core entry
// (from the partial bar tBar until the core's exit bar), no add if any close in the last 5 bars fell > 1 ATR below the prior close.
//   D1 pyramid: signal = close above the prior 20-bar high; stop = max(core entry, last confirmed 3/3 pivot low - 0.5 ATR);
//      exits with the core's rest (same bar, same reason) or on its own stop; size 1x or 0.5x of a core unit.
//   D2 short-term: signal = pullback turn (rd-pullback pullbackAt: 20-bar swing high, depth 1-3 ATR, low <= 3 bars old,
//      close > prior high); stop = pullback low - 0.5 ATR; full exit at the swing high or +1R / +1.5R, max 5 or 10 bars.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from './egx100-common.mjs';
import { spansJump } from './standard-report.mjs';
import { loadEgx100 } from './win-loss-search.mjs';
import { met, slipFor } from './one-validate.mjs';
import { liquidAt } from './loss-before-target.mjs';
import { splitExtra, CUT } from './research-split.mjs';
import { prepRd, mk, stopFor, isBo, baseAt, passBase, FINALISTS as BK, loadList, prepSet, runBk, mx, HEAD, plain, cmp } from './rd-breakout.mjs';
import { pullbackAt } from './rd-pullback.mjs';

const COMM = 0.30;
export const F2CFG = mk(BK.F2.cfg);

// ---- core F2 (copy of simBk / simBkX for the BO entry; returns the state the adds need) ------------------------------------------
export function simCore(sym, p, cfg, opt = {}) {
  prepRd(p);
  p.O ||= Float64Array.from(p.bars, (b) => b.open);
  const { C, H, L, O } = p, n = C.length, tick = opt.mintick ?? 0.01, N = cfg.cap, slip = opt.real ? slipFor(sym) / 100 : 0;
  const trailS = cfg.after.trail === 'sma50' ? p.sma50 : p.sma20;
  const lo = (a, b) => { let m = Infinity; for (let j = a; j <= b; j++) m = Math.min(m, L[j]); return m; };
  const trailOut = (i, i0) => { if (i <= i0 + 3) return false; const t = cfg.after.trail; if (t === 'sma20' || t === 'sma50') return C[i] < trailS[i]; return C[i] < lo(i - (t === 'low20' ? 20 : 10), i - 1); };
  const exitAt = (i0, e, stp0, tgt) => {
    const hitLvl = tgt + Math.max(tick, 0.001 * tgt);
    let stp = stp0, tBar = -1;
    for (let i = i0 + 1; i < n && i <= i0 + N; i++) {
      if (tBar < 0) {
        if (C[i] <= stp) return { j: i, price: C[i], reason: 'Stop' };
        if (H[i] >= hitLvl) {
          tBar = i;
          if (cfg.after.be === 'now') stp = Math.max(stp, e * (1 + COMM / 100));
          if (i === i0 + N) return { j: i, price: cfg.bank * tgt + (1 - cfg.bank) * C[i], tBar, reason: 'Target, then Time' };
          continue;
        }
        if (i === i0 + N) return { j: i, price: C[i], reason: 'Time' };
      } else {
        const out = trailOut(i, i0);
        if (C[i] <= stp || out || i === i0 + N) return { j: i, price: cfg.bank * tgt + (1 - cfg.bank) * C[i], tBar, reason: 'Target, then ' + (C[i] <= stp ? (stp >= e ? 'Breakeven' : 'Stop') : out ? 'Trail' : 'Time') };
      }
    }
    return null;
  };
  if (cfg.entry !== 'close' || cfg.after.be === 'hl') throw new Error('simCore supports the BO entry and be now/null only');
  const rows = [];
  let busyUntil = -1;
  for (let i = 260; i < n - 2; i++) {
    if (i <= busyUntil) continue;
    if (!(p.atr[i] / C[i] >= 0.005) || !(p.vol20[i - 1] > 0)) continue;
    if (!isBo(p, i, cfg.look) || !passBase(baseAt(p, i, cfg.look), cfg.base)) continue;
    const a = p.atr[i], e = opt.real ? O[i + 1] : C[i];
    if (!(e > 0)) continue;
    const stp = stopFor(p, i, cfg, e, a, null);
    if (stp == null) continue;
    const risk = e - stp, tgt = cfg.tgt.R != null ? e + cfg.tgt.R * risk : e + cfg.tgt.atr * a;
    const x = exitAt(i, e, stp, tgt);
    if (!x) continue;
    busyUntil = x.j;
    const pnl = 100 * ((x.price * (1 - slip)) / (e * (1 + slip)) - 1) - COMM, stopPct = 100 * risk / e;
    rows.push({ sym, kind: 'core', size: 1, open: p.bars[i].date, close: p.bars[x.j].date, t: p.bars[i].time, pnl, rawPnl: pnl, R: pnl / stopPct, stopPct, stopAtr: risk / a,
      reason: x.reason, targetHit: x.tBar !== undefined, openIdx: i, closeIdx: x.j, tBar: x.tBar ?? -1, e, ep: `${sym}|${i}` });
  }
  return rows;
}

// ---- add-ons ---------------------------------------------------------------------------------------------------------------------
const pivotLowAt = (L, j, k) => { for (let d = 1; d <= k; d++) if (!(L[j] < L[j - d] && L[j] <= L[j + d])) return false; return true; };
// last confirmed k/k pivot low at bar i (pivot index <= i - k), searched back `back` bars; null if none
export function lastPivotLow(L, i, k = 3, back = 60) {
  for (let j = i - k; j >= Math.max(k, i - back); j--) if (pivotLowAt(L, j, k)) return L[j];
  return null;
}
// a close fell more than 1 ATR below the prior close in the last 5 bars (k-4..k)
export const recentDrop = (p, k) => { for (let j = k - 4; j <= k; j++) if (p.C[j] < p.C[j - 1] - p.atr[j]) return true; return false; };
export const PB_RULE = Object.freeze({ look: 20, minBars: 2, dMin: 1, dMax: 3, lowAge: 3, turn: 'hh' });

// add-on rows for one stock, given its core rows (same fills). a = { fam: 'D1'|'D2', size, maxAdds, tgt: 'swing'|R, maxBars }
export function simAdds(sym, p, cores, a, opt = {}) {
  const { C, H, L, O, atr } = p, n = C.length, tick = opt.mintick ?? 0.01, slip = opt.real ? slipFor(sym) / 100 : 0, rows = [];
  let busy = -1; // close index of the open add (max 2 units per stock: the core + one add)
  for (const c of cores) {
    if (c.tBar < 0) continue;
    let used = 0;
    for (let k = Math.max(c.tBar, busy + 1); k < c.closeIdx && k < n - 1; k++) {
      if (k <= busy) continue;
      if (a.maxAdds && used >= a.maxAdds) break;
      if (recentDrop(p, k)) continue;
      const ak = atr[k], ea = opt.real ? O[k + 1] : C[k];
      if (!(ea > 0)) continue;
      let stp, tgt = null, end, pb = null;
      if (a.fam === 'D1') {
        if (!(C[k] > p.hi20[k - 1])) continue;
        const pl = lastPivotLow(L, k, 3);
        stp = Math.max(c.e, pl == null ? -Infinity : pl - 0.5 * ak);
        end = c.closeIdx;
      } else {
        pb = pullbackAt(p, k, PB_RULE);
        if (!pb) continue;
        stp = pb.low - 0.5 * ak;
        end = k + a.maxBars; // if the data ends first, the add stays open and is not counted
      }
      if (!(stp < ea)) continue;
      const risk = ea - stp;
      if (a.fam === 'D2') { tgt = a.tgt === 'swing' ? pb.sh : ea + a.tgt * risk; if (!(tgt > ea)) continue; }
      const hitLvl = tgt == null ? Infinity : tgt + Math.max(tick, 0.001 * tgt);
      let j = -1, px = NaN, reason = '';
      for (let m = k + 1; m <= end && m < n; m++) {
        if (C[m] <= stp) { j = m; px = C[m]; reason = 'Add stop'; break; }
        if (H[m] >= hitLvl) { j = m; px = tgt; reason = 'Add target'; break; }
        if (m === end) { j = m; px = C[m]; reason = a.fam === 'D1' ? 'With core: ' + c.reason.replace('Target, then ', '') : 'Add time'; break; }
      }
      if (j < 0) break; // data ends with the add open
      const raw = 100 * ((px * (1 - slip)) / (ea * (1 + slip)) - 1) - COMM, stopPct = 100 * risk / ea;
      rows.push({ sym, kind: 'add', fam: a.fam, size: a.size, open: p.bars[k].date, close: p.bars[j].date, t: p.bars[k].time, pnl: a.size * raw, rawPnl: raw,
        R: raw / stopPct, stopPct, stopAtr: risk / ak, reason, openIdx: k, closeIdx: j, ep: c.ep, coreOpenIdx: c.openIdx });
      busy = j; used++;
      k = j; // next signal after the add closed
    }
  }
  return rows;
}

// ---- runs ------------------------------------------------------------------------------------------------------------------------
// all rows of a stock list: { core, add } with spansJump dropped and the point-in-time liquidity filter on the core entry
export function runSet(S, P, variant, { real = false } = {}) {
  const core = [], add = [];
  for (const s of S.symbols) {
    const p = P.prep[s], mt = S.meta[s]?.mintick ?? 0.01;
    const cs = simCore(s, p, F2CFG, { mintick: mt, real }).filter((r) => !spansJump(P.jumps, r) && liquidAt(S.bars[s], r.openIdx));
    core.push(...cs);
    if (variant) for (const r of simAdds(s, p, cs, variant.add, { mintick: mt, real })) if (!spansJump(P.jumps, r)) add.push(r);
  }
  return { core, add };
}
const inSet = (R, f) => ({ core: R.core.filter(f), add: R.add.filter((r) => f({ open: R.coreOpen.get(r.ep) })) });
export function split(R) {
  R.coreOpen = new Map(R.core.map((r) => [r.ep, r.open]));
  return { DISCOVERY: inSet(R, (r) => r.open < CUT), 'CONFIRM-1': inSet(R, (r) => r.open >= CUT), ALL: { core: R.core, add: R.add } };
}

// fixed-fractional equity sim (rd-audit.mjs eqSim with a per-row size): risk x size x equity at the stop distance, at most maxPos
// open (core and add rows each take a slot), entries in order (ties by symbol, cores before adds), realized equity; noLev caps
// gross notional at 1x equity.
export function eqSim(rows, { risk = 0.01, maxPos = 10, from = '2005-01-01', noLev = true } = {}) {
  const T = rows.filter((r) => r.open >= from).sort((a, b) => a.t - b.t || (a.sym < b.sym ? -1 : a.sym > b.sym ? 1 : 0) || (a.kind === 'core' ? -1 : 1));
  let E = 1, peak = 1, dd = 0, taken = 0, skipped = 0;
  const open = [];
  const settle = (d) => {
    open.sort((a, b) => (a.close < b.close ? -1 : a.close > b.close ? 1 : 0));
    while (open.length && open[0].close <= d) { const x = open.shift(); E += x.notional * x.rawPnl / 100; if (E > peak) peak = E; dd = Math.min(dd, E / peak - 1); }
  };
  for (const r of T) {
    settle(r.open);
    if (open.length >= maxPos) { skipped++; continue; }
    let notional = (r.size ?? 1) * risk * E / (r.stopPct / 100);
    if (noLev) { const used = open.reduce((s, x) => s + x.notional, 0); notional = Math.min(notional, Math.max(0, E - used)); if (notional < 0.01 * E) { skipped++; continue; } }
    open.push({ ...r, notional }); taken++;
  }
  settle('9999');
  const first = T.length ? T[0].open : from, start = from > first ? from : first;
  const last = T.reduce((m, r) => (r.close > m ? r.close : m), start), yrs = Math.max(1e-9, (Date.parse(last) - Date.parse(start)) / (365.25 * 864e5));
  return { taken, skipped, final: E, cagr: 100 * (Math.pow(Math.max(E, 1e-9), 1 / yrs) - 1), dd: 100 * dd };
}

// worst core+add result per stock-episode (summed %), vs the core alone
export function episodes(core, add) {
  const g = new Map(core.map((r) => [r.ep, { core: r.pnl, add: 0, n: 0 }]));
  for (const r of add) { const x = g.get(r.ep); if (x) { x.add += r.pnl; x.n++; } }
  const comb = [...g.values()].map((x) => x.core + x.add).sort((a, b) => a - b), solo = core.map((r) => r.pnl).sort((a, b) => a - b);
  const q = (a, f) => a.length ? a[Math.floor(f * (a.length - 1))] : 0;
  const withAdd = [...g.values()].filter((x) => x.n);
  return { worst: comb[0] ?? 0, worstCore: solo[0] ?? 0, p1: q(comb, 0.01), p1Core: q(solo, 0.01), below20: comb.filter((x) => x <= -20).length, below20Core: solo.filter((x) => x <= -20).length,
    episodesWithAdd: withAdd.length, worstWithAdd: withAdd.length ? Math.min(...withAdd.map((x) => x.core + x.add)) : 0, addLossInAddEpisodes: withAdd.filter((x) => x.add < 0).length };
}

// ---- the protocol gate (combined vs F2, same fills, same set) -------------------------------------------------------------------
export const GATE = { r1: '1 net ≥ F2 +10% and net w/o top 5% ≥ F2', r2: '2 total win higher', r3: '3 total loss, avg loser, streak, DD not worse', r4: '4 WR ≥ 65%',
  r5: '5 sim CAGR higher, DD ≤ 1 pt deeper', r6: '6 core trades ≥ 80% F2', r7: '7 adds: WR ≥ 65%, expectancy > 0' };
export function gate(f2, comb, core, adds, simF2, simC) {
  const r = {
    r1: comb.net >= f2.net + 0.1 * Math.abs(f2.net) && comb.top5 >= f2.top5,
    r2: comb.win > f2.win,
    r3: comb.loss >= f2.loss && comb.avgLoss >= f2.avgLoss && comb.streak <= f2.streak && comb.dd >= f2.dd,
    r4: comb.wr >= 65,
    r5: simC.cagr > simF2.cagr && simC.dd >= simF2.dd - 1,
    r6: core.n >= 0.8 * f2.n,
    r7: adds.n > 0 && adds.wr >= 65 && adds.avg > 0,
  };
  const all = Object.values(r).every(Boolean), prom = r.r3 && r.r4 && r.r5 && r.r6 && r.r7;
  return { ...r, verdict: all ? 'PASS' : prom ? 'PROMISING' : 'FAIL' };
}

// ---- variants (fixed before any DISCOVERY result was read; cap 12 for this track) ----------------------------------------------
export const VARIANTS = [
  { id: 'D1-01', note: 'pyramid 1x on a close above the 20-bar high; re-add after an add closes', add: { fam: 'D1', size: 1, maxAdds: 0 } },
  { id: 'D1-02', note: 'pyramid 0.5x; re-add after an add closes', add: { fam: 'D1', size: 0.5, maxAdds: 0 } },
  { id: 'D1-03', note: 'pyramid 1x, at most one add per core trade', add: { fam: 'D1', size: 1, maxAdds: 1 } },
  { id: 'D1-04', note: 'pyramid 0.5x, at most one add per core trade', add: { fam: 'D1', size: 0.5, maxAdds: 1 } },
  { id: 'D2-01', note: 'pullback-turn add, exit at the swing high, max 5 bars', add: { fam: 'D2', size: 1, tgt: 'swing', maxBars: 5 } },
  { id: 'D2-02', note: 'pullback-turn add, exit at the swing high, max 10 bars', add: { fam: 'D2', size: 1, tgt: 'swing', maxBars: 10 } },
  { id: 'D2-03', note: 'pullback-turn add, exit at +1R, max 5 bars', add: { fam: 'D2', size: 1, tgt: 1, maxBars: 5 } },
  { id: 'D2-04', note: 'pullback-turn add, exit at +1R, max 10 bars', add: { fam: 'D2', size: 1, tgt: 1, maxBars: 10 } },
  { id: 'D2-05', note: 'pullback-turn add, exit at +1.5R, max 5 bars', add: { fam: 'D2', size: 1, tgt: 1.5, maxBars: 5 } },
  { id: 'D2-06', note: 'pullback-turn add, exit at +1.5R, max 10 bars', add: { fam: 'D2', size: 1, tgt: 1.5, maxBars: 10 } },
];
// Finalist selection rule (written before DISCOVERY was run): realistic fills, DISCOVERY only.
//   Eligible = adds book meets rule 7 (WR >= 65%, avg % > 0) AND combined WR >= 65% (rule 4) AND the combined sized sim
//   (1% risk, 10 slots, 1x gross, 2005-2019) has CAGR > F2's with DD not deeper by > 1 pt (rule 5).
//   Finalists: the eligible D1 and the eligible D2 variant with the highest combined net w/o top 5% (one per family); if a family
//   has none eligible, the second-best eligible of the other family. If none is eligible at all: per family the variant with the
//   highest add expectancy (avg % per add), labelled "not DISCOVERY-eligible", so CONFIRM is still recorded.
// Applied after the DISCOVERY run (docs/backtests/r2-adds/discovery.md): no variant was eligible (every add book had WR < 65%
// under realistic fills), so the fallback picked the best add expectancy per family. Committed before CONFIRM was run.
// D1-01 and D1-03 produced identical adds (an add's stop-out coincides with the core exit), D1-01 is first in the list.
export const FINALISTS = {
  A1: { from: 'D1-01', note: 'pyramid: once the core stop ≥ entry, add 1× on a close above the prior 20-bar high (next-open fill); stop = max(core entry, last 3/3 pivot low − 0.5 ATR); exits with the core runner or on its own close-based stop; not DISCOVERY-eligible (fallback)' },
  A2: { from: 'D2-06', note: 'short-term add: once the core stop ≥ entry, buy a pullback turn (20-bar swing high, 1–3 ATR deep, low ≤ 3 bars old, close > prior high); stop = pullback low − 0.5 ATR; exit +1.5R (intraday, buffered) or after 10 bars; not DISCOVERY-eligible (fallback)' },
};

// ---- formatting ------------------------------------------------------------------------------------------------------------------
const fi = (x) => Math.round(x).toLocaleString('en-US');
const yn = (x) => (x ? '✅' : '❌');
const simCell = (s) => `${s.cagr.toFixed(1)}% / ${s.dd.toFixed(1)}%`;
function block(o, label, f2, R, sims) {
  const core = mx(R.core), adds = mx(R.add), comb = mx([...R.core, ...R.add]);
  o(cmp(`${label}: core only`, f2, core), plain(`${label}: adds only (${fi(adds.n)} adds)`, adds), cmp(`${label}: combined`, f2, comb));
  return { core, adds, comb };
}

// ---- steps -----------------------------------------------------------------------------------------------------------------------
function evalSet(o, title, f2Rows, R, simOpt, setName, { gateIt = true, simRowsF2, simRowsC } = {}) {
  const f2 = mx(f2Rows.core);
  const { core, adds, comb } = block(o, title, f2, R);
  const sF2 = eqSim(simRowsF2 ?? f2Rows.core, simOpt), sC = eqSim(simRowsC ?? [...R.core, ...R.add], simOpt);
  const ep = episodes(R.core, R.add);
  return { f2, core, adds, comb, sF2, sC, ep, g: gateIt ? gate(f2, comb, core, adds, sF2, sC) : null, setName };
}

function stepBaseline(SU, PU, E, PE, o) {
  const J = {};
  for (const real of [false, true]) {
    const RU = runSet(SU, PU, null, { real }), RE = runSet(E, PE, null, { real });
    const fl = real ? 'realistic' : 'base';
    o(`### F2 core, ${fl} fills`, '', ...HEAD('Set'), plain('EGX100 all years (liquid)', mx(RU.core)), plain('DISCOVERY', mx(RU.core.filter((r) => r.open < CUT))),
      plain('CONFIRM-1', mx(RU.core.filter((r) => r.open >= CUT))), plain(`CONFIRM-2 (${E.symbols.length} OPEN extras, liquid)`, mx(RE.core)), '');
    J[fl] = { egx100: mx(RU.core), c2: mx(RE.core) };
  }
  // parity of the base core with rd-breakout runBk (+ the same liquidity filter)
  const ref = runBk(SU, PU, F2CFG).filter((r) => liquidAt(SU.bars[r.sym], r.openIdx)), mine = runSet(SU, PU, null).core;
  const key = (r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(9)}`, A = new Set(ref.map(key)), B = new Set(mine.map(key));
  const diff = [...A].filter((k) => !B.has(k)).length + [...B].filter((k) => !A.has(k)).length;
  o(`Parity, base core vs rd-breakout runBk (EGX100, liquid): ${ref.length} vs ${mine.length} trades, ${diff} differ: **${diff ? 'DIFFERENT' : 'identical'}**.`, '');
  J.parityDiff = diff;
  return J;
}

function stepDiscovery(S, P, o) {
  const J = { variants: [] };
  const base = { real: split(runSet(S, P, null, { real: true })).DISCOVERY, base: split(runSet(S, P, null)).DISCOVERY };
  const simOpt = { from: '2005-01-01' };
  for (const fl of ['real', 'base']) {
    o(`## DISCOVERY variant log, ${fl === 'real' ? 'realistic fills (next open + slippage) — the selection fills' : 'base fills (close entry) — reference'}`, '',
      'EGX100 cores opened before 2020-01-01 (point-in-time liquid); each add belongs to its core. Three lines per variant: core only (must equal F2), adds only (own book), combined (core + adds) with F2 → combined arrows.', '');
    o(...HEAD('Variant / book'), plain('F2 (core)', mx(base[fl].core)));
    const rows = [];
    for (const v of VARIANTS) {
      const R = split(runSet(S, P, v, { real: fl === 'real' })).DISCOVERY;
      const x = evalSet(o, `${v.id} ${v.note}`, base[fl], R, simOpt, 'DISCOVERY');
      rows.push({ v, ...x });
    }
    o('', `Sized sim (1% risk × size at the stop, 10 slots, 1× gross, entries 2005–2019) and the gate rules as information; worst stock-episode = core + its adds, summed %:`, '',
      '| Variant | F2 sim CAGR / DD | Combined sim CAGR / DD | Adds: n / WR / avg % / PF | Worst episode (F2 alone) | Episodes ≤ −20% (F2) | ' + Object.values(GATE).join(' | ') + ' | Verdict |', '|---|---|---|---|---|---|' + '---|'.repeat(8));
    for (const x of rows) {
      o(`| ${x.v.id} | ${simCell(x.sF2)} | ${simCell(x.sC)} | ${x.adds.n} / ${x.adds.wr.toFixed(1)}% / ${x.adds.avg.toFixed(2)} / ${x.adds.pf.toFixed(2)} | ${x.ep.worst.toFixed(1)}% (${x.ep.worstCore.toFixed(1)}%) | ${x.ep.below20} (${x.ep.below20Core}) | ${Object.keys(GATE).map((k) => yn(x.g[k])).join(' | ')} | ${x.g.verdict} |`);
      J.variants.push({ id: x.v.id, fills: fl, core: x.core, adds: x.adds, comb: x.comb, sF2: x.sF2, sC: x.sC, ep: x.ep, gate: x.g });
    }
    o('');
  }
  // the pre-written selection rule, applied mechanically
  const real = J.variants.filter((x) => x.fills === 'real');
  const elig = real.filter((x) => x.gate.r7 && x.gate.r4 && x.gate.r5).sort((a, b) => b.comb.top5 - a.comb.top5);
  const fam = (f) => elig.filter((x) => x.id.startsWith(f));
  let pick = [fam('D1')[0], fam('D2')[0]].filter(Boolean);
  if (pick.length === 1) { const other = elig.filter((x) => x !== pick[0])[0]; if (other) pick.push(other); }
  let label = 'DISCOVERY-eligible';
  if (!pick.length) { label = 'not DISCOVERY-eligible (fallback: best add expectancy per family)'; pick = ['D1', 'D2'].map((f) => real.filter((x) => x.id.startsWith(f)).sort((a, b) => b.adds.avg - a.adds.avg)[0]).filter(Boolean); }
  o('## Selection (rule fixed before this run)', '', `Eligible on DISCOVERY (rules 4, 5, 7, realistic fills): ${elig.map((x) => x.id).join(', ') || 'none'}. Picked: ${pick.map((x) => x.id).join(', ')} (${label}).`, '');
  J.pick = pick.map((x) => x.id); J.pickLabel = label;
  return J;
}

function confirmTables(o, id, v, SU, PU, E, PE) {
  const out = {};
  for (const real of [true, false]) {
    const fl = real ? 'realistic' : 'base';
    const RU = split(runSet(SU, PU, v, { real })), FU = split(runSet(SU, PU, null, { real }));
    const RE = runSet(E, PE, v, { real }), FE = runSet(E, PE, null, { real });
    o(`### ${id} — ${fl} fills`, '', ...HEAD('Set / book'));
    const c1 = evalSet(o, 'CONFIRM-1', FU['CONFIRM-1'], RU['CONFIRM-1'], { from: '2005-01-01' }, 'CONFIRM-1',
      { simRowsF2: FU.ALL.core, simRowsC: [...RU.ALL.core, ...RU.ALL.add] }); // rule 5: EGX100 2005-2026
    const c2 = evalSet(o, 'CONFIRM-2', FE, RE, { from: '1990-01-01' }, 'CONFIRM-2');
    const c1only = { f2: eqSim(FU['CONFIRM-1'].core, { from: CUT }), c: eqSim([...RU['CONFIRM-1'].core, ...RU['CONFIRM-1'].add], { from: CUT }) };
    o('', '| Set | Sim F2 CAGR / DD | Sim combined CAGR / DD | Worst episode core+add (F2 alone) | 1st pct episode (F2) | Episodes ≤ −20% (F2) | Episodes with an add / add lost |', '|---|---|---|---|---|---|---|');
    for (const x of [c1, c2]) o(`| ${x.setName}${x.setName === 'CONFIRM-1' ? ' (sim: EGX100 2005–2026)' : ' (sim: whole period)'} | ${simCell(x.sF2)} | ${simCell(x.sC)} | ${x.ep.worst.toFixed(1)}% (${x.ep.worstCore.toFixed(1)}%) | ${x.ep.p1.toFixed(1)}% (${x.ep.p1Core.toFixed(1)}%) | ${x.ep.below20} (${x.ep.below20Core}) | ${x.ep.episodesWithAdd} / ${x.ep.addLossInAddEpisodes} |`);
    o(`| CONFIRM-1 sim 2020+ only (information) | ${simCell(c1only.f2)} | ${simCell(c1only.c)} | | | | |`, '');
    o(`| Set | ${Object.values(GATE).join(' | ')} | Verdict |`, '|---|' + '---|'.repeat(8));
    for (const x of [c1, c2]) o(`| ${x.setName} | ${Object.keys(GATE).map((k) => yn(x.g[k])).join(' | ')} | **${x.g.verdict}** |`);
    const order = ['FAIL', 'PROMISING', 'PASS'], verdict = order[Math.min(order.indexOf(c1.g.verdict), order.indexOf(c2.g.verdict))];
    o('', `**${id}, ${fl} fills: ${verdict}**${real ? ' (gate fills)' : ' (reference only)'}`, '');
    const strip = (x) => ({ f2: x.f2, core: x.core, adds: x.adds, comb: x.comb, sF2: x.sF2, sC: x.sC, ep: x.ep, gate: x.g });
    out[fl] = { c1: strip(c1), c2: strip(c2), c1only, verdict };
  }
  return out;
}

function stepConfirm(SU, PU, E, PE, o) {
  if (!Object.keys(FINALISTS).length) throw new Error('no finalists committed');
  o('## CONFIRM-1 and CONFIRM-2 (run once; finalists committed before)', '', `CONFIRM-2: ${E.symbols.length} OPEN extra stocks, point-in-time liquid cores.`, '');
  const J = {};
  for (const [id, f] of Object.entries(FINALISTS)) { o(`## ${id} (= ${f.from}): ${f.note}`, ''); J[id] = confirmTables(o, id, VARIANTS.find((v) => v.id === f.from), SU, PU, E, PE); }
  return J;
}

// EXAM / arbitrary list: one finalist vs F2 on the given stocks, liquid cores, all years, both fills
export function runFinalist(id, S, o) {
  const f = FINALISTS[id]; if (!f) throw new Error(`unknown finalist ${id}; known: ${Object.keys(FINALISTS).join(', ') || 'none'}`);
  const v = VARIANTS.find((x) => x.id === f.from), P = prepSet(S), J = {};
  for (const real of [true, false]) {
    const fl = real ? 'realistic' : 'base', R = runSet(S, P, v, { real }), F = runSet(S, P, null, { real });
    o(`### ${id} (= ${f.from}) vs F2, ${fl} fills`, '', ...HEAD('Book'));
    const x = evalSet(o, id, F, R, { from: '1990-01-01' }, 'list');
    o('', `Sim F2 ${simCell(x.sF2)} → combined ${simCell(x.sC)}; worst episode ${x.ep.worst.toFixed(1)}% (F2 alone ${x.ep.worstCore.toFixed(1)}%).`, '',
      `| ${Object.values(GATE).join(' | ')} | Verdict |`, '|' + '---|'.repeat(8), `| ${Object.keys(GATE).map((k) => yn(x.g[k])).join(' | ')} | **${x.g.verdict}** |`, '');
    J[fl] = { core: x.core, adds: x.adds, comb: x.comb, sF2: x.sF2, sC: x.sC, ep: x.ep, gate: x.g };
  }
  return J;
}

// ---- main ------------------------------------------------------------------------------------------------------------------------
function main() {
  const args = parseArgs(), t0 = Date.now();
  const dataDir = path.resolve(args.data || 'data/egx-div'), extraDir = path.resolve(args.extra || path.join(path.dirname(dataDir), 'egx-div-extra'));
  const L = [], o = (...s) => L.push(...(s.length ? s : ['']));
  const finish = (J) => {
    o(`<!-- run time ${((Date.now() - t0) / 1000).toFixed(0)} s -->`);
    const text = L.join('\n');
    if (args.out) fs.writeFileSync(args.out, text + '\n');
    if (args.json) fs.writeFileSync(args.json, JSON.stringify(J, null, 1));
    process.stdout.write(text + '\n');
  };
  if (args.finalist) {
    let symbols, dir = dataDir;
    if (args['symbols-from'] === 'exam') { symbols = splitExtra(extraDir).exam; dir = extraDir; }
    else if (args['symbols-from'] === 'open') { symbols = splitExtra(extraDir).open; dir = extraDir; }
    else if (args.symbols) { symbols = String(args.symbols).split(',').filter(Boolean); dir = path.resolve(args.dir || dataDir); }
    else throw new Error('--finalist needs --symbols-from exam|open or --symbols A,B,C [--dir <csv dir>]');
    o(`## ${args.finalist} vs F2 on ${symbols.length} stocks (${args['symbols-from'] || 'list'}), point-in-time liquid cores, all years`, '');
    return finish(runFinalist(args.finalist, loadList(symbols, dir, dataDir), o));
  }
  const step = args.step || 'discovery';
  const S = loadEgx100(dataDir), P = prepSet(S);
  o(`<!-- r2-adds.mjs --step ${step} | ${S.symbols.length} UNIVERSE stocks -->`, '');
  if (step === 'discovery') return finish(stepDiscovery(S, P, o));
  const open = splitExtra(extraDir).open, E = loadList(open, extraDir, dataDir), PE = prepSet(E);
  if (step === 'baseline') return finish(stepBaseline(S, P, E, PE, o));
  if (step === 'confirm') return finish(stepConfirm(S, P, E, PE, o));
  throw new Error('unknown --step');
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) main();
