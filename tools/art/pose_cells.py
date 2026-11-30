#!/usr/bin/env python3
# STATUS (2026-11-30): opt-in only (check_delivery.py --pose-cells). Owner paused character-motion work until Grok returns.
# Independent verification found open issues before it can be a default gate:
#  - STAFF: no staff-angle comparison; a false-negative loophole; staff-colour learning unstable (false WARNs; gold butt caps read short).
#  - Automatic pose lookup changed results of old 8-cell / video16 sets -> therefore not automatic any more.
#  - ROBE is a proxy (also counts a robe painted wider than the guide; cannot see legs inside the outline).
# FOOT and FACE behaved correctly on all verifier cases. Fix the above before turning it on by default.
"""Per-cell checks of a painted gait set against the request pose.json it was painted over (check_delivery.py --gait-pair
with --pose; 16-cell sample-based runs and 8-cell runs whose pose.json has joints / weapon_px).

G52 (Astel 16-cell run, 2026-11-30): check_delivery printed RESULT: PASS while the painted planted foot was up to 42 source
px off the guide (G6 x154 vs 191), the staff did not cover the face near G9 and the trailing shin stuck out of the robe.
These checks read the delivered pixels cell by cell (coordinates: the 384 px slot, floor y=870; pose.json x of a heavy /
robe set is slot x, of a light run strip x - tools/mannequin3d/delivery.frame_origin). 1 game px = 1 / pose.json scale
source px (0.1654 -> 6.05 px).

  FOOT   planted-foot toe x and sole y. Stance cells (pose.json stance near / far): in the FOOT_BAND rows above the floor the
         painted columns are split into runs (gap > SEG_GAP); runs whose lowest pixel is within SOLE_TOL of the floor stand on
         it. The planted foot is the floor run with the most floor contact; when the guide has both feet on the floor
         (sole <= SOLE_TOL up) the two runs are matched to the guide's toe x of both feet. Toe x = from the run's rightmost
         floor-touching column on to the right while columns reach TOE_LIFT px above the floor (the figure faces right; on
         the guide strips this is the toetip joint x -1..0; a lifted swing foot joined in front is cut off), vs the guide
         toetip x (= hip column 192 + toe_x_px.stance).                         WARN > 0.5 game px, FAIL > 1 game px
         Retreat between consecutive stance cells of the same foot vs the guide's (step_px / (cells / 2), 18.06 px for
         Astel 16):                                                             WARN > 0.5 game px, FAIL > 1 game px
  FACE   near-hand staff / spear over the face. Cells where the guide's staff band (+-STAFF_HALF px along weapon_px
         butt -> tip) overlaps the guide head (ellipse at the head joint, proportions.head_r) by >= FACE_OVERLAP_MIN px
         (Astel 16: G8..G11, as the request's own face-order check): along the guide staff line over that whole stretch
         every point must show a staff colour within +-FACE_WIN px across the line. Staff colours are learned from the
         delivery itself (ON the painted shaft line 3x denser than beside it and not rarer than at its edge, outside the
         heads; colours commoner in the painted faces are not staff). A point without one = the face drawn over the
         staff, or the staff moved off its place in front of the face.     WARN > 0.5 game px, FAIL > 1 game px missing
  STAFF  painted staff line per cell: start line = gait_body.shaft_axis moved to the middle of the staff where it stands
         free (shaft_axis often settles on one outline); staff-colour pixels within +-7 px, cut into 12 px pieces, a
         straight line (Theil-Sen) through the piece medians. Length = butt end (last staff colour within +-1 px of the
         line, gaps <= 8 px) .. centre of the staff head (the widest symmetric part under the top end - knob / ring /
         diamond; weapon_px tip is that centre - carry3d 'gold ring head centre'), compared with weapon_px length_px +
         BUTT_R (the drawn round butt end). In cells where the plain guide itself hides the butt behind the body (the same
         measure on it is > 2 % short) the nearer of that visible guide length and the table length is used.
                                                                                WARN > 2 %, FAIL > 5 %
         Bend = largest piece median off that line (end pieces skipped).       WARN > 0.5 game px, FAIL > 2 game px
         Limits: a butt cap or ring painted in a colour common elsewhere on the figure (gold trim) is not a staff colour:
         the butt end then stops at the cap (a few % short).
  ROBE   legs outside the robe - a PROXY (painted legs cannot be segmented): rows from ROBE_KNEE px above the higher knee
         joint down to the guide's hem bottom (870 - hem.bottom_above_floor_px); painted pixels there outside the guide
         figure (guide_*_plain strips beside pose.json) dilated by ROBE_DILATE px, not on the staff, count as "outside
         the robe".                                                             WARN > ROBE_WARN px in a cell
         Limits: it also counts a robe drawn wider / differently than the guide, and it cannot see a leg drawn inside
         the guide silhouette or over the robe (a shin painted across the robe front). Only robe sets (frames with 'hem').

  python3 tools/art/pose_cells.py POSE.json STRIP_A.png STRIP_B.png        (prints the tables and the findings)
Needs numpy. Reads only.
"""
import glob
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

SLOT, FLOOR, HIP_X = 384, 870, 192
MAGENTA = np.array([255, 0, 255])

FOOT_BAND = 12          # rows above the floor searched for the feet
SOLE_TOL = 4            # a run whose lowest pixel is this close to the floor stands on it
SEG_GAP = 3             # columns further apart than this are separate runs
TOE_LIFT = 8            # px: the planted toe's columns come down to this far above the floor (rounded toe tip: 5 on the
                        # guide); a swing foot joined to the run in front of it but lifted higher is cut off
