"""Aportes en la ocupación principal. Redondear solo después de contrastar."""
def contributions(rows):
    result = {}
    for row in rows:
        year = result.setdefault(row["period"], {})
        group = year.setdefault(row["group"], {"rows": [{"flag": False} for _ in range(8)]})
        metric = row["metric"]
        value = float(row["estimate"])
        if metric == "coverage":
            group.update(coverage=round(value, 3), eligibleN=int(row["n"]))
        elif metric in ("rmv", "rmvMin"):
            group[metric] = int(value)
        else:
            band, field = metric.split("_")
            item = group["rows"][int(band)]
            if field.endswith("Rate"):
                item["flag"] |= bool(int(row["flag"]))
            else:
                item.update(n=int(row["n"]))
                item[field] = round(value, 4)
    return result
