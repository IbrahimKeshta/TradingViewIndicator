# Round 5 "hybrid runner / full hold / structural stop": skeptic review (2026-12-11)

Reviewer: `egx-skeptic` (kanban t_ecb9102b). Branch `research/r5-hybrid` at 5273d3c.
Protocol `2026-12-11-r5-hybrid-protocol.md` (f7c6751). Reports reviewed: `2026-12-11-r5-baseline.md`, `-r5-discovery.md`,
`-r5-streaks.md` and `-r5-hybrid.md`.

## Bottom line

| Verdict in the report | After review |
|---|---|
| Baseline reproduced: simH(ONE) = simOne (base 3,637 / 63.7% / PF 2.28; real 3,595, 0 differences) | **Stands.** The re-run is identical. |
| All 25 variants FAIL on DISCOVERY. No finalist, so CONFIRM-1/2 not run and EXAM has nothing to run | **Stands.** An independent re-implementation reproduces every trade and every gate number. No issue found turns any variant into PASS or PROMISING, even with the crash years removed. |
| "The losing streak (item 3) sinks 24 of 25 variants by itself" | **Changes (wording).** No variant fails on item 3 alone; each fails 4–6 items. For 22 of the 25 variants, the longest losing run starts in one episode (Aug–Sep 2019, the last months of DISCOVERY) (M1). |
| Market runners (M-a, S\|M) "catch market dips" (exit quality +5.5) | **Weakened.** About 83% of H1-03's net gain disappears when the market state is read from the previous day's close (M2). Two-thirds of its gain comes from 2008 (item 5). |
| "Full hold to invalidation" was tested | **Only partly.** The pre-declared runner semantics never let S\|M exit before +3 ATR, so the market guard is off where 97.5% of the loss sits. The information-only check below shows this choice matters a lot, but no version passes (M3). |

Nothing reached CONFIRM, so no CONFIRM or EXAM data was spent. Verdict: **R5 FAIL stands.**

## 1. Protocol adherence

| Check | Evidence | Result |
|---|---|---|
| Protocol committed first and never edited | `git log -- docs/backtests/2026-12-11-r5-hybrid-protocol.md` shows only f7c6751 (00:51:46) | OK |
| Tool and rules before results | bd7425b (tool and tests, 00:56:58) comes before 56bbebc (DISCOVERY log, 00:58:35). 5aa031c (00:58:35) changes only a comment on `FINALISTS = {}` and adds the information-only `--step streaks`. Diff `bd7425b..5aa031c -- tools/backtest/r5-hybrid.mjs` checked: no change to any rule, gate or variant. | OK |
| Families and the 30-variant cap | `variantsHF()` gives H1 10 (5 runners × cap 120/none), H2 5 (cap none) and F 8 ({low20, choch} × {M-a, M-b} × lock, cap none). S gives 2. Total 25 ≤ 30, as `r5-hybrid.mjs:181-193` and the protocol table require. | OK |
| Gates | `gate()` (`r5-hybrid.mjs:237-251`) codes items 1–7 as written. PROMISING = "every item except exactly one of g5/g6". The protocol says "meets 1, 3 and 4 and misses only 5 or 6". The code's reading is the stricter one. It makes no difference here: the best variant meets 3/7. | OK (low note) |
| S-b base | `bestH`: H1-03, -05, -08, -10 and H2-05 all meet 3/7. H1-05 has the highest sized CAGR among them (16.0%). | OK |
| Finalists before CONFIRM | `FINALISTS = {}`. `--step confirm` throws "no finalists committed" (re-run: it loads the OPEN extras, then throws before computing anything). No confirm output exists in `docs/backtests/`. | OK |
| No EXAM symbol | EGX100 overlap with `splitExtra().exam` is 0. EXAM is reachable only through `--finalist … --symbols-from exam --confirm-exam` (`r5-hybrid.mjs:419`), and `--finalist` throws because `FINALISTS` is empty. | OK |
| DISCOVERY is cut by close date | `disc = rows.filter((r) => r.close < CUT)` with CUT `2020-01-01` (`research-split.mjs:14`). | OK |

## 2. Look-ahead

All probes are in `r5audit.mjs` (skeptic scratch dir, not committed).

