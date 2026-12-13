#!/usr/bin/env python3
"""Summarize rendered title placements, measured touch targets, and real gesture checks."""
import argparse,collections,json,re
from pathlib import Path

def read(root,name):
    p=root/f'{name}.jsonl'
    return [json.loads(s) for s in p.read_text().splitlines() if s] if p.exists() else []

def shorthand(s):
    s=re.sub(r'[0-9][0-9,.:–~+-]*','N',s or '')
    return re.sub(r'\s+',' ',s).strip()[:92]

def get(root):
    inventory=read(root,'inventory')
    probes=read(root,'probes')
    tiny=collections.defaultdict(list)
    types=collections.defaultdict(set)
    for snap in inventory:
        place=snap['place']
        for x in snap['titles']:
            types[place].add((x['tag'],x['class'],shorthand(x['text']),shorthand(x['title'])))
        seen=set()
        for c in snap['controls']:
            if not c['active'] or min(c['width'],c['height'])>=32:continue
            # Count actual DOM activation boxes; do not count title-only spans as buttons.
            nm=c['key'] or c['id'] or c['aria'] or shorthand(c['text'])
            ident=(c['class'],nm,c['width'],c['height'],c['kind'])
            if ident not in seen:
                seen.add(ident); tiny[place].append(dict(c,compact=nm))
    pview=[]
    for p in probes:
        if p.get('unavailable'):
            pview.append((p['name'],'unavailable'));continue
        a=p['before'];b=p['action'];h=p['long']
        pview.append({'case':p['name'],'text':p['text'],'title':p['title'],
                      'display_before':a['visibleTitle'],'display_after':b['visibleTitle'],
                      'tooltip_after':b['customTips'],
                      'modal':b['modal']!=a['modal'],'parent_trigger':bool(p['inherited']),
                      'hover_title':b['hover'],
                      'tab_change':(a['tab'],b['tab']) if a['tab']!=b['tab'] else None,
                      'touch_events':[(x[0],x[1]) for x in b['events'] if x[-1]],
                      'hold':(None if not h else h if 'skipped' in h else
                           {'visible':h['during']['visibleTitle'],'tooltip':h['during']['customTips'],
                            'selection':h['during']['selected'] or h['after']['selected'],
                            'events':[(x[0],x[1]) for x in h['after']['events'] if x[-1]]})})
    return {'root':root.name,
       'inventory':[{'place':x['place'],'day':x['day'],'all_title_occurrences':len(x['titles']),'title_patterns':len(types[x['place']]),
                     'controls':len(x['controls']),'viewport':x['viewport'],'pointer':x['pointer']} for x in inventory],
       'small_targets':dict(tiny),'probes':pview,'map':read(root,'map'),
       'errors':{k:read(root,k) for k in ('errors','probe-harness-errors','route-errors','shot-errors','fatal')}}
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('roots',nargs='+',type=Path);p.add_argument('--compact',action='store_true')
    a=p.parse_args()
    for root in a.roots:
        r=get(root)
        if not a.compact:print(json.dumps(r,ensure_ascii=False));continue
        print(root.name,'snapshots',[(x['place'],x['all_title_occurrences']) for x in r['inventory']])
        for x in r['probes']:
            if isinstance(x,tuple):print('missing',x[0]);continue
            h=x['hold'];print(x['case'],x['text'][:27],x['title'][:68],
                'page',x['display_before'],x['display_after'],x['tooltip_after'],'nav',x['modal'],x['tab_change'],
                'hold',(h.get('visible'),h.get('tooltip'),h.get('selection'),h.get('skipped')) if h else None,
                'hover',bool(x['hover_title']))
        print('small',[(p,len(q)) for p,q in r['small_targets'].items()])
        print('errors',[(k,len(x)) for k,x in r['errors'].items()])
