# Session summary A — Paseo worktree `lawful-scorpion` (2026-11-01 → 2026-11-03)
Source: `2026-11-01_lawful-scorpion_a9e96883.md`. Branch ended up as `feat/egx-indicator-trust-scores` (renamed externally from `lawful-scorpion`), not pushed/merged; latest noted commit `f9c70fd`.

## 1. Timeline
- **11-01 23:45** — User asks for a new EGX indicator: reads index + stock, trust score per trade, EGX30/EGX70 mapping, index trend in decision, backtested on TradingView to ≥80% accuracy. Brainstorm answers: 80% = win rate (T1 before stop) **and** positive R after costs, out-of-sample; all TFs, daily first; long only + exit warnings; built-in lists + override; split by time and symbol; max 3 rounds then report honestly. Chose approach A (RSI(2) dip-in-uptrend, index-gated) over breakout (35–50% WR) or both.
- **11-02 00:09** — Spec committed `docs/superpowers/specs/2026-11-02-egx-trust-indicator-design.md` (`cd0a6a0`). User: "approve continue by yourself… if you hit quota limit continue after its reset". Plan written, executed subagent-driven (haiku/sonnet implementers, sonnet/opus reviewers, ledger `.superpowers/sdd/2026-11-02-egx-trust-indicator/progress.md`, 20 rulings).
- **11-02 01:08** — Opus final review found optimistic Total R biases (C1, C2) + Tuning/Test leak (I1); fixed. Session limit hit; user annoyed it stopped.
- **11-02 07:20** — Built `src/egx-trust-indicator.pine` (539 lines) but couldn't run (plan cap). **09:47 "try now"** → live run worked. Round-1 grid + validation → v1 FAIL (55.2% OOS).
- **11-02 21:08** — "design another way or combine more indicators… raising target with trailing stop" → v2 (profit-first, filters, wider exits) → FAIL on R bar.
- **11-02 22:49** — "add the index part to our ICT script and backtest" → bounded change to `src/ict-rsi-ma-indicator.pine`: index gate, costs, tick floor, Tuning/Test split (approved with **costs off by default**). Confirmation passed tuning, FAILED on batch D.
- **11-03 20:14–20:27** — "so what we did is barely increased win rate?" → honest no. VWAP Q → anchored VWAP recommended over anchored volume profile. Keep building on the index-gated branch (not a fresh script). AVWAP tested → not kept.
- **11-03 21:21** — Longer-runner exits tested → failed batch E (one-stock effect). **22:18** Re-tested same code on 20 fresh EGX70 stocks (pre-declared final) → PASSED.
- **11-03 23:20** — VLMRA diagnosis (why trades fail).