- **EGX30 / SMA50 (M-a).** My own SMA50 over the raw `_EGX30.csv` closes, read at the last index date on or before each stock bar: **0 disagreements in 417,380 stock-bars**. On 432 stock-bars from 2005 on there is no same-day index bar; they read the previous index day, which is causal.
- **Breadth (M-b).** My own count: on each date, only stocks with a bar on that date and at least 50 bars up to it. Result: **0 disagreements**.
  - Truncation probe: I rebuilt breadth with every stock cut at a date (2006-05-15, 2008-10-12, 2011-02-01, 2013-07-03, 2016-11-06, 2019-06-20). The value is identical to the full-data value on all 6 dates.
  - A stock enters breadth only once it has 50 bars, so no future listing leaks in.
  - Remaining survivorship (low): the universe is today's EGX100. Of the 101 stocks, 49 have data from 2001, and breadth averages 29–53 stocks over 2003–2008. Delisted names are missing, so past breadth is measured on survivors.
- **Swing pivots.** A pivot at k uses L[k+1..k+3] and is set at bar k+3 (`pivotSeries`, `r5-hybrid.mjs:97-105`). My own series: 0 / 417,380 disagreements. Truncation probe: pivots recomputed on history cut at bar t equal the full-data value at t, 0 / 701 differ.
- **Structural stop.** It uses `piv[i]` at the signal bar i, which was known at the close of i. With real fills the distance is measured from O[i+1]. My own simulator, written from the protocol text, matches trade for trade (below).
  - Information: on DISCOVERY, S-a's stop sits at the 3-ATR cap in 1,374 of 1,924 trades (71%), between the bounds in 493, and on the 1.5-ATR floor in 57. The median pivot is 7 bars old.
  - So S-a is mostly ONE with a slightly tighter stop on 29% of trades. That explains why its effect is small.

## 3. Fills and partial accounting

My simulator tracks each leg's exit price on its own:
- bank ⅓ at entry + 3 ATR;
- mid ⅓ on the first close < SMA20 from entry+4;
- runner on the first true state from entry+4;
- stop or cap closes every open leg.

The blend is the sum of weight × leg price; slippage applies to that blend and 0.30% commission once per trade. It agrees with `simH` **trade for trade, to 6 decimals of pnl, with 0 differences**, in all 26 runs: ONE, H1-03, -05, -06, -07, -08, H2-03, -05, F-01, -02, -05, S-a and S-b, each in real and base fills.

- **⅓ / ⅓ / ⅓ weighting (H2):** correct.
- **Same-bar order:** the close stop is checked before the target, so a bar that hits the target and closes below the stop is a stop. That is conservative.
- **Target fill:** at the level, and only if the high clears it by max(tick, 0.1%).
- **Entry:** next open. Slippage is 0.1% per side on EGX30 names and 0.2% elsewhere (`slipFor`).
- **Exits** fill at the signal bar's close. That is the repo convention; see M2 for why it matters more for market signals.
- **Low: trades still open at the data end are dropped without advancing `busyUntil`** (`r5-hybrid.mjs:163-165`). Later entries in the same stock can then overlap an unresolved trade:
  - H1-06 and H1-07 have 6 such later trades, F-02 has 4, ONE has 0;
  - the earliest unresolved signal is 2025-11-02, so none of them is in DISCOVERY;
  - it would touch CONFIRM-1 if a no-cap variant were ever run there.
  - simOne has the same behaviour (parity), so this needs a shared fix, not an r5 one.

## 4. Gates: independent recomputation

There are no finalists, so there is nothing to recompute on CONFIRM-1/2. Running them now would spend the reused quasi-OOS sets on failed variants, so I did not.

On DISCOVERY I used my own metric code and my own 1%-risk / 10-slot / 1× sized sim (entries from 2005). **Every number matches the committed table**, in real and base fills. Real fills:

