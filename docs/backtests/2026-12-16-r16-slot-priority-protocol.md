# Round 16: which ONE signals get the free slots (pre-declared 2026-12-16, before any round-16 result)

**User request (2026-12-16).** After round 15 found that a 10-slot book takes only 24.6% of ONE's signals (1,049 of
4,268), the user agreed to study **slot priority**: when more signals compete than slots are free, which ones to take.
The user holds about 8 positions and today chooses "most probably the stock I know best, but not every time".

## Why this is a new question
- The sized book currently takes signals first-come; same-day ties are broken at random. That tie order alone moves
  ONE's sized CAGR between 11.5% and 15.7% (rounds 13–15) — the choice of who gets the slot is worth up to ~4 pts.
- Rounds 13–14 asked "is a signal good enough to take at all" (filters / blocks) and tied ONE. This round keeps **every
  ONE signal eligible** and only changes the **order** in which competing signals get a free slot, plus an optional
  wait queue and swap. Ranking stocks by momentum / relative strength had no edge on EGX (factor map) and is excluded.

## Books (fixed now)
- **Slots:** primary 8 (the user's habit), also reported at 10. 1% risk per trade on its 3-ATR stop, 1× gross (no
  leverage), round 7–15 fills (next-open entry; slippage 0.1% EGX30 / 0.2% others; 0.30% commission).
- **Baselines:**
  - **B-RND** = ONE with random same-day order: the distribution over 20 seeds (mean, min, max) — today's sim.
  - **B-FAM** = "the stock I know best" proxy: EGX30 members first, then higher 60-day median traded value
    (EGP). Reported as a second reference; the gate is vs B-RND.
- **Trades judged** are the trades the book actually takes (not all 4,268 signals): WR, median win, median loss,
  loss/trade, avg loser, total loss, net, streak (entry and exit order), sized CAGR / DD, per-year DD.

## Variants (cap 24, all logged in `2026-12-16-r16-log.md`)
**Ranking keys** (computed on the signal bar, causal):
| Key | Order |
|---|---|
| K1 signal type | BO / PB / TR ordered by net per trade in the training window (learned per window) |
| K2 Astra long score | higher first |
| K3 beta to EGX30 (250 d) | lower first |
| K4 distance below the 52-week high | closer first |
| K5 stop distance % (3 ATR / close) | smaller first |
| K6 60-day median traded value | higher first |
| KC composite | sum of the per-day cross-sectional ranks of K2, K3, K4, K5 (equal weight, fixed now) |

**Queue window W** (how long a signal may wait for a slot): W0 = same day only (today's rule); W3 / W5 = a signal stays
eligible for 3 / 5 bars; when a slot frees, the best-ranked waiting signal is bought at the next open, its stop and
target recomputed from the actual fill with the signal-bar ATR, and it is dropped if the close has risen more than
1 ATR above the signal close. Grid: 7 keys × 3 windows = **21**.

**Swap S** (when all slots are full and a new signal ranks in the top third of that day's cross-section by KC): close
the weakest open position — under water and held ≥ {10, 20, 40} bars without closing at entry + 1 ATR — at the next
open and buy the new signal. With KC and W0: **3**. Total **24**.

Sweep neighbours: W adjacent windows at the same key; S adjacent hold ages; keys have no numeric neighbours (each key is
judged with its W neighbours).

## Data, honesty
Yearly walk-forward 2008–2026 on EGX100 + 96 OPEN extras (point-in-time liquid). Each test year's variant is chosen only
from trades **closed** before that year; 2008 forced to B-RND (asserted). Signals, exits and fills are ONE's; only the
book's choice changes. EXAM unloaded; everything has been seen; the forward log is the only clean test.

## Selection rule (per training window, vs B-RND on that window, 8 slots)
Score = sized CAGR, provided: CAGR above the **max** of B-RND's 20 seeds; sized DD not deeper than B-RND's mean; WR of
taken trades ≥ B-RND's mean − 0.5; loss/trade and avg loser not worse; median win ≥ B-RND's − 0.5 pt; mean shuffled
streak ≤ B-RND's mean; the variant and each neighbour beat B-RND's mean CAGR. None → B-RND.

## Pass gate (walk-forward record 2008–2026, 8 slots, vs B-RND)
1. **Growth:** sized CAGR above B-RND's 20-seed maximum (not just the mean), and above B-FAM; final equity higher.
2. **Losses:** loss per trade and avg loser of taken trades smaller; total loss of taken trades smaller.
3. **Drawdown:** sized DD shallower than B-RND's mean; per-year DD no worse than B-RND's mean + 2 pts in ≥ 15/19 years.
4. **Keep:** WR ≥ B-RND's mean; streak ≤ B-RND's mean; median win ≥ B-RND's − 0.5 pt.
5. **Both periods:** 2008–2019 and 2020–2026 each keep gates 1 (vs the mean) and 4.
6. **Controls:** a random-score ranking (same W / S mechanics, random key, 20 seeds) must stay below the pick in ≥ 18/20;
   10-slot book reported and must not reverse gate 1; double costs reported.
7. **Robustness:** neighbours pass; the pick qualified in ≥ 1 window ending ≤ 2017.

- **PASS:** 1–7. **PROMISING:** 2 and 4 hold; 1, 3, 5, 6 or 7 miss by a small margin (above B-RND's mean but not its
  max; DD ≤ 1 pt; ≤ 2 years; ≥ 16/20). **FAIL** otherwise. Whole-record (hindsight, labelled) rows for every variant.

## Skeptic checks (on top of the skill checklist)
Independent re-run; B-RND reproduces rounds 13–15's ONE sized numbers at 10 slots; ranking keys use bars ≤ signal bar;
K1 order learned only from the training window; queue entries never use a price before the slot frees; swap exits fill at
the next open and are counted as trades; random-score control causal; truncation at 2013 / 2019; synthetic sanity.

## Process (Hermes kanban `egx-research`, parent chain on this worktree)
1. `egx-researcher`: `tools/backtest/r16-slot-priority.mjs` (+ test: B-RND parity), log, walk-forward, results →
   `2026-12-16-r16-log.md`, `-r16-wf.md`, `-r16-results.md`.
2. `egx-skeptic` → `2026-12-16-r16-review.md`.
3. `egx-synth` → `2026-12-16-r16-summary.md`.
No PR unless a pick PASSES and the user approves. Nothing goes to Pine or ThndrX this round.
