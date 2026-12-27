"""Controles de la publicación agregada. No necesitan las bases individuales."""
import json
from pathlib import Path
import unittest


class Pensions(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        path = Path(__file__).resolve().parents[2] / "public/pensions.json"
        cls.payload = json.loads(path.read_text(encoding="utf8"))

    def test_time_series(self):
        years = [y for y in range(2013, 2026) if y != 2020]
        self.assertEqual(self.payload["years"], years)
        for panel in self.payload["data"].values():
            self.assertEqual(set(panel), set(map(str, years)))
            for groups in panel.values():
                for cell in groups.values():
                    a, b, c, d = [cell[k]["estimate"] for k in
                                  ("mandatedYes", "mandatedNo", "exemptYes", "exemptNo")]
                    self.assertAlmostEqual(a+b+c+d, 100, places=5)
                    self.assertAlmostEqual(a+c, cell["contributes"]["estimate"], places=5)
                    self.assertAlmostEqual(a+b, cell["mandated"]["estimate"], places=5)
                    for key, numerator, denominator in (("compliance", a, a+b), ("voluntary", c, c+d)):
                        value = cell[key]["estimate"]
                        self.assertEqual(value is None, cell[key]["n"] < 30)
                        if value is not None:
                            self.assertAlmostEqual(value*denominator/100, numerator, places=5)

    def test_benchmark(self):
        national = self.payload["data"]["total"]
        benchmark = national["2022"]["all"]
        self.assertEqual(benchmark["coverage"]["n"], 52494)
        self.assertEqual(benchmark["mandated"]["n"], 50523)
        self.assertAlmostEqual(benchmark["mandated"]["base"], 14681063.648, places=3)
        for key, value in zip(("mandatedYes", "mandatedNo", "exemptYes", "exemptNo"),
                              (12.37341, 3.42288, 7.55589, 76.64782)):
            self.assertAlmostEqual(benchmark[key]["estimate"], value, places=5)
        self.assertEqual(national["2025"]["independent"]["compliance"]["n"], 2)
        self.assertIsNone(national["2025"]["independent"]["compliance"]["estimate"])