| DISCOVERY (in-sample), real | Trades | WR | Med win | Med loss | Payoff | 0–2% wins | Total loss | Avg loser | Net | Net w/o top 5% | Streak | Summed DD | Sized CAGR / DD | Gate |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| ONE | 1,887 | 58.8% | +11.38% | −13.17% | 1.28 | 3.4% | −10,442% | −13.42% | +8,561% | +3,950% | 14 | −783% | 16.8% / −24.5% | — |
| H1-05 | 1,832 | 58.4% | +11.86% | −13.01% | 1.37 | 3.4% | −10,101% | −13.26% | +9,369% | +4,690% | 18 | −809% | 16.0% / −35.9% | 3/7 FAIL |
| H1-07 | 1,419 | 50.5% | +13.58% | −12.32% | 2.41 | 4.2% | −8,574% | −12.20% | +12,460% | +4,436% | 19 | −935% | 18.7% / −29.4% | 2/7 FAIL |
| H2-05 | 1,705 | 58.5% | +12.14% | −13.43% | 1.34 | 2.6% | −9,571% | −13.54% | +8,528% | +4,335% | 18 | −812% | 15.1% / −24.9% | 3/7 FAIL |
| F-01 | 1,758 | 52.8% | +15.02% | −12.61% | 1.98 | 4.5% | −10,565% | −12.74% | +12,889% | +6,699% | 21 | −881% | 21.9% / −34.3% | 3/7 FAIL |
| F-02 | 1,597 | 48.3% | +16.78% | −12.14% | 2.76 | 3.9% | −10,155% | −12.29% | +15,976% | +6,813% | 21 | −896% | 16.5% / −37.9% | 2/7 FAIL |
| S-a | 1,924 | 57.0% | +11.49% | −12.19% | 1.37 | 3.2% | −10,450% | −12.64% | +8,487% | +3,887% | 13 | −760% | 16.7% / −28.8% | 3/7 FAIL |
| S-b | 1,865 | 56.9% | +11.95% | −12.11% | 1.45 | 3.5% | −10,127% | −12.60% | +9,284% | +4,569% | 20 | −804% | 16.1% / −32.9% | 3/7 FAIL |

Also matched exactly: H1-03, -06 and -08, H2-03 and F-05. The tool re-runs of `--step baseline`, `discovery` and `streaks` are byte-identical to the committed docs, ignoring the run-time line. Unit tests: 6/6 pass.

**Win size (user gate).** No variant falls into the TP1 trap: 0–2% wins stay at 2.4–5.6% of trades. ONE itself fails "median win ≥ |median loss|" (+11.4% vs −13.2%).
- The variants that fix win size (H1 stock runners, all F) do it at WR 48–53% with streaks of 19–33.
- The variants that keep WR (M-a and S\|M runners, H2) keep median win below median loss.

S-a fails item 4 on total loss by just 8 points (−10,450% vs −10,442%), which is noise. It also fails items 2, 5 and 6, so this changes nothing.

## 5. The market exit's real effect: crash years

DISCOVERY ends in 2019, so 2020 cannot be tested without CONFIRM-1 data, which correctly stays unspent. I dropped trades whose holding period overlaps 2008, then 2008 and 2011 (real fills):

| Real fills | ONE net / CAGR | H1-03 (M-a runner) net / CAGR / DD | H1-05 (S\|M) net / CAGR / DD | H2-05 net / CAGR | F-01 net / CAGR / DD | F-02 net / CAGR / DD |
|---|---|---|---|---|---|---|
| All DISCOVERY | +8,561 / 16.8% | +9,151 / 13.1% / −34.5% | +9,369 / 16.0% / −35.9% | +8,528 / 15.1% | +12,889 / 21.9% / −34.3% | +15,976 / 16.5% / −37.9% |
| Net gain vs ONE | — | +590 | +808 | −33 | +4,328 | +7,415 |
| w/o 2008: gain vs ONE | (+8,329 / 16.8%) | +199 (CAGR 11.2%) | +608 (14.5%) | −177 | +3,793 (19.4%) | +6,409 (14.3%) |
| w/o 2008 + 2011: gain vs ONE | (+8,750 / 17.9%) | +155 (12.3%) | +580 (15.5%) | −236 | +3,739 (20.5%) | +6,190 (15.1%) |

Net and total loss by close year, variant minus ONE (real fills; `r5audit.out`):
- **H1-03:** gains in 2008 (+393), 2014 (+1,066) and 2017 (+590); losses in 2013 (−527) and 2016 (−760).
- **F-01:** gains in 2014 (+1,674), 2017 (+1,076), 2005 (+679) and 2008 (+504); losses in 2013 (−488) and 2016 (−710).

