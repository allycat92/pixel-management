#!/usr/bin/env python3
"""M1 전투 사기 측정 요약 (tools/sim/measure/m1-morale.cjs 결과).

  python3 tools/sim/measure/m1-summary.py <dir> [<dir2>]      # 한 판 요약, 또는 두 판(기준 · 새 규칙) 나란히
  python3 tools/sim/measure/m1-summary.py <dir> --json        # 숫자만 JSON

지키는 문 (docs/plans/2026-12-09_morale.md 균형·검사): 구간별 패배율 (MAIN ±2%p, PROBE ±3%p), 전투 길이 중앙값 (전체·진 판 ±1.5초),
대승 비율, 진 판 금화, 전멸 (진 판의 1% 이하), 엔딩 날짜, 별(★)마다 패배율, 억울함 지표.
D38 (GPT 설계 검토 §3) 더함: 압도는 ±2%p 가 아니라 절대 건수·상향 폭 +0.3%p 이내, 구간마다 단순 표준오차, 승/패 × 끝 코드 × 계약 목표(rule) 교차표,
길이 p90/p99·60초 이상·90초, 본대 규모별 패배율, 행군가 발동 수.
"""
import glob
import json
import os
import statistics
import sys
from collections import Counter, defaultdict

BAND = ['무모', '열세', '백중', '우세', '압도']


def load(d):
    B = []
    for f in sorted(glob.glob(os.path.join(d, 's*.jsonl'))):
        with open(f) as fh:
            B += [json.loads(x) for x in fh if x.strip()]
    E = []
    for f in sorted(glob.glob(os.path.join(d, 's*.end.json'))):
        with open(f) as fh:
            E.append(json.loads(fh.read()))
    meta = {}
    if os.path.exists(os.path.join(d, 'meta.json')):
        with open(os.path.join(d, 'meta.json')) as fh:
            meta = json.loads(fh.read())
    return B, E, meta


def rate(xs, f):
    return (100.0 * sum(1 for x in xs if f(x)) / len(xs)) if xs else None


def med(xs):
    return statistics.median(xs) if xs else None


def pct(xs, q):
    if not xs:
        return None
    xs = sorted(xs)
    return xs[min(len(xs) - 1, int(q * len(xs)))]


def lost(b):
    return b['winner'] != 0


def collapsed(b):
    # 우리 편이 무너져 진 판 (옛 규칙 'retreat', 새 규칙 'retreat'/'rout') — 전멸·시간 끝은 빼고
    return lost(b) and b['end'] in ('retreat', 'rout')


