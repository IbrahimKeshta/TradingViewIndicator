## A. Independent metrics, record 2008-2026 (own code)

| Metric | ONE | PICK | tool ONE | tool PICK |
|---|---|---|---|---|
| n | 4267.000 | 4075.000 | 4267.000 | 4075.000 |
| wr | 61.870 | 61.595 | 61.870 | 61.595 |
| loss | -22872.897 | -21950.069 | -22872.897 | -21950.069 |
| lossPT | -5.360 | -5.387 | -5.360 | -5.387 |
| avgLoss | -14.058 | -14.026 | -14.058 | -14.026 |
| net | 21462.810 | 20490.106 | 21462.810 | 20490.106 |
| netPT | 5.030 | 5.028 | 5.030 | 5.028 |
| medWin | 11.201 | 11.201 | 11.201 | 11.201 |
| medLoss | -13.730 | -13.691 | -13.730 | -13.691 |
| payoff | 1.195 | 1.206 | 1.195 | 1.206 |
| s02 | 5.682 | 5.777 | 3.515 | 3.558 |
| streak | 16.000 | 18.000 | 16.000 | 18.000 |

Record rows identical to wf.json recTrades (sym, open, pnl): true (4075 vs 4075).

- pre: ONE n 1903 WR 56.02 loss/t -6.165 avgLoss -14.016 loss -11731 medWin 10.40 streak 16 | PICK n 1828 WR 56.02 loss/t -6.145 avgLoss -13.971 loss -11232 medWin 10.47 streak 18
- post: ONE n 2364 WR 66.58 loss/t -4.713 avgLoss -14.103 loss -11142 medWin 11.55 streak 12 | PICK n 2247 WR 66.13 loss/t -4.770 avgLoss -14.084 loss -10718 medWin 11.62 streak 13

## B. Independent re-derivation of the picks (own metrics; CAGR/DD from shuf12)

- 2008: mine ONE [-] tool ONE [-]
- 2009: mine ONE [-] tool ONE [-]
- 2010: mine ONE [-] tool ONE [-]
- 2011: mine ONE [-] tool ONE [-]
- 2012: mine ONE [-] tool ONE [-]
- 2013: mine ONE [-] tool ONE [-]
- 2014: mine ONE [-] tool ONE [-]
- 2015: mine ONE [-] tool ONE [-]
- 2016: mine ONE [-] tool ONE [-]
- 2017: mine ONE [-] tool ONE [-]
- 2018: mine B80 [B80,B90,S65+B80] tool B80 [B80,B90,S65+B80]
- 2019: mine S60 [S60] tool S60 [S60]
- 2020: mine S60 [S60] tool S60 [S60]
- 2021: mine S60 [S60,S70+B90] tool S60 [S60,S70+B90]
- 2022: mine S60 [S60] tool S60 [S60]
- 2023: mine S60 [S60] tool S60 [S60]
- 2024: mine S60 [S60] tool S60 [S60]
- 2025: mine S60 [S60] tool S60 [S60]
- 2026: mine S60 [S60] tool S60 [S60]

Years differing: 0.

## C. Causality probes

- Astra long score recomputed on bars[0..signal] only: 300/300 identical.
- Beta(i) after scrambling every close after i: 300/300 identical.
- Beta cut-off bars: every stock's cut bar for year Y is dated before Y-01-01 in 26/26 years.

## D. W row structure

- W3-0.5: 2617/2617 rows: decision bar = signal + 3, entry = next open, pullback test passes on bars signal+1..decision, ATR from the signal bar.
- W3-1: 3567/3567 rows: decision bar = signal + 3, entry = next open, pullback test passes on bars signal+1..decision, ATR from the signal bar.
- W5-0.5: 2146/2146 rows: decision bar = signal + 5, entry = next open, pullback test passes on bars signal+1..decision, ATR from the signal bar.
- W5-1: 3086/3086 rows: decision bar = signal + 5, entry = next open, pullback test passes on bars signal+1..decision, ATR from the signal bar.

## E. Substitution (rows absent from ONE explained by a skipped ONE signal on the same stock)

