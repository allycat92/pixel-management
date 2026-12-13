"""D12: dual-pool pairing, natural recruitment, founder difficulty, decision table."""
from pathlib import Path
from collections import Counter
from statistics import median,mean
from math import sqrt
import importlib,json,sys
out,d11,d10,d9=map(Path,sys.argv[1:5])
measure=Path(__file__).resolve().parent
rr=importlib.import_module('d11-recruit-summary')
founder=importlib.import_module('d11-starter-summary')
founders,forder=founder.load(out)
prior_founders,_=founder.load(d11)
draft=json.loads((measure/'d12-drafts.json').read_text())
rd=lambda p:json.loads(p.read_text())
res=lambda p:rd(p)['results']
modes=('battle','roll')
runs={m:rr.load(out,m) for m in modes}
rec=[{m:rr.report(rr.load(p,m)) for m in modes} for p in (d9,d10,d11,out)]
tiers=runs['battle'][0]['tiers']
kits=['spellblade','fixer','shadowlord','pirateking','admiral','khan','shadowqueen']
adjusted='beastmaster saintknight hexer liberator frostjarl lightbearer demonhunter'.split()
pools=('old','new')
known='3238f381181ff80295523cc7526d8d4d5113a280'
prior='3ce72e534fbc248732326d2119f2f042ff3a8c53'
bounds={1:(.95,1.2,.9,30,20,48),2:(.95,1.2,.9,30,8,20),3:(1.25,1.5,1.2,35,3,10),4:(1.7,float('inf'),1.7,35,0,3)}
def lim(k):return bounds[tiers.get(k,1)]
def calc(r,arm):
 e=[x['arms'][arm] for x in r if x['band']==2]
 n=len(e);assert n
 off,on=[sum(x[t] for x in e) for t in ('off','on')]
 f=[]
 for fn in (lambda x:x<=2,lambda x:x==4):
  v=[x['arms'][arm]['fire'] is not None for x in r if fn(x['band'])]
  f.append((sum(v),len(v)))
 se=100*sqrt((on/n)*(1-on/n)/n)
 return n,off,on,(on-off)/n*100,se,*f
def pc(x,y):return 100*x/y if y else 0
def fr(x):return f'{x[0]}/{x[1]} ({pc(*x):.1f}%)' if x[1] else '—'
def pl(s):return f"{s[1]}→{s[2]}/{s[0]} ({s[3]:+.1f}pp)"
def delta(a,b):return pc(a[2],a[0])-pc(b[2],b[0])
def fmt(m):return ' / '.join('—' if v is None else f'{v:.3f}' for v in m)
def pair(a,b):
 ident=lambda r:(r['seed'],r['id'],r['sameKey'])
 assert len(a)==len(b)==350 and len(set(map(ident,a)))==350
 assert list(map(ident,a))==list(map(ident,b))
 return ([dict(x,band=y['band']) for x,y in zip(a,b) if not x['sameKey']],
         [y for x,y in zip(a,b) if not x['sameKey']],
         sum(x['band']!=y['band'] for x,y in zip(a,b)))
ctrl=rd(out/'team-control-20.json')['out']['stock']['off']['v']
def team(p,a='stock'):
 x=rd(out/f'{p}.json')['out'][a]
 return tuple(x[m]['v']/ctrl if x[m]['v'] is not None else None for m in ('off','on'))
def gates(k,t,a,b,band=True):
 lo,hi,f,g,_,_=lim(k);bad=[]
 if t[1] is None or t[1]<f:bad.append('바닥')
 elif band and t[1]<lo:bad.append('띠 아래')
 elif t[1]>hi:bad.append('띠 위')
 if a[3]>g:bad.append('갭')
 if not a[6][1] or pc(*a[6])>25:bad.append('압도')
 if delta(a,b)<-b[4]:bad.append('켬 하락')
 return bad
def queen(lv,point=None):
    ref=rd(out/f'squad-full-control-{lv}.json')['out']['stock']['off']['v']
    vals=[]
    for role in ('full','trio','solo'):
        opt='-'+point if point else ''
        a=rd(out/f'squad-{role}-shadowqueen-{lv}{opt}.json')['out']['solo' if point else 'stock']
        vals.append(tuple((a[k]['v']/ref if a[k]['v'] is not None else None) for k in ('off','on')))
    return vals
