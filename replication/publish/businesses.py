"""Fichas de los negocios reportados por los titulares de actividades principales."""
from math import isclose

from common import require

PERCENTILES = (5, 10, 25, 50, 75, 90, 95)
SHARES = ("withUnpaid", "zeroSales", "zeroProfit", "negativeProfit", "nonpositiveProfit")
AMOUNTS = ("sales", "profit")
METRICS = {"people", *AMOUNTS, "medianSales", "medianProfit", "paid", "unpaid", *SHARES}
METRICS.update(f"{k}P{p}" for k in AMOUNTS for p in PERCENTILES if p != 50)


def businesses(rows):
    data, years = {}, set()
    for r in rows:
        y, area, group, metric = (r[k] for k in ("period", "area", "group", "metric"))
        years.add(int(y))
        require(r["region"] == "00" and int(y) != 2020 and metric in METRICS, r)
        groups = data.setdefault(area, {}).setdefault(y, {})
        cell = groups.setdefault(group, {"n": int(r["n"]), "flagged": []})
        require(metric not in cell and cell["n"] == int(r["n"]) >= 30, r)
        cell[metric] = round(float(r["estimate"]), 8)
        if int(r["flag"]):
            cell["flagged"].append(metric)

    def closes(total, a, b):
        require(total["n"] == a["n"] + b["n"]
                and isclose(total["people"], a["people"] + b["people"]), "Partición de titulares")
        for k in (*AMOUNTS, *SHARES, "paid", "unpaid"):
            average = (a[k] * a["people"] + b[k] * b["people"]) / total["people"]
            require(isclose(total[k], average, abs_tol=1e-7), k)

    require(set(data) == {"total", "urban", "rural"}, "Ámbito")
    for y in map(str, years):
        for area in data.values():
            groups = area[y]
            require(set(groups) == {"all", "registered", "unregistered"}, y)
            for cell in groups.values():
                require(set(cell) == METRICS | {"n", "flagged"}
                        and all(0 <= cell[k] <= 100 for k in SHARES)
                        and isclose(cell["zeroProfit"] + cell["negativeProfit"],
                                    cell["nonpositiveProfit"], abs_tol=1e-7)
                        and cell["unpaid"] + 1e-7 >= cell["withUnpaid"] / 100, cell)
                for k in AMOUNTS:
                    median = "median" + k.title()
                    cell[k + "P50"] = cell[median]
                    if median in cell["flagged"]:
                        cell["flagged"].append(k + "P50")
                    cuts = [cell[f"{k}P{p}"] for p in PERCENTILES]
                    require(cuts == sorted(cuts) and (k != "sales" or cuts[0] >= 0), cell)
            closes(groups["all"], groups["registered"], groups["unregistered"])
        for group in data["total"][y]:
            closes(data["total"][y][group], data["urban"][y][group], data["rural"][y][group])
    return {"years": sorted(years), "data": data}
