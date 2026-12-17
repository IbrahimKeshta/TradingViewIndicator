# R18 skeptic audit

## A. Independent simulator vs runAll18 (all years, EGX100 + 96 OPEN extras)

| Model | Engine trades | Skeptic trades | Only engine | Only skeptic |
|---|---|---|---|---|
| ONE | 4764 | 4764 | 0 | 0 |
| TT-N10-m2 | 5056 | 5056 | 0 | 0 |
| TT-N10-m1.5 | 5249 | 5249 | 0 | 0 |
| TT-N20-m2 | 4930 | 4930 | 0 | 0 |
| TT-N20-m1.5 | 5042 | 5042 | 0 | 0 |
| MA-B-m2 | 4945 | 4945 | 0 | 0 |
| MA-B-m1.5 | 5048 | 5048 | 0 | 0 |
| MA-X-m2 | 5020 | 5020 | 0 | 0 |
| MA-X-m1.5 | 5190 | 5190 | 0 | 0 |
| VS8 | 1077 | 1077 | 0 | 0 |
| VS10 | 1993 | 1993 | 0 | 0 |
| VS12 | 2951 | 2951 | 0 | 0 |
| VK8 | 5345 | 5345 | 0 | 0 |
| VK10 | 5125 | 5125 | 0 | 0 |
| VK12 | 4960 | 4960 | 0 | 0 |
| PA-a1-b1.5 | 5152 | 5152 | 0 | 0 |
| PA-a1.5-b1.5 | 4999 | 4999 | 0 | 0 |
| PA-a1.5-b1 | 5099 | 5099 | 0 | 0 |
| PA-a2-b1 | 4936 | 4936 | 0 | 0 |

## B. VS / VK with the width measured on the signal close C[i] instead of the next open (whole record 2008–2026, information)

| Model | Trades (open / close) | Decisions differing (signals) | aL open → close | WR open → close | G×100 open → close | net/t open → close | mW open → close |
|---|---|---|---|---|---|---|---|
| VS8 | 915 / 916 | 40 of 14287 | -7.49 → -7.52 | 60.44 → 60.59 | 2.630 → 2.645 | 3.43 → 3.44 | 6.66 → 6.67 |
| VS10 | 1735 / 1719 | 67 of 14287 | -9.18 → -9.18 | 62.94 → 63.18 | 3.186 → 3.238 | 4.22 → 4.28 | 7.49 → 7.49 |
| VS12 | 2599 / 2597 | 85 of 14287 | -10.62 → -10.59 | 63.10 → 63.38 | 3.327 → 3.418 | 4.64 → 4.74 | 8.62 → 8.67 |
| VK8 | 4789 / 4789 | 40 of 14287 | -9.82 → -9.82 | 53.75 → 53.75 | 2.815 → 2.815 | 4.35 → 4.35 | 10.90 → 10.90 |
| VK10 | 4590 / 4590 | 67 of 14287 | -11.29 → -11.29 | 56.78 → 56.78 | 2.900 → 2.900 | 4.58 → 4.58 | 11.05 → 11.05 |
| VK12 | 4445 / 4445 | 85 of 14287 | -12.47 → -12.47 | 59.17 → 59.17 | 2.971 → 2.970 | 4.77 → 4.77 | 11.03 → 11.03 |

## C. Look-ahead by truncation: data cut at 2016-06-30; trades closing before the cut, cut run vs full run

| Model | Full run (close < cut) | Cut run (close < cut) | Only full | Only cut |
|---|---|---|---|---|
| ONE | 1681 | 1685 | 0 | 4 |
| TT-N10-m2 | 1780 | 1783 | 0 | 3 |
| TT-N10-m1.5 | 1840 | 1844 | 0 | 4 |
| TT-N20-m2 | 1734 | 1737 | 0 | 3 |
| TT-N20-m1.5 | 1770 | 1773 | 0 | 3 |
| MA-B-m2 | 1753 | 1756 | 0 | 3 |
| MA-B-m1.5 | 1785 | 1788 | 0 | 3 |
| MA-X-m2 | 1780 | 1784 | 0 | 4 |
| MA-X-m1.5 | 1834 | 1838 | 0 | 4 |
| VS8 | 458 | 458 | 0 | 0 |
| VS10 | 752 | 752 | 0 | 0 |
| VS12 | 1037 | 1040 | 0 | 3 |
| VK8 | 1871 | 1874 | 0 | 3 |
| VK10 | 1803 | 1806 | 0 | 3 |
| VK12 | 1747 | 1752 | 0 | 5 |
| PA-a1-b1.5 | 1799 | 1801 | 0 | 2 |
| PA-a1.5-b1.5 | 1751 | 1753 | 0 | 2 |
| PA-a1.5-b1 | 1774 | 1776 | 0 | 2 |
| PA-a2-b1 | 1729 | 1731 | 0 | 2 |

## D. Paired t of item 7 decomposed by the picked model of each record row

| Family of the row's pick | Shared entries | d ≠ 0 | mean d (pts) | t |
|---|---|---|---|---|
| ONE | 121 | 0 | 0.0000 | 0.00 |
| ALL | 1887 | 33 | -0.0589 | -4.01 |
| r17 (hold / exit) | 1033 | 33 | -0.1076 | -4.03 |
| r14 (entry filter) | 465 | 0 | 0.0000 | 0.00 |
| r10 (entry filter) | 268 | 0 | 0.0000 | 0.00 |

Selection (information): ONE record losers whose entry the PICK also took: 691, aL -13.58%; losers the PICK did not take: 936, aL -14.41%; Welch t 2.70. WR of ONE trades kept 63.38% vs not taken 60.69%.

## E. Win size (whole record)

| Model | Trades | WR | Median win | Median loss | Payoff | 0–2% wins | Avg win | Avg loss | Net per 10 trades |
|---|---|---|---|---|---|---|---|---|---|
| ONE | 4268 | 61.88% | +11.20% | -13.73% | 1.19 | 3.5% | +16.79% | -14.06% | +50.3% |
| PICK | 2826 | 61.68% | +10.96% | -13.48% | 1.22 | 4.6% | +16.66% | -13.64% | +50.5% |

<!-- run time 24 s -->
