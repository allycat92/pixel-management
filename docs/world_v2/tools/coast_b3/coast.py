"""Concept B (Mediterranean): procedural land mask for Erden v2.
A hand-authored coarse coast polygon is pushed around by fractal value noise
(several octaves, stronger on the Atlantic west and the fjord north), then carved:
fjords, estuaries, a port bay, inland lakes; islands are irregular noisy archipelago blobs.
Every mainland seed keeps a land disk so no province can drown."""
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

W, H = 640, 360
SS = 4  # supersampling for the coarse polygon

# Concept B coast, in the final 640x360 frame (seeds are pulled toward the middle by T below, <= 15 px).
# clockwise from the elf-temple point (west)
COAST = [
    # Atlantic north-west: elf-temple point, deepwood sound, whitefang peninsula (Norway-like, fjord-cut)
    (27, 121), (31, 110), (36, 100), (40, 92), (38, 80), (44, 68), (50, 60), (46, 50), (38, 42), (28, 34), (20, 24),
    (18, 14), (26, 8), (38, 10), (50, 16), (60, 24), (68, 20), (78, 14), (88, 16), (96, 24), (104, 26),
    # north coast (frost marches): skad harbour, snow-wolf bay, icethrone peninsula (Jutland-like), frost bay
    (116, 30), (128, 26), (140, 24), (152, 22), (166, 22), (176, 26), (184, 34), (192, 42), (204, 42), (214, 34),
    (222, 24), (230, 14), (238, 6), (248, 2), (260, 3), (270, 8), (276, 16), (282, 26), (292, 32), (300, 30),
    (308, 26), (318, 24), (328, 22), (340, 18), (352, 16), (364, 18), (374, 22), (384, 28), (392, 24), (398, 16),
    # blizzard cape, then the cliffs of the dragon's spine
    (404, 10), (412, 8), (420, 14), (426, 22), (434, 28), (444, 26), (456, 24), (468, 26), (480, 30), (492, 36),
    (504, 38), (516, 38), (528, 34), (536, 34), (543, 39), (549, 43), (555, 42), (561, 37), (567, 30), (574, 26), (584, 24), (594, 20), (604, 20),
    (612, 26), (616, 36), (614, 46),
    # east coast (spine, red sand, khanate): salt-flat bay, khanate bay
    (612, 58), (616, 70), (618, 84), (614, 90), (606, 94), (597, 97), (589, 101), (587, 106), (594, 108), (603, 111), (611, 117), (616, 124), (618, 138), (616, 154), (612, 164),
    (600, 169), (594, 173), (604, 180), (616, 188), (618, 204), (614, 218), (618, 228), (613, 235), (604, 240), (595, 244), (589, 249),
    (592, 253), (600, 256), (609, 262), (616, 270), (622, 290),
    # the boot: steppe heel, gulf of wrecks, temple coast, pirate toe
    (620, 306), (617, 318), (612, 330), (606, 338), (597, 337), (588, 330), (580, 321), (570, 314), (558, 312),
    (546, 313), (536, 317), (530, 323), (523, 329), (514, 335), (505, 340), (497, 340), (491, 334), (488, 326), (488, 317), (487, 309),
    # strait + lighthouse cape
    (486, 302), (484, 302), (481, 306), (479, 311), (473, 313), (466, 311), (460, 306), (452, 301),
    # Seren coast: shipyard, port bay, smugglers
    (445, 299), (439, 295), (432, 296), (426, 300), (420, 297), (414, 300), (402, 299), (392, 304), (384, 306), (376, 302), (368, 298), (360, 301), (351, 299),
    # silver road promontory toward the Red Sail isles
    (342, 299), (337, 305), (329, 309), (320, 310), (312, 306), (305, 299), (301, 293),
    # Mirror gulf (deep bay of the inner sea, Astra river mouth)
    (293, 287), (285, 281), (276, 279), (268, 276), (261, 272), (255, 266), (250, 268), (247, 274), (239, 279), (229, 280), (220, 287),
    # drowned-village promontory
    (215, 299), (217, 311), (211, 322), (201, 326), (190, 320), (178, 318), (167, 316),
    # reed estuary + black water delta (Low Countries)
    (153, 318), (138, 318), (123, 320), (108, 316), (92, 318), (77, 314), (64, 309), (52, 299), (42, 289),
    # west coast: fog wood, mist-shore cape (Brittany-like, elf lighthouse), moon bay
    (35, 279), (33, 268), (36, 256), (42, 246), (40, 236), (34, 228), (26, 220), (18, 212), (10, 204), (4, 196),
    (4, 186), (10, 178), (20, 174), (29, 168), (35, 161), (39, 151), (41, 144), (35, 136), (27, 131),
]

