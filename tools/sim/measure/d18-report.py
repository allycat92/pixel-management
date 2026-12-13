"""D18 fixed-offer strength, paired threshold checks and determinism gates."""
import json, math, re, sys
from pathlib import Path
from functools import lru_cache
O=Path(sys.argv[1])
P=('old','new','third')
A={'purifier':('p30','p25'), 'crusader':('fear08','aura08','kill08'), 'arbalest':('ranged06','ult10','main15')}
N={'purifier':'레오폴트','crusader':'콘라트','arbalest':'힐데가르트'}
D={
 'p30':'아군 30%·적 모임 3/30, 피해 ×2.8/×1.6',
 'p25':'아군 25%·적 모임 3/30, 피해 ×2.8/×1.6',
 'p30+dmg3':'아군 30%·적 모임 3/30, 피해 ×3.0/×1.6',
 'p25+dmg3':'아군 25%·적 모임 3/30, 피해 ×3.0/×1.6',
 'fear08':'공포 0.8초','aura08':'공포 0.8초 유지 + 받는 피해 −8%','kill08':'처치 공격 +8%',
 'ranged06':'원거리 공격 +6%','ult10':'궁극기 ×1.0','main15':'궁극기 ×1.0 유지 + 기본기 ×1.5',
}
UD={'p30','p25','p30+dmg3','p25+dmg3','fear08','ult10'}
B=(9001,9101)
R={'crusader':(3,10,'교단 35·괴물 25'),'arbalest':(8,20,'교단 35·상급 대원 8')}
RV={'monster22':('crusader','교단 35·괴물 22'),'church40':('crusader','교단 40·괴물 25'),'adv7':('arbalest','교단 35·상급 대원 7')}
SIDES=((('saintknight','purifier','censer'),('liberator','khan','titan')), (('crusader','inquisitorlord','arbalest'),('elfwarden','mooncaller','rootkeeper')))
def row(*a): print('| '+' | '.join(map(str,a))+' |')
def tab(*a):row(*a); print('|'+('---|'*len(a)))
@lru_cache(None)
def js(p):return json.loads((O/p).read_text())
def ready(k,a):return all((O/f'kit-{k}-{a}-{p}.json').is_file() for p in ('n80','n160',*P))
def fit(k,a,n):
    key='stock' if a=='stock' else 'solo'
    return js(f'kit-{k}-{a}-n{n}.json')['out'][key]
def team(k,a,n):
    t=fit(k,a,n)
    if a in UD: assert t['off']==fit(k,'stock',n)['off'], (k,a,n,'OFF invariant')
    ref=fit('control','stock',n)['off']['v']
    return tuple(t[p]['v']/ref for p in ('off','on'))
def measure(k,a,p):
    x=js(f'kit-{k}-stock-{p}.json')['results']
    y=js(f'kit-{k}-{a}-{p}.json')['results']
    assert len(x)==len(y)==350
    assert [tuple(v[k0] for k0 in ('seed','id','sameKey')) for v in x]==[tuple(v[k0] for k0 in ('seed','id','sameKey')) for v in y]
    z='stock' if a=='stock' else 'solo'
    pairs=[(v,w) for v,w in zip(x,y) if not w['sameKey']]
    if a in UD:
        assert all(v['band']==w['bandCandidate'] and v['arms']['stock']['off']==w['arms'][z]['off'] for v,w in pairs)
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
def arm(k,a):return (team(k,a,80),team(k,a,160),[measure(k,a,p) for p in P])
def bounds(k):return (.95,1.2,.90,30) if k=='arbalest' else (1.25,1.5,1.2,35)
def decide(k,z):
    lo,hi,floor,gap=bounds(k)
    notes=[]
    for n,x in ((80,z[0][1]),(160,z[1][1])):
        if not lo<=x<=hi: notes.append(f'n{n} 팀 {x:.3f} '+('바닥 아래' if x<floor else '띠 밖'))
    for p,m in zip(P[:2],z[2]):
        if m['gap']>gap: notes.append(f'{p} 갭 +{m["gap"]:.2f}%p')
        bound=m['top']/m['den']
        if bound>.25: notes.append(f'{p} 압도 {bound:.2%}')
        if m['delta'] < -m['se']-1e-12: notes.append(f'{p} 켬 하락 {m["delta"]:.2f}%p (1 SE {m["se"]:.2f})')
    return notes
