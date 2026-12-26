"""Compara el empleo formal privado por rama con los puestos declarados en Planilla."""
from collections import defaultdict
from pathlib import Path
import os
import warnings

import numpy as np
import pandas as pd

from common import ENAHO, EPEN, KEY, PLAME, REF, require
from design import Design
from enaho_profiles import value
from epen_design import Survey

# Correspondencia en orden de ramas. Las revisiones 4 y 3 de la CIIU tienen
# fronteras distintas. El escenario estable se calcula antes de agregar sectores.
DETAIL = ("agro", "mining", "manufacture", "energy", "construction", "commerce", "hotels",
          "transport", "finance", "services", "education", "health", "other")
COARSE = ("primary", "manufacture", "construction", "commerce", "businessFinance", "care", "personal")
BRANCHES = {k: [i+1] for i, k in enumerate(DETAIL)}
BRANCHES.update(primary=[1, 2, 4], businessFinance=[8, 9, 10], care=[11, 12], personal=[7, 13],
                broad=list(range(7, 14)), ALL=list(range(1, 15)), unknown=[14])
REV4 = [[1, 2, 3], range(5, 10), [*range(10, 34), 58], range(35, 40), [41, 42, 43], [45, 46, 47],
        [55, 56], [49, 50, 51, 52, 53, 61, 79], [64, 65, 66],
        [62, 63, *range(68, 75), 77, 78, 80, 81, 82], [85], [75, 86, 87, 88],
        [59, 60, 84, *range(90, 100)]]
REV3 = [[1, 2, 5], range(10, 15), range(15, 38), [40, 41], [45], [50, 51, 52], [55],
        range(60, 65), [65, 66, 67], range(70, 75), [80], [85], [75, 90, 91, 92, 93, 95, 99]]
PAYROLL = np.array([14, 10, 13, 1, 6, 5, 11, 2, 13, 7, 3, 9, 14, 13, 13, 1, 12, 4, 8])
SECTORS = pd.read_csv(REF / "payroll_industries.csv").set_index("sector_economico").sector.to_dict()


def month_data(year, month):
    columns = {"uuid_empresa": "category", "departamento": "category",
               "sector_economico": "category", "principal": "int8", "remuneracion": "float64"}
    d = pd.read_csv(PLAME / f"puestos_{year}{month:02}.csv", usecols=list(columns), dtype=columns,
                    keep_default_na=False, na_values={"remuneracion": [""]}, float_precision="round_trip")
    d["area"] = d.departamento.isin(["LIMA", "CALLAO"]).astype("int8")
    sector = d.sector_economico.astype("category").map({**SECTORS, "": 12, "Sin información": 12})
    require(sector.notna().all(), f"Sector desconocido {year}/{month}")
    d["sector"] = sector.astype("int8")
    d["paid"] = (d.principal.eq(1) & d.remuneracion.gt(0)).astype("int8")
    return d[["area", "sector", "uuid_empresa", "principal", "paid"]]


def payroll(years):
    # Sector estable solo para empresas con una única rama observada en 2023–24.
    expanded = set(years)
    if {2023, 2024} & expanded:
        expanded.update([2023, 2024])
    known = []
    unknown = []
    totals = defaultdict(lambda: np.zeros((2, 19, 4), dtype=np.int64))
    for year in sorted(expanded):
        for month in range(1, 13):
            d = month_data(year, month)
            z = d.area.to_numpy(dtype=np.int32)*19 + d.sector.to_numpy()
            for j, weights in enumerate((None, d.principal, d.paid)):
                totals[year][:,:,j] += np.bincount(z, weights=weights, minlength=38).reshape(2,19).astype("int64")
            if year not in (2023, 2024):
                continue
            observed = d.sector.ne(12) & d.uuid_empresa.ne("")
            firmlist = d.loc[observed, ["uuid_empresa", "sector"]].drop_duplicates()
            known.append(firmlist)
            residual = d.loc[~observed & d.sector.eq(12), ["uuid_empresa", "area"]].copy()
            residual["year"] = year
            unknown.append(residual)
    if known:
        scope = pd.concat(known, ignore_index=True).groupby("uuid_empresa", observed=True).sector
        crosswalk = scope.min().where(scope.min().eq(scope.max()), 12)
        for year, d in pd.concat(unknown, ignore_index=True).groupby("year"):
            sector = d.uuid_empresa.map(crosswalk).fillna(12).to_numpy(dtype=np.int32)
            z = d.area.to_numpy(dtype=np.int32)*19 + sector
            stable = totals[year][:,:,3]
            stable[:] = totals[year][:,:,0]
            stable[:,12] = 0
            stable += np.bincount(z, minlength=38).reshape(2,19)
    result = {}
    for year in years:
        for region, stocks in (("00", totals[year].sum(axis=0)), ("15", totals[year][1])):
            for branch, members in BRANCHES.items():
                values = stocks[np.isin(PAYROLL, members)].sum(axis=0) / 12
                for key, x in zip(("puestos", "personas", "paid", "stable"), values):
                    if key in ("paid", "stable") and year not in (2023, 2024):
                        continue
                    result[year, region, branch, key] = x
    return result


