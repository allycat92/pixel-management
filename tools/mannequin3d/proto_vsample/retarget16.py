"""Prototype: retarget a finished VIDEO run trace (2D joints) onto another character's 3D mannequin -> 16-frame guides.

  python3 -I retarget16.py TARGET OUT_DIR [--stride sample|registered|<src px>] [--no-personality] [--asym]

TARGET is a key of RETARGET below (sample trace + personality transfer). Nothing in the repo is written.
Pipeline (each step prints what it measured):
  1. trace -> per-frame "trace channels": hip height (leg units L), screen lean, thigh/shin/foot screen angles per track
     (A = near, B = far), toe x and clearance (L). Contacts from the silhouette-bottom + lowest-track rule (datamap).
  2. phase: phi = 0 at track A touchdown; cycle from the loop (Oswin 24 video frames). Every channel is fitted with a
     periodic least-squares Fourier series (K harmonics) over the NON-uniform key times -> denoised, re-timed to 16
     EQUAL phase cells (the engine advances every heavy/robe cell by ds/8 - uneven video gaps were Oswin's slide source).
  3. symmetrise (default): near leg(phi) = mean(A(phi), B(phi+0.5)), far = near shifted half a cycle; body channels keep
     only the even harmonics (one bob per step). --asym keeps the traced A/B difference.
  4. personality transfer (RETARGET[...]['personality']): lean = target mean + amp x (traced lean - its mean), neck/head,
     hip = traced mean (L x target leg) + raise + bob scaled to bob_px with its dip moved to dip_phase, pelvis twist /
     chest counter / chest open (the trace has no yaw), swing-foot lift scale.
  5. legs: traced angles on the target's fitted proportions (fit.fit), then each STANCE leg is re-solved by IK so its toe
     tip sits on the floor and retreats exactly step/8 per cell (stance windows from the traced contacts; foot pitch from
     the class stance profile); hip lowered in 0.5 px steps if a stance foot is out of reach; swing soles >= min_clear.
  6. arms + weapon from carry3d (carry_arms, chest_lock_ref / lock_grip / two_hand, carry_props): the target's OWN carry,
     the sample's arms are not used (they hold another weapon).
  7. render 16 guides (joints) + plain, pack 2 strips of 8 x 384 (3072x1024, hip x=192, floor 870) like the video16
     deliveries, GIFs, contact sheet; run checks.py weapon / elbow / second-hand / stability / face checks + own foot,
     floor, silhouette and personality metrics -> OUT_DIR/report.json + report.txt.
"""
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

REPO = '/home/user/pixel-management'
HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(os.path.dirname(HERE), 'datamap', 'data')
sys.path.insert(0, os.path.join(REPO, 'tools/mannequin3d'))
import build  # noqa: E402
import checks  # noqa: E402
import fit as fitmod  # noqa: E402
import motions as M  # noqa: E402
from common import load_carry, sheet_scale, font  # noqa: E402
from render import Camera, project_joints, SLOT_W, SLOT_H, FLOOR, MAGENTA  # noqa: E402
from rig import fk, full_pose, leg_ik, sole_y  # noqa: E402

YAW = 15.0
COSY = math.cos(math.radians(YAW))
N = 16
K_HARM = 4
STANCE_KNEE_MIN = 10.0

SAMPLES = {
    'oswin': {'file': 'oswin-v1-trace.json', 'loop': 88, 'cycle': 24, 'class': 'run_heavy',
              'sheet_png': 'assets/art/sheets/sheet_hero_oswin.png'},
    'seraphine': {'file': 'seraphine-v3-trace.json', 'loop': 261, 'cycle': 46, 'class': 'run_robe',
                  'sheet_png': 'assets/art/sheets/sheet_hero_seraphine.png'},
    'kai': {'file': 'kai-v4-trace.json', 'loop': 130, 'cycle': 18, 'class': 'run_light',
            'sheet_png': 'assets/art/sheets/sheet_hero_kai.png'},
}
ALIAS = {'pelvis': 'hip', 'grip': 'near_hand', 'bow_hand': 'far_hand', 'free_hand': 'far_hand'}

