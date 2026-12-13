#!/usr/bin/env python3
# 스카우팅 영입 P2 받아들일 선 (docs/plans/2026-12-07_scouting_recruit.md §4.11 + §12): python3 tools/sim/measure/s1-p2.py OUT [arm ...]
# OUT/<arm>.jsonl (s1-run.sh 결과, 금화 장부 rec.g1 이 붙은 판) 을 같은 시드로 짝지어 선마다 PASS / FAIL / 기록 을 적는다.
#   arm 이름: off = (a) 끔 · fill = (b) · fillr = (b) 다시 수소문 변형 · base = (c) · c0 = (c0) 스태프만 끔 · rich = (d) · sec / sec0 = 비서 창설 결속도 짝 (P1.5 메모 ⑤)
#   없는 arm 은 그 줄을 건너뛴다. 30일 창: g1 win[6..9] = D181–210 … D271–300 (판이 끝난 창은 산 날 수로 나눔)
import json, os, sys, statistics as st

#   (§6.4.2 대장 영입 시험) 다른 폴더의 짝은 name=path 로: story=M/base.jsonl (SIM_SCOUT_KNOBS capEvent.mode 'story' — 옛 7일 진단 짝) ·
#   prio0=M/base.jsonl (SIM_CAPTRIAL_PRIO=0 — 봇이 시험 카드를 고르지 않는 무시 짝). §13 새 선은 [대장 영입 시험] 묶음
OUT = sys.argv[1]
ARMS = sys.argv[2:] or ['off', 'fill', 'fillr', 'base', 'c0', 'rich', 'sec', 'sec0']
D = {}
for a in ARMS:
    a, p = a.split('=', 1) if '=' in a else (a, os.path.join(OUT, f'{a}.jsonl'))
    if os.path.exists(p):
        D[a] = {r['seed']: r for r in (json.loads(l) for l in open(p) if l.strip())}
seeds = sorted(set.intersection(*[set(v) for v in D.values()]))
print(f'== {OUT}  arms {list(D)}  seeds {seeds[0]}–{seeds[-1]} (n={len(seeds)}, same seeds)')

def med(a):
    a = [x for x in a if x is not None]
    return st.median(a) if a else None
def q(a, f):
    a = sorted(x for x in a if x is not None)
    return a[min(len(a) - 1, int(f * len(a)))] if a else None
def k(v):
    return '-' if v is None else f'{v / 1000:.1f}k' if abs(v) >= 1000 else f'{v:.1f}' if isinstance(v, float) and v != int(v) else f'{v:.0f}'
def col(a, f):
    return [f(D[a][s]) for s in seeds]
def ok(b): return 'PASS' if b else 'FAIL'
def boot(xa, xb, n=2000):
    """중앙 차 (b − a) 의 부트스트랩 90% 구간 — 시드 짝을 함께 다시 뽑음 (난수 고정 시드)"""
    import random
    rr = random.Random(7); pr = [(x, y) for x, y in zip(xa, xb)]
    out = []
    for _ in range(n):
        smp = [pr[rr.randrange(len(pr))] for _ in pr]
        a = [x for x, _ in smp if x is not None]; b = [y for _, y in smp if y is not None]
        if a and b: out.append(st.median(b) - st.median(a))
    out.sort()
    return out[int(.05 * len(out))], out[int(.95 * len(out))]
def boot1(xs, n=2000):
    """한 묶음 중앙의 부트스트랩 90% 구간 (None 뺌, 난수 고정 시드)"""
    import random
    rr = random.Random(7); xs = [x for x in xs if x is not None]
    if not xs: return None, None
    out = sorted(st.median([xs[rr.randrange(len(xs))] for _ in xs]) for _ in range(n))
    return out[int(.05 * n)], out[int(.95 * n)]
def has(a): return a in D

END = lambda r: r['end'][1]
SALV = lambda r: r['end'][1] if r['end'][0] == 'salvation' else None
RECRUIT = ('scoutSend', 'scoutInfo', 'scoutHire', 'hireUnit', 'hireVet', 'hireSpecial', 'capTrialFee')   # capTrialFee: (§6.4.2) 입단 준비금 (기본 0)
SCOUT = ('scoutSend', 'scoutInfo', 'scoutHire')
STAFF = ('staffHire', 'staffInfo', 'staffWage')
RUMOUR = ['frostjarl', 'khan', 'mooncaller', 'inquisitorlord']
FORK = {'clans': (['saintknight', 'purifier', 'censer'], ['liberator', 'khan', 'titan']), 'elves': (['inquisitorlord', 'crusader', 'arbalest'], ['elfwarden', 'mooncaller', 'rootkeeper'])}

def late(r, cats, per30=True):
    """D181–300 지출 합 (양수) — 30일당 (D210 전에 끝난 판은 None)"""
    if r['day'] <= 210: return None
    w = r['g1']['win']
    v = -sum(w[i].get(c, 0) for i in range(6, min(10, len(w))) for c in cats)
    alive = min(r['day'], 300) - 180
    return v * 30 / alive if per30 else v
def spend(r):
    if r['day'] <= 210: return None
    w = r['g1']['win']
    return -sum(v for i in range(6, min(10, len(w))) for c, v in w[i].items() if v < 0)
def share(r, cats):
    t, v = spend(r), late(r, cats, False)
    return 100 * v / t if t else None
def nobuy(a):
    xs = [x for s in seeds for x in D[a][s]['g1']['days'] if 271 <= x[0] <= 300]
    return (100 * sum(1 for x in xs if x[3] is None) / len(xs), len(xs)) if xs else (None, 0)
