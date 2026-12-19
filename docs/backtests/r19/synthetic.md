<!-- r19-entry-points.mjs --step synthetic --cut 2026-12-16 | 101 EGX100 + 80 OPEN extra stocks | last EGX30 bar 2026-12-16 -->

## Synthetic random-walk sanity (every stock shuffled; market series real)

|S| 13,284, |S′| 5,767, |U| 14,458.

## SYNTHETIC A1–A3 on the PB setup population S (S′ only for P-TREND)

Quintile cut points (record setups whose trade closed before 2020): C-VR 0.080 / 0.319 / 0.754 / 1.727; C-RSI 55.185 / 61.675 / 67.103 / 73.254; C-MFI 49.927 / 65.922 / 77.030 / 87.069; C-CMF -0.100 / 0.010 / 0.105 / 0.219; C-UPV 0.486 / 0.611 / 0.709 / 0.802.

| Feature | n T / F (P1) | n T / F (P2) | dNet P1 | dNet P2 | dEarly P1 | dEarly P2 | Band dNet (P1) | Band dEarly (P1) | Verdict | Reason |
|---|---|---|---|---|---|---|---|---|---|---|
| P-TREND | 5,997 / 2,497 | 7,287 / 3,270 | −0.05 | −0.02 | −1.15 | +1.00 | [−0.62, +0.55] | [−2.20, +2.54] | does not count | 1 sign flips (net or early); 2 inside random band |
| P-RANGE | 5,990 / 7 | 7,279 / 8 | +6.43 | +12.74 | −21.35 | −26.33 | [−16.62, +8.55] | [−24.33, +35.87] | does not count | 2 inside random band; 3 a side < 100 |
| P-CONF | 4,609 / 1,372 | 5,494 / 1,774 | +4.38 | +4.27 | −14.27 | −13.43 | [−0.95, +0.73] | [−1.83, +2.61] | **counts (+)** | all hold |
| P-HTF | 4,360 / 1,637 | 5,247 / 2,040 | −0.72 | −0.81 | +1.88 | +1.80 | [−0.65, +0.42] | [−0.98, +2.64] | does not count | 2 inside random band |
| P-IDX | 4,019 / 1,978 | 5,988 / 1,299 | +0.38 | +0.77 | −1.32 | −1.01 | [−0.67, +0.84] | [−2.86, +1.74] | does not count | 2 inside random band |
| P-AVWAP | 5,453 / 544 | 6,582 / 705 | +0.43 | −0.39 | −1.24 | +0.82 | [−1.23, +0.60] | [−1.98, +2.91] | does not count | 1 sign flips (net or early); 2 inside random band |
| P-DISP | 2,427 / 3,570 | 3,154 / 4,133 | −0.32 | −0.42 | −0.09 | +0.91 | [−0.40, +0.83] | [−3.11, +1.07] | does not count | 1 sign flips (net or early); 2 inside random band |
| PT-MOM | 5,011 / 986 | 6,087 / 1,200 | −0.70 | +1.18 | +0.38 | −2.85 | [−0.86, +0.81] | [−3.59, +2.45] | does not count | 1 sign flips (net or early); 2 inside random band |
| PT-MA | 5,473 / 524 | 6,632 / 655 | +0.65 | +0.47 | −0.07 | −1.66 | [−1.32, +1.34] | [−4.80, +3.53] | does not count | 2 inside random band |
| PT-MAJ | 4,564 / 1,433 | 5,534 / 1,753 | −0.05 | −0.56 | +0.67 | +0.42 | [−0.79, +0.65] | [−1.34, +2.16] | does not count | 2 inside random band |
| PT-BRK | 2,554 / 3,443 | 3,275 / 4,012 | −0.24 | −1.06 | −1.01 | +2.19 | [−0.61, +0.75] | [−1.55, +2.13] | does not count | 1 sign flips (net or early); 2 inside random band |
| PT-PART | 1,407 / 4,590 | 1,648 / 5,639 | +0.07 | +0.14 | +1.12 | −0.13 | [−0.69, +0.46] | [−2.42, +2.37] | does not count | 1 sign flips (net or early); 2 inside random band |
| PT-ICHI | 4,896 / 1,101 | 5,908 / 1,379 | +0.30 | −0.92 | +0.37 | +1.18 | [−0.96, +0.69] | [−2.57, +2.55] | does not count | 1 sign flips (net or early); 2 inside random band |
| M-RSI9-45 | 5,460 / 537 | 6,684 / 603 | −0.50 | +0.76 | +0.48 | +0.23 | [−0.89, +0.58] | [−2.80, +2.91] | does not count | 1 sign flips (net or early); 2 inside random band |
| M-RSI9-50 | 5,161 / 836 | 6,284 / 1,003 | −0.35 | +0.97 | −0.63 | −2.30 | [−1.07, +0.95] | [−3.04, +3.34] | does not count | 1 sign flips (net or early); 2 inside random band |
| M-RSI9-55 | 4,743 / 1,254 | 5,801 / 1,486 | −0.14 | +0.20 | −0.49 | −1.53 | [−0.85, +0.64] | [−2.16, +2.43] | does not count | 1 sign flips (net or early); 2 inside random band |
| M-RSI14-45 | 5,715 / 282 | 6,982 / 305 | −0.75 | +1.42 | +2.61 | −2.25 | [−1.48, +1.53] | [−5.38, +3.00] | does not count | 1 sign flips (net or early); 2 inside random band |
| M-RSI14-50 | 5,375 / 622 | 6,557 / 730 | −1.21 | +0.71 | +2.11 | −1.33 | [−0.69, +0.93] | [−3.17, +2.66] | does not count | 1 sign flips (net or early); 2 inside random band |
| M-RSI14-55 | 4,827 / 1,170 | 5,850 / 1,437 | −0.14 | +0.02 | −0.74 | −1.63 | [−0.64, +0.70] | [−1.62, +2.00] | does not count | 1 sign flips (net or early); 2 inside random band |
| M-RSI21-45 | 5,845 / 152 | 7,111 / 176 | −0.37 | −0.35 | +1.65 | +1.00 | [−1.54, +2.51] | [−4.92, +5.32] | does not count | 2 inside random band |
| M-RSI21-50 | 5,465 / 532 | 6,637 / 650 | −0.16 | +0.91 | +0.11 | −2.99 | [−0.97, +0.96] | [−3.12, +2.25] | does not count | 1 sign flips (net or early); 2 inside random band |
| M-RSI21-55 | 4,692 / 1,305 | 5,688 / 1,599 | +0.32 | −0.77 | −0.35 | +0.31 | [−0.40, +0.88] | [−2.51, +0.89] | does not count | 1 sign flips (net or early); 2 inside random band |
| M-MACD | 4,685 / 1,312 | 5,655 / 1,632 | −0.38 | +1.14 | +0.09 | −2.23 | [−0.98, +0.77] | [−1.91, +2.15] | does not count | 1 sign flips (net or early); 2 inside random band |
| M-MACD8 | 4,487 / 1,510 | 5,408 / 1,879 | −0.09 | +1.33 | −0.63 | −3.28 | [−0.69, +0.81] | [−2.90, +2.05] | does not count | 1 sign flips (net or early); 2 inside random band |
| M-STOCH | 3,358 / 2,639 | 4,138 / 3,149 | −0.14 | −0.36 | −0.59 | +1.29 | [−0.61, +0.74] | [−2.06, +1.77] | does not count | 1 sign flips (net or early); 2 inside random band |
| D-RvM | 826 / 136 | 1,070 / 168 | −2.15 | +0.84 | +6.67 | −4.80 | [−2.51, +2.25] | [−5.40, +7.72] | does not count | 1 sign flips (net or early); 2 inside random band |
| V-S12 | 1,696 / 4,301 | 1,969 / 5,318 | −0.04 | −0.09 | +1.19 | +0.43 | [−0.63, +0.70] | [−2.27, +2.13] | does not count | 2 inside random band |
| V-S15 | 1,384 / 4,613 | 1,626 / 5,661 | +0.18 | +0.12 | +0.87 | −0.13 | [−0.61, +0.47] | [−1.34, +2.38] | does not count | 1 sign flips (net or early); 2 inside random band |
| V-S20 | 1,000 / 4,997 | 1,181 / 6,106 | −0.18 | −0.07 | +1.06 | +0.15 | [−0.64, +0.59] | [−1.39, +1.21] | does not count | 2 inside random band |
| V-CL | 53 / 5,944 | 52 / 7,235 | −1.02 | −0.76 | +7.65 | +8.09 | [−3.05, +2.79] | [−8.10, +13.49] | does not count | 2 inside random band; 3 a side < 100 |
| V-PART | 1,407 / 4,590 | 1,648 / 5,639 | +0.07 | +0.14 | +1.12 | −0.13 | [−0.79, +0.61] | [−1.27, +2.50] | does not count | 1 sign flips (net or early); 2 inside random band |
| V-DRY | 2,572 / 3,425 | 3,235 / 4,052 | +0.14 | −0.09 | −1.85 | −0.95 | [−0.64, +0.82] | [−1.48, +2.47] | does not count | 1 sign flips (net or early); 2 inside random band |
| V-OBV | 4,749 / 1,248 | 5,819 / 1,468 | +0.28 | +0.01 | +0.91 | −0.05 | [−0.92, +0.44] | [−1.67, +1.70] | does not count | 1 sign flips (net or early); 2 inside random band |
| V-CMF | 3,737 / 2,260 | 4,426 / 2,861 | −0.86 | −0.48 | +3.87 | +0.67 | [−0.95, +0.33] | [−1.53, +2.12] | does not count | 2 inside random band |
| V-MFI | 4,793 / 1,204 | 5,883 / 1,404 | +0.58 | +0.41 | −0.29 | −0.77 | [−0.60, +1.30] | [−3.34, +2.86] | does not count | 2 inside random band |
| V-UPV | 4,689 / 1,308 | 5,691 / 1,596 | +0.28 | +0.05 | +1.12 | +0.30 | [−1.05, +0.51] | [−1.86, +3.07] | does not count | 2 inside random band |
| C-VR | 1,193 / 1,204 | 1,392 / 1,538 | −0.10 | −0.16 | +2.16 | +0.75 | [−1.23, +0.51] | [−0.82, +2.33] | does not count | 2 inside random band |
| C-RSI | 1,198 / 1,207 | 1,434 / 1,464 | +0.47 | −0.04 | −2.06 | −2.21 | [−1.19, +1.05] | [−2.48, +3.39] | does not count | 1 sign flips (net or early); 2 inside random band |
| C-MFI | 1,202 / 1,199 | 1,588 / 1,400 | +0.91 | +0.98 | −1.25 | −2.86 | [−0.90, +0.96] | [−2.60, +2.39] | does not count | 2 inside random band |
| C-CMF | 1,194 / 1,194 | 1,540 / 1,591 | −0.83 | −0.59 | +5.19 | +1.53 | [−0.49, +0.89] | [−3.52, +0.62] | **counts (−)** | all hold |
| C-UPV | 1,200 / 1,200 | 1,546 / 1,477 | +0.05 | +0.76 | +1.42 | −2.25 | [−1.59, +0.72] | [−1.60, +4.16] | does not count | 1 sign flips (net or early); 2 inside random band |