# carved water (sea-connected): polyline, start width, end width (end = inland tip)
FJORDS = [   # polyline from the sea inland, width at the start, width at the tip (>= 2.6 px: no hairlines) -- even taper
    # ── fog swamp delta: black water estuary + distributary mouths in the reed delta lobe ──
    ([(81, 320), (79, 311), (73, 303)], 6, 2.8),                          # black water mouth
    ([(50, 301), (58, 295)], 6, 2.8),
    ([(97, 349), (100, 341), (103, 335)], 4.6, 3.0),                     # B3.1 delta distributary mouths (west, centre, east);
    ([(118, 354), (118, 346), (117, 339)], 4.6, 3.0),                    #   the river channels on the lobe are drawn by the renderer
    ([(141, 346), (136, 340), (132, 335)], 4.6, 3.0),
    ([(182, 322), (178, 312)], 6, 2.8),                                   # drowned village creek
    ([(628, 70), (614, 71), (606, 70), (600, 66)], 7.0, 2.6),             # orc ria
    ([(606, 70), (603, 77)], 3.0, 2.6),
    ([(480, 6), (474, 12), (470, 17)], 5.6, 4.6),                         # lava cave caldera mouth, open to the NE (the caldera is CALDERA)
    ([(394, 300), (394, 293), (394, 288)], 4.2, 3.8),                     # B3.1 Seren harbour entrance (the basin is CALDERA)
]
# B3.1 coast-relative carving: the width runs from w_mouth where the line first meets land to w_head at its inland tip
# (a wedge, never under 3 px: no hairlines), plus a small sound (extra width) that flares the mouth.
# (polyline from the sea inland, w_mouth, w_head, sound)
RIAS = [
    # ── frost march: long winding glacial fjords, each with a bend, tapering from a sound at the mouth ──
    ([(36, 6), (39, 18), (45, 26), (44, 34), (48, 40)], 5.6, 3.0, 2.6),               # white cape fjord
    ([(60, 4), (63, 20), (66, 30), (73, 37), (75, 46)], 6.0, 3.0, 2.6),               # whitefang west fjord
    ([(66, 30), (58, 35), (55, 39)], 3.6, 3.0, 0.0),                                  #   its arm
    ([(84, 4), (85, 20), (81, 30), (84, 40), (90, 50), (95, 56)], 6.0, 3.0, 2.8),     # whitefang fjord (ends at the elder wood)
    ([(106, 4), (108, 18), (112, 26), (110, 33), (113, 37)], 5.4, 3.0, 2.4),
    ([(138, 4), (140, 22), (137, 32), (142, 42), (148, 50)], 6.0, 3.0, 2.8),          # skad ice harbour
    ([(139, 33), (133, 37)], 3.6, 3.0, 0.0),
    ([(170, 6), (171, 24), (174, 32), (170, 40), (172, 46)], 5.6, 3.0, 2.4),
    ([(192, 26), (191, 44), (187, 52), (192, 60)], 5.6, 3.0, 2.4),                    # snow-wolf fjord
    ([(222, 24), (222, 38), (217, 45), (218, 51)], 5.2, 3.0, 2.2),
    ([(234, 2), (236, 16), (241, 26), (239, 33), (243, 41)], 6.0, 3.0, 2.6),          # icethrone west fjord
    ([(266, 2), (265, 16), (261, 24), (264, 31), (262, 36)], 5.6, 3.0, 2.4),          # icethrone east fjord (its head is the long lake)
    ([(284, 12), (285, 30), (281, 40), (283, 48), (286, 55)], 5.6, 3.0, 2.4),
    ([(312, 8), (312, 28), (309, 37), (311, 44), (308, 50)], 6.0, 3.0, 2.8),          # frost canyon fjord (bends west, clear of mana spring)
    ([(311, 33), (317, 38)], 3.6, 3.0, 0.0),                                          #   its east arm
    ([(366, 2), (366, 18), (371, 27), (368, 33), (371, 39)], 5.6, 3.0, 2.4),          # mana spring fjord
    ([(392, 2), (392, 20), (388, 28), (391, 34), (393, 38)], 5.6, 3.0, 2.4),          # blizzard fjord
    ([(418, 2), (419, 16), (423, 22), (421, 28)], 5.0, 3.0, 2.0),
    # ── elder / silver wood: Galician rias, wedge-shaped drowned valleys widening seaward (one with a side arm) ──
    ([(28, 84), (40, 87), (52, 90)], 8.5, 3.0, 1.5),                                  # deepwood sound
    ([(42, 88), (47, 81)], 3.6, 3.0, 0.0),
    ([(22, 106), (36, 108), (45, 110), (52, 114)], 8.5, 3.0, 1.5),                    # temple ria
    ([(20, 138), (36, 139), (45, 141), (52, 138)], 8.5, 3.0, 1.5),                    # elf-temple south ria
    ([(43, 140), (46, 147)], 3.6, 3.0, 0.0),                                          #   its arm
    ([(14, 166), (30, 166), (38, 168), (46, 172)], 8.0, 3.0, 1.5),                    # moon ria
    ([(0, 197), (12, 197), (21, 194), (28, 195)], 8.0, 3.0, 1.5),                     # mist-shore ria (west face of the cape)
    # ── dragon's spine: drowned valleys between the finger capes, two with side arms ──
    ([(490, 22), (490, 36), (488, 46)], 6.0, 3.0, 1.0),                               # wyvern ria
    ([(513, 22), (513, 36), (515, 44), (517, 50)], 6.5, 3.0, 1.0),                    # wyvern east ria
    ([(514, 40), (521, 44)], 3.6, 3.0, 0.0),                                          #   its arm
    ([(543, 12), (541, 26), (541, 40)], 6.5, 3.0, 1.2),
    ([(567, 12), (568, 30), (570, 42), (573, 50)], 7.0, 3.0, 1.0),                    # ember ria
    ([(569, 35), (562, 40)], 3.6, 3.0, 0.0),                                          #   its arm
    ([(584, 2), (584, 22), (588, 30)], 6.0, 3.0, 1.0),                                # obsidian ria
]
# harbour bays cut into isles: centre, radii
ISLE_BAYS = [(313, 339.5, 4.4, 3.9, 0), (319.5, 333.5, 4.6, 3.4, -42)]   # B3.1 Red Sail: a round flooded caldera + its ~8 px mouth to the NE
# inland lakes: each lake is a union of rotated lobes (cx, cy, rx, ry, angle) -> irregular, not ovals
LAKES = [
    [(380, 90, 8.5, 4.2, -12), (373, 87, 4.6, 2.6, 35), (386, 93, 5.0, 2.6, -30)],   # Grey Lake (with two arms)
    [(231, 249, 6.2, 3.4, 18), (237, 253, 3.4, 2.0, -35), (226, 246, 2.6, 1.8, 50)],  # Mirror Lake (outflow arm to the gulf)
    [(140, 240, 4.0, 2.4, 30), (144, 243, 2.6, 1.8, -10)],                           # tower ruin mere
]


