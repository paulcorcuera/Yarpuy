"""Estimaciones armonizadas de ENAHO, EPEN y Planilla privada."""
from common import require


def surveyBreakdown(rows):
    data = {}
    for row in rows:
        source, *wage = row["group"].split(".")
        year = data.setdefault(source, {}).setdefault(row["period"], {})
        amount = round(float(row["estimate"]), 8)
        require(not int(row["flag"]), "Estimación referencial de servicios")
        if wage:
            status, employer = wage
            target = year.setdefault("wage", {}).setdefault(status, {}).setdefault(employer, {})
            if wage == ["informal", "total"] and row["metric"] == "IU":
                year["services"] = amount
        else:
            target = year
        target[row["metric"]] = amount
    return data

DETAIL = ["agro", "mining", "manufacture", "energy", "construction", "commerce", "hotels",
          "transport", "finance", "services", "education", "health", "other"]
COARSE = ["primary", "manufacture", "construction", "commerce", "businessFinance", "care", "personal"]


def benchmark(rows):
    data = {}
    for row in rows:
        region, year, name, key = (row[k] for k in ("region", "period", "group", "metric"))
        if key in ("old", "no_trainees", "paid") or ("." in name and key != "work"):
            continue
        series = data.setdefault(region, {}).setdefault(year, {})
        cell = series.setdefault("ALL" if key == "work" else name, {})
        if key in ("enaho", "epen"):
            cell[key] = None if int(row["flag"]) else [round(float(row[k]), 8)
                                                       for k in ("estimate", "lower", "upper")]
        else:
            cell[key] = float(row["estimate"])
    return dict(sets=dict(grouped=COARSE, detail=DETAIL), data=data)


def levels(rows):
    records = {}
    for r in rows:
        if r["period"] in ("2023", "2024"):
            records.setdefault(r["period"], {})[r["region"], r["group"], r["metric"]] = r
    result = {}
    for year, annual in records.items():
        def val(group, metric, region="15"):
            return float(annual[region, group, metric]["estimate"])
        data = result[year] = dict(jobs=val("ALL", "puestos"), ids=val("ALL", "personas"),
                                   paid=val("ALL", "paid"), national=val("ALL", "puestos", "00"),
                                   work=val("enaho.extras", "work"), unknown=val("unknown", "paid"))
        for name in ("enaho", "epen"):
            main = annual["15", "ALL", name]
            d = data[name] = dict(people=val("ALL", name), low=float(main["lower"]),
                                  high=float(main["upper"]), national=val("ALL", name, "00"))
            for key in ("gap", "afterId", "afterPay", "scale", "geography"):
                d[key] = val(name + ".levels", key)
            for key in ("secondary", "broad", "scenario", "informalRuc"):
                d[key] = val(name + ".extras", key)
            d["bySector"] = {k: val(name + ".levels", k) for k in COARSE}
            require(abs(sum(d["bySector"].values()) + data["unknown"] - d["afterPay"]) < 1e-5,
                    "Descomposición sectorial incompleta")
    return result