Killzone point: earned on 100.0% of S (constant on EGX daily, not tested).

### SYNTHETIC S: P-CONF decomposition (information)

| Group | Period | Trades | WR | Med win | Med loss | Payoff | 0–2% wins | Early stop | Net/trade | G×100 |
|---|---|---|---|---|---|---|---|---|---|---|
| confirmed, entered at the confirming bar | P1 | 4,609 | 62.0% | +9.89% | −14.63% | +0.88 | 2.4% | 35.8% | +2.45% | +1.215 |
| confirmed, entered at the confirming bar | P2 | 5,494 | 62.4% | +9.88% | −14.68% | +0.89 | 2.8% | 35.8% | +2.62% | +1.302 |
| confirmed, entered at the confirming bar | ALL | 10,103 | 62.2% | +9.89% | −14.66% | +0.89 | 2.6% | 35.8% | +2.55% | +1.262 |
| confirmed, entered at the touch | P1 | 4,618 | 66.2% | +10.10% | −14.79% | +0.89 | 2.9% | 31.6% | +3.68% | +2.422 |
| confirmed, entered at the touch | P2 | 5,485 | 66.0% | +9.91% | −14.73% | +0.90 | 3.0% | 32.0% | +3.77% | +2.436 |
| confirmed, entered at the touch | ALL | 10,103 | 66.1% | +10.01% | −14.76% | +0.90 | 2.9% | 31.8% | +3.73% | +2.430 |
| not confirmed, entered at the touch | P1 | 1,372 | 47.8% | +10.02% | −14.95% | +0.82 | 2.3% | 50.1% | −1.93% | −3.190 |
| not confirmed, entered at the touch | P2 | 1,774 | 48.8% | +9.65% | −14.89% | +0.83 | 2.5% | 49.3% | −1.65% | −2.974 |
| not confirmed, entered at the touch | ALL | 3,146 | 48.3% | +9.85% | −14.90% | +0.83 | 2.4% | 49.6% | −1.77% | −3.068 |
| every touch (S with a known outcome), entered at the touch | P1 | 5,990 | 62.0% | +10.09% | −14.83% | +0.88 | 2.8% | 35.8% | +2.39% | +1.137 |
| every touch (S with a known outcome), entered at the touch | P2 | 7,259 | 61.8% | +9.86% | −14.78% | +0.88 | 2.9% | 36.2% | +2.44% | +1.114 |
| every touch (S with a known outcome), entered at the touch | ALL | 13,249 | 61.9% | +9.98% | −14.80% | +0.88 | 2.8% | 36.0% | +2.42% | +1.124 |

### SYNTHETIC S: continuous features by quintile (cuts above)

