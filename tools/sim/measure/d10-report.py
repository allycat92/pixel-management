"""Report independently paired D10 axes and natural recruitment; requires all raw runs."""
from pathlib import Path
from statistics import mean, median
from collections import Counter
from math import sqrt
import copy, importlib, json, sys
out,old=map(Path,sys.argv[1:3])
measure=Path(__file__).resolve().parent
starter=importlib.import_module('d10-starter-summary')
starters,starter_order=starter.load(out)
rr=importlib.import_module('d10-recruit-summary')
J=lambda p:json.loads(p.read_text())
raw={m:rr.load(out,m) for m in ('battle','roll')}
rc={m:rr.report(rs) for m,rs in raw.items()}
prev={m:rr.report(rr.load(old,m)) for m in raw}
tiers=raw['battle'][0]['tiers']
draft=J(measure/'d10-drafts.json')
changed='fieldmedic inquisitorlord shadowqueen liberator warlord frostjarl spellblade admiral khan demonhunter veteran'.split()
recruit='windhunter shadowlord bard beastmaster runesmith pilgrim saintknight hexer liberator elfwarden warlord siegemaster inquisitorlord frostjarl demonhunter lightbearer titan'.split()
assert set(recruit)<=set(tiers),set(recruit)-set(tiers)
ranges={1:(.95,1.2,.9,30,20,48),2:(.95,1.2,.9,30,8,20),3:(1.25,1.5,1.2,35,3,10),4:(1.7,float('inf'),1.7,35,0,3)}
def pc(a,b):return 100*a/b if b else 0
def nd(a,b):return f'{a}/{b} ({pc(a,b):.1f}%)' if b else '—'
def quant(a):
 a=[x for x in a if x is not None]
 return f'{min(a):g}/{median(a):g}/{max(a):g} (n={len(a)})' if a else '—'
def fq(r):return f'{r[1]:g}/{r[2]:g}/{r[3]:g} (n={r[0]})' if r[0] else '—'
def ratio(file,lv,mode='stock'):
 a=J(out/f'{file}.json')['out'][mode]
 ref=J(out/f'team-control-{lv}.json')['out']['stock']['off']['v']
 return tuple(a[x]['v']/ref if a[x] and a[x]['v'] is not None else None for x in ('off','on'))
def render(a):return '→'.join('—' if x is None else f'{x:.3f}' for x in a)
def mixed(r,mode):
 e=[x for x in r if x['band']==2]
 vals=[x['arms'][mode] for x in e]
 n=len(vals);assert n
 off=sum(x['off'] for x in vals);on=sum(x['on'] for x in vals)
 fires=[]
 for f in (lambda x:x<=2,lambda x:x==4):
  a=[x['arms'][mode]['fire'] is not None for x in r if f(x['band'])]
  fires.append((sum(a),len(a)))
 dead=[x['arms'][mode]['firstDown'][0] for x in r if x['arms'][mode]['firstDown'][0] is not None]
 return dict(n=n,off=off,on=on,gap=pc(on-off,n),hard=fires[0],easy=fires[1],sd=sqrt((on/n)*(1-on/n)/n)*100,down=dead)
def offer(path):return J(path)['results']
def pair(a,b):
 assert len(a)==len(b)==350
 key=lambda x:(x['seed'],x['id'],x['sameKey'])
 assert len(set(map(key,a)))==350 and list(map(key,a))==list(map(key,b))
 n=sum(x['band']!=y['band'] for x,y in zip(a,b))
 p=[(dict(x,band=y['band']),y) for x,y in zip(a,b) if not x['sameKey']]
 return [x for x,y in p],[y for x,y in p],n
def w(a):return f"{a['off']}→{a['on']}/{a['n']} ({a['gap']:+.1f}pp)"
def dw(a,b):return pc(a['on'],a['n'])-pc(b['on'],b['n'])
def limits(k):return ranges[tiers.get(k,1)]
def fails(k,x,s,b,full=True):
 lo,hi,f,g,_,_=limits(k)
 y=[]
 if x is None:y.append('미측정')
 elif x<f:y.append('바닥')
 elif full and x<lo:y.append('띠 미달')
 elif x>hi:y.append('띠 초과')
 if s['gap']>g:y.append('갭')
 if not s['easy'][1] or pc(*s['easy'])>25:y.append('압도')
 if dw(s,b)<-b['sd']:y.append('켬 하락')
 return y
