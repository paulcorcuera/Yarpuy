"""Enlaces anuales privados para el estudio de eventos. Se pide el año de destino."""
import csv
from importlib import import_module
import os
import subprocess

import numpy as np
import pandas as pd

from common import ENAHO, EPEN, HEADER, KEY, ROOT, WORK, require

read = import_module("06_mobility").read
COMMON = "anio_o anio_d mes_o mes_d estado_o estado_d".split()
VISIT = "formal mes_ref ingreso".split()
FIELDS = "peso he_upm estado_o estado_d".split() + [f"{k}_{s}" for k in VISIT for s in "od"]


def enaho(year):
    # Los identificadores de origen y de destino pueden diferir.
    keys = [f"{k}_{s}" for k in KEY for s in "od"]
    d = read(ENAHO / f"panel_{year}_{year+1}.csv", keys + COMMON + FIELDS)
    require(d[keys].notna().all().all(), f"Llave incompleta ENAHO {year}")
    d["psu"] = d.conglome_o.astype("int64").astype(str)
    for s in "od":
        parts = d[[f"{k}_{s}" for k in KEY]].astype("int64").astype(str)
        d[f"id_{s}"] = parts.iloc[:, 0].str.cat(parts.iloc[:, 1:], sep="-")
    return d


def epen(year):
    keys = ["llave_panel", "trimestre"]
    d = read(EPEN / f"panel_{year}_{year+1}.csv", keys + COMMON + ["peso_o"])
    require(d.mes_o.eq(d.mes_d).all() and d[keys].notna().all().all(), f"Panel EPEN {year}")
    d.rename(columns={"peso_o": "peso"}, inplace=True)
    d["id_o"] = d["id_d"] = d.llave_panel + "-" + d.trimestre.astype(str)
    for s, y in (("o", year), ("d", year+1)):
        fields = keys + ["mes", "estado"] + VISIT
        if s == "o":
            fields += ["he_upm", "conglomerado"]
        # El código original conserva ceros iniciales. he_upm se enumera por año.
        visit = pd.read_csv(EPEN / f"entrevistas_{y}.csv", usecols=fields,
                            dtype={"llave_panel": str, "conglomerado": str}, float_precision="round_trip")
        if s == "o":
            visit = visit.sort_values("mes", kind="stable").drop_duplicates("llave_panel")
            visit = visit.rename(columns={"conglomerado": "psu"})
        visit = visit.rename(columns={k: f"{k}_{s}" for k in VISIT})
        d = d.merge(visit, how="left", on=keys, validate="1:1")
        require(d.pop("mes").eq(d[f"mes_{s}"]).all() and
                d.pop("estado").fillna(0).eq(d[f"estado_{s}"].fillna(0)).all(),
                f"Entrevistas EPEN {y} incompatibles")
    return d


def prepare(years):
    # Las olas externas requieren los enlaces vecinos del período seleccionado.
    folder = WORK / "workerEvents"
    folder.mkdir(parents=True, exist_ok=True)
    for end in range(max(2008, min(years)-2), min(2025, max(years)+2)+1):
        year = end - 1
        for survey in (enaho, epen):
            if survey is epen and year < 2022:
                continue
            d = survey(year)
            name = f"{survey.__name__}_{year}"
            require(d.peso.gt(0).all() and np.isfinite(d.peso).all()
                    and d.he_upm.notna().all() and d.psu.notna().all(),
                    f"Peso o conglomerado inválido en {name}")
            for s, y in (("o", year), ("d", end)):
                key = d[f"id_{s}"]
                require(key.notna().all() and key.is_unique and d[f"anio_{s}"].eq(y).all()
                        and d[f"mes_ref_{s}"].eq((y-1960)*12 + d[f"mes_{s}"] - 2).all(),
                        f"Visita {s} inválida en {name}")
            d.sort_values("id_o").to_csv(folder / f"{name}.csv", columns=["id_o", "id_d", "psu", *FIELDS],
                                         index=False, float_format="%.17g")


def results(years):
    prepare(years)
    subprocess.run([os.environ.get("YARPUY_RSCRIPT", "Rscript"), "--vanilla",
                    ROOT / "r/worker_events.R", WORK, str(min(years)), str(max(years))],
                   cwd=ROOT.parent, check=True)
    with (WORK / "workerEvents/results.csv").open(encoding="utf-8", newline="") as stream:
        rows = csv.reader(stream)
        require(next(rows, None) == HEADER.split(","), "Cabecera inválida en workerEvents")
        yield from rows
