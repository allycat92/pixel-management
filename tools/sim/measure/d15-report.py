"""Report D15 paired natural progress and captain merit. JSONL carries all raw seeds."""
from collections import Counter
from pathlib import Path
from statistics import median,mean
import json,sys
O=Path(sys.argv[1])
A=(8101,9101)
B=(9001,9101,9801)
MODES=('battle','roll')
def load(m,a,b):
    zs=[json.loads(x) for t in range(b,b+48,6) for x in (O/f'M-{a}-{m}-{t}.jsonl').read_text().splitlines()]
    assert len(zs)==48 and all((r['seed'],r['mode'],r['arm'])==(b+i,m,a) for i,r in enumerate(zs))
    return zs
def med(a):return median(a) if a else None
def fmt(v):return '—' if v is None else f'{v:g}'
def at(r,d):return r['gold'].get(str(d))
def gold(zs,d):return [v for r in zs if (v:=at(r,d)) is not None]
def gold_carried(zs,d):return [at(r,d) if at(r,d) is not None else r['end']['gold'] for r in zs]
def win(zs,k):
    ns=[r['band'].get(str(k),[0,0]) for r in zs]
    w,n=(sum(x[i] for x in ns) for i in range(2))
    assert 0<=w<=n
    return f'{w}/{n} ({w/n:.1%})' if n else '—'
def endings(zs):return ', '.join(f'{k} {v}' for k,v in sorted(Counter(r['end']['kind'] for r in zs).items()))
def rank(zs,k):return [v for r in zs if (v:=r['end']['rankAt'].get(k)) is not None]
def phase(zs,k):return [v for r in zs if (v:=r['phases'].get(k)) is not None]
def window(xs):return f'{fmt(med(xs))} (n={len(xs)})'
def join_stats(zs,t=None):
    rec=[j for r in zs for j in r['joined'] if t is None or j['tier']==t]
    return [len(rec),sum(j['vet'] for j in rec),sum(j['vetCash']>0 for j in rec),sum(j['vetCash'] for j in rec),sum(j['gear'] for j in rec),sum(j['rep'] for j in rec),sum(j['level']-j['base'] for j in rec)]
def gate(x,y):
    # Compare population medians, explicitly show paired survivors and carry-forward checks as sensitivity.
    end=median([r['end']['day'] for r in y])-median([r['end']['day'] for r in x])
    pairs=[(at(a,120),at(b,120)) for a,b in zip(x,y) if at(a,120) is not None and at(b,120) is not None]
    mu,nu=[med([p[i] for p in pairs]) for i in range(2)]
    gold0=med(gold(x,120)); gold1=med(gold(y,120))
    pct=lambda a,b:None if a is None or b is None or a<=0 else 100*(b/a-1)
    actual=pct(gold0,gold1)
    paired=pct(mu,nu)
    carried=pct(median(gold_carried(x,120)),median(gold_carried(y,120)))
    return end,actual,paired,carried,len(pairs),end< -10 or any(v is not None and v>15 for v in (actual,paired,carried))
def ev(r,k,x):
    return any(y[1]==x and not(y[0]==r['terminal'] and y[2]=='checkCaptains' and y[3]) for y in r['event'][k])
def counts(zs,k):
    return (sum(ev(r,k,'pursuing') for r in zs),sum(ev(r,k,'joined') for r in zs),sum(ev(r,k,'joined') and not ev(r,k,'pursuing') for r in zs))
def cls(n,t):
    lo,hi={1:(20,48),2:(8,20),3:(3,10),4:(0,3)}[t]
    return '↓' if n<lo else '↑' if n>hi else '안'
def row(*cells):print('| '+' | '.join(map(str,cells))+' |')
def tab(*cells):row(*cells);print('|'+('---|'*len(cells)))
def s(a):return ' / '.join(map(str,a))
def mode_name(m):return '전투' if m=='battle' else '굴림'
N={(m,a,b):load(m,a,b) for m in MODES for a in ('off','on') for b in A}
gates={(m,b):gate(N[m,'off',b],N[m,'on',b]) for m in MODES for b in A}
if '--status' in sys.argv:
    print(json.dumps([(m,b,x) for (m,b),x in gates.items()]));sys.exit()