def fixed30(r, d=300):
    x = next((x for x in r['g1']['days'] if x[0] == d), None)
    return x[2] * 30 / 7 if x else None
def joins(r):
    st0 = set(r['g1']['x'].get('starter', []))
    return [j for j in r['g1']['x']['capJoin'] if j[1] not in st0]
def winrate(a):
    c = sum(D[a][s]['completed'] for s in seeds); f = sum(D[a][s]['failed'] for s in seeds)
    return 100 * c / (c + f) if c + f else None

rows = []
def line(name, base, val, verdict):
    rows.append((name, base, val, verdict))
    print(f'  {name}: (a) {base} → {val}  [{verdict}]')

A = 'off'
print('\n[§4.11 + §12] — (a) = off')
# 1. 마지막 채우기
for b in ('fill', 'fillr', 'base'):
    if not has(b): continue
    d = med(col(b, lambda r: r['lastFill'])) - med(col(A, lambda r: r['lastFill']))
    line(f'마지막 채우기 중앙 ({b})', f"D{med(col(A, lambda r: r['lastFill']))} (p90 {q(col(A, lambda r: r['lastFill']), .9)})",
         f"D{med(col(b, lambda r: r['lastFill']))} (p90 {q(col(b, lambda r: r['lastFill']), .9)}, {d:+.1f}d)", ok(d <= 5))
# 2. 4단·5단 다 참
for b in ('base',):
    f4 = med(col(b, lambda r: r['full4'] or 999)); f5 = med(col(b, lambda r: r['full5'] or 999))
    line('직속 4단 다 참 / 5단 다 참 중앙 (base)', f"D{med(col(A, lambda r: r['full4'] or 999))} / D{med(col(A, lambda r: r['full5'] or 999))}", f'D{f4} / D{f5}', ok(f4 <= 60 and f5 <= 120) + ' (선 4단 ≤D60 · 5단 ≤D120)')
# 3. D60 잔고
g60a = med(col(A, lambda r: r['gold'].get('60')))
for b in ('fill', 'fillr', 'base', 'rich'):
    if not has(b): continue
    g = med(col(b, lambda r: r['gold'].get('60')))
    lo, hi = boot(col(A, lambda r: r['gold'].get('60')), col(b, lambda r: r['gold'].get('60')))
    line(f'D60 잔고 중앙 ({b})', k(g60a), f'{k(g)} ({100 * (g / g60a - 1):+.1f}% [90% 구간 {100 * lo / g60a:+.0f}…{100 * hi / g60a:+.0f}%])', ok(abs(g / g60a - 1) <= 0.15) if b in ('fill', 'fillr', 'base') else '기록')
# 4. 구원 날
sa = col(A, SALV)
for b in ('fill', 'base', 'c0', 'rich', 'sec', 'prio0'):   # prio0: 시험 무시 짝 (기록 — 검토 12-08: 금화 선을 base 옆에)
    if not has(b): continue
    sb = col(b, SALV)
    dd = [y - x for x, y in zip(sa, sb) if x and y]
    dm = med(sb) - med(sa); dp = q(sb, .1) - q(sa, .1)
    lo, hi = boot(sa, sb)
    line(f'구원 날 중앙/p10 ({b})', f'{med(sa)} / {q(sa, .1)}', f'{med(sb)} / {q(sb, .1)} ({dm:+.1f}d [90% 구간 {lo:+.0f}…{hi:+.0f}], p10 {dp:+d}; 시드별 차 중앙 {med(dd):+.1f} · 평균 {st.mean(dd):+.1f}, n={len(dd)})',
         ok(abs(dm) <= 5 and dp >= -20) if b in ('base', 'fill') else '기록')
# (c) 대 (c0)
if has('c0') and has('base'):
    s0, sc = col('c0', SALV), col('base', SALV)
    dd = [y - x for x, y in zip(s0, sc) if x and y]
    line('구원 날 중앙 (base 대 c0, 스태프 힘)', f'c0 {med(s0)}', f'base {med(sc)} ({med(sc) - med(s0):+.1f}d; 시드별 차 중앙 {med(dd):+.1f})', ok(abs(med(sc) - med(s0)) <= 5))
# sealReady
for b in ('off', 'fill', 'base', 'rich'):
    if not has(b): continue
    sr = col(b, lambda r: r['sealReady'][0] if r.get('sealReady') else None)
    by = {}
    for s in seeds:
        x = D[b][s].get('sealReady'); kk = x[1] if x else 'none'; by[kk] = by.get(kk, 0) + 1
    print(f'    sealReady ({b}): 중앙 D{med(sr)} p10 {q(sr, .1)} p90 {q(sr, .9)} · by {by} · 구원 − 재앙 깨어남 중앙 {med([D[b][s]["end"][1] - D[b][s]["calDay"] for s in seeds if SALV(D[b][s]) and D[b][s].get("calDay")])}')
# 5. 파산
for b in D:
    n = sum(1 for s in seeds if D[b][s].get('over') == 'bankrupt')
    if b != A: line(f'파산 ({b})', sum(1 for s in seeds if D[A][s].get('over') == 'bankrupt'), n, ok(n == 0))
# 6. 제패
for b in ('base', 'fill', 'rich'):
    if not has(b): continue
    n = sum(1 for s in seeds if D[b][s]['end'][0] == 'conquest')
    line(f'제패 ({b})', sum(1 for s in seeds if D[A][s]['end'][0] == 'conquest'), f'{n}/{len(seeds)}', ok(1 <= n * 48 / len(seeds) <= 4) + ' (선 1–4/48)')
