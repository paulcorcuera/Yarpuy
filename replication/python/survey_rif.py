"""Oaxaca–Blinder and RIF decompositions for two independent or paired domains.

The caller draws the entire survey design once per replicate. Every draw refits
the propensity score and recomputes statistics, RIFs, fits and normalizations.
All contributions have the same scale as the functional. No survey IDs leave
the calling process.
"""
from dataclasses import dataclass
from math import erf, sqrt

import numpy as np

STATS = ("mean", "p50p10", "p90p10", "p90p50", "gini")
TAUS = np.array([.1, .5, .9])
RANGES = {"p50p10": (1, 0), "p90p10": (2, 0), "p90p50": (2, 1)}


def check(condition, message):
    if not condition:
        raise ValueError(message)


def agree(a, b, message, tol=1e-8):
    check(np.all(np.abs(a - b) < tol), message)


def smooth_cdf(t):
    """Normal CDF for diagnostics only. No SciPy dependency."""
    return np.fromiter((.5 + .5 * erf(v / sqrt(2)) for v in t), float, count=len(t))


class Distribution:
    """Compress tied positive earnings once. Weights change in every replicate."""

    def __init__(self, income):
        check(np.all(np.isfinite(income) & (income > 0)), "Income must be positive and finite")
        self.z, self.index = np.unique(income, return_inverse=True)
        self.y = np.log(self.z)
        self.index = self.index.ravel()

    def evaluate(self, weights, bandwidth=1., smooth=False):
        check(np.all(np.isfinite(weights) & (weights >= 0)) and weights.sum() > 0, "Invalid weights")
        w = weights / weights.sum()
        n_eff = 1. / (w @ w)
        p = np.bincount(self.index, weights=w, minlength=len(self.z))
        cdf = np.cumsum(p)
        quantiles = cdf.searchsorted([.1, .25, .5, .75, .9])
        idx = quantiles[[0, 2, 4]]
        y, z = self.y, self.z
        mean, mu = p @ y, p @ z
        squared = (y - mean) ** 2
        scale = min(sqrt(p @ squared), (y[quantiles[3]] - y[quantiles[1]]) / 1.349)
        h = .9 * scale * n_eff ** (-.2) * bandwidth
        check(h > 0, "No positive kernel bandwidth")
        q = y[idx].copy()
        density = np.empty(3)
        qr = np.empty((len(y), 3))
        for j in range(3):
            if smooth:
                lo, hi = y[0] - 5 * h, y[-1] + 5 * h
                for _ in range(42):
                    mid = (lo + hi) / 2
                    if p @ smooth_cdf((mid - y) / h) < TAUS[j]:
                        lo = mid
                    else:
                        hi = mid
                q[j] = (lo + hi) / 2
                indicator = smooth_cdf((q[j] - y) / h)
            else:
                indicator = (y <= q[j]).astype(float)
            density[j] = (p @ np.exp(-.5 * ((q[j] - y) / h) ** 2)) / (h * sqrt(2 * np.pi))
            check(density[j] > 1e-12, "Density too small for the quantile RIF")
            # Center at the empirical CDF, including the entire mass at the quantile.
            qr[:, j] = q[j] + (p @ indicator - indicator) / density[j]
        # E|z-Z'| calculated in one ordered pass, with all ties at the same value.
        distance = z * (2 * cdf - 1) + mu - 2 * np.cumsum(p * z)
        gini = (p @ distance) / (2 * mu)
        check(0 <= gini < 1, "Invalid Gini")
        rif = np.column_stack((y, *(qr[:, i] - qr[:, j] for i, j in RANGES.values()),
                               (distance - gini * z) / mu))
        targets = np.array([mean, q[1] - q[0], q[2] - q[0], q[2] - q[1], gini])
        agree(p @ rif, targets, "RIF mean differs from the direct statistic")
        info = dict(effective=n_eff, weightMax=w.max(), meanPEN=mu, bandwidth=h, density=density,
                    mass=p[idx], left=cdf[idx] - p[idx], right=cdf[idx], qPEN=z[idx])
        return rif[self.index], targets, info


def gram(X, w):
    return X.T @ (w[:, None] * X)


def logit(X, a, weights, start):
    """Survey-weighted Newton score solution, using a warm start for bootstrap draws."""
    w = weights / weights.sum()
    coef = np.zeros(X.shape[1]) if start is None else start.copy()
    for _ in range(35):
        eta = X @ coef
        check(np.max(np.abs(eta)) < 40, "Check logit separation")
        prob = 1 / (1 + np.exp(-eta))
        score = (w * (a - prob)) @ X
        if np.max(np.abs(score)) < 2e-10:
            return coef, prob, eta
        change = np.linalg.solve(gram(X, w * prob * (1 - prob)), score)
        coef += change / max(1., np.max(np.abs(change)) / 5.)
    raise ValueError("Propensity model did not converge")


@dataclass
class Fit:
    mean: np.ndarray
    moment: np.ndarray
    rhs: np.ndarray
    beta: np.ndarray
    value: np.ndarray
    diagnostics: dict


