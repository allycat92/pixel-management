"""Natural A0 in both resolution modes. Aggregate captain-specific openings and censoring."""
from collections import Counter
from pathlib import Path
from statistics import median
import json,sys

def load(dir,mode):
    rows=sorted((json.loads(l) for f in dir.glob(f'recruit-{mode}-*.jsonl') for l in f.open()),key=lambda r:r['seed'])
    assert [x['seed'] for x in rows]==list(range(9001,9049)),mode
    assert all(x['mode']==mode and x['arm']=='A0' for x in rows)
    return rows
def quant(vals):
    a=[x for x in vals if x is not None]
    return [len(a),min(a),median(a),max(a)] if a else [0,None,None,None]
def report(rows):
    tiers=rows[0]['tiers']; phases=rows[0]['phase']; keys=rows[0]['conditions']
    assert len(tiers)==24 and all((r['tiers'],r['phase'],r['conditions'])==(tiers,phases,keys) for r in rows)
    cap={}
    for k,tier in tiers.items():
        p=phases[k]; x=[r['caps'][k] for r in rows]
        j=[next((day for day,status in v['events'] if status=='joined'),None) for v in x]
        lost=Counter((v.get('why') or '(기록 없음)') for v in x if v['last']=='lost')
        last=Counter(v['last'] for v in x)
        conditions={c:{
            'lostUnmet':sum(any(y['key']==c for y in z['lostUnmet']) for z in x if z['last']=='lost'),
            'openUnmet':sum(any(y['key']==c for y in z['endUnmet']) for z in x if z['last']=='challenge'),
            'firstAfterOpen':quant(v['firstAfterOpen'][i] for v in x),
            'already':sum(v['atOpen'] is not None and v['atOpen'][i] for v in x),
        } for i,c in enumerate(keys[k])}
        cap[k]={'tier':tier,'phase':p,'joined':quant(j),'last':last,'lost':lost.most_common(3),
            'windowLoss':sum(v['windowLoss'] for v in x),'impossible':sum(v['impossible'] is not None for v in x),
            'open':quant(v['open'] for v in x),'deadline':quant(v['deadline'] for v in x),
            'endMinusDeadline':quant(r['endDay']-v['deadline'] for r,v in zip(rows,x) if v['deadline'] is not None),
            'otherOpen':sum(v['open'] is not None and v['open']!=r['open'].get(p) for r,v in zip(rows,x)),
            'foeSeen':sum(v['foeSeen'] for v in x),'foeReturned':sum(v['foeReturned'] for v in x),
            'conditions':conditions}
    return {'n':len(rows),'caps':cap,'ends':Counter(r['r']['over'] for r in rows),
            'endDays':quant(r['endDay'] for r in rows),'phases':{p:quant(r['open'].get(p) for r in rows) for p in sorted(set(phases.values()))},
            'tierSums':{n:sum(c['joined'][0] for c in cap.values() if c['tier']==n) for n in (1,2,3,4)}}
if __name__=='__main__':
    dir=Path(sys.argv[1])
    print(json.dumps({m:report(load(dir,m)) for m in ('battle','roll')},ensure_ascii=False,indent=1))
