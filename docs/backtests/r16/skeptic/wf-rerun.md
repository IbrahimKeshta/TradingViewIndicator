<!-- r16-slot-priority.mjs --step wf | 101 EGX100 + 96 OPEN extra stocks | last EGX30 bar 2026-12-16 -->

## 1. Parity and baseline reproduction

- Parity: the candidate set (r15 engine at the base setting) 4,764 trades vs round-6 run6(ONE_M, 'r6') 4,764 trades (EGX100 + 96 OPEN extras, all years): 0 differ: **identical**.
- B-RND book at 10 slots vs eqSim12 (same tie draws rng(9000+s), s = 1..20): max |difference| over CAGR / DD / final / taken = 1.42e-14; alphabetical ties 1.07e-14 (book 14.5484% / -31.0816%, 1039 taken). B-RND 10 slots: CAGR mean 13.18% (min 11.64, max 16.78), DD mean -35.72%, taken 1048.7 of 4,268 (24.6%). shuf12 (rounds 12–15 function): 13.18% / -35.72%.
- B-RND book at 8 slots vs eqSim12 (same tie draws rng(9000+s), s = 1..20): max |difference| over CAGR / DD / final / taken = 2.84e-14; alphabetical ties 0.00e+0 (book 12.3082% / -33.0450%, 847 taken). B-RND 8 slots: CAGR mean 10.66% (min 8.34, max 12.76), DD mean -32.81%, taken 860.0 of 4,268 (20.2%).
- Published (round 15, data to 2026-12-16): ONE 4,268 record trades; 10-slot sized shuffle mean 13.18% / −35.72%; the book takes 1,049 (24.6%).

## 2. Walk-forward picks (each from the 2001-start 8-slot book's trades CLOSED before the test year; mean of 20 tie orders)

| Test year | K1 order | B-RND train: taken / WR / med win / loss/t / avg loser / streak / DD / CAGR mean (max) | Pick | Pick train: same | Qualifying |
|---|---|---|---|---|---|
| 2008 | BO>TR>PB | 204 / 64.7% / +14.48% / −4.41% / −12.49% / 4.0 / -13.1% / 25.26% (27.11) | forced → B-RND (rule would pick B-RND) | — | 0 / 24 |
| 2009 | BO>PB>TR | 254 / 60.7% / +14.69% / −5.60% / −14.25% / 11.0 / -21.0% / 20.20% (21.74) | none qualifies → B-RND | — | 0 / 24 |
| 2010 | BO>PB>TR | 292 / 62.2% / +14.78% / −5.54% / −14.66% / 9.5 / -23.2% / 19.93% (21.10) | none qualifies → B-RND | — | 0 / 24 |
| 2011 | BO>TR>PB | 327 / 62.2% / +13.86% / −5.47% / −14.50% / 9.5 / -23.2% / 18.69% (20.06) | none qualifies → B-RND | — | 0 / 24 |
| 2012 | BO>TR>PB | 361 / 59.3% / +13.32% / −6.01% / −14.77% / 9.5 / -23.3% / 14.87% (16.35) | none qualifies → B-RND | — | 0 / 24 |
| 2013 | BO>TR>PB | 393 / 58.6% / +12.93% / −6.13% / −14.80% / 9.5 / -23.7% / 14.39% (15.74) | none qualifies → B-RND | — | 0 / 24 |
| 2014 | BO>TR>PB | 424 / 59.3% / +12.07% / −5.97% / −14.68% / 9.5 / -23.7% / 13.82% (15.42) | none qualifies → B-RND | — | 0 / 24 |
| 2015 | BO>TR>PB | 471 / 59.1% / +12.00% / −6.02% / −14.72% / 9.5 / -23.7% / 13.15% (14.40) | none qualifies → B-RND | — | 0 / 24 |
| 2016 | BO>TR>PB | 513 / 56.8% / +11.67% / −6.29% / −14.57% / 10.8 / -32.4% / 10.32% (11.33) | none qualifies → B-RND | — | 0 / 24 |
| 2017 | BO>TR>PB | 565 / 56.7% / +11.50% / −6.17% / −14.26% / 11.5 / -33.3% / 11.14% (12.16) | none qualifies → B-RND | — | 0 / 24 |
| 2018 | BO>TR>PB | 616 / 58.4% / +11.70% / −5.89% / −14.17% / 11.5 / -33.3% / 13.59% (14.57) | none qualifies → B-RND | — | 0 / 24 |
| 2019 | BO>TR>PB | 661 / 57.7% / +11.57% / −5.97% / −14.12% / 12.1 / -33.3% / 12.79% (13.73) | none qualifies → B-RND | — | 0 / 24 |
| 2020 | BO>TR>PB | 711 / 57.4% / +11.14% / −5.97% / −14.02% / 12.1 / -33.3% / 11.72% (12.54) | S40 | 731 / 57.6% / +10.64% / −5.54% / −13.08% / 12.0 / -21.2% / 13.47% (13.57) | 1 / 24 |
| 2021 | BO>TR>PB | 765 / 57.5% / +11.26% / −5.99% / −14.09% / 12.1 / -33.5% / 11.30% (12.18) | none qualifies → B-RND | — | 0 / 24 |
| 2022 | BO>TR>PB | 806 / 58.1% / +11.35% / −5.97% / −14.27% / 12.1 / -33.5% / 12.21% (13.51) | none qualifies → B-RND | — | 0 / 24 |
| 2023 | BO>TR>PB | 860 / 58.1% / +11.51% / −6.03% / −14.38% / 12.2 / -33.5% / 12.29% (13.59) | none qualifies → B-RND | — | 0 / 24 |
| 2024 | BO>TR>PB | 908 / 58.9% / +11.69% / −5.88% / −14.32% / 12.2 / -33.5% / 13.52% (15.00) | none qualifies → B-RND | — | 0 / 24 |
| 2025 | BO>TR>PB | 955 / 59.4% / +11.76% / −5.85% / −14.41% / 12.2 / -33.5% / 13.96% (15.12) | none qualifies → B-RND | — | 0 / 24 |
| 2026 | BO>TR>PB | 1002 / 60.3% / +11.81% / −5.72% / −14.38% / 12.2 / -33.5% / 14.83% (16.53) | none qualifies → B-RND | — | 0 / 24 |