| Feature | Quintile | Period | Trades | WR | Med win | Med loss | Payoff | 0–2% wins | Early stop | Net/trade | G×100 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| C-VR | Q1 | P1 | 1,204 | 62.4% | +9.95% | −14.88% | +0.87 | 3.7% | 34.4% | +2.44% | +1.212 |
| C-VR | Q1 | P2 | 1,538 | 62.2% | +10.41% | −15.07% | +0.90 | 3.8% | 35.2% | +2.71% | +1.325 |
| C-VR | Q1 | ALL | 2,742 | 62.3% | +10.22% | −15.03% | +0.89 | 3.8% | 34.9% | +2.59% | +1.276 |
| C-VR | Q2 | P1 | 1,203 | 62.6% | +9.85% | −14.52% | +0.89 | 2.2% | 34.7% | +2.64% | +1.409 |
| C-VR | Q2 | P2 | 1,507 | 62.0% | +9.79% | −14.79% | +0.88 | 2.3% | 36.3% | +2.50% | +1.145 |
| C-VR | Q2 | ALL | 2,710 | 62.3% | +9.82% | −14.74% | +0.88 | 2.3% | 35.6% | +2.56% | +1.262 |
| C-VR | Q3 | P1 | 1,194 | 62.2% | +9.82% | −14.70% | +0.83 | 1.9% | 36.3% | +2.13% | +0.913 |
| C-VR | Q3 | P2 | 1,480 | 61.6% | +10.01% | −14.61% | +0.88 | 2.4% | 35.9% | +2.32% | +1.046 |
| C-VR | Q3 | ALL | 2,674 | 61.9% | +9.90% | −14.63% | +0.86 | 2.2% | 36.1% | +2.23% | +0.987 |
| C-VR | Q4 | P1 | 1,203 | 61.3% | +10.47% | −14.58% | +0.90 | 2.7% | 37.2% | +2.43% | +1.129 |
| C-VR | Q4 | P2 | 1,370 | 60.8% | +9.31% | −14.45% | +0.87 | 2.9% | 37.7% | +2.05% | +0.734 |
| C-VR | Q4 | ALL | 2,573 | 61.0% | +9.86% | −14.54% | +0.89 | 2.8% | 37.4% | +2.23% | +0.919 |
| C-VR | Q5 | P1 | 1,193 | 61.4% | +10.38% | −15.43% | +0.88 | 3.3% | 36.5% | +2.34% | +1.027 |
| C-VR | Q5 | P2 | 1,392 | 62.3% | +9.80% | −14.82% | +0.88 | 2.9% | 36.0% | +2.55% | +1.242 |
| C-VR | Q5 | ALL | 2,585 | 61.9% | +9.96% | −14.98% | +0.88 | 3.1% | 36.2% | +2.45% | +1.143 |
| C-RSI | Q1 | P1 | 1,207 | 61.7% | +11.00% | −15.75% | +0.86 | 1.9% | 36.9% | +2.36% | +0.990 |
| C-RSI | Q1 | P2 | 1,464 | 61.0% | +10.58% | −15.67% | +0.88 | 1.8% | 37.8% | +2.35% | +0.843 |
| C-RSI | Q1 | ALL | 2,671 | 61.3% | +10.78% | −15.70% | +0.87 | 1.8% | 37.4% | +2.36% | +0.909 |
| C-RSI | Q2 | P1 | 1,193 | 62.5% | +9.81% | −14.79% | +0.86 | 2.3% | 35.0% | +2.39% | +1.195 |
| C-RSI | Q2 | P2 | 1,442 | 64.5% | +10.05% | −14.85% | +0.86 | 3.0% | 33.9% | +2.99% | +1.714 |
| C-RSI | Q2 | ALL | 2,635 | 63.6% | +9.91% | −14.82% | +0.86 | 2.7% | 34.4% | +2.72% | +1.479 |
| C-RSI | Q3 | P1 | 1,199 | 63.0% | +9.41% | −15.16% | +0.83 | 3.3% | 35.0% | +2.26% | +1.010 |
| C-RSI | Q3 | P2 | 1,441 | 61.8% | +9.37% | −14.83% | +0.87 | 2.4% | 36.4% | +2.26% | +0.975 |
| C-RSI | Q3 | ALL | 2,640 | 62.3% | +9.39% | −14.93% | +0.85 | 2.8% | 35.8% | +2.26% | +0.991 |
| C-RSI | Q4 | P1 | 1,200 | 59.9% | +10.03% | −14.16% | +0.92 | 3.3% | 37.4% | +2.13% | +0.926 |
| C-RSI | Q4 | P2 | 1,506 | 60.6% | +9.69% | −14.23% | +0.91 | 3.1% | 37.1% | +2.25% | +0.975 |
| C-RSI | Q4 | ALL | 2,706 | 60.3% | +9.87% | −14.20% | +0.92 | 3.2% | 37.3% | +2.20% | +0.953 |
| C-RSI | Q5 | P1 | 1,198 | 62.7% | +10.35% | −14.41% | +0.91 | 3.0% | 34.8% | +2.83% | +1.574 |
| C-RSI | Q5 | P2 | 1,434 | 61.1% | +9.71% | −13.96% | +0.90 | 4.1% | 35.6% | +2.31% | +1.023 |
| C-RSI | Q5 | ALL | 2,632 | 61.8% | +9.90% | −14.13% | +0.90 | 3.6% | 35.3% | +2.55% | +1.274 |
| C-MFI | Q1 | P1 | 1,199 | 61.1% | +10.14% | −14.74% | +0.85 | 4.1% | 35.9% | +1.96% | +0.736 |
| C-MFI | Q1 | P2 | 1,400 | 61.6% | +9.66% | −15.02% | +0.84 | 3.0% | 36.9% | +2.07% | +0.697 |
| C-MFI | Q1 | ALL | 2,599 | 61.4% | +9.89% | −14.88% | +0.85 | 3.5% | 36.5% | +2.02% | +0.715 |
| C-MFI | Q2 | P1 | 1,202 | 63.2% | +9.89% | −14.96% | +0.86 | 2.5% | 34.5% | +2.63% | +1.360 |
| C-MFI | Q2 | P2 | 1,420 | 61.6% | +9.62% | −14.80% | +0.87 | 3.0% | 36.3% | +2.26% | +0.996 |
| C-MFI | Q2 | ALL | 2,622 | 62.4% | +9.81% | −14.84% | +0.87 | 2.7% | 35.5% | +2.43% | +1.163 |
| C-MFI | Q3 | P1 | 1,197 | 61.3% | +9.94% | −14.62% | +0.84 | 1.9% | 36.8% | +1.90% | +0.683 |
| C-MFI | Q3 | P2 | 1,452 | 60.3% | +9.66% | −14.57% | +0.90 | 2.1% | 37.5% | +2.14% | +0.831 |
| C-MFI | Q3 | ALL | 2,649 | 60.7% | +9.79% | −14.61% | +0.87 | 2.0% | 37.2% | +2.03% | +0.764 |
| C-MFI | Q4 | P1 | 1,197 | 61.1% | +10.48% | −14.82% | +0.93 | 2.1% | 37.1% | +2.62% | +1.354 |
| C-MFI | Q4 | P2 | 1,427 | 61.9% | +10.20% | −14.86% | +0.89 | 3.1% | 36.4% | +2.56% | +1.236 |
| C-MFI | Q4 | ALL | 2,624 | 61.5% | +10.30% | −14.84% | +0.91 | 2.6% | 36.7% | +2.59% | +1.290 |
| C-MFI | Q5 | P1 | 1,202 | 63.1% | +9.89% | −14.87% | +0.89 | 3.2% | 34.7% | +2.86% | +1.558 |
| C-MFI | Q5 | P2 | 1,588 | 63.4% | +10.00% | −14.59% | +0.90 | 3.2% | 34.1% | +3.06% | +1.691 |
| C-MFI | Q5 | ALL | 2,790 | 63.3% | +9.98% | −14.68% | +0.90 | 3.2% | 34.3% | +2.98% | +1.634 |
| C-CMF | Q1 | P1 | 1,194 | 64.7% | +10.28% | −14.82% | +0.83 | 2.8% | 32.9% | +2.70% | +1.532 |
| C-CMF | Q1 | P2 | 1,591 | 61.1% | +9.63% | −14.75% | +0.91 | 2.8% | 36.4% | +2.42% | +1.036 |
| C-CMF | Q1 | ALL | 2,785 | 62.6% | +9.91% | −14.80% | +0.87 | 2.8% | 34.9% | +2.54% | +1.249 |
| C-CMF | Q2 | P1 | 1,201 | 63.2% | +10.63% | −14.75% | +0.92 | 3.2% | 34.6% | +3.08% | +1.776 |
| C-CMF | Q2 | P2 | 1,412 | 63.4% | +10.12% | −15.06% | +0.90 | 2.6% | 35.0% | +3.07% | +1.685 |
| C-CMF | Q2 | ALL | 2,613 | 63.3% | +10.37% | −14.95% | +0.91 | 2.9% | 34.8% | +3.07% | +1.727 |
| C-CMF | Q3 | P1 | 1,198 | 61.3% | +9.54% | −15.03% | +0.84 | 3.2% | 36.9% | +1.86% | +0.648 |
| C-CMF | Q3 | P2 | 1,425 | 61.2% | +9.76% | −14.70% | +0.90 | 2.5% | 37.0% | +2.40% | +1.072 |
| C-CMF | Q3 | ALL | 2,623 | 61.2% | +9.68% | −14.84% | +0.87 | 2.8% | 36.9% | +2.15% | +0.879 |
| C-CMF | Q4 | P1 | 1,210 | 61.9% | +9.81% | −14.91% | +0.88 | 2.2% | 36.5% | +2.48% | +1.171 |
| C-CMF | Q4 | P2 | 1,319 | 63.6% | +9.58% | −14.81% | +0.83 | 3.0% | 34.4% | +2.49% | +1.240 |
| C-CMF | Q4 | ALL | 2,529 | 62.8% | +9.69% | −14.86% | +0.86 | 2.6% | 35.4% | +2.48% | +1.207 |
| C-CMF | Q5 | P1 | 1,194 | 58.8% | +10.15% | −14.46% | +0.92 | 2.4% | 38.1% | +1.87% | +0.563 |
| C-CMF | Q5 | P2 | 1,540 | 60.0% | +10.18% | −14.59% | +0.87 | 3.4% | 37.9% | +1.83% | +0.554 |
| C-CMF | Q5 | ALL | 2,734 | 59.5% | +10.18% | −14.52% | +0.89 | 3.0% | 38.0% | +1.85% | +0.558 |
| C-UPV | Q1 | P1 | 1,200 | 62.6% | +9.87% | −14.74% | +0.84 | 3.8% | 34.8% | +2.24% | +1.040 |
| C-UPV | Q1 | P2 | 1,477 | 62.1% | +9.67% | −14.60% | +0.88 | 2.6% | 35.8% | +2.53% | +1.166 |
| C-UPV | Q1 | ALL | 2,677 | 62.3% | +9.81% | −14.63% | +0.87 | 3.2% | 35.4% | +2.40% | +1.110 |
| C-UPV | Q2 | P1 | 1,196 | 61.4% | +9.63% | −15.02% | +0.82 | 3.2% | 36.9% | +1.76% | +0.541 |
| C-UPV | Q2 | P2 | 1,384 | 62.9% | +9.40% | −14.95% | +0.87 | 3.0% | 35.3% | +2.59% | +1.267 |
| C-UPV | Q2 | ALL | 2,580 | 62.2% | +9.48% | −14.95% | +0.84 | 3.1% | 36.0% | +2.21% | +0.930 |
| C-UPV | Q3 | P1 | 1,203 | 63.0% | +10.22% | −14.69% | +0.92 | 2.2% | 34.6% | +3.03% | +1.715 |
| C-UPV | Q3 | P2 | 1,480 | 59.1% | +9.84% | −14.84% | +0.85 | 2.0% | 38.6% | +1.42% | +0.142 |
| C-UPV | Q3 | ALL | 2,683 | 60.8% | +9.99% | −14.79% | +0.88 | 2.1% | 36.8% | +2.14% | +0.847 |
| C-UPV | Q4 | P1 | 1,198 | 61.5% | +10.72% | −14.62% | +0.92 | 1.9% | 36.6% | +2.66% | +1.358 |
| C-UPV | Q4 | P2 | 1,400 | 60.5% | +10.10% | −14.73% | +0.91 | 2.3% | 37.8% | +2.28% | +0.934 |
| C-UPV | Q4 | ALL | 2,598 | 61.0% | +10.32% | −14.71% | +0.91 | 2.1% | 37.2% | +2.46% | +1.129 |
| C-UPV | Q5 | P1 | 1,200 | 61.3% | +10.15% | −14.94% | +0.88 | 2.7% | 36.3% | +2.29% | +1.035 |
| C-UPV | Q5 | P2 | 1,546 | 64.2% | +10.32% | −14.74% | +0.91 | 4.4% | 33.6% | +3.29% | +1.975 |
| C-UPV | Q5 | ALL | 2,746 | 63.0% | +10.27% | −14.84% | +0.90 | 3.6% | 34.7% | +2.85% | +1.564 |

### SYNTHETIC S: RSI(14) > 50 × MACD(12,26,9) > signal, 4-way

| Cell | Period | Trades | WR | Med win | Med loss | Payoff | 0–2% wins | Early stop | Net/trade | G×100 |
|---|---|---|---|---|---|---|---|---|---|---|
| both | P1 | 4,549 | 61.6% | +9.85% | −14.75% | +0.87 | 2.8% | 36.0% | +2.25% | +1.004 |
| RSI only | P1 | 826 | 61.9% | +10.01% | −14.70% | +0.88 | 3.1% | 36.1% | +2.40% | +1.142 |
| MACD only | P1 | 136 | 69.1% | +11.13% | −13.17% | +0.92 | 2.9% | 29.4% | +4.55% | +3.480 |
| neither | P1 | 486 | 63.6% | +11.61% | −15.79% | +0.89 | 1.4% | 35.2% | +3.18% | +1.733 |
| both | P2 | 5,487 | 62.3% | +9.88% | −14.60% | +0.91 | 3.1% | 35.4% | +2.76% | +1.439 |
| RSI only | P2 | 1,070 | 59.3% | +8.73% | −14.98% | +0.82 | 2.9% | 39.3% | +1.19% | −0.112 |
| MACD only | P2 | 168 | 55.4% | +10.44% | −15.27% | +0.85 | 1.8% | 44.0% | +0.35% | −1.161 |
| neither | P2 | 562 | 63.2% | +10.52% | −15.90% | +0.80 | 1.4% | 35.4% | +2.23% | +0.827 |
| both | ALL | 10,036 | 62.0% | +9.87% | −14.65% | +0.89 | 3.0% | 35.7% | +2.53% | +1.242 |
| RSI only | ALL | 1,896 | 60.4% | +9.44% | −14.83% | +0.84 | 3.0% | 37.9% | +1.72% | +0.434 |
| MACD only | ALL | 304 | 61.5% | +10.84% | −14.95% | +0.86 | 2.3% | 37.5% | +2.23% | +0.915 |
| neither | ALL | 1,048 | 63.4% | +10.95% | −15.80% | +0.84 | 1.4% | 35.3% | +2.67% | +1.247 |