# per-target retarget spec (would live in carry3d.json as a `retarget` block). Personality values are the TARGET's
# own (carry3d personality notes), not offsets on the sample: what the sample contributes is the timing, the leg
# trajectories and the shape of the bob / lean curves.
RETARGET = {
    'lancer': {
        'sample': 'oswin', 'registered_step_px': 160.05,
        'personality': {
            'why': 'Roderick (carry3d lancer): proud UPRIGHT knight, chin up, dips ~11 px into each footfall then rises '
                   'slowly, square locked trunk (pelvis 3 / chest 1.5), lance locked low in both hands. Oswin (the '
                   'sample) is the opposite: rounded forward lean, low level hips, rolling shoulders (6/4).',
            'lean_mean': 2.0, 'lean_amp': 0.5, 'neck_up': 3.0, 'head_pitch': 0.0,
            'hip_raise_px': 4.0, 'bob_px': 11.0, 'dip_phase': 0.125,
            'pelvis_twist': 3.0, 'chest_counter': 1.5, 'swing_lift': 0.85, 'min_clear_px': 4.0},
        'sample_personality': {   # what the same knobs read on the sample itself (for the 'no personality' variant)
            'lean_amp': 1.0, 'neck_up': -3.0, 'head_pitch': 2.0, 'hip_raise_px': 0.0, 'bob_px': None, 'dip_phase': None,
            'pelvis_twist': 6.0, 'chest_counter': 4.0, 'swing_lift': 1.0, 'min_clear_px': 4.0},
    },
    'astel': {
        'sample': 'seraphine', 'registered_step_px': 144.51,
        'personality': {
            'why': 'Astel (carry3d astel): upright hurried scholar, 1-2 deg LESS lean than the robe class (~5-6), hips ~2 px '
                   'higher, head pushed forward (neck), hips roll (twist 6), staff upright in the near hand, free hand pumps '
                   'low. Seraphine (the sample) leans ~15 deg in the video, hips low and soft.',
            'lean_mean': 6.0, 'lean_amp': 0.6, 'neck_up': -5.0, 'head_pitch': 0.0,
            'hip_raise_px': 6.0, 'bob_px': 8.0, 'dip_phase': 0.125,
            'pelvis_twist': 6.0, 'chest_counter': 3.0, 'swing_lift': 1.0, 'min_clear_px': 4.0},
        'sample_personality': {
            'lean_amp': 1.0, 'neck_up': -2.0, 'head_pitch': 2.0, 'hip_raise_px': 0.0, 'bob_px': None, 'dip_phase': None,
            'pelvis_twist': 6.0, 'chest_counter': 2.0, 'swing_lift': 1.0, 'min_clear_px': 4.0},
    },
}


# ---------------------------------------------------------------- 1. trace channels
def abs_down(a, b):
    v = b - a
    return math.degrees(math.atan2(v[0] / COSY, v[1]))


def abs_up(a, b):
    v = b - a
    return math.degrees(math.atan2(v[0] / COSY, -v[1]))


def load_trace(name):
    S = SAMPLES[name]
    d = json.load(open(os.path.join(DATA, S['file'])))
    cx, cy, cw, ch = d['raw_crop_xywh']
    s = cw / d['trace_size_wh'][0]
    floor_t = (d['raw_floor_y_approx'] - cy) / s
    recs = d['records']
    J = [{ALIAS.get(k, k): np.array(v, float) for k, v in r['joints'].items()} for r in recs]
    seg = lambda a, b: float(np.hypot(*(a - b)))
    L = float(np.median([max(seg(j['hip'], j['A_knee']) + seg(j['A_knee'], j['A_ankle']),
                             seg(j['hip'], j['B_knee']) + seg(j['B_knee'], j['B_ankle'])) for j in J]))
    rows = []
    for r, j in zip(recs, J):
        row = {'n': r['n'], 'hipL': (floor_t - j['hip'][1]) / L, 'lean': abs_up(j['hip'], j['neck']),
               'touch': r['raw_silhouette_bottom_y'] >= d['raw_floor_y_approx'] - 3}
        for t in 'AB':
            row[t + '_th'] = abs_down(j['hip'], j[t + '_knee'])
            row[t + '_sh'] = abs_down(j[t + '_knee'], j[t + '_ankle'])
            row[t + '_ft'] = abs_down(j[t + '_ankle'], j[t + '_toe']) - 90.0
            row[t + '_toex'] = (j[t + '_toe'][0] - j['hip'][0]) / L
            row[t + '_clear'] = (floor_t - max(j[t + '_ankle'][1], j[t + '_toe'][1])) / L
            row[t + '_ankx'] = (j[t + '_ankle'][0] - j['hip'][0]) / L
            row[t + '_ankh'] = (floor_t - j[t + '_ankle'][1]) / L
        rows.append(row)
    m = [min(r['A_clear'], r['B_clear']) for r in rows]
    for r, mm in zip(rows, m):
        r['down'] = [t for t in 'AB' if r['touch'] and r[t + '_clear'] <= mm + 0.035]
    return d, rows, L, floor_t


