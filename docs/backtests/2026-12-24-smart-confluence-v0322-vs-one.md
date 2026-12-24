# Smart Confluence v03.22 (friend's latest release) vs ONE, same EGX data

Information-only check, 2026-12-24. Nothing in our indicators changes. Follows the v03.15 check of 2026-12-13
(`2026-12-13-smart-confluence-vs-one.md`, branch research/smart-confluence-check).

## What was run

- **SC v03.22** = Smart Confluence v03.22 (released 2026-12-22, `AhmedElmasry700/smart-indicator` @ 63e10ea), his release
  definition copied from `tests/backtests/egx_third_cycle_study.py`: `half_sized(rows_of(spec_for(RELEASED)))` on his
  "realistic lock fills". His engine source is unmodified; `tools/backtest/research/smart-confluence/run_v0322.py` only
  - runs his Linux fork pools serially (Windows),
  - feeds our `data/egx-div` bars (101 stocks, TradingView EGX, dividend-adjusted, to 2026-12-23) instead of his Yahoo cache,
    with his pre-2010 open rebuild off (our bars have real opens),
  - neutralises the controls that compare against HIS released-row pickles (his data, not in the repo) and points his
    caches at `out/`.
- **SC v03.22, no ladder adds** = the same release with his own knob `lada=0:0:0` (Profit Ladder off). Information row:
  it shows how much of the result is the pyramid.
- **SC exits, random entries** = his engine's own random-entry switch (2% of flat bars, gates off), same exits, seeds 1–3,
  medians.
- **ONE** = our live One Position model (`runBo`, `ONE_CFG`) on the same bars.
- Same rules as the v03.15 check, fixed before reading results: trades across unadjusted restructurings (`jumpDays`)
  removed (SC 7 trades worth +7,435%, ONE 8 worth +413%); full-trade summed %; DD and streak in exit order; every number
  is **in-sample for both models** (both were built on this history; nothing here is out-of-sample).

Reproduction on our data: 2,488 trades, WR 56.3%, PF 18.95, total loss −6,979%, DD −238%
(his CHANGELOG on his data: 2,043, 60.6%, PF 23.99, −4,682%, −144%). Same profile, somewhat weaker on our bars.

## Results

Lens: full trades, summed % per trade after each engine's own costs. SC's half-size buys count with half their result
(his convention). **SC's Profit Ladder adds sit inside one trade's %** (up to 6.4 first buys), so a ladder trade can make
+7,000% or lose −144% "of the first buy"; ONE never adds. Bucket medians over seeds need not sum to the totals.

<!-- ONE[0]: 8 jump trades removed, worth +413% -->
<!-- SC v03.22[0]: 7 jump trades removed, worth +7,435% -->
<!-- SC v03.22, no ladder adds[0]: 7 jump trades removed, worth +6,882% -->
<!-- SC exits, random entries[0]: 8 jump trades removed, worth +4,012% -->
<!-- SC exits, random entries[1]: 9 jump trades removed, worth +18,494% -->
<!-- SC exits, random entries[2]: 6 jump trades removed, worth +5,930% -->

## ALL (from 2002-06-11)

**Table 1: Headline**

| | Won / Lost | Win rate | Profit factor | Avg return | Total loss | Net profit | Losing streak | Max drawdown |
|---|---|---|---|---|---|---|---|---|
| **ONE** | 1,581 / 799 | 66.4% | 2.70 | +7.56% | −10,566% | +17,989% | 15 | −347.7% |
| SC v03.22 | 1,378 / 1,065 (▼203 / ▲266) 🔴 | 56.4% (▼10.0) 🔴 | 18.30 (▲15.60) 🟢 | +47.43% (▲39.87) 🟢 | −6,698% (▲3,867) 🟢 | +115,876% (▲97,887) 🟢 | 11 (▼4) 🟢 | −543.1% (▼195.4) 🔴 |
| SC v03.22, no ladder adds | 1,499 / 979 (▼82 / ▲180) 🔴 | 60.5% (▼5.9) 🔴 | 9.79 (▲7.09) 🟢 | +20.38% (▲12.82) 🟢 | −5,747% (▲4,819) 🟢 | +50,504% (▲32,515) 🟢 | 10 (▼5) 🟢 | −255.3% (▲92.4) 🟢 |
| SC exits, random entries | 2,375 / 2,396 (▲794 / ▲1,597) 🔴 | 50.1% (▼16.4) 🔴 | 7.90 (▲5.20) 🟢 | +22.90% (▲15.34) 🟢 | −15,933% (▼5,367) 🔴 | +108,668% (▲90,679) 🟢 | 16 (▲1) 🔴 | −1,400.6% (▼1,052.9) 🔴 |

