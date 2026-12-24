// Synthetic-data sanity (skeptic checklist): every stock's daily bars are reshuffled in time (each bar keeps its open/high/low/close
// relative to the previous close), so prices become a random walk with the same daily moves. A sound simulator shows no edge here.
// Usage: node synth.mjs [seed] [--nodrift]   (--nodrift removes each stock's mean daily log return: a zero-drift random walk)
import fs from 'node:fs';
import { loadSymbol, loadMeta } from '../../data.mjs';
import { runVariant } from './algo6.mjs';

const DATA = process.env.EGX_DATA || 'G:/tradingViewIndicator/data/egx-div';
const seed = +(process.argv.slice(2).find((a) => !a.startsWith("--")) || 1);
let s = seed * 2654435761 >>> 0 || 1;
const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
const meta = loadMeta(DATA), U = {};
for (const f of fs.readdirSync(DATA)) {
  if (!f.endsWith('.csv') || f.startsWith('_')) continue;
  const sym = f.slice(0, -4), b = loadSymbol(sym, DATA); if (b.length < 260) continue;
  const rel = []; for (let i = 1; i < b.length; i++) { const pc = b[i - 1].close; const r = [b[i].open / pc, b[i].high / pc, b[i].low / pc, b[i].close / pc]; if (r.every((x) => x > 0.6 && x < 1.45)) rel.push(r); }
  if (process.argv.includes('--nodrift')) { const md = Math.exp(rel.reduce((a, r) => a + Math.log(r[3]), 0) / rel.length); for (const r of rel) for (let k = 0; k < 4; k++) r[k] /= md; }
  for (let i = rel.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [rel[i], rel[j]] = [rel[j], rel[i]]; }
  const out = [{ ...b[0] }]; let pc = b[0].close;
  for (let i = 0; i < rel.length; i++) { const [o, h, l, c] = rel[i]; out.push({ date: b[i + 1].date, time: b[i + 1].time, open: pc * o, high: pc * h, low: pc * l, close: pc * c, volume: b[i + 1].volume }); pc *= c; }
  U[sym] = out;
}
const G = (p) => 100 * p.reduce((a, x) => a + Math.log(Math.max(1e-9, 1 + x / 100)), 0) / p.length;
for (const v of ['MOM-126', 'MR-50-2.5', 'TF-50-200', 'PAIR-2', 'BO-55-20', 'MG-1']) {
  const rows = runVariant(v, U, meta).rows; const p = rows.map((r) => r.pnl);
  console.log(`${v.padEnd(10)} synth seed ${seed}: ${p.length} trades, WR ${(100 * p.filter((x) => x > 0).length / p.length).toFixed(1)}%, net/trade ${(p.reduce((a, x) => a + x, 0) / p.length).toFixed(2)}%, G ${G(p).toFixed(2)}%`);
}