def queen_gate(point=None):
    # L20 is the tier balance gate; show the same reference cut-offs diagnostically at L16.
    vals=[a[1] for a in queen(20,point)]
    return [f'{role} 문' for v,n,role in zip(vals,(1.7,.8,.2),('5인','3인','단독')) if v is None or v<n]
def pick_file(p,k):
    return out/p/f'offers-{k}.json'
stock,options,advice,received={},{},{},{}
norm=lambda p,k: tuple((rd(p/f'team-{k}-20.json')['out']['stock'][x]['v']/rd(p/'team-control-20.json')['out']['stock']['off']['v']) for x in ('off','on'))
for k in kits:
    t=team(f'team-{k}-20')
    ms={}
    for p in pools:
        a,b,ch=pair(res(d11/p/f'offers-{k}.json'),res(pick_file(p,k)))
        pre,now=calc(a,'stock'),calc(b,'stock')
        ms[p]=(pre,now,ch,gates(k,t,now,pre)+(queen_gate() if k=='shadowqueen' else []))
    stock[k]=(t,ms)
    options[k]=[]
    for row in draft['axes'].get(k,[]):
        point=row['id']
        t2=team(f'axis-team-{k}-{point}','solo')
        z={}
        for p in pools:
            a,b,ch=pair(res(pick_file(p,k)),res(out/p/f'axis-{k}-{point}.json'))
            assert ch==0,(k,point,p)
            now,x=calc(a,'stock'),calc(b,'solo')
            pre=ms[p][0]
            bad=gates(k,t2,x,pre)
            if delta(x,now)<-now[4]: bad.append('현 시범 켬 하락')
            if k=='shadowqueen': bad+=queen_gate(point)
            z[p]=(pre,now,x,bad)
        options[k].append((point,t2,z,row['values']))
    good=[x for x in options[k] if all(not x[2][p][3] for p in pools)]
    if not any(n for *_,n in ms.values()): advice[k]='유지'
    elif good:
        base=draft['outliers'][k]
        def v(path):
            x=base
            for part in path.split('.'): x=x[int(part)] if isinstance(x,list) else x[part]
            return x
        x=min(good,key=lambda zz:(sum(abs(v(path)-val) for path,val in zz[3].items()),tuple(zz[3].values())))
        received[k]=x[3]; advice[k]='받음 '+x[0]
    else: advice[k]='조정'
print('## D12-captain-band-trials-and-recruit-pass3\n')
NAMES=founder.NAMES
print(f'측정 기준 `{known}`, 비교 `{prior}`. 게임 코드 변경 없음. 영입은 전투가 본 판정, 굴림은 참고.\n')
print('| 대장 | 단 | 구/새 백중 갭·압도 | L20 팀 끔→켬 | 창설 표시→자료 | 권고 |\n|---|---|---|---|---|---|')
for k in kits:
    t,ms=stock[k]; effect=' / '.join(f'{ms[p][1][3]:+.2f}pp·{fr(ms[p][1][6])}' for p in pools)
    d=founders.get(k)
    label=NAMES[d['d']]+'→'+NAMES[d['data']] if d else '—'
    print(f'| {k} | {tiers.get(k,1)} | {effect} | {fmt(t)} | {label} | {advice[k]} |')
print('\n| 바뀐 영입 대장 | 단 | 전투 D9→D12 | 굴림 D9→D12 | 전투 목표 | 권고 |\n|---|---|---|---|---|---|')
for k in adjusted:
    *_,low,high=lim(k)
    change=['→'.join(str(x[m]['caps'][k]['joined'][0]) for x in rec) for m in modes]
    n=rec[-1]['battle']['caps'][k]['joined'][0]
    recommendation='유지' if low<=n<=high else '조정'
    print(f'| {k} | {tiers[k]} | {change[0]} | {change[1]} | {low}–{high}/48 | {recommendation} |')
