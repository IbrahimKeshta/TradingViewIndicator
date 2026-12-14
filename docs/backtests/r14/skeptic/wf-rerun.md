<!-- r14-regime-gate.mjs --step wf | 101 EGX100 + 96 OPEN extra stocks | last EGX30 bar 2026-12-14 -->

## 1. Parity and baseline reproduction

- Parity: r14 engine with no gate 4,763 trades vs round-6 run6(ONE_M, 'r6') 4,763 trades (EGX100 + 96 OPEN extras, all years): 0 differ: **identical**.
- Round-13 parity of the reference rows (r13 runAll13 with the same knobs vs this tool): R-S80+B80 2,209 vs 2,209 trades, 0 differ; R-S70+B80 2,999 vs 2,999 trades, 0 differ.
- 1-Jan beta cuts (K) vs r10 cuts10 (the round-13 B cut): 0 of 52 differ.
- Published (round 13, same data day): ONE 4,267 trades 2008–2026, WR 61.87%, loss/trade −5.360%, net/trade +5.030%, median win +11.20%; round-13 review: shuffled entry streak 16–20, mean 18.0; sized shuffle mean 13.47%.
- Here: ONE 4,267 trades, WR 61.87%, net +21,463%, net/trade +5.030%, total loss −22,873%, loss/trade −5.360%, median win +11.20%, entry streak 16 (alphabetical) / 17.9 (shuffled mean, 16…20), exit streak 23 / 23.2, sized 14.50% / -31.08% (alphabetical ties), shuffle mean 13.47% / -34.67%.

## 2. Walk-forward picks (each from trades CLOSED before the test year; real fills; combined universe; sized = eqSim12 shuffle mean of 20 tie orders, from 2001; streak = mean of 20 shuffled tie orders, entry order)

