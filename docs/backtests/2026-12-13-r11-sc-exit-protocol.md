# Round 11: Smart Confluence's exit on ONE's entries (pre-declared 2026-12-13, before any round-11 result)

**User request (2026-12-13).** Test the lead from `2026-12-13-smart-confluence-vs-one.md`: ONE's entries with the
Smart Confluence (SC) v03.15 exit ideas (an early profit lock, no time cap, a give-back trail after a large gain).

**Why it is worth a round.** With random entries, SC's exit beat ONE's exit in a 10-slot sized sim (CAGR 42.8% vs 34.7%,
same DD; in-sample, info only, same-close fills, SC's sized line optimistic because pyramid adds got free capital).

**What earlier rounds already say (state it in the report):**
- Round 4 / 5 / 6: holding the full position to invalidation (no partial, no cap) doubles net and payoff but drops WR to
  42–55% and lengthens the streak (19–21). A +3R → +1R lock was tried there and did not save WR.
- Round 7 family B: raising the stop to entry + 0.3% / entry − 0.5 ATR after +1.5–2 ATR turned breakevens into losers
  (WR 37–45%) under real fills.
- SC's own lock floor is the scratch-win mechanism: 75% of its trades exit on the lock at a median +0.9%. Our gate
  requires median win ≥ |median loss|, so a pure SC transplant is **expected to fail the win-size gate**. The round tests
  whether a lock placed higher, or a lock combined with ONE's ⅓ partial, keeps win size while borrowing SC's runner.

**New mechanisms this round (not tested before):** a lock floor that books a *net win* (not breakeven), SC's give-back
trail (fraction of the gain or k × ATR from the peak, only after a large gain), SC's ladder floor (+20% once +50% was
reached), SC's optional calm-market condition on the lock, and SC's fixed % entry stop.

## Data and honesty
- Every set has been seen; nothing here is out of sample.
- Judged by the **yearly walk-forward** of rounds 6–10 (`tools/backtest/r6-f04.mjs` machinery): 2008–2026, EGX100 + 96
  OPEN extras, point-in-time liquid. Each test year's variant is chosen only from trades **closed** before that year;
  2008 and any year where nothing qualifies use ONE (report how many years did).
- Robustness is checked **inside each training window**, not on the whole record.
- EXAM stays unloaded. The forward paper log is the only clean test.
- Survivorship: the universe is today's listings.

## Fills (rounds 7–10, unchanged)
Entry at the next open; slippage 0.1% per side EGX30, 0.2% elsewhere; 0.30% commission. Stock-level exits (stop, lock,
give-back, ladder floor, cap) fill at the signal close, as ONE's stop does. Any market-level condition (calm-market lock)
reads the index on the signal bar and the exit fills at the **next open**. Target / activation counts only when the high
clears the level by max(tick, 0.1%). Trades spanning a data jump (`jumpDays`) are excluded.

