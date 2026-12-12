# Entry money-flow vs early stop-outs (info only, base fills, EGX100) — 3637 ONE trades; DISCOVERY 1920, CHECK 1697
Early stop-out rate: DISCOVERY 34.7%, CHECK 31.3%. Random-feature quintile spread (20 seeds): median 5.5 pts, 95th pct 8.1 pts.

| Feature | DISCOVERY early-stop % by quintile (Q1 low → Q5 high) | Spread | Beats random? | CHECK early-stop % by quintile | Skipped Q (worst on DISC) |
|---|---|---|---|---|---|
| MFI14 | 36.7 / 32.0 / 34.4 / 36.7 / 33.9 | 4.7 | no | 27.7 / 32.8 / 33.8 / 31.9 / 28.5 | Q1 (cuts 59.46, 70.50, 78.19, 86.81) |
| RSI14 | 41.7 / 35.9 / 34.4 / 33.3 / 28.4 | 13.3 | yes | 31.6 / 29.7 / 34.6 / 33.8 / 26.2 | Q1 (cuts 60.11, 65.87, 71.01, 75.90) |
| CMF20 | 31.5 / 35.7 / 36.7 / 35.2 / 34.6 | 5.2 | no | 33.1 / 29.0 / 32.9 / 32.5 / 27.6 | Q3 (cuts -0.03, 0.05, 0.11, 0.22) |
| VOLx | 37.8 / 35.2 / 36.2 / 33.9 / 30.7 | 7.0 | no | 31.3 / 33.7 / 35.5 / 28.6 / 28.9 | Q1 (cuts 0.82, 1.57, 2.26, 3.60) |

## Skip rule applied once on CHECK (2020+)
| Model | Trades | Early-stop % | WR | Total loss | Net | Avg/trade |
|---|---|---|---|---|---|---|
| ONE (no filter) | 1697 | 31.3% | 65.9% | -7,798% | 11,729% | 6.91% |
| ONE skip MFI14 Q1 | 1408 | 32.0% | 65.3% | -6,629% | 9,559% | 6.79% |
| ONE skip RSI14 Q1 | 1304 | 31.2% | 66.2% | -5,955% | 9,690% | 7.43% |
| ONE skip CMF20 Q3 | 1420 | 31.0% | 66.0% | -6,416% | 10,095% | 7.11% |
| ONE skip VOLx Q1 | 1448 | 31.3% | 65.7% | -6,697% | 10,302% | 7.11% |

## Same skip rule on DISCOVERY (in-sample, for reference)
| Model | Trades | Early-stop % | WR | Total loss | Net | Avg/trade |
|---|---|---|---|---|---|---|
| ONE (no filter) | 1920 | 34.7% | 62.0% | -9,417% | 10,539% | 5.49% |
| ONE skip MFI14 Q1 | 1536 | 34.2% | 62.9% | -7,466% | 9,540% | 6.21% |
| ONE skip RSI14 Q1 | 1536 | 33.0% | 63.9% | -7,112% | 10,060% | 6.55% |
| ONE skip CMF20 Q3 | 1536 | 34.2% | 62.0% | -7,478% | 8,488% | 5.53% |
| ONE skip VOLx Q1 | 1536 | 34.0% | 63.0% | -7,594% | 8,168% | 5.32% |

<!-- bar keys: time,date,open,high,low,close,volume -->
