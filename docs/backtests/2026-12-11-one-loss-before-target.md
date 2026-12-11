# ONE: cutting the loss before the 1/3 target — pre-declared study (2026-12-11)

> **Model under test (unchanged):** ONE as shipped (`ONE_CFG` / `runBo`, `tools/backtest/bo-model.mjs`): BO | PB | TR entries at the signal close, 1/3 sold at entry + 3 ATR (intraday high), the rest on the first close below SMA20 (from bar 4), stop = a close at or below entry − 3 ATR, 120-bar cap, 0.30% commission, summed %. Before the target fills the only exits are the stop and the cap; 91.6% of EGX100 losers are full stop-outs averaging −13.9%. Nothing in the model, Pine or ThndrX was changed.
>
> **Command** (10 s): `node tools/backtest/loss-before-target.mjs --data G:/tradingViewIndicator/data/egx-div --extra G:/tradingViewIndicator/data/egx-div-extra --out <file.md> --json <file.json>`. Everything under "Script output" is that output, unedited. Unit tests: `node --test tools/backtest/loss-before-target.test.mjs` (5/5 pass).

## Verdict

**All five families FAIL. No variant was picked, so there is no combination ("second look") test.** Every candidate that exits or tightens before the target lowers the win rate on DISCOVERY below the 62% gate (best: the 20-bar structure stop, 61.4%), so the pre-declared selection found no eligible variant in any family.

The verdict does not hinge on the WR gate. Ignoring it, **no variant passes the other five rules on all three sets**, and none passes your general lower-WR rule either (total loss, streak and DD not worse and net without the top 5% of winners not worse, on every set). Checked from the script's rule tables.

What happens, in plain words:
- **Early exits (F1 SMA, F3 progress, F4 breakeven) do shrink the average loser** (−12.9% → −5 to −9.5% on DISCOVERY) and the summed drawdown, but they turn many trades that would have recovered and hit the target into small losers. WR falls to 42–61%, the losing streak usually gets longer (up to 30), and the cut positions free the stock for extra entries (+6% to +35% more trades), which bring new losers. Net is about unchanged on DISCOVERY and mostly lower on the confirm sets (down to −19%). The change is "more, smaller losses", not fewer losses.
- **The total-loss cut is mostly a DISCOVERY effect.** On the 2020+ EGX100 trades (CONFIRM-1) no variant cuts total loss by 10%; the best is breakeven at +1.0 ATR (−9.4%) with WR 53.2% and streak 17.
- **Tighter stops (F2 structure, F5 fixed 2.0/2.5 ATR) do not cut total loss.** On CONFIRM-1 they raise it (+1.5% to +4.7%): more trades hit the closer stop (WR falls) and the smaller loss per stop does not make up for it.
- **Surprise:** the shipped baseline itself has WR 61.9% on DISCOVERY (pre-2020), under the 62% gate the protocol sets for candidates.

| Family | DISCOVERY pick | Variant closest to the WR gate (information): WR / total loss vs base / streak — DISCOVERY · CONFIRM-1 · CONFIRM-2 | Verdict |
|---|---|---|---|
| Baseline (shipped ONE) | — | 61.9% / −9,568% / 11 · 65.9% / −7,798% / 11 · 66.3% / −11,998% / 14 | — |
| F1 SMA exit before target | none (WR 46.4–50.1%) | SMA30 from bar 10: 50.1% / −17.0% / 17 · 51.3% / −3.0% / 26 · 52.1% / −6.2% / 17 | **FAIL** |
| F2 Structure stop | none (WR 60.9–61.4%) | 20-bar low: 61.4% / −1.1% / 11 · 65.1% / +1.5% / 11 · 65.7% / +0.2% / 14 | **FAIL** |
| F3 Time/progress exit | none (WR 41.9–53.6%) | from bar 30: 53.6% / −9.6% / 16 · 56.8% / +0.5% / 13 · 57.2% / −3.2% / 17 | **FAIL** |
| F4 Breakeven | none (WR 50.1–55.3%) | +1.5 ATR: 55.3% / −8.7% / 11 · 59.4% / −7.2% / 11 · 60.6% / −8.6% / 16 | **FAIL** |
| F5 Fixed stop (control) | none (WR 54.2–58.5%) | 2.5 ATR: 58.5% / −1.5% / 11 · 61.8% / +3.2% / 12 · 62.8% / −0.2% / 14 | **FAIL** |
| Combination (second look) | not run: 0 families pass (needs ≥ 2) | — | — |

Total loss vs base is the relative change of the summed losing %: negative = smaller loss (better). The largest cut of any variant on all three sets is breakeven at +1.0 ATR (−15.6% · −9.4% · −14.3%), at WR 50.1% · 53.2% · 55.3% and streaks 15 · 17 · 16.

## Labels

- **DISCOVERY** (EGX100 trades opened before 2020-01-01) and **CONFIRM-1** (EGX100 trades opened 2020-01-01 on): **in-sample**. Every EGX100 year was looked at while ONE was designed, so CONFIRM-1 is only a split, not an out-of-sample test.
- **CONFIRM-2** (the 197 stocks of `data/egx-div-extra`, trades whose entry passes the point-in-time liquidity filter): **quasi-out-of-sample**. These stocks were run with ONE before in aggregate (`extra-dry-run.mjs`, the validation report and its review) but never tuned on. Its baseline (2,382 trades, 66.3%, PF 2.43, loss −11,998%, streak 14, 133 stocks) matches the review's causal-filter figure exactly.
- Nothing here is called validated, and nothing passed.

## Protocol (pre-declared, approved by the user; not changed after the results)

Sets, families, selection and pass rules exactly as approved:
- **Families** (each changes one thing; every exit decided on the daily close and filled at that close; costs as baseline): F1 close < SMA{20,30} from bar {4,10}, also before the target; F2 initial stop = lowest low of the {10,20} bars before entry − 0.25 ATR, clipped to 1.5–3 ATR below entry; F3 target not hit and close < entry after {10,20,30} bars → exit; F4 once a close ≥ entry + {1.0,1.5} ATR, stop → entry (close-based); F5 fixed stop {2.0,2.5} ATR.
- **Selection** on DISCOVERY only: per family, lowest total loss among variants with WR ≥ 62%; none → the family fails.
- **PASS** (all, on DISCOVERY, CONFIRM-1 and CONFIRM-2, vs the baseline on the same set): total loss ≥ 10% smaller; longest losing streak ≤ baseline; WR ≥ 62%; max DD (summed %) not deeper; net after removing the top 5% of winners ≥ baseline's; trades ≥ 50% of baseline.
- **Combination**: only if ≥ 2 families pass, the two best passing ones, same rules, labelled "second look".

### Interpretation choices (fixed in code before the first run, commit `c151870`)

