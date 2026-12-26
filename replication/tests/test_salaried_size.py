"""Comprobar el gráfico por tamaño con las series ya publicadas y sin microdatos."""
import json
from pathlib import Path
import unittest


def asset(name):
    path = Path(__file__).resolve().parents[2] / "public" / (name + ".json")
    return json.loads(path.read_text(encoding="utf-8"))


class SalariedSize(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.chart = asset("salariedSize")

    def check_cell(self, cell):
        self.assertGreaterEqual(cell["n"], 30)
        self.assertAlmostEqual(100 * cell["people"] / cell["salaried"], cell["rate"], places=6)
        self.assertTrue(0 <= cell["rateLow"] <= cell["rate"] <= cell["rateHigh"] <= 100)
        self.assertTrue(0 <= cell["peopleLow"] <= cell["people"] <= cell["peopleHigh"])

    def test_surveys(self):
        self.assertEqual(self.chart["bands"], ["1", "2–5", "6–10", "11–20", "21–50", "51+"])
        for survey, source in (("epen", "trends"), ("enaho", "history")):
            annual = asset(source)["annual"]
            data = self.chart["data"][survey]
            self.assertEqual(sorted(data), annual["periods"])
            for j, year in enumerate(annual["periods"]):
                for area in ("total", "urban"):
                    with self.subTest(survey=survey, year=year, area=area):
                        rows = data[year][area]
                        self.assertEqual(len(rows), 6)
                        for row in rows:
                            self.check_cell(row)
                        # Los dos tramos existentes usan el mismo diseño y denominador.
                        full = annual["data"]["00"][area]
                        for i, key in ((1, "informal_2a5"), (5, "informal_51mas")):
                            for k, var in enumerate(("rate", "rateLow", "rateHigh", "salaried")):
                                self.assertAlmostEqual(rows[i][var], full[key][j][k], delta=1e-5)
                        omitted = self.chart["omitted"][survey][year][area]
                        informal = full["n_asal_informal"][j][0]
                        salaried = informal + full["n_asal_formal"][j][0]
                        self.assertAlmostEqual(sum(r["salaried"] for r in rows) + omitted["salaried"],
                                               salaried, delta=1e-5)
                        if omitted["people"] is None:
                            self.assertTrue(omitted["flag"])
                        else:
                            self.assertAlmostEqual(sum(r["people"] for r in rows) + omitted["people"],
                                                   informal, delta=1e-5)

    def test_national_private_subsample(self):
        full = self.chart["data"]["epen"]["2025"]["total"]
        private = self.chart["private2025"]
        self.assertIsNone(private[0])  # El único trabajador de la unidad es personal del hogar.
        for all_cell, subset in zip(full[1:], private[1:], strict=True):
            self.check_cell(subset)
            for key in ("n", "salaried", "people"):
                self.assertLessEqual(subset[key], all_cell[key])
        self.assertEqual(round(full[-1]["people"]), 546691)
        self.assertEqual(round(private[-1]["people"]), 200246)


if __name__ == "__main__":
    unittest.main()
