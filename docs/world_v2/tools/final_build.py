#!/usr/bin/env python3
"""Erden v2 FINAL: design1 base + design2 grafts + judge fixes A-G.
usage: python3 final_build.py OUTDIR   (OUTDIR = .../worldv2/final)
writes OUTDIR/world_v2.json and tools/_label.npy (+ _label_keys.json) for render.py
and prints a validation report (exit 1 on any error)."""
import copy, json, math, os, sys
from collections import Counter, defaultdict, deque
import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import geo, lore, places          # design1 data (copied); patched below, originals untouched
from overrides import *           # noqa: F401,F403  final decisions (fixes + grafts)

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
W, H = geo.W, geo.H

# ───────────────────────── 1. geometry patches ─────────────────────────
P = []
for p in geo.P:
    k, short, name, region, terrain, owner, x, y, ex = p
    ex = dict(ex)
    owner = OWNER_CHANGES.get(k, owner)
    P.append((k, short, name, region, terrain, owner, x, y, ex))
ISLANDS = [ISLAND_RESIZE.get((cx, cy, rx, ry), (cx, cy, rx, ry)) for cx, cy, rx, ry in geo.ISLANDS]
for k, (x, y) in POS_CHANGES.items():
    i = next(i for i, p in enumerate(P) if p[0] == k)
    P[i] = P[i][:6] + (x, y, P[i][8])

mask_img = Image.new('L', (W, H), 0)
ImageDraw.Draw(mask_img).polygon(geo.CONTINENT, fill=1)
main = np.array(mask_img, dtype=bool)
yy, xx = np.mgrid[0:H, 0:W]
isl = np.zeros((H, W), dtype=bool)
for cx, cy, rx, ry in ISLANDS:
    isl |= ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2 <= 1.0
keys = [p[0] for p in P]
KI = {k: i for i, k in enumerate(keys)}
pos = np.array([[p[6], p[7]] for p in P], dtype=float)
is_island = np.array([bool(p[8].get('island')) for p in P])

def noise(x, y):
    return (np.sin(x * 0.21 + y * 0.13) + np.sin(x * 0.07 - y * 0.19) * 1.3 + np.sin((x + y) * 0.33) * 0.6) * 3.2
nx = noise(xx, yy)
label = -np.ones((H, W), dtype=int)
for land, sel in ((main & ~isl, ~is_island), (isl, is_island)):
    idx = np.where(sel)[0]
    dist = np.stack([np.hypot(xx - pos[i, 0], yy - pos[i, 1]) for i in idx])
    dist = dist + nx[None] * (np.arange(len(idx))[:, None, None] % 3 - 1) * 0.5
    best = idx[np.argmin(dist, axis=0)]
    label[land] = best[land]

edge = Counter()
for a, b in ((label[:, :-1], label[:, 1:]), (label[:-1, :], label[1:, :])):
    m = (a >= 0) & (b >= 0) & (a != b)
    for u, v in zip(a[m], b[m]):
        edge[(min(u, v), max(u, v))] += 1
adj = {k: set() for k in keys}
for (u, v), n in edge.items():
    if n >= 4:
        adj[keys[u]].add(keys[v]); adj[keys[v]].add(keys[u])
errors, notes = [], []
for a, b in CUT_EDGES:
    if b not in adj[a]:
        errors.append(f'cut edge {a}-{b} is not a land border')
    adj[a].discard(b); adj[b].discard(a)
for a, b in geo.SEA_LANES:
    adj[a].add(b); adj[b].add(a)
area = Counter(label[label >= 0].ravel().tolist())

def bfs(src, graph):
    d = {s: 0 for s in src}; q = deque(src)
    while q:
        u = q.popleft()
        for v in sorted(graph[u]):
            if v not in d:
                d[v] = d[u] + 1; q.append(v)
    return d
home = 'royal'
hops = bfs([home], adj)

