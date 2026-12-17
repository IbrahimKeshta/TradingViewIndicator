<!-- r18-full-capital.mjs --step parity | 101 EGX100 + 96 OPEN extra stocks | last EGX30 bar 2026-12-16 -->

## Parity and baseline reproduction

- Parity: r18 engine at the base setting (no knob) 4,764 trades vs round-6 run6(ONE_M, 'r6') 4,764 trades (EGX100 + 96 OPEN extras, all years): 0 differ: **identical**.
- Cross-check: r17 engine at its base setting 4,764 trades: 0 differ.
- Record chain: chain with ONE every year 4,268 trades vs r6 chain on run6 4,268: 0 differ.
- Published (round 17, data to 2026-12-16): ONE 4,268 trades 2008–2026, WR 61.88%, net +21,479%, total loss −22,873%, avg loser −14.058%, median win +11.20%, |median loss| 13.73%, entry streak 16 / 17.9 shuffled mean, shuffle-mean sized 13.18% / −35.72%. Protocol: WR 61.9%, mW +11.20%, mL −13.73%, aL −14.06%, 4,268 trades.
- Here: ONE 4,268 trades, WR 61.88%, net +21,479%, net/trade +5.032%, total loss −22,873%, aL −14.058%, mL −13.73%, mW +11.20%, L10 29.83%, worst −52.38%, G×100 +3.0356, entry streak 16 / 17.9 shuffled mean, exit 23 / 22.8, sized (shuffle mean) 13.18% / -35.72%.

<!-- run time 12 s -->
