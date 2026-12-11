// INFORMATION ONLY, user-requested on 2026-12-11 after round 5 failed on DISCOVERY.
// This runs four NON-finalist round-5 variants (H1-07, F-01, F-04, H2-05) on CONFIRM-1 and CONFIRM-2. It deviates from protocol
// f7c6751, which allows only finalists on CONFIRM. Nothing here is a PASS or a candidate: the gate columns are shown only to
// compare with DISCOVERY. Running it spends a little more of the reused quasi-OOS sets, and the user accepted that cost.
// EXAM is never loaded.
import fs from 'node:fs';
import { loadEgx100 } from './win-loss-search.mjs';
import { splitExtra, CUT } from './research-split.mjs';
import { loadList } from './rd-breakout.mjs';
import { mz, HEAD, plain, cmp } from './r4-exit-intel.mjs';
import { buildMarket, ctx, runH, conf1, variantsHF, ONE_H, gate, RULES, describe } from './r5-hybrid.mjs';

const D = 'G:/tradingViewIndicator/data/egx-div', XD = 'G:/tradingViewIndicator/data/egx-div-extra';
const PICK = ['H1-07', 'F-01', 'F-04', 'H2-05'];
const V = Object.fromEntries(variantsHF().filter((v) => PICK.includes(v.id)).map((v) => [v.id, v.cfg]));
const U = loadEgx100(D), M = buildMarket(U), X = ctx(U, M);
const E = loadList(splitExtra(XD).open, XD, D), XE = ctx(E, M);
const SIMFROM = { 'CONFIRM-1': CUT, 'CONFIRM-2': undefined };
const sets = (cfg, fl) => ({ 'CONFIRM-1': conf1(runH(U, X, cfg, fl)), 'CONFIRM-2': runH(E, XE, cfg, fl, true) });
const L = [], o = (...s) => L.push(...(s.length ? s : ['']));
o('# Round 5: four DISCOVERY-failed variants on CONFIRM-1 / CONFIRM-2 (INFORMATION ONLY, 2026-12-11)', '',
  'Run on the user\'s request. These variants **FAILED on DISCOVERY**, and this run does not change that. It deviates from the protocol (only finalists may run on CONFIRM). No PASS/FAIL is given here. The gate checklist is shown only to compare the trade-off with DISCOVERY. CONFIRM-1 = EGX100 trades opened 2020+; CONFIRM-2 = ' + E.symbols.length + ' OPEN extra stocks, point-in-time liquid, all years. EXAM was not touched.', '');
const J = {};
for (const fl of ['real', 'base']) {
  const B = sets(ONE_H, fl), BM = Object.fromEntries(Object.entries(B).map(([k, r]) => [k, mz(r, SIMFROM[k])]));
  J[fl] = { ONE: BM };
  for (const set of ['CONFIRM-1', 'CONFIRM-2']) {
    o(`## ${set}, ${fl === 'real' ? 'real fills' : 'base fills (reference)'}`, '', ...HEAD('ONE → variant'), plain('ONE', BM[set]));
    for (const id of PICK) {
      const v = mz(sets(V[id], fl)[set], SIMFROM[set]); ((J[fl][id] ||= {})[set] = v);
      o(cmp(`${id}: ${describe(V[id])}`, BM[set], v));
    }
    o('');
    if (fl === 'real') {
      o(`Gate checklist (information only, ${set}, real fills):`, '', `| Variant | ${Object.values(RULES).join(' | ')} | Met |`, '|---|' + '---|'.repeat(Object.keys(RULES).length + 1));
      for (const id of PICK) { const g = gate(BM[set], J.real[id][set]); o(`| ${id} | ${Object.keys(RULES).map((k) => (g[k] ? '✅' : '❌')).join(' | ')} | ${g.met}/7 |`); }
      o('');
    }
  }
}
const text = L.join('\n') + '\n';
fs.writeFileSync('docs/backtests/2026-12-11-r5-info-confirm.md', text);
fs.writeFileSync('docs/backtests/r5/info-confirm.json', JSON.stringify(J, null, 1));
process.stdout.write(text);
