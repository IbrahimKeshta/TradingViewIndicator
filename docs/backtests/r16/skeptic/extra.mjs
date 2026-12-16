// R16 skeptic extra checks (the skeptic's own code; research code untouched; uses book16, which audit.mjs matched with an independent
// book on 14 cases x 20 tie orders). Rules fixed here before running:
//  D. Plateau of the only pick S40 (hold age H): S30 and S60 next to S20 / S40 on the whole record (hindsight) and per training window
//     (every selection rule except the neighbour rule, which has no S30 / S60 definition in the protocol).
//  E. Fresh tie orders: the full walk-forward selection re-run with tie orders s = 21..40 (rng(9021..9040)) instead of 1..20.
//     A real pick should survive a new set of tie orders; a pick that vanishes was tie-order noise.
//  F. t-stat of the hindsight best rows (S10, S20, S40, K2-W0, KC-W0) vs B-RND: per-year return difference (book path, mean of 20 tie
//     orders) over 19 years; t = mean / sd x sqrt(19). Variant count 24 -> a lone winner needs t >= 3.
//  G. Synthetic sanity for the swap rows not in the researcher's run: S10, S40 (and S30 / S60) vs RS-swap controls on shuffled bars.
//  H. The 2020 pick decomposed: record with KC-W0 in 2020 (ranking only) vs S40 in 2020 (ranking + swap) vs B-RND; trades opened in 2020.
//   node docs/backtests/r16/skeptic/extra.mjs --data <egx-div> --extra <egx-div-extra> [--out f.md]
import fs from 'node:fs';
import { parseArgs } from '../../../../tools/backtest/egx100-common.mjs';
import { spansJump } from '../../../../tools/backtest/standard-report.mjs';
import { ctx6, WF_FROM, TRAIN_FROM, YEARS } from '../../../../tools/backtest/r6-f04.mjs';
import { shuffleBars } from '../../../../tools/backtest/r9-stocks.mjs';
import { astraSeries } from '../../../../tools/backtest/research/astra/astra-check.mjs';
import { load16, factory16, book16, knobsOf, SLOTS, BASE, windowOf, wholeOf, agg, selectWin16, orderAsOf, pathYear, tstats, recordRule } from '../../../../tools/backtest/r16-slot-priority.mjs';

const args = parseArgs(), L = load16(args), R = factory16(L), Lo = [], o = (...s) => Lo.push(...(s.length ? s : ['']));
const t0 = Date.now(), mean = (a) => a.reduce((x, y) => x + y, 0) / a.length, sd = (a) => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
const S = (h) => () => ({ key: 'KC', W: 0, S: h });
const ruleOf = (id, ord) => (/^S\d+$/.test(id) ? S(+id.slice(1)) : R.fixed(id, ord));
o('# R16 skeptic extra checks', '');

// ---- D. plateau ---------------------------------------------------------------------------------------------------------------------
const HS = [20, 30, 40, 60];
const whole = (id) => agg(R.runs(id, ruleOf(id), { maxPos: 8 }).map(wholeOf)), b = whole(BASE);
o('## D. Plateau of S40 (hold age), whole record 2008–2026, 8 slots (hindsight)', '', '| Row | Taken | WR | Med win | Med loss | Avg loser | Loss/trade | Total loss | Streak E shuf | CAGR mean (min…max) | DD |', '|---|---|---|---|---|---|---|---|---|---|---|');
const row = (lab, m) => o(`| ${lab} | ${m.n.toFixed(0)} | ${m.wr.toFixed(2)}% | ${m.medWin.toFixed(2)}% | ${m.medLoss.toFixed(2)}% | ${m.avgLoss.toFixed(2)}% | ${m.lossPT.toFixed(2)}% | ${m.loss.toFixed(0)}% | ${m.sE.toFixed(1)} | ${m.cagr.toFixed(2)}% (${m.cagrMin.toFixed(2)}…${m.cagrMax.toFixed(2)}) | ${m.dd.toFixed(2)}% |`);
row('B-RND', b); for (const h of HS) row(`S${h}`, whole(`S${h}`));
o('');
const lcOf = (Y) => R.lastBefore(`${Y}-01-01`);
const winOf = (id, Y, seeds = null) => agg((seeds ?? R.runs(id, ruleOf(id), { start: 'train', maxPos: 8 })).map((r) => windowOf(r, Y, lcOf(Y))));
const rules = (s, bb) => ({ CAGRmax: s.cagr > bb.cagrMax, DD: s.dd >= bb.dd, WR: s.wr >= bb.wr - 0.5, lossPT: s.lossPT >= bb.lossPT, avgLoss: s.avgLoss >= bb.avgLoss, medWin: s.medWin >= bb.medWin - 0.5, streak: s.sE <= bb.sE, CAGRmean: s.cagr > bb.cagr });
o('Per training window: rules missed (empty = all rules except neighbours pass) for S20 / S30 / S40 / S60:', '', '| Test year | S20 | S30 | S40 | S60 |', '|---|---|---|---|---|');
const passY = Object.fromEntries(HS.map((h) => [h, []]));
for (const Y of YEARS) {
  const bb = winOf(BASE, Y), cells = HS.map((h) => { const t = rules(winOf(`S${h}`, Y), bb), miss = Object.keys(t).filter((k) => !t[k]); if (!miss.length) passY[h].push(Y); return miss.length ? miss.join('+') : '**all pass**'; });
  o(`| ${Y} | ${cells.join(' | ')} |`);
}
o('', 'Windows passing every non-neighbour rule: ' + HS.map((h) => `S${h}: ${passY[h].join(', ') || 'none'}`).join('; ') + '.', '');

