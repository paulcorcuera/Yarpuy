"""Perfil inicial por transición entre dos entrevistas anuales de la misma persona."""
from importlib import import_module

import numpy as np

from common import require

panel = import_module("06_mobility")
PAIRS = (("informal", "formal"), ("wage", "independent"),
         ("wageInformal", "wageFormal"), ("wageInformal", "independent"))


def membership(status, formal):
    # La formalidad del empleo se observa incluso para algunas personas sin
    # categoría ocupacional. Las comparaciones de asalariados sí exigen categoría.
    return dict(informal=formal.eq(0), formal=formal.eq(1), wage=status.isin([1, 2]),
                independent=status.eq(3), wageInformal=status.eq(2), wageFormal=status.eq(1))


def groups(d):
    start = membership(d.estado, d.formal)
    end = membership(d.destination, d.formal_d)
    for a, b in PAIRS:
        yield a, b, start[a] & end[b]
        yield b, a, start[b] & end[a]
    # Reutilizar, p. ej., el mismo grupo de independientes que permanecen
    # al comparar con quienes pasan a asalariados o a asalariados informales.
    for a in start:
        yield a, a, start[a] & end[a]


def characteristics(d):
    valid = d.nivel.between(1, 11)
    yield "age", d.edad
    yield "female", (100. * d.sexo.eq(2)).where(d.sexo.isin([1, 2]))
    if "p209" in d:
        yield "married", (100. * d.p209.eq(2)).where(d.p209.between(1, 6))
    yield "secondary", (100. * d.nivel.ge(6)).where(valid)
    yield "higher", (100. * d.nivel.isin([8, 10, 11])).where(valid)
    yield "hours", d.horas.where(d.horas.between(0, 168))
    yield "rural", (100. * d.area).where(d.area.isin([0, 1]))


def profiles(survey, year, d):
    require(d.peso.gt(0).all() and np.isfinite(d.peso).all() and d.he_upm.notna().all(),
            f"Peso o conglomerado inválido en {survey} {year}")
    for a, b, mask in groups(d):
        key = year, "00", "total", f"{survey}:{a}:{b}"
        arm = d[mask]
        ok = panel.supported(arm)
        yield panel.item(key, "n", len(arm), len(arm) if ok else None, flag=not ok)
        for metric, series in characteristics(arm):
            x = series.dropna()
            sample = arm.loc[x.index]
            num, den = (x * sample.peso).sum(), sample.peso.sum()
            publish = ok and panel.supported(sample)
            if metric not in ("age", "hours"):
                publish &= min(x.eq(0).sum(), x.eq(100).sum()) >= 5
            yield panel.item(key, metric, len(x), num / den if publish else None,
                             num, den, flag=not publish)


def results(years):
    for end in years:
        year = end - 1
        _, windows = panel.enaho(year, ("p209", "nivel", "horas"))
        yield from profiles("enaho", year, windows["waves"])
        if end >= 2023:
            _, windows = panel.epen(year, ("formal", "nivel", "horas"))
            yield from profiles("epen", year, windows["month"])
