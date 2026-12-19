# Round 19 Phase B: skeptic review (egx-skeptic, t_f41b6054)

**Data these verdicts rest on:** in-sample only. EGX100 + OPEN extras, `--cut 2026-12-16`, r6 fills. EXAM was never loaded, and
neither the researcher nor I ran an EXAM entry point. Every year and stock has been seen in rounds 4–18, and X-IDX / U5 were chosen
after Phase A on the same data. Survivorship: today's listings.

Reviewed: protocol + Amendments 1–2, `2026-12-17-r19-log.md` (Phase B log), `2026-12-17-r19-phase-b.md`, `-wf.md`, `-results.md`,
`tools/backtest/r19-phase-b.mjs`, the engine diff `5449c18..7b61de0` and `docs/backtests/r19/phase-b/*`.
My scripts and outputs are in `docs/backtests/r19/skeptic-b/`:
- `r19b-skeptic.mjs` → `skeptic-b-a.md`, `skeptic-b-b.md`
- `r19b-json-check.mjs` → `json-check.md`
- `r19b-trunc-check.mjs` → `trunc-check.md`
- `rerun-hashes.md`
- `trunc-*/`

I edited no research code.

## Verdicts

| Model | Researcher | Skeptic | Why |
|---|---|---|---|
| PICK (walk-forward) | FAIL (7, 8, 10) | **FAIL — stands** | Misses re-derived independently. Its per-trade gain is entirely a fewer-trades effect: a matched random skip has a higher net/t (+5.45% vs +5.43%) and a higher WR (62.53% vs 62.08%). Its 2009–2019 U5 years also use a CMF cut fitted on data that includes those years (M1). |
| X-IDX (fixed rule) | FAIL (1, 3, 10) | **FAIL — stands, not PROMISING** | t is 0.63 against a bar of 3 and stays 0.24–1.14 at every neighbouring SMA/slope. Items 1/3 (CAGR, DD) flip with the SMA length, so they are noise. The reported +1.1 WR / +0.43 net/t gain over ONE is mostly what a random skip of the same share gives: the filter's own edge is about +0.1 WR, +0.09 net/t and −0.12 loss/t (M2). |

No verdict changes. There is no finalist, so nothing should go to CONFIRM, EXAM, Pine or ThndrX. Two report statements need
correction (M2, M3 below).

## Per-check verdicts

### 1. Independent re-run and byte-compare: PASS
- I re-ran `node tools/backtest/r19-phase-b.mjs --data … --extra … --cut 2026-12-16 --step all --outdir <mine>` (3 min). All four
  outputs are byte-identical to the committed ones (`rerun-hashes.md`): `phase-b-raw.md` 45e0f827…, `x-idx-raw.md` 261c4850…,
  `wf-raw.md` 0fe2787d…, `phase-b.json` 276a4a78….
- Own code (`r19b-json-check.mjs`), recomputed from `phase-b.json`:
  - the per-year selection gives **0 mismatches**, with the same 19 picks (2008 ONE, U5 13 years, X-IDX 2016–18 and 2020–21);
  - the gate gives the same misses: PICK g7, g8, g10 and X-IDX g1, g3, g10;
  - t from the stored per-year d: PICK 1.169, X-IDX 0.627;
  - every figure in the `results.md` gate table matches.
- X-IDX paired t from rows with my own per-year code: **0.627** (mean d +0.230 pts, sd 1.600). It beats ONE in 10/19 years, and the
  loss-side t is 1.357. Both match the report.

### 2. Parity: PASS
- Base vs ONE: 4,764 = 4,764 trades, 0 differ, base signal arrays 0 differ (`parity.md`, reproduced inside my re-run).
- **X-IDX with the filter forced true** (`skeptic-b-a.md` A1): the same code path (the engine's `requireIndexTrend`, plus the
  `indexRegime` BO filter) fed a fake, always-rising EGX30/EGX70. Result: signal bars 0 differ, trades 4,764 vs 4,764, **0 differ**.
  The filter's wiring is clean.

### 3. Index read without look-ahead: PASS
- Code: `ict-engine.mjs:388-396` `mergeIndex` and `r19-entry-points.mjs:89` take the last index bar dated ≤ the stock bar. The SMA50
  and the slope SMA[j − 10] use index bars ≤ j. An EGX index's close for a day is known at that day's close, and the entry is the
  next open.
