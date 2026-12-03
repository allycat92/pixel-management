"""Generate publication tables from the complete measurement receipts."""
from pathlib import Path
from collections import Counter
from statistics import median
from math import sqrt
import json,sys
O=Path(sys.argv[1])
B=(9001,9101,9801)
P=('old','new','third')
read=lambda f:json.loads((O/f).read_text())
def q(xs):
    xs=list(xs)
    return f'{min(xs):g}/{median(xs):g}/{max(xs):g} (n={len(xs)})' if xs else '—'
def f(n,d):return f'{n}/{d} ({100*n/d:.1f}%)' if d else '—'
def row(*cells):print('| '+' | '.join(map(str,cells))+' |')
def tab(*cells):row(*cells);print('|'+('---|'*len(cells)))
def show(xs):return ' / '.join(map(str,xs))
def team(k,n):
    fn=lambda k:read(f'team-{k}-{n}.json')['out']['stock']
    ref=fn('control')['off']['v'];a=fn(k)
    return [None if a[x]['v'] is None else a[x]['v']/ref for x in ('off','on')]
def measures(data,by):
    n,o,w=0,0,0;c=Counter()
    for a in data:
        t=a['arms']['stock'];b=a[by]
        if b==2:n+=1;o+=t['off'];w+=t['on']
        if b==4:c['n']+=1;c['f']+=t['fire'] is not None
    return n,o,w,100*(w-o)/n,c['f'],c['n']
def scenario(p):
    x,y=[read(f'{s}-{p}.json')['results'] for s in ('prior','offers')]
    assert len(x)==len(y)==350
    assert [(r['seed'],r['id'],r['sameKey']) for r in x]==[(r['seed'],r['id'],r['sameKey']) for r in y]
    x,y=zip(*[(a,b) for a,b in zip(x,y) if not b['sameKey']])
    assert all(a['band']==b['bandPrior'] for a,b in zip(x,y))
    u,v,w=measures(x,'band'),measures(y,'band'),measures(y,'bandPrior')
    t=measures([dict(a,band=b['band']) for a,b in zip(x,y)],'band')
    ref=t[2]/t[0];d=100*(v[2]/v[0]-ref);e=100*sqrt(ref*(1-ref)/t[0])
    ok=v[3]<=30 and v[4]/v[5]<=.25 and d>=-e and .95<=team('pirateking',160)[1]<=1.2
    return u,v,w,d,e,sum(a['band']!=a['bandPrior'] for a in y),len(y),ok
def read_block(m,a,b):
    xs=[json.loads(s) for t in range(b,b+48,6) for s in (O/f'B-{a}-{m}-{t}.jsonl').read_text().splitlines()]
    assert [r['seed'] for r in xs]==list(range(b,b+48))
    assert all((r['mode'],r['arm'])==(m,a) for r in xs)
    return xs
def events(r,k):
    return [e for e in r['event'][k] if not(e[0]==r['terminal'] and e[2]=='checkCaptains' and e[3])]
def event(r,k,kind):return next((e[0] for e in events(r,k) if e[1]==kind),None)
def recruit(a,k):
    ends=[(r,event(r,k,'pursuing')) for r in a]
    counts=Counter()
    for r in a:
        if events(r,k)[-1][1]!='pursuing':continue
        ps=[p for p in r['posts'] if p['key']==k]
        if any(p.get('flightAtEnd') for p in ps):counts['flight']+=1;continue
        v=[p for p in ps if p.get('boardAtEnd')]
        if not v:counts['none']+=1;continue
        ch=max(p['ch'] for p in v)
        age=r['end']-min(p['posted'] for p in ps if p['ch']==ch)
        counts['new' if age<=15 else 'mid' if age<=30 else 'long']+=1
    a0=sum(d is not None for r,d in ends)
    j=sum(event(r,k,'joined') is not None for r in a)
    excluded=sum(any(e[1]=='pursuing' for e in r['event'][k]) for r in a)-a0
    bypass=sum(event(r,k,'joined') is not None and event(r,k,'pursuing') is None for r in a)
    return a0,j,excluded,q(d-r['end'] for r,d in ends if d is not None),[counts[i] for i in ('flight','new','mid','long','none')],bypass