# 7. 승률
for b in ('fill', 'base', 'rich'):
    if not has(b): continue
    line(f'받은 의뢰 승률 ({b})', f'{winrate(A):.1f}%', f'{winrate(b):.1f}% ({winrate(b) - winrate(A):+.1f}%p)', ok(abs(winrate(b) - winrate(A)) <= 1))
    if 'repWin' in D[A][seeds[0]]['g1']['x']:
        # capStory 영입 의뢰를 뺀 승률 ((c) 에는 capStory 가 없음 — 의뢰 섞임 차이를 뺀 힘 비교, 기록)
        def wr2(a, kinds=None):
            w = sum(v for s in seeds for kk, v in D[a][s]['g1']['x']['repWin'].items() if kk != 'capStory' and (kinds is None or kk in kinds))
            n = sum(v for s in seeds for kk, v in D[a][s]['g1']['x']['repCnt'].items() if kk != 'capStory' and (kinds is None or kk in kinds))
            return 100 * w / n if n else 0
        capw = sum(D[A][s]['g1']['x']['repWin'].get('capStory', 0) for s in seeds); capn = sum(D[A][s]['g1']['x']['repCnt'].get('capStory', 0) for s in seeds)
        print(f'    capStory 뺀 승률 (a) {wr2(A):.1f}% → ({b}) {wr2(b):.1f}% ({wr2(b) - wr2(A):+.1f}%p) · (a) capStory 승률 {100 * capw / capn if capn else 0:.1f}% ({capn}건) · 보통 의뢰만 {wr2(A, ("normal",)):.1f}% → {wr2(b, ("normal",)):.1f}%')
# 8. D181–300 스카우트 지출
for b in ('base', 'rich', 'sec'):
    if not has(b): continue
    v = med(col(b, lambda r: late(r, SCOUT)))
    line(f'D181–300 스카우트 지출/30일 중앙 ({b})', k(med(col(A, lambda r: late(r, SCOUT))) or 0), k(v), ok(v >= 8000) if b == 'base' else '기록')
# 9. 영입 몫, 영입 + 스태프 몫
for b in ('base', 'rich'):
    if not has(b): continue
    v = med(col(b, lambda r: share(r, RECRUIT))); w = med(col(b, lambda r: share(r, RECRUIT + STAFF)))
    line(f'D181–300 지출 중 영입 몫 · 영입+스태프 몫 중앙 ({b})', f"{med(col(A, lambda r: share(r, RECRUIT))):.1f}%", f'{v:.1f}% · {w:.1f}%',
         (ok(v >= 12) + ' (≥12%) · ' + ok(w >= 18) + ' (≥18%)') if b == 'base' else '기록')
# 10. D300 잔고
for b in ('base', 'c0', 'fill', 'rich', 'sec', 'prio0'):
    if not has(b): continue
    g = col(b, lambda r: r['gold'].get('300')); n = sum(1 for x in g if x is not None)
    ga = col(A, lambda r: r['gold'].get('300'))
    if b == 'rich':
        rt = [r['gold'].get('300') / fixed30(r) for r in (D[b][s] for s in seeds) if r['gold'].get('300') is not None and fixed30(r)]
        line('D300 잔고 p90 ÷ 30일 고정 (rich)', f"p90 {k(q(ga, .9))}", f'p90 {k(q(g, .9))} · 비 p90 {q(rt, .9):.2f} (n={n})', ok(q(rt, .9) <= 2.0) + ' (≤2.0)')
    else:
        # 그날까지 산 판만 (구원이 늦은 판일수록 남음 — (a) 와 판 구성이 다르다), 중앙의 부트스트랩 90% 구간을 함께: 구간이 선을 넘으면 「경계」 (검토 12-08)
        m = med(g); lo, hi = boot1(g)
        vd = ('PASS' if 30000 <= lo and hi <= 45000 else '경계' if 30000 <= m <= 45000 else 'FAIL') + f' (30–45k, 90% 구간 {k(lo)}–{k(hi)})'
        line(f'D300 잔고 중앙 ({b}, 그날 산 판 n={n})', f'{k(med(ga))} (n={sum(1 for x in ga if x is not None)})', k(m), vd if b == 'base' else f'기록 (90% 구간 {k(lo)}–{k(hi)})')
# 11. 살 것 없는 날
pa, na = nobuy(A)
for b in ('base', 'rich', 'fill'):
    if not has(b): continue
    p, n = nobuy(b)
    line(f'살 것 없는 날 D271–300 ({b})', f'{pa:.0f}% (n={na})', f'{p:.0f}% (n={n} 판·날)', ok(p <= 40) + ' (≤40%)' if b == 'base' else '기록')
# 12. lastSwap
for b in ('base', 'rich'):
    if not has(b): continue
    # 판이 D300 전에 끝나면 마지막 교체도 그 전이라, D300 넘게 산 판만 견준다 (모든 판은 참고)
    v = med([D[b][s]['scout']['lastSwap'] or None for s in seeds if D[b][s]['day'] > 300]); va = med(col(b, lambda r: r['scout']['lastSwap'] or None))
    n3 = sum(1 for s in seeds if D[b][s]['day'] > 300)
    line(f'마지막 교체 날 중앙 ({b}, D300 넘게 산 판 n={n3})', '-', f'D{v} (모든 판 D{va})', ok(v and v > 270) if b == 'base' else '기록')

