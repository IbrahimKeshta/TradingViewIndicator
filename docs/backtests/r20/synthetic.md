<!-- r20-live-account.mjs --step synthetic --cut 2026-12-16 | 101 EGX100 + 80 OPEN extra stocks | calendar 1997-02-12 .. 2026-12-16 -->

## Synthetic random-walk sanity (shuffled stock bars; index real; information)

ONE on shuffled bars vs 10 random-entry controls (same signal count per stock), LIVE account, 2 priority orders per control and 20 for ONE. Research rows = every closed, liquid indicator trade (summed-% lens).

| Period | Mode | Book | Accounts | CAGR median | CAGR p10 | CAGR p90 | Max DD median | WR median | Net/trade % median | Research rows | Research WR | Research net/t |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 2008-2026 | OPEN | ONE (shuffled) | 20 | 11.09% | 9.15% | 12.54% | -18.4% | 62.0% | +3.17 | 5,098 | 61.3% | +2.68 |
| 2008-2026 | OPEN | Random entries (shuffled) | 20 | 8.75% | 6.98% | 12.27% | -19.9% | 62.0% | +2.88 | 6,774 | 62.2% | +3.00 |
| 2008-2026 | CLOSE | ONE (shuffled) | 20 | 11.19% | 9.09% | 12.71% | -17.6% | 61.9% | +3.12 | 5,098 | 61.3% | +2.68 |
| 2008-2026 | CLOSE | Random entries (shuffled) | 20 | 9.21% | 7.11% | 12.31% | -20.6% | 62.0% | +2.93 | 6,774 | 62.2% | +3.00 |
| 2020-2026 | OPEN | ONE (shuffled) | 20 | 16.91% | 13.93% | 23.84% | -15.3% | 62.2% | +3.18 | 2,555 | 61.1% | +2.49 |
| 2020-2026 | OPEN | Random entries (shuffled) | 20 | 13.42% | 10.67% | 18.94% | -17.7% | 62.5% | +2.91 | 3,222 | 63.0% | +3.03 |
| 2020-2026 | CLOSE | ONE (shuffled) | 20 | 16.10% | 11.09% | 21.10% | -16.5% | 62.2% | +3.20 | 2,555 | 61.1% | +2.49 |
| 2020-2026 | CLOSE | Random entries (shuffled) | 20 | 14.70% | 9.68% | 18.77% | -17.8% | 62.2% | +2.91 | 3,222 | 63.0% | +3.03 |

Rule (information): ONE's shuffled-bar CAGR should sit inside the random-entry control's 10–90% range; an edge on noise means a bug.

<!-- run time 33 s -->