RSI and MACD disagree on 16.0% of S setups in 2008–2019, 17.0% in 2020–2026, 16.6% overall. When they disagree, D-RvM (RSI-only minus MACD-only) is does not count (1 sign flips (net or early); 2 inside random band); whole-record dNet −0.51 pts, dEarly +0.37 pts.

### SYNTHETIC S: outcome by today's score (points earned of 6; killzone constant; information)

| Score6 | Period | Trades | WR | Med win | Med loss | Payoff | 0–2% wins | Early stop | Net/trade | G×100 |
|---|---|---|---|---|---|---|---|---|---|---|
| 0 | P1 | 49 | 61.2% | +9.00% | −14.03% | +0.91 | 0.0% | 34.7% | +2.24% | +1.188 |
| 0 | P2 | 78 | 53.8% | +10.57% | −16.47% | +0.79 | 1.3% | 43.6% | −0.63% | −1.980 |
| 0 | ALL | 127 | 56.7% | +10.19% | −15.35% | +0.82 | 0.8% | 40.2% | +0.47% | −0.757 |
| 1 | P1 | 192 | 62.0% | +10.99% | −15.17% | +0.79 | 1.6% | 36.5% | +1.71% | +0.548 |
| 1 | P2 | 252 | 62.3% | +10.76% | −15.16% | +0.81 | 2.4% | 36.9% | +2.02% | +0.608 |
| 1 | ALL | 444 | 62.2% | +10.83% | −15.16% | +0.80 | 2.0% | 36.7% | +1.88% | +0.582 |
| 2 | P1 | 400 | 60.8% | +11.20% | −15.47% | +0.93 | 1.5% | 37.3% | +2.69% | +1.228 |
| 2 | P2 | 499 | 65.3% | +9.96% | −15.33% | +0.90 | 3.0% | 34.1% | +3.76% | +2.297 |
| 2 | ALL | 899 | 63.3% | +10.55% | −15.33% | +0.92 | 2.3% | 35.5% | +3.29% | +1.821 |
| 3 | P1 | 962 | 64.8% | +9.55% | −14.86% | +0.87 | 2.6% | 32.7% | +3.08% | +1.845 |
| 3 | P2 | 1,098 | 63.7% | +10.12% | −14.96% | +0.92 | 3.0% | 34.2% | +3.30% | +1.905 |
| 3 | ALL | 2,060 | 64.2% | +9.86% | −14.91% | +0.90 | 2.8% | 33.5% | +3.20% | +1.877 |
| 4 | P1 | 2,323 | 61.0% | +10.09% | −14.85% | +0.89 | 2.6% | 36.7% | +2.22% | +0.962 |
| 4 | P2 | 2,727 | 61.7% | +10.08% | −14.69% | +0.90 | 2.7% | 36.1% | +2.54% | +1.208 |
| 4 | ALL | 5,050 | 61.4% | +10.09% | −14.78% | +0.89 | 2.7% | 36.4% | +2.39% | +1.095 |
| 5 | P1 | 1,691 | 61.6% | +10.03% | −14.67% | +0.85 | 3.4% | 36.5% | +2.05% | +0.816 |
| 5 | P2 | 2,166 | 59.2% | +9.49% | −14.55% | +0.86 | 3.0% | 38.6% | +1.46% | +0.191 |
| 5 | ALL | 3,857 | 60.3% | +9.69% | −14.62% | +0.85 | 3.2% | 37.7% | +1.72% | +0.465 |
| 6 | P1 | 380 | 63.9% | +9.94% | −14.39% | +0.93 | 3.7% | 33.4% | +3.36% | +2.058 |
| 6 | P2 | 467 | 67.0% | +9.18% | −14.47% | +0.86 | 3.4% | 30.8% | +3.59% | +2.355 |
| 6 | ALL | 847 | 65.6% | +9.57% | −14.47% | +0.89 | 3.5% | 32.0% | +3.49% | +2.222 |

## SYNTHETIC Amendment 1: the same features on U (every ONE signal bar, BO / PB / TR, simulated independently)

U: BO 8,293, PB 3,191, TR 2,974 record signal bars (total 14,458). Cuts (pooled U, closed before 2020): C-VR 0.186 / 0.670 / 1.488 / 3.173; C-RSI 63.163 / 69.129 / 73.241 / 77.912; C-MFI 57.572 / 71.119 / 80.847 / 89.422; C-CMF -0.065 / 0.039 / 0.128 / 0.240; C-UPV 0.528 / 0.647 / 0.735 / 0.822.

### SYNTHETIC U pooled