- **Same-bar order.** The new close-based exits are checked before the intraday target on the same bar, as the baseline checks its stop first (pessimistic). Breakeven arms on a close and acts from the next bar.
- **F1, F3, F4 act only before the target**; after the 1/3 fills, the baseline rest (SMA20 trail, original stop, cap) is unchanged. "From bar N" = bars after the entry bar, N included; bar 4 is the baseline SMA20's own start (`i > i0 + 3`).
- **F3** is checked on every bar from bar N on (not only once at bar N), against the raw entry price.
- **F2 and F5 replace the stop level**, which, as in the baseline and in `simOne`'s `sAtr`, also applies after the target. F2's window is the N bars before the entry bar (entry bar excluded). Avg R uses each variant's own initial stop distance, so F2/F5 R is not on the same scale as the others.
- "Full stop-out" = a loser that exited on the initial stop before the target (reason `Stop`); breakeven, SMA and progress exits are counted separately.
- CONFIRM-2 liquidity: at entry bar i, ≥ 262 bars before it and median close × volume of bars i−250 … i−1 ≥ 100,000 EGP (the review's causal filter). Each variant's trades are filtered at their own entries.
- Combination ranking (if it had been needed): the largest relative total-loss cut on DISCOVERY; if F2 and F5 were combined, the tighter stop would apply.
- Added after the first run, **information only** (the pick and judge code is unchanged): the rule check of every variant, and the per-year and "where it acts" tables for each family's lowest-loss DISCOVERY variant with the WR gate ignored (marked †), because no family had a pick to show.

## Limitations

- **In-sample EGX100.** Both EGX100 sets were seen during ONE's design; the only quasi-OOS set is CONFIRM-2, and the only clean OOS data is the forward log.
- **Survivorship.** Today's listings only, on both universes; delisted stocks are missing.
- **Summed %, not a portfolio.** Drawdown is a sum over up to 101 simultaneous positions. A variant that frees capital earlier (more, shorter trades) would look different in a fixed-capital simulation, which is still not built.
- **Close fills.** All new exits fill at the decision bar's close; no slippage beyond 0.30% commission (the validation's fill test cost ONE about 2 WR points).
- **Target on the intraday high** stays as optimistic as in the baseline.
- **Narrow grid.** Only the pre-declared 13 variants were tested; other forms (ATR-trailing before target, exits keyed to the index regime) were not, and testing them now on these same sets would be a further look at in-sample data.
- **Random-day control not run.** Whether the stop is "too wide" was not compared against a random-day recovery control; the trades that early exits turned into losers (table "Where each pick acts") show how often a cut trade would have recovered, which on EGX is inflated by EGP drift.
- Trades that span an unadjusted restructuring are excluded (as in the baseline); open positions at the data end are excluded.

## Script output (`loss-before-target.mjs`)

<!-- loss-before-target.mjs | EGX100 101 stocks to 2026-12-10 | extra 197 stocks to 2026-11-30 -->

## Engine check

simLbt(no variant) vs simOne(3/3/20/120): EGX100 3637 vs 3637 trades, 0 differ; extra 4611 vs 4611, 0 differ: **identical** (simOne = runBo(ONE_CFG), one-validate.mjs --test verify).

## Baselines (shipped ONE, 3/3/20/120)

| Set | Trades | W / L | WR | PF | Total Win | Total Loss | Net | Avg Loss | Avg R | Streak | Max DD | Full stops % of losers | Net w/o top 5% |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| EGX100 all years (reference) | 3,637 | 2,318 / 1,319 | 63.7% | 2.28 | +39,607% | -17,367% | +22,241% | -13.17% | +0.56 | 11 | -828% | 91.6% | +12,341% |
| DISCOVERY | 1,940 | 1,200 / 740 | 61.9% | 2.10 | +20,080% | -9,568% | +10,511% | -12.93% | +0.51 | 11 | -698% | 91.5% | +5,513% |
| CONFIRM-1 | 1,697 | 1,118 / 579 | 65.9% | 2.50 | +19,528% | -7,798% | +11,729% | -13.47% | +0.61 | 11 | -687% | 91.7% | +6,836% |
| CONFIRM-2 | 2,382 | 1,580 / 802 | 66.3% | 2.43 | +29,168% | -11,998% | +17,170% | -14.96% | +0.57 | 14 | -667% | 91.3% | +10,252% |

CONFIRM-2 liquid stocks traded: 133.

## F1: SMA exit before target

### DISCOVERY

| Baseline → variant | Trades | W / L | WR | PF | Total Win | Total Loss | Net | Avg Loss | Avg R | Streak | Max DD | Full stops % of losers | Net w/o top 5% |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| close<SMA20 from bar 4 | 1,940 → **2,504** | 1,200 / 740 → **1,161 / 1,343** | 61.9% → **46.4%** 🔴⬇ | 2.10 → **2.42** 🟢⬆ | +20,080% → **+17,633%** 🔴⬇ | -9,568% → **-7,272%** 🟢⬆ | +10,511% → **+10,361%** 🔴⬇ | -12.93% → **-5.41%** 🟢⬆ | +0.51 → **+0.39** 🔴⬇ | 11 → **15** 🔴⬇ | -698% → **-417%** 🟢⬆ | 91.5% → **8.9%** 🟢⬆ | +5,513% → **+5,528%** 🟢⬆ |
| close<SMA20 from bar 10 | 1,940 → **2,429** | 1,200 / 740 → **1,190 / 1,239** | 61.9% → **49.0%** 🔴⬇ | 2.10 → **2.35** 🟢⬆ | +20,080% → **+17,914%** 🔴⬇ | -9,568% → **-7,617%** 🟢⬆ | +10,511% → **+10,298%** 🔴⬇ | -12.93% → **-6.15%** 🟢⬆ | +0.51 → **+0.40** 🔴⬇ | 11 → **14** 🔴⬇ | -698% → **-573%** 🟢⬆ | 91.5% → **17.3%** 🟢⬆ | +5,513% → **+5,417%** 🔴⬇ |
| close<SMA30 from bar 4 | 1,940 → **2,414** | 1,200 / 740 → **1,149 / 1,265** | 61.9% → **47.6%** 🔴⬇ | 2.10 → **2.34** 🟢⬆ | +20,080% → **+18,097%** 🔴⬇ | -9,568% → **-7,730%** 🟢⬆ | +10,511% → **+10,367%** 🔴⬇ | -12.93% → **-6.11%** 🟢⬆ | +0.51 → **+0.41** 🔴⬇ | 11 → **21** 🔴⬇ | -698% → **-468%** 🟢⬆ | 91.5% → **11.3%** 🟢⬆ | +5,513% → **+5,559%** 🟢⬆ |
| close<SMA30 from bar 10 | 1,940 → **2,338** | 1,200 / 740 → **1,171 / 1,167** | 61.9% → **50.1%** 🔴⬇ | 2.10 → **2.31** 🟢⬆ | +20,080% → **+18,377%** 🔴⬇ | -9,568% → **-7,940%** 🟢⬆ | +10,511% → **+10,437%** 🔴⬇ | -12.93% → **-6.80%** 🟢⬆ | +0.51 → **+0.43** 🔴⬇ | 11 → **17** 🔴⬇ | -698% → **-593%** 🟢⬆ | 91.5% → **19.6%** 🟢⬆ | +5,513% → **+5,579%** 🟢⬆ |

### CONFIRM-1

| Baseline → variant | Trades | W / L | WR | PF | Total Win | Total Loss | Net | Avg Loss | Avg R | Streak | Max DD | Full stops % of losers | Net w/o top 5% |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| close<SMA20 from bar 4 | 1,697 → **2,289** | 1,118 / 579 → **1,073 / 1,216** | 65.9% → **46.9%** 🔴⬇ | 2.50 → **2.32** 🔴⬇ | +19,528% → **+16,771%** 🔴⬇ | -7,798% → **-7,228%** 🟢⬆ | +11,729% → **+9,543%** 🔴⬇ | -13.47% → **-5.94%** 🟢⬆ | +0.61 → **+0.37** 🔴⬇ | 11 → **20** 🔴⬇ | -687% → **-419%** 🟢⬆ | 91.7% → **6.8%** 🟢⬆ | +6,836% → **+5,032%** 🔴⬇ |
| close<SMA20 from bar 10 | 1,697 → **2,179** | 1,118 / 579 → **1,092 / 1,087** | 65.9% → **50.1%** 🔴⬇ | 2.50 → **2.38** 🔴⬇ | +19,528% → **+17,166%** 🔴⬇ | -7,798% → **-7,226%** 🟢⬆ | +11,729% → **+9,940%** 🔴⬇ | -13.47% → **-6.65%** 🟢⬆ | +0.61 → **+0.41** 🔴⬇ | 11 → **19** 🔴⬇ | -687% → **-483%** 🟢⬆ | 91.7% → **17.8%** 🟢⬆ | +6,836% → **+5,347%** 🔴⬇ |
| close<SMA30 from bar 4 | 1,697 → **2,200** | 1,118 / 579 → **1,074 / 1,126** | 65.9% → **48.8%** 🔴⬇ | 2.50 → **2.32** 🔴⬇ | +19,528% → **+17,334%** 🔴⬇ | -7,798% → **-7,465%** 🟢⬆ | +11,729% → **+9,869%** 🔴⬇ | -13.47% → **-6.63%** 🟢⬆ | +0.61 → **+0.40** 🔴⬇ | 11 → **28** 🔴⬇ | -687% → **-455%** 🟢⬆ | 91.7% → **10.0%** 🟢⬆ | +6,836% → **+5,301%** 🔴⬇ |
| close<SMA30 from bar 10 | 1,697 → **2,116** | 1,118 / 579 → **1,085 / 1,031** | 65.9% → **51.3%** 🔴⬇ | 2.50 → **2.33** 🔴⬇ | +19,528% → **+17,621%** 🔴⬇ | -7,798% → **-7,568%** 🟢⬆ | +11,729% → **+10,053%** 🔴⬇ | -13.47% → **-7.34%** 🟢⬆ | +0.61 → **+0.43** 🔴⬇ | 11 → **26** 🔴⬇ | -687% → **-534%** 🟢⬆ | 91.7% → **19.3%** 🟢⬆ | +6,836% → **+5,398%** 🔴⬇ |