Z={(k,a):arm(k,a) for k,aa in A.items() for a in ('stock',*aa,'p30+dmg3','p25+dmg3') if ready(k,a)}
def nextkits():
    todo=[]
    required={(k,'stock') for k in A}|{('purifier',a) for a in A['purifier']}
    assert required <= Z.keys(), 'run all main measurements first'
    for a in A['purifier']:
        z=Z['purifier',a]
        if all(m['top']/m['den']<=.25 for m in z[2][:2]) and min(z[0][1],z[1][1])<1.25 and ('purifier',a+'+dmg3') not in Z:todo.append('purifier:'+a+'+dmg3')
    for k,more,less in (('crusader',('fear08','aura08'),('kill08',)),('arbalest',('ranged06',),('ult10','main15'))):
        z=Z[k,'stock'];lo,hi,_,gap=bounds(k)
        above=max(z[0][1],z[1][1])>hi or any(m['gap']>gap or m['top']/m['den']>.25 for m in z[2][:2])
        below=min(z[0][1],z[1][1])<lo
        seq=more if above and not below else less if below and not above else ()
        for a in seq:
            v=Z.get((k,a))
            if v is None:todo.append(k+':'+a);break
            if not decide(k,v):break
            if more==seq and min(v[0][1],v[1][1])<lo:break
            if less==seq and (max(v[0][1],v[1][1])>hi or any(m['gap']>gap or m['top']/m['den']>.25 for m in v[2][:2])):break
    return todo
if '--kit-next' in sys.argv:
    print(' '.join(nextkits()));sys.exit()
if '--kit-raw' in sys.argv:
    print(json.dumps({k+':'+a:[*z,decide(k,z)] for (k,a),z in Z.items()},indent=2));sys.exit()
@lru_cache(None)
def block(a,b):
    fs=[O/f'recruit-{a}-{b}-{j}.jsonl' for j in range(b,b+48,4)]
    if not all(x.is_file() for x in fs):return None
    v=[json.loads(l) for f in fs for l in f.read_text().splitlines()]
    assert len(v)==48 and all(r['seed']==b+i and r['arm']==a and len(r['tiers'])==30 for i,r in enumerate(v))
    assert all(all(any(z[0]==j['day'] and z[1]=='joined' for z in r['event'][j['key']]) for j in r['joined']) for r in v)
    return v
def tally(z,k):
    def passed(r):
        return any(state in ('pursuing','joined') and not(ending and source=='checkCaptains') for _,state,source,ending,_ in r['event'][k]) or joined(r,k)
    return sum(passed(r) for r in z),sum(joined(r,k) for r in z)
def joined(r,k):return any(j['key']==k for j in r['joined'])
def conflicts(z,sides):return [r['seed'] for r in z if all(any(joined(r,k) for k in side) for side in sides)]
def nextrecruit():
    assert all(block('stock',b) is not None for b in B), 'run both stock recruitment blocks first'
    todo=[]
    for k,(lo,hi,_) in R.items():
        n=[tally(block('stock',b),k)[1] for b in B]
        if min(n)<lo:todo.append('monster22' if k=='crusader' else 'adv7')
        if k=='crusader' and max(n)>hi:todo.append('church40')
    return todo
if '--recruit-next' in sys.argv: print(' '.join(nextrecruit()));sys.exit()
if '--recruit-raw' in sys.argv:
    for a in ('stock',*RV):
        for b in B:
            v=block(a,b)
            if v is not None:print(a,b,{k:tally(v,k) for k in R},[conflicts(v,p) for p in SIDES])
    sys.exit()
assert not nextkits()
extra=nextrecruit()
recs={a:[block(a,b) for b in B] for a in ('stock',*extra)}
assert all(z for blocks in recs.values() for z in blocks)
recruit_ok={}
for k,(lo,hi,stock) in R.items():
    options=[('stock',stock)]+[(a,RV[a][1]) for a in extra if RV[a][0]==k]
    def valid(a):return all(lo<=tally(z,k)[1]<=hi and not any(conflicts(z,p) for p in SIDES) for z in recs[a])
    recruit_ok[k]=next((s for a,s in options if valid(a)),None)
def fire(z):
    f,n=(sum(m[k] for m in z[2]) for k in ('fire','pooled'))
    return f'{f/n:.3f} ({f}/{n})'
print('## D18-purifier-pressure-and-new-church\n')
print('기준 `fe7866086ae77490224814d60ff9e0d2dce5f29a`. 고정 표본과 독립 전투 봇 측정. 게임 코드에 반영한 변경 없음.\n')
tab('대장/후보','키트 판정','시험한 수치','후보 fire','영입 문턱','근거')
for (k,a),z in Z.items():
    n=decide(k,z)
    base='아군 2명 50% 이하; '+('공포 1.0초' if k=='crusader' else '궁극기 ×0.9') if k in R else '아군 50%·적 모임 3/30, 피해 ×2.8/×1.6'
    r='—' if k not in R else recruit_ok[k] or '두 블록 충족안 미확정'
    row(N[k]+'/'+a,'현행(비교)' if k=='purifier' and a=='stock' else '안 됨' if n else '받음',D.get(a,base),fire(z),r,'; '.join(n) if n else '옛·새 묶음 및 팀 기준 통과')