| Feature | n T / F (P1) | n T / F (P2) | dNet P1 | dNet P2 | dEarly P1 | dEarly P2 | Band dNet (P1) | Band dEarly (P1) | Verdict | Reason |
|---|---|---|---|---|---|---|---|---|---|---|
| P-TREND | 7,263 / 0 | 7,195 / 0 | — | — | — | — | [—, —] | [—, —] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| P-RANGE | 7,258 / 5 | 7,188 / 7 | −9.51 | −12.32 | +16.46 | +36.92 | [−14.15, +13.40] | [−44.58, +36.45] | does not count | 2 inside random band; 3 a side < 100 |
| P-HTF | 5,919 / 1,344 | 5,637 / 1,558 | −0.24 | −0.85 | +1.35 | +1.04 | [−0.71, +0.91] | [−2.68, +1.54] | does not count | 2 inside random band |
| P-IDX | 4,844 / 2,419 | 5,891 / 1,304 | −0.19 | +0.39 | +0.41 | +0.09 | [−1.07, +0.74] | [−2.00, +2.18] | does not count | 1 sign flips (net or early); 2 inside random band |
| P-AVWAP | 7,075 / 188 | 6,938 / 257 | −0.69 | −1.53 | +2.47 | +3.95 | [−1.91, +2.00] | [−5.86, +5.05] | does not count | 2 inside random band |
| PT-MOM | 7,121 / 142 | 7,002 / 193 | −1.76 | +1.38 | +2.69 | −3.63 | [−1.96, +2.12] | [−3.88, +4.87] | does not count | 1 sign flips (net or early); 2 inside random band |
| PT-MA | 7,158 / 105 | 7,064 / 131 | −1.01 | +0.41 | +6.06 | −5.19 | [−2.55, +1.88] | [−7.06, +7.36] | does not count | 1 sign flips (net or early); 2 inside random band |
| PT-MAJ | 6,430 / 833 | 6,227 / 968 | −0.08 | −0.86 | +2.11 | +2.04 | [−1.17, +0.90] | [−3.14, +3.63] | does not count | 2 inside random band |
| PT-BRK | 3,377 / 3,886 | 3,647 / 3,548 | −0.26 | −0.92 | −0.71 | +1.99 | [−0.60, +0.74] | [−2.16, +1.67] | does not count | 1 sign flips (net or early); 2 inside random band |
| PT-PART | 2,906 / 4,357 | 2,951 / 4,244 | +0.20 | +0.06 | −0.23 | +0.77 | [−0.57, +0.44] | [−1.62, +1.90] | does not count | 1 sign flips (net or early); 2 inside random band |
| PT-ICHI | 6,673 / 590 | 6,499 / 696 | −0.34 | −0.62 | +3.88 | +1.39 | [−0.89, +0.87] | [−2.59, +2.51] | does not count | 2 inside random band |
| M-RSI9-45 | 7,250 / 13 | 7,176 / 19 | +5.09 | +0.40 | −9.73 | +0.04 | [−9.27, +6.43] | [−22.70, +21.37] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| M-RSI9-50 | 7,221 / 42 | 7,136 / 59 | +4.13 | +1.53 | −11.24 | −3.82 | [−3.54, +2.81] | [−7.47, +9.43] | does not count | 3 a side < 100 |
| M-RSI9-55 | 7,116 / 147 | 7,019 / 176 | −0.38 | +0.70 | +2.48 | −4.12 | [−0.67, +2.01] | [−4.61, +3.40] | does not count | 1 sign flips (net or early); 2 inside random band |
| M-RSI14-45 | 7,256 / 7 | 7,187 / 8 | −4.80 | −1.04 | +22.18 | −0.61 | [−10.64, +9.08] | [−31.91, +24.60] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| M-RSI14-50 | 7,239 / 24 | 7,158 / 37 | −1.83 | +0.70 | +7.30 | −3.67 | [−5.43, +5.86] | [−16.03, +19.15] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| M-RSI14-55 | 7,057 / 206 | 6,925 / 270 | −0.09 | −0.41 | +0.04 | −0.93 | [−1.16, +2.04] | [−6.77, +3.88] | does not count | 1 sign flips (net or early); 2 inside random band |
| M-RSI21-45 | 7,254 / 9 | 7,183 / 12 | −8.40 | −3.04 | +25.37 | +3.56 | [−9.32, +7.76] | [−28.05, +36.50] | does not count | 2 inside random band; 3 a side < 100 |
| M-RSI21-50 | 7,198 / 65 | 7,105 / 90 | −0.94 | +1.01 | +4.17 | −3.15 | [−2.38, +2.70] | [−7.22, +5.60] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| M-RSI21-55 | 6,796 / 467 | 6,612 / 583 | −0.61 | −1.28 | +5.54 | +2.44 | [−1.23, +1.05] | [−3.09, +2.35] | does not count | 2 inside random band |
| M-MACD | 6,399 / 864 | 6,261 / 934 | −0.29 | +1.23 | +1.82 | −1.66 | [−0.66, +0.81] | [−1.98, +2.67] | does not count | 1 sign flips (net or early); 2 inside random band |
| M-MACD8 | 6,474 / 789 | 6,388 / 807 | +0.12 | +1.15 | +0.93 | −2.98 | [−0.70, +1.15] | [−3.05, +2.97] | does not count | 1 sign flips (net or early); 2 inside random band |
| M-STOCH | 5,609 / 1,654 | 5,575 / 1,620 | −0.28 | −0.67 | −0.17 | +2.67 | [−0.24, +1.04] | [−2.72, +0.94] | does not count | 1 sign flips (net or early); 2 inside random band |
| D-RvM | 851 / 11 | 914 / 17 | −3.77 | +0.01 | +7.63 | −2.88 | [−7.17, +6.41] | [−22.52, +20.48] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| V-S12 | 3,362 / 3,901 | 3,353 / 3,842 | −0.08 | −0.02 | +0.54 | +1.02 | [−0.81, +0.54] | [−1.44, +2.03] | does not count | 2 inside random band |
| V-S15 | 2,896 / 4,367 | 2,939 / 4,256 | +0.21 | +0.07 | −0.26 | +0.80 | [−0.61, +0.76] | [−2.50, +1.77] | does not count | 1 sign flips (net or early); 2 inside random band |
| V-S20 | 2,316 / 4,947 | 2,350 / 4,845 | +0.06 | +0.16 | −0.07 | +0.39 | [−0.61, +0.55] | [−1.50, +1.94] | does not count | 1 sign flips (net or early); 2 inside random band |
| V-CL | 28 / 7,235 | 35 / 7,160 | −0.30 | −2.20 | +2.85 | +6.00 | [−5.34, +4.03] | [−14.35, +12.05] | does not count | 2 inside random band; 3 a side < 100 |
| V-PART | 2,906 / 4,357 | 2,951 / 4,244 | +0.20 | +0.06 | −0.23 | +0.77 | [−0.56, +0.73] | [−1.59, +1.74] | does not count | 1 sign flips (net or early); 2 inside random band |
| V-DRY | 2,562 / 4,701 | 2,437 / 4,758 | +0.06 | −0.11 | −1.85 | −2.17 | [−0.70, +0.43] | [−2.66, +1.76] | does not count | 1 sign flips (net or early); 2 inside random band |
| V-OBV | 6,420 / 843 | 6,315 / 880 | +0.38 | +0.57 | +0.17 | +0.21 | [−0.87, +0.46] | [−2.17, +3.07] | does not count | 2 inside random band |
| V-CMF | 4,971 / 2,292 | 4,838 / 2,357 | −0.61 | −0.77 | +2.06 | +1.29 | [−0.34, +0.68] | [−1.60, +1.41] | **counts (−)** | all hold |
| V-MFI | 6,319 / 944 | 6,278 / 917 | +0.59 | −0.12 | −0.48 | +4.41 | [−0.72, +0.71] | [−1.73, +2.35] | does not count | 1 sign flips (net or early); 2 inside random band |
| V-UPV | 6,068 / 1,195 | 5,939 / 1,256 | +0.66 | +0.27 | −0.85 | +1.96 | [−0.68, +0.49] | [−1.41, +2.10] | does not count | 1 sign flips (net or early); 2 inside random band |
| C-VR | 1,450 / 1,463 | 1,468 / 1,463 | −0.22 | −0.64 | +0.66 | +3.22 | [−0.66, +0.52] | [−1.77, +1.88] | does not count | 2 inside random band |
| C-RSI | 1,448 / 1,457 | 1,385 / 1,858 | −0.04 | −0.63 | +2.28 | +0.94 | [−0.95, +1.31] | [−2.98, +2.25] | does not count | 2 inside random band |
| C-MFI | 1,450 / 1,454 | 1,478 / 1,427 | +0.89 | +0.98 | −1.28 | −1.35 | [−1.05, +0.75] | [−2.92, +2.61] | does not count | 2 inside random band |
| C-CMF | 1,450 / 1,454 | 1,528 / 1,570 | −0.11 | −1.11 | +1.62 | +2.23 | [−0.84, +0.96] | [−3.40, +2.13] | does not count | 2 inside random band |
| C-UPV | 1,449 / 1,447 | 1,451 / 1,516 | +1.05 | +0.79 | −2.26 | +0.18 | [−1.11, +0.76] | [−1.60, +2.06] | does not count | 1 sign flips (net or early) |

### SYNTHETIC U BO

| Feature | n T / F (P1) | n T / F (P2) | dNet P1 | dNet P2 | dEarly P1 | dEarly P2 | Band dNet (P1) | Band dEarly (P1) | Verdict | Reason |
|---|---|---|---|---|---|---|---|---|---|---|
| P-TREND | 4,486 / 0 | 3,807 / 0 | — | — | — | — | [—, —] | [—, —] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| P-RANGE | 4,481 / 5 | 3,800 / 7 | −9.41 | −12.70 | +17.07 | +38.05 | [−14.12, +8.08] | [−13.48, +37.07] | does not count | 2 inside random band; 3 a side < 100 |
| P-HTF | 4,040 / 446 | 3,365 / 442 | −1.06 | −0.25 | +2.80 | −1.82 | [−0.92, +1.67] | [−3.21, +4.13] | does not count | 1 sign flips (net or early); 2 inside random band |
| P-IDX | 3,007 / 1,479 | 3,144 / 663 | −0.34 | +0.73 | +0.60 | −1.13 | [−0.60, +0.66] | [−2.13, +1.79] | does not count | 1 sign flips (net or early); 2 inside random band |
| P-AVWAP | 4,486 / 0 | 3,807 / 0 | — | — | — | — | [—, —] | [—, —] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| PT-MOM | 4,457 / 29 | 3,768 / 39 | −4.26 | +3.58 | −0.89 | −16.03 | [−2.04, +4.40] | [−10.12, +6.46] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| PT-MA | 4,486 / 0 | 3,807 / 0 | — | — | — | — | [—, —] | [—, —] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| PT-MAJ | 4,431 / 55 | 3,780 / 27 | +0.07 | +0.69 | +4.37 | +8.41 | [−4.39, +2.47] | [−8.68, +15.06] | does not count | 2 inside random band; 3 a side < 100 |
| PT-BRK | 1,991 / 2,495 | 1,861 / 1,946 | −0.35 | −0.97 | −0.51 | +2.22 | [−0.62, +0.53] | [−1.72, +1.74] | does not count | 1 sign flips (net or early); 2 inside random band |
| PT-PART | 1,845 / 2,641 | 1,615 / 2,192 | +0.14 | +0.03 | −1.06 | +0.38 | [−0.76, +0.55] | [−2.60, +1.75] | does not count | 1 sign flips (net or early); 2 inside random band |
| PT-ICHI | 4,486 / 0 | 3,807 / 0 | — | — | — | — | [—, —] | [—, —] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| M-RSI9-45 | 4,486 / 0 | 3,807 / 0 | — | — | — | — | [—, —] | [—, —] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| M-RSI9-50 | 4,486 / 0 | 3,807 / 0 | — | — | — | — | [—, —] | [—, —] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| M-RSI9-55 | 4,486 / 0 | 3,807 / 0 | — | — | — | — | [—, —] | [—, —] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| M-RSI14-45 | 4,486 / 0 | 3,807 / 0 | — | — | — | — | [—, —] | [—, —] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| M-RSI14-50 | 4,486 / 0 | 3,807 / 0 | — | — | — | — | [—, —] | [—, —] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| M-RSI14-55 | 4,486 / 0 | 3,807 / 0 | — | — | — | — | [—, —] | [—, —] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| M-RSI21-45 | 4,486 / 0 | 3,807 / 0 | — | — | — | — | [—, —] | [—, —] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| M-RSI21-50 | 4,486 / 0 | 3,807 / 0 | — | — | — | — | [—, —] | [—, —] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| M-RSI21-55 | 4,486 / 0 | 3,807 / 0 | — | — | — | — | [—, —] | [—, —] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| M-MACD | 4,154 / 332 | 3,566 / 241 | −1.34 | +2.00 | +4.88 | −2.42 | [−1.37, +1.07] | [−1.68, +3.44] | does not count | 1 sign flips (net or early); 2 inside random band |
| M-MACD8 | 4,152 / 334 | 3,556 / 251 | −0.62 | +2.90 | +3.80 | −7.53 | [−1.48, +1.82] | [−4.40, +3.73] | does not count | 1 sign flips (net or early); 2 inside random band |
| M-STOCH | 3,546 / 940 | 3,013 / 794 | −0.09 | −0.44 | −0.64 | +2.00 | [−0.91, +0.91] | [−2.76, +2.92] | does not count | 1 sign flips (net or early); 2 inside random band |
| D-RvM | 332 / 0 | 241 / 0 | — | — | — | — | [—, —] | [—, —] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| V-S12 | 2,142 / 2,344 | 1,840 / 1,967 | −0.41 | −0.08 | +0.31 | +0.75 | [−0.57, +0.50] | [−2.27, +2.10] | does not count | 2 inside random band |
| V-S15 | 1,842 / 2,644 | 1,613 / 2,194 | +0.15 | +0.01 | −1.15 | +0.47 | [−0.25, +0.62] | [−2.07, +1.37] | does not count | 1 sign flips (net or early); 2 inside random band |
| V-S20 | 1,468 / 3,018 | 1,302 / 2,505 | +0.18 | +0.14 | −1.51 | −0.18 | [−0.57, +1.02] | [−2.56, +0.87] | does not count | 2 inside random band |
| V-CL | 7 / 4,479 | 9 / 3,798 | −9.35 | −2.09 | +34.43 | +6.48 | [−8.66, +9.28] | [−37.08, +25.71] | does not count | 3 a side < 100 |
| V-PART | 1,845 / 2,641 | 1,615 / 2,192 | +0.14 | +0.03 | −1.06 | +0.38 | [−0.53, +0.62] | [−2.17, +1.01] | does not count | 1 sign flips (net or early); 2 inside random band |
| V-DRY | 1,570 / 2,916 | 1,267 / 2,540 | +0.30 | +0.33 | −1.04 | −3.93 | [−0.63, +0.42] | [−1.73, +1.98] | does not count | 2 inside random band |
| V-OBV | 4,134 / 352 | 3,525 / 282 | +0.52 | +1.17 | −1.41 | +1.57 | [−1.11, +1.38] | [−2.76, +3.99] | does not count | 1 sign flips (net or early); 2 inside random band |
| V-CMF | 3,335 / 1,151 | 2,851 / 956 | −0.68 | −0.18 | +2.15 | +0.43 | [−1.14, +0.86] | [−2.49, +2.83] | does not count | 2 inside random band |
| V-MFI | 4,071 / 415 | 3,517 / 290 | +0.80 | +0.56 | +0.20 | +4.54 | [−1.72, +1.99] | [−5.25, +4.81] | does not count | 2 inside random band |
| V-UPV | 3,950 / 536 | 3,359 / 448 | +0.91 | +1.40 | −2.84 | +1.05 | [−1.16, +1.15] | [−2.10, +3.44] | does not count | 1 sign flips (net or early); 2 inside random band |
| C-VR | 932 / 858 | 815 / 709 | −0.05 | −1.37 | −1.49 | +4.69 | [−0.72, +1.17] | [−4.80, +1.26] | does not count | 1 sign flips (net or early); 2 inside random band |
| C-RSI | 1,335 / 17 | 1,248 / 24 | −9.03 | +5.79 | +0.44 | −13.22 | [−3.26, +7.50] | [−24.30, +16.27] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| C-MFI | 1,077 / 656 | 1,034 / 497 | +0.98 | +2.17 | −1.36 | −3.18 | [−1.47, +0.78] | [−2.69, +3.86] | does not count | 2 inside random band |
| C-CMF | 1,022 / 688 | 1,008 / 607 | −0.34 | −0.05 | +1.03 | −0.35 | [−1.53, +1.52] | [−3.62, +3.82] | does not count | 1 sign flips (net or early); 2 inside random band |
| C-UPV | 1,090 / 667 | 1,013 / 558 | +1.45 | +1.96 | −4.70 | −1.18 | [−1.40, +0.89] | [−2.56, +3.52] | **counts (+)** | all hold |

