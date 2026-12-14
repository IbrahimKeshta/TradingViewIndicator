<!-- r13-entry-select.mjs --step synthetic | 101 EGX100 + 96 OPEN extra stocks | last EGX30 bar 2026-12-14 -->

## Synthetic-data sanity (shuffled EGX100 bars, r9 shuffleBars seeds 9500+k; EGX30 stays real; information)

Each model on noise against its own matched random control (mode 'all', 20 seeds). A look-ahead or fill bug would show as a filter clearly beating its coin on noise.

| Model | Trades | WR | Net/trade | Loss/trade | Sized CAGR | Control: WR | Control: net/trade | Control: loss/trade | Control: CAGR | Beats CAGR | Beats loss/t |
|---|---|---|---|---|---|---|---|---|---|---|---|
| ONE | 3,583 | 60.9% | +2.48% | −5.53% | 14.14% | — | — | — | — | — | — |
| S70 | 2,600 | 61.1% | +2.53% | −5.51% | 11.56% | 62.6% | +3.13% | −5.26% | 15.70% | 0/20 | 0/20 |
| B80 | 2,993 | 60.7% | +2.36% | −5.49% | 14.68% | 60.8% | +2.32% | −5.51% | 13.49% | 19/20 | 12/20 |
| W5-0.5 | 1,517 | 60.6% | +2.29% | −5.43% | 10.82% | 63.8% | +3.54% | −5.10% | 16.07% | 0/20 | 0/20 |
| W3-1 | 2,703 | 60.4% | +2.26% | −5.68% | 11.33% | 62.2% | +2.78% | −5.43% | 15.40% | 0/20 | 0/20 |
| S70+B80 | 2,175 | 61.0% | +2.40% | −5.46% | 10.49% | 62.3% | +2.90% | −5.25% | 14.77% | 0/20 | 0/20 |

<!-- run time 29 s -->