### CONFIRM-2

| Baseline → variant | Trades | W / L | WR | PF | Total Win | Total Loss | Net | Avg Loss | Avg R | Streak | Max DD | Full stops % of losers | Net w/o top 5% |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| close<SMA20 from bar 4 | 2,382 → **3,166** | 1,580 / 802 → **1,524 / 1,642** | 66.3% → **48.1%** 🔴⬇ | 2.43 → **2.39** 🔴⬇ | +29,168% → **+25,522%** 🔴⬇ | -11,998% → **-10,675%** 🟢⬆ | +17,170% → **+14,847%** 🔴⬇ | -14.96% → **-6.50%** 🟢⬆ | +0.57 → **+0.39** 🔴⬇ | 14 → **18** 🔴⬇ | -667% → **-398%** 🟢⬆ | 91.3% → **5.6%** 🟢⬆ | +10,252% → **+8,440%** 🔴⬇ |
| close<SMA20 from bar 10 | 2,382 → **3,041** | 1,580 / 802 → **1,570 / 1,471** | 66.3% → **51.6%** 🔴⬇ | 2.43 → **2.40** 🔴⬇ | +29,168% → **+26,155%** 🔴⬇ | -11,998% → **-10,906%** 🟢⬆ | +17,170% → **+15,249%** 🔴⬇ | -14.96% → **-7.41%** 🟢⬆ | +0.57 → **+0.41** 🔴⬇ | 14 → **17** 🔴⬇ | -667% → **-369%** 🟢⬆ | 91.3% → **16.3%** 🟢⬆ | +10,252% → **+8,555%** 🔴⬇ |
| close<SMA30 from bar 4 | 2,382 → **3,029** | 1,580 / 802 → **1,505 / 1,524** | 66.3% → **49.7%** 🔴⬇ | 2.43 → **2.42** 🔴⬇ | +29,168% → **+26,188%** 🔴⬇ | -11,998% → **-10,831%** 🟢⬆ | +17,170% → **+15,357%** 🔴⬇ | -14.96% → **-7.11%** 🟢⬆ | +0.57 → **+0.42** 🔴⬇ | 14 → **17** 🔴⬇ | -667% → **-353%** 🟢⬆ | 91.3% → **7.5%** 🟢⬆ | +10,252% → **+8,934%** 🔴⬇ |
| close<SMA30 from bar 10 | 2,382 → **2,929** | 1,580 / 802 → **1,527 / 1,402** | 66.3% → **52.1%** 🔴⬇ | 2.43 → **2.38** 🔴⬇ | +29,168% → **+26,762%** 🔴⬇ | -11,998% → **-11,256%** 🟢⬆ | +17,170% → **+15,506%** 🔴⬇ | -14.96% → **-8.03%** 🟢⬆ | +0.57 → **+0.44** 🔴⬇ | 14 → **17** 🔴⬇ | -667% → **-350%** 🟢⬆ | 91.3% → **17.9%** 🟢⬆ | +10,252% → **+8,843%** 🔴⬇ |

**Selection on DISCOVERY** (lowest total loss among variants with WR ≥ 62%):

| Variant | WR | Total loss | Eligible | Pick |
|---|---|---|---|---|
| close<SMA20 from bar 4 | 46.4% | -7,272% | ❌ |  |
| close<SMA20 from bar 10 | 49.0% | -7,617% | ❌ |  |
| close<SMA30 from bar 4 | 47.6% | -7,730% | ❌ |  |
| close<SMA30 from bar 10 | 50.1% | -7,940% | ❌ |  |

Rule check of every variant (information; the verdict uses the DISCOVERY pick only):

| Variant | Set | total loss ≥10% smaller | streak ≤ base | WR ≥ 62% | DD not deeper | net w/o top 5% ≥ base | trades ≥ 50% of base | All |
|---|---|---|---|---|---|---|---|---|
| close<SMA20 from bar 4 | DISCOVERY | ✅ | ❌ | ❌ | ✅ | ✅ | ✅ | FAIL |
| close<SMA20 from bar 4 | CONFIRM-1 | ❌ | ❌ | ❌ | ✅ | ❌ | ✅ | FAIL |
| close<SMA20 from bar 4 | CONFIRM-2 | ✅ | ❌ | ❌ | ✅ | ❌ | ✅ | FAIL |
| close<SMA20 from bar 10 | DISCOVERY | ✅ | ❌ | ❌ | ✅ | ❌ | ✅ | FAIL |
| close<SMA20 from bar 10 | CONFIRM-1 | ❌ | ❌ | ❌ | ✅ | ❌ | ✅ | FAIL |
| close<SMA20 from bar 10 | CONFIRM-2 | ❌ | ❌ | ❌ | ✅ | ❌ | ✅ | FAIL |
| close<SMA30 from bar 4 | DISCOVERY | ✅ | ❌ | ❌ | ✅ | ✅ | ✅ | FAIL |
| close<SMA30 from bar 4 | CONFIRM-1 | ❌ | ❌ | ❌ | ✅ | ❌ | ✅ | FAIL |
| close<SMA30 from bar 4 | CONFIRM-2 | ❌ | ❌ | ❌ | ✅ | ❌ | ✅ | FAIL |
| close<SMA30 from bar 10 | DISCOVERY | ✅ | ❌ | ❌ | ✅ | ✅ | ✅ | FAIL |
| close<SMA30 from bar 10 | CONFIRM-1 | ❌ | ❌ | ❌ | ✅ | ❌ | ✅ | FAIL |
| close<SMA30 from bar 10 | CONFIRM-2 | ❌ | ❌ | ❌ | ✅ | ❌ | ✅ | FAIL |

**F1: FAIL** — no variant reaches WR ≥ 62% on DISCOVERY.

## F2: Structure stop

### DISCOVERY

| Baseline → variant | Trades | W / L | WR | PF | Total Win | Total Loss | Net | Avg Loss | Avg R | Streak | Max DD | Full stops % of losers | Net w/o top 5% |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| structure stop 10-bar low | 1,940 → **1,964** | 1,200 / 740 → **1,196 / 768** | 61.9% → **60.9%** 🔴⬇ | 2.10 → **2.14** 🟢⬆ | +20,080% → **+20,006%** 🔴⬇ | -9,568% → **-9,341%** 🟢⬆ | +10,511% → **+10,666%** 🟢⬆ | -12.93% → **-12.16%** 🟢⬆ | +0.51 → **+0.52** 🟢⬆ | 11 | -698% → **-652%** 🟢⬆ | 91.5% → **92.3%** 🔴⬇ | +5,513% → **+5,668%** 🟢⬆ |
| structure stop 20-bar low | 1,940 → **1,950** | 1,200 / 740 → **1,198 / 752** | 61.9% → **61.4%** 🔴⬇ | 2.10 → **2.12** 🟢⬆ | +20,080% → **+20,059%** 🔴⬇ | -9,568% → **-9,467%** 🟢⬆ | +10,511% → **+10,591%** 🟢⬆ | -12.93% → **-12.59%** 🟢⬆ | +0.51 | 11 | -698% → **-695%** 🟢⬆ | 91.5% → **92.0%** 🔴⬇ | +5,513% → **+5,593%** 🟢⬆ |

