"""3D-mannequin guides for a movement request folder (owner decision 2026-11-28: graphics via a virtual 3D mannequin ->
motion -> sprite strips -> the painter paints the character over them; who paints = specs/carry3d.json `painter.name`,
common.load_painter - GPT until the owner switches back to Antigravity).

  python3 tools/mannequin3d/request.py sheet/captain/blademaster --out DIR [--force]     # guides only (scratch)
  python3 tools/art/gait_requests.py --write sheet/captain/blademaster --guides 3d [--force]   # the whole request + README
  python3 tools/mannequin3d/request.py sheet/hero/astel --cells 16 [--out DIR] [--force]   # 16-cell sample-based guide
  python3 tools/mannequin3d/request.py sheet/hero/astel --cells 16 --check                # verify that folder

--cells 16 (plan docs/plans/2026-11-30_video_sample_runs.md): the character's carry3d `retarget` block drives the fitted
mannequin with a finished video run's rhythm (retarget.py) -> art/requests/gait/<prefix>__<sheet>/retarget16/ (names16:
the guide strips are 3072 x 1024, 8 slots each, cells 1-8 / 9-16, the same file names as the 8-cell set; pose.json with
16 frames and a contact table; the painter's reference panels; the owner's compare panel; distinct.json; README.md).
Refuses a stride knob != 1 and any FAIL (checks or distinctness) unless --allow-fail.

Writes the same request-folder files as the 2D path (tools/art/run_request_guides.py build()), from the character's fitted
3D mannequin (specs/carry3d.json entry whose `sheet` is the sheet id; fit.py, motions.py, checks.py):
  guide_<p>_a.png / _b.png        the 3D guide strips with joint dots (SPEC.md colours), the held prop as a see-through ghost
                                  (teal outline, dashed where a body part is in front) and a teal ring on each holding hand;
                                  1536x1024, 4 slots of 384, hip column x=192, standing soles on y=870, #FF00FF
  guide_<p>_plain_a.png / _b.png  the same without dots, rings and ground line (the underlay to paint over)
  size_<p>_a.png / _b.png         the SIZE panel (accepted idle, faint, placed as the engine places it, with the cyan outline of
                                  the 3D mannequin's first frame of the strip at the same scale) + the 4 guide frames with the
                                  floor line, hip columns, 32-px band, planted-toe ticks and the flight line
                                  (run_request_guides.size_panel - the same drawing as the 2D requests)
  pose.json                       the run_base / heavy_base / robe_base schema at the sheet's own scale (phase3.json) plus
                                  `mannequin3d` (marker: carry key, sha256 of the carry entry and of every guide PNG,
                                  camera, personality, check results); `source` names tools/mannequin3d, so add_gait.py
                                  compares deliveries against these guides (m3d_match) and receive.py attaches with it
  preview_<p>.gif                 the 8 frames at guide size, at the class cadence
  preview_<p>_game_x4.gif         the 8 frames as the add_gait window at the sheet scale, x4

Refuses (Fail) when the character has no carry3d.json entry, when its gait does not match the sheet's movement class
(tools/art/specs/gait_classes.json), when the entry carries a `hold` (its props / notes describe art that is being
redrawn - e.g. marisol: bow measured on the old sheet, owner 12-05 gunpowder weapons only), when the fit falls back to the coarse registered cell, and when any mannequin check
FAILs (checks.py) - a guide that breaks the floor / planted-foot / band / wrist-range rules never reaches a painter.
Writes only into the request folder (or --out). Deterministic: the same inputs give byte-identical files.
"""
import argparse
import hashlib
import json
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(REPO, 'tools', 'art'))

import build  # noqa: E402
import checks  # noqa: E402
import fit as fitmod  # noqa: E402
import run_request_guides as rg  # noqa: E402
from common import CARRY_JSON, CELL, ANCHOR, load_carry, load_painter, sheet_scale, on_bg, save_gif, strip_of  # noqa: E402
from motions import gait_spec, leg_factor, personality  # noqa: E402
from render import Camera, SLOT_W  # noqa: E402

GAIT_OF = {'light': 'run_light', 'heavy': 'run_heavy', 'robe': 'run_robe'}
YAW, CHEST_OPEN = 15.0, 30.0
MARK = 'tools/mannequin3d (request.py) 3D mannequin guide - a MANNEQUIN, never game art (add_gait refuses it)'


def carry_entry(sid, path=CARRY_JSON):
    """(key, entry) of the carry3d.json character whose `sheet` is sid -> Fail when there is none"""
    chars = load_carry(path)
    hits = [(k, v) for k, v in chars.items() if v.get('sheet') == sid]
    if not hits:
        raise rg.Fail(f'{sid}: no entry in {os.path.relpath(path, REPO)} - fit and author the character there first '
                      '(props, arms, weapon_limit, personality), then build its 3D request')
    if len(hits) > 1:
        raise rg.Fail(f'{sid}: {len(hits)} entries in carry3d.json ({", ".join(k for k, _ in hits)})')
    return hits[0]


SHA_SKIP = ('retarget', 'hold')   # the 16-cell retarget block (retarget.py) and a `hold` note do not change the 8-cell 3D guides


def not_held(sid, key, entry):
    """refuse to build guides from an entry whose props / notes describe art that is being redrawn (`hold`: why, until when)"""
    if entry.get('hold'):
        raise rg.Fail(f'{sid}: carry3d.json {key} is on hold - {entry["hold"]}')


