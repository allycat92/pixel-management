#!/usr/bin/env python3
"""Summarize independently run browser traces. Excludes aborted harness runs."""
import sys,json,collections
from pathlib import Path
def rows(p):
 return [json.loads(x) for x in p.read_text().splitlines() if x] if p.exists() else []
def one(d):
 a=rows(d/'actions.jsonl')
 if not a:return
 checks=[r for r in a if not r['pass']]
 print(d, len(a),'actions', collections.Counter(r['input'] for r in a),
       'days',min(r['day'] for r in a),max(r['day'] for r in a),
       'tooltip',sum(r['actual']['tip'] is not None for r in a),
       'bad',len(checks),'errors',len(rows(d/'errors.jsonl')),
       'overflow',len(rows(d/'overflow.jsonl')))
 if checks:
  for x in checks:print(' ',x['day'],x['why'],'->',x['actual']['head'],x['actual']['tab'],x['actual']['pressed'],bool(x['actual']['tip']))
 sm=collections.Counter((r['target']['key'],r['target']['name'],r['target']['w'],r['target']['h']) for r in a if min(r['target']['w'],r['target']['h'])<40)
 if sm: print('  small:',sm.most_common(18))
 for r in rows(d/'days.jsonl')[-1:]:print('  last day',r['day'],'gold',r['gold'],'due',r['due'])
 print('  dispatches',len(rows(d/'dispatch.jsonl')))
if __name__=='__main__':
 for arg in sys.argv[1:]:
  p=Path(arg);one(p)
  for a in sorted(p.glob('*/actions.jsonl')):one(a.parent)