# ───────────────────────── 2. provinces ─────────────────────────
PT = dict(places.PROV_TEXT); PT.update(PROV_TEXT_CHANGES)
LMS = {}
for k, name, prov, owner_fx, guild, reinf, cal in places.LANDMARKS:
    LMS[k] = {'key': k, 'name': name, 'province': prov, 'text': {'owner': owner_fx, 'guild': guild, 'reinforce': reinf, 'calamityHeld': cal}}
for k, v in LANDMARK_TEXT_CHANGES.items():
    LMS[k]['text'].update(v)
for k, fx in LANDMARK_FX.items():
    if k not in LMS: errors.append(f'fx for unknown landmark {k}'); continue
    LMS[k].update(fx)
for k in LMS:
    if k not in LANDMARK_FX: errors.append(f'landmark {k} has no typed effect')

SEAL_SITE = {s['site']: s['key'] for s in lore.SEALS}
CAP_OF = {d['capital']: f for f, d in lore.FACTIONS.items() if d.get('tier') in ('major', 'minor')}
provs = []
for i, p in enumerate(P):
    k, short, name, region, terrain, owner, x, y, ex = p
    t = min(5, math.floor(hops[k] * 0.62))
    t = max(t, places.TIER_MIN.get(k, 0))
    if k in SEAL_SITE: t = max(t, 4 if k not in ('mist',) else 2)
    if k in places.OLD_TIERS: t = places.OLD_TIERS[k]
    if k in TIER_OVERRIDES: t = TIER_OVERRIDES[k]
    desc, pl = PT.get(k, (None, None))
    if desc is None: errors.append(f'no text for {k}')
    lmk = [l for l, v in LMS.items() if v['province'] == k]
    provs.append({
        'id': k, 'name': name, 'short': short, 'region': region, 'terrain': terrain, 'owner': owner,
        'capital': CAP_OF.get(k), 'landmark': lmk[0] if lmk else None, 'landmarks': lmk,
        'seal': SEAL_SITE.get(k), 'gate': bool(ex.get('gate')), 'home': k == home, 'island': bool(ex.get('island')),
        'oldKey': bool(ex.get('old')), 'pass': PASS_OF.get(k),
        'neighbours': sorted(adj[k]), 'x': int(round(p[6])), 'y': int(round(p[7])), 'hops': hops.get(k), 'tier': t,
        'areaPx': int(area.get(i, 0)), 'desc': desc, 'places': pl,
    })
PK = {p['id']: p for p in provs}
N = len(provs)
HALF = math.ceil(N / 2)
owners = Counter(p['owner'] for p in provs)
regions = defaultdict(list)
for p in provs: regions[p['region']].append(p['id'])

# ───────────────────────── 3. factions / lore patches ─────────────────────────
F = copy.deepcopy(lore.FACTIONS)
for f, patch in FACTION_PATCH.items():
    for k, v in patch.items():
        if k == 'doctrine': F[f]['doctrine'].update(v)
        else: F[f][k] = v
for f in F:
    if F[f].get('tier') in ('major', 'minor'):
        F[f]['startProvinces'] = owners[f]
        F[f]['startProvinceIds'] = sorted(p['id'] for p in provs if p['owner'] == f)
SEALS = copy.deepcopy(lore.SEALS)
for s in SEALS:
    s.update(SEAL_PATCH.get(s['key'], {}))
ERAS = copy.deepcopy(lore.ERAS)
for e in ERAS:
    for t in e['truths']:
        t['text'] = t['text'].replace(OLD_PROPHECY_TAIL, NEW_PROPHECY_TAIL)
ERAS_BY = {e['key']: e for e in ERAS}
for key, truth in ERA_TRUTH_ADD:
    ERAS_BY[key]['truths'].append(truth)
for key, txt in ERA_PUBLIC_APPEND.items():
    ERAS_BY[key]['public'] += ' ' + txt
hints = [h.replace('「닫힌 문이 다시 울리리라.」', '「' + NEW_PROPHECY_TAIL + '」') for h in lore.ANGEL_HINTS]

