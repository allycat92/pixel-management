#!/usr/bin/env python3
"""Concept B3 preview in the game's own palette (js/map.js buildUnder + buildBase2: terrain colours under the owners'
faction colours at 0.7, coast band, faction / region / province borders, ridge cuts, navy sea with the game's dot pattern),
plus B3 terrain character (drawing only, not in labels.png):
  frost march   ice cap dome + crevasses + snowfields, icy shore, drift ice in the fjord mouths, frozen lakes
  dragon spine  NNE ridge chains running out into the finger capes, snow caps, dark cliff shore, deep water close in,
                the lava-cave volcano (basalt, glowing caldera rim, lava flows)
  desert        sinuous dunes with slip faces, the white sabkha of the salt flats, dry wadis, the red gorge,
                wide sand beaches and turquoise shallows
  fog swamp     pools and reeds, the reed delta distributaries, mud tidal flats with creeks
  forests       canopy stipple, grey rocky shore on the Atlantic
  holy lands    raised plateau with an escarpment edge;  duchies: rolling hills;  crownlands: field patchwork
  isles         volcanic Red Sail (basalt, cone), coral Treasure atoll (turquoise lagoon), craggy Harpy Rock,
                Bell Reef with a surf ring, rocky Wreck Isles
usage: python3 render_b3.py   (after final_build.py out)"""
import json, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as ndi

HERE = os.path.dirname(os.path.abspath(__file__))
w = json.load(open(os.path.join(HERE, 'out', 'world_v2.json')))
label = np.load(os.path.join(HERE, '_label.npy'))
keys = json.load(open(os.path.join(HERE, '_label_keys.json')))['keys']
H, W = label.shape
PV = {p['id']: p for p in w['provinces']}
KI = {k: i for i, k in enumerate(keys)}
pos = {k: (PV[k]['x'], PV[k]['y']) for k in keys}
reg_of = np.array([PV[k]['region'] for k in keys])
ter_of = np.array([PV[k]['terrain'] for k in keys])
own_of = np.array([PV[k]['owner'] for k in keys])
land = label >= 0
L = np.where(land, label, 0)
yy, xx = np.mgrid[0:H, 0:W]
TER = np.where(land, ter_of[L], '')
REG = np.where(land, reg_of[L], '')
PRV = np.where(land, np.array(keys)[L], '')

def hexrgb(h): h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], float)
TCOL = {'plains': '#6fa84a', 'forest': '#3f7a3a', 'swamp': '#4f6b4a', 'desert': '#c9a45a', 'frost': '#b8d4e8',
        'mountain': '#7a3a3a', 'holy': '#a8b87a', 'coast': '#7aa86a'}
FCOL = {f: hexrgb(d['color']) for f, d in w['factions'].items() if 'color' in d}