print('\n| 창설 대장 | 표시 → 자료 | D11 → D12 팀 L5/L10 끔 | 권고 |\n|---|---|---|---|')
for k in forder:
    a,b=prior_founders[k],founders[k]
    t1,t2=[' / '.join(f'{x[0]:.3f}' for x in d['team'][:2]) for d in (a,b)]
    print(f"| {founder.FOUNDERS[k]} | {NAMES[b['d']]} → {NAMES[b['data']]} | {t1} → {t2} | "+('유지' if b['d']==b['data'] or k=='tactician' else '조정 검토')+' |')
print('\n받음 JSON (게임 미반영):\n\n```json\n'+json.dumps(received,ensure_ascii=False,indent=2)+'\n```')
print('\n### A. 반영 확인·두 후보 묶음\n')
print('D11의 두 고정 후보 풀(구 9201–9212·9301–9312 / 새 9401–9412·9501–9512) 재사용. 10층 × 35 후보, 이미 동일 대장을 담은 행 제외. 양쪽 승률은 같은 후보 및 현행 꺼짐 팔 등급으로 짝지었다. 1 SE는 비교 기준 켬의 이항 표준오차. 게임 변경으로 비대상 대장의 궁극기 역시 달라질 수 있다.\n')
print('| 대장 / 묶음 | L20 팀 끔→켬 | 이전 → 현행 백중 | 켬 변화 / SE | 어려운 판 발동 | 압도 | 등급 재분류 | 문 밖 |\n|---|---|---|---|---|---|---|---|')
for k,(t,ms) in stock.items():
    for p,(b,a,ch,no) in ms.items():
        print(f'| {k} / {p} | {fmt(t)} | {pl(b)} → {pl(a)} | {delta(a,b):+.2f} / {b[4]:.2f}pp | {fr(a[5])} | {fr(a[6])} | {ch} | '+(', '.join(no) or '없음')+' |')
print('\n#### 마검사 D11 0.45 구현 일치\n')
r0=rd(d11/'axis-team-spellblade-0.45.json')['out']['solo']
ctrl0=rd(d11/'team-control-20.json')['out']['stock']['off']['v']
prior_t=tuple(r0[k]['v']/ctrl0 for k in ('off','on'))
print(f'고정 L20 팀 {fmt(prior_t)} → {fmt(stock["spellblade"][0])}.')
for p in pools:
    a,b,ch=pair(res(d11/p/'axis-spellblade-0.45.json'),res(pick_file(p,'spellblade')))
    match=sum((x['arms']['solo']['on'],x['arms']['solo']['fire'])==(y['arms']['stock']['on'],y['arms']['stock']['fire']) for x,y in zip(a,b))
    h=sum(x['arms']['solo']['hash']==y['arms']['stock']['hash'] for x,y in zip(a,b))
    changed=[f"{x['seed']}/{x['id']}" for x,y in zip(a,b) if (x['arms']['solo']['on'],x['arms']['solo']['fire'])!=(y['arms']['stock']['on'],y['arms']['stock']['fire'])]
    print(f'- {p}: 켬 승패·발동 일치 {match}/{len(a)}, 해시 일치 {h}/{len(a)}, 등급 이동 {ch}. 켬 승패·발동 다른 후보: '+(', '.join(changed) or '없음')+'.')
    changed_hash=[y for x,y in zip(a,b) if x['arms']['solo']['hash']!=y['arms']['stock']['hash']]
    keys=Counter(k for y in changed_hash for k in set(y['extraCandidates']))
    if changed_hash:
        print('  해시가 달라진 후보에 동석한 이번 변경 대상 대장(한 후보 중복 제외): '+(', '.join(f'{k} {v}' for k,v in keys.most_common()) or '없음')+f'; 다른 변경 대상 동석 없는 경우 {sum(not y["extraCandidates"] for y in changed_hash)}. 동석은 설명 후보이지 단독 원인 증명은 아니다.')
    if prior_t==stock["spellblade"][0]:
        print('  측정점의 고정 셸 끔/켬 자체는 정확히 일치한다(나머지 대장이 없으므로 독립 비교).')
