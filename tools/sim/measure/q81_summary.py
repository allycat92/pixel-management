#!/usr/bin/env python3
import collections,json,sys
from pathlib import Path
root=Path(sys.argv[1])
def rows(p):
 return [json.loads(s) for s in p.read_text().splitlines() if s] if p.exists() else []
seen=collections.defaultdict(list)
for folder in sorted(root.glob('*-*')):
 data=rows(folder/'scans.jsonl')
 if not data: continue
 width=data[0]['viewport'][0]
 er={k:len(rows(folder/(k+'.jsonl'))) for k in ('errors','route-errors','unhandled')}
 print(folder.name,'views',len(data),'DOM nodes',sum(r['inspected'] for r in data),'h-scroll',[(r['label'],r['scroll']) for r in data if r['scroll']>width],'errors',er,file=sys.stderr)
 for r in data:
  for i in r['issues']:
   sel=i['sel'];txt=i['text']
   key=(i['kind'],sel,txt if i['kind']=='narrow-wrap' else '')
   seen[key].append((folder.name,r['label'],i['rect'],i['detail'],i['text']))
for (k,s,t),v in sorted(seen.items(),key=lambda z:(z[0][0],z[0][1],-len(z[1]))):
 print(k,len(v),s,t,[(x[0],x[1],x[2][2:4],x[3],x[4][:45]) for x in v[:8]])
