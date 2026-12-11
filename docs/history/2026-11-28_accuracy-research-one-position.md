# Summary E — Paseo session jubilant-shark (722e5d6a), 2026-11-28 → 2026-11-30
Topic: ICT loss autopsy → win/loss search → breakout (BO) model → "3 signals, 1 position" model → Pine/ThndrX preset "EGX Daily · One Position", released as ict 1.1.0 / thndrx 0.3.0 (PR #16).

## 1. Timeline
- **11-28 14:22** User gives context (master 6ac51a3, PRs #10–15 merged; ICT EGX Daily 4,258 tr / 44.5% / PF 1.78; SOF liquidity run long PF 5.06 but ~30% stop, 6-month holds; 67 unadjusted restructurings in 44 stocks excluded via `jumpDays`/`spansJump`). Six open threads offered. AI: forward log has 0 closed trades (ZEOT, ICFC open); suggested risk-based sizing first.
- **15:16** User asks to break down every losing trade (was stop worth it? did price later hit TPs? are runners just months/years-open trades?). Built `tools/backtest/loss-autopsy.mjs`, report `docs/backtests/2026-11-28-ict-loss-autopsy.md`, `2026-11-28-ict-losers.csv`.
- **16:02** User: make wins bigger than losses without cutting trades; rethink entries/exits/trailing; add confirmations. Brainstorm; AI found 60 EGX stocks outside EGX100 never touched by ICT (SOF final-exam set, `helpless-zebra/data/sof/egx-final`) as clean holdout. Clarified TPs are structural (swing highs ≥1R), not ATR.
- **17:07** Win/Loss search (engine options off by default, hash-checked defaults). Winner: no partial exits + TR chandelier 2.5 ATR + Internal trail. Per-stock before/after table (83 better/18 worse). Saved `docs/superpowers/plans/2026-11-28-ict-win-loss-search.md`, `docs/backtests/2026-11-28-egx100-per-stock-before-after.md`.
- **18:15** User rejects it (more profit, worse win rate = not better trades). AI conceded wrong metric; saved user's definition to memory. Spawned Fable (5.1) research agent on pre-2020 only (TUNE 2001–14 / VAL 2015–19); work in `%TEMP%\fable-wr\`.
- **19:01** One-shot test of breakout finalists F1/F2/F2b (`tools/backtest/breakout-test.mjs`, `docs/superpowers/plans/2026-11-28-breakout-model-test.md`): accuracy held, net lower → not adopted.
- **19:10** User shows friend's table (74.8% WR). AI analysed friend's code: profit-locks + adds. Tested locks on ICT (`docs/backtests/2026-11-28-ict-profit-locks.md`).
- **19:24–19:51** BO v2 (15 ideas incl. user's "hidden gems", triple RSI, AlgoAlpha-like continuation): none passed.
- **19:58–20:12** "One script one trade" search (120 combos) narrowly failed trade-count; user then cancelled "one trade", meant combining confirmations. PB+TR+BO with BO exit, 3 positions → 63.7%.
- **20:37** User: 3 positions per stock too hard to monitor → "3 signals, 1 position per stock" model; per-stock table `docs/backtests/2026-11-28-egx100-per-stock-one-position.md`; three-signal table `docs/backtests/2026-11-28-three-signals-standard-table.md`.
- **21:35** Forward log for the model (`forward/one-position-log.json`, `one-position-latest.md`, start 2026-11-29) wired into `scan-egx.mjs` + dashboard EOD; 5 unit tests.
- **22:39–00:08** User wants it on chart. Design `docs/superpowers/specs/2026-11-29-one-position-mode-design.md`, plan `docs/superpowers/plans/2026-11-29-one-position-mode.md` (8 tasks), Node parity tool `one-parity.mjs`, Pine preset, strategy twin, ThndrX port, docs; live TradingView check via Playwright.
- **11-29 10:04** Dashboard started in own console; user said page looked old → added "One position" section to dashboard page/state().
- **11-29 23:50** PR #16 opened; user "lets release" → ict 1.1.0, thndrx 0.3.0. **11-30 00:01** user merged; tags `ict/v1.1.0`, `thndrx/v0.3.0` + GitHub releases created on 1bf0db9; G: on master; dashboard running from G: `start.cmd`.

## 2. Key results (EGX100 = 101 EGX30/70 stocks, div-adjusted daily, 2001–2026-11-26, % of entry, full position, summed)
- **Baseline ICT (PB+TR):** 4,259 tr, 44.5% WR, PF 1.77, +2.97%/tr, total win +28,954%, loss −16,323%, net +12,631%, streak 34, maxDD −616%, avgW +15.27% / avgL −6.91% (W/L 2.21), 0.438R. PB 2,316/43.4%/1.83; TR 1,943/45.9%/1.69. Pre-2020 2,001/42.6%/PF 1.70; 2020+ 2,258/46.2%/1.85. 60 holdout stocks: 2,953/47.1%/2.06/net +11,767%.
- **Loss autopsy:** 2,363 losers; stopped before TP1 1,858 (−14,068%, 86%); CHoCH exit pre-TP1 313 (−1,818%); lost after TP1 192 (−437%). Median loser −6.1%, winner +10.8%. 1,054 losers had been ≥+0.5R, 432 ≥+1R. After stop (60d): 16% shakeout, 23% TP1 after −9% more, 50% fell ~22% more, 11% drift. Random-day control did better (42.6% vs 38.9% reach) → post-stop recovery is EGX EGP drift, stop is fine. ≤20-day holds: 402W/1,908L; >1-year holds only 0.7% of wins; without top-50 winners PF 1.51. 11 open trades excluded (SDTI +278%).
- **No-partials variant (REJECTED by user):** tune 36.1%/PF 2.20/W/L 3.90; 2020+ 38.6%/2.44; holdout 41.0%/2.82; EGX100 4,611 tr, 37.4% WR, net +27,688%. Same-entry check: losers 2,363→2,680, no loser became winner.
- **Fable research (pre-2020):** ICT entries ≈ random days at fixed exits (1R/1R/20 bars: 58.8% vs 58.6%). Meta-label top 50%: VAL 46.9%. F2 (120d high, vol>1.5×, hybrid exit): TUNE 700/75.4%/PF 2.91; VAL 383/70.5%/2.23.
- **Breakout one-shot OOS (validated once):** EGX100 2020+: F2b 1,144/73.7%/PF 2.79/net +6,895% vs ICT +7,100%; F2 72.9%; F1 73.6%. Holdout: F2b 1,531/71.9%/2.64/net +8,118% vs +11,767%. Next-open 70.9–73.4%. Failed net rule → not adopted.
- **Friend's table:** "Real ≥1%" wins only 38.8–41.0% on his main rows (66% row 5) vs ICT 42.5%; his net includes up to 3 adds. Locks on ICT: WR 55–62% but net −22–45%.
- **One-trade search (BO, ⅓ at +3 ATR, rest SMA20, 3-ATR close stop):** EGX100 2020+ 1,091/66.7%/2.75/net +8,614%; holdout 1,444/67.4%/2.82/+10,634%; failed trades ≥50% (48.3%/48.9%).
- **3 signals, 3 positions:** EGX100 5,747/63.7%/PF 2.21/net +34,156%/loss −28,126%/streak 12/DD −1,338%.
- **ADOPTED — 3 signals, 1 position:** EGX100 full 3,634 tr / 2,315W / 1,319L / **63.7%** / PF 2.28 / loss −17,367% / net +22,215% / streak 11 / DD −828%. Pre-2020 1,920/62.0%/2.12/+10,540%; 2020+ 1,695/65.8%/2.50/+11,709%; holdout 2,282/67.0%/2.73/+15,583%. 76 stocks better/25 worse; WR up in 95. **All sets had been looked at before → in-sample-ish; forward log is the only clean test.** (AI later quoted "+6.11%/trade" as benchmark.)
- **Live parity on TradingView:** COMI 75/75, ETEL 56/56, SWDY 49/49, MPRC 59/59, OCDI 56/56 (295/295; OCDI panel 80%, +782.5%); PB/TR 372/372 unchanged; EGX Daily OCDI 40/40.
- **Forward log 11-29:** one-position 0 trades (14 pre-start positions not counted); ICT logged EMFD TR @12.50 (stop 11.871, TP1 13.70).

## 3. Failed / rejected ideas
- Breakeven at +0.75/1/1.5R (cuts winners more); ATR-based targets; re-entry after stop + lower min-risk; score≥6 longer hold (beaten); no CHoCH after TP1 (−14% trades); no partials (user: "just more profit, not better trades").
- Entry filters on ICT (all historic: index trend, AVWAP, displacement, SMA200, ADX, RSI, volume, weekly SMA30, score, Require Confirmation); meta-labelling; breadth gates; PB+TR agreement; RSI2/mean-reversion (no edge on EGX); capitulation (70% but ~no profit); breakout retest; stretched-below-SMA20.
- BO v2: pyramid adds (WR→60–65%), bank ⅓, SMA50 trail, ICT entries near highs, continuation, bear-market block (loses "gems": 139 trades 64% WR +489%), squeeze/RS/OBV, triple RSI (removed 5 of 1,348), stacking all confirmations (1,018 tr, 71.5%, net halved).
- Friend's profit locks on ICT; trader-skill GitHub pack (US-only; only sizing idea useful).
- Early partial exit thread #4 skipped (like failed time stop).

## 4. Design decisions & rules
- Pre-registered pass rules written to repo before any run; tune pre-2020, check 2020+, one-shot 60-stock holdout; no re-tuning after.
- New engine options off by default; trade-hash snapshot proves defaults unchanged.
- Report R next to % (% rewards wide stops); exclude jump-spanning trades.
- Model frozen at forward-log start; if Pine disagrees, fix Pine not model.
- One-position rules: entry = first of BO (first close > prior 120-bar high) / PB (FVG/OB, score ≥5/7) / TR (2-ATR chandelier flip); BO wins ties; other signals ignored while open; ATR ≥0.5% of price; vol SMA20>0; 260-bar warmup; entry at signal close. Exit: ⅓ at +3 ATR, rest on close < SMA20 (from bar 4), stop close ≤ entry−3 ATR, 120-bar cap.
- Pine: new Preset value (default stays Custom); no new plots; single `alert()` ("Any alert() function call") because 3 alertconditions broke 64-plot limit; log "Target+Trail" (comma broke CSV); "Enable Trailing Stop Model" name kept; `ONE_CFG` in `bo-model.mjs`; minor versions (ict 1.1.0, thndrx 0.3.0).

## 5. User preferences / corrections
- "Better trade" = higher accuracy: WR ≥70% target (later accepted ≥60%), never below 44.5%, with higher net, minimal losses, no halving of trade count. Hates gains that come only from bigger winners with worse WR.
- Wants full standard tables (trades, won/lost, WR, PF, total win/loss, streaks, DD) and per-stock lists with 🟢⬆/🔴⬇.
- Wants one script, one position per stock—can't monitor 3 parallel model trades. Clarified "one trade" meant combining confirmations.
- Open to new indicators; raised "hidden gems" in bear markets (proved right), triple RSI, AlgoAlpha (source never pasted).
- Pushes back hard when results aren't visible ("you sure you applied the latest? no way", "its the old one") — AI should state clearly what is/isn't on his chart/dashboard. Sometimes writes in Arabic; wants quick answers.
- Prefers real Chrome/desktop app; Playwright needed manual login.

## 6. Open threads
- User must paste new Pine into saved ICT-RSI-MA, set Preset "EGX Daily · One Position", turn TradingView Autosave back on, create "Any alert() function call" alert; accept ThndrX 0.3.0 in Tampermonkey. (Unclear if done.)
- Forward log judging (one-position from 2026-11-29; ICT from 11-21) after a few dozen closed trades (~3 trades/week expected).
- Fixed-capital portfolio simulation (EGP budget, per-position cap, cash buffer) recommended but not built (thread #3).
- Untouched threads: ICT+SOF combo, looser ICT runner (superseded), Essential plan intraday/Bar Replay check, ThndrX SOF side-by-side.
- `tools/backtest/sof/verdict-test.mjs` still fails `node --test` (offered rename, not done).
- AlgoAlpha exact port pending source; friend's trade list request not pursued.

## 7. Lessons & pitfalls
- ICT entry has ~no selection power vs random at fixed exits; WR is set by exit geometry + EGX EGP drift. Breakout near highs is structurally accurate (random near-52w-high days already 67–75%).
- Post-stop "recovery" is market drift, not bad stops — always use random-day controls.
- Profit-lock "wins" of a few tenths % inflate WR; compare "Real ≥1%". Adds inflate net %.
- Holdout sets are now all burned for this model family; only forward log is clean. ~330 looks in Fable search → selection flattering.
- Bigger per-loss (~−12/−13% with 3-ATR stop); bear years (2011, 2015, 2019) negative; summed-% DD deeper; real capital sim may differ.
- Engine `riskAtr` field computed at close bar leaks outcome (excluded from meta-label).
- Bug fixed: target hit on exactly bar 120 never exited (~1/2,500 trades).
- Pine: `alertcondition` counts toward 64-plot limit; runtime error shows as red "!" in legend; Playwright login mid-page leaves inert scratch chart → reload; TradingView one session per account; turn Autosave off before testing; test copies vanish on reload — say so explicitly.
- Tooling: node not on PATH (fnm alias); shell escaping/CRLF broke patches → use Write tool; ThndrX tests rebuild `dist/` (revert line-ending-only diffs); background commands die after 2h → launch dashboard in its own console.
