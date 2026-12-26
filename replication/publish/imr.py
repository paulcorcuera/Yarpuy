"""Zonas observadas en la PEA y opciones para un ingreso declarado en 2025."""
def imr(rows):
    levels, domains, monthly, estimates = {}, {}, {}, {}
    for row in rows:
        metric, zone = row["metric"], row["group"]
        value = float(row["estimate"])
        if metric == "monthly":
            monthly[str(int(row["period"][-2:]))] = value
            continue
        q = int(row["period"][-1])-1
        if metric == "present":
            area = domains.setdefault(row["region"], {}).setdefault(row["area"], [[], [], [], []])
            if value:
                area[q].append(zone)
        else:
            result = levels if metric == "official" else estimates
            result.setdefault(zone, [None]*4)[q] = value if metric == "official" else round(value, 9)
    # En 2025 se ofrece la unión de las zonas observadas durante los cuatro trimestres.
    choices = {code: {area: [sorted(set().union(*groups)) for _ in range(4)]
                      for area, groups in areas.items()} for code, areas in domains.items()}
    current = dict(year=2025, source="Yarpuy", geographyYear=2024, levels=estimates, domains=choices)
    return dict(year=2024, levels=levels, domains=domains, limaMonthly=monthly, estimates={"2025": current})
