"""Negocios de titulares independientes de ENAHO.04, actividad principal."""
import os
from pathlib import Path

import numpy as np
import pandas as pd

from common import ENAHO, KEY, require, save
from design import Design

DEFAULT = Path(os.environ["PERU_DATABASES"]) / "ENAHO" if os.getenv("PERU_DATABASES") else ENAHO.parents[1] / "data/raw"
RAW = Path(os.getenv("YARPUY_ENAHO04") or os.getenv("ENAHO_RAW") or DEFAULT)
FIELDS = "mes activida e1 e8a e8b e8c e13a e13b e13c e14t e17t e20t e25st4 e25t1 e25t2 e25t3".split()
SALES = ("e14t", "e17t", "e20t")
PERCENTILES = (5, 10, 25, 50, 75, 90, 95)


def survey(year):
    """Conservar todas las UPM al enlazar la actividad principal con el padrón laboral."""
    folder = RAW / f"raw_{year}"
    path = (folder if folder.is_dir() else RAW / str(year)) / f"enaho04-{year}-1-preg-1-a-13.dta"
    module = pd.read_stata(path, columns=KEY + FIELDS, convert_categoricals=False)
    module[FIELDS] = module[FIELDS].apply(pd.to_numeric)
    module = module[module.activida == 1].rename(columns={"mes": "interview"})
    require(set(module.interview) == set(range(1, 13)), f"{year}: cobertura mensual incompleta")
    fields = "anio edad mes area resident ocupado independiente p507 p530a ingreso peso fac500a he_estrato he_upm"
    roster = pd.read_csv(ENAHO / f"personas_{year}.csv", usecols=KEY + fields.split(),
                         dtype=dict.fromkeys(KEY, str), float_precision="round_trip")
    d = roster.merge(module, on=KEY, how="left", validate="one_to_one")
    linked = d.activida.notna()
    owner = linked & d.independiente.eq(1) & d.ocupado.eq(1)
    require(d.anio.eq(year).all() and d.area.isin((0, 1)).all() and d.peso.gt(0).all()
            and d.mes[linked].eq(d.interview[linked]).all() and d.edad[owner].ge(14).all()
            and d.resident[owner].eq(1).all() and d.p507[owner].isin((1, 2)).all()
            and np.allclose(d.peso[owner], d.fac500a[owner], rtol=1e-7, atol=1e-7),
            f"{year}: revisar padrón, identificación o ponderador")
    # Cada rama puede aportar ventas. No convertir la ausencia de todas las respuestas en cero.
    observed = d[list(SALES)].mask(d[list(SALES)].eq(999999))
    d["sales"] = observed.sum(axis=1, min_count=1)
    complete = observed.ge(0).any(axis=1)
    for name, column in zip(("e13a", "e13b", "e13c"), SALES):
        complete &= ~d[name].gt(0) | observed[column].notna()
    d["profit"] = d.e25t3
    # Aplicar la misma regla de validez que el padrón ENAHO-Peru. Conservar ceros observados.
    d["cash"] = d.p530a.where(d.p530a.abs().lt(99999))
    # E8A incluye un titular. E8C omite a ese titular en las bases de este período.
    d["unpaid"] = d.e8a - d.e8b - 1
    d["paid"] = d.e8b
    d["withUnpaid"] = d.unpaid.gt(0)
    keep = (owner & d.e1.isin((1, 2, 3)) & complete & d.profit.abs().lt(9999999)
            & d.e8a.between(1, 9998) & d.paid.between(0, 9998)
            & d.unpaid.ge(0) & d.unpaid.eq(d.e8c))
    require((d.e25st4 - d.e25t1 - d.e25t2)[keep].eq(d.profit[keep]).all()
            and np.allclose(d.cash[keep], d.ingreso[keep], equal_nan=True)
            and d.sales[keep].ge(0).all() and keep.sum() > 0.85 * owner.sum(),
            f"{year}: revisar ventas, hoja de control o enlace")
    return d, keep


def mean(design, indices, base, values):
    """Razón de totales con linealización, sin acotar los montos como porcentajes."""
    w = design.weights[indices]
    num = np.dot(w, values)
    mean_value = num / base.people
    by_psu = np.bincount(design.psu[indices], weights=w * (values - mean_value),
                         minlength=len(design.stratum)) / base.people
    center = np.bincount(design.stratum, weights=by_psu) / design.sizes
    squares = np.bincount(design.stratum, weights=(by_psu - center[design.stratum]) ** 2)
    se = np.sqrt(squares @ design.factor)
    radius = 1.959963984540054 * se
    flag = base.n < 100 or base.psus < 30 or se <= 0 or se > 0.15 * abs(mean_value)
    return base.n, num, base.people, mean_value, se, mean_value-radius, mean_value+radius, int(flag)


def quantiles(design, indices, base, values, metric):
    """Primer valor que alcanza cada corte del peso acumulado, incluidos ceros y pérdidas."""
    order = np.argsort(values)
    cumulative = design.weights[indices][order].cumsum()
    for p in PERCENTILES:
        j = np.searchsorted(cumulative, base.people * p / 100)
        name = "median" + metric.title() if p == 50 else f"{metric}P{p}"
        yield name, base.n, None, base.people, values[order[j]], None, None, None, int(base.n < 100 or base.psus < 30)


def observations(d, design, selected, key, shares, metrics, prefix=""):
    indices = np.flatnonzero(selected)
    base = design.domain(indices)
    require(base.n >= 30, f"Muestra insuficiente en {key} {prefix}")
    yield *key, prefix + "people", *design.estimate(base)
    for name, event in shares.items():
        numerator = design.domain(np.flatnonzero(selected & event))
        yield *key, prefix + name, *design.estimate(numerator, base)
    for metric in metrics:
        values = d[metric].to_numpy(dtype=float)[indices]
        yield *key, prefix + metric, *mean(design, indices, base, values)
        if metric in ("sales", "profit", "cash"):
            for name, *stats in quantiles(design, indices, base, values, metric):
                yield *key, prefix + name, *stats


def results(years):
    for year in years:
        if year == 2020:  # No hay entrevistas del módulo entre abril y agosto.
            continue
        d, keep = survey(year)
        design = Design(d)
        shares = {"withUnpaid": d.withUnpaid, "zeroSales": d.sales.eq(0),
                  "zeroProfit": d.profit.eq(0), "negativeProfit": d.profit.lt(0),
                  "nonpositiveProfit": d.profit.le(0)}
        common_shares = {"nonpositiveProfit": shares["nonpositiveProfit"]}
        for area, mask in [("total", keep), ("urban", keep & d.area.eq(0)), ("rural", keep & d.area.eq(1))]:
            for group, selected in [("all", mask), ("registered", mask & d.e1.isin((1, 2))),
                                    ("unregistered", mask & d.e1.eq(3))]:
                key = year, "00", area, group
                yield from observations(d, design, selected, key, shares, ("sales", "profit", "paid", "unpaid"))
                # Recalcular los tres montos sobre los mismos titulares con P530A válida.
                yield from observations(d, design, selected & d.cash.notna(), key, common_shares,
                                        ("sales", "profit", "cash"), "common.")


if __name__ == "__main__":
    save("businesses", results(range(2013, 2026)))
