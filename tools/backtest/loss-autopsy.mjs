// Loss autopsy for EGX Daily (current = Preset EGX Daily, PB + TR, as the scanner trades), in the % of entry view of
// standard-report.mjs, with the same data clean-up (trades held across an unadjusted restructuring are left out).
//
//   node tools/backtest/loss-autopsy.mjs --data <dividend-adjusted EGX csvs> [--out report.md] [--csv losers.csv]
//
// Questions:
//  1. Where does the total loss come from (exit type, loss size, stop distance, Stop on Close overshoot)?
//  2. Was the stop worth it? For every loser that never reached TP1: what the price did after the exit (reached TP1 /
//     TP2 / entry, how much further it fell first), and a counterfactual "no stop: hold until TP1 or N bars after the
//     exit, whole position" in %, against the real result.
//  3. Are the winners made of long holds? Winners by bars held, and the trades still open at the end of the data
//     (not counted in any total).
import fs from 'node:fs';
import path from 'node:path';
import { runEngine } from './ict-engine.mjs';
import { loadSymbol, loadMeta, loadIndexBars } from './data.mjs';
import { EGX_CFG, UNIVERSE } from './scan-core.mjs';
import { parseArgs } from './egx100-common.mjs';
import { tradePct, jumpDays, spansJump, metrics, fmtInt, sgnInt } from './standard-report.mjs';

const WINDOWS = [20, 60, 120, 250];
const COMM = 0.30; // % per round trip, as tradePct

const args = parseArgs();
if (!args.data) throw new Error('--data <dir> is required');
const dir = path.resolve(args.data);
const symbols = UNIVERSE.filter((s) => fs.existsSync(path.join(dir, s + '.csv')));
const U = { symbols, bars: Object.fromEntries(symbols.map((s) => [s, loadSymbol(s, dir)])), meta: loadMeta(dir), indexBars: loadIndexBars(dir) };
const jumps = jumpDays(U);
const jumpIdx = Object.fromEntries(symbols.map((s) => [s, new Set(jumps[s])]));

const trades = [], open = [], postJump = []; // postJump: kept trades opened within 20 bars after a jump
for (const s of symbols) {
  const res = runEngine(U.bars[s], EGX_CFG(true), { symbol: s, mintick: U.meta[s]?.mintick ?? 0.01, indexBars: U.indexBars });
  for (const t of res.trades) {
    const row = { ...t, sym: s, open: t.openDate, close: t.closeDate, pnl: tradePct(t) };
    if (!spansJump(jumps, row)) { trades.push(row); const b = U.bars[s]; if (jumps[s].some((d) => { const j = b.findIndex((x) => x.date === d); return t.openIdx >= j && t.openIdx - j <= 20; })) postJump.push(row); }
  }
  const b = U.bars[s], last = b.at(-1);
  for (const t of res.openTrades || []) {
    const row = { sym: s, model: t.model || (t.chandelier ? 'TR' : 'PB'), open: b[t.openBar].date, close: last.date, entry: t.entry, stop: t.initialStop, tpHit: t.tpHit, bars: b.length - 1 - t.openBar };
    if (spansJump(jumps, row)) continue;
    row.openPct = 100 * (last.close - t.entry) / t.entry;
    open.push(row);
  }
}

