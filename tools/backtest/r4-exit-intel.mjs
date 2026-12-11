// Round 4 "exit intelligence" (protocol docs/backtests/2026-12-11-r4-exit-intel-protocol.md, commit 643fac7).
// Entry and initial stop are One Position's (ONE_CFG: BO|PB|TR, 3-ATR close stop) and never change; only the exit of the
// position changes. Research only: nothing shipped is touched.
//
//   node tools/backtest/r4-exit-intel.mjs --data <egx-div> --step baseline  [--out f.md]               # ONE reproduction + simX parity
//   node tools/backtest/r4-exit-intel.mjs --data <egx-div> --step phase-a   [--out f.md] [--json f.json]   # detector ranking (DISCOVERY)
//   node tools/backtest/r4-exit-intel.mjs --data <egx-div> --step phase-b   [--out f.md] [--json f.json]   # variant log + finalist rule
//   node tools/backtest/r4-exit-intel.mjs --data <egx-div> --extra <egx-div-extra> --step confirm [--out f.md] [--json f.json]
//   node tools/backtest/r4-exit-intel.mjs --data <egx-div> --extra <egx-div-extra> --finalist X1 --symbols-from exam --confirm-exam   # coordinator only
//
// Sets (research-split.mjs): DISCOVERY = EGX100 trades opened before 2020; CONFIRM-1 = EGX100 trades opened 2020+;
// CONFIRM-2 = the OPEN extra stocks, trades whose entry passes the point-in-time liquidity filter (liquidAt, as in the
// round-2 / redesign confirm steps). EGX100 sets are not liquidity-filtered (as ONE's published baseline). The EXAM stocks
// are loaded only by --symbols-from exam --confirm-exam.
//
// Fills. base = entry at the signal close, no slippage (ONE's published convention). real (gates) = entry at the next open,
// 0.1% (EGX30) / 0.2% (others) slippage per side, 0.30% commission, and a target / activation level counts only when the high
// clears it by max(tick, 0.1%). Stops, locks and runner exits are close-based (exit at that close). Trades spanning an
// unadjusted restructuring are dropped (spansJump).
//
// ---- Operational definitions, written before any round-4 result was read ----------------------------------------------------
// Detectors are causal and close-based. Each has a STATE (condition true at bar j) and an EVENT ("fires" at j: the state
// turns true at j, i.e. true at j and false at j-1; event-type detectors are their own state).
//   swing  close < the last confirmed 3/3 pivot low (pivot at k usable from bar k+3)
//   choch  ICT engine internal-tier CHoCH, bearish side (runEngine events, the engine's invalidation definition)
//   low10  close < lowest low of the prior 10 bars;  low20: the same for 20 bars
//   chand  close < highest close since entry (bars entry..j-1) − 3 ATR(j)  (trade-relative)
//   sma20  close < SMA20 (today's runner exit: the REFERENCE, ranked but not eligible as a Phase-A pick);  sma50: close < SMA50
//   wk10   on the last bar of a calendar week (Sun–Sat; the next bar is in another week), weekly close < SMA10 of weekly closes
//   hvd    close < open, high − low > 1.5 ATR, volume > 2 × the prior 20-bar average volume (event)
//   failc  high < prior high and close < prior low, with a new 20-bar high (high > prior 20-bar high) in the last 5 bars (event)
//   two4   two-of-N: at j at least one of the top-4 detectors (by Phase-A score among the others, sma20 excluded) fires and at
//          least two different ones of them fired within bars j-4..j (same trade)
// Phase A in-trade bars: for each DISCOVERY ONE trade (base fills), bars entry+1 .. the bar before the 3-ATR close stop, at most
// entry+120 (the position under the unchanged protection with the runner exit removed, so every detector is seen on the same
// bars). A bar is "after the partial" from the bar whose high first reaches entry + 3 ATR. Bars shared by two trades count once.
// A bar is scored only if its 60-bar window ends before 2020-01-01 and spans no restructuring. Random-day control: every 5th
// EGX100 bar from 260 with the same window rules. Race and "missed upside" as after-exit.mjs (intraday high/low from the next
// bar, same-bar touch = reversal). Score = −10%-first rate − control's. Qualifies: score ≥ +5 pts AND missed upside < control's
// (pooled over pre- and post-partial bars). Top 3 qualifiers by score go to Phase B.
// Phase B runner exit: active once the high has cleared entry + 3 ATR (ONE's partial trigger; with partial 'none' or 1/4 at
// +5 ATR nothing is sold there) and from bar entry+4 (as ONE's trail); exits at the close of the first later bar where the
// detector's STATE is true (2-of-3: as two4 with the three picks, using states). Before activation: 3-ATR stop and cap only (ONE).
// Lock: once a close is ≥ entry + 3R (R = 3 ATR), the stop is entry + 1R from the next bar. Cap none: a trade still open at the
// data end is dropped (as ONE).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from './egx100-common.mjs';
import { spansJump } from './standard-report.mjs';
import { runEngine } from './ict-engine.mjs';
import { EGX_CFG } from './scan-core.mjs';
import { loadEgx100 } from './win-loss-search.mjs';
import { context, runSet, met, dropTopWinners, slipFor, DEFAULT } from './one-validate.mjs';
import { liquidAt } from './loss-before-target.mjs';
import { splitExtra, CUT } from './research-split.mjs';
import { loadList } from './rd-breakout.mjs';
import { eqSim } from './rd-audit.mjs';

const COMM = 0.30, AFTER = 60;
export const DETS = ['swing', 'choch', 'low10', 'low20', 'chand', 'sma20', 'sma50', 'wk10', 'hvd', 'failc'];
const EVENT_ONLY = new Set(['choch', 'hvd', 'failc']);

