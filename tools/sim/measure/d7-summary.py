"""Summarize D7 data, frozen matched rows and one-axis draft sweeps."""
import json,sys,math,statistics as S
from collections import Counter
from pathlib import Path
o=Path(sys.argv[1]);read=lambda p:json.loads(p.read_text())
flows=[json.loads(l) for p in sorted(o.glob('flow-*.jsonl')) for l in p.open()]
assert len({x['seed'] for x in flows})==len(flows)
f=[r for x in flows for r in x['fights']]
sel=lambda i:[r for r in f if r[3]==i]
counts=Counter(r[8] for r in f)
ends=Counter(x['r']['over'] for x in flows)
days=[x['r']['day'] for x in flows if x['r']['over']=='salvation']
tot=sum(x[5] for x in f)
flow={'n':len(flows),'ends':dict(ends),'fights':len(f),'wins':sum(x[4] for x in f),'fallback':len(sel(None)),
 'days':[min(days),S.median(days),max(days)] if days else None,
 'rates':[[sum(r[4] for r in sel(k)),len(sel(k))] for k in range(5)],'opponents':dict(counts),
 'payouts':dict(total=tot,war=[sum(r[6] for r in f),sum(r[5] for r in f if r[6])],
 final=[sum(r[7] for r in f),sum(r[5] for r in f if r[7])],overlap=sum(r[6] and r[7] for r in f))}
for d in (60,90,120,180):
 g=[x['dates'][str(d)]['gold'] for x in flows if str(d) in x['dates']]
 flow['D'+str(d)]=[len(g),round(S.mean(g),1),round(S.median(g),1),min(g),max(g)] if g else [0]
control=read(o/'team-control.json')['out']['stock']['off']['v'] if (o/'team-control.json').is_file() else None
def kit(x,reference):
 def norm(v):return round(v['v']/reference,3) if v and v['v'] is not None else None
 return {a:{t:norm(z[t]) for t in ('off','on')} for a,z in x['out'].items()}
def arm(rows,m):
 a=[r['arms'][m] for r in rows]
 deaths=[[z['firstDown'][i] for z in a if z['firstDown'][i] is not None] for i in range(2)]
 return {'n':len(a),'off':sum(z['off'] for z in a),'on':sum(z['on'] for z in a),'fire':sum(z['fire'] is not None for z in a),
  'down':[[len(x),round(S.median(x),2) if x else None] for x in deaths]}
def offered(x,allowed):
 r=[z for z in x['results'] if not z['sameKey'] and (z['seed'],z['id']) in allowed]
 if not r:return {}
 modes=list(r[0]['arms'])
 filters={'all':r,'hard':[x for x in r if x['band']<=2],
 'otherCandidate':[x for x in r if x['extraCandidates']]}
 filters.update({f'b{b}':[x for x in r if x['band']==b] for b in range(5)})
 for tag in ('boss','deputy','bigMon','captain','ordinary'):
  filters[tag]=[x for x in r if x['enemyType']==tag]
  filters[tag+'Even']=[x for x in filters[tag] if x['band']==2]
 return {k:{m:arm(v,m) for m in modes} for k,v in filters.items()}
offers={}
for p in sorted(o.glob('offers-*.json')):
 x=read(p);k=x['key'];assert len(x['results'])==x['count']
 allowed={(z['seed'],z['id']) for z in x['results'] if not z['sameKey']}
 b=offered(x,allowed);team=kit(read(o/f'team-{k}.json'),control) if control and (o/f'team-{k}.json').is_file() else {}
 sweeps=[]
 for q in sorted(o.glob(f'sweep-{k}-*.json')):
  z=read(q);sp=q.name.replace('sweep-','sweep-team-',1)
  # Require exact same paired subset and forecast bands.
  assert [(y['seed'],y['id'],y['band']) for y in z['results']]==[(y['seed'],y['id'],y['band']) for y in x['results']]
  a=offered(z,allowed)
  sweeps.append({'axis':z['axis'],'team':kit(read(o/sp),control) if control and (o/sp).is_file() else {},'cohort':a})
 offers[k]={'raw':x['count'],'paired':len(allowed),'team':team,'cohort':b,'sweeps':sweeps}
foes={}
def even(rows):
 return dict(n=sum(z['off']['n'] for z in rows),off=sum(z['off']['w'] for z in rows),
  on=sum(z['on']['w'] for z in rows),fire=sum(z['on']['fire'] for z in rows))
for kind in ('boss','deputy','bigMon','captain','ordinary'):
 p=o/f'foe-{kind}-control.json'
 if not p.is_file():continue
 v=read(p)['out']['stock']['off']['v']
 if v is None:continue
 for key in ('titan','dragonslayer'):
  q=o/f'foe-{kind}-{key}.json'
  if not q.is_file():continue
  x=read(q)
  foes.setdefault(key,{})[kind]={'team':kit(x,v),'factors':x['factors'],
     'even':{m:even(y['even']) for m,y in x['out'].items()},
     'matched':{m:even(y['matched']) for m,y in x['out'].items()}}
print(json.dumps({'flow':flow,'control':control,'offers':offers,'foes':foes},indent=1,ensure_ascii=False))