// ---- E. fresh tie orders -----------------------------------------------------------------------------------------------------------
const alt = new Map();
const altRuns = (id, ord) => { const k = id + (ord ? ord.join('') : ''); if (!alt.has(k)) { const out = []; for (let s = 21; s <= 40; s++) out.push(book16(R.train, { maxPos: 8, from: TRAIN_FROM, seed: 9000 + s, ruleAt: ruleOf(id, ord ?? undefined), feat: R.F.f, bySym: R.F.bySym, calendar: R.cal })); alt.set(k, out); } return alt.get(k); };
o('## E. Walk-forward selection re-run with fresh tie orders 21..40', '', '| Test year | Pick (orders 1..20, researcher) | Pick (orders 21..40) | Qualifying (21..40) |', '|---|---|---|---|');
const wfj = JSON.parse(fs.readFileSync('docs/backtests/r16/skeptic/wf-rerun.json', 'utf8'));
const altPicks = [];
for (const Y of YEARS) {
  const sc = (id) => { const ord = id.startsWith('K1') ? orderAsOf(R.train, Y) : null; return winOf(id, Y, altRuns(id, ord)); };
  const w = selectWin16(sc, { forceBase: Y === 2008 });
  altPicks.push({ Y, pick: w.pick, would: w.wouldPick, q: w.scores.filter((s) => s.qualifies).map((s) => s.id) });
  o(`| ${Y} | ${wfj.picks.find((p) => p.Y === Y).pick} | ${w.forced ? `B-RND (forced; rule: ${w.wouldPick})` : w.pick} | ${w.scores.filter((s) => s.qualifies).map((s) => s.id).join(', ') || '—'} |`);
}
o('');

// ---- F. t-stats ------------------------------------------------------------------------------------------------------------------------
o('## F. Year-by-year t-stat of the hindsight best rows vs B-RND (whole record, 8 slots, per-year book return, mean of 20 tie orders)', '', '| Row | Whole CAGR | Years better | Mean yearly Δ (pts) | sd | t (19 yrs) | Worst year Δ |', '|---|---|---|---|---|---|---|');
const yr = (id) => { const runs = R.runs(id, ruleOf(id), { maxPos: 8 }); return YEARS.map((Y) => mean(runs.map((r) => pathYear(r, Y).ret))); };
const yb = yr(BASE);
for (const id of ['S10', 'S20', 'S40', 'K2-W0', 'KC-W0']) {
  const y = yr(id), d = y.map((v, k) => v - yb[k]), t = mean(d) / sd(d) * Math.sqrt(d.length), w = d.reduce((m, v, k) => (v < m.v ? { v, Y: YEARS[k] } : m), { v: Infinity });
  o(`| ${id} | ${whole(id).cagr.toFixed(2)}% | ${d.filter((x) => x > 0).length}/19 | ${mean(d) >= 0 ? '+' : ''}${mean(d).toFixed(2)} | ${sd(d).toFixed(2)} | ${t.toFixed(2)} | ${w.v.toFixed(1)} (${w.Y}) |`);
}
o('');

