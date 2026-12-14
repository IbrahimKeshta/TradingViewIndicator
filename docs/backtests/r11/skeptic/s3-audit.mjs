// R11 skeptic s3: synthetic sanity (20 random-entry seeds), win-size audit, fewer-trades illusion, plateau of the 2009 pick, double
// costs and crash-year ablation. All rows come from MY simulator (lib11 myRun), which s1 showed equals runAll11 trade for trade.
import fs from 'node:fs';
import { load11, T11, T9, R6, R7, myRun, myMetrics, sized, f } from './lib11.mjs';
const { spansJump } = await import('file:///G:/tradingViewIndicator/.worktrees/r11-sc-exit/tools/backtest/standard-report.mjs');
const t0 = Date.now(), L = load11(), out = []; const o = (...s) => { for (const x of s) { out.push(x); console.log(x); } };
const rec08 = (rs) => rs.filter((r) => r.open >= '2008-01-01' && r.open <= '2026-12-31');
const cache = new Map(), rowsK = (lab, kn, opt) => { const k = lab + JSON.stringify(opt ?? {}); if (!cache.has(k)) cache.set(k, myRun(L.stocks, kn, opt)); return cache.get(k); };
const rows = (id, opt) => rowsK(id, T11.knobsOf(id), opt);
o('# R11 skeptic s3', '', `EXAM symbols loaded: ${L.examHit.length}`, '');

// ---- 1. win-size audit + fewer-trades illusion (whole record 2008-2026; information) ----
const fam = ['ONE', ...Object.keys(T11.FIXED), ...T11.KDELTA.map((d) => 'L05~' + d)];
o('## 1. Win size and fewer-trades check, every fixed variant + the 2009 K rows (whole record 2008–2026, real fills; hindsight, information)', '',
  'WR>2% = share of trades that win more than 2% (WR with scratch wins removed). Loss/trade = total loss ÷ trades.', '',
  '| Model | Trades | WR | WR>2% | Med win | |Med loss| | Payoff | 0–2% | Avg loser | Loss/trade | Streak (entry) | Sized CAGR / DD (shuf mean) |', '|---|---|---|---|---|---|---|---|---|---|---|---|');
const M = {};
for (const id of fam) {
  const r = rec08(rows(id)), m = myMetrics(r, '2008-01-01'); M[id] = m;
  const w2 = 100 * r.filter((x) => x.pnl > 2).length / r.length;
  o(`| ${id} | ${m.n} | ${m.wr.toFixed(1)}% | ${w2.toFixed(1)}% | ${f(m.medWin)}% | ${(-m.medLoss).toFixed(2)}% | ${m.payoff.toFixed(2)} | ${m.share02.toFixed(1)}% | ${f(m.avgLoss)}% | ${f(m.loss / m.n)}% | ${m.streakE} | ${m.sz.cagr.toFixed(1)}% / ${m.sz.dd.toFixed(1)}% |`);
}
o('');

// ---- 2. plateau of the 2009 pick L05 (lock 4 ATR -> +2 ATR) one step either side per knob ----
const L05 = T11.FIXED.L05, rg = (a, fl) => [{ a, au: 'atr', f: fl, fu: 'atr' }];
const PL = { L05: L05, 'trig 3': { ...L05, locks: rg(3, 2) }, 'trig 5': { ...L05, locks: rg(5, 2) }, 'floor 1.5': { ...L05, locks: rg(4, 1.5) }, 'floor 2.5': { ...L05, locks: rg(4, 2.5) },
  'L04 (3→1.5, tool nb)': T11.FIXED.L04, 'no ladder': { ...L05, ladder: false }, 'cap 120': { ...L05, cap: 120 } };
const tr09 = (rs) => rs.filter((r) => r.close < '2009-01-01');
const one09 = (() => { const r = tr09(rows('ONE')), m = myMetrics(r, '2001-01-01'); return m; })();
o('## 2. Plateau of the only pick (L05, test year 2009): each lock knob one step either side, plus structure toggles', '',
  `Window = trades closed before 2009 (from 2001), as the selection saw it. ONE on that window: WR ${one09.wr.toFixed(1)}%, med win ${f(one09.medWin)} / med loss ${f(one09.medLoss)}, entry streak ${one09.streakE}, total loss ${Math.round(one09.loss)}%, sized ${one09.sz.cagr.toFixed(2)}% / ${one09.sz.dd.toFixed(2)}%.`, '',
  '| Model | 2009 window: WR / med win / med loss / streak / total loss / sized CAGR / DD | Meets own rules? | Beats ONE CAGR? | 2009 test year: trades / net / WR | Whole record: WR / med win / med loss / streak / sized CAGR / DD |', '|---|---|---|---|---|---|');
