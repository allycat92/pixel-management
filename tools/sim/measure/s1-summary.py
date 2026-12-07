#!/usr/bin/env python3
# 스카우팅 영입 짝 측정 요약: python3 tools/sim/measure/s1-summary.py OUT/off.jsonl OUT/fill.jsonl [OUT/base.jsonl]
# 첫 파일이 기준 (scout 끔). 같은 시드끼리 짝 (docs/plans/2026-12-07_scouting_recruit.md §4.11·§11 P1 (b): 마지막 채우기 +5일 이내, D60 잔고 ±15%, 파산 0)
import json, sys, statistics as st

def load(p):
    rows = [json.loads(l) for l in open(p) if l.strip()]
    return {r['seed']: r for r in rows}

def q(a, f):
    a = sorted(a)
    return a[min(len(a) - 1, int(f * len(a)))] if a else None

def med(a):
    return st.median(a) if a else None

def fmt(x, d=0):
    if x is None: return '-'
    if isinstance(x, float) and d: return f'{x:.{d}f}'
    return f'{round(x):,}' if isinstance(x, (int, float)) else str(x)

files = sys.argv[1:]
arms = [(p.rsplit('/', 1)[-1].replace('.jsonl', ''), load(p)) for p in files]
base_name, base = arms[0]
seeds = sorted(set.intersection(*[set(a.keys()) for _, a in arms]))
print(f'seeds {seeds[0]}–{seeds[-1]} (n={len(seeds)}), paired on the same seeds; reference = {base_name}')

def col(a, f):
    return [f(a[s]) for s in seeds if f(a[s]) is not None]

ROWS = [
    ('scoutRule', lambda r: r.get('scoutRule', 0), 'sum'),
    ('bankruptcies', lambda r: 1 if r.get('over') == 'bankrupt' else 0, 'sum'),
    ('empty guild (game over)', lambda r: 1 if r.get('over') == 'empty' else 0, 'sum'),
    ('last fill day (median)', lambda r: r['lastFill'], 'med'),
    ('last fill day (p90)', lambda r: r['lastFill'], 'p90'),
    ('4 companies full (median day)', lambda r: r['full4'] or None, 'med'),
    ('5 companies full (median day)', lambda r: r['full5'] or None, 'med'),
    ('D30 gold (median)', lambda r: r['gold'].get('30'), 'med'),
    ('D60 gold (median)', lambda r: r['gold'].get('60'), 'med'),
    ('D60 gold (p10)', lambda r: r['gold'].get('60'), 'p10'),
    ('D120 gold (median)', lambda r: r['gold'].get('120'), 'med'),
    ('D180 gold (median)', lambda r: r['gold'].get('180'), 'med'),
    ('D300 gold (median)', lambda r: r['gold'].get('300'), 'med'),
    ('min gold (median)', lambda r: r['minGold'], 'med'),
    ('recruit spend / game (median)', lambda r: r['recruitGold'], 'med'),
    ('  hire price / game', lambda r: r['scout']['hireGold'] if 'scout' in r else r['unit']['gold'], 'med'),
    ('  re-search + scout fee / game', lambda r: r['scout']['fee'] if 'scout' in r else 0, 'med'),
    ('  inspect / game', lambda r: r['scout']['inspect'] if 'scout' in r else 0, 'med'),
    ('applicants hired / game (median)', lambda r: r['hired'], 'med'),
    ('  fill hires (of which veterans)', lambda r: (r['scout']['n']['fill'], r['scout']['n']['fillVet']) if 'scout' in r else (r['unit']['n'], r['unit']['vet']), 'pair'),
    ('  swaps / game', lambda r: r['scout']['swap'] if 'scout' in r else 0, 'med'),
    ('fill stalls: no affordable / no applicant (days, sum)', lambda r: (r['scout']['n'].get('poor', 0), r['scout']['n'].get('empty', 0)) if 'scout' in r else None, 'sum2'),
    ('re-search uses / game', lambda r: r['scout']['n']['refresh'] if 'scout' in r else 0, 'med'),
    ('veteran scouts sent / game', lambda r: r['scout']['n']['send'] if 'scout' in r else 0, 'med'),
    ('inspections / game', lambda r: r['scout']['n']['inspect'] if 'scout' in r else 0, 'med'),
    ('veteran applicants expired / game', lambda r: r['scout']['expired'] if 'scout' in r else 0, 'med'),
    ('special / elite hires (gold)', lambda r: r['special']['gold'], 'med'),
    ('calamity awakened (median day)', lambda r: r.get('calDay') or None, 'med'),
    ('salvation day (median)', lambda r: r['end'][1] if r['end'][0] == 'salvation' else None, 'med'),
    ('deaths / game (median)', lambda r: r['deaths'], 'med'),
    ('contracts completed (median)', lambda r: r['completed'], 'med'),
]

def agg(vals, how):
    if how == 'sum': return sum(vals)
    if how == 'med': return med(vals)
    if how == 'p90': return q(vals, 0.9)
    if how == 'p10': return q(vals, 0.1)
    if how == 'sum2': return f"{sum(v[0] for v in vals)} / {sum(v[1] for v in vals)}" if vals else None
    if how == 'pair': return f"{fmt(med([v[0] for v in vals]))} ({fmt(med([v[1] for v in vals]))})"

w = max(len(r[0]) for r in ROWS)
print(f"{'':<{w}}  " + '  '.join(f'{n:>12}' for n, _ in arms))
for name, f, how in ROWS:
    cells = []
    for _, a in arms:
        try: v = agg(col(a, f), how)
        except (KeyError, TypeError): v = None
        cells.append(v if isinstance(v, str) else fmt(v, 1 if isinstance(v, float) and abs(v) < 100 and v != int(v) else 0))
    print(f'{name:<{w}}  ' + '  '.join(f'{c:>12}' for c in cells))

print('\nacceptance (§11 P1 (b), paired with ' + base_name + '):')
for n, a in arms[1:]:
    lf = med(col(a, lambda r: r['lastFill'])) - med(col(base, lambda r: r['lastFill']))
    d = [a[s]['lastFill'] - base[s]['lastFill'] for s in seeds]
    g60a, g60b = med(col(a, lambda r: r['gold'].get('60'))), med(col(base, lambda r: r['gold'].get('60')))
    bk = sum(1 for s in seeds if a[s].get('over') == 'bankrupt')
    print(f"  {n}: last fill median {lf:+.1f} d (line ≤ +5: {'PASS' if lf <= 5 else 'FAIL'}) · per-seed diff median {med(d):+.1f}, max {max(d):+d} · "
          f"D60 gold median {g60a:,.0f} vs {g60b:,.0f} = {100 * (g60a / g60b - 1):+.1f}% (line ±15%: {'PASS' if abs(g60a / g60b - 1) <= 0.15 else 'FAIL'}) · "
          f"bankruptcies {bk} ({'PASS' if bk == 0 else 'FAIL'})")