// ---- detector series ---------------------------------------------------------------------------------------------------------
const pivotLowAt = (L, j, k) => { if (j - k < 0 || j + k >= L.length) return false; for (let d = 1; d <= k; d++) if (!(L[j] < L[j - d] && L[j] <= L[j + d])) return false; return true; };
const wkKey = (date) => Math.floor((Date.parse(date) / 864e5 + 4) / 7); // Sunday-start weeks
export function detSeries(p, events = []) {
  const { C, H, L, bars } = p, n = C.length, O = p.O || Float64Array.from(bars, (b) => b.open);
  const st = {}, ev = {};
  for (const k of DETS) if (k !== 'chand') { st[k] = new Uint8Array(n); ev[k] = new Uint8Array(n); }
  let piv = NaN;
  const wc = []; let prevWkState = 0;
  for (let i = 0; i < n; i++) {
    if (i >= 6 && pivotLowAt(L, i - 3, 3)) piv = L[i - 3];
    st.swing[i] = Number.isFinite(piv) && C[i] < piv ? 1 : 0;
    if (i >= 10) { let m = Infinity; for (let k = i - 10; k < i; k++) m = Math.min(m, L[k]); st.low10[i] = C[i] < m ? 1 : 0; }
    if (i >= 20) { let m = Infinity; for (let k = i - 20; k < i; k++) m = Math.min(m, L[k]); st.low20[i] = C[i] < m ? 1 : 0; }
    st.sma20[i] = C[i] < p.sma20[i] ? 1 : 0;
    st.sma50[i] = C[i] < p.sma50[i] ? 1 : 0;
    const weekEnd = i === n - 1 || wkKey(bars[i + 1].date) !== wkKey(bars[i].date);
    if (weekEnd) {
      wc.push(C[i]);
      let s = 0; if (wc.length >= 10) { for (let k = wc.length - 10; k < wc.length; k++) s += wc[k]; s /= 10; }
      const now = wc.length >= 10 && C[i] < s ? 1 : 0;
      st.wk10[i] = now; ev.wk10[i] = now && !prevWkState ? 1 : 0; prevWkState = now;
    }
    if (i >= 1) {
      st.hvd[i] = C[i] < O[i] && H[i] - L[i] > 1.5 * p.atr[i] && p.V[i] > 2 * p.vol20[i - 1] ? 1 : 0;
      let fresh = false; for (let k = Math.max(21, i - 5); k < i; k++) if (H[k] > p.hi20[k - 1]) fresh = true;
      st.failc[i] = fresh && H[i] < H[i - 1] && C[i] < L[i - 1] ? 1 : 0;
    }
  }
  for (const e of events) if (e.tier === 'internal' && e.type === 'CHoCH' && e.side === 'bear') st.choch[e.bar] = 1;
  for (const k of Object.keys(st)) {
    if (k === 'wk10') continue;
    for (let i = 0; i < n; i++) ev[k][i] = EVENT_ONLY.has(k) ? st[k][i] : st[k][i] && !(i && st[k][i - 1]) ? 1 : 0;
  }
  return { st, ev };
}

// ONE's context (signals, prep) plus the detector series; the engine is run once more for its CHoCH events
export function ctx(S) {
  const X = context(S), D = {};
  for (const s of S.symbols) {
    const res = runEngine(S.bars[s], EGX_CFG(true), { symbol: s, mintick: S.meta[s]?.mintick ?? 0.01, indexBars: S.indexBars });
    D[s] = detSeries(X.prep[s], res.events);
  }
  return { ...X, D };
}

// ---- race after a bar (after-exit.mjs) ------------------------------------------------------------------------------------------
export function outcome(p, j) {
  const px = p.C[j], end = Math.min(p.C.length, j + 1 + AFTER);
  const race = (x) => { for (let k = j + 1; k < end; k++) { if (p.L[k] <= px * (1 - x / 100)) return -1; if (p.H[k] >= px * (1 + x / 100)) return 1; } return 0; };
  let hi = -Infinity; for (let k = j + 1; k < end; k++) hi = Math.max(hi, p.H[k]);
  return { c10: race(10), c20: race(20), miss: 100 * (hi / px - 1) };
}
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : NaN; };
function summ(a) {
  const n = a.length, pc = (f) => (n ? 100 * a.filter(f).length / n : NaN);
  return { n, up10: pc((x) => x.c10 === 1), rev10: pc((x) => x.c10 === -1), up20: pc((x) => x.c20 === 1), miss: med(a.map((x) => x.miss)) };
}
// window rule: the 60-bar window exists, ends before `endBefore` (or anywhere when null), starts on/after `startFrom`, no jump
const windowOk = (p, j, jumps, sym, { startFrom = null, endBefore = null } = {}) => {
  if (j + AFTER >= p.C.length) return false;
  const d0 = p.bars[j].date, d1 = p.bars[j + AFTER].date;
  if (startFrom && d0 < startFrom) return false;
  if (endBefore && d1 >= endBefore) return false;
  return !spansJump(jumps, { sym, open: d0, close: d1 });
};
export function control(S, X, win) {
  const a = [];
  for (const s of S.symbols) { const p = X.prep[s]; for (let j = 260; j + AFTER < p.C.length; j += 5) if (windowOk(p, j, X.jumps, s, win)) a.push(outcome(p, j)); }
  return summ(a);
}

