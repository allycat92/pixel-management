#!/usr/bin/env python3
# b1-summary.py <b1-run 결과 .jsonl> [elv_bm comma list for ★1..14]
import json, sys, statistics as st
from collections import defaultdict
rows = [json.loads(l) for l in open(sys.argv[1]) if l.strip()]
ELV = [int(x) for x in sys.argv[2].split(',')] if len(sys.argv) > 2 else [1,2,3,5,7,9,11,22,30,40,46,52,58,64]  # rule 8 BM_ELV8 (옛 표는 인자로 1,2,3,5,7,9,11,15,18,22,25,29,32,36)
med = lambda a: round(st.median(a), 1) if a else None
def pct(a, b): return f"{a}/{b} ({100*a/b:.0f}%)" if b else "-"
res = rows[0]['res']
print(f"== {sys.argv[1]}  n={len(rows)} res={res}")
ends = defaultdict(list)
for r in rows: ends[r['end'][0]].append(r['end'][1])
print("ends:", {k: (len(v), med(v)) for k, v in ends.items()})
sal = sorted(r['end'][1] for r in rows if r['end'][0] == 'salvation')
if sal: print(f"salvation n={len(sal)} median={med(sal)} p10={sal[len(sal)//10]} p90={sal[min(len(sal)-1, len(sal)*9//10)]}")
for k in 'ABS':
    v = [r['rank'][k] for r in rows if k in r['rank']]
    print(f"rank {k}: n={len(v)} median D{med(v)}")
cal = [r['cal'] for r in rows if r['cal']]
print(f"calamity: n={len(cal)} median D{med(cal)}")
if res == 'battle':
    # ladder
    lad = defaultdict(lambda: defaultdict(list))
    for r in rows:
        for s in r['samples']:
            if 'par' not in s or not s.get('topLv'): continue
            b = int(s['topLv'] // 5 * 5)
            for k, v in s['par'].items(): lad[b][k].append(v)
            lad[b]['cap'].append(s['cap'])
            lad[b]['day'].append(s['d'])
    print("ladder (top company non-captain avg Lv bucket → enemy lv at R thresholds, median; cap star, enemy lv of cap star)")
    print(" Lv   n  day  R1.38  R1.06  R1.00  R0.93  R0.81  cap  capLv")
    for b in sorted(lad):
        L = lad[b]; c = med(L['cap'])
        print(f" {b:>2}+ {len(L['cap']):>3} {med(L['day']):>5} {med(L['p138']):>6} {med(L['p106']):>6} {med(L['p100']):>6} {med(L['p093']):>6} {med(L['p081']):>6} {c:>4} {ELV[int(c)-1] if c else ''}")
    # board composition by phase
    print("board bands (top company R by star), share by day band")
    ph = defaultdict(lambda: [0]*5)
    BANDS = [0.81, 0.93, 1.06, 1.38]
    for r in rows:
        for s in r['samples']:
            if not s.get('R') or 'board' not in s: continue
            p = '001-060' if s['d'] <= 60 else '061-120' if s['d'] <= 120 else '121-180' if s['d'] <= 180 else '181-240' if s['d'] <= 240 else '241+'
            for L in s['board']:
                R = s['R'][L-1]; ph[p][sum(1 for e in BANDS if R >= e)] += 1
    for p in sorted(ph):
        t = sum(ph[p]); print(f" {p}: n={t} " + ' '.join(f"{100*x/t:.0f}%" for x in ph[p]))
    # taken normal contracts
    print("taken normal contracts: by day band → n, median star, win%, band mix")
    tk = defaultdict(list)
    for r in rows:
        for t in r['taken']:
            d = t[0]; p = '001-060' if d <= 60 else '061-120' if d <= 120 else '121-180' if d <= 180 else '181-240' if d <= 240 else '241+'
            tk[p].append(t)
    for p in sorted(tk):
        a = tk[p]; bm = [0]*5
        for t in a: bm[t[2]] += 1
        print(f" {p}: n={len(a)} star~{med([t[1] for t in a])} enemyLv~{med([t[5] for t in a])} win {pct(sum(t[4] for t in a), len(a))} bands {bm}")
    print("win rate by band (normal, all days / day>150)")
    for lim in (0, 150):
        wb = defaultdict(lambda: [0, 0])
        for r in rows:
            for t in r['taken']:
                if t[0] > lim: wb[t[2]][0] += 1; wb[t[2]][1] += t[4]
        print(f"  d>{lim}: " + ' '.join(f"{['무모','열세','백중','우세','압도'][b]} {pct(w[1], w[0])}" for b, w in sorted(wb.items())))
    # finals
    first = [r['finals'][0] for r in rows if r['finals']]
    allf = [f for r in rows for f in r['finals']]
    print(f"kings finals: games with final {len(first)}, first-try win {pct(sum(f['won'] for f in first), len(first))}, all attempts {pct(sum(f['won'] for f in allf), len(allf))}, attempts/game median {med([len(r['finals']) for r in rows if r['finals']])}")
    print(f" first final day median {med([f['d'] for f in first])}, duel company avg Lv median {med([d[4] for f in first for d in f['duels']])}")
    sl = defaultdict(lambda: [0, 0])
    for f in first:
        for d in f['duels']: sl[d[0]][0] += 1; sl[d[0]][1] += d[1]
    print(" first-try duel wins by slot: " + ' '.join(f"{k}:{pct(v[1], v[0])}" for k, v in sorted(sl.items())))
    dall = [d for f in first for d in f['duels']]
    print(f" first-try duels overall {pct(sum(d[1] for d in dall), len(dall))}")
    jn = defaultdict(lambda: [0, 0])
    for f in first:
        if f['raid']: jn[f['joined']][0] += 1; jn[f['joined']][1] += f['raid'][0]
        else: jn[f'{f["joined"]}(no raid)'][0] += 1
    print(" first-try raid by joined: " + ' '.join(f"{k}:{pct(v[1], v[0])}" for k, v in sorted(jn.items(), key=lambda x: str(x[0]))))
    print(f" raid time median {med([f['raid'][3] for f in first if f['raid']])}s, raid heads median {med([f['raid'][4] for f in first if f['raid']])}")
    # duel by company level bucket
    lb = defaultdict(lambda: [0, 0])
    for f in allf:
        for d in f['duels']: b = int(d[4] // 5 * 5); lb[b][0] += 1; lb[b][1] += d[1]
    print(" all duels by company Lv: " + ' '.join(f"{k}+:{pct(v[1], v[0])}" for k, v in sorted(lb.items())))
else:
    first = [r['rollFinal'][0] for r in rows if r['rollFinal']]
    allf = [f for r in rows for f in r['rollFinal']]
    print(f"roll finals: games {len(first)}, first-try win {pct(sum(f['won'] for f in first), len(first))}, all {pct(sum(f['won'] for f in allf), len(allf))}, first chance median {med([f['ch'] for f in first if f['ch'] is not None])}, n members median {med([f['n'] for f in first])}")
    print(f" first final day median {med([f['d'] for f in first])}")
