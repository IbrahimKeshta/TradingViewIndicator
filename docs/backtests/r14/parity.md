<!-- r14-regime-gate.mjs --step parity | 101 EGX100 + 96 OPEN extra stocks | last EGX30 bar 2026-12-14 -->

## Parity and baseline reproduction

- Parity: r14 engine with no gate 4,763 trades vs round-6 run6(ONE_M, 'r6') 4,763 trades (EGX100 + 96 OPEN extras, all years): 0 differ: **identical**.
- Round-13 parity of the reference rows (r13 runAll13 with the same knobs vs this tool): R-S80+B80 2,209 vs 2,209 trades, 0 differ; R-S70+B80 2,999 vs 2,999 trades, 0 differ.
- 1-Jan beta cuts (K) vs r10 cuts10 (the round-13 B cut): 0 of 52 differ.
- Published (round 13, same data day): ONE 4,267 trades 2008–2026, WR 61.87%, loss/trade −5.360%, net/trade +5.030%, median win +11.20%; round-13 review: shuffled entry streak 16–20, mean 18.0; sized shuffle mean 13.47%.
- Here: ONE 4,267 trades, WR 61.87%, net +21,463%, net/trade +5.030%, total loss −22,873%, loss/trade −5.360%, median win +11.20%, entry streak 16 (alphabetical) / 17.9 (shuffled mean, 16…20), exit streak 23 / 23.2, sized 14.50% / -31.08% (alphabetical ties), shuffle mean 13.47% / -34.67%.

- Astra score parity (ONE trades opened 2008+ with long score ≥ t vs astra-check re-run astra-check-rerun-2026-12-14.md): 60: 3689 (3689); 65: 3472 (3472); 70: 2941 (2941); 75: 2442 (2442); 80: 1809 (1809) → **identical**.

<!-- run time 18 s -->
