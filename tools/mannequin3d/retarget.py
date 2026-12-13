"""16-cell run guides from a finished VIDEO run (plan docs/plans/2026-11-30_video_sample_runs.md, owner 2026-11-30:
pilot with Astel): drive the character's own fitted 3D mannequin with a sample's rhythm and the character's personality.

  python3 tools/mannequin3d/retarget.py astel --out DIR            # guides, pose.json, panels, checks -> DIR
  python3 tools/mannequin3d/retarget.py felix --out DIR --vs astel # + an explicit comparison
  python3 tools/mannequin3d/request.py sheet/hero/astel --cells 16 --out DIR   # the same as a request folder

What comes from where:
  sample (art/requests/gait/samples, samples.py)  contact timing (duty, touchdown / lift-off phases), the SHAPE of the
          foot path (toe x and clearance over the swing), the bob and the lean curves. Never raw joint angles (another
          body and another stride: copied angles slide the feet) and never pixels.
  the character (specs/carry3d.json)  the body (fit.py on the accepted idle drawing), the carry (props, weapon hands,
          two-handed lock, robe), the weapon wrist range, and a `retarget` block:
            sample   the primary sample (default: the class's - light kai, heavy oswin, robe seraphine); its contact
                     windows are kept whatever is blended
            blend    {group: {other sample: weight}} for the groups legs / body / arms - e.g. {"legs": {"oswin": 0.35}}
                     = legs 65% primary + 35% oswin (Fourier curves summed, all aligned on the near touchdown)
            knobs    personality, RELATIVE TO THE SAMPLE (KNOBS below: neutral = 0 for an add, 1 for a scale)
  the registered sheet (assets/art/manifest.json)  the runStride (step px) - kept, so the unit's ground speed in battle
          does not change (stride knob != 1 is a preview only: request.py refuses it); the cadence (16 cells at half
          the registered 8-cell ms).

How the 16 poses are made (n cells at equal phase steps, cell 1 = near touchdown, cell 9 = far touchdown):
  1. curves = the blend; bob = the sample's head-height curve (the traced hip is inferred under cloth) x bob; lean = the
     sample's screen lean + lean_add with its oscillation x lean_osc. The lean is CALIBRATED: the rig's lean gain is
     solved so the rendered screen lean (hip -> neck base) has exactly that mean.
  2. hip height = the height that keeps the sample's stance knee bend on this body + hip_add + the bob.
  3. STANCE legs by IK: the toe tip on the floor, retreating exactly step/(n/2) a cell on screen (16 cells: step/8 -
     the engine moves the unit ds/8 a cell), foot pitch from the sample's foot curve (heel rise at push-off). A foot
     out of reach lowers that cell's hip 0.5 px at a time (<= LOWER_MAX), a stance knee under STANCE_KNEE_MIN too
     (<= KNEE_LOWER_MAX) - both reported (pass rule: <= HIP_LOWER_PASS px).
  4. SWING legs by target: the sample's toe path re-mapped between this stride's lift-off and touchdown points (no
     snap at either end), clearance = the sample's x knee_lift + a heel_kick bump, sole >= MIN_CLEAR_PX.
  5. arms: weapon hands from carry3d over the class arm table (motions.carry_arms, props, chest lock, two_hand -
     motions.py unchanged: wrist 0..120 to the forearm, rigid weapons); FREE hands from the blended traced arm x
     arm_swing + arm_offset (+ elbow_add).
  6. robe (carry `robe`): the hem follows the legs (motions.robe_hems); ROBE RULE (owner: the hem must not be pierced by
     the feet): a swing foot that shows outside the robe above its hem has its heel kick - the lift above the minimum
     clearance (the sample's clearance x knee_lift + heel_kick) - cut in that cell (x KICK_STEPS) until it stays inside;
     what is left is a FAIL. Measured against the lagged cloth path; the drawn robe then also WRAPS the legs (owner
     2026-11-30: legs never pierce the robe - rig.wrap_rings: pushed out over the swing knee and by the trailing shin, the
     hem push spread over the cells), checked by checks.leg_robe_check (carry `robe_split`: an explicit split-robe
     exception, WARN and no wrap).
Checks (each OK / WARN / FAIL): checks.gait_checks (16-cell aware: floor, planted toe retreat, IK, stance knee >= 10,
mirror halves, band, feet, hands, weapon wrist / rigid / face, robe), plus the plan's draft pass rules: planted-toe slip
<= SLIP_PASS game px, hip lowered <= HIP_LOWER_PASS px, neighbour silhouette change <= NEIGHBOUR_MAX %, the seam change
<= the largest change inside the cycle, the robe rule, stride = registered; and distinctness (distinct.py): vs the
sample alone, personality on / off, every same-class character with a `retarget` block (its motion on THIS body).
Nothing is written outside --out. Mannequin guides only: never game art (add_gait refuses them)."""
import argparse
import copy
import functools
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)

import build  # noqa: E402
import checks  # noqa: E402
import distinct  # noqa: E402
import fit as fitmod  # noqa: E402
import samples as S  # noqa: E402
from common import (CARRY_JSON, CELL, ANCHOR, load_carry, sheet_scale, game_cell, on_bg, save_gif, font)  # noqa: E402
from motions import (GAITS, gait_spec, leg_factor, carry_props, carry_arms, catmull_periodic, two_hand, lock_grip,  # noqa: E402
                     robe_hems, _solve_stance, _foot_world_x, LOCK_LEAN_GAIN, _lean_total, _scr,
                     personality as carry_personality)
from render import Camera, project_joints, SLOT_W, SLOT_H, MAGENTA, FLOOR  # noqa: E402
from rig import fk, full_pose, sole_y, toe_tip_offset, leg_ik  # noqa: E402

