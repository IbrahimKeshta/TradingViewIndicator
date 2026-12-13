<!-- r9-stocks.mjs --step wf | 101 EGX100 + 96 OPEN extra stocks -->

## 1. Parity and baseline reproduction

- Parity: r9 ONE 4,759 trades vs round-6 run6(ONE_M, r6) 4,759 (0 differ); r9 F-04L 3,950 vs round-7 runBook(DEF) 3,950 (0 differ): **identical**.
- Rounds 6-8 published (2008–2026 record, real fills): ONE 4,263 trades, net +21,522%, total loss −22,814%, exit-order streak 23, sized 14.7% / −31.1% (alphabetical ties), shuffled DD mean −36.9%; F-04L 3,560 trades, net +30,900%, total loss −21,390%, exit-order streak 23, sized 15.8% / −31.3%.
- Here: ONE 4,263 trades, net +21,522%, total loss −22,814%, exit-order streak 23, sized 14.7% / -31.1% (shuffle mean 13.5% / -36.4%); F-04L 3,560 trades, net +30,900%, total loss −21,390%, exit-order streak 23, sized 15.8% / -31.3% (shuffle mean 16.1% / -34.4%).

Year cut-offs (prior years only): 2008: BO-FT 25/33/40th pct 68/72/73% (65 stocks), gap 67th pct 37.9%; 2012: BO-FT 25/33/40th pct 61/63/65% (87 stocks), gap 67th pct 29.7%; 2016: BO-FT 25/33/40th pct 60/63/65% (112 stocks), gap 67th pct 36.4%; 2020: BO-FT 25/33/40th pct 60/63/65% (134 stocks), gap 67th pct 0.4%; 2024: BO-FT 25/33/40th pct 60/64/66% (153 stocks), gap 67th pct 10.0%; 2026: BO-FT 25/33/40th pct 63/65/67% (160 stocks), gap 67th pct 1.7%.

## 2. Whole-record log of every fixed variant (2008–2026, hindsight, information only; the walk-forward never reads this)

### Base ONE