// ---- Phase A ----------------------------------------------------------------------------------------------------------------------
export function phaseA(S, X) {
  const trades = runSet(S, X, DEFAULT).rows.filter((r) => r.open < CUT);
  const ctl = control(S, X, { endBefore: CUT });
  const bySym = {}; for (const t of trades) (bySym[t.sym] ||= []).push(t);
  const recs = []; // { trade, k (bar index in the trade), mask (event bits of DETS), out, post, valid }
  const trRecs = [];
  for (const [s, ts] of Object.entries(bySym)) {
    const p = X.prep[s], d = X.D[s], seen = new Set();
    ts.sort((a, b) => a.openIdx - b.openIdx);
    for (const t of ts) {
      const i0 = t.openIdx, e = p.C[i0], a = p.atr[i0], stp = e - 3 * a, tgt = e + 3 * a, n = p.C.length;
      let tBar = -1, hc = e, prevCh = 0; const list = [];
      for (let j = i0 + 1; j < n && j <= i0 + 120; j++) {
        if (p.C[j] <= stp) break;
        if (tBar < 0 && p.H[j] >= tgt) tBar = j;
        const chNow = p.C[j] < hc - 3 * p.atr[j] ? 1 : 0;
        let mask = 0;
        DETS.forEach((k, b) => { const f = k === 'chand' ? (chNow && !prevCh) : d.ev[k][j]; if (f) mask |= 1 << b; });
        prevCh = chNow; hc = Math.max(hc, p.C[j]);
        const valid = !seen.has(j) && windowOk(p, j, X.jumps, s, { endBefore: CUT });
        seen.add(j);
        const r = { sym: s, j, mask, post: tBar >= 0, valid, out: valid ? outcome(p, j) : null };
        list.push(r); if (valid) recs.push(r);
      }
      trRecs.push(list);
    }
  }
  const nonFire = (b) => summ(recs.filter((r) => !(r.mask & (1 << b))).map((r) => r.out));
  const scoreOf = (sel) => {
    const all = recs.filter(sel), post = all.filter((r) => r.post), pre = all.filter((r) => !r.post);
    const A = summ(all.map((r) => r.out));
    return { ...A, score: A.rev10 - ctl.rev10, rate: 100 * all.length / recs.length, post: summ(post.map((r) => r.out)), pre: summ(pre.map((r) => r.out)) };
  };
  const firstFire = (fired) => { const a = []; for (const list of trRecs) { const r = list.find((x) => x.valid && fired(x, list)); if (r) a.push(r.out); } return summ(a); };
  const rows = DETS.map((k, b) => ({ id: k, ...scoreOf((r) => r.mask & (1 << b)), nf: nonFire(b), first: firstFire((r) => r.mask & (1 << b)) }));
  // two4: top 4 by score among the others (sma20 = reference, excluded)
  const top4 = rows.filter((r) => r.id !== 'sma20').sort((a, b) => b.score - a.score).slice(0, 4).map((r) => r.id);
  const bits = top4.map((k) => 1 << DETS.indexOf(k));
  const two = new Set();
  for (const list of trRecs) list.forEach((r, k) => {
    if (!bits.some((b) => r.mask & b)) return;
    let cnt = 0; for (const b of bits) { for (let q = Math.max(0, k - 4); q <= k; q++) if (list[q].mask & b) { cnt++; break; } }
    if (cnt >= 2) two.add(r);
  });
  rows.push({ id: 'two4', ...scoreOf((r) => two.has(r)), nf: summ(recs.filter((r) => !two.has(r)).map((r) => r.out)), first: firstFire((r) => two.has(r)) });
  for (const r of rows) r.qual = r.id !== 'sma20' && r.score >= 5 && r.miss < ctl.miss;
  const ranked = [...rows].sort((a, b) => b.score - a.score);
  const picks = ranked.filter((r) => r.qual).slice(0, 3).map((r) => r.id);
  return { trades: trades.length, bars: recs.length, ctl, rows: ranked, top4, picks };
}

// Phase-A result, copied from the committed phase-a run (docs/backtests/2026-12-11-r4-phase-a.md) before Phase B was run.
// Scores (DISCOVERY): choch +6.0, swing +5.3, low20 +5.2 (control −10%-first 44.2%, missed upside +14.5%).
export const PHASE_A = { picks: ['choch', 'swing', 'low20'], top4: ['choch', 'swing', 'low20', 'low10'] };

