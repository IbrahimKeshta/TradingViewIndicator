// Round 11 "Smart Confluence's exit ideas on ONE's entries" (protocol docs/backtests/2026-12-13-r11-sc-exit-protocol.md, commit
// 4293401). Research only: Pine, ThndrX and the shipped model are not touched. EXAM stocks are never loaded by the researcher.
//
//   node tools/backtest/r11-sc-exit.mjs --data <egx-div> --extra <egx-div-extra> --step parity    [--out f.md] [--json f.json]
//   node tools/backtest/r11-sc-exit.mjs --data <egx-div> --extra <egx-div-extra> --step log       [--out f.md] [--json f.json]
//   node tools/backtest/r11-sc-exit.mjs --data <egx-div> --extra <egx-div-extra> --step wf        [--out f.md] [--json f.json]
//   node tools/backtest/r11-sc-exit.mjs --data <egx-div> --extra <egx-div-extra> --step synthetic [--out f.md] [--json f.json]
//   node tools/backtest/r11-sc-exit.mjs ... --exam --confirm-exam --model <id>   # coordinator only; never run by the researcher
//
// ---- Operational definitions, written and committed before any round-11 variant was run ------------------------------------------
// Universe, record, fills: rounds 6-10 unchanged (r6-f04.mjs / r9-stocks.mjs headers). EGX100 (not liquidity-filtered) + the 96
//   OPEN extras (point-in-time liquid entries, liquidAt); EGX30 / breadth from EGX100 / _EGX30.csv. Signal = ONE's (BO > PB > TR,
//   r9 signalAt, ATR/close >= 0.5%, volume). Entry at the next open e; slippage 0.1% EGX30 / 0.2% others per side; 0.30% commission;
//   pnl = 100 x (exitValue x (1 - slip) / (e x (1 + slip)) - 1) - commission (as ONE). A trade spanning an unadjusted restructuring,
//   or still open at the data end, is dropped. Record = trades with signal date 2008-01-01 .. 2026-12-31.
// Price levels. a = ATR14 (the repo ATR: 14-bar SMA of true range) at the SIGNAL bar (as ONE's stop). Gains are "on the close vs the
//   entry fill, after costs": net(c) = 100 x (c x (1 - slip) / (e x (1 + slip)) - 1) - commission. A % level x (trigger or floor) is
//   the price px(x) where net(px) = x, i.e. px(x) = e x (1 + slip) / (1 - slip) x (1 + (x + commission) / 100); so a "+1.5%" floor
//   that fills exactly at its level books +1.5% after costs (a net win, protocol). An ATR level m is the raw price e + m x a.
//   peak = the highest CLOSE from the entry bar's close onwards (bars i0+1 .. i, including the decision bar). Triggers compare peak.
// Exit components (protocol "Exit components"):
//   Entry stop  'atr' = close <= e - 3a (ONE); 'pct11' = close <= 0.89 e (SC). Stop distance sd (3a or 0.11 e) sets stopPct / R.
//   Lock L(a, f) once peak >= trigger, the stop rises to the floor (close-based, fills at the signal close). Rung units: % (px) or ATR.
//   Calm   a lock rung flagged calm applies on bar i only while EGX30 (as of bar i's date) closes <= 1.05 x its close 20 index bars
//          earlier (unmeasurable = not calm = the rung is off that bar; SC recomputes the floor every bar). A calm-rung exit reads
//          the index on the signal bar and fills at the NEXT open (protocol "Fills"); if a stock-level exit (stop, non-calm lock,
//          ladder, give-back) fires on the same bar, the stock exit's close fill is used.
//   Give-back G(t, g, k): once peak >= px(t), exit on a close < max(peak x (1 - g), peak - k x ATR14(i)) (ATR at the decision bar).
//          Applies to whatever is held (whole position, or the runner after the partial).
//   Ladder once peak >= px(50), the stop rises to px(20).
//   Cap    120 bars (exit at the close of bar i0 + 120, as ONE) or none.
//   Partial 'p3' = ONE's 1/3 at e + 3a when the high clears it by max(tick, 0.1%) (banked at e + 3a); runner of the other 2/3:
//          'sma' = ONE's SMA20 close exit from bar i0 + 4 after the target; 'none' = no SMA exit (G / stops only); 'smaG' = SMA20
//          exit only while peak < px(t), G after. 'none' partial = whole position, no SMA exit.
//   H lock (h) after the partial, from the bar after the target bar, the stop rises to e + h x a. In a no-partial structure the
//          same arming bar (high clears e + 3a, buffered) is used, without banking.
// Same-bar order (bar i > i0): (0) a pending next-open order fills at O[i]; (1) stock-level stop line = max(entry stop, triggered
//   non-calm lock floors, ladder floor, H lock) -> close <= line exits at the close; (2) give-back -> close exit; (3) calm-lock floors
//   (if calm at i): close <= floor -> next-open order, nothing else on the bar; (4) before the target: the target touch (bank 1/3;
//   no other leg that bar, as ONE) or, without a partial, the H-lock arming; (5) after the target, from bar i0 + 4: SMA20 runner;
//   (6) cap. With every component off and partial p3 / runner sma / stop atr / cap 120 the engine is ONE: it must equal round 6
//   run6(ONE_M, 'r6') trade for trade on the real data (checked at the start of every step; the run stops on any difference).
// Variants (protocol "Families"; G0 = G(20, 0.33, 13); SC% = L(2.75%, 1.5%) + L(8%, 3.25%)):
//   T01 SC-T: no partial, SC% with calm, G0, ladder, pct11 stop, no cap.  T02 = T01 with the 3-ATR stop.
//   L base: no partial, G0, ladder, atr stop, no cap. L01 lock (1 ATR -> +0.3%), L02 (2 ATR -> +1 ATR), L03 (3 ATR -> +1 ATR),
//     L04 (3 ATR -> +1.5 ATR), L05 (4 ATR -> +2 ATR), L06 SC% with calm (the same concrete model as T02; computed once, logged under
//     both ids), L07 SC% without calm.
//   P (ONE + SC runner; partial p3, atr stop): P01 runner G0 cap 120, P02 G0 no cap, P03 G0 + ladder cap 120, P04 G0 + ladder no cap,
//     P05 smaG (SMA20 until +20%, then G0) cap 120, P06 smaG no cap.
//   H (ONE + H lock): H01 h 0.5 cap 120, H02 1 / 120, H03 1.5 / 120, H04 0.5 / none, H05 1 / none, H06 1.5 / none.
//   K (per training window, on the best qualifying L = 'KL' and the best qualifying P = 'KP'): t 15, t 25, g 0.25, g 0.40, k 10,
//     k 16, one at a time (concrete id '<base>~t15' etc.); KL01..06 / KP01..06 in that order (12 slots; absent if no base qualifies).
//   C (per window; best qualifying L, P, H, K): pairs LP, LH, LK, PH, PK, HK and the full LPHK (7 slots; a slot exists only when
//     every family it uses has a qualifier). Merge: the structure (partial, runner, cap, ladder, stop, gb) comes from P if present,
//     else L, else H; L adds its lock rungs (and calm flag); H adds its H lock; K sets the give-back triple to K's (added as an
//     extra exit when the structure has none, e.g. HK). Concrete id = components joined by '&' in family order L, P, H, K.
//   Slots: T 2 + L 7 + P 6 + H 6 + K 12 + C 7 = 40 = the cap.
// Selection (per test year Y; training rows = the variant's trades CLOSED before Y-01-01, from 2001, combined universe; sized =
//   eqSim 1% risk / 10 slots / 1x, from 2001-01-01, mean of 20 same-day tie-order shuffles, r9 shuf seeds 9001..9020):
//   qualifies(v) if, vs ONE on the same window: median win >= |median loss|; WR >= ONE's - 3; entry-order streak <= ONE's; total
//   loss <= ONE's in size; sized DD >= ONE's - 2; AND robustness: v's sized CAGR > ONE's and every sweep neighbour's sized CAGR >
//   ONE's ("each knob's sweep neighbours ALSO beat ONE" read as: the variant and its neighbours). Neighbours: L01-L05 adjacent in
//   that order (lock height sweep); L06 <-> L07; P: the same runner with the other cap; H: adjacent h at the same cap; K: its base
//   (the default value of the swept knob); T and C: none (C's components already passed their own neighbours in that window).
//   Family best = the highest-scoring qualifying member. Pick = the highest-scoring qualifying slot (ties: earlier slot); none -> ONE.
// Record: r6 chain() (year Y takes pick(Y)'s trades opened in Y; a stock still busy with the previous record trade is skipped).
// Gate (record vs ONE's record, 2008-2026; sized = shuffle mean of 20 tie orders for both sides):
//   1 WR >= ONE - 3 (not waived);  2 median win >= |median loss| AND 0-2% share <= ONE + 5 pts;
//   3 total loss and average loser not worse than ONE's AND entry-order streak <= ONE's;
//   4 sized CAGR higher AND net >= ONE's AND net w/o top 5% of winners >= ONE's;
//   5 sized DD >= ONE's - 2 AND per-year sized DD (shuffle mean, trades opened that year, start 1.0) >= ONE's - 3 in >= 15 of 19 years;
//   6 controls: random entries (same stock-years as the record, each year's pick exits, 20 seeds 11001..11020; per-seed sized CAGR
//     with alphabetical ties) mean sized CAGR < PICK's AND mean net per trade < PICK's; equal-count removal (k = ceil(5% x the larger
//     trade count) best trades by pnl removed from both; shuffle-mean CAGR) does not flip a PICK lead; double costs (0.60% commission,
//     2x slippage, same picks): items 1-5 reported, a gate that fails only there is labelled cost-fragile;
//   7 robustness: every pick passed its neighbours in its own window (by construction; re-checked from the stored scores).
//   PASS = 1-7. PROMISING = 2 holds; 3 holds except that the streak may be ONE + 1; 7 holds; every missed item among 1, 4, 5, 6 is
//   missed by a small margin: 1 WR >= ONE - 4; 4 CAGR >= ONE - 1 with net and w/o top 5% met; 5 DD >= ONE - 4 and / or >= 13 years;
//   6 only the equal-count flip with a margin <= 1 pt CAGR. Else FAIL.
// Synthetic sanity (skeptic list): r9 shuffleBars on the EGX100 bars; ONE, T01, L03, P03, H02 vs a same-stock random control.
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
import { load, metrics, tables, slim, basic, rec08, simOf, shuf, signalAt, shuffleBars } from './r9-stocks.mjs';

