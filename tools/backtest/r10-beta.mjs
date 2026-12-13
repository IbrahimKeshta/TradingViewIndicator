// Round 10 "stock-level market sensitivity" (protocol docs/backtests/2026-12-13-r10-protocol.md, commit a9bdc9e). Research only:
// Pine, ThndrX and the shipped model are not touched. EXAM stocks are never loaded by the researcher.
//
//   node tools/backtest/r10-beta.mjs --data <egx-div> --extra <egx-div-extra> --step wf        [--out f.md] [--json f.json]
//   node tools/backtest/r10-beta.mjs --data <egx-div> --extra <egx-div-extra> --step synthetic [--out f.md]
//   node tools/backtest/r10-beta.mjs ... --exam --confirm-exam --model <id>   # coordinator only; never run by the researcher
//
// ---- Operational definitions, written and committed before any round-10 result was read ----------------------------------------
// Everything not stated here is round 9 (tools/backtest/r9-stocks.mjs header): universe (EGX100 + 96 OPEN extras), fills, bases
//   ONE and F-04L, record 2008..2026, groups, selection rule, gate G1-G8 and PROMISING margins, controls, shuffle seeds.
// Features at signal bar i: beta(i) = r9 features().beta (250 trailing bars, days where both the stock and EGX30 have a bar, >= 150
//   matched days); corr(i) = Pearson correlation of the same two return series (same window, same NaN rule).
// Year cut-offs (prior years only): q-th percentile (linear interpolation) of each universe stock's value at its last bar before
//   Y-01-01, over stocks where it is defined. NaN never skips.
// Variants (per base b in O, F): b:B1-q skip a signal if beta(i) >= cut_beta(Y, q); b:B2-q skip if corr(i) >= cut_corr(Y, q);
//   q in {70, 80, 90}; neighbours 70<->80<->90 within the family. b:C = per training window, the best qualifying B variant + the best
//   qualifying round-9 fixed variant of that window (r9 qualification rule, r9 neighbours), only when both exist; it must qualify on
//   its own rows. A skipped signal is not a signal (the stock stays free); combined with r9 S5 the rule also applies to re-entries.
//   Selectable slots per base: 6 B + C = 7; both bases 14 <= 20. Round-9 fixed variants are evaluated only to build C.
// Random-entry control: random entries take the year's pick exits (the r9 knobs of a C combo; the base otherwise); B filters do not
//   apply to random entries (as r9 S2 / S3).
// Synthetic sanity (once for the B rule type): r9 stepSynthetic's shuffled EGX100 bars, the bases and B1-80 / B2-80 on each base,
//   against their same-stock random control (5 seeds).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from './egx100-common.mjs';
import { spansJump } from './standard-report.mjs';
import { rng } from './one-validate.mjs';
import { liquidAt } from './loss-before-target.mjs';
import { splitExtra, CUT } from './research-split.mjs';
import { loadList } from './rd-breakout.mjs';
import { asOf } from './r5-hybrid.mjs';
import { ctx6, chain, trainRows, YEARS, WF_FROM, TRAIN_FROM } from './r6-f04.mjs';
import { equalCount } from './r7-f04.mjs';
import { streakExit } from './r8-f04.mjs';
import { load, checkParity, metrics, tables, slim, basic, rec08, runAll, simOf, spec as spec9, SLOTS as SLOTS9, neighbours as nb9, quantile, gate9,
  groupCheck, namedCheck, randomControl9, NAMED, BASE_ID, RULES9, features, shuffleBars, yearCuts } from './r9-stocks.mjs';

