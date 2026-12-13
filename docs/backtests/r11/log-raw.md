<!-- r11-sc-exit.mjs --step log | 101 EGX100 + 96 OPEN extra stocks -->

## 1. Parity and baseline reproduction

- Parity: r11 engine at the base setting (ONE knobs) 4,760 trades vs round-6 run6(ONE_M, 'r6') 4,760 trades (EGX100 + 96 OPEN extras, all years): 0 differ: **identical**.
- Rounds 6–10 published (2008–2026 record, real fills): ONE 4,263 trades, net +21,522%, total loss −22,814%, sized 14.7% / −31.1% (alphabetical ties); r9/r10 shuffle mean DD −36.9%.
- Here: ONE 4,264 trades, WR 61.9%, net +21,507%, total loss −22,829%, entry-order streak 16, exit-order streak 23, sized 14.6% / -31.1% (alphabetical ties), shuffle mean 13.4% / -36.7%.

## 2. Whole-record log of every variant run (2008–2026, EGX100 + 96 OPEN extras, real fills; hindsight, information — the walk-forward never reads this)

K and C slots here use each family's best on this whole window by the round's selection rule (hindsight): L → none, P → none, H → none, K → none. Q = meets the selection rule on the whole window (median win ≥ |median loss|, WR ≥ ONE − 3, entry streak ≤ ONE, total loss ≤ ONE, sized DD ≤ ONE + 2, sized CAGR and every neighbour's > ONE). 🟢/🔴 vs ONE (first row). T02 and L06 are the same concrete model. Rows marked * (added after the first log run was read; information only): no member of that family qualifies on the whole window, so K and C are shown on the highest-scoring member (L → L06, P → P06, H → H06, K → L06~g25).

(a) Trade quality

| Model | Trades | W / L | WR | Med win | Med loss | Payoff | Avg win | Avg loss | 0–2% wins |
|---|---|---|---|---|---|---|---|---|---|
| **ONE** | **4,264** | **2,640 / 1,624** | **61.9%** | **+11.20%** | **−13.73%** | **1.19** | **+16.79%** | **−14.06%** | **3.5%** |
| T01 | 3,367 | 1,765 / 1,602 | 52.4% 🔴 | +2.48% 🔴 | −11.74% 🟢 | 3.37 🟢 | +28.56% 🟢 | −8.49% 🟢 | 22.3% 🔴 |
| T02 | 3,316 | 1,777 / 1,539 | 53.6% 🔴 | +2.45% 🔴 | −8.20% 🟢 | 3.29 🟢 | +28.56% 🟢 | −8.68% 🟢 | 22.8% 🔴 |
| L01 | 3,012 | 826 / 2,186 | 27.4% 🔴 | +18.64% 🟢 | −2.47% 🟢 | 10.14 🟢 | +61.68% 🟢 | −6.08% 🟢 | 9.3% 🔴 |
| L02 | 2,851 | 1,617 / 1,234 | 56.7% 🔴 | +3.28% 🔴 | −12.71% 🟢 | 2.62 🟢 | +31.99% 🟢 | −12.22% 🟢 | 16.8% 🔴 |
| L03 | 2,462 | 1,270 / 1,192 | 51.6% 🔴 | +4.57% 🔴 | −13.26% 🟢 | 3.28 🟢 | +42.45% 🟢 | −12.94% 🟢 | 12.8% 🔴 |
| L04 | 2,616 | 1,460 / 1,156 | 55.8% 🔴 | +5.64% 🔴 | −13.81% 🔴 | 2.67 🟢 | +37.27% 🟢 | −13.95% 🟢 | 6.3% 🔴 |
| L05 | 2,466 | 1,304 / 1,162 | 52.9% 🔴 | +8.65% 🔴 | −14.26% 🔴 | 2.89 🟢 | +42.13% 🟢 | −14.56% 🔴 | 2.5% 🟢 |
| L06 | 3,316 | 1,777 / 1,539 | 53.6% 🔴 | +2.45% 🔴 | −8.20% 🟢 | 3.29 🟢 | +28.56% 🟢 | −8.68% 🟢 | 22.8% 🔴 |
| L07 | 3,609 | 2,093 / 1,516 | 58.0% 🔴 | +1.89% 🔴 | −8.52% 🟢 | 2.66 🟢 | +23.04% 🟢 | −8.66% 🟢 | 29.9% 🔴 |
| P01 | 2,892 | 1,294 / 1,598 | 44.7% 🔴 | +22.87% 🟢 | −10.96% 🟢 | 2.93 🟢 | +33.10% 🟢 | −11.31% 🟢 | 1.5% 🟢 |
| P02 | 1,919 | 674 / 1,245 | 35.1% 🔴 | +30.49% 🟢 | −11.10% 🟢 | 5.54 🟢 | +63.76% 🟢 | −11.52% 🟢 | 1.5% 🟢 |
| P03 | 2,903 | 1,311 / 1,592 | 45.2% 🔴 | +21.47% 🟢 | −10.96% 🟢 | 2.89 🟢 | +32.62% 🟢 | −11.30% 🟢 | 1.4% 🟢 |
| P04 | 1,959 | 731 / 1,228 | 37.3% 🔴 | +23.75% 🟢 | −11.15% 🟢 | 5.11 🟢 | +59.07% 🟢 | −11.56% 🟢 | 1.4% 🟢 |
| P05 | 3,447 | 1,957 / 1,490 | 56.8% 🔴 | +9.12% 🔴 | −12.63% 🟢 | 1.75 🟢 | +21.85% 🟢 | −12.48% 🟢 | 4.3% 🔴 |
| P06 | 2,648 | 1,437 / 1,211 | 54.3% 🔴 | +8.16% 🔴 | −12.71% 🟢 | 2.36 🟢 | +29.82% 🟢 | −12.63% 🟢 | 4.5% 🔴 |
| H01 | 4,291 | 2,701 / 1,590 | 62.9% 🟢 | +10.72% 🔴 | −13.95% 🔴 | 1.14 🔴 | +16.45% 🔴 | −14.42% 🔴 | 3.1% 🟢 |
| H02 | 4,330 | 2,732 / 1,598 | 63.1% 🟢 | +10.47% 🔴 | −14.01% 🔴 | 1.13 🔴 | +16.34% 🔴 | −14.50% 🔴 | 2.2% 🟢 |
| H03 | 4,391 | 2,775 / 1,616 | 63.2% 🟢 | +10.11% 🔴 | −14.08% 🔴 | 1.11 🔴 | +16.24% 🔴 | −14.60% 🔴 | 1.5% 🟢 |
| H04 | 4,220 | 2,670 / 1,550 | 63.3% 🟢 | +10.94% 🔴 | −14.16% 🔴 | 1.13 🔴 | +16.67% 🔴 | −14.75% 🔴 | 2.9% 🟢 |
| H05 | 4,258 | 2,700 / 1,558 | 63.4% 🟢 | +10.67% 🔴 | −14.23% 🔴 | 1.12 🔴 | +16.58% 🔴 | −14.83% 🔴 | 2.1% 🟢 |
| H06 | 4,318 | 2,742 / 1,576 | 63.5% 🟢 | +10.36% 🔴 | −14.27% 🔴 | 1.10 🔴 | +16.45% 🔴 | −14.91% 🔴 | 1.4% 🟢 |
| KL01* (L06~t15) | 3,316 | 1,778 / 1,538 | 53.6% 🔴 | +2.46% 🔴 | −8.21% 🟢 | 3.28 🟢 | +28.54% 🟢 | −8.69% 🟢 | 22.8% 🔴 |
| KL02* (L06~t25) | 3,314 | 1,777 / 1,537 | 53.6% 🔴 | +2.45% 🔴 | −8.20% 🟢 | 3.29 🟢 | +28.55% 🟢 | −8.69% 🟢 | 22.8% 🔴 |
| KL03* (L06~g25) | 3,475 | 1,867 / 1,608 | 53.7% 🔴 | +2.66% 🔴 | −8.43% 🟢 | 3.24 🟢 | +28.51% 🟢 | −8.81% 🟢 | 21.8% 🔴 |
| KL04* (L06~g40) | 3,290 | 1,767 / 1,523 | 53.7% 🔴 | +2.44% 🔴 | −8.16% 🟢 | 3.07 🟢 | +26.57% 🟢 | −8.66% 🟢 | 23.0% 🔴 |
| KL05* (L06~k10) | 3,401 | 1,824 / 1,577 | 53.6% 🔴 | +2.55% 🔴 | −8.43% 🟢 | 3.21 🟢 | +28.03% 🟢 | −8.73% 🟢 | 22.3% 🔴 |
| KL06* (L06~k16) | 3,297 | 1,766 / 1,531 | 53.6% 🔴 | +2.41% 🔴 | −8.22% 🟢 | 3.29 🟢 | +28.55% 🟢 | −8.68% 🟢 | 23.4% 🔴 |
| KP01* (P06~t15) | 2,396 | 1,189 / 1,207 | 49.6% 🔴 | +8.03% 🔴 | −12.52% 🟢 | 2.97 🟢 | +36.50% 🟢 | −12.30% 🟢 | 4.4% 🔴 |
| KP02* (P06~t25) | 2,873 | 1,647 / 1,226 | 57.3% 🔴 | +9.06% 🔴 | −13.16% 🟢 | 2.01 🟢 | +26.23% 🟢 | −13.03% 🟢 | 4.4% 🔴 |
| KP03* (P06~g25) | 2,890 | 1,671 / 1,219 | 57.8% 🔴 | +8.33% 🔴 | −13.21% 🟢 | 2.04 🟢 | +26.68% 🟢 | −13.07% 🟢 | 4.9% 🔴 |
| KP04* (P06~g40) | 2,589 | 1,392 / 1,197 | 53.8% 🔴 | +7.81% 🔴 | −12.66% 🟢 | 2.31 🟢 | +29.21% 🟢 | −12.63% 🟢 | 4.2% 🔴 |
| KP05* (P06~k10) | 2,774 | 1,542 / 1,232 | 55.6% 🔴 | +8.25% 🔴 | −12.69% 🟢 | 2.21 🟢 | +27.96% 🟢 | −12.66% 🟢 | 4.5% 🔴 |
| KP06* (P06~k16) | 2,577 | 1,389 / 1,188 | 53.9% 🔴 | +8.11% 🔴 | −12.85% 🟢 | 2.42 🟢 | +30.68% 🟢 | −12.67% 🟢 | 4.5% 🔴 |
| C01* (L06&P06) | 3,586 | 2,186 / 1,400 | 61.0% 🔴 | +4.98% 🔴 | −9.79% 🟢 | 1.89 🟢 | +18.03% 🟢 | −9.55% 🟢 | 14.6% 🔴 |
| C02* (L06&H06) | 3,697 | 2,180 / 1,517 | 59.0% 🔴 | +3.28% 🔴 | −9.19% 🟢 | 2.42 🟢 | +22.28% 🟢 | −9.22% 🟢 | 18.6% 🔴 |
| C03* (L06&L06~g25) | 3,475 | 1,867 / 1,608 | 53.7% 🔴 | +2.66% 🔴 | −8.43% 🟢 | 3.24 🟢 | +28.51% 🟢 | −8.81% 🟢 | 21.8% 🔴 |
| C04* (P06&H06) | 3,077 | 1,940 / 1,137 | 63.0% 🟢 | +7.47% 🔴 | −14.07% 🔴 | 1.51 🟢 | +22.00% 🟢 | −14.54% 🔴 | 2.2% 🟢 |
| C05* (P06&L06~g25) | 2,890 | 1,671 / 1,219 | 57.8% 🔴 | +8.33% 🔴 | −13.21% 🟢 | 2.04 🟢 | +26.68% 🟢 | −13.07% 🟢 | 4.9% 🔴 |
| C06* (H06&L06~g25) | 4,317 | 2,743 / 1,574 | 63.5% 🟢 | +10.33% 🔴 | −14.22% 🔴 | 1.11 🔴 | +16.45% 🔴 | −14.81% 🔴 | 1.4% 🟢 |
| C07* (L06&P06&H06&L06~g25) | 4,022 | 2,491 / 1,531 | 61.9% | +5.86% 🔴 | −10.11% 🟢 | 1.69 🟢 | +16.59% 🔴 | −9.84% 🟢 | 13.6% 🔴 |

(b) Money

| Model | Total win | Total loss | Loss/trade | Net | Net/trade | Net w/o top 5% | PF | Early stops |
|---|---|---|---|---|---|---|---|---|
| **ONE** | **+44,336%** | **−22,829%** | **−5.35%** | **+21,507%** | **+5.04%** | **+10,516%** | **1.94** | **35.0%** |
| T01 | +50,415% 🟢 | −13,596% 🟢 | −4.04% 🟢 | +36,819% 🟢 | +10.94% 🟢 | +7,378% 🔴 | 3.71 🟢 | 25.7% 🟢 |
| T02 | +50,744% 🟢 | −13,365% 🟢 | −4.03% 🟢 | +37,379% 🟢 | +11.27% 🟢 | +7,443% 🔴 | 3.80 🟢 | 24.0% 🟢 |
| L01 | +50,950% 🟢 | −13,302% 🟢 | −4.42% 🟢 | +37,649% 🟢 | +12.50% 🟢 | +15,612% 🟢 | 3.83 🟢 | 24.2% 🟢 |
| L02 | +51,729% 🟢 | −15,074% 🟢 | −5.29% 🟢 | +36,655% 🟢 | +12.86% 🟢 | +8,425% 🔴 | 3.43 🟢 | 34.3% 🟢 |
| L03 | +53,915% 🟢 | −15,420% 🟢 | −6.26% 🔴 | +38,495% 🟢 | +15.64% 🟢 | +12,087% 🟢 | 3.50 🟢 | 40.9% 🔴 |
| L04 | +54,411% 🟢 | −16,129% 🟢 | −6.17% 🔴 | +38,283% 🟢 | +14.63% 🟢 | +10,626% 🟢 | 3.37 🟢 | 40.7% 🔴 |
| L05 | +54,933% 🟢 | −16,920% 🟢 | −6.86% 🔴 | +38,013% 🟢 | +15.41% 🟢 | +11,434% 🟢 | 3.25 🟢 | 45.0% 🔴 |
| L06 | +50,744% 🟢 | −13,365% 🟢 | −4.03% 🟢 | +37,379% 🟢 | +11.27% 🟢 | +7,443% 🔴 | 3.80 🟢 | 24.0% 🟢 |
| L07 | +48,222% 🟢 | −13,135% 🟢 | −3.64% 🟢 | +35,087% 🟢 | +9.72% 🟢 | +4,149% 🔴 | 3.67 🟢 | 23.3% 🟢 |
| P01 | +42,835% 🔴 | −18,077% 🟢 | −6.25% 🔴 | +24,758% 🟢 | +8.56% 🟢 | +14,816% 🟢 | 2.37 🟢 | 35.9% 🔴 |
| P02 | +42,974% 🔴 | −14,336% 🟢 | −7.47% 🔴 | +28,638% 🟢 | +14.92% 🟢 | +14,103% 🟢 | 3.00 🟢 | 41.8% 🔴 |
| P03 | +42,760% 🔴 | −17,997% 🟢 | −6.20% 🔴 | +24,762% 🟢 | +8.53% 🟢 | +14,880% 🟢 | 2.38 🟢 | 35.7% 🔴 |
| P04 | +43,178% 🔴 | −14,197% 🟢 | −7.25% 🔴 | +28,981% 🟢 | +14.79% 🟢 | +13,772% 🟢 | 3.04 🟢 | 40.6% 🔴 |
| P05 | +42,762% 🔴 | −18,590% 🟢 | −5.39% 🔴 | +24,172% 🟢 | +7.01% 🟢 | +11,452% 🟢 | 2.30 🟢 | 34.9% 🟢 |
| P06 | +42,858% 🔴 | −15,293% 🟢 | −5.78% 🔴 | +27,565% 🟢 | +10.41% 🟢 | +8,364% 🔴 | 2.80 🟢 | 37.6% 🔴 |
| H01 | +44,425% 🟢 | −22,923% 🔴 | −5.34% 🟢 | +21,502% 🔴 | +5.01% 🔴 | +10,338% 🔴 | 1.94 | 35.1% 🔴 |
| H02 | +44,654% 🟢 | −23,167% 🔴 | −5.35% | +21,487% 🔴 | +4.96% 🔴 | +10,317% 🔴 | 1.93 🔴 | 35.1% 🔴 |
| H03 | +45,059% 🟢 | −23,588% 🔴 | −5.37% 🔴 | +21,471% 🔴 | +4.89% 🔴 | +10,229% 🔴 | 1.91 🔴 | 35.1% 🔴 |
| H04 | +44,519% 🟢 | −22,855% 🔴 | −5.42% 🔴 | +21,664% 🟢 | +5.13% 🟢 | +10,536% 🟢 | 1.95 🟢 | 36.0% 🔴 |
| H05 | +44,760% 🟢 | −23,099% 🔴 | −5.42% 🔴 | +21,661% 🟢 | +5.09% 🟢 | +10,527% 🟢 | 1.94 | 36.1% 🔴 |
| H06 | +45,116% 🟢 | −23,496% 🔴 | −5.44% 🔴 | +21,620% 🟢 | +5.01% 🔴 | +10,368% 🔴 | 1.92 🔴 | 36.1% 🔴 |
| KL01* (L06~t15) | +50,752% 🟢 | −13,365% 🟢 | −4.03% 🟢 | +37,387% 🟢 | +11.27% 🟢 | +7,451% 🔴 | 3.80 🟢 | 24.0% 🟢 |
| KL02* (L06~t25) | +50,728% 🟢 | −13,349% 🟢 | −4.03% 🟢 | +37,378% 🟢 | +11.28% 🟢 | +7,442% 🔴 | 3.80 🟢 | 24.0% 🟢 |
| KL03* (L06~g25) | +53,225% 🟢 | −14,167% 🟢 | −4.08% 🟢 | +39,059% 🟢 | +11.24% 🟢 | +10,459% 🔴 | 3.76 🟢 | 24.2% 🟢 |
| KL04* (L06~g40) | +46,950% 🟢 | −13,191% 🟢 | −4.01% 🟢 | +33,759% 🟢 | +10.26% 🟢 | +5,385% 🔴 | 3.56 🟢 | 23.9% 🟢 |
| KL05* (L06~k10) | +51,133% 🟢 | −13,765% 🟢 | −4.05% 🟢 | +37,369% 🟢 | +10.99% 🟢 | +8,996% 🔴 | 3.71 🟢 | 24.2% 🟢 |
| KL06* (L06~k16) | +50,422% 🟢 | −13,288% 🟢 | −4.03% 🟢 | +37,134% 🟢 | +11.26% 🟢 | +6,576% 🔴 | 3.79 🟢 | 23.9% 🟢 |
| KP01* (P06~t15) | +43,403% 🔴 | −14,849% 🟢 | −6.20% 🔴 | +28,554% 🟢 | +11.92% 🟢 | +9,797% 🔴 | 2.92 🟢 | 38.3% 🔴 |
| KP02* (P06~t25) | +43,205% 🔴 | −15,973% 🟢 | −5.56% 🔴 | +27,232% 🟢 | +9.48% 🟢 | +7,534% 🔴 | 2.70 🟢 | 36.8% 🔴 |
| KP03* (P06~g25) | +44,574% 🟢 | −15,931% 🟢 | −5.51% 🔴 | +28,643% 🟢 | +9.91% 🟢 | +9,835% 🔴 | 2.80 🟢 | 36.5% 🔴 |
| KP04* (P06~g40) | +40,663% 🔴 | −15,115% 🟢 | −5.84% 🔴 | +25,548% 🟢 | +9.87% 🟢 | +6,354% 🔴 | 2.69 🟢 | 37.6% 🔴 |
| KP05* (P06~k10) | +43,110% 🔴 | −15,598% 🟢 | −5.62% 🔴 | +27,513% 🟢 | +9.92% 🟢 | +8,915% 🔴 | 2.76 🟢 | 36.9% 🔴 |
| KP06* (P06~k16) | +42,614% 🔴 | −15,053% 🟢 | −5.84% 🔴 | +27,561% 🟢 | +10.70% 🟢 | +8,295% 🔴 | 2.83 🟢 | 37.4% 🔴 |
| C01* (L06&P06) | +39,415% 🔴 | −13,370% 🟢 | −3.73% 🟢 | +26,045% 🟢 | +7.26% 🟢 | +4,473% 🔴 | 2.95 🟢 | 23.9% 🟢 |
| C02* (L06&H06) | +48,563% 🟢 | −13,980% 🟢 | −3.78% 🟢 | +34,583% 🟢 | +9.35% 🟢 | +4,772% 🔴 | 3.47 🟢 | 23.3% 🟢 |
| C03* (L06&L06~g25) | +53,225% 🟢 | −14,167% 🟢 | −4.08% 🟢 | +39,059% 🟢 | +11.24% 🟢 | +10,459% 🔴 | 3.76 🟢 | 24.2% 🟢 |
| C04* (P06&H06) | +42,676% 🔴 | −16,538% 🟢 | −5.37% 🔴 | +26,139% 🟢 | +8.49% 🟢 | +6,015% 🔴 | 2.58 🟢 | 36.1% 🔴 |
| C05* (P06&L06~g25) | +44,574% 🟢 | −15,931% 🟢 | −5.51% 🔴 | +28,643% 🟢 | +9.91% 🟢 | +9,835% 🔴 | 2.80 🟢 | 36.5% 🔴 |
| C06* (H06&L06~g25) | +45,117% 🟢 | −23,304% 🔴 | −5.40% 🔴 | +21,813% 🟢 | +5.05% 🟢 | +10,527% 🟢 | 1.94 | 35.8% 🔴 |
| C07* (L06&P06&H06&L06~g25) | +41,318% 🔴 | −15,066% 🟢 | −3.75% 🟢 | +26,252% 🟢 | +6.53% 🟢 | +5,786% 🔴 | 2.74 🟢 | 23.7% 🟢 |

(c) Streak, drawdown, sizing

| Model | Streak (exit) | Streak (entry) | Summed DD | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) | Sized CAGR / DD (alphabetical ties) |
|---|---|---|---|---|---|---|
| **ONE** | **23** | **16** | **−1,113%** | **13.4%** | **-36.7%** | **14.6% / -31.1%** |
| T01 | 22 🟢 | 33 🔴 | −1,086% 🟢 | 20.8% 🟢 | -23.8% 🟢 | 20.4% / -24.0% |
| T02 | 19 🟢 | 28 🔴 | −1,165% 🔴 | 19.8% 🟢 | -24.5% 🟢 | 19.2% / -26.4% |
| L01 | 47 🔴 | 44 🔴 | −1,388% 🔴 | 19.3% 🟢 | -27.1% 🟢 | 20.2% / -25.2% |
| L02 | 17 🟢 | 19 🔴 | −1,206% 🔴 | 16.4% 🟢 | -23.8% 🟢 | 18.5% / -25.4% |
| L03 | 17 🟢 | 18 🔴 | −1,315% 🔴 | 15.8% 🟢 | -25.3% 🟢 | 17.6% / -25.7% |
| L04 | 16 🟢 | 20 🔴 | −1,222% 🔴 | 16.0% 🟢 | -26.1% 🟢 | 17.6% / -26.1% |
| L05 | 32 🔴 | 18 🔴 | −1,662% 🔴 | 14.5% 🟢 | -33.6% 🟢 | 16.0% / -33.2% |
| L06 | 19 🟢 | 28 🔴 | −1,165% 🔴 | 19.8% 🟢 | -24.5% 🟢 | 19.2% / -26.4% |
| L07 | 13 🟢 | 16 | −1,208% 🔴 | 19.0% 🟢 | -29.4% 🟢 | 17.6% / -24.9% |
| P01 | 40 🔴 | 40 🔴 | −1,690% 🔴 | 7.4% 🔴 | -42.3% 🔴 | 9.8% / -31.5% |
| P02 | 32 🔴 | 48 🔴 | −1,427% 🔴 | 9.7% 🔴 | -27.1% 🟢 | 10.8% / -26.6% |
| P03 | 40 🔴 | 40 🔴 | −1,596% 🔴 | 7.7% 🔴 | -42.5% 🔴 | 9.6% / -31.5% |
| P04 | 27 🔴 | 50 🔴 | −1,406% 🔴 | 9.7% 🔴 | -26.9% 🟢 | 10.0% / -25.8% |
| P05 | 16 🟢 | 19 🔴 | −1,359% 🔴 | 10.5% 🔴 | -34.6% 🟢 | 13.4% / -31.1% |
| P06 | 12 🟢 | 12 🟢 | −1,476% 🔴 | 12.9% 🔴 | -26.8% 🟢 | 14.0% / -25.6% |
| H01 | 23 | 16 | −1,108% 🟢 | 12.9% 🔴 | -36.9% 🔴 | 13.4% / -33.1% |
| H02 | 23 | 16 | −1,127% 🔴 | 12.4% 🔴 | -36.1% 🟢 | 13.0% / -35.6% |
| H03 | 27 🔴 | 12 🟢 | −1,132% 🔴 | 12.8% 🔴 | -34.4% 🟢 | 13.5% / -34.9% |
| H04 | 23 | 16 | −1,055% 🟢 | 13.1% 🔴 | -34.0% 🟢 | 13.4% / -34.8% |
| H05 | 23 | 16 | −1,075% 🟢 | 12.3% 🔴 | -34.6% 🟢 | 14.4% / -33.2% |
| H06 | 26 🔴 | 17 🔴 | −1,114% 🔴 | 13.3% 🔴 | -33.2% 🟢 | 14.5% / -34.5% |
| KL01* (L06~t15) | 19 🟢 | 28 🔴 | −1,165% 🔴 | 19.8% 🟢 | -24.5% 🟢 | 19.2% / -26.4% |
| KL02* (L06~t25) | 19 🟢 | 28 🔴 | −1,165% 🔴 | 20.7% 🟢 | -24.5% 🟢 | 19.2% / -26.4% |
| KL03* (L06~g25) | 19 🟢 | 18 🔴 | −1,145% 🔴 | 23.9% 🟢 | -23.2% 🟢 | 23.3% / -26.2% |
| KL04* (L06~g40) | 19 🟢 | 28 🔴 | −1,139% 🔴 | 18.9% 🟢 | -25.0% 🟢 | 16.5% / -26.8% |
| KL05* (L06~k10) | 20 🟢 | 17 🔴 | −1,162% 🔴 | 21.5% 🟢 | -25.1% 🟢 | 21.1% / -26.4% |
| KL06* (L06~k16) | 19 🟢 | 28 🔴 | −1,128% 🔴 | 19.0% 🟢 | -24.0% 🟢 | 19.6% / -25.5% |
| KP01* (P06~t15) | 18 🟢 | 27 🔴 | −1,698% 🔴 | 14.5% 🟢 | -26.8% 🟢 | 15.3% / -24.7% |
| KP02* (P06~t25) | 12 🟢 | 12 🟢 | −1,324% 🔴 | 12.2% 🔴 | -27.3% 🟢 | 15.1% / -24.9% |
| KP03* (P06~g25) | 12 🟢 | 15 🟢 | −1,275% 🔴 | 13.7% 🟢 | -24.7% 🟢 | 15.2% / -25.7% |
| KP04* (P06~g40) | 15 🟢 | 20 🔴 | −1,398% 🔴 | 12.2% 🔴 | -26.5% 🟢 | 14.7% / -26.4% |
| KP05* (P06~k10) | 14 🟢 | 14 🟢 | −1,478% 🔴 | 13.1% 🔴 | -25.2% 🟢 | 13.1% / -29.2% |
| KP06* (P06~k16) | 18 🟢 | 12 🟢 | −1,308% 🔴 | 11.9% 🔴 | -27.7% 🟢 | 12.7% / -25.3% |
| C01* (L06&P06) | 14 🟢 | 16 | −860% 🟢 | 13.4% | -28.5% 🟢 | 12.8% / -30.8% |
| C02* (L06&H06) | 16 🟢 | 16 | −1,130% 🔴 | 20.9% 🟢 | -31.6% 🟢 | 21.7% / -34.1% |
| C03* (L06&L06~g25) | 19 🟢 | 18 🔴 | −1,145% 🔴 | 23.9% 🟢 | -23.2% 🟢 | 23.3% / -26.2% |
| C04* (P06&H06) | 13 🟢 | 11 🟢 | −1,217% 🔴 | 10.7% 🔴 | -29.5% 🟢 | 11.2% / -26.7% |
| C05* (P06&L06~g25) | 12 🟢 | 15 🟢 | −1,275% 🔴 | 13.7% 🟢 | -24.7% 🟢 | 15.2% / -25.7% |
| C06* (H06&L06~g25) | 26 🔴 | 17 🔴 | −1,071% 🟢 | 12.7% 🔴 | -34.3% 🟢 | 13.4% / -34.7% |
| C07* (L06&P06&H06&L06~g25) | 11 🟢 | 17 🔴 | −823% 🟢 | 12.9% 🔴 | -27.9% 🟢 | 12.9% / -32.8% |

