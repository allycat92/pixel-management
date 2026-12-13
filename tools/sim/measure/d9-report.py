"""Render the D9 report from completed, pinned raw runs; fail on missing paired rows."""
from pathlib import Path
from collections import Counter
from statistics import median, mean
import copy
import json
import math
import re
import sys
import importlib

o, d8, pool8 = map(Path, sys.argv[1:4])
here = Path(__file__).resolve().parent
plan = here.parents[2] / 'docs/plans/2026-12-03_captain_bands_and_recruit_merit.md'
read = lambda p: json.loads(p.read_text())
spec = read(here / 'd9-drafts.json')
old_recruit = read(d8 / 'recruit-summary.json')['arms']
name = {k:(n.strip(),p) for n,k,p in re.findall(
    r'^\| ([^|]+) \(([a-z]+)\) \| (창설|초반|중반 1|중반 2|후반) \|',plan.read_text(), re.M)}
assert len(name)==33
pilots={'warlord':1.65,'admiral':1.75,'frostjarl':1.7,'demonhunter':1.8,'spellblade':1.5,'inquisitorlord':1.6}
low=set(list(spec['axes'])[:6])
special={'titan','dragonslayer'}
legion=special|{'shadowqueen'}
read_o=lambda n:read(o/f'{n}.json')
rows=lambda n:read_o(n)['results']
def jsonl(path, pattern, lo, hi):
    a = [json.loads(l) for f in sorted(path.glob(pattern)) for l in f.open()]
    result = sorted((r for r in a if lo <= r['seed'] <= hi),key=lambda x:x['seed'])
    assert [r['seed'] for r in result]==list(range(lo,hi+1)),(pattern,lo,hi)
    return result
summary=importlib.import_module('d9-recruit-summary')
rec={m:summary.report(summary.load(o,m)) for m in ('battle','roll')}
cs=rec['battle']['caps']
def quant(v):
    v=list(v)
    return '—' if not v else f'{min(v):g}/{median(v):g}/{max(v):g} (n={len(v)})'
def fq(q):return '—' if not q[0] else f'{q[1]:g}/{q[2]:g}/{q[3]:g} (n={q[0]})'
def tn(k):return cs[k]['tier'] if k in cs else 1
assert Counter(tn(k) for k in name)=={1:14,2:11,3:5,4:3}
limits={1:(.95,1.2,.9,30),2:(.95,1.2,.9,30),3:(1.25,1.5,1.2,35),4:(1.7,float('inf'),1.7,35)}
targets={1:(20,48),2:(8,20),3:(3,10),4:(0,3)}
def target(k,n):
    lo,hi=targets[tn(k)]
    return '고장(0/48)' if not n else '목표 위' if n>hi else '목표 아래' if n<lo else '목표 안'
def oldj(k,a):return old_recruit[a]['cap'][k]['joined']
def tj(k):return f'{tn(k)}단' if k in cs else '창설·1단'
def joins(k):
    if k not in cs:return '창설'
    n=cs[k]['joined'][0]; r=rec['roll']['caps'][k]['joined'][0]
    return f"{n}/48 {target(k,n)} / 굴림 {r}/48"
def capgap(k):return limits[tn(k)][3]
base_rows={k:rows(f'offers-{k}') for k in name}
def rawkey(row):return (row['seed'],row['id'])
def paired(base,test,allow_own=False):
    assert len(base)==len(test)==350 and len(set(map(rawkey,base)))==350
    assert [(rawkey(x),x['sameKey']) for x in base]==[(rawkey(x),x['sameKey']) for x in test]
    if not allow_own:
        assert [x['band'] for x in base]==[x['band'] for x in test]
    return [(p,v) for p,v in zip(base,test) if not p['sameKey']]
def stats(r,m):
    e=[x for x in r if x['band']==2]
    h=[x for x in r if x['band']<=2]
    a=[x for x in r if x['band']==4]
    return dict(n=len(e),off=sum(x['arms'][m]['off'] for x in e),on=sum(x['arms'][m]['on'] for x in e),
        hard=(sum(x['arms'][m]['fire'] is not None for x in h),len(h)),
        easy=(sum(x['arms'][m]['fire'] is not None for x in a),len(a)))
