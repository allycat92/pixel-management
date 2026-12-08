#!/usr/bin/env python3
"""D30: label missing D60 slots by the observed subsequent assignment, not hypothetical recruits."""
import argparse
from collections import Counter, defaultdict
import json
from pathlib import Path
from statistics import median

def read_row(folder, arm, seed):
    return json.loads((folder/arm/f"{seed}.json").read_text())

def status_at(s, key):
    cs = s["states"][key]
    if any(m["key"] == key and m["company"] is None for m in s["captains"]):
        return "unassigned"
    if cs["status"] == "pursuing":
        return "trial"
    if cs["status"] == "lost" and cs["blockedBy"] and cs.get("why") and "동시 영입 불가" in cs["why"]:
        return "fork"
    if cs["status"] == "joined":
        return "unassigned"
    return "pre"

def first_event(row,key,predicate):
    return next((p["day"] for p in row["timeline"].get(key,[]) if predicate(p)),None)

def measure(arm, raw, reference, last=48):
    ref={r["seed"]:r for r in map(json.loads,(reference/f"{arm}.jsonl").read_text().splitlines())}
    assert sorted(ref)==list(range(1,49))
    assert 1 <= last <= 48
    rows=[];counts=Counter();plan_counts=defaultdict(set);why=Counter();stages=Counter()
    reserves=[];prior_fork=[];living=[];late_other=[]
    for seed in range(1,last+1):
        r=read_row(raw,arm,seed);s=r["snapshot"]; base=ref[seed]
        assert s["gold"]==base["gold"]["60"] and (r["firstFilled"] or 0)==base["full4"], (arm,seed)
        before={c["cap"] for c in s["companies"] if c["cap"]}
        after={c["cap"] for c in r["post60"]["companies"] if c["cap"]}
        if base["full4"] and base["full4"]<=60:
            continue
        prior=[x for x in r["forkEvents"] if x["day"]<=60 and x["pursuing"]]
        if prior:prior_fork.append([seed,prior])
        demand=max(0,4-len(before))
        living.append(len(s["captains"]))
        if not demand:
            late_other.append(seed)
            continue
        # Existing living reserves are an assignable real person, not a promise of future hiring.
        for m in s["captains"]:
            if m["company"] is not None: continue
            empty=[c for c in s["companies"] if not c["cap"]]
            reserves.append({"seed":seed,"key":m["key"],"status":m["status"],"injury":m["injury"],
              "empty":len(empty),"open":sum(not c["busy"] for c in empty),"assignedByEnd":m["key"] in after})
        future=r["emptyResolved"]
        assert future,(arm,seed,"did not reach four captains in trace")
        additions=[x for x in future["captured"] if x["key"] not in before]
        assert len(additions)>=demand,(arm,seed,before,future)
        earliest=lambda key:next((x["day"] for x in r["assignmentEvents"] if x["key"]==key and x["day"]>=60 and x["to"] is not None),999)
        ordered=sorted(additions,key=lambda x:(earliest(x["key"]),x["co"],x["key"]))
        found=[];kind={}
        for x in ordered[:demand]:
            key=x["key"];c=s["states"][key];b=status_at(s,key)
            counts[b]+=1;plan_counts[b].add(seed);kind[b]=kind.get(b,0)+1
            if b=="pre":
                if c["status"]=="locked":
                    why["rank_phase"]+=1
                elif c["ready"] is not None and c["found"] is None:
                    why["rumour_unfound"]+=1
                elif c["fail"]:
                    for f in c["fail"]:
                        why[f["key"] or f["type"]]+=1
                else:why[c["status"]]+=1
            if b=="trial":
                if arm=="base":
                    stage=c["stage"]; assert stage or c["hold"]
                    stages[("held" if c["hold"] else "final" if stage["last"] else "first",
                       bool(stage and stage["relaxed"]))]+=1
                    if c["failStages"]:stages[("past final losses",c["failStages"])]+=1
                else:
                    story=c["story"] or {}
                    states="away" if story.get("away") else "posted" if story.get("posted") else "province_locked" if not story.get("open") else "not_posted"
                    stages[(str(c["ch"]+1),states)]+=1
            opened=next((ev["open"] for ev in r["timeline"].get(key, []) if ev["open"] is not None), None)
            pursued=first_event(r,key,lambda ev:ev["status"]=="pursuing")
            joined=first_event(r,key,lambda ev:ev["status"]=="joined")
            steps=sorted({(v["day"],v["ch"]+1) for v in r["timeline"].get(key,[]) if v["status"]=="pursuing" and (v["tAt"]==v["day"] or arm=="off")})
            if arm=="off":
                steps=[next((y for y in steps if y[1]==chapter),None) for chapter in sorted({y[1] for y in steps})]
            found.append({"key":key,"name":c["name"],"kind":b,"d60":c,"opened":opened,"pursued":pursued,
              "joined":joined,"assigned":earliest(key),"steps":steps,"d60AssignedEnd":key in after})
        rows.append({"seed":seed,"demand":demand,"named":len(before), "companies":len(s["companies"]),"supply":len(s["captains"]),
          "rank":s["rank"],"gold":s["gold"],"firstFilled":r["firstFilled"],"atFour":future["day"],
          "endDayNamed":len(after),"kind":kind,"attribution":found})
    assert sum(counts.values())==sum(x["demand"] for x in rows)
    return {"counts":counts,"byPlan":{k:len(v) for k,v in plan_counts.items()},
      "why":why,"stages":[[a,b,n] for (a,b),n in stages.items()],
      "reserve":reserves,"priorFork":prior_fork,"lateOther":late_other,"lateRows":rows,"medianLiving":median(living)}

if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("raw",type=Path)
    parser.add_argument("reference",type=Path)
    parser.add_argument("--last",type=int,default=48)
    args=parser.parse_args()
    print(json.dumps({a:measure(a,args.raw,args.reference,args.last) for a in ("base","off")},ensure_ascii=False,indent=2))
