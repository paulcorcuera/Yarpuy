"""Cálculos del visor a partir de los niveles agregados de la edición evaluada."""
from collections import defaultdict
import csv
from common import WORK, require


def ratio(a, b):
    return 100*a/b if a is not None and b is not None and b > 0 else None


def emit(key, **measures):
    for name, value in measures.items():
        yield *key, name, 1, None, None, value, None, None, None, int(value is None)


def results(years):
    if 2025 not in years:
        return
    selection = WORK / "browser_source.txt"
    mode = selection.read_text(encoding="utf8").strip() if selection.exists() else "edition"
    require(mode in ("edition", "tables", "surveys"), "Termine de preparar los niveles de Python")
    path = (WORK.parent if mode == "edition" else WORK) / "browser_inputs.csv"
    require(path.is_file(), "Ejecute node replication/checks/browser_tables.mjs python")
    print(f"Visor ({mode}) {path}")
    manifest = None if mode == "edition" else (WORK / "browser_inputs.json").read_bytes()
    levels = {}
    scores = defaultdict(list)
    contracts = defaultdict(list)
    with path.open(encoding="utf8") as stream:
        rows = csv.reader(stream)
        next(rows)
        for date, region, area, kind, item, *fields in rows:
            vals = [None if v == "" else float(v) for v in fields]
            x, y, z, w, u, v, s, t, h, j, k, m = vals
            key = date, region, area, kind+"."+item
            if kind == "series":
                series = key[1:]
                levels[series, date] = None if y else x
            elif kind == "contracts":
                contracts[date[:4]].append((x, y))
                hires, jobs = ratio(x, y), ratio(z, w)
                yield from emit(key, hires=hires, jobs=jobs, gap=hires-jobs, unknown=ratio(u, y),
                                net=w-v if v is not None else None,
                                separations=y-w+v if v is not None else None)
            elif kind == "age":
                employed = x+y+z+w+s  # Incluye ocupados en otras categorías.
                yield from emit(key, informal=ratio(y, employed), independent=ratio(z, employed),
                                base=employed, informalRatio=ratio(y, z)/100)
            elif kind == "mobility":
                yield from emit(key, independent=z, formal=x, stay=y, gap=z-x)
            elif kind == "wages":
                require(z <= x <= w, "Intervalo de la brecha ajustada")
                yield from emit(key, adjusted=x, raw=y, low=z, high=w, gap=y-x)
            elif kind == "poverty":
                yield from emit(key, mix=ratio(x, y), rate=ratio(x, z), rest=ratio(z-x, z))
            elif kind == "under":
                yield from emit(key, income=ratio(x, z), hours=ratio(y, z), under=ratio(x+y, z))
            elif kind == "wageIndex":
                yield from emit(key, earnings=ratio(x, y), rmv=ratio(z, w), gap=ratio(x, y)-ratio(z, w))
            elif kind == "threshold":
                require(x >= y and 0 <= x <= 100 and w >= 0, "Acumulado o densidad inválidos")
                yield from emit(key, through=x, mass=x-y, density=w)
                if u == 10:
                    yield from emit(key, below=z, ties=x-z)
            elif kind == "decile":
                cuts = vals[3:]
                band = lambda amount: sum(cut < amount for cut in cuts)
                yield from emit(key, below=band(x-1), equal=band(x), above=band(x+1), mass=z-y)
            elif kind == "imr":
                # 1 horas, 2 ingresos, 3 adecuado, 4 la referencia de Lima no basta.
                def assess(amount, short):
                    if short:
                        return 1
                    return 2 if amount < x else 4 if y else 3
                yield from emit(key, below=assess(x-.01, False), equal=assess(x, False),
                                above=assess(x+.01, False), hours=assess(x-.01, True))
            elif kind == "shares":
                yield from emit(key, firms=ratio(x, y), jobs=ratio(z, w), pay=u,
                                bill=v*x/y, pooled=s*u/100, below=t*x/y, jobPooled=h*z/w)
            elif kind == "benchmark":
                ref, branch = item.split(".")
                if k:
                    x, v = x*w/(w-u), v*h/(h-j)
                if any(a is None for a in (x, y, z, v, s, t)):
                    continue
                rates = [ratio(end, start)-100 for start, end in ((x,v), (y,s), (z,t))]
                en, ep = (abs(rates[i]-rates[0]) for i in (1, 2))
                yield from emit(key, payroll=rates[0], enaho=rates[1], epen=rates[2],
                                distanceEnaho=en, distanceEpen=ep)
                if branch != "ALL":
                    scores[date, region, area, "score."+ref].append((x, en, ep))
            else:
                raise ValueError(kind)
    for year, counts in contracts.items():
        x = sum(a for a, _ in counts)
        y = sum(b for _, b in counts)
        yield from emit((year, "00", "total", "contracts.annual"),
                        temporary=x, hires=y, share=ratio(x, y), above80=sum(a > .8*b for a, b in counts))
    for key, values in scores.items():
        total = sum(w for w, _, _ in values)
        yield from emit(key, enaho=sum(w*a for w, a, _ in values)/total,
                        epen=sum(w*b for w, _, b in values)/total, branches=len(values))
    for (series, date), value in levels.items():
        base = "2022" + ("Q1" if "Q" in date else "-01" if "-" in date else "")
        prior = levels.get((series, str(int(date[:4])-1)+date[4:]))
        yoy = ratio(value, prior)
        yield from emit((date, *series), index=ratio(value, levels[series, base]),
                        growth=yoy-100 if yoy is not None else None,
                        points=value-prior if value is not None and prior is not None else None)
    if manifest is not None:
        (WORK / "browser_run.json").write_bytes(manifest)
