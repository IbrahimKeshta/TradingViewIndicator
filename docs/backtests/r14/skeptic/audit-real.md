# R14 skeptic audit (real data)

Picks read from docs/backtests/r14/skeptic/wf-rerun.json: 2008 ONE, 2009 ONE, 2010 ONE, 2011 ONE, 2012 ONE, 2013 ONE, 2014 ONE, 2015 Q-B80, 2016 Q-B80, 2017 Q-B80, 2018 Q-B80, 2019 Q-B80, 2020 Q-B80, 2021 Q-B80, 2022 Q-B80, 2023 Q-S30, 2024 Q-B80, 2025 Q-S30, 2026 Q-S30.

## A. Independent record and trade stats

- My chain: 3453 trades; tool recTrades 3453; identical sym/open/close/pnl in order: **true**.

| Model | Trades | WR | Med win | Med loss | Payoff | 0–2% wins | Avg loser | Total loss | Loss/t | Net/t | Mean R |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **ONE** | 4267 | 61.87% | 11.20% | -13.73% | 1.19 | 3.5% | -14.058% | -22873% | -5.360% | 5.030% | 0.436 |
| PICK | 3453 | 62.84% | 11.36% | -13.83% | 1.21 | 3.5% | -14.124% | -18121% | -5.248% | 5.516% | 0.481 |

- Shuffled streak (20 tie orders) entry/exit: ONE 17.85/23.20, PICK 16.70/19.60.
- Sized (shuf12, 20 tie orders): ONE 13.47% / -34.67%, PICK 13.62% / -36.82%.
- Sized book split at the first picked year (trades opened 2015+, sim from 2015-01-01): ONE 20.78% / -30.49%, PICK 21.60% / -30.32%, Q-B80 alone 20.04% / -30.82%. Opened 2008–2014 (identical in both, ONE): 1.67% / -26.57%.
- Decomposition vs ONE: kept ONE trades 3416 (WR 62.7%, avg loser -14.14%, net/t 5.41%); ONE trades dropped 851 (WR 58.6%, avg loser -13.76%, net/t 3.48%, mean R 0.279); substitutes (new trades) 37 (WR 78.4%, avg loser -11.55%, net/t 14.88%, mean R 1.051).

## B. Independent selection tests (training = trades closed before Y)

