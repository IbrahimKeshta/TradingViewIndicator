// Round 20 "ONE vs X-IDX vs U5 as a realistic live account" (protocol docs/backtests/2026-12-17-r20-live-account-protocol.md,
// commit 2ee1405). A simulation of a real account, not a model search: nothing is tuned or selected. Research only: Pine, ThndrX and
// the shipped model are not touched. EXAM stocks are never loaded (load19 = EGX100 + splitExtra(...).open).
//
//   node tools/backtest/r20-live-account.mjs --data <egx-div> --extra <egx-div-extra> --cut 2026-12-16 --step parity [--out f.md]
//   node tools/backtest/r20-live-account.mjs --data <egx-div> --extra <egx-div-extra> --cut 2026-12-16 --step run --json f.json [--out f.md]
//   node tools/backtest/r20-live-account.mjs --report f.json --out report.md        (tables only, from a run's JSON)
//
// ---- Operational definitions (written before any round-20 result; also in docs/backtests/2026-12-17-r20-log.md) ---------------------
// Models (frozen, r19 definitions via r19-phase-b variantSig): ONE; X-IDX; U5 (CMF cut 0.199 = r19's, fitted on U items whose
//   trade closed before 2020); U5-early = U5 with the cut refitted exactly as r19 (80% quantile, linear, of CMF(20) at every ONE signal
//   bar of the record whose independent ONE trade closed before the cut date) but with closes before 2016-01-01 only.
// Signal stream = the indicator's own one-position trades per stock (r18 simStock18 loop with exit18, no knob): a signal shows only
//   while the indicator is flat, whether or not the account took the previous one (the user trades from the indicator's chart).
//   Indicator levels: ef = O[signal+1], a = ATR[signal] (repo ATR, 14-bar SMA of true range), stop = ef - 3a, target = ef + 3a
//   (fills when the high clears it by max(tick, 0.1%)), runner exits on close < SMA20 from bar signal+4 once armed, cap signal+120.
//   The first signal whose indicator trade is still open at the data end is kept (the account may hold it; marked to market).
// Universe: EGX100 + OPEN extras; an extra's signal is skipped when the stock is not point-in-time liquid at the signal bar (liquidAt,
//   as rounds 7-19). Trades spanning an unadjusted restructuring (spansJump on the indicator trade): mechanic 7.
// Account: 1,000,000 EGP; max 8 positions (pending entry orders count; a position counts until it is fully sold, so the account never
//   holds more than 8 names: protocol "max 8 open at once"; the reading "a slot frees when the full exit order is placed" is the
//   information row 'info: slot freed when the exit is ordered');
//   size = equity at the signal-day close / 8, capped by free settled cash (and the ADV cap). Buys: integer shares; the budget is
//   reserved at the signal close; unused budget returns at the fill. Below 10,000 EGP the signal is skipped.
// Priority: the day's signals are taken in a random order (seed s: rng(9001 + s - 1), Fisher-Yates per day; s = 1..20).
// Mechanics (LIVE = all on):
//   1 timing  exits: a stop / trail / time trigger at bar j's close is a market order for the stock's next bar's open. The 1/3 target
//             is a resting limit: filled at the target when the high clears it (buffer above), or at the open when the open is at or
//             above it; checked intraday before the close triggers (so a bar can bank the third and then trigger the rest).
//             Off: research order (stop checked before the target, exits at the trigger close).
//   2 costs   slippage 0.1% EGX30 / 0.2% others per side (one-validate slipFor), commission 0.30% round trip = 0.15% per side.
//   3 locked  a bar with high = low whose close is >= 9.5% from the prior close: locked up -> no buy at its open (the order carries;
//             cancelled once the indicator trade has closed); locked down -> no sale that day (carries to the next bar).
//   4 liq     entry <= 5% of the 20-bar average traded value (close x volume, bars signal-19..signal); a smaller allowed size is a
//             partial fill; exits sell at most 10% of that day's traded value (close x volume), the rest carries to the next open.
//   5 t2      sale proceeds settle two trading days later (global calendar = union of all stock dates).
//   6         capacity: 20 priority orders (always on; reported as the median and the 10-90% range).
//   7 jumps   on: an account position held across a jump bar is kept and re-based (shares x C[k-1]/O[k], levels / that factor,
//             research ATR levels otherwise unchanged; the SMA20 is the raw series); off: signals whose indicator trade spans a jump
//             are skipped (research convention).
//   8 tax     sensitivity only: 10% of each calendar year's net realised gain (if positive), paid from cash at the year's last day.
//   9 x2      commission 0.60% round trip and 2x slippage.
// Execution modes (protocol amendment 1, commit 76a7bc4): Mode OPEN = the mechanics above (primary). Mode CLOSE = entries and
//   close-triggered exits (stop, SMA20, time) fill at that bar's own close + the same slippage, in the closing-price session, capped
//   at 2% of that bar's traded value (close x volume); a bar locked either way (high = low, >= 9.5% from the prior close) gets no
//   CLOSE fill. Unfilled remainders go to the next open under the Mode OPEN rules (an entry remainder is a top-up of the position,
//   dropped if the position is exiting / armed or the indicator trade has closed). The 1/3 target stays an intraday limit. Uses
//   only information known at that close (signal / trigger, close, that day's volume). The 2% cap is kept when mechanic 4 is off.
//   Stop and target levels stay the indicator's (ef = O[signal+1], known before any exit decision at a close >= signal+1).
// Parity mode (OFF): mechanics 1, 3, 4, 5, 7 off, research costs, unlimited slots and cash, one unit per trade. The account's closed
//   trades must equal r19's research rows (runSig, st.valid) trade for trade (sym, signal date, exit date, pnl to 1e-9).
// Reported per model x period: see the protocol's 'Reported' list. pnl % per trade = proceeds / buy cost - 1 (after costs);
//   R = pnl % / (3a / ef). Streak = longest run of losing account trades in entry order. Research net/trade = mean pnl of the
//   research rows (valid, closed) with signal date in the period; pnlRes = research formula on the account's raw fills.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from './egx100-common.mjs';
import { spansJump } from './standard-report.mjs';
import { slipFor, rng } from './one-validate.mjs';
import { liquidAt } from './loss-before-target.mjs';
import { exit18 } from './r18-full-capital.mjs';
import { variantSig, baseState, runSig, load19 } from './r19-phase-b.mjs';
import { simAt, quantile } from './r19-entry-points.mjs';
import { sigOf } from './r15-in-trade-adds.mjs';
import { WF_FROM, ctx6 } from './r6-f04.mjs';
import { REC_TO, shuffleBars } from './r9-stocks.mjs';

export const COMM = 0.30, START_CAP = 1e6, MAX_POS = 8, MIN_ORDER = 10000, ADV_SHARE = 0.05, EXIT_SHARE = 0.10, CLOSE_SHARE = 0.02, LOCK = 0.095, TAX = 0.10;
export const MODES = ['OPEN', 'CLOSE'];
export const SEEDS = 20, SEED0 = 9001, EARLY_CUT_TO = '2016-01-01', R19_CUT_TO = '2020-01-01';
export const MODELS = ['ONE', 'X-IDX', 'U5', 'U5-early'];
export const PERIODS = [{ id: '2008-2026', from: '2008-01-01' }, { id: '2020-2026', from: '2020-01-01' }];
export const LIVE = Object.freeze({ mode: 'OPEN', timing: true, costs: true, locked: true, liq: true, t2: true, jumps: true, tax: false, costMul: 1, unlimited: false, openEnd: true, slotOnExit: false });
export const OFF = Object.freeze({ mode: 'OPEN', timing: false, costs: true, locked: false, liq: false, t2: false, jumps: false, tax: false, costMul: 1, unlimited: true, openEnd: false });
export const SENS = [
  ['LIVE', {}], ['1 off: exits at trigger close', { timing: false }], ['2 off: no slippage or costs', { costs: false }], ['3 off: no locked days', { locked: false }],
  ['4 off: no liquidity caps', { liq: false }], ['5 off: cash settles at once', { t2: false }], ['7 off: restructurings skipped', { jumps: false }],
  ['8 on: 10% tax on realised gain', { tax: true }], ['9 on: double costs', { costMul: 2 }],
  ['info: slot freed when the exit is ordered', { slotOnExit: true }],
];

