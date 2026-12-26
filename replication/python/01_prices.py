"""Calendarios de precios, vigencia legal y mes de referencia del ingreso."""
import numpy as np
import pandas as pd
from common import REF, WORK, require


def calendar():
    prices = pd.read_csv(REF / "ipc.csv", float_precision="round_trip")
    changes = pd.read_csv(REF / "rmv.csv")
    prices["mes_ref"] = (prices.year - 1960) * 12 + prices.month - 1
    require(prices.mes_ref.tolist() == list(range(563, 798)), "Meses del IPC")
    dates = pd.to_datetime(changes.vigencia)
    require(dates.is_monotonic_increasing and not dates.duplicated().any(), "Vigencias")
    changes["mes_ref"] = ((dates.dt.year - 1960) * 12 + dates.dt.month - 1).astype("int64")
    p = pd.merge_asof(prices, changes, on="mes_ref")
    # Agosto de 2011. Monto mensual de la serie y piso al cierre del mes.
    p["rmv"] = np.where((p.year == 2011) & (p.month == 8), 640, p.nominal)
    require((p.rmv > 0).all() and p.lima.gt(0).all() and
            p.national.gt(0).eq(p.year.between(2012, 2025)).all(), "Referencias")
    for index in ("lima", "national"):
        base = p.loc[p.mes_ref == 791, index].item()  # diciembre 2025
        p["factor_" + index] = base / p[index]
        p["real_" + index] = p.rmv * p["factor_" + index]
    p["factor_jun26"] = p.lima.iloc[-1] / p.lima
    return p


def results(years):
    p = calendar()
    p.to_csv(WORK / "calendar.csv", index=False)
    for row in p.itertuples():
        for key in ("lima", "national", "factor_lima", "factor_national", "factor_jun26",
                    "real_lima", "real_national", "rmv", "nominal"):
            value = getattr(row, key)
            yield (f"{row.year}-{row.month:02}", "00", "total", "month", key,
                   1, None, None, None if pd.isna(value) else value, None, None, None, 0)
    for year in range(2007, 2026):
        for index in ("lima", "national"):
            if index == "national" and year < 2012:
                continue
            months = p[p.year == year]
            # Percentiles de todos los empleos. Cociente de las dos medias anuales.
            base = p.loc[p.mes_ref == 791, index].item()
            value = months.nominal.sum() * base / months[index].sum()
            yield year, "00", "total", "percentiles", index, 12, None, None, value, None, None, None, 0
            if index == "lima":
                mean = months.lima.mean()
                historic = float(np.float32(months.lima_archivo.mean())) if year < 2025 else mean
                yield (year, "00", "total", "percentiles", "raw", 12, None, None,
                       value * 100 / historic * mean / base, None, None, None, 0)
            if index == "national" and year == 2012:
                continue
            # Ingreso de la ocupación principal. Diciembre anterior a noviembre.
            begin = (year - 1960) * 12 - 1
            reported = p.loc[p.mes_ref.between(begin, begin + 11), "real_" + index]
            require(len(reported) == 12 and reported.notna().all(), year)
            yield year, "00", "total", "survey", index, 12, None, None, reported.mean(), None, None, None, 0
            if year >= 2022:
                for q in range(4):
                    value = reported.iloc[3*q:3*q+3].mean()
                    yield f"{year}Q{q+1}", "00", "total", "survey", index, 3, None, None, value, None, None, None, 0