print('\n[§12 더한 선]')
# 스태프 정산 이탈 p10 판
for b in ('base', 'rich', 'sec'):
    if not has(b) or 'staff' not in D[b][seeds[0]]: continue
    poor = sorted(seeds, key=lambda s: D[b][s]['gold'].get('180', D[b][s]['minGold']))[:max(1, round(len(seeds) * 0.1))]
    lp = max(D[b][s]['staff']['left'] for s in poor)
    line(f'정산 부족으로 떠난 스태프 p10 판 최대 ({b})', '-', f'{lp} (모든 판 합 {sum(D[b][s]["staff"]["left"] for s in seeds)}, 봇 줄이기 {sum(D[b][s]["scout"]["n"].get("staffCut", 0) for s in seeds)})', ok(lp <= 2))
# 스태프 주급 D181–300 / 30일
for b in ('base', 'rich', 'sec'):
    if not has(b) or 'staff' not in D[b][seeds[0]]: continue
    v = med(col(b, lambda r: late(r, ('staffWage',))))
    line(f'D181–300 스태프 주급/30일 중앙 ({b})', '0', k(v), ok(5000 <= v <= 8000) + ' (5–8k)' if b == 'base' else '기록')
    print(f'    계약금+뒷조사 D181–300/30일 중앙 {k(med(col(b, lambda r: late(r, ("staffHire", "staffInfo")))))} · 판당 고용 {med(col(b, lambda r: r["scout"]["staff"]["hires"]))} · 끝 인원 {med(col(b, lambda r: r["scout"]["staff"]["n"]))}')
# 사망
for b in ('base', 'rich'):
    if not has(b): continue
    da, db = sum(col(A, lambda r: r['deaths'] or 0)), sum(col(b, lambda r: r['deaths'] or 0))
    line(f'대원 사망 합 ({b})', da, db, ok(db <= da * 1.1 + (1 if da == 0 else 0)) + ' (+10% 이내, (a) 0 이면 ≤1)')
# 영웅 발견 지연
for b in ('base', 'fill', 'rich'):
    if not has(b): continue
    dl = [x for s in seeds for x in D[b][s]['scout']['hero']['delay']]
    fo = sum(D[b][s]['scout']['hero']['found'] for s in seeds); pi = sum(D[b][s]['scout']['hero']['pity'] for s in seeds)
    wt = sum(D[b][s]['scout']['hero']['wait'] for s in seeds)
    line(f'영웅 발견 지연 ({b})', '0 (즉시)', f'중앙 {med(dl)} · 최대 {max(dl) if dl else "-"} · 보장 {100 * pi / fo if fo else 0:.0f}% ({pi}/{fo}) · 끝에 못 찾은 자격 {wt}',
         ok((med(dl) or 0) <= 10 and (max(dl) if dl else 0) <= 21 and (pi <= 0.4 * fo)))
# 영웅 영입 수·날
for b in ('off', 'base'):
    if not has(b): continue
    hs = [[x for x in D[b][s]['g1']['x']['special'] if x[1].startswith('hero:')] for s in seeds]
    print(f'    영웅 영입 ({b}): 판당 중앙 {med([len(h) for h in hs])} · 영입 날 중앙 {med([x[0] for h in hs for x in h])} · 첫 영웅 중앙 D{med([h[0][0] for h in hs if h])}')
# 소문 대장 넷
for b in ('base', 'fill', 'rich'):
    if not has(b): continue
    def rj(a):
        n = 0; days = []
        for s in seeds:
            for j in joins(D[a][s]):
                if j[1] in RUMOUR: n += 1; days.append(j[0])
        return 100 * n / (4 * len(seeds)), med(days), n
    ra, rb = rj(A), rj(b)
    line(f'소문 대장 넷 합류율·합류일 중앙 ({b})', f'{ra[0]:.0f}% · D{ra[1]} ({ra[2]}명)', f'{rb[0]:.0f}% · D{rb[1]} ({rb[2]}명)', ok(rb[0] >= ra[0] - 10 and (rb[1] or 0) <= (ra[1] or 0) + 14))
    for key in RUMOUR:
        ja = [next((j[0] for j in joins(D[A][s]) if j[1] == key), None) for s in seeds]
        jb = [next((j[0] for j in joins(D[b][s]) if j[1] == key), None) for s in seeds]
        print(f'    {key}: (a) {sum(1 for x in ja if x)}판 D{med(ja)} → {sum(1 for x in jb if x)}판 D{med(jb)}')
# 소문 대장 발견 지연 (ready → found) — 스카우팅이 발견을 당기는가 (검토 12-08: capScout.pityWk 1 이면 모든 판이 첫 주간 목록에서 보장으로 나와 스카우트가 하는 일이 없음)
cdl = {}
for b in ('fill', 'base', 'rich'):
    if not has(b): continue
    xs = [v[1] - v[0] for s in seeds for kk, v in (D[b][s]['scout'].get('cap') or {}).items() if v[0] and v[1]]

    cdl[b] = xs
    if xs: line(f'소문 대장 발견 지연 ({b})', '0 (즉시)', f'중앙 {med(xs)} · 평균 {st.mean(xs):.1f} · 최대 {max(xs)} (n={len(xs)})', '기록')
if cdl.get('fill') and cdl.get('rich'):
    hd = lambda b: [x for s in seeds for x in D[b][s]['scout']['hero']['delay']]
    print(f"    스카우팅 효과 (fill − rich 평균): 소문 대장 {st.mean(cdl['fill']) - st.mean(cdl['rich']):+.1f}일 · 영웅 {st.mean(hd('fill')) - st.mean(hd('rich')):+.1f}일")