### SYNTHETIC U PB

| Feature | n T / F (P1) | n T / F (P2) | dNet P1 | dNet P2 | dEarly P1 | dEarly P2 | Band dNet (P1) | Band dEarly (P1) | Verdict | Reason |
|---|---|---|---|---|---|---|---|---|---|---|
| P-TREND | 1,454 / 0 | 1,737 / 0 | — | — | — | — | [—, —] | [—, —] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| P-RANGE | 1,454 / 0 | 1,737 / 0 | — | — | — | — | [—, —] | [—, —] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| P-HTF | 994 / 460 | 1,203 / 534 | −0.01 | −0.18 | −0.14 | −0.92 | [−1.20, +1.55] | [−4.23, +2.70] | does not count | 2 inside random band |
| P-IDX | 951 / 503 | 1,414 / 323 | +0.43 | −0.11 | −2.61 | +2.39 | [−1.76, +0.79] | [−3.00, +4.56] | does not count | 1 sign flips (net or early); 2 inside random band |
| P-AVWAP | 1,415 / 39 | 1,682 / 55 | +0.86 | −3.13 | −1.64 | +6.82 | [−4.48, +2.90] | [−7.37, +10.63] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| PT-MOM | 1,417 / 37 | 1,681 / 56 | +0.36 | +3.01 | −1.00 | −3.71 | [−3.21, +3.49] | [−10.12, +11.37] | does not count | 2 inside random band; 3 a side < 100 |
| PT-MA | 1,448 / 6 | 1,728 / 9 | −9.60 | +1.89 | +37.02 | −19.97 | [−7.63, +8.81] | [−23.34, +23.40] | does not count | 1 sign flips (net or early); 3 a side < 100 |
| PT-MAJ | 1,124 / 330 | 1,363 / 374 | −0.41 | +0.93 | +1.04 | −3.58 | [−1.61, +1.60] | [−5.76, +5.46] | does not count | 1 sign flips (net or early); 2 inside random band |
| PT-BRK | 757 / 697 | 987 / 750 | −0.46 | −1.47 | −0.02 | +3.68 | [−1.28, +1.18] | [−4.37, +4.02] | does not count | 1 sign flips (net or early); 2 inside random band |
| PT-PART | 431 / 1,023 | 540 / 1,197 | +0.38 | +0.62 | +0.70 | +1.41 | [−1.19, +1.39] | [−4.20, +4.32] | does not count | 2 inside random band |
| PT-ICHI | 1,312 / 142 | 1,578 / 159 | +0.36 | −1.46 | −0.51 | +0.52 | [−1.42, +2.14] | [−7.50, +7.72] | does not count | 1 sign flips (net or early); 2 inside random band |
| M-RSI9-45 | 1,441 / 13 | 1,718 / 19 | +4.59 | +0.96 | −9.37 | −1.16 | [−9.24, +4.11] | [−16.74, +16.21] | does not count | 2 inside random band; 3 a side < 100 |
| M-RSI9-50 | 1,414 / 40 | 1,678 / 59 | +3.80 | +2.13 | −10.94 | −5.16 | [−2.93, +7.48] | [−18.22, +8.57] | does not count | 2 inside random band; 3 a side < 100 |
| M-RSI9-55 | 1,342 / 112 | 1,597 / 140 | −0.37 | +0.62 | +3.18 | −3.91 | [−1.70, +2.11] | [−5.68, +6.09] | does not count | 1 sign flips (net or early); 2 inside random band |
| M-RSI14-45 | 1,451 / 3 | 1,733 / 4 | −4.38 | +2.18 | +36.94 | −14.34 | [−12.92, +10.17] | [−29.86, +36.94] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| M-RSI14-50 | 1,435 / 19 | 1,712 / 25 | −1.07 | +1.18 | +5.35 | −4.37 | [−10.05, +5.82] | [−16.47, +20.57] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| M-RSI14-55 | 1,351 / 103 | 1,594 / 143 | +0.34 | +0.19 | −0.03 | −3.02 | [−3.03, +2.09] | [−5.16, +6.78] | does not count | 2 inside random band |
| M-RSI21-45 | 1,452 / 2 | 1,736 / 1 | −17.86 | +13.43 | +36.91 | −64.34 | [−17.04, —] | [−15.66, —] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| M-RSI21-50 | 1,445 / 9 | 1,724 / 13 | −3.46 | +1.98 | +14.73 | −10.54 | [−8.44, +10.88] | [−26.23, +36.95] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| M-RSI21-55 | 1,296 / 158 | 1,541 / 196 | +0.75 | −1.62 | +3.01 | −0.60 | [−2.28, +2.02] | [−7.84, +4.96] | does not count | 1 sign flips (net or early); 2 inside random band |
| M-MACD | 1,341 / 113 | 1,584 / 153 | −1.04 | +1.63 | +1.59 | −3.15 | [−2.48, +1.37] | [−8.41, +5.59] | does not count | 1 sign flips (net or early); 2 inside random band |
| M-MACD8 | 1,303 / 151 | 1,564 / 173 | −0.66 | +1.19 | −1.73 | −1.44 | [−2.83, +2.04] | [−6.08, +5.64] | does not count | 1 sign flips (net or early); 2 inside random band |
| M-STOCH | 928 / 526 | 1,123 / 614 | −0.50 | −1.22 | +0.27 | +4.57 | [−1.51, +0.94] | [−3.26, +4.33] | does not count | 2 inside random band |
| D-RvM | 100 / 6 | 133 / 5 | −1.30 | +0.65 | +2.67 | −1.65 | [−10.18, +8.04] | [−23.25, +25.84] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| V-S12 | 496 / 958 | 615 / 1,122 | +0.47 | +0.55 | +0.35 | +0.63 | [−1.76, +1.15] | [−5.40, +5.02] | does not count | 2 inside random band |
| V-S15 | 427 / 1,027 | 536 / 1,201 | +0.46 | +0.65 | +0.53 | +1.53 | [−1.27, +1.09] | [−3.30, +2.58] | does not count | 2 inside random band |
| V-S20 | 307 / 1,147 | 388 / 1,349 | +0.15 | +0.27 | +1.17 | +1.50 | [−1.43, +2.15] | [−5.75, +3.69] | does not count | 2 inside random band |
| V-CL | 12 / 1,442 | 15 / 1,722 | −0.66 | −1.80 | +4.84 | +4.34 | [−4.53, +8.55] | [−24.13, +13.23] | does not count | 2 inside random band; 3 a side < 100 |
| V-PART | 431 / 1,023 | 540 / 1,197 | +0.38 | +0.62 | +0.70 | +1.41 | [−1.12, +1.51] | [−3.38, +2.24] | does not count | 2 inside random band |
| V-DRY | 539 / 915 | 601 / 1,136 | −1.19 | −0.16 | −0.79 | −0.64 | [−0.36, +1.62] | [−4.57, +2.26] | does not count | 2 inside random band |
| V-OBV | 1,229 / 225 | 1,465 / 272 | −0.32 | +0.68 | +2.07 | −0.83 | [−2.49, +2.11] | [−6.46, +7.61] | does not count | 1 sign flips (net or early); 2 inside random band |
| V-CMF | 926 / 528 | 1,082 / 655 | −0.88 | −0.88 | +0.79 | −0.05 | [−1.46, +1.27] | [−2.14, +4.88] | does not count | 1 sign flips (net or early); 2 inside random band |
| V-MFI | 1,236 / 218 | 1,471 / 266 | +1.05 | −0.07 | −3.58 | +2.64 | [−1.29, +1.95] | [−5.66, +4.20] | does not count | 1 sign flips (net or early); 2 inside random band |
| V-UPV | 1,165 / 289 | 1,395 / 342 | +0.07 | +1.21 | −0.63 | −1.43 | [−1.71, +1.54] | [−4.70, +6.81] | does not count | 2 inside random band |
| C-VR | 150 / 390 | 214 / 480 | −0.12 | −0.00 | +4.10 | +1.97 | [−2.33, +2.18] | [−9.19, +6.36] | does not count | 2 inside random band |
| C-RSI | 111 / 524 | 135 / 667 | −0.45 | −0.65 | +2.53 | +2.40 | [−2.90, +2.29] | [−2.12, +8.94] | does not count | 2 inside random band |
| C-MFI | 252 / 356 | 308 / 390 | +0.39 | +0.50 | −1.81 | −0.59 | [−1.62, +2.67] | [−8.31, +4.46] | does not count | 2 inside random band |
| C-CMF | 256 / 344 | 328 / 445 | +0.56 | −1.13 | +0.01 | +0.39 | [−2.10, +1.69] | [−4.74, +6.41] | does not count | 1 sign flips (net or early); 2 inside random band |
| C-UPV | 238 / 349 | 285 / 411 | −0.52 | +0.57 | +0.87 | +0.29 | [−1.51, +1.64] | [−5.26, +7.20] | does not count | 1 sign flips (net or early); 2 inside random band |

