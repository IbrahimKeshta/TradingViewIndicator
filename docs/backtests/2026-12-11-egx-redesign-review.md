# EGX redesign program: skeptic review (2026-12-11)

Scope: the three tracks (`research/rd-selection`, `research/rd-pullback`, `research/rd-breakout`), the coordinator's EXAM run, and
the protocol `2026-12-11-egx-redesign-protocol.md` (c387734). Probe script: `tools/backtest/rd-audit.mjs` (this branch).
The track branches were not modified.

```bash
export PATH="/c/Users/PC/AppData/Roaming/fnm/aliases/default:$PATH"
node tools/backtest/rd-audit.mjs --data G:/tradingViewIndicator/data/egx-div      # imports the track simulators from the track worktrees
```

**Labels.** Everything in sections 5–7 is **POST-EXAM and informational**. It uses EGX100 (EGX30/EGX70, 101 stocks), all years,
which every track saw while designing, so it is in-sample. It cannot change a verdict under the protocol. It only tells us how
much to trust one.

## Summary

| # | Check | Result |
|---|---|---|
| 1a | Finalists committed before CONFIRM | **OK** |
| 1b | No EXAM symbols loaded during discovery / confirm | **OK** (low note: no guard flag in two CLIs) |
| 2 | Look-ahead (pivots, SMA/ATR, EGX30 regime, windows, liquidity) | **OK** (low note: measurement races run up to 120 bars past 2020-01-01) |
| 3 | Fill realism: same-bar ordering, target buffer, break-even timing | **OK** (ordering is conservative; 1 ambiguous bar in 3,781 breakout trades) |
| 3b | Fill realism: entry at the signal close, no slippage | **ISSUE (medium)**: breakout F2 loses 4.5 WR points under next-open + slippage, ONE 0.9–2.0 |
| 4 | EXAM re-run reproduces the coordinator's numbers | **OK** (exact). **ISSUE (low)**: the EXAM output files were not at the stated path |
| 5 | Risk-normalized comparison | Informational: breakout F2 ≥ ONE in the equity simulation; pullback F2 ≈ ONE at a lower drawdown |
| 6 | Report arithmetic / labels | **ISSUE (low)** ×3: reversed "traded / net-profitable" label; two pullback headline ranges wrong |

No high-severity issue. **No verdict changes.**

## 1. Protocol integrity

**1a. Commit order: OK.**

| Track | Finalists commit | CONFIRM commit | CONFIRM output written (scratch file mtime) | Code changed between the two commits |
|---|---|---|---|---|
| selection | a6c302f 04:05:58 | 99eb5a4 04:06:55 | `rdsel/conf.md` 04:06:09 | none (`git diff a6c302f 99eb5a4 -- tools/backtest/rd-selection.mjs` is empty; README only) |
| breakout | 02964ab 04:09:01 | 2c3e2cf 04:09:45 | `rdb/confirm.md` 04:09:13 | none (`git diff 02964ab 2c3e2cf -- tools` is empty) |
| pullback | 60aab0a 04:13:03 | 9f1c387 04:13:56 | `rdpb/confirm.md` 04:13:21 | none (`git diff 60aab0a 9f1c387 -- tools` is empty) |

- Each finalist commit holds the report with "PENDING / Pending: written after the single CONFIRM run". `git show` of these commits
  contains no CONFIRM-1/2 figures (grep for confirm/2020 lines shows only set definitions and pending markers).
- Each track's scratch folder holds exactly one confirm output, written 11–18 s after the finalist commit.
- Limit: git cannot prove that no confirm run happened before the commit. The timestamps and the single confirm file are consistent
  with one run after the commit.
- Variant counts: selection 32, breakout 29, pullback 33 (cap 40). All three tracks name their finalist rules in code or in the report.

**1b. EXAM isolation: OK.**
- No track calls `loadExtra`. Confirm paths load `splitExtra(extraDir).open` only. Selection: `loadSymbols(extraDir, dataDir, splitExtra(extraDir).open)`.
  Breakout: `stepConfirm` loads `splitExtra(extraDir).open`. Pullback: `loadOpen`.
