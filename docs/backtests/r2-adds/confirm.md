<!-- r2-adds.mjs --step confirm | 101 UNIVERSE stocks -->

## CONFIRM-1 and CONFIRM-2 (run once; finalists committed before)

CONFIRM-2: 96 OPEN extra stocks, point-in-time liquid cores.

## A1 (= D1-01): pyramid: once the core stop ≥ entry, add 1× on a close above the prior 20-bar high (next-open fill); stop = max(core entry, last 3/3 pivot low − 0.5 ATR); exits with the core runner or on its own close-based stop; not DISCOVERY-eligible (fallback)

### A1 — realistic fills

| Set / book | Trades | W / L | WR | PF | Total Win | Total Loss | Net | Avg Loss | Avg R | Streak | Max DD | Net w/o top 5% |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| CONFIRM-1: core only | 1,672 | 1,127 / 545 | 67.4% | 2.56 | +12,775% | -4,987% | +7,788% | -9.15% | +0.40 | 15 | -328% | +3,463% |
| CONFIRM-1: adds only (1,068 adds) | 1,068 | 440 / 628 | 41.2% | 2.44 | +9,992% | -4,096% | +5,896% | -6.52% | +0.80 | 13 | -274% | +2,919% |
| CONFIRM-1: combined | 1,672 → **2,740** | 1,127 / 545 → **1,567 / 1,173** | 67.4% → **57.2%** 🔴⬇ | 2.56 → **2.51** 🔴⬇ | +12,775% → **+22,767%** 🟢⬆ | -4,987% → **-9,084%** 🔴⬇ | +7,788% → **+13,684%** 🟢⬆ | -9.15% → **-7.74%** 🟢⬆ | +0.40 → **+0.56** 🟢⬆ | 15 → **18** 🔴⬇ | -328% → **-514%** 🔴⬇ | +3,463% → **+6,014%** 🟢⬆ |
| CONFIRM-2: core only | 1,156 | 789 / 367 | 68.3% | 2.03 | +8,352% | -4,109% | +4,243% | -11.20% | +0.28 | 11 | -323% | +1,690% |
| CONFIRM-2: adds only (710 adds) | 710 | 271 / 439 | 38.2% | 1.96 | +5,843% | -2,981% | +2,862% | -6.79% | +0.44 | 20 | -226% | +1,216% |
| CONFIRM-2: combined | 1,156 → **1,866** | 789 / 367 → **1,060 / 806** | 68.3% → **56.8%** 🔴⬇ | 2.03 → **2.00** 🔴⬇ | +8,352% → **+14,194%** 🟢⬆ | -4,109% → **-7,089%** 🔴⬇ | +4,243% → **+7,105%** 🟢⬆ | -11.20% → **-8.80%** 🟢⬆ | +0.28 → **+0.34** 🟢⬆ | 11 → **13** 🔴⬇ | -323% → **-535%** 🔴⬇ | +1,690% → **+2,776%** 🟢⬆ |

| Set | Sim F2 CAGR / DD | Sim combined CAGR / DD | Worst episode core+add (F2 alone) | 1st pct episode (F2) | Episodes ≤ −20% (F2) | Episodes with an add / add lost |
|---|---|---|---|---|---|---|
| CONFIRM-1 (sim: EGX100 2005–2026) | 23.3% / -27.2% | 29.7% / -31.9% | -51.3% (-30.6%) | -22.9% (-21.1%) | 35 (26) | 1068 / 628 |
| CONFIRM-2 (sim: whole period) | 9.4% / -22.6% | 14.0% / -24.5% | -38.8% (-37.5%) | -24.3% (-24.1%) | 41 (37) | 710 / 439 |
| CONFIRM-1 sim 2020+ only (information) | 32.5% / -19.3% | 34.6% / -28.4% | | | | |

| Set | 1 net ≥ F2 +10% and net w/o top 5% ≥ F2 | 2 total win higher | 3 total loss, avg loser, streak, DD not worse | 4 WR ≥ 65% | 5 sim CAGR higher, DD ≤ 1 pt deeper | 6 core trades ≥ 80% F2 | 7 adds: WR ≥ 65%, expectancy > 0 | Verdict |
|---|---|---|---|---|---|---|---|---|
| CONFIRM-1 | ✅ | ✅ | ❌ | ❌ | ❌ | ✅ | ❌ | **FAIL** |
| CONFIRM-2 | ✅ | ✅ | ❌ | ❌ | ❌ | ✅ | ❌ | **FAIL** |