### SYNTHETIC U TR

| Feature | n T / F (P1) | n T / F (P2) | dNet P1 | dNet P2 | dEarly P1 | dEarly P2 | Band dNet (P1) | Band dEarly (P1) | Verdict | Reason |
|---|---|---|---|---|---|---|---|---|---|---|
| P-TREND | 1,323 / 0 | 1,651 / 0 | — | — | — | — | [—, —] | [—, —] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| P-RANGE | 1,323 / 0 | 1,651 / 0 | — | — | — | — | [—, —] | [—, —] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| P-HTF | 885 / 438 | 1,069 / 582 | +0.26 | −1.56 | −0.80 | +3.79 | [−1.45, +1.78] | [−5.53, +4.07] | does not count | 1 sign flips (net or early); 2 inside random band |
| P-IDX | 886 / 437 | 1,333 / 318 | −0.40 | +0.24 | +3.18 | +0.10 | [−1.54, +1.31] | [−4.65, +4.86] | does not count | 1 sign flips (net or early); 2 inside random band |
| P-AVWAP | 1,174 / 149 | 1,449 / 202 | −1.08 | −0.71 | +1.19 | +1.66 | [−2.20, +1.79] | [−4.78, +5.70] | does not count | 2 inside random band |
| PT-MOM | 1,247 / 76 | 1,553 / 98 | −1.86 | +0.02 | +3.90 | −0.11 | [−2.44, +2.02] | [−7.63, +7.99] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| PT-MA | 1,224 / 99 | 1,529 / 122 | −0.29 | +0.65 | +1.75 | −5.80 | [−2.62, +2.38] | [−5.59, +10.56] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| PT-MAJ | 875 / 448 | 1,084 / 567 | −0.06 | −1.77 | +0.35 | +3.74 | [−1.72, +1.58] | [−4.89, +4.40] | does not count | 2 inside random band |
| PT-BRK | 629 / 694 | 799 / 852 | +0.39 | −0.42 | −1.96 | +0.11 | [−1.53, +0.46] | [−1.80, +4.81] | does not count | 1 sign flips (net or early); 2 inside random band |
| PT-PART | 630 / 693 | 796 / 855 | −0.05 | −0.18 | +2.48 | +0.85 | [−1.37, +1.11] | [−4.17, +2.42] | does not count | 2 inside random band |
| PT-ICHI | 875 / 448 | 1,114 / 537 | −0.66 | +0.16 | +3.73 | −0.21 | [−0.82, +1.19] | [−3.75, +3.17] | does not count | 1 sign flips (net or early); 2 inside random band |
| M-RSI9-45 | 1,323 / 0 | 1,651 / 0 | — | — | — | — | [—, —] | [—, —] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| M-RSI9-50 | 1,321 / 2 | 1,651 / 0 | +1.87 | — | −16.09 | — | [−26.02, —] | [−34.47, —] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| M-RSI9-55 | 1,288 / 35 | 1,615 / 36 | −1.96 | +3.62 | −0.36 | −11.87 | [−5.04, +4.45] | [−14.19, +19.56] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| M-RSI14-45 | 1,319 / 4 | 1,647 / 4 | −5.29 | −3.45 | +8.97 | +10.64 | [−11.43, +12.94] | [−33.29, +33.97] | does not count | 2 inside random band; 3 a side < 100 |
| M-RSI14-50 | 1,318 / 5 | 1,639 / 12 | −6.52 | +1.14 | +13.99 | −6.10 | [−6.82, —] | [−17.02, +34.02] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| M-RSI14-55 | 1,220 / 103 | 1,524 / 127 | −0.85 | −0.16 | −2.15 | −1.51 | [−1.24, +2.17] | [−8.86, +3.94] | does not count | 2 inside random band |
| M-RSI21-45 | 1,316 / 7 | 1,640 / 11 | −5.62 | −4.23 | +19.76 | +8.40 | [−7.01, +8.77] | [−23.92, +34.07] | does not count | 2 inside random band; 3 a side < 100 |
| M-RSI21-50 | 1,267 / 56 | 1,574 / 77 | −0.39 | +1.26 | +0.01 | −3.51 | [−3.31, +3.31] | [−10.84, +11.25] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| M-RSI21-55 | 1,014 / 309 | 1,264 / 387 | −1.60 | −0.65 | +5.43 | +2.30 | [−1.46, +1.29] | [−3.37, +4.37] | **counts (−)** | all hold |
| M-MACD | 904 / 419 | 1,111 / 540 | +1.30 | +1.28 | −3.77 | −2.66 | [−1.32, +1.57] | [−3.09, +4.19] | does not count | 2 inside random band |
| M-MACD8 | 1,019 / 304 | 1,268 / 383 | +1.67 | +0.23 | −3.34 | −1.90 | [−2.20, +1.07] | [−2.42, +6.29] | **counts (+)** | all hold |
| M-STOCH | 1,135 / 188 | 1,439 / 212 | −1.65 | +0.11 | +2.98 | +0.81 | [−1.08, +2.02] | [−6.11, +2.02] | does not count | 1 sign flips (net or early) |
| D-RvM | 419 / 5 | 540 / 12 | −7.38 | +0.28 | +16.52 | −4.26 | [−10.57, +13.83] | [−63.84, +36.75] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| V-S12 | 724 / 599 | 898 / 753 | +0.14 | −0.18 | +2.53 | +1.75 | [−1.39, +1.59] | [−6.32, +4.50] | does not count | 1 sign flips (net or early); 2 inside random band |
| V-S15 | 627 / 696 | 790 / 861 | −0.16 | −0.12 | +2.79 | +0.64 | [−1.02, +1.31] | [−4.48, +2.30] | does not count | 2 inside random band |
| V-S20 | 541 / 782 | 660 / 991 | −0.77 | +0.35 | +4.50 | +0.49 | [−1.57, +1.29] | [−3.36, +4.32] | does not count | 1 sign flips (net or early); 2 inside random band |
| V-CL | 9 / 1,314 | 11 / 1,640 | +7.64 | −3.58 | −22.98 | +9.91 | [−8.39, +12.48] | [−25.51, +28.74] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| V-PART | 630 / 693 | 796 / 855 | −0.05 | −0.18 | +2.48 | +0.85 | [−1.68, +1.57] | [−4.71, +3.11] | does not count | 2 inside random band |
| V-DRY | 453 / 870 | 569 / 1,082 | +0.71 | −1.09 | −5.95 | +0.36 | [−0.73, +1.07] | [−3.94, +3.65] | does not count | 1 sign flips (net or early); 2 inside random band |
| V-OBV | 1,057 / 266 | 1,325 / 326 | +0.74 | +0.42 | −0.81 | −1.87 | [−1.50, +1.81] | [−3.81, +5.11] | does not count | 2 inside random band |
| V-CMF | 710 / 613 | 905 / 746 | −0.32 | −1.28 | +1.53 | +2.61 | [−1.82, +1.12] | [−2.70, +3.54] | does not count | 2 inside random band |
| V-MFI | 1,012 / 311 | 1,290 / 361 | −0.03 | −0.33 | −1.03 | +4.46 | [−2.23, +1.48] | [−4.59, +7.22] | does not count | 1 sign flips (net or early); 2 inside random band |
| V-UPV | 953 / 370 | 1,185 / 466 | +0.78 | −1.35 | +0.59 | +4.47 | [−1.98, +1.48] | [−4.43, +6.45] | does not count | 1 sign flips (net or early); 2 inside random band |
| C-VR | 368 / 215 | 439 / 274 | −1.39 | +0.87 | +6.22 | −1.10 | [−2.25, +0.83] | [−5.12, +6.02] | does not count | 1 sign flips (net or early); 2 inside random band |
| C-RSI | 2 / 916 | 2 / 1,167 | −9.90 | +19.74 | +17.36 | +14.01 | [−9.43, —] | [−32.75, —] | does not count | 1 sign flips (net or early); 2 inside random band; 3 a side < 100 |
| C-MFI | 121 / 442 | 136 / 540 | +0.73 | −0.90 | −4.04 | −1.54 | [−2.45, +3.77] | [−9.92, +7.33] | does not count | 1 sign flips (net or early); 2 inside random band |
| C-CMF | 172 / 422 | 192 / 518 | −0.64 | −3.10 | +6.12 | +6.44 | [−2.56, +2.29] | [−7.77, +4.10] | does not count | 2 inside random band |
| C-UPV | 121 / 431 | 153 / 547 | +2.46 | +0.67 | −4.46 | −2.66 | [−2.31, +1.37] | [−4.04, +7.43] | **counts (+)** | all hold |

