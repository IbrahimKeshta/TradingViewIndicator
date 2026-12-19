# Round 19 Phase A — skeptic review (egx-skeptic)

Reviewed: `2026-12-17-r19-phase-a.md`, `2026-12-17-r19-log.md`, `docs/backtests/r19/*`, `tools/backtest/r19-entry-points.mjs`
(+ test) and the `ict-engine.mjs` change (commits `cb26453`, `3d3e729`, `9216fa4`) against the protocol
`2026-12-17-r19-entry-points-protocol.md` (`1a37700` + Amendment 1 `5a99187`).
My scripts and raw output: `docs/backtests/r19/skeptic/` (`r19-skeptic.mjs` → `r19-skeptic.md`; `r19-skeptic-syn.mjs` →
`syn-<seed>.md`). Research code was not edited. EXAM was never loaded (`load18` = EGX100 + `splitExtra(...).open`).

**Data these verdicts rest on:** in-sample, 2008–2026, data cut 2026-12-16, EGX100 + 80 OPEN extras with bars. Every set has been
seen, so nothing here is validated. The forward log is the only clean test. Survivorship: the universe is today's listings.

## Bottom line

- **The researcher's numbers reproduce exactly.** Phase A and synthetic re-runs match byte for byte (md and json). ONE matches
  trade for trade (0 differ). My own A3 recomputation of all 197 tests gives the same 20 verdicts.
- **The feature code is causal.** In a real-data truncation test on 96 item bars, 0 values differ. RSI, MACD and Stoch match my
  own Pine-semantics code on all 24,424 items.
- **Two verdicts change:**
  1. **P-CONF does not count (high).** Its A3 split is built from prices after the touch. It counts on shuffled prices in 4 of
     4 seed sets. The decision-relevant comparison fails A3 rule 1.
  2. **The momentum family, PT-MOM and P-TREND count only as market-timing proxies (high).** Compared within the same calendar
     month, they turn **negative in both periods**. Their true side also has a median win about 2 pts **smaller**, with more
     0–2% wins. The report's line "momentum at the touch is the one indicator family that holds" does not stand.
- **What survives the dependence checks:** P-IDX on U pooled and U PB (it passes even a calendar-month null); PB P-HTF and
  TR P-AVWAP, both source-specific and information only; C-CMF on U pooled, which is weak. P-DISP is marginal.
- **Volume:** no volume code counts. That verdict stands.

## Per-check verdicts

