<!-- r13-entry-select.mjs --step parity | 101 EGX100 + 96 OPEN extra stocks | last EGX30 bar 2026-12-14 -->

## Parity and baseline reproduction

- Parity: r13 engine at the base setting (no S / B / W) 4,763 trades vs round-6 run6(ONE_M, 'r6') 4,763 trades (EGX100 + 96 OPEN extras, all years): 0 differ: **identical**.
- Published (rounds 6–12, 2008–2026 record, real fills): ONE 4,263 trades, net +21,522%, total loss −22,814%, entry-order streak 16, sized 14.7% / −31.1% (alphabetical ties); round-12 shuffle mean 13.38% / −36.71%.
- Here: ONE 4,267 trades, WR 61.87%, net +21,463%, total loss −22,873%, entry-order streak 16, exit-order streak 23, sized 14.50% / -31.08% (alphabetical ties), shuffle mean 13.47% / -34.67%.

- Astra score parity (astraSeries imported from research/astra/astra-check.mjs): ONE trades opened 2008+ (4,267, as astra-check) with long score ≥ t: 60: 3689 (astra-check 3689); 65: 3472 (astra-check 3472); 70: 2941 (astra-check 2941); 75: 2442 (astra-check 2442); 80: 1809 (astra-check 1809) → **identical** (reference: astra-check.mjs re-run on the same data, astra-check-rerun-2026-12-14.md). The 2026-12-13 file, one data day earlier: 3686 / 3469 / 2938 / 2440 / 1807.

<!-- run time 11 s -->