# re-homing with tier fix (graft 1)
REHOME = []
for kind, cid, ch, old, new, note in places.REHOME:
    if (kind, cid, ch) in REHOME_RETARGET:
        new, note = REHOME_RETARGET[(kind, cid, ch)]
    REHOME.append({'kind': kind, 'id': cid, 'chapter': ch, 'old': old, 'new': new, 'oldTier': places.OLD_TIERS.get(old), 'newTier': PK[new]['tier'] if new in PK else None, 'note': note})

# ───────────────────────── 4. assemble JSON ─────────────────────────
living = [f for f, d in F.items() if d.get('tier') in ('major', 'minor')]
radj = defaultdict(set)
for p in provs:
    for q in p['neighbours']:
        if PK[q]['region'] != p['region']: radj[p['region']].add(PK[q]['region'])
REG = {}
for k, v in places.REGIONS.items():
    REG[k] = {**v, **REGION_PATCH.get(k, {}), 'provinces': regions[k], 'count': len(regions[k]), 'borders': sorted(radj[k]),
              'startOwners': dict(Counter(PK[q]['owner'] for q in regions[k]))}

world = {
    'meta': {**lore.META, 'version': 'final (design1 base + design2 grafts + judge fixes)', 'date': '2026-11-30',
             'sources': ['worldv2/design1', 'worldv2/design2', 'docs/plans/roadmap_answers_2026-11-30.md']},
    'rules': RULES(N, HALF),
    'eras': ERAS,
    'angels': {'wings': lore.ANGELS, 'hints': hints, 'prophecy': PROPHECY, 'goodPath': ANGEL_GOOD_PATH},
    'seals': SEALS, 'heavenGate': lore.HEAVEN_GATE,
    'tiebreaker': TIEBREAKER,
    'factions': {f: F[f] for f in F if F[f].get('tier') in ('major', 'minor', 'neutral')},
    'calamities': {f: F[f] for f in F if F[f].get('tier') == 'calamity'},
    'scourges': {f: F[f] for f in F if F[f].get('tier') == 'scourge'},
    'cults': {f: F[f] for f in F if F[f].get('tier') == 'cult'},
    'lightHost': F['light'],
    'initialRelations': {**lore.INITIAL_RELATIONS, **RELATION_CHANGES},
    'initialWars': lore.INITIAL_WARS,
    'capitals': {f: F[f]['capital'] for f in living},
    'evilPath': EVIL_PATH,
    'endings': ENDINGS,
    'totalWar': TOTAL_WAR,
    'regions': REG,
    'passes': PASSES,
    'cutEdges': [list(e) for e in CUT_EDGES],
    'seaLanes': [list(e) for e in geo.SEA_LANES],
    'map': {'size': [W, H], 'continent': geo.CONTINENT, 'islands': ISLANDS, 'minClickRadius': 14},
    'provinces': provs,
    'landmarks': LMS,
    'iconTypes': ICON_TYPES,
    'rehome': REHOME,
    'captainChallengeNotes': places.CAPTAIN_CHALLENGE_NOTES,
    'art': ART,
    'ownerDecisions': OWNER_DECISIONS,
    'stats': {'provinces': N, 'conquestAt': HALF, 'owners': dict(owners), 'regions': {k: len(v) for k, v in regions.items()},
              'landmarks': len(LMS), 'seals': len(SEALS), 'livingFactions': len(living), 'maxHops': max(hops.values())},
}

# ───────────────────────── 5. validation ─────────────────────────
V = []
def check(ok, msg):
    V.append(('ok ' if ok else 'ERR') + ' ' + msg)
    if not ok: errors.append(msg)
