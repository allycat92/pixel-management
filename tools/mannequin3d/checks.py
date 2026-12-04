"""Automatic checks for the 3D mannequin guides. Every check returns (level, message) with level 'OK', 'WARN' or 'FAIL';
build.py writes them to build_log.txt and exits non-zero when any check FAILs (the guides are still written, so the
failure can be looked at).

Run (gait) checks - gait_checks():
  floor       no pixel below the floor row 870; the stance sole's lowest pixel ON 870 in every stance frame        FAIL
  flight      light run flight frames clear the floor by >= min_flight_px (18)                                     FAIL
  planted     each planted toe retreats step/4 (+-1 px) a cell on screen (js/battle.js runCells cadence)            FAIL
  ik          every stance foot reached (no straightened leg short of its target)                                  FAIL
  knee        stance knee flex >= 10 deg (a locked straight knee reads as a stilt; too long a stride)              FAIL
  mirror      knee flex of the near leg at frame f == far leg at f+4 (+-3 deg); hip height +-1 px                   FAIL
  band        everything incl. props inside the slot band x 32..351                                                FAIL
  margin      every frame keeps >= 8 px (BAND_MARGIN) to that band, props included - room for the painted cloth, hair
              and the real weapon shape (review 2026-11-28); fix it by carry angles / positions, never by shrinking   WARN
  feet        each foot keeps >= 75% of its own area clear of the other leg (no two-feet blob); a foot lifted >= 8 px
              while passing a planted one >= 45% (it may go behind the planted ankle, as in the 2D bases)        FAIL
  knees       the far knee is visible or >= 14 px from the near knee on screen                                     WARN
  upper body  each hand travels >= 12 px (relative to the hip) over the cycle - no frozen cut-out torso             FAIL
  props       a mace / weapon head is >= its radius + 8 px from the other hand (not sitting on the shield hand)     FAIL
  weapon      hand range (owner 2026-11-28): every held weapon's GRIP AXIS angle to its forearm (a reverse grip: the thumb
              side of the fist, the blade flipped) inside the character's
              weapon_limit [0, 120] deg (0 = straight along the forearm, + = upward) in EVERY frame - a frame that
              needed rig.py's clamp FAILs (no blade bent down past the arm line, dangling)                        FAIL
  2nd hand    (two-handed) the second fist ON the drawn butt -> tip line: <= FIST2_LINE_TOL (1.5) px off it in every
              frame (review 2026-11-28: a table 6 px off the line made the painter bend the spear at the second hand)  FAIL
              - its wrist is part of 'weapon' (every hand on the weapon inside weapon_limit, measured in its own
              forearm's bending plane)
  elbow       every arm, every frame: elbow flexion <= ELBOW_FLEX_MAX (145 deg), i.e. the 3D forearm-to-upper-arm angle
              >= 35 deg - no forearm folded flat onto the upper arm (review 2026-11-28); the on-screen angle is
              reported (a foreshortened arm can look tighter)                                                    FAIL
  blade/head  (sword carriers) blade-over-head pixels, reported only (owner 11-28: overlaps are fine; the z-buffer
              draws the nearer part over the farther one)                                                        INFO
  blade/face  every held weapon line (sword, dagger, mace, staff, spear; butt -> tip on screen) that spans the NOSE row:
              d = its x at that row - the nose x. |d| < FACE_FAIL (8) px in any frame FAILs, < FACE_WARN (25) WARNs
              (diagnosis 2026-11-28: Grom's greatsword ran through the mannequin's nose, -5..+6 px, in all 8 frames and the
              painter squeezed the face 20-35% narrower to fit it between the mane and the blade; accepted guides keep
              36..86 px or put the blade behind the head). A bow is left out: its butt -> tip is the string, which may
              cross the face, the stave stands a brace in front of it                                              FAIL
  face order  (owner 2026-11-30) a prop in the NEAR (viewer-side) hand that overlaps the head / face on screen is in
              front of it in 3D AND the composite shows the prop there (render.py draws a prop nearer than the body
              SOLID) - any overlapping pixel that shows the face (drawn over the prop, or seen through a see-through
              prop) FAILs; close is fine (then the blade/face WARN band is an OK)                                  FAIL
  robe        hem bottom 38-52 px above the floor (robe_base); hem width change <= 15% between frames; the robe is
              widest within 14 px of its hem (cloth flares to the hem, no gourd); each hem edge's lagged CLOTH path
              (pose.json hem front / back x minus the legs' push) follows one smooth path: <= HEM_REVERSALS (2)
              direction reversals a cycle between moves >= HEM_MOVE_PX (2 px) (review 2026-11-28: the back edge rode
              the 15 px clamp, 4 reversals); the legs' push on each hem edge (hem push_front / push_back px) changes
              <= HEM_PUSH_STEP (15 px an 8-cell frame) a cell - cloth gives way and settles, no jump               FAIL
  legs/robe   (owner 2026-11-30) no thigh / shin pixel outside the robe silhouette above its hem (feet below the hem
              may show; the feet themselves: the robe rule of retarget.py) - the robe proxy wraps the legs
              (rig.wrap_rings). carry `robe_split` (an explicit per-character split-robe exception) -> WARN       FAIL
Action checks - action_checks():
  weapon      hand range as above, every action frame (READY and in-betweens included)                            FAIL
  blade/face  as above, every action frame                                                                         FAIL
  face order  as above (near-hand prop in front of the face), every action frame                                    FAIL
  blade/head, blade/trunk  overlap pixels, reported only (owner 11-28: overlaps fine, depth order decides)        INFO
  blade dir   screen direction of the blade, reported only (owner 11-28: up or down does not matter as long as
              the wrist range relative to the forearm holds - that is the 'weapon' check)                          INFO
  (props below the floor line are touched up when drawn - owner 11-28; body/feet floor rules stay FAIL)
  band, floor, ik as above (each frame placed by its own feet centre, the sheets' pose_feet_x rule)               FAIL
"""
import math

import numpy as np

from render import rasterize, FLOOR, HIP_X, SLOT_W

BAND = (32, SLOT_W - 1 - 32)
BAND_MARGIN = 8
FAIL, WARN, OK = 'FAIL', 'WARN', 'OK'
FEET_VIS, FEET_VIS_PASSING, FEET_LIFT = 0.75, 0.45, 8


def extent_x(img, bg=(255, 0, 255)):
    a = np.asarray(img.convert('RGB')).astype(int)
    nz = np.flatnonzero((np.abs(a - np.array(bg)).sum(-1) > 0).any(0))
    return int(nz.min()), int(nz.max())


