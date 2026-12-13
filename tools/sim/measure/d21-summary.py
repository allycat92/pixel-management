#!/usr/bin/env python3
"""D21: distributions, paired estimates, and first-target censor-aware counts."""
import csv
import gzip
import io
import json
import math
from pathlib import Path
import random
import statistics
import sys

ARMS=('P0','P1','P1k25','P1old')
GROUPS=[(m,a) for m in ('battle','roll') for a in ARMS]+[('battle','P1past')]
LEVELS=(20,30,40,50,60)


def deep(r,*path):
    for k in path:
        if r is None:
            return None
        r=(r[k] if k<len(r) else None) if isinstance(r,list) else r.get(k)
    return r


def q(xs,p):
    if not xs: return None
    a=sorted(xs); i=(len(a)-1)*p; j=math.floor(i)
    return a[j]+(i-j)*(a[math.ceil(i)]-a[j])


def ci(xs):
    if not xs: return None,None,None
    rnd=random.Random(20261205)
    draws=[statistics.median(rnd.choices(xs,k=len(xs))) for _ in range(2500)]
    return statistics.median(xs),q(draws,.025),q(draws,.975)


def xp(r,i):
    return sum(v[i] for v in r['xp'].values())


def write_csv(p,rows):
    with p.open('w',newline='',encoding='utf-8') as f: csv.writer(f).writerows(rows)


def pack(p,rows):
    with p.open('wb') as f,gzip.GzipFile(filename='',mode='wb',fileobj=f,mtime=0) as gz:
        with io.TextIOWrapper(gz,encoding='utf-8') as w:
            for r in rows: w.write(json.dumps(r,separators=(',',':'))+'\n')