print()
decision=O/'decision.md'
if decision.is_file():print(decision.read_text().strip(),'\n')
print('### A–B. 키트와 고정 후보\n')
print('L20 균형 셸의 50% 승률 적 체력을 대조군으로 정규화. D17과 같은 봉인 후보(원시 24파일 MD5 확인), 풀별 예상 띠·초후기 층 최대 35개씩 350개; 동일 궁극기 중복 제외. 궁극기만 바꾼 후보는 OFF 승패와 예상 띠 불변을 검사했다. 각 후보 자신의 OFF 예상으로 백중/압도를 분류하고, 현행 켬 Δ는 후보와 동일한 백중 판에서 비교했다. 1 SE를 넘는 켬 하락은 탈락. 옛·새 두 묶음이 본 판정, 셋째는 참고. fire는 이 고정 표본의 세 풀 합산이며 실제 플레이 발동률 추정이 아니다.\n')
tab('대장/후보','n80 끔→켬','n160 끔→켬')
for (k,a),z in Z.items():row(f'{k}/{a}',*('→'.join(f'{v:.3f}' for v in x) for x in z[:2]))
print()
tab('대장/후보/묶음','백중 끔→켬','갭 %p','압도 발동','현행 켬 Δ %p (1 SE)','예상 띠 이동','전체 발동')
for (k,a),z in Z.items():
    for p,m in zip(P,z[2]):
        row(f'{k}/{a}/{p}',f'{m["off"]}→{m["on"]}/{m["n"]}',f'{m["gap"]:+.2f}',
            f'{m["top"]}/{m["den"]} ({m["top"]/m["den"]:.2%})',f'{m["delta"]:+.2f} ({m["se"]:.2f})',
            m['shift'],f'{m["fire"]}/{m["pooled"]}')
print('\n### B. 전투 봇 영입과 3:3 갈래\n')
print('기본 전투 봇, 365일 한도. 각 48판, 과제 통과/실제 합류는 별도. 엔딩 뒤 과제 상태 정리로만 발생한 전이는 빼고 실제 captainJoin으로 합류를 확인했다. 목표는 각 48판에서 콘라트 3–10, 힐데가르트 8–20. 양쪽 합류는 판 내 교단↔부족 또는 교단↔엘프 대장이 서로 합류한 횟수다. 후보 문턱은 출발 시 그 항목만 덮어썼다.\n')
tab('문턱','시드','콘라트 통과/합류','힐데가르트 통과/합류','교단↔부족 양쪽','교단↔엘프 양쪽')
for a,vs in recs.items():
    for b,v in zip(B,vs):
        row(a,f'{b}–{b+47}',*('/'.join(map(str,tally(v,k))) for k in R),*(len(conflicts(v,s)) for s in SIDES))
print('\n### C. 결정성 문\n')
expected='d17b75c54b9e48c1cda3d16283efac56'
for name in ('plain','shadowmd5'):
    assert (O/f'{name}.txt').read_text().split()[0]==expected
print(f'- 봇 plain·SIM_SHADOW=1 MD5 모두 `{expected}`.')
battle=(O/'battle.txt').read_text()
matches=re.findall(r'n=(\d+) miss=(\d+) soft=(\d+)',battle)
assert matches==[('100','0','0')]*4 and re.search(r'formation overlap test: \d+ groups, ok',battle)
print('- battle: 400전 miss 0·soft 0; '+battle.strip().splitlines()[-1].strip())
shadow=(O/'shadow.txt').read_text()
assert re.search(r'\ball 0\b',shadow)
print('- shadow: '+re.search(r'\((\d+) dispatched\)',shadow)[1]+'전, 검사 모두 0.')
for name in ('fx','world','endings'):
    assert (O/f'{name}.txt').read_text().strip().endswith('all checks passed'), name
    print(f'- {name}: 모든 검사 통과.')
export=(O/'export.txt').read_text()
assert 'ok   js/worlds/v2.js' in export and 'ok   js/worlds/v2_map.js' in export
print('- export: v2 및 지도 내보내기 일치.')
print('\n재현: POOLS는 저장소 `tools/sim/measure/pools/`의 old/new/third를 푼 디렉터리. `bash tools/sim/measure/d18-run.sh OUT main POOLS`; `... OUT recruit`; `... OUT gates`. `python3 tools/sim/measure/d18-report.py OUT --kit-next` / `--recruit-next` 가 추가 측정이 필요한 경우에만 목록을 출력한다. `more POOLS 키:후보 ...` 및 `recruit 문턱후보`로 해당 조건만 추가한다.')
