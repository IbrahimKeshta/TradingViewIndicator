// R10 skeptic s7: is the beta skip a size / liquidity skip? Overlap between base F-04L trades flagged by B1-80 (tool beta, tool cuts)
// and by a top-20% ADV20 flag (prior-year cross-sectional 80th pct of each stock's 20-day traded value at its last bar before Y);
// rank correlation of beta with ADV20 at the signal bar; and the EGX30-list share of each flagged set.
import { load9, T9, T10 } from './lib9.mjs';
const L = load9(), C10 = T10.cuts10(L.stocks), E30 = new Set(L.e30 ?? []);
const st = new Map(L.stocks.map((s) => [s.sym, s]));
const adv = (s, i) => { let x = 0; for (let k = i - 19; k <= i; k++) x += s.p.C[k] * (s.bars[k].volume ?? 0); return x / 20; };
const q = (xs, p) => { const a = xs.filter(Number.isFinite).sort((x, y) => x - y), k = (a.length - 1) * p, lo = Math.floor(k), hi = Math.ceil(k); return a[lo] + (a[hi] - a[lo]) * (k - lo); };
const advCut = {}; for (let Y = 2002; Y <= 2026; Y++) { const v = []; for (const s of L.stocks) { const i = T9.features(s).lastBefore(`${Y}-01-01`); if (i >= 251) v.push(adv(s, i)); } advCut[Y] = q(v, 0.8); }
const { E30: E30L } = T9;
const rows = T9.rec08(T9.runAll(L.stocks, T9.fixedRule('F04L'), L.cuts));
let both = 0, onlyB = 0, onlyA = 0, none = 0; const xs = [], ys = []; let bE30 = 0, aE30 = 0;
for (const r of rows) {
  const s = st.get(r.sym), i = r.openIdx, Y = +r.open.slice(0, 4), b = T10.betaAt(s, i), a = adv(s, i);
  const fb = Number.isFinite(b) && b >= C10[Y].beta[80], fa = a >= advCut[Y];
  if (fb && fa) both++; else if (fb) onlyB++; else if (fa) onlyA++; else none++;
  if (fb && E30L.includes(r.sym)) bE30++; if (fa && E30L.includes(r.sym)) aE30++;
  if (Number.isFinite(b) && a > 0) { xs.push(b); ys.push(Math.log(a)); }
}
const rank = (a) => { const o = a.map((x, k) => [x, k]).sort((p, z) => p[0] - z[0]), r = new Array(a.length); o.forEach(([, k], j) => (r[k] = j)); return r; };
const rx = rank(xs), ry = rank(ys), n = xs.length, m = (n - 1) / 2; let sxy = 0, sxx = 0, syy = 0; for (let k = 0; k < n; k++) { sxy += (rx[k] - m) * (ry[k] - m); sxx += (rx[k] - m) ** 2; syy += (ry[k] - m) ** 2; }
console.log(`F-04L base record ${rows.length} trades. Flagged by beta>=80th: ${both + onlyB} (EGX30-list names ${bE30}); by ADV20>=80th: ${both + onlyA} (EGX30-list ${aE30}); both ${both}, beta only ${onlyB}, ADV only ${onlyA}, neither ${none}. Spearman(beta, log ADV20) at the signal bar = ${(sxy / Math.sqrt(sxx * syy)).toFixed(2)} (n ${n}). Share of the base record on EGX30-list names: ${rows.filter((r) => E30L.includes(r.sym)).length}.`);
