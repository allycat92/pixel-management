#!/usr/bin/env python3
"""D21b per-arm, paired-seed, wait, seal, and weekly economy summaries."""
from collections import Counter
import csv
import gzip
import io
import json
import math
from pathlib import Path
import random
import statistics
import sys

ARMS=('R0','R1','R2','R2old')
GROUPS=[(m,a) for m in ('battle','roll') for a in ARMS]+[('battle','R2tb')]
RANKS='CBAS'


def dig(r,*keys):
    for k in keys:
        if r is None:return None
        r=(r[k] if len(r)>k else None) if isinstance(r,list) else r.get(k)
    return r


def q(values,p):
    if not values:return None
    a=sorted(values); h=(len(a)-1)*p; i=math.floor(h)
    return a[i]+(h-i)*(a[math.ceil(h)]-a[i])


def stats(values):
    values=[v for v in values if v is not None]
    return (len(values),q(values,.5),q(values,.1),q(values,.9))


def ci(values):
    if not values:return (0,None,None,None)
    rng=random.Random(20261205)
    bs=[statistics.median(rng.choices(values,k=len(values))) for _ in range(2000)]
    return len(values),statistics.median(values),q(bs,.025),q(bs,.975)


def save(path,rows):
    with path.open('w',newline='',encoding='utf-8') as f:csv.writer(f).writerows(rows)


def gzip_rows(path,rows):
    with path.open('wb') as f,gzip.GzipFile(filename='',mode='wb',fileobj=f,mtime=0) as gz:
        with io.TextIOWrapper(gz,encoding='utf-8') as t:
            for r in rows:t.write(json.dumps(r,separators=(',',':'))+'\n')


def end_label(r):
    return r['over'] if r['over']=='bankrupt' else dig(r,'ending','key') or r['over'] or 'none'


def backstop_held(r):
    ready=dig(r,'world','ready')
    return bool(ready and ready[1]=='backstop' and any(
        x[3]=='rise' and x[0] in r['world']['held'] and x[1]==ready[0]
        for x in r['world']['breakLog']))


def first_hold(r):
    return min((x[0] for x in r['world']['held'].values()), default=None)


def freed(r):
    return min((x[1] for x in r['world']['breakLog'] if x[0] in r['world']['held']),default=None)


def rep_delay(r,k,kind):
    a=dig(r,'actualAt',k,kind); b=dig(r,'repAt',k,kind)
    return None if a is None or b is None else a-b


