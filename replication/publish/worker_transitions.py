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


def origin_share(row, arm, t, values):
    n, yes, clusters = (int(row[k]) for k in ("n", "num", "den"))
    p, se, lo, hi = values.values()
    require(n >= 100 and 30 <= clusters <= n and 0 <= lo <= p <= hi <= 100, row)
    if t in (-1, 0):
        fixed = t == -1 or arm == "stayers"
        require(yes == n * fixed and lo == p == hi == 100 * fixed and se == 0, row)
    else:
        radius = 1.95996398454 * se
        require(5 <= yes <= n-5 and 0 < p < 100 and se > 0
                and isclose(lo, max(0, p-radius), abs_tol=1e-7)
                and isclose(hi, min(100, p+radius), abs_tol=1e-7), row)
    return dict(n=n, clusters=clusters, **{k: round(v, 7) for k, v in values.items()})


def worker_events(rows):
    origins = {"enaho": 2007, "epen": 2022}
    data = {}
    origin = {}
    gap = {}
    followup = {}
    for row in rows:
        survey, a, b = row["group"].split(":")
        flow = f"{a}:{b}"
        year = row["period"]
        metric, offset = row["metric"].split("_")
        t = int(offset)
        require(survey in origins and flow in EVENT_FLOWS
                and metric in ("earnings", "movers", "stayers", "gap", "followup") and row["flag"] == "0"
                and row["region"] == "00" and row["area"] == "total", row)
        first = origins[survey]
        require(t in WINDOWS[survey] and (year == "pooled" or
                (first <= int(year) < 2025 and first <= int(year)+1+t <= 2025)), row)
        values = {k: float(row[k]) for k in ("estimate", "se", "lower", "upper")}
        value, se, low, high = values.values()
        require(all(map(isfinite, values.values())) and low <= value <= high and se >= 0, row)
        if metric == "followup":
            require((survey, year, flow) == ("enaho", "pooled", "informal:formal")
                    and t in (0, 1, 2) and t not in followup, row)
            n, linked, clusters = (int(row[k]) for k in ("n", "num", "den"))
            require(100 <= n <= linked and 30 <= clusters <= n and 0 <= low <= high <= 100, row)
            if t == 0:
                require(n == linked and all(v == 0 for v in values.values()), row)
            else:
                radius = 1.95996398454 * se
                require(0 < value < 100 and se > 0 and isclose(low, max(0, value-radius), abs_tol=1e-7)
                        and isclose(high, min(100, value+radius), abs_tol=1e-7), row)
            followup[t] = dict(t=t, n=n, linked=linked, clusters=clusters,
                               **{k: round(v, 7) for k, v in values.items()})
            continue
        if metric in ("movers", "stayers"):
            series = origin.setdefault(survey, {}).setdefault(year, {}).setdefault(flow, {})
            point = series.setdefault(t, dict(t=t))
            require(metric not in point, row)
            point[metric] = origin_share(row, metric, t, values)
            continue
        movers, stayers, clusters = (int(row[k]) for k in ("n", "num", "den"))
        require(min(movers, stayers) >= 100 and 30 <= clusters <= movers + stayers, row)
        if t == -1:
            require(all(v == 0 for v in values.values()), row)
        elif metric == "gap" and t == 0:
            require(low == value == high == -100 and se == 0, row)
        else:
            require((metric != "gap" or se > 0)
                    and isclose(value-low, 1.95996398454*se, abs_tol=1e-7)
                    and isclose(high-value, value-low, abs_tol=1e-7), row)
        target = gap if metric == "gap" else data
        series = target.setdefault(survey, {}).setdefault(year, {}).setdefault(flow, {})
        require(t not in series, row)
        series[t] = dict(t=t, movers=movers, stayers=stayers, clusters=clusters,
                         **{k: round(v, 7) for k, v in values.items()})
    require(data.keys() == origin.keys() == gap.keys(), "Faltan encuestas del indicador de origen")
    for survey, years in data.items():
        require(years.keys() == origin[survey].keys() == gap[survey].keys(), survey)
        first = origins[survey]
        if "pooled" in years:
            require(set(years) == {"pooled", *map(str, range(origins[survey], 2025))}, survey)
            require(set(years["pooled"]) == EVENT_FLOWS, survey)
        for year, groups in years.items():
            targets = origin[survey][year]
            gaps = gap[survey][year]
            require(groups.keys() == targets.keys() == gaps.keys(), (survey, year))
            for flow, series in groups.items():
                shares = targets[flow]
                require(shares.keys() == gaps[flow].keys(), (year, flow))
                for points in (series, shares, gaps[flow]):
                    require(-1 in points and 0 in points, (year, flow))
                    require(sorted(points) == list(range(min(points), max(points)+1)), (year, flow))
                    if year == "pooled":
                        require(set(points) == set(WINDOWS[survey]), flow)
                        # El estimador comprueba que cada par posible aporte ambos grupos.
                        for t, point in points.items():
                            point["pairs"] = sum(first <= y+1+t <= 2025 for y in range(first, 2025))
                for arm in ("movers", "stayers"):
                    require(series[-1][arm] == series[0][arm] == max(p[arm] for p in series.values()),
                            (year, flow, arm))
                    require(all(arm in p and p[arm]["n"] <= series[0][arm] for p in shares.values())
                            and shares[-1][arm]["n"] == shares[0][arm]["n"] == series[0][arm],
                            (year, flow, arm))
                for t, point in gaps[flow].items():
                    counts = [shares[t][arm]["clusters"] for arm in ("movers", "stayers")]
                    require(max(counts) <= point["clusters"] <= sum(counts)
                            and all(point[arm] == shares[t][arm]["n"] for arm in ("movers", "stayers")),
                            (year, flow, t))
                groups[flow] = [series[t] for t in sorted(series)]
                targets[flow] = [shares[t] for t in sorted(shares)]
                gaps[flow] = [gaps[flow][t] for t in sorted(gaps[flow])]
    data["origin"] = origin
    data["gap"] = gap
    enaho = origin.get("enaho", {})
    if followup or "pooled" in enaho:
        flow = "informal:formal"
        require("pooled" in enaho and set(followup) == {0, 1, 2}, "Seguimiento ENAHO incompleto")
        last = enaho["pooled"][flow][-1]
        initial = sum(next(p for p in enaho[str(y)][flow] if p["t"] == 0)["movers"]["n"]
                      for y in range(origins["enaho"], origins["enaho"] + last["pairs"]))
        require(initial == followup[0]["linked"] >= followup[1]["linked"] >= followup[2]["linked"],
                "Entrevistas enlazadas incompatibles")
        require(all(followup[2][k] == v for k, v in last["movers"].items()), "Seguimiento en +2")
        data["followup"] = [followup[t] for t in range(3)]
    return data
