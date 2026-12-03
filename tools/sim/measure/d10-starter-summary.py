"""Summarize founder-only paired natural runs and transparent difficulty grouping."""
from collections import Counter
from pathlib import Path
from statistics import median
import json,sys

FOUNDERS={
 'blademaster':'검귀 바렌','ironwall':'철벽 수호자','tactician':'전술가','lancer':'창기병',
 'huntress':'덫사냥꾼','hedgemage':'떠돌이 마법사','fieldmedic':'야전 의무관','fixer':'해결사','veteran':'노병'
}
NAMES={1:'쉬움',2:'보통',3:'어려움'}
def load(p):
 def read(o):return json.loads(o.read_text())
 def med(v):
  x=[k for k in v if k is not None]
  return (median(x) if x else None,len(x))
 all={}
 ref={l:read(p/f'team-blademaster-{l}.json')['out']['stock']['off']['v'] for l in (5,10,20)}
 for k in FOUNDERS:
  r=sorted([json.loads(l) for f in p.glob(f'starter-{k}-*.jsonl') for l in f.open()],key=lambda x:x['seed'])
  assert [x['seed'] for x in r]==list(range(9101,9125)),k
  d={x['difficulty'] for x in r};assert len(d)==1
  rows=[tuple(read(p/f'team-{k}-{l}.json')['out']['stock'][s]['v']/ref[l] for s in ('off','on')) for l in (5,10,20)]
  e=Counter(x['end'] for x in r)
  assert sum(e.values())==24
  ends=tuple(e[k0] for k0 in ('salvation','darkness','defeat','bankrupt',None))
  other=sorted(str(t) for t in set(e)-{'salvation','darkness','defeat','bankrupt',None})
  assert not other,other
  early={n:Counter({p:sum(x['early'][n][p] for x in r) for p in ('n','won','disaster')}) for n in ('60','120')}
  day=med(x['endDay'] for x in r)
  speed=[med(x['reach'][lv] for x in r) for lv in ('2','3')]+[med(x['starterLv10'] for x in r)]
  money=[med(x['dates'].get(n,{}).get('gold') for x in r) for n in ('60','90','120')]
  all[k]=dict(d=d.pop(),team=rows,ends=ends,early=early,day=day,speed=speed,money=money,
              deaths=sum(x['deaths'] for x in r),injuries=sum(x['injuries'] for x in r),days=sum(x['injuryDays'] for x in r))
 def rank(f):
  s={k:f(v) for k,v in all.items()}
  v=sorted(s.values(),reverse=True)
  return {k:median(i+1 for i,x in enumerate(v) if x==s[k]) for k in s}
 def pace(s):
  days=tuple((v if v is not None else 366)+(24-n)*366/24 for v,n in s['speed'])
  return (-sum(days),-s['day'][0])
 def shell(s):return (s['team'][0][0]+s['team'][1][0])/2
 metrics=[rank(lambda x:x['ends'][0]),rank(pace),rank(shell)]
 order=sorted(all,key=lambda k:(sum(rank[k] for rank in metrics),-all[k]['ends'][0],-shell(all[k]),k))
 for i,k in enumerate(order):all[k].update(data=1+i//3,ranks=[rank[k] for rank in metrics])
 return all,order
def report(all,order):
 def mn(m):return '—' if not m[1] else f'{m[0]:g} ({m[1]})'
 def w(d):return f"{100*d['won']/d['n']:.1f}% ({d['won']}/{d['n']}); 대실패 {d['disaster']}" if d['n'] else '—'
 print('\n### E. 창설 대장 9명 난이도\n')
 print('고정 창설 9명 × 동일 24시드, 전투 정책·봇 난수 호출은 그대로. 쉬움/보통/어려움 표시는 규칙에 쓰지 않는다. 자료 단계는 구원 수, D·C·대장 Lv10 진행 순위, L5/L10 끔 지표 평균 순위에 같은 비중을 주고 3명씩 묶은 기술적 분류다. 동점이면 구원 수·이른 지표·키 순으로 정렬. 표본이 24판이라 한두 판 차이나 순위 경계는 확정 등급으로 보지 않는다.\n')
 print('| 창설 대장 | 표시→자료 단계 | 구원/어둠/패배/파산/상한 | 종료일 중앙 | D60 성공률·대실패 | D120 성공률·대실패 | 사망/부상/부상일 합 | 금고 D60/D90/D120 | D/C/Lv10 도달일 | L5 / L10 / L20 |\n|---|---|---|---|---|---|---|---|---|---|')
 for k in order:
  v=all[k];shift=NAMES[v['d']]+'→'+NAMES[v['data']]+(' **변경 후보**' if v['data']!=v['d'] else '')
  ts=' / '.join(f'{a:.3f}'+(f'→{b:.3f}' if l==20 else '') for l,(a,b) in zip((5,10,20),v['team']))
  print(f"| {FOUNDERS[k]} | {shift} | {'/'.join(map(str,v['ends']))} | {mn(v['day'])} | {w(v['early']['60'])} | {w(v['early']['120'])} | {v['deaths']}/{v['injuries']}/{v['days']} | {' / '.join(map(mn,v['money']))} | {' / '.join(map(mn,v['speed']))} | {ts} |")
 print('\n중앙값 뒤 괄호는 해당 시점까지 살아남았거나 표시에 도달한 판 수다. L5/L10은 궁극기 끔, L20은 끔→켬. 바렌의 같은 레벨 궁극기 끔 지표가 1.00. 쉬운 시작으로 두기로 한 전술가를 깎는 안은 평가하지 않았다.\n')
 for k,n in [('ironwall','부상·사망 완화'),('fieldmedic','부상·사망 완화'),('fixer','금화 +15%'),('tactician','대성공 보정')]:
  v=all[k];b=all['blademaster']
  print(f"- {FOUNDERS[k]} ({n}): 바렌 대비 L5/L10 {v['team'][0][0]:.3f}/{v['team'][1][0]:.3f}, 사망 {v['deaths']} vs {b['deaths']}, 부상 {v['injuries']} vs {b['injuries']}, D90 금고 {mn(v['money'][1])} vs {mn(b['money'][1])}. 캠페인 경로가 함께 달라지므로 패시브 단독 효과로 보지 않는다.")
 print('\n해석: 216판 모두 구원이라 완주율만으로는 난이도를 나눌 수 없다. 우선 재검토할 두 표시는 야전 의무관과 떠돌이 마법사다. 의무관은 초반 셸은 약하지만 D·C 도달이 빠르고 부상이 적어 어려움 표시가 캠페인에서는 과하다. 마법사는 L20 궁극기를 켜면 1.233이지만 L5/L10 0.746/0.755라 쉬운 시작과는 다르다. 다만 실제 캠페인 D60 성공률 92.9%·종료일 중앙 114일이라 어려움으로 즉시 내리기보다 보통 후보로 보는 것이 안전하다. 나머지 순위 경계는 24판 및 봇 정책 한계 때문에 곧바로 표시를 전부 바꿀 근거로 삼지 않는다. 전술가 쉬움·해결사 어려움은 두 기준의 방향이 일치한다.')
if __name__=='__main__':
 report(*load(Path(sys.argv[1])))