🟢/🔴 vs the base (first row).

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **ONE** | **4,263** | **2,640 / 1,623** | **61.9%** | **+11.20%** | **−13.73%** | **1.19** | **+16.79%** | **−14.06%** | **3.5%** |
| O:S1-1 | 4,196 | 2,659 / 1,537 | 63.4% 🟢 | +10.96% 🔴 | −14.57% 🔴 | 1.12 🔴 | +16.73% 🔴 | −14.94% 🔴 | 3.6% 🔴 |
| O:S1-1.25 | 4,001 | 2,694 / 1,307 | 67.3% 🟢 | +10.85% 🔴 | −16.84% 🔴 | 0.97 🔴 | +16.63% 🔴 | −17.09% 🔴 | 3.9% 🔴 |
| O:S1-1.5 | 3,884 | 2,701 / 1,183 | 69.5% 🟢 | +10.84% 🔴 | −18.67% 🔴 | 0.90 🔴 | +16.61% 🔴 | −18.52% 🔴 | 4.1% 🔴 |
| O:S2-45 | 4,112 | 2,561 / 1,551 | 62.3% 🟢 | +11.12% 🔴 | −13.65% 🟢 | 1.20 🟢 | +16.73% 🔴 | −13.99% 🟢 | 3.4% 🟢 |
| O:S2-50 | 4,068 | 2,535 / 1,533 | 62.3% 🟢 | +11.10% 🔴 | −13.69% 🟢 | 1.19 | +16.72% 🔴 | −14.01% 🟢 | 3.4% 🟢 |
| O:S2-55 | 3,870 | 2,411 / 1,459 | 62.3% 🟢 | +11.01% 🔴 | −13.76% 🔴 | 1.18 🔴 | +16.56% 🔴 | −14.03% 🟢 | 3.5% |
| O:S3-33.3 | 3,097 | 1,886 / 1,211 | 60.9% 🔴 | +10.78% 🔴 | −13.70% 🟢 | 1.17 🔴 | +16.35% 🔴 | −13.97% 🟢 | 3.7% 🔴 |
| O:S4-3.5 | 4,220 | 2,649 / 1,571 | 62.8% 🟢 | +11.16% 🔴 | −14.05% 🔴 | 1.17 🔴 | +16.79% | −14.40% 🔴 | 3.6% 🔴 |
| O:S4-4 | 4,184 | 2,651 / 1,533 | 63.4% 🟢 | +11.16% 🔴 | −14.16% 🔴 | 1.15 🔴 | +16.79% | −14.60% 🔴 | 3.6% 🔴 |
| O:S5-10 | 4,289 | 2,658 / 1,631 | 62.0% 🟢 | +11.18% 🔴 | −13.76% 🔴 | 1.19 | +16.76% 🔴 | −14.08% 🔴 | 3.5% |
| O:S5-20 | 4,312 | 2,685 / 1,627 | 62.3% 🟢 | +11.07% 🔴 | −13.79% 🔴 | 1.19 | +16.71% 🔴 | −14.10% 🔴 | 3.6% 🔴 |
| O:S3-25 (nb) | 3,406 | 2,089 / 1,317 | 61.3% 🔴 | +10.93% 🔴 | −13.70% 🟢 | 1.17 🔴 | +16.40% 🔴 | −13.99% 🟢 | 3.7% 🔴 |
| O:S3-40 (nb) | 2,846 | 1,739 / 1,107 | 61.1% 🔴 | +10.80% 🔴 | −13.79% 🔴 | 1.17 🔴 | +16.51% 🔴 | −14.07% 🔴 | 3.8% 🔴 |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **ONE** | **+44,336%** | **−22,814%** | **−5.35%** | **+21,522%** | **+5.05%** | **+10,531%** | **1.94** | **35.0%** |
| O:S1-1 | +44,488% 🟢 | −22,964% 🔴 | −5.47% 🔴 | +21,525% 🟢 | +5.13% 🟢 | +10,447% 🔴 | 1.94 | 33.2% 🟢 |
| O:S1-1.25 | +44,814% 🟢 | −22,340% 🟢 | −5.58% 🔴 | +22,474% 🟢 | +5.62% 🟢 | +11,296% 🟢 | 2.01 🟢 | 27.4% 🟢 |
| O:S1-1.5 | +44,875% 🟢 | −21,912% 🟢 | −5.64% 🔴 | +22,963% 🟢 | +5.91% 🟢 | +11,741% 🟢 | 2.05 🟢 | 23.5% 🟢 |
| O:S2-45 | +42,853% 🔴 | −21,700% 🟢 | −5.28% 🟢 | +21,154% 🔴 | +5.14% 🟢 | +10,521% 🔴 | 1.97 🟢 | 34.8% 🟢 |
| O:S2-50 | +42,389% 🔴 | −21,472% 🟢 | −5.28% 🟢 | +20,918% 🔴 | +5.14% 🟢 | +10,449% 🔴 | 1.97 🟢 | 34.7% 🟢 |
| O:S2-55 | +39,932% 🔴 | −20,476% 🟢 | −5.29% 🟢 | +19,456% 🔴 | +5.03% 🔴 | +9,620% 🔴 | 1.95 🟢 | 34.7% 🟢 |
| O:S3-33.3 | +30,842% 🔴 | −16,923% 🟢 | −5.46% 🔴 | +13,920% 🔴 | +4.49% 🔴 | +6,233% 🔴 | 1.82 🔴 | 36.1% 🔴 |
| O:S4-3.5 | +44,483% 🟢 | −22,617% 🟢 | −5.36% 🔴 | +21,866% 🟢 | +5.18% 🟢 | +10,823% 🟢 | 1.97 🟢 | 33.9% 🟢 |
| O:S4-4 | +44,516% 🟢 | −22,387% 🟢 | −5.35% | +22,129% 🟢 | +5.29% 🟢 | +11,087% 🟢 | 1.99 🟢 | 32.9% 🟢 |
| O:S5-10 | +44,545% 🟢 | −22,965% 🔴 | −5.35% | +21,580% 🟢 | +5.03% 🔴 | +10,559% 🟢 | 1.94 | 35.0% |
| O:S5-20 | +44,856% 🟢 | −22,936% 🔴 | −5.32% 🟢 | +21,920% 🟢 | +5.08% 🟢 | +10,852% 🟢 | 1.96 🟢 | 34.7% 🟢 |
| O:S3-25 (nb) | +34,253% 🔴 | −18,427% 🟢 | −5.41% 🔴 | +15,826% 🔴 | +4.65% 🔴 | +7,457% 🔴 | 1.86 🔴 | 35.8% 🔴 |
| O:S3-40 (nb) | +28,711% 🔴 | −15,580% 🟢 | −5.47% 🔴 | +13,131% 🔴 | +4.61% 🔴 | +5,943% 🔴 | 1.84 🔴 | 35.8% 🔴 |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **ONE** | **23** | **16** | **−1,113%** | **13.5%** | **-36.4%** | **14.7% / -31.1%** |
| O:S1-1 | 24 🔴 | 16 | −1,216% 🔴 | 11.1% 🔴 | -32.4% 🟢 | 11.8% / -32.6% |
| O:S1-1.25 | 20 🟢 | 16 | −1,335% 🔴 | 11.4% 🔴 | -25.3% 🟢 | 10.3% / -25.3% |
| O:S1-1.5 | 17 🟢 | 12 🟢 | −1,326% 🔴 | 8.5% 🔴 | -25.3% 🟢 | 8.8% / -24.9% |
| O:S2-45 | 23 | 15 🟢 | −1,095% 🟢 | 12.7% 🔴 | -39.1% 🔴 | 13.1% / -37.9% |
| O:S2-50 | 23 | 15 🟢 | −1,070% 🟢 | 13.6% 🟢 | -38.6% 🔴 | 14.7% / -36.6% |
| O:S2-55 | 23 | 14 🟢 | −1,053% 🟢 | 13.6% 🟢 | -36.1% 🟢 | 15.8% / -32.2% |
| O:S3-33.3 | 17 🟢 | 12 🟢 | −1,023% 🟢 | 8.4% 🔴 | -42.5% 🔴 | 9.3% / -46.1% |
| O:S4-3.5 | 24 🔴 | 16 | −1,191% 🔴 | 14.1% 🟢 | -31.9% 🟢 | 14.9% / -30.6% |
| O:S4-4 | 24 🔴 | 16 | −1,169% 🔴 | 13.4% 🔴 | -32.0% 🟢 | 14.9% / -30.1% |
| O:S5-10 | 23 | 14 🟢 | −1,124% 🔴 | 13.8% 🟢 | -34.0% 🟢 | 15.0% / -29.5% |
| O:S5-20 | 23 | 14 🟢 | −1,102% 🟢 | 14.8% 🟢 | -32.9% 🟢 | 15.7% / -27.7% |
| O:S3-25 (nb) | 19 🟢 | 13 🟢 | −1,154% 🔴 | 8.0% 🔴 | -46.8% 🔴 | 9.3% / -47.0% |
| O:S3-40 (nb) | 19 🟢 | 13 🟢 | −973% 🟢 | 8.5% 🔴 | -45.6% 🔴 | 8.5% / -46.4% |

### Base F04L