def stance_windows(rows, S):
    """touchdown / lift-off per track as video-frame times (midpoints between the last off key and the first on key)"""
    ns = [r['n'] for r in rows]
    cyc = S['cycle']
    out = {}
    for t in 'AB':
        on = [t in r['down'] for r in rows]
        n_ = len(rows)
        tds = [i for i in range(n_) if on[i] and not on[i - 1]]
        los = [i for i in range(n_) if on[i] and not on[(i + 1) % n_]]
        if len(tds) != 1 or len(los) != 1:
            raise SystemExit(f'track {t}: expected one stance window, got td {tds} lo {los}')
        i, k = tds[0], los[0]
        prev_n = ns[i - 1] - (cyc if i == 0 else 0)
        nxt_n = ns[(k + 1) % n_] + (cyc if k == n_ - 1 else 0)
        td = 0.5 * (prev_n + ns[i])
        lo = 0.5 * (ns[k] + nxt_n)
        dur = (lo - td) % cyc
        out[t] = {'td': td, 'lo': lo, 'dur_frames': dur, 'duty': dur / cyc}
    return out


# ---------------------------------------------------------------- 2. periodic fit
def fourier_fit(t, y, K=K_HARM):
    """least-squares periodic series (period 1) through samples at times t -> callable"""
    t = np.asarray(t, float)
    cols = [np.ones_like(t)]
    for h in range(1, K + 1):
        cols += [np.cos(2 * np.pi * h * t), np.sin(2 * np.pi * h * t)]
    A = np.stack(cols, 1)
    c, *_ = np.linalg.lstsq(A, np.asarray(y, float), rcond=None)

    def f(x, even_only=False):
        x = np.asarray(x, float)
        v = np.full_like(x, c[0])
        for h in range(1, K + 1):
            if even_only and h % 2:
                continue
            v = v + c[2 * h - 1] * np.cos(2 * np.pi * h * x) + c[2 * h] * np.sin(2 * np.pi * h * x)
        return v
    resid = np.asarray(y) - f(t)
    f.rms = float(np.sqrt(np.mean(resid ** 2)))
    return f


# ---------------------------------------------------------------- 3-6. build the 16 poses
def stance_pitch(spec, u):
    """class stance foot-pitch profile mapped onto a stance fraction u in [0, 1]"""
    st = spec['stance']
    sp = spec['stance_pitch']
    return float(np.interp(u * st[-1], st, sp))


