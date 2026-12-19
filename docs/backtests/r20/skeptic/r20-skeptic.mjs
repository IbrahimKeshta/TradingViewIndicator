// Round 20 skeptic checks (egx-skeptic). Information only: no research code is edited; the researcher's simulator is imported.
// Rules fixed before running (written before any of these outputs existed):
//  - truncation: an account run on data cut at D must give the same trades (exit < D - 5 trading days) and the same equity curve up to
//    D - 5 trading days as the full-data run, for every model and both modes (seed 1 and 7). Any difference = look-ahead.
//  - ledger audit over every LIVE account (4 models x 2 modes x 2 periods x 20 orders): <= 8 names held at any close, every buy <=
//    equity at the signal close / 8 and <= 5% of the signal-day 20-bar ADV (+ one share), equity > 0, free cash >= 0.
//  - hand check: 10 Mode OPEN and 5 Mode CLOSE account trades re-priced from the raw CSV bars with an independent ATR / SMA20 /
//    fill loop (full fills, no integer shares). Pass: same entry and exit dates and pnl within 0.10 pt unless a cap explains it.
//  - exposure control: ONE (and X-IDX) with signal bars dropped at random down to U5's signal-bar count (10 skip seeds x 20 orders,
//    LIVE, Mode OPEN). If U5's drawdown sits inside the random-skip range, its DD advantage is the fewer-positions effect.
//  - liquidity x2: signal-day ADV and day volumes doubled (dividend-adjusted closes understate past traded value; see review).
//  - in-sample share: U5 / U5-E / ONE equity growth by sub-period inside the 2008-2026 LIVE accounts (20 orders).
//   node docs/backtests/r20/skeptic/r20-skeptic.mjs --data ... --extra ... --cut 2026-12-16 --step audit --out f.md
//   node docs/backtests/r20/skeptic/r20-skeptic.mjs --data ... --extra ... --cut 2016-06-30 --step trunc --json t.json
//   node docs/backtests/r20/skeptic/r20-skeptic.mjs --step cmp --a full.json --b t.json --out f.md
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from '../../../../tools/backtest/egx100-common.mjs';
import { variantSig, load19 } from '../../../../tools/backtest/r19-phase-b.mjs';
import { indicatorTrades, buildWorld, simAccount, runStats, MODELS, PERIODS, lockedUp, pct } from '../../../../tools/backtest/r20-live-account.mjs';
import { slipFor, rng } from '../../../../tools/backtest/one-validate.mjs';

