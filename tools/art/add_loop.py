#!/usr/bin/env python3
"""손으로 그린 동작 루프(길드 홀 주점 주인의 잔 닦기·술 따르기 등)를 이미 등록된 시트에 이름 붙은 애니메이션으로 붙인다.

  python3 tools/art/add_loop.py <시트 id | 시트 png 이름> --anim act --src art/inbox/loop/<시트 png 이름>_<anim>/
        [--ms 120 | --ms 120,120,200,...] [--seam idle|loop] [--dry-run --work DIR] [--allow-draft]
  python3 tools/art/add_loop.py <시트> --anim act --remove [--dry-run --work DIR]
  python3 tools/art/add_loop.py <시트> --reattach        # register_sheet.py 가 시트·작은 판을 다시 등록한 뒤 부른다 (손으로 불러도 된다)

  예 (G78 주점 주인): python3 tools/art/add_loop.py sheet/npc/barkeep --anim act --src art/inbox/loop/sheet_npc_barkeep_act/ --dry-run --work /tmp/act
                     python3 tools/art/add_loop.py sheet/npc/barkeep --anim act --src art/inbox/loop/sheet_npc_barkeep_act/

배달 (GPT / PC 가 art-inbox 에 올리는 것):
  art/inbox/loop/<시트 png 이름>_<anim>/f01.png ... fNN.png   (NN = 04..12, 빠진 번호 없이; --src 에 폴더를 주면 이 이름만 읽는다)
  두 가지 판 중 하나 (모든 프레임이 같은 판·같은 크기):
  - 원본 판 (기본, 권장): 그 시트의 정지 전신 요청서(art/requests/standee.json)와 같은 캔버스 — 1024x1024, 배경은 요청서의 단색
    (주점 주인 #FF00FF; 일반 단원 틀은 #00FF00), 발바닥 맨 아래 픽셀 y=870(요청서 feet_y), 같은 배율(머리 약 110px, scale 0.1654),
    등록된 대기 그림(art/inbox/<시트 png 이름>.png)과 같은 자리·같은 크기. 대기 그림 위에 고쳐 그린다.
    → 게임 칸도 작은 판도 대기 그림과 같은 변환(sheets.py 의 shrink_pose → outline → paint_pose, 작은 판은 0.4배)으로 원본에서 바로 만든다.
  - 게임 판: 칸 크기 그대로(주점 주인 96x96), 투명 배경(또는 단색), 발 = 칸의 anchor(48,92 → 발바닥 맨 아래 줄 y=91). 도트를 직접 찍은 프레임.
    → 칸은 그대로 쓰고(팔레트에만 맞춤), 작은 판은 그 칸을 0.4배로 줄여 만든다 (원본 판보다 얼굴 속이 덜 또렷하다).

하는 일:
  - 맞춤: 첫 프레임을 등록된 대기 첫 칸(idle 0)과 실루엣 IoU 가 가장 높게 겹치는 자리에 놓는다 (원본 격자의 위상 x·y 와 칸 안의 ±2px 이동을 찾는다).
    모든 프레임을 같은 위상·같은 이동으로 바꾼다 — 프레임마다 따로 맞추지 않는다 (몸이 흔들리면 안 된다). 작은 판도 같은 방법으로 등록된 작은 판의 대기 첫 칸에.
  - 팔레트: 새로 만들지 않는다. 등록된 시트의 기본 칸에 있는 색(열쇠 색·점 색은 요청서 그대로)에만 맞춘다 → 대기 칸과 같은 색만 쓴다.
  - 시트 png 아래 새 줄로 칸을 붙인다 (add_gait.py 의 이동 칸과 같은 방식: 기본 칸은 그대로, 붙인 칸은 이동 칸 run → walk 다음에 이름 순).
    manifest 항목의 sheet 에: frames 에 새 칸, anims.<anim> = {from, to, ms[]}, loops.<anim> = {src, ms, seam, mode, fit} (다시 붙일 때 쓴다).
  - 작은 판(길드 홀 0.4배 띠, manifest small)에도 같은 프레임을 대기 칸 뒤에 붙인다: small.anims.<anim> = {from, to, ms[]} (띠 안의 칸 번호).
    small.frames 는 그대로 대기 칸 수다 (js 는 그 수로 숨쉬기를 돌린다). 작은 판이 없는 시트면 칸만 붙이고 알린다 (길드 홀은 실시간 축소).
검사 (하나라도 FAIL 이면 아무것도 쓰지 않는다. --dry-run 은 미리보기는 쓴다):
  - 프레임 수 4..12, 모두 같은 크기, 판(원본 / 게임)을 알 수 있는 크기
  - 발 줄: 칸에서 맨 아래 줄이 대기 칸의 맨 아래 줄보다 내려가면 FAIL (발이 바닥에 묻힌다), 1px 넘게 뜨면 WARN.
    원본 판은 프레임마다 원본의 맨 아래 픽셀도 알린다 (y=870 에서 6px 넘게 벗어나면 WARN)
  - 칸 밖: 그림이 칸(가장자리 1px 여유) 밖으로 나가면 FAIL — 줄이거나 밀지 않는다
  - 팔레트 표류: 팔레트에 맞추기 전 색이 대기 팔레트의 가장 가까운 색에서 RGB 거리 48 넘게 떨어진 픽셀의 비율 — 12% 넘으면 FAIL, 5% 넘으면 WARN
    (다른 옷 색·다른 조명으로 다시 그린 프레임). 대기 첫 칸과 색 쓰임 분포 차이(총변동)가 0.35 넘으면 WARN
  - 이음매: --seam idle (기본, 한 번 하고 숨쉬기로 돌아가는 동작): 첫 프레임·끝 프레임 ↔ 가장 잘 겹치는 대기 칸 실루엣 IoU 0.75 미만 FAIL, 0.88 미만 WARN.
    --seam loop (스스로 도는 고리, 예: 걷기): 끝 프레임 ↔ 첫 프레임 같은 기준. 이웃 프레임끼리 IoU 0.70 미만이면 WARN (빠진 프레임)
  - 초안 자리(art/concepts/, art/requests/, drafts/, nai_*, guides/ 폴더)의 그림은 거부 (sheets.py 와 같은 규칙). --allow-draft 는 시험용, 언제나 --dry-run
기본 시트를 다시 등록하면 (sheets.py → register_sheet.py, --small-only 의 --attach-small 포함): register_sheet.py 가 loops 기록을 새 항목에 옮기고
  이 도구를 --reattach 로 불러 기록된 원본에서 다시 붙인다 (원본이 없으면 크게 경고 — 게임은 그 동작 없이 숨쉬기만 한다).
필요: Pillow + NumPy
"""
import argparse
import copy
import json
import os
import re
import shlex
import sys
import tempfile

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import sheets as sh  # noqa: E402
import add_gait as ag  # noqa: E402

