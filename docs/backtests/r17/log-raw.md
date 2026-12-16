<!-- r17-trigger-hold.mjs --step log | 101 EGX100 + 96 OPEN extra stocks | last EGX30 bar 2026-12-16 -->

## 1. Parity and baseline reproduction

- Parity: r17 engine at the base setting (no hold) 4,764 trades vs round-6 run6(ONE_M, 'r6') 4,764 trades (EGX100 + 96 OPEN extras, all years): 0 differ: **identical**.
- Record chain: chain with ONE every year 4,268 trades vs r6 chain on run6 4,268: 0 differ.
- Published (round 15, data to 2026-12-16): ONE 4,268 trades 2008–2026, WR 61.88%, net +21,479%, total loss −22,873%, loss/trade −5.359%, avg loser −14.058%, median win +11.20%, |median loss| 13.73%, entry streak 16 / 17.9 shuffled mean, exit streak 23 / 22.8, sized 14.55% / −31.08% (alphabetical ties), shuffle mean 13.18% / −35.72%.
- Here: ONE 4,268 trades, WR 61.88%, net +21,479%, net/trade +5.032%, total loss −22,873%, loss/trade −5.359%, avg loser −14.058%, median win +11.20%, avg win +16.79%, |median loss| 13.73%, 0–2% wins 3.51%, entry streak 16 (alphabetical) / 17.9 (shuffled mean, 16…20), exit streak 23 / 22.8, sized 14.55% / -31.08% (alphabetical ties), shuffle mean 13.18% / -35.72%.

- Astra score parity (ONE trades opened 2008+ with long score ≥ t vs astra-check re-run astra-check-rerun.md): 60: 3689 (3689); 65: 3472 (3472); 70: 2941 (2941); 75: 2442 (2442); 80: 1809 (1809) → **identical**.

## 2. Whole-record log of every variant run (2008–2026, EGX100 + 96 OPEN extras, real fills; HINDSIGHT, information — the walk-forward never reads this)

