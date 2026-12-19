# R19 Phase B: does the index filter or any entry variant improve ONE's book?

## Verdict

- **X-IDX (index trend not Down on BO, PB and TR): FAIL, not PROMISING.** Sized CAGR is lower (12.74% vs 13.18%), sized DD is deeper (−43.0% vs −35.7%), and the yearly t is 0.63 against a bar of 3. It beats a random skip of the same size 18/20, but by a small margin.
- **PICK (walk-forward record): FAIL.** It gives the same per-trade result as skipping ONE's signals at random (net/t +5.43% vs control +5.45%; beats the control 9/20). Its 2020–26 WR (65.6% vs 66.6%) and loss/trade (−4.96% vs −4.71%) are worse than ONE's. t 1.17.
- **Data:** in-sample 2008–2026, EGX100 + OPEN extras, today's listings. X-IDX was chosen after Phase A on the same data, so it is data-snooped. PICK is a walk-forward record, but it is not clean out-of-sample: its U5 picks for 2009–19 use a CMF cut (0.199) fitted on 2008–19. EXAM was never run. **The forward log is the only clean test.**

## Comparability

All rows come from the same one-position harness (same fills, universe, cut, one position per stock, 20 tie orders). Phase A per-signal numbers are not comparable to these and are not in the tables.

## Legend

**ONE** = today's One Position book (bold, baseline) · **X-IDX** = index not Down on all triggers (whole record, hindsight-chosen) · **PICK** = walk-forward record (U5 in 13 years, X-IDX in 5, ONE in 2008) · family bests, whole record, **hindsight**: **P-IDX** (pillars), **M-OFF** (momentum point off), **V-OFF** (participation point off), **PT-BRK0** (break-strength point left out), **U5** (index not Down AND CMF(20) > 0.199) · **CTL-X / CTL-P** = mean of 20 matched random skips of the same share of ONE's signals, for X-IDX and for PICK (only the columns the runs recorded) · 👑 = best net/t among rows with WR ≥ ONE's. 🟢 better / 🔴 worse than ONE; ⚪ = within ±3 pts on sized CAGR/DD (tie-order noise). **ctrl** = seeds (of 20) where the row beats its random skip on net/t and loss/t.

NET is summed per-trade %; CAGR and DD are the sized 10-slot, 1%-risk book. W/TW/NET/TL fall for any row that takes fewer trades, so read L/t, STK and DD for losses. CTL rows take fewer trades than ONE by construction, so their 🟢 show how much of a gain random skipping alone gives.

(a) Trades and win size

| M | T | W | L | WR | mW | mL | pay | aW | aL | 0-2% |
|---|---|---|---|---|---|---|---|---|---|---|
| **ONE** | **4,268** | **2,641** | **1,627** | **61.88%** | **+11.20%** | **−13.73%** | **1.19** | **+16.79%** | **−14.06%** | **3.5%** |
| X-IDX | 3,883 | 2,446 🔴 | 1,437 🟢 | 62.99% 🟢 | +11.18% 🔴 | −13.43% 🟢 | 1.22 🟢 | +16.74% 🔴 | −13.75% 🟢 | 3.6% 🔴 |
| PICK | 2,210 | 1,372 🔴 | 838 🟢 | 62.08% 🟢 | +11.80% 🟢 | −13.72% 🟢 | 1.23 🟢 | +17.34% 🟢 | −14.07% 🔴 | 2.9% 🟢 |
| P-IDX | 4,191 | 2,608 🔴 | 1,583 🟢 | 62.23% 🟢 | +11.13% 🔴 | −13.66% 🟢 | 1.21 🟢 | +16.84% 🟢 | −13.96% 🟢 | 3.5% 🔴 |
| M-OFF | 4,033 | 2,503 🔴 | 1,530 🟢 | 62.06% 🟢 | +11.33% 🟢 | −13.73% 🔴 | 1.19 🟢 | +16.83% 🟢 | −14.08% 🔴 | 3.5% 🔴 |
| V-OFF | 4,186 | 2,592 🔴 | 1,594 🟢 | 61.92% 🟢 | +11.24% 🟢 | −13.71% 🟢 | 1.19 🟢 | +16.78% 🔴 | −14.04% 🟢 | 3.5% 🔴 |
| PT-BRK0 | 4,147 | 2,581 🔴 | 1,566 🟢 | 62.24% 🟢 | +11.16% 🔴 | −13.72% 🟢 | 1.20 🟢 | +16.81% 🟢 | −14.03% 🟢 | 3.5% 🔴 |
| 👑 U5 | 1,503 | 979 🔴 | 524 🟢 | 65.14% 🟢 | +12.08% 🟢 | −12.85% 🟢 | 1.35 🟢 | +17.69% 🟢 | −13.09% 🟢 | 3.1% 🟢 |
| CTL-X | 3,979 | – | – | 62.88% 🟢 | +11.30% 🟢 | – | – | – | – | – |
| CTL-P | 2,447 | – | – | 62.53% 🟢 | – | – | – | – | – | – |

(b) Money, streak, sized book

