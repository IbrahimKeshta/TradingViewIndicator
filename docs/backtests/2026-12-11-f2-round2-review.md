# Breakout F2 round 2: skeptic review (exits + adds) and a recent-performance diagnostic (2026-12-11)

Scope:
- Part 1 audits the round-2 tracks: [`2026-12-11-r2-exits.md`](2026-12-11-r2-exits.md) and [`2026-12-11-r2-adds.md`](2026-12-11-r2-adds.md), under protocol [`2026-12-11-f2-round2-protocol.md`](2026-12-11-f2-round2-protocol.md) (commit 124ea3d).
- Part 2 is informational. It asks whether the recent F2 losses are a model break or a market regime, and checks ONE for the same period.
- EXAM was not run or loaded. Part 2 loads only the EGX100 UNIVERSE (`data/egx-div`).

Scripts:
- `tools/backtest/r2-recent.mjs` (new). Raw output: [`r2-review/recent.md`](r2-review/recent.md) and `.json`.
- A scratch reason-count check of `r2-adds.mjs` (`runSet` + `split`, real fills, DISCOVERY), output quoted below.

## Verdict

- **Round-2 verdicts stand.** r2-exits: no finalist, nothing confirmed. r2-adds: A1 and A2 FAIL. No issue changes a verdict.
- **Issues found:** none high. One medium (process: the commits were made in one burst). The rest are low: report wording and arithmetic, untraceable diagnostics, and an EXAM safety latch missing in r2-adds.
- **Recent performance: regime, not a model break.** ONE was hit as hard as F2, or harder.
  - In the paper-log cohort (opened 2026-09-01+, closed, base fills), F2 lost −128.5% and ONE lost −250.7%.
  - Random entries with F2's exits also lost money in the same window.
  - The losses line up with a market-wide breadth collapse, from 86% of stocks above SMA50 in August to 17% in October (7% at the end of October).

## Part 1: audit

