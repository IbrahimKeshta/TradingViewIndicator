// peek at the researcher's wf.json (structure, picks, gate inputs)
import fs from 'node:fs';
const J = JSON.parse(fs.readFileSync(new URL('../wf.json', import.meta.url), 'utf8'));
console.log(Object.keys(J));
console.log(J.picks.map((p) => p.Y + ':' + p.pick).join(' '));
console.log(J.recTrades.length, J.recSkips.length, JSON.stringify(J.recTrades[0]));
console.log('gate', JSON.stringify(J.gate));
console.log('rec', JSON.stringify(J.rec));
console.log('one', JSON.stringify(J.one));
console.log('f04l', JSON.stringify(J.f04l));
console.log('eq', JSON.stringify(J.eq));
console.log('rnd', JSON.stringify({ ...J.rnd, seeds: undefined }));
console.log('tie', JSON.stringify({ ...J.tie, seeds: undefined }));
console.log('best', J.bestFixed.id, 'used', J.used, 'recStats', JSON.stringify(J.recStats));
