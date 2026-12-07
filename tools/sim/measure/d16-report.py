"""D16 fixed-pool kit, recruitment, and paired tail measurements."""
from collections import Counter
from pathlib import Path
from statistics import median
from math import comb, sqrt
from random import Random
import json, sys
from functools import lru_cache

O=Path(sys.argv[1])
M=('battle','roll')
B=(9001,9101,9801)
C=(1001,2001,3001,4001,5001)
P=('old','new','third')
AXES={'purifier':('ult-2.5','burn-2','ult-3'),'censer':('ult-1.1','hp-1.4'),
      'mooncaller':('regen-1.4',),'rootkeeper':('regen-0','basic-1.95')}
CLANS=('liberator','khan','titan')
ELVES=('elfwarden','mooncaller','rootkeeper')
NEW4=('purifier','censer')   # 12-03 새 교단 둘 (D16 원자료: apart 부족 연합 + 엘프)
# 교단 편 묶음은 원자료의 대장 수로 고른다 (sides): 28명 = D16 원자료 (12-03, 새 교단 둘이 양쪽 갈림 모두),
# 30명 = 주인 12-04 「교단 대장을 늘리는걸로」 뒤 (plan §22, 교단 편 대장마다 apart 하나)
def sides(n):
    if n==28:
        return ('saintknight',*NEW4),('inquisitorlord',*NEW4),('saintknight','inquisitorlord',*NEW4)
    assert n==30, n
    return ('saintknight','purifier','censer'),('crusader','inquisitorlord','arbalest'),('saintknight','crusader','inquisitorlord','purifier','censer','arbalest')
C_CLANS,C_ELVES,CHURCH=sides(30)
NAME={'liberator':'카토','khan':'테무르','titan':'우르그','elfwarden':'세레니엘','mooncaller':'이슈린','rootkeeper':'아르보렌',
      'saintknight':'엘리노어','crusader':'콘라트','inquisitorlord':'발타자르','purifier':'레오폴트','censer':'아그네스','arbalest':'힐데가르트'}
NAMES={k:NAME[k] for k in (*CLANS,*ELVES,*CHURCH)}
LOHI={1:(20,48),2:(8,20),3:(3,10),4:(0,3)}
FAIL={'darkness','empty','bankrupt'}

def row(*a): print('| '+' | '.join(map(str,a))+' |')
def tab(*a): row(*a); print('|'+('---|'*len(a)))
def by(a): return '/'.join(map(str,a))
def pct(x): return '—' if x is None else f'{x:+.1f}'
def read(p): return json.loads((O/p).read_text())

@lru_cache(None)
def block(m,a,b):
    zs=[json.loads(x) for t in range(b,b+48,6) for x in (O/f'M-{a}-{m}-{t}.jsonl').read_text().splitlines()]
    assert len(zs)==48 and all((r['seed'],r['mode'],r['arm'])==(b+i,m,a) and len(r['tiers']) in (28,30) for i,r in enumerate(zs))
    return zs

def pool(m,a): return sum((block(m,a,b) for b in C),[])
def evs(r,k):
    return [e for e in r['event'][k] if not(e[0]==r['terminal'] and e[2]=='checkCaptains' and e[3])]
def ev(r,k,x): return any(e[1]==x for e in evs(r,k))
def joins(zs,k): return sum(ev(r,k,'joined') for r in zs)
def cls(n,t):
    lo,hi=LOHI[t]
    return '↓' if n<lo else '↑' if n>hi else '안'
def causes(zs,k):
    c=Counter()
    for r in zs:
        e=evs(r,k)
        if any(z[1]=='joined' for z in e): c['joined']+=1;continue
        if not e: c['unknown']+=1;continue
        _,state,_,_,why=e[-1]
        if state!='lost': c[state]+=1;continue
        if why and '동시 영입 불가' in why:
            # Before pursuit the actual first blocker is named in parentheses; during pursuit only that name is written.
            by=(why.rsplit(' (',1)[-1] if ' (' in why else why)
            hits=[x for x,n in NAMES.items() if by.startswith(n)]
            if len(hits)==1:
                c[hits[0]]+=1
                c['clans' if hits[0] in CLANS else 'elves' if hits[0] in ELVES else 'church']+=1
            else: c['unparsed']+=1
        elif why and ('기한' in why or '공개 후' in why): c['expired']+=1
        else: c['otherLost']+=1
    return c

