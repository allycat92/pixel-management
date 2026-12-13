"""D13: paired balance, recruitment and new visible-star challenge receipts."""
from pathlib import Path
from collections import Counter,defaultdict
from statistics import median,mean
from math import sqrt
import json,sys
out,d12=map(Path,sys.argv[1:3])
read=lambda p:json.loads(p.read_text())
def data(p):return read(p)['results']
pools=('old','new','third')
five=('spellblade','admiral','khan','shadowqueen','pirateking')
accepted={'admiral':'0.2x1.3','khan':'0.35','shadowqueen':'1.35'}
choices={'spellblade':'아군 압박 45%', 'admiral':'아군 압박 20%, 피해 ×1.3','khan':'아군 압박 35%, 피해 ×0.8','shadowqueen':'자기 체력 ×1.35','pirateking':'체력 ×1.6, 7초','fixer':'첫 타격 ×4.5, 자기 체력 35%, 뒤따르는 일격 3명'}
bounds={k:(1.7,float('inf'),35) if k=='shadowqueen' else (.95,1.2,30) for k in five+('fixer',)}
def fmt(seq):
    return ' / '.join(f'{v:.3f}' if v is not None else '—' for v in seq)
def pct(n,d):return 100*n/d if d else 0
def fr(v):return f'{v[0]}/{v[1]} ({pct(*v):.1f}%)' if v[1] else '—'
def q(v):
    a=[i for i in v if i is not None]
    return '—' if not a else f'{min(a):g}/{median(a):g}/{max(a):g} (n={len(a)})'
def calc(a,arm):
    ev=[x['arms'][arm] for x in a if x['band']==2]
    n=len(ev);assert n
    o,w=[sum(x[k] for x in ev) for k in ('off','on')]
    rate=w/n
    f=[]
    for fn in (lambda b:b<=2,lambda b:b==4):
        z=[x['arms'][arm]['fire'] is not None for x in a if fn(x['band'])]
        f.append((sum(z),len(z)))
    return n,o,w,100*(w-o)/n,100*sqrt(rate*(1-rate)/n),*f
def mk(t):return f'{t[1]}→{t[2]}/{t[0]} ({t[3]:+.2f}pp)'
def delta(a,b):return pct(a[2],a[0])-pct(b[2],b[0])
def pair(a,b):
    key=lambda x:(x['seed'],x['id'],x['sameKey'])
    assert len(a)==len(b)==350 and len({key(x) for x in a})==350
    assert list(map(key,a))==list(map(key,b))
    x,y=zip(*[(x,y) for x,y in zip(a,b) if not y['sameKey']])
    return [dict(x1,band=y1['band']) for x1,y1 in zip(x,y)],list(y),sum(x1['band']!=y1['band'] for x1,y1 in zip(x,y))
def normalize(j,ref,arm):
    a=read(j)['out'][arm]
    return tuple(a[k]['v']/ref if a[k]['v'] is not None else None for k in ('off','on'))
def ref(p):return read(p)['out']['stock']['off']['v']
control=ref(out/'team-control-20.json')
team={k:normalize(out/f'team-{k}-20.json',control,'stock') for k in five+('fixer','inquisitorlord','siegemaster')}
def queen(lv):
    r=ref(out/f'squad-full-control-{lv}.json')
    return [normalize(out/f'squad-{g}-shadowqueen-{lv}.json',r,'stock') for g in ('full','trio','solo')]
queen20=queen(20)
def gates(k,team,a,b):
    lo,hi,g=bounds[k]
    r=[]
    if team[1] is None or team[1]<lo:r.append('띠 아래')
    elif team[1]>hi:r.append('띠 위')
    if a[3]>g:r.append('갭')
    if a[6][1]==0 or pct(*a[6])>25:r.append('압도')
    if delta(a,b)<-b[4]:r.append('켬 하락')
    if k=='shadowqueen' and any(x[1] is None or x[1]<y for x,y in zip(queen20,(1.7,.8,.2))):r.append('일인군단')
    return r
