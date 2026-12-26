"""Comparador de ingresos positivos. ENAHO y EPEN, 2024 y 2025."""
from importlib import import_module
from types import SimpleNamespace

import numpy as np
import pandas as pd

from common import CODES, ENAHO, require
from design import Design
import epen_design
from enaho_profiles import Sample, GROUPS, value

density = import_module("04_earnings").density


def enaho(year):
    fields = ("peso he_upm he_estrato ingreso estado departamento area status "
              "p514 p517 p538a1 p541a").split()
    d = pd.read_csv(ENAHO / f"personas_{year}.csv", usecols=fields, float_precision="round_trip")
    design = Design(d)
    work = d.status.eq(1)
    second = d.p517.between(1, 7)
    require((d.p514.eq(2) | second)[work].all(), f"Segunda ocupación ENAHO {year}")
    amounts = d[["p538a1", "p541a"]].replace([99999, 999999, 9999999], np.nan)
    # Un independiente también puede declarar una remuneración monetaria adicional.
    extra = amounts.p538a1.where(d.p538a1.notna(), 0.)
    d["main"] = d.ingreso
    d["secondary"] = np.select([~second | d.p517.eq(5), d.p517.isin([3, 4, 6]), d.p517.isin([1, 2])],
                               [0., amounts.p538a1, amounts.p541a + extra], default=np.nan)
    d["both"] = d["main"] + d["secondary"]
    return d, design, work, d.estado, d.area.eq(0), CODES


def epen(year):
    d = epen_design.read(year, "ingtotp ingtrabw i345_1 i348 d347_t d350 c328_t")
    design = Design(d)
    work = d.ocup300.eq(1)
    paid = d.c310.isin([3, 6, 7])
    category = np.select([d.c310.isin([1, 2]), paid & d.informal_p.eq(2), paid], [3, 1, 2], default=0)
    d["main"] = d.ingtotp
    d["secondary"] = d[["i345_1", "i348", "d347_t", "d350"]].fillna(0).sum(axis=1)
    # El total publicado incluye ingresos extraordinarios sin asignación a un empleo.
    d["both"] = d.ingtrabw
    require(d.c328_t.between(1, 168)[work & d.secondary.gt(0)].all(), f"Horas secundarias EPEN {year}")
    return d, design, work, pd.Series(category), d.area.eq(1), epen_design.CODES


def distribution(key, sample, y):
    hidden = value(key, "base", None, flag=1)
    if not sample.ok:
        yield hidden
        return
    cents = np.rint(y * 100).astype(np.int64)
    order = cents.argsort(kind="stable")
    x = cents[order]
    cumulative = np.r_[0., np.cumsum(sample.w[order])]
    total = cumulative[-1] = sample.total
    cuts = []
    for p in range(10, 100, 10):
        q = x[np.searchsorted(cumulative[1:], total * p / 100)]
        a, b = np.searchsorted(x, [q, q+1])
        if min(b, len(x)-a) < 5:
            yield hidden
            return
        cuts.extend([(f"p{p}_cents", int(q)), (f"p{p}_below", 100*cumulative[a]/total),
                     (f"p{p}_through", 100*cumulative[b]/total)])
    mean = sample.mean(key, "base", y)
    flag = mean[-1] or total**2 < 100 * (sample.w**2).sum()
    yield (*mean[:-1], int(flag))
    for name, stat in cuts:
        yield value(key, name, stat)
    # Ocultar extremos y avances de menos de cinco observaciones.
    previous = 0
    for k, end in enumerate(np.searchsorted(x, np.arange(61) * 10000, side="right")):
        hide = (0 < len(x)-end < 5) or (0 < end-previous < 5)
        if not hide:
            previous = end
        yield value(key, f"cdf.{k}", None if hide else 100*cumulative[end]/total, flag=int(hide))
    # Complementar la supresión cuando quedaría una sola celda desconocida.
    edges = np.r_[0, np.searchsorted(x, np.arange(1, 21) * 25000, side="right"), len(x)]
    counts = np.diff(edges)
    hide = (counts > 0) & (counts < 5)
    if hide.sum() == 1:
        hide[np.where(counts >= 5, counts, len(x)+1).argmin()] = True
    for k, share in enumerate(100 * np.diff(cumulative[edges]) / total):
        yield value(key, f"bins.{k}", None if hide[k] else share, flag=int(hide[k]))
    for k, point in enumerate(density(y, sample.w, 100)):
        yield value(key, f"density.{k}", point)


def results(years):
    for year in years:
        for source in (enaho, epen):
            d, design, work, category, urban, codes = source(year)
            raw = SimpleNamespace(peso=design.weights, he_upm=design.psu, design=design)
            for concept in ("main", "secondary", "both"):
                income = d[concept].to_numpy(float)
                paid = work.to_numpy() & (income > 0)
                for code in codes:
                    include = paid if code == "00" else paid & (d.departamento.to_numpy() == int(code))
                    for area, eligible in (("total", include), ("urban", include & urban.to_numpy()),
                                           ("rural", include & ~urban.to_numpy())):
                        here = np.flatnonzero(eligible)
                        for i, name in enumerate((*GROUPS, "all"), start=1):
                            ix = here if i == 4 else here[category.to_numpy()[here] == i]
                            key = year, code, area, ".".join((source.__name__, concept, name))
                            yield from distribution(key, Sample(raw, ix), income[ix])
