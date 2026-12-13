#!/usr/bin/env python3
"""M1 손잡이 훑기 요약 (tools/sim/measure/m1-sweep.cjs 결과). 같은 편성 짝: 옛 규칙(old) 과 손잡이 묶음(variant)마다.

  python3 tools/sim/measure/m1-sweep-summary.py <dir> [--band-only]

열: 구간별 패배율(옛 → 새)·승→패/패→승, 길이 중앙값(전체·진 판), 대승, 전멸/진 판, 대장 3초 70% 무너짐, 진 판 끝(후퇴/패주/시간),
체력 앞서는데 패주, 발라드 중 무너짐, 설명 안 되는 무너짐, 보수 단위 평균(전체·우세·압도), 보스·언데드·★7~10 영웅전 패배율.
"""
import glob
import json
import os
import statistics
import sys

BAND = ['무모', '열세', '백중', '우세', '압도']


def load(d):
    R = []
    for f in sorted(glob.glob(os.path.join(d, 's*.jsonl'))):
        with open(f) as fh:
            R += [json.loads(x) for x in fh if x.strip()]
    return R


def lost(x):
    return x['w'] != 0


def capq(x):
    c = x.get('coll')
    return bool(lost(x) and c and c['cap0'] is not None and c['t'] - c['cap0'] <= 3 and c['hp'] >= 70)


def pct(a, n):
    return 100.0 * a / n if n else float('nan')


def stats(rows, key):
    get = (lambda r: r['old']) if key == 'old' else (lambda r: r['v'][key])
    X = [get(r) for r in rows]
    L = [x for x in X if lost(x)]
    C = [x for x in L if x.get('coll')]
    o = {'n': len(X), 'loss': pct(len(L), len(X)), 'lossN': len(L)}
    for k in range(5):
        bs = [get(r) for r in rows if r['band'] == k]
        o[f'b{k}'] = pct(sum(1 for x in bs if lost(x)), len(bs)) if bs else None
        o[f'n{k}'] = len(bs)
        if key != 'old':
            o[f'w2l{k}'] = sum(1 for r in rows if r['band'] == k and not lost(r['old']) and lost(get(r)))
            o[f'l2w{k}'] = sum(1 for r in rows if r['band'] == k and lost(r['old']) and not lost(get(r)))
    o['len'] = statistics.median([x['t'] for x in X]) if X else None
    o['lenL'] = statistics.median([x['t'] for x in L]) if L else None
    o['mean'] = statistics.mean([x['t'] for x in X]) if X else None
    o['meanL'] = statistics.mean([x['t'] for x in L]) if L else None
    o['great'] = pct(sum(1 for x in X if x['o'] == 'great'), len(X))
    o['wipe'] = pct(sum(1 for x in L if x['sd'] == 0), len(L))
    o['capq'] = pct(sum(1 for x in C if capq(x)), len(C))
    o['capqN'] = [sum(1 for x in C if capq(x)), len(C)]
    # 둘 이상 살아 있는데 대장이 쓰러지고 3초 안에 무너짐 (혼자 남은 마지막 한 명이 물러난 판을 뺀 것 — 옛 측정의 「멀쩡한 무리가 대장을 잃고 흩어짐」)
    o['capq2'] = pct(sum(1 for x in C if capq(x) and x['coll'].get('n', 2) >= 2), len(C))
    o['ends'] = {e: sum(1 for x in L if x['end'] == e) for e in ('retreat', 'rout', 'wipe', 'time')}
    o['routAhead'] = sum(1 for x in L if x['end'] == 'rout' and x['keep'][0] > x['keep'][1])
    o['ballad'] = sum(1 for x in C if x['coll'].get('ballad'))
    o['unexpl'] = sum(1 for x in C if key != 'old' and not x.get('zero') and not x.get('lone'))
    o['ru'] = statistics.mean([x['ru'] for x in X]) if X else None
    for k in (3, 4):
        xs = [get(r)['ru'] for r in rows if r['band'] == k]
        o[f'ru{k}'] = statistics.mean(xs) if xs else None
    o['ruL'] = statistics.mean([x['ru'] for x in L]) if L else None
    o['gold'] = sum(get(r)['ru'] * (r.get('reward') or 0) for r in rows)
    for nm, f in (('boss', lambda r: r['boss']), ('undead', lambda r: r['undead']), ('flAll', lambda r: r['flAll']), ('hero710', lambda r: r['hero'] and 7 <= (r['star'] or 0) <= 10),
                  ('s710', lambda r: 7 <= (r['star'] or 0) <= 10), ('h1', lambda r: r['heads0'] <= 1), ('h23', lambda r: 2 <= r['heads0'] <= 3)):
        bs = [get(r) for r in rows if f(r)]
        o[nm] = pct(sum(1 for x in bs if lost(x)), len(bs)) if bs else None
        o[nm + 'N'] = len(bs)
    o['time'] = sum(1 for x in X if x['end'] == 'time')
    return o


def f1(v):
    return '-' if v is None else f'{v:.1f}' if isinstance(v, float) else str(v)


if __name__ == '__main__':
    d = sys.argv[1]
    rows = load(d)
    if not rows:
        sys.exit('no rows')
    keys = ['old'] + list(rows[0]['v'].keys())
    S = {k: stats(rows, k) for k in keys}
    print(f'{d}: {len(rows)} battles (same specs)')
    hdr = ['loss', 'b0', 'b1', 'b2', 'b3', 'b4', 'len', 'lenL', 'mean', 'meanL', 'great', 'wipe', 'capq', 'capq2', 'routAhead', 'ballad', 'unexpl', 'ru', 'ru3', 'ru4', 'ruL', 'boss', 'undead', 'hero710', 'h1', 'time']
    print('variant'.ljust(14) + ''.join(h.rjust(8) for h in hdr))
    for k in keys:
        print(k[:14].ljust(14) + ''.join(f1(S[k][h]).rjust(8) for h in hdr))
    print('  flips w2l/l2w per band (판이 있는 구간만) · ends(retreat/rout/wipe/time) · gold')
    for k in keys[1:]:
        s = S[k]
        fl = '  '.join('%s %d/%d' % (BAND[b], s['w2l%d' % b], s['l2w%d' % b]) for b in range(5) if S['old']['n%d' % b])
        print(f"  {k[:14]:<14} {fl}  {s['ends']}  gold {s['gold']:.0f} (old {S['old']['gold']:.0f})  capq {s['capqN']}")
    print(f"  n per band: {[S['old'][f'n{k}'] for k in range(5)]}  boss {S['old']['bossN']} undead {S['old']['undeadN']} hero710 {S['old']['hero710N']} h1 {S['old']['h1N']}")