def original(year):
    # El corte laboral conserva la CIIU actual. La revisión anterior y el centro
    # de trabajo se recuperan del mismo módulo 500 mediante la llave de persona.
    root = Path(os.environ.get("ENAHO_RAW", ENAHO.parents[1] / "data/raw"))
    folder = root / f"raw_{year}"
    if not folder.is_dir():
        folder = root / str(year)
    name = f"enaho01a-{year}-500.dta"
    files = [folder / name] if (folder / name).is_file() else [p for p in folder.rglob("*") if p.name.lower() == name and "__MACOSX" not in p.parts]
    require(len(files) == 1, f"Se esperaba un módulo {name} en {folder}")
    cols = KEY + ["p506"]
    if year in (2023, 2024):
        cols += ["p510a1", "p517a", "p558d2_1", "p558d2_2"]
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", UnicodeWarning)
        return pd.read_stata(files[0], columns=cols, convert_dates=False, convert_categoricals=False)


def survey(year, name):
    base = "peso he_estrato he_upm departamento".split()
    extra = {}
    if name == "enaho":
        cols = base + KEY + "status formal p507 p510 division p511a p524b1 p524b2 p517".split()
        d = pd.read_csv(ENAHO / f"personas_{year}.csv", usecols=cols, dtype={k: str for k in KEY},
                        float_precision="round_trip")
        d = d.merge(original(year), on=KEY, how="left", validate="1:1")
        design = Design(d)
        work = d.status.eq(1)
        private = work & d.p507.isin([3, 4]) & d.p510.isin([5, 6])
        formal = private & d.formal.eq(1)
        classifications = {"enaho": (d.division, REV4), "old": (d.p506 // 100, REV3)}
        if year in (2023, 2024):
            where = d.p558d2_2
            valid = ((where % 1 == 0) & (where // 10000).isin([7, 15])
                     & (where // 100 % 100).between(1, 20) & (where % 100).between(1, 49))
            place = (d.p558d2_1.eq(1) & d.departamento.isin([7, 15])) | (d.p558d2_1.eq(2) & valid)
            extra["work"] = place & formal
            second = work & d.p517.isin([3, 4]) & d.p517a.isin([5, 6])
            broad = formal | (private & (d.p511a.isin([1, 2]) | (d.p524b1.between(1, 999998) & d.p524b2.ne(1))))
            registered = d.p510a1.isin([1, 2])
    else:
        cols = base + "ocup300 c310 c311 c312 c309_cod informal_p i345_1 c365_1 c365_2 c365_3 c365_4".split()
        d = pd.read_csv(EPEN / f"entrevistas_{year}.csv", usecols=cols, float_precision="round_trip")
        design = Survey(d)
        work = d.ocup300.eq(1)
        private = work & d.c310.isin([3, 7]) & d.c311.isin([4, 5])
        formal = private & d.informal_p.eq(2)
        classifications = {"epen": (d.c309_cod // 100, REV4)}
        extra["no_trainees"] = formal & d.c310.eq(3)
        if year in (2023, 2024):
            second = work & d.i345_1.gt(0)
            broad = formal | (private & d[["c365_1", "c365_2", "c365_3", "c365_4"]].eq(1).any(axis=1))
            registered = d.c312.isin([1, 2])
    if year in (2023, 2024):
        extra.update(secondary=second & ~formal, broad=broad, scenario=broad | second,
                     informalRuc=private & ~formal & registered)
    lima = d.departamento.isin([7, 15])
    def estimate(mask):
        ix = np.flatnonzero(mask)
        if name == "enaho":
            return design.estimate(design.domain(ix), suppress_counts=True)
        return design.estimate(ix, None, mask.to_numpy())
    for style, (division, codes) in classifications.items():
        category = division.map({k: j for j, group in enumerate(codes, 1) for k in group})
        require(category[formal].notna().all(), f"Rama sin clasificar en {style} {year}")
        for code, selection in (("00", formal), ("15", formal & lima)):
            for branch, members in BRANCHES.items():
                if branch != "unknown":
                    yield (year, code, "total", branch, style, *estimate(selection & category.isin(members)))
    for field, mask in extra.items():
        for code in (("00", "15") if field == "no_trainees" else ("15",)):
            if code == "15" and field != "work":
                mask = mask & lima
            yield (year, code, "total", name + ".extras", field, *estimate(mask))


def compare_levels(year, rows, stocks):
    """Separar escala y geografía. Las sensibilidades no se suman entre sí."""
    v = {(r[1], r[3], r[4]): r[8] for r in rows}
    jobs = stocks[year, "15", "ALL", "puestos"]
    people = stocks[year, "15", "ALL", "personas"]
    paid = stocks[year, "15", "ALL", "paid"]
    national = stocks[year, "00", "ALL", "puestos"]
    for source in ("enaho", "epen"):
        n = v["00", "ALL", source]
        regional = v["15", "ALL", source]
        a, b = jobs / national, regional / n
        scale = (national - n) * (a + b) / 2
        geography = (a - b) * (national + n) / 2
        require(abs(scale + geography - (jobs-regional)) < 1e-6, "Descomposición territorial")
        key = year, "15", "total", source + ".levels"
        for name, val in [("gap", jobs - regional), ("afterId", people - regional), ("afterPay", paid - regional),
                          ("scale", scale), ("geography", geography)]:
            yield value(key, name, val)
        for branch in COARSE:
            yield value(key, branch, stocks[year, "15", branch, "paid"] - v["15", branch, source])


def results(years):
    stocks = payroll(years)
    for year in years:
        for (period, code, branch, metric), amount in stocks.items():
            if period == year:
                yield value((year, code, "total", branch), metric, amount)
        rows = [row for source in ("enaho", "epen") for row in survey(year, source)]
        yield from rows
        if year in (2023, 2024):
            yield from compare_levels(year, rows, stocks)
