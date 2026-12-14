<!-- r12-one-loss.mjs --step wf | 101 EGX100 + 96 OPEN extra stocks | dropped: none -->

## 1. Parity and baseline reproduction

- Parity: r12 engine at the base setting (ONE knobs) 4,760 trades vs round-6 run6(ONE_M, 'r6') 4,760 trades (EGX100 + 96 OPEN extras, all years): 0 differ: **identical**.
- Published (rounds 6–11, 2008–2026 record, real fills): ONE 4,263 trades, net +21,522%, total loss −22,814%, sized 14.7% / −31.1% (alphabetical ties); round-11 shuffle mean 13.38% / −36.71%, entry-order streak 16.
- Here: ONE 4,264 trades, WR 61.9%, net +21,507%, total loss −22,829%, entry-order streak 16, exit-order streak 23, sized (eqSim12) 14.65% / -31.08% vs rd-audit eqSim 14.65% / -31.08% (alphabetical ties; must be equal), shuffle mean 13.38% / -36.71%.

## 2. Walk-forward picks (each from trades CLOSED before the test year; real fills; combined universe; sized = eqSim12 shuffle mean of 20 tie orders, from 2001)

| Test year | ONE train WR / med win / streak / loss / loss per trade / DD / CAGR | Family bests (A B C D E) | Pick (slot → model) | Pick train WR / med win / streak / loss / loss per trade / DD / CAGR | Qualifying slots |
|---|---|---|---|---|---|
| 2008 | 67.7% / +14.76% / 8 / −1,891% / −3.99% / -11.1% / 30.5% | — — — — — | forced → ONE (rule would pick ONE) | — | 0 / 27 |
| 2009 | 64.1% / +14.81% / 16 / −3,071% / −5.05% / -25.1% / 23.7% | — — — — — | none qualifies → ONE | — | 0 / 27 |
| 2010 | 64.2% / +15.55% / 14 / −4,236% / −5.39% / -25.1% / 24.8% | — — — — — | none qualifies → ONE | — | 0 / 27 |
| 2011 | 63.8% / +14.07% / 14 / −4,974% / −5.40% / -24.9% / 23.5% | — — — — — | none qualifies → ONE | — | 0 / 27 |
| 2012 | 60.6% / +13.26% / 14 / −5,920% / −5.82% / -24.3% / 18.9% | — — — — — | none qualifies → ONE | — | 0 / 27 |
| 2013 | 60.7% / +12.98% / 14 / −6,705% / −5.83% / -25.5% / 17.7% | — — — — — | none qualifies → ONE | — | 0 / 27 |
| 2014 | 61.2% / +12.30% / 14 / −7,142% / −5.64% / -25.2% / 16.6% | — — — — — | none qualifies → ONE | — | 0 / 27 |
| 2015 | 60.8% / +12.11% / 14 / −8,348% / −5.58% / -26.0% / 15.6% | — — — — — | none qualifies → ONE | — | 0 / 27 |
| 2016 | 59.4% / +11.74% / 14 / −9,084% / −5.75% / -37.1% / 12.3% | — — — — — | none qualifies → ONE | — | 0 / 27 |
| 2017 | 58.6% / +11.76% / 14 / −10,085% / −5.78% / -34.9% / 14.1% | — — — — — | none qualifies → ONE | — | 0 / 27 |
| 2018 | 59.8% / +11.67% / 14 / −11,258% / −5.57% / -36.0% / 15.7% | — — — — — | none qualifies → ONE | — | 0 / 27 |
| 2019 | 59.3% / +11.54% / 16 / −12,424% / −5.63% / -36.3% / 14.8% | — — — — — | none qualifies → ONE | — | 0 / 27 |
| 2020 | 58.8% / +11.07% / 16 / −13,446% / −5.66% / -35.7% / 13.8% | — — — — — | none qualifies → ONE | — | 0 / 27 |
| 2021 | 59.2% / +11.20% / 16 / −14,767% / −5.66% / -37.7% / 13.2% | — — — — — | none qualifies → ONE | — | 0 / 27 |
| 2022 | 59.5% / +11.29% / 16 / −16,535% / −5.74% / -35.6% / 14.7% | — — — — — | none qualifies → ONE | — | 0 / 27 |
| 2023 | 59.3% / +11.37% / 16 / −18,117% / −5.80% / -35.7% / 15.0% | — — — — — | none qualifies → ONE | — | 0 / 27 |
| 2024 | 60.4% / +11.53% / 16 / −19,718% / −5.63% / -38.3% / 16.1% | — — — — — | none qualifies → ONE | — | 0 / 27 |
| 2025 | 61.0% / +11.57% / 16 / −21,549% / −5.56% / -36.5% / 16.7% | — — — — — | none qualifies → ONE | — | 0 / 27 |
| 2026 | 61.9% / +11.51% / 16 / −22,986% / −5.36% / -36.5% / 18.0% | — — — — — | none qualifies → ONE | — | 0 / 27 |