export const CAP = 40;
export const COMM = 0.30;
export const G0 = Object.freeze({ t: 20, g: 0.33, k: 13 });
const SCP = Object.freeze([{ a: 2.75, au: 'pct', f: 1.5, fu: 'pct' }, { a: 8, au: 'pct', f: 3.25, fu: 'pct' }]);
const rung = (a, au, f, fu) => ({ a, au, f, fu });
// knobs: { partial 'p3'|'none', runner 'sma'|'none'|'smaG', stop 'atr'|'pct11', cap 120|null, locks [rung], calm bool, gb {t,g,k}|null,
//          ladder bool, hlock h|null }
export const ONE_K = Object.freeze({ partial: 'p3', runner: 'sma', stop: 'atr', cap: 120, locks: [], calm: false, gb: null, ladder: false, hlock: null });
const LB = { partial: 'none', runner: 'none', stop: 'atr', cap: null, locks: [], calm: false, gb: G0, ladder: true, hlock: null };
const PB = { ...ONE_K, runner: 'none', gb: G0 };
export const FIXED = {
  T01: { ...LB, stop: 'pct11', locks: SCP, calm: true },
  T02: { ...LB, locks: SCP, calm: true },
  L01: { ...LB, locks: [rung(1, 'atr', 0.3, 'pct')] },
  L02: { ...LB, locks: [rung(2, 'atr', 1, 'atr')] },
  L03: { ...LB, locks: [rung(3, 'atr', 1, 'atr')] },
  L04: { ...LB, locks: [rung(3, 'atr', 1.5, 'atr')] },
  L05: { ...LB, locks: [rung(4, 'atr', 2, 'atr')] },
  L06: { ...LB, locks: SCP, calm: true },
  L07: { ...LB, locks: SCP, calm: false },
  P01: { ...PB, cap: 120 }, P02: { ...PB, cap: null },
  P03: { ...PB, ladder: true, cap: 120 }, P04: { ...PB, ladder: true, cap: null },
  P05: { ...PB, runner: 'smaG', cap: 120 }, P06: { ...PB, runner: 'smaG', cap: null },
  H01: { ...ONE_K, hlock: 0.5 }, H02: { ...ONE_K, hlock: 1 }, H03: { ...ONE_K, hlock: 1.5 },
  H04: { ...ONE_K, hlock: 0.5, cap: null }, H05: { ...ONE_K, hlock: 1, cap: null }, H06: { ...ONE_K, hlock: 1.5, cap: null },
};
for (const k of Object.keys(FIXED)) FIXED[k] = Object.freeze(FIXED[k]);
export const FAMS = ['T', 'L', 'P', 'H'];
export const famIds = (f) => Object.keys(FIXED).filter((k) => k[0] === f);
export const KDELTA = ['t15', 't25', 'g25', 'g40', 'k10', 'k16'];
const applyDelta = (gb, d) => ({ ...gb, ...(d[0] === 't' ? { t: +d.slice(1) } : d[0] === 'g' ? { g: +d.slice(1) / 100 } : { k: +d.slice(1) }) });
export const CPAIRS = [['L', 'P'], ['L', 'H'], ['L', 'K'], ['P', 'H'], ['P', 'K'], ['H', 'K'], ['L', 'P', 'H', 'K']];
export const SLOTS = [...famIds('T'), ...famIds('L'), ...famIds('P'), ...famIds('H'), ...KDELTA.map((_, k) => `KL0${k + 1}`), ...KDELTA.map((_, k) => `KP0${k + 1}`),
  ...CPAIRS.map((_, k) => `C0${k + 1}`)];