def pc(n,d):return 100*n/d
def gap(x):return pc(x['on']-x['off'],x['n'])
def score(x):return pc(x['on'],x['n'])
def se(x):
    p=x['on']/x['n']
    return 100*math.sqrt(p*(1-p)/x['n'])
def fr(v):return f'{v[0]}/{v[1]} ({pc(*v):.1f}%)' if v[1] else '—'
def w(x):return f"{x['off']}→{x['on']}/{x['n']} ({gap(x):+.1f}pp)" if x['n'] else '—'
def fmt(x):return '—' if x is None else f'{x:.3f}'
def tv(x):return '→'.join(map(fmt,x))
def kt(n,lv=20,m='stock',foe=None):
    ctrl=read_o(f'team-control-{lv}' if foe is None else f'foe-{foe}-control-stock')['out']['stock']['off']['v']
    arm=read_o(n)['out'][m]
    return tuple(None if arm[k]['v'] is None else arm[k]['v']/ctrl for k in ('off','on'))
def vfile(q):return f'{q:g}'
def basic(position,t):
    lo,hi,floor,_=limits[t]
    if position is None:return '미확인'
    if position<.90:return '0.90 하한 밑'
    if position<floor:return '단 바닥 밑'
    if position<lo:return '띠 밑(바닥 위)'
    if position>hi:return '띠 위'
    if t==4 and position>2.30:return '띠 안(2.30 초과 표시)'
    return '띠 안'
def squad(k,lv,p=None):
    v='stock' if p is None else vfile(p)
    m='stock' if p is None else 'solo'
    ref=read_o(f'squad-full-control-{lv}-stock')['out']['stock']['off']['v']
    result={}
    for size in ('full','trio','solo'):
        a=read_o(f'squad-{size}-{k}-{lv}-{v}')['out'][m]
        result[size]=tuple(a[x]['v']/ref if a[x] and a[x]['v'] is not None else None for x in ('off','on'))
    return result
def gates(k,t,s,b,q=None,band=True):
    why=[]
    lo,hi,floor,bound=limits[tn(k)]
    if t[1] is None or t[1]<floor:why.append('팀 바닥')
    elif band and t[1]>hi:why.append('띠 위')
    if gap(s)>bound+1e-9:why.append('갭')
    if not s['easy'][1] or pc(*s['easy'])>25+1e-9:why.append('압도')
    if score(s)-score(b)<-se(b)-1e-10:why.append('켬 하락')
    if q:
        for m,floor in [('trio',.80),('solo',.20)]:
            if q[m][1] is None or q[m][1]<floor:why.append('3인' if m=='trio' else '단독')
    return why
def ds(a,b):return f'{score(a)-score(b):+.1f}pp / SE {se(b):.1f}pp'
base={}
pil={}
for k, orig in base_rows.items():
    filtered=[z for _,z in paired(orig,orig)]
    b=stats(filtered,'stock')
    t=kt(f'team-{k}-20')
    assert t[1] is not None
    base[k]=(b,t)
    if k in pilots:
        p=rows(f'pre-{k}')
        pairs=paired(orig,p,True)
        # Fix post-pilot stock forecast labels for both versions if labels move.
        before=[dict(z,band=x['band']) for x,z in pairs]
        changed=sum(x['band']!=z['band'] for x,z in pairs)
        even=[(x,z) for x,z in pairs if x['band']==2]
        flips=[sum((x['arms']['stock']['on'],z['arms']['stock']['on'])==c for x,z in even) for c in [(1,0),(0,1)]]
        pre=stats(before,'stock')
        pil[k]=(pre,changed,flips,gates(k,t,b,pre,band=False))