Fallback years (→ ONE): 19 of 19 (2008 forced, 2009, 2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026).

Why the fixed slots fail per year (count of fixed slots missing each rule: WR, medWin, streak, loss, lossPT, DD, net, CAGR, nb): 2008 23/18/7/1/2/8/26/26/27; 2009 23/19/5/0/3/3/25/21/21; 2010 23/19/5/0/3/7/27/21/21; 2011 23/19/5/0/3/7/27/21/21; 2012 23/19/10/0/3/11/24/21/21; 2013 23/19/10/0/1/13/23/20/21; 2014 23/19/10/0/1/14/25/19/18; 2015 23/19/12/0/0/13/27/19/18; 2016 23/19/12/0/0/0/25/18/18; 2017 23/19/12/0/2/2/23/21/21; 2018 23/19/12/0/3/1/25/21/21; 2019 23/19/11/0/3/0/25/21/21; 2020 23/19/12/0/3/1/25/21/21; 2021 23/19/12/0/3/0/27/21/21; 2022 23/19/12/0/3/3/27/22/23; 2023 23/19/12/0/3/2/27/23/24; 2024 23/19/12/0/4/0/27/23/24; 2025 23/19/12/0/4/0/27/22/23; 2026 23/19/12/0/5/1/27/24/27 (of 27).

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
| 2015 | −15.4% / -27.6% | −15.4% / -27.7% | ✅ | 96 / 30.2% | 96 / 30.2% / −573% | ONE |
| 2016 | +33.6% / -13.5% | +33.6% / -13.5% | ✅ | 190 / 54.2% | 190 / 54.2% / +814% | ONE |
| 2017 | +64.1% / -4.5% | +64.1% / -4.8% | ✅ | 270 / 71.1% | 270 / 71.1% / +1,751% | ONE |
| 2018 | −7.5% / -20.0% | −7.5% / -19.1% | ✅ | 167 / 52.1% | 167 / 52.1% / +55% | ONE |
| 2019 | −5.6% / -16.4% | −5.6% / -16.7% | ✅ | 168 / 47.0% | 168 / 47.0% / −497% | ONE |
| 2020 | +3.6% / -13.2% | +3.6% / -12.4% | ✅ | 237 / 66.7% | 237 / 66.7% / +2,478% | ONE |
| 2021 | +22.6% / -9.7% | +22.6% / -9.6% | ✅ | 284 / 57.4% | 284 / 57.4% / +1,081% | ONE |
| 2022 | +22.1% / -19.7% | +22.1% / -18.9% | ✅ | 259 / 64.9% | 259 / 64.9% / +1,640% | ONE |
| 2023 | +51.0% / -11.9% | +51.0% / -11.4% | ✅ | 371 / 69.8% | 371 / 69.8% / +3,473% | ONE |
| 2024 | +37.5% / -7.4% | +37.5% / -8.1% | ✅ | 365 / 64.7% | 365 / 64.7% / +1,973% | ONE |
| 2025 | +49.1% / -4.5% | +49.1% / -4.4% | ✅ | 456 / 69.1% | 456 / 69.1% / +3,192% | ONE |
| 2026 | +25.9% / -17.8% | +25.9% / -17.2% | ✅ | 389 / 70.7% | 389 / 70.7% / +3,208% | ONE |

## 4. Full metrics (ONE = One Position record; PICK = walk-forward record; F-04L = reference row, no selection)

