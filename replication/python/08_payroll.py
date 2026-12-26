"""Planilla privada. Puestos, remuneraciones, nuevos vínculos y cambios de contrato."""

from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np
import pandas as pd

from common import PLAME, REF, WORK, require


TEMPORARY = {
    "POR INICIO O INCREMENTO DE ACTIVIDADES", "POR NECESIDADES DE MERCADO",
    "POR RECONVERSIÓN EMPRESARIAL", "OCASIONAL", "DE SUPLENCIA", "DE EMERGENCIA",
    "PARA OBRA DETERMINADA O SERVICIO ESPECÍFICO", "INTERMITENTE", "DE TEMPORADA",
}
PERMANENT = "A PLAZO INDETERMINADO - DL 728"
OTHER = {
    "A DOMICILIO", "A TIEMPO PARCIAL", "DE EXPORTACIÓN NO TRADICIONAL DL 22342",
    "DE EXTRANJERO DL 689", "FUTBOLISTAS PROFESIONALES", "MIGRANTE ANDINO DECISIÓN 545",
    "NO DETERMINADO", "OTROS NO PREVISTOS", "Sin información", "",
}
KEYS = ["uuid_trabajador", "uuid_empresa"]
DIMENSIONS = ["sexo", "departamento", "sector_economico", "tamano_empresa"]
OUTCOMES = ("T_mismo", "P_mismo", "T_otro", "P_otro", "sin_planilla", "otro_o_incierto")


def record(period, region, group, metric, n, value, num=None, den=None, hidden=False):
    # Las marcas de reserva se aplican antes de publicar. No hay error muestral.
    return (period, region, "total", group, metric, n, num, den, None if hidden else value,
            None, None, None, int(hidden))


def month_data(yyyymm):
    kinds = {key: "str" for key in KEYS}
    kinds.update({k: "category" for k in DIMENSIONS + ["tipo_contrato"]})
    kinds.update({"mes": "int32", "remuneracion": "float64", "principal": "int8",
                  "principal_incierto": "int8", "elegible": "int8"})
    d = pd.read_csv(PLAME / f"puestos_{yyyymm}.csv", usecols=list(kinds), dtype=kinds,
                    keep_default_na=False, na_values={"remuneracion": [""]},
                    float_precision="round_trip")
    require(len(d) and d.mes.eq(yyyymm).all() and not d.remuneracion.lt(0).any(), yyyymm)
    require(set(d.tipo_contrato.unique()) <= TEMPORARY | OTHER | {PERMANENT},
            f"Revisar modalidades de contrato de {yyyymm}")
    d["temporary"] = d.tipo_contrato.isin(TEMPORARY)
    return d


def trends(d, period, factor, groups, stocks):
    # Los cortes son marginales. El total incluye categorías sin identificar.
    wages = d.remuneracion
    cuts = {"total": {"Nacional": dict(posts=len(d), valid=wages.count(), mean=wages.mean(),
                                       median=wages.median())}}
    for dim in DIMENSIONS:
        tab = d.groupby(dim, observed=True).remuneracion.agg(
            posts="size", valid="count", mean="mean", median="median")
        require(tab.posts.sum() == len(d) and tab.valid.sum() == wages.count(), (period, dim))
        cuts[dim] = tab.to_dict("index")

    stocks[period] = {}
    for group, region, dimension, label in groups.itertuples(index=False, name=None):
        cell = cuts[dimension][label]
        jobs, n = cell["posts"], cell["valid"]
        require(1000 <= n <= jobs and factor > 0, (period, group, n))
        stocks[period][group] = jobs
        yield record(period, region, group, "posts", jobs, jobs, jobs)
        yield record(period, region, group, "valid", n, n, n)
        for stat in ("mean", "median"):
            value = cell[stat]
            yield record(period, region, group, stat, n, value)
            yield record(period, region, group, stat + "Real", n, value * factor)


def averages(stocks, groups):
    """Media de los niveles mensuales de puestos para cada intervalo completo."""
    for year in sorted({p[:4] for p in stocks}):
        for q in (1, 2, 3, 4, None):
            metric, period = ("quarter", f"{year}Q{q}") if q else ("annual", year)
            months = range(q * 3 - 2, q * 3 + 1) if q else range(1, 13)
            dates = [f"{year}-{m:02}" for m in months]
            if not all(date in stocks for date in dates):
                continue
            for row in groups.itertuples():
                total = sum(stocks[date][row.grupo] for date in dates)
                yield record(period, row.region, row.grupo, metric, len(dates),
                             total / len(dates), total, len(dates))


def hires(d, current, last, period):
    # La primera aparición del par tras un mes de ausencia incluye reingresos.
    new = ~current.isin(last)
    hiring = d.loc[d.elegible.eq(1), ["temporary", "tipo_contrato"]].loc[new]
    counts = {"hires": len(hiring), "temporaryHires": int(hiring.temporary.sum()),
              "undeterminedHires": int(hiring.tipo_contrato.eq("NO DETERMINADO").sum()),
              "jobs": len(d), "temporaryJobs": int(d.temporary.sum())}
    for metric, n in counts.items():
        yield record(period, "00", "contracts", metric, n, n, n)


