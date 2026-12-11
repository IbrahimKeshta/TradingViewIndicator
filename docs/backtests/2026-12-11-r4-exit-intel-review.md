# Round 4 "exit intelligence": skeptic review (2026-12-11)

Reviewer: `egx-skeptic` (kanban t_f9c15372). Branch `research/r4-exit-intel` at f41b264.
Protocol `2026-12-11-r4-exit-intel-protocol.md` (643fac7). Reports reviewed: `2026-12-11-r4-phase-a.md`, `-phase-b.md`, `-summary.md`, `-exit-intel.md`.

## Bottom line

| Verdict in the report | After review |
|---|---|
| Baseline reproduced (3,637 / 63.7% / PF 2.28; simX = simOne trade for trade) | **Stands.** Re-run identical. |
| Phase A: choch, swing and low20 "carry some reversal information" | **Stands by the protocol's letter. The reading changes.** The edge disappears against a same-month control, so it is market timing, not stock-specific reversal timing (H1). On the bars where a runner can act (after the partial) no detector reaches +5 even against the protocol's own control (M2). |
| Phase B: all 21 variants FAIL, no finalist, CONFIRM not run | **Stands.** Item 3 alone sinks every variant: the losing streak rises from 14 to 18–21 and summed DD is worse in all 21. That holds under any reading of items 4, 6 and 7. |
| Premise: "ONE's SMA20 exit carries no reversal information; the detectors do" | **Changes.** Under every matched control, ONE's SMA20 exit is equal to or better than the new runner exits (H1). |
| Fix direction: a CHoCH-before-target exit round | **Weakened.** The pre-partial edge is about +3 points against a same-month control, not +10.7 to +12.2 (H1). Test an index-level regime exit first. |

No issue found that would turn the FAIL into PASS or PROMISING. Nothing reached CONFIRM, so no CONFIRM or EXAM data was spent.

## Independent re-runs

**Tool re-run.** `--step baseline|phase-a|phase-b|summary` re-run on the same data. The phase-a, phase-b and summary outputs are byte-identical to the committed docs, ignoring the run-time line. The baseline matches the report: base 3,637 trades, WR 63.7%, PF 2.28; real 3,595, 0 differences.