YAW, CHEST_OPEN = 15.0, 30.0
N_CELLS = 16
GROUPS = ('legs', 'body', 'arms')
CLASS_OF = {'run_light': 'light', 'run_heavy': 'heavy', 'run_robe': 'robe'}
PREFIX = {'light': 'run', 'heavy': 'heavy', 'robe': 'robe'}
# personality knobs, relative to the sample: name -> (neutral, meaning)
KNOBS = {
    'lean_add': (0.0, 'deg added to the sample\'s mean SCREEN lean (hip -> neck base; calibrated on this body)'),
    'lean_osc': (1.0, 'x the lean\'s swing around its mean'),
    'bob': (1.0, 'x the bob (the sample\'s head-height curve)'),
    'hip_add': (0.0, 'px the hips ride higher (+) / lower (-) than the sample\'s stance knee bend gives on this body'),
    'stride': (1.0, 'x the REGISTERED runStride - a preview only (request.py refuses != 1: battle ground speed)'),
    'knee_lift': (1.0, 'x the swing foot clearance'),
    'heel_kick': (0.0, 'px extra heel lift in the first 70% of the swing (the robe rule may cut the lift)'),
    'arm_swing': (1.0, 'x the free arm\'s swing (the traced arm of the sample)'),
    'arm_offset': (0.0, 'deg added to the free arm (upper and forearm; + = forward)'),
    'elbow_add': (0.0, 'deg more elbow bend on the free arm'),
    'twist_add': (0.0, 'deg added to the pelvis twist of the sample character (its carry3d personality / class table)'),
    'neck_add': (0.0, 'deg added to the neck_up of the sample character (+ = head back up, - = pushed forward)'),
}
NEUTRAL = {k: v[0] for k, v in KNOBS.items()}
RETARGET_KEYS = ('sample', 'blend', 'knobs', 'why', 'notes_ko', 'summary_ko')
STANCE_KNEE_MIN = 10.0
LOWER_MAX = 8.0
KNEE_LOWER_MAX = 4.0
MIN_CLEAR_PX = 4.0
KICK_STEPS = (1.0, 0.8, 0.6, 0.4, 0.2, 0.0, -0.2, -0.4, -0.6, -0.8)   # >= 0: x the lift; < 0: lift 0, toes-down x (1 + c)
PASS_VIS_MARGIN = 0.03         # the visible share aimed at above checks.py's (this estimate rasterizes the legs only)
PASS_DX, PASS_DX_MAX = 4, 16   # px: a swing foot hidden behind the planted leg is moved away from it in steps (build_motion)
PIERCE_ROWS = 8            # px a foot may show above the hem outside the robe (the 8-cell 3D robe guides at toe-off:
                           # class mage 5, seraphine 8, astel 10-11, hedgemage 16) - more = the foot pierces the hem
# the plan's draft pass rules (docs/plans/2026-11-30_video_sample_runs.md, 통과 기준(안))
SLIP_PASS = 0.5            # game px: planted toe retreat vs step/(n/2)
HIP_LOWER_PASS = 2.0       # px a cell's hip may be lowered to reach
NEIGHBOUR_MAX = 35.0       # % silhouette change between neighbouring cells
SEAM_TOL_PCT = 1.0         # the loop seam (last -> first) may exceed the largest change inside the cycle by this much: it
                           # is the mirror of the mid-cycle touchdown, which differs only by the near / far depth
NAMES = ['hip', 'neck0', 'head', 'headtop', 'kneeN', 'kneeF', 'ankN', 'ankF', 'toetipN', 'toetipF', 'heelN', 'heelF',
         'SN', 'SF', 'elbN', 'elbF', 'handN', 'handF']
LOOK_ONLY = '보기만 — 베끼지 말 것'
NOT_GAME = '게임 그림 아님'


# ------------------------------------------------------------------ inputs
def registered(sid, man_path=os.path.join(REPO, 'assets', 'art', 'manifest.json')):
    """the sheet's registered run: (step source px, runStride game px, 8-cell ms) from the manifest"""
    with open(man_path, encoding='utf-8') as f:
        man = json.load(f)
    meta = (man.get(sid) or {}).get('sheet') or {}
    g = (meta.get('gaits') or {}).get('run') or {}
    scale = sheet_scale(sid)
    step = g.get('step_px')
    stride = meta.get('runStride') or g.get('stride')
    if step is None and stride:
        step = stride / scale
    if step is None:
        raise ValueError(f'{sid}: no registered run (manifest sheet.gaits.run.step_px / runStride) - register the 8-cell run '
                         'first; the 16-cell guide keeps its stride')
    ms = (meta.get('anims') or {}).get('run', {}).get('ms') or [GAITS['run_robe']['ms']]
    n_reg = len(ms)
    return {'step_px': float(step), 'run_stride_game': round(float(step) * scale, 2), 'ms_cell': list(ms),
            'cells_registered': n_reg, 'scale': scale}


def motion_spec(carry, override=None):
    """the character's motion: carry3d `retarget` (or `override`) -> {'sample', 'samples', 'weights', 'blend', 'knobs'}"""
    r = dict(override if override is not None else (carry.get('retarget') or {}))
    bad = [k for k in r if k not in RETARGET_KEYS]
    if bad:
        raise ValueError(f'carry3d retarget: unknown keys {bad} (known: {RETARGET_KEYS})')
    cls = CLASS_OF[carry['gait']]
    prim = r.get('sample') or S.class_default(cls)
    S.info(prim)
    if S.info(prim)['class'] != cls:
        raise ValueError(f"carry3d retarget: sample {prim} is a {S.info(prim)['class']} run, the character is {cls}")
    blend = r.get('blend') or {}
    badg = [g for g in blend if g not in GROUPS]
    if badg:
        raise ValueError(f'carry3d retarget blend: unknown groups {badg} (legs / body / arms)')
    others = []
    for g in GROUPS:
        for s_ in (blend.get(g) or {}):
            S.info(s_)
            if s_ == prim:
                raise ValueError(f'carry3d retarget blend {g}: {s_} is the primary sample')
            if s_ not in others:
                others.append(s_)
    names = [prim] + others
    weights = {}
    for g in GROUPS:
        ws = [float((blend.get(g) or {}).get(s_, 0.0)) for s_ in others]
        if any(w < 0 for w in ws) or sum(ws) > 1.0 + 1e-9:
            raise ValueError(f'carry3d retarget blend {g}: weights {ws} must be >= 0 and sum to <= 1 (the rest is {prim})')
        weights[g] = [1.0 - sum(ws)] + ws
    knobs = dict(NEUTRAL)
    kb = r.get('knobs') or {}
    badk = [k for k in kb if k not in KNOBS]
    if badk:
        raise ValueError(f'carry3d retarget knobs: unknown {badk} (known: {", ".join(KNOBS)})')
    knobs.update({k: float(v) for k, v in kb.items()})
    return {'sample': prim, 'samples': names, 'weights': weights, 'blend': blend, 'knobs': knobs}


def neutral_of(motion, keep_blend=True):
    """the same motion with every knob neutral (personality off); keep_blend False = the primary sample alone"""
    m = copy.deepcopy(motion)
    m['knobs'] = dict(NEUTRAL)
    if not keep_blend:
        m['samples'] = [m['sample']]
        m['weights'] = {g: [1.0] for g in GROUPS}
        m['blend'] = {}
    return m


@functools.lru_cache(maxsize=None)
def _fit(sid, override_json):
    return fitmod.fit(sid, YAW, override=json.loads(override_json) if override_json else None)


def fitted(carry):
    P, rep, extra = _fit(carry['sheet'], json.dumps(carry.get('fit_override'), sort_keys=True) if carry.get('fit_override') else '')
    return copy.deepcopy(P), rep, extra


def sample_base(name, key):
    """pelvis twist and neck_up of the sample CHARACTER (its carry3d personality, else its class table): the trace has
    no yaw, so twist / neck knobs are relative to what that character was given"""
    c = load_carry().get(S.info(name).get('carry_key') or name) or {}
    g = GAITS.get(c.get('gait') or {'light': 'run_light', 'heavy': 'run_heavy', 'robe': 'run_robe'}[S.info(name)['class']])
    pz = c.get('personality') or {}
    return float(pz.get('pelvis_twist', g['pelvis_twist'])) if key == 'twist' else float(pz.get('neck_up', 0.0))