Why each slot misses the selection rule on the whole window: T01 size+WR+streak; T02 size+WR+streak; L01 WR+streak; L02 size+WR+streak; L03 size+WR+streak; L04 size+WR+streak; L05 size+WR+streak; L06 size+WR+streak; L07 size+WR; P01 WR+streak+DD+CAGR+nb; P02 WR+streak+CAGR+nb; P03 WR+streak+DD+CAGR+nb; P04 WR+streak+CAGR+nb; P05 size+WR+streak+CAGR+nb; P06 size+WR+CAGR+nb; H01 size+loss+CAGR+nb; H02 size+loss+CAGR+nb; H03 size+loss+CAGR+nb; H04 size+loss+CAGR+nb; H05 size+loss+CAGR+nb; H06 size+streak+loss+CAGR+nb.

Variant definitions: ONE = ONE (1/3 at +3 ATR, SMA20 runner, 3-ATR stop, cap 120); T01 = no partial; lock 2.75%→+1.5%, 8%→+3.25% (calm only); G(20%, 0.33, 13 ATR); ladder +50→+20%; 11% stop; no cap; T02 = no partial; lock 2.75%→+1.5%, 8%→+3.25% (calm only); G(20%, 0.33, 13 ATR); ladder +50→+20%; 3-ATR stop; no cap; L01 = no partial; lock 1 ATR→+0.3%; G(20%, 0.33, 13 ATR); ladder +50→+20%; 3-ATR stop; no cap; L02 = no partial; lock 2 ATR→+1 ATR; G(20%, 0.33, 13 ATR); ladder +50→+20%; 3-ATR stop; no cap; L03 = no partial; lock 3 ATR→+1 ATR; G(20%, 0.33, 13 ATR); ladder +50→+20%; 3-ATR stop; no cap; L04 = no partial; lock 3 ATR→+1.5 ATR; G(20%, 0.33, 13 ATR); ladder +50→+20%; 3-ATR stop; no cap; L05 = no partial; lock 4 ATR→+2 ATR; G(20%, 0.33, 13 ATR); ladder +50→+20%; 3-ATR stop; no cap; L06 = no partial; lock 2.75%→+1.5%, 8%→+3.25% (calm only); G(20%, 0.33, 13 ATR); ladder +50→+20%; 3-ATR stop; no cap; L07 = no partial; lock 2.75%→+1.5%, 8%→+3.25%; G(20%, 0.33, 13 ATR); ladder +50→+20%; 3-ATR stop; no cap; P01 = 1/3 at +3 ATR; no SMA20; G(20%, 0.33, 13 ATR); 3-ATR stop; cap 120; P02 = 1/3 at +3 ATR; no SMA20; G(20%, 0.33, 13 ATR); 3-ATR stop; no cap; P03 = 1/3 at +3 ATR; no SMA20; G(20%, 0.33, 13 ATR); ladder +50→+20%; 3-ATR stop; cap 120; P04 = 1/3 at +3 ATR; no SMA20; G(20%, 0.33, 13 ATR); ladder +50→+20%; 3-ATR stop; no cap; P05 = 1/3 at +3 ATR; SMA20 until +20%, then G; G(20%, 0.33, 13 ATR); 3-ATR stop; cap 120; P06 = 1/3 at +3 ATR; SMA20 until +20%, then G; G(20%, 0.33, 13 ATR); 3-ATR stop; no cap; H01 = 1/3 at +3 ATR; SMA20 runner; after target stop → +0.5 ATR; 3-ATR stop; cap 120; H02 = 1/3 at +3 ATR; SMA20 runner; after target stop → +1 ATR; 3-ATR stop; cap 120; H03 = 1/3 at +3 ATR; SMA20 runner; after target stop → +1.5 ATR; 3-ATR stop; cap 120; H04 = 1/3 at +3 ATR; SMA20 runner; after target stop → +0.5 ATR; 3-ATR stop; no cap; H05 = 1/3 at +3 ATR; SMA20 runner; after target stop → +1 ATR; 3-ATR stop; no cap; H06 = 1/3 at +3 ATR; SMA20 runner; after target stop → +1.5 ATR; 3-ATR stop; no cap; KL01* (L06~t15) = no partial; lock 2.75%→+1.5%, 8%→+3.25% (calm only); G(15%, 0.33, 13 ATR); ladder +50→+20%; 3-ATR stop; no cap; KL02* (L06~t25) = no partial; lock 2.75%→+1.5%, 8%→+3.25% (calm only); G(25%, 0.33, 13 ATR); ladder +50→+20%; 3-ATR stop; no cap; KL03* (L06~g25) = no partial; lock 2.75%→+1.5%, 8%→+3.25% (calm only); G(20%, 0.25, 13 ATR); ladder +50→+20%; 3-ATR stop; no cap; KL04* (L06~g40) = no partial; lock 2.75%→+1.5%, 8%→+3.25% (calm only); G(20%, 0.4, 13 ATR); ladder +50→+20%; 3-ATR stop; no cap; KL05* (L06~k10) = no partial; lock 2.75%→+1.5%, 8%→+3.25% (calm only); G(20%, 0.33, 10 ATR); ladder +50→+20%; 3-ATR stop; no cap; KL06* (L06~k16) = no partial; lock 2.75%→+1.5%, 8%→+3.25% (calm only); G(20%, 0.33, 16 ATR); ladder +50→+20%; 3-ATR stop; no cap; KP01* (P06~t15) = 1/3 at +3 ATR; SMA20 until +15%, then G; G(15%, 0.33, 13 ATR); 3-ATR stop; no cap; KP02* (P06~t25) = 1/3 at +3 ATR; SMA20 until +25%, then G; G(25%, 0.33, 13 ATR); 3-ATR stop; no cap; KP03* (P06~g25) = 1/3 at +3 ATR; SMA20 until +20%, then G; G(20%, 0.25, 13 ATR); 3-ATR stop; no cap; KP04* (P06~g40) = 1/3 at +3 ATR; SMA20 until +20%, then G; G(20%, 0.4, 13 ATR); 3-ATR stop; no cap; KP05* (P06~k10) = 1/3 at +3 ATR; SMA20 until +20%, then G; G(20%, 0.33, 10 ATR); 3-ATR stop; no cap; KP06* (P06~k16) = 1/3 at +3 ATR; SMA20 until +20%, then G; G(20%, 0.33, 16 ATR); 3-ATR stop; no cap; C01* (L06&P06) = 1/3 at +3 ATR; SMA20 until +20%, then G; lock 2.75%→+1.5%, 8%→+3.25% (calm only); G(20%, 0.33, 13 ATR); 3-ATR stop; no cap; C02* (L06&H06) = no partial; lock 2.75%→+1.5%, 8%→+3.25% (calm only); G(20%, 0.33, 13 ATR); ladder +50→+20%; after target stop → +1.5 ATR; 3-ATR stop; no cap; C03* (L06&L06~g25) = no partial; lock 2.75%→+1.5%, 8%→+3.25% (calm only); G(20%, 0.25, 13 ATR); ladder +50→+20%; 3-ATR stop; no cap; C04* (P06&H06) = 1/3 at +3 ATR; SMA20 until +20%, then G; G(20%, 0.33, 13 ATR); after target stop → +1.5 ATR; 3-ATR stop; no cap; C05* (P06&L06~g25) = 1/3 at +3 ATR; SMA20 until +20%, then G; G(20%, 0.25, 13 ATR); 3-ATR stop; no cap; C06* (H06&L06~g25) = 1/3 at +3 ATR; SMA20 runner; G(20%, 0.25, 13 ATR); after target stop → +1.5 ATR; 3-ATR stop; no cap; C07* (L06&P06&H06&L06~g25) = 1/3 at +3 ATR; SMA20 until +20%, then G; lock 2.75%→+1.5%, 8%→+3.25% (calm only); G(20%, 0.25, 13 ATR); after target stop → +1.5 ATR; 3-ATR stop; no cap.