- S60: 4412 rows, 361 not in ONE (substituted), 349 sit inside a ONE trade whose own signal the filter skipped (S part checked; B rows counted when covered); rows failing their own S test: 0.
- S70: 3909 rows, 767 not in ONE (substituted), 738 sit inside a ONE trade whose own signal the filter skipped (S part checked; B rows counted when covered); rows failing their own S test: 0.
- B80: 3627 rows, 119 not in ONE (substituted), 119 sit inside a ONE trade whose own signal the filter skipped (S part checked; B rows counted when covered); rows failing their own S test: 0.
- S70+B80: 2999 rows, 674 not in ONE (substituted), 669 sit inside a ONE trade whose own signal the filter skipped (S part checked; B rows counted when covered); rows failing their own S test: 0.

## F/G. Coin controls: matched per stock-year share vs pooled share (20 seeds each; whole record 2008-2026)

| Variant | Variant CAGR / net/t / loss/t / WR | Per-stock-year coin: mean CAGR / net/t / loss/t / WR; beats C, L | Pooled coin: mean CAGR / net/t / loss/t / WR; beats C, L | Share match (mean abs diff per stock-year, pp) |
|---|---|---|---|---|
| S60 | 17.00 / 5.146 / -5.326 / 61.97 | 16.57 / 5.281 / -5.333 / 62.18; 13, 13 | 12.95 / 5.079 / -5.373 / 61.96; 20, 16 | 8.10 |
| S70 | 15.07 / 5.466 / -5.255 / 62.60 | 17.31 / 5.706 / -5.234 / 63.22; 1, 7 | 12.69 / 5.103 / -5.401 / 62.00; 18, 20 | 12.85 |
| B80 | 16.15 / 5.529 / -5.056 / 63.46 | 14.53 / 5.390 / -5.162 / 63.11; 20, 20 | 12.48 / 5.098 / -5.414 / 61.87; 20, 20 | 3.72 |
| S70+B80 | 17.81 / 5.908 / -5.024 / 63.87 | 17.73 / 6.094 / -4.998 / 64.72; 11, 8 | 12.12 / 5.077 / -5.467 / 61.91; 20, 20 | 9.51 |

Record vs pooled-share coin record (same picks): PICK CAGR 14.14 loss/t -5.387 net/t 5.028; coin CAGR 11.46..13.92 (mean 12.66), loss/t mean -5.389, net/t mean 5.020; PICK beats 20/20 on CAGR, 10/20 on loss/t.

## H. Entry-order streak under 20 random same-day orders

- ONE: 17 17 16 17 19 16 17 18 18 19 18 18 20 20 19 18 20 19 18 16 (mean 18.0); PICK: 19 18 19 19 19 18 19 19 18 19 19 18 19 19 19 19 19 18 18 19 (mean 18.7); PICK > ONE in 10/20, equal 6/20.

## I. Record plateau: picked knobs one step either side (same years)

| Record | n | WR | loss/t | avg loser | net/t | med win | streak | sized CAGR | sized DD |
|---|---|---|---|---|---|---|---|---|---|
| PICK (B80 2018, S60 2019+) | 4075 | 61.60 | -5.387 | -14.026 | 5.028 | 11.20 | 18 | 14.14 | -37.33 |
| S55 for S60 | 4150 | 61.83 | -5.364 | -14.052 | 5.082 | 11.19 | 18 | 13.27 | -37.42 |
| S65 for S60 | 4019 | 61.86 | -5.370 | -14.078 | 5.057 | 11.20 | 18 | 14.10 | -37.31 |
| B70 for B80 | 4052 | 61.67 | -5.380 | -14.037 | 5.066 | 11.25 | 20 | 14.04 | -37.20 |
| B90 for B80 | 4089 | 61.63 | -5.377 | -14.012 | 5.045 | 11.22 | 18 | 14.18 | -37.20 |
| ONE | 4267 | 61.87 | -5.360 | -14.058 | 5.030 | 11.20 | 16 | 13.47 | -34.67 |

- S55 and (S55 whole record) are information-only neighbours outside the declared grid.

- S55 whole record: n 4111 WR 61.98 loss/t -5.341 net/t 5.132 medWin 11.19 streak 17 CAGR 14.73 DD -30.15.

