"""D19 independent matched campaign, price-only and scenario tables."""
import json, math, re, sys
from collections import Counter
from functools import lru_cache
from pathlib import Path
from random import Random
from statistics import median, mean

O=Path(sys.argv[1])
B=(1001,2001,3001,4001,5001)
S=[s for k in B for s in range(k,k+48)]
END_FAIL={'darkness','bankrupt','empty'}
GR='EDCBAS'
TG={'none':'평범','brave':'좋은','sturdy':'좋은','lucky':'좋은','genius':'좋은',
    'greedy':'거래형','diligent':'거래형','coward':'나쁨','lazy':'나쁨'}
TP={'none':55,'brave':6.25,'sturdy':6.25,'lucky':6.25,'genius':6.25,'greedy':6,'diligent':6,'coward':4,'lazy':4}
GP=dict(zip(GR,[5,20,40,25,8,2]))
LOHI={1:(20,48),2:(8,20),3:(3,10),4:(0,3)}
def row(*a):print('| '+' | '.join(map(str,a))+' |')
def tab(*a): row(*a); print('|'+('---|'*len(a)))
def num(x,p=1):return '—' if x is None else f'{x:,.{p}f}'
def pc(k,n):return f'{100*k/n:.2f}%' if n else '—'
def quant(xs,p):
    ys=sorted(xs); t=p*(len(ys)-1); i=int(t)
    return ys[i]+(t-i)*(ys[min(i+1,len(ys)-1)]-ys[i])
@lru_cache(None)
def load(mode,arm,partial=False):
    r=[]
    for seed in S:
        p=O/f'sample-{mode}-{arm}-{seed}.jsonl'
        if partial and not p.is_file():continue
        x=json.loads(p.read_text());assert (x['seed'],x['mode'],x['arm'])==(seed,mode,arm)
        assert len(x['tiers'])==30 and len({h[0] for h in x['hires']})==len(x['hires'])
        r.append(x)
    return r
def pairs(a,b,key):
    x={r['seed']:key(r) for r in a};y={r['seed']:key(r) for r in b}
    return [(x[k],y[k]) for k in sorted(x.keys()&y.keys()) if x[k] is not None and y[k] is not None]
def paired(a,b,key,relative=True,seed=19041):
    v=pairs(a,b,key)
    if not v:return '—'
    va,vb=zip(*v);na=len(v);rnd=Random(seed)
    def stat(x,y):
        m=median(x); d=median(y)-m; return (100*d/m if m else 0) if relative else d
    point=stat(va,vb);z=[]
    if na<8:return f'{point:+.2f}, n={na}; CI 생략(표본 부족)'
    for _ in range(2000):
        ix=rnd.choices(range(na),k=na)
        z.append(stat([va[i] for i in ix],[vb[i] for i in ix]))
    u='%' if relative else ''
    return f'{point:+.2f}{u} [{quant(z,.025):+.2f},{quant(z,.975):+.2f}], n={na}'
def fish(a,b,na,nb):
    k=a+b
    return sum(math.comb(nb,j)*math.comb(na,k-j) for j in range(b,min(nb,k)+1) if 0<=k-j<=na)/math.comb(na+nb,k)
def binary(a,b,key):
    na=len(a);nb=len(b);aa=sum(key(x) for x in a);bb=sum(key(x) for x in b)
    x=pairs(a,b,key);r=sum(f and not t for f,t in x);s=sum(t and not f for f,t in x);n=r+s
    m=sum(math.comb(n,k) for k in range(s,n+1))/2**n
    return (f'{aa}/{na} → {bb}/{nb}',f'{fish(aa,bb,na,nb):.4f}',f'{r}/{s} (p={m:.4f})')
def wealth(r,d):return r['gold'].get(str(d))
def tenure(a,b,key):
    out=[]
    for arm in (a,b):
        vs=[v for x in arm if (v:=key(x)) is not None]
        out.append(f'{num(median(vs) if vs else None)} (n={len(vs)})')
    return (*out,paired(a,b,key,False))
