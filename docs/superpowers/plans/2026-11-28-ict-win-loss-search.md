# ICT EGX Daily: bigger winners vs losers, same or more trades (2026-11-28)

Written **before any result of the new options was read**. Nothing above "Results" is changed after the first run.

## Why

The 2026-11-28 loss autopsy (`docs/backtests/2026-11-28-ict-loss-autopsy.md`) found that the loss is many ordinary stops
(median -6.1%), not a few huge ones; a stopped trade afterwards behaves like a random day in the same stock (so the stop
is not misplaced); 1,054 of the 2,171 no-TP losers first went +0.5R or more; and runners are not carried by trades held
for years. The user wants winners to beat losers by more without losing trades (more trades are welcome), trying entry,
exit, trailing-stop and confirmation ideas.

## Measure (the user's, 2026-11-28)

Same as `standard-report.mjs`: each trade a % of entry (gross scale-out move minus 0.15% per side), trades held across an
unadjusted restructuring left out (`jumpDays` / `spansJump`). Base = `current` (Preset EGX Daily, PB + TR).

- **Main:** Win/Loss = average winning trade % ÷ |average losing trade %|.
- **Guardrails:** R per trade (engine net R, costs on), Profit Factor (% view), trade count.

A candidate **passes** against a reference on a set when all four hold:

1. Win/Loss higher than the reference.
2. R per trade higher than the reference.
3. PF higher than the reference.
4. Trades at least 95% of the reference.

## Data and the order of use

| Set | What | Used |
|---|---|---|
| Tuning | the 101 EGX30/EGX70 stocks of `data/egx-div`, trades **opened before 2020-01-01** | every stage |
| Check | the same stocks, trades opened 2020-01-01 onward | **once**, for the finalist only |
| Final | 60 EGX stocks outside EGX100 (`data/sof/egx-final/*_1D.csv`, dividend-adjusted, full history; the Session Order Flow final-exam set, never run through the ICT engine) | **once**, for the finalist only, after a check pass |

Engines run on full history; the sets are cut by the trade's open date. Search scripts print tuning numbers only.
Honest limit: the tuning and check stocks were opened in earlier ICT tests, so the check is a split-in-time check, not
unseen data. The final set is the only data ICT has never touched.

## Candidates (port-only options, all off by default; defaults leave every trade unchanged)

| Family | Option | Grid | Idea |
|---|---|---|---|
| A. Scale-out | `bankLegs` (thirds banked at targets before the rest rides the trail; runner only) | 1, 0 (current 2) | more of the winner rides |
| B. Targets | `minTargetR` (PB) and `trailMinTargetR` (TR) together | 1.5, 2.0 (current 1.0) | TP1 further out |
| B. Targets | `tpAtrMult` k: TP_n = TP_(n-1) + k x ATR, TP1 floored at the min-target R | 1.5, 2, 3 | ATR targets instead of swing highs |
| C. Trail | `trailBufferMult` (ATR buffer of the structural trail; initial stop unchanged) | 0.5, 1.0 (current 0.25) | looser trail |
| C. Trail | `trailTier` | Internal (current Major) | tighter trail, for completeness |
| C. Trail | `runnerAtrTrail` k: from TP2 on, the stop follows highest high since entry - k x ATR instead of the swing trail | 3, 4, 6 | runner rides a volatility trail |
| D. CHoCH exit | `invalidationAfterTp`: CHoCH exit once TP1 is hit | off, major (current on) | most top winners ended on a CHoCH |
| E. Breakeven | `beAtR` x: once the high has reached entry + x R, the stop is at least the entry | 0.75, 1.0, 1.5 | the 1,054 losers that went +0.5R first |
| F. TR model | `trailAtrMult` | 2.5, 3 (current 2) | TR entries and stop |
| F. TR model | `trailLookback` | 14, 30 (current 22) | TR entries and stop |
| G. Confirmation used to manage | `scoreRunnerMin` s: trades scoring >= s bank only TP1 (`bankLegs` 1), others as current | 6, 7 | confirmation decides how long to hold, not whether to trade |
| H. More trades | `reentryBars` (existing R1 re-entry after an initial stop) | 5, 10, 20 | shakeouts |
| H. Entry | `minRiskAtr` | 0.75, 1.25 (current 1.0) | stop distance floor |

29 grid points. (Corrected from "25" before the first run: a miscount.)

## Procedure

1. **Stage 1.** Each grid point alone against `current` on Tuning. Every point is reported, pass or fail.
2. **Stage 2.** Passing points ranked by Win/Loss gain. Start from the best; add the next-best passer from a family not
   yet in the combination; keep it only if the combination passes against the combination without it. Repeat down the
   list. (Same family = same option; A and G count as one family.) The result is the finalist.
