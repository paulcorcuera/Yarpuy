"""Ingreso principal mensual y características de los tres grupos remunerados."""
import numpy as np
from enaho_profiles import GROUPS, SCALES, Sample, annual, domains, profile, value

GRID = np.arange(61)
WIDTH = 1.5


def density(y, weights, step):
    """Núcleo gaussiano con reflexión en cero. La base incluye la cola."""
    x = y / step
    show, reflect = x <= 60 + 9 * WIDTH, x <= 9 * WIDTH
    points = np.r_[x[show], -x[reflect]]
    mass = np.r_[weights[show], weights[reflect]]
    kernel = (GRID[:, None] - points) / WIDTH
    kernel = np.exp(-.5 * kernel**2)
    return (kernel * mass).sum(axis=1) * (100 / (np.sqrt(2*np.pi) * WIDTH * weights.sum()))


def distribution(key, sample, scale):
    y = getattr(sample.d, scale)[sample.ix]
    step = .1 if scale == "rmv" else 100
    yield sample.mean(key, scale + ".mean", y)
    yield value(key, scale + ".median", sample.median(y))
    tail = sample.w[y > 60 * step].sum()
    yield value(key, scale + ".tail", 100 * tail / sample.total)
    for i, point in enumerate(density(y, sample.w, step)):
        yield value(key, f"{scale}.density.{i}", point)
    if scale == "rmv":
        yield sample.mean(key, "rmv.below", 100. * (y < 1), True)
        order = np.argsort(y, kind="stable")
        stops = np.searchsorted(y[order], GRID / 10, side="right")
        cdf = np.r_[0., np.cumsum(sample.w[order])]
        for i, point in enumerate(100 * cdf[stops] / cdf[-1]):
            yield value(key, f"rmv.cdf.{i}", point)


def samples(years, net_income=None):
    """Compartir dominios y criterios de publicación con la acumulada en soles."""
    groups = GROUPS[:2] if net_income else GROUPS
    for year in years:
        d = annual(year, income_loader=net_income)
        for code, area, region in domains(d, np.isin(d.estado, [1, 2, 3])):
            ages = d.edad[region]
            for age, ix in (("all", region), ("young", region[(ages >= 15) & (ages <= 29)]),
                            ("adult", region[ages >= 30])):
                for i, name in enumerate(groups, start=1):
                    key = year, code, area, age + "." + name
                    group = ix[d.estado[ix] == i]
                    sample = Sample(d, group)
                    paid = Sample(d, group[d.ingreso[group] > 0]) if sample.ok else None
                    yield key, sample, paid


def results(years, net_income=None):
    for key, sample, paid in samples(years, net_income):
        if net_income:
            yield sample.count(key, "workers")
        else:
            yield from profile(sample.d, key, sample)
        if paid is not None:
            yield paid.count(key, "positiveWorkers")
            if paid.ok:
                for scale in SCALES:
                    yield from distribution(key, paid, scale)
