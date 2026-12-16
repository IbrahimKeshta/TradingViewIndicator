<!-- r17-trigger-hold.mjs --step phasea | 101 EGX100 + 96 OPEN extra stocks | last EGX30 bar 2026-12-16 -->

## 1. Parity and baseline reproduction

- Parity: r17 engine at the base setting (no hold) 4,764 trades vs round-6 run6(ONE_M, 'r6') 4,764 trades (EGX100 + 96 OPEN extras, all years): 0 differ: **identical**.
- Record chain: chain with ONE every year 4,268 trades vs r6 chain on run6 4,268: 0 differ.
- Published (round 15, data to 2026-12-16): ONE 4,268 trades 2008–2026, WR 61.88%, net +21,479%, total loss −22,873%, loss/trade −5.359%, avg loser −14.058%, median win +11.20%, |median loss| 13.73%, entry streak 16 / 17.9 shuffled mean, exit streak 23 / 22.8, sized 14.55% / −31.08% (alphabetical ties), shuffle mean 13.18% / −35.72%.
- Here: ONE 4,268 trades, WR 61.88%, net +21,479%, net/trade +5.032%, total loss −22,873%, loss/trade −5.359%, avg loser −14.058%, median win +11.20%, avg win +16.79%, |median loss| 13.73%, 0–2% wins 3.51%, entry streak 16 (alphabetical) / 17.9 (shuffled mean, 16…20), exit streak 23 / 22.8, sized 14.55% / -31.08% (alphabetical ties), shuffle mean 13.18% / -35.72%.

- Astra score parity (ONE trades opened 2008+ with long score ≥ t vs astra-check re-run astra-check-rerun.md): 60: 3689 (3689); 65: 3472 (3472); 70: 2941 (2941); 75: 2442 (2442); 80: 1809 (1809) → **identical**.

## 2. After-exit test: SMA20 runner exits and cap exits with / without a fresh ONE trigger (2008–2026 ONE record, EGX100 + 96 OPEN extras, real fills)

ONE record trades: 4,268; SMA20 runner exits ('Target, then Trail'): 2,643; cap exits ('Time' + 'Target, then Time'): 110 (81 before the target, 29 after). Exits measurable (exit bar + 60 inside the data): 2,709 of 2,753.

Trigger = a ONE signal (r9 signalAt) on the same stock at bar j, signal + 2 ≤ j ≤ exit bar x, x − j ≤ k. Measures from the exit close, next 60 bars: +10% before −10% (intraday, same bar = reversal), +20% before −20%, median highest high, and the close-to-close return if held to the next SMA20 exit (a close below SMA20 after a close at or above it) or to the next close below SMA50; both stop at the trade's 3-ATR stop, cap 60 bars. Random-day control: every 5th bar, same stocks, 2008–2026, stop = close − 3 ATR.

### 2a. SMA20 runner exits

