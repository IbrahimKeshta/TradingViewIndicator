# ICT engine backtest (Node port)

Offline, bar-by-bar port of the trade engine in `src/ict-rsi-ma-indicator.pine` for **daily** bars, so it can be run over
the whole EGX100 without TradingView. Node 20, no dependencies, ES modules.

```
export PATH="/c/Users/PC/AppData/Roaming/fnm/aliases/default:$PATH"     # node is not on PATH
node tools/backtest/run.mjs --symbols COMI,TMGH --preset tv-base
node tools/backtest/run.mjs --all --preset tv-r4 --data data/egx-div --cut 2026-11-04 --out out/r4
node tools/backtest/run.mjs --symbols VLMRA --config '{"useTrailModel":true,"longOnly":false}'
node tools/backtest/validate.mjs --data data/egx-div --cut 2026-11-04 --combos base,r4,conf,idx,both,r1,r2,r3
node tools/backtest/compare-log.mjs --data data/egx-div --symbol VLMRA --log <Pine-logs-export.csv> --cfg '{...}'
node tools/backtest/debug-bar.mjs VLMRA 2022-04-17 --data data/egx-div     # engine state on a date
node --experimental-websocket tools/backtest/scan-egx.mjs                   # EGX Daily scan + forward log (see forward/README.md)
node tools/backtest/standard-report.mjs --data data/egx-div --out docs/backtests/<date>-egx-daily-standard-table.md   # 10-column % table
node tools/backtest/sof-vs-ict-report.mjs --data data/egx-div --out docs/backtests/<date>-sof-vs-ict-standard-table.md # Session Order Flow vs ICT
node tools/backtest/table-html.mjs --md <report.md> --out table.html --header "| Variant (current → variant)"   # page to screenshot
node tools/backtest/one-validate.mjs --data data/egx-div --test all --out <report.md> [--json f.json]   # ONE validation: verify,random,walkforward,sensitivity,extra,fills,regime
node tools/backtest/loss-before-target.mjs --data data/egx-div [--extra data/egx-div-extra] --out <report.md> [--json f.json]   # ONE: pre-declared pre-target exit/stop study
node tools/backtest/rd-audit.mjs --data data/egx-div [--bk <rd-breakout.mjs>] [--pb <rd-pullback.mjs>] [--out f.md] [--json f.json]   # redesign skeptic probe (post-exam, EGX100 only)
node tools/backtest/rd-selection.mjs --phase discovery|confirm --data data/egx-div [--extra data/egx-div-extra] [--out f.md]   # redesign track 1: selection gates on ONE
node tools/backtest/rd-selection.mjs --phase exam --finalist F1 --symbols-from exam --confirm-exam --data data/egx-div --extra data/egx-div-extra   # coordinator only, once
node tools/backtest/rd-pullback.mjs --data data/egx-div --measure | --discovery [--random 100] | --confirm [--extra data/egx-div-extra] | --finalist F1 --symbols-from exam|open|universe   # redesign track 2: trend pullback
node tools/backtest/rd-breakout.mjs --data data/egx-div --step measure|discovery|confirm [--extra data/egx-div-extra] [--out f.md] [--json f.json]   # redesign track 3: breakout with structure stop
node tools/backtest/rd-breakout.mjs --data data/egx-div --extra data/egx-div-extra --finalist F1 --symbols-from exam   # coordinator only: one finalist vs ONE on the EXAM stocks
node tools/backtest/r2-exits.mjs --data data/egx-div --extra data/egx-div-extra --step baseline|discovery|confirm [--out f.md] [--json f.json]   # breakout F2 round 2, exits track (A/B/C/E/F)
node tools/backtest/r2-exits.mjs --data data/egx-div --extra data/egx-div-extra --finalist X1 --symbols-from exam --confirm-exam   # coordinator only (no finalist qualified on DISCOVERY)
node tools/backtest/r2-adds.mjs --data data/egx-div --extra data/egx-div-extra --step baseline|discovery|confirm [--out f.md] [--json f.json]   # F2 round 2, track adds (D1 pyramid, D2 short-term add)
node tools/backtest/r2-adds.mjs --data data/egx-div --extra data/egx-div-extra --finalist A1 --symbols-from exam   # coordinator only: adds finalist vs F2 on the EXAM stocks
node tools/backtest/r2-recent.mjs --data data/egx-div [--out f.md] [--json f.json]   # ONE vs breakout F2 in 2025-2026: monthly table, cohorts, rolling-window percentiles, breadth (informational)
node tools/backtest/r4-exit-intel.mjs --data data/egx-div --extra data/egx-div-extra --step baseline|phase-a|phase-b|confirm|summary [--out f.md] [--json f.json]   # round 4: reversal detectors and runner exits on ONE
node tools/backtest/r5-hybrid.mjs --data data/egx-div --extra data/egx-div-extra --step baseline|discovery|streaks|confirm [--out f.md] [--json f.json]   # round 5: hybrid / full-hold runners, market invalidation, structural stop on ONE
node tools/backtest/r6-f04.mjs --data data/egx-div --extra data/egx-div-extra --step baseline|wf [--out f.md] [--json f.json] [--log f.json]   # round 6: F-04 with next-open market fills, trend switch / early exits, yearly walk-forward
node tools/backtest/r7-f04.mjs --data data/egx-div --extra data/egx-div-extra --step log|wf [--out f.md] [--json f.json]   # round 7: F-04 parameters, entry gate, circuit breaker, source drop, protection stop; walk-forward + robustness + controls
node tools/backtest/r8-f04.mjs --data data/egx-div --extra data/egx-div-extra --step log|wf [--out f.md] [--json f.json]   # round 8: F-04 with book-wide concurrency caps (unarmed / total / entry rate); walk-forward with in-window robustness + controls
node tools/backtest/r9-stocks.mjs --data data/egx-div --extra data/egx-div-extra --step sample|parity|phase-a|wf|synthetic [--out f.md] [--json f.json]   # round 9: per-stock loss autopsy (Phase A) + stock-adaptive mitigations S1-S6, walk-forward on ONE and F-04L
node tools/backtest/r10-beta.mjs --data data/egx-div --extra data/egx-div-extra --step wf|synthetic|periods|randskip [--out f.md] [--json f.json]   # round 10: skip high-beta / high-correlation stocks (to EGX30), walk-forward on ONE and F-04L
node tools/backtest/r11-sc-exit.mjs --data data/egx-div --extra data/egx-div-extra --step parity|log|wf|synthetic [--out f.md] [--json f.json]   # round 11: Smart Confluence exit ideas (lock floor, give-back, ladder, 11% stop) on ONE's entries, walk-forward
node tools/backtest/r12-one-loss.mjs --data data/egx-div --extra data/egx-div-extra --step parity|phase-a|log|wf|synthetic [--out f.md] [--json f.json]   # round 12: make ONE lose less (scale-in, downside scale-out, limit entry, book heat exit, breadth-rollover sizing), walk-forward
node tools/backtest/r13-entry-select.mjs --data data/egx-div --extra data/egx-div-extra --step parity|log|wf|synthetic [--cut YYYY-MM-DD] [--out f.md] [--json f.json]   # round 13: entry selection for ONE (Astra score skip, beta skip, no-pullback wait, pairs, matched coin controls), walk-forward
node tools/backtest/r14-regime-gate.mjs --data data/egx-div --extra data/egx-div-extra --step parity|log|wf|synthetic [--cut YYYY-MM-DD] [--out f.md] [--json f.json]   # round 14: Astra x beta regime-level gate on ONE (stock-year / stock-quarter blocks, breadth switch, hybrids, causal block / period coins), walk-forward
node tools/backtest/r15-in-trade-adds.mjs --data data/egx-div --extra data/egx-div-extra --step parity|phasea|log|wf|synthetic [--cut YYYY-MM-DD] [--models id,id] [--out f.md] [--json f.json]   # round 15: a second, independent ONE leg on a ONE trigger inside an open ONE trade (X bars, trust T, N adds), random-add controls, walk-forward
node tools/backtest/r16-slot-priority.mjs --data data/egx-div --extra data/egx-div-extra --step parity|log|wf|synthetic [--cut YYYY-MM-DD] [--out f.md] [--json f.json]   # round 16: which competing ONE signals get the free slots of an 8 / 10-slot book (ranking keys, queue windows, swap), random-score controls, walk-forward
ADJ=dividends node --experimental-websocket tools/backtest/fetch-egx.mjs data/egx-div   # all EGX30/EGX70, dividend-adjusted
ADJ=dividends TF=1W node --experimental-websocket tools/backtest/fetch-egx.mjs data/wk-div   # the same, weekly bars
```

