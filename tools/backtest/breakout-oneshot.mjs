// Breakout model (first close above the prior N-day high, hybrid exit): the one-shot test of
// docs/superpowers/plans/2026-11-28-breakout-model-test.md.
//
//   node tools/backtest/breakout-oneshot.mjs --data <egx-div> --verify                                   # pre-2020 reproduction (bars cut 2019-12-31)
//   node tools/backtest/breakout-oneshot.mjs --data <egx-div> --final-dir <egx-final> [--out file.md]    # the run (2020+ and the 60 stocks)
import fs from 'node:fs';
import path from 'node:path';
import { cutBars } from './data.mjs';
import { EGX_CFG } from './scan-core.mjs';
import { parseArgs } from './egx100-common.mjs';
import { jumpDays } from './standard-report.mjs';
import { loadEgx100, loadFinal, rowsOf } from './win-loss-search.mjs';

const COMM = 0.30;
export const FINALISTS = { F1: { look: 250, volMult: 0 }, F2: { look: 120, volMult: 1.5 }, F2b: { look: 120, volMult: 0 } };

// ---- series (data through bar i only) -----------------------------------------------------------------------------------
const sma = (a, n) => { const o = new Float64Array(a.length).fill(NaN); let s = 0; for (let i = 0; i < a.length; i++) { s += a[i]; if (i >= n) s -= a[i - n]; if (i >= n - 1) o[i] = s / n; } return o; };
const highest = (a, n) => { const o = new Float64Array(a.length).fill(NaN); for (let i = n - 1; i < a.length; i++) { let h = -Infinity; for (let k = i - n + 1; k <= i; k++) h = Math.max(h, a[k]); o[i] = h; } return o; };
function atr14(bars) {
  const tr = new Float64Array(bars.length);
  for (let i = 0; i < bars.length; i++) { const b = bars[i], pc = i ? bars[i - 1].close : b.close; tr[i] = Math.max(b.high - b.low, Math.abs(b.high - pc), Math.abs(b.low - pc)); }
  return sma(tr, 14);
}
function prep(bars) {
  const C = Float64Array.from(bars, (b) => b.close), H = Float64Array.from(bars, (b) => b.high);
  const V = Float64Array.from(bars, (b) => (Number.isFinite(b.volume) ? b.volume : 0));
  return { bars, C, H, V, sma20: sma(C, 20), atr: atr14(bars), vol20: sma(V, 20), hi: { 120: highest(H, 120), 250: highest(H, 250) } };
}

// Kept exactly as run on 2026-11-28 (the recorded one-shot test). Known edge case, fixed in bo-model.mjs: when the target is
// reached on the 120th bar the rest gets no exit and the trade is dropped as open (one trade in 2,503 on EGX100).
// ---- exit: stop = close <= e - 3a; half banked at e + 2a; rest: close < SMA20 (from the 4th bar), stop, or 120-bar cap --------
function exitAt(p, i0, e, a) {
  const N = 120, stp = e - 3 * a, tgt = e + 2 * a;
  const rest = (j0) => { for (let i = j0 + 1; i < p.C.length && i <= i0 + N; i++) if (p.C[i] <= stp || (i > i0 + 3 && p.C[i] < p.sma20[i]) || i === i0 + N) return { j: i, price: p.C[i] }; return null; };
  for (let i = i0 + 1; i < p.C.length && i <= i0 + N; i++) {
    if (p.C[i] <= stp) return { j: i, price: p.C[i] };
    if (p.H[i] >= tgt) { const r = rest(i); return r ? { j: r.j, price: 0.5 * tgt + 0.5 * r.price } : null; }
    if (i === i0 + N) return { j: i, price: p.C[i] };
  }
  return null; // still open at the end of the data: not counted
}

export function breakoutRows(U, { look, volMult }, { nextOpen = false } = {}) {
  const J = jumpDays(U), rows = [];
  for (const s of U.symbols) {
    const p = prep(U.bars[s]), hi = p.hi[look], n = p.C.length;
    let busyUntil = -1;
    for (let i = 260; i < n - 2; i++) {
      if (i <= busyUntil) continue;
      if (!(p.atr[i] / p.C[i] >= 0.005) || !(p.vol20[i - 1] > 0)) continue;
      if (!(p.C[i] > hi[i - 1] && p.C[i - 1] <= hi[i - 2] && (volMult === 0 || p.V[i] > volMult * p.vol20[i - 1]))) continue;
      const i0 = nextOpen ? i + 1 : i, e = nextOpen ? p.bars[i + 1].open : p.C[i];
      const x = exitAt(p, i0, e, p.atr[i]);
      if (!x) continue;
      busyUntil = x.j;
      const r = { sym: s, open: p.bars[i].date, close: p.bars[x.j].date, t: p.bars[i].time, pnl: 100 * (x.price / e - 1) - COMM, bars: x.j - i };
      if (!(J[s] || []).some((d) => d > r.open && d <= r.close)) rows.push(r);
    }
  }
  return rows;
}

