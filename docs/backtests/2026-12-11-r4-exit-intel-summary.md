# Round 4 "exit intelligence": summary for the user (2026-12-11)

Branch `research/r4-exit-intel`. Sources: `2026-12-11-r4-exit-intel-protocol.md`, `-r4-phase-a.md`, `-r4-phase-b.md`, `-r4-exit-intel.md` (researcher report), `-r4-exit-intel-review.md` (skeptic). The skeptic's corrections are applied. Not pushed, no PR.

## Verdict

**There is no finalist, so nothing reached CONFIRM-1 or CONFIRM-2.** All 21 logged variants failed on DISCOVERY (in-sample), and CONFIRM and EXAM were not spent. Each variant gets one line:

- **B01 (⅓ at +3 ATR, then CHoCH exit, 120-bar cap): FAIL.** Median win beats median loss (+13.6% vs −12.2%), but WR is 51.5%, the losing streak rises 14 → 19 and summed DD deepens −845% → −930% (DISCOVERY, in-sample).
- **B15 (no partial, 20-bar-low exit, +3R → +1R lock, no cap): FAIL.** It is the best sized sim (CAGR 19.3% vs 17.0%, DD flat). WR is 42.8%, streak is 21 and summed DD is −913% (DISCOVERY, in-sample).
- **B17 (no partial, CHoCH exit, no cap): FAIL.** It has the highest net and sized CAGR (26.0%). WR is 43.8%, streak is 21, sized DD is −30.3% vs −24.5% (DISCOVERY, in-sample).
- **The other 18 variants: FAIL**, on the same item 3 (streak 18–21, summed DD worse).

Any one of these failures is enough. The longest losing streak (14 → 18–21) and the summed drawdown are worse in all 21 variants, under any reading of the WR gate. The skeptic re-built the simulator, the detectors and the metrics independently and got 0 trade differences, so the FAIL stands.

## Phase A: do the exit signals detect a reversal? (DISCOVERY, in-sample)

Score = "−10% first" rate in the next 60 bars, minus the control's rate. The bar was +5 points.

