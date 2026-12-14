# Round 14: Astra × beta as a regime-level gate on ONE (pre-declared 2026-12-14, before any round-14 result)

**User request (2026-12-14).** "Run" — round 14 on the round-13 lead: the per-signal filter S80+B80 looked strong in
hindsight (WR 65.5%, streak 11, loss/trade −4.83%, sized 20.5% / −18.9% on 48% of ONE's trades) but never qualified in
any 2008–2017 training window. The skeptic's suggestion: apply it at the **regime level** (whole stock-years, quarters or
market periods) instead of signal by signal, and judge it against a causal block-skip control with streaks on shuffled
tie orders. The user accepts that the result may trade about half as often as ONE.

## What is known (read `references/research-findings.md`; do not re-test)
- Round 13: per-signal S (Astra long score) and B (beta ≥ prior-year pct) skips tie ONE in the walk-forward; W
  (no-pullback wait) is bad. Breadth level, market gates, breakers, caps failed earlier rounds.
- Round 13 lessons used here: ONE's streak of 16 is a lucky tie order (mean 18.0 over 20 orders), so **streaks are judged
  on the mean of 20 shuffled tie orders**; a per-stock-year matched coin has in-year look-ahead, so the control is a
  **pooled causal block coin**; random thinning alone lowers ONE's sized CAGR (12.1–13.0 vs 13.5).

## Why a regime gate could differ from the per-signal filter
A per-signal skip frees a slot for a later signal of the same quality mix, so the book's composition barely changes.
Blocking whole stock-years / periods removes the *environments* where ONE's losers cluster (round 9: high-beta names;
rounds 7–8: concurrent stop clusters), and the freed slots go to stocks/periods outside the block.

## Families (cap 24 concrete variants, all logged in `2026-12-14-r14-log.md`)
Features are causal: a stock-year / quarter feature uses bars dated before the block start only.
| | Family | Variants |
|---|---|---|
| K | **Stock-year block** — at each 1 Jan, block a stock for the year if its 250-bar beta to EGX30 ≥ the cross-sectional {70, 80}th pct of that date, and/or its mean Astra long score over the prior 250 bars ≤ the {20, 30}th pct. Beta only (2), score only (2), both with AND (2). | **6** |
| Q | **Stock-quarter block** — the same as K recomputed at each quarter start (beta 80 only, score 30 only, both). | **3** |
| M | **Market-period switch** — Astra breadth = share of EGX100 stocks with long score ≥ 80 on the prior close. Apply the per-signal S80+B80 filter only while Astra breadth < {30, 40, 50}% (else plain ONE); and the reverse (only while ≥). | **6** |
| H | **Hybrid** — best K (per training window) with the M switch at its best level; best Q with best M. | **≤ 4** |
| R | **Reference rows (not selectable):** per-signal S80+B80 and S70+B80 from round 13 (re-run by this tool). | 2 |
| C | **Controls (not selectable):** pooled causal block coin — block random stock-years (K/H) or stock-quarters (Q) at the same pooled share, drawn from the eligible set known at the block start, 20 seeds; for M, a coin that switches the filter on for random periods with the same time share and run lengths, 20 seeds. |

Sweep neighbours: K/Q adjacent percentiles of the same feature; M adjacent breadth levels in the same direction; H the
components' neighbours.

## Data, fills, honesty (rounds 7–13 unchanged)
Yearly walk-forward 2008–2026 on EGX100 + 96 OPEN extras (point-in-time liquid), each test year chosen only from trades
closed before it; **2008 forced to ONE** (asserted). Entry next open; slippage 0.1% EGX30 / 0.2% others; 0.30%
commission; stock exits at the signal close. Substitution as round 13 (blocked signals leave the stock free; the per-
stock busy logic is re-run). EXAM unloaded. Everything has been seen; the forward log is the only clean test.

## Selection rule (per training window, vs ONE on that window)
Score = sized CAGR (1% risk, 10 slots, 1×, mean of 20 tie orders), provided: WR ≥ ONE's; **mean shuffled entry-order
streak ≤ ONE's mean**; median win ≥ ONE's − 0.5 pt; loss per trade smaller and total loss smaller; net per trade higher;
sized DD not deeper; trades ≥ 40% of ONE's; and the variant and each neighbour beat ONE on sized CAGR. None → ONE.

## Pass gate (walk-forward record 2008–2026 vs ONE's record)
1. **Net:** sized CAGR higher (a gain inside the ±3 pt tie-order noise is labelled a tie and does not pass alone); net per
   trade higher. Summed net and net w/o top 5% reported.
2. **Losses:** total loss, loss per trade and average loser smaller.
3. **Drawdown:** sized DD shallower by more than 1 pt (shuffle mean); per-year sized DD no worse than ONE's + 2 pts in
   ≥ 15 of 19 years.
4. **Keep:** WR ≥ ONE's; mean shuffled streak (entry and exit order) ≤ ONE's; median win ≥ ONE's − 0.5 pt (the absolute
   median win vs |median loss| figure is also stated).
5. **Both periods:** 2008–2019 and 2020–2026 each keep gates 2 and 4 (WR may dip ≤ 1 pt in one period).
6. **Controls:** beats its block coin on sized CAGR and loss per trade in ≥ 18/20 seeds; double costs reported
   (cost-fragile if a gate fails only there); equal-count top-trade removal (5%) keeps the sized-CAGR lead.
7. **Robustness:** every knob in the picks has passing neighbours; the pick must have qualified in at least one training
   window ending ≤ 2017 (otherwise it is labelled "post-2018 only").

- **PASS:** 1–7. **PROMISING:** 2 and 4 hold; 1, 3, 5, 6 or 7 miss by a small margin (CAGR ≤ 1 pt, DD ≤ 1 pt, ≤ 2 years,
  ≥ 16/20 seeds). **FAIL** otherwise. Whole-record (hindsight, labelled) rows for every variant are reported.

## Skeptic checks (on top of the skill checklist)
Independent re-run; parity (no gate = ONE trade for trade); Astra score and beta parity with round 13; block features
use only bars before the block start; Astra breadth uses the prior close; truncation at 2013 and 2019; block-coin control
is causal and pooled (no in-year look-ahead); streaks on 20 shuffled orders for every row; synthetic random-walk sanity;
fewer-trades illusion; 2008 forced; whether any pick qualified before 2018.

## Process (Hermes kanban `egx-research`, parent chain on this worktree)
1. `egx-researcher`: `tools/backtest/r14-regime-gate.mjs` (+ test, parity), log, walk-forward, results →
   `2026-12-14-r14-log.md`, `-r14-wf.md`, `-r14-results.md`.
2. `egx-skeptic` → `2026-12-14-r14-review.md`.
3. `egx-synth` → `2026-12-14-r14-summary.md`.
No PR unless a pick PASSES and the user approves. Nothing goes to Pine or ThndrX this round.
