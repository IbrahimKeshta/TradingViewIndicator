// R16 skeptic: is the truncated-vs-full window difference only the tie draw? Rules fixed before running: with ALPHABETICAL ties (no
// random draw) the training-window stats of B-RND, K1-W0, K2-W0 and S40 for test years <= the cut must be identical between the full
// data and data cut at 2013-12-31 / 2019-12-31. Also: the per-row tie draw of rows opened before 2008 in full vs truncated arrays.
//   node docs/backtests/r16/skeptic/trunc-alpha.mjs --data <egx-div> --extra <egx-div-extra>
import { parseArgs } from '../../../../tools/backtest/egx100-common.mjs';
import { rng } from '../../../../tools/backtest/one-validate.mjs';
import { TRAIN_FROM, YEARS } from '../../../../tools/backtest/r6-f04.mjs';
import { load16, factory16, book16, windowOf, orderAsOf } from '../../../../tools/backtest/r16-slot-priority.mjs';
const args = parseArgs();
const full = (() => { const L = load16(args); return factory16(L); })();
const k = (r) => `${r.sym}|${r.open}|${r.close}|${r.pnl.toFixed(9)}`;
for (const cut of ['2013-12-31', '2019-12-31']) {
  const T = factory16(load16({ ...args, cut }));
  const ys = YEARS.filter((Y) => `${Y}-01-01` <= cut);
  // rows opened before the cut that close before the cut exist in both
  const fk = new Set(full.train.filter((r) => r.close <= cut).map(k)), tk = new Set(T.train.filter((r) => r.close <= cut).map(k));
  const onlyF = [...fk].filter((x) => !tk.has(x)).length, onlyT = [...tk].filter((x) => !fk.has(x)).length;
  let cells = 0, diff = 0;
  for (const id of ['B-RND', 'K1-W0', 'K2-W0', 'S40']) for (const Y of ys) {
    const run = (R) => book16(R.train, { maxPos: 8, from: TRAIN_FROM, seed: null, ruleAt: R.fixed(id, orderAsOf(R.train, Y)), feat: R.F.f, bySym: R.F.bySym, calendar: R.cal });
    const a = windowOf(run(full), Y, full.lastBefore(`${Y}-01-01`)), b = windowOf(run(T), Y, T.lastBefore(`${Y}-01-01`));
    for (const q of ['n', 'wr', 'medWin', 'lossPT', 'avgLoss', 'sE', 'dd', 'cagr', 'final']) { cells++; if (a[q] !== b[q]) diff++; }
  }
  // tie draw per row: same row, same value?
  const draw = (rows) => { const g = rng(9001), m = new Map(); for (const r of rows) m.set(k(r), g()); return m; };
  const df = draw(full.train), dt = draw(T.train); let same = 0, tot = 0; for (const [x, v] of dt) if (df.has(x)) { tot++; if (df.get(x) === v) same++; }
  console.log(`--cut ${cut}: closed-before-cut rows only in full ${onlyF}, only in truncated ${onlyT}; alphabetical-tie windows (4 models x ${ys.length} years x 9 stats = ${cells} cells): ${diff} differ; tie draw rng(9001) equal for ${same}/${tot} shared rows`);
}