| # | Check | Result | Evidence |
|---|---|---|---|
| a1 | Protocol before any track code | **OK** | 124ea3d (17:18:57) is the parent of both tracks. |
| a2 | r2-exits: selection rule committed before the DISCOVERY results | **OK** | f761b58 (17:24:05) adds `pickFinalists`, the batch-2 rule and `FINALISTS = {}`. The DISCOVERY log and report come in 23a9eb5 (17:26:59), and that diff to `r2-exits.mjs` only adds comments, the "none" label and a guard for unknown finalists. The rule code is unchanged. |
| a3 | r2-adds: rule committed before DISCOVERY, finalists before CONFIRM | **OK** | a58f99a (17:24:25) holds the rule comment and an empty `FINALISTS`. a00d385 (17:25:05) adds `discovery.md` and `FINALISTS = {A1: D1-01, A2: D2-06}`, and the rule text is unchanged in that diff. `confirm.md` first appears in e9b240a (17:27:12). In the r2-adds worktree the file times agree: `discovery.md` was written at 17:24:34 (after a58f99a) and `confirm.md` at 17:25:14 (after a00d385). |
| a4 | Can git prove that nothing was looked at early? | **ISSUE (medium, process)** | All six track commits fall within 3 minutes (17:24:05–17:27:12), 5–8 minutes after the protocol commit. Commit order plus file times show the order of *writing*. They cannot show that no exploratory run happened before the rule commits. **No effect on the verdict:** the exits track has no finalist, and the adds fallback chose variants that were already weak on DISCOVERY and then failed. A biased pick would have helped the finalists, and it did not. Fix for next time: commit the rule, then run. |
| b1 | Look-ahead, swing-low trail (A4) | **OK** | `r2-exits.mjs` l.68: a pivot at `i−3` is accepted only on bar `i`, once `L[i]` exists (3/3 confirmation). The level is used for the close-based exit at bar `i`'s close. The buffer uses `atr[i]`, which is known at that close. |
| b2 | Look-ahead, chandelier (A3) | **OK** | l.66: the level is built from `hh` *before* `H[i]` is added, with `atr[i−1]`. |
| b3 | Lock stair (E) and second partial (C) | **OK, with one optimistic assumption** | The lock is set from `C[i]` after the exit test, so it takes effect from the next bar. The second partial fills at its limit from the intraday high *before* that bar's close-based exit, which is optimistic on bars that do both. The report discloses this, and C failed anyway. |
| b4 | Re-entry (F) | **OK** | `arm` is set only after the trade's exit bar `x.j`, and the re-break is tested on bars after `busyUntil`. The level is `hiL[i−1]` of the original signal. |
| b5 | Next-open fills | **OK** | The entry is `O[i+1]` and the exit loop starts at `i+1`. The stop is re-anchored on the fill (`stopFor(…, e = O[i+1])`), as in rd-audit `simBkX`. Exits are close-based at that close, as the protocol says. |
| b6 | Add timing (D1/D2) | **OK** | The add loop starts at `k = c.tBar`: the signal is the partial bar's close, when the core stop is already ≥ entry × 1.003. The real fill is `O[k+1]`, the bar after the partial. With base fills the add fills at the partial bar's close, which is known at that close. Pivot for the D1 stop: `j ≤ k−3`, confirmed by `L[j+3] ≤ L[k]`. `hi20[k−1]` covers bars up to `k−1`. `pullbackAt` reads bars ≤ `k`, with a swing high at least 2 bars old. `recentDrop` reads closes `k−4..k`. Adds stop at `c.closeIdx`. |
| b7 | Gap filter on adds | **ISSUE (low)** | `if (!(stp < ea)) continue` skips an add when the next open gaps to or below its stop. This uses `O[k+1]`, which is legal at the open, but it is a small optimistic filter. Real fills only; it would make the adds look better, and they failed anyway. |
| c | F re-defined as a re-break of the old 50-bar level within 20 or 60 bars | **OK (acceptable, low)** | Taken literally, "re-enter on the next 50-bar breakout" is F2's normal entry, because a stock is flat again after `busyUntil`. The protocol itself says "(normally the same)". The re-break reading was written in the code and the variant notes in f761b58, before DISCOVERY, and is disclosed in the report. It failed rule 3 (total loss +6–7%, streak 13–14), so the reading changes nothing. |
| d1 | r2-adds fallback as pre-committed? | **OK, verdict stands** | Rule (a58f99a, l.229–233): eligible = rule 7 + rule 4 + rule 5. If none is eligible, take the highest add expectancy (avg % per add) per family. D1-02 met only rule 5, not 4 or 7, so it was **not eligible**, and the eligibility rule did not single it out. On the fallback key, the size-weighted avg (D1-01 +5.10% vs D1-02 +2.55%) gives D1-01. The per-unit avg is a four-way tie (D1-01..04 all +5.10%), which list order also resolves to D1-01. Both readings give the same pick. |
| d2 | D1-02 DISCOVERY numbers (information only; not run on CONFIRM) | — | Real fills, 901 adds at 0.5×. Adds: WR 43.2%, PF 2.48, avg +2.55%. **Combined vs F2:** WR 66.4% → 57.6%, PF 2.05 → 2.15, net +5,546% → +7,844%, net w/o top 5% +2,148% → +3,224%, total loss −5,294% → −6,849%, streak 11 → 13, DD −416% → −520%, sim CAGR/DD 19.1%/−22.5% → 22.7%/−23.2%. **Rules:** 1 ✅, 2 ✅, 3 ❌, 4 ❌, 5 ✅, 6 ✅, 7 ❌ (FAIL). Base fills: rules 3, 4 and 7 also fail. Its streak 7 → 13 is the same failure mode as A1. Even if it had been picked, it would at best have been PROMISING-ineligible: PROMISING needs rules 3 and 4. |
| e1 | r2-exits verdict bullet: "C … Net falls 18–26%" | **ISSUE (low, arithmetic)** | C4 falls 16.7% (+5,546 → +4,618) and C2 falls 17.9%, so the range is **17–26%**. |
| e2 | r2-exits: "B1 is the only variant that improves or holds every column except the average loser" (base fills) | **ISSUE (low, label)** | B2 does the same with base fills: WR, PF, loss, net, DD, w/o top 5% and CAGR/DD all improve or hold, and only the avg loser is worse (−10.67 → −10.76%). B3 also has a worse DD (−338 → −339%). |
| e3 | r2-adds: A2 add WR "47–49%" | **ISSUE (trivial)** | Measured 46.5% (C-2) and 49.1% (C-1), so the range is 46–49%. |
| e4 | r2-adds DISCOVERY diagnostics (677/290/195, 554/321/277/181, median stop 1.9 ATR) | **ISSUE (low, traceability); numbers verified** | These numbers appear in no committed output. A scratch re-count reproduces them all. D1-01: Trail 677 (290 lost, avg +9.09%), Add stop 195 (avg −7.48%), Breakeven 27, Time 2, median stop 1.88 ATR. D2-06: Time 554 (321 lost, avg −0.80%), Target 277 (avg +10.36%), Stop 181 (avg −9.58%). The report leaves out the 29 D1 exits on Breakeven or Time. D1-03 equals D1-01 row for row, which confirms the cap never binds. |
| e5 | Gate arithmetic, both reports | **OK** | Rule 1 checked as 1.10 × F2 net: A2 C-1 +8,528 < 8,567 ❌, A1 C-2 +7,105 ≥ 4,667 ✅. Rule 5: A1 DD 4.7 and 1.9 pts deeper ❌, A2 C-2 0.5 pts shallower ✅. Other figures checked: total loss +73% and +82%, CAGR +4.6 to +6.4 pts, the B family's net +2.1% and CAGR +0.7–0.9, F's total loss +6.0%/+7.3%. |
| e6 | EXAM guard | **ISSUE (low)** | `r2-exits.mjs` needs `--confirm-exam` before it loads EXAM. `r2-adds.mjs --finalist A1 --symbols-from exam` loads EXAM without that latch. Add the latch before the coordinator's second look. |
| f | Tests and baseline | **OK** | `node --test r2-exits.test.mjs r2-adds.test.mjs`: 11/11 pass. `r2-recent.mjs` reproduces the published F2 baseline exactly (base 3,136 / 71.0% / 2.72 / −9,244% / streak 8; real 3,141 / 66.9% / 2.30). |