def part_mask(body, cam, parts, ghosts=False):
    """screen mask of the named parts alone (no occlusion by the rest)"""
    prims = [p for p in (body.ghosts if ghosts else body.prims) if p['part'] in parts]
    if not prims:
        return np.zeros((cam.size[1], cam.size[0]), bool)
    buf, _, _ = rasterize(prims, cam, *cam.size)
    return buf.depth > -np.inf


def visible_fraction(body, cam, parts, blockers=None):
    """share of the parts' own screen area that is not hidden in the rendered frame (body.render_info) - by anything,
    or only by the `blockers` parts when given (e.g. the other leg: two feet merging)"""
    own = part_mask(body, cam, parts)
    if not own.any():
        return 1.0
    info = body.render_info
    names = np.array(info['parts'], dtype=object)
    hit = np.zeros_like(own)
    sel = info['buf'].part >= 0
    if blockers is None:
        hit[sel] = ~np.isin(names[info['buf'].part[sel]], list(parts))
    else:
        hit[sel] = np.isin(names[info['buf'].part[sel]], list(blockers))
    return float((own & ~hit).sum() / own.sum())


LEG = ('foot', 'instep', 'ankle', 'shin', 'thigh')


def weapon_checks(label, names, bodies):
    """hand range of motion: FAIL when any frame's requested weapon direction was outside [min, max] of its forearm
    (rig.py clamped it); reports the measured angle per frame and the range"""
    rows = [(n, w) for n, b in zip(names, bodies) for w in b.weapons]
    if not rows:
        return []
    lim = rows[0][1]['limit']
    first = [(n, w) for n, w in rows if w.get('role') != 'second']
    second = [(n, w) for n, w in rows if w.get('role') == 'second']
    bad = [f"{n} {w['kind']} {w['raw_deg']:.1f}" for n, w in first if w['clamped']]
    raws = [w['raw_deg'] for _, w in first]
    rv = [w['blade_deg'] for _, w in first if w.get('grip') == 'reverse' and 'blade_deg' in w]
    out = [(FAIL if bad else OK,
            f"{label}weapon angle to the forearm (deg, 0 = straight, + = up; range {lim[0]:g}..{lim[1]:g}) per frame "
            + ' '.join(f"{n}:{w['raw_deg']:.0f}" for n, w in first) + f"  -> {min(raws):.1f}..{max(raws):.1f}"
            + (f"  OUTSIDE (clamped by the rig): {bad}" if bad else '')
            + (f"  [REVERSE grip: measured on the grip axis (thumb side of the fist); the blade is flipped 180 deg -> "
               f"{min(rv):.0f}..{max(rv):.0f} deg from the forearm]" if rv else ''))]
    if second:
        r2 = [w['raw_deg'] for _, w in second]
        bad2 = [f"{n} {w['raw_deg']:.1f}" for n, w in second if w.get('outside')]
        out.append((FAIL if bad2 else OK,
                    f"{label}SECOND hand ({second[0][1]['hand']}) wrist: weapon vs its own forearm (deg, range "
                    f"{lim[0]:g}..{lim[1]:g}) per frame " + ' '.join(f"{n}:{w['raw_deg']:.0f}" for n, w in second)
                    + f"  -> {min(r2):.1f}..{max(r2):.1f}" + (f"  OUTSIDE: {bad2}" if bad2 else '')
                    + ' (owner: the wrist rule holds for every hand on the weapon)'))
    return out


FIST2_LINE_TOL = 1.5        # px: the second fist of a two-handed grip on the drawn weapon line
ELBOW_FLEX_MAX = 145.0      # deg of elbow flexion (forearm-to-upper-arm angle >= 35)
HEM_REVERSALS = 2           # direction reversals of a hem edge per cycle ...
HEM_MOVE_PX = 2.0           # ... counted between moves of at least this many px
HEM_PUSH_STEP = 15.0        # px an 8-cell frame: the legs' push on a hem edge changes at most this much (motions max_edge_px)


def path_reversals(xs, small):
    """direction reversals of a periodic 1-D path, counted between successive moves >= small (smaller moves skipped)"""
    n = len(xs)
    mv = [xs[(i + 1) % n] - xs[i] for i in range(n)]
    sig = [1 if m > 0 else -1 for m in mv if abs(m) >= small]
    if len(sig) < 2:
        return 0
    return sum(1 for i in range(len(sig)) if sig[i] != sig[i - 1])


def elbow_checks(recs, bodies, cam):
    """every arm, every frame: 3D elbow flexion (180 - the angle between upper arm and forearm) <= ELBOW_FLEX_MAX; the
    on-screen angle is reported"""
    worst, bad, scr_min = {}, [], {}
    for r, b in zip(recs, bodies):
        J = b.joints
        for sd in 'NF':
            u, f = J['S' + sd] - J['elb' + sd], J['wri' + sd] - J['elb' + sd]
            inner = math.degrees(math.acos(max(-1.0, min(1.0, float(u @ f / (np.linalg.norm(u) * np.linalg.norm(f)))))))
            flex = 180.0 - inner
            worst[sd] = max(worst.get(sd, -1e9), flex)
            if flex > ELBOW_FLEX_MAX + 1e-6:
                bad.append(f"{r['frame']} {'near' if sd == 'N' else 'far'} {flex:.0f}")
            p = {k: np.asarray(r['joints'][k + sd], float) for k in ('S', 'elb', 'wri')}
            a, c = p['S'] - p['elb'], p['wri'] - p['elb']
            if np.hypot(*a) > 1e-6 and np.hypot(*c) > 1e-6:
                ang = math.degrees(math.acos(max(-1.0, min(1.0, float(a @ c / (np.hypot(*a) * np.hypot(*c)))))))
                scr_min[sd] = min(scr_min.get(sd, 1e9), ang)
    return [(FAIL if bad else OK,
             f"elbow flexion (3D, <= {ELBOW_FLEX_MAX:g} deg = forearm-upper arm >= {180 - ELBOW_FLEX_MAX:g}): max near "
             f"{worst['N']:.0f}, far {worst['F']:.0f}; on screen the tightest elbow angle near {scr_min.get('N', 0):.0f}, far "
             f"{scr_min.get('F', 0):.0f} deg" + (f"  OVER THE LIMIT: {bad}" if bad else ''))]


def second_hand_checks(recs):
    """two-handed: the second fist on the drawn weapon line (pose.json weapon_px fist2_off_line_px)"""
    W = [(r['frame'], r.get('weapon_px')) for r in recs]
    offs = [(f, w['fist2_off_line_px']) for f, w in W if w and w.get('fist2_off_line_px') is not None]
    if not offs:
        return []
    bad = [f'{f} {o:+.1f}' for f, o in offs if abs(o) > FIST2_LINE_TOL]
    return [(FAIL if bad else OK, f"second fist on the weapon line (<= {FIST2_LINE_TOL:g} px; a painter following the table "
             f"must not bend the shaft): off by " + ' '.join(f'{f}:{o:+.1f}' for f, o in offs)
             + (f"  OFF THE LINE: {bad}" if bad else ''))]