- The only code path that loads `.exam` is the `--finalist … --symbols-from exam` entry point (selection: `--phase exam`).
- None of the scratch folders (`rdsel`, `rdb`, `rdpb`) holds an EXAM output.
- `loadMeta(extraDir)` reads `_meta.json` (tick sizes) for every extra stock, EXAM included. That is metadata only, not prices.
- *Low:* `rd-pullback.mjs` and `rd-breakout.mjs` run EXAM with no confirmation flag. `rd-selection.mjs` requires `--confirm-exam`.
  Add the same guard before these scripts are reused.

## 2. Look-ahead: OK

The code was read line by line (`rd-breakout.mjs` at 2c3e2cf, `rd-pullback.mjs` at 9f1c387).

- **Swing high (pullback)** = highest high of bars `i−look … i−1`. It is a running max, not a pivot, so it needs no confirmation
  delay. The pullback low covers `hIdx+1 … i`; the signal bar is included, which is correct because it is known at the close.
- **Pivot-low trail (pullback)**: pivot bar `pj = k − 3` is confirmed with `L[pj] ≤ L[pj+d]` for d = 1..3. That uses bars up
  to `k` only, so a pivot is usable exactly 3 bars after the pivot bar ✔. The raised stop is checked against `C[k]` on the same bar.
  This is legal: the stop is close-based and the trigger uses only bar-k data.
- **Breakout**: `isBo` compares `C[i]` with the highest high of bars `i−look … i−1` ✔. `baseAt` uses bars `< i` (ATR10/50 at `i−1`) ✔.
  The structure stop is the lowest low of `i−n … i−1`. The signal bar's own low is excluded, which is a design choice and not a leak.
- **SMA / ATR**: running-sum SMAs and ATR14 = SMA of the true range, all causal.
- **EGX30 regime** (`alignIndex`): the last index bar dated ≤ the stock's date, i.e. the same-day close. That is known at the signal close ✔.
- **Liquidity**: `liquidAt(bars, i)` uses the turnover of bars `i−250 … i−1` ✔. EGX100 sets have no liquidity filter, as for ONE.
- *Low:* the DISCOVERY measurement steps (breakout `race`, up to 120 bars; pullback `measure` turn outcomes, up to 60 bars) and the
  DISCOVERY trades themselves can run past 2020-01-01. That gives the designers a short peek at early-2020 prices.
  The protocol splits by open date, so this is within the rules, but it means CONFIRM-1 is not completely untouched.
- `spansJump` drops trades by a future property (a later x1.45 / x0.6 bar). The protocol requires it, and it applies to ONE and the finalists alike.

## 3. Fill realism

**Same-bar ordering: OK.** Both simulators check the close-based stop before the target. A bar whose high clears the target and
whose close is at or below the stop counts as a full stop, which is pessimistic. The partial fills at the target even when the bar
opens above it, also pessimistic. The 0.1% / one-tick buffer is implemented (`hitLvl = tgt + max(tick, 0.001·tgt)`). The break-even
(breakout) or the entry + 0.25 / 0.5 ATR lock (pullback) starts on the bar **after** the target bar. Counts on EGX100, all years
(`rd-audit.mjs`; the audit copies match the track simulators trade for trade):

| Case | Breakout F2 | Pullback F1 | Pullback F2 | Code's resolution |
|---|---|---|---|---|
| Pre-target bar: high clears the target and close ≤ stop | 1 | 0 | 0 | full stop (pessimistic) |
| Time-cap bar with the high over the target | n/a | 0 | 0 | time exit (pessimistic) |
| Target bar opens at or above the target (gap) | 322 | 144 | 151 | partial at the target, not the open (pessimistic) |
| Target bar closes at or below the new break-even / lock | 89 | 119 | 229 | lock from the next bar |

Arming the lock on the target bar itself (rest exits at that close) barely changes anything. Breakout F2: WR 70.7 → 71.1%,
net +20,897 → +20,847%. Pullback F2: WR 69.3 → 70.4%, net +14,068 → +13,972%. Lock-from-next-bar is a fair convention.