**Verdict changes: none.** r2-exits has no finalist, and its CONFIRM was correctly not run. r2-adds A1 and A2 FAIL on CONFIRM-1 and CONFIRM-2. D1-02 would not change this: it fails rules 3, 4 and 7 on DISCOVERY.

## Part 2: recent performance (informational)

Setup:
- **Universe:** EGX100, point-in-time liquid (`liquidAt`), trades spanning a restructuring dropped.
- **Models:** ONE = `simOne` logic. F2 = `FINALISTS.F2`.
- **Fills:** base = signal close. Real = next open + 0.1%/0.2% slippage per side (ONE also gets the target buffer).
- **Open trades:** a trade still open at the data end (2026-12-10) is kept as an OPEN row, marked at the last close, and its stock stays busy. The library sims drop it and keep scanning.
- **Parity:** closed rows match `runSet` and `runBk` exactly (ONE base 3,637/3,637, ONE real 3,595/3,595, F2 base 3,781/3,781; 0 differ).
- **Paper-log match:** F2 base, opened 2026-09-01+, closed gives **20 trades, 30.0% WR, PF 0.08, net −128.5%**, exactly the paper-log backfill.

### Monthly (by close month; n / WR / net summed %)

Breadth = % of UNIVERSE stocks closing above SMA50 (mean of daily values, month-end in brackets).

