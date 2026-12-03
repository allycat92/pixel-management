"""D11: dual-pool pairing, natural recruitment, founder difficulty, decision table."""
from pathlib import Path
from collections import Counter
from statistics import median,mean
from math import sqrt
import importlib,json,sys
out,d10,d9=map(Path,sys.argv[1:4])
measure=Path(__file__).resolve().parent
rr=importlib.import_module('d11-recruit-summary')
founder=importlib.import_module('d11-starter-summary')
founders,forder=founder.load(out)
prior_founders,_=founder.load(d10)
draft=json.loads((measure/'d11-drafts.json').read_text())
rd=lambda p:json.loads(p.read_text())
res=lambda p:rd(p)['results']
modes=('battle','roll')
runs={m:rr.load(out,m) for m in modes}
rec=[{m:rr.report(rr.load(p,m)) for m in modes} for p in (d9,d10,out)]
tiers=runs['battle'][0]['tiers']
accepted=dict(fixer='1.3',shadowlord='1.45',bard='1.15',pirateking='1.45',liberator='2')
pilot=['spellblade','admiral','khan','frostjarl']
measurekeys=list(accepted)+pilot+['shadowqueen']
rekeys='beastmaster runesmith pilgrim saintknight hexer liberator elfwarden warlord khan siegemaster inquisitorlord frostjarl demonhunter archmagus lightbearer shadowqueen'.split()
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
current={};options={};advice={};received={}
for k in measurekeys:
 t=team(f'team-{k}-20')
 m={}
 for p in ('old','new'):
  pre=d10/f'offers-{k}.json' if p=='old' else out/p/f'previous-{k}.json'
  now=out/p/f'offers-{k}.json'
  a,b,d=pair(res(pre),res(now));m[p]=calc(a,'stock'),calc(b,'stock'),d
 current[k]=t,m
 fail={p:gates(k,t,a,b) for p,(b,a,_) in m.items()}
 if k in pilot:
  opts=[]
  for q in draft['axes'][k]:
   i=q['id'];ts=team(f'axis-team-{k}-{i}','solo');zs={}
   for p in ('old','new'):
    fn=out/p
    a,b,ch=pair(res(fn/f'offers-{k}.json'),res(fn/f'axis-{k}-{i}.json'))
    assert ch==0
    base,s=calc(a,'stock'),calc(b,'solo')
    # Do not weaken the fitted D11 stock by more than 1 SE, nor weaken the previous live build.
    f=gates(k,ts,s,m[p][0])
    if delta(s,base)<-base[4]:f.append('현 시범 대비 켬 하락')
    zs[p]=(s,base,f)
   opts.append((i,ts,zs,q['values']))
  options[k]=opts
  good=[x for x in opts if all(not q[2] for q in x[2].values())]
  if not any(fail.values()):advice[k]='유지'
  elif good:
   # Prefer the smallest change from the live trial, then more conservative damage.
   now={'spellblade':(.4,), 'admiral':(.3,1.3),'khan':(.8,),'frostjarl':(1.9,)}[k]
   pick=min(good,key=lambda x:(sum(abs(a-b) for a,b in zip(x[3].values(),now)),sum(x[3].values())))
   advice[k]=f'받음 {pick[0]}';received[k]=pick[3]
  else:
   advice[k]='되돌림 검토' if all('켬 하락' in v for v in fail.values()) else '조정'
 else:
  advice[k]='유지' if not any(fail.values()) else '조정'
print('## D11-captain-trials-and-recruit-pass2\n')
print('측정 기준 `3ce72e534fbc248732326d2119f2f042ff3a8c53`, 비교 `f373632`. 게임 코드는 수정하지 않았다. 영입은 전투가 본 판정이며 굴림은 참고.\n')
print('| 대장 | 단 | 두 묶음 백중 갭 / 압도 | 팀 끔→켬 | 전투/굴림 합류 D9→D10→D11 (목표) | 창설 표시→자료 | 권고 |\n|---|---|---|---|---|---|---|')
for k in dict.fromkeys(measurekeys+rekeys+list(founder.FOUNDERS)):
 d=str(tiers.get(k,1))
 if k in current:
  t,m=current[k]
  effects='; '.join(f"{p}: {m[p][1][3]:+.1f}pp/{pc(*m[p][1][6]):.1f}%" for p in ('old','new'))
  tm=fmt(t)
 else:effects=tm='—'
 if k in tiers:
  _,_,_,_,l,h=lim(k);j=[]
  for m in modes:j.append('→'.join(str(x[m]['caps'][k]['joined'][0]) for x in rec))
  joins=f"{j[0]} / {j[1]} ({l}–{h}/48)"
 else:joins='창설'
 label=founder.NAMES[founders[k]['d']]+'→'+founder.NAMES[founders[k]['data']] if k in founders else '—'
 adv=advice.get(k,'유지')
 if k in rekeys and not l<=rec[2]['battle']['caps'][k]['joined'][0]<=h:adv+=' / 전투 영입 조정 검토'
 print(f'| {k} | {d} | {effects} | {tm} | {joins} | {label} | {adv} |')
