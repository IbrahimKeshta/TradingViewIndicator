<!-- r15-in-trade-adds.mjs --step wf | 101 EGX100 + 96 OPEN extra stocks | last EGX30 bar 2026-12-16 -->

## 1. Parity and baseline reproduction

- Parity: r15 engine at the base setting (no adds) 4,764 trades vs round-6 run6(ONE_M, 'r6') 4,764 trades (EGX100 + 96 OPEN extras, all years): 0 differ: **identical**.
- Record chain: chain15 with ONE every year 4,268 legs vs r6 chain 4,268: 0 differ.
- Published (round 14, data to 2026-12-14): ONE 4,267 trades 2008–2026, WR 61.87%, net +21,463%, net/trade +5.030%, total loss −22,873%, loss/trade −5.360%, median win +11.20%, entry streak 16 / 17.9 shuffled mean, exit streak 23 / 23.2, sized shuffle mean 13.47% / −34.67%.
- Here: ONE 4,268 trades, WR 61.88%, net +21,479%, net/trade +5.032%, total loss −22,873%, loss/trade −5.359%, avg loser −14.058%, median win +11.20%, |median loss| 13.73%, entry streak 16 (alphabetical) / 17.9 (shuffled mean, 16…20), exit streak 23 / 22.8, sized 14.55% / -31.08% (alphabetical ties), shuffle mean 13.18% / -35.72%.

- eqSim15 (leg tracking) reproduces the r12 sized sim: CAGR 14.5484% / DD -31.0816% vs 14.5484% / -31.0816%; max legs in one stock 1.

## 2. Walk-forward picks (each from legs CLOSED before the test year; real fills; combined universe; combined book; sized = eqSim12 shuffle mean of 20 tie orders, from 2001; streak = mean of 20 shuffled tie orders, entry order)

| Test year | ONE train n / WR / med win / streak / loss per trade / avg loser / net per trade / net / DD / CAGR | Pick | Pick train n (adds) / WR / med win / streak / loss per trade / avg loser / net per trade / net / DD / CAGR | Qualifying slots |
|---|---|---|---|---|
| 2008 | 474 / 67.7% / +14.76% / 8.0 / −3.99% / −12.36% / +10.82% / +5,130% / -11.1% / 30.5% | forced → ONE (rule would pick ONE) | — | 0 / 30 |
| 2009 | 608 / 64.1% / +14.81% / 16.0 / −5.05% / −14.09% / +9.00% / +5,474% / -25.1% / 23.7% | none qualifies → ONE | — | 0 / 30 |
| 2010 | 786 / 64.2% / +15.55% / 14.7 / −5.39% / −15.07% / +8.98% / +7,056% / -25.1% / 24.8% | none qualifies → ONE | — | 0 / 30 |
| 2011 | 921 / 63.8% / +14.07% / 14.4 / −5.40% / −14.94% / +7.80% / +7,185% / -24.9% / 23.5% | none qualifies → ONE | — | 0 / 30 |
| 2012 | 1,018 / 60.6% / +13.26% / 14.4 / −5.82% / −14.76% / +6.36% / +6,470% / -24.3% / 18.9% | none qualifies → ONE | — | 0 / 30 |
| 2013 | 1,150 / 60.7% / +12.98% / 14.6 / −5.83% / −14.83% / +5.95% / +6,840% / -25.5% / 17.7% | none qualifies → ONE | — | 0 / 30 |
| 2014 | 1,267 / 61.2% / +12.30% / 14.6 / −5.64% / −14.52% / +5.76% / +7,300% / -25.2% / 16.6% | none qualifies → ONE | — | 0 / 30 |
| 2015 | 1,497 / 60.8% / +12.11% / 14.6 / −5.58% / −14.22% / +5.67% / +8,482% / -26.0% / 15.6% | none qualifies → ONE | — | 0 / 30 |
| 2016 | 1,580 / 59.4% / +11.74% / 14.6 / −5.75% / −14.15% / +5.04% / +7,958% / -37.1% / 12.3% | none qualifies → ONE | — | 0 / 30 |
| 2017 | 1,745 / 58.6% / +11.76% / 14.3 / −5.78% / −13.95% / +4.81% / +8,392% / -34.9% / 14.1% | none qualifies → ONE | — | 0 / 30 |
| 2018 | 2,020 / 59.8% / +11.67% / 14.6 / −5.57% / −13.86% / +5.00% / +10,093% / -36.0% / 15.7% | none qualifies → ONE | — | 0 / 30 |
| 2019 | 2,208 / 59.3% / +11.54% / 18.1 / −5.63% / −13.84% / +4.70% / +10,370% / -36.3% / 14.8% | none qualifies → ONE | — | 0 / 30 |
| 2020 | 2,374 / 58.8% / +11.07% / 18.3 / −5.66% / −13.73% / +4.25% / +10,099% / -35.7% / 13.8% | none qualifies → ONE | — | 0 / 30 |
| 2021 | 2,607 / 59.2% / +11.20% / 17.9 / −5.66% / −13.88% / +4.61% / +12,010% / -37.7% / 13.2% | none qualifies → ONE | — | 0 / 30 |
| 2022 | 2,882 / 59.5% / +11.29% / 18.2 / −5.74% / −14.16% / +4.79% / +13,817% / -35.6% / 14.7% | none qualifies → ONE | — | 0 / 30 |
| 2023 | 3,125 / 59.3% / +11.37% / 18.5 / −5.80% / −14.24% / +4.57% / +14,294% / -35.7% / 15.0% | none qualifies → ONE | — | 0 / 30 |
| 2024 | 3,503 / 60.4% / +11.53% / 18.4 / −5.63% / −14.21% / +5.04% / +17,659% / -38.3% / 16.1% | none qualifies → ONE | — | 0 / 30 |
| 2025 | 3,876 / 61.0% / +11.57% / 18.5 / −5.56% / −14.27% / +5.28% / +20,472% / -36.5% / 16.7% | none qualifies → ONE | — | 0 / 30 |
| 2026 | 4,292 / 61.9% / +11.51% / 17.6 / −5.36% / −14.04% / +5.45% / +23,395% / -36.5% / 18.0% | none qualifies → ONE | — | 0 / 30 |