**Table 2: Results by size**

Each cell is trades · profit, then the change in trades / profit against current.

| Result | ONE | SC v03.22 | SC v03.22, no ladder adds | SC exits, random entries |
|---|---|---|---|---|
| **Wins** | | | | |
| Tiny 0..1% | 29 · +14% | 349 · +240% (▲320 / ▲226) 🟢 | 352 · +243% (▲323 / ▲229) 🟢 | 805 · +611% (▲776 / ▲597) 🟢 |
| Small 1..3% | 113 · +225% | 650 · +1,465% (▲537 / ▲1,240) 🟢 | 647 · +1,460% (▲534 / ▲1,235) 🟢 | 1,100 · +2,518% (▲987 / ▲2,293) 🟢 |
| 3..10% | 568 · +3,745% | 80 · +461% (▼488 / ▼3,284) 🔴 | 63 · +382% (▼505 / ▼3,363) 🔴 | 117 · +729% (▼451 / ▼3,016) 🔴 |
| Medium 10..50% | 769 · +16,082% | 92 · +2,160% (▼677 / ▼13,921) 🔴 | 203 · +4,851% (▼566 / ▼11,231) 🔴 | 124 · +3,097% (▼645 / ▼12,985) 🔴 |
| Big 50..100% | 80 · +5,200% | 56 · +3,983% (▼24 / ▼1,217) 🔴 | 96 · +6,933% (▲16 / ▲1,734) 🟢 | 54 · +3,918% (▼26 / ▼1,282) 🔴 |
| Runners 100..400% | 22 · +3,288% | 79 · +17,132% (▲57 / ▲13,844) 🟢 | 109 · +20,936% (▲87 / ▲17,648) 🟢 | 89 · +17,341% (▲67 / ▲14,052) 🟢 |
| Huge over 400% | 0 · +0% | 72 · +97,132% (▲72 / ▲97,132) 🟢 | 29 · +21,445% (▲29 / ▲21,445) 🟢 | 74 · +95,824% (▲74 / ▲95,824) 🟢 |
| **All wins** | **1,581 · +28,554%** | 1,378 · +122,574% (▼203 / ▲94,020) | 1,499 · +56,250% (▼82 / ▲27,696) | 2,375 · +124,022% (▲794 / ▲95,468) |
| **Losses** | | | | |
| Scratch 0..−3% | 44 · −52% | 317 · −442% (▲273 / ▼390) 🔴 | 312 · −440% (▲268 / ▼388) 🔴 | 590 · −700% (▲546 / ▼648) 🔴 |
| Small −3..−7% | 59 · −311% | 418 · −2,147% (▲359 / ▼1,837) 🔴 | 396 · −2,030% (▲337 / ▼1,719) 🔴 | 989 · −5,093% (▲930 / ▼4,782) 🔴 |
| −7..−10% | 101 · −880% | 84 · −700% (▼17 / ▲180) 🟢 | 52 · −426% (▼49 / ▲453) 🟢 | 167 · −1,355% (▲66 / ▼475) 🔴 |
| Stop-size −10..−12% | 118 · −1,298% | 89 · −1,013% (▼29 / ▲285) 🟢 | 76 · −876% (▼42 / ▲423) 🟢 | 242 · −2,780% (▲124 / ▼1,481) 🔴 |
| Past the stop −12..−14% | 130 · −1,681% | 116 · −1,485% (▼14 / ▲196) 🟢 | 111 · −1,419% (▼19 / ▲262) 🟢 | 256 · −3,274% (▲126 / ▼1,594) 🔴 |
| Deep beyond −14% | 347 · −6,345% | 41 · −911% (▼306 / ▲5,433) 🟢 | 32 · −556% (▼315 / ▲5,788) 🟢 | 168 · −2,825% (▼179 / ▲3,519) 🟢 |
| **All losses** | **799 · −10,566%** | 1,065 · −6,698% (▲266 / ▲3,867) | 979 · −5,747% (▲180 / ▲4,819) | 2,396 · −15,933% (▲1,597 / ▼5,367) |
| **Net profit** | **2,380 · +17,989%** | 2,443 · +115,876% (▲63 / ▲97,887) | 2,478 · +50,504% (▲98 / ▲32,515) | 4,745 · +108,668% (▲2,365 / ▲90,679) |

