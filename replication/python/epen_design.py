"""EPEN. Errores por conglomerado y estrato para tasas, medias y totales."""
import numpy as np
import pandas as pd
from common import EPEN, require

CODES = ["00", *[f"{i:02}" for i in range(1, 26) if i != 7]]


def read(year, extra=""):
    suffix = "2026T2" if year == 2026 else str(year)
    cols = ("anio mes trimestre edad sexo departamento area ocup300 c310 informal_p "
            "peso he_estrato he_upm " + extra).split()
    data = pd.read_csv(EPEN / f"entrevistas_{suffix}.csv", usecols=cols, float_precision="round_trip")
    require(data.anio.eq(year).all() and data.edad.between(14, 120).all()
            and data.peso.gt(0).all() and np.isfinite(data.peso).all()
            and set(data.departamento) == set(map(int, CODES[1:]))
            and set(data.area) == {1, 2} and data.sexo.isin([1, 2]).all()
            and set(data.mes) == set(range(4, 7) if year == 2026 else range(1, 13))
            and not data[["he_estrato", "he_upm"]].isna().any().any(),
            f"Revisar entrevistas EPEN de {year}")
    return data


def regions(data):
    urban = data.area.eq(1).to_numpy()
    for code in CODES:
        rows = np.arange(len(data)) if code == "00" else np.flatnonzero(data.departamento == int(code))
        yield code, "total", rows
        yield code, "urban", rows[urban[rows]]


class Survey:
    def __init__(self, data):
        self.weights = data.peso.to_numpy(dtype=float)
        self.psu, keys = pd.factorize(pd.MultiIndex.from_frame(data[["he_estrato", "he_upm"]]))
        self.strata, _ = pd.factorize(keys.get_level_values(0))
        self.sizes = np.bincount(self.strata)
        df = len(keys) - len(self.sizes)
        require(df >= 1000 and min(self.sizes) > 1, "Diseño EPEN incompleto")
        self.factor = self.sizes / (self.sizes - 1)
        # Aproximación del cuantil t de Student para los grados de libertad del diseño.
        z = 1.959963984540054
        self.t = z + (z**3 + z) / (4 * df) + (5*z**5 + 16*z**3 + 3*z) / (96 * df**2)

    def estimate(self, rows, values, eligible, by_age=False):
        """Un vector booleano indica una tasa. None pide sumar los pesos."""
        idx = rows[eligible[rows]]
        n = len(idx)
        w = self.weights[idx]
        total = w.sum()
        rate = values is not None and values.dtype == bool
        num = total if values is None else (w * values[idx]).sum()
        den = None if values is None else total
        if n < 30:
            return n, num, den, None, None, None, None, 1
        if values is None:
            estimate, contribution = total, w
        else:
            scale = 100 if rate else 1
            estimate = scale * (num / total)
            contribution = scale * w * (values[idx] - num / total) / total

        # Las UPM que no aportan observaciones al dominio contribuyen con cero.
        psu = self.psu[idx]
        linear = np.bincount(psu, contribution, minlength=len(self.strata))
        sums = np.bincount(self.strata, linear)
        squares = np.bincount(self.strata, linear**2)
        se = np.sqrt(max(0, ((squares - sums**2 / self.sizes) * self.factor).sum()))
        low, high = estimate - self.t * se, estimate + self.t * se
        if rate:
            low, high = max(low, 0), min(high, 100)
        flag = n < 100 or np.count_nonzero(np.bincount(psu)) < 30 or se > 0.15 * abs(estimate)
        if by_age and round(float(low), 8) == round(float(high), 8):
            flag = True
        return n, num, den, estimate, se, low, high, int(flag)
