#!/usr/bin/env python3
"""Summarize D21d without counting other endings or 500-day censors as salvation."""
import collections as co, csv, gzip, io, json, random, statistics as st, sys
from pathlib import Path
shards,out=map(Path,sys.argv[1:3])
partial='--partial' in sys.argv
out.mkdir(parents=True,exist_ok=True)
arms=['S0','S1','S2','S3','S1h'];modes=['battle','roll']
data=co.defaultdict(dict)
for f in sorted(shards.glob('*.jsonl')):
 for r in map(json.loads,f.read_text().splitlines()):
  k=(r['mode'],r['arm'])
  assert r['seed'] not in data[k] and r['version']==4 and r['cutoff']==500
  assert r['config']['gate']['backstopDay']==9999 and not r['config']['gate']['tbWait']
  assert r['config']['hero']==([15,25,60,60] if r['arm']=='S1h' else [15,25,40,60])
  assert not r['prepared'] or r['prepared'][1]!='backstop'
  data[k][r['seed']]=r
if not partial:
 for m in modes:
  for a in arms:assert sorted(data[m,a])==list(range(1,49)),(m,a)
def pct(values,q):
 a=sorted(values)
 if not a:return None
 x=q*(len(a)-1);i=int(x)
 return a[i]+(a[min(i+1,len(a)-1)]-a[i])*(x-i)
def rr(x):return round(x,5) if x is not None else None
def csv_write(name,head,rows,z=False):
 if z:
  with (out/name).open('wb') as f,gzip.GzipFile(filename='',fileobj=f,mode='wb',mtime=0,compresslevel=9) as gz,io.TextIOWrapper(gz,encoding='utf-8',newline='') as t:
   w=csv.writer(t);w.writerow(head);w.writerows(rows)
 else:
  with (out/name).open('w',newline='') as f:
   w=csv.writer(f);w.writerow(head);w.writerows(rows)
def sal(r):return r['terminal']['day'] if r['terminal'] and r['terminal']['key']=='salvation' else None
def bank(r):return r['terminal']['day'] if r['terminal'] and r['terminal']['key']=='bankrupt' else None
def unfinished(r):return not r['terminal']
def unready(r):
 return bool(unfinished(r) and r['d500'] is not None and not r['d500']['ready'])
def held500(r):return bool(unready(r) and r['d500']['hold'])
def prep(r):return r['prepared'][0] if r['prepared'] else None
def ratio(x,y):return x/y if y else None
def metric(r):
 d=sal(r); nd=unfinished(r); h=r['holdDays']; gp=r['goldSeries'];t=r['terminal']
 late=gp[-1][1]-gp[0][1] if len(gp)>1 else None
 long=end_long(r)
 return {
  'salvation':int(d is not None),'salvation_day':d,**{f'salv_by{n}':int(d is not None and d<=n) for n in [250,275,280,300,320,325,350,400,500]},
  'salv_280_320':int(d is not None and 280<=d<=320),'salv_or_501':d if d is not None else 501,
  'unfinished_500':int(nd),'unready_500':int(unready(r)),'held_500':int(held500(r)),
  'prepared_day':prep(r),'prepared_500':int(prep(r) is not None),
  'prepared_guild':int(bool(r['prepared'] and r['prepared'][1]=='guild')),
  'prepared_calamity':int(bool(r['prepared'] and r['prepared'][1]=='calamity')),
  'a_day':r['firstActual'].get('A',{}).get('day'),'s_day':r['firstActual'].get('S',{}).get('day'),
  't1':int(r['t1']),'t2':int(r['t2']),'t3b':int(r['t3b']),'t3b_full':int(r['t3bFull']),
  'first_hold':r['holdStart'],'had_hold':int(r['holdStart'] is not None),'held_total':len(r['held']),
  'hold_days':h,'released':int(bool(r['release'])),'release_day':r['release'][0][0] if r['release'] else None,
  'hold_log':r['waitLog'],'hold_news':r['waitNews'],'hold_log100':ratio(r['waitLog']*100,h),'hold_news100':ratio(r['waitNews']*100,h),
  'long_hold':int(long),'long_log100':ratio(r['waitLog']*100,h) if long else None,
  'extinctions':len(r['deathSet']),'deferred':len(r['deferSet']),
  'bankrupt':int(bank(r) is not None),'bankrupt_day':bank(r),'min_gold':r['minGold'],
  'gold_400':gp[0][1] if gp else None,'late_gold_end':gp[-1][1] if gp else None,'late_gold_delta':late,'late_min_gold':r['laterMin'],
  'darkness':int(t is not None and t['key']=='darkness'),'conquest':int(t is not None and t['key']=='conquest'),
  'liberation':int(t is not None and t['key']=='liberation'),'hegemony':int(t is not None and t['key']=='hegemony'),
 }
