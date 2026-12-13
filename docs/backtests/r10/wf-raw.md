<!-- r10-beta.mjs --step wf | 101 EGX100 + 96 OPEN extra stocks -->

## 1. Parity and baseline reproduction

- Parity: r9 ONE 4,759 trades vs round-6 run6(ONE_M, r6) 4,759 (0 differ); r9 F-04L 3,950 vs round-7 runBook(DEF) 3,950 (0 differ): **identical**.
- Rounds 6-8 published (2008–2026 record, real fills): ONE 4,263 trades, net +21,522%, total loss −22,814%, exit-order streak 23, sized 14.7% / −31.1% (alphabetical ties), shuffled DD mean −36.9%; F-04L 3,560 trades, net +30,900%, total loss −21,390%, exit-order streak 23, sized 15.8% / −31.3%.
- Here: ONE 4,263 trades, net +21,522%, total loss −22,814%, exit-order streak 23, sized 14.7% / -31.1% (shuffle mean 13.5% / -36.4%); F-04L 3,560 trades, net +30,900%, total loss −21,390%, exit-order streak 23, sized 15.8% / -31.3% (shuffle mean 16.1% / -34.4%).

Year cut-offs (prior years only): 2008: beta 70/80/90th 0.72/0.81/0.92, corr 0.30/0.33/0.45 (78 stocks); 2012: beta 70/80/90th 1.17/1.24/1.35, corr 0.71/0.73/0.77 (108 stocks); 2016: beta 70/80/90th 1.08/1.19/1.27, corr 0.63/0.69/0.77 (135 stocks); 2020: beta 70/80/90th 1.01/1.14/1.29, corr 0.50/0.54/0.61 (152 stocks); 2024: beta 70/80/90th 0.73/0.85/1.01, corr 0.37/0.41/0.51 (168 stocks); 2026: beta 70/80/90th 0.87/0.95/1.08, corr 0.35/0.39/0.45 (173 stocks).

## 2. Whole-record log of every B variant (2008–2026, hindsight, information only; the walk-forward never reads this)

### Base ONE

🟢/🔴 vs the base (first row).

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **ONE** | **4,263** | **2,640 / 1,623** | **61.9%** | **+11.20%** | **−13.73%** | **1.19** | **+16.79%** | **−14.06%** | **3.5%** |
| O:B1-70 | 2,826 | 1,820 / 1,006 | 64.4% 🟢 | +10.89% 🔴 | −13.54% 🟢 | 1.21 🟢 | +16.64% 🔴 | −13.76% 🟢 | 4.2% 🔴 |
| O:B1-80 | 3,288 | 2,089 / 1,199 | 63.5% 🟢 | +11.04% 🔴 | −13.64% 🟢 | 1.21 🟢 | +16.68% 🔴 | −13.83% 🟢 | 3.9% 🔴 |
| O:B1-90 | 3,742 | 2,356 / 1,386 | 63.0% 🟢 | +11.19% 🔴 | −13.71% 🟢 | 1.22 🟢 | +17.00% 🟢 | −13.95% 🟢 | 3.6% 🔴 |
| O:B2-70 | 2,791 | 1,754 / 1,037 | 62.8% 🟢 | +11.45% 🟢 | −14.26% 🔴 | 1.21 🟢 | +17.42% 🟢 | −14.36% 🔴 | 3.7% 🔴 |
| O:B2-80 | 3,217 | 2,023 / 1,194 | 62.9% 🟢 | +11.33% 🟢 | −14.18% 🔴 | 1.20 🟢 | +17.22% 🟢 | −14.37% 🔴 | 3.8% 🔴 |
| O:B2-90 | 3,683 | 2,299 / 1,384 | 62.4% 🟢 | +11.38% 🟢 | −14.00% 🔴 | 1.20 🟢 | +17.17% 🟢 | −14.26% 🔴 | 3.7% 🔴 |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **ONE** | **+44,336%** | **−22,814%** | **−5.35%** | **+21,522%** | **+5.05%** | **+10,531%** | **1.94** | **35.0%** |
| O:B1-70 | +30,285% 🔴 | −13,841% 🟢 | −4.90% 🟢 | +16,445% 🔴 | +5.82% 🟢 | +9,296% 🔴 | 2.19 🟢 | 32.1% 🟢 |
| O:B1-80 | +34,846% 🔴 | −16,586% 🟢 | −5.04% 🟢 | +18,260% 🔴 | +5.55% 🟢 | +10,004% 🔴 | 2.10 🟢 | 33.1% 🟢 |
| O:B1-90 | +40,052% 🔴 | −19,331% 🟢 | −5.17% 🟢 | +20,721% 🔴 | +5.54% 🟢 | +10,790% 🟢 | 2.07 🟢 | 33.8% 🟢 |
| O:B2-70 | +30,563% 🔴 | −14,896% 🟢 | −5.34% 🟢 | +15,667% 🔴 | +5.61% 🟢 | +8,141% 🔴 | 2.05 🟢 | 33.4% 🟢 |
| O:B2-80 | +34,830% 🔴 | −17,153% 🟢 | −5.33% 🟢 | +17,678% 🔴 | +5.50% 🟢 | +8,926% 🔴 | 2.03 🟢 | 33.8% 🟢 |
| O:B2-90 | +39,468% 🔴 | −19,742% 🟢 | −5.36% 🔴 | +19,726% 🔴 | +5.36% 🟢 | +9,867% 🔴 | 2.00 🟢 | 34.5% 🟢 |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **ONE** | **23** | **16** | **−1,113%** | **13.5%** | **-36.4%** | **14.7% / -31.1%** |
| O:B1-70 | 17 🟢 | 20 🔴 | −769% 🟢 | 15.6% 🟢 | -36.7% 🔴 | 14.6% / -35.7% |
| O:B1-80 | 15 🟢 | 18 🔴 | −879% 🟢 | 16.0% 🟢 | -34.2% 🟢 | 17.0% / -32.5% |
| O:B1-90 | 19 🟢 | 18 🔴 | −871% 🟢 | 13.8% 🟢 | -31.9% 🟢 | 14.6% / -30.0% |
| O:B2-70 | 11 🟢 | 13 🟢 | −847% 🟢 | 15.4% 🟢 | -36.4% | 15.7% / -36.9% |
| O:B2-80 | 16 🟢 | 10 🟢 | −890% 🟢 | 15.7% 🟢 | -32.9% 🟢 | 15.8% / -29.9% |
| O:B2-90 | 18 🟢 | 16 | −1,022% 🟢 | 15.0% 🟢 | -33.2% 🟢 | 16.0% / -31.6% |