ANIM_RE = re.compile(r'^[a-z][a-z0-9_]{1,15}$')
# 전투 엔진·add_gait 가 쓰는 이름은 받지 않는다 (같은 시트를 전투가 쓰면 그 동작으로 읽힌다)
RESERVED = {'idle', 'windup', 'strike', 'attack', 'hit', 'cast', 'die', 'run', 'walk'}
FRAME_RE = re.compile(r'^f(\d{2})\.png$')
MIN_N, MAX_N = 4, 12
DEFAULT_MS = 120
ALPHA = 0.45
SHIFT = 2                    # 맞춤: 칸 안에서 가로로 찾는 이동 (게임 px)
# 이음매 IoU: 12-07 잰 값 — 등록된 주점 주인 대기 원본을 그대로 넣으면 0.92-0.95 (등록 뒤 sheets.py 정리 규칙이 바뀌어 머리 위 1줄 차이)
SEAM_FAIL, SEAM_WARN = 0.75, 0.88
JUMP_WARN = 0.70
DRIFT_TOL = 48.0             # 팔레트 표류: 가장 가까운 대기 팔레트 색까지 RGB 거리
DRIFT_FAIL, DRIFT_WARN = 0.12, 0.05
USE_WARN = 0.35              # 대기 첫 칸과 색 쓰임 분포의 총변동
SRC_FEET_WARN = 6            # 원본 판: 맨 아래 픽셀이 feet_y 에서 이만큼(원본 px) 넘게 벗어나면 WARN
log = sh.log


class Fail(Exception):
    pass


# ───────── 저장소 · manifest (--root 는 시험용) ─────────

class Repo:
    def __init__(self, root):
        self.root = os.path.abspath(root)
        self.manifest = os.path.join(self.root, 'assets', 'art', 'manifest.json')

    def path(self, rel):
        return rel if os.path.isabs(rel) else os.path.join(self.root, rel)

    def rel(self, p):
        p = os.path.abspath(p)
        for base in (self.root, sh.ROOT):
            if p.startswith(base + os.sep):
                return os.path.relpath(p, base).replace(os.sep, '/')
        return p

    def load(self):
        if not os.path.exists(self.manifest):
            raise Fail(f'{self.manifest} 가 없다')
        with open(self.manifest, encoding='utf-8') as f:
            return json.load(f)

    def save(self, man):
        """register_sheet.py · add_gait.py 와 같은 모양으로 쓴다."""
        tmp = self.manifest + '.tmp'
        with open(tmp, 'w', encoding='utf-8') as f:
            json.dump(man, f, ensure_ascii=False, indent=2, sort_keys=True)
            f.write('\n')
        os.replace(tmp, self.manifest)

    def rgba(self, rel):
        return np.asarray(Image.open(self.path(rel)).convert('RGBA'))


# ───────── 원본 프레임 ─────────

def frame_paths(src, repo):
    """--src: 폴더 하나 (f01.png..fNN.png) 또는 png 목록 (준 순서대로)."""
    if len(src) == 1 and os.path.isdir(repo.path(src[0])):
        d = repo.path(src[0])
        names = sorted(n for n in os.listdir(d) if FRAME_RE.match(n))
        if not names:
            raise Fail(f'{src[0]} 에 f01.png .. fNN.png 프레임이 없다')
        nums = [int(FRAME_RE.match(n).group(1)) for n in names]
        if nums != list(range(1, len(nums) + 1)):
            raise Fail(f'{src[0]}: 프레임 번호가 f01 부터 빠짐없이 이어져야 한다 (지금: {", ".join(names)})')
        stray = sorted(n for n in os.listdir(d) if n.lower().endswith('.png') and not FRAME_RE.match(n))
        if stray:
            log(f'  주의: {src[0]} 의 {", ".join(stray)} 는 프레임 이름(fNN.png)이 아니라 읽지 않는다')
        return [os.path.join(d, n) for n in names]
    out = []
    for p in src:
        q = repo.path(p)
        if not os.path.isfile(q):
            raise Fail(f'원본이 없다: {p}')
        if not q.lower().endswith('.png'):
            raise Fail(f'{p}: png 만 받는다')
        out.append(q)
    return out


def draft_reason(path):
    why = sh.novelai_draft_reason(path)
    if why:
        return why
    if 'guides' in os.path.realpath(path).split(os.sep)[:-1]:
        return 'guides/ 폴더 안의 파일 (뼈대 가이드)'
    return None


def matte_frame(arr, mode):
    """→ (rgb float, 알파 0..1). 게임 판의 투명 배경은 그대로, 단색 배경은 sheets.py 와 같은 키 제거."""
    if mode == 'cell' and (arr[..., 3] < 255).any():
        rgb = arr[..., :3].astype(np.float32)
        a = (arr[..., 3] >= 128).astype(np.float32)
        rgb[a == 0] = 0
        return rgb, a
    rgb, a, _ = sh.matte(np.ascontiguousarray(arr))
    if mode == 'cell':
        a = (a > 0.5).astype(np.float32)
    return rgb, a


# ───────── 한 프레임 → 칸 ─────────

class Style:
    """시트의 칠하기 규칙: 팔레트(열쇠 색·점 색 제외), 열쇠 색, 점 색."""

    def __init__(self, pal, keys, roles, spots, key_tol):
        self.pal, self.keys, self.roles, self.spots, self.key_tol = pal, keys, roles, spots, key_tol
        full = [pal] + [k for k in (keys, spots) if len(k)]
        self.full = np.unique(np.concatenate(full).astype(np.float32), axis=0)


def union_bbox(frames):
    boxes = [sh.bbox(a) for _, a in frames]
    return (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))


