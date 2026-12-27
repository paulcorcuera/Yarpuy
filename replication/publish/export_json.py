"""Convierte los resultados de Python al formato del visor, siempre fuera de public/."""
import argparse
import csv
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "python"))
from common import CODES, DEPARTMENTS, WORK, require
from epen import employment, territories, trends, underemployment
from earnings import earnings
import series
from survey_contributions import contributions as survey_contributions
from market import market
from income_groups import incomeGroups
from quarterly import hours, informality
from imr import imr
from comparisons import surveyBreakdown, benchmark, levels
from survey import survey_gaps, survey_controls
from payroll import gender, variance
from mobility import mobility, piura
from payroll import contributions, exposure
from profiles import ageProfiles, workHours
from businesses import businesses
from net_earnings import net_earnings
from earnings_cdf import earnings_cdf
from pensions import pensions
from worker_transitions import worker_transitions, worker_events
from salaried_size import salaried_size
from payroll_creation import format_results as payroll_creation
from payroll import payroll_contracts, payroll_trends, transitions, payroll_dataset

STAGE = ROOT / "work/candidate"


def read(topic):
    with (WORK / f"{topic}.csv").open(encoding="utf-8", newline="") as stream:
        yield from csv.DictReader(stream)


def number(row, key="estimate", places=None):
    if not row[key]:
        return None
    value = float(row[key])
    return value if places is None else round(value, places)


def poverty(rows):
    data, years = {}, set()
    for row in rows:
        years.add(int(row["period"]))
        area = data.setdefault(row["region"], {}).setdefault(row["area"], {})
        year = area.setdefault(row["period"], {})
        group = year.setdefault(row["group"], {"flagged": []})
        key = row["metric"]
        require(key not in group, key)
        group[key] = number(row, places=8)
        if int(row["flag"]):
            group["flagged"].append(key)
    return dict(years=sorted(years), territories=dict(zip(CODES, DEPARTMENTS)), data=data)


def history(rows):
    samples = {k: {} for k in ("all", "young", "adult")}
    years = set()
    for row in rows:
        year = row["period"]
        years.add(year)
        region = samples[row["group"]].setdefault(row["region"], {})
        series = region.setdefault(row["area"], {}).setdefault(row["metric"], {})
        value = [number(row, k, 8) for k in ("estimate", "lower", "upper")]
        population = number(row, "den" if row["den"] else "num", 6)
        series[year] = value + [population if value[0] is not None else None, bool(int(row["flag"]))]
    periods = sorted(years)
    for sample in samples.values():
        for region in sample.values():
            for area in region.values():
                for key, values in area.items():
                    area[key] = [values[y] for y in periods]
    return {"annual": dict(periods=periods, data=samples.pop("all"), ages=samples)}


def minimum(rows):
    result = {"survey": {}, "percentiles": {}}
    for row in rows:
        if row["group"] != "month":
            series = result[row["group"]].setdefault(row["metric"], {})
            series[row["period"]] = number(row)
    return result


def growth(rows):
    floor = minimum(read("prices"))["percentiles"]["national"]
    series = {}
    for row in rows:
        if row["group"] == "national":
            series.setdefault(row["period"], {})[row["metric"]] = number(row)
    return {year: [d["p10"], d["p50"], d["p90"], floor[year]] for year, d in series.items()}


def deciles(rows):
    groups = {}
    for row in rows:
        require(row["period"] == "2025", row["period"])
        d = groups.setdefault(row["group"], dict(n=int(row["n"]), cuts=[{} for _ in range(9)]))
        p, key = row["metric"].split("_")
        d["cuts"][int(p[1:])//10 - 1][key] = int(float(row["estimate"])) if key == "cents" else number(row, places=6)
    return dict(year=2025, groups=groups)


def joint_lima(rows):
    result = history(rows)["annual"]
    return dict(periods=result["periods"], **result["data"]["15"])


BUILDERS = {
    "salariedSize": ("salariedSize", salaried_size),
    "payrollCreation": ("payrollCreation", payroll_creation),
    "businesses": ("businesses", businesses),
    "poverty": ("poverty", poverty),
    "history": ("history", history),
    "earnings": ("earnings", earnings),
    "netEarnings": ("netEarnings", net_earnings),
    "earningsCdf": ("earningsCdf", earnings_cdf),
    "pensions": ("pensions", pensions),
    "workerTransitions": ("workerTransitions", worker_transitions),
    "workerEvents": ("workerEvents", worker_events),
    "surveyContributions": ("surveyContributions", survey_contributions),
    "market": ("market", market),
    "incomeGroups": ("incomeGroups", incomeGroups),
    "surveyGaps": ("surveyGaps", survey_gaps),
    "surveyControls": ("surveyControls", survey_controls),
    "gender": ("gender", gender),
    "variance": ("variance", variance),
    "imr": ("imr", imr),
    "surveyBreakdown": ("surveyBreakdown", surveyBreakdown),
    "benchmark": ("benchmark", benchmark),
    "levels": ("benchmark", levels),
    "mobility": ("mobility", mobility),
    "piura": ("piura", piura),
    "contributions": ("contributions", contributions),
    "exposure": ("exposure", exposure),
    "ageProfiles": ("profiles", ageProfiles),
    "workHours": ("profiles", workHours),
    "minimumReference": ("prices", minimum),
    "growth": ("growth", growth),
    "deciles": ("deciles", deciles),
    "trends": ("trends", trends),
    "underemployment": ("underemployment", underemployment),
    "territories": ("trends", territories),
    "data-employment": ("employment", employment),
    "data-hours": ("hours", hours),
    "data-informality": ("informality", informality),
    "data-minimum": ("prices", series.minimum),
    "data-earnings": ("growth", series.earnings),
    "jointLima": ("jointLima", joint_lima),
    "payrollTrends": ("payroll", payroll_trends),
    "payrollContracts": ("payroll", payroll_contracts),
    "transitions": ("payroll", transitions),
    "data-payroll": ("payroll", lambda rows: {"payroll": payroll_dataset(rows)}),
}


def export(name):
    if name == "data":
        data = series.assemble(func(read(source)) for k, (source, func) in BUILDERS.items()
                               if k.startswith("data-"))
    else:
        source, builder = BUILDERS[name]
        data = builder(read(source))
    STAGE.mkdir(parents=True, exist_ok=True)
    folder = STAGE.parent / "fragments" if name.startswith("data-") else STAGE
    folder.mkdir(parents=True, exist_ok=True)
    target = folder / ("territories.js" if name == "territories" else f"{name}.json")
    tmp = target.with_suffix(".tmp")
    with tmp.open("w", encoding="utf-8", newline="\n") as stream:
        if name == "territories":
            stream.write("window.territorialData = ")
        json.dump(data, stream, allow_nan=False, ensure_ascii=False, separators=(",", ":"))
        if name == "territories":
            stream.write(";")
        stream.write("\n")
    tmp.replace(target)
    print(target.name)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("assets", nargs="*")
    cli.add_argument("--surveys", action="store_true")
    args = cli.parse_args()
    assets = args.assets or [*BUILDERS, "data"]
    if args.surveys:
        blocked = {"payroll", "payrollCreation", "contributions", "exposure", "benchmark", "gender", "variance"}
        assets = [key for key, (source, _) in BUILDERS.items() if source not in blocked]
    for asset in assets:
        export(asset)
