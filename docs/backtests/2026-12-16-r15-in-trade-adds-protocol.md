# Round 15: a second position inside an open ONE trade (pre-declared 2026-12-16, before any round-15 result)

**User request (2026-12-16).** "Another path: while a ONE long trade is open and running, if a new trigger fires on the
same stock after x bars, open a new position if it is trusted. Assess how more trades inside a long one affect the
numbers."

## What is already known (read `references/research-findings.md`)
- Earlier add-on tests failed: "adding to ONE winners" (earlier era); F2 pyramid on a new high (WR ~40%, runner's SMA20
  exit sits below a new-high entry) and pullback adds (WR ~50%, PF 1.2). Their lesson: **any add raises total loss by
  construction**, so "total loss not worse" cannot pass.
- **What is new here:** the add is ONE's *own* trigger (BO / PB / TR, `r9 signalAt`), which ONE currently ignores while
  busy, and it is managed as an **independent ONE trade** (its own 3-ATR stop, ⅓ at +3 ATR, SMA20 runner, 120-bar cap)
  — not a pyramid on the base trade's exit. "Trusted" conditions are tested explicitly.
- Rounds 13–14 lessons: streaks judged on the mean of 20 shuffled tie orders; random controls pooled and causal; check a
  feature's real range before declaring levels (Astra long score ≥ 70 is reached on about 40% of ONE signal bars).

## Accounting (fixed now)
- **Total loss rises with more trades by construction.** It is reported but not gated; the loss gates are **loss per
  trade, average loser and sized DD**. Summed net is gated (more trades should add net if the adds are worth taking).
- Each add is its own trade row (WR, median win etc. count it as a trade). Every table shows three views:
  base legs only (must equal ONE), add legs only, combined book.
- Sized sim: 1% risk per leg on its own 3-ATR stop, 10 slots, 1×, mean of 20 tie orders; an add takes a slot like any
  trade. Also reported: max legs open in one stock and the share of sized DD days with ≥ 2 legs in the same stock.

## Phase A — assess first (information only, no rule chosen here)
On the 2008–2026 record (round 7–14 fills, EGX100 + 96 OPEN extras), `2026-12-16-r15-phase-a.md`:
1. How many ONE triggers fire while a ONE position is already open on the same stock; their outcome **as independent
   ONE trades** (WR, mW, mL, loss/trade, net/trade, streak), by bars since the base entry (1–4, 5–9, 10–19, 20–39, 40+),
   by trigger source (BO / PB / TR), and by the base trade's state on that bar (under water / 0 to +3 ATR / armed).
2. The same for trades whose base later lost vs won (how often an add rides into the same stop-out).
3. pre-2020 vs 2020+.
Phase A may drop a trust condition that cannot work (say why); it may not add or re-tune one.

## Variants (cap 30 concrete, every one logged in `2026-12-16-r15-log.md`)
An add fires on a ONE trigger bar i of a stock with an open base position when: i − base signal bar ≥ X; the number of
adds already open on this base < N; the trust condition holds on bar i (causal); entry at the next open; managed as an
independent ONE trade (exits as ONE from its own entry). When the base closes, open adds keep their own exits. A new
base cannot open while any leg on the stock is open.

| Knob | Values |
|---|---|
| X (min bars after base signal) | 5, 10, 20 |
| N (max adds open per base) | 1, 2 |
| Trust T | T0 none · T1 base armed (base high has cleared entry + 3 ATR) · T2 base close ≥ base entry + 1 ATR · T3 Astra long score ≥ 70 on bar i · T4 the add's stop (add close − 3 ATR) ≥ base entry (risk covered by the base's gain) |

Grid: X × T at N = 1 (15) + X × T at N = 2 (15) = **30**. Sweep neighbours: adjacent X at the same T and N; the other N
at the same X and T; T has no numeric neighbours (each T is judged with its X / N neighbours).

**Controls (not selectable):** for the pick and for each family best, a random add: same number of adds, placed on random
bars inside the same open-base windows that satisfy the same X / N / T state (not on trigger bars), 20 seeds — does the
trigger matter or only "adding while trusted"? Synthetic random-walk sanity as usual.

## Data, fills, honesty (rounds 7–14 unchanged)
Yearly walk-forward 2008–2026, each test year chosen only from trades closed before it; 2008 forced to ONE (asserted).
Entry next open; slippage 0.1% EGX30 / 0.2% others; 0.30% commission per leg; stock exits at the signal close. Trust
conditions use bars ≤ i. EXAM unloaded. Everything has been seen; the forward log is the only clean test.

## Selection rule (per training window, vs ONE on that window)
Score = sized CAGR, provided (combined book): WR ≥ ONE's − 0.5; mean shuffled entry-order streak ≤ ONE's mean; median
win ≥ ONE's − 0.5 pt; loss per trade and average loser not worse; net per trade not lower than ONE's − 0.25 pt; summed
net higher; sized DD not deeper; and the variant and each neighbour beat ONE on sized CAGR. None → ONE.

## Pass gate (walk-forward record 2008–2026, combined book vs ONE)
1. **Net:** summed net and net w/o top 5% higher; sized CAGR higher (a gain inside ±3 pt is a tie and does not pass alone).
2. **Loss quality:** loss per trade and average loser not worse; add legs alone: WR ≥ ONE's − 3 and loss/trade not worse
   than ONE's by more than 0.5 pt. (Total loss reported, not gated — see Accounting.)
3. **Drawdown:** sized DD not deeper (shuffle mean); per-year sized DD no worse than ONE's + 2 pts in ≥ 15 of 19 years.
4. **Keep:** WR ≥ ONE's − 0.5; mean shuffled streak (entry and exit order) ≤ ONE's; median win ≥ ONE's − 0.5 pt.
5. **Both periods:** 2008–2019 and 2020–2026 each keep gates 2 and 4.
6. **Controls:** beats the random-add control on sized CAGR and add-leg net/trade in ≥ 18/20 seeds; double costs
   reported; equal-count top-trade removal (5%) keeps the CAGR lead.
7. **Robustness:** every knob in the picks has passing neighbours; the pick qualified in ≥ 1 window ending ≤ 2017.

- **PASS:** 1–7. **PROMISING:** 2 and 4 hold; 1, 3, 5, 6 or 7 miss by a small margin (CAGR ≤ 1 pt, DD ≤ 1 pt,
  ≤ 2 years, ≥ 16/20 seeds). **FAIL** otherwise. Whole-record (hindsight, labelled) rows for every variant reported.

## Skeptic checks (on top of the skill checklist)
Independent re-run; base legs = ONE trade for trade; add triggers are real `signalAt` bars during an open base; trust
uses bars ≤ i; no add after the base's data end; costs per leg; slot accounting for adds; random-add control causal and
matched on state; truncation at 2013 / 2019; synthetic sanity; per-stock concentration in DD; 2008 forced.

## Process (Hermes kanban `egx-research`, parent chain on this worktree)
1. `egx-researcher`: Phase A first (commit), then `tools/backtest/r15-in-trade-adds.mjs` (+ test, parity), log,
   walk-forward, results → `2026-12-16-r15-phase-a.md`, `-r15-log.md`, `-r15-wf.md`, `-r15-results.md`.
2. `egx-skeptic` → `2026-12-16-r15-review.md`.
3. `egx-synth` → `2026-12-16-r15-summary.md`.
No PR unless a pick PASSES and the user approves. Nothing goes to Pine or ThndrX this round.
