#!/usr/bin/env python3
"""Run the RELEASED Smart Confluence v03.15 engine (friend's repo, unmodified source) on OUR EGX data.

His pipeline needs Linux fork pools and his private Yahoo data cache. Two shims, nothing in his trading logic changes:
  1. multiprocessing.get_context("fork").Pool -> an in-process serial pool (same results, slower).
  2. R.load_dataset -> our data/egx-div bars (TradingView EGX, dividend-adjusted), market "EGX".
     His `repaired()` (fabricates opens/lows before 2010-03 because his Yahoo bars were broken) is made a no-op:
     our bars have real opens/lows. Set SC_REPAIR=1 to apply it anyway.
Load order and build call copied from egx_dynamic_stop_study.main() / release_variant() (the v03.15 README numbers).
Output: out/sc0315_rows.json  (row = symbol, market, entry_t, exit_t, pnl, held, trig, reason, score, mfe, mae, entry_bar, exit_bar, type)
"""
import csv, json, multiprocessing as mp, os, sys, time, types

SI = os.environ.get("SC_REPO", r"C:/Users/PC/AppData/Local/hermes/cache/scratch/smart-indicator")  # clone of the private AhmedElmasry700/smart-indicator
DATA = os.environ.get("EGX_DATA", r"G:/tradingViewIndicator/data/egx-div")
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "out")
os.makedirs(OUT, exist_ok=True)


class SerialPool:
    def __init__(self, *a, **k): pass
    def map(self, f, it, chunksize=None): return [f(x) for x in it]
    def imap(self, f, it, chunksize=None): return (f(x) for x in it)
    imap_unordered = imap
    def starmap(self, f, it, chunksize=None): return [f(*x) for x in it]
    def terminate(self): pass
    def join(self): pass
    def close(self): pass
    def __enter__(self): return self
    def __exit__(self, *a): return False


_real_ctx = mp.get_context
mp.get_context = lambda method=None: types.SimpleNamespace(Pool=SerialPool) if method == "fork" else _real_ctx(method)
mp.Pool = SerialPool


def our_dataset():
    ds = {}
    for f in sorted(os.listdir(DATA)):
        if not f.endswith(".csv") or f.startswith("_"):
            continue
        t, o, h, l, c, v = [], [], [], [], [], []
        with open(os.path.join(DATA, f), newline="") as fh:
            for r in csv.DictReader(fh):
                t.append(int(r["time"])); o.append(float(r["open"])); h.append(float(r["high"]))
                l.append(float(r["low"])); c.append(float(r["close"])); v.append(float(r["volume"] or 0))
        if len(c) >= 120:
            ds[f[:-4]] = dict(market="EGX", t=t, o=o, h=h, l=l, c=c, v=v)
    return ds


sys.path.insert(0, SI)
os.chdir(SI)
os.environ.setdefault("SC_REVIEW_CACHE", os.path.join(OUT, "sc_cache"))
import tests.backtest_scoring_review as R  # noqa: E402
import tests._clean_run as CR  # noqa: E402
CR.OUT_DIR = os.path.join(OUT, "sc_cache")
os.makedirs(CR.OUT_DIR, exist_ok=True)
CR.use_clean = lambda R_: R_
_DS_CACHE = our_dataset()
R.load_dataset = lambda: _DS_CACHE
import tests.backtests.egx_dynamic_stop_study as DS  # noqa: E402

if os.environ.get("SC_REPAIR") != "1":
    DS.S.BO.C.L.repaired = lambda stock: stock if False else dict(stock)  # no-op copy
t0 = time.time()
S, NR, P, CT = DS.S, DS.NR, DS.P, DS.CT
S.BO.C.load(repair=True)
print(f"loaded {len(R._DS)} symbols {time.time() - t0:.0f}s", flush=True)
NR.build_stock_features()
P.attach_index_levels()
NR.restart_pool()
print(f"features ready {time.time() - t0:.0f}s", flush=True)
import copy
for name in (sys.argv[1:] or ["release"]):
    variant, lines = DS.release_variant()
    CT.use_risk_lines(lines)
    if name.startswith("rand"):
        variant = copy.deepcopy(variant)
        variant["spec"].setdefault("overrides", {})
        variant["spec"]["overrides"]["random_entry"] = 0.02
        variant["spec"]["overrides"]["rand_seed"] = int(name[4:])
    rows = S.build_variant(variant)
    print(f"{name}: built {len(rows)} rows {time.time() - t0:.0f}s", flush=True)
    fn = "sc0315_rows" if name == "release" else f"sc0315_{name}_rows"
    with open(os.path.join(OUT, fn + ".json"), "w") as fh:
        json.dump([list(r) for r in rows], fh)
    m = DS.Z.metrics_of(rows)
    print(name, "his metrics_of:", {k: round(m[k], 1) for k in m if isinstance(m[k], (int, float))}, flush=True)
