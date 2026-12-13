#!/usr/bin/env python3
"""Summarize per-seed JSONL as tidy CSV and render the D20 Markdown tables.
Usage: python3 d20-summary.py <shard-dir> <out-dir> [--partial]
"""
from collections import Counter, defaultdict
from pathlib import Path
from statistics import median
import argparse, csv, json, math, random

p=argparse.ArgumentParser()
p.add_argument('source',type=Path)
p.add_argument('output',type=Path)
p.add_argument('--partial',action='store_true')
arg=p.parse_args(); arg.output.mkdir(parents=True,exist_ok=True)
groups=defaultdict(list)
for f in sorted(arg.source.glob('*.jsonl')):
    for line in f.read_text().splitlines():
        r=json.loads(line)
        groups[(('past' if r['past'] else r['mode']),r['arm'])].append(r)
expected={(m,a):n for m,n in [('battle',48),('roll',96)] for a in ['K0','K1','K2']}|{('past','K0'):16,('battle','K2a'):16}
for key,rows in groups.items():
    rows.sort(key=lambda r:r['seed'])
    assert len({r['seed'] for r in rows})==len(rows),key
    assert not any(sum(r['rep'].values()) != sum(r['repNet'].values()) for r in rows), key
if not arg.partial:
    for key,n in expected.items(): assert len(groups[key])==n,(key,len(groups[key]),n)

def deep(x,*path):
    for k in path:
        if x is None: return None
        if isinstance(x,list): x=x[k] if k<len(x) else None
        else: x=x.get(k)
    return x

def q(xs,p):
    a=sorted(xs)
    if not a:return None
    i=(len(a)-1)*p; j=math.floor(i)
    return a[j]+(i-j)*(a[min(j+1,len(a)-1)]-a[j])

def fmt(x):
    return '—' if x is None else f'{x:,.1f}'.removesuffix('.0')

csv_rows=[]
def stats(key,name,values):
    a=[x for x in values if x is not None]
    vals=[q(a,x) for x in (.5,.1,.9)]
    csv_rows.append([*key,name,len(a),*vals])
    return ('—' if not a else f'{fmt(vals[0])} [{fmt(vals[1])}–{fmt(vals[2])}]')

def ns(key,rs,name,*path):return stats(key,name,[deep(r,*path) for r in rs])
def rate(n,d):return 100*n/d if d else None
def share(r):return rate(r['mid'],r['repGross'])
def income_top(rs):
    c=Counter()
    for r in rs:c.update({k:x for k,x in r['rep'].items() if x>0})
    return ' · '.join(f'{k} {fmt(rate(v,sum(c.values())))}%' for k,v in c.most_common(3)) or '—'
def xp_tot(r,src=None,i=3,bin=None):
    return sum(x[i] for k,x in r['xp'].items() if (not src or k.startswith(src+'/')) and (not bin or k.endswith('/'+bin)))
def xp_share(rs):return '/'.join(fmt(rate(sum(xp_tot(r,k) for r in rs),sum(xp_tot(r) for r in rs))) for k in ('mission','training','event'))
def er(r):return 'bankrupt' if r['over']=='bankrupt' else deep(r,'ending','key') or r['over'] or 'none'
def summary_table():
    t=['| 모드/팔 (n) | C/B/A/S 일 | 구원 날 (판 수) | A 주력 Lv/최상급(T1) | 엔딩 파티 1–5 평균 Lv/최상급 (T3) | 명성 상위 3 출처(합산 비중) / 중반 덤(판별 %) | XP 출처 임무/훈련/사건(합산 %) / 버림(판별 %) | 최저 금고 / 파산 |','|---|---|---|---|---|---|---|---|']
    for key in expected:
        rs=groups[key]
        if not rs:continue
        levels=' · '.join(ns(key,rs,'end unit '+str(i+1)+' avg','snap','ending','units',i,'avg')+' / '+ns(key,rs,'end unit '+str(i+1)+' master','snap','ending','units',i,'tier',2) for i in range(5))
        end=stats(key,'salvation D',[deep(r,'ending','day') for r in rs if er(r)=='salvation'])
        days=' / '.join(ns(key,rs,x+' D','rankAt',x,0) for x in ('C','B','A','S'))
        aLv=ns(key,rs,'A lead squad avg','rankAt','A',2); aM=ns(key,rs,'A lead squad master','rankAt','A',3)
        lost=stats(key,'XP capped loss percent',[rate(xp_tot(r,i=4),xp_tot(r)) for r in rs])
        boost=stats(key,'mission rep mid percent',[share(r) for r in rs])
        g=ns(key,rs,'minimum gold','minGold')
        t.append(f"| {' '.join(key)} ({len(rs)}) | {days} | {end} ({sum(er(r)=='salvation' for r in rs)}) | {aLv} / {aM} ({sum(r['t1'] for r in rs)}) | {levels} ({sum(r['t3'] for r in rs)}) | {income_top(rs)} / {boost} | {xp_share(rs)} / {lost} | {g} / {sum(r['over']=='bankrupt' for r in rs)} |")
    return '\n'.join(t)