// ---- post-exit path of one closed trade ----------------------------------------------------------------------------------
function post(t) {
  const b = U.bars[t.sym], c = t.closeIdx, risk = t.entry - t.stop, out = { full: {}, jump: false };
  const first = {};
  let minLow = Infinity;
  const levels = { tp1: t.tp1, tp2: t.tp2, tp3: t.tp3, entry: t.entry };
  out.minBefore = {}; // lowest low after the exit before TP1 was reached (or in the window when it never was)
  const maxN = WINDOWS.at(-1);
  for (let j = c + 1; j < b.length && j <= c + maxN; j++) {
    if (jumpIdx[t.sym].has(b[j].date)) { out.jump = true; break; }
    for (const [k, p] of Object.entries(levels)) if (first[k] === undefined && b[j].high >= p) first[k] = j - c;
    if (first.tp1 === undefined) minLow = Math.min(minLow, b[j].low);
    for (const N of WINDOWS) if (j - c === N) out.full[N] = true;
  }
  out.first = first;
  out.minLow = minLow;
  out.furtherPct = Number.isFinite(minLow) ? 100 * (minLow - t.exit) / t.exit : 0; // <= 0
  out.furtherR = Number.isFinite(minLow) ? (minLow - t.exit) / risk : 0;
  // counterfactual: never stopped, hold the whole position until TP1 or N bars after the exit (close of that bar)
  out.cf = {};
  for (const N of WINDOWS) {
    if (!out.full[N] || out.jump) continue;
    if (first.tp1 !== undefined && first.tp1 <= N) out.cf[N] = 100 * (t.tp1 - t.entry) / t.entry - COMM;
    else out.cf[N] = 100 * (b[c + N].close - t.entry) / t.entry - COMM;
    // drawdown you would have sat through on the way (from entry, %)
  }
  out.cfDd = {};
  for (const N of WINDOWS) {
    if (out.cf[N] === undefined) continue;
    const end = first.tp1 !== undefined && first.tp1 <= N ? c + first.tp1 : c + N;
    let m = Infinity; for (let j = t.openIdx; j <= end; j++) m = Math.min(m, b[j].low);
    out.cfDd[N] = 100 * (m - t.entry) / t.entry;
  }
  return out;
}

// ---- report ------------------------------------------------------------------------------------------------------------
const L = [];
const o = (...s) => L.push(...(s.length ? s : ['']));
const tbl = (head, rows) => { o('| ' + head.join(' | ') + ' |'); o('|' + head.map(() => '---').join('|') + '|'); for (const r of rows) o('| ' + r.join(' | ') + ' |'); o(); };
const sum = (a, f = (x) => x) => a.reduce((x, y) => x + f(y), 0);
const avg = (a, f) => (a.length ? sum(a, f) / a.length : NaN);
const med = (a) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const p1 = (x) => (Number.isFinite(x) ? (x >= 0 ? '+' : '') + x.toFixed(1) : '—');
const p2 = (x) => (Number.isFinite(x) ? (x >= 0 ? '+' : '') + x.toFixed(2) : '—');
const share = (k, n) => (n ? (100 * k / n).toFixed(1) + '%' : '—');

const M = metrics(trades);
const losers = trades.filter((t) => t.pnl <= 0), winners = trades.filter((t) => t.pnl > 0);
const stopPct = (t) => 100 * (t.entry - t.stop) / t.entry;
const tp1Pct = (t) => 100 * (t.tp1 - t.entry) / t.entry;

o(`# ICT EGX Daily — loss autopsy (${new Date().toLocaleDateString('en-CA')})`, '');
o(`> current = Preset EGX Daily, PB + TR models, ${symbols.length} EGX30/EGX70 stocks, dividend-adjusted daily bars. Each trade in % of entry `
  + `(gross scale-out move minus 0.30% commission), as \`standard-report.mjs\`; trades held across an unadjusted restructuring are left out. `
  + `Closed trades only: ${fmtInt(M.n)} trades, win rate ${M.wr.toFixed(1)}%, PF ${M.pf.toFixed(2)}, total win ${sgnInt(M.win)}%, total loss ${sgnInt(M.loss)}%, net ${sgnInt(M.net)}%. `
  + `(Trades opened shortly after such a jump are kept, as in the standard report; their swings and stop can still come from the pre-jump prices: `
  + `${postJump.length} trades opened within 20 bars of one, ${sgnInt(sum(postJump, (t) => t.pnl))}% net, ${postJump.filter((t) => stopPct(t) > 40).length} of them with a stop over 40% away. Too few to move any figure here.)`, '');

