<!-- r12-one-loss.mjs --step log | 101 EGX100 + 96 OPEN extra stocks | dropped: none -->

## 1. Parity and baseline reproduction

- Parity: r12 engine at the base setting (ONE knobs) 4,760 trades vs round-6 run6(ONE_M, 'r6') 4,760 trades (EGX100 + 96 OPEN extras, all years): 0 differ: **identical**.
- Published (rounds 6–11, 2008–2026 record, real fills): ONE 4,263 trades, net +21,522%, total loss −22,814%, sized 14.7% / −31.1% (alphabetical ties); round-11 shuffle mean 13.38% / −36.71%, entry-order streak 16.
- Here: ONE 4,264 trades, WR 61.9%, net +21,507%, total loss −22,829%, entry-order streak 16, exit-order streak 23, sized (eqSim12) 14.65% / -31.08% vs rd-audit eqSim 14.65% / -31.08% (alphabetical ties; must be equal), shuffle mean 13.38% / -36.71%.

## 2. Whole-record log of every variant run (2008–2026, EGX100 + 96 OPEN extras, real fills; HINDSIGHT, information — the walk-forward never reads this)

C2 slots here use each family's best on this whole window by the round's selection rule (hindsight): A → none, B → none, C → none, D → none, E → none. Q = meets the selection rule on the whole window (WR ≥ ONE, median win ≥ ONE − 0.5, entry streak ≤ ONE, total loss smaller, loss/trade not worse, sized DD not deeper, net ≥ ONE, sized CAGR and every neighbour's > ONE). 🟢/🔴 vs ONE (first row). Sized = eqSim12, shuffle mean of 20 tie orders.

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **ONE** | **4,264** | **2,640 / 1,624** | **61.9%** | **+11.20%** | **−13.73%** | **1.19** | **+16.79%** | **−14.06%** | **3.5%** |
| A01 | 4,264 | 2,408 / 1,856 | 56.5% 🔴 | +8.09% 🔴 | −7.32% 🟢 | 1.59 🟢 | +13.99% 🔴 | −8.80% 🟢 | 6.8% 🔴 |
| A02 | 4,264 | 2,329 / 1,935 | 54.6% 🔴 | +7.55% 🔴 | −6.75% 🟢 | 1.73 🟢 | +13.46% 🔴 | −7.77% 🟢 | 7.3% 🔴 |
| A03 | 4,264 | 2,504 / 1,760 | 58.7% 🔴 | +9.17% 🔴 | −9.68% 🟢 | 1.42 🟢 | +14.82% 🔴 | −10.44% 🟢 | 5.7% 🔴 |
| A04 | 4,264 | 2,467 / 1,797 | 57.9% 🔴 | +8.64% 🔴 | −9.15% 🟢 | 1.48 🟢 | +14.38% 🔴 | −9.71% 🟢 | 6.3% 🔴 |
| A05 | 4,264 | 2,401 / 1,863 | 56.3% 🔴 | +8.59% 🔴 | −7.62% 🟢 | 1.56 🟢 | +14.41% 🔴 | −9.27% 🟢 | 6.3% 🔴 |
| B01 | 4,264 | 2,570 / 1,694 | 60.3% 🔴 | +9.86% 🔴 | −11.58% 🟢 | 1.32 🟢 | +15.45% 🔴 | −11.73% 🟢 | 4.9% 🔴 |
| B02 | 4,264 | 2,588 / 1,676 | 60.7% 🔴 | +10.38% 🔴 | −12.45% 🟢 | 1.28 🟢 | +16.01% 🔴 | −12.48% 🟢 | 4.7% 🔴 |
| B03 | 4,264 | 2,451 / 1,813 | 57.5% 🔴 | +9.78% 🔴 | −10.37% 🟢 | 1.50 🟢 | +15.34% 🔴 | −10.24% 🟢 | 5.4% 🔴 |
| B04 | 4,264 | 2,486 / 1,778 | 58.3% 🔴 | +10.47% 🔴 | −11.44% 🟢 | 1.43 🟢 | +16.17% 🔴 | −11.34% 🟢 | 4.4% 🔴 |
| C01 | 3,765 | 2,149 / 1,616 | 57.1% 🔴 | +12.21% 🟢 | −12.77% 🟢 | 1.33 🟢 | +17.76% 🟢 | −13.35% 🟢 | 2.2% 🟢 |
| C02 | 3,500 | 1,909 / 1,591 | 54.5% 🔴 | +13.33% 🟢 | −12.11% 🟢 | 1.50 🟢 | +18.97% 🟢 | −12.69% 🟢 | 1.3% 🟢 |
| C03 | 2,821 | 1,340 / 1,481 | 47.5% 🔴 | +15.83% 🟢 | −10.22% 🟢 | 1.95 🟢 | +21.14% 🟢 | −10.84% 🟢 | 0.9% 🟢 |
| C04 | 4,239 | 2,392 / 1,847 | 56.4% 🔴 | +11.22% 🟢 | −12.23% 🟢 | 1.35 🟢 | +16.76% 🔴 | −12.45% 🟢 | 3.4% 🟢 |
| C05 | 4,231 | 2,321 / 1,910 | 54.9% 🔴 | +11.60% 🟢 | −11.50% 🟢 | 1.44 🟢 | +17.04% 🟢 | −11.87% 🟢 | 3.2% 🟢 |
| C06 | 4,223 | 2,207 / 2,016 | 52.3% 🔴 | +11.65% 🟢 | −10.21% 🟢 | 1.57 🟢 | +17.10% 🟢 | −10.92% 🟢 | 3.6% 🔴 |
| C07 | 3,357 | 1,835 / 1,522 | 54.7% 🔴 | +13.41% 🟢 | −12.17% 🟢 | 1.50 🟢 | +19.12% 🟢 | −12.78% 🟢 | 1.5% 🟢 |
| C08 | 4,248 | 2,366 / 1,882 | 55.7% 🔴 | +11.47% 🟢 | −11.69% 🟢 | 1.40 🟢 | +16.95% 🟢 | −12.08% 🟢 | 3.6% 🔴 |
| D01 | 5,318 | 2,714 / 2,604 | 51.0% 🔴 | +8.92% 🔴 | −7.52% 🟢 | 1.74 🟢 | +14.41% 🔴 | −8.26% 🟢 | 5.9% 🔴 |
| D02 | 5,210 | 2,705 / 2,505 | 51.9% 🔴 | +9.16% 🔴 | −7.84% 🟢 | 1.71 🟢 | +14.62% 🔴 | −8.56% 🟢 | 5.7% 🔴 |
| D03 | 5,166 | 2,694 / 2,472 | 52.1% 🔴 | +9.31% 🔴 | −8.18% 🟢 | 1.68 🟢 | +14.77% 🔴 | −8.81% 🟢 | 5.6% 🔴 |
| D04 | 4,739 | 2,631 / 2,108 | 55.5% 🔴 | +10.07% 🔴 | −10.30% 🟢 | 1.52 🟢 | +15.83% 🔴 | −10.43% 🟢 | 4.4% 🔴 |
| D05 | 4,687 | 2,622 / 2,065 | 55.9% 🔴 | +10.25% 🔴 | −10.50% 🟢 | 1.50 🟢 | +16.04% 🔴 | −10.66% 🟢 | 4.3% 🔴 |
| D06 | 4,677 | 2,622 / 2,055 | 56.1% 🔴 | +10.25% 🔴 | −10.60% 🟢 | 1.49 🟢 | +16.05% 🔴 | −10.76% 🟢 | 4.2% 🔴 |
| E01 | 4,264 | 2,640 / 1,624 | 61.9% | +9.18% 🔴 | −11.82% 🟢 | 1.21 🟢 | +14.75% 🔴 | −12.14% 🟢 | 4.6% 🔴 |
| E02 | 4,264 | 2,640 / 1,624 | 61.9% | +10.06% 🔴 | −12.91% 🟢 | 1.20 🟢 | +15.73% 🔴 | −13.10% 🟢 | 4.0% 🔴 |
| E03 | 4,264 | 2,640 / 1,624 | 61.9% | +9.43% 🔴 | −12.34% 🟢 | 1.20 🟢 | +15.04% 🔴 | −12.53% 🟢 | 4.3% 🔴 |
| E04 | 4,264 | 2,640 / 1,624 | 61.9% | +10.13% 🔴 | −13.03% 🟢 | 1.20 🟢 | +15.85% 🔴 | −13.23% 🟢 | 3.9% 🔴 |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **ONE** | **+44,336%** | **−22,829%** | **−5.35%** | **+21,507%** | **+5.04%** | **+10,516%** | **1.94** | **35.0%** |
| A01 | +33,681% 🔴 | −16,331% 🟢 | −3.83% 🟢 | +17,350% 🔴 | +4.07% 🔴 | +7,697% 🔴 | 2.06 🟢 | 35.0% |
| A02 | +31,348% 🔴 | −15,040% 🟢 | −3.53% 🟢 | +16,308% 🔴 | +3.82% 🔴 | +6,986% 🔴 | 2.08 🟢 | 35.0% |
| A03 | +37,113% 🔴 | −18,378% 🟢 | −4.31% 🟢 | +18,736% 🔴 | +4.39% 🔴 | +8,642% 🔴 | 2.02 🟢 | 35.0% |
| A04 | +35,482% 🔴 | −17,441% 🟢 | −4.09% 🟢 | +18,041% 🔴 | +4.23% 🔴 | +8,154% 🔴 | 2.03 🟢 | 35.0% |
| A05 | +34,602% 🔴 | −17,262% 🟢 | −4.05% 🟢 | +17,340% 🔴 | +4.07% 🔴 | +7,583% 🔴 | 2.00 🟢 | 35.0% |
| B01 | +39,710% 🔴 | −19,864% 🟢 | −4.66% 🟢 | +19,846% 🔴 | +4.65% 🔴 | +9,460% 🔴 | 2.00 🟢 | 35.0% |
| B02 | +41,443% 🔴 | −20,918% 🟢 | −4.91% 🟢 | +20,524% 🔴 | +4.81% 🔴 | +9,907% 🔴 | 1.98 🟢 | 35.0% |
| B03 | +37,589% 🔴 | −18,574% 🟢 | −4.36% 🟢 | +19,015% 🔴 | +4.46% 🔴 | +8,985% 🔴 | 2.02 🟢 | 35.0% |
| B04 | +40,204% 🔴 | −20,170% 🟢 | −4.73% 🟢 | +20,033% 🔴 | +4.70% 🔴 | +9,704% 🔴 | 1.99 🟢 | 35.0% |
| C01 | +38,167% 🔴 | −21,569% 🟢 | −5.73% 🔴 | +16,598% 🔴 | +4.41% 🔴 | +7,700% 🔴 | 1.77 🔴 | 40.7% 🔴 |
| C02 | +36,215% 🔴 | −20,185% 🟢 | −5.77% 🔴 | +16,030% 🔴 | +4.58% 🔴 | +7,825% 🔴 | 1.79 🔴 | 43.7% 🔴 |
| C03 | +28,325% 🔴 | −16,054% 🟢 | −5.69% 🔴 | +12,271% 🔴 | +4.35% 🔴 | +6,303% 🔴 | 1.76 🔴 | 51.3% 🔴 |
| C04 | +40,081% 🔴 | −23,002% 🔴 | −5.43% 🔴 | +17,079% 🔴 | +4.03% 🔴 | +7,425% 🔴 | 1.74 🔴 | 35.7% 🔴 |
| C05 | +39,552% 🔴 | −22,676% 🟢 | −5.36% 🔴 | +16,876% 🔴 | +3.99% 🔴 | +7,422% 🔴 | 1.74 🔴 | 35.9% 🔴 |
| C06 | +37,747% 🔴 | −22,014% 🟢 | −5.21% 🟢 | +15,733% 🔴 | +3.73% 🔴 | +6,909% 🔴 | 1.71 🔴 | 36.1% 🔴 |
| C07 | +35,085% 🔴 | −19,454% 🟢 | −5.79% 🔴 | +15,631% 🔴 | +4.66% 🔴 | +7,572% 🔴 | 1.80 🔴 | 43.3% 🔴 |
| C08 | +40,105% 🔴 | −22,733% 🟢 | −5.35% | +17,372% 🔴 | +4.09% 🔴 | +7,678% 🔴 | 1.76 🔴 | 35.7% 🔴 |
| D01 | +39,097% 🔴 | −21,520% 🟢 | −4.05% 🟢 | +17,577% 🔴 | +3.31% 🔴 | +7,241% 🔴 | 1.82 🔴 | 12.7% 🟢 |
| D02 | +39,542% 🔴 | −21,438% 🟢 | −4.11% 🟢 | +18,105% 🔴 | +3.47% 🔴 | +7,659% 🔴 | 1.84 🔴 | 13.6% 🟢 |
| D03 | +39,782% 🔴 | −21,785% 🟢 | −4.22% 🟢 | +17,996% 🔴 | +3.48% 🔴 | +7,567% 🔴 | 1.83 🔴 | 14.8% 🟢 |
| D04 | +41,659% 🔴 | −21,994% 🟢 | −4.64% 🟢 | +19,664% 🔴 | +4.15% 🔴 | +9,171% 🔴 | 1.89 🔴 | 21.5% 🟢 |
| D05 | +42,045% 🔴 | −22,009% 🟢 | −4.70% 🟢 | +20,036% 🔴 | +4.27% 🔴 | +9,391% 🔴 | 1.91 🔴 | 22.1% 🟢 |
| D06 | +42,094% 🔴 | −22,103% 🟢 | −4.73% 🟢 | +19,991% 🔴 | +4.27% 🔴 | +9,346% 🔴 | 1.90 🔴 | 22.6% 🟢 |
| E01 | +38,936% 🔴 | −19,720% 🟢 | −4.62% 🟢 | +19,217% 🔴 | +4.51% 🔴 | +8,777% 🔴 | 1.97 🟢 | 35.0% |
| E02 | +41,522% 🔴 | −21,274% 🟢 | −4.99% 🟢 | +20,247% 🔴 | +4.75% 🔴 | +9,505% 🔴 | 1.95 🟢 | 35.0% |
| E03 | +39,693% 🔴 | −20,342% 🟢 | −4.77% 🟢 | +19,351% 🔴 | +4.54% 🔴 | +8,789% 🔴 | 1.95 🟢 | 35.0% |
| E04 | +41,856% 🔴 | −21,486% 🟢 | −5.04% 🟢 | +20,371% 🔴 | +4.78% 🔴 | +9,566% 🔴 | 1.95 🟢 | 35.0% |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **ONE** | **23** | **16** | **−1,113%** | **13.4%** | **-36.7%** | **14.6% / -31.1%** |
| A01 | 23 | 17 🔴 | −814% 🟢 | 11.5% 🔴 | -29.4% 🟢 | 12.0% / -24.6% |
| A02 | 23 | 17 🔴 | −782% 🟢 | 10.8% 🔴 | -27.3% 🟢 | 11.5% / -22.8% |
| A03 | 23 | 16 | −914% 🟢 | 12.2% 🔴 | -32.0% 🟢 | 13.2% / -26.5% |
| A04 | 23 | 16 | −892% 🟢 | 11.7% 🔴 | -30.7% 🟢 | 12.7% / -25.1% |
| A05 | 23 | 23 🔴 | −849% 🟢 | 12.1% 🔴 | -28.3% 🟢 | 12.7% / -23.2% |
| B01 | 23 | 16 | −943% 🟢 | 12.5% 🔴 | -33.4% 🟢 | 13.5% / -28.2% |
| B02 | 23 | 16 | −988% 🟢 | 12.6% 🔴 | -34.9% 🟢 | 14.0% / -29.4% |
| B03 | 24 🔴 | 16 | −858% 🟢 | 12.0% 🔴 | -31.8% 🟢 | 12.9% / -26.9% |
| B04 | 24 🔴 | 20 🔴 | −925% 🟢 | 12.2% 🔴 | -34.0% 🟢 | 13.6% / -28.6% |
| C01 | 20 🟢 | 13 🟢 | −1,196% 🔴 | 10.1% 🔴 | -32.8% 🟢 | 10.5% / -32.6% |
| C02 | 20 🟢 | 19 🔴 | −1,170% 🔴 | 11.5% 🔴 | -35.8% 🟢 | 11.8% / -37.1% |
| C03 | 28 🔴 | 28 🔴 | −921% 🟢 | 11.7% 🔴 | -33.0% 🟢 | 12.6% / -31.1% |
| C04 | 24 🔴 | 16 | −1,279% 🔴 | 10.3% 🔴 | -35.9% 🟢 | 12.1% / -32.3% |
| C05 | 24 🔴 | 20 🔴 | −1,224% 🔴 | 10.1% 🔴 | -34.4% 🟢 | 11.5% / -30.0% |
| C06 | 24 🔴 | 28 🔴 | −1,141% 🔴 | 9.9% 🔴 | -31.5% 🟢 | 11.5% / -26.9% |
| C07 | 20 🟢 | 17 🔴 | −1,156% 🔴 | 10.9% 🔴 | -35.1% 🟢 | 10.7% / -34.0% |
| C08 | 24 🔴 | 18 🔴 | −1,206% 🔴 | 10.2% 🔴 | -37.1% 🔴 | 10.9% / -32.8% |
| D01 | 23 | 19 🔴 | −1,128% 🔴 | 12.7% 🔴 | -28.3% 🟢 | 11.8% / -27.3% |
| D02 | 23 | 20 🔴 | −1,018% 🟢 | 13.0% 🔴 | -33.2% 🟢 | 12.8% / -33.2% |
| D03 | 23 | 18 🔴 | −1,016% 🟢 | 11.9% 🔴 | -31.6% 🟢 | 12.3% / -32.3% |
| D04 | 23 | 18 🔴 | −1,061% 🟢 | 14.4% 🟢 | -29.3% 🟢 | 15.4% / -27.8% |
| D05 | 27 🔴 | 18 🔴 | −1,163% 🔴 | 14.9% 🟢 | -31.0% 🟢 | 15.7% / -28.5% |
| D06 | 27 🔴 | 18 🔴 | −1,163% 🔴 | 15.0% 🟢 | -30.2% 🟢 | 15.6% / -30.6% |
| E01 | 23 | 16 | −954% 🟢 | 11.1% 🔴 | -30.3% 🟢 | 11.3% / -26.3% |
| E02 | 23 | 16 | −963% 🟢 | 11.4% 🔴 | -32.5% 🟢 | 12.2% / -28.2% |
| E03 | 23 | 16 | −950% 🟢 | 10.8% 🔴 | -33.8% 🟢 | 10.9% / -27.3% |
| E04 | 23 | 16 | −974% 🟢 | 11.4% 🔴 | -33.9% 🟢 | 12.2% / -27.8% |

Why each slot misses the selection rule on the whole window: A01 WR+medWin+streak+net+CAGR+nb; A02 WR+medWin+streak+net+CAGR+nb; A03 WR+medWin+net+CAGR+nb; A04 WR+medWin+net+CAGR+nb; A05 WR+medWin+streak+net+CAGR+nb; B01 WR+medWin+net+CAGR+nb; B02 WR+medWin+net+CAGR+nb; B03 WR+medWin+net+CAGR+nb; B04 WR+medWin+streak+net+CAGR+nb; C01 WR+lossPT+net+CAGR+nb; C02 WR+streak+lossPT+net+CAGR+nb; C03 WR+streak+lossPT+net+CAGR+nb; C04 WR+loss+lossPT+net+CAGR+nb; C05 WR+streak+lossPT+net+CAGR+nb; C06 WR+streak+net+CAGR+nb; C07 WR+streak+lossPT+net+CAGR+nb; C08 WR+streak+DD+net+CAGR+nb; D01 WR+medWin+streak+net+CAGR+nb; D02 WR+medWin+streak+net+CAGR+nb; D03 WR+medWin+streak+net+CAGR+nb; D04 WR+medWin+streak+net+nb; D05 WR+medWin+streak+net+nb; D06 WR+medWin+streak+net+nb; E01 medWin+net+CAGR+nb; E02 medWin+net+CAGR+nb; E03 medWin+net+CAGR+nb; E04 medWin+net+CAGR+nb.

Variant definitions: ONE = ONE (next-open entry, 1/3 at +3 ATR, SMA20 runner, 3-ATR stop, cap 120); A01 = starter 1/2, add the rest on the first close ≥ entry + 1 ATR (≤ 20 bars); A02 = starter 1/2, add the rest on the first close ≥ entry + 1.5 ATR (≤ 20 bars); A03 = starter 2/3, add the rest on the first close ≥ entry + 1 ATR (≤ 20 bars); A04 = starter 2/3, add the rest on the first close ≥ entry + 1.5 ATR (≤ 20 bars); A05 = starter 1/2, add the rest on the first close above the signal-bar high after bar 2 (≤ 20 bars); B01 = sell 1/3 at the first close ≤ entry − 1.5 ATR; B02 = sell 1/3 at the first close ≤ entry − 2 ATR; B03 = sell 1/2 at the first close ≤ entry − 1.5 ATR; B04 = sell 1/2 at the first close ≤ entry − 2 ATR; C01 = limit at signal close − 0.25 ATR for 5 bars, else miss; C02 = limit at signal close − 0.5 ATR for 5 bars, else miss; C03 = limit at signal close − 1 ATR for 5 bars, else miss; C04 = limit at signal close − 0.25 ATR for 5 bars, else buy at the next open; C05 = limit at signal close − 0.5 ATR for 5 bars, else buy at the next open; C06 = limit at signal close − 1 ATR for 5 bars, else buy at the next open; C07 = limit at signal close − 0.5 ATR for 3 bars, else miss; C08 = limit at signal close − 0.5 ATR for 3 bars, else buy at the next open; D01 = heat exit: ≥ 3 unarmed below entry − 1.5 ATR and EGX30 ≤ −3% over 5 bars; D02 = heat exit: ≥ 4 unarmed below entry − 1.5 ATR and EGX30 ≤ −3% over 5 bars; D03 = heat exit: ≥ 5 unarmed below entry − 1.5 ATR and EGX30 ≤ −3% over 5 bars; D04 = heat exit: ≥ 3 unarmed below entry − 1.5 ATR and EGX30 ≤ −5% over 5 bars; D05 = heat exit: ≥ 4 unarmed below entry − 1.5 ATR and EGX30 ≤ −5% over 5 bars; D06 = heat exit: ≥ 5 unarmed below entry − 1.5 ATR and EGX30 ≤ −5% over 5 bars; E01 = ½ size when breadth fell ≥ 15 pts from its 20-bar max; E02 = ½ size when breadth fell ≥ 25 pts from its 20-bar max; E03 = ½ size when breadth fell ≥ 15 pts from its 20-bar max (max ≥ 60%); E04 = ½ size when breadth fell ≥ 25 pts from its 20-bar max (max ≥ 60%).

## 3. What each mechanism did (whole record; information)

| Variant | Trades | Limit fills / late buys / misses (C) | Adds made (A) | Scale-outs made (B) | Heat exits / fire dates / iterations (D) | Half-size trades (E) |
|---|---|---|---|---|---|---|
| ONE | 4,264 | — | — | — | — | — |
| A01 | 4,264 | — | 2,779 | — | — | — |
| A02 | 4,264 | — | 2,429 | — | — | — |
| A03 | 4,264 | — | 2,779 | — | — | — |
| A04 | 4,264 | — | 2,429 | — | — | — |
| A05 | 4,264 | — | 2,997 | — | — | — |
| B01 | 4,264 | — | — | 2,098 | — | — |
| B02 | 4,264 | — | — | 1,736 | — | — |
| B03 | 4,264 | — | — | 2,098 | — | — |
| B04 | 4,264 | — | — | 1,736 | — | — |
| C01 | 3,765 | 3,765 / 0 / 1,441 (all years) | — | — | — | — |
| C02 | 3,500 | 3,500 / 0 / 2,129 (all years) | — | — | — | — |
| C03 | 2,821 | 2,821 / 0 / 4,170 (all years) | — | — | — | — |
| C04 | 4,239 | 3,402 / 837 / 0 (all years) | — | — | — | — |
| C05 | 4,231 | 2,975 / 1,256 / 0 (all years) | — | — | — | — |
| C06 | 4,223 | 2,028 / 2,195 / 0 (all years) | — | — | — | — |
| C07 | 3,357 | 3,357 / 0 / 2,847 (all years) | — | — | — | — |
| C08 | 4,248 | 2,673 / 1,575 / 0 (all years) | — | — | — | — |
| D01 | 5,318 | — | — | — | 2,322 / 130 / 9 | — |
| D02 | 5,210 | — | — | — | 2,124 / 108 / 11 | — |
| D03 | 5,166 | — | — | — | 2,009 / 96 / 7 | — |
| D04 | 4,739 | — | — | — | 1,163 / 71 / 5 | — |
| D05 | 4,687 | — | — | — | 1,084 / 60 / 5 | — |
| D06 | 4,677 | — | — | — | 1,049 / 55 / 6 | — |
| E01 | 4,264 | — | — | — | — | 1,075 |
| E02 | 4,264 | — | — | — | — | 533 |
| E03 | 4,264 | — | — | — | — | 906 |
| E04 | 4,264 | — | — | — | — | 468 |

## 4. Win-size audit by family (whole record; information)

| Family | Variants | Median win (range) | Median win ≥ ONE − 0.5? | |Median loss| (range) | Payoff (range) | 0–2% wins (range) | WR (range) | Avg loser (range) |
|---|---|---|---|---|---|---|---|---|
| ONE | 1 | 11.20 … 11.20% | 1/1 | 13.73 … 13.73% | 1.19 … 1.19 | 3.5 … 3.5% | 61.9 … 61.9% | -14.06 … -14.06% |
| A | 5 | 7.55 … 9.17% | 0/5 | 6.75 … 9.68% | 1.42 … 1.73 | 5.7 … 7.3% | 54.6 … 58.7% | -10.44 … -7.77% |
| B | 4 | 9.78 … 10.47% | 0/4 | 10.37 … 12.45% | 1.28 … 1.50 | 4.4 … 5.4% | 57.5 … 60.7% | -12.48 … -10.24% |
| C | 8 | 11.22 … 15.83% | 8/8 | 10.21 … 12.77% | 1.33 … 1.95 | 0.9 … 3.6% | 47.5 … 57.1% | -13.35 … -10.84% |
| D | 6 | 8.92 … 10.25% | 0/6 | 7.52 … 10.60% | 1.49 … 1.74 | 4.2 … 5.9% | 51.0 … 56.1% | -10.76 … -8.26% |
| E | 4 | 9.18 … 10.13% | 0/4 | 11.82 … 13.03% | 1.20 … 1.21 | 3.9 … 4.6% | 61.9 … 61.9% | -13.23 … -12.14% |

## 5. Pre-2020 / 2020+ split per variant (whole record; information)

| Variant | <2020 trades / WR / net / total loss / loss per trade | 2020+ trades / WR / net / total loss / loss per trade |
|---|---|---|
| ONE | 1,903 / 56.0% / +4,462% / −11,731% / −6.16% | 2,361 / 66.7% / +17,045% / −11,097% / −4.70% |
| A01 | 1,903 / 51.3% / +3,946% / −8,413% / −4.42% | 2,361 / 60.6% / +13,404% / −7,918% / −3.35% |
| A02 | 1,903 / 49.9% / +3,578% / −7,740% / −4.07% | 2,361 / 58.4% / +12,730% / −7,300% / −3.09% |
| A03 | 1,903 / 53.1% / +4,118% / −9,478% / −4.98% | 2,361 / 63.2% / +14,617% / −8,900% / −3.77% |
| A04 | 1,903 / 52.4% / +3,873% / −9,005% / −4.73% | 2,361 / 62.3% / +14,168% / −8,437% / −3.57% |
| A05 | 1,903 / 51.4% / +3,689% / −8,908% / −4.68% | 2,361 / 60.2% / +13,651% / −8,354% / −3.54% |
| B01 | 1,903 / 54.6% / +4,233% / −10,141% / −5.33% | 2,361 / 64.8% / +15,613% / −9,723% / −4.12% |
| B02 | 1,903 / 54.8% / +4,403% / −10,705% / −5.63% | 2,361 / 65.4% / +16,122% / −10,213% / −4.33% |
| B03 | 1,903 / 52.0% / +4,119% / −9,415% / −4.95% | 2,361 / 61.9% / +14,896% / −9,158% / −3.88% |
| B04 | 1,903 / 52.8% / +4,373% / −10,266% / −5.39% | 2,361 / 62.7% / +15,660% / −9,905% / −4.20% |
| C01 | 1,657 / 51.3% / +3,454% / −10,512% / −6.34% | 2,108 / 61.6% / +13,144% / −11,057% / −5.25% |
| C02 | 1,553 / 48.3% / +3,281% / −9,909% / −6.38% | 1,947 / 59.5% / +12,749% / −10,275% / −5.28% |
| C03 | 1,251 / 43.3% / +2,827% / −7,468% / −5.97% | 1,570 / 50.8% / +9,444% / −8,585% / −5.47% |
| C04 | 1,894 / 51.2% / +3,532% / −11,367% / −6.00% | 2,345 / 60.6% / +13,547% / −11,635% / −4.96% |
| C05 | 1,891 / 49.6% / +3,425% / −11,186% / −5.92% | 2,340 / 59.1% / +13,451% / −11,490% / −4.91% |
| C06 | 1,890 / 47.6% / +3,200% / −10,926% / −5.78% | 2,333 / 56.1% / +12,533% / −11,088% / −4.75% |
| C07 | 1,467 / 48.6% / +3,233% / −9,387% / −6.40% | 1,890 / 59.4% / +12,398% / −10,067% / −5.33% |
| C08 | 1,898 / 50.5% / +3,471% / −11,288% / −5.95% | 2,350 / 59.9% / +13,901% / −11,445% / −4.87% |
| D01 | 2,303 / 48.3% / +4,738% / −9,491% / −4.12% | 3,015 / 53.1% / +12,839% / −12,029% / −3.99% |
| D02 | 2,238 / 48.9% / +4,948% / −9,609% / −4.29% | 2,972 / 54.2% / +13,157% / −11,829% / −3.98% |
| D03 | 2,209 / 49.2% / +4,708% / −9,989% / −4.52% | 2,957 / 54.3% / +13,289% / −11,797% / −3.99% |
| D04 | 2,093 / 51.2% / +4,628% / −10,541% / −5.04% | 2,646 / 59.0% / +15,037% / −11,453% / −4.33% |
| D05 | 2,065 / 51.6% / +4,823% / −10,587% / −5.13% | 2,622 / 59.4% / +15,213% / −11,422% / −4.36% |
| D06 | 2,055 / 51.8% / +4,778% / −10,681% / −5.20% | 2,622 / 59.4% / +15,213% / −11,422% / −4.36% |
| E01 | 1,903 / 56.0% / +4,148% / −10,178% / −5.35% | 2,361 / 66.7% / +15,069% / −9,541% / −4.04% |
| E02 | 1,903 / 56.0% / +4,068% / −11,065% / −5.81% | 2,361 / 66.7% / +16,180% / −10,210% / −4.32% |
| E03 | 1,903 / 56.0% / +4,101% / −10,542% / −5.54% | 2,361 / 66.7% / +15,250% / −9,800% / −4.15% |
| E04 | 1,903 / 56.0% / +4,089% / −11,154% / −5.86% | 2,361 / 66.7% / +16,281% / −10,332% / −4.38% |

## 6. Exit reasons (whole record; information)

- ONE: Target, then Trail 2642; Stop 1493; Time 81; Target, then Time 29; Target, then Stop 19.
- A01: Target, then Trail 2642; Stop 1493; Time 81; Target, then Time 29; Target, then Stop 19.
- A02: Target, then Trail 2642; Stop 1493; Time 81; Target, then Time 29; Target, then Stop 19.
- A03: Target, then Trail 2642; Stop 1493; Time 81; Target, then Time 29; Target, then Stop 19.
- A04: Target, then Trail 2642; Stop 1493; Time 81; Target, then Time 29; Target, then Stop 19.
- A05: Target, then Trail 2642; Stop 1493; Time 81; Target, then Time 29; Target, then Stop 19.
- B01: Target, then Trail 2642; Stop 1493; Time 81; Target, then Time 29; Target, then Stop 19.
- B02: Target, then Trail 2642; Stop 1493; Time 81; Target, then Time 29; Target, then Stop 19.
- B03: Target, then Trail 2642; Stop 1493; Time 81; Target, then Time 29; Target, then Stop 19.
- B04: Target, then Trail 2642; Stop 1493; Time 81; Target, then Time 29; Target, then Stop 19.
- C01: Target, then Trail 2112; Stop 1533; Time 80; Target, then Time 28; Target, then Stop 12.
- C02: Target, then Trail 1858; Stop 1528; Time 74; Target, then Time 29; Target, then Stop 11.
- C03: Stop 1448; Target, then Trail 1292; Time 53; Target, then Time 20; Target, then Stop 8.
- C04: Target, then Trail 2599; Stop 1513; Time 82; Target, then Time 30; Target, then Stop 15.
- C05: Target, then Trail 2583; Stop 1521; Time 83; Target, then Time 30; Target, then Stop 14.
- C06: Target, then Trail 2571; Stop 1524; Time 84; Target, then Time 30; Target, then Stop 14.
- C07: Target, then Trail 1792; Stop 1455; Time 74; Target, then Time 25; Target, then Stop 11.
- C08: Target, then Trail 2603; Stop 1518; Time 82; Target, then Time 30; Target, then Stop 15.
- D01: Heat 2322; Target, then Trail 2302; Stop 674; Target, then Stop 19; Target, then Time 1.
- D02: Target, then Trail 2355; Heat 2124; Stop 711; Target, then Stop 19; Target, then Time 1.
- D03: Target, then Trail 2371; Heat 2009; Stop 766; Target, then Stop 19; Target, then Time 1.
- D04: Target, then Trail 2509; Heat 1163; Stop 1021; Target, then Stop 19; Time 17; Target, then Time 10.
- D05: Target, then Trail 2522; Heat 1084; Stop 1035; Target, then Stop 19; Time 17; Target, then Time 10.
- D06: Target, then Trail 2528; Stop 1055; Heat 1049; Target, then Stop 18; Time 17; Target, then Time 10.
- E01: Target, then Trail 2642; Stop 1493; Time 81; Target, then Time 29; Target, then Stop 19.
- E02: Target, then Trail 2642; Stop 1493; Time 81; Target, then Time 29; Target, then Stop 19.
- E03: Target, then Trail 2642; Stop 1493; Time 81; Target, then Time 29; Target, then Stop 19.
- E04: Target, then Trail 2642; Stop 1493; Time 81; Target, then Time 29; Target, then Stop 19.

Concrete models simulated in this step: 28 (distinct knob sets).

<!-- run time 27 s -->
