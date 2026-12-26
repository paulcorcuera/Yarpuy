"""Tasas y medias trimestrales por mes de entrevista. Los totales son anuales."""
from importlib import import_module
import numpy as np
from epen_design import read, regions, Survey

FIELDS = """c317 c317a c318_t c328_t c364_1 c364_2 c364_3 c364_4
ingtrabw ingtotp i345_1 i348 d347_t d350""".replace("\n", " ")


def measures(df, year, prices):
    # Se excluyen respuestas sin condición de actividad conocida del denominador PET.
    status = df.ocup300.to_numpy()
    pet = np.isin(status, [1, 2, 3, 4])
    active = np.isin(status, [1, 2])
    employed = status == 1
    informal = df.informal_p.to_numpy() == 1
    formal = df.informal_p.to_numpy() == 2
    if not np.all((formal | informal)[employed]):
        raise ValueError(f"{year}: ocupados sin clasificación de informalidad")
    category = df.c310.to_numpy()
    paid = np.isin(category, [3, 6, 7])
    independent = np.isin(category, [1, 2])
    classified = employed & np.isin(category, range(1, 11))
    groups = {
        "asal_formal": employed & paid & formal,
        "asal_informal": employed & paid & informal,
        "independiente": employed & independent,
    }
    size = df.c317.to_numpy()
    pension = df[["c364_1", "c364_2", "c364_3", "c364_4"]].to_numpy()
    main = df.c318_t.to_numpy()
    extra = df.c328_t.to_numpy()
    second = (extra > 0) & (extra <= 168)
    hours = main + np.where(second, extra, 0)
    income = df.ingtrabw.to_numpy(dtype=float)
    positive = employed & (income > 0)
    # La entrevista de enero refiere ingresos de diciembre del año anterior.
    month = df.mes.to_numpy(dtype=int)
    factors = prices.loc[year * 12 + month - 1, ["factor_national", "factor_lima"]].to_numpy()
    if not (np.isfinite(factors) & (factors > 0)).all():
        raise ValueError(f"{year}: IPC incompleto")

    # (variable, dominio). Los booleanos son porcentajes y None suma ponderadores.
    common = {
        "informal": (informal, employed),
        "participacion": (active, pet),
        "ocupacion": (employed, pet),
        "desempleo": (status == 2, active),
        "acceso": (formal & employed, pet),
        "cuenta": (category == 2, classified),
        "asalariado": (paid, classified),
        "independiente": (independent, classified),
        # Cada participación se estima directamente sobre todos los ocupados,
        # incluidos quienes quedan fuera de los tres grupos. El IC y la
        # precisión corresponden a la proporción, no al recuento del grupo.
        **{f"s_{key}": (member, employed) for key, member in groups.items()},
        "patron": (category == 1, classified),
        "informal_asalariado": (informal, employed & paid),
        "informal_independiente": (informal, employed & independent),
        "mujeres": (df.sexo.to_numpy() == 2, employed & df.sexo.notna().to_numpy()),
        "pension": ((pension == 1).any(axis=1), employed & np.isfinite(pension).all(axis=1)),
        "secundaria": (second, employed),
        "horas": (hours, employed & (main >= 0) & (hours <= 168)),
        "ingreso": (income, positive),
        "ingreso_nac": (income * factors[:, 0], positive),
        "ingreso_lima": (income * factors[:, 1], positive),
    }
    # Mismos componentes que en Mi ingreso. La media es condicional a
    # ingresos positivos en el concepto elegido, no a tener dos empleos.
    components = {
        "ingreso_principal": df.ingtotp.to_numpy(dtype=float),
        "ingreso_secundario": df[["i345_1", "i348", "d347_t", "d350"]].sum(
            axis=1, min_count=1).to_numpy(dtype=float),
    }
    for key, values in components.items():
        valid = employed & np.isfinite(values) & (values > 0)
        common[key] = (values, valid)
        common[key + "_nac"] = (values * factors[:, 0], valid)
        common[key + "_lima"] = (values * factors[:, 1], valid)
    annual = {
        "empleados": (None, employed),
        "informales": (None, employed & informal),
        "formales": (None, employed & formal),
        **{f"n_{key}": (None, member) for key, member in groups.items()},
        "n_secundaria": (None, employed & second),
        "peso": (informal & (df.area.to_numpy() == 1), employed),
        "informal_2a5": (informal, employed & paid & (size == 1) & df.c317a.between(2, 5).to_numpy()),
        "informal_51mas": (informal, employed & paid & np.isin(size, [3, 4, 5])),
    }
    return common, annual




def results(years):
    p = import_module("01_prices").calendar()
    prices = p.set_index(p.year * 12 + p.month)
    for year in years:
        if year not in range(2022, 2026):
            continue
        df = read(year, FIELDS)
        design = Survey(df)
        common, annual = measures(df, year, prices)
        quarter = df.trimestre.to_numpy()
        groups = {"all": None, "young": df.edad.between(15, 29).to_numpy(),
                  "adult": df.edad.ge(30).to_numpy()}
        for code, area, rows in regions(df):
            for q in range(5):
                period = f"{year}Q{q}" if q else str(year)
                idx = rows[quarter[rows] == q] if q else rows
                for group, mask in groups.items():
                    subset = idx if mask is None else idx[mask[idx]]
                    for name, (values, eligible) in (common if q else common | annual).items():
                        if name == "peso" and area == "urban":
                            continue
                        stats = design.estimate(subset, values, eligible, group != "all")
                        yield period, code, area, group, name, *stats