// ---- H. 2020 decomposed --------------------------------------------------------------------------------------------------------------
o('## H. The 2020 pick decomposed (record book, 8 slots, mean of 20 tie orders)', '', '| Record rule for 2020 | 2020 return / DD | Whole CAGR / DD | Trades opened 2020: n / WR / loss per trade / mean R | Swaps (all years) |', '|---|---|---|---|---|');
for (const pick of ['B-RND', 'KC-W0', 'S40', 'S20', 'S30', 'S60']) {
  const rule = pick === BASE ? R.fixed(BASE) : /^S/.test(pick) ? ((d) => (d.slice(0, 4) === '2020' ? { key: 'KC', W: 0, S: +pick.slice(1) } : knobsOf(BASE))) : recordRule([{ Y: 2020, pick }], {});
  const runs = R.runs(pick === BASE ? BASE : `H2020:${pick}`, rule, { maxPos: 8 }), y = runs.map((r) => pathYear(r, 2020)), w = agg(runs.map(wholeOf));
  const t20 = agg(runs.map((r) => tstats(r.taken.filter((x) => x.row.open >= '2020-01-01' && x.row.open < '2021-01-01'), r.tie)));
  o(`| ${pick} | ${mean(y.map((x) => x.ret)).toFixed(1)}% / ${mean(y.map((x) => x.dd)).toFixed(1)}% | ${w.cagr.toFixed(2)}% / ${w.dd.toFixed(2)}% | ${t20.n.toFixed(1)} / ${t20.wr.toFixed(1)}% / ${t20.lossPT.toFixed(2)}% / ${t20.meanR.toFixed(3)} | ${mean(runs.map((r) => r.nSwap)).toFixed(1)} |`);
}
o('');

// ---- G. synthetic ---------------------------------------------------------------------------------------------------------------------
{
  const Sx = { ...L.U, bars: Object.fromEntries(L.U.symbols.map((s, k) => [s, shuffleBars(L.U.bars[s], 9500 + k)])) }, XS6 = ctx6(Sx, L.Mk);
  const stocks = Sx.symbols.map((s) => ({ sym: s, p: XS6.prep[s], ict: XS6.ict[s], d: XS6.D[s], tr: XS6.T[s], bars: Sx.bars[s], mintick: Sx.meta[s]?.mintick ?? 0.01, liq: false, IX: L.Mk.IX, BR: L.Mk.BR, valid: (r) => !spansJump(XS6.jumps, r) }));
  for (const st of stocks) st.astra = astraSeries(st.bars);
  const Q = factory16({ stocks });
  o('## G. Synthetic sanity for the swap rows (shuffled EGX100 bars, seeds 9500+k as the researcher; 8 slots)', '', '| Row | Taken | WR | CAGR mean | RS-swap control CAGR min…max (mean) | Beats RS |', '|---|---|---|---|---|---|');
  for (const h of [10, 20, 30, 40, 60]) {
    const m = agg(Q.runs(`S${h}`, S(h), { maxPos: 8 }).map(wholeOf)), c = Q.runs(`RS-S${h}`, () => ({ key: 'RS', W: 0, S: h }), { maxPos: 8, rs: true }).map((r) => r.cagr);
    o(`| S${h} | ${m.n.toFixed(0)} | ${m.wr.toFixed(1)}% | ${m.cagr.toFixed(2)}% | ${Math.min(...c).toFixed(2)}…${Math.max(...c).toFixed(2)} (${mean(c).toFixed(2)}) | ${c.filter((x) => x < m.cagr).length}/20 |`);
  }
  const bq = agg(Q.runs(BASE, Q.fixed(BASE), { maxPos: 8 }).map(wholeOf));
  o(`| B-RND | ${bq.n.toFixed(0)} | ${bq.wr.toFixed(1)}% | ${bq.cagr.toFixed(2)}% | — | — |`, '');
}
o(`<!-- run time ${((Date.now() - t0) / 1000).toFixed(0)} s -->`);
const text = Lo.join('\n'); if (args.out) fs.writeFileSync(args.out, text + '\n'); process.stdout.write(text + '\n');
