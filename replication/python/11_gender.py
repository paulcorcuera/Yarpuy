"""Brecha salarial y distribución entre empresas. Se estiman modelos separados por sexo."""
from tempfile import TemporaryDirectory

import pandas as pd

from common import PLAME, WORK, require
from february_panel import panel, gender_panel, records, sectors
from worker_effects import compile_solver, run


def reports(date):
    """Un solo atributo conocido por identificador. Los desacuerdos quedan sin clasificar."""
    kinds = {"uuid_trabajador": "str", "uuid_empresa": "str", "sexo": "category",
             "sector_economico": "category", "elegible": "int8"}
    d = pd.read_csv(PLAME / f"puestos_{date}.csv", usecols=list(kinds),
                    dtype=kinds, keep_default_na=False)
    d = d[d.elegible.eq(1)]
    values = {}
    for key, col, attribute, mapping in [
        ("persons", "uuid_trabajador", "sexo", {"HOMBRE": 2, "MUJER": 1, "NO DETERMINADO": 0, "": 0}),
        ("firms", "uuid_empresa", "sector_economico", sectors()),
    ]:
        labels = d[attribute].map(mapping).astype("int8")
        observed = labels.where(labels.ne(0)).groupby(d[col]).agg(["min", "max"])
        values[key] = observed["max"].where(observed["min"].eq(observed["max"]), 0).astype("int8")
    return values


def continuity():
    previous = february = None
    totals = {}
    for year in range(2020, 2026):
        for m in range(1, 13):
            current = reports(100 * year + m)
            for suffix, before in (("", previous), ("Annual", february if m == 2 else None)):
                if before is None:
                    continue
                for kind, origin in before.items():
                    fields = totals.setdefault(kind + suffix, dict(origin=0, linked=0, comparable=0, agree=0))
                    other = current[kind].reindex(origin.index)
                    known = origin.gt(0) & other.gt(0)
                    fields["origin"] += len(origin)
                    fields["linked"] += int(other.notna().sum())
                    fields["comparable"] += int(known.sum())
                    fields["agree"] += int((known & origin.eq(other)).sum())
            previous = current
            if m == 2:
                february = current
    return totals


def results(years):
    require(list(years) == list(range(2020, 2026)), "El estudio requiere los seis febreros de 2020–2025")
    with TemporaryDirectory(dir=WORK) as folder:
        result = run(gender_panel(panel(years)), compile_solver(folder))
    period = "2020-2025"
    anchors = result["results"]["main"].pop("anchors")
    bins = result["results"]["main"].pop("bins")
    # Con iguales tamaños por sexo, el contraste general puede ser cero por construcción.
    first = anchors["all"]["conditionalWithin"]
    second = anchors["hotels"]["conditionalWithin"]
    changed = first * second < 0 and min(abs(first), abs(second)) > 1e-12
    yield from records(period, "meta", dict(unknown=result["exclusions"]["excluded"],
                       inconsistentAge=result["exclusions"]["inconsistentAge"], anchorReversal=int(changed)))
    for sex in ("men", "women"):
        fit = result["fits"]["main"][sex]
        coverage = {"raw": result["raw"][sex], "eligible": fit["eligible"], "network": fit["network"]}
        coverage["network"].pop("components")
        yield from records(period, "coverage." + sex, coverage)
    yield from records(period, "results", result["results"])
    for i, values in enumerate(bins):
        yield from records(period, f"bins.{i}", values)
    yield from records(period, "split", {k: result["split"][k] for k in ("firms", "pooled", "crossfit")})
    yield from records(period, "continuity", continuity())
