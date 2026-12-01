#!/usr/bin/env python3
"""세계 2 (에르덴 v2, 89 영지) 를 게임 자료로 내보낸다 (docs/world_v2/migration.md §2, §7 M1).

    python3 tools/world/export_v2.py            # js/worlds/v2.js + js/worlds/v2_map.js 를 다시 쓴다
    python3 tools/world/export_v2.py --check    # 다시 만든 내용이 지금 파일과 같은지만 본다 (다르면 종료 코드 1)

읽는 것: docs/world_v2/world_v2.json (자료의 원본), docs/world_v2/province_labels.png
(640x360 지방 번호 그림: 0 = 바다, i+1 = docs/world_v2/tools/_label_keys.json keys[i]).
쓰는 것: js/worlds/v2.js (WORLD_V2: js/world.js installWorld(2) 가 쓰는 평범한 자료),
         js/worlds/v2_map.js (WORLD_V2_MAP: 지방 번호 그림의 줄 단위 RLE).
두 파일은 생성물이다. 손으로 고치지 말고 JSON 이나 이 스크립트를 고친 뒤 다시 돌린다. 검사: node tools/world/check.js
"""
import json
import os
import sys

from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC = os.path.join(ROOT, 'docs', 'world_v2', 'world_v2.json')
LABELS = os.path.join(ROOT, 'docs', 'world_v2', 'province_labels.png')
LABEL_KEYS = os.path.join(ROOT, 'docs', 'world_v2', 'tools', '_label_keys.json')
OUT_WORLD = os.path.join(ROOT, 'js', 'worlds', 'v2.js')
OUT_MAP = os.path.join(ROOT, 'js', 'worlds', 'v2_map.js')

HEADER = ('// 생성물 — 손으로 고치지 않는다. tools/world/export_v2.py 가 docs/world_v2/world_v2.json 에서 만든다\n'
          '// (다시 만들기: python3 tools/world/export_v2.py, 검사: node tools/world/check.js)\n')

# ── JSON 에 없는, 게임이 세력 표에 바로 쓰는 값 (M1 자리 채움. M3·M4 에서 다듬는다) ──
# 작은 세력 병사 외형: 이미 있는 세력의 병사 정의를 그대로 쓰고 색만 자기 세력 색으로 (js/world.js factionSoldierLook 의 tint)
# 정예 용병 특성도 같은 세력의 것을 빌린다 (FACTION_TRAITS)
SOLDIER_FROM = {'jarls': 'north', 'marsh': 'clans', 'corsairs': 'cities', 'khan': 'cities'}
# 강령 설명 (JSON 의 doctrine 에는 desc 가 없다)
DOCTRINE_DESC = {
    'jarls': '야를은 피오르 밖의 일에 좀처럼 나서지 않는다. 다만 겨울이 깊어지면 긴배를 띄워 약한 이웃의 숲을 친다.',
    'marsh': '흑수는 늪을 떠나지 않는다. 마을을 태운 교단을 잊지 않으며, 늪에 들어온 적에게는 끝까지 버틴다.',
    'corsairs': '형제단은 자유 도시의 바다 독점을 깨려 한다. 바닷길을 타고 먼 해안까지 습격한다.',
    'khan': '칸의 기마궁수는 멈추지 않는다. 노예 상인을 사냥하며 자유 도시의 교역로를 노린다.',
}
# 새 재앙 3종: JSON calamities 에 없는 짧은 이름·병력 이름·설명과 강령 (재앙 강령은 기존 마물·마왕군과 같은 틀)
CALAMITY_TEXT = {
    'dead': {'short': '망자군', 'unitName': '망자 군단',
             'desc': '서리 무덤의 봉인이 끊기자 얼음 왕관의 망자왕 할바르가 깨어났다. 쓰러진 자를 일으켜 세우며 남쪽으로 내려온다.',
             'doctrine': {'name': '영원한 겨울', 'motto': '산 자는 모두 우리 곁에 눕는다.',
                          'desc': '망자 군단은 협상하지 않는다. 쓰러진 자를 망자로 일으켜 끝없이 세를 불린다.'}},
    'blight': {'short': '뒤틀린 숲', 'unitName': '뒤틀린 숲의 괴물',
               'desc': '뿌리의 봉인석이 갈라지자 세계수 뿌리 밑의 썩은 뿌리 모르그라스가 깨어났다. 숲이 미쳐 날뛴다.',
               'doctrine': {'name': '썩은 뿌리', 'motto': '숲은 모든 것을 삼킨다.',
                            'desc': '뒤틀린 숲은 협상하지 않는다. 숲이 닿는 곳마다 뿌리를 내리며 끝없이 세를 불린다.'}},
    'deep': {'short': '심연', 'unitName': '심연의 무리',
             'desc': '잠긴 종이 울리자 가라앉은 왕 탈라쿤이 종탑 암초 아래에서 일어났다. 바다가 해안을 삼키기 시작한다.',
             'doctrine': {'name': '가라앉은 노래', 'motto': '바다는 모든 것을 끌어내린다.',
                          'desc': '심연의 무리는 협상하지 않는다. 바닷길을 타고 해안을 덮치며 끝없이 세를 불린다.'}},
}
# JSON doctrine.bias 는 선호 순서 목록이다. 게임의 bias 는 가중치 표 (js/contract.js makeConflictContract)
BIAS_WEIGHTS = [2, 1.5, 1.5, 1.2]