STAFF_KINDS = ('staff', 'spear')
STAFF_HALF = 4          # px: half width of the guide staff band (mannequin staff capsule radius 5-6)
HEAD_SHRINK = 0.95      # the guide head ellipse (head_r) is drawn ~5 % smaller on screen (yaw)
FACE_OVERLAP_MIN = 30   # px of the guide staff band inside the guide head: from here on the staff must hide the face
FACE_WIN = 3            # px across the guide line searched for a staff colour (half a game px of painter's offset)
LEN_WARN, LEN_FAIL = 0.02, 0.05
BUTT_R = 6.0            # px: the mannequin shaft capsule radius at the butt (rig.py add_capsule(base, tip, 6.0, ...)) - the
                        # drawn butt end lies this far past weapon_px butt
ROBE_DILATE = 6
ROBE_WARN = 120         # src px (~3 game px) outside the robe in one cell
ROBE_KNEE = 10          # band starts this far above the higher knee joint (shins pierce the robe; above the knees a
                        # wider painted robe panel / sleeve would be counted - Astel FIX 1 back panel 20-35 px wider)


def fg_mask(a):
    return np.abs(a[..., :3].astype(int) - MAGENTA).sum(-1) > 60


def pack(a):
    a = a.astype(np.int64)
    return (a[..., 0] << 16) | (a[..., 1] << 8) | a[..., 2]


def hexc(c):
    return f'#{int(c):06x}'


def light(pose):
    return pose.get('gait') == 'run'


def origin(fr, pose):
    """x of the slot's left edge in pose.json coordinates (light run: strip x; heavy / robe: slot x)"""
    return (fr['slot'] - 1) * SLOT if light(pose) else 0


