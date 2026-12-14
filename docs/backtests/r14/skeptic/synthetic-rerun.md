<!-- r14-regime-gate.mjs --step synthetic | 101 EGX100 + 96 OPEN extra stocks | last EGX30 bar 2026-12-14 -->

## Synthetic-data sanity (shuffled EGX100 bars, r9 shuffleBars seeds 9500+k; EGX30 stays real; Astra, beta, cuts and breadth recomputed on the noise; information)

Each gate on noise against its own causal control (pooled block coin / period coin, 20 seeds). A look-ahead or fill bug would show as a gate clearly beating ONE and its coin on noise.

| Model | Trades | WR | Net/trade | Loss/trade | Sized CAGR | Control: WR | Control: net/trade | Control: loss/trade | Control: CAGR | Beats CAGR | Beats loss/t |
|---|---|---|---|---|---|---|---|---|---|---|---|
| ONE | 3,583 | 60.9% | +2.48% | −5.53% | 14.14% | — | — | — | — | — | — |
| K-B80 | 2,922 | 61.0% | +2.37% | −5.49% | 14.03% | 60.7% | +2.41% | −5.55% | 13.15% | 14/20 | 17/20 |
| K-S30 | 2,597 | 60.5% | +2.28% | −5.59% | 12.45% | 60.7% | +2.42% | −5.55% | 12.42% | 11/20 | 6/20 |
| K-B80&S30 | 3,392 | 61.0% | +2.49% | −5.50% | 14.70% | 60.8% | +2.47% | −5.54% | 14.05% | 14/20 | 18/20 |
| Q-B80&S30 | 3,388 | 60.8% | +2.40% | −5.56% | 15.67% | 60.8% | +2.46% | −5.55% | 13.97% | 19/20 | 11/20 |
| M<40 | 1,438 | 59.9% | +2.12% | −5.65% | 11.58% | 60.0% | +2.06% | −5.63% | 11.59% | 11/20 | 5/20 |
| M>=40 | 3,583 | 60.9% | +2.48% | −5.53% | 14.14% | 60.9% | +2.48% | −5.53% | 14.14% | 0/20 | 0/20 |
| R-S80+B80 | 1,438 | 59.9% | +2.12% | −5.65% | 11.58% | — | — | — | — | — | — |

<!-- run time 66 s -->
