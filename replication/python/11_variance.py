"""Varianza AKM. Reconstruir ambas redes y estimar efectos y ajustes HO y KSS."""
import math
import os
from pathlib import Path
import struct
import subprocess
from tempfile import TemporaryDirectory

import numpy as np
import pandas as pd

from common import PLAME, WORK, require
from february_panel import IDS, panel, records
from fevc import kss
from worker_effects import compile_solver, fit
from worker_graph import reconstruct


def counts(data):
    jobs = data.groupby("worker").firm.nunique()
    wages = np.log(data.income.to_numpy())
    return dict(n=len(data), workers=len(jobs), firms=data.firm.nunique(), movers=int((jobs > 1).sum()),
                mean=wages.mean(), variance=wages.var(), atCap=int(data.capped.sum()))


def dense(v):
    return pd.factorize(v, sort=True)[0].astype("int32")


def components(worker, firm, covariance, total, adjusted):
    require(min(worker, firm, total, adjusted) > 0, "Revisar los momentos AKM")
    require(abs(worker + firm + 2 * covariance - total) < 1e-8, "Identidad de varianzas")
    return dict(worker=worker, firm=firm, covariance=covariance, sorting=2 * covariance,
                total=total, adjusted=adjusted, r2=total / adjusted,
                correlation=covariance / math.sqrt(worker * firm))


def direct(exe, data):
    """Efectos anuales y de empresa después de absorber los efectos de persona."""
    w, f = dense(data.worker), dense(data.firm)
    y = np.log(data.income.to_numpy())
    t = (data.year - data.year.min()).to_numpy()
    zeros = np.zeros(len(y), dtype="int8")
    psi, alpha, delta = fit(exe, w, f, t, zeros, zeros, y, False, all_components=True)
    direct_fit = components(alpha.var(), psi.var(), np.cov(alpha, psi, ddof=0)[0, 1],
                            (alpha + psi).var(), (y - delta).var())
    return direct_fit, w, f


def projection_solver(folder):
    exe = Path(folder) / ("projection.exe" if os.name == "nt" else "projection")
    source = Path(__file__).with_name("akm_projection.cpp")
    subprocess.run(["g++", "-std=c++17", "-O3", "-march=native", "-fopenmp",
                    "-o", str(exe), str(source)], check=True)
    return exe


def homoskedastic(exe, w, f, fit, pooled):
    """Corrección bajo homocedasticidad. El ajuste de año se mantiene fijo."""
    probes = 256 if pooled else 1024
    order = np.lexsort((f, w))
    raw = struct.pack("<i", len(w)) + w[order].astype("<i4").tobytes() + f[order].astype("<i4").tobytes()
    job = subprocess.run([str(exe), str(probes), "384", "24102026", "10"], input=raw,
                         stdout=subprocess.PIPE, check=True)
    n, workers, firms, trace, error, maximum, _ = map(float, job.stdout.split())
    require(n == len(w) and workers == w.max() + 1 and firms == f.max() + 1, "Diseño de proyección")
    rank = workers + firms - 1
    scale = (fit["adjusted"] - fit["total"]) / (n - rank)
    corrected = components(fit["worker"] - (workers - firms + trace) * scale,
                           fit["firm"] - trace * scale,
                           fit["covariance"] - (firms - 1 - trace) * scale,
                           fit["total"] - (rank - 1) * scale, fit["adjusted"])
    corrected.update(probes=probes, traceMCSE=error * scale)
    return corrected, dict(maxLeverage=maximum, sketches=384)


def unfiltered(years):
    """Contar códigos distintos en los padrones originales, antes de elegir un puesto."""
    result = {}
    for year in years:
        frame = pd.read_csv(PLAME / f"puestos_{year}02.csv", usecols=IDS,
                            dtype="str", keep_default_na=False)
        require(not frame.eq("").any().any(), "Revisar identificadores faltantes en febrero")
        result[year] = (len(frame), pd.Index(frame.uuid_trabajador.unique()),
                        pd.Index(frame.uuid_empresa.unique()))
    return result


def results(years, *, pooled_only=False):
    years = list(years)
    require(len(years) >= 2, "La varianza necesita dos febreros consecutivos")
    # Permite repetir solo el panel largo tras ejecutar los cinco pares.
    if pooled_only:
        require(years == list(range(2020, 2026)), "El panel completo requiere los seis febreros")
    dates = [] if pooled_only else list(zip(years, years[1:]))
    if years == list(range(2020, 2026)):
        dates.append((2020, 2025))
    full = panel(years)
    totals = unfiltered(years)
    with TemporaryDirectory(dir=WORK) as folder:
        solver = compile_solver(folder)
        design = projection_solver(folder)
        for begin, end in dates:
            period = f"{begin}-{end}"
            print("AKM", period, flush=True)
            n, workers, firms = totals[begin]
            for year in range(begin + 1, end + 1):
                amount, w, f = totals[year]
                n += amount
                workers, firms = workers.union(w, sort=False), firms.union(f, sort=False)
            yield from records(period, "payroll", dict(n=n, workers=len(workers), firms=len(firms)))
            window = full[full.year.between(begin, end)].sort_values(["worker", "year"])
            yield from records(period, "samples.all", counts(window))
            base = window[window.worker.duplicated(keep=False)]
            yield from records(period, "samples.eligible", counts(base))
            largest, retained, _ = reconstruct(base.worker, base.firm)
            for sample, model, keep in (("largest", "largest", largest), ("leaveout", "plugin", retained)):
                selected = base[keep]
                yield from records(period, "samples." + sample, counts(selected))
                estimates, w, f = direct(solver, selected)
                yield from records(period, "fits." + model, estimates)
            corrected, leverage = homoskedastic(design, w, f, estimates, end > begin + 1)
            yield from records(period, "fits.ho", corrected)
            yield from records(period, "samples.leaveout", leverage)

            # Enviar al motor numérico los vínculos que retuvo la poda de Python.
            # La estimación sin corrección debe coincidir con el ajuste directo.
            output = kss(w, f, np.log(selected.income.to_numpy()), (selected.year - begin).to_numpy())
            for key in ("worker", "firm", "covariance", "total"):
                require(abs(getattr(output.plugin, key) - estimates[key]) < 1e-7, key)
            k = output.corrected
            yield from records(period, "fits.kss", components(k.worker, k.firm, k.covariance,
                                                            k.total, estimates["adjusted"]))
            s = output.numerical_mcse
            yield from records(period, "mcse", dict(worker=s.worker, firm=s.firm, covariance=s.covariance,
                                                   sorting=2 * s.covariance, total=s.total))
