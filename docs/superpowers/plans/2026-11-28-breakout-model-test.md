# Breakout model (N-day high + hybrid exit): one-shot out-of-sample test (2026-11-28)

Written **before the run**, with the user's go-ahead ("ok run", 2026-11-28). Nothing above "Results" changes after it.

## Why

The user's measure of a better trade (2026-11-28): win rate at least 70% (never below today's), with higher profit and
net profit, minimal losses, and the trade count not cut to half. The research of 2026-11-28 (a Fable agent, pre-2020 data
only, cut at 2019-12-31; scripts kept outside the repo) found the ICT entries cannot reach that: at any fixed exit their
win rate is within 0-3 points of random days in the same stocks. A different entry family did reach it on both pre-2020
halves (2001-14 and 2015-19): the first close above the prior N-day high with a hybrid exit. The 2015-19 half was used to
choose the settings, so the only clean data left are EGX100 from 2020 and the 60 stocks outside EGX100.

## The model (fixed; no re-tuning after the run)

Long only, daily bars, one open position per stock.

- **Signal** at bar i: `close[i] > highest(high, N)[i-1]` and `close[i-1] <= highest(high, N)[i-2]` (the first close above
  the prior N-bar high); for F2 also `volume[i] > 1.5 x SMA20(volume)[i-1]`. Skip when `ATR14[i] / close[i] < 0.5%` or the
  20-bar volume average is 0. Signals start at bar 260. A signal while a position is open in that stock is ignored.
- **Entry** at the signal bar's close (pass/fail). Entry at the next bar's open is reported alongside as a sensitivity.
- **Exit**, with `a = ATR14[i]` (SMA of true range, 14) and entry price `e`:
  - stop: the first close `<= e - 3a` exits the whole position (checked first on every bar);
  - target: the first bar whose high reaches `e + 2a` banks half at `e + 2a`; the other half exits at the first later close
    below SMA20 (from the 4th bar after entry), or a close `<= e - 3a`, or the time cap;
  - time cap: 120 bars after entry, at that close.
  - A trade still open at the end of the data is not counted.
- Result per trade: `100 x (exit / e - 1) - 0.30` (% of entry, commission 0.15% per side), as `standard-report.mjs`.
  Win = result > 0. Trades held across an unadjusted restructuring (`jumpDays` / `spansJump`) are left out.

Finalists: **F1** N = 250, no volume filter. **F2** N = 120, volume > 1.5x. **F2b** N = 120, no volume filter.

## Data, run once

| Set | Breakout trades | Compared with |
|---|---|---|
| (a) EGX100 (`data/egx-div`, 101 stocks) | opened 2020-01-01 to the end of the data | `current` (Preset EGX Daily, PB + TR) trades opened 2020-01-01 onward |
| (b) 60 stocks outside EGX100 (`data/sof/egx-final/*_1D.csv`, dividend-adjusted) | full history | `current` on the same 60 stocks, full history |

Before the run, the script must reproduce the research numbers on pre-2020 data cut at 2019-12-31
(F2 2001-14: 700 trades, 75.4% win, net +4,084%; F2 2015-19: 383 trades, 70.5%, +1,645%). If it doesn't, the port is wrong
and the run stops.

## Pass rule (per finalist, per set)

**Pass** when all five hold: win rate >= 70%; PF > `current`'s PF; net % >= `current`'s net; trades >= 50% of `current`'s;
total loss (sum of losing trades %) smaller in size than `current`'s.
**Qualified** ("better, 70% missed"): win rate 65-70% with the other four met. **Fail** otherwise.

A finalist that passes on **both** (a) and (b) is adopted as a proposal for a new, separate model slot ("BO", next to PB and
TR); the user decides on the Pine/ThndrX build. A pass on only one set is not adopted. If more than one finalist passes
both, the one with the higher combined net % is the proposal. No finalist is re-tuned or swapped for a variant after the
run.

## Results

Run once, 2026-11-28. Before the run, `breakout-oneshot.mjs --verify` reproduced the research on bars cut at 2019-12-31
(F2 2001-14: 700 trades, 75.4% win, +4,084%; 2015-19: 383, 70.5%, +1,645%).