// ---- indicator trades (the signal stream) ----------------------------------------------------------------------------------------
const lockedUp = (p, k, on) => on && k > 0 && p.H[k] === p.L[k] && p.C[k] >= p.C[k - 1] * (1 + LOCK);
const lockedDown = (p, k, on) => on && k > 0 && p.H[k] === p.L[k] && p.C[k] <= p.C[k - 1] * (1 - LOCK);
const lockedAny = (p, k, on) => lockedUp(p, k, on) || lockedDown(p, k, on);
export { lockedUp, lockedDown, lockedAny };
// sig: per-bar 'BO' | 'PB' | 'TR' | null (r19 variantSig). Same loop and float expressions as r18 simStock18 with no knob.
export function indicatorTrades(st, sig) {
  const p = st.p, O = p.O, n = p.C.length, tick = st.mintick ?? 0.01, buf = (x) => x + Math.max(tick, 0.001 * x);
  const slip = slipFor(st.sym) / 100, out = [], J = { [st.sym]: st.jumps || [] };
  let busy = -1, open = false;
  for (let i = 260; i < n - 2; i++) {
    if (i <= busy) continue;
    const src = sig[i];
    if (!src) continue;
    const a = p.atr[i], ef = O[i + 1];
    const x = exit18(p, st.d, i, ef, a, buf, ef - 3 * a, null, null);
    if (!x) { if (!open) { open = true; out.push({ i, src, ef, a, closeIdx: Infinity, pnl: null, open: p.bars[i].date, close: null }); } continue; }
    busy = x.j;
    out.push({ i, src, ef, a, closeIdx: x.j, pnl: 100 * ((x.val * (1 - slip)) / (ef * (1 + slip)) - 1) - COMM, open: p.bars[i].date, close: p.bars[x.j].date, reason: x.reason, act: x.act });
  }
  for (const t of out) {
    t.liquid = !st.liq || liquidAt(st.bars, t.i);
    t.jump = spansJump(J, { sym: st.sym, open: t.open, close: t.close ?? p.bars[n - 1].date });
    let s = 0; for (let k = t.i - 19; k <= t.i; k++) { const v = p.C[k] * st.bars[k].volume; s += Number.isFinite(v) ? v : 0; }
    t.adv = s / 20;
  }
  return out;
}
// research rows from indicator trades (= r19 runSig rows: closed, liquid, no jump)
export const researchRows = (st, tr) => tr.filter((t) => t.pnl !== null && t.liquid && !t.jump).map((t) => ({ sym: st.sym, open: t.open, close: t.close, pnl: t.pnl, src: t.src, openIdx: t.i, closeIdx: t.closeIdx }));

// ---- world -------------------------------------------------------------------------------------------------------------------------
// stocks: [{ sym, p (prep with O), d (detSeries), bars, mintick, liq, jumps }]; trades: { model: [per-stock indicator trades] }
export function buildWorld(stocks, trades) {
  const set = new Set(); for (const st of stocks) for (const b of st.bars) set.add(b.date);
  const cal = [...set].sort(), gOf = new Map(cal.map((d, g) => [d, g]));
  const bar = stocks.map((st) => { const a = new Int32Array(cal.length).fill(-1); st.bars.forEach((b, k) => { a[gOf.get(b.date)] = k; }); return a; });
  const sig = {};
  for (const [m, per] of Object.entries(trades)) {
    const day = new Map();
    per.forEach((list, s) => { for (const t of list) { const g = gOf.get(stocks[s].bars[t.i].date); if (!day.has(g)) day.set(g, []); day.get(g).push({ s, t }); } });
    sig[m] = day;
  }
  return { stocks, cal, gOf, bar, sig, trades };
}

