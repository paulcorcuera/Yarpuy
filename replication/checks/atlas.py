"""Contraste independiente entre las tablas de tendencias, el mapa y las 24 fichas PDF."""
import argparse
import csv
import json
import math
from pathlib import Path
import re
import sys
import unicodedata

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "python"))
from common import DEPARTMENTS, require

CURRENT = ("informal", "urbana", "peso", "participacion", "ocupacion", "desempleo",
           "cuenta", "mujeres", "pension", "horas", "ingreso")
PREVIOUS = ("informal", "participacion", "ocupacion", "desempleo", "horas")
CODES = [f"{i:02}" for i in range(26) if i != 7]


def verify_map(folder, path):
    js = (folder / "territories.js").read_text("utf8").strip()
    require(js.startswith("window.territorialData = ") and js.endswith(";"), "Contenido del mapa")
    records = json.loads(js.split("=", 1)[1][:-1])
    regions = records["regions"]
    require(set(regions) == set(CODES) and set(records["shapes"]) == set(CODES[1:]), "Cobertura")
    with path.open(encoding="utf-8-sig") as f:
        values = {}
        for r in csv.DictReader(f):
            if r["period"] in ("2024", "2025") and r["group"] == "all":
                key = r["period"], r["region"], r["area"], r["metric"]
                require(key not in values, key)
                values[key] = r

    checked = 0
    for code, row in regions.items():
        name = "Lima y Callao" if code == "15" else DEPARTMENTS[int(code)]
        require(row["name"] == name, name)
        require(set(row) == set(CURRENT) | {"name", "previous", "counts"}
                and set(row["previous"]) == set(PREVIOUS), code)
        for year, fields in (("2025", CURRENT), ("2024", PREVIOUS)):
            for key in fields:
                area, metric = ("urban", "informal") if key == "urbana" else ("total", key)
                r = values[year, code, area, metric]
                actual = (row if year == "2025" else row["previous"])[key]
                require(len(actual) == 5 and actual[4] is bool(int(r["flag"])), (code, key))
                # El atlas anterior publicó las tasas e intervalos en precisión simple.
                tol = 5e-6 if year == "2024" else 1e-6
                for v, k in zip(actual, ("estimate", "lower", "upper", "den")):
                    require(math.isclose(v, float(r[k]), abs_tol=tol, rel_tol=1e-10), (year, code, key, k))
                checked += 1
        counts = [round(float(values["2025", code, a, k]["estimate"]))
                  for a, k in (("total","empleados"), ("urban","empleados"), ("urban","informales"))]
        require(row["counts"] == counts, (code, "recuentos"))
    require(checked == 400, checked)
    return regions


def pdf_text(page):
    text = unicodedata.normalize("NFKC", page.extract_text())
    return re.sub(r"\s+", "", text).replace(",", "").replace("−", "-").replace("S/", "")


def numbers(text):
    return [float(v) for v in re.findall(r"[+-]?\d+\.\d{2}", text)]


def verify_pdf(path, regions):
    from pypdf import PdfReader
    pages = PdfReader(path).pages
    require(len(pages) == 25 and len(pages[0]["/Annots"]) == 24, "Mapa y enlaces")
    national = regions["00"]
    cover = numbers(pdf_text(pages[0]))
    require(len(cover) == 25, "Cobertura del mapa PDF")
    for code, value in zip(CODES, cover):
        require(abs(regions[code]["urbana"][0] - value) <= .00501, ("portada", code, value))

    for code, page in zip(CODES[1:], pages[1:]):
        row = regions[code]
        text = pdf_text(page)
        name = row["name"].replace(" ", "")
        require("Perfilde"+name in text and len(page["/Annots"]) == 1, code)
        require(f"de{row['counts'][1]}ocupadosurbanos" in text, (code, "base urbana"))
        urban = row["urbana"][0]
        expected = [urban, urban-national["urbana"][0], row["informal"][0], urban,
                    national["informal"][0], national["urbana"][0]]
        for k in CURRENT:
            current, lo, hi = row[k][:3]
            expected.extend([current, lo, hi, national[k][0]])
            if not (row[k][4] or national[k][4]):
                expected.append(current-national[k][0])
        for k in PREVIOUS:
            previous, current = row["previous"][k][0], row[k][0]
            expected.extend([previous, current])
            if not (row[k][4] or row['previous'][k][4]):
                expected.append(current-previous)
        require(text.count('—') == 76-len(expected), (code, 'comparaciones reservadas'))
        values = numbers(text)
        require(len(values) == len(expected), (code, len(values), len(expected)))
        for i, (a, b) in enumerate(zip(values, expected)):
            require(abs(a-b) <= .00501, ("PDF", code, i, a, b))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", action="store_true",
                        help="Evaluar la edición actual de public/ en lugar de la candidata")
    args = parser.parse_args()
    folder = ROOT.parent / "public" if args.archive else ROOT / "work/candidate"
    for language in ("python", "stata"):
        records = verify_map(folder, ROOT / "work" / language / "trends.csv")
        print(language, "400 estimaciones, intervalos, bases y marcas del atlas")
    verify_pdf(folder / "perfiles-departamentales.pdf", records)
    print("Portada y 24 fichas departamentales verificadas")
