<!-- r19-skeptic.mjs | 101 EGX100 + 80 OPEN extras -->

Populations rebuilt: |S| 8709, |S′| 4110, |U| 11605 (researcher: 8,709 / 4,110 / 11,605).

## Check 6: independent Pine RSI / MACD / Stoch (own code, every S, S′ and U item)

Items 24424. RSI flag mismatches (9 settings × items): 0; max |RSI14 own − C-RSI| 4.26e-14.
MACD(12,26,9) mismatches: EMA seeded with first value 0, EMA seeded with SMA 0. MACD(8,17,9): 0 / 0. Stoch K>D: 0.

## Check 3: causality, real data truncation test

96 item bars on 8 stocks (PHAR, COMI, MBSC, ETEL, IRAX, AALR, EASB, MCRO): stockState rerun on bars[0..i] with index bars dated <= bar i; every F(i) key, P-DISP and engine state (touch, riskOk, trend, inRange, score, zone bottom/bar) compared. Differences: 0.
P-CONF true side: 6883 trades; opened at a confirming bar c with i < c <= i+3 and close > open: 6883 (bad 0).

## Checks 1/5: own A3 recomputation (own pairs, cuts, differences, rule; protocol band reproduced with the same seeds)

197 tests (S 41, U 4 × 39). Numeric mismatches vs phase-a.json (d1/d2 dNet, dEarly, n, band): 1 (S:P-CONF band net own [−1.36, +1.22] vs [−0.93, +1.29], d1 +7.04 vs +7.04). Verdict mismatches: 0. Counting: 20 (S:P-TREND, S:P-CONF, S:P-IDX, S:P-DISP, S:PT-MOM, S:M-RSI9-45, S:M-RSI9-55, S:M-RSI14-50, S:M-RSI14-55, S:M-RSI21-50, S:M-RSI21-55, S:M-MACD, S:M-MACD8, U pooled:P-IDX, U pooled:C-RSI, U pooled:C-CMF, U PB:P-HTF, U PB:P-IDX, U TR:P-IDX, U TR:P-AVWAP).

### Every counting test, leg by leg (rule 1: same sign P1/P2 for dNet and dEarly; rule 2: P1 outside band on both; rule 3: min side n)

