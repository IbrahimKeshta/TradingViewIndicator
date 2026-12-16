# R16 skeptic extra checks

## D. Plateau of S40 (hold age), whole record 2008–2026, 8 slots (hindsight)

| Row | Taken | WR | Med win | Med loss | Avg loser | Loss/trade | Total loss | Streak E shuf | CAGR mean (min…max) | DD |
|---|---|---|---|---|---|---|---|---|---|---|
| B-RND | 860 | 58.35% | 11.45% | -14.07% | -14.72% | -6.13% | -5274% | 11.9 | 10.66% (8.34…12.76) | -32.81% |
| S20 | 1015 | 53.35% | 11.08% | -11.32% | -11.17% | -5.21% | -5289% | 18.0 | 12.95% (12.81…13.16) | -30.79% |
| S30 | 953 | 55.25% | 11.45% | -12.65% | -12.63% | -5.65% | -5386% | 12.0 | 12.94% (12.92…12.98) | -30.37% |
| S40 | 911 | 57.82% | 11.68% | -12.94% | -13.45% | -5.67% | -5166% | 12.0 | 14.03% (14.00…14.09) | -26.81% |
| S60 | 886 | 58.77% | 11.48% | -13.25% | -13.88% | -5.72% | -5069% | 12.0 | 13.11% (13.08…13.17) | -29.17% |

Per training window: rules missed (empty = all rules except neighbours pass) for S20 / S30 / S40 / S60:

| Test year | S20 | S30 | S40 | S60 |
|---|---|---|---|---|
| 2008 | WR+medWin+streak | CAGRmax+medWin | CAGRmax+lossPT+avgLoss+medWin+CAGRmean | CAGRmax+lossPT+avgLoss+medWin+CAGRmean |
| 2009 | medWin | CAGRmax+DD+medWin | CAGRmax+avgLoss+medWin+CAGRmean | CAGRmax+medWin |
| 2010 | medWin | CAGRmax+DD+medWin | CAGRmax+lossPT+medWin+CAGRmean | CAGRmax |
| 2011 | WR+medWin | CAGRmax+DD+WR+medWin | CAGRmax+medWin | CAGRmax+medWin |
| 2012 | medWin | CAGRmax+DD+medWin | CAGRmax+medWin | CAGRmax+medWin |
| 2013 | medWin | CAGRmax+medWin | CAGRmax+medWin | CAGRmax+medWin |
| 2014 | WR+medWin | CAGRmax+WR+medWin | CAGRmax+WR+medWin | CAGRmax+WR+medWin |
| 2015 | WR+medWin | CAGRmax+WR+medWin | CAGRmax+medWin | CAGRmax |
| 2016 | WR+medWin+streak | CAGRmax+WR+medWin+streak | medWin+streak | CAGRmax+medWin+streak |
| 2017 | WR+medWin+streak | CAGRmax+WR+medWin+streak | medWin+streak | streak |
| 2018 | WR+medWin+streak | CAGRmax+WR+medWin+streak | medWin+streak | streak |
| 2019 | WR+medWin+streak | CAGRmax+WR+medWin | medWin | **all pass** |
| 2020 | WR+medWin+streak | WR+medWin | **all pass** | **all pass** |
| 2021 | WR+medWin+streak | CAGRmax+WR+medWin | WR | CAGRmax |
| 2022 | WR+medWin+streak | WR | CAGRmax+WR+medWin | CAGRmax+medWin |
| 2023 | WR+medWin+streak | WR | CAGRmax+WR | CAGRmax |
| 2024 | WR+streak | WR | WR | CAGRmax |
| 2025 | WR+streak | CAGRmax+WR | WR | **all pass** |
| 2026 | WR+medWin+streak | CAGRmax+WR | WR | CAGRmax |

Windows passing every non-neighbour rule: S20: none; S30: none; S40: 2020; S60: 2019, 2020, 2025.

## E. Walk-forward selection re-run with fresh tie orders 21..40