def series(title,fields):
    rows=['\n### '+title,'','| 모드/팔 | '+' | '.join(k for k,_ in fields)+' |','|---|'+'---|'*len(fields)]
    for key in expected:
        rs=groups[key]
        if rs:
            cells=[stats(key,k,[fn(r) for r in rs]) for k,fn in fields]
            rows.append('| '+' '.join(key)+' | '+' | '.join(cells)+' |')
    return '\n'.join(rows)

parts=[summary_table()]
parts.append(series('A1. 등급 진입 날 명성과 주력 평균 레벨',[(f'{rank} 명성',lambda r,k=rank:deep(r,'rankAt',k,1)) for rank in 'CBAS']+[(f'{rank} Lv',lambda r,k=rank:deep(r,'rankAt',k,2)) for rank in 'CBAS']))
parts.append(series('A1. 절대 명성, 10일 단위',[ (f'D{d} 명성',lambda r,d=d:deep(r,'byDay',str(d))) for d in range(10,191,10)]))
parts.append(series('A1. D200~360 절대 명성 (생존 표본)',[(f'D{d} 명성',lambda r,d=d:deep(r,'byDay',str(d))) for d in range(200,361,10)]))
parts.append(series('A1. 명성 출처의 판별 합계',[(k,lambda r,k=k:r['rep'].get(k,0)) for k in ('ordinary_great','ordinary_success','campaign','boss','hero_story','captain_story','scourge','whisper_hunt','whisper_recruit','final','hero_chapter_bonus','minstrel_event','loss_fail','loss_disaster','other','captain_join_bonus')]+[('중반 덤 명성', lambda r:r['mid'])]))
parts.append(series('A2. 재앙·결전',[
 ('첫 재앙 D',lambda r:deep(r,'calamities',0,'day')),('결전 시도',lambda r:r['finalTries']),
 ('실패',lambda r:r['failed']),('전사',lambda r:r['fallen'])]))
parts.append('\n'.join(['','| 모드/팔 | 엔딩 종류 | 첫 재앙 경로 |','|---|---|---|']+[
 f"| {' '.join(key)} | "+', '.join(f'{k} {n}' for k,n in sorted(Counter(er(r) for r in rs).items()))+" | "+', '.join(f'{k} {n}' for k,n in sorted(Counter('없음' if not r['calamities'] else '반란' if r['calamities'][0].get('rebel') else r['calamities'][0].get('route','other')+' ('+str(r['calamities'][0].get('by','기타'))+')' for r in rs).items()))+" |" for key in expected if (rs:=groups[key])]))
