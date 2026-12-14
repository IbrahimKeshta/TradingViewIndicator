# Round 13: entry selection for ONE — take the signals that fail less (pre-declared 2026-12-14, before any round-13 result)

**User request (2026-12-14).** "Start round 13": after round 12 showed ONE's loss is exposure that position mechanics can
only trim together with winners, test **entry selection** — the two untested leads plus one new causal confirmation rule.
User goals (unchanged): more net, less total loss and DD, without losing WR, streak (STK) or median win (mW).

## What is already known (read `references/research-findings.md`; do not re-test)
- Oscillator / money-flow filters, breadth level, RS, own ATR, market gates, breakers, concurrency caps: cut loss only by
  cutting trades. Entry timing inside a signalling stock-year is close to random.
- **Lead 1 — Astra long score** (info check `2026-12-13-astra-vs-one.md`, `tools/backtest/research/astra/astra-check.mjs`):
  skipping ONE signals with score < 70 kept higher-R trades in both periods; sized 18.8% / −21.9% vs 14.6% / −31.1%;
  streak 15 vs 16; beat 20/20 random drops; plateau 60–80. Failed only on summed net (no substitution, 31% fewer trades).
- **Lead 2 — beta skip** (round 10, F:B1-80): skipping stocks with 250-day beta to EGX30 ≥ the prior-year 80th pct helped
  F-04L in hindsight but failed ONE's walk-forward (CAGR 11.9 vs 13.5).
- **New — no-pullback confirmation** (round 12 Phase A): signals whose low stayed above signal close − 0.5 ATR for 5 bars
  won 80.6% (+11.4%/t) vs 54.0% (+2.3%/t) for those that dipped. Those figures include the first 5 bars' move; entering
  *after* the confirmation gives up that move. This differs from the failed earlier "confirmation filters" (next bar
  closes above the signal high): it waits for the absence of a pullback, not for a breakout of the signal bar.

## How "net" is judged in this round (fixed now, and why)
A filter takes fewer trades, so summed-% net falls almost by construction unless freed capital is reused. The user holds
about 8 positions at once, so the honest money measure is the **slot-limited sized book** (1% risk, 10 slots, 1×, mean of
20 same-day tie orders): skipped signals free slots and the stock, which later signals use — that is the substitution.
- **Net = sized-book profit (sized CAGR)**, and **net per trade** (summed % / trades) must also rise.
- Summed-% net and net without the top 5% are reported next to it, always.

## Substitution (explicit)
ONE holds one position per stock. A skipped signal leaves the stock free, so a later ONE signal on that stock can be taken
(the simulator re-runs ONE's per-stock busy logic with the filter applied, not a post-hoc deletion of trades). In the sized
book, freed slots go to the next signals in date order.

## Families (cap 30 concrete variants, all logged in `2026-12-14-r13-log.md`)
| | Family | Variants |
|---|---|---|
| S | **Astra long score** on ONE's signal bar (script defaults, causal) | skip if score < {60, 65, 70, 75, 80}. **5** |
| B | **Beta skip** (round-10 definition, cut-offs from prior years only) | skip if beta ≥ prior-year {70, 80, 90}th pct. **3** |
| W | **No-pullback confirmation** | wait {3, 5} bars after the signal; enter at the next open only if no low went below signal close − {0.5, 1} ATR in those bars (and the stock is still free); stop = entry fill − 3 ATR, target / exits as ONE from the fill. **4** |
| X | **Pairs** | S × B (each S knob with B80, plus S70 with B70/B90) **7**; S70 × W (each W) **4**; B80 × W(5, 0.5) **1** — **12** |
| R | **Controls (not selectable)** | random skip at each variant's keep share, same stock-years, 20 seeds; W with the pullback test replaced by a random coin of the same pass rate, 20 seeds. |

Sweep neighbours (for robustness): S adjacent thresholds; B adjacent percentiles; W the same wait with the other depth
and the same depth with the other wait; X: each component's neighbours.

## Data, fills, honesty (rounds 7–12 unchanged)
Yearly walk-forward 2008–2026 on EGX100 + 96 OPEN extras (point-in-time liquid), each test year chosen only from trades
closed before it; **2008 forced to ONE** (asserted in a test). Entry next open; slippage 0.1% EGX30 / 0.2% others per
side; 0.30% commission; stock exits at the signal close. Features causal (signal bar or earlier; W uses bars up to the
decision bar only). EXAM unloaded. Everything has been seen; the forward log is the only clean test.

## Selection rule (per training window, vs ONE on that window)
Score = sized CAGR, provided: WR ≥ ONE's; entry-order streak ≤ ONE's; median win ≥ ONE's − 0.5 pt; total loss and loss
per trade smaller; net per trade higher; sized DD not deeper; and the variant and each neighbour beat ONE on sized CAGR
in that window. None → ONE.

## Pass gate (walk-forward record 2008–2026 vs ONE's record)
1. **Net:** sized CAGR higher than ONE's by more than the ±3 pt tie-order noise is not required, but a gain inside it is
   labelled a tie; net per trade higher. (Summed net and net w/o top 5% reported.)
2. **Losses:** total loss, loss per trade and average loser smaller.
3. **Drawdown:** sized DD shallower (shuffle mean); per-year sized DD no worse than ONE's + 2 pts in ≥ 15 of 19 years.
4. **Keep:** WR ≥ ONE's; entry- and exit-order streak ≤ ONE's; median win ≥ ONE's − 0.5 pt.
5. **Both periods:** 2008–2019 and 2020–2026 each keep gates 2 and 4 (WR may dip ≤ 1 pt in one period).
6. **Controls:** beats the matched random skip on sized CAGR and loss per trade in ≥ 18/20 seeds; W beats its coin
   control likewise; double costs reported (cost-fragile if a gate fails only there); equal-count top-trade removal (5%)
   keeps the sized-CAGR lead.
7. **Robustness:** every knob in the picks has passing neighbours.

- **PASS:** 1–7. **PROMISING:** 2 and 4 hold; 1, 3, 5, 6 or 7 miss by a small margin (CAGR ≤ 1 pt, DD ≤ 1 pt,
  ≤ 2 years, ≥ 16/20 seeds). **FAIL** otherwise. Whole-record (hindsight, labelled) rows for every variant are reported.

## Skeptic checks (on top of the skill checklist)
Independent re-run; parity (no filter = ONE trade for trade); Astra score parity with `astra-check.mjs` on its saved
signals; beta cut-offs from prior years only; truncation at 2013 and 2019; W look-ahead (no bar after the decision bar);
substitution really re-runs the per-stock busy logic; random-skip controls matched on keep share per stock-year;
synthetic random-walk sanity; fewer-trades illusion (judge per trade and sized); 2008 forced.

## Process (Hermes kanban `egx-research`, parent chain on this worktree)
1. `egx-researcher`: `tools/backtest/r13-entry-select.mjs` (+ test, parity), log, walk-forward, results →
   `2026-12-14-r13-log.md`, `-r13-wf.md`, `-r13-results.md`.
2. `egx-skeptic` → `2026-12-14-r13-review.md`.
3. `egx-synth` → `2026-12-14-r13-summary.md`.
No PR unless a pick PASSES and the user approves. Nothing goes to Pine or ThndrX this round.