20 concrete variants (cap 20). Q = meets the round's selection rule on the whole window (WR ≥ ONE − 0.5, median win ≥ ONE, loss/trade and avg loser not worse, mean shuffled entry streak ≤ ONE, summed net higher, sized DD not deeper, sized CAGR and every neighbour's > ONE). 🟢/🔴 vs ONE (first row). Sized = eqSim12 1% risk / 10 slots / 1×, shuffle mean of 20 tie orders. 0–2% wins = share of ALL trades.

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **ONE** | **4,268** | **2,641 / 1,627** | **61.9%** | **+11.20%** | **−13.73%** | **1.19** | **+16.79%** | **−14.06%** | **3.5%** |
| R-T0-k5 | 4,237 | 2,608 / 1,629 | 61.6% 🔴 | +11.26% 🟢 | −13.69% 🟢 | 1.22 🟢 | +16.91% 🟢 | −13.91% 🟢 | 3.4% 🟢 |
| R-T0-k10 | 4,156 | 2,522 / 1,634 | 60.7% 🔴 | +11.56% 🟢 | −13.43% 🟢 | 1.28 🟢 | +17.42% 🟢 | −13.60% 🟢 | 3.3% 🟢 |
| R-T0-k20 | 3,795 | 2,187 / 1,608 | 57.6% 🔴 | +12.52% 🟢 | −12.76% 🟢 | 1.54 🟢 | +19.71% 🟢 | −12.80% 🟢 | 3.6% 🔴 |
| R-TB-k5 | 4,256 | 2,623 / 1,633 | 61.6% 🔴 | +11.24% 🟢 | −13.70% 🟢 | 1.21 🟢 | +16.87% 🟢 | −13.96% 🟢 | 3.4% 🟢 |
| R-TB-k10 | 4,199 | 2,564 / 1,635 | 61.1% 🔴 | +11.37% 🟢 | −13.52% 🟢 | 1.25 🟢 | +17.18% 🟢 | −13.75% 🟢 | 3.5% |
| R-TB-k20 | 3,935 | 2,333 / 1,602 | 59.3% 🔴 | +11.69% 🟢 | −13.16% 🟢 | 1.41 🟢 | +18.66% 🟢 | −13.21% 🟢 | 3.7% 🔴 |
| R-TA-k5 | 4,256 | 2,624 / 1,632 | 61.7% 🔴 | +11.22% 🟢 | −13.70% 🟢 | 1.20 🟢 | +16.81% 🟢 | −13.95% 🟢 | 3.6% 🔴 |
| R-TA-k10 | 4,191 | 2,552 / 1,639 | 60.9% 🔴 | +11.42% 🟢 | −13.48% 🟢 | 1.26 🟢 | +17.23% 🟢 | −13.69% 🟢 | 3.5% |
| R-TA-k20 | 3,900 | 2,286 / 1,614 | 58.6% 🔴 | +11.99% 🟢 | −12.97% 🟢 | 1.45 🟢 | +18.87% 🟢 | −13.02% 🟢 | 3.6% 🔴 |
| RC-T0-k5 | 4,221 | 2,598 / 1,623 | 61.5% 🔴 | +11.29% 🟢 | −13.69% 🟢 | 1.22 🟢 | +16.96% 🟢 | −13.92% 🟢 | 3.4% 🟢 |
| RC-T0-k10 | 4,135 | 2,510 / 1,625 | 60.7% 🔴 | +11.57% 🟢 | −13.43% 🟢 | 1.28 🟢 | +17.43% 🟢 | −13.63% 🟢 | 3.3% 🟢 |
| RC-T0-k20 | 3,748 | 2,165 / 1,583 | 57.8% 🔴 | +12.47% 🟢 | −12.79% 🟢 | 1.54 🟢 | +19.79% 🟢 | −12.84% 🟢 | 3.5% |
| RC-TB-k5 | 4,246 | 2,618 / 1,628 | 61.7% 🔴 | +11.22% 🟢 | −13.70% 🟢 | 1.21 🟢 | +16.86% 🟢 | −13.97% 🟢 | 3.4% 🟢 |
| RC-TB-k10 | 4,185 | 2,559 / 1,626 | 61.1% 🔴 | +11.33% 🟢 | −13.53% 🟢 | 1.24 🟢 | +17.14% 🟢 | −13.77% 🟢 | 3.5% |
| RC-TB-k20 | 3,903 | 2,317 / 1,586 | 59.4% 🔴 | +11.65% 🟢 | −13.15% 🟢 | 1.42 🟢 | +18.70% 🟢 | −13.20% 🟢 | 3.7% 🔴 |
| RC-TA-k5 | 4,245 | 2,617 / 1,628 | 61.6% 🔴 | +11.20% | −13.70% 🟢 | 1.20 🟢 | +16.82% 🟢 | −13.96% 🟢 | 3.6% 🔴 |
| RC-TA-k10 | 4,176 | 2,545 / 1,631 | 60.9% 🔴 | +11.40% 🟢 | −13.48% 🟢 | 1.26 🟢 | +17.22% 🟢 | −13.72% 🟢 | 3.5% |
| RC-TA-k20 | 3,863 | 2,267 / 1,596 | 58.7% 🔴 | +11.95% 🟢 | −12.95% 🟢 | 1.45 🟢 | +18.93% 🟢 | −13.04% 🟢 | 3.6% 🔴 |
| H50-k10 | 4,166 | 2,537 / 1,629 | 60.9% 🔴 | +11.47% 🟢 | −13.49% 🟢 | 1.27 🟢 | +17.29% 🟢 | −13.65% 🟢 | 3.8% 🔴 |
| H50-k20 | 3,860 | 2,307 / 1,553 | 59.8% 🔴 | +11.43% 🟢 | −13.19% 🟢 | 1.41 🟢 | +18.55% 🟢 | −13.20% 🟢 | 5.0% 🔴 |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **ONE** | **+44,351%** | **−22,873%** | **−5.36%** | **+21,479%** | **+5.03%** | **+10,438%** | **1.94** | **35.1%** |
| R-T0-k5 | +44,110% 🔴 | −22,652% 🟢 | −5.35% 🟢 | +21,458% 🔴 | +5.06% 🟢 | +10,553% 🟢 | 1.95 🟢 | 35.0% 🟢 |
| R-T0-k10 | +43,922% 🔴 | −22,222% 🟢 | −5.35% 🟢 | +21,701% 🟢 | +5.22% 🟢 | +10,841% 🟢 | 1.98 🟢 | 34.9% 🟢 |
| R-T0-k20 | +43,099% 🔴 | −20,581% 🟢 | −5.42% 🔴 | +22,518% 🟢 | +5.93% 🟢 | +11,626% 🟢 | 2.09 🟢 | 35.0% 🟢 |
| R-TB-k5 | +44,249% 🔴 | −22,796% 🟢 | −5.36% | +21,453% 🔴 | +5.04% 🟢 | +10,404% 🔴 | 1.94 | 35.0% 🟢 |
| R-TB-k10 | +44,055% 🔴 | −22,482% 🟢 | −5.35% 🟢 | +21,573% 🟢 | +5.14% 🟢 | +10,519% 🟢 | 1.96 🟢 | 35.0% 🟢 |
| R-TB-k20 | +43,539% 🔴 | −21,168% 🟢 | −5.38% 🔴 | +22,371% 🟢 | +5.69% 🟢 | +11,241% 🟢 | 2.06 🟢 | 35.0% 🟢 |
| R-TA-k5 | +44,102% 🔴 | −22,772% 🟢 | −5.35% 🟢 | +21,330% 🔴 | +5.01% 🔴 | +10,349% 🔴 | 1.94 | 35.0% 🟢 |
| R-TA-k10 | +43,976% 🔴 | −22,441% 🟢 | −5.35% 🟢 | +21,535% 🟢 | +5.14% 🟢 | +10,584% 🟢 | 1.96 🟢 | 35.0% 🟢 |
| R-TA-k20 | +43,138% 🔴 | −21,015% 🟢 | −5.39% 🔴 | +22,123% 🟢 | +5.67% 🟢 | +11,221% 🟢 | 2.05 🟢 | 35.0% 🟢 |
| RC-T0-k5 | +44,050% 🔴 | −22,593% 🟢 | −5.35% 🟢 | +21,457% 🔴 | +5.08% 🟢 | +10,618% 🟢 | 1.95 🟢 | 35.0% 🟢 |
| RC-T0-k10 | +43,748% 🔴 | −22,145% 🟢 | −5.36% | +21,603% 🟢 | +5.22% 🟢 | +10,896% 🟢 | 1.98 🟢 | 34.9% 🟢 |
| RC-T0-k20 | +42,843% 🔴 | −20,326% 🟢 | −5.42% 🔴 | +22,517% 🟢 | +6.01% 🟢 | +11,537% 🟢 | 2.11 🟢 | 35.0% 🟢 |
| RC-TB-k5 | +44,136% 🔴 | −22,742% 🟢 | −5.36% | +21,394% 🔴 | +5.04% 🟢 | +10,411% 🔴 | 1.94 | 35.0% 🟢 |
| RC-TB-k10 | +43,855% 🔴 | −22,394% 🟢 | −5.35% 🟢 | +21,461% 🔴 | +5.13% 🟢 | +10,558% 🟢 | 1.96 🟢 | 34.9% 🟢 |
| RC-TB-k20 | +43,337% 🔴 | −20,929% 🟢 | −5.36% | +22,407% 🟢 | +5.74% 🟢 | +11,254% 🟢 | 2.07 🟢 | 34.9% 🟢 |
| RC-TA-k5 | +44,019% 🔴 | −22,735% 🟢 | −5.36% | +21,284% 🔴 | +5.01% 🔴 | +10,368% 🔴 | 1.94 | 35.0% 🟢 |
| RC-TA-k10 | +43,835% 🔴 | −22,376% 🟢 | −5.36% | +21,459% 🔴 | +5.14% 🟢 | +10,576% 🟢 | 1.96 🟢 | 35.0% 🟢 |
| RC-TA-k20 | +42,925% 🔴 | −20,811% 🟢 | −5.39% 🔴 | +22,114% 🟢 | +5.72% 🟢 | +11,138% 🟢 | 2.06 🟢 | 35.0% 🟢 |
| H50-k10 | +43,873% 🔴 | −22,231% 🟢 | −5.34% 🟢 | +21,642% 🟢 | +5.20% 🟢 | +10,815% 🟢 | 1.97 🟢 | 34.9% 🟢 |
| H50-k20 | +42,788% 🔴 | −20,498% 🟢 | −5.31% 🟢 | +22,291% 🟢 | +5.77% 🟢 | +11,166% 🟢 | 2.09 🟢 | 35.1% |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **ONE** | **23** | **16** | **−1,113%** | **13.2%** | **-35.7%** | **14.5% / -31.1%** |
| R-T0-k5 | 20 🟢 | 16 | −1,120% 🔴 | 11.7% 🔴 | -39.0% 🔴 | 13.3% / -31.5% |
| R-T0-k10 | 27 🔴 | 21 🔴 | −1,152% 🔴 | 12.1% 🔴 | -31.8% 🟢 | 12.2% / -28.6% |
| R-T0-k20 | 39 🔴 | 24 🔴 | −1,224% 🔴 | 9.1% 🔴 | -32.4% 🟢 | 10.1% / -33.2% |
| R-TB-k5 | 20 🟢 | 16 | −1,110% 🟢 | 12.0% 🔴 | -37.2% 🔴 | 12.3% / -31.5% |
| R-TB-k10 | 27 🔴 | 21 🔴 | −1,117% 🔴 | 12.1% 🔴 | -31.9% 🟢 | 12.1% / -27.4% |
| R-TB-k20 | 29 🔴 | 26 🔴 | −1,230% 🔴 | 9.2% 🔴 | -31.5% 🟢 | 10.1% / -29.5% |
| R-TA-k5 | 20 🟢 | 16 | −1,118% 🔴 | 12.0% 🔴 | -38.8% 🔴 | 13.1% / -31.5% |
| R-TA-k10 | 26 🔴 | 21 🔴 | −1,144% 🔴 | 12.6% 🔴 | -31.8% 🟢 | 12.3% / -31.1% |
| R-TA-k20 | 23 | 25 🔴 | −1,195% 🔴 | 9.6% 🔴 | -33.6% 🟢 | 9.6% / -32.6% |
| RC-T0-k5 | 20 🟢 | 16 | −1,137% 🔴 | 11.9% 🔴 | -37.4% 🔴 | 13.7% / -38.5% |
| RC-T0-k10 | 27 🔴 | 21 🔴 | −1,160% 🔴 | 12.3% 🔴 | -30.9% 🟢 | 13.0% / -28.6% |
| RC-T0-k20 | 27 🔴 | 23 🔴 | −1,236% 🔴 | 9.7% 🔴 | -29.3% 🟢 | 9.8% / -26.1% |
| RC-TB-k5 | 20 🟢 | 16 | −1,119% 🔴 | 12.1% 🔴 | -39.0% 🔴 | 11.9% / -38.5% |
| RC-TB-k10 | 27 🔴 | 21 🔴 | −1,114% 🔴 | 12.6% 🔴 | -30.6% 🟢 | 12.6% / -27.4% |
| RC-TB-k20 | 29 🔴 | 25 🔴 | −1,239% 🔴 | 9.7% 🔴 | -29.5% 🟢 | 10.8% / -27.5% |
| RC-TA-k5 | 20 🟢 | 16 | −1,128% 🔴 | 12.1% 🔴 | -38.7% 🔴 | 12.7% / -38.5% |
| RC-TA-k10 | 26 🔴 | 21 🔴 | −1,154% 🔴 | 12.7% 🔴 | -31.9% 🟢 | 13.3% / -31.1% |
| RC-TA-k20 | 22 🟢 | 24 🔴 | −1,206% 🔴 | 11.1% 🔴 | -30.2% 🟢 | 11.0% / -30.0% |
| H50-k10 | 19 🟢 | 16 | −1,157% 🔴 | 13.1% 🔴 | -30.2% 🟢 | 11.9% / -28.7% |
| H50-k20 | 16 🟢 | 21 🔴 | −1,126% 🔴 | 11.5% 🔴 | -28.7% 🟢 | 12.6% / -28.2% |