if (SLOTS.length > CAP) throw new Error('variant cap exceeded');
export const NEIGH = {
  T01: [], T02: [], L01: ['L02'], L02: ['L01', 'L03'], L03: ['L02', 'L04'], L04: ['L03', 'L05'], L05: ['L04'], L06: ['L07'], L07: ['L06'],
  P01: ['P02'], P02: ['P01'], P03: ['P04'], P04: ['P03'], P05: ['P06'], P06: ['P05'],
  H01: ['H02'], H02: ['H01', 'H03'], H03: ['H02'], H04: ['H05'], H05: ['H04', 'H06'], H06: ['H05'],
};
// family of a concrete component: fixed id letter, or K for '<base>~<delta>'
export const famOfComp = (c) => (c.includes('~') ? 'K' : c[0]);
export function neighbours(id) {
  if (id === 'ONE' || id.includes('&')) return [];
  if (id.includes('~')) return [id.split('~')[0]];
  return NEIGH[id] || [];
}
// concrete id -> knobs: 'ONE' | fixed id | '<L or P id>~<delta>' | components joined by '&'
export function knobsOf(id) {
  if (id === 'ONE') return ONE_K;
  const comps = id.split('&');
  if (comps.length === 1) {
    const [b, d] = id.split('~'), base = FIXED[b];
    if (!base) throw new Error('unknown variant ' + id);
    if (!d) return base;
    if (!KDELTA.includes(d) || !base.gb) throw new Error('bad K variant ' + id);
    return Object.freeze({ ...base, gb: applyDelta(base.gb, d) });
  }
  const by = {}; for (const c of comps) { const f = famOfComp(c); if (by[f]) throw new Error('two components of one family ' + id); by[f] = c; }
  const sBase = by.P || by.L || by.H; if (!sBase) throw new Error('combo needs P, L or H ' + id);
  const k = { ...knobsOf(sBase) };
  if (by.L) { const l = knobsOf(by.L); k.locks = l.locks; k.calm = l.calm; }
  if (by.H) k.hlock = knobsOf(by.H).hlock;
  if (by.K) k.gb = knobsOf(by.K).gb;
  return Object.freeze(k);
}
export const comboId = (comps) => [...comps].sort((a, b) => 'LPHK'.indexOf(famOfComp(a)) - 'LPHK'.indexOf(famOfComp(b))).join('&');
export function describe(id) {
  const k = knobsOf(id), s = [];
  if (id === 'ONE') return 'ONE (1/3 at +3 ATR, SMA20 runner, 3-ATR stop, cap 120)';
  s.push(k.partial === 'p3' ? '1/3 at +3 ATR' : 'no partial');
  if (k.partial === 'p3') s.push(k.runner === 'sma' ? 'SMA20 runner' : k.runner === 'smaG' ? 'SMA20 until +' + (k.gb?.t ?? 20) + '%, then G' : 'no SMA20');
  if (k.locks.length) s.push('lock ' + k.locks.map((r) => `${r.a}${r.au === 'atr' ? ' ATR' : '%'}→+${r.f}${r.fu === 'atr' ? ' ATR' : '%'}`).join(', ') + (k.calm ? ' (calm only)' : ''));
  if (k.gb) s.push(`G(${k.gb.t}%, ${k.gb.g}, ${k.gb.k} ATR)`);
  if (k.ladder) s.push('ladder +50→+20%');
  if (k.hlock != null) s.push(`after target stop → +${k.hlock} ATR`);
  s.push(k.stop === 'pct11' ? '11% stop' : '3-ATR stop', k.cap ? 'cap 120' : 'no cap');
  return s.join('; ');
}
export const keyOfKnobs = (k) => JSON.stringify(k);

// ---- simulator ---------------------------------------------------------------------------------------------------------------------
// calm[i] = 1 if EGX30 (as of bar i's date) <= 1.05 x its close 20 index bars earlier
export function calmSeries(st) {
  if (st._calm) return st._calm;
  const p = st.p, n = p.C.length, out = new Uint8Array(n), IX = st.IX;
  if (IX) for (let i = 0; i < n; i++) { const k = asOf(IX.dates, p.bars[i].date); out[i] = k >= 20 && IX.c[k] <= 1.05 * IX.c[k - 20] ? 1 : 0; }
  st._calm = out; return out;
}
// exit of one trade entered at the open after signal bar i0 (e = that open, a = signal-bar ATR). null if still open at the end.
export function exitR11(p, d, calm, i0, e, a, kn, cost, buf) {
  const C = p.C, H = p.H, O = p.O, n = C.length, sma = d.st.sma20, atr = p.atr;
  const { slip, comm } = cost, kf = (1 + slip) / (1 - slip), px = (x) => e * kf * (1 + (x + comm) / 100);
  const lvl = (m, u) => (u === 'atr' ? e + m * a : px(m));
  const N = kn.cap == null ? Infinity : kn.cap, p3 = kn.partial === 'p3';
  const sd = kn.stop === 'pct11' ? 0.11 * e : 3 * a, stop0 = e - sd;
  const rungs = kn.locks.map((r) => ({ trig: lvl(r.a, r.au), fl: lvl(r.f, r.fu) }));
  const ladT = kn.ladder ? px(50) : Infinity, ladF = px(20), gbT = kn.gb ? px(kn.gb.t) : Infinity;
  const actLvl = e + 3 * a, actHit = buf(actLvl), hl = kn.hlock != null ? e + kn.hlock * a : -Infinity;
  let act = -1, banked = 0, held = 1, peak = -Infinity, pend = false;
  const out = (j, price, why) => ({ j, price, reason: p3 && act >= 0 ? 'Target, then ' + why : why, ...(p3 && act >= 0 ? { tBar: act } : {}), sd });
  for (let i = i0 + 1; i < n; i++) {
    if (pend) return out(i, banked + held * O[i], 'Lock (calm, next open)');
    if (C[i] > peak) peak = C[i];
    // (1) stock-level stop line
    let S = stop0, why = 'Stop';
    if (!kn.calm) for (const r of rungs) if (peak >= r.trig && r.fl > S) { S = r.fl; why = 'Lock'; }
    if (peak >= ladT && ladF > S) { S = ladF; why = 'Ladder'; }
    if (act >= 0 && i > act && hl > S) { S = hl; why = 'Lock'; }
    if (C[i] <= S) return out(i, banked + held * C[i], why);
    // (2) give-back
    if (peak >= gbT && C[i] < Math.max(peak * (1 - kn.gb.g), peak - kn.gb.k * atr[i])) return out(i, banked + held * C[i], 'GiveBack');
    // (3) calm-only lock rungs: next-open order
    if (kn.calm && calm[i]) { let F = -Infinity; for (const r of rungs) if (peak >= r.trig && r.fl > F) F = r.fl; if (C[i] <= F) { pend = true; continue; } }
    // (4) target / arming
    if (act < 0) {
      if (H[i] >= actHit) {
        act = i;
        if (p3) { banked = actLvl / 3; held = 2 / 3; if (i === i0 + N) return out(i, banked + held * C[i], 'Time'); continue; }
      }
      if (i === i0 + N) return out(i, banked + held * C[i], 'Time');
      continue;
    }
    // (5) SMA20 runner after the target
    if (p3 && i > i0 + 3 && sma[i] && (kn.runner === 'sma' || (kn.runner === 'smaG' && peak < gbT))) return out(i, banked + held * C[i], 'Trail');
    // (6) cap
    if (i === i0 + N) return out(i, banked + held * C[i], 'Time');
  }
  return null;
}
// one stock, sequential (busy until the exit fill bar). opt.cand: Map(i -> src) replaces the signal scan (random control).
// opt.cost: { comm, slipMul }. Returns every simulated trade (validity filtering by runAll11).
export function simStock11(st, kn, opt = {}) {
  const p = st.p, C = p.C, n = C.length, rows = [], tick = st.mintick ?? 0.01, buf = (x) => x + Math.max(tick, 0.001 * x);
  const comm = opt.cost?.comm ?? COMM, slip = (slipFor(st.sym) / 100) * (opt.cost?.slipMul ?? 1), calm = calmSeries(st), cost = { comm, slip };
  let busy = -1;
  for (let i = 260; i < n - 2; i++) {
    if (i <= busy) continue;
    const src = opt.cand ? (opt.cand.has(i) && barOk(p, i) ? opt.cand.get(i) : null) : signalAt(p, st.ict, i);
    if (!src) continue;
    const a = p.atr[i], e = p.O[i + 1], x = exitR11(p, st.d, calm, i, e, a, kn, cost, buf);
    if (!x) continue;
    busy = x.j;
    const pnl = 100 * ((x.price * (1 - slip)) / (e * (1 + slip)) - 1) - comm, stopPct = 100 * x.sd / e;
    rows.push({ sym: st.sym, open: p.bars[i].date, close: p.bars[x.j].date, t: p.bars[i].time, pnl, R: pnl / stopPct, stopPct, bars: x.j - i, src,
      reason: x.reason, targetHit: x.tBar !== undefined, openIdx: i, closeIdx: x.j });
  }
  return rows;
}
export function runAll11(stocks, kn, opt = {}) {
  const out = [];
  for (const st of stocks) {
    const c = opt.candOf ? opt.candOf(st) : undefined; if (opt.candOf && !c) continue;
    for (const r of simStock11(st, kn, { cand: c, cost: opt.cost })) if (st.valid(r)) out.push(r);
  }
  return out;
}

