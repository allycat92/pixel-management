"""Fit one global similarity (s, tx, ty): trace px -> registered sample strip px (384 cells, floor 870).
Score = mean IoU of a capsule body drawn from the joints vs the painted silhouette (penalises both shrink and grow)."""
import sys, json, numpy as np
from common import *
from skel import capsule_mask

def tf(j, s, tx, ty):
    return {k: v * s + [tx, ty] for k, v in j.items()}

def fit(trace, strips, out):
    d, recs = load_trace(trace)
    cells = strip_cells(strips); masks = [fg_mask(c) for c in cells]
    floor_t = (d['raw_floor_y_approx'] - d['raw_crop_xywh'][1]) * d['trace_size_wh'][0] / d['raw_crop_xywh'][2]
    def ious(s, tx, ty):
        out = []
        for r, m in zip(recs, masks):
            c = capsule_mask(tf(r['j'], s, tx, ty), k=s / 1.6)
            out.append((c & m).sum() / max(1, (c | m).sum()))
        return out
    sc = lambda *a: float(np.mean(ious(*a)))
    best = (-1,)
    for s in np.arange(1.2, 2.21, 0.05):
        ty0 = FLOOR - s * floor_t
        for tx in range(-200, 201, 10):
            v = sc(s, tx, ty0); best = max(best, (v, s, tx, ty0))
    _, s, tx, ty = best
    for step, pstep in ((0.02, 6), (0.01, 3), (0.004, 1)):
        cand = [(sc(s + a * step, tx + b * pstep, ty + c * pstep), s + a * step, tx + b * pstep, ty + c * pstep)
                for a in (-2, -1, 0, 1, 2) for b in (-2, -1, 0, 1, 2) for c in (-2, -1, 0, 1, 2)]
        v, s, tx, ty = max(cand)
    I = ious(s, tx, ty)
    inside = []
    for r, m in zip(recs, masks):
        q = np.array([v for k, v in tf(r['j'], s, tx, ty).items()]).round().astype(int)
        inside.append(float(np.mean([m[min(1023, max(0, y)), min(CW - 1, max(0, x))] for x, y in q])))
    res = dict(trace=trace, strips=strips, s=round(float(s), 4), tx=round(float(tx), 1), ty=round(float(ty), 1),
               capsule_iou_per_cell=[round(float(v), 3) for v in I], mean_iou=round(float(np.mean(I)), 3),
               joints_inside_per_cell=[round(v, 3) for v in inside], mean_inside=round(float(np.mean(inside)), 3),
               floor_trace=round(floor_t, 1), floor_mapped=round(float(floor_t * s + ty), 1))
    json.dump(res, open(out, 'w'), indent=1); print(json.dumps(res))

if __name__ == '__main__':
    fit(sys.argv[1], sys.argv[2:4], sys.argv[4])
