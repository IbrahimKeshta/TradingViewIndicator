# Summary B — Paseo sessions 2026-11-20 → 2026-11-23 (short-dragonfly ×2, helpless-zebra)

## 1. Timeline
- **11-20 01:32** Asked for: EGX100 full-history backtest of the ICT indicator, find out why trades stop out before the stock rises, and suggest added indicators. Sonnet runs the backtests and Opus reviews them. Built:
  - `tools/backtest/fetch-egx.mjs`: TradingView websocket fetcher, 99/100 symbols plus EGX30 and EGX70EWI. AIHC was invalid; it is now AIH.
  - `ict-engine.mjs`: Node port of the Pine script, with `validate.mjs`, `run.mjs` and `compare-log.mjs`.
  - Pre-registered protocol in `docs/superpowers/plans/2026-11-20-egx100-failure-analysis.md`.
  - Discovery split: 82 symbols, trades before 2023. Validation: T = 2023+ on those 82, H = 18 holdout symbols.
- **11-20 02:15** Asked for a baseline table (win %, profit, losses, PF …), changing one thing at a time. Produced a 16-row sweep (`2026-11-20-egx100-settings-sweep.md`).
- **11-20 02:30** Opened PR #5. It also carried earlier unpushed work: EGX Trust, ICT index gate/costs/min-risk, AVWAP.
- **11-20 02:36** Asked which settings to apply in TradingView: row 13.
- **11-20 03:17** Per-stock win-rate table (`per-stock.mjs`).
- **11-20 03:31** User: "MASR, BTFH, EMFD, EFID, ORWE, EEII stopped/invalidated before they rise". Six-stock deep dive (`2026-11-20-six-stock-deep-dive.md`) and a new engine option `invalidation`.
- **11-20 12:36** "Why the old indicator panel on the right is better". Explained as different settings (see §3).
- **11-21 00:41** Merged PRs #5, #3 (strategy twin, regenerated via `tools/build-strategy.ps1`, 29 tests) and #4 (Session Order Flow).
- **11-21 01:04 (helpless-zebra)** Verify and backtest the Session Order Flow (SOF) indicator, including crypto:
  - Fixed 2 Pine bugs and added `Log Closed Trades`.
  - Port `sof-engine.mjs`, backtest; the trade module failed.
  - User: "no excuses, backtest until you find a way". An 8-family, 120-setting search found the **Liquidity run** model, which became the new default `Entry Model`.
