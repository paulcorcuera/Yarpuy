"""Indicadores nacionales de empleo. El segundo trimestre de 2026 tiene peso propio."""
import numpy as np
from common import require
from epen_design import read, Survey


def results(years):
    dates = set(years) & set(range(2022, 2026))
    if 2025 in dates:
        dates.add(2026)
    for year in sorted(dates):
        period = "2026Q2" if year == 2026 else str(year)
        df = read(year)
        design = Survey(df)
        status = df.ocup300.to_numpy()
        known = np.isin(status, [1, 2, 3, 4])
        active = np.isin(status, [1, 2])
        employed = status == 1
        category = df.c310.to_numpy()
        require(np.isin(category[employed], range(1, 11)).all(), f"{period} categoría ocupacional")
        metrics = {
            "participation": (active, known), "employment": (employed, known),
            "jobless": (status == 2, active),
            "employee": (np.isin(category, [3, 6, 7]), employed),
            "own": (category == 2, employed), "employer": (category == 1, employed),
            "unpaid": (np.isin(category, [4, 5, 8, 9, 10]), employed),
        }
        groups = {"nacional": np.arange(len(df))}
        if year >= 2025:
            groups.update(urbano=np.flatnonzero(df.area == 1), rural=np.flatnonzero(df.area == 2),
                          women=np.flatnonzero(df.sexo == 2), men=np.flatnonzero(df.sexo == 1))
        for group, rows in groups.items():
            for name, (values, eligible) in metrics.items():
                yield period, "00", "total", group, name, *design.estimate(rows, values, eligible)