def kit(k,a,n):
    f=lambda x,y:read(f'kit-{x}-{y}-n{n}.json')['out']['stock' if y=='stock' else 'solo']
    v=f('control','stock')['off']['v']
    t=f(k,a)
    if a.startswith('ult-'): assert t['off']==f(k,'stock')['off'], (k,a,n)
    return [(t[z]['v']/v if t[z]['v'] is not None else None) for z in ('off','on')]

def kit_pool(k,a,p):
    fn=lambda x:read(f'kit-{k}-{x}-{p}.json')['results']
    x=fn('stock');y=x if a=='stock' else fn(a)
    assert len(x)==len(y)==350
    assert [(r['seed'],r['id']) for r in x]==[(r['seed'],r['id']) for r in y]
    z='stock' if a=='stock' else 'solo'
    pairs=[(v,w) for v,w in zip(x,y) if not w['sameKey']]
    if a.startswith('ult-'):
        assert all(v['band']==w['bandCandidate'] and v['arms']['stock']['off']==w['arms']['solo']['off'] for v,w in pairs), (k,a,p)
    same=[(v['arms']['stock'],w['arms'][z]) for v,w in pairs if w['bandCandidate']==2]
    dom=[w['arms'][z] for _,w in pairs if w['bandCandidate']==4]
    ref=sum(v['on'] for v,w in same)/len(same) if same else 0
    se=sqrt(ref*(1-ref)/len(same))*100 if same else 0
    off,on=(sum(w[t] for _,w in same) for t in ('off','on'))
    gap=(on-off)/len(same)*100 if same else None
    d=sum(w['fire'] is not None for w in dom)
    fire=sum(w['arms'][z]['fire'] is not None for _,w in pairs)
    return len(same),off,on,gap,d,len(dom),fire,len(pairs),sum(v['band']!=w['bandCandidate'] for v,w in pairs),100*(on/len(same)-ref) if same else None,se

def gold(r,d): return r['gold'].get(str(d))
def vals(zs,d): return [x for z in zs if (x:=gold(z,d)) is not None]
def quant(xs,p):
    s=sorted(xs)
    t=(len(s)-1)*p
    return s[int(t)]+(t-int(t))*(s[min(len(s)-1,int(t)+1)]-s[int(t)])
def failed(r): return r['end']['kind'] in FAIL
def slow(r): return r['end']['day']>200
def fisher(a,b,n):
    k=a+b
    return sum(comb(n,i)*comb(n,k-i) for i in range(max(a,k-n),min(n,k)+1))/comb(2*n,k)
def paired(x,y,f,change):
    a=[(f(v),f(w)) for v,w in zip(x,y)]
    assert len(x)==len(y) and all(v['seed']==w['seed'] for v,w in zip(x,y))
    a=[(v,w) for v,w in a if v is not None and w is not None]
    n=len(a)
    def stat(s): return change(median(v for v,w in s),median(w for v,w in s))
    rng=Random(161234)
    b=[stat(rng.choices(a,k=n)) for _ in range(2000)]
    return f'{stat(a):+.2f} [{quant(b,.025):+.2f}, {quant(b,.975):+.2f}] (n={n})'

def econ(zs):
    assert all(r['end']['kind'] in FAIL|{'salvation','liberation','hegemony','conquest','running'} for r in zs),Counter(r['end']['kind'] for r in zs)
    missing=[sum(gold(r,d) is None for r in zs) for d in (60,90,120)]
    return (sum(map(failed,zs)),sum(map(slow,zs)),by(missing),
        f'{median(vals(zs,90)):g}',f'{median(vals(zs,120)):g}',f'{median(r["end"]["day"] for r in zs):g}',
        f'{quant(vals(zs,90),.1):g}',by(sum(g<500 for g in vals(zs,d)) for d in (60,90,120)),
        ', '.join(f'{k}:{v}' for k,v in sorted(Counter(r['end']['kind'] for r in zs).items())))

def worse(x,y):
    tiers=x[0]['tiers']
    return [sum(cls(joins(z,k),t)!='안' for k,t in tiers.items()) for z in (x,y)]

def gate():
    x,y=[pool('battle',a) for a in ('off','on')]
    tails=[(sum(map(f,x)),sum(map(f,y))) for f in (failed,slow)]
    recruit=[worse(*(block('battle',a,b) for a in ('off','on'))) for b in B]
    return tails,recruit,any(v>w for w,v in (*tails,*recruit))
if '--status' in sys.argv:
    print(json.dumps(gate()));sys.exit()