(d) Streaks: alphabetical ties and the mean of 20 shuffled tie orders (lower is better)

| Model | Entry (alpha) | Entry (shuffled mean, min…max) | Exit (alpha) | Exit (shuffled mean, min…max) |
|---|---|---|---|---|
| **ONE** | **16** | **17.9 (16…20)** | **23** | **22.8 (21…25)** |
| R-T0-k5 | 16 | 18.5 (16…20) 🔴 | 20 🟢 | 20.3 (20…22) 🟢 |
| R-T0-k10 | 21 🔴 | 21.4 (20…23) 🔴 | 27 🔴 | 25.1 (19…31) 🔴 |
| R-T0-k20 | 24 🔴 | 24.5 (24…25) 🔴 | 39 🔴 | 34.0 (30…38) 🔴 |
| R-TB-k5 | 16 | 18.1 (16…20) 🔴 | 20 🟢 | 20.1 (20…21) 🟢 |
| R-TB-k10 | 21 🔴 | 21.4 (20…23) 🔴 | 27 🔴 | 24.1 (19…31) 🔴 |
| R-TB-k20 | 26 🔴 | 26.5 (26…27) 🔴 | 29 🔴 | 28.4 (28…29) 🔴 |
| R-TA-k5 | 16 | 17.9 (16…20) | 20 🟢 | 20.1 (20…21) 🟢 |
| R-TA-k10 | 21 🔴 | 21.5 (20…23) 🔴 | 26 🔴 | 22.4 (19…30) 🟢 |
| R-TA-k20 | 25 🔴 | 25.9 (25…27) 🔴 | 23 | 23.9 (23…26) 🔴 |
| RC-T0-k5 | 16 | 17.8 (16…20) 🟢 | 20 🟢 | 20.7 (20…23) 🟢 |
| RC-T0-k10 | 21 🔴 | 21.6 (20…23) 🔴 | 27 🔴 | 25.8 (19…31) 🔴 |
| RC-T0-k20 | 23 🔴 | 23.6 (23…24) 🔴 | 27 🔴 | 27.3 (26…29) 🔴 |
| RC-TB-k5 | 16 | 18.0 (16…20) 🔴 | 20 🟢 | 20.0 (20…20) 🟢 |
| RC-TB-k10 | 21 🔴 | 21.3 (20…23) 🔴 | 27 🔴 | 25.1 (19…30) 🔴 |
| RC-TB-k20 | 25 🔴 | 25.6 (25…26) 🔴 | 29 🔴 | 28.6 (28…29) 🔴 |
| RC-TA-k5 | 16 | 18.4 (16…20) 🔴 | 20 🟢 | 20.0 (20…20) 🟢 |
| RC-TA-k10 | 21 🔴 | 21.6 (20…23) 🔴 | 26 🔴 | 24.3 (19…30) 🔴 |
| RC-TA-k20 | 24 🔴 | 24.6 (24…26) 🔴 | 22 🟢 | 23.1 (21…26) 🔴 |
| H50-k10 | 16 | 18.3 (16…20) 🔴 | 19 🟢 | 21.8 (19…26) 🟢 |
| H50-k20 | 21 🔴 | 21.1 (20…22) 🔴 | 16 🟢 | 18.1 (15…24) 🟢 |

