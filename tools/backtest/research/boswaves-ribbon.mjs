// INFORMATION ONLY (user-requested 2026-12-12): does "Trend Target Ribbon [BOSWaves]" help on EGX daily?
// Logic ported 1:1 from its open-source Pine (defaults): ALMA(close, 34, 0.85, 6); stdev(close, 34) (population, as Pine);
// ATR(14) (RMA); slope = (ALMA - ALMA[3]) / ATR. Bull flip: slope > 0.08 and close > ALMA + 0.65*stdev, when trend != 1.
// Bear flip: slope < -0.08 and close < ALMA - 0.65*stdev, when trend != -1. Stop at the flip = lowest low of the prior 12 bars,
// risk clamped to [0.75, 3] ATR; targets at 1R, 2R, 3R, 4R. The indicator has no exit other than the stop and the next flip.
// EGX is long-only, so only bull flips are traded. Fixed before reading results:
//   B1 = full position, exit at the stop (or the open if it gaps below) or at the close of the bear flip.
//   B2 = the indicator's own plan: sell 1/4 at each of 1R..4R; anything left exits at stop or bear flip.
//   FILTER = ONE's own trades split by the ribbon state at ONE's entry bar (trend == 1 vs not).
// Base fills (entry at the signal close, like the ONE engine); a second line subtracts 0.7% per trade (slippage + commission).
// Sets: pre-2020 (trades opened before 2020-01-01) and 2020+. EGX100, all seen data: quasi-OOS at best.
import { loadEgx100 } from '../win-loss-search.mjs';
import { context, runSet } from '../one-validate.mjs';
const D = 'G:/tradingViewIndicator/data/egx-div', CUT = '2020-01-01', COST = 0.7;
const S = loadEgx100(D);
function ribbon(B) {
  const n = B.length, C = B.map((b) => b.close), H = B.map((b) => b.high), L = B.map((b) => b.low);
  const alma = new Array(n).fill(NaN), sd = new Array(n).fill(NaN), atr = new Array(n).fill(NaN), trend = new Array(n).fill(0), bull = new Array(n).fill(false), bear = new Array(n).fill(false);
  const len = 34, m = 0.85 * (len - 1), s = len / 6, w = []; let norm = 0;
  for (let i = 0; i < len; i++) { w[i] = Math.exp(-((i - m) ** 2) / (2 * s * s)); norm += w[i]; }
  for (let i = len - 1; i < n; i++) { let a = 0; for (let k = 0; k < len; k++) a += C[i - len + 1 + k] * w[k]; alma[i] = a / norm;
    let mu = 0; for (let k = i - 33; k <= i; k++) mu += C[k]; mu /= 34; let v = 0; for (let k = i - 33; k <= i; k++) v += (C[k] - mu) ** 2; sd[i] = Math.sqrt(v / 34); }
  let rma = NaN; for (let i = 1; i < n; i++) { const tr = Math.max(H[i] - L[i], Math.abs(H[i] - C[i - 1]), Math.abs(L[i] - C[i - 1]));
    if (i < 14) { rma = (rma !== rma ? 0 : rma) + tr / 14; } else rma = (rma * 13 + tr) / 14; if (i >= 14) atr[i] = rma; }
  let tnd = 0;
  for (let i = 0; i < n; i++) {
    const ok = alma[i] === alma[i] && i >= 3 && alma[i - 3] === alma[i - 3] && atr[i] > 0;
    const slope = ok ? (alma[i] - alma[i - 3]) / atr[i] : 0;
    const bs = ok && slope > 0.08 && C[i] > alma[i] + 0.65 * sd[i], be = ok && slope < -0.08 && C[i] < alma[i] - 0.65 * sd[i];
    if (tnd !== 1 && bs) { tnd = 1; bull[i] = true; } else if (tnd !== -1 && be) { tnd = -1; bear[i] = true; }
    trend[i] = tnd;
  }
  return { trend, bull, bear, atr };
}
const R = {}; for (const s of S.symbols) R[s] = ribbon(S.bars[s]);
function simB(sym, partial) {
  const B = S.bars[sym], r = R[sym], out = [];
  for (let i = 13; i < B.length - 1; i++) {
    if (!r.bull[i]) continue;
    const e = B[i].close; let lo = Infinity; for (let k = i - 12; k < i; k++) lo = Math.min(lo, B[k].low);
    const a = r.atr[i]; if (!(a > 0)) continue;
    const risk = Math.min(Math.max(e - lo, 0.75 * a), 3 * a), stop = e - risk;
    let left = 1, pnl = 0, hit = 0, j = i + 1, why = 'open';
    for (; j < B.length; j++) {
      const b = B[j];
      if (b.low <= stop) { pnl += left * 100 * (Math.min(b.open, stop) / e - 1); left = 0; why = 'stop'; break; }
      if (partial) while (hit < 4 && b.high >= e + (hit + 1) * risk) { pnl += 0.25 * 100 * (hit + 1) * risk / e; left -= 0.25; hit++; }
      if (left <= 1e-9) { why = 'targets'; break; }
      if (r.bear[j]) { pnl += left * 100 * (b.close / e - 1); left = 0; why = 'flip'; break; }
    }
    if (left > 1e-9) continue; // still open at the data end
    out.push({ open: B[i].date, pnl, bars: j - i, why });
    i = j; // one position per stock: next entry only after the exit
  }
  return out;
}
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
function met(p) {
  const w = p.filter((x) => x > 0), l = p.filter((x) => x <= 0), sum = (z) => z.reduce((s, x) => s + x, 0);
  let st = 0, mx = 0; for (const x of p) { st = x <= 0 ? st + 1 : 0; mx = Math.max(mx, st); }
  return { n: p.length, wr: 100 * w.length / p.length, mw: med(w), ml: med(l), pay: (sum(w) / w.length) / (-sum(l) / l.length), s02: 100 * w.filter((x) => x <= 2).length / p.length,
    tw: sum(w), tl: sum(l), net: sum(p), pf: sum(w) / -sum(l), streak: mx, avg: sum(p) / p.length };
}
const f1 = (v) => (v === v ? v.toFixed(1) : '-'), f0 = (v) => Math.round(v).toLocaleString('en-US');
const row = (name, m) => `| ${name} | ${f0(m.n)} | ${f1(m.wr)}% | +${f1(m.mw)}% | ${f1(m.ml)}% | ${m.pay.toFixed(2)} | ${f1(m.s02)}% | ${f0(m.tl)}% | ${f0(m.net)}% | ${m.avg.toFixed(2)}% | ${m.pf.toFixed(2)} | ${m.streak} |`;
const HEAD = ['| Model | Trades | WR | Med win | Med loss | Payoff | 0–2% wins | Total loss | Net | Avg/trade | PF | Streak |', '|---|---|---|---|---|---|---|---|---|---|---|---|'];
// ONE, sorted by open date so streaks are chronological
const X = context(S), one = runSet(S, X).rows.sort((a, b) => (a.open < b.open ? -1 : 1));
const bk = (p) => p.sort((a, b) => (a.open < b.open ? -1 : 1));
const B1 = bk(S.symbols.flatMap((s) => simB(s, false))), B2 = bk(S.symbols.flatMap((s) => simB(s, true)));
const out = [`# Trend Target Ribbon [BOSWaves] on EGX100 daily (info only, base fills; "net of cost" = −${COST}% per trade)`, ''];
for (const [lab, f] of [['Pre-2020 (opened before 2020)', (t) => t.open < CUT], ['2020+', (t) => t.open >= CUT]]) {
  out.push(`## ${lab}`, '', ...HEAD);
  for (const [name, rows] of [['ONE', one], ['B1 ribbon, full hold to flip', B1], ['B2 ribbon, ¼ at 1R..4R', B2]]) {
    const p = rows.filter(f).map((t) => t.pnl); out.push(row(name, met(p)), row(name + ' (net of cost)', met(p.map((x) => x - COST))));
  }
  const inT = one.filter(f).filter((t) => R[t.sym].trend[t.openIdx] === 1).map((t) => t.pnl), outT = one.filter(f).filter((t) => R[t.sym].trend[t.openIdx] !== 1).map((t) => t.pnl);
  out.push(row('ONE, ribbon bullish at entry', met(inT)), row('ONE, ribbon NOT bullish at entry', met(outT)), '');
}
const hold = (rows) => med(rows.map((t) => t.bars));
out.push(`Median hold: B1 ${hold(B1)} bars, B2 ${hold(B2)} bars. B1 exits: ${['stop', 'flip'].map((k) => `${k} ${f1(100 * B1.filter((t) => t.why === k).length / B1.length)}%`).join(', ')}.`);
console.log(out.join('\n'));
