#!/usr/bin/env python3
"""D26 summary, 2,000 paired campaign bootstrap resamples; stdlib only."""
import argparse
from collections import Counter, defaultdict
from pathlib import Path
import json, random, statistics as st
ARMS='P5 P6 P8 P8x45 P8x55 P8x60 P8ramp P8d14 P8d28 P8rep1'.split()
MODES=[('battle',1),('roll',1),('roll',2)]
RANKS='BAS'
DATES=[30,60,100,150,200,250,300]
LEVELS=[5,10,15,20,25,30,34,35,36,40,45,50]
REPS='contract hero_story captain_story captain_join event final loss'.split()

def quant(xs,q):
    x=sorted(xs)
    if not x:return None
    i=q*(len(x)-1); a=int(i)
    return x[a]+(i-a)*(x[min(a+1,len(x)-1)]-x[a])

def spread(xs):
    x=[n for n in xs if n is not None]
    return dict(n=len(x),p10=quant(x,.1),median=quant(x,.5),p90=quant(x,.9),lo=min(x,default=None),hi=max(x,default=None))

def md(o, bands=False):
    if o['n']==0:return '—'
    f=lambda x:f'{x:.1f}'.removesuffix('.0')
    return f(o['median'])+(f" [{f(o['p10'])}–{f(o['p90'])}]" if bands else '')

def gap(r,rule):
    days={k:d for d,k,*_ in r['ups']}
    return [[a,b,days[b]-days[a],next(y for y in r['ups'] if y[1]==b)]
        for a,b in [('C','B'),('B','A'),('A','S')] if a in days and b in days and days[b]-days[a]<rule]

def day(r,k):
    if k=='salvation':return r['end'][1] if r['end'][0]=='salvation' else None
    if k=='stay':return r['rank']['S']-r['rank']['A'] if 'A' in r['rank'] and 'S' in r['rank'] else None
    if k=='waitA':return r['rank']['A']-r['rep']['A'] if 'A' in r['rank'] and 'A' in r['rep'] else None
    if k.startswith('level'): return r['lv'].get(k[5:])

def paired(a,b,key):
    a={r['seed']:day(r,key) for r in a};b={r['seed']:day(r,key) for r in b}
    d=[a[i]-b[i] for i in sorted(a.keys()&b.keys()) if a[i] is not None and b[i] is not None]
    if not d:return dict(n=0,median=None,mean=None,ci95=None)
    rng=random.Random(26)
    draws=[st.median(rng.choices(d,k=len(d))) for _ in range(2000)]
    return dict(n=len(d),median=st.median(d),mean=st.mean(d),ci95=[quant(draws,.025),quant(draws,.975)])

def describe(rows):
    by_end=dict(Counter(r['end'][0] for r in rows))
    sal=[r['end'][1] for r in rows if r['end'][0]=='salvation']
    def waits(k):return [r['rank'][k]-r['rep'][k] for r in rows if k in r['rank'] and k in r['rep']]
    own=[[r['seed'],gap(r,r['boot']['dwell'])] for r in rows if r['boot']['dwell'] and gap(r,r['boot']['dwell'])]
    unfinished=[dict(seed=r['seed'],situation=r['seal'],day=r['end'][1]) for r in rows if r['end'][0]=='none']
    return dict(n=len(rows),end=by_end,salvation=spread(sal),within={t:sum(x<=t for x in sal) for t in [250,275,300,325,350]},unfinished=unfinished,
       bankrupt=[(r['seed'],r['end'][1]) for r in rows if r['end'][0]=='bankrupt'],gold=spread([r['gold'][0] for r in rows]),
       rank={k:spread([r['rank'].get(k) for r in rows]) for k in RANKS}, rep={k:spread([r['rep'].get(k) for r in rows]) for k in RANKS},
       wait={k:spread(waits(k)) for k in RANKS},stay=spread([day(r,'stay') for r in rows]),
       gap20=[[r['seed'],gap(r,20)] for r in rows if gap(r,20)],gap_own=own,
       master=spread([r['master'][0][0] if r['master'] else None for r in rows]),
       lv={n:spread([r['lv'].get(str(n)) for r in rows]) for n in DATES},
       tempo={n:spread([v for r in rows for v in r['tempo'].get(str(n),[])]) for n in LEVELS},
       repAmount={k:spread([r['repSum'].get(k,0) for r in rows]) for k in REPS},
       repTotals={k:sum(r['repSum'].get(k,0) for r in rows) for k in REPS},
       repRawTotals={k:sum(r['unscaled'].get(k,0) for r in rows) for k in REPS})

