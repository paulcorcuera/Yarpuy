"""Pensiones. Todos los asalariados y regla de Fietz para Perú 2022, con muestra común."""
import numpy as np
import pandas as pd

from common import ENAHO, require
from design import Design

FIELDS = """resident p203 edad mes p501 p502 p503 p507 p510 p512b p558a5 p558b1 p558b2
            p558b3 estado area facpob07 he_estrato he_upm""".split()


def classify(d, year):
    eligible = (d.resident.eq(1) & ~d.p203.isin([8, 9]) & d.edad.between(15, 65)
                & d[["p501", "p502", "p503"]].eq(1).any(axis=1))
    salaried = d.p507.isin([3, 4, 6])
    public = salaried & d.p510.isin([1, 2, 3])
    size = d.p512b.mask(d.p512b.eq(9998))
    fietz = public | ((salaried | d.p507.eq(1)) & size.gt(100))
    unknown_size = salaried & ~public & size.isna()

    # Mes de entrevista o mes previo, incluso en el cambio de año.
    valid_date = d.p558b1.between(1, 12) & d.p558b2.gt(0)
    months = (year - d.p558b2) * 12 + d.mes - d.p558b1
    contributes = valid_date & months.between(0, 1)
    unknown_date = d.p558a5.eq(0) & (~valid_date | d.p558b3.eq(1))
    classified = eligible & ~unknown_size & ~unknown_date
    return eligible, classified, {"baseline": salaried, "fietz": fietz}, contributes


def results(years):
    for year in years:
        d = pd.read_csv(ENAHO / f"personas_{year}.csv", usecols=FIELDS)
        require(d.facpob07.gt(0).all() and d.area.isin([0, 1]).all(), f"ENAHO {year}")
        design = Design(d.rename(columns={"facpob07": "peso"}))
        eligible, classified, definitions, paid = classify(d, year)
        require((definitions["baseline"][classified] == d.estado[classified].isin([1, 2])).all(),
                f"Categorías de asalariados ENAHO {year}")
        for area, area_mask in (("total", eligible), ("urban", d.area.eq(0)), ("rural", d.area.eq(1))):
            for group, group_mask in (("all", eligible), ("formal", d.estado.eq(1)), ("informal", d.estado.eq(2)),
                                      ("independent", d.estado.eq(3)), ("other", ~d.estado.isin([1, 2, 3]))):
                domain = area_mask & group_mask & eligible
                base = domain & classified
                for rule, mandated in definitions.items():
                    required, exempt = base & mandated, base & ~mandated
                    metrics = {
                        "coverage": (base, domain),
                        "mandatedYes": (required & paid, base), "mandatedNo": (required & ~paid, base),
                        "exemptYes": (exempt & paid, base), "exemptNo": (exempt & ~paid, base),
                        "mandated": (required, base), "contributes": (base & paid, base),
                        "compliance": (required & paid, required), "voluntary": (exempt & paid, exempt),
                    }
                    for metric, (num, den) in metrics.items():
                        a, b = (design.domain(np.flatnonzero(mask)) for mask in (num, den))
                        yield year, "00", area, f"{rule}:{group}", metric, *design.estimate(a, b)