// ---- Phase B simulator -------------------------------------------------------------------------------------------------------------
// cfg: { partial: 'p3' (1/3 at +3 ATR) | 'p5' (1/4 at +5 ATR) | 'none', runner: [det] or [d1,d2,d3] (2-of-3), lock: bool, cap: 120 | null }
export const ONE_X = Object.freeze({ partial: 'p3', runner: ['sma20'], lock: false, cap: 120 });
const PART = { p3: { at: 3, bank: 1 / 3 }, p5: { at: 5, bank: 1 / 4 }, none: null };
export function simX(sym, p, ict, d, cfg, opt = {}) {
  const C = p.C, H = p.H, n = C.length, N = cfg.cap == null ? Infinity : cfg.cap, hi = p.hiN[120];
  const slip = opt.slip ? slipFor(sym) / 100 : 0, tick = opt.mintick ?? 0.01, buf = (x) => (opt.tgtBuf ? x + Math.max(tick, 0.001 * x) : x);
  const part = PART[cfg.partial], dets = cfg.runner, need = dets.length > 1 ? 2 : 1;
  const boHit = (k) => k >= 2 && C[k] > hi[k - 1] && C[k - 1] <= hi[k - 2];
  const signal = (i) => (boHit(i) ? 'BO' : ict?.PB?.has(i) ? 'PB' : ict?.TR?.has(i) ? 'TR' : null);
  const exitAt = (i0, e, a) => {
    let stp = e - 3 * a, act = -1, banked = 0, rest = 1, hc = e;
    const actLvl = e + 3 * a, actHit = buf(actLvl), pLvl = part ? e + part.at * a : Infinity, pHit = buf(pLvl), R = 3 * a;
    const hist = []; // per bar since entry: state bits of the runner detectors
    const blend = (c) => banked + rest * c;
    const sell = (i) => { if (part && rest === 1 && H[i] >= pHit) { banked = part.bank * pLvl; rest = 1 - part.bank; } };
    for (let i = i0 + 1; i < n && i <= i0 + N; i++) {
      let bits = 0;
      dets.forEach((k, b) => { const s = k === 'chand' ? C[i] < hc - 3 * p.atr[i] : !!d.st[k][i]; if (s) bits |= 1 << b; });
      hist.push(bits); hc = Math.max(hc, C[i]);
      if (act < 0) {
        if (C[i] <= stp) return { j: i, price: C[i], reason: 'Stop' };
        if (H[i] >= actHit) {
          act = i; sell(i);
          if (i === i0 + N) return { j: i, price: blend(C[i]), tBar: i, reason: 'Target, then Time' };
          continue;
        }
        if (i === i0 + N) return { j: i, price: C[i], reason: 'Time' };
        continue;
      }
      sell(i);
      let fire = false;
      if (i > i0 + 3) {
        if (need === 1) fire = bits !== 0;
        else if (bits) { let cnt = 0; for (let b = 0; b < dets.length; b++) for (let q = Math.max(0, hist.length - 5); q < hist.length; q++) if (hist[q] & (1 << b)) { cnt++; break; } fire = cnt >= 2; }
      }
      if (C[i] <= stp || fire || i === i0 + N) {
        const why = C[i] <= stp ? (stp > e ? 'Lock' : 'Stop') : fire ? (cfg === ONE_X || (dets.length === 1 && dets[0] === 'sma20') ? 'Trail' : 'Runner') : 'Time';
        return { j: i, price: blend(C[i]), tBar: act, reason: 'Target, then ' + why };
      }
      if (cfg.lock && C[i] >= e + 3 * R) stp = Math.max(stp, e + R);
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
    const a = p.atr[i], e = opt.nextOpen ? p.O[i + 1] : C[i];
    if (!(e > 0)) continue;
    const x = exitAt(i, e, a);
    if (!x) continue;
    busyUntil = x.j;
    const pnl = 100 * ((x.price * (1 - slip)) / (e * (1 + slip)) - 1) - COMM, stopPct = 100 * 3 * a / e;
    rows.push({ sym, open: p.bars[i].date, close: p.bars[x.j].date, t: p.bars[i].time, pnl, R: pnl / stopPct, stopPct, bars: x.j - i, src,
      reason: x.reason, targetHit: x.tBar !== undefined, openIdx: i, closeIdx: x.j });
  }
  return rows;
}
export const FILLS = { base: {}, real: { nextOpen: true, slip: true, tgtBuf: true } };
export function runX(S, X, cfg, fills = 'real', liq = false) {
  const rows = [];
  for (const s of S.symbols) for (const r of simX(s, X.prep[s], X.ict[s], X.D[s], cfg, { mintick: S.meta[s]?.mintick ?? 0.01, ...FILLS[fills] }))
    if (!spansJump(X.jumps, r) && (!liq || liquidAt(S.bars[s], r.openIdx))) rows.push(r);
  return rows;
}

// ---- metrics, exit quality, gate ------------------------------------------------------------------------------------------------------
export function mz(rows, simFrom) {
  const m = met(rows), W = rows.filter((r) => r.pnl > 0).map((r) => r.pnl), Lo = rows.filter((r) => r.pnl <= 0).map((r) => r.pnl);
  const avgWin = W.length ? m.win / W.length : 0, avgLoss = Lo.length ? m.loss / Lo.length : 0;
  const from = simFrom ?? rows.reduce((x, r) => (r.open < x ? r.open : x), '9999');
  return { ...m, avgWin, avgLoss, medWin: W.length ? med(W) : 0, medLoss: Lo.length ? med(Lo) : 0, payoff: avgLoss ? avgWin / -avgLoss : 0,
    share02: m.n ? 100 * W.filter((x) => x <= 2).length / m.n : 0, top5: met(dropTopWinners(rows)).net,
    sim: rows.length ? eqSim(rows, { risk: 0.01, maxPos: 10, noLev: true, from }) : { cagr: 0, dd: 0 } };
}
// exit quality: race after the runner exits (reason ending Runner, or Trail for the SMA20 runner) vs a control on the same window
export function exitQ(rows, X, ctl, win) {
  const a = [];
  for (const r of rows) if (/(Runner|Trail)$/.test(r.reason)) { const p = X.prep[r.sym]; if (windowOk(p, r.closeIdx, X.jumps, r.sym, win)) a.push(outcome(p, r.closeIdx)); }
  const s = summ(a);
  return { ...s, score: s.rev10 - ctl.rev10 };
}
export const RULES = { g1: '1 med win ≥ |med loss|, payoff > ONE', g2: '2 net > ONE, w/o top 5% ≥ ONE', g3: '3 loss, avg loser, streak, DD not worse', g4: '4 WR ≥ 63%', g5: '5 sized CAGR higher, DD ≤ 1 pt deeper', g6: '6 trades ≥ 90% ONE', g7: '7 exit quality ≥ +5 pts' };
export function gate(b, v, q7) {
  const g = {
    g1: v.medWin >= Math.abs(v.medLoss) && v.payoff > b.payoff,
    g2: v.net > b.net && v.top5 >= b.top5,
    g3: v.loss >= b.loss && v.avgLoss >= b.avgLoss && v.streak <= b.streak && v.dd >= b.dd,
    g4: v.wr >= 63,
    g5: v.sim.cagr > b.sim.cagr && v.sim.dd >= b.sim.dd - 1,
    g6: v.n >= 0.9 * b.n,
    g7: q7 >= 5,
  };
  g.verdict = Object.values(g).every(Boolean) ? 'PASS' : g.g1 && g.g3 && g.g4 && g.g6 && g.g7 ? 'PROMISING' : 'FAIL';
  return g;
}

// ---- Phase B variant log (cap 24) ----------------------------------------------------------------------------------------------------
// Batch 1 (12): partial {p3, p5, none} × runner {pick1, pick2, pick3, 2-of-3}, no lock, cap 120.
// Batch 2 (9), rule fixed before batch 1 was run: the 3 batch-1 variants with the highest net w/o top 5% (real fills) among
// those meeting gate items 3 and 4 on DISCOVERY (filled up by net w/o top 5% overall if fewer than 3), each with
// {lock, cap 120}, {no lock, no cap}, {lock, no cap}.
export function batch1(picks) {
  const out = [];
  const runners = [...picks.map((k) => [k]), ...(picks.length === 3 ? [picks] : [])];
  for (const partial of ['p3', 'p5', 'none']) for (const runner of runners) out.push({ id: `B${String(out.length + 1).padStart(2, '0')}`, cfg: { partial, runner, lock: false, cap: 120 } });
  return out;
}
export function batch2(log1) {
  const key = (x) => x.real.top5;
  let pool = log1.filter((x) => x.g.g3 && x.g.g4).sort((a, b) => key(b) - key(a)).slice(0, 3);
  if (pool.length < 3) pool = [...pool, ...log1.filter((x) => !pool.includes(x)).sort((a, b) => key(b) - key(a))].slice(0, 3);
  const out = [];
  let k = log1.length;
  for (const base of pool) for (const [lock, cap] of [[true, 120], [false, null], [true, null]]) out.push({ id: `B${String(++k).padStart(2, '0')}`, from: base.id, cfg: { ...base.cfg, lock, cap } });
  return out;
}
// Finalist rule (fixed before Phase B was run): on DISCOVERY, real fills, vs ONE under the same fills, qualifiers meet gate items
// 1, 3, 4, 6 and 7 (exit quality measured on DISCOVERY vs the DISCOVERY control). X1 = the qualifier with the highest net w/o
// top 5%; X2 = the best qualifier (same key) whose runner differs from X1's. No qualifier -> fallback pool items 3, 4, 6
// (flagged); still none -> no finalist, CONFIRM is not run.
export function pickFinalists(log) {
  const key = (x) => x.real.top5, rk = (x) => x.cfg.runner.join('+');
  let pool = log.filter((x) => ['g1', 'g3', 'g4', 'g6', 'g7'].every((k) => x.g[k])), fallback = false;
  if (!pool.length) { pool = log.filter((x) => ['g3', 'g4', 'g6'].every((k) => x.g[k])); fallback = true; }
  pool = [...pool].sort((a, b) => key(b) - key(a));
  const out = pool[0] ? [pool[0]] : [];
  const second = pool.find((x) => pool[0] && rk(x) !== rk(pool[0]));
  if (second) out.push(second);
  return { picks: out.map((x) => x.id), fallback };
}
// Finalists, copied from the committed Phase-B run before CONFIRM was computed.
// Phase-B result (2026-12-11, docs/backtests/2026-12-11-r4-phase-b.md): all 21 variants fail items 3, 4, 6 and 7 on DISCOVERY
// (real fills); the main pool (1, 3, 4, 6, 7) and the fallback pool (3, 4, 6) are both empty. No finalist: CONFIRM-1/2 are NOT
// run for any variant and --finalist has nothing to run.
export const FINALISTS = {};

// ---- formatting ----------------------------------------------------------------------------------------------------------------------
const fi = (x) => Math.round(x).toLocaleString('en-US');
const sg = (x, d = 0) => (x >= 0 ? '+' : '-') + (d ? Math.abs(x).toFixed(d) : fi(Math.abs(x)));
const pct = (x) => (Number.isFinite(x) ? x.toFixed(0) + '%' : '—');
function cols(m) {
  return [
    ['Trades', fi(m.n), m.n, 0], ['W / L', `${fi(m.wins)} / ${fi(m.lost)}`, 0, 0], ['WR', m.wr.toFixed(1) + '%', +m.wr.toFixed(1), 1],
    ['Med win', sg(m.medWin, 2) + '%', +m.medWin.toFixed(2), 1], ['Med loss', sg(m.medLoss, 2) + '%', +m.medLoss.toFixed(2), 1],
    ['Payoff', m.payoff.toFixed(2), +m.payoff.toFixed(2), 1], ['0–2% wins (of trades)', m.share02.toFixed(1) + '%', +m.share02.toFixed(1), -1],
    ['Avg win', sg(m.avgWin, 2) + '%', +m.avgWin.toFixed(2), 1], ['Avg loss', sg(m.avgLoss, 2) + '%', +m.avgLoss.toFixed(2), 1],
    ['Total win', sg(m.win) + '%', Math.round(m.win), 1], ['Total loss', sg(m.loss) + '%', Math.round(m.loss), 1], ['Net', sg(m.net) + '%', Math.round(m.net), 1],
    ['Net w/o top 5%', sg(m.top5) + '%', Math.round(m.top5), 1], ['PF', m.pf.toFixed(2), +m.pf.toFixed(2), 1], ['Avg R', sg(m.avgR, 2), +m.avgR.toFixed(2), 1],
    ['Streak', String(m.streak), m.streak, -1], ['Max DD (summed)', sg(m.dd) + '%', Math.round(m.dd), 1],
    ['Sized CAGR / DD', `${m.sim.cagr.toFixed(1)}% / ${m.sim.dd.toFixed(1)}%`, +m.sim.cagr.toFixed(1), 1],
    ['Exit quality', m.q ? `${sg(m.q.score, 1)} (n ${m.q.n})` : '—', m.q ? +m.q.score.toFixed(1) : 0, m.q ? 1 : 0],
  ];
}
const EMPTY = { n: 0, wins: 0, lost: 0, wr: 0, medWin: 0, medLoss: 0, payoff: 0, share02: 0, avgWin: 0, avgLoss: 0, win: 0, loss: 0, net: 0, top5: 0, pf: 0, avgR: 0, streak: 0, dd: 0, sim: { cagr: 0, dd: 0 } };
const mark = (o, nv, dir) => (dir === 0 || o === nv ? '' : (nv - o) * dir > 0 ? ' 🟢⬆' : ' 🔴⬇');
export const HEAD = (first) => { const c = cols(EMPTY); return [`| ${first} | ` + c.map((x) => x[0]).join(' | ') + ' |', '| :--- |' + ' :---: |'.repeat(c.length)]; };
export const plain = (label, m) => `| ${label} | ` + cols(m).map((c) => c[1]).join(' | ') + ' |';
export const cmp = (label, b, v) => `| ${label} | ` + cols(b).map((c, k) => { const x = cols(v)[k]; return c[1] === x[1] ? x[1] : `${c[1]} → **${x[1]}**${mark(c[2], x[2], x[3])}`; }).join(' | ') + ' |';
const yn = (x) => (x ? '✅' : '❌');
const GATE_HEAD = (first) => [`| ${first} | ${Object.values(RULES).join(' | ')} | Verdict |`, '|---|' + '---|'.repeat(Object.keys(RULES).length + 1)];
const gateRow = (label, g) => `| ${label} | ${Object.keys(RULES).map((k) => yn(g[k])).join(' | ')} | **${g.verdict}** |`;
export const describe = (cfg) => `${{ p3: '1/3 at +3 ATR', p5: '1/4 at +5 ATR', none: 'no partial' }[cfg.partial]}; runner ${cfg.runner.length > 1 ? '2-of-3 (' + cfg.runner.join(', ') + ')' : cfg.runner[0]}; ${cfg.lock ? '+3R → stop +1R' : 'no lock'}; ${cfg.cap ? 'cap ' + cfg.cap : 'no cap'}`;

// ---- steps ---------------------------------------------------------------------------------------------------------------------------
const disc = (rows) => rows.filter((r) => r.open < CUT), conf1 = (rows) => rows.filter((r) => r.open >= CUT);
const WIN = { DISCOVERY: { endBefore: CUT }, 'CONFIRM-1': { startFrom: CUT }, 'CONFIRM-2': {} };
const SIMFROM = { DISCOVERY: '2005-01-01', 'CONFIRM-1': CUT, 'CONFIRM-2': undefined };
const withQ = (rows, set, X, ctl) => ({ ...mz(rows, SIMFROM[set]), q: exitQ(rows, X, ctl, WIN[set]) });

function stepBaseline(S, X, o) {
  const key = (r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(9)}`;
  o('## ONE reproduction and simX parity (EGX100, all years)', '');
  const pairs = [['base', {}], ['real', { nextOpen: true, slip: true, tgtBuf: true }]];
  const J = {};
  for (const [name, opt] of pairs) {
    const ref = runSet(S, X, DEFAULT, opt).rows, mine = runX(S, X, ONE_X, name);
    const A = new Set(ref.map(key)), B = new Set(mine.map(key)), diff = [...A].filter((k) => !B.has(k)).length + [...B].filter((k) => !A.has(k)).length;
    const m = met(ref);
    J[name] = { n: m.n, wr: m.wr, pf: m.pf, diff };
    o(`- ${name} fills: one-validate simOne ${fi(ref.length)} trades, WR ${m.wr.toFixed(1)}%, PF ${m.pf.toFixed(2)}, net ${sg(m.net)}%; simX(ONE) ${fi(mine.length)} trades; ${diff} differ: **${diff ? 'DIFFERENT' : 'identical'}**.`);
  }
  o('', 'Published baseline: 3,634–3,637 trades, WR 63.7%, PF 2.28 (base fills).', '');
  if (J.base.diff || J.real.diff) throw new Error('simX parity failed');
  return J;
}

function stepPhaseA(S, X, o) {
  const A = phaseA(S, X);
  o('## Phase A: reversal detectors ranked (DISCOVERY, in-sample)', '');
  o(`${fi(A.trades)} ONE trades opened before 2020 (base fills); ${fi(A.bars)} scored in-trade bars (entry+1 to the bar before the 3-ATR close stop, at most 120 bars, windows ending before 2020, no restructuring). `
    + `Control (every 5th EGX100 bar, same window rules): n ${fi(A.ctl.n)}, +10% before −10% ${pct(A.ctl.up10)}, **−10% first ${A.ctl.rev10.toFixed(1)}%**, +20% before −20% ${pct(A.ctl.up20)}, median highest high next 60 bars **+${A.ctl.miss.toFixed(1)}%**.`, '');
  o('Score = (−10%-first rate after the firing bar) − (control rate). Qualifies: score ≥ +5 pts AND missed upside below the control\'s. sma20 is the reference (today\'s exit) and is not eligible.', '');
  o('| Rank | Detector | Fires | Fire rate (of in-trade bars) | +10% first | −10% first | **Score** | +20% before −20% | Missed upside (median) | Post-partial: n / score | Pre-partial: n / score | Non-firing bars: −10% first | First fire per trade: n / score | Qualifies |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  A.rows.forEach((r, k) => o(`| ${k + 1} | ${r.id} | ${fi(r.n)} | ${r.rate.toFixed(1)}% | ${pct(r.up10)} | ${r.rev10.toFixed(1)}% | **${sg(r.score, 1)}** | ${pct(r.up20)} | +${r.miss.toFixed(1)}% | ${fi(r.post.n)} / ${sg(r.post.rev10 - A.ctl.rev10, 1)} | ${fi(r.pre.n)} / ${sg(r.pre.rev10 - A.ctl.rev10, 1)} | ${r.nf.rev10.toFixed(1)}% | ${fi(r.first.n)} / ${sg(r.first.rev10 - A.ctl.rev10, 1)} | ${r.id === 'sma20' ? 'reference' : yn(r.qual)} |`));
  o('', `two4 = two of the top 4 (${A.top4.join(', ')}) within 5 bars.`, '');
  o(`**Phase-A picks (top 3 qualifiers by score): ${A.picks.length ? A.picks.join(', ') : 'none — Phase A FAILS'}.**`, '');
  return A;
}

function evalVariant(S, X, cfg, ctl, one) {
  const real = disc(runX(S, X, cfg, 'real')), base = disc(runX(S, X, cfg, 'base'));
  const x = { real: withQ(real, 'DISCOVERY', X, ctl), base: withQ(base, 'DISCOVERY', X, ctl) };
  x.g = gate(one.real, x.real, x.real.q.score);
  return x;
}
function stepPhaseB(S, X, o) {
  if (!PHASE_A.picks?.length) throw new Error('no Phase-A picks committed');
  const ctl = control(S, X, WIN.DISCOVERY);
  const one = { real: withQ(disc(runX(S, X, ONE_X, 'real')), 'DISCOVERY', X, ctl), base: withQ(disc(runX(S, X, ONE_X, 'base')), 'DISCOVERY', X, ctl) };
  const log = [];
  for (const v of batch1(PHASE_A.picks)) log.push({ ...v, ...evalVariant(S, X, v.cfg, ctl, one) });
  for (const v of batch2(log.slice())) log.push({ ...v, ...evalVariant(S, X, v.cfg, ctl, one) });
  if (log.length > 24) throw new Error('variant cap exceeded');
  o('## Phase B: DISCOVERY variant log (EGX100, trades opened before 2020, in-sample)', '', `${log.length} variants of the 24 allowed (batch 1: ${batch1(PHASE_A.picks).length}; batch 2 by the pre-declared rule). Phase-A picks: ${PHASE_A.picks.join(', ')}. Sized sim: 1% risk at the stop, 10 slots, 1× gross, entries 2005–2019. Exit quality = runner-exit −10%-first rate − control (${ctl.rev10.toFixed(1)}%).`, '');
  o('### Real fills (the gate)', '', ...HEAD('ONE → variant'), plain('ONE (One Position)', one.real));
  for (const x of log) o(cmp(`${x.id}${x.from ? ' (from ' + x.from + ')' : ''}: ${describe(x.cfg)}`, one.real, x.real));
  o('', '### Base fills (reference)', '', ...HEAD('ONE → variant'), plain('ONE (One Position)', one.base));
  for (const x of log) o(cmp(x.id, one.base, x.base));
  o('', '### Gate items on DISCOVERY, real fills (information and finalist rule)', '', ...GATE_HEAD('Variant'));
  for (const x of log) o(gateRow(x.id, x.g));
  const pick = pickFinalists(log);
  o('', `Finalist rule → **${pick.picks.join(', ') || 'none'}**${pick.picks.length && pick.fallback ? ' (fallback pool: items 3, 4, 6)' : ''}.`, '');
  return { ctl, one, log: log.map((x) => ({ id: x.id, from: x.from, cfg: x.cfg, real: x.real, base: x.base, g: x.g })), pick };
}

function setsFor(S, X, E, XE, cfg, fills) { const u = runX(S, X, cfg, fills); return { 'CONFIRM-1': conf1(u), 'CONFIRM-2': runX(E, XE, cfg, fills, true) }; }
function stepConfirm(S, X, E, XE, o) {
  if (!Object.keys(FINALISTS).length) throw new Error('no finalists committed');
  const ctl = { 'CONFIRM-1': control(S, X, WIN['CONFIRM-1']), 'CONFIRM-2': control(E, XE, WIN['CONFIRM-2']) };
  const XX = { 'CONFIRM-1': X, 'CONFIRM-2': XE };
  const ONE = { real: setsFor(S, X, E, XE, ONE_X, 'real'), base: setsFor(S, X, E, XE, ONE_X, 'base') };
  const mOf = (rows, set) => withQ(rows, set, XX[set], ctl[set]);
  const B = {}; for (const fl of ['real', 'base']) for (const set of ['CONFIRM-1', 'CONFIRM-2']) (B[fl] ||= {})[set] = mOf(ONE[fl][set], set);
  o('## CONFIRM-1 and CONFIRM-2 (run once; finalists committed before)', '');
  o(`Controls (−10% first): CONFIRM-1 (EGX100 days from 2020) ${ctl['CONFIRM-1'].rev10.toFixed(1)}% (n ${fi(ctl['CONFIRM-1'].n)}); CONFIRM-2 (${E.symbols.length} OPEN extras, all days) ${ctl['CONFIRM-2'].rev10.toFixed(1)}% (n ${fi(ctl['CONFIRM-2'].n)}). Sized sim: CONFIRM-1 entries from 2020; CONFIRM-2 its whole period.`, '');
  const J = { ctl, one: B, finalists: {} };
  for (const [id, f] of Object.entries(FINALISTS)) {
    const M = {}, G = {};
    o(`### ${id} (= ${f.from}): ${describe(f.cfg)}`, '');
    for (const fl of ['real', 'base']) {
      const R = setsFor(S, X, E, XE, f.cfg, fl);
      o(`${fl === 'real' ? 'Real fills (gate)' : 'Base fills (reference)'}:`, '', ...HEAD('ONE → ' + id));
      for (const set of ['CONFIRM-1', 'CONFIRM-2']) { const v = mOf(R[set], set); (M[fl] ||= {})[set] = v; o(plain(`ONE, ${set}`, B[fl][set]), cmp(`${id}, ${set}`, B[fl][set], v)); }
      o('');
    }
    const q7 = M.real['CONFIRM-1'].q.score;
    o(...GATE_HEAD('Set (real fills)'));
    for (const set of ['CONFIRM-1', 'CONFIRM-2']) { G[set] = gate(B.real[set], M.real[set], q7); o(gateRow(set, G[set])); }
    const order = ['FAIL', 'PROMISING', 'PASS'], verdict = order[Math.min(...Object.values(G).map((g) => order.indexOf(g.verdict)))];
    o('', `Item 7 is measured on CONFIRM-1 (${sg(q7, 1)} pts) and applies to both rows. CONFIRM-2 exit quality (information): ${sg(M.real['CONFIRM-2'].q.score, 1)} pts.`, '', `**${id}: ${verdict}**`, '');
    J.finalists[id] = { M, G, verdict };
  }
  return J;
}