| Pop | Feature | dNet P1 | dNet P2 | dEarly P1 | dEarly P2 | Band net | Band early | min n | coherent (dNet, dEarly opposite) |
|---|---|---|---|---|---|---|---|---|---|
| S | P-TREND | +1.86 | +1.18 | −4.32 | −1.03 | [−0.60, +0.59] | [−2.02, +1.21] | 1752 | yes |
| S | P-CONF | +7.04 | +6.33 | −16.69 | −19.42 | [−1.36, +1.22] | [−2.51, +2.96] | 855 | yes |
| S | P-IDX | +3.65 | +1.43 | −8.83 | −1.21 | [−1.04, +1.03] | [−2.55, +2.57] | 425 | yes |
| S | P-DISP | +0.80 | +0.35 | −1.75 | −2.28 | [−0.85, +0.78] | [−1.68, +2.50] | 1543 | yes |
| S | PT-MOM | +1.61 | +0.42 | −4.55 | −1.48 | [−1.34, +0.88] | [−2.47, +2.94] | 862 | yes |
| S | M-RSI9-45 | +1.49 | +0.90 | −5.44 | −1.96 | [−1.37, +1.49] | [−4.03, +4.63] | 513 | yes |
| S | M-RSI9-55 | +1.47 | +0.73 | −4.75 | −1.54 | [−0.75, +0.86] | [−2.87, +1.82] | 1072 | yes |
| S | M-RSI14-50 | +1.30 | +0.89 | −5.29 | −2.30 | [−0.78, +1.16] | [−2.37, +2.72] | 564 | yes |
| S | M-RSI14-55 | +1.84 | +1.12 | −6.15 | −2.99 | [−1.10, +1.07] | [−4.03, +2.04] | 1023 | yes |
| S | M-RSI21-50 | +1.56 | +1.69 | −6.65 | −4.32 | [−1.41, +1.40] | [−5.18, +3.79] | 391 | yes |
| S | M-RSI21-55 | +1.69 | +1.32 | −7.02 | −2.50 | [−0.84, +1.12] | [−1.91, +2.00] | 1078 | yes |
| S | M-MACD | +1.37 | +0.22 | −3.99 | −1.82 | [−1.04, +1.14] | [−2.07, +3.14] | 946 | yes |
| S | M-MACD8 | +2.13 | +0.04 | −5.42 | −1.57 | [−1.31, +1.08] | [−2.61, +1.35] | 1121 | yes |
| U pooled | P-IDX | +4.37 | +1.97 | −11.12 | −2.33 | [−1.33, +1.24] | [−2.99, +2.37] | 486 | yes |
| U pooled | C-RSI | +1.82 | +2.76 | −4.88 | −1.00 | [−1.37, +1.37] | [−3.29, +3.09] | 951 | yes |
| U pooled | C-CMF | +1.80 | +0.97 | −3.97 | −0.77 | [−1.50, +1.32] | [−3.14, +2.51] | 951 | yes |
| U PB | P-HTF | +2.27 | +1.01 | −6.56 | −2.21 | [−2.77, +1.30] | [−2.81, +7.58] | 362 | yes |
| U PB | P-IDX | +6.45 | +4.36 | −15.76 | −6.36 | [−2.35, +2.22] | [−3.05, +7.38] | 139 | yes |
| U TR | P-IDX | +2.43 | +1.90 | −6.10 | −2.82 | [−1.63, +1.76] | [−5.43, +4.39] | 163 | yes |
| U TR | P-AVWAP | +2.84 | +4.83 | −7.66 | −10.90 | [−2.85, +2.71] | [−6.59, +4.76] | 120 | yes |

## Check 4: random-band stability and dependence (counting tests + near misses)

Columns: verdict with the protocol 20-seed band; with 200 iid seeds; with 200 coins drawn per stock-month (consecutive setups of one stock share a coin); with 200 coins per calendar month (all stocks in a month share a coin: the null for a market-timing feature). "Chance" = share of 200 persistent random features (coin per stock-month / per month, both periods) that pass the literal A3 rule against the protocol band.

