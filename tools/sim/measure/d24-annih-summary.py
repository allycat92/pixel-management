#!/usr/bin/env python3
import collections,json,statistics,sys
from pathlib import Path
from random import Random
from math import floor
d=Path(sys.argv[1]); all_rows=collections.defaultdict(dict)
for p in d.glob('*.json'):
 r=json.loads(p.read_text()); k=(r['mode'],r['arm']); s=r['seed']
 assert p.stem==f'{k[0]}-{k[1]}-{s}' and s not in all_rows[k]
 all_rows[k][s]=r
if '--complete' in sys.argv:
 for mode in ('battle','roll'):
  for arm in ('R4','R5','R5K1','A22M60','A22M75','A24M75','A26M60','A26M75','C50','C75'):
   n=12 if mode=='battle' and (arm.startswith('A') or arm.startswith('C')) else 48
   assert set(all_rows[mode,arm])==set(range(1,n+1)),(mode,arm)
 for arm in ('P3','R4K1'):
  assert set(all_rows['battle',arm])==set(range(1,49)),arm
def q(v,f):
 i=(len(v)-1)*f;k=floor(i);return round(v[k]+(v[min(k+1,len(v)-1)]-v[k])*(i-k),2)
def desc(xs):
 v=sorted(x for x in xs if x is not None)
 return [len(v),*(q(v,f) for f in (.1,.5,.9))] if v else [0,None,None,None]
def rate(a,b):return round(100*a/b,2) if b else None
def cm(r):return r['cal'][0]['day'] if r['cal'] else None
def sv(r):
 e=r['ending'];return e['day'] if e and e['key']=='salvation' else None
def CI(xs):
 if not xs:return [0,None,None,None]
 m=statistics.mean;r=Random(2405);b=sorted(m(r.choices(xs,k=len(xs))) for _ in range(2000))
 return [len(xs),round(m(xs),2),q(b,.025),q(b,.975)]
def field(xs):
 out={}
 for r in xs:
  for k,x in r.get('field',{}).items():
   z=out.setdefault(k,dict(n=0,loss=0,offered=collections.Counter(),taken=collections.Counter(),won=collections.Counter(),first=[]))
   for k0 in ('n','loss'):z[k0]+=x[k0]
   for k0 in ('offered','taken','won'):z[k0].update(x[k0])
   z['first'].extend([[r['seed'],e] for e in x['first']])
 return out
def alternatives(rows):
 out={}
 for r in rows:
  for x in r.get('counter',[]):
   z=out.setdefault(x['k'],{'n':0,'variants':collections.defaultdict(list),'capture':[]})
   z['n']+=1;z['capture'].append([r['seed'],x['day'],x['rank'],x['slots'],x['champs']])
   for k,a in x['variants'].items():z['variants'][k].append(a)
 for z in out.values():
  z['variants']={k:{'won':sum(a[2] for a in aa),'bands':collections.Counter(a[0] for a in aa),
    'ratio':desc(a[1] for a in aa),'times':desc(a[3] for a in aa),
    'timeout':sum(a[4]=='time' for a in aa)} for k,aa in z['variants'].items()}
 return out
def retry(xs):
 f=collections.Counter();pd=0
 for r in xs:
  cnt=False
  for i,x in enumerate(r['reports']):
   if x['outcome'] in ('fail','disaster') and i+1<len(r['dispatch']):
    cnt=True
    q=r['dispatch'][i+1];l=q.get('left')
    if l is not None:f[len(l)]+=1
  pd+=cnt
 return dict(after_loss=pd,left=f,inj=sum(a['injuries'] for r in xs for a in r['reports']),dead=sum(a['deaths'] for r in xs for a in r['reports']))
def row(xs):
 w=[(r,a) for r in xs for a in r['wars']]
 src=collections.Counter(); end=collections.Counter()
 for r in xs:
  e=r['ending'];end[(e or {}).get('key') or r['over'] or 'ongoing']+=1
  for c in r['cal'][:1]:
   z=c['war']; m=next((a for a in r['wars'] if z and a['day']==z['start'] and a['f']==z['f']),None)
   if m and m.get('loser')==c['by']: src['war_loser']+=1
   elif m: src['war_party_not_confirmed_loser']+=1
   else:src['other_guardian']+=1
   if c['bypass'] and not c['ready']:src['bypass_unready']+=1
 first=[r['reports'][0]['outcome'] for r in xs if r['reports']]
 levels_at=lambda k:[x['avg'] for r in xs for x in k(r) if x['avg'] is not None]
 minlv=lambda x:min(t['avg'] for t in x)
 def fl(r): return r['cal'][0]['lv'] if r['cal'] else []
 sLv=lambda r:r.get('salvLv',[])
 def five(f):return [f(r) for r in xs if len(f(r))==5]
 fv=five(sLv);fc=five(fl)
 ready=[]
 for r in xs:
  if r['cal']:
   c=r['cal'][0];ready.append([r['seed'],c['day'],len(c['lv']),bool(c['ready']),c['by'],c['key']])
 return dict(n=len(xs),field=field(xs),alternatives=alternatives(xs),retry=retry(xs),cal=desc(map(cm,xs)),salv=desc(map(sv,xs)),end=end,
  war_games=sum(bool(r['wars']) for r in xs),wars=len(w),starts=desc(a['day'] for r,a in w),
  durations=desc(a['eventDay']-a['day'] for r,a in w if a['eventDay'] is not None),
  duration_by_fate={t:desc(a['eventDay']-a['day'] for r,a in w if a['state']==t and a['eventDay'] is not None) for t in ('fell','rival','stood','paused')},
  open_days=desc(r['day']-a['day'] for r,a in w if a['eventDay'] is None),
  fate=collections.Counter(a['state'] for r,a in w),sources=src,
  before_guild=sum(not r['cal'][0]['ready'] for r in xs if r['cal']),cal_level=desc(levels_at(fl)),
  cal_to_salv=desc(sv(r)-cm(r) for r in xs if sv(r) is not None and cm(r) is not None),
  cal_five=len(fc),cal_min=desc(minlv(l) for l in fc),cal_ready_cases=ready,
  salv_level=desc(levels_at(sLv)),salv_five=len(fv),salv_min=desc(minlv(l) for l in fv),
  first_win=[sum(y in ('success','great') for y in first),len(first)],final_tries=desc(r['finalTries'] for r in xs),
  ongoing=[r['seed'] for r in xs if not r['ending'] and not r['over']])
res={m:{} for m in ('battle','roll')}
for (m,a),rr in sorted(all_rows.items()):
 s=sorted(rr);res[m][a]=row([rr[i] for i in s])
 comps={}
 for base in ('R4','R5'):
  if a==base or (m,base) not in all_rows:continue
  b=all_rows[m,base];p=[(rr[i],b[i]) for i in s if i in b]
  if not p:continue
  days=p[0][0]['days']
  comps[base]={'n':len(p),'cal_days_both':CI([cm(x)-cm(y) for x,y in p if cm(x) is not None and cm(y) is not None]),
   'salv_days_both':CI([sv(x)-sv(y) for x,y in p if sv(x) is not None and sv(y) is not None]),
   'cal_limited':CI([(cm(x) or days)-(cm(y) or days) for x,y in p]),
   'salv_limited':CI([(sv(x) or days)-(sv(y) or days) for x,y in p]),
   'salv_pp':CI([100*((sv(x) is not None)-(sv(y) is not None)) for x,y in p])}
 res[m][a]['paired']=comps
print(json.dumps(res,indent=2))