// ---- selection ----------------------------------------------------------------------------------------------------------------------
const median = (a) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export function wstats(rows, from) {
  const b = basic(rows), W = rows.filter((r) => r.pnl > 0).map((r) => r.pnl), L = rows.filter((r) => r.pnl <= 0).map((r) => r.pnl), sh = rows.length ? shuf(rows, from) : { cagr: 0, dd: 0 };
  return { n: b.n, wr: b.wr, loss: b.loss, net: b.net, medWin: median(W), medLoss: median(L), streak: streakAt(rows).n, cagr: sh.cagr, dd: sh.dd };
}
// trainOf(id) -> training rows; from = sized-sim start. Returns the window's pick and every slot's score.
export function selectWin(trainOf, from) {
  const cache = new Map();
  const sc = (id) => { if (!cache.has(id)) cache.set(id, { id, ...wstats(trainOf(id), from) }); return cache.get(id); };
  const one = sc('ONE');
  const own = (s) => s.n > 0 && s.medWin >= Math.abs(s.medLoss) && s.wr >= one.wr - 3 && s.streak <= one.streak && s.loss >= one.loss && s.dd >= one.dd - 2;
  const beat = (s) => s.n > 0 && s.cagr > one.cagr;
  const judge = (slot, id) => {
    const s = sc(id), nb = neighbours(id).map((x) => ({ id: x, ok: beat(sc(x)) })), why = [];
    if (!(s.medWin >= Math.abs(s.medLoss))) why.push('size'); if (!(s.wr >= one.wr - 3)) why.push('WR'); if (!(s.streak <= one.streak)) why.push('streak');
    if (!(s.loss >= one.loss)) why.push('loss'); if (!(s.dd >= one.dd - 2)) why.push('DD'); if (!beat(s)) why.push('CAGR'); if (!nb.every((x) => x.ok)) why.push('nb');
    return { slot, ...s, nb, qualifies: own(s) && beat(s) && nb.every((x) => x.ok), why };
  };
  const scores = [];
  for (const f of FAMS) for (const id of famIds(f)) scores.push(judge(id, id));
  const best = (arr) => arr.filter((s) => s.qualifies).reduce((x, s) => (!x || s.cagr > x.cagr ? s : x), null);
  const bL = best(scores.filter((s) => s.slot[0] === 'L')), bP = best(scores.filter((s) => s.slot[0] === 'P')), bH = best(scores.filter((s) => s.slot[0] === 'H'));
  const kS = [];
  if (bL) KDELTA.forEach((d, k) => kS.push(judge(`KL0${k + 1}`, `${bL.id}~${d}`)));
  if (bP) KDELTA.forEach((d, k) => kS.push(judge(`KP0${k + 1}`, `${bP.id}~${d}`)));
  scores.push(...kS);
  const bK = best(kS), fb = { L: bL?.id ?? null, P: bP?.id ?? null, H: bH?.id ?? null, K: bK?.id ?? null };
  CPAIRS.forEach((fs_, k) => { if (fs_.every((f) => fb[f])) scores.push(judge(`C0${k + 1}`, comboId(fs_.map((f) => fb[f])))); });
  const top = best(scores);
  return { one, scores, famBest: fb, pickSlot: top ? top.slot : 'ONE', pick: top ? top.id : 'ONE', fallback: !top };
}
export const selectYear11 = (Y, rowsOf) => ({ Y, ...selectWin((id) => trainRows(rowsOf(id), Y), TRAIN_FROM) });

// ---- record, controls, gate -----------------------------------------------------------------------------------------------------------
export function yearly11(rows) {
  const o = {};
  for (const Y of YEARS) { const a = rows.filter((r) => +r.open.slice(0, 4) === Y), s = a.length ? shuf(a, `${Y}-01-01`) : { cagr: 0, dd: 0 }, d = simOf(a, `${Y}-01-01`);
    o[Y] = { n: a.length, dd: s.dd, ret: 100 * (d.final - 1), net: a.reduce((x, r) => x + r.pnl, 0), wr: a.length ? 100 * a.filter((r) => r.pnl > 0).length / a.length : 0 }; }
  return o;
}
export function equalCount11(pick, one, from = WF_FROM) {
  const k = Math.ceil(0.05 * Math.max(pick.length, one.length));
  const drop = (rows) => { const cut = new Set([...rows].sort((a, b) => b.pnl - a.pnl).slice(0, k)); return rows.filter((r) => !cut.has(r)); };
  const p0 = shuf(pick, from).cagr, o0 = shuf(one, from).cagr, pk = drop(pick), ok = drop(one), p1 = shuf(pk, from).cagr, o1 = shuf(ok, from).cagr;
  const lead0 = p0 > o0, lead1 = p1 > o1;
  return { k, pick0: p0, one0: o0, pickK: p1, oneK: o1, netPickK: basic(pk).net, netOneK: basic(ok).net, lead0, lead1, ok: !(lead0 && !lead1), margin: o1 - p1 };
}
// random bars in the record's stock-years (r7 style): Map(stock -> Map(i -> 'RND'))
export function randomCand11(stocks, rec, seed) {
  const r = rng(seed), need = new Map(), bySym = new Map(stocks.map((s) => [s.sym, s])), out = new Map();
  for (const t of rec) { const key = t.sym + '|' + t.open.slice(0, 4); need.set(key, (need.get(key) || 0) + 1); }
  for (const [key, n] of [...need.entries()].sort()) {
    const [sym, ys] = key.split('|'), st = bySym.get(sym), p = st.p, el = [];
    for (let i = 260; i < p.C.length - 2; i++) if (p.bars[i].date.startsWith(ys) && barOk(p, i) && (!st.liq || liquidAt(st.bars, i))) el.push(i);
    if (!out.has(st)) out.set(st, new Map());
    for (let m = 0; m < n && el.length; m++) { const j = Math.floor(r() * el.length); out.get(st).set(el[j], 'RND'); el.splice(j, 1); }
  }
  return out;
}
export function randomControl11(stocks, rec, picks, seeds = 20) {
  const res = [];
  for (let s = 1; s <= seeds; s++) {
    const RC = randomCand11(stocks, rec, 11000 + s), cache = new Map();
    const rowsOf = (id) => { if (!cache.has(id)) cache.set(id, runAll11(stocks, knobsOf(id), { candOf: (st) => RC.get(st) })); return cache.get(id); };
    const rr = chain(picks.map((p) => ({ Y: p.Y, pick: p.pick })), rowsOf), b = basic(rr), sm = simOf(rr, WF_FROM);
    res.push({ seed: 11000 + s, n: b.n, net: b.net, netPT: b.netPT, wr: b.wr, cagr: sm.cagr, dd: sm.dd });
  }
  const mean = (k) => res.reduce((a, x) => a + x[k], 0) / res.length;
  return { seeds: res, n: mean('n'), net: mean('net'), netPT: mean('netPT'), wr: mean('wr'), cagr: mean('cagr'), dd: mean('dd') };
}
export const RULES11 = { g1: '1 WR ≥ ONE−3', g2: '2 med win ≥ |med loss|, 0–2% ≤ ONE+5', g3: '3 loss, avg loser, streak', g4: '4 CAGR ↑, net, w/o top 5%', g5: '5 DD ≤ ONE+2, ≥15/19 yrs', g6: '6 controls', g7: '7 robust' };
// b, v: metrics() of ONE and PICK records (shf = shuffle means); yb, yv: yearly11; rnd / eq may be null (double-cost check: items 1-5)
export function gate11(b, v, yb, yv, rnd, eq, robustOk) {
  const yearsOk = YEARS.filter((Y) => yv[Y].dd >= yb[Y].dd - 3).length;
  const g = {
    g1: v.wr >= b.wr - 3,
    g2: v.medWin >= Math.abs(v.medLoss) && v.share02 <= b.share02 + 5,
    g3: v.loss >= b.loss && v.avgLoss >= b.avgLoss && v.streakE <= b.streakE,
    g4: v.shf.cagr > b.shf.cagr && v.net >= b.net && v.top5 >= b.top5,
    g5: v.shf.dd >= b.shf.dd - 2 && yearsOk >= 15,
    g6: rnd && eq ? rnd.cagr < v.shf.cagr && rnd.netPT < v.netPT && eq.ok : null,
    g7: !!robustOk,
    yearsOk,
  };
  const s3 = g.g3 || (v.loss >= b.loss && v.avgLoss >= b.avgLoss && v.streakE <= b.streakE + 1);
  const s1 = g.g1 || v.wr >= b.wr - 4;
  const s4 = g.g4 || (v.shf.cagr >= b.shf.cagr - 1 && v.net >= b.net && v.top5 >= b.top5);
  const s5 = g.g5 || (v.shf.dd >= b.shf.dd - 4 && yearsOk >= 13);
  const s6 = g.g6 === null || g.g6 || (rnd.cagr < v.shf.cagr && rnd.netPT < v.netPT && !eq.ok && eq.margin <= 1);
  const keys = ['g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7'].filter((k) => g[k] !== null);
  g.verdict = keys.every((k) => g[k]) ? 'PASS' : g.g2 && s3 && g.g7 && s1 && s4 && s5 && s6 ? 'PROMISING' : 'FAIL';
  g.miss = keys.filter((k) => !g[k]);
  return g;
}