🟢/🔴 vs the base (first row).

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **F04L** | **3,560** | **1,843 / 1,717** | **51.8%** | **+16.03%** | **−12.57%** | **2.28** | **+28.37%** | **−12.46%** | **3.5%** |
| F:S1-1 | 3,487 | 1,852 / 1,635 | 53.1% 🟢 | +15.95% 🔴 | −13.26% 🔴 | 2.15 🔴 | +28.39% 🟢 | −13.22% 🔴 | 3.6% 🔴 |
| F:S1-1.25 | 3,260 | 1,859 / 1,401 | 57.0% 🟢 | +16.00% 🔴 | −15.35% 🔴 | 1.92 🔴 | +28.55% 🟢 | −14.88% 🔴 | 3.8% 🔴 |
| F:S1-1.5 | 3,123 | 1,859 / 1,264 | 59.5% 🟢 | +16.00% 🔴 | −16.74% 🔴 | 1.77 🔴 | +28.60% 🟢 | −16.19% 🔴 | 4.1% 🔴 |
| F:S2-45 | 3,440 | 1,786 / 1,654 | 51.9% 🟢 | +16.11% 🟢 | −12.52% 🟢 | 2.29 🟢 | +28.39% 🟢 | −12.40% 🟢 | 3.5% |
| F:S2-50 | 3,406 | 1,769 / 1,637 | 51.9% 🟢 | +16.19% 🟢 | −12.52% 🟢 | 2.29 🟢 | +28.38% 🟢 | −12.42% 🟢 | 3.6% 🔴 |
| F:S2-55 | 3,264 | 1,687 / 1,577 | 51.7% 🔴 | +16.06% 🟢 | −12.52% 🟢 | 2.27 🔴 | +28.16% 🔴 | −12.40% 🟢 | 3.6% 🔴 |
| F:S3-33.3 | 2,602 | 1,310 / 1,292 | 50.3% 🔴 | +15.46% 🔴 | −12.44% 🟢 | 2.27 🔴 | +27.79% 🔴 | −12.24% 🟢 | 3.3% 🟢 |
| F:S4-3.5 | 3,514 | 1,847 / 1,667 | 52.6% 🟢 | +16.02% 🔴 | −12.72% 🔴 | 2.23 🔴 | +28.42% 🟢 | −12.77% 🔴 | 3.6% 🔴 |
| F:S4-4 | 3,477 | 1,848 / 1,629 | 53.1% 🟢 | +16.00% 🔴 | −12.93% 🔴 | 2.19 🔴 | +28.40% 🟢 | −12.95% 🔴 | 3.8% 🔴 |
| F:S5-10 | 3,581 | 1,855 / 1,726 | 51.8% | +16.02% 🔴 | −12.58% 🔴 | 2.27 🔴 | +28.38% 🟢 | −12.49% 🔴 | 3.5% |
| F:S5-20 | 3,597 | 1,871 / 1,726 | 52.0% 🟢 | +16.00% 🔴 | −12.59% 🔴 | 2.27 🔴 | +28.42% 🟢 | −12.51% 🔴 | 3.4% 🟢 |
| F:S3-25 (nb) | 2,849 | 1,454 / 1,395 | 51.0% 🔴 | +15.62% 🔴 | −12.47% 🟢 | 2.25 🔴 | +27.66% 🔴 | −12.27% 🟢 | 3.4% 🟢 |
| F:S3-40 (nb) | 2,388 | 1,208 / 1,180 | 50.6% 🔴 | +15.72% 🔴 | −12.53% 🟢 | 2.28 | +28.15% 🔴 | −12.33% 🟢 | 3.4% 🟢 |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **F04L** | **+52,290%** | **−21,390%** | **−6.01%** | **+30,900%** | **+8.68%** | **+15,846%** | **2.44** | **35.8%** |
| F:S1-1 | +52,576% 🟢 | −21,611% 🔴 | −6.20% 🔴 | +30,965% 🟢 | +8.88% 🟢 | +15,827% 🔴 | 2.43 🔴 | 34.3% 🟢 |
| F:S1-1.25 | +53,070% 🟢 | −20,843% 🟢 | −6.39% 🔴 | +32,227% 🟢 | +9.89% 🟢 | +16,934% 🟢 | 2.55 🟢 | 29.7% 🟢 |
| F:S1-1.5 | +53,161% 🟢 | −20,461% 🟢 | −6.55% 🔴 | +32,701% 🟢 | +10.47% 🟢 | +17,367% 🟢 | 2.60 🟢 | 26.7% 🟢 |
| F:S2-45 | +50,700% 🔴 | −20,508% 🟢 | −5.96% 🟢 | +30,192% 🔴 | +8.78% 🟢 | +15,633% 🔴 | 2.47 🟢 | 35.5% 🟢 |
| F:S2-50 | +50,207% 🔴 | −20,324% 🟢 | −5.97% 🟢 | +29,884% 🔴 | +8.77% 🟢 | +15,480% 🔴 | 2.47 🟢 | 35.4% 🟢 |
| F:S2-55 | +47,511% 🔴 | −19,560% 🟢 | −5.99% 🟢 | +27,951% 🔴 | +8.56% 🔴 | +14,313% 🔴 | 2.43 🔴 | 35.5% 🟢 |
| F:S3-33.3 | +36,405% 🔴 | −15,810% 🟢 | −6.08% 🔴 | +20,595% 🔴 | +7.92% 🔴 | +9,657% 🔴 | 2.30 🔴 | 36.7% 🔴 |
| F:S4-3.5 | +52,495% 🟢 | −21,281% 🟢 | −6.06% 🔴 | +31,214% 🟢 | +8.88% 🟢 | +16,076% 🟢 | 2.47 🟢 | 34.9% 🟢 |
| F:S4-4 | +52,492% 🟢 | −21,099% 🟢 | −6.07% 🔴 | +31,393% 🟢 | +9.03% 🟢 | +16,179% 🟢 | 2.49 🟢 | 34.3% 🟢 |
| F:S5-10 | +52,650% 🟢 | −21,562% 🔴 | −6.02% 🔴 | +31,088% 🟢 | +8.68% | +15,983% 🟢 | 2.44 | 35.9% 🔴 |
| F:S5-20 | +53,173% 🟢 | −21,599% 🔴 | −6.00% 🟢 | +31,574% 🟢 | +8.78% 🟢 | +16,302% 🟢 | 2.46 🟢 | 35.7% 🟢 |
| F:S3-25 (nb) | +40,213% 🔴 | −17,120% 🟢 | −6.01% | +23,092% 🔴 | +8.11% 🔴 | +11,370% 🔴 | 2.35 🔴 | 36.3% 🔴 |
| F:S3-40 (nb) | +34,010% 🔴 | −14,553% 🟢 | −6.09% 🔴 | +19,457% 🔴 | +8.15% 🔴 | +9,034% 🔴 | 2.34 🔴 | 36.4% 🔴 |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **F04L** | **23** | **19** | **−1,130%** | **16.1%** | **-34.4%** | **15.8% / -31.3%** |
| F:S1-1 | 25 🔴 | 19 | −1,261% 🔴 | 13.8% 🔴 | -33.6% 🟢 | 14.0% / -33.9% |
| F:S1-1.25 | 25 🔴 | 17 🟢 | −1,416% 🔴 | 11.4% 🔴 | -35.8% 🔴 | 11.1% / -34.8% |
| F:S1-1.5 | 24 🔴 | 16 🟢 | −1,504% 🔴 | 10.3% 🔴 | -32.3% 🟢 | 8.3% / -33.4% |
| F:S2-45 | 21 🟢 | 18 🟢 | −1,168% 🔴 | 16.6% 🟢 | -37.3% 🔴 | 17.2% / -34.4% |
| F:S2-50 | 22 🟢 | 18 🟢 | −1,135% 🔴 | 15.8% 🔴 | -34.5% 🔴 | 16.1% / -33.2% |
| F:S2-55 | 21 🟢 | 14 🟢 | −1,109% 🟢 | 16.5% 🟢 | -34.9% 🔴 | 17.4% / -32.6% |
| F:S3-33.3 | 23 | 22 🔴 | −1,058% 🟢 | 15.8% 🔴 | -39.9% 🔴 | 15.9% / -39.5% |
| F:S4-3.5 | 23 | 19 | −1,130% | 15.7% 🔴 | -35.9% 🔴 | 15.3% / -33.8% |
| F:S4-4 | 24 🔴 | 18 🟢 | −1,196% 🔴 | 14.4% 🔴 | -35.1% 🔴 | 13.6% / -33.7% |
| F:S5-10 | 23 | 19 | −1,143% 🔴 | 16.4% 🟢 | -34.6% 🔴 | 15.0% / -33.1% |
| F:S5-20 | 24 🔴 | 19 | −1,204% 🔴 | 16.7% 🟢 | -34.0% 🟢 | 14.8% / -33.0% |
| F:S3-25 (nb) | 26 🔴 | 23 🔴 | −1,206% 🔴 | 15.9% 🔴 | -40.3% 🔴 | 16.5% / -40.3% |
| F:S3-40 (nb) | 24 🔴 | 23 🔴 | −1,051% 🟢 | 16.3% 🟢 | -42.4% 🔴 | 17.3% / -42.0% |

