// stage 2: independent walk-forward (selection, robustness bans, chain), gate metrics, controls, streak quality, parameter shift
import fs from 'node:fs';
import * as A from './lib7.mjs';
const SC = 'C:/Users/PC/AppData/Local/hermes/profiles/egx-skeptic/cache/scratch/r7/';
const W = A.loadAll();
const OUT = {}; const log = (...a) => console.log(...a);
const ONE = [...A.R6.run6(W.U, W.X, A.R6.ONE_M, 'r6'), ...A.R6.run6(W.E, W.XE, A.R6.ONE_M, 'r6', true)];
const cache = new Map();
const rowsOf = (id) => { if (id === 'ONE') return ONE; if (!cache.has(id)) cache.set(id, A.book(W, id).rows); return cache.get(id); };
const FAM = { P: ['P01', 'P02', 'P03', 'P04', 'P05', 'P06', 'P07', 'P08'], G: ['G01', 'G02', 'G03', 'G04'], K: ['K01', 'K02', 'K03', 'K04', 'K05', 'K06'], S: ['S01', 'S02', 'S03'], B: ['B01', 'B02', 'B03', 'B04'] };
const FO = ['P', 'G', 'K', 'S', 'B'], FIXED = FO.flatMap((f) => FAM[f]);
const CS = [['P', 'G'], ['P', 'K'], ['P', 'S'], ['P', 'B'], ['G', 'K'], ['G', 'S'], ['G', 'B'], ['K', 'S'], ['K', 'B'], ['S', 'B'], ['P', 'G', 'K', 'S', 'B']];
const NB = { G01: ['G02'], G02: ['G01'], G03: [], G04: ['G01', 'G03'], K01: ['K02', 'K03'], K02: ['K01', 'K04'], K03: ['K01', 'K04'], K04: ['K02', 'K03'], K05: ['K06'], K06: ['K05'], B01: ['B02', 'B03'], B02: ['B01', 'B04'], B03: ['B01', 'B04'], B04: ['B02', 'B03'] };
const YEARS = Array.from({ length: 19 }, (_, k) => 2008 + k);
function trainS(id, Y) { const tr = rowsOf(id).filter((r) => r.close < `${Y}-01-01`); const s = A.stats(tr, '2001-01-01'); return { id, net: s.net, loss: s.loss, streak: s.streak, dd: s.dd, maxClose: tr.reduce((m, r) => (r.close > m ? r.close : m), '') }; }
function select(Y, banned) {
  const memo = new Map(), sc = (id) => { if (!memo.has(id)) memo.set(id, trainS(id, Y)); return memo.get(id); };
  const one = sc('ONE'), f4 = sc('F04L'), q = (s) => s.streak <= one.streak && s.loss >= f4.loss && s.dd >= one.dd - 2;
  const fb = {};
  for (const f of FO) { const a = FAM[f].filter((x) => !banned.has(x)).map(sc); if (!a.length) continue; const qq = a.filter(q), pool = qq.length ? qq : a; fb[f] = pool.reduce((b, s) => (s.net > b.net ? s : b)).id; }
  const slots = [...FIXED.filter((x) => !banned.has(x)), ...CS.filter((c) => c.every((f) => fb[f])).map((c) => c.map((f) => fb[f]).join('+'))];
  const all = slots.map(sc), el = all.filter(q), top = el.reduce((b, s) => (!b || s.net > b.net ? s : b), null);
  return { Y, pick: top ? top.id : 'F04L', nq: el.length, nslots: all.length, one, f4, maxTrainClose: all.reduce((m, s) => (s.maxClose > m ? s.maxClose : m), ''), top };
}
const f4W = A.stats(A.rec08(rowsOf('F04L')), '2008-01-01', false);
const whole = Object.fromEntries(FIXED.map((id) => [id, A.stats(A.rec08(rowsOf(id)), '2008-01-01', false)]));
const beats = (s) => s.net > f4W.net && s.loss > f4W.loss;
const robust = Object.fromEntries(FIXED.map((id) => [id, id[0] === 'S' ? true : beats(whole[id]) && (NB[id] || []).every((n) => beats(whole[n]))]));
log('robust', JSON.stringify(Object.entries(robust).filter(([k, v]) => v && k[0] !== 'S').map(([k]) => k)));
const banned = new Set(); let picks, rounds = [];
for (let it = 0; it < 20; it++) {
  picks = YEARS.map((Y) => select(Y, banned));
  const used = [...new Set(picks.flatMap((p) => (p.pick === 'F04L' ? [] : p.pick.split('+'))))], bad = used.filter((x) => !robust[x]);
  rounds.push({ picks: picks.map((p) => `${p.Y} ${p.pick}`).join(', '), bad });
  if (!bad.length) break; bad.forEach((b) => banned.add(b));
}
rounds.forEach((r, k) => log('round', k + 1, r.picks, '| overfit', r.bad.join(',')));
const toolWf = JSON.parse(fs.readFileSync('G:/tradingViewIndicator/.worktrees/r7-f04/docs/backtests/r7/wf.json', 'utf8'));
log('picks equal tool:', picks.every((p) => toolWf.picks.find((q) => q.Y === p.Y).pick === p.pick), '| train data max close per year:', picks.map((p) => `${p.Y}:${p.maxTrainClose}`).join(' '));
log('qualifying slots per year', picks.map((p) => `${p.Y}:${p.nq}/${p.nslots}`).join(' '));
const yOf = (r) => +r.open.slice(0, 4);
function chain(pk, rf = rowsOf) { const out = [], lc = new Map(); for (const p of pk) { const rows = A.ord(rf(p.pick).filter((r) => yOf(r) === p.Y)); for (const r of rows) { const l = lc.get(r.sym); if (l && r.open <= l) continue; out.push({ ...r, Y: p.Y, pick: p.pick }); lc.set(r.sym, r.close); } } return out; }
const rec = chain(picks), one08 = A.rec08(ONE), f408 = A.rec08(rowsOf('F04L'));
const sR = A.stats(rec), sO = A.stats(one08), sF = A.stats(f408);
log('ONE ', A.fmt(sO)); log('PICK', A.fmt(sR)); log('F04L', A.fmt(sF));
const tk = new Set(toolWf.recTrades.map((r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(4)}`)); const mk = rec.map((r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(4)}`);
log('record vs tool recTrades:', rec.length, toolWf.recTrades.length, 'mine not in tool', mk.filter((k) => !tk.has(k)).length);
const yr = (rows) => Object.fromEntries(YEARS.map((Y) => [Y, A.mySized(rows.filter((r) => yOf(r) === Y), `${Y}-01-01`)]));
const yO = yr(one08), yR = yr(rec), yearsOk = YEARS.filter((Y) => yR[Y].dd >= yO[Y].dd - 3).length;
log('years ok', yearsOk, 'failing years', YEARS.filter((Y) => yR[Y].dd < yO[Y].dd - 3).join(','));
// equal count
const k = Math.ceil(0.05 * Math.max(rec.length, one08.length)), dropTop = (rows) => { const c = new Set([...rows].sort((a, b) => b.pnl - a.pnl).slice(0, k)); return rows.filter((r) => !c.has(r)); };
const eP = A.mySized(dropTop(rec), '2008-01-01'), eO = A.mySized(dropTop(one08), '2008-01-01');
log('equal-count k', k, 'PICK', sR.cagr.toFixed(2), '->', eP.cagr.toFixed(2), 'ONE', sO.cagr.toFixed(2), '->', eO.cagr.toFixed(2));
// random control (own draw code, tool rng)
function randomSet(seed) {
  const r = A.rng(seed), need = new Map(); for (const t of rec) { const kk = t.sym + '|' + t.open.slice(0, 4); need.set(kk, (need.get(kk) || 0) + 1); }
  const bySym = new Map(W.stocks.map((s, i) => [s.sym, i])), out = new Map();
  for (const [kk, n] of [...need.entries()].sort()) {
    const [sym, ys] = kk.split('|'), si = bySym.get(sym), st = W.stocks[si], p = st.p, el = [];
    for (let i = 260; i < p.C.length - 2; i++) if (st.bars[i].date.startsWith(ys) && p.atr[i] / p.C[i] >= 0.005 && p.vol20[i - 1] > 0 && p.O[i + 1] > 0 && (!st.liq || A.liquidAt(st.bars, i))) el.push(i);
    for (let m = 0; m < n && el.length; m++) { const j = Math.floor(r() * el.length); if (!out.has(si)) out.set(si, []); out.get(si).push([el[j], 'RND']); el.splice(j, 1); }
  }
  for (const v of out.values()) v.sort((a, b) => a[0] - b[0]);
  return out;
}
function randomRun(seeds) {
  const res = [];
  for (const s of seeds) { const RB = randomSet(s), c = new Map(); const rf = (id) => { if (!c.has(id)) c.set(id, A.book(W, id, { sig: (st, i) => RB.get(i) || [] }).rows); return c.get(id); };
    const rr = chain(picks, rf), z = A.mySized(rr, '2008-01-01'); res.push({ seed: s, n: rr.length, net: rr.reduce((x, y) => x + y.pnl, 0), cagr: z.cagr, dd: z.dd }); }
  const m = (f) => res.reduce((a, x) => a + x[f], 0) / res.length, sd = (f) => Math.sqrt(res.reduce((a, x) => a + (x[f] - m(f)) ** 2, 0) / (res.length - 1));
  return { res, n: m('n'), net: m('net'), cagr: m('cagr'), dd: m('dd'), sdCagr: sd('cagr'), seCagr: sd('cagr') / Math.sqrt(res.length), below: res.filter((x) => x.cagr < sR.cagr).length };
}
const R1 = randomRun(Array.from({ length: 20 }, (_, i) => 7001 + i)), R2 = randomRun(Array.from({ length: 20 }, (_, i) => 9001 + i));
for (const [nm, R] of [['seeds 7001-7020 (tool)', R1], ['seeds 9001-9020 (fresh)', R2]]) log('random', nm, 'n', R.n.toFixed(0), 'net', R.net.toFixed(0), 'cagr', R.cagr.toFixed(2), '±SE', R.seCagr.toFixed(2), 'sd', R.sdCagr.toFixed(2), 'dd', R.dd.toFixed(1), 'seeds with CAGR below PICK', R.below, '/20');
// per-trade random comparison (count-free): mean pnl per trade
log('mean pnl/trade: PICK', (sR.net / sR.n).toFixed(2), 'random(tool seeds)', (R1.net / R1.n).toFixed(2));
OUT.random = { R1: { ...R1, res: undefined }, R2: { ...R2, res: undefined } };
// count of variants beating F-04L on all three (whole record, hindsight)
const logJ = JSON.parse(fs.readFileSync('G:/tradingViewIndicator/.worktrees/r7-f04/docs/backtests/r7/log.json', 'utf8'));
const allW = Object.entries(logJ.whole).filter(([kk]) => kk !== 'ONE' && kk !== 'F04L');
const b3 = allW.filter(([, m]) => m.streak < 19 && m.loss > f4W.loss && m.net > f4W.net).map(([kk]) => kk), b3one = allW.filter(([, m]) => m.streak <= 16 && m.loss > f4W.loss && m.net > f4W.net).map(([kk]) => kk);
log('logged variants', allW.length, 'beat F-04L on streak<19, loss and net:', b3.join(',') || 'none', '| with streak<=16:', b3one.join(',') || 'none');
log('hindsight combos', JSON.stringify(logJ.wholeCombos));
// parameter shift: breadth exit level, alone and with the record's years
for (const be of [25, 27.5, 30, 32.5, 35, 37.5, 40]) { const s = A.stats(A.rec08(rowsOf({ brExit: be })), '2008-01-01'); log(`brExit ${be}`.padEnd(13), A.fmt(s), '| beats F04L', beats(s)); }
for (const id of ['P05+S03']) log(id, A.fmt(A.stats(A.rec08(rowsOf(id)))));
for (const be of [25, 27.5, 32.5, 35]) {
  const alt = (id) => (id === 'P05' ? { brExit: be } : id);
  const rf = (id) => rowsOf(alt(id)); const r2 = chain(picks, rf), s = A.stats(r2); log(`record with P05 -> brExit ${be}`.padEnd(30), A.fmt(s));
}
const rS = chain(picks.map((p) => ({ ...p, pick: p.pick === 'S03' ? 'S02' : p.pick }))), rS1 = chain(picks.map((p) => ({ ...p, pick: p.pick === 'S03' ? 'S01' : p.pick }))), rS0 = chain(picks.map((p) => ({ ...p, pick: p.pick === 'S03' ? 'F04L' : p.pick })));
log('record with S03 -> S02'.padEnd(30), A.fmt(A.stats(rS))); log('record with S03 -> S01'.padEnd(30), A.fmt(A.stats(rS1))); log('record with S03 -> F04L'.padEnd(30), A.fmt(A.stats(rS0)));
// streak quality
const top = (rows, n = 4) => A.runs(rows).slice(0, n).map((c) => `${c.length} (${c[0].open}→${c[c.length - 1].open}, ${c.reduce((x, y) => x + y.pnl, 0).toFixed(0)}%)`).join('; ');
log('longest runs ONE :', top(one08)); log('longest runs F04L:', top(f408)); log('longest runs PICK:', top(rec)); log('longest runs P05 whole:', top(A.rec08(rowsOf('P05'))));
const inWin = (r, a, b) => r.open >= a && r.open <= b, kk2 = (r) => r.sym + '|' + r.open;
for (const [a, b] of [['2018-01-01', '2018-12-31'], ['2018-03-01', '2018-07-31'], ['2019-07-01', '2019-10-31']]) {
  const F = f408.filter((r) => inWin(r, a, b)), P = rec.filter((r) => inWin(r, a, b)), Fk = new Set(F.map(kk2)), Pk = new Set(P.map(kk2));
  const onlyF = F.filter((r) => !Pk.has(kk2(r))), onlyP = P.filter((r) => !Fk.has(kk2(r))), sum = (x) => x.reduce((s, r) => s + r.pnl, 0);
  const same = P.filter((r) => Fk.has(kk2(r))), changed = same.filter((r) => { const f = F.find((x) => kk2(x) === kk2(r)); return Math.abs(f.pnl - r.pnl) > 1e-9; });
  const dChanged = changed.reduce((s, r) => s + r.pnl - F.find((x) => kk2(x) === kk2(r)).pnl, 0);
  log(`${a}..${b}: F04L ${F.length} trades ${sum(F).toFixed(0)}% | PICK ${P.length} ${sum(P).toFixed(0)}% | F04L-only entries ${onlyF.length} (${onlyF.filter((r) => r.pnl <= 0).length} losers, ${sum(onlyF).toFixed(0)}%) | PICK-only entries ${onlyP.length} (${sum(onlyP).toFixed(0)}%) | same entry, different exit ${changed.length} (Δ ${dChanged.toFixed(0)}%)`);
  if (a === '2018-03-01') { log('  F04L-only:', onlyF.map((r) => `${r.open} ${r.sym} ${r.pnl.toFixed(1)}`).join('; ')); log('  PICK-only:', onlyP.map((r) => `${r.open} ${r.sym} ${r.pnl.toFixed(1)}`).join('; ')); log('  changed exits:', changed.map((r) => `${r.open} ${r.sym} ${F.find((x) => kk2(x) === kk2(r)).pnl.toFixed(1)}→${r.pnl.toFixed(1)}`).join('; ')); }
}
// is the 2019-08 run present in F04L too?
const runOf = (rows, d) => A.runs(rows).find((c) => c.some((r) => r.open === d && r.sym === 'TMGH'));
log('2019-08 run containing TMGH 2019-08-14: F04L', runOf(f408, '2019-08-14')?.length, 'PICK', runOf(rec, '2019-08-14')?.length, 'ONE has TMGH that day?', one08.some((r) => r.sym === 'TMGH' && r.open === '2019-08-14'));
fs.writeFileSync(SC + 's2.json', JSON.stringify({ OUT, sR, sO, sF, picks: picks.map((p) => [p.Y, p.pick, p.nq, p.maxTrainClose]), rounds }, null, 1));