def carry_sha(entry):
    e = {k: v for k, v in entry.items() if k not in SHA_SKIP}
    return hashlib.sha256(json.dumps(e, sort_keys=True, ensure_ascii=False).encode('utf-8')).hexdigest()


def file_sha(p):
    with open(p, 'rb') as f:
        return hashlib.sha256(f.read()).hexdigest()


def names(prefix):
    return ([f'guide_{prefix}_{h}.png' for h in 'ab'] + [f'guide_{prefix}_plain_{h}.png' for h in 'ab']
            + [f'size_{prefix}_{h}.png' for h in 'ab'] + ['pose.json', f'preview_{prefix}.gif', f'preview_{prefix}_game_x4.gif'])


def render(sid, cls=None, carry_path=CARRY_JSON):
    """fit + gait + checks for one sheet -> dict (no files written)"""
    cls = cls or rg.movement_class(sid)
    key, entry = carry_entry(sid, carry_path)
    not_held(sid, key, entry)
    if entry.get('gait') != GAIT_OF[cls]:
        raise rg.Fail(f'{sid}: carry3d.json {key} gait {entry.get("gait")!r} but the sheet is {cls} ({GAIT_OF[cls]}) in '
                      'tools/art/specs/gait_classes.json')
    carry = dict(entry)
    carry.setdefault('chest_open', CHEST_OPEN)
    try:
        pz = personality(carry)
    except ValueError as e:
        raise rg.Fail(f'{sid}: {e}')
    P, rep, _ = fitmod.fit(sid, YAW, override=carry.get('fit_override'))
    if rep['coarse_source']:
        raise rg.Fail(f'{sid}: the fit fell back to the coarse registered cell ({rep["source"]}) - the accepted idle drawing '
                      f'art/inbox/{os.path.basename(rep["source"])} must be in this checkout (git fetch origin art-inbox)')
    scale = sheet_scale(sid)
    cam = Camera(yaw=YAW)
    spec = gait_spec(carry['gait'], scale, leg_factor(P))
    g = build.render_gait(P, carry, spec, cam, scale)
    res = [(checks.OK, f'fit source: {rep["source"]}')]
    res += checks.gait_checks(spec, g['recs'], g['bodies'], g['plain'], cam, carry)
    return {'key': key, 'entry': entry, 'carry': carry, 'personality': pz, 'P': P, 'rep': rep, 'scale': scale, 'cam': cam,
            'spec': spec, 'g': g, 'checks': res, 'cls': cls, 'idle': build.idle_span(P, carry, YAW)}