Note: the gates compare finalists (buffered target) with ONE filled on a plain **touch**. With the same buffer, ONE drops to
WR 62.6% and streak 14 on EGX100. The gates were therefore slightly conservative against the finalists.

**ISSUE (medium): entry at the signal close, no slippage.** The protocol allows a close fill. Still, the redesigns' win rate depends
far more on it than ONE's does. About 15–19% of their winners are scratch trades of ≤ +1%: the partial at +0.5R / swing high, then
the rest out at break-even. A few tenths of a percent of slippage flips those trades into losers. On EGX100, all years:

| Model | Close fill (as researched) | Next open + slippage 0.1% / 0.2% per side | WR drop |
|---|---|---|---|
| ONE (buffered target) | 62.6%, PF 2.23, streak 14 | 61.7%, PF 2.06, streak 14 | −0.9 pts (−2.0 vs the touch fill used in the gates) |
| Breakout F2 | 70.7%, PF 2.87, streak 10 | **66.2%**, PF 2.42, streak 10 | **−4.5 pts** (−3.1 from slippage alone) |
| Pullback F1 | 72.7%, PF 2.60, streak 6 | 70.1%, PF 2.40, streak **11** | −2.6 pts |
| Pullback F2 | 69.3%, PF 2.92, streak 7 | 67.0%, PF 2.69, streak **11** | −2.3 pts |

All three stay above 65% WR and still beat ONE (same fills) on total loss, streak and DD. The WR margin over ONE shrinks, though
(breakout F2: +8.1 → +4.5 pts), and the pullback finalists' streak advantage mostly disappears (11 vs 14). The track reports say
"no slippage"; a realistic WR estimate is about 66–70%, not 70–73%.

## 4. EXAM re-run: OK (numbers), ISSUE low (files)

`C:/Users/PC/AppData/Local/hermes/cache/scratch/exam/` does **not exist**, so the coordinator's EXAM outputs were not on disk to
read. EXAM was re-run with the track CLIs (no tuning possible, finalists frozen). Outputs are in `scratch/audit/exam-*.md`:

| | Trades | WR | PF | Total loss | Streak | Max DD | Net | Net w/o top 5% | Matches coordinator |
|---|---|---|---|---|---|---|---|---|---|
| ONE | 1,217 | 65.6% | 2.46 | −6,249% | 10 | −364% | +9,116% | +5,393% | ✔ |
| Breakout F2 | 1,237 | 70.3% | 2.54 | −4,529% | 7 | −328% | +6,960% | +3,354% | ✔ |
| Pullback F1 | 792 | 71.5% | 2.20 | −2,449% | 6 | −214% | +2,943% | +1,055% | ✔ |
| Pullback F2 (extra) | 822 | 68.4% | 2.42 | −2,641% | 6 | −212% | +3,749% | +1,294% | ✔ |

Gates: all PROMISING. Rule 4 fails for all three; rule 5 also fails for pullback F1 and F2. Stocks: breakout F2 67 traded, 83.6%
profitable; pullback 51 of 65 profitable; ONE 60 of 68 (88.2%).

## 5. (a) Fills: see section 3 table. Full output in the appendix.

## 6. (b) Per year vs ONE (EGX100, POST-EXAM, informational)

Losing entry years (net < 0): **ONE 4** (2008, 2011, 2015, 2019); **breakout F2 2** (2011, 2019); **pullback F2 4** (2010 at −2%, 2011,
2015, 2019). Breakout F2 turns ONE's 2008 and 2015 losses into gains (2015: +28% net but −6.9 R). Pullback F2 trades much less
in weak years (2011: 8 trades, 2015: 22, 2020: 31), because the EGX30 > SMA200 gate keeps it out. It trails ONE badly in 2020,
2021 and 2024 (+202 / +218 / +140% vs +1,898 / +1,140 / +1,030%). Full table in the appendix.

## 7. (c) Risk-normalized comparison (EGX100, POST-EXAM, informational)

