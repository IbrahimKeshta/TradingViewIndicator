# Round 4: exit intelligence on One Position (2026-12-11)

- **Protocol:** `docs/backtests/2026-12-11-r4-exit-intel-protocol.md` (643fac7), applied verbatim.
- **Branch:** `research/r4-exit-intel`.
- **Tool:** `tools/backtest/r4-exit-intel.mjs`, with tests in `r4-exit-intel.test.mjs`.
- **Raw outputs:**
  - `2026-12-11-r4-phase-a.md`
  - `2026-12-11-r4-phase-b.md`
  - `2026-12-11-r4-summary.md`

Every number below is copied from those outputs.

## Verdict: **FAIL at Phase B. No finalist, so CONFIRM-1 and CONFIRM-2 were not run.**

1. **Phase A passed narrowly.** Three detectors carry some reversal information on DISCOVERY:
   - ICT CHoCH down, +6.0 points over the control
   - close below the last swing low, +5.3
   - close below the prior 20-bar low, +5.2

   Today's SMA20 exit scores +0.5, which repeats the after-exit finding. After the +3 ATR partial, though, the three score only +3.7 to +3.9. Their edge sits mostly in the bars *before* the partial (+10.7 to +12.2), and a runner exit never acts there.
2. **Phase B failed.** All 21 logged variants (cap 24) fail gate items 3, 4, 6 and 7 on DISCOVERY with real fills:
   - streak and summed DD worse;
   - WR 42–54%;
   - trades 74–88% of ONE's;
   - exit quality +2.8 to +3.8, against a +5 bar.

   Both selection pools are empty: the main pool (items 1, 3, 4, 6, 7) and the fallback (3, 4, 6). No variant reached CONFIRM.
3. **What did improve (in-sample only):**
   - median win now exceeds the median loss in 20 of 21 variants (ONE itself fails that: +11.4% vs −13.2%);
   - payoff 1.27 → 1.7–3.8;
   - net, and net without the top 5% of winners;
   - total loss and average loser.

   This is the "fewer, bigger winners" profile the user rejects when the loss lines worsen. Here the longest losing streak rose from 14 to 18–21 and the summed drawdown deepened in every variant.

Item 4 reads two ways: "≥ 63%" literally, or "One Position's level", which is 58.7% under real fills on DISCOVERY. The best variant's WR is 54.4%, so it fails under either reading. The verdict does not depend on the reading.

## Baseline reproduction

`--step baseline` gave ONE on EGX100, base fills: 3,637 trades, WR 63.7%, PF 2.28, net +22,241%. This matches the published 3,634–3,637 / 63.7% / 2.28. `simX` with ONE's config equals `one-validate.mjs` `simOne` trade for trade under base fills (3,637, 0 differ) and real fills (3,595, 0 differ).

## State table: One Position and the closest / best DISCOVERY variants (real fills, **DISCOVERY = in-sample**)

None of these variants is a finalist; they are shown for information only:
- **B01** keeps ONE's shape: ⅓ at +3 ATR, then a CHoCH runner exit, 120-bar cap.
- **B15**: no partial, 20-bar-low runner, +3R → +1R lock, no cap. It is the only variant that meets item 5, the sized sim.
- **B17**: no partial, CHoCH runner, no cap. It has the highest net and the highest sized CAGR.

