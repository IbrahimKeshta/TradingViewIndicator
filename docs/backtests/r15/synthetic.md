<!-- r15-in-trade-adds.mjs --step synthetic | 101 EGX100 + 96 OPEN extra stocks | last EGX30 bar 2026-12-16 -->

## Synthetic-data sanity (shuffled EGX100 bars, r9 shuffleBars seeds 9500+k; EGX30 stays real; Astra recomputed on the noise; information)

Each variant on noise against its own random-add control (state-matched non-trigger coin, 20 seeds). A look-ahead or fill bug would show as trigger adds clearly beating their coin (or ONE's own trades) on noise.

| Model | Legs (adds) | WR | Net/trade | Loss/trade | Add WR | Add net/trade | Sized CAGR | Control: add WR | Control: add net/trade | Control: CAGR | Beats CAGR | Beats add net/t |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| ONE | 3,574 | 60.6% | +2.52% | −5.58% | — | — | 16.60% | — | — | — | — | — |
| X5-T0-N1 | 5,254 (2,017) | 60.2% | +2.44% | −5.62% | 59.8% | +2.36% | 13.50% | 61.8% | +2.70% | 14.27% | 4/20 | 1/20 |
| X20-T1-N1 | 4,254 (953) | 60.6% | +2.41% | −5.58% | 59.7% | +1.93% | 15.10% | 61.3% | +2.53% | 14.20% | 16/20 | 0/20 |
| X5-T2-N1 | 4,979 (1,752) | 60.4% | +2.44% | −5.60% | 59.8% | +2.22% | 12.67% | 61.5% | +2.61% | 14.42% | 0/20 | 2/20 |
| X5-T3-N1 | 4,896 (1,627) | 60.1% | +2.42% | −5.64% | 58.9% | +2.18% | 12.72% | 62.0% | +2.70% | 14.94% | 0/20 | 0/20 |
| X10-T4-N1 | 4,402 (1,112) | 60.4% | +2.46% | −5.54% | 58.9% | +1.99% | 13.33% | 60.4% | +2.31% | 13.81% | 7/20 | 3/20 |
| X5-T0-N2 | 6,227 (3,120) | 60.2% | +2.42% | −5.61% | 60.1% | +2.39% | 11.03% | 61.8% | +2.70% | 13.90% | 1/20 | 2/20 |

<!-- run time 48 s -->
