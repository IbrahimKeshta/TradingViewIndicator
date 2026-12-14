// R12 skeptic s2c: why D02/D03 heat fires before 2013-12-31 differ between the full and the truncated tool run.
// Hypothesis: end-of-data artefact in the TRUNCATED run: runAll12's book (fires()) only counts trades that have an exit, so positions
// still open at the truncated data end are not counted in the last weeks before D. Test: my chronological book (counts every open
// position at each close; causal jump rule) must give identical fire dates <= D on full and truncated data.
import fs from 'node:fs';
import { load12, myBook, T12 } from './lib12.mjs';
const D = process.argv[2] || '2013-12-31', out = []; const o = (...s) => { for (const x of s) { out.push(x); console.log(x); } };
const Lf = load12(), Lt = load12(D);
for (const id of ['D01', 'D02', 'D03', 'D04', 'D05', 'D06']) {
  const kn = T12.knobsOf(id), sf = {}, stt = {};
  T12.runAll12(Lf.stocks, kn, { stats: sf }); T12.runAll12(Lt.stocks, kn, { stats: stt });
  const a = sf.fireDates.filter((x) => x <= D), b = stt.fireDates.filter((x) => x <= D);
  const onlyF = a.filter((x) => !b.includes(x)), onlyT = b.filter((x) => !a.includes(x));
  const mf = myBook(Lf, kn, { causal: true }).fires.filter((x) => x <= D), mt = myBook(Lt, kn, { causal: true }).fires.filter((x) => x <= D);
  const mdif = mf.filter((x) => !mt.includes(x)).length + mt.filter((x) => !mf.includes(x)).length;
  o(`${id}: tool fires <= ${D} full ${a.length}, truncated ${b.length}; full-only [${onlyF.join(', ')}], truncated-only [${onlyT.join(', ')}]. My causal book: full ${mf.length}, truncated ${mt.length}, differing ${mdif}.`);
}
fs.writeFileSync(new URL(`./s2c-heat-${D.slice(0, 4)}.txt`, import.meta.url), out.join('\n') + '\n');
