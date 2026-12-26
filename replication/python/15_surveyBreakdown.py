"""Comparación de asalariados y servicios, sobre márgenes demográficos comunes."""
import numpy as np
import pandas as pd
from common import ENAHO, EPEN, require
from design import Design
from enaho_profiles import value


def surveys(year, source):
    enaho = source == "ENAHO"
    path = ENAHO / f"personas_{year}.csv" if enaho else EPEN / f"entrevistas_{year}.csv"
    columns = "edad sexo area peso he_estrato he_upm".split()
    extra = "division estado p507 p510" if enaho else "c309_cod ocup300 c310 c311 informal_p"
    d = pd.read_csv(path, usecols=columns + extra.split(), float_precision="round_trip")
    design = Design(d)
    if enaho:
        div = d.division
        status = d.estado
        ordinary = d.p507.isin([3, 4])
        private, public, home = d.p510.isin([5, 6]), d.p510.isin([1, 2, 3]), d.p507.eq(6)
    else:
        div = d.c309_cod // 100
        status = 3 - d.informal_p.where(d.ocup300.eq(1) & d.c310.isin([3, 6, 7]))
        ordinary = d.c310.eq(3)
        private, public, home = d.c311.isin([4, 5]), d.c311.isin([1, 2, 3]), d.c310.eq(6)
    require((private.astype(int)+public+home)[status.isin([1, 2])].eq(1).all(), "Empleador no asignado")
    age = np.digitize(d.edad, [25, 35, 45, 55])
    groups = (d.sexo - 1)*10 + 5*d.area.eq(int(not enaho)) + age
    cells = pd.DataFrame(dict(persons=d.peso, employees=d.peso*status.eq(2), n=1)).groupby(groups).sum()
    require(len(cells) == 20 and cells.n.min() >= 100, "Soporte de la estandarización")
    branches = {"I": div.between(55, 56), "JKL": div.between(58, 66) | div.eq(68),
                "M": div.between(69, 75), "N": div.between(77, 82), "O": div.eq(84),
                "P": div.eq(85), "Q": div.between(86, 88), "PQ": div.between(85, 88),
                "RSU": div.between(90, 96) | div.eq(99), "T": div.between(97, 98),
                "RSTU": div.between(90, 99)}
    branches["IU"] = div.between(55, 99)
    result = []
    for kind, code in (("informal", 2), ("formal", 1)):
        group = status.eq(code)
        views = {"total": (group, "IU I JKL M N O P Q " + ("RSU T" if code == 2 else "RSTU")),
                 "privado": (group & private, "IU I JKL M N P Q RSU"),
                 "publico": (group & public, "IU O " + ("PQ" if code == 2 else "P Q"))}
        if kind == "informal":
            views["hogar"] = group & home, "IU"
            ix = np.flatnonzero(group & ordinary)
            result.append((year, "00", "total", source, "employees", *design.estimate(design.domain(ix))))
        for employer, (mask, branches_used) in views.items():
            for key in branches_used.split():
                ix = np.flatnonzero(mask & branches[key])
                result.append((year, "00", "total", source+"."+kind+"."+employer, key,
                               *design.estimate(design.domain(ix))))
    return cells, result


def results(years):
    # Cada una de las veinte celdas conserva su tasa de asalariados informales.
    for year in sorted({2022, *years}):
        frames = {s: surveys(year, s) for s in ("ENAHO", "EPEN")}
        common = (frames["ENAHO"][0].persons + frames["EPEN"][0].persons) / 2
        if year == 2022:
            fixed = common.copy()
        if year not in years:
            continue
        for source, (cells, rows) in frames.items():
            rates = cells.employees / cells.persons
            key = year, "00", "total", source
            yield value(key, "common", rates.dot(common))
            yield value(key, "fixed", rates.dot(fixed))
            for row in rows:
                require(row[-1] == 0, f"Precisión insuficiente {row[:5]}")
                yield row
