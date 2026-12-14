// R11 skeptic s4: the fewer-trades check inside the selection. In the 2009 training window (trades closed before 2009, from 2001) the
// selection's "total loss <= ONE's" rule is a sum; compare per-trade loss lines for L05 vs ONE there, and in the 2009-2010 test trades.
import fs from 'node:fs';
import { load11, T11, myRun, myMetrics, f } from './lib11.mjs';
const L = load11(), out = []; const o = (s) => { out.push(s); console.log(s); };
const one = myRun(L.stocks, T11.knobsOf('ONE')), l05 = myRun(L.stocks, T11.knobsOf('L05'));
const line = (lab, rs) => { const m = myMetrics(rs, '2001-01-01', { sim: false }); return `| ${lab} | ${m.n} | ${m.n - m.wins} | ${m.wr.toFixed(1)}% | ${Math.round(m.loss)} | ${f(m.loss / m.n)} | ${f(m.avgLoss)} | ${f(m.medLoss)} | ${f(m.medWin)} | ${m.streakE} | ${f(m.netPT)} |`; };
o('| Set | Trades | Losers | WR | Total loss | Loss/trade | Avg loser | Med loss | Med win | Streak (entry) | Net/trade |');
o('|---|---|---|---|---|---|---|---|---|---|---|');
const w = (rs) => rs.filter((r) => r.close < '2009-01-01');
o(line('ONE, 2009 window', w(one))); o(line('L05, 2009 window', w(l05)));
const y = (rs, a) => rs.filter((r) => r.open.startsWith(a));
o(line('ONE, opened 2009', y(one, '2009'))); o(line('L05, opened 2009', y(l05, '2009')));
fs.writeFileSync(new URL('./s4.txt', import.meta.url), out.join('\n') + '\n');
