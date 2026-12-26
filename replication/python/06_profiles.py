"""Perfiles de actividad por edad y distribución de la jornada."""
import numpy as np
from common import require
from enaho_profiles import STATES, Sample, annual, domains, value

EMPLOYED = [0, 1, 2, 3, 6]
AGES = {"14": (14, 14), **{f"{i}-{i+4}": (i, i+4) for i in range(15, 65, 5)},
        "65+": (65, 120), "young": (15, 29), "adult": (30, 120),
        "30-59": (30, 59), "60+": (60, 120)}


def composition(key, d, ix, category):
    sample = Sample(d, ix)
    yield sample.count(key, "people")
    if sample.ok:
        for i in range(7):
            yield sample.mean(key, "population." + str(i), 100. * (category[ix] == i), True)
        jobs = ix[d.status[ix] == 1]
        sub = Sample(d, jobs)
        yield sub.count(key, "workers")
        if sub.ok:
            for i in EMPLOYED:
                yield sub.mean(key, "employment." + str(i), 100. * (category[jobs] == i), True)


def hours(key, d, ix, variable):
    ix = ix[np.isfinite(variable[ix])]
    sample = Sample(d, ix)
    yield sample.count(key, "workers")
    if sample.ok:
        h = variable[ix]
        yield sample.mean(key, "mean", h)
        yield value(key, "median", sample.median(h))
        # Las medias horas avanzan a la hora siguiente solo en el gráfico.
        bins = np.bincount(np.floor(h + .5).astype(int), weights=sample.w)
        for i in np.flatnonzero(bins):
            yield value(key, "mass." + str(i), 100 * bins[i] / sample.total)


def results(years):
    for year in years:
        d = annual(year, prices=False)
        known = np.isfinite(d.status)
        employed = d.status == 1
        category = np.where(np.isfinite(d.estado), d.estado - 1, 6)
        require(np.array_equal(known & np.isin(category, EMPLOYED), employed), "Estado de actividad")
        second = np.isin(d.p517, range(1, 8))
        require(not (employed & ~second & (d.i518 > 0)).any(), "Segunda ocupación")
        variables = {"main": d.horas_pri, "all": d.horas_pri + np.where(second, d.i518, 0)}
        for h in variables.values():
            valid = h[employed & np.isfinite(h)]
            require(valid.min() >= 0 and valid.max() <= 168 and (valid*2 % 1 == 0).all(), "Jornada")
        sex = {"all": known, "men": d.sexo == 1, "women": d.sexo == 2}
        ages = {key: (d.edad >= a) & (d.edad <= b) for key, (a, b) in AGES.items()}
        cuts = {**sex, **{k: ages[k] for k in ("young", "adult", "30-59", "60+")},
                **{k: category == i for i, k in enumerate(STATES[:4])},
                **{a+"-"+s: ages[a] & sex[s] for a in ("young", "adult") for s in ("men", "women")}}
        for code, area, ix in domains(d, known):
            for name, include in sex.items():
                group = ix[include[ix]]
                for age, mask in ages.items():
                    key = year, code, area, "age." + name + "." + age
                    yield from composition(key, d, group[mask[group]], category)
            jobs = ix[employed[ix]]
            for concept, h in variables.items():
                for name, mask in cuts.items():
                    key = year, code, area, "hours." + concept + "." + name
                    yield from hours(key, d, jobs[mask[jobs]], h)
