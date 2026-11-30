"""Check a painted 16-cell run (two 3072x1024 strips, 8 x 384 cells, floor 870) against a sample-based pose16.json.
Cheap, pixel-only, no pose detection. Reports:
  C1 contact: airborne cells (lowest pixel > AIR px above 870) vs the reference contact sequence        FAIL on >1 mismatch
  C2 head bob: head-top row per cell (top figure row inside +-HEADW px of the reference head x, weapon outside it)
     correlation with the reference head y and range ratio                                              WARN corr<0.5 / ratio outside 0.5..2
  C3 half-cycle repeat: |head_top(i) - head_top(i+8)| max                                               WARN > 12 src px (2 game px)
  C4 planted boot travel: bottom 24-px band, the boot component nearest the reference planted ankle;
     heel (back edge) shift per planted transition vs the expected even retreat; residual in game px      FAIL any |res| > 2.0, WARN > 1.0
  C5 sameness: best silhouette IoU of each cell with ANY painted sample cell (same anchor)                          WARN median > 0.80 (copy / recolour risk)
  C6 seam/internal silhouette change (symdiff/union) - info"""
import sys, json, numpy as np
from scipy import ndimage
from common import *

AIR, HEADW, BAND, SCALE = 8, 70, 24, 0.1654

def comps_in_band(m):
    band = np.zeros_like(m); band[FLOOR - BAND:FLOOR + 1] = m[FLOOR - BAND:FLOOR + 1]
    lab, n = ndimage.label(band)
    out = []
    for k in range(1, n + 1):
        ys, xs = np.nonzero(lab == k)
        if len(xs) > 40: out.append((xs.min(), xs.max(), ys.max(), len(xs)))
    return out

def check(strips, ref_path, sample_strips=None):
    ref = json.load(open(ref_path)); R = ref['cells']; N = 16
    cells = strip_cells(strips); M = [fg_mask(c) for c in cells]
    res = {}
    low = [int(np.nonzero(m.any(1))[0].max()) for m in M]
    air = ''.join('.' if FLOOR - l > AIR else '#' for l in low)
    refair = ''.join('.' if c['sample']['contact'] == '.' else '#' for c in R)
    mism = sum(a != b for a, b in zip(air, refair))
    res['C1_contact'] = dict(delivered=air, reference=refair, lowest=low, mismatches=mism, verdict='FAIL' if mism > 1 else 'PASS')
    ht = []
    for m, c in zip(M, R):
        hx = int(round(c['joints']['head'][0])); sub = m[:, max(0, hx - HEADW):hx + HEADW]
        rows = np.nonzero(sub.sum(1) >= 6)[0]
        ht.append(int(rows.min()) if len(rows) else -1)
    ry = np.array([c['joints']['head'][1] for c in R]); hy = np.array(ht, float)
    corr = float(np.corrcoef(hy, ry)[0, 1]) if hy.std() > 0 else 0.0
    ratio = float(np.ptp(hy) / max(1e-6, np.ptp(ry)))
    res['C2_head_bob'] = dict(head_top=ht, ref_head_y=[round(v, 1) for v in ry], corr=round(corr, 2), range_src=int(np.ptp(hy)),
                              range_ratio=round(ratio, 2), verdict='WARN' if corr < 0.5 or not (0.5 <= ratio <= 2.0) else 'PASS')
    hc = [abs(ht[i] - ht[i + 8]) for i in range(8)]
    res['C3_half_cycle'] = dict(diff=hc, max=max(hc), verdict='WARN' if max(hc) > 12 else 'PASS')
    step = ref['target']['planted_retreat_px_per_cell']
    rows = []; worst = 0.0
    for i in range(N):
        j = (i + 1) % N
        for L in 'AB':
            if R[i]['meta'][L] == 'planted' and R[j]['meta'][L] == 'planted':
                def boot(k):
                    ax = R[k]['joints'][L + '_ankle'][0]
                    cs = comps_in_band(M[k])
                    if not cs: return None
                    return min(cs, key=lambda c: abs((c[0] + c[1]) / 2 - ax))
                b0, b1 = boot(i), boot(j)
                if b0 is None or b1 is None: rows.append((i + 1, j + 1, L, None)); continue
                d = b1[0] - b0[0]; r = (d + step) * SCALE
                rows.append((i + 1, j + 1, L, int(d), round(r, 2), int(b1[1] - b1[0]))); worst = max(worst, abs(r))
    res['C4_planted_boot'] = dict(expected_px_per_cell=-round(step, 1), transitions=rows, worst_game_px=round(worst, 2),
                                  verdict='FAIL' if worst > 2.0 else 'WARN' if worst > 1.0 else 'PASS')
    if sample_strips:
        S = [fg_mask(c) for c in strip_cells(sample_strips)]
        def iou(a, b): return float((a & b).sum() / max(1, (a | b).sum()))
        best = [max(iou(M[i], s) for s in S) for i in range(N)]
        iou = best
        res['C5_sameness'] = dict(iou=[round(v, 2) for v in iou], median=round(float(np.median(iou)), 2), verdict='WARN' if np.median(iou) > 0.8 else 'PASS')
    sd = [float((M[i] ^ M[(i + 1) % N]).sum() / max(1, (M[i] | M[(i + 1) % N]).sum())) for i in range(N)]
    res['C6_change'] = dict(seam=round(sd[-1], 3), max_internal=round(max(sd[:-1]), 3), min_internal=round(min(sd[:-1]), 3))
    return res

if __name__ == '__main__':
    a = sys.argv[1:]
    r = check(a[0:2], a[2], a[3:5] if len(a) >= 5 else None)
    for k, v in r.items(): print(k, json.dumps(v))