Variant definitions: O:S1-1 = ONE; stop 1× median trend pullback (2–5 ATR); O:S1-1.25 = ONE; stop 1.25× median trend pullback (2–5 ATR); O:S1-1.5 = ONE; stop 1.5× median trend pullback (2–5 ATR); O:S2-45 = ONE; only sources with prior follow-through ≥ 45%; O:S2-50 = ONE; only sources with prior follow-through ≥ 50%; O:S2-55 = ONE; only sources with prior follow-through ≥ 55%; O:S3-33.3 = ONE; skip stocks below the 33.3th pct of BO follow-through; O:S4-3.5 = ONE; stop 3.5 ATR on gappy stocks (top tercile); O:S4-4 = ONE; stop 4 ATR on gappy stocks (top tercile); O:S5-10 = ONE; re-enter once if close > entry within 10 bars of a stop; O:S5-20 = ONE; re-enter once if close > entry within 20 bars of a stop; O:S6 = ONE; per training window, the best qualifying variants of the two best families combined; O:S3-25 = ONE; skip stocks below the 25th pct of BO follow-through; O:S3-40 = ONE; skip stocks below the 40th pct of BO follow-through; F:S1-1 = F04L; stop 1× median trend pullback (2–5 ATR); F:S1-1.25 = F04L; stop 1.25× median trend pullback (2–5 ATR); F:S1-1.5 = F04L; stop 1.5× median trend pullback (2–5 ATR); F:S2-45 = F04L; only sources with prior follow-through ≥ 45%; F:S2-50 = F04L; only sources with prior follow-through ≥ 50%; F:S2-55 = F04L; only sources with prior follow-through ≥ 55%; F:S3-33.3 = F04L; skip stocks below the 33.3th pct of BO follow-through; F:S4-3.5 = F04L; stop 3.5 ATR on gappy stocks (top tercile); F:S4-4 = F04L; stop 4 ATR on gappy stocks (top tercile); F:S5-10 = F04L; re-enter once if close > entry within 10 bars of a stop; F:S5-20 = F04L; re-enter once if close > entry within 20 bars of a stop; F:S6 = F04L; per training window, the best qualifying variants of the two best families combined; F:S3-25 = F04L; skip stocks below the 25th pct of BO follow-through; F:S3-40 = F04L; skip stocks below the 40th pct of BO follow-through.

## 3a. Walk-forward on base ONE (picks from trades CLOSED before each test year; real fills)

| Year | Base train loss/t / net/t / WR / streak / DD | Family bests | S6 | Pick | Pick train loss/t / net/t / WR / streak / DD / CAGR | Qualifying |
|---|---|---|---|---|---|---|
| 2008 | −3.99 / +10.82 / 67.7% / 9 / -11.1% | O:S1-1, O:S2-55 | O:S1-1+S2-55 | O:S2-55 | −3.93 / +11.09 / 68.3% / 8 / -10.9% / 31.2% | 3 / 12 |
| 2009 | −5.05 / +9.00 / 64.1% / 16 / -22.1% | O:S1-1, O:S4-3.5 | O:S1-1+S4-3.5 | O:S1-1 | −4.96 / +9.85 / 67.3% / 15 / -18.3% / 24.8% | 3 / 12 |
| 2010 | −5.39 / +8.98 / 64.2% / 16 / -21.7% | — | — | none → ONE | — | 0 / 11 |
| 2011 | −5.40 / +7.80 / 63.8% / 16 / -21.7% | — | — | none → ONE | — | 0 / 11 |
| 2012 | −5.82 / +6.36 / 60.6% / 16 / -21.7% | — | — | none → ONE | — | 0 / 11 |
| 2013 | −5.83 / +5.95 / 60.7% / 16 / -22.1% | — | — | none → ONE | — | 0 / 11 |
| 2014 | −5.64 / +5.76 / 61.2% / 16 / -22.1% | — | — | none → ONE | — | 0 / 11 |
| 2015 | −5.58 / +5.67 / 60.8% / 16 / -22.1% | — | — | none → ONE | — | 0 / 11 |
| 2016 | −5.75 / +5.04 / 59.4% / 16 / -32.5% | O:S2-55, O:S4-3.5 | O:S2-55+S4-3.5 | O:S2-55 | −5.66 / +5.27 / 60.3% / 15 / -28.5% / 14.1% | 4 / 12 |
| 2017 | −5.78 / +4.81 / 58.6% / 16 / -31.1% | — | — | none → ONE | — | 0 / 11 |
| 2018 | −5.57 / +5.00 / 59.8% / 16 / -31.1% | — | — | none → ONE | — | 0 / 11 |
| 2019 | −5.63 / +4.70 / 59.3% / 16 / -31.1% | — | — | none → ONE | — | 0 / 11 |
| 2020 | −5.66 / +4.25 / 58.8% / 16 / -31.1% | — | — | none → ONE | — | 0 / 11 |
| 2021 | −5.66 / +4.61 / 59.2% / 16 / -31.1% | — | — | none → ONE | — | 0 / 11 |
| 2022 | −5.74 / +4.79 / 59.5% / 16 / -31.1% | — | — | none → ONE | — | 0 / 11 |
| 2023 | −5.80 / +4.57 / 59.3% / 16 / -31.1% | — | — | none → ONE | — | 0 / 11 |
| 2024 | −5.63 / +5.04 / 60.4% / 23 / -31.1% | — | — | none → ONE | — | 0 / 11 |
| 2025 | −5.56 / +5.28 / 61.0% / 23 / -31.1% | — | — | none → ONE | — | 0 / 11 |
| 2026 | −5.36 / +5.45 / 61.9% / 23 / -31.1% | — | — | none → ONE | — | 0 / 11 |

