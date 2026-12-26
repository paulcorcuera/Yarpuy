"""Preparar entradas locales del visor y registrar las tablas usadas por Python."""
import hashlib
import os
import shutil
import subprocess
from urllib.request import urlopen

from common import ROOT, require

VERSION = "v24.24.0"
SHA256 = "48d1892809ac34d21aed7b21b3fbf6d6a4273b34a6637215e02f2d8fcefcb38e"


def node():
    override = os.environ.get("YARPUY_NODE")
    if override:
        return override
    if os.name != "nt":
        return "node"
    folder = ROOT / ".tools" / VERSION
    folder.mkdir(parents=True, exist_ok=True)
    binary = folder / "node.exe"
    partial = folder / "python.part"
    if not binary.exists():
        url = f"https://nodejs.org/dist/{VERSION}/win-x64/node.exe"
        with urlopen(url, timeout=180) as src, partial.open("wb") as dst:
            shutil.copyfileobj(src, dst)
    source = binary if binary.exists() else partial
    with source.open("rb") as f:
        require(hashlib.file_digest(f, "sha256").hexdigest() == SHA256, "Revisar la descarga de Node.js")
    if source == partial:
        partial.replace(binary)
    return binary


def prepare(*options):
    subprocess.run([node(), ROOT / "checks/browser_tables.mjs", "python", *options],
                   cwd=ROOT.parent, check=True)
