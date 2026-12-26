"""Serie nacional de ingresos positivos y composición del empleo por rama CIIU."""
import numpy as np
from common import require
from enaho_profiles import Sample, annual, domains, profile, value


def branch(division):
    # CIIU Rev. 4 a dos dígitos. Las divisiones sin asignar permanecen fuera.
    groups = [[(1, 3)], [(5, 9)], [(10, 33)], [(41, 43)], [(45, 47)], [(49, 53)],
              [(55, 56), (58, 66), (68, 75), (77, 82), (84, 88), (90, 99)], [(35, 39)]]
    out = np.full(len(division), -1, dtype=int)
    for i, intervals in enumerate(groups):
        for first, last in intervals:
            out[(division >= first) & (division <= last)] = i
    return out


def earnings_year(d, year):
    employed = d.status == 1
    paid = employed & (d.ingreso > 0)
    excluded = (d.libre == 1, (d.libre == 0) & (d.ingreso == 0),
                d.ingreso < 0, np.isnan(d.ingreso))
    require((paid.sum() + sum((employed & e).sum() for e in excluded) == employed.sum())
            and np.isin(d.estado[paid], [1, 2, 3]).all(), "Base de ingresos")
    for j, mask in enumerate(excluded):
        yield value((year, "00", "total", "exclusions"), str(j), int((employed & mask).sum()))
    for i in range(4):
        ix = np.flatnonzero(paid if i == 3 else paid & (d.estado == i + 1))
        sample = Sample(d, ix)
        require(sample.ok, f"{year}: base de perceptores")
        key = year, "00", "total", "paid." + str(i)
        yield sample.count(key, "workers")
        for scale in ("lima", "national"):
            if year < 2013 and scale == "national":
                continue
            y = getattr(d, scale)[ix]
            yield sample.mean(key, scale + "_mean", y)
            yield value(key, scale + "_median", sample.median(y))


def shares(d, key, ix, group, count):
    sample = Sample(d, ix)
    yield sample.count(key, "workers")
    if sample.ok:
        for i in range(count):
            yield sample.mean(key, str(i), 100. * (group[ix] == i), True)


def results(years):
    for year in years:
        d = annual(year)
        yield from earnings_year(d, year)
        if year < 2013:
            continue
        employed = d.status == 1
        industry = branch(d.division)
        category = np.where(np.isin(d.estado, [1, 2, 3]), d.estado - 1, 3)
        require((industry[employed] >= 0).all(), "CIIU no asignada")
        for code, area, ix in domains(d, employed, rural=True):
            where = year, code, area
            for j in range(5):
                group = ix if j == 0 else ix[category[ix] == j - 1]
                yield from shares(d, (*where, f"mix.{j}"), group, industry, 8)
            for i in range(8):
                group = ix[industry[ix] == i]
                yield from shares(d, (*where, f"within.{i}"), group, category, 4)
            for i in range(9 if area == "rural" else 8):
                group = ix if i == 8 else ix[industry[ix] == i]
                for j in range(3):
                    sample = Sample(d, group[category[group] == j])
                    if sample.ok:
                        name = ("all" if i == 8 else str(i)) + "." + str(j)
                        yield from profile(d, (*where, "profile." + name), sample)
