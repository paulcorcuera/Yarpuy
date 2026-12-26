"""Brechas de ingreso nominal de la ocupación principal en la EPEN 2025."""
from concurrent.futures import ThreadPoolExecutor
import os
from survey_sample import REPS, CONTRASTS, MODELS, draws, load, sample
from survey_rif import Engine, STATS, RANGES
from common import require
import numpy as np


def scalar(key, metric, value):
    return *key, metric, 1, None, None, value, None, None, None, 0


def diagnostics(key, s, info):
    for side in ("a", "b"):
        coverage = s.coverage[side]
        coverage["meanPEN"] = info[side]["meanPEN"]
        coverage.update(zip(("p10", "median", "p90"), info[side]["qPEN"]))
        for label, value in coverage.items():
            yield scalar(key, f"sample.{side}.{label}", value)
    for name in ("maxSmdBefore", "maxSmdAfter", "tailPct", "pMin", "pMax"):
        yield scalar(key, name, info[name])
    for name in ("weightMax", "effective"):
        yield scalar(key, name, info["c"][name])
    for side in ("a", "b", "c"):
        for percentile, mass in zip((10, 50, 90), info[side]["mass"]):
            yield scalar(key, f"mass.{side}.{percentile}", mass)


def sensitivity(key, engine, s, start, main):
    variants = [engine.estimate(s.w, start, h, smooth)[0]
                for h, smooth in ((.5, False), (2., False), (1., True))]
    for stat in RANGES:
        j = STATS.index(stat)
        for method in ("standard", "reweighted"):
            compare = [k for k in main if k[0] == method]
            for name, group in (("bandwidth", variants[:2]), ("smooth", variants[2:])):
                shift = max(abs(main[k][j] - v[k][j]) for v in group for k in compare)
                yield scalar(key, f"sensitivity.{stat}.{method}.{name}", shift)
            for part in ("composition", "structure"):
                k = method, part, "total"
                x = main[k][j]
                reversal = any(x*y < 0 and min(abs(x), abs(y)) >= .02 for y in [v[k][j] for v in variants])
                yield scalar(key, f"sensitivity.{stat}.{method}.{part}", int(reversal))


def fit(key, s, multipliers):
    engine = Engine(s)
    main, info, start = engine.estimate(s.w)
    yield from diagnostics(key, s, info)
    yield from sensitivity(key, engine, s, start, main)

    def replicate(multiplier):
        estimates, _, _ = engine.estimate(s.w * multiplier[s.psu], start)
        return np.stack([estimates[k] for k in main])

    workers = int(os.environ.get("YARPUY_WORKERS", min(4, os.cpu_count() or 1)))
    with ThreadPoolExecutor(max_workers=workers) as pool:
        reps = np.stack(list(pool.map(replicate, multipliers[1:])))
    require(len(reps) == REPS and np.isfinite(reps).all(), "Réplicas incompletas")
    std = np.std(reps, axis=0, ddof=1)
    low, high = np.quantile(reps, [.025, .975], axis=0)
    for i, k in enumerate(main):
        for j, stat in enumerate(STATS):
            name = ".".join((stat, *k))
            yield *key, name, REPS, None, None, main[k][j], std[i, j], low[i, j], high[i, j], 0


def results(years):
    if 2025 in years:
        source = load("epen")
        multipliers = draws("epen")
        for contrast in CONTRASTS:
            for model in MODELS:
                key = "2025", "00", model, contrast
                print("EPEN", contrast, model, REPS, flush=True)
                yield from fit(key, sample(source, contrast, model), multipliers)