sweep={}
accepted={}
recs={}
for k,(path,vals) in spec['axes'].items():
    orig=base_rows[k]
    b,t=base[k]
    sweep[k]=[]
    for point in vals:
        nm=f'{k}-{vfile(point)}'; data=read_o(f'sweep-{nm}')
        assert data['axis']['value']==point and data['axis']['path']==path
        ps=paired(orig,data['results'])
        rr=[z for _,z in ps]; st=stats(rr,'solo')
        team=kt(f'sweep-team-{nm}-20',m='solo')
        sweep[k].append(dict(point=point,st=st,team=team,raw=data['results'],why=gates(k,team,st,b,squad(k,20,point) if k in legion else None),
            l10=kt(f'sweep-team-{nm}-10',10,'solo') if k in ('shadowlord','bard') else None))
    if k in special:continue
    lo,hi,floor,bound=limits[tn(k)]
    round_up=[x for x in sweep[k] if not x['why'] and x['team'][1]<lo]
    good=[x for x in sweep[k] if not x['why'] and x['team'][1]>=lo]
    if good:
        x=min(good,key=lambda x:x['point']);recs[k]=(x,'받음')
        v=copy.deepcopy(spec['outliers'][k]); parts=path.split('.'); cur=v
        for p in parts[:-1]:cur=cur[int(p) if isinstance(cur,list) else p]
        cur[int(parts[-1]) if isinstance(cur,list) else parts[-1]]=x['point'];accepted[k]=v
    elif round_up:
        x=min(round_up,key=lambda x:x['point']);recs[k]=(x,f"조정: 띠 아래끝까지 {lo-x['team'][1]:.3f}")
    else:
        def near(x):
            z=x['st']; f=x['team'][1] or 0
            miss=sum([max(0,lo-f)*100,max(0,gap(z)-capgap(k)),max(0,pc(*z['easy'])-25),
                      max(0,score(b)-score(z)-se(b))])
            return len(x['why']),miss,x['point']
        x=min(sweep[k],key=near)
        recs[k]=(x,'버림: '+(', '.join(x['why']) or '띠 미달'))
print('## D9-captain-floor-and-outliers — 대장 하한·궁극기·자연 합류 (GPT-QA, 12-03 KST)')
print('\n### 1. 결정용 표 (33명)\n')
print('기준 게임 `a1f3eb9` (4단계·새 과제표), 시범 전 `2a9e923`. 단은 게임의 지정값이며 자연 합류로 매기지 않는다. 목표는 봇 표본 비교이지 사람의 난이도 판정이 아니다. 시안의 받음은 단별 띠 및 백중 갭, 압도 ≤25%, 켬 하락 1 SE, 4단 편성 문을 모두 통과한 가장 작은 측정점이다.\n')
print('| 대장 | 시기·단 | 띠/바닥/갭 상한 | A0 전투·굴림 | 현행 L20 끔→켬 | 현행 갭 / 압도 | 시안 점: 팀 / 갭 / 압도 / 켬 변화 | 4단 3인·단독(켬) | 권고 |\n|---|---|---|---|---|---|---|---|---|')
for k,(n,phase) in name.items():
    b,t=base[k]; pick='—'; strength='—'
    lo,hi,floor,bound=limits[tn(k)]
    band=f'{lo:.2f}–{hi:.2f}' if math.isfinite(hi) else '≥1.70'
    if k in recs:
        x,rec0=recs[k];z=x['st'];pick=f"{spec['axes'][k][0]}={x['point']:g}: {tv(x['team'])} / {gap(z):+.1f}pp / {fr(z['easy'])} / {ds(z,b)}"
        if k in legion:
            q=squad(k,20,x['point']);strength=f"선택점 {fmt(q['trio'][1])} / {fmt(q['solo'][1])}"
    elif k in pilots:
        why=pil[k][3];rec0='되돌림 후보: '+', '.join(why) if why else '유지'
    elif k in special:
        q=squad(k,20); strength=f"{fmt(q['trio'][1])} / {fmt(q['solo'][1])}"
        why=gates(k,t,b,b,q)
        rec0='현행 유지 · '+('문 미달 '+', '.join(why) if why else '4단 문 통과')
    else:rec0='현행 / '+basic(t[1],tn(k))
    if k=='shadowqueen':
        q=squad(k,20);strength=f"현행 {fmt(q['trio'][1])} / {fmt(q['solo'][1])} · {strength}"
    print(f"| {n} ({k}) | {phase} · {tj(k)} | {band} / {floor:.2f} / +{bound}pp | {joins(k)} | {tv(t)} | {gap(b):+.1f}pp / {fr(b['easy'])} | {pick} | {strength} | {rec0} |")