ids = [p['id'] for p in provs]
check(N >= 80, f'province count {N} >= 80')
check(len(set(ids)) == N, 'province ids unique')
names = [p['name'] for p in provs]
dup = [n for n, c in Counter(names).items() if c > 1]
check(not dup, f'province names unique {dup or ""}')
shorts = [p['short'] for p in provs]
dups = [n for n, c in Counter(shorts).items() if c > 1]
check(not dups, f'province short labels unique {dups or ""}')
lmn = [l['name'] for l in LMS.values()]
check(len(set(lmn)) == len(lmn), 'landmark names unique')
check(len({s['name'] for s in SEALS}) == len(SEALS), 'seal names unique')
fnames = [d['name'] for d in F.values()]
check(len(set(fnames)) == len(fnames), 'faction/calamity/cult names unique')
asym = [(a, b) for a in PK for b in PK[a]['neighbours'] if a not in PK.get(b, {}).get('neighbours', [])]
check(not asym, f'adjacency symmetric {asym[:5] or ""}')
check(all(b in PK for a in PK for b in PK[a]['neighbours']), 'all neighbours exist')
check(all(a not in PK[a]['neighbours'] for a in PK), 'no self-adjacency')
check(len(hops) == N, f'connected from royal (reached {len(hops)}/{N}, max hops {max(hops.values())})')
iso = [k for k in PK if not PK[k]['neighbours']]
check(not iso, 'no isolated province')
for f in living:
    c = F[f]['capital']
    check(c in PK and PK[c]['owner'] == f, f'capital {f} -> {c} owned by {f}')
check(all(sum(1 for p in provs if p['capital'] == f) == 1 for f in living), 'one capital per living faction')
for s in SEALS:
    site_ok = s['site'] in PK
    check(site_ok, f"seal {s['key']} site {s['site']} exists")
    if s['keepers']:
        ok = all(k in F and F[k]['tier'] in ('major', 'minor') for k in s['keepers'])
        own_ok = PK[s['site']]['owner'] in s['keepers'] if site_ok else False
        check(ok and own_ok, f"seal {s['key']} guardian {s['keepers']} (site owner {PK[s['site']]['owner']})")
    else:
        check(s['grade'] == 'lesser' and s.get('guardianNote'), f"seal {s['key']} has no guardian faction -> documented exception")
check(lore.HEAVEN_GATE['site'] in PK and PK[lore.HEAVEN_GATE['site']]['gate'], 'heaven gate site')
great = [s for s in SEALS if s['grade'] == 'great']
majors = [f for f in living if F[f]['tier'] == 'major']
check(all(any(f in s['keepers'] for s in great) for f in majors), 'every major faction keeps a great seal')
for f, d in F.items():
    if d.get('tier') == 'calamity':
        check(d['lair'] in PK and PK[d['lair']]['seal'] == d['seal'], f'calamity {f} lair {d["lair"]} = its seal site')
check(F['demons']['lair'] in regions['fogswamp'], 'demons only from the Fog Swamp')
check(all(sd.get('fallbackUntilRelease') != 'demons' for sd in SEALS), 'no seal falls back to demons (answer 5: demons only from the Fog Swamp)')
check(all(PK[l['province']] for l in LMS.values()), 'landmark provinces exist')
for k, l in LMS.items():
    check(l.get('icon') in ICON_TYPES, f'landmark {k} icon type') if l.get('icon') not in ICON_TYPES else None
check(all(l.get('icon') in ICON_TYPES for l in LMS.values()), f'all {len(LMS)} landmarks have a shared icon type ({len(ICON_TYPES)} types)')
rels = world['initialRelations']
miss = [(a, b) for i, a in enumerate(living) for b in living[i + 1:] if f'{a}|{b}' not in rels and f'{b}|{a}' not in rels]
check(not miss, f'all {len(living) * (len(living) - 1) // 2} living-faction pairs have a starting relation')
for a, b in lore.INITIAL_WARS:
    ok = any(p['owner'] == a and any(PK[q]['owner'] == b for q in p['neighbours']) for p in provs)
    check(ok, f'starting war {a}-{b} shares a border')
