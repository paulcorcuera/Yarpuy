"""Piura. Asalariados informales en el año inicial, con su factor transversal.

El ejercicio original usó la edición del panel ENAHO que termina en 2024.
En EPEN incluyó visitas de destino sin factor de expansión propio. Se leen
esas dos fuentes que conserva la descarga, además de las bases intermedias.
"""
import os
from pathlib import Path

import numpy as np
import pandas as pd

from common import ENAHO, EPEN, KEY, require


def raw(path, fields):
    with pd.read_stata(path, iterator=True) as reader:
        names = {k.lower(): k for k in reader.variable_labels()}
    data = pd.read_stata(path, columns=[names[k] for k in fields], convert_categoricals=False)
    data.columns = data.columns.str.lower()
    return data


def epen():
    keys = ["llave_panel", "mes"]
    fields = [*keys, "c301_anio", "c301_mes", "c301_dia", "ocup300", "c310", "informal_p"]
    origin = pd.read_csv(EPEN / "entrevistas_2024.csv", dtype={"llave_panel": str},
                         usecols=fields + ["sexo", "edad", "peso", "departamento", "conglomerado"],
                         float_precision="round_trip")
    origin = origin[(origin.departamento == 20) & (origin.ocup300 == 1)
                    & origin.c310.isin([3, 6, 7]) & (origin.informal_p == 1)].copy()
    folder = EPEN.parents[1] / "data/raw/2025"
    paths = list(folder.glob("*.dta"))
    require(len(paths) == 1, f"Conservar el original EPEN de {folder}")
    end = raw(paths[0], fields + ["resident", "c207", "c208"])
    end = end.drop_duplicates(keys, keep=False)
    end = end[end.resident.eq(1)].copy()
    end["mes"] = pd.to_numeric(end.mes)
    for wave in (origin, end):
        wave["birth"] = pd.to_datetime(dict(year=wave.c301_anio, month=wave.c301_mes,
                                             day=wave.c301_dia), errors="coerce")
    links = origin.merge(end, on=keys, suffixes=("_o", ""), validate="1:1")
    birth = links.birth_o.eq(links.birth) | links.birth_o.isna() | links.birth.isna()
    links = links[birth & links.sexo.eq(links.c207) & (links.c208-links.edad).between(0, 1)].copy()
    require(len(links) == 799 and links.llave_panel.nunique() == 660, "Revisar visitas de Piura")
    work = links.ocup300.eq(1)
    wage = work & links.c310.isin([3, 6, 7])
    independent = work & links.c310.isin([1, 2])
    links["destination"] = np.select(
        [(wage | independent) & links.informal_p.eq(2), wage & links.informal_p.eq(1),
         independent & links.informal_p.eq(1), work & links.c310.isin([4, 5, 9, 10]),
         links.ocup300.isin([2, 3]), links.ocup300.eq(4)], [1, 2, 3, 5, 6, 7], default=0)
    return links[["peso", "destination", "conglomerado"]]


def enaho():
    folder = Path(os.getenv("ENAHO_PANEL", ENAHO.parents[1] / "data/raw/panel"))
    paths = [p for p in folder.rglob("*.dta") if p.name.lower() == "enaho01-2020-2024-200-panel.dta"]
    require(len(paths) == 1, f"Conservar la edición ENAHO 2020–2024 en {folder}")
    fields = [f"{k}_{i}" for i in (22, 23, 24) for k in KEY]
    roster = raw(paths[0], fields + ["perpanel2223", "perpanel2324"])
    waves = {}
    for year in range(2022, 2025):
        fields = KEY + "departamento dominio peso sexo edad ocu500 ocupinf p507".split()
        waves[year] = pd.read_csv(ENAHO / f"personas_{year}.csv", usecols=fields,
                                  dtype={k: "int64" for k in KEY}, float_precision="round_trip")
    for year in (2022, 2023):
        t = year % 100
        rename = {f"{k}_{i}": k+suffix for i, suffix in [(t, "_o"), (t+1, "")] for k in KEY}
        links = roster.loc[roster[f"perpanel{t}{t+1}"] == 1, list(rename)].rename(columns=rename)
        links = links.apply(pd.to_numeric, errors="coerce")
        links = links[links.gt(0).all(axis=1)].astype("int64")
        origin = waves[year]
        origin = origin[(origin.departamento == 20) & (origin.ocu500 == 1)
                        & origin.p507.isin([3, 4, 6]) & (origin.ocupinf == 1)]
        links = links.merge(origin.add_suffix("_o"), on=[k+"_o" for k in KEY], validate="1:1")
        d = links.merge(waves[year+1], on=KEY, validate="1:1")
        d = d[d.sexo_o.eq(d.sexo) & (d.edad-d.edad_o).between(0, 2)].copy()
        work = d.ocu500.eq(1)
        wage = work & d.p507.isin([3, 4, 6])
        independent = work & d.p507.isin([1, 2])
        d["destination"] = np.select([
            wage & d.ocupinf.eq(2), wage & d.ocupinf.eq(1),
            independent & d.ocupinf.eq(2), independent & d.ocupinf.eq(1),
            work & d.p507.eq(5), d.ocu500.eq(2), d.ocu500.isin([3, 4])],
            [1, 2, 3, 4, 5, 7, 8], default=6)
        yield d[["peso_o", "destination", "dominio_o", "conglome_o"]].rename(columns={"peso_o": "peso"})


def rates(tag, d, codes, units):
    w = d.peso.to_numpy(float)
    require(len(d) >= 100 and len(d[units].drop_duplicates()) >= 30 and w.sum()**2 >= 50*(w@w)
            and d.destination.isin(codes).all(), "Muestra insuficiente en Piura")
    for code in codes:
        hit = d.destination.eq(code).to_numpy()
        num = w[hit].sum()
        yield ("2025", "20", "total", tag, f"d{code}", int(hit.sum()), num, w.sum(),
               100*num/w.sum(), None, None, None, int(hit.sum() < 20))


def results(years):
    # La ficha completa se publica con la última ola del año 2025.
    if 2025 not in years:
        return
    yield from rates("epen", epen(), [1, 2, 3, 5, 6, 7, 0], ["conglomerado"])
    first, second = enaho()
    for tag, d in (("enaho", second), ("pooled", pd.concat([first, second]))):
        yield from rates(tag, d, range(1, 9), ["dominio_o", "conglome_o"])
