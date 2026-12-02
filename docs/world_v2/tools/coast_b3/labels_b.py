"""Concept B labelling: noise-warped Voronoi (as final_build) on the new land mask,
then every province is made one connected piece on its landmass (stray fragments go to
the neighbour they share the longest border with); island provinces own their satellite islets."""
import numpy as np
from collections import Counter
from scipy import ndimage as ndi

W, H = 640, 360


def noise(x, y):
    return (np.sin(x * 0.21 + y * 0.13) + np.sin(x * 0.07 - y * 0.19) * 1.3 + np.sin((x + y) * 0.33) * 0.6) * 3.2


def make_labels(land, isl, pos, is_island):
    yy, xx = np.mgrid[0:H, 0:W]
    nx = noise(xx, yy)
    label = -np.ones((H, W), dtype=int)
    main = land & ~isl
    for lm, sel in ((main, ~is_island), (isl, is_island)):
        idx = np.where(sel)[0]
        dist = np.stack([np.hypot(xx - pos[i, 0], yy - pos[i, 1]) for i in idx])
        dist = dist + nx[None] * (np.arange(len(idx))[:, None, None] % 3 - 1) * 0.5
        best = idx[np.argmin(dist, axis=0)]
        label[lm] = best[lm]
    # detached mainland bits (skerries, barrier isles, fjord-cut slivers) go whole to their majority province
    cl, cn = ndi.label(main)
    if cn > 1:
        cs = ndi.sum(main, cl, range(1, cn + 1))
        big = 1 + int(np.argmax(cs))
        for c in range(1, cn + 1):
            if c == big:
                continue
            m = cl == c
            label[m] = Counter(label[m].tolist()).most_common(1)[0][0]
    # each island blob belongs whole to one island province (satellite islets go with their main isle)
    il, inn = ndi.label(isl)
    for c in range(1, inn + 1):
        m = il == c
        label[m] = Counter(label[m].tolist()).most_common(1)[0][0]
    # connectivity cleanup (mainland provinces): keep the seed component
    st = np.ones((3, 3), bool); st[0, 0] = st[0, 2] = st[2, 0] = st[2, 2] = False   # 4-connectivity
    for _ in range(6):
        changed = False
        for i in np.where(~is_island)[0]:
            m = label == i
            lab, n = ndi.label(m, structure=st)
            if n <= 1:
                continue
            sx, sy = int(round(pos[i, 0])), int(round(pos[i, 1]))
            keep = lab[sy, sx]
            if keep == 0:
                keep = 1 + int(np.argmax(ndi.sum(m, lab, range(1, n + 1))))
            for c in range(1, n + 1):
                if c == keep:
                    continue
                frag = lab == c
                ring = ndi.binary_dilation(frag, structure=st) & ~frag
                nb = Counter(label[ring & (label >= 0) & (label != i)].tolist())
                if nb:
                    label[frag] = nb.most_common(1)[0][0]; changed = True
        if not changed:
            break
    return label


def adjacency(label, keys, min_edge=4):
    edge = Counter()
    for a, b in ((label[:, :-1], label[:, 1:]), (label[:-1, :], label[1:, :])):
        m = (a >= 0) & (b >= 0) & (a != b)
        for u, v in zip(a[m], b[m]):
            edge[(min(u, v), max(u, v))] += 1
    adj = {k: set() for k in keys}
    for (u, v), n in edge.items():
        if n >= min_edge:
            adj[keys[u]].add(keys[v]); adj[keys[v]].add(keys[u])
    return adj, edge