**Table 3: Trade quality and money lines**

mW median win · mL median loss · pay avg win ÷ avg loss · s02 share of trades winning 0–2% · NETx5 net without the top 5% of trades · big share of net from trades above +100% · WRf / NETf win rate / net with next-open entry and 0.2%/side slippage · CAGR / SDD 10-slot sized sim (10% of closed equity per trade, entry order) · held median bars held

| | mW | mL | pay | s02 | NETx5 | big | WRf | NETf | CAGR | SDD | held |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **ONE** | **+11.4%** | **−13.1%** | **1.37** | **4%** | **8,686%** | **18%** | **64.2%** | **15,680%** | **34.5%** | **−23.7%** | **25** |
| SC v03.22 | +2.6% 🔴 | −5.1% 🟢 | 14.14 🟢 | 22% 🔴 | 5,171% 🔴 | 99% 🔴 | 50.7% 🔴 | 114,342% 🟢 | 56.9% 🟢 | −16.3% 🟢 | 19 |
| SC v03.22, no ladder adds | +2.6% 🔴 | −5.1% 🟢 | 6.39 🟢 | 22% 🔴 | 9,625% 🟢 | 84% 🔴 | 54.9% 🔴 | 48,962% 🟢 | 32.9% 🔴 | −12.1% 🟢 | 19 |
| SC exits, random entries | +2.6% 🔴 | −5.1% 🟢 | 8.06 🟢 | 23% 🔴 | −9,975% 🔴 | 104% 🔴 | 43.9% 🔴 | 105,935% 🟢 | 57.9% 🟢 | −44.5% 🔴 | 12 |

## pre-2020

**Table 1: Headline**

| | Won / Lost | Win rate | Profit factor | Avg return | Total loss | Net profit | Losing streak | Max drawdown |
|---|---|---|---|---|---|---|---|---|
| **ONE** | 852 / 435 | 66.2% | 2.67 | +7.29% | −5,616% | +9,377% | 9 | −347.7% |
| SC v03.22 | 597 / 512 (▼255 / ▲77) 🔴 | 53.8% (▼12.4) 🔴 | 19.30 (▲16.63) 🟢 | +55.99% (▲48.71) 🟢 | −3,392% (▲2,224) 🟢 | +62,095% (▲52,719) 🟢 | 9 (=) | −388.5% (▼40.8) 🔴 |
| SC v03.22, no ladder adds | 649 / 476 (▼203 / ▲41) 🔴 | 57.7% (▼8.5) 🔴 | 9.76 (▲7.09) 🟢 | +22.40% (▲15.11) 🟢 | −2,876% (▲2,740) 🟢 | +25,195% (▲15,818) 🟢 | 10 (▲1) 🔴 | −255.3% (▲92.4) 🟢 |
| SC exits, random entries | 1,396 / 1,465 (▲544 / ▲1,030) 🔴 | 49.0% (▼17.2) 🔴 | 6.62 (▲3.95) 🟢 | +20.52% (▲13.24) 🟢 | −10,485% (▼4,869) 🔴 | +58,939% (▲49,562) 🟢 | 15 (▲6) 🔴 | −1,400.6% (▼1,052.9) 🔴 |

**Table 2: Results by size**

Each cell is trades · profit, then the change in trades / profit against current.