| Y | Pick | n (ONE) | WR | loss | loss/t | net/t | med win | n ≥ 40% | CAGR (ONE) | DD (ONE) |
|---|---|---|---|---|---|---|---|---|---|---|
| 2015 | Q-B80 | 1135 (1497) | 61.41 vs 60.79 ✅ | ✅ | -5.347 vs -5.577 ✅ | 6.043 vs 5.666 ✅ | 11.66 vs 12.11 ✅ | ✅ | 19.03 (15.62) ✅ | -23.28 (-26.02) ✅ |
| 2016 | Q-B80 | 1204 (1580) | 59.88 vs 59.37 ✅ | ✅ | -5.534 vs -5.749 ✅ | 5.352 vs 5.036 ✅ | 11.42 vs 11.74 ✅ | ✅ | 15.81 (12.29) ✅ | -27.89 (-37.14) ✅ |
| 2017 | Q-B80 | 1321 (1745) | 59.27 vs 58.57 ✅ | ✅ | -5.524 vs -5.780 ✅ | 5.257 vs 4.809 ✅ | 11.54 vs 11.76 ✅ | ✅ | 17.59 (14.06) ✅ | -27.26 (-34.92) ✅ |
| 2018 | Q-B80 | 1526 (2020) | 61.01 vs 59.80 ✅ | ✅ | -5.258 vs -5.573 ✅ | 5.534 vs 4.997 ✅ | 11.50 vs 11.67 ✅ | ✅ | 18.85 (15.71) ✅ | -26.73 (-36.03) ✅ |
| 2019 | Q-B80 | 1666 (2208) | 60.50 vs 59.33 ✅ | ✅ | -5.326 vs -5.627 ✅ | 5.209 vs 4.697 ✅ | 11.26 vs 11.54 ✅ | ✅ | 17.71 (14.81) ✅ | -26.25 (-36.33) ✅ |
| 2020 | Q-B80 | 1781 (2374) | 59.74 vs 58.76 ✅ | ✅ | -5.390 vs -5.664 ✅ | 4.732 vs 4.254 ✅ | 10.81 vs 11.07 ✅ | ✅ | 16.26 (13.84) ✅ | -27.75 (-35.66) ✅ |
| 2021 | Q-B80 | 1947 (2607) | 59.89 vs 59.19 ✅ | ✅ | -5.433 vs -5.665 ✅ | 4.971 vs 4.607 ✅ | 10.94 vs 11.20 ✅ | ✅ | 16.82 (13.16) ✅ | -30.39 (-37.67) ✅ |
| 2022 | Q-B80 | 2149 (2882) | 60.31 vs 59.47 ✅ | ✅ | -5.485 vs -5.737 ✅ | 5.186 vs 4.794 ✅ | 10.92 vs 11.29 ✅ | ✅ | 18.02 (14.68) ✅ | -31.00 (-35.60) ✅ |
| 2023 | Q-S30 | 2413 (3125) | 59.68 vs 59.30 ✅ | ✅ | -5.711 vs -5.797 ✅ | 4.796 vs 4.574 ✅ | 11.43 vs 11.37 ✅ | ✅ | 16.21 (15.04) ✅ | -27.31 (-35.67) ✅ |
| 2024 | Q-B80 | 2607 (3503) | 61.41 vs 60.38 ✅ | ✅ | -5.378 vs -5.629 ✅ | 5.446 vs 5.041 ✅ | 11.42 vs 11.53 ✅ | ✅ | 19.06 (16.12) ✅ | -31.94 (-38.28) ✅ |
| 2025 | Q-S30 | 3018 (3876) | 61.43 vs 61.04 ✅ | ✅ | -5.471 vs -5.560 ✅ | 5.543 vs 5.282 ✅ | 11.74 vs 11.57 ✅ | ✅ | 18.20 (16.75) ✅ | -28.42 (-36.51) ✅ |
| 2026 | Q-S30 | 3336 (4292) | 62.50 vs 61.86 ✅ | ✅ | -5.263 vs -5.356 ✅ | 5.789 vs 5.451 ✅ | 11.67 vs 11.51 ✅ | ✅ | 19.41 (17.98) ✅ | -28.65 (-36.50) ✅ |

## C. Persistence-matched (Markov) block coin

- Q-B80: pooled share 20.4% (2001–2007 only: 21.1%); P(block | prev blocked) 0.808, P(block | prev free) 0.050; mean blocked run length (quarters): real 4.88, tool's independent coin 1.26, Markov coin 4.63.
- Q-S30: pooled share 30.3% (2001–2007 only: 30.7%); P(block | prev blocked) 0.776, P(block | prev free) 0.091; mean blocked run length (quarters): real 4.24, tool's independent coin 1.41, Markov coin 4.05.

- Record vs Markov-coin record (20 seeds): CAGR 9.58 … 13.75 (mean 11.78) vs PICK 13.62 → beats 18/20; loss/t -5.543 … -5.392 (mean -5.466) vs -5.248 → beats 20/20; DD -40.72 … -34.46 (mean -38.11) vs -36.82 → shallower in 13/20; WR 60.87 … 61.91 (mean 61.40) vs 62.84 → higher in 20/20; avg loser -14.282 … -14.069 (mean -14.162) vs -14.124; shuffled entry streak 14.6 … 18.6 (mean 15.8) vs 16.7; trades 3406 … 3645 (mean 3527) vs 3453.
- Verdict on this control (bar = ≥ 18/20 on CAGR AND loss/trade): **beats** the persistence-matched coin.

## D. Plateau one step beyond the declared grid (whole record 2008–2026 = hindsight; per picked window = what the selection would have seen)

| Model | Trades | WR | Avg loser | Loss/t | Net/t | Sized CAGR | Sized DD | Streak E (shuf) |
|---|---|---|---|---|---|---|---|---|
| **ONE** | 4267 | 61.87% | -14.058% | -5.360% | 5.030% | 13.47% | -34.67% | 17.9 |
| Q-B70 | 2697 | 63.29% | -13.799% | -5.065% | 5.536% | 13.11% | -35.11% | 13.0 |
| Q-B80 | 3201 | 63.51% | -13.918% | -5.078% | 5.692% | 15.91% | -31.73% | 16.4 |
| Q-B90 | 3745 | 62.56% | -14.009% | -5.244% | 5.458% | 12.94% | -34.68% | 18.4 |
| Q-S20 | 3707 | 62.31% | -14.233% | -5.364% | 5.332% | 15.84% | -31.66% | 17.1 |
| Q-S30 | 3316 | 62.67% | -14.137% | -5.278% | 5.635% | 15.61% | -28.04% | 15.2 |
| Q-S40 | 2912 | 62.91% | -14.055% | -5.213% | 5.984% | 15.68% | -31.61% | 14.4 |

