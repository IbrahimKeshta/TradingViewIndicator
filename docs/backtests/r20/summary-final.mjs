// R20 user-summary generator. Reads r20/run.json (the researcher's run, skeptic re-ran it byte-identical). No new simulation.
// Medians over the 20 priority orders; marks vs ONE (Mode OPEN) are generated here, never by hand.
// Usage: node docs/backtests/r20/summary-final.mjs   -> writes docs/backtests/2026-12-17-r20-summary.md
import fs from 'node:fs';
const J = JSON.parse(fs.readFileSync(new URL('./run.json', import.meta.url)));
const OUT = new URL('../2026-12-17-r20-summary.md', import.meta.url);

const NAME = { ONE: 'ONE', 'X-IDX': 'X-IDX', U5: 'U5', 'U5-early': 'U5-E' };
const MODELS = ['ONE', 'X-IDX', 'U5', 'U5-early'];
const ROWS = [];
for (const mode of ['OPEN', 'CLOSE']) for (const m of MODELS) ROWS.push({ m, mode, code: NAME[m] + (mode === 'CLOSE' ? '·C' : '') });
const med = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const q = (a, p) => { const s = [...a].sort((x, y) => x - y), i = (s.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return s[lo] + (s[hi] - s[lo]) * (i - lo); };
const runs = (period, m, mode, cfg = 'LIVE') => J.runs.filter((r) => r.period === period && r.model === m && r.mode === mode && r.cfg === cfg);
const M = (period, m, mode, f, cfg = 'LIVE') => med(runs(period, m, mode, cfg).map((r) => f(r.st)));
const fx = (x, n = 1) => Number(x).toLocaleString('en-US', { minimumFractionDigits: n, maximumFractionDigits: n });
const pc = (x, n = 1, sg = false) => (x < 0 ? '−' : sg && x > 0 ? '+' : '') + fx(Math.abs(x), n) + '%';
const egp = (x) => fx(Math.round(x), 0);
const mark = (v, b, dir) => (Math.abs(v - b) < 1e-9 ? ' ⚪' : (dir > 0) === (v > b) ? ' 🟢' : ' 🔴');

// column: [code, getter(st, period, m), formatter, dir(0 = no mark)]
const colsA = [
  ['T', (s) => s.n, (v) => fx(v, 0), 0], ['W', (s) => s.w, (v) => fx(v, 0), 0], ['L', (s) => s.l, (v) => fx(v, 0), 0],
  ['WR', (s) => s.wr, (v) => pc(v), 1], ['mW', (s) => s.mW, (v) => pc(v, 2, true), 1], ['mL', (s) => -s.mL, (v) => pc(-v, 2), -1],
  ['aW', (s) => s.aW, (v) => pc(v, 2, true), 1], ['aL', (s) => -s.aL, (v) => pc(-v, 2), -1],
  ['aL EGP', (s) => -s.aLE, (v) => '−' + egp(v), -1], ['streak', (s) => s.stk, (v) => fx(v, 0), -1]];
const colsB = [
  ['end EGP', (s) => s.end, (v) => egp(v), 1], ['CAGR', (s) => s.cagr, (v) => pc(v, 2), 1], ['DD', (s) => s.dd, (v) => pc(v), 1],
  ['worst yr', (s) => s.worstYear, (v) => pc(v), 1], ['worst mo', (s) => s.worstMonth, (v) => pc(v), 1],
  ['UW mo', (s) => s.uwDays / 30.4, (v) => fx(v, 0), -1], ['inv %', (s) => s.invested, (v) => fx(v, 1) + '%', 0],
  ['PF', (s) => s.pf, (v) => fx(v, 2), 1], ['missed', (s) => s.signals - s.taken, (v) => fx(v, 0), 0],
  ['gap', (s, p, m) => s.netPT - J.research[m + '|' + p].netPT, (v) => (v >= 0 ? '+' : '−') + fx(Math.abs(v), 2) + ' pt', 1]];

function table(period, cols, withBH) {
  const base = ROWS[0];
  const val = (r, c) => M(period, r.m, r.mode, (s) => c[1](s, period, r.m));
  const baseVals = cols.map((c) => val(base, c));
  // crown: best CAGR among rows whose median DD is no deeper than ONE's
  let crown = null;
  const baseDD = M(period, 'ONE', 'OPEN', (s) => s.dd);
  for (const r of ROWS) { const dd = M(period, r.m, r.mode, (s) => s.dd), cg = M(period, r.m, r.mode, (s) => s.cagr); if (dd >= baseDD - 1e-9 && (!crown || cg > crown.cg)) crown = { r, cg }; }
  const L = [`| M | ${cols.map((c) => c[0]).join(' | ')} |`, `|---|${cols.map(() => '---').join('|')}|`];
  for (const r of ROWS) {
    const isB = r === base;
    const cells = cols.map((c, i) => { const v = val(r, c); let s = c[2](v); if (!isB && c[3]) s += mark(v, baseVals[i], c[3]); return isB ? `**${s}**` : s; });
    L.push(`| ${isB ? '**' + r.code + '**' : r.code + (crown && crown.r === r ? ' 👑' : '')} | ${cells.join(' | ')} |`);
  }
  if (withBH) {
    const b = J.bh[period];
    const bm = { end: b.end, cagr: b.cagr, dd: b.dd, worstYear: b.worstYear, worstMonth: b.worstMonth, uwDays: b.uwDays };
    const get = { 'end EGP': () => egp(b.end), CAGR: () => pc(b.cagr, 2), DD: () => pc(b.dd), 'worst yr': () => pc(b.worstYear), 'worst mo': () => pc(b.worstMonth), 'UW mo': () => fx(b.uwDays / 30.4, 0) };
    const cmp = { 'end EGP': [b.end, 1], CAGR: [b.cagr, 1], DD: [b.dd, 1], 'worst yr': [b.worstYear, 1], 'worst mo': [b.worstMonth, 1], 'UW mo': [b.uwDays / 30.4, -1] };
    cmp['end EGP'][1] = 0; cmp.CAGR[1] = 0; // no mark: price index vs dividend-adjusted account (skeptic M3)
    L.push(`| EGX30 | ${cols.map((c, i) => (get[c[0]] ? get[c[0]]() + (cmp[c[0]][1] ? mark(cmp[c[0]][0], baseVals[i], cmp[c[0]][1]) : '') : '—')).join(' | ')} |`);
  }
  return { text: L.join('\n'), crown };
}

function rangeLine(period) {
  return ROWS.map((r) => { const a = runs(period, r.m, r.mode).map((x) => x.st.cagr); return `${r.code} ${pc(q(a, 0.1), 1)} to ${pc(q(a, 0.9), 1)}`; }).join('; ');
}
function yearly(period) {
  const years = Object.keys(runs(period, 'ONE', 'OPEN')[0].st.years);
  const cols = ROWS.filter((r) => r.mode === 'OPEN');
  const L = [`| Year | ${cols.map((r) => r.code).join(' | ')} | EGX30 |`, `|---|${cols.map(() => '---').join('|')}|---|`];
  for (const y of years) {
    const v = cols.map((r) => M(period, r.m, 'OPEN', (s) => s.years[y]));
    const bh = J.bh[period].years[y];
    L.push(`| ${y} | ${v.map((x, i) => (i === 0 ? '**' + pc(x) + '**' : pc(x) + mark(x, v[0], 1))).join(' | ')} | ${pc(bh)} |`);
  }
  return L.join('\n');
}
// cost of waiting a night
function wait(period) {
  const L = ['| M | OPEN CAGR | CLOSE CAGR | OPEN−CLOSE | OPEN DD | CLOSE DD | entries cut 2% | exits cut 2% |', '|---|---|---|---|---|---|---|---|'];
  for (const m of MODELS) {
    const o = M(period, m, 'OPEN', (s) => s.cagr), c = M(period, m, 'CLOSE', (s) => s.cagr);
    const od = M(period, m, 'OPEN', (s) => s.dd), cd = M(period, m, 'CLOSE', (s) => s.dd);
    const ce = M(period, m, 'CLOSE', (s) => s.close2.cutEntry / Math.max(1, s.close2.entries) * 100), cx = M(period, m, 'CLOSE', (s) => s.close2.cutExit / Math.max(1, s.close2.exits) * 100);
    L.push(`| ${NAME[m]} | ${pc(o, 2)} | ${pc(c, 2)} | ${(o - c >= 0 ? '+' : '−') + fx(Math.abs(o - c), 2)} pt | ${pc(od)} | ${pc(cd)} | ${fx(ce, 0)}% | ${fx(cx, 0)}% |`);
  }
  return L.join('\n');
}
// sensitivity: mean CAGR change over the 4 models, Mode OPEN, vs LIVE
const CFG = [['1 off: exits at trigger close', 'next-open exits (vs exit at trigger close)'], ['2 off: no slippage or costs', 'slippage + costs'], ['3 off: no locked days', 'locked (limit) days'], ['4 off: no liquidity caps', 'liquidity caps (5% entry, 10% exit)'], ['5 off: cash settles at once', 'T+2 cash settlement'], ['7 off: restructurings skipped', 'restructuring / jump handling'], ['8 on: 10% tax on realised gain', '10% tax on gains (extra, not in LIVE)'], ['9 on: double costs', 'double costs (extra, not in LIVE)'], ['info: slot freed when the exit is ordered', 'strict slot rule (slot held until fully sold)']];
function sens() {
  const out = [];
  for (const [cfg, label] of CFG) {
    const d = {};
    for (const p of ['2008-2026', '2020-2026']) {
      const diffs = MODELS.map((m) => M(p, m, 'OPEN', (s) => s.cagr, cfg) - M(p, m, 'OPEN', (s) => s.cagr));
      d[p] = { mean: diffs.reduce((a, b) => a + b, 0) / diffs.length, min: Math.min(...diffs), max: Math.max(...diffs) };
    }
    out.push({ cfg, label, d, score: Math.abs(d['2008-2026'].mean) });
  }
  out.sort((a, b) => b.score - a.score);
  const L = ['| # | Mechanic | 2008-26 mean | 2008-26 range | 2020-26 mean | 2020-26 range |', '|---|---|---|---|---|---|'];
  const sg = (x) => (x >= 0 ? '+' : '−') + fx(Math.abs(x), 2);
  out.forEach((o, i) => L.push(`| ${i + 1} | ${o.label} | ${sg(o.d['2008-2026'].mean)} | ${sg(o.d['2008-2026'].min)} to ${sg(o.d['2008-2026'].max)} | ${sg(o.d['2020-2026'].mean)} | ${sg(o.d['2020-2026'].min)} to ${sg(o.d['2020-2026'].max)} |`));
  return L.join('\n');
}

const P1 = '2008-2026', P2 = '2020-2026';
const lead = (p) => MODELS.map((m) => `${NAME[m]} **${egp(M(p, m, 'OPEN', (s) => s.end))}** (max DD ${pc(M(p, m, 'OPEN', (s) => s.dd))})`).join(', ');
const bhl = (p) => `EGX30 price index bought and held: ${egp(J.bh[p].end)} (DD ${pc(J.bh[p].dd)})`;
const t = {};
for (const p of [P1, P2]) { t[p + 'a'] = table(p, colsA, false); t[p + 'b'] = table(p, colsB, true); }

const doc = `# Round 20: ONE vs X-IDX vs U5 as a realistic live account (user summary)

Verdict: **no PASS/FAIL gate in this round** (it measures, it selects nothing). **U5 / U5-E give a better account on drawdown (fairly sure). There is no evidence they grow more than ONE. X-IDX is not better.** Everything below is **in-sample**: 2008-01-01 to 2026-12-16 on stocks already seen, today's listings (survivorship). U5's CMF cut was fitted on 2008-2019, so U5 is partly hindsight; U5-E (cut fitted on 2008-2015) is the more honest estimate. Only the forward log is a clean test. Every number is from \`r20/run.json\` (skeptic re-ran it byte-identical); the skeptic review wins where it corrects.

## 1. What 1,000,000 EGP became (Mode OPEN: every order at the next open; median of 20 priority orders)

- **2008-2026:** ${lead(P1)}. ${bhl(P1)}.
- **2020-2026:** ${lead(P2)}. ${bhl(P2)}.
- Same growth range, about half the drawdown for U5 / U5-E. The skeptic's checks: with an entry-day liquidity cap U5's small CAGR lead disappears (2020-26: U5 24.24% vs ONE 24.69%); U5-E's least in-sample window (2016-26) grows 2.1 pts/yr **less** than ONE (15.65% vs 17.72%); the drawdown lead holds in every sub-period and against random thinning of ONE's signals.

Legend: ONE = today's One Position model (**bold baseline**); X-IDX = ONE skipping signals while the index trend is Down; U5 = index not Down AND CMF(20) > 0.199 (cut fitted 2008-2019, in-sample); U5-E = U5 with the cut fitted on 2008-2015 only (0.172); "·C" = Mode CLOSE (entries and close-triggered exits at that day's close in the closing session, capped at 2% of the day's traded value, rest at the next open; **session rules unverified**, confirm with the broker; early years optimistic); EGX30 = the index price series bought and held (no dividends, so its CAGR is not comparable to the dividend-adjusted account; only its drawdown comparison stands). Marks: 🟢/🔴 vs ONE (script-generated; lower is better for aL, mL, aL EGP, streak, DD, UW; unmarked = count or exposure columns, where fewer trades is not "better"). 👑 = best CAGR among rows whose max DD is no deeper than ONE's. T, W, L = closed account trades, separate medians, so W + L does not equal T. Among Mode OPEN rows alone the crown goes to U5 (2008-26) and U5-E (2020-26), since ·C needs the unverified closing session; aL EGP = average loser in EGP; UW mo = longest time under water (days / 30.4); inv % = days invested; missed = signals not taken (mostly "no slot": 8 positions cap); gap = live net per trade minus research net per trade (percentage points).

## 2. 2008-2026 (in-sample)

(a) Trades and win size, %

${t[P1 + 'a'].text}

(b) Account

${t[P1 + 'b'].text}

10-90% range of CAGR over the 20 priority orders: ${rangeLine(P1)}.

## 3. 2020-2026 (in-sample; for U5 out of its fitting window, but the rule itself was chosen on this data)

(a) Trades and win size, %

${t[P2 + 'a'].text}

(b) Account

${t[P2 + 'b'].text}

10-90% range of CAGR over the 20 priority orders: ${rangeLine(P2)}.

## 4. Yearly returns, 2008-2026 (Mode OPEN; each cell is a median, so a row is not one account)

${yearly(P1)}

## 5. What the live mechanics cost

CAGR change in Mode OPEN when one mechanic is switched (mean over the 4 models, with the range; positive = the account would grow faster without it; "extra" rows are not part of LIVE and show what they would cost):

${sens()}

- The liquidity cap dominates by far: it is a size limit (the account outgrows small stocks as equity compounds), not an edge. The skeptic notes the early-year limit is stricter than reality (adjusted close × raw volume), which raises every model by 1.3-3.4 pts if doubled; the ranking does not change.
- 8 slots take only about a fifth of the research trades; live net per trade is below research for every model in 2008-2026 (the "gap" column), almost all of it which trades the account could take plus next-open execution, not costs (cost model: 0.01-0.03 pt).
- The slot row is the cost of obeying the cap of 8 strictly (a slot stays taken until a liquidity-capped sale is fully done). Freeing it at the order would have let the account hold up to 10 names.
- "missed" counts every signal not taken: no free slot (the bulk), extra stocks not liquid at the signal, liquidity, and held.

Cost of waiting a night (Mode OPEN vs CLOSE; the 2% closing-session cap cut a large share of fills, so CLOSE is part close fill, part next open):

2008-2026

${wait(P1)}

2020-2026

${wait(P2)}

The sign flips by model and every difference sits inside the priority-order ranges, so there is no clear cost of waiting a night. The closing-session rules are unverified.

## 6. What it means

- For small losses: U5 / U5-E roughly halve ONE's drawdown (about −17% to −19% vs −39% in 2008-26), with far shorter time under water and a worst year near −4% to −8% vs −19%. That holds outside the priority-order range, in every sub-period, and against a random-skip control. It is still in-sample.
- For more net: no evidence. Growth ties ONE overall, and realistic entry fills remove U5's small lead. Do not expect more money, expect a smoother ride.
- X-IDX: lower CAGR than ONE, no reliable drawdown gain. Not worth running.
- A live account takes about a fifth of the signals, so research tables overstate what 8 slots deliver. WR of every live model sits below the 65% target in 2008-26 (only U5 reaches 63%); 2020-26 only U5 clears it (66.3%; ONE 64.6%, U5-E 64.5%).

**Decision for you:** start a paper/forward log of U5-E (cut 0.172) next to ONE, so the only clean test begins now, or leave ONE as is?
`;
fs.writeFileSync(OUT, doc);
console.log(doc);
