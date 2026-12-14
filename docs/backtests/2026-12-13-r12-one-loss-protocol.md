# Round 12: make ONE lose less — cut total loss and DD, raise net, keep WR, streak and median win (pre-declared 2026-12-13, before any round-12 result)

**User request (2026-12-13).** "Enhance ONE to increase the NET and decrease the total loss without losing the WR and STK
and mW. We are trying to cut the loss and DD. Brainstorm, try variations, investigate, learn and try."
The user's wording also settles round 11's open question: win size is judged **relative to ONE** (median win not lower
than ONE's), not by the absolute median win ≥ |median loss| rule, which ONE itself fails.

## What 11 rounds already settled (do not re-test; read `references/research-findings.md`)
- 97.5% of ONE's total loss is stops before +3 ATR; losers are ~92% full stop-outs at about −14%.
- Any **earlier or tighter stop** on the same trades (pre-target exits, breakeven, progress exit, structure stop,
  pullback-scaled stop, early-breakdown exit) cuts WR and lengthens streaks. Runner/exit redesigns (rounds 4–6, 11) and
  locks are exhausted.
- Entry filters (oscillators, money flow, beta, RS, breadth level, gates, circuit breakers, concurrency caps) cut loss
  only by cutting trades and net. Breadth-level sizing failed out of sample.
- 54% of losers (58% of total loss) are market-wide drops; streaks are clusters of concurrent entries hit by one drop.
- Entry timing inside a signalling stock-year is close to random; random entries with ONE's exits win ~60%.

**So this round does not move the stop and does not filter signals away.** It changes *how much* is at risk and *at
what price*, which no earlier round tested. Five new mechanisms:

1. **Scale-in (half starter).** Buy a starter fraction at the signal; add the rest only after the trade proves itself.
   A trade that fails straight away (round 9 category 1, "never closed above entry + 1 ATR") loses only the starter.
   Every trade still exists, so WR is untouched by construction except via the add's worse price.
2. **Downside scale-out (staged stop).** Sell part of the position at a first loss level, the rest at ONE's 3-ATR stop.
   Trades that recover still win (smaller); trades that fail lose less. WR changes only for trades that end within a few
   % of break-even.
3. **Better entry price (limit pullback entry).** Instead of the next open, buy at the signal close − x ATR if price gets
   there within N bars; the stop and target stay anchored to the signal bar. A lower fill shrinks every loser and
   enlarges every winner. Cost: signals that never pull back are missed (variant M) or bought at market after N bars (variant F).
4. **Book heat exit (market-drop cluster cut).** When several *unarmed* positions are under water together while the
   market falls, close the unarmed ones at the next open. It acts on the cluster, not on one stock, and only on trades
   that have not reached +3 ATR.
5. **Breadth rollover (the untested open lead).** Breadth *falling from a high* (not breadth level) halves the size of new
   entries instead of skipping them, so no trade is removed.

## Phase A — investigate first (information only, no rule chosen here)
On ONE's 2008–2026 record (round 7–11 fills, EGX100 + 96 OPEN extras), `docs/backtests/2026-12-13-r12-phase-a.md`:
1. **MAE before target for winners vs losers**, in ATR: what share of eventual winners closed below entry − {1, 1.5, 2} ATR
   before reaching +3 ATR? (Prices the staged stop.)
2. **First-N-bar progress**: share of winners and losers that closed ≥ entry + {0.5, 1, 1.5} ATR within {3, 5, 10} bars,
   and the share that never did. (Prices the scale-in.)
3. **Pullback after signal**: share of signals whose low reached signal close − {0.25, 0.5, 1} ATR within {3, 5} bars, and
   the outcome of those that never pulled back vs those that did. (Prices the limit entry.)
4. **Clusters**: for every losing streak ≥ 5, how many positions were open and unarmed, what EGX30 did, and on which bar
   a book-heat rule with k = 3/4/5 would have fired vs when the stops hit. (Prices the heat exit.)
5. **Breadth path at entry** for losers vs winners: breadth's drop from its 20-bar max.
Every Phase-A table splits 2008–2019 vs 2020–2026. Phase A may **drop** a family that its numbers show cannot work
(say why); it may not add or re-tune one.

## Data, fills, honesty (rounds 7–11 unchanged)
- Yearly walk-forward 2008–2026 (r6/r11 machinery), each test year chosen only from trades **closed** before that year;
  **2008 is forced to ONE** (fix round 11's issue M3 and assert it in a test). Robustness inside each training window.
- Entry at the next open (except family C's limit fills, at the limit price or the open if it gaps below the limit);
  slippage 0.1% EGX30 / 0.2% others per side; 0.30% commission per round trip **per leg** (an add or partial leg pays its
  own costs). Stock exits at the signal close; any market-level rule fills at the next open.
- EXAM unloaded. Everything has been seen; the forward log is the only clean test.

## Accounting for partial positions (fixed now)
A trade's pnl % is measured on the **full intended position** (the size ONE would buy): a ½ starter that is stopped
out books ½ × its move. WR = share of trades with pnl > 0. The sized sim risks 1% of equity on the **full** position's
3-ATR stop and scales each leg by its fraction, so a ½ starter risks 0.5%. Median win / loss use these trade pnls.

## Families (cap 40 concrete variants, every one logged in `2026-12-13-r12-log.md`)
| | Family | Variants |
|---|---|---|
| A | **Scale-in** | starter {½, ⅔}; add the rest at the close of the first bar that closes ≥ entry + {1, 1.5} ATR within 20 bars (no add after that); target/partial on the whole position as ONE. Plus "add on first close above the signal-bar high after bar 2" at ½. **5** |
| B | **Downside scale-out** | sell {⅓, ½} at the first close ≤ entry − {1.5, 2} ATR, rest at ONE's stop; once sold, the leg is not bought back. **4** |
| C | **Limit pullback entry** | limit at signal close − {0.25, 0.5, 1} ATR, valid {3, 5} bars; M = miss if not filled, F = buy at the next open after the window. Stop/target from the signal bar. **≤ 8** (drop C-M at 1 ATR if Phase A shows < 30% fills) |
| D | **Book heat exit** | when ≥ k ∈ {3, 4, 5} unarmed positions close below their entry − 1.5 ATR on the same bar AND EGX30 is down ≥ {3, 5}% over 5 bars, every unarmed position exits at the next open. **6** |
| E | **Breadth rollover sizing** | new entries at ½ size while breadth has fallen ≥ {15, 25} points from its 20-bar max (and stayed above 0); with and without "only when that max was ≥ 60%". **4** |
| C2 | **Combinations** | per training window, the best qualifier of each family combined: pairs and the full set. **≤ 10** |

Each knob has its sweep neighbours listed in the tool header before any run.

## Selection rule (per training window) — vs ONE on that window
Score = sized CAGR (1% risk, 10 slots, 1×, mean of 20 tie orders), provided all hold:
- WR ≥ ONE's; median win ≥ ONE's − 0.5 pt; entry-order streak ≤ ONE's;
- total loss smaller than ONE's **and** loss per trade not worse (round 11 issue M2);
- sized DD not deeper than ONE's;
- net ≥ ONE's;
- the variant and each sweep neighbour beat ONE on sized CAGR in that window.
None qualifies → ONE.

## Pass gate (walk-forward record 2008–2026 vs ONE's record)
1. **Net:** net and net without the top 5% of winners higher than ONE's.
2. **Losses:** total loss, loss per trade and average loser smaller than ONE's.
3. **Drawdown:** sized DD shallower than ONE's (shuffle mean; a gain inside the ±3 pt tie-order noise is reported as a
   tie, not a pass), and per-year sized DD no worse than ONE's + 2 pts in ≥ 15 of 19 years; summed-% DD reported.
4. **Keep:** WR ≥ ONE's; entry-order and exit-order streak ≤ ONE's; median win ≥ ONE's − 0.5 pt.
5. **Growth:** sized CAGR not lower than ONE's (shuffle mean).
6. **Controls:** (a) the same mechanism on random entries (same stock-years, 20 seeds) — report whether the mechanism
   helps random entries too (a mechanism that helps any entry is fine; report it); (b) equal-count top-trade removal
   (5%) keeps gates 1–2; (c) double costs reported, cost-fragile if a gate fails only there; (d) pre-2020 and 2020+ each
   keep gate 2 and do not lose more than 1 pt WR.
7. **Robustness:** every knob in the picks has passing neighbours.

- **PASS:** all of 1–7.
- **PROMISING:** 2 and 4 hold; 1, 3, 5, 6 or 7 miss by a small margin (net ≤ 3%, DD ≤ 1 pt, CAGR ≤ 1 pt, ≤ 2 years).
- **FAIL** otherwise. Whole-record (hindsight) rows for every variant are reported as information next to the verdict,
  clearly labelled, so the user sees what each mechanism does even if the walk-forward picks nothing.

## Skeptic checks (on top of the skill checklist)
Independent re-run; parity (base = ONE trade for trade); truncation at 2013 and 2019; look-ahead in the add trigger,
the limit fill (a limit is filled only if the bar's low ≤ limit; fill = min(open, limit)), the heat count (positions
known at the decision bar only) and breadth; synthetic random-walk sanity; fewer-trades illusion for C-M; partial-leg
cost accounting; per-family win-size audit; that 2008 is forced to ONE.

## Process (Hermes kanban `egx-research`, parent chain on this worktree)
1. `egx-researcher`: Phase A doc first (commit), then `tools/backtest/r12-one-loss.mjs` (+ test, parity with ONE),
   log, walk-forward, results → `2026-12-13-r12-phase-a.md`, `-r12-log.md`, `-r12-wf.md`, `-r12-results.md`.
2. `egx-skeptic` → `2026-12-13-r12-review.md`.
3. `egx-synth` → `2026-12-13-r12-summary.md`.
No PR unless a pick PASSES and the user approves. Nothing goes to Pine or ThndrX this round.