D={(m,a,b):read_block(m,a,b) for m in ('battle','roll') for a in ('stock','narrow','admiral') for b in B}
K=D['battle','stock',9001][0]['tiers']
A={p:scenario(p) for p in P}
S={(m,a,b,k):recruit(D[m,a,b],k) for m,a,b in D for k in K}
def s(k,m='battle',a='stock'):return [S[m,a,b,k] for b in B]
def joins(k,a='stock'):return show(x[1] for x in s(k,a=a))
print('## D14-captain-d13-confirm-and-conversion\n')
print('측정 기준 e3d3390ed093acc13e5732c1fdc54e304c821975, 반영 전 73c7f63. 게임 코드·에셋 수정 없음. 전투 본 판정, 굴림 참고.\n')
tab('대장/안','권고','근거')
row('해적왕','체력 ×1.7 '+('받음' if all(A[p][-1] for p in P[:2]) else '확정 보류'),'정식 두 묶음 및 아래 n160 팀 띠로 판정')
for k,val in [('spellblade','마법 조사 6·압박 45% 유지'),('admiral','압박 20% 유지; 금화 10000/도시 40은 측정 팔'),('shadowlord','도박 성공 2·체력 ×1.6 유지'),('saintknight','교회 +15·씨족 −5 유지, 길 분석 우선'),('inquisitorlord','교회 +40·엘프 ≤0 유지, 길 분석 우선'),('frostjarl','현행 조건 유지'),('titan','씨족 +30 유지; 경계 관찰'),('runesmith','금화 4500·45일 유지; 경계 관찰')]:
    row(k,val,'현행 합류 '+joins(k)+'; 비교 '+joins(k,'admiral' if k=='admiral' else 'narrow'))
for k in ('khan','siegemaster'):row(k,'현행 키트 유지',f'n160 켬 {team(k,160)[1]:.3f}')
row('밤의 여왕/해결사','체력 ×1.35/뒤따르는 일격 3명 유지','D13 확정 유지; D14 신규 키트 축 없음.')
print('\n### A. 해적왕·팀 띠\n')
print('세 고정 후보 묶음 각 350에서 대상이 이미 든 편성만 제외. 자기 분류는 체력 ×1.7 궁극기 끔의 예상, 고정은 ×1.6 예상. 켬Δ는 ×1.7의 자기 백중을 양쪽에 동일 적용하고 1 SE 비교. 셋째는 참고.\n')
tab('묶음','×1.6 백중','×1.7 자기 백중','×1.7 기존 분류 백중','압도 발동 자기/고정','켬Δ / 기준 1 SE','분류 이동','문')
for p,(u,v,w,d,e,h,n,ok) in A.items():
    fmt=lambda t:f'{t[1]}→{t[2]}/{t[0]} ({t[3]:+.2f}pp)'
    row(p,fmt(u),fmt(v),fmt(w),show(f(z[4],z[5]) for z in (v,w)),f'{d:+.2f}pp / {e:.2f}pp',f'{h}/{n}','통과' if ok else '미통과')
print()
tab('대장','n80 끔/켬','n160 끔/켬')
for k in ('spellblade','admiral','pirateking','shadowlord','inquisitorlord','siegemaster','khan'):
    row(k,*(show('—' if t is None else f'{t:.3f}' for t in team(k,n)) for n in (80,160)))
print('\n### B. 영입 전환\n')
print('9001–9048 / 9101–9148 / 9801–9848. 엔딩 당일 checkCaptains의 변화만 제외; 실제 마지막 귀환에서 완료된 영입은 유지. 좁은 팔은 출격 전 적격 직속의 최고 예상이 우세 이상일 때만 영입을 결전 앞, 최종전 뒤에 둔다. 제독 짝 팔은 금화 12000→10000·도시 50→40만 반영. 합류에는 부장 직접 영입도 포함하고, 그중 과제를 거치지 않은 수를 별도로 표시했다.\n')
for m in ('battle','roll'):
    print(f'#### {m}\n')
    tab('대장/단','현행 통과→합류 (당일 제외)','좁은 팔 통과→합류','짝 팔 통과→합류','과제 없는 직접 합류(현행/좁은/짝)','통과일−종료일(현행)','남은 인원(출격·≤15·16–30·>30·미게시)')
    for k,t in sorted(K.items(),key=lambda x:(x[1],x[0])):
        a,b,c=[s(k,m,z) for z in ('stock','narrow','admiral')]
        row(f'{k}/{t}',show(f'{x[0]}→{x[1]} (−{x[2]})' for x in a),show(f'{x[0]}→{x[1]}' for x in b),show(f'{x[0]}→{x[1]}' for x in c),' · '.join(show(x[5] for x in z) for z in (a,b,c)),show(x[3] for x in a),show(f'{sum(x[4])} ({",".join(map(str,x[4]))})' for x in a))
    print()
