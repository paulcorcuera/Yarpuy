"""Panel ficticio para contrastar estimaciones de empresas y personas sin datos privados."""
from pathlib import Path
import sys

import numpy as np
import pandas as pd


def make(path, workers=4800, firms=360):
    path.mkdir(exist_ok=True, parents=True)
    rng = np.random.default_rng(117)
    i = np.arange(workers)
    ages = np.array(["20 a 24", "25 a 29", "30 a 34", "35 a 39", "40 a 44", "45 a 49",
                     "50 a 59", "60 a 64"])
    school = np.array(["EDUCACIÓN SECUNDARIA COMPLETA", "TITULADO", "NO DETERMINADO"])
    ability = rng.normal(0, .4, workers)
    premium = rng.normal(0, .2, firms)
    start_age = rng.integers(8, size=workers)
    offset = rng.integers(5, size=workers)
    for year in range(2020, 2026):
        j = rng.integers(firms, size=workers)
        wages = np.round(np.exp(7 + ability + premium[j] + rng.normal(0, .1, workers)), 2)
        month = pd.DataFrame({
            "uuid_trabajador": np.char.zfill(i.astype(str), 6), "uuid_empresa": j.astype(str),
            "sexo": np.where(i < 20, "NO DETERMINADO", np.where(i % 2, "HOMBRE", "MUJER")),
            "rango_edad": ages[np.minimum(start_age + (year - 2020 + offset) // 5, 7)],
            "nivel_educativo": school[i % 3],
            "sector_economico": np.where(j % 3 == 0, "HOTELES Y RESTAURANTES", "ENSEÑANZA"),
            "elegible": 1, "remuneracion": wages, "mes": 100 * year + 2,
        })
        selected = month[["uuid_trabajador", "uuid_empresa"]].copy()
        selected["anio"] = year
        selected["febrero"] = wages
        selected["primero_anual"] = 1
        selected.to_csv(path / f"febrero_{year}.csv", index=False)
        selected.to_stata(path / f"febrero_{year}.dta", write_index=False, version=118)
        for m in range(1, 13):
            month["mes"] = year * 100 + m
            jobs = month
            if year == 2021 and m == 2:
                # Un par repetido cuenta dos veces en el padrón y nunca en el panel.
                duplicate = month.iloc[[0, 0]].assign(
                    uuid_trabajador="999999", uuid_empresa="999", elegible=0, remuneracion=150)
                jobs = pd.concat([month, duplicate], ignore_index=True)
            jobs.to_csv(path / f"puestos_{year}{m:02}.csv", index=False)
            jobs.to_stata(path / f"puestos_{year}{m:02}.dta", write_index=False, version=118)


if __name__ == "__main__":
    make(Path(sys.argv[1]))
