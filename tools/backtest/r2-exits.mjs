// Breakout F2, round 2, track "exits" (protocol docs/backtests/2026-12-11-f2-round2-protocol.md, report
// docs/backtests/2026-12-11-r2-exits.md). Families A (wider runner trail), B (longer cap), C (second partial), E (profit-lock
// stair), F (re-entry after a break-even stop-out). Entry and initial stop are F2's and never change. Research only.
//
//   node tools/backtest/r2-exits.mjs --data <egx-div> --extra <egx-div-extra> --step baseline   [--out f.md]   # F2 reproduction
//   node tools/backtest/r2-exits.mjs --data <egx-div> --step discovery [--out f.md] [--json f.json]           # variant log + finalists
//   node tools/backtest/r2-exits.mjs --data <egx-div> --extra <egx-div-extra> --step confirm [--out f.md] [--json f.json]
//   node tools/backtest/r2-exits.mjs --data <egx-div> --extra <egx-div-extra> --finalist X1 --symbols-from exam --confirm-exam   # coordinator only
//
// Sets: DISCOVERY = EGX100 trades opened before 2020; CONFIRM-1 = EGX100 trades opened 2020+; CONFIRM-2 = the OPEN extra
// stocks (splitExtra(dir).open). Every set keeps only trades whose entry passes the point-in-time liquidity filter (liquidAt),
// as in the F2 reproduction targets the coordinator gave. The EXAM stocks are loaded only by --symbols-from exam.
//
// Fills. base = rd-breakout.mjs simBk (entry at the signal close, no slippage). real (gates) = rd-audit.mjs simBkX: entry at the
// next open, 0.1% (EGX30) / 0.2% (EGX70 and extras) slippage per side, plus 0.30% commission; targets fill only when the high
// clears them by max(tick, 0.1%). Stops and trails are close-based (exit at that close). Trades spanning an unadjusted
// restructuring are dropped (spansJump).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from './egx100-common.mjs';
import { spansJump } from './standard-report.mjs';
import { loadEgx100 } from './win-loss-search.mjs';
import { met, slipFor } from './one-validate.mjs';
import { liquidAt } from './loss-before-target.mjs';
import { splitExtra, CUT } from './research-split.mjs';
import { prepRd, isBo, hiSeries, baseAt, passBase, stopFor, mk, FINALISTS as BK_FINALISTS, loadList, prepSet, mx, runBk } from './rd-breakout.mjs';
import { eqSim } from './rd-audit.mjs';

const COMM = 0.30;
const smaS = (a, n) => { const o = new Float64Array(a.length).fill(NaN); let s = 0; for (let i = 0; i < a.length; i++) { s += a[i]; if (i >= n) s -= a[i - n]; if (i >= n - 1) o[i] = s / n; } return o; };
const pivotLowAt = (L, j, k) => { if (j - k < 0 || j + k >= L.length) return false; for (let d = 1; d <= k; d++) if (!(L[j] < L[j - d] && L[j] <= L[j + d])) return false; return true; };

// ---- configuration: F2 plus the round-2 management knobs -------------------------------------------------------------------------
// after.trail  'sma20' (F2) | 'sma30' | 'sma50' | 'chand' (close < highest high since entry − chandK ATR, level from bars < i,
//              ratchets up) | 'swing' (close < last confirmed 3/3 pivot low after entry − swingBuf ATR, ratchets up)
// cap          max bars in the trade; null = none (a trade still open at the end of the data is dropped, as in F2)
// tgt2         null | { R, bank, trail }: second partial `bank` at entry + R·risk (high clears it by max(tick, 0.1%)); after
//              it the last part trails on `trail`. Filled before the same bar's close-based exit (the high comes first).
// lock         null | [[trigR, lockR], ...]: when a close reaches entry + trigR·risk, the stop rises to entry + lockR·risk
//              from the next bar (close-based, like F2's break-even).
// reentry      null | { within }: after a 'Target, then Breakeven' exit of a breakout trade, re-enter (src 'RE') on the first
//              close that crosses back above the broken 50-bar level within `within` bars of the exit. One re-entry per
//              breakout trade; normal breakouts stay active too.
export const F2_CFG = Object.freeze({ ...mk(BK_FINALISTS.F2.cfg), after: { be: 'now', trail: 'sma20', chandK: 3, swingBuf: 0.5 }, tgt2: null, lock: null, reentry: null });
export const cfgOf = (over = {}) => {
  const c = JSON.parse(JSON.stringify(F2_CFG));
  for (const [k, v] of Object.entries(over)) c[k] = v && typeof v === 'object' && !Array.isArray(v) && c[k] && typeof c[k] === 'object' ? { ...c[k], ...v } : v;
  return c;
};

