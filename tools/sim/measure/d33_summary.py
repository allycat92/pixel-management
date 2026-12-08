#!/usr/bin/env python3
"""Align page Long Tasks, trace renderer events and CDP V8 CPU samples (all in microseconds after anchor)."""
import argparse, bisect, collections as C, json, re, statistics as S
from pathlib import Path
from functools import lru_cache
from urllib.parse import urlparse
p=argparse.ArgumentParser(description=__doc__)
p.add_argument("prefix",type=Path)
a=p.parse_args()
def load(s):
    return json.loads(Path(str(a.prefix)+s).read_text())
m=load('.json')
d=m['observed']
if d is None:raise SystemExit('no page observer, see bad field')
profile=load('.cpu.json')
raw=load('.trace.json')
ev=raw['traceEvents'] if isinstance(raw,dict) else raw
marks=d['marks']
anchor=max((x for x in ev if x.get('name')=='D33|origin' and 'ts' in x),key=lambda x:x['ts'])
t0=anchor['ts']-marks['origin']*1000
thread=(anchor['pid'],anchor['tid'])
renderer=[x for x in ev if (x.get('pid'),x.get('tid'))==thread and x.get('ph')=='X' and isinstance(x.get('dur'),(int,float))]
all_dur=[x for x in ev if x.get('ph')=='X' and isinstance(x.get('dur'),(int,float))]
ts0=marks.get('probeStart',marks.get('dom',0) if m['kind']=='day' else 0)
ts1=marks.get('probeEnd',max([ts0]+[i['t']+i['ms'] for i in d['tasks']]))
keep=[z for z in d['tasks'] if z['t']+z['ms']>ts0 and z['t']<ts1]
nodes={x['id']:x for x in profile['nodes']}
parents={i:x['id'] for x in profile['nodes'] for i in x.get('children',[])}
start=profile['startTime'];times=[];dt=profile.get('timeDeltas',[])
for i in dt:
    start+=i
    times.append(start)
sample_ids=profile.get('samples',[])
def stack(leaf):
    while leaf in nodes:
        yield nodes[leaf]['callFrame']
        leaf=parents.get(leaf)
def fc_label(c):
    name=c.get('functionName') or '(anonymous)'
    path=urlparse(c.get('url','')).path
    ln=c.get('lineNumber',-1)+1
    return name, (path.lstrip('/')+(':'+str(ln) if ln>0 else '')) or '(native/unknown)'
@lru_cache(maxsize=None)
def stack_labels(n):
    return tuple(fc_label(c) for c in stack(n))
def phase(t,e):
    phase0=marks.get('firstTick',marks.get('canvas'))
    if m['kind']=='day':
        for n,x in marks.items():
            if n.startswith('dayStart') and x<=t<=marks.get('dayEnd'+str(int(n[8:])+1),x):
                return 'day D'+n[8:]
        return 'report dismissal / between days'
    if m['kind']=='blank':return 'control'
    if phase0 is None or e<phase0:return 'opening/pre-tick'
    if t<phase0:return 'crosses first tick'
    if e>=marks.get('report',float('inf'))-25:return 'end/report'
    return 'live playback'
native_re=re.compile(r'Decode|Paint|Raster|Layer|UpdateLayout|Layout|Style|Composite|DrawImage|Image|Compile|Parse|MinorGC|MajorGC|GLES|Swap|Flush',re.I)
run_re=re.compile(r'^(?:ThreadControllerImpl::RunTask|RunTask|ThreadPool_RunTask)$')
def overlap(x,l,h):
    return max(0,min(h,x['ts']+x['dur'])-max(l,x['ts']))