| Result | ONE | SC v03.22 | SC v03.22, no ladder adds | SC exits, random entries |
|---|---|---|---|---|
| **Wins** | | | | |
| Tiny 0..1% | 18 · +8% | 151 · +106% (▲133 / ▲98) 🟢 | 150 · +105% (▲132 / ▲97) 🟢 | 489 · +376% (▲471 / ▲368) 🟢 |
| Small 1..3% | 62 · +122% | 282 · +620% (▲220 / ▲498) 🟢 | 286 · +627% (▲224 / ▲505) 🟢 | 643 · +1,461% (▲581 / ▲1,339) 🟢 |
| 3..10% | 321 · +2,096% | 32 · +175% (▼289 / ▼1,920) 🔴 | 30 · +175% (▼291 / ▼1,921) 🔴 | 70 · +446% (▼251 / ▼1,650) 🔴 |
| Medium 10..50% | 396 · +8,262% | 32 · +754% (▼364 / ▼7,507) 🔴 | 77 · +1,848% (▼319 / ▼6,414) 🔴 | 66 · +1,633% (▼330 / ▼6,629) 🔴 |
| Big 50..100% | 43 · +2,722% | 28 · +1,959% (▼15 / ▼764) 🔴 | 41 · +2,935% (▼2 / ▲213) 🟢 | 28 · +1,967% (▼15 / ▼755) 🔴 |
| Runners 100..400% | 12 · +1,784% | 40 · +8,273% (▲28 / ▲6,489) 🟢 | 48 · +8,917% (▲36 / ▲7,134) 🟢 | 42 · +7,870% (▲30 / ▲6,086) 🟢 |
| Huge over 400% | 0 · +0% | 32 · +53,601% (▲32 / ▲53,601) 🟢 | 17 · +13,463% (▲17 / ▲13,463) 🟢 | 42 · +54,343% (▲42 / ▲54,343) 🟢 |
| **All wins** | **852 · +14,993%** | 597 · +65,488% (▼255 / ▲50,495) | 649 · +28,070% (▼203 / ▲13,077) | 1,396 · +69,425% (▲544 / ▲54,432) |
| **Losses** | | | | |
| Scratch 0..−3% | 24 · −28% | 154 · −216% (▲130 / ▼188) 🔴 | 148 · −210% (▲124 / ▼182) 🔴 | 308 · −394% (▲284 / ▼366) 🔴 |
| Small −3..−7% | 46 · −248% | 196 · −1,022% (▲150 / ▼774) 🔴 | 191 · −994% (▲145 / ▼746) 🔴 | 614 · −3,157% (▲568 / ▼2,909) 🔴 |
| −7..−10% | 56 · −474% | 38 · −310% (▼18 / ▲164) 🟢 | 24 · −190% (▼32 / ▲284) 🟢 | 94 · −760% (▲38 / ▼286) 🔴 |
| Stop-size −10..−12% | 60 · −657% | 39 · −445% (▼21 / ▲212) 🟢 | 36 · −415% (▼24 / ▲242) 🟢 | 169 · −1,942% (▲109 / ▼1,285) 🔴 |
| Past the stop −12..−14% | 64 · −831% | 60 · −768% (▼4 / ▲63) 🟢 | 58 · −742% (▼6 / ▲89) 🟢 | 176 · −2,232% (▲112 / ▼1,401) 🔴 |
| Deep beyond −14% | 185 · −3,378% | 25 · −631% (▼160 / ▲2,747) 🟢 | 19 · −325% (▼166 / ▲3,054) 🟢 | 116 · −1,993% (▼69 / ▲1,385) 🟢 |
| **All losses** | **435 · −5,616%** | 512 · −3,392% (▲77 / ▲2,224) | 476 · −2,876% (▲41 / ▲2,740) | 1,465 · −10,485% (▲1,030 / ▼4,869) |
| **Net profit** | **1,287 · +9,377%** | 1,109 · +62,095% (▼178 / ▲52,719) | 1,125 · +25,195% (▼162 / ▲15,818) | 2,847 · +58,939% (▲1,560 / ▲49,562) |

**Table 3: Trade quality and money lines**

mW median win · mL median loss · pay avg win ÷ avg loss · s02 share of trades winning 0–2% · NETx5 net without the top 5% of trades · big share of net from trades above +100% · WRf / NETf win rate / net with next-open entry and 0.2%/side slippage · CAGR / SDD 10-slot sized sim (10% of closed equity per trade, entry order) · held median bars held

