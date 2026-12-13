#!/usr/bin/env python3
"""Render D25 completed/partial summary JSON as report markdown."""
import json,sys
D=json.load(open(sys.argv[1]))
def n(x):return '—' if x is None else f'{x:g}'
def rng(a):
 c,l,m,h=a
 return f'{n(m)} [{n(l)}–{n(h)}], n={c}' if c else '—'
def cil(a):
 c,m,l,h=a
 return f'{m:+g} [{l:+g}, {h:+g}], n={c}' if c else '—'
def r(a): print('| '+' | '.join(str(x) for x in a)+' |')
for m,dd in D.items():
 arms={x:v for x,v in dd.items() if x!='paired'}
 if not arms:continue
 print('\n### '+('전투' if m=='battle' else '굴림')+' 캠페인 (D400 제한)')
 r(['팔','판','구원/파산/제패/기타','A 도달 D','S 도달 D','T3b D','구원 D','판당 부상/전사 중앙'])
 r(['---']*8)
 for k,v in arms.items():
  e=v['ending']; c=[e.get(t,0) for t in ('salvation','bankrupt','conquest')]; c.append(v['n']-sum(c))
  r([k,v['n'], '/'.join(map(str,c)),*(rng(v[x]) for x in ('rankA_both','rankS_both','T3b_both','salv_both')),f"{n(v['inj'][2])} / {n(v['dead'][2])} (판당 중앙)"])
 print()
 r(['팔','고용비 총액','일반 고용비','D90 금화','D200 금화','D90 주급','D200 주급'])
 r(['---']*7)
 for k,v in arms.items():
  r([k,*(rng(v[x]) for x in ('hire_total','hire_ordinary','gold90_both','gold200_both','wage90_both','wage200_both'))])
 print()
 r(['짝','양쪽 구원 날','미구원 D400 포함','구원율 pp','파산율 pp','고용비 총액','주급 D200'])
 r(['---']*7)
 for k,v in dd['paired'].items():
  r([k,*(cil(v[x]) for x in ('salv_both','salv_limit','salv_pp','bankrupt_pp','hire_total','wage200_both'))])
 print()
 r(['짝','A 도달 D','S 도달 D','T3b D','금화 D90','금화 D200','부상','전사'])
 r(['---']*8)
 for k,v in dd['paired'].items():
  r([k,*(cil(v[x]) for x in ('rankA_both','rankS_both','T3b_both','gold90_both','gold200_both','inj','dead'))])
 print()
 r(['팔','출처','명수','F/E/D/C/B/A/S','특성 0/1/2/3'])
 r(['---']*5)
 for k,v in arms.items():
  for t,rec in v['nature'].items():
   if not rec['n']:continue
   r([k,t,rec['n'],'/'.join(str(rec['grades'].get(g,0)) for g in 'FEDCBAS'),'/'.join(str(rec['trait_count'].get(str(i),0)) for i in range(4))])
