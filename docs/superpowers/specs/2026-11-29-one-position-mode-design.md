# One-position mode on the chart (ICT script, strategy twin, ThndrX): design (2026-11-29)

## Intent

The user wants to see the one-position model on TradingView now, without waiting for the forward log, and without
disturbing anything that exists: today's charts, the ICT forward log (`forward/egx-daily-log.json`) and the
one-position forward log that started on 2026-11-29 (`forward/one-position-log.json`). The model is **frozen**: the Pine
version copies the Node model (`tools/backtest/bo-model.mjs` + `one-scan.mjs`, `ONE_CFG`) exactly. If they ever
disagree, Pine is fixed, never the model.

## The model (as frozen on 2026-11-29)

- **One position per stock**, long only, daily bars.
- **Entry** at the close of the first bar with any of: **BO**, the first close above the highest high of the previous
  120 bars (`close > highest(high,120)[1]` and `close[1] <= highest(high,120)[2]`); **PB**, the pullback model opened a
  long on this bar; **TR**, the trailing-stop model opened a long on this bar (both under the EGX Daily preset, the
  trailing model on). BO wins a tie, then PB, then TR. Also required: `ATR14 / close >= 0.5%`,
  `sma(volume,20)[1] > 0`, bar_index >= 260. While a position is open, every signal is ignored.
  ATR14 = `ta.sma(ta.tr(true), 14)` (SMA of true range, as the Node port).
- **Exit**, per bar after entry, in this order:
  1. a **close at or below entry − 3 x ATR14(entry bar)** exits the whole position (the remainder, after the target);
  2. before the target: a **high at or above entry + 3 x ATR14(entry bar)** sells 1/3 at the target price; from the next
     bar the rest exits at the first close below SMA20 (only from the 4th bar after entry), at the stop, or at the cap;
  3. the **cap**: the close of the 120th bar after entry closes what is left (also when the target is reached on that bar).
- **Result %** = blended exit / entry − 1, minus 0.30%. Win = result > 0.

## Approaches considered

1. **A third value of the existing Preset dropdown (chosen).** "EGX Daily · One Position" forces the EGX Daily
   settings, forces the Trailing Stop Model on (TR signals need it), and turns on a third trade slot. The default stays
   "Custom", so no chart changes. One switch, the same place the user already picks EGX Daily.
2. A separate on/off input next to the preset. Rejected: the model is only defined on top of EGX Daily with the trailing
   model on, so a separate toggle would let it run on settings it was never tested with.
3. A separate Pine script. Rejected: the PB and TR signals come from the ICT engine; a copy would duplicate about 2,000
   lines and drift.

## What the user sees in that preset

- **Only the one position is drawn.** PB and TR still run (they are signals), but their trade levels, history labels
  and PERFORMANCE rows are hidden, so there is one trade to watch. (My call, from "it's hard to watch 3 trades".)
- **Levels:** entry, stop and target lines while open (the target line ends when the third is sold); after the target,
  the SMA20 exit line is drawn as a line segment from the target bar (no plot: the script is at the 64-plot cap).
- **Labels:** a "BUY · BO / PB / TR" label at entry, "1/3 at target" when it fills, and the result in % at the exit with
  the reason (Stop, Trail, Time, Target then …).
- **Panel:** a "PERFORMANCE · ONE POSITION" block: closed trades, wins, win rate, net %, profit factor, average %, and
  the open position (entry, stop, target or "1/3 sold", bars held of 120).
- **Alerts:** "One Position: Buy", "One Position: Target (sell 1/3)", "One Position: Exit".

## Strategy Tester twin

`src/strategy-layer.pine` gets "One Position" as a third Backtest Model: a full-size entry at the close, a limit order
for 1/3 at the target, and market exits for the rest when the engine's one-position slot closes. The twin is rebuilt
with `tools/build-strategy.ps1`.

## ThndrX

The ICT overlay gets the same preset value. Its engine runs `bo-model.mjs` in live mode (as the scanner does) and draws
the same levels, labels and panel block. Parity: the overlay's one-position trades on Thndr's split-adjusted bars are
compared with the Node port on the same bars (`tools/thndrx` parity tests).

## Verification

- Node: unit tests for the ThndrX path; the scanner and the forward log are untouched (their tests stay green).
- Pine has no compiler here. The script is checked by careful read-back, then **live on TradingView** (Playwright
  recipe): compile, then the one-position trades on COMI, ETEL, SWDY and two EGX70 stocks against
  `runBo(..., { live: true })` on the same dividend-adjusted bars, trade for trade (dates, entry, target, exit).
  A trade-log line (`ONE,...`) is added to the existing Log Closed Trades output so `compare-log.mjs` can diff it.
- Nothing is claimed to compile until it has been seen compiling.

## Versions and docs

- `ict` minor (new preset value, charts unchanged until chosen); `thndrx` minor. Under `[Unreleased]` in CHANGELOG.md.
- README.md and README.ar.md: the new preset, what the chart shows, the alerts, and the in-sample numbers with the
  forward-log caveat.

## Non-goals

No change to any existing default, to the EGX Daily preset, to the PB/TR trades, or to the ONE model's rules. No
dashboard page changes in this PR (the dashboard already writes the one-position files; showing them on the page is a
separate small change).

## Left to the builder

Exact label colours and text, panel row order, how the SMA20 segment is extended each bar (one `line` updated in
place), and the `ONE,` log line's field order (mirror the existing `TRADE,` line).
