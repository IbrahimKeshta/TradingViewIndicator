// INFORMATION ONLY (user-requested 2026-12-12): do MFI / RSI / CMF / volume at entry separate One Position's early stop-outs
// (stopped before +3 ATR) from the rest? Rules fixed before reading results:
//   - Features on the signal bar (causal, bars up to and including the entry decision close): MFI(14), RSI(14), CMF(20),
//     volume / SMA20(volume), and a RANDOM feature as the control (20 seeds give the noise band).
//   - DISCOVERY = trades closed before 2020-01-01: quintile cut points come from here; the "skip" rule = skip the quintile with
//     the highest early-stop rate on DISCOVERY (one quintile per feature, nothing else tuned).
//   - CHECK = trades opened 2020-01-01+ (seen in earlier rounds, so quasi-OOS only): same cuts, same skipped quintile, applied once.
//   - A feature is useful only if its DISCOVERY quintile spread in early-stop rate beats the random band (95th pct) AND the skip
//     rule lowers total loss on CHECK without cutting net by more than the trades it removes would imply.
// Base fills (engine), EGX100. Entries are shared by ONE and F-04, so this applies to both.
import { loadEgx100 } from '../win-loss-search.mjs';
import { context, runSet } from '../one-validate.mjs';
const D = 'G:/tradingViewIndicator/data/egx-div', CUT = '2020-01-01';
const S = loadEgx100(D), X = context(S), rows = runSet(S, X).rows;
const k0 = Object.keys(S.bars[S.symbols[0]][0]);
const g = (b, ...ks) => { for (const k of ks) if (b[k] !== undefined) return b[k]; return NaN; };
const F = {};
for (const s of S.symbols) {
  const B = S.bars[s], n = B.length;
  const H = B.map((b) => g(b, 'high', 'h')), L = B.map((b) => g(b, 'low', 'l')), C = B.map((b) => g(b, 'close', 'c')), V = B.map((b) => g(b, 'volume', 'vol', 'v'));
  const tp = C.map((c, i) => (H[i] + L[i] + c) / 3), mfi = new Array(n).fill(NaN), rsi = new Array(n).fill(NaN), cmf = new Array(n).fill(NaN), vr = new Array(n).fill(NaN);
  for (let i = 14; i < n; i++) { let p = 0, q = 0; for (let j = i - 13; j <= i; j++) { const f = tp[j] * V[j], d = tp[j] - tp[j - 1]; if (d > 0) p += f; else if (d < 0) q += f; } mfi[i] = q === 0 ? (p === 0 ? NaN : 100) : 100 - 100 / (1 + p / q); }
  let ag = 0, al = 0; for (let i = 1; i < n; i++) { const d = C[i] - C[i - 1], up = Math.max(d, 0), dn = Math.max(-d, 0); if (i <= 14) { ag += up / 14; al += dn / 14; } else { ag = (ag * 13 + up) / 14; al = (al * 13 + dn) / 14; } if (i >= 14) rsi[i] = al === 0 ? 100 : 100 - 100 / (1 + ag / al); }
  for (let i = 19; i < n; i++) { let a = 0, b = 0, vs = 0; for (let j = i - 19; j <= i; j++) { const r = H[j] - L[j]; a += r > 0 ? ((C[j] - L[j]) - (H[j] - C[j])) / r * V[j] : 0; b += V[j]; vs += V[j]; } cmf[i] = b > 0 ? a / b : NaN; vr[i] = vs > 0 ? V[i] / (vs / 20) : NaN; }
  F[s] = { MFI14: mfi, RSI14: rsi, CMF20: cmf, VOLx: vr };
}
let seed = 1; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const T = rows.map((t) => ({ t, early: t.reason === 'Stop' && !t.targetHit, f: Object.fromEntries(Object.entries(F[t.sym]).map(([k, a]) => [k, a[t.openIdx]])) }));
const disc = T.filter((x) => x.t.close < CUT), chk = T.filter((x) => x.t.open >= CUT);
const qcuts = (a) => { const s = a.filter((v) => v === v).sort((x, y) => x - y); return [0.2, 0.4, 0.6, 0.8].map((p) => s[Math.floor(p * (s.length - 1))]); };
const qOf = (v, c) => (v !== v ? -1 : c.filter((x) => v > x).length);
const stats = (a) => { const w = a.filter((x) => x.t.pnl > 0), los = a.filter((x) => x.t.pnl <= 0); const sum = (z) => z.reduce((s, x) => s + x.t.pnl, 0);
  return { n: a.length, early: a.length ? 100 * a.filter((x) => x.early).length / a.length : NaN, wr: a.length ? 100 * w.length / a.length : NaN, net: sum(a), loss: sum(los), avg: a.length ? sum(a) / a.length : NaN }; };