def grid_of(frames, scale):
    """원본 → 칸 격자. sheets.py 가 대기 자세를 줄인 것과 같은 격자: 1번 프레임의 그림 상자(bbox, 알파 0.02)를 (round(w·배율), round(h·배율))
    칸으로 BOX 축소한다 — 1번 프레임이 대기 그림과 같으면 대기 칸과 같은 칸이 나온다. 다른 프레임이 그 상자 밖으로 나가면(잔을 든 팔이
    머리 위로) 상자를 게임 px 단위로 넓힌다 (넓힌 원본 px = 칸 수 x 원본/칸 비, 반올림 — 격자가 어긋나는 양은 0.1 게임 px 아래).
    모든 프레임이 같은 격자로 줄어든다 (프레임마다 따로 자르면 몸이 흔들린다)."""
    x0, y0, x1, y1 = (int(v) for v in sh.bbox(frames[0][1]))
    w, h = x1 - x0, y1 - y0
    nw, nh = max(1, int(round(w * scale))), max(1, int(round(h * scale)))
    ux0, uy0, ux1, uy1 = (int(v) for v in union_bbox(frames))

    def ext(E, n, L):
        if E <= 0:
            return 0, 0
        k = int(np.ceil(E * n / L)) + 1
        return k, int(round(k * L / n))
    kl, el = ext(x0 - ux0, nw, w)
    kr, er = ext(ux1 - x1, nw, w)
    kt, et = ext(y0 - uy0, nh, h)
    kb, eb = ext(uy1 - y1, nh, h)
    return {'box': (x0 - el, y0 - et, x1 + er, y1 + eb), 'size': (nw + kl + kr, nh + kt + kb), 'first': (x0, y0, x1, y1)}


def shrink_frame(rgb, a, grid, scale, kind, st):
    """한 프레임을 격자 창으로 잘라 줄인다 → (창 크기 RGBA, 팔레트 전 색, 열쇠·점 색 자리).
    kind 'big' = 게임 칸 (sheets.py 처럼 축소 → 가장자리 어둡게 → 팔레트), 'small' = 작은 판 (축소 → 팔레트; make_small 과 같다)."""
    X0, Y0, X1, Y1 = grid['box']
    nw, nh = grid['size']
    H, W = a.shape
    c_rgb = np.zeros((Y1 - Y0, X1 - X0, 3), np.float32)
    c_a = np.zeros((Y1 - Y0, X1 - X0), np.float32)
    sx0, sy0, sx1, sy1 = max(0, X0), max(0, Y0), min(W, X1), min(H, Y1)
    if sx1 > sx0 and sy1 > sy0:
        c_rgb[sy0 - Y0:sy1 - Y0, sx0 - X0:sx1 - X0] = rgb[sy0:sy1, sx0:sx1]
        c_a[sy0 - Y0:sy1 - Y0, sx0 - X0:sx1 - X0] = a[sy0:sy1, sx0:sx1]
    keys = st.keys
    klab = sh.key_label(c_rgb, c_a, keys, st.key_tol) if len(keys) else None
    s_rgb, mask, s_k, s_sp, _, _ = sh.shrink_pose(c_rgb, c_a, klab, len(keys), st.spots, scale, nw, nh, ALPHA)
    if kind == 'big':
        s_rgb = sh.outline(s_rgb, mask)
    pre = s_rgb.copy()
    q = sh.paint_pose(s_rgb, mask, s_k, s_sp, st.pal, keys, st.roles, st.spots)
    c = np.zeros((nh, nw, 4), np.uint8)
    c[..., :3] = np.clip(q, 0, 255).astype(np.uint8)
    c[..., 3] = mask * 255
    c[..., :3][~mask] = 0
    return c, pre, (s_k >= 0) | (s_sp >= 0)


def paste(win, cell, ox, oy):
    """창(win)을 칸(cell = (w, h))의 (ox, oy) 에 놓는다 → (칸, 칸 밖으로 나간 불투명 px 수). 3채널 배열도 받는다 (마지막 채널로 셈)."""
    cw, ch = cell
    hh, ww = win.shape[:2]
    out = np.zeros((ch, cw) + win.shape[2:], win.dtype)
    x0, y0, x1, y1 = max(0, ox), max(0, oy), min(cw, ox + ww), min(ch, oy + hh)
    if x1 > x0 and y1 > y0:
        out[y0:y1, x0:x1] = win[y0 - oy:y1 - oy, x0 - ox:x1 - ox]
    last = win.shape[2] - 1 if win.ndim == 3 else None
    occ = (lambda v: v[..., last] > 0) if last is not None else (lambda v: v > 0)
    return out, int(occ(win).sum() - occ(out).sum())


def iou(a, b):
    ma, mb = a[..., 3] > 0, b[..., 3] > 0
    return float((ma & mb).sum()) / max(1, int((ma | mb).sum()))


def same_px(a, b):
    m = (a[..., 3] > 0) & (b[..., 3] > 0)
    return float(np.all(a[m][:, :3] == b[m][:, :3], -1).mean()) if m.any() else 0.0