3. **Robustness on Tuning** (must hold, else the next combination down the stage-2 list is taken, at most three tries):
   the finalist's R-per-trade gain over `current` stays above 0 after removing the one stock with the largest total-R gain
   (from both sides). Try 2 and try 3 rerun step 2 starting from the second- and third-ranked passer instead of the first.
4. **Check** (once): the finalist against `current` on Check, the four conditions.
5. **Final** (once, only after a check pass): the finalist against `current` on Final, the four conditions.

If stage 1 has no passer, or the finalist fails Check or Final, the answer is "no change" and `current` stays. A failed
finalist is not swapped for the runner-up after looking at Check or Final.

## Consequence, decided now

A finalist that passes all three becomes a proposal: a Pine input, the EGX Daily preset change, the engine and ThndrX port,
in a PR the user approves. Nothing reaches Pine before that. A failing option stays port-only or is removed.

## Results

Run 2026-11-28. Before the run, the defaults were confirmed to leave every trade unchanged (trade-level hash of
`egx-daily`, `tv-base`, both sides + TR, and `egx-daily` + re-entry: 14,000+ trades, identical before and after the engine
edit), and each new option was checked mechanically (`bankLegs 0`: gross R = exit move; `bankLegs 1`: TP1 third + two thirds
at the exit; ATR targets at k x ATR steps with the R floor; breakeven never leaves a stop below entry).

**Verdict: the finalist `{"bankLegs":0,"trailAtrMult":2.5,"trailTier":"Internal"}` passes Tuning, Check and Final.**
In words: no partial exits (the whole position rides the trail / CHoCH exit; the TPs become markers), the trailing-stop
model's chandelier at 2.5 ATR instead of 2, and the structural trail on the Internal tier instead of Major.

### Stage 1 (Tuning: EGX100, trades opened before 2020-01-01)