**A1, realistic fills: FAIL** (gate fills)

### A1 — base fills

| Set / book | Trades | W / L | WR | PF | Total Win | Total Loss | Net | Avg Loss | Avg R | Streak | Max DD | Net w/o top 5% |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| CONFIRM-1: core only | 1,671 | 1,176 / 495 | 70.4% | 2.72 | +13,148% | -4,828% | +8,320% | -9.75% | +0.43 | 8 | -316% | +3,881% |
| CONFIRM-1: adds only (1,067 adds) | 1,067 | 442 / 625 | 41.4% | 2.56 | +10,136% | -3,954% | +6,182% | -6.33% | +0.85 | 15 | -266% | +3,110% |
| CONFIRM-1: combined | 1,671 → **2,738** | 1,176 / 495 → **1,618 / 1,120** | 70.4% → **59.1%** 🔴⬇ | 2.72 → **2.65** 🔴⬇ | +13,148% → **+23,285%** 🟢⬆ | -4,828% → **-8,783%** 🔴⬇ | +8,320% → **+14,502%** 🟢⬆ | -9.75% → **-7.84%** 🟢⬆ | +0.43 → **+0.59** 🟢⬆ | 8 → **10** 🔴⬇ | -316% → **-475%** 🔴⬇ | +3,881% → **+6,682%** 🟢⬆ |
| CONFIRM-2: core only | 1,165 | 839 / 326 | 72.0% | 2.39 | +8,906% | -3,724% | +5,182% | -11.42% | +0.34 | 9 | -196% | +2,466% |
| CONFIRM-2: adds only (741 adds) | 741 | 288 / 453 | 38.9% | 2.20 | +6,294% | -2,866% | +3,428% | -6.33% | +0.49 | 16 | -159% | +1,664% |
| CONFIRM-2: combined | 1,165 → **1,906** | 839 / 326 → **1,127 / 779** | 72.0% → **59.1%** 🔴⬇ | 2.39 → **2.31** 🔴⬇ | +8,906% → **+15,200%** 🟢⬆ | -3,724% → **-6,590%** 🔴⬇ | +5,182% → **+8,610%** 🟢⬆ | -11.42% → **-8.46%** 🟢⬆ | +0.34 → **+0.40** 🟢⬆ | 9 → **14** 🔴⬇ | -196% → **-318%** 🔴⬇ | +2,466% → **+3,929%** 🟢⬆ |

| Set | Sim F2 CAGR / DD | Sim combined CAGR / DD | Worst episode core+add (F2 alone) | 1st pct episode (F2) | Episodes ≤ −20% (F2) | Episodes with an add / add lost |
|---|---|---|---|---|---|---|
| CONFIRM-1 (sim: EGX100 2005–2026) | 27.8% / -23.0% | 37.6% / -28.7% | -50.7% (-30.4%) | -22.7% (-20.9%) | 30 (22) | 1067 / 625 |
| CONFIRM-2 (sim: whole period) | 11.5% / -13.0% | 17.6% / -16.3% | -36.2% (-35.4%) | -24.0% (-23.8%) | 37 (34) | 741 / 453 |
| CONFIRM-1 sim 2020+ only (information) | 33.0% / -19.1% | 37.4% / -28.7% | | | | |

| Set | 1 net ≥ F2 +10% and net w/o top 5% ≥ F2 | 2 total win higher | 3 total loss, avg loser, streak, DD not worse | 4 WR ≥ 65% | 5 sim CAGR higher, DD ≤ 1 pt deeper | 6 core trades ≥ 80% F2 | 7 adds: WR ≥ 65%, expectancy > 0 | Verdict |
|---|---|---|---|---|---|---|---|---|
| CONFIRM-1 | ✅ | ✅ | ❌ | ❌ | ❌ | ✅ | ❌ | **FAIL** |
| CONFIRM-2 | ✅ | ✅ | ❌ | ❌ | ❌ | ✅ | ❌ | **FAIL** |