### (a) EGX100, trades opened 2020-01-01 onward

| Model | Trades | Win rate | PF | Avg win | Avg loss | Total loss | Net | Losing streak | Max DD | Verdict |
|---|---|---|---|---|---|---|---|---|---|---|
| current ICT (EGX Daily) | 2258 | 46.2% | 1.85 | +14.8% | -6.9% | -8,398% | +7,100% | 17 | -243% |  |
| **F1** (250-day high) | 939 | 73.6% | 2.76 | +12.9% | -13.0% | -3,228% | +5,666% | 9 | -316% | **FAIL (net, trades)** |
| **F2** (120-day high, volume > 1.5x) | 1047 | 72.9% | 2.72 | +13.0% | -12.9% | -3,658% | +6,288% | 7 | -291% | **FAIL (net, trades)** |
| **F2b** (120-day high) | 1144 | 73.7% | 2.79 | +12.7% | -12.8% | -3,848% | +6,895% | 6 | -263% | **FAIL (net)** |
| F1, entry at next open (sensitivity) | 939 | 73.4% | 2.62 | +12.9% | -13.6% | -3,399% | +5,522% | 9 | -316% |  |
| F2, entry at next open (sensitivity) | 1049 | 72.6% | 2.57 | +13.1% | -13.5% | -3,871% | +6,088% | 7 | -287% |  |
| F2b, entry at next open (sensitivity) | 1145 | 73.4% | 2.64 | +12.8% | -13.4% | -4,081% | +6,692% | 6 | -259% |  |

### (b) 60 stocks outside EGX100, full history

| Model | Trades | Win rate | PF | Avg win | Avg loss | Total loss | Net | Losing streak | Max DD | Verdict |
|---|---|---|---|---|---|---|---|---|---|---|
| current ICT (EGX Daily) | 2953 | 47.1% | 2.06 | +16.5% | -7.1% | -11,141% | +11,767% | 17 | -223% |  |
| **F1** (250-day high) | 1190 | 72.7% | 2.83 | +12.5% | -11.8% | -3,827% | +6,994% | 8 | -245% | **FAIL (net, trades)** |
| **F2** (120-day high, volume > 1.5x) | 1282 | 72.5% | 2.64 | +11.9% | -11.8% | -4,182% | +6,847% | 6 | -180% | **FAIL (net, trades)** |
| **F2b** (120-day high) | 1531 | 71.9% | 2.64 | +11.9% | -11.5% | -4,960% | +8,118% | 8 | -341% | **FAIL (net)** |
| F1, entry at next open (sensitivity) | 1193 | 72.9% | 2.71 | +12.5% | -12.4% | -3,997% | +6,847% | 7 | -147% |  |
| F2, entry at next open (sensitivity) | 1282 | 70.9% | 2.38 | +12.1% | -12.4% | -4,614% | +6,380% | 8 | -190% |  |
| F2b, entry at next open (sensitivity) | 1532 | 71.5% | 2.42 | +11.9% | -12.3% | -5,388% | +7,656% | 10 | -236% |  |

### Verdict

- **F1**: (a) FAIL (net, trades); (b) FAIL (net, trades) → not adopted
- **F2**: (a) FAIL (net, trades); (b) FAIL (net, trades) → not adopted
- **F2b**: (a) FAIL (net); (b) FAIL (net) → not adopted

**Verdict by the rule: no finalist is adopted.** All three keep a win rate above 70% out of sample on both sets (71.9-73.7%,
next-open entry 70.9-73.4%), with a higher PF and less than half the total loss, but each makes less net profit than
`current`, and F1 and F2 also take fewer than half its trades. F2b is the closest: on (a) 97% of `current`'s net with
51% of its trades; on (b) 69% of the net with 52% of the trades. Per trade, F2b makes about twice as much (+6.0% vs +3.1%
on (a), +5.3% vs +4.0% on (b)); it loses on the total because it trades half as often.

Both sets are now used for this model family. The forward log is the only clean test left.