def flow(root,lo):
 a=sorted((json.loads(l) for f in root.glob('flow-stock-*.jsonl') for l in f.open()),key=lambda r:r['seed'])
 a=[r for r in a if lo<=r['seed']<lo+48]
 assert [r['seed'] for r in a]==list(range(lo,lo+48))
 fs=[y for r in a for y in r['fights']]
 e=Counter(r['r']['over'] for r in a)
 ns=[(sum(f[4] for f in fs if f[3]==i),sum(f[3]==i for f in fs)) for i in range(5)]
 gg=[[r['dates'][d]['gold'] for r in a if d in r['dates']] for d in ('60','90','120')]
 e='/'.join(str(e[k]) for k in ('salvation','darkness','bankrupt',None))
 gs='; '.join(f'{len(v)}/{mean(v):.1f}/{median(v):g}' if v else '0/—/—' for v in gg)
 return ns,e,gs,quant(r['r']['day'] for r in a)

stat={};axes={};recommend={};accepted={}
for k in dict.fromkeys(changed+list(draft['outliers'])):
 op=offer(old/f'offers-{k}.json')
 np=offer(out/f'offers-{k}.json')
 p,q,moved=pair(op,np)
 b,s=mixed(p,'stock'),mixed(q,'stock')
 t=ratio(f'team-{k}-20',20)
 stat[k]=(b,s,t,moved)
 if k not in draft['axes']:
  recommend[k]='유지' if not fails(k,t[1],s,b) else ('되돌림 후보' if '켬 하락' in fails(k,t[1],s,b) else '조정')
  continue
 opts=[]
 path,ps=draft['axes'][k]
 for v in ps:
  base,now,ch=pair(np,offer(out/f'sweep-{k}-{v:g}.json'))
  assert ch==0
  ar=mixed(now,'solo');st=mixed(base,'stock')
  ti=ratio(f'sweep-team-{k}-{v:g}-20',20,'solo')
  opts.append((v,ti,ar,st,fails(k,ti[1],ar,st)))
 axes[k]=opts
 good=[x for x in opts if not x[-1]]
 near=[x for x in opts if x[-1]==['띠 미달']]
 if good:
  v=good[0][0]; recommend[k]=f'받음 {v:g}'
  pth=path.split('.'); node=accepted[k]=copy.deepcopy(draft['outliers'][k])
  for x in pth[:-1]:node=node[x]
  node[pth[-1]]=v
 elif near:
  v,t0,_,_,_=near[0];recommend[k]=f'조정 {v:g} (띠까지 {limits(k)[0]-t0[1]:.3f})'
 else:
  v,ti,ar,st,why=min(opts,key=lambda e:(len(e[-1]),abs(limits(k)[0]-(e[1][1] or 0))))
  recommend[k]=f'버림 (근접 {v:g}: '+', '.join(why)+')'

print('## D10-captain-retune-check\n\n기준: `af7815f91c7728c6514a1fcb00d87092abcace98`, 비교: `a1f3eb93`. 지시 후속 `227d8a0`는 문서만 바꿨으며, 전술가는 주인 결정대로 쉬운 시작 역할을 유지하고 측정에서 제외했다. 후속 `f373632`에서 난이도 표시만 추가된 빌드로 E와 회귀를 실행했다. 게임 코드는 수정하지 않았다.\n')
print('### 결정표\n')
print('| 대장 | 단 / 팀 띠·바닥·갭 상한 | 현행 팀 끔→켬 | 현행 백중 갭 / 압도 | 시안 | 자연 합류 D9→D10 전투 / 굴림 (목표) | 창설 난이도 표시→자료 | 권고 |\n|---|---|---|---|---|---|---|---|')
for k in dict.fromkeys(changed+list(draft['outliers'])+recruit+list(starter.FOUNDERS)):
 tier=tiers.get(k,1)
 lo,hi,f,g,rlo,rhi=limits(k)
 st=stat.get(k)
 if st:
  b,s,t,_=st; tm=render(t); features=f"{s['gap']:+.1f}pp / {nd(*s['easy'])}"
 else:tm=features='이번 팀 비교 아님'
 if k in tiers:
  rrj=lambda m:f"{prev[m]['caps'][k]['joined'][0]}→{rc[m]['caps'][k]['joined'][0]}"
  js=f'{rrj("battle")} / {rrj("roll")} ({rlo}–{rhi}/48)'
 else:js='창설'
 opt='; '.join(f'{v:g}: {ti[1]:.3f}' for v,ti,*_ in axes[k]) if k in axes else '—'
 adv=recommend.get(k,'유지')
 if k in recruit:
  bn,rn=[rc[m]['caps'][k]['joined'][0] for m in ('battle','roll')]
  if any(not rlo<=n<=rhi for n in (bn,rn)):
   adv += ' / 영입 조정 검토' if k in recommend else ' → 영입 조정 검토'
 sd0=starters.get(k)
 diff=f"{starter.NAMES[sd0['d']]}→{starter.NAMES[sd0['data']]}" if sd0 else '—'
 print(f'| {k} | {tier} / {lo:g}–{hi:g}·{f:g}·{g}pp | {tm} | {features} | {opt} | {js} | {diff} | {adv} |')