def campaign(mode):
    a,b=(load(mode,x) for x in ('off','on'))
    print(f'### A. {mode} {len(a)}쌍'+(' (본 판정)' if mode=='battle' else ' (참고)')+'\n')
    tab('지표','끔','켬','짝 Δ (95% CI)')
    for d in (60,90,120):
        f=lambda r:wealth(r,d)
        fna,fnb=(list(filter(lambda v:v is not None,map(f,x))) for x in (a,b))
        row(f'D{d} 금고 중앙',f'{num(median(fna))} (n={len(fna)})',f'{num(median(fnb))} (n={len(fnb)})',paired(a,b,f))
    row('종료일',*tenure(a,b,lambda r:r['day']))
    row('첫 일반 대원 전직일',*tenure(a,b,lambda r:r['first']['promote']))
    row('첫 일반 대원 L20일',*tenure(a,b,lambda r:r['first']['L20']))
    print()
    tab('꼬리','끔 → 켬','피셔 단측 p (증가)','짝 개선/악화 (정확 단측 p)')
    for k,f in (('패배 엔딩',lambda r:r['ending'] in END_FAIL),('200일 초과',lambda r:r['day']>200)):
        row(k,*binary(a,b,f))
    for d in (60,90,120):
        f=lambda r:wealth(r,d)
        a1,b1=([v for r in x if (v:=f(r)) is not None] for x in (a,b))
        row(f'D{d} 금화 <500',f'{sum(x<500 for x in a1)}/{len(a1)} → {sum(x<500 for x in b1)}/{len(b1)}','—','—')
        if d==90:row('D90 하위 10%',f'{num(quant(a1,.10))} → {num(quant(b1,.10))}','—','—')
    print('\n엔딩별 '+ ' / '.join(', '.join(f'{k} {n}' for k,n in sorted(Counter(r['ending'] for r in arm).items())) for arm in (a,b))+'.\n')
    tab('고용·주급 (일반 대원)','끔 판당 평균','켬 판당 평균')
    for k,f in [('실제 모집소 고용 수',lambda r:len(r['hires'])),('실제 고용비 합',lambda r:sum(h[6] for h in r['hires'])),('정산일 주급 청구액 합',lambda r:r['wage']['bill']),('종료 때 주급 합',lambda r:r['rosterWage']),('급료 부족 주 수(전체 정산)',lambda r:r['wage']['short'])]:
        row(k,*(num(mean(map(f,z)),2) for z in (a,b)))
    if mode=='battle':
        row('실전 승률 (승/출전)',*(f'{pc(sum(r["battles"]["wins"] for r in z),sum(r["battles"]["n"] for r in z))} ({sum(r["battles"]["wins"] for r in z)}/{sum(r["battles"]["n"] for r in z)})' for z in (a,b)))
    else:
        row('굴림 의뢰 성공률',*(f'{pc(sum(r["completed"] for r in z),sum(r["completed"]+r["failed"] for r in z))}' for z in (a,b)))
    h=[h for r in b for h in r['hires']]
    print(f'\n켬 실제 모집소 굴림 n={len(h)}. 시작 대원·정예·대장 제외.\n')
    tab('분포','설계','실측 (건수)')
    for title,vals,idx,key in [('자질',GP,4,lambda a:a),('특성 무리',{'평범':55,'좋은':25,'거래형':12,'나쁨':8},5,lambda a:TG[a]),('특성 상세',TP,5,lambda a:a)]:
        xs=Counter(key(u[idx]) for u in h)
        for k,g in vals.items():row(title+' '+k,f'{g:g}%',f'{pc(xs[k],len(h))} ({xs[k]})')
    print()
    tab('도달 레벨/자질','끔 n / 평균 능력 합','켬 n / 평균 능력 합','켬 힘·민·지·체 평균')
    def stats(z,l,g):
        cols=[r['milestones'][str(l)].get(g,[0]*6) for r in z]
        n,*ts=map(sum,zip(*cols))
        return n,sum(ts[:4])/n if n else None,[t/n for t in ts[:4]] if n else None
    for l in (10,20):
        for g in GR:
            no,so,_=stats(a,l,g);nn,sn,ts=stats(b,l,g)
            if not(no or nn):continue
            row(f'L{l}/{g}',f'{no} / {num(so)}',f'{nn} / {num(sn)}',' / '.join(num(x) for x in ts) if ts else '—')
    print()
    tab('대장 단별','실제 합류 수 끔→켬','목표 밖 대장×블록 끔→켬')
    for t,(lo,hi) in LOHI.items():
        keys=[k for k,ti in a[0]['tiers'].items() if ti==t]
        hold=[]
        for arm in (a,b):
            n=sum(j[1]==t for r in arm for j in r['joined'])
            outside=0
            for k in B:
                count=Counter(j[0] for r in arm if k<=r['seed']<k+48 for j in r['joined'])
                outside+=sum(not(lo<=count[x]<=hi) for x in keys)
            hold.append((n,outside))
        row(f'{t}단 ({lo}–{hi}/48)',f'{hold[0][0]}→{hold[1][0]}',f'{hold[0][1]}→{hold[1][1]} / {5*len(keys)}')
    if mode=='battle':
        print()
        tab('판정 바뀐 대장 (시작 시드)','끔→켬 합류/48','목표')
        for k in B:
            c,d=(Counter(j[0] for r in z if k<=r['seed']<k+48 for j in r['joined']) for z in (a,b))
            for name,t in a[0]['tiers'].items():
                lo,hi=LOHI[t]
                if (lo<=c[name]<=hi)!=(lo<=d[name]<=hi):row(f'{name} ({k})',f'{c[name]}→{d[name]}',f'{lo}–{hi}')
    print()
    return a,b

