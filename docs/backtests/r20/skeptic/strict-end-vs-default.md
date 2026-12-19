## Truncation test: full data vs data cut at 2026-12-16

| Run | Boundary (cut − 5 trading days) | Trades compared (exit < boundary) | Differ | Equity days compared | Max abs equity diff (EGP) | First differing day |
|---|---|---|---|---|---|---|
| ONE|OPEN|1 | 2026-12-09 | 803 | **0** | 4577 | 0.00e+0 | — |
| ONE|OPEN|7 | 2026-12-09 | 817 | **0** | 4577 | 0.00e+0 | — |
| ONE|CLOSE|1 | 2026-12-09 | 815 | **0** | 4577 | 0.00e+0 | — |
| ONE|CLOSE|7 | 2026-12-09 | 837 | **0** | 4577 | 0.00e+0 | — |
| X-IDX|OPEN|1 | 2026-12-09 | 703 | **0** | 4577 | 0.00e+0 | — |
| X-IDX|OPEN|7 | 2026-12-09 | 713 | **0** | 4577 | 0.00e+0 | — |
| X-IDX|CLOSE|1 | 2026-12-09 | 714 | **0** | 4577 | 0.00e+0 | — |
| X-IDX|CLOSE|7 | 2026-12-09 | 716 | **0** | 4577 | 0.00e+0 | — |
| U5|OPEN|1 | 2026-12-09 | 555 | **0** | 4577 | 0.00e+0 | — |
| U5|OPEN|7 | 2026-12-09 | 560 | **0** | 4577 | 0.00e+0 | — |
| U5|CLOSE|1 | 2026-12-09 | 558 | **0** | 4577 | 0.00e+0 | — |
| U5|CLOSE|7 | 2026-12-09 | 567 | **0** | 4577 | 0.00e+0 | — |
| U5-early|OPEN|1 | 2026-12-09 | 568 | **0** | 4577 | 0.00e+0 | — |
| U5-early|OPEN|7 | 2026-12-09 | 585 | **0** | 4577 | 0.00e+0 | — |
| U5-early|CLOSE|1 | 2026-12-09 | 570 | **0** | 4577 | 0.00e+0 | — |
| U5-early|CLOSE|7 | 2026-12-09 | 577 | **0** | 4577 | 0.00e+0 | — |

Runs with any difference: **0**.

- Signal stream ONE (signal date < 2026-12-09): 0 only in the cut run, 1 only in the full run.
- Signal stream X-IDX (signal date < 2026-12-09): 0 only in the cut run, 0 only in the full run.
- Signal stream U5 (signal date < 2026-12-09): 0 only in the cut run, 0 only in the full run.
- Signal stream U5-early (signal date < 2026-12-09): 0 only in the cut run, 0 only in the full run.

<!-- run time 0 s -->
