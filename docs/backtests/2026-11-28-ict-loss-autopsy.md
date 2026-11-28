# ICT EGX Daily — loss autopsy (2026-11-28)

> current = Preset EGX Daily, PB + TR models, 101 EGX30/EGX70 stocks, dividend-adjusted daily bars. Each trade in % of entry (gross scale-out move minus 0.30% commission), as `standard-report.mjs`; trades held across an unadjusted restructuring are left out. Closed trades only: 4,259 trades, win rate 44.5%, PF 1.77, total win +28,954%, total loss -16,323%, net +12,631%. (Trades opened shortly after such a jump are kept, as in the standard report; their swings and stop can still come from the pre-jump prices: 11 trades opened within 20 bars of one, -96% net, 5 of them with a stop over 40% away. Too few to move any figure here.)

## 1. Where the loss comes from

| Loser exit type | Trades | % of losers | Total loss % | % of total loss | Avg loss % | Avg R |
|---|---|---|---|---|---|---|
| Stopped, no TP | 1858 | 78.6% | -14,068 | 86.2% | -7.57 | -1.14 |
| CHoCH exit (Invalidated), no TP | 313 | 13.2% | -1,818 | 11.1% | -5.81 | -0.60 |
| Stopped after TP1 | 149 | 6.3% | -385 | 2.4% | -2.58 | -0.43 |
| Invalidated after TP1 | 43 | 1.8% | -52 | 0.3% | -1.21 | -0.15 |

Losers: 2,363, average -6.91%, median -6.10%. Winners: 1,896, average +15.27%, median +10.77%.

For the losers that never reached TP1 the initial stop sat on average 7.29% below entry (median 6.31%) and TP1 16.07% above (median 11.22%).

### Loss size

| Loss per trade | Trades | Total loss % | % of total loss | Avg stop distance % | Avg R |
|---|---|---|---|---|---|
| 0 to -3% | 365 | -603 | 3.7% | 5.9 | -0.36 |
| -3 to -6% | 791 | -3,627 | 22.2% | 5.3 | -0.97 |
| -6 to -10% | 757 | -5,875 | 36.0% | 7.1 | -1.18 |
| -10 to -15% | 329 | -3,937 | 24.1% | 10.4 | -1.26 |
| -15 to -25% | 109 | -1,924 | 11.8% | 15.2 | -1.30 |
| below -25% | 12 | -357 | 2.2% | 26.0 | -1.67 |

### Stop on Close overshoot

Stop on Close Only exits at the first daily close at or below the stop, so the exit is usually below the stop price. Over the 1,858 "Stopped, no TP" losers the close was on average +0.10R (+0.47% of entry) beyond the stop; 10.9% closed more than 0.5R beyond it. The overshoot adds up to -878% of the -14,068% those trades lost.

| Close beyond stop | Trades | Total loss % |
|---|---|---|
| 0-0.25R | 878 | -7,051 |
| 0.25-0.5R | 294 | -2,638 |
| 0.5-1R | 154 | -1,472 |
| > 1R | 48 | -583 |

### How far the losers got first (MFE, in R of the initial risk)

| Best move before the exit | Trades | Total loss % |
|---|---|---|
| < 0.25R | 671 | -5,726 |
| 0.25-0.5R | 446 | -3,604 |
| 0.5-1R | 622 | -4,417 |
| 1R or more (TP1 not reached) | 432 | -2,139 |

## 2. Was the stop worth it? (losers that never reached TP1)

2,171 trades. "After the exit" uses the bars that followed (N = trading days after the exit bar; a window counts only when the data has all N bars and no restructuring jump inside it).

| Days after exit | Trades with full window | Back to entry | Reached TP1 | Reached TP2 | Reached TP3 |
|---|---|---|---|---|---|
| 20 | 2138 | 55.3% | 15.0% | 8.2% | 5.2% |
| 60 | 2100 | 74.6% | 38.9% | 26.9% | 19.2% |
| 120 | 2049 | 82.6% | 54.3% | 41.8% | 33.5% |
| 250 | 1934 | 88.3% | 69.0% | 58.7% | 51.5% |