| Month | EGX30 % | Breadth avg (month-end) | ONE base | ONE real | F2 base | F2 real |
|---|---|---|---|---|---|---|
| 2025-01 | +0.9 | 45% (57%) | 14 / 36% / −59 | 14 / 36% / −57 | 10 / 40% / −24 | 10 / 40% / −27 |
| 2025-02 | +2.0 | 57% (66%) | 16 / 75% / +92 | 16 / 75% / +86 | 13 / 69% / +9 | 13 / 69% / +5 |
| 2025-03 | +4.6 | 65% (65%) | 23 / 57% / +35 | 22 / 59% / +36 | 25 / 80% / +86 | 25 / 76% / +78 |
| 2025-04 | +0.3 | 60% (78%) | 30 / 47% / +70 | 31 / 45% / +48 | 25 / 52% / +21 | 25 / 52% / +13 |
| 2025-05 | +1.8 | 68% (62%) | 18 / 78% / +194 | 18 / 78% / +186 | 20 / 80% / +90 | 20 / 80% / +82 |
| 2025-06 | +0.5 | 50% (54%) | 39 / 41% / −131 | 37 / 38% / −144 | 33 / 52% / −81 | 33 / 52% / −92 |
| 2025-07 | +4.1 | 69% (62%) | 15 / 87% / +160 | 15 / 87% / +154 | 14 / 93% / +140 | 14 / 93% / +135 |
| 2025-08 | +2.8 | 70% (65%) | 28 / 71% / +342 | 28 / 71% / +361 | 29 / 55% / +225 | 29 / 52% / +215 |
| 2025-09 | +4.3 | 47% (53%) | 14 / 86% / +225 | 15 / 80% / +219 | 20 / 65% / +101 | 21 / 57% / +82 |
| 2025-10 | +4.4 | 73% (80%) | 16 / 69% / +37 | 16 / 69% / +32 | 15 / 87% / +12 | 16 / 75% / +7 |
| 2025-11 | +6.5 | 71% (57%) | 46 / 85% / +453 | 45 / 84% / +433 | 42 / 83% / +279 | 42 / 71% / +261 |
| 2025-12 | +2.6 | 67% (73%) | 22 / 77% / +228 | 22 / 77% / +223 | 32 / 78% / +181 | 31 / 77% / +170 |
| 2026-01 | +14.2 | 50% (45%) | 42 / 52% / +176 | 42 / 55% / +186 | 30 / 60% / +175 | 30 / 57% / +163 |
| 2026-02 | +3.0 | 60% (41%) | 21 / 76% / +108 | 21 / 76% / +102 | 30 / 80% / +63 | 30 / 73% / +54 |
| 2026-03 | −7.9 | 40% (34%) | 26 / 54% / +12 | 26 / 54% / +5 | 18 / 61% / +37 | 18 / 61% / +32 |
| 2026-04 | +14.2 | 71% (96%) | 4 / 100% / +63 | 4 / 100% / +62 | 7 / 100% / +46 | 7 / 100% / +44 |
| 2026-05 | +1.7 | 92% (84%) | 30 / 83% / +205 | 30 / 83% / +194 | 29 / 69% / +81 | 29 / 69% / +69 |
| 2026-06 | −4.1 | 75% (58%) | 40 / 83% / +550 | 40 / 78% / +535 | 45 / 67% / +336 | 45 / 60% / +320 |
| 2026-07 | +5.9 | 75% (67%) | 15 / 100% / +200 | 15 / 100% / +194 | 12 / 83% / +125 | 12 / 83% / +120 |
| 2026-08 | +2.7 | 86% (78%) | 37 / 86% / +574 | 37 / 84% / +558 | 41 / 88% / +429 | 41 / 80% / +413 |
| 2026-09 | −5.4 | 59% (21%) | 65 / 58% / +375 | 65 / 57% / +351 | 46 / 74% / +345 | 46 / 65% / +328 |
| 2026-10 | −4.4 | **17% (7%)** | 11 / 27% / −87 | 11 / 27% / −90 | 7 / 43% / −41 | 7 / 43% / −43 |
| 2026-11 | +3.1 | 20% (38%) | 3 / 0% / −47 | 3 / 0% / −48 | 1 / 0% / −13 | 1 / 0% / −13 |
| 2026-12 (to 12-10) | −0.8 | 34% (26%) | 2 / 100% / +20 | 2 / 100% / +20 | 2 / 50% / −8 | 2 / 50% / −9 |

By close month, September still looks profitable, because trades opened over the summer closed then. The damage sits in the trades *opened* from September on.

### Trades opened since a date (closed; open trades separate, marked at the 2026-12-10 close)

| Model / fills / opened from | Closed | WR | PF | Net % | Total loss % | Avg % | Exits | Open (in profit) | Open unrealized % |
|---|---|---|---|---|---|---|---|---|---|
| ONE base 2026-06-01 | 127 | 65.4% | 2.40 | +736.8 | −526.8 | +5.80 | T→Trail 86, Stop 41 | 15 (3) | −51.0 |
| ONE real 2026-06-01 | 127 | 62.2% | 2.27 | +689.2 | −540.6 | +5.43 | T→Trail 86, Stop 41 | 15 (3) | −55.8 |
| F2 base 2026-06-01 | 120 | 73.3% | 3.87 | +683.9 | −238.4 | +5.70 | T→Trail 55, T→BE 46, Stop 19 | 5 (1) | −11.9 |
| F2 real 2026-06-01 | 120 | 65.8% | 3.56 | +639.1 | −249.9 | +5.33 | T→Trail 55, T→BE 46, Stop 19 | 5 (1) | −13.5 |
| **ONE base 2026-09-01** | **24** | **20.8%** | **0.11** | **−250.7** | −282.5 | −10.44 | Stop 18, T→Trail 6 | 15 (3) | −51.0 |
| ONE real 2026-09-01 | 24 | 16.7% | 0.10 | −258.8 | −288.5 | −10.78 | Stop 18, T→Trail 6 | 15 (3) | −55.8 |
| **F2 base 2026-09-01** | **20** | **30.0%** | **0.08** | **−128.5** | −140.1 | −6.42 | Stop 10, T→BE 9, T→Trail 1 | 5 (1) | −11.9 |
| F2 real 2026-09-01 | 20 | 20.0% | 0.07 | −135.0 | −144.6 | −6.75 | Stop 10, T→BE 9, T→Trail 1 | 5 (1) | −13.5 |