Why fixed slots failed to qualify (counts per year: loss/t, net/t, total loss, WR, streak, DD, robustness): 2008 3/2/2/0/2/1/5; 2009 3/2/2/0/0/5/5; 2010 4/2/2/0/0/7/4; 2011 4/2/2/0/0/7/5; 2012 4/2/3/0/0/7/5; 2013 4/2/2/0/0/7/5; 2014 4/2/3/0/0/7/5; 2015 4/2/3/0/0/7/5; 2016 3/1/3/0/0/3/4; 2017 4/1/4/0/0/4/6; 2018 6/2/3/0/0/4/7; 2019 4/1/3/0/1/4/5; 2020 4/1/3/0/1/4/5; 2021 4/0/2/0/1/5/4; 2022 4/2/3/0/1/5/6; 2023 5/2/2/0/1/5/6; 2024 5/3/2/0/3/5/7; 2025 4/2/2/0/3/5/6; 2026 5/2/2/0/3/5/6.

### Full metrics (base ONE; PICK = walk-forward record)

#### A. Whole record 2008–2026 (gate set)

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **ONE** | **4,263** | **2,640 / 1,623** | **61.9%** | **+11.20%** | **−13.73%** | **1.19** | **+16.79%** | **−14.06%** | **3.5%** |
| PICK | 4,241 | 2,632 / 1,609 | 62.1% 🟢 | +11.19% 🔴 | −13.79% 🔴 | 1.19 | +16.81% 🟢 | −14.12% 🔴 | 3.5% |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **ONE** | **+44,336%** | **−22,814%** | **−5.35%** | **+21,522%** | **+5.05%** | **+10,531%** | **1.94** | **35.0%** |
| PICK | +44,256% 🔴 | −22,721% 🟢 | −5.36% 🔴 | +21,535% 🟢 | +5.08% 🟢 | +10,544% 🟢 | 1.95 🟢 | 34.9% 🟢 |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **ONE** | **23** | **16** | **−1,113%** | **13.5%** | **-36.4%** | **14.7% / -31.1%** |
| PICK | 23 | 16 | −1,113% | 14.3% 🟢 | -36.0% 🟢 | 15.9% / -31.1% |

#### B. Opened 2020+

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **ONE** | **2,360** | **1,574 / 786** | **66.7%** | **+11.55%** | **−13.56%** | **1.27** | **+17.88%** | **−14.10%** | **3.6%** |
| PICK | 2,360 | 1,574 / 786 | 66.7% | +11.55% | −13.56% | 1.27 | +17.88% | −14.10% | 3.6% |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **ONE** | **+28,143%** | **−11,082%** | **−4.70%** | **+17,060%** | **+7.23%** | **+9,801%** | **2.54** | **30.1%** |
| PICK | +28,143% | −11,082% | −4.70% | +17,060% | +7.23% | +9,801% | 2.54 | 30.1% |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **ONE** | **23** | **12** | **−1,113%** | **29.8%** | **-18.7%** | **30.4% / -17.5%** |
| PICK | 23 | 12 | −1,113% | 31.2% 🟢 | -18.3% 🟢 | 30.4% / -17.5% |

#### C. EGX30 group

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **ONE** | **1,092** | **695 / 397** | **63.6%** | **+9.95%** | **−11.52%** | **1.18** | **+13.85%** | **−11.71%** | **3.8%** |
| PICK | 1,088 | 692 / 396 | 63.6% | +9.97% 🟢 | −11.54% 🔴 | 1.18 | +13.88% 🟢 | −11.75% 🔴 | 3.9% 🔴 |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **ONE** | **+9,629%** | **−4,650%** | **−4.26%** | **+4,979%** | **+4.56%** | **+2,726%** | **2.07** | **33.5%** |
| PICK | +9,607% 🔴 | −4,653% 🔴 | −4.28% 🔴 | +4,954% 🔴 | +4.55% 🔴 | +2,701% 🔴 | 2.06 🔴 | 33.5% |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **ONE** | **12** | **8** | **−378%** | **15.6%** | **-20.1%** | **15.5% / -20.1%** |
| PICK | 12 | 8 | −378% | 15.5% 🔴 | -20.1% | 15.5% / -20.1% |

#### D. EGX70 sample

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **ONE** | **662** | **394 / 268** | **59.5%** | **+11.01%** | **−14.41%** | **1.34** | **+19.21%** | **−14.38%** | **3.3%** |
| PICK | 660 | 392 / 268 | 59.4% 🔴 | +11.01% | −14.41% | 1.34 | +19.27% 🟢 | −14.39% 🔴 | 3.3% |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **ONE** | **+7,569%** | **−3,853%** | **−5.82%** | **+3,716%** | **+5.61%** | **+1,539%** | **1.96** | **36.9%** |
| PICK | +7,552% 🔴 | −3,857% 🔴 | −5.84% 🔴 | +3,695% 🔴 | +5.60% 🔴 | +1,518% 🔴 | 1.96 | 37.0% 🔴 |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **ONE** | **8** | **7** | **−260%** | **13.7%** | **-18.6%** | **13.6% / -18.6%** |
| PICK | 8 | 7 | −269% 🔴 | 13.5% 🔴 | -19.1% 🔴 | 13.4% / -19.1% |

