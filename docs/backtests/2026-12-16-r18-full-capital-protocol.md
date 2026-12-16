# Round 18: the full-capital lens — make each ONE trade lose less (pre-declared 2026-12-16, before any round-18 result)

**User request (2026-12-16).** "Exclude the slot cap and open a new path: imagine each trade is the full capital and
optimise the loss on that basis. The ~14% average loss is huge." The hard maximum loss must be **dynamic / calculated**,
not one fixed % for all. Loss target: "the lower the better" (no fixed number). Win-rate floor: **not below 58%**.

## The lens (fixed now)
Every trade is judged as if it used 100% of capital, one trade at a time. No slots, no sizing, no tie orders. Metrics per
trade (all from the trade pnl %, after costs):
- **Loss size:** average loser (aL), median loss (mL), share of trades losing worse than −10% (L10), worst trade.
- **Compounding:** G = mean of ln(1 + pnl/100) per trade (the per-trade growth of a full-capital account); and net per
  trade.
- **Keep:** WR, median win (mW), mean shuffled losing streak (STK, 20 orders of same-day trades).
- The 10-slot sized book is reported as information only (not gated).

ONE today (2008–2026 record, round 7–17 fills): WR 61.9%, mW +11.20%, mL −13.73%, aL −14.06%, 4,268 trades.

## What earlier rounds say (read `references/research-findings.md`)
- ONE's stop is already dynamic (3 × ATR14 at the signal bar) and averages about −14% because EGX stocks are volatile;
  typical trend pullbacks are ~3.3 ATR (round 9), so a uniformly tighter ATR multiple hits ordinary dips (WR falls).
- Structure stops sit on the 3-ATR cap; pullback-scaled stops widen; breakeven / progress exits cut WR.
- 58% of total loss comes from market-wide drops (round 9); 70% of losers never close at entry + 1 ATR in 20 bars and
  carry 72% of total loss (round 12).
- Those verdicts used the sized-book judge and stricter WR rules. **This lens may re-rank them**, so part 1 re-scores them.

## Part 1 — re-score existing variants (no new rules)
Regenerate every concrete variant the tools of rounds 6, 10, 11, 12, 13, 14 and 17 can build (F-04L, B1/B2, SC exits
T/L/P/H/K, A/B/C/D/E, S/B/W/X, K/Q/M/H, R/RC/H50) on the same record, and score each under the lens →
`2026-12-16-r18-rescore.md`. Rounds 15–16 are excluded (adds and slot priority have no meaning one trade at a time).
Part-1 variants are **eligible candidates** in the walk-forward (their count is reported and enters the t-stat bar).

## Part 2 — new dynamic stops (cap 24, all logged in `2026-12-16-r18-log.md`)
Every stop below is computed per trade from that stock's ATR, its progress, or the market; ONE's 3-ATR close stop is the
starting line; the ⅓ partial, SMA20 runner and 120-bar cap are unchanged. Stops are close-based and fill at the close,
except market-triggered changes, which take effect from the next bar.
| | Family | Variants |
|---|---|---|
| TT | **Time-tightening** — after N bars without any close ≥ entry + 1 ATR, the stop rises to entry − m × ATR | N {10, 20} × m {2, 1.5} = **4** |
| MA | **Market-adaptive** — while the market is under stress (read on the prior close of each bar: EGX100 breadth < 35%, or EGX30 5-bar return ≤ −3%), unarmed positions use entry − m × ATR | trigger {breadth, EGX30} × m {2, 1.5} = **4** |
| VC | **Volatility cap** — when 3 ATR is more than X% of the entry price: skip the signal (VS), or cap the stop at X% (VK) | X {8, 10, 12} × {VS, VK} = **6** |
| PA | **Profit-aware** — once the high has cleared entry + a × ATR (buffered as ONE's target), the stop rises to entry − b × ATR | (a, b) ∈ {(1, 1.5), (1.5, 1.5), (1.5, 1), (2, 1)} = **4** |
| C | **Combinations** — per training window, the best qualifier of each family, pairs and the full set | **≤ 6** |
Neighbours: adjacent N / m / X / (a, b) within a family; VS ↔ VK at the same X.

## Data, fills, honesty (rounds 7–17 unchanged)
Yearly walk-forward 2008–2026 on EGX100 + 96 OPEN extras (point-in-time liquid); each test year chosen only from trades
closed before it; **2008 forced to ONE** (asserted). Entry next open; slippage 0.1% EGX30 / 0.2% others; 0.30%
commission. EXAM unloaded. Everything has been seen; the forward log is the only clean test.

## Selection rule (per training window, vs ONE on that window)
Among variants with WR ≥ 58%, G ≥ ONE's, net per trade ≥ ONE's, mW ≥ ONE's − 1 pt, STK ≤ ONE's + 2, trades ≥ 30% of
ONE's, and whose neighbours also have aL smaller than ONE's: pick the **smallest average loser** (ties: higher G).
None → ONE.

## Pass gate (walk-forward record 2008–2026 vs ONE)
1. **Loss:** average loser and median loss smaller than ONE's, and L10 (share of trades worse than −10%) lower; report by
   how much (no fixed target — "the lower the better").
2. **Win rate:** WR ≥ 58%.
3. **Compounding:** G (mean ln-return per trade) ≥ ONE's and net per trade ≥ ONE's.
4. **Keep:** median win ≥ ONE's − 1 pt; STK ≤ ONE's + 2.
5. **Both periods:** 2008–2019 and 2020–2026 each keep 1 and 2.
6. **Controls:** the aL cut must exceed what a matched random rule gives (VS: random skip of the same share per year;
   TT / MA / PA: the same stop change applied on random bars with the same frequency), in ≥ 18/20 seeds; synthetic
   random-walk sanity; double costs reported.
7. **Robustness:** neighbours pass; the pick qualified in ≥ 1 window ending ≤ 2017; with > 100 candidates (part 1 + 2)
   the pick's aL cut vs ONE needs a paired t ≥ 3.

- **PASS:** 1–7. **PROMISING:** 1 and 2 hold; 3–7 miss by a small margin (G or net/t ≤ 5% below ONE's, ≤ 2 years,
  ≥ 16/20, t ≥ 2.5). **FAIL** otherwise. Whole-record (hindsight, labelled) rows for every variant reported, ranked by aL.

## Skeptic checks (on top of the skill checklist)
Independent re-run; no-change = ONE trade for trade; part-1 re-scores reproduce each round's own whole-record numbers;
stops use bars ≤ i; market triggers take effect next bar; VS / VK use the signal-bar ATR; random-rule controls matched;
truncation 2013 / 2019; G computed per trade; WR floor 58% applied as declared; 2008 forced.

## Process (Hermes kanban `egx-research`, parent chain on this worktree)
1. `egx-researcher`: part 1 re-score (commit), then `tools/backtest/r18-full-capital.mjs` (+ test, parity), part-2 log,
   walk-forward, results → `2026-12-16-r18-rescore.md`, `-r18-log.md`, `-r18-wf.md`, `-r18-results.md`.
2. `egx-skeptic` → `2026-12-16-r18-review.md`.
3. `egx-synth` → `2026-12-16-r18-summary.md`.
No PR unless a pick PASSES and the user approves. Nothing goes to Pine or ThndrX this round.
