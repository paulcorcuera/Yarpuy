"""Distribuciones del comparador. Conservar las celdas suprimidas como nulas."""


def incomeGroups(rows):
    data = {}
    for row in rows:
        survey, concept, name = row["group"].split(".")
        year = data.setdefault(survey, {}).setdefault(row["period"], {})
        region = year.setdefault(concept, {}).setdefault(row["region"], {})
        groups = region.setdefault(row["area"], {})
        metric = row["metric"]
        if metric == "base":
            groups[name] = None
            if row["estimate"]:
                groups[name] = dict(n=int(row["n"]), flag=bool(int(row["flag"])),
                                    cuts=[{} for _ in range(9)], cdf=[], bins=[], density=[])
        elif metric.startswith("p"):
            p, field = metric.split("_")
            value = float(row["estimate"])
            groups[name]["cuts"][int(p[1:])//10-1][field] = int(value) if field == "cents" else round(value, 6)
        else:
            curve, index = metric.split(".")
            out = groups[name][curve]
            if int(index) != len(out):
                raise ValueError(metric)
            digits = 5 if curve == "density" else 3
            out.append(round(float(row["estimate"]), digits) if row["estimate"] else None)
    return data
