"""Una fila por trabajador y febrero, con el empleador principal del año."""
import numpy as np
import pandas as pd

from common import PLAME, REF, WORK, require


IDS = ["uuid_trabajador", "uuid_empresa"]


def dictionary(name, key, value):
    codes = pd.read_csv(REF / f"payroll_{name}.csv")
    require(codes[key].is_unique, name)
    return dict(zip(codes[key], codes[value]))


def sectors():
    codes = dictionary("industries", "sector_economico", "sector")
    codes.update({"NO DETERMINADO": 0, "": 0})
    return codes


def february(year, factor):
    selected = pd.read_csv(PLAME / f"febrero_{year}.csv", dtype={k: "str" for k in IDS},
                           usecols=[*IDS, "anio", "febrero", "primero_anual"],
                           float_precision="round_trip", keep_default_na=False)
    selected = selected.loc[selected.primero_anual.eq(1)]
    require(selected.anio.eq(year).all() and selected.uuid_trabajador.is_unique, year)
    labels = {
        "sexo": {"MUJER": 0, "HOMBRE": 1, "NO DETERMINADO": -1},
        "rango_edad": dictionary("age", "rango_edad", "age"),
        "nivel_educativo": dictionary("education", "nivel_educativo", "school"),
        "sector_economico": sectors(),
    }
    types = {k: "category" for k in labels}
    types.update({k: "str" for k in IDS})
    types.update(mes="int32", remuneracion="float64", elegible="int8")
    raw = pd.read_csv(PLAME / f"puestos_{year}02.csv", usecols=list(types), dtype=types,
                      float_precision="round_trip", keep_default_na=False, na_values={"remuneracion": [""]})
    require(raw.mes.eq(100 * year + 2).all(), year)
    cap = raw.remuneracion.max()
    d = selected.merge(raw.loc[raw.elegible.eq(1)], on=IDS, how="left", validate="one_to_one")
    require(d.febrero.gt(0).all() and d.remuneracion.eq(d.febrero).all(), "Verificar pago y empleador")
    for col, name in zip(labels, ("male", "age", "school", "reported")):
        d[name] = d[col].map(labels[col]).astype("int8")
    d["capped"] = d.febrero.eq(cap)
    d["income"] = d.febrero * factor
    d["year"] = year
    return d.sort_values("uuid_trabajador")[
        [*IDS, "year", "male", "age", "school", "reported", "income", "capped"]]


def panel(years):
    p = pd.read_csv(WORK / "calendar.csv", float_precision="round_trip")
    factors = p.loc[p.month.eq(2)].set_index("year").factor_jun26
    selected = pd.concat([february(y, factors[y]) for y in years], ignore_index=True)
    # Los códigos numéricos conservan el orden textual y no salen del proceso.
    for key, name in zip(IDS, ("worker", "firm")):
        selected[name] = pd.factorize(selected.pop(key), sort=True)[0].astype("int32")
    return selected


def gender_panel(d):
    # Moda entre sectores informados. Incluye todos los registros antes de filtrar sexo.
    observed = d[d.reported.gt(0)].groupby(["firm", "reported"]).size().rename("jobs").reset_index()
    top = observed.sort_values(["jobs", "reported"], ascending=[False, True]).drop_duplicates("firm")
    d["sector"] = d.firm.map(top.set_index("firm").reported).fillna(0).astype("int8")
    unknown = d.male.lt(0)
    exclusions = {y: (int((unknown & d.year.eq(y)).sum()), 0) for y in d.year.unique()}
    d = d[~unknown].copy()
    require(d.groupby("worker").male.nunique().max() == 1, "Revisar discrepancias de sexo")
    # La división aleatoria opera sobre el orden de primera aparición en los febreros.
    for col in ("worker", "firm"):
        d[col] = pd.factorize(d[col], sort=False)[0].astype(np.int32)
    d.attrs["exclusions"] = exclusions
    return d


def records(period, group, values):
    for key, value in values.items():
        if isinstance(value, dict):
            yield from records(period, f"{group}.{key}", value)
        else:
            yield period, "00", "total", group, key, None, None, None, value, None, None, None, 0