def motto(t):
    return t if t.endswith(('.', '!', '?')) else t + '.'


def doctrine(f, d, desc):
    return {
        'name': d['name'], 'motto': motto(d['motto']), 'desc': desc,
        'aggression': d['aggression'], 'warAt': d['warAt'], 'peaceAt': d['peaceAt'], 'reach': d['reach'], 'defense': d['defense'],
        'targets': d.get('targets', {}), 'drift': d.get('drift', {}),
        'activity': d.get('activity', 1), 'bias': {b: BIAS_WEIGHTS[min(i, len(BIAS_WEIGHTS) - 1)] for i, b in enumerate(d.get('bias', []))},
        'pay': d.get('pay', 1),
    }


def calamity_doctrine(t):
    return {'name': t['name'], 'motto': t['motto'], 'desc': t['desc'],
            'aggression': 3, 'warAt': 0, 'peaceAt': 9999, 'reach': 2, 'defense': 0.85, 'targets': {}, 'drift': {}, 'activity': 0, 'bias': {}, 'pay': 1}


def build(J):
    F = J['factions']
    living = [k for k, v in F.items() if v.get('tier') in ('major', 'minor')]
    majors = [k for k in living if F[k]['tier'] == 'major']
    minors = [k for k in living if F[k]['tier'] == 'minor']
    seal_of = {s['key']: s for s in J['seals']}
    home = [p['id'] for p in J['provinces'] if p.get('home')]
    assert len(home) == 1, home

    provinces = {}
    adjacency = {}
    for p in J['provinces']:
        q = {'short': p['short'], 'name': p['name'], 'terrain': p['terrain'], 'owner': p['owner'], 'tier': p['tier'],
             'pos': [p['x'], p['y']], 'region': p['region']}
        if p.get('home'):
            q['home'] = True
        if p.get('capital'):
            q['capital'] = p['capital']
        if p.get('seal'):
            q['seal'] = p['seal']
        if p.get('landmarks'):
            q['landmarks'] = p['landmarks']
        if p.get('pass'):
            q['pass'] = p['pass']
        if p.get('island'):
            q['island'] = True
        if p.get('gate'):
            q['gate'] = True
        q['desc'] = p['desc']
        q['places'] = p['places']
        provinces[p['id']] = q
        adjacency[p['id']] = list(p['neighbours'])

    # 세계 2 에서만 FACTIONS·DOCTRINES 에 더하는 세력 (installWorld 가 넣고, 세계 1 을 설치하면 뺀다)
    add_factions, add_doctrines, traits_from = {}, {}, {}
    for f in minors:
        d = F[f]
        add_factions[f] = {'name': d['name'], 'short': d['short'], 'color': d['color'], 'accent': d['accent'], 'strength': d['strength'],
                           'unitName': d['unitName'], 'desc': d['desc'], 'minor': True,
                           'perk': {'key': f, 'desc': d['perk45']}, 'soldierFrom': SOLDIER_FROM[f]}
        add_doctrines[f] = doctrine(f, d['doctrine'], DOCTRINE_DESC[f])
        traits_from[f] = SOLDIER_FROM[f]
    C = J['calamities']
    for k, c in C.items():
        if k in ('beasts', 'demons'):
            continue
        s = seal_of[c['seal']]
        t = CALAMITY_TEXT[k]
        add_factions[k] = {'name': c['name'], 'short': t['short'], 'color': c['color'], 'accent': c['accent'], 'strength': c['strength'],
                           'calamity': True, 'unitName': t['unitName'], 'leader': c['leader'], 'leaderTitle': c['leaderTitle'],
                           'lairs': [c['lair']], 'desc': t['desc'], 'monsters': c['monsters'], 'omen': s['omen'], 'rise': s['rise'],
                           'release': c['release'], 'seal': c['seal']}
        add_doctrines[k] = calamity_doctrine(t['doctrine'])
    # 세계 2 에서 기존 재앙의 근거지·전조·대두 글을 바꾼다 (마왕군 둥지는 안개 늪 하나 — 답 5. 세계 1 로 돌아가면 되돌린다)
    patch_factions = {}
    for k in ('beasts', 'demons'):
        s = seal_of[C[k]['seal']]
        patch_factions[k] = {'lairs': [C[k]['lair']], 'omen': s['omen'], 'rise': s['rise']}

    W = {
        'id': 2,
        'map': {'w': J['map']['size'][0], 'h': J['map']['size'][1], 'minClickRadius': J['map']['minClickRadius'], 'islands': J['map']['islands']},
        'home': home[0],
        'factionKeys': living,
        'majors': majors,
        'minors': minors,
        'calamityKeys': list(C.keys()),
        'capitals': J['capitals'],
        'initialRelations': J['initialRelations'],
        'initialWars': J['initialWars'],
        'addFactions': add_factions,
        'addDoctrines': add_doctrines,
        'traitsFrom': traits_from,
        'patchFactions': patch_factions,
        'factionInfo': {f: {'tier': F[f]['tier'], 'alignment': F[f]['alignment'], 'homeland': F[f]['homeland'], 'seal': F[f]['seal'],
                            'doctrine': F[f]['doctrine']} for f in living},
        'provinces': provinces,
        'adjacency': adjacency,
        'regions': {k: {kk: v[kk] for kk in ('name', 'home', 'desc', 'field', 'provinces', 'borders')} for k, v in J['regions'].items()},
        'passes': J['passes'],
        'cutEdges': J['cutEdges'],
        'seaLanes': J['seaLanes'],
        'seals': J['seals'],
        'scourges': J['scourges'],
        'landmarks': J['landmarks'],
        'iconTypes': J['iconTypes'],
        'rules': J['rules'],
    }
    return W


