"""Summarize Q72 browser matrix. Example: q72_summary.py fixtures out3 out4 out5."""
import collections
import json
import pathlib
import sys

p = pathlib.Path(sys.argv[1])
meta = {r["id"]: r for r in json.loads((p/"index.json").read_text())}
allrows = {}
for folder in sys.argv[2:]:
    for f in sorted(pathlib.Path(folder).glob("browser-*.jsonl")):
        for line in f.read_text().splitlines():
            a = json.loads(line)
            key = (a["id"], a["width"])
            if key not in allrows or not a.get("error") or allrows[key].get("error"):
                allrows[key] = a

def summarize(m, a):
    if not a:
        return "MISSING", []
    if a.get("error"):
        return "RETRY", [a["error"].splitlines()[0]]
    issues = [s for s in a["findings"] if s not in ("text", "order")]
    s = a["screen"]
    end = s.get("ending")
    view = m.get("view")
    expected = m.get("result")
    got = a["realOrder"]
    want = a["expectedOrder"]
    if view:
        if not end or any(end.get(k) != expected.get(k) for k in ("key", "f", "tier", "cause", "cal", "day")):
            issues.append("branch")
        else:
            number = end["vars"].get("n")
            baseline = expected["vars"].get("n")
            lines = [l.replace(f"영지 {baseline}곳", f"영지 {number}곳") for l in view["lines"]]
            scr = a["a"]
            if scr["title"] != f'「{view["title"]}」' or scr["banner"] != view["banner"] or any(l not in scr["paras"] for l in lines):
                issues.append("text")
        if not got or got[-1] != "ending" or s["pending"]:
            issues.append("end not last")
    if "order" in a["findings"]:
        original_results = [r for r in want if r not in ("dialog","news","notice","ending","win","bankrupt","empty")]
        observed_results = [r for r in got if r not in ("dialog","news","notice","ending","win","bankrupt","empty")]
        if original_results != observed_results or (view and got.count("ending") != 1):
            issues.append("mission-report order")
    return ("PASS" if not issues else "CHECK"), issues

counts = collections.Counter()
errors = {}
for id_, m in meta.items():
    labels = []
    for width in (1280, 390):
        a = allrows.get((id_, width))
        result, issues = summarize(m, a)
        counts[(m["key"], width, result)] += 1
        if issues:
            errors[(id_, width)] = issues
        labels.append(result)
    print(f'{id_}\t{m["day"]}\t'+'\t'.join(labels))
print(json.dumps({"cases":len(meta), "statuses":{"/".join(map(str,k)):v for k,v in counts.items()},
                  "issues": {"/".join(map(str,k)):v for k,v in errors.items()}},ensure_ascii=False),file=sys.stderr)