| Pop | Feature | Protocol | 200 iid | Stock-month | Month | Chance (stock-month) | Chance (month) |
|---|---|---|---|---|---|---|---|
| S | P-TREND | counts | counts | counts | — | 5.0% | 26.0% |
| S | P-CONF | counts | counts | counts | counts | 4.0% | 23.0% |
| S | P-IDX | counts | counts | counts | — | 3.0% | 21.0% |
| S | P-DISP | counts | — | — | — | 7.0% | 19.5% |
| S | PT-MOM | counts | counts | counts | — | 5.0% | 23.0% |
| S | PT-MA | — | — | — | — | 2.5% | 22.5% |
| S | M-RSI9-45 | counts | — | — | — | 1.5% | 20.5% |
| S | M-RSI9-50 | — | counts | counts | — | 2.5% | 21.5% |
| S | M-RSI9-55 | counts | counts | counts | — | 7.0% | 23.0% |
| S | M-RSI14-50 | counts | — | — | — | 8.5% | 24.0% |
| S | M-RSI14-55 | counts | counts | counts | — | 3.5% | 17.0% |
| S | M-RSI21-50 | counts | — | — | — | 2.5% | 23.5% |
| S | M-RSI21-55 | counts | counts | counts | — | 5.0% | 22.5% |
| S | M-MACD | counts | counts | — | — | 2.0% | 19.5% |
| S | M-MACD8 | counts | counts | counts | — | 3.5% | 26.0% |
| S | C-UPV | — | — | — | — | 3.5% | 15.0% |
| U pooled | P-IDX | counts | counts | counts | counts | 3.0% | 23.0% |
| U pooled | P-AVWAP | — | — | — | — | 5.5% | 16.5% |
| U pooled | PT-ICHI | — | — | — | — | 3.5% | 25.5% |
| U pooled | M-RSI9-55 | — | — | — | — | 4.5% | 5.0% |
| U pooled | M-RSI14-55 | — | — | — | — | 6.0% | 16.0% |
| U pooled | M-RSI21-55 | — | — | — | — | 3.5% | 22.5% |
| U pooled | M-STOCH | — | — | — | — | 4.5% | 22.5% |
| U pooled | V-S12 | — | — | — | — | 5.0% | 25.5% |
| U pooled | V-S20 | — | — | — | — | 10.0% | 23.5% |
| U pooled | V-OBV | — | — | — | — | 2.0% | 25.0% |
| U pooled | C-RSI | counts | counts | counts | — | 6.0% | 16.5% |
| U pooled | C-CMF | counts | counts | counts | — | 5.5% | 13.0% |
| U BO | V-S12 | — | — | — | — | 7.0% | 20.5% |
| U BO | V-S20 | — | — | — | — | 3.5% | 11.0% |
| U BO | V-DRY | — | — | — | — | 2.0% | 18.0% |
| U BO | C-CMF | — | — | — | — | 7.0% | 11.5% |
| U PB | P-HTF | counts | counts | counts | — | 3.5% | 10.0% |
| U PB | P-IDX | counts | counts | counts | counts | 3.5% | 11.5% |
| U PB | PT-PART | — | — | — | — | 3.0% | 14.5% |
| U PB | M-MACD8 | — | — | — | — | 2.0% | 11.0% |
| U PB | M-STOCH | — | counts | counts | — | 2.0% | 17.5% |
| U PB | V-S12 | — | — | — | — | 2.5% | 12.5% |
| U PB | V-S15 | — | — | — | — | 3.0% | 12.5% |
| U PB | V-PART | — | — | — | — | 3.5% | 19.0% |
| U TR | P-IDX | counts | counts | counts | — | 4.0% | 17.0% |
| U TR | P-AVWAP | counts | counts | counts | — | 2.0% | 6.0% |
| U TR | PT-ICHI | — | — | — | — | 3.5% | 16.0% |
| U TR | M-RSI21-55 | — | — | — | — | 4.5% | 22.0% |
| U TR | M-STOCH | — | — | — | — | 3.0% | 11.0% |
| U TR | V-DRY | — | — | — | — | 0.0% | 12.5% |
| U TR | V-MFI | — | — | — | — | 4.5% | 11.5% |
| U TR | C-VR | — | — | — | — | 1.0% | 3.0% |

Base rate over all 197 tests: a random coin per setup passes the literal A3 rule in 1.9% of draws (expected false counts 3.7 of 197); a random coin per stock-month passes in 2.7% (expected 5.2 of 197).

## Within-month stratified differences (information: is the feature just timing the market?)

