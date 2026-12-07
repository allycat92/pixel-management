#!/usr/bin/env python3
"""전투용 스프라이트 시트를 게임에 등록한다.

Aseprite 의 json-array 출력(--list-tags 포함)을 읽어 assets/art/manifest.json 에
'sheet' 항목을 추가하거나 갱신한다. 다른 항목(초상화·이벤트·배경)은 그대로 둔다.

  python3 tools/art/register_sheet.py --id sheet/captain/blademaster \\
      --png out/baren_sheet.png --json out/baren_sheet.json [--anchor 40,76] [--facing 1]

- png 는 assets/art/sheets/<id 의 / 를 _ 로, 빈칸을 - 로 바꾼 이름>.png 로 복사된다.
  (--file NAME.png 로 이름을 정할 수 있다. sheets.py 는 요청서의 file 이름 — 예: sheet_monster_desert-bandit.png — 을 넘긴다.)
- id 의 마지막 부분은 게임 데이터의 이름 그대로다. 괴물 이름에는 빈칸이 있을 수 있다 (예: sheet/monster/사막 도적).
- 직업 시트(sheet/class/*)는 여러 진영이 함께 쓰므로, 제복·장식에 쓴 열쇠 색을 --tint-outfit / --tint-accent 로 적어 두면
  전투에서 진영 색으로 바꿔 칠한다. 적지 않으면 제복 색이 있는 병사(세력 병사·외부 용병단)는 코드 생성 도트로 그린다.
  다시 등록할 때 이 옵션을 빼면 이전 항목의 tint 를 그대로 둔다.
- 정지 전신 도트(대기 자세 한 장): sheet/npc/<key> (예: sheet/npc/barkeep), sheet/merc/<warrior|archer|mage|cleric|rogue>_<s|l>_<1|2>
  (일반 단원 틀 — --tint-hair/--tint-skin/--tint-outfit/--tint-accent 로 A14 열쇠 색을 적는다). 지역 보스는 sheet/monster/<이름>.
- --small PNG --small-anchor X,Y: 작은 판(길드 홀용 0.4배 대기 띠, 가로로 정사각 칸 n 개)을 같은 항목의 small 로 넣는다
  (sheets.py 가 만든다). --attach-small PNG: 등록된 항목에 작은 판만 붙인다 (--png/--json 없이, 시트·칸은 그대로).
  작은 판 없이 다시 등록하면 이전 small 은 버린다 (새 그림과 맞지 않으므로).
- anchor: 칸(cell) 안에서 발바닥 가운데 위치. 기본은 80x80 칸 기준 40,76, 그 밖의 칸은 (가운데, 아래 4px 위) — 96 칸 48,92 · 112 칸 56,108.
- facing: 그림이 바라보는 방향 (1 = 오른쪽, -1 = 왼쪽).
- 태그 이름(idle/walk/attack/hit/cast ...)이 그대로 애니메이션 이름이 된다. idle 은 꼭 있어야 한다.
- 이전 항목에 tools/art/add_gait.py 가 붙인 달리기·걷기 칸(sheet.gaits 기록)이 있으면, 새 시트에는 그 칸이 없으므로 기록을 새 항목에
  옮겨 두고 등록 뒤 `add_gait.py <id> --reattach` 를 불러 기록된 원본에서 다시 붙인다 (원본이 없으면 크게 경고한다 — 조용히 잃지 않는다).
- tools/art/add_loop.py 가 붙인 동작 칸(길드 홀 주점 주인의 act 등, sheet.loops 기록)도 같다: 새 시트·새 작은 판에는 그 칸이 없으므로
  기록을 옮기고 등록 뒤(--attach-small 뒤에도) `add_loop.py <id> --reattach` 로 기록된 원본에서 다시 붙인다.
Aseprite 내보내기 예:
  aseprite -b in.aseprite --sheet out.png --data out.json --format json-array \\
      --list-tags --sheet-type rows --sheet-columns 8
(잘라내기 --trim 은 쓰지 않는다: 모든 칸의 크기와 발 위치가 같아야 한다.)
필요: 파이썬 표준 라이브러리 + Pillow
"""
import argparse
import json
import os
import re
import shutil
import subprocess
import sys

