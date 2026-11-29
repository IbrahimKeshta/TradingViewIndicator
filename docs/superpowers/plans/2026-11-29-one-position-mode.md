# One-Position Mode on the Chart Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A third Preset value, "EGX Daily · One Position", that draws, counts and alerts the frozen one-position model on TradingView (indicator and Strategy Tester) and on the ThndrX overlay, without changing any existing chart or forward log.

**Architecture:** The Pine script gets a third trade slot (`oneTrade`) placed after the PB and TR open blocks; it listens to their open events and to a 120-bar breakout, and runs its own close-based exit. PB and TR keep running underneath (they are signals) but their drawings and panel rows are hidden in that preset. ThndrX runs the existing Node port (`bo-model.mjs` live mode, as `one-scan.mjs` does) instead of porting the Pine code twice.

**Tech Stack:** Pine Script v6; Node 20 ESM, `node --test`; PowerShell build for the strategy twin; Playwright MCP for the live check.

**Spec:** `docs/superpowers/specs/2026-11-29-one-position-mode-design.md`

## Global Constraints

- The model is frozen as `ONE_CFG` in `tools/backtest/one-scan.mjs` (`{ mode: 'BO|PB|TR', bank: 1/3, tAtr: 3 }`, `sAtr` 3, `maxBars` 120, `look` 120). If Pine and Node disagree, Pine changes.
- Default Preset stays "Custom"; "EGX Daily" behaves exactly as today. No existing default, input id or alert changes.
- No new `plot()`: the indicator is at the 64-plot cap. Draw with `line`/`label`/`table` only.
- No Pine claim of "compiles" until seen compiling on TradingView (CLAUDE.md).
- Pine and ThndrX move together; README.md and README.ar.md change together; CHANGELOG entries under `[Unreleased]` (`ict` minor, `thndrx` minor).
- Run `node --test tools/thndrx/ tools/backtest/ tools/release/ tools/dashboard/` before each commit; the one known pre-existing failure is `tools/backtest/sof/verdict-test.mjs`.

## Review Focus

1. A PB or TR open on the same bar as the ONE slot's own exit: the ONE slot must not reopen on its exit bar (Node frees it from the next bar). Test in Task 1 (`exit bar does not reopen`).
2. Target and stop on the same bar: a close at or below the stop wins over a high at the target (Node checks the stop first). Test in Task 1.
3. Target reached on the 120th bar: the rest exits at that close (`Target, then Time`). Test in Task 1.
4. Missing volume (`na`): treated as 0, so `sma(volume,20)[1] > 0` fails and no signal fires, as in Node. Test in Task 1.
5. Switching Preset back to "EGX Daily" or "Custom" must restore today's chart exactly: PB/TR drawings, panel rows and Strategy Tester trades unchanged. Checked live in Task 6.

---

### Task 1: Node reference for the Pine port (`one-parity.mjs`) and the edge-case tests

**Files:**
- Create: `tools/backtest/one-parity.mjs`
- Modify: `tools/backtest/one-scan.test.mjs` (edge cases)

**Interfaces:**
- Produces: `parseOneLog(text) -> [{ symbol, open, close, src, entry, stop, target, targetHit, reason, exit, pnl }]` (dates `YYYY-MM-DD`, Cairo); `diffOne(tv, port, log) -> { matched, onlyTv, onlyPort, mismatched }` keyed on `open` date, comparing src, close date, reason and entry/target/exit within 1e-6 relative; CLI `node tools/backtest/one-parity.mjs --data <dir> --symbol SYM --log <Pine Logs export.csv>` that runs `runBo(sym, bars, ONE_CFG, { live: true, ictOpens })` (ICT opens built exactly as `runOneUniverse` does) and prints the diff.
- The Pine log line (Task 3 writes it): `ONE,{ticker},{tf},{open yyyy-MM-dd HH:mm},{close yyyy-MM-dd HH:mm},{src},{entry},{stop},{target},{targetHit 0|1},{reason},{exit},{pnl 0.000}`.

- [ ] **Step 1: Write failing tests** in `one-scan.test.mjs`, using the `bars()` helper there:
  - `exit bar does not reopen`: a stop exit on bar j and a fresh BO condition on bar j → no trade opens on j; one opens on j+1 if the condition holds there.
  - `stop wins over target on the same bar`: a bar with `high >= target` and `close <= stop` → reason `Stop`, `targetHit` false.
  - `target on the 120th bar sells the rest at that close`: reason `Target, then Time`, `bars` 120.
  - `no volume, no signal`: all `volume: NaN` → no trades and no open position.
  - `parseOneLog reads the ONE line`: one sample line → the object above with numbers parsed.
