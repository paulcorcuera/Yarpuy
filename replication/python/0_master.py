"""Ejecutar desde la raíz de Yarpuy. Un tema por paso, sin escribir en public/."""
import argparse
import importlib
from common import save

# Tema, programa, primer y último año disponibles.
TOPICS = {
    "prices": ("01_prices", 2007, 2025),
    "poverty": ("02_poverty", 2013, 2025),
    "history": ("03_history", 2013, 2025),
    "trends": ("03_trends", 2022, 2025),
    "earnings": ("04_earnings", 2013, 2025),
    "underemployment": ("04_underemployment", 2022, 2024),
    "deciles": ("05_deciles", 2025, 2025),
    "employment": ("05_employment", 2022, 2025),
    "imr": ("05_imr", 2025, 2025),
    "market": ("05_market", 2007, 2025),
    "mobility": ("06_mobility", 2008, 2025),
    "profiles": ("06_profiles", 2013, 2025),
    "incomeGroups": ("07_incomeGroups", 2024, 2025),
    "piura": ("07_piura", 2025, 2025),
    "surveyContributions": ("09_survey_contributions", 2023, 2025),
    "jointLima": ("10_joint_lima", 2022, 2025),
    "growth": ("12_growth", 2007, 2025),
    "hours": ("13_hours", 2025, 2025),
    "surveyGaps": ("13_surveyGaps", 2025, 2025),
    "informality": ("14_informality", 2012, 2025),
    "surveyControls": ("14_surveyControls", 2025, 2025),
    "surveyBreakdown": ("15_surveyBreakdown", 2022, 2025),
    "salariedSize": ("17_salariedSize", 2013, 2025),
    "businesses": ("19_businesses", 2013, 2025),
    "netEarnings": ("20_netEarnings", 2013, 2025),
    "earningsCdf": ("21_earningsCdf", 2013, 2025),
    "pensions": ("22_pensions", 2013, 2025),
    "workerTransitions": ("23_workerTransitions", 2008, 2025),
    "workerEvents": ("24_workerEvents", 2008, 2025),
    "payrollCreation": ("payroll_creation", 2021, 2025),
    "payroll": ("08_payroll", 2020, 2025),
    "contributions": ("09_contributions", 2024, 2025),
    "exposure": ("10_exposure", 2022, 2025),
    "gender": ("11_gender", 2020, 2025),
    "variance": ("11_variance", 2020, 2025),
    "benchmark": ("16_benchmark", 2022, 2025),
    "browser": ("18_browser", 2025, 2025),
}
PAYROLL = {"payroll", "contributions", "exposure", "gender", "variance", "levels", "benchmark", "payrollCreation"}
PRICES = {"market", "growth", "earnings", "netEarnings", "earningsCdf", "trends", "surveyContributions"} | (PAYROLL - {"payrollCreation"})


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("topic", choices=["all", "surveys", *TOPICS], nargs="?", default="all")
    parser.add_argument("first", type=int, nargs="?", default=2007)
    parser.add_argument("last", type=int, nargs="?", default=2025)
    args = parser.parse_args()
    if args.topic == "businesses" and args.first == args.last == 2020:
        parser.error("ENAHO.04 no tiene cobertura anual en 2020")
    if not 2007 <= args.first <= args.last <= 2025:
        parser.error("Indique años entre 2007 y 2025")
    complete = args.topic in ("all", "surveys") and args.first == 2007 and args.last == 2025
    for name, (module, start, end) in TOPICS.items():
        if name == "browser" and args.topic != name and not complete:
            continue
        include = args.topic in ("all", name) or (args.topic == "surveys" and name not in PAYROLL)
        if not include and not (name == "prices" and args.topic in PRICES):
            continue
        years = range(max(start, args.first), min(end, args.last) + 1)
        if years:
            if name == "browser" and complete:
                import browser_tables
                options = ["--surveys"] if args.topic == "surveys" else []
                browser_tables.prepare(*options)
            if name in ("variance", "gender"):
                import compiler
                compiler.configure()
            save(name, importlib.import_module(module).results(years))
            if name == "browser" and complete:
                browser_tables.prepare("--seal")
        elif args.topic == name:
            parser.error(f"{name} requiere un año entre {start} y {end}")


if __name__ == "__main__":
    main()
