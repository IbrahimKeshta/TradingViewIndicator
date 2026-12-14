// R14 skeptic audit (egx-skeptic). Information only; never loads EXAM (load14 -> load13 -> splitExtra(...).open).
//   node docs/backtests/r14/skeptic/audit.mjs --data <egx-div> --extra <egx-div-extra> --wf docs/backtests/r14/skeptic/wf-rerun.json [--part real|synthetic|all]
// Rules fixed before running:
//  A. Independent record: my own chain (year Y takes pick(Y)'s rows opened in Y; skip a row whose stock's previous record trade
//     closes on/after its open) and my own trade stats; must equal the tool's recTrades and gate inputs.
//  B. Independent selection tests on each picked year's training window (closed before Y): WR, loss, loss/t, net/t, median win,
//     n >= 40%: recomputed by hand; sized CAGR/DD from shuf12 (shared engine).
//  C. Persistence-matched (Markov) block coin: per variant, pooled transition probabilities P(block | prev blocked), P(block | prev
//     not blocked) between consecutive eligible stock-quarters, estimated over 2001-2026 (same information as the tool's pooled
//     share). Draws from rng(990000 + 1000*seed + stock index), independent of prices. Record control = picks with each picked
//     year's model replaced by its Markov coin. PICK must beat it on CAGR AND loss/trade in >= 18/20 (protocol's bar).
//  D. Out-of-grid plateau: Q-B90 and Q-S40 (one step beyond the declared grid), whole record and per picked window vs ONE's CAGR.
//  E. t-stat: in each picked year, ONE trades whose signal the pick blocks vs the ones it keeps (Welch t on pnl and R).
//  F. Astra breadth distribution; pooled share pre-2008 vs whole record.
//  G. (synthetic) shuffled bars: Q-B80, Q-S30, Q-B80&S30 vs the tool's independent coin and vs the Markov coin, 20 seeds each.
import fs from 'node:fs';
import { parseArgs } from '../../../../tools/backtest/egx100-common.mjs';
import { rng } from '../../../../tools/backtest/one-validate.mjs';
import { spansJump } from '../../../../tools/backtest/standard-report.mjs';
import { ctx6, WF_FROM, TRAIN_FROM, YEARS } from '../../../../tools/backtest/r6-f04.mjs';
import { rec08, basic, quantile, shuffleBars } from '../../../../tools/backtest/r9-stocks.mjs';
import { cuts10 } from '../../../../tools/backtest/r10-beta.mjs';
import { shuf12 } from '../../../../tools/backtest/r12-one-loss.mjs';
import { astraSeries } from '../../../../tools/backtest/research/astra/astra-check.mjs';
import { load14, runAll14, knobsOf, FIXED, ONE_G, blockState, blockedSet, blockCuts, buildBreadth14, attachBreadth, pooledShare, blockCoin, periodKeys, featAt, gateOk, streakShuf } from '../../../../tools/backtest/r14-regime-gate.mjs';