// Close-out (information, no pass rule): ONE's own figures on every set with the full column list, and an exit-reason autopsy of
// ONE and four DISCOVERY variants. Runs no variant on CONFIRM (no finalist was committed).
export const AUTOPSY_IDS = ['B01', 'B09', 'B14', 'B17'];
function stepSummary(S, X, E, XE, o) {
  const ctl = { DISCOVERY: control(S, X, WIN.DISCOVERY), 'CONFIRM-1': control(S, X, WIN['CONFIRM-1']), 'CONFIRM-2': control(E, XE, WIN['CONFIRM-2']) };
  const J = { ctl, one: {}, autopsy: {} };
  o('## One Position on every set (the reference; no round-4 variant is run on CONFIRM)', '', ...HEAD('Set, fills'));
  for (const fl of ['real', 'base']) {
    const u = runX(S, X, ONE_X, fl), c2 = runX(E, XE, ONE_X, fl, true);
    const sets = { DISCOVERY: [disc(u), X], 'CONFIRM-1': [conf1(u), X], 'CONFIRM-2': [c2, XE] };
    for (const [set, [rows, XX]] of Object.entries(sets)) { const m = withQ(rows, set, XX, ctl[set]); (J.one[fl] ||= {})[set] = m; o(plain(`ONE, ${set}${set === 'DISCOVERY' ? ' (in-sample)' : ''}, ${fl}`, m)); }
  }
  o('', `Controls (−10% first): DISCOVERY ${ctl.DISCOVERY.rev10.toFixed(1)}%, CONFIRM-1 ${ctl['CONFIRM-1'].rev10.toFixed(1)}%, CONFIRM-2 ${ctl['CONFIRM-2'].rev10.toFixed(1)}%. Exit quality = −10%-first rate after ONE's SMA20 runner exits − control.`, '');
  o('## Exit autopsy, DISCOVERY, real fills (in-sample)', '');
  // B01 and B09 are batch-1 configs; B14 and B17 (batch 2) are the configs logged in docs/backtests/2026-12-11-r4-phase-b.md
  const b1 = batch1(PHASE_A.picks), LOGGED = { B14: { partial: 'none', runner: ['low20'], lock: false, cap: null }, B17: { partial: 'none', runner: ['choch'], lock: false, cap: null } };
  const vs = [['ONE', ONE_X], ...AUTOPSY_IDS.map((id) => [id, LOGGED[id] || b1.find((v) => v.id === id).cfg])];
  o('| Model | Exit | Trades | Share | WR | Avg % | Total % | Avg bars held |', '|---|---|---|---|---|---|---|---|');
  for (const [id, cfg] of vs) {
    const rows = disc(runX(S, X, cfg, 'real')), g = {};
    for (const r of rows) {
      const k = r.reason === 'Stop' ? 'Stop before +3 ATR' : r.reason === 'Time' ? 'Cap before +3 ATR' : r.reason.replace('Target, then ', 'After +3 ATR: ').replace('Trail', 'SMA20').replace('Runner', 'runner detector').replace('Time', 'cap').replace('Stop', 'initial stop').replace('Lock', '+1R lock');
      (g[k] ||= []).push(r);
    }
    const tot = (a) => a.reduce((s, r) => s + r.pnl, 0);
    J.autopsy[id] = {};
    for (const [k, a] of Object.entries(g).sort((x, y) => y[1].length - x[1].length)) {
      const w = a.filter((r) => r.pnl > 0).length, row = { n: a.length, wr: 100 * w / a.length, avg: tot(a) / a.length, tot: tot(a), bars: a.reduce((s, r) => s + r.bars, 0) / a.length };
      J.autopsy[id][k] = row;
      o(`| ${id} | ${k} | ${fi(row.n)} | ${(100 * row.n / rows.length).toFixed(1)}% | ${row.wr.toFixed(1)}% | ${sg(row.avg, 2)} | ${sg(row.tot)} | ${row.bars.toFixed(0)} |`);
    }
    const act = rows.filter((r) => r.targetHit), lostAfter = act.filter((r) => r.pnl <= 0);
    o(`| ${id} | **all** | ${fi(rows.length)} | 100% | ${(100 * rows.filter((r) => r.pnl > 0).length / rows.length).toFixed(1)}% | ${sg(tot(rows) / rows.length, 2)} | ${sg(tot(rows))} | ${(rows.reduce((s, r) => s + r.bars, 0) / rows.length).toFixed(0)} |`);
    o(`| ${id} | reached +3 ATR, then closed at a loss | ${fi(lostAfter.length)} | ${(100 * lostAfter.length / rows.length).toFixed(1)}% of trades, ${(100 * lostAfter.length / Math.max(1, act.length)).toFixed(1)}% of those that reached +3 ATR | 0% | ${sg(tot(lostAfter) / Math.max(1, lostAfter.length), 2)} | ${sg(tot(lostAfter))} | ${(lostAfter.reduce((s, r) => s + r.bars, 0) / Math.max(1, lostAfter.length)).toFixed(0)} |`);
    J.autopsy[id].lostAfter = { n: lostAfter.length, of: act.length, tot: tot(lostAfter) };
  }
  o('');
  return J;
}