## 2. Key results (all daily, after costs 0.1%/side + 2 EGP/order unless noted)
**v1 EGX Trust (RSI<15, T1 0.75R; win = T1 hit):**
- Grid 9 combos RSI{5,10,15}×T1{0.5,0.75,1.0}; combo1 (RSI5,T1 0.5) 63.3% WR / 327 trades / −4.71R; best tuning WR ~65% only with negative R.
- Tuning (15 charts, pre-2024): 762 trades, 56.0%, +31.1R, 9/15 positive.
- **OOS (15 charts 2024+ & 10 unseen full history): 973 trades, 55.2%, +18.4R (≈+0.02R/trade), 13/25 positive. FAIL.**
- MFE: only ~83% (82.9%) of trades reach +0.2R → 80% WR needs T1≈0.2R → negative R. Trust score factors each 52–58% WR; High band 56.9% vs ~55% overall → non-predictive.
**v2 (win = net R>0; RSI<15, T1 1.0R, trail 3.5 ATR, filters off):**
- Tuning: T1 1.0R/3.5ATR +0.170R/trade vs +0.124; T1 1.5R/3.5ATR +0.242R but 45.6% WR (excluded by ≥50% rule).
- Filters Δavg R: Index Up −0.001, weekly trend +0.008, ADX≥20 −0.002 → all dropped (bar +0.03). Neutral-index trades won 52.5% vs Up 57.3% (198 trades) — didn't translate.
- **Batch C (10 unseen): 442 trades, 51.6% WR, +0.055R/trade (+24.5R), 7/10 positive. FAIL (needed +0.15R).** Tuning charts 2024+: +0.254R (bull market, seen data — not counted).
**ICT script (long only, costs on, 10-tick min risk), tuning 15 charts pre-2024:**
- Baseline 513 tr / 42.3% / +0.123 (total +63.23R) / 10/14; +Index gate 472 / 42.8% / +0.152 (+0.029, not kept); +Require Confirmation 479 / 52.4% / +0.382 / 14/14; Both 441 / 52.4% / +0.388.
- **Batch D (10 unseen): baseline 397 / 42.1% / +0.084 / 6/9; Confirmation 398 / 42.2% / +0.074 / 7/9 → Confirmation FAIL** (earlier "Confirmation works on EGX" memory corrected).
- AVWAP (tuning): 502 / 42.4% / +0.127 (+63.95R) → +0.004, not kept; removed only 11 trades.
- Runner exits (tuning): Runner 417/40.5%/+0.192; Major tier 509/42.2%/+0.128; Runner+Major 398/40.2%/+0.228; **Runner+Major+Trail From Entry (pick) 366/35.5%/+0.309**.
- Batch E (10 fresh; AIHC missing on TV → ARCC): baseline 276/40.9%/+0.092/4/8; pick 205/33.2%/+0.136/4/8 → FAIL (breadth); DAPH alone −1.25→+17.76R; ex-DAPH pick +0.066 vs baseline +0.131.
- **Retest, 20 fresh EGX70 (validated, pre-declared final): plain 604/45.9%/+0.243/+146.5R/17/19; pick 456/41.0%/+0.363/+165.4R/16/18 → PASS all 4 rules** (+0.120 lift; ex-best-stock still +0.087). Better on only 9/20 stocks; total R +13%, trades −25%.
- **Most robust number: plain ICT model +0.161R/trade over 40 unseen stocks, 1,277 trades, WR ~42–46%.**
**VLMRA (single stock, descriptive only):** pullback 17 tr/47%/−0.40R; trail 19/37%/+1.43R; total +1.02R. Longs +4.52R (23), shorts −3.50R (13). Long-only +6.53R; +costs +5.54R; +Confirmation off +6.02R; Stop-on-Close off −0.92R; runners +3.20R. 20/21 losers never reached +1R; 3 TP3 trades +12.1R vs other 33 −11.1R. By year: 2023 +10.9, 2022 −4.9, 2024 flat, 2025 −2.6, 2026 −1.5. Grade A −2.34R vs B +1.92R.

## 3. Failed / rejected ideas
- 80% WR target: structurally unreachable for dip/pullback entries (needs T1≈0.2R → losses dominate).
- Trust score / confluence score (6 equal factors): non-predictive, same as ICT score earlier.
- Filters: index trend (v2 and ICT), weekly 30-wk trend, ADX≥20, Require Confirmation (in-sample only), anchored VWAP (redundant with existing trend structure — price nearly always above AVWAP from 20-bar-confirmed low).
- Anchored volume profile: rejected pre-test (4+ params, = support-location idea which already failed, coarse on daily/thin EGX70 volume) — better as visual tool.
- Session VWAP: meaningless on daily.
- Breakout model: not built (35–50% WR); kept as "option B" for a future new entry type.
- Closer targets to lift WR: always cost R. Runners on choppy stocks (VLMRA) hurt.
- Offline backtest: Yahoo has EGX stocks but no indices.

