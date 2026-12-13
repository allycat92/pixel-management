#!/usr/bin/env python3
"""GPT map-art guides for the coastline B3 redraw (docs/agents/tasks/G60-map-v2-b3-redraw.md), from the repo's own data:
docs/world_v2/world_v2.json + docs/world_v2/province_labels.png (+ docs/world_v2/tools/_label_keys.json).

  python3 docs/world_v2/tools/coast_b3/guides.py            # writes art/requests/map_v2/guide_*.png

guide_landmask_640x360.png : white = land, black = water (sea AND the inland lakes) - the redraw must match it pixel for pixel
guide_terrain_1280x720.png : terrain colour per province (x2), thin = province border, thick black = region border,
                             yellow dot = landmark / seal province, white tab = capital, cream triangle = mountain pass,
                             blue = inland lake
(reference_schematic_x2.png is docs/world_v2/tools/render.py map_preview_x2.png on the B3 labels; reference_b3_terrain_x2.png is
 relief_terrain.js; reference_b3_preview_x2.png is the owner-approved B3 preview from render_b3.py.)"""
import json, os
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..', '..'))
OUT = os.path.join(ROOT, 'art', 'requests', 'map_v2')
w = json.load(open(os.path.join(ROOT, 'docs', 'world_v2', 'world_v2.json'), encoding='utf-8'))
keys = json.load(open(os.path.join(ROOT, 'docs', 'world_v2', 'tools', '_label_keys.json')))['keys']
lab = np.array(Image.open(os.path.join(ROOT, 'docs', 'world_v2', 'province_labels.png'))).astype(int)
H, W = lab.shape
PV = {p['id']: p for p in w['provinces']}
assert keys == [p['id'] for p in w['provinces']]
land = lab > 0

# land mask (lakes are water: they are part of the coastline the art must keep)
Image.fromarray((land * 255).astype(np.uint8), 'L').save(os.path.join(OUT, 'guide_landmask_640x360.png'))

TCOL = {'plains': (127, 174, 85), 'forest': (63, 122, 58), 'swamp': (85, 107, 69), 'desert': (210, 176, 106), 'frost': (216, 230, 239),
        'mountain': (122, 74, 58), 'holy': (200, 199, 154), 'coast': (140, 176, 112)}
SEA, LAKE = (30, 66, 78), (64, 118, 140)
sl, _ = ndi.label(~land)
edge = set(np.unique(np.concatenate([sl[0], sl[-1], sl[:, 0], sl[:, -1]]))) - {0}
lakes = ~land & ~np.isin(sl, list(edge))
ter = np.array([''] + [PV[k]['terrain'] for k in keys])
reg = np.array([''] + [PV[k]['region'] for k in keys])
img = np.zeros((H, W, 3), np.uint8)
img[:] = SEA
img[lakes] = LAKE
for t, c in TCOL.items():
    img[land & (ter[lab] == t)] = c
S = 2
big = np.repeat(np.repeat(img, S, 0), S, 1).astype(float)
labS = np.repeat(np.repeat(lab, S, 0), S, 1)
regS = reg[labS]
# province borders thin (x0.72), region borders black (both sides of the edge -> 2 px at x2)
pb = np.zeros(labS.shape, bool); rb = np.zeros(labS.shape, bool)
for dy, dx in ((0, 1), (1, 0)):
    a = labS[:labS.shape[0] - dy, :labS.shape[1] - dx]; b = labS[dy:, dx:]
    both = (a > 0) & (b > 0) & (a != b)
    r = both & (regS[:labS.shape[0] - dy, :labS.shape[1] - dx] != regS[dy:, dx:])
    pb[:labS.shape[0] - dy, :labS.shape[1] - dx] |= both & ~r
    rb[:labS.shape[0] - dy, :labS.shape[1] - dx] |= r
    rb[dy:, dx:] |= r
big[pb & ~rb] *= 0.72
big[rb] = (20, 16, 18)
im = Image.fromarray(big.clip(0, 255).astype(np.uint8))
d = ImageDraw.Draw(im)
seal_sites = {s['site'] for s in w['seals']}
pass_prov = {pz['province'] for pz in w['passes']}
for k in keys:
    p = PV[k]
    x, y = p['x'] * S, p['y'] * S
    if p.get('landmarks') or k in seal_sites:
        d.ellipse((x - 3, y - 3, x + 3, y + 3), fill=(255, 220, 80), outline=(20, 10, 5))
    if p.get('capital'):
        d.rectangle((x - 3, y - 11, x + 3, y - 6), fill=(255, 255, 255), outline=(20, 10, 5))
    if k in pass_prov:
        d.polygon([(x + 8, y + 9), (x + 14, y + 9), (x + 11, y + 3)], fill=(250, 226, 180), outline=(70, 46, 30))
im.save(os.path.join(OUT, 'guide_terrain_1280x720.png'))
print('wrote', os.path.relpath(OUT, ROOT), 'guide_landmask_640x360.png guide_terrain_1280x720.png', 'land', round(float(land.mean()), 4),
      'lakes px', int(lakes.sum()))