| # | Check | Verdict | Evidence |
|---|---|---|---|
| 1 | Independent re-run, byte-compare | **PASS** | `diff`/`cmp` of my re-run vs committed `phase-a-raw.md`, `phase-a.json`, `synthetic.md`, `synthetic.json` (run-time line excluded): all identical. Own recomputation: 197 tests, 0 numeric mismatches except one random band (L2), 0 verdict mismatches (`r19-skeptic.md` §Checks 1/5) |
| 2 | Parity / engine defaults | **PASS** | The run asserts ONE parity: 4,764 vs 4,764, **0 differ**; record 4,268, WR 61.88%, net +21,479% = r18 published. `git diff cb26453~1 cb26453 -- ict-engine.mjs`: only a `relaxRange` flag (default `false`, gate expression identical when false) plus a `TA` export. `node --test ict-engine.test.mjs r19-entry-points.test.mjs`: 24/24 pass. Full suite: 431 pass, 1 fail (`sof/verdict-test.mjs`: `TypeError … reading 'startsWith'` on a null data path; it imports only the EGX lists from ict-engine, so it is unrelated) |
| 3 | Causality | **PASS** | Real-data truncation test: `stockState` re-run on `bars[0..i]`, with index bars dated ≤ bar i, on 96 item bars of 8 stocks (PHAR, COMI, MBSC, ETEL, IRAX, AALR, EASB, MCRO). Every F(i) key, P-DISP and the engine state (touch, riskOk, trend, inRange, score, zone) matched: **0 differences**. HTF reads `calc[map[i]−1]` (the last closed week, `htf.mjs:87`). The index uses the last index bar dated ≤ the bar (`ict-engine.mjs:382`), which is known at the signal close. P-CONF true side: all 6,883 trades open at a bullish confirming bar c with i < c ≤ i+3. **But the P-CONF *split* is not causal (H1)** |
| 4 | Random bands, quintile cuts | **PASS as declared; the band is fragile (M1)** | Coin share = P1 true share, 20 seeds, rng(190000+1000s+k): reproduced. My own cuts (trades closed before 2020) reproduce every C-* test exactly. With 200 seeds instead of 20, 4 of the 13 S counts drop out (P-DISP, M-RSI9-45, M-RSI14-50, M-RSI21-50) and M-RSI9-50 enters |
| 5 | A3 literal | **PASS** | All 20 counting tests hold every leg: same sign in both periods for dNet and dEarly, P1 outside the band on both, min side ≥ 100 (smallest: U TR P-AVWAP, 120). Every one is coherent (dNet > 0 with dEarly < 0). No feature that misses a leg is called "counts". Two prose claims overreach (H2 momentum, M2 score) |
| 6 | RSI / MACD as Pine; 4-way | **PASS** | Own Wilder RSI (SMA-seeded rma) and MACD with both EMA seeds (first value / SMA): **0 flag mismatches** over 24,424 items × 9 RSI settings, MACD(12,26,9), MACD(8,17,9) and Stoch; max RSI difference 4e-14. 4-way and disagreement rates (14.8% S; U 10.3%, BO 6.0%, PB 6.3%, TR 26.3%) come from the byte-identical re-run |
| 7 | Synthetic sanity | **Literal FAIL, explained: no look-ahead** | With seeds 9500/9700 I reproduce the researcher's 7 of 197 counts exactly. New seeds: 29500 → 12, 39500 → 8, 49500 → 4 (mean 7.75). **P-CONF (+) counts in all 4 runs** (built from later prices, H1). Nothing else recurs with one sign except the CMF family, which counts *negatively* 4 times. The rest scatter at about 3.4% per test, the rule's chance rate (check 8) |
| 8 | Multiple testing | see below | 197 A3 tests on real data plus 25 quintile tables and the information tables |
| 9 | A4 literal | **PASS with two corrections** | P-CONF out (H1); M-MACD(12,26,9) should be listed (L1). Volume none and U family P-IDX + C-CMF stand |

## Issues

