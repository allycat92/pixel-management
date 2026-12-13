#!/usr/bin/env python3
"""Exact seed-pair validation and percentile bootstrap for D21c."""
import csv, gzip, json, random, statistics as st, sys
from collections import Counter, defaultdict
from pathlib import Path
shards, old, out = map(Path, sys.argv[1:4])
partial = '--partial' in sys.argv
out.mkdir(parents=True, exist_ok=True)
blocks=defaultdict(dict)
for p in sorted(shards.glob('*.jsonl')):
    for row in map(json.loads,p.read_text().splitlines()):
        b=blocks[row['mode'],row['arm']]
        assert row['seed'] not in b
        b[row['seed']]=row
battle_arms=['F0','F0r','F1','F1noinf','F1notr','F1old']
roll_arms=['F0','F0r','F1','F1old']
groups=[(m,a) for m,arms in [('battle',battle_arms),('roll',roll_arms)] for a in arms]
def rows(mode,arm): return list(blocks[mode,arm].values())
def take(row,key):return row.get('personnel',{}).get(key,[])
def level(u, include_captain=False):
    a=[v['level'] for v in u['members'] if include_captain or v['role']!='captain']
    return sum(a)/len(a) if a else None
def lvls(row,key='salvation',all=False):return [level(c,all) for c in take(row,key)]
def ready(v):return len(v)==5 and all(x is not None for x in v)
def t3b(row,all=False):
    v=lvls(row,all=all);return ready(v) and min(v)>=50
def t3a(row):
    v=lvls(row);return ready(v) and min(v)>=45 and st.mean(v)>=50
def rookie(a):return [v for v in a if v['role']!='captain']
def master(u):return len(rookie(u['members']))==4 and all(x['tier']==2 for x in rookie(u['members']))
def t1(row):
    a=take(row,'A')
    return bool(a and master(a[0]) and level(a[0])>=20)
def t2(row):
    a=take(row,'salvation')
    return len(a)>=3 and all(master(x) for x in a[:3])
def comp(row):
    a=take(row,'salvation')
    return len(a)==5 and all(master(x) for x in a)
def capped40(u):
    return any(v['role']=='hero' and v['atCap'] and v['cap']==40 for v in u['members'])
def low(row):return [c for c in take(row,'salvation') if level(c) is None or level(c)<50]
def bottleneck(row):return sum(capped40(c) for c in low(row))
def rec(x):return round(x,4) if x is not None else None
def rate(n,d):return n/d if d else None
def gtrain(row,g=None):
    return [row['growthByGroup'].get(g,[0,0,0,0])] if g else list(row['growthByGroup'].values())
def xp(row,g=None):return (sum(a[1] for a in gtrain(row,g)),sum(a[0] for a in gtrain(row,g)))
def end(row,k):return next((d for key,d in row['endings'] if key==k),None)
def rank(row,k):return row['actualAt'].get(k,[None])[0]
def era_gap(row,key,i):
    a=lvls(row,key)
    return a[0]-a[i] if len(a)>i and a[0]!=None and a[i]!=None else None
def ceil_to_first(row,key):
    a=lvls(row,key)
    return max(x for x in a if x is not None)-row['rules']['facility']['training']['ceilGap']-a[0] if a and a[0]!=None else None
def backstop_held(row):
    ready=row['world']['ready']
    return int(bool(ready and ready[1]=='backstop' and any(
      v[3]=='rise' and v[0] in row['world']['held'] and v[1]==ready[0]
      for v in row['world']['breakLog'])))
def replay():
    records=[]
    for mode in ('battle','roll'):
        for new, prior in [('F0','R2'),('F1old','R0')]:
            with gzip.open(old/f'{mode}-{prior}.jsonl.gz','rt') as f: base={r['seed']:r for r in map(json.loads,f)}
            for seed,r in sorted(blocks[mode,new].items()):
                older=base[seed]
                records.append((mode,new,seed,int(r['botHash']==older['botHash']),r['botHash'],older['botHash']))
    return records
