# Smart Confluence v03.15 (friend's indicator) vs ONE, same EGX data

Information-only check, 2026-12-13. Nothing in our indicators changes.

## What was run

- **SC** = Smart Confluence v03.15, the released engine from the private repo `AhmedElmasry700/smart-indicator`
  (`tests/backtests/egx_dynamic_stop_study.py` `release_variant()`, the source of its README numbers), unmodified.
  Two shims only (`tools/backtest/research/smart-confluence/run_v0315.py`): its Linux fork pools run serially, and its
  data loader reads our `data/egx-div` (TradingView EGX, 101 stocks) instead of its private Yahoo cache.
  Its `repaired()` step, which rewrites pre-2010 opens/lows because its Yahoo bars were broken, is off: our bars have real opens.
- **SCm** = SC main trades only (its "dip lots" are extra buys inside an open position, counted as separate trades).
- **SCR** = SC's exits with **random entries** (2% chance per flat bar; seeds 1–3 gave WR 84.4 / 84.8 / 84.7%).
- **ONE** = our live One Position model (`runBo`, `ONE_CFG`) on the same bars.
- Both engines enter at the signal close and charge 0.30% round trip. Trades spanning a data jump
  (one-day close move beyond ×1.45 / ×0.6, `jumpDays`) are excluded from the tables: 7 SC trades worth +8,183% (an ASPI
  reverse split alone gave +6,296%), 8 ONE trades worth +413%.
- In-sample for both: SC was tuned on 2004–2026 (23 stages in its last study alone); ONE's numbers here are in-sample too.
- Sized sim: 10 slots, each new trade gets 10% of closed equity when a slot is free (entry order). SC's Profit Ladder
  pyramid adds (+0.75 position at +50 / +100 / +200%) are booked inside one trade's %, so the sim gives them free capital:
  SC's sized lines are optimistic. Same-day tie order adds about ±3 points of noise.

Reproduction on our data: 3,269 trades, WR 86.5%, PF 20.0 (his README on his data: 2,571, 87.6%, 18.74).

## Results (common start 2002-06, jump trades removed)

Legend: T trades, mW/mL median win/loss, pay = avg win ÷ avg loss, s02 = share of trades winning 0–2%,
NETx5 = net without the top 5% of trades, big = share of net from trades above +100%, STK = longest losing streak,
DD = summed-% drawdown, CAGR/SDD = 10-slot sized sim.

| Model | T | WR | mW | mL | pay | s02 | PF | TL | NET | NETx5 | big | STK | DD | CAGR | SDD |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **ONE** | **2379** | **66.5%** | **+11.4%** | **−13.1%** | **1.37** | **4%** | **2.71** | **−10,544%** | **18,010%** | **8,708%** | **18%** | **10** | **−317%** | **34.7%** | **−23.7%** |
| SC | 3224 | 86.5% | +0.9% | −12.0% | 2.91 | 45% | 18.62 | −4,920% | 86,710% | 6,709% | 93% | 5 | −200% | 46.5% | −11.4% |
| SCm | 2775 | 86.5% | +2.0% | −12.1% | 2.90 | 43% | 18.53 | −4,286% | 75,146% | 6,310% | 93% | 5 | −162% | 45.3% | −11.3% |
| SCR | 5143 | 84.4% | +0.9% | −12.3% | 1.47 | 55% | 7.94 | −9,592% | 66,604% | −3,339% | 96% | 8 | −953% | 42.8% | −23.6% |

By period (sized CAGR / sized DD): pre-2020 ONE 30.5 / −22.1, SC 31.1 / −7.6, SCR 40.8 / −23.6;
2020+ ONE 44.8 / −22.5, SC 95.1 / −11.4, SCR 45.9 / −15.8.

## Why SC's numbers are higher

1. **The win rate comes from the exit, not the entries.** Random entries with SC's exits win 84–85%. Its profit-lock
   floor (per its README: +1.5% once the trade peaked +2.75%, +3.25% after +8%, in a calm EGX market) books most trades
   that move up at all as small wins. 75% of SC's trades exit on the lock (median +0.9% after costs); they add 4% of the
   net. Median win +0.9% vs median loss −12% fails our "median win ≥ |median loss|" gate by a wide margin.
2. **The net is a few multi-year holds.** No time cap; after +20% the give-back exit waits for a 33% / 13 ATR fall
   from the high. The top 1% of trades make 57% of the net and the top 3% make 82%. Net without the top 5%:
   SC 6,709% vs ONE 8,708%, so for the typical trade ONE is better.
3. **Pyramid adds and re-buys are counted as wins.** Profit Ladder adds sit inside a trade's %, dip lots are separate
   rows (450, same outcome as their position), and 641 "buy-back" re-entries after a lock or stop count as new trades.
4. **Data and fills in his README.** Pre-2010 Yahoo bars with rebuilt opens; unadjusted jumps that count as profit
   on our data (+8,183%) and may do so on his. Entry at the signal close; extra cost (+0.4 / +0.8%) only moves WR
   86.5 → 86.2 / 85.9%.
5. **Heavy tuning on the whole history.** Dozens of chained, text-patched engine variants and a fitted logistic entry
   selector, judged on 2004–2026 with a reused hold-out.

## What is genuinely good in it

The exit design beats ONE's exit even with random entries in the sized book (CAGR 42.8% vs 34.7%, same DD), and SC's
own entries halve sized DD (−11% vs −24%) with a losing streak of 5 vs 10. This matches Round 4 (holding to invalidation
doubles net), with one new piece: the early lock turns would-be losers into scratch wins, so WR doesn't collapse.
The 2020+ edge (CAGR 95% vs 45%) is the EGP-devaluation bull run rewarding long holds; pre-2020 his entries were no
better than random in the sized book.

**Candidate for a future protocol round (not tested here):** ONE's entries + an early lock floor + no 120-bar cap +
a give-back trail, gated on median win ≥ |median loss|, streak, total loss and sized DD, with next-open fills.

## Reproduce

```bash
cd tools/backtest/research/smart-confluence
node one_run.mjs                                   # ONE -> out/one_current.json
SC_REPO=<clone of smart-indicator> python -I run_v0315.py release rand1 rand2 rand3
python -I convert.py                               # -> out/smart_v0315.json, _main.json
python -I convert.py sc0315_rand1_rows smart_v0315_rand1
PYTHONIOENCODING=utf-8 python compare.py           # tables (all, pre-2020, 2020+)
```