### A. Whole record, 2008–2026 (the gate set)

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **ONE** | **4,264** | **2,640 / 1,624** | **61.9%** | **+11.20%** | **−13.73%** | **1.19** | **+16.79%** | **−14.06%** | **3.5%** |
| PICK | 4,264 | 2,640 / 1,624 | 61.9% | +11.20% | −13.73% | 1.19 | +16.79% | −14.06% | 3.5% |
| F-04L | 3,561 | 1,843 / 1,718 | 51.8% 🔴 | +16.03% 🟢 | −12.57% 🟢 | 2.28 🟢 | +28.37% 🟢 | −12.46% 🟢 | 3.5% |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **ONE** | **+44,336%** | **−22,829%** | **−5.35%** | **+21,507%** | **+5.04%** | **+10,516%** | **1.94** | **35.0%** |
| PICK | +44,336% | −22,829% | −5.35% | +21,507% | +5.04% | +10,516% | 1.94 | 35.0% |
| F-04L | +52,290% 🟢 | −21,405% 🟢 | −6.01% 🔴 | +30,885% 🟢 | +8.67% 🟢 | +15,831% 🟢 | 2.44 🟢 | 35.8% 🔴 |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **ONE** | **23** | **16** | **−1,113%** | **13.4%** | **-36.7%** | **14.6% / -31.1%** |
| PICK | 23 | 16 | −1,113% | 13.2% 🔴 | -37.2% 🔴 | 14.6% / -31.1% |
| F-04L | 23 | 19 🔴 | −1,130% 🔴 | 16.2% 🟢 | -34.8% 🟢 | 15.7% / -31.3% |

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
| PICK | 16 | 16 | −916% | 4.3% 🔴 | -37.2% 🟢 | 6.1% / -31.1% |
| F-04L | 23 🔴 | 19 🔴 | −1,130% 🔴 | 8.5% 🟢 | -33.8% 🟢 | 7.4% / -31.2% |

### C. Opened 2020 or later

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **ONE** | **2,361** | **1,574 / 787** | **66.7%** | **+11.55%** | **−13.57%** | **1.27** | **+17.88%** | **−14.10%** | **3.6%** |
| PICK | 2,361 | 1,574 / 787 | 66.7% | +11.55% | −13.57% | 1.27 | +17.88% | −14.10% | 3.6% |
| F-04L | 1,909 | 1,076 / 833 | 56.4% 🔴 | +17.96% 🟢 | −12.04% 🟢 | 2.68 🟢 | +32.36% 🟢 | −12.09% 🟢 | 2.9% 🟢 |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **ONE** | **+28,143%** | **−11,097%** | **−4.70%** | **+17,045%** | **+7.22%** | **+9,785%** | **2.54** | **30.2%** |
| PICK | +28,143% | −11,097% | −4.70% | +17,045% | +7.22% | +9,785% | 2.54 | 30.2% |
| F-04L | +34,817% 🟢 | −10,070% 🟢 | −5.27% 🔴 | +24,747% 🟢 | +12.96% 🟢 | +14,417% 🟢 | 3.46 🟢 | 30.3% 🔴 |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **ONE** | **23** | **12** | **−1,113%** | **29.2%** | **-18.3%** | **30.1% / -17.5%** |
| PICK | 23 | 12 | −1,113% | 30.9% 🟢 | -18.5% 🔴 | 30.1% / -17.5% |
| F-04L | 21 🟢 | 14 🔴 | −1,012% 🟢 | 32.0% 🟢 | -21.0% 🔴 | 33.5% / -18.6% |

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
| PICK | 11 | 10 | −498% | 8.4% 🟢 | -30.0% | 9.2% / -29.9% |
| F-04L | 13 🔴 | 12 🔴 | −556% 🔴 | 14.7% 🟢 | -33.8% 🔴 | 14.6% / -33.8% |

### E. EGX100 only

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **ONE** | **3,162** | **1,927 / 1,235** | **60.9%** | **+10.82%** | **−13.43%** | **1.21** | **+16.57%** | **−13.71%** | **3.5%** |
| PICK | 3,162 | 1,927 / 1,235 | 60.9% | +10.82% | −13.43% | 1.21 | +16.57% | −13.71% | 3.5% |
| F-04L | 2,667 | 1,370 / 1,297 | 51.4% 🔴 | +15.46% 🟢 | −12.29% 🟢 | 2.30 🟢 | +28.12% 🟢 | −12.22% 🟢 | 3.8% 🔴 |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **ONE** | **+31,923%** | **−16,935%** | **−5.36%** | **+14,988%** | **+4.74%** | **+6,935%** | **1.89** | **36.0%** |
| PICK | +31,923% | −16,935% | −5.36% | +14,988% | +4.74% | +6,935% | 1.89 | 36.0% |
| F-04L | +38,526% 🟢 | −15,848% 🟢 | −5.94% 🔴 | +22,678% 🟢 | +8.50% 🟢 | +11,359% 🟢 | 2.43 🟢 | 36.8% 🔴 |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **ONE** | **24** | **14** | **−987%** | **14.9%** | **-30.5%** | **14.2% / -26.1%** |
| PICK | 24 | 14 | −987% | 15.0% 🟢 | -28.2% 🟢 | 14.2% / -26.1% |
| F-04L | 21 🟢 | 21 🔴 | −1,088% 🔴 | 17.4% 🟢 | -34.3% 🔴 | 17.3% / -34.4% |

