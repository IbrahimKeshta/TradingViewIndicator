# R16 skeptic audit (independent features, independent book, causality)

<!-- 197 stocks; 4268 record signals -->

## A. Features re-derived independently (all record signals)

- 4268 record signals; NaN-pattern mismatches 0; max |mine − tool| (K6 relative): k2 0.0e+0, k3 0.0e+0, k4 0.0e+0, k5 0.0e+0, k6 0.0e+0, kc 0.0e+0, kcPct 0.0e+0.
- K2 Astra truncation: series on bars[0..i] vs full series at the last 21 bars before each cut, 948 values: max |diff| 0.0e+0.

## B. Independent book vs book16 (record 2008–2026, 20 tie orders each)

| Case | Slots | Seeds with identical taken set | Max |Δ final| | Max |Δ CAGR| | Max |Δ DD| | Mean CAGR mine / tool | Mean taken |
|---|---|---|---|---|---|---|---|
| B-RND | 8 | 20/20 | 0.0e+0 | 0.0e+0 | 0.0e+0 | 10.66% / 10.66% | 860.0 |
| B-FAM | 8 | 20/20 | 0.0e+0 | 0.0e+0 | 0.0e+0 | 9.92% / 9.92% | 856.0 |
| K1-W0 | 8 | 20/20 | 5.3e-15 | 0.0e+0 | 0.0e+0 | 10.96% / 10.96% | 870.8 |
| K2-W0 | 8 | 20/20 | 0.0e+0 | 0.0e+0 | 0.0e+0 | 13.12% / 13.12% | 875.0 |
| K5-W3 | 8 | 20/20 | 4.4e-15 | 0.0e+0 | 2.1e-14 | 10.81% / 10.81% | 918.0 |
| KC-W5 | 8 | 20/20 | 1.8e-15 | 0.0e+0 | 0.0e+0 | 11.27% / 11.27% | 921.0 |
| S10 | 8 | 20/20 | 0.0e+0 | 0.0e+0 | 1.1e-14 | 13.47% / 13.47% | 1149.0 |
| S40 | 8 | 20/20 | 3.6e-15 | 0.0e+0 | 0.0e+0 | 14.03% / 14.03% | 910.8 |
| RS-W3 | 8 | 20/20 | 1.8e-15 | 0.0e+0 | 2.1e-14 | 8.56% / 8.56% | 880.4 |
| RS-S40 | 8 | 20/20 | 1.1e-14 | 0.0e+0 | 1.4e-14 | 10.79% / 10.79% | 911.3 |
| WF record | 8 | 20/20 | 0.0e+0 | 0.0e+0 | 0.0e+0 | 9.95% / 9.95% | 866.6 |
| WF RS control | 8 | 20/20 | 0.0e+0 | 0.0e+0 | 0.0e+0 | 10.34% / 10.34% | 862.9 |
| B-RND 10 | 10 | 20/20 | 1.2e-14 | 2.3e-14 | 5.0e-14 | 13.18% / 13.18% | 1048.7 |
| WF record 10 | 10 | 20/20 | 1.6e-14 | 2.3e-14 | 5.0e-14 | 12.49% / 12.49% | 1056.6 |

## C. Causality audits (independent book, tie order 1)

| Case | Max concurrent open (slots) | Delayed fills | Delayed-fill violations | Swaps | Swap violations | Swapped rows in taken |
|---|---|---|---|---|---|---|
| B-RND | 8 (8) | 0 | 0 | 0 | 0 | 0 |
| B-FAM | 8 (8) | 0 | 0 | 0 | 0 | 0 |
| K1-W0 | 8 (8) | 0 | 0 | 0 | 0 | 0 |
| K2-W0 | 8 (8) | 0 | 0 | 0 | 0 | 0 |
| K5-W3 | 8 (8) | 394 | 0 | 0 | 0 | 0 |
| KC-W5 | 8 (8) | 493 | 0 | 0 | 0 | 0 |
| S10 | 8 (8) | 0 | 0 | 278 | 0 | 278 |
| S40 | 8 (8) | 0 | 0 | 51 | 0 | 51 |
| RS-W3 | 8 (8) | 395 | 0 | 0 | 0 | 0 |
| RS-S40 | 8 (8) | 0 | 0 | 45 | 0 | 45 |
| WF record | 8 (8) | 0 | 0 | 2 | 0 | 2 |
| WF RS control | 8 (8) | 0 | 0 | 2 | 0 | 2 |
| B-RND 10 | 10 (10) | 0 | 0 | 0 | 0 | 0 |
| WF record 10 | 10 (10) | 0 | 0 | 2 | 0 | 2 |

<!-- run time 43 s -->