### Base F04L

🟢/🔴 vs the base (first row).

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **F04L** | **3,560** | **1,843 / 1,717** | **51.8%** | **+16.03%** | **−12.57%** | **2.28** | **+28.37%** | **−12.46%** | **3.5%** |
| F:B1-70 | 2,370 | 1,288 / 1,082 | 54.3% 🟢 | +16.56% 🟢 | −12.00% 🟢 | 2.43 🟢 | +29.40% 🟢 | −12.11% 🟢 | 3.3% 🟢 |
| F:B1-80 | 2,759 | 1,464 / 1,295 | 53.1% 🟢 | +16.45% 🟢 | −12.12% 🟢 | 2.40 🟢 | +29.12% 🟢 | −12.12% 🟢 | 3.4% 🟢 |
| F:B1-90 | 3,136 | 1,643 / 1,493 | 52.4% 🟢 | +16.36% 🟢 | −12.48% 🟢 | 2.37 🟢 | +29.18% 🟢 | −12.32% 🟢 | 3.5% |
| F:B2-70 | 2,325 | 1,218 / 1,107 | 52.4% 🟢 | +16.98% 🟢 | −12.93% 🔴 | 2.33 🟢 | +30.10% 🟢 | −12.89% 🔴 | 3.0% 🟢 |
| F:B2-80 | 2,678 | 1,399 / 1,279 | 52.2% 🟢 | +16.61% 🟢 | −12.73% 🔴 | 2.33 🟢 | +29.66% 🟢 | −12.75% 🔴 | 3.0% 🟢 |
| F:B2-90 | 3,078 | 1,596 / 1,482 | 51.9% 🟢 | +16.50% 🟢 | −12.72% 🔴 | 2.32 🟢 | +29.29% 🟢 | −12.62% 🔴 | 3.3% 🟢 |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **F04L** | **+52,290%** | **−21,390%** | **−6.01%** | **+30,900%** | **+8.68%** | **+15,846%** | **2.44** | **35.8%** |
| F:B1-70 | +37,870% 🔴 | −13,104% 🟢 | −5.53% 🟢 | +24,766% 🔴 | +10.45% 🟢 | +14,157% 🔴 | 2.89 🟢 | 33.0% 🟢 |
| F:B1-80 | +42,626% 🔴 | −15,701% 🟢 | −5.69% 🟢 | +26,925% 🔴 | +9.76% 🟢 | +15,023% 🔴 | 2.71 🟢 | 34.1% 🟢 |
| F:B1-90 | +47,944% 🔴 | −18,394% 🟢 | −5.87% 🟢 | +29,550% 🔴 | +9.42% 🟢 | +15,684% 🔴 | 2.61 🟢 | 35.0% 🟢 |
| F:B2-70 | +36,666% 🔴 | −14,273% 🟢 | −6.14% 🔴 | +22,393% 🔴 | +9.63% 🟢 | +11,825% 🔴 | 2.57 🟢 | 35.0% 🟢 |
| F:B2-80 | +41,490% 🔴 | −16,313% 🟢 | −6.09% 🔴 | +25,177% 🔴 | +9.40% 🟢 | +13,297% 🔴 | 2.54 🟢 | 35.0% 🟢 |
| F:B2-90 | +46,743% 🔴 | −18,697% 🟢 | −6.07% 🔴 | +28,046% 🔴 | +9.11% 🟢 | +14,647% 🔴 | 2.50 🟢 | 35.4% 🟢 |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **F04L** | **23** | **19** | **−1,130%** | **16.1%** | **-34.4%** | **15.8% / -31.3%** |
| F:B1-70 | 18 🟢 | 21 🔴 | −715% 🟢 | 21.2% 🟢 | -35.4% 🔴 | 22.3% / -36.1% |
| F:B1-80 | 17 🟢 | 20 🔴 | −872% 🟢 | 20.0% 🟢 | -32.2% 🟢 | 20.5% / -31.4% |
| F:B1-90 | 21 🟢 | 20 🔴 | −990% 🟢 | 17.4% 🟢 | -32.2% 🟢 | 18.1% / -31.4% |
| F:B2-70 | 14 🟢 | 19 | −803% 🟢 | 20.3% 🟢 | -28.1% 🟢 | 21.1% / -28.7% |
| F:B2-80 | 19 🟢 | 25 🔴 | −839% 🟢 | 19.3% 🟢 | -29.8% 🟢 | 18.9% / -30.5% |
| F:B2-90 | 19 🟢 | 20 🔴 | −996% 🟢 | 17.4% 🟢 | -33.3% 🟢 | 16.8% / -30.8% |

