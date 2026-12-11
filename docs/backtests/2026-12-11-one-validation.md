# ONE (one position per stock) validation: the pre-declared protocol, run once (2026-12-11)

> **Model under test (unchanged):** one position per stock, opened by the first of **BO** (first close above the prior 120-bar high), **PB** or **TR** (the ICT EGX Daily preset's entries; BO wins a tie), entry at the signal close. Sell 1/3 at entry + 3 ATR (a resting limit filled on the intraday high), the rest on the first close below SMA20 (from the 4th bar), stop = a close at or below entry − 3 ATR, 120-bar cap. Each trade in % of entry minus 0.30% commission, summed, not compounded. Trades held across an unadjusted restructuring (`jumpDays` / `spansJump`) are left out. Code: `ONE_CFG` / `runBo` in `tools/backtest/bo-model.mjs`; nothing in the model, Pine or ThndrX was changed.
>
> **Labels.** *In-sample* = EGX100 2001–2026, every year of which was looked at while ONE was designed. *OOS (parameter choice)* = the walk-forward test years, scored with parameters picked only from earlier trades. *Quasi-OOS* = the 125 liquid stocks outside EGX30/EGX70, run once before in aggregate (`extra-dry-run.mjs`) but never used for tuning. No number below is called validated: the only clean test of ONE remains the forward log (`forward/one-position-log.json`, from 2026-11-29).

Command (all six tests, 21 s): `node tools/backtest/one-validate.mjs --data data/egx-div --test all --out <file.md> --json <file.json>`. Everything under "Script output" below is that output, unedited. Unit tests of the parameter plumbing: `node --test tools/backtest/one-validate.test.mjs` (9/9 pass).

## Verdict

> Reviewed by an independent skeptic pass (`2026-12-11-one-validation-review.md`): no look-ahead, no arithmetic errors, no verdict changes. The lines for Tests 1, 2 and 4 below carry its corrections.

**Five tests carried a pass rule. Four passed and one failed. The failure is the one about the entry signals.**

- **The entry signals add less than the rule required (Test 1, FAIL).** Entries on random bars, with the same exits and the same per-stock entry density, already win 59.9% of trades (median of 200 seeds, PF 1.78). ONE wins 63.7% (PF 2.28). That is +3.8 WR points, short of the +5 the rule asked for; the PF gap (+0.50) does clear its bar. Most of the 63.7% therefore comes from the exit design and the long-run EGP upward drift of EGX prices, not from entry timing. That matches the November finding that ICT entries are about as good as random days.
- **BO beats a per-stock random control, but not a per-stock-per-year one** (corrected after review, see `2026-12-11-one-validation-review.md`). Against random bars in the same stock-years, every signal is at or below random: ONE −1.6 WR pts, BO −2.1, PB −2.7, TR −2.7. BO's edge is being active in trending stock-years, not the exact entry bar. Against the per-stock control: BO alone beats random by +6.4 WR points and +0.93 PF; none of the 200 random seeds reached its WR. PB alone (+2.0 points, +0.17 PF) and TR alone (+1.5 points, +0.12 PF) are close to random: 7 and 20 of the 200 seeds reached their WR.
- **The walk-forward selection rule holds; the shipped default only just clears the bar (Test 2, PASS for the method; corrected after review).** This validates re-picking parameters each year, not the shipped 3/3/20/120, which scores 62.6% / PF 2.08 / streak 11 over the same years (in-sample). The pick sits on a grid corner in three of four parameters. Picking parameters each year from earlier trades only gives 3,015 test-year trades at 63.5% WR and PF 2.37. The frozen default scores 62.6% / 2.08 over the same years. The pick is never the default, though: 2/3.5/30/90 in 13 of 17 years and 2/3/30/90 in 4. The walk-forward losing streak is also longer (16 vs 11).
- **The model is not balanced on a knife-edge (Test 3, PASS).** All 8 one-step neighbours of 3/3/20/120 keep WR ≥ 60% and PF ≥ 2. The weakest are 3/2.5/20/120 (60.0%, PF 2.24) and 4/3/20/120 (60.3%, PF 2.32). Over the whole 81-setting grid, WR ranges 55.9–70.6% and PF 2.14–2.67; 65 of 81 settings meet both bars.
- **It works on stocks it was never tuned on (Test 4, PASS; quasi-OOS).** This is the strongest evidence in the report. On the 125 liquid stocks outside EGX100: 4,143 trades, 65.6% WR, PF 2.60, 119 of 124 traded stocks net-profitable (96%) with the liquidity filter as specified, which looks ahead (it uses the last 250 bars). With a filter that only uses the 250 bars before each entry (review): 2,382 trades, 66.3% WR, PF 2.43, 88.7% of stocks profitable. Still PASS. The longest losing streak there is 17 and the max DD −1,127%.
- **Realistic costs and fills cost about 2 WR points (Test 5, PASS).** Slippage, a stricter target fill and next-open entries together take WR from 63.7% to 61.7%, PF from 2.28 to 2.06 and net from +22,241% to +19,858%. The total loss grows by about 1,300 points.
- **Risk (Test 6, no pass rule).**
  - **91.6% of losing trades are full stop-outs** (1,208 trades, average −13.9%, −1.19 R), and they make up 16,820 of the 17,367 points of total loss. Losses on the SMA20 exit and the time cap are small and rare.
  - **Losses arrive in clusters.** The real streak of 11 and drawdown of −828% are worse than 98.7% and 100% of 10,000 shuffled trade orders (shuffled medians: 7 and −170%). Bad years are market-wide: 2008, 2011, 2015 and 2019 lost money.
  - **The EGX30 trend filter would not have helped.** Trades taken with EGX30 below its SMA200 did about as well (62.9%, PF 2.32) as those taken above it (64.0%, PF 2.27).
  - **Profit depends on a few big winners.** Without the top 5% of winners, PF falls from 2.28 to 1.71 and net from +22,241% to +12,341%. That is still better than ICT EGX Daily after the same cut (PF 1.38, net +6,160%).
- **Against your targets.**
  - **WR above 65%:** not met on EGX100 as a whole (63.7%). It is met on the extra liquid stocks (65.6%) and in 4 of the 7 years from 2020 on (2020, 2023, 2025, 2026).
  - **Losses:** total loss (−17,367%) and the 11-trade streak are unchanged from what was reported before. Average loss per losing trade stays high at −13.2%.

| # | Test | Label | Rule | Headline | Verdict |
|---|---|---|---|---|---|
| 0 | Baseline reproduction | in-sample | within ~1% of 3,634 / 63.7% / PF 2.28 | 3,637 tr / 63.7% / PF 2.28 / net +22,241% / loss −17,367% / streak 11 / DD −828% (`simOne` = `runBo` trade for trade) | reproduced |
| 1 | Random-entry benchmark (200 seeds) | in-sample | ΔWR ≥ +5 and ΔPF ≥ +0.3 vs random median | ONE 63.7% / 2.28 vs random 59.9% / 1.78 → +3.8 pts / +0.50; BO only +6.4 / +0.93; PB +2.0 / +0.17; TR +1.5 / +0.12 | **FAIL** |
| 2 | Anchored yearly walk-forward 2010–2026 | OOS (parameter choice) | pooled WR ≥ 62% and PF ≥ 2.0 | 3,015 tr / 63.5% / PF 2.37 / net +16,084% / streak 16 (default in same years 62.6% / 2.08) | **PASS** |
| 3 | Parameter sensitivity (81 combos) | in-sample | all 8 neighbours WR ≥ 60% and PF ≥ 2 | worst neighbour 3/2.5/20/120: 60.0% / 2.24; grid WR 55.9–70.6%, PF 2.14–2.67 | **PASS** |
| 4 | 125 liquid extra stocks | quasi-OOS | WR ≥ 60% and ≥ 60% of stocks profitable | 4,143 tr / 65.6% / PF 2.60 / 96.0% of stocks profitable; point-in-time liquidity filter (review): 2,382 tr / 66.3% / PF 2.43 / 88.7% | **PASS** |
| 5 | Realistic fills and costs (combined) | in-sample | WR drop ≤ 3 pts | 63.7% → 61.7% (−2.0), PF 2.28 → 2.06 | **PASS** |
| 6 | Regime and loss profile | in-sample | none | stops = 91.6% of losers (avg −13.9%); MC streak median 7 / 95th 10 (actual 11); DD median −170% / 95th −237% (actual −828%); without top 5% winners PF 1.71 | (no rule) |

## Protocol (pre-declared, approved by the user before any result; not altered)

1. **Random-entry benchmark.** Same stocks, same exits; entries on random bars with the same per-stock entry density and eligibility (ATR ≥ 0.5% of price, 260-bar warmup, one position at a time); 200+ seeds. PASS if ONE beats the random median by ≥ 5 WR points AND ≥ 0.3 PF. Also BO-only / PB-only / TR-only vs random.
2. **Walk-forward**, anchored, yearly, Y = 2010…2026: choose parameters from the grid using only trades closed before Y (maximise PF subject to WR ≥ 60% and n ≥ 100), test on year Y. Grid: target ATR {2, 3, 4}, stop ATR {2.5, 3, 3.5}, SMA exit {15, 20, 30}, BO lookback {90, 120, 150}. PASS if pooled OOS WR ≥ 62% and PF ≥ 2.0.
3. **Parameter sensitivity**, the 81-combo grid on EGX100 full history. PASS if every one-step neighbour of 3/3/20/120 has WR ≥ 60% and PF ≥ 2.
4. **Extra stocks** (`data/egx-div-extra`, liquid subset by `isThin`: ≥ 262 bars and median turnover ≥ 100,000 EGP). PASS if WR ≥ 60% and ≥ 60% of stocks net-profitable.
5. **Realistic fills and costs**: (a) slippage 0.2% per side on EGX70 names, 0.1% on EGX30; (b) target fills only if the high exceeds it by ≥ one tick / 0.1%; (c) entry at the next bar's open. Each alone and combined. PASS if combined WR drops ≤ 3 points.
6. **Regime and loss profile** (no pass rule): per-year table, EGX30 above/below SMA200 at entry, Monte Carlo of trade order (10,000 shuffles: longest losing streak and max DD), metrics without the top 5% of winners, loss autopsy by exit.

## Where the run differs from the protocol text (closest honest version)

- **Data.** `data/egx-div` has been refreshed since the baseline was recorded and now runs to 2026-12-10, so this run has 3,637 trades instead of 3,634. Cut at 2026-11-26, the same code gives 3,635. WR, PF, total loss, streak and DD are identical when rounded. Every test uses the 2026-12-10 data; 2026 is a part year.
- **Test 1 (density).** "Same per-stock entry count" and "one position at a time" can't both hold exactly, because random trades end on different bars. Random entries fire on each flat, eligible bar with probability q = (the signal's trades on that stock) ÷ (flat eligible bars in the signal's run). The median random trade count is 3,459 vs 3,637 actual (about 5% fewer). The RNG is seeded per seed and per stock (`rng` in the script).
- **Test 2 (mechanics).**
  - Each of the 81 settings is run once over full history. Training uses that run's trades closed before Y-01-01 (anchored at 2001); the test uses its trades opened in Y. All series and the ICT engine are causal, so a trade closed before Y used only bars before Y. A position still open on 1 January under the chosen setting counts in the year it opened.
  - Fallback if no setting qualifies: the frozen default. It never triggered.
  - Ties go to the higher WR.
- **Test 5 (interpretation).**
  - (a) Slippage applies to the entry fill and to both exit legs, on top of the 0.30% commission.
  - (b) The target fills only when high ≥ target + max(mintick, 0.1% of the target), still at the target price.
  - (c) The entry fills at the next bar's open. Stop and target are re-anchored on that fill using the signal bar's ATR, and exit timing is still counted from the signal bar. That bar's close can therefore already trigger the stop.
- **Test 4.**
  - The stock list is every CSV in `data/egx-div-extra` that is not in `UNIVERSE`. That is 197 stocks, identical to the tickers in `egx-extra.json` on the `dull-elephant` branch (checked).
  - `isThin` and `THIN_TURNOVER` are copied verbatim from that branch's `extra-dry-run.mjs`.
  - Ticks come from the extra folder's `_meta.json`; index bars come from `data/egx-div`.
- **Test 6 (ICT reference).** The ICT reference row (4,259 trades / 44.5% / PF 1.77) matches the 2026-11-28 reports. Its streak (28) is lower than the 34 printed there because this script orders trades by entry date and symbol rather than by intraday entry time.
- **Model fact the tests exposed.** The SMA exit applies only **after** the 1/3 target has filled. Before the target, a trade can exit only on the stop or the 120-bar cap (`exitAt` in `bo-model.mjs`). The SMA-length setting therefore changes only post-target exits, and no loser ever exits on SMA20 before the target.

## Limitations

- **Survivorship.** The universe is *today's* EGX30/EGX70 members, tested back to 2001. Delisted, suspended and relegated stocks are missing. The extra set has the same problem: it is today's listings, and it is filtered by *today's* liquidity (the last 250 bars). Both push WR and net up by an unknown amount.
- **Look-ahead in the prices.** Dividend-adjusted bars use dividends paid later, so past price levels (and the 0.5%-of-price ATR filter) are not exactly what a trader saw at the time. Unadjusted restructurings are dropped, not corrected.
- **Target fills.** Fills on the intraday high are optimistic. Test 5(b) measures one stricter version (−1.1 WR points). There is no order-book, gap or partial-fill model, and no check of market capacity on thin EGX70 names.
- **Summed %, not a portfolio.** Results add the % of every trade with no capital limit. Up to 101 positions can be open at once, so the −828% "drawdown" is a sum across positions, not an account drawdown. The fixed-capital portfolio simulation is still not built.
- **Selection bias.** ONE was chosen after many looks at these same 25 years (the November pre-2020 research alone made about 330 looks; `docs/history`, branch `docs/paseo-history`), and the grid was centred on the default. The walk-forward makes the *parameter* choice out of sample, but not the model family or the signals. The random benchmark and the sensitivity grid run on the same in-sample data.
- **Correlation.** The Monte Carlo shuffles assume trades are independent. The real order is worse than 100% of shuffles on drawdown, so shuffled streak and DD ranges **understate** the real risk.
- **Costs.** 0.30% round-trip commission is an assumption; taxes and stamp duty are not modelled beyond it.
- **Open positions** at 2026-12-10 are excluded, as are trades that span a data jump.

## Script output (`one-validate.mjs --test all`)

<!-- one-validate.mjs --test all --data G:/tradingViewIndicator/data/egx-div | 101 stocks, bars to 2026-12-10 | params 3/3/20/120 -->

## Engine check

simOne(default 3/3/20/120) vs runBo(ONE_CFG): 3637 vs 3637 trades; only in runBo 0, only in simOne 0: **identical**.

## Baseline (in-sample)

| Set | Trades | Won | Lost | Win Rate | PF | Avg Return | Avg R | Total Win | Total Loss | Net | Losing Streak | Max DD |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| ONE 3/3/20/120, EGX100 2001–2026 | 3,637 | 2,318 | 1,319 | 63.7% | 2.28 | +6.12% | +0.56 | +39,607% | -17,367% | +22,241% | 11 | -828% |

## Test 1: random-entry benchmark (in-sample universe; the benchmark itself is not tuned)

Same 101 stocks and bars, same exits (3/3/20/120), same eligibility (260-bar warmup, ATR >= 0.5% of price, volume SMA20 > 0, one position at a time). A random entry fires on each flat eligible bar with probability q = (the signal's trades on that stock) / (flat eligible bars in the signal's run), so each stock keeps the signal's entry density. 200 seeds per row.

| Entries | Actual trades | Actual WR | Actual PF | Actual net | Random trades (median) | Random WR median [5%–95%] | Random PF median [5%–95%] | Random net median | Seeds with WR >= actual | ΔWR vs median | ΔPF vs median |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **ONE (BO \| PB \| TR)** | 3,637 | 63.7% | 2.28 | +22,241% | 3,459 | 59.9% [59.0–61.1] | 1.78 [1.67–1.89] | +15,305% | 0 / 200 | +3.8 | +0.50 |
| BO only | 2,379 | 66.5% | 2.71 | +18,010% | 2,273 | 60.1% [58.7–61.6] | 1.78 [1.65–1.95] | +10,146% | 0 / 200 | +6.4 | +0.93 |
| PB only | 1,866 | 61.9% | 1.94 | +9,357% | 1,840 | 59.9% [58.2–61.6] | 1.77 [1.60–1.92] | +7,951% | 7 / 200 | +2.0 | +0.17 |
| TR only | 1,505 | 61.7% | 1.90 | +6,859% | 1,464 | 60.2% [58.1–62.2] | 1.78 [1.59–1.96] | +6,425% | 20 / 200 | +1.5 | +0.12 |

**Verdict (rule: ONE beats the random median by >= 5 WR points AND >= 0.3 PF): FAIL** (ΔWR +3.8 pts, ΔPF +0.50). Label: in-sample universe and years; the random control removes the entry, not the data snooping.

## Test 2: anchored yearly walk-forward (out-of-sample for the parameter choice)

For each test year Y (2010–2026): every one of the 81 combinations is scored on the trades **closed before Y-01-01** (all years from 2001). Pick = highest PF among combinations with training WR >= 60% and n >= 100 (ties: higher WR); none qualifying -> the frozen default 3/3/20/120 (flagged). The pick is then scored on the trades **opened in Y**. Trades come from one full-history run per combination: every series and the ICT engine are causal, so a trade closed before Y used bars before Y only.

| Test year | Pick (tAtr/sAtr/SMA/look) | Train n | Train WR | Train PF | OOS trades | OOS WR | OOS PF | OOS net % | Default in Y: n / WR / PF |
|---|---|---|---|---|---|---|---|---|---|
| 2010 | 2/3.5/30/90 | 624 | 68.1% | 4.09 | 118 | 67.8% | 1.63 | +237 | 107 / 63.6% / 1.42 |
| 2011 | 2/3.5/30/90 | 725 | 68.6% | 3.89 | 46 | 41.3% | 0.45 | -175 | 45 / 46.7% / 0.58 |
| 2012 | 2/3.5/30/90 | 791 | 66.8% | 3.43 | 124 | 74.2% | 2.72 | +634 | 108 / 67.6% / 1.81 |
| 2013 | 2/3.5/30/90 | 910 | 67.7% | 3.40 | 134 | 72.4% | 5.17 | +1,228 | 135 / 71.1% / 3.67 |
| 2014 | 2/3.5/30/90 | 1,019 | 67.4% | 3.24 | 150 | 50.0% | 1.17 | +143 | 149 / 50.3% / 1.31 |
| 2015 | 2/3.5/30/90 | 1,190 | 65.9% | 3.09 | 78 | 35.9% | 0.45 | -340 | 74 / 28.4% / 0.50 |
| 2016 | 2/3/30/90 | 1,294 | 62.4% | 2.83 | 169 | 63.9% | 3.17 | +1,274 | 169 / 57.4% / 2.10 |
| 2017 | 2/3/30/90 | 1,440 | 61.7% | 2.71 | 218 | 69.7% | 3.69 | +1,549 | 224 / 71.9% / 3.04 |
| 2018 | 2/3/30/90 | 1,664 | 62.9% | 2.86 | 145 | 53.1% | 1.25 | +165 | 131 / 54.2% / 1.16 |
| 2019 | 2/3/30/90 | 1,826 | 62.3% | 2.72 | 168 | 45.2% | 0.54 | -432 | 143 / 46.2% / 0.59 |
| 2020 | 2/3.5/30/90 | 1,937 | 63.3% | 2.52 | 200 | 68.0% | 3.44 | +1,816 | 200 / 67.5% / 3.03 |
| 2021 | 2/3.5/30/90 | 2,127 | 63.3% | 2.52 | 213 | 65.7% | 2.12 | +1,176 | 209 / 59.8% / 1.90 |
| 2022 | 2/3.5/30/90 | 2,343 | 63.8% | 2.55 | 193 | 65.8% | 2.82 | +1,463 | 193 / 63.7% / 2.11 |
| 2023 | 2/3.5/30/90 | 2,506 | 63.4% | 2.43 | 268 | 74.3% | 4.01 | +2,543 | 278 / 70.9% / 3.49 |
| 2024 | 2/3.5/30/90 | 2,797 | 64.6% | 2.55 | 258 | 63.6% | 2.10 | +1,204 | 264 / 61.0% / 1.70 |
| 2025 | 2/3.5/30/90 | 3,065 | 64.7% | 2.58 | 297 | 65.0% | 3.20 | +1,927 | 305 / 66.6% / 2.75 |
| 2026 | 2/3.5/30/90 | 3,336 | 64.9% | 2.61 | 236 | 64.8% | 3.26 | +1,674 | 248 / 70.2% / 3.08 |

| Pooled 2010–2026 | Trades | Won | Lost | Win Rate | PF | Avg Return | Avg R | Total Win | Total Loss | Net | Losing Streak | Max DD |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Frozen default 3/3/20/120 (same years; in-sample choice) | 2,982 | 1,867 | 1,115 | 62.6% | 2.08 | +5.22% | +0.48 | +29,990% | -14,411% | +15,579% | 11 | -828% |
| **Walk-forward picks (OOS)** | 3,015 | 1,916 | 1,099 | 63.5% | 2.37 | +5.33% | +0.44 | +27,824% | -11,740% | +16,084% | 16 | -853% |
| default → walk-forward | 2,982 → **3,015** | 1,867 → **1,916** | 1,115 → **1,099** | 62.6% → **63.5%** 🟢⬆ | 2.08 → **2.37** 🟢⬆ | +5.22% → **+5.33%** 🟢⬆ | +0.48 → **+0.44** 🔴⬇ | +29,990% → **+27,824%** 🔴⬇ | -14,411% → **-11,740%** 🟢⬆ | +15,579% → **+16,084%** 🟢⬆ | 11 → **16** 🔴⬇ | -828% → **-853%** 🔴⬇ |

Pick stability: 2/3.5/30/90 x13, 2/3/30/90 x4.

**Verdict (rule: pooled OOS WR >= 62% and PF >= 2.0): PASS** (WR 63.5%, PF 2.37, 3,015 trades). Label: OOS for the parameter choice; the model family, the signals and the grid were designed on these same years, so this is not a clean OOS test of the model.

## Test 3: parameter sensitivity (81 combinations, EGX100 full history, in-sample)

Target ATR / stop ATR / SMA exit / BO lookback. **Bold** = default, ◆ = a one-step neighbour of the default.

| Params | Trades | WR | PF | Net % | Total loss % | Losing streak | Max DD % | Avg R |
|---|---|---|---|---|---|---|---|---|
| 2/2.5/15/90 | 4,512 | 65.0% | 2.35 | +21,587 | -16,028 | 13 | -710 | +0.51 |
| 2/2.5/15/120 | 4,338 | 64.4% | 2.27 | +20,010 | -15,769 | 13 | -657 | +0.49 |
| 2/2.5/15/150 | 4,219 | 64.5% | 2.28 | +19,514 | -15,266 | 12 | -608 | +0.49 |
| 2/2.5/20/90 | 4,253 | 63.1% | 2.44 | +21,954 | -15,205 | 14 | -672 | +0.57 |
| 2/2.5/20/120 | 4,098 | 62.5% | 2.37 | +20,493 | -14,964 | 14 | -631 | +0.54 |
| 2/2.5/20/150 | 3,994 | 62.6% | 2.37 | +19,875 | -14,536 | 14 | -606 | +0.54 |
| 2/2.5/30/90 | 3,878 | 59.7% | 2.63 | +23,180 | -14,179 | 17 | -700 | +0.67 |
| 2/2.5/30/120 | 3,741 | 59.4% | 2.55 | +21,650 | -13,990 | 15 | -643 | +0.65 |
| 2/2.5/30/150 | 3,644 | 59.7% | 2.55 | +20,999 | -13,514 | 14 | -620 | +0.64 |
| 2/3/15/90 | 4,332 | 68.1% | 2.38 | +21,980 | -15,880 | 12 | -857 | +0.45 |
| 2/3/15/120 | 4,161 | 67.6% | 2.31 | +20,444 | -15,603 | 12 | -780 | +0.43 |
| 2/3/15/150 | 4,050 | 67.7% | 2.32 | +19,951 | -15,098 | 12 | -709 | +0.43 |
| 2/3/20/90 | 4,076 | 66.1% | 2.49 | +22,369 | -15,028 | 13 | -797 | +0.50 |
| 2/3/20/120 ◆ | 3,925 | 65.7% | 2.42 | +20,928 | -14,782 | 13 | -728 | +0.48 |
| 2/3/20/150 | 3,830 | 65.8% | 2.41 | +20,302 | -14,356 | 14 | -692 | +0.48 |
| 2/3/30/90 | 3,723 | 62.8% | 2.66 | +23,419 | -14,131 | 16 | -836 | +0.59 |
| 2/3/30/120 | 3,590 | 62.5% | 2.57 | +21,853 | -13,955 | 14 | -750 | +0.57 |
| 2/3/30/150 | 3,502 | 62.8% | 2.57 | +21,197 | -13,478 | 13 | -733 | +0.56 |
| 2/3.5/15/90 | 4,214 | 70.6% | 2.42 | +22,383 | -15,759 | 11 | -919 | +0.40 |
| 2/3.5/15/120 | 4,057 | 69.9% | 2.31 | +20,593 | -15,670 | 11 | -825 | +0.38 |
| 2/3.5/15/150 | 3,949 | 69.9% | 2.31 | +19,962 | -15,245 | 12 | -786 | +0.38 |
| 2/3.5/20/90 | 3,963 | 68.4% | 2.52 | +22,703 | -14,970 | 13 | -874 | +0.45 |
| 2/3.5/20/120 | 3,828 | 67.8% | 2.41 | +21,002 | -14,919 | 13 | -784 | +0.42 |
| 2/3.5/20/150 | 3,735 | 67.8% | 2.40 | +20,302 | -14,511 | 14 | -791 | +0.42 |
| 2/3.5/30/90 | 3,623 | 64.8% | 2.67 | +23,655 | -14,188 | 13 | -857 | +0.53 |
| 2/3.5/30/120 | 3,505 | 64.4% | 2.54 | +21,875 | -14,173 | 13 | -797 | +0.50 |
| 2/3.5/30/150 | 3,420 | 64.6% | 2.54 | +21,109 | -13,752 | 13 | -818 | +0.49 |
| 3/2.5/15/90 | 4,172 | 61.4% | 2.21 | +22,721 | -18,700 | 12 | -847 | +0.59 |
| 3/2.5/15/120 | 4,018 | 60.6% | 2.14 | +21,138 | -18,483 | 11 | -699 | +0.56 |
| 3/2.5/15/150 | 3,916 | 60.6% | 2.14 | +20,532 | -17,988 | 11 | -692 | +0.56 |
| 3/2.5/20/90 | 3,965 | 60.6% | 2.31 | +23,107 | -17,698 | 12 | -837 | +0.65 |
| 3/2.5/20/120 ◆ | 3,823 | 60.0% | 2.24 | +21,638 | -17,468 | 12 | -678 | +0.62 |
| 3/2.5/20/150 | 3,730 | 60.1% | 2.23 | +20,891 | -17,042 | 12 | -675 | +0.61 |
| 3/2.5/30/90 | 3,654 | 59.5% | 2.51 | +24,483 | -16,215 | 25 | -833 | +0.75 |
| 3/2.5/30/120 | 3,531 | 59.0% | 2.42 | +22,914 | -16,082 | 18 | -682 | +0.72 |
| 3/2.5/30/150 | 3,440 | 59.2% | 2.42 | +22,197 | -15,621 | 18 | -675 | +0.72 |
| 3/3/15/90 | 3,976 | 65.0% | 2.25 | +23,265 | -18,561 | 12 | -1,024 | +0.53 |
| 3/3/15/120 ◆ | 3,824 | 64.3% | 2.18 | +21,744 | -18,359 | 11 | -846 | +0.50 |
| 3/3/15/150 | 3,727 | 64.3% | 2.19 | +21,181 | -17,839 | 11 | -818 | +0.50 |
| 3/3/20/90 ◆ | 3,779 | 64.2% | 2.35 | +23,660 | -17,577 | 12 | -1,020 | +0.58 |
| **3/3/20/120** | 3,637 | 63.7% | 2.28 | +22,241 | -17,367 | 11 | -828 | +0.56 |
| 3/3/20/150 ◆ | 3,549 | 63.8% | 2.27 | +21,526 | -16,921 | 11 | -805 | +0.55 |
| 3/3/30/90 | 3,483 | 63.0% | 2.54 | +24,917 | -16,149 | 24 | -1,037 | +0.67 |
| 3/3/30/120 ◆ | 3,361 | 62.6% | 2.46 | +23,372 | -16,037 | 17 | -837 | +0.64 |
| 3/3/30/150 | 3,275 | 62.9% | 2.46 | +22,696 | -15,547 | 17 | -805 | +0.64 |
| 3/3.5/15/90 | 3,853 | 68.1% | 2.29 | +23,738 | -18,407 | 11 | -1,132 | +0.47 |
| 3/3.5/15/120 | 3,718 | 67.2% | 2.19 | +21,896 | -18,453 | 11 | -932 | +0.45 |
| 3/3.5/15/150 | 3,627 | 67.1% | 2.18 | +21,181 | -18,016 | 11 | -904 | +0.44 |
| 3/3.5/20/90 | 3,664 | 67.2% | 2.37 | +24,027 | -17,494 | 11 | -1,118 | +0.52 |
| 3/3.5/20/120 ◆ | 3,539 | 66.5% | 2.27 | +22,288 | -17,533 | 11 | -910 | +0.49 |
| 3/3.5/20/150 | 3,456 | 66.4% | 2.25 | +21,444 | -17,145 | 11 | -887 | +0.49 |
| 3/3.5/30/90 | 3,379 | 65.8% | 2.55 | +25,124 | -16,253 | 14 | -1,117 | +0.60 |
| 3/3.5/30/120 | 3,270 | 65.1% | 2.43 | +23,331 | -16,353 | 14 | -898 | +0.57 |
| 3/3.5/30/150 | 3,189 | 65.3% | 2.41 | +22,515 | -15,925 | 14 | -909 | +0.56 |
| 4/2.5/15/90 | 3,899 | 56.7% | 2.23 | +24,410 | -19,868 | 27 | -910 | +0.68 |
| 4/2.5/15/120 | 3,753 | 56.3% | 2.18 | +23,025 | -19,436 | 20 | -734 | +0.65 |
| 4/2.5/15/150 | 3,656 | 56.4% | 2.19 | +22,502 | -18,888 | 20 | -698 | +0.65 |
| 4/2.5/20/90 | 3,725 | 56.4% | 2.31 | +24,685 | -18,871 | 27 | -898 | +0.73 |
| 4/2.5/20/120 | 3,588 | 56.2% | 2.27 | +23,342 | -18,443 | 20 | -725 | +0.71 |
| 4/2.5/20/150 | 3,499 | 56.2% | 2.27 | +22,762 | -17,935 | 20 | -703 | +0.70 |
| 4/2.5/30/90 | 3,472 | 56.2% | 2.49 | +25,946 | -17,360 | 27 | -896 | +0.83 |
| 4/2.5/30/120 | 3,351 | 55.9% | 2.44 | +24,552 | -17,045 | 20 | -750 | +0.81 |
| 4/2.5/30/150 | 3,266 | 56.2% | 2.45 | +23,939 | -16,518 | 20 | -718 | +0.81 |
| 4/3/15/90 | 3,699 | 60.8% | 2.28 | +25,189 | -19,644 | 26 | -1,072 | +0.61 |
| 4/3/15/120 | 3,557 | 60.5% | 2.24 | +23,886 | -19,218 | 19 | -879 | +0.59 |
| 4/3/15/150 | 3,463 | 60.6% | 2.25 | +23,403 | -18,656 | 19 | -829 | +0.60 |
| 4/3/20/90 | 3,532 | 60.5% | 2.36 | +25,435 | -18,646 | 26 | -1,095 | +0.66 |
| 4/3/20/120 ◆ | 3,397 | 60.3% | 2.32 | +24,156 | -18,241 | 19 | -904 | +0.64 |
| 4/3/20/150 | 3,313 | 60.3% | 2.33 | +23,627 | -17,731 | 19 | -870 | +0.64 |
| 4/3/30/90 | 3,296 | 60.2% | 2.53 | +26,471 | -17,258 | 26 | -1,112 | +0.75 |
| 4/3/30/120 | 3,177 | 59.9% | 2.49 | +25,165 | -16,918 | 19 | -913 | +0.73 |
| 4/3/30/150 | 3,098 | 60.2% | 2.50 | +24,599 | -16,391 | 19 | -864 | +0.73 |
| 4/3.5/15/90 | 3,572 | 63.8% | 2.30 | +25,566 | -19,613 | 15 | -1,260 | +0.55 |
| 4/3.5/15/120 | 3,446 | 63.3% | 2.24 | +23,973 | -19,402 | 14 | -1,046 | +0.53 |
| 4/3.5/15/150 | 3,362 | 63.2% | 2.23 | +23,271 | -18,953 | 14 | -1,009 | +0.53 |
| 4/3.5/20/90 | 3,413 | 63.4% | 2.38 | +25,756 | -18,643 | 14 | -1,290 | +0.59 |
| 4/3.5/20/120 | 3,296 | 62.9% | 2.31 | +24,144 | -18,500 | 13 | -1,072 | +0.57 |
| 4/3.5/20/150 | 3,219 | 62.8% | 2.30 | +23,476 | -18,054 | 13 | -1,038 | +0.56 |
| 4/3.5/30/90 | 3,182 | 63.1% | 2.54 | +26,773 | -17,340 | 14 | -1,214 | +0.67 |
| 4/3.5/30/120 | 3,077 | 62.6% | 2.47 | +25,209 | -17,206 | 13 | -987 | +0.65 |
| 4/3.5/30/150 | 3,006 | 62.7% | 2.46 | +24,463 | -16,768 | 13 | -952 | +0.64 |

Whole grid: WR 55.9–70.6%, PF 2.14–2.67; 65 of 81 have WR >= 60% and PF >= 2.

Neighbours of the default:

| Default → neighbour | Trades | Won | Lost | Win Rate | PF | Avg Return | Avg R | Total Win | Total Loss | Net | Losing Streak | Max DD |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| 3/3/20/120 → 2/3/20/120 | 3,637 → **3,925** | 2,318 → **2,580** | 1,319 → **1,345** | 63.7% → **65.7%** 🟢⬆ | 2.28 → **2.42** 🟢⬆ | +6.12% → **+5.33%** 🔴⬇ | +0.56 → **+0.48** 🔴⬇ | +39,607% → **+35,710%** 🔴⬇ | -17,367% → **-14,782%** 🟢⬆ | +22,241% → **+20,928%** 🔴⬇ | 11 → **13** 🔴⬇ | -828% → **-728%** 🟢⬆ |
| 3/3/20/120 → 3/2.5/20/120 | 3,637 → **3,823** | 2,318 → **2,295** | 1,319 → **1,528** | 63.7% → **60.0%** 🔴⬇ | 2.28 → **2.24** 🔴⬇ | +6.12% → **+5.66%** 🔴⬇ | +0.56 → **+0.62** 🟢⬆ | +39,607% → **+39,106%** 🔴⬇ | -17,367% → **-17,468%** 🔴⬇ | +22,241% → **+21,638%** 🔴⬇ | 11 → **12** 🔴⬇ | -828% → **-678%** 🟢⬆ |
| 3/3/20/120 → 3/3/15/120 | 3,637 → **3,824** | 2,318 → **2,458** | 1,319 → **1,366** | 63.7% → **64.3%** 🟢⬆ | 2.28 → **2.18** 🔴⬇ | +6.12% → **+5.69%** 🔴⬇ | +0.56 → **+0.50** 🔴⬇ | +39,607% → **+40,103%** 🟢⬆ | -17,367% → **-18,359%** 🔴⬇ | +22,241% → **+21,744%** 🔴⬇ | 11 → **11** | -828% → **-846%** 🔴⬇ |
| 3/3/20/120 → 3/3/20/90 | 3,637 → **3,779** | 2,318 → **2,428** | 1,319 → **1,351** | 63.7% → **64.2%** 🟢⬆ | 2.28 → **2.35** 🟢⬆ | +6.12% → **+6.26%** 🟢⬆ | +0.56 → **+0.58** 🟢⬆ | +39,607% → **+41,238%** 🟢⬆ | -17,367% → **-17,577%** 🔴⬇ | +22,241% → **+23,660%** 🟢⬆ | 11 → **12** 🔴⬇ | -828% → **-1,020%** 🔴⬇ |
| 3/3/20/120 → 3/3/20/150 | 3,637 → **3,549** | 2,318 → **2,264** | 1,319 → **1,285** | 63.7% → **63.8%** 🟢⬆ | 2.28 → **2.27** 🔴⬇ | +6.12% → **+6.07%** 🔴⬇ | +0.56 → **+0.55** 🔴⬇ | +39,607% → **+38,447%** 🔴⬇ | -17,367% → **-16,921%** 🟢⬆ | +22,241% → **+21,526%** 🔴⬇ | 11 → **11** | -828% → **-805%** 🟢⬆ |
| 3/3/20/120 → 3/3/30/120 | 3,637 → **3,361** | 2,318 → **2,103** | 1,319 → **1,258** | 63.7% → **62.6%** 🔴⬇ | 2.28 → **2.46** 🟢⬆ | +6.12% → **+6.95%** 🟢⬆ | +0.56 → **+0.64** 🟢⬆ | +39,607% → **+39,409%** 🔴⬇ | -17,367% → **-16,037%** 🟢⬆ | +22,241% → **+23,372%** 🟢⬆ | 11 → **17** 🔴⬇ | -828% → **-837%** 🔴⬇ |
| 3/3/20/120 → 3/3.5/20/120 | 3,637 → **3,539** | 2,318 → **2,352** | 1,319 → **1,187** | 63.7% → **66.5%** 🟢⬆ | 2.28 → **2.27** 🔴⬇ | +6.12% → **+6.30%** 🟢⬆ | +0.56 → **+0.49** 🔴⬇ | +39,607% → **+39,821%** 🟢⬆ | -17,367% → **-17,533%** 🔴⬇ | +22,241% → **+22,288%** 🟢⬆ | 11 → **11** | -828% → **-910%** 🔴⬇ |
| 3/3/20/120 → 4/3/20/120 | 3,637 → **3,397** | 2,318 → **2,047** | 1,319 → **1,350** | 63.7% → **60.3%** 🔴⬇ | 2.28 → **2.32** 🟢⬆ | +6.12% → **+7.11%** 🟢⬆ | +0.56 → **+0.64** 🟢⬆ | +39,607% → **+42,397%** 🟢⬆ | -17,367% → **-18,241%** 🔴⬇ | +22,241% → **+24,156%** 🟢⬆ | 11 → **19** 🔴⬇ | -828% → **-904%** 🔴⬇ |

**Verdict (rule: every one-step neighbour has WR >= 60% and PF >= 2): PASS**. Label: in-sample.

## Test 4: the stocks outside EGX30/EGX70 (quasi-out-of-sample)

197 stocks in `egx-div-extra` (not in UNIVERSE); thin = under 262 bars or median turnover (close x volume, last 250 bars) under 100,000 EGP (the `isThin` rule of `extra-dry-run.mjs`): 72 thin, **125 liquid**. These stocks were dry-run once in aggregate (extra-dry-run.mjs) and never used for tuning.

| Set | Trades | Won | Lost | Win Rate | PF | Avg Return | Avg R | Total Win | Total Loss | Net | Losing Streak | Max DD |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| EGX100 (in-sample reference) | 3,637 | 2,318 | 1,319 | 63.7% | 2.28 | +6.12% | +0.56 | +39,607% | -17,367% | +22,241% | 11 | -828% |
| **Extra, liquid (125 stocks)** | 4,143 | 2,718 | 1,425 | 65.6% | 2.60 | +7.29% | +0.62 | +49,088% | -18,891% | +30,198% | 17 | -1,127% |
| Extra, thin (72, for information) | 468 | 278 | 190 | 59.4% | 1.56 | +2.71% | +0.31 | +3,548% | -2,278% | +1,271% | 8 | -231% |
| EGX100 → extra liquid | 3,637 → **4,143** | 2,318 → **2,718** | 1,319 → **1,425** | 63.7% → **65.6%** 🟢⬆ | 2.28 → **2.60** 🟢⬆ | +6.12% → **+7.29%** 🟢⬆ | +0.56 → **+0.62** 🟢⬆ | +39,607% → **+49,088%** 🟢⬆ | -17,367% → **-18,891%** 🔴⬇ | +22,241% → **+30,198%** 🟢⬆ | 11 → **17** 🔴⬇ | -828% → **-1,127%** 🔴⬇ |

Liquid stocks with at least one trade: 124; net-profitable: 119 (96.0%). Worst: FERC -55%, PHGC -40%, UBEE -14%, TORA -11%, GGRN -5%.

Without the top 5% of winners: WR 64.4%, PF 1.97, net +18,383%. Without the best stock (SMFR): WR 65.5%, PF 2.58.

**Verdict (rule: liquid extra stocks WR >= 60% and >= 60% of stocks net-profitable): PASS** (WR 65.6%, 96.0% of stocks profitable). Label: quasi-out-of-sample (seen once in aggregate, not tuned).

## Test 5: realistic fills and costs (in-sample)

(a) slippage per side: 0.1% on EGX30 names, 0.2% on EGX70 names, on entry and on both exit legs, on top of the 0.30% commission; (b) the target fills only if the high exceeds it by max(one tick, 0.1%) (filled at the target); (c) entry at the next bar's open instead of the signal close (stop and target re-anchored on that fill with the signal bar's ATR; exit timing unchanged).