def summary(d):
    B, E, meta = load(d)
    L = [b for b in B if lost(b)]
    o = {'dir': d, 'meta': meta, 'battles': len(B), 'seeds': len({b['seed'] for b in B}), 'hashOk': sum(1 for b in B if b.get('hashOk')),
         'mr': sum(1 for b in B if b.get('mr')), 'losses': len(L)}
    o['lossRate'] = rate(B, lost)
    o['band'] = {}
    for k in range(5):
        bs = [b for b in B if b['band'] == k]
        if bs:
            o['band'][k] = {'n': len(bs), 'loss': rate(bs, lost), 'ends': dict(Counter(b['end'] for b in bs if lost(b)))}
    o['star'] = {}
    for s in sorted({b['star'] for b in B if b.get('star') is not None}):
        bs = [b for b in B if b.get('star') == s]
        o['star'][s] = {'n': len(bs), 'loss': rate(bs, lost)}
    splits = {'보스 적': lambda b: b.get('bossFoe'), '겁 없는 적 섞임': lambda b: b.get('fl'), '적 모두 겁 없음': lambda b: b.get('flAll'),
              '언데드·슬라임': lambda b: b.get('undead'), '특별(이야기·결전·보스)': lambda b: b.get('special'), '왕 대결': lambda b: b.get('kings')}
    o['split'] = {}
    for k, f in splits.items():
        bs = [b for b in B if f(b)]
        o['split'][k] = {'n': len(bs), 'loss': rate(bs, lost), 'bandLoss': {kk: rate([b for b in bs if b['band'] == kk], lost) for kk in range(5) if any(b['band'] == kk for b in bs)}}
    o['len'] = {'all': med([b['t'] for b in B]), 'loss': med([b['t'] for b in L]), 'win': med([b['t'] for b in B if not lost(b)]),
                'p90': pct([b['t'] for b in B], 0.9), 'p99': pct([b['t'] for b in B], 0.99), 'ge60': sum(1 for b in B if b['t'] >= 60), 'ge90': sum(1 for b in B if b['t'] >= 89.9)}
    # D38 §3: 구간마다 패배 건수·단순 표준오차(%p), 승/패 × 끝 코드 × 계약 목표 교차표 (적이 무너진 승리도 end=rout — how 로 가른다)
    for k, v in o['band'].items():
        n, p = v['n'], (v['loss'] or 0) / 100.0
        v['lossN'] = sum(1 for b in B if b['band'] == k and lost(b))
        v['se'] = 100.0 * (p * (1 - p) / n) ** 0.5 if n else None
    o['cross'] = dict(Counter(f"{'패' if lost(b) else '승'}·{b['end']}{'' if lost(b) or not b.get('how') else '/' + b['how']}·{b.get('rule') or '-'}" for b in B))
    hb = lambda b: '1' if b.get('heads0', 0) <= 1 else '2-3' if b['heads0'] <= 3 else '4-5' if b['heads0'] <= 5 else '6+'
    o['heads'] = {k: {'n': len(bs), 'loss': rate(bs, lost)} for k in ('1', '2-3', '4-5', '6+') for bs in [[b for b in B if hb(b) == k]] if bs}
    o['march'] = sum(1 for b in B for x in (b.get('log') or []) if x[3] == 'march')
    o['outcome'] = {k: 100.0 * v / len(B) for k, v in Counter(b['outcome'] for b in B).items()} if B else {}
    o['great'] = rate(B, lambda b: b['outcome'] == 'great')
    o['wipeOfLoss'] = rate(L, lambda b: b['verdict']['standing'] == 0)
    o['lossEnds'] = dict(Counter(b['end'] for b in L))
    gl = [b['gold'] for b in L if b.get('gold') is not None]
    o['lossGold'] = statistics.mean(gl) if gl else None
    # 억울함: (1) 대장이 쓰러지고 3초 안에 무너지며 생존자 체력 70% 이상 / 무너진 판
    C = [b for b in L if b.get('coll')]
    u1 = [b for b in C if b['coll']['cap0'] is not None and b['coll']['t'] - b['coll']['cap0'] <= 3 and b['coll']['hp'] >= 70]
    o['unfair'] = {
        'capQuick70': [len(u1), len(C), 100.0 * len(u1) / len(C) if C else None],
        # 그 가운데 둘 이상 살아 있던 판 (혼자 남은 마지막 한 명이 물러난 판을 뺌 — 옛 측정의 「멀쩡한 무리가 대장을 잃고 흩어짐」, 9단계)
        'capQuick70n2': [sum(1 for b in u1 if b['coll'].get('n', 0) >= 2), len(C), 100.0 * sum(1 for b in u1 if b['coll'].get('n', 0) >= 2) / len(C) if C else None],
        # (2) 우세·압도인데 무너져 진 판 / 우세·압도에서 진 판
        'strongCollapse': [sum(1 for b in L if b['band'] >= 3 and collapsed(b)), sum(1 for b in L if b['band'] >= 3)],
        'strongRout': [sum(1 for b in L if b['band'] >= 3 and b['end'] == 'rout'), sum(1 for b in L if b['band'] >= 3)],
        # (3) 발라드 중 무너짐
        'balladCollapse': sum(1 for b in C if b['coll'].get('ballad')),
        # 체력이 앞서는데 물러남 (보고만): 생존자 체력% > 적 남은 체력%
        'hpAheadCollapse': [sum(1 for b in C if b['coll']['hp'] > b['keep'][1]), len(C)],
    }
    # (1') 대장 충격이 결정적이었던 무너짐 (10단계, 관찰값): capQuick70 가운데, 대장 쓰러짐 직전의 우리 사기 + 그 뒤 무너질 때까지의 대장 아닌 변화 합 > 0
    #      — 대장 충격(capt)이 없었다면 사기가 0 에 닿지 않았을 판. 대장이 쓰러지기 전에 이미 바닥이었거나 다른 쓰러짐이 0 으로 끌어내린 판은 「같은 때 일어난 패색」
    def capDecisive(b):
        log = [x for x in (b.get('log') or []) if x[1] == 0]
        if not log:
            return False
        t0, t1 = b['coll']['cap0'], b['coll']['t']
        before = [x for x in log if x[0] < t0]
        p0 = before[-1][4] if before else ((b.get('s0') or [60])[0])
        win = [x for x in log if t0 <= x[0] <= t1]
        capt = sum(x[2] for x in win if x[3].split(':')[0] == 'capt')
        rest = sum(x[2] for x in win if x[3].split(':')[0] != 'capt')
        return capt < 0 and p0 > 0 and p0 + rest > 0
    o['unfair']['capDecisive'] = [sum(1 for b in u1 if capDecisive(b)), len(C)]
    o['collTime'] = med([b['coll']['t'] for b in C])
    # 무리가 물러난 까닭
    o['routWhy'] = {s: dict(Counter(r['why'] for b in B for r in b.get('routs', []) if r['side'] == s)) for s in (0, 1)}
    # 사기 원인 (새 규칙만): 편마다 원인별 합
    if any(b.get('log') for b in B):
        cause = {0: defaultdict(float), 1: defaultdict(float)}
        causeL = defaultdict(float)
        for b in B:
            for t, s, dd, c, p in b.get('log') or []:
                cause[s][c.split(':')[0]] += dd
                if lost(b) and s == 0:
                    causeL[c.split(':')[0]] += dd
        o['cause'] = {s: {k: round(v / max(1, len(B)), 2) for k, v in sorted(cause[s].items(), key=lambda kv: kv[1])} for s in (0, 1)}
        o['causeLoss0'] = {k: round(v / max(1, len(L)), 2) for k, v in sorted(causeL.items(), key=lambda kv: kv[1])}
        o['s0'] = med([b['s0'][0] for b in B if b.get('s0')])
        o['how'] = dict(Counter(b.get('how') for b in B if not lost(b)))
        o['cowards'] = sum((b.get('wdN') or {}).get('c', 0) for b in B)
        # 무너짐을 사건으로 설명할 수 있는가: 진 판에서 우리 사기가 0 에 닿은 기록이 있거나, 우리 무리가 모두 외톨이·신병·전멸 규칙으로 떠났는가
        def explained(b):
            if any(x[1] == 0 and x[4] <= 0 for x in (b.get('log') or [])):
                return True
            rs = [r for r in b.get('routs', []) if r['side'] == 0]
            return bool(rs) and all(r['why'] in ('lone', 'recruits', 'empty') for r in rs)
        o['explained'] = [sum(1 for b in C if explained(b)), len(C)]
    # 영웅전 (이름 있는 적 영웅·장군·챔피언 +3 — 새 규칙 기록의 why.hero, 옛 규칙은 알 수 없음) · ★7~10
    HB = [b for b in B if (b.get('why') or {}).get('hero') and 7 <= (b.get('star') or 0) <= 10]
    o['hero710'] = {'n': len(HB), 'loss': rate(HB, lost)}
    SB = [b for b in B if 7 <= (b.get('star') or 0) <= 10]
    o['star710'] = {'n': len(SB), 'loss': rate(SB, lost)}
    # 90초 시간 끝
    T = [b for b in B if b['end'] == 'time']
    o['timeout'] = {'n': len(T), 'outcome': dict(Counter(b['outcome'] for b in T)), 'won': sum(1 for b in T if not lost(b))}
    # 우세(남은 체력%가 적보다 높음)한데 패주로 진 판 — 옛 측정 16/31 (관찰값, D38)
    RL = [b for b in L if b['end'] == 'rout']
    o['routAhead'] = [sum(1 for b in RL if b['keep'][0] > b['keep'][1]), len(RL)]
    # 화면·보고서 일치 (새 규칙): rec.end ↔ 끝 띠·편 표시·까닭 줄·단원 표시
    AG = [b for b in B if 'agree' in b]
    if AG:
        o['agree'] = [sum(1 for b in AG if not b['agree']), len(AG), dict(Counter(x for b in AG for x in (b['agree'] or [])))]
    # 같은 편성 짝 비교 (--pair): 옛 규칙(같은 spec, mr 뗌) → 새 규칙
    P = [b for b in B if b.get('old')]
    if P:
        ol = lambda b: b['old']['winner'] != 0
        pr = {}
        for k in list(range(5)) + ['all']:
            bs = [b for b in P if k == 'all' or b['band'] == k]
            if not bs:
                continue
            pr[k] = {'n': len(bs), 'oldLoss': rate(bs, ol), 'newLoss': rate(bs, lost),
                     'w2l': sum(1 for b in bs if not ol(b) and lost(b)), 'l2w': sum(1 for b in bs if ol(b) and not lost(b)),
                     'great': [sum(1 for b in bs if b['old']['outcome'] == 'great'), sum(1 for b in bs if b['outcome'] == 'great')],
                     'ru': [round(statistics.mean(b['ruOld'] for b in bs), 4), round(statistics.mean(b['ru'] for b in bs), 4)],
                     'ruLoss': [round(statistics.mean([b['ruOld'] for b in bs if ol(b)] or [0]), 4), round(statistics.mean([b['ru'] for b in bs if lost(b)] or [0]), 4)],
                     'ruUp': sum(1 for b in bs if b['ru'] > b['ruOld'] + 1e-9), 'ruDown': sum(1 for b in bs if b['ru'] < b['ruOld'] - 1e-9),
                     'len': [med([b['old']['t'] for b in bs]), med([b['t'] for b in bs])],
                     'lenLoss': [med([b['old']['t'] for b in bs if ol(b)]), med([b['t'] for b in bs if lost(b)])],
                     'wipe': [sum(1 for b in bs if ol(b) and b['old']['standing'] == 0), sum(1 for b in bs if lost(b) and b['verdict']['standing'] == 0)]}
            # 보수 (금화 = 보수 단위 × c.reward): 같은 의뢰의 옛/새 합
            rw = [b for b in bs if b.get('reward')]
            pr[k]['gold'] = [round(sum(b['ruOld'] * b['reward'] for b in rw)), round(sum(b['ru'] * b['reward'] for b in rw))]
        o['pair'] = pr
        o['pairEnds'] = dict(Counter(f"{b['old']['end'] if ol(b) else '승'}→{b['end'] if lost(b) else '승'}" for b in P if ol(b) or lost(b)))
        # 억울함 (같은 편성): 옛 규칙의 대장 3초 70% 무너짐 판이 새 규칙에서 어떻게 되었나
        cq = lambda c: c and c['cap0'] is not None and c['t'] - c['cap0'] <= 3 and c['hp'] >= 70
        q = [b for b in P if ol(b) and cq(b['old'].get('coll'))]
        o['pairCapQuick'] = {'n': len(q), 'nowWin': sum(1 for b in q if not lost(b)), 'nowQuick': sum(1 for b in q if lost(b) and cq(b.get('coll')))}
    # 엔딩 날짜 (게임 끝 요약)
    if E:
        o['end'] = {'n': len(E), 'over': dict(Counter(str(e.get('over')) for e in E)), 'calDefeated': sum(1 for e in E if e.get('calDefeated')),
                    'calDefDay': sorted(e['calDefDay'] for e in E if e.get('calDefeated') and e.get('calDefDay')),
                    'day': sorted(e['day'] for e in E), 'failed': sum(e.get('failed') or 0 for e in E), 'fallen': sum(e.get('fallen') or 0 for e in E)}
    return o


