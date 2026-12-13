"""D6 role/offer measurements; all cross-arm rates use identical frozen rows."""
from pathlib import Path
from collections import Counter
import json,sys
root=Path(sys.argv[1])
def load(f): return json.loads(f.read_text())
role_files=[load(p) for p in root.glob('role-*.json') if p.name not in ('role-smoke.json','role-summary.json')]
control={a['role']:a['out']['stock']['off']['v'] for a in role_files if a['key']=='control'}
def rates(v):
 n=sum(z['off']['n'] for z in v)
 return dict(n=n,off=sum(z['off']['w'] for z in v),on=sum(z['on']['w'] for z in v),fire=sum(z['on']['fire'] for z in v))
roles={}
for a in role_files:
 k,r=a['key'],a['role']
 if k=='control' or not control.get(r):continue
 def res(v):
  return {t:round(v[t]['v']/control[r],3) if v[t]['v'] is not None else None for t in ('off','on')}|{'even':rates(v['even'])}
 roles.setdefault(k,{})[r]={m:res(v) for m,v in a['out'].items()}
def arm(rows,m):
 return dict(n=len(rows),off=sum(x['arms'][m]['off'] for x in rows),on=sum(x['arms'][m]['on'] for x in rows),
  fire=sum(x['arms'][m]['fire'] is not None for x in rows),plus=sum(x['arms'][m]['on']>x['arms'][m]['off'] for x in rows),minus=sum(x['arms'][m]['on']<x['arms'][m]['off'] for x in rows))
out={}
for p in root.glob('offers-*.json'):
 a=load(p); rows=a['results']
 assert all('sameKey' in x for x in rows)
 r=[x for x in rows if not x['sameKey']]
 m=tuple(r[0]['arms']); sels={}
 def put(name,sel):sels[name]={k:arm(sel,k) for k in m}
 put('all',r)
 put('fullCombined',rows)
 for i in range(5):put('band'+str(i),[x for x in r if x['band']==i])
 put('hard',[x for x in r if x['band']<=2])
 put('ordinary',[x for x in r if not x['boss']])
 put('giant',[x for x in r if x['boss']])
 for i in (False,True):put(('boss' if i else 'normal')+'Even',[x for x in r if x['boss']==i and x['band']==2])
 put('otherCandidate',[x for x in r if x['extraCandidates']])
 for t in ('heal','melee','ranged'):
  put(t+'Even',[x for x in r if x['band']==2 and Counter(x['cohort'])[t]>=2])
 out[a['key']]={'all':a['count'],'excludedSameKey':len(rows)-len(r),'cohorts':sels}
print(json.dumps({'roles':roles,'control':control,'offers':out},indent=1,ensure_ascii=False))