### CONFIRM-1

| Baseline → variant | Trades | W / L | WR | PF | Total Win | Total Loss | Net | Avg Loss | Avg R | Streak | Max DD | Full stops % of losers | Net w/o top 5% |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| structure stop 10-bar low | 1,697 → **1,739** | 1,118 / 579 → **1,111 / 628** | 65.9% → **63.9%** 🔴⬇ | 2.50 → **2.41** 🔴⬇ | +19,528% → **+19,308%** 🔴⬇ | -7,798% → **-8,008%** 🔴⬇ | +11,729% → **+11,300%** 🔴⬇ | -13.47% → **-12.75%** 🟢⬆ | +0.61 → **+0.62** 🟢⬆ | 11 | -687% → **-653%** 🟢⬆ | 91.7% → **93.5%** 🔴⬇ | +6,836% → **+6,425%** 🔴⬇ |
| structure stop 20-bar low | 1,697 → **1,710** | 1,118 / 579 → **1,114 / 596** | 65.9% → **65.1%** 🔴⬇ | 2.50 → **2.46** 🔴⬇ | +19,528% → **+19,442%** 🔴⬇ | -7,798% → **-7,919%** 🔴⬇ | +11,729% → **+11,523%** 🔴⬇ | -13.47% → **-13.29%** 🟢⬆ | +0.61 | 11 | -687% → **-659%** 🟢⬆ | 91.7% → **92.6%** 🔴⬇ | +6,836% → **+6,629%** 🔴⬇ |

### CONFIRM-2

| Baseline → variant | Trades | W / L | WR | PF | Total Win | Total Loss | Net | Avg Loss | Avg R | Streak | Max DD | Full stops % of losers | Net w/o top 5% |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| structure stop 10-bar low | 2,382 → **2,441** | 1,580 / 802 → **1,577 / 864** | 66.3% → **64.6%** 🔴⬇ | 2.43 → **2.40** 🔴⬇ | +29,168% → **+29,024%** 🔴⬇ | -11,998% → **-12,080%** 🔴⬇ | +17,170% → **+16,943%** 🔴⬇ | -14.96% → **-13.98%** 🟢⬆ | +0.57 → **+0.61** 🟢⬆ | 14 | -667% → **-635%** 🟢⬆ | 91.3% → **92.6%** 🔴⬇ | +10,252% → **+10,044%** 🔴⬇ |
| structure stop 20-bar low | 2,382 → **2,404** | 1,580 / 802 → **1,579 / 825** | 66.3% → **65.7%** 🔴⬇ | 2.43 → **2.42** 🔴⬇ | +29,168% → **+29,141%** 🔴⬇ | -11,998% → **-12,021%** 🔴⬇ | +17,170% → **+17,120%** 🔴⬇ | -14.96% → **-14.57%** 🟢⬆ | +0.57 → **+0.59** 🟢⬆ | 14 | -667% → **-663%** 🟢⬆ | 91.3% → **91.6%** 🔴⬇ | +10,252% → **+10,202%** 🔴⬇ |

**Selection on DISCOVERY** (lowest total loss among variants with WR ≥ 62%):

| Variant | WR | Total loss | Eligible | Pick |
|---|---|---|---|---|
| structure stop 10-bar low | 60.9% | -9,341% | ❌ |  |
| structure stop 20-bar low | 61.4% | -9,467% | ❌ |  |

Rule check of every variant (information; the verdict uses the DISCOVERY pick only):

| Variant | Set | total loss ≥10% smaller | streak ≤ base | WR ≥ 62% | DD not deeper | net w/o top 5% ≥ base | trades ≥ 50% of base | All |
|---|---|---|---|---|---|---|---|---|
| structure stop 10-bar low | DISCOVERY | ❌ | ✅ | ❌ | ✅ | ✅ | ✅ | FAIL |
| structure stop 10-bar low | CONFIRM-1 | ❌ | ✅ | ✅ | ✅ | ❌ | ✅ | FAIL |
| structure stop 10-bar low | CONFIRM-2 | ❌ | ✅ | ✅ | ✅ | ❌ | ✅ | FAIL |
| structure stop 20-bar low | DISCOVERY | ❌ | ✅ | ❌ | ✅ | ✅ | ✅ | FAIL |
| structure stop 20-bar low | CONFIRM-1 | ❌ | ✅ | ✅ | ✅ | ❌ | ✅ | FAIL |
| structure stop 20-bar low | CONFIRM-2 | ❌ | ✅ | ✅ | ✅ | ❌ | ✅ | FAIL |

**F2: FAIL** — no variant reaches WR ≥ 62% on DISCOVERY.

## F3: Time/progress exit

### DISCOVERY

| Baseline → variant | Trades | W / L | WR | PF | Total Win | Total Loss | Net | Avg Loss | Avg R | Streak | Max DD | Full stops % of losers | Net w/o top 5% |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| close<entry from bar 10 | 1,940 → **2,492** | 1,200 / 740 → **1,045 / 1,447** | 61.9% → **41.9%** 🔴⬇ | 2.10 → **2.37** 🟢⬆ | +20,080% → **+17,507%** 🔴⬇ | -9,568% → **-7,374%** 🟢⬆ | +10,511% → **+10,133%** 🔴⬇ | -12.93% → **-5.10%** 🟢⬆ | +0.51 → **+0.39** 🔴⬇ | 11 → **21** 🔴⬇ | -698% → **-583%** 🟢⬆ | 91.5% → **14.7%** 🟢⬆ | +5,513% → **+5,613%** 🟢⬆ |
| close<entry from bar 20 | 1,940 → **2,244** | 1,200 / 740 → **1,120 / 1,124** | 61.9% → **49.9%** 🔴⬇ | 2.10 → **2.32** 🟢⬆ | +20,080% → **+18,595%** 🔴⬇ | -9,568% → **-7,998%** 🟢⬆ | +10,511% → **+10,597%** 🟢⬆ | -12.93% → **-7.12%** 🟢⬆ | +0.51 → **+0.45** 🔴⬇ | 11 → **18** 🔴⬇ | -698% → **-559%** 🟢⬆ | 91.5% → **33.7%** 🟢⬆ | +5,513% → **+5,869%** 🟢⬆ |
| close<entry from bar 30 | 1,940 → **2,131** | 1,200 / 740 → **1,143 / 988** | 61.9% → **53.6%** 🔴⬇ | 2.10 → **2.19** 🟢⬆ | +20,080% → **+18,985%** 🔴⬇ | -9,568% → **-8,652%** 🟢⬆ | +10,511% → **+10,333%** 🔴⬇ | -12.93% → **-8.76%** 🟢⬆ | +0.51 → **+0.47** 🔴⬇ | 11 → **16** 🔴⬇ | -698% → **-602%** 🟢⬆ | 91.5% → **49.6%** 🟢⬆ | +5,513% → **+5,495%** 🔴⬇ |

### CONFIRM-1