def build_poses(target, step_mode='sample', use_personality=True, asym=False, log=print):
    R = RETARGET[target]
    S = SAMPLES[R['sample']]
    carry = dict(load_carry()[target])
    sid = carry['sheet']
    P, rep, _ = fitmod.fit(sid, YAW, override=carry.get('fit_override'))
    Lt = P['thigh'] + P['shin']
    scale = sheet_scale(sid)
    spec = M.gait_spec(carry['gait'], scale, M.leg_factor(P))
    cam = Camera(yaw=YAW)
    d, rows, Ltr, floor_t = load_trace(R['sample'])
    win = stance_windows(rows, S)
    cyc = S['cycle']
    t0 = win['A']['td']
    tt = np.array([((r['n'] - t0) / cyc) % 1.0 for r in rows])
    seq = ''.join('D' if len(r['down']) == 2 else (r['down'][0] if r['down'] else '.') for r in rows)
    log(f"sample {R['sample']}: trace leg L {Ltr:.1f} trace px; contacts {seq}; A td {win['A']['td']} lo "
        f"{win['A']['lo']} duty {win['A']['duty']:.3f}; B td {win['B']['td']} lo {win['B']['lo']} duty {win['B']['duty']:.3f}")
    log(f"key phases (phi, A touchdown = 0): {' '.join(f'{x:.3f}' for x in tt)}  gaps (video frames): "
        f"{[rows[(i + 1) % 16]['n'] - rows[i]['n'] for i in range(16)]}")

    # implied planted-toe travel (L per cycle) per track from a regression inside each stance window
    slopes = []
    for t in 'AB':
        ph = []
        for r, x in zip(rows, tt):
            if t in r['down']:
                ph.append((((r['n'] - win[t]['td']) / cyc) % 1.0, r[t + '_toex']))
        ph = np.array(ph)
        if len(ph) >= 3:
            slopes.append(float(np.polyfit(ph[:, 0], ph[:, 1], 1)[0]))
    step_L = float(np.mean([-s for s in slopes])) / 2.0
    step_sample = step_L * Lt
    step_reg = R['registered_step_px']
    step = {'sample': step_sample, 'registered': step_reg}.get(step_mode)
    if step is None:
        step = float(step_mode)
    log(f"planted toe travel: {[round(-s, 3) for s in slopes]} L/cycle -> step {step_L:.3f} L = {step_sample:.1f} src px "
        f"= {step_sample * scale:.1f} game px on {sid} (leg {Lt:.1f}); registered {step_reg} src = {step_reg * scale:.1f} game;"
        f" USING {step_mode}: {step:.1f} src = {step * scale:.1f} game px (runStride)")

    # fits
    F = {}
    chans = ['hipL', 'lean'] + [t + c for t in 'AB' for c in ('_th', '_sh', '_ft', '_toex', '_ankx', '_ankh')]
    for c in chans:
        F[c] = fourier_fit(tt, [r[c] for r in rows])
    log('fourier fit residual RMS (deg / L): ' + ', '.join(f'{c} {F[c].rms:.3f}' for c in chans))
    # where track B's touchdown falls relative to A's
    b_off = ((win['B']['td'] - t0) / cyc) % 1.0
    duty = 0.5 * (win['A']['duty'] + win['B']['duty'])
    log(f"B touchdown at phi {b_off:.3f} (ideal 0.5); symmetrised duty {duty:.3f} -> double support "
        f"{max(0.0, 2 * duty - 1):.3f}, flight {max(0.0, 1 - 2 * duty):.3f} of the cycle")

    phis = np.arange(N) / N

    def leg(c, phi, side):
        """near (N) leg channel value at phi: symmetrised A/B, far = near half a cycle later"""
        if asym:
            tr = 'A' if side == 'N' else 'B'
            return float(F[tr + c](phi if tr == 'A' else (phi - 0.5 + b_off) % 1.0))
        p = phi if side == 'N' else (phi - 0.5) % 1.0
        return float(0.5 * (F['A' + c](p) + F['B' + c]((p + b_off) % 1.0)))

    def body(c, phi):
        return float(F[c](phi, even_only=not asym))

    pz = R['personality'] if use_personality else dict(R['sample_personality'])
    lean_raw = np.array([body('lean', p) for p in phis])
    hipL = np.array([body('hipL', p) for p in phis])
    lean_mean = pz.get('lean_mean', float(lean_raw.mean())) if use_personality else float(lean_raw.mean())
    lean_scr = lean_mean + pz['lean_amp'] * (lean_raw - lean_raw.mean())
    # hip: mean from the trace (L x target leg) + raise; AC part scaled to bob_px, its dip moved to dip_phase
    fine = np.arange(400) / 400
    hip_f = np.array([body('hipL', p) for p in fine])
    ac_f = (hip_f - hip_f.mean()) * Lt
    p2p = float(ac_f.max() - ac_f.min())
    dip_src = float(fine[int(np.argmin(ac_f[:200]))])        # first-step dip (even harmonics -> repeats at +0.5)
    k_bob = (pz['bob_px'] / p2p) if pz.get('bob_px') else 1.0
    shift = (pz['dip_phase'] - dip_src) if pz.get('dip_phase') is not None else 0.0
    hip_h = []
    for p in phis:
        ac = float(np.interp((p - shift) % 1.0, fine, ac_f, period=1.0))
        hip_h.append(hip_f.mean() * Lt + pz.get('hip_raise_px', 0.0) + k_bob * ac)
    log(f"hip: traced mean {hip_f.mean():.3f} L -> {hip_f.mean() * Lt:.1f} src px on the target; traced bob {p2p:.1f} px "
        f"(target leg) with its dip at phi {dip_src:.3f}; personality: raise {pz.get('hip_raise_px', 0)} px, bob x{k_bob:.2f}"
        f" -> {p2p * k_bob:.1f} px, dip moved {shift:+.3f} cycle")
    log(f"lean (screen): traced {lean_raw.min():.1f}..{lean_raw.max():.1f} mean {lean_raw.mean():.1f} -> "
        f"{lean_scr.min():.1f}..{lean_scr.max():.1f}")

    sq = YAW if spec.get('screen_mirror') else 0.0
    cc = pz.get('chest_counter', spec['chest_counter'])
    tw = pz.get('pelvis_twist', spec['pelvis_twist'])
    # stance toe targets: mid-stance toe x from the trace (symmetrised), travel = 2 x step per cycle
    mid_x = []
    for t in 'AB':
        xs = [(((r['n'] - win[t]['td']) / cyc) % 1.0, r[t + '_toex']) for r in rows if t in r['down']]
        xs = np.array(xs)
        # intercept at mid-stance with the slope fixed to the traced one
        mid_x.append(float(np.mean(xs[:, 1] + (np.polyfit(xs[:, 0], xs[:, 1], 1)[0]) * (win[t]['duty'] / 2 - xs[:, 0]))))
    x_mid = float(np.mean(mid_x)) * Lt
    log(f"mid-stance toe x: traced {[round(v, 3) for v in mid_x]} L -> {x_mid:.1f} src px ahead of the hip column")

    # ---- legs by FOOT PATH (effector retarget): the traced ankle path (hip-relative screen x, height above the floor,
    # foot pitch) - x scaled about mid-stance by k_x = step / sample step (so the stance travel is exactly the chosen
    # stride), height x target leg x swing_lift; stance cells use the exact planted-toe rule; the swing path is offset
    # with a smoothstep so it starts at the stance lift-off ankle and ends at the touchdown ankle (no pop when the stride
    # changes). Knees come from IK (the trace's own knee angles are only reported).
    k_x = step / (step_L * Lt)
    def leg_ch(c, phi):
        return leg(c, phi, 'N')
    ft_mid = leg_ch('_ft', duty / 2)
    axm = leg_ch('_ankx', duty / 2)
    log(f"foot path: k_x {k_x:.3f} (stride {step:.1f} / sample {step_L * Lt:.1f} src px); foot-pitch bias {ft_mid:+.1f} deg "
        f"(traced pitch at mid-stance, removed); swing lift x{pz.get('swing_lift', 1.0)}")

    def body_pose(i_phi):
        phi = i_phi
        ls = lean_mean + pz['lean_amp'] * (body('lean', phi) - lean_raw.mean())
        ac = float(np.interp((phi - shift) % 1.0, fine, ac_f, period=1.0))
        L = ls * 1.2
        pose = {'hip_h': hip_f.mean() * Lt + pz.get('hip_raise_px', 0.0) + k_bob * ac,
                'pelvis_pitch': L * 0.5, 'spine_pitch': L * 0.35, 'chest_pitch': L * 0.35,
                'pelvis_yaw': carry.get('pelvis_yaw', 0.0) - sq - tw * math.cos(2 * math.pi * phi),
                'chest_yaw': carry.get('chest_open', 30.0) + sq + cc * math.cos(2 * math.pi * phi) * 2,
                'head_pitch': pz.get('head_pitch', spec['head_pitch']), 'abd_N': 0.0, 'abd_F': 0.0,
                'shoulder_N': 0.0, 'shoulder_F': 0.0, 'elbow_N': 20.0, 'elbow_F': 20.0}
        for _ in range(4):
            B = fk(P, pose)
            cam.fit(B)
            J = project_joints(B, cam, ['hip', 'neck0'])
            got = math.degrees(math.atan2(J['neck0'][0] - J['hip'][0], -(J['neck0'][1] - J['hip'][1])))
            err = ls - got
            for kk, w in (('pelvis_pitch', 0.5), ('spine_pitch', 0.35), ('chest_pitch', 0.35)):
                pose[kk] += err * w / 1.2
        Ltot = pose['pelvis_pitch'] + pose['spine_pitch'] + pose['chest_pitch']
        pose['neck_pitch'] = -Ltot * 0.5 - pz.get('neck_up', 0.0)
        return pose

    def scr_of(body_, pt):
        hip = body_.joints['hip']
        v = pt - hip
        return COSY * v[0] - math.sin(math.radians(YAW)) * v[2]

    def stance_ankle(pose, side, u):
        """solve the stance leg at stance fraction u -> (thigh, knee, ankle, ok, ankle screen x, ankle height, pitch)"""
        tip = x_mid - 2.0 * step * duty * (u - 0.5)
        pitch = stance_pitch(spec, u)
        th, kn, an, ok = M._solve_stance(P, pose, side, tip, pitch, cam, mirror=True)
        q = dict(pose)
        q['thigh_' + side], q['knee_' + side], q['ankle_' + side] = th, kn, an
        Bq = fk(P, q)
        ank = Bq.joints['ank' + side]
        return th, kn, an, ok, scr_of(Bq, ank), float(ank[1]), pitch

    def raw_swing(phi):
        """traced (scaled) near-leg ankle target at phase phi: screen x rel hip, height, pitch"""
        x = Lt * (axm + k_x * (leg_ch('_ankx', phi) - axm))
        h = Lt * leg_ch('_ankh', phi)
        pt = leg_ch('_ft', phi) - ft_mid
        return x, h, pt
    # boundary offsets (near leg; far = same shifted half a cycle - symmetrised): lift-off at duty, touchdown at 1.0
    bp_lo, bp_td = body_pose(duty), body_pose(0.0)
    _, _, _, _, x_lo, h_lo, p_lo = stance_ankle(bp_lo, 'N', 1.0)
    _, _, _, _, x_td, h_td, p_td = stance_ankle(bp_td, 'N', 0.0)
    rx_lo, rh_lo, rp_lo = raw_swing(duty)
    rx_td, rh_td, rp_td = raw_swing(0.0)
    d_lo = (x_lo - rx_lo, h_lo - rh_lo, p_lo - rp_lo)
    d_td = (x_td - rx_td, h_td - rh_td, p_td - rp_td)
    log(f"swing path boundary offsets (x px, h px, pitch deg): lift-off {tuple(round(v, 1) for v in d_lo)}, touchdown "
        f"{tuple(round(v, 1) for v in d_td)} -> blended out with a smoothstep over the swing")
    ankh_floor = min(h_lo, h_td)

    poses, metas = [], []
    for i, phi in enumerate(phis):
        pose = body_pose(phi)
        meta = {'phi': float(phi), 'stance': [], 'reached': True, 'hip_lowered': 0.0, 'ik_dthigh': {}, 'ik_dknee': {}}
        traced = {s: (leg('_th', phi, s), max(0.0, leg('_th', phi, s) - leg('_sh', phi, s))) for s in 'NF'}

        def solve():
            ok_all, st = True, []
            for side, off in (('N', 0.0), ('F', 0.5)):
                ph = (phi - off) % 1.0
                u = ph / duty
                if u <= 1.0 + 1e-9:
                    th, kn, an, ok, *_ = stance_ankle(pose, side, u)
                    st.append(side)
                else:
                    w = (ph - duty) / (1.0 - duty)
                    sm = w * w * (3 - 2 * w)
                    x, h, pt = raw_swing(ph)
                    x += (1 - sm) * d_lo[0] + sm * d_td[0]
                    h += (1 - sm) * d_lo[1] + sm * d_td[1]
                    pt += (1 - sm) * d_lo[2] + sm * d_td[2]
                    # swing lift: scale the height above the planted-ankle height, then keep the sole >= min_clear
                    h = ankh_floor + (h - ankh_floor) * pz.get('swing_lift', 1.0)
                    Bq = fk(P, pose)
                    hipj = Bq.joints['H' + side]
                    ank = np.array([M._foot_world_x(Bq, side, x, cam, True), h, hipj[2]])
                    so = sole_y(ank, pt, P)
                    if so < pz.get('min_clear_px', 4.0):
                        ank[1] += pz.get('min_clear_px', 4.0) - so
                    th, kn, ok = leg_ik(P, hipj[:2], ank[:2])
                    an = pt - (th - kn)
                pose['thigh_' + side], pose['knee_' + side], pose['ankle_' + side] = th, kn, an
                ok_all &= ok
            return st, ok_all
        for _ in range(17):
            st, ok = solve()
            if ok:
                break
            pose['hip_h'] -= 0.5
            meta['hip_lowered'] += 0.5
        # a planted leg keeps >= STANCE_KNEE_MIN of knee bend (checks.py rule): lower the hip up to 4 px for it
        k_low = 0.0
        while ok and st and min(pose['knee_' + s_] for s_ in st) < STANCE_KNEE_MIN and k_low < 4.0:
            pose['hip_h'] -= 0.5
            k_low += 0.5
            st, ok = solve()
        meta['hip_lowered'] += k_low
        meta['stance'], meta['reached'] = st, ok
        for side in 'NF':
            meta['ik_dthigh'][side] = pose['thigh_' + side] - traced[side][0]
            meta['ik_dknee'][side] = pose['knee_' + side] - traced[side][1]
        M.carry_arms(pose, carry, phi)
        poses.append(pose)
        metas.append(meta)

    # weapon: the target's own carry (two-handed lock or one-handed sway)
    rows8 = [(p, m) for p, m in zip(poses, metas)]
    ref = M.chest_lock_ref(P, rows8, carry, cam)
    for pose, meta in zip(poses, metas):
        phi = meta['phi']
        if ref is not None:
            props = M.carry_props(carry, phi, M.LOCK_LEAN_GAIN * (M._lean_total(pose) - ref[1]))
            M.lock_grip(P, pose, ref, props, cam)
        else:
            props = M.carry_props(carry, phi)
        M.two_hand(P, pose, carry, props, cam)
        meta['props'] = props
    ctx = {'P': P, 'rep': rep, 'carry': carry, 'spec': spec, 'cam': cam, 'scale': scale, 'step': step,
           'step_sample': step_sample, 'step_reg': step_reg, 'duty': duty, 'x_mid': x_mid, 'Lt': Lt, 'win': win,
           'seq': seq, 'lean_scr': lean_scr, 'hip_h': hip_h, 'sid': sid, 'pz': pz}
    return poses, metas, ctx


