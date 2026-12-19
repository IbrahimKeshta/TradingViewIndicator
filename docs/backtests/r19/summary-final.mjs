// R19 Phase A user-summary tables. Marks vs the baseline row are generated here, never by hand.
// Usage: node docs/backtests/r19/summary-final.mjs --data G:/tradingViewIndicator/data/egx-div --extra G:/tradingViewIndicator/data/egx-div-extra --cut 2026-12-16 [--file <md>]
//   (with --file: replaces TABLES_PLACEHOLDER in that file; otherwise prints)
// Rebuilds the researcher's populations S (PB setups) and U (every ONE signal bar) with the same code as r19-entry-points.mjs
// (no new rules, nothing tuned). Rows = whole record 2008-2026, each setup simulated independently with ONE's exits.
// Baseline row S / U = all setups of that population. T = feature true (for C-* : Q5), F = feature false (C-*: Q1; P-TREND F = S').
// Direction per metric: higher better for W WR mW pay aW TW NET w/o5 PF n/t G; lower better for L mL aL 0-2% TL ES.
import fs from 'node:fs';
import { parseArgs } from '../../../tools/backtest/egx100-common.mjs';
import { load18, full } from '../../../tools/backtest/r18-full-capital.mjs';
import { buildPopulations, pairsOf, side, cutsOf, FEATS } from '../../../tools/backtest/r19-entry-points.mjs';
import { WF_FROM } from '../../../tools/backtest/r6-f04.mjs';

const args = parseArgs(), L = load18(args);
for (const st of L.stocks) st.indexBars = L.U.indexBars;
const P = buildPopulations(L.stocks, null);
const cuts = { S: Object.fromEntries(FEATS.filter((f) => f.fam === 'continuous').map((f) => [f.id, cutsOf(P.S, f.id)])), U: Object.fromEntries(FEATS.filter((f) => f.fam === 'continuous').map((f) => [f.id, cutsOf(P.U, f.id)])) };

const f = (x, n = 1) => Number(x).toLocaleString('en-US', { minimumFractionDigits: n, maximumFractionDigits: n });
const pct = (x, n = 1, s = false) => (s && x > 0 ? '+' : x < 0 ? '−' : '') + f(Math.abs(x), n) + '%';
const per = (r) => (r.open < '2020-01-01' ? 'P1' : 'P2');
const metr = (rows) => { const m = full(rows, WF_FROM, false), s = side(rows); return { ...m, early: s.early, wins: Math.round(m.n * m.wr / 100), s }; };
// columns: [code, getter, formatter, direction (0 none), {no mark}]
const A = [['T', (m) => m.n, (m) => f(m.n, 0), 0], ['W', (m) => m.wins, (m) => f(m.wins, 0), 1], ['L', (m) => m.n - m.wins, (m) => f(m.n - m.wins, 0), -1],
  ['WR', (m) => m.wr, (m) => pct(m.wr), 1], ['mW', (m) => m.mW, (m) => pct(m.mW, 2, true), 1], ['mL', (m) => Math.abs(m.mL), (m) => pct(m.mL, 2), -1],
  ['pay', (m) => m.payoff, (m) => f(m.payoff, 2), 1], ['aW', (m) => m.aW, (m) => pct(m.aW, 2, true), 1], ['aL', (m) => Math.abs(m.aL), (m) => pct(m.aL, 2), -1],
  ['0-2%', (m) => m.share02, (m) => pct(m.share02), -1]];
const B = [['TW', (m) => m.win, (m) => pct(m.win, 0, true), 1], ['TL', (m) => Math.abs(m.loss), (m) => pct(m.loss, 0), -1], ['NET', (m) => m.net, (m) => pct(m.net, 0, true), 1],
  ['w/o5', (m) => m.top5, (m) => pct(m.top5, 0, true), 1], ['PF', (m) => m.pf, (m) => f(m.pf, 2), 1], ['n/t', (m) => m.netPT, (m) => pct(m.netPT, 2, true), 1],
  ['ES', (m) => m.early, (m) => pct(m.early), -1], ['G', (m) => m.G, (m) => f(m.G, 3), 1]];