## Files

| File | What |
|---|---|
| `ict-engine.mjs` | `runEngine(bars, config, {symbol, mintick, indexBars})` returns every closed trade. `DEFAULTS` equals the Pine input defaults; `kzAlwaysEarned` mirrors the Pine preset's killzone point (needed on weekly bars, whose times fall outside the killzones; no effect on daily). `PRESETS` has `tv-base` (daily, Long Only, costs on, Min Risk 10 ticks) and `tv-r4` (+ Runner, Trailing Tier Major, Trail From Entry), and `egx-daily` (tv-r4 + Stop on Close Only, the Pine `Preset: EGX Daily`). Off-by-default exit keys `hardStopR` and `timeStopBars` exist for the 2026-11-21 test only; both failed and are not in Pine. The 2026-11-28 keys `bankLegs`, `scoreRunnerMin`, `tpAtrMult`, `trailBufferMult`, `runnerAtrTrail`, `invalidationAfterTp`, `beAtR`, `lockRungs`, `lockSlipPct` and `lockTicketBars` (re-buy after a lock exit) are research-only, off by default, and not in Pine; with them off every trade is unchanged (hash-checked). |
| `run.mjs` | CLI: config over a symbol list, per-symbol n / wins (net R > 0) / total R, optional `--out` CSV + JSON (one row per trade). `--cut DATE` and `--max-bars N` truncate history. |
| `scan-egx.mjs` | Daily scanner and forward log for the EGX Daily preset: refreshes dividend-adjusted bars for every EGX30/EGX70 stock, lists new entries, closes and open trades (with the current stop and next target), writes `forward/latest.md` and appends to `forward/egx-daily-log.json`. See `forward/README.md`. A thin CLI over `scan-core.mjs`. |
| `scan-core.mjs` | The scanner's logic, shared with the dashboard (`tools/dashboard`): `runUniverse`, `updateLog`, `renderLatest`, `forwardRecord`, and the closed-session guard (`isBarFinished`, `dropUnfinished`, `trimUnfinishedCsvs`: a bar dated today counts as finished only from 15:00 Cairo). Tests: `node --test tools/backtest/scan-core.test.mjs`. |
| `weekly-tests.mjs` | The 2026-11-23 weekly search (`--stage 1` exits, `--stage 2 --base JSON` swing lookbacks, `--final JSON`) on `data/wk-div`, by the protocol in `docs/superpowers/plans/2026-11-23-egx-weekly-preset.md`. Result: no weekly preset; EGX Daily is the best tested on weekly. |
| `standard-report.mjs` | EGX Daily (PB + TR, as the scanner trades) and 23 previously tested settings in the 10-column layout of the Smart Confluence backtest standard (github.com/AhmedElmasry700/smart-indicator, `docs/BACKTEST_STANDARD.md`): Total Trades, Win Rate, Profit Factor, Avg Return, Total Win, Total Loss, Net Profit, Losing Streak, Max Drawdown, before → after with 🟢/🔴, plus hold-out (last 12 months) and a symbol bootstrap. Each trade is a % of entry (gross scale-out move minus 0.15% commission per side), summed, not compounded. The % view assumes a full position whatever the stop distance, so it rewards wider stops; read it next to R. Trades held across an unadjusted share restructuring in the data (`jumpDays`: a one-day close move beyond x1.45 / x0.6; 67 in 44 stocks, e.g. ASPI x75 on 2021-10-11) are left out: TradingView shows the same bars, but those trades are not real. |
| `sof-vs-ict-report.mjs` | The same table for Session Order Flow against ICT `current`, both on the same bars: the liquidity-run model (`research/sim.mjs`, family `F8 F4 pool ema200 trail8`, the Pine default) and the sweep-reversal model (`sof-engine.mjs`), each both sides and long only, plus a risk view (stop % of entry, bars held, gross R), since-2016 and hold-out columns, and the trades removed by the data clean-up. Report of 2026-11-26: `docs/backtests/2026-11-26-sof-vs-ict-standard-table.md`. |
| `table-html.mjs` | Renders the before → after table of either report as a styled HTML page (the friend's screenshot layout); open it in a browser and screenshot the card. The PNGs in `docs/backtests/` were made this way. |
| `one-scan.mjs` | The one-position model's forward scan (forward test from 2026-11-29, see `forward/README.md`): `runOneUniverse`, the append-only `updateOneLog`, `oneRecord` and `renderOneLatest`, called by `scan-egx.mjs` and the dashboard after the ICT scan. Tests: `node --test tools/backtest/one-scan.test.mjs`. |
| `one-parity.mjs` | Pine vs Node for the one-position model: reads the `ONE,` lines of a *Log Closed Trades* export (`parseOneLog`) and diffs them with `runBo(..., { live: true })` on the same bars (`diffOne`): `node tools/backtest/one-parity.mjs --data data/egx-div --symbol COMI --log <csv>`. |
| `bo-model.mjs` | `runBo(sym, bars, cfg, { indexBars, ictOpens, live })`: the breakout model and the one-position model it grew into. Entry `mode` `BO` (first close above the prior 120-day high), `PB`, `TR`, `BO|PB`, `BO|PB|TR` (first come, one position), `BO+conf`, `conf2`; exit = bank `bank` at `tAtr` x ATR, the rest on `trail` (sma20 / sma50 / chand3), stop = close <= entry - `sAtr` x ATR, `maxBars` cap; plus the BO v2 options (regime, squeeze, rs, obv, trsi, pyramid ...). `live: true` scans to the last bar and returns the open position as `rows.openPos`. |
| `loss-autopsy.mjs` | The 2026-11-28 loss breakdown of EGX Daily (`docs/backtests/2026-11-28-ict-loss-autopsy.md`, `--csv` one row per losing trade): where the loss comes from, what the price did after each stop (with a random-day control), winners by hold time. |
| `win-loss-search.mjs` | The 2026-11-28 search for bigger winners vs losers (`docs/superpowers/plans/2026-11-28-ict-win-loss-search.md`); its finalist (no partials) was rejected by the user because the win rate fell. Also `loadEgx100`, `loadFinal` (the 60 stocks outside EGX100), `rowsOf` and `m`, reused by the later scripts. |
| `breakout-oneshot.mjs` | The one-shot out-of-sample test of the breakout model (`2026-11-28-breakout-model-test.md`), kept exactly as run (`--verify` reproduces the research). |
| `one-validate.mjs` | The pre-declared validation of the one-position model (`docs/backtests/2026-12-11-one-validation.md`): `--test verify` (its simulator `simOne` against `runBo(ONE_CFG)`, trade for trade), `random` (random entries with the same exits and per-stock density, `--seeds`), `walkforward` (anchored yearly, 2010-2026, pick = best PF with WR >= 60% and n >= 100 on trades closed before the year), `sensitivity` (81-combo grid: target ATR x stop ATR x SMA exit x BO lookback), `extra` (liquid stocks of `data/egx-div-extra`, `--extra`), `fills` (slippage, stricter target fill, next-open entry), `regime` (per year, EGX30 vs SMA200, Monte Carlo `--shuffles`, top-5% removal, loss autopsy); comma-separate or `all`; `--params tAtr,sAtr,sma,look`. Research only: the model is not changed. Tests: `node --test tools/backtest/one-validate.test.mjs`. |
| `loss-before-target.mjs` | The pre-declared "loss before target" study of ONE (`docs/backtests/2026-12-11-one-loss-before-target.md`): five families of pre-target exits/stops (SMA exit, structure stop, progress exit, breakeven, fixed stop), picked on EGX100 pre-2020 and judged on EGX100 2020+ and the liquid extra stocks (point-in-time liquidity filter). Its simulator is `simOne` plus one hook per family; with no variant it matches `simOne` (= `runBo(ONE_CFG)`) trade for trade. Research only. Tests: `node --test tools/backtest/loss-before-target.test.mjs`. |
| `rd-audit.mjs` | Skeptic probe for the EGX redesign program (`docs/backtests/2026-12-11-egx-redesign-review.md`). It imports the breakout and pullback track simulators (from `./` or the track worktrees) and re-implements breakout F2 and pullback F1/F2 with next-open entry, per-side slippage and same-bar ambiguity counters. A parity check proves the copies match the tracks trade for trade. It then reports fill sensitivity, per-year tables, R totals and a 1%-risk / 10-slot equity simulation against ONE. Loads EGX100 only, never the extra or EXAM stocks. Post-exam, informational. |
| `rd-selection.mjs` | EGX redesign track 1 (`docs/backtests/2026-12-11-rd-selection.md`): ONE's trades exactly (`simSel` = `simOne` + a gate at the signal close), with causal selection filters (UNIVERSE breadth, relative strength, shadow-ONE loss cluster / equity, volatility, signal type). `--phase discovery` logs every variant and picks the finalists; `confirm` runs CONFIRM-1/2 once; `exam` runs one finalist on a symbol list (coordinator only). Research only. Tests: `node --test tools/backtest/rd-selection.test.mjs`. |
| `rd-pullback.mjs` | EGX redesign track 2 (`docs/backtests/2026-12-11-rd-pullback.md`, protocol `2026-12-11-egx-redesign-protocol.md`): a trend-pullback trade with a stop under the measured pullback low. `--measure` (pullback depth/duration/hold rate on DISCOVERY bars), `--discovery` (the logged variants, DISCOVERY trades only; `--random N` random-entry control), `--confirm` (finalists F1/F2 vs ONE on CONFIRM-1 and CONFIRM-2, pass gate), `--finalist F1 --symbols-from exam\|open\|universe` or `--symbols A,B` (EXAM entry point for the coordinator; `--period all\|discovery\|confirm1`, `--json`). Loads only the OPEN extras unless `--symbols-from exam`. Research only. Tests: `node --test tools/backtest/rd-pullback.test.mjs`. |
| `bo-v2-search.mjs`, `one-trade-search.mjs` | The BO v2 and one-trade searches (`2026-11-28-bo-v2-search.md`, `2026-11-28-one-trade-model-search.md`). |
| `profit-locks.mjs` | The Smart Confluence profit locks and re-buy on ICT, in that repo's table layout (`docs/backtests/2026-11-28-ict-profit-locks.md`). |
| `rd-breakout.mjs` | EGX redesign program, track 3 (`docs/backtests/2026-12-11-rd-breakout.md`): breakout-base statistics (`--step measure`), the DISCOVERY variant log with finalists and a random-entry control (`--step discovery`), the single CONFIRM-1/2 run against ONE with the protocol gate (`--step confirm`), and `--finalist F1|F2 --symbols-from exam|open` or `--symbols A,B --dir <csv dir>` to run one finalist against ONE on any list (point-in-time liquid trades). The discovery/confirm steps never load the EXAM stocks. Research only. Tests: `node --test tools/backtest/rd-breakout.test.mjs`. |
| `r2-exits.mjs` | Breakout F2 round 2, track "exits" (`docs/backtests/2026-12-11-r2-exits.md`, protocol `2026-12-11-f2-round2-protocol.md`): `simR` = F2 plus a wider runner trail (SMA30/50, chandelier, swing low), a longer cap, a second partial, a profit-lock stair and re-entry after a break-even exit, with base fills or real fills (next open + EGX slippage). `--step baseline` (F2 reproduction and parity with `runBk`), `--step discovery` (variant log, gate vs F2, finalist rule), `--step confirm`, and `--finalist X --symbols-from exam --confirm-exam` (coordinator). All sets point-in-time liquid; never loads EXAM except with `--confirm-exam`. Tests: `node --test tools/backtest/r2-exits.test.mjs`. |
| `r2-adds.mjs` | Breakout F2 round 2, track "adds" (`docs/backtests/2026-12-11-r2-adds.md`, protocol `2026-12-11-f2-round2-protocol.md`). The F2 core is unchanged (base fills equal `runBk` trade for trade). D1 pyramid and D2 short-term add-on units are added as their own rows tagged `add`, with base or realistic fills (next open + slippage). Reports core / adds / combined, a 1%-risk / 10-slot / 1× gross sized sim where each add is its own position, and the worst core+add loss per stock episode. `--step baseline\|discovery\|confirm`; `--finalist A1\|A2 --symbols-from exam\|open` or `--symbols A,B` for the coordinator. Never loads EXAM stocks otherwise. Research only. Tests: `node --test tools/backtest/r2-adds.test.mjs`. |
| `r4-exit-intel.mjs` | Round 4 "exit intelligence" on One Position (`docs/backtests/2026-12-11-r4-exit-intel.md`, protocol `2026-12-11-r4-exit-intel-protocol.md`). It keeps ONE's entry and 3-ATR stop and changes only the exit. `detSeries` computes 10 causal reversal detectors: swing-low break, ICT CHoCH, 10/20-bar low, chandelier, SMA20/50, weekly SMA10, high-volume down day, failed continuation. `simX` is ONE (identical trade for trade under base and real fills) with a partial option (⅓ at +3 ATR, ¼ at +5 ATR, none), a detector runner exit, an optional +3R → +1R lock and a 120-bar or no cap. Steps: `--step baseline\|phase-a\|phase-b\|confirm\|summary`, plus `--finalist X --symbols-from exam --confirm-exam` (coordinator). Phase A ranks detectors by the "−10% first" rate in the 60 bars after firing against a random-day control. CONFIRM-2 is point-in-time liquid. EXAM stocks are never loaded except with `--confirm-exam`. Result: no finalist; CONFIRM was not run. Tests: `node --test tools/backtest/r4-exit-intel.test.mjs`. |
| `r5-hybrid.mjs` | Round 5 on One Position (`docs/backtests/2026-12-11-r5-hybrid.md`, protocol `2026-12-11-r5-hybrid-protocol.md`). It keeps ONE's entries. `simH` is ONE (identical trade for trade under base and real fills) with three families: H1 (⅓ at +3 ATR, ⅔ runner), H2 (⅓ at +3 ATR, ⅓ on SMA20, ⅓ runner) and F (no partial, ± a +3R → +1R lock). It also offers a structural initial stop (S): the last 3/3 swing low − 0.25 ATR, clipped to [1.5, 3] ATR. The runners exit on stock invalidation (low20, ICT CHoCH) or market invalidation: EGX30 below its SMA50, or EGX100 breadth above SMA50 under 35%. DISCOVERY is cut by close date. Exit quality is scored against the same stock in the same month. Steps: `--step baseline\|discovery\|streaks\|confirm`, plus `--finalist X --symbols-from exam --confirm-exam` (coordinator). EXAM stocks are never loaded except with `--confirm-exam`. Result: all 25 variants FAIL on DISCOVERY; no finalist, and CONFIRM was not run. Tests: `node --test tools/backtest/r5-hybrid.test.mjs`. |
| `r6-f04.mjs` | Round 6, "enhance F-04" (`docs/backtests/2026-12-12-r6-f04.md`, protocol `2026-12-12-r6-f04-protocol.md`). `simR6` reproduces ONE trade for trade, and reproduces round 5's `simH` under same-close fills. It adds: market-state exits filled at the next open (`r6`, the gate) or every exit at the next open (`r6all`); a trend state (EGX30 > SMA50 and breadth ≥ X); family T (F-04 in trend, H2 otherwise, static or dynamic); family E (early breakdown exit in the first N bars while out of trend); and C. A yearly walk-forward picks a variant each year from trades closed before that year. EGX100 + the 96 OPEN extras, 2008–2026. Steps: `--step baseline\|wf`; EXAM only with `--exam --confirm-exam` (coordinator). Result: FAIL on gate item 2 (sized DD 2.5 pts deeper, streak 19 vs 16 + 2); growth and the other loss lines beat ONE. Tests: `node --test tools/backtest/r6-f04.test.mjs`. |
| `r7-f04.mjs` | Round 7, "F-04: streak, total loss, total wins" (`docs/backtests/2026-12-12-r7-f04.md`, protocol `2026-12-12-r7-f04-protocol.md`). `runBook` simulates the whole combined book (EGX100 + 96 OPEN liquid extras) in date order, so book-level rules can act; with every knob at default it equals round 6's F-04L trade for trade. Families: P (stop, arm level, breadth-exit level, first exit bar), G (breadth / EGX30 entry gate), K (circuit breaker after N losers or a stop cluster, counting only exits known at the signal close, acting at the next open), S (drop one entry source), B (raise the stop once +1.5 / +2 ATR is reached), C (family bests combined). Yearly walk-forward with the protocol's selection rule, robustness re-scoring, a random-entry control in the record's stock-years, and equal-count top-trade removal. Steps: `--step log\|wf`; EXAM only with `--exam --confirm-exam` (coordinator). Result: FAIL (streak 17 vs 16; random entries beat PICK on sized CAGR). Tests: `node --test tools/backtest/r7-f04.test.mjs`. |
| `r8-f04.mjs` | Round 8, "F-04 with a book-wide concurrency cap" (`docs/backtests/2026-12-12-r8-f04.md`, protocol `2026-12-12-r8-f04-protocol.md`). `bookWalk` walks every signal of the combined book (EGX100 + 96 OPEN liquid extras) date by date: exits and arming first, then the day's signals ranked by 20-day average traded value (or a seeded random order, the tie-break check) and taken while the cap allows; capped-out signals are dropped. Caps: U (open positions not yet armed at +3 ATR), T (open positions), N (entries per W breadth-calendar bars), on F-04L and F-04B30 (breadth exit < 30%). With every cap off it equals round 7's `runBook` (F-04L and P05) trade for trade. Yearly walk-forward with robustness inside each training window (neighbours must beat the uncapped base on training sized CAGR), the record as one executed book with the year's rule in force, exit-order streak, a capped random-entry control, equal-count removal, and a cluster table of taken / skipped entries. Steps: `--step log\|wf`; EXAM only with `--exam --confirm-exam` (coordinator). Result: FAIL (loss per trade, sized DD, net per trade, net w/o top 5%, both controls and whole-record robustness all miss). Tests: `node --test tools/backtest/r8-f04.test.mjs`. |
| `r9-stocks.mjs` | Round 9, "why good EGX stocks trade badly" (`docs/backtests/2026-12-13-r9-phase-a.md`, `2026-12-13-r9-results.md`, protocol `2026-12-13-r9-stock-failures-protocol.md`). One per-stock simulator for both bases: `exitOne` mirrors round 6's ONE and `exitR7` gives F-04L; with no knob set, both equal rounds 6–8 trade for trade on the real data. Phase A: per-stock tables (EGX30, a seeded 25-stock EGX70 sample, the named six), a mechanical loss taxonomy (market drop, gap-through, ran-then-reversed, stopped-then-recovered, slow bleed, failed immediately), and causal rhythm features (ATR%, trend pullback depth, breakout follow-through, variance ratio, gap share, traded value, beta). Phase B families: S1 pullback-scaled stop, S2/S3 follow-through filters, S4 gap stop, S5 re-entry, S6 combination. Yearly walk-forward per base with in-window robustness, shuffle-mean sizing, EGX30 / EGX70 split and named-stock checks, a same-stock random-entry control, equal-count removal, and a synthetic shuffled-bars sanity step. EXAM only with `--exam --confirm-exam` (coordinator). Result: FAIL on both bases. Losses are mostly market-wide drops on high-beta names, not stop room or gaps. Tests: `node --test tools/backtest/r9-stocks.test.mjs`. |
| `r10-beta.mjs` | Round 10, "stock-level market sensitivity" (`docs/backtests/2026-12-13-r10-results.md`, protocol `2026-12-13-r10-protocol.md`). Skips a signal when the stock's 250-day beta (B1) or correlation (B2) to EGX30 is at or above the q-th percentile of the previous year's cross-section (q = 70 / 80 / 90), on ONE and F-04L. It reuses `r9-stocks.mjs` through an entry hook, with the same selection, gate and controls. Information-only steps: `periods` (fixed variants split before and after 2020) and `randskip` (a random 20% stock-year skip band). Result: FAIL on both bases. Hindsight lead: F-04L + B1-80 improves per-trade lines, streak and sized CAGR/DD in both periods and beats the random-skip band, but the walk-forward did not pick it. Tests: `node --test tools/backtest/r10-beta.test.mjs`. |
| `r11-sc-exit.mjs` | Round 11, "Smart Confluence's exit ideas on ONE's entries" (`docs/backtests/2026-12-13-r11-results.md`, `-r11-log.md`, `-r11-wf.md`, protocol `2026-12-13-r11-sc-exit-protocol.md`). One exit engine with knobs: ONE's ⅓ partial or none; SMA20 runner, none, or SMA20 until +t% then give-back; lock rungs in % (after costs) or ATR, optionally only while EGX30 is up ≤ 5% in 20 bars (that exit fills at the next open); SC give-back G(t, g, k ATR); ladder floor (+20% once +50%); a stop raise after the partial; 3-ATR or 11% stop; cap 120 or none. At ONE's setting it equals round 6's ONE trade for trade on the real data. Families T (literal SC), L, P, H, K, C (40 slots). Yearly walk-forward with in-window robustness and shuffle-mean sizing; controls: stock-year random entries, equal-count removal, double costs; plateau and synthetic steps. EXAM only with `--exam --confirm-exam` (coordinator). Result: FAIL. 18 of 19 years fall back to ONE. The literal SC exit lifts the sized book through scratch wins (median win +2.5%) and long holds, with WR 52% and an entry streak of 33. Tests: `node --test tools/backtest/r11-sc-exit.test.mjs`. |
| `r12-one-loss.mjs` | Round 12, "make ONE lose less" (`docs/backtests/2026-12-13-r12-results.md`, `-r12-phase-a.md`, `-r12-log.md`, `-r12-wf.md`, protocol `2026-12-13-r12-one-loss-protocol.md`). ONE's stop, target and runner are fixed; the engine changes how much is at risk and at what price. Trades are sets of entry legs, priced on the full intended position with per-leg slippage and commission. Families: A scale-in (½ or ⅔ starter, add on a close ≥ entry + 1/1.5 ATR or above the signal-bar high, ≤ 20 bars); B downside scale-out (⅓ or ½ at entry − 1.5/2 ATR); C limit pullback entry (signal close − 0.25/0.5/1 ATR for 3 or 5 bars; miss or buy late); D book heat exit (≥ k unarmed positions under entry − 1.5 ATR and EGX30 down ≥ 3/5% in 5 bars → unarmed exit at the next open, solved by fixed-point iteration over the fire dates); E half size after a breadth rollover; C2 combinations (35 slots). `eqSim12` is the sized sim with leg weights (equal to eqSim at weight 1). At ONE's setting it equals round 6's ONE trade for trade on the real data. Steps: parity, Phase A pricing tables, whole-record log, yearly walk-forward with in-window robustness (2008 forced to ONE), controls, synthetic. EXAM only with `--exam --confirm-exam` (coordinator). Result: FAIL. 19 of 19 years fall back to ONE: A, B, C and D all lower WR, and E lowers the median win. Tests: `node --test tools/backtest/r12-one-loss.test.mjs`. |
| `r13-entry-select.mjs` | Round 13, "entry selection for ONE" (`docs/backtests/2026-12-14-r13-results.md`, `-r13-log.md`, `-r13-wf.md`, protocol `2026-12-14-r13-entry-select-protocol.md`). It re-runs ONE's per-stock busy logic with an entry filter. A skipped signal leaves the stock free, so later signals substitute. S = skip if the Astra long score (imported `astraSeries` from `research/astra/astra-check.mjs`) < 60–80; B = skip if 250-day beta to EGX30 ≥ the prior-year 70/80/90th percentile (r10 `betaAt` / `cuts10`); W = wait 3/5 bars, enter at the next open only if no low ≤ signal close − 0.5/1 ATR, with ONE's exits from the fill; X = 12 pairs (24 slots in all). Matched coin controls replace each test by a coin with the variant's per-stock-year pass share (a stock-year hindsight bound). `--cut` truncates all data for the truncation test. At the base setting it equals round 6's ONE trade for trade, and the Astra score matches astra-check re-run on the same data. Steps: parity, whole-record log with controls, yearly walk-forward with in-window robustness (2008 forced to ONE), synthetic. EXAM only with `--exam --confirm-exam` (coordinator). Result: FAIL. Picks: ONE in 2008–17, B80 in 2018, S60 in 2019–26. Sized CAGR is a tie; loss per trade, WR, entry streak and DD are worse; the record loses to its coin control. Tests: `node --test tools/backtest/r13-entry-select.test.mjs`. |
| `r14-regime-gate.mjs` | Round 14, "Astra × beta as a regime-level gate on ONE" (`docs/backtests/2026-12-14-r14-results.md`, `-r14-log.md`, `-r14-wf.md`, protocol `2026-12-14-r14-regime-gate-protocol.md`). It re-runs ONE's per-stock busy logic with a regime gate. A blocked signal leaves the stock free. K = block a stock-year (1 Jan) and Q = block a stock-quarter when its 250-day beta to EGX30 is ≥ the cross-sectional 70/80th percentile, and/or its mean Astra score over the prior 250 bars is ≤ the 20/30th percentile. Features use bars before the block start only. M = apply round 13's S80+B80 filter only while Astra breadth (share of EGX100 with score ≥ 80, prior close) is below / at or above 30/40/50%. H = per-window best K or Q + best M. R = round-13 per-signal reference rows. Controls: a pooled causal block coin (same pooled share, one draw per stock-period) and a period coin (shuffled on/off runs). Streaks are also reported as the mean of 20 shuffled tie orders. At the base setting it equals round 6's ONE trade for trade. Steps: parity, log, yearly walk-forward (2008 forced to ONE; trades ≥ 40% of ONE; neighbours), synthetic; `--cut` for truncation. EXAM only with `--exam --confirm-exam` (coordinator). Result: FAIL. Picks: ONE in 2008–14, Q-B80 in 2015–22 and 2024, Q-S30 in 2023 and 2025–26. WR, streaks and loss/trade are better, but the avg loser is worse, sized DD is deeper and CAGR is a tie that disappears without the top 5% of trades. The declared breadth levels sit above Astra breadth's whole range (median 3.8%), so M collapsed to S80+B80 (M<) or ONE (M≥). Tests: `node --test tools/backtest/r14-regime-gate.test.mjs`. |
| `r15-in-trade-adds.mjs` | Round 15, "a second position inside an open ONE trade" (`docs/backtests/2026-12-16-r15-results.md`, `-r15-phase-a.md`, `-r15-log.md`, `-r15-wf.md`, protocol `2026-12-16-r15-in-trade-adds-protocol.md`). While a ONE base is open, a new ONE trigger (r9 `signalAt`) ≥ X bars (5/10/20) after the base signal opens an independent ONE leg (own fill, ATR, 3-ATR stop, ⅓ at +3 ATR, SMA20 runner, 120-bar cap). Conditions: fewer than N (1/2) adds open, and trust T holds on the trigger bar: T0 none, T1 base armed, T2 close ≥ base entry + 1 ATR, T3 Astra ≥ 70, T4 add stop ≥ base entry. That gives 30 slots. A new base waits until every leg is closed. Each leg takes a sized-sim slot at 1% risk. Views: base legs (vs ONE, displaced trades counted), add legs, combined. Phase A describes every trigger inside an open ONE trade. The random-add control puts coin adds on state-matched non-trigger bars, at each stock's real add rate. `canon` restores engine order before tie-order shuffles, so identical records give identical numbers. At the base setting it equals round 6's ONE trade for trade. Steps: parity, phasea, log, yearly walk-forward (2008 forced to ONE; neighbours), synthetic; `--cut` for truncation. EXAM only with `--exam --confirm-exam` (coordinator). Result: FAIL. No slot qualified in any of the 19 windows, so the record = ONE. Adds lift summed net (+17% to +72%) but lower the sized CAGR in all 30 slots: the 10-slot book already skips about 75% of ONE's trades, so adds displace trades rather than add capacity. Add losers are also wider (avg loser worse). Diagnostic: `research/r15-slot-diag.mjs`. Tests: `node --test tools/backtest/r15-in-trade-adds.test.mjs`. |
| `r16-slot-priority.mjs` | Round 16, "which ONE signals get the free slots" (`docs/backtests/2026-12-16-r16-results.md`, `-r16-log.md`, `-r16-wf.md`, protocol `2026-12-16-r16-slot-priority-protocol.md`). `book16` is the r12 `eqSim12` sized sim made explicit day by day: 1% risk on the 3-ATR stop, 8 (primary) or 10 slots, 1×. Signals, exits and fills are ONE's; only the book's choice changes. Same-day candidates are ranked by a key, then the tie order: K1 signal type (order learned per window), K2 Astra, K3 beta (rolling series = `features.beta`), K4 distance below the 52-week high, K5 stop %, K6 60-day median traded value, KC cross-sectional composite of K2–K5. Queue W0/W3/W5: an unfilled signal waits up to W bars and is bought at the next open after a slot frees, managed as ONE from that fill; it is dropped once the close runs more than 1 ATR above the signal close. Swap S10/S20/S40 (KC, W0): when the book is full, a KC top-third signal replaces the weakest position that has been under water ≥ H bars. That gives 24 variants. Baselines: B-RND (random same-day order; equals `eqSim12` per tie order, asserted) and B-FAM (EGX30 first, then traded value). Random-score controls use the same mechanics. Training windows are the 2001-start book's own path; 2008 is forced to B-RND. Steps: parity, log, wf, synthetic; `--cut` for truncation. EXAM only with `--exam --confirm-exam` (coordinator). Result: FAIL. B-RND in 18 of 19 years; the only pick, S40 in 2020, lost, so every gate item fails. In hindsight, K2-W0, KC-W0 and S40 lift CAGR; queues hurt every key; B-FAM is not better than random order. Tests: `node --test tools/backtest/r16-slot-priority.test.mjs`. |
| `combo-report.mjs` | The standard 10-column table of ICT vs the three signals with the breakout exit (`docs/backtests/2026-11-28-three-signals-standard-table.md`). |
| `exit-tests.mjs` | Backup-stop and time-stop grids against `egx-daily`, with the pass rules of `docs/superpowers/plans/2026-11-21-egx-daily-exit-tests.md`. |
| `validate.mjs` | Acceptance test against `docs/superpowers/plans/2026-11-02-egx-trust-raw-results.tsv`. |
| `compare-log.mjs` | Trade-by-trade diff against a Pine `Log Closed Trades` export (daily, keyed on the open date). |
| `pine-log.mjs` | Shared by `compare-log.mjs` and `tools/thndrx/parity.mjs`: parses the Pine `TRADE,...` log lines, formats times as Pine does in Africa/Cairo, and diffs port against TradingView trades. Tests: `node --test tools/backtest/pine-log.test.mjs`. |
| `data.mjs`, `debug-bar.mjs` | CSV loading, state dump. |
| `fetch-egx.mjs` | Data download (separate tool; see the adjustment note below). |

## What is ported

Everything that decides a trade, in the Pine global-scope order: RSI/MA/ATR/MACD/Stochastic/volume/Ichimoku series with
Pine's seeding and na rules, two-tier swings (`ta.pivothigh/low`, EQH/EQL, max swings), the BOS/CHoCH state machine, the
range test, FVG and OB creation/mitigation/caps (FVG wins a touch tie over OB), Require Confirmation (pending touch), the
killzone point (session test at the bar open, in `America/New_York`), the 7-point score, grade and gate, Min Risk (ATR and
ticks), `selectTargets` (liquidity tie-break, R fill), the pullback entry, the structural trailing stop (Internal/Major),
Trail From Entry, Stop on Close Only, Runner, CHoCH invalidation, the trailing-stop (chandelier) entry model (off by
default), Long Trades Only, Require Index Trend (EGX30 / EGX70 with the EGX30 fallback), Require Anchored VWAP, Require
Displacement, Apply Costs, and `recordResult` (scale-out in thirds, `blendedResultR - costR`, Tuning/Test/Straddle by entry
time against Test Start). Every record has the `logTrade()` fields plus `openIdx` / `closeIdx` (bar indices), `grossR`
and `costR`.

Not ported here: the HTF bias computation itself (Require HTF Bias reads a per-bar `opts.htfBias` Int8Array of 1 / -1 / 0 plus
`opts.htfActive`; without them the filter is off, which is what Pine does on 1D with the default Bias Timeframe; the ThndrX
overlay computes the bias from the chart bars in `tools/thndrx/htf.mjs`), all drawing, panels and alerts, and the
watch-zone ATR (display only). Only closed trades are returned, as the Pine panel
counts them; `result.openTrades` holds a still-open one.

Render state (for the ThndrX overlay, `tools/thndrx`; observation only, no effect on trades): the result also carries
`series` (per-bar ma, rsi, structAtr, spanA/B, killzoneActive, trailLong/Short/Dir, avwapLow/High, longSetup/shortSetup),
`events` (every BOS/CHoCH per tier), `opens` (every trade opened, PB or TR) and `final` (swings, structure state,
zones with their `left` edge, live trades, and `final.gate`: the Pine gate row for the last bar, side, score/of, first
unmet reason and the Mom/Part/Ichi marks). Trades carry `liq1..3`. The `killzoneAlwaysEarned` option (on in `egx-daily`,
Pine `egxPreset`) counts the killzone point as earned on every bar. Tests: `node --test tools/backtest/ict-engine.test.mjs`.

## Two things the validation taught

1. **`ta.pivothigh/low` ties.** TradingView treats a bar as a pivot when no bar to its *left* is strictly beyond it and
   every bar to its *right* is strictly below it (of two equal highs the later one is the pivot). This is the config
   `pivotTies: 'strictRight'` (the default). The other three tie rules each fail the VLMRA trade log; this one
   reproduces all 36 logged trades field for field.
2. **The data must be dividend-adjusted.** The TradingView charts the reference numbers came from show prices adjusted for
   splits **and dividends** (VLMRA 2021-12-23 close is 12.5087 in the Pine log, 17.9434 in the splits-only feed). The Min
   Risk (ticks) floor and the commission-in-R term depend on the price level, so on splits-only history the port takes
   many more early trades (EAST 54 vs TradingView's 30 before 2024). `data/egx/` as downloaded is splits-only; the
   validation used `data/egx-div/`, fetched with the same websocket request but `adjustment: "dividends"`. FWRY (listed
   2019, no meaningful dividend adjustment) matches on either feed.

## Validation against TradingView (acceptance test)

Reference: per-chart n / wins / net R that the Pine script itself reported on TradingView (daily, Long Trades Only, Apply
Costs, Min Risk 10 ticks; `r4` = Runner + Trailing Tier Major + Trail From Entry). `tune` rows count only trades entered
and closed before 2024-01-01 (the Pine "Tuning" column); batch rows are Tuning + Test (Straddle trades are in neither).
Dividend-adjusted data, history cut at 2026-11-04, full history (no bar limit).

| Chart | Set | Base TV n/w/R | Base port n/w/R | r4 TV n/w/R | r4 port n/w/R |
|---|---|---|---|---|---|
| COMI | tune | 59 / 26 / 12.60 | 59 / 26 / 12.60 | 44 / 18 / 20.99 | 44 / 18 / 20.99 |
| ETEL | tune | 47 / 22 / 11.13 | 47 / 22 / 11.13 | 34 / 17 / 10.36 | 34 / 17 / 10.36 |
| EAST | tune | 30 / 10 / -7.22 | 30 / 10 / -7.22 | 16 / 3 / 0.56 | 16 / 3 / 0.57 |
| FWRY | tune | 14 / 8 / 9.99 | 14 / 8 / 9.99 | 9 / 4 / 16.26 | 9 / 4 / 16.26 |
| HRHO | tune | 48 / 20 / 5.07 | 48 / 20 / 5.07 | 38 / 13 / 8.78 | 38 / 13 / 8.78 |
| ORWE | tune | 32 / 12 / -3.64 | 32 / 12 / -3.64 | 25 / 4 / -0.86 | 25 / 4 / -0.86 |
| MASR | tune | 28 / 13 / -1.93 | 28 / 13 / -1.93 | 21 / 8 / -3.50 | 21 / 8 / -3.50 |
| ELEC | tune | 0 / 0 / 0.00 | 0 / 0 / 0.00 | 0 / 0 / 0.00 | 0 / 0 / 0.00 |
| EGCH | tune | 47 / 21 / 4.37 | 47 / 21 / 4.37 | 40 / 15 / 5.57 | 40 / 15 / 5.57 |
| MCQE | D | 82 / 33 / -4.13 | 82 / 33 / -4.12 | - | - |
| GBCO | D | 46 / 18 / 6.14 | 46 / 18 / 6.14 | - | - |
| DAPH | E | 72 / 25 / -1.25 | 72 / 25 / -1.25 | 52 / 18 / 17.76 | 52 / 18 / 17.76 |
| CNFN | F | 18 / 2 / -13.77 | 18 / 2 / -13.76 | 16 / 2 / -9.08 | 16 / 2 / -9.08 |
| ELSH | F | 42 / 20 / 13.27 | 42 / 20 / 13.27 | 30 / 13 / 27.48 | 30 / 13 / 27.48 |

Pooled (TradingView vs port): `ict base` 11 charts 433 / 183 / +32.38 vs 433 / 183 / +32.37; `runner base` 12 charts
437 / 179 / +28.62 vs 437 / 179 / +28.62; `runner r4` 12 charts 325 / 115 / +94.32 vs 325 / 115 / +94.32.

The same 14 charts also carry TSV reads for Require Confirmation, Require Index Trend, both, and runner configs r1, r2,
r3. All **91 chart-config reads match exactly on n and wins and to within 0.01R**. The Require Index Trend rows include
EGX70 names (ORWE), which exercises the EGX30 fallback.

Trade-level check: the user's VLMRA 1D Pine log (Score: Killzone off, Stop on Close Only, Require Confirmation, trailing
model on, shorts on; 36 trades, both models) is reproduced field for field: dates, grade, score, zone, entry, stop, TP1-3,
TP hit, reason, exit, R, MFE, MAE, bars, risk in ATR, the 7 flags and the period column.

History length: truncating to the last 5000 bars changes the early trades and breaks the match on most charts; the
full-history run and a 10000-bar cap (which is also full history) match identically. So the TradingView chart these
numbers came from held the whole history. Cutting at 2026-11-03, 2026-11-04 or not at all gives the same numbers on these
charts (no trade closed between 2026-11-04 and 2026-11-19 on any of them).

Not re-run: the other 41 TSV charts (the remaining tune charts and batches D, E, F). They need `data/egx-div/` for those
symbols. `fetch-egx.mjs` only requests `adjustment: "splits"`; making the adjustment a parameter (`'dividends'`) and
running it into `data/egx-div` is all that is missing, then
`node tools/backtest/validate.mjs --data data/egx-div --combos base,r4,conf,idx,both,r1,r2,r3`.

## EGX100 failure-analysis options (all off by default)

Added for `docs/superpowers/plans/2026-11-20-egx100-failure-analysis.md`. With the defaults the engine output is unchanged
(`validate.mjs --data data/egx-div`: 91/91 chart-config reads still match; trade-by-trade identical to the engine without these hooks
over 82 symbols x 4 configs). The engine decides on the **close of the signal bar** (`openDate`/`openIdx` = that bar, entry = its close); every
option below uses data through that bar only.

| Option | Meaning |
|---|---|
| `stopExtraAtr` (S1) | initial stop widened by k x ATR(14) |
| `stopSwingTier` (S2) | `'Internal'`/`'Major'`: stop = min(zone stop, newest confirmed swing low - buffer x ATR); never tighter |
| `stopOnCloseOnly` (S3) | the existing Pine input |
| `phantomGuard` (S4) | on a bar with open within 1 tick of prev close and low (high for shorts) within 1 tick of the open, the stop is tested against the close |
| `minRiskPct` | sensitivity: risk >= x% of entry price (in addition to `minRiskTicks`; set that to 0 to replace it) |
| `reentryBars` (R1) | after an initial-stop exit with no target, re-enter at the close of the first bar within N bars (after the stop bar) that closes back above the old stop; stop = lowest low since the stop bar - buffer x ATR; one attempt per stop-out; re-entries are not re-armed; zone label `RE`, `reentry: true` |
| `filtRsiMin/Max`, `filtAdxMin`, `filtAboveSma200`, `filtIdxAboveSma50`, `filtRs60Min`, `filtVolRatioMin`, `filtDist20MaxAtr`, `filtWeekly30`, `filtCmfMin`, `filtMfiMin/Max` | long-side entry filters (a failed filter frees the trade slot); the index ones need `indexBars.EGX30` |

Trade records also carry `entryAtr`, `zoneBars` (signal bar - zone creation bar), `swIntRecent`/`swMajRecent` (newest confirmed swing low at entry),
`swIntNearBeyondStop`/`swMajNearBeyondStop`, `reentry`, and the entry-bar features `fRsi, fAdx, fSma200Dist, fIdxAbove50, fRs60, fVolRatio,
fDist20Atr, fWeekly30Dist, fCmf, fMfi`.

New scripts: `egx100-common.mjs` (explicit holdout list, discovery split, stats), `analyze-failures.mjs` (base run + taxonomy),
`candidates.mjs` (every candidate run through the engine + the pick rule). All take `--data <dir>`.

## Six-stock deep dive (CHoCH "Invalidated" exit)

Added for `docs/superpowers/plans/2026-11-20-six-stock-deep-dive.md`.

| Item | Meaning |
|---|---|
| `invalidation` (engine option, default `'on'` = Pine behaviour) | what closes a trade on an internal CHoCH against it: `'on'` any internal CHoCH (booked at the close, "Invalidated"); `'off'` never; `'major'` only a Major-tier CHoCH; `'belowEntry'` an internal CHoCH only if the bar also closes beyond the entry (long: close < entry). Port-only; no Pine input. |
| `finalStop` (trade record field) | the stop at exit, so a trailed stop can be told from the initial stop. Record-only. |
| `fetch-egx.mjs ... --adjust dividends` (or `ADJ=dividends`) | price adjustment requested from TradingView; default `splits` (what `data/egx` holds), `dividends` is what the charts show with ADJ on (`data/egx-div`). The flag goes last; `_meta.json` is merged when a symbol list is given and records the adjustment. |
| `fetch-egx.mjs ... --interval <tf>` | bar size requested from TradingView; default `1D`, `60` for hourly bars (also `15`, `1W`, ...). Same rule: the flag goes last, after `--adjust` or the positional arguments. For intraday the CSV `date` column stays the Cairo date and `time` carries the time of day; `_meta.json` records `interval`. |
| `six-stock.mjs` | per-trade analysis after Stop / Invalidated exits (max high in R, bars to the next target, lowest low, hold-with-original-stop test) against a base-rate control from every bar of the same stock. `--symbols all --lists no --tag pooled-100 --data data/egx` pools it over a universe. Output goes to `data/six-stock-out/` (git-ignored). |
| `variants.mjs` | runs V1-V6 (invalidation variants on base and rec) over the six stocks, the other dividend-adjusted names and all of `data/egx`: trades, win %, avg / total R, PF, pre-2023 vs 2023+, breadth. |

With the default `invalidation: 'on'` the engine output is unchanged (`validate.mjs --data data/egx-div --cut 2026-11-04 --combos base,r4,conf,idx,both,r1,r2,r3` still matches every chart-config read).

## Session Order Flow port

A second, separate port: `src/session-orderflow.pine` (Session Order Flow) for any timeframe, with
lower-timeframe intrabars. Results and the pass rule: `docs/superpowers/plans/2026-11-21-session-orderflow-backtest.md`.

```
export PATH="/c/Users/PC/AppData/Roaming/fnm/aliases/default:$PATH"
node tools/backtest/fetch-binance.mjs BTCUSDT,ETHUSDT 2023-11 2026-10          # Binance 1m archive -> data/sof/binance/*.bin
node --experimental-websocket tools/backtest/fetch-sof-egx.mjs                 # EGX100 1D / 30m / 60m -> data/sof/egx/
node --experimental-websocket tools/backtest/tv-feed.mjs EGX:COMI 1 data/sof/COMI_1.csv 300000   # any symbol, any timeframe
node tools/backtest/sof/check-dw.mjs                                           # port vs TradingView Data Window values
node tools/backtest/sof/compare-log.mjs --log <pine-logs.csv> --egx COMI --res 60   # port vs a `Log Closed Trades` export
node --max-old-space-size=8000 tools/backtest/sof/backtest.mjs --set crypto15|crypto60|egxD|egx60 [--cfg '{...}']
node tools/backtest/sof/diagnose.mjs --set egxD        # sweep entries vs random entries
node tools/backtest/sof/verdict-test.mjs --set egxD --heldout   # the dashboard verdict on its own
```

| File | What |
|---|---|
| `sof-engine.mjs` | `runSof(chart, cfg)`: Asia range, range used, reference range and sweeps, liquidity pools (chart + HTF), developing volume profile from intrabars, estimated delta (TradingView CVD tie rule), conditions verdict, trade module, plus backtest-only costs (`costPctPerSide`, `commissionPer`, `positionSize`) and `longOnly` / `shortOnly`. `SOF_DEFAULTS` equal the Pine defaults. `deltaTieRule: 'zero'` and `beSameBar: false` reproduce the script before the 2026-11-21 corrections. `keepSeries: true` returns per-bar POC / VAH / VAL / prior POC / delta / verdict / bias. |
| `sof-data.mjs` | `buildChart` (chart bars + intrabars mapped per bar), `loadEgxChart(sym, '1D' / '60')`, `loadCryptoChart(sym, 15 / 60)` (chart bars aggregated from the 1m archive, the 1m bars as intrabars). |
| `tv-feed.mjs` | TradingView websocket fetcher for any symbol / resolution. The unauthenticated feed caps intraday history at roughly 6–8k bars (EGX 30m from 2024-01, 1H from 2022-01, 1m about 3 weeks; BTC 15m about 80 days). |
| `fetch-binance.mjs` | data.binance.vision monthly 1m zips (bsdtar at `C:\Windows\System32\tar.exe`), one binary file per symbol: Float64 rows `[time, o, h, l, c, v]`. |
| `sof/backtest.mjs`, `sof/symbols.mjs` | all symbols x all four `Conditions Filter` settings, held-out tagging per the plan doc, pass-rule printout; trades to `out/sof/` (git-ignored). |

**Validation:** 37/37 Data Window values and 340/340 logged trades identical to TradingView (BTC 15m, ETH 1H,
COMI 1H, COMI 1D). To compare whole histories, set the script's `Lower Timeframe` to the chart timeframe
(15 on 15m, 60 on 1H) and run the port without intrabars: TradingView's own intrabar history (plan-limited,
but deeper than the free feed) is otherwise the only source of differences.

