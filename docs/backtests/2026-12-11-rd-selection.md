# EGX redesign, track 1 "selection": which ONE signals to take

Protocol: `2026-12-11-egx-redesign-protocol.md` (binding). Script: `tools/backtest/rd-selection.mjs`.

## Verdict

**Both finalists FAIL the protocol gate.** Neither goes to EXAM under the protocol (EXAM is for PASS or PROMISING only).

- **F1 (market breadth ≥ 50% above SMA50 AND shadow-ONE equity not below its 50-day SMA): FAIL.** On CONFIRM-1 it is
  *promising (safer, less profit)*: WR 65.9→66.1%, total loss −7,798→−6,039%, avg loser −13.47→−12.71%, streak 11→9,
  DD −687→−352%, PF 2.50→2.67, but net without the top 5% of winners drops (+6,836→+5,982%). On CONFIRM-2 the drawdown is
  7 points deeper (−379→−386%), so rule 3 fails, and net w/o top 5% drops again.
- **F2 (market breadth ≥ 50% above SMA50 alone): FAIL.** CONFIRM-1 *promising*: WR 66.8%, total loss −18%, streak 9,
  DD −391%, PF 2.71. CONFIRM-2: WR 67.1→68.9% and total loss −24%, but the losing streak gets longer (9→12) and DD deeper
  (−379→−453%).
- Plain reading: a market-breadth gate reliably cuts the number of losers and the total loss (−18 to −29% on both
  confirm sets) and lifts WR by 0.2–1.8 points and PF by 0.17–0.32. But it mostly does that by trading less: winners are
  cut almost as much, so profit without the top winners falls, and on the extra stocks the losing streak or drawdown does
  not improve. It is not the step to 75% WR; the best DISCOVERY variant reached 65.8%.
- Multiple testing: 32 variants on DISCOVERY (26 singles, 6 pairs), cap 40.

## Design (pre-declared 2026-12-11, committed before any variant result was read)

- **Trade mechanics = ONE exactly** (`simSel` = `simOne` 3/3/20/120, base fills, plus a gate). A gate decides at the
  signal close whether the signal is taken; a skipped signal leaves the stock flat, so its next signal can be taken.
  With no gate the trades equal `simOne` (= `runBo(ONE_CFG)`) trade for trade (checked on every run and in the tests).
- **Market inputs come from the UNIVERSE (EGX30/EGX70, 101 stocks) only**, for every set (CONFIRM-2/EXAM stocks are gated
  by the same market state). The *shadow ONE* is unfiltered ONE on the UNIVERSE; only its trades closed strictly before
  the signal date are used. Breadth/rank on a date needs ≥ 10 measurable UNIVERSE stocks, otherwise the filter passes.
- **26 single filters** (ids fixed in the script):

| Id | Family | Filter (take the signal only if ...) |
|---|---|---|
| A1–A4 | breadth | % of UNIVERSE above SMA50 ≥ 40 / ≥ 50; above SMA200 ≥ 40 / ≥ 50 |
| A5 | breadth | % of UNIVERSE with a new 120-bar closing high in the last 20 bars ≥ 10 |
| A6 | breadth | % above SMA50 is higher than 10 bars ago |
| B1–B4 | relative strength | 6-month / 12-month return rank vs UNIVERSE ≥ 50th / ≥ 70th percentile |
| B5 | relative strength | 6-month return > EGX30's 6-month return |
| B6 | trend | close > SMA200 and SMA200 rising (vs 20 bars ago) |
| C1–C3 | loss cluster | not ≥ 4 / 6 / 10 shadow-ONE full stop-outs in the last 10 / 20 / 30 market days |
| C4–C5 | equity curve | shadow-ONE closed-trade equity not below its 50 / 100-day SMA |
| C6 | equity curve | WR of the last 20 closed shadow-ONE trades ≥ 50% |
| D1–D3 | volatility | stock ATR% percentile in its own last 250 bars ≤ 80 / ≤ 60 / ≥ 20 |
| D4–D5 | volatility | EGX30 20-day realized-vol percentile (last 500 days) ≤ 80 / ≤ 60 |
| E1 | signal type | BO only when % above SMA50 ≥ 50 (PB/TR always) |
| E2 | signal type | PB/TR only when % above SMA50 ≥ 50 (BO always) |
| E3 | signal type | TR signals not taken |

- **Pairs:** the 5 eligible singles with the highest DISCOVERY WR (if fewer than 2 are eligible: the 5 highest-WR singles
  with trades ≥ 50% of ONE); every pair of them from different families (≤ 10). Total ≤ 36 variants (cap 40).
- **Eligible on DISCOVERY** = vs ONE on DISCOVERY: total loss and average loser not larger (rule 2), streak not longer and
  DD not deeper (rule 3), trades ≥ 50% (rule 6).
