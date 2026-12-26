"""Asalariados privados. Aportes sobre la masa salarial del empleo principal."""
from importlib import import_module
import numpy as np
import pandas as pd
from common import ENAHO, require
from design import Design, Domain


def results(years):
    calendar = import_module("01_prices").calendar().set_index("mes_ref")
    fields = ("status formal p507 p510 mes_ref peso he_upm he_estrato "
              "p523 p524a1 p524a2 p524b1 p524b2 p4191 p419a1")
    for year in years:
        d = pd.read_csv(ENAHO / f"personas_{year}.csv", usecols=fields.split(),
                        float_precision="round_trip")
        design = Design(d)
        private = d.status.eq(1) & d.p507.isin([3, 4]) & d.p510.isin([5, 6])
        rmv = d.mes_ref.map(calendar.rmv)
        factor = d.p523.map({1: 260/12, 2: 52/12, 3: 2, 4: 1})
        pay = d.p524a1.where(d.p524a2.eq(0) & d.p524a1.between(1, 99998)) * factor
        pension = d.p524b1.where(d.p524b2.eq(0) & d.p524b1.between(0, 99998)) * factor
        known = d.p4191.eq(2) | (d.p4191.eq(1) & d.p419a1.isin([1, 2, 3, 4]))
        employer = d.p4191.eq(1) & d.p419a1.eq(1)
        complete = pay.gt(0) & pension.notna() & known
        amounts = dict(pay=pay, health=.09*np.maximum(pay, rmv)*employer,
                       healthNoFloor=.09*pay*employer, pension=pension)
        band = np.searchsorted([.5, 1, 1.5, 2, 3, 5], pay/rmv, side="right")
        for group, base in [("private", private), ("formal", private & d.formal.eq(1))]:
            valid = complete & base
            key = year, "00", "total", group
            yield *key, "coverage", *design.estimate(design.domain(np.flatnonzero(valid)),
                                                     design.domain(np.flatnonzero(base)))
            for field, value in [("rmv", rmv[valid].max()), ("rmvMin", rmv[valid].min())]:
                yield *key, field, int(valid.sum()), None, None, value, None, None, None, 0
            for b in range(8):
                idx = np.flatnonzero(valid if b == 0 else valid & (band == b-1))
                weights = design.weights[idx]
                cell = design.domain(idx)
                require(cell.n >= 30 and cell.psus >= 10 and
                        weights.sum()**2 >= 20*(weights**2).sum(), (year, group, b))
                for field, amount in amounts.items():
                    units = np.bincount(design.psu[idx], weights=weights*amount.to_numpy()[idx],
                                        minlength=len(design.stratum))
                    total = Domain(float(units.sum()), units, cell.n, cell.psus)
                    if field == "pay":
                        wages = total
                    yield *key, f"{b}_{field}", *design.estimate(total)
                    if field != "pay":
                        yield *key, f"{b}_{field}Rate", *design.estimate(total, wages)
                yield *key, f"{b}_count", *design.estimate(cell)