# 갈림길 비율
for b in ('base', 'rich'):
    if not has(b): continue
    for fk, (ch, side) in FORK.items():
        def frac(a):
            c = sum(1 for s in seeds for j in joins(D[a][s]) if j[1] in ch); o = sum(1 for s in seeds for j in joins(D[a][s]) if j[1] in side)
            return (100 * c / (c + o) if c + o else 0), c, o
        fa, fb = frac(A), frac(b)
        line(f'갈림길 교단 편 비율 — {fk} ({b})', f'{fa[0]:.0f}% ({fa[1]}:{fa[2]})', f'{fb[0]:.0f}% ({fb[1]}:{fb[2]})', ok(abs(fb[0] - fa[0]) <= 10))
# 속삭임 부장 구성 (상태 'foe' 가 된 대장)
for b in ('base',):
    if not has(b): continue
    def foes(a):
        out = {}
        for s in seeds:
            for kk, v in D[a][s]['g1']['x']['capSt'].items():
                if 'foe' in v: out[kk] = out.get(kk, 0) + 1
        return out
    fa, fb = foes(A), foes(b)
    ta, tb = sum(fa.values()), sum(fb.values())
    ra = 100 * sum(fa.get(x, 0) for x in RUMOUR) / ta if ta else 0; rb = 100 * sum(fb.get(x, 0) for x in RUMOUR) / tb if tb else 0
    line(f'속삭임 부장 — 소문 대장 몫 ({b})', f'{ra:.0f}% (부장 {ta})', f'{rb:.0f}% (부장 {tb})', ok(abs(rb - ra) <= 10))
    print(f'    (a) {sorted(fa.items(), key=lambda x: -x[1])[:6]} · ({b}) {sorted(fb.items(), key=lambda x: -x[1])[:6]}')
# 크림슨·니클라
for b in ('base', 'rich'):
    if not has(b): continue
    for key, nm in (('pirateking', '크림슨'), ('shadowqueen', '니클라')):
        na = sum(1 for s in seeds if any(j[1] == key for j in joins(D[A][s]))); nb = sum(1 for s in seeds if any(j[1] == key for j in joins(D[b][s])))
        line(f'{nm}({key}) 합류 판 ({b})', na, nb, ok(nb >= na / 2) + ' (절반 이상)')
# capStory 의뢰
for b in ('fill', 'base', 'rich', 'sec'):
    if not has(b): continue
    n = sum(D[b][s]['g1']['x']['repCnt'].get('capStory', 0) for s in seeds)
    line(f'capStory 영입 의뢰 정산 수 ({b})', f"판당 {med(col(A, lambda r: r['g1']['x']['repCnt'].get('capStory', 0)))}", n, ok(n == 0) + ' (0건)')
cg = col(A, lambda r: r['g1']['tot'].get('reward.capStory', 0) + r['g1']['tot'].get('lossPay.capStory', 0)); cr = col(A, lambda r: r['g1']['x']['repKind'].get('capStory', 0))
print(f"    (a)에서 사라지는 capStory 판당 중앙: 금화 {k(med(cg))} · 명성 {k(med(cr))} (기록 — 메우지 않음)")
# 랭크 B·A
for b in ('base', 'fill', 'rich'):
    if not has(b): continue
    rb_ = lambda a, R: med(col(a, lambda r: r['rankAt'].get(R)))
    line(f'랭크 B / A 도달일 중앙 ({b})', f"D{rb_(A, 'B')} / D{rb_(A, 'A')}", f"D{rb_(b, 'B')} / D{rb_(b, 'A')} ({rb_(b, 'B') - rb_(A, 'B'):+.1f} / {rb_(b, 'A') - rb_(A, 'A'):+.1f})",
         ok(rb_(b, 'B') - rb_(A, 'B') <= 7 and rb_(b, 'A') - rb_(A, 'A') <= 7) if b == 'base' else '기록')
# 대장 합류 수 (장 있는 30명)
for b in ('base', 'fill', 'rich'):
    if not has(b): continue
    ja, jb = col(A, lambda r: len(joins(r))), col(b, lambda r: len(joins(r)))
    line(f'대장 합류 수 판당 중앙 ({b})', f'{med(ja)} ({100 * med(ja) / 30:.0f}%)', f'{med(jb)} ({100 * med(jb) / 30:.0f}%)', ok(100 * (med(jb) - med(ja)) / 30 >= -10))
    print(f"    합류 날 중앙 (a) D{med([j[0] for s in seeds for j in joins(D[A][s])])} → D{med([j[0] for s in seeds for j in joins(D[b][s])])} · 첫 합류 (a) D{med([min([j[0] for j in joins(D[A][s])] or [None]) for s in seeds])} → D{med([min([j[0] for j in joins(D[b][s])] or [None]) for s in seeds])}")
# 외부 단
for b in ('base',):
    ea = col(A, lambda r: -sum(r['g1']['tot'].get(c, 0) for c in ('extSign', 'extRenew', 'upkeep'))); eb = col(b, lambda r: -sum(r['g1']['tot'].get(c, 0) for c in ('extSign', 'extRenew', 'upkeep')))
    line(f'외부 단 계약+갱신+유지비 판당 중앙 ({b})', k(med(ea)), f'{k(med(eb))} ({100 * (med(eb) / med(ea) - 1):+.0f}%)', ok(abs(med(eb) / med(ea) - 1) <= 0.2))