print('\n#### 시범 6명 축\n\n| 대장 / 축 | 팀 끔→켬 | 구 (백중/어려움/압도/켬 변화/D11 SE/판정) | 새 (같음) |\n|---|---|---|---|')
for k,rows in options.items():
    for point,t,z,_ in rows:
        def cell(p):
            before,now,x,bad=z[p]
            return f'{pl(x)}; {fr(x[5])}; {fr(x[6])}; {delta(x,before):+.2f}pp / {before[4]:.2f}pp; '+(', '.join(bad) or '통과')
        print(f'| {k} {point} | {fmt(t)} | {cell("old")} | {cell("new")} |')
print('\n#### 밤의 여왕 일인군단\n\n| 레벨 / 체력 | 5인 끔→켬 | 3인 끔→켬 | 단독 끔→켬 | 같은 문(1.70 / 0.80 / 0.20) |\n|---|---|---|---|---|')
for lv in (20,16):
    for i in (None,'1.15','1.25','1.35'):
        vs=queen(lv,i)
        v=' / '.join('—' if a[1] is None else '통과' if a[1]>=b else '미달' for a,b in zip(vs,(1.7,.8,.2)))
        print(f'| {lv} / {i or "현행"} | '+' | '.join(map(fmt,vs))+f' | {v} |')
def qq(vals):
 a=[x for x in vals if x is not None]
 return f'{min(a):g}/{median(a):g}/{max(a):g} (n={len(a)})' if a else '—'
def flow(p,lo):
 a=sorted((json.loads(l) for f in p.glob('flow-stock-*.jsonl') for l in f.open()),key=lambda x:x['seed'])
 a=[x for x in a if lo<=x['seed']<lo+48];assert [x['seed'] for x in a]==list(range(lo,lo+48))
 bs=[f for r in a for f in r['fights']]
 powers=[(sum(f[4] for f in bs if f[3]==j),sum(f[3]==j for f in bs)) for j in range(5)]
 e=Counter(r['r']['over'] for r in a)
 fa=[r['r']['calDay'] or None for r in a]
 return a,powers,e,fa
print('\n#### 자연 진행과 재앙 첫 대두일\n')
print('| 빌드 / 시드 | 무모 / 열세 / 백중 / 우세 / 압도 | 구원/어둠/파산/상한 | D60/D90/D120 금고 n·평균·중앙 | 종료일 | 첫 재앙일 | 100일 전 |\n|---|---|---|---|---|---|---|')
for lo in (8101,9101):
 for name,p in (('3ce72e5',d11),(known[:7],out)):
  a,b,e,fa=flow(p,lo)
  ends='/'.join(str(e[k]) for k in ('salvation','darkness','bankrupt',None))
  money=[[x['dates'][d]['gold'] for x in a if d in x['dates']] for d in ('60','90','120')]
  gs='; '.join(f'{len(v)}/{mean(v):.1f}/{median(v):g}' if v else '—' for v in money)
  print(f'| {name} {lo}–{lo+47} | '+ ' / '.join(fr(x) for x in b)+f" | {ends} | {gs} | {qq(r['r']['day'] for r in a)} | {qq(fa)} | {sum(d is not None and d<100 for d in fa)}/48 |")


