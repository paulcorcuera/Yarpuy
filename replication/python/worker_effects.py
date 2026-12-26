"""Estimación CCK sobre las redes por sexo. Adaptación de Mercado-Laboral-Peru/code/analisis/cck.py."""
import os
from pathlib import Path
import struct
import subprocess

import numpy as np
from common import require
from worker_graph import components

SEX = ("men", "women")


def compile_solver(folder):
    exe = Path(folder)/("cck.exe" if os.name == "nt" else "cck")
    source = Path(__file__).with_name("worker_effects.cpp")
    subprocess.run(["g++", "-std=c++17", "-O3", "-march=native",
                    "-o", str(exe), str(source)], check=True)
    return exe


def fit(exe, worker, firm, year, age, school, y, equal, all_components=False):
    """Year and age-band indicators interacted with fixed initial education."""
    nf, ny, na = int(firm.max()+1), int(year.max()), int(age.max())
    g = (ny + na)*school.astype(np.int32)
    ncol = (ny+na)*int(school.max()+1)
    t = np.where(year > 0, g+year-1, -1)
    a = np.where(age > 0, g+ny+age-1, -1)
    raw = struct.pack("<iiii", len(worker), nf, ncol, equal)
    raw += b"".join(x.astype("<i4",copy=False).tobytes() for x in (worker,firm,t,a))
    raw += y.astype("<f8",copy=False).tobytes()
    output = subprocess.run([str(exe)], input=raw, stdout=subprocess.PIPE, check=True)
    b = np.frombuffer(output.stdout, dtype="<f8")
    require(len(b) == nf+ncol+2 and np.isfinite(b).all() and b[-1] < 1e-9, "Check AKM fit")
    psi = b[:nf]
    controls = np.r_[b[nf:-2],0.]
    xb = controls[t]+controls[a]
    # Independently recover all worker effects and check first-order conditions.
    count = np.bincount(worker)
    resid = y-psi[firm]-xb
    resid -= (np.bincount(worker, weights=resid)/count)[worker]
    rw = resid/count[worker] if equal else resid
    mx = 0.
    for index in (worker, firm, t+1, a+1):
        means = np.bincount(index, weights=rw)/np.maximum(1,np.bincount(index))
        mx = max(mx, float(np.abs(means).max()))
    require(mx < 1e-6, "Nonorthogonal residuals")
    if all_components:
        return psi[firm], y-psi[firm]-xb-resid, xb
    return psi, dict(iterations=int(b[-2]), relativeGradient=float(b[-1]), maxScore=mx)


def mover_counts(w, f, nf):
    # Already sorted by worker. Count a return to the same firm only once.
    key = (w.astype(np.uint64)<<32) | f.astype(np.uint32)
    matches = np.unique(key)
    workers = (matches>>32).astype(np.int32)
    movers = np.bincount(workers) > 1
    by_firm = np.bincount(matches[movers[workers]].astype(np.int32), minlength=nf)
    return int(movers.sum()), by_firm


def coverage(w, f):
    firms = np.unique(f)
    n, _ = mover_counts(w,f,int(f.max())+1)
    return dict(payments=len(w), workers=int(np.count_nonzero(np.bincount(w))),
                firms=len(firms), movers=n)


