"""Tasa y número de asalariados informales según tamaño de la unidad declarada."""
from importlib import import_module

import numpy as np

from common import require
from design import Design
from epen_design import Survey, read


def bands(size, exact):
    # El dato exacto solo es necesario para dividir las unidades de hasta 20.
    # El código cero conserva los casos sin tramo para comprobar la cobertura.
    return np.select([
        size.eq(1) & exact.eq(1), size.eq(1) & exact.between(2, 5),
        size.eq(1) & exact.between(6, 10), size.eq(1) & exact.between(11, 20),
        size.eq(2), size.isin([3, 4, 5]),
    ], [1, 2, 3, 4, 5, 6], default=0)


def sample(survey, year):
    if survey == "epen":
        d = read(year, "c311 c317 c317a")
        paid = d.ocup300.eq(1) & d.c310.isin([3, 6, 7])
        require(d.loc[paid, "informal_p"].isin([1, 2]).all(), year)
        private = paid & d.c310.eq(3) & d.c311.isin([4, 5])
        group = bands(d.c317, d.c317a)
        require(d.loc[paid & (group == 1), "c310"].eq(6).all(), year)
        if year >= 2024:
            require((group[paid] > 0).all(), f"EPEN {year}: tamaño sin clasificar")
        return (Survey(d), group, paid.to_numpy(), d.informal_p.eq(1).to_numpy(),
                d.area.eq(1).to_numpy(), private.to_numpy())

    d = import_module("03_history").annual_sample(year)
    paid = d.status.eq(1) & d.asalariado.eq(1)
    return (Design(d), bands(d.tamano, d.p512b), paid.to_numpy(), d.formal.eq(0).to_numpy(),
            d.area.eq(0).to_numpy(), None)


def results(years):
    for year in years:
        for survey, first in (("epen", 2022), ("enaho", 2013)):
            if not first <= year <= 2025:
                continue
            design, band, paid, informal, urban, private = sample(survey, year)
            rows = np.arange(len(band))

            def estimate(mask, rate):
                if survey == "epen":
                    return design.estimate(rows, informal if rate else None, mask)
                base = design.domain(rows[mask]) if rate else None
                cell = design.domain(rows[mask & informal if rate else mask])
                return design.estimate(cell, base, suppress_counts=True)

            domains = [(survey, "total", paid), (survey, "urban", paid & urban)]
            if survey == "epen" and year == 2025:
                require((band[private] >= 2).all(), "Revisar tamaños de asalariados privados")
                domains.append(("private", "total", private))
            for population, area, eligible in domains:
                for i in range(2 if population == "private" else 0, 7):
                    group = f"{population}_{i}"
                    mask = eligible & (band == i)
                    metric = "rate" if i else "salaried"
                    yield year, "00", area, group, metric, *estimate(mask, i > 0)
                    yield year, "00", area, group, "people", *estimate(mask & informal, False)