| Test year | Pick | ONE train CAGR | Q-B70 | Q-B80 | Q-B90 | Q-S20 | Q-S30 | Q-S40 |
|---|---|---|---|---|---|---|---|---|
| 2015 | Q-B80 | 15.62 | 17.75 🟢 | 19.03 🟢 | 16.33 🟢 | 15.87 🟢 | 14.89 🔴 | 14.56 🔴 |
| 2016 | Q-B80 | 12.29 | 14.45 🟢 | 15.81 🟢 | 13.04 🟢 | 13.34 🟢 | 13.25 🟢 | 12.25 🔴 |
| 2017 | Q-B80 | 14.06 | 15.60 🟢 | 17.59 🟢 | 15.12 🟢 | 15.11 🟢 | 14.70 🟢 | 13.90 🔴 |
| 2018 | Q-B80 | 15.71 | 17.17 🟢 | 18.85 🟢 | 16.54 🟢 | 16.85 🟢 | 16.21 🟢 | 15.86 🟢 |
| 2019 | Q-B80 | 14.81 | 16.32 🟢 | 17.71 🟢 | 15.59 🟢 | 15.62 🟢 | 15.50 🟢 | 15.03 🟢 |
| 2020 | Q-B80 | 13.84 | 14.56 🟢 | 16.26 🟢 | 14.45 🟢 | 15.46 🟢 | 14.82 🟢 | 14.24 🟢 |
| 2021 | Q-B80 | 13.16 | 14.51 🟢 | 16.82 🟢 | 14.65 🟢 | 15.60 🟢 | 15.29 🟢 | 14.85 🟢 |
| 2022 | Q-B80 | 14.68 | 15.02 🟢 | 18.02 🟢 | 15.20 🟢 | 17.19 🟢 | 15.77 🟢 | 15.17 🟢 |
| 2023 | Q-S30 | 15.04 | 14.88 🔴 | 18.05 🟢 | 15.28 🟢 | 16.82 🟢 | 16.21 🟢 | 15.22 🟢 |
| 2024 | Q-B80 | 16.12 | 16.28 🟢 | 19.06 🟢 | 17.26 🟢 | 18.12 🟢 | 17.80 🟢 | 16.63 🟢 |
| 2025 | Q-S30 | 16.75 | 16.15 🔴 | 19.57 🟢 | 17.09 🟢 | 18.23 🟢 | 18.20 🟢 | 17.14 🟢 |
| 2026 | Q-S30 | 17.98 | 17.20 🔴 | 20.09 🟢 | 18.10 🟢 | 19.75 🟢 | 19.41 🟢 | 18.75 🟢 |

## E. What the block removes, in the years it was picked (ONE trades opened in the year; blocked = the pick's gate fails on the signal bar)

| Pick | Years | Blocked n / WR / mean pnl / mean R | Kept n / WR / mean pnl / mean R | Welch t (kept − blocked), pnl | t, R |
|---|---|---|---|---|---|
| Q-B80 | 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2024 | 545 / 55.8% / 2.64% / 0.222 | 1491 / 61.1% / 4.88% / 0.405 | 1.96 | 2.10 |
| Q-S30 | 2023, 2025, 2026 | 295 / 63.4% / 4.89% / 0.370 | 924 / 71.6% / 9.08% / 0.821 | 3.24 | 4.05 |

## F. Astra breadth (EGX100 share with long score ≥ 80, per date)

- 5884 dates; quantiles 10/25/50/75/90/99% = 0.0 / 1.2 / 3.8 / 8.6 / 14.1 / 25.0%; max 36.7%; days ≥ 30%: 23, ≥ 40%: 0, ≥ 50%: 0.
- Share of all stock-bars (index ≥ 250, whole universe) with long score ≥ 80: 5.51% (36777 / 667138).

<!-- run time 52 s -->
