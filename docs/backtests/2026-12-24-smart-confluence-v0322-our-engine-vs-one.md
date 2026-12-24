# Smart Confluence v03.22 on OUR backtest engine vs ONE

Information-only check, 2026-12-24 (follow-up to `2026-12-24-smart-confluence-v0322-vs-one.md`, which ran HIS Python engine
on our data). Here his indicator itself runs inside our Node backtester. Nothing in our indicators changes.

## What was run

- **Port:** `tools/backtest/research/smart-confluence/sc-engine.mjs` = `Smart_Confluence.pine` v03.22
  (`AhmedElmasry700/smart-indicator` @ 63e10ea) ported 1:1 to Node, EGX path, default inputs (quick lots off, dip lot on,
  give-back on, regime index EGX:EGX70EWI, VWAP 3-month). Every block cites its Pine line.
- **Data and costs as ONE:** our `data/egx-div` (101 stocks, TradingView EGX, dividend-adjusted, to 2026-12-23),
  `_EGX70EWI.csv` as the regime index (from 2017; before that the Pine's index lines are na and it fails open, as on
  TradingView), entry at the signal close, 0.15% per side (0.30% round trip), the same tables and sized sim as ONE.
- **Parity with TradingView:** his Strategy Tester twin (`backtest/Smart_Confluence_Backtest.pine`, same code plus orders)
  run live on 12 EGX stocks in TradingView (full history from 2001), its trade list read and compared bar for bar with
  the port (`parity.mjs`, fixtures in `parity/`): **402 of 404 main trades have the identical entry and exit bar.**
  The 4 differences all sit in a stock's first 41–105 bars (indicator warm-up). One TradingView row books a trade as
  closed on an "ADD STOP": the twin's `strategy.close("SC Add")` closes FIFO; the engine's trade is still open, as in the port.

```
ABUK: TV 40 main trades, Node 40, identical entry+exit bar 39
   TV only : 2001-07-11 -> 2001-08-29  0.14 -> 0.12
   Node only: 2001-08-07 -> 2001-08-29  0.125 -> 0.127 lock climax_bo
AMOC: TV 33 main trades, Node 33, identical entry+exit bar 33
COMI: TV 32 main trades, Node 32, identical entry+exit bar 32
EAST: TV 26 main trades, Node 27, identical entry+exit bar 26
   Node only: 2001-07-11 -> 2001-09-17  0.061 -> 0.062 lock climax_bo
EFIH: TV 9 main trades, Node 9, identical entry+exit bar 9
ETEL: TV 45 main trades, Node 45, identical entry+exit bar 45
HDBK: TV 33 main trades, Node 33, identical entry+exit bar 33
HRHO: TV 65 main trades, Node 65, identical entry+exit bar 65
JUFO: TV 28 main trades, Node 29, identical entry+exit bar 28
   Node only: 2010-11-10 -> 2010-12-09  2.082 -> 2.143 lock accum
ORAS: TV 9 main trades, Node 9, identical entry+exit bar 9
SWDY: TV 43 main trades, Node 43, identical entry+exit bar 43
TMGH: TV 41 main trades, Node 40, identical entry+exit bar 40
   TV only : 2008-02-04 -> 2008-04-16  10.04 -> 8.81
TOTAL: TV 404, Node 405, identical 402
```

## Models