Variant definitions: O:B1-70 = ONE; skip if beta ≥ 70th pct; O:B1-80 = ONE; skip if beta ≥ 80th pct; O:B1-90 = ONE; skip if beta ≥ 90th pct; O:B2-70 = ONE; skip if corr ≥ 70th pct; O:B2-80 = ONE; skip if corr ≥ 80th pct; O:B2-90 = ONE; skip if corr ≥ 90th pct; O:C = ONE; per window best B + best round-9 variant; F:B1-70 = F04L; skip if beta ≥ 70th pct; F:B1-80 = F04L; skip if beta ≥ 80th pct; F:B1-90 = F04L; skip if beta ≥ 90th pct; F:B2-70 = F04L; skip if corr ≥ 70th pct; F:B2-80 = F04L; skip if corr ≥ 80th pct; F:B2-90 = F04L; skip if corr ≥ 90th pct; F:C = F04L; per window best B + best round-9 variant.

## 3a. Walk-forward on base ONE (picks from trades CLOSED before each test year; real fills)

| Year | Base train loss/t / net/t / WR / streak / DD | Best B | Best r9 | C | Pick | Pick train loss/t / net/t / WR / streak / DD / CAGR | Qualifying |
|---|---|---|---|---|---|---|---|
| 2008 | −3.99 / +10.82 / 67.7% / 9 / -11.1% | — | O:S2-55 | — | none → ONE | — | 0 / 6 |
| 2009 | −5.05 / +9.00 / 64.1% / 16 / -22.1% | — | O:S1-1 | — | none → ONE | — | 0 / 6 |
| 2010 | −5.39 / +8.98 / 64.2% / 16 / -21.7% | — | — | — | none → ONE | — | 0 / 6 |
| 2011 | −5.40 / +7.80 / 63.8% / 16 / -21.7% | — | — | — | none → ONE | — | 0 / 6 |
| 2012 | −5.82 / +6.36 / 60.6% / 16 / -21.7% | — | — | — | none → ONE | — | 0 / 6 |
| 2013 | −5.83 / +5.95 / 60.7% / 16 / -22.1% | — | — | — | none → ONE | — | 0 / 6 |
| 2014 | −5.64 / +5.76 / 61.2% / 16 / -22.1% | — | — | — | none → ONE | — | 0 / 6 |
| 2015 | −5.58 / +5.67 / 60.8% / 16 / -22.1% | — | — | — | none → ONE | — | 0 / 6 |
| 2016 | −5.75 / +5.04 / 59.4% / 16 / -32.5% | — | O:S2-55 | — | none → ONE | — | 0 / 6 |
| 2017 | −5.78 / +4.81 / 58.6% / 16 / -31.1% | — | — | — | none → ONE | — | 0 / 6 |
| 2018 | −5.57 / +5.00 / 59.8% / 16 / -31.1% | O:B1-80 | — | — | O:B1-80 | −5.23 / +5.34 / 61.0% / 13 / -25.1% / 18.2% | 3 / 6 |
| 2019 | −5.63 / +4.70 / 59.3% / 16 / -31.1% | O:B1-80 | — | — | O:B1-80 | −5.31 / +5.01 / 60.4% / 13 / -25.1% / 17.9% | 3 / 6 |
| 2020 | −5.66 / +4.25 / 58.8% / 16 / -31.1% | O:B1-90 | — | — | O:B1-90 | −5.55 / +4.32 / 59.0% / 15 / -30.0% / 16.4% | 3 / 6 |
| 2021 | −5.66 / +4.61 / 59.2% / 16 / -31.1% | O:B1-90 | — | — | O:B1-90 | −5.56 / +4.76 / 59.5% / 15 / -30.0% / 16.8% | 1 / 6 |
| 2022 | −5.74 / +4.79 / 59.5% / 16 / -31.1% | — | — | — | none → ONE | — | 0 / 6 |
| 2023 | −5.80 / +4.57 / 59.3% / 16 / -31.1% | O:B1-90 | — | — | O:B1-90 | −5.62 / +4.77 / 59.8% / 15 / -30.0% / 16.6% | 1 / 6 |
| 2024 | −5.63 / +5.04 / 60.4% / 23 / -31.1% | O:B1-90 | — | — | O:B1-90 | −5.45 / +5.33 / 61.0% / 19 / -30.0% / 18.5% | 1 / 6 |
| 2025 | −5.56 / +5.28 / 61.0% / 23 / -31.1% | O:B1-90 | — | — | O:B1-90 | −5.39 / +5.62 / 61.7% / 19 / -30.0% / 19.0% | 1 / 6 |
| 2026 | −5.36 / +5.45 / 61.9% / 23 / -31.1% | O:B1-90 | — | — | O:B1-90 | −5.22 / +5.80 / 62.5% / 19 / -30.0% / 19.3% | 1 / 6 |

