"""Perfiles de transición con entrevistas ficticias, sin microdatos."""
from importlib import import_module
from pathlib import Path
import sys
import unittest

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "python"))
sys.path.insert(0, str(ROOT / "publish"))
from common import HEADER
from worker_transitions import worker_events, worker_transitions

profiles = import_module("23_workerTransitions")


def sample():
    i = np.arange(102)
    d = pd.DataFrame(dict(estado=2, destination=1, formal=0, formal_d=1,
                          he_upm=i // 3, peso=1 + 2*(i % 2), sexo=1 + i % 2,
                          edad=20 + 20*(i % 2), nivel=5 + 3*(i % 2), p209=1 + i % 2,
                          horas=40.*(i % 2), area=(i < 4).astype(int)))
    d.loc[:1, "horas"] = np.nan
    d.loc[:2, "p209"] = np.nan
    return d


def records(d, survey="enaho"):
    for row in profiles.profiles(survey, 2024, d):
        yield dict(zip(HEADER.split(","), ("" if x is None else str(x) for x in row), strict=True))


def origin_rows(base):
    for t in (-1, 0):
        for arm, n in (("movers", base["n"]), ("stayers", base["num"])):
            one = t == -1 or arm == "stayers"
            value = "100" if one else "0"
            yield dict(base, metric=f"{arm}_{t}", n=n, num=n if one else "0",
                       estimate=value, lower=value, upper=value)
        gap = "0" if t == -1 else "-100"
        yield dict(base, metric=f"gap_{t}", estimate=gap, lower=gap, upper=gap)