- **Finalists (DISCOVERY only):** F1 = the eligible variant with the highest WR. F2 = among the other eligible variants
  with WR ≥ ONE's DISCOVERY WR + 2 pts, the highest net after removing the top 5% of winners. None eligible → no finalist.
- Then the finalists are written into `FINALISTS` in the script and committed; CONFIRM-1 and CONFIRM-2 are run once each
  and judged with the protocol's 7-rule gate vs ONE on the same set (CONFIRM-2 = OPEN extras, point-in-time liquidity
  filter `liquidAt` on the trade's entry bar, the same for ONE and the finalist). EXAM symbols are never loaded here.

## DISCOVERY results (EGX30/EGX70, trades opened before 2020-01-01; in-sample)

`node tools/backtest/rd-selection.mjs --phase discovery --data G:/tradingViewIndicator/data/egx-div`

Engine check: simSel(no gate) vs simOne(3/3/20/120) on UNIVERSE: 3637 vs 3637 trades, 0 differ: **identical**.

### ONE on DISCOVERY

| Set | Trades | W / L | WR | PF | Total Win | Total Loss | Net | Avg Loss | Streak | Max DD | Net w/o top 5% |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| ONE, DISCOVERY | 1,940 | 1,200 / 740 | 61.9% | 2.10 | +20,080% | -9,568% | +10,511% | -12.93% | 11 | -698% | +5,513% |

### Every variant on DISCOVERY (32 variants; cap 40)