What this shows:
- **The pure market runner (H1-03) is mostly a 2008 effect.** 2008 provides two-thirds of its small net gain (+393 of +590). Without it, the sized CAGR gap to ONE widens from −3.7 to −5.6 points.
- **The F gains are not crash-driven.** 2008 is about 12% of F-01's gain; the rest is the full hold itself, spread over the bull years.
- **The sized-DD failure (item 5) is not in 2008 or 2011 either.** Removing them leaves every streak, summed DD and sized DD unchanged:
  - ONE's sized DD runs 2015-02 → 2016-01;
  - the variants' deeper DD (−29% to −38%) runs 2014-10/12 → 2016-10/2017-02, through the 2015–16 bear and the 2016 float;
  - the market guards make that drawdown *deeper and longer*, not shallower (`r5audit2.out`).
- **Every verdict is unchanged with the crash years removed.** Each variant still fails item 3 and item 4 (summed DD), and each still fails item 5.

## Issues

### M1 (medium): the streak headline is overstated, and for most variants it is one episode

`2026-12-11-r5-hybrid.md` line 12 says item 3 "sinks 24 of 25 variants by itself". No variant fails item 3 alone; all fail 4–6 items (`r5-discovery.md` gate table).

The longest losing run of 22 of the 25 variants starts on 2019-08-07/08/14 (`r5-streaks.md`): H1-01, -03…-06, -08…-10, H2-01…05, F-01…08 and S-b. The exceptions are H1-02 and H1-07 (2015-10) and S-a (2018-04, as ONE). These are the last weeks of DISCOVERY, when EGX breadth was below 35% on 50% of 2019's days. ONE also has an 11-trade run there.

Without entries from 2019-07 on, the streaks fall to 8–13 (H2-05 8, H1-05 11, F-01 11, F-02 13). That is no longer than ONE's 14 (`r5audit2.out`, measured for H1-03, H1-05, H2-05, F-01, F-02 and S-b). H1-07 keeps a 19-trade run in 2015-10.

Dropping that window is post-hoc, so it is not a valid gate. But it means "item 3 sinks the variants" rests mainly on one market episode at the edge of the set. The verdict still stands: the same variants also fail item 4 (summed DD) and item 5. Reword it as "fails items 3, 4 and 5; the item-3 failure is mostly the Aug–Sep 2019 cluster".

### M2 (medium): market exits act on the same close that defines them

M-a and M-b are read from the index or breadth close of the exit day, and the exit fills at that day's close (`marketStates`, `r5-hybrid.mjs:87-95`; exit at `C[i]`, line 145). This is causal by the repo's convention. But breadth needs about 100 closing prices, and EGX30 is computed from the closing auction. Neither is known when you would place a closing order.

Reading the previous day's market state instead (information only, DISCOVERY, real fills):

| Model | Net | Gain vs ONE | WR | Streak | Sized CAGR / DD |
|---|---|---|---|---|---|
| H1-03 same-day (tool) | +9,151 | +590 | 56.3% | 19 | 13.1% / −34.5% |
| H1-03 previous day | +8,661 | +100 | 55.9% | 21 | 13.4% / −31.4% |
| H1-05 previous day | +8,728 | +167 (was +808) | 57.8% | 19 | 15.0% / −34.7% |
| F-01 previous day | +12,016 | +3,455 (was +4,328) | 51.2% | 23 | 22.1% / −32.7% |

So 83% of the M-a runner's net gain depends on the same-close fill. The report's caveat ("the round-4 skeptic showed next-open moves every model the same way") was shown for stock detectors. It does not carry over to market signals.

No verdict flips, because these variants fail anyway. Any future market-exit round should declare a one-bar lag (or a next-open exit) as the realistic fill.

### M3 (medium): "full hold to invalidation + market guard" never guards before +3 ATR

The tool header (bd7425b, written before results) reuses the round-4 runner rule: S-inv/M-inv act only after the high clears +3 ATR and from entry+4. The protocol's F row only says "no partial; exit on S|M". The researcher disclosed this judgment call, and it was fixed before results, so it is not a breach. But it means the user's question ("hold the full position until invalidation") was tested only after +3 ATR, while 97.5% of ONE's loss sits in stops before +3 ATR.