Fallback years (→ ONE): 19 of 19 (2008 forced, 2009, 2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026).

Slots missing each rule per year (WR / streak / medWin / lossPT / avgLoss / netPT / net / DD / CAGR / nb, of 30): 2008 10/16/25/22/30/26/0/10/11/19; 2009 5/8/25/20/29/13/0/0/7/14; 2010 6/9/25/19/27/16/0/1/10/20; 2011 7/24/24/21/25/17/0/1/16/26; 2012 7/25/11/20/27/13/0/16/19/28; 2013 9/26/13/20/26/15/0/21/20/29; 2014 9/24/14/20/24/18/0/28/20/29; 2015 3/24/9/18/24/8/0/22/19/29; 2016 1/27/5/14/22/3/0/4/14/24; 2017 0/29/1/15/25/3/0/8/16/27; 2018 0/26/0/15/25/2/0/6/14/26; 2019 0/11/1/13/24/1/0/6/15/27; 2020 0/11/0/14/23/1/0/6/20/29; 2021 0/12/0/14/23/1/0/5/17/29; 2022 0/11/0/16/23/0/0/17/24/30; 2023 0/10/0/13/23/0/0/16/22/29; 2024 0/12/0/14/27/0/0/2/25/30; 2025 0/9/0/15/28/0/0/11/28/30; 2026 0/11/0/21/28/0/0/14/29/30.

Years in which each slot qualified (test year; window = legs closed before it): none.

## 3. Per-year table (sized: 1% risk per leg, 10 slots, 1×; each year starts at 1.0; DD = shuffle mean of 20 tie orders; legs opened that year)