# concept B pulls the whole ring of provinces a little toward the middle (<= 15 px per seed)
# so the sea can open up around it; seed positions are authored in the old frame and mapped with T.
CX, CY = 320, 176
def T(x, y):
    return (CX + (x - CX) * 0.957, CY + (y - CY) * (0.945 if y < CY else 0.975))


def fractal(seed, scales=((96, 1.0), (48, 0.55), (24, 0.32), (12, 0.18), (6, 0.1), (3, 0.05))):
    rng = np.random.default_rng(seed)
    out = np.zeros((H, W))
    for per, amp in scales:
        gh, gw = H // per + 3, W // per + 3
        g = rng.standard_normal((gh, gw))
        z = ndi.zoom(g, per, order=3)[:H, :W]
        out += z * amp
    return out / np.sqrt(sum(a * a for _, a in scales))


def sdf(mask):
    inside = ndi.distance_transform_edt(mask)
    outside = ndi.distance_transform_edt(~mask)
    return inside - outside


def roughness(x, y):
    """fractal roughness by coast: Atlantic west / fjord north ragged, inner sea moderate, desert east smooth"""
    r = 0.20
    if x < 120: r += 0.10 * (120 - x) / 120
    if y < 60: r += 0.08 * (60 - y) / 60
    if y > 285 and 300 < x < 500: r += 0.05
    if x > 560 and y < 290: r -= 0.02
    if x > 566 and 118 < y < 300: r = 0.06        # B3: the desert coast is long smooth sandy bights
    return r


def fractalize(pts, seed, min_len=1.2):
    rng = np.random.default_rng(seed)
    out = []
    def rec(a, b, depth):
        (x0, y0), (x1, y1) = a, b
        L = np.hypot(x1 - x0, y1 - y0)
        if L < min_len or depth > 9:
            out.append(a); return
        mx, my = (x0 + x1) / 2, (y0 + y1) / 2
        nx_, ny_ = -(y1 - y0) / L, (x1 - x0) / L
        off = rng.normal() * L * roughness(mx, my)
        off = max(-0.45 * L, min(0.45 * L, off))
        m = (mx + nx_ * off, my + ny_ * off)
        rec(a, m, depth + 1); rec(m, b, depth + 1)
    n = len(pts)
    for i in range(n):
        rec(pts[i], pts[(i + 1) % n], 0)
    return out


def meander(pts, seed, rough=0.16):
    rng = np.random.default_rng(seed)
    out = [pts[0]]
    def rec(a, b, depth):
        (x0, y0), (x1, y1) = a, b
        L = np.hypot(x1 - x0, y1 - y0)
        if L < 2.5 or depth > 6:
            out.append(b); return
        m = ((x0 + x1) / 2 - (y1 - y0) / L * rng.normal() * L * rough, (y0 + y1) / 2 + (x1 - x0) / L * rng.normal() * L * rough)
        rec(a, m, depth + 1); rec(m, b, depth + 1)
    for a, b in zip(pts[:-1], pts[1:]):
        rec(a, b, 0)
    return out


def poly_mask(pts, ss=SS):
    im = Image.new('L', (W * ss, H * ss), 0)
    ImageDraw.Draw(im).polygon([(x * ss, y * ss) for x, y in pts], fill=1)
    a = np.array(im, dtype=float)
    return a.reshape(H, ss, W, ss).mean(axis=(1, 3)) >= 0.5


def carve_line(mask, pts, w0, w1, wob):
    yy, xx = np.mgrid[0:H, 0:W]
    seg = []
    for (x0, y0), (x1, y1) in zip(pts[:-1], pts[1:]):
        seg.append((x0, y0, x1, y1))
    L = sum(np.hypot(x1 - x0, y1 - y0) for x0, y0, x1, y1 in seg)
    acc = 0
    for x0, y0, x1, y1 in seg:
        l = np.hypot(x1 - x0, y1 - y0)
        n = max(2, int(l * 2))
        for t in np.linspace(0, 1, n):
            x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
            f = (acc + l * t) / L
            r0 = (w0 + (w1 - w0) * f) / 2
            r = r0 * (1 + 0.22 * wob[int(min(H - 1, max(0, y))), int(min(W - 1, max(0, x)))])
            if f > 0.85:
                r *= 1 - (f - 0.85) / 0.15 * 0.45          # taper the tip; never a rounded bulb
            mask[(xx - x) ** 2 + (yy - y) ** 2 <= max(0.6, r) ** 2] = False
        acc += l
    return mask


