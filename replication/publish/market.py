"""Series anuales y composición sectorial del empleo."""
import csv
from common import CODES, DEPARTMENTS, REF, WORK
from earnings import add_profile

INDUSTRIES = ["agriculture", "mining", "manufacture", "construction", "trade", "transport",
              "services", "utilities"]
STATUS = ["regular", "unregistered", "selfEmployed", "unpaidOther"]


def minimum():
    # Los montos del gráfico corresponden al último día del mes.
    with (REF / "rmv.csv").open(encoding="utf-8-sig") as stream:
        changes = [[r["vigencia"], int(r["nominal"]), r["decreto"]] for r in csv.DictReader(stream)]
    with (WORK / "prices.csv").open(encoding="utf-8") as stream:
        series = {}
        for row in csv.DictReader(stream):
            if row["group"] == "month" and "2007-01" <= row["period"] <= "2025-12":
                series.setdefault(row["period"], {})[row["metric"]] = float(row["estimate"]) if row["estimate"] else None
    output = {"lima": [], "national": []}
    dates, decrees = [], []
    for period, month in sorted(series.items()):
        date, nominal, decree = max(c for c in changes if c[0][:7] <= period)
        if nominal != month["nominal"]:
            raise ValueError(period)
        dates.append(date)
        decrees.append(decree)
        for index in output:
            factor = month["factor_" + index]
            output[index].append([nominal, factor * nominal] if factor else None)
    return dict(source="inputs/prices.csv", computation="build_market.py", survey="RMV",
                source_date="2026-12-24", weighting="none", unit="pen", frequency="month",
                population="endMonth", indicators=["nominalRmv", "realRmv"], periods=sorted(series),
                groups={"nacional": output}, decrees=decrees, effective=dates, changes=changes)


def market(rows):
    periods, data = {}, {}
    series = ("n", "workers", "exclusions", "national_median", "national_mean", "lima_median", "lima_mean")
    for row in rows:
        year = row["period"]
        metric = row["metric"]
        key = row["group"].split(".")
        value = float(row["estimate"]) if row["estimate"] else None
        if key[0] in {"paid", "exclusions"}:
            if year not in periods:
                periods[year] = {m: None if year < "2013" and m.startswith("national")
                                 else [None]*4 for m in series}
            trend = periods[year]
            if key[0] == "exclusions":
                trend["exclusions"][int(metric)] = int(value)
            else:
                i = int(key[1])
                trend[metric][i] = value
                if metric == "workers":
                    trend["n"][i] = int(row["n"])
            continue
        territory = data.setdefault(year, {}).setdefault(row["region"], {})
        if row["area"] not in territory:
            territory[row["area"]] = dict(mix=[None]*5, within=[None]*8, profiles={})
        domain = territory[row["area"]]
        if key[0] == "profile":
            add_profile(domain["profiles"], ".".join(key[1:]), row)
        elif metric == "workers":
            if value is not None:
                domain[key[0]][int(key[1])] = [[], [], int(row["n"]), value]
        else:
            share = domain[key[0]][int(key[1])]
            share[0].append(round(value, 7))
            if int(row["flag"]):
                share[1].append(int(metric))
    years = sorted(periods)
    annual = {m: [periods[y][m] for y in years] for m in series}
    # Conservar los identificadores de edición del visor.
    earnings = dict(source="ENAHO", computation="build_market.py", survey="ENAHO",
                    source_date="2026-12-24", weighting="fac500a", unit="real2025",
                    frequency="annual", population="positive14", indicators=STATUS[:3] + ["allPaid"],
                    periods=years, groups={"nacional": annual})
    return dict(minimum=minimum(), earnings=earnings, industries=INDUSTRIES,
                territories=dict(zip(CODES, DEPARTMENTS)), status=STATUS, data=data)