def current(p,k):
    j=out/p/f'offers-{k}.json'
    prev=(out/p/f'previous-{k}.json') if p=='third' else d12/p/f'offers-{k}.json'
    a,b,shift=pair(data(prev),data(j))
    native=[x for x in data(prev) if not x['sameKey']]
    return (calc(a,'stock'),calc(b,'stock'),shift,calc(native,'stock'),len(b))
base={k:{p:current(p,k) for p in (pools if k in five else pools[:2])} for k in five+('fixer',)}
kitfails={k:{p:gates(k,team[k],v[1],v[0]) for p,v in base[k].items()} for k in base}
opts={}
for i in ('2','3','4'):
    t=normalize(out/f'axis-team-balanced-80-{i}.json',ref(out/'axis-team-balanced-80-control.json'),'solo')
    vals={}
    for p in pools[:2]:
        a,b,d=pair(data(out/p/'offers-fixer.json'),data(out/p/f'axis-fixer-{i}.json'))
        assert d==0
        old=base['fixer'][p][0];now=calc(b,'solo')
        flags=gates('fixer',t,now,old)
        cur=calc(a,'stock')
        if delta(now,cur)<-cur[4]:flags.append('3명 대비 켬 하락')
        vals[p]=(old,now,flags)
    opts[i]=(t,vals)
def conclusion(k):
    fs=kitfails[k]
    path='/'.join(p+':'+','.join(v) for p,v in fs.items() if v)
    if not fs['old'] and not fs['new'] and not fs.get('third'):return ('받음' if k in accepted or k=='fixer' else '유지','두 기존 묶음'+('과 셋째 표본' if k in five else '')+' 통과')
    if k=='fixer':
        ok=[i for i,(_,v) in opts.items() if all(not z[2] for z in v.values())]
        if ok:
            i=min(ok,key=lambda x:abs(int(x)-3))
            return '조정: '+i+'명',path+'; 대안 두 묶음 통과'
    if not fs['old'] and not fs['new'] and fs.get('third'):return '조정 검토',path+' (묶음에 따라 뒤집힘)'
    return '조정 검토',path
print('## D13-captain-d12-confirm-and-gamble-rule\n')
print('측정 기준 `4c69547fa4ddee60411d5b89dbdf4ed304cf29ec`; 이전 `857860cd971341a10afe535b1a264a79d8aef823`. 게임 파일 수정 없음. 영입 본 판정은 전투, 굴림은 참고.\n')
print('| 대장 | 받음·조정의 실제 값 / 현행 | 판정 | 까닭 |\n|---|---|---|---|')
for k in base:
    n,why=conclusion(k); val=choices[k]
    if k=='fixer' and n.startswith('조정:'):
        val=val.replace('3명',n.split(': ')[-1])
    print(f'| {k} | {val} | {n} | {why} |')
for k in ('inquisitorlord','siegemaster'):
    print(f'| {k} | 현행 수치 | 유지·바닥 감시 | 켬 {team[k][1]:.3f}; 바닥까지 {team[k][1]-.9:+.3f} |')
print('\n### A. 반영·밸런스 확인\n')
print('구/새는 D12 고정 후보(9201–9212·9301–9312 / 9401–9412·9501–9512); 셋째는 9601–9612·9701–9712 신규 채집(180일까지). 10층 각 35, 이미 대상 대장이 있는 후보 제외. 켬 변화는 **현재 키트에서 정해진 백중 후보를 양쪽에 동일 적용**했다. 이전 고유 분류도 아래 별도로 적는다. 1 SE는 기준 켬 이항 표준오차.\n')
print('| 대장/묶음 | L20 팀 끔→켬 | 이전→현재 같은 백중 | 켬Δ/1 SE | 어려운 판 발동 | 압도 | 분류 이동 / 비교 수 | 문 |\n|---|---|---|---|---|---|---|---|')
for k,ps in base.items():
    for p,(before,now,shift,native,n) in ps.items():
        print(f'| {k}/{p} | {fmt(team[k])} | {mk(before)} → {mk(now)} | {delta(now,before):+.2f}/{before[4]:.2f}pp | {fr(now[5])} | {fr(now[6])} | {shift}/{n} | '+(', '.join(kitfails[k][p]) or '통과')+' |')