// 1. where the loss comes from
o('## 1. Where the loss comes from', '');
const cat = (t) => (t.tpHit === 0 ? (t.reason === 'Stopped' ? 'Stopped, no TP' : 'CHoCH exit (Invalidated), no TP') : `${t.reason} after TP${t.tpHit}`);
const g = {};
for (const t of losers) (g[cat(t)] ||= []).push(t);
tbl(['Loser exit type', 'Trades', '% of losers', 'Total loss %', '% of total loss', 'Avg loss %', 'Avg R'],
  Object.entries(g).sort((a, b) => sum(a[1], (t) => t.pnl) - sum(b[1], (t) => t.pnl)).map(([k, a]) =>
    [k, a.length, share(a.length, losers.length), sgnInt(sum(a, (t) => t.pnl)), share(sum(a, (t) => t.pnl), M.loss), p2(avg(a, (t) => t.pnl)), p2(avg(a, (t) => t.r))]));

const noTp = losers.filter((t) => t.tpHit === 0);
o(`Losers: ${fmtInt(losers.length)}, average ${p2(avg(losers, (t) => t.pnl))}%, median ${p2(med(losers.map((t) => t.pnl)))}%. `
  + `Winners: ${fmtInt(winners.length)}, average ${p2(avg(winners, (t) => t.pnl))}%, median ${p2(med(winners.map((t) => t.pnl)))}%.`, '');
o(`For the losers that never reached TP1 the initial stop sat on average ${avg(noTp, stopPct).toFixed(2)}% below entry (median ${med(noTp.map(stopPct)).toFixed(2)}%) and TP1 `
  + `${avg(noTp, tp1Pct).toFixed(2)}% above (median ${med(noTp.map(tp1Pct)).toFixed(2)}%).`, '');

// loss size buckets
const buckets = [[-3, '0 to -3%'], [-6, '-3 to -6%'], [-10, '-6 to -10%'], [-15, '-10 to -15%'], [-25, '-15 to -25%'], [-Infinity, 'below -25%']];
const bk = (x) => { let lo = 0; for (const [b, name] of buckets) { if (x > b) return name; lo = b; } return 'below -25%'; };
const gb = {}; for (const t of losers) (gb[bk(t.pnl)] ||= []).push(t);
o('### Loss size', '');
tbl(['Loss per trade', 'Trades', 'Total loss %', '% of total loss', 'Avg stop distance %', 'Avg R'],
  buckets.map(([, n]) => gb[n] || []).map((a, k) => [buckets[k][1], a.length, sgnInt(sum(a, (t) => t.pnl)), share(sum(a, (t) => t.pnl), M.loss), avg(a, stopPct).toFixed(1), p2(avg(a, (t) => t.r))]));

// stop on close overshoot
const stopped0 = noTp.filter((t) => t.reason === 'Stopped');
const overR = stopped0.map((t) => (t.stop - t.exit) / (t.entry - t.stop));
const overPct = stopped0.map((t) => 100 * (t.stop - t.exit) / t.entry);
o('### Stop on Close overshoot', '');
o(`Stop on Close Only exits at the first daily close at or below the stop, so the exit is usually below the stop price. Over the ${fmtInt(stopped0.length)} `
  + `"Stopped, no TP" losers the close was on average ${p2(avg(overR, (x) => x))}R (${p2(avg(overPct, (x) => x))}% of entry) beyond the stop; `
  + `${share(overR.filter((x) => x > 0.5).length, overR.length)} closed more than 0.5R beyond it. The overshoot adds up to ${sgnInt(-sum(overPct))}% `
  + `of the ${sgnInt(sum(stopped0, (t) => t.pnl))}% those trades lost.`, '');
tbl(['Close beyond stop', 'Trades', 'Total loss %'],
  [[0, 0.25, '0-0.25R'], [0.25, 0.5, '0.25-0.5R'], [0.5, 1, '0.5-1R'], [1, Infinity, '> 1R']].map(([a, b, n]) => {
    const s = stopped0.filter((t, k) => overR[k] >= a && overR[k] < b);
    return [n, s.length, sgnInt(sum(s, (t) => t.pnl))];
  }));

