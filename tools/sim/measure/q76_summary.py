#!/usr/bin/env python3
"""Summarize older UI saves and the latest game's actual UI continuation."""
from pathlib import Path
import argparse,collections,json,re

def read(root, name):
    p=root/f'{name}.jsonl'
    return [json.loads(line) for line in p.read_text().splitlines() if line] if p.exists() else []

def check(root):
    ds,js,aa,loads,faults,ui=(read(root,n) for n in ('days','dialogs','actions','load','findings','ui'))
    transitions=[]
    prior=None
    newly_multiple=[]
    stable_failures=[]
    active_stalls=[]
    armed=collections.defaultdict(list)
    queued=collections.defaultdict(list)
    for d in ds:
        if prior:
            old=d['day']-prior['day']
            newly=set(d['busy'])-set(prior['busy'])
            if len(d['busy'])>1 and newly:
                newly_multiple.append([d['day'],d['busy'],prior['busy']])
            for k in set(prior['queue'])&set(d['queue']):
                a=prior['caps'].get(k,{})
                b=d['caps'].get(k,{})
                if a.get('wait') is not None and b.get('wait')!=a['wait']:
                    stable_failures.append([d['day'],k,a['wait'],b.get('wait')])
            if old!=1:
                stable_failures.append(['일수 틈',prior['day'],d['day']])
        prevBusy=prior['busy'] if prior else None
        prevQueue=prior['queue'] if prior else None
        if prevBusy!=d['busy'] or prevQueue!=d['queue']:
            transitions.append({'day':d['day'],'busy':d['busy'],'queue':d['queue'],'freed':d['freed'],'next':d['next']})
        for k in d['busy']:
            c=d['caps'].get(k,{})
            armed[k].append((d['day'],c.get('ch'),c.get('tAt'),c.get('evAt'),c.get('hold')))
        for k in d['queue']:
            j=d['deadlines'].get(k,{})
            queued[k].append((d['day'],d['caps'].get(k,{}).get('wait'),j.get('text'),j.get('dead')))
        prior=d
    queue_status={}
    for k,series in queued.items():
        frozen=[x for x in series if any('기한 멈춤' in z for z in x[2] or [])]
        stale=[x for x in series if x[3]]
        queue_status[k]={'first':series[0][0],'last':series[-1][0],'wait_days':sorted({r[1] for r in series if r[1] is not None}),
                         'frozen_days':len(frozen),'dead_while_queued':stale}
    for k,series in armed.items():
        if len(series)>=20 and len({x[1:] for x in series})==1:
            active_stalls.append([k,series[0],series[-1]])
    faces=collections.defaultdict(set)
    for x in js:
        if x.get('cap') and x.get('kind')=='dialog' and not x['title'].startswith('영입 과제 —'):
            faces[x['day']].add(x['cap'])
    post=ds[-1] if ds else {}
    fix=[]
    for x in ui:
        for line in x['text'].splitlines():
            if any(t in line for t in ('영입이 모두 끝나면','기한 멈춤','다음 날 찾아옵니다','앞서 기다리는 대장')):
                fix.append((x['day'],line))
    return {
      'case':root.name,'loads':loads,'start_day':ds[0]['day'] if ds else None,'last_day':post.get('day'),
      'end':post.get('over'),'ending_busy':post.get('busy'),'ending_queue':post.get('queue'),
      'peak_busy':max([len(x['busy']) for x in ds] or [0]),'newly_multiple':newly_multiple,
      'transitions':transitions,'queue_status':queue_status,'deadline_anomalies':stable_failures,'possible_active_stalls':active_stalls,
      'same_day_personal_dialogues':{d:sorted(k) for d,k in faces.items() if len(k)>1},
      'reloads':[(x['day'],x['ok']) for x in aa if x['action']=='save-reload'],
      'battery':len(aa),'picked':read(root,'picked'),
      'errors':read(root,'errors')+read(root,'runner-errors'),'findings':faults,
      'queue_text':list(dict.fromkeys(fix)),
      'migrations':[(x['day'],y['text']) for x in ds for y in x.get('recent',[]) if y['day']==x['day'] and '영입 시험으로 바뀌었' in y['text']],
    }

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('roots',nargs='+',type=Path);p.add_argument('--compact',action='store_true')
    a=p.parse_args()
    for root in a.roots:
        s=check(root)
        if a.compact:
            print(s['case'],s['start_day'],s['last_day'],'peak',s['peak_busy'],'loads',[(x['ok'],x['oldPursuing'],x['nowBusy'],x['rejected']) for x in s['loads']],
                  'reload',s['reloads'],'queuekeys',len(s['queue_status']),'newmulti',s['newly_multiple'],'anomalies',s['deadline_anomalies'],
                  'errors',len(s['errors']),'findings',len(s['findings']),'picked',s['picked'][-1:] if s['picked'] else [])
        else:
            print(json.dumps(s,ensure_ascii=False))