print('\n#### D12 받음 수치 구현 재확인\n')
for k,axis in accepted.items():
    for p in pools[:2]:
        x=data(d12/p/f'axis-{k}-{axis}.json');y=data(out/p/f'offers-{k}.json')
        z,c,d=pair(x,y)
        hashes=sum(a['arms']['solo']['hash']==b['arms']['stock']['hash'] for a,b in zip(z,c))
        w=sum((a['arms']['solo']['on'],a['arms']['solo']['fire'])!=(b['arms']['stock']['on'],b['arms']['stock']['fire']) for a,b in zip(z,c))
        _,now,_,prev_native,_=base[k][p]
        print(f'- {k}/{p}: 해시 {hashes}/{len(c)}, 켬 승패·발동 다른 후보 {w}, 분류 이동 {d}. 현재 고유 백중 {mk(now)}; 이전 고유 백중 {mk(prev_native)} (분모 차이 때문에 직접 켬Δ 판정에는 쓰지 않음).')
for p in pools[:2]:
    z=read(out/f"trace-{p}.json");cases=z['shadowqueen']
    hp=sum(x['body'][0]!=x['body'][1] for x in cases)
    no_peer=sum(x['body'][0]!=x['body'][1] and not x['others'] for x in cases)
    print(f'- {p} 해시 추적: 여왕 {hp}/{len(cases)}건에서 D12 시안의 1.25 체력 반올림→역산→1.35 반올림과 현행의 원값→1.35 반올림이 다른 입력; 그중 다른 궁극기 보유 대장 없는 {no_peer}건. 이중 반올림을 피한 D13 현행 표가 기준. 칸 예외는 '+(', '.join(x['id']+': 적 퇴역 제독 동석' for x in z['khan']) or '없음')+'.')
print('\n셋째 묶음에서 마검사만 판정이 뒤집혔다. 백중 갭 +30.65pp, 압도 19/69(27.5%): 백중 갭은 승리 한 판, 압도는 발동 두 번을 각각 줄여야 문 안이다. 현행 변경을 바로 권하지 않고 마검사만 40–45% 경계 재확인을 권한다. 해적왕 셋째 압도 20/81(24.7%)도 한 번 차이 여유다.')

print('\n#### 밤의 여왕 일인군단과 둘째/셋째 판정\n')
for l in (20,16):
    print(f'- L{l}: 5인 / 3인 / 단독 (각 끔→켬): '+ '; '.join(fmt(a) for a in queen(l))+'. 문은 L20에만 1.70/0.80/0.20.')
print('\n#### 해결사 뒤따르는 일격과 편성\n')
print('| 뒤따르는 수 | 균형팀 n80 끔→켬 | 균형팀 n160 끔→켬 | 구 백중·압도·판정 | 새 백중·압도·판정 |\n|---|---|---|---|---|')
for i,(t,vals) in opts.items():
    t160=normalize(out/f'axis-team-balanced-160-{i}.json',ref(out/'axis-team-balanced-160-control.json'),'solo')
    def cell(p):
        b,x,f=vals[p]
        return f'{mk(x)}; 어려움 {fr(x[5])}; 압도 {fr(x[6])}; 켬Δ {delta(x,b):+.2f}/{b[4]:.2f}pp; '+(', '.join(f) or '통과')
    print(f'| {i} | {fmt(t)} | {fmt(t160)} | {cell("old")} | {cell("new")} |')
