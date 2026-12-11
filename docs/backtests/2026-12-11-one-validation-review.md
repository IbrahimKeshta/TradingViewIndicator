# Skeptic review of the ONE validation (2026-12-11)

Reviews `docs/backtests/2026-12-11-one-validation.md` and `tools/backtest/one-validate.mjs` at commit `ffe08b9` (branch `research/one-validation`). Nothing in the model, Pine or ThndrX was changed. Data: `G:/tradingViewIndicator/data/egx-div` (to 2026-12-10) and `data/egx-div-extra`.

How this was checked:
- the script was re-run (`--test verify,baseline,extra,fills` and `--test random --seeds 20`);
- an **independent simulator**, written from the model description rather than copied from `simOne`, was run alongside it;
- leakage probes were added: re-running on data cut at a date, a causal liquidity filter, fresh random seeds, a year-matched random control, gap/limit-down counts and Monte Carlo ties.

The probe scripts live outside the repo, in the Hermes scratch folder (`onerev/review.mjs`, `endart.mjs`, `jumps.mjs`). Their outputs are quoted below.

## Summary

| Check | Result | Severity |
|---|---|---|
| 0. Baseline reproduction | OK. The independent simulator gives 3,637 / 63.7% / PF 2.28 / net +22,241 / loss −17,367 / streak 11, with 0 trades differing from `simOne` | — |
| 1. Look-ahead in the simulator | OK. A data-cut re-run gives identical past trades, apart from one inherited end-of-data artifact | low |
| 1b. Same-bar ordering, target fills | OK. Same-bar cases are resolved pessimistically (stop first) | — |
| 2. Random benchmark fairness and robustness | The FAIL is robust. ISSUE with the interpretation: the entries' edge over random is stock-year allocation, not bar timing (BO included) | med |
| 3. Walk-forward | The mechanics are leak-free. ISSUE: the PASS validates the selection method and its pick (2/3.5/30/90, a grid corner), not the shipped 3/3/20/120 | med |
| 4. Extra stocks | ISSUE: the liquidity filter uses today's turnover (look-ahead). A causal filter still PASSES | low |
| 5. Stop on close vs gaps and limit-down | OK. Gap losses are in the numbers; limit-down lock does not hide loss | — |
| 6. Arithmetic and labels | All numbers re-derived. Two small wording issues (Monte Carlo ties; the "holds out of sample" headline) | low |
| 7. Re-runs | Baseline, T1 (20 report seeds + 50 fresh seeds), T4 and T5 match exactly | — |

**No verdict changes.** T1 stays FAIL, and the check below makes it stronger. T2, T3, T4 and T5 stay PASS. T2 needs a scope correction: it does not validate the shipped default.

## 0 / 7. Re-runs (exact match)

- `one-validate.mjs --test verify,baseline,extra,fills` printed the following, each identical to the report:
  - `simOne ... vs runBo(ONE_CFG): 3637 vs 3637 ... identical`
  - baseline `3,637 | 2,318 | 1,319 | 63.7% | 2.28 | … | -17,367% | +22,241% | 11 | -828%`
  - extra liquid `4,143 / 65.6% / 2.60`, 119/124 (96.0%)
  - combined fills `3,595 / 61.7% / 2.06`
  - slip 63.4 / 2.18; tgtBuf 62.6 / 2.23; nextOpen 63.1 / 2.18