export const CAP = 20;
export const QS = [70, 80, 90];
export const FAMS10 = ['B1', 'B2'];
export const slots10 = (b) => [...FAMS10.flatMap((f) => QS.map((q) => `${b}:${f}-${q}`)), `${b}:C`];
export const SLOTS10 = { O: slots10('O'), F: slots10('F') };
if (SLOTS10.O.length + SLOTS10.F.length > CAP) throw new Error('variant cap exceeded');
export function neighbours10(id) {
  const [b, fq] = id.split(':'), [f, qs] = fq.split('-'), k = QS.indexOf(+qs);
  if (!FAMS10.includes(f) || k < 0) throw new Error('unknown ' + id);
  return [QS[k - 1], QS[k + 1]].filter((x) => x != null).map((q) => `${b}:${f}-${q}`);
}
// concrete ids: 'ONE' | 'F04L' | r9 ids | '<b>:B1-q' | '<b>:B2-q' | '<b>:B1-q+<r9 parts>'
export function spec10(id) {
  if (id === 'ONE' || id === 'F04L') return spec9(id);
  const [b, rest] = id.split(':'), parts = rest.split('+'), k = {}, s9 = [];
  for (const p of parts) { const [f, v] = p.split('-'); if (f === 'B1') k.b1 = +v; else if (f === 'B2') k.b2 = +v; else s9.push(p); }
  const base = s9.length ? spec9(`${b}:${s9.join('+')}`) : { base: b, k: {} };
  if (!BASE_ID[b]) throw new Error('unknown base ' + id);
  return { base: b, k: Object.freeze({ ...base.k, ...k }) };
}
export const describe10 = (id) => {
  if (id.endsWith(':C')) return `${BASE_ID[id[0]]}; per window best B + best round-9 variant`;
  const s = spec10(id), p = [];
  if (s.k.b1 != null) p.push(`skip if beta ≥ ${s.k.b1}th pct`); if (s.k.b2 != null) p.push(`skip if corr ≥ ${s.k.b2}th pct`);
  const r9 = Object.keys(s.k).filter((x) => x.startsWith('s')); if (r9.length) p.push('+ r9 ' + r9.map((x) => `${x.toUpperCase()}=${s.k[x]}`).join(', '));
  return `${BASE_ID[s.base]}; ${p.join('; ')}`;
};

// ---- features ----------------------------------------------------------------------------------------------------------------------
export function corrAt(st, i) {
  if (!st._c10) st._c10 = new Map();
  if (st._c10.has(i)) return st._c10.get(i);
  const IX = st.IX, p = st.p, C = p.C;
  let v = NaN;
  if (IX && i >= 251) {
    const xs = [], ys = [];
    for (let k = i - 249; k <= i; k++) {
      const dk = p.bars[k].date, a = asOf(IX.dates, dk), b = asOf(IX.dates, p.bars[k - 1].date);
      if (a < 1 || b < 0 || a === b || IX.dates[a] !== dk) continue;
      xs.push(Math.log(IX.c[a] / IX.c[b])); ys.push(Math.log(C[k] / C[k - 1]));
    }
    if (xs.length >= 150) {
      const mx = xs.reduce((s, x) => s + x, 0) / xs.length, my = ys.reduce((s, x) => s + x, 0) / ys.length;
      let sxy = 0, sxx = 0, syy = 0; for (let q = 0; q < xs.length; q++) { const a = xs[q] - mx, b = ys[q] - my; sxy += a * b; sxx += a * a; syy += b * b; }
      v = sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : NaN;
    }
  }
  st._c10.set(i, v); return v;
}
export function betaAt(st, i) { if (!st._b10) st._b10 = new Map(); if (!st._b10.has(i)) st._b10.set(i, features(st).beta(i)); return st._b10.get(i); }
export function cuts10(stocks, years = Array.from({ length: 26 }, (_, k) => 2001 + k)) {
  const out = {};
  for (const Y of years) {
    const be = [], co = [];
    for (const st of stocks) { const i = features(st).lastBefore(`${Y}-01-01`); if (i < 251) continue; const b = betaAt(st, i), c = corrAt(st, i); if (Number.isFinite(b)) be.push(b); if (Number.isFinite(c)) co.push(c); }
    out[Y] = { beta: Object.fromEntries(QS.map((q) => [q, quantile(be, q / 100)])), corr: Object.fromEntries(QS.map((q) => [q, quantile(co, q / 100)])), n: be.length };
  }
  return out;
}
export const makeHook = (C10) => (st, k, i) => {
  if (k.b1 == null && k.b2 == null) return true;
  const Y = +st.p.bars[i].date.slice(0, 4), c = C10[Y];
  if (k.b1 != null) { const v = betaAt(st, i), cut = c?.beta?.[k.b1]; if (Number.isFinite(v) && Number.isFinite(cut) && v >= cut) return false; }
  if (k.b2 != null) { const v = corrAt(st, i), cut = c?.corr?.[k.b2]; if (Number.isFinite(v) && Number.isFinite(cut) && v >= cut) return false; }
  return true;
};