# weapon stability (owner verdict 2026-11-28: bent spear, wobbling greatsword / mace): every held weapon is ONE rigid object
W_LEN_TOL = 0.02            # on-screen butt -> tip length within +-2% over the cycle
W_STEP = {1: 3.5, 2: 1.5}   # deg between neighbouring frames: one-handed (arm sway) / two-handed (chest-locked)
W_RANGE = {1: 8.5, 2: 4.0}  # deg over the cycle (one-handed: +-4 deg sway, seen at the 3/4 camera)
W_TIP_STEP = 0.08           # tip move per frame <= 0.08 x the weapon length, relative to the chest (two-handed) or
                            # to its fist (one-handed: the weapon's own turn, the arm's swing excluded)
W_REVERSALS = 2             # tip path direction reversals (turn > 120 deg between moves >= max(2 px, 1% length)) per cycle
W_GRIP_TOL = 3.0            # two-handed: the grip stays within +-3 px of its chest-fixed place; strip a vs b <= 3 px / 1 deg
W_IDLE_WARN = 15.0          # |run carry angle - idle angle| above this: WARN, and the README must say it


def _wrapd(a):
    return (a + 180.0) % 360.0 - 180.0


SWING_STEP_MAX = 1.5        # each swing-foot step <= 1.5 x the accepted 2D base's step (x the sheet's stride factor)
REACH_SOLE_MIN = 4          # the reach frame's swing sole >= 4 px up (not a second contact frame)
TOE_OFF_SOLE_MAX = 10       # the first swing frame lifts the foot <= 10 px (x the leg factor): no snap up
REACH_AHEAD_MIN = 15        # the reach frame's swing ankle >= 15 px ahead of the hip column (x the stride factor)
REAR_FLEX_MAX = 30.0        # the trailing leg at double support: knee flex <= 30 deg ...
REAR_THIGH_MAX = -12.0      # ... and its thigh >= 12 deg behind vertical on screen (2D bases: -16..-28)


def foot_paths(spec, recs, slot_rel=True):
    """per leg, the swing cycle of a no-flight gait (heavy / robe): [(frame, ankle x, sole px up, knee x, thigh deg)] from
    the trailing contact through lift, passing and reach to the next contact (hip-relative screen px)"""
    out = {}
    for s, start in (('N', 4), ('F', 0)):
        seq = []
        for k in range(5):
            r = recs[(start + k) % 8]
            J = r['joints']
            org = (r['slot'] - 1) * 384 if spec['gait'] == 'run' else 0
            hx = J['hip'][0] - org
            H, K, A = J['H' + s], J['knee' + s], J['ank' + s]
            seq.append((r['frame'], round(A[0] - org - hx, 1), FLOOR - r['sole_px'][s], round(K[0] - org - hx, 1),
                        round(math.degrees(math.atan2(K[0] - H[0], K[1] - H[1])), 1), r['knee_flex_deg'][s]))
        out[s] = seq
    return out


def foot_path_checks(spec, recs):
    """owner verdict 2026-11-28 (the back foot snapped, only the foot trailed back): the swing foot of heavy / robe moves
    forward every frame in the accepted 2D bases' rhythm, the reach frame is a reach (ahead of the hip, off the floor), the
    toe-off does not snap up, and the trailing leg at double support is a straight-ish leg angled back"""
    if 'swing_target' not in spec:
        return []
    k = spec['stride_k']
    kh = spec.get('leg_k', 1.0)
    ref = spec['swing_ref']
    out = []
    for s, seq in foot_paths(spec, recs).items():
        leg = 'near' if s == 'N' else 'far'
        xs = [a for _, a, _, _, _, _ in seq]
        steps = [round(xs[i + 1] - xs[i], 1) for i in range(4)]
        lim = [round(SWING_STEP_MAX * r * k, 1) for r in ref]
        bad = [i for i in range(4) if steps[i] <= 0 or steps[i] > lim[i]]
        out.append((FAIL if bad else OK, f'{leg} swing foot: ankle x {" -> ".join(f"{f} {a:+.0f}" for f, a, *_ in seq)} = steps '
                    f'{steps} px (each > 0 and <= 1.5 x the 2D base {lim}; 2D {[round(r * k, 1) for r in ref]})'))
        kx = [kx_ for _, _, _, kx_, _, _ in seq[1:4]]
        over = any(kx[i + 1] < kx[i] - 2.0 for i in range(2))
        out.append((FAIL if over else OK, f'{leg} swing knee x (lift / passing / reach) {kx} - moves forward, no overshoot'))
        lift, reach = seq[1], seq[3]
        okr = reach[2] >= REACH_SOLE_MIN and reach[1] >= REACH_AHEAD_MIN * k
        out.append((OK if okr else FAIL, f'{leg} REACH {reach[0]}: swing ankle {reach[1]:+.0f} px ahead of the hip '
                    f'(>= {REACH_AHEAD_MIN * k:.0f}), sole {reach[2]} px up (>= {REACH_SOLE_MIN}) - not a second contact'))
        okt = lift[2] <= TOE_OFF_SOLE_MAX * kh
        out.append((OK if okt else FAIL, f'{leg} toe-off {lift[0]}: sole {lift[2]} px up (<= {TOE_OFF_SOLE_MAX * kh:.0f}) - '
                    'no snap up'))
        rear = seq[0]
        okc = rear[5] <= REAR_FLEX_MAX and rear[4] <= REAR_THIGH_MAX
        out.append((OK if okc else FAIL, f'{leg} trailing leg at contact {rear[0]}: knee flex {rear[5]} (<= {REAR_FLEX_MAX:g}), '
                    f'thigh {rear[4]:+.0f} deg (<= {REAR_THIGH_MAX:g}: angled back, not a vertical thigh with the foot '
                    'dragged behind)'))
    return out


