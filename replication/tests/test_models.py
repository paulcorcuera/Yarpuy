"""Contrasta CCK y AKM en un panel artificial de seis años sin leer la PLAME."""
import argparse
import csv
import importlib
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

from model_fixture import make

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / subdir) for subdir in ("python", "publish", "checks")]
import common
import compiler
import payroll
from compare import compare


def run_stata(path, executable, ado):
    output = path / "stata"
    output.mkdir()
    extras = f'adopath ++ "{Path(ado).resolve().as_posix()}"' if ado else ""
    script = path / "prueba.do"
    script.write_text(f"""
version 17
clear all
set more off
cd "{ROOT.parent.as_posix()}"
{extras}
global plame "{path.as_posix()}"
global ref "{common.REF.as_posix()}"
global out "{output.as_posix()}"
global header "{common.HEADER}"
do replication/stata/design.do
do replication/stata/01_prices.do
do replication/stata/11_gender.do 2020 2025
do replication/stata/11_variance.do 2020 2025
display "CONTROL_FINALIZADO"
""", encoding="utf-8")
    mode = "/e" if os.name == "nt" else "-b"
    subprocess.run([executable, mode, "do", script.name], cwd=path,
                   env=dict(os.environ, STATATMP=str(path)), check=True)
    log = (path / "prueba.log").read_text(encoding="utf-8", errors="replace")
    if "CONTROL_FINALIZADO" not in log:
        raise RuntimeError(log[-2500:])
    return output


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--stata", help="Ejecutable de Stata")
    parser.add_argument("--ado", help="Carpeta opcional para localizar fereg y fevc")
    args = parser.parse_args()
    # La biblioteca nativa puede seguir cargada al terminar la prueba en Windows.
    common.WORK.mkdir(exist_ok=True, parents=True)
    compiler.configure()
    import fevc
    with TemporaryDirectory(dir=ROOT / "work") as tmp:
        path = Path(tmp)
        common.PLAME = path
        common.WORK = path / "python"
        common.WORK.mkdir()
        make(path)
        prices = importlib.import_module("01_prices")
        prices.calendar().to_csv(common.WORK / "calendar.csv", index=False)
        years = range(2020, 2026)
        for name in ("gender", "variance"):
            module = importlib.import_module("11_" + name)
            common.save(name, module.results(years))
        with (common.WORK / "gender.csv").open(encoding="utf-8") as f:
            gender = payroll.gender(csv.DictReader(f))
        assert gender["unknown"] == 120 and gender["inconsistentAge"] == 0
        assert gender["coverage"]["women"]["network"]["workers"] == 2390
        assert len(gender["bins"]) == 10 and gender["split"]["firms"] == 360
        with (common.WORK / "variance.csv").open(encoding="utf-8") as f:
            variance = payroll.variance(csv.DictReader(f))
        assert len(variance["windows"]) == 5
        assert variance["pooled"]["payroll"] == dict(n=28802, workers=4801, firms=361)
        assert variance["pooled"]["samples"]["all"]["n"] == 28800
        for window in [*variance["windows"], variance["pooled"]]:
            assert 0 < window["samples"]["leaveout"]["maxLeverage"] < 1
            assert window["fits"]["ho"]["probes"] == (256 if window["end"] - window["start"] > 1 else 1024)
            assert all(s >= 0 for s in window["mcse"].values())
            for fit in window["fits"].values():
                assert abs(fit["worker"] + fit["firm"] + fit["sorting"] - fit["total"]) < 1e-8
        if args.stata:
            other = run_stata(path, args.stata, args.ado)
            for name, expected in (("gender", 178), ("variance", 432)):
                summary = compare(name, common.WORK / (name + ".csv"), other / (name + ".csv"))
                assert summary["rows"] == expected
                print(name, expected, summary["keys"], summary["maximum_difference"])
        print("Verificados CCK, AKM, las correcciones HO y KSS y sus diagnósticos.")


if __name__ == "__main__":
    main()
