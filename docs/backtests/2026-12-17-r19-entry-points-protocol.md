# Round 19: what each pillar, point and indicator really does at the entry (pre-declared 2026-12-17, before any round-19 result)

**User request (2026-12-17).** "Test different variants of each pillar combination. EGX is a volume-sensitive market:
try different volume indicators to see which one really affects the numbers. RSI and MACD can contradict each other
on EGX: validate by disabling one of them, and test changing their numbers."

**Approval note.** The approval prompt timed out after the user had asked to run the test. Per the standing rule the
coordinator took the stricter option: **Phase A (descriptive, no tuning) runs now; Phase B runs only after the user has
seen Phase A.** Scope: the PB trigger as the indicator works today, judged through ONE's exits, **widened by
Amendment 1 (below) to all three triggers under one standard mechanism.**

## What earlier rounds already say (read `references/research-findings.md`)
- The 7 points gate only ONE's PB trigger, about 1/3 of ONE's trades (r7: BO 1,297 · PB 1,085 · TR 1,056). A PB-only
  change is diluted ~3× in ONE's totals.
- The entry money-flow check (`4bab203`): MFI(14), RSI(14), CMF(20) and volume ratio **on ONE's entry bar** did not
  separate early stop-outs; the pre-2020 RSI effect vanished on 2020+. Round 19 differs because it changes **which PB
  setups open** (and so when the hidden PB slot is free), and measures the points and pillars that gate them.
- The score has been anti-predictive so far (higher grades lost more).

## Data, fills, honesty (rounds 7–18 unchanged)
EGX100 (`data/egx-div`) + the 96 OPEN extras (`splitExtra(...).open`, point-in-time liquid), 2008–2026. Entry at the
next open; slippage 0.1% EGX30 / 0.2% others; 0.30% commission (r6 fills). EXAM never loaded. Every set has been
seen: all of this is in-sample; the forward log is the only clean test. Survivorship: today's listings.
Trades spanning unadjusted restructurings (`spansJump`) excluded.

## Phase A — measure, no tuning (runs now)

### A0. Baseline and the setup population
1. Reproduce ONE trade for trade under r6 fills (state the count: 0 differ) and report ONE's source split (BO/PB/TR).
2. **Setup population S:** every bar where the PB hard pillars hold under the EGX Daily preset (long only), **with the
   score gate removed** (minScore 0) and **with the range pillar relaxed** (range recorded as a feature). Each setup
   is simulated **independently** with ONE's exits from the next open (⅓ at +3 ATR, rest on SMA20 from the 4th bar,
   3-ATR close stop, 120-bar cap) — no slot, no hidden-slot blocking — so every setup has an outcome. Also report how
   many of S actually became ONE PB trades today.
3. **Zone touches in a non-up internal trend** are recorded as a second population S′ (trend pillar relaxed), only to
   measure the trend pillar.

### A1. Features measured on each setup bar (all causal: bars ≤ signal bar)
- **Pillars:** internal trend up (S vs S′); in range (yes/no); Require-Confirmation would confirm within 3 bars
  (yes/no, measured at the confirming bar for the yes group); HTF bias (1W) agrees; index trend not Down; close above
  the swing-low anchored VWAP; zone came from displacement (body ≥ 1 ATR).
- **The 7 points individually** (killzone is always earned on EGX daily: report it as constant, not tested).
- **Momentum:** RSI(14) > 50, MACD(12,26,9) > signal, Stoch(14,3,3) K > D; the **RSI × MACD 4-way split**
  (both / RSI only / MACD only / neither) and how often RSI and MACD disagree. Neighbours: RSI length {9, 14, 21} ×
  threshold {45, 50, 55}; MACD {8,17,9} and {12,26,9}.
