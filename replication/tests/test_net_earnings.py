"""Verificar la distribución de ingresos líquidos sin leer los microdatos."""
import json
from pathlib import Path
import unittest


class NetEarnings(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        public = Path(__file__).resolve().parents[2] / "public"
        cls.gross = json.loads((public / "earnings.json").read_text(encoding="utf-8"))
        cls.net = json.loads((public / "netEarnings.json").read_text(encoding="utf-8"))

    def test_coverage_and_curves(self):
        for key in ("years", "territories", "scales", "priceBase", "bandwidthSteps"):
            self.assertEqual(self.net[key], self.gross[key])
        self.assertEqual(self.net["groups"], ["formal", "informal"])
        self.assertEqual(set(self.net["ages"]), {"young", "adult"})
        for age in ("all", "young", "adult"):
            net, gross = [d["data"] if age == "all" else d["ages"][age] for d in (self.net, self.gross)]
            self.assertEqual(net.keys(), gross.keys())
            for region, areas in net.items():
                self.assertEqual(set(areas), {"total", "urban"})
                for area, years in areas.items():
                    self.assertEqual(sorted(map(int, years)), self.net["years"])
                    for year, groups in years.items():
                        self.assertEqual(set(groups), set(self.net["groups"]))
                        for name, row in groups.items():
                            original = gross[region][area][year][name]
                            if row is None:
                                self.assertIsNone(original)
                                continue
                            self.assertAlmostEqual(row["workers"], original["workers"], delta=1e-6)
                            if row["positiveWorkers"] is None:
                                self.assertTrue(all(row[s] is None for s in self.net["scales"]))
                                continue
                            self.assertTrue(0 < row["positiveWorkers"] <= row["workers"])
                            for scale in self.net["scales"]:
                                self.assertEqual(len(row[scale]["density"]), 61)
                                self.assertGreater(row[scale]["median"], 0)
                            cdf = row["rmv"]["cdf"]
                            self.assertEqual(len(cdf), 61)
                            self.assertEqual(cdf, sorted(cdf))
                            self.assertEqual(cdf[0], 0)
                            self.assertAlmostEqual(cdf[-1] + row["rmv"]["tail"], 100, delta=1e-6)
                            self.assertLessEqual(row["rmv"]["below"], cdf[10] + 1e-6)

    def test_2025_national(self):
        for name, gross, net in (("formal", 2026, 1740), ("informal", 1150, 1130)):
            before = self.gross["data"]["00"]["total"]["2025"][name]
            after = self.net["data"]["00"]["total"]["2025"][name]
            self.assertEqual(before["nominal"]["median"], gross)
            self.assertEqual(after["nominal"]["median"], net)
            self.assertLess(after["positiveWorkers"], before["positiveWorkers"])
            self.assertLess(after["nominal"]["mean"], before["nominal"]["mean"])