- [ ] **Step 2: Run** `node --test tools/backtest/one-scan.test.mjs`. Expected: the four engine cases PASS already (the port is the reference); `parseOneLog` FAILS (module missing). If an engine case fails, stop: the reference itself is wrong and the spec's rule decides.
- [ ] **Step 3: Implement** `tools/backtest/one-parity.mjs` (`parseOneLog`, `diffOne`, CLI). Read the Pine Logs CSV with the same row handling as `parseTradeLog` in `pine-log.mjs` (message column, strip quotes).
- [ ] **Step 4: Run** the tests. Expected: all PASS.
- [ ] **Step 5: Commit** `test(one): edge cases and Pine-log parity tool for the one-position model`.

### Task 2: Pine preset value and resolution

**Files:**
- Modify: `src/ict-rsi-ma-indicator.pine` (lines 72, 123-132, 154 and the drawing/panel gates near 1874-1876, the history-label blocks after 1895, the `statsPanelBlock` calls near 2085-2087)
- Modify: `tools/thndrx/inputs.mjs` (the `presetInput` entry: options and tooltip copied from Pine; `inputs.test.mjs` checks they match)

**Interfaces:**
- Produces (Pine globals): `onePreset` (bool), `egxPreset = presetInput == "EGX Daily" or onePreset`, `useTrailModelIn` (the renamed input) and resolved `useTrailModel = useTrailModelIn or onePreset`, `showPbTr = not onePreset`, `presetTag = onePreset ? " · EGX DAILY · ONE" : egxPreset ? " · EGX DAILY" : ""`.

- [ ] **Step 1:** Add `"EGX Daily · One Position"` to the Preset options; extend its tooltip with one paragraph (what the preset forces, that PB/TR are hidden, the in-sample numbers and the forward-log caveat).
- [ ] **Step 2:** Rename the Trailing Stop Model input variable to `useTrailModelIn` and resolve `useTrailModel` on the next line. Grep that every other read uses `useTrailModel`.
- [ ] **Step 3:** Gate the PB/TR trade levels, trade-history labels, trade panel rows and PERFORMANCE blocks with `showPbTr`. Do not gate their engine, recording, logging or alerts.
- [ ] **Step 4:** Mirror the option and tooltip in `tools/thndrx/inputs.mjs`; run `node --test tools/thndrx/inputs.test.mjs`. Expected: PASS.
- [ ] **Step 5:** Read-back: with Custom and EGX Daily every changed line evaluates exactly as before (write the check down in the commit message). Commit `feat(ict): EGX Daily · One Position preset value (resolution only)`.

### Task 3: Pine one-position slot (engine, stats, log line, alerts)

**Files:**
- Modify: `src/ict-rsi-ma-indicator.pine`: a new section `ONE-POSITION SLOT` right after the TR open block (after line ~1724); the three `alertcondition`s next to the existing ones (~2096).

**Interfaces:**
- Consumes: `onePreset`, `activeTrade`, `trailTrade`, `logTrades`, `testStart` conventions.
- Produces (Pine globals): `type OneTrade` (`src` string, `entry`, `atr`, `stop`, `target` float, `openBar`, `openTime`, `targetBar` int, `reason` string, `exitPrice`, `pnl` float); `var OneTrade oneTrade`; per-bar flags `oneOpenedNow`, `oneTargetNow`, `oneClosedNow`; stats `var int oneN, oneWins`, `var float oneNet, oneWinSum, oneLossSum`; constants `ONE_LOOK = 120`, `ONE_T_ATR = 3.0`, `ONE_S_ATR = 3.0`, `ONE_BANK = 1.0 / 3.0`, `ONE_MAX_BARS = 120`, `ONE_COMM = 0.30`, `ONE_MIN_BAR = 260`.

