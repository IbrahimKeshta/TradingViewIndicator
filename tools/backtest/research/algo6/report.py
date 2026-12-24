#!/usr/bin/env python3
"""algo6 report: selection on pre-2020 (G = mean ln(1+r), >= 100 trades), then the two standard tables + quality table for
pre-2020 and 2020+ (picks vs ONE vs RAND controls). Protocol: docs/backtests/2026-12-24-algo6-protocol.md
Usage: python report.py --select            -> prints the selection table and writes out/picks.json
       python report.py                     -> full markdown report on stdout
"""
import csv, json, math, os, sys, statistics as st, datetime as dt

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "out")
DATA = os.environ.get("EGX_DATA", r"G:/tradingViewIndicator/data/egx-div")
sys.path.insert(0, os.path.join(os.environ.get("LOCALAPPDATA", ""), "hermes", "skills", "research", "trading-strategy-research", "scripts"))
from status_table import tables  # noqa: E402

META = json.load(open(os.path.join(DATA, "_meta.json")))
slip = lambda s: 0.1 if META.get(s, {}).get("list") == "EGX30" else 0.2  # noqa: E731
STRATS = ["MOM", "MR", "TF", "PAIR", "BO", "MG"]

jumps = {}
for f in os.listdir(DATA):
    if f.endswith(".csv") and not f.startswith("_"):
        rs = list(csv.DictReader(open(os.path.join(DATA, f), newline="")))
        jumps[f[:-4]] = [rs[i]["date"] for i in range(1, len(rs)) if not (0.6 <= float(rs[i]["close"]) / float(rs[i - 1]["close"]) <= 1.45)]
spans = lambda r: any(r["open"] < d <= r["close"] for d in jumps.get(r["sym"], []))  # noqa: E731


def load(name):
    rows = json.load(open(os.path.join(OUT, name + ".json")))
    return [r for r in rows if not spans(r) and r["open"] >= "2008-01-01"]


def one():
    rows = json.load(open(os.path.join(OUT, "one_current.json")))
    rows = [dict(r, pnl=r["nopen"] - 2 * slip(r["sym"])) for r in rows]
    return [r for r in rows if not spans(r) and r["open"] >= "2008-01-01"]


PRE = lambda r: r["open"] < "2020-01-01"  # noqa: E731
POST = lambda r: r["open"] >= "2020-01-01"  # noqa: E731
G = lambda p: sum(math.log(max(1e-9, 1 + x / 100)) for x in p) / len(p) * 100 if p else float("nan")  # noqa: E731


def streak_dd(rows):
    rows = sorted(rows, key=lambda r: (r["close"], r["sym"]))
    s = best = 0; eq = peak = dd = 0.0
    for r in rows:
        s = s + 1 if r["pnl"] <= 0 else 0; best = max(best, s)
        eq += r["pnl"]; peak = max(peak, eq); dd = min(dd, eq - peak)
    return best, dd


def sized(rows, slots=10):
    ev = sorted(rows, key=lambda r: (r["open"], r["sym"]))
    eq = 1.0; openp = []; curve = []
    for r in ev:
        still = []
        for p in sorted(openp, key=lambda p: p["close"]):
            if p["close"] <= r["open"]:
                eq += p["size"] * p["ret"]; curve.append(eq)
            else:
                still.append(p)
        openp = still
        if len(openp) < slots:
            openp.append(dict(close=r["close"], size=eq / slots, ret=r["pnl"] / 100))
    for p in sorted(openp, key=lambda p: p["close"]):
        eq += p["size"] * p["ret"]; curve.append(eq)
    peak = 1.0; mdd = 0.0
    for e in curve:
        peak = max(peak, e); mdd = min(mdd, e / peak - 1)
    yrs = max(0.5, (dt.date.fromisoformat(max(r["close"] for r in ev)) - dt.date.fromisoformat(ev[0]["open"])).days / 365.25)
    return 100 * (max(eq, 1e-9) ** (1 / yrs) - 1), 100 * mdd


def quality(rows):
    p = [r["pnl"] for r in rows]; w = [x for x in p if x > 0]; l = [x for x in p if x <= 0]
    lr = [math.log(max(1e-9, 1 + x / 100)) for x in p]
    top = sorted(p, reverse=True)[: max(1, round(0.05 * len(p)))]
    cagr, sdd = sized(rows)
    t = (st.mean(lr) / st.pstdev(lr) * math.sqrt(len(lr))) if len(lr) > 1 and st.pstdev(lr) > 0 else 0
    return dict(n=len(p), WR=100 * len(w) / len(p), mW=st.median(w) if w else 0, mL=st.median(l) if l else 0,
                pay=(sum(w) / len(w)) / abs(sum(l) / len(l)) if w and l else float("nan"), aL=sum(l) / len(l) if l else 0,
                s02=100 * sum(1 for x in p if 0 < x <= 2) / len(p), L10=100 * sum(1 for x in p if x < -10) / len(p), worst=min(p),
                G=100 * st.mean(lr), t=t, npt=sum(p) / len(p), NETx5=sum(p) - sum(top), CAGR=cagr, SDD=sdd, held=st.median(r["held"] for r in rows))


def variants():
    return sorted(f[:-5] for f in os.listdir(OUT) if f.endswith(".json") and "_rand" not in f and f.split("-")[0] in STRATS)