- **ONE** = our live One Position model.
- **SC** = v03.22 on our engine, booked as his own backtest books it: first buy + Profit Ladder adds after fees
  (up to 6.4 first buys inside one trade's %), half-size buys at half, dip lots as their own rows. Locks fill as the Pine
  fills them: floor × 0.997 whenever the low touches it.
- **SC-G** = SC with a gap-aware lock fill: when the bar opens under floor × 0.997 the fill is the open. The Pine books
  floor × 0.997 even on a gap-down open, a price the stock never traded at that day.
- **SC-1G** = SC-G's trades, first buy only (no Profit Ladder adds) = one position per trade, ONE's own lens.
- **SC-R** = SC's exits on random entries (2% of flat bars, no gates, no buy-backs), seeds 1–3, medians.

All numbers are in-sample for both models. Trades across unadjusted restructurings (`jumpDays`) are removed.
👑 = best net without the top 5% of trades among rows with WR ≥ 58%.

## ALL (from 2002-06-11)

**Table 1: Headline**

| | Won / Lost | Win rate | Profit factor | Avg return | Total loss | Net profit | Losing streak | Max drawdown |
|---|---|---|---|---|---|---|---|---|
| **ONE 👑** | 1,581 / 799 | 66.4% | 2.70 | +7.56% | −10,566% | +17,989% | 15 | −347.7% |
| SC | 2,571 / 1,175 (▲990 / ▲376) 🟢 | 68.6% (▲2.2) 🟢 | 12.28 (▲9.57) 🟢 | +26.99% (▲19.43) 🟢 | −8,966% (▲1,599) 🟢 | +101,106% (▲83,117) 🟢 | 13 (▼2) 🟢 | −588.2% (▼240.5) 🔴 |
| SC-G | 2,112 / 1,500 (▲531 / ▲701) 🔴 | 58.5% (▼8.0) 🔴 | 10.92 (▲8.22) 🟢 | +26.85% (▲19.29) 🟢 | −9,771% (▲794) 🟢 | +96,973% (▲78,984) 🟢 | 13 (▼2) 🟢 | −795.3% (▼447.6) 🔴 |
| SC-1G | 2,214 / 1,398 (▲633 / ▲599) 🔴 | 61.3% (▼5.1) 🔴 | 6.12 (▲3.42) 🟢 | +12.70% (▲5.14) 🟢 | −8,951% (▲1,615) 🟢 | +45,866% (▲27,877) 🟢 | 9 (▼6) 🟢 | −429.4% (▼81.7) 🔴 |
| SC-R | 3,278 / 1,765 (▲1,697 / ▲966) 🔴 | 65.0% (▼1.4) 🔴 | 5.98 (▲3.27) 🟢 | +14.74% (▲7.18) 🟢 | −14,890% (▼4,324) 🔴 | +74,393% (▲56,405) 🟢 | 10 (▼5) 🟢 | −861.1% (▼513.4) 🔴 |

**Table 2: Results by size**

Each cell is trades · profit, then the change in trades / profit against ONE.

| Result | ONE | SC | SC-G | SC-1G | SC-R |
|---|---|---|---|---|---|
| **Wins** | | | | | |
| Tiny 0..1% | 29 · +14% | 932 · +765% (▲903 / ▲751) 🟢 | 721 · +540% (▲692 / ▲525) 🟢 | 715 · +538% (▲686 / ▲524) 🟢 | 1,368 · +1,174% (▲1,339 / ▲1,160) 🟢 |
| Small 1..3% | 113 · +225% | 1,184 · +2,702% (▲1,071 / ▲2,477) 🟢 | 944 · +2,120% (▲831 / ▲1,895) 🟢 | 932 · +2,094% (▲819 / ▲1,869) 🟢 | 1,497 · +3,535% (▲1,384 / ▲3,310) 🟢 |
| 3..10% | 568 · +3,745% | 96 · +586% (▼472 / ▼3,160) 🔴 | 98 · +593% (▼470 / ▼3,152) 🔴 | 80 · +513% (▼488 / ▼3,232) 🔴 | 108 · +682% (▼460 / ▼3,063) 🔴 |
| Medium 10..50% | 769 · +16,082% | 144 · +3,644% (▼625 / ▼12,438) 🔴 | 141 · +3,588% (▼628 / ▼12,494) 🔴 | 240 · +5,928% (▼529 / ▼10,154) 🔴 | 140 · +3,468% (▼629 / ▼12,614) 🔴 |
| Big 50..100% | 80 · +5,200% | 59 · +4,177% (▼21 / ▼1,023) 🔴 | 57 · +4,074% (▼23 / ▼1,126) 🔴 | 111 · +7,818% (▲31 / ▲2,618) 🟢 | 55 · +4,085% (▼25 / ▼1,114) 🔴 |
| Runners 100..400% | 22 · +3,288% | 81 · +16,746% (▲59 / ▲13,458) 🟢 | 79 · +16,466% (▲57 / ▲13,177) 🟢 | 112 · +21,395% (▲90 / ▲18,107) 🟢 | 79 · +14,967% (▲57 / ▲11,679) 🟢 |
| Huge over 400% | 0 · +0% | 75 · +81,453% (▲75 / ▲81,453) 🟢 | 72 · +79,364% (▲72 / ▲79,364) 🟢 | 24 · +16,530% (▲24 / ▲16,530) 🟢 | 62 · +61,716% (▲62 / ▲61,716) 🟢 |
| **All wins** | **1,581 · +28,554%** | 2,571 · +110,072% (▲990 / ▲81,518) | 2,112 · +106,744% (▲531 / ▲78,190) | 2,214 · +54,816% (▲633 / ▲26,262) | 3,278 · +89,382% (▲1,697 / ▲60,827) |
| **Losses** | | | | | |
| Scratch 0..−3% | 44 · −52% | 135 · −289% (▲91 / ▼237) 🔴 | 384 · −534% (▲340 / ▼483) 🔴 | 366 · −509% (▲322 / ▼457) 🔴 | 91 · −185% (▲47 / ▼133) 🔴 |
| Small −3..−7% | 59 · −311% | 596 · −3,083% (▲537 / ▼2,773) 🔴 | 627 · −3,228% (▲568 / ▼2,917) 🔴 | 596 · −3,069% (▲537 / ▼2,759) 🔴 | 926 · −4,775% (▲867 / ▼4,464) 🔴 |
| −7..−10% | 101 · −880% | 48 · −398% (▼53 / ▲482) 🟢 | 92 · −752% (▼9 / ▲127) 🟢 | 67 · −542% (▼34 / ▲338) 🟢 | 77 · −631% (▼24 / ▲249) 🟢 |
| Stop-size −10..−12% | 118 · −1,298% | 144 · −1,659% (▲26 / ▼361) 🔴 | 142 · −1,635% (▲24 / ▼337) 🔴 | 130 · −1,506% (▲12 / ▼207) 🔴 | 209 · −2,407% (▲91 / ▼1,109) 🔴 |
| Past the stop −12..−14% | 130 · −1,681% | 182 · −2,331% (▲52 / ▼650) 🔴 | 183 · −2,343% (▲53 / ▼662) 🔴 | 179 · −2,291% (▲49 / ▼610) 🔴 | 297 · −3,822% (▲167 / ▼2,142) 🔴 |
| Deep beyond −14% | 347 · −6,345% | 70 · −1,207% (▼277 / ▲5,138) 🟢 | 72 · −1,279% (▼275 / ▲5,066) 🟢 | 60 · −1,034% (▼287 / ▲5,310) 🟢 | 164 · −2,735% (▼183 / ▲3,609) 🟢 |
| **All losses** | **799 · −10,566%** | 1,175 · −8,966% (▲376 / ▲1,599) | 1,500 · −9,771% (▲701 / ▲794) | 1,398 · −8,951% (▲599 / ▲1,615) | 1,765 · −14,890% (▲966 / ▼4,324) |
| **Net profit** | **2,380 · +17,989%** | 3,746 · +101,106% (▲1,366 / ▲83,117) | 3,612 · +96,973% (▲1,232 / ▲78,984) | 3,612 · +45,866% (▲1,232 / ▲27,877) | 5,047 · +74,393% (▲2,667 / ▲56,405) |

**Table 3: Trade quality and money lines**

mW median win · mL median loss · pay avg win ÷ avg loss · s02 share of trades winning 0–2% · NETx5 net without the top 5% of trades · big share of net from trades above +100% · WRf / NETf win rate / net with next-open entry and 0.2%/side slippage · CAGR / SDD 10-slot sized sim (10% of closed equity per trade, entry order) · held median bars held

| | mW | mL | pay | s02 | NETx5 | big | WRf | NETf | CAGR | SDD | held |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **ONE** | **+11.4%** | **−13.1%** | **1.37** | **4%** | **8,686%** | **18%** | **64.2%** | **15,680%** | **34.5%** | **−23.7%** | **25** |
| SC | +2.5% 🔴 | −5.1% 🟢 | 5.61 🟢 | 34% 🔴 | 355% 🔴 | 97% 🔴 | 56.2% 🔴 | 98,847% 🟢 | 80.6% 🟢 | −16.2% 🟢 | 12 |
| SC-G | +2.5% 🔴 | −5.1% 🟢 | 7.76 🟢 | 28% 🔴 | −1,348% 🔴 | 99% 🔴 | 47.6% 🔴 | 94,824% 🟢 | 76.1% 🟢 | −23.8% 🔴 | 12 |
| SC-1G | +2.6% 🔴 | −5.1% 🟢 | 3.87 🟢 | 28% 🔴 | 4,038% 🔴 | 83% 🔴 | 50.6% 🔴 | 43,576% 🟢 | 44.4% 🟢 | −18.3% 🟢 | 12 |
| SC-R | +1.4% 🔴 | −5.1% 🟢 | 3.32 🟢 | 34% 🔴 | −7,961% 🔴 | 102% 🔴 | 56.6% 🔴 | 72,070% 🟢 | 45.8% 🟢 | −40.7% 🔴 | 10 |

## pre-2020

**Table 1: Headline**

| | Won / Lost | Win rate | Profit factor | Avg return | Total loss | Net profit | Losing streak | Max drawdown |
|---|---|---|---|---|---|---|---|---|
| **ONE 👑** | 852 / 435 | 66.2% | 2.67 | +7.29% | −5,616% | +9,377% | 9 | −347.7% |
| SC | 1,644 / 786 (▲792 / ▲351) 🟢 | 67.7% (▲1.5) 🟢 | 9.40 (▲6.73) 🟢 | +20.62% (▲13.34) 🟢 | −5,969% (▼352) 🔴 | +50,117% (▲40,740) 🟢 | 8 (▼1) 🟢 | −588.2% (▼240.5) 🔴 |
| SC-G | 1,366 / 974 (▲514 / ▲539) 🔴 | 58.4% (▼7.8) 🔴 | 8.31 (▲5.64) 🟢 | +20.09% (▲12.81) 🟢 | −6,428% (▼812) 🔴 | +47,018% (▲37,641) 🟢 | 9 (=) | −795.3% (▼447.6) 🔴 |
| SC-1G | 1,413 / 927 (▲561 / ▲492) 🔴 | 60.4% (▼5.8) 🔴 | 4.56 (▲1.89) 🟢 | +9.24% (▲1.95) 🟢 | −6,066% (▼450) 🔴 | +21,612% (▲12,235) 🟢 | 9 (=) | −429.4% (▼81.7) 🔴 |
| SC-R | 2,034 / 1,133 (▲1,182 / ▲698) 🔴 | 64.2% (▼2.0) 🔴 | 4.47 (▲1.80) 🟢 | +10.15% (▲2.86) 🟢 | −9,660% (▼4,043) 🔴 | +32,264% (▲22,887) 🟢 | 9 (=) | −784.0% (▼436.3) 🔴 |

**Table 2: Results by size**

Each cell is trades · profit, then the change in trades / profit against ONE.

| Result | ONE | SC | SC-G | SC-1G | SC-R |
|---|---|---|---|---|---|
| **Wins** | | | | | |
| Tiny 0..1% | 18 · +8% | 660 · +548% (▲642 / ▲539) 🟢 | 534 · +408% (▲516 / ▲399) 🟢 | 531 · +406% (▲513 / ▲398) 🟢 | 889 · +775% (▲871 / ▲767) 🟢 |
| Small 1..3% | 62 · +122% | 735 · +1,674% (▲673 / ▲1,553) 🟢 | 587 · +1,318% (▲525 / ▲1,196) 🟢 | 579 · +1,301% (▲517 / ▲1,179) 🟢 | 867 · +2,075% (▲805 / ▲1,953) 🟢 |
| 3..10% | 321 · +2,096% | 54 · +335% (▼267 / ▼1,761) 🔴 | 54 · +333% (▼267 / ▼1,763) 🔴 | 46 · +300% (▼275 / ▼1,795) 🔴 | 59 · +382% (▼262 / ▼1,713) 🔴 |
| Medium 10..50% | 396 · +8,262% | 84 · +2,146% (▼312 / ▼6,116) 🔴 | 84 · +2,152% (▼312 / ▼6,110) 🔴 | 132 · +3,324% (▼264 / ▼4,938) 🔴 | 83 · +2,251% (▼313 / ▼6,010) 🔴 |
| Big 50..100% | 43 · +2,722% | 30 · +2,170% (▼13 / ▼552) 🔴 | 30 · +2,197% (▼13 / ▼525) 🔴 | 57 · +4,001% (▲14 / ▲1,279) 🟢 | 31 · +2,308% (▼12 / ▼415) 🔴 |
| Runners 100..400% | 12 · +1,784% | 45 · +8,950% (▲33 / ▲7,166) 🟢 | 44 · +8,866% (▲32 / ▲7,082) 🟢 | 55 · +9,979% (▲43 / ▲8,195) 🟢 | 44 · +8,044% (▲32 / ▲6,261) 🟢 |
| Huge over 400% | 0 · +0% | 36 · +40,263% (▲36 / ▲40,263) 🟢 | 33 · +38,174% (▲33 / ▲38,174) 🟢 | 13 · +8,367% (▲13 / ▲8,367) 🟢 | 25 · +25,678% (▲25 / ▲25,678) 🟢 |
| **All wins** | **852 · +14,993%** | 1,644 · +56,086% (▲792 / ▲41,093) | 1,366 · +53,446% (▲514 / ▲38,453) | 1,413 · +27,678% (▲561 / ▲12,685) | 2,034 · +41,566% (▲1,182 / ▲26,573) |
| **Losses** | | | | | |
| Scratch 0..−3% | 24 · −28% | 88 · −188% (▲64 / ▼160) 🔴 | 240 · −324% (▲216 / ▼296) 🔴 | 228 · −307% (▲204 / ▼279) 🔴 | 46 · −96% (▲22 / ▼68) 🔴 |
| Small −3..−7% | 46 · −248% | 409 · −2,102% (▲363 / ▼1,854) 🔴 | 411 · −2,114% (▲365 / ▼1,866) 🔴 | 398 · −2,043% (▲352 / ▼1,795) 🔴 | 606 · −3,120% (▲560 / ▼2,872) 🔴 |
| −7..−10% | 56 · −474% | 23 · −187% (▼33 / ▲287) 🟢 | 56 · −451% (0 / ▲24) 🟢 | 48 · −385% (▼8 / ▲90) 🟢 | 34 · −275% (▼22 / ▲199) 🟢 |
| Stop-size −10..−12% | 60 · −657% | 95 · −1,095% (▲35 / ▼438) 🔴 | 93 · −1,072% (▲33 / ▼415) 🔴 | 87 · −1,007% (▲27 / ▼350) 🔴 | 144 · −1,664% (▲84 / ▼1,007) 🔴 |
| Past the stop −12..−14% | 64 · −831% | 120 · −1,537% (▲56 / ▼706) 🔴 | 122 · −1,563% (▲58 / ▼732) 🔴 | 119 · −1,524% (▲55 / ▼693) 🔴 | 205 · −2,641% (▲141 / ▼1,810) 🔴 |
| Deep beyond −14% | 185 · −3,378% | 51 · −860% (▼134 / ▲2,518) 🟢 | 52 · −905% (▼133 / ▲2,473) 🟢 | 47 · −799% (▼138 / ▲2,579) 🟢 | 108 · −1,755% (▼77 / ▲1,623) 🟢 |
| **All losses** | **435 · −5,616%** | 786 · −5,969% (▲351 / ▼352) | 974 · −6,428% (▲539 / ▼812) | 927 · −6,066% (▲492 / ▼450) | 1,133 · −9,660% (▲698 / ▼4,043) |
| **Net profit** | **1,287 · +9,377%** | 2,430 · +50,117% (▲1,143 / ▲40,740) | 2,340 · +47,018% (▲1,053 / ▲37,641) | 2,340 · +21,612% (▲1,053 / ▲12,235) | 3,167 · +32,264% (▲1,880 / ▲22,887) |

**Table 3: Trade quality and money lines**

mW median win · mL median loss · pay avg win ÷ avg loss · s02 share of trades winning 0–2% · NETx5 net without the top 5% of trades · big share of net from trades above +100% · WRf / NETf win rate / net with next-open entry and 0.2%/side slippage · CAGR / SDD 10-slot sized sim (10% of closed equity per trade, entry order) · held median bars held

| | mW | mL | pay | s02 | NETx5 | big | WRf | NETf | CAGR | SDD | held |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **ONE** | **+11.1%** | **−12.9%** | **1.36** | **4%** | **4,441%** | **19%** | **62.4%** | **7,445%** | **30.5%** | **−22.1%** | **26** |
| SC | +1.4% 🔴 | −5.1% 🟢 | 4.49 🟢 | 36% 🔴 | −1,756% 🔴 | 98% 🔴 | 49.3% 🔴 | 48,370% 🟢 | 68.2% 🟢 | −16.2% 🟢 | 9 |
| SC-G | +1.5% 🔴 | −5.1% 🟢 | 5.93 🟢 | 30% 🔴 | −2,668% 🔴 | 100% 🔴 | 43.0% 🔴 | 45,388% 🟢 | 62.8% 🟢 | −23.8% 🔴 | 9 |
| SC-1G | +2.0% 🔴 | −5.1% 🟢 | 2.99 🟢 | 30% 🔴 | −315% 🔴 | 85% 🔴 | 45.2% 🔴 | 19,845% 🟢 | 38.2% 🟢 | −18.3% 🟢 | 9 |
| SC-R | +1.4% 🔴 | −5.1% 🟢 | 2.43 🟢 | 34% 🔴 | −5,993% 🔴 | 105% 🔴 | 52.2% 🔴 | 30,829% 🟢 | 31.6% 🟢 | −40.7% 🔴 | 9 |

## 2020+

**Table 1: Headline**

| | Won / Lost | Win rate | Profit factor | Avg return | Total loss | Net profit | Losing streak | Max drawdown |
|---|---|---|---|---|---|---|---|---|
| **ONE** | 729 / 364 | 66.7% | 2.74 | +7.88% | −4,949% | +8,612% | 15 | −299.3% |
| SC | 927 / 389 (▲198 / ▲25) 🟢 | 70.4% (▲3.7) 🟢 | 18.01 (▲15.27) 🟢 | +38.75% (▲30.87) 🟢 | −2,998% (▲1,952) 🟢 | +50,989% (▲42,377) 🟢 | 13 (▼2) 🟢 | −361.4% (▼62.1) 🔴 |
| SC-G | 746 / 526 (▲17 / ▲162) 🔴 | 58.6% (▼8.0) 🔴 | 15.94 (▲13.20) 🟢 | +39.27% (▲31.39) 🟢 | −3,343% (▲1,606) 🟢 | +49,955% (▲41,343) 🟢 | 13 (▼2) 🟢 | −477.0% (▼177.7) 🔴 |
| SC-1G 👑 | 801 / 471 (▲72 / ▲107) 🔴 | 63.0% (▼3.7) 🔴 | 9.41 (▲6.67) 🟢 | +19.07% (▲11.19) 🟢 | −2,885% (▲2,065) 🟢 | +24,253% (▲15,641) 🟢 | 9 (▼6) 🟢 | −194.9% (▲104.4) 🟢 |
| SC-R | 1,259 / 632 (▲530 / ▲268) 🔴 | 66.3% (▼0.4) 🔴 | 9.57 (▲6.83) 🟢 | +23.92% (▲16.04) 🟢 | −5,183% (▼233) 🔴 | +45,683% (▲37,071) 🟢 | 10 (▼5) 🟢 | −457.6% (▼158.3) 🔴 |

**Table 2: Results by size**

Each cell is trades · profit, then the change in trades / profit against ONE.

| Result | ONE | SC | SC-G | SC-1G | SC-R |
|---|---|---|---|---|---|
| **Wins** | | | | | |
| Tiny 0..1% | 11 · +6% | 272 · +217% (▲261 / ▲211) 🟢 | 187 · +132% (▲176 / ▲126) 🟢 | 184 · +131% (▲173 / ▲125) 🟢 | 479 · +399% (▲468 / ▲393) 🟢 |
| Small 1..3% | 51 · +103% | 449 · +1,027% (▲398 / ▲924) 🟢 | 357 · +802% (▲306 / ▲699) 🟢 | 353 · +793% (▲302 / ▲690) 🟢 | 587 · +1,367% (▲536 / ▲1,264) 🟢 |
| 3..10% | 247 · +1,650% | 42 · +251% (▼205 / ▼1,399) 🔴 | 44 · +261% (▼203 / ▼1,389) 🔴 | 34 · +213% (▼213 / ▼1,437) 🔴 | 49 · +302% (▼198 / ▼1,348) 🔴 |
| Medium 10..50% | 373 · +7,820% | 60 · +1,498% (▼313 / ▼6,322) 🔴 | 57 · +1,436% (▼316 / ▼6,384) 🔴 | 108 · +2,604% (▼265 / ▼5,216) 🔴 | 59 · +1,401% (▼314 / ▼6,419) 🔴 |
| Big 50..100% | 37 · +2,478% | 29 · +2,007% (▼8 / ▼470) 🔴 | 27 · +1,877% (▼10 / ▼601) 🔴 | 54 · +3,817% (▲17 / ▲1,340) 🟢 | 22 · +1,675% (▼15 / ▼803) 🔴 |
| Runners 100..400% | 10 · +1,505% | 36 · +7,797% (▲26 / ▲6,292) 🟢 | 35 · +7,600% (▲25 / ▲6,095) 🟢 | 57 · +11,416% (▲47 / ▲9,911) 🟢 | 36 · +7,795% (▲26 / ▲6,290) 🟢 |
| Huge over 400% | 0 · +0% | 39 · +41,190% (▲39 / ▲41,190) 🟢 | 39 · +41,190% (▲39 / ▲41,190) 🟢 | 11 · +8,163% (▲11 / ▲8,163) 🟢 | 34 · +38,272% (▲34 / ▲38,272) 🟢 |
| **All wins** | **729 · +13,561%** | 927 · +53,987% (▲198 / ▲40,425) | 746 · +53,298% (▲17 / ▲39,737) | 801 · +27,138% (▲72 / ▲13,577) | 1,259 · +51,011% (▲530 / ▲37,450) |
| **Losses** | | | | | |
| Scratch 0..−3% | 20 · −24% | 47 · −101% (▲27 / ▼77) 🔴 | 144 · −211% (▲124 / ▼187) 🔴 | 138 · −202% (▲118 / ▼178) 🔴 | 45 · −88% (▲25 / ▼64) 🔴 |
| Small −3..−7% | 13 · −63% | 187 · −981% (▲174 / ▼918) 🔴 | 216 · −1,114% (▲203 / ▼1,051) 🔴 | 198 · −1,026% (▲185 / ▼963) 🔴 | 319 · −1,652% (▲306 / ▼1,590) 🔴 |
| −7..−10% | 45 · −406% | 25 · −211% (▼20 / ▲195) 🟢 | 36 · −302% (▼9 / ▲104) 🟢 | 19 · −157% (▼26 / ▲248) 🟢 | 43 · −356% (▼2 / ▲50) 🟢 |
| Stop-size −10..−12% | 58 · −641% | 49 · −564% (▼9 / ▲77) 🟢 | 49 · −563% (▼9 / ▲78) 🟢 | 43 · −498% (▼15 / ▲143) 🟢 | 79 · −908% (▲21 / ▼267) 🔴 |
| Past the stop −12..−14% | 66 · −850% | 62 · −794% (▼4 / ▲56) 🟢 | 61 · −780% (▼5 / ▲69) 🟢 | 60 · −766% (▼6 / ▲83) 🟢 | 84 · −1,078% (▲18 / ▼228) 🔴 |
| Deep beyond −14% | 162 · −2,966% | 19 · −347% (▼143 / ▲2,620) 🟢 | 20 · −374% (▼142 / ▲2,593) 🟢 | 13 · −235% (▼149 / ▲2,732) 🟢 | 60 · −1,059% (▼102 / ▲1,907) 🟢 |
| **All losses** | **364 · −4,949%** | 389 · −2,998% (▲25 / ▲1,952) | 526 · −3,343% (▲162 / ▲1,606) | 471 · −2,885% (▲107 / ▲2,065) | 632 · −5,183% (▲268 / ▼233) |
| **Net profit** | **1,093 · +8,612%** | 1,316 · +50,989% (▲223 / ▲42,377) | 1,272 · +49,955% (▲179 / ▲41,343) | 1,272 · +24,253% (▲179 / ▲15,641) | 1,910 · +45,683% (▲817 / ▲37,071) |

**Table 3: Trade quality and money lines**

mW median win · mL median loss · pay avg win ÷ avg loss · s02 share of trades winning 0–2% · NETx5 net without the top 5% of trades · big share of net from trades above +100% · WRf / NETf win rate / net with next-open entry and 0.2%/side slippage · CAGR / SDD 10-slot sized sim (10% of closed equity per trade, entry order) · held median bars held

| | mW | mL | pay | s02 | NETx5 | big | WRf | NETf | CAGR | SDD | held |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **ONE** | **+11.7%** | **−13.3%** | **1.37** | **3%** | **4,245%** | **17%** | **66.4%** | **8,235%** | **44.2%** | **−22.5%** | **25** |
| SC | +2.6% 🔴 | −5.2% 🟢 | 7.56 🟢 | 30% 🔴 | 3,131% 🔴 | 96% 🔴 | 69.0% 🟢 | 50,477% 🟢 | 129.6% 🟢 | −12.3% 🟢 | 20 |
| SC-G | +2.6% 🔴 | −5.1% 🟢 | 11.24 🟢 | 23% 🔴 | 2,433% 🔴 | 98% 🔴 | 56.0% 🔴 | 49,437% 🟢 | 127.7% 🟢 | −13.4% 🟢 | 20 |
| SC-1G | +2.6% 🔴 | −5.1% 🟢 | 5.53 🟢 | 23% 🔴 | 5,111% 🟢 | 81% 🔴 | 60.5% 🔴 | 23,731% 🟢 | 67.5% 🟢 | −11.9% 🟢 | 20 |
| SC-R | +2.6% 🔴 | −5.1% 🟢 | 4.95 🟢 | 32% 🔴 | −1,640% 🔴 | 100% 🔴 | 63.6% 🔴 | 44,666% 🟢 | 78.3% 🟢 | −20.8% 🟢 | 12 |

## What it shows

1. **On our engine SC's 68.6% win rate rests on its lock fill.** 2,738 of 3,746 trades end on the profit lock
   (WR 76%, median +0.9%, summed +309%: they add nothing to the net). Filling a lock at the open on a gap-down day
   (SC-G) takes the win rate to 58.5%; with a next-day-open entry it is 47.6%. Median win +2.5% against median
   loss −5.1%, and 28–34% of all trades win only 0–2%: the TP1 pattern our win-size gate rejects (ONE: +11.4%, 4%).
2. **The net is the Profit Ladder and a handful of multi-year holds.** The top 5% of trades make 100% of SC's net
   (net without them: SC 355%, SC-G −1,348%, ONE 8,686%). Without the ladder (SC-1G) the net halves to 45,866% and the
   sized-sim growth drops from 80.6% to 44.4% a year.
3. **His exits make most of the money on any entry.** Random entries with SC's exits: WR 65.0%, net +74,393%
   (vs SC +101,106%). What his entries add is loss control: total loss −8,966% vs −14,890%, sized drawdown −16.2% vs
   −40.7%.
4. **Where SC is genuinely better than ONE: loss size.** Average loser −7.6% vs −13.3%, loss per trade −2.4% vs −4.5%,
   10.6% of trades worse than −10% vs 25%, longest losing streak 13 (SC-1G 9) vs 15. The fixed 11% stop plus the
   −4.5% lock after +2.75% cuts losers early.
5. **Single position, realistic fill (SC-1G) vs ONE:** WR 61.3% vs 66.4%, PF 6.12 vs 2.70, net +45,866% vs +17,989%,
   total loss −8,951% vs −10,566%, streak 9 vs 15, summed drawdown −429% vs −348%; 10-slot sized sim 44.4% / −18.3%
   vs 34.5% / −23.7%. Before 2020 SC-1G's typical trade is worse than ONE's (net without top 5%: −315% vs 4,441%;
   sized 38.2% vs 30.5% CAGR); its edge is 2020+ (5,111% vs 4,245%, sized 67.5% vs 44.2%), the EGP-devaluation run
   that rewards long holds.
6. **Why it differs from his Python engine on the same data** (2,488 trades, WR 56.3% in the first report): his study
   engine reads an equal-weight index of 97 stocks from 2004 (the Pine reads EGX70EWI, which starts in 2017), and
   fills locks with his own "realistic" rule; the Pine is what TradingView users actually see.

## Verdict against our targets

- Win rate: SC beats ONE only with the Pine's impossible lock fill. With a fill a trader can get (SC-G, SC-1G) it is
  58–61%, under ONE's 66% and the 65% target.
- Win size fails: median win +2.5% vs median loss −5.1%; a third of the trades are +0–2% scratches.
- Losses: SC is better (smaller average loser, half the share of deep losses, shorter streak). That part is the lead,
  and it matches round 11 (SC exit ideas on ONE's entries: lower loss, but lower WR and scratch wins), which already
  failed. The untested part remains his market pause and 3-losses stock pause as an entry gate on ONE.

## Reproduce

```bash
cd tools/backtest/research/smart-confluence
node one_run.mjs                                   # ONE -> out/one_current.json
node run_port.mjs                                  # SC  -> out/scport_rows.json
node run_port.mjs --gap-fill                       # SC-G / SC-1G -> out/scport_gap_rows.json
node run_port.mjs --rand 1 ; node run_port.mjs --rand 2 ; node run_port.mjs --rand 3
node parity.mjs parity                             # TradingView parity on the 12 saved trade lists
python -X utf8 compare_port.py                     # the tables above
```