**Independent simulator and metrics.** Probe `r4audit.mjs`, kept in the skeptic scratch dir and not committed:
- My own Phase-B exit loop, written from the protocol text, not from `simX`.
- My own swing and low20 detectors (choch taken from the engine's events, as the protocol defines it).
- My own metric code.

Detector states: 0 disagreements out of 1,252,140 stock-bars. Trades: 0 differences in all 12 model × fill runs.

| DISCOVERY (in-sample), real fills | Trades | WR | Med win | Med loss | Payoff | 0–2% wins (of trades / of wins) | Total loss | Avg loser | Net | Streak | Summed DD |
|---|---|---|---|---|---|---|---|---|---|---|---|
| ONE | 1,907 | 58.7% | +11.38% | −13.19% | 1.27 | 3.4% / 5.8% | −10,595% | −13.45% | +8,535% | 14 | −845% |
| B01 (⅓ at +3 ATR, choch, cap 120) | 1,533 | 51.5% | +13.61% | −12.19% | 2.07 | 4.5% / 8.7% | −8,996% | −12.09% | +10,779% | 19 | −930% |
| B09 (no partial, choch, cap 120) | 1,533 | 45.0% | +18.82% | −11.81% | 3.11 | 4.1% / 9.1% | −10,099% | −11.98% | +15,578% | 19 | −1,012% |
| B12 (no partial, 2-of-3, cap 120) | 1,564 | 45.1% | +18.42% | −11.62% | 2.99 | 4.7% / 10.3% | −10,077% | −11.74% | +14,757% | 20 | −992% |
| B15 (no partial, low20, +3R lock, no cap) | 1,411 | 42.8% | +20.08% | −11.84% | 3.73 | 3.3% / 7.6% | −9,703% | −12.02% | +17,375% | 21 | −913% |
| B17 (no partial, choch, no cap) | 1,440 | 43.8% | +19.29% | −12.03% | 3.69 | 3.7% / 8.4% | −9,806% | −12.12% | +18,411% | 21 | −898% |

Base fills also match the committed table row for row (ONE 1,940 / 61.9%; B17 1,441 / 45.4%, and so on).

**Win size (item 4 of the brief).** There are no finalists. For ONE and the five variants above, the report's win-size numbers are correct:
- ONE's median win is smaller than its median loss: +11.4% vs −13.2%. It fails the user's win-size rule against itself on every set. The summary step shows the same on CONFIRM-1 (+11.3% vs −13.3%) and CONFIRM-2 (+11.7% vs −15.0%).
- The variants fix win size: payoff 2.1–3.7.
- 0–2% scratch wins stay rare in both: 3–5% of trades. No variant has the TP1 trap.
- They pay for it with WR 43–52% and a streak of 19–21.

**CONFIRM-1 / CONFIRM-2 headline numbers (item 5 of the brief).** No variant was run on CONFIRM, so there is no variant headline to check. The only CONFIRM figures are ONE's reference rows in the summary step. They re-run identically, and `simX(ONE)` equals `simOne` over all years.

## Issues

### H1 (high): the gate-7 / Phase-A control is not matched; the detector "information" is market timing

The control is every 5th EGX100 bar from bar 260, with windows ending before 2020. It uses the same universe and period, but it is matched neither by stock nor by date. I re-scored the same event sets against three matched controls, all built from the tool's own every-5th-bar pool and race (`outcome`):
- **stock:** the same stock over all of DISCOVERY;
- **month:** all EGX100 stocks in the same calendar month;
- **stock-year:** the same stock in the same year. This is a hindsight upper bound, because it contains the stock's own run-up.

Each cell is the "−10% first" rate minus the control's, in points.

| Event set (DISCOVERY) | n | −10% first | vs tool's control | vs stock | vs month | vs stock-year |
|---|---|---|---|---|---|---|
| ONE SMA20 runner exits (real) | 1,091 | 47.1% | +2.9 | +4.1 | **+1.1** | +10.3 |
| B01 / B09 choch runner exits | 691 | 48.0% | +3.8 | +4.3 | **−3.1** | +7.1 |
| B12 2-of-3 runner exits | 741 | 47.0% | +2.8 | +3.3 | **−4.1** | +6.5 |
| B15 low20 runner exits | 698 | 47.7% | +3.5 | +4.2 | **−4.2** | +7.1 |
| B17 choch runner exits | 777 | 47.9% | +3.7 | +4.4 | **−2.9** | +7.6 |
| ONE stop-outs | 702 | 48.9% | +4.7 | +4.6 | −3.1 | +3.5 |
| Phase A choch fires (all / post-partial) | 1,273 / 950 | 50.2% / 48.1% | +6.0 / +3.9 | +6.3 / +4.6 | **−0.5 / −1.7** | +8.1 / +7.3 |
| Phase A swing fires | 3,231 / 2,462 | 49.6% / 47.9% | +5.3 / +3.7 | +5.5 / +4.1 | **+0.1 / −1.1** | +7.8 / +7.4 |
| Phase A low20 fires | 2,095 / 1,728 | 49.4% / 47.9% | +5.2 / +3.7 | +5.2 / +3.9 | **−2.4 / −3.1** | +6.2 / +5.6 |
| Phase A sma20 fires (reference) | 6,114 / 4,398 | 44.7% / 44.0% | +0.5 / −0.2 | +1.8 / +1.3 | 0.0 / −0.1 | +6.0 / +6.8 |
| All in-trade bars | 108,274 | 42.4% | −1.9 | −0.9 | +0.3 | +4.0 |

What this shows:
1. **Against the same month, the three picks have no edge** (−2.4 to +0.1 pooled; ≈ +3, +4 and +1 before the partial, derived from the all/post rows). They fire when the whole market is about to fall. A position holder can still use that, but a far cheaper index-level regime signal may capture the same thing. Phase A never tested one.
2. **The premise "SMA20 carries no reversal information; the detectors do" is not robust.** Under the stock, month and stock-year controls, ONE's SMA20 exits score +4.1, +1.1 and +10.3; the new runner exits score +3.3 to +4.4, −4.2 to −2.9 and +6.5 to +7.6. The gap the round was built on (+2.9 vs +3.8 under the tool's control) is within one standard error (n ≈ 700 → about 1.9 points per rate).
3. **The +5-point bar in item 7 depends on the control.** Every runner exit, ONE's included, passes it against the stock-year control and fails it against the month control. As written, item 7 cannot tell a good exit from today's exit.
4. The report's "fix direction" (a CHoCH-before-target exit) rests on the pre-partial scores of +10.7 to +12.2. Against the same month those drop to about +1 to +4.

