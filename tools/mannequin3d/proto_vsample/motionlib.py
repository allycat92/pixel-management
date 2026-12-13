"""Motion-library prototype: video-traced runs -> normalised, re-timed gait curves -> per-character 16-cell mannequin guides.

  python3 -I motionlib.py extract            # traces -> lib/<sample>.json (Fourier curves, contact windows, stride)
  python3 -I motionlib.py variant NAME       # one variant from VARIANTS -> out/NAME/ (strips, GIF, metrics.json)

Nothing in the repo is written. Reads the trace JSONs from ../datamap/data and the repo's tools/mannequin3d (fit, rig,
render, motions: carry_props / lock_grip / two_hand / robe_hems / _solve_stance are reused unchanged).

Pipeline per sample (extract):
  1. per traced record: screen angles (hip->neck lean, thigh/shin/foot per A/B track, upper/fore arm per near/far side),
     hip height and toe x relative to the hip in leg units L (median hip-knee-ankle 2D length), contact per track
     (silhouette bottom >= floor-3 raw px and the track within 0.035 L of the frame's lowest foot - datamap/contacts.py rule)
  2. phase t = (n - n0) / cycle (video frames; the cycle closes on the repeat frame) -> uneven key gaps become exact phases
  3. per channel a ridge-regularised periodic Fourier fit (legs K=5, body/arms K=3) = the normalised curve (denoises the
     hand-traced jitter; samples at ANY phase, so the 16 cells can be equal-time = equal-distance)
  4. legs symmetrised: one leg curve = mean(A(t), B(t + dB)) (dB = B touchdown - A touchdown); N = leg(t), F = leg(t-0.5);
     body channels (hip height, lean) keep only the per-step (even) harmonics; arms stay per cycle (weapon side differs)
  5. shifted so the N touchdown is phase 0 (cell 1; F touchdown = cell 9) - the engine's phase layout for every class
Per variant: curves (blend of samples) + personality knobs -> 16 poses on the target's fitted body -> stance legs IK'd so the
planted toe retreats exactly ds/8 game px per cell (ds = the stride the variant REGISTERS) -> weapon hands from carry3d
(chest lock, two_hand, 0..120 wrist), free hands from the sample's traced arm -> robe hem -> render."""
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

REPO = '/home/user/pixel-management'
HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, '..', 'datamap', 'data')
sys.path.insert(0, os.path.join(REPO, 'tools/mannequin3d'))
import fit as fitmod  # noqa: E402
from common import load_carry, save_gif, game_cell, on_bg, ANCHOR, CELL  # noqa: E402
from motions import GAITS, _foot_world_x, carry_props, two_hand, lock_grip, robe_hems, _solve_stance, LOCK_LEAN_GAIN, _lean_total, _scr, wave  # noqa: E402
from render import Camera, render, project_joints  # noqa: E402
from rig import fk, full_pose, sole_y, weapon_angle_hand, toe_tip_offset, leg_ik  # noqa: E402

YAW = 15.0
COSY = math.cos(math.radians(YAW))
GAME = 0.1654                       # game px per source px (sheet scale the registered strides use)
FILES = {'kai': 'kai-v4-trace.json', 'oswin': 'oswin-v1-trace.json', 'seraphine': 'seraphine-v3-trace.json'}
REPEAT = {'kai': 130, 'oswin': 88, 'seraphine': 261}      # first frame of the next cycle (G45/G47/G49 reports)
CLASS = {'kai': 'light', 'oswin': 'heavy', 'seraphine': 'robe'}
ALIAS = {'pelvis': 'hip', 'grip': 'near_hand', 'bow_hand': 'far_hand', 'free_hand': 'far_hand'}
LEG_CH = ['thigh', 'shin', 'foot', 'toe_x', 'clear']
LIB = os.path.join(HERE, 'lib')
OUT = os.path.join(HERE, 'out')


# ------------------------------------------------------------------------------------------------ curves
def design(t, K):
    t = np.asarray(t, float)
    cols = [np.ones_like(t)]
    for k in range(1, K + 1):
        cols += [np.cos(2 * np.pi * k * t), np.sin(2 * np.pi * k * t)]
    return np.stack(cols, 1)


def ffit(t, y, K, ridge=2e-3):
    A = design(t, K)
    pen = np.diag([0.0] + [ridge * k ** 4 for k in range(1, K + 1) for _ in (0, 1)])
    return np.linalg.solve(A.T @ A + len(t) * pen, A.T @ np.asarray(y, float))


def feval(c, t):
    K = (len(c) - 1) // 2
    return design(np.atleast_1d(t), K) @ np.asarray(c)