def weapon_stability(recs, carry=None):
    """the weapon rules on pose.json `weapon_px` (build.weapon_px) -> [(level, message)]"""
    W = [r.get('weapon_px') for r in recs]
    if not all(W):
        return []
    n = len(W)
    hands = 2 if W[0].get('two_hand') else 1
    rel = lambda w, k: np.array(w[k]) - np.array(w['chest'])
    out = []
    L = np.array([w['length_px'] for w in W])
    dl = (L.max() - L.min()) / L.mean()
    out.append((FAIL if dl > 2 * W_LEN_TOL else OK,
                f"weapon rigid: butt->tip {L.min():.1f}..{L.max():.1f} px on screen (spread {dl * 100:.1f}% of the mean, <= +-{W_LEN_TOL * 100:.0f}%), "
                f"fist->tip {min(w['fist_tip_px'] for w in W):.0f}..{max(w['fist_tip_px'] for w in W):.0f}, one straight "
                f"{W[0]['kind']} (a rigid capsule: never bent, shortened or stretched)"))
    A = np.array([w['angle_deg'] for w in W])
    wp = next((p for p in (carry or {}).get('props', []) if p.get('kind') == W[0]['kind']), {})
    # a weapon set in the HAND frame (no abs_angle: e.g. a reverse-gripped dagger lying along the forearm) is part of the
    # forearm - it turns with the arm pump; it must hold its angle TO THE FOREARM instead
    in_hand = bool(wp) and wp.get('abs_angle') is None and not wp.get('between')
    if in_hand:
        F = np.array([w0['raw_deg'] for r in recs for w0 in (r.get('weapon_angle') or [])[:1]])
        steps = [abs(_wrapd(F[(i + 1) % n] - F[i])) for i in range(n)]
        rng = float(max(abs(_wrapd(a - b)) for a in F for b in F))
        ok = max(steps) <= W_STEP[1] + 1e-6 and rng <= W_RANGE[1] + 1e-6
        out.append((OK if ok else FAIL, f"weapon held in the hand frame (it rides the forearm): angle TO THE FOREARM per frame "
                    + ' '.join(f"{r['frame']}:{a:.1f}" for r, a in zip(recs, F))
                    + f"  max step {max(steps):.2f} deg (<= {W_STEP[1]}), range {rng:.2f} (<= {W_RANGE[1]}); on screen "
                    f"{' '.join(f'{a:.0f}' for a in A)} with the arm"))
    else:
        steps = [abs(_wrapd(A[(i + 1) % n] - A[i])) for i in range(n)]
        rng = float(max(abs(_wrapd(a - b)) for a in A for b in A))
        ok = max(steps) <= W_STEP[hands] + 1e-6 and rng <= W_RANGE[hands] + 1e-6
        out.append((OK if ok else FAIL,
                    f"weapon angle ({'two-handed, chest-locked' if hands == 2 else 'one-handed'}): "
                    + ' '.join(f"{r['frame']}:{a:.1f}" for r, a in zip(recs, A))
                    + f"  max step {max(steps):.2f} deg (<= {W_STEP[hands]}), range {rng:.2f} deg (<= {W_RANGE[hands]})"))
    T = [rel(w, 'tip') if hands == 2 else np.array(w['tip']) - np.array(w['fist']) for w in W]
    mv = [float(np.hypot(*(T[(i + 1) % n] - T[i]))) for i in range(n)]
    rev = 0
    small = max(2.0, 0.01 * L.mean())
    for i in range(n):
        a, b = T[i] - T[i - 1], T[(i + 1) % n] - T[i]
        if np.hypot(*a) >= small and np.hypot(*b) >= small:
            c = float(a @ b / (np.hypot(*a) * np.hypot(*b)))
            if c < math.cos(math.radians(120)):
                rev += 1
    lim = W_TIP_STEP * L.mean()
    if in_hand:
        out.append((OK, f'weapon tip path: rides the forearm (hand-frame weapon) - moves {" ".join(f"{m:.0f}" for m in mv)} px '
                        'with the arm pump (checked as the angle to the forearm above)'))
    else:
        out.append((OK if max(mv) <= lim and rev <= W_REVERSALS else FAIL,
                    f'weapon tip path (relative to {"the chest" if hands == 2 else "its fist"}): moves '
                    f'{" ".join(f"{m:.0f}" for m in mv)} px (<= {lim:.0f}), {rev} reversals (<= {W_REVERSALS}) - one smooth '
                    'path, no back-and-forth'))
    if hands == 2:
        G = np.array([rel(w, 'fist') for w in W])
        dev = float(np.max(np.hypot(*(G - G.mean(0)).T)))
        ab = []
        if n % 2 == 0:
            for i in range(n // 2):
                j = i + n // 2
                ab.append(max(abs(_wrapd(A[i] - A[j])),
                              *(float(np.hypot(*(rel(W[i], k) - rel(W[j], k))))
                                for k in ('fist', 'tip'))))
        al = [w.get('fist2_along_px') for w in W if w.get('fist2_along_px') is not None]
        spread = (max(al) - min(al)) if al else 0.0
        okg = (dev <= W_GRIP_TOL + 1e-6 and (not ab or max(ab) <= W_GRIP_TOL + 1e-6)
               and spread <= 2 * W_GRIP_TOL + 1e-6)
        out.append((OK if okg else FAIL, f'two-handed grip fixed to the chest: deviation {dev:.1f} px (<= {W_GRIP_TOL:g}); '
                    f'strip a vs b at the same leg phase (deg / px) {" ".join(f"{v:.1f}" for v in ab)} (<= {W_GRIP_TOL:g}); '
                    f'fist-to-fist on screen {min(al or [0]):.0f}..{max(al or [0]):.0f} px (spread <= {2 * W_GRIP_TOL:g}: both '
                    'fists keep their places on the grip)'))
    idle = wp.get('idle_deg')
    run = run_angle(W)
    if idle is None:
        out.append((WARN, f'weapon idle angle not measured (carry3d props[].idle_deg) - the run carry ({run:.0f} deg) cannot '
                          'be compared with the idle drawing'))
    else:
        d = _wrapd(run - float(idle))
        out.append((WARN if abs(d) > W_IDLE_WARN else OK,
                    f'weapon run angle {run:.0f} vs idle {float(idle):.0f} deg ({d:+.0f}; > {W_IDLE_WARN:g} -> WARN, the README '
                    'states the change)'))
    return out


FACE_FAIL = 8.0            # px: a held weapon line this close to the nose (at the nose row) runs through the face
FACE_WARN = 25.0           # px: closer than this leaves the painter too little room for the idle's face
FACE_KINDS = ('sword', 'dagger', 'mace', 'staff', 'spear')     # not 'bow': its butt -> tip is the string


def face_gap(butt, tip, nose):
    """signed x distance (screen px, + = the weapon ahead of the face) of the butt -> tip line from the nose at the nose
    row, or None when the line does not span that row"""
    (bx, by), (tx, ty), (nx, ny) = butt, tip, nose
    if not (min(by, ty) <= ny <= max(by, ty)) or abs(ty - by) < 1e-6:
        return None
    return float(bx + (tx - bx) * (ny - by) / (ty - by) - nx)


def face_check(label, names, gaps, kind, in_front=False):
    """(level, message) of the blade/face clearance from per-frame gaps (None = the line misses the nose row).
    in_front: the weapon is in the near hand and drawn over the face wherever they overlap (prop_face_check OK) - then
    'close' is no longer a WARN (owner 2026-11-30: staff close to the face is fine; FAIL < FACE_FAIL stays)"""
    hit = [(n, d) for n, d in zip(names, gaps) if d is not None]
    txt = ' '.join(f'{n}:{"-" if d is None else f"{d:+.0f}"}' for n, d in zip(names, gaps))
    if not hit:
        return (OK, f'{label}{kind} vs face: the weapon line never crosses the nose row (per frame {txt})')
    worst = min(abs(d) for _, d in hit)
    lv = FAIL if worst < FACE_FAIL else (WARN if worst < FACE_WARN else OK)
    bad = [f'{n} {d:+.0f}' for n, d in hit if abs(d) < (FACE_FAIL if lv == FAIL else FACE_WARN)]
    close_ok = lv == WARN and in_front
    return (OK if close_ok else lv,
            f'{label}{kind} vs face: weapon x - nose x at the nose row (px, + = ahead of the face) per frame {txt}; '
            f'closest {worst:.0f} (FAIL < {FACE_FAIL:g}, WARN < {FACE_WARN:g}: the painter needs room for the idle\'s face '
            'beside the weapon)' + (f'  {"CLOSE" if close_ok else "TOO CLOSE"}: {bad}' if bad else '')
            + (' - close is fine: the near-hand weapon is drawn IN FRONT of the face where they overlap (owner 2026-11-30)'
               if close_ok else ''))


def face_checks_gait(recs, in_front=False):
    """blade/face clearance of a run from pose.json records (weapon_px butt / tip and the nose joint, both strip px)"""
    W = [r.get('weapon_px') for r in recs]
    if not all(W) or W[0]['kind'] not in FACE_KINDS:
        return []
    gaps = [face_gap(w['butt'], w['tip'], r['joints']['nose']) for w, r in zip(W, recs)]
    return [face_check('', [r['frame'] for r in recs], gaps, W[0]['kind'], in_front and W[0].get('hand') == 'N')]


def run_angle(W):
    """circular mean of the on-screen weapon angle (butt -> tip, deg from forward, + = up) over the frames"""
    a = np.radians([w['angle_deg'] for w in W])
    return float(math.degrees(math.atan2(np.sin(a).mean(), np.cos(a).mean())))


def planted_runs(recs, leg):
    """the cyclic runs of consecutive cells in which `leg` ('N' / 'F') is down -> [[cell index, ...], ...]"""
    n = len(recs)
    down = [any(s[0].upper() == leg for s in r['feet_down']) for r in recs]
    if all(down):
        return [list(range(n))]
    starts = [i for i in range(n) if down[i] and not down[i - 1]]
    runs = []
    for s0 in starts:
        run, i = [], s0
        while down[i % n] and len(run) < n:
            run.append(i % n)
            i += 1
        runs.append(run)
    return runs


SWING_BACK_TOL = 1.0        # px: an n-cell swing foot never moves backward over the ground by more than this a cell


def swing_path_checks(spec, recs):
    """n-cell runs (retarget.py, 16 cells): per leg and swing window (lift-off .. touchdown) the swing foot moves FORWARD
    over the ground every cell (its toe x step + the body's travel step/(n/2) a cell), the first swing cell does not
    snap up, and the last one is still in the air (a reach, not a second contact)"""
    n = len(recs)
    per = spec['step_px'] / (n / 2)
    kh = spec.get('leg_k', 1.0)
    org = lambda r: ((r['slot'] - 1) * SLOT_W if spec['gait'] == 'run' else 0) + HIP_X
    out = []
    for leg in 'NF':
        name = 'near' if leg == 'N' else 'far'
        sw = [i for i in range(n) if not any(s[0].upper() == leg for s in recs[i]['feet_down'])]
        if not sw or len(sw) == n:
            continue
        for s0 in [i for i in sw if (i - 1) % n not in sw]:
            seq, i = [], s0
            while i % n in sw and len(seq) < n:
                seq.append(i % n)
                i += 1
            cells = [(seq[0] - 1) % n] + seq + [(seq[-1] + 1) % n]
            xs = [recs[k]['joints']['toetip' + leg][0] - org(recs[k]) for k in cells]
            ground = [round(xs[k + 1] - xs[k] + per, 1) for k in range(len(xs) - 1)]
            back = [g for g in ground if g < -SWING_BACK_TOL]
            out.append((FAIL if back else OK, f"{name} swing foot {recs[seq[0]]['frame']}..{recs[seq[-1]]['frame']} over the "
                        f"ground per cell (toe step + body travel {per:.1f}): {ground} px - forward every cell (no step back "
                        f"> {SWING_BACK_TOL:g} px)"))
            first, last = recs[seq[0]], recs[seq[-1]]
            up_first, up_last = FLOOR - first['sole_px'][leg], FLOOR - last['sole_px'][leg]
            okt = up_first <= TOE_OFF_SOLE_MAX * kh
            out.append((OK if okt else FAIL, f"{name} toe-off {first['frame']}: sole {up_first} px up (<= "
                        f"{TOE_OFF_SOLE_MAX * kh:.0f}) - no snap up"))
            okr = up_last >= 1 or len(seq) == 1
            out.append((OK if okr else FAIL, f"{name} last swing cell {last['frame']}: sole {up_last} px up (>= 1) - still "
                        'in the air before the touchdown'))
    return out


def gait_checks(spec, recs, bodies, plains, cam, carry=None):
    out = []
    n = len(recs)            # 8 (class gaits) or 16 (retarget.py)
    half = n // 2
    step4 = spec['step_px'] / half
    tops = [r['top_px'] for r in recs]
    out.append((OK, f"head top y {min(tops)}..{max(tops)} (spread {max(tops) - min(tops)} px), hip height "
                    f"{min(r['hip_height_px'] for r in recs)}..{max(r['hip_height_px'] for r in recs)}, lean "
                    f"{min(r['lean_deg'] for r in recs)}..{max(r['lean_deg'] for r in recs)} deg"))
    # floor
    bad = [r['frame'] for r in recs if r['lowest_px'] > FLOOR or (r['feet_down'] and r['lowest_px'] != FLOOR)]
    out.append((FAIL if bad else OK, 'floor: lowest pixel per frame ' + ' '.join(f"{r['frame']}:{r['lowest_px']}" for r in recs)
                + (f'  (off the floor / below it: {bad})' if bad else '')))
    fl = [r for r in recs if r['phase'] == 'flight']
    if fl:
        need = spec.get('min_flight_px', 18)
        low = [r['frame'] for r in fl if FLOOR - r['lowest_px'] < need]
        out.append((FAIL if low else OK, f'flight clearance (>= {need} px): '
                    + ', '.join(f"{r['frame']} {FLOOR - r['lowest_px']} px" for r in fl)))
    # planted toes
    for start, leg in (((0, 'N'), (4, 'F')) if n == 8 else ()):
        xs = []
        for k in range(len(spec['stance'])):
            r = recs[(start + k) % 8]
            org = (r['slot'] - 1) * SLOT_W if spec['gait'] == 'run' else 0
            xs.append(round(r['joints']['toetip' + leg][0] - org - HIP_X, 1))
        ret = [round(xs[i] - xs[i + 1], 1) for i in range(len(xs) - 1)]
        okr = all(abs(v - step4) <= 1.0 for v in ret)
        out.append((OK if okr else FAIL, f"planted {'near' if leg == 'N' else 'far'} toe x {xs} -> retreat per cell {ret} "
                                         f"(target {step4:.1f} +-1)"))
    if n != 8:
        for leg in 'NF':
            for run in planted_runs(recs, leg):
                xs = [round(recs[i]['joints']['toetip' + leg][0] - ((recs[i]['slot'] - 1) * SLOT_W if spec['gait'] == 'run'
                                                                      else 0) - HIP_X, 1) for i in run]
                ret = [round(xs[i] - xs[i + 1], 1) for i in range(len(xs) - 1)]
                okr = all(abs(v - step4) <= 1.0 for v in ret)
                out.append((OK if okr else FAIL, f"planted {'near' if leg == 'N' else 'far'} toe x "
                            f"({recs[run[0]]['frame']}..{recs[run[-1]]['frame']}) {xs} -> retreat per cell {ret} "
                            f"(target {step4:.1f} +-1)"))
    bad = [r['frame'] for r in recs if not r['ik_reached']]
    out.append((FAIL if bad else OK, 'IK: every stance foot reached' if not bad else f'IK could not reach: {bad}'))
    out += foot_path_checks(spec, recs) if n == 8 else swing_path_checks(spec, recs)
    lowered = [(r['frame'], r['hip_lowered_px']) for r in recs if r.get('hip_lowered_px')]
    if lowered:
        out.append((WARN, 'hip lowered to reach the planted foot: ' + ', '.join(f'{f} {v} px' for f, v in lowered)))
    # stance knee
    kn = []
    for r in recs:
        for s in r['feet_down']:
            kn.append((r['frame'], s, r['knee_flex_deg'][s[0].upper()]))
    low = [f'{f} {s} {v}' for f, s, v in kn if v < 10.0]
    out.append((FAIL if low else OK, f'stance knee flex >= 10 deg: min {min(v for _, _, v in kn):.1f}'
                + (f'  too straight: {low}' if low else '')))
    # mirror halves
    dk = [abs(recs[f]['knee_flex_deg']['N'] - recs[(f + half) % n]['knee_flex_deg']['F']) for f in range(n)]
    dh = [abs(recs[f]['hip_height_px'] - recs[(f + half) % n]['hip_height_px']) for f in range(n)]
    okm = max(dk) <= 3.0 and max(dh) <= 1.0
    out.append((OK if okm else FAIL, f'mirror halves: knee flex near(f) vs far(f+{half}) max diff {max(dk):.1f} deg (<= 3), '
                                     f'hip height max diff {max(dh):.1f} px (<= 1)'))
    # band
    ext = [extent_x(im) for im in plains]
    okb = all(a >= BAND[0] and b <= BAND[1] for a, b in ext)
    out.append((OK if okb else FAIL, f'x extent incl. props per frame (slot band {BAND[0]}..{BAND[1]}): '
                + ' '.join(f'{a}-{b}' for a, b in ext)))
    mg = min(min(a - BAND[0], BAND[1] - b) for a, b in ext)
    out.append((OK if mg >= BAND_MARGIN else WARN, f'band margin (>= {BAND_MARGIN} px to x {BAND[0]}..{BAND[1]}, props included): '
                f'min {mg} px'))
    # feet / knees
    fv, low = [], []
    for r, b in zip(recs, bodies):
        cam.fit(b)
        vis = {'N': visible_fraction(b, cam, {'footN', 'instepN', 'ankleN'}, {p + 'F' for p in LEG}),
               'F': visible_fraction(b, cam, {'footF', 'instepF', 'ankleF'}, {p + 'N' for p in LEG})}
        fv.append((r['frame'], vis['N'], vis['F']))
        for s in 'NF':
            o = 'F' if s == 'N' else 'N'
            # passing frame (one foot lifted >= 8 px past a planted one): the feet may overlap as in the accepted 2D bases
            # (swing ankle -4 beside the stance ankle -25); the height difference keeps them two feet - depth order decides
            # (owner 11-28). Otherwise two feet merging into one blob FAIL.
            passing = ((FLOOR - r['sole_px'][s] >= FEET_LIFT and r['sole_px'][o] == FLOOR)
                       or (FLOOR - r['sole_px'][o] >= FEET_LIFT and r['sole_px'][s] == FLOOR))
            need = FEET_VIS_PASSING if passing else FEET_VIS
            if vis[s] < need:
                low.append(f'{r["frame"]} {"near" if s == "N" else "far"} {vis[s]:.2f} (< {need})')
    out.append((FAIL if low else OK, f'feet not covered by the other leg (>= {FEET_VIS}; a foot lifted >= {FEET_LIFT} px past '
                f'a planted one >= {FEET_VIS_PASSING}): '
                + ' '.join(f'{f}:{n:.2f}/{fa:.2f}' for f, n, fa in fv) + (f'  merged: {low}' if low else '')))
    kw = []
    for r, b in zip(recs, bodies):
        jN, jF = r['joints']['kneeN'], r['joints']['kneeF']
        sep = math.hypot(jN[0] - jF[0], jN[1] - jF[1])
        cam.fit(b)
        if sep < 14 and visible_fraction(b, cam, {'shinF'}) < 0.25:
            kw.append(f"{r['frame']} {sep:.0f} px")
    out.append((WARN if kw else OK, 'far knee readable (visible or >= 14 px from the near knee)' + (f': hidden {kw}' if kw else '')))
    # upper body motion
    trav = {}
    for s in 'NF':
        pts = np.array([[r['joints']['hand' + s][0] - r['joints']['hip'][0], r['joints']['hand' + s][1] - r['joints']['hip'][1]]
                        for r in recs])
        trav[s] = float(max(np.hypot(*(pts[i] - pts[j])) for i in range(n) for j in range(n)))
    locked = bool((carry or {}).get('two_hand'))
    lowh = [s for s in 'NF' if trav[s] < 12.0]
    if locked:      # both fists on a chest-locked weapon: they ride the trunk (bob, lean, twist) by design
        out.append((OK, f"hand travel over the cycle: near {trav['N']:.0f}, far {trav['F']:.0f} px (both fists on the "
                        "chest-locked two-handed weapon - they ride the trunk; the >= 12 px rule is for free hands)"))
    else:
        out.append((FAIL if lowh else OK, f"hand travel over the cycle (>= 12 px): near {trav['N']:.0f}, far {trav['F']:.0f}"))
    # props: weapon head vs the other hand
    probs = []
    for r, b in zip(recs, bodies):
        J = b.joints
        for g in b.ghosts:
            if g['part'] == 'mace_head':
                other = 'F' if 'N' in b.grips else 'N'
                cam.fit(b)
                p1, _ = cam.to_screen(g['c'])
                p2, _ = cam.to_screen(J['hand' + other])
                d = float(np.hypot(*(p1 - p2)))
                if d < g['radii'][0] + 8:
                    probs.append(f"{r['frame']} {d:.0f} px")
    if any(g['part'] == 'mace_head' for g in bodies[0].ghosts):
        out.append((FAIL if probs else OK, 'mace head clear of the shield hand (>= head radius + 8 px)' + (f': {probs}' if probs else '')))
    # weapon hand range; weapon stability; a sword blade never over the head
    out += weapon_checks('', [r['frame'] for r in recs], bodies)
    out += second_hand_checks(recs)
    out += elbow_checks(recs, bodies, cam)
    out += weapon_stability(recs, carry)
    orders = []
    for b in bodies:
        cam.fit(b)
        orders.append(prop_face_order(b, cam))
    pf = prop_face_check('', [r['frame'] for r in recs], orders)
    out += face_checks_gait(recs, in_front=bool(pf) and pf[0][0] == OK)
    out += pf
    if any(g['part'] == 'blade' for g in bodies[0].ghosts):
        hd = []
        for b in bodies:
            cam.fit(b)
            hd.append(blade_overlap(b, cam, {'head', 'nose'}))
        out.append((OK, f'blade over the head (px) per frame {hd} (info: overlap allowed, depth order decides)'))
    # robe
    if any(g['part'] == 'robe' for g in bodies[0].ghosts):
        out += robe_checks(recs, bodies, cam)
        out += leg_robe_check([r['frame'] for r in recs], bodies, cam, bool((carry or {}).get('robe_split')))
    return out


def robe_checks(recs, bodies, cam):
    out = []
    hems, widths, widest = [], [], []
    for r, b in zip(recs, bodies):
        cam.fit(b)
        m = part_mask(b, cam, {'robe'}, ghosts=True)
        rows = np.flatnonzero(m.any(1))
        hem_row = int(rows.max())
        hems.append(FLOOR - hem_row)
        w = m.sum(1)
        widths.append(int(w[hem_row - 6:hem_row + 1].max()))
        widest.append(hem_row - int(np.argmax(w)))
    okh = all(38 <= h <= 52 for h in hems)
    out.append((OK if okh else FAIL, f'robe hem bottom above the floor (38-52, robe_base): {hems}'))
    ch = [abs(widths[i] - widths[i - 1]) / max(widths[i - 1], 1) for i in range(len(widths))]
    out.append((OK if max(ch) <= 0.16 else FAIL, f'robe hem width per frame {widths} px, max change {max(ch) * 100:.0f}% (<= 15%)'))
    out.append((OK if max(widest) <= 14 else FAIL, f'robe widest row within 14 px of the hem (A-line, no bulge): {widest}'))
    n = len(recs)
    for edge in ('back', 'front'):
        sg = 1.0 if edge == 'front' else -1.0
        # the cloth path = the drawn edge minus the legs' push (hem push_*_px, owner 2026-11-30)
        xs = [round(float(r['hem'][edge + '_x_px'] - sg * r['hem'].get('push_' + edge + '_px', 0.0)), 1)
              for r in recs if r.get('hem')]
        if len(xs) == n:
            rev = path_reversals(xs, HEM_MOVE_PX)
            mv = [round(xs[(i + 1) % len(xs)] - xs[i], 1) for i in range(len(xs))]
            out.append((OK if rev <= HEM_REVERSALS else FAIL,
                        f'robe hem {edge} edge x (cloth path) {[round(x, 1) for x in xs]}: moves {mv}, {rev} reversals (<= '
                        f'{HEM_REVERSALS} counting moves >= {HEM_MOVE_PX:g} px) - one smooth lagged path, no zig-zag'))
        pu = [r['hem'].get('push_' + edge + '_px') for r in recs if r.get('hem')]
        if len(pu) == n and any(v is not None for v in pu):
            pu = [round(float(v or 0.0), 1) for v in pu]
            lim = HEM_PUSH_STEP * 8.0 / n
            jumps = [round(pu[(i + 1) % n] - pu[i], 1) for i in range(n)]
            big = max(abs(v) for v in jumps)
            out.append((OK if big <= lim + 0.5 else FAIL,
                        f'robe hem {edge} edge pushed out by the legs (px) {pu}: change per cell max {big:.1f} (<= '
                        f'{lim:g} + 0.5: the cloth gives way and falls back gradually, no jump)'))
    return out


FACE_PARTS = ('head', 'nose')      # the mannequin's head and face


def prop_face_order(body, cam):
    """depth order of the NEAR-hand prop against the head / face in one rendered frame (body.render_info of the last
    render(), the frame's own camera) -> dict: overlap = pixels where the prop and the head / face overlap on screen,
    depth = of those, where the head is nearer in 3D (the prop passes behind the face), shown = where the composite does
    not show the prop on top (the face drawn over the prop, or seen through it). Owner 2026-11-30: the staff is held by the
    near (viewer-side) hand, so where the staff and the face overlap the staff is in front and hides the face."""
    near = [g for g in body.ghosts if g.get('mat') == 'prop' and g.get('hand') == 'N']
    if not near:
        return None
    pm, _, _ = rasterize(near, cam, *cam.size)
    hm, _, _ = rasterize([p for p in body.prims if p['part'] in FACE_PARTS], cam, *cam.size)
    ov = (pm.depth > -np.inf) & (hm.depth > -np.inf)
    out = {'overlap': int(ov.sum()), 'depth': int((ov & (hm.depth > pm.depth + 1.0)).sum()), 'shown': 0}
    info = getattr(body, 'render_info', None)
    if info is not None and ov.any():
        from render import LAYER_GHOST
        names = np.array(info['ghost_parts'] + [''], dtype=object)
        gp = info['ghost_part']
        top_prop = (info['layer'] == LAYER_GHOST) & np.isin(names[gp], [g['part'] for g in near])
        bp = info['buf'].part
        bnames = np.array(list(info['parts']) + [''], dtype=object)
        face_vis = (info['layer'] != LAYER_GHOST) & np.isin(bnames[bp], FACE_PARTS)   # the face is what this pixel shows
        out['shown'] = int((ov & ~top_prop & face_vis).sum())     # (a nearer hand / arm or another prop is not the face)
    return out


def prop_face_check(label, names, orders):
    """(level, message): FAIL when any frame shows the face over the near-hand prop (depth or composite)"""
    if not any(orders):
        return []
    bad = [f'{n} depth {o["depth"]} / shown {o["shown"]} px' for n, o in zip(names, orders) if o and (o['depth'] or o['shown'])]
    txt = ' '.join(f'{n}:{o["overlap"]}' for n, o in zip(names, orders) if o)
    return [(FAIL if bad else OK,
             f'{label}near-hand prop vs face depth order: overlap px per frame {txt}; the prop is in front and drawn over '
             'the head / face in every overlapping pixel (owner 2026-11-30: near hand -> the staff hides the face, never '
             'the face over the staff; close is fine)' + (f'  FACE ON TOP: {bad}' if bad else ''))]


ROBE_LEG_PARTS = ('thighN', 'thighF', 'shinN', 'shinF')


def leg_robe_excursion(body, cam):
    """thigh / shin pixels outside the robe silhouette ABOVE its hem (per column: the robe's lowest row there, beyond
    its sides the bottom of the nearest edge column; feet and anything below the hem are not counted) -> (pixels, max
    excursion px: in a row the robe covers, the distance to the nearest robe pixel; elsewhere the rows above the hem)"""
    rb = part_mask(body, cam, {'robe'}, ghosts=True)
    if not rb.any():
        return 0, 0
    cols = np.flatnonzero(rb.any(0))
    bottom = np.full(rb.shape[1], -1)
    for x in cols:
        bottom[x] = int(np.flatnonzero(rb[:, x]).max())
    for x in range(rb.shape[1]):
        if bottom[x] < 0:
            bottom[x] = bottom[cols[np.argmin(np.abs(cols - x))]]
    lm = part_mask(body, cam, set(ROBE_LEG_PARTS))
    ys, xs = np.nonzero(lm & ~rb)
    sel = ys < bottom[xs]
    ys, xs = ys[sel], xs[sel]
    if not len(ys):
        return 0, 0
    worst = 0
    for y in np.unique(ys):
        rx = np.flatnonzero(rb[y])
        px = xs[ys == y]
        if len(rx):
            d = np.min(np.abs(px[:, None] - rx[None, :]), 1)
        else:
            d = bottom[px] - y
        worst = max(worst, int(d.max()))
    return int(len(ys)), worst


def leg_robe_check(names, bodies, cam, split=False):
    """owner 2026-11-30: the legs never pierce the robe - FAIL when a thigh / shin shows outside the robe proxy above
    the hem (feet below the hem may show); a split-robe costume (carry `robe_split`, explicit per character) -> WARN"""
    rows = []
    for b in bodies:
        cam.fit(b)
        rows.append(leg_robe_excursion(b, cam))
    bad = [f'{n} {px} px (max {mx})' for n, (px, mx) in zip(names, rows) if px]
    lv = OK if not bad else (WARN if split else FAIL)
    return [(lv, 'leg outside robe (thigh / shin outside the robe above the hem; feet below the hem allowed): max excursion '
                 f'{max(mx for _, mx in rows)} px, per frame ' + ' '.join(f'{n}:{mx}' for n, (_, mx) in zip(names, rows))
             + (f'  OUTSIDE: {bad}' if bad else '')
             + (' (carry robe_split: a split-robe costume - legs may show in the split)' if split else ''))]


def blade_overlap(body, cam, parts):
    blade = part_mask(body, cam, {'blade'}, ghosts=True)
    other = part_mask(body, cam, parts)
    return int((blade & other).sum())


def action_checks(act, names, bodies, plains, recs, cam_of):
    """cam_of(i) -> the camera frame i was rendered with"""
    out = weapon_checks(f'{act}: ', names, bodies)
    gaps, kind = [], None
    for i, b in enumerate(bodies):
        w = next((w for w in b.weapons if w.get('role') != 'second'), None)
        if w is None or w['kind'] not in FACE_KINDS or 'prop_tip' not in b.joints:
            gaps.append(None)
            continue
        kind = w['kind']
        c = cam_of(i)
        gaps.append(face_gap(*(c.to_screen(b.joints[k])[0] for k in ('prop_base', 'prop_tip', 'nose'))))
    if kind:
        out.append(face_check(f'{act}: ', names, gaps, kind))
    out += prop_face_check(f'{act}: ', names, [prop_face_order(b, cam_of(i)) for i, b in enumerate(bodies)])
    head = []
    for i, b in enumerate(bodies):
        head.append(blade_overlap(b, cam_of(i), {'head', 'nose'}))
    out.append((OK, f'{act}: blade over the head (px) per frame {head} (info: overlap allowed, depth order decides)'))
    if act == 'hit':
        tr = [blade_overlap(b, cam_of(i), {'pelvis', 'spine', 'chest'}) for i, b in enumerate(bodies)]
        out.append((OK, f'{act}: blade over the trunk (px) per frame {tr} (info: overlap allowed, depth order decides)'))
    # blade direction (screen): tip relative to the fist
    dirs = []
    for i, b in enumerate(bodies):
        c = cam_of(i)
        g, _ = c.to_screen(b.joints['sword_grip'])
        t, _ = c.to_screen(b.joints['sword_tip'])
        dirs.append((round(float(t[0] - g[0])), round(float(g[1] - t[1]))))     # (+x forward, +y up)
    bad = []
    if act == 'attack':
        for nm, (dx, dy) in zip(names, dirs):
            if nm == 'windup' and not (dx < 0 and dy > 0):
                bad.append(f'{nm} blade not back and up {dx, dy}')
            if nm != 'strike' and dy < -5:
                bad.append(f'{nm} blade points down {dx, dy}')
            if nm == 'strike' and dy >= 0:
                bad.append(f'strike blade not down {dx, dy}')
    else:
        for nm, (dx, dy) in zip(names, dirs):
            if not (dy < 0 and dx <= 0):
                bad.append(f'{nm} blade not down and back {dx, dy}')
    out.append((OK, f'{act}: blade direction (tip - fist, screen x fwd / y up) {dict(zip(names, dirs))} (info only)'
                + (f'  differs from the old preference: {bad}' if bad else '')))
    ext = [extent_x(im) for im in plains]
    okb = all(a >= BAND[0] and b <= BAND[1] for a, b in ext)
    out.append((OK if okb else FAIL, f'{act}: x extent incl. props per frame {[f"{a}-{b}" for a, b in ext]} '
                                     f'(slot band {BAND[0]}..{BAND[1]}; each frame placed by its feet centre)'))
    lows = [r['lowest_px'] for r in recs]
    iks = [r['ik_reached'] for r in recs]
    out.append((OK if all(v == FLOOR for v in lows) and all(iks) else FAIL,
                f'{act}: frames {names}, lowest px {lows}, IK ok {iks}'))
    return out