The FAIL verdict is unchanged: H1 only weakens the variants' case. The Phase-A conclusion and the next-round recommendation do change.

### M1 (medium): items 4 and 7 were absolute gates the baseline itself fails on DISCOVERY, and the finalist rule applied them there

- On DISCOVERY with real fills, ONE has WR 58.7% (item 4 needs ≥ 63%) and exit quality +2.9 (item 7 needs ≥ +5). On CONFIRM-1 its exit quality is +0.5 (`2026-12-11-r4-summary.md`).
- The skill rule "before setting an absolute gate on a split, compute the baseline on that split" was not applied in the protocol.
- The finalist rule (`r4-exit-intel.mjs:318-327`) required items 1, 3, 4, 6 and 7 on DISCOVERY; the fallback required 3, 4 and 6. Any exit that lowers WR, which a wider runner always does, could never be selected.

**Verdict impact: none.** Item 3 fails for all 21 variants on the user's own loss lines: streak 18–21 vs 14, and summed DD −849% to −1,053% vs −845% (`2026-12-11-r4-phase-b.md:65-85`). The user's lower-WR rule fails the same way: streak and DD worsen. For the next protocol, make items 4 and 7 relative to ONE on the same set, with a matched control for 7.

### M2 (medium): Phase A pooled bars the runner can never act on

The protocol pools pre- and post-partial bars (protocol line 30), but every Phase-B runner acts only after the +3 ATR trigger (`r4-exit-intel.mjs:41-43, 213-222`). On post-partial bars the three picks score +3.7 to +3.9 against the tool's own control (`2026-12-11-r4-phase-a.md:30-32`), below the +5 bar.

Phase A "passed" only through the pooling. The researcher disclosed this as a caveat. The report should say that Phase A failed on the bars that matter.

The margins are also noise-sized: low20 scored +5.2 vs a bar of +5.0, with a standard error of about 1.1 points at n = 2,095.

### L1 (low): DISCOVERY trades run into the CONFIRM-1 period

Sets are cut by entry date, and no-cap variants hold for up to 557 bars. 20–21 DISCOVERY trades per model close in 2020 or later:
- ONE: −26%;
- B17: +165%;
- B15: +506%, mostly one trade, COSG 2019-10-01 → 2021-10-25 at +624%.

2020–21 prices therefore leak into DISCOVERY metrics, and the no-cap variants gain most. Verdict unaffected.

### L2 (low): exits fill at the signal close

Stops, locks and runner exits are close-based and fill at that bar's close (`r4-exit-intel.mjs:214, 229-231`), which a trader can't do once the close is known. I moved every close-based exit to the next open:

| Model | WR | Net | Total loss | Streak |
|---|---|---|---|---|
| ONE | 58.7 → 58.1 | +8,535 → +8,271 | −10,595 → −10,668 | unchanged |
| B01 | 51.5 → 51.3 | +10,779 → +10,695 | −8,996 → −9,043 | unchanged |
| B15 | 42.8 → 42.5 | +17,375 → +17,064 | −9,703 → −9,938 | unchanged |
| B17 | 43.8 → 43.6 | +18,411 → +17,720 | −9,806 → −9,915 | unchanged |

Same direction for every model; no gate flips.

### L3 (low): the weekly detector knows the week has ended from the next bar's date