print('\n받음 값(전체 시안; 적용 아님):\n\n```json\n'+json.dumps(accepted,ensure_ascii=False,indent=2)+'\n```')
print('\n### A. 현행 반영과 자연 진행\n\n9명 키트, 마귀 사냥꾼·고참 대조(키트 불변), 팀 일반 대조로 해석했다. 기준 태그는 게임 과제표를 따르므로 해방 검투사는 1단(본문 2단 표기와 다르지만 기준 수치는 같음). 후보 묶음은 D9와 동일, 같은 대장 중복 제외; 분류 이동 시 현행 등급에 전후 모두 고정. 켬 SE는 전 팔 이항 표준오차.\n')
print('| 대장 | D9→D10 팀 | D9→D10 백중 | 켬 변화/SE | 어려운 판 | 압도 | 재분류 | 실패 문 |\n|---|---|---|---|---|---|---|---|')
for k,(b,s,t,n) in stat.items():
 oldteam=J(old/f'team-{k}-20.json')['out']['stock']
 ref=J(old/'team-control-20.json')['out']['stock']['off']['v']
 ot=tuple(oldteam[x]['v']/ref for x in ('off','on'))
 print(f"| {k} | {render(ot)} → {render(t)} | {w(b)} → {w(s)} | {dw(s,b):+.1f} / {b['sd']:.1f}pp | {nd(*s['hard'])} | {nd(*s['easy'])} | {n} | {', '.join(fails(k,t[1],s,b)) or '없음'} |")
qstock=offer(out/'offers-shadowqueen.json')
qold=offer(old/'offers-shadowqueen.json')
qfrozen=mixed([dict(a,band=b['band']) for a,b in zip(qstock,qold) if not b['sameKey']],'stock')
qnow=stat['shadowqueen'][1]
print(f"\n밤의 여왕은 현행 예측 분류에서는 갭 {qnow['gap']:+.2f}pp로 +35pp를 {qnow['gap']-35:+.2f}pp 넘는다. D9 예측 분류를 고정하면 {w(qfrozen)}. 현행 분류 기준 실패는 그대로 표시하되, 재분류에 민감한 경계점이라 곧바로 되돌리기보다 독립 후보 묶음에서 재확인을 권한다. 제독은 갭은 통과하지만 압도와 켬 하락을 둘 다 넘으므로 피해 하향 조치 재검토 우선.\n")
print('\n예상 fire 후보 (현행; 변경하지 않음). 어려운 판은 동일 후보에서 세 예상 등급을 각각 집계했다.\n')
print('| 대장 | 무모 | 열세 | 백중 | 어려운 판 합계 |\n|---|---|---|---|---|')
for k in ('admiral','inquisitorlord','shadowqueen','spellblade','khan'):
 rows=[r for r in offer(out/f'offers-{k}.json') if not r['sameKey']]
 a=[(sum(r['arms']['stock']['fire'] is not None for r in rows if r['band']==i),sum(r['band']==i for r in rows)) for i in range(3)]
 print(f'| {k} | '+' | '.join(nd(*v) for v in a)+f" | {nd(sum(x for x,y in a),sum(y for x,y in a))} |")
print('\n밤의 여왕, 각 레벨 5인 일반 대조=1.00 (4단 5인 ≥1.70, 3인 ≥0.80, 단독 ≥0.20, 별도 단독 ≥1.00 표시):\n\n| 레벨 | 5인 | 3인 | 단독 |\n|---|---|---|---|')
for l in (20,16):
 ref=J(out/f'squad-full-control-{l}.json')['out']['stock']['off']['v']
 a=[]
 for s in ('full','trio','solo'):
  run=J(out/f'squad-{s}-shadowqueen-{l}.json')['out']['stock']
  a.append(tuple(run[x]['v']/ref if run[x]['v'] is not None else None for x in ('off','on')))
 print(f'| {l} | '+' | '.join(map(render,a))+' |')
