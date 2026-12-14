// R11 skeptic s1: independent re-run.
//   (a) my exit simulator (lib11 myExit, written from the protocol text) vs the tool's runAll11, trade for trade, for ONE, every fixed
//       variant, every K delta on L05 and P03, and merged combos (incl. calm and H-lock paths);
//   (b) my own walk-forward selection (protocol "Selection rule"), chain, gate and controls on MY rows, compared with the committed
//       docs/backtests/r11/wf.json.
import fs from 'node:fs';
import { load11, T11, T9, R6, myRun, myMetrics, entryStreak, sized, key, f } from './lib11.mjs';
const t0 = Date.now(), L = load11(), out = []; const o = (...s) => { for (const x of s) { out.push(x); console.log(x); } };
const WF = JSON.parse(fs.readFileSync(new URL('../wf.json', import.meta.url), 'utf8'));
o('# R11 skeptic s1: independent simulator, selection and gate', '', `EXAM symbols loaded: ${L.examHit.length}; stocks ${L.stocks.length} (EGX100 ${L.U.symbols.length} + OPEN ${L.E.symbols.length})`, '');
// (a) parity
const ids = ['ONE', ...Object.keys(T11.FIXED), ...T11.KDELTA.map((d) => 'L05~' + d), ...T11.KDELTA.map((d) => 'P03~' + d), 'L05&P03', 'L05&H02', 'L06&P05&H02', 'L07&P05&H02&P03~k10', 'L06&H02&L05~g25', 'H02&L05~t25'];
const mine = new Map(), tool = new Map();
let allSame = true;
o('## (a) Trade-for-trade: my simulator vs runAll11 (real fills, all years, EGX100 + OPEN extras)', '', '| Model | Tool trades | My trades | Differ | Max |pnl diff| |', '|---|---|---|---|---|');
for (const id of ids) {
  const kn = T11.knobsOf(id), a = T11.runAll11(L.stocks, kn), b = myRun(L.stocks, kn);
  tool.set(id, a); mine.set(id, b);
  const ka = new Map(a.map((r) => [`${r.sym}|${r.open}`, r])), kb = new Map(b.map((r) => [`${r.sym}|${r.open}`, r]));
  let dif = 0, mx = 0; const ex = [];
  for (const [k, r] of ka) { const q = kb.get(k); if (!q || q.close !== r.close || Math.abs(q.pnl - r.pnl) > 1e-9) { dif++; if (ex.length < 3) ex.push({ tool: [r.sym, r.open, r.close, r.reason, r.pnl.toFixed(3)], mine: q ? [q.close, q.reason, q.pnl.toFixed(3)] : null }); } else mx = Math.max(mx, Math.abs(q.pnl - r.pnl)); }
  for (const k of kb.keys()) if (!ka.has(k)) dif++;
  if (dif) allSame = false;
  o(`| ${id} | ${a.length} | ${b.length} | ${dif} | ${mx.toExponential(1)} |`);
  if (dif) o(`  examples: ${JSON.stringify(ex)}`);
}
o('', `All identical: ${allSame}`, '');
// my ATR vs the repo ATR (signal-bar ATR used for levels): max relative difference over all bars >= 20
let atrMax = 0; for (const st of L.stocks) { const { atr } = (await import('./lib11.mjs')).prepStock(st); for (let i = 20; i < st.p.C.length; i++) if (st.p.atr[i] > 0 && Number.isFinite(atr[i])) atrMax = Math.max(atrMax, Math.abs(atr[i] - st.p.atr[i]) / st.p.atr[i]); }
o(`My ATR14 (14-bar SMA of true range) vs p.atr: max relative difference ${atrMax.toExponential(2)} over all bars >= 20.`, '');