export function met(rs) {
  let w = 0, l = 0, nw = 0;
  for (const r of rs) { if (r.pnl > 0) { w += r.pnl; nw++; } else l += r.pnl; }
  const n = rs.length;
  let streak = 0, cur = 0, eq = 0, peak = 0, dd = 0;
  for (const r of [...rs].sort((a, b) => a.t - b.t || (a.sym < b.sym ? -1 : 1))) { cur = r.pnl <= 0 ? cur + 1 : 0; streak = Math.max(streak, cur); eq += r.pnl; peak = Math.max(peak, eq); dd = Math.min(dd, eq - peak); }
  return { n, wr: n ? 100 * nw / n : 0, pf: l ? w / -l : 99, aw: nw ? w / nw : 0, al: n - nw ? l / (n - nw) : 0, win: w, loss: l, net: w + l, streak, dd };
}
export function verdict(b, c) {
  const others = b.pf > c.pf && b.net >= c.net && b.n >= 0.5 * c.n && b.loss > c.loss; // loss is negative: > means smaller in size
  const miss = [b.wr >= 70 ? '' : 'win rate', b.pf > c.pf ? '' : 'PF', b.net >= c.net ? '' : 'net', b.n >= 0.5 * c.n ? '' : 'trades', b.loss > c.loss ? '' : 'total loss'].filter(Boolean);
  if (b.wr >= 70 && others) return 'PASS';
  if (b.wr >= 65 && others) return 'QUALIFIED (better, 70% missed)';
  return 'FAIL (' + miss.join(', ') + ')';
}

const fmt = (x) => [x.n, x.wr.toFixed(1) + '%', x.pf.toFixed(2), '+' + x.aw.toFixed(1) + '%', x.al.toFixed(1) + '%',
  Math.round(x.loss).toLocaleString('en-US') + '%', (x.net >= 0 ? '+' : '') + Math.round(x.net).toLocaleString('en-US') + '%', x.streak, Math.round(x.dd).toLocaleString('en-US') + '%'];
const HEAD = ['Model', 'Trades', 'Win rate', 'PF', 'Avg win', 'Avg loss', 'Total loss', 'Net', 'Losing streak', 'Max DD'];

function main() {
  const args = parseArgs();
  const L = [], o = (...s) => L.push(...(s.length ? s : ['']));
  const tbl = (rows) => { o('| ' + HEAD.join(' | ') + ' | Verdict |', '|' + '---|'.repeat(HEAD.length + 1)); for (const r of rows) o('| ' + r.join(' | ') + ' |'); o(); };
  const U = loadEgx100(path.resolve(args.data));

  if (args.verify) {
    const C = { ...U, bars: Object.fromEntries(U.symbols.map((s) => [s, cutBars(U.bars[s], { endDate: '2019-12-31' })])) };
    for (const s of C.symbols) if (C.bars[s].length && C.bars[s].at(-1).date > '2019-12-31') throw new Error('cut failed ' + s);
    const rs = breakoutRows(C, FINALISTS.F2);
    const t = met(rs.filter((r) => r.open < '2015-01-01')), v = met(rs.filter((r) => r.open >= '2015-01-01'));
    console.log(`F2 2001-14: ${t.n} trades, ${t.wr.toFixed(1)}% win, net ${t.net.toFixed(0)}% | 2015-19: ${v.n}, ${v.wr.toFixed(1)}%, net ${v.net.toFixed(0)}%`);
    const ok = t.n === 700 && t.wr.toFixed(1) === '75.4' && Math.round(t.net) === 4084 && v.n === 383 && v.wr.toFixed(1) === '70.5' && Math.round(v.net) === 1645;
    console.log(ok ? 'REPRODUCED' : 'MISMATCH: stop');
    process.exit(ok ? 0 : 1);
  }

  const sets = [
    ['(a) EGX100, trades opened 2020-01-01 onward', U, (r) => r.open >= '2020-01-01'],
    ['(b) 60 stocks outside EGX100, full history', loadFinal(path.resolve(args['final-dir']), path.resolve(args.data)), () => true],
  ];
  const verdicts = {};
  for (const [name, S, keep] of sets) {
    const cur = met(rowsOf(S, EGX_CFG(true), jumpDays(S)).filter(keep));
    o(`## ${name}`, '');
    const rows = [['current ICT (EGX Daily)', ...fmt(cur), '']];
    for (const [k, f] of Object.entries(FINALISTS)) {
      const b = met(breakoutRows(S, f).filter(keep)), v = verdict(b, cur);
      (verdicts[k] ||= []).push(v);
      rows.push([`**${k}** (${f.look}-day high${f.volMult ? ', volume > 1.5x' : ''})`, ...fmt(b), `**${v}**`]);
    }
    for (const [k, f] of Object.entries(FINALISTS)) rows.push([`${k}, entry at next open (sensitivity)`, ...fmt(met(breakoutRows(S, f, { nextOpen: true }).filter(keep))), '']);
    tbl(rows);
  }
  o('## Verdict', '');
  for (const [k, v] of Object.entries(verdicts)) o(`- **${k}**: (a) ${v[0]}; (b) ${v[1]} → ${v.every((x) => x === 'PASS') ? '**adopted as the proposal**' : 'not adopted'}`);
  const text = L.join('\n');
  if (args.out) fs.writeFileSync(args.out, text + '\n');
  process.stdout.write(text + '\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))) main();
