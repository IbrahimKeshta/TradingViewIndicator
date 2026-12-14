<!-- r12-one-loss.mjs --step synthetic | 101 EGX100 + 96 OPEN extra stocks | dropped: none -->

## Synthetic-data sanity for each new mechanism (shuffled EGX100 bars, r9 shuffleBars seeds 9500+k; signals and random entries on the same shuffled bars; 20 random seeds; information)

| Model | Trades | WR | Net/trade | Loss/trade | Random (same mechanism): WR | net/trade | loss/trade | Random seeds with net/trade ≥ model |
|---|---|---|---|---|---|---|---|---|
| ONE | 3,588 | 61.5% | +3.09% | −5.45% | 65.0% | +4.42% | −5.11% | 20/20 |
| A01 | 3,588 | 56.9% | +2.22% | −3.89% | 60.8% | +3.32% | −3.55% | 20/20 |
| B03 | 3,588 | 55.7% | +2.44% | −4.49% | 59.3% | +3.59% | −4.23% | 20/20 |
| C02 | 3,076 | 56.4% | +3.49% | −5.43% | 59.4% | +4.82% | −5.15% | 20/20 |
| C05 | 3,576 | 56.9% | +3.20% | −5.20% | 60.1% | +4.59% | −4.87% | 20/20 |
| D02 | 4,269 | 56.2% | +2.13% | −4.38% | 60.3% | +3.38% | −4.40% | 20/20 |
| E01 | 3,588 | 61.5% | +2.39% | −4.33% | 65.0% | +3.46% | −4.05% | 20/20 |

Breadth and EGX30 (E, D) still read the real market series (only the stock bars are shuffled). A look-ahead or fill bug would show as a model clearly beating its random control on noise.

<!-- run time 38 s -->
