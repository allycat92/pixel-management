"""Supplement to unchanged D31 counts. Use D31 capture root as input."""
from argparse import ArgumentParser
from collections import Counter, defaultdict
from itertools import combinations
from pathlib import Path
import json

ARMS = ('off', 'base')


def classify(r):
    t = r.get('title') or ''
    k = r.get('kicker') or ''
    if r.get('special') != 'dialog' or not r.get('captain'):
        return None
    if t.startswith('영입 과제 — '):
        return '시기 공개'
    if t.startswith('이야기 의뢰: '):
        return '속삭임 이야기 의뢰'
    if r.get('fork') or t.startswith('갈림길'):
        return '갈림길'
    if t.endswith(' 합류'):
        return '합류'
    if t.startswith('영입 의뢰: '):
        return '영입 의뢰 게시'
    if t.endswith(' — 완료'):
        return '영입 의뢰 장 완료'
    if k.endswith(' 통과') and '시험' in k:
        return '시험 단계 통과'
    if k.startswith('영입 ') and '시험' in k:
        return '시험 방문'
    if '영입 이야기' in k:
        return '영입 이야기 단계'
    if r.get('k') == '대화:대장 방문':
        return '대장 방문'
    return '기타 대장 대화'


def fmt(x):
    a, s, d = x
    return f'{a} #{s} D{d}'


def grouped(rec, inc_phase, inc_whisper):
    p = defaultdict(set)
    for r in rec['source']:
        k = classify(r)
        if not k or (k == '시기 공개' and not inc_phase) or (k == '속삭임 이야기 의뢰' and not inc_whisper):
            continue
        p[r['captain']].add(k)
    return p


def sorted_top(ctr, ex, n=10):
    return [{'k': list(k) if isinstance(k, tuple) else k, 'days': v, 'example': fmt(ex[k])}
            for k, v in sorted(ctr.items(), key=lambda kv: (-kv[1], kv[0]))[:n]]


def read(root):
    def g():
        for a in ARMS:
            for i in range(1, 49):
                j = json.loads((root / a / f'{i}.json').read_text())
                assert (j['arm'], j['seed'], j['resolve']) == (a, i, 'battle')
                for d in j['log']:
                    if d['day'] <= 400:
                        yield (a, i, d['day']), d
    fields = ('all_labeled', 'exclude_phase', 'individual_recruit')
    policies = ((True, True), (False, True), (False, False))
    arm = {a: Counter() for a in ARMS}
    by_case = {p: Counter() for p in fields}
    type_examples = {p: {} for p in fields}
    people = Counter()
    people_examples = {}
    cat_counts = {a: Counter() for a in ARMS}
    cap_notes = {a: Counter() for a in ARMS}
    noncap_tail = {a: Counter() for a in ARMS}
    noncap_all = {a: Counter() for a in ARMS}
    samples = {}
    cap_max_example = {p: None for p in fields}

    for pos, day in g():
        a = pos[0]
        arm[a]['days'] += 1
        if len(day['windows']) >= 10:
            arm[a]['tail'] += 1
        for r in day['source']:
            c = classify(r)
            if c:
                cat_counts[a][c] += 1
        for w in day['windows']:
            if not any(classify(day['source'][i]) for i in w['parts']):
                noncap_all[a][w['k']] += 1
                if len(day['windows']) >= 10:
                    noncap_tail[a][w['k']] += 1
        for tag, mode in zip(fields, policies):
            p = grouped(day, *mode)
            if len(p) > arm[a][tag + '_max']:
                arm[a][tag + '_max'] = len(p)
            if len(p) < 2:
                continue
            arm[a][tag] += 1
            if len(day['windows']) >= 10:
                arm[a][tag + '_tail'] += 1
            max_entry = cap_max_example[tag]
            if max_entry is None or len(p) > max_entry['actors']:
                cap_max_example[tag] = {'actors': len(p), 'example': fmt(pos), 'roles': {x:sorted(y) for x,y in p.items()}}
            this_type_pairs = set()
            for k, v in combinations(sorted(p), 2):
                for c in p[k]:
                    for d in p[v]:
                        this_type_pairs.add(tuple(sorted((c, d))))
                if tag == 'individual_recruit':
                    people[(k, v)] += 1
                    people_examples.setdefault((k, v), pos)
            for k in this_type_pairs:
                by_case[tag][k] += 1
                type_examples[tag].setdefault(k, pos)
            if tag == 'exclude_phase':
                key = 'has_whisper' if any('속삭임 이야기 의뢰' in x for x in p.values()) else 'no_whisper'
                cap_notes[a][key] += 1
                if key not in samples:
                    samples[key] = []
                if len(samples[key]) < 8:
                    samples[key].append({'example': fmt(pos), 'roles': {x: sorted(y) for x,y in p.items()},
                                         'raw': [{x:r.get(x) for x in ('captain','title','kicker','fork')} for r in day['source'] if classify(r)],
                                         'windows':len(day['windows'])})
    for a in ARMS:
        for tag in fields:
            for k in (tag, tag + '_tail', tag + '_max'):
                arm[a][k] += 0
    return {'arms':arm,'counts':cat_counts,'phase_excluded_notes':cap_notes,
            'role_pairs': {p: sorted_top(by_case[p],type_examples[p]) for p in fields},
            'actor_pairs': sorted_top(people,people_examples),'max_examples':cap_max_example,'samples':samples,
            'noncaptain_tail':{a:noncap_tail[a].most_common(16) for a in ARMS},
            'noncaptain_all':{a:noncap_all[a].most_common(16) for a in ARMS}}


def paired(before, after):
    result = {}
    for a in ARMS:
        days = [0, 0, 0, 0, 0]
        for i in range(1, 49):
            rows = [json.loads((r / a / f'{i}.json').read_text())['log'] for r in (before, after)]
            old, new = ({d['day']: d for d in seq if d['day'] <= 400} for seq in rows)
            shared = sorted(old.keys() & new.keys())
            days[0] += len(shared)
            for idx, group in enumerate((old, new), 1):
                days[idx] += sum(len(group[d]['windows']) >= 10 for d in shared)
                days[idx+2] += sum(len(grouped(group[d], False, False)) > 1 for d in shared)
        result[a] = dict(zip(('common_days','tail_before','tail_after','overlap_before','overlap_after'),days))
    return result


if __name__ == '__main__':
    p = ArgumentParser(description=__doc__)
    p.add_argument('root',type=Path)
    p.add_argument('--prior',type=Path)
    args=p.parse_args()
    data=read(args.root)
    if args.prior:
        data['paired_calendar']=paired(args.prior,args.root)
    print(json.dumps(data,ensure_ascii=False,indent=2))