// ---- simulator ------------------------------------------------------------------------------------------------------------------------
export function simR(sym, p, cfg, opt = {}) {
  prepRd(p);
  const { C, H, L, bars } = p, n = C.length, tick = opt.mintick ?? 0.01, N = cfg.cap == null ? Infinity : cfg.cap;
  const O = (p.O ||= Float64Array.from(bars, (b) => b.open));
  const slip = opt.slip ? slipFor(sym) / 100 : 0;
  const smaOf = (t) => (t === 'sma20' ? p.sma20 : t === 'sma50' ? p.sma50 : t === 'sma30' ? (p.sma30 ||= smaS(C, 30)) : null);
  const exitAt = (i0, e, stp0, risk) => {
    const tgt1 = e + cfg.tgt.R * risk, hit1 = tgt1 + Math.max(tick, 0.001 * tgt1);
    const tgt2 = cfg.tgt2 ? e + cfg.tgt2.R * risk : Infinity, hit2 = tgt2 + Math.max(tick, 0.001 * tgt2);
    let stp = stp0, t1 = -1, t2 = -1, rest = 1, banked = 0, hh = -Infinity, lvl = -Infinity;
    const blend = (c) => banked + rest * c;
    for (let i = i0 + 1; i < n && i <= i0 + N; i++) {
      const trail = t2 >= 0 ? cfg.tgt2.trail : cfg.after.trail;
      if (trail === 'chand') lvl = Math.max(lvl, hh - cfg.after.chandK * p.atr[i - 1]); // level known before bar i
      hh = Math.max(hh, H[i]);
      if (trail === 'swing') { const pj = i - 3; if (pj > i0 && pivotLowAt(L, pj, 3)) lvl = Math.max(lvl, L[pj] - cfg.after.swingBuf * p.atr[i]); }
      if (t1 < 0) {
        if (C[i] <= stp) return { j: i, price: C[i], reason: 'Stop' };
        if (H[i] >= hit1) {
          t1 = i; banked += cfg.bank * tgt1; rest -= cfg.bank;
          if (cfg.tgt2 && H[i] >= hit2) { t2 = i; banked += cfg.tgt2.bank * tgt2; rest -= cfg.tgt2.bank; }
          if (cfg.after.be === 'now') stp = Math.max(stp, e * (1 + COMM / 100));
          for (const [tr, lk] of cfg.lock || []) if (C[i] >= e + tr * risk) stp = Math.max(stp, e + lk * risk);
          if (i === i0 + N) return { j: i, price: blend(C[i]), tBar: t1, reason: 'Target, then Time' };
          continue;
        }
        if (i === i0 + N) return { j: i, price: C[i], reason: 'Time' };
      } else {
        if (cfg.tgt2 && t2 < 0 && H[i] >= hit2) { t2 = i; banked += cfg.tgt2.bank * tgt2; rest -= cfg.tgt2.bank; }
        const tr2 = t2 >= 0 ? cfg.tgt2.trail : cfg.after.trail, s2 = smaOf(tr2);
        const out = i > i0 + 3 && (s2 ? C[i] < s2[i] : C[i] < lvl);
        if (C[i] <= stp || out || i === i0 + N) {
          const why = C[i] <= stp ? (stp > e * (1 + COMM / 100) + 1e-12 ? 'Lock' : stp >= e ? 'Breakeven' : 'Stop') : out ? 'Trail' : 'Time';
          return { j: i, price: blend(C[i]), tBar: t1, reason: (t2 >= 0 ? 'Target 2, then ' : 'Target, then ') + why };
        }
        for (const [tr, lk] of cfg.lock || []) if (C[i] >= e + tr * risk) stp = Math.max(stp, e + lk * risk);
      }
    }
    return null;
  };
  const rows = [], hiL = hiSeries(p, cfg.look);
  let busyUntil = -1, arm = null; // arm = { level, until } after a break-even exit of a breakout trade
  for (let i = 260; i < n - 2; i++) {
    if (i <= busyUntil) continue;
    if (!(p.atr[i] / C[i] >= 0.005) || !(p.vol20[i - 1] > 0)) continue;
    let src = null;
    if (isBo(p, i, cfg.look) && passBase(baseAt(p, i, cfg.look), cfg.base)) src = 'BO';
    else if (arm && i <= arm.until && C[i] > arm.level && C[i - 1] <= arm.level) src = 'RE';
    if (arm && i > arm.until) arm = null;
    if (!src) continue;
    const a = p.atr[i], e = opt.nextOpen ? O[i + 1] : C[i];
    if (!(e > 0)) continue;
    const stp = stopFor(p, i, cfg, e, a, null);
    if (stp == null) continue;
    const risk = e - stp, x = exitAt(i, e, stp, risk);
    if (!x) continue;
    busyUntil = x.j; arm = null;
    if (cfg.reentry && src === 'BO' && /Breakeven$/.test(x.reason)) arm = { level: hiL[i - 1], until: x.j + cfg.reentry.within };
    const pnl = 100 * ((x.price * (1 - slip)) / (e * (1 + slip)) - 1) - COMM, stopPct = 100 * risk / e;
    rows.push({ sym, open: bars[i].date, close: bars[x.j].date, t: bars[i].time, pnl, R: pnl / stopPct, stopPct, stopAtr: risk / a, bars: x.j - i, src, reason: x.reason, openIdx: i, closeIdx: x.j });
  }
  return rows;
}
export const FILLS = { base: {}, real: { nextOpen: true, slip: true } };
export function runR(S, P, cfg, fills = 'real') {
  const rows = [];
  for (const s of S.symbols) for (const r of simR(s, P.prep[s], cfg, { mintick: S.meta[s]?.mintick ?? 0.01, ...FILLS[fills] })) if (!spansJump(P.jumps, r) && liquidAt(S.bars[s], r.openIdx)) rows.push(r);
  return rows;
}

