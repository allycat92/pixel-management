"""D5 aggregate, pinned pairs, censoring and same-forecast-band deltas."""
from pathlib import Path
from collections import Counter
import json,sys,random,statistics as S
o=Path(sys.argv[1]); p1=Path(sys.argv[2]); p2=Path(sys.argv[3])
def readf(f): return json.loads(f.read_text())
def flat(path,pat):
 return {x['seed']:x for f in sorted(path.glob(pat)) for l in f.open() if l.strip() for x in [json.loads(l)]}
def ends(x):
 return dict(Counter(z['r']['over'] for z in x.values()))
def date(x,d):
 return (x.get('dates',{}).get(str(d)) or {}).get('gold',x['r'].get('goldAt',{}).get(str(d)))
def pairs(a,b):
 return {d:paired(a,b,d) for d in (60,90,120,180)}
def paired(a,b,d):
 z=[(date(a[k],d),date(b[k],d)) for k in sorted(a.keys()&b.keys())]
 z=[(x,y) for x,y in z if x is not None and y is not None]
 if not z:return {'n':0}
 ax,by=map(list,zip(*z))
 rng=random.Random(5105+d); effects=[]
 for _ in range(1000):
  sample=rng.choices(z,k=len(z)); aa=sum(x for x,y in sample); bb=sum(y for x,y in sample)
  if aa:effects.append(100*(bb/aa-1))
 effects.sort(); ci=[round(effects[int(q*(len(effects)-1))],2) for q in (.025,.975)] if effects and len(z)>=4 else None
 return {'n':len(z),'means':[round(S.mean(ax),2),round(S.mean(by),2)],
         'means_pct':round((sum(by)/sum(ax)-1)*100,2) if sum(ax) else None,
         'paired_mean_bootstrap95':ci, 'paired_median_pct':round(S.median([(y/x-1)*100 for x,y in z if x>0]),2) if any(x>0 for x in ax) else None}
def actual(x):
 f=[r for y in x.values() for r in y['fights']]
 return {'seeds':len(x),'ends':ends(x),'fallback':sum(r[4] is None for r in f),'wins':[sum(r[3] for r in f),len(f)],
         'by_band':{i:[sum(r[3] for r in f if r[4]==i),sum(r[4]==i for r in f)] for i in range(5)}}
first=flat(p1,'p1-battle-*.jsonl')
second=flat(p2,'battle-1-*.jsonl')
no=flat(o,'pay-1-*.jsonl'); yes=flat(o,'pay-.95-*.jsonl')
fresh0=flat(o,'fresh-base-*.jsonl'); fresh1=flat(o,'fresh-fit-*.jsonl')
alt0=flat(o,'alt-base-*.jsonl'); alt1=flat(o,'alt-fit-*.jsonl')
tail0=flat(o,'tail-1-*.jsonl'); tail1=flat(o,'tail-.95-*.jsonl')
def swapstat(rows,bands):
 def row(sel):
  return {'n':len(sel),'off':sum(r['off'] for r in sel),'on':sum(r['on'] for r in sel),
    'fire':sum(r['fire'] is not None for r in sel),'flip_plus':sum(r['on']>r['off'] for r in sel),'flip_minus':sum(r['on']<r['off'] for r in sel)}
 return {i:row([r for k,r in rows.items() if bands[k]==i]) for i in range(5)}|{'total':row(list(rows.values()))}
def comp(base,data,normalize=None):
 def rmap(z):
  return {(r['seed'],r['id']):r for r in z['results']}
 a,b=rmap(base),rmap(data); keys=a.keys()&b.keys()
 if normalize is not None: # isolated arms rerun affected fixtures only
  assert set(b)<=set(a)
  b=a|b; keys=a.keys()
 fixed={k:a[k]['band'] for k in keys}
 return {'stock':swapstat({k:a[k] for k in keys},fixed),'other':swapstat({k:b[k] for k in keys},fixed),
         'common':len(keys),'errors':data['errors'],'winChanged':sum(a[k]['on']!=b[k]['on'] for k in keys),
         'fireChanged':sum((a[k]['fire'] is None)!=(b[k]['fire'] is None) for k in keys)}
variants=json.loads((Path(__file__).parent/'d5-kit-knobs.json').read_text())
stats={}
for f in sorted(o.glob('fixed-combined-*.json')):
 z=readf(f); k=z['key']; r={(x['seed'],x['id']):x for x in z['results']}
 old=o/f'fixed-p3-{k}.json'
 stats[k]={'stock':swapstat(r,{rkey:v['band'] for rkey,v in r.items()}),'errors':z['errors']}
 if old.exists():
  old=readf(old);stats[k]['p3']=comp(z,old)
 for tag in ('before','solo','single','combined'):
  p=o/(f'ult-{tag}-{k}.json' if tag in ('before','solo') else f'probe-offers-{tag}-{k}.json')
  if p.exists():stats[k][tag]=comp(z,readf(p),True if tag in ('before','solo') else None)
 p=o/f'probe-b-offers-{k}.json'
 if p.exists():stats[k]['second']=comp(z,readf(p))
controls={};kit={}
for level in (5,10,20,30):
 f=o/f'kit-control-{level}.json'
 if f.exists():controls[level]=readf(f)['outcome']['off']['value']
for f in sorted(o.glob('kit-*.json'))+sorted(o.glob('probe-kit-*.json'))+sorted(o.glob('probe-b-kit-*.json')):
 z=readf(f);l=z['lv'];k=z['key']
 if k=='control' or l not in controls: continue
 row=kit.setdefault(k,{})
 tag=f'second-{l}' if f.name.startswith('probe-b-') else f'proposal-{l}' if f.name.startswith('probe-') else l
 row[tag]={n:round(v['value']/controls[l],3) if v['value'] is not None else None for n,v in z['outcome'].items()}
 row[tag]['errors']=z['errors']
summary={'pay':{'p1':actual(first),'p2':actual(second),'on':actual(yes),'off':actual(no),
      'p1_to_on':pairs(first,yes),'p2_to_on':pairs(second,yes),'off_to_on':pairs(no,yes),'tail_off_to_on':pairs(tail0,tail1),
      'tailoff':actual(tail0),'tailon':actual(tail1)},'fresh':{'stock':actual(fresh0),'fit':actual(fresh1),'delta':pairs(fresh0,fresh1)},
      'alternate':{'stock':actual(alt0),'fit':actual(alt1),'delta':pairs(alt0,alt1)},'swaps':stats,'controls':controls,'kit':kit}
print(json.dumps(summary,ensure_ascii=False,indent=1))