| ONE → variant | Trades | W / L | WR | PF | Total Win | Total Loss | Net | Avg Loss | Streak | Max DD | Net w/o top 5% |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| A1 ✔: A1 % UNIVERSE above SMA50 ≥ 40 | 1,940 → **1,715** | 1,200 / 740 → **1,087 / 628** | 61.9% → **63.4%** 🟢⬆ | 2.10 → **2.25** 🟢⬆ | +20,080% → **+18,087%** 🔴⬇ | -9,568% → **-8,048%** 🟢⬆ | +10,511% → **+10,040%** 🔴⬇ | -12.93% → **-12.81%** 🟢⬆ | 11 | -698% → **-564%** 🟢⬆ | +5,513% → **+5,626%** 🟢⬆ |
| A2 ✔: A2 % UNIVERSE above SMA50 ≥ 50 | 1,940 → **1,568** | 1,200 / 740 → **1,022 / 546** | 61.9% → **65.2%** 🟢⬆ | 2.10 → **2.47** 🟢⬆ | +20,080% → **+17,106%** 🔴⬇ | -9,568% → **-6,914%** 🟢⬆ | +10,511% → **+10,191%** 🔴⬇ | -12.93% → **-12.66%** 🟢⬆ | 11 → **9** 🟢⬆ | -698% → **-520%** 🟢⬆ | +5,513% → **+5,945%** 🟢⬆ |
| A3 ✔: A3 % UNIVERSE above SMA200 ≥ 40 | 1,940 → **1,593** | 1,200 / 740 → **1,027 / 566** | 61.9% → **64.5%** 🟢⬆ | 2.10 → **2.38** 🟢⬆ | +20,080% → **+17,084%** 🔴⬇ | -9,568% → **-7,175%** 🟢⬆ | +10,511% → **+9,909%** 🔴⬇ | -12.93% → **-12.68%** 🟢⬆ | 11 → **9** 🟢⬆ | -698% → **-437%** 🟢⬆ | +5,513% → **+5,779%** 🟢⬆ |
| A4 ✔: A4 % UNIVERSE above SMA200 ≥ 50 | 1,940 → **1,477** | 1,200 / 740 → **963 / 514** | 61.9% → **65.2%** 🟢⬆ | 2.10 → **2.44** 🟢⬆ | +20,080% → **+16,244%** 🔴⬇ | -9,568% → **-6,645%** 🟢⬆ | +10,511% → **+9,599%** 🔴⬇ | -12.93% | 11 → **8** 🟢⬆ | -698% → **-348%** 🟢⬆ | +5,513% → **+5,636%** 🟢⬆ |
| A5 ✔: A5 % UNIVERSE with a new 120-bar closing high in the last 20 bars ≥ 10 | 1,940 → **1,571** | 1,200 / 740 → **1,002 / 569** | 61.9% → **63.8%** 🟢⬆ | 2.10 → **2.32** 🟢⬆ | +20,080% → **+16,789%** 🔴⬇ | -9,568% → **-7,249%** 🟢⬆ | +10,511% → **+9,540%** 🔴⬇ | -12.93% → **-12.74%** 🟢⬆ | 11 → **9** 🟢⬆ | -698% → **-452%** 🟢⬆ | +5,513% → **+5,387%** 🔴⬇ |
| A6: A6 % above SMA50 higher than 10 bars ago | 1,940 → **1,547** | 1,200 / 740 → **974 / 573** | 61.9% → **63.0%** 🟢⬆ | 2.10 → **2.21** 🟢⬆ | +20,080% → **+16,487%** 🔴⬇ | -9,568% → **-7,451%** 🟢⬆ | +10,511% → **+9,036%** 🔴⬇ | -12.93% → **-13.00%** 🔴⬇ | 11 → **9** 🟢⬆ | -698% → **-510%** 🟢⬆ | +5,513% → **+5,114%** 🔴⬇ |
| B1: B1 6-month return rank vs UNIVERSE ≥ 50th pct | 1,940 → **1,441** | 1,200 / 740 → **878 / 563** | 61.9% → **60.9%** 🔴⬇ | 2.10 → **2.01** 🔴⬇ | +20,080% → **+15,074%** 🔴⬇ | -9,568% → **-7,515%** 🟢⬆ | +10,511% → **+7,559%** 🔴⬇ | -12.93% → **-13.35%** 🔴⬇ | 11 → **12** 🔴⬇ | -698% → **-655%** 🟢⬆ | +5,513% → **+3,629%** 🔴⬇ |
| B2: B2 6-month return rank vs UNIVERSE ≥ 70th pct | 1,940 → **1,036** | 1,200 / 740 → **636 / 400** | 61.9% → **61.4%** 🔴⬇ | 2.10 → **2.05** 🔴⬇ | +20,080% → **+11,314%** 🔴⬇ | -9,568% → **-5,529%** 🟢⬆ | +10,511% → **+5,786%** 🔴⬇ | -12.93% → **-13.82%** 🔴⬇ | 11 → **9** 🟢⬆ | -698% → **-447%** 🟢⬆ | +5,513% → **+2,838%** 🔴⬇ |
| B3: B3 12-month return rank vs UNIVERSE ≥ 50th pct | 1,940 → **1,325** | 1,200 / 740 → **821 / 504** | 61.9% → **62.0%** 🟢⬆ | 2.10 → **2.17** 🟢⬆ | +20,080% → **+14,436%** 🔴⬇ | -9,568% → **-6,652%** 🟢⬆ | +10,511% → **+7,783%** 🔴⬇ | -12.93% → **-13.20%** 🔴⬇ | 11 | -698% → **-556%** 🟢⬆ | +5,513% → **+4,031%** 🔴⬇ |
| B4: B4 12-month return rank vs UNIVERSE ≥ 70th pct | 1,940 → **909** | 1,200 / 740 → **554 / 355** | 61.9% → **60.9%** 🔴⬇ | 2.10 → **2.11** 🟢⬆ | +20,080% → **+9,794%** 🔴⬇ | -9,568% → **-4,645%** 🟢⬆ | +10,511% → **+5,149%** 🔴⬇ | -12.93% → **-13.09%** 🔴⬇ | 11 → **7** 🟢⬆ | -698% → **-284%** 🟢⬆ | +5,513% → **+2,647%** 🔴⬇ |
| B5: B5 6-month return > EGX30 6-month return | 1,940 → **1,281** | 1,200 / 740 → **791 / 490** | 61.9% → **61.7%** 🔴⬇ | 2.10 → **2.09** 🔴⬇ | +20,080% → **+13,846%** 🔴⬇ | -9,568% → **-6,629%** 🟢⬆ | +10,511% → **+7,217%** 🔴⬇ | -12.93% → **-13.53%** 🔴⬇ | 11 → **10** 🟢⬆ | -698% → **-433%** 🟢⬆ | +5,513% → **+3,475%** 🔴⬇ |
| B6 ✔: B6 close > SMA200 and SMA200 > SMA200 20 bars ago | 1,940 → **1,365** | 1,200 / 740 → **871 / 494** | 61.9% → **63.8%** 🟢⬆ | 2.10 → **2.37** 🟢⬆ | +20,080% → **+14,607%** 🔴⬇ | -9,568% → **-6,159%** 🟢⬆ | +10,511% → **+8,448%** 🔴⬇ | -12.93% → **-12.47%** 🟢⬆ | 11 → **9** 🟢⬆ | -698% → **-363%** 🟢⬆ | +5,513% → **+4,881%** 🔴⬇ |
| C1: C1 pause if ≥ 4 shadow-ONE stop-outs in the last 10 days | 1,940 → **1,838** | 1,200 / 740 → **1,140 / 698** | 61.9% → **62.0%** 🟢⬆ | 2.10 → **2.12** 🟢⬆ | +20,080% → **+19,129%** 🔴⬇ | -9,568% → **-9,007%** 🟢⬆ | +10,511% → **+10,123%** 🔴⬇ | -12.93% → **-12.90%** 🟢⬆ | 11 → **12** 🔴⬇ | -698% → **-583%** 🟢⬆ | +5,513% → **+5,319%** 🔴⬇ |
| C2: C2 pause if ≥ 6 shadow-ONE stop-outs in the last 20 days | 1,940 → **1,738** | 1,200 / 740 → **1,082 / 656** | 61.9% → **62.3%** 🟢⬆ | 2.10 → **2.14** 🟢⬆ | +20,080% → **+18,199%** 🔴⬇ | -9,568% → **-8,487%** 🟢⬆ | +10,511% → **+9,712%** 🔴⬇ | -12.93% → **-12.94%** 🔴⬇ | 11 | -698% → **-577%** 🟢⬆ | +5,513% → **+5,126%** 🔴⬇ |
| C3 ✔: C3 pause if ≥ 10 shadow-ONE stop-outs in the last 30 days | 1,940 → **1,766** | 1,200 / 740 → **1,097 / 669** | 61.9% → **62.1%** 🟢⬆ | 2.10 → **2.15** 🟢⬆ | +20,080% → **+18,468%** 🔴⬇ | -9,568% → **-8,604%** 🟢⬆ | +10,511% → **+9,864%** 🔴⬇ | -12.93% → **-12.86%** 🟢⬆ | 11 | -698% → **-575%** 🟢⬆ | +5,513% → **+5,427%** 🔴⬇ |
| C4 ✔: C4 pause if shadow-ONE equity < its 50-day SMA | 1,940 → **1,456** | 1,200 / 740 → **935 / 521** | 61.9% → **64.2%** 🟢⬆ | 2.10 → **2.31** 🟢⬆ | +20,080% → **+15,500%** 🔴⬇ | -9,568% → **-6,700%** 🟢⬆ | +10,511% → **+8,800%** 🔴⬇ | -12.93% → **-12.86%** 🟢⬆ | 11 | -698% → **-495%** 🟢⬆ | +5,513% → **+4,937%** 🔴⬇ |
| C5 ✔: C5 pause if shadow-ONE equity < its 100-day SMA | 1,940 → **1,429** | 1,200 / 740 → **887 / 542** | 61.9% → **62.1%** 🟢⬆ | 2.10 → **2.13** 🟢⬆ | +20,080% → **+14,726%** 🔴⬇ | -9,568% → **-6,911%** 🟢⬆ | +10,511% → **+7,815%** 🔴⬇ | -12.93% → **-12.75%** 🟢⬆ | 11 → **9** 🟢⬆ | -698% → **-648%** 🟢⬆ | +5,513% → **+4,129%** 🔴⬇ |
| C6 ✔: C6 pause if WR of the last 20 closed shadow-ONE trades < 50% | 1,940 → **1,257** | 1,200 / 740 → **809 / 448** | 61.9% → **64.4%** 🟢⬆ | 2.10 → **2.39** 🟢⬆ | +20,080% → **+13,613%** 🔴⬇ | -9,568% → **-5,685%** 🟢⬆ | +10,511% → **+7,928%** 🔴⬇ | -12.93% → **-12.69%** 🟢⬆ | 11 → **9** 🟢⬆ | -698% → **-375%** 🟢⬆ | +5,513% → **+4,627%** 🔴⬇ |
| D1: D1 stock ATR% percentile (own 250 bars) ≤ 80 | 1,940 → **1,772** | 1,200 / 740 → **1,097 / 675** | 61.9% | 2.10 → **2.18** 🟢⬆ | +20,080% → **+18,010%** 🔴⬇ | -9,568% → **-8,257%** 🟢⬆ | +10,511% → **+9,753%** 🔴⬇ | -12.93% → **-12.23%** 🟢⬆ | 11 → **12** 🔴⬇ | -698% → **-524%** 🟢⬆ | +5,513% → **+5,163%** 🔴⬇ |
| D2: D2 stock ATR% percentile (own 250 bars) ≤ 60 | 1,940 → **1,455** | 1,200 / 740 → **896 / 559** | 61.9% → **61.6%** 🔴⬇ | 2.10 → **2.37** 🟢⬆ | +20,080% → **+14,732%** 🔴⬇ | -9,568% → **-6,223%** 🟢⬆ | +10,511% → **+8,509%** 🔴⬇ | -12.93% → **-11.13%** 🟢⬆ | 11 → **15** 🔴⬇ | -698% → **-416%** 🟢⬆ | +5,513% → **+4,473%** 🔴⬇ |
| D3: D3 stock ATR% percentile (own 250 bars) ≥ 20 | 1,940 → **1,698** | 1,200 / 740 → **1,064 / 634** | 61.9% → **62.7%** 🟢⬆ | 2.10 → **2.06** 🔴⬇ | +20,080% → **+18,020%** 🔴⬇ | -9,568% → **-8,729%** 🟢⬆ | +10,511% → **+9,290%** 🔴⬇ | -12.93% → **-13.77%** 🔴⬇ | 11 → **9** 🟢⬆ | -698% → **-807%** 🔴⬇ | +5,513% → **+4,931%** 🔴⬇ |
| D4: D4 EGX30 20-day realized vol percentile (500 days) ≤ 80 | 1,940 → **1,756** | 1,200 / 740 → **1,080 / 676** | 61.9% → **61.5%** 🔴⬇ | 2.10 | +20,080% → **+17,981%** 🔴⬇ | -9,568% → **-8,566%** 🟢⬆ | +10,511% → **+9,415%** 🔴⬇ | -12.93% → **-12.67%** 🟢⬆ | 11 | -698% → **-799%** 🔴⬇ | +5,513% → **+4,813%** 🔴⬇ |
| D5 ✔: D5 EGX30 20-day realized vol percentile (500 days) ≤ 60 | 1,940 → **1,475** | 1,200 / 740 → **942 / 533** | 61.9% → **63.9%** 🟢⬆ | 2.10 → **2.27** 🟢⬆ | +20,080% → **+14,877%** 🔴⬇ | -9,568% → **-6,557%** 🟢⬆ | +10,511% → **+8,320%** 🔴⬇ | -12.93% → **-12.30%** 🟢⬆ | 11 → **7** 🟢⬆ | -698% → **-458%** 🟢⬆ | +5,513% → **+4,464%** 🔴⬇ |
| E1: E1 BO only when % above SMA50 ≥ 50 (PB/TR always) | 1,940 → **1,845** | 1,200 / 740 → **1,146 / 699** | 61.9% → **62.1%** 🟢⬆ | 2.10 → **2.09** 🔴⬇ | +20,080% → **+19,109%** 🔴⬇ | -9,568% → **-9,156%** 🟢⬆ | +10,511% → **+9,954%** 🔴⬇ | -12.93% → **-13.10%** 🔴⬇ | 11 → **14** 🔴⬇ | -698% → **-663%** 🟢⬆ | +5,513% → **+5,252%** 🔴⬇ |
| E2: E2 PB/TR only when % above SMA50 ≥ 50 (BO always) | 1,940 → **1,709** | 1,200 / 740 → **1,097 / 612** | 61.9% → **64.2%** 🟢⬆ | 2.10 → **2.38** 🟢⬆ | +20,080% → **+18,475%** 🔴⬇ | -9,568% → **-7,752%** 🟢⬆ | +10,511% → **+10,723%** 🟢⬆ | -12.93% → **-12.67%** 🟢⬆ | 11 → **13** 🔴⬇ | -698% → **-611%** 🟢⬆ | +5,513% → **+6,093%** 🟢⬆ |
| E3: E3 TR signals not taken (BO, PB only) | 1,940 → **1,682** | 1,200 / 740 → **1,057 / 625** | 61.9% → **62.8%** 🟢⬆ | 2.10 → **2.21** 🟢⬆ | +20,080% → **+17,977%** 🔴⬇ | -9,568% → **-8,141%** 🟢⬆ | +10,511% → **+9,836%** 🔴⬇ | -12.93% → **-13.02%** 🔴⬇ | 11 → **12** 🔴⬇ | -698% → **-717%** 🔴⬇ | +5,513% → **+5,295%** 🔴⬇ |
| A4+C6 ✔: A4 % UNIVERSE above SMA200 ≥ 50 AND C6 pause if WR of the last 20 closed shadow-ONE trades < 50% | 1,940 → **1,181** | 1,200 / 740 → **766 / 415** | 61.9% → **64.9%** 🟢⬆ | 2.10 → **2.48** 🟢⬆ | +20,080% → **+13,038%** 🔴⬇ | -9,568% → **-5,247%** 🟢⬆ | +10,511% → **+7,790%** 🔴⬇ | -12.93% → **-12.64%** 🟢⬆ | 11 → **7** 🟢⬆ | -698% → **-298%** 🟢⬆ | +5,513% → **+4,624%** 🔴⬇ |
| A4+C4 ✔: A4 % UNIVERSE above SMA200 ≥ 50 AND C4 pause if shadow-ONE equity < its 50-day SMA | 1,940 → **1,338** | 1,200 / 740 → **873 / 465** | 61.9% → **65.2%** 🟢⬆ | 2.10 → **2.44** 🟢⬆ | +20,080% → **+14,519%** 🔴⬇ | -9,568% → **-5,956%** 🟢⬆ | +10,511% → **+8,563%** 🔴⬇ | -12.93% → **-12.81%** 🟢⬆ | 11 → **8** 🟢⬆ | -698% → **-405%** 🟢⬆ | +5,513% → **+4,918%** 🔴⬇ |
| A2+C6 ✔: A2 % UNIVERSE above SMA50 ≥ 50 AND C6 pause if WR of the last 20 closed shadow-ONE trades < 50% | 1,940 → **1,114** | 1,200 / 740 → **730 / 384** | 61.9% → **65.5%** 🟢⬆ | 2.10 → **2.56** 🟢⬆ | +20,080% → **+12,283%** 🔴⬇ | -9,568% → **-4,798%** 🟢⬆ | +10,511% → **+7,485%** 🔴⬇ | -12.93% → **-12.50%** 🟢⬆ | 11 → **8** 🟢⬆ | -698% → **-353%** 🟢⬆ | +5,513% → **+4,448%** 🔴⬇ |
| A2+C4 ✔: A2 % UNIVERSE above SMA50 ≥ 50 AND C4 pause if shadow-ONE equity < its 50-day SMA | 1,940 → **1,301** | 1,200 / 740 → **856 / 445** | 61.9% → **65.8%** 🟢⬆ | 2.10 → **2.47** 🟢⬆ | +20,080% → **+14,103%** 🔴⬇ | -9,568% → **-5,700%** 🟢⬆ | +10,511% → **+8,403%** 🔴⬇ | -12.93% → **-12.81%** 🟢⬆ | 11 → **8** 🟢⬆ | -698% → **-521%** 🟢⬆ | +5,513% → **+4,819%** 🔴⬇ |
| A3+C6 ✔: A3 % UNIVERSE above SMA200 ≥ 40 AND C6 pause if WR of the last 20 closed shadow-ONE trades < 50% | 1,940 → **1,204** | 1,200 / 740 → **779 / 425** | 61.9% → **64.7%** 🟢⬆ | 2.10 → **2.47** 🟢⬆ | +20,080% → **+13,175%** 🔴⬇ | -9,568% → **-5,337%** 🟢⬆ | +10,511% → **+7,838%** 🔴⬇ | -12.93% → **-12.56%** 🟢⬆ | 11 → **7** 🟢⬆ | -698% → **-296%** 🟢⬆ | +5,513% → **+4,671%** 🔴⬇ |
| A3+C4 ✔: A3 % UNIVERSE above SMA200 ≥ 40 AND C4 pause if shadow-ONE equity < its 50-day SMA | 1,940 → **1,398** | 1,200 / 740 → **907 / 491** | 61.9% → **64.9%** 🟢⬆ | 2.10 → **2.40** 🟢⬆ | +20,080% → **+14,945%** 🔴⬇ | -9,568% → **-6,221%** 🟢⬆ | +10,511% → **+8,724%** 🔴⬇ | -12.93% → **-12.67%** 🟢⬆ | 11 → **10** 🟢⬆ | -698% → **-401%** 🟢⬆ | +5,513% → **+4,957%** 🔴⬇ |