if '--status' in sys.argv:
    for mode in ('battle','roll'):
        for arm in ('off','on'):print(mode,arm,len(load(mode,arm,True)))
    sys.exit()
if '--raw' in sys.argv:
    for mode in ('battle','roll'):
        a,b=(load(mode,x) for x in ('off','on'))
        print(mode, 'D90',*(median(v) for z in (a,b) if (v:=[r['gold']['90'] for r in z if '90' in r['gold']])),
              paired(a,b,lambda r:wealth(r,90)),'fail',binary(a,b,lambda r:r['ending'] in END_FAIL),
              'tail',binary(a,b,lambda r:r['day']>200),
              'battle',[(sum(r['battles']['wins'] for r in z),sum(r['battles']['n'] for r in z)) for z in (a,b)])
    sys.exit()

@lru_cache(None)
def js(p):return json.loads((O/p).read_text())
def value_data():
    d=js('value.json')
    U=d['units'];assert len(U)==56 and all(v['total']['n']==d['n'] for v in U)
    return d,U
def metrics(z):
    n=sum(u['total']['n'] for u in z)
    out={k:sum(u['total'][k] for u in z)/n for k in ('wins','kills','alive','standing','dealt','healed')}
    out.update({k:mean(f(u) for u in z) for k,f in
                (('power',lambda u:u['power']),('ability',lambda u:sum(u['ability'])),('wage',lambda u:u['wage']),('actual',lambda u:u['initial']['actual']))})
    return out
def prices_for(T,g,tr,arm='base'):
    return [t.get(arm,t['base']) for t in T if (t['trait']==tr and (t['apt']==g or g is None))]
