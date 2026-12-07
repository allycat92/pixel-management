#!/usr/bin/env python3
import collections as C
import glob,json,pathlib,statistics as S,sys
p=pathlib.Path(sys.argv[1]); tp=pathlib.Path(sys.argv[2])
d=json.loads((p/'static.json').read_text())
def groups(rows,keys):
    v=C.defaultdict(list)
    for x in rows: v[tuple(x[k] for k in keys)].append(x)
    return v
stats=('hp','atk','def')
def med(xs): return [S.median(float(x['raw'][k]) for x in xs) for k in stats]
def ratio(a,b):return [x/y for x,y in zip(med(a),med(b))]
def deft(a):return '/'.join(f'{x:.3f}' for x in a)
gr=groups(d['units'],('cls','L','grade'))
ca=groups(d['caps'],('cls','L','tier'))
print('### A. 동일 전투 직업 대장 대비 원시 체력/공격/방어 배율')
print('| L | 직업 | 단 | 대장 유형×시드 표본 | F | E | D | C | B | A | S 중앙값 | 값 100 | 값 120 |')
print('|---:|---|---:|---:|---|---|---|---|---|---|---|---|---|')
for (c,L,t),a in sorted(ca.items(),key=lambda r:(r[0][1],r[0][0],r[0][2])):
    keys=list('FEDCBAS')+['S100','S120']
    if not all((c,L,k) in gr for k in keys):continue
    vals=[deft(ratio(gr[c,L,k],a)) for k in keys]
    print('|',' | '.join([str(L),c,str(t),str(len(a))]+vals),'|')
u=groups(d['crossUnits'],('cls','L','v')); c=groups(d['crossCaps'],('cls','L','tier'))
print('\n| 직업 | 단 | 값 | 체력·공격·방어 첫 교차 레벨 |')
print('|---|---:|---:|---|')
for cl,_,t in sorted(k for k in c if k[1]==20):
 for v in (100,120):
  if (cl,20,v) not in u: continue
  crossing=[None]*3
  for lv in range(20,61):
   for i,a in enumerate(ratio(u[cl,lv,v],c[cl,lv,t])):
    if a>=1 and crossing[i] is None:crossing[i]=lv
  print('|',' | '.join([cl,str(t),str(v),'/'.join(str(x) if x else '>60' for x in crossing)]),'|')
print('\n| 값 120 곡선 배율 | Lv60 전사/T4 | Lv60 궁수/T4 | Lv60 도적/T4 | 표시 T4 값 |')
print('|---:|---|---|---|---|')
for f in [p/'static.json',*sorted(p.glob('curve-*.json'))]:
 s=json.loads(f.read_text());t=s['uKnobs'].get('curve',[[120,2.5]])[-1][1]
 b=groups(s['caps'],('cls','L','tier'))
 z=groups(s['units'],('cls','L','grade'))
 cells=[deft(ratio(z[cl,60,'S120'],b[cl,60,4])) for cl in ('warrior','archer','rogue')]
 labelled=sorted({x['gv'] for x in s['caps'] if x['tier']==4 and x['gv'] is not None})
 print('|',' | '.join([str(t),*cells,str(labelled)]),'|')
print('\n### B. 특성 실전 반사실 (전사 보조 1명만 변경, 24 같은 전투 시드)')
print('| 무리 | 키 | 상황 | 실제 승 기본→특성 /24 | 피해 변화 | 전사 처지의 판정력 | 주급 | 성공 확률·금화 덤 |')
print('|---|---|---|---:|---:|---:|---:|---|')
def rel(a,b):return f'{(b/a-1)*100:+.1f}%' if a else ('n/a' if b else '0')
for f in sorted(tp.glob('*.json')):
 r=json.loads(f.read_text());a=r['base'];b=r['test']
 assert a['n']==b['n']==24
 print('|',' | '.join([r['cat'],r['key'],r['typ'],f"{a['wins']}→{b['wins']}",rel(a['dmg'],b['dmg']),rel(a['roll'],b['roll']),rel(a['wage'],b['wage']),f"{b['mods']['success']-a['mods']['success']:+.2f} / {b['mods']['gold']-a['mods']['gold']:+.2f}"]),'|')
