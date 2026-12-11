# Forward test of the EGX Daily preset

The EGX Daily preset of the ICT script was chosen on all available EGX history, so no unseen EGX data was left to test
it on. This folder is that test: every trade the preset opens **from 2026-11-21 on**, logged on the day it is seen.

Two models are scanned and recorded separately, each tagged in every table and in the log:

- **PB**, the pullback model: the tested preset.
- **TR**, the trailing-stop model, which charts show when `Enable Trailing Stop Model` is on. It has its own trade
  slot and never changes the PB trades. Under the preset's settings it averaged +0.35R per trade in-sample, against
  +0.51R for PB. `--no-trail` scans PB alone.

To make a chart show exactly what the scanner lists, use `Preset: EGX Daily`. The preset counts the killzone point
as earned, so turning `Score: Killzone` off on the chart no longer changes the trades. Turn `Enable Trailing Stop
Model` on to see the TR rows too.

## Files

| File | What |
|---|---|
| `latest.md` | The latest scan: new entries, trades closed (R and Result %), every open trade with its current stop, next target, open R and open %, and the forward record so far. Overwritten on every run. Result % is R times the risk % at entry (net of costs, partial exits included); open % is the price move from entry. |
| `egx-daily-log.json` | The forward log. Append-only: a trade is written the first time it is seen and never rewritten, and its close is added once. |

## Running it

```
export PATH="/c/Users/PC/AppData/Roaming/fnm/aliases/default:$PATH"     # node is not on PATH on this machine
node --experimental-websocket tools/backtest/scan-egx.mjs
```

This downloads fresh dividend-adjusted daily bars for every EGX30/EGX70 stock from TradingView's public feed (no login,
a few minutes), runs the engine with the EGX Daily preset, and writes both files. Run it after the EGX close
(14:30 Cairo time) on trading days. `--no-fetch` scans the data already on disk. A bar dated today counts as finished
only from 15:00 Cairo: run earlier, the scan stops at the last finished bar and nothing from the forming bar is logged.

The dashboard (`tools/dashboard`, see its README) does the same end-of-day scan by itself after 15:00. It also shows
what the close would do while the session is open.

The engine is the Node port in `tools/backtest/`, which matches the Pine script trade for trade on dividend-adjusted
data, so `latest.md` shows what the indicator shows on each chart with `Preset: EGX Daily`.

## Reading the forward record

- **Closed trades only** count toward the record. R is net of costs (0.1% slippage per side and 2 EGP per order).
- **Flagged entries.** The engine recomputes from full history on every run, and dividend adjustment rescales older
  prices after each ex-dividend date. That is harmless for R but can, rarely, move a level enough to change a trade.
  If a recomputed trade no longer matches the log (risk differs by more than 1% of entry), it is marked `revised`; if
  it disappears, `vanished`. The original record stays.
- **When it means something.** The in-sample average was +0.48R per trade at 42.5% wins over 2,478 trades. A forward
  average needs a few dozen closed trades before it says much. Across the 100 stocks the preset opened 183–229 trades
  a year in 2023–2025 (about 4 a week), and trades last about 37 bars on average, so a meaningful sample takes a few
  months.
- **Commit the log** now and then, so its history is timestamped and cannot be quietly edited.
- **Fidelity caveat.** The engine matches TradingView exactly on the 20 stocks whose dividend-adjusted data existed when
  the acceptance test was built, and live with the preset on COMI and ETEL (2026-11-21). The full download on
  2026-11-21 let `validate.mjs` check 113 more rows against older TradingView readings for the first time. 100 match
  exactly; 13 rows on 7 stocks (EGAL, ISMQ, ARAB, AMIA, POUL, OBRI, UEGC) differ by one or two trades, usually one extra
  trade of about −1R.
  The cause is not confirmed. The likeliest one is a dividend paid after those readings, which rescales old prices and
  moves which small-stop trades clear the 10-tick floor. Before acting on a signal for one of those stocks, check it on
  its chart.

## The one-position model (forward test from 2026-11-29)

A second, separate forward test, chosen on 2026-11-28 after the accuracy research (see
`docs/superpowers/plans/2026-11-28-one-trade-model-search.md` and the 2026-11-28 reports in `docs/backtests/`). It is
not a Pine script yet: whether it becomes one depends on this log.