// ---- the protocol gate (vs F2 under the same fills) -----------------------------------------------------------------------------------
export const sim = (rows, from) => eqSim(rows, { risk: 0.01, maxPos: 10, noLev: true, from: from ?? rows.reduce((m, r) => (r.open < m ? r.open : m), '9999') });
export const RULES = { r1: '1 net ≥ F2 +10% & w/o top 5% ≥ F2', r2: '2 total win higher', r3: '3 loss, avg loser, streak, DD not worse', r4: '4 WR ≥ 65%', r5: '5 sized CAGR higher, DD ≤ 1 pt deeper', r6: '6 trades ≥ 80% F2' };
export function gate(b, v, sb, sv) {
  const g = {
    r1: v.net >= b.net + 0.1 * Math.abs(b.net) && v.top5 >= b.top5,
    r2: v.win > b.win,
    r3: v.loss >= b.loss && v.avgLoss >= b.avgLoss && v.streak <= b.streak && v.dd >= b.dd,
    r4: v.wr >= 65,
    r5: sv.cagr > sb.cagr && sv.dd >= sb.dd - 1,
    r6: v.n >= 0.8 * b.n,
  };
  g.verdict = Object.values(g).every(Boolean) ? 'PASS' : g.r3 && g.r4 && g.r5 ? 'PROMISING' : 'FAIL';
  return g;
}