print('\n두 새 흐름 표 모두 백중 45–55%·우세 85–90% 기준 안이다. 재앙 첫 대두 중앙은 8101 묶음 118→122일, 9101 묶음 142→118일로 엇갈리고, D100 전은 9→10 및 12→12였다. 한쪽 중앙만 보고 재앙 시계가 전반적으로 빨라졌다고 보지 않는다.')
print('\n### B. 자연 영입 숫자 3차\n')
def fq(q):return '—' if not q[0] else f'{q[1]:g}/{q[2]:g}/{q[3]:g} (n={q[0]})'
for m in modes:
 r=rec[-1][m]
 print(f"\n#### {m}: 엔딩 {dict(r['ends'])}\n")
 print('| 대장/단 | D9→D10→D11→D12 / 목표 | 과제합류/적장합류/기타 | 마지막 상태 | 과제 공개일 / 기한일 | 실제 떠난 이유 상위 |\n|---|---|---|---|---|---|---|')
 for k,c in r['caps'].items():
  _,_,_,_,l,h=lim(k);n=c['joined'][0]; seq='→'.join(str(stage[m]['caps'][k]['joined'][0]) for stage in rec)
  gs=[z['caps'][k] for z in runs[m] if z['caps'][k]['last']=='joined']
  route=Counter(next((z['events'][i-1][1] for i,(_,s) in enumerate(z['events']) if s=='joined' and i),None) for z in gs)
  status=', '.join(f'{k0}:{v}' for k0,v in sorted(c['last'].items()))
  loss='; '.join(f'{s} ×{v}' for s,v in c['lost']) or '—'
  print(f"| {k}/{c['tier']} | {seq}/48 ({l}–{h}); "+('안' if l<=n<=h else '위' if n>h else '아래')+f" | {route['pursuing']}/{route['foe']}/{n-route['pursuing']-route['foe']} | {status} | {fq(c['open'])} / {fq(c['deadline'])} | {loss} |")
 print('\n| 대장/조건 | 공개 즉시 충족 | 공개 뒤 충족 지연 | 떠날 때 미달 | 과제 중으로 끝날 때 미달 |\n|---|---|---|---|---|')
 for k,c in r['caps'].items():
  for q,v in c['conditions'].items():
   print(f"| {k}/{q} | {v['already']}/{c['open'][0]} | {fq(v['firstAfterOpen'])} | {v['lostUnmet']} | {v['openUnmet']} |")
 if m=='roll': print(f"\n실제 굴림 도박 출격: {sum(z['gambleSent']>0 for z in runs[m])}/48, 성공: {sum(z['gambleWon']>0 for z in runs[m])}/48.")
 print('\n4단 0/48은 단의 희귀 범위 안이므로 불능 증거가 아니다. 과제·영입 의뢰·적장 합류를 분리해서 판독한다.\n')
print('\n#### 바꾸지 않은 대장 중 전투 목표 밖\n')
for k,c in rec[-1]['battle']['caps'].items():
    if k in adjusted:continue
    lo,hi=lim(k)[-2:]
    n=c['joined'][0]
    if not lo<=n<=hi:
        old=rec[-2]['battle']['caps'][k]['joined'][0]
        print(f'- {k} {old}→{n}/48 (목표 {lo}–{hi})')
def joined(z,k):
    return next((d for d,s in z['caps'][k]['events'] if s=='joined'),None)
def display(d):
    return '—' if d is None else str(d)
def pct(n,d):
    return f'{n}/{d} ({n/d:.1%})' if d else '—'
def counter(m):
    z=sorted((json.loads(l) for f in out.glob(f'counter-{m}-*.jsonl') for l in f.open()),key=lambda x:x['seed'])
    assert [x['seed'] for x in z]==list(range(9001,9049))
    assert all(x['mode']==m and x['arm']=='no-demon-task' for x in z)
    return z