const mark = (v, b, dir) => (Math.abs(v - b) < 1e-9 ? ' ⚪' : (dir > 0) === (v > b) ? ' 🟢' : ' 🔴');

// a block = baseline row + feature rows. entry: { name, T: rows, F: rows, d1, d2 } (d = net/trade T minus F per period)
const dNet = (T, F, p) => side(T.filter((r) => per(r) === p)).netPT - side(F.filter((r) => per(r) === p)).netPT;
const row = (nm, rows, base, cols, extra) => {
  const m = metr(rows), cells = cols.map((c) => { const s = c[2](m); return s + (c[3] === 0 ? '' : mark(c[1](m), c[1](base), c[3])); });
  return `| ${nm} | ${cells.join(' | ')}${extra ? ' | ' + extra.join(' | ') : ''} |`;
};
function tables(blocks) {
  const out = [];
  for (const [title, cols, withDiff] of [['(a) Trade quality', A, false], ['(b) Money and period check', B, true]]) {
    let o = `${title}\n\n| M | ${cols.map((c) => c[0]).join(' | ')}${withDiff ? ' | d08-19 | d20-26' : ''} |\n|${'---|'.repeat(cols.length + 1 + (withDiff ? 2 : 0))}\n`;
    for (const b of blocks) {
      const bm = metr(b.base);
      o += `| **${b.bname}** | ${cols.map((c) => `**${c[2](bm)}**`).join(' | ')}${withDiff ? ' | | ' : ''} |\n`;
      for (const e of b.rows) {
        const dd = (p) => { const d = dNet(e.T, e.F, p); return pct(d, 2, true).replace('%', '') + (d > 0 ? ' 🟢' : d < 0 ? ' 🔴' : ' ⚪'); };
        o += row(`${e.name} T`, e.T, bm, cols, withDiff ? [dd('P1'), dd('P2')] : null) + '\n';
        o += row(`${e.name} F`, e.F, bm, cols, withDiff ? ['', ''] : null) + '\n';
      }
    }
    out.push(o);
  }
  return out;
}
const split = (items, fid, o = {}) => { const pr = pairsOf(fid, items, o); return { T: pr.filter((x) => x.val).map((x) => x.row), F: pr.filter((x) => !x.val).map((x) => x.row) }; };
const rowsOf = (items) => items.map((x) => x.row);

// ---- S block: PB setups ----
const SN = [['P-TREND', 'P-TREND'], ['P-HTF', 'P-HTF'], ['P-IDX', 'P-IDX'], ['P-AVWAP', 'P-AVWAP'], ['P-DISP', 'P-DISP'], ['PT-MOM', 'PT-MOM'], ['PT-MA', 'PT-MA'], ['PT-MAJ', 'PT-MAJ'], ['PT-BRK', 'PT-BRK'], ['PT-PART', 'PT-PART'], ['PT-ICHI', 'PT-ICHI'],
  ['M-RSI', 'M-RSI14-50'], ['M-RSI55', 'M-RSI14-55'], ['M-MACD', 'M-MACD'], ['M-MACD8', 'M-MACD8'], ['M-STO', 'M-STOCH'],
  ['V-S12', 'V-S12'], ['V-S15', 'V-S15'], ['V-S20', 'V-S20'], ['V-CL', 'V-CL'], ['V-DRY', 'V-DRY'], ['V-OBV', 'V-OBV'], ['V-CMF', 'V-CMF'], ['V-MFI', 'V-MFI'], ['V-UPV', 'V-UPV']];
const sRows = SN.map(([nm, fid]) => ({ name: nm, ...split(P.S, fid, { Sp: P.Sp, cuts: cuts.S }) }));
const [sa, sb] = tables([{ bname: 'S', base: rowsOf(P.S), rows: sRows }]);