| | mW | mL | pay | s02 | NETx5 | big | WRf | NETf | CAGR | SDD | held |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **ONE** | **+11.1%** | **−12.9%** | **1.36** | **4%** | **4,441%** | **19%** | **62.4%** | **7,445%** | **30.5%** | **−22.1%** | **26** |
| SC v03.22 | +2.6% 🔴 | −5.1% 🟢 | 16.56 🟢 | 22% 🔴 | 2,287% 🔴 | 100% 🔴 | 45.1% 🔴 | 61,063% 🟢 | 36.9% 🟢 | −16.3% 🟢 | 19 |
| SC v03.22, no ladder adds | +2.6% 🔴 | −5.1% 🟢 | 7.16 🟢 | 22% 🔴 | 3,794% 🔴 | 89% 🔴 | 48.9% 🔴 | 24,164% 🟢 | 24.7% 🔴 | −10.8% 🟢 | 19 |
| SC exits, random entries | +2.2% 🔴 | −5.1% 🟢 | 7.06 🟢 | 24% 🔴 | −7,475% 🔴 | 107% 🔴 | 41.0% 🔴 | 58,021% 🟢 | 44.1% 🟢 | −44.5% 🔴 | 13 |

## 2020+

**Table 1: Headline**

| | Won / Lost | Win rate | Profit factor | Avg return | Total loss | Net profit | Losing streak | Max drawdown |
|---|---|---|---|---|---|---|---|---|
| **ONE** | 729 / 364 | 66.7% | 2.74 | +7.88% | −4,949% | +8,612% | 15 | −299.3% |
| SC v03.22 | 781 / 553 (▲52 / ▲189) 🔴 | 58.5% (▼8.2) 🔴 | 17.27 (▲14.53) 🟢 | +40.32% (▲32.44) 🟢 | −3,306% (▲1,643) 🟢 | +53,781% (▲45,169) 🟢 | 11 (▼4) 🟢 | −543.1% (▼243.8) 🔴 |
| SC v03.22, no ladder adds | 850 / 503 (▲121 / ▲139) 🔴 | 62.8% (▼3.9) 🔴 | 9.82 (▲7.08) 🟢 | +18.71% (▲10.83) 🟢 | −2,871% (▲2,079) 🟢 | +25,309% (▲16,697) 🟢 | 8 (▼7) 🟢 | −223.6% (▲75.7) 🟢 |
| SC exits, random entries | 979 / 923 (▲250 / ▲559) 🔴 | 51.6% (▼15.1) 🔴 | 8.73 (▲5.99) 🟢 | +22.41% (▲14.53) 🟢 | −5,454% (▼504) 🔴 | +43,624% (▲35,012) 🟢 | 14 (▼1) 🟢 | −519.6% (▼220.3) 🔴 |

**Table 2: Results by size**

Each cell is trades · profit, then the change in trades / profit against current.