| Baseline → variant | Trades | Won | Lost | Win Rate | PF | Avg Return | Avg R | Total Win | Total Loss | Net | Losing Streak | Max DD |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| slip | 3,637 → **3,637** | 2,318 → **2,306** | 1,319 → **1,331** | 63.7% → **63.4%** 🔴⬇ | 2.28 → **2.18** 🔴⬇ | +6.12% → **+5.76%** 🔴⬇ | +0.56 → **+0.52** 🔴⬇ | +39,607% → **+38,712%** 🔴⬇ | -17,367% → **-17,749%** 🔴⬇ | +22,241% → **+20,962%** 🔴⬇ | 11 → **12** 🔴⬇ | -828% → **-903%** 🔴⬇ |
| tgtBuf | 3,637 → **3,590** | 2,318 → **2,247** | 1,319 → **1,343** | 63.7% → **62.6%** 🔴⬇ | 2.28 → **2.23** 🔴⬇ | +6.12% → **+6.15%** 🟢⬆ | +0.56 → **+0.56** | +39,607% → **+39,955%** 🟢⬆ | -17,367% → **-17,881%** 🔴⬇ | +22,241% → **+22,074%** 🔴⬇ | 11 → **14** 🔴⬇ | -828% → **-904%** 🔴⬇ |
| nextOpen | 3,637 → **3,643** | 2,318 → **2,300** | 1,319 → **1,343** | 63.7% → **63.1%** 🔴⬇ | 2.28 → **2.18** 🔴⬇ | +6.12% → **+5.78%** 🔴⬇ | +0.56 → **+0.53** 🔴⬇ | +39,607% → **+38,876%** 🔴⬇ | -17,367% → **-17,806%** 🔴⬇ | +22,241% → **+21,070%** 🔴⬇ | 11 → **11** | -828% → **-830%** 🔴⬇ |
| combined | 3,637 → **3,595** | 2,318 → **2,218** | 1,319 → **1,377** | 63.7% → **61.7%** 🔴⬇ | 2.28 → **2.06** 🔴⬇ | +6.12% → **+5.52%** 🔴⬇ | +0.56 → **+0.51** 🔴⬇ | +39,607% → **+38,533%** 🔴⬇ | -17,367% → **-18,674%** 🔴⬇ | +22,241% → **+19,858%** 🔴⬇ | 11 → **14** 🔴⬇ | -828% → **-987%** 🔴⬇ |