| Year | ONE ret / DD | PICK ret / DD | PICK DD ≥ ONE − 2? | ONE trades / WR | PICK legs (adds) / WR / net | Pick |
|---|---|---|---|---|---|---|
| 2008 | −13.9% / -24.7% | −13.9% / -24.7% | ✅ | 121 / 45.5% | 121 (0) / 45.5% / −39% | ONE |
| 2009 | +21.8% / -9.4% | +21.8% / -9.4% | ✅ | 176 / 64.2% | 176 (0) / 64.2% / +1,576% | ONE |
| 2010 | +7.5% / -4.0% | +7.5% / -4.0% | ✅ | 156 / 57.7% | 156 (0) / 57.7% / −72% | ONE |
| 2011 | −20.9% / -21.5% | −20.9% / -21.5% | ✅ | 70 / 25.7% | 70 (0) / 25.7% / −580% | ONE |
| 2012 | +11.2% / -9.3% | +11.2% / -9.3% | ✅ | 138 / 61.6% | 138 (0) / 61.6% / +369% | ONE |
| 2013 | +12.4% / -10.6% | +12.4% / -10.6% | ✅ | 161 / 74.5% | 161 (0) / 74.5% / +1,690% | ONE |
| 2014 | −0.6% / -13.2% | −0.6% / -13.2% | ✅ | 190 / 50.0% | 190 (0) / 50.0% / −33% | ONE |
| 2015 | −15.4% / -27.6% | −15.4% / -27.6% | ✅ | 96 / 30.2% | 96 (0) / 30.2% / −573% | ONE |
| 2016 | +33.6% / -13.5% | +33.6% / -13.5% | ✅ | 190 / 54.2% | 190 (0) / 54.2% / +814% | ONE |
| 2017 | +64.1% / -4.5% | +64.1% / -4.5% | ✅ | 270 / 71.1% | 270 (0) / 71.1% / +1,751% | ONE |
| 2018 | −7.5% / -20.0% | −7.5% / -20.0% | ✅ | 167 / 52.1% | 167 (0) / 52.1% / +55% | ONE |
| 2019 | −5.6% / -16.4% | −5.6% / -16.4% | ✅ | 168 / 47.0% | 168 (0) / 47.0% / −497% | ONE |
| 2020 | +3.6% / -13.2% | +3.6% / -13.2% | ✅ | 237 / 66.7% | 237 (0) / 66.7% / +2,478% | ONE |
| 2021 | +22.6% / -9.7% | +22.6% / -9.7% | ✅ | 284 / 57.4% | 284 (0) / 57.4% / +1,081% | ONE |
| 2022 | +22.1% / -19.7% | +22.1% / -19.7% | ✅ | 259 / 64.9% | 259 (0) / 64.9% / +1,640% | ONE |
| 2023 | +51.0% / -11.9% | +51.0% / -11.9% | ✅ | 371 / 69.8% | 371 (0) / 69.8% / +3,473% | ONE |
| 2024 | +37.5% / -7.4% | +37.5% / -7.4% | ✅ | 365 / 64.7% | 365 (0) / 64.7% / +1,973% | ONE |
| 2025 | +49.1% / -4.5% | +49.1% / -4.5% | ✅ | 456 / 69.1% | 456 (0) / 69.1% / +3,192% | ONE |
| 2026 | +24.0% / -20.0% | +24.0% / -20.0% | ✅ | 393 / 70.2% | 393 (0) / 70.2% / +3,180% | ONE |

## 4. Full metrics (ONE = One Position record; PICK = walk-forward record, combined book; F-04L = reference row, no selection)