def main():
    p=argparse.ArgumentParser()
    p.add_argument('dir',type=Path)
    p.add_argument('--partial',action='store_true')
    p.add_argument('--json',type=Path)
    args=p.parse_args()
    groups={}
    for mode,w in MODES:
        group={}
        for a in ARMS:
            rows=[]
            for path in args.dir.glob(f'{mode}-w{w}-{a}-*.jsonl'):
                rows.extend(json.loads(l) for l in path.read_text().splitlines() if l)
            rows.sort(key=lambda r:r['seed'])
            if not args.partial:assert [r['seed'] for r in rows]==list(range(1,49)),(mode,w,a,len(rows))
            assert len({r['seed'] for r in rows})==len(rows)
            group[a]=rows
        groups[f'{mode}-w{w}']=group
    full={}
    for label,group in groups.items():
        metrics={k:describe(v) for k,v in group.items()}
        contrasts=[('P8','P5'),('P8','P6')]+[(a,'P8') for a in ARMS[3:]]
        comparisons={f'{a}−{b}':{key:paired(group[a],group[b],key) for key in ['salvation','waitA','stay','level150','level200','level250']} for a,b in contrasts}
        full[label]={'arms':metrics,'paired':comparisons}
        print(f'\n### {label}')
        print('| 팔 | 구원 n/N | 구원 중앙 [p10–p90] | ≤250/275/300/325/350 | 미종료·파산·기타 | <20일 / 자체 dwell | A 대기·체류 | 최하 금화 / 첫 최상급 |')
        print('|---|---:|---:|---|---|---|---|---|')
        for a,m in metrics.items():
            oth={k:n for k,n in m['end'].items() if k not in ('salvation','bankrupt','none')}
            cut='/'.join(str(n) for n in m['within'].values())
            close=f"{len(m['gap20'])} / {len(m['gap_own']) if a.startswith('P8') else '—'}"
            print(f"| {a} | {m['salvation']['n']}/{m['n']} | {md(m['salvation'],True)} | {cut} | {m['end'].get('none',0)}·{m['end'].get('bankrupt',0)}·{oth or 0} | {close} | {md(m['wait']['A'])}·{md(m['stay'])} | {md(m['gold'])} / {md(m['master'])} |")
        if label!='battle-w1':continue
        print('\n| 팔 | 명성 B / A / S | 실제 B / A / S | 대기 B / A / S |')
        print('|---|---|---|---|')
        for a,m in metrics.items():
            cells=[' / '.join(md(m[k][rank],True) for rank in RANKS) for k in ['rep','rank','wait']]
            print(f"| {a} | {' | '.join(cells)} |")
        print('\n| 팔 | 주력 Lv D30 / 60 / 100 / 150 / 200 / 250 / 300 |')
        print('|---|---|')
        for a,m in metrics.items():print(f"| {a} | {' / '.join(md(m['lv'][d]) for d in DATES)} |")
        print('\n| 팔 | Lv5 / 10 / 15 / 20 / 25 / 30 / 34 / 35 / 36 / 40 / 45 / 50 → 다음 Lv (일) |')
        print('|---|---|')
        for a,m in metrics.items():print(f"| {a} | {' / '.join(md(m['tempo'][n]) for n in LEVELS)} |")
        print('\n| 팔 | 명성 합: 의뢰 / 영웅 이야기 / 대장 이야기 / 대장 합류 / 사건 / 최종전 / 손실 |')
        print('|---|---|')
        for a,m in metrics.items():print(f"| {a} | {' / '.join(str(m['repTotals'][k]) for k in REPS)} |")
        print('\n| 짝 | 구원 일수 차 중앙 [95% CI] | 공통 구원 수 |')
        print('|---|---|---:|')
        for a,m in comparisons.items():
            x=m['salvation'];value='—' if not x['n'] else f"{x['median']:+g} [{x['ci95'][0]:+g}, {x['ci95'][1]:+g}]"
            print(f"| {a} | {value} | {x['n']} |")
    if args.json:args.json.write_text(json.dumps(full,ensure_ascii=False,separators=(',',':'))+'\n')

if __name__=='__main__':main()
