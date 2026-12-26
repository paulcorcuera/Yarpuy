"""Series de portada. Mantener las etiquetas de la edición inicial del visor."""
from common import require

YEARS = list(map(str, range(2007, 2026)))


def minimum(rows):
    dec = {r["period"][:4]: int(float(r["estimate"])) for r in rows
           if r["metric"] == "rmv" and r["period"].endswith("-12")}
    return {"minimum": dict(source="inputs/prices.csv", computation="adicionales/code/precios.do + build_prices.py",
                            survey="RMV", source_date="2026-12-17", weighting="none", unit="pen",
                            frequency="annual", population="statutory", indicators=["rmv"], periods=YEARS,
                            groups={"nacional": {"raw": [[dec[y]] for y in YEARS]}})}


def earnings(rows):
    values = {(r["period"], r["group"], r["metric"]): r for r in rows}
    indicators = ["p10", "p50", "p90"]
    national = {}
    for index in ("raw", "lima", "national"):
        national[index] = [
            [float(values[y, index, key]["estimate"]) for key in indicators]
            if y >= "2012" or index != "national" else None for y in YEARS]
    for name, field, convert in [("n", "n", int), ("workers", "den", float)]:
        national[name] = [[convert(values[y, "nominal", key][field]) for key in indicators] for y in YEARS]
    national["excluded"] = [[int(values[y, "excluded", k]["n"]) for k in ("zero", "negative", "missing")]
                            for y in YEARS]
    return {"earnings": dict(source="earnings_trends.csv + inputs/percentiles.json",
                             computation="95_earnings_estimates.do + build_percentiles.py",
                             survey="ENAHO", source_date="2026-12-25", weighting="fac500a", unit="real",
                             frequency="annual", population="positive", indicators=indicators,
                             periods=YEARS, groups={"nacional": national})}


def assemble(fragments):
    datasets = {}
    for part in fragments:
        require(not (set(part) & set(datasets)), "Serie duplicada")
        datasets.update(part)
    require(set(datasets) == {"earnings", "minimum", "employment", "structure", "payroll", "hours", "informality"},
            "Se requieren las siete series de portada")
    return dict(schema=1, vintage="2026-12-25", datasets=datasets)
