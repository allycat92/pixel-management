"""D6 matched natural 2×2 caps plus fixed-horizon no-final sensitivity."""
from pathlib import Path
from collections import Counter
import sys,json,random,statistics as S
o=Path(sys.argv[1])
dates=(60,90,120,180)
def load(prefix):
 files=sorted(o.glob(prefix+'-*.jsonl'))
 vals=[json.loads(l) for f in files for l in f.open() if l.strip()]
 assert len({r['seed'] for r in vals})==len(vals)
 return {r['seed']:r for r in vals}
sets={f'{a}-{b}':load(f'econ-{a}-{b}') for a in ('old','new') for b in ('.95','1')}
tail={a:load(f'horizon-{a}-.95') for a in ('old','new')}
def day(x,d):
 return (x.get('dates',{}).get(str(d))or{}).get('gold',None)
def boot(rows,d):
 if len(rows)<4:return None
 rng=random.Random(60501+d);v=[]
 for _ in range(1000):
  q=rng.choices(rows,k=len(rows));a=sum(x for x,y in q);b=sum(y for x,y in q)
  if a:v.append((b/a-1)*100)
 if not v:return None
 v.sort();return [round(v[int((len(v)-1)*p)],2) for p in (.025,.975)]
def pair(x,y,d):
 ks=[k for k in sorted(x.keys()&y.keys()) if day(x[k],d) is not None and day(y[k],d) is not None]
 q=[(day(x[k],d),day(y[k],d)) for k in ks]
 if not ks:return {'n':0}
 a,b=zip(*q)
 def costs(which):
  f=[r for k in ks for r in which[k]['fights'] if 60<=r[0]<=d]
  camp=[r for r in f if r[2]=='campaign'];o=[r for r in f if r[2]!='campaign']
  return dict(fights=len(f),campaign=len(camp),gold=sum(r[6] for r in f),
   campGold=sum(r[6] for r in camp),nonCampGold=sum(r[6] for r in o),campListedRewards=sum(r[14] for r in camp))
 rr=[100*(b/a-1) for a,b in q if a>0]
 return dict(n=len(ks),means=[round(S.mean(t),2) for t in (a,b)],
  pct=round(100*(sum(b)/sum(a)-1),2) if sum(a) else None,medianPct=round(S.median(rr),2) if rr else None,
  boot95=boot(q,d),flow=[costs(x),costs(y)])
def metrics(x):
 q=[y['r'] for y in x.values()]
 f=[r for y in x.values() for r in y['fights']]
 at={g:[z.get('rankAt',{}).get(g) for z in q] for g in 'FEDCBAS'}
 med=lambda z:round(S.median(z),2) if z else None
 salv=[z['day'] for z in q if z['over']=='salvation']
 return dict(n=len(q),ends=dict(Counter(z['over'] for z in q)),endingDays=[min(salv),med(salv),max(salv)] if salv else None,
  ranks={g:[len([a for a in v if a is not None]),med([a for a in v if a is not None])] for g,v in at.items()},
  wins=[sum(r[3] for r in f),len(f)],bands={i:[sum(r[3] for r in f if r[4]==i),sum(r[4]==i for r in f)] for i in range(5)},
  fallback=sum(r[4] is None for r in f))
def first(x,y):
 z=[]
 for k in sorted(x.keys()&y.keys()):
  a,b=x[k]['fights'],y[k]['fights']
  n=0
  # Date, quest level, kind, battle-only hash and frozen encounter seed.
  def signature(f):return tuple(f[i] for i in (0,1,2,13,15))
  while n<min(len(a),len(b)) and signature(a[n])==signature(b[n]):n+=1
  if n<min(len(a),len(b)):z.append(min(a[n][0],b[n][0]))
 return [len(z),S.median(z) if z else None,min(z) if z else None]
comparison={tag:{d:pair(x,y,d) for d in dates} for tag,x,y in [
 ('forecast_disc',sets['old-.95'],sets['new-.95']),('forecast_full',sets['old-1'],sets['new-1']),
 ('pay_old',sets['old-1'],sets['old-.95']),('pay_new',sets['new-1'],sets['new-.95']),
 ('horizon',tail['old'],tail['new'])]}
same={}
for d in dates:
 k=set.intersection(*(set(v) for v in sets.values()))
 k=[i for i in sorted(k) if all(day(v[i],d) is not None for v in sets.values())]
 effects=[((day(sets['new-.95'][i],d)-day(sets['old-.95'][i],d))-
           (day(sets['new-1'][i],d)-day(sets['old-1'][i],d))) for i in k]
 same[d]={'n':len(k),'interactionGold':round(S.mean(effects),2) if effects else None}
print(json.dumps({'arms':{k:metrics(a) for k,a in sets.items()},'horizon_arms':{k:metrics(a) for k,a in tail.items()},
 'comparison':comparison,'firstDiffInJoinedReports':{'forecast':first(sets['old-.95'],sets['new-.95']),
 'pay':first(sets['new-1'],sets['new-.95'])},'interaction':same},indent=1,ensure_ascii=False))
