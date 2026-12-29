"""Pruebas con observaciones inventadas. No requieren microdatos ni bibliotecas externas."""
from decimal import Decimal
import json
from pathlib import Path
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "checks"))
import compare
import payroll_ties
import release


class Agreement(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.a, self.b = [Path(tmp.name) / f for f in ("python.csv", "stata.csv")]
        self.rows = ["2024,00,total,informal,poorRate,40,25,100,25,1,23,27,0",
                     "2025,00,total,informal,poorRate,45,30,120,25,1,23,27,0"]
        self.write(self.a, self.rows)
        self.write(self.b, self.rows[::-1])
        self.coverage = compare.compare("poverty", self.a, self.b)

    def write(self, path, rows):
        path.write_text(compare.HEADER + "\n" + "\n".join(rows) + "\n", encoding="utf8")

    def check(self):
        compare.compare("poverty", self.a, self.b, self.coverage)

    def test_missing_year_in_both(self):
        for p in (self.a, self.b):
            self.write(p, self.rows[1:])
        with self.assertRaisesRegex(ValueError, "claves"):
            self.check()

    def test_precision(self):
        self.write(self.b, [self.rows[0].replace(",25,1,", ",25.0000001,1,"), self.rows[1]])
        pair = compare.compare("poverty", self.a, self.b, self.coverage)
        release.check_differences("poverty", pair)
        self.assertAlmostEqual(pair["maximum_fraction_of_tolerance"]["estimate"], 0.1)

    def test_report_beyond_tolerance(self):
        for value in (1.1, -1, float("nan"), 0.0):
            self.coverage["maximum_difference"]["estimate"] = 0.00001
            self.coverage["maximum_fraction_of_tolerance"]["estimate"] = value
            with self.subTest(value=value), self.assertRaises(ValueError):
                release.check_differences("poverty", self.coverage)
        del self.coverage["maximum_fraction_of_tolerance"]["estimate"]
        with self.assertRaisesRegex(ValueError, "incompleto"):
            release.check_differences("poverty", self.coverage)

    def test_denominator_sample_flags_and_missing(self):
        for column, value in [(5, "41"), (7, "100.05"), (8, "24.9999"), (9, ""), (12, "1"), (8, "nan")]:
            row = self.rows[0].split(",")
            row[column] = value
            self.write(self.b, [",".join(row), self.rows[1]])
            with self.subTest(column=column), self.assertRaises(ValueError):
                self.check()

    def test_duplicate(self):
        self.write(self.b, self.rows * 2)
        with self.assertRaisesRegex(ValueError, "duplicada"):
            self.check()

    def test_changed_browser_or_stale_report(self):
        old = {"chart.js": release.digest("chart.js", b"100*a/b")}
        new = {"chart.js": release.digest("chart.js", b"100*b/a")}
        self.assertTrue(release.verify(old, old))
        for report in (None, {"files": old}):
            with self.assertRaises(ValueError):
                release.verify(new, old, report)

    def test_incomplete_sources(self):
        records = {name: [dict(command=c, passed=True, log_sha256="a" * 64) for c in commands]
                   for name, commands in release.SOURCE_CHECKS.items()}
        release.check_inputs(records)
        records["ENAHO-Peru"].pop()
        with self.assertRaisesRegex(ValueError, "ENAHO"):
            release.check_inputs(records)
        del records["PLAME-Peru-public"]
        with self.assertRaisesRegex(ValueError, "intermedias"):
            release.check_inputs(records)

    def test_plame_in_parts(self):
        records = {name: [dict(command=c, passed=True, log_sha256="a" * 64) for c in commands]
                   for name, commands in release.SOURCE_CHECKS.items()}
        parts = [dict(command=c, passed=True, log_sha256="b" * 64) for c in release.PLAME_PARTS]
        records["PLAME-Peru-public"] = parts
        self.assertEqual(len(parts), 78)
        release.check_inputs(records)
        parts[-1] = parts[0]
        with self.assertRaisesRegex(ValueError, "PLAME"):
            release.check_inputs(records)

    def test_decimal_ties_before_february_filter(self):
        # "10" precedes "2" in the text codes. A binary floating sum would break this tie.
        d = Decimal
        jobs = {"2": {1: d("0.1"), 2: d("0.2")}, "10": {3: d("0.3")}}
        self.assertEqual(payroll_ties.calendar_winner(jobs), "2")
        self.assertEqual(payroll_ties.float_bounds({1: d("0.1"), 2: d("0.2"), 3: d("0.3")}),
                         (0.6, 0.6000000000000001))
        self.assertEqual(payroll_ties.winner(jobs), (None, ["10", "2"]))
        jobs["10"] = {2: d("0.2"), 3: d("0.1")}
        self.assertEqual(payroll_ties.winner(jobs), ("10", ["10", "2"]))
        jobs["2"][1] += d("0.000001")
        self.assertEqual(payroll_ties.winner(jobs), ("2", ["2"]))

    def test_february_model_release(self):
        base = {"gender.json": "g", "variance.json": "v", "data.json": "other", "atlas.pdf": "pdf"}
        revised = {"gender.json": "new-g", "variance.json": "new-v"}
        release.check_retained(base | revised, base, set(revised))
        for bad in ({"gender.json": "g"}, {"variance.json": "v"}, {"data.json": "new"}, {"atlas.pdf": "new"}):
            with self.subTest(change=bad), self.assertRaises(ValueError):
                release.check_retained(base | revised | bad, base, set(revised))
        with self.assertRaises(ValueError):
            release.check_retained(base | revised, base, set(revised) | {"data.json"})

    def test_edition_coverage(self):
        base = json.loads((release.RELEASES / "83316a9.json").read_text("utf8"))["files"]
        inventory = release.read("coverage.csv")
        expected = {k for k in base if k.endswith(".json")} | {
            "payrollContracts.json", "salariedSize.json", "payrollCreation.json", "businesses.json",
            "netEarnings.json", "earningsCdf.json", "pensions.json", "workerTransitions.json", "workerEvents.json"}
        names = [r["asset"] for r in inventory if r["asset"].endswith(".json")]
        self.assertEqual(len(names), len(expected))
        self.assertEqual(set(names), expected)
        self.assertTrue(all(set(r) == set(inventory[0]) and None not in r.values() for r in inventory))


if __name__ == "__main__":
    unittest.main()
