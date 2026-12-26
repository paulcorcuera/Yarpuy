"""Muestras y criterios de publicación de perfiles, remuneraciones y jornada."""
from types import SimpleNamespace

import numpy as np
import pandas as pd

from common import CODES, ENAHO, KEY, WORK, require
from design import Design

PROFILES = ("age", "female", "male", "married", "secondary", "higher")
GROUPS = ("formal", "informal", "independent")
STATES = GROUPS + ("family", "unemployed", "inactive", "other")
SCALES = ("nominal", "national", "lima", "rmv")


def annual(year, prices=True, income_loader=None):
    fields = ("mes_ref mes peso he_estrato he_upm estado status area departamento sexo edad "
              "p209 nivel division ingreso libre horas_pri p517 i518").split()
    keys = KEY if income_loader else []
    d = pd.read_csv(ENAHO / f"personas_{year}.csv", usecols=fields + keys,
                    dtype=dict.fromkeys(keys, str), float_precision="round_trip")
    require(d.peso.gt(0).all() and (year < 2013 or d.sexo.isin([1, 2]).all())
            and d.mes_ref.eq((year-1960)*12 + d.mes - 2).all(), f"ENAHO {year}")
    if income_loader:
        d["ingreso"] = income_loader(year, d)
        d.drop(columns=keys, inplace=True)
    design = Design(d) if year >= 2013 else None
    if prices:
        ref = pd.read_csv(WORK / "calendar.csv", index_col="mes_ref", float_precision="round_trip")
        rates = ref.loc[d.mes_ref].reset_index(drop=True)
        d["nominal"] = d.ingreso
        d["lima"] = d.ingreso * rates.factor_lima
        d["national"] = d.ingreso * rates.factor_national
        d["rmv"] = d.ingreso / rates.rmv
        require(rates.factor_lima.gt(0).all() and rates.rmv.gt(0).all()
                and (year < 2013 or rates.factor_national.gt(0).all()), f"Precios {year}")
    d["age"] = d.edad
    d["female"] = 100. * d.sexo.eq(2)
    d["male"] = 100. - d.female
    d["married"] = (100. * d.p209.eq(2)).where(d.p209.notna())
    edu = d.nivel.between(1, 11)
    d["secondary"] = (100. * d.nivel.ge(6)).where(edu)
    d["higher"] = (100. * d.nivel.isin([8, 10, 11])).where(edu)
    return SimpleNamespace(design=design, **{k: d[k].to_numpy(float) for k in d})


def domains(d, mask, rural=False):
    for code in CODES:
        region = np.flatnonzero(mask if code == "00" else mask & (d.departamento == int(code)))
        yield code, "total", region
        yield code, "urban", region[d.area[region] == 0]
        if rural:
            ix = region[d.area[region] == 1]
            if len(ix):
                yield code, "rural", ix


def value(key, name, estimate, n=None, num=None, den=None, flag=0):
    return (*key, name, n, num, den, estimate, None, None, None, flag)


class Sample:
    """La varianza incluye las UPM fuera del dominio, con residuo cero."""
    def __init__(self, d, ix):
        self.d, self.ix, self.n = d, ix, len(ix)
        self.w = d.peso[ix]
        self.total = self.w.sum()
        self.k = len(np.unique(d.he_upm[ix]))
        self.ok = self.n >= 30 and self.k >= 10 and self.total**2 >= 20 * (self.w**2).sum()
        if self.ok and d.design is not None:
            self.unit, self.order = np.unique(d.design.psu[ix], return_inverse=True)
            self.strata = d.design.stratum[self.unit]

    def mean(self, key, name, y, percent=False):
        if not self.ok:
            return value(key, name, None, self.n, flag=1)
        y = np.asarray(y, dtype=float)
        num = (self.w * y).sum()
        estimate = num / self.total
        if self.d.design is None:
            return value(key, name, estimate, self.n, num, self.total)
        # Suma de cuadrados entre conglomerados, corregida por m/(m-1).
        m = self.d.design.sizes
        residual = self.w * (y - estimate) / self.total
        by_psu = np.bincount(self.order, weights=residual)
        sums = np.bincount(self.strata, weights=by_psu, minlength=len(m))
        squares = np.bincount(self.strata, weights=by_psu**2, minlength=len(m))
        se = max(0, ((m * squares - sums**2) / (m - 1)).sum())**.5
        flag = self.n < 100 or self.k < 30 or estimate <= 0 or se <= 0 or se > .15 * estimate
        lo, hi = max(0, estimate - 1.959963984540054 * se), estimate + 1.959963984540054 * se
        return (*key, name, self.n, num, self.total, estimate, se, lo, min(100, hi) if percent else hi, int(flag))

    def count(self, key, name):
        return value(key, name, self.total if self.ok else None, self.n, flag=int(not self.ok))

    def median(self, y):
        seq = np.argsort(y, kind="stable")
        return y[seq[np.searchsorted(np.cumsum(self.w[seq]), self.total * .5)]]


def profile(d, key, sample):
    yield sample.count(key, "workers")
    if sample.ok:
        for name in PROFILES:
            y = getattr(d, name)
            ix = sample.ix[np.isfinite(y[sample.ix])]
            sub = sample if len(ix) == sample.n else Sample(d, ix)
            yield sub.mean(key, name, y[ix], name != "age")
