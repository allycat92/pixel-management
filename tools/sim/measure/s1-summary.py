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

def wage30(r):
    if 'staff' not in r or r['day'] <= 210: return None
    return r['staff']['wage'].get('d181_300', 0) * 30 / (min(r['day'], 301) - 181)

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
    # 구원 날은 큰 재앙이 깨어난 날(세계 난수 흐름 — 짝마다 갈림)에 크게 끌린다: 깨어난 뒤 구원까지 걸린 날이 스태프 힘을 더 곧게 본다
    ('salvation − calamity awake (median d)', lambda r: r['end'][1] - r['calDay'] if r['end'][0] == 'salvation' and r.get('calDay') else None, 'med'),
    ('deaths / game (median)', lambda r: r['deaths'], 'med'),
    ('contracts completed (median)', lambda r: r['completed'], 'med'),
    # (P1.5) 길드 스태프 (rec.staff 가 있는 판만 — base 짝 (c). c0·off·fill 은 '-')
    ('staff hires / game (median)', lambda r: r['scout']['staff']['hires'] if 'staff' in r.get('scout', {}) else None, 'med'),
    ('  staff swaps / game (median)', lambda r: r['scout']['staff']['swap'] if 'staff' in r.get('scout', {}) else None, 'med'),
    ('  staff max at once (median)', lambda r: r['scout']['staff']['maxN'] if 'staff' in r.get('scout', {}) else None, 'med'),
    ('  first staff hire (median day)', lambda r: r['staff']['first'] or None if 'staff' in r else None, 'med'),
    # 그날 살아 있는 판만 (구원으로 먼저 끝난 판은 빼고)
    *[(f'  staff on D{d} (median, games alive)', (lambda d: lambda r: r['staff']['n'].get(d) if 'staff' in r else None)(d), 'med') for d in ('60', '120', '180', '240', '300')],
    ('staff left unpaid / game (sum)', lambda r: r['staff']['left'] if 'staff' in r else None, 'sum'),
    ('  staff left unpaid / game (p90)', lambda r: r['staff']['left'] if 'staff' in r else None, 'p90'),
    ('staff wage D1–60 / game (median)', lambda r: r['staff']['wage'].get('d1_60', 0) if 'staff' in r else None, 'med'),
    ('staff wage D61–120 / game (median)', lambda r: r['staff']['wage'].get('d61_120', 0) if 'staff' in r else None, 'med'),
    ('staff wage D181–300 / game (median)', lambda r: r['staff']['wage'].get('d181_300', 0) if 'staff' in r else None, 'med'),
    # 30일당: D181–300 중 판이 살아 있던 날로 나눈다 (D210 전에 끝난 판은 빼고)
    ('  per 30 days D181–300 (median)', lambda r: wage30(r), 'med'),
    ('staff fee + inspect / game (median)', lambda r: sum(r['staff']['fee'].values()) + sum(r['staff']['inspect'].values()) if 'staff' in r else None, 'med'),
    ('  of which D1–60', lambda r: r['staff']['fee'].get('d1_60', 0) + r['staff']['inspect'].get('d1_60', 0) if 'staff' in r else None, 'med'),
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

# (P1.5) 길드 스태프 (§11 P1.5 · §12): 스태프가 있는 짝 (c) 를 기준 파일 (c0 — 스태프만 끈 base) 과 견준다.
# 「p10 판」 = D180 잔고 아래 10% 판 (가난한 판, 그 전에 끝난 판은 최저 잔고로) — 그 판들의 정산 부족 이탈 수 최댓값 ≤ 2
staff_arms = [(n, a) for n, a in arms[1:] if any('staff' in a[s] for s in seeds)]
if staff_arms:
    print('\nacceptance (§11 P1.5, staff vs ' + base_name + '):')
    for n, a in staff_arms:
        poor = sorted(seeds, key=lambda s: a[s]['gold'].get('180', a[s]['minGold']))[:max(1, round(len(seeds) * 0.1))]
        lp = max(a[s].get('staff', {}).get('left', 0) for s in poor)
        lall = [a[s].get('staff', {}).get('left', 0) for s in seeds]
        g60a, g60b = med(col(a, lambda r: r['gold'].get('60'))), med(col(base, lambda r: r['gold'].get('60')))
        bk = sum(1 for s in seeds if a[s].get('over') == 'bankrupt')
        sv = lambda x, s: x[s]['end'][1] if x[s]['end'][0] == 'salvation' else None
        sa, sb = med([sv(a, s) for s in seeds if sv(a, s)]), med([sv(base, s) for s in seeds if sv(base, s)])
        dd = [sv(a, s) - sv(base, s) for s in seeds if sv(a, s) and sv(base, s)]
        w60 = med([a[s]['staff']['wage'].get('d1_60', 0) for s in seeds if 'staff' in a[s]])
        w300 = med([wage30(a[s]) for s in seeds if wage30(a[s]) is not None])
        print(f"  {n}: bankruptcies {bk} ({'PASS' if bk == 0 else 'FAIL'}) · staff left unpaid in p10 games (D180 gold, {len(poor)} games: {poor}) max {lp} (line ≤ 2: {'PASS' if lp <= 2 else 'FAIL'}), all games sum {sum(lall)} / max {max(lall)} · "
              f"D60 gold median {g60a:,.0f} vs {g60b:,.0f} = {100 * (g60a / g60b - 1):+.1f}% (line ±15%: {'PASS' if abs(g60a / g60b - 1) <= 0.15 else 'FAIL'})")
        gap = lambda x, s: x[s]['end'][1] - x[s]['calDay'] if x[s]['end'][0] == 'salvation' and x[s].get('calDay') else None
        ga, gb = med([gap(a, s) for s in seeds if gap(a, s) is not None]), med([gap(base, s) for s in seeds if gap(base, s) is not None])
        print(f"     salvation median {fmt(sa)} vs {fmt(sb)} ({(sa - sb) if sa and sb else 0:+.0f} d; per-seed diff median {fmt(med(dd)) if dd else '-'}, n={len(dd)}; §12 line ±5 — record; "
              f"calamity awake → salvation median {fmt(ga)} vs {fmt(gb)} d) · "
              f"staff wage D1–60 median {fmt(w60)} (design: bot base ~0) · D181–300 per 30 days median {fmt(w300)} (design: bot base 6.5k, §12 line 5–8k)")