Why B slots failed to qualify (counts per year: loss/t, net/t, total loss, WR, streak, DD, robustness): 2008 6/6/0/2/0/0/6; 2009 6/3/0/0/0/0/6; 2010 4/2/0/0/0/1/4; 2011 4/3/0/0/0/1/4; 2012 4/3/0/0/0/1/4; 2013 3/4/0/0/0/2/4; 2014 3/4/0/0/0/2/4; 2015 3/3/0/0/0/2/4; 2016 3/5/0/0/0/0/4; 2017 3/3/0/0/0/2/4; 2018 1/1/0/0/0/2/1; 2019 1/1/0/0/0/2/1; 2020 1/1/0/0/0/2/1; 2021 2/3/0/0/0/4/2; 2022 2/2/0/0/0/4/4; 2023 3/1/0/0/0/4/4; 2024 3/1/0/0/0/4/3; 2025 3/0/0/0/0/4/3; 2026 3/0/0/0/0/4/3.

### Full metrics (base ONE; PICK = walk-forward record)

#### A. Whole record 2008–2026 (gate set)

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **ONE** | **4,263** | **2,640 / 1,623** | **61.9%** | **+11.20%** | **−13.73%** | **1.19** | **+16.79%** | **−14.06%** | **3.5%** |
| PICK | 3,887 | 2,421 / 1,466 | 62.3% 🟢 | +11.35% 🟢 | −13.80% 🔴 | 1.21 🟢 | +17.07% 🟢 | −14.09% 🔴 | 3.5% |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **ONE** | **+44,336%** | **−22,814%** | **−5.35%** | **+21,522%** | **+5.05%** | **+10,531%** | **1.94** | **35.0%** |
| PICK | +41,329% 🔴 | −20,655% 🟢 | −5.31% 🟢 | +20,674% 🔴 | +5.32% 🟢 | +10,384% 🔴 | 2.00 🟢 | 34.5% 🟢 |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **ONE** | **23** | **16** | **−1,113%** | **13.5%** | **-36.4%** | **14.7% / -31.1%** |
| PICK | 19 🟢 | 18 🔴 | −916% 🟢 | 11.9% 🔴 | -37.5% 🔴 | 12.8% / -31.1% |

#### B. Opened 2020+

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **ONE** | **2,360** | **1,574 / 786** | **66.7%** | **+11.55%** | **−13.56%** | **1.27** | **+17.88%** | **−14.10%** | **3.6%** |
| PICK | 2,079 | 1,409 / 670 | 67.8% 🟢 | +11.75% 🟢 | −13.68% 🔴 | 1.29 🟢 | +18.29% 🟢 | −14.13% 🔴 | 3.6% |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **ONE** | **+28,143%** | **−11,082%** | **−4.70%** | **+17,060%** | **+7.23%** | **+9,801%** | **2.54** | **30.1%** |
| PICK | +25,769% 🔴 | −9,469% 🟢 | −4.55% 🟢 | +16,299% 🔴 | +7.84% 🟢 | +9,647% 🔴 | 2.72 🟢 | 28.9% 🟢 |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **ONE** | **23** | **12** | **−1,113%** | **29.8%** | **-18.7%** | **30.4% / -17.5%** |
| PICK | 19 🟢 | 16 🔴 | −739% 🟢 | 26.7% 🔴 | -20.1% 🔴 | 26.4% / -19.7% |

