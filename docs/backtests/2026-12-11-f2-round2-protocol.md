# Breakout F2, round 2: grow the winners without giving back the loss gains (pre-declared 2026-12-11)

Approved by the user before any result was read. The baseline is **breakout F2** (`rd-breakout.mjs`, `FINALISTS.F2`):
- **Entry:** first close above the 50-bar high.
- **Stop:** 10-bar low − 0.25 ATR, clipped to 1–3 ATR.
- **First exit:** bank ⅓ at +0.5R, then move the stop to entry × 1.003.
- **Rest:** exit on a close below SMA20 from bar 4, with a 120-bar cap.

Entry and initial stop stay fixed. Only the management of the trade changes, plus add-on units.

## Data and honesty
The EXAM set was used once in round 1, so **no set is clean any more**.
- **DISCOVERY** (EGX100, opened before 2020) is the only set used to build and pick.
- **CONFIRM-1** (EGX100 2020+) and **CONFIRM-2** (96 OPEN extra stocks, point-in-time liquid) are checked once per finalist.
- **EXAM** (101 stocks) is run once at the end as a *second look*, labelled as such.
- The clean test is the F2 paper forward log, which starts now.

## Families (cap 30 variants in total, every one logged)
| | Family | Variants |
|---|---|---|
| A | Wider runner trail | SMA30, SMA50, 3-ATR chandelier (close-based), swing-low trail (3/3 pivot − 0.5 ATR) |
| B | Longer cap | 180, 250, none |
| C | Second partial | ⅓ at +0.5R, ⅓ at +2R or +3R, last ⅓ on SMA20 or SMA50 |
| D1 | Pyramid add | Once the core stop ≥ entry, add 1× or 0.5× on a new 20-bar-high close. Add's stop = max(core entry, last swing low − 0.5 ATR). Rides with the runner (same trail). |
| D2 | Short-term add-on | Once the core stop ≥ entry, buy a pullback turn (close > prior high after a 1–3 ATR pullback). Stop under the pullback low − 0.5 ATR. Exit at the prior swing high or +1R / +1.5R, max 5 or 10 bars. |
| E | Profit-lock stair | At +2R raise the stop to +1R and at +4R to +2R (close-based); variant with +3R → +1.5R |
| F | Re-entry | After a breakeven stop-out, allow re-entry on the next 50-bar breakout (normally the same) |

Add-on rules for D1 and D2:
- At most 2 units per stock.
- No add if the stock closed more than 1 ATR below the prior close in the last 5 bars.
- Each add is its own trade row, tagged `add`.

## Fills and costs (all gates)
- Gates use **realistic fills**: next-open entry, plus slippage of 0.1% per side on EGX30 and 0.2% per side on EGX70 and the extra stocks, plus 0.30% commission.
- A target fills only if the high clears it by max(tick, 0.1%).
- Base fills are reported alongside for reference.
- Trades spanning unadjusted restructurings are excluded.

## Pass gate (vs F2 under the same fills, on CONFIRM-1 **and** CONFIRM-2)
1. Net % ≥ F2 + 10%, and net without the top 5% of winners ≥ F2's.
2. Total win higher.
3. Total loss, average loser, longest losing streak and max DD (summed %) are **not worse**.
4. Win rate ≥ 65%.
5. Sized equity sim (1% risk at the stop distance, 10 slots, 1× gross cap, 2005–2026 on EGX100; whole period on CONFIRM-2): CAGR higher, and max DD not deeper by more than 1 point.
6. Trades ≥ 80% of F2's (core trades; adds counted separately).
7. D1 and D2 add-ons, as their own book: WR ≥ 65% and positive expectancy.

A finalist that meets 3, 4 and 5 but misses 1 or 2 is reported as **PROMISING**.

## Process
- Up to 2 finalists per track, committed before CONFIRM.
- The coordinator runs the EXAM second look.
- Skeptic review, one report, one PR.