Fallback years (→ B-RND): 18 of 19 (2008 forced, 2009, 2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2021, 2022, 2023, 2024, 2025, 2026).

Slots missing each rule per year (CAGRmax / DD / WR / lossPT / avgLoss / medWin / streak / CAGRmean / nb, of 24): 2008 22/5/5/8/10/16/9/17/22; 2009 22/12/4/4/12/17/12/15/22; 2010 21/12/4/10/15/15/13/15/22; 2011 22/11/5/9/15/16/13/13/20; 2012 22/13/6/9/14/16/14/15/21; 2013 22/15/5/8/13/15/14/15/21; 2014 22/15/8/9/11/11/14/17/21; 2015 22/15/7/9/9/11/15/17/21; 2016 20/5/5/8/7/13/22/17/21; 2017 20/5/10/9/9/11/20/15/20; 2018 19/5/12/10/8/12/20/17/21; 2019 20/5/13/11/10/12/14/16/21; 2020 20/6/13/11/9/11/14/16/21; 2021 19/16/14/10/11/12/14/16/21; 2022 22/16/15/10/8/12/14/17/21; 2023 22/16/15/11/7/10/15/17/21; 2024 21/16/15/10/6/7/15/18/21; 2025 20/16/14/10/10/7/15/18/21; 2026 20/16/14/10/9/10/15/17/21.

Years in which each slot qualified (test year): S40: 2020.

Best slot per window by CAGR vs B-RND's mean / max (information): 2008 S10 28.17 vs 25.26 / 27.11; 2009 S20 24.22 vs 20.20 / 21.74; 2010 S10 23.68 vs 19.93 / 21.10; 2011 S10 22.35 vs 18.69 / 20.06; 2012 S10 18.23 vs 14.87 / 16.35; 2013 S10 17.84 vs 14.39 / 15.74; 2014 S10 17.18 vs 13.82 / 15.42; 2015 S20 15.57 vs 13.15 / 14.40; 2016 S20 13.30 vs 10.32 / 11.33; 2017 S10 14.55 vs 11.14 / 12.16; 2018 S10 16.29 vs 13.59 / 14.57; 2019 S10 15.26 vs 12.79 / 13.73; 2020 S10 14.03 vs 11.72 / 12.54; 2021 S10 13.22 vs 11.30 / 12.18; 2022 S20 15.03 vs 12.21 / 13.51; 2023 S20 14.83 vs 12.29 / 13.59; 2024 S20 16.15 vs 13.52 / 15.00; 2025 S20 16.27 vs 13.96 / 15.12; 2026 S10 17.18 vs 14.83 / 16.53.