// (b) independent selection on MY rows
const rowsOf = (id) => { if (!mine.has(id)) mine.set(id, myRun(L.stocks, T11.knobsOf(id))); return mine.get(id); };
const NB = { L01: ['L02'], L02: ['L01', 'L03'], L03: ['L02', 'L04'], L04: ['L03', 'L05'], L05: ['L04'], L06: ['L07'], L07: ['L06'], P01: ['P02'], P02: ['P01'], P03: ['P04'], P04: ['P03'], P05: ['P06'], P06: ['P05'], H01: ['H02'], H02: ['H01', 'H03'], H03: ['H02'], H04: ['H05'], H05: ['H04', 'H06'], H06: ['H05'], T01: [], T02: [] };
const FIX = Object.keys(T11.FIXED);
function select(Y) {
  const cache = new Map(), tr = (id) => rowsOf(id).filter((r) => r.close < `${Y}-01-01`);
  const st = (id) => { if (!cache.has(id)) { const r = tr(id), m = myMetrics(r, '2001-01-01', { sim: false }), s = sized(r, '2001-01-01'); cache.set(id, { ...m, cagr: s.cagr, dd: s.dd }); } return cache.get(id); };
  const one = st('ONE');
  const own = (s) => s.n > 0 && s.medWin >= -s.medLoss && s.wr >= one.wr - 3 && s.streakE <= one.streakE && s.loss >= one.loss && s.dd >= one.dd - 2;
  const beats = (id) => st(id).n > 0 && st(id).cagr > one.cagr;
  const nbOf = (id) => (id.includes('&') ? [] : id.includes('~') ? [id.split('~')[0]] : NB[id]);
  const q = (id) => own(st(id)) && beats(id) && nbOf(id).every(beats);
  const qual = [];
  const fam = (F) => FIX.filter((x) => x[0] === F && q(x)).sort((a, b) => st(b).cagr - st(a).cagr)[0] ?? null;
  for (const id of FIX) if (q(id)) qual.push(id);
  const bL = fam('L'), bP = fam('P'), bH = fam('H'), ks = [];
  for (const b of [bL, bP]) if (b) for (const d of T11.KDELTA) { const id = `${b}~${d}`; if (q(id)) { qual.push(id); ks.push(id); } }
  const bK = ks.sort((a, b) => st(b).cagr - st(a).cagr)[0] ?? null, fb = { L: bL, P: bP, H: bH, K: bK };
  for (const fs_ of T11.CPAIRS) if (fs_.every((x) => fb[x])) { const id = T11.comboId(fs_.map((x) => fb[x])); if (q(id)) qual.push(id); }
  // ties: earlier slot wins (qual is in slot order); strict > keeps the first
  let pick = null; for (const id of qual) if (!pick || st(id).cagr > st(pick).cagr) pick = id;
  return { Y, pick: pick ?? 'ONE', fallback: !pick, nq: qual.length, qual, one: { wr: one.wr, streak: one.streakE, loss: one.loss, dd: one.dd, cagr: one.cagr }, fb };
}
o('## (b) Independent walk-forward selection on my rows', '', '| Year | My pick | Tool pick (wf.json) | My qualifying | Tool qualifying | ONE train WR / streak / DD / CAGR (mine) | tool |', '|---|---|---|---|---|---|---|');
const picks = [];
for (const Y of R6.YEARS) {
  const s = select(Y), w = WF.picks.find((p) => p.Y === Y), tq = w.scores.filter((x) => x.q).map((x) => x.id);
  picks.push(s);
  o(`| ${Y} | ${s.pick} | ${w.pick} | ${s.qual.join(', ') || '—'} | ${tq.join(', ') || '—'} | ${s.one.wr.toFixed(2)} / ${s.one.streak} / ${s.one.dd.toFixed(2)} / ${s.one.cagr.toFixed(2)} | ${w.one.wr.toFixed(2)} / ${w.one.streak} / ${w.one.dd.toFixed(2)} / ${w.one.cagr.toFixed(2)} |`);
}
// chain
function chainMine(pk) {
  const recd = [], last = new Map();
  for (const p of pk) for (const r of rowsOf(p.pick).filter((r) => +r.open.slice(0, 4) === p.Y).sort((a, b) => a.t - b.t || (a.sym < b.sym ? -1 : 1))) { const lc = last.get(r.sym); if (lc && r.open <= lc) continue; recd.push(r); last.set(r.sym, r.close); }
  return recd;
}
const rec = chainMine(picks), one = rowsOf('ONE').filter((r) => r.open >= '2008-01-01' && r.open <= '2026-12-31');
const mv = myMetrics(rec, '2008-01-01'), mb = myMetrics(one, '2008-01-01');
const tk = new Set(WF.recTrades.map((r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(4)}`)), mk = rec.map((r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(4)}`);
o('', `Record: mine ${rec.length} trades vs wf.json recTrades ${WF.recTrades.length}; in mine but not tool ${mk.filter((k) => !tk.has(k)).length}; in tool but not mine ${[...tk].filter((k) => !new Set(mk).has(k)).length}.`, '');
const row = (lab, m) => `| ${lab} | ${m.n} | ${m.wr.toFixed(2)}% | ${f(m.medWin)}% | ${f(m.medLoss)}% | ${m.payoff.toFixed(2)} | ${m.share02.toFixed(1)}% | ${Math.round(m.loss)} | ${f(m.avgLoss)}% | ${m.streakE} | ${Math.round(m.net)} | ${Math.round(m.top5)} | ${m.sz.cagr.toFixed(2)}% | ${m.sz.dd.toFixed(2)}% | ${m.sz.alpha.cagr.toFixed(2)}% / ${m.sz.alpha.dd.toFixed(2)}% |`;
o('| Model | Trades | WR | Med win | Med loss | Payoff | 0–2% | Total loss | Avg loser | Streak (entry) | Net | Net w/o top 5% | Sized CAGR (shuf mean) | Sized DD (shuf mean) | Sized alphabetical |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|', row('ONE (mine)', mb), row('PICK (mine)', mv));
const J = WF.one, V = WF.rec;
o(`| ONE (wf.json) | ${J.n} | ${J.wr.toFixed(2)}% | ${f(J.medWin)}% | ${f(J.medLoss)}% | ${J.payoff.toFixed(2)} | ${J.share02.toFixed(1)}% | ${Math.round(J.loss)} | ${f(J.avgLoss)}% | ${J.streakE} | ${Math.round(J.net)} | ${Math.round(J.top5)} | ${J.shf.cagr.toFixed(2)}% | ${J.shf.dd.toFixed(2)}% | ${J.cagr.toFixed(2)}% / ${J.sdd.toFixed(2)}% |`);
o(`| PICK (wf.json) | ${V.n} | ${V.wr.toFixed(2)}% | ${f(V.medWin)}% | ${f(V.medLoss)}% | ${V.payoff.toFixed(2)} | ${V.share02.toFixed(1)}% | ${Math.round(V.loss)} | ${f(V.avgLoss)}% | ${V.streakE} | ${Math.round(V.net)} | ${Math.round(V.top5)} | ${V.shf.cagr.toFixed(2)}% | ${V.shf.dd.toFixed(2)}% | ${V.cagr.toFixed(2)}% / ${V.sdd.toFixed(2)}% |`, '');
// my gate items 1-4 (5 per-year, 6 controls computed below)
const g1 = mv.wr >= mb.wr - 3, g2 = mv.medWin >= -mv.medLoss && mv.share02 <= mb.share02 + 5, g3 = mv.loss >= mb.loss && mv.avgLoss >= mb.avgLoss && mv.streakE <= mb.streakE;
const g4 = mv.sz.cagr > mb.sz.cagr && mv.net >= mb.net && mv.top5 >= mb.top5, g5a = mv.sz.dd >= mb.sz.dd - 2;
o(`My gate: g1 ${g1}; g2 ${g2} (ONE itself: med win ${f(mb.medWin)} vs med loss ${f(mb.medLoss)} -> ONE would fail g2's first clause: ${!(mb.medWin >= -mb.medLoss)}); g3 ${g3}; g4 ${g4} (CAGR ${mv.sz.cagr > mb.sz.cagr}, net ${mv.net >= mb.net}, top5 ${mv.top5 >= mb.top5}); g5 overall DD ${g5a}.`);
// per-year g5
let yok = 0; const yl = [];
for (const Y of R6.YEARS) { const a = rec.filter((r) => +r.open.slice(0, 4) === Y), b = one.filter((r) => +r.open.slice(0, 4) === Y); const da = sized(a, `${Y}-01-01`).dd, db = sized(b, `${Y}-01-01`).dd; if (da >= db - 3) yok++; else yl.push(`${Y} ${da.toFixed(1)} vs ${db.toFixed(1)}`); }
o(`Per-year sized DD within 3 pts of ONE: ${yok}/19 (misses: ${yl.join('; ') || 'none'}).`);
// equal-count removal
const k = Math.ceil(0.05 * Math.max(rec.length, one.length)), drop = (rs) => { const c = new Set([...rs].sort((a, b) => b.pnl - a.pnl).slice(0, k)); return rs.filter((r) => !c.has(r)); };
const ep = sized(drop(rec), '2008-01-01').cagr, eo = sized(drop(one), '2008-01-01').cagr;
o(`Equal-count removal k=${k}: PICK ${mv.sz.cagr.toFixed(2)} -> ${ep.toFixed(2)}; ONE ${mb.sz.cagr.toFixed(2)} -> ${eo.toFixed(2)}: ${mv.sz.cagr > mb.sz.cagr && !(ep > eo) ? 'FLIPPED' : 'kept'}.`);
// random-entry control with MY simulator on the tool's random bars
const rs = [];
for (let s = 1; s <= 20; s++) {
  const RC = T11.randomCand11(L.stocks, rec, 11000 + s), cache = new Map();
  const ro = (id) => { if (!cache.has(id)) cache.set(id, myRun(L.stocks, T11.knobsOf(id), { candOf: (st) => RC.get(st) })); return cache.get(id); };
  const rr = []; const last = new Map();
  for (const p of picks) for (const r of ro(p.pick).filter((r) => +r.open.slice(0, 4) === p.Y).sort((a, b) => a.t - b.t || (a.sym < b.sym ? -1 : 1))) { const lc = last.get(r.sym); if (lc && r.open <= lc) continue; rr.push(r); last.set(r.sym, r.close); }
  const m = myMetrics(rr, '2008-01-01', { sim: false }), sz = sized(rr, '2008-01-01');
  rs.push({ seed: 11000 + s, n: m.n, netPT: m.netPT, wr: m.wr, cagrShuf: sz.cagr, cagrAlpha: sz.alpha.cagr });
}
const mean = (kk) => rs.reduce((a, x) => a + x[kk], 0) / rs.length, sd = (kk) => { const m = mean(kk); return Math.sqrt(rs.reduce((a, x) => a + (x[kk] - m) ** 2, 0) / (rs.length - 1)); };
o(`Random entries (20 seeds, my simulator on the tool's random bars): trades ${mean('n').toFixed(0)}, WR ${mean('wr').toFixed(2)}%, net/trade ${f(mean('netPT'))}% (sd ${sd('netPT').toFixed(2)}, range ${f(Math.min(...rs.map((x) => x.netPT)))}…${f(Math.max(...rs.map((x) => x.netPT)))}), sized CAGR alphabetical ${mean('cagrAlpha').toFixed(2)}% (tool's basis) / shuffle mean ${mean('cagrShuf').toFixed(2)}% (range ${Math.min(...rs.map((x) => x.cagrShuf)).toFixed(2)}…${Math.max(...rs.map((x) => x.cagrShuf)).toFixed(2)}).`);
o(`PICK net/trade ${f(mv.netPT)}%, shuffle mean ${mv.sz.cagr.toFixed(2)}%, alphabetical ${mv.sz.alpha.cagr.toFixed(2)}%. ONE net/trade ${f(mb.netPT)}%. Seeds with net/trade above PICK: ${rs.filter((x) => x.netPT >= mv.netPT).length}/20; seeds with shuffle-mean CAGR above PICK: ${rs.filter((x) => x.cagrShuf >= mv.sz.cagr).length}/20.`);
o(`t-stat (mean R / sd R x sqrt n): PICK ${mv.tR.toFixed(2)} (n ${mv.n}, mean R ${mv.meanR.toFixed(3)}), ONE ${mb.tR.toFixed(2)} (mean R ${mb.meanR.toFixed(3)}).`);
// the only place PICK differs from ONE: trades opened 2009-2010
const d9 = (rs_) => rs_.filter((r) => r.open >= '2009-01-01' && r.open < '2011-01-01');
const a9 = myMetrics(d9(rec), '2009-01-01', { sim: false }), b9 = myMetrics(d9(one), '2009-01-01', { sim: false });
const welch = (x, y) => (x.meanR - y.meanR) / Math.sqrt(x.sdR ** 2 / x.n + y.sdR ** 2 / y.n);
o(`Trades opened 2009-2010 (the only years PICK differs): PICK ${a9.n} trades mean R ${a9.meanR.toFixed(3)} (sd ${a9.sdR.toFixed(2)}), net ${Math.round(a9.net)}%, WR ${a9.wr.toFixed(1)}%, med win ${f(a9.medWin)} / med loss ${f(a9.medLoss)}; ONE ${b9.n} trades mean R ${b9.meanR.toFixed(3)} (sd ${b9.sdR.toFixed(2)}), net ${Math.round(b9.net)}%, WR ${b9.wr.toFixed(1)}%. Welch t on mean R = ${welch(a9, b9).toFixed(2)}.`);
o('', `run time ${((Date.now() - t0) / 1000).toFixed(0)} s`);
fs.writeFileSync(new URL('./s1.txt', import.meta.url), out.join('\n') + '\n');
fs.writeFileSync('C:/Users/PC/AppData/Local/hermes/profiles/egx-skeptic/cache/scratch/r11/s1-picks.json', JSON.stringify(picks));