// ---- account simulator ---------------------------------------------------------------------------------------------------------------
export function simAccount(W, model, cfgIn = {}, { seed = 1, from = '2008-01-01', to = null, capital = START_CAP, maxPos = MAX_POS } = {}) {
  const cfg = { ...LIVE, ...cfgIn }, rnd = rng(SEED0 + seed - 1), unl = cfg.unlimited;
  const commSide = cfg.costs ? (COMM * cfg.costMul) / 200 : 0, slipOf = (st) => (cfg.costs ? (slipFor(st.sym) / 100) * cfg.costMul : 0);
  const cal = W.cal; let g0 = cal.findIndex((d) => d >= from); if (g0 < 0) g0 = cal.length;
  let gEnd = cal.length - 1; if (to) while (gEnd >= 0 && cal[gEnd] > to) gEnd--;
  let cash = capital, reserved = 0, unsettledAmt = 0, taxPaid = 0, realisedY = 0, signals = 0, partial = { liq: 0, cash: 0 };
  const unsettled = [], pos = new Map(), pend = new Map(), trades = [], eq = [], miss = { held: 0, slot: 0, cash: 0, liquidity: 0, locked: 0, universe: 0, jump: 0 };
  let carriedEntries = 0, carriedExits = 0, jumpHeld = 0, peakPos = 0, minCash = capital;
  const close2 = { entries: 0, cutEntry: 0, lockedEntry: 0, exits: 0, cutExit: 0, lockedExit: 0, topups: 0 };
  const credit = (g, amt) => { if (cfg.t2 && !unl) { unsettled.push({ g: g + 2, amt }); unsettledAmt += amt; } else cash += amt; };
  const lastDayOfYear = (g) => g === gEnd || cal[g + 1].slice(0, 4) !== cal[g].slice(0, 4);
  const capShares = (P, k, price) => {
    if (!cfg.liq || unl) return Infinity;
    const v = P.st.p.C[k] * P.st.bars[k].volume; if (!(v > 0)) return 0;
    return Math.max(0, (EXIT_SHARE * v - P.soldVal) / (price > 0 ? price : Infinity));
  };
  // sell q shares of P at raw price px on bar k (global day g); full = true when this sale closes the position (rv expression order)
  const sell = (P, q, px, g, k, kind) => {
    const st = P.st, s = slipOf(st), net = q * px * (1 - s) * (1 - commSide), basis = P.sh > 0 ? P.cost * Math.min(1, q / P.sh) : 0;
    P.proceeds += net; P.soldVal += q * px; realisedY += net - basis;
    if (kind === 'tgt' && P.exact) { P.rv += P.held * (1 / 3) * px * P.mul; P.held = P.held * (1 - 1 / 3); }
    else if (P.exact && q >= P.sh - 1e-12) P.rv += P.held * px * P.mul;
    else { P.rv += (q / P.sh0) * px * P.mul; P.exact = false; }
    P.sh -= q; if (P.sh < 1e-9) P.sh = 0;
    P.cost = Math.max(P.cost - basis, 0);
    credit(g, net); P.lastK = k;
  };
  const close = (P, g) => {
    const st = P.st, slip = slipFor(st.sym) / 100, pnl = 100 * (P.proceeds / P.buy - 1), stopPct = 100 * 3 * P.a / P.ef;
    trades.push({ sym: st.sym, sig: st.bars[P.t.i].date, entry: st.bars[P.entryK].date, exit: cal[g], src: P.t.src, buy: P.buy, proceeds: P.proceeds, egp: P.proceeds - P.buy, pnl, R: pnl / stopPct,
      pnlRes: 100 * ((P.rv * (1 - slip)) / (P.e0 * (1 + slip)) - 1) - COMM, reason: P.reason, armed: P.armed, jump: P.jumped, open: false, partial: P.partial, s: P.s });
    pos.delete(P.s);
  };
  // exit triggers at bar k's close (k >= entry bar)
  const trigger = (P, reason, g, k) => {
    P.reason = reason; P.exiting = true;
    const p = P.st.p;
    if (cfg.timing && cfg.mode === 'CLOSE') {
      // closing-price session: fill at C[k] up to 2% of day k's traded value; locked day or remainder -> next open
      if (lockedAny(p, k, cfg.locked)) { close2.lockedExit++; carriedExits++; return; }
      const cap = closeCap(P.st, k), q = Math.min(P.sh, cap);
      close2.exits++; if (q < P.sh) close2.cutExit++;
      if (q > 0) sell(P, q, p.C[k], g, k, 'exit');
      if (P.sh > 0) carriedExits++; else close(P, g);
      return;
    }
    if (!cfg.timing) {
      if (lockedDown(p, k, cfg.locked)) { carriedExits++; return; }
      const q = Math.min(P.sh, capShares(P, k, p.C[k]));
      if (q > 0) sell(P, q, p.C[k], g, k, 'exit');
      if (P.sh > 0) carriedExits++; else close(P, g);
    }
  };
  // shares allowed in the closing-price session on bar k (2% of the day's traded value)
  const closeCap = (st, k) => { if (unl) return Infinity; const v = st.p.C[k] * st.bars[k].volume; return v > 0 ? (CLOSE_SHARE * v) / st.p.C[k] : 0; };
  // buy into stock s at raw price px on bar k with up to `money` EGP (the reserve was already released); P0 = position to top up
  const buyAt = (s, E, k, px, money, P0 = null, maxSh = Infinity) => {
    const st = W.stocks[s], p = st.p, t = E.t, unit = px * (1 + slipOf(st)) * (1 + commSide);
    const sh = unl ? 1 : Math.min(Math.floor(money / unit), Math.floor(maxSh));
    if (sh <= 0) { if (!P0 && !E.noMiss) miss.cash++; return 0; }
    const buy = sh * unit; if (!unl) cash -= buy;
    if (P0) { P0.e0 = (P0.e0 * P0.sh0 + px * sh) / (P0.sh0 + sh); P0.sh += sh; P0.sh0 += sh; P0.buy += buy; P0.cost += buy; close2.topups++; return buy; }
    const tick = st.mintick ?? 0.01, buf = (x) => x + Math.max(tick, 0.001 * x), ef = t.ef, a = t.a;
    pos.set(s, { s, st, t, entryK: k, evalFrom: t.i + 1, ef, a, e0: px, stop: ef - 3 * a, actLvl: ef + 3 * a, actHit: buf(ef + 3 * a), cap: t.i + 120, sh, sh0: sh, buy, cost: buy,
      proceeds: 0, rv: 0, held: 1, mul: 1, exact: unl, armed: false, armK: -1, exiting: false, tgtCarry: 0, soldVal: 0, reason: null, jumped: false, partial: E.partial,
      jset: new Set(st.jumps || []), lastC: p.C[k], lastK: k, closeEntry: k === t.i });
    return buy;
  };
  const target = (P, px, g, k) => {
    const tranche = unl ? P.sh0 / 3 : Math.min(P.sh, Math.max(1, Math.round(P.sh0 / 3)));
    const q = Math.min(tranche, capShares(P, k, px));
    P.armed = true; P.armK = k;
    if (q >= tranche - 1e-12) sell(P, tranche, px, g, k, 'tgt');
    else { if (q > 0) sell(P, q, px, g, k, 'part'); P.tgtCarry = tranche - q; carriedExits++; }
  };
  for (let g = g0; g <= gEnd; g++) {
    while (unsettled.length && unsettled[0].g <= g) { const u = unsettled.shift(); cash += u.amt; unsettledAmt -= u.amt; }
    // 1. opens: re-base across jumps, carried / next-open sells
    for (const P of pos.values()) {
      const k = W.bar[P.s][g]; if (k < 0) continue;
      const p = P.st.p; P.soldVal = 0;
      if (k > P.entryK && P.jset.has(P.st.bars[k].date)) {
        const f = p.C[k - 1] / p.O[k];
        if (f > 0 && Number.isFinite(f)) { P.sh *= f; P.sh0 *= f; P.tgtCarry *= f; P.stop /= f; P.actLvl /= f; P.actHit /= f; P.mul *= f; P.jumped = true; jumpHeld++; }
      }
      if (!(P.exiting || P.tgtCarry > 0) || lockedDown(p, k, cfg.locked)) continue;
      if (P.exiting) { const q = Math.min(P.sh, capShares(P, k, p.O[k])); if (q > 0) sell(P, q, p.O[k], g, k, 'exit'); if (P.sh === 0) { close(P, g); continue; } carriedExits++; }
      else { const q = Math.min(P.tgtCarry, capShares(P, k, p.O[k])); if (q > 0) { sell(P, q, p.O[k], g, k, 'part'); P.tgtCarry -= q; if (P.tgtCarry < 1e-9) P.tgtCarry = 0; } }
    }
    // 2. entry orders at the open (a Mode CLOSE top-up adds to the position filled at the signal close)
    for (const [s, E] of [...pend]) {
      const k = W.bar[s][g]; if (k < 0) continue;
      const st = W.stocks[s], p = st.p, t = E.t, P0 = pos.get(s);
      const release = () => { pend.delete(s); if (!unl) { cash += E.budget; reserved -= E.budget; } };
      if (E.topup && (!P0 || P0.exiting || P0.armed)) { release(); continue; }
      if (k > t.closeIdx) { release(); if (!E.topup) miss.locked++; continue; }
      if (lockedUp(p, k, cfg.locked)) { carriedEntries++; continue; }
      release();
      buyAt(s, E, k, p.O[k], E.budget, P0);
    }
    // 3. intraday target (live) and close triggers
    for (const P of [...pos.values()]) {
      const k = W.bar[P.s][g]; if (k < 0) continue;
      const p = P.st.p; P.lastC = p.C[k];
      if (P.exiting || k < P.evalFrom) continue;
      if (cfg.timing && !P.armed && !lockedDown(p, k, cfg.locked) && (p.H[k] >= P.actHit || p.O[k] >= P.actLvl)) { target(P, p.O[k] >= P.actLvl ? p.O[k] : P.actLvl, g, k); if (P.sh === 0) { P.reason = 'Target'; close(P, g); continue; } }
      const C = p.C[k], s20 = P.st.d.st.sma20[k];
      if (!P.armed) {
        if (C <= P.stop) trigger(P, 'Stop', g, k);
        else if (!cfg.timing && p.H[k] >= P.actHit) { target(P, P.actLvl, g, k); if (P.sh === 0) { P.reason = 'Target'; close(P, g); } else if (k >= P.cap) trigger(P, 'Target, then Time', g, k); }
        else if (k >= P.cap) trigger(P, 'Time', g, k);
      } else if (P.armK === k) {
        if (cfg.timing && C <= P.stop) trigger(P, 'Target, then Stop', g, k);
        else if (k >= P.cap) trigger(P, 'Target, then Time', g, k);
      } else if (C <= P.stop) trigger(P, 'Target, then Stop', g, k);
      else if (k > P.t.i + 3 && s20) trigger(P, 'Target, then Trail', g, k);
      else if (k >= P.cap) trigger(P, 'Target, then Time', g, k);
    }
    // 4. equity at the close
    let mtm = 0, npos = 0; for (const P of pos.values()) { mtm += P.sh * P.lastC; if (P.sh > 0) npos++; }
    if (cfg.tax && lastDayOfYear(g)) { if (realisedY > 0) { const tx = TAX * realisedY; cash -= tx; taxPaid += tx; } realisedY = 0; }
    else if (lastDayOfYear(g)) realisedY = 0;
    const equity = cash + reserved + unsettledAmt + mtm;
    if (cash < minCash) minCash = cash;
    eq.push(equity); peakPos = Math.max(peakPos, npos); eq.npos ||= []; eq.npos.push(npos);
    // 5. signals at the close -> orders for the next bar's open
    const day = W.sig[model].get(g);
    if (day && g < gEnd) {
      const order = [...day].sort((x, y) => x.s - y.s);
      for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
      for (const { s, t } of order) {
        if (t.pnl === null && !cfg.openEnd) continue;
        signals++;
        if (!t.liquid) { miss.universe++; continue; }
        if (!cfg.jumps && t.jump) { miss.jump++; continue; }
        if (pos.has(s) || pend.has(s)) { miss.held++; continue; }
        if (unl) { pend.set(s, { t, budget: 0, partial: false }); continue; }
        let used = 0; for (const E of pend.values()) if (!E.topup) used++; for (const P of pos.values()) if (!(cfg.slotOnExit && P.exiting)) used++;
        if (used >= maxPos) { miss.slot++; continue; }
        const slice = equity / maxPos, adv = cfg.liq ? ADV_SHARE * t.adv : Infinity, budget = Math.min(slice, cash, adv);
        if (budget < MIN_ORDER) { if (adv < MIN_ORDER) miss.liquidity++; else miss.cash++; continue; }
        const part = budget < slice ? (adv <= cash ? 'liq' : 'cash') : null; if (part) partial[part]++;
        if (cfg.mode === 'CLOSE') {
          // closing-price session at the signal close; locked day / 2% cap remainder -> next open (a top-up of the position)
          const k = t.i, p = W.stocks[s].p;
          close2.entries++;
          if (lockedAny(p, k, cfg.locked)) close2.lockedEntry++;
          else {
            const cap = closeCap(W.stocks[s], k), unit = p.C[k] * (1 + slipOf(W.stocks[s])) * (1 + commSide);
            if (cap < Math.floor(budget / unit)) close2.cutEntry++;
            const spent = buyAt(s, { t, partial: part, noMiss: true }, k, p.C[k], budget, null, cap);
            if (spent > 0) { const rest = budget - spent; if (rest >= unit * 1) { cash -= rest; reserved += rest; pend.set(s, { t, budget: rest, partial: part, topup: true }); } continue; }
          }
        }
        cash -= budget; reserved += budget; pend.set(s, { t, budget, partial: part });
      }
    }
  }
  const openAtEnd = [];
  for (const P of pos.values()) openAtEnd.push({ sym: P.st.sym, sig: P.st.bars[P.t.i].date, entry: P.st.bars[P.entryK].date, value: P.sh * P.lastC + P.proceeds, buy: P.buy });
  const dates = cal.slice(g0, gEnd + 1);
  return { model, cfg, seed, from, capital, dates, eq: Float64Array.from(eq), npos: Int16Array.from(eq.npos || []), trades, openAtEnd, signals, miss, partial, carriedEntries, carriedExits, jumpHeld, maxPos: peakPos, minCash, taxPaid, close2, pendingAtEnd: pend.size };
}