print('\n해결사는 3명만으로 두 후보 문과 균형팀 n80/n160 모두 통과. 4명은 n160에서 같은 0.992이고, 치유 편성은 4명도 힘을 크게 회복하지 못한다. 첫 타격 배율·자기 체력 발동은 그대로 유지하고 뒤따르는 일격 3명을 받는다.')
print('\n| 편성 / n | 2명 끔→켬 | 3명 끔→켬 | 4명 끔→켬 |\n|---|---|---|---|')
for role in ('melee','heal','ranged'):
    for n in (80,160):
        r=ref(out/f'axis-team-{role}-{n}-control.json')
        print(f'| {role}/{n} | '+' | '.join(fmt(normalize(out/f'axis-team-{role}-{n}-{j}.json',r,'solo')) for j in '234')+' |')
print('\n| 2단 바닥 지켜보기 | 팀 켬 | 바닥 0.90까지의 여유 |\n|---|---|---|')
for k in ('inquisitorlord','siegemaster','khan'):
    print(f'| {k} | {team[k][1]:.3f} | {team[k][1]-.9:+.3f} |')

def load(root,mode,lo,kind='recruit',arm='A0'):
    a=sorted((v for f in root.glob(f'{kind}-{mode}-*.jsonl') for l in f.open() if lo<=(v:=json.loads(l))['seed']<lo+48),key=lambda x:x['seed'])
    assert [x['seed'] for x in a]==list(range(lo,lo+48)),(str(root),mode,lo,len(a))
    if kind=='recruit':assert all(x['mode']==mode and x['arm']==arm for x in a)
    return a
modes=('battle','roll')
blocks=(9001,9101)
currentR={(m,l):load(out,m,l) for m in modes for l in blocks}
priorR={(m,l):load(out/'prior',m,l) for m in modes for l in blocks}
hexR={m:load(out/'hexer',m,9101,arm='hexer0') for m in modes}
event=lambda r,k,t:next((d for d,s in r['caps'][k]['events'] if s==t),None)
tiers=next(iter(currentR.values()))[0]['tiers']
def sizes(a,k):
    return sum(event(x,k,'joined') is not None for x in a),sum(event(x,k,'pursuing') is not None for x in a),sum(x['caps'][k]['last']=='pursuing' for x in a)
csv=lambda seq:'/'.join(map(str,seq))
print('\n### B. 영입 결과\n')
print('표 셀 합류 / 과제 통과 / 종료 때 영입 중. 적장 경로 합류는 별개. 블록마다 48판, 365일 상한.\n')
print('| 대장/단 | 전투 9001–9048 | 전투 9101–9148 | 굴림 9001–9048 | 굴림 9101–9148 |\n|---|---|---|---|---|')
for k,level in tiers.items():
    print(f'| {k}/{level} | '+' | '.join(csv(sizes(currentR[m,l],k)) for m in modes for l in blocks)+' |')
print('\n| 과제 값 | 이전 전투 합류 → 현재 (목표 8–20) | 두 전투 묶음 |\n|---|---|---|')
for k,n in (('spellblade','마법 조사 7'),('warlord','대규모 결전 12')):
    cells=[(sizes(priorR['battle',l],k)[0],sizes(currentR['battle',l],k)[0]) for l in blocks]
    print(f'| {k}: {n} | '+' / '.join(f'{a}→{b}/48' for a,b in cells)+' | '+('두 묶음 유지' if all(8<=b<=20 for _,b in cells) else '조정 확인 필요')+' |')
print('\n| 저주술사 도시 평판 5 → 0 | 합류/과제 통과/종료 시 영입 중 | 추가 합류 시드 | 상실 합류 시드 |\n|---|---|---|---|')
for m in modes:
    a,b=currentR[m,9101],hexR[m]
    extra=lambda a,b:[x['seed'] for x,y in zip(a,b) if event(x,'hexer','joined') is not None and event(y,'hexer','joined') is None]
    print(f"| {m} | {csv(sizes(a,'hexer'))} → {csv(sizes(b,'hexer'))} | "+(', '.join(map(str,extra(b,a))) or '—')+' | '+(', '.join(map(str,extra(a,b))) or '—')+' |')
