"""python3 tools/sim/measure/d4-summarize.py OUT > OUT/summary.json"""
from pathlib import Path
from collections import Counter,defaultdict
from statistics import median
import json,sys
out=Path(sys.argv[1])
def read(g):return [json.loads(p.read_text()) for p in sorted(out.glob(g))]
def lines(g):return [json.loads(s) for p in sorted(out.glob(g)) for s in p.read_text().splitlines() if s]
def fq(w,n):return round(100*w/n,2) if n else None
def shots(rs,slotdef=lambda x:True):
 r=[x for x in rs if slotdef(x)]
 return {'n':len(r),'off':sum(x['off'] for x in r),'on':sum(x['on'] for x in r),
    'fire':sum(x['fire'] is not None for x in r),'turns':[sum(x['on']>x['off'] for x in r),sum(x['on']<x['off'] for x in r)],
    'awake_n':sum(x['awake'] is not None for x in r),'awake_gain':sum(x['awake'] or 0 for x in r)}
def rankrs(a):
 r=a['results'];return {'key':a['key'],'name':a['name'],'cat':a['cat'],'errors':a['errors'],'all':shots(r),
  'hard':shots(r,lambda x:x['band']<=2),'strict':shots(r,lambda x:x['band']<2),'easy':shots(r,lambda x:x['band']==4),
  'bands':[shots(r,lambda x:x['band']==i) for i in range(5)],
  'train':[shots(r,lambda x:x['band']==i and x['seed']<4000) for i in range(5)],
  'held':[shots(r,lambda x:x['band']==i and x['seed']>=4000) for i in range(5)]}
specs={}
for f in lines('specs-*.jsonl'):
 for r in f['pools']:
  s=r['spec'];slot=next(i for i,g in enumerate(s['groups']) if g['side']==0 and g['kind']=='own' and g['units'][0].get('capKey'))
  specs[r['seed'],r['day'],r['id']]=set(u['ult']['key'] for i,g in enumerate(s['groups']) for j,u in enumerate(g['units']) if (i!=slot or j!=0) and u.get('ult'))
raw={a['key']:a for a in read('swaps-*.json')}
swap={k:rankrs(a) for k,a in raw.items()}
here=Path(__file__).parent
def isolate(pattern,modkeys):
 pairs={}
 for t in read(pattern):
  k=t['key']
  if k not in raw:continue
  a=raw[k]
  key=lambda x:(x['seed'],x['day'],x['id'])
  tindex={key(x):x for x in t['results']}
  common={key(x) for x in a['results'] if key(x) in tindex and not specs.get(key(x),set())&modkeys}
  pairs[k]={'before':rankrs({**a,'results':[x for x in a['results'] if key(x) in common]}),
            'after':rankrs({**t,'results':[x for x in t['results'] if key(x) in common]}),
            'excluded':min(len(a['results']),len(t['results']))-len(common)}
 return pairs
def cfgkeys(s):return set(json.loads((here/s).read_text())['ult'])
trial=isolate('swap-trial-*.json',cfgkeys('d4-trial-knobs.json'))
second=isolate('swap-second-*.json',cfgkeys('d4-second-knobs.json'))
third=isolate('swap-third-*.json',cfgkeys('d4-third-knobs.json'))
fourth=isolate('swap-fourth-*.json',cfgkeys('d4-fourth-knobs.json'))
press=isolate('swap-press-*.json',{'lancer','fixer','dragonslayer'})
def select(b,lv,arm):
 c=next((x for x in b if x['key']=='control' and x['lv']==lv),None)
 v=(c or {}).get('outcome',{}).get('off',{}).get('value')
 return v
kit={}
base=[x for x in read('kit-*.json') if x['key']=='control' or 'outcome' in x]
for p in sorted(out.glob('kit-*.json')):
 x=json.loads(p.read_text())
 if 'outcome' not in x:continue
 v=select(base,x['lv'],'off')
 x['normalized']={k:(round(y['value']/v,3) if y['value'] is not None and v else None) for k,y in x['outcome'].items()}
 kit[p.stem]=x
names=['p2-roll','p3-roll','off-roll','p2-battle','p3-battle','off-battle','baseline-battle','fit-battle','late-battle']
groups={n:lines(n+'-*.jsonl') for n in names}
def stats(a):
 f=[k for r in a for k in r['fights']]
 bands={i:[sum(x[3] for x in f if x[4]==i),sum(x[4]==i for x in f)] for i in range(5)}
 final=[x for x in f if x[2]=='final']
 first=[next((x for x in r['fights'] if x[2]=='final'),None) for r in a]
 by=defaultdict(lambda:[0,0]);age=defaultdict(lambda:[0,0]);realCasts=0
 for x in f:
  b=x[4]
  if b is None or len(x)<18:continue
  u=x[17];casts=x[16]
  # Side-and-key count: normal report has at most one eligible combatant per side/key.
  slots=Counter((view,k) for view,_,k,p,l in u)
  hits=Counter((z['s'],z['k']) for z in casts)
  realCasts+=sum(hits.values())
  for (side,k),n in slots.items():
   row=by[f'{side}:{k}:{b}'];row[0]+=min(hits[side,k],n);row[1]+=n
  for side,_,k,p,l in u:
   if side!=0 or not l:continue
   row=age['awaken' if p>1 else 'normal']
   row[0]+=int(hits[side,k]>0);row[1]+=1
 pairs=[(r['r']['day'],r['r']['gold']) for r in a]
 return {'n':len(a),'ends':Counter(r['r']['over'] for r in a),'win':[sum(x[3] for x in f),len(f)],'bands':bands,
  'final':[sum(x[3] for x in final),len(final)],'first_final':[sum(x[3] for x in first if x),sum(x is not None for x in first)],
  'real_fire':dict(by),'age_fire':dict(age),'real_casts':realCasts,'verdict_fallbacks':sum(x[13] is None for x in f),
  'last_med':([median(x[0] for x in pairs),median(x[1] for x in pairs)] if pairs else None)}
def econ(a,b):
 A={r['seed']:r for r in a};B={r['seed']:r for r in b}
 seeds=sorted(A.keys()&B.keys())
 def snap(d):
  vals=[(A[s]['dates'][d]['gold'],B[s]['dates'][d]['gold']) for s in seeds if d in A[s]['dates'] and d in B[s]['dates']]
  if not vals:return None
  v=sum(a for a,b in vals);w=sum(b for a,b in vals)
  return [len(vals),round(v/len(vals)),round(w/len(vals)),round(100*(w/v-1),2),median(b-a for a,b in vals)]
 return {'n':len(seeds),'date':{d:snap(d) for d in ['30','60','90','120','180']},'outcome_changes':sum(A[s]['r']['over']!=B[s]['r']['over'] for s in seeds)}
p3={g:stats(x) for g,x in groups.items()}
pr=[('p2-roll','p3-roll'),('p2-battle','p3-battle'),('off-roll','p3-roll'),('off-battle','p3-battle'),('baseline-battle','fit-battle')]
cal=json.loads((out/'cal-fit.json').read_text()) if (out/'cal-fit.json').exists() else None
json.dump({'cohort':p3,'pairs':{a+' '+b:econ(groups[a],groups[b]) for a,b in pr},'swaps':swap,'trial':trial,'second':second,'third':third,'fourth':fourth,'press':press,
 'kit':kit,'awaken_trial':{x['key']:rankrs(x) for x in read('awaken-*.json')},'whisper':lines('whisper-*.jsonl'),'ui':lines('ui-check.jsonl'),'cal':cal},sys.stdout,ensure_ascii=False,indent=2)
