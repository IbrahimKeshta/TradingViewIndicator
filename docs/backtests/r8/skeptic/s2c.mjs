// s2c: for the signals that vanish under truncation, how many bars does the stock have after the signal before the cut?
import * as A from './lib8.mjs';
const cases = [['2008-06-15', 'ISMA', '2008-05-28'], ['2015-06-15', 'ADPC', '2015-05-05'], ['2024-04-20', 'IRAX', '2024-04-15'], ['2024-04-20', 'SAIB', '2024-03-18'], ['2026-08-20', 'NDRL', '2025-04-14'], ['2026-08-20', 'SAIB', '2026-04-27'], ['2026-08-20', 'SUCE', '2026-06-03']];
const W = A.loadAll();
for (const [D, s, d] of cases) { const st = W.stocks.find((x) => x.sym === s), i = st.bars.findIndex((b) => b.date === d), after = st.bars.slice(i + 1).filter((b) => b.date <= D).map((b) => b.date); console.log(D, s, d, 'bars after signal up to cut:', after.length, after.slice(0, 3).join(','), '| next bar in full data', st.bars[i + 1]?.date); }