print('**전투 현행 전환 진단 (세 묶음 합계)**. ID별 게시·첫 출격·귀환 기록, 재게시 별도. 영입 중 경과는 같은 장의 첫 게시 기준. ‘우세 미출격’은 정렬 전에 쉬던 최선 직속 우세 이상인데 안 받은 의뢰-일. ‘대신 출격’은 그 직속이 실제 같은 날 보낸 의뢰이며, 비율은 인과 추정이 아니다.\n')
tab('대장','게시/출격/성공·실패·미귀환','게시→출격일','실평가 예상 0–4','정렬 전 최선 직속 0–4·없음','우세 미출격','차례 때 직속 우세인데 봇 백중 이하','대신 결전·영웅·타영입·기타','재현 시드/일/의뢰')
ra=[r for b in B for r in D['battle','stock',b]]
for k in sorted(K):
    ps=[(r,p) for r in ra for p in r['posts'] if p['key']==k and p['posted']!=r['terminal']]
    a=[p for r,p in ps if p['first'] is not None]
    rc=Counter('flight' if p['result'] is None else 'win' if p['result'][1] in ('great','success') else 'fail' for p in a)
    cb=Counter(i[2] for _,p in ps for i in p['checks'])
    best=Counter(e['band'] if e else None for _,p in ps for _,e in p['daily'])
    weaker=sum(
        a is not None and a['band']>=3 and judged is not None and judged<=2
        for _,p in ps for d,a,nfree in p['turns']
        for judged in [next((x[2] for x in p['checks'] if x[0]==d),None)])
    missed=0; comp=Counter(); sample=None
    for r,p in ps:
        sent={(day,co):(cid,kind) for day,cid,kind,ids,_ in r['sent'] for co in ids}
        for d,b in p['daily']:
            if d==p['first'] or not b or b['band']<3:continue
            missed+=1;t=sent.get((d,b['id']))
            if t and t[0]!=p['id']:
                comp[t[1]]+=1
                if sample is None and t[1] in ('campaign','hero','recruit'):sample=f"{r['seed']}/D{d}/#{p['id']}→#{t[0]}"
    three=[comp[z] for z in ('campaign','hero','recruit')]
    row(k,f"{len(ps)}/{len(a)}/{rc['win']}·{rc['fail']}·{rc['flight']}",q(p['first']-p['posted'] for p in a),show(cb[i] for i in range(5)),show(best[i] for i in (*range(5),None)),missed,weaker,show([*three,sum(comp.values())-sum(three)]),sample or '—')
print('\n**교회 길**: 공개 후 최고값; 최고값을 처음 관측한 날. 원시 maxRep에 각 판의 쌍 기록.\n')
tab('대장/시드 묶음','교회 ≥15','교회 값; 날','씨족 값; 날','엘프 값; 날','북부 값; 날')
for k in ('saintknight','inquisitorlord','frostjarl'):
    for b in B:
        z=[x['maxRep'][k] for x in D['battle','stock',b] if 'church' in x['maxRep'][k]]
        row(f'{k}/{b}',f(sum(x['church'][0]>=15 for x in z),len(z)),*(q(x[n][0] for x in z)+'; '+q(x[n][1] for x in z) for n in ('church','clans','elves','north')))
print()
for b in B:
    a=D['battle','stock',b];p=lambda r,k:event(r,k,'pursuing') is not None
    print(f"- {b}: 대심문관 통과 {sum(p(r,'inquisitorlord') for r in a)} 중 성광 기사 동반 {sum(p(r,'inquisitorlord') and p(r,'saintknight') for r in a)}; 저주술사/해방 검투사 통과하고 성광 기사 미통과 {sum((p(r,'hexer') or p(r,'liberator')) and not p(r,'saintknight') for r in a)}.")
print('\n### C. 도박꾼\n')
assert [len(json.loads(x)) for x in (O/'rule.jsonl').read_text().splitlines()]==[14,9]
print('trackMission 14와 capStat 9 통과(소문 전·공개 뒤·옛 저장·부장 왕복 두 갈래·null JSON). 아래 판당 첫 실제 공개; 부장 재공개는 원시 episodes에 분리.\n')
tab('대장/모드/묶음','공개 수','목표까지 최소/중앙/최대','못 채움','통과/합류','공개 당일 비영점')
for k in ('shadowlord','pirateking','shadowqueen'):
    for m in ('battle','roll'):
        for b in B:
            es=[r['gamble'][k]['episodes'][0] for r in D[m,'stock',b] if r['gamble'][k]['episodes']]
            ts=[e['day']-e['open'] for e in es if e['day'] is not None]
            row(f'{k}/{m}/{b}',len(es),q(ts),len(es)-len(ts),show(S[m,'stock',b,k][:2]),sum(e['start']!=0 for e in es))
