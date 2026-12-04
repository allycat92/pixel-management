#!/usr/bin/env python3
"""Resume D21c, preserving complete seeds even from an interrupted shard."""
import concurrent.futures, json, subprocess, sys
from pathlib import Path
root=Path(__file__).resolve().parents[3]
out=Path(sys.argv[1]).resolve();out.mkdir(parents=True,exist_ok=True)
jobs=int(sys.argv[2]) if len(sys.argv)>2 else 9
script=root/'tools/sim/measure/d21c-facilities.cjs'
def run(item):
 mode,arm,idx=item
 seeds=list(range(idx*4+1,idx*4+5))
 base=out/f'{mode}-{arm}-{idx}'
 ready=base.with_suffix('.jsonl');part=base.with_suffix('.part');err=base.with_suffix('.log')
 def valid(file):
  kept={}
  for line in file.read_bytes().splitlines() if file.exists() else ():
   try:r=json.loads(line)
   except (json.JSONDecodeError,UnicodeDecodeError):continue
   if r.get('seed') in seeds and r.get('mode')==mode and r.get('arm')==arm and r.get('version')==3 and len(r.get('botHash',''))==64 and r.get('facilityDaily'):
    kept[r['seed']]=line+b'\n'
  return kept
 good=valid(ready)
 if set(good)==set(seeds):return True
 good.update(valid(part))
 missing=[i for i in seeds if i not in good]
 part.write_bytes(b''.join(good[i] for i in sorted(good)))
 if missing:
  with part.open('ab') as log,err.open('ab') as e:
   p=subprocess.run(['node',str(script),mode,arm,','.join(map(str,missing))],cwd=root,stdout=log,stderr=e)
  if p.returncode!=0:return False
 good=valid(part)
 if set(good)!=set(seeds):return False
 part.write_bytes(b''.join(good[i] for i in seeds));part.replace(ready)
 return True
items=[(m,a,i) for i in range(12) for m,arms in [
 ('battle',['F0','F0r','F1','F1old']+(['F1noinf','F1notr'] if i<4 else [])),
 ('roll',['F0','F0r','F1','F1old'])] for a in arms]
with concurrent.futures.ThreadPoolExecutor(max_workers=jobs) as pool:
 good=sum(pool.map(run,items))
print(f'{good}/{len(items)} shards complete')
sys.exit(good!=len(items))