// ---- selection ---------------------------------------------------------------------------------------------------------------------
export function selectYear10(Y, b, rowsOf) {
  const cache = new Map(), base = BASE_ID[b];
  const score = (id) => {
    if (!cache.has(id)) { const tr = trainRows(rowsOf(id), Y), s = simOf(tr, TRAIN_FROM); cache.set(id, { id, ...basic(tr), cagr: s.cagr, dd: s.dd, streak: streakExit(tr).n }); }
    return cache.get(id);
  };
  const B = score(base), wrMin = b === 'O' ? B.wr - 3 : B.wr;
  const better = (s) => s.n > 0 && s.lossPT > B.lossPT && s.netPT > B.netPT;
  const own = (s) => better(s) && s.loss > B.loss && s.wr >= wrMin && s.streak <= B.streak && s.dd >= B.dd;
  const judge = (id, nb) => { const s = score(id), nbs = nb.map((x) => ({ id: x, ok: better(score(x)) })); return { slot: id, ...s, nb: nbs, robust: nbs.every((x) => x.ok), qualifies: own(s) && nbs.every((x) => x.ok) }; };
  const fixed = SLOTS10[b].filter((id) => !id.endsWith(':C')).map((id) => judge(id, neighbours10(id)));
  const r9 = SLOTS9[b].filter((id) => !id.endsWith(':S6')).map((id) => judge(id, nb9(id)));
  const bestOf = (a) => a.filter((s) => s.qualifies).reduce((x, s) => (!x || s.cagr > x.cagr ? s : x), null);
  const bB = bestOf(fixed), b9 = bestOf(r9), scores = [...fixed];
  let cId = null;
  if (bB && b9) { cId = `${bB.slot}+${b9.slot.split(':')[1]}`; const s = score(cId); scores.push({ slot: `${b}:C`, id: cId, ...s, nb: [], robust: true, qualifies: own(s) }); }
  const top = bestOf(scores);
  return { Y, b, base: B, scores, bestB: bB?.slot ?? null, best9: b9?.slot ?? null, cId,
    pickSlot: top ? top.slot : base, pick: top ? (top.slot.endsWith(':C') ? top.id : top.slot) : base, fallback: !top };
}
export const recordRule10 = (picks) => { const m = new Map(picks.map((p) => [String(p.Y), spec10(p.pick)])); return (d) => m.get(d.slice(0, 4)) || m.get(String(picks[0].Y)); };

// ---- formatting ---------------------------------------------------------------------------------------------------------------------
const fi = (x) => Math.round(x).toLocaleString('en-US');
const sg = (x, d = 0) => (!Number.isFinite(x) ? '—' : (x >= 0 ? '+' : '−') + (d ? Math.abs(x).toFixed(d) : fi(Math.abs(x))));
const f1 = (x, d = 1) => (Number.isFinite(x) ? x.toFixed(d) : '—');
const yn = (x) => (x ? '✅' : '❌');