def fit(X, dist, w, bandwidth, smooth):
    rif, target, diagnostics = dist.evaluate(w, bandwidth, smooth)
    W = w / w.sum()
    xx = gram(X, W)
    xy = X.T @ (W[:, None] * rif)
    beta = np.linalg.solve(xx, xy)
    agree(xx[0] @ beta, target, "Group regression does not recover its target")
    return Fit(xx[0], xx, xy, beta, target, diagnostics)


def common_slopes(A, B, share):
    """Frisch-Waugh: pooled fit with a group indicator, demeaning within group."""
    xx = np.zeros_like(A.moment)
    xy = np.zeros_like(A.rhs)
    for f, pi in ((A, share), (B, 1 - share)):
        xx += pi * (f.moment - np.outer(f.mean, f.mean))
        xy += pi * (f.rhs - np.outer(f.mean, f.value))
    result = np.zeros_like(xy)
    result[1:] = np.linalg.solve(xx[1:, 1:], xy[1:])
    return result


def contributions(A, B, C, share, blocks, references=False):
    """Return contribution vectors indexed by method, component and block."""
    pooled = common_slopes(A, B, share)
    out = {("both", key, "total"): v for key, v in
           (("a", A.value), ("b", B.value), ("gap", A.value - B.value), ("c", C.value))}
    # The omitted category has coefficient zero before centering. Fix one common
    # centering distribution across fits, transferring constants to the intercept.
    center = share * A.mean + (1 - share) * B.mean
    center[np.isin(blocks, ["age", "hours", "intercept"])] = 0

    def normalized(beta):
        adjusted = beta.copy()
        adjusted[0] += center @ beta
        return adjusted

    xA, xB, xC = (f.mean - center for f in (A, B, C))
    bA, bB, bC = (normalized(f.beta) for f in (A, B, C))
    codes = tuple(dict.fromkeys(blocks))

    def collect(method, ex, un, errors=None):
        for part, pieces in (("composition", ex), ("structure", un)):
            for block in codes:
                out[method, part, block] = pieces[blocks == block].sum(axis=0)
            total = pieces.sum(axis=0)
            if errors is not None:
                out[method, part, "errors"] = errors[part]
                total = total + errors[part]
            out[method, part, "total"] = total
        agree(out[method, "composition", "total"] + out[method, "structure", "total"],
              A.value - B.value, "Gap accounting failed")

    refs = {"standard": normalized(pooled)}
    if references:
        refs.update(referenceA=bA, referenceB=bB)
    for method, ref in refs.items():
        collect(method, (xA - xB)[:, None] * ref,
                xA[:, None] * (bA - ref) + xB[:, None] * (ref - bB))
    # A is reweighted towards B. Keep specification and reweighting errors explicit.
    collect("reweighted", (xA - xC)[:, None] * bA, xB[:, None] * (bC - bB),
            {"composition": xC @ (bA - bC), "structure": (xC - xB) @ bC})
    agree(out["reweighted", "composition", "total"], A.value - C.value, "Counterfactual identity")
    return out


class Engine:
    """Precompute order, group membership and fixed designs, never estimated RIFs."""

    def __init__(self, sample):
        self.blocks = np.array(sample.blocks)
        self.X = np.ascontiguousarray(sample.X, dtype=float)
        self.a = np.asarray(sample.a, dtype=bool)
        check(self.X.shape == (len(self.a), len(self.blocks)) and np.all(self.X[:, 0] == 1)
              and self.blocks[0] == "intercept" and np.isfinite(self.X).all(), "Invalid design")
        self.groups = [(mask, self.X[mask], Distribution(sample.income[mask])) for mask in (self.a, ~self.a)]

    def estimate(self, w, start=None, bandwidth=1., smooth=False, references=False, score_design=None):
        coef, prob, eta = logit(self.X if score_design is None else score_design, self.a, w, start)
        A, B = [fit(X, dist, w[mask], bandwidth, smooth) for mask, X, dist in self.groups]
        mask, X, dist = self.groups[0]
        # Inverse odds, multiplied by expansion weights, normalized to B's population.
        wc = w[mask] * np.exp(-eta[mask])
        wc *= w[~mask].sum() / wc.sum()
        C = fit(X, dist, wc, bandwidth, smooth)
        out = contributions(A, B, C, w[mask].sum() / w.sum(), self.blocks, references)
        sd = np.sqrt(np.maximum(0, (np.diag(A.moment) - A.mean**2 +
                                    np.diag(B.moment) - B.mean**2) / 2))
        keep = sd > 1e-10
        before = np.abs(A.mean[keep] - B.mean[keep]) / sd[keep]
        after = np.abs(C.mean[keep] - B.mean[keep]) / sd[keep]
        diagnostics = dict(maxSmdBefore=before.max(), maxSmdAfter=after.max(),
                           tailPct=100 * w[(prob < .01) | (prob > .99)].sum() / w.sum(),
                           pMin=prob.min(), pMax=prob.max(), a=A.diagnostics, b=B.diagnostics,
                           c=C.diagnostics)
        return out, diagnostics, coef
