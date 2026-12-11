# EGX redesign program: protocol (pre-declared 2026-12-11, before any result)

## Why
- The ONE validation (`2026-12-11-one-validation.md`) found that entry timing adds nothing over random bars in the same
  stock-years. The edge comes from the exit and from being in trending stock-years.
- The loss-before-target study (`2026-12-11-one-loss-before-target.md`) found that no exit change cuts the −14% stop-outs
  without wrecking the win rate.
- So the program has three tracks: (1) decide *which* trades to take with selection and regime filters, and (2, 3) redesign the trade from scratch.

## Data split (`tools/backtest/research-split.mjs`, fixed by symbol hash)
| Set | Contents | Use |
|---|---|---|
| DISCOVERY | EGX30/EGX70 (101), trades opened before 2020-01-01 | Build and tune here only |
| CONFIRM-1 | EGX30/EGX70, trades opened 2020-01-01 on | Checked once per finalist, no tuning |
| CONFIRM-2 | OPEN half of `data/egx-div-extra` (96 stocks), point-in-time liquidity filter | Checked once per finalist, no tuning |
| EXAM | EXAM half of `data/egx-div-extra` (101 stocks) | Run **once**, at the end, by the coordinator, finalists only |

Every set is labelled honestly:
- DISCOVERY and CONFIRM-1 are in-sample-ish, because every EGX100 year was seen in earlier research.
- CONFIRM-2 is quasi-out-of-sample.
- EXAM is out-of-sample for every design in this program. ONE itself saw the extra stocks once, in aggregate only.

## Research discipline
- Each track logs **every** variant it tried on DISCOVERY (count reported, so multiple testing is visible). Cap: 40 variants per track.
- Each track names at most **2 finalists**, chosen on DISCOVERY only and committed before CONFIRM-1/2 is read.
- Causal only: decisions use information up to the signal bar's close. Fills are at that close or the next open.
  Target fills on the intraday high only if the high clears the target by one tick / 0.1%. Commission 0.30% round trip.
  Trades spanning unadjusted restructurings are excluded (`spansJump`). Liquidity is point-in-time.
- One position per stock at a time. Daily bars. Long only.

## Pass gate for a finalist (vs ONE on the same set; must hold on CONFIRM-1 **and** CONFIRM-2)
1. Win rate ≥ 65%.
2. Total loss not larger and average loser not larger than ONE's.
3. Longest losing streak ≤ ONE's, and max drawdown (summed %) not deeper.
4. Net % after removing the top 5% of winners ≥ ONE's same measure.
5. PF ≥ ONE's.
6. Trades ≥ 50% of ONE's.
7. CONFIRM-2: ≥ 60% of traded stocks net-profitable.

A finalist that meets rules 1–3 and 7 but misses 4–6 is reported as **"promising (safer, less profit)"**, not as a pass.

## End of program
1. The coordinator runs EXAM once on every finalist that passed or is promising, with ONE as the reference.
2. A skeptic reviews code and numbers.
3. One consolidated report and one PR.

The milestone (WR ≥ 75%) is reported when reached. It is not a gate.