print('\n새로 권하는 축 (게임 미반영, 경로: 값):\n\n```json\n'+json.dumps(received,ensure_ascii=False,indent=2)+'\n```')
print('\n### A. 같은 후보 짝 비교\n')
print('이전/현행에 동일 후보 입력, 각 층 35개(10층 총 350). 같은 대장이 이미 있는 행 제외. 변화는 현행 꺼짐 팔의 예상 등급을 이전과 현재에 같이 적용. 새 묶음도 f373632의 엔진으로 이전 대장을 실제 재실행. 시안은 동일 묶음의 현행 등급 고정. 표준오차는 기준 켬의 이항 1 SE.\n')
print('| 묶음·대장 | 팀 끔→켬 | 이전→현행 백중 | 켬 변화/SE | 어려운 판 발동 | 압도 발동 | 재분류 | 미통과 |\n|---|---|---|---|---|---|---|---|')
for k,(t,m) in current.items():
 for p,(b,s,moved) in m.items():
  print(f"| {p} {k} | {fmt(t)} | {pl(b)} → {pl(s)} | {delta(s,b):+.1f}/{b[4]:.1f}pp | {fr(s[5])} | {fr(s[6])} | {moved} | "+(', '.join(gates(k,t,s,b)) or '없음')+' |')
print('\n판정 요약: 시범 마검사는 압박 45%에서만 양쪽 문을 모두 통과(팀 0.965, 새 압도 25.0%로 경계). 서리 영주는 현행 ×1.9 유지. 제독은 25%·×1.3 점도 구 묶음 갭 +30.43pp가 남고, 칸은 새 묶음 압도 30.0%가 세 점 모두에서 남아 둘 다 확정하지 않는다.\n')
print('\n#### D10 채택 측정점 재현(같은 구 후보)\n\n| 대장 | D10 시안 팀 → D11 현행 팀 | Native 등급 이동 | 켬 승/발동 변경 | 전투 해시 동일 |\n|---|---|---|---|---|')
d10ctrl=rd(d10/'team-control-20.json')['out']['stock']['off']['v']
for k,v in accepted.items():
 d=rd(d10/f'sweep-team-{k}-{v}-20.json')['out']['solo']
 a=res(d10/f'sweep-{k}-{v}.json');b=res(out/'old'/f'offers-{k}.json')
 x,y,moved=pair(a,b)
 changed=sum((r['arms']['solo']['on'],r['arms']['solo']['fire'])!=(s['arms']['stock']['on'],s['arms']['stock']['fire']) for r,s in zip(x,y))
 same=sum(r['arms']['solo']['hash']==s['arms']['stock']['hash'] for r,s in zip(x,y))
 print(f'| {k} | {fmt(tuple(d[q]["v"]/d10ctrl for q in ("off","on")))} → {fmt(current[k][0])} | {moved} | {changed}/{len(x)} | {same}/{len(x)} |')
print('\n측정점 자체 비교와 D10 현행 대비 비교는 다르다. 실제 구현에 들어간 기본기·패시브·궁극기를 기준으로, 고정 셸과 짝 후보 양쪽에서 이식 결과를 확인했다. 해시가 다른 유효 짝 13개를 원본 후보까지 추적했다. 모두 같은 편 그림자 두목(9303/406, 9307/397·294) 또는 적장 퇴역 제독(9201/544)을 함께 포함했다. 두 비대상 대장의 궁극기도 이번 엔진에서 바뀌므로, 해시 차이를 대상 키트의 이식 실패로 볼 근거는 없다.\n')
print('#### 시범 축 두 묶음\n\n| 대장/축 | 팀 끔→켬 | 구 묶음 백중/어려운 판/압도/문 | 새 묶음 백중/어려운 판/압도/문 |\n|---|---|---|---|')
for k,pts in options.items():
 for i,t,z,params in pts:
  def desc(p):
   s,b,f=z[p];return f"{pl(s)}, 어려움 {fr(s[5])}, 압도 {fr(s[6])}, 켬 변화 {delta(s,b):+.1f}pp / SE {b[4]:.1f}pp, "+(', '.join(f) or '통과')
  print(f'| {k} {i} | {fmt(t)} | {desc("old")} | {desc("new")} |')