#### E. Named six

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **ONE** | **219** | **129 / 90** | **58.9%** | **+10.02%** | **−12.32%** | **1.27** | **+15.37%** | **−12.12%** | **3.2%** |
| PICK | 218 | 129 / 89 | 59.2% 🟢 | +10.02% | −12.23% 🟢 | 1.27 | +15.35% 🔴 | −12.10% 🟢 | 3.2% |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **ONE** | **+1,982%** | **−1,091%** | **−4.98%** | **+892%** | **+4.07%** | **+307%** | **1.82** | **37.9%** |
| PICK | +1,980% 🔴 | −1,077% 🟢 | −4.94% 🟢 | +903% 🟢 | +4.14% 🟢 | +319% 🟢 | 1.84 🟢 | 37.6% 🟢 |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **ONE** | **8** | **8** | **−204%** | **4.5%** | **-16.1%** | **4.5% / -16.1%** |
| PICK | 8 | 8 | −204% | 4.5% | -16.1% | 4.5% / -16.1% |

#### F. Extras only

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **ONE** | **1,102** | **713 / 389** | **64.7%** | **+11.87%** | **−15.02%** | **1.15** | **+17.41%** | **−15.15%** | **3.6%** |
| PICK | 1,099 | 712 / 387 | 64.8% 🟢 | +11.87% | −15.19% 🔴 | 1.14 🔴 | +17.41% | −15.28% 🔴 | 3.6% |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **ONE** | **+12,413%** | **−5,894%** | **−5.35%** | **+6,519%** | **+5.92%** | **+3,559%** | **2.11** | **32.2%** |
| PICK | +12,393% 🔴 | −5,911% 🔴 | −5.38% 🔴 | +6,482% 🔴 | +5.90% 🔴 | +3,521% 🔴 | 2.10 🔴 | 32.3% 🔴 |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **ONE** | **11** | **10** | **−498%** | **8.3%** | **-30.0%** | **9.2% / -29.9%** |
| PICK | 10 🟢 | 9 🟢 | −510% 🔴 | 8.4% 🟢 | -30.7% 🔴 | 9.1% / -30.6% |

### Validation