| Model | Trades | WR | Total R | Avg R | Avg stop |
|---|---|---|---|---|---|
| ONE | 3,637 | 63.7% | +2,026 | +0.557 | 11.9% |
| Breakout F2 | 3,781 | 70.7% | +1,881 | +0.497 | 11.4% |
| Pullback F1 | 2,617 | 72.7% | +1,434 | +0.548 | 8.9% |
| Pullback F2 | 2,746 | 69.3% | +1,839 | +0.670 | 8.9% |

**Equity simulation.** Risk 1% of realized equity per trade at the stop distance, so trade P&L = 1% × equity × R. At most 10
positions open; trades are taken in entry order (same-day ties alphabetical) and skipped when 10 are open. Entries 2005-01-01 to
2026. Equity and drawdown are measured on closed trades only; there is no mark-to-market, so the true intra-trade drawdown is deeper.

| Model | Fills | Taken / skipped | Final (x) | **CAGR** | **Max DD** | **Longest losing streak** | Peak gross exposure |
|---|---|---|---|---|---|---|---|
| ONE | close | 1,166 / 2,316 | 124.1 | **24.6%** | **−28.6%** | **7** | 1.47x |
| ONE | close, no leverage | 1,163 / 2,319 | 108.4 | 23.8% | −27.5% | 7 | 1.00x |
| ONE | next open + slippage | 1,139 / 2,308 | 49.3 | 19.5% | −28.2% | 8 | 1.57x |
| Breakout F2 | close | 1,470 / 2,136 | 283.6 | **29.4%** | **−29.1%** | **8** | 1.64x |
| Breakout F2 | close, no leverage | 1,451 / 2,155 | 250.8 | 28.6% | −23.2% | 8 | 1.00x |
| Breakout F2 | next open + slippage | 1,474 / 2,145 | 134.1 | 25.0% | −31.5% | 9 | 2.57x |
| Pullback F2 | close | 1,036 / 1,585 | 123.6 | **24.6%** | **−25.0%** | **7** | 2.12x |
| Pullback F2 | close, no leverage | 965 / 1,656 | 73.4 | 21.6% | −22.2% | 7 | 1.00x |
| Pullback F2 | next open + slippage | 1,005 / 1,606 | 128.4 | 24.8% | −27.9% | 8 | 2.12x |

Path sensitivity, with same-day ties in random order (50 seeds; p10 / median / p90):

| Model | CAGR | Max DD | Streak |
|---|---|---|---|
| ONE | 23.9 / 25.5 / 27.0% | −31.3 / −29.8 / −28.1% | 7 / 7 / 10 |
| Breakout F2 | 29.1 / 30.2 / 31.4% | −34.3 / −32.9 / −31.4% | 8 / 8 / 8 |
| Pullback F2 | 24.0 / 24.9 / 25.9% | −26.8 / −24.9 / −22.8% | 7 / 8 / 8 |

How to read it:
- About two thirds of all signals are skipped with 10 slots, so the summed-% gate mostly measures trade count, not what a
  10-slot account earns. Sized by risk, **breakout F2 out-earns ONE** by about 4–5 CAGR points in every fill variant, at a
  similar or slightly deeper drawdown. It holds trades for less time, so the slots turn over faster.
