"""Nivel de empleo en la PEA y entre ocupados formales e informales."""
import numpy as np
from common import require
from epen_design import read, regions, Survey


def results(years):
    for year in years:
        if year not in range(2022, 2025):
            continue
        df = read(year, "subempleo imr whorat c333 c334")
        design = Survey(df)
        level = df.subempleo.to_numpy()
        employed = df.ocup300.eq(1).to_numpy()
        active = df.ocup300.isin([1, 2]).to_numpy()
        require(np.array_equal(np.isfinite(level), active)
                and np.array_equal(np.isin(level, [1, 2, 3]), employed)
                and np.array_equal(level == 4, df.ocup300.eq(2))
                and df.loc[active, "imr"].gt(0).all()
                and df.loc[employed, "informal_p"].isin([1, 2]).all(),
                f"{year} requiere el anexo de subempleo e IMR de INEI")
        require((df.whorat.lt(35) & df.c333.eq(1) & df.c334.eq(1))[level == 1].all(),
                f"{year} horas, deseo y disponibilidad")
        domains = {"pea": active, "formal": employed & df.informal_p.eq(2).to_numpy(),
                   "informal": employed & df.informal_p.eq(1).to_numpy()}
        measures = {"under": np.isin(level, [1, 2]), "hours": level == 1,
                    "income": level == 2, "adequate": level == 3, "unemployed": level == 4}
        for code, area, rows in regions(df):
            for group, eligible in domains.items():
                for name, values in measures.items():
                    if name == "unemployed" and group != "pea":
                        continue
                    stats = design.estimate(rows, values, eligible)
                    require(stats[3] is not None, f"{year} {code} {area} {group} sin muestra")
                    flag = int(stats[-1] or stats[1] == 0)
                    yield year, code, area, group, name, *stats[:-1], flag
