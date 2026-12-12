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

## F-04 paper log (forward test from 2026-12-13)

A paper-only log of round-5 variant **F-04** (`tools/backtest/r5-hybrid.mjs`; reports `docs/backtests/2026-12-11-r5-*.md`).
F-04 **failed** the round-5 gate (2/7 on DISCOVERY) and is not a candidate. This log only watches it on unseen days, next to
the ONE and F2 logs.

- **Entries** are One Position's: the first of BO, ICT PB or ICT TR on a close. The buy fills at the **next open**.
- **Stop:** entry − 3 ATR14. A close at or below it sells everything at the next open.
- **No partial sale.** Once the high has cleared entry + 3 ATR (by max(tick, 0.1%)), and from the 4th bar, the first close
  with an ICT internal bearish CHoCH or with EGX100 breadth below 35% sells everything at the next open. There is no time
  cap and no profit lock. Breadth is the share of EGX100 stocks that close above their own SMA50.
- **Fills:** every exit is decided on a close and filled at the next open. A signal on the last finished bar is listed as
  "Buy at the next open" or "Sell at the next open"; the trade is logged once the open has happened. Costs are 0.1%
  (EGX30) / 0.2% (others) slippage per side plus 0.30% commission.
- **Counted:** trades whose entry fill is on or after 2026-12-13. The positions held on the first run are stored in the log
  as `contextAtStart` and are never counted.
- **Reference** (paper fills, not out-of-sample): DISCOVERY (in-sample, closed before 2020) 1,610 trades, 48.6% wins,
  median win +16.1% / median loss −12.0%, losing streak 21. CONFIRM-1 (quasi-OOS, reused, opened 2020+) 1,391 trades,
  55.5% wins, +16.9% / −11.8%, streak 11. Expect about half the trades to lose roughly 12% each.

| File | What |
|---|---|
| `f04-paper-latest.md` | The latest scan: EGX100 breadth, buys and sells pending for the next open, trades closed at this session's open, every open position (entry, stop, armed or not, days held, open %), and the forward record (WR, median win / loss, payoff, 0–2% share, net, total loss, PF, streak). |
| `f04-paper-log.json` | Its forward log. Append-only, like the other logs (the same `revised` / `vanished` flags). |

Run it daily after the EGX close (after 15:00 Cairo), once `scan-egx.mjs` has refreshed `data/egx-div`. It does not fetch:

```
export PATH="/c/Users/PC/AppData/Roaming/fnm/aliases/default:$PATH"
node --experimental-websocket tools/backtest/scan-egx.mjs                                   # refresh the bars (and the ONE / ICT logs)
node tools/backtest/scan-f04.mjs --data G:/tradingViewIndicator/data/egx-div                 # F-04 paper log
```

From the main checkout, `--data` can be left out. Until `feat/paper-f04` is merged, run the second line from
`G:/tradingViewIndicator/.worktrees/paper-f04`. The parity test is `node --test tools/backtest/f04-scan.test.mjs`. It holds
the scan to `simH` (F-04 config) trade for trade over the whole EGX100 history, and checks that scans on data cut at past
dates close only trades the full history also makes.
