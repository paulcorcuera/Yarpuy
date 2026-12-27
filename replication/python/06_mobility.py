"""Movilidad laboral. El año solicitado es el de la segunda entrevista."""
import numpy as np
import pandas as pd

from common import ENAHO, EPEN, KEY, require

ORIGIN = "edad sexo area estado he_upm".split()
PROFILES = "ingreso horas_pri".split()


def read(path, fields):
    return pd.read_csv(path, usecols=fields, dtype={"llave_panel": str}, float_precision="round_trip")


def education(d, level, year, grade):
    primary = grade.fillna(year)
    school = np.select([
        level.isin([1, 2]), level.eq(3) & primary.between(0, 5), level.eq(4),
        level.eq(5) & year.between(1, 4), level.eq(6),
        level.between(7, 10) & year.between(1, 7), level.eq(11) & year.between(1, 4),
    ], [0, primary, 6, 6 + year, 11, 11 + year, 16 + year], default=np.nan)
    d["school"] = np.where(school <= d.edad, school, np.nan)
    d["experience"] = (d.edad - d.school - 6).clip(lower=0)
    d["horas_pri"] = d.horas_pri.where(d.horas_pri.between(1, 168))
    d["ingreso"] = d.ingreso.where(d.ingreso.gt(0))


def enaho(year, baseline=()):
    # La llave puede cambiar en el segundo año. Se usa el factor longitudinal
    # del panel y se conservan las características de la entrevista de origen.
    extra = "p301a p301b p301c p513a1 p513a2".split() + PROFILES if year == 2024 else []
    base = read(ENAHO / f"personas_{year}.csv", [*KEY, *ORIGIN, *extra, *baseline])
    base = base[base.sexo.isin([1, 2])].copy()
    if year == 2024:
        education(base, base.p301a, base.p301b, base.p301c)
        tenure = base.p513a1 + base.p513a2 / 12
        base["tenure"] = tenure.where(base.p513a1.between(0, 98) & base.p513a2.between(0, 11)
                                      & tenure.le(base.edad))
    fields = "peso mes_o mes_d estado_o estado_d formal_o formal_d".split()
    links = read(ENAHO / f"panel_{year}_{year+1}.csv", [k + "_o" for k in KEY] + fields)
    rename = {k + "_o": k for k in KEY}
    d = links.rename(columns={**rename, "estado_d": "destination", "formal_o": "formal"})
    d = d.merge(base, how="left", on=KEY, validate="1:1")
    require(d.edad.notna().all() and d.estado.fillna(0).eq(d.estado_o.fillna(0)).all(),
            f"Panel ENAHO {year} incompatible")
    return base, {"waves": d, "month": d[d.mes_o == d.mes_d],
                  "quarter": d[(d.mes_o-1)//3 == (d.mes_d-1)//3]}


def epen(year, baseline=()):
    # Una persona aporta solo la primera entrevista. El panel exige coincidencia
    # exacta del mes. En estos años coincide con el corte del mismo trimestre.
    keys = ["llave_panel", "trimestre"]
    extra = ["formal", "c366", "c366_1", "c366_2", *PROFILES] if year == 2024 else []
    base = read(EPEN / f"entrevistas_{year}.csv", keys + ["mes", *ORIGIN, *extra, *baseline])
    base = base.sort_values("mes", kind="stable").drop_duplicates("llave_panel").copy()
    base["area"] = base.area - 1
    if year == 2024:
        level = base.c366.where(base.c366 < 7, base.c366 - 1).mask(base.c366 == 7, 12)
        education(base, level, base.c366_1, base.c366_2)
    fields = "peso_o mes_o mes_d estado_o estado_d".split()
    links = read(EPEN / f"panel_{year}_{year+1}.csv", keys + fields)
    d = links.rename(columns={"peso_o": "peso", "estado_d": "destination"})
    d = d.merge(base, how="left", on=keys, validate="1:1")
    require(d.mes_o.eq(d.mes_d).all() and d.mes_o.eq(d.mes).all()
            and d.estado.fillna(0).eq(d.estado_o.fillna(0)).all(), f"Panel EPEN {year} incompatible")
    if "formal" in base:
        end = read(EPEN / f"entrevistas_{year+1}.csv", keys + ["formal"])
        d = d.merge(end.rename(columns={"formal": "formal_d"}), on=keys, how="left",
                    validate="1:1", indicator=True)
        require(d.pop("_merge").eq("both").all(), f"Destinos EPEN {year+1} incompletos")
    return base, {"month": d}


def domains(d):
    return {"total": d, "urban": d[d.area == 0], "rural": d[d.area == 1],
            "men": d[d.sexo == 1], "women": d[d.sexo == 2],
            "young": d[d.edad < 25], "prime": d[d.edad.between(25, 54)],
            "older": d[d.edad >= 55]}


def supported(d):
    return (len(d) >= 100 and d.he_upm.nunique() >= 30
            and d.peso.sum()**2 >= 50*(d.peso**2).sum())


def item(key, name, n, value, num=None, den=None, flag=False):
    return (*key, name, n, num, den, value, None, None, None, int(flag))


def matrix(key, d):
    for i in range(1, 7):
        row = d[d.estado == i]
        label = f"o{i}"
        if not supported(row):
            yield item(key, label, len(row), None, flag=True)
            continue
        w = row.peso.to_numpy(float)
        total = w.sum()
        yield item(key, label, len(row), total)
        dest = row.destination.to_numpy(int) - 1
        counts = np.bincount(dest, minlength=6)
        mass = np.bincount(dest, weights=w, minlength=6)
        require(len(mass) == 6 and abs(mass.sum()/total - 1) < 1e-10, "Destinos incompletos")
        # Evitar identificar una sola celda pequeña por diferencia con 100%.
        hidden = (counts > 0) & (counts < 5)
        if hidden.any() and (hidden.sum() == 1 or counts[hidden].sum() < 5):
            other = np.flatnonzero(counts >= 5)
            hidden[other[counts[other].argmin()]] = True
        for j in range(6):
            rate = None if hidden[j] else 100 * mass[j] / total
            yield item(key, f"{label}_d{j+1}", counts[j], rate, mass[j], total,
                       hidden[j] or counts[j] < 20)
        pooled = mass[hidden].sum()
        yield item(key, label + "_pooled", counts[hidden].sum(), 100 * pooled / total, pooled, total)


def summary(d, field):
    sub = d.dropna(subset=[field])
    if not supported(sub):
        return None
    x, w = sub[field].to_numpy(float), sub.peso.to_numpy(float)
    if field == "ingreso":
        order = np.argsort(x)
        value = x[order][np.searchsorted(np.cumsum(w[order]), w.sum()/2)]
    elif field in ("sexo", "area"):
        ones = x == (2 if field == "sexo" else 1)
        if min(ones.sum(), (~ones).sum()) < 5:
            return None
        value = 100 * np.average(ones, weights=w)
    else:
        value = np.average(x, weights=w)
    return len(sub), value


def model(key, tag, arms, terms):
    """Brecha de ingreso inicial. Mismos casos para la diferencia bruta y el ajuste."""
    samples = [arm.dropna(subset=terms+["ingreso"]) for arm in arms]
    if not all(map(supported, samples)):
        return
    d = pd.concat(samples)
    nm, ns = map(len, samples)
    moved = (np.arange(len(d)) < nm).astype(float)
    y = np.log(d.ingreso.to_numpy(float))
    w = d.peso.to_numpy(float)
    x = d[terms].to_numpy(float)
    x -= np.average(x, weights=w, axis=0)
    x /= np.maximum(x.std(0), 1e-10)
    squares = [terms.index(k) for k in ("experience", "tenure") if k in terms]
    x = np.column_stack([np.ones(len(d)), moved, x, x[:, squares]**2])
    weighted = x*np.sqrt(w[:, None])
    coef, _, rank, sv = np.linalg.lstsq(weighted, y*np.sqrt(w), rcond=None)
    if rank < x.shape[1] or sv[-1] < 1e-8*sv[0]:
        return
    raw = np.average(y[:nm], weights=w[:nm]) - np.average(y[nm:], weights=w[nm:])
    clusters, ids = np.unique(d.he_upm, return_inverse=True)
    g, n = len(clusters), len(d)
    contrast = np.linalg.solve(weighted.T@weighted, np.eye(rank)[:, 1])
    influence = (x @ contrast)*w*(y-x@coef)
    score = np.bincount(ids, weights=influence)
    se = np.sqrt((score@score) * (g/(g-1)) * ((n-1)/(n-rank)))
    adjusted, lo, hi = 100*np.expm1([coef[1], coef[1]-1.96*se, coef[1]+1.96*se])
    yield item(key, tag+"_raw", nm, 100*np.expm1(raw), ns, g)
    yield *key, tag+"_adjusted", nm, ns, g, adjusted, se, lo, hi, 0


def profiles(key, d, group):
    both = d[d.estado.le(4) & d.destination.le(4)]
    require(both.formal.isin([0, 1]).all() and both.formal_d.isin([0, 1]).all(),
            "Clasificación de formalidad incompleta")
    wage = both[both.estado.le(2) & both.destination.le(2)]
    terms = ["school", "experience", "horas_pri"]
    if "tenure" in d:
        terms.append("tenure")
    if group not in ("men", "women"):
        terms.append("sexo")
    if group not in ("urban", "rural"):
        terms.append("area")
    for sample, names in [(both, ("if", "fi")), (wage, ("wageIF", "wageFI"))]:
        for formal, tag in enumerate(names):
            base = sample[sample.formal == formal]
            arms = [base[base.formal_d != formal], base[base.formal_d == formal]]
            ok = all(map(supported, arms))
            yield item(key, tag, len(arms[0]), 1 if ok else None, len(arms[1]), flag=not ok)
            if not ok:
                continue
            for field in ["ingreso", "edad", *terms]:
                stats = [summary(arm, field) for arm in arms]
                if all(stats):
                    for name, stat in zip(("movers", "stayers"), stats):
                        yield item(key, f"{tag}_{field}_{name}", *stat)
            yield from model(key, tag, arms, terms)


def results(years):
    for end in years:
        if end not in range(2008, 2026):
            continue
        year = end - 1
        for survey in (enaho, epen):
            if survey is epen and year < 2022:
                continue
            base, windows = survey(year)
            initial = domains(base)
            for window, pairs in windows.items():
                require(pairs.peso.gt(0).all() and np.isfinite(pairs.peso).all(), "Pesos del panel")
                for group, linked in domains(pairs).items():
                    key = year, "00", window, survey.__name__+"_"+group
                    d = linked.dropna(subset=["estado", "destination"])
                    require(len(d) <= len(linked) <= len(initial[group]), "Cobertura del panel")
                    for name, n in (("base", len(initial[group])), ("linked", len(linked)), ("n", len(d))):
                        yield item(key, name, n, n)
                    yield from matrix(key, d)
                    if year == 2024:
                        yield from profiles(key, d, group)
