"""Summarize D2 default cohorts, roll one-factor variants, early board, and kit trials."""
from pathlib import Path
from collections import Counter
import json,statistics as st,sys,re
P=Path(sys.argv[1])
def lines(glob):return [json.loads(l) for p in P.glob(glob) for l in p.read_text().splitlines()]
def med(a):return st.median(a) if a else None
def q(a):
 if not a:return [0,None,None,None]
 if len(a)==1:return [1,a[0],a[0],a[0]]
 x=st.quantiles(a,n=4,method='inclusive');return len(a),x[1],x[0],x[2]
def report(a):
 r=[x['r'] for x in a];f=[t for x in a for t in x['fights']]
 d={}
 for k in sorted({t[2] for t in f}):
  p=[t for t in f if t[2]==k]
  d[k]=[sum(x[3] for x in p),len(p),sum(x[12] is True for x in p),sum(x[12] is not None for x in p)]
 lm={}
 for k,subset in {'foe':lambda t:t[10]>0,'ally':lambda t:t[11]>0,'boss_foe':lambda t:t[2]=='boss'and t[10]>0,'final_foe':lambda t:t[2]=='final'and t[10]>0}.items():
  p=[t for t in f if subset(t)];lm[k]=[sum(x[3] for x in p),len(p),sum(x[12] is True for x in p),sum(x[12] is not None for x in p)]
 aid={k:[sum(x['aid'].get(k,[0]*4)[i] for x in a) for i in range(4)] for k in ('1-30','31-90','91-180','181+')}
 ep={int(k):q([x['dates'][k]['gold'] for x in a if k in x['dates']]) for k in ('30','60','90','120','180','365')}
 wu={int(k):q([x['dates'][k]['wage'] for x in a if k in x['dates']]) for k in ('30','60','90','120','180','365')}
 return dict(n=len(a),end=Counter(x['over'] or 'still open' for x in r),
     salvation=q([x['w2']['ending']['day'] for x in r if x['w2']['ending'] and x['w2']['ending']['key']=='salvation']),
     rank={k:q([x['rankAt'][k] for x in r if k in x['rankAt']]) for k in 'FEDCBAS'},
     gold=ep,weekly=wu,lastGold=q([x['gold'] for x in r]),lastWage=q([x['wage'] for x in r]),bottomGold=q([x['minGold'] for x in r]),
     forecasts=[[sum(t[3] for t in f if t[4]==i),sum(t[4]==i for t in f)] for i in range(5)],
     defaultKinds=d,lm=lm, aid=aid,injs=sum(x['r']['battle']['injured'] if 'battle' in x['r'] else x.get('injuries',{}).get('wounds',0) for x in a),
     faces=sum(x['r']['battle']['memberBattles'] if 'battle' in x['r'] else x.get('injuries',{}).get('faces',0) for x in a),
     injdays=sum(x['r']['battle']['injDays'] if 'battle' in x['r'] else x.get('injuries',{}).get('days',0) for x in a), dead=sum(x['fallen'] for x in r),
     losses=sum(not t[3] for t in f), wins=sum(t[3] for t in f), day=q([x['day'] for x in r]), seconds=q([t[15] for t in f if t[15] is not None]),
     party=q([x['avgCompanySize'] for x in r]), ownSent=sum(x['dh'] for x in a)/max(1,sum(x['dn'] for x in a)),
     extSent=sum(x['eh'] for x in a)/max(1,sum(x['en'] for x in a)),
     totalSent=sum(x['heads'] for x in a)/max(1,sum(x['dispatched'] for x in a)), disps=sum(x['dispatched'] for x in a),
     earlyP5=q([t[16] for t in f if t[0]<=31 and t[2] not in ('final','boss')]),
     extN=sum(x['en'] for x in a), avgChance=q([x['avgChance'] for x in r]))
def get(v,m):return sorted(lines(f'{v}-{m}-*.jsonl'),key=lambda q:q['seed'])
d={f'{v}-{m}':get(v,m) for v in ('b0','p1') for m in ('roll','battle')}
assert all([r['seed'] for r in a]==list(range(1,49)) for a in d.values()),{k:len(a) for k,a in d.items()}
s={k:report(a) for k,a in d.items()}
for m in ('roll','battle'):
 left,right=d[f'b0-{m}'],d[f'p1-{m}']
 vals={}
 for k in ['30','60','90','120','180','365']:
  z=[(a['dates'][k]['gold'],b['dates'][k]['gold'],a['dates'][k]['wage'],b['dates'][k]['wage']) for a,b in zip(left,right) if k in a['dates'] and k in b['dates']]
  vals[k]={'n':len(z),'b0':med([a for a,b,c,d in z]),'p1':med([b for a,b,c,d in z]),'pct':q([(b-a)/a*100 for a,b,c,d in z if a>0]),'wagePct':q([(d-c)/c*100 for a,b,c,d in z if c>0])}
 s[f'paired-{m}']=vals
 s[f'pairedRanks-{m}']={k: q([(b['r']['rankAt'][k]-a['r']['rankAt'][k])/a['r']['rankAt'][k]*100 for a,b in zip(left,right) if k in a['r']['rankAt'] and k in b['r']['rankAt']]) for k in 'FEDCBAS'}
 s[f'pairedCounts-{m}']={k:q([b['r'][k]-a['r'][k] for a,b in zip(left,right)]) for k in ('completed','failed','fallen')}
s['rollMatched']={v:report(d[v+'-roll'][:24]) for v in ('b0','p1')}
for v in ['aide','squad','ext','body']:
 a=lines(f'roll-variant-{v}.jsonl');assert len(a)==24,(v,len(a))
 s['rollMatched'][v]=report(a)
s['economy']={}
for m in ('roll','battle'):
 a=sorted(lines(f'economy-{m}-*.jsonl'),key=lambda q:q['seed'])
 if len(a)==24:
  s['economy'][m]={'baseline':report(d['b0-'+m][:24]),'control':report(d['p1-'+m][:24]),'candidate':report(a)}
s['early']={}
for v in ('b0','p1'):
 a=lines(f'early-{v}-*.jsonl');assert len(a)==48,(v,len(a))
 s['early'][v]={k:sum(x[k] for x in a) for k in a[0] if k not in ('seed','startHeads')}
 s['early'][v]['startHeads']=sorted(set(x['startHeads'] for x in a))
(P/'cohort-summary.json').write_text(json.dumps(s,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(s,ensure_ascii=False))
