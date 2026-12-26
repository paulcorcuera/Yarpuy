"""Matrices, coberturas y perfiles. Solo se exportan celdas publicables."""
from common import require

GROUPS = ("total", "urban", "rural", "men", "women", "young", "prime", "older")
TAGS = ("if", "fi", "wageIF", "wageFI")


def value(row, digits=6):
    return round(float(row["estimate"]), digits) if row["estimate"] not in ("", None) else None


def matrix(cells):
    out = {k: int(cells.pop(k)["n"]) for k in ("base", "linked", "n")}
    out["rows"] = []
    for i in range(1, 7):
        label = f"o{i}"
        info = cells.pop(label)
        if int(info["flag"]):
            require(value(info) is None, "Origen con muestra insuficiente")
            out["rows"].append(None)
            continue
        cols = [cells.pop(f"{label}_d{j}") for j in range(1, 7)]
        pooled = value(cells.pop(label + "_pooled"), 9)
        rates = [value(r, 9) for r in cols]
        thin = [j for j, r in enumerate(cols) if int(r["flag"]) and rates[j] is not None]
        require(abs(sum(v or 0 for v in rates) + pooled - 100) < 1e-7, "Destinos del panel")
        out["rows"].append(dict(n=int(info["n"]), weight=value(info), rates=rates, pooled=pooled, thin=thin))
    return out


def profiles(cells):
    output = {}
    for tag in TAGS:
        info = cells.pop(tag)
        if int(info["flag"]):
            output[tag] = None
            continue
        stats = {}
        for field in ("ingreso", "horas_pri", "edad", "school", "experience", "tenure", "sexo", "area"):
            if f"{tag}_{field}_movers" in cells:
                rows = [cells.pop(f"{tag}_{field}_{arm}") for arm in ("movers", "stayers")]
                stats[field] = [dict(n=int(r["n"]), value=value(r)) for r in rows]
        model = None
        if tag + "_raw" in cells:
            raw, adj = cells.pop(tag+"_raw"), cells.pop(tag+"_adjusted")
            model = dict(movers=int(adj["n"]), stayers=int(adj["num"]), clusters=int(adj["den"]),
                         raw=value(raw), adjusted=value(adj), low=round(float(adj["lower"]), 6),
                         high=round(float(adj["upper"]), 6))
        output[tag] = dict(movers=int(info["n"]), stayers=int(info["num"]), stats=stats, model=model)
    return output


def mobility(rows):
    blocks = {}
    for r in rows:
        survey, group = r["group"].split("_")
        block = blocks.setdefault((survey, int(r["period"]), r["area"], group), {})
        require(r["metric"] not in block and r["region"] == "00", "Celda duplicada en movilidad")
        block[r["metric"]] = r
    result = {}
    for survey, start in (("enaho", 2007), ("epen", 2022)):
        result[survey] = {}
        for year in range(start, 2025):
            windows = result[survey][str(year)] = {}
            for window in (("waves", "month", "quarter") if survey == "enaho" else ("month",)):
                domains = windows[window] = {}
                for group in GROUPS:
                    cells = blocks.pop((survey, year, window, group))
                    out = domains[group] = matrix(cells)
                    if year == 2024:
                        out["profiles"] = profiles(cells)
                    require(not cells, "Celdas desconocidas en movilidad")
                for parts in (("urban", "rural"), ("men", "women"), ("young", "prime", "older")):
                    for k in ("base", "linked", "n"):
                        require(sum(domains[g][k] for g in parts) == domains["total"][k],
                                f"Cobertura del panel {survey} {year} {window}")
            if survey == "epen":
                windows["quarter"] = windows["month"]
    require(not blocks, "Se encontraron cortes de movilidad no previstos")
    return result


def piura(rows):
    """La ficha local sigue el destino de los asalariados informales (origen 2)."""
    records = {}
    for row in rows:
        key = row["group"], row["metric"]
        require(key not in records and str(row["region"]) == "20", "Clave de Piura")
        records[key] = row
    output = {}
    for group in ("epen", "enaho", "pooled"):
        codes = [1, 2, 3, 5, 6, 7, 0] if group == "epen" else range(1, 9)
        cells = [records.pop((group, f"d{i}")) for i in codes]
        total = float(cells[0]["den"])
        rates = [value(r, 9) for r in cells]
        require(all(float(r["den"]) == total for r in cells) and abs(sum(rates) - 100) < 1e-7,
                "Destinos incompletos en Piura")
        output[group] = {"2": dict(n=sum(int(r["n"]) for r in cells), weight=round(total, 6),
                                   rates=rates, thin=[j for j, r in enumerate(cells) if int(r["flag"])])}
    require(not records, "Cortes adicionales en Piura")
    return output
