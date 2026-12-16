<!-- r15-in-trade-adds.mjs --step phasea | 101 EGX100 + 96 OPEN extra stocks | last EGX30 bar 2026-12-16 -->

## 1. Parity and baseline reproduction

- Parity: r15 engine at the base setting (no adds) 4,764 trades vs round-6 run6(ONE_M, 'r6') 4,764 trades (EGX100 + 96 OPEN extras, all years): 0 differ: **identical**.
- Record chain: chain15 with ONE every year 4,268 legs vs r6 chain 4,268: 0 differ.
- Published (round 14, data to 2026-12-14): ONE 4,267 trades 2008–2026, WR 61.87%, net +21,463%, net/trade +5.030%, total loss −22,873%, loss/trade −5.360%, median win +11.20%, entry streak 16 / 17.9 shuffled mean, exit streak 23 / 23.2, sized shuffle mean 13.47% / −34.67%.
- Here: ONE 4,268 trades, WR 61.88%, net +21,479%, net/trade +5.032%, total loss −22,873%, loss/trade −5.359%, avg loser −14.058%, median win +11.20%, |median loss| 13.73%, entry streak 16 (alphabetical) / 17.9 (shuffled mean, 16…20), exit streak 23 / 22.8, sized 14.55% / -31.08% (alphabetical ties), shuffle mean 13.18% / -35.72%.

- eqSim15 (leg tracking) reproduces the r12 sized sim: CAGR 14.5484% / DD -31.0816% vs 14.5484% / -31.0816%; max legs in one stock 1.

- Astra score parity (ONE trades opened 2008+ with long score ≥ t vs astra-check re-run astra-check-rerun-2026-12-16.md): 60: 3689 (3689); 65: 3472 (3472); 70: 2941 (2941); 75: 2442 (2442); 80: 1809 (1809) → **identical**.

## 2. ONE triggers that fire while a ONE position is open on the same stock (2008–2026 bases, EGX100 + 96 OPEN extras, real fills)

Every ONE trigger (r9 signalAt) on a bar q with a valid ONE base open (base signal bar i < q < base exit bar j), evaluated as an independent ONE trade from O[q+1] (own 3-ATR stop, ⅓ at +3 ATR, SMA20 runner, 120-bar cap, costs per leg). No N limit, no busy effects: overlapping events are all counted. k = q − i (bars since the BASE SIGNAL bar, the X clock; bars since the base entry = k − 1). Base state on q: UW = close below the base fill; 0-3 = at or above the fill, base not armed; ARM = the base's +3 ATR level already cleared. Streak = longest losing run in entry order (alphabetical ties) and the mean of 20 shuffled tie orders.

ONE bases in the record: 4,268; bases with ≥ 1 trigger inside: 2,901 (68.0%); trigger events: 7,219.

### 2a. All events, by bars since the base signal

| Group | n | WR | Med win | Med loss | Payoff | 0–2% wins | Avg loser | Loss/trade | Net/trade | Net | Streak (alpha / shuffled mean) | Mean R |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **ONE (all record trades)** | 4,268 | 61.9% | +11.20% | −13.73% | 1.19 | 3.5% | −14.06% | −5.36% | +5.03% | +21,479% | 16 / 17.9 | +0.436 |
| all events | 7,219 | 62.7% | +11.81% | −14.71% | 1.15 | 2.7% | −15.10% | −5.63% | +5.23% | +37,765% | 43 / 43.6 | +0.421 |
| k 1–4 | 1,187 | 61.7% | +12.46% | −15.10% | 1.18 | 2.4% | −15.16% | −5.81% | +5.25% | +6,237% | 15 / 15.0 | +0.427 |
| k 5–9 | 1,056 | 61.7% | +12.44% | −15.87% | 1.06 | 2.5% | −16.48% | −6.30% | +4.49% | +4,741% | 16 / 16.0 | +0.347 |
| k 10–19 | 1,645 | 63.0% | +12.40% | −15.27% | 1.10 | 3.0% | −16.03% | −5.94% | +5.16% | +8,493% | 23 / 23.0 | +0.404 |
| k 20–39 | 1,744 | 62.6% | +11.21% | −13.98% | 1.16 | 2.5% | −14.59% | −5.46% | +5.15% | +8,979% | 20 / 19.4 | +0.423 |
| k 40+ | 1,587 | 64.0% | +10.66% | −13.42% | 1.23 | 3.2% | −13.68% | −4.92% | +5.87% | +9,316% | 15 / 15.0 | +0.480 |

