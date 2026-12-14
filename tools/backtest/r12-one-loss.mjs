// Round 12 "make ONE lose less" (protocol docs/backtests/2026-12-13-r12-one-loss-protocol.md, commit fde3f1b). Research only: Pine,
// ThndrX and the shipped model are not touched. EXAM stocks are never loaded by the researcher.
//
//   node tools/backtest/r12-one-loss.mjs --data <egx-div> --extra <egx-div-extra> --step parity    [--out f.md] [--json f.json]
//   node tools/backtest/r12-one-loss.mjs --data <egx-div> --extra <egx-div-extra> --step phase-a   [--out f.md] [--json f.json]
//   node tools/backtest/r12-one-loss.mjs --data <egx-div> --extra <egx-div-extra> --step log       [--out f.md] [--json f.json]
//   node tools/backtest/r12-one-loss.mjs --data <egx-div> --extra <egx-div-extra> --step wf        [--out f.md] [--json f.json]
//   node tools/backtest/r12-one-loss.mjs --data <egx-div> --extra <egx-div-extra> --step synthetic [--out f.md] [--json f.json]
//   node tools/backtest/r12-one-loss.mjs ... --exam --confirm-exam --model <id>   # coordinator only; never run by the researcher
//
// ---- Operational definitions, written and committed before any round-12 variant was run -----------------------------------------
// Universe, record, fills: rounds 6-11 unchanged (r6-f04.mjs / r9-stocks.mjs / r11-sc-exit.mjs headers). EGX100 (not liquidity-
//   filtered) + the 96 OPEN extras (point-in-time liquid entries, liquidAt); EGX30 / breadth (share of EGX100 above SMA50) from EGX100 /
//   _EGX30.csv. Signal = ONE's (BO > PB > TR, r9 signalAt, ATR/close >= 0.5%, volume). Slippage 0.1% EGX30 / 0.2% others per side,
//   commission 0.30% per round trip. A trade spanning an unadjusted restructuring, or still open at the data end, is dropped.
//   Record = trades with signal date 2008-01-01 .. 2026-12-31. a = ATR14 (the repo ATR: 14-bar SMA of true range) at the signal bar i0.
// ONE's levels. e1 = O[i0+1] (ONE's entry). Stop line = e1 - 3a (close-based, fills at the close). Target = e1 + 3a, touched when the
//   high clears it by max(tick, 0.1%); the touch sells ONE THIRD OF WHATEVER IS HELD at e1 + 3a ("as ONE"). After the target: the rest
//   exits at the close when close <= stop line, or (from bar i0+4) on ONE's SMA20 close exit; cap = close of bar i0+120. These levels
//   and bar counts never change in any variant (the stop is not moved; no signal is filtered away).
// Accounting (protocol "Accounting for partial positions"). A trade is a set of entry legs l, each with weight w_l (fraction of the
//   full intended position = the size ONE would buy) and fill price P_l. Every sale applies the same fraction to every leg held at that
//   moment. V_l = the leg's per-unit exit value (sum over its sales of fraction x price). pnl % (on the full intended position) =
//   sum_l w_l x (100 x (V_l (1 - slip) / (P_l (1 + slip)) - 1) - 0.30); i.e. each leg pays slippage on every fill and its own
//   (proportional) commission. With one leg of weight 1 this is ONE's formula exactly. WR = share of trades with pnl > 0.
//   stopPct = 100 x 3a / e1 (ONE's) for every variant, R = pnl / stopPct. Sized sim (eqSim12 = rd-audit eqSim + leg weights): 1% risk
//   on the full position's 3-ATR stop (notional = 1% x equity / stopPct), P&L = notional x pnl / 100 (so a 1/2 starter that is stopped
//   risks 0.5%); 10 slots; 1x gross: the cash a trade reserves = notional x dep, dep = the largest total leg weight the trade ever
//   holds (a scale-in reserves the add's cash from the start; conservative). dep = 1 reproduces eqSim exactly.
// Same-bar order (bar i, from the entry bar kb): (0) heat exit pending from a market decision -> exit at O[i]; (1) before the target:
//   close <= stop line -> exit; target touch -> sell 1/3 (and the cap if i = i0+120); else cap; after the target: stop line, SMA20
//   (i > i0+3), cap; (2) position still open after the close: B's scale-out, then A's add.
// Families (protocol "Families"; slots and sweep neighbours fixed here):
//   A scale-in. Starter f at e1; the rest (1 - f) is added at the CLOSE of the first bar i in i0+1 .. i0+20 that closes >= e_f + m x a
//     (e_f = the starter's fill price) while the trade is open (before or after the target; an add after the target joins the runner
//     in full); no add after bar i0+20. A05: add at the close of the first bar i >= i0+3 ("after bar 2") in the same window whose close
//     > the signal bar's high.
//     A01 f 1/2 m 1; A02 f 1/2 m 1.5; A03 f 2/3 m 1; A04 f 2/3 m 1.5; A05 f 1/2 signal-high add.
//     Neighbours: A01 [A02, A03]; A02 [A01, A04]; A03 [A04, A01]; A04 [A03, A02]; A05 [A01].
//   B downside scale-out. Sell q of the held position at the close of the first bar (from the entry bar on, any time while open) that
//     closes <= e_f - m x a; never bought back; the rest keeps ONE's exits. B01 q 1/3 m 1.5; B02 1/3 m 2; B03 1/2 m 1.5; B04 1/2 m 2.
//     Neighbours: B01 [B02, B03]; B02 [B01, B04]; B03 [B04, B01]; B04 [B03, B02].
//   C limit pullback entry. Limit = C[i0] - x a, valid bars i0+1 .. i0+N; filled on the first bar k whose low <= limit at
//     min(O[k], limit) (protocol skeptic list). On the fill bar the stop is checked at the close; the target counts on the fill bar only
//     if the fill was at the open (the high may precede an intraday fill). Stop / target / SMA / cap = ONE's levels and bar counts
//     (anchored to the signal bar and e1). M: not filled -> no trade (the stock is busy through i0+N; signals in the window are ignored).
//     F: not filled -> buy at O[i0+N+1] (busy until then); if that open is already above the target, the target touch on that bar banks
//     1/3 at e1 + 3a as ONE's own convention (pessimistic). The protocol allows <= 8 of the 12 combinations; declared here:
//     C01 x 0.25 N 5 M; C02 0.5/5/M; C03 1/5/M; C04 0.25/5/F; C05 0.5/5/F; C06 1/5/F; C07 0.5/3/M; C08 0.5/3/F.
//     C03 is dropped if Phase A shows < 30% of the record's signals reach C[i0] - 1 ATR within 5 bars (protocol).
//     Neighbours: C01 [C02]; C02 [C01, C03, C07]; C03 [C02]; C04 [C05]; C05 [C04, C06, C08]; C06 [C05]; C07 [C02]; C08 [C05].
//     (If C03 is dropped it is removed from every neighbour list.)
//   D book heat exit. Decision at the close of market date d (an EGX30 index date): count the positions of the book (every valid
//     simulated trade of the same model, all stocks, from 2001) that are open after d's close (entered, not exited at or before d's
//     close), unarmed (target not yet touched) and whose stock has a bar dated d closing <= e_f - 1.5a. Fire if count >= k AND EGX30's
//     close on d <= (1 - drop/100) x its close 5 index bars earlier. On a fire every unarmed open position exits at its stock's first
//     open after d (reason 'Heat'). Exits change later entries (a stock is free after its exit), so the book is solved by fixed-point
//     iteration over the fire dates (fires(rows) -> rows) until the fire set repeats (a fire at d depends only on bars <= d, so this
//     converges); the iteration count is reported. D01 k 3 drop 3; D02 4/3; D03 5/3; D04 3/5; D05 4/5; D06 5/5.
//     Neighbours: D01 [D02, D04]; D02 [D01, D03, D05]; D03 [D02, D06]; D04 [D05, D01]; D05 [D04, D06, D02]; D06 [D05, D03].
//   E breadth rollover sizing. At the signal bar's date (as-of), breadth b and its max over the last 20 breadth dates (inclusive):
//     if max - b >= drop and b > 0 (and, for the "60" variants, max >= 60) every leg of the trade is half size (pnl halves; sized risk
//     0.5%). E01 drop 15; E02 25; E03 15 & max >= 60; E04 25 & max >= 60. Neighbours: E01 [E02, E03]; E02 [E01, E04]; E03 [E04, E01];
//     E04 [E03, E02].
//   C2 combinations (per training window). The qualifying family bests (A..E) ranked by window score (ties: family order A..E); top4
//     = the first four. Slots C2-1..C2-6 = the pairs of top4 (1&2, 1&3, 1&4, 2&3, 2&4, 3&4); C2-7 = top 3; C2-8 = every qualifying
//     family best. A slot exists only if all its components exist. Merge = each component's own knobs (families touch disjoint knobs).
//     Combos have no neighbours (each component passed its own in that window). Concrete id = components joined by '&' (order A..E).
//   Slots: A 5 + B 4 + C 8 + D 6 + E 4 + C2 8 = 35 <= the cap of 40. Every concrete model run is logged.
// Selection (per test year Y; training rows = trades CLOSED before Y-01-01, from 2001, combined universe; sized = eqSim12 1% risk /
//   10 slots / 1x from 2001-01-01, mean of 20 tie orders (r9 seeds 9001..9020)). qualifies(v) vs ONE on the same window: WR >= ONE's;
//   median win >= ONE's - 0.5 pt; entry-order streak <= ONE's; total loss smaller than ONE's (strictly) AND loss per trade not worse;
//   sized DD not deeper; net >= ONE's; v's sized CAGR > ONE's AND every sweep neighbour's sized CAGR > ONE's (robustness inside the
//   window). Score = sized CAGR. Pick = highest-scoring qualifying slot (ties: earlier slot). None -> ONE. 2008 IS FORCED TO ONE (the
//   protocol; scores are still computed and logged).
// Record: r6 chain() (year Y takes pick(Y)'s trades opened in Y; a stock still busy with the previous record trade is skipped).
// Gate (record vs ONE's record, 2008-2026; sized = shuffle mean of 20 tie orders for both):
//   1 net AND net w/o the top 5% of winners higher;  2 total loss, loss per trade and average loser smaller (strictly);
//   3 sized DD shallower by more than the +-3 pt tie-order noise (v.dd > ONE.dd + 3; within 3 = 'tie', not a pass) AND per-year sized
//     DD (trades opened that year, start 1.0) >= ONE's - 2 in >= 15 of 19 years; summed-% DD reported;
//   4 WR >= ONE's; entry-order and exit-order streak <= ONE's; median win >= ONE's - 0.5 pt;  5 sized CAGR >= ONE's;
//   6 controls: (a) the record's mechanisms on random entries (same stock-years, 20 seeds 12001..12020) vs ONE's exits on the same
//     random bars: reported (information); (b) equal-count removal (k = ceil(5% x the larger count) best trades from each) keeps 1-2;
//     (c) double costs (0.60% commission, 2x slippage, same picks): items 1-5 reported, 'cost-fragile' if one fails only there;
//     (d) opened < 2020 and opened >= 2020 each keep item 2 and lose at most 1 pt WR;  6 = (b) AND (d).
//   7 robustness: every pick passed its neighbours in its own window.
//   PASS = 1-7. PROMISING = 2 and 4 hold and every missed item among 1, 3, 5, 6, 7 is missed by a small margin: 1 net and w/o top 5%
//   >= ONE's - 3% of |ONE's|; 3 DD > ONE's + 2 and >= 13 years; 5 CAGR >= ONE's - 1; 6 (d) holds and (b)'s failed lines are within 3% of
//   ONE's; 7 at most 2 picked years without passing neighbours. Else FAIL.
// Phase A (information; ONE's record): see stepPhaseA. It may only DROP a family (stated reason), never add or re-tune one.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from './egx100-common.mjs';
import { spansJump } from './standard-report.mjs';
import { slipFor, rng } from './one-validate.mjs';
import { liquidAt } from './loss-before-target.mjs';
import { splitExtra, CUT } from './research-split.mjs';
import { loadList } from './rd-breakout.mjs';
import { asOf, streakAt } from './r5-hybrid.mjs';
import { ctx6, run6, ONE_M, chain, trainRows, parity, YEARS, WF_FROM, TRAIN_FROM } from './r6-f04.mjs';
import { barOk } from './r7-f04.mjs';
import { streakExit } from './r8-f04.mjs';
import { load, metrics, tables, slim, basic, rec08, signalAt, shuffleBars, quantile } from './r9-stocks.mjs';
import { randomCand11 } from './r11-sc-exit.mjs';

