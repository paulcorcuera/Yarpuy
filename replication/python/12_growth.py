"""Percentiles de ingresos monetarios de todos los empleos, residentes de 25 a 65 años."""
import importlib
import math
import numpy as np
import pandas as pd
from common import ENAHO, require

SHORT_FORM = ("2020", "2021")


def employment(year):
    short = str(year) in SHORT_FORM
    fields = "edad ocupado peso p507 p514 p517 p523 p524a1 p530a p538a1 p541a"
    if short:
        fields += " tipocuestionario p538a_1 p538a_3"
    people = pd.read_csv(ENAHO / f"personas_{year}.csv", usecols=fields.split(),
                         float_precision="round_trip")
    d = people[people.edad.between(25, 65) & people.ocupado.eq(1)].copy()
    # Se exige información sobre los componentes de ingreso que correspondan.
    fields = ["p524a1", "p530a", "p538a1", "p541a"] + (["p538a_1"] if short else [])
    d[fields] = d[fields].astype(float).replace([99999, 999999, 9999999], np.nan)
    wage = d.p524a1 * d.p523.map({1: 260, 2: 52, 3: 24, 4: 12}) / 12
    main = np.select([d.p507.isin([3, 4, 6]), d.p507.isin([1, 2]), d.p507.eq(5)],
                     [wage, d.p530a, 0], default=np.nan)
    second = np.select([d.p514.eq(2), d.p517.isin([3, 4, 6]), d.p517.isin([1, 2]), d.p517.eq(5)],
                       [0, d.p538a1, d.p541a, 0], default=np.nan)
    require(d.p514.isin([1, 2]).all(), f"{year}: invalid secondary job indicator")
    weights = d.peso.to_numpy(float)
    if short:
        # ENAHO 2020 p. 264 and 2021 p. 232. Cash only, preceding month.
        # P538A_2 is in kind. P538A_3=1 identifies "don't know".
        use = (d.tipocuestionario.eq(1) & d.p514.eq(1) & d.p517.isin([1, 2, 3, 4, 6])
               & d.p538a_3.eq(0) & d.p538a_1.notna())
        require(use.any() and np.isnan(second[use]).all(), f"{year}: secondary cash coverage")
        second = np.where(use, d.p538a_1, second)
    return main + second, weights


def estimate(income, weights):
    require(np.isfinite(weights).all() and (weights > 0).all(), "Employment weights")
    valid = income > 0
    order = income[valid].argsort(kind="stable")
    y, w = income[valid][order], weights[valid][order]
    total = math.fsum(w)
    cumulative = np.cumsum(w)
    nominal = []
    for p in (.1, .5, .9):
        # En una frontera exacta, usar el punto medio.
        target = p * total
        i = np.searchsorted(cumulative, target)
        q = y[i]
        if abs(cumulative[i] - target) < 1e-12 * total and i+1 < len(y):
            q = (q + y[i+1]) / 2
        require(w[y < q].sum() <= target + 1e-6 and w[y <= q].sum() >= target - 1e-6,
              "Quantile outside empirical CDF")
        nominal.append(float(q))
    return nominal, len(y), total


def results(years):
    calendar = importlib.import_module("01_prices").calendar()
    base = calendar[calendar.mes_ref == 791].iloc[0]
    for year in years:
        income, weights = employment(year)
        quantiles, n, total = estimate(income, weights)
        for kind, mask in (("zero", income == 0), ("negative", income < 0), ("missing", np.isnan(income))):
            count = int(mask.sum())
            yield year, "00", "total", "excluded", kind, count, None, None, count, None, None, None, 0
        months = calendar[calendar.year == year]
        lima = months.lima.mean()
        factors = {"nominal": 1., "lima": base.lima/lima,
                   "raw": 100/(float(np.float32(months.lima_archivo.mean())) if year < 2025 else lima)}
        if year >= 2012:
            factors["national"] = base.national/months.national.mean()
        for index, factor in factors.items():
            for key, level in zip(("p10", "p50", "p90"), quantiles):
                yield year, "00", "total", index, key, n, None, total, level*factor, None, None, None, 0