- **Pullback F2 matches ONE's CAGR at a shallower drawdown** with close fills. With next-open + slippage it beats ONE (24.8% vs 19.5%).
- The gate's "less profit" (rule 4, summed % without the top 5%) is partly an artifact of summing unsized % returns.
- This does not change any verdict: it is in-sample, post-exam and not a protocol rule. It is the main argument for testing these
  designs in a sized portfolio frame next. Caveats: survivorship (today's listings), realized-equity drawdown, and leverage up to
  2.6x in the as-specified variant (see the no-leverage rows).

## 8. Report arithmetic and labels

- **ISSUE (low): reversed label.** `rd-pullback.mjs` prints `Stocks traded / net-profitable: ONE ${profStocks}/${stocks}`. The values
  are *profitable / traded*, so "ONE 60/68" means 60 profitable out of 68 traded. Affected: the pullback report (CONFIRM sections,
  "ONE 90/99", "F1 78/97" …) and the EXAM output. Fix the label to "net-profitable / traded".
- **ISSUE (low): pullback headline "Net is 37–47% of ONE's".** CONFIRM-2 F1 is +2,405 / +8,054 = **29.9%**, so the range is **30–47%**.
- **ISSUE (low): pullback headline "total loss is less than half of ONE's".** CONFIRM-2 F2 is −2,908 / −5,749 = **50.6%**.
  The other three cases (42–46%) are correct.
- Checked and correct: breakout headline percentages (F1 total loss −31% / −26%; F2 −35% / −35%, net −21% / −36%, net w/o top 5%
  −38% / −49%; PF 2.39 vs 2.40); pullback avg loser "3.5–4.5 pts smaller" (3.47–4.50); selection "WR +0.2–1.8 pts", "DD 7 pts deeper".

## Which verdicts stand

All verdicts stand. **Selection F1 / F2: FAIL** (code and gate application are correct; no EXAM run, per protocol).
**Breakout F1: FAIL.** **Breakout F2, pullback F1, pullback F2: PROMISING (safer, less profit)** on CONFIRM-1, CONFIRM-2 and EXAM.
None passes, because all miss rule 4, and the pullback finalists also miss rule 5 on EXAM.

The protocol was followed: finalists were committed before CONFIRM and EXAM was untouched until the coordinator ran it. No
look-ahead was found, and the fill ordering is conservative. Two qualifications go with the PROMISING labels:
1. The win-rate gains are partly fill-sensitive. With next-open entry and EGX slippage, breakout F2 falls to about 66% WR, still
   ≥ 65% and still lower-loss than ONE. The pullback finalists' losing-streak edge over ONE mostly disappears.
2. Risk-normalized (post-exam, in-sample, informational), breakout F2 is not "less profit": in a 1%-risk, 10-slot simulation it
   compounds faster than ONE (CAGR 29.4% vs 24.6%; 25.0% vs 19.5% with realistic fills) at a similar drawdown. If the user wants a
   successor to ONE, breakout F2 is the candidate. It needs a fresh, sized, forward or out-of-sample test before it is called better.

## Appendix: `rd-audit.mjs` output (unedited)

<!-- rd-audit.mjs | 101 UNIVERSE stocks | breakout module G:/tradingViewIndicator/.worktrees/rd-breakout/tools/backtest/rd-breakout.mjs | pullback module G:/tradingViewIndicator/.worktrees/rd-pullback/tools/backtest/rd-pullback.mjs -->

## Parity

Audit copies vs the tracks' simulators on EGX100, all years: breakout F2 3781 trades, 0 differ; pullback F1 2617, 0 differ; pullback F2 2746, 0 differ: **identical**.

## Same-bar ambiguity (EGX100, all years, base fills)

| Case | Breakout F2 | Pullback F1 | Pullback F2 | Resolution in code |
|---|---|---|---|---|
| Pre-target bar: high clears the target AND close ≤ stop | 1 | 0 | 0 | full stop at the close (pessimistic) |
| Time-cap bar with high over the target | n/a (target first) | 0 | 0 | time exit at the close (pessimistic) |
| Target bar opens at/above the target (gap) | 322 | 144 | 151 | partial filled at the target, not the open (pessimistic) |
| Target bar closes at/below the new break-even / lock | 89 | 119 | 229 | lock active from the next bar |

Alternative: lock active on the target bar itself (rest exits at that close):

| Model / fills | Trades | WR | PF | Total loss | Net | Streak | Max DD (summed %) | Total R | Avg R |
|---|---|---|---|---|---|---|---|---|---|
| Breakout F2, lock next bar (as run) | 3,781 | 70.7% | 2.87 | -11,174% | +20,897% | 10 | -594% | +1880.8 | +0.497 |
| Breakout F2, lock same bar | 3,794 | 71.1% | 2.87 | -11,175% | +20,847% | 10 | -609% | +1873.8 | +0.494 |
| Pullback F1, lock next bar (as run) | 2,617 | 72.7% | 2.60 | -6,837% | +10,932% | 6 | -271% | +1433.5 | +0.548 |
| Pullback F1, lock same bar | 2,629 | 73.1% | 2.59 | -6,871% | +10,919% | 6 | -271% | +1424.0 | +0.542 |
| Pullback F2, lock next bar (as run) | 2,746 | 69.3% | 2.92 | -7,328% | +14,068% | 7 | -350% | +1838.6 | +0.670 |
| Pullback F2, lock same bar | 2,784 | 70.4% | 2.88 | -7,438% | +13,972% | 7 | -348% | +1815.5 | +0.652 |

## (a) Fills: next-open entry + slippage 0.1% (EGX30) / 0.2% (EGX70) per side, on top of 0.30% commission — POST-EXAM, informational, EGX100 all years

| Model / fills | Trades | WR | PF | Total loss | Net | Streak | Max DD (summed %) | Total R | Avg R |
|---|---|---|---|---|---|---|---|---|---|
| ONE, as in the gates (target on touch) | 3,637 | 63.7% | 2.28 | -17,367% | +22,241% | 11 | -828% | +2026.3 | +0.557 |
| ONE, target +0.1%/tick | 3,590 | 62.6% | 2.23 | -17,881% | +22,074% | 14 | -904% | +2021.9 | +0.563 |
| ONE, next open + slippage (touch) | 3,643 | 62.8% | 2.09 | -18,197% | +19,792% | 12 | -906% | +1818.7 | +0.499 |
| ONE, next open + slippage + target buffer | 3,595 | 61.7% | 2.06 | -18,674% | +19,858% | 14 | -987% | +1822.6 | +0.507 |
| Breakout F2, close fill | 3,781 | 70.7% | 2.87 | -11,174% | +20,897% | 10 | -594% | +1880.8 | +0.497 |
| Breakout F2, close + slippage | 3,781 | 67.6% | 2.70 | -11,527% | +19,566% | 10 | -680% | +1750.4 | +0.463 |
| Breakout F2, next open + slippage | 3,801 | 66.2% | 2.42 | -12,401% | +17,554% | 10 | -703% | +1619.0 | +0.426 |
| Pullback F1, close fill | 2,617 | 72.7% | 2.60 | -6,837% | +10,932% | 6 | -271% | +1433.5 | +0.548 |
| Pullback F1, next open + slippage | 2,583 | 70.1% | 2.40 | -7,182% | +10,075% | 11 | -302% | +1334.2 | +0.517 |
| Pullback F2, close fill | 2,746 | 69.3% | 2.92 | -7,328% | +14,068% | 7 | -350% | +1838.6 | +0.670 |
| Pullback F2, close + slippage | 2,746 | 67.0% | 2.73 | -7,589% | +13,121% | 8 | -388% | +1714.8 | +0.624 |
| Pullback F2, next open + slippage | 2,728 | 67.0% | 2.69 | -7,761% | +13,093% | 11 | -387% | +1727.9 | +0.633 |

WR drop, close → next open + slippage: ONE 0.9 pts (buffered target both sides), breakout F2 4.5 pts, pullback F1 2.6 pts, pullback F2 2.3 pts.

## (b) Per entry year, EGX100 (trades / WR / net % / total R) — POST-EXAM, informational

| Year | ONE | Breakout F2 | Pullback F2 |
|---|---|---|---|
| 2002 | 20 / 45% / +18 / +2.9 | 27 / 48% / +37 / +9.4 | 7 / 57% / +78 / +19.7 |
| 2003 | 66 / 68% / +328 / +36.2 | 67 / 67% / +540 / +57.5 | 44 / 64% / +552 / +69.4 |
| 2004 | 69 / 75% / +582 / +65.3 | 81 / 67% / +579 / +65.3 | 74 / 72% / +862 / +161.7 |
| 2005 | 114 / 86% / +2,229 / +222.4 | 116 / 85% / +2,214 / +226.6 | 79 / 80% / +1,707 / +212.6 |
| 2006 | 81 / 64% / +1,178 / +89.8 | 83 / 84% / +1,366 / +107.6 | 51 / 63% / +495 / +50.3 |
| 2007 | 102 / 70% / +1,197 / +114.4 | 110 / 79% / +1,371 / +141.2 | 105 / 79% / +1,151 / +122.5 |
| 2008 | 84 / 49% / -33 / -1.5 | 62 / 61% / +272 / +12.9 | 73 / 63% / +237 / +11.7 |
| 2009 | 119 / 70% / +1,163 / +76.7 | 138 / 78% / +959 / +59.7 | 78 / 69% / +197 / +13.4 |
| 2010 | 107 / 64% / +205 / +21.4 | 137 / 70% / +106 / +18.7 | 71 / 62% / -2 / +3.8 |
| 2011 | 45 / 47% / -125 / -10.3 | 48 / 50% / -110 / -9.3 | 8 / 13% / -48 / -8.8 |
| 2012 | 108 / 68% / +451 / +53.6 | 126 / 79% / +774 / +80.1 | 84 / 68% / +123 / +36.3 |
| 2013 | 135 / 71% / +1,074 / +106.7 | 147 / 75% / +886 / +87.8 | 97 / 65% / +795 / +105.4 |
| 2014 | 149 / 50% / +263 / +32.8 | 157 / 68% / +427 / +43.3 | 150 / 67% / +312 / +57.8 |
| 2015 | 74 / 28% / -296 / -32.0 | 65 / 49% / +28 / -6.9 | 22 / 36% / -71 / -8.4 |
| 2016 | 169 / 57% / +967 / +77.9 | 176 / 77% / +1,173 / +97.8 | 92 / 75% / +680 / +112.5 |
| 2017 | 224 / 72% / +1,590 / +153.9 | 221 / 75% / +1,187 / +120.5 | 212 / 73% / +1,387 / +187.8 |
| 2018 | 131 / 54% / +124 / +15.7 | 119 / 62% / +190 / +21.1 | 107 / 60% / +141 / +15.6 |
| 2019 | 143 / 46% / -403 / -29.4 | 162 / 54% / -365 / -32.3 | 44 / 61% / -34 / -3.5 |
| 2020 | 200 / 68% / +1,898 / +122.7 | 216 / 73% / +1,941 / +123.5 | 31 / 65% / +202 / +12.1 |
| 2021 | 209 / 60% / +1,140 / +81.2 | 209 / 73% / +1,206 / +84.6 | 144 / 64% / +218 / +20.4 |
| 2022 | 193 / 64% / +1,150 / +113.9 | 212 / 73% / +1,107 / +116.7 | 85 / 79% / +485 / +62.1 |
| 2023 | 278 / 71% / +2,744 / +222.9 | 286 / 74% / +1,645 / +141.4 | 302 / 73% / +1,847 / +220.3 |
| 2024 | 264 / 61% / +1,030 / +100.1 | 276 / 61% / +763 / +51.6 | 239 / 64% / +140 / +10.3 |
| 2025 | 305 / 67% / +1,960 / +186.9 | 301 / 70% / +1,256 / +114.7 | 290 / 73% / +1,707 / +210.1 |
| 2026 | 248 / 70% / +1,808 / +202.2 | 239 / 73% / +1,345 / +147.3 | 257 / 72% / +908 / +143.7 |

Losing years (net < 0): ONE 4 (2008, 2011, 2015, 2019); Breakout F2 2 (2011, 2019); Pullback F2 4 (2010, 2011, 2015, 2019).

## (c) Risk-normalised comparison, EGX100 — POST-EXAM, informational

| Model / fills | Trades | WR | PF | Total loss | Net | Streak | Max DD (summed %) | Total R | Avg R |
|---|---|---|---|---|---|---|---|---|---|
| ONE | 3,637 | 63.7% | 2.28 | -17,367% | +22,241% | 11 | -828% | +2026.3 | +0.557 |
| Breakout F2 | 3,781 | 70.7% | 2.87 | -11,174% | +20,897% | 10 | -594% | +1880.8 | +0.497 |
| Pullback F1 | 2,617 | 72.7% | 2.60 | -6,837% | +10,932% | 6 | -271% | +1433.5 | +0.548 |
| Pullback F2 | 2,746 | 69.3% | 2.92 | -7,328% | +14,068% | 7 | -350% | +1838.6 | +0.670 |

Average stop distance: ONE 11.9%, breakout F2 11.4%, pullback F1 8.9%, pullback F2 8.9%.

Equity simulation: risk 1% of realized equity per trade at the stop distance (P&L = 1% × equity × R), at most 10 open, trades in entry order, skipped when 10 are open; entries 2005-01-01 on; equity and drawdown on closed trades only (no mark-to-market).

| Model | Fills | Taken | Skipped | Final equity (x) | CAGR | Max DD (realized) | Longest losing streak | Peak gross exposure (x equity) |
|---|---|---|---|---|---|---|---|---|
| ONE | close (as researched) | 1166 | 2316 | 124.11 | 24.6% | -28.6% | 7 | 1.47 |
| ONE | close, no leverage | 1163 | 2319 | 108.41 | 23.8% | -27.5% | 7 | 1.00 |
| ONE | next open + slippage | 1139 | 2308 | 49.33 | 19.5% | -28.2% | 8 | 1.57 |
| Breakout F2 | close (as researched) | 1470 | 2136 | 283.57 | 29.4% | -29.1% | 8 | 1.64 |
| Breakout F2 | close, no leverage | 1451 | 2155 | 250.79 | 28.6% | -23.2% | 8 | 1.00 |
| Breakout F2 | next open + slippage | 1474 | 2145 | 134.14 | 25.0% | -31.5% | 9 | 2.57 |
| Pullback F2 | close (as researched) | 1036 | 1585 | 123.60 | 24.6% | -25.0% | 7 | 2.12 |
| Pullback F2 | close, no leverage | 965 | 1656 | 73.41 | 21.6% | -22.2% | 7 | 1.00 |
| Pullback F2 | next open + slippage | 1005 | 1606 | 128.36 | 24.8% | -27.9% | 8 | 2.12 |
| Pullback F1 | close (as researched) | 948 | 1546 | 64.67 | 20.9% | -21.7% | 6 | 2.00 |
| Pullback F1 | close, no leverage | 881 | 1613 | 31.93 | 17.1% | -20.2% | 6 | 1.00 |
| Pullback F1 | next open + slippage | 920 | 1548 | 52.61 | 19.8% | -23.9% | 8 | 2.00 |

Path sensitivity: same-day signals taken in random order, 50 seeds, close fills (p10 / median / p90):

| Model | CAGR | Max DD (realized) | Longest losing streak |
|---|---|---|---|
| ONE | 23.9 / 25.5 / 27.0% | -31.3 / -29.8 / -28.1% | 7 / 7 / 10 |
| Breakout F2 | 29.1 / 30.2 / 31.4% | -34.3 / -32.9 / -31.4% | 8 / 8 / 8 |
| Pullback F2 | 24.0 / 24.9 / 25.9% | -26.8 / -24.9 / -22.8% | 7 / 8 / 8 |
| Pullback F1 | 19.3 / 20.2 / 21.3% | -25.7 / -23.1 / -21.3% | 6 / 7 / 7 |

## Scratch trades (EGX100, close fills)

| Model | Winners ≤ +1% (share of winners) | Trades within ±1% | WR excluding trades within ±1% |
|---|---|---|---|
| ONE | 48 (2.1%) | 80 (2.2%) | 63.8% |
| Breakout F2 | 402 (15.0%) | 554 (14.7%) | 70.4% |
| Pullback F2 | 354 (18.6%) | 463 (16.9%) | 67.8% |
| Pullback F1 | 304 (16.0%) | 357 (13.6%) | 70.8% |

<!-- run time 6 s -->