print('\n단별 기준을 모두 통과한 점: '+(', '.join(name[k][0] for k in accepted) or '없음')+'. 게임에 적용하지 않았다.')
if 'shadowqueen' in accepted:
    q=squad('shadowqueen',20)
    u=squad('shadowqueen',20,recs['shadowqueen'][0]['point'])
    q35=next(x for x in sweep['shadowqueen'] if x['point']==.35)
    v=squad('shadowqueen',20,.35)
    print(f"- 밤의 여왕: 규칙상 최솟값 {recs['shadowqueen'][0]['point']:g}는 4단 문을 넘지만 단독 {fmt(q['solo'][1])}→{fmt(u['solo'][1])}로 ‘혼자 보통 5인을 이김’ 표시를 잃는다. 0.35점도 문을 {'통과' if not q35['why'] else '미통과'}하고 단독 {fmt(v['solo'][1])}이므로, 이 정체성을 유지하려면 총괄은 0.35점을 비교할 수 있다.")
print('- 시범 유지와 단 띠 도달은 별개다. 전쟁군주·서리 영주는 절대 바닥과 전투 문은 지켰지만 2단 띠 아래에 있다. 마검사·제독·대심문관의 되돌림 후보 표시는 실패한 문을 남긴 것이며 시범 전 숫자와 함께 판단해야 한다.')
print('\n받은 값(총괄 시안 안에서만):\n```json')
print(json.dumps({'outliers':accepted},ensure_ascii=False,indent=2))
print('```\n\n### A. 시범 6명\n\n#### A1. D8 고정 후보 묶음 재현\n')
print('두 도구에서 같은 캡틴 키 궁극기를 쓰는 타 좌석이 있는 판은 동일하게 제외한다. D8 축 재생의 예측은 시범 전 stock(끔) 기준이지만 D9 stock은 적용 뒤 키트 기준이다. 강화된 일반 기술이 예측의 피해·치유·시간 항에 들어가기 때문에 같은 전투라도 예측 등급이 달라질 수 있다. 각자 등급과 D8 등급에 맞춘 재집계를 함께 표시했다.\n')
print('| 시범 | D8 축 → D9 stock 팀 | D8 → D9 백중 | 어려운 판 발동 | 압도 발동 | 재분류 / 결과 불일치 | D8 등급 고정 D9: 백중 / 어려움 / 압도 |\n|---|---|---|---|---|---|---|')
d8control=read(d8/'team-control-20.json')['out']['stock']['off']['v']
A1_meta={}
for file in pool8.glob('specs-*.jsonl'):
    for line in file.open():
        for offer in json.loads(line)['pools']:
            groups=offer['spec']['groups']
            i=next(j for j,g in enumerate(groups) if g['side']==0 and g['kind']=='own' and g['units'][0].get('capKey'))
            A1_meta[rawkey(offer)]={u.get('ult',{}).get('key') for j,g in enumerate(groups)
                for k,u in enumerate(g['units']) if j!=i or k!=0 if u.get('ult')}
A1_moved=[]
for k,v in pilots.items():
    st=rows(f'repeat-{k}'); v=vfile(v)
    old=read(d8/f'sweep-{k}-{v}.json')['results']
    p=paired(st,old,True); b=stats([y for x,y in p],'solo'); c=stats([x for x,y in p],'stock')
    f=stats([dict(x,band=y['band']) for x,y in p],'stock')
    a=read(d8/f'sweep-team-{k}-{v}.json')['out']['solo']; ot=tuple(a[x]['v']/d8control for x in ('off','on')); nt=base[k][1]
    diffrows=[(x,y) for x,y in p if any(x['arms']['stock'][j]!=y['arms']['solo'][j] for j in ('off','on','fire','hash'))]
    diff=len(diffrows)
    if diff or tv(ot)!=tv(nt) or b!=f:
        A1_moved.append((k,diff,sum('admiral' in A1_meta[rawkey(x)] for x,y in diffrows),
                          sum(any(x['arms']['stock'][j]!=y['arms']['solo'][j] for j in ('off','on','fire')) for x,y in diffrows)))
    label=sum(x['band']!=y['band'] for x,y in p)
    print(f"| {k} | {tv(ot)} → {tv(nt)} | {w(b)} → {w(c)} | {fr(b['hard'])} → {fr(c['hard'])} | {fr(b['easy'])} → {fr(c['easy'])} | {label}/{len(p)} / {diff}/{len(p)} | {w(f)} / {fr(f['hard'])} / {fr(f['easy'])} |")
