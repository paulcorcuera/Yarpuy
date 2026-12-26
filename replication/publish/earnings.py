"""Formatea perfiles ya estimados y sus distribuciones en el formato del visor."""
from common import CODES, DEPARTMENTS, require

SCALES = {s: {"step": 100, "max": 6000} for s in ("nominal", "national", "lima")}
SCALES["rmv"] = {"step": .1, "max": 6}
GROUPS = ["formal", "informal", "independent"]


def add_profile(groups, name, row):
    metric = row["metric"]
    value = float(row["estimate"]) if row["estimate"] else None
    if metric == "workers":
        groups[name] = None if value is None else {"workers": value, "profileReferential": []}
    else:
        groups[name][metric] = value
        if value is not None and int(row["flag"]):
            groups[name]["profileReferential"].append(metric)


def earnings(rows):
    samples = {age: {} for age in ("all", "young", "adult")}
    years = set()
    for row in rows:
        period = row["period"]
        years.add(int(period))
        age, name = row["group"].split(".")
        area = samples[age].setdefault(row["region"], {}).setdefault(row["area"], {})
        groups = area.setdefault(period, {})
        metric = row["metric"]
        if metric == "positiveWorkers":
            obj = groups[name]
            obj["positiveWorkers"] = float(row["estimate"]) if row["estimate"] else None
            obj["referential"] = bool(int(row["flag"]))
            obj.update({k: None for k in SCALES})
        elif "." not in metric:
            add_profile(groups, name, row)
        else:
            scale, field, *point = metric.split(".")
            obj = groups[name]
            if obj[scale] is None:
                obj[scale] = {}
            value = float(row["estimate"])
            if point:
                curve = obj[scale].setdefault(field, [])
                require(len(curve) == int(point[0]), metric)
                curve.append(round(value, 6 if field == "cdf" else 5))
            else:
                obj[scale][field] = value
                if field == "mean":
                    obj["referential"] |= bool(int(row["flag"]))
                if field == "below":
                    obj[scale]["belowReferential"] = bool(int(row["flag"]))
    return dict(years=sorted(years), territories=dict(zip(CODES, DEPARTMENTS)), groups=GROUPS,
                scales=SCALES, source="INEI, ENAHO (2013–2025)", priceBase="2025-12",
                bandwidthSteps=1.5, data=samples.pop("all"), ages=samples)