| Group | n | +10% before −10% | −10% first | +20% before −20% | Median highest high (60 bars) | Held to next SMA20 exit: median / mean return, median bars | Held to next SMA50 exit: median / mean return, median bars |
|---|---|---|---|---|---|---|---|
| Random-day control | 117,437 | 49.6% | 43.1% | 39.5% | +15.6% | −0.67% / +2.44%, 11 | −0.42% / +2.93%, 2 |
| All runner exits | 2,600 | 52.4% | 43.9% | 42.9% | +17.4% | +0.77% / +2.15%, 12 | −2.64% / +3.40%, 17 |
| k 5 · T0 any trigger | 373 | 51.2% | 45.8% | 38.6% | +15.3% | +0.80% / +1.67%, 11 | −2.60% / +2.58%, 14 |
| k 5 · TB BO trigger | 248 | 50.4% | 47.6% | 37.5% | +15.4% | +0.72% / +0.53%, 12 | −2.70% / +1.35%, 16 |
| k 5 · TA Astra ≥ 70 trigger | 262 | 49.2% | 48.1% | 36.3% | +14.3% | +0.65% / +0.44%, 11 | −2.77% / +1.31%, 13.5 |
| k 5 · latest trigger BO | 235 | 51.1% | 46.8% | 37.4% | +15.0% | +0.70% / +0.32%, 11 | −2.78% / +1.45%, 16 |
| k 5 · latest trigger PB | 116 | 50.9% | 44.8% | 37.9% | +14.6% | +1.12% / +4.11%, 10.5 | −2.35% / +3.71%, 12 |
| k 5 · latest trigger TR | 22 | 54.5% | 40.9% | 54.5% | +24.6% | +0.94% / +3.25%, 7.5 | −1.19% / +8.61%, 11 |
| k 5 · NO trigger | 2,227 | 52.6% | 43.6% | 43.6% | +17.6% | +0.77% / +2.22%, 13 | −2.68% / +3.53%, 17 |
| k 10 · T0 any trigger | 1,131 | 52.3% | 44.1% | 41.3% | +16.7% | +0.95% / +2.15%, 10 | −2.67% / +3.22%, 16 |
| k 10 · TB BO trigger | 890 | 52.4% | 44.5% | 42.6% | +17.5% | +0.97% / +2.24%, 11 | −2.69% / +3.38%, 16 |
| k 10 · TA Astra ≥ 70 trigger | 944 | 51.6% | 45.0% | 41.9% | +16.8% | +0.95% / +2.06%, 11 | −2.76% / +3.05%, 16 |
| k 10 · latest trigger BO | 811 | 52.4% | 44.4% | 43.0% | +17.4% | +0.95% / +1.91%, 11 | −2.84% / +3.23%, 16 |
| k 10 · latest trigger PB | 261 | 52.9% | 42.1% | 36.4% | +14.5% | +0.96% / +3.46%, 10 | −2.27% / +3.48%, 14 |
| k 10 · latest trigger TR | 59 | 47.5% | 49.2% | 39.0% | +15.2% | +0.67% / −0.28%, 10 | −2.69% / +1.97%, 12 |
| k 10 · NO trigger | 1,469 | 52.5% | 43.8% | 44.1% | +17.8% | +0.58% / +2.14%, 14 | −2.62% / +3.53%, 17 |
| k 20 · T0 any trigger | 2,093 | 52.5% | 44.0% | 42.7% | +17.5% | +0.89% / +2.15%, 12 | −2.79% / +3.44%, 17 |
| k 20 · TB BO trigger | 1,782 | 52.8% | 44.1% | 43.3% | +17.9% | +0.91% / +2.21%, 13 | −2.89% / +3.56%, 18 |
| k 20 · TA Astra ≥ 70 trigger | 1,881 | 52.4% | 44.4% | 42.6% | +17.5% | +0.86% / +2.02%, 12 | −2.87% / +3.27%, 17 |
| k 20 · latest trigger BO | 1,565 | 53.0% | 44.0% | 44.0% | +18.1% | +0.89% / +2.03%, 13 | −2.98% / +3.61%, 18 |
| k 20 · latest trigger PB | 431 | 51.3% | 43.2% | 38.5% | +15.3% | +0.92% / +3.03%, 10 | −2.28% / +3.48%, 17 |
| k 20 · latest trigger TR | 97 | 49.5% | 47.4% | 39.2% | +14.6% | +0.67% / +0.22%, 13 | −2.69% / +0.50%, 11 |
| k 20 · NO trigger | 507 | 51.9% | 43.8% | 43.8% | +16.6% | +0.29% / +2.13%, 13 | −1.98% / +3.22%, 14 |

### 2b. Cap exits (120 bars)

