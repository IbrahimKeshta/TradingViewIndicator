#!/usr/bin/env python3
"""Run the RELEASED Smart Confluence v03.22 engine (friend's repo, unmodified source) on OUR EGX data.

Release definition copied from his tests/backtests/egx_third_cycle_study.py (the CHANGELOG v03.22 scorecard source):
  rows = half_sized(CO.rows_of(spec_for(RELEASED)))  on realistic lock fills (RF.REALISTIC_FILL)
Plumbing shims only, nothing in his trading logic changes:
  1. multiprocessing "fork" pools -> an in-process serial pool (Windows has no fork; same results, slower).
  2. R.load_dataset -> our data/egx-div bars (TradingView EGX, dividend-adjusted), market "EGX"; CR.use_clean -> no-op.
     His `repaired()` (rebuilds pre-2010-03 opens/lows because his Yahoo bars were broken) is a no-op: our bars have real opens.
  3. His load_all() / RF.prepare() end with controls that compare against HIS released row pickles (his data, not in the repo).
     Those controls cannot hold on other data, so prepare() is re-stated here without them: same loading calls, same fill switch.
  4. Cache dirs point at out/sc_cache (nothing is written into his clone).
Output: out/sc0322_rows.json (his typed rows, after half_sized) and out/sc0322_full_rows.json (before half sizing).
Args: release (default) and/or randN (random entries, 2% per flat bar, seed N, same exits) -> out/sc0322_randN_rows.json
"""
import csv, json, multiprocessing as mp, os, sys, time, types, copy

SI = os.environ.get("SC_REPO", r"C:/Users/PC/AppData/Local/hermes/cache/scratch/smart-indicator")
DATA = os.environ.get("EGX_DATA", r"G:/tradingViewIndicator/data/egx-div")
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "out")
CACHE = os.path.join(OUT, "sc_cache")
os.makedirs(CACHE, exist_ok=True)


class SerialPool:
    def __init__(self, *a, **k): pass
    def map(self, f, it, chunksize=None): return [f(x) for x in it]
    def imap(self, f, it, chunksize=None): return (f(x) for x in it)
    imap_unordered = imap
    def starmap(self, f, it, chunksize=None): return [f(*x) for x in it]
    def apply_async(self, f, args=(), kwds={}):
        r = f(*args, **kwds); return types.SimpleNamespace(get=lambda timeout=None: r)
    def terminate(self): pass
    def join(self): pass
    def close(self): pass
    def __enter__(self): return self
    def __exit__(self, *a): return False


_real_ctx = mp.get_context
mp.get_context = lambda method=None: types.SimpleNamespace(Pool=SerialPool) if method == "fork" else _real_ctx(method)
mp.Pool = SerialPool
if not hasattr(os, "nice"):
    os.nice = lambda n: 0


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
os.environ.setdefault("SC_REVIEW_CACHE", CACHE)
import tests.backtest_scoring_review as R  # noqa: E402
import tests._clean_run as CR  # noqa: E402
CR.OUT_DIR = CACHE
CR.FEATS_PKL = os.path.join(CACHE, "scoring_review_ohlcvt_v3_feats.pkl")
CR.use_clean = lambda R_: R_
R.CACHE_PKL = os.path.join(CACHE, "scoring_review_ohlcvt_v3.pkl")
_DS_CACHE = our_dataset()
R.load_dataset = lambda: {k: dict(v) for k, v in _DS_CACHE.items()}
import tests.backtests.egx_more_trades_lab as LAB  # noqa: E402
LAB.repaired = lambda stock: dict(stock)       # our bars have real opens/lows
import tests.backtests.egx_third_cycle_study as T  # noqa: E402  (imports the whole v03.22 chain and installs its hooks)

DT, SR, J, RF = T.DT, T.SR, T.J, T.RF
CO = SR.CO
JS = sys.modules["tests.backtests.egx_japanese_study"]
_his_knobs = J.apply_engine_knobs