## 3. Per-year table (8 slots; the book's own path within each calendar year, mean of 20 tie orders)

| Year | B-RND ret / DD | PICK ret / DD | PICK DD ≥ B-RND − 2? | Pick |
|---|---|---|---|---|
| 2008 | −15.5% / -20.0% | −15.5% / -20.0% | ✅ | B-RND |
| 2009 | +15.1% / -6.8% | +15.1% / -6.8% | ✅ | B-RND |
| 2010 | +9.3% / -4.2% | +9.3% / -4.2% | ✅ | B-RND |
| 2011 | −17.7% / -19.3% | −17.7% / -19.3% | ✅ | B-RND |
| 2012 | +8.5% / -7.5% | +8.5% / -7.5% | ✅ | B-RND |
| 2013 | +7.9% / -5.1% | +7.9% / -5.1% | ✅ | B-RND |
| 2014 | +4.5% / -11.4% | +4.5% / -11.4% | ✅ | B-RND |
| 2015 | −23.0% / -23.8% | −23.0% / -23.8% | ✅ | B-RND |
| 2016 | +23.7% / -12.1% | +23.7% / -12.1% | ✅ | B-RND |
| 2017 | +62.8% / -3.4% | +62.8% / -3.4% | ✅ | B-RND |
| 2018 | +1.6% / -14.9% | +1.6% / -14.9% | ✅ | B-RND |
| 2019 | −5.1% / -11.8% | −5.1% / -11.8% | ✅ | B-RND |
| 2020 | +3.7% / -10.2% | −6.3% / -12.9% | ❌ | S40 |
| 2021 | +30.6% / -5.0% | +29.1% / -4.9% | ✅ | B-RND |
| 2022 | +14.4% / -15.5% | +13.9% / -15.8% | ✅ | B-RND |
| 2023 | +44.9% / -6.4% | +44.6% / -6.3% | ✅ | B-RND |
| 2024 | +23.5% / -5.3% | +23.5% / -5.3% | ✅ | B-RND |
| 2025 | +41.6% / -5.7% | +41.6% / -5.7% | ✅ | B-RND |
| 2026 | +10.2% / -17.9% | +10.2% / -17.9% | ✅ | B-RND |

## 4. Full metrics (B-RND = ONE through the 8-slot book with random same-day order; PICK = walk-forward record; B-FAM and F-04L = reference rows, no selection; taken trades, mean of 20 tie orders)

### A. Whole record 2008–2026, 8 slots (the gate set)

(a) Taken trades: quality

| Model | Taken | WR | Med win | Med loss | Payoff | 0–2% wins | Avg loser | Loss/trade | Total loss |
|---|---|---|---|---|---|---|---|---|---|
| **B-RND** | **860** | **58.4%** | **+11.45%** | **−14.07%** | **1.12** | **3.1%** | **−14.72%** | **−6.13%** | **−5,274%** |
| PICK | 867 | 57.8% 🔴 | +11.37% 🔴 | −14.05% 🟢 | 1.11 🔴 | 3.0% 🟢 | −14.67% 🟢 | −6.19% 🔴 | −5,364% 🔴 |
| B-FAM | 856 | 57.8% 🔴 | +11.44% 🔴 | −13.92% 🟢 | 1.11 🔴 | 3.2% 🔴 | −14.61% 🟢 | −6.16% 🔴 | −5,275% 🔴 |
| F-04L (B-RND book) | 691 | 49.2% 🔴 | +14.48% 🟢 | −13.85% 🟢 | 1.87 🟢 | 3.1% | −14.17% 🟢 | −7.19% 🔴 | −4,969% 🟢 |

(b) Money, streaks, sized book (mean of 20 tie orders)