- Split check (total loss / loss per trade / net per trade vs base): EGX30 −4,653% vs −4,650%, −4.28 vs −4.26, +4.55 vs +4.56 → ❌; EGX70 sample −3,857% vs −3,853%, −5.84 vs −5.82, +5.60 vs +5.61 → ❌.
- Named stocks (net per trade and total loss vs base): EFIH 14 tr +0.44 vs +0.44, loss −69 vs −69 ❌; EMFD 29 tr +0.64 vs +0.64, loss −163 vs −163 ❌; BTFH 36 tr +8.42 vs +8.42, loss −204 vs −204 ❌; MASR 43 tr +0.61 vs +0.33, loss −240 vs −254 ✅; ABUK 51 tr +4.93 vs +4.93, loss −185 vs −185 ❌; TMGH 45 tr +6.62 vs +6.62, loss −215 vs −215 ❌. Improved 1/6; other stocks' net +20,632% vs +20,630% ✅ → ❌.
- Random entry, same stocks (20 seeds, each year's pick exits): mean 3,073 trades, WR 57.1%, net/trade +3.21%, sized 7.59% / -45.3% (CAGR range 4.03…10.46%) vs PICK shuffle-mean 14.33%, net/trade +5.08% → needs ≥ 8.59% and > +3.21%: ✅. (Information: the base against its own same-stock random control: base 13.52% / +5.05 vs random 7.73% / +3.27.)
- Equal-count top-trade removal (k = 214): sized CAGR PICK 15.89% vs base 14.73% → after removal 5.34% vs 5.35%: **FLIPPED** (margin 0.01).
- Tie-order shuffle (20 seeds): PICK sized CAGR 12.6…16.9% (mean 14.33), DD -40.8…-30.5% (mean -35.98); base CAGR 11.3…15.1% (mean 13.52), DD -40.5…-29.0% (mean -36.40).

### Gate (base ONE)

| G1 total loss & loss/trade lower | G2 net/trade higher | G3 WR rule | G4 streak ≤ base | G5 sized CAGR ↑, DD not deeper | G6 EGX30 & EGX70 sample | G7 named ≥4/6, others ok | G8 controls | Verdict |
|---|---|---|---|---|---|---|---|---|
| ❌ | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | **FAIL** |

Gate inputs: total loss −22,721% vs −22,814%; loss/trade −5.357 vs −5.352; net/trade +5.078 vs +5.049; WR 62.06% vs 61.93%; exit-order streak 23 vs 23; sized CAGR (shuffle mean) 14.33% vs 13.52%; sized DD -35.98% vs -36.40%.

Longest exit-order losing run: PICK 23 (entries 2022-12-20 → 2023-03-08, exits 2023-03-13 → 2023-03-19); base 23 (entries 2022-12-20 → 2023-03-08).

## 3b. Walk-forward on base F04L (picks from trades CLOSED before each test year; real fills)

| Year | Base train loss/t / net/t / WR / streak / DD | Family bests | S6 | Pick | Pick train loss/t / net/t / WR / streak / DD / CAGR | Qualifying |
|---|---|---|---|---|---|---|
| 2008 | −5.14 / +25.09 / 54.3% / 9 / -12.5% | F:S1-1 | — | F:S1-1 | −4.99 / +26.60 / 57.8% / 8 / -12.0% / 28.6% | 3 / 11 |
| 2009 | −6.32 / +22.47 / 51.9% / 16 / -25.7% | F:S2-55, F:S4-4 | F:S2-55+S4-4 | F:S2-55 | −6.25 / +22.62 / 52.4% / 15 / -23.6% / 26.8% | 6 / 12 |
| 2010 | −6.40 / +20.03 / 54.0% / 22 / -26.8% | F:S2-55 | — | F:S2-55 | −6.28 / +20.24 / 54.5% / 20 / -25.0% / 27.6% | 3 / 11 |
| 2011 | −6.49 / +16.83 / 52.9% / 22 / -26.8% | F:S2-55, F:S3-33.3, F:S4-4 | F:S2-55+S3-33.3 | F:S2-55 | −6.37 / +17.04 / 53.5% / 20 / -25.0% / 25.9% | 7 / 12 |
| 2012 | −6.79 / +14.38 / 50.8% / 22 / -26.8% | F:S2-55, F:S3-33.3 | F:S2-55+S3-33.3 | F:S3-33.3 | −6.59 / +15.55 / 50.8% / 20 / -24.1% / 22.3% | 5 / 12 |
| 2013 | −6.73 / +12.72 / 50.1% / 22 / -26.8% | F:S2-55 | — | F:S2-55 | −6.60 / +13.13 / 50.8% / 20 / -25.0% / 21.4% | 3 / 11 |
| 2014 | −6.64 / +11.85 / 49.9% / 22 / -26.8% | F:S2-55 | — | F:S2-55 | −6.50 / +12.31 / 50.6% / 20 / -25.0% / 19.8% | 3 / 11 |
| 2015 | −6.39 / +11.87 / 50.6% / 22 / -26.8% | F:S2-55 | — | F:S2-55 | −6.28 / +12.23 / 51.2% / 20 / -25.0% / 21.1% | 3 / 11 |
| 2016 | −6.54 / +10.79 / 49.7% / 22 / -26.8% | F:S2-55, F:S3-33.3 | F:S2-55+S3-33.3 | F:S3-33.3 | −6.44 / +11.79 / 49.7% / 20 / -26.8% / 18.2% | 4 / 12 |
| 2017 | −6.63 / +9.48 / 48.3% / 23 / -31.6% | — | — | none → F04L | — | 0 / 11 |
| 2018 | −6.43 / +9.64 / 48.9% / 23 / -31.2% | — | — | none → F04L | — | 0 / 11 |
| 2019 | −6.42 / +9.55 / 49.0% / 23 / -31.2% | — | — | none → F04L | — | 0 / 11 |
| 2020 | −6.45 / +8.58 / 48.5% / 23 / -31.2% | — | — | none → F04L | — | 0 / 11 |
| 2021 | −6.48 / +8.70 / 48.6% / 23 / -31.3% | — | — | none → F04L | — | 0 / 11 |
| 2022 | −6.43 / +9.21 / 49.5% / 23 / -31.3% | — | — | none → F04L | — | 0 / 11 |
| 2023 | −6.58 / +8.48 / 49.0% / 23 / -31.3% | — | — | none → F04L | — | 0 / 11 |
| 2024 | −6.42 / +8.82 / 50.0% / 23 / -31.3% | — | — | none → F04L | — | 0 / 11 |
| 2025 | −6.26 / +10.26 / 51.2% / 23 / -31.3% | — | — | none → F04L | — | 0 / 11 |
| 2026 | −6.11 / +10.07 / 51.4% / 23 / -31.3% | — | — | none → F04L | — | 0 / 11 |

Why fixed slots failed to qualify (counts per year: loss/t, net/t, total loss, WR, streak, DD, robustness): 2008 3/4/2/3/0/5/5; 2009 4/2/2/2/0/0/6; 2010 6/2/2/1/0/0/7; 2011 4/2/2/1/0/0/5; 2012 6/2/3/1/0/0/6; 2013 6/2/3/1/1/0/6; 2014 7/2/4/1/1/0/7; 2015 7/1/4/1/1/0/7; 2016 7/2/4/0/1/0/7; 2017 7/2/4/1/5/8/7; 2018 7/2/4/1/5/9/7; 2019 7/2/4/1/5/9/7; 2020 7/2/4/1/5/9/7; 2021 6/1/4/1/5/11/7; 2022 6/1/4/1/5/11/7; 2023 6/1/4/1/5/11/7; 2024 6/1/2/2/5/11/7; 2025 6/2/4/2/5/11/7; 2026 7/3/3/3/5/11/9.

### Full metrics (base F04L; PICK = walk-forward record)

#### A. Whole record 2008–2026 (gate set)

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **F04L** | **3,560** | **1,843 / 1,717** | **51.8%** | **+16.03%** | **−12.57%** | **2.28** | **+28.37%** | **−12.46%** | **3.5%** |
| PICK | 3,439 | 1,790 / 1,649 | 52.1% 🟢 | +16.00% 🔴 | −12.53% 🟢 | 2.29 🟢 | +28.52% 🟢 | −12.46% | 3.7% 🔴 |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **F04L** | **+52,290%** | **−21,390%** | **−6.01%** | **+30,900%** | **+8.68%** | **+15,846%** | **2.44** | **35.8%** |
| PICK | +51,056% 🔴 | −20,549% 🟢 | −5.98% 🟢 | +30,507% 🔴 | +8.87% 🟢 | +15,680% 🔴 | 2.48 🟢 | 35.5% 🟢 |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **F04L** | **23** | **19** | **−1,130%** | **16.1%** | **-34.4%** | **15.8% / -31.3%** |
| PICK | 21 🟢 | 19 | −1,185% 🔴 | 15.8% 🔴 | -39.4% 🔴 | 15.7% / -38.9% |

#### B. Opened 2020+

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **F04L** | **1,908** | **1,076 / 832** | **56.4%** | **+17.96%** | **−12.01%** | **2.68** | **+32.36%** | **−12.08%** | **2.9%** |
| PICK | 1,908 | 1,076 / 832 | 56.4% | +17.96% | −12.01% | 2.68 | +32.36% | −12.08% | 2.9% |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **F04L** | **+34,817%** | **−10,054%** | **−5.27%** | **+24,762%** | **+12.98%** | **+14,432%** | **3.46** | **30.2%** |
| PICK | +34,817% | −10,054% | −5.27% | +24,762% | +12.98% | +14,432% | 3.46 | 30.2% |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **F04L** | **21** | **14** | **−1,012%** | **32.3%** | **-20.4%** | **33.8% / -18.6%** |
| PICK | 21 | 14 | −1,012% | 32.2% 🔴 | -20.9% 🔴 | 33.8% / -18.6% |

#### C. EGX30 group

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **F04L** | **917** | **496 / 421** | **54.1%** | **+12.75%** | **−10.86%** | **2.25** | **+23.95%** | **−10.64%** | **4.4%** |
| PICK | 877 | 477 / 400 | 54.4% 🟢 | +12.66% 🔴 | −10.85% 🟢 | 2.26 🟢 | +23.88% 🔴 | −10.58% 🟢 | 4.7% 🔴 |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **F04L** | **+11,879%** | **−4,480%** | **−4.89%** | **+7,399%** | **+8.07%** | **+4,000%** | **2.65** | **34.7%** |
| PICK | +11,390% 🔴 | −4,232% 🟢 | −4.83% 🟢 | +7,159% 🔴 | +8.16% 🟢 | +3,840% 🔴 | 2.69 🟢 | 34.3% 🟢 |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **F04L** | **13** | **18** | **−450%** | **17.2%** | **-30.3%** | **17.7% / -29.4%** |
| PICK | 13 | 18 | −450% | 17.2% | -30.6% 🔴 | 17.9% / -29.4% |

#### D. EGX70 sample

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **F04L** | **559** | **278 / 281** | **49.7%** | **+17.11%** | **−12.69%** | **2.63** | **+33.34%** | **−12.68%** | **3.4%** |
| PICK | 549 | 275 / 274 | 50.1% 🟢 | +16.44% 🔴 | −12.69% | 2.67 🟢 | +33.65% 🟢 | −12.62% 🟢 | 3.5% 🔴 |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **F04L** | **+9,269%** | **−3,563%** | **−6.37%** | **+5,706%** | **+10.21%** | **+2,643%** | **2.60** | **37.0%** |
| PICK | +9,255% 🔴 | −3,459% 🟢 | −6.30% 🟢 | +5,796% 🟢 | +10.56% 🟢 | +2,687% 🟢 | 2.68 🟢 | 37.0% |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **F04L** | **9** | **9** | **−372%** | **18.3%** | **-22.7%** | **17.6% / -22.7%** |
| PICK | 9 | 9 | −372% | 18.1% 🔴 | -22.7% | 17.4% / -22.7% |

#### E. Named six

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **F04L** | **185** | **92 / 93** | **49.7%** | **+10.73%** | **−11.89%** | **2.44** | **+28.33%** | **−11.63%** | **3.8%** |
| PICK | 173 | 86 / 87 | 49.7% | +10.67% 🔴 | −11.89% | 2.49 🟢 | +28.86% 🟢 | −11.58% 🟢 | 4.0% 🔴 |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **F04L** | **+2,606%** | **−1,082%** | **−5.85%** | **+1,524%** | **+8.24%** | **+431%** | **2.41** | **38.9%** |
| PICK | +2,482% 🔴 | −1,007% 🟢 | −5.82% 🟢 | +1,475% 🔴 | +8.53% 🟢 | +381% 🔴 | 2.46 🟢 | 39.3% 🔴 |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **F04L** | **8** | **8** | **−258%** | **7.6%** | **-19.7%** | **7.6% / -19.7%** |
| PICK | 8 | 8 | −258% | 7.3% 🔴 | -19.7% | 7.3% / -19.7% |

#### F. Extras only

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **F04L** | **894** | **473 / 421** | **52.9%** | **+17.42%** | **−13.26%** | **2.20** | **+29.10%** | **−13.20%** | **2.7%** |
| PICK | 873 | 464 / 409 | 53.2% 🟢 | +17.43% 🟢 | −13.32% 🔴 | 2.20 | +29.14% 🟢 | −13.27% 🔴 | 2.9% 🔴 |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **F04L** | **+13,763%** | **−5,557%** | **−6.22%** | **+8,206%** | **+9.18%** | **+4,478%** | **2.48** | **33.0%** |
| PICK | +13,523% 🔴 | −5,429% 🟢 | −6.22% | +8,094% 🔴 | +9.27% 🟢 | +4,376% 🔴 | 2.49 🟢 | 32.8% 🟢 |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **F04L** | **13** | **12** | **−556%** | **14.6%** | **-33.8%** | **14.6% / -33.8%** |
| PICK | 14 🔴 | 11 🟢 | −523% 🟢 | 14.7% 🟢 | -32.2% 🟢 | 14.7% / -32.2% |

### Validation

- Split check (total loss / loss per trade / net per trade vs base): EGX30 −4,232% vs −4,480%, −4.83 vs −4.89, +8.16 vs +8.07 → ✅; EGX70 sample −3,459% vs −3,563%, −6.30 vs −6.37, +10.56 vs +10.21 → ✅.
- Named stocks (net per trade and total loss vs base): EFIH 11 tr +4.82 vs +4.82, loss −40 vs −40 ❌; EMFD 25 tr −0.43 vs −0.43, loss −152 vs −152 ❌; BTFH 27 tr +7.04 vs +6.25, loss −245 vs −296 ✅; MASR 37 tr +0.37 vs +0.86, loss −225 vs −223 ❌; ABUK 42 tr +8.15 vs +7.95, loss −205 vs −205 ✅; TMGH 31 tr +28.60 vs +26.32, loss −140 vs −166 ✅. Improved 3/6; other stocks' net +29,032% vs +29,375% ❌ → ❌.
- Random entry, same stocks (20 seeds, each year's pick exits): mean 2,445 trades, WR 50.0%, net/trade +6.64%, sized 10.70% / -44.0% (CAGR range 5.87…14.68%) vs PICK shuffle-mean 15.76%, net/trade +8.87% → needs ≥ 11.70% and > +6.64%: ✅. (Information: the base against its own same-stock random control: base 16.11% / +8.68 vs random 11.12% / +6.52.)
- Equal-count top-trade removal (k = 178): sized CAGR PICK 15.70% vs base 15.76% → after removal 6.21% vs 6.63%: **not flipped** (margin 0.42).
- Tie-order shuffle (20 seeds): PICK sized CAGR 14.4…17.5% (mean 15.76), DD -42.1…-36.6% (mean -39.36); base CAGR 14.2…18.2% (mean 16.11), DD -37.2…-31.2% (mean -34.41).

### Gate (base F04L)

| G1 total loss & loss/trade lower | G2 net/trade higher | G3 WR rule | G4 streak ≤ base | G5 sized CAGR ↑, DD not deeper | G6 EGX30 & EGX70 sample | G7 named ≥4/6, others ok | G8 controls | Verdict |
|---|---|---|---|---|---|---|---|---|
| ✅ | ✅ | ✅ | ✅ | ❌ | ✅ | ❌ | ✅ | **FAIL** |

Gate inputs: total loss −20,549% vs −21,390%; loss/trade −5.975 vs −6.008; net/trade +8.871 vs +8.680; WR 52.05% vs 51.77%; exit-order streak 21 vs 23; sized CAGR (shuffle mean) 15.76% vs 16.11%; sized DD -39.36% vs -34.41%.

Longest exit-order losing run: PICK 21 (entries 2024-02-07 → 2024-04-24, exits 2024-04-23 → 2024-05-12); base 23 (entries 2016-02-16 → 2016-06-21).

<!-- run time 590 s -->