# ───────── concept B2 (refined B) ─────────
# land threshold: > 0 shrinks every coast evenly by about that many px (land share target <= ~70 %)
THRESH = 3.6
# spots where the coast keeps B's line (the shrink is eased off) so short coastal borders survive: (x, y, radius, threshold)
KEEP_COAST = [(40, 153, 12, -1.5), (32, 236, 12, -5.0)]   # elf temple | mist shore, mist shore | fog wood
# roughness: still ragged on the Atlantic west and the fjord north, but more even than B (concept C)
ROUGH_W, ROUGH_N, SMOOTH_E = 1.05, 0.7, 0.3   # multipliers of B's extra roughness (B = 1, 1, 1)
# B2 rev 2: fine domain warp (breaks straight runs of coast), frame margin (no land in the outer px)
FINE_WARP = 1.6        # px, at 5-10 px scale
MARGIN, MARGIN_ISLE = 8, 7
# curated offshore skerries (final frame): (cx, cy, rx, ry, angle) — at most 1-2 per coast, each >= 20 px,
# kept >= 2 px off the mainland and given whole to one coastal province (labels_b.make_labels)
SKERRIES = [
    (18, 23, 4.2, 2.8, 30), (304, 20, 4.0, 2.6, 0),          # fjord north: off the whitefang cape, off the frost tomb coast
    (18, 125, 2.8, 3.6, 0), (30, 252, 2.8, 4.0, 10),         # Atlantic west: off the elf-temple point, off the fog wood
    (438, 307, 3.8, 2.5, -10),                               # inner sea: one islet off the shipyard
    # B3 skerry gardens: the whitefang cape, the north coast, the Atlantic capes; a lava islet and a sea stack off the spine
    (25.2, 18.9, 3.1, 3.0, -34), (25.9, 29.8, 3.4, 2.8, -17), (37.4, 24.5, 3.4, 2.7, -11),
    (96.8, 13.9, 3.0, 2.5, 23), (107.6, 16.0, 3.7, 2.9, -16), (173.1, 29.5, 3.6, 2.8, 4), (187.5, 30.3, 3.3, 2.9, 34),
    (289.8, 23.9, 3.3, 2.5, 6), (296.2, 15.0, 3.1, 2.6, 17), (400.5, 11.3, 3.5, 2.7, 32),
    (28.2, 112.7, 3.6, 2.7, 1), (28.3, 96.6, 3.0, 2.5, -7), (21.2, 146.4, 3.0, 2.5, -38),
    (12.5, 129.0, 3.0, 2.6, 20), (13.5, 151.5, 2.9, 2.6, -10), (20.5, 101.0, 2.9, 2.6, 30),   # B3.1 west rock clusters
    (488.2, 17.1, 3.1, 2.8, -36), (531.0, 14.7, 3.5, 2.6, -16),
]
# Frisian-like barrier islands off the south-west delta (concept A): a broken band that runs parallel to the coast,
# GAP px offshore and up to THICK px thick; (x0, x1) per isle — the breaks are the tidal inlets / river mouths
BARRIER = []
# B3.1 barrier isles as explicit lines (30 / 26 px long, ~3.5 px thick) off the delta flanks, lagoon behind each: (polyline, thickness)
BARRIER_LINES = [([(49, 314), (57, 319.5), (65, 324.5), (73, 329), (79, 332)], 5.4),
                 ([(176, 338), (185, 339.5), (195, 339), (205, 337)], 4.4)]
BARRIER_GAP, BARRIER_THICK = 5.0, 3.6
# extra lakes (final frame): glacial finger lakes along the valleys and a few tarns (concept C); lobes as LAKES
LAKES2 = [
    [(207, 72, 7.5, 2.1, 72), (210, 78, 2.6, 1.8, 20)],           # snow-wolf finger lake (N-S valley)
    [(263, 38, 6.0, 2.0, 104), (266, 45, 2.2, 1.7, 0)],           # icethrone: long lake under the fjord head
    [(344, 39, 4.6, 2.8, -20), (348, 42, 2.8, 2.0, 30)],          # mana spring: kidney-shaped
    [(129, 59, 6.2, 2.0, 50)],                                     # spider vale: narrow, slanting
    [(585, 73, 4.2, 3.0, 20), (589, 76, 2.6, 2.0, 0)],            # crater tarn in the spine
    [(56, 119, 4.0, 2.2, -25), (59, 121, 2.0, 1.6, 0)],           # elder-forest tarn
]
# ───────── concept B3: terrain character per region ─────────
# land added before the carving: (kind, geometry) — 'ell' (cx, cy, rx, ry, ang) or 'poly' [(x, y), ...]
LAND_ADD = [
    ('ell', (466, 22, 13.0, 12.0, 0)),                                          # lava cave volcano (its caldera is CALDERA)
    ('ell', (121, 310, 41, 33.5, 0)),                                          # B3.1 reed delta lobe: an arcuate bulge, ~1.5x the reach
    # B3.1 spine finger capes: unequal (one short and broad, one long leaning NNE, the dragon cape broad-based), uneven spacing
    ('poly', [(492, 50), (493, 42), (495, 36), (499, 32), (505, 31), (509, 34), (511, 42), (511, 50)]),                 # short and broad
    ('poly', [(518, 48), (519, 38), (521, 31), (525, 27), (530, 24), (536, 24), (539, 28), (537, 33), (534, 38), (532, 46)]),   # blunt, leans NE
    ('poly', [(543, 46), (544, 37), (546, 30), (549, 27), (553, 23), (559, 22), (563, 25), (564, 32), (564, 44)]),     # broad dragon head
    ('poly', [(611, 75), (619, 77), (626, 81), (625, 86), (612, 89)]),
]
CALDERA = [(466, 21, 5.0, 4.4, 0), (394, 283.5, 5.4, 5.0, 0), (375, 296, 3.6, 2.8, 0),   # caldera; Seren harbour basin; smugglers' cove
           (511, 323, 3.0, 2.6, 0), (496.5, 327, 3.0, 2.6, 0)]                             # B3.1 two coves in the pirate cliffs' tip