// ---- variants (DISCOVERY log; appended in batches, never edited after the result was read; cap 20 for this track) -------------------
export const VARIANTS = [
  // batch 1: the protocol's families as written
  { id: 'A1', fam: 'A', note: 'runner trail SMA30', cfg: { after: { trail: 'sma30' } } },
  { id: 'A2', fam: 'A', note: 'runner trail SMA50', cfg: { after: { trail: 'sma50' } } },
  { id: 'A3', fam: 'A', note: 'runner trail 3-ATR chandelier (close < highest high since entry − 3 ATR)', cfg: { after: { trail: 'chand' } } },
  { id: 'A4', fam: 'A', note: 'runner trail swing low (3/3 pivot − 0.5 ATR)', cfg: { after: { trail: 'swing' } } },
  { id: 'B1', fam: 'B', note: 'cap 180 bars', cfg: { cap: 180 } },
  { id: 'B2', fam: 'B', note: 'cap 250 bars', cfg: { cap: 250 } },
  { id: 'B3', fam: 'B', note: 'no cap', cfg: { cap: null } },
  { id: 'C1', fam: 'C', note: '⅓ at +0.5R, ⅓ at +2R, last ⅓ on SMA20', cfg: { tgt2: { R: 2, bank: 1 / 3, trail: 'sma20' } } },
  { id: 'C2', fam: 'C', note: '⅓ at +0.5R, ⅓ at +3R, last ⅓ on SMA20', cfg: { tgt2: { R: 3, bank: 1 / 3, trail: 'sma20' } } },
  { id: 'C3', fam: 'C', note: '⅓ at +0.5R, ⅓ at +2R, last ⅓ on SMA50', cfg: { tgt2: { R: 2, bank: 1 / 3, trail: 'sma50' } } },
  { id: 'C4', fam: 'C', note: '⅓ at +0.5R, ⅓ at +3R, last ⅓ on SMA50', cfg: { tgt2: { R: 3, bank: 1 / 3, trail: 'sma50' } } },
  { id: 'E1', fam: 'E', note: 'lock stair: close ≥ +2R → stop +1R; close ≥ +4R → stop +2R', cfg: { lock: [[2, 1], [4, 2]] } },
  { id: 'E2', fam: 'E', note: 'lock stair: close ≥ +3R → stop +1.5R', cfg: { lock: [[3, 1.5]] } },
  { id: 'F1r', fam: 'F', note: 're-entry after a break-even exit: close back above the broken 50-bar level within 20 bars', cfg: { reentry: { within: 20 } } },
  { id: 'F2r', fam: 'F', note: 're-entry after a break-even exit: close back above the broken 50-bar level within 60 bars', cfg: { reentry: { within: 60 } } },
];
// Batch 2 rule (written before batch 1 was run): at most 5 more variants, each a combination of batch-1 variants from different
// families, built only from variants that meet rules 3 and 4 on DISCOVERY (real fills), chosen by net w/o top 5%.

// ---- finalist selection rule (written before any DISCOVERY result was read) ------------------------------------------------------------
// On DISCOVERY with real fills, vs F2 under the same fills: qualifiers = variants meeting rules 3, 4, 5 and 6.
// X1 = the qualifier with the highest net w/o top 5%. X2 = the best qualifier (same key) from a different family than X1.
// If no variant qualifies, the fallback pool is variants meeting rules 3, 4 and 6 (marked 'fallback'); if that is empty too,
// the track has no finalist and CONFIRM is not run.
export function pickFinalists(log) {
  const key = (x) => x.real.m.top5;
  let pool = log.filter((x) => ['r3', 'r4', 'r5', 'r6'].every((k) => x.g[k])), fallback = false;
  if (!pool.length) { pool = log.filter((x) => ['r3', 'r4', 'r6'].every((k) => x.g[k])); fallback = true; }
  pool = [...pool].sort((a, b) => key(b) - key(a));
  const out = [];
  if (pool[0]) out.push(pool[0]);
  const second = pool.find((x) => x.fam !== pool[0]?.fam);
  if (second) out.push(second);
  return { picks: out.map((x) => x.id), fallback };
}
// Finalists, filled in from the DISCOVERY run and committed before CONFIRM was computed.
// DISCOVERY result (2026-12-11): every variant fails rule 3 under real fills, so both the main pool (rules 3-6) and the
// fallback pool (rules 3, 4, 6) are empty. The batch-2 rule (combine variants meeting rules 3 and 4) also yields nothing.
// No finalist: CONFIRM-1/2 were NOT run and --finalist has nothing to run (it throws "unknown finalist").
export const FINALISTS = {};