**A1, base fills: FAIL** (reference only)

## A2 (= D2-06): short-term add: once the core stop ≥ entry, buy a pullback turn (20-bar swing high, 1–3 ATR deep, low ≤ 3 bars old, close > prior high); stop = pullback low − 0.5 ATR; exit +1.5R (intraday, buffered) or after 10 bars; not DISCOVERY-eligible (fallback)

### A2 — realistic fills

| Set / book | Trades | W / L | WR | PF | Total Win | Total Loss | Net | Avg Loss | Avg R | Streak | Max DD | Net w/o top 5% |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| CONFIRM-1: core only | 1,672 | 1,127 / 545 | 67.4% | 2.56 | +12,775% | -4,987% | +7,788% | -9.15% | +0.40 | 15 | -328% | +3,463% |
| CONFIRM-1: adds only (1,064 adds) | 1,064 | 522 / 542 | 49.1% | 1.19 | +4,715% | -3,975% | +740% | -7.33% | +0.09 | 14 | -489% | +13% |
| CONFIRM-1: combined | 1,672 → **2,736** | 1,127 / 545 → **1,649 / 1,087** | 67.4% → **60.3%** 🔴⬇ | 2.56 → **1.95** 🔴⬇ | +12,775% → **+17,490%** 🟢⬆ | -4,987% → **-8,962%** 🔴⬇ | +7,788% → **+8,528%** 🟢⬆ | -9.15% → **-8.25%** 🟢⬆ | +0.40 → **+0.28** 🔴⬇ | 15 → **19** 🔴⬇ | -328% → **-564%** 🔴⬇ | +3,463% → **+3,203%** 🔴⬇ |
| CONFIRM-2: core only | 1,156 | 789 / 367 | 68.3% | 2.03 | +8,352% | -4,109% | +4,243% | -11.20% | +0.28 | 11 | -323% | +1,690% |
| CONFIRM-2: adds only (632 adds) | 632 | 294 / 338 | 46.5% | 1.28 | +3,041% | -2,384% | +656% | -7.05% | +0.07 | 12 | -160% | +238% |
| CONFIRM-2: combined | 1,156 → **1,788** | 789 / 367 → **1,083 / 705** | 68.3% → **60.6%** 🔴⬇ | 2.03 → **1.75** 🔴⬇ | +8,352% → **+11,392%** 🟢⬆ | -4,109% → **-6,493%** 🔴⬇ | +4,243% → **+4,899%** 🟢⬆ | -11.20% → **-9.21%** 🟢⬆ | +0.28 → **+0.21** 🔴⬇ | 11 → **14** 🔴⬇ | -323% → **-391%** 🔴⬇ | +1,690% → **+1,821%** 🟢⬆ |

| Set | Sim F2 CAGR / DD | Sim combined CAGR / DD | Worst episode core+add (F2 alone) | 1st pct episode (F2) | Episodes ≤ −20% (F2) | Episodes with an add / add lost |
|---|---|---|---|---|---|---|
| CONFIRM-1 (sim: EGX100 2005–2026) | 23.3% / -27.2% | 21.8% / -26.8% | -30.6% (-30.6%) | -22.6% (-21.1%) | 32 (26) | 760 / 412 |
| CONFIRM-2 (sim: whole period) | 9.4% / -22.6% | 10.5% / -22.1% | -37.5% (-37.5%) | -24.3% (-24.1%) | 38 (37) | 475 / 259 |
| CONFIRM-1 sim 2020+ only (information) | 32.5% / -19.3% | 28.0% / -23.5% | | | | |

| Set | 1 net ≥ F2 +10% and net w/o top 5% ≥ F2 | 2 total win higher | 3 total loss, avg loser, streak, DD not worse | 4 WR ≥ 65% | 5 sim CAGR higher, DD ≤ 1 pt deeper | 6 core trades ≥ 80% F2 | 7 adds: WR ≥ 65%, expectancy > 0 | Verdict |
|---|---|---|---|---|---|---|---|---|
| CONFIRM-1 | ❌ | ✅ | ❌ | ❌ | ❌ | ✅ | ❌ | **FAIL** |
| CONFIRM-2 | ✅ | ✅ | ❌ | ❌ | ✅ | ✅ | ❌ | **FAIL** |

