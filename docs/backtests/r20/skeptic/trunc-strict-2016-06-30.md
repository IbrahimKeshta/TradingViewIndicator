## Truncation test: full data vs data cut at 2016-06-30

| Run | Boundary (cut − 5 trading days) | Trades compared (exit < boundary) | Differ | Equity days compared | Max abs equity diff (EGP) | First differing day |
|---|---|---|---|---|---|---|
| ONE|OPEN|1 | 2016-06-22 | 308 | **0** | 2039 | 0.00e+0 | — |
| ONE|OPEN|7 | 2016-06-22 | 312 | **0** | 2039 | 0.00e+0 | — |
| ONE|CLOSE|1 | 2016-06-22 | 313 | **0** | 2039 | 0.00e+0 | — |
| ONE|CLOSE|7 | 2016-06-22 | 321 | **0** | 2039 | 0.00e+0 | — |
| X-IDX|OPEN|1 | 2016-06-22 | 247 | **0** | 2039 | 0.00e+0 | — |
| X-IDX|OPEN|7 | 2016-06-22 | 247 | **0** | 2039 | 0.00e+0 | — |
| X-IDX|CLOSE|1 | 2016-06-22 | 256 | **0** | 2039 | 0.00e+0 | — |
| X-IDX|CLOSE|7 | 2016-06-22 | 255 | **0** | 2039 | 0.00e+0 | — |
| U5|OPEN|1 | 2016-06-22 | 148 | **0** | 2039 | 0.00e+0 | — |
| U5|OPEN|7 | 2016-06-22 | 148 | **0** | 2039 | 0.00e+0 | — |
| U5|CLOSE|1 | 2016-06-22 | 149 | **0** | 2039 | 0.00e+0 | — |
| U5|CLOSE|7 | 2016-06-22 | 149 | **0** | 2039 | 0.00e+0 | — |
| U5-early|OPEN|1 | 2016-06-22 | 167 | **0** | 2039 | 0.00e+0 | — |
| U5-early|OPEN|7 | 2016-06-22 | 169 | **0** | 2039 | 0.00e+0 | — |
| U5-early|CLOSE|1 | 2016-06-22 | 171 | **0** | 2039 | 0.00e+0 | — |
| U5-early|CLOSE|7 | 2016-06-22 | 172 | **0** | 2039 | 0.00e+0 | — |

Runs with any difference: **0**.

- Signal stream ONE (signal date < 2016-06-22): 0 only in the cut run, 0 only in the full run.
- Signal stream X-IDX (signal date < 2016-06-22): 0 only in the cut run, 0 only in the full run.
- Signal stream U5 (signal date < 2016-06-22): 0 only in the cut run, 0 only in the full run.
- Signal stream U5-early (signal date < 2016-06-22): 0 only in the cut run, 0 only in the full run.

<!-- run time 0 s -->
