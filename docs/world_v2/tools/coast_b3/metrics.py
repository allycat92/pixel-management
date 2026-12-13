"""B2 rev2 metrics on a label raster (0 = water, i+1 = keys[i])"""
import sys, json, numpy as np
from PIL import Image
from scipy import ndimage as ndi
from collections import Counter
import os
HERE = os.path.dirname(os.path.abspath(__file__))
def metrics(lab, keys, verbose=True):
    L = lab.astype(int) - 1; land = L >= 0; H, W = L.shape
    out = {}
    out['land_share'] = round(float(land.mean()) * 100, 2)
    out['coast_edges'] = int((land[:, 1:] != land[:, :-1]).sum() + (land[1:] != land[:-1]).sum())
    out['coast_px'] = int((land & ~ndi.binary_erosion(land, border_value=1)).sum())
    cl, cn = ndi.label(land); cs = ndi.sum(land, cl, range(1, cn + 1))
    out['landmasses'] = int(cn); out['smallest_landmass'] = int(cs.min())
    p = np.pad(land, 1)
    n4 = p[:-2, 1:-1].astype(int) + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:]
    n8 = n4 + p[:-2, :-2] + p[:-2, 2:] + p[2:, :-2] + p[2:, 2:]
    out['land_spurs'] = int((land & (n4 <= 1)).sum())
    out['water_notches'] = int((~land & (n4 >= 3)).sum())
    out['water_nicks_n8ge6'] = int((~land & (n8 >= 6)).sum())
    # straight coast runs (horizontal / vertical land-water edges of the same orientation)
    runs = []
    for axis in (0, 1):
        A = land if axis == 0 else land.T
        e = A[:, 1:] != A[:, :-1]   # vertical edges between columns (axis 0: x edges)
        # a straight vertical coast edge at column c over rows r..r+n: e[r, c] for consecutive r with same side
        side = A[:, 1:] & ~A[:, :-1]
        for sgn in (side, e & ~side):
            for c in range(sgn.shape[1]):
                col = sgn[:, c]; r = 0
                while r < len(col):
                    if col[r]:
                        s = r
                        while r < len(col) and col[r]: r += 1
                        if r - s >= 9:
                            runs.append((r - s, ('x=' if axis == 0 else 'y=') + str(c + 1), (s, r - 1)))
                    else: r += 1
    out['straight_runs_ge9'] = sorted(runs, reverse=True)[:12]
    # frame distance
    ys, xs = np.where(land)
    out['frame_min'] = dict(top=int(ys.min()), left=int(xs.min()), bottom=int(H - 1 - ys.max()), right=int(W - 1 - xs.max()))
    comp = {k: ndi.label(L == i)[1] for i, k in enumerate(keys)}
    out['multi_part'] = {k: c for k, c in comp.items() if c > 1}
    area = np.bincount(L[land].ravel(), minlength=len(keys))
    out['areas_small'] = sorted((int(area[i]), keys[i]) for i in range(len(keys)))[:7]
    # water bodies
    wl, wn = ndi.label(~land)
    edge_ids = set(np.unique(np.concatenate([wl[0], wl[-1], wl[:, 0], wl[:, -1]])))
    lakes = []
    for i in range(1, wn + 1):
        if i in edge_ids: continue
        m = wl == i
        ring = ndi.binary_dilation(m) & ~m
        lakes.append((int(m.sum()), tuple(int(v) for v in np.argwhere(m).mean(0)[::-1]), sorted({keys[v] for v in np.unique(L[ring]) if v >= 0})))
    out['lakes'] = lakes
    # thin water (1-2 px wide sea channels): water pixels whose distance to land <= 1 on both sides
    dt = ndi.distance_transform_edt(~land)
    out['hairline_water_px'] = int((~land & (dt <= 1) & (ndi.maximum_filter(dt, 3) <= 1)).sum())
    return out
if __name__ == '__main__':
    keys = json.load(open(HERE + '/_label_keys.json'))['keys']
    lab = np.array(Image.open(sys.argv[1]))
    for k, v in metrics(lab, keys).items(): print(k, v)
