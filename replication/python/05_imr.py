"""IMR. Umbrales oficiales de 2024 y estimación trimestral de Yarpuy para 2025."""
import numpy as np
import pandas as pd
from common import ENAHO, EPEN, REF, require

ZONAS = {
    "d": ("Costa urbana", 2.17909247145581),
    "a": ("Costa rural", 2.20086288801968),
    "b": ("Sierra urbana", 2.22986474883282),
    "c": ("Sierra rural", 2.67432948007269),
    "e": ("Selva urbana", 2.44310335644009),
    "f": ("Selva rural", 3.15058704442043),
    "g": ("Lima Metropolitana y Callao", 2.14071026333959),
}
IPC = [f"i0{i}" for i in range(1, 9)]
PESOS = np.array([.051653352, .128665697, .033424569, .071395743,
                  .081773288, .055037355, .047420921]) / .469370927
CELDA = ["zona", "trimestre"]


def geografia(df):
    dom = df.dominio
    require(dom.between(1, 8).all() and df.estrato.between(1, 8).all(), "Revisar geografía")
    df["dpto"] = df.ubigeo.str[:2].astype(int).replace({7: 15})
    urbano = df.estrato.le(5)
    df["zona"] = np.select(
        [dom.le(3), dom.le(6), dom.eq(7)],
        [np.where(urbano, u, r) for u, r in ("da", "bc", "ef")], default="g")
    return df


def precios():
    folder = ENAHO.parents[1] / "data/raw/trimestral/2025/rutinas/Pobreza-2025_new/Bases"
    p = pd.read_stata(folder / "ipc-BASE-2009nh.dta", convert_categoricals=False)
    p["anio"] = p.iloc[:, 0].astype(int)
    p = p.loc[p.anio.between(2024, 2025)].copy()
    p["mes"] = p.mes.astype(int)
    p["dpto"] = p.ubigeo.str[:2].astype(int)
    require(not p.duplicated(["anio", "mes", "ubigeo"]).any()
            and p[IPC + ["ponderad"]].gt(0).all().all(), "Revisar índices de ciudades")
    # Programa 02 de las rutinas de pobreza. Dos departamentos incluyen dos ciudades.
    p[IPC] = p[IPC].astype(float).mul(p.ponderad, axis=0)
    mensual = p.groupby(["anio", "dpto", "mes"])[IPC + ["ponderad"]].sum().reset_index()
    require(set(mensual.dpto) == set(range(1, 26)) - {7}
            and len(mensual) == 2 * 24 * 12 and mensual.mes.between(1, 12).all()
            and np.allclose(mensual.ponderad, 1), "Cobertura incompleta del IPC")
    mensual["trimestre"] = (mensual.mes + 2) // 3
    return mensual


def hogares():
    frames = []
    for q in range(1, 5):
        data = pd.read_csv(ENAHO / f"hogares_2025_T{q}.csv", dtype={"ubigeo": str},
                           float_precision="round_trip")
        frames.append(data.loc[data.result.isin([1, 2])])
    return geografia(pd.concat(frames)).groupby(CELDA + ["dpto"], as_index=False).factor.sum()


def estimar():
    ipc = precios()
    base, anio = 2024, 2025
    s = pd.read_csv(ENAHO / "hogares_2024.csv", dtype={"ubigeo": str}, float_precision="round_trip")
    lineas = geografia(s)[["dpto", "zona", "linea", "linpe"]].drop_duplicates()
    require(len(lineas) == 82 and not lineas.duplicated(["dpto", "zona"]).any()
            and (lineas.linea > lineas.linpe).all() and lineas.linpe.gt(0).all(),
            f"Revisar líneas de Sumaria {base}")
    anual = ipc.loc[ipc.anio.eq(base)].groupby("dpto")[IPC].mean()
    trim = ipc.loc[ipc.anio.eq(anio)].groupby(["dpto", "trimestre"])[IPC].mean()
    razon = trim / anual
    ajuste = pd.DataFrame({
        "alimentos": razon.i01,
        "imr_estimado": razon[IPC[1:]] @ PESOS,
    })
    h = hogares().merge(lineas, on=["dpto", "zona"], how="left", validate="m:1")
    h = h.join(ajuste, on=["dpto", "trimestre"], validate="m:1")
    require(not h.isna().any().any(), "Faltan líneas o precios")
    h["peso"] = h.factor / h.groupby(CELDA).factor.transform("sum")
    coef = h.zona.map({k: v[1] for k, v in ZONAS.items()})
    h["valor"] = h.peso * coef * (h.linpe*h.alimentos + (h.linea-h.linpe)*h.imr_estimado)
    cells = h.groupby(CELDA).valor.sum()
    require(len(cells) == 28, "Faltan dominios")
    return cells


def results(years):
    # El anexo no incluye etiquetas de zona. Identificarlas por departamentos
    # de una sola zona en cada área y por el indicador metropolitano de Lima.
    anchors = {"a": (24, 2), "b": (3, 1), "c": (3, 2), "d": (24, 1),
               "e": (25, 1), "f": (25, 2), "g": (15, 1)}
    fields = "activo departamento area trimestre division_lima imr".split()
    people = pd.read_csv(EPEN / "entrevistas_2024.csv", usecols=fields, float_precision="round_trip")
    active = people[people.activo == 1].copy()
    require(active.imr.gt(0).all(), "Falta el anexo IMR de 2024")
    labels = {}
    for name, (code, area) in anchors.items():
        chosen = active.departamento.eq(code) & active.area.eq(area)
        if name == "g":
            chosen &= active.division_lima.eq(1)
        for q in range(1, 5):
            values = active.loc[chosen & active.trimestre.eq(q), "imr"]
            require(values.nunique() == 1, name)
            level = values.iloc[0]
            labels[level] = name
            yield f"2024Q{q}", "00", "total", name, "official", len(values), None, None, level, None, None, None, 0
    require(len(labels) == 28 and set(active.imr) == set(labels), "Revisar umbrales")
    active["zone"] = active.imr.map(labels)
    for code in sorted({0, *active.departamento}):
        region = active if code == 0 else active[active.departamento == code]
        for a, area in enumerate(("total", "urban", "rural")):
            selected = region if a == 0 else region[region.area == a]
            counts = selected.groupby(["trimestre", "zone"]).size()
            for q in range(1, 5):
                for zone in anchors:
                    n = int(counts.get((q, zone), 0))
                    yield f"2024Q{q}", f"{code:02}", area, zone, "present", n, None, None, int(n > 0), None, None, None, 0
    for row in pd.read_csv(REF / "imr_lima.csv").itertuples():
        yield f"2024-{row.mes:02}", "15", "urban", "g", "monthly", 1, None, None, row.monto, None, None, None, 0
    for (zone, q), level in estimar().items():
        yield f"2025Q{q}", "00", "total", zone, "estimate", None, None, None, level, None, None, None, 0
