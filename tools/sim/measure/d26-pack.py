#!/usr/bin/env python3
"""Package D26 evidence. Refuse silently truncated/duplicate campaign shards."""
import argparse
from pathlib import Path
import gzip, hashlib, json, re, shutil, subprocess, sys
p=argparse.ArgumentParser()
p.add_argument('out',type=Path,help='raw campaign directory')
p.add_argument('gates',type=Path)
p.add_argument('dest',type=Path)
a=p.parse_args()
a.dest.mkdir(parents=True,exist_ok=True)
arms='P5 P6 P8 P8x45 P8x55 P8x60 P8ramp P8d14 P8d28 P8rep1'.split()
for mode,w in [('battle',1),('roll',1),('roll',2)]:
    rows=[]
    for arm in arms:
        by={}
        for f in a.out.glob(f'{mode}-w{w}-{arm}-*.jsonl'):
            for l in f.read_text().splitlines():
                x=json.loads(l)
                assert (x['mode'],x['week'],x['arm'])==(mode,w,arm)
                assert x['seed'] not in by
                by[x['seed']]=l
        assert sorted(by)==list(range(1,49)),(mode,w,arm,len(by))
        rows.extend(by[s] for s in sorted(by))
    target=a.dest/f'{mode}-w{w}.jsonl.gz'
    target.write_bytes(gzip.compress(('\n'.join(rows)+'\n').encode(),mtime=0,compresslevel=9))
    assert len(gzip.decompress(target.read_bytes()).splitlines())==480
for f in ['boot.jsonl','rep-fixture.jsonl']:
    shutil.copyfile(a.out/f,a.dest/f)
with (a.dest/'tables.md').open('w') as fp:
    subprocess.run([sys.executable,str(Path(__file__).with_name('d26-summary.py')),str(a.out),'--json',str(a.dest/'summary.json')],stdout=fp,check=True)
gates=['off','off-shadow','p5','p6','p8','shadow','battle','endings-off','endings-unit','endings-both','endings-pace','fx','world','export']
with (a.dest/'gates.txt').open('w') as f:
    for name in gates:
        rc=(a.gates/f'{name}.exit').read_text().strip()
        lines=(a.gates/f'{name}.log').read_text().splitlines()
        sanitized=[l for l in lines if not any(s in l for s in ['/workspace/','/tmp/','/home/agent/'])]
        f.write(f'=== {name} (exit={rc}) ===\n')
        f.write('\n'.join(sanitized)+'\n\n')
with (a.dest/'SHA256SUMS').open('w') as fp:
    for f in sorted(a.dest.iterdir()):
        if f.name=='SHA256SUMS' or not f.is_file():continue
        fp.write(f'{hashlib.sha256(f.read_bytes()).hexdigest()}  {f.name}\n')
