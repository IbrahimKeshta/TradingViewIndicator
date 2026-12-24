#!/usr/bin/env python3
"""ONE vs Smart Confluence v03.22 run on OUR engine: the Node port sc-engine.mjs (TradingView parity: 402 of 404 main trades
identical on 12 stocks, parity/parity-output.txt). Same EGX bars, same cost convention as ONE (0.30% round trip). Information only.

Models: SC = the port as his own backtest books it (first buy + Profit Ladder adds after fees, half-size buys at half, dip lots as
own rows); SC-1G = SC-G's trades, first buy only (no ladder adds: one position per trade, ONE's lens); SC-R = SC exits on random
entries (2% of flat bars, no gates, seeds 1-3, medians); SC-G = SC with a gap-aware lock fill (the open when a bar opens under the
floor x 0.997; the Pine books floor x 0.997 even then).

Rules fixed before reading results (same as the 2026-12-13 v03.15 check):
- Sets: ALL from the common first entry, pre-2020 (entries before 2020-01-01), 2020+ (entries from 2020-01-01). All in-sample for
  both models (each was built on this history); nothing here is out-of-sample.
- Trades spanning an unadjusted restructuring (one-day close move beyond x1.45 / x0.6, `jumpDays`) are removed from every model.
- Lens: full trades, summed % (each trade's % of its entry, after each engine's own costs). SC's half-size buys count with half
  their result (his own convention); Profit Ladder adds stay inside the trade's % (his engine books them so).
- Drawdown and losing streak: in exit order. SCR = SC exits on random entries (his engine's own switch, 2% of flat bars),
  median over seeds 1-3: if SCR scores like SC, the result comes from the exits, not the entries.
- Extra lines: median win/loss, payoff, 0-2% wins, net without the top 5% of trades, share of net from trades above +100%,
  WR and net with next-open entry + 0.2%/side slippage, 10-slot sized sim (CAGR / max DD).
Usage: python compare_v0322.py > ../../../../docs/backtests/<date>-smart-confluence-v0322-vs-one.tables.md
"""
import csv, json, os, sys, statistics as st, datetime as dt

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "out")
DATA = os.environ.get("EGX_DATA", r"G:/tradingViewIndicator/data/egx-div")
sys.path.insert(0, os.environ.get("STATUS_TABLE_DIR", os.path.join(os.environ.get("LOCALAPPDATA", ""), "hermes", "skills", "research",
                                                                 "trading-strategy-research", "scripts")))
sys.path.insert(0, HERE)
from status_table import tables  # noqa: E402
from compare import metrics, sized  # noqa: E402  (same helpers as the v03.15 check)

SEEDS = [s for s in ("smart_v0322_rand1", "smart_v0322_rand2", "smart_v0322_rand3") if os.path.exists(os.path.join(OUT, s + ".json"))]


def load(name):
    with open(os.path.join(OUT, name + ".json")) as fh:
        return json.load(fh)


jumps = {}
for f in os.listdir(DATA):
    if f.endswith(".csv") and not f.startswith("_"):
        rs = list(csv.DictReader(open(os.path.join(DATA, f), newline="")))
        jumps[f[:-4]] = [rs[i]["date"] for i in range(1, len(rs)) if not (0.6 <= float(rs[i]["close"]) / float(rs[i - 1]["close"]) <= 1.45)]
spans = lambda r: any(r["open"] < d <= r["close"] for d in jumps.get(r["sym"], []))  # noqa: E731

def port(name, first=False):
    rows = load(name)
    if first:
        rows = [dict(r, pnl=r["pnl1"], nopen=r["nopen1"]) for r in rows]
    return rows


raw = {"ONE": [load("one_current")], "SC": [port("scport_rows")], "SC-G": [port("scport_gap_rows")], "SC-1G": [port("scport_gap_rows", True)],
       "SC-R": [port(f"scport_rand{k}_rows") for k in (1, 2, 3)]}
for k, runs in raw.items():
    for i, rows in enumerate(runs):
        bad = [r for r in rows if spans(r)]
        print(f"<!-- {k}[{i}]: {len(bad)} jump trades removed, worth {sum(r['pnl'] for r in bad):+,.0f}% -->")
