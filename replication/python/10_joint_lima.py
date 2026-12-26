"""El dominio ENAHO que corresponde al código 15 de la EPEN reúne Lima y Callao."""
from importlib import import_module
import numpy as np
from design import Design

history = import_module("03_history")


def results(years):
    for year in years:
        d = history.annual_sample(year)
        design = Design(d)
        measures = history.measures(d)
        measures["s_independiente"] = measures["independiente"]
        for area in ("total", "urban"):
            region = d.departamento.isin([7, 15])
            if area == "urban":
                region &= d.area.eq(0)
            for key in ("empleados", "informal_asalariado", "n_asal_formal", "n_asal_informal",
                        "n_independiente", "s_asal_formal", "s_asal_informal", "s_independiente"):
                num, den = measures[key]
                selected = np.flatnonzero(region.to_numpy() & den)
                sample = design.domain(selected)
                if num is None:
                    point = design.estimate(sample, suppress_counts=True)
                else:
                    point = design.estimate(design.domain(selected[num[selected]]), sample)
                yield year, "15", area, "all", key, *point
