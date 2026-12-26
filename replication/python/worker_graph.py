"""Redes de empresas y poda. Adaptación de Mercado-Laboral-Peru/code/analisis/audit_akm_network.py."""
import numpy as np
import pandas as pd
from common import require


def components(w, f, rows, nf):
    """Link consecutive firms per worker. Match edges must be sorted by worker."""
    require(len(w) > 0, "No connected mover graph remains")
    adjacent = w[1:] == w[:-1]
    low, high = f[:-1][adjacent], f[1:][adjacent]
    roots = np.arange(nf, dtype=np.int32)
    while low.size:
        # Each update points towards a strictly smaller root. Compress paths
        # before testing whether each previously distinct pair is now joined.
        np.minimum.at(roots, high, low)
        while not np.array_equal(roots, roots[roots]):
            roots = roots[roots]
        a, b = roots[low], roots[high]
        separate = a != b
        low = np.minimum(a, b)[separate]
        high = np.maximum(a, b)[separate]

    present = np.bincount(f, minlength=nf) > 0
    sizes = np.bincount(roots[present], minlength=nf)
    mass = np.bincount(roots[f], weights=rows, minlength=nf)
    # fevc 0.6.0 ranks first by number of firms, then by physical rows.
    candidates = np.flatnonzero(sizes == sizes.max())
    best = candidates[mass[candidates] == mass[candidates].max()]
    require(len(best) == 1, "Tied largest components by firm count and row mass")
    by_firm = (roots == best[0]) & present
    return by_firm, roots, mass, int(np.count_nonzero(sizes))


def cut_workers(w, f, nw, nf):
    """One iterative low-link DFS, O(vertices + matches) after building adjacency.

    w,f are unique worker-firm pairs, indexed from zero, sorted by worker then
    firm. Consequently the graph is simple and skipping the parent is safe.
    Root at a firm so every worker has a parent. A worker is a cut vertex
    when a child subtree cannot reach a strict ancestor. A strict inequality
    additionally identifies a bridge (deleting the entire match).
    """
    degree = np.r_[np.bincount(w, minlength=nw), np.bincount(f, minlength=nf)]
    require(np.all(degree[:nw] != 1), "Mover reduced to a single match")
    offsets = np.empty(nw + nf + 1, dtype=np.int32)
    offsets[0] = 0
    np.cumsum(degree, out=offsets[1:])
    # CSR order on each side avoids Python objects per edge or vertex.
    neighbors = memoryview(np.r_[f + nw, w[np.argsort(f, kind="stable")]])
    end = memoryview(offsets[1:])
    pos = memoryview(offsets[:-1].copy())
    parent = memoryview(np.full(nw + nf, -1, dtype=np.int32))
    seen = memoryview(np.zeros(nw + nf, dtype=np.int32))
    low = memoryview(np.zeros(nw + nf, dtype=np.int32))
    cut = np.zeros(nw, dtype=bool)
    bridges = 0
    vertex = nw + int(f[0])
    visits = 1
    seen[vertex] = low[vertex] = visits
    while vertex != -1:
        arc = pos[vertex]
        if arc < end[vertex]:
            pos[vertex] = arc + 1
            other = neighbors[arc]
            if not seen[other]:
                parent[other] = vertex
                visits += 1
                seen[other] = low[other] = visits
                vertex = other
            elif other != parent[vertex] and seen[other] < low[vertex]:
                low[vertex] = seen[other]
        else:
            p = parent[vertex]
            if p != -1:
                if p < nw and low[vertex] >= seen[p]:
                    cut[p] = True
                if low[vertex] > seen[p]:
                    bridges += 1
                if low[vertex] < low[p]:
                    low[p] = low[vertex]
            vertex = p
    require(visits == np.count_nonzero(degree), "Mover graph is disconnected")
    return cut, bridges


def reconstruct(worker, firm):
    """Return independent largest and leave-out masks in original observation order."""
    require(0 < len(worker) == len(firm) < 2**30, "Invalid panel length")
    wi = pd.factorize(worker)[0].astype(np.int32)
    fi = pd.factorize(firm)[0].astype(np.int32)
    require(wi.min() >= 0 and fi.min() >= 0, "Missing worker or firm")
    nw, nf = int(wi.max()) + 1, int(fi.max()) + 1
    # All observations at a given employer for a mover form ONE deletion unit,
    # including a worker who leaves and later returns to that employer.
    pair, mass = np.unique(wi.astype(np.int64) * nf + fi, return_counts=True)
    w = (pair // nf).astype(np.int32)
    f = (pair % nf).astype(np.int32)
    del pair
    mover = np.bincount(w) > 1
    initial, roots, counts, n_components = components(w, f, mass, nf)
    # The separate akm_red do-file uses physical rows, irrespective of firms.
    largest = np.flatnonzero(counts == counts.max())
    require(len(largest) == 1, "Tied largest components by rows")
    by_rows = roots == largest[0]
    in_largest = by_rows[fi]
    largest_worker = np.bincount(w[by_rows[f]], minlength=nw) > 0
    stats = dict(observaciones_entrada=len(wi), trabajadores_entrada=nw,
                 moviles_entrada=int(mover.sum()), empresas_entrada=nf,
                 componentes_entrada=n_components, observaciones_mayor=int(in_largest.sum()),
                 trabajadores_mayor=int(largest_worker.sum()), moviles_mayor=int((largest_worker & mover).sum()),
                 empresas_mayor=int(by_rows.sum()), mismos_criterios=int(np.array_equal(initial, by_rows)))

    # Iteratively remove all worker articulation points at once, then retain
    # the largest remaining mover component. Recheck after every removal.
    active = initial[f] & mover[w]
    mw, mf, mr = w[active], f[active], mass[active]
    removed = rounds = 0
    while True:
        core, _, _, _ = components(mw, mf, mr, nf)
        keep = core[mf]
        mw, mf, mr = mw[keep], mf[keep], mr[keep]
        cuts, bridges = cut_workers(mw, mf, nw, nf)
        if not cuts.any():
            break
        removed += int(cuts.sum())
        rounds += 1
        keep = ~cuts[mw]
        mw, mf, mr = mw[keep], mf[keep], mr[keep]

    # With one edge per match and at least two neighbors per mover, a
    # bridge would make its worker endpoint an articulation. Verify explicitly.
    require(bridges == 0, "A match deletion disconnects the retained graph")
    retained_mover = np.bincount(mw, minlength=nw) > 0
    require(not np.any(retained_mover[w] & ~core[f]), "Partial mover retained")
    # Frozen initial stayer status. Each qualifying observation is a separate
    # parallel deletion edge, so deleting one always leaves a path to the core.
    stay = ~mover[w] & core[f] & (mass >= 2)
    retained = retained_mover.copy()
    retained[w[stay]] = True
    leaveout = retained[wi]
    require(int(leaveout.sum()) == int(mr.sum() + mass[stay].sum()), "Hybrid coverage mismatch")
    stats.update(articulaciones_eliminadas=removed, rondas_poda=rounds,
                 observaciones_retenidas=int(leaveout.sum()), trabajadores=int(retained.sum()),
                 moviles=int(retained_mover.sum()), empresas=int(core.sum()), permanentes=int(stay.sum()),
                 filas_permanentes=int(mass[stay].sum()), relaciones_moviles=len(mw),
                 puentes_finales=bridges, articulaciones_finales=int(cuts.sum()))
    return in_largest, leaveout, stats
