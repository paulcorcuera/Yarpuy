"""Resultados de las comparaciones de 2025. Cada ajuste completo usa 499 réplicas."""
from common import require

REPS = 499
CONTRASTS = ("formal", "gender", "salaried")
PARTS = ("composition", "structure")
RANGES = {"p50p10": (50, 10), "p90p10": (90, 10), "p90p50": (90, 50)}


def unpack(rows, count, rounded=False):
    output = {}
    n = 0
    for row in rows:
        group = output.setdefault((row["area"], row["group"]), {})
        key = row["metric"]
        require(key not in group and str(row["period"]) == "2025", key)
        n += 1
        if not row["se"]:
            group[key] = float(row["estimate"])
        else:
            require(int(row["n"]) == REPS, key)
            fields = zip(("value", "lo", "hi", "se"), ("estimate", "lower", "upper", "se"))
            group[key] = {k: round(float(row[v]), 9) if rounded else float(row[v]) for k, v in fields}
    require(n == count, "Faltan estimaciones o diagnósticos")
    return output


def survey_controls(rows):
    data = unpack(rows, 80, rounded=True)
    output = {"year": 2025, "reps": REPS, "contrasts": {}}
    for (source, contrast), group in data.items():
        result = {name: {side: int(group[name+"."+side]) for side in ("a", "b")}
                  for name in ("full", "common")}
        result["reference"] = {k: group["reference."+k] for k in ("gap", *PARTS)}
        models = ["industry", "hours", "experience"]
        if source == "enaho":
            models.append("tenure")
            output["enaho"] = result
        else:
            output["contrasts"][contrast] = result
        result["rows"] = {m: {k: group[m+"."+k] for k in ("gap", *PARTS, "delta")} for m in models}
    return output


def fit(data, stat, method, blocks):
    def parts(block):
        return {part: data[f"{stat}.{method}.{part}.{block}"] for part in PARTS}
    results = parts("total")
    rebalance = method == "reweighted"
    labels = [*blocks, "errors"] if rebalance else blocks
    results["blocks"] = [dict(key=b, **parts(b)) for b in labels]
    gap = data[stat+".both.gap.total"]["value"]
    require(abs(sum(results[p]["value"] for p in PARTS) - gap) < 1e-7, f"Brecha {stat}")
    flags, withheld = [], False
    if stat in RANGES:
        mass, side, percentile = max((data[f"mass.{g}.{p}"], g, p)
                                     for g in ("abc" if rebalance else "ab") for p in RANGES[stat])
        if mass >= .01:
            flags.append("ties")
            results["tie"] = dict(group=side, percentile=percentile, pct=100 * mass)
    if rebalance and data["maxSmdAfter"] > .1:
        flags.append("balance")
    if stat in RANGES:
        base = f"sensitivity.{stat}.{method}."
        reversals = [p for p in PARTS if data[base+p]]
        dh, ds = data[base+"bandwidth"], data[base+"smooth"]
        results["sensitivity"] = dict(bandwidth=dh, smooth=ds, reversals=reversals)
        if dh > .02:
            flags.append("bandwidth")
        if ds > .02:
            flags.append("density")
        withheld = bool(reversals) or max(dh, ds) > .10
    if withheld:
        results["blocks"] = []
        for part in PARTS:
            results[part] = dict(value=None, se=None, lo=None, hi=None)
    results["status"] = "withheld" if withheld else "caution" if flags else "ok"
    results["flags"] = flags
    return results


def survey_gaps(rows):
    data = unpack(rows, 1520)
    output = {"year": 2025, "reps": REPS, "contrasts": {}}
    for contrast in CONTRASTS:
        frame = output["contrasts"][contrast] = {"sample": {}, "models": {}}
        for model in ("sector", "base"):
            d = data[model, contrast]
            for side in ("a", "b"):
                prefix = f"sample.{side}."
                sample = {k.removeprefix(prefix): v for k, v in d.items() if k.startswith(prefix)}
                for k in ("n", "psus"):
                    sample[k] = int(sample[k])
                require(frame["sample"].setdefault(side, sample) == sample, "La muestra cambió")
            blocks = ["intercept", "age", "education"]
            if contrast != "gender":
                blocks.append("sex")
            blocks.extend(["urban", "department", "month"])
            if model == "sector":
                blocks.append("sector")
            fields = ("maxSmdBefore", "maxSmdAfter", "tailPct", "pMin", "pMax", "effective", "weightMax")
            stats = {}
            for stat in ("mean", *RANGES, "gini"):
                item = stats[stat] = {key: d[f"{stat}.both.{key}.total"] for key in ("a", "b", "gap")}
                item["methods"] = {m: fit(d, stat, m, blocks) for m in ("standard", "reweighted")}
            frame["models"][model] = dict(diagnostics={k: d[k] for k in fields}, stats=stats)
    return output