def fdist(a, b):
    d = bfs([p['id'] for p in provs if p['owner'] == a], adj)
    return min(d[p['id']] for p in provs if p['owner'] == b)
for f in living:
    for t in F[f]['doctrine'].get('targets', {}):
        dd = fdist(f, t)
        check(dd <= F[f]['doctrine']['reach'], f'doctrine target {f}->{t} reachable (dist {dd} <= reach {F[f]["doctrine"]["reach"]})')
front = lambda a, b: sorted({(p['id'], q) for p in provs if p['owner'] == a for q in p['neighbours'] if PK[q]['owner'] == b})
cf = front('church', 'elves')
check(len(cf) >= 2, f'church-elves front pairs {len(cf)} {cf}')
ccf = front('crown', 'clans')
check(len(ccf) >= 2, f'crown-clans front pairs {len(ccf)} {ccf}')
bad = [r for r in REHOME if r['oldTier'] is not None and r['newTier'] is not None and r['newTier'] > r['oldTier']]
check(not bad, f'rehome: new tier <= old tier for all {len(REHOME)} rows {[(r["id"], r["chapter"], r["old"], r["new"], r["oldTier"], r["newTier"]) for r in bad]}')
check(all(r['new'] in PK for r in REHOME), 'rehome targets exist')
load = Counter(r['new'] for r in REHOME)
check(max(load.values()) <= 4, f'rehome max chapters per province {max(load.values())} ({load.most_common(3)})')
small = sorted((p['areaPx'], p['id']) for p in provs)[:5]
check(small[0][0] >= 600, f'smallest province area {small[0]} (islands enlarged; min click radius 14px also set)')
for r, ps in regions.items():
    check(len(ps) >= 4, f'region {r} has {len(ps)} provinces')
for pz in PASSES:
    for e in pz['edges']:
        check(e[1] in PK[e[0]]['neighbours'], f"pass {pz['name']} edge {e} is an adjacency")
for rg in ('spine', 'frostmarch'):
    entries = sorted({(p['id'], q) for p in provs if p['region'] == rg for q in p['neighbours'] if PK[q]['region'] != rg})
    outside = sorted({e for e in entries if PK[e[1]]['owner'] != PK[e[0]]['owner'] and not (rg == 'spine' and PK[e[1]]['region'] == 'redsand')})
    notes.append(f'{rg} entry edges {len(entries)}; edges from foreign-held provinces (excluding clans redsand interior): {outside}')
check(sum(owners.values()) == N, 'owner counts sum to province count')
check(HALF == world['rules']['conquest']['at'], f'conquest threshold {HALF} = ceil({N}/2)')
tiers = Counter(p['tier'] for p in provs)
notes.append(f'tier histogram {dict(sorted(tiers.items()))}')
notes.append(f'hops histogram {dict(sorted(Counter(hops.values()).items()))}')
notes.append(f'owners {dict(owners)}')
notes.append(f'smallest areas {small}')
notes.append(f'rehome busiest {load.most_common(6)}')
deg = sorted((len(p['neighbours']), p['id']) for p in provs)
notes.append(f'degree min {deg[:4]} max {deg[-3:]}')

world = apply_text_fixes(world)   # review fixes (overrides.TEXT_FIXES)
json.dump(world, open(os.path.join(OUT, 'world_v2.json'), 'w'), ensure_ascii=False, indent=1)
np.save(os.path.join(HERE, '_label.npy'), label)
json.dump({'keys': keys, 'islands': ISLANDS}, open(os.path.join(HERE, '_label_keys.json'), 'w'))

print('\n'.join(V))
print('--- notes')
print('\n'.join(notes))
if errors:
    print('--- ERRORS'); print('\n'.join(errors)); sys.exit(1)
print(f'VALID: {N} provinces, {len(REG)} regions, {len(living)} living factions, {len(SEALS)} seals + heaven gate, {len(LMS)} landmarks, conquest at {HALF}')