data = {k: [[r for r in rows if not spans(r)] for rows in runs] for k, runs in raw.items() if runs}
first = max(min(r["open"] for r in runs[0]) for runs in data.values())


def exit_order(rows):
    rows = sorted(rows, key=lambda r: (r["close"], r["sym"]))
    s = best = 0; eq = peak = dd = 0.0
    for r in rows:
        s = s + 1 if r["pnl"] <= 0 else 0; best = max(best, s)
        eq += r["pnl"]; peak = max(peak, eq); dd = min(dd, eq - peak)
    return best, dd


SETS = {"ALL (from " + first + ")": lambda r: r["open"] >= first,
        "pre-2020": lambda r: first <= r["open"] < "2020-01-01",
        "2020+": lambda r: r["open"] >= "2020-01-01"}
FMT = dict(mW="{:+.1f}%", mL="{:+.1f}%", pay="{:.2f}", s02="{:.0f}%", NETx5="{:,.0f}%", big="{:.0f}%", WRf="{:.1f}%", NETf="{:,.0f}%",
           CAGR="{:.1f}%", SDD="{:.1f}%", held="{:.0f}")
HB = dict(mW=True, mL=True, pay=True, s02=False, NETx5=True, big=False, WRf=True, NETf=True, CAGR=True, SDD=True)
LEG = ("mW median win · mL median loss · pay avg win ÷ avg loss · s02 share of trades winning 0–2% · NETx5 net without the top 5% of trades · "
       "big share of net from trades above +100% · WRf / NETf win rate / net with next-open entry and 0.2%/side slippage · "
       "CAGR / SDD 10-slot sized sim (10% of closed equity per trade, entry order) · held median bars held")

for sname, f in SETS.items():
    models = {}
    extra = {}
    for k, runs in data.items():
        seeds = []
        for rows in runs:
            rs = [r for r in rows if f(r)]
            stk, dd = exit_order(rs)
            seeds.append({"pnl": [r["pnl"] for r in rs], "dd": dd, "stk": stk})
        models[k] = seeds
        ms = [metrics([r for r in rows if f(r)]) for rows in runs]
        extra[k] = {key: st.median(m[key] for m in ms) for key in FMT}
    print(f"\n## {sname}\n")
    print(tables(models))
    keys = list(FMT)
    print("\n**Table 3: Trade quality and money lines**\n")
    print(LEG + "\n")
    print("| | " + " | ".join(keys) + " |")
    print("|---|" + "---|" * len(keys))
    base = extra["ONE"]
    for i, (k, m) in enumerate(extra.items()):
        cells = []
        for key in keys:
            v = FMT[key].format(m[key]).replace("-", "−")
            if i and key in HB and round(m[key] - base[key], 1) != 0:
                v += " 🟢" if (m[key] > base[key]) == HB[key] else " 🔴"
            cells.append(f"**{v}**" if i == 0 else v)
        print(f"| {'**' + k + '**' if i == 0 else k} | " + " | ".join(cells) + " |")

# exit reasons / triggers of SC on ALL
from collections import Counter  # noqa: E402
sc = [r for r in data["SC"][0] if r["open"] >= first]
print("\n<!-- SC exit reasons:", Counter(r["reason"] for r in sc).most_common(), "-->")
for reason in sorted(set(r["reason"] for r in sc)):
    p = [r["pnl"] for r in sc if r["reason"] == reason]
    print(f"<!-- {reason}: n={len(p)} WR={100*sum(x>0 for x in p)/len(p):.1f}% median={st.median(p):+.2f} sum={sum(p):+,.0f} -->")
p = sorted((r["pnl"] for r in sc), reverse=True)
tot = sum(p)
print(f"<!-- SC concentration: top 1% = {100*sum(p[:max(1,len(p)//100)])/tot:.0f}% of net, top 3% = {100*sum(p[:max(1,3*len(p)//100)])/tot:.0f}%, top 5% = {100*sum(p[:max(1,5*len(p)//100)])/tot:.0f}% -->")