def select():
    picks = {}; lines = ["| Variant | Trades pre-2020 | WR | G per trade | Net/trade | Picked |", "|---|---|---|---|---|---|"]
    vs = variants()
    for s in STRATS:
        cand = []
        for v in [x for x in vs if x.split("-")[0] == s]:
            p = [r["pnl"] for r in load(v) if PRE(r)]
            cand.append((v, len(p), 100 * sum(x > 0 for x in p) / max(1, len(p)), G(p), sum(p) / max(1, len(p))))
        ok = [c for c in cand if c[1] >= 100]
        best = max(ok, key=lambda c: c[3])[0] if ok else None
        picks[s] = best
        for c in cand:
            lines.append(f"| {c[0]} | {c[1]:,} | {c[2]:.1f}% | {c[3]:+.2f}% | {c[4]:+.2f}% | {'✅' if c[0] == best else ''} |")
    json.dump(picks, open(os.path.join(OUT, "picks.json"), "w"))
    print(f"Variants tried: {len(vs)}\n")
    print("\n".join(lines).replace("-", "−").replace("|−−−", "|---").replace("−−−|", "---|"))
    return picks


QF = [("n", "Trades", "{:,.0f}", None), ("WR", "Win rate", "{:.1f}%", True), ("mW", "Median win", "{:+.1f}%", True),
      ("mL", "Median loss", "{:+.1f}%", True), ("pay", "Payoff", "{:.2f}", True), ("aL", "Avg loser", "{:+.1f}%", True),
      ("s02", "Wins 0–2%", "{:.0f}%", False), ("L10", "Trades < −10%", "{:.0f}%", False), ("worst", "Worst", "{:+.0f}%", True),
      ("G", "Growth/trade G", "{:+.2f}%", True), ("t", "t", "{:.1f}", True), ("npt", "Net/trade", "{:+.2f}%", True),
      ("NETx5", "Net w/o top 5%", "{:,.0f}%", True), ("CAGR", "10-slot CAGR", "{:.1f}%", True), ("SDD", "10-slot DD", "{:.1f}%", True),
      ("held", "Median bars", "{:.0f}", None)]


def qtable(models):
    """models: {name: [rows per seed]} -> markdown, models as columns (16 metrics as rows keeps the table narrow)."""
    names = list(models)
    Q = {}
    for n, seeds in models.items():
        qs = [quality(rows) for rows in seeds]
        Q[n] = {k: st.median(q[k] for q in qs) for k in qs[0]}
    b = Q[names[0]]
    out = ["| Metric | " + " | ".join(f"**{n}**" if i == 0 else n for i, n in enumerate(names)) + " |", "|---|" + "---|" * len(names)]
    for k, lab, f, hb in QF:
        cells = []
        for i, n in enumerate(names):
            v = f.format(Q[n][k]).replace("-", "−")
            if i and hb is not None and round(Q[n][k] - b[k], 1) != 0:
                v += " 🟢" if (Q[n][k] > b[k]) == hb else " 🔴"
            cells.append(f"**{v}**" if i == 0 else v)
        out.append(f"| {lab} | " + " | ".join(cells) + " |")
    return "\n".join(out), Q


def report():
    picks = json.load(open(os.path.join(OUT, "picks.json")))
    base = one()
    verdict = []
    for per, f in (("pre-2020 (2008–2019, selection period, in-sample)", PRE), ("2020+ (2020-01-01 to 2026-12-23, untouched)", POST)):
        print(f"\n## {per}\n")
        models = {"ONE": [[r for r in base if f(r)]]}
        for s, v in picks.items():
            if not v:
                continue
            models[v] = [[r for r in load(v) if f(r)]]
        st_in = {n: [{"pnl": [r["pnl"] for r in rows], **dict(zip(("stk", "dd"), streak_dd(rows)))} for rows in seeds] for n, seeds in models.items()}
        print(tables(st_in))
        # quality table with RAND controls next to each pick
        qm = dict(models)
        for s, v in picks.items():
            if not v:
                continue
            seeds = [[r for r in load(f"{v}_rand{k}") if f(r)] for k in range(1, 6) if os.path.exists(os.path.join(OUT, f"{v}_rand{k}.json"))]
            if seeds:
                qm[f"R:{s}"] = seeds
        txt, Q = qtable(qm)
        print("\n**Table 3: Trade quality, full-capital lens and controls** (R:x = the same exits on random entries, median of 5 seeds)\n")
        print(txt)
        if f is POST:
            o = Q["ONE"]
            for s, v in picks.items():
                if not v:
                    continue
                q, r = Q[v], Q.get(f"R:{s}")
                rules = [q["WR"] >= 58, q["aL"] > o["aL"], q["mW"] >= o["mW"] - 1, q["G"] >= o["G"],
                         bool(r) and q["G"] > r["G"] and q["npt"] > r["npt"]]
                verdict.append((s, v, rules))
    print("\n## Pass rule on 2020+\n")
    print("| Strategy | Pick | WR ≥ 58% | Avg loser < ONE | Median win ≥ ONE − 1 | G ≥ ONE | Beats random | Verdict |")
    print("|---|---|---|---|---|---|---|---|")
    for s, v, rules in verdict:
        print(f"| {s} | {v} | " + " | ".join("✅" if x else "❌" for x in rules) + f" | {'PASS' if all(rules) else 'FAIL'} |")


if __name__ == "__main__":
    select() if "--select" in sys.argv else report()