| Group | n | +10% before −10% | −10% first | +20% before −20% | Median highest high (60 bars) | Held to next SMA20 exit: median / mean return, median bars | Held to next SMA50 exit: median / mean return, median bars |
|---|---|---|---|---|---|---|---|
| Random-day control | 117,437 | 49.6% | 43.1% | 39.5% | +15.6% | −0.67% / +2.44%, 11 | −0.42% / +2.93%, 2 |
| All cap exits | 109 | 54.1% | 35.8% | 34.9% | +13.5% | −0.73% / +3.06%, 9 | −0.41% / +2.26%, 6 |
| k 5 · T0 any trigger | 20 | 55.0% | 40.0% | 30.0% | +14.8% | −0.90% / +1.83%, 16.5 | −5.42% / +2.72%, 32.5 |
| k 5 · TB BO trigger | 16 | 56.3% | 37.5% | 31.3% | +13.8% | −0.73% / +3.36%, 20 | −3.48% / +5.17%, 34 |
| k 5 · TA Astra ≥ 70 trigger | 17 | 58.8% | 35.3% | 29.4% | +15.6% | −0.91% / +2.22%, 17 | −5.21% / +4.47%, 33 |
| k 5 · latest trigger BO | 16 | 56.3% | 37.5% | 31.3% | +13.8% | −0.73% / +3.36%, 20 | −3.48% / +5.17%, 34 |
| k 5 · latest trigger PB | 3 | 33.3% | 66.7% | 33.3% | +17.1% | −0.89% / −1.25%, 7 | −5.62% / −5.03%, 20 |
| k 5 · latest trigger TR | 1 | 100.0% | 0.0% | 0.0% | +15.6% | −13.38% / −13.38%, 3 | −13.18% / −13.18%, 23 |
| k 5 · NO trigger | 89 | 53.9% | 34.8% | 36.0% | +13.2% | −0.62% / +3.34%, 8 | +0.00% / +2.15%, 2 |
| k 10 · T0 any trigger | 29 | 51.7% | 44.8% | 31.0% | +13.7% | −0.69% / +3.69%, 11 | −1.74% / +3.31%, 30 |
| k 10 · TB BO trigger | 18 | 55.6% | 38.9% | 33.3% | +13.8% | −0.73% / +2.88%, 18.5 | −3.48% / +4.45%, 34 |
| k 10 · TA Astra ≥ 70 trigger | 26 | 53.8% | 42.3% | 30.8% | +13.8% | −0.79% / +2.84%, 12.5 | −3.48% / +2.11%, 30.5 |
| k 10 · latest trigger BO | 18 | 55.6% | 38.9% | 33.3% | +13.8% | −0.73% / +2.88%, 18.5 | −3.48% / +4.45%, 34 |
| k 10 · latest trigger PB | 6 | 33.3% | 66.7% | 33.3% | +13.6% | −1.53% / +4.85%, 5.5 | −6.12% / +4.53%, 17.5 |
| k 10 · latest trigger TR | 5 | 60.0% | 40.0% | 20.0% | +13.0% | −0.32% / +5.23%, 3 | +0.57% / −2.28%, 2 |
| k 10 · NO trigger | 80 | 55.0% | 32.5% | 36.3% | +13.4% | −0.75% / +2.83%, 9 | −0.11% / +1.88%, 2 |
| k 20 · T0 any trigger | 45 | 55.6% | 37.8% | 37.8% | +13.7% | −0.69% / +3.66%, 10 | −1.21% / +4.95%, 26 |
| k 20 · TB BO trigger | 27 | 51.9% | 44.4% | 37.0% | +14.0% | −1.27% / +3.61%, 11 | −1.74% / +3.88%, 33 |
| k 20 · TA Astra ≥ 70 trigger | 38 | 55.3% | 39.5% | 39.5% | +14.8% | −0.90% / +2.75%, 9.5 | −1.59% / +4.48%, 28 |
| k 20 · latest trigger BO | 23 | 56.5% | 39.1% | 39.1% | +14.0% | −0.91% / +3.78%, 16 | −1.74% / +4.86%, 34 |
| k 20 · latest trigger PB | 11 | 54.5% | 45.5% | 45.5% | +17.1% | −0.69% / +4.93%, 14 | −1.04% / +11.94%, 34 |
| k 20 · latest trigger TR | 11 | 54.5% | 27.3% | 27.3% | +11.6% | −0.62% / +2.14%, 5 | −0.78% / −1.88%, 2 |
| k 20 · NO trigger | 64 | 53.1% | 34.4% | 32.8% | +13.4% | −0.75% / +2.64%, 9 | −0.11% / +0.37%, 1 |

## 3. Where the rule can act, and the bars a hold adds

- ONE record trades with ≥ 1 trigger (signal + 2 ≤ j ≤ exit bar): 2,840 of 4,268 (66.5%). Trades with a trigger while NOT yet armed (before the +3 ATR target or no target): 1,814. Trades that ended before the target (Stop / Time): 1,577; of these with a trigger inside: 526 — scopes R and H50 cannot act on them (no runner yet); RC can act only on the 'Time' ones through the cap.

Bars a hold adds per trade (each ONE record trade re-run with the variant exit from the SAME entry; no busy effects, so later entries are not displaced here; information only — outcomes are not shown):

