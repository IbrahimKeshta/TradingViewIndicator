# EGX redesign, track 2 "pullback": buy weakness inside an uptrend, stop under the measured pullback low (2026-12-11)

> Protocol: `docs/backtests/2026-12-11-egx-redesign-protocol.md` (binding, pre-declared). Script: `tools/backtest/rd-pullback.mjs`
> (tests: `node --test tools/backtest/rd-pullback.test.mjs`). Nothing in Pine, ThndrX or the shipped ONE model was changed.

## Verdict

**F1 — PROMISING (safer, less profit). F2 — PROMISING (safer, less profit). Neither PASSES.** Same verdict on CONFIRM-1 and CONFIRM-2.

In plain words:
- **The goals you asked for hold on both confirm sets:** win rate is higher (F1: 74.7% on 2020+ EGX100, 71.0% on the unseen-for-tuning
  extra stocks; ONE 65.9% / 67.1%), total loss is less than half of ONE's, the average loser is ~3.5–4.5 points smaller
  (−9 to −11% vs −13.5 to −15%), the longest losing streak is shorter (6–8 vs 9–11), and the drawdown is shallower.
  F1 on 2020+ is 0.3 points short of the 75% milestone.
- **It makes much less money.** Net is 37–47% of ONE's, PF is lower except F2 on CONFIRM-1, and the profit is thin once
  the best 5% of winners are removed: on CONFIRM-2 only **+429% (F1) / +439% (F2) vs ONE +4,811%**. On the extra stocks
  the result rests on a few big winners — the pattern you reject — so this is **not** a replacement for ONE.
- The pullback/turn entry has a real edge on DISCOVERY (random entries with the same trend filter and exits: WR 61.3% vs 70.8%),
  unlike ONE's entries. The weak part is the exit side: half (or a third) is banked at ~1 ATR and the locked rest rarely runs far.

| Finalist | Set | Trades | WR | PF | Total loss | Avg loss | Net | Streak | Max DD | Net w/o top 5% | Gate |
|---|---|---|---|---|---|---|---|---|---|---|---|
| ONE | CONFIRM-1 | 1,697 | 65.9% | 2.50 | −7,798% | −13.47% | +11,729% | 11 | −687% | +6,836% | ref |
| **F1** | CONFIRM-1 | 1,285 | **74.7%** 🟢⬆ | 2.36 🔴⬇ | **−3,248%** 🟢⬆ | **−10.00%** 🟢⬆ | +4,411% 🔴⬇ | **6** 🟢⬆ | **−268%** 🟢⬆ | +1,438% 🔴⬇ | PROMISING (r4, r5 miss) |
| **F2** | CONFIRM-1 | 1,348 | **70.5%** 🟢⬆ | **2.55** 🟢⬆ | **−3,563%** 🟢⬆ | **−8.97%** 🟢⬆ | +5,507% 🔴⬇ | **6** 🟢⬆ | **−350%** 🟢⬆ | +1,610% 🔴⬇ | PROMISING (r4 miss) |
| ONE | CONFIRM-2 | 1,165 | 67.1% | 2.40 | −5,749% | −15.01% | +8,054% | 9 | −379% | +4,811% | ref |
| **F1** | CONFIRM-2 | 810 | **71.0%** 🟢⬆ | 1.90 🔴⬇ | **−2,667%** 🟢⬆ | **−11.35%** 🟢⬆ | +2,405% 🔴⬇ | **7** 🟢⬆ | **−232%** 🟢⬆ | +429% 🔴⬇ | PROMISING (r4, r5 miss) |
| **F2** | CONFIRM-2 | 859 | **68.1%** 🟢⬆ | 2.02 🔴⬇ | **−2,908%** 🟢⬆ | **−10.61%** 🟢⬆ | +2,965% 🔴⬇ | **8** 🟢⬆ | **−284%** 🟢⬆ | +439% 🔴⬇ | PROMISING (r4, r5 miss) |

CONFIRM-2 = OPEN half of `egx-div-extra` (96 stocks), point-in-time liquid entries; ONE computed on the same stocks and filter.
Stocks net-profitable on CONFIRM-2: F1 44/63 (69.8%), F2 43/63 (68.3%), ONE 58/65 (89.2%) — rule 7 (≥ 60%) holds, but clearly below ONE.

## Commands

```bash
export PATH="/c/Users/PC/AppData/Roaming/fnm/aliases/default:$PATH"
D=G:/tradingViewIndicator/data/egx-div; X=G:/tradingViewIndicator/data/egx-div-extra
node tools/backtest/rd-pullback.mjs --data $D --measure                       # EGX pullback rhythm, DISCOVERY bars only
node tools/backtest/rd-pullback.mjs --data $D --discovery --random 100        # all variants + random control, DISCOVERY only
node tools/backtest/rd-pullback.mjs --data $D --extra $X --confirm            # finalists vs ONE on CONFIRM-1 / CONFIRM-2
node tools/backtest/rd-pullback.mjs --data $D --extra $X --finalist F1 --symbols-from exam   # EXAM: coordinator only, once
```

## Finalists (chosen on DISCOVERY only, declared here before CONFIRM-1/2)

