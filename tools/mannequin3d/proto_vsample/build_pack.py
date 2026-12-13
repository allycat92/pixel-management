"""Sample-based reference pack (prototype): a finished video run (sample) -> 2D pose guide for another character.

Input : the sample's trace JSON + fit_<sample>.json (global trace->strip transform, fit_trace.py) + target spec (below).
Output: OUT/pose16.json (joints per cell, contact table, planted-foot x targets, bob, weapon line, checks),
        OUT/guide_a.png, guide_b.png (3072x1024 skeleton-only strips on white, NOT GAME ART),
        OUT/panels_*.png (sample painted key | target idle ghost + target skeleton), OUT/contact_table.md
All coordinates are 384x1024 guide px (x192 = anchor column, y870 = floor), like add_gait strips."""
import sys, os, json, math, numpy as np
from PIL import Image, ImageDraw
from common import *

def rot(v, deg):
    a = math.radians(deg); c, s = math.cos(a), math.sin(a)
    return np.array([c * v[0] - s * v[1], s * v[0] + c * v[1]])   # screen coords (y down): +deg = clockwise on screen

def lean_deg(neck, pelvis):          # + = neck ahead of pelvis (forward lean, facing +x)
    v = neck - pelvis; return math.degrees(math.atan2(v[0], -v[1]))

def ik2(root, target, a, b, side):
    """2-bone IK in 2D. side(+1/-1) picks the bend; returns (mid, target_used, reach_short_px)."""
    d = target - root; L = np.linalg.norm(d); short = 0.0
    if L > a + b - 0.5:
        short = L - (a + b - 0.5); target = root + d / L * (a + b - 0.5); d = target - root; L = a + b - 0.5
    L = max(L, abs(a - b) + 0.5)
    x = (a * a - b * b + L * L) / (2 * L); h = math.sqrt(max(0.0, a * a - x * x))
    u = d / L; n = np.array([-u[1], u[0]])
    m1, m2 = root + u * x + n * h, root + u * x - n * h
    return (m1 if side(m1, m2) else m2), target, short

def interp_joints(recs, fit, n):
    s, tx, ty = fit['s'], fit['tx'], fit['ty']
    keys = [r['n'] for r in recs]; n0, T = keys[0], fit['cycle']
    t = n0 + ((n - n0) % T)
    ext = recs + [dict(recs[0], n=recs[0]['n'] + T)]
    for i in range(len(ext) - 1):
        a, b = ext[i], ext[i + 1]
        if a['n'] <= t <= b['n']:
            w = (t - a['n']) / (b['n'] - a['n'])
            J = {k: (a['j'][k] * (1 - w) + b['j'][k] * w) * s + [tx, ty] for k in a['j'] if k in b['j']}
            near = a if w <= 0.5 else b
            return J, dict(n=t, key_a=a['n'], key_b=b['n'], w=round(w, 3), exact=(w in (0.0, 1.0)), nearest_key=near['n'],
                           nearest_cell=(ext.index(near) % len(recs)) + 1)
    raise ValueError(n)