Why each slot misses the selection rule on the whole window: R-T0-k5 streak+net+DD+CAGR+nb; R-T0-k10 WR+streak+CAGR+nb; R-T0-k20 WR+lossPT+streak+CAGR+nb; R-TB-k5 streak+net+DD+CAGR+nb; R-TB-k10 WR+streak+CAGR+nb; R-TB-k20 WR+lossPT+streak+CAGR+nb; R-TA-k5 net+DD+CAGR+nb; R-TA-k10 WR+streak+CAGR+nb; R-TA-k20 WR+lossPT+streak+CAGR+nb; RC-T0-k5 net+DD+CAGR+nb; RC-T0-k10 WR+streak+CAGR+nb; RC-T0-k20 WR+lossPT+streak+CAGR+nb; RC-TB-k5 streak+net+DD+CAGR+nb; RC-TB-k10 WR+streak+net+CAGR+nb; RC-TB-k20 WR+lossPT+streak+CAGR+nb; RC-TA-k5 streak+net+DD+CAGR+nb; RC-TA-k10 WR+streak+net+CAGR+nb; RC-TA-k20 WR+lossPT+streak+CAGR+nb; H50-k10 WR+streak+CAGR+nb; H50-k20 WR+streak+CAGR+nb.

Variant definitions: ONE = ONE (next-open entry, 1/3 at +3 ATR, SMA20 runner, 3-ATR stop, cap 120); R-T0-k5 = while a qualifying trigger (any ONE trigger) fired ≤ 5 bars ago (after the entry bar): SMA20 runner exit suspended; R-T0-k10 = while a qualifying trigger (any ONE trigger) fired ≤ 10 bars ago (after the entry bar): SMA20 runner exit suspended; R-T0-k20 = while a qualifying trigger (any ONE trigger) fired ≤ 20 bars ago (after the entry bar): SMA20 runner exit suspended; R-TB-k5 = while a qualifying trigger (BO triggers only) fired ≤ 5 bars ago (after the entry bar): SMA20 runner exit suspended; R-TB-k10 = while a qualifying trigger (BO triggers only) fired ≤ 10 bars ago (after the entry bar): SMA20 runner exit suspended; R-TB-k20 = while a qualifying trigger (BO triggers only) fired ≤ 20 bars ago (after the entry bar): SMA20 runner exit suspended; R-TA-k5 = while a qualifying trigger (Astra long score ≥ 70 on the trigger bar) fired ≤ 5 bars ago (after the entry bar): SMA20 runner exit suspended; R-TA-k10 = while a qualifying trigger (Astra long score ≥ 70 on the trigger bar) fired ≤ 10 bars ago (after the entry bar): SMA20 runner exit suspended; R-TA-k20 = while a qualifying trigger (Astra long score ≥ 70 on the trigger bar) fired ≤ 20 bars ago (after the entry bar): SMA20 runner exit suspended; RC-T0-k5 = while a qualifying trigger (any ONE trigger) fired ≤ 5 bars ago (after the entry bar): SMA20 runner exit suspended and the cap extended to max(cap, j + k + 20); RC-T0-k10 = while a qualifying trigger (any ONE trigger) fired ≤ 10 bars ago (after the entry bar): SMA20 runner exit suspended and the cap extended to max(cap, j + k + 20); RC-T0-k20 = while a qualifying trigger (any ONE trigger) fired ≤ 20 bars ago (after the entry bar): SMA20 runner exit suspended and the cap extended to max(cap, j + k + 20); RC-TB-k5 = while a qualifying trigger (BO triggers only) fired ≤ 5 bars ago (after the entry bar): SMA20 runner exit suspended and the cap extended to max(cap, j + k + 20); RC-TB-k10 = while a qualifying trigger (BO triggers only) fired ≤ 10 bars ago (after the entry bar): SMA20 runner exit suspended and the cap extended to max(cap, j + k + 20); RC-TB-k20 = while a qualifying trigger (BO triggers only) fired ≤ 20 bars ago (after the entry bar): SMA20 runner exit suspended and the cap extended to max(cap, j + k + 20); RC-TA-k5 = while a qualifying trigger (Astra long score ≥ 70 on the trigger bar) fired ≤ 5 bars ago (after the entry bar): SMA20 runner exit suspended and the cap extended to max(cap, j + k + 20); RC-TA-k10 = while a qualifying trigger (Astra long score ≥ 70 on the trigger bar) fired ≤ 10 bars ago (after the entry bar): SMA20 runner exit suspended and the cap extended to max(cap, j + k + 20); RC-TA-k20 = while a qualifying trigger (Astra long score ≥ 70 on the trigger bar) fired ≤ 20 bars ago (after the entry bar): SMA20 runner exit suspended and the cap extended to max(cap, j + k + 20); H50-k10 = while a qualifying trigger (any ONE trigger) fired ≤ 10 bars ago (after the entry bar): runner trails SMA50 instead of SMA20; H50-k20 = while a qualifying trigger (any ONE trigger) fired ≤ 20 bars ago (after the entry bar): runner trails SMA50 instead of SMA20.