print('\n#### 마귀 사냥꾼의 과제·누적 곡선\n')
print('일 단위 생애 관측: 통과는 pursuing 처음, 공개/완료는 장별 기록. 문턱 곡선은 각 판의 실측 경로를 고정하여 괴물·마법·무사 20일이 함께 맞은 첫 관측일을 센다. 공개 후 60일 포함, 엔딩으로 관측이 끝난 판은 이후를 추정하지 않았다. 기한 내 충족은 합류와 다르다.\n')
for m in modes:
    a=runs[m]; base=counter(m); olds=rr.load(d11,m)
    print(f'\n##### {m}\n')
    paths=sum(x['dispatches']!=y['dispatches'] for x,y in zip(a,base))
    normal=sum([z for z in x['dispatches'] if not z[3]]!=[z for z in y['dispatches'] if not z[3]] for x,y in zip(a,base))
    differs=[x['seed'] for x,y in zip(a,base) if x['dispatches']!=y['dispatches']]
    print(f'동일 빌드·시드에서 가상으로 이 과제 통과만 막았을 때 실제 출격열 변화 {paths}/48, 대장 영입 의뢰를 뺀 일반 출격열 변화 {normal}/48. 이는 봇의 의뢰 점수에서 대장 의뢰를 우선하고(같은 시드라도 추가 출격), 합류로 이후 편성·같은 날 후속 의뢰가 달라질 수 있기 때문이다. 아래를 정확한 반사실 합류 수로 쓰지 않는다. 달라진 시드: '+(', '.join(map(str,differs)) or '없음')+'.\n')
    print('| 4단 | D11 → D12 | D12 마귀 과제만 차단 | D11 대비 신규 합류 시드(거기서 마귀 합류일 / 본인 합류일 / 차단 시 합류일) |\n|---|---|---|---|')
    for k in ('titan','shadowqueen','dragonslayer'):
        n0=sum(joined(z,k) is not None for z in olds);n1=sum(joined(z,k) is not None for z in a);n2=sum(joined(z,k) is not None for z in base)
        cases=[f"{z['seed']} ({display(joined(z,'demonhunter'))}/{joined(z,k)}/{display(joined(w,k))})" for q,z,w in zip(olds,a,base) if joined(q,k) is None and joined(z,k) is not None]
        print(f"| {k} | {n0}→{n1} | {n2} | "+(', '.join(cases) or '—')+' |')
    print('\n| 괴물/마법 문턱 | 공개 즉시 동시 충족 | 공개 후 60일 안 동시 충족 | 첫 충족일(절대일) |\n|---|---|---|---|')
    active=[z for z in a if z['metrics']['atOpen']]
    for q in (30,35,40,45,50):
        for w in (4,6,8,10):
            match=[z['metrics']['joint'].get(f'{q}/{w}') for z in active]
            open0=sum(z['metrics']['atOpen']['m']>=q and z['metrics']['atOpen']['a']>=w and z['metrics']['atOpen']['peaceful'] for z in active)
            print(f'| {q}/{w} | {pct(open0,len(active))} | {pct(sum(v is not None for v in match),len(active))} | {qq(match)} |')
    stages=Counter()
    for z in a:
        if any(k=='pursuing' for _,k in z['caps']['demonhunter']['events']):stages['과제 통과']+=1
        if z['demonStory']:stages['의뢰 공개']+=1
        for i in (0,1):
            if any(k=='demonhunter' and ch==i and x in ('success','great') for _,k,ch,x in z['missions']):stages[f'{i+1}장 성공']+=1
        j=joined(z,'demonhunter')
        if j is not None:stages['합류']+=1
    print('\n'+', '.join(f'{k} {v}/48' for k,v in stages.items())+'.\n')
    print('| 시드 | 공개/괴물·마법 누적 | 괴물 30·35·40·45·50 | 마법 4·6·8·10 | 재앙 | 통과 | 장별 공개/완료 | 엔딩 | 합류 |\n|---|---|---|---|---|---|---|---|---|')
    for z in a:
        v=z['metrics'];s=v['atOpen'];c=z['caps']['demonhunter']
        early='—' if s is None else f"{s['day']} / {s['m']}·{s['a']}"
        nums=lambda key,ks:'/'.join(display(v['counts'][key].get(str(k))) for k in ks)
        published=';'.join(f'{ch+1}:{day}' for day,ch,_ in z['demonStory']) or '—'
        finished=';'.join(f'{ch+1}:{day} {x}' for day,k,ch,x in z['missions'] if k=='demonhunter') or '—'
        passed=next((d for d,k in c['events'] if k=='pursuing'),None)
        print(f"| {z['seed']} | {early} | {nums('monster',(30,35,40,45,50))} | {nums('magic',(4,6,8,10))} | {display(z['firstCalamity'])} | {display(passed)} | {published} / {finished} | {z['endDay']} | {display(joined(z,'demonhunter'))} |")
    print('\n빛의 사도 상급 대원 분포(미공개/기한일까지 미관측 제외, 그날 마지막 실제 표본):')
    for t in ('open','deadline'):
        q=Counter(z['metrics']['light'][t][1] for z in a if t in z['metrics']['light'])
        print(f'- {t}: '+', '.join(f'{v}명 ×{n}판' for v,n in sorted(q.items()))+f'; 관측 {sum(q.values())}/48.')
    print('\n서리 영주 기한 없음(현행 조건에는 북부 평판 10 및 존속만). 공개·30일 뒤·엔딩의 북부/왕국 평판과 북부 평판 문턱 처음 관측한 날. 처음에는 중립 0이 포함되므로 공개 이후 첫 충족(북부 존속)도 함께 적는다. 30일 전에 엔딩이면 —.\n')
    print('| 시드 | 공개일: 북부/왕국 | +30일: 북부/왕국 | 기한 | 엔딩일: 북부/왕국 | 북부 0/5/10 첫 게임일 | 북부 0/5/10 공개 이후 첫 게임일 |\n|---|---|---|---|---|---|---|')
    for z in a:
        v=z['metrics'];f=v['frost']
        at=lambda k:'—' if k not in f else '{}일: {:+g}/{:+g}'.format(*f[k])
        fmt_reach=lambda k:'/'.join(display(v['reach'][k].get(str(y))) for y in (0,5,10))
        print(f"| {z['seed']} | {at('open')} | {at('plus30')} | 없음 | {at('end')} | {fmt_reach('north')} | {fmt_reach('northAfterOpen')} |")