| Test year | ONE train n / WR / med win / streak / loss / loss per trade / net per trade / DD / CAGR | Pick | Pick train n / WR / med win / streak / loss / loss per trade / net per trade / DD / CAGR | Qualifying slots | Hybrids formed |
|---|---|---|---|---|---|
| 2008 | 474 / 67.7% / +14.76% / 8.0 / −1,891% / −3.99% / +10.82% / -11.1% / 30.5% | forced → ONE (rule would pick ONE) | — | 0 / 15 | — |
| 2009 | 608 / 64.1% / +14.81% / 16.0 / −3,071% / −5.05% / +9.00% / -25.1% / 23.7% | none qualifies → ONE | — | 0 / 15 | — |
| 2010 | 786 / 64.2% / +15.55% / 14.7 / −4,236% / −5.39% / +8.98% / -25.1% / 24.8% | none qualifies → ONE | — | 0 / 15 | — |
| 2011 | 921 / 63.8% / +14.07% / 14.4 / −4,974% / −5.40% / +7.80% / -24.9% / 23.5% | none qualifies → ONE | — | 0 / 15 | — |
| 2012 | 1,018 / 60.6% / +13.26% / 14.4 / −5,920% / −5.82% / +6.36% / -24.3% / 18.9% | none qualifies → ONE | — | 0 / 15 | — |
| 2013 | 1,150 / 60.7% / +12.98% / 14.6 / −6,705% / −5.83% / +5.95% / -25.5% / 17.7% | none qualifies → ONE | — | 0 / 15 | — |
| 2014 | 1,267 / 61.2% / +12.30% / 14.6 / −7,142% / −5.64% / +5.76% / -25.2% / 16.6% | none qualifies → ONE | — | 0 / 15 | — |
| 2015 | 1,497 / 60.8% / +12.11% / 14.6 / −8,348% / −5.58% / +5.67% / -26.0% / 15.6% | Q-B80 | 1,135 / 61.4% / +11.66% / 9.4 / −6,068% / −5.35% / +6.04% / -23.3% / 19.0% | 1 / 15 | — |
| 2016 | 1,580 / 59.4% / +11.74% / 14.6 / −9,084% / −5.75% / +5.04% / -37.1% / 12.3% | Q-B80 | 1,204 / 59.9% / +11.42% / 9.3 / −6,663% / −5.53% / +5.35% / -27.9% / 15.8% | 1 / 15 | — |
| 2017 | 1,745 / 58.6% / +11.76% / 14.3 / −10,085% / −5.78% / +4.81% / -34.9% / 14.1% | Q-B80 | 1,321 / 59.3% / +11.54% / 9.7 / −7,297% / −5.52% / +5.26% / -27.3% / 17.6% | 2 / 15 | — |
| 2018 | 2,020 / 59.8% / +11.67% / 14.6 / −11,258% / −5.57% / +5.00% / -36.0% / 15.7% | Q-B80 | 1,526 / 61.0% / +11.50% / 9.3 / −8,024% / −5.26% / +5.53% / -26.7% / 18.9% | 2 / 15 | — |
| 2019 | 2,208 / 59.3% / +11.54% / 18.1 / −12,424% / −5.63% / +4.70% / -36.3% / 14.8% | Q-B80 | 1,666 / 60.5% / +11.26% / 16.5 / −8,872% / −5.33% / +5.21% / -26.2% / 17.7% | 3 / 15 | — |
| 2020 | 2,374 / 58.8% / +11.07% / 18.3 / −13,446% / −5.66% / +4.25% / -35.7% / 13.8% | Q-B80 | 1,781 / 59.7% / +10.81% / 16.4 / −9,599% / −5.39% / +4.73% / -27.8% / 16.3% | 2 / 15 | — |
| 2021 | 2,607 / 59.2% / +11.20% / 17.9 / −14,767% / −5.66% / +4.61% / -37.7% / 13.2% | Q-B80 | 1,947 / 59.9% / +10.94% / 16.6 / −10,577% / −5.43% / +4.97% / -30.4% / 16.8% | 2 / 15 | — |
| 2022 | 2,882 / 59.5% / +11.29% / 18.2 / −16,535% / −5.74% / +4.79% / -35.6% / 14.7% | Q-B80 | 2,149 / 60.3% / +10.92% / 16.4 / −11,787% / −5.48% / +5.19% / -31.0% / 18.0% | 2 / 15 | — |
| 2023 | 3,125 / 59.3% / +11.37% / 18.5 / −18,117% / −5.80% / +4.57% / -35.7% / 15.0% | Q-S30 | 2,413 / 59.7% / +11.43% / 15.3 / −13,780% / −5.71% / +4.80% / -27.3% / 16.2% | 1 / 15 | — |
| 2024 | 3,503 / 60.4% / +11.53% / 18.4 / −19,718% / −5.63% / +5.04% / -38.3% / 16.1% | Q-B80 | 2,607 / 61.4% / +11.42% / 16.6 / −14,020% / −5.38% / +5.45% / -31.9% / 19.1% | 3 / 15 | — |
| 2025 | 3,876 / 61.0% / +11.57% / 18.5 / −21,549% / −5.56% / +5.28% / -36.5% / 16.7% | Q-S30 | 3,018 / 61.4% / +11.74% / 15.6 / −16,512% / −5.47% / +5.54% / -28.4% / 18.2% | 1 / 15 | — |
| 2026 | 4,292 / 61.9% / +11.51% / 17.6 / −22,986% / −5.36% / +5.45% / -36.5% / 18.0% | Q-S30 | 3,336 / 62.5% / +11.67% / 15.3 / −17,557% / −5.26% / +5.79% / -28.7% / 19.4% | 4 / 16 | H-Q = Q-S30+M<30 |

Fallback years (→ ONE): 7 of 19 (2008 forced, 2009, 2010, 2011, 2012, 2013, 2014).

