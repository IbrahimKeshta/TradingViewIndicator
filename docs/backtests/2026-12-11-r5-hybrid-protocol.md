# Round 5: hybrid runner, full hold to invalidation, structural stop (pre-declared 2026-12-11, before any round-5 result)

**What the user asked for.**
- Accept a hybrid: bank part of the position for win rate, let the rest run wide.
- Test holding the full position until invalidation.

**What round 4 taught** (`2026-12-11-r4-exit-intel-summary.md`):
- Stock-level reversal signals mostly time the *market*.
- Full holds double net and lift payoff to about 3.7, but WR drops to about 43% and the losing streak to about 21.
- 38–41% of One Position's trades stop out at about −14% before +3 ATR.

**Baseline.** One Position (`ONE_CFG`):
- Entry: BO|PB|TR.
- Initial stop: 3 ATR.
- Sell ⅓ at +3 ATR.
- The rest exits on a close below SMA20.
- 120-bar cap.

Entries do not change in any family.

## Data (skeptic fixes from round 4 applied)
- **DISCOVERY:** EGX100 trades that **close** before 2020-01-01 (cut by close date, so 2020+ prices cannot leak in). The only set used to build and pick.
- **CONFIRM-1:** EGX100 trades opened 2020-01-01 or later. **CONFIRM-2:** the 96 OPEN extra stocks (`research-split.mjs`), whole period.
- **EXAM:** already used. The coordinator runs it once at the end as a labelled *second look*.
- The clean test is the forward log.

## Definitions (fixed)
- **Stock invalidation (S-inv):** a close below the prior 20-bar low (`low20`), or an ICT CHoCH down (`choch`). Both come from round 4's `r4-exit-intel.mjs`.
- **Market invalidation (M-inv):** two signals, both causal and computed on closed daily bars:
  - **M-a:** EGX30 closes below its SMA50.
  - **M-b:** breadth, meaning the share of EGX100 stocks closing above their own SMA50, falls below 35%. Reuse the breadth code from `research/r3-market-state` (`r3-market-state.mjs`).
- **Either (S|M):** exit on the first of S-inv or M-inv.
- **Lock:** at +3R the stop rises to +1R (close-based).

## Families (cap 30 variants in total, every one logged with real and base fills)

| | Family | Variants |
|---|---|---|
| H1 | Hybrid ⅓ + ⅔ runner | ⅓ at +3 ATR; the other ⅔ exits on {S-inv low20, S-inv choch, M-a, M-b, S\|M}. Cap 120 or none. |
| H2 | Hybrid ⅓ + ⅓ + ⅓ | ⅓ at +3 ATR; ⅓ on SMA20 (ONE's own exit); the last ⅓ exits on {low20, choch, M-a, M-b, S\|M}. Cap none. |
| F | Full hold to invalidation + market guard | No partial; exit on S\|M (both S-inv choices × M-a/M-b), with and without the lock. Cap none. |
| S | Structural initial stop | Initial stop = last confirmed 3/3 swing low − 0.25 ATR, clipped to [1.5, 3] ATR. Applied to (a) ONE itself and (b) the best H1/H2 variant by the gate. |

## Fills
- Gates use realistic fills:
  - entry at the next open
  - slippage of 0.1% per side on EGX30, 0.2% per side elsewhere
  - 0.30% commission
- A target fills only if the high clears it by max(tick, 0.1%).
- Base fills are reported alongside.

## Pass gate (relative to One Position on the same set and fills; must hold on CONFIRM-1 **and** CONFIRM-2)
1. **Win rate:** WR ≥ ONE's WR − 3 points (user tolerance, set 2026-12-11).
2. **Win size:** median win ≥ |median loss|, and payoff higher than ONE's.
3. **Losing streak:** not longer than ONE's.
4. **Losses:** total loss, average loser and max DD (summed %) not worse.
5. **Sized sim** (1% risk at the stop, 10 slots, 1× gross): CAGR higher, and DD not deeper by more than 1 point.
6. **Net:** net without the top 5% of winners ≥ ONE's.
7. **Trades:** at least 90% of ONE's.

A variant that meets 1, 3 and 4 and misses only 5 or 6 is **PROMISING**. Anything else is **FAIL**.

Report-only for every variant (not gated): the exit-quality score against a **matched control** (same stock, same calendar month), and the share of 0–2% wins.

## Finalists
- Up to 2 variants that pass gates 1–7 on DISCOVERY, ranked by sized CAGR.
- If none pass, up to 2 PROMISING variants go to CONFIRM, labelled as such.
- Finalists are committed before any CONFIRM run.

## Process (Hermes kanban board `egx-research`)
1. `egx-researcher` (claude-opus-5-5): DISCOVERY, then finalists, then CONFIRM.
2. `egx-skeptic` (claude-opus-5-5): audit.
3. `egx-synth` (claude-sonnet-5-5): one report.
4. The coordinator runs the EXAM second look.

No PR unless a finalist PASSES and the user approves. Nothing is ported to Pine or ThndrX before that.