`r4-exit-intel.mjs:80`: in a holiday-shortened week this is mild look-ahead, and the last data bar is always treated as a week end. wk10 was not picked, so there is no effect.

### L4 (low): git cannot prove "rules before results" for Phase A and B

- The rules commit 56620f2 (23:37:26) was followed by the Phase A commit 52 s later and the Phase B commit 37 s after that. Each step runs in about 6 s, so the timestamps can't show the order the steps were run in.
- What git does show: the protocol (643fac7, 48 minutes earlier) with the detector list, the 24-variant cap and the gates is unchanged at HEAD (`git diff 643fac7 HEAD -- <protocol>` is empty).
- Between commits the tool changed only by the `PHASE_A` picks constant (e62014c) and a comment (745329e). Batch 2 follows the declared rule: B11, B09 and B12 have the top batch-1 net w/o top 5%.
- No CONFIRM output exists, so no finalist-before-CONFIRM breach is possible.

### L5 (low): labels

- **ONE's "CONFIRM-1" rows are not out-of-sample for ONE.** Its published baseline covers all years. The summary labels DISCOVERY as in-sample but gives no label for ONE on CONFIRM-1.
- **CONFIRM-1 and CONFIRM-2 are reused across rounds** (round 2 also used them). They are quasi-OOS, not clean.
- Nowhere is in-sample called "validated" (`grep -i validat` over the r4 docs finds only the baseline-parity line).
- Arithmetic checked and correct: WR 42–54%, trades 74–88% of ONE's, exit quality +2.8 to +3.8, payoff 1.7–3.8, streak 18–21, median win ≥ |median loss| in 20 of 21 (B02 fails), and B15 the only item-5 pass.
- One minor wording issue: "20–26% fewer trades" applies to B01, B15 and B17. Across all 21 variants the range is 12–26%.

### L6 (low): item 6 penalises longer holds by construction

Each stock holds one position, so a longer runner blocks the next entry. Fewer trades, and with them a lower total loss, follow mechanically; the report says so. This conflicts with the user's wish for long-running trades. The next protocol should compare with a sized sim (it does: item 5) rather than trade count.

## Checks that passed

- **EXAM:**
  - The EGX100 list overlaps neither EXAM nor OPEN (0 / 0).
  - Phase A, Phase B and baseline never load the extras.
  - The summary step loads only `splitExtra().open`.
  - EXAM is loadable only through `--finalist … --symbols-from exam --confirm-exam`, and with `FINALISTS = {}` that path throws.
- **Causality:**
  - Swing pivots are usable 3 bars after the pivot (`:74`, `:65`).
  - Engine pivots are pushed at `i − lookback` (`ict-engine.mjs:925-928`), and CHoCH is recorded at the bar whose close breaks the level (`:532, 553-563`).
  - hvd uses the prior bar's 20-bar volume average (`:88`), and failc uses the prior bar's 20-bar high (`:89`).
  - Chandelier uses the highest close through j−1.
  - The Phase-A in-trade window ends at the first close ≤ stop, which is known at that bar.
- **Fills:**
  - Entry at the next open (`:244`).
  - Slippage on both legs and 0.30% commission (`:249`).
  - Target and activation need the high to clear by max(tick, 0.1%) (`:199, 205`).
  - When the stop close and a target touch fall on the same bar, the stop wins and nothing is banked (`:214-215`). This is conservative.
  - A partial on a gap-up fills at the level, not the open, which is also conservative.
  - Restructurings are excluded (spansJump) from trades and windows.
- **Tests:** `node --test tools/backtest/r4-exit-intel.test.mjs` passes 4/4.

## For the next round

1. Before any stock-level exit detector, test an **index-level regime exit** (for example, EGX30 below its own SMA or a breadth drop) against a same-month control.
2. Make gate 7 relative: the new exit vs ONE's exit under the same matched control (stock and month).
3. Set items 4 and 6 relative to ONE on the same set, and cut DISCOVERY trades at their close date, not their entry.
4. The user's loss-line rule (streak, DD) is what actually fails here. Any wider-runner design has to pair with something that cuts the 38–41% of trades stopped before +3 ATR, because no runner exit can reach those.