const args = parseArgs(), part = args.part || 'all', out = [], o = (...s) => out.push(...(s.length ? s : ['']));
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const sd = (a) => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
const med = (a) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const f = (x, d = 2) => (Number.isFinite(x) ? x.toFixed(d) : '—');
function stats(rows) {
  const W = rows.filter((r) => r.pnl > 0).map((r) => r.pnl), Lq = rows.filter((r) => r.pnl <= 0).map((r) => r.pnl), n = rows.length;
  const tw = W.reduce((s, x) => s + x, 0), tl = Lq.reduce((s, x) => s + x, 0);
  return { n, wr: 100 * W.length / n, loss: tl, lossPT: tl / n, net: tw + tl, netPT: (tw + tl) / n, avgLoss: tl / Lq.length, avgWin: tw / W.length,
    medWin: med(W), medLoss: med(Lq), payoff: (tw / W.length) / Math.abs(tl / Lq.length), s02: 100 * W.filter((x) => x <= 2).length / n, meanR: mean(rows.map((r) => r.R)) };
}
// my own chain (independent of r6 chain)
function myChain(picks, rowsOf) {
  const outR = [], last = new Map();
  for (const { Y, pick } of picks) {
    const rows = rowsOf(pick).filter((r) => +r.open.slice(0, 4) === Y).sort((a, b) => a.t - b.t || a.sym.localeCompare(b.sym));
    for (const r of rows) { const lc = last.get(r.sym); if (lc !== undefined && r.open <= lc) continue; outR.push({ ...r, wfPick: pick }); last.set(r.sym, r.close); }
  }
  return outR;
}
// Markov (persistence-matched) coin
function markovParams(stocks, blk, cuts) {
  let n10 = 0, n11 = 0, n00 = 0, n01 = 0, first = 0, firstB = 0;
  for (const st of stocks) { let prev = null; for (const key of periodKeys(blk.per)) { const x = blockState(st, blk, key, cuts); if (!x.elig) { prev = null; continue; } if (prev === null) { first++; if (x.blocked) firstB++; } else if (prev) { n10++; if (x.blocked) n11++; } else { n00++; if (x.blocked) n01++; } prev = x.blocked; } }
  return { p11: n11 / n10, p01: n01 / n00, p0: firstB / first, n10, n00, first };
}
function markovCoin(stocks, blk, cuts, P, seed) {
  return stocks.map((st, k) => { const r = rng(990000 + 1000 * seed + k), s = new Set(); let prev = null; for (const key of periodKeys(blk.per)) { const u = r(); const e = blockState(st, blk, key, cuts).elig; if (!e) { prev = null; continue; } const p = prev === null ? P.p0 : prev ? P.p11 : P.p01; const b = u < p; if (b) s.add(key); prev = b; } return s; });
}
// real persistence of the actual block: mean run length of blocked runs
function runLen(stocks, setOf, blk, cuts) {
  const L = []; stocks.forEach((st, k) => { let c = 0; const S = setOf(st, k); for (const key of periodKeys(blk.per)) { if (S.has(key)) c++; else { if (c) L.push(c); c = 0; } } if (c) L.push(c); }); return { mean: mean(L), n: L.length };
}