for (const [lab, kn] of Object.entries(PL)) {
  const all = rowsK('PL' + lab, kn), w = myMetrics(tr09(all), '2001-01-01'), y = all.filter((r) => r.open.startsWith('2009')), my = myMetrics(y, '2009-01-01', { sim: false }), wh = myMetrics(rec08(all), '2008-01-01');
  const own = w.medWin >= -w.medLoss && w.wr >= one09.wr - 3 && w.streakE <= one09.streakE && w.loss >= one09.loss && w.sz.dd >= one09.sz.dd - 2;
  o(`| ${lab} | ${w.wr.toFixed(1)}% / ${f(w.medWin)} / ${f(w.medLoss)} / ${w.streakE} / ${Math.round(w.loss)} / ${w.sz.cagr.toFixed(2)}% / ${w.sz.dd.toFixed(2)}% | ${own ? 'yes' : 'no'} | ${w.sz.cagr > one09.sz.cagr ? 'yes' : 'no'} | ${my.n} / ${Math.round(my.net)}% / ${my.wr.toFixed(1)}% | ${wh.wr.toFixed(1)}% / ${f(wh.medWin)} / ${f(wh.medLoss)} / ${wh.streakE} / ${wh.sz.cagr.toFixed(1)}% / ${wh.sz.dd.toFixed(1)}% |`);
}
o('');

// ---- 3. double costs (PICK = L05 in 2009, ONE otherwise; my simulator) ----
const picks = JSON.parse(fs.readFileSync('C:/Users/PC/AppData/Local/hermes/profiles/egx-skeptic/cache/scratch/r11/s1-picks.json', 'utf8'));
const chainOf = (opt) => { const recd = [], last = new Map(); for (const p of picks) for (const r of rows(p.pick, opt).filter((r) => +r.open.slice(0, 4) === p.Y).sort((a, b) => a.t - b.t || (a.sym < b.sym ? -1 : 1))) { const lc = last.get(r.sym); if (lc && r.open <= lc) continue; recd.push(r); last.set(r.sym, r.close); } return recd; };
o('## 3. Costs: normal vs double (0.60% commission, 2× slippage), same picks', '', '| Costs | Model | Trades | WR | Med win / med loss | Total loss | Avg loser | Streak | Net | Net w/o top 5% | Sized CAGR / DD (shuf) |', '|---|---|---|---|---|---|---|---|---|---|---|');
for (const [lab, opt] of [['normal', undefined], ['double', { comm: 0.60, slipMul: 2 }]]) {
  for (const [nm, rs] of [['ONE', rec08(rows('ONE', opt))], ['PICK', chainOf(opt)], ['L05 alone', rec08(rows('L05', opt))]]) {
    const m = myMetrics(rs, '2008-01-01');
    o(`| ${lab} | ${nm} | ${m.n} | ${m.wr.toFixed(2)}% | ${f(m.medWin)} / ${f(m.medLoss)} | ${Math.round(m.loss)} | ${f(m.avgLoss)} | ${m.streakE} | ${Math.round(m.net)} | ${Math.round(m.top5)} | ${m.sz.cagr.toFixed(2)}% / ${m.sz.dd.toFixed(2)}% |`);
  }
}
o('');

// ---- 4. crash-year ablation for the calm-condition variants (T01, T02 = L06); none was picked, information ----
o('## 4. Crash-year ablation (calm-condition variants T01 and T02/L06; drop trades opened in 2008, 2011, 2020; information — no calm variant was picked)', '',
  '| Model | Set | Trades | WR | Med win / med loss | Net | Net w/o top 5% | Streak | Sized CAGR / DD (shuf) |', '|---|---|---|---|---|---|---|---|---|');
