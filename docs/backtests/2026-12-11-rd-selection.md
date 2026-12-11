# EGX redesign, track 1 "selection": which ONE signals to take

Protocol: `2026-12-11-egx-redesign-protocol.md` (binding). Script: `tools/backtest/rd-selection.mjs`.

## Verdict

_(filled in after CONFIRM)_

## Design (pre-declared 2026-12-11, committed before any variant result was read)

- **Trade mechanics = ONE exactly** (`simSel` = `simOne` 3/3/20/120, base fills, plus a gate). A gate decides at the
  signal close whether the signal is taken; a skipped signal leaves the stock flat, so its next signal can be taken.
  With no gate the trades equal `simOne` (= `runBo(ONE_CFG)`) trade for trade (checked on every run and in the tests).
- **Market inputs come from the UNIVERSE (EGX30/EGX70, 101 stocks) only**, for every set (CONFIRM-2/EXAM stocks are gated
  by the same market state). The *shadow ONE* is unfiltered ONE on the UNIVERSE; only its trades closed strictly before
  the signal date are used. Breadth/rank on a date needs ≥ 10 measurable UNIVERSE stocks, otherwise the filter passes.
- **26 single filters** (ids fixed in the script):

| Id | Family | Filter (take the signal only if ...) |
|---|---|---|
| A1–A4 | breadth | % of UNIVERSE above SMA50 ≥ 40 / ≥ 50; above SMA200 ≥ 40 / ≥ 50 |
| A5 | breadth | % of UNIVERSE with a new 120-bar closing high in the last 20 bars ≥ 10 |
| A6 | breadth | % above SMA50 is higher than 10 bars ago |
| B1–B4 | relative strength | 6-month / 12-month return rank vs UNIVERSE ≥ 50th / ≥ 70th percentile |
| B5 | relative strength | 6-month return > EGX30's 6-month return |
| B6 | trend | close > SMA200 and SMA200 rising (vs 20 bars ago) |
| C1–C3 | loss cluster | not ≥ 4 / 6 / 10 shadow-ONE full stop-outs in the last 10 / 20 / 30 market days |
| C4–C5 | equity curve | shadow-ONE closed-trade equity not below its 50 / 100-day SMA |
| C6 | equity curve | WR of the last 20 closed shadow-ONE trades ≥ 50% |
| D1–D3 | volatility | stock ATR% percentile in its own last 250 bars ≤ 80 / ≤ 60 / ≥ 20 |
| D4–D5 | volatility | EGX30 20-day realized-vol percentile (last 500 days) ≤ 80 / ≤ 60 |
| E1 | signal type | BO only when % above SMA50 ≥ 50 (PB/TR always) |
| E2 | signal type | PB/TR only when % above SMA50 ≥ 50 (BO always) |
| E3 | signal type | TR signals not taken |

- **Pairs:** the 5 eligible singles with the highest DISCOVERY WR (if fewer than 2 are eligible: the 5 highest-WR singles
  with trades ≥ 50% of ONE); every pair of them from different families (≤ 10). Total ≤ 36 variants (cap 40).
- **Eligible on DISCOVERY** = vs ONE on DISCOVERY: total loss and average loser not larger (rule 2), streak not longer and
  DD not deeper (rule 3), trades ≥ 50% (rule 6).
- **Finalists (DISCOVERY only):** F1 = the eligible variant with the highest WR. F2 = among the other eligible variants
  with WR ≥ ONE's DISCOVERY WR + 2 pts, the highest net after removing the top 5% of winners. None eligible → no finalist.
- Then the finalists are written into `FINALISTS` in the script and committed; CONFIRM-1 and CONFIRM-2 are run once each
  and judged with the protocol's 7-rule gate vs ONE on the same set (CONFIRM-2 = OPEN extras, point-in-time liquidity
  filter `liquidAt` on the trade's entry bar, the same for ONE and the finalist). EXAM symbols are never loaded here.