// ---- U block: every ONE signal bar ----
const U = (src) => (src ? P.U.filter((x) => x.src === src) : P.U);
const uBlocks = [
  { bname: 'U', base: rowsOf(U()), rows: ['P-IDX', 'C-CMF', 'C-RSI'].map((fid) => ({ name: fid, ...split(U(), fid, { cuts: cuts.U }) })) },
  { bname: 'UPB', base: rowsOf(U('PB')), rows: [{ name: 'P-IDX', ...split(U('PB'), 'P-IDX') }, { name: 'P-HTF', ...split(U('PB'), 'P-HTF') }] },
  { bname: 'UTR', base: rowsOf(U('TR')), rows: [{ name: 'P-IDX', ...split(U('TR'), 'P-IDX') }, { name: 'P-AVWAP', ...split(U('TR'), 'P-AVWAP') }] },
];
const [ua, ub] = tables(uBlocks);

// ---- 4-way ----
const FW = [['both', true, true], ['RSI', true, false], ['MACD', false, true], ['none', false, false]];
const C4 = [['T', (m) => m.n, (m) => f(m.n, 0), 0], ['WR', (m) => m.wr, (m) => pct(m.wr), 1], ['mW', (m) => m.mW, (m) => pct(m.mW, 2, true), 1], ['mL', (m) => Math.abs(m.mL), (m) => pct(m.mL, 2), -1],
  ['n/t', (m) => m.netPT, (m) => pct(m.netPT, 2, true), 1], ['ES', (m) => m.early, (m) => pct(m.early), -1]];
let four = `| M | ${C4.map((c) => c[0]).join(' | ')} |\n|${'---|'.repeat(C4.length + 1)}\n`;
const dis = {};
for (const [pn, pf] of [['1', 'P1'], ['2', 'P2'], ['A', 'ALL']]) {
  const sel = (items) => items.filter((x) => pf === 'ALL' || per(x.row) === pf);
  const base = metr(sel(P.S).map((x) => x.row));
  four += `| **S-${pn}** | ${C4.map((c) => `**${c[2](base)}**`).join(' | ')} |\n`;
  for (const [nm, r, mm] of FW) {
    const m = metr(sel(P.S).filter((x) => x.f['M-RSI14-50'] === r && x.f['M-MACD'] === mm).map((x) => x.row));
    four += `| ${nm}-${pn} | ${C4.map((c) => c[2](m) + (c[3] === 0 ? '' : mark(c[1](m), c[1](base), c[3]))).join(' | ')} |\n`;
  }
  const a = sel(P.S); dis[pn] = 100 * a.filter((x) => x.f['M-RSI14-50'] !== x.f['M-MACD']).length / a.length;
}
const disU = {}; for (const s of ['pooled', 'BO', 'PB', 'TR']) { const a = s === 'pooled' ? P.U : P.U.filter((x) => x.src === s); disU[s] = 100 * a.filter((x) => x.f['M-RSI14-50'] !== x.f['M-MACD']).length / a.length; }
four += `\nDisagreement (RSI>50 and MACD>signal differ): S ${f(dis['1'])}% (2008-19), ${f(dis['2'])}% (2020-26), ${f(dis.A)}% whole; U ${f(disU.pooled)}% (BO ${f(disU.BO)}%, PB ${f(disU.PB)}%, TR ${f(disU.TR)}%).\n`;

// consistency check against the researcher's published S baseline (whole record WR 59.1%, n 8,709, net/trade +3.64)
const bS = metr(rowsOf(P.S));
const chk = `Check: S n ${bS.n}, WR ${f(bS.wr)}%, n/t ${f(bS.netPT, 2)}% (phase-a.md: 8,709 / 59.1% / +3.64%); U n ${P.U.length}.`;
const out = `${chk}\n\n### S: PB setups (whole record 2008-2026)\n\n${sa}\n${sb}\n### U: every ONE signal bar (BO + PB + TR)\n\n${ua}\n${ub}\n### RSI x MACD on S\n\n${four}`;
const file = args.file;
if (file) fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('TABLES_PLACEHOLDER', out)); else console.log(out);