def metrics(row):
    n,f,f50,f80=row['dispatchFat']; m=row['mainActivity']; u=row['medical']; x,t=xp(row)
    day=row['facilityDaily']
    return {
     'a_day':rank(row,'A'),'s_day':rank(row,'S'),'salvation_day':end(row,'salvation'),
     't1':int(t1(row)),'t1_d21b_strongest':int(row['t1']),'t2':int(t2(row)),'t3a':int(t3a(row)),'t3b':int(t3b(row)),'t3b_all':int(t3b(row,True)),
     't3b_fullmaster':int(t3b(row) and comp(row)),'five_fullmaster':int(comp(row)),
     'salvation':int(end(row,'salvation') is not None),'bankrupt':int(row['over']=='bankrupt'),
     'a_days':len(row['aDays']), 'backstop':int((row['world']['ready'] or [None,None])[1]=='backstop'),
     'backstop_held':backstop_held(row), 'fatigue':rate(f,n),'fat50':rate(f50,n),'fat80':rate(f80,n),
     'injuries_per_100':rate(100*u['injuries'],n), 'injured_days':u['injuredDays'],'injuries':u['injuries'],'saved':u['saved'],'deaths':u['death'],'rest80_days':u['restFat80Days'],
     'main_100':rate(100*m['dispatchHeads'],m['headDays']),'main_missions':m['missions'],
     'bed_full':row['bed'][1],'bed_cap_avg':st.mean(d[2] for d in day),'beds_used_avg':st.mean(d[1] for d in day),
     'reserve_avg':st.mean(d[3] for d in day),'reserve_gate_days':row['capOffers']['days'],'reserve_gate_possible':row['capOffers']['eligible'],
     'training_share':rate(x,t),'reserve_share':rate(*xp(row,'reserve')),'four_five_share':rate(*xp(row,'four-five')),
     'training_discount':sum(row['promotions'].values()),'rehab_xp':sum(a[2] for a in gtrain(row)),
     'ceiling_gap':st.mean(row['rules']['facility']['training']['ceilGap'] for d in day if d[4] is not None) if any(d[4]!=None for d in day) else None,
     'ceil_vs_first_A':ceil_to_first(row,'A'),'ceil_vs_first_S':ceil_to_first(row,'S'),'ceil_vs_first_salv':ceil_to_first(row,'salvation'),
     'a_4_gap':era_gap(row,'A',3),'a_5_gap':era_gap(row,'A',4),'s_4_gap':era_gap(row,'S',3),'s_5_gap':era_gap(row,'S',4),
     'salv_4_gap':era_gap(row,'salvation',3),'salv_5_gap':era_gap(row,'salvation',4),
     'wages_total':sum(w['w'] for w in row['weeks']),'weekly_wage':st.mean(w['w'] for w in row['weeks']),
     'min_gold':row['minGold'],'end_gold':row['gold'],
     'weak_count':len(low(row)) if end(row,'salvation') is not None else None,
     'l40_weak_count':bottleneck(row) if end(row,'salvation') is not None else None,
     'missing_parties':max(0,5-len(take(row,'salvation'))) if end(row,'salvation') is not None else None,
    }
metric_rows={(m,a):{i:metrics(r) for i,r in b.items()} for (m,a),b in blocks.items()}
def pct(vals,p):
    x=sorted(vals);i=(len(x)-1)*p;j=int(i);return x[j]+(x[min(j+1,len(x)-1)]-x[j])*(i-j)
def paired(m, start,end):
    a,b=metric_rows.get((m,start),{}),metric_rows.get((m,end),{})
    ps=sorted(set(a)&set(b))
    if not ps:return []
    data=[]
    for k in a[ps[0]]:
        ds=[b[i][k]-a[i][k] for i in ps if a[i][k]!=None and b[i][k]!=None]
        if not ds:continue
        rng=random.Random(21003)
        bt=[sum(rng.choices(ds,k=len(ds)))/len(ds) for _ in range(2000)] if max(ds)!=min(ds) else ds
        data.append([m,end+'−'+start,k,len(ds),rec(st.mean(ds)),rec(st.median(ds)),rec(pct(bt,.025)),rec(pct(bt,.975)),sum(d<0 for d in ds),ds.count(0),sum(d>0 for d in ds)])
    return data