### 2b. By trigger source

| Group | n | WR | Med win | Med loss | Payoff | 0–2% wins | Avg loser | Loss/trade | Net/trade | Net | Streak (alpha / shuffled mean) | Mean R |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **ONE (all record trades)** | 4,268 | 61.9% | +11.20% | −13.73% | 1.19 | 3.5% | −14.06% | −5.36% | +5.03% | +21,479% | 16 / 17.9 | +0.436 |
| BO | 4,846 | 63.1% | +11.95% | −15.19% | 1.15 | 2.5% | −15.47% | −5.71% | +5.51% | +26,680% | 31 / 32.2 | +0.454 |
| PB | 1,567 | 62.0% | +12.02% | −14.19% | 1.14 | 2.6% | −14.67% | −5.58% | +4.80% | +7,525% | 16 / 16.0 | +0.343 |
| TR | 806 | 61.9% | +10.27% | −12.77% | 1.13 | 4.1% | −13.82% | −5.26% | +4.42% | +3,560% | 9 / 9.0 | +0.370 |

### 2c. By the base trade's state on the trigger bar

| Group | n | WR | Med win | Med loss | Payoff | 0–2% wins | Avg loser | Loss/trade | Net/trade | Net | Streak (alpha / shuffled mean) | Mean R |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **ONE (all record trades)** | 4,268 | 61.9% | +11.20% | −13.73% | 1.19 | 3.5% | −14.06% | −5.36% | +5.03% | +21,479% | 16 / 17.9 | +0.436 |
| UW (under water) | 616 | 62.5% | +11.16% | −13.92% | 1.15 | 3.6% | −14.59% | −5.47% | +5.02% | +3,090% | 11 / 11.0 | +0.414 |
| 0 to +3 ATR, not armed | 2,344 | 61.2% | +11.52% | −13.69% | 1.22 | 3.1% | −14.06% | −5.45% | +5.06% | +11,866% | 29 / 28.9 | +0.418 |
| armed | 4,259 | 63.6% | +11.99% | −15.41% | 1.11 | 2.4% | −15.79% | −5.75% | +5.36% | +22,809% | 23 / 23.0 | +0.423 |

### 2d. By trust condition on the trigger bar (k ≥ 5 / k ≥ 10 / k ≥ 20)

| Group | n | WR | Med win | Med loss | Payoff | 0–2% wins | Avg loser | Loss/trade | Net/trade | Net | Streak (alpha / shuffled mean) | Mean R |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **ONE (all record trades)** | 4,268 | 61.9% | +11.20% | −13.73% | 1.19 | 3.5% | −14.06% | −5.36% | +5.03% | +21,479% | 16 / 17.9 | +0.436 |
| T0 · k ≥ 5 | 6,032 | 62.9% | +11.59% | −14.64% | 1.14 | 2.8% | −15.09% | −5.60% | +5.23% | +31,529% | 32 / 33.0 | +0.420 |
| T0 · k ≥ 10 | 4,976 | 63.2% | +11.36% | −14.34% | 1.16 | 2.9% | −14.79% | −5.45% | +5.38% | +26,788% | 20 / 20.9 | +0.435 |
| T0 · k ≥ 20 | 3,331 | 63.3% | +10.80% | −13.64% | 1.19 | 2.8% | −14.17% | −5.21% | +5.49% | +18,295% | 20 / 20.9 | +0.450 |
| T1 · k ≥ 5 | 3,973 | 63.7% | +12.03% | −15.41% | 1.10 | 2.5% | −15.82% | −5.74% | +5.30% | +21,045% | 26 / 26.0 | +0.418 |
| T1 · k ≥ 10 | 3,385 | 63.7% | +11.75% | −15.27% | 1.09 | 2.5% | −15.65% | −5.68% | +5.21% | +17,639% | 22 / 22.0 | +0.423 |
| T1 · k ≥ 20 | 2,314 | 63.7% | +11.28% | −14.94% | 1.11 | 2.3% | −15.11% | −5.49% | +5.18% | +11,980% | 19 / 19.0 | +0.436 |
| T2 · k ≥ 5 | 5,085 | 63.2% | +11.84% | −14.96% | 1.13 | 2.7% | −15.50% | −5.71% | +5.36% | +27,246% | 27 / 28.3 | +0.432 |
| T2 · k ≥ 10 | 4,230 | 63.4% | +11.52% | −14.86% | 1.14 | 2.7% | −15.28% | −5.59% | +5.46% | +23,103% | 18 / 19.4 | +0.445 |
| T2 · k ≥ 20 | 2,810 | 63.6% | +10.88% | −14.31% | 1.18 | 2.5% | −14.69% | −5.34% | +5.68% | +15,951% | 22 / 22.0 | +0.472 |
| T3 · k ≥ 5 | 4,863 | 63.3% | +11.57% | −14.96% | 1.12 | 2.9% | −15.41% | −5.66% | +5.29% | +25,708% | 28 / 27.5 | +0.435 |
| T3 · k ≥ 10 | 4,027 | 63.8% | +11.34% | −14.81% | 1.14 | 3.0% | −15.15% | −5.49% | +5.51% | +22,170% | 17 / 17.8 | +0.457 |
| T3 · k ≥ 20 | 2,692 | 64.2% | +10.76% | −14.22% | 1.16 | 2.9% | −14.55% | −5.21% | +5.65% | +15,220% | 17 / 17.8 | +0.475 |
| T4 · k ≥ 5 | 3,181 | 64.3% | +11.75% | −14.90% | 1.17 | 2.8% | −15.34% | −5.47% | +6.11% | +19,443% | 19 / 19.0 | +0.486 |
| T4 · k ≥ 10 | 2,900 | 64.4% | +11.51% | −14.78% | 1.16 | 2.8% | −15.22% | −5.41% | +6.01% | +17,442% | 19 / 19.0 | +0.485 |
| T4 · k ≥ 20 | 2,147 | 64.7% | +11.06% | −14.39% | 1.18 | 2.5% | −14.74% | −5.20% | +6.06% | +13,017% | 16 / 16.0 | +0.499 |

