#!/usr/bin/env python3
"""Summarize verified per-seed JSON rows. Pairs are whole simulated campaigns, not heroes."""
from collections import Counter
from pathlib import Path
from statistics import median,mean
from random import Random
import json, sys
p=Path(sys.argv[1])
arms=('P3','H1','H12','H123')
records={}
for f in p.glob('*.json'):
    r=json.loads(f.read_text())
    k=(r['mode'],r['arm'],r['seed'])
    assert k not in records
    assert f.stem==f'{k[0]}-{k[1]}-{k[2]}'
    records[k]=r
def quant(xs,q):
    a=sorted(xs)
    if not a:return None
    t=(len(a)-1)*q;i=int(t)
    return a[i]*(1-t+i)+a[min(i+1,len(a)-1)]*(t-i)
def dist(xs):
    xs=[x for x in xs if x is not None]
    return None if not xs else [len(xs),round(median(xs),2),round(quant(xs,.10),2),round(quant(xs,.90),2)]
def joined(r,i):
    return (h['chapters'][i] for h in r['heroes'].values() if len(h['chapters'])>i and h['chapters'][i] is not None)
def weak(r):
    return [c for c in r['end'] if c['avg'] is not None and c['avg']<50]
def measure(rs):
    return {'N':len(rs),'ending':Counter((r['terminal'][1] if r['terminal'] else r['over']) or 'ongoing' for r in rs),
      'ranks':{k:dist(r['rank'].get(k,[None])[0] for r in rs) for k in ('A','S')},
      'salvation':dist(r['terminal'][0] for r in rs if r['terminal'] and r['terminal'][1]=='salvation'),
      'T3b':dist(r['t3b'] for r in rs),'finalTries':dist(r['finalTries'] for r in rs),'attemptedFinal':sum(r['finalTries']>0 for r in rs),
      'weak40':[(r['seed'],c['no'],[h for h in c['heroes'] if h[1]==40 and h[2]==40]) for r in rs for c in weak(r) if any(h[1]==40 and h[2]==40 for h in c['heroes'])],
       'stage1WaitNeverReady':[(r['seed'],k,h['capDays'][0]) for r in rs for k,h in r['heroes'].items() if h['capDays'][0]>0 and not (h['ready'] and h['ready'][0]) and not (h['chapters'] and h['chapters'][0])],
      'weakCap':sum(any(h[2]<50 and h[4] for h in c['heroes']) for r in rs for c in weak(r)),
      'weak2hero40':sum(sum(h[1]==40 and h[2]==40 for h in c['heroes'])>=2 for r in rs for c in weak(r)),
      'story':[{'day':dist(x[0] for r in rs for x in joined(r,i)),
                'level':dist(x[1] for r in rs for x in joined(r,i)),
                'capDays_to_completion':dist(h['capDays'][i] for r in rs for h in r['heroes'].values() if len(h['chapters'])>i and h['chapters'][i]),
                'capDays_censored':dist(h['capDays'][i] for r in rs for h in r['heroes'].values() if h['capDays'][i]>0 and not(len(h['chapters'])>i and h['chapters'][i]))} for i in range(3)],
      'unit':{k:{'day':dist(u[k][0] for r in rs for u in r['unit'].values() if k in u),'level':dist(u[k][1] for r in rs for u in r['unit'].values() if k in u)} for k in ('adv','master')},
      'joinGapByBand':{i:dist(h['hire'][1]-r['rank'][h['hire'][2]][1] for r in rs for k,h in r['heroes'].items() if r['bands'][k]==i and h['hire'] and r['rank'][h['hire'][2]][1] is not None) for i in range(1,6)},
      'appearanceGapByBand':{i:dist(h['appearance'][1]-r['rank'][h['appearance'][2]][1] for r in rs for k,h in r['heroes'].items() if r['bands'][k]==i and h['appearance'] and h['appearance'][1] is not None and r['rank'][h['appearance'][2]][1] is not None) for i in range(1,6)},
      'entryGapByBand':{i:dist(h['appearance'][1]-r['rank']['EDCBA'[i-1]][1] for r in rs for k,h in r['heroes'].items() if r['bands'][k]==i and h['appearance'] and h['appearance'][1] is not None and 'EDCBA'[i-1] in r['rank'] and r['rank']['EDCBA'[i-1]][1] is not None) for i in range(1,6)},
      'factionBlockedCampaignsAtLeastOnce':sum(any(h['limitFaction'] for h in r['heroes'].values()) for r in rs),
      'factionBlockedNeverAppeared':[(r['seed'],k,h['limitFaction']) for r in rs for k,h in r['heroes'].items() if h['limitFaction'] and not h['appearance']],
      'poolSize':Counter(len(r['pool']) for r in rs),'noHealer':sum(not r['heal'] for r in rs),
      'poolHeroFrequency':Counter(k for r in rs for k in r['pool'])}
def paired(xs):
    xs=[v for v in xs if v is not None]
    if not xs:return None
    rng=Random(22024)
    bs=[mean(rng.choices(xs,k=len(xs))) for _ in range(2000)]
    return [len(xs),round(mean(xs),3),round(quant(bs,.025),3),round(quant(bs,.975),3)]
def avgday(r,i):
    d=[x[0] for x in joined(r,i)]
    return mean(d) if d else None
def sal(r):
    t=r['terminal']
    return t[0] if t and t[1]=='salvation' else None
def difference(a,b):
    return None if a is None or b is None else a-b
summary={}
for mode in ('battle','roll'):
    block=summary[mode]={}
    for arm in arms:
        block[arm]=measure([r for (m,a,s),r in records.items() if m==mode and a==arm])
    for a,b in zip(arms[1:],arms):
        pairs=[(records[(mode,a,s)],records[(mode,b,s)]) for s in range(1,49) if (mode,a,s) in records and (mode,b,s) in records]
        k=block[f'{a}-{b}']={}
        for rank in ('A','S'):
            k[rank]=paired(difference(x['rank'].get(rank,[None])[0],y['rank'].get(rank,[None])[0]) for x,y in pairs)
        k['salvation']=paired(difference(sal(x),sal(y)) for x,y in pairs)
        k['restricted_day_to_salvation_400']=paired((sal(x) or 400)-(sal(y) or 400) for x,y in pairs)
        k['final_action_pp']=paired(100*(int(x['finalTries']>0)-int(y['finalTries']>0)) for x,y in pairs)
        k['salvation_pp']=paired(100*(int(sal(x) is not None)-int(sal(y) is not None)) for x,y in pairs)
        k['T3b_pp']=paired(100*(int(x['t3b'] is not None)-int(y['t3b'] is not None)) for x,y in pairs)
        k['story_day']=[paired(difference(avgday(x,i),avgday(y,i)) for x,y in pairs) for i in range(3)]
print(json.dumps(summary,indent=2))
