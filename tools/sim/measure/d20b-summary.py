#!/usr/bin/env python3
"""D20b aggregates and fixed-trajectory campaign reward replay."""
import csv
import gzip
import io
import itertools
import json
import math
from pathlib import Path
import random
import statistics
import sys

RANKS = ('C', 'B', 'A', 'S')
MODES = ('battle', 'roll')
KNOBS = (2.25, 1, 0)
SEEDS = tuple(range(1, 49))


def quant(xs, p):
    if not xs:
        return None
    xs = sorted(xs)
    i = (len(xs)-1)*p
    lo = math.floor(i)
    return xs[lo] + (xs[math.ceil(i)]-xs[lo])*(i-lo)


def bootstrap(xs, count=3000):
    if not xs:
        return (None,)*3
    rng = random.Random(20261204)
    draw = [statistics.median(rng.choices(xs, k=len(xs))) for _ in range(count)]
    return statistics.median(xs), quant(draw, .025), quant(draw, .975)


def jsround(x):
    return math.floor(x+.5)


def project(row, mult, audit=False):
    """Replay only report-reputation writes. Do not change the simulated history."""
    rep = row['initial']
    event_index = 0
    crossings = {}
    for day, actual, end in row['samples']:
        for e in row['ledger'][event_index:end]:
            _, before, after, *tag = e
            if audit:
                assert before == rep, (row['seed'], e)
            if tag:
                _, campaign, listed, middle, outcome, original = tag
                amount = listed * mult/2 if campaign and mult != 2 else listed
                adj = (jsround(amount * (1.5 if outcome == 'great' else 1))
                       if outcome in ('success', 'great')
                       else -jsround(amount / middle * (.6 if outcome == 'disaster' else .3)))
                if audit:
                    assert adj == original, (row['seed'], e)
                rep = max(0, rep + adj)
            else:
                rep += after-before
            if audit:
                assert rep == after
        event_index = end
        if audit:
            assert rep == actual
        for rank in RANKS:
            if rep >= row['gates'][rank] and rank not in crossings:
                crossings[rank] = day
    return crossings


def metrics(row):
    for rank in RANKS:
        rank_at = row['rankAt'].get(rank, [None]*4)
        for i, field in ((0,'day'),(2,'level'),(3,'master')):
            yield f'{rank}_{field}', rank_at[i]
    name = (row['ending'] or {}).get('key')
    end = row['endings'].get(name)
    yield 'salvation_day', end[0] if name == 'salvation' and end else None
    for i in range(5):
        yield 'ending_P'+str(i+1), end[1][i]['avg'] if end and len(end[1]) > i else None
        yield 'salvation_P'+str(i+1), end[1][i]['avg'] if name == 'salvation' and end and len(end[1]) > i else None


def pack(path, rows):
    # Compact/reproducible gzip. No deltas are dropped.
    with open(path,'wb') as f, gzip.GzipFile(filename='', mode='wb', fileobj=f, mtime=0) as gz:
        with io.TextIOWrapper(gz, encoding='utf-8') as txt:
            for r in rows:
                txt.write(json.dumps(r, separators=(',', ':'))+'\n')


def save(path, rows):
    with open(path,'w',newline='',encoding='utf-8') as f:
        out = csv.writer(f)
        out.writerows(rows)


