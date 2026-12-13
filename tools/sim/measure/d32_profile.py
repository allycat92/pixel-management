#!/usr/bin/env python3
"""Summarize --cpu-prof samples under Game.nextDay, not bot dispatch/purchases."""
import argparse, collections as C, json, re
from pathlib import Path

p=argparse.ArgumentParser(description=__doc__)
p.add_argument('mode',choices=['off','scout'])
p.add_argument('trace',type=Path)
p.add_argument('--root',type=Path,default=Path(__file__).resolve().parents[3])
a=p.parse_args()
d=json.loads(a.trace.read_text())
nodes={n['id']:n for n in d['nodes']}
parents={child:n['id'] for n in d['nodes'] for child in n.get('children',[])}
byself=C.Counter()
bynames=C.Counter()
r=a.root
js=r/'js'
bot=(r/'tools/sim/bot.js').read_text()
files=re.findall(r"'([^']+\.js)'",re.search(r'const FILES = \[(.*?)\]',bot).group(1))+['battle.js']
offset=1+(3 if a.mode=='scout' else 2)  # makeScript's knob prelude lines + following blank line
spans=[]
for f in files:
    q=js/f
    if q.is_file():
        length=q.read_bytes().count(b'\n')+1
        spans.append((offset,offset+length,f))
        offset+=length
def location(c):
    n=c['lineNumber']
    u=c['url']
    if u.endswith('game-bundle.js'):
        for start,stop,f in spans:
            if start<=n<stop:
                return f'js/{f}:{n-start+1}'
    return f'{u}:{n+1}'
def labeled(node):
    c=node['callFrame']
    return (c['functionName'] or '(anonymous)',location(c))
def stack(leaf):
    while leaf in nodes:
        yield nodes[leaf]
        leaf=parents.get(leaf)
def is_day(n):
    c=n['callFrame']
    return re.search(r'(^|\.)nextDay$',c['functionName']) and c['url'].endswith('game-bundle.js')
total=0
for leaf,delta in zip(d.get('samples',[]),d.get('timeDeltas',[])):
    chain=list(stack(leaf))
    if not any(is_day(n) for n in chain):
        continue
    total+=delta
    byself[labeled(chain[0])]+=delta
    labels=set(labeled(n) for n in chain if n['callFrame']['url'].endswith('game-bundle.js'))
    if any(name=='save' and loc.startswith('js/game.js:') for name,loc in labels):
        labels.add(('save incl. JSON.stringify','scope group'))
    for k in labels:bynames[k]+=delta
assert total>0,'Game.nextDay not found in CPU samples'
def pack(c):
    return [{'name':n,'where':w,'ms':round(t/1000,3),'pct':round(t/total*100,2)}for (n,w),t in c.most_common(30)]
print(json.dumps({'scopedMs':round(total/1000,3),'self':pack(byself),'inclusive':pack(bynames)},ensure_ascii=False,indent=2))