| Pop | Feature | dNet P1 raw | dNet P1 within-month | dNet P2 raw | dNet P2 within-month | dEarly P1 raw | dEarly P1 within-month | dEarly P2 raw | dEarly P2 within-month |
|---|---|---|---|---|---|---|---|---|---|
| S | P-TREND | +1.86 | −0.80 | +1.18 | −0.36 | −4.32 | +1.72 | −1.03 | +3.10 |
| S | P-CONF | +7.04 | +5.87 | +6.33 | +5.33 | −16.69 | −11.29 | −19.42 | −16.46 |
| S | P-IDX | +3.65 | −6.15 | +1.43 | +0.95 | −8.83 | +13.36 | −1.21 | +4.83 |
| S | P-DISP | +0.80 | +0.70 | +0.35 | +0.35 | −1.75 | −1.03 | −2.28 | −1.62 |
| S | PT-MOM | +1.61 | −0.84 | +0.42 | −1.12 | −4.55 | +2.48 | −1.48 | +2.76 |
| S | M-RSI9-45 | +1.49 | −1.18 | +0.90 | −0.81 | −5.44 | +2.82 | −1.96 | +3.18 |
| S | M-RSI9-55 | +1.47 | −1.10 | +0.73 | −0.87 | −4.75 | +2.52 | −1.54 | +2.81 |
| S | M-RSI14-50 | +1.30 | −1.48 | +0.89 | −0.88 | −5.29 | +2.77 | −2.30 | +2.82 |
| S | M-RSI14-55 | +1.84 | −0.81 | +1.12 | −0.55 | −6.15 | +1.06 | −2.99 | +1.52 |
| S | M-RSI21-50 | +1.56 | −1.16 | +1.69 | +0.14 | −6.65 | +1.54 | −4.32 | +0.92 |
| S | M-RSI21-55 | +1.69 | −1.02 | +1.32 | +0.07 | −7.02 | +0.20 | −2.50 | +1.24 |
| S | M-MACD | +1.37 | −0.73 | +0.22 | −1.39 | −3.99 | +2.47 | −1.82 | +2.56 |
| S | M-MACD8 | +2.13 | −0.11 | +0.04 | −1.39 | −5.42 | +1.07 | −1.57 | +2.04 |
| U pooled | P-IDX | +4.37 | −4.75 | +1.97 | +0.83 | −11.12 | +15.35 | −2.33 | +5.89 |
| U pooled | C-RSI | +1.82 | +0.80 | +2.76 | +1.26 | −4.88 | −0.52 | −1.00 | +3.01 |
| U pooled | C-CMF | +1.80 | +0.61 | +0.97 | +0.70 | −3.97 | −0.48 | −0.77 | −1.34 |
| U PB | P-HTF | +2.27 | +3.94 | +1.01 | +2.57 | −6.56 | −9.69 | −2.21 | −3.30 |
| U PB | P-IDX | +6.45 | −5.71 | +4.36 | +3.05 | −15.76 | +13.77 | −6.36 | −3.27 |
| U TR | P-IDX | +2.43 | −6.94 | +1.90 | −2.02 | −6.10 | +21.30 | −2.82 | +6.29 |
| U TR | P-AVWAP | +2.84 | +2.01 | +4.83 | +4.66 | −7.66 | −2.49 | −10.90 | −9.91 |

## Win-size quality of the counting tests (whole record, true vs false side)

