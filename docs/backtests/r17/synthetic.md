<!-- r17-trigger-hold.mjs --step synthetic | 101 EGX100 + 96 OPEN extra stocks | last EGX30 bar 2026-12-16 -->

## Synthetic-data sanity (shuffled EGX100 bars, r9 shuffleBars seeds 9500+k; EGX30 stays real; Astra recomputed on the noise; information)

Each variant on noise against ONE and its own random-hold control (matched random non-trigger holds, 20 seeds). A look-ahead or fill bug would show as trigger holds clearly beating their random holds on noise.

| Model | Trades | WR | Median win | Avg loser | Net/trade | Sized CAGR | Control: WR | Control: median win | Control: CAGR | Beats CAGR | Beats med win |
|---|---|---|---|---|---|---|---|---|---|---|---|
| ONE | 3,574 | 60.6% | +10.30% | −14.15% | +2.52% | 16.60% | — | — | — | — | — |
| R-T0-k10 | 3,447 | 59.3% | +10.54% | −13.74% | +2.69% | 14.43% | 60.2% | +10.55% | 16.69% | 0/20 | 9/20 |
| RC-T0-k10 | 3,443 | 59.2% | +10.54% | −13.74% | +2.68% | 13.89% | 60.2% | +10.54% | 16.97% | 0/20 | 11/20 |
| R-TB-k10 | 3,479 | 59.8% | +10.39% | −13.92% | +2.64% | 15.41% | 60.3% | +10.44% | 17.14% | 0/20 | 3/20 |
| R-TA-k10 | 3,485 | 59.6% | +10.38% | −13.85% | +2.65% | 15.78% | 60.3% | +10.42% | 15.74% | 9/20 | 5/20 |
| H50-k10 | 3,457 | 59.9% | +10.39% | −13.93% | +2.67% | 15.84% | 60.4% | +10.48% | 16.86% | 1/20 | 0/20 |
| RC-T0-k20 | 3,045 | 55.5% | +11.54% | −13.02% | +3.41% | 17.05% | 58.0% | +11.45% | 19.63% | 0/20 | 13/20 |

<!-- run time 65 s -->