## 3. Win-size audit by family (whole record; information)

| Family | Variants | Median win (range) | |Median loss| (range) | Variants with med win ≥ |med loss| | Payoff (range) | 0–2% wins (range) | WR (range) |
|---|---|---|---|---|---|---|---|
| ONE | 1 | 11.20 … 11.20% | 13.73 … 13.73% | 0/1 | 1.19 … 1.19 | 3.5 … 3.5% | 61.9 … 61.9% |
| T | 2 | 2.45 … 2.48% | 8.20 … 11.74% | 0/2 | 3.29 … 3.37 | 22.3 … 22.8% | 52.4 … 53.6% |
| L | 7 | 1.89 … 18.64% | 2.47 … 14.26% | 1/7 | 2.62 … 10.14 | 2.5 … 29.9% | 27.4 … 58.0% |
| P | 6 | 8.16 … 30.49% | 10.96 … 12.71% | 4/6 | 1.75 … 5.54 | 1.4 … 4.5% | 35.1 … 56.8% |
| H | 6 | 10.11 … 10.94% | 13.95 … 14.27% | 0/6 | 1.10 … 1.14 | 1.4 … 3.1% | 62.9 … 63.5% |
| K | 12 | 2.41 … 9.06% | 8.16 … 13.21% | 0/12 | 2.01 … 3.29 | 4.2 … 23.4% | 49.6 … 57.8% |
| C | 7 | 2.66 … 10.33% | 8.43 … 14.22% | 0/7 | 1.11 … 3.24 | 1.4 … 21.8% | 53.7 … 63.5% |