def principal_jobs(d, departments):
    # Las personas con empleo incierto quedan identificadas en el destino.
    x = d.loc[d.principal.eq(1), [*KEYS, "departamento", "tipo_contrato",
                                  "temporary", "principal_incierto"]].copy()
    x["contract"] = np.select([x.principal_incierto.eq(1), x.temporary,
                               x.tipo_contrato.eq(PERMANENT)], ["O", "T", "P"], "O")
    # El grupo 26 sin departamento solo contribuye al total nacional.
    require(set(x.departamento.unique()) <= set(departments) | {"", "Sin información"},
            "Departamento desconocido")
    x["region"] = x.departamento.astype("str").map(departments).fillna(26).astype("int8")
    return x[[*KEYS, "contract", "region"]]


def confidentiality(counts):
    """Una fila por territorio. Proteger también las restas por fila y columna."""
    totals = counts.sum(axis=1)
    hide = (counts > 0) & (counts < 10)
    small = np.flatnonzero(hide.any(axis=1))
    hide[small, counts[small].argmax(axis=1)] = True
    hide[(totals > 0) & (totals < 1000)] = True
    if hide.any():
        candidates = np.flatnonzero((counts.min(axis=1) >= 10) & (totals >= 1000)
                                    & ~hide.any(axis=1) & (np.arange(27) > 0))
        require(len(candidates), "Sin departamento para reserva complementaria")
        partner = candidates[totals[candidates].argmin()]
        hide[partner] = hide.any(axis=0)
    require(not hide[0].any() and not (hide.sum(axis=0) == 1).any()
            and not (hide.sum(axis=1) == 1).any(), "Revisar la reserva de celdas")
    return hide


def transitions(before, after, period):
    origin = before[before.contract.isin(["T", "P"])]
    pairs = origin.merge(after.drop(columns="region"), how="left", on="uuid_trabajador",
                         suffixes=("_0", "_1"), validate="one_to_one")
    same = pairs.uuid_empresa_0.eq(pairs.uuid_empresa_1)
    pairs["outcome"] = np.select(
        [pairs.contract_1.isna(), pairs.contract_1.eq("O"), pairs.contract_1.eq("T")],
        [4, 5, np.where(same, 0, 2)], np.where(same, 1, 3))
    for group in ("T", "P"):
        cohort = pairs.loc[pairs.contract_0.eq(group)]
        counts = np.zeros((27, 6), dtype=np.int64)
        np.add.at(counts, (cohort.region.to_numpy(), cohort.outcome.to_numpy()), 1)
        counts[0] = counts.sum(axis=0)
        require(counts[0].sum() == len(cohort) and counts[0].min() >= 10, period)
        hide = confidentiality(counts)
        for i in range(26):
            total = counts[i].sum()
            code = f"{i:02}"
            yield record(period, code, group, "total", total, total, total,
                         hidden=total < 1000 or hide[i].all())
            for j, dest in enumerate(OUTCOMES):
                yield record(period, code, group, dest, total, counts[i, j], counts[i, j],
                             total, hidden=hide[i, j])


def calculate(periods, cache):
    groups = pd.read_csv(REF / "payroll_groups.csv", dtype="str")
    departments = {r.categoria: int(r.region) for r in groups.itertuples()
                   if r.dimension == "departamento"}
    prices = pd.read_csv(WORK / "calendar.csv", float_precision="round_trip")
    factors = dict(zip(prices.year * 100 + prices.month, prices.factor_national))
    stocks, last, previous = {}, None, None
    for date in periods:
        year, month = divmod(date, 100)
        period = f"{year}-{month:02}"
        print("PLAME", period, flush=True)
        d = month_data(date)
        yield from trends(d, period, factors[date], groups, stocks)
        current = pd.MultiIndex.from_frame(d.loc[d.elegible.eq(1), KEYS])
        require(current.is_unique, f"Pares repetidos en {period}")
        lag = date - 1 if month > 1 else date - 89
        if previous == lag:
            yield from hires(d, current, last, period)
        previous, last = date, current

        # Guardar solo la ocupación principal hasta comparar el mismo mes del año siguiente.
        current_jobs = principal_jobs(d, departments)
        del d
        if date - 100 in periods:
            before = pd.read_csv(cache / f"{month}.csv", dtype={k: "str" for k in KEYS},
                                 keep_default_na=False)
            yield from transitions(before, current_jobs, f"{year-1}-{month:02}")
            del before
        if date + 100 in periods:
            current_jobs.to_csv(cache / f"{month}.csv", index=False)
        del current_jobs
    yield from averages(stocks, groups)


def results(years):
    periods = [100 * y + m for y in years if y >= 2020 for m in range(1, 13)]
    with TemporaryDirectory(dir=WORK) as tmp:
        yield from calculate(periods, Path(tmp))