def value_table():
    d,U=value_data();T=d['prices'];n=d['n']
    print(f'### B. 고용비·특성: 비용만 바꾼 반사실\n')
    print(f'전사·궁수·성직자·마법사 각각 {n}개 동일 시드. 같은 5인 편성에서 일반 대원 한 명만 바꾸고 무장 없는 L20, 합법 전직 단계, 동일 상대, 궁극기 끔. 처치·생존은 바꾼 대원 한 명(퇴각자는 생존에 포함), 피해·치유 보조 숫자도 기록. 능력 합은 장비 없는 힘+민첩+지력+체력. 이 고정 전투에서 같은 결과는 장기 훈련·회복·불화·임무 보수까지 같다는 뜻이 아니다.\n')
    print('신병 몸값은 실제 `hireCost`로 계산한 **P2 가상 가격**; P1에서 실제 내는 금화는 C 단추값. 효율은 금화 100당, `몸값+L20 1주 주급`으로 표준화(뒤에 8주 민감도). 「금화당 B+」는 각 특성의 모집 분포를 고정, B/A/S 35% ÷ 전체 자질의 기대 몸값+주급이다.\n')
    tab('특성·가격안 (C 기준 결과)','몸값 / L20 주급','L20 능력 합','전투 승률 / 생존','처치 / 피해 / 치유','능력 / 처치 / 생존(100g)','B+ (100g, 1주 / 8주)')
    TBASE=grades=d['grades']
    cand={'diligent':('diligent115','diligent130'),'lazy':('lazy080',),'coward':('bad080',)}
    for tag in d['weights']:
        z=[u for u in U if u['apt']=='C' and u['trait']==tag];m=metrics(z)
        for arm in ('base',*cand.get(tag,())):
            c=mean(prices_for(T,'C',tag,arm));cw=c+m['wage']
            eg=sum(d['grades'][g]['w']*mean(prices_for(T,g,tag,arm))/100 for g in GR)
            label=tag if arm=='base' else {'diligent115':'성실 ×1.15','diligent130':'성실 ×1.30','lazy080':'게으름만 ×0.80','bad080':'나쁜 무리 ×0.80 (겁쟁이도)'}[arm]
            row(label,f'{num(c)}/{num(m["wage"])}',num(m['ability']),
                f'{m["wins"]:.1%}/{m["alive"]:.1%}',f'{m["kills"]:.2f}/{m["dealt"]:.0f}/{m["healed"]:.0f}',
                f'{100*m["ability"]/cw:.2f}/{100*m["kills"]/cw:.3f}/{100*m["alive"]/cw:.3f}',
                f'{35/(eg+m["wage"]):.3f}/{35/(eg+8*m["wage"]):.3f}')
    print()
    tab('자질','설계 능력 / 가격 배율','몸값 / L20 주급','L20 능력 합','전투 승률 / 생존','처치 / 피해 / 치유','능력 / 처치 / 생존(100g)','B+ (100g, 1주 / 8주)')
    for g in GR:
        z=[u for u in U if u['apt']==g and u['trait']=='none'];m=metrics(z)
        c=mean(prices_for(T,g,'none'));cw=c+m['wage']
        row(g,f'{TBASE[g]["mul"]:g}/{TBASE[g]["cost"]:g}',f'{num(c)}/{num(m["wage"])}',num(m['ability']),
            f'{m["wins"]:.1%}/{m["alive"]:.1%}',f'{m["kills"]:.2f}/{m["dealt"]:.0f}/{m["healed"]:.0f}',
            f'{100*m["ability"]/cw:.2f}/{100*m["kills"]/cw:.3f}/{100*m["alive"]/cw:.3f}',
            f'{100*(g in "BAS")/cw:.3f}/{100*(g in "BAS")/(c+8*m["wage"]):.3f}')
    print()
def clans():
    d=js('clans.json')
    print('### C. 켬 endings 실패: 산의 문 시나리오 전제\n')
    groups={(r['on'],r['seed']):r for r in d['actual']}
    bad=[x for x in d['actual'] if x['variant']=='rise' and x['after']['calamity']!='beasts']
    assert len(bad)==1
    r=bad[0];c=groups[False,r['seed']];assert r['on'] and r['seed']==1003
    tab('팔 / 시드 / 시험일','시작 재앙 (발동일)','이미 토벌','산의 문 개방 가능','실행 뒤 재앙 / 봉인 / 공명')
    for key,x in [('끔',c),('켬',r)]:
        b,a=x['before'],x['after']
        row(f'{key} / {x["seed"]} / D{b["day"]}',f'{b["calamity"] or "없음"} ({b["calamityDay"] or "—"})',
            str(b['calamityDefeated']),str(b['canBreak']),f'{a["calamity"]} / {a["seals"]["dragonpact"]["result"]} / {a["resonance"]}')
    print()
    e=next(x for x in r['events'] if x['key']=='drownedbell')
    print(f'켬 시드 1003의 자연 진행에서 D{e["after"]["day"]} 도시 연합({e["by"]}) 익사한 종 봉인이 먼저 깨져 `deep` 대두. D30 산의 문은 `sealCanBreak=false`인 상태에서 `breakSeal`되어 정상적으로 `resonance`로 기록한다. 다른 rise 켬 시드(1000·1006), 대응 끔 세 시드, 그리고 재앙 없는 초기 상태 대조 켬·끔은 모두 `beasts` 대두. 시나리오가 D30에 기존 재앙이 없다고 가정한 것이 원인. 게임 규칙 오류를 입증하지 않는다. 코드는 수정하지 않았다.\n')