const spreadOf = (set, key, cuts) => { const r = [0, 1, 2, 3, 4].map((q) => stats(set.filter((x) => qOf(x.f[key], cuts) === q)).early); return { r, spread: Math.max(...r) - Math.min(...r), worst: r.indexOf(Math.max(...r)) }; };
// random control band
const sp = []; for (let k = 0; k < 20; k++) { seed = 1000 + k; disc.forEach((x) => (x.f.RND = rnd())); sp.push(spreadOf(disc, 'RND', qcuts(disc.map((x) => x.f.RND))).spread); }
sp.sort((a, b) => a - b); const band95 = sp[Math.floor(0.95 * (sp.length - 1))];
const f1 = (v) => (v === v ? v.toFixed(1) : '-'), f0 = (v) => Math.round(v).toLocaleString('en-US');
const out = [];
const o = (s) => out.push(s);
o(`# Entry money-flow vs early stop-outs (info only, base fills, EGX100) — ${rows.length} ONE trades; DISCOVERY ${disc.length}, CHECK ${chk.length}`);
o(`Early stop-out rate: DISCOVERY ${f1(stats(disc).early)}%, CHECK ${f1(stats(chk).early)}%. Random-feature quintile spread (20 seeds): median ${f1(sp[10])} pts, 95th pct ${f1(band95)} pts.`);
o(''); o('| Feature | DISCOVERY early-stop % by quintile (Q1 low → Q5 high) | Spread | Beats random? | CHECK early-stop % by quintile | Skipped Q (worst on DISC) |'); o('|---|---|---|---|---|---|');
const skip = {};
for (const key of ['MFI14', 'RSI14', 'CMF20', 'VOLx']) {
  const cuts = qcuts(disc.map((x) => x.f[key])), d = spreadOf(disc, key, cuts), c = spreadOf(chk, key, cuts); skip[key] = { cuts, q: d.worst, beats: d.spread > band95 };
  o(`| ${key} | ${d.r.map(f1).join(' / ')} | ${f1(d.spread)} | ${d.spread > band95 ? 'yes' : 'no'} | ${c.r.map(f1).join(' / ')} | Q${d.worst + 1} (cuts ${cuts.map((v) => v.toFixed(2)).join(', ')}) |`);
}
o(''); o('## Skip rule applied once on CHECK (2020+)'); o('| Model | Trades | Early-stop % | WR | Total loss | Net | Avg/trade |'); o('|---|---|---|---|---|---|---|');
const b = stats(chk); o(`| ONE (no filter) | ${b.n} | ${f1(b.early)}% | ${f1(b.wr)}% | ${f0(b.loss)}% | ${f0(b.net)}% | ${b.avg.toFixed(2)}% |`);
for (const [key, s] of Object.entries(skip)) { const a = stats(chk.filter((x) => qOf(x.f[key], s.cuts) !== s.q)); o(`| ONE skip ${key} Q${s.q + 1} | ${a.n} | ${f1(a.early)}% | ${f1(a.wr)}% | ${f0(a.loss)}% | ${f0(a.net)}% | ${a.avg.toFixed(2)}% |`); }
o(''); o('## Same skip rule on DISCOVERY (in-sample, for reference)'); o('| Model | Trades | Early-stop % | WR | Total loss | Net | Avg/trade |'); o('|---|---|---|---|---|---|---|');
const bd = stats(disc); o(`| ONE (no filter) | ${bd.n} | ${f1(bd.early)}% | ${f1(bd.wr)}% | ${f0(bd.loss)}% | ${f0(bd.net)}% | ${bd.avg.toFixed(2)}% |`);
for (const [key, s] of Object.entries(skip)) { const a = stats(disc.filter((x) => qOf(x.f[key], s.cuts) !== s.q)); o(`| ONE skip ${key} Q${s.q + 1} | ${a.n} | ${f1(a.early)}% | ${f1(a.wr)}% | ${f0(a.loss)}% | ${f0(a.net)}% | ${a.avg.toFixed(2)}% |`); }
o(''); o(`<!-- bar keys: ${k0.join(',')} -->`);
console.log(out.join('\n'));