✔ = eligible on DISCOVERY (total loss and avg loss not larger, streak and DD not worse, trades ≥ 50% of ONE).

### Finalist pick (pre-declared rule)

F1 = highest WR among eligible: **A2+C4**. F2 = highest net w/o top 5% among the other eligible variants with WR ≥ ONE + 2 pts: **A2**.

| Variant | Trades | WR | PF | Total loss | Avg loss | Streak | DD | Net w/o top 5% | Net w/o best stock |
|---|---|---|---|---|---|---|---|---|---|
| ONE | 1,940 | 61.9% | 2.10 | -9,568% | -12.93% | 11 | -698% | +5,513% | +9,892% |
| A2+C4 | 1,301 | 65.8% | 2.47 | -5,700% | -12.81% | 8 | -521% | +4,819% | +7,912% |
| A2+C6 | 1,114 | 65.5% | 2.56 | -4,798% | -12.50% | 8 | -353% | +4,448% | +7,035% |
| A4+C4 | 1,338 | 65.2% | 2.44 | -5,956% | -12.81% | 8 | -405% | +4,918% | +8,098% |
| A4 | 1,477 | 65.2% | 2.44 | -6,645% | -12.93% | 8 | -348% | +5,636% | +9,089% |
| A2 | 1,568 | 65.2% | 2.47 | -6,914% | -12.66% | 9 | -520% | +5,945% | +9,599% |
| A3+C4 | 1,398 | 64.9% | 2.40 | -6,221% | -12.67% | 10 | -401% | +4,957% | +8,243% |
| A4+C6 | 1,181 | 64.9% | 2.48 | -5,247% | -12.64% | 7 | -298% | +4,624% | +7,329% |
| A3+C6 | 1,204 | 64.7% | 2.47 | -5,337% | -12.56% | 7 | -296% | +4,671% | +7,389% |
| A3 | 1,593 | 64.5% | 2.38 | -7,175% | -12.68% | 9 | -437% | +5,779% | +9,326% |
| C6 | 1,257 | 64.4% | 2.39 | -5,685% | -12.69% | 9 | -375% | +4,627% | +7,480% |
| C4 | 1,456 | 64.2% | 2.31 | -6,700% | -12.86% | 11 | -495% | +4,937% | +8,340% |
| D5 | 1,475 | 63.9% | 2.27 | -6,557% | -12.30% | 7 | -458% | +4,464% | +7,831% |
| B6 | 1,365 | 63.8% | 2.37 | -6,159% | -12.47% | 9 | -363% | +4,881% | +7,950% |
| A5 | 1,571 | 63.8% | 2.32 | -7,249% | -12.74% | 9 | -452% | +5,387% | +9,000% |
| A1 | 1,715 | 63.4% | 2.25 | -8,048% | -12.81% | 11 | -564% | +5,626% | +9,453% |
| C3 | 1,766 | 62.1% | 2.15 | -8,604% | -12.86% | 11 | -575% | +5,427% | +9,243% |
| C5 | 1,429 | 62.1% | 2.13 | -6,911% | -12.75% | 9 | -648% | +4,129% | +7,357% |