| Metric | ONE | B01 | B15 | B17 |
|---|---|---|---|---|
| Trades | 1,907 | 1,533 🔴⬇ | 1,411 🔴⬇ | 1,440 🔴⬇ |
| W / L | 1,119 / 788 | 789 / 744 | 604 / 807 | 631 / 809 |
| WR | 58.7% | 51.5% 🔴⬇ | 42.8% 🔴⬇ | 43.8% 🔴⬇ |
| Median win | +11.38% | +13.61% 🟢⬆ | +20.08% 🟢⬆ | +19.29% 🟢⬆ |
| Median loss | −13.19% | −12.19% 🟢⬆ | −11.84% 🟢⬆ | −12.03% 🟢⬆ |
| Payoff (avg win ÷ avg loss) | 1.27 | 2.07 🟢⬆ | 3.73 🟢⬆ | 3.69 🟢⬆ |
| 0–2% wins (share of trades) | 3.4% | 4.5% 🔴⬇ | 3.3% 🟢⬆ | 3.7% 🔴⬇ |
| Avg win | +17.10% | +25.06% 🟢⬆ | +44.83% 🟢⬆ | +44.72% 🟢⬆ |
| Avg loss | −13.45% | −12.09% 🟢⬆ | −12.02% 🟢⬆ | −12.12% 🟢⬆ |
| Total win | +19,130% | +19,775% 🟢⬆ | +27,078% 🟢⬆ | +28,217% 🟢⬆ |
| Total loss | −10,595% | −8,996% 🟢⬆ | −9,703% 🟢⬆ | −9,806% 🟢⬆ |
| Net | +8,535% | +10,779% 🟢⬆ | +17,375% 🟢⬆ | +18,411% 🟢⬆ |
| Net w/o top 5% of winners | +3,925% | +4,214% 🟢⬆ | +7,483% 🟢⬆ | +7,089% 🟢⬆ |
| PF | 1.81 | 2.20 🟢⬆ | 2.79 🟢⬆ | 2.88 🟢⬆ |
| Avg R | +0.44 | +0.71 🟢⬆ | +1.17 🟢⬆ | +1.26 🟢⬆ |
| Longest losing streak | 14 | 19 🔴⬇ | 21 🔴⬇ | 21 🔴⬇ |
| Max DD (summed %) | −845% | −930% 🔴⬇ | −913% 🔴⬇ | −898% 🔴⬇ |
| Sized sim CAGR / DD (1% risk, 10 slots, 1× gross, 2005–2019) | 17.0% / −24.5% | 14.6% / −29.8% 🔴⬇ | 19.3% / −24.6% 🟢⬆ | 26.0% / −30.3% (CAGR 🟢⬆, DD 🔴⬇) |
| Exit quality (runner exits: −10%-first rate − control 44.2%) | +2.9 (n 1,091) | +3.8 (n 691) 🟢⬆ | +3.5 (n 698) 🟢⬆ | +3.7 (n 777) 🟢⬆ |
| Gate items met (of 7) | — | 1, 2 | 1, 2, 5 | 1, 2 |

**What this means:**
- The new exits keep more of each winning run: a median win of +19–20% against ONE's +11%. They do it by holding longer (54–63 bars on average against 37) and riding back down more often.
- With no partial, 26–29% of the trades that reached +3 ATR close at a loss (B09 25.7%, B17 26.5%, B14 29.0%); ONE's figure is 3.3% (see the autopsy below).
- Total loss falls mainly because there are 20–26% fewer trades: a longer hold blocks the next entry on that stock. The losing streak still lengthens by 5–7 trades.
- B15 is the one shape that keeps the sized drawdown flat (−24.6% vs −24.5%) while lifting CAGR (19.3% vs 17.0%). It still fails WR (42.8%), streak, summed DD, trade count and exit quality.
- The detectors do not find the turn well enough after +3 ATR: exit quality is +3.5 to +3.8 against a +5 bar.

## One Position on every set (reference only; the new metrics; no round-4 variant was run here)

| Set, fills | Trades | WR | Med win | Med loss | Payoff | 0–2% wins | Avg win | Avg loss | Total win | Total loss | Net | Net w/o top 5% | PF | Streak | Max DD | Sized CAGR / DD | Exit quality |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| DISCOVERY (in-sample), real | 1,907 | 58.7% | +11.38% | −13.19% | 1.27 | 3.4% | +17.10% | −13.45% | +19,130% | −10,595% | +8,535% | +3,925% | 1.81 | 14 | −845% | 17.0% / −24.5% | +2.9 |
| CONFIRM-1 (EGX100 2020+), real | 1,688 | 65.1% | +11.33% | −13.33% | 1.29 | 3.6% | +17.65% | −13.72% | +19,403% | −8,079% | +11,323% | +6,145% | 2.40 | 12 | −740% | 24.3% / −21.9% | +0.5 |
| CONFIRM-2 (96 OPEN extras, liquid), real | 1,164 | 65.5% | +11.72% | −14.99% | 1.15 | 3.6% | +17.43% | −15.10% | +13,301% | −6,053% | +7,247% | +4,100% | 2.20 | 10 | −498% | 9.8% / −29.9% | +3.7 |
| DISCOVERY (in-sample), base | 1,940 | 61.9% | +10.56% | −12.78% | 1.29 | 3.5% | +16.73% | −12.93% | +20,080% | −9,568% | +10,511% | +5,513% | 2.10 | 11 | −698% | 21.0% / −25.2% | +2.8 |
| CONFIRM-1, base | 1,697 | 65.9% | +11.47% | −13.01% | 1.30 | 3.3% | +17.47% | −13.47% | +19,528% | −7,798% | +11,729% | +6,836% | 2.50 | 11 | −687% | 29.4% / −20.0% | +0.3 |
| CONFIRM-2, base | 1,165 | 67.1% | +12.08% | −14.85% | 1.18 | 3.0% | +17.65% | −15.01% | +13,803% | −5,749% | +8,054% | +4,811% | 2.40 | 9 | −379% | 13.3% / −25.6% | +5.0 |

