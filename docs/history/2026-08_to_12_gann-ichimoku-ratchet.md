# Summary F — "Dec 2026" TradingView/EGX session digests

**Date caveat:** most of these digests are dated Dec 3–10 only because the files were *modified* then. Their content is older: Gann rewrite 2026-08-04/05, anchor-buffer fix 2026-08-07/08, Block C/Ichimoku 2026-08-08, stats panel 2026-08-10, CLI install 2026-08-03. The only project work actually done in December is the **ONE-preset ratchet exit** (2026-12-03/04, session 80f30735). Four sessions are off-topic PC chores: C: cleanup on 09-23 and 12-10, Medal install on 11-25, Paseo crash on 12-03. One (10-05) is empty.

## 1. Timeline
| Date | Ask | Outcome |
|---|---|---|
| 08-03 | How to run Claude Code in a terminal | `claude.exe` was in `C:\Users\PC\.local\bin`, which wasn't on PATH. Added it to the user PATH. |
| 08-04/05 | **"lets start over you didn't change the lines as required…"** (Gann) | v1: full rewrite as pure Square of 9, 285→201 lines, `extend.both`, primary/secondary styling keyed off angle, start line, no anchor. User was angry it dropped Fan/Square and the date, so every level read Touched. v2 (`gann-modes-and-anchors` spec): Fan, Square and Sq9 as horizontal levels; two independent anchors (bull = swing low, bear = swing high, lookback 50, typed price overrides); ATR frozen at the anchor bar; box squared from range÷ATR; anchor markers on; touches gated per side and replayed back to the pivot bar. 15 commits, 373 lines. Commits 27bbfe0 and f65285a are in master. |
| 08-07/08 | "there's an error" (label.new beyond the history buffer at bar 4783, limit 581) | Added `max_bars_back=5000`, `HIST_LIMIT`, `anchorBar()` clamp and `anchorInRange()` skip. Merged to master and pushed (1e6bf78). |
| 08-08 | "we added ichimoku right?" | It hadn't been. User confirmed A + D/E work in TradingView. Built **Block C confirmation stack**: 7-point gate, momentum (RSI/MACD/Stoch) as one vote, participation (volume surge + climax), Ichimoku Kumo (no Chikou), grades by fraction (A≥90/B≥75/C≥60%), minScore 4→5, cloud off by default. 11 commits, merged c44c272, pushed. Ichimoku commits (da8babe etc.) are in master. |
| 08-10 | Elliott Wave in ICT? | Analysed and cancelled (see §3). |
| 08-10 | Next feature | **Performance stats panel**: blended R under a scale-out-in-thirds convention, win rate / avg R / total R / per-grade split. Merged and pushed at 7f4004f. |
| 12-03/04 | Brief: ONE-preset 2-ATR ratchet trailing exit + Pine/Node parity | Built in worktree `G:/TVI-ratchet`, branch `one-ratchet-exit`. Compiled and parity-checked live on TradingView. Standard tables showed the improvement doesn't hold out of sample (§2/§3). **Uncommitted.** |

## 2. Key results (ONE preset; EGX, dividend-adjusted daily bars, 2001–2026)
**Engine reproduction (the brief claimed / the engine got):**
- Current exit (fixed 3 ATR target, bank 1/3, SMA20 runner): 3,645 trades, 63.7% win, CAGR 28.4/28.5%, DD −29.3%.
- 2-ATR ratchet: 4,566 trades, 43.7% win, CAGR 43.6/43.2%, DD −23.6% (book value), 2,398/2,402 taken.
- Marked-to-market DD is −30.6% for the ratchet vs −33.8% for current. The brief understated drawdown.
- Next-open fills: ratchet 38.8%, current 25.2%, hybrid 28.8% CAGR.

**Parity, Pine vs engine:**
- All 101 names: 4,563 of 4,566 trades identical.
- 3 trades exit early in Pine because of a 1e-15 ATR-sum rounding difference. 1 extra PHDC trade follows from one of those, and 1 extra MASR trade (2021-01-04) comes from Pine's trailing-model entry.
- Strategy Tester, 12 symbols, close fills: 712/712 dates match; 602 of 658 trades with ≥10 ticks of risk are within 0.02R; worst gap is 0.142R (NIPH share rounding).
- Next-open: 596/658 within 0.02R.
- Account built from TradingView's own trades: 43.1% CAGR / −23.7% DD / 2,406 trades, vs engine 43.2 / −23.6 / 2,402.