// ---- metrics -------------------------------------------------------------------------------------------------------------------------
const median = (a) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const sum = (a) => a.reduce((x, y) => x + y, 0);
export const pct = (a, q) => { const s = [...a].filter(Number.isFinite).sort((x, y) => x - y); return s.length ? quantile(s, q) : NaN; };
const days = (a, b) => (Date.parse(b) - Date.parse(a)) / 86400000;
export function curveStats(dates, eq, capital) {
  const n = eq.length, end = eq[n - 1], yrs = days(dates[0], dates[n - 1]) / 365.25;
  let peak = capital, peakD = dates[0], dd = 0, ddPeak = null, ddTrough = null, uw = 0, uwFrom = null, uwTo = null, curFrom = null;
  for (let i = 0; i < n; i++) {
    if (eq[i] >= peak) { if (curFrom !== null) { const d = days(curFrom, dates[i]); if (d > uw) { uw = d; uwFrom = curFrom; uwTo = dates[i]; } curFrom = null; } peak = eq[i]; peakD = dates[i]; continue; }
    if (curFrom === null) curFrom = peakD;
    const x = eq[i] / peak - 1; if (x < dd) { dd = x; ddPeak = peakD; ddTrough = dates[i]; }
  }
  if (curFrom !== null) { const d = days(curFrom, dates[n - 1]); if (d > uw) { uw = d; uwFrom = curFrom; uwTo = null; } }
  // month / year returns from period-end equity (base = capital)
  const per = (len) => { const out = []; let base = capital; for (let i = 0; i < n; i++) if (i === n - 1 || dates[i + 1].slice(0, len) !== dates[i].slice(0, len)) { out.push([dates[i].slice(0, len), 100 * (eq[i] / base - 1)]); base = eq[i]; } return out; };
  const months = per(7), years = per(4);
  return { end, cagr: 100 * ((end / capital) ** (1 / yrs) - 1), dd: 100 * dd, ddPeak, ddTrough, uwDays: uw, uwFrom, uwTo,
    worstMonth: Math.min(...months.map((x) => x[1])), worstMonthAt: months.reduce((a, x) => (x[1] < a[1] ? x : a), ['', Infinity])[0],
    worstYear: Math.min(...years.map((x) => x[1])), worstYearAt: years.reduce((a, x) => (x[1] < a[1] ? x : a), ['', Infinity])[0], years: Object.fromEntries(years) };
}
export function tradeStats(trades) {
  const n = trades.length, W = trades.filter((t) => t.pnl > 0), L = trades.filter((t) => t.pnl <= 0);
  const wP = W.map((t) => t.pnl), lP = L.map((t) => t.pnl), aW = wP.length ? sum(wP) / wP.length : 0, aL = lP.length ? sum(lP) / lP.length : 0;
  const win = sum(W.map((t) => t.egp)), loss = sum(L.map((t) => t.egp)), byEntry = [...trades].sort((a, b) => (a.entry < b.entry ? -1 : a.entry > b.entry ? 1 : 0));
  let run = 0, stk = 0; for (const t of byEntry) { if (t.pnl <= 0) { run++; stk = Math.max(stk, run); } else run = 0; }
  const k = Math.ceil(0.05 * W.length), top = new Set([...W].sort((a, b) => b.egp - a.egp).slice(0, k));
  return { n, w: W.length, l: L.length, wr: n ? 100 * W.length / n : 0, mW: median(wP), mL: median(lP), payoff: aL ? aW / -aL : 0, aW, aL, s02: n ? 100 * W.filter((t) => t.pnl <= 2).length / n : 0,
    mWE: median(W.map((t) => t.egp)), mLE: median(L.map((t) => t.egp)), aLE: L.length ? loss / L.length : 0, lossPT: n ? loss / n : 0, win, loss, net: win + loss,
    top5: sum(trades.filter((t) => !top.has(t)).map((t) => t.egp)), pf: loss ? win / -loss : 0, stk, avgR: n ? sum(trades.map((t) => t.R)) / n : 0,
    netPT: n ? sum(trades.map((t) => t.pnl)) / n : 0, netResPT: n ? sum(trades.map((t) => t.pnlRes)) / n : 0 };
}
export function runStats(res) {
  const c = curveStats(res.dates, res.eq, res.capital), t = tradeStats(res.trades), nd = res.npos.length;
  let inv = 0, ps = 0; for (let i = 0; i < nd; i++) { if (res.npos[i] > 0) inv++; ps += res.npos[i]; }
  return { ...c, ...t, invested: 100 * inv / nd, avgPos: ps / nd, maxPos: res.maxPos, taken: res.trades.length + res.openAtEnd.length, openEnd: res.openAtEnd.length, signals: res.signals,
    miss: res.miss, partialLiq: res.partial.liq, partialCash: res.partial.cash, carriedEntries: res.carriedEntries, carriedExits: res.carriedExits, jumpHeld: res.jumpHeld, taxPaid: res.taxPaid,
    jumpTrades: res.trades.filter((x) => x.jump).length, close2: res.close2, minCash: res.minCash };
}
// EGX30 buy-and-hold over the account's dates (index close, no costs, no dividends: the price index)
export function buyHold(ixBars, dates, capital = START_CAP) {
  const c = new Map(ixBars.map((b) => [b.date, b.close])); let last = NaN; const eq = [];
  let base = NaN; for (const d of dates) { if (c.has(d)) last = c.get(d); if (!Number.isFinite(base) && Number.isFinite(last)) base = last; eq.push(Number.isFinite(base) ? capital * last / base : capital); }
  return curveStats(dates, Float64Array.from(eq), capital);
}

