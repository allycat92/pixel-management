"""Painter reference panel and copy check for sample-based 16-cell runs (plan docs/plans/2026-11-30_video_sample_runs.md).

reference_panels(): for every cell, the SAMPLE's painted cell at the same leg phase (the registered video run the motion
  was taken from - cloth folds, what hides what, depth) beside the character's own mannequin guide, the sample cell
  labelled "보기만 — 베끼지 말 것 / LOOK ONLY - DO NOT COPY". Two PNGs (cells 1-8, 9-16). The painter paints the
  character's idle drawing over the guide; the sample is never traced, recoloured or pasted (owner policy).
copy_check(): the delivered frames against the sample's painted cells, both on the same anchor (hip column x=192,
  floor 870): per cell the silhouette IoU with the sample cell at the same phase and the best IoU with ANY sample cell.
  IoU >= COPY_WARN in any cell -> WARN (a traced / recoloured sample frame). check_delivery.py --copy-check runs it.

  python3 tools/mannequin3d/refpanel.py --check RUN_A.png RUN_B.png --pose POSE.json      # copy check of a delivery
"""
import argparse
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
SLOT = 384
MAGENTA = np.array([255, 0, 255])
COPY_WARN = 0.8
LOOK_ONLY = '보기만 — 베끼지 말 것'
LOOK_ONLY_EN = 'LOOK ONLY - DO NOT COPY'
Y0, Y1 = 330, 900


def _font(sz):
    for p in ('/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc', '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',
              '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'):
        try:
            return ImageFont.truetype(p, sz)
        except OSError:
            continue
    return ImageFont.load_default()


def fg_mask(a):
    """figure pixels of a 384 x 1024 cell (anything not #FF00FF, like gait_body.fg_mask)"""
    return np.abs(np.asarray(a)[..., :3].astype(int) - MAGENTA).sum(-1) > 60


def iou(a, b):
    return float((a & b).sum()) / max(1.0, float((a | b).sum()))


def strip_cells(paths):
    out = []
    for p in paths:
        a = np.asarray(Image.open(p).convert('RGB'))
        if a.shape[0] != 1024 or a.shape[1] % SLOT:
            raise ValueError(f'{p}: {a.shape[1]}x{a.shape[0]}, expected 1024 high and a multiple of {SLOT} wide')
        out += [a[:, k * SLOT:(k + 1) * SLOT] for k in range(a.shape[1] // SLOT)]
    return out


def reference_panels(guides, painted, mapping, names, sample, path1, path2):
    """guides: n mannequin cells (PIL, plain); painted: the sample's 16 painted cells (arrays); mapping: sample cell
    (1-based) per guide cell; names: frame names -> two PNGs of n/2 cells each"""
    n = len(guides)
    half = n // 2
    f2 = _font(16)
    for part, path in ((0, path1), (1, path2)):
        cols = 4
        rows = (half + cols - 1) // cols
        cw, ch = 2 * SLOT, (Y1 - Y0) + 64
        im = Image.new('RGB', (cols * cw, rows * ch), (36, 36, 44))
        dr = ImageDraw.Draw(im)
        for q in range(half):
            i = part * half + q
            x, y = (q % cols) * cw, (q // cols) * ch
            k = mapping[i]
            samp = Image.fromarray(np.asarray(painted[k - 1], np.uint8)).crop((0, Y0, SLOT, Y1))
            # the sample is shown dimmed behind a hatch so it reads as a reference, not a template
            sa = np.asarray(samp).astype(float)
            m = fg_mask(sa)
            sa[m] = sa[m] * 0.75 + 255 * 0.25
            hatch = ((np.add.outer(np.arange(sa.shape[0]), np.arange(sa.shape[1])) // 6) % 6) == 0
            sa[hatch & ~m] = (210, 120, 210)
            im.paste(Image.fromarray(sa.astype(np.uint8)), (x, y + 60))
            im.paste(guides[i].crop((0, Y0, SLOT, Y1)), (x + SLOT, y + 60))
            dr.rectangle([x, y + 60, x + SLOT - 1, y + ch - 5], outline=(230, 80, 80), width=3)
            dr.text((x + 6, y + 4), f'{LOOK_ONLY}  ({LOOK_ONLY_EN})', fill=(255, 120, 120), font=f2)
            dr.text((x + 6, y + 26), f'{sample} painted cell {k}', fill=(230, 230, 230), font=f2)
            dr.text((x + SLOT + 6, y + 4), f'{names[i]}  guide (mannequin, not game art)', fill=(150, 230, 255), font=f2)
            dr.text((x + SLOT + 6, y + 26), 'paint THIS over it with the idle drawing', fill=(200, 220, 230), font=f2)
        im.save(path)


def copy_check(frames, painted, mapping=None, warn=COPY_WARN):
    """frames: delivered cells (arrays), painted: sample cells, mapping: sample cell (1-based) per delivered cell or None
    -> (level, message, detail dict)"""
    S = [fg_mask(c) for c in painted]
    same, best = [], []
    for i, f in enumerate(frames):
        m = fg_mask(f)
        ious = [iou(m, s) for s in S]
        b = int(np.argmax(ious))
        best.append((round(ious[b], 3), b + 1))
        if mapping:
            same.append(round(ious[mapping[i] - 1], 3))
    worst = max(v for v, _ in best)
    hit = [f'cell {i + 1} ~ sample {k} IoU {v:.2f}' for i, (v, k) in enumerate(best) if v >= warn]
    lv = 'WARN' if hit else 'OK'
    msg = (f'copy check vs the sample\'s painted cells (same anchor): best IoU per cell '
           f'{" ".join(f"{v:.2f}" for v, _ in best)}' + (f'; same-phase cell {" ".join(f"{v:.2f}" for v in same)}' if same else '')
           + f' - max {worst:.2f} (WARN >= {warn:g}: a traced or recoloured sample frame)' + (f'  TOO CLOSE: {hit}' if hit else ''))
    return lv, msg, {'best': best, 'same_phase': same, 'max': worst}


def sample_from_pose(pose):
    """(painted sample cells, mapping) from a retarget pose.json, or (None, None)"""
    rt = (pose or {}).get('retarget') or {}
    paths = [os.path.join(REPO, p) for p in rt.get('sample_painted') or []]
    if not paths or not all(os.path.isfile(p) for p in paths):
        return None, None
    mapping = [c['sample_cell'] for c in rt.get('cell_to_sample') or []] or None
    return strip_cells(paths), mapping


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--check', nargs=2, metavar=('RUN_A', 'RUN_B'), required=True)
    ap.add_argument('--pose', help='the retarget request pose.json (sample strips + cell mapping)')
    ap.add_argument('--sample-strips', nargs=2, help='the sample\'s painted strips (instead of the pose.json ones)')
    a = ap.parse_args(argv)
    pose = None
    if a.pose:
        with open(a.pose, encoding='utf-8') as f:
            pose = json.load(f)
    frames = strip_cells(a.check)
    if a.sample_strips:
        painted, mapping = strip_cells(a.sample_strips), None
        if pose:
            mapping = sample_from_pose(pose)[1]
    else:
        painted, mapping = sample_from_pose(pose)
    if painted is None:
        print('copy check: no sample strips (give --pose of a retarget request or --sample-strips)')
        return 2
    lv, msg, _ = copy_check(frames, painted, mapping if mapping and len(mapping) == len(frames) else None)
    print(f'[{lv}] {msg}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