# 거점별 금화당 B 이상 지원자 (rec.site — 숙련병 스카우트·대륙 수배 값 합과 도착한 B 이상 직업별 수)
for b in ('rich', 'base'):
    if not has(b) or not any('site' in D[b][s_] for s_ in seeds): continue
    agg = {}
    for s_ in seeds:
        for site, x in (D[b][s_].get('site') or {}).items():
            a = agg.setdefault(site, {'fee': 0, 'n': 0, 'b': {}})
            a['fee'] += x['fee']; a['n'] += x['n']
            for c, v in x['b'].items(): a['b'][c] = a['b'].get(c, 0) + v
    CL = sorted({c for a in agg.values() for c in a['b']})
    per = {site: {c: 1000 * a['b'].get(c, 0) / a['fee'] for c in CL} for site, a in agg.items() if a['fee'] >= 5000 and site != 'hunt'}
    top = {c: max(per, key=lambda x: per[x][c]) for c in CL} if per else {}
    allTop = [site for site in per if all(top[c] == site for c in CL)]
    line(f'거점별 금화당 B 이상 지원자 — 모든 직업 1위 거점 ({b})', '-', f"{allTop or '없음'} · 직업별 1위 {top} (거점 {len(per)}곳, 값 합 ≥ 5k)", ok(not allTop))
    for site in sorted(per, key=lambda x: -agg[x]['fee']):
        print(f"    {site}: 값 {k(agg[site]['fee'])} · 도착 {agg[site]['n']} · B+/1k " + ' '.join(f'{c} {per[site][c]:.2f}' for c in CL))
    if 'hunt' in agg and agg['hunt']['fee']:
        print(f"    대륙 수배: 값 {k(agg['hunt']['fee'])} · 도착 {agg['hunt']['n']} · B+/1k 합 {1000 * sum(agg['hunt']['b'].values()) / agg['hunt']['fee']:.2f}")
# 멈춘 거점 일수 (기록)
for b in ('base', 'rich'):
    if not has(b) or not any('door' in D[b][s_] for s_ in seeds): continue
    dr = lambda s_, kk: (D[b][s_].get('door') or {}).get(kk, 0)
    n = sum(dr(s_, 'n') for s_ in seeds); stp = sum(dr(s_, 'stop') for s_ in seeds); pk = sum(dr(s_, 'perk') for s_ in seeds)
    line(f'멈춘 거점 일수 ({b})', '-', f'지부 거점-날 {n} 중 멈춤 {stp} ({100 * stp / n if n else 0:.1f}%) · 우호 덤 {pk} ({100 * pk / n if n else 0:.0f}%) · 멈춤 있는 판 {sum(1 for s_ in seeds if dr(s_, "stop"))}', '기록')

# ───────── (§6.4.2 §13) 대장 영입 시험: 방문 → 시험 → 마지막 시험 → 통과한 날 합류 (「과제 → 합류 7일」 선을 바꿈) ─────────
print('\n[대장 영입 시험 §6.4.2 §13] — (a) = off (방문 = 영입 과제 달성, (a) 는 capStory 영입 의뢰 흐름)')
def phaseMap():
    """대장 → 시기 (early·mid1·mid2·late) — 게임 데이터 CAPTAIN_PHASES 를 node 로 읽음"""
    import subprocess
    js = ("const vm=require('vm');const b=require(process.argv[1]);const c=vm.createContext({});b.makeScript().runInContext(c);"
          "console.log(vm.runInContext('JSON.stringify(Object.fromEntries(CAPTAIN_PHASES.flatMap((p)=>p.list.map((k)=>[k,p.key]))))',c))")
    bot = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'bot.js')
    return json.loads(subprocess.run(['node', '-e', js, bot], capture_output=True, text=True, check=True).stdout)
PH = phaseMap(); PHN = (('early', 'E'), ('mid1', 'C'), ('mid2', 'B'), ('late', 'A'))
da = []
daPh = {p: [] for p, _ in PHN}
for s in seeds:
    for kk, v in D[A][s]['g1']['x']['capSt'].items():
        if 'pursuing' in v and 'joined' in v:
            da.append(v['joined'] - v['pursuing']); daPh.setdefault(PH.get(kk, 'mid1'), []).append(v['joined'] - v['pursuing'])
TRIAL = [b for b in ('base', 'fill', 'fillr', 'rich', 'story', 'prio0') if has(b)]
def ce(b, s): return D[b][s]['scout']['capEvent']
def vj(b):   # 방문 → 합류 날 수 (모든 합류)
    return [x for s in seeds for x in ce(b, s)['days']]
def vjPh(b):
    out = {p: [] for p, _ in PHN}
    for s in seeds:
        for kk, (pa, ja) in ce(b, s).get('phase', {}).items():
            if ja is not None: out.setdefault(PH.get(kk, 'mid1'), []).append(ja - pa)
    return out
# 1. 방문 → 합류 중앙 (a)±3 · p90 ≤ 30
for b in TRIAL:
    dd = vj(b)
    if b in ('base', 'fill', 'rich'): vd = ok(abs(med(dd) - med(da)) <= 3 and q(dd, .9) <= 30) + f' (중앙 {med(da) - 3}–{med(da) + 3} · p90 ≤ 30)'
    elif b == 'prio0': vd = ok(med(dd) <= 18 and q(dd, .9) <= 32) + ' (무시 짝: 중앙 ≤ 18 · p90 ≤ 32)'
    else: vd = '기록'
    line(f'대장 방문 → 합류 중앙/p90 ({b})', f'{med(da)} / {q(da, .9)} (n={len(da)})', f'{med(dd)} / {q(dd, .9)} (n={len(dd)}, p10 {q(dd, .1)} · max {max(dd) if dd else None})', vd)
