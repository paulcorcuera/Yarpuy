"""Validar las particiones y separar los años con cobertura anual del aporte."""
from math import isclose

from common import require

STATES = ("mandatedYes", "mandatedNo", "exemptYes", "exemptNo")
METRICS = (*STATES, "mandated", "contributes", "compliance", "voluntary", "coverage")
GROUPS = ("all", "formal", "informal", "independent", "other")
RULES = ("baseline", "fietz")


def pensions(rows):
    panels = {rule: {} for rule in RULES}
    periods = set()
    for r in rows:
        y, area, key = (r[k] for k in ("period", "area", "metric"))
        rule, group = r["group"].split(":")
        periods.add(y)
        cell = panels[rule].setdefault(area, {}).setdefault(y, {}).setdefault(group, {})
        require(r["region"] == "00" and key in METRICS and key not in cell, r)
        n = int(r["n"])
        cell[key] = dict(n=n, base=round(float(r["den"]), 4), flag=bool(int(r["flag"])))
        for field in ("estimate", "lower", "upper"):
            require(bool(r[field]) == (n >= 30), r)
            cell[key][field] = round(float(r[field]), 7) if r[field] else None
        if n >= 30:
            v = cell[key]
            require(0 <= v["lower"] <= v["estimate"] <= v["upper"] <= 100, r)

    for data in panels.values():
        validate(data, periods)
    for area, by_year in panels["baseline"].items():
        for y, groups in by_year.items():
            for group, cell in groups.items():
                other = panels["fietz"][area][y][group]
                for k in ("coverage", "contributes"):
                    require(cell[k] == other[k], ("Muestra común", area, y, group, k))
                if group == "all":
                    continue
                salaried = group in ("formal", "informal")
                excluded = ("exemptYes", "exemptNo", "voluntary") if salaried else (
                    "mandatedYes", "mandatedNo", "compliance")
                require(cell["mandated"]["estimate"] == (100 if salaried else 0), group)
                require(cell[excluded[2]]["n"] == 0, group)
                # Estos valores los fija el supuesto. Un error estándar nulo no indica baja precisión.
                for k in ("mandated", *excluded):
                    cell[k]["flag"] = False
    # Sin fecha del último aporte de abril a agosto. Conservar el diagnóstico en los CSV largos.
    for data in panels.values():
        for by_year in data.values():
            by_year.pop("2020", None)
    return dict(years=sorted(int(y) for y in periods if y != "2020"), data=panels)


def validate(data, periods):
    def check_total(whole, parts):
        for k in METRICS:
            require(whole[k]["n"] == sum(p[k]["n"] for p in parts), k)
            require(isclose(whole[k]["base"], sum(p[k]["base"] for p in parts), abs_tol=.0004), k)

    require(set(data) == {"total", "urban", "rural"}, "Ámbitos de pensiones")
    for y in periods:
        for by_year in data.values():
            groups = by_year[y]
            require(set(groups) == set(GROUPS), y)
            for g, cell in groups.items():
                require(set(cell) == set(METRICS), (g, y))
                shares = [cell[k]["estimate"] for k in STATES]
                if all(s is not None for s in shares):
                    a, b, c, d = shares
                    require(abs(a+b+c+d-100) < 1e-5, (g, y))
                    require(abs(a+b-cell["mandated"]["estimate"]) < 1e-5, (g, y))
                    require(abs(a+c-cell["contributes"]["estimate"]) < 1e-5, (g, y))
                    for key, part, base in (("compliance", a, a+b), ("voluntary", c, c+d)):
                        share = cell[key]["estimate"]
                        if share is not None:
                            require(abs(share * base / 100 - part) < 1e-5, (key, g, y))
            check_total(groups["all"], [groups[g] for g in GROUPS[1:]])
        for g in GROUPS:
            check_total(data["total"][y][g], [data[a][y][g] for a in ("urban", "rural")])
