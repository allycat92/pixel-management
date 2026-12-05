#!/usr/bin/env python3
# r8-rankcurve.cjs 결과 요약 (총괄 12-05): python3 tools/sim/measure/r8-summary.py 팔.jsonl [...]
# 중앙값: 명성 B·A·S, 실제 B·A·S, A 심사 대기(실제 A − 명성 A), A 체류(실제 S − 실제 A), 주력 레벨 60·100·150·200, 구원 날, 미종료·파산,
# 그리고 B→S 직행(심사 등급 둘을 dwell 20일 안에 연달아 오른 판) 수
import json, statistics, sys

DWELL = 20


def med(v):
    v = [x for x in v if x is not None]
    return statistics.median(v) if v else None


def fmt(x):
    return '-' if x is None else (f'{x:g}' if isinstance(x, (int, float)) else str(x))


print('팔 | n | 명성 B·A·S | 실제 B·A·S | A 대기 | A 체류 | 주력 Lv 60·100·150·200 | 구원(중앙 [최소–최대]) n | 미종료·파산·기타 | 직행(<20일)')
for path in sys.argv[1:]:
    rows = [json.loads(l) for l in open(path) if l.strip()]
    g = lambda d, k: d.get(k)
    rep = [med([g(r['rep'], k) for r in rows]) for k in 'BAS']
    rank = [med([g(r['rank'], k) for r in rows]) for k in 'BAS']
    wait = med([r['rank']['A'] - r['rep']['A'] for r in rows if 'A' in r['rank'] and 'A' in r['rep']])
    stay = med([r['rank']['S'] - r['rank']['A'] for r in rows if 'S' in r['rank'] and 'A' in r['rank']])
    lv = [med([r['lv'].get(str(d)) for r in rows]) for d in (60, 100, 150, 200)]
    sal = [r['end'][1] for r in rows if r['end'][0] == 'salvation']
    none = sum(1 for r in rows if r['end'][0] == 'none')
    bank = sum(1 for r in rows if r['end'][0] == 'bankrupt')
    other = [f"{r['end'][0]}@{r['end'][1]}" for r in rows if r['end'][0] not in ('salvation', 'none', 'bankrupt')]
    # 심사 등급(B·A·S) 사이 간격이 dwell 보다 짧은 판 (B→A 또는 A→S)
    jumps = 0
    for r in rows:
        d = dict((k, day) for day, k in r['ups'])
        if any(a in d and b in d and d[b] - d[a] < DWELL for a, b in (('C', 'B'), ('B', 'A'), ('A', 'S'))):
            jumps += 1
    salm = f"{fmt(med(sal))} [{min(sal) if sal else '-'}–{max(sal) if sal else '-'}] {len(sal)}"
    print(f"{path.split('/')[-1]} | {len(rows)} | {'·'.join(map(fmt, rep))} | {'·'.join(map(fmt, rank))} | {fmt(wait)} | {fmt(stay)} | "
          f"{'·'.join(map(fmt, lv))} | {salm} | {none}·{bank}·{','.join(other) or 0} | {jumps}")
