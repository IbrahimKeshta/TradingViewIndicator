#!/usr/bin/env python3
"""Convert v03.15 rows to the comparison format; split by type; quick diagnostics."""
import json, os, csv, datetime as dt, statistics as st, sys
from collections import Counter, defaultdict

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "out")
DATA = os.environ.get("EGX_DATA", r"G:/tradingViewIndicator/data/egx-div")
src = sys.argv[1] if len(sys.argv) > 1 else "sc0315_rows"
dst = sys.argv[2] if len(sys.argv) > 2 else "smart_v0315"
rows = json.load(open(os.path.join(OUT, src + ".json")))
bars = {}
times = {}
def load(sym):
    if sym not in bars:
        with open(os.path.join(DATA, sym + ".csv"), newline="") as fh:
            rs = list(csv.DictReader(fh))
        bars[sym] = [(float(r["open"]), float(r["close"]), r["date"]) for r in rs]
        times[sym] = {int(r["time"]): k for k, r in enumerate(rs)}
    return bars[sym]

out = []
for r in rows:
    sym, _m, et, xt, pnl, held, trig, reason, score, mfe, mae = r[:11]
    typ = r[11] if len(r) > 11 else "main"
    b = load(sym)
    tix = times[sym]
    eb, xb = tix[et], tix[xt]
    g = 1 + (pnl + 0.3) / 100
    nopen = pnl
    if eb + 1 < len(b):
        nopen = 100 * (g * b[eb][1] / b[eb + 1][0] - 1) - 0.3
    out.append(dict(sym=sym, entry_i=eb, exit_i=xb, open=b[eb][2], close=b[xb][2], pnl=pnl, held=held, trig=trig,
                    reason=reason, mfe=mfe, mae=mae, type=typ, nopen=nopen))
json.dump(out, open(os.path.join(OUT, dst + ".json"), "w"))
json.dump([o for o in out if o["type"] == "main"], open(os.path.join(OUT, dst + "_main.json"), "w"))

def line(name, xs):
    p = [x["pnl"] for x in xs]; w = [v for v in p if v > 0]; l = [v for v in p if v <= 0]
    print(f"{name:10s} n={len(p):5d} WR={100*len(w)/max(1,len(p)):5.1f}% medW={st.median(w) if w else 0:+6.2f} medL={st.median(l) if l else 0:+6.2f} "
          f"0-2%={100*sum(1 for v in p if 0<v<=2)/max(1,len(p)):4.0f}% net={sum(p):+9.0f} loss={sum(l):+8.0f}")
line("ALL", out)
for t in ("main", "add", "dip"):
    line(t, [o for o in out if o["type"] == t])
print("types", Counter(o["type"] for o in out))
print("reasons ALL", Counter(o["reason"] for o in out).most_common())
print("reasons main", Counter(o["reason"] for o in out if o["type"] == "main").most_common())
print("triggers main", Counter(o["trig"] for o in out if o["type"] == "main").most_common())
win_by_reason = defaultdict(list)
for o in out:
    win_by_reason[o["reason"]].append(o["pnl"])
for k, v in sorted(win_by_reason.items(), key=lambda kv: -len(kv[1])):
    print(f"  {k:12s} n={len(v):5d} WR={100*sum(1 for x in v if x>0)/len(v):5.1f}% med={st.median(v):+6.2f} sum={sum(v):+9.0f}")
top = sorted(out, key=lambda o: -o["pnl"])[:12]
for o in top:
    print("  TOP", o["sym"], o["type"], o["open"], o["close"], f"{o['pnl']:+.0f}%", o["reason"], "held", o["held"])
print("first trade", min(o["open"] for o in out))
