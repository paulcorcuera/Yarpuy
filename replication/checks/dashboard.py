"""Contrasta los agregados candidatos con la edición del sitio. Nunca lee microdatos."""
import argparse
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
STAGE = ROOT / "replication/work/candidate"


def differences(left, right, path=""):
    if isinstance(left, dict) and isinstance(right, dict):
        if left.keys() != right.keys():
            yield path, list(left.keys() - right.keys())[:5], list(right.keys() - left.keys())[:5]
        for key in left.keys() & right.keys():
            yield from differences(left[key], right[key], f"{path}/{key}")
    elif isinstance(left, list) and isinstance(right, list):
        if len(left) != len(right):
            yield path, len(left), len(right)
        for i, (a, b) in enumerate(zip(left, right)):
            yield from differences(a, b, f"{path}/{i}")
    elif type(left) in (float, int) and type(right) in (float, int):
        if not math.isclose(left, right, abs_tol=1e-6, rel_tol=1e-10):
            yield path, left, right
    elif type(left) != type(right) or left != right:
        yield path, left, right


def compare(asset, public=ROOT / "public"):
    def load(path):
        text = path.read_text("utf-8").strip()
        if path.name == "territories.js":
            text = text.removeprefix("window.territorialData = ").removesuffix(";")
        return json.loads(text)

    if asset.startswith("data-"):
        candidate = load(STAGE.parent / "fragments" / asset)
        series = load(public / "data.json")["datasets"]
        reference = {key: series[key] for key in candidate}
    else:
        candidate = load(STAGE / asset)
        reference = load(public / asset)
    count = 0
    for path, a, b in differences(candidate, reference):
        if count < 4:
            print(asset, path, str(a)[:100], str(b)[:100])
        count += 1
    print(f"{asset}: {count} diferencias")
    return count


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("files", nargs="*")
    names = cli.parse_args().files or [p.name for p in STAGE.glob("*") if p.suffix in (".js", ".json")]
    if not names or sum(compare(name) for name in names):
        raise SystemExit(1)