def sorted_panel(df, sex, start, floor, nf, fold=None):
    active = (df.male.to_numpy() == int(sex == "men")) & (df.year.to_numpy() >= start)
    active &= (df.income.to_numpy() >= floor) & df.age.between(2,9).to_numpy()
    if fold is not None:
        active &= fold[df.worker.to_numpy()]
    chosen = np.flatnonzero(active)
    wi = df.worker.to_numpy()
    # The source stacks one verified worker record per year in calendar order.
    order = chosen[np.argsort(wi[chosen], kind="stable")]
    worker, firm = wi[order], df.firm.to_numpy()[order]
    year = df.year.to_numpy()[order]-start
    require(np.all((worker[1:] != worker[:-1]) | (year[1:] > year[:-1])), "Worker-year duplicates")
    sample = coverage(worker,firm)
    main, _, _, sets = components(worker,firm,np.ones(len(firm),dtype=np.int8),nf)
    rows = order[main[firm]]
    worker = wi[rows]
    first = np.r_[True,worker[1:] != worker[:-1]]
    starts = np.flatnonzero(first)
    w = np.cumsum(first,dtype=np.int32)-1
    f = df.firm.to_numpy()[rows]
    age = df.age.to_numpy()[rows]-2
    ed = df.school.to_numpy()[rows[starts]]
    # Up to secondary, technical/university, or unreported/special.
    school = ed[w]
    y = np.log(df.income.to_numpy()[rows])
    movers, links = mover_counts(w,f,nf)
    network = dict(payments=len(rows), workers=len(starts), firms=int(main.sum()),
                   movers=movers, components=sets)
    require((links[main]>0).all(), "No mobile workers")
    return dict(eligible=sample, network=network, w=w, f=f, links=links, y=y, age=age, school=school,
                year=df.year.to_numpy()[rows]-start, main=main)


def evaluate(d, keep, equal):
    mask = keep[d["f"]]
    w, f, y = (d[k][mask] for k in ("w","f","y"))
    profile = coverage(w, f)
    weights = 1./np.bincount(w)[w] if equal else np.ones(len(y))
    share = np.bincount(f, weights=weights, minlength=len(keep))[keep]/weights.sum()
    require(abs(share.sum()-1)<1e-10 and share.min()>0, "Support mismatch")
    profile["meanLog"] = float(np.average(y,weights=weights))
    return profile,share


def contrast(panels, sector, threshold, equal, details=False):
    keep = np.minimum(*(panels[s]["links"] for s in SEX)) >= threshold
    out = dict(minimum=threshold, firms=int(keep.sum()))
    share, psi = {}, {}
    for sex, d in panels.items():
        out[sex],share[sex] = evaluate(d,keep,equal)
        psi[sex] = d["psi"][keep]
        require(out[sex]["firms"] == out["firms"], "Unequal support")
    m, f = psi["men"], psi["women"]
    pm, pf = share["men"], share["women"]
    gap = out["men"]["meanLog"] - out["women"]["meanLog"]
    sm, sf = float((pm-pf)@m), float((pm-pf)@f)
    sort = (sm+sf)/2
    out.update(gap=gap, maleSchedule=sm, femaleSchedule=sf, sorting=sort, remainder=gap-sort)
    # A stress test only. Neither of these reference groups identifies zero rent.
    if details:
        anchors = {}
        hotel = sector[keep] == 9
        for name, group in [("all",np.ones(len(m),bool)),("hotels",hotel)]:
            require(group.sum() >= 30, "Thin reference group")
            weights = pm*out["men"]["payments"] + pf*out["women"]["payments"]
            x,y = (q-np.average(q[group],weights=weights[group]) for q in (m,f))
            gross = float(pm@x-pf@y)
            within = float(.5*(pm+pf)@(x-y))
            require(abs(gross-sort-within)<1e-10 and abs((pm-pf)@x-sm)<1e-10
                    and abs((pm-pf)@y-sf)<1e-10, "Normalization identity")
            anchors[name] = dict(firms=int(group.sum()), conditionalGross=gross, conditionalWithin=within)
        # Equal-firm bins, with the same sample and weights on each axis.
        x, y = m-m.mean(), f-f.mean()
        bins = [dict(firms=len(idx), men=float(x[idx].mean()), women=float(y[idx].mean()))
                for idx in np.array_split(np.argsort(x),10)]
        require(min(b["firms"] for b in bins) >= 30, "Thin plot bin")
        out.update(bins=bins, anchors=anchors)
    return out