Common to both (all decisions on the signal bar's close, entry at that close, daily bars, long only, one position per stock):

| Part | Rule |
|---|---|
| Eligibility | as ONE: bar ≥ 260, ATR14 ≥ 0.5% of close, volume SMA20 of the prior bar > 0; flat in the stock |
| Trend qualifier | close > SMA200, SMA200 > SMA200 of 20 bars ago (rising), SMA50 > SMA200, **close > SMA50**, **EGX30 close > its SMA200** on the signal date |
| Pullback | swing high = highest high of the 20 bars before the signal bar, at least 2 bars old; pullback low = lowest low from the bar after the swing high through the signal bar; depth = (swing high − pullback low) / ATR14 in **[1, 3]**; the pullback low is at most 3 bars old and **not on the signal bar** (the signal bar prints a higher low) |
| Turn | close > previous bar's high |
| Initial stop | pullback low − 0.5 ATR, distance clipped to **[2, 3] ATR** below entry; exit on a **close** at or below it, filled at that close |
| Target | max(swing high, entry + 1 ATR); fills when the high clears it by max(one tick, 0.1%), filled at the target |
| After the target | rest's stop → **entry + lock × ATR** (close-based); then it trails on structure: each confirmed swing-low pivot (3 bars each side, above the pullback low) raises the stop to pivot low − 0.5 ATR |
| Cap | 120 bars (exit at that close) |
| Costs | 0.30% round trip; summed %; trades across unadjusted restructurings dropped |

| Finalist | From | Bank at target | Lock after target | Why picked |
|---|---|---|---|---|
| **F1** | V22 | **1/2** | **+0.25 ATR** | Highest WR / lowest loss design on DISCOVERY (WR 70.8%, total loss −3,588% vs ONE −9,568%, streak 6); its one-step neighbours V29–V32 stay at WR 68–71.5% |
| **F2** | V33 | **1/3** | **+0.5 ATR** | Profit-tilted version (PF 3.27, net +8,561%, net w/o top 5% +3,707%) that keeps WR ≥ 65% (68.0%) |

Code: `FINALISTS.F1/F2` in `rd-pullback.mjs` (`finalistCfg('F1')`).

## Labels

- **DISCOVERY** (EGX30/EGX70 trades opened before 2020-01-01): in-sample; every number below in this section was used to design.
- CONFIRM-1 (EGX30/EGX70, 2020+): in-sample-ish split (the years were seen in earlier research), checked once, no tuning.
- CONFIRM-2 (OPEN half of `egx-div-extra`, point-in-time liquid entries): quasi-out-of-sample, checked once, no tuning.
- EXAM: not loaded, not run by this track.

## Step 1 — EGX pullback rhythm (DISCOVERY bars only)

### Pullbacks after a new 20-bar high in an uptrend (C > rising SMA200, SMA50 > SMA200), DISCOVERY bars (< 2020-01-01)

6,205 episodes in 101 stocks. Episode = the decline from the swing-high bar until a higher high (or 60 bars).

| Measure | p10 | p25 | median | p75 | p90 |
|---|---|---|---|---|---|
| Depth, ATR | 0.97 | 1.46 | 2.43 | 4.51 | 7.51 |
| Depth, % | 2.75 | 4.65 | 8.26 | 16.33 | 27.64 |
| Bars high → low | 1.00 | 1.00 | 3.00 | 12.00 | 38.00 |
| Bars low → new high (resumed only) | 1.00 | 1.00 | 3.00 | 7.00 | 16.00 |

Resumed (new high within 60 bars): 82.1%. Closed below SMA200 during the pullback: 13.7%.

Resumption rate by depth:

| Depth (ATR) | Episodes | Resumed |
|---|---|---|
| 0–1 | 672 | 99.9% |
| 1–2 | 1,858 | 99.8% |
| 2–3 | 1,148 | 99.3% |
| 3–4 | 717 | 92.9% |
| 4–6 | 779 | 65.9% |
| 6–∞ | 1,031 | 24.2% |

### Does the pullback low hold? First turn (close > prior bar's high) in each episode; stop = pullback low − 0.25 ATR (close-based), target = the swing high, 60 bars

| Depth at turn (ATR) | Turns | Held (swing high first) | Broke (stop first) | Neither | Median stop dist (ATR) | Median target dist (ATR) | Break-even WR S/(S+T) |
|---|---|---|---|---|---|---|---|
| 0–1 | 47 | 70.2% | 29.8% | 0.0% | 0.63 | 0.35 | 64.0% |
| 1–2 | 812 | 72.7% | 27.2% | 0.1% | 1.22 | 0.67 | 64.3% |
| 2–3 | 1,252 | 65.9% | 33.9% | 0.2% | 1.42 | 1.25 | 53.2% |
| 3–4 | 815 | 53.3% | 43.7% | 3.1% | 1.51 | 2.11 | 41.7% |
| 4–6 | 604 | 45.5% | 44.0% | 10.4% | 1.72 | 3.26 | 34.6% |
| 6–∞ | 231 | 22.1% | 57.1% | 20.8% | 1.74 | 5.54 | 23.9% |

What this says:
- In an established uptrend, EGX pullbacks after a new 20-bar high are short (median 3 bars to the low) and **1–3 ATR deep**
  (median 2.4 ATR, 8%). Up to 3 ATR, 99% resume to a new high within 60 bars; past 4 ATR the trend is usually over (66% / 24%).
- At the first turn (close above the prior bar's high), a stop just under the pullback low holds and the swing high is
  reached first in 66–73% of 1–3 ATR pullbacks, **8–13 points above the break-even rate S/(S+T)** — a real edge, but the
  swing high is close (0.7–1.3 ATR): banking everything there is the "TP1 at 0.2–0.5R" trap. So the design banks part at
  the swing high, locks the rest just above entry, and lets the rest run on structure.

## Step 2 — every variant tried on DISCOVERY (33 of the 40 allowed)

ONE on DISCOVERY reproduces the published figure exactly (1,940 trades, 61.9%, total loss −9,568%, streak 11; `2026-12-11-one-loss-before-target.md`).

## DISCOVERY (EGX30/EGX70, trades opened before 2020-01-01)

| ONE → variant | Trades | W / L | WR | PF | Total Win | Total Loss | Net | Avg Loss | Avg R | Streak | Max DD | Net w/o top 5% |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| ONE (reference) | 1,940 | 1,200 / 740 | 61.9% | 2.10 | +20,080% | -9,568% | +10,511% | -12.93% | +0.51 | 11 | -698% | +5,513% |
| V01 | 1,940 → **2,278** | 1,200 / 740 → **1,207 / 1,071** | 61.9% → **53.0%** 🔴⬇ | 2.10 → **2.05** 🔴⬇ | +20,080% → **+18,729%** 🔴⬇ | -9,568% → **-9,141%** 🟢⬆ | +10,511% → **+9,589%** 🔴⬇ | -12.93% → **-8.53%** 🟢⬆ | +0.51 → **+0.79** 🟢⬆ | 11 → **28** 🔴⬇ | -698% → **-753%** 🔴⬇ | +5,513% → **+3,656%** 🔴⬇ |
| V02 | 1,940 → **1,709** | 1,200 / 740 → **1,035 / 674** | 61.9% → **60.6%** 🔴⬇ | 2.10 → **2.47** 🟢⬆ | +20,080% → **+10,958%** 🔴⬇ | -9,568% → **-4,428%** 🟢⬆ | +10,511% → **+6,530%** 🔴⬇ | -12.93% → **-6.57%** 🟢⬆ | +0.51 → **+0.78** 🟢⬆ | 11 → **14** 🔴⬇ | -698% → **-280%** 🟢⬆ | +5,513% → **+2,503%** 🔴⬇ |
| V03 | 1,940 → **1,845** | 1,200 / 740 → **882 / 963** | 61.9% → **47.8%** 🔴⬇ | 2.10 → **2.44** 🟢⬆ | +20,080% → **+10,215%** 🔴⬇ | -9,568% → **-4,181%** 🟢⬆ | +10,511% → **+6,033%** 🔴⬇ | -12.93% → **-4.34%** 🟢⬆ | +0.51 → **+0.67** 🟢⬆ | 11 → **19** 🔴⬇ | -698% → **-277%** 🟢⬆ | +5,513% → **+2,387%** 🔴⬇ |
| V04 | 1,940 → **1,665** | 1,200 / 740 → **1,031 / 634** | 61.9% | 2.10 → **2.41** 🟢⬆ | +20,080% → **+11,083%** 🔴⬇ | -9,568% → **-4,594%** 🟢⬆ | +10,511% → **+6,489%** 🔴⬇ | -12.93% → **-7.25%** 🟢⬆ | +0.51 → **+0.69** 🟢⬆ | 11 → **14** 🔴⬇ | -698% → **-305%** 🟢⬆ | +5,513% → **+2,461%** 🔴⬇ |
| V05 | 1,940 → **1,306** | 1,200 / 740 → **811 / 495** | 61.9% → **62.1%** 🟢⬆ | 2.10 → **2.52** 🟢⬆ | +20,080% → **+8,864%** 🔴⬇ | -9,568% → **-3,520%** 🟢⬆ | +10,511% → **+5,344%** 🔴⬇ | -12.93% → **-7.11%** 🟢⬆ | +0.51 → **+0.75** 🟢⬆ | 11 → **13** 🔴⬇ | -698% → **-288%** 🟢⬆ | +5,513% → **+2,063%** 🔴⬇ |
| V06 | 1,940 → **1,617** | 1,200 / 740 → **1,010 / 607** | 61.9% → **62.5%** 🟢⬆ | 2.10 → **2.52** 🟢⬆ | +20,080% → **+11,055%** 🔴⬇ | -9,568% → **-4,385%** 🟢⬆ | +10,511% → **+6,670%** 🔴⬇ | -12.93% → **-7.22%** 🟢⬆ | +0.51 → **+0.74** 🟢⬆ | 11 | -698% → **-331%** 🟢⬆ | +5,513% → **+2,578%** 🔴⬇ |
| V07 | 1,940 → **1,709** | 1,200 / 740 → **903 / 806** | 61.9% → **52.8%** 🔴⬇ | 2.10 → **2.88** 🟢⬆ | +20,080% → **+13,211%** 🔴⬇ | -9,568% → **-4,590%** 🟢⬆ | +10,511% → **+8,620%** 🔴⬇ | -12.93% → **-5.70%** 🟢⬆ | +0.51 → **+1.04** 🟢⬆ | 11 → **14** 🔴⬇ | -698% → **-313%** 🟢⬆ | +5,513% → **+3,670%** 🔴⬇ |
| V08 | 1,940 → **1,689** | 1,200 / 740 → **1,091 / 598** | 61.9% → **64.6%** 🟢⬆ | 2.10 → **2.47** 🟢⬆ | +20,080% → **+11,188%** 🔴⬇ | -9,568% → **-4,536%** 🟢⬆ | +10,511% → **+6,652%** 🔴⬇ | -12.93% → **-7.59%** 🟢⬆ | +0.51 → **+0.69** 🟢⬆ | 11 → **8** 🟢⬆ | -698% → **-324%** 🟢⬆ | +5,513% → **+2,391%** 🔴⬇ |
| V09 | 1,940 → **1,550** | 1,200 / 740 → **1,014 / 536** | 61.9% → **65.4%** 🟢⬆ | 2.10 → **2.52** 🟢⬆ | +20,080% → **+11,422%** 🔴⬇ | -9,568% → **-4,539%** 🟢⬆ | +10,511% → **+6,884%** 🔴⬇ | -12.93% → **-8.47%** 🟢⬆ | +0.51 → **+0.63** 🟢⬆ | 11 → **10** 🟢⬆ | -698% → **-326%** 🟢⬆ | +5,513% → **+2,703%** 🔴⬇ |
| V10 | 1,940 → **1,562** | 1,200 / 740 → **985 / 577** | 61.9% → **63.1%** 🟢⬆ | 2.10 → **2.57** 🟢⬆ | +20,080% → **+10,750%** 🔴⬇ | -9,568% → **-4,187%** 🟢⬆ | +10,511% → **+6,563%** 🔴⬇ | -12.93% → **-7.26%** 🟢⬆ | +0.51 → **+0.72** 🟢⬆ | 11 | -698% → **-299%** 🟢⬆ | +5,513% → **+2,562%** 🔴⬇ |
| V11 | 1,940 → **1,565** | 1,200 / 740 → **1,065 / 500** | 61.9% → **68.1%** 🟢⬆ | 2.10 → **2.50** 🟢⬆ | +20,080% → **+11,191%** 🔴⬇ | -9,568% → **-4,485%** 🟢⬆ | +10,511% → **+6,706%** 🔴⬇ | -12.93% → **-8.97%** 🟢⬆ | +0.51 → **+0.61** 🟢⬆ | 11 → **7** 🟢⬆ | -698% → **-305%** 🟢⬆ | +5,513% → **+2,533%** 🔴⬇ |
| V12 | 1,940 → **1,881** | 1,200 / 740 → **1,310 / 571** | 61.9% → **69.6%** 🟢⬆ | 2.10 → **2.00** 🔴⬇ | +20,080% → **+10,743%** 🔴⬇ | -9,568% → **-5,375%** 🟢⬆ | +10,511% → **+5,368%** 🔴⬇ | -12.93% → **-9.41%** 🟢⬆ | +0.51 → **+0.37** 🔴⬇ | 11 → **6** 🟢⬆ | -698% → **-271%** 🟢⬆ | +5,513% → **+1,997%** 🔴⬇ |
| V13 | 1,940 → **1,565** | 1,200 / 740 → **986 / 579** | 61.9% → **63.0%** 🟢⬆ | 2.10 → **2.94** 🟢⬆ | +20,080% → **+13,469%** 🔴⬇ | -9,568% → **-4,581%** 🟢⬆ | +10,511% → **+8,888%** 🔴⬇ | -12.93% → **-7.91%** 🟢⬆ | +0.51 → **+0.81** 🟢⬆ | 11 → **8** 🟢⬆ | -698% → **-341%** 🟢⬆ | +5,513% → **+3,652%** 🔴⬇ |
| V14 | 1,940 → **1,481** | 1,200 / 740 → **993 / 488** | 61.9% → **67.0%** 🟢⬆ | 2.10 → **2.54** 🟢⬆ | +20,080% → **+10,963%** 🔴⬇ | -9,568% → **-4,321%** 🟢⬆ | +10,511% → **+6,642%** 🔴⬇ | -12.93% → **-8.85%** 🟢⬆ | +0.51 → **+0.67** 🟢⬆ | 11 → **6** 🟢⬆ | -698% → **-333%** 🟢⬆ | +5,513% → **+2,590%** 🔴⬇ |
| V15 | 1,940 → **1,685** | 1,200 / 740 → **1,154 / 531** | 61.9% → **68.5%** 🟢⬆ | 2.10 → **2.22** 🟢⬆ | +20,080% → **+10,710%** 🔴⬇ | -9,568% → **-4,829%** 🟢⬆ | +10,511% → **+5,881%** 🔴⬇ | -12.93% → **-9.09%** 🟢⬆ | +0.51 → **+0.48** 🔴⬇ | 11 → **7** 🟢⬆ | -698% → **-294%** 🟢⬆ | +5,513% → **+2,032%** 🔴⬇ |
| V16 | 1,940 → **1,521** | 1,200 / 740 → **1,031 / 490** | 61.9% → **67.8%** 🟢⬆ | 2.10 → **2.61** 🟢⬆ | +20,080% → **+11,411%** 🔴⬇ | -9,568% → **-4,369%** 🟢⬆ | +10,511% → **+7,042%** 🔴⬇ | -12.93% → **-8.92%** 🟢⬆ | +0.51 → **+0.66** 🟢⬆ | 11 → **7** 🟢⬆ | -698% → **-324%** 🟢⬆ | +5,513% → **+2,595%** 🔴⬇ |
| V17 | 1,940 → **1,381** | 1,200 / 740 → **702 / 679** | 61.9% → **50.8%** 🔴⬇ | 2.10 → **2.63** 🟢⬆ | +20,080% → **+10,962%** 🔴⬇ | -9,568% → **-4,173%** 🟢⬆ | +10,511% → **+6,789%** 🔴⬇ | -12.93% → **-6.15%** 🟢⬆ | +0.51 → **+0.70** 🟢⬆ | 11 → **23** 🔴⬇ | -698% → **-358%** 🟢⬆ | +5,513% → **+3,436%** 🔴⬇ |
| V18 | 1,940 → **1,427** | 1,200 / 740 → **617 / 810** | 61.9% → **43.2%** 🔴⬇ | 2.10 → **3.04** 🟢⬆ | +20,080% → **+13,528%** 🔴⬇ | -9,568% → **-4,448%** 🟢⬆ | +10,511% → **+9,080%** 🔴⬇ | -12.93% → **-5.49%** 🟢⬆ | +0.51 → **+0.90** 🟢⬆ | 11 → **23** 🔴⬇ | -698% → **-389%** 🟢⬆ | +5,513% → **+5,092%** 🔴⬇ |
| V19 | 1,940 → **1,458** | 1,200 / 740 → **1,011 / 447** | 61.9% → **69.3%** 🟢⬆ | 2.10 → **2.65** 🟢⬆ | +20,080% → **+10,651%** 🔴⬇ | -9,568% → **-4,018%** 🟢⬆ | +10,511% → **+6,634%** 🔴⬇ | -12.93% → **-8.99%** 🟢⬆ | +0.51 → **+0.61** 🟢⬆ | 11 → **6** 🟢⬆ | -698% → **-266%** 🟢⬆ | +5,513% → **+2,724%** 🔴⬇ |
| V20 | 1,940 → **1,430** | 1,200 / 740 → **995 / 435** | 61.9% → **69.6%** 🟢⬆ | 2.10 → **2.68** 🟢⬆ | +20,080% → **+10,625%** 🔴⬇ | -9,568% → **-3,959%** 🟢⬆ | +10,511% → **+6,666%** 🔴⬇ | -12.93% → **-9.10%** 🟢⬆ | +0.51 → **+0.66** 🟢⬆ | 11 → **6** 🟢⬆ | -698% → **-301%** 🟢⬆ | +5,513% → **+2,736%** 🔴⬇ |
| V21 | 1,940 → **1,543** | 1,200 / 740 → **1,061 / 482** | 61.9% → **68.8%** 🟢⬆ | 2.10 → **2.57** 🟢⬆ | +20,080% → **+11,061%** 🔴⬇ | -9,568% → **-4,309%** 🟢⬆ | +10,511% → **+6,753%** 🔴⬇ | -12.93% → **-8.94%** 🟢⬆ | +0.51 → **+0.61** 🟢⬆ | 11 → **9** 🟢⬆ | -698% → **-311%** 🟢⬆ | +5,513% → **+2,581%** 🔴⬇ |
| V22 | 1,940 → **1,332** | 1,200 / 740 → **943 / 389** | 61.9% → **70.8%** 🟢⬆ | 2.10 → **2.82** 🟢⬆ | +20,080% → **+10,109%** 🔴⬇ | -9,568% → **-3,588%** 🟢⬆ | +10,511% → **+6,521%** 🔴⬇ | -12.93% → **-9.22%** 🟢⬆ | +0.51 → **+0.66** 🟢⬆ | 11 → **6** 🟢⬆ | -698% → **-271%** 🟢⬆ | +5,513% → **+2,810%** 🔴⬇ |
| V23 | 1,940 → **1,356** | 1,200 / 740 → **955 / 401** | 61.9% → **70.4%** 🟢⬆ | 2.10 → **2.77** 🟢⬆ | +20,080% → **+10,201%** 🔴⬇ | -9,568% → **-3,686%** 🟢⬆ | +10,511% → **+6,515%** 🔴⬇ | -12.93% → **-9.19%** 🟢⬆ | +0.51 → **+0.65** 🟢⬆ | 11 → **6** 🟢⬆ | -698% → **-255%** 🟢⬆ | +5,513% → **+2,805%** 🔴⬇ |
| V24 | 1,940 → **1,390** | 1,200 / 740 → **962 / 428** | 61.9% → **69.2%** 🟢⬆ | 2.10 → **2.28** 🟢⬆ | +20,080% → **+9,633%** 🔴⬇ | -9,568% → **-4,226%** 🟢⬆ | +10,511% → **+5,407%** 🔴⬇ | -12.93% → **-9.87%** 🟢⬆ | +0.51 → **+0.53** 🟢⬆ | 11 → **10** 🟢⬆ | -698% → **-487%** 🟢⬆ | +5,513% → **+1,717%** 🔴⬇ |
| V25 | 1,940 → **1,249** | 1,200 / 740 → **827 / 422** | 61.9% → **66.2%** 🟢⬆ | 2.10 → **2.55** 🟢⬆ | +20,080% → **+10,598%** 🔴⬇ | -9,568% → **-4,150%** 🟢⬆ | +10,511% → **+6,448%** 🔴⬇ | -12.93% → **-9.83%** 🟢⬆ | +0.51 → **+0.70** 🟢⬆ | 11 → **7** 🟢⬆ | -698% → **-308%** 🟢⬆ | +5,513% → **+3,005%** 🔴⬇ |
| V26 | 1,940 → **1,332** | 1,200 / 740 → **868 / 464** | 61.9% → **65.2%** 🟢⬆ | 2.10 → **3.34** 🟢⬆ | +20,080% → **+12,223%** 🔴⬇ | -9,568% → **-3,658%** 🟢⬆ | +10,511% → **+8,565%** 🔴⬇ | -12.93% → **-7.88%** 🟢⬆ | +0.51 → **+0.88** 🟢⬆ | 11 → **8** 🟢⬆ | -698% → **-289%** 🟢⬆ | +5,513% → **+3,953%** 🔴⬇ |
| V27 | 1,940 → **1,593** | 1,200 / 740 → **1,125 / 468** | 61.9% → **70.6%** 🟢⬆ | 2.10 → **2.54** 🟢⬆ | +20,080% → **+10,954%** 🔴⬇ | -9,568% → **-4,306%** 🟢⬆ | +10,511% → **+6,648%** 🔴⬇ | -12.93% → **-9.20%** 🟢⬆ | +0.51 → **+0.52** 🟢⬆ | 11 → **6** 🟢⬆ | -698% → **-308%** 🟢⬆ | +5,513% → **+1,820%** 🔴⬇ |
| V28 | 1,940 → **1,593** | 1,200 / 740 → **1,146 / 447** | 61.9% → **71.9%** 🟢⬆ | 2.10 → **2.19** 🟢⬆ | +20,080% → **+9,380%** 🔴⬇ | -9,568% → **-4,274%** 🟢⬆ | +10,511% → **+5,106%** 🔴⬇ | -12.93% → **-9.56%** 🟢⬆ | +0.51 → **+0.39** 🔴⬇ | 11 → **6** 🟢⬆ | -698% → **-292%** 🟢⬆ | +5,513% → **+1,377%** 🔴⬇ |
| V29 | 1,940 → **1,359** | 1,200 / 740 → **940 / 419** | 61.9% → **69.2%** 🟢⬆ | 2.10 → **2.74** 🟢⬆ | +20,080% → **+9,972%** 🔴⬇ | -9,568% → **-3,635%** 🟢⬆ | +10,511% → **+6,337%** 🔴⬇ | -12.93% → **-8.68%** 🟢⬆ | +0.51 → **+0.67** 🟢⬆ | 11 → **6** 🟢⬆ | -698% → **-250%** 🟢⬆ | +5,513% → **+2,695%** 🔴⬇ |
| V30 | 1,940 → **1,428** | 1,200 / 740 → **973 / 455** | 61.9% → **68.1%** 🟢⬆ | 2.10 → **2.53** 🟢⬆ | +20,080% → **+11,048%** 🔴⬇ | -9,568% → **-4,366%** 🟢⬆ | +10,511% → **+6,682%** 🔴⬇ | -12.93% → **-9.60%** 🟢⬆ | +0.51 → **+0.64** 🟢⬆ | 11 → **7** 🟢⬆ | -698% → **-302%** 🟢⬆ | +5,513% → **+2,739%** 🔴⬇ |
| V31 | 1,940 → **1,189** | 1,200 / 740 → **832 / 357** | 61.9% → **70.0%** 🟢⬆ | 2.10 → **2.73** 🟢⬆ | +20,080% → **+9,083%** 🔴⬇ | -9,568% → **-3,325%** 🟢⬆ | +10,511% → **+5,758%** 🔴⬇ | -12.93% → **-9.31%** 🟢⬆ | +0.51 → **+0.66** 🟢⬆ | 11 → **6** 🟢⬆ | -698% → **-208%** 🟢⬆ | +5,513% → **+2,425%** 🔴⬇ |
| V32 | 1,940 → **1,398** | 1,200 / 740 → **999 / 399** | 61.9% → **71.5%** 🟢⬆ | 2.10 → **2.76** 🟢⬆ | +20,080% → **+10,253%** 🔴⬇ | -9,568% → **-3,715%** 🟢⬆ | +10,511% → **+6,538%** 🔴⬇ | -12.93% → **-9.31%** 🟢⬆ | +0.51 → **+0.63** 🟢⬆ | 11 → **6** 🟢⬆ | -698% → **-267%** 🟢⬆ | +5,513% → **+2,742%** 🔴⬇ |
| V33 | 1,940 → **1,398** | 1,200 / 740 → **951 / 447** | 61.9% → **68.0%** 🟢⬆ | 2.10 → **3.27** 🟢⬆ | +20,080% → **+12,327%** 🔴⬇ | -9,568% → **-3,766%** 🟢⬆ | +10,511% → **+8,561%** 🔴⬇ | -12.93% → **-8.42%** 🟢⬆ | +0.51 → **+0.83** 🟢⬆ | 11 → **7** 🟢⬆ | -698% → **-284%** 🟢⬆ | +5,513% → **+3,707%** 🔴⬇ |

| Id | Rule change | Median stop (ATR) | Target hit % | Avg loss % | Stocks profitable |
|---|---|---|---|---|---|
| V01 | base: SMA200 trend, 20-bar swing, depth 1–6 ATR, turn close>prior high, stop low−0.25ATR [1,3], ½ at swing high, BE after T1, pivot trail | 1.59 | 53.9% | -8.53 | 65/83 |
| V02 | V01 + depth 1–3 ATR (measured: highest hold rate) | 1.51 | 64.8% | -6.57 | 67/83 |
| V03 | V02 + target = swing high exactly (no 1-ATR floor) | 1.50 | 71.0% | -4.34 | 66/83 |
| V04 | V02 + stop floor 1.5 ATR | 1.51 | 66.2% | -7.25 | 67/83 |
| V05 | V02 + 126-bar return ≥ 20% | 1.54 | 66.1% | -7.11 | 63/83 |
| V06 | V02 + stop buffer 0.5 ATR | 1.75 | 66.9% | -7.22 | 65/83 |
| V07 | V02 + bank 1/3 at target | 1.51 | 64.8% | -5.70 | 67/83 |
| V08 | V06 + after target the rest stop = entry + 0.25 ATR (lock the win) | 1.75 | 67.0% | -7.59 | 65/83 |
| V09 | V06 + stop floor 2.0 ATR | 2.00 | 70.1% | -8.47 | 65/83 |
| V10 | V06 + turn bar must print a higher low (low > pullback low) | 1.80 | 67.3% | -7.26 | 66/83 |
| V11 | V08 + V09 + V10 (lock 0.25, floor 2.0, higher-low turn) | 2.00 | 70.7% | -8.97 | 68/83 |
| V12 | V11 + rest trails on close < SMA20 instead of pivot lows | 2.00 | 71.5% | -9.41 | 65/83 |
| V13 | V11 + bank 1/3 at target | 2.00 | 70.7% | -7.91 | 69/83 |
| V14 | V11 + pivot trail with 5 bars each side (wider swing structure) | 2.00 | 70.4% | -8.85 | 64/83 |
| V15 | V11 + rest trails on highest close − 3 ATR (volatility trail) | 2.00 | 70.9% | -9.09 | 67/83 |
| V16 | V11 + cap 250 bars (long-running trades) | 2.00 | 70.8% | -8.92 | 69/83 |
| V17 | V11 but after target the rest stop = the level where the whole trade nets +0.1% (net lock) instead of entry + 0.25 ATR | 2.00 | 70.6% | -6.15 | 68/83 |
| V18 | V17 + bank 1/3 | 2.00 | 71.0% | -5.49 | 67/83 |
| V19 | V11 + turn bar closes above SMA50 | 2.00 | 71.8% | -8.99 | 70/83 |
| V20 | V11 + EGX30 above its SMA200 (pullbacks only in a healthy market) | 2.00 | 71.5% | -9.10 | 69/83 |
| V21 | V11 + turn bar closes above SMA20 | 2.00 | 71.5% | -8.94 | 69/83 |
| V22 | V11 + close above SMA50 + EGX30 above SMA200 | 2.00 | 72.4% | -9.22 | 68/83 |
| V23 | V22 + depth from 0.5 ATR (more trades) | 2.00 | 72.4% | -9.19 | 68/83 |
| V24 | V22 with the trend on SMA100 (rising, close above, SMA50 above) instead of SMA200 | 2.00 | 70.9% | -9.87 | 66/83 |
| V25 | V22 + target floor 1.5 ATR (target = max(swing high, entry + 1.5 ATR)) | 2.00 | 66.4% | -9.83 | 65/83 |
| V26 | V22 + bank 1/3 | 2.00 | 72.4% | -7.88 | 70/83 |
| V27 | V26 + after the target the rest stop is a resting stop order (low touches it, fill min(open, stop)) | 2.00 | 72.9% | -9.20 | 68/83 |
| V28 | V22 + after the target the rest stop is a resting stop order | 2.00 | 72.9% | -9.56 | 66/83 |
| V29 | V22 neighbour: stop floor 1.75 ATR | 1.84 | 70.6% | -8.68 | 66/83 |
| V30 | V22 neighbour: depth up to 3.5 ATR | 2.00 | 69.8% | -9.60 | 66/83 |
| V31 | V22 neighbour: swing high over 30 bars | 2.00 | 72.2% | -9.31 | 68/83 |
| V32 | V22 neighbour: lock entry + 0.5 ATR | 2.00 | 72.7% | -9.31 | 69/83 |
| V33 | V26 + lock entry + 0.5 ATR | 2.00 | 72.7% | -8.42 | 71/83 |

### Random-entry control (DISCOVERY): same trend filter, stop/target/exit rules and per-stock density; 100 seeds

| Finalist | Actual WR | Random WR p5 / median / p95 | Actual PF | Random PF median | Actual total loss | Random total loss median | Actual streak | Random streak median |
|---|---|---|---|---|---|---|---|---|
| F1 (V22) | 70.8% | 59.6 / 61.3 / 62.4% | 2.82 | 2.14 | -3,588% | -5,258% | 6 | 12.5 |
| F2 (V33) | 68.0% | 58.0 / 59.8 / 61.3% | 3.27 | 2.47 | -3,766% | -5,447% | 7 | 14 |

Notes on the log (DISCOVERY only):
- Depth cap 3 ATR (V02) halved total loss but WR stayed ~61% because many trades hit the target and then gave the rest
  back below entry; locking the rest at entry + 0.25 ATR (V08), a 2-ATR stop floor (V09, the measured stop of a 1–3 ATR
  pullback sits ~1.5 ATR below entry, too close to the daily noise) and a higher-low turn (V10) each added WR; together (V11) 68.1%.
- Exits for the rest (SMA20, chandelier, wider pivots, 250-bar cap, intraday stop order) did not raise profit (V12, V14–V16, V27, V28).
- A rest stop below entry ("whole trade nets +0.1%", V17/V18) turns many trades into scratch losers: WR 43–51%, streak 23. Rejected.
- Trend quality and market filters: close > SMA50 (V19) and EGX30 > SMA200 (V20) each +1.2–1.5 WR; both (V22) 70.8%, streak 6.
  Unlike ONE (no regime difference), buying dips does depend on the market: DISCOVERY trades with EGX30 below SMA200 had WR 58.9% (V11 breakdown).
- The profit gap to ONE is structural: winners average ~+10% (half at ~1 ATR) vs ONE's ~+17%. Bank 1/3 (V26/V33) narrows it.

## CONFIRM-1 and CONFIRM-2 (run once, after the finalists were committed in `60aab0a`)

### F1 (V22): Pullback, half at the swing high

| Set: ONE → finalist | Trades | W / L | WR | PF | Total Win | Total Loss | Net | Avg Loss | Avg R | Streak | Max DD | Net w/o top 5% |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| CONFIRM-1 (EGX30/EGX70, 2020-01-01 on) | 1,697 → **1,285** | 1,118 / 579 → **960 / 325** | 65.9% → **74.7%** 🟢⬆ | 2.50 → **2.36** 🔴⬇ | +19,528% → **+7,660%** 🔴⬇ | -7,798% → **-3,248%** 🟢⬆ | +11,729% → **+4,411%** 🔴⬇ | -13.47% → **-10.00%** 🟢⬆ | +0.61 → **+0.43** 🔴⬇ | 11 → **6** 🟢⬆ | -687% → **-268%** 🟢⬆ | +6,836% → **+1,438%** 🔴⬇ |
| CONFIRM-2 (OPEN extras, liquid, 96 stocks) | 1,165 → **810** | 782 / 383 → **575 / 235** | 67.1% → **71.0%** 🟢⬆ | 2.40 → **1.90** 🔴⬇ | +13,803% → **+5,072%** 🔴⬇ | -5,749% → **-2,667%** 🟢⬆ | +8,054% → **+2,405%** 🔴⬇ | -15.01% → **-11.35%** 🟢⬆ | +0.54 → **+0.32** 🔴⬇ | 9 → **7** 🟢⬆ | -379% → **-232%** 🟢⬆ | +4,811% → **+429%** 🔴⬇ |

Net-profitable / traded stocks — CONFIRM-1: ONE 90/99, F1 78/97; CONFIRM-2: ONE 58/65 (89.2%), F1 44/63 (69.8%).

F1 CONFIRM-1 — per entry year (trades / WR / PF / total loss / net):

| Year | ONE | Finalist |
|---|---|---|
| 2020 | 200 / 67.5% / 3.03 / -933 / +1,898 | 31 / 61.3% / 2.02 / -133 / +136 |
| 2021 | 209 / 59.8% / 1.90 / -1,264 / +1,140 | 135 / 68.9% / 1.47 / -426 / +199 |
| 2022 | 193 / 63.7% / 2.11 / -1,039 / +1,150 | 81 / 80.2% / 3.15 / -185 / +399 |
| 2023 | 278 / 70.9% / 3.49 / -1,100 / +2,744 | 293 / 78.2% / 2.86 / -757 / +1,411 |
| 2024 | 264 / 61.0% / 1.70 / -1,472 / +1,030 | 230 / 69.1% / 1.25 / -722 / +180 |
| 2025 | 305 / 66.6% / 2.75 / -1,119 / +1,960 | 273 / 77.3% / 3.64 / -512 / +1,354 |
| 2026 | 248 / 70.2% / 3.08 / -870 / +1,808 | 242 / 76.0% / 2.43 / -513 / +733 |

F1 CONFIRM-2 — per entry year (trades / WR / PF / total loss / net):

| Year | ONE | Finalist |
|---|---|---|
| 2003 | 4 / 100.0% / 99.00 / +0 / +58 | 4 / 100.0% / 99.00 / +0 / +63 |
| 2004 | 10 / 70.0% / 3.80 / -24 / +68 | 11 / 81.8% / 1.06 / -26 / +2 |
| 2005 | 10 / 100.0% / 99.00 / +0 / +274 | 10 / 100.0% / 99.00 / +0 / +176 |
| 2006 | 15 / 80.0% / 3.80 / -46 / +128 | 4 / 50.0% / 0.18 / -41 / -33 |
| 2007 | 24 / 79.2% / 5.42 / -58 / +257 | 27 / 66.7% / 1.91 / -80 / +73 |
| 2008 | 33 / 51.5% / 1.69 / -292 / +201 | 27 / 59.3% / 2.43 / -157 / +226 |
| 2009 | 58 / 65.5% / 2.73 / -354 / +611 | 36 / 69.4% / 0.84 / -146 / -23 |
| 2010 | 43 / 51.2% / 0.68 / -328 / -103 | 23 / 69.6% / 0.81 / -50 / -10 |
| 2011 | 24 / 25.0% / 0.18 / -255 / -210 | 1 / 0.0% / 0.00 / -12 / -12 |
| 2012 | 30 / 63.3% / 1.62 / -153 / +94 | 13 / 76.9% / 0.81 / -60 / -11 |
| 2013 | 29 / 93.1% / 24.24 / -22 / +517 | 16 / 75.0% / 1.60 / -37 / +22 |
| 2014 | 53 / 56.6% / 0.99 / -348 / -2 | 57 / 68.4% / 1.37 / -176 / +65 |
| 2015 | 25 / 32.0% / 0.19 / -262 / -212 | 4 / 50.0% / 0.12 / -23 / -20 |
| 2016 | 27 / 51.9% / 1.13 / -189 / +25 | 15 / 73.3% / 0.84 / -44 / -7 |
| 2017 | 47 / 74.5% / 2.93 / -152 / +293 | 56 / 75.0% / 1.69 / -130 / +90 |
| 2018 | 36 / 55.6% / 1.36 / -188 / +68 | 31 / 67.7% / 0.78 / -100 / -22 |
| 2019 | 25 / 60.0% / 0.93 / -138 / -10 | 8 / 50.0% / 0.41 / -49 / -29 |
| 2020 | 42 / 66.7% / 2.90 / -243 / +462 | 5 / 60.0% / 0.51 / -23 / -11 |
| 2021 | 77 / 57.1% / 1.16 / -654 / +108 | 40 / 67.5% / 0.62 / -171 / -65 |
| 2022 | 67 / 65.7% / 2.44 / -363 / +523 | 24 / 75.0% / 2.30 / -89 / +115 |
| 2023 | 90 / 71.1% / 3.50 / -353 / +881 | 74 / 73.0% / 3.76 / -206 / +570 |
| 2024 | 101 / 75.2% / 3.87 / -369 / +1,058 | 79 / 69.6% / 1.64 / -290 / +185 |
| 2025 | 155 / 76.1% / 3.95 / -474 / +1,396 | 125 / 66.4% / 1.43 / -503 / +217 |
| 2026 | 140 / 75.0% / 4.24 / -484 / +1,567 | 120 / 78.3% / 4.37 / -251 / +845 |

### F2 (V33): Pullback, third at the swing high

| Set: ONE → finalist | Trades | W / L | WR | PF | Total Win | Total Loss | Net | Avg Loss | Avg R | Streak | Max DD | Net w/o top 5% |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| CONFIRM-1 (EGX30/EGX70, 2020-01-01 on) | 1,697 → **1,348** | 1,118 / 579 → **951 / 397** | 65.9% → **70.5%** 🟢⬆ | 2.50 → **2.55** 🟢⬆ | +19,528% → **+9,069%** 🔴⬇ | -7,798% → **-3,563%** 🟢⬆ | +11,729% → **+5,507%** 🔴⬇ | -13.47% → **-8.97%** 🟢⬆ | +0.61 → **+0.50** 🔴⬇ | 11 → **6** 🟢⬆ | -687% → **-350%** 🟢⬆ | +6,836% → **+1,610%** 🔴⬇ |
| CONFIRM-2 (OPEN extras, liquid, 96 stocks) | 1,165 → **859** | 782 / 383 → **585 / 274** | 67.1% → **68.1%** 🟢⬆ | 2.40 → **2.02** 🔴⬇ | +13,803% → **+5,873%** 🔴⬇ | -5,749% → **-2,908%** 🟢⬆ | +8,054% → **+2,965%** 🔴⬇ | -15.01% → **-10.61%** 🟢⬆ | +0.54 → **+0.38** 🔴⬇ | 9 → **8** 🟢⬆ | -379% → **-284%** 🟢⬆ | +4,811% → **+439%** 🔴⬇ |

Net-profitable / traded stocks — CONFIRM-1: ONE 90/99, F2 76/97; CONFIRM-2: ONE 58/65 (89.2%), F2 43/63 (68.3%).

F2 CONFIRM-1 — per entry year (trades / WR / PF / total loss / net):

| Year | ONE | Finalist |
|---|---|---|
| 2020 | 200 / 67.5% / 3.03 / -933 / +1,898 | 31 / 64.5% / 2.53 / -132 / +202 |
| 2021 | 209 / 59.8% / 1.90 / -1,264 / +1,140 | 144 / 63.9% / 1.44 / -499 / +218 |
| 2022 | 193 / 63.7% / 2.11 / -1,039 / +1,150 | 85 / 78.8% / 3.36 / -206 / +485 |
| 2023 | 278 / 70.9% / 3.49 / -1,100 / +2,744 | 302 / 73.2% / 3.31 / -798 / +1,847 |
| 2024 | 264 / 61.0% / 1.70 / -1,472 / +1,030 | 239 / 63.6% / 1.17 / -814 / +140 |
| 2025 | 305 / 66.6% / 2.75 / -1,119 / +1,960 | 290 / 73.4% / 4.00 / -569 / +1,707 |
| 2026 | 248 / 70.2% / 3.08 / -870 / +1,808 | 257 / 72.4% / 2.67 / -545 / +908 |

F2 CONFIRM-2 — per entry year (trades / WR / PF / total loss / net):

| Year | ONE | Finalist |
|---|---|---|
| 2003 | 4 / 100.0% / 99.00 / +0 / +58 | 7 / 71.4% / 4.63 / -17 / +61 |
| 2004 | 10 / 70.0% / 3.80 / -24 / +68 | 12 / 83.3% / 1.19 / -26 / +5 |
| 2005 | 10 / 100.0% / 99.00 / +0 / +274 | 10 / 100.0% / 99.00 / +0 / +218 |
| 2006 | 15 / 80.0% / 3.80 / -46 / +128 | 4 / 50.0% / 0.10 / -41 / -37 |
| 2007 | 24 / 79.2% / 5.42 / -58 / +257 | 31 / 67.7% / 1.87 / -83 / +72 |
| 2008 | 33 / 51.5% / 1.69 / -292 / +201 | 27 / 51.9% / 3.00 / -158 / +316 |
| 2009 | 58 / 65.5% / 2.73 / -354 / +611 | 38 / 68.4% / 0.90 / -158 / -15 |
| 2010 | 43 / 51.2% / 0.68 / -328 / -103 | 23 / 56.5% / 0.74 / -55 / -14 |
| 2011 | 24 / 25.0% / 0.18 / -255 / -210 | 1 / 0.0% / 0.00 / -12 / -12 |
| 2012 | 30 / 63.3% / 1.62 / -153 / +94 | 13 / 76.9% / 0.93 / -60 / -4 |
| 2013 | 29 / 93.1% / 24.24 / -22 / +517 | 17 / 76.5% / 1.70 / -37 / +26 |
| 2014 | 53 / 56.6% / 0.99 / -348 / -2 | 62 / 67.7% / 1.38 / -196 / +75 |
| 2015 | 25 / 32.0% / 0.19 / -262 / -212 | 4 / 50.0% / 0.14 / -23 / -20 |
| 2016 | 27 / 51.9% / 1.13 / -189 / +25 | 17 / 76.5% / 1.07 / -44 / +3 |
| 2017 | 47 / 74.5% / 2.93 / -152 / +293 | 59 / 71.2% / 1.70 / -146 / +102 |
| 2018 | 36 / 55.6% / 1.36 / -188 / +68 | 32 / 68.8% / 0.78 / -101 / -22 |
| 2019 | 25 / 60.0% / 0.93 / -138 / -10 | 8 / 50.0% / 0.44 / -49 / -28 |
| 2020 | 42 / 66.7% / 2.90 / -243 / +462 | 5 / 60.0% / 0.36 / -23 / -15 |
| 2021 | 77 / 57.1% / 1.16 / -654 / +108 | 43 / 62.8% / 0.54 / -214 / -99 |
| 2022 | 67 / 65.7% / 2.44 / -363 / +523 | 24 / 75.0% / 2.76 / -89 / +157 |
| 2023 | 90 / 71.1% / 3.50 / -353 / +881 | 80 / 66.3% / 3.71 / -254 / +689 |
| 2024 | 101 / 75.2% / 3.87 / -369 / +1,058 | 85 / 65.9% / 1.67 / -306 / +205 |
| 2025 | 155 / 76.1% / 3.95 / -474 / +1,396 | 131 / 67.2% / 1.47 / -538 / +253 |
| 2026 | 140 / 75.0% / 4.24 / -484 / +1,567 | 126 / 72.2% / 4.77 / -278 / +1,049 |

### Pass gate (protocol, vs ONE on the same set)

| Finalist | Set | WR ≥ 65% | total & avg loss ≤ ONE | streak ≤, DD not deeper | net w/o top 5% ≥ ONE | PF ≥ ONE | trades ≥ 50% of ONE | C2: ≥ 60% stocks profitable | Verdict |
|---|---|---|---|---|---|---|---|---|---|
| F1 | CONFIRM-1 | ✅ | ✅ | ✅ | ❌ | ❌ | ✅ | ✅ | **PROMISING** |
| F1 | CONFIRM-2 | ✅ | ✅ | ✅ | ❌ | ❌ | ✅ | ✅ | **PROMISING** |
| F2 | CONFIRM-1 | ✅ | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ | **PROMISING** |
| F2 | CONFIRM-2 | ✅ | ✅ | ✅ | ❌ | ❌ | ✅ | ✅ | **PROMISING** |

- **F1: PROMISING** (CONFIRM-1 PROMISING, CONFIRM-2 PROMISING)
- **F2: PROMISING** (CONFIRM-1 PROMISING, CONFIRM-2 PROMISING)

## Limitations

- **No EXAM result**: the coordinator runs it (`--finalist F1|F2 --symbols-from exam`). Nothing here is validated.
- **DISCOVERY is in-sample** and 33 variants were tried on it; the finalists' DISCOVERY numbers are optimistic by construction.
- **Survivorship**: today's listings only.
- **Summed %**, not a capital simulation; drawdown is a sum over many simultaneous positions.
- **Intraday target fill** on daily bars (with a 0.1% buffer); entries at the signal close (no next-open test here).
- **Profit concentration on CONFIRM-2**: net w/o top 5% of winners is +429% / +439% (vs +2,405% / +2,965% with them); the edge after removing the best winners is thin on the extra stocks.
- **CONFIRM-1 years were seen in earlier research** (ONE's design), so it is a split, not an out-of-sample test.
- The EGX30 filter makes the model depend on the index series (`_EGX30.csv`); on extras the same index is used.