if not A1_moved:
    print('\n6명 모두 팀 지표와 2,100행의 승패·발동·해시가 일치한다. 백중·압도·어려운 판 발동 집계 차이는 예측 등급 재분류뿐이며, D8 등급에 맞추면 재현된다.')
else:
    print('\n차이가 난 행: '+ '; '.join(f'{k} {d}건(타 좌석 제독 궁극기 {a}건, 승패/발동 변화 {s}건)' for k,d,a,s in A1_moved)
          +'. 고정 후보에 든 다른 좌석 스킬·패시브는 재생 입력 그대로 두지만, 제독 궁극기의 게임 전역 정의는 D9 시범으로 바뀌었다.')
print('\n#### A2. 새 24시드 후보 묶음\n')
print('시범 전후 같은 원시 후보에 대장을 교체. 예측 분류가 달라지면 시범 뒤 현행 분류에 양쪽을 맞춘다. 표준오차는 D7식 시범 전 켬의 이항 SE이며, 짝의 개선/악화 건수도 적었다.\n')
print('| 시범 | 전→후 백중(끔→켬) | 켬 변화 / SE | 짝 켬 개선/악화 | 시범 전→후 어려운 판 발동 | 압도 전→후 | 판정 |\n|---|---|---|---|---|---|---|')
for k,(p,ch,fl,why) in pil.items():
    b,t=base[k]
    print(f"| {k} | {w(p)} → {w(b)} | {ds(b,p)} | {fl[0]}/{fl[1]} (등급 재분류 {ch}) | {fr(p['hard'])} → {fr(b['hard'])} | {fr(p['easy'])} → {fr(b['easy'])} | "+(', '.join(why) or '유지')+' |')
print('\n제독 어려운 판 발동률은 위의 묶음별 D9 stock 열이 `fire` 후보; 기존 0.97은 바꾸지 않았다.\n')
print('| 대장 | 백중 | 어려운 판 발동 | 압도 발동 | 전체/제외 |\n|---|---|---|---|---|')
for k,(s,_) in base.items():
    print(f"| {k} | {w(s)} | {fr(s['hard'])} | {fr(s['easy'])} | 350 / {sum(x['sameKey'] for x in base_rows[k])} |")
print('\n#### A3. 자연 진행 (48판씩)\n')
print('시범 6명과 새 영입 과제표가 동시에 들어간 빌드다. 차이를 한쪽 효과라고 보지 않는다.\n')
older=jsonl(d8,'flow-stock-*.jsonl',8101,8148)
matched=jsonl(o,'flow-stock-*.jsonl',8101,8148)
fresh=jsonl(o,'flow-stock-*.jsonl',9101,9148)
def desc_flow(rs):
    f=[z for r in rs for z in r['fights']]
    ends=Counter(x['r']['over'] for x in rs)
    band=[fr((sum(x[4] for x in f if x[3]==i),sum(x[3]==i for x in f))) for i in range(5)]
    money=[]
    for day in ('60','90','120'):
        v=[r['dates'][day]['gold'] for r in rs if day in r['dates']]
        money.append(f'{len(v)} / {mean(v):.1f} / {median(v):g}' if v else '0')
    return band,ends,fr((sum(x[7] for x in f),len(f))),money,quant(x['r']['day'] for x in rs)