function real() {
  const L = load14(args), cache = new Map();
  const rowsOf = (id) => { if (!cache.has(id)) cache.set(id, runAll14(L.stocks, knobsOf(id), { cuts: L.CUTS })); return cache.get(id); };
  const WF = JSON.parse(fs.readFileSync(args.wf, 'utf8')), picks = WF.picks.map((p) => ({ Y: p.Y, pick: p.pick }));
  o('# R14 skeptic audit (real data)', '', `Picks read from ${args.wf}: ${picks.map((p) => `${p.Y} ${p.pick}`).join(', ')}.`, '');
  // A. independent record
  const rec = myChain(picks, rowsOf), one = rec08(rowsOf('ONE'));
  const tool = WF.recTrades, same = tool.length === rec.length && rec.every((r, k) => r.sym === tool[k].sym && r.open === tool[k].open && r.close === tool[k].close && Math.abs(r.pnl - tool[k].pnl) < 1e-3);
  const sr = stats(rec), so = stats(one);
  o('## A. Independent record and trade stats', '', `- My chain: ${rec.length} trades; tool recTrades ${tool.length}; identical sym/open/close/pnl in order: **${same}**.`);
  const line = (lab, s) => `| ${lab} | ${s.n} | ${f(s.wr)}% | ${f(s.medWin)}% | ${f(s.medLoss)}% | ${f(s.payoff)} | ${f(s.s02, 1)}% | ${f(s.avgLoss, 3)}% | ${f(s.loss, 0)}% | ${f(s.lossPT, 3)}% | ${f(s.netPT, 3)}% | ${f(s.meanR, 3)} |`;
  o('', '| Model | Trades | WR | Med win | Med loss | Payoff | 0–2% wins | Avg loser | Total loss | Loss/t | Net/t | Mean R |', '|---|---|---|---|---|---|---|---|---|---|---|---|', line('**ONE**', so), line('PICK', sr));
  const ssO = streakShuf(one), ssP = streakShuf(rec);
  o('', `- Shuffled streak (20 tie orders) entry/exit: ONE ${f(ssO.e, 2)}/${f(ssO.x, 2)}, PICK ${f(ssP.e, 2)}/${f(ssP.x, 2)}.`);
  const shO = shuf12(one, WF_FROM), shP = shuf12(rec, WF_FROM);
  o(`- Sized (shuf12, 20 tie orders): ONE ${f(shO.cagr)}% / ${f(shO.dd)}%, PICK ${f(shP.cagr)}% / ${f(shP.dd)}%.`);
  { const a = one.filter((r) => r.open >= '2015-01-01'), b = rec.filter((r) => r.open >= '2015-01-01'), c = rec08(rowsOf('Q-B80')).filter((r) => r.open >= '2015-01-01'), x = shuf12(a, '2015-01-01'), y = shuf12(b, '2015-01-01'), z = shuf12(c, '2015-01-01');
    const e = one.filter((r) => r.open < '2015-01-01'), w = shuf12(e, WF_FROM);
    o(`- Sized book split at the first picked year (trades opened 2015+, sim from 2015-01-01): ONE ${f(x.cagr)}% / ${f(x.dd)}%, PICK ${f(y.cagr)}% / ${f(y.dd)}%, Q-B80 alone ${f(z.cagr)}% / ${f(z.dd)}%. Opened 2008–2014 (identical in both, ONE): ${f(w.cagr)}% / ${f(w.dd)}%.`); }
  // substitutes: record trades that ONE never takes
  const oneKey = new Set(one.map((r) => `${r.sym}|${r.open}`)), sub = rec.filter((r) => !oneKey.has(`${r.sym}|${r.open}`)), kept = rec.filter((r) => oneKey.has(`${r.sym}|${r.open}`));
  const recKey = new Set(rec.map((r) => `${r.sym}|${r.open}`)), dropped = one.filter((r) => !recKey.has(`${r.sym}|${r.open}`));
  const ss = stats(sub), sk = stats(kept), sdp = stats(dropped);
  o(`- Decomposition vs ONE: kept ONE trades ${sk.n} (WR ${f(sk.wr, 1)}%, avg loser ${f(sk.avgLoss)}%, net/t ${f(sk.netPT)}%); ONE trades dropped ${sdp.n} (WR ${f(sdp.wr, 1)}%, avg loser ${f(sdp.avgLoss)}%, net/t ${f(sdp.netPT)}%, mean R ${f(sdp.meanR, 3)}); substitutes (new trades) ${ss.n} (WR ${f(ss.wr, 1)}%, avg loser ${f(ss.avgLoss)}%, net/t ${f(ss.netPT)}%, mean R ${f(ss.meanR, 3)}).`, '');
  // B. selection tests per picked year
  o('## B. Independent selection tests (training = trades closed before Y)', '', '| Y | Pick | n (ONE) | WR | loss | loss/t | net/t | med win | n ≥ 40% | CAGR (ONE) | DD (ONE) |', '|---|---|---|---|---|---|---|---|---|---|---|');
  for (const { Y, pick } of picks) {
    if (pick === 'ONE') continue;
    const tr = (id) => rowsOf(id).filter((r) => r.close < `${Y}-01-01`), a = stats(tr('ONE')), b = stats(tr(pick)), ca = shuf12(tr('ONE'), TRAIN_FROM), cb = shuf12(tr(pick), TRAIN_FROM);
    const ok = (x) => (x ? '✅' : '❌');
    o(`| ${Y} | ${pick} | ${b.n} (${a.n}) | ${f(b.wr)} vs ${f(a.wr)} ${ok(b.wr >= a.wr)} | ${ok(b.loss > a.loss)} | ${f(b.lossPT, 3)} vs ${f(a.lossPT, 3)} ${ok(b.lossPT > a.lossPT)} | ${f(b.netPT, 3)} vs ${f(a.netPT, 3)} ${ok(b.netPT > a.netPT)} | ${f(b.medWin)} vs ${f(a.medWin)} ${ok(b.medWin >= a.medWin - 0.5)} | ${ok(b.n >= 0.4 * a.n)} | ${f(cb.cagr)} (${f(ca.cagr)}) ${ok(cb.cagr > ca.cagr)} | ${f(cb.dd)} (${f(ca.dd)}) ${ok(cb.dd >= ca.dd)} |`);
  }
  o('');
  // C. Markov coin record control
  const used = [...new Set(picks.filter((p) => p.pick !== 'ONE').map((p) => p.pick))];
  o('## C. Persistence-matched (Markov) block coin', '');
  const P = {};
  for (const id of used) {
    const blk = knobsOf(id).blk; P[id] = markovParams(L.stocks, blk, L.CUTS);
    const sh = L.shares.get(`${blk.per}|${blk.b ?? ''}|${blk.s ?? ''}`);
    const realRun = runLen(L.stocks, (st) => blockedSet(st, blk, L.CUTS), blk, L.CUTS);
    const indRun = runLen(L.stocks, (() => { const c = blockCoin(L.stocks, blk, L.CUTS, sh.share, 1); return (st, k) => c[k]; })(), blk, L.CUTS);
    const mkRun = runLen(L.stocks, (() => { const c = markovCoin(L.stocks, blk, L.CUTS, P[id], 1); return (st, k) => c[k]; })(), blk, L.CUTS);
    // pooled share known before 2008 vs whole
    let e = 0, b = 0; for (const st of L.stocks) for (const key of periodKeys(blk.per)) { if (key >= '2008') break; const x = blockState(st, blk, key, L.CUTS); if (x.elig) { e++; if (x.blocked) b++; } }
    o(`- ${id}: pooled share ${f(100 * sh.share, 1)}% (2001–2007 only: ${f(100 * b / e, 1)}%); P(block | prev blocked) ${f(P[id].p11, 3)}, P(block | prev free) ${f(P[id].p01, 3)}; mean blocked run length (quarters): real ${f(realRun.mean)}, tool's independent coin ${f(indRun.mean)}, Markov coin ${f(mkRun.mean)}.`);
  }
  const ctl = [];
  for (let s = 1; s <= 20; s++) {
    const coinRows = new Map();
    const rOf = (id) => { if (id === 'ONE') return rowsOf('ONE'); if (!coinRows.has(id)) { const c = markovCoin(L.stocks, knobsOf(id).blk, L.CUTS, P[id], s); coinRows.set(id, runAll14(L.stocks, knobsOf(id), { cuts: L.CUTS, coinOf: (st, k) => ({ blk: c[k], m: null }) })); } return coinRows.get(id); };
    const r = myChain(picks, rOf), b = basic(r), sh = shuf12(r, WF_FROM);
    ctl.push({ s, n: b.n, wr: b.wr, lossPT: b.lossPT, netPT: b.netPT, cagr: sh.cagr, dd: sh.dd, avgLoss: stats(r).avgLoss, sE: streakShuf(r).e });
  }
  const bc = ctl.filter((c) => shP.cagr > c.cagr).length, bl = ctl.filter((c) => sr.lossPT > c.lossPT).length, bd = ctl.filter((c) => shP.dd > c.dd).length, bw = ctl.filter((c) => sr.wr > c.wr).length;
  const rng2 = (k, d = 2) => `${f(Math.min(...ctl.map((c) => c[k])), d)} … ${f(Math.max(...ctl.map((c) => c[k])), d)} (mean ${f(mean(ctl.map((c) => c[k])), d)})`;
  o('', `- Record vs Markov-coin record (20 seeds): CAGR ${rng2('cagr')} vs PICK ${f(shP.cagr)} → beats ${bc}/20; loss/t ${rng2('lossPT', 3)} vs ${f(sr.lossPT, 3)} → beats ${bl}/20; DD ${rng2('dd')} vs ${f(shP.dd)} → shallower in ${bd}/20; WR ${rng2('wr')} vs ${f(sr.wr)} → higher in ${bw}/20; avg loser ${rng2('avgLoss', 3)} vs ${f(sr.avgLoss, 3)}; shuffled entry streak ${rng2('sE', 1)} vs ${f(ssP.e, 1)}; trades ${rng2('n', 0)} vs ${sr.n}.`);
  o(`- Verdict on this control (bar = ≥ 18/20 on CAGR AND loss/trade): **${bc >= 18 && bl >= 18 ? 'beats' : 'does NOT beat'}** the persistence-matched coin.`, '');
  // D. out-of-grid plateau
  for (const key of Object.keys(L.CUTS.Q)) { const be = [], sc = []; for (const st of L.stocks) { const x = featAt(st, key); if (Number.isFinite(x.beta)) be.push(x.beta); if (Number.isFinite(x.score)) sc.push(x.score); } L.CUTS.Q[key].beta[90] = quantile(be, 0.9); L.CUTS.Q[key].score[40] = quantile(sc, 0.4); L.CUTS.Q[key].beta[70] ??= quantile(be, 0.7); }
  const extra = { 'Q-B90': { blk: { per: 'Q', b: 90 }, m: null, sig: null }, 'Q-S40': { blk: { per: 'Q', s: 40 }, m: null, sig: null } };
  const rowsX = (id) => { if (!cache.has(id)) cache.set(id, runAll14(L.stocks, extra[id] ?? knobsOf(id), { cuts: L.CUTS })); return cache.get(id); };
  o('## D. Plateau one step beyond the declared grid (whole record 2008–2026 = hindsight; per picked window = what the selection would have seen)', '', '| Model | Trades | WR | Avg loser | Loss/t | Net/t | Sized CAGR | Sized DD | Streak E (shuf) |', '|---|---|---|---|---|---|---|---|---|');
  for (const id of ['ONE', 'Q-B70', 'Q-B80', 'Q-B90', 'Q-S20', 'Q-S30', 'Q-S40']) { const r = rec08(rowsX(id)), s = stats(r), sh = shuf12(r, WF_FROM); o(`| ${id === 'ONE' ? '**ONE**' : id} | ${s.n} | ${f(s.wr)}% | ${f(s.avgLoss, 3)}% | ${f(s.lossPT, 3)}% | ${f(s.netPT, 3)}% | ${f(sh.cagr)}% | ${f(sh.dd)}% | ${f(streakShuf(r).e, 1)} |`); }
  o('', '| Test year | Pick | ONE train CAGR | Q-B70 | Q-B80 | Q-B90 | Q-S20 | Q-S30 | Q-S40 |', '|---|---|---|---|---|---|---|---|---|');
  for (const { Y, pick } of picks) { if (pick === 'ONE') continue; const c = (id) => shuf12(rowsX(id).filter((r) => r.close < `${Y}-01-01`), TRAIN_FROM).cagr, c0 = c('ONE'); o(`| ${Y} | ${pick} | ${f(c0)} | ${['Q-B70', 'Q-B80', 'Q-B90', 'Q-S20', 'Q-S30', 'Q-S40'].map((id) => { const v = c(id); return `${f(v)} ${v > c0 ? '🟢' : '🔴'}`; }).join(' | ')} |`); }
  o('');
  // E. t-stat of the block's split of ONE's trades in picked years
  o('## E. What the block removes, in the years it was picked (ONE trades opened in the year; blocked = the pick\'s gate fails on the signal bar)', '', '| Pick | Years | Blocked n / WR / mean pnl / mean R | Kept n / WR / mean pnl / mean R | Welch t (kept − blocked), pnl | t, R |', '|---|---|---|---|---|---|');
  for (const id of used) {
    const ys = picks.filter((p) => p.pick === id).map((p) => p.Y), kn = knobsOf(id), bySym = L.bySym, B = [], K = [];
    for (const r of one) { if (!ys.includes(+r.open.slice(0, 4))) continue; (gateOk(bySym.get(r.sym), kn, r.sigIdx, L.CUTS) ? K : B).push(r); }
    const t = (a, b, g) => { const x = a.map(g), y = b.map(g); return (mean(x) - mean(y)) / Math.sqrt(sd(x) ** 2 / x.length + sd(y) ** 2 / y.length); };
    const c = (a) => `${a.length} / ${f(100 * a.filter((r) => r.pnl > 0).length / a.length, 1)}% / ${f(mean(a.map((r) => r.pnl)))}% / ${f(mean(a.map((r) => r.R)), 3)}`;
    o(`| ${id} | ${ys.join(', ')} | ${c(B)} | ${c(K)} | ${f(t(K, B, (r) => r.pnl))} | ${f(t(K, B, (r) => r.R))} |`);
  }
  o('');
  // F. breadth
  const bv = L.BRA.v.filter(Number.isFinite), q = (p) => quantile([...bv], p);
  o('## F. Astra breadth (EGX100 share with long score ≥ 80, per date)', '', `- ${bv.length} dates; quantiles 10/25/50/75/90/99% = ${[0.1, 0.25, 0.5, 0.75, 0.9, 0.99].map((p) => f(q(p), 1)).join(' / ')}%; max ${f(Math.max(...bv), 1)}%; days ≥ 30%: ${bv.filter((x) => x >= 30).length}, ≥ 40%: ${bv.filter((x) => x >= 40).length}, ≥ 50%: ${bv.filter((x) => x >= 50).length}.`);
  let all = 0, hi = 0; for (const st of L.stocks) { const ls = st.astra.ls; for (let i = 250; i < ls.length; i++) if (Number.isFinite(ls[i])) { all++; if (ls[i] >= 80) hi++; } }
  o(`- Share of all stock-bars (index ≥ 250, whole universe) with long score ≥ 80: ${f(100 * hi / all, 2)}% (${hi} / ${all}).`, '');
}