print('## D16-new-fork-captains-and-merit-fix\n')
print('검증 기준 `49a630aad68a55f4538718b94e2b3406c173e608`. 게임·봇 정책 파일 변경 없음.\n')
print((O/'decisions.md').read_text().strip())
print('\n### A. 키트 및 발동\n')
print('L20 균형 편성의 적 체력 50% 승률 지점 ÷ 대조군. 고정 후보 풀 archive blob 및 원시 파일 MD5 24/24 일치. 후보는 원본 시드·의뢰·적·파티를 보존하고 선두 대장만 변경. 동일 궁극기 중복 제외. 백중·압도는 각각 해당 시안의 궁극기 끔 편성 예상, 비교용 현행 켬도 같은 백중 표본. Δ 하락이 현행 1 SE 이상이면 유보. 발동 fire는 5예상띠×2시기 제한 표본을 모두 합친 기술값(새 자연 모집 발생률 아님). 셋째 풀은 참고.\n')
tab('대장/축','n80 OFF/ON','n160 OFF/ON','옛/새/셋째 fire')
for k,axes in AXES.items():
    for a in ('stock',*axes):
        v=[kit_pool(k,a,p) for p in P]
        fmt=lambda z:by('—' if i is None else f'{i:.3f}' for i in z)
        row(f'{k}/{a}',fmt(kit(k,a,80)),fmt(kit(k,a,160)), ' · '.join(f'{r[6]}/{r[7]} ({r[6]/r[7]:.3f})' for r in v))
print()
tab('대장/축/풀','백중 OFF→ON','갭 %p','압도 발동','현행 켬→시안 켬 %p (1SE)','예상 띠 이동')
for k,axes in AXES.items():
    for a in ('stock',*axes):
        for p in P:
            n,o,w,g,d,nd,_,_,shift,delta,se=kit_pool(k,a,p)
            row(f'{k}/{a}/{p}',f'{o}→{w}/{n}',pct(g),f'{d}/{nd} ({100*d/nd:.1f}%)' if nd else '—',f'{pct(delta)} ({se:.1f})',shift)
print('\n아르보렌 균형 진단: `'+json.dumps(read('root-trigger.json'),ensure_ascii=False)+'`. 숫자는 조건을 한 번이라도 만족한 판 수. 근접 적 세 명이 반경 40 안 + 자기 체력 ≤75% 필요.\n')
print('### B. 영입·3:3 갈림\n')
print('전투를 본 판정, 굴림을 참고. 표의 통과/합류는 켬과 끔을 따로 표기. 엔딩 당일 checkCaptains 전이만 제외하고 실제 최종 귀환·직접 합류 유지.\n')
K=block('battle','off',B[0])[0]['tiers']
C_CLANS,C_ELVES,CHURCH=sides(len(K))   # 원자료가 28명(D16)이면 그때의 묶음
NAMES={k:NAME[k] for k in (*CLANS,*ELVES,*CHURCH)}
for m in M:
    print(f'#### {m}\n')
    tab('대장/단',*(str(b)+' 끔→켬, 통과/합류' for b in B))
    for k,t in sorted(K.items(),key=lambda z:(z[1],z[0])):
        def cell(b):
            x,y=[block(m,a,b) for a in ('off','on')]
            j0,j1=joins(x,k),joins(y,k)
            return f'{sum(ev(r,k,"pursuing") for r in x)}/{j0} → {sum(ev(r,k,"pursuing") for r in y)}/{j1} ({cls(j0,t)}→{cls(j1,t)})'
        row(f'{k}/{t}',*(cell(b) for b in B))
    print()
anyjoin=lambda r,ks:any(ev(r,k,'joined') for k in ks)
tab('모드/시드/팔','교단 4','부족 3','엘프 3','교단의 부족 갈림 3 ↔ 부족 동시','교단의 엘프 갈림 3 ↔ 엘프 동시','목표 밖')
for m in M:
    for b in B:
        for a in ('off','on'):
            z=block(m,a,b)
            row(f'{m}/{b}/{a}',*(sum(anyjoin(r,x) for r in z) for x in (CHURCH,CLANS,ELVES)),
              sum(anyjoin(r,C_CLANS) and anyjoin(r,CLANS) for r in z),
              sum(anyjoin(r,C_ELVES) and anyjoin(r,ELVES) for r in z),
              sum(cls(joins(z,k),t)!='안' for k,t in K.items()))