def build_request(sid, outdir, cls=None, man=None, force=False, carry_path=CARRY_JSON, allow_fail=False):
    """write the 3D guide files of one request folder -> geometry dict like run_request_guides.build() (+ 'm3d')"""
    man = man or rg.load_json(rg.MANIFEST)
    geo = rg.geometry(sid, man)
    cls = cls or rg.movement_class(sid)
    p = rg.PREFIX[cls]
    files = names(p)
    os.makedirs(outdir, exist_ok=True)
    if not force:
        there = [n for n in files if os.path.exists(os.path.join(outdir, n))]
        if there:
            raise rg.Fail(f'{outdir}: {", ".join(there)} already there - pass --force to rebuild')
    r = render(sid, cls, carry_path)
    fails = [m for lv, m in r['checks'] if lv == checks.FAIL]
    if fails and not allow_fail:
        raise rg.Fail(f'{sid}: the 3D mannequin fails its checks - fix specs/carry3d.json first:\n    ' + '\n    '.join(fails))
    g, spec = r['g'], r['spec']
    strips = [np.asarray(strip_of(g['slots'][k * 4:(k + 1) * 4])) for k in range(2)]
    plains = [np.asarray(strip_of(g['plain'][k * 4:(k + 1) * 4])) for k in range(2)]
    # files from an older request (2D: a stale scaled pose.json is replaced below; nothing else of the 2D set differs in name)
    for k, half in enumerate('ab'):
        Image.fromarray(strips[k]).save(os.path.join(outdir, f'guide_{p}_{half}.png'), optimize=True)
        Image.fromarray(plains[k]).save(os.path.join(outdir, f'guide_{p}_plain_{half}.png'), optimize=True)
    local_pose = os.path.join(outdir, 'pose.json')
    try:
        pj = os.path.relpath(local_pose, REPO).replace(os.sep, '/')
    except ValueError:
        pj = local_pose.replace(os.sep, '/')
    if pj.startswith('..'):
        pj = local_pose.replace(os.sep, '/')
    frames = g['recs']
    flight_any = any(fr.get('phase') == 'flight' for fr in frames)
    notes = ('3D MANNEQUIN (tools/mannequin3d, fitted to this character): shading = depth - lighter parts are NEARER the viewer, '
             'darker parts farther; keep that depth order when you paint (the nearer part is drawn over the farther one). The '
             'teal see-through shape is the held weapon; the teal ring marks the hand that holds it. PAINT OVER EVERY MANNEQUIN '
             'PIXEL - add_gait.py refuses strips with mannequin colours or a recoloured mannequin silhouette.',)
    for k, half in enumerate('ab'):
        frs = [fr for fr in frames if fr.get('strip') == half]
        rg.size_panel(geo, cls, half, strips[k], frs, flight_any, f'3D {pj}', os.path.join(outdir, f'size_{p}_{half}.png'),
                      outline_strip=plains[k], notes=notes)
    ms = spec['ms']
    save_gif([im.crop((0, 380, SLOT_W, 900)) for im in g['slots']], os.path.join(outdir, f'preview_{p}.gif'), ms)
    save_gif([on_bg(c, floor_y=ANCHOR[1]).resize((CELL * 4, CELL * 4), Image.Resampling.NEAREST) for c in g['cells']],
             os.path.join(outdir, f'preview_{p}_game_x4.gif'), ms)
    pose = build.gait_pose_json(spec, r['P'], r['cam'], r['carry'], frames, r['rep'], r['scale'])
    pose['source'] = MARK
    pose['mannequin3d'] = {
        'tool': 'tools/mannequin3d/request.py',
        'carry': os.path.relpath(carry_path, REPO).replace(os.sep, '/'), 'carry_key': r['key'],
        'carry_sha256': carry_sha(r['entry']),
        'sheet_scale_from': 'art/requests/phase3.json',
        'painter': load_painter(carry_path),
        'weapon_limit': r['carry'].get('weapon_limit', {'min': 0.0, 'max': 120.0}),
        'personality': r['personality'],
        'guides': {n: file_sha(os.path.join(outdir, n)) for n in files if n.endswith('.png') and n.startswith('guide_')},
        'checks': [f'[{lv}] {m}' for lv, m in r['checks']],
        # the fitted mannequin in the idle stance: head top, belt band centre, head top -> belt (the body length to keep)
        'idle': r['idle'],
        'shading': 'cel shading by depth: lighter = nearer the viewer, darker = farther (near limbs light, far limbs dark)',
    }
    with open(local_pose, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(pose, f, ensure_ascii=False, indent=1)
        f.write('\n')
    geo.update(cls=cls, prefix=p, pose=pj, source_pose=pj, scaled=False, strips=[f'guide_{p}_a.png', f'guide_{p}_b.png'],
               idle_offset=rg.idle_panel(geo)[3], files=files,
               m3d={'key': r['key'], 'entry': r['entry'], 'personality': r['personality'], 'checks': r['checks'],
                    'spec': spec, 'fit': r['rep'], 'painter': load_painter(carry_path)})
    return geo


def verify(folder, sid, carry_path=CARRY_JSON):
    """--check of a 3D request folder (no rendering): the marker, the carry entry unchanged since the guides were made, the
    guide PNGs unchanged, every file there -> list of problems"""
    errs = []
    local = os.path.join(folder, 'pose.json')
    try:
        with open(local, encoding='utf-8') as f:
            pose = json.load(f)
    except (OSError, ValueError) as e:
        return [f'pose.json unreadable ({e})']
    m = pose.get('mannequin3d') or {}
    if 'mannequin3d' not in str(pose.get('source', '')) or not m:
        return ['pose.json is not a 3D mannequin guide (no mannequin3d marker)']
    p = os.path.basename(folder).split('__', 1)[0]
    for n in names(p):
        if not os.path.exists(os.path.join(folder, n)):
            errs.append(f'{n} missing')
    for n, h in (m.get('guides') or {}).items():
        fp = os.path.join(folder, n)
        if os.path.exists(fp) and file_sha(fp) != h:
            errs.append(f'{n} changed since the 3D build (sha256) - rebuild with gait_requests.py --write {sid} --guides 3d --force')
    try:
        key, entry = carry_entry(sid, carry_path)
        if key != m.get('carry_key') or carry_sha(entry) != m.get('carry_sha256'):
            errs.append(f'specs/carry3d.json {key} changed since the guides were made - gait_requests.py --write {sid} --guides 3d --force')
    except rg.Fail as e:
        errs.append(str(e))
    try:
        if abs(sheet_scale(sid) - pose.get('scale', 0)) > 1e-9:
            errs.append(f'pose.json scale {pose.get("scale")} != phase3.json scale {sheet_scale(sid)}')
    except SystemExit as e:
        errs.append(str(e))
    bad = [c for c in m.get('checks', []) if c.startswith('[FAIL]')]
    if bad:
        errs.append(f'the guides were built with failing checks: {bad}')
    return errs


# ------------------------------------------------------------------ 16-cell sample-based requests (retarget.py)
MARK16 = 'tools/mannequin3d (request.py --cells 16, retarget.py) 3D mannequin guide - a MANNEQUIN, never game art (add_gait refuses it)'
RETARGET_DIR = 'retarget16'


def names16(prefix):
    """the files of a 16-cell request folder: two 3072 x 1024 strips of 8 slots (cells 1-8 / 9-16), the same names as the
    8-cell set so add_gait (m3d_match) and the delivery tools read them alike, plus the contact table, the painter's
    reference panels, the owner's compare panel and the distinctness report"""
    return ([f'guide_{prefix}_{h}.png' for h in 'ab'] + [f'guide_{prefix}_plain_{h}.png' for h in 'ab']
            + ['pose.json', 'contact_table.md', f'refpanel_{prefix}_1.png', f'refpanel_{prefix}_2.png', f'compare_{prefix}.png',
               'distinct.json', f'preview_{prefix}.gif', f'preview_{prefix}_game_x4.gif', 'README.md'])


def default_out16(sid, cls):
    stem = sid.replace('sheet/', '').replace('/', '_')
    return os.path.join(REPO, 'art', 'requests', 'gait', f'{rg.PREFIX[cls]}__{stem}', RETARGET_DIR)


def build_request16(sid, outdir, force=False, carry_path=CARRY_JSON, allow_fail=False, log=None):
    """the 16-cell guides of one request folder from the character's carry3d `retarget` block (retarget.py) -> dict.
    Refuses (rg.Fail): no carry entry / no retarget block, a gait that is not the sheet's class, the coarse fit, a stride
    knob != 1 (the registered runStride is kept: battle ground speed), files already there without force, and any FAIL
    (checks or distinctness) unless allow_fail."""
    import retarget
    cls = rg.movement_class(sid)
    key, entry = carry_entry(sid, carry_path)
    not_held(sid, key, entry)
    if entry.get('gait') != GAIT_OF[cls]:
        raise rg.Fail(f'{sid}: carry3d.json {key} gait {entry.get("gait")!r} but the sheet is {cls} ({GAIT_OF[cls]})')
    if not entry.get('retarget'):
        raise rg.Fail(f'{sid}: carry3d.json {key} has no `retarget` block (sample, blend, knobs) - author it first '
                      '(tools/mannequin3d/retarget.py doc)')
    if abs(float((entry['retarget'].get('knobs') or {}).get('stride', 1.0)) - 1.0) > 1e-9:
        raise rg.Fail(f'{sid}: retarget stride knob != 1 - a request keeps the registered runStride (preview other strides '
                      'with retarget.py)')
    p = rg.PREFIX[cls]
    files = names16(p)
    os.makedirs(outdir, exist_ok=True)
    if not force:
        there = [n for n in files if os.path.exists(os.path.join(outdir, n))]
        if there:
            raise rg.Fail(f'{outdir}: {", ".join(there)} already there - pass --force to rebuild')
    try:
        r = retarget.run(key, outdir, carry_path=carry_path, log=log or (lambda s: None))
    except ValueError as e:
        raise rg.Fail(f'{sid}: {e}')
    if r['res']['rep']['coarse_source']:
        raise rg.Fail(f'{sid}: the fit fell back to the coarse registered cell - the idle drawing must be in this checkout')
    fails = [m for lv, m in r['checks'] if lv == checks.FAIL]
    if fails and not allow_fail:
        raise rg.Fail(f'{sid}: the 16-cell guide fails its checks - change the retarget block (or the thresholds after the '
                      'owner\'s look) first:\n    ' + '\n    '.join(fails))
    pose_path = os.path.join(outdir, 'pose.json')
    with open(pose_path, encoding='utf-8') as f:
        pose = json.load(f)
    pose['source'] = MARK16
    pose['mannequin3d'] = {
        'tool': 'tools/mannequin3d/request.py --cells 16 (retarget.py)', 'cells': 16,
        'carry': os.path.relpath(carry_path, REPO).replace(os.sep, '/'), 'carry_key': key,
        'carry_sha256_full': hashlib.sha256(json.dumps(entry, sort_keys=True, ensure_ascii=False).encode('utf-8')).hexdigest(),
        'sheet_scale_from': 'art/requests/phase3.json', 'painter': load_painter(carry_path),
        'weapon_limit': entry.get('weapon_limit', {'min': 0.0, 'max': 120.0}),
        'guides': {n: file_sha(os.path.join(outdir, n)) for n in files if n.startswith('guide_') and n.endswith('.png')},
        'checks': [f'[{lv}] {m}' for lv, m in r['checks']],
    }
    with open(pose_path, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(pose, f, ensure_ascii=False, indent=1)
        f.write('\n')
    write_readme16(outdir, sid, key, entry, p, dict(r, pose=pose), load_painter(carry_path))
    return {'sid': sid, 'key': key, 'cls': cls, 'prefix': p, 'files': files, 'checks': r['checks'], 'out': outdir}


INBOX16 = 'art/inbox/gait/retarget16'   # 16-cell deliveries: a folder of their own (like gait/video16/<G>/), so that a held
                                       # 8-cell delivery at art/inbox/gait/<stem>_run_a/b.png is never overwritten


def delivery16(sid):
    """the art-inbox paths of a 16-cell delivery -> (strip a, strip b, aseprite)"""
    stem = sid.replace('sheet/', 'sheet_').replace('/', '_') + '_run'
    return (f'{INBOX16}/{stem}_a.png', f'{INBOX16}/{stem}_b.png', f'{INBOX16}/{stem}.aseprite')


def _cell16(i):
    """an 8-cell frame number of a personality note -> the same moment in 16 cells (G_k -> G_2k-1)"""
    return 2 * i - 1


def write_readme16(outdir, sid, key, entry, p, r, painter):
    """the painter's README of a 16-cell request: what to draw (look, personality), the per-cell feet / contact table,
    the weapon and robe rules with this guide's numbers, the reference panels (look only), the delivery paths and checks.
    Facts only - the owner judges the art."""
    import retarget
    import gait_requests as gq
    rt = entry['retarget']
    res, reg = r['res'], r['reg']
    pose = r['pose']
    frames = pose['frames']
    cls = res['info']['cls']
    light = cls == 'light'
    n = len(frames)
    a_png, b_png, ase = delivery16(sid)
    pj = os.path.join(outdir, 'pose.json')
    rel = os.path.relpath(pj, REPO)
    pj = pj if rel.startswith('..') else rel.replace(os.sep, '/')
    req = entry.get('request') or {}
    pz = entry.get('personality') or {}
    ms = int(round(reg['ms_cell'][0] * reg['cells_registered'] / n))
    per = res['info']['step_src'] / (n / 2)
    scale = reg['scale']
    sample = res['motion']['sample']
    blend = res['motion'].get('blend') or {}
    blend_txt = '; '.join(f'{g} ' + ', '.join(f'{o} {w:.0%}' for o, w in d.items()) for g, d in blend.items()) or '없음'
    W = [f.get('weapon_px') for f in frames]
    wa = [w for f in frames for w in (f.get('weapon_angle') or [])]
    face = next(((lv, m) for lv, m in r['checks'] if ' vs face:' in m), None)
    hem = [f['hem']['bottom_above_floor_px'] for f in frames if f.get('hem')]
    cut = [f"{frames[i]['frame']} {'near' if s_ == 'N' else 'far'}" for (i, s_) in sorted(res['kick'])]
    name = gq.phase3_item(sid).get('name') or key
    span = lambda v: f'{min(v):.0f}' if round(min(v)) == round(max(v)) else f'{min(v):.0f}~{max(v):.0f}'
    _, table = retarget.contact_table(res, r['r'], scale)
    table = '\n'.join(ln for ln in table.splitlines() if ln.startswith('|'))
    L = [
        f'# {name} — 16칸 달리기 가이드 (표본 {sample} 리듬 + {key} 성격, 3D 마네킹 — 게임 그림 아님) · `{sid}` → `{a_png[len("art/inbox/"):-6]}`',
        '',
        f'**상태: 시험(파일럿) 요청 — 오너 2026-11-30 "아스텔로 시험 진행해", 계획 `docs/plans/2026-11-30_video_sample_runs.md`.** '
        f'그림: **{painter}**. **오너가 가이드 움직임(`preview_{p}.gif`, `preview_{p}_game_x4.gif`)과 비교판 `compare_{p}.png` 을 보고 '
        '"이 캐릭터답게 뛴다"고 승인하기 전에는 그리지 않는다.** 승인은 `art/requests/dot_queue.md` 줄로 알린다.',
        '',
        f'**무엇**: 완성된 영상 달리기({sample})에서 발 닿는 시점·발이 그리는 길·오르내림만 가져와, 이 캐릭터의 승인된 대기 그림에 맞춘 '
        f'3D 마네킹을 16칸으로 움직였다(`tools/mannequin3d/retarget.py`, `specs/carry3d.json` 의 `{key}.retarget`). 관절 각도와 그림은 '
        '표본에서 가져오지 않았다. 그 위에 캐릭터를 칸마다 덧그리고, 마네킹 픽셀은 하나도 남기지 않는다.',
        '',
        '| 파일 | 내용 |',
        '|---|---|',
        f'| `guide_{p}_a.png` / `guide_{p}_b.png` | **자세·자리·깊이 가이드** G1~G8 / G9~G16. 3072x1024, 384px 칸 8개, 칸마다 엉덩이 열 x=192, '
        '디딘 발바닥 y=870, 배경 #FF00FF. 관절 점, 든 무기는 청록 — 몸보다 가까운 곳은 불투명(몸·얼굴 위에), 몸 뒤로 가는 곳은 점선 윤곽; '
        '로브는 반투명(다리가 비쳐 보인다). 쥔 손에 청록 고리. 명암 = 깊이(밝음 = 가까움) |',
        f'| `guide_{p}_plain_a.png` / `_b.png` | 같은 칸, 점·고리·바닥 줄 없음 — 밑그림(언더레이)용 |',
        f'| `refpanel_{p}_1.png` / `_2.png` | **참고판 (보기만 — 베끼지 말 것)**: 칸마다 왼쪽 = 이 가이드, 오른쪽 = 같은 순간의 표본 '
        f'{sample} 칠한 칸. 옷 주름, 가려짐, 깊이를 보고 배우는 용도. 표본의 모양·색·자세를 옮기지 않는다 |',
        f'| `compare_{p}.png` | 오너 비교판 (네 줄: {key} / 성격을 뺀 것 / 예전 8칸 3D 가이드 / 표본 영상 달리기) |',
        f'| `preview_{p}.gif` / `preview_{p}_game_x4.gif` | 움직임 미리보기 (가이드 크기 / 게임 크기 x4, {ms}ms 박자) |',
        '| `pose.json` | 16칸의 좌표·보폭·관절·접지 표·검사 결과 (`mannequin3d.cells` 16). `check_delivery.py --pose`, `add_gait.py --pose` 에 쓴다 |',
        '| `contact_table.md` | 칸별 발 표 (아래와 같다) |',
        '| `distinct.json` | "서로 다른가" 검사 숫자 (표본만 / 성격 뺀 것 / 같은 부류 다른 캐릭터) |',
        f'| `art/inbox/{entry["sheet"].replace("sheet/", "sheet_").replace("/", "_")}.png` | **승인된 전투 시트** — 디자인·색·크기의 기준 (1번 자세 = 대기) |',
        '',
        '## 모습과 성격',
        '',
        f'- 모습: {req.get("look_ko") or req.get("look") or "(승인된 시트 그대로)"}',
        f'- 이번 달리기의 성격: {rt.get("summary_ko") or "-"}',
        f'- 표본: {sample} (섞기: {blend_txt}). 성격 손잡이(표본 기준 상대값): '
        + ', '.join(f'{k} {v:g}' for k, v in res['motion']['knobs'].items() if v != retarget.NEUTRAL[k]) + '.',
    ]
    if pz.get('notes_ko'):
        L.append('- 이 캐릭터의 개성 (8칸 요청과 같은 문장 — 그 안의 G 번호는 8칸 기준: 16칸에서는 G1→G1, G2→G3, G3→G5, G5→G9, '
                 'G6→G11, G7→G13):')
        L += [f'  - {t}' for t in pz['notes_ko']]
    L += [
        '',
        '## 칸·박자·보폭',
        '',
        f'- 16칸: a 띠 = G1~G8, b 띠 = G9~G16. G1 = 가까운 발이 닿는 순간, G9 = 먼 발이 닿는 순간. 한 칸 {ms}ms '
        f'(등록된 8칸 {reg["ms_cell"][0]}ms 의 절반 — 한 바퀴 시간은 그대로).',
        f'- 보폭 = 등록된 runStride {reg["run_stride_game"]} 게임 px (원본 {reg["step_px"]} px) — 전투 속 걸음 속도는 그대로. '
        f'**디딘 발끝은 칸마다 정확히 {per:.1f} px(원본, 게임 {per * scale:.2f} px) 왼쪽으로** 물러난다(엔진이 유닛을 runStride/8 씩 옮긴다). '
        '납품 검사가 같은 발의 미끄러짐을 잰다(전투 화면 2px 넘으면 실패).',
        '- 이 가이드에서 잰 값: ' + next((m for _, m in r['checks'] if m.startswith('planted toe slip')), '-') + '.',
        '',
        '## 칸별 발 표 (접지)',
        '',
        '디딘 발끝 x 는 엉덩이 열(x=192)에서 잰 원본 px(+ = 앞). 칸 안 좌표로는 192 + 값. 발바닥 높이는 y=870 위로 몇 px.',
        '',
        table,
        '',
        '칸 안 좌표 (발 앞끝·뒤끝, 든 발의 높이):',
        '',
        '```',
    ]
    L += [ln.strip() for ln in gq.feet_table(pose, light)]
    L += [
        '```',
        '',
        '- 디딘 발(위 표의 "feet down")은 발바닥을 y=870 에 붙이고 표의 x 에 둔다. 칸이 넘어가도 디딘 발은 정확히 그만큼만 물러난다 — '
        '앞뒤로 밀리지 않는다.',
        '- "toe leaving the floor (toe-off)" 칸: 그 발은 디딤이 끝나 막 떨어지는 중이다 — 발끝만 바닥 줄에 닿게(뒤꿈치 듦) 그린다.',
        '- 든 발은 표의 높이만큼 떠서 앞으로만 간다(뒤로 돌아가지 않는다). 지나가는 칸에서 든 발이 디딘 다리 뒤에 숨지 않게 둔다.',
        '',
        '## 지팡이(무기) 규칙',
        '',
    ]
    if W and all(W):
        lens = [w['length_px'] for w in W]
        ft = [w['fist_tip_px'] for w in W]
        L += [
            f'- **한 덩어리의 단단한 물체**: 밑동→끝 {span(lens)} px, 주먹→끝 {span(ft)} px — '
            '모든 칸에서 같은 길이. 곧은 자루는 밑동부터 끝까지 한 직선, 휘거나 줄이거나 늘이지 않는다.',
        ]
    if wa:
        L.append(f'- **손목 0~120도**: 손잡이 축은 아래팔 선에서 0~120도 안 (이 가이드: '
                 f'{min(w["deg"] for w in wa):.0f}~{max(w["deg"] for w in wa):.0f}도). 덜렁거리게 꺾지 않는다.')
    order = next((m for _, m in r['checks'] if 'near-hand prop vs face depth order' in m), None)
    near = bool(W and all(W) and W[0].get('hand') == 'N')
    if near:
        ov = []
        if order:
            for tok in order.split('per frame ', 1)[1].split(';')[0].split():
                fr, px = tok.split(':')
                if int(px):
                    ov.append(f'{fr} {px}px')
        L.append('- **지팡이는 얼굴 앞에 (오너 2026-11-30)**: 보는 사람 쪽(가까운) 손으로 든다 — 지팡이와 얼굴·머리가 겹치는 곳에서는 '
                 '**지팡이를 앞에 그리고 그 부분의 얼굴·머리를 가린다. 얼굴을 지팡이 위에 그리지 않는다.** 얼굴 가까이 지나가는 것은 괜찮다. '
                 '얼굴 폭을 줄여 끼워 넣지 말고 대기 그림의 얼굴 크기 그대로 두고, 지팡이는 표의 자리에 둔다. 가이드는 지팡이가 몸·얼굴보다 '
                 '가까운 곳을 불투명 청록으로 그렸다'
                 + (f' — 이 가이드에서 코 앞으로 {face[1].split("closest ")[1].split(" ")[0]} px 가 가장 가깝고' if face else '')
                 + (f', 겹치는 칸: {", ".join(ov)} (지팡이가 앞)' if ov else ', 겹치는 칸은 없다') + '.')
    elif face:
        L.append('- **얼굴**: 무기와 얼굴이 겹치면 가이드의 앞뒤(명암·점선)를 따른다. 이 가이드에서 코 앞으로 '
                 + face[1].split('closest ')[1].split(' ')[0] + ' px 가 가장 가깝다.')
    L += ['- 칸마다 밑동·주먹·끝 좌표(±4px):', '', '```']
    L += [ln.strip() for ln in gq.weapon_table(pose, light)]
    L += ['```', '']
    if entry.get('robe'):
        pf = [f['hem'].get('push_front_px', 0.0) for f in frames if f.get('hem')]
        pb = [f['hem'].get('push_back_px', 0.0) for f in frames if f.get('hem')]
        legs = next((m for _, m in r['checks'] if m.startswith('leg outside robe')), '')
        split = bool(entry.get('robe_split'))
        L += [
            '## 로브 자락 규칙',
            '',
            f'- 자락 아래 끝은 바닥 위 약 {span(hem)} px. 가이드의 반투명 로브 = 로브의 크기·자락 높이와 **다리가 천을 미는 모양**을 알려 '
            '주는 대리 모양이다. 천의 작은 흔들림은 그 위에 한 칸 늦게, 매끈하게 그린다.',
        ]
        if not split:
            L += [
                '- **다리가 로브를 뚫지 않는다 (오너 2026-11-30)**: 허벅지·무릎·정강이는 모든 칸에서 자락 윤곽 **안**에 있다 — 자락 아래 끝 '
                '밑으로 보이는 발·발목만 괜찮다. 앞·뒷자락 사이 트임으로 바지가 보이는 것은 대기 그림대로 괜찮지만, 다리가 자락 윤곽 밖으로 '
                '나가면 안 된다.',
                '- **천은 다리에 밀린다**: 앞으로 나온 무릎이 앞자락을 밀어 불룩하게 한다(가슴에서 무릎까지 천이 당겨지고 무릎에서 아래 끝까지 '
                '늘어진다); 뒤로 뻗은 정강이가 뒷자락을 뒤로 민다. 밀린 자락은 다리가 떠난 뒤 몇 칸에 걸쳐 천천히 돌아온다(튀지 않는다). '
                f'이 가이드: 뒷자락 아래 끝이 다리에 밀려 나간 폭 {min(pb):.0f}~{max(pb):.0f} px, 앞자락 {min(pf):.0f}~{max(pf):.0f} px '
                '— 칸마다 가이드의 로브 모양을 따른다.',
            ]
        else:
            L.append('- **트인 로브 예외 (carry3d `robe_split`, 오너가 이 캐릭터에만 허락)**: 트임 사이로 다리가 자락 밖에 보여도 된다.')
        if legs:
            L.append(f'- 검사(leg outside robe): 다리(허벅지·무릎·정강이)가 자락 윤곽 밖으로 나온 최대 폭 '
                     f'{legs.split("max excursion ")[1].split(",")[0]} (모든 칸).')
        L += [
            f'- **발도 자락을 뚫지 않는다**: 뒤로 찬 발이 자락 뒤로 나와도 되지만 자락 아래 끝 높이 근처에 둔다. 자락 밖에서 발이 자락 아래 끝보다 {retarget.PIERCE_ROWS}px 넘게 위로 '
            '보이면 안 된다 (가이드는 이 규칙에 맞춰 뒤꿈치 차올림을 깎았다'
            + (f': 깎은 칸 {", ".join(cut)}' if cut else '') + ').',
            '- 자락은 바닥에 닿지 않고, 발과 함께 앞뒤로 튀지 않는다.',
            '',
        ]
    L += [
        '## 참고판 — 보기만',
        '',
        f'- `refpanel_{p}_1.png` (G1~G8), `_2.png` (G9~G16): 오른쪽 칸은 표본 {sample} 의 칠한 그림. **{retarget.LOOK_ONLY}.** '
        '옷 주름이 어디서 접히는지, 무엇이 무엇을 가리는지, 깊이를 어떻게 칠했는지만 본다.',
        '- 받은 그림은 표본 칸과 겹쳐 본다: 실루엣이 표본 칸과 IoU 0.8 이상이면 경고 (베낀 그림·색만 바꾼 그림은 받지 않는다).',
        '',
        '## 납품',
        '',
        f'- art-inbox 브랜치: `{a_png}` (G1~G8) + `{b_png}` (G9~G16), 각 3072x1024, 배경 #FF00FF. Aseprite 원본이 있으면 `{ase}` (16프레임).',
        f'- `art/inbox/gait/{os.path.basename(a_png)}` / `_b.png` 는 8칸 납품 자리다 — 쓰지 않는다(그 자리의 8칸 그림을 덮어쓰지 않는다).',
        f'- `art/inbox/NOTES.md` 에 절 「{a_png[len("art/inbox/"):-6]}」 + 「## 판정 — {a_png[len("art/inbox/"):-6]}」 를 적고 멈춘다.',
        '- 클라우드가 받은 뒤: '
        f'`python3 tools/art/receive.py {a_png[len("art/inbox/"):-6]}` (= 아래 검사 + `add_gait.py --dry-run`). 직접: '
        f'`python3 tools/art/check_delivery.py {a_png} --gait-pair {b_png} --pose {pj} --copy-check`. '
        '그림이 좋은지는 오너가 직접 판정하고, 승인하시면 그때 등록한다.',
        '',
        '## 자동 검사 (가이드, 사실만 — 판단은 오너)',
        '',
    ]
    L += [f'- [{lv}] {m}' for lv, m in r['checks'] if lv != 'OK']
    L.append(f'- OK {sum(1 for lv, _ in r["checks"] if lv == "OK")}개 (전부 `pose.json` mannequin3d.checks)')
    L += [
        '',
        '## Prompt for GPT (short)',
        '',
        '```',
        f'TASK: paint the 16-cell RUN of {key} over this folder\'s 3D MANNEQUIN (guide_{p}_a/b.png, 8 cells each), one figure per',
        '384-px slot, as two PNG strips on art-inbox:',
        f'  {a_png}  = cells G1..G8',
        f'  {b_png}  = cells G9..G16',
        'DO NOT START until the owner has approved this guide (dot_queue.md row).',
        'Keep the accepted idle\'s body, face, colours and pixel size exactly; follow the mannequin\'s pose, depth (light = near)',
        'and placement cell by cell. Planted soles on y=870 at the table\'s x; a planted toe retreats exactly',
        f'{per:.1f} px a cell. The staff is ONE rigid object (same length every cell, straight shaft), wrist 0..120 deg to the',
        'forearm. It is held in the NEAR (viewer-side) hand: where staff and face/head overlap, draw the STAFF IN FRONT and hide',
        'that part of the face - never the face over the staff (close to the face is fine; keep the idle face size).',
        *(['Legs never pierce the robe: thighs, knees and shins stay inside the robe outline in every cell (only feet below the',
           'hem may show). The robe front bulges over the forward knee and the back is pushed out by the trailing shin, then',
           'settles over the next cells - follow the mannequin robe cell by cell. A kicked foot may show behind the robe but not',
           'more than 8 px above the hem line.'] if entry.get('robe') and not entry.get('robe_split') else
          (['Split robe (owner exception robe_split): legs may show in the split.'] if entry.get('robe') else [])),
        f'The refpanels show the painted {sample} at the same moment: LOOK ONLY - never trace, copy or recolour it.',
        'Cover every mannequin pixel. When done, write the NOTES.md sections and stop.',
        '```',
    ]
    with open(os.path.join(outdir, 'README.md'), 'w', encoding='utf-8', newline='\n') as f:
        f.write('\n'.join(L) + '\n')


def verify16(folder, sid, carry_path=CARRY_JSON):
    """--check of a 16-cell request folder: the marker, every file, the guides and the carry entry (retarget block
    included) unchanged since the build, no FAIL -> list of problems"""
    try:
        with open(os.path.join(folder, 'pose.json'), encoding='utf-8') as f:
            pose = json.load(f)
    except (OSError, ValueError) as e:
        return [f'pose.json unreadable ({e})']
    m = pose.get('mannequin3d') or {}
    if m.get('cells') != 16 or pose.get('frames_per_cycle') != 16:
        return ['pose.json is not a 16-cell retarget guide (mannequin3d.cells / frames_per_cycle)']
    errs = []
    p = rg.PREFIX[rg.movement_class(sid)]
    errs += [f'{n} missing' for n in names16(p) if not os.path.exists(os.path.join(folder, n))]
    for n, h in (m.get('guides') or {}).items():
        fp = os.path.join(folder, n)
        if os.path.exists(fp) and file_sha(fp) != h:
            errs.append(f'{n} changed since the build (sha256) - request.py {sid} --cells 16 --force')
    try:
        key, entry = carry_entry(sid, carry_path)
        full = hashlib.sha256(json.dumps(entry, sort_keys=True, ensure_ascii=False).encode('utf-8')).hexdigest()
        if key != m.get('carry_key') or full != m.get('carry_sha256_full'):
            errs.append(f'specs/carry3d.json {key} (retarget block included) changed since the guides were made')
    except rg.Fail as e:
        errs.append(str(e))
    bad = [c for c in m.get('checks', []) if c.startswith('[FAIL]')]
    if bad:
        errs.append(f'the guides were built with failing checks: {bad}')
    return errs


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('sheet', help='manifest id, png stem or short id (class_warrior)')
    ap.add_argument('--out', help='folder to write (the 8-cell request folder is written by gait_requests.py --write; '
                                  '--cells 16 default: art/requests/gait/<prefix>__<sheet>/retarget16/)')
    ap.add_argument('--cells', type=int, choices=(8, 16), default=8,
                    help='16: the sample-based 16-cell guide from the carry3d `retarget` block (retarget.py)')
    ap.add_argument('--check', action='store_true', help='--cells 16: verify the folder instead of building it')
    ap.add_argument('--allow-fail', action='store_true', help='--cells 16: write even when a check FAILs (a look only)')
    ap.add_argument('--force', action='store_true')
    ap.add_argument('--carry', default=CARRY_JSON)
    a = ap.parse_args(argv)
    man = rg.load_json(rg.MANIFEST)
    if a.cells == 16:
        try:
            sid = rg.resolve(a.sheet, man)
            out = os.path.abspath(a.out) if a.out else default_out16(sid, rg.movement_class(sid))
            if a.check:
                errs = verify16(out, sid, a.carry)
                for e in errs:
                    print(f'   {e}')
                print(f'{sid} 16-cell {out}: ' + ('OK' if not errs else f'{len(errs)} problem(s)'))
                return 1 if errs else 0
            g16 = build_request16(sid, out, a.force, a.carry, a.allow_fail, log=print)
        except rg.Fail as e:
            print(f'request.py: {e}', file=sys.stderr)
            return 1
        print(f'{sid} [{g16["cls"]}] 16-cell -> {out}: {" ".join(g16["files"])}')
        return 0
    if not a.out:
        ap.error('--out is required for --cells 8')
    try:
        sid = rg.resolve(a.sheet, man)
        geo = build_request(sid, os.path.abspath(a.out), None, man, a.force, a.carry)
    except rg.Fail as e:
        print(f'request.py: {e}', file=sys.stderr)
        return 1
    for lv, msg in geo['m3d']['checks']:
        print(f'   [{lv}] {msg}')
    print(f'{sid} [{geo["cls"]}] 3D -> {a.out}: {" ".join(geo["files"])}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