- An independent regime implementation (own SMA, binary-search date merge, the engine's EGX30/EGX70 Auto rule) against
  `indexRegime`: 712,478 bars, **0 differ** (A2).
- Perturbation (A3): I scrambled every index bar dated after D. Regime and X-IDX signal arrays at stock bars dated ≤ D:
  - D 2013-12-31: 0 / 0 differ over 236,327 bars;
  - D 2019-12-31: 0 / 0 differ over 443,921 bars.
- Truncation (`--cut 2013-12-31` and `--cut 2019-12-31`, full `--step all`; `trunc-check.md`): the picks for every year ≤ the cut
  are identical, and so are all training-window stats (0 rows differ).
- **Caveat → M1:** the truncation test cannot see the C-CMF cut (0.199), because it is read from `phase-a.json`, which was computed
  on the full record.

### 4. X-IDX data snooping, control and t bar: PASS, with one low note
- X-IDX is in `CANDS` (`r19-phase-b.mjs:100`, role `cand`). The count is 30 fixed + 6 combos = 36; with the 197 Phase A tests that
  is 233 > 100, so the bar is t ≥ 3 (`r19-phase-b.mjs:54`, `wf-raw.md`).
- The control skips ONE's signals at random with a per-signal-year share, over 20 seeds (`rowsFactory.ctlRows`). Beats on net/t AND
  loss/t: 18/20 (reproduced); over seeds 1–70 it is 66/70 (94%) (A5).
- **L1, low: the matching is approximate, and it flatters the variants.**
  - X-IDX controls take 3,945–4,012 trades vs X-IDX's 3,883 (+1.6…+3.3%), with a per-year gap of up to 20 trades.
  - The PICK record's controls take 2,410–2,481 vs 2,210 (+9…+12%).
  - More trades means slightly weaker controls here (fewer trades raise per-trade numbers in this book), so the mismatch favours the
    variants. PICK still loses to its control and X-IDX's 18/20 holds over 70 seeds, so no verdict moves.

### 5. PB variants re-run the hidden PB slot; skip semantics: PASS
- Every PB-family and U/X variant re-runs `runEngine` with its config (`variantSig`, `r19-phase-b.mjs:151-158`), so the hidden PB/TR
  slots follow the variant.
- Evidence (A4): variant PB signal bars **outside ONE's PB open set**. A pure filter of ONE's PB trades would give 0 here:
  - P-IDX / X-IDX: 144
  - PT-MS4: 820
  - M-OFF: 549
  - U5: 576
- Skip semantics: a rejected signal is `null` in the signal array, and a rejected BO falls through to PB, then TR, on the same bar
  (`sigArray`, `:144`). The stock stays free, as declared in the log.

### 6. Comparability: PASS
- `results.md` and the comparison tables hold only Phase B book numbers from one harness: `metricsB` over `simStock18`, the same
  universe and cut, 20 tie orders and the r14 streak seeds.
- `phase-b.md` §4 mentions Phase A in prose only and puts no Phase A number beside a Phase B row.

### 7. Momentum and win size: PASS
- All 14 M rows (`json-check.md`):
  - mW +11.14…+11.33% vs ONE +11.20%;
  - 0–2% share 3.47–3.57% vs 3.51%;
  - Δnet/t −0.031…+0.068.
- No momentum "win" exists to flag as re-timing. None was picked in the walk-forward.
- Win size of X-IDX and PICK:
  - mW +11.18% / +11.80%, 0–2% share 3.6% / 2.9% (ONE 3.5%);
  - no scratch-win trap;
  - in absolute terms, mW is still below |mL| (X-IDX +11.18 vs −13.43; PICK +11.80 vs −13.72), the same as ONE.

### 8. Fewer-trades effects: one correction (M2)
- In this book, a random skip of ONE's signals raises per-trade numbers by itself: a skipped signal frees the stock for a later
  one, and the per-year matching also removes bad years' trades.

| Code | Trades | WR | mW | net/t | loss/t |
|---|---|---|---|---|---|
| **ONE** | **4,268** | **61.88%** | **+11.20%** | **+5.03%** | **−5.36%** |
| X-IDX | 3,883 | 62.99% | +11.18% | +5.46% | −5.09% |
| X-ctl | ≈3,980 | 62.88% | +11.30% | +5.37% | −5.21% |
| PICK | 2,210 | 62.08% | +11.80% | +5.43% | −5.33% |
| P-ctl | ≈2,450 | 62.53% | — | +5.45% | −5.42% |

Legend: X-ctl / P-ctl = the mean of 20 matched random-skip seeds for X-IDX and PICK (`json-check.md`, `x-idx-raw.md`).

- **X-IDX:** of its +1.11 WR pts over ONE, +1.00 is what the control gets, as is +0.34 of its +0.43 net/t. Its own edge over random
  skipping is +0.11 WR, +0.09 net/t and −0.12 loss/t. Its median win is below the control's (11.18 vs 11.30). The loss-side edge is
  the most consistent part (control loss/t beaten 20/20).
- **PICK:** below its control on net/t (9/20 beaten) and on WR. Its whole gain over ONE is the fewer-trades effect.

### 9. Plateau, double costs, periods, 2008, selection: PASS, with notes
- **X-IDX "has no knobs", but its regime does:** SMA 50 and slope 10. Neighbours (`skeptic-b-b.md`):

| Code | T | WR | net/t | loss/t | STK | CAGR | DD | ctl | t |
|---|---|---|---|---|---|---|---|---|---|
| **ONE** | **4,268** | **61.88%** | **+5.03%** | **−5.36%** | **17.9** | **13.18%** | **−35.7%** | — | — |
| S50/10 | 3,883 | 62.99% | +5.46% | −5.09% | 16.6 | 12.74% | −43.0% | 18/20 | 0.63 |
| S40/10 | 3,934 | 62.48% | +5.35% | −5.16% | 15.0 | 13.13% | −39.0% | 18/20 | 0.24 |
| S60/10 | 3,845 | 63.30% | +5.55% | −5.05% | 17.0 | 14.34% | −34.9% | 20/20 | 1.14 |
| S50/5 | 3,870 | 63.00% | +5.50% | −5.06% | 14.2 | 13.27% | −38.6% | 19/20 | 0.81 |
| S50/15 | 3,899 | 62.94% | +5.44% | −5.10% | 17.6 | 12.98% | −43.0% | 14/20 | 0.63 |

Legend: S<len>/<slope> = X-IDX with the index SMA length / slope lookback (S50/10 = as run). ctl = beats its own 20-seed matched
control on net/t AND loss/t. t = paired over 19 years.

  - The per-trade lines are a plateau: WR, loss/t and net/t are better than ONE at every neighbour.
  - The sized-book items are not: CAGR runs 12.7–14.3% and DD −34.9…−43.0%. SMA60 would pass items 1 and 3.
  - So X-IDX's g1/g3 misses are tie-order/slot noise, not a structural cost. **But t stays 0.24–1.14 everywhere**, far under 3.
  - The FAIL rests on item 10, and it is robust. PROMISING needs t ≥ 2.5 as well, so it is not PROMISING at any neighbour.
- **U5 CMF cut never varied** (its declared "neighbour" U4 is OR-vs-AND, not a parameter step). At 0.15 / 0.17 / 0.23 / 0.25:
  - t 0.88 / 2.07 / 1.95 / 1.28 vs 2.57 at 0.199;
  - controls 16–20/20;
  - DD −15.7…−24.5%.

  The per-trade improvement holds, but 0.199 sits at the peak of t. A cut chosen on the same data sits at its best t, as expected.
- Double costs (`json-check.md`), CAGR / net/t / DD:

| Code | CAGR | net/t | DD |
|---|---|---|---|
| **ONE** | **9.83%** | **+4.37%** | **−40.4%** |
| PICK | 10.88% | +4.76% | −32.7% |
| X-IDX | 9.78% | +4.79% | −48.7% |

  These are reported, not gated, as declared. Neither verdict changes.
- Periods (signal date):

| Code | WR <2020 | WR 2020+ | loss/t <2020 | loss/t 2020+ |
|---|---|---|---|---|
| **ONE** | **56.0%** | **66.6%** | **−6.16%** | **−4.71%** |
| PICK | 57.5% | 65.6% | −5.82% | −4.96% |
| X-IDX | 57.5% | 67.0% | −5.76% | −4.59% |

  PICK loses both 2020+ lines (item 7, confirmed). X-IDX keeps both periods.
- 2008: forced ONE, and asserted (`wfPicks19`, `:228`). The rule would have picked C[P-IDX+M-RSI14-55].
- Selection applied literally: 0 mismatches (check 1).

## Issues

| # | Sev | Issue | Evidence | Effect |
|---|---|---|---|---|
| M1 | medium | **The PICK is not a clean walk-forward.** U5's CMF cut 0.199 is Phase A's pre-2020 Q5 boundary, fitted on signals of 2008–2019 (`load19`, `r19-phase-b.mjs:310`). U5 is the pick in 2009–2015 and 2019, so those test years use a threshold that saw them. Both U5 and X-IDX were also shaped after Phase A saw 2020+. The truncation test passes only because the cut is loaded from `phase-a.json`. | `r19-phase-b.mjs:306-312`; `trunc-check.md`; U5 cut plateau above | It biases PICK upward, and PICK still fails, so the FAIL stands. The report should not call the PICK record "out-of-sample in the walk-forward sense" without this caveat (`results.md` line 57). |
| M2 | medium | **X-IDX's headline gain vs ONE is mostly a fewer-trades effect.** `results.md` "What it means" #2 credits the filter with +1.1 WR, +0.43 net/t and −0.27 loss/t. A matched random skip gets +1.0 WR, +0.34 net/t and −0.15 loss/t of that. The filter's own edge is about +0.1 WR, +0.09 net/t and −0.12 loss/t, with mW below the control. | check 8 table; `x-idx-raw.md` control lines | Wording only; the verdict is unchanged. Restate it as "beats a random skip 18/20 by a small margin (+0.09 net/t, −0.12 loss/t); most of its gain over ONE is what skipping the same share at random gives". |
| M3 | low | "Items 1 and 3 fail" for X-IDX reads as a structural cost (`results.md` #2: "it costs the sized book"). At SMA60 the same rule passes 1 and 3. The sized CAGR/DD of a 3,900-trade book moves several points with the index lookback. | plateau table | Wording only. The binding miss is t. |
| L1 | low | Matched controls take more trades than the variant: X-IDX +1.6…3.3%, PICK +9…12%. | A5, `json-check.md` | It favours the variants, and no verdict moves. Tighten the calibration (iterate the rescale) in a later round. |
| L2 | low | P-RNG is a no-op: 4,268 identical trades, +7 PB signal bars that never reach a free slot. It counts as 1 of 36 candidates and "qualifies" in all 19 windows by tie. | `phase-b-raw.md:255`, log run table | It can't win a pick (strict > on net/t), but it inflates "qualifying" counts. |
| L3 | low | The combo cap (6) was spent in the 2008–2012 windows, including the forced 2008 year. 23 later qualifying combos were "not built". | `wf-raw.md` candidates line | Declared before results, so it is legitimate. It means later years never saw combos. |
| L4 | low | The synthetic check keeps the real index, so X-IDX's 13/20 on noise is expected (it still times the real market). The synthetic test clears the stock-level code, not the index read. Checks 2–3 above clear the index read. | `synthetic.md` | none |

## What stands, plainly
- Phase B is reproducible to the byte, ONE parity is exact, and the index filter is causal (0 differ under forced-true,
  re-implementation and future-perturbation tests).
- **PICK: FAIL.** Its gain over ONE is what random skipping gives (control net/t +5.45% vs +5.43%), and it loses 2020+ WR and
  loss/t.
- **X-IDX: FAIL, not PROMISING.** Its edge over a matched random skip is real but small (+0.09 net/t, −0.12 loss/t; 18/20, 66/70).
  It holds at every neighbouring SMA/slope, but it is positive in only 10 of 19 years (t 0.63, 0.24–1.14 at neighbours, bar 3). The
  sized-book misses are lookback noise. It stays what round 14 found: a small, inconsistent per-trade improvement, not a model
  change.
- RSI / MACD / Stoch / volume / points: inside ONE's book they move net/t by ≤ 0.07 pts, with win size unchanged. That conclusion
  stands.