Slots missing each rule per year (WR / streak / medWin / loss / lossPT / netPT / DD / n40 / CAGR / nb, of the year's slots): 2008 11/1/3/3/10/12/2/3/12/14; 2009 11/0/3/2/11/11/3/3/12/13; 2010 11/0/4/2/13/12/6/3/12/13; 2011 11/2/5/2/12/12/6/3/12/13; 2012 11/2/4/2/11/12/6/3/12/13; 2013 11/0/4/2/11/13/5/3/10/10; 2014 11/0/6/2/9/13/7/3/9/10; 2015 10/0/4/2/7/11/1/2/12/11; 2016 9/1/4/2/7/12/4/3/9/9; 2017 8/2/4/2/3/10/6/3/10/10; 2018 4/0/4/2/2/8/6/2/10/11; 2019 5/0/4/2/2/8/4/2/10/10; 2020 5/1/5/2/2/7/5/2/10/11; 2021 3/1/5/2/2/9/3/2/6/10; 2022 3/1/5/2/2/5/6/2/9/10; 2023 1/0/5/2/2/4/5/2/12/13; 2024 1/0/0/2/2/4/1/0/8/11; 2025 1/0/0/2/2/2/5/0/7/13; 2026 1/2/0/2/2/2/5/1/7/10.

Per-year qualifying slots: 2008 —; 2009 —; 2010 —; 2011 —; 2012 —; 2013 —; 2014 —; 2015 Q-B80; 2016 Q-B80; 2017 K-B80, Q-B80; 2018 Q-B80, Q-S30; 2019 K-B80, Q-B80, Q-S30; 2020 Q-B80, Q-S30; 2021 Q-B80, Q-S30; 2022 Q-B80, Q-S30; 2023 Q-S30; 2024 Q-B80, Q-S30, Q-B80&S30; 2025 Q-S30; 2026 Q-S30, M<30, M<40, M<50.

Years in which each slot qualified (test year; window = trades closed before it): Q-B80: 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2024; K-B80: 2017, 2019; Q-S30: 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026; Q-B80&S30: 2024; M<30: 2026; M<40: 2026; M<50: 2026.

## 3. Per-year table (sized: 1% risk, 10 slots, 1×; each year starts at 1.0; DD = shuffle mean of 20 tie orders; trades opened that year)

| Year | ONE ret / DD | PICK ret / DD | PICK DD ≥ ONE − 2? | ONE trades / WR | PICK trades / WR / net | Pick |
|---|---|---|---|---|---|---|
| 2008 | −13.9% / -24.7% | −13.9% / -24.6% | ✅ | 121 / 45.5% | 121 / 45.5% / −39% | ONE |
| 2009 | +21.8% / -9.4% | +21.8% / -9.4% | ✅ | 176 / 64.2% | 176 / 64.2% / +1,576% | ONE |
| 2010 | +7.5% / -4.0% | +7.5% / -4.5% | ✅ | 156 / 57.7% | 156 / 57.7% / −72% | ONE |
| 2011 | −20.9% / -21.5% | −20.9% / -21.6% | ✅ | 70 / 25.7% | 70 / 25.7% / −580% | ONE |
| 2012 | +11.2% / -9.3% | +11.2% / -10.0% | ✅ | 138 / 61.6% | 138 / 61.6% / +369% | ONE |
| 2013 | +12.4% / -10.6% | +12.4% / -10.6% | ✅ | 161 / 74.5% | 161 / 74.5% / +1,690% | ONE |
| 2014 | −0.6% / -13.2% | −0.6% / -13.1% | ✅ | 190 / 50.0% | 190 / 50.0% / −33% | ONE |
| 2015 | −15.4% / -27.6% | −18.4% / -27.5% | ✅ | 96 / 30.2% | 73 / 30.1% / −408% | Q-B80 |
| 2016 | +33.6% / -13.5% | +40.7% / -10.2% | ✅ | 190 / 54.2% | 130 / 57.7% / +798% | Q-B80 |
| 2017 | +64.1% / -4.5% | +59.6% / -5.0% | ✅ | 270 / 71.1% | 210 / 74.8% / +1,602% | Q-B80 |
| 2018 | −7.5% / -20.0% | −6.6% / -19.0% | ✅ | 167 / 52.1% | 125 / 50.4% / −75% | Q-B80 |
| 2019 | −5.6% / -16.4% | −7.2% / -13.5% | ✅ | 168 / 47.0% | 114 / 43.9% / −414% | Q-B80 |
| 2020 | +3.6% / -13.2% | +26.3% / -8.5% | ✅ | 237 / 66.7% | 167 / 65.3% / +1,596% | Q-B80 |
| 2021 | +22.6% / -9.7% | +47.1% / -7.8% | ✅ | 284 / 57.4% | 217 / 60.4% / +1,082% | Q-B80 |
| 2022 | +22.1% / -19.7% | +11.9% / -19.5% | ✅ | 259 / 64.9% | 198 / 66.7% / +1,333% | Q-B80 |
| 2023 | +51.0% / -11.9% | +61.3% / -11.0% | ✅ | 371 / 69.8% | 302 / 70.5% / +3,008% | Q-S30 |
| 2024 | +37.5% / -7.4% | +45.7% / -9.6% | ❌ | 365 / 64.7% | 269 / 67.7% / +1,960% | Q-B80 |
| 2025 | +49.1% / -4.5% | +69.5% / -2.7% | ✅ | 456 / 69.1% | 348 / 72.7% / +2,940% | Q-S30 |
| 2026 | +23.0% / -19.3% | +13.1% / -16.8% | ✅ | 392 / 70.2% | 288 / 71.9% / +2,714% | Q-S30 |

## 4. Full metrics (ONE = One Position record; PICK = walk-forward record; F-04L = reference row, no selection)

### A. Whole record, 2008–2026 (the gate set)

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **ONE** | **4,267** | **2,640 / 1,627** | **61.9%** | **+11.20%** | **−13.73%** | **1.19** | **+16.79%** | **−14.06%** | **3.5%** |
| PICK | 3,453 | 2,170 / 1,283 | 62.8% 🟢 | +11.36% 🟢 | −13.83% 🔴 | 1.21 🟢 | +17.13% 🟢 | −14.12% 🔴 | 3.5% |
| F-04L | 3,564 | 1,843 / 1,721 | 51.7% 🔴 | +16.03% 🟢 | −12.58% 🟢 | 2.28 🟢 | +28.37% 🟢 | −12.46% 🟢 | 3.5% |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **ONE** | **+44,336%** | **−22,873%** | **−5.36%** | **+21,463%** | **+5.03%** | **+10,472%** | **1.94** | **35.1%** |
| PICK | +37,169% 🔴 | −18,121% 🟢 | −5.25% 🟢 | +19,048% 🔴 | +5.52% 🟢 | +9,896% 🔴 | 2.05 🟢 | 34.1% 🟢 |
| F-04L | +52,290% 🟢 | −21,452% 🟢 | −6.02% 🔴 | +30,838% 🟢 | +8.65% 🟢 | +15,784% 🟢 | 2.44 🟢 | 35.9% 🔴 |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **ONE** | **23** | **16** | **−1,113%** | **13.5%** | **-34.7%** | **14.5% / -31.1%** |
| PICK | 19 🟢 | 16 | −895% 🟢 | 13.6% 🟢 | -36.8% 🔴 | 15.6% / -30.4% |
| F-04L | 23 | 19 🔴 | −1,130% 🔴 | 16.1% 🟢 | -34.8% 🔴 | 15.6% / -31.3% |

(d) Streaks: alphabetical ties and the mean of 20 shuffled tie orders (lower is better)

| Model | Entry (alpha) | Entry (shuffled mean, min…max) | Exit (alpha) | Exit (shuffled mean, min…max) |
|---|---|---|---|---|
| **ONE** | **16** | **17.9 (16…20)** | **23** | **23.2 (21…29)** |
| PICK | 16 | 16.7 (16…17) 🟢 | 19 🟢 | 19.6 (18…25) 🟢 |
| F-04L | 19 🔴 | 19.0 (19…19) 🔴 | 23 | 23.1 (23…24) 🟢 |

### B. Opened before 2020

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **ONE** | **1,903** | **1,066 / 837** | **56.0%** | **+10.40%** | **−13.87%** | **1.08** | **+15.19%** | **−14.02%** | **3.4%** |
| PICK | 1,664 | 943 / 721 | 56.7% 🟢 | +10.40% | −13.87% | 1.10 🟢 | +15.41% 🟢 | −14.03% 🔴 | 3.6% 🔴 |
| F-04L | 1,652 | 767 / 885 | 46.4% 🔴 | +13.28% 🟢 | −13.02% 🟢 | 1.78 🟢 | +22.78% 🟢 | −12.81% 🟢 | 4.2% 🔴 |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **ONE** | **+16,193%** | **−11,731%** | **−6.16%** | **+4,462%** | **+2.34%** | **+758%** | **1.38** | **41.0%** |
| PICK | +14,533% 🔴 | −10,119% 🟢 | −6.08% 🟢 | +4,414% 🔴 | +2.65% 🟢 | +1,064% 🟢 | 1.44 🟢 | 40.3% 🟢 |
| F-04L | +17,473% 🟢 | −11,335% 🟢 | −6.86% 🔴 | +6,138% 🟢 | +3.72% 🟢 | +1,625% 🟢 | 1.54 🟢 | 42.3% 🔴 |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **ONE** | **16** | **16** | **−916%** | **4.6%** | **-37.9%** | **6.1% / -31.1%** |
| PICK | 16 | 16 | −895% 🟢 | 4.0% 🔴 | -36.8% 🟢 | 5.6% / -30.4% |
| F-04L | 23 🔴 | 19 🔴 | −1,130% 🔴 | 8.5% 🟢 | -33.8% 🟢 | 7.4% / -31.2% |

(d) Streaks: alphabetical ties and the mean of 20 shuffled tie orders (lower is better)

| Model | Entry (alpha) | Entry (shuffled mean, min…max) | Exit (alpha) | Exit (shuffled mean, min…max) |
|---|---|---|---|---|
| **ONE** | **16** | **18.3 (17…20)** | **16** | **16.0 (16…16)** |
| PICK | 16 | 16.7 (16…17) 🟢 | 16 | 16.0 (16…16) |
| F-04L | 19 🔴 | 19.0 (19…19) 🔴 | 23 🔴 | 23.1 (23…24) 🔴 |

### C. Opened 2020 or later

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **ONE** | **2,364** | **1,574 / 790** | **66.6%** | **+11.55%** | **−13.58%** | **1.27** | **+17.88%** | **−14.10%** | **3.6%** |
| PICK | 1,789 | 1,227 / 562 | 68.6% 🟢 | +11.89% 🟢 | −13.78% 🔴 | 1.30 🟢 | +18.45% 🟢 | −14.24% 🔴 | 3.5% 🟢 |
| F-04L | 1,912 | 1,076 / 836 | 56.3% 🔴 | +17.96% 🟢 | −12.07% 🟢 | 2.67 🟢 | +32.36% 🟢 | −12.10% 🟢 | 2.9% 🟢 |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **ONE** | **+28,143%** | **−11,142%** | **−4.71%** | **+17,001%** | **+7.19%** | **+9,741%** | **2.53** | **30.2%** |
| PICK | +22,636% 🔴 | −8,002% 🟢 | −4.47% 🟢 | +14,634% 🔴 | +8.18% 🟢 | +8,858% 🔴 | 2.83 🟢 | 28.2% 🟢 |
| F-04L | +34,817% 🟢 | −10,116% 🟢 | −5.29% 🔴 | +24,700% 🟢 | +12.92% 🟢 | +14,370% 🟢 | 3.44 🟢 | 30.4% 🔴 |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **ONE** | **23** | **12** | **−1,113%** | **28.8%** | **-19.0%** | **29.7% / -17.5%** |
| PICK | 19 🟢 | 13 🔴 | −676% 🟢 | 32.8% 🟢 | -17.7% 🟢 | 35.0% / -18.3% |
| F-04L | 21 🟢 | 14 🔴 | −1,012% 🟢 | 31.5% 🟢 | -21.2% 🔴 | 33.1% / -18.6% |

(d) Streaks: alphabetical ties and the mean of 20 shuffled tie orders (lower is better)

| Model | Entry (alpha) | Entry (shuffled mean, min…max) | Exit (alpha) | Exit (shuffled mean, min…max) |
|---|---|---|---|---|
| **ONE** | **12** | **13.3 (11…16)** | **23** | **22.8 (21…26)** |
| PICK | 13 🔴 | 13.0 (13…13) 🟢 | 19 🟢 | 19.9 (18…25) 🟢 |
| F-04L | 14 🔴 | 12.8 (12…14) 🟢 | 21 🟢 | 21.0 (21…21) 🟢 |

### D. Extra stocks only (96 OPEN, liquid)

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **ONE** | **1,102** | **713 / 389** | **64.7%** | **+11.87%** | **−15.02%** | **1.15** | **+17.41%** | **−15.15%** | **3.6%** |
| PICK | 936 | 623 / 313 | 66.6% 🟢 | +12.01% 🟢 | −15.19% 🔴 | 1.16 🟢 | +17.58% 🟢 | −15.20% 🔴 | 3.8% 🔴 |
| F-04L | 894 | 473 / 421 | 52.9% 🔴 | +17.42% 🟢 | −13.26% 🟢 | 2.20 🟢 | +29.10% 🟢 | −13.20% 🟢 | 2.7% 🟢 |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **ONE** | **+12,413%** | **−5,894%** | **−5.35%** | **+6,519%** | **+5.92%** | **+3,559%** | **2.11** | **32.2%** |
| PICK | +10,953% 🔴 | −4,758% 🟢 | −5.08% 🟢 | +6,195% 🔴 | +6.62% 🟢 | +3,594% 🟢 | 2.30 🟢 | 30.1% 🟢 |
| F-04L | +13,763% 🟢 | −5,557% 🟢 | −6.22% 🔴 | +8,206% 🟢 | +9.18% 🟢 | +4,478% 🟢 | 2.48 🟢 | 33.0% 🔴 |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **ONE** | **11** | **10** | **−498%** | **8.3%** | **-30.0%** | **9.2% / -29.9%** |
| PICK | 11 | 10 | −498% | 10.1% 🟢 | -27.0% 🟢 | 10.3% / -27.4% |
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
| **ONE** | **3,165** | **1,927 / 1,238** | **60.9%** | **+10.82%** | **−13.43%** | **1.21** | **+16.57%** | **−13.71%** | **3.5%** |
| PICK | 2,517 | 1,547 / 970 | 61.5% 🟢 | +10.97% 🟢 | −13.46% 🔴 | 1.23 🟢 | +16.95% 🟢 | −13.78% 🔴 | 3.4% 🟢 |
| F-04L | 2,670 | 1,370 / 1,300 | 51.3% 🔴 | +15.46% 🟢 | −12.30% 🟢 | 2.30 🟢 | +28.12% 🟢 | −12.23% 🟢 | 3.8% 🔴 |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **ONE** | **+31,923%** | **−16,979%** | **−5.36%** | **+14,943%** | **+4.72%** | **+6,891%** | **1.88** | **36.1%** |
| PICK | +26,216% 🔴 | −13,363% 🟢 | −5.31% 🟢 | +12,853% 🔴 | +5.11% 🟢 | +6,271% 🔴 | 1.96 🟢 | 35.5% 🟢 |
| F-04L | +38,526% 🟢 | −15,895% 🟢 | −5.95% 🔴 | +22,632% 🟢 | +8.48% 🟢 | +11,312% 🟢 | 2.42 🟢 | 36.9% 🔴 |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **ONE** | **24** | **14** | **−987%** | **14.5%** | **-28.4%** | **13.9% / -26.1%** |
| PICK | 18 🟢 | 13 🟢 | −816% 🟢 | 16.3% 🟢 | -29.2% 🔴 | 16.5% / -28.1% |
| F-04L | 21 🟢 | 21 🔴 | −1,088% 🔴 | 17.1% 🟢 | -34.3% 🔴 | 17.0% / -34.4% |

(d) Streaks: alphabetical ties and the mean of 20 shuffled tie orders (lower is better)

| Model | Entry (alpha) | Entry (shuffled mean, min…max) | Exit (alpha) | Exit (shuffled mean, min…max) |
|---|---|---|---|---|
| **ONE** | **14** | **15.4 (14…17)** | **24** | **24.1 (24…25)** |
| PICK | 13 🟢 | 13.6 (13…14) 🟢 | 18 🟢 | 18.1 (17…21) 🟢 |
| F-04L | 21 🔴 | 20.4 (20…21) 🔴 | 21 🟢 | 21.0 (21…21) 🟢 |

## 5. Controls

- Record control (each picked year's pick replaced by its causal coin: pooled block coin for K/Q, period coin for M, both for H; ONE years unchanged; 20 seeds): control sized CAGR 10.62 … 13.90 (mean 11.96)% vs PICK 13.62% → PICK beats 19/20; control loss/trade -5.543 … -5.333 (mean -5.442)% vs PICK −5.248% → beats 20/20; control net/trade mean +4.845% vs PICK +5.516%; control WR mean 61.59% vs 62.84%; control trades mean 3,623 vs PICK 3,453; control shuffled entry streak mean 16.2 vs 16.7.
- Equal-count top-trade removal (k = 214 best trades by pnl from each): sized CAGR (shuffle mean) PICK 13.62% vs ONE 13.47% → after removal 3.98% vs 4.07%: lead NOT kept; summed net after removal +5,436% vs +6,859%.
- Double costs (0.60% commission, 2× slippage, same picks): ONE 4,267 trades, WR 60.96%, net +18,617%, net/trade +4.363%, total loss −23,862%, sized 10.14% / -39.16%; PICK 3,453 trades, WR 61.92%, net +16,728%, net/trade +4.845%, total loss −18,905%, sized 10.38% / -41.62%. Items 1–5 at double costs: g1 ✅, g2 ❌, g3 ❌, g4 ✅, g5 ❌ (years ok 18/19). Cost-fragile items (pass at normal costs, fail at double): none.
- Tie-order shuffle (20 seeds): PICK sized CAGR 12.25…15.22% (mean 13.62), DD -40.39…-30.12% (mean -36.82); ONE CAGR 11.45…15.65% (mean 13.47), DD -41.27…-27.40% (mean -34.67).

## 6. Plateau: each picked model and its neighbours on the whole record (hindsight, information; selection used only the training windows)

### Q-B80 — block the stock-quarter if beta ≥ 80th pct

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **ONE** | **4,267** | **2,640 / 1,627** | **61.9%** | **+11.20%** | **−13.73%** | **1.19** | **+16.79%** | **−14.06%** | **3.5%** |
| Q-B80 | 3,201 | 2,033 / 1,168 | 63.5% 🟢 | +11.23% 🟢 | −13.60% 🟢 | 1.22 🟢 | +16.96% 🟢 | −13.92% 🟢 | 3.8% 🔴 |
| Q-B70 (nb) | 2,697 | 1,707 / 990 | 63.3% 🟢 | +10.90% 🔴 | −13.48% 🟢 | 1.21 🟢 | +16.75% 🔴 | −13.80% 🟢 | 4.2% 🔴 |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **ONE** | **+44,336%** | **−22,873%** | **−5.36%** | **+21,463%** | **+5.03%** | **+10,472%** | **1.94** | **35.1%** |
| Q-B80 | +34,475% 🔴 | −16,256% 🟢 | −5.08% 🟢 | +18,219% 🔴 | +5.69% 🟢 | +9,691% 🔴 | 2.12 🟢 | 33.2% 🟢 |
| Q-B70 (nb) | +28,591% 🔴 | −13,661% 🟢 | −5.07% 🟢 | +14,930% 🔴 | +5.54% 🟢 | +7,925% 🔴 | 2.09 🟢 | 33.0% 🟢 |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **ONE** | **23** | **16** | **−1,113%** | **13.5%** | **-34.7%** | **14.5% / -31.1%** |
| Q-B80 | 18 🟢 | 16 | −853% 🟢 | 15.9% 🟢 | -31.7% 🟢 | 16.4% / -29.6% |
| Q-B70 (nb) | 17 🟢 | 13 🟢 | −779% 🟢 | 13.1% 🔴 | -35.1% 🔴 | 13.6% / -31.9% |

(d) Streaks: alphabetical ties and the mean of 20 shuffled tie orders (lower is better)

| Model | Entry (alpha) | Entry (shuffled mean, min…max) | Exit (alpha) | Exit (shuffled mean, min…max) |
|---|---|---|---|---|
| **ONE** | **16** | **17.9 (16…20)** | **23** | **23.2 (21…29)** |
| Q-B80 | 16 | 16.4 (16…17) 🟢 | 18 🟢 | 18.0 (18…18) 🟢 |
| Q-B70 (nb) | 13 🟢 | 13.0 (12…14) 🟢 | 17 🟢 | 17.0 (17…17) 🟢 |

### Q-S30 — block the stock-quarter if mean Astra score (250 bars) ≤ 30th pct

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **ONE** | **4,267** | **2,640 / 1,627** | **61.9%** | **+11.20%** | **−13.73%** | **1.19** | **+16.79%** | **−14.06%** | **3.5%** |
| Q-S30 | 3,316 | 2,078 / 1,238 | 62.7% 🟢 | +11.50% 🟢 | −13.72% 🟢 | 1.23 🟢 | +17.41% 🟢 | −14.14% 🔴 | 3.4% 🟢 |
| Q-S20 (nb) | 3,707 | 2,310 / 1,397 | 62.3% 🟢 | +11.39% 🟢 | −13.79% 🔴 | 1.21 🟢 | +17.16% 🟢 | −14.23% 🔴 | 3.5% |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **ONE** | **+44,336%** | **−22,873%** | **−5.36%** | **+21,463%** | **+5.03%** | **+10,472%** | **1.94** | **35.1%** |
| Q-S30 | +36,187% 🔴 | −17,502% 🟢 | −5.28% 🟢 | +18,685% 🔴 | +5.63% 🟢 | +9,648% 🔴 | 2.07 🟢 | 34.3% 🟢 |
| Q-S20 (nb) | +39,649% 🔴 | −19,883% 🟢 | −5.36% | +19,765% 🔴 | +5.33% 🟢 | +9,950% 🔴 | 1.99 🟢 | 34.8% 🟢 |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **ONE** | **23** | **16** | **−1,113%** | **13.5%** | **-34.7%** | **14.5% / -31.1%** |
| Q-S30 | 19 🟢 | 14 🟢 | −1,148% 🔴 | 15.6% 🟢 | -28.0% 🟢 | 17.5% / -26.7% |
| Q-S20 (nb) | 21 🟢 | 15 🟢 | −1,164% 🔴 | 15.8% 🟢 | -31.7% 🟢 | 16.6% / -27.2% |

(d) Streaks: alphabetical ties and the mean of 20 shuffled tie orders (lower is better)

| Model | Entry (alpha) | Entry (shuffled mean, min…max) | Exit (alpha) | Exit (shuffled mean, min…max) |
|---|---|---|---|---|
| **ONE** | **16** | **17.9 (16…20)** | **23** | **23.2 (21…29)** |
| Q-S30 | 14 🟢 | 15.2 (14…17) 🟢 | 19 🟢 | 21.0 (18…25) 🟢 |
| Q-S20 (nb) | 15 🟢 | 17.1 (15…19) 🟢 | 21 🟢 | 20.9 (19…26) 🟢 |

## 7. Gate (PICK record vs ONE record, real fills, 2008–2026)

| 1 CAGR ↑, net/t ↑ | 2 loss, loss/t, avg loser ↓ | 3 DD > 1 pt shallower, ≥15/19 yrs | 4 WR, shuffled streaks, med win | 5 both periods keep 2+4 | 6 controls | 7 robust, pre-2018 | Years ok | CAGR | DD | Verdict |
|---|---|---|---|---|---|---|---|---|---|---|
| ✅ | ❌ | ❌ | ✅ | ❌ | ❌ | ✅ | 18/19 | higher, inside the ±3 pt tie-order noise (tie) | deeper, inside the ±3 pt noise | **FAIL** |

Gate inputs: sized CAGR 13.62% vs 13.47% (Δ +0.15); net/trade +5.516% vs +5.030%; summed net +19,048% vs +21,463%; net w/o top 5% +9,896% vs +10,472%; total loss −18,121% vs −22,873%; loss/trade −5.248 vs −5.360; avg loser −14.124 vs −14.058; sized DD -36.82% vs -34.67% (Δ −2.15, needs > +1); years ok 18/19; WR 62.84% vs 61.87%; shuffled entry streak 16.70 vs 17.85 (alphabetical 16 vs 16); shuffled exit streak 19.60 vs 23.20 (alphabetical 19 vs 23); median win +11.36% vs +11.20% (floor +10.70%; |median loss| 13.83% vs 13.73%); trades 3,453 vs 4,267 (80.9%); picked years without passing neighbours 0; every pick qualified in a window ending ≤ 2017: yes.

Item 5 by period: opened < 2020: items 2 ❌, 4 (WR −1 pt allowed) ✅, WR below ONE no; opened ≥ 2020: items 2 ❌, 4 (WR −1 pt allowed) ✅, WR below ONE no. Pre-2020: WR 56.67% vs 56.02%, total loss −10,119% vs −11,731%, loss/trade −6.081 vs −6.165, avg loser −14.034 vs −14.016, shuffled streak E/X 16.7/16.0 vs 18.3/16.0, median win +10.40% vs +10.40%. 2020+: WR 68.59% vs 66.58%, total loss −8,002% vs −11,142%, loss/trade −4.473 vs −4.713, avg loser −14.238 vs −14.103, shuffled streak E/X 13.0/19.9 vs 13.3/22.8, median win +11.89% vs +11.55%.

Longest losing run (alphabetical ties): entry order PICK 16 (2018-04-22 → 2018-06-24), ONE 16 (2018-04-24 → 2018-06-24); exit order PICK 19 (entries 2022-12-20 → 2023-03-08), ONE 23 (entries 2022-12-20 → 2023-03-08).

Concrete models simulated (distinct variants, real fills): 20 (R-S80+B80, R-S70+B80, K-B70, K-B80, K-S20, K-S30, K-B80&S30, K-B70&S30, Q-B80, Q-B70, Q-S30, Q-S20, Q-B80&S30, M<30, M<40, M<50, M>=30, M>=40, M>=50, Q-S30+M<30).

<!-- run time 101 s -->
