"""Armar una edición local verificada. Ningún paso modifica public/ ni publica en la red."""
import argparse
import json
from pathlib import Path
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "replication/checks"))
sys.path.insert(0, str(ROOT / "replication/python"))
from common import SOURCES, require
import release
import compare

WORK = ROOT / "replication/work"
CANDIDATE = WORK / "candidate"
EDITION = WORK / "edition"


def run(*command, cwd=ROOT):
    subprocess.run(command, cwd=cwd, check=True)


def git(folder, *args):
    return subprocess.check_output(["git", "-C", str(folder), *args], text=True).strip()


def sources():
    versions = release.read("sources.csv")
    for r in versions:
        repo = SOURCES / r["name"]
        require(git(repo, "rev-parse", "HEAD") == r["revision"], f"Revisar versión de {repo.name}")
        require(not git(repo, "status", "--porcelain", "--untracked-files=no"), f"Cambios en {repo.name}")
    return versions


def verify_inputs():
    # Las comprobaciones se ejecutan en los repositorios fijados por sources.csv.
    # Los registros detallados quedan fuera de Git.
    records = {}
    logs = WORK / "checks"
    logs.mkdir(parents=True, exist_ok=True)
    for name, commands in release.SOURCE_CHECKS.items():
        records[name] = []
        for i, command in enumerate(commands, 1):
            path = logs / f"{name}-{i}.log"
            print(f"Comprobando bases de {name}. Registro en {path}", flush=True)
            with path.open("wb") as log:
                subprocess.run([sys.executable, "-u", *command], cwd=SOURCES / name,
                               stdout=log, stderr=subprocess.STDOUT, check=True)
            require(path.stat().st_size, f"Registro vacío en {name}")
            records[name].append(dict(command=command, passed=True, log_sha256=compare.sha(path)))
    release.check_inputs(records)
    return records


def assemble(contracts_only=False, *, ten_facts=False, intermediate=None):
    proof = EDITION / "releases/comparison.json"
    require(not EDITION.exists(), "Ya existe work/edition. Conserve o retire la copia anterior antes de continuar.")
    versions = sources()
    coverage = release.read("coverage.csv")
    blocked = [r["asset"] for r in coverage if r["status"] not in ("paired", "geometry")]
    require(not blocked, "Falta verificar " + ", ".join(blocked))
    # Al continuar la misma corrida se conservan las constancias de los cotejos
    # ya ejecutados, incluidos los 78 archivos de PLAME si se procesaron por partes.
    if intermediate is None:
        intermediate = verify_inputs()
    release.check_inputs(intermediate)
    expected = {r["topic"]: r for r in release.read("keys.csv")}
    results = {}
    for topic, spec in expected.items():
        files = [WORK / lang / (topic + ".csv") for lang in ("python", "stata")]
        results[topic] = compare.compare(topic, *files, spec)
    # Volver a construir los JSON desde las tablas de Python que acaban de compararse.
    run(sys.executable, "replication/publish/export_json.py")
    run("node", "replication/checks/browser_inputs.mjs")
    run("node", "replication/tests/browser.mjs")
    # Las ediciones parciales conservan el atlas y el PDF verificados de la edición inicial.
    atlas = ["--archive"] if contracts_only or ten_facts else []
    run(sys.executable, "replication/checks/atlas.py", *atlas)
    for topic, result in results.items():
        for language in ("python", "stata"):
            require(compare.sha(WORK / language / (topic + ".csv")) == result[language],
                    f"La tabla {topic} cambió durante la prueba")

    public = EDITION / "public"
    shutil.copytree(ROOT / "public", public)
    additions = {"payrollContracts.json"}
    replacements = {"gender.json", "variance.json"} if ten_facts else set()
    if ten_facts:
        additions.update({"businesses.json", "payrollCreation.json", "salariedSize.json", "netEarnings.json",
                          "earningsCdf.json", "pensions.json", "workerTransitions.json", "workerEvents.json"})
    for row in coverage:
        asset = row["asset"]
        if asset in ("browser", "articles") or row["status"] == "geometry":
            continue
        if (contracts_only or ten_facts) and asset not in additions | replacements:
            continue
        shutil.copyfile(CANDIDATE / asset, public / asset)
    for name in ("test_hechos.mjs", "test.cjs", "serve.ps1", "LICENSE", "README.md", "package.json", "preview.js"):
        shutil.copyfile(ROOT / name, EDITION / name)
    run("node", "test_hechos.mjs", cwd=EDITION)
    run("node", "test.cjs", "--assets-only", cwd=EDITION)
    run("node", "test.cjs", cwd=EDITION)
    assets = release.inventory(public)
    report = dict(revision=git(ROOT, "rev-parse", "HEAD"), files=assets, code=release.implementation(),
                  sources=versions, intermediate=intermediate, comparison=results, passed=True)
    if contracts_only or ten_facts:
        base = json.loads((release.RELEASES / "83316a9.json").read_bytes())
        extra = {name for name in assets.keys() - base["files"].keys() if name.endswith(".json")}
        require(extra == additions, "Los cuadros adicionales no corresponden a la edición seleccionada")
        for name in additions | replacements:
            require(assets[name] == release.digest(name, (CANDIDATE / name).read_bytes()),
                    f"El visor no contiene el cuadro cotejado de {name}")
        release.check_retained(assets, base["files"], replacements)
        report.update(scope="+".join(sorted(additions | replacements)), retained_from=base["revision"],
                      replaced=sorted(replacements))
    release.verify(assets, {}, report)
    proof.parent.mkdir(exist_ok=True)
    proof.write_text(json.dumps(report, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    print(f"Edición para revisión: {EDITION}")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    mode = cli.add_mutually_exclusive_group()
    mode.add_argument("--contracts-only", action="store_true",
                     help="Verificar todas las tablas y añadir solo los datos del sexto hecho a la edición 83316a9")
    mode.add_argument("--eleven-facts", "--ten-facts", "--nine-facts", dest="ten_facts", action="store_true",
                      help="Cotejar los once hechos y actualizar los modelos de febrero con los empleadores anuales de PLAME")
    args = cli.parse_args()
    assemble(args.contracts_only, ten_facts=args.ten_facts)
