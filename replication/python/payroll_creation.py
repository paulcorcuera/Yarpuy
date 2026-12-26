"""Creación y destrucción mensual de puestos por tamaño de empresa, acumuladas por año."""
import argparse
import csv
import json
from pathlib import Path

import numpy as np
import pandas as pd

from common import PLAME, ROOT, WORK, require, save

BANDS = ["1–10", "11–50", "51–100", "101–500", "501+"]
LIMITS = [10, 50, 100, 500]
METRICS = ["created", "destroyed", "net", "reclassified", "stockChange"]
ASSET = "payrollCreation"


def employers(date):
    """Un puesto por par completo y único. Conservar ceros iniciales en el ID."""
    kinds = {"mes": "int32", "uuid_empresa": "category", "elegible": "int8", "uuid_repetido": "int8"}
    d = pd.read_csv(PLAME / f"puestos_{date}.csv", usecols=list(kinds),
                    dtype=kinds, keep_default_na=False)
    require(len(d) and d.mes.eq(date).all() and d.elegible.isin([0, 1]).all(), date)
    require(d.uuid_repetido.eq(0).all(), f"Revisar pares repetidos en {date}")
    n = d.loc[d.elegible.eq(1), "uuid_empresa"].value_counts(sort=False)
    n = n.loc[n.gt(0)]
    n.index = n.index.astype("str")
    require("" not in n.index and n.index.is_unique and len(n), date)
    print(f"PLAME {date} · {n.sum():,} puestos en {len(n):,} empresas", flush=True)
    return n


def changes(before, after):
    """Columnas por tramo. Para las entrantes se usa la primera dotación observada."""
    ids = before.index.union(after.index, sort=False)
    n0 = before.reindex(ids, fill_value=0).to_numpy(dtype=np.int64)
    n1 = after.reindex(ids, fill_value=0).to_numpy(dtype=np.int64)
    origin = np.searchsorted(LIMITS, np.where(n0, n0, n1))
    dest = np.searchsorted(LIMITS, n1)

    def sums(values, index=origin):
        return np.bincount(index, weights=values, minlength=len(BANDS)).astype(np.int64)

    delta = n1 - n0
    created, destroyed = sums(delta.clip(min=0)), sums((-delta).clip(min=0))
    # La planta final completa cambia de tramo al cruzar un umbral.
    return np.array([sums(n0), created, destroyed, sums(n1, dest) - sums(n1)])


def native_months(years):
    before = employers(100 * (years[0] - 1) + 12)
    for year in years:
        for month in range(1, 13):
            date = 100 * year + month
            after = employers(date)
            yield date, changes(before, after)
            before = after


def commission_months(years, folder):
    """Ruta de contraste con los cuadros por empresa de la Comisión de Informalidad."""
    def read(name):
        with (folder / f"planilla_{name}.csv").open(encoding="utf-8-sig", newline="") as f:
            yield from csv.DictReader(f)

    def key(r):
        label = "501+" if r["tamano"] == "501 o más" else r["tamano"]
        return int(r["mes"]), BANDS.index(label)

    rows, adjustments = {}, {}
    for r in read("puestos_tamano"):
        k = key(r)
        require(k not in rows, f"Tramo duplicado {k}")
        start, end, up, down, net = (int(r[x]) for x in ("n0", "n1", "creacion", "destruccion", "neto"))
        require(end - start == up - down == net, k)
        rows[k] = [start, up, down]
    for r in read("reclasificacion"):
        k = key(r)
        adj = float(r["ajuste_existencia_final"])
        require(adj.is_integer(), k)
        adjustments[k] = adjustments.get(k, 0) + int(adj)
    for year in years:
        for month in range(1, 13):
            date = 100 * year + month
            keys = [(date, i) for i in range(len(BANDS))]
            yield date, np.array([rows[k] + [adjustments[k]] for k in keys], dtype=np.int64).T


def results(years, tables=None):
    years = list(years)
    require(years and years == list(range(years[0], years[-1] + 1)), "Se necesitan años consecutivos")
    months = commission_months(years, tables) if tables else native_months(years)
    previous_end = None
    for year in years:
        annual = np.zeros((4, len(BANDS)), dtype=np.int64)
        for month in range(1, 13):
            date, values = next(months)
            start, up, down, adj = values
            require(date == 100 * year + month and (values[:3] >= 0).all() and adj.sum() == 0, date)
            require(previous_end is None or np.array_equal(previous_end, start), date)
            previous_end = start + up - down + adj
            annual += values
        n, up, down, adj = annual
        net = up - down
        for metric, values in zip(METRICS, [up, down, net, adj, net + adj], strict=True):
            for i, value in enumerate(values):
                yield (year, "00", "total", f"size{i + 1}", metric, n[i], value, None,
                       value, None, None, None, 0)


def format_results(rows):
    years, cells = set(), {}
    for r in rows:
        year = int(r["period"])
        years.add(year)
        key = (year, r["metric"], r["group"])
        require(key not in cells and int(r["flag"]) == 0, key)
        cells[key] = int(r["estimate"])
    require(years and len(cells) == len(years) * len(METRICS) * len(BANDS), "Cuadro incompleto")
    data = {}
    for y in sorted(years):
        a = {k: [cells[y, k, f"size{i+1}"] for i in range(len(BANDS))] for k in METRICS}
        require(sum(a["reclassified"]) == 0, y)
        for up, down, net, adj, change in zip(*a.values(), strict=True):
            require(min(up, down) >= 0 and up - down == net and net + adj == change, y)
        data[str(y)] = a
    return dict(years=sorted(years), bands=BANDS, data=data)


def check_closings(payload):
    """Conciliar con los cierres de diciembre publicados para los cinco tramos."""
    trends = json.loads((ROOT.parent / "public/payrollTrends.json").read_text(encoding="utf-8"))
    for year in payload["years"]:
        a, b = (trends["periods"].index(f"{y}-12") for y in [year-1, year])
        for i, change in enumerate(payload["data"][str(year)]["stockChange"], 1):
            posts = trends["groups"][f"size{i}"]["posts"]
            require(change == posts[b] - posts[a], f"Revisar cierres de {year}, tramo {i}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--tables", type=Path, help="Carpeta de los dos cuadros de la Comisión")
    args = parser.parse_args()
    save(ASSET, results(range(2021, 2026), args.tables))
    with (WORK / f"{ASSET}.csv").open(encoding="utf-8", newline="") as f:
        data = format_results(csv.DictReader(f))
    check_closings(data)
    target = ROOT / f"work/candidate/{ASSET}.json"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n",
                      encoding="utf-8", newline="\n")
    print(f"{target.name} · 25 cambios entre diciembres verificados")