parts.append(series('A3. 엔딩 날 최상급 및 재앙 발동 때 길드 수준',[(f'파티{i+1} 최상급',lambda r,i=i:deep(r,'snap','ending','units',i,'tier',2)) for i in range(5)]+[
 ('재앙 때 파티1 Lv',lambda r:deep(r,'snap','calamity','units',0,'avg')),('엔딩 전체 최상급',lambda r:deep(r,'snap','ending','all',2)),('엔딩 전체 상급',lambda r:deep(r,'snap','ending','all',1)),('엔딩 상한 정체',lambda r:deep(r,'snap','ending','capped')),('엔딩 예비 Lv',lambda r:deep(r,'snap','ending','reserve','avg'))]))
for stamp in ['A','S','calamity','ending','d60','d90','d120','d150','d180']:
    for i in range(5):
        for col in ('n','lead','avg','min','max','hero','elite'):
            for key,rs in groups.items():ns(key,rs,f'{stamp} 파티{i+1} {col}','snap',stamp,'units',i,col)
        for t in range(3):
            for key,rs in groups.items():ns(key,rs,f'{stamp} 파티{i+1} 단계{t}','snap',stamp,'units',i,'tier',t)
    for col in ('n','avg','min','max','hero','elite'):
        for key,rs in groups.items():ns(key,rs,f'{stamp} 예비 {col}','snap',stamp,'reserve',col)
    for t in range(3):
        for key,rs in groups.items():
            ns(key,rs,f'{stamp} 예비 단계{t}','snap',stamp,'reserve','tier',t)
            ns(key,rs,f'{stamp} 길드 단계{t}','snap',stamp,'all',t)
    for key,rs in groups.items():ns(key,rs,f'{stamp} 길드 상한 대원','snap',stamp,'capped')

parts.append(series('A4. XP 유입 및 상한에서 사라진 양',[
 ('임무 XP',lambda r:xp_tot(r,'mission')),('훈련 XP',lambda r:xp_tot(r,'training')),('사건 XP',lambda r:xp_tot(r,'event')),
 ('지도 추가',lambda r:xp_tot(r,i=1)),('천재 추가',lambda r:xp_tot(r,i=2)),('총 버림',lambda r:xp_tot(r,i=4)),
 *[(f'{b} 버림', lambda r,b=b:xp_tot(r,i=4,bin=b)) for b in ('1-9','10-19','20-30+')]]))
parts.append(series('A4. 첫 레벨 문턱·실승급과 기다림',[
 *[(f'첫 Lv{n} D',lambda r,n=n:deep(r,'levelFirst',str(n),0)) for n in (10,20,30)],
 ('실제 첫 상급 D',lambda r:deep(r,'firstPromo','adv',0)),('실제 첫 최상급 D',lambda r:deep(r,'firstPromo','master',0)),
 *[(f'{name} {lab}',lambda r,k=k,i=i: q([x[i] for x in r['wait'].get(k,[])],.5)) for k,name in [('adv','상급'),('master','최상급')] for i,lab in [(0,'대기 일'),(1,'가능 때 금고'),(2,'승급 때 금고')]],
 ('끝까지 미승급(상급)',lambda r:r['lostEligible']['adv']),('끝까지 미승급(최상급)',lambda r:r['lostEligible']['master'])]))
parts.append(series('A4. 레벨 띠별 XP 출처(%)',[(f'{b} {src}',lambda r,b=b,src=src:rate(xp_tot(r,src,bin=b),xp_tot(r,bin=b))) for b in ('1-9','10-19','20-30+') for src in ('mission','training','event')]))
parts.append(series('A5. 시설·침상·부상·피로',[
 ('침상 가득(D)',lambda r:r['bed'][1]),('봇 침상 차이(D)',lambda r:r['bed'][2]),('고용 후보 있음(D)',lambda r:r['bed'][3]),
 ('마지막 침상 사용',lambda r:deep(r,'snap','last','beds',0)),('마지막 침상 정원',lambda r:deep(r,'snap','last','beds',1)),
 ('훈련 비율 %',lambda r:rate(xp_tot(r,'training'),xp_tot(r))),('예비 훈련 비율 %',lambda r:rate(xp_tot(r,'training',5),xp_tot(r,i=5))),
 ('부상 단원-일',lambda r:r['inj'][1]),('부상 1건 일수',lambda r:r['inj'][3]/r['inj'][2] if r['inj'][2] else None),
 ('출격 피로 ≥50 %',lambda r:rate(r['fat'][1],r['fat'][0])),('출격 피로 ≥80 %',lambda r:rate(r['fat'][2],r['fat'][0])),('피로 ≥80 제외 수',lambda r:r['fat'][3])]))
