<!-- r18-full-capital.mjs --step phasea | 101 EGX100 + 96 OPEN extra stocks | last EGX30 bar 2026-12-16 -->

## 1. Parity and baseline reproduction

- Parity: r18 engine at the base setting (no knob) 4,764 trades vs round-6 run6(ONE_M, 'r6') 4,764 trades (EGX100 + 96 OPEN extras, all years): 0 differ: **identical**.
- Cross-check: r17 engine at its base setting 4,764 trades: 0 differ.
- Record chain: chain with ONE every year 4,268 trades vs r6 chain on run6 4,268: 0 differ.
- Published (round 17, data to 2026-12-16): ONE 4,268 trades 2008–2026, WR 61.88%, net +21,479%, total loss −22,873%, avg loser −14.058%, median win +11.20%, |median loss| 13.73%, entry streak 16 / 17.9 shuffled mean, shuffle-mean sized 13.18% / −35.72%. Protocol: WR 61.9%, mW +11.20%, mL −13.73%, aL −14.06%, 4,268 trades.
- Here: ONE 4,268 trades, WR 61.88%, net +21,479%, net/trade +5.032%, total loss −22,873%, aL −14.058%, mL −13.73%, mW +11.20%, L10 29.83%, worst −52.38%, G×100 +3.0356, entry streak 16 / 17.9 shuffled mean, exit 23 / 22.8, sized (shuffle mean) 13.18% / -35.72%.

## 2. Stop width: 3 ATR as % of the entry (VS / VK act here)

| Group | Trades | WR | aL | mL | L10 | Total loss | mW | G×100 |
|---|---|---|---|---|---|---|---|---|
| All ONE record trades | 4,268 | 61.9% | −14.06% | −13.73% | 29.8% | −22,873% | +11.20% | +3.036 |
| 3 ATR 0–8% | 683 | 62.4% | −7.24% | −7.78% | 4.8% | −1,861% | +6.19% | +2.917 |
| 3 ATR 8–10% | 706 | 64.4% | −10.62% | −10.68% | 26.1% | −2,667% | +8.87% | +3.675 |
| 3 ATR 10–12% | 833 | 62.9% | −12.80% | −12.77% | 34.8% | −3,955% | +10.78% | +3.513 |
| 3 ATR 12–15% | 1,003 | 61.8% | −15.13% | −15.19% | 36.4% | −5,795% | +11.72% | +3.187 |
| 3 ATR 15–20% | 755 | 57.9% | −18.91% | −19.06% | 40.4% | −6,012% | +15.19% | +2.030 |
| 3 ATR 20–∞% | 288 | 62.2% | −23.70% | −24.40% | 33.3% | −2,583% | +19.86% | +2.478 |

Share of trades / of total loss with 3 ATR > X%: 8%: 84.0% of trades, 91.9% of total loss; 10%: 67.5% of trades, 80.2% of total loss; 12%: 47.9% of trades, 62.9% of total loss.

## 3. Progress: a close ≥ entry + 1 ATR within N bars (TT acts on the trades without it)

| Group | Trades | WR | aL | mL | L10 | Total loss | mW | G×100 |
|---|---|---|---|---|---|---|---|---|
| alive at bar 10, progress by 10 | 2,250 | 83.4% | −13.33% | −13.70% | 12.1% | −4,972% | +10.93% | +9.582 |
| alive at bar 10, NO progress by 10 | 1,654 | 44.3% | −14.75% | −14.22% | 46.2% | −13,588% | +11.86% | −2.413 |
| ended before bar 10 | 364 | 8.5% | −12.95% | −12.71% | 64.8% | −4,313% | +1.84% | −12.674 |
| alive at bar 20, progress by 20 | 2,001 | 84.5% | −14.50% | −14.38% | 12.4% | −4,494% | +14.13% | +12.106 |
| alive at bar 20, NO progress by 20 | 881 | 39.2% | −15.11% | −14.39% | 51.4% | −8,101% | +12.16% | −4.321 |
| ended before bar 20 | 1,386 | 43.7% | −13.16% | −13.04% | 41.2% | −10,278% | +5.18% | −5.383 |

Share of total loss in trades alive without progress at bar N: N 10: 59.4%; N 20: 35.4%.

## 4. Market stress (MA acts while unarmed during stress, read on the prior close)

| Group | Trades | WR | aL | mL | L10 | Total loss | mW | G×100 |
|---|---|---|---|---|---|---|---|---|
| breadth < 35%: stress on ≥ 1 unarmed bar | 1,474 | 45.2% | −15.25% | −14.90% | 45.5% | −12,322% | +11.79% | −2.504 |
| breadth: no stress while unarmed | 2,794 | 70.7% | −12.88% | −13.04% | 21.5% | −10,551% | +10.83% | +5.958 |
| EGX30 5-bar ≤ −3%: stress on ≥ 1 unarmed bar | 2,171 | 48.4% | −14.99% | −14.64% | 43.0% | −16,808% | +12.03% | −1.085 |
| EGX30: no stress while unarmed | 2,097 | 75.9% | −11.99% | −12.13% | 16.2% | −6,065% | +10.24% | +7.301 |

Share of total loss in trades with stress while unarmed: B: 53.9%; X: 73.5%.

## 5. Losers whose high reached entry + a ATR before the losing exit (PA acts on them)

| Group | Trades | WR | aL | mL | L10 | Total loss | mW | G×100 |
|---|---|---|---|---|---|---|---|---|
| all trades whose high cleared entry + 1 ATR | 3,492 | 75.5% | −13.42% | −13.33% | 18.4% | −11,471% | +11.20% | +7.238 |
|   of which losers | 855 | 0.0% | −13.42% | −13.33% | 75.0% | −11,471% | +0.00% | −14.693 |
| all trades whose high cleared entry + 1.5 ATR | 3,233 | 81.4% | −13.01% | −13.20% | 13.1% | −7,806% | +11.23% | +9.053 |
|   of which losers | 600 | 0.0% | −13.01% | −13.20% | 70.5% | −7,806% | +0.00% | −14.256 |
| all trades whose high cleared entry + 2 ATR | 3,034 | 86.8% | −12.06% | −12.52% | 8.6% | −4,850% | +11.24% | +10.719 |
|   of which losers | 402 | 0.0% | −12.06% | −12.52% | 64.7% | −4,850% | +0.00% | −13.180 |

Share of total loss in losers whose high cleared entry + a ATR: a 1: 50.2%; a 1.5: 34.1%; a 2: 21.2%.

Information only: the protocol declares no drop rule for round 18, so every part-2 family and variant is run.

<!-- run time 14 s -->