| M | TW | TL | NET | w/o top5 | PF | net/t | L/t | STK | DD | CAGR | ctrl |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **ONE** | **+44,351%** | **−22,873%** | **+21,479%** | **+10,438%** | **1.94** | **+5.03%** | **−5.36%** | **17.9** | **−35.7%** | **13.18%** | **–** |
| X-IDX | +40,944% 🔴 | −19,762% 🟢 | +21,182% 🔴 | +11,144% 🟢 | 2.07 🟢 | +5.46% 🟢 | −5.09% 🟢 | 16.6 🟢 | −43.0% 🔴 | 12.74% ⚪ | 18/20 |
| PICK | +23,792% 🔴 | −11,789% 🟢 | +12,003% 🔴 | +6,257% 🔴 | 2.02 🟢 | +5.43% 🟢 | −5.33% 🟢 | 16.4 🟢 | −27.4% 🟢 | 13.65% ⚪ | 9/20 |
| P-IDX | +43,920% 🔴 | −22,100% 🟢 | +21,820% 🟢 | +10,871% 🟢 | 1.99 🟢 | +5.21% 🟢 | −5.27% 🟢 | 17.6 🟢 | −36.7% ⚪ | 14.53% ⚪ | 19/20 |
| M-OFF | +42,119% 🔴 | −21,547% 🟢 | +20,571% 🔴 | +10,046% 🔴 | 1.95 🟢 | +5.10% 🟢 | −5.34% 🟢 | 15.4 🟢 | −30.2% 🟢 | 14.98% ⚪ | 7/20 |
| V-OFF | +43,495% 🔴 | −22,388% 🟢 | +21,108% 🔴 | +10,275% 🔴 | 1.94 🟢 | +5.04% 🟢 | −5.35% 🟢 | 16.3 🟢 | −31.9% 🟢 | 13.88% ⚪ | n/a |
| PT-BRK0 | +43,396% 🔴 | −21,967% 🟢 | +21,428% 🔴 | +10,526% 🟢 | 1.98 🟢 | +5.17% 🟢 | −5.30% 🟢 | 17.4 🟢 | −29.4% 🟢 | 14.87% ⚪ | 16/20 |
| 👑 U5 | +17,314% 🔴 | −6,858% 🟢 | +10,455% 🔴 | +6,283% 🔴 | 2.52 🟢 | +6.96% 🟢 | −4.56% 🟢 | 11.6 🟢 | −22.9% 🟢 | 17.36% 🟢 | 20/20 |
| CTL-X | – | – | – | – | – | +5.37% 🟢 | −5.21% 🟢 | – | – | – | – |
| CTL-P | – | – | – | – | – | +5.45% 🟢 | −5.42% 🔴 | – | – | – | – |


The 👑 row (U5) is hindsight on the whole record: it keeps 35% of ONE's trades, beats its random skip 20/20, but its yearly t is 2.57 (< 3), and the walk-forward built on it (PICK) failed.

## What we learned

1. **RSI, MACD, Stoch, volume and the other points barely matter inside ONE's book.** Switching them swaps a handful of trades; M-OFF, V-OFF and PT-BRK0 move net/t by +0.01 to +0.14 pts and none beats its random skip reliably (M-OFF 7/20, PT-BRK0 16/20, V-OFF not run). Skeptic check on RSI/MACD variants: mW 11.14–11.33, 0-2% share 3.47–3.57%, net/t change ≤ 0.07.
2. **The index filter is the only real lever, and it is small.** X-IDX: WR 62.99% vs 61.88%, loss/t −5.09% vs −5.36%, streak 16.6 vs 17.9, net/t +5.46% vs +5.03%. But a random skip of the same size already gets WR 62.88%, net/t +5.37% and loss/t −5.21%. X-IDX's own edge over random is about +0.11 WR, +0.09 net/t and −0.12 loss/t, and its median win (+11.18%) is below the control's (+11.30%). It costs the sized book: DD −43.0% vs −35.7%, and −48.7% vs −40.4% at double costs.
3. **It is not stable.** Moving the SMA or slope lookback gives t 0.24–1.14 and DD −34.9% to −43.0%. It beats ONE in only 10 of 19 years. It gives up strong years (2013 +1.7% vs +12.4%, 2016 +16.2% vs +33.6%, 2021 +0.0% vs +22.6%). The help comes from PB and TR, not BO.
4. **The best-looking number is the hindsight U5 (WR 65.14%, mW +12.08%, loss/t −4.56%, STK 11.6, DD −22.9%, CAGR 17.36%).** It does not carry into walk-forward, and its CMF cut is fragile: at 0.15 / 0.17 / 0.23 / 0.25 its t is 0.88 / 2.07 / 1.95 / 1.28 against 2.57 at 0.199.
5. **PICK looks good on loss lines (loss total −11,789%, DD −27.4%) only because it takes 2,210 trades vs 4,268.** Per trade it equals a random skip.
6. **No bug found:** parity 0 differ (4,764 = 4,764), re-runs byte-identical, the index filter is causal (perturbing future index bars changes nothing), no edge on shuffled prices for U5 (0/20).

None of this reaches the WR > 65% target on a usable trade count (only U5 does, on 35% of the trades, in hindsight). Nothing goes to CONFIRM, EXAM, Pine or ThndrX; no PR.

## Decision

Do you want X-IDX and U5 added to the forward-scan paper logs (free, and the only clean test), and entry-point research on ONE closed here, or do you want a different lever tried next?