## Base and reference
- **Base = ONE** (⅓ at +3 ATR, rest on SMA20 after the target, 3-ATR close stop, 120-bar cap).
- **Reference rows (report only):** F-04L; SC-T (the literal SC v03.15 EGX exit on ONE's entries, below).

## Exit components (definitions; gains measured on the close vs the entry fill, after costs)
- **Lock L(a, f):** once the best close reaches +a%, the stop rises to entry × (1 + f%) (close-based). SC: a = 2.75,
  f = 1.5; second rung a = 8, f = 3.25.
- **Give-back G(t, g, k):** once the best close reaches +t%, exit on a close below max(peak × (1 − g), peak − k × ATR14)
  where peak = the highest close since entry. SC: t = 20, g = 0.33, k = 13.
- **Ladder floor:** once the best close reaches +50%, the stop rises to entry × 1.20.
- **Calm condition (SC):** the lock rungs are active only while EGX30 is up ≤ 5% over the last 20 bars.
- **Cap:** 120 bars (ONE) or none.
- **Entry stop:** 3 ATR (ONE) or a fixed 11% (SC).

## Families (cap 40 concrete variants, every one logged in `docs/backtests/2026-12-13-r11-log.md`)
| | Family | Variants (each changed alone from its family base) |
|---|---|---|
| T | **SC transplant** | SC-T: no partial, L(2.75, 1.5) + L(8, 3.25) with calm condition, G(20, 0.33, 13), ladder floor, 11% stop, no cap. Plus SC-T with ONE's 3-ATR stop. **2** |
| L | **Lock height** (no partial, G(20, 0.33, 13), ladder floor, 3-ATR stop, no cap) | lock trigger/floor in ATR so it scales with the stock: (1 ATR → +0.3%), (2 ATR → +1 ATR), (3 ATR → +1 ATR), (3 ATR → +1.5 ATR), (4 ATR → +2 ATR); SC's % pair with and without the calm condition. **7** |
| P | **ONE + SC runner** (keep ⅓ at +3 ATR; runner = SMA20 replaced or joined) | runner = G(20, 0.33, 13) alone, G + ladder floor, SMA20 until +20% then G; each with cap 120 and none. **6** |
| H | **ONE + lock after the partial** | after the ⅓ partial, the runner's stop rises to entry + {0.5, 1, 1.5} ATR; cap 120 / none. **6** |
| K | **Give-back knobs** (on the best of L and the best of P, one at a time) | t {15, 25}%, g {0.25, 0.40}, k {10, 16}. **≤ 12** |
| C | **Combination** | best of each family combined, pairs and full set. **≤ 7** |

Family bests for K and C are chosen **inside each training window** by the selection rule below; the log records which.

## Selection rule (per training window)
Score = sized CAGR (1% risk, 10 slots, 1× gross, mean of 20 same-day tie orders), provided all hold on that window:
- median win ≥ |median loss|;
- WR ≥ ONE's WR on that window − 3 points (unless the user waives it, see below);
- losing streak (entry order) ≤ ONE's on that window;
- total loss ≤ ONE's on that window;
- sized DD ≤ ONE's + 2 points;
- each knob's sweep neighbours also beat ONE on sized CAGR in that window (else the knob is dropped as a spike).

If nothing qualifies, the year uses ONE.

## Pass gate (walk-forward record 2008–2026, real fills, vs ONE on the same record)
1. **Win rate:** WR ≥ ONE − 3 points. *(Waivable by the user before the run; if waived, WR is reported next to payoff.)*
2. **Win size:** median win ≥ |median loss|, and the share of trades winning 0–2% ≤ ONE's + 5 points.
3. **Losses:** total loss and average loser not worse than ONE's; longest losing streak (entry order) ≤ ONE's.
4. **Growth:** sized CAGR higher (shuffled mean); net and net without the top 5% of winners ≥ ONE's.
5. **Drawdown:** sized DD not deeper than ONE's + 2 points (shuffled mean); per-year sized DD no more than 3 points
   worse than ONE's in ≥ 15 of 19 years.
6. **Controls:**
   - random entries (same exits, random bars in the same stock-years, 20 seeds) earn less than PICK on sized CAGR and
     on net per trade;
   - equal-count top-trade removal (5% of trades from both) does not flip the sized-CAGR lead;
   - double costs (0.60% commission, 2× slippage): report; a gate that fails only here is labelled cost-fragile.
7. **Robustness:** every knob in the final picks has passing neighbours (as above).

- **PASS:** all of 1–7.
- **PROMISING:** 2 and 3 hold, and 1, 4, 5 or 6 miss by a small margin (WR ≤ 1 pt, CAGR ≤ 1 pt, DD ≤ 2 pts,
  streak ≤ ONE + 1, ≤ 2 years).
- Anything else: **FAIL**.

## Skeptic checks (in addition to the skill checklist)
- Independent re-run of the walk-forward picks and record.
- Truncation test at 2013 and 2019 (picks identical when data are cut).
- Synthetic random-walk sanity for the new exit types (lock, give-back, ladder): no edge on noise.
- Look-ahead: the lock and give-back use only closes up to the decision bar; ATR at the decision bar.
- Win-size audit: median win, payoff and 0–2% share per family; flag any variant whose WR comes from scratch wins.
- Fewer-trades illusion: no-cap variants hold longer and take fewer trades; judge on sized CAGR / DD, avg loser and
  entry-order streak, not on total loss.
- Crash-year ablation (drop 2008, 2011, 2020) for any variant using the calm-market condition.

## Process (Hermes kanban `egx-research`, parent chain on this worktree)
1. `egx-researcher`: build `tools/backtest/r11-sc-exit.mjs` (+ test, parity with ONE trade for trade at the base
   setting), run families, log, walk-forward, outputs `2026-12-13-r11-log.md`, `-wf.md`, `-results.md`.
2. `egx-skeptic`: audit → `2026-12-13-r11-review.md`.
3. `egx-synth`: user summary → `2026-12-13-r11-summary.md`.

No PR unless a pick PASSES and the user approves. Nothing goes to Pine or ThndrX in this round.