// ---- U5-early cut (r19 recipe, closes before EARLY_CUT_TO) ---------------------------------------------------------------------------
export function fitCmfCut(stocks, before) {
  const v = [];
  for (const st of stocks) {
    const sig = sigOf(st), cmf = baseState(st).cmf;
    for (let i = 260; i < st.p.C.length - 2; i++) {
      if (!sig[i]) continue;
      const row = simAt(st, i);
      if (!row || row.open < WF_FROM || row.open > REC_TO || !(row.close < before) || !Number.isFinite(cmf[i])) continue;
      v.push(cmf[i]);
    }
  }
  v.sort((a, b) => a - b);
  return { cut: quantile(v, 0.8), n: v.length };
}

// ---- loading ----------------------------------------------------------------------------------------------------------------------------
export function load20(args) {
  const L = load19(args), u = new Set(L.U.symbols);
  for (const st of L.stocks) { st.jumps = (u.has(st.sym) ? L.X.jumps : L.XE.jumps)[st.sym] || []; if (!st.p.O) throw new Error('prep without O ' + st.sym); }
  const r19 = fitCmfCut(L.stocks, R19_CUT_TO);
  if (r19.cut !== L.cmfCut) throw new Error(`r19 CMF cut not reproduced: ${r19.cut} vs ${L.cmfCut}`);
  const early = fitCmfCut(L.stocks, EARLY_CUT_TO);
  L.cuts = { r19: r19.cut, r19n: r19.n, early: early.cut, earlyN: early.n };
  L.sigs = {}; L.trades = {};
  for (const m of MODELS) {
    L.sigs[m] = L.stocks.map((st) => (m === 'U5-early' ? variantSig(st, 'U5', early.cut) : variantSig(st, m, L.cmfCut)));
    L.trades[m] = L.stocks.map((st, k) => indicatorTrades(st, L.sigs[m][k]));
  }
  L.W = buildWorld(L.stocks, L.trades);
  return L;
}

// ---- formatting ---------------------------------------------------------------------------------------------------------------------------
const fi = (x) => (Number.isFinite(x) ? Math.round(x).toLocaleString('en-US') : '—');
const sg = (x, d = 0) => (!Number.isFinite(x) ? '—' : (x >= 0 ? '+' : '−') + (d ? Math.abs(x).toFixed(d) : fi(Math.abs(x))));
const pc = (x, d = 1) => (Number.isFinite(x) ? x.toFixed(d) + '%' : '—');
const keyT = (r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(9)}`;

// ---- steps --------------------------------------------------------------------------------------------------------------------------------
function stepParity(L, o) {
  o('## Parity: every live mechanic off, unlimited slots and cash (OFF) vs the r19 research rows (runSig, st.valid), all years', '',
    `- CMF cut: r19 recipe reproduces ${L.cuts.r19} (= published ${L.cmfCut}) on ${fi(L.cuts.r19n)} ONE signal bars closed before ${R19_CUT_TO}; U5-early cut ${L.cuts.early.toFixed(6)} on ${fi(L.cuts.earlyN)} closed before ${EARLY_CUT_TO}.`, '',
    '| Model | r19 research rows | Indicator-trade rows (closed, liquid, no jump) | Account trades (OFF) | Differ vs research | Indicator trades open at the end | r19 phase-b.json record n | This record n (2008+) |', '|---|---|---|---|---|---|---|---|');
  const pj = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../../docs/backtests/r19/phase-b/phase-b.json'), 'utf8'));
  const out = {};
  for (const m of MODELS) {
    const res = runSig(L.stocks, L.sigs[m]), ind = L.stocks.flatMap((st, k) => researchRows(st, L.trades[m][k]));
    const acc = simAccount(L.W, m, OFF, { from: '1900-01-01' }).trades.map((t) => ({ sym: t.sym, open: t.sig, close: t.exit, pnl: t.pnlRes }));
    const A = new Set(res.map(keyT)), dI = ind.filter((r) => !A.has(keyT(r))).length + res.length - ind.filter((r) => A.has(keyT(r))).length;
    const B = new Set(acc.map(keyT)), dA = res.filter((r) => !B.has(keyT(r))).length + acc.filter((r) => !A.has(keyT(r))).length;
    const openEnd = L.trades[m].reduce((s, a) => s + a.filter((t) => t.pnl === null).length, 0), rec = res.filter((r) => r.open >= WF_FROM && r.open <= REC_TO).length;
    const pub = m === 'U5-early' ? null : pj.whole?.[m]?.n ?? null;
    o(`| ${m} | ${fi(res.length)} | ${fi(ind.length)} (${dI} differ) | ${fi(acc.length)} | **${dA}** | ${openEnd} | ${pub === null ? '— (new in r20)' : fi(pub)} | ${fi(rec)} |`);
    out[m] = { research: res.length, ind: ind.length, dI, acc: acc.length, dA, openEnd, pub, rec };
    if (dI || dA || (pub !== null && pub !== rec)) throw new Error('parity failed for ' + m + ' ' + JSON.stringify(out[m]));
  }
  o('');
  return { cuts: L.cuts, models: out };
}
function stepRun(L, o, args) {
  const seeds = +(args.seeds || SEEDS), sens = args.quick ? SENS.slice(0, 1) : SENS, J = { cuts: L.cuts, seeds, modes: MODES, runs: [], bh: {}, research: {}, filter: {} };
  const t0 = Date.now();
  for (const P of PERIODS) {
    const W = L.W, g0 = W.cal.findIndex((d) => d >= P.from), dates = W.cal.slice(g0);
    J.bh[P.id] = buyHold(L.U.indexBars.EGX30, dates);
    for (const m of MODELS) {
      const rr = L.stocks.flatMap((st, k) => researchRows(st, L.trades[m][k])).filter((r) => r.open >= P.from), m1 = tradeStatsPct(rr);
      J.research[`${m}|${P.id}`] = m1;
      const oneSet = new Set(), mSet = new Set();
      L.stocks.forEach((st, k) => { for (const t of L.trades.ONE[k]) if (t.open >= P.from) oneSet.add(`${k}|${t.i}`); for (const t of L.trades[m][k]) if (t.open >= P.from) mSet.add(`${k}|${t.i}`); });
      J.filter[`${m}|${P.id}`] = { oneSignals: oneSet.size, notInModel: [...oneSet].filter((x) => !mSet.has(x)).length, modelSignals: mSet.size, notInOne: [...mSet].filter((x) => !oneSet.has(x)).length };
      for (const mode of MODES) for (const [cid, cfg] of sens) {
        for (let s = 1; s <= seeds; s++) {
          const res = simAccount(W, m, { ...cfg, mode }, { seed: s, from: P.from }), st = runStats(res);
          J.runs.push({ period: P.id, model: m, mode, cfg: cid, seed: s, st, trades: cid === 'LIVE' && s === 1 ? res.trades.map((t) => [t.sym, t.sig, t.entry, t.exit, +t.pnl.toFixed(4), +t.egp.toFixed(0), t.reason]) : undefined });
        }
        o(`- ${P.id} ${m} ${mode} ${cid}: ${seeds} orders done (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
      }
    }
  }
  return J;
}
// research-row stats (summed % lens) for the gap table
function tradeStatsPct(rows) { const n = rows.length; return { n, netPT: n ? sum(rows.map((r) => r.pnl)) / n : 0, wr: n ? 100 * rows.filter((r) => r.pnl > 0).length / n : 0 }; }