**A2, realistic fills: FAIL** (gate fills)

### A2 — base fills

| Set / book | Trades | W / L | WR | PF | Total Win | Total Loss | Net | Avg Loss | Avg R | Streak | Max DD | Net w/o top 5% |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| CONFIRM-1: core only | 1,671 | 1,176 / 495 | 70.4% | 2.72 | +13,148% | -4,828% | +8,320% | -9.75% | +0.43 | 8 | -316% | +3,881% |
| CONFIRM-1: adds only (1,061 adds) | 1,061 | 531 / 530 | 50.0% | 1.27 | +4,880% | -3,853% | +1,026% | -7.27% | +0.12 | 14 | -456% | +282% |
| CONFIRM-1: combined | 1,671 → **2,732** | 1,176 / 495 → **1,707 / 1,025** | 70.4% → **62.5%** 🔴⬇ | 2.72 → **2.08** 🔴⬇ | +13,148% → **+18,028%** 🟢⬆ | -4,828% → **-8,682%** 🔴⬇ | +8,320% → **+9,346%** 🟢⬆ | -9.75% → **-8.47%** 🟢⬆ | +0.43 → **+0.31** 🔴⬇ | 8 → **10** 🔴⬇ | -316% → **-567%** 🔴⬇ | +3,881% → **+3,876%** 🔴⬇ |
| CONFIRM-2: core only | 1,165 | 839 / 326 | 72.0% | 2.39 | +8,906% | -3,724% | +5,182% | -11.42% | +0.34 | 9 | -196% | +2,466% |
| CONFIRM-2: adds only (654 adds) | 654 | 311 / 343 | 47.6% | 1.37 | +3,244% | -2,369% | +876% | -6.91% | +0.11 | 12 | -154% | +441% |
| CONFIRM-2: combined | 1,165 → **1,819** | 839 / 326 → **1,150 / 669** | 72.0% → **63.2%** 🔴⬇ | 2.39 → **1.99** 🔴⬇ | +8,906% → **+12,150%** 🟢⬆ | -3,724% → **-6,093%** 🔴⬇ | +5,182% → **+6,058%** 🟢⬆ | -11.42% → **-9.11%** 🟢⬆ | +0.34 → **+0.26** 🔴⬇ | 9 → **14** 🔴⬇ | -196% → **-236%** 🔴⬇ | +2,466% → **+2,783%** 🟢⬆ |

| Set | Sim F2 CAGR / DD | Sim combined CAGR / DD | Worst episode core+add (F2 alone) | 1st pct episode (F2) | Episodes ≤ −20% (F2) | Episodes with an add / add lost |
|---|---|---|---|---|---|---|
| CONFIRM-1 (sim: EGX100 2005–2026) | 27.8% / -23.0% | 30.0% / -24.1% | -55.6% (-30.4%) | -22.4% (-20.9%) | 28 (22) | 757 / 392 |
| CONFIRM-2 (sim: whole period) | 11.5% / -13.0% | 13.4% / -16.6% | -35.4% (-35.4%) | -24.0% (-23.8%) | 35 (34) | 494 / 266 |
| CONFIRM-1 sim 2020+ only (information) | 33.0% / -19.1% | 30.0% / -22.7% | | | | |

| Set | 1 net ≥ F2 +10% and net w/o top 5% ≥ F2 | 2 total win higher | 3 total loss, avg loser, streak, DD not worse | 4 WR ≥ 65% | 5 sim CAGR higher, DD ≤ 1 pt deeper | 6 core trades ≥ 80% F2 | 7 adds: WR ≥ 65%, expectancy > 0 | Verdict |
|---|---|---|---|---|---|---|---|---|
| CONFIRM-1 | ❌ | ✅ | ❌ | ❌ | ❌ | ✅ | ❌ | **FAIL** |
| CONFIRM-2 | ✅ | ✅ | ❌ | ❌ | ❌ | ✅ | ❌ | **FAIL** |

**A2, base fills: FAIL** (reference only)

<!-- run time 4 s -->
