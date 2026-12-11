# EGX redesign, track 3 "breakout": base / volatility-contraction breakout with a structure stop (2026-12-11)

> **Protocol:** `docs/backtests/2026-12-11-egx-redesign-protocol.md` (binding, pre-declared). Research only: no Pine, ThndrX or shipped model was changed.
> **Script:** `tools/backtest/rd-breakout.mjs` (tests `tools/backtest/rd-breakout.test.mjs`).
> **Status of this file:** part 1 (DISCOVERY and the finalists) was committed **before** CONFIRM-1/2 were computed. Part 2 (CONFIRM) was appended after one run.

## Verdict

- **F1 (40-bar breakout, 1/3 at +0.5R, then break-even, SMA20 trail): FAIL.** It cuts losses on both confirm sets (WR 70.6% / 71.5%, total loss −31% / −26%, avg loser −9.8% / −11.4% vs ONE's −13.5% / −15.0%). But on CONFIRM-1 its losing streak is 13 vs ONE's 11 (rule 3).
- **F2 (the same with a 50-bar breakout): PROMISING (safer, less profit).** On both confirm sets it has a higher WR (70.7% / 72.0% vs 65.9% / 67.1%), a smaller total loss (−35% / −35%) and smaller losers (−9.9% / −11.4% vs −13.5% / −15.0%), and its streak and drawdown are no worse (streak 8 vs 11 and 9 vs 9; DD −316% vs −687% and −196% vs −379%). 86% of CONFIRM-2 stocks are net-profitable. **It gives up profit, though:** net is 21% / 36% lower, net after removing the top 5% of winners is 38% / 49% lower (rule 4 fails), and CONFIRM-2 PF is 2.39 vs 2.40 (rule 5 fails by 0.01).
- **The track's own hypotheses failed on DISCOVERY.** On EGX a breakout does *not* come with a nearby natural stop: the 10-bar low is a median of about 4 ATR below the breakout close, and 86% of the finalists' stops sit on the 3-ATR cap. Tight-base filters and the pullback/retest entry made results worse. What helps is the trade management: bank 1/3 early at +0.5R (≈ +1.5 ATR), move the stop to entry, then trail the rest. The shorter 40–50-bar window brings the trade count back to ONE's level.
- The DISCOVERY net advantage did not carry over. On DISCOVERY both finalists beat ONE's net and its net after removing the top 5%; on both confirm sets they fall behind. Read F2 as a lower-loss, lower-profit alternative, not as a better model. Nothing here is validated. The EXAM run (coordinator) is still pending.

## Part 1: DISCOVERY (EGX30/EGX70, trades opened before 2020-01-01)

### What the data said about breakout bases (step 1, measured before any design)

Command: `node tools/backtest/rd-breakout.mjs --data G:/tradingViewIndicator/data/egx-div --step measure`. 3,139 120-bar breakout events, first-touch races, no position logic (full tables in Appendix A).

- **Tight bases do not help.** Breakouts from the tightest 10-bar range (≤ 2.5 ATR) won the ONE race (+3 ATR before −3 ATR) 69.3%, vs 68.3% for all events; the *widest* pre-breakout ranges did best (73.7%). ATR10/ATR50 contraction: no monotone effect (64.9–71.3%).
- **The natural structure stop is not close.** At a 120-bar breakout the 10-bar low is a median **~4 ATR** below the close (Q1 2.6 ATR). Breakouts with the closest structure low (entry − 10-bar low < 3 ATR) were the *worst* (64.5% ONE race, 63.4% on +1R vs that stop). So "a tight base gives a nearby stop, so losers are small" is not what EGX shows.
- What did separate outcomes: low volatility stocks (ATR ≤ 2.6% of price: 72.9% vs 61.0% for ATR > 5.1%), a volume dry-up before the breakout (lowest quintile 70.9% / 76.0%), a strong breakout close (> 0.81 ATR above the level: 73.7%).
- **Race asymmetry is the usable fact:** with the 10-bar-low stop, +0.5R is reached first in 81.3% of events, +1R in 70.4%. A partial at +0.5R followed by a stop at entry turns most of the "went up a bit, then failed" trades into small winners.

### Variant log (29 of the 40 allowed, every one tried, in order)

Command: `node tools/backtest/rd-breakout.mjs --data G:/tradingViewIndicator/data/egx-div --step discovery`. Full before→after table in Appendix B; the gate columns there are information only (the verdict uses CONFIRM).

All variants: entry at the breakout close (long, one position per stock, ONE's eligibility: 260-bar warm-up, ATR ≥ 0.5% of price), stop = a close at or below the stop level, partial fills on the intraday high only if it clears the target by max(tick, 0.1%), 0.30% commission, `spansJump` trades dropped.

| # | Variant | Trades | WR | PF | Total loss | Net | Avg loss | Streak | DD | Net w/o top 5% |
|---|---|---|---|---|---|---|---|---|---|---|
| — | **ONE (shipped)** | 1,940 | 61.9% | 2.10 | −9,568% | +10,511% | −12.93% | 11 | −698% | +5,513% |
| V01 | 120-bar BO; stop 10-bar low − 0.25 ATR clipped 1–3 ATR; 1/3 at +1R; stop → entry; SMA20 | 1,263 | 64.4% | 2.49 | −6,040% | +8,972% | −13.45% | 10 | −408% | +5,114% |
| V02 | V01, skip when the stop > 3 ATR | 311 | 63.7% | 1.85 | −1,547% | +1,310% | −13.69% | 8 | −209% | +616% |
| V03 | V01, tight base (10-bar range ≤ 2.5 ATR) | 477 | 65.8% | 2.30 | −2,112% | +2,756% | −12.96% | 7 | −207% | +1,513% |
| V04 | V01, partial at +0.5R | 1,416 | 70.7% | 2.70 | −4,672% | +7,928% | −11.26% | 9 | −293% | +3,754% |
| V05 | V04, BE only after a higher swing low | 1,366 | 65.4% | 2.68 | −4,786% | +8,063% | −10.14% | 10 | −296% | +4,124% |
| V06 | V04, no BE | 1,355 | 64.1% | 2.70 | −4,791% | +8,126% | −9.84% | 10 | −296% | +4,238% |
| V07 | V01, pullback entry (retest of the broken high within 10 bars) | 1,050 | 55.0% | 1.65 | −3,815% | +2,484% | −8.07% | 10 | −266% | +668% |
| V08 | control: BO only with ONE's exits (3 ATR / +3 ATR, no BE) | 994 | 63.8% | 2.37 | −5,007% | +6,848% | −13.91% | 8 | −392% | +3,983% |
| V09 | V04, 60-bar breakout | 1,901 | 70.1% | 2.75 | −5,988% | +10,482% | −10.54% | 10 | −561% | +5,015% |
| V10 | V04, rest on SMA50 | 1,229 | 66.7% | 3.19 | −4,274% | +9,358% | −10.45% | 10 | −437% | +3,410% |
| V11 | V04, rest on close < 20-bar low | 1,194 | 67.1% | 3.29 | −4,145% | +9,503% | −10.55% | 10 | −433% | +3,593% |
| V12 | V04, cap 250 bars | 1,410 | 71.0% | 2.72 | −4,644% | +7,979% | −11.35% | 9 | −293% | +3,786% |
| V13 | V04, stop below the 20-bar low | 1,412 | 70.9% | 2.69 | −4,696% | +7,946% | −11.43% | 9 | −304% | +3,771% |
| V14 | V04, partial at +0.75R | 1,318 | 69.1% | 2.59 | −5,394% | +8,561% | −13.25% | 7 | −326% | +4,509% |
| V15 | V04, stop clipped at 2.5 ATR | 1,492 | 67.5% | 2.79 | −4,279% | +7,656% | −8.82% | 9 | −244% | +3,547% |
| V16 | V04, partial 1/4 | 1,416 | 66.9% | 2.84 | −4,748% | +8,744% | −10.12% | 9 | −305% | +4,248% |
| V17 | V09 + rest on close < 20-bar low | 1,606 | 65.7% | 3.28 | −5,212% | +11,861% | −9.46% | 13 | −667% | +4,608% |
| V18 | V09 + rest on SMA50 | 1,656 | 66.5% | 3.19 | −5,407% | +11,863% | −9.76% | 13 | −669% | +4,212% |
| **V19** | **V04 with a 40-bar breakout** | 2,272 | 69.6% | 2.74 | −7,033% | +12,217% | −10.18% | 10 | −559% | +5,954% |
| V20 | V17 with a 40-bar breakout | 1,912 | 64.9% | 3.33 | −6,020% | +14,010% | −8.96% | 10 | −615% | +5,842% |
| V21 | V19 neighbour: 30-bar | 2,633 | 67.9% | 2.49 | −8,613% | +12,855% | −10.19% | 16 | −740% | +5,955% |
| **V22** | **V19 neighbour: 50-bar** | 2,042 | 70.7% | 2.90 | −6,124% | +11,633% | −10.24% | 10 | −540% | +5,801% |
| V23 | V19 with the retest entry | 1,839 | 52.6% | 1.59 | −5,218% | +3,062% | −5.99% | 14 | −450% | +227% |
| V24 | V19 + volume dry-up (≤ 1.06) | 1,295 | 68.8% | 2.70 | −3,840% | +6,521% | −9.51% | 9 | −233% | +2,981% |
| V25 | V19 + BE only after a higher swing low | 2,217 | 63.6% | 2.69 | −7,247% | +12,257% | −8.99% | 14 | −525% | +6,335% |
| V26 | V19 + stop below the 20-bar low | 2,268 | 69.6% | 2.69 | −7,187% | +12,119% | −10.43% | 10 | −594% | +5,895% |
| V27 | V19 + tight base (10-bar range ≤ 3.06 ATR) | 1,530 | 69.3% | 2.47 | −4,874% | +7,189% | −10.37% | 12 | −427% | +3,214% |
| V28 | V19 + stop clipped at 2.5 ATR | 2,393 | 66.8% | 2.89 | −6,374% | +12,066% | −8.02% | 13 | −433% | +5,820% |
| V29 | V19 + ATR14 ≤ 5.1% of price | 1,998 | 69.0% | 2.81 | −5,729% | +10,384% | −9.24% | 14 | −560% | +4,982% |

What the log says:
- **The track's two hypotheses failed on DISCOVERY.** Tight-base filters (V03, V27) cut trades by a third or more and did not raise WR; the pullback/retest entry (V07, V23) dropped WR to 53–55% with a closer stop (avg loss −6 to −8%) but a longer streak. Breaking-out stocks that come back to the level usually keep falling.
- **The structure stop rarely binds.** In F1, 86% of trades have the stop clipped at the 3 ATR cap (median 3.00 ATR, 10th percentile 2.84); clipping tighter (2.5 ATR, V15/V28) gives smaller losers but a lower WR and a longer streak. In practice the stop is ONE's measured-volatility 3 ATR stop.
- **What works is the trade management:** bank 1/3 at +0.5R (≈ +1.5 ATR), then move the stop to entry, then trail the rest on SMA20. That lifts WR by ~9 points and cuts the total loss by about half for the same entries (V01 → V04), with smaller losers and a shorter streak. Waiting for a structural higher low before break-even (V05, V25) or no break-even (V06) gives most of that back.
- **A shorter breakout window (40–60 bars) restores the trade count** that the 120-bar BO alone lacks (V04 1,416 trades vs ONE's 1,940), and with it net after removing the top 5%. 30 bars is too short (streak 16).
- 3 variants meet every gate rule on DISCOVERY vs ONE: V19, V22, V26.

### Finalists (fixed here, before CONFIRM; selection rule written before choosing)

Rule: among DISCOVERY variants whose gate verdict vs ONE is PASS (V19, V22, V26), **F1 = the largest net after removing the top 5% of winners; F2 = the smallest total loss among the others.** → F1 = V19, F2 = V22 (V26 is V19 with a 20-bar stop low: near-identical trades).

**F1 (V19) — exact rule**
- Eligibility (as ONE): bar index ≥ 260, ATR14 ≥ 0.5% of close, 20-bar volume SMA of the previous bar > 0, stock flat (one position per stock).
- Entry: the **first close above the highest high of the previous 40 bars** (`C[i] > max(H[i−40..i−1])` and `C[i−1] ≤ max(H[i−41..i−2])`), filled at that close. No base/volume filter.
- Initial stop: `min(L[i−10..i−1]) − 0.25·ATR14[i]`, then clipped so that it is **between 1 and 3 ATR below the entry** (wider → set to entry − 3 ATR). Exit when a **daily close ≤ stop**, at that close.
- Partial: **1/3 at entry + 0.5·R** (R = entry − stop), filled when the intraday high ≥ target + max(mintick, 0.1% of target).
- After the partial: stop → **entry × 1.003** (close-based); the rest exits on the first **close < SMA20** (from the 4th bar after entry on), or the stop, or the 120-bar cap (at the close). Same-bar order: the stop is checked before the target.
- Result per trade: `100·((1/3)·target + (2/3)·restExit)/entry − 100 − 0.30` (or the full exit price if the target never filled).

**F2 (V22) — exact rule:** identical to F1 with a **50-bar** breakout window (`C[i] > max(H[i−50..i−1])`, first close).

| DISCOVERY | Trades | W / L | WR | PF | Total Win | Total Loss | Net | Avg Loss | Avg R | Streak | Max DD | Net w/o top 5% |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| ONE | 1,940 | 1,200 / 740 | 61.9% | 2.10 | +20,080% | -9,568% | +10,511% | -12.93% | +0.51 | 11 | -698% | +5,513% |
| ONE → F1 | 1,940 → **2,272** | 1,200 / 740 → **1,581 / 691** | 61.9% → **69.6%** 🟢⬆ | 2.10 → **2.74** 🟢⬆ | +20,080% → **+19,250%** 🔴⬇ | -9,568% → **-7,033%** 🟢⬆ | +10,511% → **+12,217%** 🟢⬆ | -12.93% → **-10.18%** 🟢⬆ | +0.51 | 11 → **10** 🟢⬆ | -698% → **-559%** 🟢⬆ | +5,513% → **+5,954%** 🟢⬆ |
| ONE → F2 | 1,940 → **2,042** | 1,200 / 740 → **1,444 / 598** | 61.9% → **70.7%** 🟢⬆ | 2.10 → **2.90** 🟢⬆ | +20,080% → **+17,757%** 🔴⬇ | -9,568% → **-6,124%** 🟢⬆ | +10,511% → **+11,633%** 🟢⬆ | -12.93% → **-10.24%** 🟢⬆ | +0.51 → **+0.54** 🟢⬆ | 11 → **10** 🟢⬆ | -698% → **-540%** 🟢⬆ | +5,513% → **+5,801%** 🟢⬆ |

Random-entry control on DISCOVERY (same exits, same per-stock entry density, 50 seeds): F1 WR 69.6% vs random median 57.8% (0/50 seeds reach F1), PF 2.74 vs 1.53; F2 70.7% vs 57.9%, PF 2.90 vs 1.55. The 40/50-bar breakout entry adds ~12 WR points over random bars with these exits. Per-year tables and the loser autopsy are in Appendix B: total loss is smaller than ONE's in 12 of 18 pre-2020 years for F1 and 15 of 18 for F2; both still lose in 2011, 2015 (F1 only) and 2019. Losers are still mostly full stop-outs (F1: 538 of 691, avg −12.7%); the gain is that there are fewer of them.

## Part 2: CONFIRM-1 and CONFIRM-2

Command (run once, after commit 02964ab fixed the finalists): `node tools/backtest/rd-breakout.mjs --data G:/tradingViewIndicator/data/egx-div --extra G:/tradingViewIndicator/data/egx-div-extra --step confirm`. ONE was computed on the same sets: CONFIRM-1 = EGX100 trades opened 2020-01-01 on; CONFIRM-2 = the 96 OPEN extra stocks (`splitExtra(dir).open`), trades whose entry passes the point-in-time liquidity filter (`liquidAt`), for ONE and the finalists alike. The EXAM stocks were not loaded. Output unedited:

| Set | Trades | W / L | WR | PF | Total Win | Total Loss | Net | Avg Loss | Avg R | Streak | Max DD | Net w/o top 5% |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| ONE, DISCOVERY | 1,940 | 1,200 / 740 | 61.9% | 2.10 | +20,080% | -9,568% | +10,511% | -12.93% | +0.51 | 11 | -698% | +5,513% |
| ONE, CONFIRM-1 | 1,697 | 1,118 / 579 | 65.9% | 2.50 | +19,528% | -7,798% | +11,729% | -13.47% | +0.61 | 11 | -687% | +6,836% |
| ONE, CONFIRM-2 | 1,165 | 782 / 383 | 67.1% | 2.40 | +13,803% | -5,749% | +8,054% | -15.01% | +0.54 | 9 | -379% | +4,811% |

CONFIRM-2: 96 OPEN extra stocks loaded; ONE traded 65 after the liquidity filter, 89.2% net-profitable.

### F1: 40-bar breakout; stop 10-bar low − 0.25 ATR clipped to 1–3 ATR; 1/3 at +0.5R; then stop to entry; rest on close < SMA20; 120-bar cap

| ONE → F1 | Trades | W / L | WR | PF | Total Win | Total Loss | Net | Avg Loss | Avg R | Streak | Max DD | Net w/o top 5% |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| DISCOVERY | 1,940 → **2,272** | 1,200 / 740 → **1,581 / 691** | 61.9% → **69.6%** 🟢⬆ | 2.10 → **2.74** 🟢⬆ | +20,080% → **+19,250%** 🔴⬇ | -9,568% → **-7,033%** 🟢⬆ | +10,511% → **+12,217%** 🟢⬆ | -12.93% → **-10.18%** 🟢⬆ | +0.51 | 11 → **10** 🟢⬆ | -698% → **-559%** 🟢⬆ | +5,513% → **+5,954%** 🟢⬆ |
| CONFIRM-1 | 1,697 → **1,873** | 1,118 / 579 → **1,323 / 550** | 65.9% → **70.6%** 🟢⬆ | 2.50 → **2.83** 🟢⬆ | +19,528% → **+15,207%** 🔴⬇ | -7,798% → **-5,370%** 🟢⬆ | +11,729% → **+9,837%** 🔴⬇ | -13.47% → **-9.76%** 🟢⬆ | +0.61 → **+0.44** 🔴⬇ | 11 → **13** 🔴⬇ | -687% → **-367%** 🟢⬆ | +6,836% → **+4,533%** 🔴⬇ |
| CONFIRM-2 | 1,165 → **1,308** | 782 / 383 → **935 / 373** | 67.1% → **71.5%** 🟢⬆ | 2.40 → **2.26** 🔴⬇ | +13,803% → **+9,580%** 🔴⬇ | -5,749% → **-4,235%** 🟢⬆ | +8,054% → **+5,345%** 🔴⬇ | -15.01% → **-11.35%** 🟢⬆ | +0.54 → **+0.31** 🔴⬇ | 9 → **8** 🟢⬆ | -379% → **-378%** 🟢⬆ | +4,811% → **+2,351%** 🔴⬇ |

| Set | 1 WR ≥ 65% | 2 total & avg loss ≤ ONE | 3 streak & DD ≤ ONE | 4 net w/o top 5% ≥ ONE | 5 PF ≥ ONE | 6 trades ≥ 50% ONE | 7 ≥ 60% stocks profitable (C-2) | Verdict |
|---|---|---|---|---|---|---|---|---|
| CONFIRM-1 | ✅ | ✅ | ❌ | ❌ | ✅ | ✅ | ✅ | **FAIL** |
| CONFIRM-2 | ✅ | ✅ | ✅ | ❌ | ❌ | ✅ | ✅ | **PROMISING** |

CONFIRM-2: 66 stocks traded, 84.8% net-profitable. **F1: FAIL**

### F2: 50-bar breakout; otherwise as F1

| ONE → F2 | Trades | W / L | WR | PF | Total Win | Total Loss | Net | Avg Loss | Avg R | Streak | Max DD | Net w/o top 5% |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| DISCOVERY | 1,940 → **2,042** | 1,200 / 740 → **1,444 / 598** | 61.9% → **70.7%** 🟢⬆ | 2.10 → **2.90** 🟢⬆ | +20,080% → **+17,757%** 🔴⬇ | -9,568% → **-6,124%** 🟢⬆ | +10,511% → **+11,633%** 🟢⬆ | -12.93% → **-10.24%** 🟢⬆ | +0.51 → **+0.54** 🟢⬆ | 11 → **10** 🟢⬆ | -698% → **-540%** 🟢⬆ | +5,513% → **+5,801%** 🟢⬆ |
| CONFIRM-1 | 1,697 → **1,739** | 1,118 / 579 → **1,229 / 510** | 65.9% → **70.7%** 🟢⬆ | 2.50 → **2.83** 🟢⬆ | +19,528% → **+14,314%** 🔴⬇ | -7,798% → **-5,050%** 🟢⬆ | +11,729% → **+9,264%** 🔴⬇ | -13.47% → **-9.90%** 🟢⬆ | +0.61 → **+0.45** 🔴⬇ | 11 → **8** 🟢⬆ | -687% → **-316%** 🟢⬆ | +6,836% → **+4,250%** 🔴⬇ |
| CONFIRM-2 | 1,165 | 782 / 383 → **839 / 326** | 67.1% → **72.0%** 🟢⬆ | 2.40 → **2.39** 🔴⬇ | +13,803% → **+8,906%** 🔴⬇ | -5,749% → **-3,724%** 🟢⬆ | +8,054% → **+5,182%** 🔴⬇ | -15.01% → **-11.42%** 🟢⬆ | +0.54 → **+0.34** 🔴⬇ | 9 | -379% → **-196%** 🟢⬆ | +4,811% → **+2,466%** 🔴⬇ |

| Set | 1 WR ≥ 65% | 2 total & avg loss ≤ ONE | 3 streak & DD ≤ ONE | 4 net w/o top 5% ≥ ONE | 5 PF ≥ ONE | 6 trades ≥ 50% ONE | 7 ≥ 60% stocks profitable (C-2) | Verdict |
|---|---|---|---|---|---|---|---|---|
| CONFIRM-1 | ✅ | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ | **PROMISING** |
| CONFIRM-2 | ✅ | ✅ | ✅ | ❌ | ❌ | ✅ | ✅ | **PROMISING** |

CONFIRM-2: 63 stocks traded, 85.7% net-profitable. **F2: PROMISING**

<!-- run time 7 s -->

Notes on the gate:
- ONE is the shipped rule (target fills on a touch of the high). The finalists' +0.5R partial needs the high to clear it by max(tick, 0.1%), so the comparison is slightly conservative against the finalists.
- Rule 2 is read as "total loss not larger **and** average loser not larger"; rule 3 as "streak ≤ ONE **and** DD not deeper". Verdict = PASS if all of rules 1–7 hold on both sets; PROMISING if rules 1–3 and 7 hold on both but some of 4–6 miss; otherwise FAIL (worst set decides).

| Finalist | Set | WR | Total loss vs ONE | Avg loss | Streak (ONE) | DD (ONE) | Net w/o top 5% (ONE) | PF (ONE) | Gate |
|---|---|---|---|---|---|---|---|---|---|
| F1 | CONFIRM-1 | 70.6% | −5,370% vs −7,798% | −9.76% | **13** (11) | −367% (−687%) | +4,533% (+6,836%) | 2.83 (2.50) | FAIL (streak) |
| F1 | CONFIRM-2 | 71.5% | −4,235% vs −5,749% | −11.35% | 8 (9) | −378% (−379%) | +2,351% (+4,811%) | 2.26 (2.40) | PROMISING |
| F2 | CONFIRM-1 | 70.7% | −5,050% vs −7,798% | −9.90% | 8 (11) | −316% (−687%) | +4,250% (+6,836%) | 2.83 (2.50) | PROMISING |
| F2 | CONFIRM-2 | 72.0% | −3,724% vs −5,749% | −11.42% | 9 (9) | −196% (−379%) | +2,466% (+4,811%) | 2.39 (2.40) | PROMISING |

**F1: FAIL. F2: PROMISING (safer, less profit).**

### For the coordinator (EXAM, not run here)

`node tools/backtest/rd-breakout.mjs --data G:/tradingViewIndicator/data/egx-div --extra G:/tradingViewIndicator/data/egx-div-extra --finalist F2 --symbols-from exam [--out f.md] [--json f.json]`. It runs F2 and ONE on the EXAM stocks (`splitExtra(dir).exam`), all years, point-in-time liquid trades only, and prints the table and the protocol gate (rules 1–7, rule 7 included). In code: `runFinalist('F2', loadList(symbols, dir, indexDir))` returns `{ finalist, one }` metrics. Use `--symbols A,B --dir <csv dir>` for any other list.

## Limitations

- DISCOVERY and CONFIRM-1 are EGX100 years that earlier research has seen; CONFIRM-2 is quasi-out-of-sample; only EXAM (not run here) is clean.
- 29 variants were tried; the finalists are the best of them on DISCOVERY, so DISCOVERY figures are optimistic by selection.
- Survivorship: today's listings only.
- Summed %, not a portfolio; drawdown is a sum over up to ~100 simultaneous positions. Shorter breakout windows trade more often, which a fixed-capital portfolio with ~8 slots could not fully take.
- The +0.5R partial fills on the intraday high (with the 0.1% buffer); break-even and the stop fill at the close, which can be well below the level on gap days (F1 "Target, then Breakeven" losers average −1.1%).
- No slippage beyond the 0.30% commission (ONE's reference has none either).

## Appendix A: step 1 output (unedited)

<!-- rd-breakout.mjs --step measure | 101 UNIVERSE stocks -->

### Step 1: what a breakout base looks like (DISCOVERY, every 120-bar breakout event, no position logic)

3,139 BO events (first close above the prior 120-bar high, ONE's eligibility) on 101 stocks, opened before 2020-01-01. Outcome columns are first-touch races from the breakout close, independent of positions: **ONE race** = high reaches entry + 3 ATR before a close ≤ entry − 3 ATR (ONE's target vs its stop); **10-low 1R** = +1R before a close ≤ 10-bar low − 0.25 ATR (R = that stop distance); **10-low ½R** = +0.5R vs the same stop; **20-low 1R** = the same with the 20-bar low.

All events: ONE race 68.3%, 10-low 1R 70.4%, 10-low ½R 81.3%, 20-low 1R 74.1%.

### Base length (bars since the broken high)

| Quintile | Range | Events | ONE race | 10-low 1R | 10-low ½R | 20-low 1R | median 10-low stop (ATR) |
|---|---|---|---|---|---|---|---|
| Q1 | −∞ – 1.00 | 1289 | 66.3% | 68.5% | 79.1% | 71.9% | 4.10 |
| Q2 | 1.00 – 1.00 | 0 | NaN% | NaN% | NaN% | NaN% | NaN |
| Q3 | 1.00 – 4.00 | 677 | 70.5% | 71.9% | 83.4% | 75.9% | 4.10 |
| Q4 | 4.00 – 16.00 | 563 | 66.4% | 69.8% | 81.5% | 74.5% | 3.24 |
| Q5 | 16.00 – ∞ | 610 | 71.6% | 73.4% | 83.3% | 76.2% | 4.36 |

### Base depth (ATR)

| Quintile | Range | Events | ONE race | 10-low 1R | 10-low ½R | 20-low 1R | median 10-low stop (ATR) |
|---|---|---|---|---|---|---|---|
| Q1 | −∞ – 1.05 | 628 | 69.1% | 71.6% | 82.7% | 75.0% | 3.95 |
| Q2 | 1.05 – 1.50 | 628 | 67.0% | 67.6% | 78.2% | 71.0% | 3.88 |
| Q3 | 1.50 – 2.02 | 627 | 66.7% | 68.6% | 80.5% | 71.9% | 3.90 |
| Q4 | 2.02 – 3.29 | 628 | 67.7% | 68.7% | 81.4% | 73.4% | 3.62 |
| Q5 | 3.29 – ∞ | 628 | 70.9% | 75.5% | 83.6% | 78.9% | 4.50 |

### Base depth (%)

| Quintile | Range | Events | ONE race | 10-low 1R | 10-low ½R | 20-low 1R | median 10-low stop (ATR) |
|---|---|---|---|---|---|---|---|
| Q1 | −∞ – 3.66 | 628 | 71.8% | 75.0% | 83.9% | 79.7% | 4.06 |
| Q2 | 3.66 – 5.72 | 628 | 68.6% | 69.6% | 80.7% | 72.2% | 3.82 |
| Q3 | 5.72 – 8.55 | 627 | 67.0% | 68.8% | 80.0% | 71.4% | 3.86 |
| Q4 | 8.55 – 13.38 | 628 | 65.1% | 67.7% | 79.9% | 72.3% | 3.84 |
| Q5 | 13.38 – ∞ | 628 | 68.8% | 70.7% | 81.9% | 74.7% | 4.38 |

### 10-bar range before BO (ATR)

| Quintile | Range | Events | ONE race | 10-low 1R | 10-low ½R | 20-low 1R | median 10-low stop (ATR) |
|---|---|---|---|---|---|---|---|
| Q1 | −∞ – 2.49 | 628 | 69.3% | 68.6% | 81.5% | 73.5% | 2.68 |
| Q2 | 2.49 – 3.06 | 628 | 68.0% | 67.7% | 79.6% | 72.6% | 3.30 |
| Q3 | 3.06 – 3.68 | 627 | 65.6% | 69.9% | 78.8% | 71.3% | 3.83 |
| Q4 | 3.68 – 4.40 | 628 | 64.8% | 66.8% | 78.7% | 69.9% | 4.47 |
| Q5 | 4.40 – ∞ | 628 | 73.7% | 80.0% | 88.0% | 83.9% | 5.66 |

### 20-bar range before BO (ATR)

| Quintile | Range | Events | ONE race | 10-low 1R | 10-low ½R | 20-low 1R | median 10-low stop (ATR) |
|---|---|---|---|---|---|---|---|
| Q1 | −∞ – 3.67 | 628 | 69.4% | 71.9% | 83.6% | 72.7% | 3.33 |
| Q2 | 3.67 – 4.40 | 628 | 64.5% | 66.4% | 76.8% | 69.1% | 3.76 |
| Q3 | 4.40 – 5.04 | 627 | 69.1% | 69.5% | 80.3% | 74.1% | 4.11 |
| Q4 | 5.04 – 5.98 | 628 | 68.3% | 69.4% | 81.1% | 74.8% | 4.28 |
| Q5 | 5.98 – ∞ | 628 | 70.1% | 75.0% | 84.6% | 81.2% | 5.01 |

### ATR10 / ATR50 before BO

| Quintile | Range | Events | ONE race | 10-low 1R | 10-low ½R | 20-low 1R | median 10-low stop (ATR) |
|---|---|---|---|---|---|---|---|
| Q1 | −∞ – 0.91 | 628 | 68.9% | 72.1% | 81.1% | 75.5% | 3.74 |
| Q2 | 0.91 – 1.08 | 628 | 71.3% | 72.8% | 82.3% | 75.3% | 3.73 |
| Q3 | 1.08 – 1.24 | 627 | 64.9% | 66.7% | 79.4% | 70.5% | 3.88 |
| Q4 | 1.24 – 1.48 | 628 | 67.2% | 68.4% | 80.9% | 73.3% | 4.18 |
| Q5 | 1.48 – ∞ | 628 | 68.9% | 72.0% | 82.7% | 76.2% | 4.44 |

### Volume 10 bars before / the 50 before that

| Quintile | Range | Events | ONE race | 10-low 1R | 10-low ½R | 20-low 1R | median 10-low stop (ATR) |
|---|---|---|---|---|---|---|---|
| Q1 | −∞ – 0.71 | 628 | 70.9% | 76.0% | 83.3% | 79.6% | 3.86 |
| Q2 | 0.71 – 1.06 | 628 | 68.0% | 71.9% | 80.8% | 76.8% | 3.75 |
| Q3 | 1.06 – 1.49 | 627 | 66.0% | 67.5% | 80.4% | 69.0% | 3.86 |
| Q4 | 1.49 – 2.33 | 628 | 68.0% | 68.4% | 80.8% | 72.3% | 4.04 |
| Q5 | 2.33 – ∞ | 628 | 68.5% | 68.0% | 81.1% | 72.4% | 4.37 |

### BO-bar volume / 50-bar avg

| Quintile | Range | Events | ONE race | 10-low 1R | 10-low ½R | 20-low 1R | median 10-low stop (ATR) |
|---|---|---|---|---|---|---|---|
| Q1 | −∞ – 0.88 | 628 | 71.2% | 75.8% | 83.5% | 79.6% | 4.15 |
| Q2 | 0.88 – 1.60 | 628 | 66.4% | 69.1% | 78.6% | 73.0% | 3.77 |
| Q3 | 1.60 – 2.57 | 627 | 66.2% | 67.1% | 80.5% | 70.5% | 3.84 |
| Q4 | 2.57 – 4.12 | 628 | 69.4% | 69.5% | 80.8% | 72.5% | 3.93 |
| Q5 | 4.12 – ∞ | 628 | 68.2% | 70.3% | 82.9% | 74.8% | 4.19 |

### Entry − 10-bar low (ATR)

| Quintile | Range | Events | ONE race | 10-low 1R | 10-low ½R | 20-low 1R | median 10-low stop (ATR) |
|---|---|---|---|---|---|---|---|
| Q1 | −∞ – 3.03 | 628 | 64.5% | 63.4% | 77.2% | 68.0% | 2.64 |
| Q2 | 3.03 – 3.68 | 628 | 68.3% | 68.5% | 80.6% | 72.7% | 3.39 |
| Q3 | 3.68 – 4.29 | 627 | 67.6% | 70.3% | 80.4% | 73.4% | 3.98 |
| Q4 | 4.29 – 5.10 | 628 | 66.9% | 71.5% | 80.9% | 73.4% | 4.65 |
| Q5 | 5.10 – ∞ | 628 | 74.0% | 79.6% | 87.5% | 83.7% | 5.85 |

### Entry − base low (ATR)

| Quintile | Range | Events | ONE race | 10-low 1R | 10-low ½R | 20-low 1R | median 10-low stop (ATR) |
|---|---|---|---|---|---|---|---|
| Q1 | −∞ – 1.45 | 628 | 66.7% | 68.2% | 80.4% | 71.8% | 3.71 |
| Q2 | 1.45 – 1.94 | 628 | 67.7% | 70.4% | 80.0% | 71.8% | 3.84 |
| Q3 | 1.94 – 2.55 | 627 | 66.2% | 65.4% | 79.6% | 70.0% | 3.91 |
| Q4 | 2.55 – 3.99 | 628 | 70.5% | 73.8% | 84.3% | 78.7% | 3.70 |
| Q5 | 3.99 – ∞ | 628 | 70.2% | 74.1% | 82.1% | 77.6% | 4.63 |

### Close above the broken high (ATR)

| Quintile | Range | Events | ONE race | 10-low 1R | 10-low ½R | 20-low 1R | median 10-low stop (ATR) |
|---|---|---|---|---|---|---|---|
| Q1 | −∞ – 0.13 | 628 | 67.0% | 67.3% | 79.9% | 70.4% | 3.56 |
| Q2 | 0.13 – 0.28 | 628 | 64.3% | 66.1% | 78.4% | 70.9% | 3.67 |
| Q3 | 0.28 – 0.47 | 627 | 67.9% | 69.8% | 80.9% | 73.8% | 3.79 |
| Q4 | 0.47 – 0.81 | 628 | 68.3% | 70.8% | 81.3% | 72.0% | 4.07 |
| Q5 | 0.81 – ∞ | 628 | 73.7% | 78.3% | 85.8% | 83.7% | 4.78 |

### ATR14 % of price

| Quintile | Range | Events | ONE race | 10-low 1R | 10-low ½R | 20-low 1R | median 10-low stop (ATR) |
|---|---|---|---|---|---|---|---|
| Q1 | −∞ – 2.60 | 628 | 72.9% | 76.7% | 84.0% | 81.6% | 4.31 |
| Q2 | 2.60 – 3.41 | 628 | 70.1% | 73.7% | 83.7% | 76.9% | 3.87 |
| Q3 | 3.41 – 4.13 | 627 | 71.0% | 72.2% | 82.6% | 73.7% | 4.01 |
| Q4 | 4.13 – 5.10 | 628 | 66.4% | 68.7% | 79.9% | 72.0% | 3.90 |
| Q5 | 5.10 – ∞ | 628 | 61.0% | 59.7% | 75.9% | 63.9% | 3.87 |

<!-- run time 1 s -->

## Appendix B: step 2 output (unedited)

<!-- rd-breakout.mjs --step discovery | 101 UNIVERSE stocks -->

### Step 2: DISCOVERY variant log (EGX30/EGX70, trades opened before 2020-01-01)

Every variant tried, in order (29 of the 40 allowed). ONE on the same trades window is the reference row.

| ONE → variant | Trades | W / L | WR | PF | Total Win | Total Loss | Net | Avg Loss | Avg R | Streak | Max DD | Net w/o top 5% |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| ONE (shipped) | 1,940 | 1,200 / 740 | 61.9% | 2.10 | +20,080% | -9,568% | +10,511% | -12.93% | +0.51 | 11 | -698% | +5,513% |
| V01 every BO; stop 10-bar low − 0.25 ATR clipped to 1–3 ATR; 1/3 at +1R; BE at once; SMA20 trail | 1,940 → **1,263** | 1,200 / 740 → **814 / 449** | 61.9% → **64.4%** 🟢⬆ | 2.10 → **2.49** 🟢⬆ | +20,080% → **+15,013%** 🔴⬇ | -9,568% → **-6,040%** 🟢⬆ | +10,511% → **+8,972%** 🔴⬇ | -12.93% → **-13.45%** 🔴⬇ | +0.51 → **+0.67** 🟢⬆ | 11 → **10** 🟢⬆ | -698% → **-408%** 🟢⬆ | +5,513% → **+5,114%** 🔴⬇ |
| V02 V01, stop wider than 3 ATR → skip | 1,940 → **311** | 1,200 / 740 → **198 / 113** | 61.9% → **63.7%** 🟢⬆ | 2.10 → **1.85** 🔴⬇ | +20,080% → **+2,856%** 🔴⬇ | -9,568% → **-1,547%** 🟢⬆ | +10,511% → **+1,310%** 🔴⬇ | -12.93% → **-13.69%** 🔴⬇ | +0.51 → **+0.44** 🔴⬇ | 11 → **8** 🟢⬆ | -698% → **-209%** 🟢⬆ | +5,513% → **+616%** 🔴⬇ |
| V03 V01, tight base only (10-bar range ≤ 2.5 ATR) | 1,940 → **477** | 1,200 / 740 → **314 / 163** | 61.9% → **65.8%** 🟢⬆ | 2.10 → **2.30** 🟢⬆ | +20,080% → **+4,868%** 🔴⬇ | -9,568% → **-2,112%** 🟢⬆ | +10,511% → **+2,756%** 🔴⬇ | -12.93% → **-12.96%** 🔴⬇ | +0.51 → **+0.55** 🟢⬆ | 11 → **7** 🟢⬆ | -698% → **-207%** 🟢⬆ | +5,513% → **+1,513%** 🔴⬇ |
| V04 V01, partial at +0.5R | 1,940 → **1,416** | 1,200 / 740 → **1,001 / 415** | 61.9% → **70.7%** 🟢⬆ | 2.10 → **2.70** 🟢⬆ | +20,080% → **+12,600%** 🔴⬇ | -9,568% → **-4,672%** 🟢⬆ | +10,511% → **+7,928%** 🔴⬇ | -12.93% → **-11.26%** 🟢⬆ | +0.51 → **+0.53** 🟢⬆ | 11 → **9** 🟢⬆ | -698% → **-293%** 🟢⬆ | +5,513% → **+3,754%** 🔴⬇ |
| V05 V04, BE only after a higher swing low | 1,940 → **1,366** | 1,200 / 740 → **894 / 472** | 61.9% → **65.4%** 🟢⬆ | 2.10 → **2.68** 🟢⬆ | +20,080% → **+12,849%** 🔴⬇ | -9,568% → **-4,786%** 🟢⬆ | +10,511% → **+8,063%** 🔴⬇ | -12.93% → **-10.14%** 🟢⬆ | +0.51 → **+0.57** 🟢⬆ | 11 → **10** 🟢⬆ | -698% → **-296%** 🟢⬆ | +5,513% → **+4,124%** 🔴⬇ |
| V06 V04, no BE (stop stays, as ONE) | 1,940 → **1,355** | 1,200 / 740 → **868 / 487** | 61.9% → **64.1%** 🟢⬆ | 2.10 → **2.70** 🟢⬆ | +20,080% → **+12,918%** 🔴⬇ | -9,568% → **-4,791%** 🟢⬆ | +10,511% → **+8,126%** 🔴⬇ | -12.93% → **-9.84%** 🟢⬆ | +0.51 → **+0.58** 🟢⬆ | 11 → **10** 🟢⬆ | -698% → **-296%** 🟢⬆ | +5,513% → **+4,238%** 🔴⬇ |
| V07 V01, pullback entry: retest of the broken high within 10 bars (low ≤ level + 0.5 ATR, close > level) | 1,940 → **1,050** | 1,200 / 740 → **577 / 473** | 61.9% → **55.0%** 🔴⬇ | 2.10 → **1.65** 🔴⬇ | +20,080% → **+6,299%** 🔴⬇ | -9,568% → **-3,815%** 🟢⬆ | +10,511% → **+2,484%** 🔴⬇ | -12.93% → **-8.07%** 🟢⬆ | +0.51 → **+0.45** 🔴⬇ | 11 → **10** 🟢⬆ | -698% → **-266%** 🟢⬆ | +5,513% → **+668%** 🔴⬇ |
| V08 ONE-shaped control on BO only: stop 3 ATR, 1/3 at +3 ATR, no BE, SMA20 | 1,940 → **994** | 1,200 / 740 → **634 / 360** | 61.9% → **63.8%** 🟢⬆ | 2.10 → **2.37** 🟢⬆ | +20,080% → **+11,855%** 🔴⬇ | -9,568% → **-5,007%** 🟢⬆ | +10,511% → **+6,848%** 🔴⬇ | -12.93% → **-13.91%** 🔴⬇ | +0.51 → **+0.67** 🟢⬆ | 11 → **8** 🟢⬆ | -698% → **-392%** 🟢⬆ | +5,513% → **+3,983%** 🔴⬇ |
| V09 V04, 60-bar breakout instead of 120 | 1,940 → **1,901** | 1,200 / 740 → **1,333 / 568** | 61.9% → **70.1%** 🟢⬆ | 2.10 → **2.75** 🟢⬆ | +20,080% → **+16,469%** 🔴⬇ | -9,568% → **-5,988%** 🟢⬆ | +10,511% → **+10,482%** 🔴⬇ | -12.93% → **-10.54%** 🟢⬆ | +0.51 → **+0.53** 🟢⬆ | 11 → **10** 🟢⬆ | -698% → **-561%** 🟢⬆ | +5,513% → **+5,015%** 🔴⬇ |
| V10 V04, rest trailed by SMA50 | 1,940 → **1,229** | 1,200 / 740 → **820 / 409** | 61.9% → **66.7%** 🟢⬆ | 2.10 → **3.19** 🟢⬆ | +20,080% → **+13,632%** 🔴⬇ | -9,568% → **-4,274%** 🟢⬆ | +10,511% → **+9,358%** 🔴⬇ | -12.93% → **-10.45%** 🟢⬆ | +0.51 → **+0.76** 🟢⬆ | 11 → **10** 🟢⬆ | -698% → **-437%** 🟢⬆ | +5,513% → **+3,410%** 🔴⬇ |
| V11 V04, rest trailed by close < 20-bar low | 1,940 → **1,194** | 1,200 / 740 → **801 / 393** | 61.9% → **67.1%** 🟢⬆ | 2.10 → **3.29** 🟢⬆ | +20,080% → **+13,648%** 🔴⬇ | -9,568% → **-4,145%** 🟢⬆ | +10,511% → **+9,503%** 🔴⬇ | -12.93% → **-10.55%** 🟢⬆ | +0.51 → **+0.79** 🟢⬆ | 11 → **10** 🟢⬆ | -698% → **-433%** 🟢⬆ | +5,513% → **+3,593%** 🔴⬇ |
| V12 V04, cap 250 bars | 1,940 → **1,410** | 1,200 / 740 → **1,001 / 409** | 61.9% → **71.0%** 🟢⬆ | 2.10 → **2.72** 🟢⬆ | +20,080% → **+12,623%** 🔴⬇ | -9,568% → **-4,644%** 🟢⬆ | +10,511% → **+7,979%** 🔴⬇ | -12.93% → **-11.35%** 🟢⬆ | +0.51 → **+0.54** 🟢⬆ | 11 → **9** 🟢⬆ | -698% → **-293%** 🟢⬆ | +5,513% → **+3,786%** 🔴⬇ |
| V13 V04, stop below the 20-bar low | 1,940 → **1,412** | 1,200 / 740 → **1,001 / 411** | 61.9% → **70.9%** 🟢⬆ | 2.10 → **2.69** 🟢⬆ | +20,080% → **+12,642%** 🔴⬇ | -9,568% → **-4,696%** 🟢⬆ | +10,511% → **+7,946%** 🔴⬇ | -12.93% → **-11.43%** 🟢⬆ | +0.51 → **+0.54** 🟢⬆ | 11 → **9** 🟢⬆ | -698% → **-304%** 🟢⬆ | +5,513% → **+3,771%** 🔴⬇ |
| V14 V04, partial at +0.75R | 1,940 → **1,318** | 1,200 / 740 → **911 / 407** | 61.9% → **69.1%** 🟢⬆ | 2.10 → **2.59** 🟢⬆ | +20,080% → **+13,955%** 🔴⬇ | -9,568% → **-5,394%** 🟢⬆ | +10,511% → **+8,561%** 🔴⬇ | -12.93% → **-13.25%** 🔴⬇ | +0.51 → **+0.62** 🟢⬆ | 11 → **7** 🟢⬆ | -698% → **-326%** 🟢⬆ | +5,513% → **+4,509%** 🔴⬇ |
| V15 V04, stop clipped at 2.5 ATR | 1,940 → **1,492** | 1,200 / 740 → **1,007 / 485** | 61.9% → **67.5%** 🟢⬆ | 2.10 → **2.79** 🟢⬆ | +20,080% → **+11,935%** 🔴⬇ | -9,568% → **-4,279%** 🟢⬆ | +10,511% → **+7,656%** 🔴⬇ | -12.93% → **-8.82%** 🟢⬆ | +0.51 → **+0.58** 🟢⬆ | 11 → **9** 🟢⬆ | -698% → **-244%** 🟢⬆ | +5,513% → **+3,547%** 🔴⬇ |
| V16 V04, partial 1/4 instead of 1/3 | 1,940 → **1,416** | 1,200 / 740 → **947 / 469** | 61.9% → **66.9%** 🟢⬆ | 2.10 → **2.84** 🟢⬆ | +20,080% → **+13,493%** 🔴⬇ | -9,568% → **-4,748%** 🟢⬆ | +10,511% → **+8,744%** 🔴⬇ | -12.93% → **-10.12%** 🟢⬆ | +0.51 → **+0.59** 🟢⬆ | 11 → **9** 🟢⬆ | -698% → **-305%** 🟢⬆ | +5,513% → **+4,248%** 🔴⬇ |
| V17 V09 + rest trailed by close < 20-bar low | 1,940 → **1,606** | 1,200 / 740 → **1,055 / 551** | 61.9% → **65.7%** 🟢⬆ | 2.10 → **3.28** 🟢⬆ | +20,080% → **+17,073%** 🔴⬇ | -9,568% → **-5,212%** 🟢⬆ | +10,511% → **+11,861%** 🟢⬆ | -12.93% → **-9.46%** 🟢⬆ | +0.51 → **+0.72** 🟢⬆ | 11 → **13** 🔴⬇ | -698% → **-667%** 🟢⬆ | +5,513% → **+4,608%** 🔴⬇ |
| V18 V09 + rest trailed by SMA50 | 1,940 → **1,656** | 1,200 / 740 → **1,102 / 554** | 61.9% → **66.5%** 🟢⬆ | 2.10 → **3.19** 🟢⬆ | +20,080% → **+17,270%** 🔴⬇ | -9,568% → **-5,407%** 🟢⬆ | +10,511% → **+11,863%** 🟢⬆ | -12.93% → **-9.76%** 🟢⬆ | +0.51 → **+0.71** 🟢⬆ | 11 → **13** 🔴⬇ | -698% → **-669%** 🟢⬆ | +5,513% → **+4,212%** 🔴⬇ |
| V19 V04 with a 40-bar breakout | 1,940 → **2,272** | 1,200 / 740 → **1,581 / 691** | 61.9% → **69.6%** 🟢⬆ | 2.10 → **2.74** 🟢⬆ | +20,080% → **+19,250%** 🔴⬇ | -9,568% → **-7,033%** 🟢⬆ | +10,511% → **+12,217%** 🟢⬆ | -12.93% → **-10.18%** 🟢⬆ | +0.51 | 11 → **10** 🟢⬆ | -698% → **-559%** 🟢⬆ | +5,513% → **+5,954%** 🟢⬆ |
| V20 V17 with a 40-bar breakout | 1,940 → **1,912** | 1,200 / 740 → **1,240 / 672** | 61.9% → **64.9%** 🟢⬆ | 2.10 → **3.33** 🟢⬆ | +20,080% → **+20,030%** 🔴⬇ | -9,568% → **-6,020%** 🟢⬆ | +10,511% → **+14,010%** 🟢⬆ | -12.93% → **-8.96%** 🟢⬆ | +0.51 → **+0.71** 🟢⬆ | 11 → **10** 🟢⬆ | -698% → **-615%** 🟢⬆ | +5,513% → **+5,842%** 🟢⬆ |
| V21 V19 neighbour: 30-bar breakout | 1,940 → **2,633** | 1,200 / 740 → **1,788 / 845** | 61.9% → **67.9%** 🟢⬆ | 2.10 → **2.49** 🟢⬆ | +20,080% → **+21,468%** 🟢⬆ | -9,568% → **-8,613%** 🟢⬆ | +10,511% → **+12,855%** 🟢⬆ | -12.93% → **-10.19%** 🟢⬆ | +0.51 → **+0.47** 🔴⬇ | 11 → **16** 🔴⬇ | -698% → **-740%** 🔴⬇ | +5,513% → **+5,955%** 🟢⬆ |
| V22 V19 neighbour: 50-bar breakout | 1,940 → **2,042** | 1,200 / 740 → **1,444 / 598** | 61.9% → **70.7%** 🟢⬆ | 2.10 → **2.90** 🟢⬆ | +20,080% → **+17,757%** 🔴⬇ | -9,568% → **-6,124%** 🟢⬆ | +10,511% → **+11,633%** 🟢⬆ | -12.93% → **-10.24%** 🟢⬆ | +0.51 → **+0.54** 🟢⬆ | 11 → **10** 🟢⬆ | -698% → **-540%** 🟢⬆ | +5,513% → **+5,801%** 🟢⬆ |
| V23 V19 with the pullback (retest) entry | 1,940 → **1,839** | 1,200 / 740 → **968 / 871** | 61.9% → **52.6%** 🔴⬇ | 2.10 → **1.59** 🔴⬇ | +20,080% → **+8,279%** 🔴⬇ | -9,568% → **-5,218%** 🟢⬆ | +10,511% → **+3,062%** 🔴⬇ | -12.93% → **-5.99%** 🟢⬆ | +0.51 → **+0.35** 🔴⬇ | 11 → **14** 🔴⬇ | -698% → **-450%** 🟢⬆ | +5,513% → **+227%** 🔴⬇ |
| V24 V19 + volume dry-up (10-bar vol / prior 50 ≤ 1.06) | 1,940 → **1,295** | 1,200 / 740 → **891 / 404** | 61.9% → **68.8%** 🟢⬆ | 2.10 → **2.70** 🟢⬆ | +20,080% → **+10,361%** 🔴⬇ | -9,568% → **-3,840%** 🟢⬆ | +10,511% → **+6,521%** 🔴⬇ | -12.93% → **-9.51%** 🟢⬆ | +0.51 → **+0.52** 🟢⬆ | 11 → **9** 🟢⬆ | -698% → **-233%** 🟢⬆ | +5,513% → **+2,981%** 🔴⬇ |
| V25 V19 + BE only after a higher swing low | 1,940 → **2,217** | 1,200 / 740 → **1,411 / 806** | 61.9% → **63.6%** 🟢⬆ | 2.10 → **2.69** 🟢⬆ | +20,080% → **+19,504%** 🔴⬇ | -9,568% → **-7,247%** 🟢⬆ | +10,511% → **+12,257%** 🟢⬆ | -12.93% → **-8.99%** 🟢⬆ | +0.51 → **+0.53** 🟢⬆ | 11 → **14** 🔴⬇ | -698% → **-525%** 🟢⬆ | +5,513% → **+6,335%** 🟢⬆ |
| V26 V19 + stop below the 20-bar low | 1,940 → **2,268** | 1,200 / 740 → **1,579 / 689** | 61.9% → **69.6%** 🟢⬆ | 2.10 → **2.69** 🟢⬆ | +20,080% → **+19,306%** 🔴⬇ | -9,568% → **-7,187%** 🟢⬆ | +10,511% → **+12,119%** 🟢⬆ | -12.93% → **-10.43%** 🟢⬆ | +0.51 → **+0.50** 🔴⬇ | 11 → **10** 🟢⬆ | -698% → **-594%** 🟢⬆ | +5,513% → **+5,895%** 🟢⬆ |
| V27 V19 + tight base (10-bar range ≤ 3.06 ATR) | 1,940 → **1,530** | 1,200 / 740 → **1,060 / 470** | 61.9% → **69.3%** 🟢⬆ | 2.10 → **2.47** 🟢⬆ | +20,080% → **+12,063%** 🔴⬇ | -9,568% → **-4,874%** 🟢⬆ | +10,511% → **+7,189%** 🔴⬇ | -12.93% → **-10.37%** 🟢⬆ | +0.51 → **+0.46** 🔴⬇ | 11 → **12** 🔴⬇ | -698% → **-427%** 🟢⬆ | +5,513% → **+3,214%** 🔴⬇ |
| V28 V19 + stop clipped at 2.5 ATR | 1,940 → **2,393** | 1,200 / 740 → **1,598 / 795** | 61.9% → **66.8%** 🟢⬆ | 2.10 → **2.89** 🟢⬆ | +20,080% → **+18,440%** 🔴⬇ | -9,568% → **-6,374%** 🟢⬆ | +10,511% → **+12,066%** 🟢⬆ | -12.93% → **-8.02%** 🟢⬆ | +0.51 → **+0.56** 🟢⬆ | 11 → **13** 🔴⬇ | -698% → **-433%** 🟢⬆ | +5,513% → **+5,820%** 🟢⬆ |
| V29 V19 + ATR14 ≤ 5.1% of price | 1,940 → **1,998** | 1,200 / 740 → **1,378 / 620** | 61.9% → **69.0%** 🟢⬆ | 2.10 → **2.81** 🟢⬆ | +20,080% → **+16,112%** 🔴⬇ | -9,568% → **-5,729%** 🟢⬆ | +10,511% → **+10,384%** 🔴⬇ | -12.93% → **-9.24%** 🟢⬆ | +0.51 → **+0.53** 🟢⬆ | 11 → **14** 🔴⬇ | -698% → **-560%** 🟢⬆ | +5,513% → **+4,982%** 🔴⬇ |

| Variant | Gate on DISCOVERY (information) | 1 WR ≥ 65% | 2 total & avg loss ≤ ONE | 3 streak & DD ≤ ONE | 4 net w/o top 5% ≥ ONE | 5 PF ≥ ONE | 6 trades ≥ 50% ONE |
|---|---|---|---|---|---|---|---|
| V01 | FAIL | ❌ | ❌ | ✅ | ❌ | ✅ | ✅ |
| V02 | FAIL | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ |
| V03 | FAIL | ✅ | ❌ | ✅ | ❌ | ✅ | ❌ |
| V04 | PROMISING | ✅ | ✅ | ✅ | ❌ | ✅ | ✅ |
| V05 | PROMISING | ✅ | ✅ | ✅ | ❌ | ✅ | ✅ |
| V06 | FAIL | ❌ | ✅ | ✅ | ❌ | ✅ | ✅ |
| V07 | FAIL | ❌ | ✅ | ✅ | ❌ | ❌ | ✅ |
| V08 | FAIL | ❌ | ❌ | ✅ | ❌ | ✅ | ✅ |
| V09 | PROMISING | ✅ | ✅ | ✅ | ❌ | ✅ | ✅ |
| V10 | PROMISING | ✅ | ✅ | ✅ | ❌ | ✅ | ✅ |
| V11 | PROMISING | ✅ | ✅ | ✅ | ❌ | ✅ | ✅ |
| V12 | PROMISING | ✅ | ✅ | ✅ | ❌ | ✅ | ✅ |
| V13 | PROMISING | ✅ | ✅ | ✅ | ❌ | ✅ | ✅ |
| V14 | FAIL | ✅ | ❌ | ✅ | ❌ | ✅ | ✅ |
| V15 | PROMISING | ✅ | ✅ | ✅ | ❌ | ✅ | ✅ |
| V16 | PROMISING | ✅ | ✅ | ✅ | ❌ | ✅ | ✅ |
| V17 | FAIL | ✅ | ✅ | ❌ | ❌ | ✅ | ✅ |
| V18 | FAIL | ✅ | ✅ | ❌ | ❌ | ✅ | ✅ |
| V19 | PASS | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| V20 | FAIL | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ |
| V21 | FAIL | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ |
| V22 | PASS | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| V23 | FAIL | ❌ | ✅ | ❌ | ❌ | ❌ | ✅ |
| V24 | PROMISING | ✅ | ✅ | ✅ | ❌ | ✅ | ✅ |
| V25 | FAIL | ❌ | ✅ | ❌ | ✅ | ✅ | ✅ |
| V26 | PASS | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| V27 | FAIL | ✅ | ✅ | ❌ | ❌ | ✅ | ✅ |
| V28 | FAIL | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ |
| V29 | FAIL | ✅ | ✅ | ❌ | ❌ | ✅ | ✅ |

### F1 (= V19) on DISCOVERY: 40-bar breakout; stop 10-bar low − 0.25 ATR clipped to 1–3 ATR; 1/3 at +0.5R; then stop to entry; rest on close < SMA20; 120-bar cap

| Rows | Trades | W / L | WR | PF | Total Win | Total Loss | Net | Avg Loss | Avg R | Streak | Max DD | Net w/o top 5% |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| ONE | 1,940 | 1,200 / 740 | 61.9% | 2.10 | +20,080% | -9,568% | +10,511% | -12.93% | +0.51 | 11 | -698% | +5,513% |
| F1 | 2,272 | 1,581 / 691 | 69.6% | 2.74 | +19,250% | -7,033% | +12,217% | -10.18% | +0.51 | 10 | -559% | +5,954% |
| Random entries, same exits (median of 50 seeds; same per-stock density) | 2,674 | — | 57.8% | 1.53 | +12,905% | -8,404% | +4,479% | -7.47% | +0.20 | 16 | -751% | -205% |

Seeds with WR ≥ F1's: 0 / 50; F1 − random median: WR +11.7 pts, PF +1.21.

Per entry year (trades / WR / PF / total loss / net / streak):

| Year | ONE | F1 |
|---|---|---|
| 2002 | 20 / 45.0% / 1.20 / -91 / +18 / 4 | 28 / 46.4% / 1.41 / -105 / +43 / 7 |
| 2003 | 66 / 68.2% / 2.43 / -230 / +328 / 7 | 76 / 61.8% / 3.78 / -191 / +531 / 6 |
| 2004 | 69 / 75.4% / 5.61 / -126 / +582 / 5 | 91 / 68.1% / 4.45 / -194 / +669 / 4 |
| 2005 | 114 / 86.0% / 13.60 / -177 / +2,229 / 2 | 118 / 83.1% / 12.38 / -195 / +2,215 / 2 |
| 2006 | 81 / 64.2% / 3.72 / -434 / +1,178 / 4 | 92 / 85.9% / 8.96 / -193 / +1,535 / 2 |
| 2007 | 102 / 69.6% / 3.81 / -425 / +1,197 / 4 | 117 / 77.8% / 4.99 / -334 / +1,334 / 3 |
| 2008 | 84 / 48.8% / 0.96 / -780 / -33 / 7 | 72 / 63.9% / 1.83 / -344 / +286 / 5 |
| 2009 | 119 / 69.7% / 2.68 / -692 / +1,163 / 5 | 146 / 79.5% / 4.81 / -333 / +1,268 / 7 |
| 2010 | 107 / 63.6% / 1.42 / -492 / +205 / 3 | 154 / 70.8% / 1.30 / -520 / +156 / 3 |
| 2011 | 45 / 46.7% / 0.58 / -297 / -125 / 4 | 61 / 50.8% / 0.63 / -344 / -129 / 6 |
| 2012 | 108 / 67.6% / 1.81 / -556 / +451 / 5 | 138 / 76.8% / 3.31 / -343 / +791 / 7 |
| 2013 | 135 / 71.1% / 3.67 / -402 / +1,074 / 4 | 164 / 70.7% / 2.87 / -428 / +799 / 8 |
| 2014 | 149 / 50.3% / 1.31 / -845 / +263 / 6 | 168 / 67.3% / 1.84 / -514 / +431 / 7 |
| 2015 | 74 / 28.4% / 0.50 / -595 / -296 / 8 | 84 / 42.9% / 0.68 / -490 / -157 / 7 |
| 2016 | 169 / 57.4% / 2.10 / -876 / +967 / 8 | 196 / 75.5% / 3.86 / -479 / +1,371 / 4 |
| 2017 | 224 / 71.9% / 3.04 / -778 / +1,590 / 5 | 242 / 75.6% / 3.16 / -578 / +1,250 / 4 |
| 2018 | 131 / 54.2% / 1.16 / -801 / +124 / 9 | 154 / 60.4% / 1.27 / -641 / +175 / 9 |
| 2019 | 143 / 46.2% / 0.59 / -972 / -403 / 11 | 171 / 55.0% / 0.56 / -806 / -351 / 10 |

Losers by exit:

| Exit | Losers | Avg loss % | Total % | Avg stop distance (ATR) |
|---|---|---|---|---|
| Stop | 538 | -12.66 | -6,812 | 2.95 |
| Target, then Breakeven | 143 | -1.10 | -158 | 2.94 |
| Time | 10 | -6.28 | -63 | 2.96 |

### F2 (= V22) on DISCOVERY: 50-bar breakout; otherwise as F1

| Rows | Trades | W / L | WR | PF | Total Win | Total Loss | Net | Avg Loss | Avg R | Streak | Max DD | Net w/o top 5% |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| ONE | 1,940 | 1,200 / 740 | 61.9% | 2.10 | +20,080% | -9,568% | +10,511% | -12.93% | +0.51 | 11 | -698% | +5,513% |
| F2 | 2,042 | 1,444 / 598 | 70.7% | 2.90 | +17,757% | -6,124% | +11,633% | -10.24% | +0.54 | 10 | -540% | +5,801% |
| Random entries, same exits (median of 50 seeds; same per-stock density) | 2,423 | — | 57.9% | 1.55 | +11,892% | -7,647% | +4,170% | -7.47% | +0.21 | 15 | -674% | -111% |

Seeds with WR ≥ F2's: 0 / 50; F2 − random median: WR +12.8 pts, PF +1.35.

Per entry year (trades / WR / PF / total loss / net / streak):

| Year | ONE | F2 |
|---|---|---|
| 2002 | 20 / 45.0% / 1.20 / -91 / +18 / 4 | 27 / 48.1% / 1.33 / -110 / +37 / 7 |
| 2003 | 66 / 68.2% / 2.43 / -230 / +328 / 7 | 67 / 67.2% / 4.70 / -146 / +540 / 5 |
| 2004 | 69 / 75.4% / 5.61 / -126 / +582 / 5 | 81 / 66.7% / 4.24 / -179 / +579 / 4 |
| 2005 | 114 / 86.0% / 13.60 / -177 / +2,229 / 2 | 116 / 85.3% / 13.78 / -173 / +2,214 / 2 |
| 2006 | 81 / 64.2% / 3.72 / -434 / +1,178 / 4 | 83 / 84.3% / 7.57 / -208 / +1,366 / 3 |
| 2007 | 102 / 69.6% / 3.81 / -425 / +1,197 / 4 | 110 / 79.1% / 5.81 / -285 / +1,371 / 3 |
| 2008 | 84 / 48.8% / 0.96 / -780 / -33 / 7 | 62 / 61.3% / 1.90 / -304 / +272 / 7 |
| 2009 | 119 / 69.7% / 2.68 / -692 / +1,163 / 5 | 138 / 77.5% / 3.48 / -387 / +959 / 5 |
| 2010 | 107 / 63.6% / 1.42 / -492 / +205 / 3 | 137 / 70.1% / 1.23 / -463 / +106 / 5 |
| 2011 | 45 / 46.7% / 0.58 / -297 / -125 / 4 | 48 / 50.0% / 0.64 / -310 / -110 / 7 |
| 2012 | 108 / 67.6% / 1.81 / -556 / +451 / 5 | 126 / 78.6% / 3.61 / -296 / +774 / 6 |
| 2013 | 135 / 71.1% / 3.67 / -402 / +1,074 / 4 | 147 / 74.8% / 4.08 / -288 / +886 / 5 |
| 2014 | 149 / 50.3% / 1.31 / -845 / +263 / 6 | 157 / 68.2% / 1.91 / -467 / +427 / 4 |
| 2015 | 74 / 28.4% / 0.50 / -595 / -296 / 8 | 65 / 49.2% / 1.10 / -286 / +28 / 5 |
| 2016 | 169 / 57.4% / 2.10 / -876 / +967 / 8 | 176 / 76.7% / 3.68 / -438 / +1,173 / 4 |
| 2017 | 224 / 71.9% / 3.04 / -778 / +1,590 / 5 | 221 / 75.1% / 3.27 / -523 / +1,187 / 4 |
| 2018 | 131 / 54.2% / 1.16 / -801 / +124 / 9 | 119 / 62.2% / 1.41 / -467 / +190 / 10 |
| 2019 | 143 / 46.2% / 0.59 / -972 / -403 / 11 | 162 / 54.3% / 0.54 / -793 / -365 / 7 |

Losers by exit:

| Exit | Losers | Avg loss % | Total % | Avg stop distance (ATR) |
|---|---|---|---|---|
| Stop | 463 | -12.78 | -5,915 | 2.95 |
| Target, then Breakeven | 124 | -1.13 | -140 | 2.95 |
| Time | 11 | -6.26 | -69 | 2.97 |

<!-- run time 6 s -->