// ---- report ----------------------------------------------------------------------------------------------------------------------------
const agg = (runs, f) => { const v = runs.map(f); return { med: median(v.filter(Number.isFinite)), p10: pct(v, 0.1), p90: pct(v, 0.9) }; };
const markOf = (v, b, dir) => { if (!dir || !Number.isFinite(v) || !Number.isFinite(b)) return ''; const x = +v.toFixed(6), y = +b.toFixed(6); return x === y ? '' : (dir > 0 ? x > y : x < y) ? ' 🟢' : ' 🔴'; };
// [header, fn(st), fmt, dir]
const TA_ = [['Trades', (s) => s.n, fi, 0], ['Wins', (s) => s.w, fi, 0], ['Losses', (s) => s.l, fi, 0], ['WR', (s) => s.wr, (x) => pc(x, 1), 1], ['Med win', (s) => s.mW, (x) => sg(x, 2) + '%', 1],
  ['Med loss', (s) => s.mL, (x) => sg(x, 2) + '%', 1], ['Payoff', (s) => s.payoff, (x) => x.toFixed(2), 1], ['Avg win', (s) => s.aW, (x) => sg(x, 2) + '%', 1], ['Avg loss', (s) => s.aL, (x) => sg(x, 2) + '%', 1],
  ['0–2% wins', (s) => s.s02, (x) => pc(x, 1), -1]];
const TB_ = [['Total win', (s) => s.win, (x) => sg(x), 1], ['Total loss', (s) => s.loss, (x) => sg(x), 1], ['Net', (s) => s.net, (x) => sg(x), 1], ['Net w/o top 5%', (s) => s.top5, (x) => sg(x), 1],
  ['PF', (s) => s.pf, (x) => x.toFixed(2), 1], ['Avg R', (s) => s.avgR, (x) => sg(x, 2), 1], ['Streak', (s) => s.stk, (x) => x.toFixed(1), -1], ['CAGR', (s) => s.cagr, (x) => pc(x, 2), 1], ['Max DD', (s) => s.dd, (x) => pc(x, 1), 1]];
const TC_ = [['End equity', (s) => s.end, fi, 1], ['Under water (days)', (s) => s.uwDays, fi, -1], ['Worst month', (s) => s.worstMonth, (x) => pc(x, 1), 1], ['Worst year', (s) => s.worstYear, (x) => pc(x, 1), 1],
  ['Days invested', (s) => s.invested, (x) => pc(x, 1), 1], ['Avg positions', (s) => s.avgPos, (x) => x.toFixed(2), 0], ['Med win EGP', (s) => s.mWE, fi, 1], ['Med loss EGP', (s) => s.mLE, fi, 1],
  ['Avg loser EGP', (s) => s.aLE, fi, 1], ['Loss/trade EGP', (s) => s.lossPT, fi, 1]];
const TD_ = [['Signals', (s) => s.signals, fi, 0], ['Taken', (s) => s.taken, fi, 0], ['No slot', (s) => s.miss.slot, fi, 0], ['No cash', (s) => s.miss.cash, fi, 0], ['Liquidity', (s) => s.miss.liquidity, fi, 0],
  ['Locked', (s) => s.miss.locked, fi, 0], ['Held', (s) => s.miss.held, fi, 0], ['Illiquid extra', (s) => s.miss.universe, fi, 0], ['Partial (liq)', (s) => s.partialLiq, fi, 0], ['Partial (cash)', (s) => s.partialCash, fi, 0],
  ['Open at end', (s) => s.openEnd, fi, 0]];