Neighbours: R-T0-k5 [R-T0-k10, RC-T0-k5]; R-T0-k10 [R-T0-k5, R-T0-k20, RC-T0-k10]; R-T0-k20 [R-T0-k10, RC-T0-k20]; R-TB-k5 [R-TB-k10, RC-TB-k5]; R-TB-k10 [R-TB-k5, R-TB-k20, RC-TB-k10]; R-TB-k20 [R-TB-k10, RC-TB-k20]; R-TA-k5 [R-TA-k10, RC-TA-k5]; R-TA-k10 [R-TA-k5, R-TA-k20, RC-TA-k10]; R-TA-k20 [R-TA-k10, RC-TA-k20]; RC-T0-k5 [RC-T0-k10, R-T0-k5]; RC-T0-k10 [RC-T0-k5, RC-T0-k20, R-T0-k10]; RC-T0-k20 [RC-T0-k10, R-T0-k20]; RC-TB-k5 [RC-TB-k10, R-TB-k5]; RC-TB-k10 [RC-TB-k5, RC-TB-k20, R-TB-k10]; RC-TB-k20 [RC-TB-k10, R-TB-k20]; RC-TA-k5 [RC-TA-k10, R-TA-k5]; RC-TA-k10 [RC-TA-k5, RC-TA-k20, R-TA-k10]; RC-TA-k20 [RC-TA-k10, R-TA-k20]; H50-k10 [H50-k20]; H50-k20 [H50-k10].

## 3. What each mechanism did (whole record)

Same entry = record trades whose (stock, signal date) is a ONE record trade; identical = same entry, exit and pnl. Missing = ONE record trades with no trade at that entry (blocked because a held trade was still open); new entries = trades on signals ONE skipped (its own trade was still open then).

| Variant | Trades | Same entry as ONE / identical to ONE | ONE trades missing / new entries | Trades with ≥ 1 suspended SMA20 exit | Trades with ≥ 1 qualifying trigger | Slot-days (sum of bars) vs ONE | Trades taken by the sized sim (mean of 20) | SMA50 exits / cap exits |
|---|---|---|---|---|---|---|---|---|
| ONE | 4,268 | 4,268 / 4,268 | 0 / 0 | 0 | 0 | 149,911 (+0.0%) | 1049 | 0 / 110 |
| R-T0-k5 | 4,237 | 4,223 / 3,842 | 45 / 14 | 382 | 2,817 | 150,260 (+0.2%) | 1048 | 0 / 110 |
| R-T0-k10 | 4,156 | 4,105 / 3,000 | 163 / 51 | 1,121 | 2,761 | 153,423 (+2.3%) | 1002 | 0 / 114 |
| R-T0-k20 | 3,795 | 3,673 / 1,873 | 595 / 122 | 1,863 | 2,482 | 168,626 (+12.5%) | 861 | 0 / 173 |
| R-TB-k5 | 4,256 | 4,244 / 3,988 | 24 / 12 | 256 | 2,135 | 150,083 (+0.1%) | 1054 | 0 / 110 |
| R-TB-k10 | 4,199 | 4,147 / 3,272 | 121 / 52 | 890 | 2,095 | 152,365 (+1.6%) | 1014 | 0 / 113 |
| R-TB-k20 | 3,935 | 3,793 / 2,236 | 475 / 142 | 1,627 | 1,914 | 164,276 (+9.6%) | 911 | 0 / 150 |
| R-TA-k5 | 4,256 | 4,244 / 3,973 | 24 / 12 | 271 | 2,429 | 150,091 (+0.1%) | 1048 | 0 / 110 |
| R-TA-k10 | 4,191 | 4,142 / 3,211 | 126 / 49 | 943 | 2,379 | 152,681 (+1.8%) | 1017 | 0 / 114 |
| R-TA-k20 | 3,900 | 3,770 / 2,124 | 498 / 130 | 1,707 | 2,162 | 165,814 (+10.6%) | 903 | 0 / 162 |
| RC-T0-k5 | 4,221 | 4,203 / 3,776 | 65 / 18 | 382 | 2,806 | 150,479 (+0.4%) | 1044 | 0 / 78 |
| RC-T0-k10 | 4,135 | 4,079 / 2,929 | 189 / 56 | 1,126 | 2,747 | 153,664 (+2.5%) | 997 | 0 / 76 |
| RC-T0-k20 | 3,748 | 3,631 / 1,796 | 637 / 117 | 1,874 | 2,444 | 169,593 (+13.1%) | 839 | 0 / 57 |
| RC-TB-k5 | 4,246 | 4,233 / 3,949 | 35 / 13 | 256 | 2,129 | 150,186 (+0.2%) | 1054 | 0 / 84 |
| RC-TB-k10 | 4,185 | 4,131 / 3,230 | 137 / 54 | 893 | 2,087 | 152,401 (+1.7%) | 1014 | 0 / 82 |
| RC-TB-k20 | 3,903 | 3,765 / 2,189 | 503 / 138 | 1,639 | 1,893 | 164,548 (+9.8%) | 905 | 0 / 71 |
| RC-TA-k5 | 4,245 | 4,230 / 3,917 | 38 / 15 | 271 | 2,421 | 150,284 (+0.2%) | 1047 | 0 / 83 |
| RC-TA-k10 | 4,176 | 4,123 / 3,152 | 145 / 53 | 945 | 2,368 | 152,892 (+2.0%) | 1015 | 0 / 80 |
| RC-TA-k20 | 3,863 | 3,736 / 2,058 | 532 / 127 | 1,718 | 2,134 | 166,554 (+11.1%) | 889 | 0 / 64 |
| H50-k10 | 4,166 | 4,113 / 3,040 | 155 / 53 | 1,085 | 2,765 | 152,803 (+1.9%) | 997 | 200 / 114 |
| H50-k20 | 3,860 | 3,734 / 1,950 | 534 / 126 | 1,846 | 2,532 | 162,487 (+8.4%) | 877 | 823 / 144 |