// ---- formatting ---------------------------------------------------------------------------------------------------------------------
const fi = (x) => Math.round(x).toLocaleString('en-US');
const sg = (x, d = 0) => (!Number.isFinite(x) ? '—' : (x >= 0 ? '+' : '−') + (d ? Math.abs(x).toFixed(d) : fi(Math.abs(x))));
const yn = (x) => (x === null ? '—' : x ? '✅' : '❌');

// ---- steps ----------------------------------------------------------------------------------------------------------------------------
function rowsFactory(L, cost = null) {
  const cache = new Map(), byKey = new Map();
  const rowsOf = (id) => {
    if (!cache.has(id)) {
      const kn = knobsOf(id), key = keyOfKnobs(kn);
      if (!byKey.has(key)) byKey.set(key, runAll11(L.stocks, kn, { cost }));
      cache.set(id, byKey.get(key));
    }
    return cache.get(id);
  };
  return { rowsOf, computed: () => byKey.size, ids: () => [...cache.keys()] };
}
function checkParity(L, rowsOf, o) {
  const one6 = [...run6(L.U, L.X, ONE_M, 'r6'), ...run6(L.E, L.XE, ONE_M, 'r6', true)], mine = rowsOf('ONE'), dif = parity(one6, mine);
  o(`- Parity: r11 engine at the base setting (ONE knobs) ${fi(mine.length)} trades vs round-6 run6(ONE_M, 'r6') ${fi(one6.length)} trades (EGX100 + 96 OPEN extras, all years): ${dif} differ: **${dif ? 'DIFFERENT' : 'identical'}**.`);
  if (dif) throw new Error('ONE parity failed');
  const one = metrics(rec08(mine), WF_FROM);
  o('- Rounds 6–10 published (2008–2026 record, real fills): ONE 4,263 trades, net +21,522%, total loss −22,814%, sized 14.7% / −31.1% (alphabetical ties); r9/r10 shuffle mean DD −36.9%.',
    `- Here: ONE ${fi(one.n)} trades, WR ${one.wr.toFixed(1)}%, net ${sg(one.net)}%, total loss ${sg(one.loss)}%, entry-order streak ${one.streakE}, exit-order streak ${one.streakX}, sized ${one.sim.cagr.toFixed(1)}% / ${one.sim.dd.toFixed(1)}% (alphabetical ties), shuffle mean ${one.shf.cagr.toFixed(1)}% / ${one.shf.dd.toFixed(1)}%.`, '');
  return { n6: one6.length, n: mine.length, dif, one: slim(one) };
}
const RECW = (rowsOf, id) => rec08(rowsOf(id));
function stepParity(L, o) { const { rowsOf } = rowsFactory(L); o('## Parity and baseline reproduction', ''); return checkParity(L, rowsOf, o); }

// whole-record selection (hindsight; information): the same rule on the 2008–2026 rows
function wholeSel(rowsOf) { return selectWin((id) => RECW(rowsOf, id), WF_FROM); }