print('''
권고:
- 마귀 사냥꾼 **40/6 유지**: 전투에서 공개 47판(즉시 0), 60일 안 세 조건을 함께 관측 19판, 실제 통과 19판, 합류 14/48(2단 목표 8–20). 굴림 25/48은 참고로 남기고 공통값을 곧바로 죄지 않는다. 굴림의 고정 경로 동시 충족 31판과 실제 과제 통과 30판은 같은 수치가 아니다.
- 서리 영주 북부 +10은 전투 6→10/48로 목표 안이다. +0·+5·+10을 공개 후 달성한 판이 14·13·12로 낮은 문턱이 우연히 하나 더 잡는 정도이므로 현행 유지. 빛의 사도 8/48도 전투 목표 안(굴림 36/48과 분리).
- 성광 기사 17/48·저주술사 16/48는 1단 20 아래, 해방 검투사 21/48는 범위 안이다. 야수 조련사 8/48는 3단 목표 안. 전투·굴림 평균으로 합치거나 남은 병목이 같은 원인이라고 보지 않는다.
- 4단 전투 거신 3·밤의 여왕 3·용살자 2로 아직 목표 안. 거신은 과제 차단에서 2로 돌아가지만, 9011은 마귀 사냥꾼 합류 D120 뒤 거신이 D176에 들어오는 한 사례이고, 9019는 차단해도 D105에 (현행 D117보다 일찍) 들어온다. 밤의 여왕과 용살자에도 조합별 차이가 있어, 효과를 단일 전력 상승으로 환원하지 않는다. 지금 4단 문턱을 변경하지 말고 후속 시드에서 연쇄를 본다.
''')

print('\n### C. 창설 난이도 재확인')
founder.report(founders,forder)
print('\n| 표시와 자료가 다른 대장 | D11 자료 | 표시 | D12 자료 | 구원 |\n|---|---|---|---|---|')
for k in forder:
    p,n=prior_founders[k],founders[k]
    if n['d']!=n['data']: print(f"| {founder.FOUNDERS[k]} | {NAMES[p['data']]} | {NAMES[n['d']]} | {NAMES[n['data']]} | {p['ends'][0]}→{n['ends'][0]}/24 |")
print('\n창설 216판 모두 구원, 9명 모두 D·C 도달 중앙일은 D11과 같다. 해결사 L5/L10 끔 0.738/0.725도 그대로이고, 궁극기 켬 L20은 '+f"{prior_founders['fixer']['team'][2][1]:.3f}→{founders['fixer']['team'][2][1]:.3f}"+'이다. 표시와 다른 네 명은 순위상 차이로서 보고하되, 구원율과 초반 진행에서 추가로 갈린 것이 없어 즉시 표시를 뒤집을 근거로 보지 않는다.')