| Candidate | Family | Trades | WR % | PF | Avg win % | Avg loss % | Win/Loss | R/trade | Net % | ΔW/L | ΔR | Pass |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **current** |  | 2001 | 42.6 | 1.70 | +15.79 | -6.90 | 2.29 | 0.384 | 5,532 |  |  |  |
| bankLegs 1 (bank TP1 only, 2/3 ride) | scaleout | 2001 | 39.8 | 1.93 | +19.62 | -6.72 | 2.92 | 0.529 | 7,545 | +0.63 | +0.144 | **PASS** |
| bankLegs 0 (no partials, all rides) | scaleout | 2001 | 35.7 | 2.13 | +26.84 | -6.99 | 3.84 | 0.714 | 10,166 | +1.55 | +0.330 | **PASS** |
| scoreRunnerMin 6 | scaleout | 2001 | 41.6 | 1.85 | +17.78 | -6.85 | 2.60 | 0.471 | 6,789 | +0.31 | +0.087 | **PASS** |
| scoreRunnerMin 7 | scaleout | 2001 | 42.4 | 1.72 | +16.10 | -6.89 | 2.34 | 0.400 | 5,729 | +0.05 | +0.015 | **PASS** |
| min target 1.5R (PB + TR) | minTarget | 2001 | 40.2 | 1.71 | +17.61 | -6.93 | 2.54 | 0.410 | 5,872 | +0.25 | +0.025 | **PASS** |
| min target 2.0R (PB + TR) | minTarget | 2001 | 38.2 | 1.72 | +19.30 | -6.92 | 2.79 | 0.435 | 6,190 | +0.50 | +0.050 | **PASS** |
| ATR targets k=1.5 | tpAtr | 2001 | 47.2 | 1.63 | +12.57 | -6.91 | 1.82 | 0.319 | 4,584 | -0.47 | -0.065 | fail: W/L, R, PF |
| ATR targets k=2 | tpAtr | 2001 | 45.9 | 1.63 | +13.41 | -6.96 | 1.93 | 0.336 | 4,774 | -0.36 | -0.048 | fail: W/L, R, PF |
| ATR targets k=3 | tpAtr | 2001 | 42.1 | 1.68 | +16.10 | -6.97 | 2.31 | 0.393 | 5,503 | +0.02 | +0.008 | fail: PF |
| trail buffer 0.5 ATR | trailBuf | 2001 | 42.6 | 1.70 | +15.79 | -6.90 | 2.29 | 0.384 | 5,526 | -0.00 | -0.000 | fail: W/L, R, PF |
| trail buffer 1.0 ATR | trailBuf | 2001 | 42.6 | 1.70 | +15.79 | -6.90 | 2.29 | 0.384 | 5,526 | -0.00 | -0.000 | fail: W/L, R, PF |
| trail tier Internal | trailTier | 2001 | 42.7 | 1.71 | +15.80 | -6.87 | 2.30 | 0.390 | 5,614 | +0.01 | +0.006 | **PASS** |
| runner ATR trail k=3 from TP2 | runnerAtr | 2205 | 42.4 | 1.55 | +14.72 | -6.99 | 2.11 | 0.316 | 4,882 | -0.18 | -0.069 | fail: W/L, R, PF |
| runner ATR trail k=4 from TP2 | runnerAtr | 2107 | 42.3 | 1.59 | +15.13 | -7.00 | 2.16 | 0.352 | 4,988 | -0.13 | -0.032 | fail: W/L, R, PF |
| runner ATR trail k=6 from TP2 | runnerAtr | 1980 | 42.4 | 1.74 | +16.38 | -6.94 | 2.36 | 0.411 | 5,826 | +0.07 | +0.026 | **PASS** |
| no CHoCH exit after TP1 | invAfterTp | 1723 | 41.3 | 1.85 | +18.05 | -6.84 | 2.64 | 0.451 | 5,912 | +0.35 | +0.067 | fail: n |
| CHoCH exit after TP1 on Major only | invAfterTp | 1726 | 41.2 | 1.86 | +18.14 | -6.83 | 2.66 | 0.454 | 5,965 | +0.37 | +0.070 | fail: n |
| breakeven at +0.75R | be | 2170 | 39.3 | 1.62 | +14.07 | -5.61 | 2.51 | 0.298 | 4,615 | +0.22 | -0.087 | fail: R, PF |
| breakeven at +1.0R | be | 2105 | 42.9 | 1.68 | +14.20 | -6.36 | 2.23 | 0.334 | 5,164 | -0.06 | -0.050 | fail: W/L, R, PF |
| breakeven at +1.5R | be | 2048 | 43.8 | 1.69 | +14.80 | -6.82 | 2.17 | 0.361 | 5,446 | -0.12 | -0.023 | fail: W/L, R, PF |
| TR chandelier 2.5 ATR | trAtr | 2199 | 42.2 | 1.72 | +17.16 | -7.27 | 2.36 | 0.389 | 6,688 | +0.07 | +0.004 | **PASS** |
| TR chandelier 3 ATR | trAtr | 2231 | 43.7 | 1.76 | +17.69 | -7.82 | 2.26 | 0.405 | 7,453 | -0.03 | +0.021 | fail: W/L |
| TR lookback 14 | trLook | 2349 | 43.0 | 1.71 | +15.75 | -6.93 | 2.27 | 0.389 | 6,622 | -0.02 | +0.004 | fail: W/L |
| TR lookback 30 | trLook | 1744 | 42.5 | 1.71 | +16.19 | -6.98 | 2.32 | 0.397 | 4,990 | +0.03 | +0.012 | fail: n |
| re-entry within 5 bars | reentry | 2073 | 42.5 | 1.70 | +15.96 | -6.95 | 2.30 | 0.381 | 5,779 | +0.01 | -0.003 | fail: R, PF |
| re-entry within 10 bars | reentry | 2090 | 42.9 | 1.71 | +16.00 | -7.01 | 2.28 | 0.384 | 5,979 | -0.01 | -0.001 | fail: W/L, R |
| re-entry within 20 bars | reentry | 2098 | 43.0 | 1.72 | +16.04 | -7.03 | 2.28 | 0.383 | 6,055 | -0.01 | -0.002 | fail: W/L, R |
| min risk 0.75 ATR | minRisk | 2110 | 41.5 | 1.65 | +15.60 | -6.71 | 2.32 | 0.354 | 5,385 | +0.03 | -0.030 | fail: R, PF |
| min risk 1.25 ATR | minRisk | 1857 | 43.3 | 1.70 | +15.84 | -7.13 | 2.22 | 0.383 | 5,253 | -0.07 | -0.001 | fail: W/L, R, n |

### Stage 2 (combination, Tuning)

### Try 1: start from "bankLegs 0 (no partials, all rides)"

| Step | Trades | WR % | PF | Avg win % | Avg loss % | Win/Loss | R/trade | Net % | ΔW/L | ΔR | Result |
|---|---|---|---|---|---|---|---|---|---|---|---|
| start: bankLegs 0 (no partials, all rides) | 2001 | 35.7 | 2.13 | +26.84 | -6.99 | 3.84 | 0.714 | 10,166 | +1.55 | +0.330 |  |
| skip min target 2.0R (PB + TR) | 2001 | 35.7 | 2.13 | +26.84 | -6.99 | 3.84 | 0.714 | 10,166 | +1.55 | +0.330 | dropped: W/L, R, PF |
| skip min target 1.5R (PB + TR) | 2001 | 35.7 | 2.13 | +26.84 | -6.99 | 3.84 | 0.714 | 10,166 | +1.55 | +0.330 | dropped: W/L, R, PF |
| add TR chandelier 2.5 ATR | 2199 | 35.9 | 2.18 | +28.56 | -7.34 | 3.89 | 0.729 | 12,185 | +1.60 | +0.345 | kept |
| skip runner ATR trail k=6 from TP2 | 2150 | 34.8 | 2.19 | +29.75 | -7.26 | 4.10 | 0.718 | 12,070 | +1.81 | +0.333 | dropped: R |
| add trail tier Internal | 2199 | 36.1 | 2.20 | +28.50 | -7.31 | 3.90 | 0.738 | 12,321 | +1.61 | +0.354 | kept |