class WorkerTransitions(unittest.TestCase):
    def test_movers_and_shared_stayers(self):
        d = pd.DataFrame({
            "estado":      [2, 1, 2, 3, 1, 3, 3, 2, 1, np.nan, 5],
            "destination": [1, 2, 3, 2, 3, 1, 3, 2, 1, 1, 2],
            "formal":      [0, 1, 0, 0, 1, 1, 0, 0, 1, 0, np.nan],
            "formal_d":    [1, 0, 0, 0, 1, 1, 1, 0, 1, 1, 0],
        })
        groups = {f"{a}:{b}": list(d.index[mask]) for a, b, mask in profiles.groups(d)}
        self.assertEqual(groups, {
            "informal:formal": [0, 6, 9], "formal:informal": [1],
            "wage:independent": [2, 4], "independent:wage": [3, 5],
            "wageInformal:wageFormal": [0], "wageFormal:wageInformal": [1],
            "wageInformal:independent": [2], "independent:wageInformal": [3],
            "informal:informal": [2, 3, 7], "formal:formal": [4, 5, 8],
            "wage:wage": [0, 1, 7, 8], "independent:independent": [6],
            "wageFormal:wageFormal": [8], "wageInformal:wageInformal": [7],
        })

    def test_completion_and_marriage(self):
        d = sample().iloc[:8].copy()
        d["nivel"] = [5, 6, 7, 8, 9, 10, 11, 12]
        d["p209"] = [1, 2, 3, 4, 5, 6, 9, np.nan]
        fields = dict(profiles.characteristics(d))
        self.assertEqual(fields["secondary"].fillna(-1).tolist(), [0, 100, 100, 100, 100, 100, 100, -1])
        self.assertEqual(fields["higher"].fillna(-1).tolist(), [0, 0, 0, 100, 0, 100, 100, -1])
        self.assertEqual(fields["married"].fillna(-1).tolist(), [0, 100, 0, 0, 0, 0, -1, -1])

    def test_weighted_values_and_metric_support(self):
        data = worker_transitions(records(sample()))["enaho"]["2024"]
        cell = data["informal:formal"]
        self.assertEqual(cell["n"], 102)
        self.assertEqual(cell["age"], dict(n=102, value=35))
        self.assertEqual(cell["female"], dict(n=102, value=75))
        self.assertEqual(cell["hours"], dict(n=100, value=30))
        self.assertIsNone(cell["married"])  # Solo 99 respuestas.
        self.assertIsNone(cell["rural"])  # Solo cuatro casos rurales.
        self.assertTrue(all(v is None for v in data["informal:informal"].values()))
        epen = worker_transitions(records(sample().drop(columns="p209"), "epen"))
        self.assertNotIn("married", epen["epen"]["2024"]["informal:formal"])

    def test_cluster_and_weight_limits(self):
        d = sample()
        for frame in (d.assign(he_upm=d.index % 29), d.assign(peso=np.where(d.index == 0, 500, 1))):
            cell = worker_transitions(records(frame))["enaho"]["2024"]["informal:formal"]
            self.assertIsNone(cell["n"])
        with self.assertRaises(ValueError):
            list(records(d.assign(peso=0)))

    def test_export_rejects_incomplete_or_inconsistent_rows(self):
        rows = list(records(sample()))
        age = next(r for r in rows if r["group"] == "enaho:informal:formal" and r["metric"] == "age")
        rest = [r for r in rows if r is not age]
        for extra in ([], [age, age], [dict(age, num="1")], [dict(age, n="103")], [dict(age, flag="1")]):
            with self.subTest(extra=extra), self.assertRaises(ValueError):
                worker_transitions(rest + extra)

    def test_event_anchor_and_confidence_interval(self):
        base = dict(period="2024", region="00", area="total", group="epen:formal:informal",
                    metric="earnings_-1", n="120", num="420", den="95", flag="0",
                    estimate="0", se="0", lower="0", upper="0")
        event = dict(base, metric="earnings_0", estimate="-2", se="1",
                     lower="-3.95996398454", upper="-0.04003601546")
        shares = list(origin_rows(base))
        series = worker_events([event, base, *shares])["epen"]["2024"]["formal:informal"]
        self.assertEqual([x["t"] for x in series], [-1, 0])
        self.assertEqual(series[1]["stayers"], 420)
        for rows in ([base], [event], [base, event, event], [base, dict(event, se="2")],
                     [base, dict(event, n="99")], [base, event, dict(event, metric="earnings_-2")],
                     [base, dict(event, metric="hours_0")]):
            with self.assertRaises(ValueError):
                worker_events(rows + shares)
        for bad in ([], shares[1:], shares + shares, shares[:-1],
                    shares[:-1] + [dict(shares[-1], estimate="0", lower="0", upper="0")]):
            with self.assertRaises(ValueError):
                worker_events([event, base, *bad])

    def test_origin_uses_status_even_without_later_earnings(self):
        base = dict(period="2023", region="00", area="total", group="enaho:informal:formal",
                    metric="earnings_-1", n="120", num="420", den="95", flag="0",
                    estimate="0", se="0", lower="0", upper="0")
        event = dict(base, metric="earnings_0", estimate="2", se="1",
                     lower="0.04003601546", upper="3.95996398454")
        rows = [base, event, *origin_rows(base)]
        m = dict(base, metric="movers_1", n="105", num="25", estimate="30", se="5",
                 lower="20.2001800773", upper="39.7998199227")
        s = dict(m, metric="stayers_1", n="200", num="60")
        gap = dict(base, metric="gap_1", n="105", num="200", se="5",
                   lower="-9.7998199227", upper="9.7998199227")
        data = worker_events(rows + [m, s, gap])
        self.assertEqual(len(data["enaho"]["2023"]["informal:formal"]), 2)
        series = data["origin"]["enaho"]["2023"]["informal:formal"]
        self.assertEqual([p["movers"]["estimate"] for p in series], [100, 0, 30])
        self.assertEqual([p["stayers"]["estimate"] for p in series], [100, 100, 30])
        points = data["gap"]["enaho"]["2023"]["informal:formal"]
        self.assertEqual([p["estimate"] for p in points], [0, -100, 0])
        for extra in ([], [dict(gap, n="104")], [dict(gap, num="201")], [dict(gap, den="94")],
                      [dict(gap, lower="0")], [dict(gap, lower="0", upper="0", se="0")]):
            with self.assertRaises(ValueError):
                worker_events(rows + [m, s] + extra)
        for extra in ([], [dict(m, n="121")], [dict(m, num="4")], [dict(m, lower="0")]):
            with self.assertRaises(ValueError):
                worker_events(rows + [s, gap] + extra)

    def test_pool_requires_full_survey_coverage(self):
        rows = []
        for year in ("2022", "2023", "2024", "pooled"):
            for pair in profiles.PAIRS:
                for a, b in (pair, pair[::-1]):
                    base = dict(period=year, region="00", area="total", group=f"epen:{a}:{b}",
                                metric="earnings_-1", n="120", num="420", den="95", flag="0",
                                estimate="0", se="0", lower="0", upper="0")
                    rows.extend([base, dict(base, metric="earnings_0", estimate="2", se="1",
                                            lower="0.04003601546", upper="3.95996398454")])
                    rows.extend(origin_rows(base))
        data = worker_events(rows)["epen"]
        self.assertEqual([p["pairs"] for p in data["pooled"]["formal:informal"]], [3, 3])
        self.assertNotIn("pairs", data["2024"]["formal:informal"][0])
        for partial in (rows[:-8], [r for r in rows if r["period"] != "2022"]):
            with self.assertRaises(ValueError):
                worker_events(partial)

    def test_followup_requires_observed_interviews_and_the_full_enaho_pool(self):
        row = dict(period="pooled", region="00", area="total", group="enaho:informal:formal",
                   metric="followup_0", n="120", num="120", den="95", flag="0",
                   estimate="0", se="0", lower="0", upper="0")
        with self.assertRaisesRegex(ValueError, "Seguimiento ENAHO incompleto"):
            worker_events([row])
        for bad in (dict(row, num="121"), dict(row, metric="followup_-1"), dict(row, period="2020"),
                    dict(row, group="epen:informal:formal"), dict(row, group="enaho:formal:informal"),
                    dict(row, metric="followup_1", estimate="30", se="5", num="119",
                         lower="20.2001800773", upper="39.7998199227")):
            with self.assertRaisesRegex(ValueError, "followup_"):
                worker_events([bad])
