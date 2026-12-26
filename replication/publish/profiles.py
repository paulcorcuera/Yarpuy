"""Composición de la población y distribución de las horas semanales."""
from enaho_profiles import STATES


def groups(rows, topic):
    for row in rows:
        name, concept, group = row["group"].split(".")
        if name == topic:
            yield row, concept, group


def ageProfiles(rows):
    data = {}
    for row, sex, age in groups(rows, "age"):
        year = data.setdefault(row["period"], {})
        area = year.setdefault(row["region"], {}).setdefault(row["area"], {})
        ages = area.setdefault(sex, {})
        metric = row["metric"]
        if metric == "people":
            ages[age] = dict(people=[], population=[], employment=None) if row["estimate"] else None
        elif metric == "workers":
            if row["estimate"]:
                ages[age]["employment"] = []
        else:
            group, i = metric.split(".")
            if group == "population":
                # Numerador de una proporción expresada en puntos porcentuales.
                ages[age]["people"].append(round(float(row["num"]) / 100, 6))
            if int(row["flag"]):
                ages[age][group].append(int(i))
    return dict(states=list(STATES), data=data)


def workHours(rows):
    data = {}
    for row, concept, group in groups(rows, "hours"):
        year = data.setdefault(row["period"], {})
        area = year.setdefault(row["region"], {}).setdefault(row["area"], {})
        hours = area.setdefault(concept, {})
        metric = row["metric"]
        value = float(row["estimate"]) if row["estimate"] else None
        if metric == "workers":
            hours[group] = dict(workers=round(value, 6), mass=[]) if value is not None else None
        elif metric == "mean":
            hours[group].update(mean=round(value, 6), flag=bool(int(row["flag"])))
        elif metric == "median":
            hours[group]["median"] = value
        else:
            i = int(metric.split(".")[1])
            bins = hours[group]["mass"]
            bins.extend([0.] * (i - len(bins)))
            bins.append(round(value, 5))
    return dict(data=data)
