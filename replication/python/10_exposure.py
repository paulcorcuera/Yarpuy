"""Exposición empresarial a los aumentos de la RMV. Todas las bases son previas al cambio."""
from importlib import import_module

import numpy as np
import pandas as pd

from common import PLAME, REF, WORK, require

TEMPORARY = import_module("08_payroll").TEMPORARY
EVENTS = [
    ("2022-05", "calendar", [202201, 202202, 202203]),
    ("2025-01", "calendar", [202410, 202411, 202412]),
    ("2022-05", "prior3", [202202, 202203, 202204]),
]
PROFILE = ["size", "commerce", "services", "manufacturing", "temporary", "partTime", "below", "bill"]
MIN_FIRMS = 30


def monthly(date, old, new, regions, sectors):
    """Contar todos los puestos elegibles. Solo pagos positivos forman las brechas."""
    kinds = {key: "category" for key in ("departamento", "sector_economico", "tipo_contrato")}
    kinds.update(mes="int32", uuid_empresa="str", elegible="int8", remuneracion="float64")
    d = pd.read_csv(PLAME / f"puestos_{date}.csv", dtype=kinds, usecols=list(kinds),
                    float_precision="round_trip", keep_default_na=False, na_values={"remuneracion": [""]})
    require(d.mes.eq(date).all() and not d.remuneracion.lt(0).any(), date)
    d = d[d.elegible.eq(1)]
    firm = d.uuid_empresa
    jobs = pd.DataFrame({"jobs": 1, "temporary": d.tipo_contrato.isin(TEMPORARY),
                         "partTime": d.tipo_contrato.eq("A TIEMPO PARCIAL")})
    raw = d.remuneracion.fillna(0) * 100
    cents = raw.round().astype("int64")
    require((raw - cents).abs().max() < 1e-5, "Revisar pagos en céntimos")
    for suffix in ("", "NoPart"):
        paid = cents.gt(0) if not suffix else cents.gt(0) & ~jobs.partTime
        gap = (100 * new - cents).clip(lower=0).where(paid, 0)
        jobs["paid" + suffix] = paid
        jobs["belowOld" + suffix] = paid & cents.lt(100 * old)
        jobs["atOld" + suffix] = paid & cents.eq(100 * old)
        jobs["below" + suffix] = paid & cents.lt(100 * new)
        jobs["pay" + suffix] = cents.where(paid, 0)
        jobs["gap" + suffix] = gap
        jobs["bandGap" + suffix] = gap.where(cents.ge(100 * old), 0)
    firms = jobs.groupby(firm, sort=False).sum()
    firms["active"] = 1
    region = d.departamento.map(regions)
    sector = d.sector_economico.map(sectors)
    require(region.notna().all() and sector.notna().all(), f"Código sin identificar en {date}")
    return (firms, d.groupby([firm, region], observed=True).size(),
            d.groupby([firm, sector], observed=True).size())


def mode(counts):
    """Modo ponderado por puestos mensuales. En empate gana el menor código."""
    counts = pd.concat(counts).groupby(level=[0, 1], observed=True).sum()
    table = counts.rename("jobs").reset_index()
    field = table.columns[1]
    table[field] = table[field].astype("int32")
    table = table.sort_values(["jobs", field], ascending=[False, True])
    return table.drop_duplicates("uuid_empresa").set_index("uuid_empresa")[field]


def panel(months, old, new):
    groups = pd.read_csv(REF / "payroll_groups.csv")
    groups = groups[groups.dimension.eq("departamento")]
    regions = dict(zip(groups.categoria, groups.region))
    codes = pd.read_csv(REF / "payroll_industries.csv")
    sectors = dict(zip(codes.sector_economico, codes.sector))
    records = [monthly(m, old, new, regions, sectors) for m in months]
    firms, departments, industries = zip(*records)
    data = pd.concat(firms).groupby(level=0).sum()
    data["region"] = mode(departments)
    data["sector"] = mode(industries)
    data["industry"] = data.sector.map(dict(zip(codes.sector, codes.rama)))
    data["size"] = data.jobs / data.active
    data["restricted"] = data.bandGapNoPart.gt(0)
    require(not data.isna().any().any(), "Revisar modos empresariales")
    return data


def quartiles(profile, rank):
    """Dividir el peso de cada bloque de empates entre los cuartiles que cruza."""
    n = len(profile)
    require(n >= 4 * MIN_FIRMS, "Pocas empresas en el territorio")
    _, codes, counts = np.unique(profile[:, rank].round(10), return_inverse=True, return_counts=True)
    ends = counts.cumsum()
    starts = ends - counts
    for q in range(4):
        overlap = np.minimum(ends, (q + 1) * n / 4) - np.maximum(starts, q * n / 4)
        weights = (overlap.clip(min=0) / counts)[codes]
        require(np.isclose(weights.sum(), n / 4), "Cuartil incompleto")
        yield {"firms": n / 4, **dict(zip(PROFILE, np.average(profile, axis=0, weights=weights)))}


def ratios(d, suffix, between):
    """Distinguir empresa promedio, empresas expuestas y cociente de los totales."""
    jobs = d["paid" + suffix].to_numpy()
    pay = d["pay" + suffix].to_numpy()
    below = d["below" + suffix].to_numpy()
    if between:
        below = below - d["belowOld" + suffix].to_numpy()
    gap = d[("bandGap" if between else "gap") + suffix].to_numpy()
    exposed = below > 0
    require(exposed.sum() >= MIN_FIRMS and np.array_equal(exposed, gap > 0),
            "Pocas empresas expuestas o clasificación incorrecta")
    result = {"exposedFirms": exposed.sum(), "belowJobs": below.sum()}
    for key, num, den in (("bill", gap, pay), ("below", below, jobs)):
        ratio = 100 * num / den
        result[key] = ratio.mean()
        result[key + "Exposed"] = ratio[exposed].mean()
        result[key + "Pooled"] = 100 * num.sum() / den.sum()
    return result