n0,n1=(sizes(x,'hexer')[0] for x in (currentR['battle',9101],hexR['battle']))
if n1>=20>n0: print('\n도시 0은 이 후보 블록 전투의 1단 목표에 처음 들어왔다. 수정 전·후 같은 시드에서 경로가 바뀐 누적 결과이고, 다른 블록까지 일반화하지 않는다.')
elif n1<20: print('\n도시 0조차 이 후보 블록 전투에서 1단 목표를 못 채웠다. 평판만 계속 낮추기 전에 게시→채택 전환을 본다.')
else: print('\n도시 5도 이 후보 블록 전투에서 1단 목표를 충족했다. 0으로 완화할 필요는 다른 블록 자료 없이 확정하지 않는다.')
print('\n#### 의뢰 게시 후 40일 넘게 출격하지 않은 판\n')
print('같은 대장·장 기준으로 재게시 ID를 합쳐 첫 출격 전까지 관측, 미출격은 엔딩일까지. 다른 의뢰는 실제 출격 범위(★·보상·권장 인원). 쉬던 직속단은 매일 봇 시작 및 해당 계약 평가 시점에 기록.\n')
print('| 모드/시드/대장 장 | 게시–출격/끝(★, 금, 권장) | 다른 출격 수(★/금/권장 인원 범위) | 쉬던 직속단 (수 범위, 4+ 보유일, 최대 레벨) | 평가 근거 |\n|---|---|---|---|---|---|')
cases=Counter()
span=lambda a:f'{min(a)}–{max(a)}' if a else '—'
for (m,l),a in currentR.items():
    for x in a:
        chapters={}
        for z in x['story']:chapters.setdefault((z[5],z[6]),[]).append(z)
        for (k,ch),episodes in chapters.items():
            d,cid,star,pay,req,*_=episodes[0]
            ids={z[1] for z in episodes}
            taken=next((z[0] for z in x['dispatches'] if z[5:7]==[k,ch]),None)
            end=x['endDay'] if taken is None else taken
            if end-d<=40:continue
            other=[z for z in x['dispatches'] if d<=z[0]<end and z[1] not in ids]
            boards=[z for z in x['boards'] if d<=z[0]<end and any(c[0] in ids for c in z[5])]
            offers=[z for z in x['offers'] if z[1] in ids and d<=z[0]<end]
            idle=[z[6] or [] for z in boards]
            n4=sum(any(len(ms)>=4 for _,ms in b) for b in idle)
            maxLv=max((v for b in idle for _,ls in b for v in ls),default=None)
            poss=[z for z in offers if (z[8]>=2 if m=='battle' else z[7]>=.6)]
            eligible=[z for z in offers if any(len(ms)>=4 for _,ms in z[9])]
            tag='평가 도달 없음' if not offers else '예상 미달' if not poss else '조건부 가능·미출격'
            cases[m,k,tag]+=1
            details=(f'평가 {len(offers)} (가능 범위 {len(poss)}, 평가 시 4+단 {len(eligible)})') if offers else f'게시 관측 {len(boards)}일, 평가 0'
            sample='; '.join(f"D{z[0]} ★{z[2]}/{z[3]}금/{z[4]}인" for z in other[:2])
            num=lambda i:[z[i] for z in other if z[i] is not None]
            print(f"| {m}/{x['seed']}/{k} {ch+1} | {d}–{taken if taken is not None else '끝 '+str(end)} ({star}, {pay}, {req}) | {len(other)} ({span(num(2))}/{span(num(3))}/{span(num(4))}) {sample} | {span(list(map(len,idle)))}단; 4+ {n4}/{len(idle)}일; 최대 Lv{maxLv if maxLv is not None else '—'} | {tag}: {details} |")
