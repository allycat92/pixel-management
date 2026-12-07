#!/usr/bin/env python3
"""D27 independent aggregation; raw files are produced per seed, outputs retain denominators."""
import json, sys, random
from pathlib import Path
from collections import Counter, defaultdict
from statistics import median, mean, quantiles
root=Path(sys.argv[1])
def rd(p): return json.loads(p.read_text())
def read(glob): return [rd(p) for p in sorted(root.glob(glob))]
def med(xs): return round(median(xs),2) if xs else None
def rate(xs): return [sum(xs), len(xs)]
def span(xs): return [round(v,2) for v in quantiles(xs,n=10,method='inclusive')[::8]] if len(xs)>1 else xs
def phase(d): return min(4,(d-1)//60)
def bands(r): return sum(r>=k for k in [.81,.93,1.06,1.38])
def pair(a,b,fn):
    aa={x['seed']:x for x in a}; bb={x['seed']:x for x in b}
    dif=[fn(aa[k])-fn(bb[k]) for k in sorted(aa.keys()&bb.keys()) if fn(aa[k]) is not None and fn(bb[k]) is not None]
    if not dif:return None
    rng=random.Random(270027)
    sims=sorted(mean(rng.choices(dif,k=len(dif))) for _ in range(2000))
    return dict(n=len(dif),med=med(dif),mean=round(mean(dif),3),ci=[round(sims[49],3),round(sims[1949],3)])
def endkey(r):
    v=r['game']['end']
    return (v.get('key') or 'none') if isinstance(v,dict) else (v or 'none')
def add_campaign(a):
    sal=[r['game']['day'] for r in a if endkey(r)=='salvation']
    return dict(n=len(a),ends=Counter(endkey(r) for r in a),sal=[len(sal),med(sal),*span(sal)])
def sample(r,d): return next((z for z in r['samples'] if z['d']==d),{})
def first(r): return r['finals'][0] if r['finals'] else None
def collectA(a):
    day=defaultdict(list); tk=defaultdict(list); band=defaultdict(list)
    lvs=defaultdict(list); finals=[first(r) for r in a if first(r)]
    ds=defaultdict(list); raid=defaultdict(list)
    for r in a:
        for s in r['samples']:
            day[phase(s['d'])].extend(bands(s['R'][k-1]) for k in s.get('board',[]) if s.get('R') and 0<k<=len(s['R']))
            if s.get('par') and s.get('topLv'): lvs[int(s['topLv'])//5*5].append(s['par'])
        for t in r['taken']:
            tk[phase(t[0])].append(t); band[t[2]].append(t[4])
    for f in finals:
        for d in f['duels']: ds[d[0]].append(d[1])
        if f['raid']: raid[f['joined']].append(f['raid'][0])
    sal=[r['end'][1] for r in a if r['end'][0]=='salvation']
    return dict(n=len(a),end=Counter(r['end'][0] for r in a),sal=[med(sal),*span(sal)],rank={k:med([r['rank'][k] for r in a if k in r['rank']]) for k in 'BAS'},cal=med([r['cal'] for r in a if r['cal']]),
      board={p:[row.count(k) for k in range(5)] for p,row in day.items()},
      taken={p:[med([t[1] for t in v]), med([t[5] for t in v]), rate([t[4] for t in v]),[sum(t[2]==k for t in v) for k in range(5)]] for p,v in tk.items()},
      tenPlus={k:rate([t[4] for v in tk.values() for t in v if t[1]==k]) for k in range(10,15)},
      bands={k:rate(v) for k,v in band.items()},ladder={k:[len(v),med([x['p138'] for x in v]),med([x['p100'] for x in v])] for k,v in lvs.items()},
      first=rate([f['won'] for f in finals]),firstday=med([f['d'] for f in finals]),firstlv=med([d[4] for f in finals for d in f['duels']]),
      duels={k:rate(v) for k,v in ds.items()},raid={k:rate(v) for k,v in raid.items()},
      econ={d:[len(xs:=list(filter(None,(sample(r,d) for r in a)))),med([s['g'] for s in xs]),med([s['wage'] for s in xs]),med([s['lvs'][0] for s in xs if s['lvs']]),med([s['lvs'][4] for s in xs if len(s['lvs'])>=5])] for d in [150,200,250,300]},
      counts={k:[len(v:=[r['counts'][k] for r in a if 'counts' in r and r['counts'][k] is not None]),med(v)] for k in ['failed','injured','fallen']})
arms={a:read(f'raw/{a}-*.json') for a in ['B0','B1','B1s','B1k','R04','R05']}
result={'A':{k:collectA(v) for k,v in arms.items()}}
result['paired']={}
for k in ['B1','B1s','B1k']:
    result['paired'][k]={name:pair(arms[k],arms['B0'],f) for name,f in {
        'salvation_rate':lambda r:int(r['end'][0]=='salvation'),
        'salvation_day':lambda r:r['end'][1] if r['end'][0]=='salvation' else None,
        'first_win':lambda r:int(first(r)['won']) if first(r) else None,
        'D250_gold':lambda r:sample(r,250).get('g'),
        'D250_top':lambda r:(sample(r,250).get('lvs') or [None])[0],
        'failed':lambda r:r.get('counts',{}).get('failed'),
    }.items()}
result['seeds24-40-48']={k:{r['seed']:[r['end'],sample(r,250).get('lvs')] for r in a if r['seed'] in [24,40,48]} for k,a in arms.items() if k in ['B0','B1']}
result['B']={}
for arm in ['HOn','HOff']:
    a=read(f'fx/{arm}-*-battle.json')
    ch=defaultdict(list);ds=defaultdict(list)
    for r in a:
        for h,k,d,l0,l1 in r['chapters']: ch[(h,k)].append([d,l0,l1])
        for d,s,h,w,l in r['duels']: ds['hero' if h else 'ordinary'].append(w)
    result['B'][arm]=dict(**add_campaign(a),ch={f'{h}/{k}':[len(v),med([x[0] for x in v]),med([x[1] for x in v if x[1] is not None]),med([x[2] for x in v if x[2] is not None])] for (h,k),v in sorted(ch.items())},duels={k:rate(v) for k,v in ds.items()})
result['C']={}
for arm in ['F1','F2']:
    for mode in ['battle','roll']:
        a=read(f'fx/{arm}-*-{mode}.json')
        result['C'][f'{arm}/{mode}']=dict(**add_campaign(a),gold={str(d):[len(v:=[r['gold'][str(d)] for r in a if str(d) in r['gold']]),med(v)] for d in [90,200]})
result['static']={}
kit=read('kit/*.json')
result['static']['kit']=[{'hero':r['key'],'stages':[[x['stage'],x['L'],x['pct']] for x in r['rows']],
 'ratios':[[x['L'],x['ch'],x['cap'],x['roll'], (None if not x['battle'] or not x['battle']['ordinary']['hp'] or not x['battle']['m']['hp'] else x['battle']['m']['hp']/x['battle']['ordinary']['hp'])] for x in r['ratios']]} for r in kit]
tr=read('trait/*.json')
def pct(a,b): return round(100*(a/b-1),2) if b else None
result['static']['traits']=[dict(key=r['key'],cat=r['cat'],mode=r['typ'],scale=r['scale'],
    wins=[r['base']['wins'],r['test']['wins'],r['test']['n']],
    own=[pct(r['test'][k],r['base'][k]) for k in ['dmg','heal']],
    group=[pct(r['test'][k],r['base'][k]) for k in ['groupDmg','groupHeal']]) for r in tr if 'key' in r]
result['static']['population']=[r for r in tr if 'metrics' in r]
result['replay']={}
for file in sorted(root.glob('replay/*.jsonl')):
    rs=[json.loads(l) for l in file.read_text().splitlines() if l.strip()]
    result['replay'][file.stem]={}
    for name, part in [('L49+', [r for r in rs if r['lv']>=49]),('L<49',[r for r in rs if r['lv']<49])]:
        n=sum(r['n'] for r in part)
        result['replay'][file.stem][name]=dict(fixtures=len(part),n=n,first=sum(r['wins'] for r in part),
          slots=[sum(r['slots'][i] for r in part) for i in range(4)],
          forced=[sum(r['forced'][i] for r in part if r['forced']) for i in range(5)],
          fixtures_out=[[r['f'],r['lv'],r['outer'],r['wins'],r['n']] for r in part])

        if part and all('natural' in r for r in part):
            result['replay'][file.stem][name]['natural'] = [
                {k: sum(r['natural'][j][k] for r in part) for k in ('cases','raids','wins','noRaid')}
                for j in range(5)]
        if part and any(r.get('forcedN') for r in part):
            result['replay'][file.stem][name]['forcedN'] = [
                sum(r['forcedN'][j] for r in part if r.get('forcedN')) for j in range(5)]

print(json.dumps(result,ensure_ascii=False,indent=2))