native_events=[x for x in all_dur if 'ts' in x and native_re.search(x['name'])]
run_events=[x for x in renderer if 'ts' in x and run_re.match(x['name'])]
out=[]
for z in keep:
    lo=t0+z['t']*1000
    hi=lo+z['ms']*1000
    i0=bisect.bisect_left(times,lo)
    i1=bisect.bisect_right(times,hi)
    self_us=C.Counter();incl_us=C.Counter();raw_us=0;gaps_us=0;total=0;fake=0; buckets=C.Counter()
    for i in range(i0,min(i1,len(sample_ids))):
        tm=times[i];w=max(0,min(tm,hi)-max(tm-dt[i],lo))
        # Long sampling gaps reflect no observed JS stack during the gap.
        u=min(w,3000)
        gaps_us+=w-u;raw_us+=w
        tags=stack_labels(sample_ids[i])
        if not tags:continue
        leaf=tags[0]
        if leaf[0] in ('(idle)','(root)','(program)','(garbage collector)'):fake+=u
        self_us[leaf]+=u;total+=u
        for k in set(tags):incl_us[k]+=u
        if any(n in ('run','step') and 'battle.js' in f for n,f in tags):buckets['battle result/tick']+=u
        elif any(n in ('render','renderTop','renderPanel','renderReports','missionReport','openModal') for n,f in tags):buckets['UI/report render']+=u
        elif any(n in ('save','setItem','tabChanged') for n,f in tags):buckets['storage']+=u
        elif any(n in ('draw','atSymbol','drawDust','drawSkills','recolorCanvas','recolorSheet','drawUnit','drawPortrait') for n,f in tags):buckets['canvas/assets']+=u
        else:buckets['other/native']+=u
    def pack(f):
        return [dict(name=k[0],where=k[1],selfMs=round(self_us[k]/1000,3),inclusiveMs=round(incl_us[k]/1000,3))
                for k,_ in f.most_common() if not k[0].startswith(('(idle)','(root)','(program)','(garbage collector)'))][:6]
    matches=sorted((x for x in run_events if overlap(x,lo,hi)>0),key=lambda x:overlap(x,lo,hi),reverse=True)
    nativ=C.Counter()
    graphics=C.Counter()
    for x in native_events:
        o=overlap(x,lo,hi)
        if not o:continue
        if (x['pid'],x['tid'])==thread:nativ[x['name']]+=o
        else:graphics[x['name']]+=o
    top=matches[0] if matches else None
    # Largest synchronous descendants within this main-thread task. They nest; do not add their durations.
    nested=[]
    if top:
        nlo,nhi=top['ts'],top['ts']+top['dur']
        ns=[x for x in renderer if nlo<=x['ts'] and x['ts']+x['dur']<=nhi and x['dur']>=5000 and not run_re.match(x['name'])]
        names=set()
        for x in sorted(ns,key=lambda x:x['dur'],reverse=True):
            if x['name'] in names:continue
            names.add(x['name'])
            dat=x.get('args',{}).get('data',{})
            nested.append(dict(event=x['name'],wallMs=round(x['dur']/1000,3),cpuMs=round(x['tdur']/1000,3) if 'tdur' in x else None,
                  call=dat.get('functionName'),url=dat.get('url'),line=dat.get('lineNumber')))
            if len(nested)>=12:break
    out.append(dict(at=round(z['t']-ts0,1),afterCanvas=round(z['t']-marks['canvas'],1) if 'canvas' in marks else None,
      afterTick=round(z['t']-marks['firstTick'],1) if 'firstTick' in marks else None,
      ms=z['ms'],phase=phase(z['t'],z['t']+z['ms']),samples=i1-i0,
      observedJsMs=round((total-fake)/1000,3),nativeIdleSamplesMs=round(fake/1000,3),samplingGapMs=round(gaps_us/1000,3),
      selfTop=pack(self_us),inclusiveTop=pack(incl_us),
      simpleBuckets={k:round(v/1000,3)for k,v in buckets.items()},
      traceRendererOps=[[k,round(v/1000,3)]for k,v in nativ.most_common(7)],
      traceOtherThreads=[[k,round(v/1000,3)]for k,v in graphics.most_common(7)],traceNested=nested,
      traceRunTask=dict(ms=round(top['dur']/1000,3),cpuMs=round(top['tdur']/1000,3) if 'tdur' in top else None) if top else None))
raf=[x[1] for x in d['raf'] if ts0<=x[0]-x[1] and x[0]<=ts1]
host=m.get("host",[])
outcome=dict(kind=m['kind'],view=m['view'],speed=m['speed'],complete=m['complete'],hash=m['hash'],bad=m['bad'],
    errors=m['errors'],marks=marks,ticker=d['ticker'],interval=[ts0,ts1],longTasks=out,
    raf={'median':S.median(raf)if raf else None,'max':max(raf,default=None),'over50':sum(x>=50 for x in raf)},
    hostTimer={'p50':S.median(host)if host else None,'max':max(host,default=None)},
    clock={'traceOrigin':t0,'profileStart':profile['startTime'],'profileEnd':profile['endTime'],'rendererThread':thread,
           'profileCoversInterval':profile['startTime']<=t0+ts0*1000<=t0+ts1*1000<=profile['endTime']})
print(json.dumps(outcome,ensure_ascii=False,indent=2))