| Pop | Feature | Side | Trades | WR | Med win | Med loss | Payoff | 0–2% wins | Early stop | Net/trade |
|---|---|---|---|---|---|---|---|---|---|---|
| S | P-TREND | true | 8709 | 59.1% | +11.74% | −14.60% | +1.09 | 2.6% | 37.5% | +3.64% |
| S | P-TREND | false | 4110 | 54.7% | +12.33% | −15.07% | +1.00 | 1.6% | 41.7% | +1.54% |
| S | P-CONF | true | 6883 | 59.6% | +12.11% | −14.95% | +1.18 | 2.3% | 36.9% | +4.70% |
| S | P-CONF | false | 1814 | 40.8% | +11.26% | −14.28% | +1.09 | 2.5% | 55.7% | −2.22% |
| S | P-IDX | true | 7574 | 60.2% | +11.72% | −14.43% | +1.11 | 2.5% | 36.5% | +4.11% |
| S | P-IDX | false | 1135 | 52.1% | +12.00% | −15.29% | +0.98 | 3.3% | 44.4% | +0.48% |
| S | P-DISP | true | 4623 | 61.7% | +12.18% | −14.89% | +1.09 | 2.4% | 35.0% | +4.52% |
| S | P-DISP | false | 4086 | 56.3% | +11.22% | −14.28% | +1.09 | 2.8% | 40.3% | +2.64% |
| S | PT-MOM | true | 6893 | 60.1% | +11.36% | −14.53% | +1.09 | 2.9% | 36.8% | +3.85% |
| S | PT-MOM | false | 1816 | 55.6% | +13.52% | −14.91% | +1.11 | 1.7% | 39.9% | +2.81% |
| S | M-RSI9-45 | true | 7675 | 59.8% | +11.52% | −14.59% | +1.09 | 2.8% | 37.0% | +3.80% |
| S | M-RSI9-45 | false | 1034 | 54.1% | +13.73% | −14.85% | +1.13 | 1.5% | 41.1% | +2.43% |
| S | M-RSI9-55 | true | 6498 | 60.3% | +11.36% | −14.52% | +1.09 | 2.9% | 36.6% | +3.94% |
| S | M-RSI9-55 | false | 2211 | 55.9% | +13.25% | −14.88% | +1.10 | 1.8% | 40.0% | +2.73% |
| S | M-RSI14-50 | true | 7570 | 59.9% | +11.55% | −14.60% | +1.08 | 2.8% | 36.9% | +3.81% |
| S | M-RSI14-50 | false | 1139 | 54.1% | +13.43% | −14.48% | +1.14 | 1.6% | 41.3% | +2.49% |
| S | M-RSI14-55 | true | 6638 | 60.5% | +11.55% | −14.59% | +1.09 | 2.8% | 36.3% | +4.03% |
| S | M-RSI14-55 | false | 2071 | 54.7% | +12.40% | −14.63% | +1.11 | 2.0% | 41.3% | +2.37% |
| S | M-RSI21-50 | true | 7810 | 60.0% | +11.70% | −14.61% | +1.08 | 2.7% | 36.8% | +3.86% |
| S | M-RSI21-50 | false | 899 | 52.1% | +12.43% | −14.45% | +1.14 | 1.9% | 43.7% | +1.71% |
| S | M-RSI21-55 | true | 6510 | 60.7% | +11.80% | −14.73% | +1.08 | 2.7% | 36.1% | +4.09% |
| S | M-RSI21-55 | false | 2199 | 54.7% | +11.66% | −14.10% | +1.11 | 2.4% | 41.6% | +2.30% |
| S | M-MACD | true | 6674 | 60.1% | +11.33% | −14.59% | +1.08 | 2.8% | 36.8% | +3.81% |
| S | M-MACD | false | 2035 | 55.9% | +13.43% | −14.65% | +1.14 | 2.2% | 39.7% | +3.06% |
| S | M-MACD8 | true | 6284 | 60.3% | +11.28% | −14.42% | +1.09 | 3.0% | 36.6% | +3.91% |
| S | M-MACD8 | false | 2425 | 56.1% | +13.18% | −15.21% | +1.10 | 1.6% | 39.9% | +2.92% |
| U pooled | P-IDX | true | 10495 | 63.3% | +11.63% | −14.25% | +1.19 | 3.0% | 33.7% | +5.62% |
| U pooled | P-IDX | false | 1110 | 53.8% | +11.05% | −15.24% | +1.05 | 3.2% | 42.3% | +1.60% |
| U pooled | C-RSI | true | 2185 | 63.8% | +12.63% | −15.94% | +1.20 | 2.6% | 32.5% | +6.52% |
| U pooled | C-RSI | false | 2298 | 61.8% | +10.77% | −13.62% | +1.11 | 3.3% | 35.0% | +4.26% |
| U pooled | C-CMF | true | 3192 | 64.8% | +12.45% | −14.10% | +1.29 | 3.0% | 31.3% | +6.95% |
| U pooled | C-CMF | false | 2729 | 62.7% | +11.05% | −13.08% | +1.23 | 3.9% | 33.5% | +5.48% |
| U PB | P-HTF | true | 1945 | 62.7% | +11.54% | −14.63% | +1.14 | 2.7% | 34.0% | +5.15% |
| U PB | P-HTF | false | 747 | 57.8% | +11.31% | −13.35% | +1.09 | 2.7% | 39.9% | +2.92% |
| U PB | P-IDX | true | 2394 | 62.8% | +11.47% | −14.01% | +1.17 | 2.8% | 34.3% | +5.20% |
| U PB | P-IDX | false | 298 | 49.7% | +11.25% | −15.20% | +0.91 | 2.0% | 47.0% | −0.82% |
| U TR | P-IDX | true | 1965 | 63.8% | +10.81% | −12.79% | +1.19 | 3.8% | 32.8% | +5.41% |
| U TR | P-IDX | false | 445 | 55.7% | +9.89% | −13.87% | +1.04 | 4.7% | 40.2% | +1.95% |
| U TR | P-AVWAP | true | 2158 | 63.5% | +10.75% | −12.98% | +1.18 | 4.1% | 33.1% | +5.24% |
| U TR | P-AVWAP | false | 252 | 52.0% | +8.29% | −13.55% | +1.03 | 2.8% | 43.7% | +0.80% |

