#!/usr/bin/env python3
"""L1 trial-lines JSON validator.
usage: python3 L1-validate.py <L1-trial-lines.json> <js/content.js | captains.json>
(a .js path is read through node: needs `node` on PATH; js/ is only read, never changed)"""
import json,re,sys,subprocess
jp=sys.argv[1]; cp=sys.argv[2]
errs=[]
D=json.load(open(jp,encoding='utf-8'))   # parse check
if cp.endswith('.js'):
    prog=("const fs=require('fs');const f=new Function(fs.readFileSync(process.argv[1],'utf8')+"
          "';return CAPTAINS;');const C=f();const o={};for(const k in C)if(C[k].chapters)o[k]=C[k];"
          "process.stdout.write(JSON.stringify(o));")
    C=json.loads(subprocess.check_output(['node','-e',prog,cp]))
else:
    C=json.load(open(cp,encoding='utf-8'))
want=set(C)
if set(D)!=want: errs.append(f"keys mismatch: missing={sorted(want-set(D))} extra={sorted(set(D)-want)}")
HANGUL=re.compile(r'[가-힣]')
lines=0
for k,c in C.items():
    e=D.get(k)
    if not e: continue
    if set(e)!={'trial','relax','fail'}: errs.append(f"{k}: fields {sorted(e)}")
    t=e.get('trial',[])
    if len(t)!=len(c['chapters']): errs.append(f"{k}: trial len {len(t)} != chapters {len(c['chapters'])}")
    for i,l in enumerate(t):
        lines+=1
        if not(isinstance(l,list) and len(l)==2): errs.append(f"{k}[{i}]: shape"); continue
        sp,tx=l
        if not isinstance(tx,str) or not tx.strip(): errs.append(f"{k}[{i}]: empty text"); continue
        if sp is None:
            if c['name'] not in tx: errs.append(f"{k}[{i}]: narration lacks name")
            if not tx.rstrip().endswith('습니다.'): errs.append(f"{k}[{i}]: narration not 습니다체")
        elif sp!=c['name']: errs.append(f"{k}[{i}]: speaker {sp!r} != {c['name']!r}")
        if len(tx)>70: errs.append(f"{k}[{i}]: {len(tx)} chars >70")
        for m in re.finditer(r'\}',tx):
            nxt=tx[m.end():m.end()+1]
            if nxt and HANGUL.match(nxt): errs.append(f"{k}[{i}]: hangul right after }}: …{tx[max(0,m.end()-3):m.end()+3]}")
        for ph in re.findall(r'\{[^}]*\}',tx):
            if ph not in('{의뢰}','{지방}'): errs.append(f"{k}[{i}]: unknown placeholder {ph}")
        if re.search(r'출격 없이|물자를 보내',tx): errs.append(f"{k}[{i}]: banned phrase")
    for f in('relax','fail'):
        v=e.get(f)
        if not isinstance(v,str) or not v.strip(): errs.append(f"{k}.{f}: empty")
        elif len(v)>40: errs.append(f"{k}.{f}: {len(v)} chars >40")
        elif '{' in v: errs.append(f"{k}.{f}: placeholder in {f}")
mx=max(len(l[1]) for e in D.values() for l in e['trial'])
print(f"captains={len(D)} trial_lines={lines} max_trial_len={mx} max_relax={max(len(e['relax']) for e in D.values())} max_fail={max(len(e['fail']) for e in D.values())}")
if errs:
    print("ERRORS:"); [print(' ',x) for x in errs]; print("RESULT: FAIL"); sys.exit(1)
print("RESULT: PASS")
