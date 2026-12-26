"""ENAHO trimestral. Ajuste directo de las tasas con Census X-13ARIMA-SEATS."""
import hashlib
import os
from pathlib import Path
import subprocess
from urllib.request import urlopen
from zipfile import ZipFile

import pandas as pd
from common import ENAHO, WORK, require
from enaho_profiles import value

URL = ("https://www2.census.gov/software/x-13arima-seats/x13as/windows/"
       "program-archives/x13as_ascii-v1-1-b62.zip")
ZIP_HASH = "c6bd65132a3219555d00abf794649e75c133f23c0db066ed03c0b5ca30e694c2"
EXE_HASH = "2e43194361ee096797f0431765193c316196ea6776f11535e76281a413d49669"
OUT = WORK / "x13"
AREAS = ("total", "urban", "rural")
SERIES = ("informal", "inside")
PERIODS = [f"{y}Q{q}" for y in range(2012, 2026) for q in range(1, 5)]


def engine():
    OUT.mkdir(exist_ok=True, parents=True)
    if os.environ.get("X13AS"):
        program = Path(os.environ["X13AS"]).resolve(strict=True)
    else:
        require(os.name == "nt", "Defina X13AS con la ruta al ejecutable ASCII de Census, versión 1.1 Build 62")
        program = OUT / "x13as_ascii.exe"
        if not program.exists():
            package = OUT / "census.zip"
            if not package.exists():
                with urlopen(URL, timeout=120) as response:
                    raw = response.read()
                require(hashlib.sha256(raw).hexdigest() == ZIP_HASH, "ZIP de Census no reconocido")
                package.write_bytes(raw)
            require(hashlib.sha256(package.read_bytes()).hexdigest() == ZIP_HASH, "ZIP de Census no reconocido")
            with ZipFile(package) as archive:
                program.write_bytes(archive.read("x13as/x13as_ascii.exe"))
    if os.name == "nt":
        require(hashlib.sha256(program.read_bytes()).hexdigest() == EXE_HASH, "Versión de X-13 distinta de Build 62")
    return program


def adjust(program, name, data):
    """Se preserva el choque de 2020T2 y se aplica un filtro X-11 aditivo."""
    lines = "\n".join(f"{x:23.14f}" for x in data)
    spec = f"""series{{
 title="ENAHO {name}"
 period=4
 start=2012.1
 data=(
{lines}
 )
}}
transform{{function=none}}
automdl{{}}
regression{{variables=(ao2020.2)}}
outlier{{types=(ao ls tc)}}
forecast{{maxlead=4}}
check{{maxlag=12}}
x11{{mode=add seasonalma=s3x5 save=(d10 d11 d13)}}
history{{estimates=sadj start=2023.1 save=sar}}
"""
    (OUT / f"{name}.spc").write_text(spec, encoding="ascii")
    for ext in ("d11", "udg"):
        (OUT / f"{name}.{ext}").unlink(missing_ok=True)
    with (OUT / f"{name}.log").open("w", encoding="ascii") as log:
        subprocess.run([str(program), name, "-s"], cwd=OUT, stdout=log, stderr=subprocess.STDOUT, check=True)
    return read_adjusted(OUT, name)


def read_adjusted(folder, name):
    """Leer las salidas del programa y verificar toda la secuencia trimestral."""
    stats = {}
    for line in (folder / f"{name}.udg").read_text(encoding="ascii", errors="replace").splitlines():
        key, _, raw = line.partition(":")
        stats[key.strip()] = raw.strip()
    require(stats["build"] == "62" and stats["nobs"] == "56" and stats["converged"] == "yes", name)
    warning = (stats["f2.idseasonal"] != "yes" or float(stats["f3.q"]) >= 1
               or float(stats["f3.m07"]) >= 1 or float(stats["qssadj"].split()[1]) < .05)
    adjusted = {}
    for line in (folder / f"{name}.d11").read_text(encoding="ascii").splitlines()[2:]:
        date, amount = line.split()
        adjusted[date[:4] + "Q" + date[-1]] = float(amount)
    require(list(adjusted) == PERIODS, "Serie D11 incompleta")
    return adjusted, int(warning)


def results(years):
    raw = {(area, name): [] for area in AREAS for name in SERIES}
    for year in years:
        cols = "trimestre mes peso area ocu500 ocupinf emplpsec".split()
        d = pd.read_csv(ENAHO / f"personas_{year}.csv", usecols=cols, float_precision="round_trip")
        d = d.loc[d.ocu500.eq(1)]
        require(d.ocupinf.isin([1, 2]).all() and d.emplpsec[d.ocupinf.eq(1)].isin([1, 2]).all(),
                "Ocupados sin condición de informalidad")
        for q in range(1, 5):
            period = f"{year}Q{q}"
            sample = d[d.trimestre.eq(q)]
            for area in AREAS:
                sub = sample if area == "total" else sample[sample.area.eq(int(area == "rural"))]
                require(sub.mes.nunique() == 3, f"{period} sin tres meses en {area}")
                den = sub.peso.sum()
                informal = sub.ocupinf.eq(1)
                for name, mask in zip(SERIES, (informal, informal & sub.emplpsec.eq(1))):
                    num = sub.peso[mask].sum()
                    # Calcular primero la proporción. X-13 ajusta el modelo con
                    # los 14 decimales del archivo SPC y es sensible al último dígito.
                    rate = (num / den) * 100
                    raw[area, name].append(rate)
                    yield value((period, "00", area, name), "raw", rate, len(sub), num, den)
                key = period, "00", area, "flags"
                yield value(key, "field", int(year in (2020, 2021)))
                yield value(key, "local", int(year in (2024, 2025)))
                yield value(key, "end", int(year == 2025))
    # Los filtros de una serie truncada no reproducen los de la edición completa.
    if len(years) == 14:
        program = engine()
        for (area, name), data in raw.items():
            adjusted, flag = adjust(program, area + "_" + name, data)
            for period in PERIODS:
                yield value((period, "00", area, name), "adjusted", adjusted[period], flag=flag)