**Standard table** (sum of % per trade minus 0.30%, not compounded; Current → Ratchet → Hybrid, where the hybrid applies the ratchet to BO entries only):
| Set | Win% | PF | Avg | Max-loss streak | DD |
|---|---|---|---|---|---|
| EGX100 (in-sample) | 63.7 → 43.7 → 55.6 | 2.28 → 2.59 → 2.45 | +6.12 → +5.70 → +6.34% | 11 → 28 → 12 | −828 → −627 → −714% |
| **60 stocks outside EGX100 (OOS proxy)** | 67.0 → 43.1 → 58.1 | **2.73 → 2.48 → 2.65** | +6.83 → +5.32 → +6.37% | 14 → 19 → 15 | **−680 → −790 → −765%** |
| Last 12 months | 68.3 → 42.4 → 60.9 | 2.83 → 2.64 → 2.85 | | 9 → 15 → 10 | −264 → −321 → −309% |

- Account results (CAGR / book DD / mark-to-market DD): Current 28.5% / −29.3% / −33.8%; Ratchet 43.2% / −23.6% / −30.6%; Hybrid 34.0% / −32.9% / −35.8%.
- Avg R per trade: 0.56 / 0.53 / 0.58. Median hold: 27 / 15 / 22 bars.
- Total R over 25 years: 2,036R vs 2,417R. The ratchet's gain comes from turnover, not better trades.

**Earlier sweep from the brief (in-sample, 7 exits):** 3 ATR ratchet 37.0%; 4 ATR 39.0%; SMA20 trail after +1 ATR 40.9%; breakeven after +1 ATR 33.0%; stop/cap only 32.2%.

## 3. Failed or rejected ideas
- **2-ATR ratchet as default:** win rate falls to ~44% (fails the ≥70% hard gate) and the losing streak grows from 11 to 28. On the 60 out-of-sample stocks and the last 12 months, PF, total loss and DD all get worse. It was chosen from 7 exits on the same history, and the response is non-monotonic (noise).
- **Ratchet on BO entries only (user's hypothesis):** on the 60 OOS stocks BO PF goes 2.82→2.75 and DD gets 64% deeper. It has the deepest account DD of the three. Rejected.
- **The brief's "3 ATR structural stop":** it never binds. 711 of 712 exits are trail exits, so in practice it is a 2-ATR stop, and real risk is ~0.67% per trade, not 1%.
- **Entry-side items already closed by the brief:** 12 confirmations (noise band ±1.5 points; Require Index Trend helps only the two-slot model). Order-flow proxies: best 30.9%, and it doesn't stack. Volume-spike filters are negative (25.5% / 23.0%). Score ranking is no better than random. A 20% position cap is worse than 10%.
- **Elliott Wave:** Pine has no recursion, can't hold competing counts, and EW relabels history (conflicts with the append-only design). User cancelled.
- **Gann v1 pure Sq9:** dropping Fan/Square and the date was wrong for the user. The AI had over-read "Square of 9 only" from a multiple-choice answer.
- **Live ATR for the Fan slope:** the geometry drifts. Froze ATR at the anchor bar instead.
- **"Lowest low of N bars" as anchor:** it creeps every bar. Rejected in favour of pivots.

## 4. Design decisions and rules
- The Node engine is the reference. If Pine disagrees, Pine is wrong until proven otherwise. ATR is a 14-bar SMA of TR, kept for parity (Wilder gives the same CAGR but breaks trade parity). The stop ratchets (§6.3 of the brief), not the §3.2 recompute, which gives 4,351 trades.
- Old exit kept switchable: `Use Fixed Target` (bool) and `Trail ATR` 2.0. The fixed target was hard-coded before; no input existed.
- Strategy costs: 0.15% commission per side, 2 ticks slippage, set in `tools/build-strategy.ps1` because the strategy file is generated. `process_orders_on_close` can't be an input, so the next-open variant is a separate file (`strategy-next-open.pine`).
- Don't tune the trail multiple. No shorting (EGX retail can't short). Don't present in-sample numbers as expected returns: the universe has survivorship bias (today's members) and fills are close-based with no gap modelling.
- ONE preset was frozen on 2026-11-29 for forward-logging; the forward log and dashboard stay on the fixed exit.
- Block C: momentum is one vote; "at least half, rounded up" voting; disabled groups leave the denominator; integer grade comparisons; `nz(volume)` SMA fix; volume-seen latch for forex.
- Stats: accumulation is never gated by a display input. A win is `>0`. No expectancy row (it equals avg R).
- Gann: primary/secondary keyed off angle (45° multiples; 1x1/1x2/2x1/1x4/4x1). The two anchors never compete. Touched is gated by the anchor.