### A. Whole record, 2008–2026 (the gate set)

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **ONE** | **4,268** | **2,641 / 1,627** | **61.9%** | **+11.20%** | **−13.73%** | **1.19** | **+16.79%** | **−14.06%** | **3.5%** |
| PICK | 4,268 | 2,641 / 1,627 | 61.9% | +11.20% | −13.73% | 1.19 | +16.79% | −14.06% | 3.5% |
| F-04L | 3,564 | 1,843 / 1,721 | 51.7% 🔴 | +16.03% 🟢 | −12.58% 🟢 | 2.28 🟢 | +28.37% 🟢 | −12.46% 🟢 | 3.5% |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **ONE** | **+44,351%** | **−22,873%** | **−5.36%** | **+21,479%** | **+5.03%** | **+10,438%** | **1.94** | **35.1%** |
| PICK | +44,351% | −22,873% | −5.36% | +21,479% | +5.03% | +10,438% | 1.94 | 35.1% |
| F-04L | +52,290% 🟢 | −21,452% 🟢 | −6.02% 🔴 | +30,838% 🟢 | +8.65% 🟢 | +15,784% 🟢 | 2.44 🟢 | 35.9% 🔴 |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **ONE** | **23** | **16** | **−1,113%** | **13.2%** | **-35.7%** | **14.5% / -31.1%** |
| PICK | 23 | 16 | −1,113% | 13.2% | -35.7% | 14.5% / -31.1% |
| F-04L | 23 | 19 🔴 | −1,130% 🔴 | 16.1% 🟢 | -34.8% 🟢 | 15.6% / -31.3% |

(d) Streaks: alphabetical ties and the mean of 20 shuffled tie orders (lower is better)

| Model | Entry (alpha) | Entry (shuffled mean, min…max) | Exit (alpha) | Exit (shuffled mean, min…max) |
|---|---|---|---|---|
| **ONE** | **16** | **17.9 (16…20)** | **23** | **22.8 (21…25)** |
| PICK | 16 | 17.9 (16…20) | 23 | 22.8 (21…25) |
| F-04L | 19 🔴 | 19.0 (19…19) 🔴 | 23 | 23.1 (23…24) 🔴 |

### B. Opened before 2020

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **ONE** | **1,903** | **1,066 / 837** | **56.0%** | **+10.40%** | **−13.87%** | **1.08** | **+15.19%** | **−14.02%** | **3.4%** |
| PICK | 1,903 | 1,066 / 837 | 56.0% | +10.40% | −13.87% | 1.08 | +15.19% | −14.02% | 3.4% |
| F-04L | 1,652 | 767 / 885 | 46.4% 🔴 | +13.28% 🟢 | −13.02% 🟢 | 1.78 🟢 | +22.78% 🟢 | −12.81% 🟢 | 4.2% 🔴 |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **ONE** | **+16,193%** | **−11,731%** | **−6.16%** | **+4,462%** | **+2.34%** | **+758%** | **1.38** | **41.0%** |
| PICK | +16,193% | −11,731% | −6.16% | +4,462% | +2.34% | +758% | 1.38 | 41.0% |
| F-04L | +17,473% 🟢 | −11,335% 🟢 | −6.86% 🔴 | +6,138% 🟢 | +3.72% 🟢 | +1,625% 🟢 | 1.54 🟢 | 42.3% 🔴 |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **ONE** | **16** | **16** | **−916%** | **4.6%** | **-37.9%** | **6.1% / -31.1%** |
| PICK | 16 | 16 | −916% | 4.6% | -37.9% | 6.1% / -31.1% |
| F-04L | 23 🔴 | 19 🔴 | −1,130% 🔴 | 8.5% 🟢 | -33.8% 🟢 | 7.4% / -31.2% |

(d) Streaks: alphabetical ties and the mean of 20 shuffled tie orders (lower is better)

| Model | Entry (alpha) | Entry (shuffled mean, min…max) | Exit (alpha) | Exit (shuffled mean, min…max) |
|---|---|---|---|---|
| **ONE** | **16** | **18.3 (17…20)** | **16** | **16.0 (16…16)** |
| PICK | 16 | 18.3 (17…20) | 16 | 16.0 (16…16) |
| F-04L | 19 🔴 | 19.0 (19…19) 🔴 | 23 🔴 | 23.1 (23…24) 🔴 |