def fmt(x, nd=1):
    if x is None:
        return '-'
    if isinstance(x, float):
        return f'{x:.{nd}f}'
    return str(x)


def show(o, o2=None):
    def line(label, a, b=None):
        print(f'  {label:<34} {fmt(a):>12}' + (f' {fmt(b):>12}' if o2 is not None else ''))
    g = (lambda f: (f(o), f(o2) if o2 else None))
    print(f"== {o['dir']}" + (f"  vs  {o2['dir']}" if o2 else ''))
    print('  ', o['meta'], '|', o2['meta'] if o2 else '')
    for k in ('battles', 'seeds', 'hashOk', 'mr', 'losses', 'lossRate', 'great', 'wipeOfLoss', 'lossGold', 'collTime'):
        line(k, *g(lambda x: x.get(k)))
    print(' 구간별 패배율 (n)')
    for k in range(5):
        line(f'{k} {BAND[k]}', *g(lambda x: (x['band'].get(k) or x['band'].get(str(k)) or {}).get('loss')))
        line('    n', *g(lambda x: (x['band'].get(k) or {}).get('n')))
    print(' 길이 중앙값')
    for k in ('all', 'loss', 'win', 'p90', 'p99', 'ge60', 'ge90'):
        line(k, *g(lambda x: x['len'].get(k)))
    print(' 구간별 패배 건수 · 표준오차 %p (D38)')
    for k in range(5):
        line(f'{k} {BAND[k]} 진 판', *g(lambda x: (x['band'].get(k) or {}).get('lossN')))
        line('    se', *g(lambda x: (x['band'].get(k) or {}).get('se')))
    if o2:
        a4, b4 = (o['band'].get(4) or {}).get('loss'), (o2['band'].get(4) or {}).get('loss')
        if a4 is not None and b4 is not None:
            print(f"  압도 문 (+0.3%p 이내): {b4 - a4:+.2f}%p → {'통과' if b4 - a4 <= 0.3 else '넘음'}")
    print(' 본대 규모별 패배율 (n)')
    for k in ('1', '2-3', '4-5', '6+'):
        line(k, *g(lambda x: (x['heads'].get(k) or {}).get('loss')))
        line('    n', *g(lambda x: (x['heads'].get(k) or {}).get('n')))
    print(' 승/패 · 끝 · 계약 목표')
    for k in sorted(set(o['cross']) | set((o2 or {}).get('cross', {}))):
        line(k, *g(lambda x: x['cross'].get(k, 0)))
    line('행군가 발동', *g(lambda x: x.get('march')))
    print(' 별(★)마다 패배율')
    for s in sorted(set(o['star']) | set((o2 or {}).get('star', {}))):
        line(f'★{s}', *g(lambda x: (x['star'].get(s) or {}).get('loss')))
    print(' 나눠 보기 (패배율 / n)')
    for k in o['split']:
        line(k, *g(lambda x: x['split'][k]['loss']))
        line('    n', *g(lambda x: x['split'][k]['n']))
    print(' 억울함')
    for k in o['unfair']:
        line(k, *g(lambda x: x['unfair'][k]))
    line('진 판 끝', *g(lambda x: x['lossEnds']))
    line('결과 비율', *g(lambda x: {k: round(v, 1) for k, v in x['outcome'].items()}))
    line('우리 무리 물러난 까닭', *g(lambda x: x['routWhy'][0]))
    line('적 무리 물러난 까닭', *g(lambda x: x['routWhy'][1]))
    for k in ('s0', 'how', 'cowards', 'explained', 'causeLoss0'):
        if k in o or (o2 and k in o2):
            line(k, *g(lambda x: x.get(k)))
    if 'cause' in o or (o2 and 'cause' in o2):
        line('원인 (판당 합) 우리', *g(lambda x: (x.get('cause') or {}).get(0)))
        line('원인 (판당 합) 적', *g(lambda x: (x.get('cause') or {}).get(1)))
    for k in ('hero710', 'star710', 'timeout', 'routAhead', 'agree', 'pairEnds', 'pairCapQuick'):
        if k in o or (o2 and k in o2):
            line(k, *g(lambda x: x.get(k)))
    for oo in (o, o2):
        if oo and oo.get('pair'):
            print(f" 같은 편성 짝 비교 ({oo['dir']}): 구간 n 옛패%→새패% 승→패 패→승 대승[옛,새] 보수단위[옛,새] 진판보수단위 오름/내림 길이 진판길이 전멸 금화[옛,새]")
            for k, v in oo['pair'].items():
                nm = BAND[k] if isinstance(k, int) else '전체'
                print(f"  {nm:<4} {v['n']:>5} {fmt(v['oldLoss'])}→{fmt(v['newLoss'])}  {v['w2l']:>3} {v['l2w']:>3}  {v['great']}  {v['ru']} {v['ruLoss']} {v['ruUp']}/{v['ruDown']} {v['len']} {v['lenLoss']} {v['wipe']} {v['gold']}")
    if 'end' in o:
        e = o['end']
        print(' 게임 끝:', {k: e[k] for k in ('n', 'over', 'calDefeated', 'failed', 'fallen')})
        print('   calDefDay', e['calDefDay'])
        if o2 and 'end' in o2:
            print(' 게임 끝(2):', {k: o2['end'][k] for k in ('n', 'over', 'calDefeated', 'failed', 'fallen')})
            print('   calDefDay', o2['end']['calDefDay'])


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    os_ = [summary(d) for d in args]
    if '--json' in sys.argv:
        print(json.dumps(os_ if len(os_) > 1 else os_[0], ensure_ascii=False, indent=1, default=str))
    else:
        show(os_[0], os_[1] if len(os_) > 1 else None)
