# Round 5 summary: hybrid runner, full hold to invalidation, structural stop (2026-12-11)

Branch `research/r5-hybrid`. Sources: `2026-12-11-r5-hybrid-protocol.md`, `-r5-discovery.md`, `-r5-hybrid.md`, `-r5-hybrid-review.md` (skeptic). Not pushed, no PR.

## Verdict

There are no finalists. All 25 variants FAIL the pre-declared gate on DISCOVERY (in-sample), so CONFIRM-1 and CONFIRM-2 were never run and EXAM was never touched.

- **Hybrid (bank ⅓, run ⅔, H1/H2; 15 variants): FAIL.** The best meets 3 of 7 gate items. The variants that keep WR (58%) keep median win below median loss. The variants that fix win size (payoff 2.1–2.4) drop WR to 50–52% and stretch the losing streak to 19–33.
- **Full hold to invalidation + market guard (F; 8 variants): FAIL.** Net is +51–87% and payoff is 1.9–2.8. But WR drops 5–10 points, the streak is 21, summed DD is 98–138 points worse and sized DD is 9.5–13.4 points deeper.
- **Structural stop (S-a on ONE, S-b on H1-05): FAIL.** S-a is the only variant with a shorter streak (14 → 13) and shallower summed DD, but it fails 4 other items.

## Your two questions

**1. Does the hybrid (bank ⅓, run the rest) beat One Position? No** (DISCOVERY, in-sample, real fills).
- Market runners (EGX30 < SMA50, or S|M) keep WR within 0.3–3 points of ONE. Median win stays below median loss: H1-05 +11.86% vs −13.01%, against ONE's +11.38% vs −13.17%.
- Stock runners (low20, CHoCH) fix win size (payoff 2.06–2.41), but WR falls to 50.1–51.6% and the streak goes to 19–33.
- Skeptic correction: the market runner's gain is fragile. About 83% of H1-03's net gain disappears when the market state is read from the previous close instead of the exit-day close (+590 → +100), and two-thirds of it is 2008 (+393 of +590). Treat the "catches market dips" reading as weakened.
- Every H variant has a longer streak and a worse summed DD than ONE.

**2. Does a full hold to invalidation with a market guard beat it? No.**
- It raises net and sized CAGR (best F-01: 21.9% vs 16.8%). It pays with sized DD −34.3% vs −24.5% and WR 52.8% vs 58.8%. This is more risk for more return, not better trades.
- It was tested only after +3 ATR. The pre-declared rule never lets S|M exit before +3 ATR (skeptic M3), yet 97.5% of ONE's loss (−10,181 of −10,442%) is stops before +3 ATR. So the market guard was off where the losses sit.
- Skeptic's information-only check (not a protocol variant, in-sample, same-close market states): letting S|M act from entry+4 cuts total loss by about 18–20% and roughly halves the average loser. For F-02 it also cuts summed DD (−629% vs −783%) and sized DD (−23.3% vs −24.5%). It still fails: WR is 42.7–45.8% and the streak is 25. It is a lead, not a result.

**Structural stop.** It sat on the 3-ATR cap in 71% of trades, so S-a is ONE with a tighter stop on 29% of them. It trims average loser (−13.42% → −12.64%) but costs 1.8 WR points. Total loss is flat, sized DD is deeper (−28.8% vs −24.5%) and net without the top 5% is lower. Not a candidate as it stands.

## State table (before → after)

CONFIRM-1 and CONFIRM-2 numbers do not exist. The protocol allows a variant onto CONFIRM only as a finalist, and none qualified. Running them anyway would spend the reused quasi-OOS sets on failed variants. Below is the **DISCOVERY (EGX100, trades closed before 2020, in-sample)** table with real fills, which is the only set the variants were run on. In-sample means it shows what the rules cannot do, not what they would do live.

