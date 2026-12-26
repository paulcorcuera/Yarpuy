"""Planilla 2024–2025. Aportes simulados por tramos de la RMV mensual."""

import numpy as np
import pandas as pd

from common import PLAME, WORK, require


HEALTH = {
    "ESSALUD REGULAR (EXCLUSIVAMENTE)": "regular",
    "ESSALUD REGULAR Y EPS/SERV. PROPIOS": "regular",
    "ESSALUD TRABAJADORES PESQUEROS": "fish",
    "SIS-MICROEMPRESA": "sis",
    "NO DETERMINADO": "unknown",
}
RETIREMENT = {
    "DECRETO LEY 19990 - SISTEMA NACIONAL DE PENSIONES (ONP)": "snp",
    "SISTEMA PRIVADO DE PENSIONES (SPP)": "spp",
    "SIN RÉGIMEN PENSIONARIO - NO APLICA": "none",
    "PENDIENTE DE ELECCIÓN DE RÉGIMEN PENSIONARIO": "unknown",
    "NO DETERMINADO": "unknown",
    "OTROS": "unknown",
}
UNITS = {"count": 1, "pay": 100, "health": 10000, "healthNoFloor": 10000, "pension": 10000}


def charges(d, minimum):
    """Acumular sueldos en céntimos y aportes en centésimas de céntimo."""
    data = d.loc[d.remuneracion.gt(0)]
    wages = data.remuneracion.to_numpy() * 100
    pay = np.rint(wages).astype("int64")
    require(np.all(abs(wages - pay) < 1e-5), "Pago con fracción de céntimo")
    health = data.regimen_salud.map(HEALTH)
    pension = data.regimen_pension.map(RETIREMENT)
    require(health.notna().all() and pension.notna().all(), "Régimen desconocido")

    agrarian = data.regimen_laboral.eq("RÉGIMEN LABORAL AGRARIO LEY N° 31110").to_numpy()
    regular = health.eq("regular").to_numpy()
    fishing = health.eq("fish").to_numpy()
    sis = health.eq("sis").to_numpy()
    # EsSalud regular 9%, agrario 6%, pesquero 9% y SIS microempresa S/ 15.
    base = 9 * pay * (regular | fishing) - 3 * pay * (regular & agrarian) + 150000 * sis
    floor = np.maximum(100 * minimum - pay, 0) * (regular & ~agrarian)
    floor += np.maximum(440 * minimum - pay, 0) * fishing
    retirement = pay * (13 * pension.eq("snp").to_numpy() + 10 * pension.eq("spp").to_numpy())

    # El límite inferior de cada tramo está incluido.
    band = np.searchsorted(np.array([50, 100, 150, 200, 300, 500]) * minimum, pay, side="right")
    columns = (np.ones(len(pay), dtype="int64"), pay, base + 9 * floor, base, retirement)
    amounts = np.zeros((8, len(columns)), dtype="int64")
    for j, values in enumerate(columns):
        amounts[0, j] = values.sum()
        amounts[1:, j] = np.bincount(band, weights=values, minlength=7)
    coverage = np.array([len(d), health.eq("unknown").sum(), pension.eq("unknown").sum()])
    return amounts, coverage


def monthly(date, minimum):
    kinds = {name: "category" for name in ["regimen_salud", "regimen_laboral", "regimen_pension"]}
    kinds.update(mes="int32", remuneracion="float64")
    totals = np.zeros((8, 5), dtype="int64")
    coverage = np.zeros(3, dtype="int64")
    with pd.read_csv(PLAME / f"puestos_{date}.csv", dtype=kinds, usecols=list(kinds),
                     float_precision="round_trip", chunksize=250000) as blocks:
        for block in blocks:
            require(block.mes.eq(date).all() and not block.remuneracion.lt(0).any(), date)
            values, jobs = charges(block, minimum)
            totals += values
            coverage += jobs
    return totals, coverage


def estimates(period, minimum, totals, coverage):
    require((totals[0] == totals[1:].sum(axis=0)).all() and (totals[:, 0] > 0).all(),
            f"Verificar tramos de remuneración de {period}")
    keys = ("rmv", "jobs", "unidentifiedHealth", "unidentifiedPension")
    for key, amount in zip(keys, [minimum, *coverage]):
        yield period, "00", "total", "coverage", key, coverage[0], None, None, amount, None, None, None, 0
    for i, row in enumerate(totals):
        for key, value in zip(UNITS, row):
            yield (period, "00", "total", f"band{i}", key, row[0], value, UNITS[key],
                   value / UNITS[key], None, None, None, 0)


def results(years):
    prices = pd.read_csv(WORK / "calendar.csv")
    for year in years:
        if year < 2024:
            continue
        ref = prices.loc[prices.year.eq(year), "rmv"]
        require(len(ref) == 12 and ref.nunique() == 1, "Revisar el año de vigencia de la RMV")
        minimum = int(ref.iloc[0])
        totals = np.zeros((8, 5), dtype="int64")
        coverage = np.zeros(3, dtype="int64")
        for month in range(1, 13):
            period = f"{year}-{month:02}"
            print("Aportes", period, flush=True)
            values, jobs = monthly(100 * year + month, minimum)
            yield from estimates(period, minimum, values, jobs)
            totals += values
            coverage += jobs
        yield from estimates(year, minimum, totals, coverage)
