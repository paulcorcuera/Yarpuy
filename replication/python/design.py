"""Linealización de Taylor por dominios de la encuesta."""
from dataclasses import dataclass
import numpy as np
import pandas as pd
from common import require


@dataclass
class Domain:
    people: float
    psu_totals: np.ndarray
    n: int
    psus: int


class Design:
    """Linealización con todas las UPM de cada estrato, aun fuera del dominio."""

    def __init__(self, d):
        self.weights = d.peso.to_numpy(dtype=float)
        self.psu, levels = pd.factorize(pd.MultiIndex.from_frame(d[["he_estrato", "he_upm"]]))
        self.stratum, _ = pd.factorize(levels.get_level_values(0))
        self.sizes = np.bincount(self.stratum)
        require(min(self.sizes) > 1, "Estrato con menos de dos UPM")
        self.factor = self.sizes / (self.sizes - 1)

    def domain(self, indices):
        sums = np.bincount(self.psu[indices], weights=self.weights[indices],
                           minlength=len(self.stratum))
        return Domain(float(sums.sum()), sums, len(indices), np.count_nonzero(sums))

    def estimate(self, cell, base=None, suppress_counts=False):
        sample = cell if base is None else base
        den = None if base is None else base.people
        if sample.n < 30 and (base is not None or suppress_counts):
            return sample.n, cell.people, den, None, None, None, None, 1
        if base is None:
            value = cell.people
            linear = cell.psu_totals
        else:
            ratio = cell.people / base.people
            value = 100 * ratio
            linear = (cell.psu_totals - ratio * base.psu_totals) * (100 / base.people)
        means = np.bincount(self.stratum, weights=linear) / self.sizes
        squares = np.bincount(self.stratum, weights=(linear - means[self.stratum])**2)
        se = float(np.sqrt(squares @ self.factor))
        lower = max(0, value - 1.959963984540054 * se)
        upper = value + 1.959963984540054 * se
        if base is not None:
            upper = min(100, upper)
        flag = cell is not base and (sample.n < 100 or sample.psus < 30
                                     or se <= 0 or se > 0.15 * value)
        return sample.n, cell.people, den, value, se, lower, upper, int(flag)
