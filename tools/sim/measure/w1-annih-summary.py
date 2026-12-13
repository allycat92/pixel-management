import json,sys,glob,statistics as st
from collections import Counter
for tag in sys.argv[1:]:
  d=[]
  for f in sorted(glob.glob(f'/tmp/meas/{tag}.*.json')): d+=json.load(open(f))
  ends=Counter((r['over'] or {}).get('key') if isinstance(r['over'],dict) else r['over'] for r in d)
  cal=[r['cal'][0] for r in d if r['cal']]
  sal=[r['day'] for r in d if r['over']=='salvation']
  an=[a for r in d for a in (r['annihs'] or [])]
  hegf=Counter(k for r in d for k in r['cornered'] if k in('crown','church'))
  print(f"{tag}: n={len(d)} ends={dict(ends)} cal n={len(cal)} med={st.median(cal) if cal else '-'} sal med={st.median(sal) if sal else '-'} | wars={len(an)} start med={st.median([a['day'] for a in an]) if an else '-'} ended={Counter(a['end'] for a in an)} len med={st.median([a.get('endDay')-a['day'] for a in an if a.get('endDay')]) if any(a.get('endDay') for a in an) else '-'} | heg cornered {dict(hegf)}")