const RUN = JSON.parse(fs.readFileSync(new URL('../run.json', import.meta.url), 'utf8'));
const med = (a) => { const s = a.filter(Number.isFinite).sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const f2 = (x, d = 2) => (Number.isFinite(x) ? x.toFixed(d) : '—');

function loadFixed(args) {
  const L = load19(args), u = new Set(L.U.symbols);
  if (L.cmfCut !== RUN.cuts.r19) throw new Error('r19 cut differs');
  for (const st of L.stocks) st.jumps = (u.has(st.sym) ? L.X.jumps : L.XE.jumps)[st.sym] || [];
  L.sigs = {}; L.trades = {};
  for (const m of MODELS) {
    L.sigs[m] = L.stocks.map((st) => (m === 'U5-early' ? variantSig(st, 'U5', RUN.cuts.early) : variantSig(st, m, L.cmfCut)));
    L.trades[m] = L.stocks.map((st, k) => indicatorTrades(st, L.sigs[m][k]));
    // --strictEnd: once an indicator trade is still open at the data end, no later signal of that stock is kept (the chart is busy).
    // Diagnostic for the truncation test: separates the end-of-data signal rule from the account layer.
    if (args.strictEnd) L.trades[m] = L.trades[m].map((list) => { const j = list.findIndex((t) => t.pnl === null); return j < 0 ? list : list.slice(0, j + 1); });
  }
  L.W = buildWorld(L.stocks, L.trades);
  return L;
}

// ---- truncation ------------------------------------------------------------------------------------------------------------------
function stepTrunc(L) {
  const out = { cut: L.cut, runs: {}, sig: {} };
  for (const m of MODELS) out.sig[m] = L.stocks.flatMap((st, k) => L.trades[m][k].map((t) => `${st.sym}|${t.open}`));
  for (const m of MODELS) for (const mode of ['OPEN', 'CLOSE']) for (const seed of [1, 7]) {
    const r = simAccount(L.W, m, { mode }, { seed, from: '2008-01-01' });
    out.runs[`${m}|${mode}|${seed}`] = { dates: r.dates, eq: [...r.eq], trades: r.trades.map((t) => [t.sym, t.sig, t.entry, t.exit, +t.pnl.toFixed(9), +t.egp.toFixed(4)]) };
  }
  return out;
}
function stepCmp(args, o) {
  const A = JSON.parse(fs.readFileSync(args.a, 'utf8')), B = JSON.parse(fs.readFileSync(args.b, 'utf8'));
  o(`## Truncation test: full data vs data cut at ${B.cut}`, '', '| Run | Boundary (cut − 5 trading days) | Trades compared (exit < boundary) | Differ | Equity days compared | Max abs equity diff (EGP) | First differing day |', '|---|---|---|---|---|---|---|');
  let bad = 0;
  for (const [key, b] of Object.entries(B.runs)) {
    const a = A.runs[key], bd = b.dates[b.dates.length - 6];
    const ka = new Set(a.trades.filter((t) => t[3] < bd).map((t) => t.join('|'))), kb = b.trades.filter((t) => t[3] < bd).map((t) => t.join('|'));
    const dif = kb.filter((x) => !ka.has(x)).length + [...ka].filter((x) => !kb.includes(x)).length;
    let mx = 0, first = null, n = 0;
    for (let i = 0; i < b.dates.length && b.dates[i] < bd; i++) { n++; if (a.dates[i] !== b.dates[i]) throw new Error('calendar differs'); const d = Math.abs(a.eq[i] - b.eq[i]); if (d > mx) mx = d; if (d > 1e-6 && !first) first = b.dates[i]; }
    if (dif || mx > 1e-6) bad++;
    o(`| ${key} | ${bd} | ${kb.length} | **${dif}** | ${n} | ${mx.toExponential(2)} | ${first ?? '—'} |`);
  }
  o('', `Runs with any difference: **${bad}**.`, '');
  for (const m of Object.keys(B.sig || {})) {
    const bd = B.runs[`${m}|OPEN|1`].dates.at(-6), a = new Set(A.sig[m].filter((x) => x.split('|')[1] < bd)), b = B.sig[m].filter((x) => x.split('|')[1] < bd);
    const extra = b.filter((x) => !a.has(x)), miss = [...a].filter((x) => !b.includes(x));
    o(`- Signal stream ${m} (signal date < ${bd}): ${extra.length} only in the cut run, ${miss.length} only in the full run${extra.length ? ' (e.g. ' + extra.slice(0, 4).join(', ') + ')' : ''}.`);
  }
  o('');
}

// ---- audit -----------------------------------------------------------------------------------------------------------------------
function ledgerAudit(L, o) {
  o('## Ledger audit (every LIVE account, both modes, both periods, 20 orders; rebuilt from the returned trades and equity curve)', '',
    '| Period | Mode | Model | Accounts | Max names held at a close | Buys > equity/8 (+0.01%) | Buys > 5% ADV + 1 share | Min equity | Min free cash | Entries on a 0-volume day | Buy > 100% of entry-day value | Buy > 25% of entry-day value | Median buy ÷ entry-day value |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  const symIdx = new Map(L.stocks.map((s, k) => [s.sym, k]));
  for (const P of PERIODS) for (const mode of ['OPEN', 'CLOSE']) for (const m of MODELS) {
    let maxHeld = 0, overSlice = 0, overAdv = 0, minEq = Infinity, minCash = Infinity, zeroVol = 0, over100 = 0, over25 = 0, nb = 0; const ratio = [];
    for (let seed = 1; seed <= 20; seed++) {
      const r = simAccount(L.W, m, { mode }, { seed, from: P.from }), dI = new Map(r.dates.map((d, i) => [d, i]));
      minEq = Math.min(minEq, ...r.eq); minCash = Math.min(minCash, r.minCash);
      const held = new Int16Array(r.dates.length);
      const all = [...r.trades.map((t) => ({ ...t, end: t.exit })), ...r.openAtEnd.map((t) => ({ ...t, end: '9999' }))];
      for (const t of all) {
        for (let i = dI.get(t.entry); i < r.dates.length && r.dates[i] < t.end; i++) held[i]++;
        const st = L.stocks[symIdx.get(t.sym)], k = st.bars.findIndex((b) => b.date === t.sig), tr = L.trades[m][symIdx.get(t.sym)].find((x) => x.i === k);
        const gS = dI.get(t.sig), eqS = gS === undefined ? Infinity : r.eq[gS];
        if (t.buy > eqS / 8 * 1.0001) overSlice++;
        const unit = st.p.O[k + 1] * 1.01; if (t.buy > 0.05 * tr.adv + unit * 2) overAdv++;
        const ke = st.bars.findIndex((b) => b.date === t.entry), v = st.p.C[ke] * st.bars[ke].volume;
        nb++; if (!(st.bars[ke].volume > 0)) zeroVol++; if (t.buy > v) over100++; if (t.buy > 0.25 * v) over25++; if (v > 0) ratio.push(t.buy / v);
      }
      maxHeld = Math.max(maxHeld, ...held);
    }
    o(`| ${P.id} | ${mode} | ${m} | 20 | ${maxHeld} | ${overSlice} | ${overAdv} | ${Math.round(minEq).toLocaleString('en-US')} | ${Math.round(minCash).toLocaleString('en-US')} | ${zeroVol} of ${nb} | ${over100} (${f2(100 * over100 / nb, 1)}%) | ${over25} (${f2(100 * over25 / nb, 1)}%) | ${f2(100 * med(ratio), 1)}% |`);
  }
  o('', 'Entry-day value = that day\'s close × volume (dividend-adjusted close, so the past value is understated; see the review). In Mode CLOSE the "entry" is the signal day.', '');
}

// independent re-pricing of an account trade from the raw CSV (no simulator code)
function readCsv(dir, sym) {
  const f = [path.join(dir, sym + '.csv')].find((x) => fs.existsSync(x));
  return fs.readFileSync(f, 'utf8').trim().split(/\r?\n/).slice(1).map((l) => { const [, o, h, lo, c, v, d] = l.split(','); return { o: +o, h: +h, l: +lo, c: +c, v: +v, d }; });
}
function handOne(args, t, mode) {
  const dirs = [args.data, args.extra], dir = dirs.find((d) => fs.existsSync(path.join(d, t.sym + '.csv')));
  const meta = JSON.parse(fs.readFileSync(path.join(dir, '_meta.json'), 'utf8'))[t.sym] || {}, tick = meta.mintick ?? 0.01;
  const B = readCsv(dir, t.sym).filter((b) => b.d <= args.cut), i = B.findIndex((b) => b.d === t.sig), n = B.length;
  const tr = (k) => Math.max(B[k].h - B[k].l, Math.abs(B[k].h - B[k - 1].c), Math.abs(B[k].l - B[k - 1].c));
  let a = 0; for (let k = i - 13; k <= i; k++) a += tr(k); a /= 14;
  const sma = (k) => { let s = 0; for (let j = k - 19; j <= k; j++) s += B[j].c; return s / 20; };
  const ef = B[i + 1].o, stop = ef - 3 * a, tgt = ef + 3 * a, hit = tgt + Math.max(tick, 0.001 * tgt), cap = i + 120;
  const s = slipFor(t.sym) / 100, c = 0.0015;
  const eIdx = mode === 'CLOSE' ? i : i + 1, ePx = mode === 'CLOSE' ? B[i].c : B[i + 1].o;
  let banked = null, armK = -1, exitK = -1, exitPx = null, why = null;
  for (let k = i + 1; k < n; k++) {
    if (banked === null && (B[k].h >= hit || B[k].o >= tgt)) { banked = B[k].o >= tgt ? B[k].o : tgt; armK = k; }
    const C = B[k].c; let trig = null;
    if (banked === null) { if (C <= stop) trig = 'Stop'; else if (k >= cap) trig = 'Time'; }
    else if (armK === k) { if (C <= stop) trig = 'Target, then Stop'; else if (k >= cap) trig = 'Target, then Time'; }
    else if (C <= stop) trig = 'Target, then Stop'; else if (k > i + 3 && C < sma(k)) trig = 'Target, then Trail'; else if (k >= cap) trig = 'Target, then Time';
    if (trig) { why = trig; if (mode === 'CLOSE') { exitK = k; exitPx = C; } else { exitK = k + 1; exitPx = B[k + 1]?.o; } break; }
  }
  const buy = ePx * (1 + s) * (1 + c), sell = (x) => x * (1 - s) * (1 - c);
  const pnl = 100 * ((banked === null ? sell(exitPx) : sell(banked) / 3 + (2 / 3) * sell(exitPx)) / buy - 1);
  const eV = B[eIdx].c * B[eIdx].v, xV = B[exitK]?.c * B[exitK]?.v;
  return { entry: B[eIdx].d, exit: B[exitK]?.d, pnl, why, a, ef, buyShareDay: t.buy / eV, exitShareDay: t.buy / xV };
}
function handCheck(L, args, o) {
  o('## Hand check from the raw CSV bars (independent ATR14 = SMA of true range, SMA20, target limit, next-open / close fills, full fills)', '',
    '| # | Mode | Sym | Signal | Account entry | Hand entry | Account exit | Hand exit | Account reason | Hand reason | Account pnl % | Hand pnl % | Diff pt | Buy ÷ entry-day value | Buy ÷ exit-day value | Verdict |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  let k = 0;
  for (const [mode, nPick] of [['OPEN', 10], ['CLOSE', 5]]) {
    const r = simAccount(L.W, 'ONE', { mode }, { seed: 1, from: '2008-01-01' }), T = r.trades.filter((t) => !t.jump);
    const step = Math.floor(T.length / nPick);
    for (let j = 0; j < nPick; j++) {
      const t = T[j * step + 3], h = handOne(args, t, mode), d = t.pnl - h.pnl;
      const ok = t.entry === h.entry && t.exit === h.exit && Math.abs(d) < 0.10;
      const capped = h.exitShareDay > (mode === 'CLOSE' ? 0.02 : 0.10) || h.buyShareDay > (mode === 'CLOSE' ? 0.02 : Infinity);
      o(`| ${++k} | ${mode} | ${t.sym} | ${t.sig} | ${t.entry} | ${h.entry} | ${t.exit} | ${h.exit} | ${t.reason} | ${h.why} | ${f2(t.pnl, 3)} | ${f2(h.pnl, 3)} | ${f2(d, 3)} | ${f2(100 * h.buyShareDay, 1)}% | ${f2(100 * h.exitShareDay, 1)}% | ${ok ? 'match' : capped ? 'differs: cap-limited fill (expected)' : '**differs**'} |`);
    }
  }
  o('');
}

// random-skip exposure control
function skipControl(L, o, nSkip = 10) {
  const cnt = (m) => L.sigs[m].reduce((s, a) => s + a.filter(Boolean).length, 0), nU5 = cnt('U5');
  const trades = {}, info = {};
  for (const base of ['ONE', 'X-IDX']) {
    const p = nU5 / cnt(base); info[base] = { p, n: cnt(base) };
    for (let c = 1; c <= nSkip; c++) trades[`RS-${base}-${c}`] = L.stocks.map((st, k) => { const r = rng(77000 + 100 * c + k + (base === 'ONE' ? 0 : 50000)); return indicatorTrades(st, L.sigs[base][k].map((x) => (x && r() < p ? x : null))); });
  }
  for (const m of MODELS) trades[m] = L.trades[m];
  const W = buildWorld(L.stocks, trades);
  o(`## Exposure control: random signal-bar skips down to U5's count (${nU5.toLocaleString('en-US')} signal bars; ONE ${info.ONE.n.toLocaleString('en-US')} kept with p = ${f2(info.ONE.p, 3)}, X-IDX ${info['X-IDX'].n.toLocaleString('en-US')} kept with p = ${f2(info['X-IDX'].p, 3)}). LIVE, Mode OPEN; ${nSkip} skip seeds × 20 priority orders`, '',
    '| Period | Book | Accounts | CAGR median | CAGR p10 | CAGR p90 | Max DD median | Max DD p10 | Max DD p90 | Avg positions | WR median | Med win % | Med loss % | Streak median | Under water days median |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  const J = {};
  for (const P of PERIODS) {
    const books = [['ONE', ['ONE']], ['U5', ['U5']], ['U5-early', ['U5-early']], ['X-IDX', ['X-IDX']], ['RS-ONE (random skip)', Array.from({ length: nSkip }, (_, c) => `RS-ONE-${c + 1}`)], ['RS-X-IDX (random skip)', Array.from({ length: nSkip }, (_, c) => `RS-X-IDX-${c + 1}`)]];
    for (const [lab, ms] of books) {
      const S = []; for (const m of ms) for (let s = 1; s <= 20; s++) S.push(runStats(simAccount(W, m, {}, { seed: s, from: P.from })));
      const g = (f) => S.map(f);
      J[`${P.id}|${lab}`] = { cagr: g((s) => s.cagr), dd: g((s) => s.dd) };
      o(`| ${P.id} | ${lab} | ${S.length} | ${f2(med(g((s) => s.cagr)))}% | ${f2(pct(g((s) => s.cagr), 0.1))}% | ${f2(pct(g((s) => s.cagr), 0.9))}% | ${f2(med(g((s) => s.dd)), 1)}% | ${f2(pct(g((s) => s.dd), 0.1), 1)}% | ${f2(pct(g((s) => s.dd), 0.9), 1)}% | ${f2(med(g((s) => s.avgPos)))} | ${f2(med(g((s) => s.wr)), 1)}% | ${f2(med(g((s) => s.mW)))} | ${f2(med(g((s) => s.mL)))} | ${f2(med(g((s) => s.stk)), 1)} | ${Math.round(med(g((s) => s.uwDays)))} |`);
    }
  }
  o('');
  return J;
}

// sub-period growth inside the 2008-2026 accounts
function subPeriods(L, o) {
  const cuts = [['2008-01-01', '2015-12-31'], ['2016-01-01', '2019-12-31'], ['2020-01-01', '2026-12-16'], ['2016-01-01', '2026-12-16']];
  o('## Growth by sub-period inside the 2008–2026 LIVE accounts (Mode OPEN, median of 20 orders; CAGR of equity between the sub-period ends; max DD inside the sub-period)', '',
    '| Model | Cut status | ' + cuts.map(([a, b]) => `${a.slice(0, 4)}–${b.slice(0, 4)} CAGR | ${a.slice(0, 4)}–${b.slice(0, 4)} DD`).join(' | ') + ' | Net EGP from trades closed before 2020 (share of all closed) |', '|' + '---|'.repeat(cuts.length * 2 + 3));
  const status = { ONE: 'no fitted cut', 'X-IDX': 'no fitted cut', U5: 'cut fitted on trades closed 2008–2019', 'U5-early': 'cut fitted on trades closed 2008–2015' };
  for (const m of MODELS) {
    const cells = cuts.map(() => ({ c: [], d: [] })), share = [];
    for (let s = 1; s <= 20; s++) {
      const r = simAccount(L.W, m, {}, { seed: s, from: '2008-01-01' });
      cuts.forEach(([a, b], j) => {
        const i0 = r.dates.findIndex((d) => d >= a), i1 = r.dates.findLastIndex((d) => d <= b), e0 = i0 === 0 ? r.capital : r.eq[i0 - 1], e1 = r.eq[i1];
        const yrs = (Date.parse(r.dates[i1]) - Date.parse(i0 === 0 ? r.dates[0] : r.dates[i0 - 1])) / 864e5 / 365.25;
        let pk = e0, dd = 0; for (let i = i0; i <= i1; i++) { pk = Math.max(pk, r.eq[i]); dd = Math.min(dd, r.eq[i] / pk - 1); }
        cells[j].c.push(100 * ((e1 / e0) ** (1 / yrs) - 1)); cells[j].d.push(100 * dd);
      });
      const pre = r.trades.filter((t) => t.exit < '2020-01-01').reduce((x, t) => x + t.egp, 0), all = r.trades.reduce((x, t) => x + t.egp, 0);
      share.push([pre, all]);
    }
    const sp = med(share.map((x) => x[0])), sa = med(share.map((x) => x[1]));
    o(`| ${m} | ${status[m]} | ${cells.map((x) => `${f2(med(x.c))}% | ${f2(med(x.d), 1)}%`).join(' | ')} | ${Math.round(sp).toLocaleString('en-US')} of ${Math.round(sa).toLocaleString('en-US')} |`);
  }
  o('');
}

// liquidity x2 (both the signal-day ADV and every day's volume doubled) — run last: it mutates the loaded bars
function liqTwice(L, o) {
  for (const m of MODELS) for (const per of L.trades[m]) for (const t of per) t.adv *= 2;
  for (const st of L.stocks) for (const b of st.bars) b.volume *= 2;
  const W = buildWorld(L.stocks, L.trades);
  o('## Liquidity ×2 sensitivity (signal-day ADV and day volumes doubled; LIVE otherwise; median of 20 orders, p10–p90)', '', '| Period | Mode | Model | CAGR | CAGR p10 | CAGR p90 | Max DD | Max DD p10 | Max DD p90 | Taken |', '|---|---|---|---|---|---|---|---|---|---|');
  for (const P of PERIODS) for (const mode of ['OPEN', 'CLOSE']) for (const m of MODELS) {
    const S = Array.from({ length: 20 }, (_, s) => runStats(simAccount(W, m, { mode }, { seed: s + 1, from: P.from })));
    const g = (f) => S.map(f);
    o(`| ${P.id} | ${mode} | ${m} | ${f2(med(g((s) => s.cagr)))}% | ${f2(pct(g((s) => s.cagr), 0.1))}% | ${f2(pct(g((s) => s.cagr), 0.9))}% | ${f2(med(g((s) => s.dd)), 1)}% | ${f2(pct(g((s) => s.dd), 0.1), 1)}% | ${f2(pct(g((s) => s.dd), 0.9), 1)}% | ${Math.round(med(g((s) => s.taken)))} |`);
  }
  o('');
}

// from the researcher's run.json: priority-order overlap and sensitivity direction
function fromRunJson(o) {
  const runs = RUN.runs, get = (P, m, mode, cfg, f) => runs.filter((r) => r.period === P && r.model === m && (r.mode ?? 'OPEN') === mode && r.cfg === cfg).map((r) => f(r.st));
  o('## Priority orders (from run.json): share of all 20 × 20 order pairs in which the model beats ONE (Mode OPEN, LIVE)', '', '| Period | Model | P(CAGR > ONE) | P(Max DD shallower than ONE) | Model DD worst order | ONE DD best order |', '|---|---|---|---|---|---|');
  for (const P of PERIODS) for (const m of MODELS.slice(1)) {
    const c = get(P.id, m, 'OPEN', 'LIVE', (s) => s.cagr), c1 = get(P.id, 'ONE', 'OPEN', 'LIVE', (s) => s.cagr), d = get(P.id, m, 'OPEN', 'LIVE', (s) => s.dd), d1 = get(P.id, 'ONE', 'OPEN', 'LIVE', (s) => s.dd);
    let pc = 0, pd = 0; for (const x of c) for (const y of c1) pc += x > y; for (const x of d) for (const y of d1) pd += x > y;
    o(`| ${P.id} | ${m} | ${f2(100 * pc / 400, 1)}% | ${f2(100 * pd / 400, 1)}% | ${f2(Math.min(...d), 1)}% | ${f2(Math.max(...d1), 1)}% |`);
  }
  o('', '## Sensitivity direction (from run.json): account net per trade % (median) vs LIVE and vs the research net per trade', '', '| Period | Mode | Model | Research net/t | LIVE net/t | ' + ['1 off', '2 off', '3 off', '4 off', '5 off', '7 off', '9 on'].join(' | ') + ' |', '|' + '---|'.repeat(12));
  const cfgs = ['1 off: exits at trigger close', '2 off: no slippage or costs', '3 off: no locked days', '4 off: no liquidity caps', '5 off: cash settles at once', '7 off: restructurings skipped', '9 on: double costs'];
  for (const P of PERIODS) for (const mode of ['OPEN', 'CLOSE']) for (const m of MODELS) {
    const R = RUN.research[`${m}|${P.id}`].netPT, live = med(get(P.id, m, mode, 'LIVE', (s) => s.netPT));
    o(`| ${P.id} | ${mode} | ${m} | ${f2(R)} | ${f2(live)} | ${cfgs.map((c) => { const v = med(get(P.id, m, mode, c, (s) => s.netPT)); const toward = Math.abs(v - R) < Math.abs(live - R); return `${f2(v)} ${toward ? '→' : '←'}`; }).join(' | ')} |`);
  }
  o('', '→ = moves toward the research net per trade, ← = away (9 on should move away).', '');
}

function main() {
  const args = parseArgs(), Lo = [], o = (...s) => Lo.push(...(s.length ? s : [''])), t0 = Date.now();
  if (args.step === 'cmp') stepCmp(args, o);
  else {
    const L = loadFixed(args);
    if (args.step === 'trunc') { fs.writeFileSync(args.json, JSON.stringify(stepTrunc(L))); o(`trunc ${args.cut} written`); }
    else if (args.step === 'audit') {
      o(`<!-- r20-skeptic.mjs --step audit --cut ${L.cut} | ${L.U.symbols.length} EGX100 + ${L.E.symbols.length} OPEN extras -->`, '');
      fromRunJson(o); ledgerAudit(L, o); handCheck(L, args, o); subPeriods(L, o); skipControl(L, o); liqTwice(L, o);
    }
  }
  o(`<!-- run time ${((Date.now() - t0) / 1000).toFixed(0)} s -->`);
  const text = Lo.join('\n'); if (args.out) fs.writeFileSync(args.out, text + '\n'); process.stdout.write(text + '\n');
}
main();