## P-CONF, decision-relevant comparison: wait for confirmation (enter at the confirming bar, skip the rest) vs enter every touch

| Period | Wait: n | Wait: net/trade | Wait: early | Every touch: n | net/trade | early | dNet | dEarly |
|---|---|---|---|---|---|---|---|---|
| P1 | 3087 | +3.19% | 42.9% | 4046 | +1.04% | 44.0% | +2.15 | −1.10 |
| P2 | 3796 | +5.93% | 32.0% | 4651 | +5.91% | 31.8% | +0.02 | +0.19 |

The same setups entered at the confirming bar vs at the touch (confirmed group only):

| Period | at confirm: net/trade | at touch: net/trade | at confirm: early | at touch: early |
|---|---|---|---|---|
| P1 | +3.19% | +2.55% | 42.9% | 39.2% |
| P2 | +5.93% | +7.33% | 32.0% | 27.4% |

## U pooled continuous features: source composition of Q5 vs Q1 and the source-stratified difference

| Feature | Period | Q5 share BO/PB/TR | Q1 share BO/PB/TR | raw dNet | source-stratified dNet | raw dEarly | source-stratified dEarly |
|---|---|---|---|---|---|---|---|
| C-CMF | P1 | 67.3% / 19.5% / 13.3% | 40.4% / 25.6% / 34.1% | +1.80 | +1.33 | −3.97 | −3.20 |
| C-CMF | P2 | 73.5% / 16.8% / 9.7% | 30.9% / 30.8% / 38.3% | +0.97 | +0.44 | −0.77 | −1.57 |
| C-RSI | P1 | 90.5% / 9.1% / 0.3% | 1.0% / 36.0% / 63.0% | +1.82 | +0.99 | −4.88 | +5.53 |
| C-RSI | P2 | 92.3% / 7.1% / 0.6% | 1.0% / 40.1% / 58.9% | +2.76 | −0.22 | −1.00 | +4.62 |

## Overlap among the counting S features (phi on S items)

