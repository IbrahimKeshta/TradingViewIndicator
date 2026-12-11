# Round 4: exit intelligence (pre-declared 2026-12-11, before any round-4 result)

**Why.** `tools/backtest/research/after-exit.mjs` (commit a8a338a) measured what EGX100 stocks did in the 60 bars after each One Position exit. Control: random days.

| Exit point | +10% before −10% | −10% first | Median further high |
|---|---|---|---|
| Random day | 52% | 43% | +16.6% |
| ⅓ sale at +3 ATR | 63% | 34% | +23.5% |
| SMA20 exit of the rest | 52% | 43% | +17.8% |
| Full stop-out | 50% | 44% | +15.2% |

The partial is sold into strength. The SMA20 exit and the stop carry no reversal information: they behave like random days. The user's request: hold wide trades while the move continues, and exit when the stock actually turns.

**Baseline.** One Position (`ONE_CFG`):
- Entry: BO|PB|TR.
- Initial stop: 3 ATR.
- Sell ⅓ at +3 ATR.
- The rest exits on a close below SMA20.
- 120-bar cap.

Entry and initial stop stay fixed. Only the exit changes, so the initial risk per trade cannot rise.

## Data
- **DISCOVERY:** EGX100 trades opened before 2020. The only set used to build, rank and pick.
- **CONFIRM-1:** EGX100 from 2020 onward. **CONFIRM-2:** the 96 OPEN extra stocks (`research-split.mjs`). Each is checked once per finalist, after the finalists are committed.
- **EXAM (101 stocks):** already used. Run once at the end as a labelled *second look* only.
- The clean test is the forward log.

## Phase A: rank reversal detectors (DISCOVERY only, no trading rules yet)
For every in-trade bar where a detector fires (after the bar where ⅓ was sold, and also before it), measure the next 60 bars from the close, the same way as `after-exit.mjs`. Compare with the random-day control and with in-trade bars where it did not fire.

Detectors (fixed list, causal, close-based):
1. Close below the last confirmed swing low (3/3 pivot).
2. ICT CHoCH down (engine definition).
3. Close below the prior 10-bar low; close below the prior 20-bar low.
4. 3-ATR chandelier (highest close − 3 ATR).
5. Close below SMA20 (today's exit, as the reference); close below SMA50.
6. Weekly close below the 10-week SMA.
7. High-volume down day: close < open, range > 1.5 ATR, volume > 2× the 20-bar average.
8. Lower high + close below the prior bar low after a new 20-bar high (failed continuation).
9. Two-of-N confirmation: any pair from the top 4.

Score = (−10%-first rate) − (control rate). Missed upside (median further high) and the fire rate are reported alongside. A detector qualifies when its score is ≥ +5 points **and** its missed upside is below the control's. The top 3 go to Phase B. If none qualifies, the round reports FAIL here. That is a finding: daily bars can't time EGX reversals.

## Phase B: rebuild the exit (DISCOVERY only; cap 24 variants, every one logged)
- **Partial:** ⅓ at +3 ATR (today); ¼ at +5 ATR; none.
- **Runner exit:** a Phase-A detector, alone or as a 2-of-3 confirmation.
- **Protection:** the 3-ATR initial stop is unchanged. Optional: once at +3R, the stop rises to +1R (close-based).
- **Time cap:** 120 bars or none.

Up to 2 finalists, committed before CONFIRM.

## Fills
- Gates use realistic fills:
  - entry at the next open
  - slippage of 0.1% per side on EGX30, 0.2% per side elsewhere
  - 0.30% commission
- A target fills only if the high clears it by max(tick, 0.1%).
- Base fills are reported alongside.

## Pass gate (vs One Position under the same fills, on CONFIRM-1 **and** CONFIRM-2)
1. **Win size:** median win ≥ |median loss|, and payoff higher than One Position's.
2. Net % higher. Net without the top 5% of winners ≥ One Position's.
3. Total loss, average loser, longest losing streak and max DD **not worse**.
4. Win rate ≥ 63% (One Position's level).
5. Sized equity sim (1% risk at the stop, 10 slots, 1× gross): CAGR higher, and max DD not deeper by more than 1 point.
6. Trades ≥ 90% of One Position's.
7. Exit quality: after the new runner exit, the "−10% first" rate is above the control by ≥ 5 points on CONFIRM-1.

A finalist that meets 1, 3, 4 and 7 but misses 2 or 5 is **PROMISING**. Anything else is **FAIL**.

## Process (Hermes kanban board `egx-research`)
1. `egx-researcher` (claude-opus-5-5): Phase A, then Phase B, on `research/r4-exit-intel`.
2. `egx-skeptic` (claude-opus-5-5): audit.
3. `egx-synth` (claude-sonnet-5-5): one report.
4. The coordinator runs the EXAM second look.

No PR unless a finalist PASSES and the user approves.
