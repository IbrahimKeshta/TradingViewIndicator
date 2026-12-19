<!-- r20-live-account.mjs --step synthetic --cut 2026-12-16 | 101 EGX100 + 80 OPEN extra stocks | calendar 1997-02-12 .. 2026-12-16 -->

## Synthetic random-walk sanity (shuffled stock bars; index real; information)

ONE on shuffled bars vs 10 random-entry controls (same signal count per stock), LIVE account, 2 priority orders per control and 20 for ONE. Research rows = every closed, liquid indicator trade (summed-% lens).

| Period | Mode | Book | Accounts | CAGR median | CAGR p10 | CAGR p90 | Max DD median | WR median | Net/trade % median | Research rows | Research WR | Research net/t |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 2008-2026 | OPEN | ONE (shuffled) | 20 | 9.88% | 8.76% | 11.90% | -16.2% | 61.7% | +2.92 | 5,098 | 61.3% | +2.68 |
| 2008-2026 | OPEN | Random entries (shuffled) | 20 | 9.53% | 8.00% | 12.13% | -18.3% | 62.4% | +3.44 | 6,774 | 62.2% | +3.00 |
| 2008-2026 | CLOSE | ONE (shuffled) | 20 | 9.84% | 8.54% | 11.30% | -17.5% | 61.0% | +2.71 | 5,098 | 61.3% | +2.68 |
| 2008-2026 | CLOSE | Random entries (shuffled) | 20 | 9.17% | 7.24% | 12.00% | -19.6% | 61.4% | +2.93 | 6,774 | 62.2% | +3.00 |
| 2020-2026 | OPEN | ONE (shuffled) | 20 | 13.97% | 6.60% | 18.69% | -17.7% | 60.4% | +2.64 | 2,555 | 61.1% | +2.49 |
| 2020-2026 | OPEN | Random entries (shuffled) | 20 | 13.80% | 10.49% | 19.82% | -14.6% | 62.5% | +3.37 | 3,222 | 63.0% | +3.03 |
| 2020-2026 | CLOSE | ONE (shuffled) | 20 | 13.22% | 8.20% | 15.85% | -19.2% | 60.3% | +2.61 | 2,555 | 61.1% | +2.49 |
| 2020-2026 | CLOSE | Random entries (shuffled) | 20 | 15.29% | 10.53% | 19.22% | -15.2% | 63.1% | +3.25 | 3,222 | 63.0% | +3.03 |

Rule (information): ONE's shuffled-bar CAGR should sit inside the random-entry control's 10–90% range; an edge on noise means a bug.

<!-- run time 33 s -->