- **11-21 00:59 (short-dragonfly #2)** "What can be added to enhance trades":
  - Added the **EGX Daily preset** (PR #6).
  - Backup hard stop and time stop were tested; both failed.
  - Compiled live in TradingView.
- **11-21 ~17:00** Forward scanner `scan-egx.mjs` plus append-only `forward/egx-daily-log.json` (PR #7). Fixed the `--adjust` fetcher bug. Dividend-adjusted data downloaded for all stocks.
- **11-21 20:04** Pine Screener feasibility: needs Premium; 500 bars is enough. Not built.
- **11-21 21:14** User: scanner missed EMFD's open trade. Cause was chart settings (killzone off, trail model on). Fix in PR #8: the preset forces the killzone point, and the scanner includes TR trades.
- **11-21 21:45** Why EMFD is −12.20R (§3).
- **11-21 21:56 → 11-22** Local dashboard (`tools/dashboard`, `start.cmd`, 127.0.0.1:8787):
  - "Decide before the close" live view, open trades, day-by-day list, market evaluation table.
  - Reviewed by Fable 5.1 (5.2 was unavailable); 25 tests, later 29.
  - Added % beside R. Renamed AIHC to AIH. Merged as PR #9 and running from `G:\TradingViewIndicator`.
- **11-23** MASR and EGX70EWI weekly stops never move (frozen-stop analysis). Weekly backtest: **no EGX Weekly preset**; use EGX Daily on weekly. PR #10 is open; the merge was blocked by the permission classifier.

## 2. Key results (R net of costs unless noted)
**Port fidelity**
- 91/91 chart-config reads exact (n, wins, R ±0.01) on dividend-adjusted, full-history data. Later 102 reads exact; plus AVWAP 9/9.
- VLMRA Pine log: 36/36 trades, all fields.
- After the full dividend-adjusted download: 100/113 new rows match. 13 rows on 7 stocks (EGAL, ISMQ, ARAB, AMIA, POUL, OBRI, UEGC) are off by 1–2 trades, cause unknown.

**Failure analysis, base `tv-base`, splits-only data, discovery set** (in-sample)
- 2225 trades, 39.3% wins, +0.029R.
- 53% of trades exit at the initial stop. Only 20.7% of those reach TP1 within 20 bars; 65.7% never do within 40 bars.
- 70% of stops are wick-only. Within 20 bars these recover 21–27%, against 8–17% for close-confirmed stops.

**Validation (OOS)**

| | T (2023+, 82 symbols) avg R / win % | H (18 holdout) avg R / win % |
|---|---|---|
| Base | +0.217 / 46.8% (1010 trades) | +0.178 / 44.0% (466) |
| **S3 Stop on Close** | **+0.303 / 49.6%** | **+0.372 / 48.7%** → PASS |
| S2 swing-low stop | +0.310 | +0.298 → PASS, but risk is 18–23% of price |
| S1 +1 ATR | +0.231 | +0.303 → FAIL on T (lift +0.014 < +0.03) |

Bootstrap 95% CI of the S3 lift: 0.129–0.220. The lift decays by era: +0.24 (2001–11), +0.077 (2018–22).

**16-row sweep, 99 stocks, full history, splits-only data, IN-SAMPLE**

| Config | Trades | Win % | Avg R | PF | Max DD |
|---|---|---|---|---|---|
| Baseline | 3701 | 42.0% | 0.10R | 1.24 | 876% |
| Stop on Close | — | 47.4% | — | 1.49 | — |
| **Row 13 = Stop on Close + r4 runner** | 2478 | 42.5% | **0.48R** | **1.80** | **431%** (lowest) |
| Stop on Close + Confirmation | — | **50.7%** (highest) | — | 1.73 | — |

- Row 13: +1,189% at 1% risk per trade; 86% of stocks profitable.
- Row 13 as a combination was never tested OOS; each half passed separately.
- With honest accounting (long only, costs, 10-tick min risk) on 100 stocks:
  - Stop on Close + Confirmation: 49.5% wins, 0.32R, +1,694R.
  - Row 13: 44.1% wins, 0.42R, +1,941R (+774R since 2023).

**EGX Daily preset on dividend-adjusted data, 100 stocks, in-sample**
- PB: 2,299 trades, +0.505R, 43.6% wins.
- TR model: 1,926 trades, +0.352R, 46.2% wins.
- Killzone off instead: 1,649 trades, +0.462R.
- Live TradingView match: COMI 41 trades / 22 wins / +35.36R; ETEL 38 / 20 / +32.99R.
- Per stock: 78 of 91 profitable. Best win rates: EGTS 70.4% (27 trades), ISMQ 66.7%. Worst: EMFD −12.2R, last of 92 stocks.

**Six-stock deep dive** (MASR, BTFH, EMFD, EFID, ORWE, EEII)
- Base 188 trades −16.1R; recommended settings 130 trades +21.8R.
- After a pre-target exit, price reached the next target within 40 bars 37% of the time, against 35% from a random bar (z +0.3). Across 100 stocks: 34% vs 36%.

**SOF sweep-reversal trade module** (held-out, after costs): EGX daily −0.29, EGX 1H −0.31, crypto 15m −0.84, crypto 1H −0.54. It was negative before costs too.
- Port matched 340/340 logged trades and 37/37 Data Window values.
- Binance-built 15m bars matched TradingView 5856/5856.

**SOF Liquidity run** (close beyond a liquidity pool in the 200-EMA direction; 8-ATR initial stop and 8-ATR chandelier trail; no target)
- Final exam (60 non-EGX100 EGX stocks, 10 unseen coins, both sides):

| Set | Avg R | Symbols positive | Verdict |
|---|---|---|---|
| EGX daily | +1.00 (+0.46 capped at 10R) | 95% | PASS |
| EGX 1H | +0.19 | 74% | PASS |
| Crypto 4H | +0.17 | 70% | PASS (+0.08 without XLM and HBAR) |
| Crypto 1D | +0.02 | — | FAIL |
| Crypto 1H | +0.03 | — | FAIL |
| Crypto 15m | — | — | dropped |

- Win rate 34–42%.
- EGX100 full history (in-sample): daily 2,530 trades, +0.64R, PF 3.12, 43% wins. Longs +1.25R; shorts −0.16R. EGX 1H +0.17R, PF 1.50.
- TradingView vs sim: 33/33 trades on COMI daily, 46/46 on BTC 4H.

**Weekly** (pre-2020 choose, 2020+ check)
- EGX Daily as is: +0.73R pre-2020 → **+0.95R** (249 trades).
- Lookback 10: +0.78R → +0.88R, so it lost.
- 58 weekly trades still open at about +1,437R on paper.

**None of these reaches the user's 65–75% win-rate target.** The best win rate seen was about 50.7% (in-sample).

## 3. Failed or rejected ideas
- **Indicator filters**:
  - Failed: RSI, ADX, SMA200, EGX30 > SMA50, weekly trend, relative strength, distance from SMA20, CMF, MFI.
  - Volume ≥ 0.8 is noise (about 1 SE, non-monotonic).
  - Earlier-session failures: HTF bias, displacement, Require Confirmation (failed OOS on 11-03), AVWAP, gating on the confluence score (anti-predictive).
- **S1 +1 ATR stop:** failed T. **S4 phantom-wick guard:** structurally a no-op (0/1190). **R1 re-entry after a stop:** no lift.
- **Removing or relaxing the CHoCH exit:**
  - Base config: small gain (+0.05R) but no breadth.
  - Recommended config: total R flat, holding time 2.4×, 2023+ total R falls 451 → 275.
  - Rejected. Stop-then-rally is nominal EGX drift, not a bad exit.
- **Backup hard stop** (1.5/2/3R) under Stop on Close: worse. Exits at the bar low (−1.31R) instead of the close (−0.93R); only 14% of those trades would have won.
- **Time stop** (5/10/20 bars below entry): −0.20, −0.12, −0.06R. It cuts slow winners.
- **The right-hand "old" panel looking better:**
  - 345 of its 573 trades had a stop under 10 ticks, producing 191R of its 221R.
  - Its shorts lost −2.3R, and costs were off.
- **Killzone off on EGX daily:** silently tightens the gate to 5 of 6 points. Worse, and 28% fewer trades.
- **SOF sweep reversal:** no edge.
  - Flipping it fails on crypto because costs are bigger than the edge (15m cost about 0.7 ATR).
  - EGX daily flipped (buy after a high sweep) gave +0.17 ATR. That idea led to the Liquidity run.
- **Per-stock exclusion** (e.g. dropping EMFD): rejected as hindsight.
- **EGX Weekly preset** (Lookback 10): lost OOS. Switching the trail to the internal tier does not fix weekly.

## 4. Design decisions and rules
- Pre-register protocol and pass rules before seeing results. Pass = lift ≥ +0.03R with total R ≥ 90% of base (discovery); ≥ +0.10R per trade and ≥ 60% of symbols positive (SOF).
  - Hold out symbols and periods; run validation once, with at most 3 finalists.
  - Sonnet runs the work, Opus reviews.
- The engine must keep matching TradingView. Every new option is off by default, and `validate.mjs` is re-run after each change.
- Use dividend-adjusted data with full history, because that is what TradingView charts show. A 5000-bar cap breaks the match. Opus recommended scale-invariant rules (a % floor instead of 10 ticks).
- **EGX Daily preset** (Pine `Preset` input; Custom is the default so saved charts keep their settings):
  - Forces Stop on Close Only, Runner, Trailing Tier Major, Trail From Entry, Long Only, Apply Costs, Min Risk 10 ticks, and the killzone point as earned.
  - Panel header reads "PERFORMANCE · EGX DAILY".
  - Keep Min Score at 5. Killzone off + Min Score 4 equals killzone on + 5 only without the preset.
- The scanner and dashboard run the preset with the TR model; rows are labelled PB/TR.
  - The forward log is append-only, starts 2026-11-21, and is keyed `sym|openDate|model`. Revised or vanished trades are flagged, never edited.
  - Live or unfinished bars never touch the log or the saved CSVs.
  - The end-of-day scan runs at 15:00 Cairo (Sun–Thu), and whenever the log is behind.
- Dashboard: local Node server with no installs, English UI, localhost only, no "avoid this stock" marks. Alerts are on hold at the user's request.
- SOF: `Entry Model` defaults to Liquidity run; the sweep model is kept and labelled a loser. Delta now uses TradingView's CVD rule. A same-bar TP1-then-entry move scores as breakeven.
- Use EGX Daily on weekly charts too; for a price-following stop on weekly, read the TR rows.

## 5. User preferences and working style
- Specifies models: Sonnet 5.5 runs, Opus 5.5 reviews, Fable 5.2 code review (5.1 was used because 5.2 wasn't available).
- Wants percentage tables (win %, PF, net %, return %) and a % column next to R.
- Trades both EGX and crypto and wants one method for both. Directive: "no excuses, backtest until you find a way… you are a high trader".
- Is at the screen during the session (10:00–14:30 Cairo). Wants information, not alerts, for now.
- Spots discrepancies from chart screenshots (missing EMFD trade, AIHC→AIH rename, MASR weekly stop) and expects investigation, not hand-waving.
- Terse go-aheads: "go ahead", "yes go", "merge it into master". Prefers merging to master and updating the main folder `G:\TradingViewIndicator`.
- Standing rules in memory:
  - Update both READMEs (English and Arabic) with every code change.
  - Never claim a Pine compile that didn't run.
  - Don't remove the user's TradingView indicators.
  - Turn Autosave off while testing.
  - Press Connect on a disconnect.
  - Commit only when asked, with the co-author trailer.
  - Use tagged `git stash push`, never bare stash.
- User correction: a TradingView conflict came from "another session testing at the same time", not from the user.

## 6. Open threads
- PR #10 (weekly research, `kzAlwaysEarned`, `--tf 1W`, READMEs) is open; the user has to merge it. Then fast-forward the main folder.
- SOF work on `helpless-zebra` was **uncommitted** at the last message; the assistant offered a commit and PR. Status unclear.
- SOF next steps offered:
  1. Portfolio simulation: drawdown, losing streaks, concurrent trades, position sizing.
  2. Long-only test on fresh data (about 70 untouched EGX stocks and unused coins).
  3. Live forward test using alerts.
  4. Optional SOF Strategy Tester version.
- Forward test is running; it needs months (about 4 trades a week; 183–229 a year).
  - Commit the forward log periodically.
  - Check whether the free feed is about 15 minutes delayed against the chart.
- Not yet approved by the user:
  - Scheduled Windows task for the scan.
  - Pine Screener copy for a future Premium plan.
  - Notifications.
  - A fresh-market OOS test (Tadawul).
- Untested ideas: deeper OTE entry (zone mid or 50–62%), open-position cap and risk sizing, a runner fallback trail when no major low sits above the stop (about 70% of daily TP3 runners never trail).
- The 13 unexplained mismatch rows on 7 stocks. The user should re-enable Autosave on the layout.
- Minor dashboard items deferred: weekend badge, port hard-coded in `start.cmd`, refresh can hang up to about 8 minutes.

## 7. Lessons and pitfalls
- **Data:**
  - Splits-only data does not reproduce TradingView; dividend-adjusted does.
  - Early adjusted prices are tiny (ELEC 0.016), so the 10-tick floor drives pre-2024 results. These are artefacts present in TradingView's own numbers too.
  - Since 2018 the EGX open equals the previous close (synthetic open). This cannot cause stop hits, but gap-through-stop protection does nothing after 2018. Limit-down days are not modelled.
  - Survivorship bias: the 2026 constituent list is run back to 2001.
  - Long suspensions (MTIE 4367 days) are not handled. Zero-range bars give ATR = 0, which produces NaN.
- **Costs:** the model is light (0.1% slippage per side plus 2 EGP); at 0.3%/side the base turns negative. Profit is split-adjusted and nominal; 2023–26 devaluation inflates results.
- **Look-ahead:** `riskAtr` is measured at the exit bar; use `entryAtr`. Outcome fields must never be used as features.
- **Every holdout is spent**; only the forward log or a new market is clean now.
- **TradingView quirks:**
  - Settings are saved per chart; the Screener ignores inputs (default inputs only, Premium only, 500 bars, ≤5 `request.*`).
  - Verify a paste by its `Line N+1` count; the clipboard got clobbered by a concurrent session.
  - A discard-reload reverts the instance's script version.
  - Concurrent sessions disconnect each other.
  - The killzone point is always earned on EGX daily and never earned on weekly bar times. This is a parity bug, fixed with `kzAlwaysEarned`.
  - Strategy twin vs indicator R differs because of tick-size fills.
- **Pine:** a UDT field assigned after construction failed silently; pass it through the constructor.
- **Tooling:**
  - The classifier blocks `gh pr merge` and turning Autosave on.
  - No Python on the machine.
  - Node can't see Git Bash `/tmp`.
  - CRLF→LF converts on edit.
  - `fetch-egx --adjust` must be parsed before the positional arguments.
- **Assistant overclaims corrected in-session:** 100/yr → 183–229 trades a year; "30%" → 28%; "backup-stop trades would win" → 14% did; "chart runs the fixed version" → the reload had reverted it.