function stepLog(L, o) {
  const { rowsOf, computed } = rowsFactory(L), J = { variants: {} };
  o('## 1. Parity and baseline reproduction', ''); J.parity = checkParity(L, rowsOf, o);
  const W = wholeSel(rowsOf);
  const ids = ['ONE', ...Object.keys(FIXED)];
  for (const s of W.scores) if (!ids.includes(s.id)) ids.push(s.id);
  // Information only, added AFTER the first log run was read (no rule, slot or selection change): when a family has no qualifier on
  // the whole window, K and C are still logged on the family's highest-scoring member (sized CAGR, shuffle mean), marked '*'.
  const infoLab = new Map(), sc0 = new Map(W.scores.map((s) => [s.id, s]));
  const topOf = (f) => W.famBest[f] ?? W.scores.filter((s) => s.slot[0] === f && /^[LPH]\d/.test(s.slot)).reduce((x, s) => (!x || s.cagr > x.cagr ? s : x), null)?.id;
  const ib = { L: topOf('L'), P: topOf('P'), H: topOf('H') };
  const kInfo = [];
  for (const [f, tag] of [['L', 'KL'], ['P', 'KP']]) if (!W.famBest[f] && ib[f]) KDELTA.forEach((d, k) => { const id = `${ib[f]}~${d}`; kInfo.push(id); infoLab.set(id, `${tag}0${k + 1}*`); });
  const kStats = kInfo.map((id) => ({ id, ...wstats(RECW(rowsOf, id), WF_FROM) }));
  ib.K = W.famBest.K ?? kStats.reduce((x, s) => (!x || s.cagr > x.cagr ? s : x), null)?.id;
  if (!(W.famBest.L && W.famBest.P && W.famBest.H && W.famBest.K)) CPAIRS.forEach((fs_, k) => { if (fs_.every((f) => ib[f])) { const id = comboId(fs_.map((f) => ib[f])); if (!infoLab.has(id)) infoLab.set(id, `C0${k + 1}*`); } });
  for (const id of infoLab.keys()) if (!ids.includes(id)) ids.push(id);
  void sc0;
  const lab = (id) => { if (infoLab.has(id)) return `${infoLab.get(id)} (${id})`; const s = W.scores.filter((x) => x.id === id).map((x) => x.slot); return (s.length ? s.join('/') : id) + (s.length && s[0] !== id ? ` (${id})` : ''); };
  const M = {}; for (const id of ids) M[id] = metrics(RECW(rowsOf, id), WF_FROM);
  o('## 2. Whole-record log of every variant run (2008–2026, EGX100 + 96 OPEN extras, real fills; hindsight, information — the walk-forward never reads this)', '',
    `K and C slots here use each family's best on this whole window by the round's selection rule (hindsight): L → ${W.famBest.L ?? 'none'}, P → ${W.famBest.P ?? 'none'}, H → ${W.famBest.H ?? 'none'}, K → ${W.famBest.K ?? 'none'}. ` +
    `Q = meets the selection rule on the whole window (median win ≥ |median loss|, WR ≥ ONE − 3, entry streak ≤ ONE, total loss ≤ ONE, sized DD ≤ ONE + 2, sized CAGR and every neighbour's > ONE). 🟢/🔴 vs ONE (first row). T02 and L06 are the same concrete model. Rows marked * (added after the first log run was read; information only): no member of that family qualifies on the whole window, so K and C are shown on the highest-scoring member (L → ${ib.L ?? '—'}, P → ${ib.P ?? '—'}, H → ${ib.H ?? '—'}, K → ${ib.K ?? '—'}).`, '');
  const q = new Map(W.scores.map((s) => [s.id, s]));
  tables(o, ids.map((id) => [`${lab(id)}${q.get(id)?.qualifies ? ' Q' : ''}`, M[id]]));
  o('Why each slot misses the selection rule on the whole window: ' + W.scores.map((s) => `${s.slot} ${s.qualifies ? 'Q' : s.why.join('+')}`).join('; ') + '.', '');
  o('Variant definitions: ' + ids.map((id) => `${lab(id)} = ${describe(id)}`).join('; ') + '.', '');
  // win-size audit by family
  o('## 3. Win-size audit by family (whole record; information)', '', '| Family | Variants | Median win (range) | |Median loss| (range) | Variants with med win ≥ |med loss| | Payoff (range) | 0–2% wins (range) | WR (range) |', '|---|---|---|---|---|---|---|---|');
  const famOf = (id) => (id === 'ONE' ? 'ONE' : id.includes('&') ? 'C' : id.includes('~') ? 'K' : id[0]);
  const rg = (a, f, d = 1) => `${Math.min(...a.map(f)).toFixed(d)} … ${Math.max(...a.map(f)).toFixed(d)}`;
  for (const f of ['ONE', 'T', 'L', 'P', 'H', 'K', 'C']) {
    const a = ids.filter((id) => famOf(id) === f).map((id) => M[id]); if (!a.length) continue;
    o(`| ${f} | ${a.length} | ${rg(a, (m) => m.medWin, 2)}% | ${rg(a, (m) => Math.abs(m.medLoss), 2)}% | ${a.filter((m) => m.medWin >= Math.abs(m.medLoss)).length}/${a.length} | ${rg(a, (m) => m.payoff, 2)} | ${rg(a, (m) => m.share02)}% | ${rg(a, (m) => m.wr)}% |`);
  }
  o('');
  o('## 4. Exit reasons (whole record; information)', '');
  for (const id of ids) { const r = RECW(rowsOf, id), mix = r.reduce((a, x) => ((a[x.reason] = (a[x.reason] || 0) + 1), a), {}); o(`- ${lab(id)}: ${Object.entries(mix).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join('; ')}.`); }
  o('', `Concrete models simulated in this step: ${computed()} (distinct knob sets).`, '');
  J.whole = Object.fromEntries(ids.map((id) => [id, { label: lab(id), describe: describe(id), m: slim(M[id]), q: !!q.get(id)?.qualifies }]));
  J.wholeSel = { famBest: W.famBest, pick: W.pick, scores: W.scores.map((s) => ({ slot: s.slot, id: s.id, q: s.qualifies, why: s.why, cagr: s.cagr, dd: s.dd, wr: s.wr, loss: s.loss, streak: s.streak })) };
  return J;
}