def main():
    source,out,baseline=map(Path,sys.argv[1:4])
    partial='--partial' in sys.argv[4:]
    out.mkdir(parents=True,exist_ok=True)
    groups={k:{} for k in GROUPS}
    for f in sorted(source.glob('*.jsonl')):
        for l in f.read_text().splitlines():
            r=json.loads(l); group=groups[r['mode'],r['arm']]
            assert r['seed'] not in group
            group[r['seed']]=r
    for (m,a),g in groups.items():
        assert partial or sorted(g)==list(range(1,17 if a=='P1past' else 49)), (m,a,len(g))
    # Same D20 control path across patch, apart from new measurement-only fields.
    for m in ('battle','roll'):
        with gzip.open(baseline/f'{m}-K0.jsonl.gz','rt') as f:
            old={r['seed']:r for row in f if (r:=json.loads(row))['seed']<=48}
        for seed,r in groups[m,'P0'].items():
            s=old[seed]
            for k in ('day','over','rank','rankAt','ending','calDay','minGold','gold','pay','bed','fac','goldAt','rep','repNet','completed','failed','fallen','wins','byDay'):
                assert r[k]==s[k],(m,seed,k,r[k],s[k])
            for k,v in s['snap'].items():
                assert {x:y for x,y in r['snap'][k].items() if x not in ('par','bank')}==v, (m,seed,k)
            assert {x:v[:7] for x,v in r['xp'].items()}==s['xp'], (m,seed,'xp')
    for seed,r in groups['battle','P1past'].items():
        s=groups['battle','P1'].get(seed)
        if s:
            assert r['snap'].get('salvation')==s['snap'].get('salvation'),('past checkpoints',seed)
    stats=[('mode','arm','field','n','median','p10','p90')]
    pairs=[('mode','contrast','field','n','delta_median','ci95_lo','ci95_hi')]
    counts=[('mode','arm','n','salvation','bankrupt','t1_at_A','strict50_at_salvation','three_full_master_at_salvation','five_full_master_at_salvation','soft50_at_salvation')]
    checks=[('mode','seed','old_profile_exact_bot_output','P0_hash','P1old_hash','P0_A','P1old_A','P0_salvation','P1old_salvation','P0_end_gold','P1old_end_gold')]
    wages=[('mode','arm','seed','day','merc_wage','external_upkeep','arrears','settlement_outflow')]
    recruitment=[('mode','arm','seed','kind','day','member_id','level','par','floor_at_hire','cap_at_hire','tier','rank')]
    milestones=[('mode','arm','seed','last_day','salvation','t1_at_A','first_main4_master_level20','first_main_after_A','first_A_exam_proxy','first_five_full_master','first_strict50','first_mean50_min45')]
    fns={}
    for rank in 'CBAS':
        for i,what in enumerate(('day','rep','main_lv','main_master')):
            fns[f'{rank}_{what}']=lambda r,k=rank,i=i:deep(r,'rankAt',k,i)
    fns.update({'calamity_day':lambda r:r['calDay'] or None,'salvation_day':lambda r:deep(r,'snap','salvation','day'),
        'min_gold':lambda r:r['minGold'],'last_gold':lambda r:r['gold'],
        'wages_paid_total':lambda r:sum(x[1] for x in r['pay']),
        'wages_levy_per_week':lambda r:q([x[1] for x in r['pay']],.5),
        'settlement_outflow':lambda r:sum(x[4] for x in r['pay']),
        'promotion_adv_gold':lambda r:r['promoSpend']['adv'],'promotion_master_gold':lambda r:r['promoSpend']['master'],
        'xp_gross':lambda r:xp(r,3),'xp_lost':lambda r:xp(r,4),'xp_lost_pct':lambda r:100*xp(r,4)/max(xp(r,3),1),
        'xp_banked_in':lambda r:xp(r,7),'xp_released':lambda r:xp(r,8),'xp_spent':lambda r:xp(r,9),
        'xp_bank_peak':lambda r:r['peakBank'],'xp_bank_last':lambda r:r['snap']['last']['bank'],
        'xp_bank_salvation':lambda r:deep(r,'snap','salvation','bank')})
    for tag in ('main','mainAfterA','aGateProxy','master5','strict50','plan50'):
        fns[f'target_{tag}']=lambda r,k=tag:deep(r,'targets',k,0)
        fns[f'target_{tag}_days_after_salvation']=lambda r,k=tag:(
            None if (x:=deep(r,'targets',k,0)) is None or (y:=deep(r,'snap','salvation','day')) is None else x-y)
    for L in LEVELS:
        for k in ('levelAny','levelFirst','levelCaptain'):
            fns[f'first_{L}_{k}']=lambda r,l=str(L),k=k:deep(r,k,l,0)
    for stamp in ('A','S','salvation'):
        for j in range(5):
            for k in ('avg','lead','n'):
                fns[f'{stamp}_party{j+1}_{k}']=lambda r,s=stamp,j=j,k=k:deep(r,'snap',s,'units',j,k)
            fns[f'{stamp}_party{j+1}_master']=lambda r,s=stamp,j=j:deep(r,'snap',s,'units',j,'tier',2)
    def three_at_salvation(r):
        return sum(u['tier'][2]==4 for u in deep(r,'snap','salvation','units') or [])
    def soft_end(r):
        u=deep(r,'snap','salvation','units') or []
        return len(u)==5 and all(x['tier'][2]==4 for x in u) and all(x['avg']>=45 for x in u) and sum(x['avg'] for x in u)>=250
    summary={}
    for (m,a),g in groups.items():
        if not g:continue
        rs=[g[i] for i in sorted(g)]
        out_rows={}
        for k,fn in fns.items():
            xs=[v for r in rs if (v:=fn(r)) is not None]
            out_rows[k]={'n':len(xs),'median':q(xs,.5),'p10':q(xs,.1),'p90':q(xs,.9)}
            stats.append((m,a,k,len(xs),q(xs,.5),q(xs,.1),q(xs,.9)))
        cc=(len(rs),sum(bool(deep(r,'snap','salvation')) for r in rs),sum(r['over']=='bankrupt' for r in rs),
            sum(r['t1'] for r in rs),sum(r['t3'] and bool(deep(r,'snap','salvation')) for r in rs),
            sum(three_at_salvation(r)>=3 for r in rs),sum(three_at_salvation(r)==5 for r in rs),sum(soft_end(r) for r in rs))
        counts.append((m,a,*cc)); summary[f'{m}/{a}']={'stats':out_rows,'counts':dict(zip(counts[0][2:],cc)),'recruits':{}}
        for typ in ('vet','elite','ext'):
            recs=[e for r in rs for e in r['recruits'][typ] if e[-1] in ('A','S')]
            summary[f'{m}/{a}']['recruits'][typ]={'n':len(recs),'level':q([e[2] for e in recs],.5),
                'par':q([e[3] for e in recs],.5),'delta':q([e[2]-e[3] for e in recs],.5),
                'below_floor':sum(e[2]<e[4] for e in recs),'max_level':max((e[2] for e in recs),default=None)}
        for r in rs:
            seed=r['seed'];args=(m,a,seed)
            wages.extend((*args,*xs) for xs in r['pay'])
            for k,vals in r['recruits'].items(): recruitment.extend((*args,k,*e) for e in vals)
            milestones.append((*args,r['day'],deep(r,'snap','salvation','day'),int(r['t1']),*(deep(r,'targets',tag,0) for tag in ('main','mainAfterA','aGateProxy','master5','strict50','plan50'))))
        if not partial: pack(out/f'{m}-{a}.jsonl.gz',rs)
    pair_summary={}
    for m in ('battle','roll'):
        for left,right in (('P0','P1'),('P1','P1k25')):
            left_rows,right_rows=groups[m,left],groups[m,right]
            keys=sorted(left_rows.keys() & right_rows.keys())
            contrast=right+'−'+left
            pair_summary[f'{m}/{contrast}']={}
            for k,fn in fns.items():
                delta=[vr-vl for seed in keys if (vr:=fn(right_rows[seed])) is not None and (vl:=fn(left_rows[seed])) is not None]
                stat=(len(delta),*ci(delta));pairs.append((m,contrast,k,*stat));pair_summary[f'{m}/{contrast}'][k]=stat
        for seed in sorted(groups[m,'P0'].keys() & groups[m,'P1old'].keys()):
            l,r=groups[m,'P0'][seed],groups[m,'P1old'][seed]
            checks.append((m,seed,int(l['botHash']==r['botHash']),l['botHash'],r['botHash'],deep(l,'rankAt','A',0),deep(r,'rankAt','A',0),deep(l,'snap','salvation','day'),deep(r,'snap','salvation','day'),l['gold'],r['gold']))
    for name,rows in [('summary',stats),('paired',pairs),('counts',counts),('old-profile',checks),('wages',wages),('recruits',recruitment),('milestones',milestones)]:
        write_csv(out/(name+'.csv'),rows)
    (out/'dashboard.json').write_text(json.dumps({'groups':summary,'paired':pair_summary},ensure_ascii=False,indent=1),encoding='utf-8')


if __name__=='__main__': main()