| Test year | Pick (orders 1..20, researcher) | Pick (orders 21..40) | Qualifying (21..40) |
|---|---|---|---|
| 2008 | B-RND | B-RND (forced; rule: B-RND) | — |
| 2009 | B-RND | B-RND | — |
| 2010 | B-RND | B-RND | — |
| 2011 | B-RND | B-RND | — |
| 2012 | B-RND | B-RND | — |
| 2013 | B-RND | B-RND | — |
| 2014 | B-RND | B-RND | — |
| 2015 | B-RND | B-RND | — |
| 2016 | B-RND | B-RND | — |
| 2017 | B-RND | B-RND | — |
| 2018 | B-RND | B-RND | — |
| 2019 | B-RND | B-RND | — |
| 2020 | S40 | B-RND | — |
| 2021 | B-RND | B-RND | — |
| 2022 | B-RND | B-RND | — |
| 2023 | B-RND | B-RND | — |
| 2024 | B-RND | B-RND | — |
| 2025 | B-RND | B-RND | — |
| 2026 | B-RND | B-RND | — |

## F. Year-by-year t-stat of the hindsight best rows vs B-RND (whole record, 8 slots, per-year book return, mean of 20 tie orders)

| Row | Whole CAGR | Years better | Mean yearly Δ (pts) | sd | t (19 yrs) | Worst year Δ |
|---|---|---|---|---|---|---|
| S10 | 13.47% | 12/19 | +2.84 | 9.66 | 1.28 | -15.2 (2017) |
| S20 | 12.95% | 11/19 | +2.10 | 9.93 | 0.92 | -16.7 (2017) |
| S40 | 14.03% | 16/19 | +3.41 | 5.22 | 2.85 | -10.3 (2020) |
| K2-W0 | 13.12% | 13/19 | +2.73 | 5.01 | 2.38 | -6.3 (2018) |
| KC-W0 | 12.71% | 12/19 | +2.27 | 6.06 | 1.63 | -7.2 (2020) |

## H. The 2020 pick decomposed (record book, 8 slots, mean of 20 tie orders)

| Record rule for 2020 | 2020 return / DD | Whole CAGR / DD | Trades opened 2020: n / WR / loss per trade / mean R | Swaps (all years) |
|---|---|---|---|---|
| B-RND | 3.7% / -10.2% | 10.66% / -32.81% | 54.3 / 57.6% / -6.33% / 0.091 | 0.0 |
| KC-W0 | -3.1% / -10.7% | 10.00% / -32.78% | 54.5 / 51.4% / -7.31% / -0.074 | 0.0 |
| S40 | -6.3% / -12.9% | 9.95% / -33.08% | 59.5 / 50.5% / -7.23% / -0.093 | 2.0 |
| S20 | -2.0% / -12.0% | 10.58% / -32.98% | 64.5 / 49.7% / -6.15% / 0.117 | 10.0 |
| S30 | -4.5% / -11.0% | 10.52% / -32.88% | 64.0 / 51.6% / -6.67% / 0.106 | 5.5 |
| S60 | -6.2% / -12.9% | 9.81% / -33.08% | 58.5 / 49.6% / -7.42% / -0.118 | 1.0 |

## G. Synthetic sanity for the swap rows (shuffled EGX100 bars, seeds 9500+k as the researcher; 8 slots)

| Row | Taken | WR | CAGR mean | RS-swap control CAGR min…max (mean) | Beats RS |
|---|---|---|---|---|---|
| S10 | 1328 | 50.1% | 11.73% | 8.45…14.66 (11.55) | 10/20 |
| S20 | 1128 | 55.3% | 12.03% | 10.44…16.22 (13.61) | 2/20 |
| S30 | 1054 | 59.8% | 13.91% | 10.64…15.89 (13.66) | 9/20 |
| S40 | 1047 | 59.9% | 13.20% | 10.94…16.53 (13.79) | 6/20 |
| S60 | 1004 | 60.9% | 13.27% | 11.97…18.02 (13.83) | 8/20 |
| B-RND | 993 | 61.4% | 13.89% | — | — |

<!-- run time 56 s -->
