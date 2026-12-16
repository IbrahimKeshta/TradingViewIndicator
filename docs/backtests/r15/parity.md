<!-- r15-in-trade-adds.mjs --step parity | 101 EGX100 + 96 OPEN extra stocks | last EGX30 bar 2026-12-16 -->

## Parity and baseline reproduction

- Parity: r15 engine at the base setting (no adds) 4,764 trades vs round-6 run6(ONE_M, 'r6') 4,764 trades (EGX100 + 96 OPEN extras, all years): 0 differ: **identical**.
- Record chain: chain15 with ONE every year 4,268 legs vs r6 chain 4,268: 0 differ.
- Published (round 14, data to 2026-12-14): ONE 4,267 trades 2008–2026, WR 61.87%, net +21,463%, net/trade +5.030%, total loss −22,873%, loss/trade −5.360%, median win +11.20%, entry streak 16 / 17.9 shuffled mean, exit streak 23 / 23.2, sized shuffle mean 13.47% / −34.67%.
- Here: ONE 4,268 trades, WR 61.88%, net +21,479%, net/trade +5.032%, total loss −22,873%, loss/trade −5.359%, avg loser −14.058%, median win +11.20%, |median loss| 13.73%, entry streak 16 (alphabetical) / 17.9 (shuffled mean, 16…20), exit streak 23 / 22.8, sized 14.55% / -31.08% (alphabetical ties), shuffle mean 13.18% / -35.72%.

- eqSim15 (leg tracking) reproduces the r12 sized sim: CAGR 14.5484% / DD -31.0816% vs 14.5484% / -31.0816%; max legs in one stock 1.

- Astra score parity (ONE trades opened 2008+ with long score ≥ t vs astra-check re-run astra-check-rerun-2026-12-16.md): 60: 3689 (3689); 65: 3472 (3472); 70: 2941 (2941); 75: 2442 (2442); 80: 1809 (1809) → **identical**.

<!-- run time 13 s -->
