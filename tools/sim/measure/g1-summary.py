#!/usr/bin/env python3
# 금화 장부 1차 요약: g1-summary.py <g1-run 결과 .jsonl>
# 잔고 분포(D60/120/180/250/300), 30일 창별 출처·소모처 (판당 평균, 그 창에 살아 있던 판만), 소모처 합계, 시설·용병단 포화 날,
# 남는 금화 지표 (잔고 ÷ 가장 싼 살 것, 잔고 ÷ 30일 지출), 살 것이 없는 날의 몫, 봇이 쓰지 않는 소모처의 남은 그릇
import json, sys, statistics as st
from collections import defaultdict
rows = [json.loads(l) for l in open(sys.argv[1]) if l.strip()]
DAYS = [60, 120, 180, 250, 300]
def q(a, p):
    a = sorted(a); return a[min(len(a) - 1, int(len(a) * p))] if a else None
def med(a): return round(st.median(a), 1) if a else None
def k(v): return '-' if v is None else f"{v/1000:.1f}k" if abs(v) >= 1000 else f"{v:.0f}"
res = rows[0]['res']
print(f"== {sys.argv[1]}  n={len(rows)} res={res} rule={rows[0]['rule']}")
bad = [r['seed'] for r in rows if r['sumErr'] or r.get('probeErr') or r['unk']]
print(f"장부 검산: 합계 오차·측정 중 금화 변화·미분류 있는 판 {bad or '없음'}")
ends = defaultdict(list)
for r in rows: ends[r['end'][0]].append(r['end'][1])
print("엔딩:", {kk: (len(v), med(v)) for kk, v in ends.items()})

# 1. 잔고
print("\n[1] 잔고 (그날 살아 있는 판만)")
print("  day   n    p10    med    p90   주지출med  30일지출 대비 잔고 med")
for d in DAYS:
    g = [x[1] for r in rows for x in r['days'] if x[0] == d]
    pay = [x[2] for r in rows for x in r['days'] if x[0] == d]
    rat = [x[1] / (x[2] * 30 / 7) for r in rows for x in r['days'] if x[0] == d and x[2] > 0]
    print(f"  D{d:<4}{len(g):>3} {k(q(g,.1)):>6} {k(med(g)):>6} {k(q(g,.9)):>6} {k(med(pay)):>8} {med(rat):>10}")

# 2. 창별 출처·소모처
GROUPS = [
    ('일반의뢰', lambda c: c == 'reward.normal'), ('결전', lambda c: c == 'reward.campaign'),
    ('특별(이야기·보스·최종)', lambda c: c.startswith('reward.') and c not in ('reward.normal', 'reward.campaign')),
    ('패배보수', lambda c: c.startswith('lossPay.')), ('기타수입', lambda c: c in ('eventGift', 'tiebreak', 'storyChoice', 'captainJoin', 'sell')),
    ('주급', lambda c: c in ('wage', 'backPay')), ('외부단', lambda c: c in ('upkeep', 'extSign', 'extRenew')),
    ('시설', lambda c: c.startswith('facility.')), ('창설', lambda c: c == 'company'),
    ('영입', lambda c: c in ('hireSpecial', 'hireUnit', 'hireVet', 'scoutHire')), ('스카우트', lambda c: c in ('scoutInfo', 'scoutSend')),
    ('스태프', lambda c: c in ('staffHire', 'staffInfo', 'staffWage')), ('승급', lambda c: c in ('promote', 'master')),
    ('장비개선', lambda c: c == 'shopUp'), ('장비여분', lambda c: c == 'shopSpare'),
    ('기타지출', lambda c: c in ('feast', 'herb', 'theft', 'eventFine', 'refine', 'sponsor', 'branch')),
]
def grp(c):
    for name, f in GROUPS:
        if f(c): return name
    return '?' + c
nw = max(len(r['win']) for r in rows)
print("\n[2] 30일 창별 금화 흐름 (판당 평균, 그 창을 연 판만 — 마지막 창은 판이 끝난 날까지)")
names = [g[0] for g in GROUPS]
print("  창       n " + " ".join(f"{n[:6]:>7}" for n in names) + "     순")
for w in range(nw):
    alive = [r for r in rows if len(r['win']) > w]
    agg = defaultdict(float)
    for r in alive:
        for c, v in r['win'][w].items(): agg[grp(c)] += v
    n = len(alive)
    net = sum(agg.values()) / n
    print(f"  {w*30+1:>3}-{w*30+30:<3} {n:>3} " + " ".join(f"{k(agg[nm]/n):>7}" for nm in names) + f" {k(net):>7}")

# 3. 소모처 합계 (판 전체)
print("\n[3] 판 전체 합계 (판당 중앙값 · 전체 몫)")
tot = defaultdict(list)
for r in rows:
    g = defaultdict(float)
    for c, v in r['tot'].items(): g[grp(c)] += v
    for nm in names: tot[nm].append(g.get(nm, 0))
inc = sum(sum(v for v in tot[nm] if v > 0) for nm in names[:5]); spd = -sum(sum(v for v in tot[nm] if v < 0) for nm in names[5:])
for nm in names:
    s = sum(tot[nm]); base = inc if nm in names[:5] else spd
    print(f"  {nm:<16} med {k(med(tot[nm])):>7}  몫 {100*abs(s)/base:5.1f}%")
detail = defaultdict(list)
for r in rows:
    for c, v in r['tot'].items(): detail[c].append(v)
print("  세부(판당 평균): " + ", ".join(f"{c} {k(sum(v)/len(rows))}" for c, v in sorted(detail.items(), key=lambda kv: sum(kv[1]))))