SPINE_RIDGE = 1.6          # flooded caldera (sea through its north mouth)
# sand spits (desert coast, longshore drift): polyline, thickness; the water behind is a lagoon
SPITS = [([(612, 149), (612, 156), (610.5, 163), (608, 169.5)], 3.6),     # scorpion bight (drift south)
         ([(618, 272), (615, 262), (612, 252), (609, 244), (607, 239)], 3.6)]  # khan's bight (drift north)
SPIT_ROOTS = [(610.5, 149.5, 3.8, 3.4, 0), (616, 269, 4.2, 3.6, 0)]          # B3.1 broad roots: each spit grows visibly out of its headland
# zones (final frame): smooth weights that steer the coast noise per terrain
def zone(xx, yy, x0, x1, y0, y1, soft=10.0):
    sx = 1 / (1 + np.exp(-(xx - x0) / soft * 4)) * 1 / (1 + np.exp((xx - x1) / soft * 4))
    sy = 1 / (1 + np.exp(-(yy - y0) / soft * 4)) * 1 / (1 + np.exp((yy - y1) / soft * 4))
    return sx * sy
# island shape: rotation per island index (deg) and satellite islets {island index: [(cx, cy, rx, ry, angle)]}
ISLE_ANG = {0: 6, 1: -6, 2: -14, 3: 12, 4: -6}
ISLE_SATS = {2: [(208, 336, 3.4, 2.8, 20), (264, 322, 3.2, 2.8, -20)],
             4: [(580, 349, 4.6, 2.8, 15), (526, 347, 4.6, 2.8, -12)]}   # Red Sail cone; Harpy sea stacks; Wreck chain
ISLE_ADD = {0: [(313, 339, 11.5, 8.0, -12)]}   # B3.1 Red Sail: the volcano's eastern flank, round its caldera harbour
ISLE_NOISE = {2: 0.55, 3: 0.16, 4: 0.36}   # Harpy Rock craggy, Bell Reef a smooth low cay
ISLE_LAGOONS = []
# B3.1 Treasure = a coral atoll: a 4-8 px sand ring (broadest on the south rim, where the seed sits) round a big lagoon,
# with a pass through the SE rim. outer / lagoon: (cx, cy, rx, ry, ang); passes: (polyline, width)
ATOLL = {1: dict(outer=(371, 335.5, 31.5, 12.4, -3), lagoon=(371.5, 333.9, 25.8, 6.8, -3),
                 passes=[([(388, 333), (392.5, 341), (397, 350)], 5.6)])}
# B3.1 angular rocky isles (Wreck Isles: a chain of three rocks): (cx, cy, rx, ry, ang, n vertices, seed)
ISLE_POLY = {4: [(553, 341, 21.0, 11.8, -6, 8, 1), (528.5, 346.5, 5.6, 3.6, -12, 5, 2), (578.5, 348, 5.8, 3.4, 15, 5, 3)]}
ISLE_GAP = 5            # min water px between an island and the mainland
MIN_BLOB = 20


def ellipse(cx, cy, rx, ry, ang, wob, amp=0.22):
    yy, xx = np.mgrid[0:H, 0:W]
    a = np.radians(ang)
    u = ((xx - cx) * np.cos(a) + (yy - cy) * np.sin(a)) / rx
    v = (-(xx - cx) * np.sin(a) + (yy - cy) * np.cos(a)) / ry
    return np.hypot(u, v) + wob * amp <= 1.0


def angular(cx, cy, rx, ry, ang, seed, n=6, jit=0.22):
    """an angular rock: an n-gon with jittered corner angles and radii (no round ovals)"""
    rng = np.random.default_rng(seed)
    a = np.radians(ang)
    t = np.sort((np.arange(n) + rng.uniform(-0.3, 0.3, n)) * 2 * np.pi / n + rng.uniform(0, 2 * np.pi))
    r = rng.uniform(1 - jit, 1 + jit * 0.5, n)
    u, v = np.cos(t) * rx * r, np.sin(t) * ry * r
    pts = [(cx + uu * np.cos(a) - vv * np.sin(a), cy + uu * np.sin(a) + vv * np.cos(a)) for uu, vv in zip(u, v)]
    return poly_mask(pts)


def carve_taper(mask, ref, pts, wm, wh, wob, sound=0.0):
    """B3.1: carve a wedge: w_mouth where the polyline first meets land (ref) -> w_head at the inland tip, plus a sound
    (extra width that dies off over ~5 px) flaring the mouth; never narrower than w_head (>= 3: no hairlines)"""
    P = []
    for (x0, y0), (x1, y1) in zip(pts[:-1], pts[1:]):
        l = np.hypot(x1 - x0, y1 - y0)
        for t in np.linspace(0, 1, max(2, int(l * 3)), endpoint=False):
            P.append((x0 + (x1 - x0) * t, y0 + (y1 - y0) * t))
    P.append(pts[-1])
    P = np.array(P)
    s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(P, axis=0).T))])
    on = [i for i, (x, y) in enumerate(P) if 0 <= int(round(y)) < H and 0 <= int(round(x)) < W and ref[int(round(y)), int(round(x))]]
    s0 = s[on[0]] if on else s[-1]
    L = max(1e-6, s[-1] - s0)
    for (x, y), si in zip(P, s):
        t = np.clip((si - s0) / L, 0, 1)
        w = wh + (wm - wh) * (1 - t) ** 1.15 + sound * np.exp(-((si - s0) / 5.0) ** 2)
        r = w / 2 * (1 + 0.12 * wob[int(np.clip(y, 0, H - 1)), int(np.clip(x, 0, W - 1))])
        r = max(r, wh / 2)
        x0, x1 = int(max(0, x - r - 1)), int(min(W, x + r + 2)); y0, y1 = int(max(0, y - r - 1)), int(min(H, y + r + 2))
        if x0 >= x1 or y0 >= y1:
            continue
        yy, xx = np.mgrid[y0:y1, x0:x1]
        mask[y0:y1, x0:x1][(xx - x) ** 2 + (yy - y) ** 2 <= r * r] = False
    return mask


