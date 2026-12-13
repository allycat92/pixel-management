"""iterate concept B: mask -> labels -> diff vs world_v2.json; writes debug.png"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import geo, coast, labels_b
from overrides import POS_CHANGES, ISLAND_RESIZE, CUT_EDGES

# the pre-B3 world (seeds, labels) the moves and the neighbour graph are checked against — see README.md (ref/)
REPO = os.environ.get('B3_REF', os.path.join(HERE, 'ref'))
# concept B seed nudges (<= 15 px)
POS_B = {'whitefang': (82, 30), 'obsidian': (614, 28), 'piratecliff': (522, 310), 'lighthouse': (481, 291), 'sandtemple': (584, 294),
         'windsteppe': (618, 290)}
ISL_B = {0: (301, 342, 26, 11), 1: (370, 342, 31, 12), 2: (237, 331, 23, 12), 3: (451, 331, 23.5, 12), 4: (553, 341, 20, 11.5)}
# ^ B2 rev2: staggered (Harpy Rock and Bell Reef a row higher), rotated in coast.ISLE_ANG, every isle >= 600 px
# ^ final frame (not mapped by T): Red Sail, Treasure, Harpy Rock, Bell Reef, Wreck Isles


EXTRA = {}   # final-frame nudges found by fix_graph() (dx, dy)
if os.path.exists(os.path.join(HERE, 'nudges.json')):
    EXTRA = {k: tuple(v) for k, v in json.load(open(os.path.join(HERE, 'nudges.json'))).items()}


def setup():
    keys = json.load(open(os.path.join(HERE, '_label_keys.json')))['keys']
    P = {p[0]: p for p in geo.P}
    pos = {}
    for k in keys:
        x, y = POS_CHANGES.get(k, (P[k][6], P[k][7]))
        pos[k] = coast.T(*POS_B.get(k, (x, y)))
        if k in EXTRA:
            pos[k] = (pos[k][0] + EXTRA[k][0], pos[k][1] + EXTRA[k][1])
        pos[k] = (round(pos[k][0], 1), round(pos[k][1], 1))
    islands = [ISLAND_RESIZE.get(t, t) for t in geo.ISLANDS]
    islands = [ISL_B.get(i, coast.T(cx, cy) + (rx, ry)) for i, (cx, cy, rx, ry) in enumerate(islands)]
    ik = ['redsail', 'treasure', 'harpyrock', 'bellreef', 'wreckisles']
    for i, k in enumerate(ik):
        pos[k] = islands[i][:2]
    isl_flag = np.array([bool(P[k][8].get('island')) for k in keys])
    W0 = {p['id']: (p['x'], p['y']) for p in json.load(open(os.path.join(REPO, 'world_v2.json')))['provinces']}
    mv = {k: np.hypot(pos[k][0] - W0[k][0], pos[k][1] - W0[k][1]) for k in keys}
    big = {k: round(v, 1) for k, v in mv.items() if v > 15}
    if big: print('SEED MOVES > 15px', big)
    return keys, P, pos, islands, isl_flag


def run(debug=True):
    keys, P, pos, islands, isl_flag = setup()
    posa = np.array([pos[k] for k in keys], float)
    land, isl = coast.build([pos[k] for i, k in enumerate(keys) if not isl_flag[i]], islands)
    label = labels_b.make_labels(land, isl, posa, isl_flag)
    adj, edge = labels_b.adjacency(label, keys)
    # original
    old = np.array(Image.open(os.path.join(REPO, 'province_labels.png'))).astype(int) - 1
    oadj, _ = labels_b.adjacency(old, keys)
    w = json.load(open(os.path.join(REPO, 'world_v2.json')))
    wn = {p['id']: set(p['neighbours']) for p in w['provinces']}
    nb = {k: set(v) for k, v in adj.items()}
    for a, b in CUT_EDGES:
        nb[a].discard(b); nb[b].discard(a)
    for a, b in geo.SEA_LANES:
        nb[a].add(b); nb[b].add(a)
    pairs = lambda g: {tuple(sorted((a, b))) for a in g for b in g[a]}
    added = sorted(pairs(nb) - pairs(wn)); removed = sorted(pairs(wn) - pairs(nb))
    cut_missing = [e for e in CUT_EDGES if e[1] not in adj[e[0]]]
    area = np.bincount(label[label >= 0].ravel(), minlength=len(keys))
    share = (label >= 0).mean()
    print(f'land share {share:.3f}  (old {(old >= 0).mean():.3f})')
    print('added', added); print('removed', removed); print('cut edges no longer land borders', cut_missing)
    order = np.argsort(area)
    print('smallest', [(keys[i], int(area[i])) for i in order[:8]])
    print('islands', [(k, int(area[i])) for i, k in enumerate(keys) if isl_flag[i]])
    if debug:
        dbg(label, keys, P, pos, land)
    KI = {k: i for i, k in enumerate(keys)}
    land_pairs_old = {tuple(sorted((a, b))) for a in oadj for b in oadj[a]}
    weak = [(a, b) for a, b in sorted(land_pairs_old) if edge.get(tuple(sorted((KI[a], KI[b]))), 0) < 8]
    lanes = {tuple(sorted(e)) for e in geo.SEA_LANES}
    near = [(keys[u], keys[v]) for (u, v), c in edge.items() if c >= 3 and tuple(sorted((keys[u], keys[v]))) not in land_pairs_old | lanes]
    print('weak kept borders (<8)', weak, 'near-new contacts', near)
    return dict(weak=weak, near=near, label=label, adj=adj, nb=nb, added=added, removed=removed, area=area, share=share, keys=keys,
                pos=pos, islands=islands, land=land, isl=isl, cut_missing=cut_missing)


def dbg(label, keys, P, pos, land):
    rc = {}
    rng = np.random.default_rng(3)
    regs = sorted({P[k][3] for k in keys})
    for r in regs:
        rc[r] = rng.integers(60, 230, 3)
    img = np.zeros((360, 640, 3), np.uint8); img[:] = (28, 60, 80)
    for i, k in enumerate(keys):
        img[label == i] = rc[P[k][3]] * (0.85 + 0.15 * (i % 3) / 2)
    b = np.zeros(label.shape, bool)
    b[:, 1:] |= label[:, 1:] != label[:, :-1]; b[1:, :] |= label[1:, :] != label[:-1, :]
    img[b & (label >= 0)] = (20, 20, 20)
    im = Image.fromarray(img).resize((1280, 720), Image.NEAREST)
    d = ImageDraw.Draw(im)
    f = ImageFont.truetype(os.path.join(HERE, 'galmuri11.ttf'), 11)
    for k in keys:
        x, y = pos[k]
        d.rectangle((x * 2 - 2, y * 2 - 2, x * 2 + 2, y * 2 + 2), fill=(255, 255, 255))
        d.text((x * 2 + 3, y * 2 - 6), k[:6], font=f, fill=(255, 255, 255))
    im.save(os.path.join(HERE, 'debug.png'))


def fix_graph(rounds=14, step=1.5):
    global EXTRA
    W0 = {p['id']: (p['x'], p['y']) for p in json.load(open(os.path.join(REPO, 'world_v2.json')))['provinces']}
    for it in range(rounds):
        r = run(debug=False)
        if not r['added'] and not r['removed'] and not r['weak'] and not r['near']:
            break
        pos = r['pos']
        def push(k, tx, ty, sgn):
            if k in ('redsail', 'treasure', 'harpyrock', 'bellreef', 'wreckisles'):
                return
            x, y = pos[k]; d = np.hypot(tx - x, ty - y) or 1
            dx, dy = (tx - x) / d * step * sgn, (ty - y) / d * step * sgn
            ex = EXTRA.get(k, (0.0, 0.0)); nx_, ny_ = x + dx, y + dy
            if np.hypot(nx_ - W0[k][0], ny_ - W0[k][1]) <= 14.5:
                EXTRA[k] = (ex[0] + dx, ex[1] + dy)
        for a, b in set(r['removed']) | set(r['weak']):
            push(a, *pos[b], 1); push(b, *pos[a], 1)
        for a, b in set(r['added']) | set(r['near']):
            push(a, *pos[b], -1); push(b, *pos[a], -1)
        json.dump({k: [round(v[0], 2), round(v[1], 2)] for k, v in EXTRA.items()}, open(os.path.join(HERE, 'nudges.json'), 'w'), indent=0)
    return run(debug=True)


if __name__ == '__main__':
    if len(sys.argv) > 1 and sys.argv[1] == 'fix':
        fix_graph()
    else:
        run()
