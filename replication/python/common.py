"""Rutas locales y formato común de resultados, sin redondear."""
import csv
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCES = Path(os.environ.get("YARPUY_SOURCES", ROOT.parent.parent)).resolve()
ENAHO = SOURCES / "ENAHO-Peru/output/python"
EPEN = SOURCES / "EPEN-Peru/output/python"
PLAME = SOURCES / "PLAME-Peru-public/output/python"
WORK = ROOT / "work/python"
REF = ROOT / "reference"
HEADER = "period,region,area,group,metric,n,num,den,estimate,se,lower,upper,flag"
KEY = "conglome vivienda hogar codperso".split()
AREAS = ("total", "urban")
CODES = [f"{i:02}" for i in range(26)]
DEPARTMENTS = (
    "Nacional", "Amazonas", "Áncash", "Apurímac", "Arequipa", "Ayacucho", "Cajamarca",
    "Callao", "Cusco", "Huancavelica", "Huánuco", "Ica", "Junín", "La Libertad",
    "Lambayeque", "Lima", "Loreto", "Madre de Dios", "Moquegua", "Pasco", "Piura",
    "Puno", "San Martín", "Tacna", "Tumbes", "Ucayali",
)


def require(ok, message):
    if not ok:
        raise ValueError(message)


def save(name, records):
    WORK.mkdir(parents=True, exist_ok=True)
    path = WORK / (name + ".csv")
    tmp = path.with_suffix(".tmp")
    with tmp.open("w", encoding="utf-8", newline="") as stream:
        writer = csv.writer(stream, lineterminator="\n")
        writer.writerow(HEADER.split(","))
        count = 0
        for record in records:
            require(len(record) == 13, record)
            writer.writerow(record)
            count += 1
    require(count, f"{name} no produjo resultados")
    tmp.replace(path)
    print(f"{name}: {count:,} resultados")