### What happened in the 60 trading days after the stop

| Outcome | Trades | Share | Real loss % | If held (no stop) to TP1 or day 60, % | Difference % | Avg further fall after exit (% of exit price) | Avg worst drawdown from entry if held, % |
|---|---|---|---|---|---|---|---|
| A. Shakeout: TP1 within 60 days, less than 0.5R further down first | 333 | 15.9% | -2,334 | +3,828 | +6,162 | -1.2 | -9.0 |
| B. TP1 within 60 days, but only after falling 0.5R+ further | 483 | 23.0% | -2,981 | +5,345 | +8,326 | -9.3 | -14.7 |
| C. Stop saved you: fell 1R+ further, no TP1 in 60 days | 1043 | 49.7% | -7,580 | -17,010 | -9,430 | -21.9 | -27.2 |
| D. Drifted: no TP1 in 60 days, less than 1R further down | 241 | 11.5% | -2,426 | -685 | +1,740 | -5.7 | -15.3 |

### Counterfactual: no stop at all, hold until TP1 or N days after the exit

Whole position, exit at TP1 if it trades, else at the close of day N; same 0.30% commission. Compared with what those same trades really lost.

| N days | Trades | Real total % | Held total % | Held minus real | Held: trades that win | Held: avg worst drawdown from entry | Held: trades that sat through -25% or worse |
|---|---|---|---|---|---|---|---|
| 20 | 2138 | -15,589 | -14,073 | +1,516 | 27.8% | -15.8 | 13.3% |
| 60 | 2100 | -15,321 | -8,522 | +6,799 | 48.1% | -20.1 | 27.1% |
| 120 | 2049 | -15,074 | -4,068 | +11,006 | 60.2% | -23.1 | 34.6% |
| 250 | 1934 | -14,399 | +1,074 | +15,473 | 71.7% | -26.6 | 41.5% |

### Control: the same test from random days

For every stopped trade, 5 random days in the same stock: does the price rise from that day's close by as much as TP1 was above the real exit, within N days, and what does the "held" rule give there (same entry / exit / TP1 ratios)? If the stopped trades recover no more often than random days, the recovery is market drift (EGX in EGP, today's index members), not a sign that the stop was in the wrong place.

| N days | Stopped trades: reached TP1 after exit | Random days: reached the same rise | Stopped trades: held, avg % per trade | Random days: held, avg % per trade | Held wins: stopped / random |
|---|---|---|---|---|---|
| 20 | 15.0% | 20.8% | -6.58 | -5.65 | 27.8% / 32.5% |
| 60 | 38.9% | 42.6% | -4.06 | -3.53 | 48.1% / 50.4% |
| 120 | 54.3% | 58.4% | -1.99 | -0.95 | 60.2% / 63.4% |
| 250 | 69.0% | 71.3% | +0.56 | +1.51 | 71.7% / 73.6% |

### The same at 60 days, by model

| Model | Trades | Real total % | Held total % | Shakeouts (A) | Stop saved (C) |
|---|---|---|---|---|---|
| PB | 1152 | -9,359 | -4,851 | 16.2% | 48.7% |
| TR | 948 | -5,963 | -3,672 | 15.4% | 50.8% |

## 3. Winners and how long they were held

| Bars held | Winners | Total win % | % of total win | Avg win % | Losers | Total loss % | Net % |
|---|---|---|---|---|---|---|---|
| 1-20 days (~1 month) | 402 | +3,147 | 10.9% | +7.8 | 1908 | -13,540 | -10,392 |
| 21-60 (1-3 months) | 1014 | +12,636 | 43.6% | +12.5 | 429 | -2,671 | +9,965 |
| 61-120 (3-6 months) | 380 | +8,822 | 30.5% | +23.2 | 24 | -101 | +8,721 |
| 121-250 (6-12 months) | 97 | +4,144 | 14.3% | +42.7 | 2 | -12 | +4,132 |
| > 250 (over a year) | 3 | +205 | 0.7% | +68.3 | 0 | +0 | +205 |

