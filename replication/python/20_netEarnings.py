"""Ingresos laborales netos de los asalariados de ENAHO. Ver NET_EARNINGS.md."""
from importlib import import_module
import os
from pathlib import Path

import numpy as np
import pandas as pd

from common import ENAHO, KEY, require

DEFAULT = Path(os.environ["PERU_DATABASES"]) / "ENAHO" if os.getenv("PERU_DATABASES") else ENAHO.parents[1] / "data/raw"
RAW = Path(os.getenv("YARPUY_ENAHO500") or os.getenv("ENAHO_RAW") or DEFAULT)
FIELDS = "mes p523 p524a1 p524b1 p524c1 p524d1 p524e1 p524e2".split()


def net_income(year, roster):
    folder = RAW / f"raw_{year}"
    path = (folder if folder.is_dir() else RAW / str(year)) / f"enaho01a-{year}-500.dta"
    module = pd.read_stata(path, columns=KEY + FIELDS, convert_categoricals=False)
    module[FIELDS] = module[FIELDS].apply(pd.to_numeric)
    d = roster.merge(module.rename(columns={"mes": "interview"}), on=KEY,
                     how="left", validate="one_to_one")
    employees = d.estado.isin([1, 2])
    factor = d.p523.map({1: 260 / 12, 2: 52 / 12, 3: 2, 4: 1})
    gross = d.p524a1.where(d.p524a1.between(0, 99998))
    net = d.p524e1.where(d.p524e1.between(0, 99998) & d.p524e2.ne(1))
    observed = employees & net.notna()
    require(d.mes[employees].eq(d.interview[employees]).all()
            and np.allclose((gross * factor)[employees], d.ingreso[employees], equal_nan=True)
            and factor[observed].notna().all()
            and not (observed & net.gt(gross)).any(), f"{year}: revisar enlace e ingresos")
    # El monto líquido declarado prevalece incluso si los descuentos no cuadran.
    implied = gross - d.p524b1 - d.p524c1 - d.p524d1
    differences = observed & implied.notna() & net.ne(implied)
    print(f"{year}: {observed.sum()} líquidos, {(observed & gross.isna()).sum()} sin bruto, "
          f"{differences.sum()} discrepancias con los descuentos")
    return (net * factor).where(employees)


def results(years):
    yield from import_module("04_earnings").results(years, net_income)