| Result | ONE | SC v03.22 | SC v03.22, no ladder adds | SC exits, random entries |
|---|---|---|---|---|
| **Wins** | | | | |
| Tiny 0..1% | 11 · +6% | 198 · +134% (▲187 / ▲128) 🟢 | 202 · +139% (▲191 / ▲133) 🟢 | 317 · +245% (▲306 / ▲239) 🟢 |
| Small 1..3% | 51 · +103% | 368 · +845% (▲317 / ▲742) 🟢 | 361 · +833% (▲310 / ▲730) 🟢 | 457 · +1,067% (▲406 / ▲964) 🟢 |
| 3..10% | 247 · +1,650% | 48 · +286% (▼199 / ▼1,364) 🔴 | 33 · +207% (▼214 / ▼1,443) 🔴 | 50 · +296% (▼197 / ▼1,353) 🔴 |
| Medium 10..50% | 373 · +7,820% | 60 · +1,406% (▼313 / ▼6,414) 🔴 | 126 · +3,003% (▼247 / ▼4,818) 🔴 | 56 · +1,340% (▼317 / ▼6,480) 🔴 |
| Big 50..100% | 37 · +2,478% | 28 · +2,025% (▼9 / ▼453) 🔴 | 55 · +3,998% (▲18 / ▲1,521) 🟢 | 26 · +1,831% (▼11 / ▼646) 🔴 |
| Runners 100..400% | 10 · +1,505% | 39 · +8,860% (▲29 / ▲7,355) 🟢 | 61 · +12,019% (▲51 / ▲10,514) 🟢 | 43 · +9,128% (▲33 / ▲7,623) 🟢 |
| Huge over 400% | 0 · +0% | 40 · +43,531% (▲40 / ▲43,531) 🟢 | 12 · +7,982% (▲12 / ▲7,982) 🟢 | 32 · +34,970% (▲32 / ▲34,970) 🟢 |
| **All wins** | **729 · +13,561%** | 781 · +57,086% (▲52 / ▲43,525) | 850 · +28,180% (▲121 / ▲14,619) | 979 · +49,314% (▲250 / ▲35,753) |
| **Losses** | | | | |
| Scratch 0..−3% | 20 · −24% | 163 · −226% (▲143 / ▼202) 🔴 | 164 · −230% (▲144 / ▼206) 🔴 | 280 · −314% (▲260 / ▼290) 🔴 |
| Small −3..−7% | 13 · −63% | 222 · −1,125% (▲209 / ▼1,063) 🔴 | 205 · −1,035% (▲192 / ▼973) 🔴 | 370 · −1,899% (▲357 / ▼1,837) 🔴 |
| −7..−10% | 45 · −406% | 46 · −390% (▲1 / ▲16) 🟢 | 28 · −236% (▼17 / ▲169) 🟢 | 65 · −543% (▲20 / ▼137) 🔴 |
| Stop-size −10..−12% | 58 · −641% | 50 · −568% (▼8 / ▲73) 🟢 | 40 · −461% (▼18 / ▲180) 🟢 | 73 · −838% (▲15 / ▼196) 🔴 |
| Past the stop −12..−14% | 66 · −850% | 56 · −717% (▼10 / ▲133) 🟢 | 53 · −676% (▼13 / ▲173) 🟢 | 78 · −996% (▲12 / ▼146) 🔴 |
| Deep beyond −14% | 162 · −2,966% | 16 · −280% (▼146 / ▲2,686) 🟢 | 13 · −232% (▼149 / ▲2,735) 🟢 | 51 · −832% (▼111 / ▲2,134) 🟢 |
| **All losses** | **364 · −4,949%** | 553 · −3,306% (▲189 / ▲1,643) | 503 · −2,871% (▲139 / ▲2,079) | 923 · −5,454% (▲559 / ▼504) |
| **Net profit** | **1,093 · +8,612%** | 1,334 · +53,781% (▲241 / ▲45,169) | 1,353 · +25,309% (▲260 / ▲16,697) | 1,899 · +43,624% (▲806 / ▲35,012) |

**Table 3: Trade quality and money lines**

mW median win · mL median loss · pay avg win ÷ avg loss · s02 share of trades winning 0–2% · NETx5 net without the top 5% of trades · big share of net from trades above +100% · WRf / NETf win rate / net with next-open entry and 0.2%/side slippage · CAGR / SDD 10-slot sized sim (10% of closed equity per trade, entry order) · held median bars held

| | mW | mL | pay | s02 | NETx5 | big | WRf | NETf | CAGR | SDD | held |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **ONE** | **+11.7%** | **−13.3%** | **1.37** | **3%** | **4,245%** | **17%** | **66.4%** | **8,235%** | **44.2%** | **−22.5%** | **25** |
| SC v03.22 | +2.6% 🔴 | −5.1% 🟢 | 12.23 🟢 | 22% 🔴 | 2,884% 🔴 | 97% 🔴 | 55.3% 🔴 | 53,279% 🟢 | 132.0% 🟢 | −13.7% 🟢 | 20 |
| SC v03.22, no ladder adds | +2.6% 🔴 | −5.1% 🟢 | 5.81 🟢 | 22% 🔴 | 5,831% 🟢 | 79% 🔴 | 59.9% 🔴 | 24,798% 🟢 | 60.4% 🟢 | −12.1% 🟢 | 20 |
| SC exits, random entries | +2.6% 🔴 | −5.1% 🟢 | 8.19 🟢 | 23% 🔴 | −2,211% 🔴 | 101% 🔴 | 48.3% 🔴 | 42,482% 🟢 | 83.9% 🟢 | −31.1% 🔴 | 12 |