## 3. Base later lost vs won

### 3a. Events by the base's final result

| Group | n | WR | Med win | Med loss | Payoff | 0–2% wins | Avg loser | Loss/trade | Net/trade | Net | Streak (alpha / shuffled mean) | Mean R |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **ONE (all record trades)** | 4,268 | 61.9% | +11.20% | −13.73% | 1.19 | 3.5% | −14.06% | −5.36% | +5.03% | +21,479% | 16 / 17.9 | +0.436 |
| base won | 6,346 | 69.6% | +11.94% | −14.93% | 1.14 | 2.8% | −15.34% | −4.67% | +7.49% | +47,541% | 22 / 23.1 | +0.608 |
| base lost | 873 | 12.8% | +5.58% | −13.92% | 0.77 | 2.4% | −14.49% | −12.63% | −11.20% | −9,775% | 65 / 65.0 | −0.941 |
| base lost · k ≥ 5 | 569 | 13.0% | +5.26% | −13.36% | 0.81 | 2.6% | −14.11% | −12.28% | −10.78% | −6,136% | 39 / 39.0 | −0.955 |

- Events whose base lost: 873; the event trade also lost in 761 (87.2%). Events whose base ended on a stop (Stop / Target, then Stop): 700; the event trade stopped out ON THE SAME BAR as the base in 175 (25.0%) — "rides into the same stop-out".
- By trust (k ≥ 5): T0: base lost 9.4% of events, event also lost 87.0%, same-bar stop-out 23.6% of stop-ended bases; T1: base lost 0.5% of events, event also lost 81.0%, same-bar stop-out 75.0% of stop-ended bases; T2: base lost 4.2% of events, event also lost 94.9%, same-bar stop-out 18.0% of stop-ended bases; T3: base lost 7.4% of events, event also lost 90.5%, same-bar stop-out 24.5% of stop-ended bases; T4: base lost 0.7% of events, event also lost 90.9%, same-bar stop-out 9.1% of stop-ended bases.

## 4. Pre-2020 vs 2020+ (event opened)

### 4a. Split