### C. Opened 2020 or later

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **ONE** | **2,365** | **1,575 / 790** | **66.6%** | **+11.55%** | **−13.58%** | **1.27** | **+17.88%** | **−14.10%** | **3.6%** |
| PICK | 2,365 | 1,575 / 790 | 66.6% | +11.55% | −13.58% | 1.27 | +17.88% | −14.10% | 3.6% |
| F-04L | 1,912 | 1,076 / 836 | 56.3% 🔴 | +17.96% 🟢 | −12.07% 🟢 | 2.67 🟢 | +32.36% 🟢 | −12.10% 🟢 | 2.9% 🟢 |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **ONE** | **+28,158%** | **−11,142%** | **−4.71%** | **+17,017%** | **+7.20%** | **+9,757%** | **2.53** | **30.2%** |
| PICK | +28,158% | −11,142% | −4.71% | +17,017% | +7.20% | +9,757% | 2.53 | 30.2% |
| F-04L | +34,817% 🟢 | −10,116% 🟢 | −5.29% 🔴 | +24,700% 🟢 | +12.92% 🟢 | +14,370% 🟢 | 3.44 🟢 | 30.4% 🔴 |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **ONE** | **23** | **12** | **−1,113%** | **28.0%** | **-19.7%** | **29.8% / -17.5%** |
| PICK | 23 | 12 | −1,113% | 28.0% | -19.7% | 29.8% / -17.5% |
| F-04L | 21 🟢 | 14 🔴 | −1,012% 🟢 | 31.5% 🟢 | -21.2% 🔴 | 33.1% / -18.6% |

(d) Streaks: alphabetical ties and the mean of 20 shuffled tie orders (lower is better)

| Model | Entry (alpha) | Entry (shuffled mean, min…max) | Exit (alpha) | Exit (shuffled mean, min…max) |
|---|---|---|---|---|
| **ONE** | **12** | **13.8 (11…16)** | **23** | **22.9 (21…28)** |
| PICK | 12 | 13.8 (11…16) | 23 | 22.9 (21…28) |
| F-04L | 14 🔴 | 12.8 (12…14) 🟢 | 21 🟢 | 21.0 (21…21) 🟢 |

### D. Extra stocks only (96 OPEN, liquid)

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **ONE** | **1,102** | **713 / 389** | **64.7%** | **+11.87%** | **−15.02%** | **1.15** | **+17.41%** | **−15.15%** | **3.6%** |
| PICK | 1,102 | 713 / 389 | 64.7% | +11.87% | −15.02% | 1.15 | +17.41% | −15.15% | 3.6% |
| F-04L | 894 | 473 / 421 | 52.9% 🔴 | +17.42% 🟢 | −13.26% 🟢 | 2.20 🟢 | +29.10% 🟢 | −13.20% 🟢 | 2.7% 🟢 |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **ONE** | **+12,413%** | **−5,894%** | **−5.35%** | **+6,519%** | **+5.92%** | **+3,559%** | **2.11** | **32.2%** |
| PICK | +12,413% | −5,894% | −5.35% | +6,519% | +5.92% | +3,559% | 2.11 | 32.2% |
| F-04L | +13,763% 🟢 | −5,557% 🟢 | −6.22% 🔴 | +8,206% 🟢 | +9.18% 🟢 | +4,478% 🟢 | 2.48 🟢 | 33.0% 🔴 |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **ONE** | **11** | **10** | **−498%** | **8.3%** | **-30.0%** | **9.2% / -29.9%** |
| PICK | 11 | 10 | −498% | 8.3% | -30.0% | 9.2% / -29.9% |
| F-04L | 13 🔴 | 12 🔴 | −556% 🔴 | 14.7% 🟢 | -33.8% 🔴 | 14.6% / -33.8% |

(d) Streaks: alphabetical ties and the mean of 20 shuffled tie orders (lower is better)

| Model | Entry (alpha) | Entry (shuffled mean, min…max) | Exit (alpha) | Exit (shuffled mean, min…max) |
|---|---|---|---|---|
| **ONE** | **10** | **10.0 (10…10)** | **11** | **11.0 (11…11)** |
| PICK | 10 | 10.0 (10…10) | 11 | 11.0 (11…11) |
| F-04L | 12 🔴 | 12.0 (12…12) 🔴 | 13 🔴 | 13.0 (13…13) 🔴 |