def shift(c, dt):
    """coefficients of f(t + dt)"""
    c = np.array(c, float)
    out = c.copy()
    for k in range(1, (len(c) - 1) // 2 + 1):
        a, b = c[2 * k - 1], c[2 * k]
        w = 2 * np.pi * k * dt
        out[2 * k - 1] = a * math.cos(w) + b * math.sin(w)
        out[2 * k] = -a * math.sin(w) + b * math.cos(w)
    return out


def even_only(c):
    c = np.array(c, float)
    for k in range(1, (len(c) - 1) // 2 + 1):
        if k % 2:
            c[2 * k - 1] = c[2 * k] = 0.0
    return c


def pad(c, K):
    c = list(c)
    return np.array(c + [0.0] * (2 * K + 1 - len(c)))


# ------------------------------------------------------------------------------------------------ extract
def abs_down(a, b):
    v = b - a
    return math.degrees(math.atan2(v[0] / COSY, v[1]))


def abs_up(a, b):
    v = b - a
    return math.degrees(math.atan2(v[0] / COSY, -v[1]))


def extract(name):
    d = json.load(open(os.path.join(DATA, FILES[name])))
    cx, cy, cw, ch = d['raw_crop_xywh']
    s = cw / d['trace_size_wh'][0]
    floor_raw = d['raw_floor_y_approx']
    floor_t = (floor_raw - cy) / s
    recs = d['records']
    J = [{ALIAS.get(k, k): np.array(v, float) for k, v in r['joints'].items()} for r in recs]
    seg = lambda a, b: float(np.hypot(*(a - b)))
    L = float(np.median([max(seg(j['hip'], j['A_knee']) + seg(j['A_knee'], j['A_ankle']),
                             seg(j['hip'], j['B_knee']) + seg(j['B_knee'], j['B_ankle'])) for j in J]))
    n0, cyc = recs[0]['n'], REPEAT[name] - recs[0]['n']
    t = np.array([(r['n'] - n0) / cyc for r in recs])
    rows = []
    for r, j in zip(recs, J):
        row = {'hipH': (floor_t - j['hip'][1]) / L, 'headH': (floor_t - j['head'][1]) / L, 'lean': abs_up(j['hip'], j['neck'])}
        for tr in 'AB':
            row[tr + 'thigh'] = abs_down(j['hip'], j[tr + '_knee'])
            row[tr + 'shin'] = abs_down(j[tr + '_knee'], j[tr + '_ankle'])
            row[tr + 'foot'] = abs_down(j[tr + '_ankle'], j[tr + '_toe']) - 90.0
            row[tr + 'toe_x'] = (j[tr + '_toe'][0] - j['hip'][0]) / L
            row[tr + 'clear'] = (floor_t - max(j[tr + '_ankle'][1], j[tr + '_toe'][1])) / L
        for pre in ('near', 'far'):
            row[pre + '_ua'] = abs_down(j[pre + '_shoulder'], j[pre + '_elbow'])
            row[pre + '_fa'] = abs_down(j[pre + '_elbow'], j[pre + '_hand'])
            row[pre + '_hx'] = (j[pre + '_hand'][0] - j[pre + '_shoulder'][0]) / L
        touch = r['raw_silhouette_bottom_y'] >= floor_raw - 3
        m = min(row['Aclear'], row['Bclear'])
        row['down'] = [tr for tr in 'AB' if touch and row[tr + 'clear'] <= m + 0.035]
        rows.append(row)
    # contact windows per track (phase), cyclic runs of 'down'
    win = {}
    for tr in 'AB':
        dn = [tr in r['down'] for r in rows]
        k = len(dn)
        on = [i for i in range(k) if dn[i] and not dn[i - 1]]
        off = [i for i in range(k) if not dn[i] and dn[i - 1]]
        assert len(on) == 1 and len(off) == 1, (name, tr, dn)
        tt = list(t)
        mid = lambda i: ((tt[i - 1] + (tt[i] if i else tt[i] + 1)) / 2) % 1.0 if i else ((tt[-1] - 1 + tt[0]) / 2) % 1.0
        ton, toff = mid(on[0]), mid(off[0])
        win[tr] = (ton, (toff - ton) % 1.0)
    # fits
    K = {'leg': 5, 'body': 4, 'arm': 3}
    co = {}
    for key in rows[0]:
        if key == 'down':
            continue
        y = np.unwrap(np.radians([r[key] for r in rows])) if key not in ('hipH', 'headH') and not key.endswith(('toe_x', 'clear', '_hx')) else None
        vals = np.degrees(y) if y is not None else np.array([r[key] for r in rows])
        grp = 'leg' if key[1:] in LEG_CH else ('arm' if key.startswith(('near', 'far')) else 'body')
        co[key] = ffit(t, vals, K[grp])
    resid = {k: float(np.sqrt(np.mean((feval(co[k], t) - np.array([r[k] for r in rows])) ** 2))) for k in co}
    tA, dA = win['A']
    tB, dB_ = win['B']
    dB = (tB - tA) % 1.0
    duty = (dA + dB_) / 2
    lib = {'sample': name, 'class': CLASS[name], 'video_sha256': d['video_sha256'], 'keys': [r['n'] for r in recs],
           'cycle_frames': cyc, 'fps': 24, 'L_trace_px': round(L, 2), 'duty_A': round(dA, 3), 'duty_B': round(dB_, 3),
           'B_after_A': round(dB, 3), 'A_touchdown_phase': round(tA, 4), 'duty': round(duty, 3), 'airborne': round(max(0.0, 1 - 2 * duty), 3),
           'fit_rms': {k: round(v, 3) for k, v in resid.items()},
           'contact_seq_traced': ''.join({0: '.', 1: (r['down'] or ['.'])[0], 2: 'D'}[len(r['down'])] for r in rows),
           'curves': {}}
    C = lib['curves']
    for ch_ in LEG_CH:      # leg: mean of A and B (B moved onto A's phase), then N touchdown -> phase 0
        a = shift(co['A' + ch_], tA)
        b = shift(co['B' + ch_], tA + dB)
        C['leg_' + ch_] = list((a + b) / 2)
    for k in ('hipH', 'headH', 'lean'):
        C[k] = list(even_only(shift(co[k], tA)))
    for k in co:
        if k.startswith(('near', 'far')):
            C[k] = list(shift(co[k], tA))
    # stride: the planted toe's travel over the stance window (symmetrised leg), in L per step
    td = float(feval(C['leg_toe_x'], 0.0)[0])
    lo = float(feval(C['leg_toe_x'], duty)[0])
    lib['toe_td_L'], lib['toe_lo_L'] = round(td, 3), round(lo, 3)
    lib['step_L'] = round((td - lo) / (2 * duty), 3)          # body travel per step (half cycle), leg units
    # reference map for the painter: library cell i (phase i/16 after the shift) -> nearest traced key = the sample's own
    # registered cell (same phase) to LOOK at for cloth / occlusion / foreshortening (never to copy pixels)
    lib['cell_to_sample_cell'] = []
    for i in range(16):
        ph = (i / 16 + tA) % 1.0
        dd = [min(abs(ph - x), 1 - abs(ph - x)) for x in t]
        k = int(np.argmin(dd))
        lib['cell_to_sample_cell'].append({'cell': i + 1, 'sample_cell': k + 1, 'video_frame': recs[k]['n'],
                                           'phase_gap_frames': round(dd[k] * cyc, 1)})
    return lib


# ------------------------------------------------------------------------------------------------ variants
def group_of(k):
    return 'legs' if k.startswith('leg_') else ('arms' if k.startswith(('near', 'far')) else 'body')


def blend_curves(libs, weights):
    """weighted sum of aligned curves (all have N touchdown at phase 0); the contact windows come from the FIRST
    (primary) sample, so the blend never changes the sample's contact pattern"""
    out = {}
    keys = set(libs[0]['curves'])
    for k in keys:
        K = max((len(l['curves'].get(k, libs[0]['curves'][k])) - 1) // 2 for l in libs)
        acc = np.zeros(2 * K + 1)
        ws = weights[group_of(k)] if isinstance(weights, dict) else weights
        for l, w in zip(libs, ws):
            acc += w * pad(l['curves'].get(k, libs[0]['curves'][k]), K)
        out[k] = acc
    return out


def osc(c, scale, add=0.0):
    """scale a curve's oscillation around its mean, add an offset"""
    c = np.array(c, float)
    c[1:] *= scale
    c[0] += add
    return c


def sides_holding(carry):
    hs = {p.get('hand', 'N') for p in carry.get('props', []) if p.get('kind') not in (None, 'shield')}
    if carry.get('two_hand'):
        hs.add(carry['two_hand'].get('other', 'F'))
    for p in carry.get('props', []):
        if p.get('kind') == 'shield':
            hs.add(p.get('hand', 'F'))
    return hs


def make_variant(vname, cfg, n=16, target_override=None):
    kn = cfg['knobs']
    libs = [json.load(open(os.path.join(LIB, s + '.json'))) for s in cfg['samples']]
    w = cfg.get('weights', [1.0] * len(libs))
    prim = libs[0]
    cls = cfg.get('class', prim['class'])
    C = blend_curves(libs, w)
    duty = prim['duty']
    carry = dict(load_carry()[target_override or cfg['target']])
    carry.setdefault('chest_open', 30.0)
    P, rep, _ = fitmod.fit(carry['sheet'], YAW, override=carry.get('fit_override'))
    Lt = P['thigh'] + P['shin']
    cam = Camera(yaw=YAW)
    spec = GAITS['run_' + cls]
    mirror = cls in ('heavy', 'robe')
    sq = YAW if mirror else 0.0
    pz = carry.get('personality') or {}
    # knobs -> curves
    stride = kn.get('stride', 1.0)
    bobsrc = cfg.get('bob_from', 'headH')     # the traced hip is inferred under cloth (jitter 0.025-0.061 L): bob follows the head
    C['hipH'] = osc(np.concatenate([[C['hipH'][0]], np.array(C[bobsrc][1:])]), kn.get('bob', 1.0))
    C['lean'] = osc(C['lean'], kn.get('lean_osc', 1.0), kn.get('lean_add', 0.0))
    if kn.get('lean_mean') is not None:
        C['lean'][0] = kn['lean_mean']
    phases = (np.arange(n) / n) % 1.0
    hold = sides_holding(carry)
    foot_mid = float(feval(C['leg_foot'], duty * 0.45)[0])

    th_mean = float(C['leg_thigh'][0])
    s_td, s_lo = float(feval(C['leg_toe_x'], 1.0)[0]), float(feval(C['leg_toe_x'], duty)[0])
    clear0 = float(np.median(feval(C['leg_clear'], np.linspace(0.05, duty - 0.05, 6))))

    def leg_angles(psi, ts=1.0):
        """thigh swung ts x around its mean (the stride / reach scale), the knee bend kept -> the shin follows"""
        th, sh, ft = (float(feval(C['leg_' + k], psi)[0]) for k in ('thigh', 'shin', 'foot'))
        th2 = th_mean + (th - th_mean) * ts
        return th2, th2 - (th - sh), ft + (th2 - th)

    # natural hip height: hold the sample's stance knee bend (FK of the curve angles on the target body)
    hs = []
    for psi in np.linspace(0.05, duty - 0.05, 6):
        th, sh, ft = leg_angles(psi)
        q = full_pose({'hip_h': 0.0, 'thigh_N': th, 'knee_N': th - sh, 'ankle_N': ft - foot_mid - sh})
        B = fk(P, q)
        hs.append(-sole_y(B.joints['ankN'], ft - foot_mid, P) - float(feval(C['hipH'], psi)[0] - C['hipH'][0]) * Lt)
    H0 = float(np.median(hs))

    def cells(stride_eff, klean, lower_max=0.0):
        step_src = prim['step_L'] * Lt * stride_eff
        toe_c = (prim['toe_td_L'] + prim['toe_lo_L']) / 2 * Lt + kn.get('toe_shift_px', 0.0)
        toe_td = toe_c + (prim['toe_td_L'] - prim['toe_lo_L']) / 2 * Lt * stride_eff
        poses, metas, fails = [], [], 0
        for i, phi in enumerate(phases):
            Lr = klean * float(feval(C['lean'], phi)[0])
            drop = kn.get('hip_drop', 0.0)
            drop = drop[(i % 8) // 2] if isinstance(drop, list) else drop
            pose = {'hip_h': H0 + float(feval(C['hipH'], phi)[0] - C['hipH'][0]) * Lt - drop,
                    'pelvis_pitch': Lr * 0.5, 'spine_pitch': Lr * 0.35, 'chest_pitch': Lr * 0.35,
                    'pelvis_yaw': carry.get('pelvis_yaw', 0.0) - sq - kn.get('pelvis_twist', pz.get('pelvis_twist', spec['pelvis_twist'])) * math.cos(2 * math.pi * phi),
                    'chest_yaw': carry['chest_open'] + sq + carry.get('chest_counter', spec['chest_counter']) * math.cos(2 * math.pi * phi) * 2,
                    'head_pitch': spec['head_pitch'], 'neck_pitch': -Lr * 0.5 - kn.get('neck_up', pz.get('neck_up', 0.0))}
            stance, swing = [], []
            for side, off in (('N', 0.0), ('F', 0.5)):
                psi = (phi - off) % 1.0
                if psi < duty - 1e-9:
                    stance.append((side, psi, leg_angles(psi)[2]))
                else:
                    swing.append((side, psi))
            lowered = 0.0
            while True:      # stance: the toe retreats exactly ds/8 game px per cell (hip lowered 1 px at a time if allowed)
                ok_all = True
                for side, psi, ft in stance:
                    tip = toe_td - psi * 2 * step_src
                    th, kb, an, ok = _solve_stance(P, pose, side, tip, min(0.0, ft - foot_mid), cam, mirror)
                    pose['thigh_' + side], pose['knee_' + side], pose['ankle_' + side], pose['abd_' + side] = th, kb, an, 0.0
                    ok_all &= bool(ok) and kb >= 8.0
                if ok_all or lowered >= lower_max:
                    break
                pose['hip_h'] -= 1.0
                lowered += 1.0
            fails += not ok_all
            toe_lo = toe_td - duty * 2 * step_src
            for side, psi in swing:   # swing foot by TARGET: the sample's toe path re-mapped onto this stride's lift-off /
                # touchdown points (no snap at either end), height = the sample's clearance x knee_lift + heel_kick bump
                u = (psi - duty) / (1.0 - duty)
                sx = float(feval(C['leg_toe_x'], psi)[0])
                xr = (sx - s_lo) / (s_td - s_lo)
                tip = toe_lo + xr * (toe_td - toe_lo)
                h = max(0.0, float(feval(C['leg_clear'], psi)[0]) - clear0) * Lt * kn.get('knee_lift', 1.0)
                h += kn.get('heel_kick', 0.0) * math.sin(math.pi * min(1.0, u / 0.7)) ** 2
                h = max(h, kn.get('min_clear_px', 4.0) * math.sin(math.pi * u) ** 0.5)
                pitch = float(feval(C['leg_foot'], psi)[0]) - foot_mid * (1 - u)
                q = full_pose(pose)
                q['abd_' + side] = 0.0
                body = fk(P, q)
                hip = body.joints['H' + side]
                ank = np.array([_foot_world_x(body, side, tip, cam, mirror), 0.0, hip[2]]) - toe_tip_offset(P, pitch)
                ank[1] += h - sole_y(ank, pitch, P)
                th, kb, _ok = leg_ik(P, hip[:2], ank[:2])
                pose['thigh_' + side], pose['knee_' + side], pose['ankle_' + side], pose['abd_' + side] = th, kb, pitch - (th - kb), 0.0
            tot = _lean_total(pose)
            for side, pre in (('N', 'near'), ('F', 'far')):   # weapon sides: carry3d; free sides: the traced arm x knobs
                a = (carry.get('arms') or {}).get(side)
                if side in hold and a:
                    wv = wave(phi, side, a.get('lag', 0.0))
                    pose['shoulder_' + side] = a.get('shoulder', 0.0) + a.get('swing', 0.0) * wv
                    if a.get('elbow') is not None:
                        pose['elbow_' + side] = a['elbow'] + a.get('elbow_swing', 0.0) * wv
                    if a.get('abd') is not None:
                        pose['arm_abd_' + side] = a['abd']
                else:
                    src = cfg.get('free_arm_from', pre)
                    ua_c = osc(C[src + '_ua'], kn.get('arm_swing', 1.0), kn.get('arm_offset', 0.0))
                    fa_c = osc(C[src + '_fa'], kn.get('arm_swing', 1.0), kn.get('arm_offset', 0.0) + kn.get('elbow_add', 0.0))
                    ua, fa = float(feval(ua_c, phi)[0]), float(feval(fa_c, phi)[0])
                    pose['shoulder_' + side] = ua + tot
                    pose['elbow_' + side] = max(5.0, min(140.0, fa - ua))
            poses.append(pose)
            metas.append({'phi': float(phi), 'stance': [s_ for s_, _, _ in stance], 'reached': ok_all, 'hip_lowered': lowered})
        return poses, metas, fails, step_src, toe_td

    def screen_lean(poses):
        v = []
        for p in poses:
            B = fk(P, p)
            cam.fit(B)
            Jp = project_joints(B, cam, ['hip', 'neck0'])
            v.append(math.degrees(math.atan2(Jp['neck0'][0] - Jp['hip'][0], -(Jp['neck0'][1] - Jp['hip'][1]))))
        return float(np.mean(v))

    # lean calibration: the knob / sample lean is a SCREEN lean (hip -> neck base); find the rig gain that shows it
    want = float(C['lean'][0])
    klean = 1.2
    for _ in range(3):
        got = screen_lean(cells(stride, klean)[0])
        if abs(want) > 0.5 and abs(got) > 0.5:
            klean *= want / got
    # reach clamp: shorten the stride (3% at a time) until every stance cell reaches the floor with knee >= 8 deg
    # (stride first: lowering single cells would break the sample's bob; then, if a stride floor is reached, the hips
    # of the cells still out of reach are lowered 1 px at a time, at most lower_max px - both are reported)
    stride_eff = stride
    floor_ = kn.get('stride_floor', 0.35)
    while True:
        poses, metas, fails, step_src, toe_td = cells(stride_eff, klean)
        if not fails or stride_eff * 0.97 < floor_:
            break
        stride_eff *= 0.97
    if fails:
        poses, metas, fails, step_src, toe_td = cells(stride_eff, klean, kn.get('lower_max', 14.0))
    ds_game = step_src * GAME
    # weapons: chest lock reference over the 16 cells, then lock_grip / two_hand (motions.py, unchanged)
    lock = carry.get('two_hand')
    ref = None
    if lock:
        hand = carry['props'][lock.get('prop', 0)].get('hand', 'N')
        pts = [_scr(cam, fk(P, p, props=carry_props(carry, m['phi'])).joints['hand' + hand]
                    - fk(P, p, props=carry_props(carry, m['phi'])).joints['chest']) for p, m in zip(poses, metas)]
        ref = (np.mean(pts, 0), float(np.mean([_lean_total(p) for p in poses])), hand)
    for p, m in zip(poses, metas):
        if ref is not None:
            props = carry_props(carry, m['phi'], LOCK_LEAN_GAIN * (_lean_total(p) - ref[1]))
            lock_grip(P, p, ref, props, cam)
        else:
            props = carry_props(carry, m['phi'])
        two_hand(P, p, carry, props, cam)
        m['props'] = props
    robes = [None] * n
    if carry.get('robe'):
        robes = robe_hems(GAITS['run_robe'], P, [fk(P, p) for p in poses], cam)
    return {'P': P, 'carry': carry, 'cam': cam, 'poses': poses, 'metas': metas, 'robes': robes, 'Lt': Lt,
            'step_src': step_src, 'ds_game': ds_game, 'toe_td': toe_td, 'duty': duty, 'cls': cls, 'fit_src': rep.get('source'),
            'stride_knob': stride, 'stride_used': round(stride_eff, 3), 'klean': round(klean, 3), 'unreached': fails}


# ------------------------------------------------------------------------------------------------ render + measure
NAMES = ['hip', 'neck0', 'head', 'headtop', 'kneeN', 'kneeF', 'ankN', 'ankF', 'toetipN', 'toetipF', 'heelN', 'heelF',
         'SN', 'SF', 'elbN', 'elbF', 'handN', 'handF']


def render_variant(v, joints=True):
    out = []
    for p, m, rb in zip(v['poses'], v['metas'], v['robes']):
        B = fk(v['P'], p, props=m['props'], robe=rb)
        v['cam'].fit(B)
        img, mask = render(B, v['P'], v['cam'], joints=joints, ground=joints)
        J = project_joints(B, v['cam'], NAMES)
        q = full_pose(p)
        soles = {s: sole_y(B.joints['ank' + s], q['thigh_' + s] - q['knee_' + s] + q['ankle_' + s], v['P']) for s in 'NF'}
        wr = {}
        for pr in m['props']:
            k = pr.get('kind')
            if k and ('prop_dir_' + k) in B.joints:
                d = B.joints['prop_dir_' + k]
                wr[pr.get('hand', 'N')] = round(weapon_angle_hand(B, pr.get('hand', 'N'), d), 1)
                if pr.get('hand2'):
                    wr[pr['hand2']] = round(weapon_angle_hand(B, pr['hand2'], d), 1)
                g, t_ = B.joints['prop_grip'], B.joints['prop_tip']
                gs, ts = _scr(v['cam'], g), _scr(v['cam'], t_)
                wr['screen_deg'] = round(math.degrees(math.atan2(ts[1] - gs[1], ts[0] - gs[0])), 1)
        out.append({'img': img, 'mask': mask, 'J': J, 'soles': soles, 'wrist': wr})
    return out


def measure(v, fr):
    n = len(fr)
    hipx = [f['J']['hip'][0] for f in fr]
    seq, toe = '', []
    for f, m in zip(fr, v['metas']):
        dn = [s for s in 'NF' if f['soles'][s] <= 1.0]
        seq += {0: '.', 1: (dn or ['.'])[0], 2: 'D'}[len(dn)]
        toe.append({s: f['J']['toetip' + s][0] - f['J']['hip'][0] for s in 'NF'})
    # planted-toe travel per cell for a foot down in both cells, vs the registered ds/8 -> engine slip estimate (game px)
    slips = []
    for i in range(n):
        j = (i + 1) % n
        for s in 'NF':
            if s in v['metas'][i]['stance'] and s in v['metas'][j]['stance']:
                d = (toe[j][s] - toe[i][s]) * GAME
                slips.append(round(d + v['ds_game'] / 8, 2))
    # swing-foot path: screen step of each foot's toe per cell over the whole cycle (with the hip moving ds/8 a cell)
    steps = []
    for s in 'NF':
        for i in range(n):
            j = (i + 1) % n
            steps.append(round(toe[j][s] - toe[i][s] + v['step_src'] / 8, 1))
    lean = [math.degrees(math.atan2(f['J']['neck0'][0] - f['J']['hip'][0], -(f['J']['neck0'][1] - f['J']['hip'][1]))) for f in fr]
    top = [int(np.flatnonzero(f['mask'].any(1)).min()) for f in fr]
    hipy = [f['J']['hip'][1] for f in fr]
    swing = [max(f['soles'][s] for s in 'NF') for f in fr]
    freehand = {s: [round((f['J']['hand' + s][0] - f['J']['S' + s][0]) / v['Lt'], 3) for f in fr] for s in 'NF'}
    wr = [f['wrist'] for f in fr]
    return {'contact_seq': seq, 'stance_cells_N': sum('N' in m['stance'] for m in v['metas']),
            'slip_game_px': {'max_abs': max(abs(x) for x in slips), 'values': slips},
            'ds_game_registered': round(v['ds_game'], 2),
            'toe_ground_step_src': {'max': max(steps), 'min': min(steps), 'per_cell_N': steps[:16]}, 'step_src_px': round(v['step_src'], 1),
            'lean_screen_deg': [round(min(lean), 1), round(float(np.mean(lean)), 1), round(max(lean), 1)],
            'headtop_bob_src': max(top) - min(top), 'headtop_bob_game': round((max(top) - min(top)) * GAME, 2),
            'hip_bob_src': round(max(hipy) - min(hipy), 1), 'max_swing_clear_src': round(max(swing), 1),
            'unreached_cells': v['unreached'], 'hip_lowered_px': [m['hip_lowered'] for m in v['metas']], 'stride_knob': v['stride_knob'], 'stride_used': v['stride_used'], 'lean_gain': v['klean'],
            'hand_x_from_shoulder_L': {s: [min(freehand[s]), max(freehand[s])] for s in 'NF'},
            'wrist_deg': {k: [min(w.get(k, 0) for w in wr), max(w.get(k, 0) for w in wr)] for k in set().union(*wr)},
            'mean_joint': {k: [round(float(np.mean([f['J'][k][0] - f['J']['hip'][0] for f in fr])), 1),
                               round(float(np.mean([f['J'][k][1] - f['J']['hip'][1] for f in fr])), 1)] for k in ('neck0', 'handN', 'handF')}}


def save_outputs(vname, v, fr, frp, ms):
    od = os.path.join(OUT, vname)
    os.makedirs(od, exist_ok=True)
    # add_gait canvas: 2 strips of 8 slots x 384, 1024 high (hip x192, floor 870 per slot)
    for k, sl in (('a', slice(0, 8)), ('b', slice(8, 16))):
        W = Image.new('RGB', (384 * 8, 1024), (255, 0, 255))
        for i, f in enumerate(fr[sl]):
            W.paste(f['img'], (i * 384, 0))
        W.save(os.path.join(od, f'guide16_{k}.png'))
    crops = [f['img'].crop((0, 360, 384, 900)) for f in fr]
    prev = Image.new('RGB', (192 * 8, 270 * 2), (255, 0, 255))
    dr = ImageDraw.Draw(prev)
    for i, c in enumerate(crops):
        prev.paste(c.resize((192, 270), Image.Resampling.BOX), ((i % 8) * 192, (i // 8) * 270))
        dr.text(((i % 8) * 192 + 4, (i // 8) * 270 + 2), f'{i + 1} {"".join(v["metas"][i]["stance"]) or "-"}', fill=(0, 0, 0))
    prev.save(os.path.join(od, 'preview16.png'))
    save_gif([c.resize((192, 270), Image.Resampling.BOX) for c in crops], os.path.join(od, 'guide16.gif'), ms)
    cells = [game_cell(f['img'], GAME) for f in frp]
    save_gif([on_bg(c, floor_y=ANCHOR[1]).resize((CELL * 4, CELL * 4), Image.Resampling.NEAREST) for c in cells],
             os.path.join(od, 'game16_x4.gif'), ms)
    return od


VARIANTS = {
    # sample-only retargets (no personality): the baseline every variant is compared with
    'base_seraphine_on_astel': {'samples': ['seraphine'], 'target': 'astel', 'knobs': {}, 'ms': 48},
    'base_seraphine_on_felix': {'samples': ['seraphine'], 'target': 'felix', 'knobs': {}, 'ms': 48},
    # Astel (carry3d personality: upright hurried scholar, lean ~5-6 on screen, hips 2 px higher, short quick steps,
    # hips roll 6, free fist pumps short and brisk in front of the belt; staff upright in the near hand)
    'astel': {'samples': ['seraphine', 'oswin'], 'target': 'astel', 'ms': 40,
              # legs: 35% Oswin (the Seraphine trace's trailing knee, inferred under the robe, stays 8-17 deg straight; with
              # target-solved swing feet only the foot path / clearance / pitch curves are blended)
              'weights': {'legs': [0.65, 0.35], 'body': [1.0, 0.0], 'arms': [1.0, 0.0]},
              'knobs': {'lean_mean': 5.5, 'lean_osc': 0.6, 'bob': 0.8, 'hip_drop': -2.0, 'stride': 0.85,
                        'knee_lift': 0.8, 'heel_kick': 4.0, 'arm_swing': 0.55, 'arm_offset': -8.0, 'elbow_add': 20.0,
                        'neck_up': -5.0, 'pelvis_twist': 6.0}},
    # Felix (springy country mage: upright 4-5, bob ~9 px instead of ~5, hips sway more, chin up; staff in both hands):
    # body 30% Kai (bounce), legs 25% Kai + 25% Oswin (knee lift / tuck) - contact windows stay Seraphine's
    'felix': {'samples': ['seraphine', 'kai', 'oswin'], 'target': 'felix', 'ms': 46,
              'weights': {'legs': [0.6, 0.1, 0.3], 'body': [0.7, 0.3, 0.0], 'arms': [1.0, 0.0, 0.0]},
              'knobs': {'lean_mean': 4.5, 'lean_osc': 1.5, 'bob': 1.5, 'hip_drop': [0.5, 3.0, 0.0, 0.0], 'stride': 1.0,
                        'heel_kick': 4.0, 'knee_lift': 1.0, 'neck_up': 2.0, 'pelvis_twist': 6.0}},
    # heavy check of the same library: Oswin's trace on Roderick (upright, chin up, 11 px dip, square trunk)
    'base_oswin_on_lancer': {'samples': ['oswin'], 'target': 'lancer', 'knobs': {}, 'ms': 50},
    'lancer': {'samples': ['oswin'], 'target': 'lancer', 'ms': 50,
               'knobs': {'lean_mean': 2.5, 'lean_osc': 0.5, 'bob': 1.3, 'hip_drop': [0.0, 6.0, 3.0, 0.0], 'stride': 1.0,
                         'neck_up': 3.0, 'pelvis_twist': 3.0, 'knee_lift': 0.9}},
}
# motion-only comparison: Astel's knobs/blend on Felix's body and carry (isolates the personality from the body)
VARIANTS['astelmotion_on_felix'] = dict(VARIANTS['astel'], target='felix')


def run_variant(vname):
    cfg = VARIANTS[vname]
    v = make_variant(vname, cfg)
    fr = render_variant(v, joints=True)
    frp = render_variant(v, joints=False)
    met = measure(v, frp)
    met.update({'stride_knob': v['stride_knob'], 'variant': vname, 'target': cfg['target'], 'sheet': v['carry']['sheet'], 'samples': cfg['samples'],
                'weights': cfg.get('weights', [1.0]), 'knobs': cfg['knobs'], 'ms_preview': cfg['ms'],
                'fit_source': v['fit_src'], 'leg_src_px': round(v['Lt'], 1)})
    od = save_outputs(vname, v, fr, frp, cfg['ms'])
    json.dump({'poses': [{k: round(x, 2) for k, x in p.items() if isinstance(x, float)} for p in v['poses']],
               'joints': [{k: [round(a, 1) for a in f['J'][k]] for k in NAMES} for f in frp]},
              open(os.path.join(od, 'poses.json'), 'w'))
    json.dump(met, open(os.path.join(od, 'metrics.json'), 'w'), indent=1)
    np.save(os.path.join(od, 'masks.npy'), np.stack([f['mask'] for f in frp]))
    return met


if __name__ == '__main__':
    cmd = sys.argv[1]
    if cmd == 'extract':
        os.makedirs(LIB, exist_ok=True)
        for nm in FILES:
            lib = extract(nm)
            json.dump(lib, open(os.path.join(LIB, nm + '.json'), 'w'), indent=1)
            print(nm, {k: lib[k] for k in ('duty_A', 'duty_B', 'B_after_A', 'duty', 'airborne', 'step_L', 'toe_td_L',
                                           'toe_lo_L', 'contact_seq_traced')})
            print('   fit rms:', {k: v for k, v in lib['fit_rms'].items() if k[1:] in LEG_CH or k in ('hipH', 'lean')})
    else:
        for vn in sys.argv[2:]:
            m = run_variant(vn)
            print(vn, json.dumps({k: m[k] for k in ('contact_seq', 'slip_game_px', 'ds_game_registered', 'lean_screen_deg',
                                                    'headtop_bob_src', 'hip_bob_src', 'max_swing_clear_src', 'unreached_cells', 'stride_used', 'lean_gain',
                                                    'hand_x_from_shoulder_L', 'wrist_deg')}))