**Finalists (committed before CONFIRM was computed):**
- **F1 = A2 + C4**: take a ONE signal only if (a) at the signal close at least 50% of the UNIVERSE stocks that have an
  SMA50 close above it (needs ≥ 10 such stocks, else the rule passes), and (b) the shadow ONE's closed-trade equity
  (cumulative % of unfiltered ONE trades on the UNIVERSE, by close date) on the last market date before the signal date
  is not below its own 50-market-day SMA.
- **F2 = A2**: rule (a) alone.
- Both keep ONE's trade mechanics exactly; a skipped signal leaves the stock flat.

## CONFIRM results (run once, after the finalists were committed in a6c302f)

`node tools/backtest/rd-selection.mjs --phase confirm --data G:/tradingViewIndicator/data/egx-div --extra G:/tradingViewIndicator/data/egx-div-extra`

ONE is recomputed on each set with the same filters (CONFIRM-2: OPEN extras only, `liquidAt` on the entry bar). The
CONFIRM-2 ONE row therefore differs from the loss-before-target report, which pooled all 197 extra stocks.

Engine check: simSel(no gate) vs simOne(3/3/20/120) on UNIVERSE: 3637 vs 3637 trades, 0 differ: **identical**.

### CONFIRM-1 (EGX30/EGX70, trades opened 2020-01-01 on; in-sample-ish)

