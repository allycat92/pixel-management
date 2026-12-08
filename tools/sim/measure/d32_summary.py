#!/usr/bin/env python3
"""Aggregate D32 outputs. Per scenario/day/battle take replicate medians before pooling."""
import argparse, collections as C, json, math, statistics as S
from pathlib import Path

p = argparse.ArgumentParser(description=__doc__)
p.add_argument("folder", type=Path)
p.add_argument("--repetitions", type=int, default=5)
p.add_argument("--partial", action="store_true")
p.add_argument("--subset", nargs="+", metavar="MODE:SEED", help="Require exactly these scenarios instead of the default 16")
args = p.parse_args()
runs = C.defaultdict(list)
for f in args.folder.glob("measure-*.json"):
    d = json.loads(f.read_text())
    runs[d["mode"], d["seed"]].append(d)
if not runs:
    raise SystemExit("no measured scenarios")
if not args.partial:
    need = {tuple(x.split(":")) for x in args.subset} if args.subset else {(m, str(s)) for m in ("off", "scout") for s in range(1, 9)}
    assert {(m,str(s)) for m,s in runs} == need, (set(runs),need)
    assert all({r["rep"] for r in v} == set(range(1, args.repetitions+1)) for v in runs.values())

def median(xs):
    return S.median(xs)

def distribution(xs):
    a = sorted(x for x in xs if x is not None)
    if not a:
        return None
    def q(rate):
        pos = (len(a)-1)*rate
        i = int(pos)
        return round(a[i]+(a[min(i+1,len(a)-1)]-a[i])*(pos-i), 4)
    return dict(n=len(a), p50=q(.5), p90=q(.9), p95=q(.95), p99=q(.99), max=round(a[-1], 4))

def hashes(x):
    return x["digest"], x["reportDigest"]

days = []
battles = []
gather = []
scenarios = []
for (mode, seed), reps in sorted(runs.items()):
    r0 = reps[0]
    policies={r.get("policy","native") for r in reps}
    assert len(policies)==1, (mode,seed,"mixed end policy")
    checks = [f for f in args.folder.glob(f"control-{mode}-{seed}-*.json")]
    controls = [json.loads(c.read_text()) for c in checks]
    assert all(hashes(r) == hashes(r0) for r in reps+controls), (mode,seed,"instrumentation changed the result")
    assert all(c.get("policy","native") in policies for c in controls), (mode,seed,"control policy mismatch")
    assert len(controls) >= 1 or args.partial, (mode,seed,"control missing")
    shapes = [[(r["from"], r["to"], [(f["id"], f["kind"], f["hash"]) for f in r["fights"]]) for r in rep["rows"]] for rep in reps]
    assert all(x == shapes[0] for x in shapes), (mode,seed,"daily replay changed")
    scenarios.append(dict(mode=mode,seed=seed,reps=len(reps),lastDay=r0["lastDay"],over=r0["over"],
                          reports=r0["numReports"],digest=r0["digest"],reportDigest=r0["reportDigest"],
                          controls=len(controls),policy=r0.get("policy","native"),maxBytes=max((r.get("bytes",0) for r in r0["rows"]),default=0),
                          maxUtf16Bytes=max((2*r.get("units16",0) for r in r0["rows"]),default=0),
                          topKeys=r0["topKeys"]))
    for n,reps_day in enumerate(zip(*(r["rows"] for r in reps))):
        r = reps_day[0]
        scope = {k: median(x["scope"].get(k,[0,0])[0] for x in reps_day) for k in set().union(*(x["scope"] for x in reps_day))}
        for key in ("bytes","units16"):
            assert len({x.get(key) for x in reps_day})==1, (mode,seed,r["to"],key)
        meta=dict(mode=mode,seed=seed,day=r["to"],fromDay=r["from"])
        rr=[dict(id=e[0],type=e[1],title=e[2],kind=e[3],
                 ms=median(y["returns"][i][4] for y in reps_day),fights=e[5],raidSpecMs=median(y["returns"][i][6] for y in reps_day),campaign=e[7])
            for i,e in enumerate(r["returns"])]
        bf=[]
        for group in zip(*(x["fights"] for x in reps_day)):
            row=dict(group[0], **meta)
            row["ms"]=median(x["ms"] for x in group)
            bf.append(row)
            battles.append(row)
        for e in rr:
            if e["kind"]=="final" and any(f["kind"]=="raid" and f["id"]==e["id"]for f in bf):
                gather.append(dict(**meta,id=e["id"],raidSpecMs=e["raidSpecMs"],raidHeads=next(sum(f["all"]) for f in bf if f["kind"]=="raid" and f["id"]==e["id"])))
        top=max((sum(f["all"]) for f in bf),default=0)
        elapsed=median(x["ms"] for x in reps_day)
        days.append(dict(**meta,ms=elapsed,scope=scope,bytes=r.get("bytes"),utf16Bytes=2*r["units16"] if r.get("units16") is not None else None,returns=rr,numberFights=len(bf),maxHeads=top,maxGroups=max((sum(f["groups"])for f in bf),default=0),wars=r["after"]["wars"],calamity=r["after"]["calamity"],annih=r["after"]["annih"],reports=r["after"]["reports"],battleMs=sum(f["ms"] for f in bf)))
