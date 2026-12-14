// R11 skeptic s2b: explain the 2013-12-31 truncation differences (DAPH). Prints every raw simulated DAPH trade (validity filter NOT
// applied) for L05 around 2013 in the full and the truncated run, with the validity verdict.
import { load11, T11 } from './lib11.mjs';
import fs from 'node:fs';
const D = '2013-12-31', out = []; const o = (s) => { out.push(s); console.log(s); };
const Lf = load11(), Lt = load11(D);
for (const id of ['L05', 'L02']) for (const [lab, L] of [['full', Lf], ['trunc', Lt]]) {
  const st = L.stocks.find((s) => s.sym === 'DAPH');
  const raw = T11.simStock11(st, T11.knobsOf(id)).filter((r) => r.open >= '2012-06-01' && r.open <= '2014-06-30');
  o(`${id} ${lab}: ` + raw.map((r) => `${r.open}->${r.close} ${r.reason} ${r.pnl.toFixed(2)} valid=${st.valid(r)}`).join(' | '));
}
const st = Lf.stocks.find((s) => s.sym === 'DAPH');
o(`DAPH in extras: ${Lf.E.symbols.includes('DAPH')}; jumps (full) near 2013-2014: ${JSON.stringify((Lf.XE.jumps?.DAPH ?? Lf.X.jumps?.DAPH ?? []).filter?.((x) => String(x).startsWith('2013') || String(x).startsWith('2014')) ?? null)}`);
fs.writeFileSync(new URL('./s2b-daph.txt', import.meta.url), out.join('\n') + '\n');