// MFE before the loss
o('### How far the losers got first (MFE, in R of the initial risk)', '');
tbl(['Best move before the exit', 'Trades', 'Total loss %'],
  [[0, 0.25, '< 0.25R'], [0.25, 0.5, '0.25-0.5R'], [0.5, 1, '0.5-1R'], [1, Infinity, '1R or more (TP1 not reached)']].map(([a, b, n]) => {
    const s = noTp.filter((t) => t.mfeR >= a && t.mfeR < b);
    return [n, s.length, sgnInt(sum(s, (t) => t.pnl))];
  }));

// 2. after the exit
o('## 2. Was the stop worth it? (losers that never reached TP1)', '');
const P = noTp.map((t) => ({ t, p: post(t) }));
o(`${fmtInt(P.length)} trades. "After the exit" uses the bars that followed (N = trading days after the exit bar; a window counts only when the data `
  + `has all N bars and no restructuring jump inside it).`, '');
const rowsPost = WINDOWS.map((N) => {
  const s = P.filter(({ p }) => p.full[N] && !p.jump);
  const hit = (k) => s.filter(({ p }) => p.first[k] !== undefined && p.first[k] <= N).length;
  return [N, s.length, share(hit('entry'), s.length), share(hit('tp1'), s.length), share(hit('tp2'), s.length), share(hit('tp3'), s.length)];
});
tbl(['Days after exit', 'Trades with full window', 'Back to entry', 'Reached TP1', 'Reached TP2', 'Reached TP3'], rowsPost);

// classify at 60 bars
const N0 = 60;
const s60 = P.filter(({ p }) => p.full[N0] && !p.jump);
const cls = ({ t, p }) => {
  const hitTp1 = p.first.tp1 !== undefined && p.first.tp1 <= N0;
  const furtherR = p.furtherR; // computed to TP1 or to the 250-bar window end; re-measure inside 60 bars
  const b = U.bars[t.sym], c = t.closeIdx, risk = t.entry - t.stop;
  const end = hitTp1 ? c + p.first.tp1 : c + N0;
  let m = Infinity; for (let j = c + 1; j <= end; j++) m = Math.min(m, b[j].low);
  const fr = (m - t.exit) / risk;
  if (hitTp1 && fr > -0.5) return ['A. Shakeout: TP1 within 60 days, less than 0.5R further down first', fr];
  if (hitTp1) return ['B. TP1 within 60 days, but only after falling 0.5R+ further', fr];
  if (fr <= -1) return ['C. Stop saved you: fell 1R+ further, no TP1 in 60 days', fr];
  return ['D. Drifted: no TP1 in 60 days, less than 1R further down', fr];
};
const gc = {};
for (const x of s60) { const [k, fr] = cls(x); (gc[k] ||= []).push({ ...x, fr }); }
o(`### What happened in the ${N0} trading days after the stop`, '');
tbl(['Outcome', 'Trades', 'Share', 'Real loss %', 'If held (no stop) to TP1 or day 60, %', 'Difference %', 'Avg further fall after exit (% of exit price)', 'Avg worst drawdown from entry if held, %'],
  Object.keys(gc).sort().map((k) => {
    const a = gc[k];
    const real = sum(a, ({ t }) => t.pnl), cf = sum(a, ({ p }) => p.cf[N0]);
    const fall = avg(a, ({ t, fr }) => 100 * fr * (t.entry - t.stop) / t.exit);
    return [k, a.length, share(a.length, s60.length), sgnInt(real), sgnInt(cf), sgnInt(cf - real), p1(fall), p1(avg(a, ({ p }) => p.cfDd[N0]))];
  }));

o('### Counterfactual: no stop at all, hold until TP1 or N days after the exit', '');
o('Whole position, exit at TP1 if it trades, else at the close of day N; same 0.30% commission. Compared with what those same trades really lost.', '');
tbl(['N days', 'Trades', 'Real total %', 'Held total %', 'Held minus real', 'Held: trades that win', 'Held: avg worst drawdown from entry', 'Held: trades that sat through -25% or worse'],
  WINDOWS.map((N) => {
    const s = P.filter(({ p }) => p.cf[N] !== undefined);
    const real = sum(s, ({ t }) => t.pnl), cf = sum(s, ({ p }) => p.cf[N]);
    return [N, s.length, sgnInt(real), sgnInt(cf), sgnInt(cf - real), share(s.filter(({ p }) => p.cf[N] > 0).length, s.length), p1(avg(s, ({ p }) => p.cfDd[N])), share(s.filter(({ p }) => p.cfDd[N] <= -25).length, s.length)];
  }));