| Baseline → variant | Trades | W / L | WR | PF | Total Win | Total Loss | Net | Avg Loss | Avg R | Streak | Max DD | Full stops % of losers | Net w/o top 5% |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| close<entry from bar 10 | 1,697 → **2,253** | 1,118 / 579 → **967 / 1,286** | 65.9% → **42.9%** 🔴⬇ | 2.50 → **2.35** 🔴⬇ | +19,528% → **+16,707%** 🔴⬇ | -7,798% → **-7,105%** 🟢⬆ | +11,729% → **+9,602%** 🔴⬇ | -13.47% → **-5.52%** 🟢⬆ | +0.61 → **+0.38** 🔴⬇ | 11 → **30** 🔴⬇ | -687% → **-471%** 🟢⬆ | 91.7% → **14.5%** 🟢⬆ | +6,836% → **+5,326%** 🔴⬇ |
| close<entry from bar 20 | 1,697 → **2,010** | 1,118 / 579 → **1,046 / 964** | 65.9% → **52.0%** 🔴⬇ | 2.50 → **2.35** 🔴⬇ | +19,528% → **+18,058%** 🔴⬇ | -7,798% → **-7,695%** 🟢⬆ | +11,729% → **+10,363%** 🔴⬇ | -13.47% → **-7.98%** 🟢⬆ | +0.61 → **+0.47** 🔴⬇ | 11 → **28** 🔴⬇ | -687% → **-586%** 🟢⬆ | 91.7% → **36.4%** 🟢⬆ | +6,836% → **+5,744%** 🔴⬇ |
| close<entry from bar 30 | 1,697 → **1,891** | 1,118 / 579 → **1,074 / 817** | 65.9% → **56.8%** 🔴⬇ | 2.50 → **2.37** 🔴⬇ | +19,528% → **+18,571%** 🔴⬇ | -7,798% → **-7,838%** 🔴⬇ | +11,729% → **+10,732%** 🔴⬇ | -13.47% → **-9.59%** 🟢⬆ | +0.61 → **+0.51** 🔴⬇ | 11 → **13** 🔴⬇ | -687% → **-575%** 🟢⬆ | 91.7% → **52.8%** 🟢⬆ | +6,836% → **+6,013%** 🔴⬇ |

### CONFIRM-2

| Baseline → variant | Trades | W / L | WR | PF | Total Win | Total Loss | Net | Avg Loss | Avg R | Streak | Max DD | Full stops % of losers | Net w/o top 5% |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| close<entry from bar 10 | 2,382 → **3,157** | 1,580 / 802 → **1,365 / 1,792** | 66.3% → **43.2%** 🔴⬇ | 2.43 → **2.28** 🔴⬇ | +29,168% → **+25,081%** 🔴⬇ | -11,998% → **-10,991%** 🟢⬆ | +17,170% → **+14,091%** 🔴⬇ | -14.96% → **-6.13%** 🟢⬆ | +0.57 → **+0.37** 🔴⬇ | 14 → **18** 🔴⬇ | -667% → **-350%** 🟢⬆ | 91.3% → **13.4%** 🟢⬆ | +10,252% → **+8,006%** 🔴⬇ |
| close<entry from bar 20 | 2,382 → **2,827** | 1,580 / 802 → **1,486 / 1,341** | 66.3% → **52.6%** 🔴⬇ | 2.43 → **2.38** 🔴⬇ | +29,168% → **+27,152%** 🔴⬇ | -11,998% → **-11,420%** 🟢⬆ | +17,170% → **+15,732%** 🔴⬇ | -14.96% → **-8.52%** 🟢⬆ | +0.57 → **+0.46** 🔴⬇ | 14 → **17** 🔴⬇ | -667% → **-536%** 🟢⬆ | 91.3% → **33.5%** 🟢⬆ | +10,252% → **+9,145%** 🔴⬇ |
| close<entry from bar 30 | 2,382 → **2,656** | 1,580 / 802 → **1,520 / 1,136** | 66.3% → **57.2%** 🔴⬇ | 2.43 → **2.40** 🔴⬇ | +29,168% → **+27,828%** 🔴⬇ | -11,998% → **-11,611%** 🟢⬆ | +17,170% → **+16,217%** 🔴⬇ | -14.96% → **-10.22%** 🟢⬆ | +0.57 → **+0.50** 🔴⬇ | 14 → **17** 🔴⬇ | -667% → **-624%** 🟢⬆ | 91.3% → **48.0%** 🟢⬆ | +10,252% → **+9,508%** 🔴⬇ |

**Selection on DISCOVERY** (lowest total loss among variants with WR ≥ 62%):

| Variant | WR | Total loss | Eligible | Pick |
|---|---|---|---|---|
| close<entry from bar 10 | 41.9% | -7,374% | ❌ |  |
| close<entry from bar 20 | 49.9% | -7,998% | ❌ |  |
| close<entry from bar 30 | 53.6% | -8,652% | ❌ |  |

Rule check of every variant (information; the verdict uses the DISCOVERY pick only):

| Variant | Set | total loss ≥10% smaller | streak ≤ base | WR ≥ 62% | DD not deeper | net w/o top 5% ≥ base | trades ≥ 50% of base | All |
|---|---|---|---|---|---|---|---|---|
| close<entry from bar 10 | DISCOVERY | ✅ | ❌ | ❌ | ✅ | ✅ | ✅ | FAIL |
| close<entry from bar 10 | CONFIRM-1 | ❌ | ❌ | ❌ | ✅ | ❌ | ✅ | FAIL |
| close<entry from bar 10 | CONFIRM-2 | ❌ | ❌ | ❌ | ✅ | ❌ | ✅ | FAIL |
| close<entry from bar 20 | DISCOVERY | ✅ | ❌ | ❌ | ✅ | ✅ | ✅ | FAIL |
| close<entry from bar 20 | CONFIRM-1 | ❌ | ❌ | ❌ | ✅ | ❌ | ✅ | FAIL |
| close<entry from bar 20 | CONFIRM-2 | ❌ | ❌ | ❌ | ✅ | ❌ | ✅ | FAIL |
| close<entry from bar 30 | DISCOVERY | ❌ | ❌ | ❌ | ✅ | ❌ | ✅ | FAIL |
| close<entry from bar 30 | CONFIRM-1 | ❌ | ❌ | ❌ | ✅ | ❌ | ✅ | FAIL |
| close<entry from bar 30 | CONFIRM-2 | ❌ | ❌ | ❌ | ✅ | ❌ | ✅ | FAIL |

**F3: FAIL** — no variant reaches WR ≥ 62% on DISCOVERY.

## F4: Breakeven

### DISCOVERY

| Baseline → variant | Trades | W / L | WR | PF | Total Win | Total Loss | Net | Avg Loss | Avg R | Streak | Max DD | Full stops % of losers | Net w/o top 5% |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| breakeven at +1.0 ATR | 1,940 → **2,164** | 1,200 / 740 → **1,085 / 1,079** | 61.9% → **50.1%** 🔴⬇ | 2.10 → **2.26** 🟢⬆ | +20,080% → **+18,262%** 🔴⬇ | -9,568% → **-8,072%** 🟢⬆ | +10,511% → **+10,190%** 🔴⬇ | -12.93% → **-7.48%** 🟢⬆ | +0.51 → **+0.44** 🔴⬇ | 11 → **15** 🔴⬇ | -698% → **-612%** 🟢⬆ | 91.5% → **48.6%** 🟢⬆ | +5,513% → **+5,504%** 🔴⬇ |
| breakeven at +1.5 ATR | 1,940 → **2,062** | 1,200 / 740 → **1,140 / 922** | 61.9% → **55.3%** 🔴⬇ | 2.10 → **2.18** 🟢⬆ | +20,080% → **+19,065%** 🔴⬇ | -9,568% → **-8,735%** 🟢⬆ | +10,511% → **+10,330%** 🔴⬇ | -12.93% → **-9.47%** 🟢⬆ | +0.51 → **+0.46** 🔴⬇ | 11 | -698% → **-618%** 🟢⬆ | 91.5% → **64.5%** 🟢⬆ | +5,513% → **+5,541%** 🟢⬆ |

### CONFIRM-1

