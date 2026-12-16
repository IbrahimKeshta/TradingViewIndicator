<!-- r16-slot-priority.mjs --step synthetic | 101 EGX100 + 96 OPEN extra stocks | last EGX30 bar 2026-12-16 -->

## Synthetic-data sanity (shuffled EGX100 bars, r9 shuffleBars seeds 9500+k; EGX30 stays real; keys recomputed on the noise; 8 slots; information)

A look-ahead in a key or a fill bug would show as a key clearly beating the random-score ranking (same mechanics) on noise. K5 (smaller stop first) can move CAGR mechanically through sizing (smaller stop = larger position); that is not an edge in the signal.

| Model | Candidates | Taken | WR | Loss/trade | CAGR mean (min…max) | DD | RS control CAGR (min…max, mean) | Beats RS |
|---|---|---|---|---|---|---|---|---|
| B-RND | 3,574 | 993 | 61.4% | −5.35% | 13.89% (10.93…15.73) | -14.2% | 11.82…16.95 (13.68) | 10/20 |
| K1-W0 | 3,574 | 994 | 61.6% | −5.30% | 14.36% (12.04…17.16) | -13.6% | 11.82…16.95 (13.68) | 16/20 |
| K2-W0 | 3,574 | 981 | 60.4% | −5.46% | 13.52% (12.99…14.21) | -14.6% | 11.82…16.95 (13.68) | 9/20 |
| K3-W0 | 3,574 | 987 | 61.0% | −5.46% | 12.88% (12.88…12.88) | -21.8% | 11.82…16.95 (13.68) | 5/20 |
| K4-W0 | 3,574 | 994 | 60.1% | −5.57% | 12.12% (11.80…12.37) | -15.5% | 11.82…16.95 (13.68) | 1/20 |
| K5-W0 | 3,574 | 1010 | 61.4% | −5.20% | 14.63% (14.63…14.63) | -12.2% | 11.82…16.95 (13.68) | 18/20 |
| K6-W0 | 3,574 | 991 | 60.6% | −5.47% | 13.55% (13.55…13.55) | -18.4% | 11.82…16.95 (13.68) | 10/20 |
| KC-W0 | 3,574 | 994 | 61.2% | −5.35% | 13.38% (13.31…13.42) | -15.8% | 11.82…16.95 (13.68) | 9/20 |
| KC-W5 | 3,574 | 1067 | 61.0% | −5.30% | 11.75% (11.71…11.87) | -16.0% | 9.03…15.76 (11.72) | 13/20 |
| S20 | 3,574 | 1128 | 55.3% | −5.06% | 12.03% (11.98…12.14) | -17.9% | 10.44…16.22 (13.61) | 2/20 |

<!-- run time 21 s -->