- [ ] **Step 1:** Global series, computed on every bar: `oneAtr = ta.sma(ta.tr(true), 14)`, `oneHi = ta.highest(high, ONE_LOOK)`, `oneSma20 = ta.sma(close, 20)`, `oneVol20 = ta.sma(nz(volume), 20)`.
- [ ] **Step 2:** Exit first (only when `onePreset` and `barstate.isconfirmed` and the slot holds a live trade opened on an earlier bar), in the spec's order: phase A (no target yet): close <= stop → `Stop`; else high >= target → `targetBar := bar_index` (and if `bar_index == openBar + ONE_MAX_BARS`, close the rest at this close, reason `Target, then Time`); else the cap bar → `Time`. Phase B (bars after `targetBar`): close <= stop → `Target, then Stop`; else `bar_index > openBar + 3 and close < oneSma20` → `Target, then Trail`; else the cap → `Target, then Time`. Exit price = `ONE_BANK * target + (1 - ONE_BANK) * close` after a target, else `close`; `pnl = 100 * (exit / entry - 1) - ONE_COMM`. Update the stats; set `oneClosedNow`.
- [ ] **Step 3:** Free the slot on the bar after it closed (the same pattern as the PB/TR "free each slot" block).
- [ ] **Step 4:** Open (only when `onePreset`, `barstate.isconfirmed`, the slot is empty and was not closed this bar): `bo = bar_index >= ONE_MIN_BAR and close > oneHi[1] and close[1] <= oneHi[2]`; `pbNow` = `activeTrade` opened on this bar with side long; `trNow` = same for `trailTrade`; plus `oneAtr / close >= 0.005` and `oneVol20[1] > 0`. Source priority BO, PB, TR. Stop = `close - ONE_S_ATR * oneAtr`, target = `close + ONE_T_ATR * oneAtr`. Set `oneOpenedNow`.
- [ ] **Step 5:** `if logTrades and oneClosedNow`: `log.info` the `ONE,` line of Task 1 (times with the same `str.format_time` format and `syminfo.timezone` as `logTrade`).
- [ ] **Step 6:** Alerts: `alertcondition(oneOpenedNow, title = "One Position: Buy", ...)`, `alertcondition(oneTargetNow, title = "One Position: Target (sell 1/3)", ...)`, `alertcondition(oneClosedNow, title = "One Position: Exit", ...)`, messages naming {{ticker}} and pointing to the chart for the levels.
- [ ] **Step 7:** Read-back against Node `exitAt` / `signal` line by line (bar indices, `>=` vs `>`, the `[1]`/`[2]` offsets, stop-before-target). Commit `feat(ict): one-position slot under the EGX Daily · One Position preset`.

### Task 4: Pine drawings and panel block

**Files:**
- Modify: `src/ict-rsi-ma-indicator.pine`: the `barstate.islast` redraw block (~1866-1876), the history-label section (~1895), the panel (`table.new` row count ~2056, the stats blocks ~2085).

**Interfaces:**
- Consumes: `oneTrade`, `oneOpenedNow`, `oneTargetNow`, `oneClosedNow`, the `one*` stats, `showTradeLevels`, `showTradeHistory`, `showStatsPanel`.

- [ ] **Step 1:** Live levels (redrawn on the last bar, tracked in `tradeLines`/`tradeLabels` like the others): entry, stop, and target until `targetBar` is set; after the target, the SMA20 line drawn as one `line` from `targetBar` to the last bar at the current `oneSma20` value, labelled "Exit on a close below SMA20".
- [ ] **Step 2:** Persistent labels when `showTradeHistory`: at open `"BUY · " + src`; at the target bar `"1/3 at target"`; at the exit `"+x.x% · reason"` (green if pnl > 0, red otherwise), anchored at the exit price.
- [ ] **Step 3:** Panel block "PERFORMANCE · ONE POSITION" (when `onePreset and showStatsPanel`): closed trades, wins, win rate, net %, profit factor (`oneWinSum / -oneLossSum`), average %, and the open position (entry, stop, target or "1/3 sold", bars held of 120). Add its row count to the `table.new` total.
- [ ] **Step 4:** Read-back: no new `plot()`, every new label/line is either tracked for deletion or intentionally persistent like the existing history labels. Commit `feat(ict): draw the one-position trade and its PERFORMANCE block`.

### Task 5: Strategy Tester twin

**Files:**
- Modify: `src/strategy-layer.pine` (the `btModelInput` options and a one-position branch)
- Regenerate: `src/ict-rsi-ma-strategy.pine` via `powershell -NoProfile -ExecutionPolicy Bypass -File tools/build-strategy.ps1`

