"""GCC portátil para herramientas C++ cuando no hay compilador en Windows."""
import hashlib
import os
from pathlib import Path
import shutil
from urllib.request import urlopen
from zipfile import ZipFile

from common import ROOT, require

URL = "https://github.com/brechtsanders/winlibs_mingw/releases/download/16.2.0posix-23.1.3-14.0.0-ucrt-r3/winlibs-x86_64-posix-seh-gcc-16.2.0-mingw-w64ucrt-14.0.0-r3.zip"
SHA256 = "3c69305081e4a647144339a936244fcf7d3d9e558319e1ad7be2cd2886d4b6a1"


def configure():
    if shutil.which("g++") or os.name != "nt":
        return
    tools = ROOT / ".tools"
    tools.mkdir(exist_ok=True)
    binary = tools / "mingw64/bin/g++.exe"
    if not binary.exists():
        package = tools / "gcc.zip"
        if not package.exists():
            with urlopen(URL, timeout=300) as src, package.with_suffix(".part").open("wb") as out:
                shutil.copyfileobj(src, out)
            package.with_suffix(".part").replace(package)
        with package.open("rb") as f:
            require(hashlib.file_digest(f, "sha256").hexdigest() == SHA256, "Revisar ZIP de WinLibs")
        with ZipFile(package) as z:
            z.extractall(tools)
    require(binary.is_file(), "Falta el ejecutable de WinLibs")
    os.environ["PATH"] = str(binary.parent) + os.pathsep + os.environ["PATH"]
