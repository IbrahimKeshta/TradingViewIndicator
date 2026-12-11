# Summary C — Paseo sessions 2026-11-23 → 2026-12-01 (ThndrX overlays, friend-format backtests, SOF vs ICT, 298-stock dashboard, ONE stop research)

Sources: black-cougar (11-23/24), rotten-ape (11-25/26, plus 11-28 handoff), pretty-chicken (11-26), worthy-moth (11-26), TradingViewIndicator_e1425e6b (11-29), dull-elephant (11-30), frosty-swan (11-30), salty-tiger (12-01).

## 1. Timeline
- **11-23 (black-cougar)** — User asked about x.thndr.app. AI found ThndrX embeds TradingView **Trading Platform library v31.1.0**, which cannot run Pine and registers no `custom_indicators_getter`. User wanted the full ICT indicator on it, drawn exactly as on TradingView. Chose approach 1: a Tampermonkey userscript that draws chart objects through the public API, with every drawing marked don't-save. User chose **both daily and intraday**. Spec: `docs/superpowers/specs/2026-11-24-thndrx-ict-overlay-design.md`. Plan: 12 tasks, built subagent-driven. Built `tools/thndrx/` (htf.mjs, render-plan, painter, chart-port, parity.mjs, panel, all 125 settings plus the EGX Daily preset). Output: `dist/thndrx-ict.user.js`. 178 tests pass. Also explained why ZEOT targets differed (below). Opened **PR #11**.
- **11-25/26 (rotten-ape)** — User shared a friend's backtest format (github.com/AhmedElmasry700/smart-indicator: `docs/BACKTEST_STANDARD.md`, `tests/backtest_standard.py`). Built `tools/backtest/standard-report.mjs`, which scores each trade as % of entry, charges 0.15% commission each way and sums without compounding. Made images with `table-html.mjs`. Ran a loss breakdown and a worst-stocks table. Compared SOF with ICT in `sof-vs-ict-report.mjs`. Found the latest SOF existed only as uncommitted work in the `helpless-zebra` worktree. Opened and merged PR #12 (SOF liquidity-run, delta fix, port). Merged #10 (weekly search), #11 (after resolving a conflict) and #13 (reports). Pulled master into the G: checkout without touching `forward/` files.
- **11-26 (pretty-chicken)** — Built the SOF ThndrX overlay (`thndrx-sof.user.js`). The user insisted on "fully identical on all frames", so it uses option B: 1m/30m intrabars come from Thndr's own chart datafeed. Built overnight, then reviewed by a "Fable" model. Fixed a bug where ICT hung on "Loading…" when both scripts ran (both now v0.2.0). **PR #15** merged as `78fbf52`.
- **11-26 (worthy-moth)** — The dashboard showed all stocks "Stale". Cause: a regex in `fetch-egx.mjs:41` lost its backslashes in the hand-resolved #11 merge. Fixed in **PR #14** (`9df674a`) and the local copy was pulled.
- **11-28** — Handoff context written (master `6ac51a3`, PRs #10–#15 merged).
- **11-29** — Explained ThndrX vs TradingView price differences (dividend adjustment).
- **11-30 (dull-elephant)** — The dashboard now shows all 298 EGX stocks: the 101 plus 197 tagged "extra" with a hide toggle. The forward log, EOD scan and totals stay on the 101. Ran a one-off dry run with `tools/backtest/extra-dry-run.mjs`. Data is in `data/egx-div-extra`. Committed on branch `dull-elephant`. **Not pushed, no PR.**
- **11-30 (frosty-swan)** — Wrote an Egyptian-Arabic colloquial post on installing the ICT/SOF userscripts with Tampermonkey. It has placeholders for screenshots.
- **12-01 (salty-tiger)** — Listed versions: ict 1.1.0 (11-30), sof/egx-trust/gann 1.0.0, thndrx 0.3.0. Only ict and thndrx are git-tagged. Then ran stop-loss research on the **ONE** model (see §2).

## 2. Key results (all in-sample unless noted)
**ICT parity / validation**
- The JS port matched TradingView 91/91 on dividend-adjusted full history. The baseline check showed 24/25 and 40/45 charts exact.
- Overlay vs TradingView, panel equality (Pine log download unavailable):
  - COMI EGX Daily: 41 trades, 22W/19L, +35.36R.
  - VLMRA EGX Daily: 16 trades, 4W/12L, −4.33R.
  - COMI and VLMRA on default settings also matched.
  - TMGH and SWDY were not checked. No intraday parity (TradingView plan).
- SOF port: Liquidity-run trades matched TradingView logs 33/33 (COMI 1D) and 46/46 (BTC 4h). `check-dw` gave 37/37. The regression snapshot (97 cases, 17,208 trades) stayed identical.

**Friend-format table** (101 EGX30/70 stocks, TradingView dividend-adjusted, 2001–2026-11-25, all in-sample)

| Model | Trades | WR | PF | Avg | Net | Max DD |
|---|---|---|---|---|---|---|
| ICT EGX Daily (PB+TR), after jump clean-up | 4,258 | 44.5% | 1.78 | +2.97% | +12,655% | −616% |

- ICT detail: total loss −16,317%, losing streak 33, 0.44R/trade.
- Before clean-up it was 4,264 / 44.6% / +12,773%. By index: EGX30 1,586 trades, 44.1%, PF 1.82; EGX70 2,678 trades, 44.8%, PF 1.76.
- SOF results:
  - SOF liquidity-run, long+short: 2,544 trades, 42.2%, PF 2.43, net +35,673%.
  - **SOF liquidity-run, long only:** 1,507 trades, 49.2%, **PF 5.06**, +29.48%/trade, net +44,427%, DD −829%, 1.085R/trade. It holds about 118 bars and uses a ~30% (8-ATR) stop. Since 2016: PF 5.01 vs ICT 1.82. Last 12 months: +848% on 72 trades (PF 3.08) vs ICT +1,657% on 437 (PF 2.37).
  - Its earlier OOS check (11-21) on 60 unseen stocks passed.
- SOF sweep-reversal: PF 0.50, net −10,103%. Rejected.
- Friend's own numbers: +31.65%/trade, PF 11.3, average winner +101.7%, 702 losers. Different data (Yahoo EGX100), so the comparison is not like-for-like.

**ICT loss anatomy**
- 97% of total loss comes from trades that never hit TP1. 84% never reached +1R.
- Average loser −6.9% vs average winner +15.3%.
- The 18 losing stocks contribute only −1,978% (later −626% net). Worst: CNFN, 31 trades, 9.7% WR, −190%.
- Stops wider than 12% net +2,339%, so capping stop width hurts.
- 66% of the loss comes from closes past −1R, because of Stop-on-Close.

**SOF option A vs B** (100 stocks, last 5 years, ~68k days, no 30m intrabars vs with them)
- Liquidity runs were 2,778/2,778 identical.
- Verdict agreed 85.6%, bias 62.4%, delta sign 75.3%.
- Only **39.9%** of FAVOURABLE days agreed. This is why B was chosen.

**Extra-197 dry run** (full history, in-sample; 101 vs 197 vs 125 non-thin)

| Model | 101 | 197 | 125 non-thin |
|---|---|---|---|
| PB avgR / WR | +0.511 / 43.6% | +0.579 / 44.2% | +0.602 / 44.7% |
| TR avgR / WR | +0.351 / 46.2% | +0.442 / 46.9% | +0.478 / 47.9% |
| ONE avg% / WR | +6.11% / 63.7% | +6.84% / 65.0% | +7.29% / 65.6% |

- Caveats: 72 of the 197 are thin, and 369 unadjusted jumps sit in 122 stocks.

**ONE model** (one position per stock; BO = close > prior 120-day high, or ICT PB/TR; long only; EGX100 101 stocks; 2001–2026; in-sample, and the same sets were used to choose ONE)
- Base: 3,634 trades (3,661 in r8), **WR 63.7%** (65.8% from 2020), PF 2.28, +6.11%/trade, net +22,215%.
- Base losses: average loss −13.2%, DD −828%. On 60 other stocks: 67.0% WR, net 1.3× ICT.
- Older 3-separate-position variant: 5,747 trades, 63.7% WR, PF 2.21, net +34,156%. By signal: BO 66.4% (PF 2.71), PB 61.8%, TR 61.6%.
- Stop research (`docs/backtests/research-stop-search*.md`). All rows below are WR 64.7% with beT:

| Rule | Avg loss | DD | Net | PF |
|---|---|---|---|---|
| risk 10% | −11.0% | −690% | +19,868% | 2.39 |
| risk 11% | −12.0% | −749% | +21,636% | 2.40 |
| **risk 12%** | −12.9% | −812% | **+23,245%** | 2.39 |

- risk 12% from 2020: net +11,897 vs +11,709, DD −522 vs −687.
- riskPar12 + beT + full add (own 1.5 ATR stop):
  - Full history: 3,661 trades, WR 59.1%, PF 2.88, net +32,989%, DD −986%, streak 14.
  - From 2020: 61.6%, PF 3.11. Last 12 months: 280 trades, 61.8%, PF 3.60.
- Half add: WR ~63.0%, net +26,600%, PF 2.52.

## 3. Failed or rejected ideas
- **Running Pine inside ThndrX** is impossible. Registering a real custom indicator (approach 2) was rejected as fragile. An own canvas layer (approach 3) was rejected because it drifts from the chart.
- **Friend-format variants:**
  - `swing_stop_int` and "1 ATR wider stop" top the % table only because they risk more (13.9% vs 7.35% of entry) and earn lower R (0.373R vs 0.440R).
  - Removing the CHoCH exit halves last-12-month net (+749% vs +1,657%).
  - Confirmation-wait failed its 11-03 OOS test.
  - All indicator filters (SMA200, ADX, RSI, volume, weekly, EGX30 trend, displacement, AVWAP) came out net negative.
  - Also failed: time stop, backup intraday stop (made losses worse), wider stop.
  - A stock blacklist is hindsight and adds only ~+626%.
- SOF sweep-reversal loses everywhere. SOF shorts drag results down, and shorting is impractical on EGX.
- SOF option A (chart bars only) was rejected because the verdict/bias differ from TradingView. Calling Thndr's API with the login token (15-minute expiry) was rejected. Switching the chart timeframe to read bars was also rejected.
- **ONE stop tightening** (BE before target, chandelier, time-tighten, structural stop, % caps, with or without re-entry): losses shrank but WR fell to 54–62%. Rejected under the "WR must not drop" constraint.
- **Add-on/pyramiding** cannot be made WR-safe (59–63.5% across all guard variants). It is a profit knob with a WR cost, so it was not recommended.

## 4. Design decisions & rules
- Every overlay drawing is don't-save. A go/no-go test confirmed nothing persisted after reload. Display-only, never touches orders.
- The overlay repaints drawings only on closed bars, at most once a minute (R25). Reason: any drawing change makes Thndr re-save the user's own drawings for that stock. The panel updates live.
- Intraday HTF buckets are anchored to the 10:00 Cairo session open (R10). The plan is capped at the newest 20,000 bars (R20).
- History loads run one at a time, and a failed load retries with backoff 5→10→…60 s. Both userscripts must be installed from the same build.
- SOF intrabars are read via `ChartApiInstance._studyEngine._externalDatafeed` and cached in IndexedDB. If that fails, it falls back to chart bars and the panel says so.
- Require Index Trend is unavailable on ThndrX, because adding an index study would auto-save into the layout.
- % tables must always be read next to R. Any % comparison must exclude trades held across unadjusted jumps (`jumpDays`/`spansJump`).
- Research protocol: fix the pass rule in advance, tune on data before 2020, check once on 2020 onward. The forward log (`forward/egx-daily-log.json`, 101 stocks only) is the only real judge.
- Extras live in a separate data folder so backtest scripts don't pick them up silently. Extras are never logged.
- Repo rules (CLAUDE.md, as of 11-28):
  - Run docs-sync before any PR and put a `Docs-sync:` line in the body.
  - Every Pine change ships with its ThndrX port in the same PR.
  - Versions are tracked in CHANGELOG.md.
  - README.md, README.ar.md and tools READMEs are updated together.
- Recommended package: **beT + risk-parity sizing at 11–12%**.
  - beT: after the +3 ATR third banks, the stop moves to entry ×1.006.
  - Sizing: position = risk% ÷ stop distance, capped at 1.5×.
  - Shipping beT forks the forward log (ONE v1 vs v2).

## 5. User preferences & corrections
- Wants ThndrX output **identical to TradingView**: "draw everything as it was", "fully identical on all frames", both daily and intraday.
- Delegates heavily, with short "go" / "yes go" replies. Asked for a build, test and review overnight using "Fable 5.2". The tool could not select that exact version.
- Prefers "merge all PRs and update local". Wants PRs opened and merged by the AI.
- Corrected scope on 11-30: the dashboard should **show** the 197 extras, but testing stays on the 101. The dry run is one-off.
- 12-01 constraints:
  - Don't filter entries; moving an entry after confirmation is OK only if no winner is lost.
  - More trades are OK.
  - Keep the long winners.
  - **WR must not drop.**
- Frustrated by large losses: "gain 27%, then lose ~13%".
- Asked whether a second trade inside a running trade had been tested. The AI admitted it had promised the test but skipped it. The user checks follow-through.
- Wants exact numbers in tables, and images in the friend's style. Communicates in English and Egyptian Arabic.

## 6. Open threads
- Decide whether to ship beT + risk sizing. That means a Pine change, a new ict version, engine and ThndrX ports, position size shown in the scanner, and a forward-log fork. It was awaiting the user's answer at the end of 12-01.
- The dull-elephant branch (298-stock dashboard) is unpushed. It needs docs-sync and a PR.
  - A refresh now takes ~178 s vs ~45 s, close to the 5-minute interval.
  - Extras go stale after ~30 sessions.
  - Four deferred minors, e.g. the daily summary sums tested and extra R together.
- The stalled-history-load zoom bug (one-line fix in `chart-port.mjs`) was parked. Status after PR #15 is unclear.
- ZEOT TP3 mismatch: ThndrX 14.99 vs predicted 16.14. Needs Thndr's own bars exported.
- SOF cache uses ~40–60 MB per stock. Net Δ text formatting is unverified. Behaviour during market hours is untested live.
- Open threads from the 11-28 handoff:
  - ICT+SOF combined portfolio.
  - Looser ICT runner trail.
  - Risk-sized % view.
  - Early partial exit if <0.5R after N bars.
  - Judge the forward log after a few dozen trades.
  - Check whether TradingView Essential unlocks EGX intraday and Bar Replay. User said TradingView recently blocked sub-daily EGX.
- `tools/backtest/sof/verdict-test.mjs` breaks `node --test tools/backtest/`, because it needs an argument.
- The flaky timing-sensitive thndrx test was not fixed.

## 7. Lessons & pitfalls
- **Thndr data:**
  - Split-adjusted, not dividend-adjusted. Equal to TradingView with ADJ off.
  - Only 5 years of history, so COMI shows 25 trades vs 130 on TradingView.
  - Base intraday sizes are 1/5/10/60m.
  - Timestamps are identical to TradingView. Volume is within 1%.
  - Targets from old swings shift by the dividend ratio (ZEOT ×1.013).
  - Ex-dividend changes Ichimoku and the grade (A 7/7 vs B 6/7).
  - For trading on Thndr, use Thndr's levels.
- **Unadjusted restructurings:** the dividend-adjusted TradingView feed has 67 jumps in 44 stocks (ASPI ×75 on 2021-10-11, CNFN ×46, GBCO ×37). They inflated SOF long-only by +8,310%. CNFN's "worst stock" status is partly a data artifact.
- **Datafeed quirks:** `countBack: 0` returns empty. Requests before the 5-year limit error instead of returning empty. The feed ignores `from` and caps chunk size.
- **Overlay quirks:**
  - Overlapping `setVisibleRange` calls from two scripts get rejected, which caused "Loading…" hangs.
  - Fast symbol switching could leave the chart zoomed out to 1990.
  - Thndr navigates again right after load. It sometimes redirects to the home workspace; use `x.thndr.app/workspaces/default/trade`.
- **Forming bar:** drawings must exclude the still-forming bar, or the POC/VA lines are wrong intraday. The market-closed test missed this.
- **Shell/edit hazards:** backslashes get lost through the shell or sed (the cause of the PR #11 regex bug). CRLF files break patch scripts. Test runs rewrite `dist/*.user.js` with only line-ending changes; don't commit those.
- `Math.min(...bars)` overflows the stack at 200k bars.
- TradingView allows one login session at a time. Use an unsaved layout and keep Autosave off when testing.
- The % (full-position) format rewards wide stops. Always report R alongside it.