**Verdict (rule: combined WR drops <= 3 points): PASS** (WR 63.7% → 61.7%, drop 2.0 pts; PF 2.28 → 2.06). Label: in-sample.

## Test 6: regime and loss profile (in-sample, no pass rule)

### By entry year

| Year | Trades | Won | Lost | Win Rate | PF | Avg Return | Avg R | Total Win | Total Loss | Net | Losing Streak | Max DD |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| 2002 | 20 | 9 | 11 | 45.0% | 1.20 | +0.91% | +0.15 | +110% | -91% | +18% | 4 | -35% |
| 2003 | 66 | 45 | 21 | 68.2% | 2.43 | +4.97% | +0.55 | +558% | -230% | +328% | 7 | -60% |
| 2004 | 69 | 52 | 17 | 75.4% | 5.61 | +8.43% | +0.95 | +708% | -126% | +582% | 5 | -48% |
| 2005 | 114 | 98 | 16 | 86.0% | 13.60 | +19.55% | +1.95 | +2,406% | -177% | +2,229% | 2 | -28% |
| 2006 | 81 | 52 | 29 | 64.2% | 3.72 | +14.55% | +1.11 | +1,612% | -434% | +1,178% | 4 | -102% |
| 2007 | 102 | 71 | 31 | 69.6% | 3.81 | +11.74% | +1.12 | +1,623% | -425% | +1,197% | 4 | -82% |
| 2008 | 84 | 41 | 43 | 48.8% | 0.96 | -0.39% | -0.02 | +747% | -780% | -33% | 7 | -492% |
| 2009 | 119 | 83 | 36 | 69.7% | 2.68 | +9.77% | +0.64 | +1,855% | -692% | +1,163% | 5 | -121% |
| 2010 | 107 | 68 | 39 | 63.6% | 1.42 | +1.92% | +0.20 | +697% | -492% | +205% | 3 | -71% |
| 2011 | 45 | 21 | 24 | 46.7% | 0.58 | -2.78% | -0.23 | +172% | -297% | -125% | 4 | -129% |
| 2012 | 108 | 73 | 35 | 67.6% | 1.81 | +4.17% | +0.50 | +1,006% | -556% | +451% | 5 | -188% |
| 2013 | 135 | 96 | 39 | 71.1% | 3.67 | +7.95% | +0.79 | +1,476% | -402% | +1,074% | 4 | -112% |
| 2014 | 149 | 75 | 74 | 50.3% | 1.31 | +1.76% | +0.22 | +1,108% | -845% | +263% | 6 | -150% |
| 2015 | 74 | 21 | 53 | 28.4% | 0.50 | -4.00% | -0.43 | +299% | -595% | -296% | 8 | -300% |
| 2016 | 169 | 97 | 72 | 57.4% | 2.10 | +5.72% | +0.46 | +1,842% | -876% | +967% | 8 | -229% |
| 2017 | 224 | 161 | 63 | 71.9% | 3.04 | +7.10% | +0.69 | +2,369% | -778% | +1,590% | 5 | -101% |
| 2018 | 131 | 71 | 60 | 54.2% | 1.16 | +0.95% | +0.12 | +925% | -801% | +124% | 9 | -324% |
| 2019 | 143 | 66 | 77 | 46.2% | 0.59 | -2.82% | -0.21 | +569% | -972% | -403% | 11 | -595% |
| 2020 | 200 | 135 | 65 | 67.5% | 3.03 | +9.49% | +0.61 | +2,831% | -933% | +1,898% | 4 | -169% |
| 2021 | 209 | 125 | 84 | 59.8% | 1.90 | +5.45% | +0.39 | +2,404% | -1,264% | +1,140% | 5 | -297% |
| 2022 | 193 | 123 | 70 | 63.7% | 2.11 | +5.96% | +0.59 | +2,190% | -1,039% | +1,150% | 7 | -404% |
| 2023 | 278 | 197 | 81 | 70.9% | 3.49 | +9.87% | +0.80 | +3,845% | -1,100% | +2,744% | 7 | -313% |
| 2024 | 264 | 161 | 103 | 61.0% | 1.70 | +3.90% | +0.38 | +2,502% | -1,472% | +1,030% | 11 | -523% |
| 2025 | 305 | 203 | 102 | 66.6% | 2.75 | +6.42% | +0.61 | +3,078% | -1,119% | +1,960% | 9 | -138% |
| 2026 | 248 | 174 | 74 | 70.2% | 3.08 | +7.29% | +0.82 | +2,677% | -870% | +1,808% | 9 | -264% |
| **All** | 3,637 | 2,318 | 1,319 | 63.7% | 2.28 | +6.12% | +0.56 | +39,607% | -17,367% | +22,241% | 11 | -828% |