ONE: 99 stocks traded, 90 net-profitable (90.9%); net w/o best stock +11,330%.

| ONE → finalist | Trades | W / L | WR | PF | Total Win | Total Loss | Net | Avg Loss | Streak | Max DD | Net w/o top 5% |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| ONE | 1,697 | 1,118 / 579 | 65.9% | 2.50 | +19,528% | -7,798% | +11,729% | -13.47% | 11 | -687% | +6,836% |
| F1: A2+C4 | 1,697 → **1,400** | 1,118 / 579 → **925 / 475** | 65.9% → **66.1%** 🟢⬆ | 2.50 → **2.67** 🟢⬆ | +19,528% → **+16,121%** 🔴⬇ | -7,798% → **-6,039%** 🟢⬆ | +11,729% → **+10,081%** 🔴⬇ | -13.47% → **-12.71%** 🟢⬆ | 11 → **9** 🟢⬆ | -687% → **-352%** 🟢⬆ | +6,836% → **+5,982%** 🔴⬇ |
| F2: A2 | 1,697 → **1,503** | 1,118 / 579 → **1,004 / 499** | 65.9% → **66.8%** 🟢⬆ | 2.50 → **2.71** 🟢⬆ | +19,528% → **+17,262%** 🔴⬇ | -7,798% → **-6,369%** 🟢⬆ | +11,729% → **+10,893%** 🔴⬇ | -13.47% → **-12.76%** 🟢⬆ | 11 → **9** 🟢⬆ | -687% → **-391%** 🟢⬆ | +6,836% → **+6,458%** 🔴⬇ |