| Model | Net | Net w/o top 5% | PF | Streak E alpha / shuf | Streak X alpha / shuf | CAGR mean (min…max) | DD mean | Final |
|---|---|---|---|---|---|---|---|---|
| **B-RND** | **+2,999%** | **+986%** | **1.57** | **11.8 / 11.9** | **11.1 / 11.1** | **10.66% (8.3…12.8)** | **-32.81%** | **6.92** |
| PICK | +2,762% 🔴 | +805% 🔴 | 1.52 🔴 | 11.8 / 11.9 | 11.1 / 11.1 | 9.95% (8.1…11.5) 🔴 | -33.08% 🔴 | 6.11 🔴 |
| B-FAM | +2,767% 🔴 | +782% 🔴 | 1.52 🔴 | 12.0 / 12.0 🔴 | 11.0 / 11.0 🟢 | 9.92% (9.9…9.9) 🔴 | -33.27% 🔴 | 6.01 🔴 |
| F-04L (B-RND book) | +4,032% 🟢 | +1,434% 🟢 | 1.81 🟢 | 12.9 / 12.9 🔴 | 13.0 / 13.0 🔴 | 12.22% (10.0…13.9) 🟢 | -30.73% 🟢 | 9.01 🟢 |

### B. Opened before 2020 (period path)

(a) Taken trades: quality

| Model | Taken | WR | Med win | Med loss | Payoff | 0–2% wins | Avg loser | Loss/trade | Total loss |
|---|---|---|---|---|---|---|---|---|---|
| **B-RND** | **511** | **54.0%** | **+10.18%** | **−13.71%** | **1.04** | **3.0%** | **−14.42%** | **−6.63%** | **−3,390%** |
| PICK | 511 | 53.8% 🔴 | +10.15% 🔴 | −13.69% 🟢 | 1.05 🟢 | 3.0% | −14.37% 🟢 | −6.64% 🔴 | −3,393% 🔴 |
| B-FAM | 501 | 52.7% 🔴 | +10.31% 🟢 | −13.66% 🟢 | 1.05 🟢 | 3.0% | −14.39% 🟢 | −6.81% 🔴 | −3,412% 🔴 |

(b) Money, streaks, sized book (mean of 20 tie orders)

| Model | Net | Net w/o top 5% | PF | Streak E alpha / shuf | Streak X alpha / shuf | CAGR mean (min…max) | DD mean | Final |
|---|---|---|---|---|---|---|---|---|
| **B-RND** | **+753%** | **−276%** | **1.22** | **11.7 / 11.9** | **11.1 / 11.1** | **3.97% (1.9…6.1)** | **-32.69%** | **1.61** |
| PICK | +739% 🔴 | −290% 🔴 | 1.22 | 11.7 / 11.9 | 11.1 / 11.1 | 3.97% (1.9…6.1) | -32.69% | 1.61 |
| B-FAM | +578% 🔴 | −418% 🔴 | 1.17 🔴 | 12.0 / 12.0 🔴 | 11.0 / 11.0 🟢 | 2.98% (3.0…3.0) 🔴 | -33.27% 🔴 | 1.42 🔴 |

### C. Opened 2020 or later (period path)

(a) Taken trades: quality

| Model | Taken | WR | Med win | Med loss | Payoff | 0–2% wins | Avg loser | Loss/trade | Total loss |
|---|---|---|---|---|---|---|---|---|---|
| **B-RND** | **349** | **64.7%** | **+12.79%** | **−14.73%** | **1.19** | **3.2%** | **−15.31%** | **−5.40%** | **−1,884%** |
| PICK | 356 | 63.6% 🔴 | +12.58% 🔴 | −14.65% 🟢 | 1.16 🔴 | 3.2% | −15.21% 🟢 | −5.54% 🔴 | −1,971% 🔴 |
| B-FAM | 355 | 65.1% 🟢 | +12.22% 🔴 | −14.67% 🟢 | 1.17 🔴 | 3.4% 🔴 | −15.03% 🟢 | −5.25% 🟢 | −1,864% 🟢 |

(b) Money, streaks, sized book (mean of 20 tie orders)

| Model | Net | Net w/o top 5% | PF | Streak E alpha / shuf | Streak X alpha / shuf | CAGR mean (min…max) | DD mean | Final |
|---|---|---|---|---|---|---|---|---|
| **B-RND** | **+2,246%** | **+1,248%** | **2.20** | **7.4 / 7.1** | **8.0 / 8.0** | **23.26% (19.5…28.6)** | **-17.98%** | **4.32** |
| PICK | +2,023% 🔴 | +1,083% 🔴 | 2.03 🔴 | 8.1 / 7.8 🔴 | 8.3 / 8.3 🔴 | 21.12% (16.3…25.9) 🔴 | -18.22% 🔴 | 3.82 🔴 |
| B-FAM | +2,189% 🔴 | +1,157% 🔴 | 2.17 🔴 | 10.0 / 10.0 🔴 | 9.0 / 9.0 🔴 | 23.03% (23.0…23.0) 🔴 | -16.77% 🟢 | 4.23 🔴 |

