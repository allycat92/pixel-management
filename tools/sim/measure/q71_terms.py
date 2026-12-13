"""Q71 lexical candidate index (Pygments). Run: python q71_terms.py <repo> > hits.tsv."""
from bisect import bisect_right
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
import csv
import re
import sys

from pygments.lexers.javascript import JavascriptLexer
from pygments.token import String

TERMS = (
    '길드 등급|등급|랭크|길드 명성|명성|길드 평판|평판|왕국 평판|'
    '용병단|외부단|직속단|토벌대|용병대|부대|단원|대원|단|파티|'
    '수습 용병|수습|견습|용병대장|대장|단장|의뢰|임무|출격|파견|귀환|복귀|'
    '보고서|보고|전사|사망|쓰러짐|쓰러진|지방|지역|영지|'
    '숙련병|숙련 지원자|숙련병 지원자|스태프|직원|급료|주급'
).split('|')
RX = re.compile(r'(?<![가-힣])('+'|'.join(sorted(TERMS, key=len, reverse=True))+
                r')(?=$|[^가-힣]|(?:은|는|이|가|을|를|로|으로|에|만|과|와|도|들|의|에서|부터|까지|마다|할|하면|해서|하고|합니다|했습니다|하지|할지)(?![가-힣]))')

class HTMLText(HTMLParser):
    def __init__(self):
        super().__init__()
        self.records = []
    def handle_data(self, data):
        self.records.append((self.getpos()[0], data))
    def handle_starttag(self, tag, attrs):
        self.records.extend((self.getpos()[0], val) for key,val in attrs
                            if val and key in {'aria-label','title','alt','placeholder'})

root=Path(sys.argv[1])
w=csv.writer(sys.stdout, delimiter='\t', lineterminator='\n')
w.writerow(['term', 'location', 'fragment', 'line'])
count=Counter()
for p in [root/'index.html',*sorted((root/'js').glob('*.js'))]:
    s=p.read_text()
    lines=s.splitlines()
    if p.suffix=='.html':
        parser=HTMLText();parser.feed(s);records=parser.records
    else:
        starts=[0]+[m.end() for m in re.finditer('\n', s)]
        records=((bisect_right(starts,pos),v) for pos,t,v in
                 JavascriptLexer().get_tokens_unprocessed(s)
                 if t in String and t not in (String.Regex,String.Interpol))
    for start,fragment in records:
        for m in RX.finditer(fragment):
            term=m[1]; line=start+fragment[:m.start()].count('\n')
            w.writerow([term,f'{p.relative_to(root)}:{line}',fragment.replace('\n',' '),lines[line-1].strip()])
            count[term]+=1
for t in TERMS:
    print(f'{t}\t{count[t]}',file=sys.stderr)