ks=['barracks','dorm','training','board','tavern','forge','infirmary']
parts.append(series('A5. 시설 단계별 처음 오른 날',[(f'{k} {lev}',lambda r,k=k,lev=lev:next((d for l,d in r['fac'].get(k,[]) if l==lev),None)) for k in ks for lev in range(1,6) if any(any(x[0]==lev for x in r['fac'].get(k,[])) for rs in groups.values() for r in rs)]))
parts.append(series('A6. 금고와 주급',[
 *[(f'D{d} 금고',lambda r,d=d:r['goldAt'].get(str(d))) for d in (60,90,120,180)],
 ('최저 금고',lambda r:r['minGold']),('주급 청구 합',lambda r:sum(x[1] for x in r['pay'])),
 ('실제 정산 유출 합(유지비 포함)',lambda r:sum(x[4] for x in r['pay'])),('정산별 주급',lambda r:q([x[1] for x in r['pay']],.5))]))
def paired(name,k0,k1,fn):
    left={r['seed']:fn(r) for r in groups[k0]};right={r['seed']:fn(r) for r in groups[k1]}
    pairs=[right[s]-left[s] for s in sorted(left.keys()&right) if left[s] is not None and right[s] is not None]
    if not pairs:return (name,0,'—','—')
    rng=random.Random(20261204)
    bs=[median(rng.choices(pairs,k=len(pairs))) for _ in range(2000)]
    ci=[q(bs,.025),q(bs,.975)]
    csv_rows.append([*k1,'paired vs '+k0[1]+': '+name,len(pairs),median(pairs),*ci])
    return name,len(pairs),fmt(median(pairs)),f'{fmt(ci[0])}…{fmt(ci[1])}'

fns=[('A day',lambda r:deep(r,'rankAt','A',0)),('S day',lambda r:deep(r,'rankAt','S',0)),
 ('A party1 Lv',lambda r:deep(r,'rankAt','A',2)),('A party1 master',lambda r:deep(r,'rankAt','A',3)),
 *[(f'end party{i+1} Lv',lambda r,i=i:deep(r,'snap','ending','units',i,'avg')) for i in range(5)],
 ('ending day',lambda r:deep(r,'ending','day')),('XP lost',lambda r:xp_tot(r,i=4)),('XP loss %',lambda r:rate(xp_tot(r,i=4),xp_tot(r))),
 ('minimum gold',lambda r:r['minGold']),('bankrupt',lambda r:int(r['over']=='bankrupt'))]
parts.append('\n### B. 짝 비교 (같은 seed, 후보−K0, 중앙값과 95% percentile CI; 재추출 2,000회)\n')
pt=['| 모드 후보 | 지표 | 유효 쌍 | 차이 중앙값 | 95% CI |','|---|---|---|---|---|']
for m in ('battle','roll'):
    for a in ('K1','K2','K2a'):
        if not groups[(m,a)]:continue
        for name,fn in fns:
            label,n,v,ci=paired(name,(m,'K0'),(m,a),fn)
            pt.append(f'| {m} {a} | {label} | {n} | {v} | {ci} |')
parts.append('\n'.join(pt))
with (arg.output/'summary.csv').open('w',newline='') as f:
    wr=csv.writer(f);wr.writerow(['mode','arm','metric','n','median','p10_or_ci025','p90_or_ci975']);wr.writerows(csv_rows)
(arg.output/'tables.md').write_text('\n\n'.join(parts)+'\n')
for key in expected:
    rs=groups[key]
    if rs:(arg.output/('-'.join(key)+'.jsonl')).write_text(''.join(json.dumps(r,ensure_ascii=False,separators=(',',':'))+'\n' for r in rs))