## 4. Random-hold controls for every variant (whole record; 20 seeds each; information — the gate uses the walk-forward record's control)

Control: the same hold mechanics, but the triggers are random NON-trigger bars inside the same trade (matched per trade on count and window [signal + 2, the variant trade's last trigger]; TA: Astra ≥ 70 on the bar). Beats = seeds with a lower value than the variant. Fired / real = fake triggers that fired / real triggers matched (lower when the control trade ended before its fake trigger bars).

| Variant | Sized CAGR | Control CAGR (min … max, mean) | Beats CAGR | Median win | Control median win (min … max, mean) | Beats med win | Control WR (mean) | Control avg loser (mean) | Control net (mean) | Fired / real (mean) |
|---|---|---|---|---|---|---|---|---|---|---|
| R-T0-k5 | 11.70% | 12.15 … 13.54 (mean 12.89)% | 0/20 | +11.26% | 11.18 … 11.31 (mean 11.26)% | 8/20 | 61.86% | −14.04% | +21,590% | 6,880 / 7,096 |
| R-T0-k10 | 12.06% | 11.34 … 14.08 (mean 12.79)% | 5/20 | +11.56% | 11.29 … 11.53 (mean 11.44)% | 20/20 | 61.39% | −13.85% | +22,067% | 6,894 / 7,152 |
| R-T0-k20 | 9.13% | 11.98 … 15.15 (mean 13.83)% | 0/20 | +12.52% | 12.09 … 12.43 (mean 12.27)% | 20/20 | 59.38% | −13.18% | +23,878% | 7,050 / 7,453 |
| R-TB-k5 | 12.04% | 12.57 … 13.30 (mean 13.00)% | 0/20 | +11.24% | 11.19 … 11.28 (mean 11.23)% | 13/20 | 61.88% | −14.05% | +21,504% | 4,678 / 4,763 |
| R-TB-k10 | 12.11% | 12.28 … 14.24 (mean 13.12)% | 0/20 | +11.37% | 11.19 … 11.42 (mean 11.33)% | 16/20 | 61.64% | −13.97% | +21,859% | 4,643 / 4,757 |
| R-TB-k20 | 9.20% | 10.57 … 13.80 (mean 12.71)% | 0/20 | +11.69% | 11.66 … 11.88 (mean 11.76)% | 4/20 | 60.40% | −13.55% | +23,312% | 4,667 / 4,875 |
| R-TA-k5 | 11.96% | 12.37 … 13.42 (mean 13.06)% | 0/20 | +11.22% | 11.20 … 11.30 (mean 11.25)% | 4/20 | 61.81% | −14.04% | +21,484% | 5,262 / 5,595 |
| R-TA-k10 | 12.60% | 11.35 … 13.71 (mean 12.50)% | 12/20 | +11.42% | 11.22 … 11.43 (mean 11.31)% | 19/20 | 61.40% | −13.91% | +21,614% | 5,209 / 5,610 |
| R-TA-k20 | 9.65% | 9.72 … 13.13 (mean 11.59)% | 0/20 | +11.99% | 11.53 … 11.86 (mean 11.72)% | 20/20 | 60.13% | −13.37% | +22,981% | 5,270 / 5,831 |
| RC-T0-k5 | 11.95% | 12.39 … 13.73 (mean 12.88)% | 0/20 | +11.29% | 11.19 … 11.32 (mean 11.26)% | 15/20 | 61.86% | −14.04% | +21,604% | 6,881 / 7,102 |
| RC-T0-k10 | 12.29% | 11.68 … 13.96 (mean 12.88)% | 4/20 | +11.57% | 11.33 … 11.54 (mean 11.46)% | 20/20 | 61.41% | −13.87% | +22,063% | 6,890 / 7,160 |
| RC-T0-k20 | 9.71% | 12.59 … 16.12 (mean 14.23)% | 0/20 | +12.47% | 12.08 … 12.51 (mean 12.26)% | 18/20 | 59.54% | −13.19% | +24,100% | 7,035 / 7,478 |
| RC-TB-k5 | 12.10% | 12.43 … 14.13 (mean 13.18)% | 0/20 | +11.22% | 11.19 … 11.28 (mean 11.22)% | 13/20 | 61.87% | −14.06% | +21,475% | 4,676 / 4,763 |
| RC-TB-k10 | 12.61% | 12.26 … 14.19 (mean 13.04)% | 5/20 | +11.33% | 11.19 … 11.42 (mean 11.33)% | 6/20 | 61.64% | −13.97% | +21,818% | 4,637 / 4,755 |
| RC-TB-k20 | 9.70% | 11.08 … 15.15 (mean 12.93)% | 0/20 | +11.65% | 11.63 … 11.99 (mean 11.76)% | 1/20 | 60.43% | −13.55% | +23,409% | 4,650 / 4,873 |
| RC-TA-k5 | 12.13% | 12.53 … 13.51 (mean 13.08)% | 0/20 | +11.20% | 11.19 … 11.29 (mean 11.24)% | 6/20 | 61.83% | −14.05% | +21,477% | 5,258 / 5,595 |
| RC-TA-k10 | 12.70% | 11.58 … 13.39 (mean 12.50)% | 12/20 | +11.40% | 11.20 … 11.42 (mean 11.30)% | 19/20 | 61.42% | −13.93% | +21,580% | 5,196 / 5,607 |
| RC-TA-k20 | 11.08% | 10.55 … 13.95 (mean 12.05)% | 3/20 | +11.95% | 11.53 … 11.82 (mean 11.70)% | 20/20 | 60.18% | −13.38% | +23,115% | 5,255 / 5,837 |
| H50-k10 | 13.08% | 11.63 … 13.86 (mean 12.74)% | 13/20 | +11.47% | 11.28 … 11.49 (mean 11.41)% | 18/20 | 61.39% | −13.86% | +21,960% | 6,880 / 7,138 |
| H50-k20 | 11.48% | 11.55 … 16.41 (mean 13.73)% | 0/20 | +11.43% | 11.52 … 11.81 (mean 11.68)% | 0/20 | 60.39% | −13.40% | +23,420% | 7,066 / 7,411 |

## 5a. Win-size audit by scope (whole record; information)

| Family | Variants | Median win (range) | > ONE? | ≥ |median loss|? | Avg win (range) | > ONE? | |Median loss| (range) | Payoff (range) | 0–2% wins (range) | ≤ ONE? | WR (range) | Avg loser (range) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| ONE | 1 | 11.20 … 11.20% | 0/1 | 0/1 | 16.79 … 16.79% | 0/1 | 13.73 … 13.73% | 1.19 … 1.19 | 3.5 … 3.5% | 1/1 | 61.9 … 61.9% | -14.06 … -14.06% |
| R | 9 | 11.22 … 12.52% | 9/9 | 0/9 | 16.81 … 19.71% | 9/9 | 12.76 … 13.70% | 1.20 … 1.54 | 3.3 … 3.7% | 5/9 | 57.6 … 61.7% | -13.96 … -12.80% |
| RC | 9 | 11.20 … 12.47% | 8/9 | 0/9 | 16.82 … 19.79% | 9/9 | 12.79 … 13.70% | 1.20 … 1.54 | 3.3 … 3.7% | 5/9 | 57.8 … 61.7% | -13.97 … -12.84% |
| H50 | 2 | 11.43 … 11.47% | 2/2 | 0/2 | 17.29 … 18.55% | 2/2 | 13.19 … 13.49% | 1.27 … 1.41 | 3.8 … 5.0% | 0/2 | 59.8 … 60.9% | -13.65 … -13.20% |

## 5b. Win-size audit by trust (whole record; information)

| Family | Variants | Median win (range) | > ONE? | ≥ |median loss|? | Avg win (range) | > ONE? | |Median loss| (range) | Payoff (range) | 0–2% wins (range) | ≤ ONE? | WR (range) | Avg loser (range) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| ONE | 1 | 11.20 … 11.20% | 0/1 | 0/1 | 16.79 … 16.79% | 0/1 | 13.73 … 13.73% | 1.19 … 1.19 | 3.5 … 3.5% | 1/1 | 61.9 … 61.9% | -14.06 … -14.06% |
| T0 | 8 | 11.26 … 12.52% | 8/8 | 0/8 | 16.91 … 19.79% | 8/8 | 12.76 … 13.69% | 1.22 … 1.54 | 3.3 … 5.0% | 4/8 | 57.6 … 61.6% | -13.92 … -12.80% |
| TB | 6 | 11.22 … 11.69% | 6/6 | 0/6 | 16.86 … 18.70% | 6/6 | 13.15 … 13.70% | 1.21 … 1.42 | 3.4 … 3.7% | 4/6 | 59.3 … 61.7% | -13.97 … -13.20% |
| TA | 6 | 11.20 … 11.99% | 5/6 | 0/6 | 16.81 … 18.93% | 6/6 | 12.95 … 13.70% | 1.20 … 1.45 | 3.5 … 3.6% | 2/6 | 58.6 … 61.7% | -13.96 … -13.02% |

## 6. Pre-2020 / 2020+ split per variant (whole record; information)

| Variant | < 2020: n / WR / med win / avg win / med loss / avg loser / total loss / net / streak (shuffled mean) | 2020+: (same) |
|---|---|---|
| ONE | 1,903 / 56.0% / +10.40% / +15.19% / −13.87% / −14.02% / −11,731% / +4,462% / 18.3 | 2,365 / 66.6% / +11.55% / +17.88% / −13.58% / −14.10% / −11,142% / +17,017% / 13.8 |
| R-T0-k5 | 1,891 / 55.4% / +10.47% / +15.42% / −13.80% / −13.82% / −11,665% / +4,480% / 18.1 | 2,346 / 66.5% / +11.70% / +17.91% / −13.51% / −14.00% / −10,986% / +16,978% / 13.1 |
| R-T0-k10 | 1,864 / 54.7% / +10.67% / +15.63% / −13.67% / −13.62% / −11,506% / +4,416% / 21.4 | 2,292 / 65.6% / +12.13% / +18.63% / −13.22% / −13.58% / −10,715% / +17,284% / 12.9 |
| R-T0-k20 | 1,734 / 51.5% / +11.35% / +17.14% / −13.23% / −13.06% / −10,982% / +4,321% / 24.6 | 2,061 / 62.8% / +13.56% / +21.48% / −12.35% / −12.52% / −9,599% / +18,197% / 13.4 |
| R-TB-k5 | 1,899 / 55.6% / +10.47% / +15.32% / −13.81% / −13.87% / −11,707% / +4,456% / 18.2 | 2,357 / 66.5% / +11.62% / +17.91% / −13.55% / −14.05% / −11,089% / +16,997% / 13.4 |
| R-TB-k10 | 1,881 / 54.9% / +10.54% / +15.41% / −13.70% / −13.70% / −11,616% / +4,307% / 21.6 | 2,318 / 66.0% / +11.82% / +18.37% / −13.35% / −13.81% / −10,866% / +17,265% / 13.6 |
| R-TB-k20 | 1,786 / 53.4% / +10.48% / +16.31% / −13.47% / −13.38% / −11,132% / +4,432% / 26.4 | 2,149 / 64.2% / +12.61% / +20.29% / −12.87% / −13.03% / −10,036% / +17,938% / 15.9 |
| R-TA-k5 | 1,901 / 55.7% / +10.40% / +15.21% / −13.84% / −13.92% / −11,717% / +4,395% / 18.1 | 2,355 / 66.5% / +11.67% / +17.89% / −13.53% / −13.99% / −11,055% / +16,935% / 13.4 |
| R-TA-k10 | 1,883 / 55.0% / +10.47% / +15.35% / −13.69% / −13.71% / −11,609% / +4,293% / 21.3 | 2,308 / 65.7% / +12.00% / +18.52% / −13.33% / −13.68% / −10,832% / +17,242% / 12.8 |
| R-TA-k20 | 1,781 / 52.7% / +10.78% / +16.42% / −13.33% / −13.21% / −11,123% / +4,295% / 25.8 | 2,119 / 63.6% / +12.98% / +20.58% / −12.64% / −12.81% / −9,892% / +17,828% / 13.4 |
| RC-T0-k5 | 1,885 / 55.3% / +10.47% / +15.38% / −13.78% / −13.81% / −11,626% / +4,420% / 17.8 | 2,336 / 66.6% / +11.75% / +18.01% / −13.52% / −14.04% / −10,967% / +17,037% / 14.0 |
| RC-T0-k10 | 1,856 / 54.6% / +10.57% / +15.51% / −13.64% / −13.60% / −11,453% / +4,279% / 21.2 | 2,279 / 65.6% / +12.20% / +18.73% / −13.25% / −13.66% / −10,692% / +17,325% / 12.2 |
| RC-T0-k20 | 1,715 / 51.3% / +11.22% / +17.21% / −13.20% / −13.05% / −10,895% / +4,247% / 23.6 | 2,033 / 63.2% / +13.68% / +21.56% / −12.46% / −12.61% / −9,431% / +18,270% / 13.4 |
| RC-TB-k5 | 1,893 / 55.5% / +10.46% / +15.28% / −13.80% / −13.86% / −11,672% / +4,392% / 17.9 | 2,353 / 66.6% / +11.62% / +17.91% / −13.55% / −14.08% / −11,070% / +17,002% / 13.4 |
| RC-TB-k10 | 1,873 / 54.9% / +10.47% / +15.29% / −13.70% / −13.70% / −11,565% / +4,169% / 21.3 | 2,312 / 66.2% / +11.81% / +18.38% / −13.38% / −13.85% / −10,830% / +17,292% / 12.7 |
| RC-TB-k20 | 1,771 / 53.2% / +10.43% / +16.38% / −13.43% / −13.34% / −11,049% / +4,395% / 25.5 | 2,132 / 64.4% / +12.62% / +20.30% / −12.87% / −13.03% / −9,880% / +18,012% / 15.8 |
| RC-TA-k5 | 1,896 / 55.7% / +10.38% / +15.16% / −13.81% / −13.91% / −11,684% / +4,323% / 17.9 | 2,349 / 66.5% / +11.70% / +17.95% / −13.53% / −14.02% / −11,051% / +16,961% / 13.1 |
| RC-TA-k10 | 1,876 / 55.1% / +10.38% / +15.24% / −13.69% / −13.71% / −11,558% / +4,182% / 21.6 | 2,300 / 65.7% / +12.01% / +18.58% / −13.33% / −13.73% / −10,818% / +17,277% / 12.2 |
| RC-TA-k20 | 1,766 / 52.5% / +10.69% / +16.44% / −13.27% / −13.19% / −11,051% / +4,203% / 24.7 | 2,097 / 63.9% / +13.01% / +20.66% / −12.66% / −12.88% / −9,760% / +17,910% / 14.3 |
| H50-k10 | 1,869 / 55.2% / +10.52% / +15.47% / −13.71% / −13.72% / −11,484% / +4,481% / 17.6 | 2,297 / 65.5% / +12.09% / +18.54% / −13.25% / −13.57% / −10,747% / +17,161% / 13.3 |
| H50-k20 | 1,757 / 54.1% / +10.37% / +16.18% / −13.60% / −13.44% / −10,844% / +4,526% / 21.3 | 2,103 / 64.5% / +12.27% / +20.20% / −12.79% / −12.94% / −9,654% / +17,764% / 14.0 |

Concrete models simulated in this step: 20 (cap 20): R-T0-k5, R-T0-k10, R-T0-k20, R-TB-k5, R-TB-k10, R-TB-k20, R-TA-k5, R-TA-k10, R-TA-k20, RC-T0-k5, RC-T0-k10, RC-T0-k20, RC-TB-k5, RC-TB-k10, RC-TB-k20, RC-TA-k5, RC-TA-k10, RC-TA-k20, H50-k10, H50-k20; plus 20 × 20 random-hold control runs.

<!-- run time 168 s -->