from PIL import Image

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
MANIFEST = os.path.join(ROOT, 'assets', 'art', 'manifest.json')
SHEETS = os.path.join(ROOT, 'assets', 'art', 'sheets')
ADD_GAIT = os.path.join(ROOT, 'tools', 'art', 'add_gait.py')
ADD_LOOP = os.path.join(ROOT, 'tools', 'art', 'add_loop.py')
ID_RE = re.compile(r'^sheet/(captain|hero|class|monster|npc|merc)/[^/]+$')  # 이름 안의 빈칸은 된다 (앞뒤 빈칸은 안 됨)
# 정지 전신 도트 (계획 2026-12-05 §3.1): 길드 홀 NPC sheet/npc/<key>, 일반 단원 바꿔 칠하기 틀 sheet/merc/<기본 직업>_<s|l>_<1|2>
# (js/sprites.js standeeSource 가 찾는 이름 — mercArt 의 portrait/merc/* 와 같은 갈래)
NPC_RE = re.compile(r'^sheet/npc/[a-z0-9][a-z0-9_-]*$')
MERC_RE = re.compile(r'^sheet/merc/(warrior|archer|mage|cleric|rogue)_[sl]_[12]$')
TINT_ROLES = ('outfit', 'accent', 'hair', 'skin')   # hair·skin 은 sheet/merc/* 만 (A14 열쇠 색)
FILE_RE = re.compile(r'^[A-Za-z0-9_.@-]+\.png$')
HEX_RE = re.compile(r'^#?[0-9A-Fa-f]{6}$')


def fail(msg):
    print(f'register_sheet: {msg}', file=sys.stderr)
    sys.exit(1)


def pair(text, kind=int):
    try:
        a, b = (kind(v) for v in text.split(','))
    except ValueError:
        fail(f'"{text}" 는 X,Y 형식이어야 한다')
    return a, b


def manifest_lock():
    """manifest 읽기·고치기·쓰기를 한 번에 하나만 (sheets.py --small-only 를 여러 개 나란히 돌릴 때). 닫으면 풀린다."""
    import hashlib
    import tempfile
    tag = hashlib.sha1(os.path.abspath(MANIFEST).encode('utf-8')).hexdigest()[:12]
    f = open(os.path.join(tempfile.gettempdir(), f'register_sheet-{tag}.lock'), 'w')   # 저장소 밖 (git 에 안 들어감)
    try:
        import fcntl
        fcntl.flock(f, fcntl.LOCK_EX)
    except (ImportError, OSError):
        pass   # 잠글 수 없는 곳(Windows 등): 한 번에 하나씩 부를 것
    return f


def save_manifest(manifest):
    tmp = MANIFEST + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2, sort_keys=True)
        f.write('\n')
    os.replace(tmp, MANIFEST)