| | P-IDX | P-DISP | PT-MOM | M-RSI9-45 | M-RSI9-55 | M-RSI14-50 | M-RSI14-55 | M-RSI21-50 | M-RSI21-55 | M-MACD | M-MACD8 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| P-IDX | 1.00 | 0.08 | 0.05 | 0.06 | 0.09 | 0.10 | 0.14 | 0.18 | 0.20 | 0.01 | 0.01 |
| P-DISP | 0.08 | 1.00 | 0.06 | 0.05 | 0.05 | 0.05 | 0.06 | 0.07 | 0.07 | 0.08 | 0.07 |
| PT-MOM | 0.05 | 0.06 | 1.00 | 0.71 | 0.76 | 0.74 | 0.68 | 0.54 | 0.53 | 0.81 | 0.74 |
| M-RSI9-45 | 0.06 | 0.05 | 0.71 | 1.00 | 0.63 | 0.85 | 0.66 | 0.63 | 0.58 | 0.61 | 0.57 |
| M-RSI9-55 | 0.09 | 0.05 | 0.76 | 0.63 | 1.00 | 0.66 | 0.85 | 0.52 | 0.67 | 0.64 | 0.69 |
| M-RSI14-50 | 0.10 | 0.05 | 0.74 | 0.85 | 0.66 | 1.00 | 0.69 | 0.75 | 0.66 | 0.54 | 0.52 |
| M-RSI14-55 | 0.14 | 0.06 | 0.68 | 0.66 | 0.85 | 0.69 | 1.00 | 0.60 | 0.80 | 0.56 | 0.57 |
| M-RSI21-50 | 0.18 | 0.07 | 0.54 | 0.63 | 0.52 | 0.75 | 0.60 | 1.00 | 0.58 | 0.36 | 0.36 |
| M-RSI21-55 | 0.20 | 0.07 | 0.53 | 0.58 | 0.67 | 0.66 | 0.80 | 0.58 | 1.00 | 0.41 | 0.42 |
| M-MACD | 0.01 | 0.08 | 0.81 | 0.61 | 0.64 | 0.54 | 0.56 | 0.36 | 0.41 | 1.00 | 0.77 |
| M-MACD8 | 0.01 | 0.07 | 0.74 | 0.57 | 0.69 | 0.52 | 0.57 | 0.36 | 0.42 | 0.77 | 1.00 |

## Today's score on U per source: raw vs within-month stratified (information)

| Source | Split | Period | n T / F | dNet raw | dNet within-month | dEarly raw | dEarly within-month | Med win T / F |
|---|---|---|---|---|---|---|---|---|
| BO | score ≥ 5 vs ≤ 4 | P1 | 1987 / 714 | +1.32 | −0.21 | −4.08 | −0.55 | +11.09 / +11.23 |
| BO | score ≥ 5 vs ≤ 4 | P2 | 3307 / 495 | +0.33 | +0.86 | +3.57 | +3.51 | +12.72 / +11.67 |
| BO | score 6 vs ≤ 5 | P1 | 844 / 1857 | +1.34 | +0.25 | −3.64 | −1.71 | +11.44 / +10.87 |
| BO | score 6 vs ≤ 5 | P2 | 2043 / 1759 | −0.24 | +0.06 | +1.48 | +1.94 | +12.83 / +12.47 |
| PB | score ≥ 5 vs ≤ 4 | P1 | 528 / 581 | −0.94 | −0.83 | −1.17 | −1.39 | +11.28 / +10.06 |
| PB | score ≥ 5 vs ≤ 4 | P2 | 979 / 604 | −0.53 | −0.71 | +3.37 | +3.90 | +12.27 / +11.18 |
| PB | score 6 vs ≤ 5 | P1 | 102 / 1007 | −1.52 | −1.96 | +0.73 | +0.38 | +10.35 / +10.80 |
| PB | score 6 vs ≤ 5 | P2 | 270 / 1313 | +0.58 | −0.19 | +0.27 | +2.31 | +13.83 / +11.48 |
| TR | score ≥ 5 vs ≤ 4 | P1 | 399 / 575 | +2.15 | +0.57 | −6.79 | −1.14 | +8.21 / +9.14 |
| TR | score ≥ 5 vs ≤ 4 | P2 | 927 / 509 | +2.63 | +1.89 | −1.90 | −0.55 | +12.59 / +10.53 |
| TR | score 6 vs ≤ 5 | P1 | 120 / 854 | +2.09 | +0.57 | −6.10 | −1.46 | +6.95 / +9.01 |
| TR | score 6 vs ≤ 5 | P2 | 409 / 1027 | +2.55 | +2.26 | −0.94 | −0.92 | +12.27 / +11.68 |

<!-- run time 43 s -->