## 5. User preferences, corrections and frustrations
- **Gann "start over" session:** the user's complaints were that lines didn't match the reference (GAL), primary vs secondary wasn't differentiated, there was no input starting-point line, a movable anchor had to be dragged back to extend lines, and the lines weren't changed "as required". After v1 they were furious ("you removed the main logic … all targets marked as touched if the date is passed already!!").
  - Lessons: never delete existing functionality on an ambiguous answer; confirm what is kept vs removed; a reference screenshot is the spec.
  - The user asked "are the swings back too?" and then "what's your opinion on the three points" — they want honest pushback.
  - The AI admitted it over-applied "remove movable anchor" to a non-movable marker.
- Reads answers as terse numbers ("1", "go", "push", "merge it"). Prefers subagent-driven execution and merge + push to master.
- Wants "the standard **states table**, base vs current, as always": Trades / Won / Lost / Win% / PF / Avg / Total Win / Total Loss / Net / Streak / Max DD, with 🟢/🔴 markers and rows for EGX100, EGX30, EGX70, pre-2020, 2020+, last 12 months, and the 60 out-of-universe stocks.
- Thinks like a quant: distrusts account CAGR (turnover), trusts the per-trade table, separates in-sample from OOS, and cares about how a losing streak feels.
- Hard gate: **win rate ≥70% and must never drop**.
- Wants the AI to flag contradictions in briefs rather than silently pick a reading.
- Gives approval for cleanup tasks and expects them executed ("i gave you the approval to do it").

## 6. Open threads and git state
- **Ratchet exit: uncommitted.** Worktree `G:/TVI-ratchet` on branch `one-ratchet-exit` (at 1bf0db9, no commits). Modified: indicator, strategy, strategy-layer, bo-model.mjs, one-parity.mjs, build-strategy.ps1, test-build-strategy.ps1; new `one-account.mjs`; untracked `deliverables/` (patch, parity report, tables, TV logs).
  - **The default is still `Use Fixed Target = false` (ratchet on).** The AI recommended flipping it to true and adding a second paper forward log for the ratchet. The user never answered.
  - Not done: ThndrX port (2 input-mirror tests fail), README/changelog.
  - Pre-existing bugs: ONE branch of the strategy layer ignores the `Minimum Risk (ticks)` floor; `sof/verdict-test` fails on master.
- master = origin/master = 1bf0db9 (PR #16, ict v1.1.0, thndrx v0.3.0, 2026-11-30). The working tree has modified `forward/egx-daily-log.json` and `forward/latest.md`, and untracked `forward/one-position-{latest.md,log.json}` (dashboard forward-log output, uncommitted). There is also one stash ("stray uncommitted edit").
- Branch `dull-elephant` (c346134, 2026-12-01) is **8 commits ahead of master**, unmerged: the 197 extra EGX stocks on the dashboard, plus a dry run.
- Ichimoku/Block C, the stats panel and the Gann modes/anchors are all in master. Their TradingView behaviour checklists (15 and 19 items) were never confirmed. Seven spec headers are stale.
- About 50 local branches and about 25 Paseo worktrees under `C:\Users\PC\.paseo\worktrees` need pruning.

## 7. Lessons and pitfalls
- Pine can't compile locally. Verify through a logged-in TradingView session: turn Autosave off, use an untitled script, export Pine Logs per symbol, restore the layout afterwards. A guest browser can't log in (Google + 2FA).
- "On bar close" in Strategy Tester Properties is a calculation setting, not a fill setting.
- `ta.sma` spreads `na` across its whole window, so use `nz(volume)`. Drawings anchored on `xloc.bar_index` need `max_bars_back`. Drawing coordinates more than ~500 bars into the future fail. TradingView keeps saved input values, so a changed default doesn't migrate.
- When a test run rebuilds ThndrX `dist`, restore it. The dashboard refetches data mid-session, so snapshot the data first.
- Out-of-sample checks (the 60 non-index stocks, the last 12 months) overturned an in-sample "win" twice. Always include them.
- Off-topic: C: has ~9.7 GB free. Pending admin-only steps: `powercfg /h off`, cleanmgr, DISM. Paseo broke on a half-finished 0.18.2 auto-update; fix by running the pending installer to `G:\Paseo`.
