#!/usr/bin/env python3
"""Summarize Q75 screen logs: report slots and screen presentations are distinct."""
import argparse
import collections
import json
import re
from pathlib import Path

def rows(root,name):
    f=root/f'{name}.jsonl'
    return [json.loads(x) for x in f.read_text().splitlines() if x] if f.exists() else []

BIG=re.compile('재앙|결전|토벌대 집결|토벌전|섬멸전|구원|암흑|패권|해방|제패|봉인')
OLD=re.compile('파견|출정|급료|외부단|지방')
REPORT_ACTIONS={'ending-reload','ending-new','ending-continue','save-reload','rival-choice','whisper-choice'}
def summary(root):
    d,a,w,t,j,ui=(rows(root,n) for n in ('days','actions','windows','long-tasks','dialogs','ui'))
    by_day=collections.defaultdict(list)
    for x in w:
        by_day[x['day']].append(x)
    slot_count={day:len({x['id'] for x in xs}) for day,xs in by_day.items()}
    panels={day:len(xs) for day,xs in by_day.items()}
    crowd = {day:{'slots':slot_count[day],'panels':len(xs),
                  'big':sum(bool(x['special'] or BIG.search(x['title'])) for x in xs),
                  'titles':[f"{x['phase']}: {x['rawTitle'] or x['title']}" for x in xs]}
             for day,xs in by_day.items() if slot_count[day]>10 or len(xs)>10}
    busy=collections.defaultdict(set)
    cap=collections.defaultdict(set)
    cap_with_phase_notice=collections.defaultdict(set)
    seen_forks=set();seen_whisper=set()
    for x in w:
        if x.get('captain') and x['kind']=='dialog':
            cap_with_phase_notice[x['day']].add(x['captain'])
            if not (x['rawTitle'] or '').startswith('영입 과제 —'):cap[x['day']].add(x['captain'])
        if len(x.get('busy',[]))>1:busy[x['day']].add(tuple(x['busy']))
        if '갈림길' in x['title']:seen_forks.add((x['day'],x['title']))
        if '속삭임' in (x['title']+' '+str(x.get('rawTitle',''))):seen_whisper.add((x['day'],x['title'],x['rawTitle']))
    for x in d:
        if len(x.get('busy',[]))>1:busy[x['day']].add(tuple(x['busy']))
    unique_terms=set(); terms=[]
    for r in ui:
        for line in (r['text']+'\n'+r['hud']+'\n'+'\n'.join(x['t'] or '' for x in r['title'])).splitlines():
            if OLD.search(line) and (r['label'],line) not in unique_terms:
                unique_terms.add((r['label'],line))
                terms.append({'day':r['day'],'where':r['label'],'text':line})
    for r in j:
        if not (r['special'] or r['phase']=='ending' or BIG.search(r['title'])):continue
        for line in r['text'].splitlines():
            if OLD.search(line) and (r['title'],line) not in unique_terms:
                unique_terms.add((r['title'],line)); terms.append({'day':r['day'],'where':r['title'],'text':line})
    big_by_day={day:[f"{x['phase']}/{x['rawTitle'] or x['title']}" for x in xs if x['special'] or BIG.search(x['title'])]
                for day,xs in by_day.items()}
    big_by_day={day:v for day,v in big_by_day.items() if v}
    final_plans=[x for x in a if x['action']=='dispatch' and (x.get('final') or x.get('campaign') or x.get('boss'))]
    return {'folder':root.name,
        'reached':d[-1] if d else None,'start':d[0] if d else None,
        'by_day':{'slots':slot_count,'panels':panels},'peak_slots':max(slot_count.values(),default=0),
        'peak_panels':max(panels.values(),default=0),'crowds_over_10':crowd,
        'big_windows':big_by_day,'special_dispatches':final_plans,
        'overlaps':{day:sorted(cs) for day,cs in cap.items() if len(cs)>1},
        'including_phase_notices':{day:sorted(cs) for day,cs in cap_with_phase_notice.items() if len(cs)>1},
        'cap_busy_conflicts':{day:sorted(cs) for day,cs in busy.items()},
        'queue_observed':[(x['day'],x['queue'],x.get('busy')) for x in d if x['queue']],
        'forks':sorted(seen_forks),'whisper':sorted(seen_whisper,key=str),
        'long':{'count':len(t),'max':max((x['ms'] for x in t),default=0),'over_1000':[x for x in t if x['ms']>1000]},
        'checks':[x for x in a if x['action'] in REPORT_ACTIONS],'ending':rows(root,'ending'),
        'findings':rows(root,'findings'),'errors':rows(root,'errors')+rows(root,'runner-errors'),
        'shot_errors':rows(root,'shot-errors'),'term_hits':terms}

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('roots',nargs='+',type=Path)
    ap.add_argument('--compact',action='store_true')
    args=ap.parse_args()
    for root in args.roots:
        s=summary(root)
        if args.compact:
            end=s.get('reached') or {}
            print(root.name,end.get('day'),end.get('gold'),end.get('rank'),end.get('over'),end.get('calamity'),end.get('calLand'))
            print('peak slots / panels',s['peak_slots'],s['peak_panels'],'crowds',list(s['crowds_over_10']))
            print('overlaps',s['overlaps'],'busy conflicts',s['cap_busy_conflicts'],'queue days',len(s['queue_observed']),'forks',s['forks'],'whisper',s['whisper'])
            print('long',s['long'],'checks',[(x['day'],x['action'],x.get('ok')) for x in s['checks']])
            print('errors',len(s['errors']),'findings',len(s['findings']))
        else:
            print(json.dumps(s,ensure_ascii=False))