def split_check(df, exe, full, nf):
    """Out-of-fold sorting. Use the same common firms and weights in the control."""
    seed = 24122026
    half = np.random.default_rng(seed).random(int(df.worker.max())+1)<.5
    keep = np.minimum(*(full[s]["links"] for s in SEX)) >= 5
    halves = []
    for fold in (half,~half):
        samples = {}
        for sex in SEX:
            d = sorted_panel(df,sex,2020,0,nf,fold)
            firm = np.cumsum(d["main"],dtype=np.int32)[d["f"]]-1
            psi, _ = fit(exe,d["w"],firm,d["year"],d["age"],d["school"],d["y"],False)
            scores = np.zeros(nf)
            scores[d["main"]] = psi
            keep &= d["main"]
            samples[sex] = (scores,np.bincount(d["f"],minlength=nf))
        halves.append(samples)
    crossfit, pooled = [], []
    for test, train in (halves,halves[::-1]):
        shares = [test[s][1][keep]/test[s][1][keep].sum() for s in SEX]
        delta = shares[0]-shares[1]
        crossfit.append(float(np.mean([delta@train[s][0][keep] for s in SEX])))
        pooled.append(float(np.mean([delta@full[s]["psi"][keep] for s in SEX])))
    require(int(keep.sum())>30, "Common split support")
    return dict(seed=seed, firms=int(keep.sum()), pooled=float(np.mean(pooled)),
                crossfit=float(np.mean(crossfit)), folds=crossfit)


def run(df, exe):
    nf = int(df.firm.max()+1)
    sector = np.zeros(nf,dtype=np.int8)
    sector[df.firm.to_numpy()] = df.sector.to_numpy()
    raw = {k:coverage(df.worker.to_numpy()[df.male.to_numpy()==int(k=="men")],
                      df.firm.to_numpy()[df.male.to_numpy()==int(k=="men")]) for k in SEX}
    counts = dict(excluded=int(sum(a+b for a,b in df.attrs["exclusions"].values())),
                  conflicts=int(sum(b for _,b in df.attrs["exclusions"].values())))
    # Conservative consistency diagnostic for possible birth year across age bands.
    years, workers = df.year.to_numpy(), df.worker.to_numpy()
    lo = np.array([0,0,20,25,30,35,40,45,50,60,65])
    hi = np.array([120,19,24,29,34,39,44,49,59,64,120])
    age = df.age.to_numpy()
    lower = np.zeros(int(workers.max())+1, dtype=np.int16)
    upper = np.full(len(lower),9999,dtype=np.int16)
    np.maximum.at(lower,workers,years-hi[age]-1)
    np.minimum.at(upper,workers,years-lo[age])
    counts["inconsistentAge"] = int((lower>upper).sum())
    counts["workerCodes"] = len(lower)
    require(counts["conflicts"] == 0, "Revisar discrepancias de sexo")
    results, fits = {}, {}
    for key, start, floor in [("main",2020,0),("recent",2022,0),("floor",2020,600)]:
        panels = {}
        for sex in SEX:
            d = panels[sex] = sorted_panel(df,sex,start,floor,nf)
            print(key,sex,d["network"],flush=True)
        for equal in ([False,True] if key=="main" else [False]):
            variant = "person" if equal else key
            audit = {}
            for sex,d in panels.items():
                firm = np.cumsum(d["main"],dtype=np.int32)[d["f"]]-1
                psi, check = fit(exe,d["w"],firm,d["year"],d["age"],d["school"],d["y"],equal)
                d["psi"] = np.zeros(nf)
                d["psi"][d["main"]] = psi
                audit[sex] = dict(eligible=d["eligible"], network=d["network"], **check)
                print(variant,sex,check,flush=True)
            fits[variant] = audit
            results[variant] = contrast(panels,sector,5,equal,variant=="main")
            if variant == "main":
                for level in [1,10]:
                    results["min"+str(level)] = contrast(panels,sector,level,False)
                split = split_check(df,exe,panels,nf)
                print("Split",split,flush=True)
    return dict(raw=raw, exclusions=counts, fits=fits, results=results, split=split)
