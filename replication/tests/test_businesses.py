"""Probar los cortes del módulo independiente con las cifras públicas."""
import json
from pathlib import Path
import unittest


EVENTS = ("zeroSales", "zeroProfit", "negativeProfit", "nonpositiveProfit")
PERCENTILES = (5, 10, 25, 50, 75, 90, 95)


class Businesses(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        public = Path(__file__).resolve().parents[2] / "public"
        cls.chart = json.loads((public / "businesses.json").read_text(encoding="utf-8"))

    def check_partition(self, whole, first, second):
        self.assertEqual(whole["n"], first["n"] + second["n"])
        self.assertAlmostEqual(whole["people"], first["people"] + second["people"], delta=1e-6)
        for name in ("sales", "profit", "paid", "unpaid", "withUnpaid", *EVENTS):
            mean = (first["people"] * first[name] + second["people"] * second[name]) / whole["people"]
            self.assertAlmostEqual(whole[name], mean, delta=1e-7)

    def test_coverage_and_common_sample(self):
        data = self.chart["data"]
        years = [year for year in range(2013, 2026) if year != 2020]
        self.assertEqual(self.chart["years"], years)
        self.assertEqual(set(data), {"total", "urban", "rural"})
        for area in data.values():
            self.assertEqual(sorted(map(int, area)), years)
            for groups in area.values():
                self.assertEqual(set(groups), {"all", "registered", "unregistered"})
                self.check_partition(groups["all"], groups["registered"], groups["unregistered"])
                for cell in groups.values():
                    self.assertGreaterEqual(cell["n"], 30)
                    self.assertGreater(cell["people"], 0)
                    self.assertGreaterEqual(cell["medianSales"], 0)
                    self.assertTrue(0 <= cell["withUnpaid"] <= 100)
                    self.assertGreaterEqual(cell["unpaid"] + 1e-7, cell["withUnpaid"] / 100)
                    self.assertTrue(set(cell["flagged"]).issubset(cell))
        for year, groups in data["total"].items():
            for group, cell in groups.items():
                self.check_partition(cell, data["urban"][year][group], data["rural"][year][group])

    def test_distributions_and_zero_shares(self):
        for area in self.chart["data"].values():
            for groups in area.values():
                for cell in groups.values():
                    for event in EVENTS:
                        self.assertTrue(0 <= cell[event] <= 100)
                        if cell[event] == 0:
                            self.assertIn(event, cell["flagged"])
                    self.assertAlmostEqual(cell["nonpositiveProfit"],
                                           cell["negativeProfit"] + cell["zeroProfit"], delta=1e-7)
                    for k in ("sales", "profit"):
                        cuts = [cell[f"{k}P{p}"] for p in PERCENTILES]
                        self.assertEqual(cuts, sorted(cuts))
                        self.assertEqual(cell[f"{k}P50"], cell["median" + k.title()])
                    self.assertGreaterEqual(cell["salesP5"], 0)

    def test_observed_losses_and_zero_values_are_kept(self):
        data = self.chart["data"]["total"]
        self.assertAlmostEqual(data["2013"]["all"]["zeroSales"], 0.01674108)
        self.assertAlmostEqual(data["2022"]["all"]["negativeProfit"], 0.31964265)
        self.assertAlmostEqual(data["2022"]["all"]["zeroProfit"], 0.07927643)
        self.assertEqual(data["2025"]["all"]["nonpositiveProfit"], 0)

    def test_commission_2025(self):
        cell = self.chart["data"]["total"]["2025"]["all"]
        # ENAHO de la Comisión, cuadros 4.1 y 2.3.
        self.assertEqual(cell["n"], 14134)
        self.assertAlmostEqual(cell["profit"], 1204.3408163540616, places=6)
        self.assertAlmostEqual(cell["withUnpaid"], 19.415108175647582, places=6)
        self.assertAlmostEqual(cell["unpaid"], 0.2480196866, places=6)
        self.assertEqual(cell["medianSales"], 1500)
        self.assertEqual(cell["medianProfit"], 866)
        self.assertEqual(round(cell["sales"]), 2817)
        self.assertEqual([cell[f"salesP{p}"] for p in PERCENTILES],
                         [130, 248, 650, 1500, 2989, 5500, 8750])
        self.assertEqual([cell[f"profitP{p}"] for p in PERCENTILES],
                         [72, 132, 375, 866, 1500, 2425, 3215])


if __name__ == "__main__":
    unittest.main()
