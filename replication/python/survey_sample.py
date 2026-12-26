"""Muestras y remuestreo conjunto de UPM para las brechas del año 2025."""
import os
from types import SimpleNamespace

# Una sola hebra BLAS por tarea de remuestreo.
for env in ("OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS", "OMP_NUM_THREADS"):
    os.environ[env] = "1"

import numpy as np
import pandas as pd

from common import EPEN, ENAHO, require

REPS, SEED = 499, 24122026
CONTRASTS = ("formal", "gender", "salaried")
MODELS = ("sector", "base")
DESIGN = {"epen": [4342, 4712, 1133, 707, 1050, 220, 564, 326],
          "enaho": [1028, 1074, 480, 449, 783, 273, 897, 375]}


def draws(survey):
    """Rao–Wu. Extraer m-1 veces con reposición en cada estrato de m UPM."""
    sizes = DESIGN[survey]
    results = np.ones((REPS + 1, sum(sizes)))
    for rep in range(REPS):
        rng = np.random.default_rng([SEED, rep])
        offset = 0
        for m in sizes:
            counts = np.bincount(rng.integers(m, size=m-1), minlength=m)
            results[rep+1, offset:offset+m] = counts * (m / (m-1))
            offset += m
    return results


def seed_table():
    """Estados iniciales para el generador PCG64 del programa auxiliar de Stata."""
    for rep in range(REPS):
        state = np.random.default_rng([SEED, rep]).bit_generator.state["state"]
        yield f"{rep},{state['state']:032x},{state['inc']:032x}"


def experience(age, level, year, grade):
    primary = grade.fillna(year)
    school = np.select([
        level.isin([1, 2]), level.eq(3) & primary.between(0, 5), level.eq(4),
        level.eq(5) & year.between(1, 4), level.eq(6),
        level.between(7, 10) & year.between(1, 7), level.eq(11) & year.between(1, 4),
    ], [0, primary, 6, 6 + year, 11, 11 + year, 16 + year], default=np.nan)
    return np.where(school <= age, np.maximum(age - school - 6, 0), np.nan)


def load(survey):
    ep = survey == "epen"
    path = EPEN / "entrevistas_2025.csv" if ep else ENAHO / "personas_2025.csv"
    extra = ("ocup300 informal_p c310 c309_cod c366 c366_1 c366_2 ingtotp c318_t"
             if ep else "ocu500 ocupinf p507 p506r4 p301a p301b p301c p513t p523 p524a1 p513a1 p513a2 p207")
    unit = "conglomerado" if ep else "conglome"
    fields = "estrato departamento edad sexo mes peso".split() + [unit] + extra.split()
    d = pd.read_csv(path, usecols=fields, float_precision="round_trip", dtype={unit: str})
    # El conjunto de UPM de 2025 coincide con el del archivo íntegro del INEI.
    d["psu"], keys = pd.factorize(pd.MultiIndex.from_frame(d[["estrato", unit]]), sort=True)
    counts = np.bincount(keys.get_level_values(0).to_numpy(int))[1:]
    require(counts.tolist() == DESIGN[survey], f"Revisar marco muestral {survey}")
    if ep:
        d = d[d.ocup300 == 1].copy()
        d["income"] = d.ingtotp
        d["hours"] = d.c318_t
        d["formal"] = d.informal_p == 2
        d["employee"] = d.c310.isin([3, 6, 7])
        level = d.c366.where(d.c366 < 7, d.c366 - 1).mask(d.c366 == 7, 12)
        d["experience"] = experience(d.edad, level, d.c366_1, d.c366_2)
        division = d.c309_cod // 100
    else:
        d["income"] = d.p524a1 * d.p523.map({1: 260, 2: 52, 3: 24, 4: 12}) / 12
        d = d[(d.ocu500 == 1) & d.p507.isin([3, 4, 6]) & d.p301a.notna()
              & ~d.p524a1.isin([99999, 999999, 9999999]) & d.income.gt(0)].copy()
        d["formal"] = d.ocupinf == 2
        d["hours"] = d.p513t
        d["employee"] = True
        d["sexo"] = d.p207
        level = d.p301a
        d["experience"] = experience(d.edad, level, d.p301b, d.p301c)
        tenure = d.p513a1 + d.p513a2 / 12
        d["tenure"] = tenure.where(d.p513a1.between(0, 98) & d.p513a2.between(0, 11) & tenure.le(d.edad))
        division = d.p506r4 // 100
    d["education"] = np.select([level.isin([1, 2, 3, 4, 12]), level.isin([5, 6]),
                                level.isin([7, 8])], [1, 2, 3], default=4)
    d["sector"] = np.select([division.between(1, 9), division.between(10, 33), division.between(41, 43),
                             division.between(45, 47)], [1, 2, 3, 4], default=5)
    d["urban"] = d.estrato <= 5
    return d


def sample(data, contrast, model):
    frame = data[data.employee] if contrast == "salaried" else data
    a = frame.sexo.eq(1) if contrast == "gender" else frame.formal
    paid = frame.income.gt(0)
    coverage = {}
    for side, mask in (("a", a), ("b", ~a)):
        all_rows, observed = frame[mask], frame[mask & paid]
        def pct(x):
            return 100 * np.average(x, weights=all_rows.peso)
        coverage[side] = dict(n=len(observed), psus=observed.psu.nunique(), people=observed.peso.sum(),
                              zeroPct=pct(all_rows.income.eq(0)), missingPct=pct(all_rows.income.isna()),
                              negativePct=pct(all_rows.income.lt(0)))
    d = frame[paid]
    age = (d.edad - 40) / 10
    cols, blocks = [np.ones(len(d)), age, age**2], ["intercept", "age", "age"]

    def indicators(values, name):
        for code in sorted(values.unique())[1:]:
            blocks.append(name)
            cols.append(values == code)

    indicators(d.education, "education")
    if contrast != "gender":
        cols.append(d.sexo == 2)
        blocks.append("sex")
    cols.append(d.urban)
    blocks.append("urban")
    indicators(d.departamento, "department")
    indicators(d.mes, "month")
    if model == "sector":
        indicators(d.sector, "sector")
    return SimpleNamespace(w=d.peso.to_numpy(float), a=a[paid].to_numpy(bool), X=np.column_stack(cols),
                           blocks=blocks, psu=d.psu.to_numpy(), income=d.income.to_numpy(float),
                           coverage=coverage, hours=d.hours.to_numpy(float), years=d.experience.to_numpy(float),
                           tenure=d.tenure.to_numpy(float) if "tenure" in d else None)
