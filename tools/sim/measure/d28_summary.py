#!/usr/bin/env python3
"""Independent D28 aggregation over s1-scout JSONL. Usage: d28_summary.py ROOT."""
import json
import random
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path
from statistics import mean, median

root = Path(sys.argv[1])
arms = ("off", "fill", "fillr", "base", "rich", "story", "prio0")
data = {}
for arm in arms:
    path = root / ("official" if arm in arms[:5] else arm) / (arm if arm in arms[:5] else "base")
    records = [json.loads(line) for line in path.with_suffix(".jsonl").read_text().splitlines()]
    assert [row["seed"] for row in records] == list(range(1, 49)), path
    assert all(row["res"] == "battle" and row["day"] <= 401 for row in records), path
    data[arm] = records

# Same quantile convention as the official spec's scoring table (zero-based floor).
def pctl(values, frac):
    ordered = sorted(values)
    return ordered[min(len(ordered) - 1, int(frac * len(ordered)))] if ordered else None


def stats(values):
    return [median(values), pctl(values, 0.90), len(values)] if values else None


phase_js = """
const vm = require('vm'), bot = require('./tools/sim/bot.js');
const ctx = vm.createContext({});
bot.makeScript().runInContext(ctx);
console.log(vm.runInContext(
  'JSON.stringify(Object.fromEntries(CAPTAIN_PHASES.flatMap(p => p.list.map(k => [k,p.key]))))', ctx));
"""
phases = json.loads(subprocess.check_output(["node", "-e", phase_js], text=True))
base_gold = [r["gold"].get("60") for r in data["off"]]
base_med = median(x for x in base_gold if x is not None)


def boot(values):
    pairs = list(zip(base_gold, values))
    rng = random.Random(7)
    deltas = []
    for _ in range(2000):
        sample = [pairs[rng.randrange(len(pairs))] for _ in pairs]  # Match the reference bootstrap PRNG.
        off = [a for a, _ in sample if a is not None]
        trial = [b for _, b in sample if b is not None]
        if off and trial:
            deltas.append(median(trial) - median(off))
    return [pctl(deltas, p) for p in (.05, .95)]


def income(row):
    return sum(value for window in row["g1"]["win"][2:4]
               for key, value in window.items() if key.startswith(("reward.", "lossPay.")))


off_income = mean(map(income, data["off"]))
for arm, rows in data.items():
    visits = defaultdict(list)
    if arm == "off":
        for row in rows:
            for key, state in row["g1"]["x"]["capSt"].items():
                if "pursuing" in state and "joined" in state:
                    visits[phases.get(key, "mid1")].append(state["joined"] - state["pursuing"])
    else:
        for row in rows:
            for key, (arrived, joined) in row["scout"]["capEvent"]["phase"].items():
                if joined is not None:
                    visits[phases.get(key, "mid1")].append(joined - arrived)
    gold = [row["gold"].get("60") for row in rows]
    cash = median(x for x in gold if x is not None)
    earn = mean(map(income, rows))
    summary = {
        "visit_to_join": stats([n for group in visits.values() for n in group] if arm == "off"
                               else [n for row in rows for n in row["scout"]["capEvent"]["days"]]),
        "E_C_B_A": [stats(visits[key]) for key in ("early", "mid1", "mid2", "late")],
        "D60": [cash, (cash / base_med - 1) * 100, [x / base_med * 100 for x in boot(gold)]],
        "income_D61_D120": [earn, (earn / off_income - 1) * 100],
        "joins_D120": median(sum(day <= 120 and key not in row["g1"]["x"].get("starter", [])
                                 for day, key, *_ in row["g1"]["x"]["capJoin"]) for row in rows),
        "full4_full5": [median(row[k] or 999 for row in rows) for k in ("full4", "full5")],
        "salvation": stats([row["end"][1] for row in rows if row["end"][0] == "salvation"]),
    }
    if arm not in ("off", "story"):
        events = [row["scout"]["capEvent"] for row in rows]
        tot = lambda key: sum(event[key] for event in events)
        held = [days for event in events for days in event["heldJoin"]]
        summary.update({
            "same_regular": [tot("same"), tot("joined") - len(held)],
            "held_days": dict(Counter(held)),
            "relaxed_win": [tot("rx"), tot("wins")],
            "relaxed_step": [tot("rxStep"), tot("steps")],
            "stuck_unfinished_visits": [tot("stuck"), tot("pursued") - tot("joined"), tot("pursued")],
            "failure_total_down": [tot("fails"), sum(e.get("failD", 0) for e in events)],
            "failure_per_seed": dict(sorted(Counter(e["fails"] for e in events).items())),
        })
    print(arm, json.dumps(summary, ensure_ascii=False))