Information-only run, DISCOVERY, real fills, my simulator: the same configs with S|M allowed from entry+4. These are not protocol variants, nothing is selected from them, and they are in-sample.

| Model | Trades | WR | Med win / loss | Payoff | 0–2% wins | Total loss | Avg loser | Streak | Summed DD | Net w/o top 5% | Sized CAGR / DD |
|---|---|---|---|---|---|---|---|---|---|---|---|
| ONE | 1,887 | 58.8% | +11.38 / −13.17 | 1.28 | 3.4% | −10,442% | −13.42% | 14 | −783% | +3,950% | 16.8% / −24.5% |
| F-01, S\|M active pre-target | 2,280 | 45.8% | +8.52 / −5.82 | 2.80 | 8.8% | −8,393% | −6.79% | 25 | −512% | +5,459% | 25.6% / −27.2% |
| F-02, S\|M active pre-target | 1,961 | 42.7% | +11.66 / −6.68 | 3.86 | 6.6% | −8,322% | −7.40% | 25 | −629% | +6,562% | 21.7% / −23.3% |
| ONE + M-a exit before +3 ATR | 2,374 | 51.0% | +7.61 / −6.46 | 1.85 | 7.2% | −8,606% | −7.39% | 18 | −421% | +3,408% | 18.9% / −23.2% |

A pre-target guard is the first exit idea in rounds 4–5 that cuts every loss line at once:
- total loss down by about 18–20%;
- average loser roughly halved;
- summed DD down by 20–46%;
- F-02's sized DD shallower than ONE's.

It pays for that with WR down 8–16 points and streaks of 18–25, so it still fails items 1 and 3. Its trade count rises 4–26%: exits come earlier, so the stock is free to re-enter. These numbers are in-sample, use same-close market states (M2) and have not been checked against a random-exit control. They are a lead for a new pre-declared protocol, not a result. They support the report's "What this leaves" (target the pre-+3-ATR zone), with the warning that the WR cost is large.

### L1 (low): breadth survivorship

Point-in-time listing is handled. The universe is today's EGX100, though, and only about 30–50 stocks are measurable before 2008. Breadth below 35% is therefore measured on survivors and is noisy in the early years. This does not affect the verdict.

### L2 (low): unresolved trades at the data end do not block later entries

See section 3. There is no DISCOVERY impact. Fix it jointly with simOne before any no-cap model is run on CONFIRM-1.

### L3 (low): PROMISING wording

The code requires items 2 and 7 as well. The protocol text names only 1, 3 and 4. Moot here, but align the two in the next protocol.

## Labels and arithmetic (item 6)

I checked every numeric claim in `2026-12-11-r5-hybrid.md` against the discovery table and my re-run:
- the WR spreads, "within 0.3–3.0 points", "costs 2.0–5.6 WR points";
- sized DD −34.5 to −36.1 and −41.4/−42.4;
- payoff 2.06–2.41; F summed DD worse by 98–138 points; sized DD deeper by 9.5–13.4 points;
- net +51–87%; 719 → 772 stops; 97.5% of loss before +3 ATR (10,181 / 10,442);
- the 44 runner variants (21 + 23); the by-family ranges.

All are correct. Every DISCOVERY figure is labelled in-sample.

Exceptions:
- The "by itself" wording (M1).
- The next-open caveat that does not transfer to market exits (M2).
- One borderline phrase: "in all six the median win stays below the median loss" holds for H1-08 by 0.01 point (+12.92% vs −12.93%).

## Reproduce

```bash
export PATH="/c/Users/PC/AppData/Roaming/fnm/aliases/default:$PATH"
node tools/backtest/r5-hybrid.mjs --data G:/tradingViewIndicator/data/egx-div --step discovery   # byte-identical to the committed log
node --test tools/backtest/r5-hybrid.test.mjs                                                       # 6/6
# probes (skeptic scratch, not committed): r5audit.mjs (independent states/pivots/sim/metrics/sized sim, crash years,
# lag and pre-target sensitivities), r5audit2.mjs (streak episodes, sized-DD location, unresolved trades), r5audit3.mjs (S-a stop mix)
```