export const CAP = 40;
export const COMM = 0.30;
export const ONE_K = Object.freeze({ start: 1, add: null, sell: null, limit: null, heat: null, size: null });
const K = (x) => Object.freeze({ ...ONE_K, ...x });
export const FIXED = {
  A01: K({ start: 1 / 2, add: { m: 1 } }), A02: K({ start: 1 / 2, add: { m: 1.5 } }), A03: K({ start: 2 / 3, add: { m: 1 } }), A04: K({ start: 2 / 3, add: { m: 1.5 } }),
  A05: K({ start: 1 / 2, add: { hi: true } }),
  B01: K({ sell: { q: 1 / 3, m: 1.5 } }), B02: K({ sell: { q: 1 / 3, m: 2 } }), B03: K({ sell: { q: 1 / 2, m: 1.5 } }), B04: K({ sell: { q: 1 / 2, m: 2 } }),
  C01: K({ limit: { x: 0.25, n: 5, mode: 'M' } }), C02: K({ limit: { x: 0.5, n: 5, mode: 'M' } }), C03: K({ limit: { x: 1, n: 5, mode: 'M' } }),
  C04: K({ limit: { x: 0.25, n: 5, mode: 'F' } }), C05: K({ limit: { x: 0.5, n: 5, mode: 'F' } }), C06: K({ limit: { x: 1, n: 5, mode: 'F' } }),
  C07: K({ limit: { x: 0.5, n: 3, mode: 'M' } }), C08: K({ limit: { x: 0.5, n: 3, mode: 'F' } }),
  D01: K({ heat: { k: 3, drop: 3 } }), D02: K({ heat: { k: 4, drop: 3 } }), D03: K({ heat: { k: 5, drop: 3 } }),
  D04: K({ heat: { k: 3, drop: 5 } }), D05: K({ heat: { k: 4, drop: 5 } }), D06: K({ heat: { k: 5, drop: 5 } }),
  E01: K({ size: { drop: 15, max60: false } }), E02: K({ size: { drop: 25, max60: false } }), E03: K({ size: { drop: 15, max60: true } }), E04: K({ size: { drop: 25, max60: true } }),
};
export const FAMS = ['A', 'B', 'C', 'D', 'E'];
const NEIGH0 = {
  A01: ['A02', 'A03'], A02: ['A01', 'A04'], A03: ['A04', 'A01'], A04: ['A03', 'A02'], A05: ['A01'],
  B01: ['B02', 'B03'], B02: ['B01', 'B04'], B03: ['B04', 'B01'], B04: ['B03', 'B02'],
  C01: ['C02'], C02: ['C01', 'C03', 'C07'], C03: ['C02'], C04: ['C05'], C05: ['C04', 'C06', 'C08'], C06: ['C05'], C07: ['C02'], C08: ['C05'],
  D01: ['D02', 'D04'], D02: ['D01', 'D03', 'D05'], D03: ['D02', 'D06'], D04: ['D05', 'D01'], D05: ['D04', 'D06', 'D02'], D06: ['D05', 'D03'],
  E01: ['E02', 'E03'], E02: ['E01', 'E04'], E03: ['E04', 'E01'], E04: ['E03', 'E02'],
};
// Phase-A drops (set by the protocol's own rule after Phase A; see docs/backtests/2026-12-13-r12-phase-a.md). Empty until then.
export const DROPPED = new Set([]);
export const activeIds = () => Object.keys(FIXED).filter((id) => !DROPPED.has(id));
export const famIds = (f) => activeIds().filter((k) => k[0] === f);
export const neighbours = (id) => (id === 'ONE' || id.includes('&') ? [] : (NEIGH0[id] || []).filter((x) => !DROPPED.has(x)));
export const C2N = 8;
export const SLOTS = () => [...activeIds(), ...Array.from({ length: C2N }, (_, k) => `C2-${k + 1}`)];
if (Object.keys(FIXED).length + C2N > CAP) throw new Error('variant cap exceeded');
export const famOfComp = (c) => c[0];
export function knobsOf(id) {
  if (id === 'ONE') return ONE_K;
  const comps = id.split('&');
  if (comps.length === 1) { const k = FIXED[id]; if (!k) throw new Error('unknown variant ' + id); return k; }
  const k = { ...ONE_K }, seen = new Set();
  for (const c of comps) {
    const f = famOfComp(c); if (seen.has(f)) throw new Error('two components of one family ' + id); seen.add(f);
    const kc = knobsOf(c);
    for (const key of Object.keys(ONE_K)) if (JSON.stringify(kc[key]) !== JSON.stringify(ONE_K[key])) k[key] = kc[key];
  }
  return Object.freeze(k);
}
export const comboId = (comps) => [...comps].sort((a, b) => FAMS.indexOf(a[0]) - FAMS.indexOf(b[0])).join('&');
const frac = (x) => (Math.abs(x - 1 / 3) < 1e-9 ? '1/3' : Math.abs(x - 1 / 2) < 1e-9 ? '1/2' : Math.abs(x - 2 / 3) < 1e-9 ? '2/3' : String(x));
export function describe(id) {
  if (id === 'ONE') return 'ONE (next-open entry, 1/3 at +3 ATR, SMA20 runner, 3-ATR stop, cap 120)';
  const k = knobsOf(id), s = [];
  if (k.add) s.push(`starter ${frac(k.start)}, add the rest ${k.add.hi ? 'on the first close above the signal-bar high after bar 2' : `on the first close ≥ entry + ${k.add.m} ATR`} (≤ 20 bars)`);
  if (k.sell) s.push(`sell ${frac(k.sell.q)} at the first close ≤ entry − ${k.sell.m} ATR`);
  if (k.limit) s.push(`limit at signal close − ${k.limit.x} ATR for ${k.limit.n} bars, ${k.limit.mode === 'M' ? 'else miss' : 'else buy at the next open'}`);
  if (k.heat) s.push(`heat exit: ≥ ${k.heat.k} unarmed below entry − 1.5 ATR and EGX30 ≤ −${k.heat.drop}% over 5 bars`);
  if (k.size) s.push(`½ size when breadth fell ≥ ${k.size.drop} pts from its 20-bar max${k.size.max60 ? ' (max ≥ 60%)' : ''}`);
  return s.join('; ');
}
export const keyOfKnobs = (k) => JSON.stringify(k);