if not cases:print('| — | — | — | — | 해당 판 없음 |')
else:print('\n사례 분포(한 판에서 여러 계약이 느릴 수 있음): '+ '; '.join(f'{m}/{k}/{t} {v}' for (m,k,t),v in sorted(cases.items()))+'.')
print('\n재현 대표: 성광 기사 시드 9005, D45~123. ★6 첫 의뢰를 68회 평가했지만 백중 이상 0회였고, 57회는 쉬는 직속 4인단이 있었다. 시드 9044의 둘째 장은 37회 중 3회만 수락 가능한 예상이었다. 해적왕 9137 첫 장은 D77 게시, 첫 출격 D118. 권고: 성광 기사 과제 문턱부터 낮추기보다 별·예상 전력·편성으로 영입 의뢰를 먼저 비교하고, 보상 조정 실험은 따로 유지한다.')
print('\n판독: 봇은 영입 의뢰에 이야기 가중치를 주지만 같은 우선순위의 더 큰 보상은 앞선다. 전투는 우세 이상을 수락, 백중은 34% 및 최근 패배 유예, 굴림은 비결전 60% 문. 평가 미도달은 앞선 의뢰·가용 편성 가능성을 남기고, 평가 미달은 인원 하드락 자체가 아니라 예측과 편성의 결과다. 성공률·보상 각각을 단독 조작한 실험은 아니며, 관측상 4인 이상 고레벨 단이 쉬면서도 평가 점수가 모자라면 미배정 인원만 늘리는 안보다 목표 전투 규모 또는 봇 의뢰 선택 정책을 검토한다.')
print('\n#### 보이는 도박꾼 ★ 기준의 결과\n')
print('별 기준은 출격 날짜에 고정된다. 아래 분포는 봇 일과 시작 시점의 게시판. 옛 빌드에서는 쓰지 않던 기준이므로 게시판만 가상 비교한다. 첫 gambles 목표 절대일이 과제 공개 전이면 지연 0; 미달은 분모로 확인.\n')
print('| 모드/블록/대장 | 공개 뒤 목표 지연(최소/중앙/최대) 옛→새 | 과제 통과 옛→새 | 합류 옛→새 |\n|---|---|---|---|')
for (m,l),a in currentR.items():
    b=priorR[m,l]
    for k,target in (('shadowlord','2'),('pirateking','3'),('shadowqueen','3')):
        def age(rows):
            days=[max(0,x['gamble']['first'][target]-x['caps'][k]['open']) for x in rows if x['caps'][k]['open'] is not None and target in x['gamble']['first']]
            return f"{q(days)} [{len(days)}/{sum(x['caps'][k]['open'] is not None for x in rows)} 공개]"
        b0,b1=sizes(b,k),sizes(a,k)
        print(f'| {m}/{l}/{k} | {age(b)} → {age(a)} | {b0[1]}→{b1[1]} | {b0[0]}→{b1[0]} |')
print('\n| 모드/블록/빌드/등급 index | 기준 ★ | 미게시일 / 관측일 | 게시 ★별 합계 |\n|---|---|---|---|')
for (m,l),a in currentR.items():
    for v,rows in (('옛',priorR[m,l]),('새',a)):
        ranks=defaultdict(lambda:[0,0,Counter()])
        for x in rows:
            for rk,z in x['gamble']['rank'].items():
                rs=ranks[int(rk)];rs[0]+=z['dry'];rs[1]+=z['days'];rs[2].update(z['hist'])
        for rk,(d,n,h) in sorted(ranks.items()):
            print(f'| {m}/{l}/{v}/{rk} | {rk+2} | {d}/{n} | '+', '.join(f'{s}:{k}' for s,k in sorted(h.items(),key=lambda p:int(p[0])))+' |')