## 4. Exit reasons (whole record; information)

- ONE: Target, then Trail 2642; Stop 1493; Time 81; Target, then Time 29; Target, then Stop 19.
- T01: Lock (calm, next open) 1956; Stop 865; GiveBack 374; Ladder 172.
- T02: Lock (calm, next open) 1976; Stop 796; GiveBack 370; Ladder 174.
- L01: Lock 1734; Stop 730; GiveBack 384; Ladder 164.
- L02: Lock 1313; Stop 979; GiveBack 389; Ladder 170.
- L03: Stop 1008; Lock 851; GiveBack 414; Ladder 189.
- L04: Stop 1065; Lock 971; GiveBack 396; Ladder 184.
- L05: Stop 1110; Lock 770; GiveBack 403; Ladder 183.
- L06: Lock (calm, next open) 1976; Stop 796; GiveBack 370; Ladder 174.
- L07: Lock 2263; Stop 840; GiveBack 338; Ladder 168.
- P01: Target, then Time 1052; Stop 1038; Target, then Stop 415; Target, then GiveBack 332; Time 51; GiveBack 4.
- P02: Stop 803; Target, then GiveBack 749; Target, then Stop 362; GiveBack 5.
- P03: Stop 1035; Target, then Time 1006; Target, then Stop 412; Target, then GiveBack 237; Target, then Ladder 157; Time 51; GiveBack 4; Ladder 1.
- P04: Stop 796; Target, then GiveBack 593; Target, then Stop 349; Target, then Ladder 216; GiveBack 5.
- P05: Stop 1202; Target, then Trail 1051; Target, then Time 690; Target, then GiveBack 325; Target, then Stop 115; Time 60; GiveBack 4.
- P06: Stop 995; Target, then Trail 887; Target, then GiveBack 661; Target, then Stop 100; GiveBack 5.
- H01: Target, then Trail 2162; Stop 1504; Target, then Lock 512; Time 83; Target, then Time 30.
- H02: Target, then Trail 1942; Stop 1519; Target, then Lock 755; Time 83; Target, then Time 31.
- H03: Target, then Trail 1645; Stop 1543; Target, then Lock 1091; Time 83; Target, then Time 29.
- H04: Target, then Trail 2186; Stop 1521; Target, then Lock 513.
- H05: Target, then Trail 1975; Stop 1536; Target, then Lock 747.
- H06: Target, then Trail 1673; Stop 1558; Target, then Lock 1087.
- KL01* (L06~t15): Lock (calm, next open) 1975; Stop 796; GiveBack 371; Ladder 174.
- KL02* (L06~t25): Lock (calm, next open) 1979; Stop 794; GiveBack 367; Ladder 174.
- KL03* (L06~g25): Lock (calm, next open) 1930; Stop 840; GiveBack 609; Ladder 96.
- KL04* (L06~g40): Lock (calm, next open) 1976; Stop 785; GiveBack 320; Ladder 209.
- KL05* (L06~k10): Lock (calm, next open) 1978; Stop 824; GiveBack 437; Ladder 162.
- KL06* (L06~k16): Lock (calm, next open) 1991; Stop 789; GiveBack 340; Ladder 177.
- KP01* (P06~t15): Stop 917; Target, then GiveBack 718; Target, then Trail 587; Target, then Stop 167; GiveBack 7.
- KP02* (P06~t25): Target, then Trail 1133; Stop 1058; Target, then GiveBack 621; Target, then Stop 58; GiveBack 3.
- KP03* (P06~g25): Stop 1056; Target, then Trail 914; Target, then GiveBack 877; Target, then Stop 34; GiveBack 9.
- KP04* (P06~g40): Stop 974; Target, then Trail 903; Target, then GiveBack 579; Target, then Stop 130; GiveBack 3.
- KP05* (P06~k10): Stop 1024; Target, then Trail 912; Target, then GiveBack 744; Target, then Stop 89; GiveBack 5.
- KP06* (P06~k16): Stop 963; Target, then Trail 875; Target, then GiveBack 623; Target, then Stop 111; GiveBack 5.
- C01* (L06&P06): Lock (calm, next open) 1045; Stop 858; Target, then Lock (calm, next open) 682; Target, then Trail 532; Target, then GiveBack 461; Target, then Stop 8.
- C02* (L06&H06): Lock 1227; Lock (calm, next open) 1132; Stop 863; GiveBack 324; Ladder 151.
- C03* (L06&L06~g25): Lock (calm, next open) 1930; Stop 840; GiveBack 609; Ladder 96.
- C04* (P06&H06): Target, then Lock 1196; Stop 1110; Target, then GiveBack 434; Target, then Trail 332; GiveBack 5.
- C05* (P06&L06~g25): Stop 1056; Target, then Trail 914; Target, then GiveBack 877; Target, then Stop 34; GiveBack 9.
- C06* (H06&L06~g25): Target, then Trail 1648; Stop 1546; Target, then Lock 1085; Target, then GiveBack 26; GiveBack 12.
- C07* (L06&P06&H06&L06~g25): Lock (calm, next open) 1186; Target, then Lock 1067; Stop 955; Target, then GiveBack 497; Target, then Trail 303; Target, then Lock (calm, next open) 12; GiveBack 2.

Concrete models simulated in this step: 38 (distinct knob sets).

<!-- run time 24 s -->