| Baseline → variant | Trades | W / L | WR | PF | Total Win | Total Loss | Net | Avg Loss | Avg R | Streak | Max DD | Full stops % of losers | Net w/o top 5% |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| breakeven at +1.0 ATR | 1,697 → **1,911** | 1,118 / 579 → **1,016 / 895** | 65.9% → **53.2%** 🔴⬇ | 2.50 → **2.57** 🟢⬆ | +19,528% → **+18,132%** 🔴⬇ | -7,798% → **-7,063%** 🟢⬆ | +11,729% → **+11,070%** 🔴⬇ | -13.47% → **-7.89%** 🟢⬆ | +0.61 → **+0.50** 🔴⬇ | 11 → **17** 🔴⬇ | -687% → **-615%** 🟢⬆ | 91.7% → **49.1%** 🟢⬆ | +6,836% → **+6,522%** 🔴⬇ |
| breakeven at +1.5 ATR | 1,697 → **1,797** | 1,118 / 579 → **1,067 / 730** | 65.9% → **59.4%** 🔴⬇ | 2.50 → **2.59** 🟢⬆ | +19,528% → **+18,783%** 🔴⬇ | -7,798% → **-7,239%** 🟢⬆ | +11,729% → **+11,544%** 🔴⬇ | -13.47% → **-9.92%** 🟢⬆ | +0.61 → **+0.56** 🔴⬇ | 11 | -687% → **-631%** 🟢⬆ | 91.7% → **64.0%** 🟢⬆ | +6,836% → **+6,824%** 🔴⬇ |

### CONFIRM-2

| Baseline → variant | Trades | W / L | WR | PF | Total Win | Total Loss | Net | Avg Loss | Avg R | Streak | Max DD | Full stops % of losers | Net w/o top 5% |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| breakeven at +1.0 ATR | 2,382 → **2,641** | 1,580 / 802 → **1,461 / 1,180** | 66.3% → **55.3%** 🔴⬇ | 2.43 → **2.64** 🟢⬆ | +29,168% → **+27,134%** 🔴⬇ | -11,998% → **-10,284%** 🟢⬆ | +17,170% → **+16,851%** 🔴⬇ | -14.96% → **-8.72%** 🟢⬆ | +0.57 → **+0.51** 🔴⬇ | 14 → **16** 🔴⬇ | -667% → **-499%** 🟢⬆ | 91.3% → **47.0%** 🟢⬆ | +10,252% → **+10,266%** 🟢⬆ |
| breakeven at +1.5 ATR | 2,382 → **2,506** | 1,580 / 802 → **1,519 / 987** | 66.3% → **60.6%** 🔴⬇ | 2.43 → **2.57** 🟢⬆ | +29,168% → **+28,192%** 🔴⬇ | -11,998% → **-10,961%** 🟢⬆ | +17,170% → **+17,231%** 🟢⬆ | -14.96% → **-11.11%** 🟢⬆ | +0.57 → **+0.54** 🔴⬇ | 14 → **16** 🔴⬇ | -667% → **-531%** 🟢⬆ | 91.3% → **64.4%** 🟢⬆ | +10,252% → **+10,457%** 🟢⬆ |

**Selection on DISCOVERY** (lowest total loss among variants with WR ≥ 62%):

| Variant | WR | Total loss | Eligible | Pick |
|---|---|---|---|---|
| breakeven at +1.0 ATR | 50.1% | -8,072% | ❌ |  |
| breakeven at +1.5 ATR | 55.3% | -8,735% | ❌ |  |

Rule check of every variant (information; the verdict uses the DISCOVERY pick only):

| Variant | Set | total loss ≥10% smaller | streak ≤ base | WR ≥ 62% | DD not deeper | net w/o top 5% ≥ base | trades ≥ 50% of base | All |
|---|---|---|---|---|---|---|---|---|
| breakeven at +1.0 ATR | DISCOVERY | ✅ | ❌ | ❌ | ✅ | ❌ | ✅ | FAIL |
| breakeven at +1.0 ATR | CONFIRM-1 | ❌ | ❌ | ❌ | ✅ | ❌ | ✅ | FAIL |
| breakeven at +1.0 ATR | CONFIRM-2 | ✅ | ❌ | ❌ | ✅ | ✅ | ✅ | FAIL |
| breakeven at +1.5 ATR | DISCOVERY | ❌ | ✅ | ❌ | ✅ | ✅ | ✅ | FAIL |
| breakeven at +1.5 ATR | CONFIRM-1 | ❌ | ✅ | ❌ | ✅ | ❌ | ✅ | FAIL |
| breakeven at +1.5 ATR | CONFIRM-2 | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ | FAIL |

**F4: FAIL** — no variant reaches WR ≥ 62% on DISCOVERY.

## F5: Fixed stop (control)

### DISCOVERY

| Baseline → variant | Trades | W / L | WR | PF | Total Win | Total Loss | Net | Avg Loss | Avg R | Streak | Max DD | Full stops % of losers | Net w/o top 5% |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| stop 2.0 ATR | 1,940 → **2,144** | 1,200 / 740 → **1,161 / 983** | 61.9% → **54.2%** 🔴⬇ | 2.10 → **2.12** 🟢⬆ | +20,080% → **+19,404%** 🔴⬇ | -9,568% → **-9,135%** 🟢⬆ | +10,511% → **+10,269%** 🔴⬇ | -12.93% → **-9.29%** 🟢⬆ | +0.51 → **+0.68** 🟢⬆ | 11 | -698% → **-595%** 🟢⬆ | 91.5% → **95.1%** 🔴⬇ | +5,513% → **+5,357%** 🔴⬇ |
| stop 2.5 ATR | 1,940 → **2,032** | 1,200 / 740 → **1,189 / 843** | 61.9% → **58.5%** 🔴⬇ | 2.10 | +20,080% → **+19,785%** 🔴⬇ | -9,568% → **-9,421%** 🟢⬆ | +10,511% → **+10,364%** 🔴⬇ | -12.93% → **-11.18%** 🟢⬆ | +0.51 → **+0.58** 🟢⬆ | 11 | -698% → **-575%** 🟢⬆ | 91.5% → **93.8%** 🔴⬇ | +5,513% → **+5,366%** 🔴⬇ |

### CONFIRM-1

| Baseline → variant | Trades | W / L | WR | PF | Total Win | Total Loss | Net | Avg Loss | Avg R | Streak | Max DD | Full stops % of losers | Net w/o top 5% |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| stop 2.0 ATR | 1,697 → **1,910** | 1,118 / 579 → **1,088 / 822** | 65.9% → **57.0%** 🔴⬇ | 2.50 → **2.32** 🔴⬇ | +19,528% → **+18,977%** 🔴⬇ | -7,798% → **-8,167%** 🔴⬇ | +11,729% → **+10,810%** 🔴⬇ | -13.47% → **-9.94%** 🟢⬆ | +0.61 → **+0.74** 🟢⬆ | 11 → **30** 🔴⬇ | -687% → **-515%** 🟢⬆ | 91.7% → **95.9%** 🔴⬇ | +6,836% → **+6,028%** 🔴⬇ |
| stop 2.5 ATR | 1,697 → **1,791** | 1,118 / 579 → **1,106 / 685** | 65.9% → **61.8%** 🔴⬇ | 2.50 → **2.40** 🔴⬇ | +19,528% → **+19,320%** 🔴⬇ | -7,798% → **-8,046%** 🔴⬇ | +11,729% → **+11,274%** 🔴⬇ | -13.47% → **-11.75%** 🟢⬆ | +0.61 → **+0.66** 🟢⬆ | 11 → **12** 🔴⬇ | -687% → **-559%** 🟢⬆ | 91.7% → **93.7%** 🔴⬇ | +6,836% → **+6,391%** 🔴⬇ |

### CONFIRM-2