function stepWf(L, o) {
  const F = rowsFactory(L), { rowsOf } = F, J = {}, extSet = new Set(L.E.symbols);
  o('## 1. Parity and baseline reproduction', ''); J.parity = checkParity(L, rowsOf, o);
  const picks = YEARS.map((Y) => selectYear11(Y, rowsOf));
  const rec = chain(picks.map((p) => ({ Y: p.Y, pick: p.pick })), rowsOf), oneR = RECW(rowsOf, 'ONE');
  const mb = metrics(oneR, WF_FROM), mv = metrics(rec, WF_FROM), yb = yearly11(oneR), yv = yearly11(rec);
  const refs = { 'SC-T (T01)': metrics(RECW(rowsOf, 'T01'), WF_FROM) };
  // F-04L reference row (round 7 engine)
  let f4 = null; try { f4 = metrics(rec08(L.f04rows()), WF_FROM); } catch { f4 = null; }
  const robustOk = picks.every((p) => p.fallback || p.scores.find((s) => s.slot === p.pickSlot)?.nb.every((x) => x.ok));
  const eq = equalCount11(rec, oneR), rnd = randomControl11(L.stocks, rec, picks, 20);
  const g = gate11(mb, mv, yb, yv, rnd, eq, robustOk);
  // double costs
  const D = rowsFactory(L, { comm: 0.60, slipMul: 2 }), recD = chain(picks.map((p) => ({ Y: p.Y, pick: p.pick })), D.rowsOf), oneD = RECW(D.rowsOf, 'ONE');
  const mbD = metrics(oneD, WF_FROM), mvD = metrics(recD, WF_FROM), gD = gate11(mbD, mvD, yearly11(oneD), yearly11(recD), null, null, robustOk);
  o('## 2. Walk-forward picks (each from trades CLOSED before the test year; real fills; combined universe; sized = shuffle mean of 20 tie orders, from 2001)', '',
    '| Test year | ONE train WR / streak / loss / DD / CAGR | Family bests (L P H K) | Pick (slot → model) | Pick train WR / med win / med loss / streak / loss / DD / CAGR | Qualifying slots |', '|---|---|---|---|---|---|');
  for (const pk of picks) {
    const ps = pk.scores.find((s) => s.slot === pk.pickSlot), B = pk.one;
    o(`| ${pk.Y} | ${B.wr.toFixed(1)}% / ${B.streak} / ${sg(B.loss)}% / ${B.dd.toFixed(1)}% / ${B.cagr.toFixed(1)}% | ${['L', 'P', 'H', 'K'].map((f) => pk.famBest[f] || '—').join(' ')} | ${pk.fallback ? 'none qualifies → ONE' : `${pk.pickSlot} → ${pk.pick}`} | ${ps ? `${ps.wr.toFixed(1)}% / ${sg(ps.medWin, 2)}% / ${sg(ps.medLoss, 2)}% / ${ps.streak} / ${sg(ps.loss)}% / ${ps.dd.toFixed(1)}% / ${ps.cagr.toFixed(1)}%` : '—'} | ${pk.scores.filter((s) => s.qualifies).length} / ${pk.scores.length} |`);
  }
  const fb = picks.filter((p) => p.fallback).length;
  o('', `Fallback years (nothing qualifies → ONE): ${fb} of 19${fb ? ` (${picks.filter((p) => p.fallback).map((p) => p.Y).join(', ')})` : ''}.`, '');
  o('Why the fixed slots fail per year (count of T/L/P/H slots missing each rule: size, WR, streak, loss, DD, CAGR, neighbours): ' + picks.map((pk) => {
    const fx = pk.scores.filter((s) => /^[TLPH]\d/.test(s.slot)), c = (w) => fx.filter((s) => s.why.includes(w)).length;
    return `${pk.Y} ${['size', 'WR', 'streak', 'loss', 'DD', 'CAGR', 'nb'].map(c).join('/')}`;
  }).join('; ') + ` (of ${Object.keys(FIXED).length}).`, '');
  o('## 3. Per-year table (sized: 1% risk, 10 slots, 1×; each year starts at 1.0; DD = shuffle mean of 20 tie orders; trades opened that year)', '',
    '| Year | ONE ret / DD | PICK ret / DD | PICK DD ≥ ONE − 3? | ONE trades / WR | PICK trades / WR / net | Pick |', '|---|---|---|---|---|---|---|');
  for (const Y of YEARS) o(`| ${Y} | ${sg(yb[Y].ret, 1)}% / ${yb[Y].dd.toFixed(1)}% | ${sg(yv[Y].ret, 1)}% / ${yv[Y].dd.toFixed(1)}% | ${yn(yv[Y].dd >= yb[Y].dd - 3)} | ${yb[Y].n} / ${yb[Y].wr.toFixed(1)}% | ${yv[Y].n} / ${yv[Y].wr.toFixed(1)}% / ${sg(yv[Y].net)}% | ${picks.find((p) => p.Y === Y).pick} |`);
  o('', '## 4. Full metrics (ONE = One Position record; PICK = walk-forward record; F-04L and SC-T = reference rows, no selection)', '');
  const setsDef = [['A. Whole record, 2008–2026 (the gate set)', () => true, WF_FROM], ['B. Opened 2020 or later', (r) => r.open >= CUT, CUT], ['C. Extra stocks only (96 OPEN, liquid)', (r) => extSet.has(r.sym), WF_FROM], ['D. EGX100 only', (r) => !extSet.has(r.sym), WF_FROM]];
  J.sets = {};
  const t01 = RECW(rowsOf, 'T01'), f4r = f4 ? rec08(L.f04rows()) : null;
  for (const [name, f, from] of setsDef) {
    const list = [['ONE', metrics(oneR.filter(f), from)], ['PICK', metrics(rec.filter(f), from)]];
    if (f4r) list.push(['F-04L', metrics(f4r.filter(f), from)]);
    list.push(['SC-T', metrics(t01.filter(f), from)]);
    o(`### ${name}`, ''); tables(o, list);
    J.sets[name] = Object.fromEntries(list.map(([k, m]) => [k, slim(m)]));
  }
  o('## 5. Controls', '',
    `- Random entries (same stock-years as the record, each year's pick exits, 20 seeds): mean ${fi(rnd.n)} trades, WR ${rnd.wr.toFixed(1)}%, net/trade ${sg(rnd.netPT, 2)}%, sized ${rnd.cagr.toFixed(2)}% / ${rnd.dd.toFixed(1)}% (seed range CAGR ${Math.min(...rnd.seeds.map((s) => s.cagr)).toFixed(2)}…${Math.max(...rnd.seeds.map((s) => s.cagr)).toFixed(2)}%, net/trade ${sg(Math.min(...rnd.seeds.map((s) => s.netPT)), 2)}…${sg(Math.max(...rnd.seeds.map((s) => s.netPT)), 2)}%) vs PICK sized ${mv.shf.cagr.toFixed(2)}% (shuffle mean), net/trade ${sg(mv.netPT, 2)}%: **${rnd.cagr < mv.shf.cagr && rnd.netPT < mv.netPT ? 'PICK earns more' : 'random ≥ PICK'}**.`,
    `- Equal-count top-trade removal (k = ${eq.k} best trades by pnl from each; shuffle-mean CAGR): all trades PICK ${eq.pick0.toFixed(2)}% vs ONE ${eq.one0.toFixed(2)}%; after removal ${eq.pickK.toFixed(2)}% vs ${eq.oneK.toFixed(2)}% (net ${sg(eq.netPickK)}% vs ${sg(eq.netOneK)}%). Lead ${eq.lead0 ? 'PICK' : 'ONE'} → ${eq.lead1 ? 'PICK' : 'ONE'}: **${eq.ok ? 'not flipped' : 'FLIPPED'}**.`,
    `- Double costs (0.60% commission, 2× slippage, same picks): ONE ${fi(mbD.n)} trades, WR ${mbD.wr.toFixed(1)}%, net ${sg(mbD.net)}%, sized ${mbD.shf.cagr.toFixed(2)}% / ${mbD.shf.dd.toFixed(1)}%; PICK ${fi(mvD.n)} trades, WR ${mvD.wr.toFixed(1)}%, net ${sg(mvD.net)}%, sized ${mvD.shf.cagr.toFixed(2)}% / ${mvD.shf.dd.toFixed(1)}%. Items 1–5 at double costs: ${['g1', 'g2', 'g3', 'g4', 'g5'].map((k) => `${k} ${yn(gD[k])}`).join(', ')} (years ok ${gD.yearsOk}/19).`,
    `- Tie-order shuffle (20 seeds): PICK sized CAGR ${mv.shf.cagrMin.toFixed(1)}…${mv.shf.cagrMax.toFixed(1)}% (mean ${mv.shf.cagr.toFixed(2)}), DD ${mv.shf.ddMin.toFixed(1)}…${mv.shf.ddMax.toFixed(1)}% (mean ${mv.shf.dd.toFixed(2)}); ONE CAGR ${mb.shf.cagrMin.toFixed(1)}…${mb.shf.cagrMax.toFixed(1)}% (mean ${mb.shf.cagr.toFixed(2)}), DD ${mb.shf.ddMin.toFixed(1)}…${mb.shf.ddMax.toFixed(1)}% (mean ${mb.shf.dd.toFixed(2)}).`, '');
  // plateau: every picked concrete model and its neighbours on the whole record (information)
  const used = [...new Set(picks.filter((p) => !p.fallback).map((p) => p.pick))];
  o('## 6. Plateau: each picked model and its sweep neighbours on the whole record (information; selection used only the training windows)', '');
  J.plateau = {};
  for (const id of used) {
    const comps = id.split('&'), nbIds = [...new Set(comps.flatMap((c) => neighbours(c)))].filter((x) => x !== id);
    const list = [['ONE', mb], [id, metrics(RECW(rowsOf, id), WF_FROM)], ...nbIds.map((x) => [`${x} (nb)`, metrics(RECW(rowsOf, x), WF_FROM)])];
    o(`### ${id} — ${describe(id)}`, ''); tables(o, list);
    J.plateau[id] = Object.fromEntries(list.map(([k, m]) => [k, slim(m)]));
  }
  if (!used.length) o('No year picked a variant; nothing to show.', '');
  o('## 7. Gate (PICK record vs ONE record, real fills, 2008–2026)', '', `| ${Object.values(RULES11).join(' | ')} | Years ok | Verdict |`, '|' + '---|'.repeat(9));
  o(`| ${['g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7'].map((k) => yn(g[k])).join(' | ')} | ${g.yearsOk}/19 | **${g.verdict}** |`, '');
  o(`Gate inputs: WR ${mv.wr.toFixed(2)}% vs ONE ${mb.wr.toFixed(2)}% (floor ${(mb.wr - 3).toFixed(2)}%); median win ${sg(mv.medWin, 2)}% vs median loss ${sg(mv.medLoss, 2)}%; 0–2% wins ${mv.share02.toFixed(1)}% vs ONE ${mb.share02.toFixed(1)}% (limit ${(mb.share02 + 5).toFixed(1)}%); total loss ${sg(mv.loss)}% vs ${sg(mb.loss)}%; avg loser ${sg(mv.avgLoss, 2)}% vs ${sg(mb.avgLoss, 2)}%; entry-order streak ${mv.streakE} vs ${mb.streakE} (exit order ${mv.streakX} vs ${mb.streakX}); sized CAGR ${mv.shf.cagr.toFixed(2)}% vs ${mb.shf.cagr.toFixed(2)}%; net ${sg(mv.net)}% vs ${sg(mb.net)}%; net w/o top 5% ${sg(mv.top5)}% vs ${sg(mb.top5)}%; sized DD ${mv.shf.dd.toFixed(2)}% vs ${mb.shf.dd.toFixed(2)}% (limit ${(mb.shf.dd - 2).toFixed(2)}%); years ok ${g.yearsOk}/19; robustness ${robustOk ? 'every pick passed its neighbours in its window' : 'NOT every pick passed'}.`, '');
  const sa = streakAt(rec), sb = streakAt(oneR), xa = streakExit(rec), xb = streakExit(oneR);
  o(`Longest losing run: entry order PICK ${sa.n} (${sa.from} → ${sa.to}), ONE ${sb.n} (${sb.from} → ${sb.to}); exit order PICK ${xa.n} (entries ${xa.from} → ${xa.to}), ONE ${xb.n} (entries ${xb.from} → ${xb.to}).`, '');
  const mix = rec.reduce((a, r) => ((a[r.reason] = (a[r.reason] || 0) + 1), a), {});
  o(`Record exit reasons: ${Object.entries(mix).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join('; ')}.`, '', `Concrete models simulated (distinct knob sets, real fills): ${F.computed()}.`, '');
  // every non-fixed concrete model the walk-forward built (K on a window's family best, C combos), whole record (information)
  const extra = [...new Set(picks.flatMap((p) => p.scores.map((s) => s.id)))].filter((id) => !FIXED[id] && id !== 'ONE');
  const slotsOf = (id) => [...new Set(picks.flatMap((p) => p.scores.filter((s) => s.id === id).map((s) => `${s.slot}@${p.Y}`)))];
  o('## 8. Every K / C concrete model built inside a training window, on the whole record (hindsight, information; the selection never read these rows)', '');
  if (extra.length) { tables(o, [['ONE', mb], ...extra.map((id) => [`${id}`, metrics(RECW(rowsOf, id), WF_FROM)])]); o('Where each was built (slot@test year): ' + extra.map((id) => `${id}: ${slotsOf(id).join(', ')}`).join('; ') + '.', ''); }
  else o('None: no L or P member qualified in any training window, so no K or C slot was built.', '');
  J.extraModels = extra;
  J.picks = picks.map((p) => ({ Y: p.Y, pick: p.pick, slot: p.pickSlot, fallback: p.fallback, famBest: p.famBest, one: p.one,
    scores: p.scores.map((s) => ({ slot: s.slot, id: s.id, n: s.n, wr: s.wr, medWin: s.medWin, medLoss: s.medLoss, streak: s.streak, loss: s.loss, dd: s.dd, cagr: s.cagr, q: s.qualifies, why: s.why, nb: s.nb })) }));
  Object.assign(J, { one: slim(mb), rec: slim(mv), refs: Object.fromEntries(Object.entries(refs).map(([k, m]) => [k, slim(m)])), f04l: f4 ? slim(f4) : null, yb, yv, eq, rnd, gate: g,
    doubleCost: { one: slim(mbD), rec: slim(mvD), gate: gD }, used, fallbackYears: fb, robustOk,
    recTrades: rec.map((r) => ({ sym: r.sym, open: r.open, close: r.close, pnl: +r.pnl.toFixed(4), reason: r.reason, src: r.src, wfPick: r.wfPick })) });
  return J;
}

