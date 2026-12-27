"""Publicar los porcentajes acumulados en las tres escalas en soles."""
from common import require


def earnings_cdf(rows):
    def tree():
        return {"data": {}, "ages": {"young": {}, "adult": {}}}

    out = {"step": 100, "max": 6000, "gross": tree(), "net": tree()}
    curves = []
    for row in rows:
        age, group = row["group"].split(".")
        pay, scale, metric, index = row["metric"].split(".")
        require(metric == "cdf" and scale in ("nominal", "national", "lima"), row)
        require(pay in ("gross", "net") and (pay == "gross" or group != "independent"), row)
        data = out[pay]["data"] if age == "all" else out[pay]["ages"][age]
        for key in (row["region"], row["area"], row["period"], group):
            data = data.setdefault(key, {})
        curve = data.setdefault(scale, [])
        if not curve:
            curves.append(curve)
        point = round(float(row["estimate"]), 6)
        require(int(index) == len(curve) and (curve[-1] if curve else 0) <= point <= 100, row)
        curve.append(point)
    require(curves and all(len(c) == 61 and c[0] == 0 for c in curves), "Acumuladas incompletas")
    return out
