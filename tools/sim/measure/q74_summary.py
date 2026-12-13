#!/usr/bin/env python3
"""Summarize Q74 browser artifacts with no gameplay or save mutation."""
import json
import re
import sys
from collections import Counter
from pathlib import Path

def rows(root, name):
    file = root / f"{name}.jsonl"
    return [json.loads(s) for s in file.read_text().splitlines() if s] if file.exists() else []

for root in map(Path, sys.argv[1:]):
    days, acts, tasks, dialogs, ui, portraits = (rows(root,n) for n in ("days","actions","long-tasks","dialogs","ui","portraits"))
    applied = Counter(a["action"] for a in acts)
    replays = [a for a in acts if a["action"] == "battle-result-control"]
    full = [a for a in acts if a["action"] == "full-replay"]
    key = lambda x: (x["day"],x["quest"])
    by_key = {key(a):a for a in replays}
    waits = [(d["day"],[k for k,c in d["caps"].items() if c.get("wait") is not None]) for d in days]
    pursuing = [(d["day"],[k for k,c in d["caps"].items() if c["st"]=="pursuing"]) for d in days]
    print(root.name)
    if days:
        last = days[-1]
        print("days",len(days),days[0]["day"],last["day"],"wins/loss",last["wins"],last["loss"],"guild",last["rank"],"gold",last["gold"])
    print("actions",dict(applied),"reports",len(portraits), "faces",sum(len(x["portraits"]) for x in portraits))
    print("replays",len(replays),"20+",sum(x["people"]>=20 for x in replays),"max units",max((x["people"] for x in replays),default=0))
    for r in full:
        meta=by_key.get(key(r),{})
        print("full",r["day"],r["quest"],r["title"],r["people"],"observed/expected hash",r["hash"],meta.get("hash"),
              "battle seconds",round(r["battleSec"],2),"wall ms",round(r["elapsedMs"]),"max long task",max((t["ms"] for t in r["longTasks"]),default=0))
    print("long tasks",len(tasks),"max",max((r["ms"] for r in tasks),default=0),"1s+",[r for r in tasks if r["ms"]>1000])
    print("reloads",[(r["day"],r["ok"]) for r in acts if r["action"]=="save-reload"])
    print("waiting", [(d,k) for d,k in waits if k][:14],"max pursuing",max((len(k) for _,k in pursuing),default=0))
    print("trial/queue dialog days", sorted({x["day"] for x in dialogs if re.search("영입 시험|마지막 시험|차례를 기다",x["text"])}))
    terms=["출격 준비","출격!","출격 피로","파견","길드 등급","세력 평판","길드 평판","외부 용병단","외부 병력","수습","견습"]
    for term in terms:
        seen={(v["label"],v["day"]) for v in ui if term in v["text"] or term in v["hud"] or any(term in (i["t"] or "") for i in v["title"])}
        if seen:
            print(term,len(seen),sorted(seen,key=lambda x:(x[1],x[0]))[:5])
    for log in ("errors","findings","runner-errors","shot-errors"):
        rr=rows(root,log); print(log,len(rr))
        for r in rr[:12]:print(r)