q=current['shadowqueen'][1]
print(f"\n밤의 여왕 갭 {q['old'][1][3]:+.2f} / {q['new'][1][3]:+.2f}pp: 새 묶음에서도 +35pp를 넘었으므로 D10의 +0.2pp 경계만으로 설명할 수는 없다. 전투력/편성 문과 궁극기 갭 문을 분리한다.\n")
print('\n#### 밤의 여왕 일인군단\n\n| 레벨 | 5인 | 3인 | 단독 |\n|---|---|---|---|')
for lv in (20,16):
  ref=rd(out/f'squad-full-control-{lv}.json')['out']['stock']['off']['v']
  v=[]
  for m in ('full','trio','solo'):
   a=rd(out/f'squad-{m}-shadowqueen-{lv}.json')['out']['stock']
   v.append(fmt([a[x]['v']/ref if a[x] and a[x]['v'] is not None else None for x in ('off','on')]))
  print(f'| {lv} | '+' | '.join(v)+' |')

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
 for name,p in (('a1f3eb9',d9),('f373632',d10),('3ce72e5',out)):
  a,b,e,fa=flow(p,lo)
  ends='/'.join(str(e[k]) for k in ('salvation','darkness','bankrupt',None))
  money=[[x['dates'][d]['gold'] for x in a if d in x['dates']] for d in ('60','90','120')]
  gs='; '.join(f'{len(v)}/{mean(v):.1f}/{median(v):g}' if v else '—' for v in money)
  print(f'| {name} {lo}–{lo+47} | '+ ' / '.join(fr(x) for x in b)+f" | {ends} | {gs} | {qq(r['r']['day'] for r in a)} | {qq(fa)} | {sum(d is not None and d<100 for d in fa)}/48 |")

print('\n현행 두 묶음 모두 백중 45–55%, 우세 85–90%를 통과했다. D10 대비 재앙 첫 대두 중앙은 8101 묶음에서 120.5→118일, 9101 묶음에서 129.5→142일로 방향이 다르다. 100일 전 대두도 11→9판·15→12판으로 줄었다. 엔딩 회귀 시나리오의 작은 시드 묶음만으로 게임이 일관되게 빨라졌다고 보지 않는다.\n')
print('\n### B. 자연 영입 숫자 2차\n')
def fq(q):return '—' if not q[0] else f'{q[1]:g}/{q[2]:g}/{q[3]:g} (n={q[0]})'
for m in modes:
 r=rec[-1][m]
 print(f"\n#### {m}: 엔딩 {dict(r['ends'])}\n")
 print('| 대장/단 | D9→D10→D11 / 목표 | 과제합류/적장합류/기타 | 마지막 상태 | 과제 공개일 / 기한일 | 실제 떠난 이유 상위 |\n|---|---|---|---|---|---|---|')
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
print('\n#### 모드 격차: 첫 충족일(게임 절대일)\n\n| 대장/조건 | 전투 | 굴림 |\n|---|---|---|')
for k in ('runesmith','warlord','siegemaster'):
 for i,cond in enumerate(runs['battle'][0]['conditions'][k]):
  if cond.startswith('window:'):continue
  v=[qq(z['caps'][k]['first'][i] for z in runs[m]) for m in modes]
  print(f'| {k}/{cond} | '+' | '.join(v)+' |')
