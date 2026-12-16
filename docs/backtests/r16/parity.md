<!-- r16-slot-priority.mjs --step parity | 101 EGX100 + 96 OPEN extra stocks | last EGX30 bar 2026-12-16 -->

## Parity and baseline reproduction

- Parity: the candidate set (r15 engine at the base setting) 4,764 trades vs round-6 run6(ONE_M, 'r6') 4,764 trades (EGX100 + 96 OPEN extras, all years): 0 differ: **identical**.
- B-RND book at 10 slots vs eqSim12 (same tie draws rng(9000+s), s = 1..20): max |difference| over CAGR / DD / final / taken = 1.42e-14; alphabetical ties 1.07e-14 (book 14.5484% / -31.0816%, 1039 taken). B-RND 10 slots: CAGR mean 13.18% (min 11.64, max 16.78), DD mean -35.72%, taken 1048.7 of 4,268 (24.6%). shuf12 (rounds 12–15 function): 13.18% / -35.72%.
- B-RND book at 8 slots vs eqSim12 (same tie draws rng(9000+s), s = 1..20): max |difference| over CAGR / DD / final / taken = 2.84e-14; alphabetical ties 0.00e+0 (book 12.3082% / -33.0450%, 847 taken). B-RND 8 slots: CAGR mean 10.66% (min 8.34, max 12.76), DD mean -32.81%, taken 860.0 of 4,268 (20.2%).
- Published (round 15, data to 2026-12-16): ONE 4,268 record trades; 10-slot sized shuffle mean 13.18% / −35.72%; the book takes 1,049 (24.6%).

- K3 beta series vs r9/r10 features.beta on every record signal bar: 4268 finite, max |difference| 0.00e+0 (NaN pattern identical).
- Key coverage on the 4,268 record signals: K2 4268, K3 4268, K4 4268, K5 4268, K6 4268 finite; cross-section size per signal date 70…175 (mean 140.5); KC top third (percentile ≥ 2/3): 2548; EGX30 signals 1093.

- Signal dates with more than one bar time among their signals: 0 (0 = same-day signals compete only through the key and the tie order).

<!-- run time 13 s -->