# 2. 마지막 시험 통과 → 그날 합류 (멈춤 없는 합류의 jAt === tClr)
for b in TRIAL:
    if b == 'story': continue
    J = sum(ce(b, s)['joined'] for s in seeds); same = sum(ce(b, s)['same'] for s in seeds); hj = [x for s in seeds for x in ce(b, s)['heldJoin']]
    line(f'마지막 시험 통과 → 같은 날 합류 ({b})', '-', f'멈춤 없는 합류 {same}/{J - len(hj)} · 갈림길(hold) 합류 {len(hj)}건 [통과 → 합류 {sorted(hj)[:8]}]',
         ok(J - len(hj) == same) + ' (100%)' if b in ('base', 'fill', 'rich') else '기록')
# 3. 시기 순서 (E·C·B·A 중앙, A 중앙 ≥ E 중앙 · A p90 ≤ 30)
for b in TRIAL:
    P = vjPh(b)
    txt = ' · '.join(f"{n} {med(P[p])} (p90 {q(P[p], .9)}, n={len(P[p])})" for p, n in PHN)
    vd = ok(med(P['late']) >= med(P['early']) and q(P['late'], .9) <= 30) + ' (A 중앙 ≥ E 중앙 · A p90 ≤ 30)' if b in ('base', 'fill', 'rich') else '기록'
    line(f'시기별 방문 → 합류 ({b})', ' · '.join(f"{n} {med(daPh[p])}" for p, n in PHN), txt, vd)
# 5. D61–120 의뢰 수입 평균 (PASS 선 — 기존 기록 줄을 선으로: base ≤ (a) +10%)
def inc(r, a_, b_):
    w = r['g1']['win']
    return sum(x for i in range(a_, min(b_, len(w))) for kk, x in w[i].items() if kk.startswith(('reward.', 'lossPay.')))
a1 = col(A, lambda r: inc(r, 2, 4))
for b in ('base', 'fill', 'fillr', 'rich', 'story', 'prio0'):
    if not has(b): continue
    i1 = col(b, lambda r: inc(r, 2, 4))
    line(f'의뢰 수입 D61–120 평균 ({b})', k(st.mean(a1)), f'{k(st.mean(i1))} ({100 * (st.mean(i1) / st.mean(a1) - 1):+.1f}%, 중앙 차 {k(round(med(i1) - med(a1)))})',
         ok(st.mean(i1) <= 1.1 * st.mean(a1)) + f' (≤ {k(1.1 * st.mean(a1))})' if b == 'base' else '기록')
# 6. D120까지 대장 합류 중앙 (a)±2
j120a = med(col(A, lambda r: sum(1 for j in joins(r) if j[0] <= 120)))
for b in ('base', 'fill', 'rich', 'story', 'prio0'):
    if not has(b): continue
    v = med(col(b, lambda r: sum(1 for j in joins(r) if j[0] <= 120)))
    line(f'D120까지 대장 합류 중앙 ({b})', j120a, v, ok(abs(v - j120a) <= 2) + ' (±2)' if b == 'base' else '기록')
# 8. 새 금화 출처 0 · capTrialFee 음수만 (capStory 0 은 위 줄)
keysA = {kk for s in seeds for kk, v in D[A][s]['g1']['tot'].items() if v > 0}
keysS = {kk for s in seeds for kk, v in D['story'][s]['g1']['tot'].items() if v > 0} if has('story') else set()   # 스카우팅 판 고유 칸 (판매 등)은 story 짝에도 있음
for b in ('base', 'fill', 'fillr', 'rich'):
    if not has(b): continue
    # 선: 시험 쪽 칸(capTrial·trial)에 양수 0 · capTrialFee 음수만. (a)·story 에 없는 양수 칸은 참고로 적는다 (구호 의뢰 reward.relief 처럼 스카우팅 판의 다른 갈래가 드물게 낼 수 있음)
    pos = sorted({kk for s in seeds for kk, v in D[b][s]['g1']['tot'].items() if v > 0 and 'trial' in kk.lower()})
    other = sorted({kk for s in seeds for kk, v in D[b][s]['g1']['tot'].items() if v > 0 and kk not in keysA and kk not in keysS} - set(pos))
    fee = [D[b][s]['g1']['tot'].get('capTrialFee', 0) for s in seeds]
    line(f'새 금화 출처 · 입단 준비금 ({b})', '-', f"시험 칸 양수 {pos or '없음'} · capTrialFee 합 {sum(fee)} (판 {sum(1 for x in fee if x)}) · 참고: (a){'·story' if keysS else ''} 에 없는 양수 칸 {other or '없음'}",
         ok(not pos and all(x <= 0 for x in fee)))
# 9. 넓힌 시험 비율 (넓힘으로 센 승리 / 센 승리 ≤ 50%), 넓힘으로 끝난 단계 비율 (기록)
for b in TRIAL:
    if b == 'story': continue
    w = sum(ce(b, s)['wins'] for s in seeds); rx = sum(ce(b, s)['rx'] for s in seeds); stp = sum(ce(b, s)['steps'] for s in seeds); rs = sum(ce(b, s)['rxStep'] for s in seeds)
    line(f'넓힌 시험 비율 ({b})', '-', f'넓힘 승리 {rx}/{w} ({100 * rx / w if w else 0:.0f}%) · 넓힘으로 끝난 단계 {rs}/{stp} ({100 * rs / stp if stp else 0:.0f}%)',
         ok(w and rx / w <= 0.5) + ' (≤50%)' if b in ('base', 'fill', 'rich') else '기록')
# 10. 멈춘 시험 (판 끝 60일 넘게 열린 단계 ≤ 2%)
for b in TRIAL:
    if b == 'story': continue
    stk = sum(ce(b, s)['stuck'] for s in seeds); pu = sum(ce(b, s)['pursued'] for s in seeds); op = sum(ce(b, s)['pursued'] - ce(b, s)['joined'] for s in seeds)
    line(f'멈춘 시험 ({b})', '-', f'{stk}/{pu} ({100 * stk / pu if pu else 0:.1f}%) · 판 끝 미합류 방문 {op}', ok(pu and stk / pu <= 0.02) + ' (≤2%)' if b in ('base', 'fill', 'rich') else '기록')
