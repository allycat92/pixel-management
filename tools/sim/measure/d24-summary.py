#!/usr/bin/env python3
from pathlib import Path
from statistics import mean,median
from collections import Counter
from random import Random
import json,sys
root=Path(sys.argv[1]);res={}
def q(v,p):
 v=sorted(v)
 if not v:return None
 k=(len(v)-1)*p;i=int(k);return v[i]+(v[min(i+1,len(v)-1)]-v[i])*(k-i)
def d(v):
 v=[x for x in v if x is not None]
 return None if not v else [len(v),*[round(q(v,x),3) for x in (0.1,0.5,0.9)]]
def paired(vals):
 if not vals:return None
 prng=Random(2424)
 boots=[mean(prng.choices(vals,k=len(vals))) for _ in range(2000)]
 return [len(vals),round(mean(vals),3),round(q(boots,.025),3),round(q(boots,.975),3)]
def salv(x):
 e=x.get('ending')
 return e['day'] if e and e['key']=='salvation' else None
rows={}
for a in ('P3','K0','K1'):
 cases={x['seed']:x for x in map(lambda f:json.loads(f.read_text()),(root/'out').glob(f'{a}-*.json'))}
 if not cases:continue
 rows[a]=cases
 arr=[c for c in cases.values()]
 attempts=[a for c in arr for a in c['dispatch']]
 reports=[r for c in arr for r in c['reports']]
 res[a]={'n':len(arr),'salvation':d(salv(c) for c in arr),'ending':Counter((c.get('ending') or {}).get('key') or c['over'] or 'ongoing' for c in arr),
 'ongoing':[c['seed'] for c in arr if not(c.get('ending') or c.get('over'))],
 'first_attempts':d(c['dispatch'][0]['day'] for c in arr if c['dispatch']),
 'tries':d(len(c['dispatch']) for c in arr),
 'multiple_dispatch_campaigns':sum(len(c['dispatch'])>1 for c in arr),
 'next_after_loss_campaigns':sum(any(r['outcome'] in ('fail','disaster') and i+1<len(c['dispatch']) for i,r in enumerate(c['reports'])) for c in arr),
 'left_after_loss':Counter(len(c['dispatch'][i+1]['left']) for c in arr for i,r in enumerate(c['reports']) if r['outcome'] in ('fail','disaster') and i+1<len(c['dispatch']) and c['dispatch'][i+1]['left'] is not None),
 'next_after_win_campaigns':sum(any(r['outcome'] in ('great','success') and i+1<len(c['dispatch']) for i,r in enumerate(c['reports'])) for c in arr),
 'multi_dispatch_sequences':[(c['seed'],[a['left'] for a in c['dispatch']],[r['outcome'] for r in c['reports']]) for c in arr if len(c['dispatch'])>1],
 'first_wins':[sum(c['reports'][0]['outcome'] in ('success','great') for c in arr if c['reports']),sum(bool(c['reports']) for c in arr)],
 'party_count':Counter(a['n'] for a in attempts),'raid_joined':Counter(len(r['joined']) for r in reports if r['joined'] is not None),
 'final_dead':sum(r['dead'] for r in reports),'final_injured':sum(r['injured'] for r in reports),'final_reports':len(reports),
 'deaths_in_final_campaign':sum(any(r['dead'] for r in c['reports']) for c in arr)}
for a,b in [('K0','P3'),('K1','K0'),('K1','P3')]:
 if a not in rows or b not in rows:continue
 vals=[(rows[a][s],rows[b][s]) for s in sorted(rows[a].keys()&rows[b].keys())]
 res[a+'-'+b]={'salvation':paired([salv(x)-salv(y) for x,y in vals if salv(x) is not None and salv(y) is not None]),
 'salvation_pp':paired([100*(int(salv(x) is not None)-int(salv(y) is not None)) for x,y in vals]),
 'restricted_day500':paired([(salv(x) or 500)-(salv(y) or 500) for x,y in vals]),
 'tries':paired([len(x['dispatch'])-len(y['dispatch']) for x,y in vals])}
res['fixed']={}
def pool_stats(items):
 fields={}
 for i in items:
  for k,x in i.items():
   if k not in fields:fields[k]=[0]*len(x)
   fields[k]=[a+b for a,b in zip(fields[k],x)]
 return fields
for f in sorted((root/'fixed').glob('*.json')):
 x=json.loads(f.read_text())
 out={k:v for k,v in x.items() if k!='round'}
 arr=x['round'];out['n']=len(arr)
 if x['kind']=='forced':
  out['forced_by_join']={j:{'wins':sum(r[j]['won'] for r in arr),'timeouts':sum(r[j]['end']=='time' for r in arr),'duration':d(r[j]['t'] for r in arr)} for j in range(5)}
 else:
  out['win']=sum(r['won'] for r in arr)
  out['slots']={j:{'wins':sum(r['duels'][j]['won'] for r in arr),'timeouts':sum(r['duels'][j]['end']=='time' for r in arr),'wallms':d(r['duels'][j]['ms'] for r in arr)} for j in range(4)}
  out['joins']=Counter(len(r['actual']) for r in arr)
  out['match_raid']={j:{'wins':sum(r['raid']['won'] for r in arr if r['raid'] and len(r['actual'])==j),
     'n':sum(bool(r['raid']) and len(r['actual'])==j for r in arr),
     'timeouts':sum(r['raid']['end']=='time' for r in arr if r['raid'] and len(r['actual'])==j),
     'duration':d(r['raid']['t'] for r in arr if r['raid'] and len(r['actual'])==j)} for j in range(5)}
  out['raid_wallms']=d(r['raid']['ms'] for r in arr if r['raid']);out['wallms_total']=d(r['totalMs'] for r in arr)
  out['duel_class']=pool_stats(u['byClass'] for r in arr for u in r['duels']);out['raid_class']=pool_stats(r['raid']['byClass'] for r in arr if r['raid'])
 res['fixed'][f.stem]=out
print(json.dumps(res,indent=2))