def convert_all(frames, ref, cell, anchor, scale, kind, st):
    """원본(또는 게임 판 칸) 프레임들 → 칸들. 놓는 자리는 sheets.py place 와 같다: 1번 프레임의 발바닥 가운데 → anchor x, 맨 아래 줄 → anchor y - 1.
    그 뒤 1번 프레임이 ref(등록된 대기 첫 칸)와 실루엣이 가장 잘 겹치도록 가로로 ±SHIFT px 를 더 찾는다 (대기 그림과 같은 원본이면 0).
    세로는 찾지 않는다: 발 줄이 기준이다 (12-07: 등록된 주점 주인 대기 칸은 지금 sheets.py 보다 1줄 키가 커서, 세로도 찾으면 발이 1px 뜬 자리를 골랐다).
    모든 프레임을 같은 자리에 놓는다. kind: 'big' | 'small' | 'cell' (게임 판 칸 그대로, 팔레트에만 맞춤).
    → (칸 목록, 팔레트 전 색 목록, 열쇠 자리 목록, 맞춤 값, 1번 프레임 IoU, 칸 밖 문제 목록)"""
    ax, ay = anchor
    if kind == 'cell':
        wins = []
        for rgb, a in frames:
            mask = a > 0.5
            q = sh.snap(rgb, st.full)
            q[~mask] = 0
            c = np.zeros(mask.shape + (4,), np.uint8)
            c[..., :3] = np.clip(q, 0, 255).astype(np.uint8)
            c[..., 3] = mask * 255
            wins.append((c, rgb.copy(), np.zeros(mask.shape, bool)))
        ox = oy = 0
        grid = None
    else:
        grid = grid_of(frames, scale)
        wins = [shrink_frame(rgb, a, grid, scale, kind, st) for rgb, a in frames]
        m1 = wins[0][0][..., 3] > 0
        if not m1.any():
            raise Fail('1번 프레임이 축소 뒤 비었다')
        ox = int(round(ax - sh.feet_x(m1)))
        oy = ay - 1 - int(np.nonzero(m1.any(1))[0].max())
    first = paste(wins[0][0], cell, ox, oy)[0]
    if kind == 'small':
        first = sh.small_outline(first)
    best = None
    for sx in range(-SHIFT, SHIFT + 1):   # 가로만: 세로는 발 줄(anchor y - 1)에 묶여 있다
        c = paste(first, cell, sx, 0)[0]
        score = (round(iou(c, ref), 4), round(same_px(c, ref), 4), -abs(sx))
        if best is None or score > best[0]:
            best = (score, sx)
    _, sx = best
    sy = 0
    cells, pres, keyed, over = [], [], [], []
    for i, (w, pre, km) in enumerate(wins):
        c, lost = paste(w, cell, ox + sx, oy + sy)
        if kind == 'small':
            c = sh.small_outline(c)
        m = c[..., 3] > 0
        if not m.any():
            raise Fail(f'{i + 1}번 프레임이 변환 뒤 비었다')
        ys, xs = np.nonzero(m)
        if lost:
            over.append(f'{i + 1}번 프레임: 그림 {lost}px 가 칸 {cell[0]}x{cell[1]} 밖으로 나간다 — 줄이거나 밀지 않는다')
        elif kind != 'small' and (xs.min() < 1 or ys.min() < 1 or xs.max() > cell[0] - 2):
            over.append(f'{i + 1}번 프레임: 그림이 칸 가장자리(1px 여유)에 닿는다 (x {xs.min()}-{xs.max()}, 위 y {ys.min()})')
        cells.append(c)
        pres.append(paste(pre, cell, ox + sx, oy + sy)[0])
        keyed.append(paste(km.astype(np.uint8), cell, ox + sx, oy + sy)[0] > 0)
    fitv = {'ox': ox, 'oy': oy, 'sx': sx, 'sy': sy}
    if grid:
        fitv['box'] = [int(v) for v in grid['box']]
        fitv['size'] = [int(v) for v in grid['size']]
    return cells, pres, keyed, fitv, best[0][0], over


# ───────── 검사 ─────────

class Report:
    def __init__(self):
        self.lines, self.fails, self.warns = [], 0, 0

    def add(self, level, msg):
        self.lines.append(f'  [{level}] {msg}')
        if level == 'FAIL':
            self.fails += 1
        elif level == 'WARN':
            self.warns += 1

    def show(self):
        for ln in self.lines:
            log(ln)


def lowest(c):
    ys = np.nonzero((c[..., 3] > 0).any(1))[0]
    return int(ys.max()) if len(ys) else -1


def drift(pre, cell, keyed, pal):
    """팔레트에 맞추기 전 색 중 대기 팔레트(열쇠·점 색 제외)의 가장 가까운 색에서 DRIFT_TOL 넘게 떨어진 픽셀 비율, 평균 거리."""
    m = (cell[..., 3] > 0) & ~keyed
    if not m.any():
        return 0.0, 0.0
    px = pre[m].astype(np.float32)
    d = np.sqrt(((px[:, None, :] - pal[None]) ** 2).sum(-1)).min(1)
    return float((d > DRIFT_TOL).mean()), float(d.mean())


def colour_use(c):
    m = c[..., 3] > 0
    if not m.any():
        return {}
    cols, cnt = np.unique(c[m][:, :3], axis=0, return_counts=True)
    tot = cnt.sum()
    return {tuple(int(v) for v in col): n / tot for col, n in zip(cols, cnt)}


def use_distance(a, b):
    ua, ub = colour_use(a), colour_use(b)
    return 0.5 * sum(abs(ua.get(k, 0) - ub.get(k, 0)) for k in set(ua) | set(ub))