print('\n#### 마귀 사냥꾼: 과제와 엔딩 사이\n')
for m in modes:
 a=runs[m]
 summary=Counter(z['caps']['demonhunter']['last'] for z in a)
 stages=Counter()
 for z in a:
  c=z['caps']['demonhunter'];did=next((d for d,s in c['events'] if s=='pursuing'),None)
  if did is not None:stages['과제 통과']+=1
  if z['demonStory']:stages['의뢰 공개']+=1
  if any(k=='demonhunter' and ch==0 and outcome in ('great','success') for _,k,ch,outcome in z['missions']):stages['1장 성공']+=1
  if any(k=='demonhunter' and ch==1 and outcome in ('great','success') for _,k,ch,outcome in z['missions']):stages['2장 성공']+=1
 left=[z['endDay']-next(d for d,s in z['caps']['demonhunter']['events'] if s=='pursuing') for z in a if any(s=='pursuing' for d,s in z['caps']['demonhunter']['events'])]
 same=sum(d==0 for d in left)
 print(f'\n{m} 통과/공개/1장/2장: {dict(stages)}; 마지막 상태 {dict(summary)}. 통과일부터 엔딩까지 {qq(left)}일, 당일 종료 {same}/{len(left)}.\n')
 if same:
  ex=next(z for z in a if any(s=='pursuing' and day==z['endDay'] for day,s in z['caps']['demonhunter']['events']))
  print(f"예: 시드 {ex['seed']}, 과제 공개 {ex['caps']['demonhunter']['open']}일, 재앙 {ex['firstCalamity']}일, 과제 통과와 엔딩은 둘 다 {ex['endDay']}일. 엔딩 전에 할 일이 더 남은 구조라 조건 완화와 실제 합류를 별도 평가해야 한다.\n")
 print('| 시드 | 공개일 | 재앙 대두일 | 과제 통과일 | 영입 의뢰 공개(장:일) | 완료(장:일·결과) | 엔딩일 / 남은 날 | 최종 상태 |\n|---|---|---|---|---|---|---|---|')
 for z in a:
  c=z['caps']['demonhunter'];did=next((d for d,s in c['events'] if s=='pursuing'),None)
  note='; '.join(f'{ch+1}:{d}' for d,ch,_ in z['demonStory']) or '—'
  completed='; '.join(f'{ch+1}:{d} {s}' for d,k,ch,s in z['missions'] if k=='demonhunter') or '—'
  print(f"| {z['seed']} | {c['open'] or '—'} | {z['firstCalamity'] or '—'} | {did or '—'} | {note} | {completed} | {z['endDay']} / "+(str(z['endDay']-did) if did is not None else '—')+f" | {c['last']} |")
print('\n조정 판단: 전투에서 45/48이 과제를 통과했지만 모두 미합류, 37/45가 과제 통과 당일 엔딩이었다. 굴림 유일 합류(9036)는 110일 적장이 된 뒤 129일 합류한 것으로 영입 과제를 통한 합류가 아니다. 요구 횟수를 한 번 더 낮추기보다 엔딩 전에 영입 의뢰 두 장을 플레이할 시간과 경로를 먼저 확보하는 쪽을 권한다. 이 결과는 현행 봇 경로의 병목이지 플레이어 합류 불능을 뜻하지 않는다. 룬 대장장이는 전투 5/48로 목표 안에 들어왔지만 굴림 48/48. 주 판정인 전투 기준으로 공통 문턱을 더 조이기보다 굴림 격차를 따로 봐야 한다. 4단은 전투 우르그 2·용살자 0·밤의 여왕 3으로 모두 희귀 목표 안이지만 0인 용살자의 의도적 플레이 경로는 별도 확인할 가치가 있다.\n')
print('### C. 창설 난이도 재측정\n')
founder.report(founders,forder)
print('\n변경 제안 검토: 현재 표시와 자료 단계가 다른 대장만 표기. D10의 같은 시드 자료 단계를 함께 유지해 과도한 순위 해석을 피한다.\n')
print('| 대장 | D10 자료 | 최신 표시 | D11 자료 | 구원 수 D10→D11 | C 도달 중앙 변화 |\n|---|---|---|---|---|---|')
for k in forder:
 a,b=prior_founders[k],founders[k]
 if b['d']==b['data']:continue
 print(f"| {founder.FOUNDERS[k]} | {founder.NAMES[a['data']]} | {founder.NAMES[b['d']]} | {founder.NAMES[b['data']]} | {a['ends'][0]}→{b['ends'][0]} | {a['speed'][1][0]}→{b['speed'][1][0]} |")
print('\n216판 모두 구원이라 완주율만으로 표시 차이를 확정할 수 없다. 해결사는 팀 L5/L10 0.592/0.563→0.738/0.725, C 중앙 46→43일로 개선되어 보통 재검토 후보이나 초반 전투 지표는 여전히 바렌보다 낮다. 의무관 보통과 전술가 쉬움은 이번 자료와 맞는다. 창기병·떠돌이 마법사는 자료 분류가 두 번 연속 어려움이지만 L20 켬 강도와 실전 진행이 달라 한 번에 올리기보다 초반 체감 표시인지부터 구분한다.')