def js_value(v):
    return json.dumps(v, ensure_ascii=False, indent=None, separators=(', ', ': '))


def render_world(W):
    out = [HEADER, "'use strict';\n\n", 'const WORLD_V2 = {\n']
    for k, v in W.items():
        if k in ('provinces', 'adjacency', 'addFactions', 'addDoctrines', 'landmarks', 'regions', 'factionInfo') and isinstance(v, dict):
            out.append(f'  {k}: {{\n')
            for kk, vv in v.items():
                out.append(f'    {json.dumps(kk)}: {js_value(vv)},\n')
            out.append('  },\n')
        elif k in ('seals', 'passes') and isinstance(v, list):
            out.append(f'  {k}: [\n')
            for vv in v:
                out.append(f'    {js_value(vv)},\n')
            out.append('  ],\n')
        else:
            out.append(f'  {k}: {js_value(v)},\n')
    out.append('};\n')
    return ''.join(out)


def render_map(keys, img):
    w, h = img.size
    px = img.load()
    rows = []
    for y in range(h):
        runs, cur, n = [], px[0, y], 0
        for x in range(w):
            v = px[x, y]
            if v == cur:
                n += 1
            else:
                runs += [cur, n]
                cur, n = v, 1
        runs += [cur, n]
        assert sum(runs[1::2]) == w
        rows.append(runs)
    nruns = sum(len(r) // 2 for r in rows)
    out = [HEADER,
           f'// 지방 번호 그림 {w}x{h} (줄마다 [번호, 길이, 번호, 길이, …]; 0 = 바다, i+1 = keys[i]). 줄 {h}개, 구간 {nruns}개\n',
           "'use strict';\n\n", 'const WORLD_V2_MAP = {\n', f'  w: {w}, h: {h},\n', f'  keys: {js_value(keys)},\n', '  rows: [\n']
    for r in rows:
        out.append('    [' + ','.join(str(v) for v in r) + '],\n')
    out.append('  ],\n};\n')
    return ''.join(out)


def main():
    check = '--check' in sys.argv[1:]
    J = json.load(open(SRC, encoding='utf-8'))
    keys = json.load(open(LABEL_KEYS, encoding='utf-8'))['keys']
    ids = [p['id'] for p in J['provinces']]
    if keys != ids:
        sys.exit('label keys differ from world_v2.json province order')
    img = Image.open(LABELS)
    if img.mode != 'L':
        sys.exit(f'province_labels.png mode {img.mode}, expected L')
    if list(img.size) != list(J['map']['size']):
        sys.exit(f'label size {img.size} != map size {J["map"]["size"]}')
    W = build(J)
    files = {OUT_WORLD: render_world(W), OUT_MAP: render_map(keys, img)}
    bad = 0
    for path, text in files.items():
        rel = os.path.relpath(path, ROOT)
        if check:
            same = os.path.exists(path) and open(path, encoding='utf-8').read() == text
            print(f'{"ok  " if same else "DIFF"} {rel}')
            bad += 0 if same else 1
        else:
            os.makedirs(os.path.dirname(path), exist_ok=True)
            with open(path, 'w', encoding='utf-8') as fh:
                fh.write(text)
            print(f'wrote {rel} ({len(text.encode("utf-8"))} bytes)')
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