def check(rep, cells, pres, keyed, ref, pal, seam, src_low=None, floor=None, idles=None):
    n = len(cells)
    # 발 줄
    ref_low = lowest(ref)
    lows = [lowest(c) for c in cells]
    below = [i + 1 for i, y in enumerate(lows) if y > ref_low]
    lifted = [i + 1 for i, y in enumerate(lows) if y < ref_low - 1]
    detail = ' '.join(f'{i + 1}:{ref_low - y:+d}' for i, y in enumerate(lows))
    if below:
        rep.add('FAIL', f'발 줄: 프레임 {", ".join(map(str, below))} 의 맨 아래 줄이 대기 칸(y={ref_low})보다 내려간다 — 발이 바닥에 묻힌다 (대기 칸 위 px: {detail})')
    elif lifted:
        rep.add('WARN', f'발 줄: 프레임 {", ".join(map(str, lifted))} 이 대기 칸보다 1px 넘게 뜬다 (대기 칸 위 px: {detail})')
    else:
        rep.add('PASS', f'발 줄: 모든 프레임이 대기 칸의 맨 아래 줄 y={ref_low} 에 선다 ({detail})')
    if src_low is not None:
        off = [(i + 1, y - floor) for i, y in enumerate(src_low) if abs(y - floor) > SRC_FEET_WARN]
        msg = '원본 맨 아래 픽셀 (y=%d 기준): %s' % (floor, ' '.join(f'{i + 1}:{y - floor:+d}' for i, y in enumerate(src_low)))
        rep.add('WARN' if off else 'PASS', msg + (f' — {", ".join(str(i) for i, _ in off)} 번이 {SRC_FEET_WARN}px 넘게 벗어난다' if off else ''))
    # 팔레트 표류
    dr = [drift(p, c, k, pal) for p, c, k in zip(pres, cells, keyed)]
    worst = max(range(n), key=lambda i: dr[i][0])
    txt = ' '.join(f'{i + 1}:{d[0] * 100:.0f}%' for i, d in enumerate(dr))
    lvl = 'FAIL' if dr[worst][0] > DRIFT_FAIL else 'WARN' if dr[worst][0] > DRIFT_WARN else 'PASS'
    rep.add(lvl, f'팔레트 표류 (대기 팔레트에서 RGB {DRIFT_TOL:g} 넘게 먼 픽셀): {txt}'
            + (f' — {worst + 1}번 프레임이 대기 그림과 다른 색으로 칠해졌다 (옷 색·조명을 대기 그림 그대로)' if lvl != 'PASS' else ''))
    use = [use_distance(c, ref) for c in cells]
    big_use = [i + 1 for i, u in enumerate(use) if u > USE_WARN]
    rep.add('WARN' if big_use else 'PASS', '색 쓰임 (대기 첫 칸과의 분포 차이): ' + ' '.join(f'{i + 1}:{u:.2f}' for i, u in enumerate(use))
            + (f' — {", ".join(map(str, big_use))} 번이 {USE_WARN} 넘게 다르다' if big_use else ''))
    # 이음매
    def seam_line(label, v):
        lvl = 'FAIL' if v < SEAM_FAIL else 'WARN' if v < SEAM_WARN else 'PASS'
        rep.add(lvl, f'이음매 {label}: 실루엣 IoU {v:.3f} (FAIL < {SEAM_FAIL}, WARN < {SEAM_WARN})')
    if seam == 'idle':
        # 길드 홀은 숨쉬기의 어느 칸에서든 동작을 시작·끝낼 수 있다: 대기 칸 중 가장 잘 겹치는 칸으로 잰다
        idles = idles or [ref]
        seam_line('대기 칸 → 1번 프레임', max(iou(cells[0], r) for r in idles))
        seam_line(f'{n}번 프레임 → 대기 칸', max(iou(cells[-1], r) for r in idles))
    else:
        seam_line(f'{n}번 프레임 → 1번 프레임 (고리)', iou(cells[-1], cells[0]))
    jumps = [(i + 1, iou(cells[i], cells[i + 1])) for i in range(n - 1)]
    bad = [f'{i}→{i + 1} {v:.2f}' for i, v in jumps if v < JUMP_WARN]
    rep.add('WARN' if bad else 'PASS', '이웃 프레임 IoU: ' + ' '.join(f'{v:.2f}' for _, v in jumps)
            + (f' — 크게 튄다: {", ".join(bad)} (빠진 프레임?)' if bad else ''))


# ───────── 붙이기 ─────────

def block_order(names):
    return ag.block_order(names)


def request_for(sid):
    return ag.request_for(sid)


def parse_ms(text, n):
    if text is None:
        return [DEFAULT_MS] * n
    if isinstance(text, int):
        return [int(text)] * n
    if isinstance(text, list):
        vals = [int(v) for v in text]
    else:
        vals = [int(v) for v in str(text).split(',') if v.strip()]
    if len(vals) == 1:
        vals = vals * n
    if len(vals) != n or any(v < 20 or v > 5000 for v in vals):
        raise Fail(f'--ms 는 한 값 또는 프레임 수({n})만큼의 값 (20..5000 ms): {text}')
    return vals