- **Volume / participation** (each a yes/no on the setup bar):
  | Code | Definition |
  |---|---|
  | V-S12 / V-S15 / V-S20 | volume ≥ 1.2 / 1.5 (today) / 2.0 × SMA20(volume) |
  | V-CL | climax candle in the last 3 bars (today's rule) |
  | V-PART | today's Participation point (V-S15 or V-CL) |
  | V-DRY | volume dry-up on the pullback: SMA5(volume) ≤ 0.8 × SMA50(volume) on the setup bar |
  | V-OBV | OBV > SMA20(OBV) |
  | V-CMF | CMF(20) > 0 |
  | V-MFI | MFI(14) > 50 |
  | V-UPV | up-volume share over the last 20 bars (volume on up-close bars ÷ total) > 0.5 |
- **Continuous versions** (volume ratio, RSI, MFI, CMF, up-volume share): quintiles with cut points fixed on trades
  closed before 2020, applied unchanged to 2020+.

### A2. What is reported per feature (true vs false, or per quintile)
Trades, WR, median win, median loss, early-stop rate (stopped before +3 ATR), net per trade, G = mean ln(1+pnl/100),
for **2008–2019 and 2020–2026 separately** and the whole record.

### A3. When a feature counts as informative (fixed now)
A feature **counts** only if all hold:
1. The true-minus-false difference in **net per trade** and in **early-stop rate** has the **same sign** in 2008–2019
   and 2020–2026.
2. In 2008–2019 that difference lies outside the 5–95% band of **20 random features** (a coin with the same true-share,
   drawn per setup).
3. Each side has ≥ 100 setups in each period.
A sign flip between periods = noise. RSI vs MACD: the 4-way split answers "do they contradict"; the side that is right
when they disagree must satisfy rules 1–3 to be called the better one.

### A4. Phase B shortlist rule (fixed now, applied to Phase A output, no judgement)
- **Volume:** the ≤ 3 volume features that count under A3, ranked by 2008–2019 net-per-trade difference.
- **Momentum:** RSI-only, MACD-only and Stoch-only always enter B; RSI / MACD numbers enter only at settings that count
  under A3.
- **Pillars / points:** every pillar or point that counts (as a keep) or counts **negatively** (as a drop/invert).
If nothing counts, Phase B is reduced to the leave-one-out and momentum-member variants below, and the report says so.

## Phase B — variants through ONE (declared now, run only after the user has seen Phase A)
Cap 40 variants, all logged. Each variant = an `ict-engine` config change; its PB opens replace ONE's PB source;
BO and TR unchanged.
- **Pillars (6):** range pillar off; Require Confirmation on; HTF bias 1W on; index trend on; AVWAP on; displacement on.
- **Momentum (≤ 10):** RSI only; MACD only; Stoch only; RSI + MACD both required; momentum point off; plus A4 settings.
- **Volume (≤ 4):** Participation replaced by each shortlisted volume feature; Participation off.
- **Points (≤ 8):** leave-one-out of MA, major agreement, break strength, Ichimoku; minScore 4 and 6.
- **Combos (≤ 6):** per training window, the best qualifier of each family, pairs and the full set.
Neighbours: adjacent settings within a family (RSI length / threshold, volume multiple, minScore ±1).

**Walk-forward 2008–2026:** each test year chosen only from trades closed before it; **2008 forced to ONE**
(asserted in a test); robustness inside each training window.
**Selection (per training window, vs ONE):** WR ≥ ONE's, net per trade ≥ ONE's, loss per trade ≤ ONE's, median win
≥ ONE's − 0.5 pt, mean shuffled streak ≤ ONE's, neighbours also beat ONE on net per trade → highest net per trade.
None → ONE.

**Pass gate (walk-forward record vs ONE):** the user's standing gate — raise net (sized 10-slot book CAGR and net per
trade; summed net shown too), lower total loss **and** loss per trade, DD not deeper; **without** losing WR (≥ ONE),
mean shuffled streak (≤ ONE), or median win (≥ ONE − 0.5 pt); both periods keep WR and loss per trade; beats a matched
random PB-skip control (same share, 20 seeds) in ≥ 18/20; double-costs reported; t ≥ 3 if > 100 candidates.
PROMISING: WR and loss lines hold; the rest miss by ≤ 5% / ≤ 2 years / ≥ 16/20 / t ≥ 2.5. FAIL otherwise.

## Amendment 1 — one standard mechanism for all three triggers (user, 2026-12-17, before any round-19 result)
**User request:** "What if it's not only PB, and we standardise one mechanism?" Today the score gates only PB; BO and
TR ignore it. This amendment measures the same pillars, points and indicators on **every** ONE trigger, and adds a
Phase B family where one scoring gate applies to BO, PB and TR alike.

**Phase A additions (run now, same rules A2–A4):**
- **Population U:** every ONE signal bar from all three sources (BO, PB, TR), each simulated independently with ONE's
  exits from the next open (no slot, no hidden-slot blocking). Every A1 feature and each of the 7 points is computed on
  that bar, long side, exactly as for S. For BO and TR, the zone-specific pillars (zone touch, displacement,
  Confirmation) don't apply: report them as n/a.
- Report every feature **pooled over U and per source** (BO / PB / TR). The A3 "counts" rule is applied pooled and per
  source. A feature that counts pooled but flips sign in one source is labelled **source-specific** and is not a
  candidate for the unified gate.
- Report the **today's score** (points earned of 6, killzone constant) as quintile-style buckets 0–6 per source: does a
  higher score mean better trades on any trigger?

**Phase B addition: family U, the unified gate (≤ 6 variants; total cap raised from 40 to 46, declared now):**
- U1: today's score, minScore 5 of 7 (killzone earned), applied to BO, PB and TR alike.
- U2 / U3: the same with minScore 4 / 6 (neighbours).
- U4: a standard score built only from the features that count pooled under A3 (A4 shortlist plus counted points),
  gate = at least half of them true, applied to all three.