def write(name, header, rr):
    with (out/name).open('w',newline='') as f:
        w=csv.writer(f);w.writerow(header);w.writerows(rr)
replay_rows=replay()
write('replay.csv','mode arm seed exact current prior'.split(),replay_rows)
if not partial:
    assert len(replay_rows)==192
    assert all(r[3] for r in replay_rows),[r[:4] for r in replay_rows if not r[3]]
    for m,a in groups:assert sorted(blocks[m,a])==list(range(1,17 if a in ['F1noinf','F1notr'] else 49)),(m,a)
all_summ=[];all_pairs=[];blocks_out=[];seed_out=[];weak_out=[];weekly_out=[]
for m,a in groups:
    rr=rows(m,a)
    if not rr:continue
    mm=metric_rows[m,a]
    for r in rr:
        seed=r['seed'];s=mm[seed]
        seed_out.append([m,a,seed,*s.values()])
        for c in low(r):
            weak_out.append([m,a,seed,end(r,'salvation'),c['order'],c['id'],rec(level(c)),c['created'],int(capped40(c)),json.dumps(c['members'],ensure_ascii=False,separators=(',',':'))])
        for w in r['weeks']:weekly_out.append([m,a,seed,*[w.get(k) for k in ['d','w','u','b','balance','out','rank','grossIn','netMission']]])
    for k in next(iter(mm.values())):
        s=[r[k] for r in mm.values() if r[k]!=None]
        if s:all_summ.append([m,a,k,len(s),rec(sum(s)),rec(st.mean(s)),rec(st.median(s)),rec(pct(s,.1)),rec(pct(s,.9)),rec(min(s)),rec(max(s))])
    for g in (None,'reserve','four-five'):
        parts=[xp(r,g) for r in rr];all_summ.append([m,a,'pooled_xp_'+(g or 'all'),len(parts),sum(p[0] for p in parts),rec(rate(sum(p[0] for p in parts),sum(p[1] for p in parts))),None,None,None,None,None])
    for kind in ('hero','ordinary','elite','captain'):
        below=[v for r in rr for c in low(r) for v in c['members'] if v['role']==kind and v['level']<50]
        cc=Counter((v['chapter'],v['cap']) for v in below if v['atCap'])
        blocks_out.append([m,a,len(rr),kind,len(below),sum(cc.values()),json.dumps({str(k):v for k,v in cc.items()})])
for m in ('battle','roll'):
    for a,b in [('F0','F0r'),('F0r','F1'),('F0','F1'),('F1noinf','F1'),('F1notr','F1')]:
        all_pairs+=paired(m,a,b)
write('summary.csv','mode arm metric n sum mean median p10 p90 min max'.split(),all_summ)
write('paired.csv','mode comparison metric n mean median low95 high95 below same above'.split(),all_pairs)
write('blockers.csv','mode arm n role under50 capped stage_cap_counts'.split(),blocks_out)
write('weak-companies.csv','mode arm seed salvation order company avg founded heroL40 members_json'.split(),weak_out)
write('weekly.csv','mode arm seed day wages upkeep backpay balance out rank gross_in mission_net'.split(),weekly_out)
if seed_out:write('seeds.csv',['mode','arm','seed',*next(iter(next(iter(metric_rows.values())).values())).keys()],seed_out)
if not partial:
    for m,a in groups:
        rr=sorted(rows(m,a),key=lambda r:r['seed'])
        for i in range(0,len(rr),8):
            q=rr[i:i+8]
            name=f"{m}-{a}-{q[0]['seed']:02d}-{q[-1]['seed']:02d}.jsonl.gz"
            with (out/name).open('wb') as raw,gzip.GzipFile(filename='',fileobj=raw,mode='wb',mtime=0) as f:
                for r in q:f.write((json.dumps(r,ensure_ascii=False,separators=(',',':'))+'\n').encode())
print('arms',[(m,a,len(rows(m,a))) for m,a in groups], 'replay',sum(r[3] for r in replay_rows),len(replay_rows))