## 5. Controls

- (a) Random entries (same stock-years as the record, 20 seeds 12001–12020), the same random bars run with the record's mechanisms (each year's pick) and with ONE's exits: mechanisms 3,153 trades, WR 62.2%, net/trade +5.27%, loss/trade −5.77%, total loss −18,187%, sized 12.23% / -36.6%; ONE's exits 3,153 trades, WR 62.2%, net/trade +5.27%, loss/trade −5.77%, total loss −18,187%, sized 12.23% / -36.6%. Real signals: PICK net/trade +5.04% vs ONE +5.04%; loss/trade −5.35% vs −5.35%. (Information.)
- (b) Equal-count top-trade removal (k = 214 best trades by pnl from each): PICK net +6,903% vs ONE +6,903%, w/o top 5% +2,721% vs +2,721%, total loss −22,829% vs −22,829%, loss/trade −5.637 vs −5.637, avg loser −14.057 vs −14.057: gate 1 ❌, gate 2 ❌.
- (c) Double costs (0.60% commission, 2× slippage, same picks): ONE 4,264 trades, WR 61.0%, net +18,663%, total loss −23,816%, sized 10.10% / -41.8%; PICK 4,264 trades, WR 61.0%, net +18,663%, total loss −23,816%, sized 9.89% / -42.1%. Items 1–5 at double costs: g1 ✅, g2 ✅, g3 ❌, g4 ✅, g5 ❌ (years ok 19/19).
- (d) Opened before 2020: total loss −11,731% vs −11,731%, loss/trade −6.165 vs −6.165, avg loser −14.016 vs −14.016, WR 56.02% vs 56.02% → ✅; 2020+: total loss −11,097% vs −11,097%, loss/trade −4.700 vs −4.700, avg loser −14.101 vs −14.101, WR 66.67% vs 66.67% → ❌.
- Tie-order shuffle (20 seeds): PICK sized CAGR 11.5…16.0% (mean 13.17), DD -40.9…-32.2% (mean -37.20); ONE CAGR 11.3…16.0% (mean 13.38), DD -42.0…-30.5% (mean -36.71).

## 6. Plateau: each picked model and its sweep neighbours on the whole record (information; selection used only the training windows)

No year picked a variant; nothing to show.

## 7. Gate (PICK record vs ONE record, real fills, 2008–2026)

| 1 net, w/o top 5% ↑ | 2 loss, loss/t, avg loser ↓ | 3 sized DD > ONE+3, ≥15/19 yrs | 4 WR, streaks, med win | 5 sized CAGR ≥ | 6 controls (b)+(d) | 7 robust | Years ok | DD | Verdict |
|---|---|---|---|---|---|---|---|---|---|
| ❌ | ❌ | ❌ | ✅ | ❌ | ❌ | ✅ | 19/19 | tie (inside ±3 pt noise) | **FAIL** |

Gate inputs: net +21,507% vs +21,507%; net w/o top 5% +10,516% vs +10,516%; total loss −22,829% vs −22,829%; loss/trade −5.354 vs −5.354; avg loser −14.057 vs −14.057; sized DD -37.20% vs -36.71% (pass needs > -33.71%); summed-% DD −1,113% vs −1,113%; years ok 19/19; WR 61.91% vs 61.91%; entry-order streak 16 vs 16; exit-order streak 23 vs 23; median win +11.20% vs +11.20% (floor +10.70%); sized CAGR 13.17% vs 13.38%; picked years without passing neighbours 0.

Longest losing run: entry order PICK 16 (2018-04-24 → 2018-06-24), ONE 16 (2018-04-24 → 2018-06-24); exit order PICK 23 (entries 2022-12-20 → 2023-03-08), ONE 23 (entries 2022-12-20 → 2023-03-08).

Record exit reasons: Target, then Trail 2642; Stop 1493; Time 81; Target, then Time 29; Target, then Stop 19.

Concrete models simulated (distinct knob sets, real fills): 28.

## 8. Every C2 combination built inside a training window, on the whole record (hindsight, information; the selection never read these rows)

None: fewer than two families qualified in every training window, so no C2 slot was built.

<!-- run time 135 s -->