function table(o, rows, cols, { marks = true, crown = null } = {}) {
  o(`| Model | ${cols.map((c) => c[0]).join(' | ')} |`, '|' + '---|'.repeat(cols.length + 1));
  const base = rows[0][1];
  for (const [k, [lab, val]] of rows.entries()) {
    const cells = cols.map(([, , fmt, dir], j) => { const v = val[j]; if (v === null || v === undefined) return '—'; const s = fmt(v); return k === 0 ? `**${s}**` : marks ? s + markOf(v, base[j], dir) : s; });
    o(`| ${k === 0 ? `**${lab}**` : lab}${crown === lab ? ' 👑' : ''} | ${cells.join(' | ')} |`);
  }
  o('');
}
export function report(J, o) {
  const LAB = { ONE: 'ONE', 'X-IDX': 'X-IDX', U5: 'U5', 'U5-early': 'U5-E' };
  const runsOf = (P, m, c = 'LIVE', mode = 'OPEN') => J.runs.filter((r) => r.period === P && r.model === m && r.cfg === c && (r.mode ?? 'OPEN') === mode).map((r) => r.st);
  const MM = MODES.flatMap((mode) => MODELS.map((m) => ({ m, mode, lab: LAB[m] + (mode === 'CLOSE' ? '·C' : '') })));
  o('Legend: ONE = today\'s One Position model (bold baseline, Mode OPEN); X-IDX = ONE skipping signals while the index trend is Down; U5 = index not Down AND CMF(20) > 0.199 (cut fitted on 2008–2019: in-sample); U5-E = U5 with the cut refitted on 2008–2015 only (' + J.cuts.early.toFixed(3) + '); a "·C" suffix = Mode CLOSE (entries and close-triggered exits filled at that day\'s close in the closing-price session, capped at 2% of the day\'s traded value, the rest at the next open); no suffix = Mode OPEN (every order at the next open, primary); B&H = EGX30 price index bought on the first day. Every cell is the **median of ' + J.seeds + ' random priority orders**; 🟢/🔴 vs ONE (script-generated); 👑 = best CAGR whose max DD is no deeper than ONE\'s. Per-trade % = proceeds ÷ buy cost − 1 after slippage and costs; money columns in EGP.', '',
    '**Caveat (Mode CLOSE):** the EGX closing-price session rules (hours, which stocks qualify, whether every broker offers it, when it started) were not verified. Mode CLOSE assumes it was available for every stock over the whole period, so its early years are optimistic. Confirm with the broker.', '');
  for (const P of PERIODS) {
    const ms = MM.map((x) => [x.lab, runsOf(P.id, x.m, 'LIVE', x.mode)]), bh = J.bh[P.id];
    const medRow = (cols, runs) => cols.map(([, f]) => (runs ? agg(runs, f).med : null));
    const one = agg(runsOf(P.id, 'ONE'), (s) => s.dd).med;
    const best = ms.filter(([, r]) => agg(r, (s) => s.dd).med >= one).reduce((a, [l, r]) => { const c = agg(r, (s) => s.cagr).med; return !a || c > a[1] ? [l, c] : a; }, null);
    o(`## ${P.id} account (1,000,000 EGP from ${P.from}; LIVE = every mechanic on)`, '');
    { const all = J.runs.filter((r) => r.period === P.id), info = SENS[SENS.length - 1][0], mp = Math.max(...all.filter((r) => r.cfg !== info).map((r) => r.st.maxPos)), mpI = Math.max(...all.filter((r) => r.cfg === info).map((r) => r.st.maxPos));
      const mc = Math.min(...all.map((r) => r.st.minCash ?? NaN)), mcNoTax = Math.min(...all.filter((r) => r.cfg !== SENS[7][0]).map((r) => r.st.minCash ?? NaN));
      o(`Ledger checks over all ${all.length} accounts of this period (every model, mode, config, order): most positions held at any close ${mp} (information row "${info}": ${mpI}); lowest free settled cash at a close ${fi(mc)} EGP, ${fi(mcNoTax)} EGP without the tax row (the tax is taken from cash at the year's last close even when the account is fully invested, a small overdraft until the next sale).`, ''); }
    o('### (a) Trades and win size (closed account trades)', ''); table(o, ms.map(([l, r]) => [l, medRow(TA_, r)]), TA_);
    o('### (b) Money (EGP), streak, account curve', '');
    const bhRow = TB_.map(([h]) => (h === 'CAGR' ? bh.cagr : h === 'Max DD' ? bh.dd : null));
    table(o, [...ms.map(([l, r]) => [l, medRow(TB_, r)]), ['B&H', bhRow]], TB_, { crown: best?.[0] });
    o('### (c) Account curve and money per trade', '');
    const bhC = TC_.map(([h]) => (h === 'End equity' ? bh.end : h === 'Under water (days)' ? bh.uwDays : h === 'Worst month' ? bh.worstMonth : h === 'Worst year' ? bh.worstYear : h === 'Days invested' ? 100 : h === 'Avg positions' ? null : null));
    table(o, [...ms.map(([l, r]) => [l, medRow(TC_, r)]), ['B&H', bhC]], TC_);
    o('### (d) Signals and why they were missed (counts per account; "Held" = the account still held the stock, e.g. an exit carried)', ''); table(o, ms.map(([l, r]) => [l, medRow(TD_, r)]), TD_, { marks: false });
    o('### 10–90% range over the priority orders', '', '| Model | CAGR p10 | CAGR p90 | Max DD p10 | Max DD p90 | End equity p10 | End equity p90 | WR p10 | WR p90 | Streak p10 | Streak p90 |', '|---|---|---|---|---|---|---|---|---|---|---|');
    for (const [l, r] of ms) { const c = agg(r, (s) => s.cagr), d = agg(r, (s) => s.dd), e = agg(r, (s) => s.end), w = agg(r, (s) => s.wr), k = agg(r, (s) => s.stk); o(`| ${l} | ${pc(c.p10, 2)} | ${pc(c.p90, 2)} | ${pc(d.p10, 1)} | ${pc(d.p90, 1)} | ${fi(e.p10)} | ${fi(e.p90)} | ${pc(w.p10, 1)} | ${pc(w.p90, 1)} | ${k.p10.toFixed(1)} | ${k.p90.toFixed(1)} |`); }
    o('');
    o('### Drawdown and under-water dates (seed 1, the first priority order)', '', '| Model | Max DD | Peak | Trough | Longest under water (days) | From | Recovered | Worst month | Worst year |', '|---|---|---|---|---|---|---|---|---|');
    for (const x of MM) { const s = J.runs.find((r) => r.period === P.id && r.model === x.m && (r.mode ?? 'OPEN') === x.mode && r.cfg === 'LIVE' && r.seed === 1).st; o(`| ${x.lab} | ${pc(s.dd, 1)} | ${s.ddPeak} | ${s.ddTrough} | ${fi(s.uwDays)} | ${s.uwFrom} | ${s.uwTo ?? 'not by the end'} | ${pc(s.worstMonth, 1)} (${s.worstMonthAt}) | ${pc(s.worstYear, 1)} (${s.worstYearAt}) |`); }
    o(`| B&H | ${pc(bh.dd, 1)} | ${bh.ddPeak} | ${bh.ddTrough} | ${fi(bh.uwDays)} | ${bh.uwFrom} | ${bh.uwTo ?? 'not by the end'} | ${pc(bh.worstMonth, 1)} (${bh.worstMonthAt}) | ${pc(bh.worstYear, 1)} (${bh.worstYearAt}) |`, '');
    const yrs = Object.keys(bh.years);
    o('### Yearly returns (median of the priority orders; first year from ' + P.from + ')', '', `| Year | ${MM.map((x) => x.lab).join(' | ')} | B&H |`, '|' + '---|'.repeat(MM.length + 2));
    for (const Y of yrs) o(`| ${Y} | ${MM.map((x) => pc(agg(runsOf(P.id, x.m, 'LIVE', x.mode), (s) => s.years[Y]).med, 1)).join(' | ')} | ${pc(bh.years[Y], 1)} |`);
    o('');
    o('### Cost of waiting a night: Mode OPEN minus Mode CLOSE (medians; negative = OPEN worse)', '', '| Model | CAGR OPEN | CAGR CLOSE | CAGR diff | Max DD diff | WR diff | Net/trade % diff | Loss/trade EGP diff | End equity diff EGP |', '|---|---|---|---|---|---|---|---|---|');
    for (const m of MODELS) {
      const a = runsOf(P.id, m, 'LIVE', 'OPEN'), b = runsOf(P.id, m, 'LIVE', 'CLOSE'), d = (f) => agg(a, f).med - agg(b, f).med;
      o(`| ${LAB[m]} | ${pc(agg(a, (s) => s.cagr).med, 2)} | ${pc(agg(b, (s) => s.cagr).med, 2)} | ${sg(d((s) => s.cagr), 2)} pts | ${sg(d((s) => s.dd), 1)} pts | ${sg(d((s) => s.wr), 1)} pts | ${sg(d((s) => s.netPT), 2)} pts | ${sg(d((s) => s.lossPT))} | ${sg(d((s) => s.end))} |`);
    }
    o('', '### Mode CLOSE: how often the closing session fill was limited (median per account)', '', '| Model | Close entries tried | Cut by the 2% cap | Locked signal day | Top-ups at next open | Close exits tried | Exits cut by the 2% cap | Exits on a locked day |', '|---|---|---|---|---|---|---|---|');
    for (const m of MODELS) { const r = runsOf(P.id, m, 'LIVE', 'CLOSE'), c = (k) => fi(agg(r, (s) => s.close2[k]).med); o(`| ${LAB[m]}·C | ${c('entries')} | ${c('cutEntry')} | ${c('lockedEntry')} | ${c('topups')} | ${c('exits')} | ${c('cutExit')} | ${c('lockedExit')} |`); }
    o('');
    o('### Research vs live (net per trade, %)', '', 'Research = the model\'s research rows (every closed, liquid, no-jump indicator trade with signal in the period; next-open entry, exits at the trigger close). "Research formula on live fills" re-prices each account trade with the research pnl formula on its own raw fills, so the gap splits into the cost model (integer shares, 0.15% per side vs 0.30% round trip: live − research formula) and everything else (which trades the account could take + next-open / carried execution: research formula − research).', '', '| Model | Research trades | Research net/t | Research WR | Live trades (closed) | Live net/t | Research formula on live fills | Gap: live − research | Cost-model part | Trade-set + execution part |', '|---|---|---|---|---|---|---|---|---|---|');
    for (const x of MM) {
      const R = J.research[`${x.m}|${P.id}`], r = runsOf(P.id, x.m, 'LIVE', x.mode), ln = agg(r, (s) => s.netPT).med, lr = agg(r, (s) => s.netResPT).med;
      o(`| ${x.lab} | ${fi(R.n)} | ${sg(R.netPT, 2)} | ${pc(R.wr, 1)} | ${fi(agg(r, (s) => s.n).med)} | ${sg(ln, 2)} | ${sg(lr, 2)} | ${sg(ln - R.netPT, 2)} | ${sg(ln - lr, 2)} | ${sg(lr - R.netPT, 2)} |`);
    }
    o('', 'Filter counts (indicator signals in the period, before the account): ' + MODELS.filter((m) => m !== 'ONE').map((m) => { const f = J.filter[`${m}|${P.id}`]; return `${LAB[m]} ${fi(f.modelSignals)} signals; ${fi(f.notInModel)} of ONE's ${fi(f.oneSignals)} not in it (index / CMF filter, incl. timing shifts); ${fi(f.notInOne)} of its own not in ONE's`; }).join('; ') + '.', '');
    o('### Sensitivity: each mechanic toggled one at a time (median of the priority orders)', '');
    for (const [h, f, fmt] of [['CAGR', (s) => s.cagr, (x) => pc(x, 2)], ['Max DD', (s) => s.dd, (x) => pc(x, 1)], ['End equity', (s) => s.end, fi], ['WR', (s) => s.wr, (x) => pc(x, 1)], ['Taken', (s) => s.taken, fi]]) {
      o(`#### ${h}`, '', `| Config | ${MM.map((x) => x.lab).join(' | ')} |`, '|' + '---|'.repeat(MM.length + 1));
      for (const [cid] of SENS) { const v = MM.map((x) => { const r = runsOf(P.id, x.m, cid, x.mode); return r.length ? fmt(agg(r, f).med) : '—'; }); o(`| ${cid === 'LIVE' ? '**LIVE**' : cid} | ${v.join(' | ')} |`); }
      o('');
    }
    o('Mechanic 6 (capacity / priority order) is the 10–90% range above; it is not toggled. In Mode CLOSE, "1 off" means research order (stop checked before the target) with exits at the trigger close under the 10% day-value cap, as Mode OPEN 1-off; entries still fill in the closing session. The 2% session cap stays on when mechanic 4 is off (it defines the session). Restructurings held (mechanic 7 on): ' + MM.map((x) => `${x.lab} ${agg(runsOf(P.id, x.m, 'LIVE', x.mode), (s) => s.jumpTrades).med}`).join(', ') + ' account trades re-based across a jump (median). Tax paid (8 on, median EGP): ' + MM.map((x) => `${x.lab} ${fi(agg(runsOf(P.id, x.m, SENS[7][0], x.mode), (s) => s.taxPaid).med)}`).join(', ') + '.', '');
  }
}