| Group | n | WR | Med win | Med loss | Payoff | 0–2% wins | Avg loser | Loss/trade | Net/trade | Net | Streak (alpha / shuffled mean) | Mean R |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **ONE (all record trades)** | 4,268 | 61.9% | +11.20% | −13.73% | 1.19 | 3.5% | −14.06% | −5.36% | +5.03% | +21,479% | 16 / 17.9 | +0.436 |
| < 2020 all | 2,813 | 57.7% | +10.42% | −14.05% | 1.00 | 3.0% | −14.46% | −6.12% | +2.22% | +6,248% | 43 / 43.8 | +0.226 |
| 2020+ all | 4,406 | 65.9% | +12.58% | −15.16% | 1.21 | 2.6% | −15.61% | −5.32% | +7.15% | +31,517% | 18 / 16.4 | +0.545 |
| < 2020 · T0 · k ≥ 5 | 2,346 | 58.5% | +10.21% | −13.94% | 1.00 | 3.1% | −14.36% | −5.96% | +2.40% | +5,627% | 32 / 33.1 | +0.245 |
| 2020+ · T0 · k ≥ 5 | 3,686 | 65.7% | +12.56% | −15.19% | 1.20 | 2.6% | −15.65% | −5.36% | +7.03% | +25,902% | 16 / 16.6 | +0.531 |
| < 2020 · T1 · k ≥ 5 | 1,460 | 59.4% | +10.61% | −14.44% | 0.97 | 2.5% | −14.86% | −6.03% | +2.56% | +3,744% | 26 / 26.0 | +0.249 |
| 2020+ · T1 · k ≥ 5 | 2,513 | 66.2% | +12.95% | −16.05% | 1.14 | 2.4% | −16.50% | −5.57% | +6.88% | +17,301% | 13 / 13.4 | +0.516 |
| < 2020 · T2 · k ≥ 5 | 1,940 | 59.1% | +10.36% | −14.26% | 0.97 | 2.8% | −14.73% | −6.02% | +2.46% | +4,780% | 27 / 27.9 | +0.265 |
| 2020+ · T2 · k ≥ 5 | 3,145 | 65.7% | +12.71% | −15.64% | 1.20 | 2.6% | −16.05% | −5.51% | +7.14% | +22,466% | 13 / 13.3 | +0.536 |
| < 2020 · T3 · k ≥ 5 | 1,766 | 58.4% | +10.28% | −14.28% | 0.97 | 2.8% | −14.70% | −6.11% | +2.19% | +3,868% | 28 / 27.5 | +0.255 |
| 2020+ · T3 · k ≥ 5 | 3,097 | 66.0% | +12.41% | −15.53% | 1.19 | 2.9% | −15.89% | −5.40% | +7.05% | +21,840% | 15 / 15.6 | +0.537 |
| < 2020 · T4 · k ≥ 5 | 1,157 | 60.8% | +10.15% | −13.34% | 1.01 | 2.9% | −13.96% | −5.47% | +3.14% | +3,635% | 19 / 19.0 | +0.305 |
| 2020+ · T4 · k ≥ 5 | 2,024 | 66.3% | +12.70% | −15.83% | 1.23 | 2.7% | −16.26% | −5.48% | +7.81% | +15,808% | 10 / 12.1 | +0.590 |

ONE by period for reference: < 2020 1,903 / 56.0% / +10.40% / −13.87% / −6.16% / +2.34% / 18.3; 2020+ 2,365 / 66.6% / +11.55% / −13.58% / −4.71% / +7.20% / 13.8 (n / WR / med win / med loss / loss per trade / net per trade / streak (shuffled mean)).

## 5. Trust conditions: the declared drop rule (count and duplicate tests only; outcomes are not used)

Rule (tool header, committed before this run): drop T if (a) it holds on < 30 trigger events with k ≥ 5, or (b) on the k ≥ 5 events it agrees with another kept condition on ≥ 95% of the events where either holds (the later-numbered one is dropped).

| T | Events k ≥ 5 where T holds | Share of k ≥ 5 events | Agreement with T0 | Agreement with T1 | Agreement with T2 | Agreement with T3 | Agreement with T4 |
|---|---|---|---|---|---|---|---|
| T0 no trust condition | 6,032 | 100.0% | — | 65.9% | 84.3% | 80.6% | 52.7% |
| T1 base armed (high cleared base entry + 3 ATR) | 3,973 | 65.9% | 65.9% | — | 76.9% | 61.4% | 72.6% |
| T2 close ≥ base entry + 1 base ATR | 5,085 | 84.3% | 84.3% | 76.9% | — | 76.7% | 62.4% |
| T3 Astra long score ≥ 70 | 4,863 | 80.6% | 80.6% | 61.4% | 76.7% | — | 53.0% |
| T4 add stop (close − 3 ATR) ≥ base entry | 3,181 | 52.7% | 52.7% | 72.6% | 62.4% | 53.0% | — |

Drop decision by the rule: none — every trust condition is kept; the grid stays at 30 slots.

Note: T0 is "no condition"; its agreement with any T equals that T's share and is not a duplicate test (T0 is never dropped).

<!-- run time 39 s -->