**Interfaces:**
- Consumes: `oneTrade`, `oneOpenedNow`, `oneClosedNow`, `onePreset`.
- Produces: Backtest Model value `"One Position"` (only meaningful with the One Position preset; with any other preset it sends no orders and the backtest panel says why).

- [ ] **Step 1:** On `oneOpenedNow`: size as the existing branches do (from `entry - stop`), `strategy.entry("ONE", strategy.long, qty)`; at the same time `strategy.exit("ONE-T", "ONE", qty = btLots(qty / 3), limit = btTickUp(target))`.
- [ ] **Step 2:** On `oneClosedNow`: `strategy.close("ONE")` (process_orders_on_close fills it at this close, the engine's exit price); cancel `ONE-T` if it never filled.
- [ ] **Step 3:** Rebuild; run `build-strategy.ps1 -Check`. Expected: "up to date". Commit `feat(ict-strategy): One Position backtest model`.

### Task 6: ThndrX port

**Files:**
- Modify: `tools/thndrx/inputs.mjs` (`resolveConfig`: `onePreset` → `PRESETS['egx-daily']` + `useTrailModel: true`, `presetTag`), `tools/thndrx/render-plan.mjs` (`runPlanEngine` also runs the one-position model; `addLiveTrades`/`addTradeHistory` draw it and skip PB/TR when `onePreset`), `tools/thndrx/panel.mjs` (the block), `tools/thndrx/VERSION` (0.3.0)
- Test: `tools/thndrx/render-plan.test.mjs`, `tools/thndrx/panel.test.mjs`

**Interfaces:**
- Consumes: `runBo`, `prepBo` (`bo-model.mjs`), `ONE_CFG` (`one-scan.mjs`); the ICT `res.opens` for PB/TR bars, built exactly as `runOneUniverse`.
- Produces: `runPlanEngine` returns `one: { rows, openPos } | null`; `resolveConfig` returns `onePreset`.

- [ ] **Step 1: Failing tests:** with `presetInput: 'EGX Daily · One Position'` on `test-bars.mjs` bars, the plan has no PB/TR trade items, has the ONE levels for `openPos` and one history label per closed ONE trade, and the panel has a "PERFORMANCE · ONE POSITION" header; with "EGX Daily" the plan equals today's (snapshot of item counts).
- [ ] **Step 2:** Run `node --test tools/thndrx/`. Expected: the new tests FAIL.
- [ ] **Step 3:** Implement; rebuild with `node tools/thndrx/build.mjs`.
- [ ] **Step 4:** Run `node --test tools/thndrx/`. Expected: PASS. Commit `feat(thndrx): EGX Daily · One Position preset on the ICT overlay`.

### Task 7: Docs, CHANGELOG, docs-sync

**Files:** `README.md`, `README.ar.md` (the Preset section and the forward-test paragraph), `CHANGELOG.md` (`ict` and `thndrx` `[Unreleased]` → Added), `tools/thndrx/README.md`, `tools/backtest/README.md` (`one-parity.mjs`).

- [ ] **Step 1:** Write the user-facing text: how to choose the preset, what the chart shows, the three alerts, the Strategy Tester choice, the numbers with the forward-log caveat. Arabic mirror in the same commit.
- [ ] **Step 2:** `node tools/release/changelog.mjs check`. Expected: consistent.
- [ ] **Step 3:** Run the `docs-sync` skill. Commit `docs: one-position preset`.

### Task 8: Live check on TradingView (with the user)

- [ ] **Step 1:** Paste the indicator into the Pine editor (Playwright recipe in memory `pine-has-no-test-framework`); expected: compiles with no error. Same for the strategy twin.
- [ ] **Step 2:** On COMI, ETEL, SWDY, MPRC and OCDI daily (dividend-adjusted), Preset "EGX Daily · One Position", Log Closed Trades on: export the Pine Logs, run `node tools/backtest/one-parity.mjs --data G:/TradingViewIndicator/data/egx-div --symbol SYM --log <csv>`. Expected: every trade matched; any mismatch is explained (data revision) or fixed in Pine.
- [ ] **Step 3:** Switch the Preset to "EGX Daily" and "Custom": the chart and the panel look exactly as before (Review Focus 5). Screenshot both for the PR.
- [ ] **Step 4:** Commit any Pine fixes with the parity output in the message; then the PR (docs-sync line in the body).
