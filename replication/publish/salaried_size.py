"""Tamaños comparables del empleo asalariado, con conteos y tasas por separado."""
import math

from common import require


BANDS = ["1", "2–5", "6–10", "11–20", "21–50", "51+"]


def values(rate, count):
    require(math.isclose(float(rate["num"]), float(count["num"]), abs_tol=1e-6),
            "El numerador de la tasa debe coincidir con el total de informales")
    require(rate["estimate"] and count["estimate"], "Revisar la reserva de celdas")
    return {
        "rate": round(float(rate["estimate"]), 8),
        "people": round(float(count["estimate"]), 6),
        "salaried": round(float(rate["den"]), 6),
        "n": int(rate["n"]),
        "rateLow": round(float(rate["lower"]), 8),
        "rateHigh": round(float(rate["upper"]), 8),
        "peopleLow": round(float(count["lower"]), 6),
        "peopleHigh": round(float(count["upper"]), 6),
        "flag": bool(int(rate["flag"]) or int(count["flag"])),
    }


def unclassified(base, count):
    # Si todos los tamaños son conocidos, no hay una estimación que reservar.
    if not int(base["n"]):
        require(not int(count["n"]), "Revisar el grupo sin tamaño")
        return {"salaried": 0, "people": 0, "flag": False}
    return {
        "salaried": round(float(base["estimate"]), 6) if base["estimate"] else None,
        "people": round(float(count["estimate"]), 6) if count["estimate"] else None,
        "flag": bool(int(base["flag"]) or int(count["flag"])),
    }


def salaried_size(rows):
    data, omitted, index = {}, {}, {}
    for row in rows:
        key = row["period"], row["area"], row["group"], row["metric"]
        require(row["region"] == "00" and key not in index, key)
        index[key] = row

    for survey, first in (("epen", 2022), ("enaho", 2013)):
        data[survey], omitted[survey] = {}, {}
        for year in map(str, range(first, 2026)):
            data[survey][year], omitted[survey][year] = {}, {}
            for area in ("total", "urban"):
                missing = year, area, survey + "_0"
                omitted[survey][year][area] = unclassified(
                    index.pop((*missing, "salaried")), index.pop((*missing, "people")))
                data[survey][year][area] = [
                    values(index.pop((year, area, f"{survey}_{i}", "rate")),
                           index.pop((year, area, f"{survey}_{i}", "people")))
                    for i in range(1, len(BANDS) + 1)
                ]
    # Único asalariado de la unidad en la EPEN 2025 implica trabajo del hogar.
    private = [None] + [
        values(index.pop(("2025", "total", f"private_{i}", "rate")),
               index.pop(("2025", "total", f"private_{i}", "people")))
        for i in range(2, len(BANDS) + 1)
    ]
    require(not index, "Celdas sin clasificar en salariedSize")
    return {"bands": BANDS, "data": data, "omitted": omitted, "private2025": private}