# ---------------------------------------------------------------- 7. render + checks
def phase_name(phi, duty):
    u = phi % 0.5
    if u < 1e-9:
        return 'contact'
    if u <= duty - 0.5 + 1e-9:
        return 'double'
    if u < 0.5 * duty + 0.05:
        return 'down'
    return 'push/passing' if u < 0.35 else 'reach'


def render_all(poses, metas, ctx, out, tag, write=True):
    P, cam, spec = ctx['P'], ctx['cam'], ctx['spec']
    robes = [None] * N
    if ctx['carry'].get('robe'):
        robes = M.robe_hems(spec, P, [fk(P, p) for p in poses], cam)
    guides, plains, masks, bodies, recs = [], [], [], [], []
    for i, (pose, meta) in enumerate(zip(poses, metas)):
        body, img, m = build.render_frame(P, pose, cam, meta['props'], robes[i])
        _, imp, _ = build.render_frame(P, pose, cam, meta['props'], robes[i], joints=False, ground=False)
        meta2 = dict(meta, frame=f'V{i + 1}', strip='a' if i < 8 else 'b', slot=i % 8 + 1,
                     phase=phase_name(meta['phi'], ctx['duty']))
        rec = build.frame_record(body, cam, m, {'gait': spec['gait']}, meta2, pose, 0)
        rec['stance_sides'] = meta['stance']
        rec['ik_dthigh'] = {k: round(v, 1) for k, v in meta['ik_dthigh'].items()}
        rec['ik_dknee'] = {k: round(v, 1) for k, v in meta['ik_dknee'].items()}
        rec['hip_lowered'] = meta['hip_lowered']
        J = project_joints(body, cam, ['hip', 'toetipN', 'toetipF'])
        rec['toetip_scr'] = {s: round(J['toetip' + s][0] - J['hip'][0], 2) for s in 'NF'}
        guides.append(img)
        plains.append(imp)
        masks.append(m)
        bodies.append(body)
        recs.append(rec)
    if write:
        for nm, ims in (('guide', guides), ('plain', plains)):
            for h, sl in (('a', ims[:8]), ('b', ims[8:])):
                s = Image.new('RGB', (SLOT_W * 8, SLOT_H), MAGENTA)
                for k, im in enumerate(sl):
                    s.paste(im, (k * SLOT_W, 0))
                s.save(os.path.join(out, f'{tag}_{nm}_{h}.png'))
    return guides, plains, masks, bodies, recs