<!-- SC exit reasons: [('lock', 1672), ('giveback', 445), ('stop', 262), ('lad_floor', 53), ('flip', 11)] -->
<!-- flip: n=11 WR=100.0% median=+222.96 sum=+4,513 -->
<!-- giveback: n=445 WR=86.5% median=+31.99 sum=+115,846 -->
<!-- lad_floor: n=53 WR=0.0% median=-8.57 sum=-465 -->
<!-- lock: n=1672 WR=58.7% median=+0.83 sum=-976 -->
<!-- stop: n=262 WR=0.0% median=-12.11 sum=-3,042 -->
<!-- SC concentration: top 1% = 54% of net, top 3% = 84%, top 5% = 96% -->


## What changed since v03.15, and why the numbers look the way they do

1. **The 86% win rate is gone.** v03.15 on our data won 86.5% (a +1.5%-after-+2.75% lock floor filled at the
   lock price). v03.22 fills locks realistically and wins 56.4% (50.7% with next-open entries). 1,672 of 2,443 trades
   exit on the lock: WR 58.7%, median +0.8%, summed −976%. Median win +2.6% against median loss −5.1%; 22% of all trades
   win 0–2%. That is the TP1 pattern our gate rejects (ONE: median win +11.4%, 4% scratch wins).
2. **The net still comes from exits plus the pyramid, not entries.** Random entries with his exits make +108,668%
   against his +115,876%. Turning the ladder off halves the net (+50,504%) and *raises* WR to 60.5%: ladder adds turn
   some winners into losses (worst trade EHDR 2007, −144% of the first buy in 32 bars).
3. **Concentration.** The top 1% of trades make 54% of SC's net, the top 5% make 96%. Net without the top 5%: SC
   5,171% vs ONE 8,686% — for the typical trade ONE is better. Without the ladder SC beats ONE here (9,625%).
4. **What his entries really add is loss control.** Against random entries with the same exits: total loss −6,698% vs
   −15,933%, loss per trade −2.80 vs −3.40, sized DD −16.3% vs −44.5%, WR +6 pts. His v03.22 market pause
   (weak market, 3 losses in a row) and the 11% fixed stop / lock make losses small: loss per trade −2.80% vs ONE −4.47%,
   avg loser −6.4% vs −13.3%, trades worse than −10%: 10% vs 25%.
5. **Money view.** 10-slot sized sim: SC 56.9% CAGR / −16.3% DD vs ONE 34.5% / −23.7% (ladder adds get free capital
   here, so SC's line is optimistic). Without the ladder: 32.9% / −12.1% — slightly less growth than ONE, a third less DD.
   Pre-2020 SC no-ladder grows less than ONE (24.7% vs 30.5%); its edge is 2020+ (60.4% vs 44.2%), the EGP-devaluation
   bull run that rewards multi-year holds.
6. **Heavy tuning.** Hundreds of variants on the same 97 stocks, no walk-forward (his own "Known limits"). Treat every SC
   line as in-sample.

## Verdict against our targets

- WR 56% (no ladder 60%) is below the 65% target and below ONE's 66%; median win +2.6% fails the win-size gate.
- On losses SC is clearly better: smaller avg loser, half the share of deep losses, shorter streak (11 vs 15), lower
  sized DD. That part is the only lead, and it matches round 11 (SC exit ideas on ONE's entries: lower loss, lower WR,
  scratch wins) — already tested and failed on ONE's entries; nothing new to re-test from v03.22 except the
  **market pause** (no new buys after 6 of 20 index days ≤ −1%, high index volatility, trap rally) and the
  **3-losses-in-a-row stock pause**, which no earlier round tested in this form (round 12's breadth-rollover half size and round 14's Astra/beta gates are the nearest; both failed). Candidate for a
  pre-declared entry-gate round on ONE if the user wants it.

## Reproduce

```bash
cd tools/backtest/research/smart-confluence
node one_run.mjs                                                      # ONE -> out/one_current.json
SC_REPO=<clone of smart-indicator @63e10ea> python -I run_v0322.py release noladder rand1 rand2 rand3
python -I convert.py sc0322_rows smart_v0322                          # and the same for noladder, rand1..3
python -X utf8 compare_v0322.py                                       # the tables above
```
