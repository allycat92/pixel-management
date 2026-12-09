#!/usr/bin/env python3
"""Summarize passive live UI traces; screenshot evidence is judged separately."""
import argparse,collections,json,re
from pathlib import Path
def rows(p,name):
 p=p/(name+'.jsonl')
 if p.exists():
  with p.open() as f:
   for line in f:
    if line.strip(): yield json.loads(line)
def truncate_old(a):
 # Early traces had no canvas-frame boundary; the last two head labels delimit it.
 ix=[i for i,z in enumerate(a) if z['t'].startswith('아군 ') and re.fullmatch(r'아군 \d+/\d+',z['t'])]
 return a[ix[-2]+1:] if len(ix)>1 else a
def runs(frames,read):
 active={};archive=[]
 for f in frames:
  observed=set(read(f))
  for key in active.keys()-observed:archive.append((key,*active.pop(key)))
  for key in observed:
   a=active.get(key,(f['ms'],f['ms'],f['t'],f['t']))
   active[key]=a[0],f['ms'],a[2],f['t']
 return sorted([*archive,*[(k,*x) for k,x in active.items()]],key=lambda x:(x[1],x[0]))
def cases(p):
 fs=collections.defaultdict(list)
 for f in rows(p,'frames'):
  f['text']=truncate_old(f['text']);fs[f['id']].append(f)
 ends={r['id']:r for r in rows(p,'battle-end')}
 results={r['id']:r for r in rows(p,'results')}
 for case in rows(p,'battles'):
  k=case['id'];start=case['start'];frames=fs[k];ctl=case['controls']
  n=[sum(g['n'] for g in start['groups'] if g['side']==i) for i in (0,1)]
  last=frames[-1] if frames else {};first=frames[0] if frames else {}
  def low(f):return any(u['alive'] and u['hp']<=30 and not u['summon'] and not u['f'] and u['k']==0 for u in f['units'])
  def first_at(func):return next((f['t'] for f in frames if func(f)),None)
  def head(f):return [z['t'] for z in f['text'] if re.fullmatch(r'(아군|적) \d+/\d+',z['t'])]
  def sk(f):
   threshold=ctl['canvas']['w']*360/640
   return [z['t'] for z in f['text'] if z['y']>threshold and z['t']!='기술']
  def event(f):return f['ticker'].splitlines() if f.get('ticker') else []
  def lowwho(f):return [u['n'] for u in f['units'] if u['alive'] and u['hp']<=30 and not u['summon'] and not u['f'] and u['k']==0]
  def overlaps(f):
   live=[u for u in f['units'] if u['alive'] and not u['f'] and not u['summon']]
   scale=ctl['canvas']['w']/640
   return sum(1 for i,u in enumerate(live) for v in live[i+1:] if (((u['x']-v['x'])*1.9)**2+((u['y']-v['y'])*3)**2)**.5*scale < 13)
  chain=sorted(((overlaps(f),f['t']) for f in frames), reverse=True)
  kr=runs(frames,lambda f:[z['t'] for z in f['text'] if '궁극기' in z['t']])
  sr=runs(frames,sk) if ctl['viewport'][0]<500 else []
  er=runs(frames,event)
  yield {'case':k,'title':start['name'],'n':n,'groups':start['groups'],'day':case['day'],'seed':start['seed'],'view':ctl['viewport'],'controls':ctl['controls'],'canvas':ctl['canvas'],'body':ctl['body'],'bodyScroll':ctl['bodyScroll'],
   'ends':ends.get(k),'result':results.get(k,{}).get('meta'),'firstHead':head(first) if first else [],'lastHead':head(last) if last else [],
   'lowAt':first_at(low),'lowNames':dict((a,first_at(lambda f:a in lowwho(f))) for a in set(x for f in frames for x in lowwho(f))),
   'fallAt':first_at(lambda f:any(u['k']==0 and not u['alive'] and not u['summon'] for u in f['units'])),
   'fledAt':first_at(lambda f:any(u['k']==0 and (u['r'] or u['f']) for u in f['units'])),
   'shortSkills':[x for x in sr if x[2]-x[1]<=650][:16],'longSkills':[x for x in sr if x[2]-x[1]>650][:8],'ul':kr,'events':er,
   'nearPairsMetric':chain[:3],'maxNumeric':max((sum(bool(re.fullmatch(r'[+−-]?\d+',z['t'])) for z in f['text']) for f in frames),default=None)}
if __name__=='__main__':
 a=argparse.ArgumentParser();a.add_argument('folders',nargs='+',type=Path);ns=a.parse_args()
 for p in ns.folders:
  for x in cases(p):print(json.dumps(x,ensure_ascii=False))