| Baseline → variant | Trades | W / L | WR | PF | Total Win | Total Loss | Net | Avg Loss | Avg R | Streak | Max DD | Full stops % of losers | Net w/o top 5% |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| stop 2.0 ATR | 2,382 → **2,647** | 1,580 / 802 → **1,532 / 1,115** | 66.3% → **57.9%** 🔴⬇ | 2.43 → **2.35** 🔴⬇ | +29,168% → **+28,485%** 🔴⬇ | -11,998% → **-12,138%** 🔴⬇ | +17,170% → **+16,347%** 🔴⬇ | -14.96% → **-10.89%** 🟢⬆ | +0.57 → **+0.74** 🟢⬆ | 14 → **15** 🔴⬇ | -667% → **-463%** 🟢⬆ | 91.3% → **95.4%** 🔴⬇ | +10,252% → **+9,647%** 🔴⬇ |
| stop 2.5 ATR | 2,382 → **2,483** | 1,580 / 802 → **1,560 / 923** | 66.3% → **62.8%** 🔴⬇ | 2.43 → **2.41** 🔴⬇ | +29,168% → **+28,911%** 🔴⬇ | -11,998% → **-11,972%** 🟢⬆ | +17,170% → **+16,939%** 🔴⬇ | -14.96% → **-12.97%** 🟢⬆ | +0.57 → **+0.65** 🟢⬆ | 14 | -667% → **-599%** 🟢⬆ | 91.3% → **93.5%** 🔴⬇ | +10,252% → **+10,111%** 🔴⬇ |

**Selection on DISCOVERY** (lowest total loss among variants with WR ≥ 62%):

| Variant | WR | Total loss | Eligible | Pick |
|---|---|---|---|---|
| stop 2.0 ATR | 54.2% | -9,135% | ❌ |  |
| stop 2.5 ATR | 58.5% | -9,421% | ❌ |  |

Rule check of every variant (information; the verdict uses the DISCOVERY pick only):

| Variant | Set | total loss ≥10% smaller | streak ≤ base | WR ≥ 62% | DD not deeper | net w/o top 5% ≥ base | trades ≥ 50% of base | All |
|---|---|---|---|---|---|---|---|---|
| stop 2.0 ATR | DISCOVERY | ❌ | ✅ | ❌ | ✅ | ❌ | ✅ | FAIL |
| stop 2.0 ATR | CONFIRM-1 | ❌ | ❌ | ❌ | ✅ | ❌ | ✅ | FAIL |
| stop 2.0 ATR | CONFIRM-2 | ❌ | ❌ | ❌ | ✅ | ❌ | ✅ | FAIL |
| stop 2.5 ATR | DISCOVERY | ❌ | ✅ | ❌ | ✅ | ❌ | ✅ | FAIL |
| stop 2.5 ATR | CONFIRM-1 | ❌ | ❌ | ❌ | ✅ | ❌ | ✅ | FAIL |
| stop 2.5 ATR | CONFIRM-2 | ❌ | ✅ | ✅ | ✅ | ❌ | ✅ | FAIL |

**F5: FAIL** — no variant reaches WR ≥ 62% on DISCOVERY.

## Combination (second look)

Only 0 families pass: no combination test (protocol: only if ≥ 2 pass).

## Per year, EGX100 (picks vs baseline; every year in-sample)

Each cell: trades / WR / PF / total loss / net / streak. Bold = the variant made the year's total loss smaller. † = the family has no pick (no variant reached WR ≥ 62% on DISCOVERY); shown for information is its lowest-loss DISCOVERY variant with the WR gate ignored.

