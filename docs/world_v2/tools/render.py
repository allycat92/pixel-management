#!/usr/bin/env python3
"""Schematic pixel-style preview of world_v2.json.  usage: python3 render.py OUTDIR
OUTDIR/map_preview.png    : 1x map (640x360, default in-game view: region names, capitals, seals, landmark icons) + Korean legend
OUTDIR/map_preview_x2.png : 2x map (1280x720) with province names too (the zoomed view) + legend"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1]
w = json.load(open(os.path.join(OUT, 'world_v2.json')))
label = np.load(os.path.join(HERE, '_label.npy'))
keys = json.load(open(os.path.join(HERE, '_label_keys.json')))['keys']
H, W = label.shape
PV = {p['id']: p for p in w['provinces']}
FAC = {**w['factions']}
LM = w['landmarks']

def hexrgb(h): h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], dtype=float)
TCOL = {'plains': '#7fae55', 'forest': '#3f7a3a', 'swamp': '#556b45', 'desert': '#d2b06a', 'frost': '#d8e6ef',
        'mountain': '#7a4a3a', 'holy': '#c8c79a', 'coast': '#8cb070'}
SEA, SEA2 = np.array([30, 66, 78.]), np.array([44, 88, 100.])

owner_of = np.array([PV[k]['owner'] for k in keys])
terr_of = np.array([PV[k]['terrain'] for k in keys])
reg_of = np.array([PV[k]['region'] for k in keys])
land = label >= 0
L = np.where(land, label, 0)

img = np.zeros((H, W, 3))
yy, xx = np.mgrid[0:H, 0:W]
img[:] = SEA
wave = ((xx * 3 + yy * 7) % 41 == 0) | ((xx * 5 + yy * 2) % 67 == 0)
img[wave] = SEA2
fcol = np.array([hexrgb(FAC[o]['color']) for o in owner_of])
tcol = np.array([hexrgb(TCOL[t]) for t in terr_of])
mixc = fcol * 0.84 + tcol * 0.16
img[land] = mixc[L[land]]

# terrain glyphs (deterministic, like js/map.js but per pixel hash)
rnd = (np.sin(xx * 12.9898 + yy * 78.233) * 43758.5453) % 1.0
glyph = land & (rnd < 0.035)
def put(mask, dy, dx, col, alpha=0.55):
    ys, xs = np.where(mask)
    ys2, xs2 = np.clip(ys + dy, 0, H - 1), np.clip(xs + dx, 0, W - 1)
    ok = label[ys2, xs2] == label[ys, xs]
    img[ys2[ok], xs2[ok]] = img[ys2[ok], xs2[ok]] * (1 - alpha) + np.array(col) * alpha
for t, spec in {
    'forest': [((0, 0), (18, 40, 18)), ((-1, 0), (18, 40, 18)), ((-1, -1), (30, 70, 30)), ((-1, 1), (30, 70, 30)), ((1, 0), (80, 50, 25))],
    'mountain': [((0, 0), (60, 30, 25)), ((-1, 0), (240, 150, 40)), ((0, -1), (60, 30, 25)), ((0, 1), (60, 30, 25))],
    'frost': [((0, 0), (120, 140, 160)), ((-1, 0), (255, 255, 255)), ((0, -1), (150, 170, 190)), ((0, 1), (150, 170, 190))],
    'swamp': [((0, 0), (40, 70, 70)), ((0, 1), (40, 70, 70)), ((-1, 2), (150, 160, 70))],
    'desert': [((0, 0), (170, 120, 60)), ((0, 1), (170, 120, 60)), ((-1, 1), (245, 215, 150))],
    'holy': [((0, 0), (245, 240, 220)), ((-1, 0), (245, 240, 220)), ((-2, 0), (245, 240, 220)), ((-1, -1), (245, 240, 220)), ((-1, 1), (245, 240, 220))],
    'plains': [((0, 0), (200, 235, 150)), ((0, 1), (200, 235, 150))],
    'coast': [((0, 0), (200, 230, 160))],
}.items():
    m = glyph & (terr_of[L] == t)
    if t == 'holy': m &= rnd < 0.012
    for (dy, dx), c in spec: put(m, dy, dx, c)

# borders
prov_b = np.zeros((H, W), bool); reg_b = np.zeros((H, W), bool); fac_b = np.zeros((H, W), bool)
for dy, dx in ((0, 1), (1, 0)):
    a = label[:H - dy, :W - dx]; b = label[dy:, dx:]
    m = (a >= 0) & (b >= 0) & (a != b)
    ai, bi = np.clip(a, 0, None), np.clip(b, 0, None)
    prov_b[:H - dy, :W - dx] |= m
    reg_b[:H - dy, :W - dx] |= m & (reg_of[ai] != reg_of[bi])
    fac_b[:H - dy, :W - dx] |= m & (owner_of[ai] != owner_of[bi])
img[prov_b] *= 0.74
img[reg_b] = img[reg_b] * 0.45
img[fac_b] = (22, 16, 26)
# ridge cuts: mountain ridge along the shared border
KI = {k: i for i, k in enumerate(keys)}
ridge = np.zeros((H, W), bool)
for a, b in w['cutEdges']:
    ia, ib = KI[a], KI[b]
    for dy, dx in ((0, 1), (1, 0)):
        A = label[:H - dy, :W - dx]; B = label[dy:, dx:]
        m = ((A == ia) & (B == ib)) | ((A == ib) & (B == ia))
        ridge[:H - dy, :W - dx] |= m; ridge[dy:, dx:] |= m
ridge_d = ridge | np.roll(ridge, 1, 0) | np.roll(ridge, 1, 1)
img[ridge_d & land] = (92, 62, 44)
img[ridge & land & ((xx + yy) % 4 == 0)] = (236, 220, 196)
# coast
coast = np.zeros((H, W), bool)
for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)):
    coast |= land & ~np.roll(np.roll(land, dy, 0), dx, 1)
img[coast] = (236, 218, 170)
shallow = ~land & (np.roll(land, 1, 0) | np.roll(land, -1, 0) | np.roll(land, 1, 1) | np.roll(land, -1, 1) |
                   np.roll(land, 2, 0) | np.roll(land, -2, 0) | np.roll(land, 2, 1) | np.roll(land, -2, 1))
img[shallow] = img[shallow] * 0.6 + np.array([70, 120, 128]) * 0.4
base = Image.fromarray(img.clip(0, 255).astype(np.uint8))

GLY = {
    'castle': ['X.X.X', 'XXXXX', 'XX.XX', 'XX.XX', 'XXXXX'],
    'fort': ['X.X.X', 'X.X.X', 'XXXXX', 'X...X', 'XXXXX'],
    'temple': ['..X..', '.XXX.', '..X..', 'XXXXX', 'X.X.X'],
    'tower': ['.XXX.', '.X.X.', '.XXX.', '.XXX.', 'XXXXX'],
    'cave': ['.XXX.', 'XXXXX', 'XX.XX', 'X...X', 'X...X'],
    'nest': ['X...X', '.X.X.', 'XXXXX', 'XXXXX', '.XXX.'],
    'market': ['..X..', '.XXX.', 'XXXXX', 'X.X.X', 'X.X.X'],
    'harbor': ['..X..', 'XXXXX', '..X..', 'X.X.X', '.XXX.'],
    'spring': ['..X..', '.XXX.', 'XXXXX', 'XXXXX', '.XXX.'],
    'ruin': ['X.X..', 'X.X.X', 'XXX.X', 'XXXXX', 'XXXXX'],
}
STAR = ['...X...', '..XXX..', 'XXXXXXX', '.XXXXX.', '.XX.XX.', 'X.....X']
RING5 = ['.XXX.', 'X...X', 'X...X', 'X...X', '.XXX.']
RING7 = ['..XXX..', '.X...X.', 'X.....X', 'X..X..X', 'X.....X', '.X...X.', '..XXX..']
GATE = ['X.X.X', '.XXX.', 'XX.XX', '.XXX.', 'X.X.X']

def stamp(d, pat, x, y, s, col, outline=(18, 14, 12)):
    h = len(pat); wd = len(pat[0]); ox = x - (wd * s) // 2; oy = y - (h * s) // 2
    if outline:
        for j, row in enumerate(pat):
            for i, c in enumerate(row):
                if c == 'X':
                    d.rectangle((ox + (i - 1) * s, oy + (j - 1) * s, ox + (i + 2) * s - 1, oy + (j + 2) * s - 1), fill=outline)
    for j, row in enumerate(pat):
        for i, c in enumerate(row):
            if c == 'X':
                d.rectangle((ox + i * s, oy + j * s, ox + (i + 1) * s - 1, oy + (j + 1) * s - 1), fill=col)

FONT = os.path.join(HERE, 'galmuri11.ttf'); FONTB = os.path.join(HERE, 'galmuri11b.ttf')
REGION_NAMES = {k: v['name'] for k, v in w['regions'].items()}
GOLD, MAG, MAG2, WHITE, PARCH = (246, 204, 70), (255, 92, 214), (255, 160, 236), (255, 255, 255), (244, 232, 198)

def markers(p):
    out = []
    if p['capital']: out.append(('star', None))
    if p['seal']:
        s = next(x for x in w['seals'] if x['key'] == p['seal'])
        out.append(('great' if s['grade'] == 'great' else 'lesser', None))
    for lk in p['landmarks']:
        l = LM[lk]
        if l['icon'] == 'seal': continue
        if l['owner'].get('capital') and l['icon'] != 'gate': continue
        out.append((l['icon'], lk))
    return out

def draw_map(scale, prov_labels):
    S = scale
    im = base.resize((W * S, H * S), Image.NEAREST)
    d = ImageDraw.Draw(im)
    for a, b in w['seaLanes']:
        A, B = PV[a], PV[b]
        n = int(max(abs(A['x'] - B['x']), abs(A['y'] - B['y'])))
        for t in range(0, n, 3):
            x = A['x'] + (B['x'] - A['x']) * t / n; y = A['y'] + (B['y'] - A['y']) * t / n
            if label[int(y), int(x)] < 0:
                d.rectangle((int(x) * S, int(y) * S, int(x) * S + S - 1, int(y) * S + S - 1), fill=(190, 220, 230))
    for p in w['provinces']:
        ms = markers(p)
        step = 8 * S
        x0 = p['x'] * S - (len(ms) - 1) * step // 2
        yc = p['y'] * S - (5 * S if prov_labels else 0)
        for i, (kind, _) in enumerate(ms):
            X = x0 + i * step
            if kind == 'star': stamp(d, STAR, X, yc, S, GOLD)
            elif kind == 'great': stamp(d, RING7, X, yc, S, MAG)
            elif kind == 'lesser': stamp(d, RING5, X, yc, S, MAG2)
            elif kind == 'gate': stamp(d, GATE, X, yc, S, WHITE)
            else: stamp(d, GLY[kind], X, yc, S, PARCH)
    if prov_labels:
        f = ImageFont.truetype(FONT, 11)
        PZ = {pz['province']: pz['name'] for pz in w['passes']}
        for p in w['provinces']:
            t = p['short']; pz = PZ.get(p['id'])
            lines = [(t, (20, 16, 14), (242, 234, 212))]
            if pz and (pz.startswith(t) or t.startswith(pz)): lines = [('▲' + pz, (70, 46, 30), (250, 226, 180))]
            elif pz: lines.append(('▲' + pz, (70, 46, 30), (250, 226, 180)))
            X, Y = p['x'] * S, p['y'] * S + 3
            for txt, bg, fg in lines:
                tw = d.textlength(txt, font=f)
                d.rectangle((X - tw / 2 - 2, Y, X + tw / 2 + 1, Y + 12), fill=bg)
                d.text((X - tw / 2, Y), txt, font=f, fill=fg); Y += 13
    # region names
    fr = ImageFont.truetype(FONTB, 11 * S + (2 if S > 1 else 0))
    for r, name in REGION_NAMES.items():
        m = (reg_of[L] == r) & land
        ys, xs = np.where(m)
        cx, cy = xs.mean(), ys.mean()
        # nudge to the emptiest province centre of that region if the centroid is busy
        pts = [(PV[k]['x'], PV[k]['y']) for k in w['regions'][r]['provinces']]
        best = min(pts, key=lambda q: (q[0] - cx) ** 2 + (q[1] - cy) ** 2)
        cx, cy = (cx + best[0]) / 2, (cy + best[1]) / 2 + (9 if S == 1 else 14)
        if r == 'isles': cy = 322 if S == 1 else 318
        X, Y = cx * S, cy * S
        tw = d.textlength(name, font=fr)
        for ox, oy in ((-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (1, 1), (-1, 1), (1, -1)):
            d.text((X - tw / 2 + ox * S, Y + oy * S), name, font=fr, fill=(16, 12, 10))
        d.text((X - tw / 2, Y), name, font=fr, fill=(255, 238, 190))
    return im

def legend(S, width):
    f = ImageFont.truetype(FONT, 11 * S); fb = ImageFont.truetype(FONTB, 11 * S + (2 if S > 1 else 0))
    lh = 14 * S
    rows = 9
    im = Image.new('RGB', (width, lh * rows + 10 * S), (24, 20, 18))
    d = ImageDraw.Draw(im)
    st = w['stats']
    d.text((6 * S, 3 * S), f"에르덴 v2 최종안 · 영지 {st['provinces']} · 지역 {len(w['regions'])} · 제패 {st['conquestAt']}곳 · 진청 = 북부 귀족 연합", font=fb, fill=(255, 240, 200))
    order = ['crown', 'north', 'cities', 'church', 'elves', 'clans', 'jarls', 'marsh', 'corsairs', 'khan', 'locals']
    cnt = st['owners']
    colw = width // 3
    for i, f_ in enumerate(order):
        cx = 6 * S + (i % 3) * colw; cy = 3 * S + lh * (1 + i // 3) + 4 * S
        d.rectangle((cx, cy + S, cx + 10 * S, cy + 11 * S), fill=FAC[f_]['color'], outline=(0, 0, 0))
        tag = {'major': '', 'minor': ' (작은 세력)', 'neutral': ''}.get(FAC[f_]['tier'], '')
        d.text((cx + 14 * S, cy), f"{FAC[f_]['name']}{tag} {cnt.get(f_, 0)}", font=f, fill=(236, 230, 214))
    y = 3 * S + lh * 5 + 4 * S
    x = 6 * S
    for pat, col, t in ((STAR, GOLD, '수도'), (RING7, MAG, '큰 봉인'), (RING5, MAG2, '작은 봉인'), (GATE, WHITE, '하늘의 문')):
        stamp(d, pat, x + 4 * S, y + 6 * S, S, col)
        d.text((x + 12 * S, y), t, font=f, fill=(236, 230, 214)); x += int(d.textlength(t, font=f)) + 22 * S
    d.rectangle((x, y + 5 * S, x + 14 * S, y + 7 * S), fill=(92, 62, 44)); d.rectangle((x + 3 * S, y + 5 * S, x + 4 * S, y + 6 * S), fill=(236, 220, 196))
    d.text((x + 18 * S, y), '능선 (끊긴 국경)', font=f, fill=(236, 230, 214)); x += int(d.textlength('능선 (끊긴 국경)', font=f)) + 26 * S
    for i in range(4): d.rectangle((x + i * 4 * S, y + 6 * S, x + i * 4 * S + S - 1, y + 6 * S + S - 1), fill=(190, 220, 230))
    d.text((x + 18 * S, y), '바닷길', font=f, fill=(236, 230, 214))
    y += lh + 2 * S
    d.text((6 * S, y), '랜드마크 (공용 아이콘 12종 중 10종 + 봉인·문):', font=f, fill=(200, 190, 170))
    y += lh
    x = 6 * S
    names = w['iconTypes']
    for i, k in enumerate(GLY):
        if x > width - 70 * S: x = 6 * S; y += lh
        stamp(d, GLY[k], x + 4 * S, y + 6 * S, S, PARCH)
        d.text((x + 12 * S, y), names[k], font=f, fill=(236, 230, 214)); x += int(d.textlength(names[k], font=f)) + 22 * S
    return im

for S, name, labels in ((1, 'map_preview.png', False), (2, 'map_preview_x2.png', True)):
    m = draw_map(S, labels)
    lg = legend(S, W * S)
    full = Image.new('RGB', (W * S, H * S + lg.height), (0, 0, 0))
    full.paste(m, (0, 0)); full.paste(lg, (0, H * S))
    full.save(os.path.join(OUT, name))
    print(name, full.size)
