"""ENAHO anual. Tasas sobre PET, PEA u ocupados y totales expandidos."""
import numpy as np
import pandas as pd
from common import CODES, ENAHO, require
from design import Design


def annual_sample(year):
    fields = ("anio edad sexo area departamento status formal cuenta patron independiente "
              "asalariado tamano peso he_estrato he_upm p512a p512b p514 p517")
    d = pd.read_csv(ENAHO / f"personas_{year}.csv", usecols=fields.split(),
                    float_precision="round_trip")
    require(d.anio.eq(year).all() and d.edad.between(14, 120).all()
            and d.peso.gt(0).all() and np.isfinite(d.peso).all()
            and d.sexo.isin((1, 2)).all() and d.area.isin((0, 1)).all()
            and set(d.departamento) == set(range(1, 26))
            and d.status.dropna().isin((1, 2, 3)).all()
            and d.formal[d.status == 1].isin((0, 1)).all()
            and d.independiente.eq(d.cuenta + d.patron).all(),
            f"{year}: revisar clasificación, edades, ponderadores y geografía")
    # P515 recupera actividades omitidas en P514. Se registra una categoría
    # en P517 también para ocupaciones secundarias sin pago.
    occ = d.status.eq(1)
    require(d.loc[occ, "p514"].isin([1, 2]).all() and
            d.loc[occ, "p517"].dropna().isin(range(1, 8)).all() and
            d.loc[occ & d.p514.eq(1), "p517"].notna().all(),
            f"{year}: revisar el flujo P514–P517")
    return d


def measures(d):
    # Las tasas sobre PET excluyen situación laboral desconocida. Los conteos
    # son sumas de factores, los demás indicadores son porcentajes por dominio.
    status = d.status.to_numpy()
    pet = np.isfinite(status)
    employed = status == 1
    active = employed | (status == 2)
    informal = employed & d.formal.eq(0).to_numpy()
    formal = employed & d.formal.eq(1).to_numpy()
    salaried = employed & d.asalariado.eq(1).to_numpy()
    salaried_formal = salaried & formal
    salaried_informal = salaried & informal
    independent = employed & d.independiente.eq(1).to_numpy()
    second = d.p517.isin(range(1, 8)).to_numpy()
    small = d.tamano.eq(1).to_numpy() & d.p512b.between(2, 5).to_numpy()
    large = d.tamano.isin((3, 4, 5)).to_numpy()
    return {
        "informal": (informal, employed),
        "participacion": (active, pet),
        "ocupacion": (employed, pet),
        "desempleo": (status == 2, active),
        "acceso": (formal, pet),
        "secundaria": (second, employed),
        "cuenta": (d.cuenta.eq(1).to_numpy(), employed),
        "asalariado": (salaried, employed),
        "independiente": (independent, employed),
        "patron": (d.patron.eq(1).to_numpy(), employed),
        "informal_asalariado": (informal, salaried),
        "informal_independiente": (informal, independent),
        "mujeres": (d.sexo.eq(2).to_numpy(), employed),
        "empleados": (None, employed),
        "informales": (None, informal),
        "formales": (None, formal),
        "n_asal_formal": (None, salaried_formal),
        "n_asal_informal": (None, salaried_informal),
        "n_independiente": (None, independent),
        "n_secundaria": (None, employed & second),
        "peso": (informal & d.area.eq(0).to_numpy(), employed),
        "informal_2a5": (informal, salaried & small),
        "informal_51mas": (informal, salaried & large),
        # La participación se estima sobre todos los ocupados. Su varianza
        # incorpora el denominador aleatorio, a diferencia del total de personas.
        "s_asal_formal": (salaried_formal, employed),
        "s_asal_informal": (salaried_informal, employed),
    }


def results(years):
    for year in years:
        d = annual_sample(year)
        design = Design(d)
        metrics = measures(d)
        metrics["s_independiente"] = metrics["independiente"]
        urban = d.area.eq(0).to_numpy()
        ages = {"all": d.edad.ge(14).to_numpy(), "young": d.edad.between(15, 29).to_numpy(),
                "adult": d.edad.ge(30).to_numpy()}
        for code in CODES:
            region = np.arange(len(d)) if code == "00" else np.flatnonzero(d.departamento == int(code))
            for area, idx in (("total", region), ("urban", region[urban[region]])):
                for age, mask in ages.items():
                    selected = idx[mask[idx]]
                    for name, (numerator, eligible) in metrics.items():
                        if name == "peso" and area == "urban":
                            continue
                        base = selected[eligible[selected]]
                        cell = base if numerator is None else base[numerator[base]]
                        den = None if numerator is None else design.domain(base)
                        stats = design.estimate(design.domain(cell), den, suppress_counts=True)
                        yield year, code, area, age, name, *stats