def vnoise(cell, seed):
    r = np.random.default_rng(seed)
    g = r.standard_normal((H // cell + 3, W // cell + 3))
    return ndi.zoom(g, cell, order=3)[:H, :W]
def aniso(cell, seed, ang, stretch):
    r = np.random.default_rng(seed)
    g = r.standard_normal((80, 80))
    a = np.radians(ang)
    u = (xx * np.cos(a) + yy * np.sin(a)) / (cell * stretch)
    v = (-xx * np.sin(a) + yy * np.cos(a)) / cell
    return ndi.map_coordinates(g, [v % 79, u % 79], order=3, mode='wrap')
def hash2(a, b, s=0.0):
    return (np.sin(a * 12.9898 + b * 78.233 + s * 37.719) * 43758.5453) % 1.0
def mix(img, m, c, a):
    c = np.asarray(c, float)
    a = np.asarray(a, float)
    if a.ndim == 2: a = a[m][:, None]
    img[m] = img[m] * (1 - a) + c * a
def smooth(m, s): return ndi.gaussian_filter(m.astype(float), s)

# ── water bodies: sea (touches the frame) vs lakes ──
sl, sn = ndi.label(~land)
edge_ids = set(np.unique(np.concatenate([sl[0], sl[-1], sl[:, 0], sl[:, -1]]))) - {0}
lakes = ~land & ~np.isin(sl, list(edge_ids))
sea = ~land & ~lakes
dt_land = ndi.distance_transform_edt(land)
dt_sea, (niy, nix) = ndi.distance_transform_edt(~land, return_indices=True)     # nearest land pixel for every water pixel
NT = TER[niy, nix]; NR = REG[niy, nix]; NP = PRV[niy, nix]                        # terrain / region / province of that shore

M = {t: (TER == t) for t in TCOL}
mtn, frost, desert, swamp, forest, holy = M['mountain'], M['frost'], M['desert'], M['swamp'], M['forest'], M['holy']
isle_m = land & np.isin(PRV, ['redsail', 'treasure', 'harpyrock', 'bellreef', 'wreckisles'])
_cl, _cn = ndi.label(land)
_cs = ndi.sum(land, _cl, range(1, _cn + 1))
sker = land & (_cl != 1 + int(np.argmax(_cs))) & ~isle_m & np.isin(np.arange(_cn + 1), 1 + np.where(_cs < 200)[0])[_cl]   # skerries / barrier isles

# ── elevation (drawing only) ──
elev = np.minimum(dt_land, 20) / 20 * 0.12
# dragon's spine: chains trend NNE and run out into the finger capes; steep from the shore up (cliffs)
chainA = np.clip(1 - np.abs(aniso(7, 41, -72, 3.2) * 0.75 + aniso(3, 42, -72, 2.0) * 0.25), 0, 1) ** 2.4
chainB = np.clip(1 - np.abs(aniso(9, 47, 35, 3.0) * 0.7 + aniso(4, 48, 35, 2.0) * 0.3), 0, 1) ** 3
mtn_s = smooth(mtn, 2.2)
elev += mtn_s * (0.22 + 0.78 * chainA) + mtn_s * 0.15 * chainB
elev += smooth(mtn, 1.0) * np.minimum(dt_land, 3) / 3 * 0.25
# frost march: an ice cap that domes over the interior, lower toward the fjords and the southern tundra
frost_s = smooth(frost, 5)
icecap = np.clip(frost_s, 0, 1) ** 1.4 * np.clip(np.minimum(dt_land, 14) / 14, 0, 1)
elev += icecap * (0.36 + 0.06 * vnoise(18, 5))
# holy lands: a raised plateau with an escarpment edge
holy_p = np.clip((smooth(holy, 2.0) - 0.35) / 0.3, 0, 1)
elev += holy_p * 0.22
# duchies: rolling hills; crownlands flat
duch = smooth(REG == 'duchies', 3)
elev += duch * np.clip(vnoise(8, 61) * 0.6 + vnoise(4, 62) * 0.3, -0.3, 1.2) * 0.26
# isles: volcanic Red Sail cone (west half, the caldera harbour is east of the seed), craggy Harpy Rock
rs = PRV == 'redsail'; hr = PRV == 'harpyrock'; trs = PRV == 'treasure'; wre = PRV == 'wreckisles'
RSX, RSY = 290, 341.5
cone = np.exp(-(((xx - RSX) / 9.0) ** 2 + ((yy - RSY) / 6.5) ** 2))
elev += smooth(rs, 1) * cone * 0.55
elev += smooth(hr, 1) * np.clip(aniso(3, 71, 20, 1.4), 0, 2) * 0.35
# lava cave volcano: a cone round the flooded caldera
VX, VY = 466, 21
vol_r = np.hypot(xx - VX, (yy - VY) * 1.05)
volc = land & (vol_r < 15.5) & (PRV == 'lavacave')
elev += volc * np.clip(1 - np.abs(vol_r - 6) / 9.5, 0, 1) * 0.5
# ridge cuts (cutEdges): high ground on the border, as B2
cutb = np.zeros((H, W), bool)
for a, b in w['cutEdges']:
    ia, ib = KI[a], KI[b]
    for dy, dx in ((0, 1), (1, 0)):
        A = label[:H - dy, :W - dx]; B = label[dy:, dx:]
        m = ((A == ia) & (B == ib)) | ((A == ib) & (B == ia))
        cutb[:H - dy, :W - dx] |= m; cutb[dy:, dx:] |= m
rdist = ndi.distance_transform_edt(~cutb)
rch = 1 - np.abs(aniso(6, 43, 0, 1.0))
elev += np.exp(-(rdist / 6) ** 2) * (0.45 + 0.35 * rch) * land
elev += vnoise(24, 14) * 0.03
elev = ndi.gaussian_filter(elev, 0.8)
gy, gx = np.gradient(elev * 10)
shade = np.clip(1 + (-gx * 0.8 - gy * 1.0) * 0.32, 0.55, 1.35)

# ── water geometry: narrow inlets (fjords / rias: no white rim, dark deep water) ──
open_sea = ndi.maximum_filter(dt_sea, 11) > 4.5
inlet = sea & ~open_sea
er = np.zeros((H, W), bool)
for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
    er |= land & ~np.roll(np.roll(land, dy, 0), dx, 1)
def touches(m):
    o = np.zeros((H, W), bool)
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        o |= np.roll(np.roll(m, dy, 0), dx, 1)
    return o
er_open = er & touches(sea & open_sea)
er_inlet = er & ~er_open & touches(inlet)
def disk(r):
    a = np.arange(-r, r + 1)
    return (a[:, None] ** 2 + a[None] ** 2) <= r * r
closed5 = ndi.binary_closing(np.pad(land, 8), structure=disk(5))[8:-8, 8:-8]
lagoon_sw = sea & closed5 & (yy > 300) & (xx < 200) & (dt_sea <= 6)                  # behind the barrier isles
lagoon_e = sea & closed5 & (xx > 596) & (yy > 140) & (yy < 285)                       # behind the desert spits
import coast as _coast                                                                  # atoll / caldera geometry
_o = _coast.ATOLL[1]['outer']
def ell(cx, cy, rx, ry, ang):
    a = np.radians(ang)
    u = ((xx - cx) * np.cos(a) + (yy - cy) * np.sin(a)) / rx
    v = (-(xx - cx) * np.sin(a) + (yy - cy) * np.cos(a)) / ry
    return np.hypot(u, v)
atoll_lag = ~land & (ell(*_o) < 0.98)
rs_bay = ~land & ((ell(313, 339.5, 6.0, 5.4, 0) < 1) | (ell(320, 333, 5.2, 4.0, -42) < 1))

# ── rivers (drawing only) ──
RIVERS = [   # (points, kind): 'r' river, 'w' dry wadi, 'g' gorge;  rivers end in the first water they meet
    ([(286, 86), (276, 104), (262, 126), (252, 152), (244, 178), (238, 204), (234, 226), (232, 240)], 'r'),    # Astra -> Mirror Lake
    ([(231, 256), (238, 264), (248, 270), (256, 278)], 'r'),                                                   # Mirror Lake -> gulf
    ([(166, 92), (176, 120), (190, 150), (206, 176), (222, 196), (236, 212)], 'r'),                            # north fork
    ([(150, 196), (136, 220), (124, 246), (116, 272), (112, 292), (114, 310)], 'r'),                           # reed river -> delta apex
    ([(114, 310), (108, 322), (103, 334), (101, 340)], 'r'), ([(114, 310), (116, 324), (117, 336), (117.5, 342)], 'r'),
    ([(114, 310), (122, 320), (129, 330), (133, 336)], 'r'),                                                   # three distributaries
    ([(96, 230), (90, 254), (82, 276), (76, 300), (74, 306)], 'r'),                                            # black water
    ([(196, 262), (188, 284), (181, 304), (179, 314)], 'r'),                                                   # drowned creek
    ([(404, 150), (392, 172), (384, 196), (390, 222), (394, 248), (395, 266), (394, 280)], 'r'),               # Verna river -> Seren harbour
    ([(318, 120), (312, 100), (300, 92), (292, 82)], 'r'),                                                     # duchy brook into the Astra head
    ([(352, 120), (366, 104), (374, 94)], 'r'),                                                                # into Grey Lake
    ([(196, 112), (192, 92), (190, 72), (191, 62)], 'r'),                                                      # snow-wolf meltwater -> fjord
    ([(268, 64), (266, 52), (263, 42)], 'r'), ([(296, 70), (290, 60), (285, 56)], 'r'),
    ([(548, 132), (560, 150), (578, 164), (600, 172)], 'w'),                                                   # wadis to the salt bight
    ([(520, 182), (540, 196), (566, 214), (590, 230), (600, 238)], 'w'),
    ([(530, 230), (520, 246), (512, 262), (508, 280)], 'w'),
    ([(500, 196), (486, 210), (472, 222), (458, 232)], 'g'),                                                   # the red gorge
]
river = np.zeros((H, W), bool); wadi = np.zeros((H, W), bool); gorge = np.zeros((H, W), bool)
def walk(pts, tgt):
    for (x0, y0), (x1, y1) in zip(pts[:-1], pts[1:]):
        n = int(max(abs(x1 - x0), abs(y1 - y0)) * 2) + 1
        for t in np.linspace(0, 1, n):
            x = x0 + (x1 - x0) * t + np.sin((y0 + (y1 - y0) * t) * 0.45) * 1.4
            y = y0 + (y1 - y0) * t + np.sin((x0 + (x1 - x0) * t) * 0.37) * 1.0
            xi, yi = int(round(x)), int(round(y))
            if not (0 <= xi < W and 0 <= yi < H): return
            if not land[yi, xi]: return
            tgt[yi, xi] = True
for pts, kind in RIVERS:
    walk(pts, {'r': river, 'w': wadi, 'g': gorge}[kind])
gorge = ndi.binary_dilation(gorge, structure=np.array([[0, 0, 0], [0, 1, 1], [0, 0, 0]], bool)) & land

def rng_cells(cw, chh, seed):
    """jittered grid: (cx, cy, h) per cell, h = a per-cell hash in [0, 1)"""
    out = []
    for gy_ in range(0, H // chh + 1):
        for gx_ in range(0, W // cw + 1):
            jx = hash2(gx_, gy_, seed) * (cw - 2); jy = hash2(gx_, gy_, seed + 1) * (chh - 2)
            out.append((int(gx_ * cw + 1 + jx), int(gy_ * chh + 1 + jy), float(hash2(gx_, gy_, seed + 2))))
    return out

def put(img, x0, y0, pattern, colours, ok):
    """stamp a character pattern (rows of chars) with the top-left at x0, y0; colours: char -> ('mul', f) | ('mix', rgb, a)
    only where ok is True; the whole stamp is skipped if any of its pixels falls outside ok"""
    cells = [(x0 + i, y0 + j, c) for j, row in enumerate(pattern) for i, c in enumerate(row) if c in colours]
    if not all(0 <= x < W and 0 <= y < H and ok[y, x] for x, y, _ in cells):
        return False
    for x, y, c in cells:
        k = colours[c]
        if k[0] == 'mul': img[y, x] *= k[1]
        else: img[y, x] = img[y, x] * (1 - k[2]) + np.array(k[1], float) * k[2]
    return True

def line_px(pts, step=0.25):
    out = []
    for (x0, y0), (x1, y1) in zip(pts[:-1], pts[1:]):
        n = max(2, int(np.hypot(x1 - x0, y1 - y0) / step))
        for t in np.linspace(0, 1, n):
            out.append((x0 + (x1 - x0) * t, y0 + (y1 - y0) * t))
    return out

def compose():
    hv = (np.sin(xx * 12.9898 + yy * 78.233) * 43758.5453) % 1.0          # js/map.js hash01
    tc = np.array([hexrgb(TCOL[t]) for t in ter_of])
    under = tc[L] * (0.94 + hv * 0.1)[..., None]
    DOTS = {
        'mountain': [(0, 0, (60, 30, 25)), (-1, 0, (240, 150, 40)), (0, -1, (60, 30, 25)), (0, 1, (60, 30, 25))],
        'holy': [(0, 0, (245, 240, 220)), (-1, 0, (245, 240, 220)), (-2, 0, (245, 240, 220)), (-1, -1, (245, 240, 220)), (-1, 1, (245, 240, 220))],
        'plains': [(0, 0, (200, 235, 150)), (0, 1, (200, 235, 150))],
        'coast': [(0, 0, (200, 230, 160))],
    }
    g = land & (hv < 0.035)
    for t, spec in DOTS.items():
        m = g & (TER == t)
        if t == 'holy': m &= hv < 0.012
        ys, xs = np.where(m)
        for dy, dx, c in spec:
            y2, x2 = np.clip(ys + dy, 0, H - 1), np.clip(xs + dx, 0, W - 1)
            ok = label[y2, x2] == label[ys, xs]
            under[y2[ok], x2[ok]] = under[y2[ok], x2[ok]] * 0.45 + np.array(c) * 0.55
    fc = np.array([FCOL[o] for o in own_of])
    col = under * 0.3 + fc[L] * 0.7
    k = 0.45 + 0.25 * np.clip(mtn_s + frost_s, 0, 1)
    col = col * ((1 - k) + k * shade)[..., None]
    img = np.zeros((H, W, 3))
    img[land] = col[land]
    inner = land & ~er

    # ── frost march: snowfields (broad wind-packed lit / shadowed patches), crevasse arcs, nunatak clusters ──
    lit = np.clip((shade - 0.8) / 0.5 + (vnoise(14, 83) * 0.6 + vnoise(6, 84) * 0.4) * 0.22, 0, 1)
    snow_c = np.array([136, 160, 198.]) * (1 - lit[..., None]) + np.array([248, 251, 255.]) * lit[..., None]
    a = np.clip(0.30 + icecap * 0.55, 0, 0.8)
    m = frost & ~volc & ~sker
    img[m] = img[m] * (1 - a[m][:, None]) + snow_c[m] * a[m][:, None]
    ice_ok = m & inner & (icecap > 0.42) & (dt_land > 3)
    for cx, cy, h in rng_cells(12, 10, 81):
        if h > 0.42 or not ice_ok[min(cy, H - 1), min(cx, W - 1)]:
            continue
        ang = (hash2(cx, cy, 5) - 0.5) * 1.4; cur = (0.5 + hash2(cx, cy, 6)) * (1 if hash2(cx, cy, 10) > 0.5 else -1); n = 2 + int(hash2(cx, cy, 7) * 2)
        pts = [(cx + t * np.cos(ang) - cur * (t / n) ** 2 * np.sin(ang) * n / 2, cy + t * np.sin(ang) + cur * (t / n) ** 2 * np.cos(ang) * n / 2)
               for t in range(-n, n + 1)]
        px = {(int(round(x)), int(round(y))) for x, y in pts}
        if all(0 <= x < W and 0 <= y + 1 < H and ice_ok[y, x] for x, y in px):
            for x, y in px:
                img[y, x] = img[y, x] * 0.45 + np.array([120, 148, 192.]) * 0.55
                if (x, y + 1) not in px and hash2(x, y, 12) > 0.5: img[y + 1, x] = img[y + 1, x] * 0.7 + np.array([252, 253, 255.]) * 0.3
    nun_ok = m & inner & (icecap > 0.5) & (dt_land > 4)
    for cx, cy, h in rng_cells(26, 20, 85):
        if h > 0.55 or not nun_ok[min(cy, H - 1), min(cx, W - 1)]:
            continue
        shape = [(0, 0), (1, 0), (0, 1), (1, 1), (-1, 1), (2, 1), (1, 2), (0, -1)][:3 + int(hash2(cx, cy, 9) * 4)]
        if all(0 <= cy + dy < H - 1 and 0 <= cx + dx < W - 1 and nun_ok[cy + dy, cx + dx] for dx, dy in shape):
            for dx, dy in shape:
                img[cy + dy, cx + dx] = (74, 76, 88)
            for dx, dy in shape:
                if (dx + 1, dy) not in shape: img[cy + dy, cx + dx + 1] *= 0.82          # lee shadow
            top = min(shape, key=lambda q: (q[1], q[0]))
            img[cy + top[1], cx + top[0]] = (226, 232, 242)                                  # snow on the top rock
    # ── mountains: rock, valley shade, crest light; snow only as thin streaks on the high crests ──
    mm_ = mtn & ~volc
    vall = mm_ & (chainA < 0.12) & (mtn_s > 0.5)
    img[vall] *= 0.86
    crest = mm_ & (chainA > 0.82) & (mtn_s > 0.6)
    img[crest] *= 1.08
    scree = mm_ & (hv > 0.965)
    mix(img, scree, (70, 50, 46), 0.5)
    dnm = ndi.distance_transform_edt(~(land & ~mtn))
    q = np.quantile(elev[mm_], 0.94)
    snowl = mm_ & (chainA > 0.94) & (elev > q) & (dnm > 8) & (dt_land > 4)
    snowl &= ~(np.roll(snowl, 1, 0) & np.roll(snowl, 1, 1))                                  # keep them 1 px thin
    mix(img, snowl, (242, 240, 246), 0.72)
    # lava cave volcano: a basalt cone lit from the SW, dark NE, radial gullies, a dim caldera rim open to the NE sea
    vang = np.arctan2(yy - VY, xx - VX)
    face = np.cos(vang - np.radians(135))
    cone_m = volc & ~frost
    rad = np.clip(1 - vol_r / 15.5, 0, 1)
    bas = np.array([112, 92, 86.]) * (0.5 + 0.95 * (face * 0.5 + 0.5))[..., None] * (0.85 + 0.3 * rad)[..., None]
    gully = ((vang / (2 * np.pi) * 26 + vnoise(4, 141) * 0.3) % 1.0) < 0.18
    bas = bas * np.where(gully, 0.82, 1.0)[..., None]
    w_ = np.clip(0.55 + rad * 0.5, 0, 0.92)
    img[cone_m] = img[cone_m] * (1 - w_[cone_m][:, None]) + bas[cone_m] * w_[cone_m][:, None]
    cal = sea | lakes
    rim = cone_m & touches(cal & (np.hypot(xx - VX, yy - VY) < 6.5))
    rim_lit = rim & (np.abs(vang - np.radians(110)) < 0.7)
    img[rim] = (62, 44, 42)
    img[rim_lit] = (214, 98, 44)
    img[rim_lit & (hv > 0.6)] = (250, 168, 70)
    # ── desert (red sand): barchan crescents and broken seif ridges, gravel plain between; sabkha with a polygon crack net ──
    rsd = desert & (REG == 'redsand')
    sab = land & (((PRV == 'saltflat') & (np.hypot((xx - 601) / 14, (yy - 205) / 9) + vnoise(6, 93) * 0.18 < 1)) |
                  ((PRV == 'redsand') & (np.hypot((xx - 555) / 6, (yy - 180) / 3.5) + vnoise(6, 94) * 0.2 < 1)))
    mix(img, desert & ~sab, (214, 160, 96), 0.12)
    erg = vnoise(22, 96) + vnoise(9, 97) * 0.4 > 0.05                                   # dune seas in patches, gravel plain between
    dune_ok = rsd & inner & (dt_land > 2) & ~sab & ~ndi.binary_dilation(gorge | wadi, iterations=1)
    Lc, Dc = ('mix', (250, 226, 170), 0.42), ('mul', 0.76)
    BIG = ['LL...', '.LLL.', '.DLLl', '.LLL.', 'LL...']
    MID = ['LL..', '.DLL', 'LL..']
    SML = ['L.', 'DL', 'L.']
    placed = 0
    for cx, cy, h in rng_cells(8, 7, 99):
        if not (0 <= cx < W and 0 <= cy < H) or not dune_ok[cy, cx]:
            continue
        e = erg[cy, cx]
        if h < (0.34 if e else 0.05):
            placed += put(img, cx - 2, cy - 2, BIG if hash2(cx, cy, 3) > 0.45 else MID, {'L': Lc, 'D': Dc, 'l': ('mix', (250, 226, 170), 0.2)}, dune_ok)
        elif h < (0.55 if e else 0.09):
            placed += put(img, cx, cy - 1, SML, {'L': Lc, 'D': Dc}, dune_ok)
        elif h < (0.75 if e else 0.12):                                   # seif: a broken linear ridge along the wind (ENE)
            n = 6 + int(hash2(cx, cy, 4) * 5)
            for i in range(n):
                if hash2(cx + i, cy, 8) < 0.18: continue
                x, y = cx - 4 + i, cy + int(round((4 - i) * 0.35))
                if 0 <= x < W and 0 <= y + 1 < H and dune_ok[y, x] and dune_ok[y + 1, x]:
                    img[y, x] = img[y, x] * 0.45 + np.array([252, 228, 172.]) * 0.55
                    img[y + 1, x] *= 0.74
    gravel = (desert | (REG == 'oasisroad')) & inner & ~sab
    img[gravel & (hv > 0.93) & ~((REG == 'redsand') & erg)] *= 0.84
    img[gravel & (hv < 0.025)] = img[gravel & (hv < 0.025)] * 0.6 + np.array([240, 224, 186.]) * 0.4
    # sabkha: white salt crust, an irregular polygon crack net (jittered Voronoi, 1 tone darker), no straight cracks
    mix(img, sab, (238, 234, 222), 0.80)
    cw_ = 4.5
    gxs, gys = np.floor(xx / cw_).astype(int), np.floor(yy / cw_).astype(int)
    best = np.full((H, W), 1e9); bid = np.zeros((H, W), np.int64)
    for oy in (-1, 0, 1):
        for ox in (-1, 0, 1):
            cxs, cys = gxs + ox, gys + oy
            px_ = (cxs + 0.15 + hash2(cxs, cys, 21) * 0.7) * cw_; py_ = (cys + 0.15 + hash2(cxs, cys, 22) * 0.7) * cw_
            d_ = np.hypot(xx - px_, yy - py_) + vnoise(3, 23) * 0.5
            upd = d_ < best
            best[upd] = d_[upd]; bid[upd] = (cxs * 1000 + cys)[upd]
    crack = (bid != np.roll(bid, -1, 1)) | (bid != np.roll(bid, -1, 0))
    img[sab & crack] *= 0.9
    img[wadi & ~sab] = img[wadi & ~sab] * 0.55 + np.array([236, 212, 160]) * 0.45
    img[gorge] = (96, 40, 30)
    gl = ndi.binary_dilation(gorge, iterations=1) & ~gorge & land
    mix(img, gl & (np.roll(gorge, 1, 0) | np.roll(gorge, 1, 1)), (232, 150, 100), 0.6)
    # ── oasis road: steppe tufts on the grass provinces, oases (blue pool + palm ring) and a dotted caravan track ──
    steppe = (REG == 'oasisroad') & (TER == 'plains') & inner
    tuft = steppe & (hash2(xx // 3, yy // 3, 31) < 0.35) & (xx % 3 == (hash2(xx // 3, yy // 3, 32) * 3).astype(int)) & (yy % 3 == 1)
    img[tuft] *= 0.8
    img[tuft & np.roll(tuft, -1, 1)] *= 1.0
    OASES = [(531, 251), (507, 269), (498, 246)]
    TRACK = [(562, 210), (546, 232), (531, 251), (520, 263), (507, 269), (498, 246), (488, 240), (470, 226)]
    tr_px = line_px(TRACK, 0.5)
    seen = set()
    for i, (x, y) in enumerate(tr_px):
        xi, yi = int(round(x + np.sin(y * 0.3) * 0.8)), int(round(y))
        if (xi, yi) in seen: continue
        seen.add((xi, yi))
        if len(seen) % 3 == 0 and land[yi, xi] and not sab[yi, xi] and min(np.hypot(xi - ox_, yi - oy_) for ox_, oy_ in OASES) > 5:
            img[yi, xi] = img[yi, xi] * 0.35 + np.array([244, 228, 190.]) * 0.65
    for ox_, oy_ in OASES:
        pool = ell(ox_, oy_, 2.6, 1.9, 10) < 1
        img[pool & land] = (64, 132, 168)
        img[pool & land & (ell(ox_ - 0.6, oy_ - 0.4, 1.2, 0.8, 0) < 1)] = (120, 186, 206)
        for t in range(8):
            if hash2(ox_, oy_ + t, 33) < 0.2: continue
            an = t / 8 * 2 * np.pi + hash2(ox_, t, 34) * 0.5
            px, py = int(round(ox_ + np.cos(an) * 4.2)), int(round(oy_ + np.sin(an) * 3.3))
            if land[py, px]:
                img[py, px] = (52, 104, 46); img[py - 1, px] = (112, 164, 70)
    # pirate cliffs: dark rock, a cliff band, no sand rim
    pc = PRV == 'piratecliff'
    mix(img, pc, (70, 66, 62), 0.25)
    img[pc & inner & (dt_land <= 2)] *= 0.78
    img[pc & (hv > 0.94)] *= 0.75
    # ── fog swamp (+ the reed delta): pools, reeds, dark wet ground ──
    swp = swamp | (PRV == 'reedmouth')
    mix(img, swp, (54, 70, 58), 0.16)
    pn = vnoise(3, 121) + vnoise(2, 122) * 0.5
    pool = swp & (pn > 1.45) & (dt_land > 1) & ~river
    img[pool] = (58, 92, 96)
    reed = swp & ~pool & (hv > 0.93)
    img[reed] = img[reed] * 0.4 + np.array([170, 176, 86]) * 0.6
    # ── forests: canopy stipple (a light crown and a shadow per tree) ──
    for tm, (lo, hi) in (((forest | (PRV == 'mistshore')) & ~sker, (1.16, 0.74)), (swp & (hv > 0.5), (1.08, 0.86))):
        cxx, cyy = xx // 3, yy // 3
        ox = (hash2(cxx, cyy, 1) * 2).astype(int); oy = (hash2(cxx, cyy, 2) * 2).astype(int)
        tree = hash2(cxx, cyy, 4) < 0.8
        crown = tm & tree & (xx % 3 == ox) & (yy % 3 == oy)
        shadow = tm & np.roll(np.roll(crown, 1, 0), 1, 1) & ~crown
        img[crown] *= lo; img[shadow] *= hi
    # ── crownlands: a field patchwork (brick-laid, slightly rotated plots, +-6 % lightness, hedges) ──
    crf = (REG == 'crownlands') & (TER == 'plains') & inner & (dt_land > 1)
    th = np.radians(np.where(PRV == 'westmarch', -8, np.where(np.isin(PRV, ['granary', 'lakeside', 'silverroad']), 22, 12)))   # plots turn by district
    u = (xx * np.cos(th) + yy * np.sin(th)) / 8.5
    v = (-xx * np.sin(th) + yy * np.cos(th)) / 6.0
    fu = np.floor(u).astype(int); fv = np.floor(v + 0.5 * (fu % 2)).astype(int)
    fval = hash2(fu, fv, 7)
    fac = np.where(fval < 0.33, 0.94, np.where(fval < 0.66, 1.0, 1.06))
    img[crf] *= fac[crf][:, None]
    hedge = crf & ((fu != np.roll(fu, 1, 1)) | (fv != np.roll(fv, 1, 0))) & (hash2(fu, fv, 8) < 0.55)
    img[hedge] *= 0.92
    # ── Seren coast: vineyard / terrace rows in patches ──
    sc = (REG == 'serencoast') & inner & (dt_land > 2) & (vnoise(9, 131) > 0.15)
    vine = sc & (yy % 2 == 0) & ((xx + yy // 2) % 3 != 0)
    img[vine] = img[vine] * 0.78 + np.array([70, 96, 52.]) * 0.22
    # ── holy lands: a raised tableland; its escarpment drawn as hachures on the plateau edge (ticks 3-4 px long,
    #    perpendicular to the rim, every ~3 px, facing the lowland), with a 1 px lit rim at the top of the slope ──
    holyR = land & (REG == 'holylands') & ~mtn
    low_ok = land & ~holyR & ~mtn & ~er
    border = holyR & touches(low_ok)
    hdist = ndi.distance_transform_edt(holyR)
    near_low = ndi.distance_transform_edt(~low_ok) <= hdist + 1.5          # the plateau edge that faces lowland
    gsm = ndi.gaussian_filter(holyR.astype(float), 1.6)
    gyh, gxh = np.gradient(gsm)
    acc = []
    for y, x in sorted(zip(*np.where(border)), key=lambda p: (p[0] * 7 + p[1] * 3) % 997):
        if any((x - ax) ** 2 + (y - ay) ** 2 < 3.1 ** 2 for ax, ay in acc):
            continue
        acc.append((x, y))
        nx_, ny_ = gxh[y, x], gyh[y, x]; nn = np.hypot(nx_, ny_) or 1           # inward normal
        nx_, ny_ = nx_ / nn, ny_ / nn
        ln = 3 + (hash2(x, y, 41) > 0.45)
        for s in range(1, ln + 1):
            X, Y = int(round(x + nx_ * s)), int(round(y + ny_ * s))
            if 0 <= X < W and 0 <= Y < H and holyR[Y, X] and not er[Y, X]:
                img[Y, X] = img[Y, X] * (0.22 + 0.1 * s) + np.array([84, 70, 50.]) * (0.78 - 0.1 * s)
    rimh = holyR & ~er & near_low & (hdist > 4.2) & (hdist <= 5.4)
    img[rimh] = img[rimh] * 0.7 + np.array([255, 250, 232.]) * 0.3
    mix(img, holyR & inner & (hv > 0.5), (252, 246, 224), 0.08)
    # ── duchies: rolling hills drawn as 7 px arcs, a lit west flank and a shadowed east flank ──
    duk = (REG == 'duchies') & ~forest & ~frost & inner & (dt_land > 4)
    HILL = ['..LLD..', '.L..sD.', 'L..ssSD']
    for cx, cy, h in rng_cells(14, 11, 61):
        if h < 0.62:
            put(img, cx - 3, cy - 1, HILL, {'L': ('mix', (196, 222, 206), 0.38), 'D': ('mul', 0.58), 's': ('mul', 0.86), 'S': ('mul', 0.76)}, duk)
    # ── skerries: angular bare rock (lit NW faces, dark SE faces), snow-capped in the north; barrier isles are sand ──
    rock = sker & (REG != 'fogswamp')
    img[rock] = (112, 114, 122)
    nw_face = rock & (~np.roll(land, 1, 0) | ~np.roll(land, 1, 1))
    se_face = rock & (~np.roll(land, -1, 0) | ~np.roll(land, -1, 1))
    img[nw_face] = (150, 152, 160); img[se_face & ~nw_face] = (78, 80, 90)
    img[rock & nw_face & frost & (~np.roll(land, 1, 0))] = (236, 242, 250)
    stack = rock & mtn
    img[stack] = (60, 48, 48); img[stack & nw_face] = (96, 74, 68)
    bar = sker & (REG == 'fogswamp')
    img[bar] = (206, 190, 142); img[bar & se_face] = (178, 162, 118)
    # ── isles ──
    rface = np.cos(np.arctan2(yy - RSY, xx - RSX) - np.radians(135))
    rcone = rs & (np.hypot((xx - RSX) / 10, (yy - RSY) / 7) < 1)
    mix(img, rs, (66, 52, 50), 0.45)
    shade_rs = (0.8 + 0.4 * (rface * 0.5 + 0.5)) * (0.9 + 0.25 * np.clip(1 - np.hypot((xx - RSX) / 10, (yy - RSY) / 7), 0, 1))
    img[rcone] *= shade_rs[rcone][:, None]
    mix(img, trs, (232, 212, 160), 0.62)
    mix(img, hr & (hv > 0.85), (90, 84, 80), 0.5)
    mix(img, wre, (112, 108, 104), 0.35)
    img[wre & (hv > 0.9)] *= 0.8

    # ── sea: navy + dots (game); shallows by shore type, blended along the coast (no seams) ──
    seac = np.where((((xx * 3 + yy * 5) % 37 == 0) | ((xx + yy * 2) % 53 == 0))[..., None], np.array([51, 68, 122.]), np.array([36, 48, 94.]))
    SH = {'desert': ((76, 156, 156), 12, 0.55), 'plains': ((62, 112, 138), 11, 0.40), 'coast': ((66, 130, 146), 11, 0.45),
          'holy': ((62, 112, 138), 11, 0.40), 'forest': ((52, 92, 120), 8, 0.38), 'swamp': ((70, 104, 100), 12, 0.45),
          'frost': ((92, 120, 150), 6, 0.40), 'mountain': ((30, 44, 86), 4, 0.0), '': ((62, 96, 128), 10, 0.35)}
    wat = ~land
    clf = wat & ((NT == 'mountain') | (NP == 'piratecliff'))
    Cf = np.zeros((H, W, 3)); Rf = np.zeros((H, W)); Af = np.zeros((H, W))
    for t, (c, rr, aa) in SH.items():
        mm = wat & (NT == t)
        Cf[mm] = c; Rf[mm] = rr; Af[mm] = aa
    Cf[clf] = (30, 44, 86); Rf[clf] = 4; Af[clf] = 0.0
    wsm = ndi.gaussian_filter(wat.astype(float), 5) + 1e-6
    Cs = np.stack([ndi.gaussian_filter(Cf[..., i] * wat, 5) for i in range(3)], -1) / wsm[..., None]
    Rs = ndi.gaussian_filter(Rf * wat, 5) / wsm; As = ndi.gaussian_filter(Af * wat, 5) / wsm
    cw = ndi.gaussian_filter(clf.astype(float), 5) / wsm                                  # how much of this shore is cliff
    ramp = np.clip(1 - dt_sea / np.maximum(Rs, 1), 0, 1) ** 1.5 * As
    ramp = ramp * np.where(inlet, 0.35, 1.0)
    seac = seac * (1 - ramp[..., None]) + Cs * ramp[..., None]
    rim2 = wat & (dt_sea <= 2) & ~inlet
    k2 = 0.4 * (1 - np.clip(cw * 1.6, 0, 1))
    seac[rim2] = seac[rim2] * (1 - k2[rim2][:, None]) + np.array([70, 120, 128.]) * k2[rim2][:, None]
    kd = np.clip(cw * 1.6, 0, 1) * (dt_sea <= 1.5)
    seac = seac * (1 - kd[..., None]) + np.array([22, 30, 62.]) * kd[..., None]
    kin = np.where(NT == 'frost', 0.3, 0.12)                                                 # fjords deep and dark; rias less so
    seac[inlet] = seac[inlet] * (1 - kin[inlet][:, None]) + np.array([26, 40, 78.]) * kin[inlet][:, None]
    # tidal flats off the swamp coast (mud banks with creeks), light mud fans at the delta mouths, light lagoons
    tf = sea & (NR == 'fogswamp') & (dt_sea <= 5 + vnoise(5, 101) * 2.0) & ~lagoon_sw
    creek = np.abs(aniso(4, 102, 80, 1.6)) < 0.12
    seac[tf & ~creek] = seac[tf & ~creek] * 0.35 + np.array([128, 124, 96.]) * 0.65
    seac[tf & ~creek & (hv > 0.8)] *= 0.9
    for mx, my in ((99, 346), (118, 350), (139, 344)):
        fan = sea & (ell(mx, my + 2, 7.5, 5.0, 0) < 1) & (dt_sea <= 7)
        fk = np.clip(1.15 - ell(mx, my + 2, 7.5, 5.0, 0), 0, 1)
        seac[fan] = seac[fan] * (1 - fk[fan][:, None] * 0.8) + np.array([176, 164, 120.]) * fk[fan][:, None] * 0.8
    seac[lagoon_sw] = seac[lagoon_sw] * 0.3 + np.array([112, 150, 128.]) * 0.7
    seac[lagoon_e] = seac[lagoon_e] * 0.3 + np.array([96, 184, 180.]) * 0.7
    # drift ice: a few small floes in the fjord mouths only
    for fx, fy, n in ((61, 12, 4), (139, 14, 3), (237, 11, 5), (313, 18, 3), (367, 10, 4)):
        pts_ = [(0, 0), (1, 0), (0, 1), (-1, 0), (1, 1)][:n]
        for dx, dy in pts_:
            X, Y = fx + dx, fy + dy
            if sea[Y, X] and dt_sea[Y, X] >= 2:
                seac[Y, X] = (222, 232, 244)
                if sea[Y + 1, X] and (dx, dy + 1) not in pts_: seac[Y + 1, X] = seac[Y + 1, X] * 0.6 + np.array([150, 176, 204.]) * 0.4
    # sea stacks off the spine: surf rings
    surf_s = sea & (dt_sea <= 1.0) & (NP != '') & np.isin(NP, ['dragon', 'wyverncliff', 'lavacave', 'obsidian']) & \
        touches(sker & mtn) & (hv > 0.55) & (yy < ndi.center_of_mass(sker & mtn)[0] + 1)
    seac[surf_s] = (214, 226, 232)
    # coral: the Treasure atoll lagoon (turquoise, open through its SE pass), its outer reef flat, Bell Reef's surf ring
    br = sea & (NP == 'bellreef') & (dt_sea >= 2) & (dt_sea <= 4)
    seac[br] = seac[br] * 0.4 + np.array([96, 188, 186.]) * 0.6
    surf = br & (dt_sea > 3) & ((xx * 7 + yy * 3) % 5 == 0)
    seac[surf] = (232, 244, 240)
    reef = sea & (NP == 'treasure') & (dt_sea <= 3) & ~atoll_lag
    seac[reef] = seac[reef] * 0.45 + np.array([90, 176, 178.]) * 0.55
    seac[reef & (dt_sea > 2) & ((xx * 5 + yy * 7) % 6 == 0)] = (226, 240, 236)
    lagc = np.array([98, 196, 190.]) * (1 - 0.18 * np.clip(dt_sea / 4, 0, 1))[..., None]
    seac[atoll_lag] = lagc[atoll_lag]
    seac[rs_bay] = seac[rs_bay] * 0.35 + np.array([70, 116, 136.]) * 0.65                   # Red Sail caldera harbour
    # wrecks on the Wreck Isles reef
    for wx, wy in ((543, 351), (566, 333)):
        for dx, c in ((-1, (104, 76, 54)), (0, (120, 88, 60)), (1, (104, 76, 54))):
            if sea[wy, wx + dx]: seac[wy, wx + dx] = c
        if sea[wy - 1, wx]: seac[wy - 1, wx] = (60, 44, 34)
        for dx, dy in ((-2, 1), (2, -1), (3, 1)):
            if sea[wy + dy, wx + dx]: seac[wy + dy, wx + dx] = (214, 228, 232)
    img[~land] = seac[~land]
    # lakes: frozen in the north, blue elsewhere; the caldera is warm and sulphurous
    lk_t = NT
    img[lakes] = img[lakes] * 0.5 + np.array([70, 128, 150.]) * 0.5
    fl = lakes & (lk_t == 'frost')
    img[fl] = np.where(((xx + yy * 3) % 7 == 0)[fl][:, None], np.array([200, 222, 238.]), np.array([176, 206, 228.]))
    al2 = (sea | lakes) & (np.hypot(xx - VX, yy - VY) < 5.5)
    img[al2] = img[al2] * 0.4 + np.array([70, 104, 88.]) * 0.6
    img[river] = np.where(frost[river][:, None], np.array([150, 186, 214.]), np.array([64, 112, 150.]))

    # ── borders (buildBase2): coast band by shore type, faction border dark, region x0.5, province x0.74, ridge cuts ──
    Lr = np.roll(label, 1, 1); Lu = np.roll(label, 1, 0)
    m = np.where(Lr != label, Lr, np.where(Lu != label, Lu, -1)); m[:, 0] = -1; m[0, :] = np.where(m[0, :] == Lu[0, :], -1, m[0, :])
    b = land & (m >= 0) & ~er
    mm = np.clip(m, 0, None)
    fb = b & (own_of[mm] != own_of[L]); rb = b & ~fb & (reg_of[mm] != reg_of[L]); pb = b & ~fb & ~rb
    img[pb] *= 0.74; img[rb] *= 0.5; img[fb] = (22, 16, 26)
    COAST = {'frost': (226, 236, 246), 'mountain': (82, 60, 52), 'desert': (244, 226, 174), 'swamp': (132, 136, 98),
             'forest': (170, 168, 152), 'plains': (236, 218, 170), 'holy': (236, 218, 170), 'coast': (236, 218, 170)}
    for t, c in COAST.items():
        img[er & (TER == t) & ~sker] = c
    img[er & (PRV == 'mistshore')] = COAST['forest']
    img[er & (PRV == 'reedmouth') & ~sker] = COAST['swamp']
    img[er_inlet & frost & ~sker] = (128, 146, 172)                                       # fjord walls: shadowed rock, no white rim
    img[er_inlet & (forest | (PRV == 'mistshore')) & ~sker] = (112, 116, 106)
    img[er & (REG == 'oasisroad') & (TER == 'plains')] = COAST['desert']
    beach2 = land & ~er & (dt_land <= 2) & (desert | (REG == 'oasisroad')) & ~pc & ~sker
    mix(img, beach2, (236, 214, 160), 0.6)
    img[er & pc] = (62, 54, 52)
    img[er & rs] = (88, 68, 60)
    img[er & trs] = (240, 226, 184)
    img[er & trs & touches(atoll_lag)] = (206, 190, 148)
    img[er & (hr | wre)] = (150, 140, 128)
    img[er & wre & se_face] = (104, 98, 92)
    img[er & cone_m] = (66, 50, 46)
    img[rim] = (62, 44, 42); img[rim_lit] = (196, 86, 40); img[rim_lit & (hv > 0.55)] = (244, 150, 60)
    # lava flows from the caldera rim: they wiggle and taper (2 px -> 1 px), bright at the vent, dark red at the toe
    for k_, pts in enumerate(([(461, 25), (458, 27.5), (455, 27), (452, 29), (450, 31)], [(470, 26), (472.5, 29), (472, 32), (474.5, 35)])):
        P_ = line_px(pts, 0.3)
        for i, (x, y) in enumerate(P_):
            f = i / max(1, len(P_) - 1)
            x += np.sin(i * 0.35 + k_) * 0.6
            c = np.array([252, 170, 60.]) * (1 - f) + np.array([150, 44, 28.]) * f
            for dx, dy in ([(0, 0), (1, 0)] if f < 0.45 else [(0, 0)]):
                X, Y = int(round(x)) + dx, int(round(y)) + dy
                if 0 <= X < W and 0 <= Y < H and land[Y, X]:
                    img[Y, X] = c
    cliff2 = land & ~er & (dt_land <= 2) & mtn & ~cone_m
    img[cliff2] *= 0.8
    img[er & rock] = img[er & rock]                                                          # skerries keep their faces
    img[er & stack] = (54, 42, 42)
    ridge1 = cutb | (np.roll(cutb, 1, 1) | np.roll(cutb, 1, 0)) & land
    img[ridge1 & land] = (92, 62, 44)
    img[cutb & land & ((xx + yy) % 4 == 0)] = (236, 220, 196)
    return img

FONT = os.path.join(HERE, 'galmuri11.ttf'); FONTB = os.path.join(HERE, 'galmuri11b.ttf')
REGION_NAMES = {k: v['name'] for k, v in w['regions'].items()}
GLY = {
    'castle': ['X.X.X', 'XXXXX', 'XX.XX', 'XX.XX', 'XXXXX'], 'fort': ['X.X.X', 'X.X.X', 'XXXXX', 'X...X', 'XXXXX'],
    'temple': ['..X..', '.XXX.', '..X..', 'XXXXX', 'X.X.X'], 'tower': ['.XXX.', '.X.X.', '.XXX.', '.XXX.', 'XXXXX'],
    'cave': ['.XXX.', 'XXXXX', 'XX.XX', 'X...X', 'X...X'], 'nest': ['X...X', '.X.X.', 'XXXXX', 'XXXXX', '.XXX.'],
    'market': ['..X..', '.XXX.', 'XXXXX', 'X.X.X', 'X.X.X'], 'harbor': ['..X..', 'XXXXX', '..X..', 'X.X.X', '.XXX.'],
    'spring': ['..X..', '.XXX.', 'XXXXX', 'XXXXX', '.XXX.'], 'ruin': ['X.X..', 'X.X.X', 'XXX.X', 'XXXXX', 'XXXXX'],
}
STAR = ['...X...', '..XXX..', 'XXXXXXX', '.XXXXX.', '.XX.XX.', 'X.....X']
GATE = ['X.X.X', '.XXX.', 'XX.XX', '.XXX.', 'X.X.X']

def stamp(d, pat, x, y, s, col, outline=(18, 14, 12)):
    h = len(pat); wd = len(pat[0]); ox = x - (wd * s) // 2; oy = y - (h * s) // 2
    for j, row in enumerate(pat):
        for i, c in enumerate(row):
            if c == 'X':
                d.rectangle((ox + (i - 1) * s, oy + (j - 1) * s, ox + (i + 2) * s - 1, oy + (j + 2) * s - 1), fill=outline)
    for j, row in enumerate(pat):
        for i, c in enumerate(row):
            if c == 'X':
                d.rectangle((ox + i * s, oy + j * s, ox + (i + 1) * s - 1, oy + (j + 1) * s - 1), fill=col)

def markers(p):          # js/map.js: capital star + landmark glyphs, never seals
    out = ['star'] if p['capital'] else []
    for lk in p['landmarks']:
        l = w['landmarks'][lk]
        if l['icon'] == 'seal' or (l['owner'].get('capital') and l['icon'] != 'gate'):
            continue
        out.append(l['icon'])
    return out

def outlined(d, xy, txt, font, fill, out=(16, 12, 10), r=1):
    x, y = xy
    for ox in range(-r, r + 1):
        for oy in range(-r, r + 1):
            if ox or oy: d.text((x + ox, y + oy), txt, font=font, fill=out)
    d.text((x, y), txt, font=font, fill=fill)

def region_spot(r, S, prov_names):
    m = (reg_of[L] == r) & land
    ys, xs = np.where(m)
    cx, cy = xs.mean(), ys.mean()
    pts = [pos[k] for k in w['regions'][r]['provinces']]
    best = min(pts, key=lambda q: (q[0] - cx) ** 2 + (q[1] - cy) ** 2)
    cx, cy = (cx + best[0]) / 2, (cy + best[1]) / 2 + (14 if prov_names else 9)
    if r == 'isles': cx, cy = cx, 322          # js/map.js: the isles label row is fixed at y = 322
    return cx, cy

# ── region names as js/map.js places them (full view): default spot, then the nearest free candidate that keeps clear of
#    capital stars (9x8), landmark icons (18x18) and earlier names (placeRegionLabels, commit ac26ea2) ──
def clampv(v, a, b): return max(a, min(b, v))
def inside(X, wd): return clampv(X, int(np.ceil(wd / 2)) + 3, W - int(np.ceil(wd / 2)) - 3)
def mark_boxes():
    out = []
    for k in keys:
        x, y = pos[k]
        ms = markers(PV[k])
        row = [(9, 8) if m == 'star' else (18, 18) for m in ms]
        top = max(h for _, h in row) / 2 if row else 3
        lo = int(np.ceil(top)) + 5; hi = min(H - int(np.ceil(top)) - 1, H - 13 - 1 - 10)
        Y = clampv(round(y) - 4, lo, max(lo, hi))
        total = sum(wd for wd, _ in row)
        cx = round(x) - total // 2
        for wd, h in row:
            out.append((cx, Y - h // 2, wd, h)); cx += wd
    return out
def place_region_labels():
    f = ImageFont.truetype(FONTB, 11)
    d0 = ImageDraw.Draw(Image.new('L', (8, 8)))
    boxes = mark_boxes(); placed = []; out = {}
    hit = lambda a, b: a[0] < b[0] + b[2] and b[0] < a[0] + a[2] and a[1] < b[1] + b[3] and b[1] < a[1] + a[3]
    free = lambda bx: not any(hit(bx, b) for b in boxes) and not any(hit(bx, b) for b in placed)
    regs = []
    for r, R in w['regions'].items():
        name = R['name']
        l, t, rr, b = d0.textbbox((0, 0), name, font=f, anchor='mt')
        wd = d0.textlength(name, font=f)
        box = (lambda l, t, rr, b: (lambda X, Y: (int(np.floor(X + l)) - 2, int(np.floor(Y + t)) - 2, int(np.ceil(rr - l)) + 4, int(np.ceil(b - t)) + 4)))(l, t, rr, b)
        m = (reg_of[L] == r) & land
        ys, xs = np.where(m); cx, cy = xs.mean(), ys.mean()
        best = min((pos[k] for k in R['provinces']), key=lambda q: (q[0] - cx) ** 2 + (q[1] - cy) ** 2)
        x, y = (cx + best[0]) / 2, (ISLES_LABEL_Y if r == 'isles' else (cy + best[1]) / 2 + 9)
        regs.append(dict(r=r, w=wd, box=box, X0=inside(round(x), wd + 2), Y0=min(round(y), H - 14), m=m))
    moving = []
    for g in regs:
        bx = g['box'](g['X0'], g['Y0'])
        if free(bx): out[g['r']] = (g['X0'], g['Y0']); placed.append(bx)
        else: moving.append(g)
    offs = sorted(((dx, dy) for dy in range(-30, 31, 3) for dx in range(-48, 49, 4)), key=lambda a: a[0] ** 2 + (a[1] * 1.5) ** 2)
    for g in moving:
        ys, xs = np.where(g['m']); rb = (xs.min(), ys.min(), xs.max(), ys.max())
        def land_frac(b):
            sub = g['m'][max(0, b[1]):min(H, b[1] + b[3]), max(0, b[0]):min(W, b[0] + b[2])]
            return sub.sum() / (b[2] * b[3])
        in_box = lambda b: b[0] >= rb[0] and b[1] >= rb[1] and b[0] + b[2] - 1 <= rb[2] and b[1] + b[3] - 1 <= rb[3]
        landp = boxed = None
        for dx, dy in offs:
            X, Y = inside(g['X0'] + dx, g['w'] + 2), clampv(g['Y0'] + dy, 2, H - 14)
            bx = g['box'](X, Y)
            if not free(bx): continue
            if land_frac(bx) >= 0.6: landp = (X, Y, bx); break
            if not boxed and in_box(bx): boxed = (X, Y, bx)
        pick = landp or boxed
        if pick: out[g['r']] = pick[:2]; placed.append(pick[2])
        else: out[g['r']] = (g['X0'], g['Y0']); placed.append(g['box'](g['X0'], g['Y0']))
    return out
ISLES_LABEL_Y = 314   # proposed js/map.js:186 value for B2 (the repo has 322, which sits on the Treasure / Bell Reef tops)
LABEL_AT = place_region_labels()
print('region labels (x centre, text top):', LABEL_AT)

def draw(small, S, prov_names, marks=True, fsize=None):
    im = Image.fromarray(small.clip(0, 255).astype(np.uint8)).resize((W * S, H * S), Image.NEAREST)
    d = ImageDraw.Draw(im)
    for a, b in w['seaLanes']:
        (ax, ay), (bx, by) = pos[a], pos[b]
        n = int(max(abs(ax - bx), abs(ay - by)))
        for t_ in range(0, n, 3):
            x = int(ax + (bx - ax) * t_ / n); y = int(ay + (by - ay) * t_ / n)
            if label[y, x] < 0 and not lakes[y, x]:
                d.rectangle((x * S, y * S, x * S + S - 1, y * S + S - 1), fill=(190, 220, 230))
    if marks:
        for k in keys:
            ms = markers(PV[k])
            step = 8 * S
            x0 = pos[k][0] * S - (len(ms) - 1) * step // 2
            yc = pos[k][1] * S - (5 * S if prov_names else 4 * S)
            for i, kind in enumerate(ms):
                X = int(x0 + i * step)
                if kind == 'star': stamp(d, STAR, X, int(yc), S, (246, 204, 70))
                elif kind == 'gate': stamp(d, GATE, X, int(yc), S, (255, 255, 255))
                elif kind in GLY: stamp(d, GLY[kind], X, int(yc), S, (244, 232, 198))
    if prov_names:
        f = ImageFont.truetype(FONT, 11)
        PZ = {pz['province']: pz['name'] for pz in w['passes']}
        for k in keys:
            p = PV[k]; t = p['short']; pz = PZ.get(k)
            lines = [(t, (20, 16, 14), (242, 234, 212))]
            if pz and (pz.startswith(t) or t.startswith(pz)): lines = [('▲' + pz, (70, 46, 30), (250, 226, 180))]
            elif pz: lines.append(('▲' + pz, (70, 46, 30), (250, 226, 180)))
            X, Y = pos[k][0] * S, pos[k][1] * S + 3
            for txt, bg, fg in lines:
                tw = d.textlength(txt, font=f)
                X2 = min(max(X, tw / 2 + 4), W * S - tw / 2 - 4)
                d.rectangle((X2 - tw / 2 - 2, Y, X2 + tw / 2 + 1, Y + 12), fill=bg)
                d.text((X2 - tw / 2, Y), txt, font=f, fill=fg); Y += 13
    else:
        fr = ImageFont.truetype(FONTB, fsize or (11 * S + 2))
        for r, name in REGION_NAMES.items():
            X, Y = LABEL_AT[r]          # js/map.js: centre x, text top y (textBaseline 'top')
            for ox in (-S, 0, S):
                for oy in (-S, 0, S):
                    if ox or oy: d.text((X * S + ox, Y * S + oy), name, font=fr, fill=(16, 12, 10), anchor='mt')
            d.text((X * S, Y * S), name, font=fr, fill=(255, 238, 190), anchor='mt')
    return im

game = compose()
draw(game, 2, False).save(os.path.join(HERE, 'preview.png'))
draw(game, 2, True).save(os.path.join(HERE, 'preview_zoom.png'))
draw(game, 1, False, marks=True, fsize=11).save(os.path.join(HERE, 'native.png'))
Image.fromarray(game.clip(0, 255).astype(np.uint8)).resize((W * 2, H * 2), Image.NEAREST).save(os.path.join(HERE, 'preview_clean.png'))
print('ok', (land & ~lakes).mean())