- The liquidity filter removes nothing in these windows (identical counts without it).
- The bad cohort is not hiding open winners. Of ONE's 15 open trades, 12 are losing; of F2's 5 open trades, 4 are losing.
- F2's per-trade list (real fills) is in the raw output.
  - 9 of the 20 closed trades were break-even scratches after the partial: 6 small losers (−0.1 to −3.5% after slippage) and 3 small winners.
  - 10 were full stops of −8% to −24%, and 1 trailed out at +6.3%.

### Controls

**1. Random entries with F2's exits** (base fills, liquid, q = 1% per flat bar, mean of 20 seeds):

| Opened | Trades / seed | WR | Avg % / trade |
|---|---|---|---|
| before 2025 | 2,421 | 59.6% | +1.77 |
| 2026-06-01+ | 105 | 59.8% | +0.97 |
| **2026-09-01+** | **51** | **45.3%** | **−3.16** |

- Random entries in the same weeks also lost, so the exits and the market explain most of the loss.
- F2 did worse than random by about 3 pts per trade (−6.4% vs −3.2%). Historically it beats random by about +3 pts (+4.9% vs +1.8%). With 20 trades (SE of the mean ≈ 2–2.5 pts) this gap is not significant. It fits breakouts being bought at the top of a broad rally just before it rolled over: 11 of the 20 closed entries came in the first 10 days of September.

**2. Breadth regime:**
- Breadth averaged **86% in August, 59% in September (21% at month-end), 17% in October (7% at month-end) and 20% in November**.
- Since 2008, only 20 of 223 months (9.0%) averaged ≤ 17%, mostly in 2008–2011, plus 2012-05, 2013-06, 2018, 2019-05, 2020-03 and 2024-05.
- Before June 2026, trades opened when breadth (day before entry) was below 30% did much worse: F2 real WR 62.2%, PF 1.46, avg +2.0%; ONE WR 53.4%, PF 1.25, avg +1.8%. At breadth ≥ 30%: F2 66–70% / PF 2.2–2.5, ONE 62–65% / PF 2.0–2.2.
- F2's 2026-09+ entries were made at a median breadth of 65% (range 10–85%). Breadth collapsed *after* entry, so an entry-day breadth gate would have caught only part of the cohort.
- The EGX30 fell −5.4% (Sep) and −4.4% (Oct). That is a mild index drop next to the breadth collapse: the broad market fell much more than the index.

### Rolling 20-trade windows vs history (history = windows dated before 2026-06-01)

| Model / fills | Window order | Hist. windows | Median WR | 5th / 1st pct | Recent worst WR (dated) | Percentile | Recent worst net % (pct) |
|---|---|---|---|---|---|---|---|
| F2 base | close | 2,963 | 75% | 40% / 25% | 45% (2026-12-07) | 11.2% | −35 (15.1%) |
| F2 real | close | 2,968 | 70% | 35% / 25% | 45% (2026-12-07) | 14.9% | −41 (16.9%) |
| F2 base | entry | 2,997 | 75% | 40% / 35% | 30% (2026-11-30) | **0.90%** | −128 (1.3%) |
| F2 real | entry | 3,002 | 70% | 40% / 30% | 20% (2026-11-30) | **0.17%** | −135 (1.3%) |
| ONE base | close | 2,824 | 65% | 30% / 15% | 20% (2026-11-01) | 2.7% | −179 (3.5%) |
| ONE real | close | 2,800 | 65% | 25% / 15% | 15% (2026-09-30) | 2.1% | −185 (4.0%) |
| ONE base | entry | 2,870 | 65% | 30% / 25% | 20% (2026-10-29) | **0.98%** | −220 (1.0%) |
| ONE real | entry | 2,846 | 65% | 30% / 20% | 15% (2026-10-29) | **0.56%** | −226 (0.9%) |

