# F-04 paper scan: session 2026-12-10

Paper forward log, not a shipped model (F-04 failed the round-5 gate; this only watches it). One position per stock over 101 EGX30/EGX70 stocks, dividend-adjusted daily bars.
**Entry:** One Position's signals (first close above the prior 120-bar high, ICT PB, ICT TR), bought at the **next open**. **Stop:** entry - 3 ATR14; a close at or below it sells everything at the next open. **No partial sale.** Once the high has cleared entry + 3 ATR ("armed") and from the 4th bar, the first close with an ICT bearish CHoCH or EGX100 breadth below 35% sells everything at the next open. No time cap.
Result % = exit open vs entry open with 0.1% (EGX30) / 0.2% (others) slippage per side, minus 0.30% commission. Open % is the raw price move from the entry open.

EGX100 breadth (share above own SMA50) on 2026-12-10: **25.7%** - BELOW 35%: every armed position exits at the next open.

11 trade(s) in the full history held across an unadjusted share restructuring are left out of the scan and the log.

## Buy at the next open (0)

Signal on this session's close. Stop = the fill price - the 3-ATR distance shown.

None.

## Sell at the next open: exit signalled on this session's close (0)

None.

## Closed at this session's open (0)

None.

## Open positions (17)

| Stock | Src | Opened | Days held | Entry | Stop (close at or below) | Armed (+3 ATR) | Next action | Last close | Open % |
|---|---|---|---|---|---|---|---|---|---|
| ASCM | PB | 2026-12-10 (before start) | 0 | 53.870 | 43.353 | no | out on a close <= stop; arms at a high >= 64.452 | 53.440 | -0.8 |
| FWRY | PB | 2026-12-08 (before start) | 2 | 18.500 | 16.942 | no | out on a close <= stop; arms at a high >= 20.078 | 18.500 | +0.0 |
| KABO | PB | 2026-12-02 (before start) | 6 | 8.210 | 7.126 | no | out on a close <= stop; arms at a high >= 9.304 | 7.310 | -11.0 |
| SDTI | BO | 2026-12-02 (before start) | 6 | 95.000 | 82.985 | no | out on a close <= stop; arms at a high >= 107.122 | 87.970 | -7.4 |
| ZEOT | PB | 2026-11-24 (before start) | 12 | 12.360 | 9.636 | no | out on a close <= stop; arms at a high >= 15.099 | 13.130 | +6.2 |
| SCEM | PB | 2026-11-19 (before start) | 15 | 98.000 | 85.546 | no | out on a close <= stop; arms at a high >= 110.565 | 93.000 | -5.1 |
| EFIH | PB | 2026-11-16 (before start) | 18 | 24.710 | 21.631 | no | out on a close <= stop; arms at a high >= 27.817 | 24.080 | -2.5 |
| AIFI | PB | 2026-11-15 (before start) | 19 | 2.420 | 2.004 | no | out on a close <= stop; arms at a high >= 2.846 | 2.640 | +9.1 |
| HDBK | TR | 2026-11-15 (before start) | 19 | 108.990 | 95.884 | no | out on a close <= stop; arms at a high >= 122.218 | 99.240 | -8.9 |
| LCSW | BO | 2026-11-12 (before start) | 20 | 40.700 | 33.967 | no | out on a close <= stop; arms at a high >= 47.480 | 37.600 | -7.6 |
| EMFD | TR | 2026-11-11 (before start) | 21 | 12.600 | 11.066 | no | out on a close <= stop; arms at a high >= 14.148 | 12.330 | -2.1 |
| ICFC | BO | 2026-11-08 (before start) | 24 | 26.350 | 21.147 | no | out on a close <= stop; arms at a high >= 31.584 | 29.310 | +11.2 |
| SWDY | TR | 2026-11-08 (before start) | 24 | 116.110 | 99.859 | no | out on a close <= stop; arms at a high >= 132.494 | 114.000 | -1.8 |
| ADIB | TR | 2026-11-05 (before start) | 25 | 49.500 | 43.144 | no | out on a close <= stop; arms at a high >= 55.912 | 46.800 | -5.5 |
| UEGC | PB | 2026-10-20 (before start) | 37 | 1.570 | 1.234 | no | out on a close <= stop; arms at a high >= 1.916 | 1.390 | -11.5 |
| AIH | BO | 2026-10-12 (before start) | 43 | 0.861 | 0.701 | no | out on a close <= stop; arms at a high >= 1.022 | 0.799 | -7.2 |
| ALCN | BO | 2026-04-05 (before start) | 167 | 32.904 | 27.408 | no | out on a close <= stop; arms at a high >= 38.438 | 30.580 | -7.1 |

## Forward record since 2026-12-13

Trades whose entry fill is on or after 2026-12-13, logged on the day they were seen (`forward/f04-paper-log.json`). Positions opened before the start are shown above for reference and never counted.

- Closed 0, wins 0; median win -, median loss -, payoff -, wins of 0-2% -.
- Net - (average -), total loss -, PF -, longest losing streak 0 (current 0); still open 0.
- Reference: paper fills (next-open entry and exits), NOT out-of-sample: DISCOVERY (EGX100, closed before 2020, in-sample) 1,610 trades, 48.6% WR, median win +16.1% / median loss -12.0%, payoff 2.64, streak 21; CONFIRM-1 (EGX100, opened 2020+, quasi-OOS, reused) 1,391 trades, 55.5% WR, +16.9% / -11.8%, streak 11. F-04 FAILED the round-5 gate (2/7 on DISCOVERY). A few dozen closed trades are needed before the forward numbers mean much.