def gates():
    print('### D. 결정성·회귀 문\n')
    expected={'off-plain':'d17b75c54b9e48c1cda3d16283efac56','off-shadowmd5':'d17b75c54b9e48c1cda3d16283efac56','on-plain':'ff4775e6171cbedb77d250ec3e13ce1d'}
    for p,x in expected.items():
        a=(O/f'{p}.txt').read_text().split()[0];assert a==x,(p,x,a);print(f'- {p}: `{a}`.')
    s=(O/'battle.txt').read_text()
    assert re.findall(r'n=(\d+) miss=(\d+) soft=(\d+)',s)==[('100','0','0')]*4
    assert 'formation overlap test:' in s and 'groups, ok' in s
    print('- battle 100: 400전 miss 0·soft 0; '+s.strip().splitlines()[-1]+'.')
    for a in ['off','on']:
        s=(O/f'{a}-shadow.txt').read_text();assert re.search(r'\ball 0\b',s)
        print('- shadow '+a+': '+re.search(r'\((\d+) dispatched\)',s)[1]+'전, 전 검사 0.')
    for p in ['fx','world','off-endings']:
        assert (O/f'{p}.txt').read_text().strip().endswith('all checks passed')
        print('- '+p+': 모든 검사 통과.')
    s=(O/'export.txt').read_text();assert 'ok   js/worlds/v2.js' in s and 'ok   js/worlds/v2_map.js' in s
    print('- export_v2: v2 및 지도 내보내기 일치.')
    s=(O/'on-endings.txt').read_text()
    failures=[x.strip() for x in s.splitlines() if re.search(r'\bFAIL\b',x)]
    print('- on-endings: '+s.splitlines()[-1]+('; '+', '.join(failures) if failures else '')+'.')
    print()

if '--value' in sys.argv:
    value_table();sys.exit()
if '--clans' in sys.argv:
    clans();sys.exit()
if '--gates' in sys.argv:
    gates();sys.exit()
print('## D19-unit-aptitude-traits-on\n')
print('기준 `2ece0a2647d10a62d772302893bb602c3509c7e2`. 게임 코드 변경 없음.\n')
print((O/'decision.md').read_text().strip(),'\n')
print('전투·굴림 각각 1001/2001/3001/4001/5001부터 48시드씩, 동일 시드 끔/켬 총 240쌍. D90 주 지표 CI는 공통 관측 시드를 짝으로 2,000회 뽑아 두 중앙값 변화율의 2.5/97.5 분위수. 종료일·성장일 Δ는 일수 차. 종료 때문에 빠진 날은 0으로 채우지 않음; 비교 표의 n은 관측수. 꼬리는 피셔(악화 단측)와 짝 변화의 정확 검정을 별도 표시.\n')
print('주급 합은 정산일 일반 대원 청구액의 합(실제 전액 지급과 구분), 고용비는 실제 지출. L10/L20은 해당 레벨에 처음 도달한 일반 대원의 능력치 스냅샷(동일 대원 반복 제외). 영입은 실제 합류만 세고, 48시드 블록별 대장마다 목표 밖을 계산한다.\n')
campaign('battle')
campaign('roll')
value_table()
clans()
gates()
print('재현: `JOBS=8 bash tools/sim/measure/d19-run.sh OUT campaign battle`; `JOBS=3 bash ... OUT campaign roll`; `bash ... OUT value 48`; `bash ... OUT clans`; `bash ... OUT gates`; `python3 tools/sim/measure/d19-report.py OUT`. 각 게이트 정확한 명령과 켬 스위치는 d19-run.sh에 있음.')