| Finalist | 1 WR ≥ 65% | 2 loss & avg loss ≤ ONE | 3 streak & DD ≤ ONE | 4 net w/o top 5% ≥ ONE | 5 PF ≥ ONE | 6 trades ≥ 50% | 7 ≥ 60% stocks profitable | Verdict |
|---|---|---|---|---|---|---|---|---|
| F1 (88% of 98 stocks profitable) | ✅ | ✅ | ✅ | ❌ | ✅ | ✅ | n/a | **PROMISING** |
| F2 (93% of 98 stocks profitable) | ✅ | ✅ | ✅ | ❌ | ✅ | ✅ | n/a | **PROMISING** |

### CONFIRM-2 (OPEN half of the extra stocks, 96 symbols, point-in-time liquid entries; quasi-out-of-sample)

ONE: 65 stocks traded, 58 net-profitable (89.2%); net w/o best stock +7,618%.

| ONE → finalist | Trades | W / L | WR | PF | Total Win | Total Loss | Net | Avg Loss | Streak | Max DD | Net w/o top 5% |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| ONE | 1,165 | 782 / 383 | 67.1% | 2.40 | +13,803% | -5,749% | +8,054% | -15.01% | 9 | -379% | +4,811% |
| F1: A2+C4 | 1,165 → **887** | 782 / 383 → **601 / 286** | 67.1% → **67.8%** 🟢⬆ | 2.40 → **2.60** 🟢⬆ | +13,803% → **+10,662%** 🔴⬇ | -5,749% → **-4,095%** 🟢⬆ | +8,054% → **+6,568%** 🔴⬇ | -15.01% → **-14.32%** 🟢⬆ | 9 | -379% → **-386%** 🔴⬇ | +4,811% → **+3,976%** 🔴⬇ |
| F2: A2 | 1,165 → **975** | 782 / 383 → **672 / 303** | 67.1% → **68.9%** 🟢⬆ | 2.40 → **2.72** 🟢⬆ | +13,803% → **+11,899%** 🔴⬇ | -5,749% → **-4,381%** 🟢⬆ | +8,054% → **+7,518%** 🔴⬇ | -15.01% → **-14.46%** 🟢⬆ | 9 → **12** 🔴⬇ | -379% → **-453%** 🔴⬇ | +4,811% → **+4,700%** 🔴⬇ |

