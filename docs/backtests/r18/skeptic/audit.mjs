// R18 skeptic audit (information; the skeptic's own code, research code untouched). Rules fixed here before running:
//  A. Independent re-implementation of ONE + the 18 part-2 stops from raw arrays (own exit loop written from the protocol text, own
//     market-stress lookup by linear scan of the market dates, own 'close < SMA20' test on p.sma20). Must equal runAll18 key for key
//     (sym|open|close|pnl 9 dp) for ONE and all 18 variants, real data (EGX100 + 96 OPEN extras), all years.
//  B. Next-open look-ahead in VS / VK: the width test 3 x ATR / ef uses ef = O[signal+1], unknown at the signal close. Re-run the
//     independent sim with the width measured on the signal close C[signal] (stop level still from ef): count changed decisions and
//     the lens change (whole record, information).
//  C. Look-ahead by truncation: load all data cut at 2016-06-30; every trade of ONE and the 18 variants that closes before the cut must
//     be identical (key) in the cut run and the full run, and vice versa.
//  D. Paired t (item 7) decomposed by the picked model family of each record row (wf re-run json): entry filters cannot change a
//     shared entry's pnl, so their d is ~0 by construction. Plus an information-only selection test: ONE record losers whose entry
//     the PICK skipped vs kept (Welch t on loss size).
//  E. Win-size table for PICK vs ONE (median win / loss, payoff, 0-2% wins, net per 10 trades) from the wf re-run json.
//   node docs/backtests/r18/skeptic/audit.mjs --data <egx-div> --extra <egx-div-extra> --wf <wf json> [--out f.md] [--json f.json]
import fs from 'node:fs';
import { parseArgs } from '../../../../tools/backtest/egx100-common.mjs';
import { slipFor } from '../../../../tools/backtest/one-validate.mjs';
import { WF_FROM } from '../../../../tools/backtest/r6-f04.mjs';
import { REC_TO } from '../../../../tools/backtest/r9-stocks.mjs';
import { sigOf } from '../../../../tools/backtest/r15-in-trade-adds.mjs';
import { load18, runAll18, knobs2, P2_FIXED, lens } from '../../../../tools/backtest/r18-full-capital.mjs';