def build(spec):
    S = spec['sample']; T = spec['target']; out = spec['out']; os.makedirs(out, exist_ok=True)
    fit = json.load(open(S['fit'])); fit['cycle'] = S['cycle_frames']
    d, recs = load_trace(fit['trace'])
    cells = strip_cells(fit['strips'])
    N = 16
    ns = S.get('schedule_n') or [S['start_n'] + S['cycle_frames'] / N * i for i in range(N)]
    samp = [interp_joints(recs, fit, n) for n in ns]
    # ---- sample contact table (per leg: lower trace foot; airborne if the lower foot is > air_px above the floor ref)
    def foot_low(J, L): return max(J[L + '_ankle'][1], J[L + '_toe'][1])
    flo = S['foot_floor_y']
    ctab = []
    for J, m in samp:
        a, b = foot_low(J, 'A'), foot_low(J, 'B')
        lead = 'A' if a >= b else 'B'
        ctab.append(dict(n=round(m['n'], 2), A_low=round(a, 1), B_low=round(b, 1),
                         contact=(lead if max(a, b) >= flo - S['air_px'] else '.'), **{k: m[k] for k in ('exact', 'nearest_key', 'nearest_cell', 'key_a', 'key_b', 'w')}))
    seq = ''.join(c['contact'] for c in ctab)
    # planted windows per leg (cyclic): landing = first cell of a run of that leg
    land = {L: [i for i in range(N) if seq[i] == L and seq[i - 1] != L] for L in 'AB'}
    # ---- target retarget
    r = T['ratios']; P = T['personality']
    lean_s = [lean_deg(J['neck'], J['pelvis']) for J, _ in samp]
    lean_mean = float(np.mean(lean_s))
    sh_off = {k: np.median([J[k] - J['neck'] for J, _ in samp], axis=0) for k in ('near_shoulder', 'far_shoulder')}
    sh_std = {k: float(np.std([np.linalg.norm(J[k] - J['neck'] - sh_off[k]) for J, _ in samp])) for k in sh_off}
    # median 2D leg segment lengths of the sample (foreshortening kept per frame, scaled)
    k_stride = None
    # natural planted ankle retreat of the sample per cell (for stride choice)
    retreat = []
    for i in range(N):
        j = (i + 1) % N
        for L in 'AB':
            if seq[i] == L and seq[j] == L:
                retreat.append(samp[i][0][L + '_ankle'][0] - samp[j][0][L + '_ankle'][0])
    nat = float(np.median(retreat)) * r['leg']
    step = T['run_stride_game'] / 8 / T['scale']           # src px the planted foot must move back per drawn cell
    k_stride = T.get('stride_k') or step / nat
    tgt, warn = [], []
    for i, (J, m) in enumerate(samp):
        c = ctab[i]
        # pelvis: legs scaled, upright raise, footfall dip after each landing
        since = min(((i - l) % N) for l in land['A'] + land['B']) if (land['A'] + land['B']) else 0
        dip = P['dip_profile'][since] if since < len(P['dip_profile']) else 0.0
        pel = np.array([J['pelvis'][0] + T['dx'], FLOOR - (FLOOR - J['pelvis'][1]) * r['leg'] - P['raise'] + dip])
        lean = P['lean_abs'] + (lean_s[i] - lean_mean) * P['lean_sway_k']
        tv = J['neck'] - J['pelvis']; tv = rot(tv, lean - lean_s[i]) * r['trunk']
        neck = pel + tv
        hv = rot(J['head'] - J['neck'], lean - lean_s[i] - P['chin_up']) * r['head']
        head = neck + hv
        sho = {k: neck + rot(sh_off[k] if P['lock_shoulders'] else (J[k] - J['neck']), lean - lean_s[i]) * r['shoulder'] for k in sh_off}
        Tj = dict(pelvis=pel, neck=neck, head=head, near_shoulder=sho['near_shoulder'], far_shoulder=sho['far_shoulder'])
        Tj['_meta'] = dict(lean=round(lean, 2), dip=dip)
        tgt.append(Tj)
    # legs: stride-compressed FK, then planted ankles locked to an even retreat, 2-bone IK (knee forward)
    def solve_legs(final):
        lowest_sole = S['sole_y']
        for L in 'AB':
            ank_fk = []
            for i, (J, m) in enumerate(samp):
                pel = tgt[i]['pelvis'] - [0, drops.get(i, 0) if final else 0]
                rel = (J[L + '_ankle'] - J['pelvis']) * r['leg']; rel[0] *= k_stride
                ank_fk.append(pel + rel)
            ank = [a.copy() for a in ank_fk]
            planted = [seq[i] == L for i in range(N)]
            for l in land[L]:
                i = l
                x0 = ank_fk[l][0]
                k = 0
                while planted[i % N] and k < N:
                    ank[i % N][0] = x0 - step * k
                    k += 1; i += 1
            for i, (J, m) in enumerate(samp):
                pel = tgt[i]['pelvis']
                a = np.linalg.norm(J[L + '_knee'] - J['pelvis']) * r['leg']; b = np.linalg.norm(J[L + '_ankle'] - J[L + '_knee']) * r['leg']
                ft = (J[L + '_toe'] - J[L + '_ankle']) * r['leg']
                A = ank[i].copy()
                if planted[i]:
                    A[1] = lowest_sole - max(0.0, ft[1])            # lowest of ankle / toe on the sole line
                else:
                    A[1] = min(A[1], lowest_sole - max(0.0, ft[1]) - P['swing_clear_min'])
                knee, A2, short = ik2(pel, A, a, b, lambda m1, m2: m1[0] > m2[0])
                if short > 0.5 and planted[i] and not final:
                    drops[i] = max(drops.get(i, 0), short + 0.5)
                if short > 0.5 and final:
                    warn.append(f'cell {i+1} leg {L}: ankle out of reach by {short:.1f} px (pelvis would have to drop)')
                tgt[i][L + '_knee'] = knee; tgt[i][L + '_ankle'] = A2; tgt[i][L + '_toe'] = A2 + ft
                tgt[i]['_meta'][L] = 'planted' if planted[i] else 'swing'

    drops = {}
    solve_legs(False)
    nd = {}
    for i in range(N):
        v = max(drops.get(i, 0), 0.5 * drops.get((i - 1) % N, 0), 0.5 * drops.get((i + 1) % N, 0))
        if v > 0: nd[i] = v
    drops_needed = dict(drops); drops.clear(); drops.update(nd)
    if P.get('symmetrize_bob'):
        # the two half-cycles must repeat (gait_body H2 lesson): pelvis y(i) and y(i+8) -> the lower of the two
        y = [tgt[i]['pelvis'][1] + drops.get(i, 0) for i in range(N)]
        for i in range(N):
            v = max(y[i], y[(i + N // 2) % N]) - tgt[i]['pelvis'][1]
            if v > 0: drops[i] = v
    for i, dy in drops.items():
        for k in ('pelvis', 'neck', 'head', 'near_shoulder', 'far_shoulder'):
            tgt[i][k] = tgt[i][k] + [0, dy]
        tgt[i]['_meta']['reach_drop'] = round(dy, 1)
    solve_legs(True)
    # weapon carry (target's own, not the sample's) + arm IK
    W = T['weapon']; arm = T['arms']
    for i, Tj in enumerate(tgt):
        ph = 2 * math.pi * (i - W['lag']) / (N / 2)
        ang = W['abs_angle'] + W['swing'] / 2 * math.sin(ph)
        u = np.array([math.cos(math.radians(ang)), -math.sin(math.radians(ang))])
        fist = Tj['pelvis'] + W['near_fist_from_pelvis']
        Tj['weapon'] = dict(kind=W['kind'], butt=fist - u * W['back'], tip=fist + u * W['length'], angle=round(ang, 2))
        far_fist = fist + u * W['two_hand_along']
        for side, hand, bend in (('near', fist, arm['near_elbow']), ('far', far_fist, arm['far_elbow'])):
            sh = Tj[side + '_shoulder']
            a, b = arm['upper'], arm['fore']
            pick = (lambda m1, m2: m1[0] < m2[0]) if bend == 'back' else (lambda m1, m2: m1[1] > m2[1])
            sols = []
            for pk in (pick, lambda m1, m2, p=pick: not p(m1, m2)):
                el, h2, short = ik2(sh, hand, a, b, pk)
                fa = h2 - el
                wr = (math.degrees(math.atan2(-u[1], u[0]) - math.atan2(-fa[1], fa[0])) + 180) % 360 - 180
                pen = 0 if 0 <= wr <= 120 else min(abs(wr), abs(wr - 120))
                sols.append((pen, len(sols), el, h2, short, wr))
            pen, alt, el, h2, short, wr = sols[0] if T['arms'].get('keep_elbow_side', True) else min(sols)
            Tj['_meta'][side + '_wrist_deg_if_flipped'] = round(sols[1][5], 1)
            if short > 0.5: warn.append(f'cell {i+1} {side} arm short by {short:.1f} px')
            Tj[side + '_elbow'] = el; Tj[side + '_hand'] = h2
            Tj['_meta'][side + '_wrist_deg'] = round(wr, 1)
            Tj['_meta'][side + '_elbow_side'] = ('preferred ' if alt == 0 else 'flipped ') + bend
            if not (0 <= wr <= 120): warn.append(f'cell {i+1} {side} 2D wrist reading {wr:.0f} deg (2D only - the 0..120 rule is 3D, see report)')
    # bounds
    for i, Tj in enumerate(tgt):
        xs = [v[0] for k, v in Tj.items() if not k.startswith('_') and k != 'weapon'] + [Tj['weapon']['tip'][0], Tj['weapon']['butt'][0]]
        ys = [v[1] for k, v in Tj.items() if not k.startswith('_') and k != 'weapon'] + [Tj['weapon']['tip'][1]]
        Tj['_meta']['x_range'] = [round(min(xs)), round(max(xs))]; Tj['_meta']['tip_xy'] = [round(Tj['weapon']['tip'][0]), round(Tj['weapon']['tip'][1])]
        if max(xs) > T['band'][1] - 8 or min(xs) < T['band'][0] + 8: warn.append(f'cell {i+1}: joints/weapon x {min(xs):.0f}..{max(xs):.0f} outside band {T["band"]} -8')
    # ---- metrics: target vs sample (cookie-cutter guard)
    def series(js, f): return np.array([f(j) for j in js])
    sj = [J for J, _ in samp]
    met = {}
    for name, f in (('pelvis_y', lambda j: j['pelvis'][1]), ('head_y', lambda j: j['head'][1]), ('lean', lambda j: lean_deg(j['neck'], j['pelvis'])),
                    ('near_hand_dx', lambda j: j['near_hand'][0] - j['pelvis'][0]), ('far_hand_dx', lambda j: j['far_hand'][0] - j['pelvis'][0]),
                    ('shoulder_span', lambda j: abs(j['near_shoulder'][0] - j['far_shoulder'][0]))):
        a, b = series(sj, f), series(tgt, f)
        met[name] = dict(sample_range=round(float(a.max() - a.min()), 1), sample_mean=round(float(a.mean()), 1),
                         target_range=round(float(b.max() - b.min()), 1), target_mean=round(float(b.mean()), 1),
                         corr=round(float(np.corrcoef(a, b)[0, 1]), 2) if a.std() > 1e-6 and b.std() > 1e-6 else None)
    # joint distance after aligning pelvis, in leg units (L = sample thigh+shin median)
    Lleg = float(np.median([np.linalg.norm(J['A_knee'] - J['pelvis']) + np.linalg.norm(J['A_ankle'] - J['A_knee']) for J in sj]))
    jd = []
    for J, Tj in zip(sj, tgt):
        ks = [k for k in J if k in Tj and not k.startswith(('blade', 'mace', 'bow'))]
        jd.append(np.mean([np.linalg.norm((J[k] - J['pelvis']) - (Tj[k] - Tj['pelvis'])) for k in ks]) / Lleg)
    met['mean_joint_offset_L'] = round(float(np.mean(jd)), 3)
    legk = ['A_knee', 'A_ankle', 'B_knee', 'B_ankle']
    met['leg_joint_offset_L'] = round(float(np.mean([np.mean([np.linalg.norm((J[k] - J['pelvis']) - (Tj[k] - Tj['pelvis'])) for k in legk]) / Lleg for J, Tj in zip(sj, tgt)])), 3)
    armk = ['near_elbow', 'near_hand', 'far_elbow', 'far_hand']
    met['arm_joint_offset_L'] = round(float(np.mean([np.mean([np.linalg.norm((J[k] - J['pelvis']) - (Tj[k] - Tj['pelvis'])) for k in armk]) / Lleg for J, Tj in zip(sj, tgt)])), 3)
    met['sample_shoulder_roll_std_px'] = {k: round(v, 1) for k, v in sh_std.items()}
    res = dict(about='Sample-based run reference (prototype, NOT GAME ART). Guide px 384x1024, anchor x192, floor y870.',
               sample=dict(trace=fit['trace'], strips=fit['strips'], fit={k: fit[k] for k in ('s', 'tx', 'ty', 'mean_iou')},
                           schedule_n=[round(n, 2) for n in ns], contact_seq=seq, landings={L: [l + 1 for l in v] for L, v in land.items()},
                           lean_mean=round(lean_mean, 2), natural_planted_retreat_px_per_cell=round(nat, 1),
                           natural_stride_game=round(nat * 8 * T['scale'], 1)),
               target=dict(sheet=T['sheet'], run_stride_game=T['run_stride_game'], planted_retreat_px_per_cell=round(step, 2),
                           stride_k=round(k_stride, 3), ratios=r, personality=P, weapon=W),
               cells=[], metrics=met, warnings=warn)
    for i, (Tj, c) in enumerate(zip(tgt, ctab)):
        res['cells'].append(dict(cell=i + 1, sample=c, joints={k: [round(float(v[0]), 1), round(float(v[1]), 1)] for k, v in Tj.items() if not k.startswith('_') and k != 'weapon'},
                                 weapon={k: ([round(float(v[0]), 1), round(float(v[1]), 1)] if hasattr(v, '__len__') and not isinstance(v, str) else v) for k, v in Tj['weapon'].items()},
                                 meta=Tj['_meta']))
    json.dump(res, open(os.path.join(out, 'pose16.json'), 'w'), indent=1)
    render(res, samp, cells, recs, fit, T, out)
    return res

BONES = [('pelvis', 'neck', 'trunk'), ('neck', 'head', 'trunk'), ('near_shoulder', 'far_shoulder', 'trunk'),
         ('pelvis', 'A_knee', 'A'), ('A_knee', 'A_ankle', 'A'), ('A_ankle', 'A_toe', 'A'),
         ('pelvis', 'B_knee', 'B'), ('B_knee', 'B_ankle', 'B'), ('B_ankle', 'B_toe', 'B'),
         ('near_shoulder', 'near_elbow', 'N'), ('near_elbow', 'near_hand', 'N'), ('far_shoulder', 'far_elbow', 'F'), ('far_elbow', 'far_hand', 'F')]
COL = {'trunk': (40, 40, 40), 'A': (0, 120, 255), 'B': (255, 110, 0), 'N': (0, 170, 60), 'F': (150, 60, 200)}

def draw_skel(dr, J, W=None, dy=0, w=5, head_r=40, planted=()):
    P = lambda k: (J[k][0], J[k][1] - dy)
    if W is not None:
        dr.line([(W['butt'][0], W['butt'][1] - dy), (W['tip'][0], W['tip'][1] - dy)], fill=(0, 200, 220), width=w)
    for a, b, t in BONES:
        if a in J and b in J:
            dr.line([P(a), P(b)], fill=COL[t], width=w)
    if 'head' in J:
        x, y = P('head'); dr.ellipse([x - head_r, y - head_r, x + head_r, y + head_r], outline=(40, 40, 40), width=3)
    for L in planted:
        x, y = P(L + '_ankle'); dr.rectangle([x - 9, y - 9, x + 9, y + 9], outline=COL[L], width=3)

def render(res, samp, cells, recs, fit, T, out):
    # guide strips (skeleton only, white bg) — what the painter overlays
    for half, name in ((0, 'guide_a.png'), (1, 'guide_b.png')):
        im = Image.new('RGB', (CW * 8, 1024), 'white'); dr = ImageDraw.Draw(im)
        for k in range(8):
            c = res['cells'][half * 8 + k]; J = {a: np.array(v) + [k * CW, 0] for a, v in c['joints'].items()}
            Wp = {a: (np.array(v) + [k * CW, 0] if isinstance(v, list) else v) for a, v in c['weapon'].items()}
            dr.line([(k * CW, FLOOR), ((k + 1) * CW - 1, FLOOR)], fill=(0, 0, 0)); dr.line([(k * CW + CX, FLOOR - 6), (k * CW + CX, FLOOR + 6)], fill=(0, 0, 0))
            dr.rectangle([k * CW + T['band'][0], 0, k * CW + T['band'][1], 1023], outline=(220, 220, 220))
            draw_skel(dr, J, Wp, planted=[L for L in 'AB' if c['meta'][L] == 'planted'])
            dr.text((k * CW + 6, 6), f"cell {half*8+k+1}  contact {c['sample']['contact']}  NOT GAME ART", fill=(0, 0, 0))
        im.save(os.path.join(out, name))
    # panels: sample nearest painted key + sample skeleton | target idle ghost + target skeleton
    idle = np.asarray(Image.open(os.path.join(REPO, T['idle_png'])).convert('RGB')).astype(int)[:, :CW]
    im_m = fg_mask(idle); ghost = np.full_like(idle, 255); ghost[im_m] = (idle[im_m] * 0.35 + 255 * 0.65).astype(int)
    ghost = np.roll(ghost, T['idle_dx'], axis=1)
    y0, y1 = 380, 900
    for part in range(2):
        P = Image.new('RGB', (CW * 2 * 4, (y1 - y0 + 24) * 2), 'white')
        for q in range(8):
            i = part * 8 + q; c = res['cells'][i]; J, m = samp[i]
            col, row = (q % 4) * 2 * CW, (q // 4) * (y1 - y0 + 24)
            key = cells[m['nearest_cell'] - 1].astype(np.uint8)
            a = Image.fromarray(key).crop((0, y0, CW, y1)); da = ImageDraw.Draw(a)
            draw_skel(da, J, None, dy=y0, w=3, head_r=0)
            b = Image.fromarray(ghost.astype(np.uint8)).crop((0, y0, CW, y1)); db = ImageDraw.Draw(b)
            Jt = {k: np.array(v) for k, v in c['joints'].items()}; Wt = {k: (np.array(v) if isinstance(v, list) else v) for k, v in c['weapon'].items()}
            db.line([(0, FLOOR - y0), (CW, FLOOR - y0)], fill=(0, 0, 0))
            draw_skel(db, Jt, Wt, dy=y0, w=4, head_r=36, planted=[L for L in 'AB' if c['meta'][L] == 'planted'])
            P.paste(a, (col, row + 20)); P.paste(b, (col + CW, row + 20))
            dd = ImageDraw.Draw(P)
            tag = 'exact key' if m['exact'] else f"between n{m['key_a']}/{m['key_b']} w{m['w']}"
            dd.text((col + 4, row + 4), f"cell {i+1}: sample n{m['n']:.1f} ({tag}); painted ref = sample cell {m['nearest_cell']} | target  contact {c['sample']['contact']}", fill=(0, 0, 0))
        P.save(os.path.join(out, f'panels_{part+1}.png'))

if __name__ == '__main__':
    build(json.load(open(sys.argv[1])))
