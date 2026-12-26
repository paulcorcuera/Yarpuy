"""Prueba local sin microdatos. Añadir --stata RUTA para cotejar los dos lenguajes."""

import argparse
import importlib
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "python"))
sys.path.insert(0, str(ROOT / "publish"))
import common
import payroll
prices = importlib.import_module("01_prices")
estimator = importlib.import_module("08_payroll")
contributions = importlib.import_module("09_contributions")
exposure = importlib.import_module("10_exposure")


def fixture(path, stata):
    """Dos cohortes por departamento. Cada una tiene 1 200 personas antes del enlace."""
    groups = pd.read_csv(common.REF / "payroll_groups.csv")
    def labels(kind):
        return groups.loc[groups.dimension.eq(kind), "categoria"].to_numpy()

    i = np.arange(60000)
    region = i // 2400
    permanent = (i // 1200) % 2 == 1
    outcome = (i % 1200) // 200
    # Dejar solo tres destinos inciertos en una cohorte. Exigir reserva complementaria.
    outcome[(region == 0) & permanent & (outcome == 5) & (i % 1200 < 1197)] = 0
    employer = np.where((outcome == 2) | (outcome == 3), "02", "01")
    regular = "A PLAZO INDETERMINADO - DL 728"
    temporary = "DE TEMPORADA"
    for month in [*range(202001, 202013), 202101]:
        final = month == 202101
        kinds = np.where(permanent, regular, temporary)
        if final:
            kinds = np.where(outcome == 5, "NO DETERMINADO",
                             np.where(outcome % 2 == 0, temporary, regular))
        jobs = pd.DataFrame({
            "mes": month, "uuid_trabajador": i.astype(str), "uuid_empresa": employer if final else "01",
            "principal": 1, "principal_incierto": 0, "elegible": 1, "tipo_contrato": kinds,
            "sexo": labels("sexo")[i % 2], "departamento": labels("departamento")[region],
            "sector_economico": labels("sector_economico")[i % 16],
            "tamano_empresa": labels("tamano_empresa")[i % 5],
            "remuneracion": np.where(i % 101 == 0, np.nan, 1234.56 + i % 21),
        })
        if final:
            jobs = jobs.loc[outcome != 4]
        jobs.to_csv(path / f"puestos_{month}.csv", index=False)
        if stata:
            jobs.to_stata(path / f"puestos_{month}.dta", write_index=False, version=118)

    # Una empresa por persona antes del aumento de enero de 2025. Un cuarto
    # de las empresas paga entre la antigua y la nueva RMV.
    for month in (202410, 202411, 202412):
        rows = pd.DataFrame({
            "mes": month, "uuid_empresa": i.astype(str), "elegible": 1,
            "departamento": labels("departamento")[region],
            "tipo_contrato": np.where(i % 16 == 2, "A TIEMPO PARCIAL", temporary),
            "sector_economico": np.where(i % 2400 < 20, "ADMINISTRACIÓN PÚBLICA Y DEFENSA",
                                         "INDUSTRIAS MANUFACTURERAS"),
            "remuneracion": np.array([500, 900, 1025, 1100, 1800, 2300, 4000, 6000])[i % 8],
            "regimen_salud": np.array(list(contributions.HEALTH))[(i % 8) % 5],
            "regimen_pension": np.array(list(contributions.RETIREMENT))[(i % 8) % 6],
            "regimen_laboral": np.where(i % 8 == 1, "RÉGIMEN LABORAL AGRARIO LEY N° 31110", "OTRO"),
        })
        rows.to_csv(path / f"puestos_{month}.csv", index=False)
        if stata:
            rows.to_stata(path / f"puestos_{month}.dta", write_index=False, version=118)


def simulated_charges():
    for m in range(10, 13):
        amounts, coverage = contributions.monthly(202400 + m, 1025)
        yield from contributions.estimates(f"2024-{m}", 1025, amounts, coverage)


def run_stata(path, executable):
    output = path / "stata"
    output.mkdir()
    do = path / "prueba.do"
    do.write_text(f"""
version 17
clear all
set more off
cd "{ROOT.parent.as_posix()}"
global plame "{path.as_posix()}"
global ref "{common.REF.as_posix()}"
global out "{output.as_posix()}"
global header "{common.HEADER}"
do "{ROOT.as_posix()}/stata/design.do"
do "{ROOT.as_posix()}/stata/01_prices.do"
do "{ROOT.as_posix()}/stata/08_payroll.do" 2020 2021 "202001 202002 202003 202004 202005 202006 202007 202008 202009 202010 202011 202012 202101"
do "{ROOT.as_posix()}/stata/09_contributions.do" 2024 2024 "10 11 12"
do "{ROOT.as_posix()}/stata/10_exposure.do" 2025 2025
display "CONTROL_FINALIZADO"
""", encoding="utf-8")
    mode = "/e" if os.name == "nt" else "-b"
    subprocess.run([executable, mode, "do", do.name], cwd=path,
                   env=dict(os.environ, STATATMP=str(path)), check=True)
    log = (path / "prueba.log").read_text(encoding="utf-8", errors="replace")
    if "CONTROL_FINALIZADO" not in log:
        raise RuntimeError(log[-2500:])
    return output


def sorted_rows(path):
    keys = common.HEADER.split(",")[:5]
    rows = pd.read_csv(path, dtype={k: "str" for k in keys})
    assert not rows.duplicated(keys).any()
    return rows.sort_values(keys).reset_index(drop=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--stata")
    args = parser.parse_args()
    (ROOT / "work").mkdir(exist_ok=True)
    with TemporaryDirectory(dir=ROOT / "work") as tmp:
        path = Path(tmp)
        common.WORK = estimator.WORK = exposure.WORK = path / "python"
        common.WORK.mkdir()
        estimator.PLAME = exposure.PLAME = contributions.PLAME = path
        fixture(path, args.stata)
        prices.calendar().to_csv(common.WORK / "calendar.csv", index=False)
        periods = [*range(202001, 202013), 202101]
        common.save("payroll", estimator.calculate(periods, path))
        common.save("contributions", simulated_charges())
        common.save("exposure", exposure.results([2025]))
        result = common.WORK / "payroll.csv"
        if args.stata:
            other = run_stata(path, args.stata)
            for name in ("payroll.csv", "contributions.csv", "exposure.csv"):
                pd.testing.assert_frame_equal(sorted_rows(common.WORK / name), sorted_rows(other / name),
                                              check_dtype=False, atol=1e-8, rtol=1e-10)
        rows = pd.read_csv(result, dtype=str, keep_default_na=False).to_dict("records")
        trends = payroll.payroll_trends(rows)["groups"]["nacional"]
        assert trends["annual"] == [60000] and trends["quarter"] == [60000] * 4
        assert payroll.payroll_contracts(rows)[-1]["hires"] == 20000
        assert payroll.payroll_dataset(rows)["groups"]["nacional"]["raw"][-1] == [50000]
        cells = payroll.transitions(rows)["data"]
        assert cells["00"]["2020-01"]["T"] == [5000] * 6
        assert cells["01"]["2020-01"]["P"] == [None, 200, 200, 200, 200, None]
        assert cells["02"]["2020-01"]["P"] == [None, 200, 200, 200, 200, None]
        contributions_csv = pd.read_csv(common.WORK / "contributions.csv", dtype=str)
        lowest = payroll.contributions(contributions_csv.to_dict("records"))["2024"]["10"]["rows"][1]
        assert lowest == dict(count=7500, pay=3750000, health=691875,
                              healthNoFloor=337500, pension=487500)
        exposure_csv = pd.read_csv(common.WORK / "exposure.csv", dtype=str)
        event = payroll.exposure(exposure_csv.to_dict("records"))["events"][0]
        assert event["regions"]["00"]["below"] == 50
        assert event["between"]["00"]["below"] == 25
        assert event["regions"]["00"]["jobs"] == 180000
        print("Verificados contratos, pagos, puestos, transiciones, reservas, aportes y exposición.")


if __name__ == "__main__":
    main()