const args = parseArgs(), Lo = [], o = (...s) => Lo.push(...(s.length ? s : ['']));
const t0 = Date.now(), J = {};
const key = (r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(9)}`;
const median = (a) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const sd = (a) => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, a.length - 1)); };
const COMM = 0.30, IDS = ['ONE', ...P2_FIXED];
const kOf = (id) => (id === 'ONE' ? null : knobs2(id));
const rec = (rows) => rows.filter((r) => r.open >= WF_FROM && r.open <= REC_TO);

// ---- A. independent simulator -----------------------------------------------------------------------------------------------------
function myStress(st, trig, Mk) {
  st._myStr ||= {}; if (st._myStr[trig]) return st._myStr[trig];
  const S = trig === 'B' ? Mk.BR : Mk.IX, out = new Uint8Array(st.bars.length); let k = -1;
  for (let i = 0; i < st.bars.length; i++) {
    const d = st.bars[i].date; while (k + 1 < S.dates.length && S.dates[k + 1] < d) k++;   // last market date strictly before d
    if (k < 0) continue;
    if (trig === 'B') out[i] = Number.isFinite(Mk.BR.b50[k]) && Mk.BR.b50[k] < 35 ? 1 : 0;
    else out[i] = k >= 5 && S.c[k] / S.c[k - 5] - 1 <= -0.03 ? 1 : 0;
  }
  return (st._myStr[trig] = out);
}
function mySim(st, kn, Mk, { widthOnClose = false } = {}) {
  const p = st.p, O = p.O, H = p.H, C = p.C, n = C.length, out = [], tick = st.mintick ?? 0.01, buf = (x) => x + Math.max(tick, 0.001 * x);
  const slip = slipFor(st.sym) / 100, sig = sigOf(st), str = kn?.ma ? myStress(st, kn.ma.trig, Mk) : null;
  let busy = -1;
  for (let i = 260; i < n - 2; i++) {
    if (i <= busy || !sig[i]) continue;
    const ef = O[i + 1], a = p.atr[i], ref = widthOnClose ? C[i] : ef, width = 300 * a / ref;
    if (kn?.vs != null && width > kn.vs) continue;
    let stop0 = ef - 3 * a; if (kn?.vk != null && width > kn.vk) stop0 = ef * (1 - kn.vk / 100);
    const lvl = ef + 3 * a, hit = buf(lvl);
    let val = 0, held = 1, act = -1, J0 = -1, prog = false, ttOn = false, paOn = false;
    for (let q = i + 1; q < n; q++) {
      if (C[q] >= ef + a) prog = true;
      if (kn?.tt && !prog && q - i >= kn.tt.N) ttOn = true;
      if (kn?.pa && H[q] >= buf(ef + kn.pa.a * a)) paOn = true;
      let stop = stop0;
      if (ttOn) stop = Math.max(stop, ef - kn.tt.m * a);
      if (paOn) stop = Math.max(stop, ef - kn.pa.b * a);
      if (act < 0 && kn?.ma && str[q]) stop = Math.max(stop, ef - kn.ma.m * a);
      if (C[q] <= stop) { J0 = q; break; }
      if (act < 0) {
        if (H[q] >= hit) { act = q; val += held * (1 / 3) * lvl; held *= 2 / 3; }
        if (q === i + 120) { J0 = q; break; }
      } else {
        if (q > i + 3 && C[q] < p.sma20[q]) { J0 = q; break; }
        if (q === i + 120) { J0 = q; break; }
      }
    }
    if (J0 < 0) continue;
    val += held * C[J0]; busy = J0;
    const pnl = 100 * ((val * (1 - slip)) / (ef * (1 + slip)) - 1) - COMM;
    const r = { sym: st.sym, open: p.bars[i].date, close: p.bars[J0].date, pnl, openIdx: i, closeIdx: J0, a, e: ef, t: p.bars[i].time };
    if (st.valid(r)) out.push(r);
  }
  return out;
}
const myAll = (L, kn, opt) => L.stocks.flatMap((st) => mySim(st, kn, L.Mk, opt));
const diff = (a, b) => { const A = new Set(a.map(key)), B = new Set(b.map(key)); return [[...A].filter((k) => !B.has(k)).length, [...B].filter((k) => !A.has(k)).length]; };

const L = load18(args), ENG = {};
o('# R18 skeptic audit', '', '## A. Independent simulator vs runAll18 (all years, EGX100 + 96 OPEN extras)', '', '| Model | Engine trades | Skeptic trades | Only engine | Only skeptic |', '|---|---|---|---|---|');
J.A = {};
for (const id of IDS) {
  const e = runAll18(L.stocks, kOf(id)), m = myAll(L, kOf(id)); ENG[id] = e;
  const [x, y] = diff(e, m); J.A[id] = { n: e.length, mine: m.length, onlyE: x, onlyM: y };
  o(`| ${id} | ${e.length} | ${m.length} | ${x} | ${y} |`);
}
o('');

// ---- B. width on the signal close ---------------------------------------------------------------------------------------------------
o('## B. VS / VK with the width measured on the signal close C[i] instead of the next open (whole record 2008–2026, information)', '',
  '| Model | Trades (open / close) | Decisions differing (signals) | aL open → close | WR open → close | G×100 open → close | net/t open → close | mW open → close |', '|---|---|---|---|---|---|---|---|');
J.B = {};
for (const id of P2_FIXED.filter((x) => /^V[SK]/.test(x))) {
  const kn = kOf(id), X = kn.vs ?? kn.vk; let dif = 0, tot = 0;
  for (const st of L.stocks) { const p = st.p, sig = sigOf(st); for (let i = 260; i < p.C.length - 2; i++) if (sig[i] && p.bars[i].date >= WF_FROM) { tot++; if ((300 * p.atr[i] / p.O[i + 1] > X) !== (300 * p.atr[i] / p.C[i] > X)) dif++; } }
  const a = lens(rec(ENG[id])), b = lens(rec(myAll(L, kn, { widthOnClose: true })));
  J.B[id] = { dif, tot, open: a, close: b };
  o(`| ${id} | ${a.n} / ${b.n} | ${dif} of ${tot} | ${a.aL.toFixed(2)} → ${b.aL.toFixed(2)} | ${a.wr.toFixed(2)} → ${b.wr.toFixed(2)} | ${a.G.toFixed(3)} → ${b.G.toFixed(3)} | ${a.netPT.toFixed(2)} → ${b.netPT.toFixed(2)} | ${a.mW.toFixed(2)} → ${b.mW.toFixed(2)} |`);
}
o('');

// ---- C. truncation ------------------------------------------------------------------------------------------------------------------
const CUTD = '2016-06-30', Lc = load18({ ...args, cut: CUTD });
o(`## C. Look-ahead by truncation: data cut at ${CUTD}; trades closing before the cut, cut run vs full run`, '', '| Model | Full run (close < cut) | Cut run (close < cut) | Only full | Only cut |', '|---|---|---|---|---|');
J.C = {};
for (const id of IDS) {
  const f = ENG[id].filter((r) => r.close < CUTD), c = runAll18(Lc.stocks, kOf(id)).filter((r) => r.close < CUTD), [x, y] = diff(f, c);
  J.C[id] = { full: f.length, cut: c.length, onlyF: x, onlyC: y };
  o(`| ${id} | ${f.length} | ${c.length} | ${x} | ${y} |`);
}
o('');

