"""Ocupados de 14 años o más. El factor individual expande personas, no hogares."""
import numpy as np
import pandas as pd
from common import CODES, ENAHO, require
from design import Design


def read_annual(source, year):
    columns = ("anio edad ocupado status estado area departamento formal asalariado "
               "independiente pobre peso he_estrato he_upm").split()
    d = pd.read_csv(source / f"personas_{year}.csv", usecols=columns, float_precision="round_trip")
    employed = d.ocupado.eq(1)
    require(d.anio.eq(year).all() and d.edad.between(14, 120).all()
            and d.peso.gt(0).all() and np.isfinite(d.peso).all()
            and d.area.isin((0, 1)).all() and set(d.departamento) == set(range(1, 26))
            and not d[["he_estrato", "he_upm"]].isna().any().any()
            and employed.eq(d.status.eq(1)).all(), f"{year}: revisar el universo ENAHO")
    # Los tres grupos son excluyentes. El residual conserva
    # a los trabajadores familiares sin pago y a los demás ocupados.
    workers = d[employed]
    require(workers.formal.isin((0, 1)).all() and workers.pobre.isin((0, 1)).all()
            and workers.estado.eq(1).eq(workers.asalariado.eq(1) & workers.formal.eq(1)).all()
            and workers.estado.eq(2).eq(workers.asalariado.eq(1) & workers.formal.eq(0)).all()
            and workers.estado.eq(3).eq(workers.independiente.eq(1)).all(),
            f"{year}: revisar pobreza, formalidad y categoría ocupacional")
    return d


def results(years):
    for year in years:
        d = read_annual(ENAHO, year)
        design = Design(d)
        employed = d.ocupado.eq(1).to_numpy()
        urban = d.area.eq(0).to_numpy()
        poor = d.pobre.eq(1).to_numpy()
        groups = {
            "all": employed,
            "formal": d.formal.eq(1).to_numpy(),
            "informal": d.formal.eq(0).to_numpy(),
            "formalEmployee": d.estado.eq(1).to_numpy(),
            "informalEmployee": d.estado.eq(2).to_numpy(),
            "independent": d.estado.eq(3).to_numpy(),
            "other": ~d.estado.isin((1, 2, 3)).to_numpy(),
        }
        for c in CODES:
            region = np.flatnonzero(employed if c == "00" else employed & d.departamento.eq(int(c)).to_numpy())
            for area, idx in (("total", region), ("urban", region[urban[region]])):
                for group, include in groups.items():
                    chosen = idx[include[idx]]
                    cells = {"poor": design.domain(chosen[poor[chosen]]),
                             "nonpoor": design.domain(chosen[~poor[chosen]]),
                             "total": design.domain(chosen)}
                    if group == "all":
                        universe = cells
                    for key, cell in cells.items():
                        # Rate estima qué parte del grupo es pobre. Mix distribuye
                        # a los pobres entre grupos. Share usa a todos los ocupados.
                        bases = {"": None, "Share": universe["total"]}
                        if key != "total":
                            bases.update(Rate=cells["total"], Mix=universe[key])
                        for suffix, base in bases.items():
                            yield year, c, area, group, key + suffix, *design.estimate(cell, base)