#### C. EGX30 group

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **ONE** | **1,092** | **695 / 397** | **63.6%** | **+9.95%** | **−11.52%** | **1.18** | **+13.85%** | **−11.71%** | **3.8%** |
| PICK | 918 | 592 / 326 | 64.5% 🟢 | +10.14% 🟢 | −11.54% 🔴 | 1.24 🟢 | +14.36% 🟢 | −11.62% 🟢 | 3.7% 🟢 |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **ONE** | **+9,629%** | **−4,650%** | **−4.26%** | **+4,979%** | **+4.56%** | **+2,726%** | **2.07** | **33.5%** |
| PICK | +8,502% 🔴 | −3,790% 🟢 | −4.13% 🟢 | +4,712% 🔴 | +5.13% 🟢 | +2,687% 🔴 | 2.24 🟢 | 32.4% 🟢 |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **ONE** | **12** | **8** | **−378%** | **15.6%** | **-20.1%** | **15.5% / -20.1%** |
| PICK | 9 🟢 | 8 | −284% 🟢 | 16.4% 🟢 | -20.0% 🟢 | 16.5% / -20.1% |

#### D. EGX70 sample

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **ONE** | **662** | **394 / 268** | **59.5%** | **+11.01%** | **−14.41%** | **1.34** | **+19.21%** | **−14.38%** | **3.3%** |
| PICK | 600 | 355 / 245 | 59.2% 🔴 | +10.69% 🔴 | −14.55% 🔴 | 1.33 🔴 | +19.34% 🟢 | −14.54% 🔴 | 3.5% 🔴 |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **ONE** | **+7,569%** | **−3,853%** | **−5.82%** | **+3,716%** | **+5.61%** | **+1,539%** | **1.96** | **36.9%** |
| PICK | +6,865% 🔴 | −3,561% 🟢 | −5.94% 🔴 | +3,304% 🔴 | +5.51% 🔴 | +1,354% 🔴 | 1.93 🔴 | 37.3% 🔴 |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **ONE** | **8** | **7** | **−260%** | **13.7%** | **-18.6%** | **13.6% / -18.6%** |
| PICK | 10 🔴 | 11 🔴 | −260% | 11.5% 🔴 | -18.6% | 11.6% / -18.6% |

#### E. Named six

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **ONE** | **219** | **129 / 90** | **58.9%** | **+10.02%** | **−12.32%** | **1.27** | **+15.37%** | **−12.12%** | **3.2%** |
| PICK | 176 | 108 / 68 | 61.4% 🟢 | +10.13% 🟢 | −12.32% | 1.41 🟢 | +16.56% 🟢 | −11.77% 🟢 | 3.4% 🔴 |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **ONE** | **+1,982%** | **−1,091%** | **−4.98%** | **+892%** | **+4.07%** | **+307%** | **1.82** | **37.9%** |
| PICK | +1,789% 🔴 | −800% 🟢 | −4.55% 🟢 | +989% 🟢 | +5.62% 🟢 | +452% 🟢 | 2.24 🟢 | 35.2% 🟢 |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **ONE** | **8** | **8** | **−204%** | **4.5%** | **-16.1%** | **4.5% / -16.1%** |
| PICK | 4 🟢 | 4 🟢 | −65% 🟢 | 4.8% 🟢 | -6.2% 🟢 | 4.8% / -6.2% |

#### F. Extras only

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **ONE** | **1,102** | **713 / 389** | **64.7%** | **+11.87%** | **−15.02%** | **1.15** | **+17.41%** | **−15.15%** | **3.6%** |
| PICK | 1,066 | 691 / 375 | 64.8% 🟢 | +11.91% 🟢 | −14.94% 🟢 | 1.16 🟢 | +17.38% 🔴 | −14.98% 🟢 | 3.8% 🔴 |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **ONE** | **+12,413%** | **−5,894%** | **−5.35%** | **+6,519%** | **+5.92%** | **+3,559%** | **2.11** | **32.2%** |
| PICK | +12,006% 🔴 | −5,617% 🟢 | −5.27% 🟢 | +6,389% 🔴 | +5.99% 🟢 | +3,509% 🔴 | 2.14 🟢 | 32.1% 🟢 |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **ONE** | **11** | **10** | **−498%** | **8.3%** | **-30.0%** | **9.2% / -29.9%** |
| PICK | 11 | 10 | −498% | 8.3% | -30.0% | 9.1% / -29.9% |

### Validation