// ---- formatting -----------------------------------------------------------------------------------------------------------------------
const fi = (x) => Math.round(x).toLocaleString('en-US');
const sg = (x, d = 0) => (x >= 0 ? '+' : '-') + (d ? Math.abs(x).toFixed(d) : fi(Math.abs(x)));
function cols(m) {
  return [
    ['Trades', fi(m.n), m.n, 0], ['W / L', `${fi(m.wins)} / ${fi(m.lost)}`, 0, 0],
    ['WR', m.wr.toFixed(1) + '%', +m.wr.toFixed(1), 1], ['PF', m.pf.toFixed(2), +m.pf.toFixed(2), 1],
    ['Total Win', sg(m.win) + '%', Math.round(m.win), 1], ['Total Loss', sg(m.loss) + '%', Math.round(m.loss), 1],
    ['Net', sg(m.net) + '%', Math.round(m.net), 1], ['Avg Loss', sg(m.avgLoss, 2) + '%', +m.avgLoss.toFixed(2), 1],
    ['Avg R', sg(m.avgR, 2), +m.avgR.toFixed(2), 1], ['Streak', String(m.streak), m.streak, -1], ['Max DD', sg(m.dd) + '%', Math.round(m.dd), 1],
    ['Net w/o top 5%', sg(m.top5) + '%', Math.round(m.top5), 1],
    ['CAGR / DD (sized)', m.sim ? `${m.sim.cagr.toFixed(1)}% / ${m.sim.dd.toFixed(1)}%` : '—', 0, 0],
  ];
}
const mark = (o, nv, dir) => (dir === 0 || o === nv ? '' : (nv - o) * dir > 0 ? ' 🟢⬆' : ' 🔴⬇');
export const HEAD = (first) => { const c = cols(mx([])); return [`| ${first} | ` + c.map((x) => x[0]).join(' | ') + ' |', '| :--- |' + ' :---: |'.repeat(c.length)]; };
export const plain = (label, m) => `| ${label} | ` + cols(m).map((c) => c[1]).join(' | ') + ' |';
export const cmp = (label, b, v) => `| ${label} | ` + cols(b).map((c, k) => { const x = cols(v)[k]; return c[1] === x[1] ? x[1] : x[3] === 0 && k === 12 ? `${c[1]} → **${x[1]}**${v.sim.cagr > b.sim.cagr ? ' 🟢⬆' : ' 🔴⬇'}` : `${c[1]} → **${x[1]}**${mark(c[2], x[2], c[3])}`; }).join(' | ') + ' |';
const yn = (x) => (x ? '✅' : '❌');
const gateRow = (label, g) => `| ${label} | ${Object.keys(RULES).map((k) => yn(g[k])).join(' | ')} | **${g.verdict}** |`;
const GATE_HEAD = (first) => [`| ${first} | ${Object.values(RULES).join(' | ')} | Verdict |`, '|---|' + '---|'.repeat(Object.keys(RULES).length + 1)];
const mS = (rows, from) => ({ ...mx(rows), sim: sim(rows, from) });

// ---- steps ----------------------------------------------------------------------------------------------------------------------------
const disc = (rows) => rows.filter((r) => r.open < CUT), conf1 = (rows) => rows.filter((r) => r.open >= CUT);
const loadOpen = (extraDir, dataDir) => { const E = loadList(splitExtra(extraDir).open, extraDir, dataDir); return { E, PE: prepSet(E) }; };