const crash = (r) => !['2008', '2011', '2020'].includes(r.open.slice(0, 4));
for (const id of ['ONE', 'T01', 'T02', 'L07']) for (const [set, flt] of [['all', () => true], ['w/o 2008, 2011, 2020', crash]]) {
  const m = myMetrics(rec08(rows(id)).filter(flt), '2008-01-01');
  o(`| ${id} | ${set} | ${m.n} | ${m.wr.toFixed(1)}% | ${f(m.medWin)} / ${f(m.medLoss)} | ${Math.round(m.net)} | ${Math.round(m.top5)} | ${m.streakE} | ${m.sz.cagr.toFixed(2)}% / ${m.sz.dd.toFixed(2)}% |`);
}
// calm-lock exits by year for T01: how many and their mean pnl
const t01 = rec08(rows('T01')), byY = {};
for (const r of t01) { const y = r.open.slice(0, 4); byY[y] ??= { n: 0, calm: 0, pc: 0 }; byY[y].n++; if (r.reason === 'CalmLock') { byY[y].calm++; byY[y].pc += r.pnl; } }
o('', 'T01 calm-lock exits per year (count of trades / calm-lock exits / mean pnl of those): ' + Object.entries(byY).map(([y, v]) => `${y} ${v.n}/${v.calm}/${v.calm ? f(v.pc / v.calm, 1) : '—'}`).join('; '), '');

// ---- 5. synthetic random-walk sanity, 20 random-entry seeds ----
const U = L.U, S = { ...U, bars: Object.fromEntries(U.symbols.map((s, k) => [s, T9.shuffleBars(U.bars[s], 9700 + k)])) }, XS = R6.ctx6(S, L.Mk);
const SS = S.symbols.map((s) => ({ sym: s, p: XS.prep[s], ict: XS.ict[s], d: XS.D[s], tr: XS.T[s], bars: S.bars[s], mintick: S.meta[s]?.mintick ?? 0.01, liq: false, IX: L.Mk.IX, valid: (r) => !spansJump(XS.jumps, r) }));
o('## 5. Synthetic random-walk sanity (each EGX100 stock: daily bars shuffled as blocks relative to the previous close, first price kept; MY seeds 9700+k; 20 random-entry seeds; EGX30 calm flag stays real)', '',
  '| Model | Trades | WR | Net/trade | Sized CAGR (alphabetical) | Random mean: WR / net/trade / CAGR | Random net/trade range | z (net/trade) | Seeds beating model on net/trade |', '|---|---|---|---|---|---|---|---|---|');
const SYN = {};
for (const id of ['ONE', 'T01', 'L05', 'L06', 'L07', 'P03', 'H02', 'L05~k10']) {
  const kn = T11.knobsOf(id), rs = rec08(myRun(SS, kn)), m = myMetrics(rs, '2008-01-01', { sim: false }), cg = R7 && sized(rs, '2008-01-01', 1).alpha.cagr;
  const res = [];
  for (let s = 1; s <= 20; s++) {
    const RC = T11.randomCand11(SS, rs, 12000 + s), rr = rec08(myRun(SS, kn, { candOf: (st) => RC.get(st) })), mm = myMetrics(rr, '2008-01-01', { sim: false });
    res.push({ wr: mm.wr, npt: mm.netPT, cagr: sized(rr, '2008-01-01', 1).alpha.cagr });
  }
  const mean = (k) => res.reduce((a, x) => a + x[k], 0) / res.length, sd = Math.sqrt(res.reduce((a, x) => a + (x.npt - mean('npt')) ** 2, 0) / 19);
  SYN[id] = { npt: m.netPT, rnd: mean('npt') };
  o(`| ${id} | ${m.n} | ${m.wr.toFixed(1)}% | ${f(m.netPT)}% | ${cg.toFixed(1)}% | ${mean('wr').toFixed(1)}% / ${f(mean('npt'))}% / ${mean('cagr').toFixed(1)}% | ${f(Math.min(...res.map((x) => x.npt)))}…${f(Math.max(...res.map((x) => x.npt)))} | ${((m.netPT - mean('npt')) / sd).toFixed(2)} | ${res.filter((x) => x.npt >= m.netPT).length}/20 |`);
}
o('', 'Exit-only edge on noise (variant minus ONE, signal entries vs random entries): ' + Object.keys(SYN).filter((k) => k !== 'ONE').map((k) => `${k} ${f(SYN[k].npt - SYN.ONE.npt)} vs ${f(SYN[k].rnd - SYN.ONE.rnd)}`).join('; ') + ' (net/trade, % points).', '');
o(`run time ${((Date.now() - t0) / 1000).toFixed(0)} s`);
fs.writeFileSync(new URL('./s3.txt', import.meta.url), out.join('\n') + '\n');
