"""Descomposición Oaxaca–Blinder en muestras anidadas y controles de jornada."""
from survey_sample import REPS, CONTRASTS, draws, load, sample
from common import require
import numpy as np


def moments(z, w, psu, draws):
    """All Z'WZ matrices via PSU sums. First matrix uses original weights."""
    psu = np.ascontiguousarray(psu, dtype=np.intp)
    values = np.ascontiguousarray(z.T, dtype=float)
    weighted = values * w
    k = len(values)
    out = np.empty((len(draws), k, k))
    rows, cols = np.triu_indices(k)
    for start in range(0, len(rows), 64):
        i, j = rows[start:start + 64], cols[start:start + 64]
        block = np.stack([np.bincount(psu, weighted[a] * values[b], minlength=draws.shape[1])
                          for a, b in zip(i, j)])
        out[:, i, j] = out[:, j, i] = draws @ block.T
    return out


def estimate(values):
    require(len(values) == REPS + 1 and np.isfinite(values).all(), "Missing paired replicate")
    lo, hi = np.quantile(values[1:], [.025, .975])
    return {k: float(v) for k, v in zip(("value", "lo", "hi", "se"),
            (values[0], lo, hi, np.std(values[1:], ddof=1)))}


def pooled(g, columns):
    # Z consists of covariates (including intercept), membership in A, then log earnings.
    a = g[:, -2, :] / g[:, -2, -2, None]
    b = (g[:, 0, :] - g[:, -2, :]) / (g[:, 0, 0] - g[:, -2, -2])[:, None]
    diff = a - b
    model = columns + [g.shape[1] - 2]
    beta = np.linalg.solve(g[:, model][:, :, model], g[:, model, -1, None])[:, :, 0]
    composition = (diff[:, columns] * beta[:, :-1]).sum(axis=1)
    structure = beta[:, -1]
    np.testing.assert_allclose(composition + structure, diff[:, -1], atol=1e-9, rtol=0)
    return dict(gap=estimate(diff[:, -1]), composition=estimate(composition),
                structure=estimate(structure)), structure


def run(s, draws, hours, years, tenure=None):
    np.testing.assert_equal(len(hours), len(s.w))
    require(np.isfinite(s.w).all() and (s.w > 0).all() and (s.income > 0).all(), "Weights or income")
    common = np.isfinite(years) & (hours >= 0) & (hours <= 168)
    if tenure is not None:
        common &= np.isfinite(tenure)
    base = list(range(s.X.shape[1]))
    h = len(base)
    specs = {"industry": base, "hours": base + [h, h+1],
             "experience": [i for i in base if s.blocks[i] != "age"] + [h, h+1, h+2, h+3]}
    exp = (years - 20) / 10
    controls = [(hours - 40) / 10, (hours == 0), exp, exp**2]
    if tenure is not None:
        controls += [tenure / 10, (tenure / 10)**2]
        specs["tenure"] = specs["experience"] + [h+4, h+5]
    z = np.column_stack([s.X, *controls, s.a, np.log(s.income)])
    require(np.isfinite(z[common]).all(), "Missing covariates")
    g = moments(z[common], s.w[common], s.psu[common], draws)
    # Add excluded rows only to the unrestricted reference. Missing extra
    # controls never enter its normal equations.
    used, psu = np.unique(s.psu[~common], return_inverse=True)
    full = g + moments(np.nan_to_num(z[~common]), s.w[~common], psu, draws[:, used])
    reference, prev = pooled(full, base)
    rows = {}
    for name, cols in specs.items():
        row, residual = pooled(g, cols)
        row["delta"] = estimate(residual - prev)
        rows[name] = row
        prev = residual

    # Independently check the last fit against person-level weighted least squares.
    keep = list(specs.values())[-1] + [z.shape[1] - 2]
    scaled = z[common] * np.sqrt(s.w[common, None])
    beta, _, rank, _ = np.linalg.lstsq(scaled[:, keep], scaled[:, -1], rcond=None)
    require(rank == len(keep), "Rank-deficient sensitivity fit")
    np.testing.assert_allclose(prev[0], beta[-1], atol=1e-8, rtol=0)

    def counts(mask):
        return dict(a=int((s.a & mask).sum()), b=int((~s.a & mask).sum()))
    return dict(full=counts(True), common=counts(common), reference=reference, rows=rows)


def results(years):
    if 2025 not in years:
        return
    for survey in ("epen", "enaho"):
        source = load(survey)
        multipliers = draws(survey)
        for contrast in (CONTRASTS if survey == "epen" else ("salaried",)):
            s = sample(source, contrast, "sector")
            block = run(s, multipliers, s.hours, s.years, s.tenure)
            key = "2025", "00", survey, contrast
            for base in ("full", "common"):
                for side, n in block[base].items():
                    yield *key, base+"."+side, n, None, None, n, None, None, None, 0
            for spec, stats in [("reference", block["reference"]), *block["rows"].items()]:
                for name, row in stats.items():
                    yield (*key, spec+"."+name, REPS, None, None, row["value"],
                           row["se"], row["lo"], row["hi"], 0)