- **One position per stock.** It opens on the first of three signals: **BO**, the first close above the prior 120-day
  high; **PB** or **TR**, the EGX Daily preset's own ICT entries. BO wins a tie. While the position is open, every other
  signal on that stock is ignored.
- **Exit.** Sell 1/3 at the **target**, entry + 3 ATR(14), as a resting limit order (it fills on an intraday high).
  The rest goes at the first **close below SMA20**, counted from the 4th bar. **Stop:** a close at or below entry − 3 ATR
  closes the whole position. After 120 bars it is closed at the close.
- **Result %** is the blended exit against the entry, minus 0.30% commission. Win = result > 0.
- **In-sample reference** (EGX100, 2001–2026, every year already used in earlier tests): 3,634 trades, 63.7% wins,
  PF 2.28, +6.11% per trade; from 2020 on, 65.8% wins and +6.91% per trade. Expect each losing trade to be larger than
  an ICT loss (about −13% against −7%), because the stop sits 3 ATR away.

| File | What |
|---|---|
| `one-position-latest.md` | The latest scan: buys at this session's close, targets reached, positions closed, and every open position with its stop, target and SMA20 line. Positions opened before 2026-11-29 are shown, marked "before start", and never counted. |
| `one-position-log.json` | Its forward log, append-only like `egx-daily-log.json` (the same `revised` / `vanished` flags). |

Both are written by the same end-of-day run as the ICT files: `scan-egx.mjs` (`--no-one` skips it) and the dashboard.
The model's code is `tools/backtest/one-scan.mjs` on top of `tools/backtest/bo-model.mjs`.

## Breakout F2 paper log (forward test from 2026-12-13)

A paper log of the candidate successor to ONE from the 2026-12-11 EGX redesign program
(`docs/backtests/2026-12-11-egx-redesign-results.md` on `research/egx-redesign`). Nothing is traded on it and nothing
shipped (Pine, ThndrX, ONE) depends on it; the log decides whether it goes further. Verdict so far: PROMISING, not PASS.

- **One position per stock**, long only, on the same EGX30/EGX70 stocks and dividend-adjusted bars as ONE.
- **Entry:** the first close above the highest high of the previous 50 bars, at that close. The bar needs ATR14 of at
  least 0.5% of the price and some volume in the 20 bars before it.
- **Stop:** the lowest low of the 10 bars before the entry minus 0.25 ATR, kept between 1 and 3 ATR below the entry. A
  close at or below it closes everything at that close. The stop is checked before the target on the same bar.
- **Partial:** 1/3 at the **target**, entry + 0.5R (R = entry − stop), as a resting limit; it counts only when the high
  clears the target by a tick or 0.1%, whichever is larger. The stop then moves to entry × 1.003 (still close-based),
  and the rest goes at the first close below SMA20 (counted from the 4th bar), on that stop, or after 120 bars.
- **Result %** is the blended exit against the entry, minus 0.30% commission. Win = result > 0. Trades held across an
  unadjusted share restructuring are left out, as in the backtests.
- **Reference:** EGX100 in-sample 71.0% wins, PF 2.72; EXAM (unseen stocks) 70.3%, PF 2.54. With realistic fills (next
  open plus EGX slippage) the backtest wins about 66%: 15-19% of the winners are scratches of +1% or less after the partial, so
  read the forward win rate against ~66%, and always next to total loss and the losing streak.

| File | What |
|---|---|
| `f2-paper-latest.md` | The latest scan: new entries (entry, stop, target, R %), partials hit, trades closed (Result %, R), and every open position with its current stop, next action and bars left; then the forward record (closed, WR, PF, net %, total loss, longest losing streak). Positions opened before 2026-12-13 are shown, marked "before start", and never counted. |
| `f2-paper-log.json` | Its forward log, append-only like the others: a trade is written when first seen, its partial and close are added once, and `revised` / `vanished` flag trades the recomputation no longer matches. |

It does not download anything: run it after `scan-egx.mjs` has refreshed the bars, by the same 15:00 Cairo rule (a bar
dated today is ignored before 15:00).

```
node tools/backtest/scan-f2.mjs --data data/egx-div        # writes forward/f2-paper-log.json and forward/f2-paper-latest.md
```

The code is `tools/backtest/f2-scan.mjs` (a standalone port of the research simulator, held to it trade for trade by
`f2-scan.test.mjs`) and the CLI `tools/backtest/scan-f2.mjs`.