out = dict(scenarios=scenarios, days=len(days), fightCount=len(battles))
out["byMode"]={m: [dict(span=[lo,hi], daily=distribution(d["ms"] for d in days if d["mode"]==m and lo<=d["fromDay"]<=hi),
                       save=distribution(d["scope"].get("save") for d in days if d["mode"]==m and lo<=d["fromDay"]<=hi))
                  for lo,hi in [(1,400),(1,60),(61,120),(121,240),(241,299),(300,400)]]
              for m in ["off","scout"]}
out["byType"]={k: dict(ms=distribution(x["ms"] for x in battles if x["kind"]==k),
                          ticks=distribution(x["ticks"] for x in battles if x["kind"]==k),
                          heads=distribution(sum(x["all"]) for x in battles if x["kind"]==k),
                          groups=distribution(sum(x["groups"]) for x in battles if x["kind"]==k))
               for k in sorted(set(x["kind"] for x in battles))}
out["bySize"]=[]
for lo,hi in [(1,10),(11,20),(21,30),(31,200)]:
    key={"heads":[lo,hi],"ms":distribution(x["ms"] for x in battles if lo<=sum(x["all"])<=hi),"ticks":distribution(x["ticks"] for x in battles if lo<=sum(x["all"])<=hi)}
    if key["ms"]:out["bySize"].append(key)
out["byGroups"]={n:dict(ms=distribution(x["ms"] for x in battles if sum(x["groups"])==n), ticks=distribution(x["ticks"]for x in battles if sum(x["groups"])==n))for n in sorted(set(sum(x["groups"]) for x in battles))}
out["gather"]={"raidSpecMs":distribution(x["raidSpecMs"] for x in gather),"ticks":0,"heads":distribution(x["raidHeads"]for x in gather)}
out["slow"]=sorted(days,key=lambda d:d["ms"],reverse=True)[:20]
out["daySize"]={m:{str(i):dict(utf8=distribution(d["bytes"] for d in days if d["mode"]==m and d["day"]==i),
                              utf16=distribution(d["utf16Bytes"] for d in days if d["mode"]==m and d["day"]==i))
                     for i in [2,30,60,120,180,240,300,320,340,360,380,400]}
                for m in ["off","scout"]}
out["maxSave"]=max((x for x in days if x["day"]>=300 and x["bytes"] is not None),key=lambda x:x["bytes"],default=None)
out["maxSaveUtf16"]=max((x for x in days if x["day"]>=300 and x["utf16Bytes"] is not None),key=lambda x:x["utf16Bytes"],default=None)
out["returns"]={str(n):distribution(x["ms"] for x in days if len(x["returns"])==n) for n in sorted(set(len(x["returns"]) for x in days))}
print(json.dumps(out,ensure_ascii=False,indent=2))