// ---- simulator ---------------------------------------------------------------------------------------------------------------------
// breadth rollover at bar i of a stock (E)
export function rollover(BR, date, sz) {
  const kb = asOf(BR.dates, date); if (kb < 0) return false;
  const b = BR.b50[kb]; if (!Number.isFinite(b) || !(b > 0)) return false;
  let mx = -Infinity; for (let q = Math.max(0, kb - 19); q <= kb; q++) if (Number.isFinite(BR.b50[q]) && BR.b50[q] > mx) mx = BR.b50[q];
  return mx - b >= sz.drop && (!sz.max60 || mx >= 60);
}
// one trade: signal bar i0, entry bar kb (first bar whose close the position sees), starter fill ef, fillOpen = filled at the open of kb
// (target counts on kb), e1 = ONE's entry (levels), a = signal-bar ATR, sc = size scale (E). heatAt(i) -> a market heat fire lies in
// [date(i-1), date(i)). Returns { j, legs, reason, act, addBar, sellBar } or null (still open at the data end).
export function exit12(p, d, i0, kb, ef, fillOpen, e1, a, kn, sc, buf, heatAt = null) {
  const C = p.C, H = p.H, O = p.O, n = C.length, sma = d.st.sma20, N = 120;
  const stop = e1 - 3 * a, actLvl = e1 + 3 * a, actHit = buf(actLvl);
  const legs = [{ w: kn.start * sc, P: ef, val: 0, held: 1 }];
  let act = -1, added = !kn.add, sold = !kn.sell, addBar = -1, sellBar = -1;
  const sell = (phi, X) => { for (const l of legs) { l.val += l.held * phi * X; l.held = l.held * (1 - phi); } };
  const out = (j, X, reason) => { for (const l of legs) { l.val += l.held * X; l.held = 0; } return { j, legs, reason, act, addBar, sellBar }; };
  for (let i = kb; i < n; i++) {
    if (heatAt && i > kb && act < 0 && heatAt(i)) return out(i, O[i], 'Heat');
    if (act < 0) {
      if (C[i] <= stop) return out(i, C[i], 'Stop');
      if ((fillOpen || i > kb) && H[i] >= actHit) { act = i; sell(1 / 3, actLvl); if (i === i0 + N) return out(i, C[i], 'Target, then Time'); }
      else if (i === i0 + N) return out(i, C[i], 'Time');
    } else {
      if (C[i] <= stop) return out(i, C[i], 'Target, then Stop');
      if (i > i0 + 3 && sma[i]) return out(i, C[i], 'Target, then Trail');
      if (i === i0 + N) return out(i, C[i], 'Target, then Time');
    }
    if (!sold && C[i] <= ef - kn.sell.m * a) { sold = true; sellBar = i; sell(kn.sell.q, C[i]); }
    if (!added && i <= i0 + 20 && (kn.add.hi ? i >= i0 + 3 && C[i] > H[i0] : C[i] >= ef + kn.add.m * a)) {
      added = true; addBar = i; legs.push({ w: (1 - kn.start) * sc, P: C[i], val: 0, held: 1 });
    }
  }
  return null;
}
// one stock, sequential (busy until the exit fill bar). opt.cand: Map(i -> src) (random control); opt.cost { comm, slipMul };
// opt.heatFlags: Uint8Array (bar i flagged = a heat fire in [date(i-1), date(i))); opt.stats accumulates limit fills / misses.
export function simStock12(st, kn, opt = {}) {
  const p = st.p, C = p.C, O = p.O, Lo = p.L, n = C.length, rows = [], tick = st.mintick ?? 0.01, buf = (x) => x + Math.max(tick, 0.001 * x);
  const comm = opt.cost?.comm ?? COMM, slip = (slipFor(st.sym) / 100) * (opt.cost?.slipMul ?? 1), hf = opt.heatFlags, heatAt = hf ? (i) => hf[i] === 1 : null, S = opt.stats;
  let busy = -1;
  for (let i = 260; i < n - 2; i++) {
    if (i <= busy) continue;
    const src = opt.cand ? (opt.cand.has(i) && barOk(p, i) ? opt.cand.get(i) : null) : signalAt(p, st.ict, i);
    if (!src) continue;
    const a = p.atr[i], e1 = O[i + 1];
    let kb = i + 1, ef = e1, fillOpen = true, fill = 'open';
    if (kn.limit) {
      const lim = C[i] - kn.limit.x * a; kb = -1;
      for (let k = i + 1; k <= i + kn.limit.n && k < n; k++) if (Lo[k] <= lim) { kb = k; fillOpen = O[k] <= lim; ef = Math.min(O[k], lim); fill = 'limit'; break; }
      if (kb < 0) {
        if (kn.limit.mode === 'M') { busy = i + kn.limit.n; if (S) S.miss = (S.miss || 0) + 1; continue; }
        kb = i + kn.limit.n + 1; if (kb >= n) { busy = n; continue; }
        ef = O[kb]; fillOpen = true; fill = 'late';
      }
    }
    const sc = kn.size && rollover(st.BR, p.bars[i].date, kn.size) ? 0.5 : 1;
    const x = exit12(p, st.d, i, kb, ef, fillOpen, e1, a, kn, sc, buf, heatAt);
    if (!x) continue;
    busy = x.j;
    let pnl = 0, dep = 0;
    for (const l of x.legs) { pnl += l.w * (100 * ((l.val * (1 - slip)) / (l.P * (1 + slip)) - 1) - comm); dep += l.w; }
    const stopPct = 100 * 3 * a / e1;
    if (S) S[fill] = (S[fill] || 0) + 1;
    rows.push({ sym: st.sym, open: p.bars[i].date, close: p.bars[x.j].date, t: p.bars[i].time, pnl, R: pnl / stopPct, stopPct, bars: x.j - i, src,
      reason: x.reason, targetHit: x.act >= 0, openIdx: i, closeIdx: x.j, entryIdx: kb, e: ef, e1, a, act: x.act, dep, sc, fill, addBar: x.addBar, sellBar: x.sellBar });
  }
  return rows;
}
// heat fires of a book (rows = every valid trade of one model): sorted market dates
export function fires(rows, heat, bySym, IX) {
  const cnt = new Map();
  for (const r of rows) {
    const p = bySym.get(r.sym).p, C = p.C, lvl = r.e - 1.5 * r.a, end = r.act >= 0 ? Math.min(r.act, r.closeIdx) : r.closeIdx;
    for (let b = r.entryIdx; b < end; b++) if (C[b] <= lvl) { const dd = p.bars[b].date; cnt.set(dd, (cnt.get(dd) || 0) + 1); }
  }
  const out = [];
  for (let k = 5; k < IX.dates.length; k++) { const dd = IX.dates[k]; if ((cnt.get(dd) || 0) >= heat.k && IX.c[k] <= (1 - heat.drop / 100) * IX.c[k - 5]) out.push(dd); }
  return out;
}
export function heatFlags(st, fireDates) {
  const p = st.p, n = p.C.length, f = new Uint8Array(n); let i = 1;
  for (const dd of fireDates) { while (i < n && p.bars[i].date <= dd) i++; if (i < n && p.bars[i - 1].date <= dd) f[i] = 1; }
  return f;
}
const runPass = (stocks, kn, opt, fl) => {
  const out = [];
  for (const st of stocks) {
    const c = opt.candOf ? opt.candOf(st) : undefined; if (opt.candOf && !c) continue;
    for (const r of simStock12(st, kn, { cand: c, cost: opt.cost, heatFlags: fl ? fl.get(st) : null, stats: opt.stats })) if (st.valid(r)) out.push(r);
  }
  return out;
};
// all stocks; a heat model is solved by fixed-point iteration over its fire dates
export function runAll12(stocks, kn, opt = {}) {
  if (!kn.heat) return runPass(stocks, kn, opt, null);
  const bySym = new Map(stocks.map((s) => [s.sym, s])), IX = stocks[0].IX;
  let F = [], rows = null, it = 0, last = {};
  for (;;) {
    const fl = new Map(stocks.map((s) => [s, heatFlags(s, F)]));
    last = {}; const o2 = { ...opt, stats: last };
    rows = runPass(stocks, kn, o2, fl);
    const F2 = fires(rows, kn.heat, bySym, IX); it++;
    if (F2.length === F.length && F2.every((x, k) => x === F[k])) break;
    if (it > 200) throw new Error('heat iteration did not converge');
    F = F2;
  }
  if (opt.stats) { Object.assign(opt.stats, last); opt.stats.iter = it; opt.stats.fires = F.length; opt.stats.fireDates = F; }
  return rows;
}

// ---- sized sim (rd-audit eqSim + leg weights) and metrics -----------------------------------------------------------------------------
export function eqSim12(rows, { risk = 0.01, maxPos = 10, from = '2005-01-01', noLev = false, rand = null } = {}) {
  const tie = new Map(rows.map((r) => [r, rand ? rand() : 0]));
  const T = rows.filter((r) => r.open >= from).sort((a, b) => a.t - b.t || (rand ? tie.get(a) - tie.get(b) : a.sym < b.sym ? -1 : 1));
  let E = 1, peak = 1, dd = 0, taken = 0, skipped = 0;
  const open = [];
  const settle = (d) => {
    open.sort((a, b) => (a.close < b.close ? -1 : a.close > b.close ? 1 : 0));
    while (open.length && open[0].close <= d) { const x = open.shift(); E += x.notional * x.pnl / 100; if (E > peak) peak = E; dd = Math.min(dd, E / peak - 1); }
  };
  for (const r of T) {
    settle(r.open);
    if (open.length >= maxPos) { skipped++; continue; }
    const dep = r.dep ?? 1;
    let notional = risk * E / (r.stopPct / 100);
    if (noLev) { const used = open.reduce((s, x) => s + x.notional * (x.dep ?? 1), 0); notional = Math.min(notional, Math.max(0, E - used) / dep); if (notional * dep < 0.01 * E) { skipped++; continue; } }
    open.push({ ...r, notional }); taken++;
  }
  settle('9999');
  const last = T.reduce((m, r) => (r.close > m ? r.close : m), from), yrs = (Date.parse(last) - Date.parse(from)) / (365.25 * 864e5);
  return { taken, skipped, final: E, cagr: 100 * (Math.pow(Math.max(E, 1e-9), 1 / yrs) - 1), dd: 100 * dd, last };
}
export const simOf12 = (rows, from, rand = null) => (rows.length ? eqSim12(rows, { risk: 0.01, maxPos: 10, noLev: true, from, rand }) : { cagr: 0, dd: 0, final: 1 });
export function shuf12(rows, from, n = 20, seed0 = 9000) {
  const c = [], d = []; for (let s = 1; s <= n; s++) { const m = simOf12(rows, from, rng(seed0 + s)); c.push(m.cagr); d.push(m.dd); }
  const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  return { cagr: mean(c), dd: mean(d), cagrMin: Math.min(...c), cagrMax: Math.max(...c), ddMin: Math.min(...d), ddMax: Math.max(...d) };
}
export function metrics12(rows, from, { sh = true } = {}) {
  const m = metrics(rows, from, { sh: false }), f = from ?? rows.reduce((x, r) => (r.open < x ? r.open : x), '9999');
  m.sim = rows.length ? simOf12(rows, f) : { cagr: 0, dd: 0 };
  m.shf = sh && rows.length ? shuf12(rows, from ?? WF_FROM) : null;
  return m;
}
const median = (a) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export function wstats(rows, from) {
  const b = basic(rows), W = rows.filter((r) => r.pnl > 0).map((r) => r.pnl), Lq = rows.filter((r) => r.pnl <= 0).map((r) => r.pnl), sh = rows.length ? shuf12(rows, from) : { cagr: 0, dd: 0 };
  return { n: b.n, wr: b.wr, loss: b.loss, lossPT: b.lossPT, net: b.net, medWin: median(W), medLoss: median(Lq), streak: streakAt(rows).n, cagr: sh.cagr, dd: sh.dd };
}

// ---- selection -----------------------------------------------------------------------------------------------------------------------
export const WHY = ['WR', 'medWin', 'streak', 'loss', 'lossPT', 'DD', 'net', 'CAGR', 'nb'];
export function selectWin12(trainOf, from, { forceOne = false } = {}) {
  const cache = new Map();
  const sc = (id) => { if (!cache.has(id)) cache.set(id, { id, ...wstats(trainOf(id), from) }); return cache.get(id); };
  const one = sc('ONE');
  const tests = (s) => ({ WR: s.wr >= one.wr, medWin: s.medWin >= one.medWin - 0.5, streak: s.streak <= one.streak, loss: s.loss > one.loss, lossPT: s.lossPT >= one.lossPT,
    DD: s.dd >= one.dd, net: s.net >= one.net, CAGR: s.cagr > one.cagr });
  const judge = (slot, id) => {
    const s = sc(id), t = tests(s), nb = neighbours(id).map((x) => ({ id: x, ok: sc(x).n > 0 && sc(x).cagr > one.cagr }));
    const why = WHY.filter((w) => (w === 'nb' ? !nb.every((x) => x.ok) : !t[w]));
    return { slot, ...s, nb, qualifies: s.n > 0 && !why.length, why };
  };
  const scores = [];
  for (const id of activeIds()) scores.push(judge(id, id));
  const best = (arr) => arr.filter((s) => s.qualifies).reduce((x, s) => (!x || s.cagr > x.cagr ? s : x), null);
  const fb = {}; for (const f of FAMS) { const b = best(scores.filter((s) => s.slot[0] === f)); fb[f] = b ? b.id : null; }
  const ranked = FAMS.filter((f) => fb[f]).map((f) => scores.find((s) => s.id === fb[f])).sort((x, y) => y.cagr - x.cagr || FAMS.indexOf(x.id[0]) - FAMS.indexOf(y.id[0]));
  const top4 = ranked.slice(0, 4).map((s) => s.id);
  const pairs = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]];
  const c2 = [];
  pairs.forEach(([x, y], k) => { if (top4[x] && top4[y]) c2.push([`C2-${k + 1}`, comboId([top4[x], top4[y]])]); });
  if (top4.length >= 3) c2.push(['C2-7', comboId(top4.slice(0, 3))]);
  if (ranked.length >= 2) c2.push(['C2-8', comboId(ranked.map((s) => s.id))]);
  for (const [slot, id] of c2) scores.push(judge(slot, id));
  const top = best(scores);
  const pick = forceOne ? null : top;
  return { one, scores, famBest: fb, ranked: ranked.map((s) => s.id), pickSlot: pick ? pick.slot : 'ONE', pick: pick ? pick.id : 'ONE', fallback: !pick, forced: forceOne, wouldPick: top ? top.id : 'ONE' };
}
export const selectYear12 = (Y, rowsOf) => ({ Y, ...selectWin12((id) => trainRows(rowsOf(id), Y), TRAIN_FROM, { forceOne: Y === 2008 }) });

