"""Contrastar los umbrales publicados con las curvas y medianas de cada muestra."""
import json
from pathlib import Path
import unittest


class EarningsCdf(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.public = Path(__file__).resolve().parents[2] / "public"
        cls.cdf = json.loads((cls.public / "earningsCdf.json").read_bytes())

    def test_domains_and_thresholds(self):
        self.assertEqual((self.cdf["step"], self.cdf["max"]), (100, 6000))
        for pay, source in (("gross", "earnings"), ("net", "netEarnings")):
            chart = json.loads((self.public / (source + ".json")).read_bytes())
            published = self.cdf[pay]
            seen = set()
            for age, original in [("all", chart["data"]), *chart["ages"].items()]:
                tree = published["data"] if age == "all" else published["ages"][age]
                for region, areas in original.items():
                    for area, years in areas.items():
                        for year, groups in years.items():
                            for group, row in groups.items():
                                if not row or row["nominal"] is None:
                                    continue
                                seen.add((age, region, area, year, group))
                                cell = tree[region][area][year][group]
                                self.assertEqual(set(cell), {"nominal", "national", "lima"})
                                for scale, curve in cell.items():
                                    self.assertEqual(len(curve), 61)
                                    self.assertEqual(curve[0], 0)
                                    self.assertEqual(curve, sorted(curve))
                                    self.assertAlmostEqual(curve[-1] + row[scale]["tail"], 100, delta=1e-6)
                                    # El primer umbral que llega a 50 % contiene la mediana.
                                    median = row[scale]["median"]
                                    for i, point in enumerate(curve):
                                        if i * 100 < median:
                                            self.assertLessEqual(point, 50)
                                        else:
                                            self.assertGreaterEqual(point, 50)
            actual = {(age, region, area, year, group)
                      for age, tree in [("all", published["data"]), *published["ages"].items()]
                      for region, areas in tree.items() for area, years in areas.items()
                      for year, groups in years.items() for group in groups}
            self.assertEqual(seen, actual)

    def test_2025_national(self):
        for pay, expected in (("gross", {"formal": 2.513431, "informal": 38.750436, "independent": 64.223914}),
                              ("net", {"formal": 10.293948, "informal": 39.267275})):
            rows = self.cdf[pay]["data"]["00"]["total"]["2025"]
            self.assertEqual({g: r["nominal"][10] for g, r in rows.items()}, expected)