R={(m,a,b):load(m,a,b) for m in MODES for a in ('off','on') for b in B}
trigger_modes={m for (m,_),gs in gates.items() if gs[-1]}
D={(m,a,b):load(m,a,b) for m in MODES if m in trigger_modes for a in ('no2','no3','no4') for b in A}
K=next(iter(R.values()))[0]['tiers']
print('## D15-captain-merit-economy\n')
print('측정 기준 dda8838fc5a8119797e9000c8b0ab7f2efc8c430. 단별 합류 보상은 제품 기본에서 꺼진 상태 그대로. 게임 파일 수정 없음.\n')
if (O/'decisions.md').is_file():print((O/'decisions.md').read_text().strip())
print('\n### A. 자연 진행과 경제\n')
print('두 코호트 8101–8148·9101–9148, 각 모드·팔 48판, 365일. 금고는 실제 도달판 중앙값; 당일에 끝나면 마지막 금고 포함. D120 공통 생존과 엔딩 금고를 연장한 감도도 나란히 표시. 굴림의 예상 단어는 출격 당시 같은 편성의 전력 예상으로 다시 분류한 참조 열이며, 실제 굴림 성공률 표시와 같지 않다.\n')
tab('모드/묶음/팔','백중','우세','압도','엔딩','D60 금고','D90 금고','D120 금고','종료일','첫 재앙 확인일','C/B/A/S 도달일')
for (m,a,b),x in N.items():
    row(f'{mode_name(m)}/{b}/{a}',*(win(x,k) for k in (2,3,4)),endings(x),*(window(gold(x,d)) for d in (60,90,120)),window([r['end']['day'] for r in x]),window([r['end']['cal'] for r in x if r['end']['cal']]),s(window(rank(x,k)) for k in 'CBAS'))
print()
tab('켜기 비교','종료일 Δ','동일 시드 종료일 Δ 중앙','D120 실제 도달판','D120 같은 생존 쌍','D120 엔딩 금고 연장','문 초과')
for (m,b),(e,a,p,c,n,hit) in gates.items():
    u,v=N[m,'off',b],N[m,'on',b]
    ds=median([y['end']['day']-x['end']['day'] for x,y in zip(u,v)])
    pp=lambda x:'—' if x is None else f'{x:+.1f}%'
    row(f'{mode_name(m)}/{b}',e,ds,pp(a),f'{pp(p)} (n={n})',pp(c),'있음' if hit else '없음')
print()
tab('모드/묶음/켬 단','대장 합류','숙련병','숙소 만원으로 치환','치환 금화 합','이름 있는 장비','명성 합','추가 레벨 합')
for (m,a,b),x in N.items():
    if a!='on':continue
    for t in (1,2,3,4):row(f'{mode_name(m)}/{b}/{t}단',*join_stats(x,t))
    assert all(i==0 for i in join_stats(N[m,'off',b])[1:])
if D:
    print('\n#### 단별 끄기\n')
    print('2/3/4단을 한 번에 하나씩 1단 보상으로 교체. 자연 경로가 달라지므로 제거 팔과 전체 켬의 차이를 보상별 선형 기여로 읽으면 안 된다.\n')
    tab('모드/묶음/끔 단','종료일 Δ(완전 끔 대비)','D120 실제 Δ','D120 공통 생존 Δ','D120 엔딩 금고 연장 Δ')
    for (m,a,b),x in D.items():
        e,y,z,t,n,_=gate(N[m,'off',b],x)
        pp=lambda v:'—' if v is None else f'{v:+.1f}%'
        row(f'{mode_name(m)}/{b}/{a}',e,pp(y),pp(z)+f' (n={n})',pp(t))
else:print('\n종료 −10일 초과 또는 D120 +15% 초과 없음. 단별 끄기 불필요.\n')
print('\n### B. 영입 연쇄\n')
print('9001–9048·9101–9148·9801–9848, 각 모드·팔 48판. 엔딩 당일 checkCaptains 전이 제외. 엔딩 직전 실제 귀환과 부장 직접 영입은 유지. 괄호는 합류가 단 목표보다 아래/위 또는 범위 안. 수치의 앞/뒤는 끔→켬, 전투 본 판정.\n')
for m in MODES:
    print(f'#### {mode_name(m)}\n')
    tab('대장/단',*(str(b)+' 통과·합류' for b in B))
    for k,t in sorted(K.items(),key=lambda z:(z[1],z[0])):
        vals=[]
        for b in B:
            x,y=[counts(R[m,a,b],k) for a in ('off','on')]
            vals.append(f'통과 {x[0]}→{y[0]}, 합류 {x[1]}→{y[1]} ({cls(x[1],t)}→{cls(y[1],t)}; 직접 {x[2]}→{y[2]})')
        row(f'{k}/{t}',*vals)
    print()
tab('모드/묶음','early','mid1','mid2','late')
for m in MODES:
    for b in B:
        row(f'{mode_name(m)}/{b}',*(s(window(phase(R[m,a,b],p)) for a in ('off','on')) for p in ('early','mid1','mid2','late')))
