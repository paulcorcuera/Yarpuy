"""Perfiles de panel. Solo se publican tamaños y medias con base suficiente."""
from importlib import import_module
from math import isclose, isfinite

from common import require

PAIRS = import_module("23_workerTransitions").PAIRS
FLOWS = {f"{a}:{b}" for pair in PAIRS for a in pair for b in pair}
EVENT_FLOWS = {f"{a}:{b}" for pair in PAIRS for a in pair for b in pair if a != b}
WINDOWS = {"enaho": range(-3, 3), "epen": range(-1, 1)}
METRICS = {"n", "age", "female", "secondary", "higher", "hours", "rural"}


def worker_transitions(rows):
    data = {}
    for row in rows:
        survey, flow = row["group"].split(":", 1)
        year, metric = row["period"], row["metric"]
        require(survey in ("enaho", "epen") and flow in FLOWS and row["region"] == "00"
                and row["area"] == "total", row)
        cell = data.setdefault(survey, {}).setdefault(year, {}).setdefault(flow, {})
        n, v = int(row["n"]), row["estimate"]
        require(metric not in cell and row["flag"] == ("0" if v else "1"), row)
        if not v:
            cell[metric] = None
            continue
        value = float(v)
        require(n >= 100, row)
        if metric == "n":
            require(value == n, row)
            cell[metric] = n
        else:
            low, high = {"age": (14, 120), "hours": (0, 168)}.get(metric, (0, 100))
            require(low <= value <= high and float(row["den"]) > 0
                    and isclose(value * float(row["den"]), float(row["num"])), row)
            cell[metric] = dict(n=n, value=round(value, 7))
    for survey, years in data.items():
        expected = METRICS | {"married"} if survey == "enaho" else METRICS
        for year, groups in years.items():
            require(set(groups) == FLOWS, (survey, year))
            for flow, cell in groups.items():
                require(set(cell) == expected, (survey, year, flow))
                for metric, stat in cell.items():
                    if metric != "n" and stat:
                        require(cell["n"] and stat["n"] <= cell["n"], (survey, year, flow, metric))
    return data


def worker_events(rows):
    origins = {"enaho": 2007, "epen": 2022}
    data = {}
    for row in rows:
        survey, a, b = row["group"].split(":")
        flow = f"{a}:{b}"
        year = row["period"]
        metric, offset = row["metric"].split("_")
        t = int(offset)
        require(survey in origins and flow in EVENT_FLOWS
                and metric == "earnings" and row["flag"] == "0"
                and row["region"] == "00" and row["area"] == "total", row)
        first = origins[survey]
        require(t in WINDOWS[survey] and (year == "pooled" or
                (first <= int(year) < 2025 and first <= int(year)+1+t <= 2025)), row)
        movers, stayers, clusters = (int(row[k]) for k in ("n", "num", "den"))
        require(min(movers, stayers) >= 100 and 30 <= clusters <= movers + stayers, row)
        values = {k: float(row[k]) for k in ("estimate", "se", "lower", "upper")}
        value, se, low, high = values.values()
        require(all(map(isfinite, values.values())) and low <= value <= high and se >= 0, row)
        if t == -1:
            require(all(v == 0 for v in values.values()), row)
        else:
            require(isclose(value-low, 1.95996398454*se, abs_tol=1e-7)
                    and isclose(high-value, value-low, abs_tol=1e-7), row)
        series = data.setdefault(survey, {}).setdefault(year, {}).setdefault(flow, {})
        require(t not in series, row)
        series[t] = dict(t=t, movers=movers, stayers=stayers, clusters=clusters,
                         **{k: round(v, 7) for k, v in values.items()})
        if year == "pooled":
            # El estimador comprueba que cada par posible aporte ambos grupos.
            series[t]["pairs"] = sum(first <= y+1+t <= 2025 for y in range(first, 2025))
    for survey, years in data.items():
        if "pooled" in years:
            require(set(years) == {"pooled", *map(str, range(origins[survey], 2025))}, survey)
            require(set(years["pooled"]) == EVENT_FLOWS, survey)
        for year, groups in years.items():
            for flow, series in groups.items():
                require(-1 in series and 0 in series, (year, flow))
                if year == "pooled":
                    require(set(series) == set(WINDOWS[survey]), flow)
                require(sorted(series) == list(range(min(series), max(series)+1)), (year, flow))
                for arm in ("movers", "stayers"):
                    require(series[-1][arm] == series[0][arm] == max(p[arm] for p in series.values()),
                            (year, flow, arm))
                groups[flow] = [series[t] for t in sorted(series)]
    return data