def end_long(r):return r['holdDays']>=100
rrs=[];rrh=[];rrg=[];rrc=[];rre=[];rrcash=[];rrtimes=[];rrpair=[];rrlate=[]
for m in modes:
 for a in arms:
  items=data[m,a]; xs=list(items.values())
  for seed,r in sorted(items.items()):
   s=metric(r); rrs.append((m,a,seed,*s.values(),r['botHash']))
   ending=r['terminal'] or {}
   rrh.append((m,a,seed,ending.get('key'),ending.get('day'),r['holdStart'],r['holdEndExclusive'],r['holdDays'],len(r['held']),
     json.dumps(r['held'],ensure_ascii=False),json.dumps(r['release']),r['waitLog'],r['waitNews'],json.dumps(r['deathSet']),json.dumps(r['deferSet']),int(held500(r))))
   for d,g,w,u,b in r['goldSeries']:rrcash.append((m,a,seed,d,g,w,u,b))
   for p in r['growth']:
    for u in p['units']:
     rrg.append((m,a,seed,p['day'],p['rank'],int(p['hold']),p['penta'],p['min'],u['no'],u['id'],u['avg'],u['master'],u['crew'],u['lead'],json.dumps(u['cappedHeroes'],ensure_ascii=False)))
   if unfinished(r):
    x=r['d500']
    assert x is not None,(m,a,seed)
    clauses=x['short']
    gaps=[q['need']-q['have'] for q in clauses]
    maxgap=max(gaps)
    for u in x['units']:
     rrc.append((m,a,seed,int(unready(r)),int(held500(r)),x['rank'],json.dumps(gaps),','.join(str(i+1) for i,g in enumerate(gaps) if g==maxgap and g>0),u['no'],u['id'],u['n'],u['avg'],u['master'],u['lead'],json.dumps(u['cappedHeroes'],ensure_ascii=False),json.dumps(u['members'],ensure_ascii=False),json.dumps([q['sides'][u['no']-1] for q in clauses])))
   if ending and ending.get('key')!='salvation':rre.append((m,a,seed,ending['day'],ending['key'],ending['gold'],ending['hold'],r['holdStart'],prep(r)))
  if not xs:continue
  ms=[metric(r) for r in xs];ks=list(ms[0])
  for k in ks:
   v=[s[k] for s in ms if s[k] is not None]
   if v:rrtimes.append((m,a,k,len(v),rr(sum(v)),rr(st.mean(v)),rr(st.median(v)),rr(pct(v,.1)),rr(pct(v,.9)),min(v),max(v)))
  for d in range(30,501,30):
   ps=[p for r in xs for p in r['growth'] if p['day']==d and p['hold']]
   v=[p['min'] for p in ps if p['min']!=None];w=[p['penta'] for p in ps if p['penta']!=None]
   if ps:rrlate.append([m,a,d,len(ps),len(v),rr(pct(v,.5)),rr(pct(w,.5)),sum(any(u['cappedHeroes'] for u in p['units']) for p in ps)])
  if not partial:
   # Compress each complete arm; fall back to two 24-seed archives if needed.
   def pack(rows):return gzip.compress((''.join(json.dumps(r,ensure_ascii=False,separators=(',',':'))+'\n' for r in rows)).encode(),compresslevel=9,mtime=0)
   xs.sort(key=lambda r:r['seed'])
   raw=pack(xs)
   if len(raw)<=230000:(out/f'{m}-{a}.jsonl.gz').write_bytes(raw)
   else:
    for i in range(0,48,24):(out/f'{m}-{a}-{i+1:02d}-{i+24:02d}.jsonl.gz').write_bytes(pack(xs[i:i+24]))
 for left,right in [('S0','S1'),('S1','S2'),('S1','S1h'),('S2','S3')]:
  ids=sorted(set(data[m,left])&set(data[m,right]))
  ms=[(metric(data[m,left][i]),metric(data[m,right][i])) for i in ids]
  if not ms:continue
  for k in ms[0][0]:
   ds=[y[k]-x[k] for x,y in ms if x[k]!=None and y[k]!=None]
   if not ds:continue
   rng=random.Random(21004); boots=[sum(rng.choices(ds,k=len(ds)))/len(ds) for _ in range(2000)] if min(ds)!=max(ds) else ds
   rrpair.append((m,right+'−'+left,k,len(ds),rr(st.mean(ds)),rr(st.median(ds)),rr(pct(boots,.025)),rr(pct(boots,.975)),sum(x<0 for x in ds),ds.count(0),sum(x>0 for x in ds)))
head=['mode','arm','seed',*metric(next(iter(next(iter(data.values())).values()))).keys(),'bot_sha256'] if rrs else []
csv_write('seeds.csv',head,rrs)
csv_write('summary.csv','mode arm metric n sum mean median p10 p90 min max'.split(),rrtimes)
csv_write('paired.csv','mode comparison metric n mean median low95 high95 below unchanged above'.split(),rrpair)
csv_write('hold.csv','mode arm seed ending day hold_start hold_end_excl hold_days held_count held release log_count news_count factions_destroyed rebels_deferred held_D500'.split(),rrh)
csv_write('growth.csv.gz','mode arm seed day rank hold mean5 weakest order company average masters crew captain_lv capped_heroes'.split(),rrg,True)
csv_write('monthly-hold.csv','mode arm day n_hold n_have5 median_weakest median_mean5 any_capped_hero'.split(),rrlate)
csv_write('late-economy.csv','mode arm seed day gold wages upkeep back_pay'.split(),rrcash)
csv_write('censored.csv','mode arm seed unready held rank clause_missing biggest_clauses company_order company_id size avg masters captain_lv capped_heroes members gate_inputs'.split(),rrc)
csv_write('other-endings.csv','mode arm seed day ending gold held first_held prepared'.split(),rre)
print([(m,a,len(data[m,a])) for m in modes for a in arms])