- U5: U4 with "all of them true".
- U0 (reference, the other end): no score anywhere (PB ungated too).
Skip semantics: a skipped signal leaves the stock free; a later signal on the same stock may open (one position per
stock as today). Same walk-forward, selection rule and pass gate as the rest of Phase B.

**Prior evidence to weigh (not a rule):** round 13 applied a 5-factor score (Astra, ≥ 55–80) to all ONE signals and
FAILED the walk-forward; the entry money-flow check found no separation for RSI / MFI / CMF / volume ratio on ONE's
entries. Family U differs in using the indicator's own points and only those that count in Phase A.

## Amendment 2 — Phase B go-ahead, the index filter on all triggers, comparability (user, 2026-12-17, after Phase A, before any Phase B result)
**User go-ahead:** run Phase B as declared, plus ONE vs ONE + index filter on its own, and compare them.

**Honesty note.** X-IDX was chosen **after** seeing Phase A (it was the one robust feature), so it is data-snooped. It enters
the candidate count, and it must pass the matched random-skip control and the t ≥ 3 bar like every other variant. Its
Phase A per-signal edge is not evidence that it helps ONE's one-position book.

**New variants (cap raised from 46 to 50):**
- **X-IDX:** ONE with the engine's index trend (`indexMode` Auto, EGX30/EGX70, read without look-ahead as in Phase A)
  required **not Down** for BO, PB and TR signals alike. A skipped signal leaves the stock free (same rule as family U).
  It has no knobs. It is run as a fixed rule on the whole record **and** is a candidate in the walk-forward.
- **X-IDX-BO / X-IDX-PB / X-IDX-TR** (decomposition, information only, not candidates): the filter on one trigger at a time.
  X-IDX-PB is the same as the declared pillar variant "index trend on"; run it once and report it under both names.
- **Matched control:** skip the same share of ONE's signals per year at random, 20 seeds. X-IDX must beat it on net per trade
  and loss per trade in ≥ 18/20 seeds.

**Momentum settings in Phase B (fixing the ≤ 10 cap before any result):** the five fixed momentum variants (RSI only, MACD only,
Stoch only, RSI + MACD both required, momentum off), plus the **5 counting settings with the largest 2008–19 net-per-trade
difference** in `phase-a.md` §3. Report median win and the 0–2% share first for every momentum variant (skeptic H2).
**Family U, concretely:** U4 = P-IDX or C-CMF top quintile (at least half of the two); U5 = both. C-CMF's cut is the pre-2020
Q5 boundary from Phase A.

**Comparability (fixed now).** Two kinds of number exist and are never mixed in one table:
1. **Phase A per-signal numbers** (every signal simulated alone, no slot). They describe features. They are **not** comparable to
   ONE's book and are not shown beside Phase B rows.
2. **Phase B book numbers**: ONE, X-IDX, every Phase B variant and the walk-forward PICK, all from **one harness**: r6 fills, the
   same universe and cut (2026-12-16), one position per stock, BO/PB/TR priority, hidden PB/TR slots, `spansJump` excluded, the
   sized 10-slot book over the same 20 tie orders and the same shuffled-streak seeds. Only these are compared with each other.
Within Phase B there are two views, labelled as such: the **whole-record row per variant (hindsight)** and the **walk-forward
record** (each year picked from earlier years only). X-IDX appears in both. The user's comparison table puts ONE, X-IDX, the
walk-forward PICK and the best whole-record variant of each family side by side, in the two standard tables.

## Skeptic checks (on top of the skill checklist)
Independent re-run of Phase A tables; ONE parity 0 differ; the setup population is causal (pivots used only after their
confirmation bars; HTF read one closed bar back; index without look-ahead; confirmation group measured at the
confirming bar, not the touch); random-feature bands drawn with the same true-share; quintile cuts from pre-2020 only;
RSI / MACD defined exactly as the Pine (`ta.rsi`, `ta.macd`); synthetic random-walk sanity (no feature shows an edge on
shuffled prices beyond its random band); count of features examined (multiple-testing note).

## Process (Hermes kanban `egx-research`, parent chain on this worktree)
1. `egx-researcher` (Phase A only): `tools/backtest/r19-entry-points.mjs` (+ test, parity) →
   `2026-12-17-r19-phase-a.md`, `2026-12-17-r19-log.md`.
2. `egx-skeptic` → `2026-12-17-r19-phase-a-review.md`.
3. `egx-synth` → `2026-12-17-r19-phase-a-summary.md`.
No PR. Nothing goes to Pine or ThndrX this round. Phase B is a separate chain after the user's go-ahead.