print('\n밤의 여왕 L20은 세 편성 문과 단독 1.00을 통과한다. L16은 3인·단독 최소 문을 넘지만 5인 1.70과 단독 1.00 표시에는 못 미친다.\n')
print('\n| 묶음 | 무모 | 열세 | 백중 | 우세 | 압도 | 구원/어둠/파산/상한 | 금고 D60; D90; D120 (n/평균/중앙) | 종료일 | 백중 / 우세 범위 |\n|---|---|---|---|---|---|---|---|---|---|')
for lo in (8101,9101):
 for label,p in [('D9',old),('D10',out)]:
  bs,e,g,d=flow(p,lo)
  tags=['통과' if a<=pc(*bs[i])<=b and bs[i][1] else '범위 밖' for i,a,b in ((2,45,55),(3,85,90))]
  print(f'| {label} {lo}–{lo+47} | '+' | '.join(nd(*z) for z in bs)+f" | {e} | {g} | {d} | {' / '.join(tags)} |")
print('\n키트와 영입 조건이 동시에 달라진 자연 진행 비교이므로 결과를 단일 변화에 귀속하지 않는다. 예상 fire 값은 바꾸지 않았다.\n')
print('### B. 생존 시안\n\n첫 쓰러짐은 궁극기 끔 팔에서 원래 350 후보, 같은 대장 중복을 제거한 표본을 사용했다. 시안은 이전 D9 시안에 이번 지정 값을 더한 것이므로 현행과의 차이를 체력만의 효과로 보지 않는다.\n')
print('| 대장/점 | 팀 L20 | L10 | 백중 | 켬 변화/SE | 어려운 판 | 압도 | 첫 쓰러짐/유효 및 중앙 초 | 문 |\n|---|---|---|---|---|---|---|---|---|')
for k,pts in axes.items():
 _,s,t,_=stat[k]; k10=k in ('shadowlord','bard')
 n0=J(out/f'offers-{k}.json')['results']; n=sum(not x['sameKey'] for x in n0)
 for v,ti,ar,b,why in [('현행',t,s,s,fails(k,t[1],s,s)),*pts]:
  label=f'{v:g}' if v!='현행' else v
  l10=render(ratio(f'team-{k}-10' if v=='현행' else f'sweep-team-{k}-{v:g}-10',10,'stock' if v=='현행' else 'solo')) if k10 else '—'
  dd=f"{len(ar['down'])}/{n} ({median(ar['down']):g}s)" if ar['down'] else f"0/{n}"
  print(f"| {k} {label} | {render(ti)} | {l10} | {w(ar)} | {dw(ar,b):+.1f}/{b['sd']:.1f}pp | {nd(*ar['hard'])} | {nd(*ar['easy'])} | {dd} | {', '.join(why) or '통과'} |")
print('\n5명 기본 시안 combined (추천 확정 묶음이 아님). 섞인 후보를 한 번 함께 돌렸고, 균형팀 L20/L10 고정 셸은 시안 대장이 한 명뿐이라 함께 적용해도 단독 시안과 입력이 같다.\n\n| 대장 | 현행 | 단독 시안 | 함께 적용 | 동반 시안 후보가 있는 경기 |\n|---|---|---|---|---|')
for k in axes:
 r=[x for x in offer(out/f'combined-{k}.json') if not x['sameKey']]
 print(f"| {k} | "+' | '.join(w(mixed(r,m)) for m in ('stock','solo','combined'))+f" | {sum(bool(x['extraCandidates']) for x in r)} |")