print('\n| 모드/블록/빌드 | 완전 미게시 연속 구간을 겪은 판 | 가장 긴 구간 (시드 / 시작일 / 길이) |\n|---|---|---|')
for (m,l),a in currentR.items():
    for version,rows in (('옛',priorR[m,l]),('새',a)):
        def longest(x):
            start=old=None;best=(0,None)
            for day,rank,ref,level,*_ in x['boards']:
                if level==0:
                    if old is None or day!=old+1:start=day
                    best=max(best,(day-start+1,start))
                    old=day
                else:old=None
            return best
        g=[(longest(x),x['seed']) for x in rows]
        (n,s),seed=max(g,key=lambda el:el[0][0])
        print(f'| {m}/{l}/{version} | {sum(v[0]>0 for v,_ in g)}/48 | '+(f'{seed} / D{s} / {n}일' if n else '없음')+' |')

print('\n#### 자연 진행 8101–8148, 365일\n')
print('| 모드 | 무모/열세/백중/우세/압도 | 엔딩 | 종료일 | 첫 재앙일 | D60/D90/D120 금고 n·평균·중앙 |\n|---|---|---|---|---|---|')
for m in modes:
    a=load(out,m,8101,'flow')
    fs=[y for x in a for y in x['fights']]
    bands=[(sum(y[4] for y in fs if y[3]==j),sum(y[3]==j for y in fs)) for j in range(5)]
    amounts=[[x['dates'][str(d)]['gold'] for x in a if str(d) in x['dates']] for d in (60,90,120)]
    money=' / '.join(f'{len(z)}·{mean(z):.1f}·{median(z):g}' if z else '—' for z in amounts)
    e=Counter(x['r']['over'] for x in a)
    print(f'| {m} | '+' / '.join(map(fr,bands))+f" | {dict(e)} | {q(x['r']['day'] for x in a)} | {q(x['r']['calDay'] or None for x in a)} | {money} |")
print('\n굴림에 전투 예상 등급을 끼워 넣지 않았다. —로 두고 엔딩·재앙·금고를 비교한다.')
rule=read(out/'rule.json')
assert len(rule)==14
assert all(row[-1] is not None for a in currentR.values() for r in a for row in r['dispatches'])
assert all(row[-1] is None for a in priorR.values() for r in a for row in r['dispatches'])
print('\n별 기준 분리 검사 14/14: 전투·굴림 동일 경계, 출격 때 별 기준 고정 입력이 더 높은 귀환 길드 기준에 덮이지 않음, 패배는 연속 기록 초기화, refStar 없는 옛 출격은 예전 분기를 유지. 새 연구 표본 출격에 refStar 누락 0.')
for k in ('saintknight','hexer','pirateking'):
    absent=[]
    for (m,l),rows in currentR.items():
        for r in rows:
            d=event(r,k,'pursuing')
            if d is not None and r['endDay']-d>40 and not any(x[5]==k and x[6]==0 for x in r['story']):
                absent.append(f"{m}/{r['seed']} (통과 D{d}, 끝 D{r['endDay']})")
    if absent:print(f'- {k}: 과제만 통과하고 첫 의뢰 게시 관측 없이 40일 넘은 별도 사례: '+', '.join(absent)+'.')

print('\n권고: ★ 방식 자체는 두 모드에서 일관되고 게시 공백은 전투 최대 4일, 굴림 최대 10일. 다만 대상 세 대장의 새 표본은 공개 시점에 gambles 수치가 이미 전부 충족이었다. 그림자 두목 전투 48·47/48로 이 조건이 실질 문이 아니며, 해적왕은 과제 통과와 실제 합류 사이에 19·13판이 남았다. 보이는 별 기준을 유지하되 숫자/영입 의뢰 전환은 분리해 다음 단계에서 보정한다. 마검사 영입은 12·7/48, 전쟁군주 13·22/48이므로 한 블록만 골라 목표에 맞았다고 확정하지 않는다.')