def small_parts(entry, sm_img):
    """작은 판 띠 → (대기 칸 목록, {붙인 이름: (칸 목록, ms)})."""
    sm = entry['small']
    c = sm['cell'][0]
    cells = [sm_img[:, i * c:(i + 1) * c].copy() for i in range(sm_img.shape[1] // c)]
    idle = cells[:sm['frames']]
    loops = {}
    for nm, an in sorted((sm.get('anims') or {}).items(), key=lambda kv: kv[1]['from']):
        loops[nm] = (cells[an['from']:an['to'] + 1], an.get('ms') or [DEFAULT_MS] * (an['to'] - an['from'] + 1))
    return idle, loops


def small_rebuild(entry, idle, loops):
    sm = copy.deepcopy(entry['small'])
    strip = list(idle)
    anims = {}
    for nm in block_order(loops):
        cells, ms = loops[nm]
        anims[nm] = {'from': len(strip), 'to': len(strip) + len(cells) - 1, 'ms': [int(v) for v in ms]}
        strip += cells
    img = np.concatenate(strip, 1)
    sm['w'], sm['h'] = int(img.shape[1]), int(img.shape[0])
    sm['frames'] = len(idle)
    if anims:
        sm['anims'] = anims
    else:
        sm.pop('anims', None)
    return img, sm


def build(sid, entry, repo, anim, rec, work=None):
    """rec 의 원본을 변환해 검사한다 → (Report, 새 시트 그림, 새 항목, 새 작은 판 그림 또는 None, 미리보기용 값)"""
    meta = entry['sheet']
    cw, ch = meta['cell']
    ax, ay = meta['anchor']
    img = repo.rgba(entry['file'])
    req = request_for(sid)
    rep = Report()
    paths = frame_paths(rec['src'], repo)
    n = len(paths)
    if not MIN_N <= n <= MAX_N:
        raise Fail(f'프레임이 {n}장이다 — {MIN_N}..{MAX_N} 장이어야 한다')
    raw = [np.asarray(Image.open(p).convert('RGBA')) for p in paths]
    sizes = sorted({(r.shape[1], r.shape[0]) for r in raw})
    if len(sizes) != 1:
        raise Fail('프레임 크기가 서로 다르다: ' + ', '.join(f'{os.path.basename(p)} {r.shape[1]}x{r.shape[0]}' for p, r in zip(paths, raw)))
    W, H = sizes[0]
    if (W, H) == (cw, ch):
        mode = 'cell'
    elif min(W, H) >= 256:
        mode = 'source'
        want = req.get('size')
        if want and want != f'{W}x{H}':
            rep.add('WARN', f'원본 판 크기 {W}x{H} 가 요청서의 {want} 와 다르다 (발 줄 y·배율이 같은지 볼 것)')
    else:
        raise Fail(f'프레임 크기 {W}x{H}: 게임 판(칸 {cw}x{ch}) 도 원본 판(요청서 {req.get("size", "1024x1024")}) 도 아니다')
    rep.add('PASS', f'프레임 {n}장, 모두 {W}x{H} ({"원본 판" if mode == "source" else "게임 판"})')
    frames = [matte_frame(r, mode) for r in raw]
    for i, (_, a) in enumerate(frames):
        if not (a > 0.5).any():
            raise Fail(f'{i + 1}번 프레임이 비었다 (배경만 있다)')
    # 칠하기 규칙
    tint = req.get('tint') or meta.get('tint')
    if sid.startswith('sheet/class/') and 'tint' not in meta:
        tint = None
    keys, roles = sh.tint_keys(tint)
    spots = np.array([sh.hex_rgb(h) for h in (req.get('spots') or [])], np.float32).reshape(-1, 3)
    attached, base_n = ag.layout(meta)
    base = img[:meta['frames'][base_n][1]] if attached else img
    pal = ag.sheet_palette(base, keys, spots)
    st = Style(pal, keys, roles, spots, float(req.get('key_tol') or sh.KEY_TOL))
    idle_an = meta['anims']['idle']
    fx, fy = meta['frames'][idle_an['from']]
    ref = img[fy:fy + ch, fx:fx + cw].copy()
    # 큰 칸
    if mode == 'source':
        scale = rec.get('scale') or req.get('scale')
        if not scale:
            raise Fail(f'{sid}: 요청서에 scale 이 없다 — 시트를 만든 배율을 --scale 로 줄 것')
        floor = int(rec.get('floor') or req.get('feet_y') or ag.FLOOR)
        src_low = [int(np.nonzero((a > 0.5).any(1))[0].max()) for _, a in frames]
        cells, pres, keyed, fitv, first_iou, over = convert_all(frames, ref, (cw, ch), (ax, ay), scale, 'big', st)
    else:
        scale, floor, src_low = 1.0, ay - 1, None
        cells, pres, keyed, fitv, first_iou, over = convert_all(frames, ref, (cw, ch), (ax, ay), 1.0, 'cell', st)
    for o in over:
        rep.add('FAIL', o)
    rep.add('PASS', (f'맞춤: 1번 프레임 상자 {fitv["box"]} → 칸 창 {fitv["size"][0]}x{fitv["size"][1]} 을 ({fitv["ox"]},{fitv["oy"]}) 에, ' if mode == 'source' else '맞춤: ')
            + f'칸 안 이동 {fitv["sx"]:+d},{fitv["sy"]:+d} (1번 프레임 ↔ 대기 첫 칸 IoU {first_iou:.3f})')
    idles = [img[y:y + ch, x:x + cw] for x, y in meta['frames'][idle_an['from']:idle_an['to'] + 1]]
    check(rep, cells, pres, keyed, ref, st.full if mode == 'cell' else pal, rec.get('seam', 'idle'), src_low, floor, idles)
    ms = parse_ms(rec.get('ms'), n)
    # 시트
    blocks = ag.existing_blocks(entry, img)
    blocks[anim] = (cells, ms)
    blocks = {g: blocks[g] for g in block_order(blocks)}
    sheet, new = ag.rebuild(entry, img, blocks)
    rec_out = {'src': list(rec['src']),
               'ms': ms[0] if len(set(ms)) == 1 else ms, 'seam': rec.get('seam', 'idle'), 'mode': mode,
               'fit': fitv}
    for k in ('scale', 'floor'):
        if rec.get(k):
            rec_out[k] = rec[k]
    new['sheet'].setdefault('loops', {})[anim] = rec_out
    # 작은 판
    small_img, small_cells = None, None
    if entry.get('small'):
        sm = entry['small']
        sm_img = repo.rgba(sm['file'])
        idle_s, loops_s = small_parts(entry, sm_img)
        sc = tuple(sm['cell'])
        sref = idle_s[0]
        if mode == 'source':
            small_cells, _, _, sfit, s_iou, s_over = convert_all(frames, sref, sc, tuple(sm['anchor']), scale * sh.SMALL_K, 'small', st)
        else:
            gframes = [(c[..., :3].astype(np.float32), (c[..., 3] > 0).astype(np.float32)) for c in cells]
            small_cells, _, _, sfit, s_iou, s_over = convert_all(gframes, sref, sc, tuple(sm['anchor']), sh.SMALL_K, 'small', st)
        for o in s_over:
            rep.add('FAIL', '작은 판: ' + o)
        sl = max(iou(small_cells[-1], r) for r in idle_s) if rec.get('seam', 'idle') == 'idle' else iou(small_cells[-1], small_cells[0])
        rep.add('WARN' if min(s_iou, sl) < SEAM_WARN else 'PASS',
                f'작은 판 {sc[0]}x{sc[1]}: 1번 프레임 ↔ 대기 첫 칸 IoU {s_iou:.3f}, 끝 이음매 IoU {sl:.3f} (칸 안 이동 {sfit["sx"]:+d},{sfit["sy"]:+d})')
        loops_s[anim] = (small_cells, ms)
        small_img, new['small'] = small_rebuild(entry, idle_s, loops_s)
    else:
        rep.add('WARN', f'{sid} 에는 작은 판(small)이 없다 — 칸만 붙인다 (길드 홀은 큰 칸을 실시간으로 줄여 그린다). '
                'sheets.py --small-only 로 작은 판을 붙이면 그 뒤 add_loop.py --reattach 가 동작 칸도 붙인다')
    return rep, sheet, new, small_img, {'cells': cells, 'ref': ref, 'small': small_cells, 'ms': ms}


def write_previews(work, name, anim, pv, new, sheet, small_img):
    os.makedirs(work, exist_ok=True)
    meta = new['sheet']
    cw, ch = meta['cell']
    sh.CELL, sh.ANCHOR = ch, tuple(meta['anchor'])
    sh.preview(sheet, os.path.join(work, f'{name}_preview_x4.png'))

    def on_bg(c, z, line=None):
        bg = np.zeros(c.shape[:2] + (4,), np.uint8)
        bg[..., :3], bg[..., 3] = (44, 40, 48), 255
        if line is not None:
            bg[line, :, :3] = (90, 60, 60)
        im = Image.fromarray(bg)
        im.alpha_composite(Image.fromarray(np.ascontiguousarray(c)))
        return im.convert('RGB').resize((c.shape[1] * z, c.shape[0] * z), Image.Resampling.NEAREST)

    # 대기 첫 칸 → 동작 → 대기 첫 칸 (이음매를 눈으로)
    seq = [pv['ref']] + pv['cells'] + [pv['ref']]
    durs = [480] + pv['ms'] + [480]
    ims = [on_bg(c, 4, meta['anchor'][1]) for c in seq]
    ims[0].save(os.path.join(work, f'{name}_{anim}_x4.gif'), save_all=True, append_images=ims[1:], duration=durs, loop=0, disposal=1)
    strip = np.concatenate(seq[:-1], 1)
    on_bg(strip, 4, meta['anchor'][1]).save(os.path.join(work, f'{name}_{anim}_strip_x4.png'))
    if pv['small'] is not None and small_img is not None:
        sm = new['small']
        sref = small_img[:, :sm['cell'][0]]
        seq = [sref] + pv['small'] + [sref]
        ims = [on_bg(c, 8) for c in seq]
        ims[0].save(os.path.join(work, f'{name}_{anim}_small_x8.gif'), save_all=True, append_images=ims[1:], duration=durs, loop=0, disposal=1)
        on_bg(np.concatenate(seq[:-1], 1), 8).save(os.path.join(work, f'{name}_{anim}_small_strip_x8.png'))


def finish(sid, man, entry, new, sheet, small_img, repo, a, anim=None, pv=None):
    name = os.path.basename(entry['file'])[:-4]
    work = a.work
    if a.dry_run and not work:
        work = tempfile.mkdtemp(prefix='loop-')
    if a.dry_run:
        os.makedirs(work, exist_ok=True)
        Image.fromarray(sheet).save(os.path.join(work, name + '.png'), optimize=True)
        if small_img is not None:
            Image.fromarray(small_img).save(os.path.join(work, name + '_small.png'), optimize=True)
        with open(os.path.join(work, name + '.entry.json'), 'w', encoding='utf-8') as f:
            json.dump({sid: new}, f, ensure_ascii=False, indent=2, sort_keys=True)
            f.write('\n')
        if pv:
            write_previews(work, name, anim, pv, new, sheet, small_img)
        log(f'  --dry-run: 시트·작은 판·manifest 는 그대로. 결과 {work}/ ({name}.png · {name}_small.png · {name}.entry.json'
            + (f' · 미리보기 {name}_{anim}_x4.gif, {name}_{anim}_small_x8.gif' if pv else '') + ')')
        return
    Image.fromarray(sheet).save(repo.path(entry['file']), optimize=True)
    if small_img is not None:
        Image.fromarray(small_img).save(repo.path(new['small']['file']), optimize=True)
    man[sid] = new
    repo.save(man)
    if work and pv:
        write_previews(work, name, anim, pv, new, sheet, small_img)


def summary(sid, new):
    m = new['sheet']
    parts = [f'{k}({v["to"] - v["from"] + 1})' for k, v in sorted(m['anims'].items(), key=lambda kv: kv[1]['from'])]
    sm = new.get('small')
    sp = ''
    if sm:
        sp = f'; 작은 판 {sm["w"]}x{sm["h"]} 대기 {sm["frames"]}' + ''.join(f', {k}({v["to"] - v["from"] + 1})' for k, v in sorted((sm.get('anims') or {}).items()))
    return f'{sid}: 시트 {new["w"]}x{new["h"]}, {len(m["frames"])}칸 — {", ".join(parts)}{sp}'


def command_for(sid, anim, rec):
    cmd = ['python3', 'tools/art/add_loop.py', sid, '--anim', anim, '--src', *rec.get('src', ['<프레임 폴더>'])]
    ms = rec.get('ms')
    if ms is not None and ms != DEFAULT_MS:
        cmd += ['--ms', ','.join(map(str, ms)) if isinstance(ms, list) else str(ms)]
    if rec.get('seam', 'idle') != 'idle':
        cmd += ['--seam', rec['seam']]
    return ' '.join(shlex.quote(c) for c in cmd)


def attach(sid, man, anim, rec, repo, a):
    entry = man[sid]
    meta = entry['sheet']
    if anim in meta['anims'] and anim not in (meta.get('loops') or {}):
        raise Fail(f'{sid} 에는 add_loop 가 붙이지 않은 {anim} 칸이 이미 있다 — 그대로 둔다')
    rep, sheet, new, small_img, pv = build(sid, entry, repo, anim, rec, a.work)
    rep.show()
    if rep.fails:
        if a.dry_run:
            finish(sid, man, entry, new, sheet, small_img, repo, a, anim, pv)
        raise Fail(f'검사 실패 {rep.fails}건 (경고 {rep.warns}건) — 붙이지 않았다. 위의 [FAIL] 을 고쳐 다시 그릴 것')
    finish(sid, man, entry, new, sheet, small_img, repo, a, anim, pv)
    log(f'  검사: 실패 0, 경고 {rep.warns}')
    log('  ' + summary(sid, new))
    if not a.dry_run:
        log(f'  다시 붙이는 명령: {command_for(sid, anim, new["sheet"]["loops"][anim])}')
    return new


def remove(sid, man, anim, repo, a):
    entry = man[sid]
    meta = entry['sheet']
    if anim not in (meta.get('loops') or {}):
        raise Fail(f'{sid} 에 add_loop 가 붙인 {anim} 칸이 없다' + (' (시트 자체의 태그는 건드리지 않는다)' if anim in meta['anims'] else ''))
    img = repo.rgba(entry['file'])
    sheet, new = ag.rebuild(entry, img, ag.existing_blocks(entry, img, skip=(anim,)))
    del new['sheet']['loops'][anim]
    if not new['sheet']['loops']:
        del new['sheet']['loops']
    small_img = None
    if entry.get('small') and anim in (entry['small'].get('anims') or {}):
        idle_s, loops_s = small_parts(entry, repo.rgba(entry['small']['file']))
        loops_s.pop(anim, None)
        small_img, new['small'] = small_rebuild(entry, idle_s, loops_s)
    finish(sid, man, entry, new, sheet, small_img, repo, a)
    log(f'  {anim} 칸을 뺐다. ' + summary(sid, new))
    return new


def pending(entry):
    meta = entry['sheet']
    out = []
    for nm in sorted(meta.get('loops') or {}):
        if nm not in meta['anims'] or (entry.get('small') and nm not in (entry['small'].get('anims') or {})):
            out.append(nm)
    return out


def reattach(sid, man, repo, a):
    """기록(loops)은 있는데 칸(시트 anims 또는 작은 판 anims)이 없는 동작을 기록된 원본에서 다시 붙인다."""
    todo = pending(man[sid])
    if not todo:
        log(f'{sid}: 다시 붙일 동작 칸이 없다')
        return 0
    failed = 0
    for nm in todo:
        rec = dict(man[sid]['sheet']['loops'][nm])
        log(f'{sid}: {nm} 칸을 기록된 원본에서 다시 붙인다 ({", ".join(rec.get("src", []))})')
        try:
            missing = [p for p in rec.get('src', []) if not os.path.exists(repo.path(p))]
            if missing or not rec.get('src'):
                raise Fail('원본이 없다: ' + (', '.join(missing) or '(기록에 src 가 없다)'))
            for p in frame_paths(rec['src'], repo):
                why = draft_reason(p)
                if why:
                    raise Fail(f'{p}: 게임 그림이 아닌 자리의 파일 ({why})')
            new = attach(sid, man, nm, rec, repo, a)
            man[sid] = new
        except Fail as e:
            failed += 1
            bar = '!' * 78
            log(f'{bar}\n!!! 경고: {sid} 의 {nm} 칸을 다시 붙이지 못했다 — {e}\n'
                f'!!! 지금 이 시트(또는 작은 판)에는 {nm} 칸이 없다 (길드 홀은 숨쉬기만 한다). 기록(sheet.loops.{nm})은 남겨 두었다.\n'
                f'!!! 원본을 되돌려 놓고:  python3 tools/art/add_loop.py {shlex.quote(sid)} --reattach\n'
                f'!!! 기록까지 지우려면:   python3 tools/art/add_loop.py {shlex.quote(sid)} --anim {nm} --remove\n{bar}')
    return 1 if failed else 0


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('sheet', help='manifest id (sheet/npc/barkeep) 또는 등록된 시트 png 이름 (sheet_npc_barkeep)')
    ap.add_argument('--anim', help='붙일 동작 이름 (기본 act — 길드 홀이 가끔 재생하는 동작). 영문 소문자·숫자·_, 전투 이름(idle·attack·hit·run·walk ...)은 안 된다')
    ap.add_argument('--src', nargs='+', help='프레임 폴더 (f01.png..fNN.png) 또는 png 들 (순서대로)')
    ap.add_argument('--ms', help=f'프레임 시간 ms: 한 값 또는 쉼표로 프레임마다 (기본 {DEFAULT_MS})')
    ap.add_argument('--seam', choices=('idle', 'loop'), default='idle',
                    help='idle: 대기 자세에서 시작해 대기 자세로 끝나는 한 번짜리 동작 (기본) / loop: 스스로 도는 고리 (끝 → 처음)')
    ap.add_argument('--scale', type=float, help='원본 판 → 게임 배율 (기본: 요청서 standee.json / phase3.json 의 scale)')
    ap.add_argument('--floor', type=int, help='원본 판의 발바닥 줄 y (기본: 요청서 feet_y, 없으면 870)')
    ap.add_argument('--remove', action='store_true', help='그 동작 칸을 뺀다 (시트·작은 판 모두)')
    ap.add_argument('--reattach', action='store_true', help='기록은 있는데 칸이 없는 동작을 기록된 원본에서 다시 붙인다')
    ap.add_argument('--dry-run', action='store_true', help='시트·작은 판·manifest 를 바꾸지 않고 --work 에 결과·미리보기만 쓴다')
    ap.add_argument('--work', help='새 시트·작은 판·항목·미리보기를 둘 폴더 (--dry-run 에서는 여기에만 쓴다)')
    ap.add_argument('--allow-draft', action='store_true', help='시험용: 초안 자리의 그림도 처리한다. 언제나 --dry-run')
    ap.add_argument('--root', default=sh.ROOT, help=argparse.SUPPRESS)   # 시험용: 다른 저장소 뿌리 (assets/art/manifest.json)
    a = ap.parse_args(argv)
    repo = Repo(a.root)
    try:
        man = repo.load()
        sid = ag.resolve_sheet(a.sheet, man)
        if a.reattach:
            return reattach(sid, man, repo, a)
        anim = a.anim or 'act'
        if not ANIM_RE.match(anim) or anim in RESERVED:
            raise Fail(f'동작 이름 "{anim}" 은 쓸 수 없다 (영문 소문자로 시작하는 2..16 자, 전투 이름 {", ".join(sorted(RESERVED))} 는 안 된다)')
        if a.remove:
            log(f'{sid}: {anim} 칸 빼기')
            remove(sid, man, anim, repo, a)
            return 0
        if not a.src:
            raise Fail('--src 가 필요하다 (프레임 폴더 또는 png 들)')
        log(f'{sid}: {anim} ← {", ".join(a.src)}')
        if a.allow_draft:
            a.dry_run = True
        for p in frame_paths(a.src, repo):
            why = draft_reason(p)
            if not why:
                continue
            if not a.allow_draft:
                raise Fail(f'{p}: 게임 그림이 아닌 자리의 파일이라 거부 ({why}). 게임 그림은 art/inbox/loop/ 로 온다. 파이프라인 시험만이라면 --allow-draft (항상 --dry-run)')
            log(f'  {p}: 초안 ({why}) — --allow-draft 시험 처리')
        rec = {'src': [repo.rel(repo.path(p)) for p in a.src], 'seam': a.seam}
        if a.ms:
            rec['ms'] = a.ms
        if a.scale:
            rec['scale'] = a.scale
        if a.floor:
            rec['floor'] = a.floor
        attach(sid, man, anim, rec, repo, a)
        return 0
    except Fail as e:
        print(f'add_loop: {e}', file=sys.stderr)
        return 1


if __name__ == '__main__':
    sys.exit(main())
