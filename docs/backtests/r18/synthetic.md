<!-- r18-full-capital.mjs --step synthetic | 101 EGX100 + 96 OPEN extra stocks | last EGX30 bar 2026-12-16 -->

## Synthetic-data sanity (shuffled EGX100 bars, r9 shuffleBars seeds 9500+k; market series stay real; information)

Each rule type on noise against ONE and its matched random-rule control (20 seeds). A look-ahead or fill bug would show as the rule clearly beating ONE on G / net per trade, or beating its own random rule on aL far beyond what it does on real data.

| Model | Trades | WR | mW | aL | L10 | G×100 | Net/trade | Control aL (mean) | Beats aL | Control G×100 (mean) | Control WR (mean) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| ONE | 3,574 | 60.6% | +10.30% | −14.15% | 34.6% | +1.256 | +2.52% | — | — | — | — |
| TT-N10-m2 | 3,830 | 55.0% | +10.38% | −11.89% | 31.0% | +0.927 | +2.03% | −12.70% | 20/20 | +1.041 | 57.2% |
| MA-B-m2 | 3,746 | 56.7% | +10.28% | −12.58% | 31.9% | +0.962 | +2.11% | −12.02% | 0/20 | +0.889 | 55.2% |
| MA-X-m2 | 3,708 | 57.5% | +10.37% | −12.94% | 33.1% | +1.008 | +2.19% | −12.61% | 0/20 | +1.028 | 56.9% |
| VS10 | 1,154 | 60.2% | +6.86% | −10.19% | 25.7% | +1.169 | +1.88% | −14.11% | 20/20 | +1.005 | 59.8% |
| VK10 | 3,822 | 55.4% | +10.23% | −11.87% | 40.2% | +0.991 | +2.06% | −12.03% | 20/20 | +0.968 | 55.5% |
| PA-a1.5-b1.5 | 3,786 | 55.5% | +10.37% | −11.99% | 27.9% | +0.946 | +2.06% | −10.23% | 0/20 | +0.716 | 50.5% |

<!-- run time 18 s -->