| Scope · trust · k | Trades whose exit changes | Bars added (sum) | Mean bars added per changed trade | Share of ONE record bars |
|---|---|---|---|---|
| R-T0-k5 | 382 | +1,807 | +4.7 | 1.2% |
| R-T0-k10 | 1,149 | +8,579 | +7.5 | 5.7% |
| R-T0-k20 | 2,123 | +41,598 | +19.6 | 27.7% |
| R-TB-k5 | 256 | +935 | +3.7 | 0.6% |
| R-TB-k10 | 905 | +5,932 | +6.6 | 4.0% |
| R-TB-k20 | 1,807 | +30,724 | +17.0 | 20.5% |
| R-TA-k5 | 271 | +990 | +3.7 | 0.7% |
| R-TA-k10 | 961 | +6,506 | +6.8 | 4.3% |
| R-TA-k20 | 1,910 | +33,716 | +17.7 | 22.5% |
| RC-T0-k5 | 432 | +2,598 | +6.0 | 1.7% |
| RC-T0-k10 | 1,202 | +9,703 | +8.1 | 6.5% |
| RC-T0-k20 | 2,184 | +45,429 | +20.8 | 30.3% |
| RC-TB-k5 | 285 | +1,355 | +4.8 | 0.9% |
| RC-TB-k10 | 935 | +6,510 | +7.0 | 4.3% |
| RC-TB-k20 | 1,840 | +32,846 | +17.9 | 21.9% |
| RC-TA-k5 | 314 | +1,614 | +5.1 | 1.1% |
| RC-TA-k10 | 1,006 | +7,363 | +7.3 | 4.9% |
| RC-TA-k20 | 1,961 | +36,423 | +18.6 | 24.3% |
| H50-k10 | 1,112 | +7,628 | +6.9 | 5.1% |
| H50-k20 | 2,072 | +31,359 | +15.1 | 20.9% |

ONE record bars in trades (sum of exit bar − signal bar): 149,911. A trade a hold pushes past the data end counts its bars to the data end.

## 4. Pre-2020 vs 2020+ (exit opened in the period; SMA20 runner exits)

| Group | n | +10% before −10% | −10% first | +20% before −20% | Median highest high (60 bars) | Held to next SMA20 exit: median / mean return, median bars | Held to next SMA50 exit: median / mean return, median bars |
|---|---|---|---|---|---|---|---|
| < 2020 · random-day control | 67,299 | 45.0% | 46.3% | 32.6% | +12.4% | −0.82% / +1.35%, 11 | −0.34% / +1.37%, 1 |
| < 2020 · all runner exits | 1,064 | 45.3% | 49.4% | 32.3% | +12.4% | +0.50% / +1.03%, 14 | −2.92% / +1.61%, 15 |
| < 2020 · k 5 · T0 | 156 | 44.9% | 50.6% | 30.1% | +12.1% | +0.58% / +0.79%, 10.5 | −2.89% / +2.71%, 13 |
| < 2020 · k 5 · TB | 102 | 42.2% | 53.9% | 27.5% | +11.3% | +0.35% / −2.00%, 10.5 | −2.99% / +0.89%, 13.5 |
| < 2020 · k 5 · TA | 95 | 37.9% | 56.8% | 23.2% | +10.4% | −0.04% / −3.29%, 10 | −3.00% / −0.15%, 12 |
| < 2020 · k 5 · NO trigger | 908 | 45.4% | 49.2% | 32.7% | +12.5% | +0.49% / +1.07%, 14 | −2.92% / +1.42%, 15 |
| < 2020 · k 10 · T0 | 457 | 45.3% | 49.2% | 32.2% | +12.5% | +0.80% / +1.48%, 12 | −3.04% / +1.62%, 14 |
| < 2020 · k 10 · TB | 373 | 44.2% | 50.7% | 32.7% | +12.6% | +0.74% / +1.00%, 13 | −3.09% / +1.41%, 15 |
| < 2020 · k 10 · TA | 361 | 42.7% | 51.8% | 31.9% | +12.2% | +0.74% / +0.98%, 12 | −3.27% / +1.28%, 14 |
| < 2020 · k 10 · NO trigger | 607 | 45.3% | 49.6% | 32.5% | +12.3% | +0.36% / +0.69%, 14 | −2.85% / +1.59%, 16 |
| < 2020 · k 20 · T0 | 833 | 45.7% | 49.1% | 32.8% | +12.9% | +0.78% / +1.29%, 13 | −3.11% / +1.67%, 16 |
| < 2020 · k 20 · TB | 708 | 45.5% | 49.6% | 32.8% | +13.0% | +0.72% / +1.14%, 14 | −3.36% / +1.47%, 16 |
| < 2020 · k 20 · TA | 715 | 45.2% | 50.2% | 32.6% | +12.6% | +0.74% / +1.11%, 14 | −3.30% / +1.41%, 16 |
| < 2020 · k 20 · NO trigger | 231 | 43.7% | 50.6% | 30.7% | +10.9% | +0.00% / +0.09%, 14 | −2.45% / +1.37%, 13 |
| 2020+ · random-day control | 50,138 | 55.9% | 38.7% | 48.9% | +20.9% | −0.47% / +3.90%, 11 | −0.53% / +5.01%, 4 |
| 2020+ · all runner exits | 1,536 | 57.3% | 40.1% | 50.2% | +21.8% | +0.92% / +2.92%, 11 | −2.44% / +4.64%, 18 |
| 2020+ · k 5 · T0 | 217 | 55.8% | 42.4% | 44.7% | +18.8% | +0.95% / +2.31%, 11 | −2.29% / +2.48%, 15 |
| 2020+ · k 5 · TB | 146 | 56.2% | 43.2% | 44.5% | +18.9% | +0.95% / +2.30%, 13 | −2.57% / +1.67%, 17 |
| 2020+ · k 5 · TA | 167 | 55.7% | 43.1% | 43.7% | +18.8% | +0.96% / +2.57%, 12 | −2.61% / +2.14%, 15 |
| 2020+ · k 5 · NO trigger | 1,319 | 57.5% | 39.7% | 51.1% | +22.5% | +0.91% / +3.02%, 11 | −2.46% / +4.99%, 18 |
| 2020+ · k 10 · T0 | 674 | 57.0% | 40.7% | 47.5% | +20.0% | +1.03% / +2.61%, 10 | −2.54% / +4.30%, 17 |
| 2020+ · k 10 · TB | 517 | 58.2% | 40.0% | 49.7% | +20.8% | +1.20% / +3.13%, 10 | −2.50% / +4.80%, 17 |
| 2020+ · k 10 · TA | 583 | 57.1% | 40.8% | 48.2% | +20.2% | +1.09% / +2.74%, 10 | −2.56% / +4.14%, 17 |
| 2020+ · k 10 · NO trigger | 862 | 57.5% | 39.7% | 52.3% | +23.3% | +0.75% / +3.16%, 13 | −2.27% / +4.90%, 18 |
| 2020+ · k 20 · T0 | 1,260 | 57.0% | 40.6% | 49.2% | +21.0% | +0.97% / +2.72%, 11 | −2.63% / +4.61%, 18 |
| 2020+ · k 20 · TB | 1,074 | 57.6% | 40.5% | 50.2% | +21.8% | +1.05% / +2.92%, 12 | −2.57% / +4.93%, 19 |
| 2020+ · k 20 · TA | 1,166 | 56.8% | 40.9% | 48.8% | +20.7% | +0.94% / +2.58%, 11 | −2.65% / +4.41%, 18 |
| 2020+ · k 20 · NO trigger | 276 | 58.7% | 38.0% | 54.7% | +24.9% | +0.65% / +3.83%, 10 | −1.72% / +4.77%, 14 |