// ---- steps ----------------------------------------------------------------------------------------------------------------------------
function stepWf(L, o) {
  const C10 = cuts10(L.stocks), hook = makeHook(C10), cache = new Map(), J = { bases: {} };
  const rowsOf = (id) => { if (!cache.has(id)) { const s = spec10(id), r = { base: s.base, k: s.k }; cache.set(id, runAll(L.stocks, () => r, L.cuts, { hook })); } return cache.get(id); };
  o('## 1. Parity and baseline reproduction', ''); J.parity = checkParity(L, rowsOf, o);
  o('Year cut-offs (prior years only): ' + [2008, 2012, 2016, 2020, 2024, 2026].map((Y) => `${Y}: beta 70/80/90th ${QS.map((q) => f1(C10[Y].beta[q], 2)).join('/')}, corr ${QS.map((q) => f1(C10[Y].corr[q], 2)).join('/')} (${C10[Y].n} stocks)`).join('; ') + '.', '');
  J.cuts = C10;
  o('## 2. Whole-record log of every B variant (2008–2026, hindsight, information only; the walk-forward never reads this)', '');
  for (const b of ['O', 'F']) {
    const base = BASE_ID[b], list = [[base, metrics(rec08(rowsOf(base)), WF_FROM)]];
    for (const id of SLOTS10[b].filter((x) => !x.endsWith(':C'))) list.push([id, metrics(rec08(rowsOf(id)), WF_FROM)]);
    o(`### Base ${base}`, '', '🟢/🔴 vs the base (first row).', ''); tables(o, list);
    J.bases[b] = { log: Object.fromEntries(list.map(([k, m]) => [k, slim(m)])) };
  }
  o('Variant definitions: ' + [...SLOTS10.O, ...SLOTS10.F].map((id) => `${id} = ${describe10(id)}`).join('; ') + '.', '');
  for (const b of ['O', 'F']) {
    const base = BASE_ID[b], picks = YEARS.map((Y) => selectYear10(Y, b, rowsOf));
    const rec = chain(picks.map((p) => ({ Y: p.Y, pick: p.pick })), rowsOf), baseR = rec08(rowsOf(base));
    const mb = metrics(baseR, WF_FROM), mv = metrics(rec, WF_FROM);
    o(`## 3${b === 'O' ? 'a' : 'b'}. Walk-forward on base ${base} (picks from trades CLOSED before each test year; real fills)`, '',
      '| Year | Base train loss/t / net/t / WR / streak / DD | Best B | Best r9 | C | Pick | Pick train loss/t / net/t / WR / streak / DD / CAGR | Qualifying |', '|---|---|---|---|---|---|---|---|');
    for (const pk of picks) {
      const ps = pk.scores.find((s) => s.slot === pk.pickSlot), B = pk.base;
      o(`| ${pk.Y} | ${sg(B.lossPT, 2)} / ${sg(B.netPT, 2)} / ${B.wr.toFixed(1)}% / ${B.streak} / ${B.dd.toFixed(1)}% | ${pk.bestB || '—'} | ${pk.best9 || '—'} | ${pk.cId || '—'} | ${pk.fallback ? `none → ${base}` : pk.pick} | ${ps ? `${sg(ps.lossPT, 2)} / ${sg(ps.netPT, 2)} / ${ps.wr.toFixed(1)}% / ${ps.streak} / ${ps.dd.toFixed(1)}% / ${ps.cagr.toFixed(1)}%` : '—'} | ${pk.scores.filter((s) => s.qualifies).length} / ${pk.scores.length} |`);
    }
    o('', 'Why B slots failed to qualify (counts per year: loss/t, net/t, total loss, WR, streak, DD, robustness): ' + picks.map((pk) => {
      const B = pk.base, fx = pk.scores.filter((s) => !s.slot.endsWith(':C')), wrMin = b === 'O' ? B.wr - 3 : B.wr;
      return `${pk.Y} ${[fx.filter((s) => !(s.lossPT > B.lossPT)).length, fx.filter((s) => !(s.netPT > B.netPT)).length, fx.filter((s) => !(s.loss > B.loss)).length, fx.filter((s) => !(s.wr >= wrMin)).length, fx.filter((s) => !(s.streak <= B.streak)).length, fx.filter((s) => !(s.dd >= B.dd)).length, fx.filter((s) => !s.robust).length].join('/')}`;
    }).join('; ') + '.', '');
    const split = { e30: groupCheck(rec, baseR, L.e30), e70: groupCheck(rec, baseR, L.sample) }, named = namedCheck(rec, baseR);
    const eq = equalCount(rec, baseR), rnd = randomControl9(L.stocks, L.cuts, rec, picks, 20, recordRule10);
    const g = gate9(mb, mv, b === 'O', split, named, rnd, eq);
    o(`### Full metrics (base ${base}; PICK = walk-forward record)`, '');
    const sets = [['A. Whole record 2008–2026 (gate set)', () => true, WF_FROM], ['B. Opened 2020+', (r) => r.open >= CUT, CUT], ['C. EGX30 group', (r) => L.e30.includes(r.sym), WF_FROM],
      ['D. EGX70 sample', (r) => L.sample.includes(r.sym), WF_FROM], ['E. Named six', (r) => NAMED.includes(r.sym), WF_FROM], ['F. Extras only', (r) => L.ext.has(r.sym), WF_FROM]];
    const JS = {};
    for (const [nm, f, from] of sets) { const list = [[base, metrics(baseR.filter(f), from)], ['PICK', metrics(rec.filter(f), from)]]; o(`#### ${nm}`, ''); tables(o, list); JS[nm] = Object.fromEntries(list.map(([k, m]) => [k, slim(m)])); }
    o('### Validation', '',
      `- Split check (total loss / loss per trade / net per trade vs base): EGX30 ${sg(split.e30.a.loss)}% vs ${sg(split.e30.b.loss)}%, ${sg(split.e30.a.lossPT, 2)} vs ${sg(split.e30.b.lossPT, 2)}, ${sg(split.e30.a.netPT, 2)} vs ${sg(split.e30.b.netPT, 2)} → ${yn(split.e30.ok)}; EGX70 sample ${sg(split.e70.a.loss)}% vs ${sg(split.e70.b.loss)}%, ${sg(split.e70.a.lossPT, 2)} vs ${sg(split.e70.b.lossPT, 2)}, ${sg(split.e70.a.netPT, 2)} vs ${sg(split.e70.b.netPT, 2)} → ${yn(split.e70.ok)}.`,
      `- Named stocks (net per trade and total loss vs base): ${named.per.map((x) => `${x.sym} ${x.a.n} tr ${sg(x.a.netPT, 2)} vs ${sg(x.b.netPT, 2)}, loss ${sg(x.a.loss)} vs ${sg(x.b.loss)} ${yn(x.ok)}`).join('; ')}. Improved ${named.nOk}/6; other stocks' net ${sg(named.othersNet)}% vs ${sg(named.othersBase)}% ${yn(named.othersOk)} → ${yn(named.ok)}.`,
      `- Random entry, same stocks (20 seeds, each year's pick exits): mean ${fi(rnd.n)} trades, WR ${rnd.wr.toFixed(1)}%, net/trade ${sg(rnd.netPT, 2)}%, sized ${rnd.cagr.toFixed(2)}% / ${rnd.dd.toFixed(1)}% (CAGR range ${Math.min(...rnd.seeds.map((s) => s.cagr)).toFixed(2)}…${Math.max(...rnd.seeds.map((s) => s.cagr)).toFixed(2)}%) vs PICK shuffle-mean ${mv.shf.cagr.toFixed(2)}%, net/trade ${sg(mv.netPT, 2)}% → needs ≥ ${(rnd.cagr + 1).toFixed(2)}% and > ${sg(rnd.netPT, 2)}%: ${yn(mv.shf.cagr >= rnd.cagr + 1 && mv.netPT > rnd.netPT)}.`,
      `- Equal-count top-trade removal (k = ${eq.k}): sized CAGR PICK ${eq.pick0.toFixed(2)}% vs base ${eq.one0.toFixed(2)}% → after removal ${eq.pickK.toFixed(2)}% vs ${eq.oneK.toFixed(2)}%: **${eq.ok ? 'not flipped' : 'FLIPPED'}** (margin ${eq.margin.toFixed(2)}).`,
      `- Tie-order shuffle (20 seeds): PICK sized CAGR ${mv.shf.cagrMin.toFixed(1)}…${mv.shf.cagrMax.toFixed(1)}% (mean ${mv.shf.cagr.toFixed(2)}), DD ${mv.shf.ddMin.toFixed(1)}…${mv.shf.ddMax.toFixed(1)}% (mean ${mv.shf.dd.toFixed(2)}); base CAGR ${mb.shf.cagrMin.toFixed(1)}…${mb.shf.cagrMax.toFixed(1)}% (mean ${mb.shf.cagr.toFixed(2)}), DD ${mb.shf.ddMin.toFixed(1)}…${mb.shf.ddMax.toFixed(1)}% (mean ${mb.shf.dd.toFixed(2)}).`, '');
    o(`### Gate (base ${base})`, '', `| ${Object.values(RULES9).join(' | ')} | Verdict |`, '|' + '---|'.repeat(9), `| ${Object.keys(RULES9).map((k) => yn(g[k])).join(' | ')} | **${g.verdict}** |`, '',
      `Gate inputs: total loss ${sg(mv.loss)}% vs ${sg(mb.loss)}%; loss/trade ${sg(mv.lossPT, 3)} vs ${sg(mb.lossPT, 3)}; net/trade ${sg(mv.netPT, 3)} vs ${sg(mb.netPT, 3)}; WR ${mv.wr.toFixed(2)}% vs ${mb.wr.toFixed(2)}%; exit-order streak ${mv.streakX} vs ${mb.streakX}; sized CAGR (shuffle mean) ${mv.shf.cagr.toFixed(2)}% vs ${mb.shf.cagr.toFixed(2)}%; sized DD ${mv.shf.dd.toFixed(2)}% vs ${mb.shf.dd.toFixed(2)}%.`, '');
    const sa = streakExit(rec), sb = streakExit(baseR);
    o(`Longest exit-order losing run: PICK ${sa.n} (entries ${sa.from} → ${sa.to}); base ${sb.n} (entries ${sb.from} → ${sb.to}).`, '');
    J.bases[b] = { ...J.bases[b], picks: picks.map((p) => ({ Y: p.Y, pick: p.pick, slot: p.pickSlot, fallback: p.fallback, bestB: p.bestB, best9: p.best9, cId: p.cId,
      scores: p.scores.map((s) => ({ slot: s.slot, id: s.id, n: s.n, loss: s.loss, lossPT: s.lossPT, netPT: s.netPT, wr: s.wr, streak: s.streak, dd: s.dd, cagr: s.cagr, robust: s.robust, q: s.qualifies })) })),
      base: slim(mb), rec: slim(mv), sets: JS, split: { e30: { ...split.e30.a, ok: split.e30.ok }, e70: { ...split.e70.a, ok: split.e70.ok } }, named: { nOk: named.nOk, ok: named.ok, per: named.per.map((x) => ({ sym: x.sym, a: x.a, b: x.b, ok: x.ok })), othersNet: named.othersNet, othersBase: named.othersBase },
      eq, rnd, gate: g, used: [...new Set(picks.map((p) => p.pick))] };
  }
  return J;
}
function stepSynthetic(L, o) {
  const S = { ...L.U, bars: Object.fromEntries(L.U.symbols.map((s, k) => [s, shuffleBars(L.U.bars[s], 9500 + k)])) }, XS = ctx6(S, L.Mk);
  const stocks = S.symbols.map((s) => ({ sym: s, p: XS.prep[s], ict: XS.ict[s], d: XS.D[s], tr: XS.T[s], bars: S.bars[s], mintick: S.meta[s]?.mintick ?? 0.01, liq: false, IX: L.Mk.IX, valid: (r) => !spansJump(XS.jumps, r) }));
  const cuts = yearCuts(stocks), C10 = cuts10(stocks), hook = makeHook(C10), J = {};
  o('## Synthetic-data sanity, B rule type (shuffled EGX100 bars; information)', '', '| Model | Trades | WR | Net/trade | Sized CAGR | Random: WR | Random: net/trade | Random: sized CAGR |', '|---|---|---|---|---|---|---|---|');
  for (const id of ['ONE', 'O:B1-80', 'O:B2-80', 'F04L', 'F:B1-80', 'F:B2-80']) {
    const s = spec10(id), r = { base: s.base, k: s.k }, rows = rec08(runAll(stocks, () => r, cuts, { hook })), b = basic(rows), sm = simOf(rows, WF_FROM);
    const rc = randomControl9(stocks, cuts, rows, YEARS.map((Y) => ({ Y, pick: id })), 5, recordRule10);
    o(`| ${id} | ${fi(b.n)} | ${b.wr.toFixed(1)}% | ${sg(b.netPT, 2)}% | ${sm.cagr.toFixed(1)}% | ${rc.wr.toFixed(1)}% | ${sg(rc.netPT, 2)}% | ${rc.cagr.toFixed(1)}% |`);
    J[id] = { n: b.n, wr: b.wr, netPT: b.netPT, cagr: sm.cagr, rnd: { wr: rc.wr, netPT: rc.netPT, cagr: rc.cagr } };
  }
  o('');
  return J;
}
// Information only, added AFTER the round-10 walk-forward was read (no rule, variant or selection change): every fixed B variant's
// whole-window metrics split by period (opened before 2020 / 2020+), to show when the hindsight edge appears.
function stepPeriods(L, o) {
  const C10 = cuts10(L.stocks), hook = makeHook(C10), cache = new Map(), J = {};
  const rowsOf = (id) => { if (!cache.has(id)) { const s = spec10(id), r = { base: s.base, k: s.k }; cache.set(id, runAll(L.stocks, () => r, L.cuts, { hook })); } return cache.get(id); };
  o('## Fixed B variants by period (hindsight, information only; added after the walk-forward was read)', '');
  for (const [nm, f, from] of [['Opened 2008–2019', (r) => r.open < CUT, WF_FROM], ['Opened 2020+', (r) => r.open >= CUT, CUT]]) {
    for (const b of ['O', 'F']) {
      const base = BASE_ID[b], list = [[base, metrics(rec08(rowsOf(base)).filter(f), from)]];
      for (const id of SLOTS10[b].filter((x) => !x.endsWith(':C'))) list.push([id, metrics(rec08(rowsOf(id)).filter(f), from)]);
      o(`### ${nm}, base ${base}`, ''); tables(o, list);
      J[`${nm}|${b}`] = Object.fromEntries(list.map(([k, m]) => [k, slim(m)]));
    }
  }
  return J;
}
// Information only, added AFTER the round-10 walk-forward was read: a random-feature band for the B1-80 / B2-80 skip. Each stock-year
// gets a seeded uniform draw (seeds 9601..9620); signals of stock-years with a draw >= 0.8 are skipped (the same 20% stock-level
// skip as the 80th-percentile cut, with no information). Whole record, both bases.
function stepRandSkip(L, o) {
  const C10 = cuts10(L.stocks), hook = makeHook(C10), J = {};
  const run = (b, h) => rec08(runAll(L.stocks, () => ({ base: b, k: { b1: 0 } }), L.cuts, { hook: h }));
  const line = (lab, m) => `| ${lab} | ${fi(m.n)} | ${m.wr.toFixed(1)}% | ${sg(m.lossPT, 2)}% | ${sg(m.netPT, 2)}% | ${sg(m.loss)}% | ${sg(m.top5)}% | ${m.streakX} | ${m.shf.cagr.toFixed(1)}% | ${m.shf.dd.toFixed(1)}% |`;
  o('## Random-feature band for the 80th-percentile skip (hindsight check, information only; added after the walk-forward was read)', '');
  for (const b of ['O', 'F']) {
    const base = BASE_ID[b], mb = metrics(rec08(runAll(L.stocks, () => ({ base: b, k: {} }), L.cuts)), WF_FROM);
    const mB1 = metrics(rec08(runAll(L.stocks, () => ({ base: b, k: { b1: 80 } }), L.cuts, { hook })), WF_FROM), mB2 = metrics(rec08(runAll(L.stocks, () => ({ base: b, k: { b2: 80 } }), L.cuts, { hook })), WF_FROM);
    const seeds = [];
    for (let s = 1; s <= 20; s++) {
      const draw = new Map(), r = rng(9600 + s);
      for (const st of L.stocks) for (let Y = 2001; Y <= 2026; Y++) draw.set(`${st.sym}|${Y}`, r());
      const h = (st, k, i) => draw.get(`${st.sym}|${st.p.bars[i].date.slice(0, 4)}`) < 0.8;
      seeds.push(metrics(run(b, h), WF_FROM));
    }
    const mean = (f) => seeds.reduce((a, m) => a + f(m), 0) / seeds.length, rngS = (f, d = 2) => `${Math.min(...seeds.map(f)).toFixed(d)}…${Math.max(...seeds.map(f)).toFixed(d)}`;
    o(`### Base ${base}`, '', '| Model | Trades | WR | Loss/trade | Net/trade | Total loss | Net w/o top 5% | Streak (exit) | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) |', '|---|---|---|---|---|---|---|---|---|---|',
      line(`**${base}**`, mb), line(`${b}:B1-80`, mB1), line(`${b}:B2-80`, mB2));
    o(`| Random 20% stock-year skip, mean of 20 | ${fi(mean((m) => m.n))} | ${mean((m) => m.wr).toFixed(1)}% | ${sg(mean((m) => m.lossPT), 2)}% | ${sg(mean((m) => m.netPT), 2)}% | ${sg(mean((m) => m.loss))}% | ${sg(mean((m) => m.top5))}% | ${mean((m) => m.streakX).toFixed(1)} | ${mean((m) => m.shf.cagr).toFixed(1)}% | ${mean((m) => m.shf.dd).toFixed(1)}% |`,
      `| Random, range | | ${rngS((m) => m.wr, 1)} | ${rngS((m) => m.lossPT)} | ${rngS((m) => m.netPT)} | | | ${rngS((m) => m.streakX, 0)} | ${rngS((m) => m.shf.cagr, 1)} | ${rngS((m) => m.shf.dd, 1)} |`, '');
    o(`Seeds beating ${b}:B1-80: net/trade ${seeds.filter((m) => m.netPT >= mB1.netPT).length}/20, loss/trade ${seeds.filter((m) => m.lossPT >= mB1.lossPT).length}/20, sized CAGR ${seeds.filter((m) => m.shf.cagr >= mB1.shf.cagr).length}/20, sized DD ${seeds.filter((m) => m.shf.dd >= mB1.shf.dd).length}/20, streak ${seeds.filter((m) => m.streakX <= mB1.streakX).length}/20.`, '');
    J[b] = { base: slim(mb), b1: slim(mB1), b2: slim(mB2), seeds: seeds.map(slim) };
  }
  return J;
}
// EXAM entry point (coordinator only): a fixed variant vs its base on the EXAM stocks. Never run by the researcher.
function stepExam(L, o, args) {
  if (!args['confirm-exam']) throw new Error('EXAM is run once by the coordinator: add --confirm-exam');
  const S = loadList(splitExtra(L.extraDir).exam, L.extraDir, L.dataDir), XS = ctx6(S, L.Mk), id = args.model || 'F04L', s = spec10(id), base = BASE_ID[s.base];
  const st = S.symbols.map((x) => ({ sym: x, p: XS.prep[x], ict: XS.ict[x], d: XS.D[x], tr: XS.T[x], bars: S.bars[x], mintick: S.meta[x]?.mintick ?? 0.01, liq: true, IX: L.Mk.IX, valid: (r) => !spansJump(XS.jumps, r) && liquidAt(S.bars[x], r.openIdx) }));
  const all = [...L.stocks, ...st], cuts = yearCuts(all), hook = makeHook(cuts10(all)), bs = spec10(base);
  const b = metrics(runAll(st, () => ({ base: bs.base, k: bs.k }), cuts, { hook })), v = metrics(runAll(st, () => ({ base: s.base, k: s.k }), cuts, { hook }));
  o(`## EXAM (second look): ${id} vs ${base} on ${S.symbols.length} stocks, real fills, liquid entries`, ''); tables(o, [[base, b], [id, v]]);
  return { b: slim(b), v: slim(v) };
}

function main() {
  const args = parseArgs(), t0 = Date.now(), Lo = [], o = (...s) => Lo.push(...(s.length ? s : ['']));
  const step = args.step || 'wf', L = load(args);
  o(`<!-- r10-beta.mjs --step ${args.exam ? 'exam' : step} | ${L.U.symbols.length} EGX100 + ${L.E.symbols.length} OPEN extra stocks -->`, '');
  const J = args.exam ? stepExam(L, o, args) : step === 'wf' ? stepWf(L, o) : step === 'synthetic' ? stepSynthetic(L, o) : step === 'periods' ? stepPeriods(L, o) : step === 'randskip' ? stepRandSkip(L, o) : (() => { throw new Error('unknown --step'); })();
  o(`<!-- run time ${((Date.now() - t0) / 1000).toFixed(0)} s -->`);
  const text = Lo.join('\n');
  if (args.out) fs.writeFileSync(args.out, text + '\n');
  if (args.json) fs.writeFileSync(args.json, JSON.stringify(J, null, 1));
  process.stdout.write(text + '\n');
}
void rng;
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) main();
