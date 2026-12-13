"""Usage: python3 tools/sim/measure/d3-summarize.py ../out ../../d2/out > results.json."""
from pathlib import Path
from collections import Counter,defaultdict
from statistics import median,mean
import json,sys,math
out,prior=map(Path,sys.argv[1:3])
def load(paths):
 return [json.loads(l) for p in paths if p.is_file() for l in p.read_text().splitlines() if l]
def pct(v):return round(v*100,1)
def frac(x,y):return pct(x/y) if y else None
def mathmean(ar):return round(mean(ar),2) if ar else None
def percent_delta(a,b):return pct(b/a-1) if a else None
def percentile(a,p):
 a=sorted(a);x=(len(a)-1)*p;i=int(x);return a[i]+(a[min(i+1,len(a)-1)]-a[i])*(x-i)
def range_pct(a):
 return [round(percentile(a,p),3) for p in [.10,.25,.50,.75,.90]] if a else None
def win(f):
 return [sum(x[3] for x in f),len(f)]
def wilson(w,n,z=1.96):
 if not n:return None
 p=w/n; m=(p+z*z/(2*n))/(1+z*z/n)
 h=z*math.sqrt(p*(1-p)/n+z*z/(4*n*n))/(1+z*z/n)
 return [pct(m-h),pct(m+h)]
def cohort(rows,p1=False):
 f=[x for r in rows for x in r['fights']]
 assert len({r['seed'] for r in rows})==len(rows)
 c={'n':len(rows),'results':dict(Counter(r['r']['over'] or 'active' for r in rows)),'win':win(f)}
 if not f:return c
 c.update(final=win([x for x in f if x[2]=='final']),boss=win([x for x in f if x[2]=='boss']),campaign=win([x for x in f if x[2]=='campaign']),
  band={i:win([x for x in f if x[4]==i]) for i in range(5)},
  star={f'{a}-{b}':win([x for x in f if a<=x[1]<=b and x[2]=='normal']) for a,b in [(1,3),(4,6),(7,10),(11,14)]},
  checkpoint={},annual_ranks={rk:[len(x),round(median(x)) if x else None] for rk in 'BCAS'
   for x in [[r['r']['rankAt'][rk] for r in rows if r['r']['rankAt'].get(rk) is not None]]},
  finish_day=range_pct([r['r']['day'] for r in rows]),final_ci=None,ever_ext=sum(bool(r.get('ext')) for r in rows))
 c['final_ci']=wilson(*c['final'])
 ff=[next((x for x in r['fights'] if x[2]=='final'),None) for r in rows]
 c['first_final']=win([x for x in ff if x is not None])
 c['first_final_ci']=wilson(*c['first_final'])
 # rankAt uses first passage, not current rank after reputation falls.
 c['rank_band']={rk:win([x for r in rows for x in r['fights'] if x[2]=='normal' and
  next((v for v in 'SABCDEF' if r['r']['rankAt'].get(v,1e9)<=x[0]),'F')==rk]) for rk in 'FEDCBAS'}
 if not p1:c.update(faces=sum(x[7] for x in f),injuries=sum(x[8] for x in f),downs=sum(x[9] for x in f),deaths=sum(x[10] for x in f),
  ext_missions=sum(x[11]>0 for x in f),passive_ext_missions=sum(any(x[12]) for x in f),
  cashflow={d:[sum(r['cashflow'].get(d,[0]*4)[j] for r in rows) for j in range(4)] for d in ['30','60','90','120','180','365']})
 for d in ['30','60','90','120','180','240','365']:
  t=[r['dates'][d] for r in rows if d in r['dates']]
  c['checkpoint'][d]=[len(t),round(median(x['gold'] for x in t)) if t else None,round(mean(x['gold'] for x in t)) if t else None,
    round(median(x['wage'] for x in t)) if t else None]
 return c
def pairs(ar,br):
 A={r['seed']:r for r in ar};B={r['seed']:r for r in br};k=A.keys()&B.keys()
 z={'n':len(k),'changed_outcome':sum(A[i]['r']['over']!=B[i]['r']['over'] for i in k),'dates':{}}
 for d in ['30','60','90','120','180','240','365']:
  keys=[i for i in k if d in A[i]['dates'] and d in B[i]['dates']]
  ax=[A[i]['dates'][d]['gold'] for i in keys]; bx=[B[i]['dates'][d]['gold'] for i in keys]
  differences=[b-a for a,b in zip(ax,bx)]
  z['dates'][d]=[len(keys),mathmean(ax),mathmean(bx),percent_delta(sum(ax),sum(bx)),round(median(differences)) if differences else None, sum(x>0 for x in differences)]
 return z
groups={tag:load(out.glob(tag+'-*.jsonl')) for tag in ['roll-1','roll-.95','roll-.90','battle-1','battle-.95','battle-.90','roll-soft','enemy-rank','ext-price','final-base','fit-base','fit-fresh']}
groups.update({f'{p}-{m}':load(prior.glob(f'{p}-{m}-*.jsonl')) for p in ['p1','b0'] for m in ['roll','battle']})
summ={k:cohort(g,k.startswith(('p1','b0'))) for k,g in groups.items()}
co={}
for m in ('battle','roll'):
 for v in ['1','.95','.90']:
  for base in ['b0','p1']:co[f'{base}-{m}_vs_{m}-{v}']=pairs(groups[f'{base}-{m}'],groups[f'{m}-{v}'])
  if v!='1':co[f'{m}-1_vs_{m}-{v}']=pairs(groups[f'{m}-1'],groups[f'{m}-{v}'])