def drop_small(mask, n=MIN_BLOB):
    lab, k = ndi.label(mask)
    if not k:
        return mask
    sz = ndi.sum(mask, lab, range(1, k + 1))
    keep = np.zeros(k + 1, bool); keep[1:] = sz >= n
    return keep[lab]


def fill_notches(mask, keep_water=None, rounds=4):
    """turn 1-px dents of water (>= 3 of 4 neighbours land, or a 1-px diagonal nick) into land"""
    m = mask.copy()
    for _ in range(rounds):
        p = np.pad(m, 1)
        n4 = p[:-2, 1:-1].astype(int) + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:]
        n8 = n4 + p[:-2, :-2] + p[:-2, 2:] + p[2:, :-2] + p[2:, 2:]
        f = ~m & ((n4 >= 3) | (n8 >= 6))
        if keep_water is not None:
            f &= ~keep_water
        if not f.any():
            break
        m |= f
    return m


def break_runs(mask, keep_water=None, maxrun=9, rounds=3):
    """break straight coast runs longer than maxrun px (horizontal or vertical) with a small bulge or dent
    in their middle, so the native 640x360 coast never shows ruler-straight edges"""
    m = mask.copy()
    kw = np.zeros_like(m) if keep_water is None else keep_water
    k = 0
    for _ in range(rounds):
        changed = False
        for T in (False, True):
            A = m.T if T else m
            K = kw.T if T else kw
            h, w = A.shape
            for y in range(2, h - 3):
                for up_land in (True, False):
                    e = (A[y] & ~A[y + 1]) if up_land else (~A[y] & A[y + 1])
                    x = 0
                    while x < w:
                        if not e[x]:
                            x += 1; continue
                        s0 = x
                        while x < w and e[x]:
                            x += 1
                        L = x - s0
                        if L <= maxrun:
                            continue
                        xm = (s0 + x) // 2; a = max(2, L // 5)
                        lo, hi = max(0, xm - a), min(w, xm + a + 1)
                        wy, ly = (y + 1, y) if up_land else (y, y + 1)       # water row, land row
                        dw = 1 if up_land else -1
                        k += 1
                        far = [wy + dw * i for i in (1, 2, 3)]
                        if k % 2 and all(0 <= r < h and not A[r, lo:hi].any() for r in far) and not K[wy, lo:hi].any():
                            A[wy, lo:hi] = True                     # bulge into open water
                        elif all(0 <= ly - dw * i < h and A[ly - dw * i, lo:hi].all() for i in (1, 2)):
                            A[ly, lo:hi] = False                    # shallow dent
                        elif not K[wy, lo:hi].any():
                            A[wy, lo + 1:hi - 1] = True
                        changed = True
        if not changed:
            break
    return m


def clean_spurs(mask, protect):
    out = ndi.binary_opening(mask, structure=np.ones((2, 2), bool)) | (mask & ndi.binary_erosion(mask, iterations=1))
    return out | (mask & protect)


def lake_mask(lakes, wob, amp=0.28):
    out = np.zeros((H, W), bool)
    for lobes in lakes:
        for cx, cy, rx, ry, ang in lobes:
            out |= ellipse(cx, cy, rx, ry, ang, wob, amp)
    return out