def main():
    src,out,base=map(Path,sys.argv[1:4])
    partial='--partial' in sys.argv[4:]
    out.mkdir(parents=True,exist_ok=True)
    groups={k:{} for k in GROUPS}
    for f in sorted(src.glob('*.jsonl')):
        for line in f.read_text().splitlines():
            r=json.loads(line); key=r['mode'],r['arm']
            assert r['seed'] not in groups[key]
            assert partial or r.get('version')==2
            assert sum(r['rep'].values())==sum(r['repNet'].values()),(key,r['seed'],'rep ledger')
            for k in RANKS:
                dd=rep_delay(r,k,0)
                assert dd is None or dd>=0,(key,r['seed'],k,dd)
            groups[key][r['seed']]=r
    for key,g in groups.items():
        assert partial or sorted(g)==list(range(1,17 if key[1]=='R2tb' else 49)),(key,len(g))
    fns={}
    for k in RANKS:
        fns[k+'_rep_day']=lambda r,k=k:dig(r,'repAt',k,0)
        fns[k+'_rep_amt']=lambda r,k=k:dig(r,'repAt',k,1)
        for i,f in enumerate(('day','rep','lv','masters')):
            fns[k+'_actual_'+f]=lambda r,k=k,i=i:dig(r,'actualAt',k,i)
        fns[k+'_wait_day']=lambda r,k=k:rep_delay(r,k,0)
        fns[k+'_wait_rep']=lambda r,k=k:rep_delay(r,k,1)
        fns[k+'_obs_wait_days']=lambda r,k=k:dig(r,'exam',k,'days') or 0
        for i in (0,1):
            fns[f'{k}_c{i+1}_fail']=lambda r,k=k,i=i:dig(r,'exam',k,'clauses',i,'failed') or 0
            fns[f'{k}_c{i+1}_last']=lambda r,k=k,i=i:dig(r,'exam',k,'clauses',i,'last',0)
    for m in ('battle','roll'):
        for new,old in (('R0','P0'),('R1','P1')):
            with gzip.open(base/f'{m}-{old}.jsonl.gz','rt') as f: old_rows={r['seed']:r for x in f if (r:=json.loads(x))}
            for i,r in groups[m,new].items():
                v=old_rows[i]
                if v['day']<=365 and v['over']:
                    assert r['botHash']==v['botHash'],(m,new,i,'D21 exact control')
    fns.update({
        'first_hold_day':first_hold,'held_n':lambda r:len(r['world']['held']),'hold_news_n':lambda r:len(r['world']['holdNews']),
        'seal_ready_day':lambda r:dig(r,'world','ready',0),'held_broken_day':freed,
        'hold_duration':lambda r:None if first_hold(r) is None or freed(r) is None else freed(r)-first_hold(r),
        'first_great_break':lambda r:dig(r,'world','breakLog',0,1),
        'first_rise':lambda r:r['calDay'] or None,'extinct_while_held':lambda r:len(r['world']['extinctions']),
        'deferred_during_hold':lambda r:len(r['world']['deferSeen']),
        'salvation_day':lambda r:dig(r,'snap','salvation','day'),
        'bankrupt_day':lambda r:r['day'] if r['over']=='bankrupt' else None,
        'min_gold':lambda r:r['minGold'],'end_gold':lambda r:r['gold'],'weekly_wage_total':lambda r:sum(w['w'] for w in r['weeks']),
        'wage_week_median':lambda r:q([w['w'] for w in r['weeks']],.5),
        'reserve_wage_pct':lambda r:100*sum(w['reserveWage'] for w in r['weeks'])/sum(w['w'] for w in r['weeks']) if sum(w['w'] for w in r['weeks']) else None,
        'A_days':lambda r:len(r['aDays']),
        'A_cap_max':lambda r:max((w[1] for w in r['aDays']),default=None),
        'A_board_max':lambda r:max((w[2] for w in r['aDays']),default=None),
        'A_week_wage':lambda r:q([w['w'] for w in r['weeks'] if w['rank']=='A'],.5),
        'A_week_net_mission':lambda r:q([w['netMission'] for w in r['weeks'] if w['rank']=='A'],.5),
        'A_week_gross_in':lambda r:q([w['grossIn'] for w in r['weeks'] if w['rank']=='A'],.5),
        'midRep_gross':lambda r:r['mid'],
        'midRep_pct':lambda r:100*r['mid']/r['repGross'] if r['repGross'] else None,
    })
    for k in ('ordinary_great','ordinary_success','campaign','boss','hero_story','captain_story','scourge','whisper_hunt','whisper_recruit','final','hero_chapter_bonus','minstrel_event','loss_fail','loss_disaster','other','captain_join_bonus'):
        fns['rep_src_'+k]=lambda r,k=k:r['rep'].get(k,0)
    for snap in ('actualA','actualS','salvation'):
        for i in range(5):
            for k in ('avg','min','n'):
                fns[f'{snap}_{i+1}_{k}']=lambda r,s=snap,i=i,k=k:dig(r,'snap',s,'units',i,k)
            fns[f'{snap}_{i+1}_master']=lambda r,s=snap,i=i:dig(r,'snap',s,'units',i,'examTier',2)
    sum_csv=[('mode','arm','field','n','median','p10','p90')]
    pair_csv=[('mode','contrast','field','n','paired_median','ci_lo','ci_hi')]
    old_csv=[('mode','seed','exact','R0_hash','R2old_hash')]
    wait_csv=[('mode','arm','seed','target_rank','nominal_day','nominal_rep','actual_day','actual_rep','observer_wait_days','clause_1_failed_days','clause_2_failed_days','clause1_last_failed_day','clause2_last_failed_day')]
    week_csv=[('mode','arm','seed','day','rank','crew_wage','external_upkeep','arrears','reserve_captains','reserve_wage','balance_before_pay','outflow','gross_positive_gold','net_mission_gold')]
    seals_csv=[('mode','arm','seed','end','end_day','first_hold','held_count','ready_day','ready_by','first_release','first_rise','first_great_break','central_notice_count','hold_log_lines','extinctions_during_hold','deferred_seen_during_hold','held_backstop_released')]
    dashboard={}
    for (m,a),group in groups.items():
        rows=[group[i] for i in sorted(group)]
        if not rows:continue
        ds={k:stats(fn(r) for r in rows) for k,fn in fns.items()}
        sum_csv.extend((m,a,k,*v) for k,v in ds.items())
        ends=Counter(end_label(r) for r in rows)
        salvation=[r['ending']['day'] for r in rows if end_label(r)=='salvation' and r['ending']]
        bins=Counter('≤175' if d<=175 else '176–200' if d<=200 else '201–240' if d<=240 else '241–300' if d<=300 else '>300' for d in salvation)
        readies=Counter(dig(r,'world','ready',1) or 'none' for r in rows)
        counts={k:sum(bool(r[k]) for r in rows) for k in ('t1','t2','t3','t3Mean','fiveMaster')}
        counts.update({'n':len(rows),'held':sum(bool(r['world']['held']) for r in rows),
            'holdMultiple':sum(len(r['world']['held'])>1 for r in rows),
            'anyExtinction':sum(bool(r['world']['extinctions']) for r in rows),'anyDeferred':sum(bool(r['world']['deferSeen']) for r in rows),
            'tb':sum(bool(dig(r,'world','tiebreak','f')) for r in rows),
            'notice_duplicates':sum(len(r['world']['holdNews'])>1 for r in rows),
            'heldBackstop':sum(backstop_held(r) for r in rows),
            'salvBackstop':sum(end_label(r)=='salvation' and dig(r,'world','ready',1)=='backstop' for r in rows)})
        dashboard[f'{m}/{a}']={'stats':ds,'end':ends,'bins':bins,'ready':readies,'counts':counts}
        for r in rows:
            seed=r['seed'];key=(m,a,seed)
            def d(k):return dig(r,'world','ready',k)
            seals_csv.append((*key,end_label(r),dig(r,'ending','day') or r['day'],first_hold(r),len(r['world']['held']),d(0),d(1),freed(r),r['calDay'],dig(r,'world','breakLog',0,1),len(r['world']['holdNews']),len(r['world']['holdLog']),len(r['world']['extinctions']),len(r['world']['deferSeen']),int(backstop_held(r))))
            for x in r['weeks']:
                week_csv.append((*key,*(x[k] for k in ('d','rank','w','u','b','reserve','reserveWage','balance','out','grossIn','netMission'))))
            for k in RANKS:
                wait_csv.append((*key,k,*(dig(r,'repAt',k,i) for i in (0,1)),*(dig(r,'actualAt',k,i) for i in (0,1)),
                 dig(r,'exam',k,'days') or 0,*(dig(r,'exam',k,'clauses',i,'failed') or 0 for i in (0,1)),*(dig(r,'exam',k,'clauses',i,'last',0) for i in (0,1))))
        if not partial:
            if a=="R2":
                for i in range(0,len(rows),16):
                    part=rows[i:i+16]
                    gzip_rows(out/f"{m}-{a}-{part[0]['seed']:02d}-{part[-1]['seed']:02d}.jsonl.gz",part)
            else:gzip_rows(out/f"{m}-{a}.jsonl.gz",rows)
    pairs={}
    for m in ('battle','roll'):
        for left,right in (('R1','R2'),('R0','R2'),('R2','R2tb')):
            if (m,right) not in groups:continue
            a,b=groups[m,left],groups[m,right]; label=f'{right}−{left}'
            fields={}
            for k,fn in fns.items():
                diffs=[v-u for i in sorted(a.keys() & b.keys()) if (u:=fn(a[i])) is not None and (v:=fn(b[i])) is not None]
                fields[k]=ci(diffs);pair_csv.append((m,label,k,*fields[k]))
            pairs[f'{m}/{label}']=fields
        a,b=groups[m,'R0'],groups[m,'R2old']
        for seed in sorted(a.keys() & b.keys()):
            h,j=a[seed]['botHash'],b[seed]['botHash']
            old_csv.append((m,seed,int(h==j),h,j))
    for name,data in [('summary',sum_csv),('paired',pair_csv),('old-replay',old_csv),('rank-waits',wait_csv),('weeks',week_csv),('seals',seals_csv)]:
        save(out/(name+'.csv'),data)
    (out/'dashboard.json').write_text(json.dumps({'groups':dashboard,'paired':pairs},ensure_ascii=False,indent=1),encoding='utf-8')


if __name__=='__main__': main()
