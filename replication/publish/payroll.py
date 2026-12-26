"""Formatear únicamente resultados de Python. Las reservas se deciden al estimar."""

import csv
from pathlib import Path


GROUPS = Path(__file__).resolve().parents[1] / "reference/payroll_groups.csv"
ORIGINS = ["T", "P"]
OUTCOMES = ["T_mismo", "P_mismo", "T_otro", "P_otro", "sin_planilla", "otro_o_incierto"]


def count(row):
    # Nunca usar el numerador interno para reconstruir una celda reservada.
    if int(row["flag"]):
        if row["estimate"]:
            raise ValueError("Una celda reservada contiene una estimación")
        return None
    n = float(row["estimate"])
    if not n.is_integer() or n < 0:
        raise ValueError("Se esperaba un recuento entero no negativo")
    return int(n)


def payroll_contracts(rows):
    values = {}
    metrics = ("hires", "temporaryHires", "undeterminedHires", "jobs", "temporaryJobs")
    for row in rows:
        if row["group"] == "contracts":
            values.setdefault(row["period"], {})[row["metric"]] = count(row)
    if not values:
        raise ValueError("Faltan los flujos de contratos")
    return [dict(month=p, **{k: values[p][k] for k in metrics}) for p in sorted(values)]


def series(rows):
    with GROUPS.open(encoding="utf-8") as f:
        categories = {r["grupo"]: r["dimension"] for r in csv.DictReader(f)}
    values = {k: {} for k in categories}
    for row in rows:
        group, key = row["group"], row["metric"]
        if group in categories:
            value = count(row) if key in ("posts", "valid") else float(row["estimate"])
            values[group].setdefault(key, {})[row["period"]] = value
    return categories, values


def payroll_trends(rows):
    categories, values = series(rows)
    periods = sorted(values["nacional"]["posts"])
    groups = {}
    for name, dim in categories.items():
        g = values[name]
        metrics = ["mean", "median", "meanReal", "medianReal", "valid"]
        if dim == "tamano_empresa":
            metrics.append("posts")
        groups[name] = {k: [g[k][p] for p in periods] for k in metrics}
        for k in ("quarter", "annual"):
            groups[name][k] = [g[k][p] for p in sorted(values["nacional"].get(k, {}))]
    return dict(periods=periods, groups=groups)


def payroll_dataset(rows):
    """Sección datasets.payroll de data.json. Mantener los metadatos de la serie histórica."""
    categories, values = series(rows)
    periods = sorted(values["nacional"]["posts"])
    groups = {k: dict(raw=[[values[k]["posts"][p]] for p in periods], dimension=dim)
              for k, dim in categories.items() if dim != "tamano_empresa"}
    return dict(source="PLAME/results/tables/series_mensuales.csv", computation="code/analysis/45_plame.do",
                survey="PLAME", source_date="2026-11-29", weighting="none", unit="jobs",
                frequency="month", population="posts", indicators=["posts"], periods=periods,
                groups=groups)


def transitions(rows):
    values, periods = {}, set()
    for row in rows:
        if row["group"] in ORIGINS:
            periods.add(row["period"])
            key = row["region"], row["period"], row["group"], row["metric"]
            if key in values:
                raise ValueError(f"Transición duplicada {key}")
            values[key] = count(row)
    if not periods:
        raise ValueError("Las transiciones requieren meses en dos años consecutivos")
    data = {f"{i:02}": {} for i in range(26)}
    for c in data:
        for p in sorted(periods):
            cell = {"total": {}}
            for g in ORIGINS:
                cell["total"][g] = values[c, p, g, "total"]
                cell[g] = [values[c, p, g, k] for k in OUTCOMES]
            data[c][p] = cell
    return dict(origins=ORIGINS, destinations=OUTCOMES, periods=sorted(periods), data=data)


def contributions(rows):
    """Reconstruir años y meses con sus siete tramos y el total de puestos con pago."""
    data = {}
    for row in rows:
        period = row["period"]
        year, month = period[:4], period[5:] or "all"
        month_data = data.setdefault(year, {}).setdefault(month, {"rows": [{} for _ in range(8)]})
        group, key = row["group"], row["metric"]
        if group == "coverage":
            month_data[key] = count(row)
        else:
            i = int(group.removeprefix("band"))
            month_data["rows"][i][key] = count(row) if key == "count" else float(row["estimate"])
    for records in data.values():
        for record in records.values():
            if len(record) != 5 or any(len(band) != 5 for band in record["rows"]):
                raise ValueError("Verificar la cobertura de aportes")
    return data