def knobs_with_random(spec, settings):
    """His knob chain, then (control runs only) his engine's own random-entry benchmark switch: enter on 2% of flat bars, same exits."""
    _his_knobs(spec, settings)
    if spec.get("_rand"):
        DT.Z.set_engine(random_entry=0.02, rand_seed=int(spec["_rand"]))(settings)


J.apply_engine_knobs = knobs_with_random


def load_all_no_control():
    """His real load chain (J.load_all = audit_load_all -> egx_japanese_study.load_all), with ONLY its final control neutralized:
    that control compares the rebuilt v03.17 rows with HIS released-rows pickle (his data, not shipped). Here the 'released' rows
    handed to the comparison are the rebuilt rows themselves, so the comparison is a no-op and every loading step runs as his."""
    last = {}
    plain_rows = JS.variant_rows

    def remember(name):
        last["rows"] = plain_rows(name)
        return last["rows"]

    real_pickle, real_open = JS.pickle, open
    JS.variant_rows = remember
    JS.pickle = types.SimpleNamespace(load=lambda handle: {JS.AC.RELEASE_VARIANT_NAME: last["rows"]})
    JS.open = lambda path, *a, **k: real_open(__file__, "rb") if path == JS.AC.CACHE_PATH else real_open(path, *a, **k)
    try:
        J.load_all()
    finally:
        JS.variant_rows, JS.pickle = plain_rows, real_pickle
        del JS.open


def prepare_no_control():
    """His RF.prepare() minus control 1 (vs his released pickle): load, then switch the process to realistic lock fills."""
    RF.FT.TEN_PLAN[0], RF.FT.OBJECTIVE[0] = True, "mid"
    load_all_no_control()
    RF.J.MA.FILL[0] = RF.REALISTIC_FILL
    RF.PREPARED.append(("(no control)", {}))
    # SR.rows_for reads the data key from <his root>/tests/.cache/clean_run/; give it a root under out/ instead
    fake = os.path.join(CACHE, "root", "tests", ".cache", "clean_run")
    os.makedirs(fake, exist_ok=True)
    import shutil
    shutil.copy(os.path.join(CACHE, "egx_repaired_feats.pkl.key"), fake)
    SR.ROOT = os.path.join(CACHE, "root")
    SR.RESULT_DIR = os.path.join(CACHE, "results")
    os.makedirs(SR.RESULT_DIR, exist_ok=True)


if __name__ == "__main__":
    t0 = time.time()
    RF.prepare = prepare_no_control
    T.prepare_study()
    print(f"prepared {len(R._DS)} symbols, fill={RF.J.MA.FILL[0]} {time.time() - t0:.0f}s", flush=True)
    for name in (sys.argv[1:] or ["release"]):
        spec = DT.spec_for(T.RELEASED)
        if name == "noladder":                    # information row: the same release with its Profit Ladder adds off (his own knob)
            spec = DT.spec_for(T.RELEASED + " lada=0:0:0")
        if name.startswith("rand"):
            spec = dict(spec, _rand=name[4:])
        rows = CO.rows_of(SR.spec_key(spec))
        if name.startswith("rand"):
            from collections import Counter
            print("random-run triggers:", Counter(r[6] for r in rows).most_common(5), flush=True)
        else:
            print(f"pause check: {T.check_pause(rows, 3, 120):,} buys checked", flush=True)
        half = T.half_sized(rows)
        tag = "sc0322" if name == "release" else f"sc0322_{name}"
        for fn, rs in ((tag + "_full_rows", rows), (tag + "_rows", half)):
            with open(os.path.join(OUT, fn + ".json"), "w") as fh:
                json.dump([list(r) for r in rs], fh)
        m = J.BS.market_metrics(J.S.standard_rows(half))
        print(name, "his market_metrics:", {k: (round(v, 2) if isinstance(v, float) else v) for k, v in m.items() if isinstance(v, (int, float))},
              f"{time.time() - t0:.0f}s", flush=True)
