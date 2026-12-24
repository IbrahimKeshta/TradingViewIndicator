# Six "popular algorithmic strategies" on EGX: protocol (fixed before any run)

Information-only check, 2026-12-24. Source: an Instagram reel (ea_forexlab, "6 Popular Algorithmic Trading Strategies",
marked "Illustrative signals · Not backtested"). Each strategy is translated to EGX daily, long-only, one position per stock
(per pair leg for pairs). Nothing in our indicators changes.

## Data, fills, costs

- `data/egx-div` (101 stocks, TradingView EGX, dividend-adjusted, to 2026-12-23). Survivorship: today's listings only.
- Trades counted from entries on/after 2008-01-01. Trades spanning an unadjusted restructuring (one-day close move outside
  ×0.6..×1.45) are removed from every model.
- Fills (r6 convention): signal on bar close, **entry at the next open**; close-triggered exits (stops, crosses, z exits)
  fill at the triggering close. Slippage 0.1% per side for EGX30-listed stocks (`_meta.json` list), 0.2% otherwise, plus
  0.30% commission round trip. Stops are measured from the entry fill with the ATR of the signal bar.
- ATR = 14-bar SMA of true range (the repo's ATR).
- ONE baseline: `one_current.json` (bo-model ONE_CFG), entry moved to the next open (`nopen`) minus 2 × slippage.

## Strategies and the fixed grid (22 variants)

| Code | Rule | Grid |
|---|---|---|
| MOM | Time-series momentum. On each month's first bar: flat and M_k = C/C[k] − 1 > 0 → buy; long and M_k ≤ 0 → sell. | k 63/126/252 × stop none / close ≤ entry − 3 ATR (6) |
| MR | z = (C − SMA_N)/SD_N. Buy on z ≤ −zE; sell on z ≥ 0; stop close ≤ entry − 3 ATR; 20-bar cap. | N 20/50 × zE 2/2.5 (4) |
| TF | EMA fast crosses above EMA slow → buy; cross back down → sell. | (10,30) (20,50) (50,200) × stop none / 3 ATR (6) |
| PAIR | Long-only pairs: the 20 most correlated pairs (daily log returns 2010–2019, ≥ 90% coverage). β = rolling 250-day OLS of ln A on ln B, spread s = ln A − β ln B, z over 60 days. z ≤ −zE → buy A; z ≥ +zE → buy B; exit when z crosses back through 0; stop 3 ATR; 60-bar cap. | zE 2/2.5 (2) |
| BO | Turtle breakout: close above the prior N-bar high → buy; close below the prior M-bar low → sell; stop close ≤ entry − 2 ATR. | (20,10) (55,20) (2) |
| MG | Grid & Martingale: first buy on a close below SMA20 (crossing from above); add m^k units (m = 2) each time the close is s ATR under the last buy, max 4 levels (1+2+4+8 = 15 units); sell all on a close ≥ average cost + 1 ATR; after level 4, stop on a close s ATR under the last buy; 120-bar cap. **Trade % is measured on the full 15-unit budget** (the cash you must hold to run the ladder); % of deployed cash shown as information. | s 1/1.5 ATR (2) |

Pair selection uses 2010–2019 returns only, so 2020+ stays untouched for PAIR too.

## Selection (pre-2020 only)

Per strategy, pick the variant with the highest **G = mean ln(1 + r)** per trade on entries 2008-01-01..2019-12-31 among variants
with ≥ 100 trades there. The pick is then run once on 2020+ (entries from 2020-01-01). No re-tuning after seeing 2020+.

## Controls

- RAND-x: the same exits on random entries, same stocks, per-stock entry density matched to the pick
  (p = trades ÷ flat bars for that stock), seeds 1–5, medians.
- ONE on the same period with the same fill convention.

## Pass rule (on 2020+; pre-2020 shown and must not reverse it)

All of:
1. WR ≥ 58%.
2. Average loser smaller than ONE's (closer to 0).
3. Median win ≥ ONE's − 1 pt.
4. G ≥ ONE's.
5. Beats its RAND control on G and net per trade.

Report: the two standard tables (status_table.py) + a quality/money table (median win/loss, payoff, 0–2% wins, avg loser,
share < −10%, worst, G, net w/o top 5%, 10-slot sized CAGR/DD for information). Variant count = 22; any lone winner needs
t ≥ 3 (mean ln-return / sd × √n).