co['fit_base_vs_fresh']=pairs(groups['fit-base'],groups['fit-fresh'])
for m,t in [('roll','roll-soft'),('battle','enemy-rank'),('battle','ext-price')]:
 co[f'{m}-1_vs_{t}']=pairs(groups[f'{m}-1'],groups[t])
 co[f'p1-{m}_vs_{t}']=pairs(groups[f'p1-{m}'],groups[t])
 if groups[t]:
  selected={r['seed'] for r in groups[t]};summ[f'{m}-1-matched-{t}']=cohort([r for r in groups[m+'-1'] if r['seed'] in selected])
kit=load(p for p in out.glob('kit-*.json') if p.name!='kit-index.json')
assert len({r['i'] for r in kit})==len(kit)
ref={r['job'][-1]:r['on']['value'] for r in kit if r['job'][0]=='control'}
book=defaultdict(list)
for r in kit:
 role,key,*_,lv=r['job'];a,b=r['on']['value'],r['off']['value']
 book[role].append({'key':key,'lv':lv,'class':r['on']['cls'],'guarded':r.get('testOnlyDotGuard',False),'hr':a,'norm':round(a/ref[lv],3) if a and ref.get(lv) else None,'passive_gain':percent_delta(b,a) if a and b else None})
role_ref={}
for x in book['master']:
 key=x['class'],x['lv']
 if x['key']!='swordsaint' and x['hr'] is not None:role_ref.setdefault(key,[]).append(x['hr'])
for v in book.values():
 for x in v:
  same=role_ref.get((x['class'],x['lv']),[])
  x['role_norm']=round(x['hr']/median(same),3) if same and x['hr'] is not None else None
bands={k:{'n':len(v),'norm_P10_25_50_75_90':range_pct([x['norm'] for x in v if x['norm'] is not None and x['key']!='swordsaint']),
          'pct_gain_P10_25_50_75_90':range_pct([x['passive_gain'] for x in v if x['passive_gain'] is not None and x['key']!='swordsaint'])} for k,v in book.items()}
roles=defaultdict(dict)
role_rows={(r['name'],r['scene'],r['arm']):r['rows'] for r in load(out.glob('roles-*.jsonl'))}
for (name,scene,arm),rows in role_rows.items():
 def get(key):return sum(x.get(key,0) for x in rows)
 def first(i):return sum(any(a[i] for a in (x['first'] or [])) for x in rows)
 roles[name][scene+':'+arm]={'n':len(rows),'wins':get('win'),'rearDown':[get('rearDown'),get('rearN')],
  'healDown':[get('healDown'),get('healN')],'rearDmg':round(get('rearDmg')/len(rows),1),
  'guardPct':frac(get('guard'),get('atRisk')),'geomPct':frac(get('geom'),get('atRisk')),
  'first':[first(i) for i in range(1,5)],'enemyFirst':sum(x['first'] is not None for x in rows),
  'foeCast':[sum(x['cast'][i] for x in rows) for i in range(5)],'hasHeir':get('wasHeir'),
  'leaderDown':get('leaderDown'),'revives':get('revives'),'silTick':get('silTick'),
  'tauntTargetPct':frac(get('tauntTarget'),get('tauntEligible')),'tauntActivePct':frac(get('taunt'),get('tauntEligible')),
  'hunterBackPct':frac(get('huntBack'),get('huntTime')), 'hunterHealerPct':frac(get('huntHealer'),get('huntTime')),
  'hunterBossPct':frac(get('huntBoss'),get('huntTime')), 'silCasts':get('silCasts')}
for k,v in roles.items():
 for scen in ['mixed','divers','boss','healer-exposed']:
  on,off=(role_rows.get((k,scen,a)) for a in ['on','off'])
  if on is None or off is None:continue
  assert [x['seed'] for x in on]==[x['seed'] for x in off]
  roles[k][scen+':on']['flips']=[sum(a['win'] and not b['win'] for a,b in zip(on,off)),sum(b['win'] and not a['win'] for a,b in zip(on,off))]
higher=load(out.glob('kit400-*.json'))
by_i={r['i']:r for r in kit}
kit_precision=[{'job':r['job'],'i':r['i'],'n80':by_i.get(r['i'],{}).get('on',{}).get('value'),
 'n400':r['on']['value'],'off80':by_i.get(r['i'],{}).get('off',{}).get('value'),'off400':r['off']['value']} for r in sorted(higher,key=lambda x:x['i'])]
json.dump({'kit_precision':kit_precision,'cohort':summ,'pairs':co,'kit':book,'kit_bands':bands,'roles':roles,'external':load([out/'external.jsonl'])},sys.stdout,ensure_ascii=False,indent=2)