// EXAM entry point (coordinator only): finalist vs ONE on a symbol list, real and base fills, point-in-time liquid, all years
export function runFinalist(id, S) {
  const f = FINALISTS[id]; if (!f) throw new Error(`unknown finalist ${id}; known: ${Object.keys(FINALISTS).join(', ') || 'none'}`);
  const X = ctx(S), ctl = control(S, X, {}), out = {};
  for (const fl of ['real', 'base']) {
    const b = runX(S, X, ONE_X, fl, true), v = runX(S, X, f.cfg, fl, true);
    out[fl] = { b: { ...mz(b), q: exitQ(b, X, ctl, {}) }, v: { ...mz(v), q: exitQ(v, X, ctl, {}) } };
    out[fl].g = gate(out[fl].b, out[fl].v, out[fl].v.q.score);
  }
  return out;
}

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
    if (!FINALISTS[args.finalist]) throw new Error(`unknown finalist ${args.finalist}; known: ${Object.keys(FINALISTS).join(', ') || 'none'}`);
    let symbols;
    if (args['symbols-from'] === 'exam') { if (!args['confirm-exam']) throw new Error('EXAM is run once by the coordinator: add --confirm-exam'); symbols = splitExtra(extraDir).exam; }
    else if (args['symbols-from'] === 'open') symbols = splitExtra(extraDir).open;
    else throw new Error('--finalist needs --symbols-from exam|open');
    const S = loadList(symbols, extraDir, dataDir), r = runFinalist(args.finalist, S);
    o(`## ${args.finalist} vs ONE on ${symbols.length} stocks (${args['symbols-from']}), point-in-time liquid trades, all years`, '');
    for (const fl of ['real', 'base']) o(`${fl} fills:`, '', ...HEAD('ONE → ' + args.finalist), plain('ONE', r[fl].b), cmp(args.finalist, r[fl].b, r[fl].v), '', ...GATE_HEAD('Gate'), gateRow(fl, r[fl].g), '');
    return finish(r);
  }
  const step = args.step || 'baseline';
  const S = loadEgx100(dataDir), X = ctx(S);
  o(`<!-- r4-exit-intel.mjs --step ${step} | ${S.symbols.length} EGX100 stocks -->`, '');
  if (step === 'baseline') return finish(stepBaseline(S, X, o));
  if (step === 'phase-a') return finish(stepPhaseA(S, X, o));
  if (step === 'phase-b') return finish(stepPhaseB(S, X, o));
  if (step === 'confirm') { const E = loadList(splitExtra(extraDir).open, extraDir, dataDir); return finish(stepConfirm(S, X, E, ctx(E), o)); }
  if (step === 'summary') { const E = loadList(splitExtra(extraDir).open, extraDir, dataDir); return finish(stepSummary(S, X, E, ctx(E), o)); }
  throw new Error('unknown --step');
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) main();