print('\n### C. 새 영입 과제 자연 48판 × 2\n')
for mode,r in rc.items():
 print(f"\n#### {mode} / 종료 {dict(r['ends'])}\n")
 print('| 대장 단 | D9→D10 / 목표 | 최종 상태 수 | 합류 경로 (과제/적장/기타) | 공개일 / 기한일 (최소/중앙/최대) | 실제 떠난 이유 상위 |\n|---|---|---|---|---|---|')
 for k,c in r['caps'].items():
  n=c['joined'][0];oldn=prev[mode]['caps'][k]['joined'][0];_,_,_,_,lo,hi=limits(k)
  tag='목표 안' if lo<=n<=hi else '목표 위' if n>hi else '목표 아래'
  route=Counter(v['events'][idx-1][1] if idx else 'unknown' for r0 in raw[mode] if (v:=r0['caps'][k])['last']=='joined' for idx,(_,status) in enumerate(v['events']) if status=='joined')
  parts=(route['pursuing'],route['foe'],n-route['pursuing']-route['foe'])
  print(f"| {k} {c['tier']} | {oldn}→{n}/{r['n']}; {tag} ({lo}–{hi}) | "+', '.join(f'{k0}:{v}' for k0,v in sorted(c['last'].items()))+f" | {parts[0]}/{parts[1]}/{parts[2]} | {fq(c['open'])} / {fq(c['deadline'])} | "+('; '.join(f'{k0} ×{v}' for k0,v in c['lost']) or '—')+' |')
 print('\n| 대장/조건 | 공개 즉시 충족 | 충족까지 경과(최소/중앙/최대) | 떠났을 때 미달 | 끝까지 과제 중 미달 |\n|---|---|---|---|---|---|')
 for k,c in r['caps'].items():
  for c0,v in c['conditions'].items():
   print(f"| {k} / {c0} | {v['already']}/{c['open'][0]} | {fq(v['firstAfterOpen'])} | {v['lostUnmet']} | {v['openUnmet']} |")
 bard=[q['caps']['bard'] for q in raw[mode]]
 for label,key in [('공개 시','mercsAtOpen'),('기한일 관측','mercsOnDeadline'),('기한 초과로 떠날 때','mercsAtExpiry')]:
  print(f"\n음유 검객 {label} 길드 인원: {quant(q.get(key) for q in bard)}")
 if mode=='roll':
  print(f"\n굴림 <40% 의뢰를 한 번 이상 실제 출격: {sum(q['gambleSent']>0 for q in raw[mode])}/48. 한 번 이상 성공: {sum(q['gambleWon']>0 for q in raw[mode])}/48.")
print('\n#### 문턱 확인\n\n| 모드/대장 | 조건 | 공개 즉시 / 공개수 | 공개 이후 한 번이라도 충족 |\n|---|---|---|---|')
for mode,r in rc.items():
 for k in ('demonhunter','runesmith','titan','dragonslayer','shadowqueen'):
  c=r['caps'][k]
  for cond,v in c['conditions'].items():
   if cond.startswith('window:'):continue
   print(f"| {mode} {k} | {cond} | {v['already']}/{c['open'][0]} | {v['firstAfterOpen'][0]} |")
 m=Counter((x[2],x[3]) for z in raw[mode] for x in z['missions'] if x[1]=='demonhunter')
 left=[]
 for z in raw[mode]:
  c=z['caps']['demonhunter']
  if c['last']=='pursuing':
   left.append(z['endDay']-next(d for d,st in c['events'] if st=='pursuing'))
 print(f"\n{mode} 마귀 사냥꾼: 영입 의뢰 결과 {dict(m)}; 미완료 영입 상태에서 과제 통과부터 엔딩까지 {quant(left)}일.\n")
print('\n마귀 사냥꾼은 전투 9판·굴림 17판에서 과제를 깨고도 합류가 0이었다. 전투 9001은 과제를 달성한 날 바로 엔딩, 굴림 9029는 213일 과제 달성→218일 1단계 성공→219일 엔딩. 과제 숫자만 다시 낮추기 전에 재앙 직전부터 영입 의뢰가 뜨고 끝나는 시간도 확인할 것. 룬 대장장이는 전투에서 금고 6,000을 기한 이후에 도달한 경우가 많아 0/48이나 굴림은 25/48: 두 모드 공통으로 금고만 더 조이는 안은 권하지 않는다. 4단 우르그는 전투 목표선에 닿았으나 굴림 10/48: 무전사 30일은 공개 때 전부 충족, 원정 20은 공개 이후 41/48이 한 번 이상 충족했다. 용살자는 무전사 30일보다 보스 3회가 실제 문턱이다. 밤의 여왕은 굴림에서 도박 미충족, 전투에서는 방첩 5와 2만 금고 미달이 더 잦다.\n')
print('\n합류 경로는 joined 직전 상태를 과제 영입(pursuing)·적장 영입(foe)·기타로 나눈다. 예: 굴림 9003에서는 밤의 여왕이 64일 과제 공개, 120일 적장, 137일 합류. 도박 출격·성공 0회였고 과제 의뢰도 없었다. 이 합류는 도박 과제 완주 증거가 아니다.\n')
print('4단 0/48은 희귀 목표 안의 관측값이다. 과제 미달이나 영입 의뢰 단계와 분리해서 해석한다. 독립 표본에서 참 합류율 1/48이면 0/48 확률은 36.4%이며, 봇 표본만으로 플레이어 경로의 불가능을 판정하지 않았다.')

starter.report(starters,starter_order)
