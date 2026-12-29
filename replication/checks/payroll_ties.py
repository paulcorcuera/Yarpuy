"""Contrastar los selectores históricos con PLAME y arbitrar los cambios en el CSV original.

Diagnóstico opcional, sin escribir filas. El archivo histórico no interviene en la estimación.
"""
import argparse
from collections import Counter, defaultdict
import csv
from decimal import Decimal
import hashlib
from pathlib import Path

from release import require


# SHA-256 de la concatenación de las seis huellas binarias, en orden de año.
ARCHIVE = "22f4d68f733dcc8518239ccf6dcbccf2eeb807fb945d56f356488134558c3ef8"
WORKER, FIRM = "uuid_trabajador", "uuid_empresa"


def winner(jobs):
    """Sumar montos decimales por empresa, desempatar y recién entonces exigir pago de febrero."""
    totals = {firm: sum(months.values()) for firm, months in jobs.items()}
    maximum = max(totals.values())
    tied = sorted(firm for firm, value in totals.items() if value == maximum)
    first = tied[0] if jobs[tied[0]].get(2, 0) > 0 else None
    return first, tied


def float_bounds(months):
    """Mínimo y máximo posibles al sumar secuencialmente hasta doce doubles en distinto orden."""
    amounts = list(map(float, months.values()))
    require(0 < len(amounts) <= 12, "Se esperaba un monto por mes")
    # La suma es monótona. Basta probar cada posible último mes y los dos extremos previos.
    bounds = [(0., 0.)]
    for mask in range(1, 1 << len(amounts)):
        steps = [(bounds[mask ^ (1 << i)], x) for i, x in enumerate(amounts) if mask & (1 << i)]
        bounds.append((min(lo + x for (lo, _), x in steps), max(hi + x for (_, hi), x in steps)))
    return bounds[-1]


def calendar_winner(jobs):
    """Reproducir la comparación anterior, que sumaba en orden calendario en doble precisión."""
    totals = {}
    for firm, months in jobs.items():
        value = 0.
        for m in sorted(months):
            value += float(months[m])
        totals[firm] = value
    first = min(totals, key=lambda f: (-totals[f], f))
    return first if jobs[first].get(2, 0) > 0 else None


def read_year(path):
    import pandas as pd
    cols = [WORKER, FIRM, "primero_anual", "primero_febrero", "empate_anual", "febrero"]
    return pd.read_stata(path, columns=cols, convert_categoricals=False)


def changes(old, new):
    """Comprobar también el selector mensual, que incluye a quienes salen de la muestra anual."""
    def ordered(data, flag):
        part = data.loc[data[flag] == 1].set_index(WORKER)
        require(part.index.is_unique, "Más de un empleador seleccionado por persona")
        return part if part.index.is_monotonic_increasing else part.sort_index()

    a, b = (ordered(data, "primero_febrero") for data in (old, new))
    require(a.index.equals(b.index) and a[FIRM].equals(b[FIRM]) and a.febrero.equals(b.febrero),
            "Cambió la selección por pago de febrero")
    require((a.empate_anual <= b.empate_anual).all(), "Se perdió un empate anual")
    added_ties = set(a.index[a.empate_anual != b.empate_anual])
    del a, b
    a, b = (ordered(data, "primero_anual") for data in (old, new))
    gained = b.index.difference(a.index)
    lost = a.index.difference(b.index)
    shared = a.index.intersection(b.index, sort=False)
    x, y = a.loc[shared], b.loc[shared]
    require(x.febrero.equals(y.febrero), "Se modificó el pago de febrero")
    switched = set(shared[x[FIRM] != y[FIRM]])
    require(added_ties == switched.union(gained, lost), "Cambios distintos de los nuevos empates")
    choices = {w: (a.at[w, FIRM] if w in a.index else None, b.at[w, FIRM] if w in b.index else None)
               for w in added_ties}
    return (len(a), len(b), len(switched), len(gained), len(lost)), choices


