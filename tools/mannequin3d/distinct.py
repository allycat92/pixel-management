"""'Do they move differently?' - silhouette and joint differences between two runs of the SAME length (owner rule
2026-11-30: every character moves distinctly, no cookie-cutter; plan docs/plans/2026-11-30_video_sample_runs.md).

Both runs are rendered on the SAME body with the same carry (retarget.py builds the other motion on this character's
fitted mannequin), so what differs is the motion, not the costume:
  silhouette  per cell |A xor B| / |A or B| of the body masks (props and robe excluded), in %; the run's value = the mean
              over the cells (the max is reported too)
  joints      per cell the mean distance of the hip-relative screen joints (guide px), x the sheet scale = game px; the
              run's value = the mean over the cells
Thresholds (the plan's draft pass rules, tuned after the owner's first look; retarget.py --min-* overrides them):
  vs the sample        silhouette >= MIN_SAMPLE_PCT      (this character vs the primary sample alone on this body)
  personality on / off silhouette >= MIN_PERSONALITY_PCT (this character vs the same blend with every knob neutral)
  same-class others    silhouette >= MIN_CLASS_PCT and joints >= MIN_CLASS_JOINT_GAME (vs each other character of the
                       movement class that has a `retarget` block in carry3d.json - its motion on this body)
A pair under its threshold is a FAIL: the guide is not handed to a painter (the plan: too similar -> do not draw). The
numbers are facts for the owner, who judges the art himself."""
import numpy as np

MIN_SAMPLE_PCT = 10.0
MIN_PERSONALITY_PCT = 10.0
MIN_CLASS_PCT = 12.0
MIN_CLASS_JOINT_GAME = 1.0


def symdiff_pct(a, b):
    """|a xor b| / |a or b| in % for two boolean masks"""
    u = float((a | b).sum())
    return 100.0 * float((a ^ b).sum()) / max(1.0, u)


def silhouette(masks_a, masks_b):
    """per-cell silhouette difference (%) of two equally long runs -> (per cell, mean, max)"""
    if len(masks_a) != len(masks_b):
        raise ValueError(f'runs of different length: {len(masks_a)} vs {len(masks_b)} cells')
    per = [round(symdiff_pct(a, b), 1) for a, b in zip(masks_a, masks_b)]
    return per, round(float(np.mean(per)), 1), max(per)


def joints_rel(frames, names=None):
    """hip-relative joint array (cells x joints x 2) from per-cell {name: [x, y]} dicts (the 'hip' entry is the origin)"""
    names = names or sorted(k for k in frames[0] if k != 'hip')
    return np.array([[[f[k][0] - f['hip'][0], f[k][1] - f['hip'][1]] for k in names] for f in frames], float), names


def joint_distance(frames_a, frames_b, scale):
    """mean / max distance of the hip-relative joints (guide px and game px)"""
    a, names = joints_rel(frames_a)
    b, _ = joints_rel(frames_b, names)
    d = np.hypot(a[..., 0] - b[..., 0], a[..., 1] - b[..., 1])
    return {'mean_src': round(float(d.mean()), 2), 'max_src': round(float(d.max()), 2),
            'mean_game': round(float(d.mean()) * scale, 2), 'max_game': round(float(d.max()) * scale, 2)}


def compare(run_a, run_b, scale):
    """run = {'masks': [...], 'joints': [{name: [x, y]}, ...]} -> dict (per cell %, mean, max, joints)"""
    per, mean, mx = silhouette(run_a['masks'], run_b['masks'])
    return {'silhouette_pct_per_cell': per, 'silhouette_pct': mean, 'silhouette_pct_max': mx,
            'joints': joint_distance(run_a['joints'], run_b['joints'], scale)}


def verdict(kind, res, thr):
    """(level, message) for one comparison. kind 'sample' | 'personality' | 'class'; thr = {'pct': .., 'joint': ..}"""
    pct, jg = res['silhouette_pct'], res['joints']['mean_game']
    if kind == 'class':
        ok = pct >= thr['pct'] and jg >= thr['joint']
        rule = f"silhouette >= {thr['pct']:g}% and joints >= {thr['joint']:g} game px"
    else:
        ok = pct >= thr['pct']
        rule = f"silhouette >= {thr['pct']:g}%"
    return ('OK' if ok else 'FAIL'), (f"silhouette {pct:.1f}% (max {res['silhouette_pct_max']:.1f}), joints "
                                      f"{jg:.2f} game px mean ({rule})")