function stepBaseline(S, P, extraDir, dataDir, o) {
  const keyOf = (r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(9)}`;
  const own = runR(S, P, cfgOf(), 'base'), ref = runBk(S, P, mk(BK_FINALISTS.F2.cfg)).filter((r) => liquidAt(S.bars[r.sym], r.openIdx));
  const A = new Set(own.map(keyOf)), B = new Set(ref.map(keyOf)), diff = [...A].filter((k) => !B.has(k)).length + [...B].filter((k) => !A.has(k)).length;
  o('## F2 reproduction', '', `Parity: simR(F2) vs rd-breakout.mjs runBk(F2), EGX100 all years, liquid: ${own.length} vs ${ref.length} trades, ${diff} differ: **${diff ? 'DIFFERENT' : 'identical'}**.`, '');
  const { E, PE } = loadOpen(extraDir, dataDir);
  const c2b = runR(E, PE, cfgOf(), 'base'), c2r = runR(E, PE, cfgOf(), 'real'), allR = runR(S, P, cfgOf(), 'real');
  o(...HEAD('F2 set / fills'), plain('EGX100 all years, base', mS(own, '2005-01-01')), plain('EGX100 all years, real', mS(allR, '2005-01-01')),
    plain(`CONFIRM-2 (${E.symbols.length} OPEN extras), base`, mS(c2b)), plain('CONFIRM-2, real', mS(c2r)), '');
  return { diff, egx100: mx(own), c2: mx(c2b) };
}

function stepDiscovery(S, P, o) {
  const b = { base: mS(disc(runR(S, P, cfgOf(), 'base')), '2005-01-01'), real: mS(disc(runR(S, P, cfgOf(), 'real')), '2005-01-01') };
  o('## DISCOVERY variant log (EGX100, trades opened before 2020, point-in-time liquid)', '', `${VARIANTS.length} variants of the 20 allowed. Sized sim: 1% risk at the stop, 10 slots, 1× gross cap, entries 2005–2019.`, '');
  const log = [];
  for (const v of VARIANTS) {
    const c = cfgOf(v.cfg), real = disc(runR(S, P, c, 'real')), base = disc(runR(S, P, c, 'base'));
    const x = { id: v.id, fam: v.fam, note: v.note, cfg: v.cfg, real: { m: mS(real, '2005-01-01') }, base: { m: mS(base, '2005-01-01') }, re: real.filter((r) => r.src === 'RE').length };
    x.g = gate(b.real, x.real.m, b.real.sim, x.real.m.sim);
    log.push(x);
  }
  o('### Real fills (next open + slippage; the gate)', '', ...HEAD('F2 → variant'), plain('F2 (baseline)', b.real));
  for (const x of log) o(cmp(`${x.id} ${x.note}`, b.real, x.real.m));
  o('', '### Base fills (signal close, no slippage; reference)', '', ...HEAD('F2 → variant'), plain('F2 (baseline)', b.base));
  for (const x of log) o(cmp(`${x.id}`, b.base, x.base.m));
  o('', '### Gate on DISCOVERY, real fills (information and finalist selection)', '', ...GATE_HEAD('Variant'));
  for (const x of log) o(gateRow(x.id, x.g));
  const reN = log.filter((x) => x.re).map((x) => `${x.id} ${x.re}`).join(', ');
  if (reN) o('', `Re-entry trades (src RE) inside the variant rows: ${reN}.`);
  const pick = pickFinalists(log);
  o('', `Selection rule → finalists: **${pick.picks.join(', ') || 'none (main pool rules 3–6 and fallback pool rules 3, 4, 6 both empty)'}**${pick.picks.length && pick.fallback ? ' (fallback pool: rules 3, 4, 6)' : ''}.`, '');
  return { f2: b, log, pick };
}

function stepConfirm(S, P, extraDir, dataDir, o) {
  if (!Object.keys(FINALISTS).length) throw new Error('no finalists committed');
  const { E, PE } = loadOpen(extraDir, dataDir);
  const setsFor = (cfg, fills) => { const u = runR(S, P, cfg, fills), e = runR(E, PE, cfg, fills); return { u, 'CONFIRM-1': conf1(u), 'CONFIRM-2': e }; };
  const fb = { real: setsFor(cfgOf(), 'real'), base: setsFor(cfgOf(), 'base') };
  const J = { finalists: {} };
  o('## CONFIRM-1 and CONFIRM-2 (run once; finalists committed before)', '');
  o('Sized sim for rule 5: CONFIRM-1 uses EGX100 entries 2005–2026 (as the protocol states); the 2020+ window is shown for information. CONFIRM-2 uses its whole period.', '');
  for (const [id, f] of Object.entries(FINALISTS)) {
    const cfg = cfgOf(f.cfg), R = { real: setsFor(cfg, 'real'), base: setsFor(cfg, 'base') }, M = {}, G = {};
    o(`### ${id} (= ${f.from}): ${f.note}`, '');
    for (const fl of ['real', 'base']) {
      o(`${fl === 'real' ? 'Real fills (gate)' : 'Base fills (reference)'}:`, '', ...HEAD('F2 → ' + id));
      for (const set of ['CONFIRM-1', 'CONFIRM-2']) {
        const from = set === 'CONFIRM-1' ? '2005-01-01' : undefined;
        const b = { ...mx(fb[fl][set]), sim: set === 'CONFIRM-1' ? sim(fb[fl].u, from) : sim(fb[fl][set]) };
        const v = { ...mx(R[fl][set]), sim: set === 'CONFIRM-1' ? sim(R[fl].u, from) : sim(R[fl][set]) };
        o(plain(`F2, ${set}`, b), cmp(`${id}, ${set}`, b, v));
        if (set === 'CONFIRM-1') {
          const b20 = sim(fb[fl][set], '2020-01-01'), v20 = sim(R[fl][set], '2020-01-01');
          o(`| (sized sim, 2020+ entries only) | | | | | | | | | | | | | F2 ${b20.cagr.toFixed(1)}% / ${b20.dd.toFixed(1)}% → ${id} ${v20.cagr.toFixed(1)}% / ${v20.dd.toFixed(1)}% |`);
        }
        (M[fl] ||= {})[set] = { b, v };
      }
      o('');
    }
    o(...GATE_HEAD('Set (real fills)'));
    for (const set of ['CONFIRM-1', 'CONFIRM-2']) { const { b, v } = M.real[set]; G[set] = gate(b, v, b.sim, v.sim); o(gateRow(set, G[set])); }
    const order = ['FAIL', 'PROMISING', 'PASS'], verdict = order[Math.min(...Object.values(G).map((g) => order.indexOf(g.verdict)))];
    o('', `**${id}: ${verdict}**`, '');
    J.finalists[id] = { M, G, verdict };
  }
  return J;
}