function synthetic() {
  const L = load14(args);
  const S = { ...L.U, bars: Object.fromEntries(L.U.symbols.map((s, k) => [s, shuffleBars(L.U.bars[s], 9500 + k)])) }, XS = ctx6(S, L.Mk);
  const stocks = S.symbols.map((s) => ({ sym: s, p: XS.prep[s], ict: XS.ict[s], d: XS.D[s], tr: XS.T[s], bars: S.bars[s], mintick: S.meta[s]?.mintick ?? 0.01, liq: false, IX: L.Mk.IX, BR: L.Mk.BR, valid: (r) => !spansJump(XS.jumps, r) }));
  for (const st of stocks) st.astra = astraSeries(st.bars);
  const C10 = cuts10(stocks); for (const st of stocks) st.C10 = C10;
  const CUTS = { Y: blockCuts(stocks, 'Y'), Q: blockCuts(stocks, 'Q') }, BRA = buildBreadth14(stocks);
  for (const st of stocks) { st.CUTS = CUTS; attachBreadth(st, BRA); }
  o('# R14 skeptic audit (synthetic: shuffled EGX100 bars, seeds 9500+k as the tool)', '', '| Model | Trades | WR | Loss/t | Net/t | CAGR | Indep. coin CAGR mean | beats | beats loss/t | Markov coin CAGR mean | beats | beats loss/t | Markov coin WR mean | Mean real blocked run / Markov run |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  const one = rec08(runAll14(stocks, ONE_G, { cuts: CUTS })), bo = basic(one);
  o(`| ONE | ${bo.n} | ${f(bo.wr, 1)}% | ${f(bo.lossPT)}% | ${f(bo.netPT)}% | ${f(shuf12(one, WF_FROM).cagr)}% | — | — | — | — | — | — | — | — |`);
  for (const id of ['Q-B80', 'Q-S30', 'Q-B80&S30']) {
    const kn = knobsOf(id), r = rec08(runAll14(stocks, kn, { cuts: CUTS })), b = basic(r), c = shuf12(r, WF_FROM).cagr, sh = pooledShare(stocks, kn.blk, CUTS).share, P = markovParams(stocks, kn.blk, CUTS);
    const I = [], M = [];
    for (let s = 1; s <= 20; s++) {
      const ic = blockCoin(stocks, kn.blk, CUTS, sh, s), mc = markovCoin(stocks, kn.blk, CUTS, P, s);
      const ri = rec08(runAll14(stocks, kn, { cuts: CUTS, coinOf: (st, k) => ({ blk: ic[k], m: null }) })), rm = rec08(runAll14(stocks, kn, { cuts: CUTS, coinOf: (st, k) => ({ blk: mc[k], m: null }) }));
      I.push({ c: shuf12(ri, WF_FROM).cagr, l: basic(ri).lossPT }); M.push({ c: shuf12(rm, WF_FROM).cagr, l: basic(rm).lossPT, w: basic(rm).wr });
    }
    const rr = runLen(stocks, (st) => blockedSet(st, kn.blk, CUTS), kn.blk, CUTS).mean, mr = runLen(stocks, (() => { const cc = markovCoin(stocks, kn.blk, CUTS, P, 1); return (st, k) => cc[k]; })(), kn.blk, CUTS).mean;
    o(`| ${id} | ${b.n} | ${f(b.wr, 1)}% | ${f(b.lossPT)}% | ${f(b.netPT)}% | ${f(c)}% | ${f(mean(I.map((x) => x.c)))}% | ${I.filter((x) => c > x.c).length}/20 | ${I.filter((x) => b.lossPT > x.l).length}/20 | ${f(mean(M.map((x) => x.c)))}% | ${M.filter((x) => c > x.c).length}/20 | ${M.filter((x) => b.lossPT > x.l).length}/20 | ${f(mean(M.map((x) => x.w)), 1)}% | ${f(rr)} / ${f(mr)} |`);
  }
  o('');
}

const t0 = Date.now();
if (part === 'real' || part === 'all') real();
if (part === 'synthetic' || part === 'all') synthetic();
o(`<!-- run time ${((Date.now() - t0) / 1000).toFixed(0)} s -->`);
const text = out.join('\n') + '\n';
if (args.out) fs.writeFileSync(args.out, text);
process.stdout.write(text);
