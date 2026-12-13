<!-- r10-beta.mjs --step randskip | 101 EGX100 + 96 OPEN extra stocks -->

## Random-feature band for the 80th-percentile skip (hindsight check, information only; added after the walk-forward was read)

### Base ONE

| Model | Trades | WR | Loss/trade | Net/trade | Total loss | Net w/o top 5% | Streak (exit) | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) |
|---|---|---|---|---|---|---|---|---|---|
| **ONE** | 4,263 | 61.9% | −5.35% | +5.05% | −22,814% | +10,531% | 23 | 13.5% | -36.4% |
| O:B1-80 | 3,288 | 63.5% | −5.04% | +5.55% | −16,586% | +10,004% | 15 | 16.0% | -34.2% |
| O:B2-80 | 3,217 | 62.9% | −5.33% | +5.50% | −17,153% | +8,926% | 16 | 15.7% | -32.9% |
| Random 20% stock-year skip, mean of 20 | 3,460 | 62.0% | −5.35% | +5.00% | −18,500% | +8,446% | 19.1 | 13.0% | -32.6% |
| Random, range | | 61.2…62.6 | -5.48…-5.23 | 4.52…5.35 | | | 16…26 | 9.1…16.0 | -39.7…-25.9 |

Seeds beating O:B1-80: net/trade 0/20, loss/trade 0/20, sized CAGR 1/20, sized DD 14/20, streak 0/20.

### Base F04L

| Model | Trades | WR | Loss/trade | Net/trade | Total loss | Net w/o top 5% | Streak (exit) | Sized CAGR (shuffle mean) | Sized DD (shuffle mean) |
|---|---|---|---|---|---|---|---|---|---|
| **F04L** | 3,560 | 51.8% | −6.01% | +8.68% | −21,390% | +15,846% | 23 | 16.1% | -34.4% |
| F:B1-80 | 2,759 | 53.1% | −5.69% | +9.76% | −15,701% | +15,023% | 17 | 20.0% | -32.2% |
| F:B2-80 | 2,678 | 52.2% | −6.09% | +9.40% | −16,313% | +13,297% | 19 | 19.3% | -29.8% |
| Random 20% stock-year skip, mean of 20 | 2,922 | 51.5% | −6.02% | +8.58% | −17,585% | +12,827% | 19.7 | 16.8% | -35.1% |
| Random, range | | 50.6…52.4 | -6.15…-5.86 | 7.67…9.37 | | | 17…23 | 13.2…20.2 | -44.0…-28.9 |

Seeds beating F:B1-80: net/trade 0/20, loss/trade 0/20, sized CAGR 1/20, sized DD 5/20, streak 1/20.

<!-- run time 22 s -->
