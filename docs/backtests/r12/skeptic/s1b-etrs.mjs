// R12 skeptic s1b: the one C-M trade the tool has and my simulator does not (ETRS 2026-08-17).
import fs from 'node:fs';
import { load12, myBook, T12, key } from './lib12.mjs';
const out = []; const o = (...s) => { for (const x of s) { out.push(x); console.log(x); } };
const L = load12(), st = L.bySym.get('ETRS'), p = st.p;
for (const id of ['C01', 'ONE']) {
  const kn = T12.knobsOf(id);
  const raw = T12.simStock12(st, kn).filter((r) => r.open >= '2026-01-01');
  o(`${id} tool simStock12 raw ETRS 2026: ` + raw.map((r) => `${r.open}->${r.close} entry ${p.bars[r.entryIdx].date} ${r.fill} ${r.pnl.toFixed(2)} ${r.reason} valid=${st.valid(r)}`).join(' | '));
  const me = myBook({ ...L, stocks: [st] }, kn).rows.filter((r) => r.open >= '2026-01-01');
  o(`${id} mine ETRS 2026: ` + me.map((r) => `${r.open}->${r.close} ${r.pnl.toFixed(2)} ${r.reason}`).join(' | '));
}
// signals after 2026-06 and the last bar
const sig = []; for (let i = 260; i < p.C.length - 2; i++) if (p.bars[i].date >= '2026-06-01' && T12 && (await import('./lib12.mjs')).T9.signalAt(p, st.ict, i)) sig.push(p.bars[i].date);
o('ETRS signals from 2026-06: ' + sig.join(', ') + `; last bar ${p.bars[p.C.length - 1].date}`);
fs.writeFileSync(new URL('./s1b-etrs.txt', import.meta.url), out.join('\n') + '\n');
