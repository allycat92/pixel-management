"""Aggregate D8 capture data; each arm retains actual sample size and censoring."""
from collections import Counter
import json,statistics as S,sys
from pathlib import Path
d=Path(sys.argv[1])
arms=('A0','A0s','A1','A1b','A2','A2v','A3')
quant=lambda vs: [len(vs),min(vs),S.median(vs),max(vs)] if vs else [0,None,None,None]
sets={}
for a in arms:
 rows=[json.loads(l) for f in d.glob(f'recruit-{a}-*.jsonl') for l in f.open()]
 assert len(rows)==len({r['seed'] for r in rows})
 sets[a]=sorted(rows,key=lambda r:r['seed'])
def cap(rows,k):
 x=[r['caps'][k] for r in rows]
 joined=[next((d for d,s in c['events'] if s=='joined'),None) for c in x]
 bad=Counter(y['key'] for c in x for y in c.get('lostUnmet',[]))
 why=Counter(c.get('why','') for c in x if c['last']=='lost')
 def cond(i):
  return {'met':quant([c['first'][i] for c in x if c['first'][i] is not None]),
    'openMet':sum(bool(c['atOpen'][i]) for c in x if c['atOpen'] is not None)}
 m=[a for r in rows for a in r['missions'] if a[1]==k]
 cond_names=rows[0]['conditions'][k]
 return {'joined':sum(v is not None for v in joined),'joinDays':quant([v for v in joined if v is not None]),
  'last':dict(Counter(c['last'] for c in x)), 'loss':bad.most_common(3),'whyExamples':why.most_common(3),
  'expiredAtOpen':sum(c.get('expiredAtOpen',False) for c in x),'impossible':sum(c['impossible'] is not None for c in x),
  'missions':[len(m),sum(a[3] in ('great','success') for a in m)],
  'missionLevel':quant([a[5] for a in m]),'missionBands':dict(Counter(str(a[4]) for a in m)),
  'firstMet':{name:cond(i) for i,name in enumerate(cond_names)}}
def describe(rows):
 if not rows:return {'n':0}
 phases=sorted({k for r in rows for k in r['open']})
 keys=list(rows[0]['caps'])
 money={d:quant([x['gold'] for r in rows for x in r['audit'] if x['day']==d]) for d in (60,90,120,200)}
 chase=Counter(m['d'] for r in rows for m in r['force'])
 return {'n':len(rows),'days':quant([r['endDay'] for r in rows]),'ends':dict(Counter(r['r']['over'] for r in rows)),
  'phases':{p:quant([r['open'][p] for r in rows if p in r['open']]) for p in phases},
  'cap':{k:cap(rows,k) for k in keys},'money':money,
  'campaign':[sum(r['campaign'][i] for r in rows) for i in range(2)],'force':dict(chase),
  'bigAttempt':{'games':sum(r['attempt']['n']>0 for r in rows),'n':sum(r['attempt']['n'] for r in rows),
    'firstWin':quant([r['attempt']['firstWin'] for r in rows if r['attempt']['firstWin'] is not None])},
  'maxRoster':quant([max((x['mercs'] for x in r['audit']),default=0) for r in rows]),
  'd200Masters':quant([x['masters'] for r in rows for x in r['audit'] if x['day']==200]),
  'd200Top':quant([x['level'] for r in rows for x in r['audit'] if x['day']==200])}
print(json.dumps({'arms':{a:describe(x) for a,x in sets.items()},
 'paired24':{a:describe([r for r in sets[a] if r['seed']<=8024]) for a in ('A1','A1b','A2','A2v')}},indent=1,ensure_ascii=False))