// control: the same test from random days in the same stocks. EGX prices drift up in EGP (inflation, devaluation) and the
// universe is today's EGX30/EGX70 (survivors), so "it came back later" has to be read against what any long did.
let seed = 7;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const DRAWS = 5;
const ctrl = (N) => {
  let n = 0, hit = 0, held = 0, wins = 0, real = 0;
  for (const { t, p } of P) {
    if (p.cf[N] === undefined) continue;
    const b = U.bars[t.sym];
    real += t.pnl;
    for (let d = 0; d < DRAWS; d++) {
      let j = -1;
      for (let tries = 0; tries < 50 && j < 0; tries++) {
        const k = Math.floor(rnd() * (b.length - N - 1));
        let ok = true; for (let q = k + 1; q <= k + N; q++) if (jumpIdx[t.sym].has(b[q].date)) { ok = false; break; }
        if (ok) j = k;
      }
      if (j < 0) continue;
      const base = b[j].close, entry = base * t.entry / t.exit, target = base * t.tp1 / t.exit;
      let x = b[j + N].close, got = false;
      for (let q = j + 1; q <= j + N; q++) if (b[q].high >= target) { x = target; got = true; break; }
      const r = 100 * (x - entry) / entry - COMM;
      n++; hit += got; held += r; wins += r > 0;
    }
  }
  return { n, hit: hit / n, heldPerTrade: held / n, wins: wins / n };
};
o('### Control: the same test from random days', '');
o(`For every stopped trade, ${DRAWS} random days in the same stock: does the price rise from that day's close by as much as TP1 was above the real exit, `
  + 'within N days, and what does the "held" rule give there (same entry / exit / TP1 ratios)? If the stopped trades recover no more often than random days, '
  + 'the recovery is market drift (EGX in EGP, today\'s index members), not a sign that the stop was in the wrong place.', '');
tbl(['N days', 'Stopped trades: reached TP1 after exit', 'Random days: reached the same rise', 'Stopped trades: held, avg % per trade', 'Random days: held, avg % per trade', 'Held wins: stopped / random'],
  WINDOWS.map((N) => {
    const s = P.filter(({ p }) => p.cf[N] !== undefined), c = ctrl(N);
    const hitS = s.filter(({ p }) => p.first.tp1 !== undefined && p.first.tp1 <= N).length / s.length;
    return [N, share(hitS * 100, 100), share(c.hit * 100, 100), p2(avg(s, ({ p }) => p.cf[N])), p2(c.heldPerTrade), `${share(s.filter(({ p }) => p.cf[N] > 0).length, s.length)} / ${share(c.wins * 100, 100)}`];
  }));

// by model
o('### The same at 60 days, by model', '');
tbl(['Model', 'Trades', 'Real total %', 'Held total %', 'Shakeouts (A)', 'Stop saved (C)'],
  ['PB', 'TR'].map((m) => {
    const s = s60.filter(({ t }) => t.model === m);
    const a = s.filter((x) => cls(x)[0].startsWith('A')).length, c = s.filter((x) => cls(x)[0].startsWith('C')).length;
    return [m, s.length, sgnInt(sum(s, ({ t }) => t.pnl)), sgnInt(sum(s, ({ p }) => p.cf[N0])), share(a, s.length), share(c, s.length)];
  }));