def build(seeds_main, islands, seed=7, warp=4.0, thresh=None, return_parts=False):
    """seeds_main: [(x, y)], islands: [(cx, cy, rx, ry)] -> (land, island_mask)"""
    thresh = THRESH if thresh is None else thresh
    yy, xx = np.mgrid[0:H, 0:W]
    base = poly_mask(fractalize(COAST, seed))
    d = sdf(base)
    wx = fractal(seed + 11, ((64, 1.0), (32, 0.6), (16, 0.35)))
    wy = fractal(seed + 12, ((64, 1.0), (32, 0.6), (16, 0.35)))
    fx = fractal(seed + 15, ((10, 1.0), (5, 0.5)))
    fy = fractal(seed + 16, ((10, 1.0), (5, 0.5)))
    # B3 zones: desert east (smooth sand), dragon's spine (angular cliffs), inner sea (gentle bays)
    zD = zone(xx, yy, 572, 700, 122, 300, 12)
    zS = zone(xx, yy, 484, 700, -50, 132, 8)
    zM = zone(xx, yy, 225, 505, 268, 400, 14)
    fw = FINE_WARP * (1 - 0.9 * zD)
    d = ndi.map_coordinates(d, [np.clip(yy + wy * warp + fy * fw, 0, H - 1), np.clip(xx + wx * warp + fx * fw, 0, W - 1)], order=1)
    n1 = fractal(seed, ((24, 1.0), (12, 0.6), (6, 0.35), (3, 0.18)))
    amp = 1.0 + 1.2 * ROUGH_W * np.clip((110 - xx) / 110, 0, 1) + 2.0 * ROUGH_N * np.clip((50 - yy) / 50, 0, 1) \
        - 0.8 * SMOOTH_E * np.clip((xx - 560) / 80, 0, 1) * np.clip((260 - yy) / 60, 0, 1)
    amp = amp * (1 - 0.8 * zD) * (1 - 0.35 * zM)
    field = d + n1 * amp
    # spine: ridged noise -> sharp-crested headlands and steep V notches
    rn = fractal(seed + 61, ((14, 1.0), (7, 0.45)))
    ridge = 0.45 - np.abs(rn)
    field += (ridge - 0.0) * SPINE_RIDGE * zS
    tmap = np.full((H, W), float(thresh))
    for kx, ky, kr, kt in KEEP_COAST:
        g = np.exp(-(((xx - kx) ** 2 + (yy - ky) ** 2) / kr ** 2))
        tmap = np.minimum(tmap, thresh - (thresh - kt) * g)
    dframe = np.minimum(np.minimum(xx, W - 1 - xx), np.minimum(yy, H - 1 - yy)).astype(float)
    tmap += np.clip(MARGIN + 2 - dframe, 0, None) ** 1.5 * 1.2          # smooth push away from the frame
    land = field > tmap
    wob = fractal(seed + 2, ((6, 1.0), (3, 0.5)))
    for kind, g in LAND_ADD:
        if kind == 'ell':
            land |= ellipse(*g, wob, 0.12)
        else:                                   # polygon: noisy edge from its distance field (no self-crossing)
            pn = fractal(seed + 78, ((6, 1.0), (3, 0.5)))
            land |= sdf(poly_mask(g)) + pn * 1.3 > 0
    for pts, th in SPITS:
        land |= ~carve_line(np.ones((H, W), bool), meander(pts, seed + 90, 0.06), th, th * 0.85, wob)
    for g in SPIT_ROOTS:
        land |= ellipse(*g, wob, 0.10)
    fj = np.ones((H, W), bool)
    for j, (pts, w0, w1) in enumerate(FJORDS):
        mp = meander(pts, seed + 40 + j)
        fj = carve_line(fj, mp, w0, w1, wob)
    for j, (pts, wm, wh, snd) in enumerate(RIAS):
        mp = meander(pts, seed + 140 + j, 0.07)
        fj = carve_taper(fj, land, mp, wm, wh, wob, snd)
    fj = ~fj                                    # carved water
    for g in CALDERA:
        fj |= ellipse(*g, wob, 0.10)
    land &= ~fj
    lakes = lake_mask(LAKES + LAKES2, wob)
    land &= ~lakes
    disks = np.zeros((H, W), bool)
    for x, y in seeds_main:
        disks |= (xx - x) ** 2 + (yy - y) ** 2 <= 6 ** 2
    land |= disks
    # main landmass only; fill holes that are not lakes
    lab, n = ndi.label(land)
    sizes = ndi.sum(land, lab, range(1, n + 1))
    land = lab == 1 + int(np.argmax(sizes))
    hl, hn = ndi.label(~land)
    edge_ids = set(np.unique(np.concatenate([hl[0], hl[-1], hl[:, 0], hl[:, -1]])))
    for i in range(1, hn + 1):
        if i in edge_ids:
            continue
        comp = hl == i
        if comp.sum() < 12 or not (comp & lakes).any():
            land |= comp
    # clean: single-pixel spurs off, 1-px water notches filled (fjord channels and lakes keep >= 2 px)
    keepw = ndi.binary_erosion(fj | lakes)            # carved fjords and lakes keep their drawn shape (core)
    for _ in range(2):
        land = clean_spurs(land, disks)
        land = fill_notches(land, keepw)
    # close 1-2 px hairline inlets that the noise made (the carved fjords and the lakes are kept)
    pad = np.pad(land, 3)
    closed = ndi.binary_closing(pad, structure=np.ones((3, 3), bool))[3:-3, 3:-3]
    land |= closed & ~(fj | lakes)
    land = fill_notches(land, keepw)
    land = break_runs(land, fj | lakes)
    land = clean_spurs(land, disks)
    land = fill_notches(land, keepw)
    land = clean_spurs(land, disks)
    lab, n = ndi.label(land)
    sizes = ndi.sum(land, lab, range(1, n + 1))
    land = lab == 1 + int(np.argmax(sizes))
    # curated skerries
    sk = np.zeros((H, W), bool)
    for i, (cx, cy, rx, ry, ang) in enumerate(SKERRIES):
        sk |= angular(cx, cy, rx * 1.24, ry * 1.24, ang, seed + 300 + i, n=6)       # B3.1 angular bare rock
    sk &= ~ndi.binary_dilation(land, iterations=2)
    # barrier isles: long thin isles that follow the (smoothed) south coast line GAP px offshore; the breaks between
    # them are the river mouths / tidal inlets
    bn = fractal(seed + 320, ((8, 1.0), (4, 0.5)))
    for k, (x0, x1) in enumerate(BARRIER):
        cols = np.arange(x0 - 6, x1 + 7)
        yc = np.array([np.where(land[:, c])[0].max() for c in cols], float)
        yc = np.convolve(np.pad(yc, 4, mode='edge'), np.ones(9) / 9, mode='valid')
        for c, y0 in zip(cols, yc):
            if c < x0 or c > x1:
                continue
            t = np.sqrt(max(0.0, 1 - ((c - (x0 + x1) / 2) / ((x1 - x0) / 2)) ** 2))
            th = BARRIER_THICK * t * (1 + 0.15 * bn[int(y0), c])
            top = y0 + 1 + BARRIER_GAP
            sk[:, c] |= (yy[:, c] >= top) & (yy[:, c] <= top + th)
    for pts, th in BARRIER_LINES:
        bl = ~carve_line(np.ones((H, W), bool), meander(pts, seed + 330, 0.05), th, th * 0.9, wob)
        sk |= bl & ~ndi.binary_dilation(land, iterations=3)
    sk[:MARGIN_ISLE, :] = False; sk[-MARGIN_ISLE:, :] = False; sk[:, :MARGIN_ISLE] = False; sk[:, -MARGIN_ISLE:] = False
    sk = ndi.binary_opening(sk, structure=np.ones((2, 2), bool))
    sk = fill_notches(sk)
    sk = break_runs(sk, maxrun=9)
    sk = fill_notches(clean_spurs(sk, np.zeros_like(sk)))
    sk = drop_small(sk)
    # islands: one main isle per province (rotated noisy core, no islet halo) + listed satellites
    isl = np.zeros((H, W), bool)
    inoise = fractal(seed + 3, ((7, 1.0), (4, 0.6), (2, 0.35)))
    iwx = fractal(seed + 13, ((12, 1.0), (6, 0.5))); iwy = fractal(seed + 14, ((12, 1.0), (6, 0.5)))
    X, Y = xx + iwx * 4, yy + iwy * 2.5
    for k, (cx, cy, rx, ry) in enumerate(islands):
        if k in ATOLL:                          # B3.1 coral atoll: a ring round a lagoon, a pass in the SE rim
            A_ = ATOLL[k]
            core = ellipse(*A_['outer'], inoise, 0.06) & ~ellipse(*A_['lagoon'], wob, 0.05)
            for pts, wd in A_['passes']:
                core &= carve_line(np.ones((H, W), bool), pts, wd, wd, np.zeros((H, W)))
            core |= (xx - cx) ** 2 + (yy - cy) ** 2 <= 1.6 ** 2
            core = ndi.binary_opening(core, structure=np.ones((2, 2), bool))
            isl |= core
            continue
        if k in ISLE_POLY:                      # B3.1 angular rocky isles
            core = np.zeros((H, W), bool)
            for j, (px, py, prx, pry, pa, pn, ps) in enumerate(ISLE_POLY[k]):
                part = angular(px, py, prx, pry, pa, seed + 500 + ps, n=pn, jit=0.18)
                core |= part & ~ndi.binary_dilation(core, iterations=2) if j else part
            core |= (xx - cx) ** 2 + (yy - cy) ** 2 <= 4 ** 2
            isl |= core
            continue
        a = np.radians(ISLE_ANG.get(k, 0))
        u = ((X - cx) * np.cos(a) + (Y - cy) * np.sin(a)) / rx
        v = (-(X - cx) * np.sin(a) + (Y - cy) * np.cos(a)) / ry
        e = u ** 2 + v ** 2 + np.clip(MARGIN_ISLE + 4 - (H - 1 - yy), 0, None) ** 1.5 * 0.05   # soft bottom margin
        core = ((1 - e) + inoise * ISLE_NOISE.get(k, 0.30) > 0.12) & (e < 2.2)
        core |= (xx - cx) ** 2 + (yy - cy) ** 2 <= 4 ** 2
        for g in ISLE_ADD.get(k, []):
            core |= ellipse(*g, inoise, 0.12)
        core = ndi.binary_opening(core, structure=np.ones((2, 2), bool)) | ((xx - cx) ** 2 + (yy - cy) ** 2 <= 4 ** 2)
        cl, cn = ndi.label(core)
        if cn > 1:
            cs = ndi.sum(core, cl, range(1, cn + 1))
            core = cl == 1 + int(np.argmax(cs))
        isl |= core
        for j, (sx, sy, srx, sry, ang) in enumerate(ISLE_SATS.get(k, [])):
            sat = ellipse(sx, sy, srx, sry, ang, fractal(seed + 400 + k * 5 + j, ((4, 1.0), (2, 0.5))), 0.2)
            isl |= sat & ~ndi.binary_dilation(core, iterations=2)
    for cx, cy, rx, ry, rot in ISLE_BAYS:
        isl &= ~ellipse(cx, cy, rx, ry, rot, wob, 0.06)
    for cx, cy, rx, ry, ang in ISLE_LAGOONS:
        isl &= ~ellipse(cx, cy, rx, ry, ang, wob, 0.15)
    isl &= ~ndi.binary_dilation(land | sk, iterations=ISLE_GAP)
    isl[H - MARGIN_ISLE + 2:, :] = False
    hl, hn = ndi.label(~(land | sk | isl))
    hs = ndi.sum(~(land | sk | isl), hl, range(1, hn + 1))
    for i, s in enumerate(hs, 1):
        if s < 12:
            isl |= (hl == i) & ~land & ~sk
    isl = ndi.binary_opening(isl, structure=np.ones((2, 2), bool)) | (isl & ndi.binary_erosion(isl))
    # island lagoon / harbour bays are water we keep; everything else gets the notch clean-up
    isl = fill_notches(isl)
    isl = break_runs(isl)
    isl = fill_notches(clean_spurs(isl, np.zeros_like(isl)))
    isl &= ~ndi.binary_dilation(land | sk, iterations=ISLE_GAP)
    isl = drop_small(isl)
    land = land | sk
    # B3: no hairline water (1-2 px wide fjord tips / channels): those pixels become land of the side they touch
    for _ in range(3):
        allm = land | isl
        dt = ndi.distance_transform_edt(~allm)
        hl_ = ~allm & (dt <= 1) & (ndi.maximum_filter(dt, 3) <= 1)
        if not hl_.any():
            break
        near_i = ndi.binary_dilation(isl) & ~ndi.binary_dilation(land)
        isl |= hl_ & near_i
        land |= hl_ & ~near_i
        land = fill_notches(land, None, rounds=1) & ~isl
    if return_parts:
        return land | isl, isl, dict(skerries=sk, lakes=lakes & ~land & ~isl, fjords=fj)
    return land | isl, isl
