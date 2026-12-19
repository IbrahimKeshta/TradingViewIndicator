## Truncation test: full data vs data cut at 2022-03-31

| Run | Boundary (cut − 5 trading days) | Trades compared (exit < boundary) | Differ | Equity days compared | Max abs equity diff (EGP) | First differing day |
|---|---|---|---|---|---|---|
| ONE|OPEN|1 | 2022-03-24 | 579 | **0** | 3438 | 0.00e+0 | — |
| ONE|OPEN|7 | 2022-03-24 | 590 | **0** | 3438 | 0.00e+0 | — |
| ONE|CLOSE|1 | 2022-03-24 | 587 | **0** | 3438 | 0.00e+0 | — |
| ONE|CLOSE|7 | 2022-03-24 | 601 | **0** | 3438 | 0.00e+0 | — |
| X-IDX|OPEN|1 | 2022-03-24 | 481 | **0** | 3438 | 0.00e+0 | — |
| X-IDX|OPEN|7 | 2022-03-24 | 484 | **0** | 3438 | 0.00e+0 | — |
| X-IDX|CLOSE|1 | 2022-03-24 | 486 | **0** | 3438 | 0.00e+0 | — |
| X-IDX|CLOSE|7 | 2022-03-24 | 491 | **0** | 3438 | 0.00e+0 | — |
| U5|OPEN|1 | 2022-03-24 | 344 | **0** | 3438 | 0.00e+0 | — |
| U5|OPEN|7 | 2022-03-24 | 342 | **0** | 3438 | 0.00e+0 | — |
| U5|CLOSE|1 | 2022-03-24 | 345 | **0** | 3438 | 0.00e+0 | — |
| U5|CLOSE|7 | 2022-03-24 | 346 | **0** | 3438 | 0.00e+0 | — |
| U5-early|OPEN|1 | 2022-03-24 | 373 | **0** | 3438 | 0.00e+0 | — |
| U5-early|OPEN|7 | 2022-03-24 | 382 | **0** | 3438 | 0.00e+0 | — |
| U5-early|CLOSE|1 | 2022-03-24 | 376 | **0** | 3438 | 0.00e+0 | — |
| U5-early|CLOSE|7 | 2022-03-24 | 380 | **0** | 3438 | 0.00e+0 | — |

Runs with any difference: **0**.

- Signal stream ONE (signal date < 2022-03-24): 0 only in the cut run, 0 only in the full run.
- Signal stream X-IDX (signal date < 2022-03-24): 0 only in the cut run, 0 only in the full run.
- Signal stream U5 (signal date < 2022-03-24): 0 only in the cut run, 0 only in the full run.
- Signal stream U5-early (signal date < 2022-03-24): 0 only in the cut run, 0 only in the full run.

<!-- run time 0 s -->
