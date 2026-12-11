# Project history (Paseo era, Aug – Dec 2026)

This history was rebuilt on 2026-12-11 from the Claude Code transcripts that Paseo ran
(`~/.claude/projects/*`, agent index `~/.paseo/agents`). Sessions from Aug to Oct have no saved
transcripts. Their work survives only in git and `docs/superpowers/`. Each linked file below is
a detailed summary of one group of sessions.

| File | Period | Topic |
|---|---|---|
| [2026-08_to_12_gann-ichimoku-ratchet.md](2026-08_to_12_gann-ichimoku-ratchet.md) | Aug + Dec 3–4 | Gann rewrite, Ichimoku confirmation, stats panel, ONE ratchet exit (unmerged) |
| [2026-11-01_egx-trust-indicator.md](2026-11-01_egx-trust-indicator.md) | Nov 1–3 | EGX Trust Score indicator, held-out batch protocol A–E |
| [2026-11-20_egx-backtest-and-daily-preset.md](2026-11-20_egx-backtest-and-daily-preset.md) | Nov 20–21 | Node ICT engine, Pine parity, EGX Daily preset, SOF liquidity run, forward scanner |
| [2026-11-23_thndrx-dashboard-one-model.md](2026-11-23_thndrx-dashboard-one-model.md) | Nov 23 – Dec 1 | ThndrX overlays, friend-format tables, dashboard (298 stocks), ONE stop research |
| [2026-11-28_accuracy-research-one-position.md](2026-11-28_accuracy-research-one-position.md) | Nov 28 | Loss autopsy, breakout model, **3 signals / 1 position (ONE)** |
| [2026-11-28_changelog-release-process.md](2026-11-28_changelog-release-process.md) | Nov 28 | CHANGELOG, release-notes/docs-sync skills, PR hook |

## How we got here

1. **ICT + RSI/MA (Aug)**: structure engine, OB/FVG/killzones, scored setups, trade engine, Strategy Tester twin.
2. **EGX Trust Score (Nov 1–3)**: an RSI(2) dip-buy, gated by index trend. Target 80% WR. **Failed out of sample**
   (55.2%, +0.02R/trade). 80% needs TP1 at about 0.2R, which turns expectancy negative. No filter survived held-out batches.
3. **ICT on EGX, Node engine (Nov 20–21)**: the Node port matches TradingView exactly. *Stop on Close Only* was the one change that
   passed out of sample (+0.217R → +0.303R). The EGX Daily preset (stop on close + runner) gave PF 1.80, about 43% WR. That was in-sample.
   The most robust validated number: **plain ICT model, +0.161R/trade on 40 unseen stocks (1,277 trades, about 42–46% WR).**
4. **Loss autopsy (Nov 28)**: ICT EGX Daily had 4,259 trades, 44.5% WR, PF 1.77. **86% of the loss comes from trades stopped before TP1.**
   Price recovery after a stop matches a random-day control (EGP drift), so the stop placement was fine.
   **ICT entries pick winners no better than random. The exit sets the win rate.**
5. **ONE model (Nov 28, PR #16, ict 1.1.0 / thndrx 0.3.0)**: one position per stock. A trade opens on the first of these signals:
   - BO: first close above the prior 120-bar high
   - PB: ICT pullback
   - TR: ICT trail flip

   Exits:
   - sell ⅓ at +3 ATR (limit order, filled on the intraday high)
   - sell the rest on a close below SMA20 (from bar 4)
   - stop on a close at or below entry − 3 ATR
   - close after 120 bars at most

   EGX100 2001–2026: **3,634 trades, 63.7% WR, PF 2.28, net +22,215%, total loss −17,367%, longest losing streak 11**.
   2020+: 65.8% WR. 60-stock holdout: 67.0% WR, PF 2.73.
   **Every set had been seen during research, so all of this is in-sample.** The average loser is about −13%.
6. **Ratchet exit (Dec 3–4, uncommitted, worktree `G:/TVI-ratchet`)**: CAGR went 28.5% → 43.2%, but WR fell 63.7% → 43.7% and the
   losing streak grew 11 → 28. It **failed** on the 60 out-of-sample stocks. Recommendation: keep the fixed target and paper-log the ratchet. The user never decided.

## Standing rules and preferences (from the user, across sessions)

- WR ≥ 65% is required (first milestone 75%). Losses must not rise. Do not cut the number of trades in half to get there.
- A lower WR is not rejected on its own (clarified 2026-12-11). What gets rejected is profit that rests on a few big winners
  while losses pile up ("just more profit, not better trades"). A change that lowers WR passes only if total loss, longest losing streak
  and drawdown don't get worse, it still beats the baseline after removing its top 5% of winners, and it holds out of sample.
- Report every result in the **standard table**: trades, won/lost, WR, PF, total win/loss, net, streaks, DD, base → new
  with 🟢⬆/🔴⬇, with in-sample and out-of-sample rows kept separate. Show R next to %.
- Pre-declare the test protocol before reading results. Never reuse held-out batches. A filter must still win after removing the best stock.
- Never remove existing features or inputs without confirming. Treat the user's screenshot as the spec. New inputs are off by default.
- Pine changes are ported to Node and ThndrX in the same PR. Both READMEs are updated. No push, tag or release without the user's go-ahead.
- Say plainly what is and isn't live on the chart or dashboard.

## Open threads (as of 2026-12-11)

- **Validation of ONE**: no clean out-of-sample test exists. Candidates are the forward log (0 closed trades) and any of the 197 "extra"
  stocks in `data/egx-div-extra` that were never run with ONE (check `extra-dry-run.mjs` first). Walk-forward and parameter-sensitivity tests are not done yet.
- Average loss is high (−13% per loser). Move the stop to breakeven after the first third sells, with 12%-risk sizing: 64.7% WR, PF 2.39.
  This needs approval and would split the forward log into v1 and v2.
- Bear years (2011, 2015, 2019) are negative. There is no regime filter yet.
- The fixed-capital portfolio simulation is not built yet. The summed-% drawdown overstates the real drawdown.
- Unmerged work:
  - `dull-elephant` (298-stock dashboard, 8 commits)
  - `feat/egx-indicator-trust-scores`
  - PR #10 (weekly)
  - the SOF branch
  - the ratchet worktree
  - uncommitted `forward/` files on master
- 13 unexplained engine mismatches on 7 stocks. The ZEOT TP3 mismatch. `verdict-test.mjs` fails. The AlgoAlpha port is waiting on its source.