def main():
    source, out, baseline = map(Path,sys.argv[1:4])
    out.mkdir(parents=True, exist_ok=True)
    groups = {(m,k):{} for m,k in itertools.product(MODES,KNOBS)}
    for p in sorted(source.glob('*.jsonl')):
        for line in p.read_text().splitlines():
            r = json.loads(line)
            group = groups[r['mode'],r['knob']]
            assert r['seed'] not in group
            group[r['seed']] = r
    for g in groups.values():
        assert tuple(sorted(g)) == SEEDS
    stats=[('mode','knob','metric','n','median','p10','p90','paired_n','paired_median','ci_lo','ci_hi')]
    cases=[('mode','knob','exp_multiplier','rank','n_reached','day_median','day_p10','day_p90','paired_vs_K0_n','delta_median','ci_lo','ci_hi','at_least_plus15','at_least_plus30','censored')]
    grid=[('mode','knob','exp_multiplier','confirmed_plus15','confirmed_plus30','unknown_plus15','unknown_plus30','reached_A','median_A_only_reached')]
    seeds_out=[('mode','knob','exp_multiplier','seed','C','B','A','S','stop_day','A_delta_vs_K0')]
    for (m,k), group in groups.items():
        rows = [group[i] for i in SEEDS]
        for r in rows:
            replay = project(r,2,audit=True)
            assert replay == {a:v[0] for a,v in r['rankAt'].items()}, (m,k,r['seed'])
        if k == 2.25:
            arch = baseline / f'{m}-K0.jsonl.gz'
            with gzip.open(arch,'rt') as f:
                prior={r['seed']:r for l in f if (r:=json.loads(l))['seed'] in SEEDS}
            assert tuple(sorted(prior))==SEEDS
            for r in rows:
                p = prior[r['seed']]
                assert (r['rankAt'],r['ending'],r['day'],r['calDay'])==(p['rankAt'],p['ending'],p['day'],p['calDay']), (m,r['seed'])
                end = p['snap'].get('ending')
                key = (r['ending'] or {}).get('key')
                if end:
                    assert [c['avg'] for c in end['units']]==[c['avg'] for c in r['endings'][key][1]]
        pack(out/f'{m}-{k}.jsonl.gz',rows)
        measured={i:dict(metrics(group[i])) for i in SEEDS}
        old={i:dict(metrics(groups[m,2.25][i])) for i in SEEDS}
        for field in measured[1]:
            xs = [col[field] for col in measured.values() if col[field] is not None]
            deltas = [measured[i][field]-old[i][field] for i in SEEDS
                      if measured[i][field] is not None and old[i][field] is not None]
            stats.append((m,k,field,len(xs),quant(xs,.5),quant(xs,.1),quant(xs,.9),len(deltas),*bootstrap(deltas)))
        def thresholds(rank, projected, wanted):
            passed=unknown=0
            for r, p in zip(rows, projected):
                base = old[r['seed']][rank+'_day']
                step = p.get(rank)
                if base is None:
                    unknown += 1
                elif step is not None:
                    passed += step-base >= wanted
                elif r['samples'][-1][0] >= base+wanted:
                    passed += 1  # threshold still not hit by the target date
                else:
                    unknown += 1
            return passed, unknown
        for j in range(200,-1,-1):
            mult=j/100
            projected=[project(r,mult) for r in rows]
            p15,u15=thresholds('A',projected,15);p30,u30=thresholds('A',projected,30)
            values=[p['A'] for p in projected if 'A' in p]
            grid.append((m,k,mult,p15,p30,u15,u30,len(values),quant(values,.5)))
            if j not in (200,100,50,0):
                continue
            for r,p in zip(rows,projected):
                v=p.get('A'); base=old[r['seed']]['A_day']
                seeds_out.append((m,k,mult,r['seed'],*(p.get(key) for key in RANKS),r['samples'][-1][0],None if v is None or base is None else v-base))
            for rank in RANKS:
                xs=[p[rank] for p in projected if rank in p]
                delta=[p[rank]-old[r['seed']][rank+'_day'] for r,p in zip(rows,projected)
                       if rank in p and old[r['seed']][rank+'_day'] is not None]
                cases.append((m,k,mult,rank,len(xs),quant(xs,.5),quant(xs,.1),quant(xs,.9),
                              len(delta),*bootstrap(delta),thresholds(rank,projected,15)[0],
                              thresholds(rank,projected,30)[0],len(SEEDS)-len(xs)))
    for name, rows in [('actual',stats),('fixed-trajectory',cases),('a-target-grid',grid),('seed-crossings',seeds_out)]:
        save(out/(name+'.csv'),rows)


if __name__ == '__main__':
    main()
