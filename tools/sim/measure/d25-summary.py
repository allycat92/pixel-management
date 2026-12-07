#!/usr/bin/env python3
"""D25 paired outcomes, seed bootstrap, and counts from bot campaign rows."""
import collections as C
import json
import math
from pathlib import Path
import random
import statistics as S
import sys

M = ('battle', 'roll')
A = ('U0', 'U1', 'U2', 'U2c', 'U2h')
LIMIT = 400

def p(v, q):
    i = (len(v) - 1) * q
    n = math.floor(i)
    return round(v[n] + (v[min(n + 1, len(v) - 1)] - v[n]) * (i - n), 3)

def dist(xs):
    v = sorted(x for x in xs if x is not None)
    return [len(v), p(v, .1), p(v, .5), p(v, .9)] if v else [0, None, None, None]

def ci(xs):
    v = [x for x in xs if x is not None]
    if not v:
        return [0, None, None, None]
    rng = random.Random(250612)
    a = sorted(S.mean(rng.choices(v, k=len(v))) for _ in range(2000))
    return [len(v), round(S.mean(v), 3), p(a, .025), p(a, .975)]

def end(x):
    return (x['ending'] or {}).get('key') or x['over'] or 'ongoing'

def salvation(x):
    return x['ending']['day'] if end(x) == 'salvation' else None

def selection(x, k):
    return x.get(k, [])

def count_traits(x):
    ct = [x.get(t) for t in ('trait', 'trait2', 'trait3')]
    return [k for k in ct if k and k != 'none']

def bins(p):
    return {'n': len(p), 'grades': C.Counter(z['grade'] for z in p),
            'trait_count': C.Counter(len(count_traits(z)) for z in p),
            'traits': C.Counter(k for z in p for k in count_traits(z)),
            'paid_by_grade': {g: dist(z['cost'] for z in p if z['grade'] == g) for g in 'FEDCBAS'},
            'appraisal_by_grade': {g: dist(z.get('appraisal') for z in p if z['grade'] == g) for g in 'FEDCBAS'}}

groups = C.defaultdict(dict)
for path in Path(sys.argv[1]).glob('*.json'):
    r = json.loads(path.read_text())
    mode, arm, seed = r['mode'], r['arm'], r['seed']
    assert mode in M and arm in A and seed not in groups[mode, arm]
    assert r['days'] == LIMIT and path.stem == f'{mode}-{arm}-{seed}'
    groups[mode, arm][seed] = r
if '--complete' in sys.argv:
    assert all(set(groups[m, a]) == set(range(1, 49)) for m in M for a in A)

metrics = {
    'rankA_both': lambda x: x['rank'].get('A'),
    'rankS_both': lambda x: x['rank'].get('S'),
    'T3b_both': lambda x: x['t3b'],
    'salv_both': salvation,
    'salv_limit': lambda x: salvation(x) or LIMIT,
    'salv_pp': lambda x: 100 * (end(x) == 'salvation'),
    'bankrupt_pp': lambda x: 100 * (end(x) == 'bankrupt'),
    'gold90_both': lambda x: x['gold'].get('90'),
    'gold200_both': lambda x: x['gold'].get('200'),
    'wage90_both': lambda x: x['wage'].get('90'),
    'wage200_both': lambda x: x['wage'].get('200'),
    'hire_total': lambda x: x['hire']['total'],
    'hire_ordinary': lambda x: x['hire']['ordinaryCost'],
    'inj': lambda x: x['inj'], 'dead': lambda x: x['dead'],
}
res = {}
for m in M:
    mode = res[m] = {}
    for a in A:
        cells = groups[m, a]
        if not cells:
            continue
        rows = list(cells.values())
        mode[a] = {'n': len(rows), 'ending': C.Counter(map(end, rows)), **{k: dist(f(x) for x in rows) for k, f in metrics.items()},
                   'nature': {k: bins([z for x in rows for z in selection(x, k)]) for k in ('starter','recruitBtn','offer','hired')}}
    contrasts = mode['paired'] = {}
    for a, b in [('U2','U0'),('U2','U1'),('U2c','U0'),('U2','U2c'),('U2h','U2')]:
        xs, ys = groups[m, a], groups[m, b]
        if not xs or not ys:
            continue
        by = {k: [(f(xs[i]), f(ys[i])) for i in sorted(xs.keys() & ys.keys())] for k, f in metrics.items()}
        contrasts[f'{a}-{b}'] = {k: ci(x-y for x,y in pairs if x is not None and y is not None) for k,pairs in by.items()}
print(json.dumps(res, ensure_ascii=False, indent=2))