// 3. winners and hold time
o('## 3. Winners and how long they were held', '');
const hb = [[0, 20, '1-20 days (~1 month)'], [21, 60, '21-60 (1-3 months)'], [61, 120, '61-120 (3-6 months)'], [121, 250, '121-250 (6-12 months)'], [251, Infinity, '> 250 (over a year)']];
const inB = (t, [a, b]) => t.bars >= a && t.bars <= b;
tbl(['Bars held', 'Winners', 'Total win %', '% of total win', 'Avg win %', 'Losers', 'Total loss %', 'Net %'],
  hb.map((h) => {
    const w = winners.filter((t) => inB(t, h)), l = losers.filter((t) => inB(t, h));
    return [h[2], w.length, sgnInt(sum(w, (t) => t.pnl)), share(sum(w, (t) => t.pnl), M.win), p1(avg(w, (t) => t.pnl)), l.length, sgnInt(sum(l, (t) => t.pnl)), sgnInt(sum(w, (t) => t.pnl) + sum(l, (t) => t.pnl))];
  }));
const big = [...winners].sort((a, b) => b.pnl - a.pnl);
const top = (k) => sum(big.slice(0, k), (t) => t.pnl);
o(`Concentration: the top 10 winners make ${share(top(10), M.win)} of the total win, the top 50 ${share(top(50), M.win)}, the top 100 ${share(top(100), M.win)}. `
  + `Without the top 50 winners the net would be ${sgnInt(M.net - top(50))}% (PF ${((M.win - top(50)) / -M.loss).toFixed(2)}).`, '');
o('Losers die fast (stops and CHoCH exits come early), so the short-hold row carries almost all of the loss; that is the shape of any trend system, not a sign that long holds are flukes.', '');
tbl(['Rank', 'Stock', 'Model', 'Opened', 'Closed', 'Bars', 'TPs', 'Exit', 'Result %', 'R'],
  big.slice(0, 15).map((t, k) => [k + 1, t.sym, t.model, t.open, t.close, t.bars, t.tpHit, t.reason, p1(t.pnl), p2(t.r)]));

o('### Trades still open at the end of the data', '');
o(`Not in any total above (the engine, like the Pine panel, counts closed trades only). ${open.length} open; marked at the last close:`, '');
tbl(['Stock', 'Model', 'Opened', 'Bars', 'TPs', 'Open %'], open.sort((a, b) => b.bars - a.bars).map((t) => [t.sym, t.model, t.open, t.bars, t.tpHit, p1(t.openPct)]));

const text = L.join('\n');
if (args.out) fs.writeFileSync(args.out, text);
// one row per losing trade, with the after-exit fields for the ones that never reached TP1
if (args.csv) {
  const byKey = new Map(P.map((x) => [x.t, x]));
  const head = ['stock', 'model', 'opened', 'closed', 'bars', 'exit_type', 'tps_hit', 'result_pct', 'r', 'stop_dist_pct', 'tp1_dist_pct', 'mfe_r',
    'outcome_60d', 'days_to_entry', 'days_to_tp1', 'days_to_tp2', 'days_to_tp3', 'further_fall_60d_pct', ...WINDOWS.map((N) => `held_${N}d_pct`)];
  const rows = [head.join(',')];
  for (const t of [...losers].sort((a, b) => a.pnl - b.pnl)) {
    const x = byKey.get(t), p = x?.p;
    const full60 = p && p.full[N0] && !p.jump;
    const c = full60 ? cls(x) : null;
    const f = (v) => (v === undefined || v === null || !Number.isFinite(v) ? '' : +v.toFixed(2));
    rows.push([t.sym, t.model, t.open, t.close, t.bars, cat(t), t.tpHit, f(t.pnl), f(t.r), f(stopPct(t)), f(tp1Pct(t)), f(t.mfeR),
      c ? c[0].slice(0, 1) : '', p?.first.entry ?? '', p?.first.tp1 ?? '', p?.first.tp2 ?? '', p?.first.tp3 ?? '',
      c ? f(100 * c[1] * (t.entry - t.stop) / t.exit) : '', ...WINDOWS.map((N) => (p ? f(p.cf[N]) : ''))].map((v) => (/[",]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : v)).join(','));
  }
  fs.writeFileSync(args.csv, rows.join('\n') + '\n');
}
process.stdout.write(text + '\n');
