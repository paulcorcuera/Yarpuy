"""Cortes salariales nacionales en céntimos, con la masa de los empates."""
import numpy as np
import pandas as pd
from common import ENAHO, require


def results(years):
    for year in years:
        people = pd.read_csv(ENAHO / f"personas_{year}.csv", float_precision="round_trip",
                             usecols=["estado", "status", "peso", "ingreso", "he_upm"])
        paid = people[people.status.eq(1) & people.ingreso.gt(0)]
        require(paid.estado.isin([1, 2, 3]).all(), year)
        for i, group in enumerate(["formal", "informal", "independent", "all"], 1):
            sample = paid if i == 4 else paid[paid.estado.eq(i)]
            w = sample.peso.to_numpy(float)
            require(len(w) >= 30 and sample.he_upm.nunique() >= 10
                    and w.sum()**2 >= 20*(w**2).sum(), group)
            cents = np.rint(sample.ingreso.to_numpy(float)*100).astype("int64")
            order = np.argsort(cents, kind="stable")
            cumulative = np.cumsum(w[order])
            for p in range(10, 100, 10):
                cut = cents[order[np.searchsorted(cumulative, w.sum()*p/100)]]
                below, through = w[cents < cut].sum(), w[cents <= cut].sum()
                require(100*below < p*w.sum() <= 100*through, p)
                for key, value in [("cents", cut), ("below", 100*below/w.sum()),
                                   ("through", 100*through/w.sum())]:
                    yield year, "00", "total", group, f"p{p}_{key}", len(w), None, w.sum(), value, None, None, None, 0