print('| 표본 | 무모 | 열세 | 백중 | 우세 | 압도 | 구원/어둠/파산/상한 | 최종 결전 비중 | 금고 D60 / D90 / D120 (n·평균·중앙) | 종료일 최소/중앙/최대 |\n|---|---|---|---|---|---|---|---|---|---|')
for label,rs in (('D8 8101–8148',older),('D9 8101–8148',matched),('D9 9101–9148',fresh)):
    b,e,f,g,d=desc_flow(rs)
    es='/'.join(str(e[k]) for k in ('salvation','darkness','bankrupt',None))
    assert sum(e[k] for k in ('salvation','darkness','bankrupt',None))==48,e
    print(f"| {label} | "+' | '.join(b)+f" | {es} | {f} | "+' ; '.join(g)+f" | {d} |")
    if rs is matched or rs is fresh:
        fs=[z for r in rs for z in r['fights']]
        test=[(100*mean(x[4] for x in fs if x[3]==i),a,b) for i,a,b in ((2,45,55),(3,85,90))]
        printline=f"{label}: " + ', '.join(f'{v:.2f}% '+('통과' if a<=v<=b else '범위 밖') for v,a,b in test)
        globals().setdefault('flow_tags',[]).append(printline)
print('\n'+ ' / '.join(flow_tags)+'. 예측 보정값 변경 없음.\n')
for day in ('60','90','120'):
    p=[(a['dates'][day]['gold'],b['dates'][day]['gold']) for a,b in zip(older,matched) if day in a['dates'] and day in b['dates']]
    a,b=map(sum,zip(*p))
    print(f"- D{day} 시범 전후 짝 {len(p)}/48 ({pc(len(p),48):.1f}%): 평균 금고 비율 {b/a:.4f}, 변화 {(b/a-1)*100:+.2f}%.")
print('\n### B. 시안 10명\n\n| 대장 | 축 | L20 끔→켬 | L10 끔→켬 | 백중 끔→켬 | 어려운 판 발동 | 압도 발동 | 켬 변화 / SE | 적용 문 |\n|---|---|---|---|---|---|---|---|---|')
for k,zz in sweep.items():
    b,t=base[k]; l10=tv(kt(f'team-{k}-10',10)) if k in ('shadowlord','bard') else '—'
    print(f"| {k} | 현행 | {tv(t)} | {l10} | {w(b)} | {fr(b['hard'])} | {fr(b['easy'])} | 기준 | — |")
    for x in zz:
        z=x['st']; l10=tv(x['l10']) if x['l10'] else '—'
        what=', '.join(x['why']) or ('띠 밑' if x['team'][1]<limits[tn(k)][0] else '수치 문 통과')
        print(f"| {k} | {x['point']:g} | {tv(x['team'])} | {l10} | {w(z)} | {fr(z['hard'])} | {fr(z['easy'])} | {ds(z,b)} | {what} |")
print('\n#### 현행과 시안의 첫 쓰러짐 (끔 팔, 원시 350판)\n\n| 대장 | 현행 건수/350·중앙초 | 축별 건수/350·중앙초 |\n|---|---|---|')
for k in spec['axes']:
    if k not in low:continue
    def down(rows,m):
        d=[x['arms'][m]['firstDown'][0] for x in rows if x['arms'][m]['firstDown'][0] is not None]
        return f'{len(d)}/{len(rows)}·'+(f'{median(d):.2f}초' if d else '—')
    print(f"| {k} | {down(base_rows[k],'stock')} | "+'; '.join(f"{x['point']:g}: {down(x['raw'],'solo')}" for x in sweep[k])+' |')
print('\n#### 기본 시안 현행 / 단독 / 동시\n\n백중과 압도는 같은 분모. 타 시안 자리 소표본은 전체 승리를 쓰며, 기여의 인과 분해가 아니다.\n\n| 대장 | 백중 세 팔(끔→켬) | 어려운 판 세 팔 발동 | 압도 세 팔 발동 | 타 시안 자리 n / 켬 승리 현행·단독·동시 |\n|---|---|---|---|---|')
for k in spec['axes']:
    pr=paired(base_rows[k],rows(f'combined-{k}')); rr=[y for x,y in pr]
    m=('stock','solo','combined')
    other=[x for x in rr if x['extraCandidates']]
    s=[stats(rr,i) for i in m]
    assert s[0]==base[k][0]
    print(f"| {k} | "+' / '.join(map(w,s))+" | "+' / '.join(fr(x['hard']) for x in s)+" | "+' / '.join(fr(x['easy']) for x in s)+f" | {len(other)} / "+'·'.join(str(sum(x['arms'][a]['on'] for x in other)) for a in m)+' |')