def sides_holding(carry):
    hs = {p.get('hand', 'N') for p in carry.get('props', []) if p.get('kind')}
    if carry.get('two_hand'):
        hs.add(carry['two_hand'].get('other', 'F'))
    return hs


# ------------------------------------------------------------------ poses
def phase_name(i, n, stance, cls):
    """name of cell i: contact (a foot touches down), double, down, passing, reach, flight / float (both feet up)"""
    if not stance:
        return 'flight' if cls == 'light' else 'float'
    u = (i % (n // 2)) / n          # phase since the last touchdown
    if u == 0:
        return 'contact'
    if len(stance) == 2:
        return 'double'
    return 'down' if u < 0.1 else ('passing' if u < 0.25 else 'reach')


def solve(P, carry, motion, step_px, n=N_CELLS, kick=None, log=None, nudge=None):
    """n poses of the run -> (poses, metas, info). kick = {(cell, side): KICK_STEPS value} cuts the heel kick (robe rule),
    nudge = {(cell, side): px} carries a swing foot forward (passing, build_motion)."""
    kick = kick or {}
    nudge = nudge or {}
    kn = motion['knobs']
    libs = [S.extract(s_) for s_ in motion['samples']]
    prim = libs[0]
    C = S.blend(libs, motion['weights'])
    cls = CLASS_OF[carry['gait']]
    gspec = GAITS[carry['gait']]
    duty = prim['duty']
    Lt = P['thigh'] + P['shin']
    cam = Camera(yaw=YAW)
    mirror = bool(gspec.get('screen_mirror'))
    sq = YAW if mirror else 0.0
    C['hipH'] = S.osc(np.concatenate([[C['hipH'][0]], np.array(C['headH'][1:])]), kn['bob'])
    C['lean'] = S.osc(C['lean'], kn['lean_osc'], kn['lean_add'])
    twist = sample_base(motion['sample'], 'twist') + kn['twist_add']
    neck_up = sample_base(motion['sample'], 'neck') + kn['neck_add']
    cc = carry.get('chest_counter', gspec['chest_counter'])
    hold = sides_holding(carry)
    phases = np.arange(n) / n
    foot_mid = S.feval(C['leg_foot'], duty * 0.45)
    s_td, s_lo = S.feval(C['leg_toe_x'], 1.0), S.feval(C['leg_toe_x'], duty)
    clear0 = float(np.median(S.feval(C['leg_clear'], np.linspace(0.05, duty - 0.05, 6))))
    step_src = step_px * kn['stride']

    # natural hip height: the sample's stance knee bend (FK of its curve angles) on this body
    hs = []
    for psi in np.linspace(0.05, duty - 0.05, 6):
        th, sh, ft = (S.feval(C['leg_' + k], psi) for k in ('thigh', 'shin', 'foot'))
        q = full_pose({'hip_h': 0.0, 'thigh_N': th, 'knee_N': th - sh, 'ankle_N': ft - foot_mid - sh})
        B = fk(P, q)
        hs.append(-sole_y(B.joints['ankN'], ft - foot_mid, P) - (S.feval(C['hipH'], psi) - C['hipH'][0]) * Lt)
    H0 = float(np.median(hs))

    def body_pose(phi, klean):
        Lr = klean * S.feval(C['lean'], phi)
        return {'hip_h': H0 + (S.feval(C['hipH'], phi) - C['hipH'][0]) * Lt + kn['hip_add'],
                'pelvis_pitch': Lr * 0.5, 'spine_pitch': Lr * 0.35, 'chest_pitch': Lr * 0.35,
                'pelvis_yaw': carry.get('pelvis_yaw', 0.0) - sq - twist * math.cos(2 * math.pi * phi),
                'chest_yaw': carry.get('chest_open', CHEST_OPEN) + sq + cc * math.cos(2 * math.pi * phi) * 2,
                'head_pitch': gspec['head_pitch'], 'neck_pitch': -Lr * 0.5 - neck_up}

    def screen_lean(klean):
        v = []
        for phi in phases:
            B = fk(P, body_pose(phi, klean))
            cam.fit(B)
            J = project_joints(B, cam, ['hip', 'neck0'])
            v.append(math.degrees(math.atan2(J['neck0'][0] - J['hip'][0], -(J['neck0'][1] - J['hip'][1]))))
        return float(np.mean(v))
    want = float(C['lean'][0])
    klean = 1.2
    for _ in range(4):
        got = screen_lean(klean)
        if abs(want) > 0.3 and abs(got) > 0.3:
            klean *= want / got
    lean_got = screen_lean(klean)

    toe_c = (prim['toe_td_L'] + prim['toe_lo_L']) / 2 * Lt
    toe_td = toe_c + duty * step_src
    toe_lo = toe_td - duty * 2 * step_src
    poses, metas = [], []
    for i, phi in enumerate(phases):
        pose = body_pose(phi, klean)
        stance, swing = [], []
        for side, off in (('N', 0.0), ('F', 0.5)):
            psi = (phi - off) % 1.0
            if psi < duty - 1e-9:
                stance.append((side, psi, S.feval(C['leg_foot'], psi)))
            else:
                swing.append((side, psi))
        lowered, ok_all = 0.0, True

        def solve_stance():
            ok = True
            for side, psi, ft in stance:
                tip = toe_td - psi * 2 * step_src
                th, kb, an, reached = _solve_stance(P, pose, side, tip, min(0.0, ft - foot_mid), cam, mirror)
                pose['thigh_' + side], pose['knee_' + side], pose['ankle_' + side], pose['abd_' + side] = th, kb, an, 0.0
                ok &= bool(reached)
            return ok
        while True:
            ok_all = solve_stance()
            if ok_all or lowered >= LOWER_MAX - 1e-9:
                break
            pose['hip_h'] -= 0.5
            lowered += 0.5
        k_low = 0.0
        while ok_all and stance and min(pose['knee_' + s_] for s_, _, _ in stance) < STANCE_KNEE_MIN and k_low < KNEE_LOWER_MAX:
            pose['hip_h'] -= 0.5
            k_low += 0.5
            ok_all = solve_stance()
        lowered += k_low
        for side, psi in swing:
            u = (psi - duty) / (1.0 - duty)
            xr = (S.feval(C['leg_toe_x'], psi) - s_lo) / (s_td - s_lo)
            tip = toe_lo + xr * (toe_td - toe_lo) + nudge.get((i, side), 0.0)
            h = max(0.0, S.feval(C['leg_clear'], psi) - clear0) * Lt * kn['knee_lift']
            h += kn['heel_kick'] * math.sin(math.pi * min(1.0, u / 0.7)) ** 2
            floor_h = MIN_CLEAR_PX * math.sin(math.pi * u) ** 0.5
            cut = kick.get((i, side), 1.0)           # robe rule: the heel kick cut in this cell (KICK_STEPS)
            h = floor_h + max(0.0, h - floor_h) * max(0.0, cut)
            pitch = S.feval(C['leg_foot'], psi) - foot_mid * (1 - u)
            if cut < 0:                              # then the heel itself: less toes-down (the toe tip stays on its path)
                pitch = min(pitch, 0.0) * (1.0 + cut) + max(pitch, 0.0)
            q = full_pose(pose)
            q['abd_' + side] = 0.0
            body = fk(P, q)
            hip = body.joints['H' + side]
            ank = np.array([_foot_world_x(body, side, tip, cam, mirror), 0.0, hip[2]]) - toe_tip_offset(P, pitch)
            ank[1] += h - sole_y(ank, pitch, P)
            th, kb, _ok = leg_ik(P, hip[:2], ank[:2])
            pose['thigh_' + side], pose['knee_' + side], pose['ankle_' + side], pose['abd_' + side] = th, kb, pitch - (th - kb), 0.0
        tot = _lean_total(pose)
        for side in 'NF':            # weapon hands: the carry over the class arm table, as motions.carry_arms does
            sh, el = catmull_periodic(gspec['arm'], (phi + (0.0 if side == 'N' else 0.5)) % 1.0)
            pose['shoulder_' + side], pose['elbow_' + side] = float(sh), float(el)
        carry_arms(pose, {**carry, 'arms': {k: v for k, v in (carry.get('arms') or {}).items() if k in hold}}, phi)
        for side, pre in (('N', 'near'), ('F', 'far')):
            if side not in hold:     # free hands: the blended traced arm of the samples x the arm knobs
                ua_c = S.osc(C[pre + '_ua'], kn['arm_swing'], kn['arm_offset'])
                fa_c = S.osc(C[pre + '_fa'], kn['arm_swing'], kn['arm_offset'] + kn['elbow_add'])
                ua, fa = S.feval(ua_c, phi), S.feval(fa_c, phi)
                pose['shoulder_' + side] = ua + tot
                pose['elbow_' + side] = max(5.0, min(140.0, fa - ua))
        st = [s_ for s_, _, _ in stance]
        lead = None
        if len(st) == 2:      # double support: the foot that landed last leads
            lead = min(stance, key=lambda t: t[1])[0]
        elif st:
            lead = st[0]
        metas.append({'phi': float(phi), 'stance': st, 'lead': lead, 'reached': ok_all, 'hip_lowered': lowered})
        poses.append(pose)
    # weapons: the two-handed lock reference over the n cells, then lock_grip / two_hand (motions.py, unchanged)
    lock = carry.get('two_hand')
    ref = None
    if lock:
        hand = carry['props'][lock.get('prop', 0)].get('hand', 'N')
        pts = []
        for p, m in zip(poses, metas):
            J = fk(P, p, props=carry_props(carry, m['phi'])).joints
            pts.append(_scr(cam, J['hand' + hand] - J['chest']))
        ref = (np.mean(pts, 0), float(np.mean([_lean_total(p) for p in poses])), hand)
    for p, m in zip(poses, metas):
        if ref is not None:
            props = carry_props(carry, m['phi'], LOCK_LEAN_GAIN * (_lean_total(p) - ref[1]))
            lock_grip(P, p, ref, props, cam)
        else:
            props = carry_props(carry, m['phi'])
        two_hand(P, p, carry, props, cam)
        m['props'] = props
    info = {'duty': duty, 'step_src': step_src, 'toe_td': toe_td, 'toe_lo': toe_lo, 'Lt': Lt, 'H0': H0, 'klean': klean,
            'lean_target': want, 'lean_got': lean_got, 'twist': twist, 'neck_up': neck_up, 'cls': cls,
            'contact_seq': ''.join({0: '.', 1: (m['stance'] or ['.'])[0], 2: 'D'}[len(m['stance'])] for m in metas)}
    return poses, metas, info


def robe_pierce(P, pose, props, robe, cam):
    """per side: how far (px, rows) the foot shows ABOVE the hem outside the robe -> {side: rows} (0 = inside / below the
    hem; beyond the robe's sides the hem row of its nearest edge column counts)"""
    body = fk(P, pose, props=props, robe=robe)
    cam.fit(body)
    rb = checks.part_mask(body, cam, {'robe'}, ghosts=True)
    if not rb.any():
        return {'N': 0, 'F': 0}
    cols = np.flatnonzero(rb.any(0))
    bottom = np.full(rb.shape[1], -1)
    for x in cols:
        bottom[x] = int(np.flatnonzero(rb[:, x]).max())
    for x in range(rb.shape[1]):          # beyond the robe's sides: the bottom of its nearest edge column
        if bottom[x] < 0:
            bottom[x] = bottom[cols[np.argmin(np.abs(cols - x))]]
    out = {}
    for s_ in 'NF':
        fm = checks.part_mask(body, cam, {'foot' + s_, 'instep' + s_, 'ankle' + s_})
        ys, xs = np.nonzero(fm & ~rb)
        d = bottom[xs] - ys if len(xs) else np.zeros(1)
        out[s_] = int(max(0, d.max()))
    return out


def smooth_cut(kick, metas, n):
    """spread the robe cuts so that a swing foot's cut changes by at most two KICK_STEPS steps from cell to cell (no
    jump from a cut cell to a full-lift neighbour)"""
    d = 2 * (KICK_STEPS[0] - KICK_STEPS[1])
    out = dict(kick)
    for s_ in 'NF':
        sw = [i for i in range(n) if s_ not in metas[i]['stance']]
        for _ in range(n):
            moved = False
            for i in sw:
                for j in ((i - 1) % n, (i + 1) % n):
                    if j in sw and (j, s_) in out:
                        lim = out[(j, s_)] + d
                        if out.get((i, s_), 1.0) > lim + 1e-9:
                            out[(i, s_)] = round(lim, 6)
                            moved = True
            if not moved:
                break
    return out


def swing_hidden(P, pose, props, robe, stance, side):
    """(visible share of the swing foot `side` against the other leg, the share it needs - checks.py's feet rule -, the
    direction (+1 forward / -1 back) that moves it away from the other foot)"""
    body = fk(P, pose, props=props, robe=robe)
    cam = Camera(yaw=YAW)
    cam.fit(body)
    o = 'F' if side == 'N' else 'N'
    up = float(body.joints['sole' + side][1])
    passing = up >= checks.FEET_LIFT and o in stance
    need = checks.FEET_VIS_PASSING if passing else checks.FEET_VIS
    cx = lambda s_: float(np.mean([cam.to_screen(body.joints[k + s_])[0][0] for k in ('heel', 'toetip')]))
    away = 1.0 if cx(side) >= cx(o) else -1.0       # move the swing foot away from the other foot
    if abs(cx(side) - cx(o)) > 2.5 * (P['heel'] + P['toe'] + P['r_foot']):
        return 1.0, need, away                       # far from the other leg's foot: nothing to hide it
    from render import rasterize
    own = {'foot' + side, 'instep' + side, 'ankle' + side}
    block = {p_ + o for p_ in checks.LEG}
    prims = [p_ for p_ in body.prims if p_['part'] in own | block]
    buf, _, parts = rasterize(prims, cam, *cam.size)      # the same depth test as the render, these parts only
    mine = checks.part_mask(body, cam, own)
    names = np.array(parts, dtype=object)
    sel = buf.part >= 0
    hit = np.zeros_like(mine)
    hit[sel] = np.isin(names[buf.part[sel]], list(block))
    vis = float((mine & ~hit).sum() / max(1, mine.sum()))
    return vis, need, away


def build_motion(carry, motion, n=N_CELLS, step_px=None, log=None):
    """poses + robe for one motion on the character's body -> dict (P, poses, metas, robes, info, kick, nudge, pierce)
    Two fixes are iterated with the solve: the ROBE RULE (heel kick cut, module doc 6) and PASSING (a swing foot hidden
    behind the planted leg - checks.py feet rule - is carried PASS_DX px further forward in that cell, spread over its
    neighbours, at most PASS_DX_MAX; the 8-cell robe / heavy tables do the same at passing, +6 px) - forward or back,
    whichever moves it away from the other foot"""
    carry = dict(carry)
    carry.setdefault('chest_open', CHEST_OPEN)
    P, rep, _ = fitted(carry)
    if step_px is None:
        step_px = registered(carry['sheet'])['step_px']
    kick, direct, nudge, pierce, hidden = {}, {}, {}, {}, {}
    for _ in range(len(KICK_STEPS) + PASS_DX_MAX // PASS_DX + 2):
        poses, metas, info = solve(P, carry, motion, step_px, n, kick, log, nudge)
        robes = [None] * n
        if carry.get('robe'):
            robes = robe_hems(GAITS['run_robe'], P, [fk(P, p) for p in poses], Camera(yaw=YAW),
                              wrap=not carry.get('robe_split'))
        changed = False
        pierce, hidden = {}, {}
        for i, (p, m, rb) in enumerate(zip(poses, metas, robes)):
            if carry.get('robe'):
                # the robe rule's heel-kick cut is measured against the cloth path alone (no leg push): the motion stays
                # the one the robe rule allowed before the wrap (owner 11-30: the robe follows the legs, the motion is kept)
                plain = dict(rb, wrap=False, push_front=0.0, push_back=0.0)
                for s_, v in robe_pierce(P, p, m['props'], plain, Camera(yaw=YAW)).items():
                    if v > PIERCE_ROWS:
                        pierce[(i, s_)] = v
                        if s_ not in m['stance']:
                            cur = kick.get((i, s_), 1.0)
                            nxt = next((k for k in KICK_STEPS if k < cur - 1e-9), None)
                            if nxt is not None:
                                kick[(i, s_)] = nxt
                                changed = True
            for s_ in 'NF':
                if s_ in m['stance'] or not m['stance']:
                    continue
                vis, need, away = swing_hidden(P, p, m['props'], rb, m['stance'], s_)
                if vis < need + PASS_VIS_MARGIN:
                    hidden[(i, s_)] = round(vis, 2)
                    cur = nudge.get((i, s_), 0.0)
                    nxt = max(-PASS_DX_MAX, min(PASS_DX_MAX, cur + PASS_DX * away))
                    if abs(nxt - cur) > 1e-9:
                        # both legs alike (the mirror rule: near at f = far at f + n/2)
                        direct[(i, s_)] = nxt
                        direct[((i + n // 2) % n, 'F' if s_ == 'N' else 'N')] = nxt
                        changed = True
        if not changed:
            break
        kick = smooth_cut(kick, metas, n)
        nudge = smooth_nudge(direct, metas, n)
    return {'P': P, 'rep': rep, 'carry': carry, 'motion': motion, 'poses': poses, 'metas': metas, 'robes': robes,
            'info': info, 'kick': kick, 'nudge': nudge, 'pierce': pierce, 'hidden': hidden, 'step_px': step_px, 'n': n}


def smooth_nudge(nudge, metas, n):
    """each neighbouring swing cell of a nudged cell keeps at least half its nudge, same direction (no one-cell jump)"""
    out = dict(nudge)
    for (i, s_), v in sorted(nudge.items(), key=lambda kv: -abs(kv[1])):
        for j in ((i - 1) % n, (i + 1) % n):
            if (j, s_) not in nudge and s_ not in metas[j]['stance'] and metas[j]['stance'] \
                    and abs(out.get((j, s_), 0.0)) < abs(v) / 2.0:
                out[(j, s_)] = v / 2.0
    return out


def frame_meta(i, n, m, cls):
    prefix = {'light': 'R', 'heavy': 'H', 'robe': 'G'}[cls]
    half = n // 2
    return dict(m, frame=f'{prefix}{i + 1}', strip='a' if i < half else 'b', slot=i % half + 1,
                phase=phase_name(i, n, m['stance'], cls))


def render_motion(res, joints=True):
    """render every cell -> dict of lists: slots (with dots), plain, masks, bodies, recs (pose.json records), cells
    (game size), J (hip-relative joint dicts for distinct.py)"""
    P, n = res['P'], res['n']
    cls = res['info']['cls']
    cam = Camera(yaw=YAW)
    spec = {'gait': 'run' if cls == 'light' else cls}
    scale = sheet_scale(res['carry']['sheet'])
    out = {k: [] for k in ('slots', 'plain', 'masks', 'bodies', 'recs', 'cells', 'J')}
    for i, (pose, meta, rb) in enumerate(zip(res['poses'], res['metas'], res['robes'])):
        fm = frame_meta(i, n, meta, cls)
        if joints:
            body, img, mask = build.render_frame(P, pose, cam, meta['props'], rb)
            out['slots'].append(img)
        body, imp, mask_p = build.render_frame(P, pose, cam, meta['props'], rb, joints=False, ground=False)
        if not joints:
            mask = mask_p
        origin = (fm['slot'] - 1) * SLOT_W if spec['gait'] == 'run' else 0
        rec = build.frame_record(body, cam, mask, spec, fm, pose, origin)
        J = project_joints(body, cam, ['hip', 'toetipN', 'toetipF'])
        rec['toetip_scr'] = {s_: round(J['toetip' + s_][0] - J['hip'][0], 2) for s_ in 'NF'}
        rec['hip_lowered_px'] = meta['hip_lowered']
        rec['phi'] = round(meta['phi'], 4)
        out['plain'].append(imp)
        out['masks'].append(mask)
        out['bodies'].append(body)
        out['recs'].append(rec)
        out['cells'].append(game_cell(imp, scale))
        out['J'].append(project_joints(body, cam, NAMES))
    return out


# ------------------------------------------------------------------ checks
def spec_for(res):
    """the gait spec the checks read, at the registered stride (gait_spec + step_px / ms / robe for n cells)"""
    carry = res['carry']
    scale = sheet_scale(carry['sheet'])
    spec = gait_spec(carry['gait'], scale, leg_factor(res['P']))
    spec['leg_k'] = round(leg_factor(res['P']), 4)
    spec['step_px'] = round(res['info']['step_src'], 2)
    spec['ms'] = int(round(GAITS[carry['gait']]['ms'] * 8 / res['n']))
    spec['frames_per_cycle'] = res['n']
    return spec


def own_checks(res, r, scale):
    """the plan's draft pass rules on top of checks.gait_checks -> [(level, message)]"""
    out = []
    n, recs = res['n'], r['recs']
    per = res['info']['step_src'] / (n / 2)
    slips = []
    for i in range(n):
        j = (i + 1) % n
        for s_ in 'NF':
            if s_ in res['metas'][i]['stance'] and s_ in res['metas'][j]['stance']:
                d = recs[i]['toetip_scr'][s_] - recs[j]['toetip_scr'][s_]
                slips.append((f"{recs[i]['frame']}->{recs[j]['frame']} {s_}", round((d - per) * scale, 2)))
    worst = max((abs(v) for _, v in slips), default=0.0)
    out.append(('OK' if worst <= SLIP_PASS else 'FAIL',
                f'planted toe slip vs step/{n // 2} ({per:.2f} src px a cell): worst {worst:.2f} game px (<= {SLIP_PASS:g}) over '
                f'{len(slips)} planted pairs'))
    low = [(rc['frame'], rc['hip_lowered_px']) for rc in recs if rc['hip_lowered_px']]
    mx = max((v for _, v in low), default=0.0)
    out.append(('OK' if mx <= HIP_LOWER_PASS else 'FAIL', f'hip lowered to reach / keep the stance knee: max {mx:g} px '
                f'(<= {HIP_LOWER_PASS:g})' + (f' {low}' if low else '')))
    m = r['masks']
    sd = [distinct.symdiff_pct(m[i], m[(i + 1) % n]) for i in range(n)]
    seam, inner = sd[-1], sd[:-1]
    out.append(('OK' if max(sd) <= NEIGHBOUR_MAX else 'FAIL', f'neighbour cells silhouette change: '
                f'{" ".join(f"{v:.0f}" for v in sd)} % (max {max(sd):.1f} <= {NEIGHBOUR_MAX:g})'))
    out.append(('OK' if seam <= max(inner) + SEAM_TOL_PCT + 1e-6 else 'FAIL', f'loop seam (last -> first cell) change '
                f'{seam:.1f}% (<= the largest change inside the cycle {max(inner):.1f}% + {SEAM_TOL_PCT:g})'))
    same = [i for i in range(n) if sd[i] < 1.0]
    out.append(('OK' if not same else 'FAIL', 'every cell differs from the next (> 1%)' + (f': same {same}' if same else '')))
    if res['carry'].get('robe'):
        pc = {f"{recs[i]['frame']} {s_}": v for (i, s_), v in sorted(res['pierce'].items())}
        cut = {f"{recs[i]['frame']} {s_}": k for (i, s_), k in sorted(res['kick'].items())}
        out.append(('OK' if not pc else 'FAIL', f'robe rule: no foot shows more than {PIERCE_ROWS} px above the hem outside the '
                    'robe (rows above the hem per pierced foot)'
                    + (f' - PIERCED {pc}' if pc else '') + (f'; heel kick cut (x) {cut}' if cut else '')))
    k = res['motion']['knobs']['stride']
    out.append(('OK' if abs(k - 1.0) < 1e-9 else 'WARN', f"stride {res['info']['step_src']:.2f} src px = "
                f"{res['info']['step_src'] * scale:.2f} game px (registered {res['step_px']:.2f} src x stride knob {k:g})"
                + ('' if abs(k - 1.0) < 1e-9 else ' - PREVIEW ONLY: a request keeps the registered runStride')))
    return out


def all_checks(res, r):
    spec = spec_for(res)
    scale = sheet_scale(res['carry']['sheet'])
    out = [('OK', f"fit source: {res['rep']['source']}")] if not res['rep']['coarse_source'] else [
        ('FAIL', f"fit source is the COARSE fallback ({res['rep']['source']}) - the idle drawing is needed")]
    out += checks.gait_checks(spec, r['recs'], r['bodies'], r['plain'], Camera(yaw=YAW), res['carry'])
    out += own_checks(res, r, scale)
    return out


def run_of(r):
    return {'masks': r['masks'], 'joints': r['J']}


def same_class_others(key, chars):
    """other carry3d characters of the same movement class with a `retarget` block"""
    g = chars[key]['gait']
    return [k for k, c in chars.items() if k != key and c.get('gait') == g and c.get('retarget')]


def distinctness(key, res, r, chars, thr, vs=(), log=print):
    """the three comparisons (distinct.py) -> (checks, report dict, {name: rendered run})"""
    scale = sheet_scale(res['carry']['sheet'])
    out, rep, runs = [], {}, {}
    variants = [('sample', neutral_of(res['motion'], keep_blend=False),
                 f"vs the sample alone ({res['motion']['sample']}, no blend, no personality) on {key}'s body"),
                ('personality', neutral_of(res['motion'], keep_blend=True), 'personality on vs off (same blend, knobs neutral)')]
    others = list(dict.fromkeys(list(same_class_others(key, chars)) + list(vs)))
    for o in others:
        variants.append(('class:' + o, motion_spec(chars[o]), f"vs {o}'s motion on {key}'s body (same class)"))
    for name, mot, label in variants:
        if name == 'personality' and mot == neutral_of(res['motion'], keep_blend=False):
            continue                         # no blend: personality off == the sample alone
        other = build_motion(res['carry'], mot, res['n'], res['step_px'])
        ro = render_motion(other, joints=False)
        runs[name] = ro
        c = distinct.compare(run_of(r), run_of(ro), scale)
        kind = name.split(':')[0]
        t = {'sample': {'pct': thr['sample']}, 'personality': {'pct': thr['personality']},
             'class': {'pct': thr['class'], 'joint': thr['class_joint']}}[kind]
        lv, msg = distinct.verdict(kind, c, t)
        out.append((lv, f'distinct {label}: {msg}'))
        rep[name] = dict(c, label=label, level=lv)
    if not others:
        out.append(('OK', f'distinct vs same-class characters: none of the {CLASS_OF[res["carry"]["gait"]]} class has a retarget '
                          'block yet (nothing to compare)'))
    return out, rep, runs


# ------------------------------------------------------------------ files
def strip8(imgs):
    s = Image.new('RGB', (SLOT_W * len(imgs), SLOT_H), MAGENTA)
    for k, im in enumerate(imgs):
        s.paste(im, (k * SLOT_W, 0))
    return s


def contact_table(res, r, scale):
    """markdown contact table + list of rows for pose.json"""
    n = res['n']
    per = res['info']['step_src'] / (n / 2)
    rows = []
    lines = ['| cell | phase | feet down | lead | planted toe x (near / far, src px from the hip) | sole px above the floor (near / far) | '
             'hip h px | lean deg |', '|---|---|---|---|---|---|---|---|']
    for rc, m in zip(r['recs'], res['metas']):
        toe = {s_: (rc['toetip_scr'][s_] if s_ in m['stance'] else None) for s_ in 'NF'}
        up = {s_: FLOOR - rc['sole_px'][s_] for s_ in 'NF'}
        # a float cell right after the stance ends: that foot's toe is still on the floor line, leaving it (toe-off) -
        # it no longer follows the planted step / (n/2), but the painter draws it touching the floor
        leaving = [s_ for s_ in 'NF' if not m['stance'] and up[s_] <= 1]
        down = ('+'.join('near' if s_ == 'N' else 'far' for s_ in m['stance'])
                or ('none - ' + '+'.join('near' if s_ == 'N' else 'far' for s_ in leaving) + ' toe leaving the floor (toe-off)'
                    if leaving else 'none (up)'))
        rows.append({'frame': rc['frame'], 'phase': rc['phase'], 'feet_down': rc['feet_down'], 'lead': m['lead'],
                     'planted_toe_x_px': toe, 'sole_up_px': up, 'hip_height_px': rc['hip_height_px'],
                     'lean_deg': rc['lean_deg'], 'toe_off': leaving})
        lines.append(f"| {rc['frame']} | {rc['phase']} | {down} | {m['lead'] or '-'} | "
                     f"{'-' if toe['N'] is None else toe['N']} / {'-' if toe['F'] is None else toe['F']} | "
                     f"{up['N']} / {up['F']} | {rc['hip_height_px']} | {rc['lean_deg']} |")
    lines.append('')
    lines.append(f'A planted toe moves {per:.2f} src px (= {per * scale:.2f} game px) LEFT every cell while it is down '
                 f'(the engine moves the unit runStride / {n // 2} a cell).')
    return rows, '\n'.join(lines) + '\n'


def pose_json(key, res, r, results, dist, scale, reg):
    spec = spec_for(res)
    pj = build.gait_pose_json(spec, res['P'], Camera(yaw=YAW), res['carry'], r['recs'], res['rep'], scale)
    rows, _ = contact_table(res, r, scale)
    lib = S.extract(res['motion']['sample'])
    pj.update({
        'set': f"{PREFIX[res['info']['cls']]}16__{key}", 'frames_per_cycle': res['n'],
        'nominal_ms': spec['ms'], 'step_px': round(res['info']['step_src'], 2),
        'run_stride_game_px': round(res['info']['step_src'] * scale, 2),
        'stride_rule': (f"the REGISTERED runStride of {res['carry']['sheet']} ({reg['run_stride_game']} game px = "
                        f"{reg['step_px']} src px) x stride knob {res['motion']['knobs']['stride']:g}; a planted toe moves "
                        f"step / {res['n'] // 2} a cell"),
        'contact_table': rows, 'contact_seq': res['info']['contact_seq'],
        'source': 'tools/mannequin3d (retarget.py) 3D mannequin guide - a MANNEQUIN, never game art (add_gait refuses it)',
    })
    pj['retarget'] = {
        'tool': 'tools/mannequin3d/retarget.py', 'carry_key': key, 'motion': res['motion'],
        'sample': S.summary(lib), 'sample_painted': S.info(res['motion']['sample'])['painted'],
        'cell_to_sample': [dict(zip(('sample_cell', 'phase_gap_video_frames'), S.nearest_record(lib, m['phi'])),
                                cell=i + 1) for i, m in enumerate(res['metas'])],
        'lean_screen_deg': {'target': round(res['info']['lean_target'], 2), 'got': round(res['info']['lean_got'], 2),
                            'rig_gain': round(res['info']['klean'], 4)},
        'pelvis_twist_deg': res['info']['twist'], 'neck_up_deg': res['info']['neck_up'],
        'heel_kick_cut': {f"{res['metas'][i]['phi']:.4f} {s_}": v for (i, s_), v in sorted(res['kick'].items())},
        'checks': [f'[{lv}] {m}' for lv, m in results], 'distinct': dist,
    }
    return pj


def _font_ko(sz):
    from PIL import ImageFont
    for p in ('/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc', '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'):
        try:
            return ImageFont.truetype(p, sz)
        except OSError:
            continue
    return font(sz)


def crop_cell(im, y0=300, y1=900):
    return im.crop((0, y0, SLOT_W, y1))


def compare_panel(rows, labels, path, cols=16, w=128, h=200):
    """rows of n cell images (None = empty) -> one PNG, a label per row"""
    lab_w = 300
    im = Image.new('RGB', (lab_w + cols * w, len(rows) * (h + 6) + 26), (40, 40, 48))
    dr = ImageDraw.Draw(im)
    fk_ = _font_ko(17)
    for c in range(cols):
        dr.text((lab_w + c * w + 4, 4), str(c + 1), fill=(230, 230, 230), font=fk_)
    for k, (row, lab) in enumerate(zip(rows, labels)):
        y = 26 + k * (h + 6)
        dr.multiline_text((6, y + 6), lab, fill=(235, 235, 235), font=fk_, spacing=3)
        for c, cell in enumerate(row):
            if cell is None:
                continue
            im.paste(crop_cell(cell).resize((w, h), Image.Resampling.BOX), (lab_w + c * w, y))
    im.save(path)


def old_guide_cells(key, carry, n):
    """the character's registered 8-cell 3D request guide (plain strips) spread over n columns, or Nones"""
    cls = CLASS_OF[carry['gait']]
    stem = carry['sheet'].replace('sheet/', '').replace('/', '_')
    d = os.path.join(REPO, 'art', 'requests', 'gait', f'{PREFIX[cls]}__{stem}')
    out = [None] * n
    try:
        cells = []
        for h in 'ab':
            a = np.asarray(Image.open(os.path.join(d, f'guide_{PREFIX[cls]}_plain_{h}.png')).convert('RGB'))
            cells += [Image.fromarray(a[:, k * SLOT_W:(k + 1) * SLOT_W]) for k in range(a.shape[1] // SLOT_W)]
    except OSError:
        return out
    step = n // len(cells) if cells and n % len(cells) == 0 else 0
    for k, c in enumerate(cells):
        if step:
            out[k * step] = c
    return out


def write_outputs(key, res, r, results, dist, runs, out, reg, log=print):
    """the request-folder files (request.py names16) + panels and reports"""
    import refpanel
    os.makedirs(out, exist_ok=True)
    scale = sheet_scale(res['carry']['sheet'])
    n, half = res['n'], res['n'] // 2
    p = PREFIX[res['info']['cls']]
    files = {}
    for h, sl in (('a', slice(0, half)), ('b', slice(half, n))):
        files[f'guide_{p}_{h}.png'] = strip8(r['slots'][sl])
        files[f'guide_{p}_plain_{h}.png'] = strip8(r['plain'][sl])
    for nm, im in files.items():
        im.save(os.path.join(out, nm), optimize=True)
    pj = pose_json(key, res, r, results, dist, scale, reg)
    with open(os.path.join(out, 'pose.json'), 'w', encoding='utf-8', newline='\n') as f:
        json.dump(pj, f, ensure_ascii=False, indent=1, default=_jsonable)
        f.write('\n')
    _, md = contact_table(res, r, scale)
    with open(os.path.join(out, 'contact_table.md'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(f'# {key} 16-cell contact table ({NOT_GAME} - mannequin)\n\n' + md)
    ms = int(round(GAITS[res['carry']['gait']]['ms'] * 8 / n))
    save_gif([crop_cell(im, 380, 900) for im in r['slots']], os.path.join(out, f'preview_{p}.gif'), ms)
    save_gif([on_bg(c, floor_y=ANCHOR[1]).resize((CELL * 4, CELL * 4), Image.Resampling.NEAREST) for c in r['cells']],
             os.path.join(out, f'preview_{p}_game_x4.gif'), ms)
    lib_name = res['motion']['sample']
    painted = S.painted_cells(lib_name)
    lib = S.extract(lib_name)
    mapping = [S.nearest_record(lib, m['phi'])[0] for m in res['metas']]
    if painted is not None:
        refpanel.reference_panels(r['plain'], painted, mapping, [rc['frame'] for rc in r['recs']], lib_name,
                                  os.path.join(out, f'refpanel_{p}_1.png'), os.path.join(out, f'refpanel_{p}_2.png'))
    rows = [r['plain'], runs['sample']['plain'] if 'sample' in runs else [None] * n,
            old_guide_cells(key, res['carry'], n),
            [Image.fromarray(painted[k - 1]) for k in mapping] if painted is not None else [None] * n]
    labels = [f'{key}\n성격 포함\n({NOT_GAME})', f'성격을 뺀 것\n{lib_name} 표본만\n({NOT_GAME})',
              f'예전 3D 가이드 (8칸)\n({NOT_GAME})', f'표본 영상 달리기\n{lib_name}\n({LOOK_ONLY})']
    compare_panel(rows, labels, os.path.join(out, f'compare_{p}.png'), cols=n)
    with open(os.path.join(out, 'distinct.json'), 'w', encoding='utf-8') as f:
        json.dump(dist, f, ensure_ascii=False, indent=1, default=_jsonable)
    return pj


def _jsonable(o):
    if isinstance(o, (np.floating, np.integer)):
        return o.item()
    if isinstance(o, np.ndarray):
        return o.tolist()
    if isinstance(o, tuple):
        return list(o)
    raise TypeError(type(o))


def run(key, out=None, n=N_CELLS, motion_override=None, personality=True, thr=None, vs=(), carry_path=CARRY_JSON,
        log=print, write=True, check_distinct=True):
    """build, render, check (and write) one character -> dict(res, rendered, checks, distinct, pose)"""
    chars = load_carry(carry_path)
    if key not in chars:
        raise ValueError(f'{key}: not in {os.path.relpath(carry_path, REPO)}')
    carry = dict(chars[key])
    carry_personality(carry)                       # the carry3d personality block must still be valid
    motion = motion_spec(carry, motion_override)
    if not personality:
        motion = neutral_of(motion)
    reg = registered(carry['sheet'])
    res = build_motion(carry, motion, n, reg['step_px'])
    r = render_motion(res)
    results = all_checks(res, r)
    thr = dict({'sample': distinct.MIN_SAMPLE_PCT, 'personality': distinct.MIN_PERSONALITY_PCT,
                'class': distinct.MIN_CLASS_PCT, 'class_joint': distinct.MIN_CLASS_JOINT_GAME}, **(thr or {}))
    dist, runs = {}, {}
    if check_distinct:
        dc, dist, runs = distinctness(key, res, r, chars, thr, vs, log)
        results += dc
        dist['thresholds'] = thr
    lib = S.extract(motion['sample'])
    log(f"{key}: {carry['sheet']} <- sample {motion['sample']} (contacts {res['info']['contact_seq']}, duty {lib['duty']:.3f}); "
        f"blend {motion['blend'] or 'none'}; knobs {({k: v for k, v in motion['knobs'].items() if v != NEUTRAL[k]}) or 'neutral'}")
    log(f"   step {res['info']['step_src']:.2f} src px = {res['info']['step_src'] * reg['scale']:.2f} game px (registered "
        f"{reg['run_stride_game']}); screen lean target {res['info']['lean_target']:.1f} got {res['info']['lean_got']:.1f} deg; "
        f"twist {res['info']['twist']:g}, neck_up {res['info']['neck_up']:g}")
    for lv, m in results:
        log(f'   [{lv}] {m}')
    pj = None
    if write and out:
        pj = write_outputs(key, res, r, results, dist, runs, out, reg, log)
        with open(os.path.join(out, 'report.txt'), 'w', encoding='utf-8') as f:
            f.write('\n'.join(f'[{lv}] {m}' for lv, m in results) + '\n')
    return {'res': res, 'r': r, 'checks': results, 'distinct': dist, 'runs': runs, 'pose': pj, 'reg': reg}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('char', help='carry3d.json key (astel, felix, ...)')
    ap.add_argument('--out', required=True, help='folder to write (scratch; request.py --cells 16 writes request folders)')
    ap.add_argument('--carry', default=CARRY_JSON)
    ap.add_argument('--no-personality', action='store_true', help='every knob neutral (the blend kept)')
    ap.add_argument('--vs', nargs='*', default=[], help='more carry3d keys to compare with (their motion on this body)')
    ap.add_argument('--min-sample', type=float, default=distinct.MIN_SAMPLE_PCT)
    ap.add_argument('--min-personality', type=float, default=distinct.MIN_PERSONALITY_PCT)
    ap.add_argument('--min-class', type=float, default=distinct.MIN_CLASS_PCT)
    ap.add_argument('--min-class-joint', type=float, default=distinct.MIN_CLASS_JOINT_GAME)
    a = ap.parse_args(argv)
    thr = {'sample': a.min_sample, 'personality': a.min_personality, 'class': a.min_class, 'class_joint': a.min_class_joint}
    lines = []

    def log(s):
        print(s)
        lines.append(s)
    try:
        res = run(a.char, a.out, motion_override=None, personality=not a.no_personality, thr=thr, vs=a.vs,
                  carry_path=a.carry, log=log)
    except ValueError as e:
        print(f'retarget.py: {e}', file=sys.stderr)
        return 2
    fails = [m for lv, m in res['checks'] if lv == 'FAIL']
    log(f'SUMMARY: {len(fails)} FAIL -> {a.out}')
    with open(os.path.join(a.out, 'build_log.txt'), 'w', encoding='utf-8') as f:
        f.write('\n'.join(lines) + '\n')
    return 1 if fails else 0


if __name__ == '__main__':
    sys.exit(main())