| Metric (DISCOVERY, in-sample, real fills) | ONE | H1-05: ⅓ +3 ATR, ⅔ S\|M, cap 120 | H1-07: ⅓ +3 ATR, ⅔ choch, no cap | F-01: full hold, low20 \| M-a | F-02: full hold, low20 \| M-b | S-a: ONE + structural stop |
|---|---|---|---|---|---|---|
| Trades | 1,887 | 1,832 🔴⬇ | 1,419 🔴⬇ | 1,758 🔴⬇ | 1,597 🔴⬇ | 1,924 🟢⬆ |
| WR | 58.8% | 58.4% 🔴⬇ | 50.5% 🔴⬇ | 52.8% 🔴⬇ | 48.3% 🔴⬇ | 57.0% 🔴⬇ |
| Median win | +11.38% | +11.86% 🟢⬆ | +13.58% 🟢⬆ | +15.02% 🟢⬆ | +16.78% 🟢⬆ | +11.49% 🟢⬆ |
| Median loss | −13.17% | −13.01% 🟢⬆ | −12.32% 🟢⬆ | −12.61% 🟢⬆ | −12.14% 🟢⬆ | −12.19% 🟢⬆ |
| Median win ≥ \|median loss\| | ❌ | ❌ | ✅ | ✅ | ✅ | ❌ |
| Payoff | 1.28 | 1.37 🟢⬆ | 2.41 🟢⬆ | 1.98 🟢⬆ | 2.76 🟢⬆ | 1.37 🟢⬆ |
| 0–2% wins (of trades) | 3.4% | 3.4% | 4.2% 🔴⬇ | 4.5% 🔴⬇ | 3.9% 🔴⬇ | 3.2% 🟢⬆ |
| Avg win (total win ÷ W) | +17.1% | +18.2% 🟢⬆ | +29.4% 🟢⬆ | +25.2% 🟢⬆ | +33.9% 🟢⬆ | +17.3% 🟢⬆ |
| Avg loss | −13.42% | −13.26% 🟢⬆ | −12.20% 🟢⬆ | −12.74% 🟢⬆ | −12.29% 🟢⬆ | −12.64% 🟢⬆ |
| **Total loss** | −10,442% | −10,101% 🟢⬆ | −8,574% 🟢⬆ | −10,565% 🔴⬇ | −10,155% 🟢⬆ | −10,450% 🔴⬇ |
| Net | +8,561% | +9,369% 🟢⬆ | +12,460% 🟢⬆ | +12,889% 🟢⬆ | +15,976% 🟢⬆ | +8,487% 🔴⬇ |
| Net w/o top 5% of winners | +3,950% | +4,690% 🟢⬆ | +4,436% 🟢⬆ | +6,699% 🟢⬆ | +6,813% 🟢⬆ | +3,887% 🔴⬇ |
| PF | 1.82 | 1.93 🟢⬆ | 2.45 🟢⬆ | 2.22 🟢⬆ | 2.57 🟢⬆ | 1.81 🔴⬇ |
| **Longest losing streak** | 14 | 18 🔴⬇ | 19 🔴⬇ | 21 🔴⬇ | 21 🔴⬇ | 13 🟢⬆ |
| **Max DD (summed %)** | −783% | −809% 🔴⬇ | −935% 🔴⬇ | −881% 🔴⬇ | −896% 🔴⬇ | −760% 🟢⬆ |
| **Sized CAGR / DD** (1% risk, 10 slots, 1×) | 16.8% / −24.5% | 16.0% / −35.9% 🔴⬇ | 18.7% / −29.4% 🔴⬇ | 21.9% / −34.3% 🔴⬇ | 16.5% / −37.9% 🔴⬇ | 16.7% / −28.8% 🔴⬇ |
| Gate items met (of 7) | — | 3 | 2 | 3 | 2 | 3 |
| Verdict | — | FAIL | FAIL | FAIL | FAIL | FAIL |

Avg win is total win ÷ winners (e.g. 19,003 ÷ 1,109 for ONE), computed for this summary from the table. Rows where the sized CAGR rises but sized DD deepens by more than 1 point are marked 🔴⬇, per gate item 5 (H1-07, F-01).

Base fills show the same pattern (ONE: WR 62.0%, streak 11; every H and F variant has a streak of 18–33).

## What this means against your goals

| Goal | Result |
|---|---|
| WR within 3 points of ONE | Only the market-runner H variants (≈55–58%) and S-a (−1.8) meet it. F and the stock-runner H variants lose 5–10 points. |
| Wins bigger than losses (median win ≥ \|median loss\|) | Only variants that lose WR meet it (H1-07, F). The ones that keep WR do not. No variant has both. |
| Losses and streak not worse | Total loss improves in most H variants, but **no hybrid or full hold keeps the streak ≤ 14**, and summed DD is worse in all 23 H and F variants. Only S-a keeps both, and it fails win size and sized DD. |

- The loss lines are set before +3 ATR: 97.5% of ONE's loss sits in stops before any partial or runner exists. Changing what happens after +3 ATR cannot fix losses. It can only trade WR for size, which is the same trade round 4 showed (44 runner variants across rounds 4–5, all with a longer streak).
- Skeptic correction on the streak: no variant fails item 3 alone. Each fails 4–6 items. For 22 of 25 variants the longest losing run starts in one episode in Aug–Sep 2019, the last weeks of DISCOVERY, when breadth was below 35% on half of 2019's days. Without entries from 2019-07 the streaks fall to 8–13 (H2-05 8, H1-05 11, F-01 11, F-02 13). That exclusion is post-hoc and is not a valid gate, so the FAIL stands. The same variants also fail summed DD and the sized sim, and the sized-DD failure runs 2014-10 → 2016/17, not through the crash years. Removing 2008 and 2011 changes no verdict.
- Skeptic checks that stand: an independent re-implementation matches `simH` trade for trade (0 differences in 26 runs) and every DISCOVERY gate number, and ONE reproduces exactly (base 3,637 trades / 63.7% / PF 2.28). No look-ahead was found in the market states or pivots.
- Limits that apply to every number: in-sample, survivorship (today's EGX100, 29–53 stocks measurable before 2008, so early breadth rests on survivors), exits fill at the signal close. The close fill matters more for market signals (M2). Trades still open at the data end do not block later entries (no DISCOVERY effect; shared with `simOne`).

## Next step

Hybrid and full-hold exits are exhausted on ONE's entries. Next round should target the pre-+3-ATR zone under a new pre-declared protocol:
1. A pre-target invalidation exit active from entry, tested against a same-stock, same-month control, with a random-exit control. The skeptic's lead cut every loss line but cost 8–16 WR points, so the protocol must say up front how much WR it can give up.
2. An entry filter that removes the stop-outs before +3 ATR.
3. Declare a one-bar lag (or next-open exit) as the realistic fill for any market signal, and align the PROMISING wording with the code.

Do not change the runner again. Nothing goes to Pine or ThndrX, no PR, and the forward log of ONE / F2 stays the real test.
