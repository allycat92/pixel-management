"""Fixed D7 offers, D8 kit axes and specially labelled foe-shell comparisons."""
from pathlib import Path
import json,sys,math
d=Path(sys.argv[1]);old=Path(sys.argv[2]);read=lambda p:json.loads(p.read_text())
def team(p,ref):
 v=read(p)['out']; return {m:{k:round(x['v']/ref,3) if x and x['v'] is not None else None for k,x in arm.items() if k in ('off','on')} for m,arm in v.items()}
controls={n:read(d/f'team-control-{n}.json')['out']['stock']['off']['v'] for n in (10,20) if (d/f'team-control-{n}.json').is_file()}
def rates(r,m):
 a=[x['arms'][m] for x in r]
 return {'n':len(a),'off':sum(z['off'] for z in a),'on':sum(z['on'] for z in a),'fire':sum(z['fire'] is not None for z in a)}
def stockSignature(x,m):
 return [(r['seed'],r['id'],r['band'],r['sameKey'],r['arms'][m]['off'],r['arms'][m]['on'],r['arms'][m]['fire'],r['arms'][m]['hash']) for r in x['results']]
def stats(x,m,allow):
 r=[z for z in x['results'] if (z['seed'],z['id']) in allow]
 return {a:rates(rows,m) for a,rows in {'all':r,'even':[z for z in r if z['band']==2], 'hard':[z for z in r if z['band']<=2], 'easy':[z for z in r if z['band']==4]}.items()}
res={}
for p in sorted(d.glob('offers-*.json')):
 x=read(p);k=x['key'];allrows={(z['seed'],z['id']) for z in x['results']}
 allow={ (z['seed'],z['id']) for z in x['results'] if not z['sameKey']}
 assert len(allrows)==x['count']==350
 # Stock and sweeps are published on the identical no-duplicate comparison set.
 w={'n':len(allow),'stock':stats(x,'stock',allow),'stockAll':stats(x,'stock',allrows)}
 w['teams']={i:team(d/f'team-{k}-{i}.json',controls[i])['stock'] for i in controls if (d/f'team-{k}-{i}.json').is_file()}
 if (old/p.name).is_file():
  q=read(old/p.name)
  a,b=stockSignature(q,'stock'),stockSignature(x,'stock')
  w['D7']={'match':a==b,'n':sum(j!=l for j,l in zip(a,b))+abs(len(a)-len(b)),'stats':stats(q,'stock',allow)}
 w['sweep']=[]
 for p0 in sorted(d.glob(f'sweep-{k}-*.json')):
  z=read(p0)
  assert [(r['seed'],r['id'],r['band']) for r in z['results']]==[(r['seed'],r['id'],r['band']) for r in x['results']]
  sp=d/p0.name.replace('sweep-','sweep-team-',1)
  w['sweep'].append({'axis':z['axis'],'data':stats(z,'solo',allow),'team':team(sp,controls[20])['solo'] if sp.is_file() and 20 in controls else None})
 res[k]=w
foes={}
for typ in ('boss','deputy','bigMon','captain','ordinary'):
 p=d/f'foe-{typ}-control-stock.json'
 if not p.is_file():continue
 ref=read(p)['out']['stock']['off']['v']
 for k in ('titan','dragonslayer'):
  for f in sorted(d.glob(f'foe-{typ}-{k}-*.json')):
   v=read(f);m='solo' if v['axis'] else 'stock';a=v['out'][m]
   def by(name):
    x=a[name];return {'n':sum(z['on']['n'] for z in x),'on':sum(z['on']['w'] for z in x),
       'off':sum(z['off']['w'] for z in x),'fire':sum(z['on']['fire'] for z in x)}
   foes.setdefault(k,{}).setdefault(typ,[]).append({'axis':v['axis'],'team':team(f,ref)[m],'even':by('even'),'matched':by('matched')})
print(json.dumps({'controls':controls,'classes':res,'foes':foes},indent=1,ensure_ascii=False))