print('\n### B4. 4단 일인군단과 상대 셸\n')
assert (o/'squad-full-titan-20-stock.json').read_bytes()==(o/'squad-compare-titan.json').read_bytes()
print('우르그 SQUAD=full은 팀 도구와 바이트 일치. 대조는 같은 레벨 바렌 5인 끔. 3인 0.80·단독 0.20은 L20 켬 문. 단독 1.00 이상과 5인 2.30 초과는 표시. L16은 참고. 우르그·용살자는 현행만 시험.\n')
print('| 대장 | L | 시안 | 5인 끔→켬 | 3인 끔→켬 | 단독 끔→켬 | 표시 |\n|---|---|---|---|---|---|---|')
for k in ('control','titan','dragonslayer','shadowqueen'):
    for lv in (20,16):
        variants=[None,*spec['axes'][k][1]] if k=='shadowqueen' and lv==20 else [None]
        for v in variants:
            q=squad(k,lv,v)
            solo=q['solo'][1] if q['solo'][1] is not None else q['solo'][0]
            markers=[]
            if k!='control' and lv==20 and (q['trio'][1] is None or q['trio'][1]<.80 or solo is None or solo<.20):markers.append('편성 문 미달')
            if solo is not None and solo>=1:markers.append('단독 ≥1.00')
            if q['full'][1] is not None and q['full'][1]>2.30:markers.append('5인 >2.30')
            print(f"| {k} | {lv} | {v if v is not None else '현행'} | "+' | '.join(tv(q[m]) for m in ('full','trio','solo'))+" | "+(', '.join(markers) or '—')+" |")
lead={'control':(.351,.066),'titan':(.863,.418),'dragonslayer':(1.038,.248),'shadowqueen':(.956,1.125)}
for k,(tr,sl) in lead.items():
    q=squad(k,20);i=int(k!='control')
    d=[q[m][i]-x if q[m][i] is not None else None for m,x in [('trio',tr),('solo',sl)]]
    print(f"- {k} 총괄 빠른 측정 대비 3인/단독 차이: "+'/'.join(f'{x:+.3f}' if x is not None else '미확인' for x in d)+".")
print('\n| 대장 | 셸 | 팀 끔→켬 | 백중 끔→켬 / 발동 | 끔 경계 끔→켬 / 발동 | 표시 |\n|---|---|---|---|---|---|')
for k in ('titan','dragonslayer'):
    for foe in ('boss','deputy','bigMon','captain','ordinary'):
        n=f'foe-{foe}-{k}-stock'
        team=kt(n,foe=foe); arm=read_o(n)['out']['stock']
        def stat(j):
            r=arm[j];n=sum(x['on']['n'] for x in r)
            return f"{sum(x['off']['w'] for x in r)}→{sum(x['on']['w'] for x in r)}/{n} / {fr((sum(x['on']['fire'] for x in r),n))}" if n else '—'
        mark='2.30 초과' if any(v is not None and v>2.30 for v in team) else '—'
        print(f"| {k} | {foe} | {tv(team)} | {stat('even')} | {stat('matched')} | {mark} |")