## Model search (`research/`)

Search for a model profitable on both EGX and crypto, under a discovery / validation / final-exam protocol
fixed in advance: `docs/superpowers/plans/2026-11-21-profitable-model-search.md`.

```
node --max-old-space-size=12000 tools/backtest/research/discover.mjs --sets eD,e60,c1440,c240,c60,c15 [--only F7] [--stage validation --names "a|b"]
node --max-old-space-size=12000 tools/backtest/research/final.mjs --name "F8 F4 pool ema200 trail8"     # run once, final-exam data only
node tools/backtest/research/compare-run.mjs --log <pine-logs.csv> --chart data/sof/COMI_1D.csv --res 1D --type stock   # Pine liquidity run vs the simulator
```

| File | What |
|---|---|
| `features.mjs` | per-bar features (OHLCV, ATR, EMAs, prior-N highs/lows, RSI, Bollinger width, every Session Order Flow state incl. the sweep / run event bits) cached in `data/sof/feat/<set>/`. Sets `c15 c60 c240 c1440 eD e60`; an `F` suffix reads the final-exam folders `data/sof/binance-final`, `data/sof/egx-final`. |
| `sim.mjs` | one position at a time; entry at the signal close; gap stops fill at the open; stop before target on the same bar; trail and breakeven updated at the close; costs per side plus EGX commission. |
| `families.mjs` | F1 breakout, F2 pullback, F3 FAVOURABLE onset, F4 liquidity run, F5 squeeze, F6 RSI(2) mean reversion, F7 / F8 refinements (120 configs). |
| `discover.mjs`, `final.mjs`, `compare-run.mjs` | discovery / validation tables, the one-shot final exam, and the Pine-vs-simulator diff. |

The winner, F8 "F4 pool ema200 trail8", is the Session Order Flow trade module's default `Liquidity run`
entry model; the Pine version reproduces the simulator trade for trade (COMI 1D 33/33, BTC 4H 46/46).