def exposure(rows):
    """Ordenar los perfiles, cuartiles y bandas ya estimados por ambos programas."""
    with GROUPS.with_name("payroll_industries.csv").open(encoding="utf-8") as f:
        names = {item["sector"]: item["id"] for item in csv.DictReader(f)}
    events = {}
    for row in rows:
        period, variant, code = row["period"], row["area"], row["region"]
        event = events.setdefault((period, variant), dict(effective=period, variant=variant,
                                  months=[None] * 3, regions={}, between={}, bySize={}, bySector={}))
        group, key = row["group"].split("."), row["metric"]
        value = float(row["estimate"])
        if group[0] == "event":
            if key.startswith("month"):
                date = str(int(value))
                event["months"][int(key[-1])] = date[:4] + "-" + date[-2:]
            else:
                event[key] = int(value)
            continue
        kind = group.pop(0)
        cell = event[kind].setdefault(code, {})
        if kind in ("regions", "between"):
            if group:
                quartiles = cell.setdefault(group[0], [{} for _ in range(4)])
                cell = quartiles[int(group[1])]
        else:
            if kind == "bySector":
                sectors = group.pop(0).split("-")
                members = [names[i] for i in sectors]
                sector = members[0] if len(members) == 1 else "grouped"
                cell = cell.setdefault(sector, dict(id=sector, members=members))
            if len(group) == 4:
                table, low, high, coverage = group
                cells = cell.setdefault(table, {})
                cell = cells.setdefault(int(low), dict(lower=int(low), upper=int(high) or None))
            else:
                coverage, = group
            cell = cell.setdefault(coverage, {})
            if "." in key:
                rule, key = key.split(".")
                cell = cell.setdefault(rule, {})
        rounded = round(value, 8 if key == "payShare" else 6)
        cell[key] = int(rounded) if rounded.is_integer() else rounded

    def order_sizes(cell):
        for table in ("bands", "detail"):
            items = cell.get(table, {})
            cell[table] = [items[low] for low in sorted(items)]

    for event in events.values():
        if any(m is None for m in event["months"]):
            raise ValueError("Revisar los meses previos a la RMV")
        for i in range(26):
            code = f"{i:02}"
            order_sizes(event["bySize"][code])
            cells = event["bySector"][code]
            for cell in cells.values():
                order_sizes(cell)
            order = [*names.values(), "grouped"]
            event["bySector"][code] = [cells[k] for k in order if k in cells]
    return {"events": sorted(events.values(), key=lambda x: (x["variant"], x["effective"]))}


def gender(rows):
    """Estudios CCK. Cada componente publicado proviene de una estimación contrastable."""
    data = {"start": 2020, "end": 2025}
    for row in rows:
        if row["period"] != "2020-2025":
            raise ValueError("La comparación requiere los seis febreros de 2020–2025")
        item = data
        if row["group"] != "meta":
            for level in row["group"].split("."):
                item = item.setdefault(level, {})
        key = row["metric"]
        if key in item:
            raise ValueError(f"Componente CCK repetido {key}")
        if key == "anchorReversal":
            item[key] = bool(count(row))
        elif key in ("unknown", "inconsistentAge", "payments", "workers", "firms", "movers",
                     "minimum", "origin", "linked", "comparable", "agree"):
            item[key] = count(row)
        else:
            item[key] = float(row["estimate"])
    data["bins"] = [data["bins"][str(i)] for i in range(10)]
    return data


def variance(rows):
    """Conservar las muestras, los cuatro ajustes y el error numérico de cada ventana."""
    panels = {}
    integers = {"n", "workers", "firms", "movers", "atCap", "probes", "sketches"}
    for row in rows:
        period = row["period"]
        start, end = map(int, period.split("-"))
        item = panels.setdefault(period, dict(start=start, end=end))
        for level in row["group"].split("."):
            item = item.setdefault(level, {})
        key = row["metric"]
        if key in item:
            raise ValueError(f"Componente AKM duplicado {period} {key}")
        item[key] = count(row) if key in integers else float(row["estimate"])
    dates = [f"{year}-{year+1}" for year in range(2020, 2025)] + ["2020-2025"]
    if set(panels) != set(dates):
        raise ValueError("Se requieren las cinco parejas y el panel agrupado")
    for period in dates:
        fits = panels[period]["fits"]
        if set(fits) != {"largest", "plugin", "ho", "kss"}:
            raise ValueError(f"Faltan modelos en {period}")
        if len(panels[period]["mcse"]) != 5 or "maxLeverage" not in panels[period]["samples"]["leaveout"]:
            raise ValueError(f"Faltan diagnósticos en {period}")
    return dict(windows=[panels[key] for key in dates[:-1]], pooled=panels[dates[-1]],
                probes=200, seed=24102026)