def geography(data):
    """Las empresas sin pago positivo solo integran el total de puestos declarados."""
    firms = data[data.paid.gt(0)]
    for rule, between in (("regions", False), ("between", True)):
        fields = {"allJobs": data.jobs.sum()}
        for suffix in ("", "NoPart"):
            d = firms[firms["paid" + suffix].gt(0)]
            jobs = d["paid" + suffix]
            values = {"firms": len(d), "jobs": jobs.sum(), **ratios(d, suffix, between)}
            for key in ("belowOld", "atOld"):
                counts = d[key + suffix]
                values[key + "Jobs"] = counts.sum()
                values[key] = (100 * counts / jobs).mean()
            fields.update({k + suffix: v for k, v in values.items()})
        yield rule, len(firms), fields

        below = firms.below - firms.belowOld if between else firms.below
        gap = firms.bandGap if between else firms.gap
        profile = np.column_stack((
            firms["size"], *(100 * firms.industry.eq(k) for k in ("commerce", "services", "manufacturing")),
            100 * firms.temporary / firms.jobs, 100 * firms.partTime / firms.jobs,
            100 * below / firms.paid, 100 * gap / firms.pay,
        ))
        for key, rank in (("quartiles", 6), ("billQuartiles", 7)):
            for i, values in enumerate(quartiles(profile, rank)):
                yield f"{rule}.{key}.{i}", len(firms), values


def groups_by_sector(d):
    """Agrupar actividades pequeñas según el escenario de cobertura más restrictivo."""
    counts = d.groupby("sector").restricted.sum()
    single = counts[counts.ge(MIN_FIRMS)]
    pooled = counts[counts.lt(MIN_FIRMS)]
    if len(pooled) and pooled.sum() < MIN_FIRMS:
        # La categoría 2 corresponde a administración pública.
        extra = 2 if 2 in single.index else single.idxmin()
        pooled = pd.concat([pooled, single.loc[[extra]]])
        single = single.drop(extra)
    for k in single.index:
        yield str(k), d[d.sector.eq(k)]
    if len(pooled):
        yield "-".join(map(str, sorted(pooled.index))), d[d.sector.isin(pooled.index)]


def bands(d, limits):
    """Unir tramos adyacentes empezando por las empresas de mayor tamaño."""
    top = limits[-1]
    remaining = d if top == 0 else d[d["size"].le(top)]
    groups = []
    for low in reversed([0, *limits[:-1]]):
        take = remaining["size"].gt(low)
        group = remaining[take]
        if group.restricted.sum() >= MIN_FIRMS:
            groups.append((low, top, group))
            remaining = remaining[~take]
            top = low
    if len(remaining) and groups:
        _, top, group = groups.pop()
        groups.append((0, top, pd.concat([group, remaining])))
    return list(reversed(groups))


def breakdown(data, parent, key):
    for name, suffix in (("all", ""), ("noPart", "NoPart")):
        d = data.loc[data["paid" + suffix].gt(0)]
        share = 100 * d["pay" + suffix].sum() / parent["pay" + suffix].sum()
        values = {"firms": len(d), "jobs": d["paid" + suffix].sum(), "payShare": share}
        for rule in ("benchmark", "between"):
            stats = ratios(d, suffix, rule == "between")
            values.update({rule + "." + k: v for k, v in stats.items()})
        yield key + "." + name, len(d), values


def sizes(d, key):
    groups = bands(d, [10, 50, 100, 500, 0])
    require(groups, "Revisar los intervalos de tamaño")
    for lower, upper, group in groups:
        yield from breakdown(group, d, f"{key}.bands.{lower}.{upper}")
    if groups[0][1] == 10:
        detail = bands(d, [1, 5, 10])
        if len(detail) > 1:
            for lower, upper, group in detail:
                yield from breakdown(group, d, f"{key}.detail.{lower}.{upper}")


def cells(data):
    yield from geography(data)
    firms = data[data.paid.gt(0)]
    yield from sizes(firms, "bySize")
    for key, group in groups_by_sector(firms):
        yield from breakdown(group, firms, "bySector." + key)
        yield from sizes(group, "bySector." + key)


def results(years):
    prices = pd.read_csv(WORK / "calendar.csv")
    minimum = dict(zip(prices.year * 100 + prices.month, prices.rmv))
    for period, variant, months in EVENTS:
        if int(period[:4]) not in years:
            continue
        print("Exposición", period, variant, flush=True)
        old = int(minimum[months[0]])
        new = int(minimum[int(period.replace("-", ""))])
        require(old < new and all(minimum[m] == old for m in months), period)
        metadata = {"old": old, "new": new, **{f"month{i}": m for i, m in enumerate(months)}}
        for k, v in metadata.items():
            yield period, "00", variant, "event", k, 1, None, None, v, None, None, None, 0
        firms = panel(months, old, new)
        for i in range(26):
            data = firms[firms.region.eq(i)] if i else firms
            for group, n, values in cells(data):
                for key, value in values.items():
                    yield period, f"{i:02}", variant, group, key, n, None, None, value, None, None, None, 0
