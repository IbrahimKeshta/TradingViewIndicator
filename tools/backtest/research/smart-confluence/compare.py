#!/usr/bin/env python3
"""Same-data comparison table: ONE vs Smart Confluence variants. Reads out/*.json, prints markdown tables."""
import json, os, statistics as st, sys, datetime as dt

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "out")
SLIP = 0.2  # % per side, EGX70/extras convention (EGX30 is 0.1) -> conservative single value


def load(name):
    with open(os.path.join(OUT, name + ".json")) as fh:
        return json.load(fh)


def streak_dd(rows):
    rows = sorted(rows, key=lambda r: (r["open"], r["sym"]))
    s = best = 0; eq = peak = dd = 0.0
    for r in rows:
        s = s + 1 if r["pnl"] <= 0 else 0; best = max(best, s)
        eq += r["pnl"]; peak = max(peak, eq); dd = min(dd, eq - peak)
    return best, dd


def sized(rows, slots=10, key="pnl"):
    """10-slot book, each new trade gets 1/slots of closed equity if a slot is free (entry order). Returns CAGR %, max DD %."""
    ev = sorted(rows, key=lambda r: (r["open"], r["sym"]))
    eq = 1.0; openp = []; curve = []
    for r in ev:
        still = []
        for p in sorted(openp, key=lambda p: p["close"]):
            if p["close"] <= r["open"]:
                eq += p["size"] * p["ret"]; curve.append((p["close"], eq))
            else:
                still.append(p)
        openp = still
        if len(openp) < slots:
            openp.append(dict(close=r["close"], size=eq / slots, ret=r[key] / 100))
    for p in sorted(openp, key=lambda p: p["close"]):
        eq += p["size"] * p["ret"]; curve.append((p["close"], eq))
    peak = 1.0; mdd = 0.0
    for _, e in curve:
        peak = max(peak, e); mdd = min(mdd, e / peak - 1)
    d0 = dt.date.fromisoformat(ev[0]["open"]); d1 = dt.date.fromisoformat(curve[-1][0])
    yrs = max(0.5, (d1 - d0).days / 365.25)
    return 100 * (eq ** (1 / yrs) - 1), 100 * mdd


def metrics(rows):
    p = [r["pnl"] for r in rows]
    w = [x for x in p if x > 0]; l = [x for x in p if x <= 0]
    tw, tl = sum(w), sum(l)
    top = sorted(p, reverse=True)[: max(1, round(0.05 * len(p)))]
    s, dd = streak_dd(rows)
    nfill = [r["nopen"] - 2 * SLIP for r in rows]
    cagr, sdd = sized(rows)
    rows_f = [dict(r, pnl=r["nopen"] - 2 * SLIP) for r in rows]
    cagr_f, sdd_f = sized(rows_f)
    return dict(
        T=len(p), W=len(w), L=len(l), WR=100 * len(w) / len(p),
        mW=st.median(w) if w else 0, mL=st.median(l) if l else 0,
        pay=(tw / len(w)) / abs(tl / len(l)) if w and l else float("nan"),
        aW=tw / len(w) if w else 0, aL=tl / len(l) if l else 0,
        s02=100 * sum(1 for x in p if 0 < x <= 2) / len(p),
        TW=tw, TL=tl, NET=tw + tl, NETx5=sum(p) - sum(top),
        big=100 * sum(x for x in p if x > 100) / (tw + tl) if tw + tl else 0,
        PF=tw / abs(tl) if tl else 99, STK=s, DD=dd,
        WRf=100 * sum(1 for x in nfill if x > 0) / len(p), NETf=sum(nfill),
        CAGR=cagr, SDD=sdd, CAGRf=cagr_f, SDDf=sdd_f,
        held=st.median([r["held"] for r in rows]),
    )


LOWER_BETTER = {"L", "s02", "STK", "held"}
NEG_BETTER_CLOSER0 = {"TL", "DD", "SDD", "SDDf", "mL", "aL"}


def mark(k, v, b):
    if k in ("T", "W", "held") or v == b:
        return ""
    if k in LOWER_BETTER:
        good = v < b
    elif k in NEG_BETTER_CLOSER0:
        good = v > b
    else:
        good = v > b
    return " 🟢" if good else " 🔴"


