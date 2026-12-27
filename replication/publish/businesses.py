"""Fichas de los negocios reportados por los titulares de actividades principales."""
from math import isclose

from common import require

PERCENTILES = (5, 10, 25, 50, 75, 90, 95)
SHARES = ("withUnpaid", "zeroSales", "zeroProfit", "negativeProfit", "nonpositiveProfit")
AMOUNTS = ("sales", "profit")
COMMON_AMOUNTS = (*AMOUNTS, "cash")
METRICS = {"people", *AMOUNTS, "medianSales", "medianProfit", "paid", "unpaid", *SHARES}
METRICS.update(f"{k}P{p}" for k in AMOUNTS for p in PERCENTILES if p != 50)
COMMON_METRICS = {"people", *COMMON_AMOUNTS, "medianSales", "medianProfit", "medianCash", "nonpositiveProfit"}
COMMON_METRICS.update(f"{k}P{p}" for k in COMMON_AMOUNTS for p in PERCENTILES if p != 50)


def percentiles(cell, amounts):
    for k in amounts:
        median = "median" + k.title()
        cell[k + "P50"] = cell[median]
        if median in cell["flagged"]:
            cell["flagged"].append(k + "P50")
        cuts = [cell[f"{k}P{p}"] for p in PERCENTILES]
        require(cuts == sorted(cuts) and (k != "sales" or cuts[0] >= 0), cell)


def businesses(rows):
    data, years = {}, set()
    for r in rows:
        y, area, group, metric = (r[k] for k in ("period", "area", "group", "metric"))
        years.add(int(y))
        common = metric.startswith("common.")
        metric = metric.removeprefix("common.")
        require(r["region"] == "00" and int(y) != 2020 and metric in (COMMON_METRICS if common else METRICS), r)
        groups = data.setdefault(area, {}).setdefault(y, {})
        cell = groups.setdefault(group, {})
        if common:
            cell = cell.setdefault("common", {})
        require(metric not in cell and cell.setdefault("n", int(r["n"])) == int(r["n"]) >= 30, r)
        # Todos los montos y cortes del mismo panel deben usar los mismos pesos.
        people = float(r["estimate"] if metric == "people" else r["den"])
        require(isclose(cell.setdefault("_weight", people), people, rel_tol=1e-12), r)
        cell.setdefault("flagged", [])
        cell[metric] = round(float(r["estimate"]), 8)
        if int(r["flag"]):
            cell["flagged"].append(metric)

    def closes(total, a, b, fields=(*AMOUNTS, *SHARES, "paid", "unpaid")):
        require(total["n"] == a["n"] + b["n"]
                and isclose(total["people"], a["people"] + b["people"]), "Partición de titulares")
        for k in fields:
            average = (a[k] * a["people"] + b[k] * b["people"]) / total["people"]
            require(isclose(total[k], average, abs_tol=1e-7), k)
        if "common" in total:
            closes(total["common"], a["common"], b["common"], (*COMMON_AMOUNTS, "nonpositiveProfit"))

    require(set(data) == {"total", "urban", "rural"}, "Ámbito")
    for y in map(str, years):
        for area in data.values():
            groups = area[y]
            require(set(groups) == {"all", "registered", "unregistered"}, y)
            for cell in groups.values():
                common = cell["common"]
                del cell["_weight"], common["_weight"]
                require(set(cell) == METRICS | {"n", "flagged", "common"}
                        and all(0 <= cell[k] <= 100 for k in SHARES)
                        and isclose(cell["zeroProfit"] + cell["negativeProfit"],
                                    cell["nonpositiveProfit"], abs_tol=1e-7)
                        and cell["unpaid"] + 1e-7 >= cell["withUnpaid"] / 100, cell)
                require(set(common) == COMMON_METRICS | {"n", "flagged"}
                        and common["n"] <= cell["n"] and 0 < common["people"] <= cell["people"]
                        and 0 <= common["nonpositiveProfit"] <= 100, common)
                percentiles(cell, AMOUNTS)
                percentiles(common, COMMON_AMOUNTS)
            closes(groups["all"], groups["registered"], groups["unregistered"])
        for group in data["total"][y]:
            closes(data["total"][y][group], data["urban"][y][group], data["rural"][y][group])
    return {"years": sorted(years), "data": data}