def manifest(base, filename):
    with (base / "spec" / filename).open(encoding="utf-8-sig", newline="") as stream:
        return list(csv.DictReader(stream))

def original_payments(base, year, workers):
    """Releer los doce CSV verificados. Excluir claves incompletas, repetidas y sin monto."""
    names = {w.encode("ascii"): w for w in workers}
    totals = {w: defaultdict(dict) for w in workers}
    files = {r["year"]: r for r in manifest(base, "sources.csv")}
    expected = {r["mes"]: int(r["puestos"]) for r in manifest(base, "controles.csv")}
    irregular = {(r["mes"], int(r["fila_csv"])) for r in manifest(base, "incidencias.csv")}
    for month in range(1, 13):
        date = f"{year}{month:02}"
        spec = files[date]
        digest = hashlib.sha256()
        rows = []
        with (base / "data/raw" / spec["path"]).open("rb") as stream:
            header = stream.readline()
            digest.update(header)
            require(header.lower().split(b";")[1:3] == [b"uuid_trabajador", b"uuid_empresa"],
                    "Revisar cabecera del MTPE")
            for i, line in enumerate(stream, 2):
                digest.update(line)
                # En los originales el segundo campo es el identificador, antes de todo texto libre.
                code = line.split(b";", 2)[1].strip().strip(b'"').strip()
                if code not in names:
                    continue
                require((date, i) not in irregular, "Revisar incidencia de origen en el contraste")
                row = next(csv.reader([line.decode("utf8")], delimiter=";"))
                require(len(row) == 16 and row[3] == date, "Fila inesperada en el contraste")
                firm = row[2].strip()
                if firm:
                    rows.append((names[code], firm, row[-1].strip()))
        require(i - 1 == expected[date] and digest.hexdigest() == spec["sha256"],
                f"Revisar original {date}")
        count = Counter((worker, firm) for worker, firm, _ in rows)
        for worker, firm, token in rows:
            if count[worker, firm] != 1 or token.upper() in ("", "NA", "N/A", "NULL", "SIN INFORMACIÓN", "NO DETERMINADO"):
                continue
            amount = Decimal(token.replace(",", "."))
            require(amount >= 0 and amount == amount.quantize(Decimal("0.000001")), "Revisar precisión")
            totals[worker][firm][month] = amount
    return totals


def audit(archive, base):
    digest = hashlib.sha256()
    for year in range(2020, 2026):
        with (archive / f"febrero_{year}.dta").open("rb") as stream:
            digest.update(hashlib.file_digest(stream, "sha256").digest())
    require(digest.hexdigest() == ARCHIVE, "Revisar versión de los selectores anteriores")
    print("año,anterior,actual,cambios_empresa,altas,bajas,empates_exactos,cambios_con_suma_calendario")
    for year in range(2020, 2026):
        name = f"febrero_{year}.dta"
        counts, choices = changes(read_year(archive / name), read_year(base / "output/stata" / name))
        calendar_changes = 0
        if choices:
            payroll = original_payments(base, year, choices)
            for worker, (old, new) in choices.items():
                selected, tied = winner(payroll[worker])
                require(selected == new and len(tied) >= 2, "El máximo decimal no reproduce la selección")
                # Un ganador sin pago positivo en febrero queda fuera del selector guardado.
                alternatives = [f for f in tied[1:] if (f if payroll[worker][f].get(2, 0) > 0 else None) == old]
                require(alternatives, "El empate no explica la selección anterior")
                bounds = {f: float_bounds(payroll[worker][f]) for f in tied}
                require(any(bounds[f][1] > max(bounds[g][0] for g in tied if g != f) for f in alternatives),
                        "El orden de suma no explica la selección anterior")
                calendar_changes += calendar_winner(payroll[worker]) != old
        print(year, *counts, len(choices), calendar_changes, sep=",", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path, help="Directorio histórico de los seis febrero_AAAA.dta")
    parser.add_argument("base", type=Path, help="Raíz de PLAME-Peru-public con originales y salida de Stata")
    args = parser.parse_args()
    audit(args.archive, args.base)