### E. EGX100 only

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **ONE** | **3,166** | **1,928 / 1,238** | **60.9%** | **+10.83%** | **−13.43%** | **1.21** | **+16.57%** | **−13.71%** | **3.5%** |
| PICK | 3,166 | 1,928 / 1,238 | 60.9% | +10.83% | −13.43% | 1.21 | +16.57% | −13.71% | 3.5% |
| F-04L | 2,670 | 1,370 / 1,300 | 51.3% 🔴 | +15.46% 🟢 | −12.30% 🟢 | 2.30 🟢 | +28.12% 🟢 | −12.23% 🟢 | 3.8% 🔴 |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **ONE** | **+31,938%** | **−16,979%** | **−5.36%** | **+14,959%** | **+4.72%** | **+6,907%** | **1.88** | **36.0%** |
| PICK | +31,938% | −16,979% | −5.36% | +14,959% | +4.72% | +6,907% | 1.88 | 36.0% |
| F-04L | +38,526% 🟢 | −15,895% 🟢 | −5.95% 🔴 | +22,632% 🟢 | +8.48% 🟢 | +11,312% 🟢 | 2.42 🟢 | 36.9% 🔴 |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **ONE** | **24** | **14** | **−987%** | **14.5%** | **-27.9%** | **14.0% / -26.1%** |
| PICK | 24 | 14 | −987% | 14.5% | -27.9% | 14.0% / -26.1% |
| F-04L | 21 🟢 | 21 🔴 | −1,088% 🔴 | 17.1% 🟢 | -34.3% 🔴 | 17.0% / -34.4% |

(d) Streaks: alphabetical ties and the mean of 20 shuffled tie orders (lower is better)

| Model | Entry (alpha) | Entry (shuffled mean, min…max) | Exit (alpha) | Exit (shuffled mean, min…max) |
|---|---|---|---|---|
| **ONE** | **14** | **15.4 (14…17)** | **24** | **24.0 (24…24)** |
| PICK | 14 | 15.4 (14…17) | 24 | 24.0 (24…24) |
| F-04L | 21 🔴 | 20.4 (20…21) 🔴 | 21 🟢 | 21.0 (21…21) 🟢 |

### Three views of the record

| Variant | Base legs n (ONE missing / extra) | Base WR / net | Add legs n / WR / med win / med loss / loss per trade / net per trade / streak (shuffled mean) | Add net | Combined n / WR / net | Max legs in a stock (sized) | Sized DD entries with ≥ 2 legs of a stock | Adds taken by the sized sim (mean) |
|---|---|---|---|---|---|---|---|---|
| ONE | 4,268 (−0 / +0) | 61.9% / +21,479% | 0 | — | 4,268 / 61.9% / +21,479% | 1 | 0.0% | 0 |
| PICK | 4,268 (−0 / +0) | 61.9% / +21,479% | 0 | — | 4,268 / 61.9% / +21,479% | 1 | 0.0% | 0 |

## 5. Controls

- No year picked a variant (record = ONE): no record control to run.
- Equal-count top-trade removal (k = 214 best legs by pnl from each): sized CAGR (shuffle mean) PICK 13.18% vs ONE 13.18% → after removal 3.89% vs 3.89%: lead NOT kept; summed net after removal +6,875% vs +6,875%.
- Double costs (0.60% commission per leg, 2× slippage, same picks): ONE 4,268 trades, WR 60.97%, net +18,632%, net/trade +4.366%, total loss −23,862%, sized 9.83% / -40.37%; PICK 4,268 legs, WR 60.97%, net +18,632%, net/trade +4.366%, total loss −23,862%, sized 9.83% / -40.37%. Items 1–5 at double costs: g1 ❌, g2 ❌, g3 ✅, g4 ✅, g5 ❌ (years ok 19/19). Cost-fragile items (pass at normal costs, fail at double): none.
- Tie-order shuffle (20 seeds): PICK sized CAGR 11.64…16.78% (mean 13.18), DD -39.89…-29.35% (mean -35.72); ONE CAGR 11.64…16.78% (mean 13.18), DD -39.89…-29.35% (mean -35.72).
- Add legs of the record: mean R +0.000, sd 0.000, n 0 → t ≈ — (30 variants tried: a lone winner needs t ≥ 3).

## 6. Per-stock concentration (record vs ONE record)