## 5. The declared drop rule (tool header, committed before this run)

A trust condition T is dropped iff at every k whose T-group of SMA20 runner exits has n ≥ 30, BOTH its +10%-before-−10% share and its median highest high are ≤ those of the no-trigger runner exits at that k (a T with no judgeable k is kept). Scope RC is dropped iff the same holds for cap exits with a T0 trigger vs cap exits without one. If T0 is dropped, H50 goes with it.

| Condition | k | n | +10% first (group / no trigger) | Median high (group / no trigger) | Better on either? |
|---|---|---|---|---|---|
| T0 (runner exits) | 5 | 373 | 51.2% / 52.6% | +15.3% / +17.6% | no |
| T0 (runner exits) | 10 | 1,131 | 52.3% / 52.5% | +16.7% / +17.8% | no |
| T0 (runner exits) | 20 | 2,093 | 52.5% / 51.9% | +17.5% / +16.6% | yes |
| TB (runner exits) | 5 | 248 | 50.4% / 52.6% | +15.4% / +17.6% | no |
| TB (runner exits) | 10 | 890 | 52.4% / 52.5% | +17.5% / +17.8% | no |
| TB (runner exits) | 20 | 1,782 | 52.8% / 51.9% | +17.9% / +16.6% | yes |
| TA (runner exits) | 5 | 262 | 49.2% / 52.6% | +14.3% / +17.6% | no |
| TA (runner exits) | 10 | 944 | 51.6% / 52.5% | +16.8% / +17.8% | no |
| TA (runner exits) | 20 | 1,881 | 52.4% / 51.9% | +17.5% / +16.6% | yes |
| RC (cap exits, T0) | 5 | 20 | 55.0% / 53.9% | +14.8% / +13.2% | n < 30, not judged |
| RC (cap exits, T0) | 10 | 29 | 51.7% / 55.0% | +13.7% / +13.4% | n < 30, not judged |
| RC (cap exits, T0) | 20 | 45 | 55.6% / 53.1% | +13.7% / +13.4% | yes |

Drop decision by the rule: none — every scope and trust condition is kept; the grid stays at 20 variants.

<!-- run time 13 s -->
