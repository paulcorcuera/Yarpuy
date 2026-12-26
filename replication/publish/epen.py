"""Adaptadores de EPEN. Solo leen estimaciones verificadas y límites cartográficos."""
import csv
import json
from pathlib import Path

import numpy as np
from common import DEPARTMENTS, REF, require
from epen_design import CODES

YEARS = ["2022", "2023", "2024", "2025"]
AREAS = ("total", "urban")
COMMON = """informal participacion ocupacion desempleo acceso cuenta asalariado independiente
s_asal_formal s_asal_informal s_independiente patron informal_asalariado informal_independiente
mujeres pension secundaria horas ingreso ingreso_nac ingreso_lima ingreso_principal
ingreso_principal_nac ingreso_principal_lima ingreso_secundario ingreso_secundario_nac
ingreso_secundario_lima""".split()
ANNUAL = """empleados informales formales n_asal_formal n_asal_informal n_independiente
n_secundaria informal_2a5 informal_51mas""".split()


def _index(rows, expected):
    if isinstance(rows, (str, Path)):
        with Path(rows).open(encoding="utf-8-sig", newline="") as stream:
            return _index(csv.DictReader(stream), expected)
    records = {}
    for row in rows:
        key = (str(row["period"]), str(row["region"]).zfill(2), row["area"], row["group"], row["metric"])
        require(key not in records, f"EPEN duplicado {key}")
        records[key] = row
    require(len(records) == expected, f"EPEN incompleta. Se esperaban {expected} filas")
    return records


def _point(row, annual=True, previous=False):
    """El cuarto elemento es la población expandida. Solo se publica para el año."""
    if row["estimate"] in ("", None):
        require(int(row["flag"]) == 1 and int(row["n"]) < 30, "EPEN sin estimación")
        return [None, None, None, None, True]
    v, lo, hi = (float(row[k]) for k in ("estimate", "lower", "upper"))
    require(lo <= v <= hi, "Revisar intervalo EPEN")
    if previous:
        # El atlas original de 2024 almacenó tasas e intervalos en precisión
        # simple. Sus límites se exportaron con ocho cifras significativas.
        if row["metric"] != "horas":
            v = float(np.float32(v))
        lo, hi = (float(f"{float(np.float32(x)):.8g}") for x in (lo, hi))
    base = row["num"] if row["den"] in ("", None) else row["den"]
    return [round(v, 8), round(lo, 8), round(hi, 8),
            round(float(base), 6) if annual else None, bool(int(row["flag"]))]


def trends(rows):
    records = _index(rows, 86700)
    result = {}
    for freq in ("annual", "quarter"):
        annual = freq == "annual"
        periods = YEARS if annual else [f"{year}Q{q}" for year in YEARS for q in range(1, 5)]
        block = result[freq] = {"periods": periods, "data": {}, "ages": {"young": {}, "adult": {}}}
        for group, section in [("all", block["data"]), *block["ages"].items()]:
            for code in CODES:
                section[code] = {}
                for area in AREAS:
                    metrics = COMMON.copy()
                    if annual:
                        metrics.extend(ANNUAL)
                        if area == "total":
                            metrics.append("peso")
                    section[code][area] = {
                        key: [_point(records[p, code, area, group, key], annual) for p in periods]
                        for key in metrics
                    }
    return result


def territories(rows):
    records = _index(rows, 86700)
    shapes = json.loads((REF / "epen_shapes.json").read_text(encoding="utf-8"))
    require(set(shapes) == set(CODES[1:]), "Faltan límites territoriales")
    regions = {}
    both = ["informal", "participacion", "ocupacion", "desempleo", "horas"]
    for code in CODES:
        name = "Lima y Callao" if code == "15" else DEPARTMENTS[int(code)]
        previous = {key: _point(records["2024", code, "total", "all", key], previous=True)
                    for key in both}
        row = regions[code] = {"name": name, "previous": previous}
        for key in both + ["cuenta", "pension", "mujeres", "ingreso", "peso"]:
            row[key] = _point(records["2025", code, "total", "all", key])
        row["urbana"] = _point(records["2025", code, "urban", "all", "informal"])
        row["counts"] = [round(float(records["2025", code, area, "all", metric]["estimate"]))
                         for area, metric in [("total", "empleados"), ("urban", "empleados"),
                                              ("urban", "informales")]]
    return {"regions": regions, "shapes": shapes}


def underemployment(rows):
    records = _index(rows, 1950)
    data = {}
    for code in CODES:
        data[code] = {}
        for area in AREAS:
            data[code][area] = {}
            for year in YEARS[:3]:
                row = data[code][area][year] = {}
                for group in ("pea", "formal", "informal"):
                    stats = row if group == "pea" else row.setdefault(group, {})
                    measures = ["under", "hours", "income", "adequate"]
                    base = "pea" if group == "pea" else "workers"
                    if group == "pea":
                        measures.append("unemployed")
                    for metric in measures:
                        r = records[year, code, area, group, metric]
                        total = round(float(r["den"]), 6)
                        require(total > 0 and stats.setdefault(base, total) == total, "Base de subempleo")
                        stats[metric] = {"people": round(float(r["num"]), 6),
                                         "rate": round(float(r["estimate"]), 8),
                                         "flag": bool(int(r["flag"]))}
                    require(abs(stats["under"]["people"] - stats["hours"]["people"]
                                - stats["income"]["people"]) < 1e-4, "Total de subempleo")
    return {"years": list(map(int, YEARS[:3])), "data": data}


def employment(rows):
    """Conserva los campos de procedencia histórica del catálogo de la web."""
    records = _index(rows, 91)
    output = {}
    periods = [*YEARS, "2026Q2"]
    for topic, source, population, fields in [
        ("employment", "01_01_participacion_ocupacion_desempleo", "residents",
         ["participation", "employment", "jobless"]),
        ("structure", "01_02_composicion_empleo", "workers14",
         ["employee", "own", "employer", "unpaid"]),
    ]:
        groups = {}
        for group in ("nacional", "urbano", "rural", "women", "men"):
            values = []
            for period in periods:
                if period in YEARS[:3] and group != "nacional":
                    values.append(None)
                    continue
                v = [float(records[period, "00", "total", group, name]["estimate"]) for name in fields]
                error = sum(v) - 100 if topic == "structure" else v[1] - v[0] * (1-v[2]/100)
                require(abs(error) < 1e-7, f"{topic} {period} {group}")
                values.append(v)
            groups[group] = {"raw": values}
        output[topic] = {
            "source": f"EPEN/data/{source}.csv", "computation": "EPEN/code/estimaciones.do",
            "survey": "EPEN", "source_date": "2026-11-18", "unit": "pct",
            "weighting": ["fac300_anual"] * 4 + ["FAC_T300"], "population": population,
            "frequency": ["annual"] * 4 + ["quarter"], "indicators": fields,
            "periods": periods, "groups": groups,
        }
    return output
