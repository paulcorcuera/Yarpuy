"""Ingreso de asalariados según la jornada efectiva de su ocupación principal."""
import numpy as np
import pandas as pd
from common import ENAHO, require
from enaho_profiles import value

HOURS = (20, 24, 30, 36, 40, 44, 48, 60)


def results(years):
    for year in years:
        fields = "peso ocu500 area p507 ocupinf p524a1 p524a2 p523 i513t".split()
        d = pd.read_csv(ENAHO / f"personas_{year}.csv", usecols=fields, float_precision="round_trip")
        # La serie por horas utiliza la condición de actividad publicada por el INEI.
        multiplier = d.p523.map({1: 260/12, 2: 52/12, 3: 2, 4: 1})
        observed = d.p524a2.ne(1) & ~d.p524a1.isin((99999, 999999, 9999999))
        wages = d.p524a1.where(observed) * multiplier
        paid = d.ocu500.eq(1) & d.p507.isin([3, 4, 6]) & wages.notna()
        for area, mask in (("total", paid), ("urban", paid & d.area.eq(0))):
            for h in HOURS:
                for name, code in (("regular", 2), ("unregistered", 1)):
                    chosen = mask & d.i513t.eq(h) & d.ocupinf.eq(code)
                    y, w = wages[chosen].to_numpy(), d.peso[chosen].to_numpy()
                    den = w.sum()
                    require(len(w) >= 30 and den**2 >= 20*(w**2).sum(), f"Grupo pequeño {area}, {h}, {name}")
                    order = y.argsort(kind="stable")
                    median = y[order[np.searchsorted(np.cumsum(w[order]), den/2)]]
                    key = year, "00", area, name + "." + str(h)
                    yield value(key, "mean", (w*y).sum()/den, len(w), (w*y).sum(), den)
                    yield value(key, "median", median)
                    yield value(key, "workers", den)