def symdiff(a, b):
    return float((a ^ b).sum()) / max(1, float((a | b).sum()))


def own_checks(recs, masks, ctx):
    out = {}
    step, scale = ctx['step'], ctx['scale']
    # planted toe: same foot, consecutive cells both in stance -> screen toe x must drop by step/8 (engine moves ds/8)
    dev = []
    for i in range(N):
        j = (i + 1) % N
        for s in 'NF':
            if s in recs[i]['stance_sides'] and s in recs[j]['stance_sides']:
                d = recs[i]['toetip_scr'][s] - recs[j]['toetip_scr'][s]
                dev.append((f"V{i + 1}->V{j + 1} {s}", round(d, 2), round((d - step / 8) * scale, 2)))
    out['planted_toe_retreat_src_px'] = [x[1] for x in dev]
    out['planted_toe_slip_game_px'] = [x[2] for x in dev]
    out['planted_pairs'] = [x[0] for x in dev]
    out['max_abs_slip_game_px'] = max(abs(x[2]) for x in dev) if dev else None
    sole = []
    for r in recs:
        for s in r['stance_sides']:
            sole.append(r['sole_px'][s])
    out['stance_sole_px_above_floor'] = [min(sole), max(sole)] if sole else None
    sw = [r['sole_px'][s] for r in recs for s in 'NF' if s not in r['stance_sides']]
    out['swing_sole_px'] = [min(sw), max(sw)] if sw else None
    out['airborne_cells'] = [r['frame'] for r in recs if not r['stance_sides']]
    out['double_support_cells'] = [r['frame'] for r in recs if len(r['stance_sides']) == 2]
    out['hip_height_px'] = [r['hip_height_px'] for r in recs]
    out['bob_px'] = round(max(out['hip_height_px']) - min(out['hip_height_px']), 1)
    out['lean_deg'] = [r['lean_deg'] for r in recs]
    out['head_top_px'] = [r['head_top_px'] for r in recs]
    out['head_bob_px'] = max(out['head_top_px']) - min(out['head_top_px'])
    out['knee_flex'] = {s: [r['knee_flex_deg'][s] for r in recs] for s in 'NF'}
    out['ik_dthigh_deg'] = {s: [r['ik_dthigh'][s] for r in recs] for s in 'NF'}
    out['ik_dthigh_stance_absmax'] = max(abs(r['ik_dthigh'][s]) for r in recs for s in r['stance_sides'])
    out['ik_dthigh_stance_median'] = float(np.median([abs(r['ik_dthigh'][s]) for r in recs for s in r['stance_sides']]))
    out['hip_lowered_px'] = [r['hip_lowered'] for r in recs]
    sd = [symdiff(masks[i], masks[(i + 1) % N]) for i in range(N)]
    out['silhouette_symdiff_neighbours_pct'] = [round(100 * v, 1) for v in sd]
    out['silhouette_seam_pct'] = round(100 * sd[-1], 1)
    out['silhouette_min_max_pct'] = [round(100 * min(sd), 1), round(100 * max(sd), 1)]
    out['all_cells_distinct'] = all(v > 0.01 for v in sd)
    out['mirror_a_vs_b_pct'] = [round(100 * symdiff(masks[i], masks[i + 8]), 1) for i in range(8)]
    return out