// EXAM entry point (coordinator only): one finalist vs F2 on a symbol list, real and base fills, point-in-time liquid, all years
export function runFinalist(id, S) {
  const f = FINALISTS[id]; if (!f) throw new Error(`unknown finalist ${id}; known: ${Object.keys(FINALISTS).join(', ') || 'none'}`);
  const P = prepSet(S), out = {};
  for (const fl of ['real', 'base']) {
    const b = runR(S, P, cfgOf(), fl), v = runR(S, P, cfgOf(f.cfg), fl);
    out[fl] = { b: mS(b), v: mS(v) };
    out[fl].g = gate(out[fl].b, out[fl].v, out[fl].b.sim, out[fl].v.sim);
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
    if (!FINALISTS[args.finalist]) throw new Error(`unknown finalist ${args.finalist}; known: ${Object.keys(FINALISTS).join(', ') || 'none (no variant qualified on DISCOVERY)'}`); // before any data is loaded
    let symbols, dir;
    if (args['symbols-from'] === 'exam') {
      if (!args['confirm-exam']) throw new Error('EXAM is run once by the coordinator: add --confirm-exam');
      symbols = splitExtra(extraDir).exam; dir = extraDir;
    } else if (args['symbols-from'] === 'open') { symbols = splitExtra(extraDir).open; dir = extraDir; }
    else throw new Error('--finalist needs --symbols-from exam|open');
    const S = loadList(symbols, dir, dataDir), r = runFinalist(args.finalist, S);
    o(`## ${args.finalist} vs F2 on ${symbols.length} stocks (${args['symbols-from']}), point-in-time liquid trades, all years`, '');
    for (const fl of ['real', 'base']) o(`${fl} fills:`, '', ...HEAD('F2 → ' + args.finalist), plain('F2', r[fl].b), cmp(args.finalist, r[fl].b, r[fl].v), '', ...GATE_HEAD('Gate'), gateRow(fl, r[fl].g), '');
    return finish(r);
  }
  const step = args.step || 'discovery';
  const S = loadEgx100(dataDir), P = prepSet(S);
  o(`<!-- r2-exits.mjs --step ${step} | ${S.symbols.length} EGX100 stocks -->`, '');
  if (step === 'baseline') return finish(stepBaseline(S, P, extraDir, dataDir, o));
  if (step === 'discovery') return finish(stepDiscovery(S, P, o));
  if (step === 'confirm') return finish(stepConfirm(S, P, extraDir, dataDir, o));
  throw new Error('unknown --step');
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) main();
