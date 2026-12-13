"""Video-run motion samples (art/requests/gait/samples/): trace -> normalised, re-timed gait curves.

A sample is GPT's hand-traced 2D joints of the 16 video frames that became a registered 16-cell run (kai v4, oswin v1,
seraphine v3; samples.json lists them with provenance). retarget.py takes from a sample only what survives a change of
body: WHEN the feet touch down and lift off, the SHAPE of the foot path, the bob and the lean - never raw joint angles
(another body has other proportions and another stride: copied angles slide the feet) and never pixels.

extract(name) -> a library dict:
  1. per traced record: screen angles (hip -> neck lean, thigh / shin / foot per gait track A / B, upper / fore arm per
     near / far side), hip and head height and toe x relative to the hip in leg units L (median 2D hip-knee-ankle
     length), contact per track (silhouette bottom within 3 raw px of the floor and the track within 0.035 L of the
     frame's lowest foot);
  2. phase t = (video frame - first key) / cycle (the cycle closes on the repeat frame of samples.json) - the uneven key
     gaps become exact phases;
  3. per channel a ridge-regularised periodic Fourier fit (legs K=5, body K=4, arms K=3): denoises the hand-traced
     jitter and samples at ANY phase, so 16 equal-time cells can be drawn (the engine moves a unit ds/8 per cell);
  4. legs symmetrised: one leg curve = mean(A(t), B(t + dB)), dB = B touchdown - A touchdown; body channels keep only
     the per-step (even) harmonics; arms stay per cycle (the weapon side differs from the free side);
  5. shifted so the A (near) touchdown is phase 0 - cell 1 of every class; the far leg touches down at 0.5 (cell 9).
Also: duty (stance share of the cycle), the stride in L, and the phase of each traced record - the painted sample cell
shown at the same phase on the painter's reference panel (refpanel.py)."""
import functools
import json
import math
import os

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
SAMPLES_DIR = os.path.join(REPO, 'art', 'requests', 'gait', 'samples')
INDEX = os.path.join(SAMPLES_DIR, 'samples.json')
YAW = 15.0
COSY = math.cos(math.radians(YAW))
ALIAS = {'pelvis': 'hip', 'grip': 'near_hand', 'bow_hand': 'far_hand', 'free_hand': 'far_hand'}
LEG_CH = ('thigh', 'shin', 'foot', 'toe_x', 'clear')
HARMONICS = {'legs': 5, 'body': 4, 'arms': 3}
RIDGE = 2e-3
CONTACT_RAW_PX = 3            # silhouette bottom within this many raw video px of the floor = something touches
CONTACT_TRACK_L = 0.035       # ... and the track whose foot is within this many leg units of the lowest foot


# ------------------------------------------------------------------ index / files
@functools.lru_cache(maxsize=None)
def index():
    with open(INDEX, encoding='utf-8') as f:
        return json.load(f)


def names():
    return list(index()['samples'])


def info(name):
    try:
        return index()['samples'][name]
    except KeyError:
        raise ValueError(f'sample {name!r} unknown (art/requests/gait/samples/samples.json: {", ".join(names())})') from None


def class_default(cls):
    """the default sample of a movement class (light kai, heavy oswin, robe seraphine)"""
    return index()['class_default'][cls]


def load_trace(name):
    with open(os.path.join(SAMPLES_DIR, info(name)['trace']), encoding='utf-8') as f:
        return json.load(f)