def small_entry(png, anchor, sheet_rel):
    """작은 판 띠(가로로 정사각 칸 n 개) → manifest small 항목. 파일은 시트 이름 + _small.png."""
    if not os.path.isfile(png):
        fail(f'작은 판 {png} 이 없다')
    im = Image.open(png)
    W, H = im.size
    if W % H:
        fail(f'작은 판 {W}x{H}: 가로가 세로(칸 크기)의 배수여야 한다 (정사각 칸 띠)')
    if not anchor:
        fail('--small-anchor X,Y 가 필요하다')
    ax, ay = pair(anchor)
    if not (0 <= ax <= H and 0 <= ay <= H):
        fail(f'작은 판 발 위치 {ax},{ay} 가 칸 {H}x{H} 밖이다')
    return {'file': sheet_rel[:-4] + '_small.png', 'w': W, 'h': H, 'cell': [H, H], 'anchor': [ax, ay], 'frames': W // H}


def attach_small(a):
    """등록된 항목에 작은 판만 붙인다: 시트 PNG·칸·동작은 그대로, small 과 그 파일만 새로."""
    lock = manifest_lock()
    with open(MANIFEST, encoding='utf-8') as f:
        manifest = json.load(f)
    ent = manifest.get(a.id)
    if not ent or 'sheet' not in ent:
        fail(f'{a.id} 는 등록된 시트가 아니다')
    small = small_entry(a.attach_small, a.small_anchor, ent['file'])
    if a.dry_run:
        print(json.dumps({a.id: {'small': small}}, ensure_ascii=False, indent=2))
        return 0
    shutil.copyfile(a.attach_small, os.path.join(ROOT, small['file']))
    ent['small'] = small
    save_manifest(manifest)
    lock.close()
    print(f'{a.id}: 작은 판 {small["frames"]} 칸 {small["cell"][0]}x{small["cell"][1]}, 발 {small["anchor"][0]},{small["anchor"][1]} -> {small["file"]}')
    loops = sorted(ent['sheet'].get('loops') or {})
    if loops:
        # 새 작은 판에는 add_loop.py 가 붙였던 동작 칸이 없다: 기록된 원본에서 다시 붙인다
        reattach_loops(a.id, loops)
    return 0


def reattach_loops(sid, loops):
    sys.stdout.flush()
    r = subprocess.run([sys.executable, ADD_LOOP, sid, '--reattach']) if os.path.exists(ADD_LOOP) else None
    if r is None or r.returncode:
        print('!!! 경고: ' + sid + ' 의 동작 칸(' + ', '.join(loops) + ') 가운데 다시 붙지 않은 것이 있다 (위의 경고) — 원본을 되돌린 뒤 '
              f'python3 tools/art/add_loop.py "{sid}" --reattach', flush=True)


def read_frames(data):
    frames = data.get('frames')
    if isinstance(frames, dict):  # json-hash 도 받아 준다 (순서는 파일 순서)
        frames = list(frames.values())
    if not frames:
        fail('json 에 frames 가 없다')
    return frames


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--id', required=True, help='sheet/captain/<key> | sheet/hero/<key> | sheet/class/<key> | sheet/monster/<이름> | '
                    'sheet/npc/<key> | sheet/merc/<직업>_<s|l>_<1|2>')
    ap.add_argument('--png', help='Aseprite 가 내보낸 시트 png')
    ap.add_argument('--json', help='Aseprite json-array 데이터 (--list-tags)')
    ap.add_argument('--anchor', help='칸 안의 발 위치 X,Y (기본 40,76)')
    ap.add_argument('--facing', type=int, default=1, choices=[1, -1], help='그림이 보는 방향 (1 오른쪽)')
    ap.add_argument('--file', help='assets/art/sheets/ 에 둘 png 이름 (기본: id 에서 / → _, 빈칸 → -)')
    ap.add_argument('--tint-outfit', help='직업 시트: 제복 열쇠 색들 (#rrggbb,#rrggbb,...)')
    ap.add_argument('--tint-accent', help='직업 시트: 장식 열쇠 색들 (#rrggbb,...)')
    ap.add_argument('--tint-hair', help='일반 단원 틀(sheet/merc/*): 머리 열쇠 색들')
    ap.add_argument('--tint-skin', help='일반 단원 틀(sheet/merc/*): 피부 열쇠 색들')
    ap.add_argument('--small', help='작은 판 대기 띠 png (sheets.py) — 항목의 small 로')
    ap.add_argument('--small-anchor', help='작은 판 칸 안의 발 위치 X,Y')
    ap.add_argument('--attach-small', metavar='PNG', help='등록된 항목에 작은 판만 붙인다 (--png/--json 없이)')
    ap.add_argument('--drop-anims', action='store_true', help='등록된 전투 시트의 attack·hit 칸이 없는 시트로 일부러 덮는다')
    ap.add_argument('--dry-run', action='store_true', help='manifest 를 쓰지 않고 결과만 출력')
    a = ap.parse_args()

    if not ID_RE.match(a.id) or a.id != a.id.strip() or a.id.split('/')[-1] != a.id.split('/')[-1].strip():
        fail(f'id "{a.id}" 형식이 틀렸다 (예: sheet/captain/blademaster, sheet/monster/사막 도적, sheet/npc/barkeep, sheet/merc/warrior_s_1)')
    if a.id.startswith('sheet/npc/') and not NPC_RE.match(a.id):
        fail(f'id "{a.id}": NPC 키는 영문 소문자·숫자·_- 만 (예: sheet/npc/barkeep)')
    if a.id.startswith('sheet/merc/') and not MERC_RE.match(a.id):
        fail(f'id "{a.id}": 일반 단원 틀은 sheet/merc/<warrior|archer|mage|cleric|rogue>_<s|l>_<1|2> 만 (js Sprites.standee 가 찾는 이름)')
    if a.attach_small:
        return attach_small(a)
    if not a.png or not a.json:
        fail('--png 와 --json 이 필요하다 (작은 판만 붙이려면 --attach-small)')
    if a.file and not FILE_RE.match(a.file):
        fail(f'--file "{a.file}" 은 영문·숫자·_-.@ 로 된 .png 이름이어야 한다')
    tint = {}
    for role, text in (('outfit', a.tint_outfit), ('accent', a.tint_accent), ('hair', a.tint_hair), ('skin', a.tint_skin)):
        if not text:
            continue
        cols = [c.strip() for c in text.split(',') if c.strip()]
        if not cols or not all(HEX_RE.match(c) for c in cols):
            fail(f'--tint-{role} "{text}" 은 #rrggbb 목록이어야 한다')
        tint[role] = sorted({('#' + c.lstrip('#')).lower() for c in cols})
    if tint and not a.id.startswith(('sheet/class/', 'sheet/merc/')):
        fail('--tint-* 는 직업 시트(sheet/class/*)와 일반 단원 틀(sheet/merc/*)에만 쓴다')
    if ('hair' in tint or 'skin' in tint) and not a.id.startswith('sheet/merc/'):
        fail('--tint-hair / --tint-skin 은 일반 단원 틀(sheet/merc/*)에만 쓴다')
    with open(a.json, encoding='utf-8') as f:
        data = json.load(f)
    frames = read_frames(data)
    im = Image.open(a.png)
    W, H = im.size

    cw, ch = frames[0]['frame']['w'], frames[0]['frame']['h']
    rects = []
    for i, fr in enumerate(frames):
        r = fr['frame']
        if (r['w'], r['h']) != (cw, ch):
            fail(f'{i}번 칸 크기 {r["w"]}x{r["h"]} 가 첫 칸 {cw}x{ch} 와 다르다 (모든 칸 크기가 같아야 한다)')
        if fr.get('rotated'):
            fail(f'{i}번 칸이 회전되어 있다 (회전 없이 내보낼 것)')
        if fr.get('trimmed'):
            fail(f'{i}번 칸이 잘려 있다 (--trim 없이 내보낼 것)')
        if r['x'] + cw > W or r['y'] + ch > H:
            fail(f'{i}번 칸이 png({W}x{H}) 밖으로 나간다')
        rects.append([r['x'], r['y']])
    durs = [int(fr.get('duration', 100)) for fr in frames]

    anims = {}
    for tag in data.get('meta', {}).get('frameTags', []):
        lo, hi = int(tag['from']), int(tag['to'])
        if not (0 <= lo <= hi < len(frames)):
            fail(f'태그 {tag["name"]} 범위 {lo}-{hi} 가 칸 수 {len(frames)} 를 벗어난다')
        if tag.get('direction', 'forward') != 'forward':
            print(f'  주의: 태그 {tag["name"]} 의 방향 {tag["direction"]} 은 무시하고 앞으로 재생한다')
        anims[tag['name']] = {'from': lo, 'to': hi, 'ms': durs[lo:hi + 1]}
    if 'idle' not in anims:
        if data.get('meta', {}).get('frameTags'):
            fail('idle 태그가 없다 (idle 은 꼭 필요하다)')
        anims['idle'] = {'from': 0, 'to': len(frames) - 1, 'ms': durs}
        print('  주의: 태그가 없어 모든 칸을 idle 로 쓴다')

    if a.anchor:
        anchor = list(pair(a.anchor))
    elif (cw, ch) == (80, 80):
        anchor = [40, 76]
    else:
        anchor = [cw // 2, ch - 4]
        print(f'  주의: 칸이 80x80 이 아니라 기준 발 위치를 {anchor[0]},{anchor[1]} 로 잡았다 (--anchor 로 지정 가능)')
    if not (0 <= anchor[0] <= cw and 0 <= anchor[1] <= ch):
        fail(f'anchor {anchor} 가 칸 {cw}x{ch} 밖이다')

    rel = 'assets/art/sheets/' + (a.file or re.sub(r'\s+', '-', a.id.replace('/', '_')) + '.png')
    small = small_entry(a.small, a.small_anchor, rel) if a.small else None
    lock = manifest_lock()
    manifest = {}
    if os.path.exists(MANIFEST):
        with open(MANIFEST, encoding='utf-8') as f:
            manifest = json.load(f)
    # 네 자세 전투 시트(attack·hit)를 대기 자세 한 장(정지 전신 standee.json — G73 지역 보스는 G65 보스 시트와 id·게임 파일이 같다)으로
    # 덮으면 보스가 전투에서 공격·피격 칸을 잃는다. 일부러 줄일 때만 --drop-anims
    lost = sorted(k for k in ('attack', 'hit') if k in (((manifest.get(a.id) or {}).get('sheet') or {}).get('anims') or {}) and k not in anims)
    if lost and not a.drop_anims:
        fail(f'{a.id} 는 {", ".join(lost)} 칸이 있는 전투 시트로 등록되어 있다 — 이 시트({len(frames)}칸)로 덮으면 그 칸을 잃는다. '
             '정지 전신(대기 자세 한 장)은 전투 시트를 대신하지 않는다; 일부러 줄일 때만 --drop-anims')
    if not tint:  # 다시 등록할 때 열쇠 색을 주지 않으면 이전 것을 둔다
        tint = ((manifest.get(a.id) or {}).get('sheet') or {}).get('tint') or {}
    entry = {'file': rel, 'w': W, 'h': H,
             'sheet': {'cell': [cw, ch], 'anchor': anchor, 'facing': a.facing, 'frames': rects, 'anims': anims}}
    if tint:
        entry['sheet']['tint'] = tint
    if small:
        entry['small'] = small
    elif (manifest.get(a.id) or {}).get('small'):
        print('  주의: 이전 항목의 작은 판(small)은 새 시트와 맞지 않아 버린다 — sheets.py 로 다시 만들 것 (--small-only)')
    # add_gait.py 가 붙였던 달리기·걷기 칸: 새 png 에는 없다. 출처 기록만 옮겨 두고 (anims 에는 없다 = 아직 안 붙은 상태) 등록 뒤 다시 붙인다.
    prev = (manifest.get(a.id) or {}).get('sheet') or {}
    gaits = {g: rec for g, rec in (prev.get('gaits') or {}).items() if g not in anims}
    for g in sorted(set(prev.get('gaits') or {}) - set(gaits)):
        print(f'  주의: 새 시트에 자체 {g} 태그가 있다 — add_gait.py 가 붙였던 {g} 칸의 기록은 버린다')
    if gaits:
        entry['sheet']['gaits'] = gaits
        print(f'  주의: 이전 항목의 이동 칸({", ".join(sorted(gaits))})은 새 시트에 없다 — '
              + ('등록하면 기록된 원본에서 다시 붙인다 (add_gait.py --reattach)' if a.dry_run else '등록 뒤 기록된 원본에서 다시 붙인다'))
    # add_loop.py 가 붙였던 동작 칸 (길드 홀 act 등): 새 png·새 작은 판에는 없다. 기록만 옮기고 등록 뒤 다시 붙인다
    loops = {g: rec for g, rec in (prev.get('loops') or {}).items() if g not in anims}
    if loops:
        entry['sheet']['loops'] = loops
        print(f'  주의: 이전 항목의 동작 칸({", ".join(sorted(loops))})은 새 시트에 없다 — '
              + ('등록하면 기록된 원본에서 다시 붙인다 (add_loop.py --reattach)' if a.dry_run else '등록 뒤 기록된 원본에서 다시 붙인다'))
    if a.dry_run:
        print(json.dumps({a.id: entry}, ensure_ascii=False, indent=2))
        return 0

    os.makedirs(SHEETS, exist_ok=True)
    dst = os.path.join(ROOT, rel)
    if os.path.abspath(a.png) != os.path.abspath(dst):
        shutil.copyfile(a.png, dst)
    if small:
        shutil.copyfile(a.small, os.path.join(ROOT, small['file']))
    before = len(manifest)
    manifest[a.id] = entry
    save_manifest(manifest)
    lock.close()
    print(f'{a.id}: {len(frames)} 칸 {cw}x{ch}, anchor {anchor[0]},{anchor[1]}, '
          f'애니 {", ".join(f"{k}({v["to"] - v["from"] + 1})" for k, v in sorted(anims.items()))} -> {rel}'
          f' (manifest {before} -> {len(manifest)} 항목)')
    if gaits:
        sys.stdout.flush()
        r = subprocess.run([sys.executable, ADD_GAIT, a.id, '--reattach']) if os.path.exists(ADD_GAIT) else None
        if r is None or r.returncode:
            print('!!! 경고: ' + a.id + ' 의 이동 칸(' + ', '.join(sorted(gaits)) + ') 가운데 다시 붙지 않은 것이 있다 (위의 경고) — 원본을 되돌린 뒤 '
                  f'python3 tools/art/add_gait.py "{a.id}" --reattach, 또는 --gait <run|walk> --src ... 로 새로 붙일 것', flush=True)
    if loops:
        reattach_loops(a.id, sorted(loops))
    return 0


if __name__ == '__main__':
    sys.exit(main())