| Year | Baseline | F1: close<SMA20 from bar 4 † | F2: structure stop 10-bar low † | F3: close<entry from bar 10 † | F4: breakeven at +1.0 ATR † | F5: stop 2.0 ATR † |
|---|---|---|---|---|---|---|
| 2002 | 20 / 45.0% / 1.20 / -91 / +18 / 4 | **21 / 38.1% / 1.18 / -90 / +16 / 4** | 20 / 45.0% / 1.20 / -91 / +18 / 4 | **21 / 38.1% / 1.23 / -86 / +20 / 4** | **20 / 40.0% / 1.43 / -76 / +33 / 4** | **20 / 40.0% / 1.49 / -73 / +36 / 4** |
| 2003 | 66 / 68.2% / 2.43 / -230 / +328 / 7 | 77 / 51.9% / 2.04 / -251 / +261 / 10 | 66 / 68.2% / 2.43 / -230 / +328 / 7 | 75 / 52.0% / 2.10 / -244 / +270 / 9 | **73 / 54.8% / 2.37 / -220 / +301 / 9** | 72 / 58.3% / 2.24 / -241 / +299 / 8 |
| 2004 | 69 / 75.4% / 5.61 / -126 / +582 / 5 | 75 / 62.7% / 4.34 / -136 / +453 / 7 | 69 / 75.4% / 5.61 / -126 / +582 / 5 | 78 / 59.0% / 3.97 / -142 / +422 / 7 | **75 / 66.7% / 6.06 / -107 / +540 / 6** | 80 / 61.3% / 3.44 / -181 / +442 / 7 |
| 2005 | 114 / 86.0% / 13.60 / -177 / +2,229 / 2 | 136 / 69.9% / 9.25 / -250 / +2,061 / 5 | 116 / 84.5% / 11.73 / -205 / +2,195 / 3 | 139 / 67.6% / 10.75 / -215 / +2,092 / 5 | **132 / 69.7% / 13.81 / -166 / +2,128 / 5** | 125 / 78.4% / 10.30 / -233 / +2,169 / 3 |
| 2006 | 81 / 64.2% / 3.72 / -434 / +1,178 / 4 | **98 / 52.0% / 5.15 / -265 / +1,098 / 7** | **81 / 64.2% / 4.01 / -403 / +1,210 / 4** | **99 / 49.5% / 5.70 / -238 / +1,118 / 7** | **91 / 51.6% / 4.52 / -338 / +1,189 / 4** | **87 / 58.6% / 4.07 / -392 / +1,202 / 6** |
| 2007 | 102 / 69.6% / 3.81 / -425 / +1,197 / 4 | **128 / 48.4% / 4.23 / -380 / +1,228 / 7** | **104 / 68.3% / 3.88 / -418 / +1,204 / 5** | **126 / 46.8% / 4.77 / -329 / +1,238 / 7** | **114 / 53.5% / 3.66 / -401 / +1,069 / 5** | 112 / 60.7% / 3.53 / -430 / +1,089 / 5 |
| 2008 | 84 / 48.8% / 0.96 / -780 / -33 / 7 | **115 / 37.4% / 1.15 / -580 / +88 / 12** | **87 / 47.1% / 0.98 / -752 / -14 / 8** | **119 / 27.7% / 0.87 / -755 / -99 / 15** | **94 / 39.4% / 0.84 / -751 / -123 / 13** | 99 / 37.4% / 0.85 / -812 / -126 / 9 |
| 2009 | 119 / 69.7% / 2.68 / -692 / +1,163 / 5 | **158 / 52.5% / 3.19 / -503 / +1,103 / 7** | 121 / 67.8% / 2.54 / -716 / +1,104 / 5 | **162 / 45.1% / 2.75 / -564 / +986 / 7** | **136 / 55.9% / 3.13 / -524 / +1,115 / 5** | 132 / 62.1% / 2.47 / -727 / +1,065 / 5 |
| 2010 | 107 / 63.6% / 1.42 / -492 / +205 / 3 | **147 / 44.2% / 1.68 / -329 / +225 / 8** | **109 / 61.5% / 1.51 / -469 / +241 / 3** | **148 / 37.8% / 1.62 / -343 / +213 / 8** | **120 / 52.5% / 2.21 / -288 / +349 / 9** | **118 / 55.1% / 1.47 / -460 / +215 / 8** |
| 2011 | 45 / 46.7% / 0.58 / -297 / -125 / 4 | **59 / 37.3% / 0.77 / -183 / -42 / 11** | **46 / 47.8% / 0.60 / -292 / -117 / 4** | **56 / 33.9% / 0.80 / -196 / -38 / 11** | **52 / 36.5% / 0.54 / -271 / -125 / 5** | **48 / 45.8% / 0.72 / -241 / -68 / 5** |
| 2012 | 108 / 67.6% / 1.81 / -556 / +451 / 5 | **135 / 56.3% / 3.05 / -277 / +567 / 9** | **110 / 66.4% / 1.90 / -528 / +475 / 5** | **130 / 52.3% / 2.83 / -304 / +557 / 9** | **120 / 56.7% / 2.00 / -421 / +421 / 5** | **113 / 64.6% / 2.36 / -419 / +568 / 6** |
| 2013 | 135 / 71.1% / 3.67 / -402 / +1,074 / 4 | 193 / 40.9% / 1.94 / -554 / +523 / 8 | **135 / 70.4% / 3.80 / -387 / +1,084 / 4** | 192 / 37.5% / 2.06 / -534 / +564 / 12 | **151 / 55.0% / 3.34 / -401 / +937 / 7** | 153 / 57.5% / 2.86 / -488 / +907 / 6 |
| 2014 | 149 / 50.3% / 1.31 / -845 / +263 / 6 | **210 / 40.0% / 1.63 / -673 / +421 / 14** | **149 / 50.3% / 1.40 / -792 / +320 / 6** | **205 / 36.1% / 1.68 / -653 / +445 / 14** | **168 / 43.5% / 1.52 / -699 / +364 / 12** | **162 / 46.3% / 1.49 / -746 / +363 / 7** |
| 2015 | 74 / 28.4% / 0.50 / -595 / -296 / 8 | **89 / 23.6% / 0.81 / -343 / -65 / 10** | **74 / 28.4% / 0.52 / -576 / -277 / 8** | **86 / 20.9% / 0.85 / -320 / -49 / 21** | **78 / 24.4% / 0.60 / -455 / -184 / 9** | **86 / 23.3% / 0.52 / -544 / -264 / 11** |
| 2016 | 169 / 57.4% / 2.10 / -876 / +967 / 8 | **205 / 48.3% / 2.68 / -605 / +1,016 / 9** | 172 / 55.8% / 2.03 / -898 / +927 / 8 | **204 / 39.2% / 2.79 / -547 / +978 / 18** | **176 / 48.9% / 2.32 / -724 / +959 / 11** | **184 / 50.5% / 2.21 / -802 / +973 / 9** |
| 2017 | 224 / 71.9% / 3.04 / -778 / +1,590 / 5 | **289 / 52.6% / 2.78 / -718 / +1,277 / 9** | **227 / 70.9% / 3.11 / -758 / +1,599 / 5** | **288 / 47.9% / 2.88 / -704 / +1,320 / 10** | **251 / 57.4% / 3.02 / -707 / +1,427 / 9** | 247 / 64.4% / 2.87 / -806 / +1,505 / 5 |
| 2018 | 131 / 54.2% / 1.16 / -801 / +124 / 9 | **188 / 37.2% / 1.30 / -607 / +183 / 15** | **133 / 53.4% / 1.20 / -767 / +157 / 9** | **187 / 33.2% / 1.22 / -675 / +151 / 16** | **154 / 40.3% / 1.18 / -704 / +125 / 12** | **148 / 45.9% / 1.26 / -713 / +187 / 9** |
| 2019 | 143 / 46.2% / 0.59 / -972 / -403 / 11 | **181 / 35.4% / 0.90 / -529 / -52 / 13** | **145 / 44.8% / 0.60 / -933 / -371 / 11** | **177 / 32.2% / 0.90 / -527 / -53 / 13** | **159 / 35.8% / 0.59 / -821 / -336 / 11** | **158 / 39.9% / 0.65 / -828 / -291 / 11** |
| 2020 | 200 / 67.5% / 3.03 / -933 / +1,898 / 4 | **260 / 50.0% / 2.83 / -859 / +1,572 / 8** | 206 / 65.0% / 2.75 / -1,005 / +1,763 / 5 | **254 / 42.5% / 2.74 / -856 / +1,488 / 8** | **222 / 53.2% / 3.10 / -832 / +1,748 / 5** | 226 / 56.6% / 2.49 / -1,078 / +1,609 / 6 |
| 2021 | 209 / 59.8% / 1.90 / -1,264 / +1,140 / 5 | **286 / 44.4% / 2.30 / -923 / +1,198 / 7** | **214 / 59.3% / 1.97 / -1,216 / +1,184 / 5** | **283 / 38.9% / 2.54 / -863 / +1,327 / 14** | **236 / 50.4% / 2.27 / -998 / +1,264 / 9** | **226 / 55.3% / 2.17 / -1,104 / +1,293 / 9** |
| 2022 | 193 / 63.7% / 2.11 / -1,039 / +1,150 / 7 | **249 / 46.2% / 2.11 / -884 / +978 / 15** | **196 / 61.7% / 2.10 / -1,033 / +1,139 / 6** | **242 / 44.2% / 2.35 / -789 / +1,067 / 15** | **213 / 53.1% / 2.19 / -923 / +1,098 / 8** | **203 / 58.6% / 2.39 / -883 / +1,231 / 7** |
| 2023 | 278 / 70.9% / 3.49 / -1,100 / +2,744 / 7 | 379 / 47.8% / 2.38 / -1,226 / +1,696 / 16 | 284 / 68.0% / 3.13 / -1,195 / +2,546 / 9 | 375 / 43.7% / 2.35 / -1,254 / +1,690 / 16 | **320 / 57.5% / 3.26 / -1,094 / +2,471 / 10** | 317 / 60.3% / 2.59 / -1,382 / +2,199 / 10 |
| 2024 | 264 / 61.0% / 1.70 / -1,472 / +1,030 / 11 | **359 / 44.0% / 1.73 / -1,372 / +1,005 / 20** | 273 / 59.0% / 1.65 / -1,525 / +990 / 11 | **352 / 40.1% / 1.67 / -1,428 / +953 / 30** | **294 / 49.0% / 1.80 / -1,314 / +1,047 / 17** | 309 / 51.8% / 1.60 / -1,602 / +969 / 30 |
| 2025 | 305 / 66.6% / 2.75 / -1,119 / +1,960 / 9 | 416 / 46.9% / 2.36 / -1,121 / +1,528 / 8 | 314 / 65.0% / 2.70 / -1,146 / +1,948 / 6 | **418 / 42.3% / 2.42 / -1,073 / +1,522 / 13** | **344 / 52.3% / 2.73 / -1,033 / +1,784 / 11** | 350 / 56.0% / 2.49 / -1,206 / +1,798 / 10 |
| 2026 | 248 / 70.2% / 3.08 / -870 / +1,808 / 9 | **340 / 49.1% / 2.86 / -844 / +1,566 / 13** | 252 / 67.9% / 2.95 / -888 / +1,729 / 9 | **329 / 48.6% / 2.85 / -842 / +1,556 / 14** | **282 / 56.0% / 2.91 / -868 / +1,658 / 17** | 279 / 60.6% / 2.88 / -912 / +1,710 / 8 |

## Where each pick acts (EGX100 all years, trades with the same stock and entry date in both runs)

| Pick | Common entries | Baseline losers made smaller | Loss saved % | Baseline winners turned into losers | Baseline winners made smaller (still winners) | Win given up % | Net of the common trades % |
|---|---|---|---|---|---|---|---|
| F1: close<SMA20 from bar 4 † | 3,626 | 1,078 | +9,342 | 677 | 121 | -16,474 | -7,191 |
| F2: structure stop 10-bar low † | 3,623 | 229 | +879 | 60 | 0 | -1,671 | -845 |
| F3: close<entry from bar 10 † | 3,606 | 929 | +8,650 | 770 | 0 | -15,514 | -6,931 |
| F4: breakeven at +1.0 ATR † | 3,582 | 364 | +4,352 | 432 | 0 | -7,309 | -2,966 |
| F5: stop 2.0 ATR † | 3,598 | 1,052 | +4,722 | 297 | 0 | -7,585 | -3,065 |

<!-- run time 10 s -->