def painted_cells(name):
    """the registered painted 16 cells of the sample (384 x 1024 RGB arrays, hip column x=192, floor 870) or None when
    the strips are not in this checkout"""
    out = []
    for rel in info(name)['painted']:
        p = os.path.join(REPO, rel)
        if not os.path.isfile(p):
            return None
        a = np.asarray(Image.open(p).convert('RGB'))
        out += [a[:, k * 384:(k + 1) * 384] for k in range(a.shape[1] // 384)]
    return out


# ------------------------------------------------------------------ periodic curves
def design(t, K):
    t = np.asarray(t, float)
    cols = [np.ones_like(t)]
    for k in range(1, K + 1):
        cols += [np.cos(2 * np.pi * k * t), np.sin(2 * np.pi * k * t)]
    return np.stack(cols, 1)


def ffit(t, y, K, ridge=RIDGE):
    """ridge-regularised periodic least squares (period 1) through samples at times t -> coefficients"""
    A = design(t, K)
    pen = np.diag([0.0] + [ridge * k ** 4 for k in range(1, K + 1) for _ in (0, 1)])
    return np.linalg.solve(A.T @ A + len(t) * pen, A.T @ np.asarray(y, float))


def feval(c, t):
    """value(s) of the curve c at phase(s) t"""
    K = (len(c) - 1) // 2
    v = design(np.atleast_1d(t), K) @ np.asarray(c, float)
    return float(v[0]) if np.ndim(t) == 0 else v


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


def osc(c, scale, add=0.0):
    """the curve with its oscillation around the mean scaled and an offset added"""
    c = np.array(c, float)
    c[1:] *= scale
    c[0] += add
    return c


def group_of(channel):
    return 'legs' if channel.startswith('leg_') else ('arms' if channel.startswith(('near', 'far')) else 'body')


# ------------------------------------------------------------------ extract
def _abs_down(a, b):
    """screen angle of a -> b from straight down, forward + (x undone from the 3/4 camera)"""
    v = b - a
    return math.degrees(math.atan2(v[0] / COSY, v[1]))


def _abs_up(a, b):
    v = b - a
    return math.degrees(math.atan2(v[0] / COSY, -v[1]))


def _cyc_mid(t, i):
    """phase half way between record i-1 and record i (cyclic)"""
    a = t[i - 1] - (1.0 if i == 0 else 0.0)
    return ((a + t[i]) / 2.0) % 1.0


@functools.lru_cache(maxsize=None)
def extract(name):
    """the sample's library dict (module doc). Cached: the samples are fixed files."""
    meta = info(name)
    d = load_trace(name)
    cx, cy, cw, ch = d['raw_crop_xywh']
    s = cw / d['trace_size_wh'][0]
    floor_raw = d['raw_floor_y_approx']
    floor_t = (floor_raw - cy) / s
    recs = d['records']
    J = [{ALIAS.get(k, k): np.array(v, float) for k, v in r['joints'].items()} for r in recs]
    seg = lambda a, b: float(np.hypot(*(a - b)))
    L = float(np.median([max(seg(j['hip'], j['A_knee']) + seg(j['A_knee'], j['A_ankle']),
                             seg(j['hip'], j['B_knee']) + seg(j['B_knee'], j['B_ankle'])) for j in J]))
    n0 = recs[0]['n']
    cyc = meta['repeat_frame'] - n0
    t = np.array([(r['n'] - n0) / cyc for r in recs])
    rows = []
    for r, j in zip(recs, J):
        row = {'hipH': (floor_t - j['hip'][1]) / L, 'headH': (floor_t - j['head'][1]) / L, 'lean': _abs_up(j['hip'], j['neck'])}
        for tr in 'AB':
            row[tr + 'thigh'] = _abs_down(j['hip'], j[tr + '_knee'])
            row[tr + 'shin'] = _abs_down(j[tr + '_knee'], j[tr + '_ankle'])
            row[tr + 'foot'] = _abs_down(j[tr + '_ankle'], j[tr + '_toe']) - 90.0
            row[tr + 'toe_x'] = (j[tr + '_toe'][0] - j['hip'][0]) / L
            row[tr + 'clear'] = (floor_t - max(j[tr + '_ankle'][1], j[tr + '_toe'][1])) / L
        for pre in ('near', 'far'):
            row[pre + '_ua'] = _abs_down(j[pre + '_shoulder'], j[pre + '_elbow'])
            row[pre + '_fa'] = _abs_down(j[pre + '_elbow'], j[pre + '_hand'])
        touch = r['raw_silhouette_bottom_y'] >= floor_raw - CONTACT_RAW_PX
        m = min(row['Aclear'], row['Bclear'])
        row['down'] = [tr for tr in 'AB' if touch and row[tr + 'clear'] <= m + CONTACT_TRACK_L]
        rows.append(row)
    win = {}
    for tr in 'AB':
        dn = [tr in r['down'] for r in rows]
        k = len(dn)
        on = [i for i in range(k) if dn[i] and not dn[i - 1]]
        off = [i for i in range(k) if not dn[i] and dn[i - 1]]
        if len(on) != 1 or len(off) != 1:
            raise ValueError(f'sample {name}: track {tr} must have one stance window a cycle, contacts {dn}')
        ton, toff = _cyc_mid(t, on[0]), _cyc_mid(t, off[0])
        win[tr] = (ton, (toff - ton) % 1.0)
    co = {}
    for key in rows[0]:
        if key == 'down':
            continue
        vals = np.array([r[key] for r in rows], float)
        if key not in ('hipH', 'headH') and not key.endswith(('toe_x', 'clear')):
            vals = np.degrees(np.unwrap(np.radians(vals)))
        grp = 'legs' if key[1:] in LEG_CH else ('arms' if key.startswith(('near', 'far')) else 'body')
        co[key] = ffit(t, vals, HARMONICS[grp])
    resid = {k: float(np.sqrt(np.mean((feval(co[k], t) - np.array([r[k] for r in rows])) ** 2))) for k in co}
    tA, dA = win['A']
    tB, dBd = win['B']
    dB = (tB - tA) % 1.0
    duty = (dA + dBd) / 2.0
    curves = {}
    for c in LEG_CH:
        a = shift(co['A' + c], tA)
        b = shift(co['B' + c], tA + dB)
        curves['leg_' + c] = (a + b) / 2.0
    for k in ('hipH', 'headH', 'lean'):
        curves[k] = even_only(shift(co[k], tA))
    for k in co:
        if k.startswith(('near', 'far')):
            curves[k] = shift(co[k], tA)
    toe_td = feval(curves['leg_toe_x'], 0.0)
    toe_lo = feval(curves['leg_toe_x'], duty)
    rec_phase = [float((x - tA) % 1.0) for x in t]
    seq = ''.join({0: '.', 1: (r['down'] or ['.'])[0], 2: 'D'}[len(r['down'])] for r in rows)
    return {
        'sample': name, 'class': meta['class'], 'video_sha256': d.get('video_sha256'), 'keys': [r['n'] for r in recs],
        'cycle_frames': cyc, 'fps': meta.get('fps', 24), 'L_trace_px': round(L, 2),
        'duty_A': round(dA, 4), 'duty_B': round(dBd, 4), 'B_after_A': round(dB, 4), 'A_touchdown_phase': round(tA, 4),
        'duty': float(duty), 'airborne': round(max(0.0, 1 - 2 * duty), 4),
        'fit_rms': {k: round(v, 3) for k, v in resid.items()}, 'contact_seq_traced': seq,
        'curves': {k: np.asarray(v, float) for k, v in curves.items()},
        'toe_td_L': float(toe_td), 'toe_lo_L': float(toe_lo),
        'step_L': float((toe_td - toe_lo) / (2 * duty)),      # body travel per step (half cycle) in leg units
        'record_phase': rec_phase,                            # phase of traced record k (= painted cell k + 1)
        'lean_mean_deg': float(curves['lean'][0]),
    }


def blend(libs, weights):
    """weighted sum of aligned curves (every library has its A touchdown at phase 0). weights = {group: [w per lib]}
    (groups legs / body / arms, each list sums to 1). The contact windows stay those of libs[0] (the primary sample):
    a blend never changes the primary's contact pattern."""
    out = {}
    for k in libs[0]['curves']:
        ws = weights[group_of(k)]
        K = max((len(lib['curves'].get(k, libs[0]['curves'][k])) - 1) // 2 for lib in libs)
        acc = np.zeros(2 * K + 1)
        for lib, w in zip(libs, ws):
            if w:
                acc += w * pad(lib['curves'].get(k, libs[0]['curves'][k]), K)
        out[k] = acc
    return out


def nearest_record(lib, phase):
    """(painted sample cell 1..16, phase gap in video frames) of the traced record nearest to `phase` (A touchdown = 0)"""
    gaps = [min(abs(phase - x) % 1.0, 1.0 - abs(phase - x) % 1.0) for x in lib['record_phase']]
    k = int(np.argmin(gaps))
    return k + 1, round(gaps[k] * lib['cycle_frames'], 2)


def summary(lib):
    """the numbers a report prints about a sample (json-friendly)"""
    return {k: lib[k] for k in ('sample', 'class', 'cycle_frames', 'L_trace_px', 'duty', 'airborne', 'step_L', 'toe_td_L',
                                'toe_lo_L', 'contact_seq_traced', 'A_touchdown_phase', 'B_after_A', 'lean_mean_deg')}