| Finalist | 1 WR ≥ 65% | 2 loss & avg loss ≤ ONE | 3 streak & DD ≤ ONE | 4 net w/o top 5% ≥ ONE | 5 PF ≥ ONE | 6 trades ≥ 50% | 7 ≥ 60% stocks profitable | Verdict |
|---|---|---|---|---|---|---|---|---|
| F1 (87% of 63 stocks profitable) | ✅ | ✅ | ❌ | ❌ | ✅ | ✅ | ✅ | **FAIL** |
| F2 (86% of 63 stocks profitable) | ✅ | ✅ | ❌ | ❌ | ✅ | ✅ | ✅ | **FAIL** |


| Finalist | CONFIRM-1 | CONFIRM-2 | Overall |
|---|---|---|---|
| F1 = A2 + C4 | PROMISING (misses rule 4) | FAIL (rule 3: DD −379→−386%; rule 4) | **FAIL** |
| F2 = A2 | PROMISING (misses rule 4) | FAIL (rule 3: streak 9→12, DD −379→−453%; rule 4) | **FAIL** |

## EXAM entry point (coordinator only; not run here)

```
node tools/backtest/rd-selection.mjs --phase exam --finalist F1 --symbols-from exam --confirm-exam \
  --data G:/tradingViewIndicator/data/egx-div --extra G:/tradingViewIndicator/data/egx-div-extra --out <report.md>
```
`--symbols-from` also takes `open` or a comma list of symbols in the extra folder. It loads only those symbols, runs ONE
and the finalist on them (point-in-time liquid entries), and prints the same tables and the 7-rule gate. The market
state (breadth, shadow ONE) always comes from the UNIVERSE. In code: `variant(FINALISTS.F1)`, `buildMarket`,
`gateMaker(M, S, X, v)`, `runSel(S, X, gateFor)`.

## Limitations

- **Survivorship in the market inputs:** breadth and the shadow ONE use today's EGX30/EGX70 list back to 2001. Stocks that
  left the index are missing, so breadth in early years is measured on future survivors (and needs ≥ 10 stocks).
- DISCOVERY and CONFIRM-1 years were all seen in earlier EGX100 research; only CONFIRM-2 is quasi-out-of-sample.
- No random-skip control: part of the total-loss cut is just fewer trades. The avg loser and WR do improve on every set,
  so it is not only count, but how much beyond a random skip of the same share was not measured.
- Results are summed % per trade (not a portfolio with ~8 slots); the breadth and equity gates block whole periods,
  so a real portfolio would hold cash in those weeks.
- `docs/history/README.md` named in the brief does not exist in this checkout; not read.
