"""Dos componentes ENAHO de data.json. Exigir la serie ajustada completa."""
from common import require

LABELS = {"total": "nacional", "urban": "urbano", "rural": "rural"}


def dataset(source, unit, frequency, population, indicators, periods):
    return dict(source=f"trimestre_horas/{source}.csv", computation="129_run_trimestre_horas.do",
                survey="ENAHO", source_date="2026-12-19", weighting="fac500a", unit=unit,
                frequency=frequency, population=population, indicators=indicators,
                periods=periods, groups={})


def hours(rows):
    groups = ["regular", "unregistered"]
    table = dataset("horas", "pen", "annual", "paid14", groups, ["2025"])
    table["hours"] = [20, 24, 30, 36, 40, 44, 48, 60]
    values = {(r["area"], r["group"], r["metric"]): float(r["estimate"]) for r in rows}
    for area in ["total", "urban"]:
        target = table["groups"][LABELS[area]] = {}
        for metric in ("mean", "median", "workers"):
            target[metric] = [[values[area, f"{group}.{h}", metric] for group in groups]
                              for h in table["hours"]]
    return {"hours": table}


def informality(rows):
    series = ["informal", "inside"]
    periods = [f"{y}Q{q}" for y in range(2012, 2026) for q in range(1, 5)]
    table = dataset("series", "pct", "quarter", "workers14", series, periods)
    values = {(r["area"], r["period"], r["group"], r["metric"]): r for r in rows}
    require(len(values) == 3 * 56 * 7, "Se necesita la serie completa de 2012 a 2025 con ajuste X-13")
    for area, label in LABELS.items():
        target = table["groups"][label] = dict(raw=[], adjusted=[], flags=[])
        for period in periods:
            for metric in ("raw", "adjusted"):
                rates = [float(values[area, period, s, metric]["estimate"]) for s in series]
                require(0 <= rates[1] <= rates[0] <= 100, period)
                target[metric].append(rates)
            flags = [int(values[area, period, "flags", name]["estimate"]) for name in ("field", "local", "end")]
            flags += [int(values[area, period, s, "adjusted"]["flag"]) for s in series]
            target["flags"].append(flags)
    return {"informality": table}