print('\n### C. 새 과제표 자연 합류 (A0 전투/굴림)\n')
print('각 48판. 합류 목표(48판)는 1단 20+, 2단 8–20, 3단 3–10, 4단 0–3. 0은 표본 경고(고장)이며 4단 목표상 0도 범위 안이다. 소수 비율은 실제 사람 난이도나 불가능 판정이 아니다.\n')
for mode,d in rec.items():
    print(f"#### {mode}\n\n엔딩 {d['ends']}; 종료일 {fq(d['endDays'])}; 시기 공개 "+'; '.join(f"{k}: {fq(v)}" for k,v in d['phases'].items())+f"; 단별 합류 합계 {d['tierSums']}.\n")
    print('| 대장·단 | 합류 n·중앙일·목표 | D8 A0/A0s | 과제/의뢰 중 | 기한 상실 / 세력 불가 | 대장 공개일 최소/중앙/최대 | 기한 중앙 / 종료−기한 중앙 | 시기와 다른 공개 / 부장 경험·복귀 | 잃은 까닭 상위 3 |\n|---|---|---|---|---|---|---|---|---|')
    for k,c in d['caps'].items():
        n=c['joined'][0];last=c['last']
        why='; '.join(f"{a} ×{b}" for a,b in c['lost']).replace('|','/') or '—'
        deadline=f"{c['deadline'][2]} / {c['endMinusDeadline'][2]}" if c['deadline'][0] else '—'
        print(f"| {name[k][0]}·{tn(k)} | {n}/48 · {c['joined'][2] if n else '—'} · {target(k,n)} | {oldj(k,'A0')}/{oldj(k,'A0s')} | {last.get('challenge',0)}/{last.get('pursuing',0)} | {c['windowLoss']} / {c['impossible']} | {fq(c['open'])} | {deadline} | {c['otherOpen']} / {c['foeSeen']}·{c['foeReturned']} | {why} |")
    print('\n| 대장 | 조건 | 잃은 판 미충족 | 끝날 때 과제 중 미충족 | 공개 후 첫 충족 중앙일(n) | 공개 당일 이미 충족 |\n|---|---|---|---|---|---|')
    for k,v in d['caps'].items():
        for c,x in v['conditions'].items():
            n,_,md,_=x['firstAfterOpen']
            print(f"| {k} | {c} | {x['lostUnmet']} | {x['openUnmet']} | {md if n else '—'} ({n}) | {x['already']} |")
    print()
separate=[]
for k,v in cs.items():
    a=v['joined'][0];b=rec['roll']['caps'][k]['joined'][0]
    if max(a,b)>0 and (min(a,b)==0 or max(a,b)>=2*min(a,b)):separate.append(f'{name[k][0]} {a}→{b}')
print('전투→굴림 합류가 2배 이상 차이(한쪽 0 포함): '+', '.join(separate)+'.')
print('\n보이는 병목을 구분한다. 밤의 여왕은 전투에서 '+str(cs['shadowqueen']['joined'][0])+'/48이지만, 굴림에서 도박 누적 3회 첫 충족이 '+str(rec['roll']['caps']['shadowqueen']['conditions']['stat:gambles:3']['firstAfterOpen'][0])+'/48이다. 이 수치는 굴림 봇의 선택을 포함하며 플레이어가 충족할 수 없다는 뜻은 아니다. 우르그의 무전사 조건은 공개된 판에서 전투 '+str(cs['titan']['conditions']['noDeath:30']['already'])+'/'+str(cs['titan']['open'][0])+'·굴림 '+str(rec['roll']['caps']['titan']['conditions']['noDeath:30']['already'])+'/'+str(rec['roll']['caps']['titan']['open'][0])+'가 이미 충족했다. 과제 숫자는 수정하지 않았다.')
for k in ('titan','dragonslayer','shadowqueen'):
    for mode,d in rec.items():
        c=d['caps'][k]
        if c['joined'][0]<=3:continue
        print(f"- {mode} {name[k][0]} 목표 초과 {c['joined'][0]}/48. 조건별 공개 시 충족(대장 공개 관측 {c['open'][0]}판) / 공개 뒤 첫 충족 중앙일: "+'; '.join(f"{key} {x['already']} / {x['firstAfterOpen'][2]}" for key,x in c['conditions'].items())+'.')
print('\n읽기 전용: '+', '.join(str(x['seed']) for x in jsonl(o,'track.jsonl',9001,9004))+'에서 추적 없는 원래 반환과 A0 추적, 항등 덮어쓰기 모두 바이트 일치.')
