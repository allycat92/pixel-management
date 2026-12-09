#!/usr/bin/env python3
"""Summarize screen-only Q79 decision logs into a day-by-day table."""
import argparse, collections, json, re
from pathlib import Path
def read(p,n):
 f=p/(n+'.jsonl')
 return [json.loads(l) for l in f.read_text().splitlines() if l] if f.exists() else []
def clean(s):return ' '.join(s.split()).replace('|','/')
def days(p):
 out=collections.defaultdict(list)
 for x in read(p,'trail'):
  d=x['day']; bt=x['control']; before=x['before']; lines=before.splitlines()
  if bt=='출격!':
   match=re.search(r'난이도 (★\d+) · 출격 (\d+)명.*?\(권장 (\d+)명\) · 소요 (\d+)일',before)
   info=(' '+match[1]+' '+match[2]+'/'+match[3]+'명 '+match[4]+'일') if match else ''
   out[d].append(lines[0]+info)
  elif re.match(r'증축 \d',bt):out[d].append(x['click']['reason'].split(' 카드')[0]+' '+bt)
  elif bt in ('25 영입','15 뒷조사','30 신병 Lv. 1','배속'):out[d].append(bt)
 for x in read(p,'policy'):
  if x['action']=='출격 보류':out[x['day']].append('출격 보류' if '출격 가능' in x['evidence'] else '귀환 대기')
 for x in read(p,'notices'):
  d=x['day']; t=x['top']; b=x['text']
  if 'loss'in x['tags']:out[d].append('패배/부상 결과')
  if t.startswith('영입 과제') and '접수대에서 대장 보기' in b and '대장 과제 공개' not in out[d]:out[d].append('대장 과제 공개')
  if t.startswith('항구의 쥐왕') and '영입 과제 ' in b and '모로 방문' not in out[d]:out[d].append('모로 방문')
  if t.startswith('영입 시험') and '호위 의뢰 1건' in b and '모로 시험' not in out[d]:out[d].append('모로 시험')
 return out
def table(a,b):
 print('| 일차 | 기본 1280 | 스카우팅 390 |\n|---:|---|---|')
 for d in range(1,31):print(f"| {d} | "+clean(' / '.join(a[d]) or '귀환·공고 확인')+' | '+clean(' / '.join(b[d]) or '귀환·공고 확인')+' |')
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('base',type=Path);p.add_argument('scout',type=Path);a=p.parse_args()
 table(days(a.base),days(a.scout))