- Split check (total loss / loss per trade / net per trade vs base): EGX30 −3,790% vs −4,650%, −4.13 vs −4.26, +5.13 vs +4.56 → ✅; EGX70 sample −3,561% vs −3,853%, −5.94 vs −5.82, +5.51 vs +5.61 → ❌.
- Named stocks (net per trade and total loss vs base): EFIH 5 tr −2.32 vs +0.44, loss −33 vs −69 ❌; EMFD 23 tr +0.75 vs +0.64, loss −128 vs −163 ✅; BTFH 29 tr +11.55 vs +8.42, loss −140 vs −204 ✅; MASR 39 tr +1.21 vs +0.33, loss −210 vs −254 ✅; ABUK 48 tr +5.80 vs +4.93, loss −158 vs −185 ✅; TMGH 32 tr +10.09 vs +6.62, loss −132 vs −215 ✅. Improved 5/6; other stocks' net +19,686% vs +20,630% ❌ → ❌.
- Random entry, same stocks (20 seeds, each year's pick exits): mean 2,871 trades, WR 57.3%, net/trade +3.34%, sized 8.29% / -41.7% (CAGR range 4.84…12.53%) vs PICK shuffle-mean 11.89%, net/trade +5.32% → needs ≥ 9.29% and > +3.34%: ✅.
- Equal-count top-trade removal (k = 214): sized CAGR PICK 12.80% vs base 14.73% → after removal 3.68% vs 5.35%: **not flipped** (margin 1.67).
- Tie-order shuffle (20 seeds): PICK sized CAGR 9.9…13.7% (mean 11.89), DD -40.9…-33.1% (mean -37.48); base CAGR 11.3…15.1% (mean 13.52), DD -40.5…-29.0% (mean -36.40).

### Gate (base ONE)

| G1 total loss & loss/trade lower | G2 net/trade higher | G3 WR rule | G4 streak ≤ base | G5 sized CAGR ↑, DD not deeper | G6 EGX30 & EGX70 sample | G7 named ≥4/6, others ok | G8 controls | Verdict |
|---|---|---|---|---|---|---|---|---|
| ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ✅ | **FAIL** |

Gate inputs: total loss −20,655% vs −22,814%; loss/trade −5.314 vs −5.352; net/trade +5.319 vs +5.049; WR 62.28% vs 61.93%; exit-order streak 19 vs 23; sized CAGR (shuffle mean) 11.89% vs 13.52%; sized DD -37.48% vs -36.40%.

Longest exit-order losing run: PICK 19 (entries 2022-12-20 → 2023-03-08); base 23 (entries 2022-12-20 → 2023-03-08).

## 3b. Walk-forward on base F04L (picks from trades CLOSED before each test year; real fills)

| Year | Base train loss/t / net/t / WR / streak / DD | Best B | Best r9 | C | Pick | Pick train loss/t / net/t / WR / streak / DD / CAGR | Qualifying |
|---|---|---|---|---|---|---|---|
| 2008 | −5.14 / +25.09 / 54.3% / 9 / -12.5% | — | F:S1-1 | — | none → F04L | — | 0 / 6 |
| 2009 | −6.32 / +22.47 / 51.9% / 16 / -25.7% | — | F:S2-55 | — | none → F04L | — | 0 / 6 |
| 2010 | −6.40 / +20.03 / 54.0% / 22 / -26.8% | — | F:S2-55 | — | none → F04L | — | 0 / 6 |
| 2011 | −6.49 / +16.83 / 52.9% / 22 / -26.8% | — | F:S2-55 | — | none → F04L | — | 0 / 6 |
| 2012 | −6.79 / +14.38 / 50.8% / 22 / -26.8% | — | F:S3-33.3 | — | none → F04L | — | 0 / 6 |
| 2013 | −6.73 / +12.72 / 50.1% / 22 / -26.8% | — | F:S2-55 | — | none → F04L | — | 0 / 6 |
| 2014 | −6.64 / +11.85 / 49.9% / 22 / -26.8% | — | F:S2-55 | — | none → F04L | — | 0 / 6 |
| 2015 | −6.39 / +11.87 / 50.6% / 22 / -26.8% | — | F:S2-55 | — | none → F04L | — | 0 / 6 |
| 2016 | −6.54 / +10.79 / 49.7% / 22 / -26.8% | — | F:S3-33.3 | — | none → F04L | — | 0 / 6 |
| 2017 | −6.63 / +9.48 / 48.3% / 23 / -31.6% | — | — | — | none → F04L | — | 0 / 6 |
| 2018 | −6.43 / +9.64 / 48.9% / 23 / -31.2% | — | — | — | none → F04L | — | 0 / 6 |
| 2019 | −6.42 / +9.55 / 49.0% / 23 / -31.2% | — | — | — | none → F04L | — | 0 / 6 |
| 2020 | −6.45 / +8.58 / 48.5% / 23 / -31.2% | — | — | — | none → F04L | — | 0 / 6 |
| 2021 | −6.48 / +8.70 / 48.6% / 23 / -31.3% | — | — | — | none → F04L | — | 0 / 6 |
| 2022 | −6.43 / +9.21 / 49.5% / 23 / -31.3% | — | — | — | none → F04L | — | 0 / 6 |
| 2023 | −6.58 / +8.48 / 49.0% / 23 / -31.3% | — | — | — | none → F04L | — | 0 / 6 |
| 2024 | −6.42 / +8.82 / 50.0% / 23 / -31.3% | — | — | — | none → F04L | — | 0 / 6 |
| 2025 | −6.26 / +10.26 / 51.2% / 23 / -31.3% | — | — | — | none → F04L | — | 0 / 6 |
| 2026 | −6.11 / +10.07 / 51.4% / 23 / -31.3% | — | — | — | none → F04L | — | 0 / 6 |

Why B slots failed to qualify (counts per year: loss/t, net/t, total loss, WR, streak, DD, robustness): 2008 6/2/0/6/0/0/6; 2009 6/2/0/6/0/0/6; 2010 4/2/0/6/0/0/4; 2011 4/3/0/6/0/0/4; 2012 3/2/0/4/0/0/4; 2013 3/3/0/4/0/0/4; 2014 3/3/0/4/0/0/4; 2015 3/3/0/4/0/0/4; 2016 3/3/0/4/0/0/4; 2017 3/3/0/4/0/3/4; 2018 3/3/0/2/0/2/4; 2019 3/2/0/2/0/2/4; 2020 3/2/0/3/0/3/4; 2021 3/2/0/3/0/3/4; 2022 3/1/0/4/0/3/4; 2023 3/1/0/2/0/3/4; 2024 3/2/0/3/0/3/4; 2025 3/0/0/3/0/3/3; 2026 3/0/0/1/0/3/3.

### Full metrics (base F04L; PICK = walk-forward record)

#### A. Whole record 2008–2026 (gate set)

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **F04L** | **3,560** | **1,843 / 1,717** | **51.8%** | **+16.03%** | **−12.57%** | **2.28** | **+28.37%** | **−12.46%** | **3.5%** |
| PICK | 3,560 | 1,843 / 1,717 | 51.8% | +16.03% | −12.57% | 2.28 | +28.37% | −12.46% | 3.5% |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **F04L** | **+52,290%** | **−21,390%** | **−6.01%** | **+30,900%** | **+8.68%** | **+15,846%** | **2.44** | **35.8%** |
| PICK | +52,290% | −21,390% | −6.01% | +30,900% | +8.68% | +15,846% | 2.44 | 35.8% |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **F04L** | **23** | **19** | **−1,130%** | **16.1%** | **-34.4%** | **15.8% / -31.3%** |
| PICK | 23 | 19 | −1,130% | 16.3% 🟢 | -34.8% 🔴 | 15.8% / -31.3% |

#### B. Opened 2020+

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **F04L** | **1,908** | **1,076 / 832** | **56.4%** | **+17.96%** | **−12.01%** | **2.68** | **+32.36%** | **−12.08%** | **2.9%** |
| PICK | 1,908 | 1,076 / 832 | 56.4% | +17.96% | −12.01% | 2.68 | +32.36% | −12.08% | 2.9% |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **F04L** | **+34,817%** | **−10,054%** | **−5.27%** | **+24,762%** | **+12.98%** | **+14,432%** | **3.46** | **30.2%** |
| PICK | +34,817% | −10,054% | −5.27% | +24,762% | +12.98% | +14,432% | 3.46 | 30.2% |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **F04L** | **21** | **14** | **−1,012%** | **32.3%** | **-20.4%** | **33.8% / -18.6%** |
| PICK | 21 | 14 | −1,012% | 32.2% 🔴 | -20.9% 🔴 | 33.8% / -18.6% |

#### C. EGX30 group

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **F04L** | **917** | **496 / 421** | **54.1%** | **+12.75%** | **−10.86%** | **2.25** | **+23.95%** | **−10.64%** | **4.4%** |
| PICK | 917 | 496 / 421 | 54.1% | +12.75% | −10.86% | 2.25 | +23.95% | −10.64% | 4.4% |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **F04L** | **+11,879%** | **−4,480%** | **−4.89%** | **+7,399%** | **+8.07%** | **+4,000%** | **2.65** | **34.7%** |
| PICK | +11,879% | −4,480% | −4.89% | +7,399% | +8.07% | +4,000% | 2.65 | 34.7% |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **F04L** | **13** | **18** | **−450%** | **17.2%** | **-30.3%** | **17.7% / -29.4%** |
| PICK | 13 | 18 | −450% | 17.1% 🔴 | -30.3% | 17.7% / -29.4% |

#### D. EGX70 sample

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **F04L** | **559** | **278 / 281** | **49.7%** | **+17.11%** | **−12.69%** | **2.63** | **+33.34%** | **−12.68%** | **3.4%** |
| PICK | 559 | 278 / 281 | 49.7% | +17.11% | −12.69% | 2.63 | +33.34% | −12.68% | 3.4% |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **F04L** | **+9,269%** | **−3,563%** | **−6.37%** | **+5,706%** | **+10.21%** | **+2,643%** | **2.60** | **37.0%** |
| PICK | +9,269% | −3,563% | −6.37% | +5,706% | +10.21% | +2,643% | 2.60 | 37.0% |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **F04L** | **9** | **9** | **−372%** | **18.3%** | **-22.7%** | **17.6% / -22.7%** |
| PICK | 9 | 9 | −372% | 18.1% 🔴 | -22.7% | 17.6% / -22.7% |

#### E. Named six

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **F04L** | **185** | **92 / 93** | **49.7%** | **+10.73%** | **−11.89%** | **2.44** | **+28.33%** | **−11.63%** | **3.8%** |
| PICK | 185 | 92 / 93 | 49.7% | +10.73% | −11.89% | 2.44 | +28.33% | −11.63% | 3.8% |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **F04L** | **+2,606%** | **−1,082%** | **−5.85%** | **+1,524%** | **+8.24%** | **+431%** | **2.41** | **38.9%** |
| PICK | +2,606% | −1,082% | −5.85% | +1,524% | +8.24% | +431% | 2.41 | 38.9% |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **F04L** | **8** | **8** | **−258%** | **7.6%** | **-19.7%** | **7.6% / -19.7%** |
| PICK | 8 | 8 | −258% | 7.6% | -19.7% | 7.6% / -19.7% |

#### F. Extras only

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **F04L** | **894** | **473 / 421** | **52.9%** | **+17.42%** | **−13.26%** | **2.20** | **+29.10%** | **−13.20%** | **2.7%** |
| PICK | 894 | 473 / 421 | 52.9% | +17.42% | −13.26% | 2.20 | +29.10% | −13.20% | 2.7% |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **F04L** | **+13,763%** | **−5,557%** | **−6.22%** | **+8,206%** | **+9.18%** | **+4,478%** | **2.48** | **33.0%** |
| PICK | +13,763% | −5,557% | −6.22% | +8,206% | +9.18% | +4,478% | 2.48 | 33.0% |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **F04L** | **13** | **12** | **−556%** | **14.6%** | **-33.8%** | **14.6% / -33.8%** |
| PICK | 13 | 12 | −556% | 14.7% 🟢 | -33.8% | 14.6% / -33.8% |

### Validation

- Split check (total loss / loss per trade / net per trade vs base): EGX30 −4,480% vs −4,480%, −4.89 vs −4.89, +8.07 vs +8.07 → ❌; EGX70 sample −3,563% vs −3,563%, −6.37 vs −6.37, +10.21 vs +10.21 → ✅.
- Named stocks (net per trade and total loss vs base): EFIH 11 tr +4.82 vs +4.82, loss −40 vs −40 ❌; EMFD 25 tr −0.43 vs −0.43, loss −152 vs −152 ❌; BTFH 34 tr +6.25 vs +6.25, loss −296 vs −296 ❌; MASR 38 tr +0.86 vs +0.86, loss −223 vs −223 ❌; ABUK 43 tr +7.95 vs +7.95, loss −205 vs −205 ❌; TMGH 34 tr +26.32 vs +26.32, loss −166 vs −166 ❌. Improved 0/6; other stocks' net +29,375% vs +29,375% ❌ → ❌.
- Random entry, same stocks (20 seeds, each year's pick exits): mean 2,508 trades, WR 50.0%, net/trade +6.52%, sized 11.12% / -43.1% (CAGR range 6.76…17.86%) vs PICK shuffle-mean 16.27%, net/trade +8.68% → needs ≥ 12.12% and > +6.52%: ✅.
- Equal-count top-trade removal (k = 178): sized CAGR PICK 15.76% vs base 15.76% → after removal 6.63% vs 6.63%: **not flipped** (margin 0.00).
- Tie-order shuffle (20 seeds): PICK sized CAGR 13.7…18.1% (mean 16.27), DD -39.1…-30.6% (mean -34.76); base CAGR 14.2…18.2% (mean 16.11), DD -37.2…-31.2% (mean -34.41).

### Gate (base F04L)

| G1 total loss & loss/trade lower | G2 net/trade higher | G3 WR rule | G4 streak ≤ base | G5 sized CAGR ↑, DD not deeper | G6 EGX30 & EGX70 sample | G7 named ≥4/6, others ok | G8 controls | Verdict |
|---|---|---|---|---|---|---|---|---|
| ✅ | ❌ | ✅ | ✅ | ❌ | ❌ | ❌ | ✅ | **FAIL** |

Gate inputs: total loss −21,390% vs −21,390%; loss/trade −6.008 vs −6.008; net/trade +8.680 vs +8.680; WR 51.77% vs 51.77%; exit-order streak 23 vs 23; sized CAGR (shuffle mean) 16.27% vs 16.11%; sized DD -34.76% vs -34.41%.

Longest exit-order losing run: PICK 23 (entries 2016-02-16 → 2016-06-21); base 23 (entries 2016-02-16 → 2016-06-21).

<!-- run time 308 s -->