- `--test random --seeds 20` (seeds 1–20 of the report's 200):

  | Entries | ΔWR (pts) | ΔPF |
  |---|---|---|
  | ONE | +3.9 | +0.51 |
  | BO only | +6.3 | +0.94 |
  | PB only | +2.0 | +0.17 |
  | TR only | +1.8 | +0.17 |

  This is within seed noise of the report's +3.8 / +0.50, +6.4 / +0.93, +2.0 / +0.17 and +1.5 / +0.12.
- Independent simulator (`review.mjs indep`): `3637 / 63.7% / PF 2.28 / net 22241 / loss -17367 / streak 11; diff vs simOne: 0 0`.
- `node --test tools/backtest/one-validate.test.mjs`: 9/9 pass.
- Re-derived from the run:
  - Stops are 1,208 of 1,319 losers (91.6%), average −13.92%, total −16,820.
  - Without the top 5% of winners, PF is 1.711.
  - The negative years are 2008 (−33), 2011 (−125), 2015 (−296) and 2019 (−403).

## 1. Look-ahead / leakage in the simulator: OK (low: inherited end-of-data artifact)

- **Series.** Everything is causal:
  - `atr14` is an SMA of true range up to bar i (`bo-model.mjs:31-35`), and `sma`/`highest` are trailing (`one-validate.mjs:85-86`, `bo-model.mjs:20-21`).
  - The BO test uses `hi[k-1]` and `hi[k-2]` (`one-validate.mjs:106`), and eligibility uses `atr[i]` and `vol20[i-1]` (`:136`).
  - The EGX30 alignment takes the last index close on or before the date (`bo-model.mjs:42`).
- **Empirical causality test.** The data were cut at 2012-06-30 and 2019-12-31, everything was rebuilt (ICT engine included), and the trades closed by the cut were compared with the full run:
  ```
  CUT 2012-06-30 3/3/20/120: full-run closed<=cut 850, truncated run 851; only full 0, only trunc 1
  CUT 2019-12-31 3/3/20/120: full-run closed<=cut 1920, truncated run 1921; only full 0, only trunc 1
  CUT 2019-12-31 2/3.5/30/90: full-run closed<=cut 1937, truncated run 1939; only full 0, only trunc 2
  ```
  No past trade changes when future bars are removed, so the series, the ICT signals and the jump exclusion are leak-free.
- **The extra trades in the cut runs are an end-of-data artifact.** When `exitAt` returns `null` (position still open at the last bar), `busyUntil` is not set (`one-validate.mjs:144`, the same as `runBo` at `bo-model.mjs:156`). A later signal on the same stock can then open while the real position is still on. Example: `MPCI 2019-11-11->2019-12-26 +5.8% (open pos since 2019-09-18)`. In the published 2026-12-10 run this affects **0 trades** (`endart.mjs`: "cut null: … 0"), so no number changes. It matters only if the script is reused on cut data. Severity: low, and it is inherited from `runBo`.
- **Next-open variant** (`:140-143`): entry `O[i+1]`, stop and target re-anchored on it, and the exit scan starts at i+1, whose close and high both come after that open. Correct. The 4-bar trail delay is still counted from the signal bar; that is documented and minor.
- **Same bar, target vs stop** (`:126-127`): the close stop is tested before the intraday-high target, so a bar with high ≥ target and close ≤ stop counts as a full stop. That is pessimistic, and it happened **once** in 3,637 trades.
- **Target fills on a gap open.** 247 target bars opened above the target and are still filled at the target, which is conservative. The intraday-high fill itself is optimistic; Test 5(b) prices that at −1.1 WR points.

## 2. Random benchmark: the FAIL is robust; ISSUE (med) with the interpretation

- **Fairness.** The random entries match the signals on several counts:
  - same eligibility and the same simulator (`mode: 'random'` passes through the same `exitAt`);
  - per-stock density q taken from the signal run (`:222`);
  - median trade count 3,459 vs 3,637.

  There is no selection leaking into random. The only per-stock information is the signal's trade count, which gives random the same stock mix. That is fair.
- **Robustness.** Fifty *fresh* seeds (5001–5050, a different seed formula):
  ```
  RAND fresh 50 seeds: WR median 59.90 min 58.72 max 61.72 sd 0.64; PF median 1.77; dWR 3.83, dPF 0.51
  ```
  A PASS would need a random median ≤ 58.7%, which is below the *minimum* of 50 seeds. The FAIL is not borderline: it is 1.2 WR points short, about 2 standard deviations of a single seed and many standard errors of a 200-seed median.
- **Interpretation (ISSUE, med).** A year-matched control: random entries with q set per **stock-year** from the signal's density in that stock-year, everything else the same. Because q is fixed per stock-year, this control knows in hindsight which years the signal was active, so it is an upper bound for random, not a tradable rule. Over 30 seeds:

  | Entries | Actual WR / PF | Random WR median [range] | Random PF median [range] | ΔWR | ΔPF |
  |---|---|---|---|---|---|
  | ONE | 63.7 / 2.28 | 65.35 [64.2–66.9] | 2.36 [2.19–2.50] | −1.6 | −0.08 |
  | BO | 66.5 / 2.71 | 68.5 [66.8–69.9] | 2.82 [2.55–3.03] | −2.1 | −0.11 |
  | PB | 61.9 / 1.94 | 64.6 | 2.23 | −2.7 | −0.29 |
  | TR | 61.7 / 1.90 | 64.3 | 1.99 | −2.7 | −0.08 |

  Inside the stock-years where a signal fired, a random bar does as well as the signal bar or better. Even BO's +6.4 WR points over uniform random therefore come from *which stock-years* it is active in (BO fires in trending years), not from bar timing. Part of that is real regime selection: a breakout is a trend filter. Part is the hindsight built into the control.
  - **Correction to the report's wording.** "BO is the only signal with a clear edge" should read "BO's edge over uniform random is a trend/regime-selection edge; the exact entry bar adds nothing measurable".
  - **Research lead.** A cheaper causal regime gate (for example, the stock made a 120-bar high in the last N bars) with random timing may match BO. Test it out of sample before acting on it.

## 3. Walk-forward: the mechanics are OK; ISSUE (med) with scope

- **Leakage.** Selection scores each combination on `c.rows.filter((r) => r.close < cut)` (`one-validate.mjs:275`), and testing uses trades *opened* in Y (`:277`). The full-history runs are causal (the cut test in check 1), so the training set uses only bars before Y. OK.
- **The PASS validates the procedure, not the shipped model.**
  - The pick was never 3/3/20/120: 2/3.5/30/90 in 13 years and 2/3/30/90 in 4.
  - 2/3.5/30/90 sits at a **corner of the grid on three of four axes** (lowest target, widest stop, slowest SMA). The in-sample optimum may lie outside the grid, so the sensitivity PASS is only local.
- **The shipped default's own figures in the same test years** (`review.mjs wf`, trades opened 2010–2026). These are *not* out-of-sample, because the default was chosen with these years in view:

  | Parameters, trades opened 2010–2026 | Trades | WR | PF | Net % | Total loss % | Losing streak | PF without top 5% |
  |---|---|---|---|---|---|---|---|
  | **3/3/20/120 (shipped)** | 2,982 | 62.6% | 2.08 | +15,579 | −14,411 | 11 | 1.57 |
  | 2/3.5/30/90 held fixed | 2,994 | 64.1% | 2.37 | +16,130 | −11,758 | 13 | 1.68 |
  | Walk-forward picks (report) | 3,015 | 63.5% | 2.37 | +16,084 | −11,740 | 16 | — |

  In-sample, the shipped default clears the T2 bars (62/2.0) only narrowly. Its 2020–2026 subset: 1,697 / 65.9% / PF 2.50.
- **Correction to the report.**
  - The Verdict bullet "The parameter choice holds out of sample" should say that the *walk-forward selection rule* holds OOS and points to 2/3.5/30/90, and that the shipped 3/3/20/120 is not validated by T2.
  - The pick also has a longer losing streak (16 vs 11; 13 when held fixed) and a deeper summed DD (−853 vs −828). Under the user's loss rules it is therefore not an automatic upgrade.

## 4. Extra stocks: ISSUE (low): today's liquidity is look-ahead; survivorship

- `isThin` uses `bars.slice(-250)`, the last 250 bars (`one-validate.mjs:294-298`), so a stock is selected by its *current* liquidity. The report does mention this in Limitations.
- Re-test with a **causal per-trade filter** (median close × volume of the 250 bars *before entry* ≥ 100k EGP), over all 197 stocks:
  ```
  EXTRA all 197:                 4611 / 65.0% / PF 2.49 / loss -21168 / streak 19, profitable 137/153 (89.5%)
  EXTRA today-liquid (report):   4143 / 65.6% / PF 2.60 / loss -18891 / streak 17, profitable 119/124 (96.0%)
  EXTRA causal liquidity filter: 2382 / 66.3% / PF 2.43 / loss -11998 / streak 14, profitable 118/133 (88.7%)
  ```
  T4 **PASSES under every version**. The "96% of stocks profitable" figure is the most flattering version; 89% is the honest causal figure.
- **Survivorship** (today's listings only) remains and cannot be measured with this data.
- **Restructuring jumps.** `spansJump` excludes any trade that spans a one-day move beyond ×1.45 / ×0.6 (`standard-report.mjs:129-138`). That drops 9 EGX100 trades and 21 extra trades (`jumps.mjs`). Most of the dropped trades are large *winners*: MEPA +299%, FERC +1,050%, SUCE +520%. Excluding them is conservative. A few large losers were also dropped (ELKA −61.6%, OCPH −60.2%, PACH −60.3%), and they may have been real crashes rather than splits. The net effect lowers the reported results, so it is not an overclaim.
- **Data gaps.** Some extra-stock trades span years (FERC 2022-10 to 2025-10, "120 bars"), which points to suspensions or gaps in the data. Bar-count caps do not equal calendar time there.

## 5. Stop on close vs gaps and limit-down: OK

- Pre-target stops exit at the *close* (`:126`), so gap losses beyond 3 ATR are fully in the numbers:
  - of 1,208 stop exits, 198 opened at or below the stop;
  - 71 are worse than −1.5 R and 14 worse than −2 R;
  - the worst is −40.8%;
  - the average stop loser is −1.19 R.
- **Limit-down lock** (close = low and the day ≤ −9%): 16 stop exits, summing −348%. Selling at the next close instead would have given −290%, so the close-fill assumption does not hide loss there.
- **Limit-up entries** (can a breakout close be bought?) are covered by the nextOpen variant in T5.

## 6. Arithmetic and labels

- The following were re-derived and are correct:
  - every headline number;
  - "65 of 81";
  - "4 of 7 years ≥ 65% from 2020" (2020, 2023, 2025, 2026);
  - "16,820 of 17,367";
  - "−13.2% average loss";
  - the negative years;
  - the ICT reference.
- **ISSUE (low), Monte Carlo wording.** "streak worse than 98.7% of shuffles" counts ties. Over 10,000 shuffles (same RNG): 9,669 shorter, 197 equal, 134 longer. The real streak of 11 is strictly worse than **96.7%** of shuffles and at least as bad as 98.7%. The drawdown claim ("100%") is right.
- **ISSUE (med), already covered in check 3.** The T2 headline wording overstates the scope.
- **Labels.** In-sample, quasi-OOS and OOS (parameter choice) are labelled correctly, and nothing is called "validated". The report correctly calls T4 the strongest evidence, but that should be read together with check 4 (89% causal, survivorship).

## Final assessment

| Test | Report verdict | After review |
|---|---|---|
| T1 random entry | FAIL | **FAIL stands, and is stronger.** It is robust across 50 fresh seeds (ΔWR +3.83). Under a stock-year-matched control, no signal, BO included, beats random bar timing. |
| T2 walk-forward | PASS | **PASS stands, for the selection method only.** The shipped 3/3/20/120 is in-sample over the same years: 62.6% / PF 2.08 / streak 11. The pick, 2/3.5/30/90, is a grid corner with a longer streak. |
| T3 grid | PASS | **PASS stands** (in-sample, local). The grid optimum is on its edge. |
| T4 extra stocks | PASS | **PASS stands.** With a causal liquidity filter: 66.3% / PF 2.43 / 88.7% of stocks profitable (not 96%). Survivorship is still unmeasured. |
| T5 fills and costs | PASS | **PASS stands** (61.7% / 2.06, exact re-run). Same-bar handling is pessimistic and gap losses are included. |
| T6 regime and losses | no rule | **Figures confirmed.** The Monte Carlo streak claim should read "worse than 96.7%, at least as bad as 98.7%". |

No high-severity issue was found. There is no look-ahead in the simulator, no arithmetic error, and no in-sample figure labelled as validated.

The two medium issues are about interpretation:
1. Entry timing has no measurable edge once stock-year allocation is controlled for.
2. The walk-forward PASS does not cover the shipped default.

The low issues are:
- today's-liquidity selection in T4;
- the Monte Carlo tie wording;
- an inherited end-of-data `busyUntil` artifact (0 trades affected now);
- the jump exclusion, which is conservative overall.