| ID | Sev | Issue | Evidence | Consequence |
|---|---|---|---|---|
| H1 | high | **P-CONF's count is hindsight.** The false side = touches whose next 3 bars failed (close below the zone) or never printed a bullish candle, so the split uses bars after the touch. | (1) It counts on shuffled prices in 4/4 seed sets (`syn-*.md`). (2) The decision-relevant comparison, "wait and enter at the confirming bar" vs "enter every touch": dNet +2.15 / **+0.02**, dEarly −1.10 / **+0.19**. dEarly flips sign, so A3 rule 1 fails. (3) The same confirmed setups entered at the confirming bar vs at the touch: +3.19% vs +2.55% (P1), **+5.93% vs +7.33% (P2)**. Waiting costs money after 2020 (`r19-skeptic.md` §P-CONF) | P-CONF **does not count**. Remove it from the A4 "keep" list. Phase B still runs "Require Confirmation on" as one of its 6 declared pillar variants, so the variant list does not change |
| H2 | high | **The momentum family (8 RSI/MACD settings), PT-MOM and P-TREND only time the market.** | Within-month stratified dNet (true vs false setups of the same calendar month) is **negative in both periods** for every one: PT-MOM −0.84 / −1.12, M-RSI14-50 −1.48 / −0.88, M-MACD −0.73 / −1.39, P-TREND −0.80 / −0.36. dEarly turns positive. Under a calendar-month coin null, none counts (chance pass rate of a random month-level feature 17–26%). Win size, true vs false: median win PT-MOM +11.36 vs **+13.52**, RSI14-50 +11.55 vs +13.43, MACD +11.33 vs +13.43; 0–2% wins 2.8–3.0% vs 1.6–2.2%. Phi among the 8 settings and PT-MOM: 0.36–0.85 | They count under literal A3; that stands. But they are **not stock-level entry evidence**, they are one fact, and they move win size the wrong way for the user's goals (smaller median win, more scratch wins). In Phase B a momentum variant that "wins" will mostly be re-timing the market, which P-IDX does directly. Judge such variants on median win and the 0–2% share first |
| M1 | med | The per-setup iid coin band ignores clustering (consecutive touches of one zone, stocks moving together) and is unstable at 20 draws. | 200 iid seeds: P-DISP, M-RSI9-45, M-RSI14-50, M-RSI21-50 no longer count. A stock-month coin keeps roughly the same set. A **calendar-month** coin judged by the literal A3 rule passes in **13–26%** of draws on S / U pooled (`r19-skeptic.md` §Check 4) | Verdicts stand (the protocol fixes 20 iid seeds). Edge-of-band counts are fragile, and anything correlated with the month's market direction is over-credited. Phase B's walk-forward plus a matched random-skip control is the right guard; keep it |
| M2 | med | The report says "a higher score goes with better BO and TR trades". | BO score ≥ 5 vs ≤ 4: dEarly **−4.08 / +3.57** (flips), dNet +1.32 / +0.33, within-month −0.21 / +0.86. TR holds in both periods, raw and within-month (+0.57 / +1.89). **PB: worse in both periods** (−0.94 / −0.53; within-month −0.83 / −0.71), so the score is anti-predictive on the only trigger it gates today (`r19-skeptic.md` §Today's score) | Rewrite as: TR yes, BO not consistent, PB the wrong way. U1–U3 can still run as declared; expect gains from TR at most |
| M3 | med | C-CMF (U family) is weak. | It survives the stock-month null, source stratification (+1.33 / **+0.44**) and within-month (+0.61 / +0.70). But the CMF family counts on shuffled prices in 4 of 4 seed sets (all negative sign). The true side's median loss is 1 pt worse (−14.10 vs −13.08). It is a Q5-vs-Q1 cut, so as a gate it needs a threshold | It stays on the U shortlist literally. Treat as the weakest candidate |
| L1 | low | A4 lists "RSI / MACD settings that count" with M-RSI14-50 (today's default) but omits M-MACD(12,26,9), which also counts. | `shortlist()` filters to `M-RSI*` and `M-MACD8` only (`r19-entry-points.mjs:373`) | List M-MACD too. No variant changes, because "MACD only" already uses it |
| L2 | low | P-CONF's random band assigns a P1/P2 period by the confirming-bar date; the coin itself is drawn per touch. | My band, which uses the touch-date period: [−1.36, +1.22] vs [−0.93, +1.29] | No verdict change; moot after H1 |
| L3 | low | The researcher's causality test runs on synthetic fixtures (4 bars) and does not cover P-DISP. | My real-data truncation test covers both: 0 differences | No defect |

## Multiple-testing note (check 8)

- **Tests:** 197 A3 tests (41 on S; 39 each on U pooled, BO, PB and TR). On top: 25 quintile tables, 4-way, score buckets and the
  P-CONF decomposition. The settings examined are 7 pillars, 6 points, 9 RSI settings, 2 MACD, Stoch, D-RvM, 10 volume codes and
  5 continuous.
- **Chance counts at that size, under the literal rule:**

  | Null | Pass rate per test | Expected false counts of 197 |
  |---|---|---|
  | Random coin per setup | 1.9% | 3.7 |
  | Random coin per stock-month | 2.7% | 5.2 |
  | Shuffled prices, 4 seed sets (excluding P-CONF) | 3.4% | 6.75 (runs gave 4, 7, 8, 12) |
  | Coin per calendar month (S / U pooled tests) | 13–26% | — |

- **Real data:** 20 counts. Remove P-CONF (H1). The momentum cluster (8 settings + PT-MOM + P-TREND) is one market-timing fact
  (H2). The independent facts left are P-IDX (S, U pooled, PB, TR), P-DISP, C-CMF, C-RSI (source-specific), PB P-HTF and
  TR P-AVWAP: about 7. Against an expected 4–7 false counts, only results that also pass the dependence checks deserve weight.

## Final list: features that count (after this review)

| Feature | Literal A3 | After skeptic checks | Win size (true vs false, whole record) |
|---|---|---|---|
| P-IDX, U pooled | counts (+) | **robust**: passes the 200-seed, stock-month and calendar-month nulls | med win +11.63 vs +11.05; med loss −14.25 vs −15.24; 0–2% 3.0 vs 3.2% ✓ |
| P-IDX, U PB | counts (+) | **robust**: passes all three nulls | med loss −14.01 vs −15.20 ✓ |
| P-IDX, S / U TR | counts (+) | fails the calendar-month null (chance 21% / 17%); same fact as the row above | S: med win +11.72 vs +12.00, med loss −14.43 vs −15.29 |
| P-HTF, U PB | counts (+) | holds: 200-seed, stock-month, within-month (+3.94 / +2.57). Source-specific, information only (no A4 slot); does not count on S | med win +11.54 vs +11.31; med loss −14.63 vs −13.35 ✗ |
| P-AVWAP, U TR | counts (+) | holds: 200-seed, stock-month, within-month (+2.01 / +4.66). Source-specific, information only | med win +10.75 vs +8.29 ✓ |
| C-CMF, U pooled | counts (+) | weak (M3) | med win +12.45 vs +11.05; med loss −14.10 vs −13.08 ✗ |
| P-DISP, S | counts (+) | marginal: within-month holds (+0.70 / +0.35), but out at 200 seeds and counts on one shuffled seed set | med win +12.18 vs +11.22; med loss −14.89 vs −14.28 |
| P-TREND, PT-MOM, M-RSI ×6, M-MACD, M-MACD8 (S) | counts (+) | **market-timing proxies** (H2): reversed within the month | median win about 2 pts lower, more 0–2% wins ✗ |
| C-RSI, U pooled | counts (+) | source-specific (BO / TR reversed): not a unified-gate candidate (as the researcher said) | — |
| P-CONF, S | counts (+) | **does not count** (H1, hindsight) | — |
| All 10 volume codes, Stoch, D-RvM, other points | do not count | unchanged | — |

**A4 shortlist, corrected (literal rule, P-CONF removed, M-MACD listed):**
- Volume: none.
- Momentum: RSI only, MACD only, Stoch only (always). Counting settings: M-RSI9-45, M-RSI9-55, M-RSI14-50, M-RSI14-55, M-RSI21-50,
  M-RSI21-55, M-MACD, M-MACD8, each flagged H2.
- Pillars / points (keep): P-TREND, P-IDX, P-DISP, PT-MOM.
- U family: P-IDX, C-CMF.

## Notes for Phase B (no rule changes; for the coordinator and the user)

- P-IDX is the only feature that holds in every check. Round 14's regime gate failed its walk-forward, and P-IDX is close to it,
  so a P-IDX variant needs the matched random-skip control.
- Judge every momentum variant on median win and the 0–2% share before WR. The Phase A data say it buys WR with smaller wins.
- Today's score is anti-predictive on PB. Family U (U1–U3) can help TR at most.

## Commands

```
export PATH="/c/Users/PC/AppData/Roaming/fnm/aliases/default:$PATH"
A="--data G:/tradingViewIndicator/data/egx-div --extra G:/tradingViewIndicator/data/egx-div-extra --cut 2026-12-16"
node tools/backtest/r19-entry-points.mjs $A --step phasea --out <s>/pa.md --json <s>/pa.json      # → identical to committed
node tools/backtest/r19-entry-points.mjs $A --step synthetic --out <s>/syn.md --json <s>/syn.json # → identical to committed
node docs/backtests/r19/skeptic/r19-skeptic.mjs $A --out docs/backtests/r19/skeptic/r19-skeptic.md               (43 s)
node docs/backtests/r19/skeptic/r19-skeptic-syn.mjs $A --s1 {9500,29500,39500,49500} --s2 {9700,29700,39700,49700} --out docs/backtests/r19/skeptic/syn-<s1>.md
node --test tools/backtest/ict-engine.test.mjs tools/backtest/r19-entry-points.test.mjs    # 24/24
node --test tools/thndrx/ tools/backtest/ tools/release/                                   # 431 pass, 1 pre-existing fail
```