| Signal | Score vs round-4 control (all in-trade bars) | After the partial (where a runner can act) | vs same-month control (skeptic) |
|---|---|---|---|
| ICT CHoCH down | +6.0 | +3.9 | −0.5 |
| Close below last swing low | +5.3 | +3.7 | +0.1 |
| Close below prior 20-bar low | +5.2 | +3.7 | −2.4 |
| SMA20 (ONE's exit, reference) | +0.5 | −0.2 | 0.0 |

- **They passed only narrowly.** They passed through pooling bars before the ⅓ sale, which no runner exit ever acts on. After the partial, none reaches +5. The low20 margin (+5.2 vs +5.0) is inside the noise (standard error about 1.1 points).
- **The edge is market timing, not stock-level reversal.** Against a control from the same calendar month, the three signals score −2.4 to +0.1. They fire when the whole market is about to fall.
- **ONE's SMA20 exit is not worse than the new exits.** Under matched controls it ties them or beats them. The round's premise ("SMA20 has no information, the detectors do") does not hold.

## Before → after: One Position vs the best variants

**These are not CONFIRM results.** No variant was run on CONFIRM-1 or CONFIRM-2, because no finalist exists, and the protocol forbids running non-finalists there. The variant columns are DISCOVERY (EGX100 trades opened before 2020, **in-sample**, real fills) and are shown for information only. ONE's CONFIRM rows follow in the second table.

| Metric (DISCOVERY, in-sample, real fills) | ONE | B01 | B15 | B17 |
|---|---|---|---|---|
| Trades | 1,907 | 1,533 🔴⬇ | 1,411 🔴⬇ | 1,440 🔴⬇ |
| WR | 58.7% | 51.5% 🔴⬇ | 42.8% 🔴⬇ | 43.8% 🔴⬇ |
| Median win | +11.38% | +13.61% 🟢⬆ | +20.08% 🟢⬆ | +19.29% 🟢⬆ |
| Median loss | −13.19% | −12.19% 🟢⬆ | −11.84% 🟢⬆ | −12.03% 🟢⬆ |
| Payoff | 1.27 | 2.07 🟢⬆ | 3.73 🟢⬆ | 3.69 🟢⬆ |
| 0–2% wins (share of trades) | 3.4% | 4.5% 🔴⬇ | 3.3% 🟢⬆ | 3.7% 🔴⬇ |
| Avg win | +17.10% | +25.06% 🟢⬆ | +44.83% 🟢⬆ | +44.72% 🟢⬆ |
| Avg loss | −13.45% | −12.09% 🟢⬆ | −12.02% 🟢⬆ | −12.12% 🟢⬆ |
| Total loss | −10,595% | −8,996% 🟢⬆ | −9,703% 🟢⬆ | −9,806% 🟢⬆ |
| Net | +8,535% | +10,779% 🟢⬆ | +17,375% 🟢⬆ | +18,411% 🟢⬆ |
| Net w/o top 5% of winners | +3,925% | +4,214% 🟢⬆ | +7,483% 🟢⬆ | +7,089% 🟢⬆ |
| PF | 1.81 | 2.20 🟢⬆ | 2.79 🟢⬆ | 2.88 🟢⬆ |
| Longest losing streak | 14 | 19 🔴⬇ | 21 🔴⬇ | 21 🔴⬇ |
| Max DD (summed %) | −845% | −930% 🔴⬇ | −913% 🔴⬇ | −898% 🔴⬇ |
| Sized CAGR / DD (1% risk, 10 slots, 1×) | 17.0% / −24.5% | 14.6% / −29.8% 🔴⬇ | 19.3% / −24.6% 🟢⬆ (DD flat) | 26.0% / −30.3% (CAGR 🟢⬆, DD 🔴⬇) |
| Exit quality (runner exits, "−10% first" minus control) | +2.9 | +3.8 | +3.5 | +3.7 |

Reading notes:
- **Total loss is lower mostly because there are 12–26% fewer trades.** A longer hold blocks the next entry on that stock, so this mechanically lowers total loss. It is not better loss control, and the streak got longer.
- **Exit quality is not an improvement.** Against a same-month control the variants score −4.2 to −2.9 and ONE scores +1.1 (skeptic). The "🟢" a plain read gives them is control-dependent, so it is left unmarked.
- **Net is in-sample and leaks 2020+ prices.** 20–21 DISCOVERY trades per model close in 2020 or later. B15 includes one +624% trade (COSG, 2019 → 2021). Fills at the signal close vs the next open change net by about −1% to −4% and flip no gate.

### ONE alone on the CONFIRM sets (real fills; reference, not a test of any variant)

CONFIRM sets are quasi-OOS and reused from earlier rounds. ONE's published baseline covers all years, so these rows are not out-of-sample for ONE.

| Set | Trades | WR | Med win | Med loss | Payoff | Total loss | Net | Net w/o top 5% | PF | Streak | Max DD | Sized CAGR / DD | Exit quality |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| CONFIRM-1 (EGX100 2020+, quasi-OOS) | 1,688 | 65.1% | +11.33% | −13.33% | 1.29 | −8,079% | +11,323% | +6,145% | 2.40 | 12 | −740% | 24.3% / −21.9% | +0.5 |
| CONFIRM-2 (96 OPEN extras, quasi-OOS) | 1,164 | 65.5% | +11.72% | −14.99% | 1.15 | −6,053% | +7,247% | +4,100% | 2.20 | 10 | −498% | 9.8% / −29.9% | +3.7 |

ONE's median win is smaller than its median loss on every set. That is the win-size flaw the user objects to, and it is still unsolved.

## What this means for your goals

- **Wins bigger than losses: achieved in-sample, at a price.** Median win exceeds median loss in 20 of 21 variants, and payoff goes from 1.27 to 1.7–3.8. 0–2% scratch wins stay at 3–5% of trades, so there is no TP1 trap. This is the "fewer, bigger winners" profile.
- **Losses not worse: failed.** Longest losing streak 14 → 18–21 and summed DD worse in all 21 variants. Average loser and total loss improve slightly, but only partly through having fewer trades. A lower WR passes only if streak and drawdown do not worsen, and they do worsen.
- **WR ≥ 63%: failed.** The best variant is 54.4%. ONE itself is 58.7% on DISCOVERY (real fills) and 65%+ on the CONFIRM sets. The verdict holds under either reading of the gate (63% literal, or ONE's level).
- **The losses that hurt are not touched.** 38–41% of ONE's trades stop out before +3 ATR at about −14%. No runner exit can reach them. The new exits also add losers that reached +3 ATR and gave it back: 26–29% of the trades that reach +3 ATR without a partial, against 3.3% for ONE.
- **Detectors do not time a stock's reversal.** Per Phase A, the signals are market timing that a cheaper index-level signal may capture.

## Next step

Not another detector round on the same design. The skeptic's order, which I agree with:

1. **Test an index-level regime exit** (EGX30 below its SMA, or a breadth drop) against a **same-month control**, before any stock-level detector.
2. **Pair any wider-runner design with something that cuts the 38–41% pre-+3 ATR stop-outs.** Earlier pre-target exits failed by cutting trades that would have recovered, so test them with the after-exit check on the losing side.
3. **Pre-declare a relative protocol:**
   - WR, trade count and exit quality are relative to ONE on the same set.
   - Exit quality uses a matched control (stock and month).
   - DISCOVERY trades are cut by close date, not entry date.
   - Compare through the sized sim, not trade count.
4. **Get your approval on that protocol before any run.** Nothing here has been shipped to Pine or ThndrX, and nothing needs porting.

EXAM was not touched. No PR was opened (needs a PASS and your approval), and nothing was pushed.