### D. 10 slots

(a) Taken trades: quality

| Model | Taken | WR | Med win | Med loss | Payoff | 0–2% wins | Avg loser | Loss/trade | Total loss |
|---|---|---|---|---|---|---|---|---|---|
| **B-RND** | **1,049** | **58.6%** | **+11.42%** | **−14.04%** | **1.13** | **3.1%** | **−14.60%** | **−6.05%** | **−6,345%** |
| PICK | 1,057 | 58.1% 🔴 | +11.30% 🔴 | −14.05% 🔴 | 1.12 🔴 | 3.1% | −14.56% 🟢 | −6.09% 🔴 | −6,438% 🔴 |
| B-FAM | 1,045 | 58.8% 🟢 | +11.45% 🟢 | −14.01% 🟢 | 1.13 | 3.4% 🔴 | −14.60% | −6.02% 🟢 | −6,291% 🟢 |

(b) Money, streaks, sized book (mean of 20 tie orders)

| Model | Net | Net w/o top 5% | PF | Streak E alpha / shuf | Streak X alpha / shuf | CAGR mean (min…max) | DD mean | Final |
|---|---|---|---|---|---|---|---|---|
| **B-RND** | **+3,770%** | **+1,309%** | **1.60** | **13.0 / 13.3** | **12.4 / 12.4** | **13.18% (11.6…16.8)** | **-35.72%** | **10.71** |
| PICK | +3,565% 🔴 | +1,146% 🔴 | 1.55 🔴 | 13.0 / 13.3 | 12.5 / 12.5 🔴 | 12.49% (10.6…14.9) 🔴 | -36.00% 🔴 | 9.51 🔴 |
| B-FAM | +3,792% 🟢 | +1,281% 🔴 | 1.60 | 14.0 / 14.0 🔴 | 12.0 / 12.0 🟢 | 13.61% (13.6…13.6) 🟢 | -37.30% 🔴 | 11.23 🟢 |

### E. Double costs (0.60% commission, 2× slippage; same picks), 8 slots

(a) Taken trades: quality

| Model | Taken | WR | Med win | Med loss | Payoff | 0–2% wins | Avg loser | Loss/trade | Total loss |
|---|---|---|---|---|---|---|---|---|---|
| **B-RND** | **860** | **57.4%** | **+10.91%** | **−14.53%** | **1.07** | **3.3%** | **−14.99%** | **−6.38%** | **−5,490%** |
| PICK | 867 | 56.9% 🔴 | +10.85% 🔴 | −14.53% | 1.06 🔴 | 3.3% | −14.94% 🟢 | −6.45% 🔴 | −5,585% 🔴 |
| B-FAM | 856 | 56.9% 🔴 | +10.98% 🟢 | −14.47% 🟢 | 1.06 🔴 | 3.3% | −14.88% 🟢 | −6.41% 🔴 | −5,490% |

(b) Money, streaks, sized book (mean of 20 tie orders)

| Model | Net | Net w/o top 5% | PF | Streak E alpha / shuf | Streak X alpha / shuf | CAGR mean (min…max) | DD mean | Final |
|---|---|---|---|---|---|---|---|---|
| **B-RND** | **+2,436%** | **+466%** | **1.44** | **12.6 / 12.7** | **11.1 / 11.1** | **7.88% (5.6…10.0)** | **-37.17%** | **4.27** |
| PICK | +2,195% 🔴 | +283% 🔴 | 1.39 🔴 | 12.6 / 12.7 | 11.1 / 11.1 | 7.15% (5.3…8.7) 🔴 | -37.46% 🔴 | 3.75 🔴 |
| B-FAM | +2,216% 🔴 | +255% 🔴 | 1.40 🔴 | 13.0 / 13.0 🔴 | 11.0 / 11.0 🟢 | 7.21% (7.2…7.2) 🔴 | -38.95% 🔴 | 3.74 🔴 |

## 5. Controls