def load_cells(strips, pose):
    """[(rgb HxSLOTx3 uint8, fg mask)] in pose.json frame order (frame strip a / b, slot 1..n) or raises ValueError"""
    arrs = [np.asarray(Image.open(s).convert('RGB')) for s in strips]
    n_slots = sum(a.shape[1] // SLOT for a in arrs)
    frames = pose['frames']
    if n_slots != len(frames):
        raise ValueError(f'칸 수 {n_slots} - 요청 pose.json 은 {len(frames)} 칸')
    out = []
    for fr in frames:
        k = ord(str(fr.get('strip', 'a'))[0]) - ord('a')
        a = arrs[k][:, (fr['slot'] - 1) * SLOT:fr['slot'] * SLOT]
        out.append((a, fg_mask(a)))
    return out


def guide_plain(pose_path):
    """the plain guide strips beside pose.json (guide_<gait>_plain_a.png / _b.png) or None"""
    d = os.path.dirname(os.path.abspath(pose_path))
    a = sorted(glob.glob(os.path.join(d, 'guide_*_plain_a.png')))
    if len(a) != 1:
        return None
    b = a[0][:-len('_a.png')] + '_b.png'
    return [a[0], b] if os.path.isfile(b) else None


# ---------------------------------------------------------------- FOOT

def runs(cols, gap=SEG_GAP):
    if not cols.size:
        return []
    br = np.flatnonzero(np.diff(cols) > gap)
    starts = np.r_[cols[0], cols[br + 1]]
    ends = np.r_[cols[br], cols[-1]]
    return list(zip(starts.tolist(), ends.tolist()))


def foot_runs(m):
    """painted runs in the FOOT_BAND rows above the floor: [(x0, x1, lowest y, floor contact px)]"""
    y0 = FLOOR - FOOT_BAND
    sub = m[y0:min(m.shape[0], FLOOR + 4)]
    out = []
    for x0, x1 in runs(np.flatnonzero(sub.any(0))):
        rows = np.flatnonzero(sub[:, x0:x1 + 1].any(1))
        low = y0 + int(rows.max())
        contact = int(sub[FOOT_BAND - 2:, x0:x1 + 1].sum())       # pixels in the rows FLOOR-2 .. FLOOR+3
        out.append((x0, x1, low, contact))
    return out


def planted_foot(m, fr, org):
    """-> dict(toe, sole, guide_toe, guide_sole, note) or None (not a stance cell / no joints)"""
    S = {'near': 'N', 'far': 'F'}.get(fr.get('stance'))
    J = fr.get('joints') or {}
    if not S or 'toetip' + S not in J:
        return None
    O = 'F' if S == 'N' else 'N'
    gx = J['toetip' + S][0] - org
    ox = J['toetip' + O][0] - org if 'toetip' + O in J else None
    sole = fr.get('sole_px') or {}
    gs, osole = sole.get(S, FLOOR), sole.get(O, FLOOR - 99)
    res = {'guide_toe': gx, 'guide_sole': gs, 'toe': None, 'sole': None, 'note': ''}
    rs = foot_runs(m)
    fl = [r for r in rs if r[2] >= FLOOR - SOLE_TOL]
    if not fl:
        res['note'] = '바닥에 닿은 발 없음' if rs else '발 줄에 그림 없음'
        return res
    if ox is not None and FLOOR - osole <= SOLE_TOL and len(fl) >= 2:
        # both feet on the floor in the guide: match the two runs to the two guide toes
        best = None
        for i, a in enumerate(fl):
            for j, b in enumerate(fl):
                if i != j:
                    c = abs(a[1] - gx) + abs(b[1] - ox)
                    if best is None or c < best[0]:
                        best = (c, a)
        r = best[1]
    else:
        r = max(fl, key=lambda r: (r[3], r[1] - r[0]))
        if ox is not None and FLOOR - osole <= SOLE_TOL and r[0] <= min(gx, ox) and ox > gx:
            res['note'] = '두 발이 붙어 있음 (앞 발끝으로 잼)'
    res['toe'], res['sole'] = toe_of(m, r), int(r[2])
    return res


def toe_of(m, r):
    """the toe of the planted foot in run r: from the run's rightmost column that touches the floor (lowest pixel within
    2 px of it) on to the right while the columns still come down to TOE_LIFT px above the floor (the rounded toe; a
    swing foot lifted higher in front of it that joins the run is not the planted toe)"""
    y0 = FLOOR - FOOT_BAND
    sub = m[y0:min(m.shape[0], FLOOR + 4)]
    low = np.full(r[1] - r[0] + 1, -1)
    for i, x in enumerate(range(r[0], r[1] + 1)):
        ys = np.flatnonzero(sub[:, x])
        if ys.size:
            low[i] = y0 + int(ys.max())
    touch = np.flatnonzero(low >= FLOOR - 2)
    if not touch.size:
        return int(r[1])
    i = int(touch.max())
    while i + 1 < low.size and low[i + 1] >= FLOOR - TOE_LIFT:
        i += 1
    return r[0] + i


def foot_checks(pose, cells, g):
    frames = pose['frames']
    rows, fnd = [], []
    meas = []
    for fr, (_, m) in zip(frames, cells):
        meas.append(planted_foot(m, fr, origin(fr, pose)))
    bad, warn = [], []
    for fr, r in zip(frames, meas):
        if r is None:
            continue
        name = fr['frame']
        if r['toe'] is None:
            bad.append(f'{name} ({r["note"]})')
            rows.append(f'  {name:>4} {fr["stance"]:>4}  가이드 발끝 x {r["guide_toe"]:6.1f}  칠한 발끝 -       {r["note"]}')
            continue
        dx = r['toe'] - r['guide_toe']
        dy = r['sole'] - r['guide_sole']
        worst = max(abs(dx), abs(dy))
        lv = 'FAIL' if worst > g else ('WARN' if worst > g / 2 else 'ok')
        (bad if lv == 'FAIL' else warn if lv == 'WARN' else []).append(f'{name} x {dx:+.0f} / y {dy:+d}')
        rows.append(f'  {name:>4} {fr["stance"]:>4}  가이드 발끝 x {r["guide_toe"]:6.1f}  칠한 발끝 x {r["toe"]:4d} ({dx:+6.1f} px'
                    f' = {dx / g:+.1f} 게임 px)  발바닥 y {r["sole"]} (가이드 {r["guide_sole"]}, {dy:+d})  {lv}'
                    + (f'  {r["note"]}' if r['note'] else ''))
    head = (f'디딘 발 위치 (FOOT): 디딤 칸마다 칠한 디딘 발의 발끝 x (바닥 위 {FOOT_BAND}줄, 바닥에 닿은 덩어리의 오른쪽 끝)와 '
            f'발바닥 y 를 가이드 toetip / sole_px 와 비교 - WARN > {g / 2:.1f} px (0.5 게임 px), FAIL > {g:.1f} px (1 게임 px)')
    if bad:
        fnd.append(('FAIL', head + ' - 가이드 자리를 벗어난 칸: ' + ', '.join(bad)
                    + '. 가이드 판을 켜고 디딘 발(신발 앞끝)을 가이드 발끝 x 에 맞춰 다시 그린다'))
    elif warn:
        fnd.append(('WARN', head + ' - 조금 벗어난 칸: ' + ', '.join(warn)))
    elif rows:
        fnd.append(('OK', head + ' - 모든 디딤 칸이 가이드 자리'))
    # retreat between consecutive stance cells of the same foot
    n = len(frames)
    nominal = (pose.get('step_px') or 0) / (n / 2) if n else 0
    trows, tbad, twarn = [], [], []
    for i in range(n - 1):
        a, b = meas[i], meas[i + 1]
        if not a or not b or frames[i].get('stance') != frames[i + 1].get('stance') or a['toe'] is None or b['toe'] is None:
            continue
        got = a['toe'] - b['toe']
        want = a['guide_toe'] - b['guide_toe']
        d = got - want
        lv = 'FAIL' if abs(d) > g else ('WARN' if abs(d) > g / 2 else 'ok')
        txt = f'{frames[i]["frame"]}->{frames[i + 1]["frame"]} {got:+.0f} (가이드 {want:+.1f})'
        (tbad if lv == 'FAIL' else twarn if lv == 'WARN' else []).append(txt)
        trows.append(f'  {txt:<34} 차이 {d:+6.1f} px  {lv}')
    if trows:
        h2 = (f'디딘 발 물러남: 같은 발 디딤 칸 사이 발끝 x 차 (가이드 {nominal:.2f} px = step_px / {n // 2}) - '
              f'WARN > {g / 2:.1f}, FAIL > {g:.1f} px (게임에서 디딘 발이 미끄러진다)')
        if tbad:
            fnd.append(('FAIL', h2 + ' - ' + ', '.join(tbad)))
        elif twarn:
            fnd.append(('WARN', h2 + ' - ' + ', '.join(twarn)))
        else:
            fnd.append(('OK', h2))
    table = []
    if rows:
        table = ['디딘 발 (칸, 디딘 발, 가이드 발끝 x, 칠한 발끝 x, 발바닥 y):'] + rows
    if trows:
        table += ['디딘 발 물러남 (칸 -> 칸, 칠한 차, 가이드 차):'] + trows
    return fnd, table


# ---------------------------------------------------------------- STAFF / FACE

def line_frame(shape, P, d):
    """(u along d from P, signed perpendicular) for every pixel of a cell"""
    yy, xx = np.mgrid[0:shape[0], 0:shape[1]]
    vx, vy = xx - P[0], yy - P[1]
    return vx * d[0] + vy * d[1], vx * d[1] - vy * d[0]


def head_ellipse(fr, pose, org, shape, k=HEAD_SHRINK):
    J = fr.get('joints') or {}
    if 'head' not in J:
        return None
    hr = (pose.get('proportions') or {}).get('head_r') or [pose.get('head_px', 110) / 2] * 2
    cx, cy = J['head'][0] - org, J['head'][1]
    yy, xx = np.mgrid[0:shape[0], 0:shape[1]]
    return ((xx - cx) / (hr[0] * k)) ** 2 + ((yy - cy) / (hr[1] * k)) ** 2 <= 1.0


def guide_staff(fr, org):
    w = fr.get('weapon_px') or {}
    if w.get('kind') not in STAFF_KINDS or w.get('hand') != 'N':
        return None
    B = np.array([w['butt'][0] - org, w['butt'][1]], float)
    T = np.array([w['tip'][0] - org, w['tip'][1]], float)
    F = np.array([w['fist'][0] - org, w['fist'][1]], float)
    L = float(np.linalg.norm(T - B))
    return {'B': B, 'T': T, 'F': F, 'L': L, 'd': (T - B) / (L or 1.0), 'length': float(w.get('length_px') or L),
            'fist_butt': float(w.get('fist_butt_px') or np.linalg.norm(F - B)), 'kind': w['kind']}


def walk(ok, P, d, u0, step, limit, max_miss):
    """walk along P + u d from u0 by step while ok(x, y) (allowing max_miss misses) -> last u that was ok"""
    u, last, miss = u0, u0, 0
    for _ in range(int(limit)):
        x, y = int(round(P[0] + d[0] * u)), int(round(P[1] + d[1] * u))
        if ok(x, y):
            last, miss = u, 0
        else:
            miss += 1
            if miss > max_miss:
                break
        u += step
    return last


def run_across(m, c, n, reach=40):
    """the figure run across the line at point c (direction n = the line's normal) that holds the point nearest c ->
    (lo offset, hi offset, closed: magenta on both sides inside +-reach) or None"""
    H, W = m.shape
    offs = np.arange(-reach, reach + 1)
    xs = np.round(c[0] + n[0] * offs).astype(int)
    ys = np.round(c[1] + n[1] * offs).astype(int)
    ok = (xs >= 0) & (xs < W) & (ys >= 0) & (ys < H)
    prof = np.zeros(offs.size, bool)
    prof[ok] = m[ys[ok], xs[ok]]
    idx = np.flatnonzero(prof)
    if not idx.size:
        return None
    k = idx[np.argmin(np.abs(offs[idx]))]
    lo = hi = k
    while lo > 0 and prof[lo - 1]:
        lo -= 1
    while hi < offs.size - 1 and prof[hi + 1]:
        hi += 1
    return int(offs[lo]), int(offs[hi]), bool(lo > 0 and hi < offs.size - 1), int(offs[k])


def head_centre(m, C, d, tip_u, shaft_w, look=80, reach=40):
    """u of the centre of a widened staff head (knob / ring / diamond) under the top end tip_u, or tip_u when there is
    none. Per row across the line in the top `look` px: the symmetric width 2 x min(figure reach to the left, to the
    right) within +-reach px (a ring's hollow counts; hair or a face on one side does not); the head is where it is
    >= max(1.5 x shaft width, shaft width + 6) and its centre the middle of the rows within 90 % of the widest.
    pose.json weapon_px tip is that centre (the mannequin's knob; carry3d: 'gold ring head centre')"""
    if not shaft_w:
        return tip_u
    n = np.array([-d[1], d[0]])
    H, W = m.shape
    offs = np.arange(-reach, reach + 1)
    us, ws = [], []
    for u in np.arange(tip_u, tip_u - look, -1.0):
        c = C + d * u
        xs = np.round(c[0] + n[0] * offs).astype(int)
        ys = np.round(c[1] + n[1] * offs).astype(int)
        ok = (xs >= 0) & (xs < W) & (ys >= 0) & (ys < H)
        f = np.zeros(offs.size, bool)
        f[ok] = m[ys[ok], xs[ok]]
        if not f.any():
            continue
        left = -offs[f].min() if offs[f].min() < 0 else 0
        right = offs[f].max() if offs[f].max() > 0 else 0
        us.append(u)
        ws.append(2 * min(left, right))
    if not ws:
        return tip_u
    ws = np.array(ws, float)
    if ws.max() < max(1.5 * shaft_w, shaft_w + 6):
        return tip_u
    sel = np.flatnonzero(ws >= 0.9 * ws.max())
    return float(np.mean(np.array(us)[sel]))


def centre_line(m, d, P, tip, reach=20, max_w=24):
    """shaft_axis often settles on one OUTLINE of a painted staff (a long uniform dark line): move the line to the middle of
    the staff where the staff stands free (its figure run across the line ends in magenta on both sides, <= max_w px
    wide) - the median middle over the free stretches; unchanged when it never stands free"""
    n = np.array([-d[1], d[0]])
    mids, widths = [], []
    for u in np.arange(0.15 * tip, tip - 20, 2.0):
        r = run_across(m, P + d * u, n, reach + max_w)
        if r is None or abs(r[3]) > reach:
            continue
        lo, hi, closed, _ = r
        if closed and hi - lo + 1 <= max_w:
            mids.append((lo + hi) / 2.0)
            widths.append(hi - lo + 1)
    if len(mids) < 5:
        return P, None
    return P + n * float(np.median(mids)), float(np.median(widths))


def staff_palette(pose, cells, gs):
    """-> (start lines per cell, staff colours, face colours). Start line: gait_body.shaft_axis (the straightest uniformly
    coloured figure line within +-10 deg / +-20 px of the table fist -> tip line), centred (centre_line). Staff colours: ON
    that line (|perp| <= 2) >= 3x denser than beside it (9..18 px) and not rarer than at its edge (4..7 px: outlines),
    outside the heads, and commoner there than in the painted heads."""
    import gait_body
    frames = pose['frames']
    starts = []
    for (a, m), s in zip(cells, gs):
        if s is None:
            starts.append(None)
            continue
        L = float(np.linalg.norm(s['T'] - s['F']))
        ang, P, tip = gait_body.shaft_axis(a.astype(int), m, s['F'], s['T'], L)
        d = np.array([math.cos(ang), math.sin(ang)])
        P, w = centre_line(m, d, np.asarray(P, float), tip)
        starts.append((d, P, float(tip), w))
    zones = {'on': (0, 2), 'edge': (4, 7), 'flank': (9, 18)}
    acc = {z: {} for z in zones}
    area = {z: 0 for z in zones}
    face, face_n = {}, 0
    for fr, (a, m), s, st in zip(frames, cells, gs, starts):
        if st is None:
            continue
        org = origin(fr, pose)
        hd = head_ellipse(fr, pose, org, m.shape, HEAD_SHRINK)
        d, P, tip, _ = st
        u, v = line_frame(m.shape, P, d)
        span = (u > -(s['fist_butt'] + 20)) & (u < tip - 25) & (np.abs(u) > 12)
        if hd is not None:
            span &= ~head_ellipse(fr, pose, org, m.shape, 1.15)
        c = pack(a)
        av = np.abs(v)
        for z, (lo, hi) in zones.items():
            sel = (av >= lo) & (av <= hi) & span
            area[z] += int(sel.sum())
            vals, cnt = np.unique(c[sel & m], return_counts=True)
            for k, n in zip(vals.tolist(), cnt.tolist()):
                acc[z][k] = acc[z].get(k, 0) + n
        if hd is not None:
            sel = hd & m & (av > 9)
            vals, cnt = np.unique(c[sel], return_counts=True)
            for k, n in zip(vals.tolist(), cnt.tolist()):
                face[k] = face.get(k, 0) + n
            face_n += int(sel.sum())
    on = acc['on']
    on_tot = sum(on.values()) or 1
    staff_cols = set()
    for k, n in on.items():
        dens = {z: acc[z].get(k, 0) / max(area[z], 1) for z in zones}
        # the core of the shaft: 3x denser on the line than beside the staff, not rarer on the line than at its edge
        # (an outline colour - also a robe outline running along the staff in the guide - is densest at the edge)
        if (n >= max(3, 0.01 * on_tot) and dens['on'] >= 3 * dens['flank'] and dens['on'] >= dens['edge']
                and n / on_tot > face.get(k, 0) / max(face_n, 1)):
            staff_cols.add(k)
    face_cols = {k for k, n in face.items() if n / max(face_n, 1) >= 0.002 and k not in staff_cols}
    order = sorted(staff_cols, key=lambda k: -on[k])
    return starts, order, face_cols


def theil_sen(x, y):
    sl = [(y[j] - y[i]) / (x[j] - x[i]) for i in range(len(x)) for j in range(i + 1, len(x)) if x[j] != x[i]]
    k = float(np.median(sl)) if sl else 0.0
    return k, float(np.median(np.asarray(y) - k * np.asarray(x)))


def staff_line(a, m, s, st, staff_cols, piece=12):
    """the painted staff of one cell -> dict(C, d, angle, length, bend, butt_u, tip_u, mask) or None. Staff-colour pixels
    within +-7 px of the start line are cut into `piece` px pieces along it; a straight line (Theil-Sen) through the piece
    medians (pieces with >= 40 % of the usual pixel count; not the lowest piece nor the 25 px under the tip) is the staff;
    bend = the largest piece median off that line; length = butt end (last staff colour within +-1 px of the line, gaps <= 8 px) ..
    the centre of the staff head (knob / ring: head_centre; top end = last figure pixel, gaps <= 40 px: a ring's hollow) - like
    pose.json weapon_px butt -> tip"""
    d0, P0, tip0, shaft_w = st
    sm = np.isin(pack(a), list(staff_cols)) & m
    u, v = line_frame(m.shape, P0, d0)
    near = sm & (np.abs(v) <= 7) & (u > -(s['fist_butt'] + 40)) & (u < tip0 + 5)
    uu, vv = u[near], v[near]
    if uu.size < 20:
        return None
    pieces = []
    for lo in np.arange(uu.min(), uu.max() + 1, piece):
        sel = (uu >= lo) & (uu < lo + piece)
        if sel.sum() >= 6:
            pieces.append((float(np.median(uu[sel])), float(np.median(vv[sel])), int(sel.sum())))
    # pieces with few staff pixels (in the fist, at a covered end) say little about the line
    # and the two end pieces (a half-covered butt end, the knob / ornament at the tip) are not the shaft
    full = np.median([n for _, _, n in pieces]) if pieces else 0
    inner = [p for p in pieces[1:] if p[2] >= 0.4 * full and p[0] < tip0 - 25]
    pu = [p[0] for p in inner]
    pv = [p[1] for p in inner]
    if len(pu) < 3:
        return None
    k, b = theil_sen(pu, pv)
    bend = max(abs(v_ - (k * u_ + b)) for u_, v_ in zip(pu, pv))
    n0 = np.array([d0[1], -d0[0]])                      # line_frame's perpendicular: v = vx d1 - vy d0
    d = d0 + k * n0
    d /= np.linalg.norm(d)
    if d @ s['d'] < 0:
        d = -d
    C = P0 + n0 * b
    H, W = m.shape

    def fig(x, y):
        return 0 <= x < W and 0 <= y < H and m[max(0, y - 2):y + 3, max(0, x - 2):x + 3].any()

    def stf(x, y):      # +-1 px: a robe outline running beside the staff in the staff's colour must not carry the walk on
        return 0 <= x < W and 0 <= y < H and sm[max(0, y - 1):y + 2, max(0, x - 1):x + 2].any()

    up = (np.stack([np.nonzero(near)[1], np.nonzero(near)[0]], 1) - C) @ d
    top_u = walk(fig, C, d, float(np.percentile(up, 90)), 1.0, 2 * s['L'], 40)    # 40: across a ring head's hollow
    butt_u = walk(stf, C, d, float(np.percentile(up, 10)), -1.0, 2 * s['L'], 8)
    tip_u = head_centre(m, C, d, top_u, shaft_w) if s['kind'] == 'staff' else top_u
    return {'C': C, 'd': d, 'angle': math.degrees(math.atan2(-d[1], d[0])), 'length': tip_u - butt_u, 'bend': bend,
            'butt_u': butt_u, 'tip_u': top_u, 'head_u': tip_u, 'mask': sm}


def staff_measure(pose, cells):
    """-> (guide staffs per cell, staff colours, face colours, painted lines per cell) or None (no near-hand staff / spear)"""
    frames = pose['frames']
    gs = [guide_staff(fr, origin(fr, pose)) for fr in frames]
    if not any(gs):
        return None
    starts, cols, face_cols = staff_palette(pose, cells, gs)
    lines = [staff_line(a, m, s, st, cols) if (s is not None and st is not None and cols) else None
             for (a, m), s, st in zip(cells, gs, starts)]
    return gs, cols, face_cols, lines


def staff_checks(pose, cells, g, guide_cells=None):
    frames = pose['frames']
    meas = staff_measure(pose, cells)
    if meas is None:
        return [], [], [None] * len(frames)
    gs, cols, face_cols, lines = meas
    kind = next(s for s in gs if s)['kind']
    fnd, table = [], []
    if not cols:
        fnd.append(('WARN', f'지팡이 ({kind}) 색을 찾지 못함 (칠한 막대 선 위 색이 옆보다 3배 진한 색이 없다): 얼굴 가림 / 길이 검사 못 함'))
        return fnd, table, [None] * len(frames)
    pal = ' '.join(hexc(k) for k in cols[:8])
    # reference: the table length_px (butt -> head centre). Where the guide itself hides the butt behind the body (the
    # same measure on the plain guide strips is > LEN_WARN short), a painting that hides it too is compared with that
    # visible guide length instead
    ref = None
    if guide_cells is not None:
        gm = staff_measure(pose, guide_cells)
        if gm is not None and gm[1]:
            ref = [ln['length'] if ln else None for ln in gm[3]]
    lrows, lbad, lwarn = [], [], []
    for fr, s, ln, i in zip(frames, gs, lines, range(len(frames))):
        if s is None:
            continue
        if ln is None:
            lrows.append(f'  {fr["frame"]:>4}  지팡이 색 픽셀이 모자라 잴 수 없음  WARN')
            lwarn.append(f'{fr["frame"]} (지팡이를 찾지 못함)')
            continue
        want, hid = s['length'] + BUTT_R, ''
        if ref and ref[i] and ref[i] / want - 1.0 < -LEN_WARN:
            # the guide hides part of the staff in this cell: the nearer of the two references
            if abs(ln['length'] / ref[i] - 1.0) < abs(ln['length'] / want - 1.0):
                want, hid = ref[i], ' (가이드도 몸 뒤로 가림)'
        rel = ln['length'] / want - 1.0
        gang = math.degrees(math.atan2(-s['d'][1], s['d'][0]))
        lv = 'FAIL' if abs(rel) > LEN_FAIL else ('WARN' if abs(rel) > LEN_WARN else 'ok')
        bl = 'FAIL' if ln['bend'] > 2 * g else ('WARN' if ln['bend'] > g / 2 else 'ok')
        worst = 'FAIL' if 'FAIL' in (lv, bl) else ('WARN' if 'WARN' in (lv, bl) else 'ok')
        txt = f'{fr["frame"]} 길이 {ln["length"]:.0f}/{want:.0f} ({rel * 100:+.1f}%)' + (f' 휨 {ln["bend"]:.1f}' if bl != 'ok' else '')
        (lbad if worst == 'FAIL' else lwarn if worst == 'WARN' else []).append(txt)
        lrows.append(f'  {fr["frame"]:>4}  밑동..머리 중심 {ln["length"]:6.1f} px (기준 {want:6.1f}{hid}, {rel * 100:+5.1f}%; 표 '
                     f'length_px {s["length"]:.1f} + 밑동 둥근 끝 {BUTT_R:g}, 꼭대기까지 {ln["tip_u"] - ln["butt_u"]:.0f})  각도 {ln["angle"]:5.1f}° (가이드 {gang:5.1f}°)  휨 {ln["bend"]:4.1f} px  {worst}')
    lens = [ln['length'] for ln in lines if ln]
    spread = (f'; 칸 사이 길이 범위 {min(lens):.0f}..{max(lens):.0f} px' if lens else '')
    src = (f'pose.json weapon_px length_px + {BUTT_R:g} px(밑동 둥근 끝) (가이드 plain 띠에서도 밑동이 몸 뒤로 가려진 칸은 같은 방법으로 잰 가이드의 보이는 길이와도 '
           '비교해 가까운 쪽)' if ref else f'pose.json weapon_px length_px + {BUTT_R:g} px (가이드 띠가 없어 몸 뒤로 가린 칸도 이 길이와 비교)')
    head = (f'지팡이 길이·곧음 (STAFF, {kind}): 칠한 지팡이 색 픽셀에 직선을 맞춰 밑동 끝..지팡이 머리(고리·구슬) 중심 길이를 {src}와 비교 - '
            f'WARN > {LEN_WARN * 100:.0f}%, FAIL > {LEN_FAIL * 100:.0f}%; 휨(12 px 토막 중앙값이 직선에서 벗어남) WARN > {g / 2:.1f}, '
            f'FAIL > {2 * g:.1f} px{spread}. 찾은 지팡이 색: {pal}')
    if lbad:
        fnd.append(('FAIL', head + ' - ' + ', '.join(lbad) + '. 지팡이는 휘지도 줄지도 늘지도 않는 한 막대: 가이드 weapon_px 선 그대로 그린다'))
    elif lwarn:
        fnd.append(('WARN', head + ' - ' + ', '.join(lwarn)))
    else:
        fnd.append(('OK', head))
    table += ['지팡이 (칸, 밑동..머리 중심 길이, 각도, 휨):'] + lrows
    # face: along the guide staff line where its band crosses the guide head, the staff colours must show
    frows, fbad, fwarn = [], [], []
    for fr, (a, m), s in zip(frames, cells, gs):
        if s is None:
            continue
        hd = head_ellipse(fr, pose, origin(fr, pose), m.shape, 1.0)
        if hd is None:
            continue
        u, v = line_frame(m.shape, s['B'], s['d'])
        ovm = (np.abs(v) <= STAFF_HALF) & (u >= 0) & (u <= s['L']) & hd
        ov = int(ovm.sum())
        if ov < FACE_OVERLAP_MIN:
            frows.append(f'  {fr["frame"]:>4}  가이드 겹침 {ov:4d} px - 검사 안 함 (< {FACE_OVERLAP_MIN})')
            continue
        u_lo, u_hi = float(u[ovm].min()), float(u[ovm].max())
        c = pack(a)
        sm = np.isin(c, cols) & m
        fm = np.isin(c, list(face_cols)) & m
        n_pts = miss = facec = 0
        H, W = m.shape
        for uu in np.arange(math.ceil(u_lo), u_hi + 0.5, 1.0):
            p = s['B'] + s['d'] * uu
            x, y = int(round(p[0])), int(round(p[1]))
            if not (0 <= x < W and 0 <= y < H):
                continue
            n_pts += 1
            ws = [(int(round(x + s['d'][1] * t)), int(round(y - s['d'][0] * t))) for t in range(-FACE_WIN, FACE_WIN + 1)]
            ws = [(xx, yy) for xx, yy in ws if 0 <= xx < W and 0 <= yy < H]
            if any(sm[yy, xx] for xx, yy in ws):
                continue
            miss += 1
            if any(fm[yy, xx] for xx, yy in ws):
                facec += 1
        lv = 'FAIL' if miss > g else ('WARN' if miss > g / 2 else 'ok')
        txt = f'{fr["frame"]} {miss}/{n_pts} px (얼굴·머리색 {facec})'
        (fbad if lv == 'FAIL' else fwarn if lv == 'WARN' else []).append(txt)
        frows.append(f'  {fr["frame"]:>4}  가이드 겹침 {ov:4d} px  y {int(min(s["B"][1] + s["d"][1] * u_hi, s["B"][1] + s["d"][1] * u_lo))}'
                     f'..{int(max(s["B"][1] + s["d"][1] * u_hi, s["B"][1] + s["d"][1] * u_lo))}  지팡이 선 {n_pts:3d} px 중 '
                     f'지팡이 색 없음 {miss:3d} (그중 얼굴·머리색 {facec})  {lv}')
    if frows:
        h3 = (f'지팡이가 얼굴 앞 (FACE): 가이드에서 가까운 손 지팡이(+-{STAFF_HALF} px)가 머리와 {FACE_OVERLAP_MIN} px 이상 겹치는 칸은 '
              f'그 구간의 가이드 지팡이 선(+-{FACE_WIN} px)에 지팡이 색이 이어져야 한다 - 빠진 길이 WARN > {g / 2:.1f}, '
              f'FAIL > {g:.1f} px')
        if fbad:
            fnd.append(('FAIL', h3 + ' - 얼굴이 지팡이를 덮었거나 지팡이가 얼굴 앞 자리에 없는 칸: ' + ', '.join(fbad)
                        + '. 가까운 손의 지팡이는 얼굴 위에 불투명하게, 가이드 선 그대로 (오너 2026-11-30): 지팡이를 맨 위 레이어로'))
        elif fwarn:
            fnd.append(('WARN', h3 + ' - ' + ', '.join(fwarn)))
        else:
            fnd.append(('OK', h3))
        table += ['지팡이-얼굴 (칸, 가이드 겹침, 검사 구간, 지팡이 색이 없는 선 길이):'] + frows
    return fnd, table, lines


# ---------------------------------------------------------------- ROBE

def dilate(m, r):
    if r <= 0:
        return m.copy()
    im = Image.fromarray((m * 255).astype(np.uint8))
    return np.asarray(im.filter(ImageFilter.MaxFilter(2 * r + 1))) > 0


def robe_checks(pose, cells, guide_cells, fits, g):
    frames = pose['frames']
    if not any(fr.get('hem') for fr in frames):
        return [], []
    if guide_cells is None:
        return [('WARN', '로브 밖 다리 (ROBE): pose.json 옆에 guide_*_plain_a/_b.png 가 없어 검사 못 함')], []
    rows, warn = [], []
    for fr, (a, m), (_, gm), ft in zip(frames, cells, guide_cells, fits):
        hem = fr.get('hem') or {}
        J = fr.get('joints') or {}
        if 'hip' not in J or 'bottom_above_floor_px' not in hem:
            continue
        org = origin(fr, pose)
        knees = [J[k][1] for k in ('kneeN', 'kneeF') if k in J]
        y0 = int(round(min(knees))) - ROBE_KNEE if knees else int(round(J['hip'][1])) + 40
        y1 = int(round(FLOOR - hem['bottom_above_floor_px']))
        band = np.zeros_like(m)
        band[y0:y1 + 1] = True
        allow = dilate(gm, ROBE_DILATE)
        s = guide_staff(fr, org)
        if s is not None:
            u, v = line_frame(m.shape, s['B'], s['d'])
            allow |= (np.abs(v) <= 10) & (u >= -15) & (u <= s['L'] + 15)
        if ft is not None:
            u, v = line_frame(m.shape, ft['C'], ft['d'])
            allow |= (np.abs(v) <= 10) & (u >= ft['butt_u'] - 10) & (u <= ft['tip_u'] + 10)
        out = m & band & ~allow
        n = int(out.sum())
        hipx = J['hip'][0] - org
        front = int(out[:, int(hipx):].sum())
        exc = 0
        for y in np.flatnonzero(out.any(1)):
            gx = np.flatnonzero(gm[y])
            xs = np.flatnonzero(out[y])
            if gx.size:
                exc = max(exc, int(np.min(np.abs(xs[:, None] - gx[None, :]), 1).max()))
        lv = 'WARN' if n > ROBE_WARN else 'ok'
        if lv == 'WARN':
            warn.append(f'{fr["frame"]} {n} px (앞 {front} / 뒤 {n - front}, 최대 {exc} px 밖)')
        rows.append(f'  {fr["frame"]:>4}  y {y0}..{y1}  로브 밖 {n:5d} px (앞 {front} / 뒤 {n - front})  가이드 윤곽에서 최대 {exc:3d} px  {lv}')
    head = (f'로브 밖 다리 (ROBE, 대략 검사): 높은 무릎 -{ROBE_KNEE} px ~ 가이드 자락 끝 줄에서 가이드 그림을 {ROBE_DILATE} px 넓힌 '
            f'윤곽 밖에 칠한 픽셀(지팡이 제외) - WARN > {ROBE_WARN} px. 한계: 다리를 따로 가려낼 수 없어 로브를 가이드와 다르게(넓게) '
            '그린 것도 세고, 가이드 윤곽 안이나 로브 위에 그린 다리는 못 잡는다 - WARN 칸은 눈으로 확인')
    fnd = [('WARN', head + ' - ' + ', '.join(warn))] if warn else [('OK', head)]
    return fnd, ['로브 밖 (칸, 검사 줄, 밖 픽셀, 가이드 윤곽에서 거리):'] + rows


# ---------------------------------------------------------------- all

def check(pose, strips, guide_strips=None):
    """-> (findings [(OK|WARN|FAIL, message)], table lines). pose: the request pose.json (dict); strips: [run_a, run_b];
    guide_strips: the plain guide strips (ROBE)"""
    frames = pose.get('frames') or []
    if not frames or not any(fr.get('joints') for fr in frames):
        return [('OK', '칸별 pose 검사: pose.json 에 칸별 관절이 없어 건너뜀')], []
    try:
        cells = load_cells(strips, pose)
    except ValueError as e:
        return [('FAIL', f'칸별 pose 검사: {e}')], []
    scale = float(pose.get('scale') or 0.1654)
    g = 1.0 / scale
    fnd, table = foot_checks(pose, cells, g)
    gcells = None
    if guide_strips:
        try:
            gcells = load_cells(guide_strips, pose)
        except (OSError, ValueError):
            gcells = None
    f2, t2, fits = staff_checks(pose, cells, g, gcells)
    fnd += f2
    table += t2
    f3, t3 = robe_checks(pose, cells, gcells, fits, g)
    return fnd + f3, table + t3


def main(argv=None):
    argv = argv if argv is not None else sys.argv[1:]
    if len(argv) != 3:
        print(__doc__)
        return 2
    with open(argv[0], encoding='utf-8') as f:
        pose = json.load(f)
    fnd, table = check(pose, argv[1:], guide_plain(argv[0]))
    for ln in table:
        print(ln)
    for lv, msg in fnd:
        print(f'[{lv}] {msg}')
    worst = 'FAIL' if any(lv == 'FAIL' for lv, _ in fnd) else ('WARN' if any(lv == 'WARN' for lv, _ in fnd) else 'PASS')
    print(f'RESULT: {worst}')
    return 1 if worst == 'FAIL' else 0


if __name__ == '__main__':
    sys.exit(main())