# 4. 포화
print("\n[4] 포화 날 (중앙값, 닿은 판 수)")
fac = defaultdict(list)
for r in rows:
    for kk, d in r['sat']['fac'].items(): fac[kk].append(d)
for kk, v in fac.items(): print(f"  시설 {kk:<10} 최대 D{med(v)} ({len(v)}/{len(rows)})")
fa = [r['sat']['facAll'] for r in rows if r['sat'].get('facAll')]; cm = [r['sat']['coMax'] for r in rows if r['sat'].get('coMax')]
print(f"  시설 7종 모두 최대 D{med(fa)} p10 D{q(fa,.1)} p90 D{q(fa,.9)} ({len(fa)}/{len(rows)})")
print(f"  직속 용병단 최대(병영 최대 + 창설 끝) D{med(cm)} ({len(cm)}/{len(rows)})")
fac_total = [-sum(v for c, v in r['tot'].items() if c.startswith('facility.')) for r in rows]
print(f"  시설 전부에 쓴 돈 판당 {k(med(fac_total))} (한 번 쓰면 끝)")

# 5. 남는 금화 지표 + 6. 살 것이 없는 날
print("\n[5] 남는 금화 지표 (그날 봇이 움직이기 전)")
print("  day   n  잔고/가장싼살것(med p90)  잔고/살것전부(med)  잔고/30일지출(med p90)  살것없음  잔고>=살것전부")
for d in DAYS:
    xs = [x for r in rows for x in r['days'] if x[0] == d]
    if not xs: continue
    a = [x[1] / x[3] for x in xs if x[3]]; b = [x[1] / x[4] for x in xs if x[4]]; c = [x[1] / (x[2] * 30 / 7) for x in xs if x[2]]
    none = sum(1 for x in xs if x[3] is None); allc = sum(1 for x in xs if x[4] <= x[1])
    print(f"  D{d:<4}{len(xs):>3}  {med(a)!s:>9} {q(a,.9) and round(q(a,.9),1)!s:>8}  {med(b)!s:>12}  {med(c)!s:>12} {q(c,.9) and round(q(c,.9),1)!s:>8}  {none:>3}/{len(xs):<3} {allc:>3}/{len(xs)}")
print("\n[6] 30일 창별: 살 것이 없는 날 · 살 것 전부를 사고도 남는 날 · 살 것 종류가 장비뿐인 날 (판-날 몫)")
print("  창       판-날   없음  전부살수있음  장비·승급만  종류별 있는 날 몫 (fac co hire crew promo master gear scout staff)")
KS = ['fac', 'co', 'hire', 'crew', 'promo', 'master', 'gear', 'scout', 'staff']
for w in range(nw):
    xs = [x for r in rows for x in r['days'] if w * 30 < x[0] <= w * 30 + 30]
    if not xs: continue
    n = len(xs); none = sum(1 for x in xs if x[3] is None); allc = sum(1 for x in xs if x[4] <= x[1])
    only = sum(1 for x in xs if x[5] and set(x[5].split(',')) <= {'gear', 'promo', 'master'})
    kc = [sum(1 for x in xs if kk in x[5].split(',')) for kk in KS]
    print(f"  {w*30+1:>3}-{w*30+30:<3} {n:>5} {100*none/n:5.0f}% {100*allc/n:8.0f}% {100*only/n:10.0f}%   " + " ".join(f"{100*c/n:4.0f}" for c in kc))

# 7. 봇이 쓰지 않는 소모처
print("\n[7] 봇이 쓰지 않는 소모처의 남은 그릇 (30일마다, 중앙값)")
print("  day   n   잔고  단련(착용)  단련(창고포함)  지부(곳·값)  후원 우세(가짓수·최소값)  창고 장비 수")
for d in [60, 120, 180, 240, 300]:
    ss = [s for r in rows for s in r['samples'] if s['d'] == d]
    if not ss: continue
    sp = [s['sponsorMin'] for s in ss if s.get('sponsorMin')]
    print(f"  D{d:<4}{len(ss):>3} {k(med([s['g'] for s in ss])):>6} {k(med([s['refineWorn'] for s in ss])):>9} {k(med([s['refineAll'] for s in ss])):>12}"
          f"   {med([s['branchN'] for s in ss])}·{k(med([s['branchLeft'] for s in ss]))}   {med([s.get('sponsorN', 0) for s in ss])}·{k(med(sp))}  {med([s['invN'] for s in ss])}")

# 8. 봇의 버릇을 뺀 잔고: 창고에 쌓일 뿐인 장비(shopSpare)를 사지 않았다면 (그날까지의 창 합, 30일 경계)
print("\n[8] 여분 장비를 사지 않았다면의 잔고 (= 잔고 + 그날까지 shopSpare 누계, 그날 살아 있는 판만) · 판 끝 잔고")
print("  day   n   잔고med  여분누계med  더한잔고 p10/med/p90")
for d in [120, 180, 240, 300]:
    a, b, c = [], [], []
    for r in rows:
        x = next((x for x in r['days'] if x[0] == d), None)
        if not x: continue
        sp = -sum(w.get('shopSpare', 0) for w in r['win'][:d // 30])
        a.append(x[1]); b.append(sp); c.append(x[1] + sp)
    if a: print(f"  D{d:<4}{len(a):>3} {k(med(a)):>8} {k(med(b)):>10}   {k(q(c,.1))}/{k(med(c))}/{k(q(c,.9))}")
ge = [r['gEnd'] for r in rows]
print(f"  판 끝(엔딩 날) 잔고 p10 {k(q(ge,.1))} med {k(med(ge))} p90 {k(q(ge,.9))}, 엔딩 날 med D{med([r['end'][1] for r in rows])}")
