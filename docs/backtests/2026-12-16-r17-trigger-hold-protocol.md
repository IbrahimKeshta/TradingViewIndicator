# Round 17: a fresh ONE trigger inside an open trade = keep holding (pre-declared 2026-12-16, before any round-17 result)

**User request (2026-12-16).** Test round 15's open idea: when ONE fires again on a stock it already holds, use that
signal to **hold the existing position longer** instead of opening a second one.

## Why (from round 15, `2026-12-16-r15-summary.md` / `-review.md`)
- 7,219 ONE triggers fire inside open ONE trades. As independent trades they are good (WR 62–64%, median win up to
  +12.2%) and beat state-matched random adds 20/20 (T0), so the trigger carries information.
- A second leg failed because the book is slot-bound (only 24.6% of signals get a slot) and the add is a correlated
  second bet. A hold rule uses the same information **without a second slot**.
- ONE's standing weakness is win size: median win +11.2% vs median loss −13.7%. Winners' median best run within 250
  bars is about +70% (after-exit study), and the SMA20 trail exit is no better than random at timing reversals.
- Caution from earlier rounds: holding longer occupies slots (capacity cost, round 15) and earlier runner redesigns
  (rounds 4–6, 11) lowered WR when they changed the stop / runner for every trade. This rule changes the runner **only
  while a fresh trigger exists**, and never touches the 3-ATR stop or the ⅓ partial.

## ONE's exits (unchanged unless a hold is active)
3-ATR close stop; ⅓ at +3 ATR; the rest exits on a close below SMA20 (from bar entry + 4, after the target); 120-bar cap.

## Phase A — after-exit test first (information only)
On ONE's 2008–2026 record (round 7–16 fills, EGX100 + 96 OPEN extras), `2026-12-16-r17-phase-a.md`:
1. For every SMA20 runner exit and every cap exit: was there a ONE trigger (`r9 signalAt`) on the same stock in the k
   bars before the exit (k = 5, 10, 20)? Split by trigger source (BO / PB / TR) and by Astra long score ≥ 70 on the
   trigger bar.
2. After the exit, for each group: share reaching +10% before −10% and +20% before −20% within 60 bars, median further
   high, and the outcome if held to the next SMA20 / SMA50 exit — against the random-day control and the no-trigger exits
   (`tools/backtest/research/after-exit.mjs` conventions).
3. How many before-target trades see a trigger (the rule cannot act on them) and how many slot-days a hold would add.
4. pre-2020 vs 2020+.
Phase A may drop a scope or trust condition whose after-exit numbers are no better than no-trigger exits (say why); it
may not add or re-tune one.

## Variants (cap 20, all logged in `2026-12-16-r17-log.md`)
A **hold** is active on bar i if a ONE trigger fired on the same stock at bar j with i − j ≤ k, j > entry bar, and the
trust condition held on bar j (causal). While a hold is active:
- **scope R:** the SMA20 runner exit is suspended (the 3-ATR stop still applies; the runner resumes SMA20 when the hold
  expires);
- **scope RC:** as R, and the 120-bar cap is extended to max(cap, j + k + 20).

| Knob | Values |
|---|---|
| k | 5, 10, 20 |
| scope | R, RC |
| trust | T0 any trigger · TB BO triggers only · TA Astra long score ≥ 70 on bar j |

Grid 3 × 2 × 3 = **18**. Plus **H50** (while a hold is active the runner trails SMA50 instead of SMA20, scope R, T0) at
k = 10 and 20: **2**. Total **20**. Neighbours: adjacent k at the same scope / trust; the other scope at the same k /
trust; H50 k10 ↔ k20.

**Controls (not selectable):** the same hold mechanics triggered on random bars inside open trades, matched per trade on
count and timing window, 20 seeds — does the trigger matter or only "hold longer"? Synthetic random-walk sanity.

## Data, fills, honesty (rounds 7–16 unchanged)
Yearly walk-forward 2008–2026, each test year chosen only from trades closed before it; 2008 forced to ONE (asserted).
Entry next open; slippage 0.1% EGX30 / 0.2% others; 0.30% commission; stock exits at the signal close. EXAM unloaded.
Everything has been seen; the forward log is the only clean test.

## Selection rule (per training window, vs ONE)
Score = sized CAGR (1% risk, 10 slots, 1×, mean of 20 tie orders), provided: WR ≥ ONE's − 0.5; median win ≥ ONE's;
loss per trade and average loser not worse; mean shuffled entry-order streak ≤ ONE's; summed net higher; sized DD not
deeper; variant and neighbours beat ONE on sized CAGR. None → ONE.

## Pass gate (walk-forward record 2008–2026 vs ONE)
1. **Net:** summed net and net w/o top 5% higher; sized CAGR higher (inside ±3 pt = tie, does not pass alone).
2. **Win size:** median win and average win higher than ONE's; 0–2% share not higher.
3. **Losses:** loss per trade and average loser not worse; total loss not worse.
4. **Drawdown:** sized DD not deeper (shuffle mean); per-year sized DD no worse than ONE's + 2 pts in ≥ 15 of 19 years.
5. **Keep:** WR ≥ ONE's − 0.5; mean shuffled streak (entry and exit order) ≤ ONE's.
6. **Both periods:** 2008–2019 and 2020–2026 each keep gates 2, 3 and 5.
7. **Controls:** beats the random-hold control on sized CAGR and median win in ≥ 18/20 seeds; double costs reported;
   equal-count top-trade removal (5%) keeps the CAGR lead; 8-slot book reported and does not reverse gate 1.
8. **Robustness:** neighbours pass; the pick qualified in ≥ 1 window ending ≤ 2017.

- **PASS:** 1–8. **PROMISING:** 2, 3 and 5 hold; 1, 4, 6, 7 or 8 miss by a small margin (CAGR ≤ 1 pt, DD ≤ 1 pt,
  ≤ 2 years, ≥ 16/20 seeds). **FAIL** otherwise. Whole-record (hindsight, labelled) rows for every variant reported.

## Skeptic checks (on top of the skill checklist)
Independent re-run; no-hold = ONE trade for trade; holds use only triggers at bars ≤ i; the stop and ⅓ partial are never
altered; cap extension computed causally; random-hold control matched; slot-days added and their capacity cost; truncation
at 2013 / 2019; synthetic sanity; 2008 forced.

## Process (Hermes kanban `egx-research`, parent chain on this worktree; runs in parallel with round 16)
1. `egx-researcher`: Phase A first (commit), then `tools/backtest/r17-trigger-hold.mjs` (+ test, parity), log,
   walk-forward, results → `2026-12-16-r17-phase-a.md`, `-r17-log.md`, `-r17-wf.md`, `-r17-results.md`.
2. `egx-skeptic` → `2026-12-16-r17-review.md`.
3. `egx-synth` → `2026-12-16-r17-summary.md`.
No PR unless a pick PASSES and the user approves. Nothing goes to Pine or ThndrX this round.
