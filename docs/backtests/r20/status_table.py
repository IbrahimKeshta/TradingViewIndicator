#!/usr/bin/env python3
"""Standard status tables (the user's format, adopted 2026-12-17).

Input JSON: {"models": {"<name>": [ {"pnl": [trade % after costs, ...], "dd": max drawdown %, "stk": longest losing streak}, ... one dict per seed/order ]}}
The first model is the baseline ("Current"). With several seeds every number is the median over seeds.
Usage: python status_table.py in.json [--title "..."]  -> markdown on stdout.
"""
import json, sys, statistics as st

WIN_B = [("Tiny 0..1%", 0, 1), ("Small 1..3%", 1, 3), ("3..10%", 3, 10), ("Medium 10..50%", 10, 50),
         ("Big 50..100%", 50, 100), ("Runners 100..400%", 100, 400), ("Huge over 400%", 400, float("inf"))]
LOSS_B = [("Scratch 0..−3%", -3, 0), ("Small −3..−7%", -7, -3), ("−7..−10%", -10, -7), ("Stop-size −10..−12%", -12, -10),
          ("Past the stop −12..−14%", -14, -12), ("Deep beyond −14%", float("-inf"), -14)]

med = lambda a: st.median(a) if a else 0.0


def stats(seed):
    p = seed["pnl"]; W = [x for x in p if x > 0]; L = [x for x in p if x <= 0]
    tw, tl = sum(W), sum(L)
    s = {"won": len(W), "lost": len(L), "wr": 100 * len(W) / len(p) if p else 0, "pf": tw / -tl if tl else 0,
         "avg": sum(p) / len(p) if p else 0, "tl": tl, "net": tw + tl, "stk": seed["stk"], "dd": seed["dd"], "n": len(p), "tw": tw}
    for name, lo, hi in WIN_B:
        b = [x for x in W if lo <= x < hi] if lo > 0 else [x for x in W if x < hi]
        s["W:" + name] = (len(b), sum(b))
    for name, lo, hi in LOSS_B:
        b = [x for x in L if (lo < x <= hi)]
        s["L:" + name] = (len(b), sum(b))
    return s


def agg(seeds):
    S = [stats(x) for x in seeds]; out = {}
    for k, v in S[0].items():
        out[k] = (med([s[k][0] for s in S]), med([s[k][1] for s in S])) if isinstance(v, tuple) else med([s[k] for s in S])
    return out


def num(x, d=0, pct=False, sign=False):
    s = f"{x:+,.{d}f}" if sign else f"{x:,.{d}f}"
    return s.replace("-", "−") + ("%" if pct else "")


def arrow(dv, d=0):
    r = round(dv, d)
    if r == 0: return "0" if d == 0 else "="
    return ("▲" if r > 0 else "▼") + num(abs(r), d)


def dot(dv, higher_better=True, d=0):
    if round(dv, d) == 0: return ""
    return " 🟢" if (dv > 0) == higher_better else " 🔴"


def tables(models, title=""):
    names = list(models); A = {n: agg(models[n]) for n in names}; b = A[names[0]]; o = []
    if title: o += [f"**{title}**", ""]
    o += ["**Table 1: Headline**", "", "| | Won / Lost | Win rate | Profit factor | Avg return | Total loss | Net profit | Losing streak | Max drawdown |",
          "|---|---|---|---|---|---|---|---|---|"]
    for i, n in enumerate(names):
        a = A[n]
        if i == 0:
            o.append(f"| **{n}** | {num(a['won'])} / {num(a['lost'])} | {num(a['wr'],1,True)} | {num(a['pf'],2)} | {num(a['avg'],2,True,True)} | "
                     f"{num(a['tl'],0,True,True)} | {num(a['net'],0,True,True)} | {num(a['stk'])} | {num(a['dd'],1,True,True)} |")
            continue
        c = lambda k, d=0, pct=False, sg=False, hb=True: f"{num(a[k],d,pct,sg)} ({arrow(a[k]-b[k],d)}){dot(a[k]-b[k],hb,d)}"
        stk = f"{num(a['stk'])} ({'=' if a['stk']==b['stk'] else arrow(a['stk']-b['stk'])}){dot(a['stk']-b['stk'],False)}"
        o.append(f"| {n} | {num(a['won'])} / {num(a['lost'])} ({arrow(a['won']-b['won'])} / {arrow(a['lost']-b['lost'])}){dot(a['wr']-b['wr'],True,1)} | "
                 f"{c('wr',1,True)} | {c('pf',2)} | {c('avg',2,True,True)} | {c('tl',0,True,True)} | {c('net',0,True,True)} | {stk} | {c('dd',1,True,True)} |")
    o += ["", "**Table 2: Results by size**", "", "Each cell is trades · profit, then the change in trades / profit against current.", "",
          "| Result | " + " | ".join(names) + " |", "|---|" + "---|" * len(names)]
    def row(label, key, hb=True, bold=False, marks=True):
        cells = []
        for i, n in enumerate(names):
            t, p = A[n][key] if isinstance(A[n][key], tuple) else key  # noqa
            s = f"{num(t)} · {num(p,0,True,True)}"
            if i: s += f" ({arrow(t-b[key][0])} / {arrow(p-b[key][1])})" + (dot(p - b[key][1], hb) if marks else "")
            cells.append(f"**{s}**" if bold and i == 0 else s)
        o.append(f"| {'**'+label+'**' if bold else label} | " + " | ".join(cells) + " |")
    for n in names: A[n]["ALLW"] = (A[n]["won"], A[n]["tw"]); A[n]["ALLL"] = (A[n]["lost"], A[n]["tl"]); A[n]["NET"] = (A[n]["n"], A[n]["net"])
    o.append("| **Wins** |" + " |" * len(names))
    for nm, *_ in WIN_B: row(nm, "W:" + nm)
    row("All wins", "ALLW", bold=True, marks=False)
    o.append("| **Losses** |" + " |" * len(names))
    for nm, *_ in LOSS_B: row(nm, "L:" + nm)
    row("All losses", "ALLL", bold=True, marks=False)
    row("Net profit", "NET", bold=True, marks=False)
    return "\n".join(o)


if __name__ == "__main__":
    J = json.load(open(sys.argv[1], encoding="utf-8"))
    t = sys.argv[sys.argv.index("--title") + 1] if "--title" in sys.argv else ""
    print(tables(J["models"], t))