# 11. 시험 실패 (기록): 합류당 실패 수, 이유 (짐 / 이겼지만 쓰러진 단원 — test.noDown, 검토 12-08. failD 는 그 칸)
for b in TRIAL:
    if b == 'story': continue
    f = sum(ce(b, s)['fails'] for s in seeds); fd = sum(ce(b, s).get('failD', 0) for s in seeds); J = sum(ce(b, s)['joined'] for s in seeds)
    pg = col(b, lambda r: r['scout']['capEvent']['fails'] / r['scout']['capEvent']['joined'] if r['scout']['capEvent']['joined'] else None)
    line(f'마지막 시험 실패 ({b})', '-', f'합 {f} (짐 {f - fd} · 이겼지만 쓰러짐 {fd}) · 합류당 {f / J if J else 0:.2f} (판 중앙 {med(pg) or 0:.2f})', '기록')
# 진단 짝: 옛 7일 (story) — D60 잔고 (기록)
if has('story'):
    g = med(col('story', lambda r: r['gold'].get('60')))
    line('D60 잔고 중앙 (story 진단 짝 — 옛 7일 합류)', k(g60a), f'{k(g)} ({100 * (g / g60a - 1):+.1f}%)', '기록')
if has('prio0'):
    g = med(col('prio0', lambda r: r['gold'].get('60')))
    line('D60 잔고 중앙 (prio0 무시 짝)', k(g60a), f'{k(g)} ({100 * (g / g60a - 1):+.1f}%)', '기록')

# 대장 합류 속도와 중반 수입 (기록 — 검토 12-08: 대장 영입 이벤트의 7일 합류가 D60 잔고·중반 금화를 끌어올리는지)
print('\n[대장 합류 속도 · 의뢰 수입] (기록 — D61–120 base 는 위 §13 선)')
for b in D:
    i1, i2 = col(b, lambda r: inc(r, 2, 4)), col(b, lambda r: inc(r, 4, 6))
    a1, a2 = col(A, lambda r: inc(r, 2, 4)), col(A, lambda r: inc(r, 4, 6))
    j120 = col(b, lambda r: sum(1 for j in joins(r) if j[0] <= 120))
    print(f"  {b}: 의뢰 수입 D61–120 평균 {k(st.mean(i1))} (a 대비 {k(round(st.mean(i1) - st.mean(a1)))} · 중앙 {k(round(med(i1) - med(a1)))}) · D121–180 평균 {k(st.mean(i2))} ({k(round(st.mean(i2) - st.mean(a2)))})"
          f" · D120까지 대장 합류 중앙 {med(j120)} · 4단/5단 다 참 중앙 D{med(col(b, lambda r: r['full4'] or 999))}/D{med(col(b, lambda r: r['full5'] or 999))}")

# 비서 창설 결속도 (P1.5 메모 ⑤)
if has('sec') and has('sec0'):
    print('\n[P1.5 메모 ⑤] 비서 창설 결속도 — sec 대 sec0 (같은 봇, sec0 은 창설 결속도 20)')
    s1_, s0 = col('sec', SALV), col('sec0', SALV)
    dd = [x - y for x, y in zip(s1_, s0) if x and y]
    fc = [c for s in seeds for (_, c) in D['sec'][s].get('found', [])[1:]]
    print(f'  창설 결속도 (두 번째 단부터) 중앙 {med(fc)} · 비서 첫 고용 중앙 D{med(col("sec", lambda r: r["staff"]["first"] or None))} · 두 번째 단 창설 중앙 D{med(col("sec", lambda r: r["found"][1][0] if len(r.get("found", [])) > 1 else None))}')
    print(f'  구원 날 중앙 sec {med(s1_)} · sec0 {med(s0)} ({med(s1_) - med(s0):+.1f}d, 시드별 차 중앙 {med(dd):+.1f}, n={len(dd)}) · 승률 {winrate("sec"):.2f}% / {winrate("sec0"):.2f}%')
    if has('base'):
        sb = col('base', SALV)
        print(f'  sec 대 base 구원 중앙 {med(s1_)} / {med(sb)} · 4단 다 참 {med(col("sec", lambda r: r["full4"] or 999))} / {med(col("base", lambda r: r["full4"] or 999))}')

# 다시 수소문 (P1 메모)
for b in ('fill', 'fillr', 'base'):
    if not has(b): continue
    n = col(b, lambda r: r['scout']['n']['refresh']); g = col(b, lambda r: r['scout']['gold']['refresh'])
    print(f'다시 수소문 ({b}): 판당 중앙 {med(n)}번 · 합 {sum(n)}번 · 금화 합 {sum(g)} · 쓴 판 {sum(1 for x in n if x)}/{len(n)}')

print(f'\nPASS {sum(1 for r in rows if r[3].startswith("PASS"))} · FAIL {sum(1 for r in rows if r[3].startswith("FAIL"))} · 경계 {sum(1 for r in rows if r[3].startswith("경계"))} · 기록 {sum(1 for r in rows if not r[3].startswith(("PASS", "FAIL", "경계")))}')
for r in rows:
    if 'FAIL' in r[3] or r[3].startswith('경계'): print(f"  {'경계' if r[3].startswith('경계') else 'FAIL'}:", r[0], '→', r[2], f'[{r[3]}]')