Combination: `{"bankLegs":0,"trailAtrMult":2.5,"trailTier":"Internal"}`. Robustness: without VLMR (largest total-R gain) the R/trade gain is +0.306: holds.

**Finalist:** `{"bankLegs":0,"trailAtrMult":2.5,"trailTier":"Internal"}`

### Check (EGX100, trades opened 2020-01-01 onward, run once)

Finalist: `{"bankLegs":0,"trailAtrMult":2.5,"trailTier":"Internal"}`

| Config | Trades | WR % | PF | Avg win % | Avg loss % | Win/Loss | R/trade | Net % | ΔW/L | ΔR |
|---|---|---|---|---|---|---|---|---|---|---|
| current | 2258 | 46.2 | 1.85 | +14.84 | -6.92 | 2.15 | 0.486 | 7,100 |  |  |
| finalist | 2412 | 38.6 | 2.44 | +28.01 | -7.21 | 3.88 | 0.928 | 15,367 | +1.74 | +0.442 |

**Check: PASS**

### Final (60 stocks outside EGX100, full history, run once)

Finalist: `{"bankLegs":0,"trailAtrMult":2.5,"trailTier":"Internal"}`

| Config | Trades | WR % | PF | Avg win % | Avg loss % | Win/Loss | R/trade | Net % | ΔW/L | ΔR |
|---|---|---|---|---|---|---|---|---|---|---|
| current | 2953 | 47.1 | 2.06 | +16.48 | -7.13 | 2.31 | 0.589 | 11,767 |  |  |
| finalist | 3049 | 41.0 | 2.82 | +30.79 | -7.59 | 4.06 | 1.156 | 24,804 | +1.75 | +0.568 |

**Final: PASS**

### Robustness of the finalist (information only, nothing chosen from it)

| | EGX100 current | EGX100 finalist | Final-60 current | Final-60 finalist |
|---|---|---|---|---|
| Trades | 4,259 | 4,611 | 2,953 | 3,049 |
| Losing streak / Max DD (summed %) | 34 / -616% | 35 / -877% | 19 / -818% | 28 / -1,087% |
| Bars held, median / average | 18 / 29 | 21 / 31 | 19 / 34 | 23 / 36 |
| Net % per 100 bars in a trade | 10.3 | 19.4 | 11.7 | 22.4 |
| Held > 250 bars: trades / share of total win | 3 / 0.7% | 3 / 1.1% | 21 / 5.0% | 18 / 6.2% |
| Top 50 winners: share of total win | 14.6% | 23.3% | 17.2% | 26.3% |
| PF without the top 50 winners | 1.51 | 1.78 | 1.70 | 2.08 |
| R/trade, each trade capped at +10R | 0.408 | 0.528 | 0.542 | 0.740 |
| Median trade R | -0.33 | -0.55 | -0.18 | -0.42 |
| PB: trades / Win/Loss / R | 2,316 / 2.39 / 0.511 | 2,321 / 4.47 / 1.018 | 1,402 / 2.48 / 0.767 | 1,430 / 4.47 / 1.444 |
| TR: trades / Win/Loss / R | 1,943 / 1.99 / 0.351 | 2,290 / 3.37 / 0.655 | 1,551 / 2.11 / 0.427 | 1,619 / 3.69 / 0.902 |
| Entry years with higher R/trade | | 19 of 26 | | 20 of 25 |
| Stocks with higher total R | | 83 of 101 | | 50 of 59 |

The cost: a lower win rate (36-41% instead of 43-47%), a worse median trade, a deeper summed drawdown and, on the final set,
a longer losing streak. The weak years are the flat ones (2010-2012, 2015, 2018-2019). Hold time is barely longer (median
+3 bars), so the gain does not come from holding for years; the return per bar in a trade roughly doubles.

Not done yet (the consequence above): the Pine input and EGX Daily preset change, the strategy twin, the engine preset and the
ThndrX port, in a PR the user approves. The forward log (from 2026-11-21) tracks the old preset; switching the preset changes
what it measures.