print('\n끝 상태/떠난 이유. 막은 대장이 여럿이면 게임이 실제로 표시한 첫 대장으로만 귀속. 그 외 이탈에는 세력 소멸 등이 포함.\n')
tab('모드/시드/팔/대장','부족 차단','엘프 차단','교단 차단','기한','과제 중','의뢰 중','합류','잠김/부장','기타 이탈/미분류','맞수별 차단')
for m in M:
    for b in B:
        for a in ('off','on'):
            for k in (*CHURCH,*CLANS,*ELVES):
                c=causes(block(m,a,b),k)
                row(f'{m}/{b}/{a}/{k}',*(c[x] for x in ('clans','elves','church','expired','challenge','pursuing','joined')),
                    by(c[x] for x in ('locked','foe')),by(c[x] for x in ('otherLost','unparsed','unknown')),
                    ', '.join(f'{x}:{c[x]}' for x in NAMES if c[x]) or '—')
print('\n### C. 보상 안 A·아래 꼬리\n')
print('시드 1001/2001/3001/4001/5001부터 각 48개, 모드·팔당 240판, 최대 365일. D90/D120은 도달판 금고, 조기 종료 제외 수 표기. 금고 500 미만은 실제 도달판을 세며, 엔딩 당일은 마지막 금고 포함. 실패는 암흑·파산·길드 전멸. 피셔 검정은 켬 팔 사건율이 더 높다는 단측; 같은 시드 대비 쌍과 불일치 수는 별도 표시. 95% CI는 공통 도달 시드에서 2000회 짝 부트스트랩 중앙값 변화.\n')
tab('모드/팔','패배','>200일','D60/90/120 조기 종료','D90 금고','D120 금고','종료일','D90 p10','금고 <500 D60/90/120','엔딩')
tails,recruit,needed=gate()
for m in M:
    for a in ('off','on')+ (('no2','no3','no4') if needed and m=='battle' else ()):
        row(f'{m}/{a}',*econ(pool(m,a)))
print()
tab('대조(끄기→대조 팔)','D90 금고 Δ% [95%]','D120 금고 Δ% [95%]','종료일 Δ [95%]','실패 단측 p; 끔만/켬만','>200일 단측 p; 끔만/켬만')
for m in M:
    for a in ('on',)+(('no2','no3','no4') if needed and m=='battle' else ()):
        x,y=pool(m,'off'),pool(m,a)
        rr=lambda v,w:100*(w/v-1)
        fp=lambda f:f'{fisher(sum(map(f,y)),sum(map(f,x)),len(x)):.4f}; '+by((sum(f(v) and not f(w) for v,w in zip(x,y)),sum(f(w) and not f(v) for v,w in zip(x,y))))
        row(f'{m}/off→{a}',*(paired(x,y,lambda r:gold(r,d),rr) for d in (90,120)),
            paired(x,y,lambda r:r['end']['day'],lambda v,w:w-v),fp(failed),fp(slow))
for line in (O/'merit-fixture.jsonl').read_text().splitlines():
    fixture=json.loads(line)
    assert fixture['earnedBefore']==fixture['threshold']-1 and fixture['reachedByNormalPromotion']
print('\n별도 adv 경계 고정 검사: 끔/켬 모두 실제 상급 12명 + 보상 상급 1명은 12/13 불충족, 실제 상급 13번째가 생기면 충족.')
print(f'\n전투 게이트: 실패 및 장기전 끔→켬 {tails}; 영입 범위 밖 끔→켬 {recruit}.')
if needed:
    print('단별 끄기는 2/3/4단을 하나씩 기본 ×1.3 및 추가 보상 없음(완전 끔과 동일한 그 단의 값)으로 교체. 1단은 이미 같은 값. 효과는 영입 경로와 함께 달라지므로 선형 인과 기여가 아님.\n')
    tab('전투 팔','완전 켬 대비 D90 Δ% [95%]','완전 켬 대비 D120 Δ% [95%]','>200일 변화','패배 변화')
    x=pool('battle','on')
    for a in ('no2','no3','no4'):
        y=pool('battle',a)
        row(a,*(paired(x,y,lambda r:gold(r,d),lambda v,w:100*(w/v-1)) for d in (90,120)),
            sum(map(slow,y))-sum(map(slow,x)),sum(map(failed,y))-sum(map(failed,x)))
    print('\n완전 켬과 단별 끄기 중 패배가 있던 시드: 같은 시드의 종료와 D90/D120 금고.\n')
    A=('off','on','no2','no3','no4')
    R={a:{r['seed']:r for r in pool('battle',a)} for a in A}
    bad=sorted({r['seed'] for v in R.values() for r in v.values() if failed(r)})
    tab('시드',*A)
    for seed in bad:
        row(seed,*(f'{(r:=R[a][seed])["end"]["kind"]} D{r["end"]["day"]}, {gold(r,90)}/{gold(r,120)}' for a in A))
