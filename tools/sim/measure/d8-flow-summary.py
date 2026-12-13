"""Paired independent seed estimates, no refitting."""
from pathlib import Path
from collections import Counter
import json,statistics as S,sys
root=Path(sys.argv[1])
modes=('stock','fit')
def load(mode):
 r=[json.loads(l) for f in root.glob(f'flow-{mode}-*.jsonl') for l in f.open()]
 assert len(r)==len({x['seed'] for x in r})
 return {a['seed']:a for a in r}
def describe(a):
 f=[i for r in a.values() for i in r['fights']]
 rr=[v['r'] for v in a.values()]
 payouts=sum(x[5] for x in f);camp=[x for x in f if x[6]];final=[x for x in f if x[7]]
 return {'n':len(rr),'ends':dict(Counter(r['over'] for r in rr)),
  'day':[min(r['day'] for r in rr),S.median(r['day'] for r in rr),max(r['day'] for r in rr)] if rr else None,
  'fights':len(f),'bands':[[sum(x[4] for x in f if x[3]==i),sum(x[3]==i for x in f)] for i in range(5)],'fallback':sum(x[3] is None for x in f),
  'payouts':{'total':payouts,'campaign':[len(camp),sum(x[5] for x in camp)],'final':[len(final),sum(x[5] for x in final)]},
  'gold':{d:[len(p),round(S.mean(p),1),S.median(p)] if (p:=[r['dates'][str(d)]['gold'] for r in a.values() if str(d) in r['dates']]) else [0] for d in (60,90,120)}}
a,b=map(load,modes)
paired={}
for day in ('60','90','120'):
 p=[(a[i]['dates'][day]['gold'],b[i]['dates'][day]['gold']) for i in a.keys()&b.keys() if day in a[i]['dates'] and day in b[i]['dates']]
 paired[day]=[len(p),round(100*(sum(y for x,y in p)/sum(x for x,y in p)-1),2)] if p and sum(x for x,y in p) else [len(p),None]
print(json.dumps({'stock':describe(a),'fit':describe(b),'paired':paired},indent=1))