## 4. Design decisions & rules
- Pre-declared protocol before any run; pick committed before test reads; tuning = 15 charts pre-2024; held-out batches never reused (A–E used; 18 EGX70 names held back for option B). Keep rule: filter must add ≥+0.03R/trade on tuning (≥150/300 trades). Added rule: must still win after removing best stock.
- Max rounds; stop when no tuning evidence justifies a change (avoid curve-fitting).
- Win definitions: v1 T1-hit; v2/ICT net R>0. Profit-first preferred over WR.
- Conservative fills: stop-first when bar hits both; breakeven tested on T1 bar (C1); trail uses previous bar ATR (C2); stops floor-rounded to tick (epsilon); min risk max(0.5 ATR, 10 ticks); trades straddling Test Start excluded from both columns (I1).
- Setup re-arm (fresh oversold restarts 3-bar window, capped 5 bars); trend gate only at setup; trend exit only after trade was above SMA50; zero volume fails liquidity.
- EGX70EWI history starts mid-2020 → EGX30 proxy before, shown in panel.
- New ICT options all **off by default** (Require Index Trend, Apply Costs, Min Risk ticks, Test Start, Require/Show Anchored VWAP) so published script behaviour is unchanged. Build on same script, publish as update not new script.
- Recommended EGX daily settings: Long Trades Only, Apply Costs, Min Risk 10 ticks always; runners (Runner no exit at TP3 + Trailing Tier Major + Trail From Entry) optional; leave Confirmation/Index/AVWAP off; keep Stop on Close Only on.

## 5. User preferences / corrections
- Wants autonomy: "continue by yourself", pick correct model per task, **resume after session-limit resets** (scolded: "i told you if you hit session limit continue after reset").
- "next time press connect" — on TradingView "Session disconnected", reconnect without asking.
- Asks blunt checks ("so what we did is barely increased win rate?") — wants honest numbers; clarifies ambiguous options ("in option 2 you try the same code on larger set not a new option right?" — AI had conflated two options).
- Approves terse ("go", "hmm try it"). Prefers costs off by default on published script.
- Standing: don't remove user's indicators; protect the single saved layout (Autosave off during tests, reload-discard, Autosave back on); update README.md + README.ar.md with code changes; don't push/merge without asking; commit trailer `Co-Authored-By: Claude Opus 5.5`.

## 6. Open threads
- Option B: genuinely new entry type (e.g. breakout) on the 18 held-back unseen EGX70 stocks.
- Verify ICT script loads on non-EGX intraday chart (e.g. BTCUSDT 5m) — not done.
- Bar Replay hand-check of trades — not done.
- Branch not pushed/merged; SDD workspace not deleted; confirm published script == master.
- VLMRA layout reopened on 1h — offered to rerun analysis on 1h if intended.
- Ideas floated: relative-strength ranking/portfolio approach; different timeframe/market. Minor text gaps (Test Start tooltip, README log fields re straddles).

## 7. Lessons & pitfalls
- TradingView: symbols `EGX_DLY:EGX30`, `EGX_DLY:EGX70EWI`; constituents from egx.com.eg LIST_DATE 2026-11-01. Guest can't add scripts; Basic plan blocks new layouts & data export (but "Add to chart" unexpectedly worked with 11 scripts); one session per account (another window disconnects bot).
- Pine: 64-plot cap → runtime RE10140 (grep undercounts; removed 12 then 3 DBG plots — ICT now at limit); `and` doesn't short-circuit → nest ifs for UDT field reads; `time[bar_index - openBar]` can exceed max_bars_back 5000 → store openTime on trade; `ignore_invalid_symbol=true` on index requests; table.merge_cells once; HTF via `close[1]`+lookahead_on; `Require HTF Bias` with 1D HTF on 1D chart is a no-op.
- Automation: hide-all toggles flipped/synced from user's other session; stray click switched chart to 1M with autosave; paste missed editor focus (use focus guard); `globalThis` not shared across runs → `window.__CFG`; Data Window closes on reload; stale reads → wait for symbol match; settings headings are upper-case; legend collapse hides settings; held-out numbers accidentally exposed once (COMI/ORWE) — disclosed, reader strips Test fields in tune mode.
- Pine Logs export reproduced panel totals exactly (log R to 6 decimals).
- Every in-sample filter gain faded OOS; small samples (10 stocks) dominated by one trend stock — use ≥20 stocks and an ex-best-stock rule.
- EGX shorting mostly impossible; shorts drag results.
