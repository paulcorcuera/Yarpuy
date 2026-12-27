"""Porcentaje acumulado hasta cada umbral de S/ 100, incluidos los empates."""
from importlib import import_module

import numpy as np

from enaho_profiles import value

samples = import_module("04_earnings").samples
net_income = import_module("20_netEarnings").net_income
LIMITS = 100 * np.arange(61)


def cumulative(y, weights):
    """La base conserva los montos por encima de S/ 6 000."""
    order = np.argsort(y, kind="stable")
    stops = np.searchsorted(y[order], LIMITS, side="right")
    mass = np.r_[0., np.cumsum(weights[order])]
    return 100 * mass[stops] / mass[-1]


def results(years):
    for year in years:
        for pay, loader in (("gross", None), ("net", net_income)):
            for key, _, paid in samples([year], loader):
                if paid is None or not paid.ok:
                    continue
                for scale in ("nominal", "national", "lima"):
                    y = getattr(paid.d, scale)[paid.ix]
                    for i, point in enumerate(cumulative(y, paid.w)):
                        yield value(key, f"{pay}.{scale}.cdf.{i}", point)