- Record random-score control (picked years ranked by a uniform random score with the pick's queue / swap mechanics; B-RND years unchanged; 20 seeds): CAGR 8.36 … 11.54% (mean 10.34) vs PICK 9.95% → PICK above 7/20.
- 10 slots: PICK 12.49% vs B-RND10 mean 13.18% (max 16.78%), B-FAM10 13.61%.
- Double costs: PICK 7.15% / -37.46% vs B-RND 7.88% (max 9.97) / -37.17%, B-FAM 7.21%.
- Taken trades of the record: mean R +0.249 vs B-RND +0.266.

## 6. Plateau: each picked model and its neighbours on the whole record (hindsight, 8 slots; selection used only the training windows)

### S40 — ONE ranked by KC (composite rank of K2+K3+K4+K5), same day only; when full, swap out the weakest position under water ≥ 40 bars that never closed ≥ entry + 1 ATR for a KC top-third signal

(a) Taken trades: quality

| Model | Taken | WR | Med win | Med loss | Payoff | 0–2% wins | Avg loser | Loss/trade | Total loss |
|---|---|---|---|---|---|---|---|---|---|
| **B-RND** | **860** | **58.4%** | **+11.45%** | **−14.07%** | **1.12** | **3.1%** | **−14.72%** | **−6.13%** | **−5,274%** |
| S40 | 911 | 57.8% 🔴 | +11.68% 🟢 | −12.94% 🟢 | 1.22 🟢 | 3.5% 🔴 | −13.45% 🟢 | −5.67% 🟢 | −5,166% 🟢 |
| S20 (nb) | 1,015 | 53.4% 🔴 | +11.08% 🔴 | −11.32% 🟢 | 1.44 🟢 | 3.4% 🔴 | −11.17% 🟢 | −5.21% 🟢 | −5,289% 🔴 |

(b) Money, streaks, sized book (mean of 20 tie orders)

| Model | Net | Net w/o top 5% | PF | Streak E alpha / shuf | Streak X alpha / shuf | CAGR mean (min…max) | DD mean | Final |
|---|---|---|---|---|---|---|---|---|
| **B-RND** | **+2,999%** | **+986%** | **1.57** | **11.8 / 11.9** | **11.1 / 11.1** | **10.66% (8.3…12.8)** | **-32.81%** | **6.92** |
| S40 | +3,493% 🟢 | +1,320% 🟢 | 1.68 🟢 | 12.0 / 12.0 🔴 | 11.0 / 11.0 🟢 | 14.03% (14.0…14.1) 🟢 | -26.81% 🟢 | 12.06 🟢 |
| S20 (nb) | +3,410% 🟢 | +1,169% 🟢 | 1.64 🟢 | 18.0 / 18.0 🔴 | 12.0 / 11.4 🔴 | 12.95% (12.8…13.2) 🟢 | -30.79% 🟢 | 10.06 🟢 |

## 7. Gate (PICK record vs B-RND record, 8 slots, real fills, 2008–2026)

| 1 CAGR > B-RND max & B-FAM, final ↑ | 2 loss/t, avg loser, total loss ↓ | 3 DD shallower, ≥15/19 yrs | 4 WR, streaks, med win | 5 both periods 1 (vs mean) + 4 | 6 RS control ≥18/20, 10-slot | 7 robust, pre-2018 | Years ok | Verdict |
|---|---|---|---|---|---|---|---|---|
| ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | 18/19 | **FAIL** |

Gate inputs: CAGR 9.95% vs B-RND mean 10.66% / max 12.76% / B-FAM 9.92%; final 6.109 vs B-RND max 9.746 (mean 6.923); loss/trade −6.190 vs −6.132; avg loser −14.667 vs −14.724; total loss −5,364% vs −5,274% (taken 866.6 vs 860.0); DD -33.08% vs -32.81%; years ok 18/19; WR 57.79% vs 58.35%; shuffled streak E 11.95 vs 11.95, X 11.10 vs 11.10; median win +11.37% vs +11.45% (|median loss| 14.05% vs 14.07%); picked years without passing neighbours 0; every pick qualified in a window ending ≤ 2017: NO.

Item 5 by period: 2008–2019: item 1 vs mean ❌, item 4 ❌; 2020–2026: item 1 vs mean ❌, item 4 ❌. 2008–2019: CAGR 3.97% vs B-RND 3.97% / B-FAM 2.98%, WR 53.79% vs 53.98%, streak E/X 11.9/11.1 vs 11.9/11.1, median win +10.15% vs +10.18%. 2020–2026: CAGR 21.12% vs B-RND 23.26% / B-FAM 23.03%, WR 63.55% vs 64.74%, streak E/X 7.8/8.3 vs 7.1/8.0, median win +12.58% vs +12.79%.

<!-- run time 49 s -->
