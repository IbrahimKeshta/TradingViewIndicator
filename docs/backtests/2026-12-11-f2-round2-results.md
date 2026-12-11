# Breakout F2, round 2: results (2026-12-11)

Protocol: [`2026-12-11-f2-round2-protocol.md`](2026-12-11-f2-round2-protocol.md), fixed before any result was read.
Tracks: [exits](2026-12-11-r2-exits.md), [adds](2026-12-11-r2-adds.md).
Skeptic review and recent-performance diagnostic: [`2026-12-11-f2-round2-review.md`](2026-12-11-f2-round2-review.md).

## Verdict

**Nothing beat F2. Its management stays as it is.** Every gate uses realistic fills: next-open entry plus EGX slippage plus 0.30% commission.

| Family | Idea | Result | Why |
|---|---|---|---|
| A | Wider runner trail (SMA30/50, chandelier, swing low) | ❌ no finalist | PF rises, but WR falls to 62–66%, the streak grows and DD deepens; sized CAGR drops 19.1% → 15.7–18.7%. More runners end as breakeven exits, and slippage turns those into losers. |
| B | Longer cap (180 / 250 / none) | ❌ no finalist | Net about +2% and CAGR about +0.8 pt: real, but far below the +10% bar, with a fractionally bigger average loser. Closest miss. |
| C | Second partial at +2R / +3R | ❌ no finalist | Net −17% to −26%, CAGR 10–15%. |
| E | Profit-lock stair | ❌ no finalist | Fires on only 46 trades; SMA20 usually exits first. |
| F | Re-entry after a breakeven exit | ❌ no finalist | Adds about 200 trades at 63% WR; total loss +6–7%, streak 13–14. |
| D1 | Pyramid add on a new 20-bar high, once the core is at breakeven | ❌ FAIL | Earns more (CONFIRM-1 sized CAGR 23.3% → 29.7%), but the adds win only 38–41%. Combined WR is 57%, total loss nearly doubles, the streak goes 15 → 18, DD is deeper, and the worst single-stock loss goes −30.6% → −51.3%. |
| D2 | Short-term add-on on a pullback turn, exit at +1.5R / 10 bars | ❌ FAIL | Adds win 46–49% with PF 1.2–1.3. Barely profitable, and they raise total loss and the streak. |

**Lesson.** F2's losses happen *before* the first partial, and none of these families can touch that part of the trade.
- Every gain in total win came with more losers or deeper drawdowns, which is the trade-off you've ruled out.
- Adding to a winner always raises total loss, because every failed add is a new loser. No add-on design can pass rule 3.
- The pyramid is the only idea that clearly raises profit, and it does so by accepting a lower win rate and bigger losses.

## Recent weakness (Sep – Dec 2026): a market regime, not a model break

| Trades opened 2026-09-01 on (closed) | n | WR | PF | Net |
|---|---|---|---|---|
| F2, realistic fills | 20 | 20% | 0.07 | −135% |
| ONE, realistic fills | 24 | 17% | 0.10 | −259% (plus 15 open at −56%) |
| Random entries with F2's exits | — | 45% | — | −3.2% per trade |

- **Market breadth collapsed.** In August 86% of EGX30/EGX70 stocks were above their SMA50; in October it was 17%, and 7% at month-end. Only 9% of months since 2008 were that low. EGX30 fell −5.4% in September and −4.4% in October.
- **Random entries lost too.** F2 did about 3 points per trade worse than random, which is not significant over 20 trades. 11 of its 20 entries came in early September, right before the rollover.
- **F2 has recovered from windows this bad before.** It had 6 earlier windows like this; the next 50 trades pooled to 67% WR, PF 1.33 with base fills. While breadth was below 30%, F2 historically still made money: 62% WR, PF 1.46.
- **ONE was hit harder,** and its recovery after such windows has historically been weaker.
- **When to worry:** if F2 keeps trailing the random-entry control after breadth recovers above about 50%, that would indicate a real break.

## What changes
- **Nothing in the live model or the chart.** ONE stays live.
- **The F2 paper log starts 2026-12-13** (`feat/f2-paper-log`, `scan-f2.mjs`). The daily 15:30 job reports ONE and F2 side by side.
- **Next research lever:** the loss *before* the partial, together with breadth. The round-1 breadth gate cut loss 18–29% on ONE but failed on the extra stocks. It could be retested on F2 as a *sizing* rule (smaller size in weak breadth) instead of a skip rule. That would be a new pre-declared round.

## Limitations
- No clean data is left: DISCOVERY, CONFIRM-1 and CONFIRM-2 have all been seen. The paper log is the only clean test.
- Multiple testing: 15 + 10 variants.
- Survivorship: universe built from today's listings.
- Results are summed %, plus a sized sim that measures drawdown on closed trades only.
- The audit could not prove that no results were viewed before the rules were committed; all six track commits landed within 3 minutes. Because every track failed, this changes no verdict.