def gif(frames, path, ms):
    frames[0].save(path, save_all=True, append_images=frames[1:], duration=ms, loop=0, disposal=2)


def crop_slot(im):
    return im.crop((0, 300, SLOT_W, 900))


def game_size(im, scale, x=1):
    c = crop_slot(im)
    w, h = c.size
    g = c.resize((max(1, round(w * scale)), max(1, round(h * scale))), Image.Resampling.BOX)
    return g.resize((g.width * x, g.height * x), Image.Resampling.NEAREST) if x > 1 else g


def main():
    target = sys.argv[1]
    out = sys.argv[2]
    stride = 'sample'
    if '--stride' in sys.argv:
        stride = sys.argv[sys.argv.index('--stride') + 1]
    use_pz = '--no-personality' not in sys.argv
    asym = '--asym' in sys.argv
    tag = sys.argv[sys.argv.index('--tag') + 1] if '--tag' in sys.argv else 'run16'
    os.makedirs(out, exist_ok=True)
    lines = []

    def log(s):
        s = s.replace('np.float64(', '(')
        print(s)
        lines.append(s)
    log(f'retarget16: {target} <- {RETARGET[target]["sample"]}  stride={stride} personality={use_pz} asym={asym}')
    poses, metas, ctx = build_poses(target, stride, use_pz, asym, log)
    guides, plains, masks, bodies, recs = render_all(poses, metas, ctx, out, tag)
    names = [r['frame'] for r in recs]
    res = []
    res += checks.weapon_checks('', names, bodies)
    res += checks.elbow_checks(recs, bodies, ctx['cam'])
    res += checks.second_hand_checks(recs)
    res += checks.weapon_stability(recs, ctx['carry'])
    res += checks.face_checks_gait(recs)
    for lv, msg in res:
        log(f'  [{lv}] {msg}')
    oc = own_checks(recs, masks, ctx)
    for k, v in oc.items():
        log(f'  {k}: {v}')
    ms = 50
    gif([crop_slot(g) for g in guides], os.path.join(out, f'{tag}_guide.gif'), ms * 2)
    gif([game_size(p, ctx['scale'] * 1.5, 1) for p in plains], os.path.join(out, f'{tag}_game_x1.gif'), ms)
    gif([game_size(p, ctx['scale'] * 1.5, 3) for p in plains], os.path.join(out, f'{tag}_game_x3.gif'), ms)
    # contact sheet: 16 guides (half size) with labels
    cw, chh = SLOT_W // 2, 300
    sheet = Image.new('RGB', (cw * 8, (chh + 22) * 2), (40, 40, 48))
    dr = ImageDraw.Draw(sheet)
    for i, g in enumerate(guides):
        c = crop_slot(g).resize((cw, chh), Image.Resampling.BOX)
        x, y = (i % 8) * cw, (i // 8) * (chh + 22)
        sheet.paste(c, (x, y + 22))
        r = recs[i]
        st = '+'.join(r['stance_sides']) or 'air'
        dr.text((x + 4, y + 3), f"{r['frame']} phi {metas[i]['phi']:.3f} {st}", fill=(230, 230, 230), font=font(12))
    sheet.save(os.path.join(out, f'{tag}_contact.png'))
    rep = {'target': target, 'sample': RETARGET[target]['sample'], 'stride_mode': stride, 'personality': use_pz,
           'asym': asym, 'step_src_px': round(ctx['step'], 2), 'runStride_game_px': round(ctx['step'] * ctx['scale'], 2),
           'step_sample_src_px': round(ctx['step_sample'], 2), 'step_registered_src_px': ctx['step_reg'],
           'duty': round(ctx['duty'], 3), 'contacts_trace': ctx['seq'], 'checks': [[lv, m] for lv, m in res],
           'own': oc, 'personality_used': ctx['pz'],
           'poses': [{k: round(v, 2) for k, v in full_pose(p).items() if isinstance(v, (int, float))} for p in poses],
           'frames': recs}
    json.dump(rep, open(os.path.join(out, f'{tag}_report.json'), 'w'), indent=1, default=float)
    open(os.path.join(out, f'{tag}_report.txt'), 'w').write('\n'.join(lines) + '\n')


if __name__ == '__main__':
    main()
