"""Publicar la edición anterior sin cambios estadísticos o exigir la comparación integral."""
import csv
import hashlib
import json
import math
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[2]
SPEC = ROOT / "replication/spec"
RELEASES = ROOT / "releases"
SOURCE_CHECKS = {
    "ENAHO-Peru": [
        ["tests/compare.py", "2007", "2025"],
        ["tests/compare.py", "2025", "2025", "--target", "quarterly"],
    ],
    "EPEN-Peru": [["tests/compare.py"]],
    "PLAME-Peru-public": [["tests/comparar.py"]],
}
# El cotejo de PLAME se puede repartir entre procesos. En ese caso deben
# constar exactamente los mismos 72 meses y seis selecciones de febrero.
PLAME_PARTS = [
    ["tests/comparar.py", f"{year}{month:02d}"]
    for year in range(2020, 2026) for month in range(1, 13)
] + [["tests/comparar.py", "--febrero", str(year)] for year in range(2020, 2026)]


def require(ok, message):
    if not ok:
        raise ValueError(message)


def digest(name, data):
    if name.endswith((".md", ".html")):
        # Los cambios puramente editoriales no requieren regenerar los cuadros.
        text = data.decode("utf8")
        numbers = re.findall(r"[−-]?\d+(?:[.,]\d+)*%?", text)
        scripts = re.findall(r"<script\b.*?</script>", text, re.I | re.S)
        data = json.dumps([numbers, scripts]).encode()
    if not name.endswith(".pdf"):
        data = data.replace(b"\r\n", b"\n")
    return hashlib.sha256(data).hexdigest()


def inventory(public):
    result = {}
    for path in public.rglob("*"):
        if path.is_file():
            name = path.relative_to(public).as_posix()
            require(not path.is_symlink(), f"Enlace en public: {name}")
            if path.suffix.lower() in (".css", ".svg", ".ttf", ".txt"):
                continue
            require(path.suffix.lower() in (".js", ".json", ".md", ".html", ".pdf"),
                    f"Revisar archivo ajeno al visor: {name}")
            result[name] = digest(name, path.read_bytes())
    return result


def implementation():
    base = ROOT / "replication"
    files = {p.relative_to(base).as_posix(): digest(p.name, p.read_bytes())
            for folder in ("spec", "reference", "python", "stata", "r", "publish", "checks", "tests")
            for p in (base / folder).rglob("*") if p.is_file() and "__pycache__" not in p.parts}
    files["requirements.txt"] = digest("requirements.txt", (base / "requirements.txt").read_bytes())
    return files


def read(name):
    with (SPEC / name).open(encoding="utf8") as f:
        return list(csv.DictReader(f))


def check_differences(topic, pair):
    fields = {"n", "num", "den", "estimate", "se", "lower", "upper", "flag"}
    absolute = pair.get("maximum_difference", {})
    fraction = pair.get("maximum_fraction_of_tolerance", {})
    require(set(absolute) == set(fraction) == fields, f"Informe incompleto en {topic}")
    for field in fields:
        a, f = absolute[field], fraction[field]
        require(math.isfinite(a) and a >= 0 and 0 <= f <= 1 and (a == 0) == (f == 0),
                f"Diferencia inadmisible en {topic}.{field}")
    require(absolute["n"] == absolute["flag"] == 0, f"Muestras o marcas distintas en {topic}")


def check_inputs(records):
    require(set(records) == set(SOURCE_CHECKS), "Falta el cotejo de las bases intermedias")
    for name, commands in SOURCE_CHECKS.items():
        if name == "PLAME-Peru-public" and len(records[name]) > 1:
            commands = PLAME_PARTS
        require([entry["command"] for entry in records[name]] == commands,
                f"Cotejo incompleto en {name}")
        for entry in records[name]:
            require(entry["passed"] is True and re.fullmatch("[0-9a-f]{64}", entry["log_sha256"]),
                    f"Falta la constancia del cotejo en {name}")


def check_retained(actual, baseline, replacements):
    """Solo se sustituyen las dos series históricas que usan la selección anual de febrero."""
    require(not replacements or replacements == {"gender.json", "variance.json"},
            "Sustitución de series no prevista")
    for name, digest in baseline.items():
        if name in replacements:
            require(name in actual and actual[name] != digest, f"Serie histórica sin corregir en {name}")
        elif name.endswith((".json", ".pdf")) or name == "territories.js":
            require(actual.get(name) == digest, f"Cambio ajeno a la edición en {name}")


def verify(actual, baseline, report=None):
    if actual == baseline:
        return "Edición 83316a9 sin cambios estadísticos"
    changed = sorted(k for k in actual.keys() | baseline.keys() if actual.get(k) != baseline.get(k))
    require(report, "Falta comparación integral para " + ", ".join(changed))
    require(actual == report["files"], "El informe corresponde a otros archivos del visor")
    if baseline and "retained_from" in report:
        replacements = set(report.get("replaced", []))
        check_retained(actual, baseline, replacements)
        additions = {name for name in actual.keys() - baseline.keys() if name.endswith(".json")}
        require(report.get("scope") == "+".join(sorted(additions | replacements)), "Alcance incorrecto")
    require(implementation() == report["code"], "Cambiaron programas, fuentes o reglas")
    check_inputs(report.get("intermediate", {}))
    coverage = read("coverage.csv")
    require({r["asset"] for r in coverage if r["asset"].endswith(".json")} ==
            {name for name in actual if name.endswith(".json")}, "Inventario de series incompleto")
    require(all(r["status"] in ("paired", "geometry") for r in coverage), "Faltan temas por verificar")
    topics = {t for r in coverage for t in r["topics"].split("+") if t}
    results = report["comparison"]
    require(set(results) == topics, "Faltan comparaciones")
    keys = {r["topic"]: r for r in read("keys.csv")}
    for topic in topics:
        pair = results[topic]
        require(pair["keys"] == keys[topic]["keys"] and pair["rows"] == int(keys[topic]["rows"]) > 0,
                f"Cobertura incompleta en {topic}")
        require(all(re.fullmatch("[0-9a-f]{64}", pair[k]) for k in ("python", "stata")),
                f"Falta una tabla en {topic}")
        check_differences(topic, pair)
    require(report["sources"] == read("sources.csv") and report["passed"] is True, "Revisar versiones y pruebas")
    return "Comparación integral vigente"


if __name__ == "__main__":
    base = (RELEASES / "83316a9.json").read_bytes()
    require(hashlib.sha256(base.replace(b"\r\n", b"\n")).hexdigest() == "4d61284068d8705ac2acb6877b44ad7446cf3352aac58f20abe44354961b42c5",
            "Se modificó el registro histórico")
    proof = RELEASES / "comparison.json"
    print(verify(inventory(ROOT / "public"), json.loads(base)["files"],
                 json.loads(proof.read_text("utf8")) if proof.is_file() else None))