### By EGX30 regime at entry (index close vs its SMA200 on the signal date)

| Regime | Trades | Won | Lost | Win Rate | PF | Avg Return | Avg R | Total Win | Total Loss | Net | Losing Streak | Max DD |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| EGX30 above SMA200 | 2,883 | 1,844 | 1,039 | 64.0% | 2.27 | +5.94% | +0.58 | +30,598% | -13,476% | +17,122% | 11 | -814% |
| EGX30 below SMA200 | 754 | 474 | 280 | 62.9% | 2.32 | +6.79% | +0.47 | +9,009% | -3,890% | +5,119% | 8 | -262% |

### Monte Carlo: 10,000 shuffles of the trade order (summed %)

| Measure | Actual (entry order) | Shuffled median | Shuffled 95th pct (worse) | Actual is milder than |
|---|---|---|---|---|
| Longest losing streak | 11 | 7 | 10 | 1.3% of shuffles are longer |
| Max drawdown | -828% | -170% | -237% | 0.0% of shuffles are deeper |

### Concentration: without the top 5% of winners (116 trades)

| Set | Trades | Won | Lost | Win Rate | PF | Avg Return | Avg R | Total Win | Total Loss | Net | Losing Streak | Max DD |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| ONE, all trades | 3,637 | 2,318 | 1,319 | 63.7% | 2.28 | +6.12% | +0.56 | +39,607% | -17,367% | +22,241% | 11 | -828% |
| ONE without the top 5% of winners | 3,521 | 2,202 | 1,319 | 62.5% | 1.71 | +3.51% | +0.35 | +29,708% | -17,367% | +12,341% | 11 | -828% |
| ONE: all → without top 5% | 3,637 → **3,521** | 2,318 → **2,202** | 1,319 → **1,319** | 63.7% → **62.5%** 🔴⬇ | 2.28 → **1.71** 🔴⬇ | +6.12% → **+3.51%** 🔴⬇ | +0.56 → **+0.35** 🔴⬇ | +39,607% → **+29,708%** 🔴⬇ | -17,367% → **-17,367%** | +22,241% → **+12,341%** 🔴⬇ | 11 → **11** | -828% → **-828%** |
| ICT EGX Daily (PB + TR), all trades (reference) | 4,259 | 1,895 | 2,364 | 44.5% | 1.77 | +2.97% | +0.44 | +28,960% | -16,320% | +12,640% | 28 | -616% |
| ICT EGX Daily without its top 5% of winners | 4,164 | 1,800 | 2,364 | 43.2% | 1.38 | +1.48% | +0.26 | +22,480% | -16,320% | +6,160% | 28 | -683% |
| ICT without top 5% → ONE without top 5% | 4,164 → **3,521** | 1,800 → **2,202** | 2,364 → **1,319** | 43.2% → **62.5%** 🟢⬆ | 1.38 → **1.71** 🟢⬆ | +1.48% → **+3.51%** 🟢⬆ | +0.26 → **+0.35** 🟢⬆ | +22,480% → **+29,708%** 🟢⬆ | -16,320% → **-17,367%** 🔴⬇ | +6,160% → **+12,341%** 🟢⬆ | 28 → **11** 🟢⬆ | -683% → **-828%** 🔴⬇ |

Avg R for ICT is the engine net R (its own stop distance); for ONE it is the % result over the 3-ATR stop distance.

### Loss autopsy (losing trades by exit)

| Exit of the trade | Losers | Share | Avg loss % | Total loss % | Avg R |
|---|---|---|---|---|---|
| Stop | 1208 | 91.6% | -13.92 | -16,820 | -1.19 |
| Target, then close < SMA20 | 49 | 3.7% | -1.00 | -49 | -0.12 |
| 120-bar cap | 45 | 3.4% | -8.66 | -390 | -0.43 |
| Target, then Stop | 17 | 1.3% | -6.33 | -108 | -0.82 |
| **All losers** | 1319 | 100% | -13.17 | -17,367 | -1.12 |

<!-- run time 21 s -->