Concentration: the top 10 winners make 4.8% of the total win, the top 50 14.6%, the top 100 23.1%. Without the top 50 winners the net would be +8,403% (PF 1.51).

Losers die fast (stops and CHoCH exits come early), so the short-hold row carries almost all of the loss; that is the shape of any trend system, not a sign that long holds are flukes.

| Rank | Stock | Model | Opened | Closed | Bars | TPs | Exit | Result % | R |
|---|---|---|---|---|---|---|---|---|---|
| 1 | EGAL | PB | 2017-02-12 | 2017-11-12 | 181 | 3 | Invalidated | +241.1 | +19.25 |
| 2 | OCDI | PB | 2005-09-19 | 2006-02-23 | 104 | 3 | Invalidated | +208.5 | +14.44 |
| 3 | AIH | PB | 2013-09-24 | 2014-05-29 | 163 | 3 | Invalidated | +147.7 | +19.20 |
| 4 | IDRE | PB | 2020-04-16 | 2020-07-19 | 57 | 3 | Invalidated | +133.2 | +11.74 |
| 5 | SDTI | TR | 2006-01-17 | 2006-02-20 | 22 | 0 | Stopped | +127.5 | +4.65 |
| 6 | TMGH | PB | 2023-09-06 | 2024-04-28 | 157 | 3 | Invalidated | +120.9 | +39.92 |
| 7 | EAST | PB | 2016-11-14 | 2018-05-07 | 359 | 3 | Invalidated | +115.9 | +16.05 |
| 8 | EGTS | PB | 2006-09-03 | 2007-02-06 | 102 | 3 | Invalidated | +100.4 | +9.10 |
| 9 | SVCE | PB | 2006-07-09 | 2007-02-05 | 140 | 3 | Invalidated | +99.6 | +7.28 |
| 10 | HRHO | PB | 2005-03-22 | 2005-11-23 | 168 | 3 | Invalidated | +99.4 | +7.36 |
| 11 | EHDR | TR | 2009-03-10 | 2009-05-17 | 46 | 3 | Stopped | +95.1 | +8.51 |
| 12 | ENGC | PB | 2023-07-16 | 2024-04-24 | 192 | 3 | Invalidated | +91.0 | +17.90 |
| 13 | DAPH | PB | 2007-02-20 | 2007-10-18 | 161 | 3 | Invalidated | +89.0 | +11.28 |
| 14 | ISMA | PB | 2020-01-21 | 2020-05-07 | 74 | 2 | Invalidated | +84.8 | +6.20 |
| 15 | ZEOT | PB | 2006-10-10 | 2007-03-25 | 109 | 3 | Invalidated | +84.5 | +6.35 |

### Trades still open at the end of the data

Not in any total above (the engine, like the Pine panel, counts closed trades only). 11 open; marked at the last close:

| Stock | Model | Opened | Bars | TPs | Open % |
|---|---|---|---|---|---|
| SDTI | PB | 2025-11-09 | 256 | 3 | +278.4 |
| GOUR | PB | 2026-07-14 | 94 | 3 | -2.7 |
| LCSW | TR | 2026-10-28 | 21 | 1 | +21.3 |
| LCSW | PB | 2026-11-01 | 19 | 2 | +21.5 |
| SWDY | TR | 2026-11-05 | 15 | 0 | -0.2 |
| AIFI | PB | 2026-11-12 | 10 | 0 | +3.3 |
| EFIH | PB | 2026-11-15 | 9 | 1 | -0.4 |
| ARAB | PB | 2026-11-17 | 7 | 0 | -1.2 |
| SCEM | PB | 2026-11-18 | 6 | 0 | -1.5 |
| ICFC | PB | 2026-11-22 | 4 | 2 | +16.5 |
| ZEOT | PB | 2026-11-23 | 3 | 0 | +3.3 |
