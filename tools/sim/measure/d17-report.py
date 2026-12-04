"""D17 frozen-offer diagnostic and release gates. Standard library only."""
import json, math, sys
from pathlib import Path
from functools import lru_cache
O=Path(sys.argv[1])
P=('old','new','third')
A=('p35','c4','n2')
K='purifier'
TRIG={
 'stock':'cluster(3,30) + allyLow(0.50)',
 'p35':'cluster(3,30) + allyLow(0.35)',
 'c4':'cluster(4,30) + allyLow(0.50)',
 'n2':'cluster(3,30) + allyLowN(2,0.50)',
}
def row(*a): print('| '+' | '.join(map(str,a))+' |')
def tab(*a):row(*a); print('|'+('---|'*len(a)))
@lru_cache(None)
def js(p):return json.loads((O/p).read_text())
def folder(a,n):return js(f'kit-{K}-{a}-n{n}.json')['out']['stock' if a=='stock' else 'solo']
def team(a,n):
    t=folder(a,n)
    assert t['off']==folder('stock',n)['off'], (a,n,'OFF invariant')
    ref=js(f'kit-control-stock-n{n}.json')['out']['stock']['off']['v']
    return tuple(t[k]['v']/ref for k in ('off','on'))
def measure(a,p):
    x=js(f'kit-{K}-stock-{p}.json')['results']
    y=js(f'kit-{K}-{a}-{p}.json')['results']
    assert len(x)==len(y)==350
    assert [tuple(v[k] for k in ('seed','id','sameKey')) for v in x]==[tuple(v[k] for k in ('seed','id','sameKey')) for v in y]
    z='stock' if a=='stock' else 'solo'
    pairs=[(v,w) for v,w in zip(x,y) if not w['sameKey']]
    assert all(v['arms']['stock']['off']==w['arms'][z]['off'] for v,w in pairs)
    same=[(v['arms']['stock'],w['arms'][z]) for v,w in pairs if w['bandCandidate']==2]
    dom=[w['arms'][z] for _,w in pairs if w['bandCandidate']==4]
    assert same and dom
    off,on=(sum(w[t] for _,w in same) for t in ('off','on'))
    ref=sum(v['on'] for v,w in same)/len(same)
    fire=sum(w['arms'][z]['fire'] is not None for _,w in pairs)
    return dict(n=len(same),off=off,on=on,gap=100*(on-off)/len(same),
        top=sum(w['fire'] is not None for w in dom),den=len(dom),
        delta=100*(on/len(same)-ref),se=100*math.sqrt(ref*(1-ref)/len(same)),
        fire=fire,pooled=len(pairs),shift=sum(v['band']!=w['bandCandidate'] for v,w in pairs))
def arm(a):
    return (team(a,80),team(a,160),[measure(a,p) for p in P])
def needs_boost(z): return all(m['top']/m['den']<=.25 for m in z[2][:2]) and min(z[0][1],z[1][1])<1.25
def decide(z):
    notes=[]
    for n,x in ((80,z[0][1]),(160,z[1][1])):
        if not 1.25<=x<=1.5: notes.append(f'n{n} 팀 {x:.3f} '+('바닥 아래' if x<1.2 else '띠 밖'))
    for p,m in zip(P[:2],z[2]):
        if m['gap']>35: notes.append(f'{p} 갭 +{m["gap"]:.1f}%p')
        bound=m['top']/m['den']
        if bound>.25: notes.append(f'{p} 압도 {bound:.1%}')
        if m['delta'] < -m['se']-1e-12: notes.append(f'{p} 켬 하락 {m["delta"]:.1f}%p (1 SE {m["se"]:.1f})')
    return notes
Z={a:arm(a) for a in ('stock',*A)}
want=[a for a in A if needs_boost(Z[a])]
if '--boost' in sys.argv:
    print(' '.join(want));sys.exit()
for a in want: Z[a+'+dmg3']=arm(a+'+dmg3')
if '--raw' in sys.argv:
    print(json.dumps({a:[*z,decide(z)] for a,z in Z.items()},indent=2))
    sys.exit()

print('## D17-purifier-ult-trigger\n')
print('기준 `eeefc70fc6b341bd0bfc20e4f55cef076cd4978a`. 레오폴트 기존 궁극기 피해 ×2.8 및 뒤불 ×1.6. 게임 코드 수정 없음.\n')
tab('후보','판정','발동 조건','첫 피해','후보 fire','근거')
for a,z in Z.items():
    n=decide(z)
    f,d=(sum(m[k] for m in z[2]) for k in ('fire','pooled'))
    row(a,'현행(비교)' if a=='stock' else '안 됨' if n else '받음',TRIG[a.split('+')[0]],'3.0' if '+' in a else '2.8',
        f'{f/d:.3f} ({f}/{d})','; '.join(n) if n else '옛·새 두 후보 묶음과 L20 팀 기준 모두 통과')
print()
print((O/'decision.md').read_text().strip())
print('\n### 팀 지표와 고정 후보 비교\n')
print('L20 동일 균형 셸에서 적 체력의 50% 승률 지점을 대조군으로 나눔. 옛·새 두 묶음이 본 판정, 셋째는 참고. 봉인된 3개 풀의 24개 원시 파일 MD5 검증. 풀마다 5개 예상 띠×초/후기의 최대 35개, 350개 고정 표본에서 동일 궁극기 중복 제외. 원래 의뢰·자리·상대·시드는 같고 후보 대장만 대입. 백중과 압도는 그 후보의 궁극기 끔 예상 기준. 현행 켬 Δ도 후보의 동일 백중 표본에서 비교했고, 현행 비율 1 SE 이상 하락을 불통과로 봄. fire는 이 고정 표본의 합산 기술값이지 실제 플레이 발생률 추정이 아님. 궁극기 조건만 바꾸므로 OFF 승패는 모든 대응 후보에서 동일함을 검사.\n')
tab('후보','n80 끔→켬','n160 끔→켬')
for a,z in Z.items():row(a,*('→'.join(f'{v:.3f}' for v in w) for w in z[:2]))
print()
tab('후보/묶음','백중 끔→켬','갭 %p','압도 발동','현행 켬 Δ %p (1 SE)','예상 띠 이동','전체 발동')
for a,z in Z.items():
    for p,m in zip(P,z[2]):
        row(f'{a}/{p}',f'{m["off"]}→{m["on"]}/{m["n"]}',f'{m["gap"]:+.1f}',
            f'{m["top"]}/{m["den"]} ({m["top"]/m["den"]:.1%})',f'{m["delta"]:+.1f} ({m["se"]:.1f})',
            m['shift'],f'{m["fire"]}/{m["pooled"]}')
print(f'\n후속 피해 ×3.0 실행 후보: {", ".join(want) or "없음"} (옛·새 압도 ≤25%지만 팀 켬 1.25 미달인 경우만).')
