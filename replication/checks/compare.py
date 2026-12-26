"""Comparación de tablas completas. Los diagnósticos quedan en work/."""
import argparse
import csv
import hashlib
import json
import math
from pathlib import Path
import sqlite3
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "python"))
from common import HEADER, require

WORK = ROOT / "work"
SPEC = ROOT / "spec"
FIELDS = HEADER.split(",")[5:]
ADMIN = {"payroll", "payrollCreation", "contributions", "exposure", "benchmark", "gender", "variance", "browser"}


def rules():
    with (SPEC / "tolerances.csv").open(encoding="utf-8") as f:
        return {r["type"]: (float(r["absolute"]), float(r["relative"])) for r in csv.DictReader(f)}


def sha(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def read(path):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        reader = csv.reader(stream)
        require(next(reader, []) == HEADER.split(","), f"Columnas incorrectas en {path.name}")
        for i, row in enumerate(reader, 2):
            require(len(row) == 13 and all(row[:5]), f"Fila {i} de {path.name}")
            data = [None if not v.strip() else float(v) for v in row[5:]]
            require(all(x is None or math.isfinite(x) for x in data), f"No finito en {row[:5]}")
            n = data[0]
            require(n is None or (n.is_integer() and n >= 0), f"Muestra inválida en {row[:5]}")
            require(data[-1] in (0, 1), f"Marca inválida en {row[:5]}")
            yield json.dumps(row[:5], ensure_ascii=False, separators=(",", ":")), *data


def compare(topic, python, stata, expected=None):
    tolerances = rules()
    maxima = dict.fromkeys(FIELDS, 0.0)
    # Una diferencia absoluta grande puede ser admisible en un total expandido.
    # Conservar también su proporción respecto del límite de esa misma celda.
    ratios = dict.fromkeys(FIELDS, 0.0)
    keys = hashlib.sha256()
    count = 0
    # Ordenar en disco permite comparar millones de celdas en distinto orden.
    with tempfile.TemporaryDirectory() as tmp:
        db = sqlite3.connect(Path(tmp) / "comparison.db")
        left, right = db.cursor(), db.cursor()
        try:
            for lang, file in (("py", python), ("st", stata)):
                db.execute(f"CREATE TABLE {lang} (k TEXT PRIMARY KEY, n,num,den,v,se,lo,hi,flag) WITHOUT ROWID")
                try:
                    db.executemany(f"INSERT INTO {lang} VALUES(?,?,?,?,?,?,?,?,?)", read(file))
                except sqlite3.IntegrityError as e:
                    raise ValueError(f"{topic} {lang}: clave duplicada") from e
            left.execute("SELECT * FROM py ORDER BY k")
            right.execute("SELECT * FROM st ORDER BY k")
            for a, b in zip(left, right, strict=True):
                key = a[0]
                require(key == b[0], f"{topic}: falta una clave entre {key} y {b[0]}")
                keys.update((key + "\n").encode())
                count += 1
                for field, x, y in zip(FIELDS, a[1:], b[1:], strict=True):
                    if x == y:
                        continue
                    message = f"{topic} {key} {field}: Python={x}, Stata={y}"
                    require(x is not None and y is not None, message)
                    discrete = (topic == "payrollCreation" or key.endswith('_cents"]') or key.endswith(',"present"]')
                                or (topic == "payroll" and x.is_integer() and y.is_integer()))
                    if field in ("n", "flag") or (field == "estimate" and discrete):
                        kind = "count"
                    elif field in ("num", "den"):
                        kind = "population"
                    else:
                        kind = "amount" if topic in ("prices", "growth", "earnings", "netEarnings") else "rate"
                    atol, rtol = tolerances[kind]
                    limit = max(atol, rtol * max(abs(x), abs(y)))
                    difference = abs(x-y)
                    require(difference <= limit, message)
                    maxima[field] = max(maxima[field], difference)
                    ratios[field] = max(ratios[field], difference / limit)
        finally:
            left.close()
            right.close()
            db.close()
    require(count > 0, topic)
    if expected is not None:
        require(count == int(expected["rows"]) and keys.hexdigest() == expected["keys"],
                f"{topic}: las claves no cubren todos los resultados previstos")
    return dict(rows=count, keys=keys.hexdigest(), python=sha(python), stata=sha(stata),
                maximum_difference=maxima, maximum_fraction_of_tolerance=ratios)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("topics", nargs="*")
    cli.add_argument("--partial", action="store_true", help="Diagnóstico para períodos parciales")
    cli.add_argument("--surveys", action="store_true", help="Todos los cuadros de encuestas")
    args = cli.parse_args()
    with (SPEC / "keys.csv").open(encoding="utf-8") as f:
        expected = {r["topic"]: r for r in csv.DictReader(f)}
    if args.surveys:
        require(not args.topics and not args.partial, "Seleccione encuestas o temas concretos")
        expected = {k: v for k, v in expected.items() if k not in ADMIN}
        # Los índices del visor solo incluyen las series de encuestas en este modo.
        with (SPEC / "keys_surveys.csv").open(encoding="utf-8") as f:
            expected.update({r["topic"]: r for r in csv.DictReader(f)})
    target = WORK / ("partial.json" if args.partial else "surveys.json" if args.surveys else "comparison.json")
    target.unlink(missing_ok=True)
    result = {}
    for topic in args.topics or expected:
        require(topic.isidentifier(), topic)
        if not args.partial:
            require(topic in expected, f"{topic}: cobertura sin documentar")
        paths = [WORK / lang / f"{topic}.csv" for lang in ("python", "stata")]
        result[topic] = compare(topic, *paths, None if args.partial else expected[topic])
        print(topic, result[topic]["rows"], "OK", flush=True)
    require(result, "Ninguna tabla verificada")
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