FMT = dict(T="{:.0f}", W="{:.0f}", L="{:.0f}", WR="{:.1f}%", mW="{:+.1f}%", mL="{:+.1f}%", pay="{:.2f}", aW="{:+.1f}%", aL="{:+.1f}%",
           s02="{:.0f}%", TW="{:,.0f}%", TL="{:,.0f}%", NET="{:,.0f}%", NETx5="{:,.0f}%", big="{:.0f}%", PF="{:.2f}", STK="{:.0f}", DD="{:,.0f}%",
           WRf="{:.1f}%", NETf="{:,.0f}%", CAGR="{:.1f}%", SDD="{:.1f}%", CAGRf="{:.1f}%", SDDf="{:.1f}%", held="{:.0f}")


def table(models, keys, base):
    out = ["| Model | " + " | ".join(keys) + " |", "|---|" + "---:|" * len(keys)]
    for name, m in models.items():
        cells = [FMT[k].format(m[k]) + ("" if name == base else mark(k, m[k], models[base][k])) for k in keys]
        nm = f"**{name}**" if name == base else name
        if name == base:
            cells = [f"**{c}**" for c in cells]
        out.append(f"| {nm} | " + " | ".join(cells) + " |")
    return "\n".join(out)


if __name__ == "__main__":
    names = dict(ONE="one_current", SC="smart_v0315", SCm="smart_v0315_main", SCR="smart_v0315_rand1")
    data = {k: load(v) for k, v in names.items()}
    # jump bars (unadjusted splits/reverse splits): same rule as tools/backtest/standard-report.mjs jumpDays
    import csv
    DATA = os.environ.get("EGX_DATA", r"G:/tradingViewIndicator/data/egx-div")
    jumps = {}
    for f in os.listdir(DATA):
        if f.endswith(".csv") and not f.startswith("_"):
            rs = list(csv.DictReader(open(os.path.join(DATA, f), newline="")))
            jumps[f[:-4]] = [rs[i]["date"] for i in range(1, len(rs)) if not (0.6 <= float(rs[i]["close"]) / float(rs[i - 1]["close"]) <= 1.45)]
    spans = lambda r: any(r["open"] < d <= r["close"] for d in jumps.get(r["sym"], []))
    for k, rows in data.items():
        bad = [r for r in rows if spans(r)]
        print(f"{k}: {len(bad)} trades span a data jump, their sum {sum(r['pnl'] for r in bad):+,.0f}% of net {sum(r['pnl'] for r in rows):+,.0f}%")
    data = {k: [r for r in rows if not spans(r)] for k, rows in data.items()}
    first = max(min(r["open"] for r in rows) for rows in data.values())  # common start
    sets = {
        "ALL (common start)": lambda r: r["open"] >= first,
        "pre-2020": lambda r: first <= r["open"] < "2020-01-01",
        "2020+": lambda r: r["open"] >= "2020-01-01",
    }
    print(f"common start {first}")
    for sname, f in sets.items():
        ms = {k: metrics([r for r in rows if f(r)]) for k, rows in data.items()}
        print(f"\n### {sname}\n")
        print(table(ms, ["T", "W", "L", "WR", "mW", "mL", "pay", "aW", "aL", "s02", "held"], "ONE"))
        print()
        print(table(ms, ["TW", "TL", "NET", "NETx5", "big", "PF", "STK", "DD", "WRf", "NETf", "CAGR", "SDD", "CAGRf", "SDDf"], "ONE"))
    # exit-reason and win-size breakdown for SC
    sc = data["SC"]
    from collections import Counter
    print("\nSC exit reasons:", Counter(r["reason"] for r in sc).most_common())
    print("SC triggers:", Counter(r["trig"] for r in sc).most_common())
    bands = [(-1e9, -14), (-14, -10), (-10, -3), (-3, 0), (0, 1), (1, 3), (3, 10), (10, 50), (50, 100), (100, 400), (400, 1e9)]
    for k in ("ONE", "SC", "SCR"):
        p = [r["pnl"] for r in data[k]]
        print(k, "bands:", "; ".join(f"{lo}..{hi}: {sum(1 for x in p if lo < x <= hi)} ({sum(x for x in p if lo < x <= hi):,.0f}%)" for lo, hi in bands))