function stepSynthetic(L, o) {
  const S = { ...L.U, bars: Object.fromEntries(L.U.symbols.map((s, k) => [s, shuffleBars(L.U.bars[s], 9500 + k)])) }, XS = ctx6(S, L.Mk);
  const stocks = S.symbols.map((s) => ({ sym: s, p: XS.prep[s], ict: XS.ict[s], d: XS.D[s], tr: XS.T[s], bars: S.bars[s], mintick: S.meta[s]?.mintick ?? 0.01, liq: false, IX: L.Mk.IX, valid: (r) => !spansJump(XS.jumps, r) }));
  const J = {};
  o('## Synthetic-data sanity for the new exit types (shuffled EGX100 bars, r9 shuffleBars seeds 9500+k; information)', '', '| Model | Trades | WR | Net/trade | Sized CAGR | Random: WR | Random: net/trade | Random: sized CAGR |', '|---|---|---|---|---|---|---|---|');
  for (const id of ['ONE', 'T01', 'L03', 'L06', 'P03', 'H02']) {
    const rows = rec08(runAll11(stocks, knobsOf(id))), b = basic(rows), sm = simOf(rows, WF_FROM);
    const rc = randomControl11(stocks, rows, YEARS.map((Y) => ({ Y, pick: id })), 5);
    o(`| ${id} | ${fi(b.n)} | ${b.wr.toFixed(1)}% | ${sg(b.netPT, 2)}% | ${sm.cagr.toFixed(1)}% | ${rc.wr.toFixed(1)}% | ${sg(rc.netPT, 2)}% | ${rc.cagr.toFixed(1)}% |`);
    J[id] = { n: b.n, wr: b.wr, netPT: b.netPT, cagr: sm.cagr, rnd: { wr: rc.wr, netPT: rc.netPT, cagr: rc.cagr } };
  }
  o('', 'The calm condition still reads the real EGX30 (only the stock bars are shuffled).', '');
  return J;
}

// EXAM entry point (coordinator only): a concrete model vs ONE on the EXAM stocks. Never run by the researcher.
function stepExam(L, o, args) {
  if (!args['confirm-exam']) throw new Error('EXAM is run once by the coordinator: add --confirm-exam');
  const S = loadList(splitExtra(L.extraDir).exam, L.extraDir, L.dataDir), XS = ctx6(S, L.Mk), id = args.model || 'T01';
  const st = S.symbols.map((x) => ({ sym: x, p: XS.prep[x], ict: XS.ict[x], d: XS.D[x], tr: XS.T[x], bars: S.bars[x], mintick: S.meta[x]?.mintick ?? 0.01, liq: true, IX: L.Mk.IX,
    valid: (r) => !spansJump(XS.jumps, r) && liquidAt(S.bars[x], r.openIdx) }));
  const b = metrics(runAll11(st, ONE_K)), v = metrics(runAll11(st, knobsOf(id)));
  o(`## EXAM (second look): ${id} vs ONE on ${S.symbols.length} stocks, real fills, liquid entries`, ''); tables(o, [['ONE', b], [id, v]]);
  return { b: slim(b), v: slim(v) };
}

async function main() {
  const args = parseArgs(), t0 = Date.now(), Lo = [], o = (...s) => Lo.push(...(s.length ? s : ['']));
  const step = args.step || 'parity', L = load(args);
  // F-04L reference rows (round 7 runBook at default knobs), lazily
  const { runBook, DEF } = await import('./r7-f04.mjs'); let f4c = null; L.f04rows = () => (f4c ||= runBook(L.stocks, DEF, L.Mk).rows);
  o(`<!-- r11-sc-exit.mjs --step ${args.exam ? 'exam' : step} | ${L.U.symbols.length} EGX100 + ${L.E.symbols.length} OPEN extra stocks -->`, '');
  const J = args.exam ? stepExam(L, o, args) : step === 'parity' ? stepParity(L, o) : step === 'log' ? stepLog(L, o) : step === 'wf' ? stepWf(L, o)
    : step === 'synthetic' ? stepSynthetic(L, o) : (() => { throw new Error('unknown --step'); })();
  o(`<!-- run time ${((Date.now() - t0) / 1000).toFixed(0)} s -->`);
  const text = Lo.join('\n');
  if (args.out) fs.writeFileSync(args.out, text + '\n');
  if (args.json) fs.writeFileSync(args.json, JSON.stringify(J, null, 1));
  process.stdout.write(text + '\n');
}
void TRAIN_FROM;
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) main();