// ---- D / E. paired t by family, selection test, win size ---------------------------------------------------------------------------
const W = JSON.parse(fs.readFileSync(args.wf, 'utf8')), R = W.recTrades, oneR = rec(ENG.ONE);
const one = new Map(oneR.map((r) => [`${r.sym}|${r.open}`, r]));
const fam = (id) => (id === 'ONE' ? 'ONE' : id.split(':')[0] + (id.startsWith('r13') || id.startsWith('r14') || id.startsWith('r10') ? ' (entry filter)' : ' (hold / exit)'));
o('## D. Paired t of item 7 decomposed by the picked model of each record row', '', '| Family of the row\'s pick | Shared entries | d ≠ 0 | mean d (pts) | t |', '|---|---|---|---|---|');
const by = {};
for (const r of R) { const x = one.get(`${r.sym}|${r.open}`); if (!x) continue; const d = Math.min(r.pnl, 0) - Math.min(+x.pnl.toFixed(4), 0); (by[fam(r.wfPick)] ||= []).push(d); (by.ALL ||= []).push(d); }
J.D = {};
for (const [f, d] of Object.entries(by)) { const t = sd(d) > 0 ? mean(d) / sd(d) * Math.sqrt(d.length) : 0; J.D[f] = { n: d.length, nz: d.filter((x) => Math.abs(x) > 1e-3).length, m: mean(d), t }; o(`| ${f} | ${d.length} | ${J.D[f].nz} | ${mean(d).toFixed(4)} | ${t.toFixed(2)} |`); }
const recKeys = new Set(R.map((r) => `${r.sym}|${r.open}`)), losers = oneR.filter((r) => r.pnl <= 0);
const kept = losers.filter((r) => recKeys.has(`${r.sym}|${r.open}`)).map((r) => r.pnl), skipped = losers.filter((r) => !recKeys.has(`${r.sym}|${r.open}`)).map((r) => r.pnl);
const wt = (mean(kept) - mean(skipped)) / Math.sqrt(sd(kept) ** 2 / kept.length + sd(skipped) ** 2 / skipped.length);
const allKept = oneR.filter((r) => recKeys.has(`${r.sym}|${r.open}`)), allSk = oneR.filter((r) => !recKeys.has(`${r.sym}|${r.open}`));
J.sel = { kept: kept.length, skipped: skipped.length, aLkept: mean(kept), aLskip: mean(skipped), t: wt, wrKept: lens(allKept).wr, wrSkip: lens(allSk).wr };
o('', `Selection (information): ONE record losers whose entry the PICK also took: ${kept.length}, aL ${mean(kept).toFixed(2)}%; losers the PICK did not take: ${skipped.length}, aL ${mean(skipped).toFixed(2)}%; Welch t ${wt.toFixed(2)}. WR of ONE trades kept ${J.sel.wrKept.toFixed(2)}% vs not taken ${J.sel.wrSkip.toFixed(2)}%.`, '');
const ws = (rows) => { const m = lens(rows), W2 = rows.filter((r) => r.pnl > 0), Lq = rows.filter((r) => r.pnl <= 0); return { ...m, per10: 10 * m.netPT, wins10: 10 * W2.length / rows.length, aW: mean(W2.map((r) => r.pnl)), aLq: mean(Lq.map((r) => r.pnl)) }; };
J.E = { one: ws(oneR), pick: ws(R) };
o('## E. Win size (whole record)', '', '| Model | Trades | WR | Median win | Median loss | Payoff | 0–2% wins | Avg win | Avg loss | Net per 10 trades |', '|---|---|---|---|---|---|---|---|---|---|');
for (const [k, m] of [['ONE', J.E.one], ['PICK', J.E.pick]]) o(`| ${k} | ${m.n} | ${m.wr.toFixed(2)}% | +${m.mW.toFixed(2)}% | ${m.mL.toFixed(2)}% | ${m.payoff.toFixed(2)} | ${m.share02.toFixed(1)}% | +${m.aW.toFixed(2)}% | ${m.aLq.toFixed(2)}% | ${m.per10 >= 0 ? '+' : ''}${m.per10.toFixed(1)}% |`);
o('', `<!-- run time ${((Date.now() - t0) / 1000).toFixed(0)} s -->`);
const text = Lo.join('\n'); if (args.out) fs.writeFileSync(args.out, text + '\n'); if (args.json) fs.writeFileSync(args.json, JSON.stringify(J, null, 1)); process.stdout.write(text + '\n');