// ---- record, controls, gate -------------------------------------------------------------------------------------------------------------
export function yearly12(rows) {
  const o = {};
  for (const Y of YEARS) {
    const a = rows.filter((r) => +r.open.slice(0, 4) === Y), s = a.length ? shuf12(a, `${Y}-01-01`) : { cagr: 0, dd: 0 }, d = simOf12(a, `${Y}-01-01`);
    o[Y] = { n: a.length, dd: s.dd, ret: 100 * (d.final - 1), net: a.reduce((x, r) => x + r.pnl, 0), wr: a.length ? 100 * a.filter((r) => r.pnl > 0).length / a.length : 0 };
  }
  return o;
}
const g2of = (v, b) => v.loss > b.loss && v.lossPT > b.lossPT && v.avgLoss > b.avgLoss;
export function equalCount12(pick, one, from = WF_FROM) {
  const k = Math.ceil(0.05 * Math.max(pick.length, one.length));
  const drop = (rows) => { const cut = new Set([...rows].sort((a, b) => b.pnl - a.pnl).slice(0, k)); return rows.filter((r) => !cut.has(r)); };
  const v = metrics12(drop(pick), from, { sh: false }), b = metrics12(drop(one), from, { sh: false });
  const g1 = v.net > b.net && v.top5 > b.top5, g2 = g2of(v, b);
  const near = (x, y) => x >= y - 0.03 * Math.abs(y);
  const small = (g1 || (near(v.net, b.net) && near(v.top5, b.top5))) && (g2 || (near(v.loss, b.loss) && near(v.lossPT, b.lossPT) && near(v.avgLoss, b.avgLoss)));
  return { k, v: slim(v), b: slim(b), g1, g2, ok: g1 && g2, small };
}
export function randomControl12(stocks, rec, picks, seeds = 20) {
  const res = [];
  for (let s = 1; s <= seeds; s++) {
    const RC = randomCand11(stocks, rec, 12000 + s), cache = new Map();
    const rowsOf = (id) => { if (!cache.has(id)) cache.set(id, runAll12(stocks, knobsOf(id), { candOf: (st) => RC.get(st) })); return cache.get(id); };
    const rr = chain(picks.map((p) => ({ Y: p.Y, pick: p.pick })), rowsOf), r1 = chain(picks.map((p) => ({ Y: p.Y, pick: 'ONE' })), rowsOf);
    const a = basic(rr), b = basic(r1), sa = simOf12(rr, WF_FROM), sb = simOf12(r1, WF_FROM);
    res.push({ seed: 12000 + s, n: a.n, net: a.net, netPT: a.netPT, loss: a.loss, lossPT: a.lossPT, wr: a.wr, cagr: sa.cagr, dd: sa.dd,
      oneN: b.n, oneNet: b.net, oneNetPT: b.netPT, oneLoss: b.loss, oneLossPT: b.lossPT, oneWr: b.wr, oneCagr: sb.cagr, oneDd: sb.dd });
  }
  const mean = (k) => res.reduce((a, x) => a + x[k], 0) / res.length;
  const keys = Object.keys(res[0]).filter((k) => k !== 'seed');
  return { seeds: res, ...Object.fromEntries(keys.map((k) => [k, mean(k)])) };
}
export const RULES12 = { g1: '1 net, w/o top 5% ↑', g2: '2 loss, loss/t, avg loser ↓', g3: '3 sized DD > ONE+3, ≥15/19 yrs', g4: '4 WR, streaks, med win', g5: '5 sized CAGR ≥', g6: '6 controls (b)+(d)', g7: '7 robust' };
// b, v: metrics12 of ONE / PICK records (shf = shuffle means); yb, yv: yearly12; eq: equalCount12; sp: { pre: [b, v], post: [b, v] }
export function gate12(b, v, yb, yv, eq, sp, robustYearsBad) {
  const yearsOk = YEARS.filter((Y) => yv[Y].dd >= yb[Y].dd - 2).length;
  const dDiff = v.shf.dd - b.shf.dd;
  const spOk = (x) => g2of(x[1], x[0]) && x[1].wr >= x[0].wr - 1;
  const g = {
    g1: v.net > b.net && v.top5 > b.top5,
    g2: g2of(v, b),
    g3: dDiff > 3 && yearsOk >= 15,
    g4: v.wr >= b.wr && v.streakE <= b.streakE && v.streakX <= b.streakX && v.medWin >= b.medWin - 0.5,
    g5: v.shf.cagr >= b.shf.cagr,
    g6: eq && sp ? eq.ok && spOk(sp.pre) && spOk(sp.post) : null,
    g7: robustYearsBad === 0,
    yearsOk, ddLabel: dDiff > 3 ? 'shallower' : dDiff >= -3 ? 'tie (inside ±3 pt noise)' : 'deeper',
    sub: sp ? { pre: spOk(sp.pre), post: spOk(sp.post) } : null,
  };
  const near = (x, y) => x >= y - 0.03 * Math.abs(y);
  const s1 = g.g1 || (near(v.net, b.net) && near(v.top5, b.top5));
  const s3 = g.g3 || (dDiff > 2 && yearsOk >= 13);
  const s5 = g.g5 || v.shf.cagr >= b.shf.cagr - 1;
  const s6 = g.g6 === null || g.g6 || (spOk(sp.pre) && spOk(sp.post) && eq.small);
  const s7 = g.g7 || robustYearsBad <= 2;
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
const pct = (a, b) => (b ? 100 * a / b : NaN);

// ---- loading and steps ---------------------------------------------------------------------------------------------------------------
function load12(args) {
  const L = load(args);
  for (const st of L.stocks) { st.IX = L.Mk.IX; st.BR = L.Mk.BR; }
  L.bySym = new Map(L.stocks.map((s) => [s.sym, s]));
  return L;
}
function rowsFactory(L, cost = null) {
  const cache = new Map(), byKey = new Map(), stats = new Map();
  const rowsOf = (id) => {
    if (!cache.has(id)) {
      const kn = knobsOf(id), key = keyOfKnobs(kn);
      if (!byKey.has(key)) { const S = {}; byKey.set(key, runAll12(L.stocks, kn, { cost, stats: S })); stats.set(key, S); }
      cache.set(id, byKey.get(key));
    }
    return cache.get(id);
  };
  return { rowsOf, computed: () => byKey.size, statsOf: (id) => stats.get(keyOfKnobs(knobsOf(id))) };
}
function checkParity(L, rowsOf, o) {
  const one6 = [...run6(L.U, L.X, ONE_M, 'r6'), ...run6(L.E, L.XE, ONE_M, 'r6', true)], mine = rowsOf('ONE'), dif = parity(one6, mine);
  o(`- Parity: r12 engine at the base setting (ONE knobs) ${fi(mine.length)} trades vs round-6 run6(ONE_M, 'r6') ${fi(one6.length)} trades (EGX100 + 96 OPEN extras, all years): ${dif} differ: **${dif ? 'DIFFERENT' : 'identical'}**.`);
  if (dif) throw new Error('ONE parity failed');
  const one = metrics12(rec08(mine), WF_FROM);
  const sim0 = metrics(rec08(mine), WF_FROM, { sh: false }).sim;
  o('- Published (rounds 6–11, 2008–2026 record, real fills): ONE 4,263 trades, net +21,522%, total loss −22,814%, sized 14.7% / −31.1% (alphabetical ties); round-11 shuffle mean 13.38% / −36.71%, entry-order streak 16.',
    `- Here: ONE ${fi(one.n)} trades, WR ${one.wr.toFixed(1)}%, net ${sg(one.net)}%, total loss ${sg(one.loss)}%, entry-order streak ${one.streakE}, exit-order streak ${one.streakX}, sized (eqSim12) ${one.sim.cagr.toFixed(2)}% / ${one.sim.dd.toFixed(2)}% vs rd-audit eqSim ${sim0.cagr.toFixed(2)}% / ${sim0.dd.toFixed(2)}% (alphabetical ties; must be equal), shuffle mean ${one.shf.cagr.toFixed(2)}% / ${one.shf.dd.toFixed(2)}%.`, '');
  if (Math.abs(one.sim.cagr - sim0.cagr) > 1e-9 || Math.abs(one.sim.dd - sim0.dd) > 1e-9) throw new Error('eqSim12 parity failed');
  return { n6: one6.length, n: mine.length, dif, one: slim(one) };
}
function stepParity(L, o) { const { rowsOf } = rowsFactory(L); o('## Parity and baseline reproduction', ''); return checkParity(L, rowsOf, o); }

// ---- Phase A ---------------------------------------------------------------------------------------------------------------------------
function stepPhaseA(L, o) {
  const { rowsOf } = rowsFactory(L), J = {};
  o('## 1. Parity and baseline reproduction', ''); J.parity = checkParity(L, rowsOf, o);
  const all = rowsOf('ONE'), rec = rec08(all);
  const per = [['2008–2019', (r) => r.open < CUT], ['2020–2026', (r) => r.open >= CUT], ['2008–2026', () => true]];
  const W = (rs) => rs.filter((r) => r.pnl > 0), Lz = (rs) => rs.filter((r) => r.pnl <= 0);
  const P = (r) => L.bySym.get(r.sym).p;
  // 1. MAE before target
  const maeA = (r) => { const p = P(r), end = r.act >= 0 ? r.act - 1 : r.closeIdx; let lo = Infinity; for (let k = r.entryIdx; k <= end; k++) if (p.C[k] < lo) lo = p.C[k]; return Number.isFinite(lo) ? (r.e - lo) / r.a : 0; };
  for (const r of rec) r.mae = maeA(r);
  o('## 2. MAE before the target (prices family B)', '', 'Deepest CLOSE below the entry fill, in signal-bar ATR, from the entry bar until the bar before the +3 ATR target (or until the exit if the target was never touched). Cells: share of the group whose close went ≤ entry − m ATR before the target.', '',
    '| Period | Group | n | ≤ −1 ATR | ≤ −1.5 ATR | ≤ −2 ATR | Median MAE (ATR) |', '|---|---|---|---|---|---|---|');
  J.mae = {};
  for (const [pn, f] of per) for (const [gn, g] of [['Winners', W], ['Losers', Lz], ['Losers stopped (reason Stop)', (rs) => rs.filter((r) => r.reason === 'Stop')]]) {
    const a = g(rec.filter(f)), sh = (m) => pct(a.filter((r) => r.mae >= m).length, a.length);
    o(`| ${pn} | ${gn} | ${fi(a.length)} | ${pc(sh(1))} | ${pc(sh(1.5))} | ${pc(sh(2))} | ${median(a.map((r) => r.mae)).toFixed(2)} |`);
    J.mae[`${pn}|${gn}`] = { n: a.length, m1: sh(1), m15: sh(1.5), m2: sh(2), med: median(a.map((r) => r.mae)) };
  }
  // what a first-order scale-out does (no feedback): sold part at the trigger close
  o('', 'First-order price of the staged stop on ONE\'s trades (information, no re-simulation): among trades whose close reached entry − m ATR, the share that still ended as winners, and their median final pnl.', '',
    '| Period | m | Trades reaching −m ATR | of which winners | Winners\' median pnl | Losers\' median pnl |', '|---|---|---|---|---|---|');
  for (const [pn, f] of per) for (const m of [1.5, 2]) {
    const a = rec.filter(f).filter((r) => r.mae >= m), w = W(a), l = Lz(a);
    o(`| ${pn} | ${m} | ${fi(a.length)} | ${fi(w.length)} (${pc(pct(w.length, a.length))}) | ${sg(median(w.map((r) => r.pnl)), 2)}% | ${sg(median(l.map((r) => r.pnl)), 2)}% |`);
  }
  // 2. first-N-bar progress
  o('', '## 3. First-N-bar progress (prices family A)', '', 'Share of the group with a close ≥ entry + m ATR within the first N bars after the signal (bars i0+1 … i0+N, while the trade was open). "Never" = no close ≥ entry + m ATR at any time before the exit (or within the 20-bar add window).', '',
    '| Period | Group | n | +0.5 / 3 | +0.5 / 5 | +0.5 / 10 | +1 / 3 | +1 / 5 | +1 / 10 | +1.5 / 3 | +1.5 / 5 | +1.5 / 10 | never +1 (whole trade) | never +1 in 20 bars | never +1.5 in 20 bars |', '|---|---|---|' + '---|'.repeat(12));
  const firstAt = (r, m) => { const p = P(r); for (let k = r.entryIdx; k <= r.closeIdx; k++) if (p.C[k] >= r.e + m * r.a) return k - r.openIdx; return Infinity; };
  J.prog = {};
  for (const [pn, f] of per) for (const [gn, g] of [['Winners', W], ['Losers', Lz]]) {
    const a = g(rec.filter(f)), cells = [];
    for (const m of [0.5, 1, 1.5]) { const fa = a.map((r) => firstAt(r, m)); for (const N of [3, 5, 10]) cells.push(pc(pct(fa.filter((x) => x <= N).length, a.length))); }
    const f1 = a.map((r) => firstAt(r, 1)), f15 = a.map((r) => firstAt(r, 1.5));
    o(`| ${pn} | ${gn} | ${fi(a.length)} | ${cells.join(' | ')} | ${pc(pct(f1.filter((x) => x === Infinity).length, a.length))} | ${pc(pct(f1.filter((x) => x > 20).length, a.length))} | ${pc(pct(f15.filter((x) => x > 20).length, a.length))} |`);
    J.prog[`${pn}|${gn}`] = { n: a.length, never1: pct(f1.filter((x) => x === Infinity).length, a.length), no1in20: pct(f1.filter((x) => x > 20).length, a.length), no15in20: pct(f15.filter((x) => x > 20).length, a.length) };
  }
  o('', 'First-order price of a ½ starter that never adds (trades with no close ≥ entry + m ATR in 20 bars): their summed pnl, which a ½ starter would halve.', '', '| Period | m | Trades never adding | Their WR | Their summed pnl | Share of ONE\'s total loss they carry |', '|---|---|---|---|---|---|');
  for (const [pn, f] of per) for (const m of [1, 1.5]) {
    const a = rec.filter(f), na = a.filter((r) => firstAt(r, m) > 20), tl = a.filter((r) => r.pnl <= 0).reduce((s, r) => s + r.pnl, 0), nl = na.filter((r) => r.pnl <= 0).reduce((s, r) => s + r.pnl, 0);
    o(`| ${pn} | ${m} | ${fi(na.length)} (${pc(pct(na.length, a.length))}) | ${pc(pct(W(na).length, na.length), 1)} | ${sg(na.reduce((s, r) => s + r.pnl, 0))}% | ${pc(pct(nl, tl))} |`);
  }
  // 3. pullback after signal
  o('', '## 4. Pullback after the signal (prices family C)', '', 'For every record signal (ONE\'s record trades): did the low reach signal close − x ATR within N bars (bars i0+1 … i0+N)? Outcome columns are ONE\'s own result for those trades (next-open entry).', '',
    '| Period | x ATR | N | Signals | Reached (fill rate) | Filled: WR / net per trade / loss per trade | Not filled: WR / net per trade / loss per trade |', '|---|---|---|---|---|---|---|');
  J.pull = {};
  const reached = (r, x, N) => { const p = P(r), lim = p.C[r.openIdx] - x * r.a; for (let k = r.openIdx + 1; k <= r.openIdx + N && k < p.C.length; k++) if (p.L[k] <= lim) return true; return false; };
  const q = (a) => { const b = basic(a); return a.length ? `${b.wr.toFixed(1)}% / ${sg(b.netPT, 2)}% / ${sg(b.lossPT, 2)}%` : '—'; };
  for (const [pn, f] of per) for (const x of [0.25, 0.5, 1]) for (const N of [3, 5]) {
    const a = rec.filter(f), y = a.filter((r) => reached(r, x, N)), nn = a.filter((r) => !reached(r, x, N));
    o(`| ${pn} | ${x} | ${N} | ${fi(a.length)} | ${fi(y.length)} (${pc(pct(y.length, a.length), 1)}) | ${q(y)} | ${q(nn)} |`);
    J.pull[`${pn}|${x}|${N}`] = { n: a.length, fill: pct(y.length, a.length) };
  }
  const c03fill = J.pull['2008–2026|1|5'].fill;
  J.dropC03 = c03fill < 30;
  o('', `Protocol drop rule: C-M at 1 ATR is dropped if < 30% fill. Whole record, x = 1, N = 5: ${pc(c03fill, 1)} → **C03 ${J.dropC03 ? 'DROPPED' : 'kept'}**.`, '');
  // 4. clusters
  o('## 5. Losing-streak clusters (prices family D)', '', 'Entry-order losing streaks ≥ 5 of ONE\'s record (trades sorted by signal date, ties by symbol, as the gate\'s streak). The book = every valid ONE trade (2001+). "Open unarmed" = positions open after a date\'s close and not yet at +3 ATR; the max over the streak\'s span (first entry → last exit). EGX30 move = index close at the last exit ÷ close at the first signal. Heat fire = first fire of the (k, drop) rule computed on ONE\'s own book (no feedback) inside the span; "cut" = streak losers still open after that fire (they would exit at the next open) and the summed pnl change (heat-exit pnl − actual pnl) on those losers.', '');
  const sorted = [...rec].sort((x, y) => x.t - y.t || (x.sym < y.sym ? -1 : x.sym > y.sym ? 1 : 0)), streaks = [];
  let cur = [];
  for (const r of sorted) { if (r.pnl <= 0) cur.push(r); else { if (cur.length >= 5) streaks.push(cur); cur = []; } }
  if (cur.length >= 5) streaks.push(cur);
  // open-unarmed count per date (ONE's book)
  const openUn = new Map(), under = new Map();
  for (const r of all) { const p = P(r), end = r.act >= 0 ? Math.min(r.act, r.closeIdx) : r.closeIdx; for (let b = r.entryIdx; b < end; b++) { const dd = p.bars[b].date; openUn.set(dd, (openUn.get(dd) || 0) + 1); if (p.C[b] <= r.e - 1.5 * r.a) under.set(dd, (under.get(dd) || 0) + 1); } }
  const IX = L.Mk.IX, ixAt = (dd) => { const k = asOf(IX.dates, dd); return k >= 0 ? IX.c[k] : NaN; };
  const HV = [[3, 3], [4, 3], [5, 3], [3, 5], [4, 5], [5, 5]];
  const FD = Object.fromEntries(HV.map(([k, dr]) => [`${k}/${dr}`, fires(all, { k, drop: dr }, L.bySym, IX)]));
  const heatPnl = (r, fd) => { // pnl if r exits at the first open after fire date fd (single leg, ONE's formula; partial if armed is excluded)
    const p = P(r), st = L.bySym.get(r.sym), slip = slipFor(st.sym) / 100; let i = r.entryIdx + 1; while (i < p.C.length && p.bars[i].date <= fd) i++;
    if (i >= p.C.length || i > r.closeIdx) return null; return 100 * ((p.O[i] * (1 - slip)) / (r.e * (1 + slip)) - 1) - COMM;
  };
  const firstFire = (fd, a, b) => fd.find((x) => x >= a && x < b) ?? null;
  const isOpenUnarmedAt = (r, dd) => { const p = P(r); if (!(r.open < dd && r.close > dd)) return false; const ea = p.bars[r.entryIdx].date; if (ea > dd) return false; if (r.act >= 0 && p.bars[r.act].date <= dd) return false; return true; };
  o('| # | Streak | First → last entry | Last exit | Max open unarmed | Max under −1.5 ATR same day | EGX30 move | ' + HV.map(([k, d]) => `k${k}/−${d}%: fire / cut / Δpnl`).join(' | ') + ' |', '|---|---|---|---|---|---|---|' + '---|'.repeat(HV.length));
  J.clusters = []; const agg = Object.fromEntries(HV.map(([k, d]) => [`${k}/${d}`, { hit: 0, cut: 0, dp: 0 }]));
  streaks.sort((a, b) => b.length - a.length || (a[0].open < b[0].open ? -1 : 1));
  streaks.forEach((s, idx) => {
    const a0 = s[0].open, last = s.reduce((m, r) => (r.close > m ? r.close : m), '0');
    let mo = 0, mu = 0; for (const [dd, c] of openUn) if (dd >= a0 && dd <= last && c > mo) mo = c; for (const [dd, c] of under) if (dd >= a0 && dd <= last && c > mu) mu = c;
    const ixm = 100 * (ixAt(last) / ixAt(a0) - 1), cells = [];
    for (const [k, d] of HV) {
      const key = `${k}/${d}`, ff = firstFire(FD[key], a0, last);
      if (!ff) { cells.push('—'); continue; }
      const cut = s.filter((r) => isOpenUnarmedAt(r, ff)); let dp = 0; for (const r of cut) { const h = heatPnl(r, ff); if (h != null) dp += h - r.pnl; }
      agg[key].hit++; agg[key].cut += cut.length; agg[key].dp += dp;
      cells.push(`${ff} / ${cut.length} / ${sg(dp)}`);
    }
    J.clusters.push({ n: s.length, from: a0, to: s[s.length - 1].open, last, mo, mu, ixm });
    if (idx < 25) o(`| ${idx + 1} | ${s.length} | ${a0} → ${s[s.length - 1].open} | ${last} | ${mo} | ${mu} | ${sg(ixm, 1)}% | ${cells.join(' | ')} |`);
  });
  o('', `Streaks ≥ 5: ${streaks.length} (the table lists the ${Math.min(25, streaks.length)} longest). Pre-2020: ${streaks.filter((s) => s[0].open < CUT).length}; 2020+: ${streaks.filter((s) => s[0].open >= CUT).length}.`, '',
    '| Rule (k / EGX30 drop) | Fire dates 2001+ (ONE\'s book) | Fire dates in the record | Streaks ≥ 5 with a fire inside | Streak losers cut | Their summed Δpnl |', '|---|---|---|---|---|---|');
  for (const [k, d] of HV) { const key = `${k}/${d}`; o(`| k ${k} / −${d}% | ${FD[key].length} | ${FD[key].filter((x) => x >= WF_FROM).length} | ${agg[key].hit} | ${agg[key].cut} | ${sg(agg[key].dp)}% |`); }
  // whole-record first-order price of each heat rule (every record trade open & unarmed at a fire)
  o('', 'First-order price of each heat rule on the whole record (no feedback; every record trade open and unarmed at a fire exits at the next open): winners and losers cut, and the summed pnl change.', '',
    '| Rule | Period | Trades cut | Winners cut | Δpnl on winners cut | Losers cut | Δpnl on losers cut | Net Δpnl |', '|---|---|---|---|---|---|---|---|');
  J.heat1 = {};
  for (const [k, d] of HV) for (const [pn, f] of per) {
    const key = `${k}/${d}`, fd = FD[key]; let wc = 0, lc = 0, dw = 0, dl = 0;
    for (const r of rec.filter(f)) {
      const p = P(r), ea = p.bars[r.entryIdx].date, endD = r.act >= 0 ? p.bars[r.act].date : r.close;
      const ff = fd.find((x) => x >= ea && x < endD && x < r.close); if (!ff) continue;
      const h = heatPnl(r, ff); if (h == null) continue;
      if (r.pnl > 0) { wc++; dw += h - r.pnl; } else { lc++; dl += h - r.pnl; }
    }
    o(`| k ${k} / −${d}% | ${pn} | ${wc + lc} | ${wc} | ${sg(dw)}% | ${lc} | ${sg(dl)}% | ${sg(dw + dl)}% |`);
    J.heat1[`${key}|${pn}`] = { wc, lc, dw, dl };
  }
  // 5. breadth path
  o('', '## 6. Breadth path at entry (prices family E)', '', 'Breadth = share of EGX100 above its SMA50 at the signal date; drop = its 20-date max − today. Buckets as family E.', '',
    '| Period | Bucket | Trades | Share | WR | Net per trade | Loss per trade | Median win | Median loss |', '|---|---|---|---|---|---|---|---|---|');
  const BR = L.Mk.BR, brOf = (r) => { const kb = asOf(BR.dates, r.open); if (kb < 0) return null; const b = BR.b50[kb]; let mx = -Infinity; for (let qq = Math.max(0, kb - 19); qq <= kb; qq++) if (Number.isFinite(BR.b50[qq]) && BR.b50[qq] > mx) mx = BR.b50[qq]; return Number.isFinite(b) ? { b, mx, drop: mx - b } : null; };
  for (const r of rec) r.brp = brOf(r);
  J.breadth = {};
  for (const [pn, f] of per) {
    const a = rec.filter(f), med = (g) => median(g.filter((r) => r.brp).map((r) => r.brp.drop));
    for (const [bn, bf] of [['all', () => true], ['drop < 15', (r) => r.brp && r.brp.drop < 15], ['drop ≥ 15 (E01)', (r) => r.brp && rollover(BR, r.open, { drop: 15, max60: false })], ['drop ≥ 25 (E02)', (r) => r.brp && rollover(BR, r.open, { drop: 25, max60: false })],
      ['drop ≥ 15, max ≥ 60 (E03)', (r) => r.brp && rollover(BR, r.open, { drop: 15, max60: true })], ['drop ≥ 25, max ≥ 60 (E04)', (r) => r.brp && rollover(BR, r.open, { drop: 25, max60: true })]]) {
      const g = a.filter(bf), b = basic(g), mw = median(W(g).map((r) => r.pnl)), ml = median(Lz(g).map((r) => r.pnl));
      o(`| ${pn} | ${bn} | ${fi(g.length)} | ${pc(pct(g.length, a.length), 1)} | ${pc(b.wr, 1)} | ${sg(b.netPT, 2)}% | ${sg(b.lossPT, 2)}% | ${sg(mw, 2)}% | ${sg(ml, 2)}% |`);
      J.breadth[`${pn}|${bn}`] = { n: g.length, wr: b.wr, netPT: b.netPT, lossPT: b.lossPT };
    }
    o(`| ${pn} | median drop: winners / losers | | | | ${med(W(a)).toFixed(1)} / ${med(Lz(a)).toFixed(1)} pts | | | |`);
  }
  o('');
  return J;
}

// ---- log ---------------------------------------------------------------------------------------------------------------------------------
const RECW = (rowsOf, id) => rec08(rowsOf(id));
function stepLog(L, o) {
  const F = rowsFactory(L), { rowsOf } = F, J = { variants: {} };
  o('## 1. Parity and baseline reproduction', ''); J.parity = checkParity(L, rowsOf, o);
  const W = selectWin12((id) => RECW(rowsOf, id), WF_FROM);
  const ids = ['ONE', ...activeIds()];
  for (const s of W.scores) if (!ids.includes(s.id)) ids.push(s.id);
  const lab = (id) => { const s = W.scores.filter((x) => x.id === id).map((x) => x.slot); return (s.length ? s.join('/') : id) + (s.length && s[0] !== id ? ` (${id})` : ''); };
  const M = {}; for (const id of ids) M[id] = metrics12(RECW(rowsOf, id), WF_FROM);
  const q = new Map(W.scores.map((s) => [s.id, s]));
  o('## 2. Whole-record log of every variant run (2008–2026, EGX100 + 96 OPEN extras, real fills; HINDSIGHT, information — the walk-forward never reads this)', '',
    `C2 slots here use each family's best on this whole window by the round's selection rule (hindsight): ${FAMS.map((f) => `${f} → ${W.famBest[f] ?? 'none'}`).join(', ')}. Q = meets the selection rule on the whole window (WR ≥ ONE, median win ≥ ONE − 0.5, entry streak ≤ ONE, total loss smaller, loss/trade not worse, sized DD not deeper, net ≥ ONE, sized CAGR and every neighbour's > ONE). 🟢/🔴 vs ONE (first row). Sized = eqSim12, shuffle mean of 20 tie orders.${DROPPED.size ? ` Dropped after Phase A (not run): ${[...DROPPED].join(', ')}.` : ''}`, '');
  tables(o, ids.map((id) => [`${lab(id)}${q.get(id)?.qualifies ? ' Q' : ''}`, M[id]]));
  o('Why each slot misses the selection rule on the whole window: ' + W.scores.map((s) => `${s.slot} ${s.qualifies ? 'Q' : s.why.join('+')}`).join('; ') + '.', '');
  o('Variant definitions: ' + ids.map((id) => `${lab(id)} = ${describe(id)}`).join('; ') + '.', '');
  // mechanism counters
  o('## 3. What each mechanism did (whole record; information)', '', '| Variant | Trades | Limit fills / late buys / misses (C) | Adds made (A) | Scale-outs made (B) | Heat exits / fire dates / iterations (D) | Half-size trades (E) |', '|---|---|---|---|---|---|---|');
  for (const id of ids) {
    const r = RECW(rowsOf, id), S = F.statsOf(id) || {}, kn = knobsOf(id);
    const cnt = (f) => r.filter(f).length;
    o(`| ${lab(id)} | ${fi(r.length)} | ${kn.limit ? `${fi(cnt((x) => x.fill === 'limit'))} / ${fi(cnt((x) => x.fill === 'late'))} / ${fi(S.miss || 0)} (all years)` : '—'} | ${kn.add ? fi(cnt((x) => x.addBar >= 0)) : '—'} | ${kn.sell ? fi(cnt((x) => x.sellBar >= 0)) : '—'} | ${kn.heat ? `${fi(cnt((x) => x.reason === 'Heat'))} / ${S.fires ?? '—'} / ${S.iter ?? '—'}` : '—'} | ${kn.size ? fi(cnt((x) => x.sc < 1)) : '—'} |`);
  }
  o('');
  // win-size audit by family
  o('## 4. Win-size audit by family (whole record; information)', '', '| Family | Variants | Median win (range) | Median win ≥ ONE − 0.5? | |Median loss| (range) | Payoff (range) | 0–2% wins (range) | WR (range) | Avg loser (range) |', '|---|---|---|---|---|---|---|---|---|');
  const famOf = (id) => (id === 'ONE' ? 'ONE' : id.includes('&') ? 'C2' : id[0]);
  const rg = (a, f, d = 1) => `${Math.min(...a.map(f)).toFixed(d)} … ${Math.max(...a.map(f)).toFixed(d)}`;
  for (const f of ['ONE', ...FAMS, 'C2']) {
    const a = ids.filter((id) => famOf(id) === f).map((id) => M[id]); if (!a.length) continue;
    o(`| ${f} | ${a.length} | ${rg(a, (m) => m.medWin, 2)}% | ${a.filter((m) => m.medWin >= M.ONE.medWin - 0.5).length}/${a.length} | ${rg(a, (m) => Math.abs(m.medLoss), 2)}% | ${rg(a, (m) => m.payoff, 2)} | ${rg(a, (m) => m.share02)}% | ${rg(a, (m) => m.wr)}% | ${rg(a, (m) => m.avgLoss, 2)}% |`);
  }
  o('');
  // pre-2020 / 2020+ split per variant
  o('## 5. Pre-2020 / 2020+ split per variant (whole record; information)', '', '| Variant | <2020 trades / WR / net / total loss / loss per trade | 2020+ trades / WR / net / total loss / loss per trade |', '|---|---|---|');
  J.split = {};
  for (const id of ids) {
    const r = RECW(rowsOf, id), a = basic(r.filter((x) => x.open < CUT)), b = basic(r.filter((x) => x.open >= CUT));
    o(`| ${lab(id)} | ${fi(a.n)} / ${a.wr.toFixed(1)}% / ${sg(a.net)}% / ${sg(a.loss)}% / ${sg(a.lossPT, 2)}% | ${fi(b.n)} / ${b.wr.toFixed(1)}% / ${sg(b.net)}% / ${sg(b.loss)}% / ${sg(b.lossPT, 2)}% |`);
    J.split[id] = { pre: a, post: b };
  }
  o('');
  o('## 6. Exit reasons (whole record; information)', '');
  for (const id of ids) { const r = RECW(rowsOf, id), mix = r.reduce((a, x) => ((a[x.reason] = (a[x.reason] || 0) + 1), a), {}); o(`- ${lab(id)}: ${Object.entries(mix).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join('; ')}.`); }
  o('', `Concrete models simulated in this step: ${F.computed()} (distinct knob sets).`, '');
  J.whole = Object.fromEntries(ids.map((id) => [id, { label: lab(id), describe: describe(id), m: slim(M[id]), q: !!q.get(id)?.qualifies, why: q.get(id)?.why ?? null }]));
  J.wholeSel = { famBest: W.famBest, ranked: W.ranked, pick: W.pick, scores: W.scores.map((s) => ({ slot: s.slot, id: s.id, q: s.qualifies, why: s.why, cagr: s.cagr, dd: s.dd, wr: s.wr, loss: s.loss, lossPT: s.lossPT, net: s.net, medWin: s.medWin, streak: s.streak })) };
  return J;
}

// ---- walk-forward ------------------------------------------------------------------------------------------------------------------------
function stepWf(L, o) {
  const F = rowsFactory(L), { rowsOf } = F, J = {}, extSet = new Set(L.E.symbols);
  o('## 1. Parity and baseline reproduction', ''); J.parity = checkParity(L, rowsOf, o);
  const picks = YEARS.map((Y) => selectYear12(Y, rowsOf));
  if (picks[0].Y !== 2008 || picks[0].pick !== 'ONE') throw new Error('2008 must be forced to ONE');
  const rec = chain(picks.map((p) => ({ Y: p.Y, pick: p.pick })), rowsOf), oneR = RECW(rowsOf, 'ONE');
  const mb = metrics12(oneR, WF_FROM), mv = metrics12(rec, WF_FROM), yb = yearly12(oneR), yv = yearly12(rec);
  let f4 = null; try { f4 = metrics12(rec08(L.f04rows()), WF_FROM); } catch { f4 = null; }
  const robustBad = picks.filter((p) => !p.fallback && !p.scores.find((s) => s.slot === p.pickSlot)?.nb.every((x) => x.ok)).length;
  const eq = equalCount12(rec, oneR);
  const sp = { pre: [metrics12(oneR.filter((r) => r.open < CUT), WF_FROM, { sh: false }), metrics12(rec.filter((r) => r.open < CUT), WF_FROM, { sh: false })],
    post: [metrics12(oneR.filter((r) => r.open >= CUT), CUT, { sh: false }), metrics12(rec.filter((r) => r.open >= CUT), CUT, { sh: false })] };
  const g = gate12(mb, mv, yb, yv, eq, sp, robustBad);
  const rnd = randomControl12(L.stocks, rec, picks, 20);
  const D = rowsFactory(L, { comm: 0.60, slipMul: 2 }), recD = chain(picks.map((p) => ({ Y: p.Y, pick: p.pick })), D.rowsOf), oneD = RECW(D.rowsOf, 'ONE');
  const mbD = metrics12(oneD, WF_FROM), mvD = metrics12(recD, WF_FROM), gD = gate12(mbD, mvD, yearly12(oneD), yearly12(recD), null, null, robustBad);
  o('## 2. Walk-forward picks (each from trades CLOSED before the test year; real fills; combined universe; sized = eqSim12 shuffle mean of 20 tie orders, from 2001)', '',
    '| Test year | ONE train WR / med win / streak / loss / loss per trade / DD / CAGR | Family bests (A B C D E) | Pick (slot → model) | Pick train WR / med win / streak / loss / loss per trade / DD / CAGR | Qualifying slots |', '|---|---|---|---|---|---|');
  for (const pk of picks) {
    const ps = pk.scores.find((s) => s.slot === pk.pickSlot), B = pk.one;
    o(`| ${pk.Y} | ${B.wr.toFixed(1)}% / ${sg(B.medWin, 2)}% / ${B.streak} / ${sg(B.loss)}% / ${sg(B.lossPT, 2)}% / ${B.dd.toFixed(1)}% / ${B.cagr.toFixed(1)}% | ${FAMS.map((f) => pk.famBest[f] || '—').join(' ')} | ${pk.forced ? `forced → ONE (rule would pick ${pk.wouldPick})` : pk.fallback ? 'none qualifies → ONE' : `${pk.pickSlot} → ${pk.pick}`} | ${ps ? `${ps.wr.toFixed(1)}% / ${sg(ps.medWin, 2)}% / ${ps.streak} / ${sg(ps.loss)}% / ${sg(ps.lossPT, 2)}% / ${ps.dd.toFixed(1)}% / ${ps.cagr.toFixed(1)}%` : '—'} | ${pk.scores.filter((s) => s.qualifies).length} / ${pk.scores.length} |`);
  }
  const fb = picks.filter((p) => p.fallback).length;
  o('', `Fallback years (→ ONE): ${fb} of 19 (${picks.filter((p) => p.fallback).map((p) => p.Y + (p.forced ? ' forced' : '')).join(', ')}).`, '');
  o('Why the fixed slots fail per year (count of fixed slots missing each rule: ' + WHY.join(', ') + '): ' + picks.map((pk) => {
    const fx = pk.scores.filter((s) => !s.slot.startsWith('C2')), c = (w) => fx.filter((s) => s.why.includes(w)).length;
    return `${pk.Y} ${WHY.map(c).join('/')}`;
  }).join('; ') + ` (of ${activeIds().length}).`, '');
  o('## 3. Per-year table (sized: 1% risk, 10 slots, 1×; each year starts at 1.0; DD = shuffle mean of 20 tie orders; trades opened that year)', '',
    '| Year | ONE ret / DD | PICK ret / DD | PICK DD ≥ ONE − 2? | ONE trades / WR | PICK trades / WR / net | Pick |', '|---|---|---|---|---|---|---|');
  for (const Y of YEARS) o(`| ${Y} | ${sg(yb[Y].ret, 1)}% / ${yb[Y].dd.toFixed(1)}% | ${sg(yv[Y].ret, 1)}% / ${yv[Y].dd.toFixed(1)}% | ${yn(yv[Y].dd >= yb[Y].dd - 2)} | ${yb[Y].n} / ${yb[Y].wr.toFixed(1)}% | ${yv[Y].n} / ${yv[Y].wr.toFixed(1)}% / ${sg(yv[Y].net)}% | ${picks.find((p) => p.Y === Y).pick} |`);
  o('', '## 4. Full metrics (ONE = One Position record; PICK = walk-forward record; F-04L = reference row, no selection)', '');
  const setsDef = [['A. Whole record, 2008–2026 (the gate set)', () => true, WF_FROM], ['B. Opened before 2020', (r) => r.open < CUT, WF_FROM], ['C. Opened 2020 or later', (r) => r.open >= CUT, CUT], ['D. Extra stocks only (96 OPEN, liquid)', (r) => extSet.has(r.sym), WF_FROM], ['E. EGX100 only', (r) => !extSet.has(r.sym), WF_FROM]];
  J.sets = {};
  const f4r = f4 ? rec08(L.f04rows()) : null;
  for (const [name, f, from] of setsDef) {
    const list = [['ONE', metrics12(oneR.filter(f), from)], ['PICK', metrics12(rec.filter(f), from)]];
    if (f4r) list.push(['F-04L', metrics12(f4r.filter(f), from)]);
    o(`### ${name}`, ''); tables(o, list);
    J.sets[name] = Object.fromEntries(list.map(([k, m]) => [k, slim(m)]));
  }
  o('## 5. Controls', '',
    `- (a) Random entries (same stock-years as the record, 20 seeds 12001–12020), the same random bars run with the record's mechanisms (each year's pick) and with ONE's exits: mechanisms ${fi(rnd.n)} trades, WR ${rnd.wr.toFixed(1)}%, net/trade ${sg(rnd.netPT, 2)}%, loss/trade ${sg(rnd.lossPT, 2)}%, total loss ${sg(rnd.loss)}%, sized ${rnd.cagr.toFixed(2)}% / ${rnd.dd.toFixed(1)}%; ONE's exits ${fi(rnd.oneN)} trades, WR ${rnd.oneWr.toFixed(1)}%, net/trade ${sg(rnd.oneNetPT, 2)}%, loss/trade ${sg(rnd.oneLossPT, 2)}%, total loss ${sg(rnd.oneLoss)}%, sized ${rnd.oneCagr.toFixed(2)}% / ${rnd.oneDd.toFixed(1)}%. Real signals: PICK net/trade ${sg(mv.netPT, 2)}% vs ONE ${sg(mb.netPT, 2)}%; loss/trade ${sg(mv.lossPT, 2)}% vs ${sg(mb.lossPT, 2)}%. (Information.)`,
    `- (b) Equal-count top-trade removal (k = ${eq.k} best trades by pnl from each): PICK net ${sg(eq.v.net)}% vs ONE ${sg(eq.b.net)}%, w/o top 5% ${sg(eq.v.top5)}% vs ${sg(eq.b.top5)}%, total loss ${sg(eq.v.loss)}% vs ${sg(eq.b.loss)}%, loss/trade ${sg(eq.v.lossPT, 3)} vs ${sg(eq.b.lossPT, 3)}, avg loser ${sg(eq.v.avgLoss, 3)} vs ${sg(eq.b.avgLoss, 3)}: gate 1 ${yn(eq.g1)}, gate 2 ${yn(eq.g2)}.`,
    `- (c) Double costs (0.60% commission, 2× slippage, same picks): ONE ${fi(mbD.n)} trades, WR ${mbD.wr.toFixed(1)}%, net ${sg(mbD.net)}%, total loss ${sg(mbD.loss)}%, sized ${mbD.shf.cagr.toFixed(2)}% / ${mbD.shf.dd.toFixed(1)}%; PICK ${fi(mvD.n)} trades, WR ${mvD.wr.toFixed(1)}%, net ${sg(mvD.net)}%, total loss ${sg(mvD.loss)}%, sized ${mvD.shf.cagr.toFixed(2)}% / ${mvD.shf.dd.toFixed(1)}%. Items 1–5 at double costs: ${['g1', 'g2', 'g3', 'g4', 'g5'].map((k) => `${k} ${yn(gD[k])}`).join(', ')} (years ok ${gD.yearsOk}/19).`,
    `- (d) Opened before 2020: total loss ${sg(sp.pre[1].loss)}% vs ${sg(sp.pre[0].loss)}%, loss/trade ${sg(sp.pre[1].lossPT, 3)} vs ${sg(sp.pre[0].lossPT, 3)}, avg loser ${sg(sp.pre[1].avgLoss, 3)} vs ${sg(sp.pre[0].avgLoss, 3)}, WR ${sp.pre[1].wr.toFixed(2)}% vs ${sp.pre[0].wr.toFixed(2)}% → ${yn(g.sub.pre)}; 2020+: total loss ${sg(sp.post[1].loss)}% vs ${sg(sp.post[0].loss)}%, loss/trade ${sg(sp.post[1].lossPT, 3)} vs ${sg(sp.post[0].lossPT, 3)}, avg loser ${sg(sp.post[1].avgLoss, 3)} vs ${sg(sp.post[0].avgLoss, 3)}, WR ${sp.post[1].wr.toFixed(2)}% vs ${sp.post[0].wr.toFixed(2)}% → ${yn(g.sub.post)}.`,
    `- Tie-order shuffle (20 seeds): PICK sized CAGR ${mv.shf.cagrMin.toFixed(1)}…${mv.shf.cagrMax.toFixed(1)}% (mean ${mv.shf.cagr.toFixed(2)}), DD ${mv.shf.ddMin.toFixed(1)}…${mv.shf.ddMax.toFixed(1)}% (mean ${mv.shf.dd.toFixed(2)}); ONE CAGR ${mb.shf.cagrMin.toFixed(1)}…${mb.shf.cagrMax.toFixed(1)}% (mean ${mb.shf.cagr.toFixed(2)}), DD ${mb.shf.ddMin.toFixed(1)}…${mb.shf.ddMax.toFixed(1)}% (mean ${mb.shf.dd.toFixed(2)}).`, '');
  const used = [...new Set(picks.filter((p) => !p.fallback).map((p) => p.pick))];
  o('## 6. Plateau: each picked model and its sweep neighbours on the whole record (information; selection used only the training windows)', '');
  J.plateau = {};
  for (const id of used) {
    const nbIds = [...new Set(id.split('&').flatMap((c) => neighbours(c)))].filter((x) => x !== id);
    const list = [['ONE', mb], [id, metrics12(RECW(rowsOf, id), WF_FROM)], ...nbIds.map((x) => [`${x} (nb)`, metrics12(RECW(rowsOf, x), WF_FROM)])];
    o(`### ${id} — ${describe(id)}`, ''); tables(o, list);
    J.plateau[id] = Object.fromEntries(list.map(([k, m]) => [k, slim(m)]));
  }
  if (!used.length) o('No year picked a variant; nothing to show.', '');
  o('## 7. Gate (PICK record vs ONE record, real fills, 2008–2026)', '', `| ${Object.values(RULES12).join(' | ')} | Years ok | DD | Verdict |`, '|' + '---|'.repeat(10));
  o(`| ${['g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7'].map((k) => yn(g[k])).join(' | ')} | ${g.yearsOk}/19 | ${g.ddLabel} | **${g.verdict}** |`, '');
  o(`Gate inputs: net ${sg(mv.net)}% vs ${sg(mb.net)}%; net w/o top 5% ${sg(mv.top5)}% vs ${sg(mb.top5)}%; total loss ${sg(mv.loss)}% vs ${sg(mb.loss)}%; loss/trade ${sg(mv.lossPT, 3)} vs ${sg(mb.lossPT, 3)}; avg loser ${sg(mv.avgLoss, 3)} vs ${sg(mb.avgLoss, 3)}; sized DD ${mv.shf.dd.toFixed(2)}% vs ${mb.shf.dd.toFixed(2)}% (pass needs > ${(mb.shf.dd + 3).toFixed(2)}%); summed-% DD ${sg(mv.dd)}% vs ${sg(mb.dd)}%; years ok ${g.yearsOk}/19; WR ${mv.wr.toFixed(2)}% vs ${mb.wr.toFixed(2)}%; entry-order streak ${mv.streakE} vs ${mb.streakE}; exit-order streak ${mv.streakX} vs ${mb.streakX}; median win ${sg(mv.medWin, 2)}% vs ${sg(mb.medWin, 2)}% (floor ${sg(mb.medWin - 0.5, 2)}%); sized CAGR ${mv.shf.cagr.toFixed(2)}% vs ${mb.shf.cagr.toFixed(2)}%; picked years without passing neighbours ${robustBad}.`, '');
  const sa = streakAt(rec), sb = streakAt(oneR), xa = streakExit(rec), xb = streakExit(oneR);
  o(`Longest losing run: entry order PICK ${sa.n} (${sa.from} → ${sa.to}), ONE ${sb.n} (${sb.from} → ${sb.to}); exit order PICK ${xa.n} (entries ${xa.from} → ${xa.to}), ONE ${xb.n} (entries ${xb.from} → ${xb.to}).`, '');
  const mix = rec.reduce((a, r) => ((a[r.reason] = (a[r.reason] || 0) + 1), a), {});
  o(`Record exit reasons: ${Object.entries(mix).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join('; ')}.`, '', `Concrete models simulated (distinct knob sets, real fills): ${F.computed()}.`, '');
  const extra = [...new Set(picks.flatMap((p) => p.scores.map((s) => s.id)))].filter((id) => !FIXED[id] && id !== 'ONE');
  const slotsOf = (id) => [...new Set(picks.flatMap((p) => p.scores.filter((s) => s.id === id).map((s) => `${s.slot}@${p.Y}`)))];
  o('## 8. Every C2 combination built inside a training window, on the whole record (hindsight, information; the selection never read these rows)', '');
  if (extra.length) { tables(o, [['ONE', mb], ...extra.map((id) => [id, metrics12(RECW(rowsOf, id), WF_FROM)])]); o('Where each was built (slot@test year): ' + extra.map((id) => `${id}: ${slotsOf(id).join(', ')}`).join('; ') + '.', ''); }
  else o('None: fewer than two families qualified in every training window, so no C2 slot was built.', '');
  J.extraModels = extra;
  J.picks = picks.map((p) => ({ Y: p.Y, pick: p.pick, slot: p.pickSlot, fallback: p.fallback, forced: p.forced, wouldPick: p.wouldPick, famBest: p.famBest, one: p.one,
    scores: p.scores.map((s) => ({ slot: s.slot, id: s.id, n: s.n, wr: s.wr, medWin: s.medWin, medLoss: s.medLoss, streak: s.streak, loss: s.loss, lossPT: s.lossPT, net: s.net, dd: s.dd, cagr: s.cagr, q: s.qualifies, why: s.why, nb: s.nb })) }));
  Object.assign(J, { one: slim(mb), rec: slim(mv), f04l: f4 ? slim(f4) : null, yb, yv, eq, rnd: { ...rnd }, gate: g, doubleCost: { one: slim(mbD), rec: slim(mvD), gate: gD }, used, fallbackYears: fb, robustBad,
    split: { pre: sp.pre.map(slim), post: sp.post.map(slim) },
    recTrades: rec.map((r) => ({ sym: r.sym, open: r.open, close: r.close, pnl: +r.pnl.toFixed(4), reason: r.reason, src: r.src, wfPick: r.wfPick })) });
  return J;
}

// ---- synthetic sanity ------------------------------------------------------------------------------------------------------------------
function stepSynthetic(L, o) {
  const S = { ...L.U, bars: Object.fromEntries(L.U.symbols.map((s, k) => [s, shuffleBars(L.U.bars[s], 9500 + k)])) }, XS = ctx6(S, L.Mk);
  const stocks = S.symbols.map((s) => ({ sym: s, p: XS.prep[s], ict: XS.ict[s], d: XS.D[s], tr: XS.T[s], bars: S.bars[s], mintick: S.meta[s]?.mintick ?? 0.01, liq: false, IX: L.Mk.IX, BR: L.Mk.BR, valid: (r) => !spansJump(XS.jumps, r) }));
  const J = {};
  o('## Synthetic-data sanity for each new mechanism (shuffled EGX100 bars, r9 shuffleBars seeds 9500+k; signals and random entries on the same shuffled bars; 20 random seeds; information)', '',
    '| Model | Trades | WR | Net/trade | Loss/trade | Random (same mechanism): WR | net/trade | loss/trade | Random seeds with net/trade ≥ model |', '|---|---|---|---|---|---|---|---|---|');
  for (const id of ['ONE', 'A01', 'B03', 'C02', 'C05', 'D02', 'E01']) {
    if (DROPPED.has(id)) continue;
    const rows = rec08(runAll12(stocks, knobsOf(id))), b = basic(rows);
    const rc = randomControl12(stocks, rows, YEARS.map((Y) => ({ Y, pick: id })), 20), ge = rc.seeds.filter((s) => s.netPT >= b.netPT).length;
    o(`| ${id} | ${fi(b.n)} | ${b.wr.toFixed(1)}% | ${sg(b.netPT, 2)}% | ${sg(b.lossPT, 2)}% | ${rc.wr.toFixed(1)}% | ${sg(rc.netPT, 2)}% | ${sg(rc.lossPT, 2)}% | ${ge}/20 |`);
    J[id] = { n: b.n, wr: b.wr, netPT: b.netPT, lossPT: b.lossPT, rnd: { wr: rc.wr, netPT: rc.netPT, lossPT: rc.lossPT, ge } };
  }
  o('', 'Breadth and EGX30 (E, D) still read the real market series (only the stock bars are shuffled). A look-ahead or fill bug would show as a model clearly beating its random control on noise.', '');
  return J;
}

// EXAM entry point (coordinator only): a concrete model vs ONE on the EXAM stocks. Never run by the researcher.
function stepExam(L, o, args) {
  if (!args['confirm-exam']) throw new Error('EXAM is run once by the coordinator: add --confirm-exam');
  const S = loadList(splitExtra(L.extraDir).exam, L.extraDir, L.dataDir), XS = ctx6(S, L.Mk), id = args.model || 'ONE';
  const st = S.symbols.map((x) => ({ sym: x, p: XS.prep[x], ict: XS.ict[x], d: XS.D[x], tr: XS.T[x], bars: S.bars[x], mintick: S.meta[x]?.mintick ?? 0.01, liq: true, IX: L.Mk.IX, BR: L.Mk.BR,
    valid: (r) => !spansJump(XS.jumps, r) && liquidAt(S.bars[x], r.openIdx) }));
  const b = metrics12(runAll12(st, ONE_K)), v = metrics12(runAll12(st, knobsOf(id)));
  o(`## EXAM (second look): ${id} vs ONE on ${S.symbols.length} stocks, real fills, liquid entries`, ''); tables(o, [['ONE', b], [id, v]]);
  return { b: slim(b), v: slim(v) };
}

async function main() {
  const args = parseArgs(), t0 = Date.now(), Lo = [], o = (...s) => Lo.push(...(s.length ? s : ['']));
  const step = args.step || 'parity', L = load12(args);
  const { runBook, DEF } = await import('./r7-f04.mjs'); let f4c = null; L.f04rows = () => (f4c ||= runBook(L.stocks, DEF, L.Mk).rows);
  o(`<!-- r12-one-loss.mjs --step ${args.exam ? 'exam' : step} | ${L.U.symbols.length} EGX100 + ${L.E.symbols.length} OPEN extra stocks | dropped: ${[...DROPPED].join(', ') || 'none'} -->`, '');
  const J = args.exam ? stepExam(L, o, args) : step === 'parity' ? stepParity(L, o) : step === 'phase-a' ? stepPhaseA(L, o) : step === 'log' ? stepLog(L, o) : step === 'wf' ? stepWf(L, o)
    : step === 'synthetic' ? stepSynthetic(L, o) : (() => { throw new Error('unknown --step'); })();
  o(`<!-- run time ${((Date.now() - t0) / 1000).toFixed(0)} s -->`);
  const text = Lo.join('\n');
  if (args.out) fs.writeFileSync(args.out, text + '\n');
  if (args.json) fs.writeFileSync(args.json, JSON.stringify(J, null, 1));
  process.stdout.write(text + '\n');
}
void quantile;
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) main();
