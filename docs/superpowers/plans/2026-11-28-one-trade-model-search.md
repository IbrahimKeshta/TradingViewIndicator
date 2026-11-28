# One script, one trade: PB, TR and breakout signals into a single position (2026-11-28)

Written **before any result of this search was read**. Nothing above "Results" changes after the run.

## Why

The user's goal (2026-11-28): "how can we gain high net with an acceptable win rate of 60% or higher; my goal is one script
and one trade, even with the three confirmations combined together." So: one model, one open position per stock, the
three entry signals (ICT pullback PB, ICT trailing-stop TR, breakout BO) feeding that one position, a win rate of at least
60%, and as much net as possible. Earlier the same day the breakout model (BO F2b) kept 72-74% out of sample but made
less net than ICT, and every exit that raised net lowered the win rate to 61-69% (`2026-11-28-bo-v2-search.md`). With a
60% floor those exits are allowed.

## Measure

Per trade (= per position): % of entry minus 0.30% commission, summed (an add inside the position counts toward that one
trade, as % of one starting unit). Win = result > 0. Trades held across an unadjusted restructuring left out. Reference =
`current` ICT (Preset EGX Daily, PB + TR in two slots) on the same bars.

## Grid (`bo-model.mjs`, one position per stock)

- **Entry `mode`:** `BO` (first close above the prior 120-day high); `BO|PB` (BO or an ICT PB entry bar, first come);
  `BO|PB|TR` (any of the three); `BO+conf` (a BO bar with an ICT PB or TR entry in the last 20 bars); `conf2` (any of the
  three, only when at least two different ones fired in the last 10 bars, this bar included).
- **Exit:** `bank` 1/2 or 1/3 at `tAtr` 2 or 3 x ATR; the rest exits on `trail` sma20 / sma50 / chand3 (close below the
  highest close since entry - 3 ATR), from the 4th bar; stop = close <= entry - 3 ATR; 120-bar cap.
- **Add:** `pyramid` off, or `inside`: after the target, one add on the first close above the prior 20-day high, exiting
  with the position, counted inside the same trade.

5 x 2 x 2 x 3 x 2 = 120 configurations.

## Data and rules

- **Search:** EGX100 bars cut at 2019-12-31. TUNE = trades opened 2001-2014, VAL = 2015-2019. ICT on the same cut bars is
  the reference on each half.
- A configuration **qualifies** when, on both halves: win rate >= 60%; net > ICT's; PF > ICT's; total loss smaller in size
  than ICT's; trades >= 50% of ICT's.
- **Pick:** among qualifiers, the highest min(TUNE net / ICT TUNE net, VAL net / ICT VAL net) (the weaker half decides).
- **Check, once, for the pick only:** (a) EGX100 trades opened 2020 onward; (b) the 60 stocks outside EGX100, full history.
  The same five conditions against ICT on that set. These sets were already used for the breakout family (BO v1 check), so
  this is a **second look**, weaker than a first out-of-sample test; with 120 configurations searched, expect the check to
  come in below the search numbers. The forward log remains the real test.

A pick passing both becomes the proposal for the one-script model (Pine + engine + ThndrX) for the user to decide on.

## Results

Run 2026-11-28 (full table of 120 configurations: `node tools/backtest/one-trade-search.mjs --data data/egx-div`).
7 of 120 qualify on both halves:

| Config | TUNE trades | WR | PF | Total loss | Net | VAL trades | WR | PF | Total loss | Net | min net ÷ ICT | Qualifies |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| BO, bank 1/3 at +3 ATR, sma20 | 854 | 69.1% | 3.10 | -3,464% | +7,279% | 422 | 60.7% | 2.01 | -2,067% | +2,091% | 1.48 | **yes** |
| BO, bank 1/3 at +2 ATR, sma20 | 900 | 69.0% | 3.14 | -3,093% | +6,630% | 448 | 65.0% | 2.24 | -1,649% | +2,041% | 1.44 | **yes** |
| BO|PB, bank 1/3 at +2 ATR, sma20 | 1135 | 67.9% | 2.79 | -4,108% | +7,364% | 634 | 60.3% | 1.67 | -2,731% | +1,835% | 1.30 | **yes** |
| BO, bank 1/2 at +3 ATR, sma20 | 854 | 71.0% | 2.85 | -3,425% | +6,330% | 422 | 61.6% | 1.87 | -2,053% | +1,786% | 1.26 | **yes** |
| BO, bank 1/2 at +2 ATR, sma20 | 900 | 74.4% | 2.86 | -2,972% | +5,535% | 448 | 69.9% | 2.08 | -1,602% | +1,729% | 1.22 | **yes** |
| BO|PB|TR, bank 1/2 at +2 ATR, sma50 | 1020 | 66.6% | 3.00 | -3,849% | +7,714% | 649 | 60.4% | 1.62 | -2,712% | +1,674% | 1.18 | **yes** |
| BO|PB, bank 1/2 at +2 ATR, sma20 | 1135 | 72.8% | 2.55 | -3,978% | +6,152% | 634 | 64.5% | 1.56 | -2,665% | +1,500% | 1.06 | **yes** |

**Pick (by the rule):** BO entry, bank 1/3 at +3 ATR, rest trailed on SMA20 (`{"mode":"BO","bank":1/3,"tAtr":3,"trail":"sma20"}`).
The variants with an add inside the trade made the most net but stayed under 60% (the adds lose about half the time).

### Check (second look, run once)

Pick: `{"mode":"BO","bank":0.3333333333333333,"tAtr":3,"trail":"sma20","pyramid":false}` (BO, bank 1/3 at +3 ATR, sma20)

### (a) EGX100, trades opened 2020 onward

| Model | Trades | Win rate | PF | Total loss | Net | Net/trade |
|---|---|---|---|---|---|---|
| current ICT (PB + TR, two slots) | 2258 | 46.2% | 1.85 | -8,398% | +7,100% | 3.14% |
| **one-trade pick** | 1091 | 66.7% | 2.75 | -4,931% | +8,614% | 7.90% |

**FAIL (n)**

### (b) 60 stocks outside EGX100, full history

| Model | Trades | Win rate | PF | Total loss | Net | Net/trade |
|---|---|---|---|---|---|---|
| current ICT (PB + TR, two slots) | 2953 | 47.1% | 2.06 | -11,141% | +11,767% | 3.98% |
| **one-trade pick** | 1444 | 67.4% | 2.82 | -5,852% | +10,634% | 7.36% |

**FAIL (net,n)**

**Verdict by the rule: FAIL on both sets, on trade count (and on net for the 60 stocks).** On EGX100 from 2020 the pick
beats ICT on win rate (66.7% vs 46.2%), PF (2.75 vs 1.85), total loss (-4,931% vs -8,398%) and net (+8,614% vs +7,100%),
but takes 1,091 trades, 48.3% of ICT's 2,258 (the floor was 50%: 38 trades short). On the 60 stocks: 67.4% win, PF 2.82,
total loss about half of ICT's, net 90% of ICT's, 48.9% of its trades. Structural note for the user: ICT runs two slots per
stock (PB and TR) and the one-trade model one, so its trade count is about half by construction.
