# EGX redesign program: results (2026-12-11)

Protocol: [`2026-12-11-egx-redesign-protocol.md`](2026-12-11-egx-redesign-protocol.md), fixed before any result was read.
Track reports: [selection](2026-12-11-rd-selection.md), [pullback](2026-12-11-rd-pullback.md), [breakout](2026-12-11-rd-breakout.md).
Skeptic review: [`2026-12-11-egx-redesign-review.md`](2026-12-11-egx-redesign-review.md).
Earlier work in this series: [ONE validation](2026-12-11-one-validation.md) (+ review), [loss before target](2026-12-11-one-loss-before-target.md).

## Verdict

**No design passed the gate. Three are "promising (safer, less profit)", and one of them, the base breakout F2, is the candidate successor to ONE.**

- **Selection (filters on top of ONE): FAIL.** A market-breadth gate (≥ 50% of EGX30/EGX70 stocks above their SMA50) cuts total loss by 18–29%.
  But it mostly does that by trading less. On the extra stocks the drawdown or losing streak got worse, so neither finalist reached the EXAM.
- **Trend pullback (new design): PROMISING.**
  - Win rate 68–75% on every set, total loss less than half of ONE's, average loser −10% instead of −14% to −15%, losing streak 6–8.
  - But it makes far less money. Net without the top 5% of winners is a fraction of ONE's, and PF is lower.
  - Its entry does carry an edge of its own: F1 beat a random-entry control above the 95th percentile.
- **Base breakout (new design): F2 PROMISING, F1 FAIL.**
  - A first close above the 40/50-bar high. Stop under the 10-bar low, clipped to 1–3 ATR.
  - Bank ⅓ at +0.5R, then move the stop to entry and trail the rest on SMA20.
  - Win rate 70–72%, PF about equal to ONE's, total loss −28% to −35%, shorter streaks, shallower drawdown. About the same number of trades as ONE.
  - It misses rule 4 (net after removing the top 5% of winners).
- **The tight-base idea itself failed.** On EGX a breakout has no nearby natural stop: the 10-bar low sits about 4 ATR below the breakout close.
  The improvement comes from the **management**: an early small bank, then breakeven.

### EXAM: 101 stocks no researcher saw (run once, point-in-time liquid entries, all years)

| ONE → finalist | Trades | WR | PF | Total loss | Avg loss | Streak | Max DD | Net | Net w/o top 5% | Gate |
|---|---|---|---|---|---|---|---|---|---|---|
| ONE (reference) | 1,217 | 65.6% | 2.46 | −6,249% | −14.91% | 10 | −364% | +9,116% | +5,393% | — |
| **Breakout F2** | 1,237 | **70.3%** 🟢⬆ | **2.54** 🟢⬆ | **−4,529%** 🟢⬆ | **−12.31%** 🟢⬆ | **7** 🟢⬆ | **−328%** 🟢⬆ | +6,960% 🔴⬇ | +3,354% 🔴⬇ | PROMISING |
| Pullback F1 | 792 | **71.5%** 🟢⬆ | 2.20 🔴⬇ | **−2,449%** 🟢⬆ | **−10.84%** 🟢⬆ | **6** 🟢⬆ | **−214%** 🟢⬆ | +2,943% 🔴⬇ | +1,055% 🔴⬇ | PROMISING |
| Pullback F2 | 822 | **68.4%** 🟢⬆ | 2.42 🔴⬇ | **−2,641%** 🟢⬆ | **−10.16%** 🟢⬆ | **6** 🟢⬆ | **−212%** 🟢⬆ | +3,749% 🔴⬇ | +1,294% 🔴⬇ | PROMISING |

Net-profitable / traded stocks on EXAM: ONE 60/68 (88%), breakout F2 56/67 (84%), pullback F1 and F2 51/65 (78%).
The skeptic re-ran EXAM independently, and all four rows match.

### After sizing by risk (post-exam, informational: cannot change a verdict)

The summed-% columns above assume a full position on every trade, whatever its stop distance. That favours ONE's wide stops.
The skeptic's sim risks 1% of equity per trade at the stop distance, with at most 10 positions, on EGX100 2005–2026:

| Model | CAGR | Max DD | Longest losing streak | Next-open entry + slippage: CAGR / DD / streak |
|---|---|---|---|---|
| ONE | 24.6% | −28.6% | 7 | 19.5% / −28.2% / 8 |
| **Breakout F2** | **29.4%** | −29.1% | 8 | **25.0%** / −31.5% / 9 |
| Pullback F2 | 24.6% | **−25.0%** | 7 | 24.8% / −27.9% / 8 |

- Capped at 1× gross exposure, the result is breakout F2 28.6% / −23.2% against ONE 23.8% / −27.5%. The ranking also holds with same-day trades taken in random order (50 seeds).
- Losing years on EGX100: ONE 4, breakout F2 2, pullback F2 4.
- Fill sensitivity:
  - Next-open entry plus slippage cuts breakout F2's win rate by 4.5 points, to 66.2%, against 0.9–2.0 points for ONE.
  - About 15–19% of the redesigns' winners are scratches of +1% or less, and slippage flips some of them to losers.
  - Expect a forward win rate nearer 66% than 70%.

## What this means

1. **ONE stays the live model.** Nothing passed, and its forward log continues unchanged.
2. **Breakout F2 is the candidate successor.**
   - It wins more often and has smaller losers, shorter streaks and fewer losing years.
   - Once sized by risk, it earns more than ONE (29.4% vs 24.6% CAGR) at a similar drawdown.
   - Its weak spot is fills: with realistic fills its win rate falls to about 66%.
   - All of its sized results came after EXAM, so they need a fresh test. The proposed test is a **paper forward log next to ONE**, plus a sized out-of-sample check on any new data.
3. **Pullback** is the "lowest loss" design: −10% losers, streak 6, DD −212% on EXAM. It earns less, so it fits a capital-protection role better than the main model.
4. **The sizing finding matters beyond these models.** Comparing designs by summed % rewards wide stops.
   Future gates should add a risk-sized equity check next to the summed-% table.

## Limitations

- Every EGX100 year had been seen in earlier research, so DISCOVERY and CONFIRM-1 are splits, not clean out-of-sample tests. EXAM is the only clean set.
- Survivorship: the stocks are today's listings, back to 2001.
- Multiple testing: 32 / 33 / 29 variants tried per track, all logged.
- Target fills use the intraday high of daily bars. The track gates assumed no slippage; the review measured it.
- The equity sim measures drawdown on closed trades only, and allows up to 2.6× gross exposure unless capped.
