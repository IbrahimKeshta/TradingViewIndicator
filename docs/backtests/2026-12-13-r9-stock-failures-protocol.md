# Round 9: why good EGX stocks trade badly — per-stock loss autopsy and tested mitigations (pre-declared 2026-12-13)

**User request (2026-12-13).** The user is not happy with the results so far and asks for fresh thinking:
- Analyse EGX30 stocks and a random sample of EGX70 stocks.
- Break down the losing trades, find the reasons they failed, and derive mitigation rules.
- Try variations.
- Explain why good stocks have a low win rate and low profit under our models. Named examples: **EFIH, EMFD, BTFH, MASR, ABUK, TMGH**.
- Come back with findings that are **tested and verified**, using more than one round if needed.

**Models examined:**
- **ONE** (One Position, the live model).
- **F-04L** (paper candidate).

Both use the same entries (BO|PB|TR) and the same 3-ATR stop. Round-7/8 fills apply to everything: next-open entry, slippage 0.1% EGX30 / 0.2% others, 0.30% commission, market exits at the next open.

## What earlier rounds already settled (do not re-test)
- Exit redesigns (rounds 4–6): about 70 variants.
- Oscillator and money-flow entry filters: MFI, RSI, CMF, volume.
- BOSWaves.
- Market entry gates, circuit breakers and concurrency caps (rounds 7–8).
- Early breakdown exits.

Read `references/research-findings.md` in the trading-strategy-research skill before starting.

**This round asks a different question: is the failure per STOCK, not per signal?** One fixed 3-ATR stop and one fixed set of entry rules may fit some stocks' rhythm and not others. Candidates:
- volatility profile
- trend persistence
- gap behaviour
- liquidity
- how deep normal pullbacks go relative to ATR
- whether breakouts follow through

## Universe and samples (fixed now)
- **EGX30:** every EGX30_LIST stock with data.
- **EGX70 sample:** 25 stocks drawn from EGX70_LIST with seeded random `egx-r9-2026-12-13`. The draw and its code are committed before any result.
- **Named stocks:** EFIH, EMFD, BTFH, MASR, ABUK, TMGH. Always reported individually.
- EXAM symbols (research-split.mjs) are never loaded by the researcher.

## Phase A: diagnosis (information only; no rule is chosen here)
For ONE and F-04L, 2008–2026, real fills, in a per-stock table:
- trades, WR, median win/loss, payoff, net, total loss, streak, early-stop share (stopped before +3 ATR)

**Loss autopsy.** Classify every losing trade into fixed, mechanical categories:
1. Breakout failed immediately: never closed above entry + 1 ATR.
2. Ran then reversed: reached ≥ +1.5 ATR, then stopped.
3. Gap-through stop: the exit open was below the stop by > 0.5 ATR.
4. Market-wide drop: EGX30 fell > 5% during the trade, or breadth < 35% at the stop.
5. Stopped then recovered: within 20 bars after the stop, the close came back above the entry (stop too tight for this stock's rhythm).
6. Slow bleed: held > 40 bars, never reached +1.5 ATR.

Report the category mix per stock and overall, in % of losses and % of total loss.

**Per-stock "rhythm" features**, computed only on data before each trade (causal):
- ATR% of price
- typical pullback depth in a trend (median 20-bar drawdown from the high, in ATR)
- breakout follow-through rate (share of 120-bar breakouts that reached +3 ATR before −3 ATR)
- trend persistence (Hurst / variance ratio, 120 bars)
- gap frequency
- traded value

Use these to explain why the named stocks under-perform: are their normal pullbacks deeper than 3 ATR, do their breakouts fade, are they gappy, are they driven by the market?

## Phase B: mitigation families (designed from the Phase-A taxonomy; cap 40 variants total)
The families below are fixed now. The exact grid values are committed in the tool **before any Phase-B result**.
- **S1. Stock-adaptive stop.** Stop distance = k × the stock's own trailing median pullback depth (k ∈ {1.0, 1.25, 1.5}), clipped to [2, 5] ATR. Causal: only data before entry.
- **S2. Stock-adaptive entry choice.** Per stock, use only the entry sources (BO/PB/TR) whose trailing follow-through rate, from prior years only, is ≥ X%.
- **S3. Rhythm filter.** Skip entries on stocks whose trailing breakout follow-through rate is in the bottom tercile. The tercile cut-offs come from prior years only.
- **S4. Gap protection.** For stocks with a high trailing gap frequency, use a wider stop and a smaller position (the sized sim uses risk-equalised size).
- **S5. Re-entry after a "stopped then recovered" loss.** If a stopped stock closes back above the original entry within N bars (N ∈ {10, 20}), re-enter once with the original stop logic.
- **S6.** The combination of the best two.

## Validation (how a finding becomes "tested and verified")
1. **Yearly walk-forward 2008–2026.** Every stock-adaptive parameter uses only data before the trade. The variant for each test year is chosen only from earlier years. Robustness runs inside each training window.
2. **Split check.** The pick must improve the EGX30 group **and** the EGX70 sample separately.
3. **Named-stock check.** It must improve at least 4 of the 6 named stocks on net per trade **and** total loss, without making the other stocks worse in total.
4. **Controls:**
   - random-entry control, same exits and stocks (20 seeds); the pick must beat its mean by ≥ 1 pt of sized CAGR and on net per trade
   - equal-count top-trade removal at 5%
   - tie-order shuffle: sized lines reported as the mean over 20 shuffles
5. **EXAM second look.** The coordinator runs the final pick once on the 101 EXAM stocks, as a labelled second look.

## Pass gate (vs the same base, ONE or F-04L, on the walk-forward record)
Total loss and loss per trade both lower **and**:
- net per trade higher
- WR not lower by more than 3 pts (ONE base) or not lower at all (F-04L base)
- streak not longer (exit-order method for both sides)
- sized CAGR higher (shuffle mean) with DD not deeper (shuffle mean)
- validation items 2–4 all hold

- **PASS:** everything above.
- **PROMISING:** total loss and loss per trade improve, and at most one other line misses narrowly.
- Anything else is **FAIL**.

## If nothing passes
The researcher may run **one follow-up iteration (Round 10)** in the same night:
- Write a new protocol doc, based only on the Phase-A diagnosis and the round-9 results, and commit it before any round-10 result.
- Cap 20 variants, with the same validation and gate.
- Every iteration must be logged.

## Process (Hermes kanban `egx-research`)
1. Researcher (Opus): Phase A, then Phase B, then validation, plus the optional round 10.
2. Skeptic (Opus).
3. Synth (Sonnet).

No PR, nothing to Pine or ThndrX.