The controls' "−10% first" rate is 44.2% on DISCOVERY, 39.5% on CONFIRM-1 and 40.5% on CONFIRM-2. Two points stand out:
- **ONE's median win is smaller than its median loss on every set** (for example +11.3% vs −13.3% on CONFIRM-1). It would fail item 1 against itself; its edge is win rate, not win size.
- ONE's SMA20 runner exit carries no reversal information on CONFIRM-1 (+0.5).

## Exit autopsy (DISCOVERY, real fills, in-sample; from `--step summary`)

| Model | Exit | Trades | WR | Avg % | Total % | Avg bars |
|---|---|---|---|---|---|---|
| ONE | after +3 ATR: SMA20 | 1,114 | 97.8% | +16.49 | +18,366 | 38 |
| ONE | stop before +3 ATR | 729 | 0% | −14.18 | −10,335 | 29 |
| ONE | reached +3 ATR, then closed at a loss | 38 (3.3% of those that reached it) | 0% | −2.90 | −110 | 13 |
| B01 | after +3 ATR: CHoCH | 709 | 89.6% | +15.33 | +10,869 | 62 |
| B01 | after +3 ATR: 120-bar cap | 140 | 100% | +61.80 | +8,652 | 120 |
| B01 | reached +3 ATR, then closed at a loss | 135 (14.8%) | 0% | −3.40 | −459 | 34 |
| B17 | after +3 ATR: CHoCH | 799 | 79.0% | +34.31 | +27,410 | 82 |
| B17 | stop before +3 ATR | 582 | 0% | −14.24 | −8,286 | 32 |
| B17 | reached +3 ATR, then closed at a loss | 227 (26.5%) | 0% | −6.70 | −1,521 | 43 |

**Cause.** The losses that matter are the same in every model: stop-outs before +3 ATR, about 38–41% of trades at about −14% each. A runner exit cannot touch them. The new runner exits add a second kind of loser: trades that reached +3 ATR, gave it all back, and left at the stop or on a late detector signal.

**Fix direction (not tested here):**
- The detectors' information sits before the partial, which is the loss side.
- Earlier rounds tested pre-target exits on ONE (SMA exit, swing stop, progress exit, breakeven, tighter stop). All failed because they cut trades that would have recovered (`references/research-findings.md`).
- A CHoCH-before-target exit is therefore not an obvious win. It would need its own pre-declared round, with the after-exit test on the losing side.

## Skeptic checklist

| Check | Status |
|---|---|
| Parameters chosen on test years? | No. Phase A, Phase B and the selection rules used DISCOVERY only; Phase-A windows end before 2020. CONFIRM-1 and CONFIRM-2 saw no variant. |
| Rules fixed before results? | Detector definitions, the batch-2 rule and the finalist rule were committed in 56620f2 before Phase A ran. Phase-A picks were committed in e62014c before Phase B ran. |
| Survivorship | Universe = today's listings back to 2001. Applies to every row. |
| Look-ahead | Detectors use bars ≤ j. Swing pivots are usable 3 bars after the pivot. The weekly detector knows the week has ended from the next bar's date (calendar knowledge only). Real fills enter at the next open. |
| Costs | 0.30% commission, plus 0.1% / 0.2% slippage per side. Targets need the high to clear by max(tick, 0.1%). |
| Concentration | Net without the top 5% of winners is in every table. |
| Unadjusted restructurings | Excluded (`spansJump`) from trades and from the 60-bar windows. |
| Sample size | Phase A has 108,274 in-trade bars and 46,064 control days; each picked detector has ≥ 1,273 firings. |
| Not done | No random-entry control for the variants (no finalist reached that stage). EXAM untouched. |

## Commits

- 56620f2: tool and pre-declared definitions and rules; ONE parity identical.
- e62014c: Phase A ranking and picks; tests.
- 745329e: Phase B variant log; no finalist.
- (this commit): summary step, this report, README row.