### SYNTHETIC U pooled: source-specific check (counts pooled, whole-record dNet sign per source)

| Feature | Pooled verdict | dNet whole: pooled | BO | PB | TR | Label |
|---|---|---|---|---|---|---|
| V-CMF | **counts (−)** | −0.69 | −0.46 | −0.89 | −0.85 | unified-gate candidate |

### SYNTHETIC U BO: outcome by today's score (points earned of 6; information)

| Score6 | Period | Trades | WR | Med win | Med loss | Payoff | 0–2% wins | Early stop | Net/trade | G×100 |
|---|---|---|---|---|---|---|---|---|---|---|
| 3 | P1 | 27 | 66.7% | +8.70% | −13.79% | +0.91 | 3.7% | 33.3% | +3.73% | +2.702 |
| 3 | P2 | 25 | 44.0% | +11.21% | −12.87% | +1.00 | 0.0% | 52.0% | −1.65% | −2.749 |
| 3 | ALL | 52 | 55.8% | +9.08% | −13.25% | +0.94 | 1.9% | 42.3% | +1.15% | +0.082 |
| 4 | P1 | 1,669 | 60.7% | +11.10% | −14.32% | +0.99 | 2.4% | 37.0% | +3.00% | +1.630 |
| 4 | P2 | 1,308 | 61.6% | +9.51% | −14.20% | +0.92 | 3.1% | 36.3% | +2.60% | +1.368 |
| 4 | ALL | 2,977 | 61.1% | +10.40% | −14.24% | +0.96 | 2.7% | 36.7% | +2.82% | +1.515 |
| 5 | P1 | 1,801 | 59.9% | +10.58% | −14.39% | +0.94 | 3.0% | 38.2% | +2.30% | +0.998 |
| 5 | P2 | 1,513 | 58.4% | +10.06% | −14.15% | +0.91 | 2.9% | 38.8% | +1.63% | +0.415 |
| 5 | ALL | 3,314 | 59.2% | +10.39% | −14.31% | +0.92 | 3.0% | 38.5% | +2.00% | +0.732 |
| 6 | P1 | 989 | 62.7% | +10.08% | −14.20% | +0.92 | 2.5% | 35.2% | +2.89% | +1.700 |
| 6 | P2 | 961 | 59.1% | +9.98% | −14.47% | +0.91 | 3.3% | 38.6% | +1.86% | +0.610 |
| 6 | ALL | 1,950 | 60.9% | +10.06% | −14.32% | +0.92 | 2.9% | 36.9% | +2.38% | +1.163 |

### SYNTHETIC U PB: outcome by today's score (points earned of 6; information)

| Score6 | Period | Trades | WR | Med win | Med loss | Payoff | 0–2% wins | Early stop | Net/trade | G×100 |
|---|---|---|---|---|---|---|---|---|---|---|
| 4 | P1 | 881 | 61.5% | +9.99% | −15.05% | +0.88 | 3.2% | 36.2% | +2.33% | +1.021 |
| 4 | P2 | 942 | 62.5% | +10.42% | −14.39% | +0.95 | 2.3% | 34.7% | +3.17% | +1.825 |
| 4 | ALL | 1,823 | 62.0% | +10.16% | −14.68% | +0.92 | 2.7% | 35.4% | +2.76% | +1.436 |
| 5 | P1 | 473 | 59.2% | +9.97% | −14.70% | +0.85 | 3.6% | 38.1% | +1.42% | +0.163 |
| 5 | P2 | 661 | 60.2% | +10.33% | −14.69% | +0.94 | 2.3% | 37.4% | +2.40% | +1.043 |
| 5 | ALL | 1,134 | 59.8% | +10.20% | −14.70% | +0.90 | 2.8% | 37.7% | +2.00% | +0.676 |
| 6 | P1 | 100 | 59.0% | +10.84% | −14.94% | +1.02 | 3.0% | 37.0% | +2.82% | +1.337 |
| 6 | P2 | 134 | 63.4% | +9.91% | −15.38% | +0.94 | 2.2% | 34.3% | +3.58% | +2.019 |
| 6 | ALL | 234 | 61.5% | +10.13% | −15.20% | +0.98 | 2.6% | 35.5% | +3.26% | +1.727 |

### SYNTHETIC U TR: outcome by today's score (points earned of 6; information)

| Score6 | Period | Trades | WR | Med win | Med loss | Payoff | 0–2% wins | Early stop | Net/trade | G×100 |
|---|---|---|---|---|---|---|---|---|---|---|
| 0 | P1 | 2 | 50.0% | +21.19% | −13.27% | +1.60 | 0.0% | 50.0% | +3.96% | +2.494 |
| 0 | P2 | 3 | 66.7% | +24.41% | −11.42% | +2.14 | 33.3% | 33.3% | +12.47% | +9.215 |
| 0 | ALL | 5 | 60.0% | +21.19% | −12.34% | +1.89 | 20.0% | 40.0% | +9.07% | +6.527 |
| 1 | P1 | 37 | 70.3% | +8.89% | −15.03% | +0.76 | 2.7% | 27.0% | +3.45% | +2.451 |
| 1 | P2 | 40 | 50.0% | +9.54% | −12.93% | +0.87 | 0.0% | 50.0% | −1.04% | −2.890 |
| 1 | ALL | 77 | 59.7% | +9.22% | −14.83% | +0.79 | 1.3% | 39.0% | +1.12% | −0.324 |
| 2 | P1 | 87 | 69.0% | +10.89% | −13.39% | +0.99 | 1.1% | 25.3% | +5.10% | +3.759 |
| 2 | P2 | 120 | 70.0% | +10.21% | −14.00% | +0.93 | 5.0% | 28.3% | +4.86% | +3.643 |
| 2 | ALL | 207 | 69.6% | +10.30% | −13.90% | +0.95 | 3.4% | 27.1% | +4.96% | +3.692 |
| 3 | P1 | 205 | 62.0% | +9.12% | −14.57% | +0.92 | 3.4% | 35.6% | +2.71% | +1.464 |
| 3 | P2 | 269 | 62.1% | +10.61% | −15.22% | +0.94 | 2.6% | 35.7% | +2.98% | +1.614 |
| 3 | ALL | 474 | 62.0% | +9.88% | −15.15% | +0.93 | 3.0% | 35.7% | +2.86% | +1.549 |
| 4 | P1 | 463 | 63.1% | +9.66% | −14.53% | +0.82 | 3.9% | 35.0% | +2.21% | +1.053 |
| 4 | P2 | 526 | 63.1% | +10.64% | −14.46% | +0.90 | 3.2% | 34.8% | +2.93% | +1.688 |
| 4 | ALL | 989 | 63.1% | +9.84% | −14.50% | +0.87 | 3.5% | 34.9% | +2.60% | +1.391 |
| 5 | P1 | 372 | 62.4% | +9.62% | −14.58% | +0.92 | 4.0% | 34.7% | +2.88% | +1.554 |
| 5 | P2 | 474 | 61.6% | +9.50% | −14.28% | +0.84 | 3.2% | 36.5% | +2.00% | +0.695 |
| 5 | ALL | 846 | 61.9% | +9.51% | −14.46% | +0.88 | 3.5% | 35.7% | +2.39% | +1.073 |
| 6 | P1 | 157 | 63.1% | +10.28% | −13.60% | +0.99 | 3.2% | 33.1% | +3.38% | +2.225 |
| 6 | P2 | 219 | 61.2% | +8.80% | −14.27% | +0.88 | 2.7% | 37.0% | +2.26% | +0.904 |
| 6 | ALL | 376 | 62.0% | +9.49% | −14.03% | +0.92 | 2.9% | 35.4% | +2.73% | +1.455 |

RSI / MACD disagreement on U: pooled 12.4%, BO 6.9%, PB 7.6%, TR 32.8%.

**Synthetic verdict:** features that count on shuffled prices: S P-CONF, C-CMF; U pooled V-CMF. Rule: none should.

<!-- run time 32 s -->