- **In close order, F2's recent worst window is ordinary** (11–15th percentile).
- **In entry order (the paper-log cohort view), it is a 1-in-100 to 1-in-600 window**, and ONE's is about as rare. Both models put out their worst entry cohort in years at the same time, which points to a common cause in the market rather than in F2's rules.

**Past episodes as bad, and the next 50 closed trades after each:**

| Model (fills, order) | Threshold | Past episodes | Next 50, each | Next 50, pooled | History overall |
|---|---|---|---|---|---|
| F2 base, entry | WR ≤ 30% | 6: 2011-01, 2018-09, 2019-03, 2022-01, 2023-01, 2024-09 | WR 48–82%; 5 of 6 profitable | 67.0% WR, PF 1.33, +384% | 70.9%, PF 2.64 |
| F2 real, entry | WR ≤ 20% | 2: 2019-07, 2022-02 | 50% / PF 0.43 / −153; 70% / PF 1.71 / +129 | 60.0%, PF 0.95, −24% | 66.9%, PF 2.23 |
| F2 real, close | WR ≤ 45% | 25 (2008–2026-01) | mixed | 64.8%, PF 1.68, +3,033% | 66.9%, PF 2.23 |
| ONE real, entry | WR ≤ 15% | 4: 2011-05, 2018-06, 2019-10, 2024-04 | 40–60%; 1 of 4 profitable | 51.0%, PF 0.75, −328% | 61.4%, PF 1.93 |
| ONE base, entry | WR ≤ 20% | 4: 2008-09, 2019-09, 2022-01, 2024-04 | 36–68% | 50.0%, PF 1.31, +449% | 63.6%, PF 2.17 |

After a bad stretch, both models usually recovered to below-average but positive results over the next 50 trades. The exceptions were the bear phases of 2019 and, for ONE, early 2022, where the weakness ran on for another 50 trades. Most episode dates (2008, 2011, 2019, early 2022, 2024-04) fall in low-breadth periods.

### Conclusion (Part 2)

**This is a market regime, not an F2 model break, and ONE was hit at least as hard.**

Evidence:
1. ONE's 2026-09+ cohort is worse than F2's. ONE: 24 closed, WR 17–21%, PF 0.10–0.11, −251 to −259%, plus 15 open trades at −51 to −56%. F2: 20 closed, WR 20–30%, PF 0.07–0.08, −128 to −135%, plus 5 open at −12 to −14%.
2. Random entries with F2's exits lost too (WR 45%, −3.2% per trade).
3. The losses coincide with one of the sharpest breadth collapses in the data (86% → 7% within two months), and F2 and ONE are both historically weakest at breadth below 30%.
4. Up to August, F2 ran normally in 2026. Its trades closed in June–August won 67–88% per month (base fills), for +890% net.

What would point to a break: F2 still trailing the random control, or its own history, once breadth recovers above about 50%. Track F2 against the random control and against breadth in the paper log.

Expect weak results while breadth stays low. History says the next 50 trades after such windows are usually positive but below average, and negative in prolonged bear phases (2019, 2022). This is a sizing/exposure question for the user, not a reason to change F2's rules. A breadth gate was already tested for ONE (rd-selection): it cut losses but did not pass out of sample. Note again that many of this cohort's entries came *before* breadth fell.

## Limitations

- Part 2 is descriptive. Its cohorts are small (20–24 closed trades), and the percentile tables use overlapping windows, which are not independent.
- The breadth universe is today's EGX30/EGX70 list (survivorship).
- The random control uses base fills and a hindsight-free q. Its seeds are deterministic per stock.
- Open trades are marked at the last close. An open F2 trade that already banked its partial includes the banked third at the target.
- `r2-recent.mjs` drops nothing at the data end; the library sims, by contrast, can take an overlapping signal there. On the closed rows the two match exactly, so the difference only affects the open-trade count.

## Commands

```bash
export PATH="/c/Users/PC/AppData/Roaming/fnm/aliases/default:$PATH"
node tools/backtest/r2-recent.mjs --data G:/tradingViewIndicator/data/egx-div --out docs/backtests/r2-review/recent.md --json docs/backtests/r2-review/recent.json
node --test tools/backtest/r2-exits.test.mjs tools/backtest/r2-adds.test.mjs
```