- Summed-net difference PICK − ONE: +0% over 164 stocks; positive part +0%. Top 5 stocks by gain: ABUK +0%, ACTF +0%, ADIB +0%, AIFI +0%, AIH +0%; bottom 5: SUGR +0%, TANM +0%, TRTO +0%, TYCN +0%, UPMS +0%. Without the best stock the difference is +0%.
- Add-leg net by stock (top 5): —; add legs in 0 stocks.

## 7. Plateau: each picked model and its neighbours on the whole record (hindsight, information; selection used only the training windows)

No year picked a variant; nothing to show.

## 8. Gate (PICK record vs ONE record, real fills, 2008–2026, combined book)

| 1 net, w/o top 5%, CAGR ↑ | 2 loss/t, avg loser; adds WR, loss/t | 3 DD not deeper, ≥15/19 yrs | 4 WR −0.5, shuffled streaks, med win | 5 both periods keep 2+4 | 6 controls | 7 robust, pre-2018 | Years ok | CAGR | DD | Verdict |
|---|---|---|---|---|---|---|---|---|---|---|
| ❌ | ❌ | ✅ | ✅ | ❌ | — | ❌ | 19/19 | lower, inside the ±3 pt noise (tie) | not deeper (inside the ±3 pt noise) | **FAIL** |

Gate inputs: summed net +21,479% vs +21,479%; net w/o top 5% +10,438% vs +10,438%; sized CAGR 13.18% vs 13.18% (Δ +0.00); loss/trade −5.359 vs −5.359; avg loser −14.058 vs −14.058; add legs: n 0, WR 0.00% (floor 58.88%), loss/trade +0.000 (floor −5.859); total loss −22,873% vs −22,873% (reported, not gated); sized DD -35.72% vs -35.72% (Δ +0.00); years ok 19/19; WR 61.88% vs 61.88% (floor 61.38%); shuffled entry streak 17.95 vs 17.95 (alphabetical 16 vs 16); shuffled exit streak 22.75 vs 22.75 (alphabetical 23 vs 23); median win +11.20% vs +11.20% (floor +10.70%; |median loss| 13.73% vs 13.73%); legs 4,268 vs 4,268; picked years without passing neighbours 0; every pick qualified in a window ending ≤ 2017: — (no pick).

Item 5 by period: opened < 2020: items 2 ❌, 4 ✅; opened ≥ 2020: items 2 ❌, 4 ✅. Pre-2020: WR 56.02% vs 56.02%, loss/trade −6.165 vs −6.165, avg loser −14.016 vs −14.016, add legs n 0 WR — loss/trade —, shuffled streak E/X 18.3/16.0 vs 18.3/16.0, median win +10.40% vs +10.40%. 2020+: WR 66.60% vs 66.60%, loss/trade −4.711 vs −4.711, avg loser −14.103 vs −14.103, add legs n 0 WR — loss/trade —, shuffled streak E/X 13.8/22.9 vs 13.8/22.9, median win +11.55% vs +11.55%.

Longest losing run (alphabetical ties): entry order PICK 16 (2018-04-24 → 2018-06-24), ONE 16 (2018-04-24 → 2018-06-24); exit order PICK 23 (entries 2022-12-20 → 2023-03-08), ONE 23 (entries 2022-12-20 → 2023-03-08).

Concrete models simulated (distinct variants, real fills): 30 (X5-T0-N1, X10-T0-N1, X5-T0-N2, X20-T0-N1, X10-T0-N2, X20-T0-N2, X5-T1-N1, X10-T1-N1, X5-T1-N2, X20-T1-N1, X10-T1-N2, X20-T1-N2, X5-T2-N1, X10-T2-N1, X5-T2-N2, X20-T2-N1, X10-T2-N2, X20-T2-N2, X5-T3-N1, X10-T3-N1, X5-T3-N2, X20-T3-N1, X10-T3-N2, X20-T3-N2, X5-T4-N1, X10-T4-N1, X5-T4-N2, X20-T4-N1, X10-T4-N2, X20-T4-N2).

<!-- run time 115 s -->