// Synthetic random-walk sanity (skill checklist, once per new simulator): every stock's bars shuffled (r9 shuffleBars; EGX100 seeds
// 9500 + k, extras 9700 + k, as rounds 18-19); index and market series stay real. ONE's signals on the shuffled bars vs a random-entry
// control (per stock the same number of signal bars as ONE's signal array, placed at random among the bars that pass signalAt's guards;
// control seed c: rng(20000 + 1000c + stock index)), both through the same LIVE account (Mode OPEN and CLOSE). A real-data edge that
// survives here would point to a fill or look-ahead bug in the account layer.
function stepSynthetic(L, o, args) {
  const shuf = (S, s0) => ({ ...S, bars: Object.fromEntries(S.symbols.map((s, k) => [s, shuffleBars(S.bars[s], s0 + k)])) });
  const SU = shuf(L.U, 9500), SE = shuf(L.E, 9700), XU = ctx6(SU, L.Mk), XE = ctx6(SE, L.Mk), stocks = [];
  for (const [S, X, liq] of [[SU, XU, false], [SE, XE, true]]) for (const s of S.symbols)
    stocks.push({ sym: s, p: X.prep[s], ict: X.ict[s], d: X.D[s], tr: X.T[s], bars: S.bars[s], mintick: S.meta[s]?.mintick ?? 0.01, liq, jumps: X.jumps[s] || [] });
  const nCtl = +(args.ctl || 10), trades = { ONE: stocks.map((st) => indicatorTrades(st, sigOf(st))) };
  for (let c = 1; c <= nCtl; c++) trades['CTL' + c] = stocks.map((st, k) => {
    const sig = sigOf(st), p = st.p, n = sig.length, r = rng(20000 + 1000 * c + k), a = new Array(n).fill(null), elig = [];
    for (let i = 260; i < n - 2; i++) if (p.atr[i] / p.C[i] >= 0.005 && p.vol20[i - 1] > 0 && p.O[i + 1] > 0) elig.push(i);
    let cnt = sig.filter(Boolean).length;
    while (cnt-- > 0 && elig.length) { const q = Math.floor(r() * elig.length); a[elig[q]] = 'BO'; elig.splice(q, 1); }
    return indicatorTrades(st, a);
  });
  const W = buildWorld(stocks, trades), J = {};
  o('## Synthetic random-walk sanity (shuffled stock bars; index real; information)', '', `ONE on shuffled bars vs ${nCtl} random-entry controls (same signal count per stock), LIVE account, 2 priority orders per control and 20 for ONE. Research rows = every closed, liquid indicator trade (summed-% lens).`, '',
    '| Period | Mode | Book | Accounts | CAGR median | CAGR p10 | CAGR p90 | Max DD median | WR median | Net/trade % median | Research rows | Research WR | Research net/t |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const P of PERIODS) for (const mode of MODES) {
    const one = Array.from({ length: SEEDS }, (_, s) => runStats(simAccount(W, 'ONE', { mode }, { seed: s + 1, from: P.from })));
    const ctl = []; for (let c = 1; c <= nCtl; c++) for (let s = 1; s <= 2; s++) ctl.push(runStats(simAccount(W, 'CTL' + c, { mode }, { seed: s, from: P.from })));
    const rr = (id) => tradeStatsPct(stocks.flatMap((st, k) => researchRows(st, trades[id][k])).filter((r) => r.open >= P.from));
    const r1 = rr('ONE'), rc = Array.from({ length: nCtl }, (_, c) => rr('CTL' + (c + 1)));
    const row = (lab, a, R) => { const c = agg(a, (s) => s.cagr); o(`| ${P.id} | ${mode} | ${lab} | ${a.length} | ${pc(c.med, 2)} | ${pc(c.p10, 2)} | ${pc(c.p90, 2)} | ${pc(agg(a, (s) => s.dd).med, 1)} | ${pc(agg(a, (s) => s.wr).med, 1)} | ${sg(agg(a, (s) => s.netPT).med, 2)} | ${fi(R.n)} | ${pc(R.wr, 1)} | ${sg(R.netPT, 2)} |`); };
    row('ONE (shuffled)', one, r1);
    row('Random entries (shuffled)', ctl, { n: median(rc.map((x) => x.n)), wr: median(rc.map((x) => x.wr)), netPT: median(rc.map((x) => x.netPT)) });
    J[`${P.id}|${mode}`] = { one: agg(one, (s) => s.cagr), ctl: agg(ctl, (s) => s.cagr), oneWR: agg(one, (s) => s.wr).med, ctlWR: agg(ctl, (s) => s.wr).med, r1, rc };
  }
  o('', 'Rule (information): ONE\'s shuffled-bar CAGR should sit inside the random-entry control\'s 10–90% range; an edge on noise means a bug.', '');
  return J;
}
function main() {
  const args = parseArgs(), t0 = Date.now(), Lo = [], o = (...s) => Lo.push(...(s.length ? s : ['']));
  let J;
  if (args.report) { J = JSON.parse(fs.readFileSync(args.report, 'utf8')); if (args.head) o(fs.readFileSync(args.head, 'utf8').replace(/\s+$/, ''), ''); report(J, o); }
  else {
    const L = load20(args), step = args.step || 'parity';
    o(`<!-- r20-live-account.mjs --step ${step} --cut ${L.cut} | ${L.U.symbols.length} EGX100 + ${L.E.symbols.length} OPEN extra stocks | calendar ${L.W.cal[0]} .. ${L.W.cal[L.W.cal.length - 1]} -->`, '');
    J = step === 'parity' ? stepParity(L, o) : step === 'run' ? stepRun(L, o, args) : step === 'synthetic' ? stepSynthetic(L, o, args) : (() => { throw new Error('unknown --step'); })();
    if (step === 'run') { report(J, o); }
  }
  o(`<!-- run time ${((Date.now() - t0) / 1000).toFixed(0)} s -->`);
  const text = Lo.join('\n');
  if (args.out) fs.writeFileSync(args.out, text + '\n');
  if (args.json && J) fs.writeFileSync(args.json, JSON.stringify(J));
  process.stdout.write(text.length > 30000 ? text.slice(0, 30000) + '\n…(truncated)\n' : text + '\n');
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) main();
