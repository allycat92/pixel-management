#!/usr/bin/env python3
"""세계 2 (에르덴 v2, 89 영지) 를 게임 자료로 내보낸다 (docs/world_v2/migration.md §2, §7 M1).

    python3 tools/world/export_v2.py            # js/worlds/v2.js + js/worlds/v2_map.js 를 다시 쓴다
    python3 tools/world/export_v2.py --check    # 다시 만든 내용이 지금 파일과 같은지만 본다 (다르면 종료 코드 1)

읽는 것: docs/world_v2/world_v2.json (자료의 원본), docs/world_v2/province_labels.png
(640x360 지방 번호 그림: 0 = 바다, i+1 = docs/world_v2/tools/_label_keys.json keys[i]).
쓰는 것: js/worlds/v2.js (WORLD_V2: js/world.js installWorld 가 쓰는 평범한 자료 — 에르덴이 하나뿐인 세계),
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

# ── JSON 에 없는, 게임이 세력 표에 바로 쓰는 값 (M1 자리 채움, M3 에서 다듬음) ──
# 작은 세력 병사 외형: 이미 있는 세력의 병사 정의를 그대로 쓰고 색만 자기 세력 색으로 (js/world.js factionSoldierLook 의 tint)
# 정예 용병 특성도 같은 세력의 것을 빌린다 (FACTION_TRAITS)
SOLDIER_FROM = {'jarls': 'north', 'marsh': 'clans', 'corsairs': 'cities', 'khan': 'cities'}
# 강령 설명 (JSON 의 doctrine 에는 desc 가 없다). 근거: docs/world_v2/lore/final/factions.md 의 각 세력 절 (제안 줄은 쓰지 않음)과 JSON doctrine.targets
DOCTRINE_DESC = {
    'jarls': '야를은 겨울마다 긴배를 띄워 남쪽 땅을 시험한다 — 북부 공작가의 영지든 엘프의 숲 가장자리든, '
             '약한 곳을 찾아 약탈하고 버티는 곳에서는 물러난다. 땅 욕심보다 습격이 먼저이고, 싸움이 길어지면 강화도 빨리 받아들인다.',
    'marsh': '흑수는 늪을 떠나지 않는다. 마을을 태운 교단의 심문관과, 둑을 쌓아 물길을 말리는 왕국 일꾼을 잊지 않는다. '
             '먼저 칼을 뽑는 일은 드물지만, 늪에 들어온 적은 물길이 기억한다.',
    'corsairs': '금화 헌장 뒤 바다에서 밀려난 어민의 후손들이다. 의회의 바다 독점을 깨려고 의회 깃발을 단 배라면 어디든 쫓아가며, '
                '바닷길을 타고 먼 해안까지 습격한다.',
    'khan': '말을 탈 줄 알면 누구나 전사다. 칸의 기마궁수는 노예 상인을 사냥하고, 사슬 장사를 눈감아 주는 자유 도시의 교역로를 노린다. '
            '붉은 모래 부족 연합과는 형제로 지낸다.',
}
# 작은 세력의 대여 장비 (js/world.js FACTION_LOANS 와 같은 모양: 45 신뢰·75 맹우). JSON loans 의 이름이 물건이면 그 이름을 쓰고,
# 짐승·배·지도처럼 물건이 아닌 것은 그 세력의 물건으로 바꿨다. 큰 세력보다 조금 작게 (45 ≈ 18, 75 ≈ 22~24)
MINOR_LOANS = {
    'jarls': [{'at': 45, 'base': 'leather', 'name': '서리 늑대 모피 망토', 'bonus': {'hp': 14, 'dex': 5}},
              {'at': 75, 'base': 'sword', 'name': '야를의 긴배 도끼', 'bonus': {'str': 14, 'hp': 8}}],
    'marsh': [{'at': 45, 'base': 'amulet', 'name': '늪 안내인의 갈대 끈', 'bonus': {'hp': 8, 'dex': 6, 'int': 4}},
              {'at': 75, 'base': 'dagger', 'name': '흑수 독침 투창', 'bonus': {'dex': 14, 'str': 8}}],
    'corsairs': [{'at': 45, 'base': 'dagger', 'name': '붉은 돛 단검', 'bonus': {'dex': 11, 'str': 6}},
                 {'at': 75, 'base': 'ring', 'name': '붉은 돛의 금화 반지', 'bonus': {'str': 7, 'dex': 8, 'int': 7}}],
    'khan': [{'at': 45, 'base': 'leather', 'name': '초원 기수의 가죽 조끼', 'bonus': {'hp': 12, 'dex': 7}},
             {'at': 75, 'base': 'bow', 'name': '칸의 각궁', 'bonus': {'dex': 16, 'str': 6}}],
}
# 새 재앙 3종: JSON calamities 에 없는 짧은 이름·병력 이름·설명과 강령 (재앙 강령은 기존 마물·마왕군과 같은 틀)
# 근거: docs/world_v2/LORE.md 봉인 절 (가두는 것·깨어날 때)과 lore/final/seals.md 「맺어진 날」
CALAMITY_TEXT = {
    'dead': {'short': '망자군', 'unitName': '망자 군단',
             'desc': '겨울 파수가 끊기자 서리 협곡의 검은 제단이 열렸다. 얼음 왕관을 쓴 망자왕 할바르가 손을 들면 쓰러진 이들이 다시 일어나 그 뒤에 줄을 선다.',
             'doctrine': {'name': '망자의 행렬', 'motto': '쓰러진 자는 모두 일어나 줄을 선다.',
                          'desc': '망자 군단은 협상하지 않는다. 쓰러진 자를 일으켜 줄 세우며 끝없이 세를 불린다.'}},
    'blight': {'short': '뒤틀린 숲', 'unitName': '뒤틀린 숲의 괴물',
               'desc': '봉인석이 갈라지자 세계수 그루터기에서 검은 뿌리가 솟았다. 썩은 뿌리 모르그라스의 숨이 닿은 나무들이 뒤틀리며 사람과 엘프를 가리지 않고 덮친다.',
               'doctrine': {'name': '썩은 뿌리', 'motto': '숨이 닿은 것은 모두 뒤틀린다.',
                            'desc': '뒤틀린 숲은 협상하지 않는다. 숲이 닿는 곳마다 검은 뿌리를 내리며 끝없이 세를 불린다.'}},
    'deep': {'short': '심연', 'unitName': '심연의 무리',
             'desc': '종탑 암초의 종이 울리자 가라앉은 왕 탈라쿤이 깊은 물에서 일어났다. 그가 몸을 뒤척일 때마다 바닷물이 해안 마을의 문지방을 넘는다.',
             'doctrine': {'name': '깊은 물', 'motto': '종이 울렸다. 바다가 뭍을 되찾는다.',
                          'desc': '심연의 무리는 협상하지 않는다. 바닷길을 타고 해안을 덮치며 끝없이 세를 불린다.'}},
}
# M4 재해 3종 (작은 봉인): JSON scourges 에 없는 짧은 이름·병력 이름·설명. 근거: lore/final/seals.md 「맺어진 날」
SCOURGE_TEXT = {
    'scourge_sand': {'short': '천 개의 침', 'unitName': '전갈 거인 무리',
                     'desc': '모래 신전이 무너지자 천 개의 침 여왕 사하르가 모래 밑에서 올라왔다. 전갈 거인 무리가 그 뒤를 따라 오아시스를 하나씩 말려 간다.',
                     'doctrine': {'name': '마른 모래', 'motto': '모래가 덮은 것은 돌아오지 않는다.', 'desc': '재해는 협상하지 않는다. 봉인의 틈에서 새어 나와 그 둘레를 놓지 않는다.'}},
    'scourge_giant': {'short': '거인왕', 'unitName': '서리 거인 무리',
                      'desc': '침묵이 깨지자 거인왕 고르무드가 얼음 옥좌에서 일어났다. 그가 고함을 지르면 서리 거인들이 일어나 산을 넘는다.',
                      'doctrine': {'name': '옥좌의 고함', 'motto': '고함이 닿는 곳까지가 거인의 땅이다.', 'desc': '재해는 협상하지 않는다. 봉인의 틈에서 새어 나와 그 둘레를 놓지 않는다.'}},
    'scourge_star': {'short': '별의 그림자', 'unitName': '별의 그림자',
                     'desc': '서고의 자물쇠가 녹자 떨어진 별의 그림자가 고대 숲 가장자리로 번졌다. 해가 높이 떠도 그 그림자는 짧아지지 않는다.',
                     'doctrine': {'name': '짧아지지 않는 그림자', 'motto': '그림자는 해를 기다리지 않는다.', 'desc': '재해는 협상하지 않는다. 봉인의 틈에서 새어 나와 그 둘레를 놓지 않는다.'}},
}
# M4 반군 강령 (패권 수도 근처 봉기, rules.rebellion): 땅 욕심보다 수도를 노린다. 강화하지 않는다 (진압·흩어짐·재앙 합류로만 끝난다)
REBEL_DOCTRINE = {'aggression': 1.8, 'warAt': 0, 'peaceAt': 9999, 'reach': 1, 'defense': 0.75, 'targets': {}, 'drift': {}, 'activity': 0, 'bias': {}, 'pay': 1}
REBEL_TEXT = {
    'cult_ember': {'name': '새 왕의 불', 'motto': '용이 깨면 왕관은 재가 된다.'},
    'cult_blackoath': {'name': '검은 서약', 'motto': '문은 아래에 있고, 우리는 문을 연다.'},
}
# M4 세계 2 의 적 자리 채움 (ENEMIES 에 없는 재앙·재해 우두머리와 망자 군단·재해 병력). 그림이 오기 전에는 기존 틀(tpl)을 색만 바꿔 그린다
# (js/world.js installWorldTables 가 ENEMIES 에 넣는다. 다시 설치할 때는 먼저 뺐다가 다시 넣는다)
ADD_ENEMIES = {
    '망자왕 할바르': {'tpl': 'imp', 'arch': 'armored', 'pal': {'M': '#3a4a5a', 'D': '#1e2a36', 'A': '#a7e8f4', 'E': '#7ef0ff'}, 'big': True, 'boss': True},
    '썩은 뿌리 모르그라스': {'tpl': 'brute', 'arch': 'brute', 'pal': {'M': '#3a4a14', 'D': '#22300a', 'L': '#6a7a2a', 'A': '#4a3218', 'E': '#b5d43a'}, 'big': True, 'boss': True},
    '가라앉은 왕 탈라쿤': {'tpl': 'imp', 'arch': 'brute', 'pal': {'M': '#1e5a6a', 'D': '#0e3a4a', 'A': '#3fd0c0', 'E': '#f2c94c'}, 'big': True, 'boss': True},
    '천 개의 침 여왕 사하르': {'tpl': 'bug', 'arch': 'beast', 'pal': {'M': '#8a6210', 'D': '#5a3e08', 'L': '#d9a441', 'E': '#d6455d'}, 'big': True, 'boss': True},
    '거인왕 고르무드': {'tpl': 'brute', 'arch': 'brute', 'pal': {'M': '#4f84ac', 'D': '#2f5a7c', 'L': '#a8d0ec', 'A': '#d9a441', 'E': '#ffffff'}, 'big': True, 'boss': True},
    '이름 없는 별의 그림자': {'tpl': 'ghost', 'arch': 'caster', 'pal': {'M': '#2a2a5a', 'D': '#14143a', 'L': '#8a8ad8', 'E': '#ffffff'}, 'big': True, 'boss': True},
    '서리 망령': {'tpl': 'ghost', 'arch': 'caster', 'pal': {'M': '#a7d8e8', 'D': '#6f9ab0', 'L': '#e8f8ff', 'E': '#3fd0f0'}},
    '구울': {'tpl': 'imp', 'arch': 'beast', 'pal': {'M': '#8a9a7a', 'D': '#5a6a4a', 'A': '#4a3a3a', 'E': '#d6455d'}},
    '얼음 리치': {'tpl': 'ghost', 'arch': 'caster', 'pal': {'M': '#6ab0d6', 'D': '#3d7a9c', 'L': '#d0ecf8', 'E': '#ffffff'}, 'big': True},
    '서리 거인': {'tpl': 'brute', 'arch': 'brute', 'pal': {'M': '#8fb4cc', 'D': '#5f849c', 'L': '#d8ecf8', 'A': '#4a5a6b', 'E': '#3d4a9c'}, 'big': True},
    '모래 벌레': {'tpl': 'slime', 'arch': 'blob', 'pal': {'M': '#c9a45a', 'D': '#8a6a30', 'L': '#e8d5a3', 'E': '#1b1420'}, 'big': True},
    '별똥 정령': {'tpl': 'ghost', 'arch': 'caster', 'pal': {'M': '#c8c8ff', 'D': '#8a8ad8', 'L': '#ffffff', 'E': '#f2c94c'}},
}
# M6 타이 브레이커 우두머리 (tiebreaker.heroKit 의 이름): 그림이 오기 전 자리 채움 — M4 우두머리와 같이 기존 틀을 색만 바꿔 그린다.
# 기사·제독은 사람이지만 그림 틀은 갑옷 입은 imp (해골 병사·데스 나이트와 같은 틀), 궁수는 주술 틀이 아니라 원거리가 없다 (Stats.monsterSkills: caster 만 원거리)
TB_ENEMY = {
    'dragonpact': {'tpl': 'imp', 'arch': 'armored', 'pal': {'M': '#7a2a1a', 'D': '#4a1a10', 'A': '#f39c12', 'E': '#ffd27a'}},
    'holylight': {'tpl': 'imp', 'arch': 'armored', 'pal': {'M': '#2a2a36', 'D': '#16161e', 'A': '#b8862a', 'E': '#d6455d'}},
    'frosttomb': {'tpl': 'imp', 'arch': 'armored', 'pal': {'M': '#8fb4cc', 'D': '#4f7a96', 'A': '#e8f8ff', 'E': '#3fd0f0'}},
    'root': {'tpl': 'imp', 'arch': 'caster', 'pal': {'M': '#5a6a2a', 'D': '#36401a', 'A': '#8a6a3a', 'E': '#b5d43a'}},
    'drownedbell': {'tpl': 'imp', 'arch': 'brute', 'pal': {'M': '#2e5a6a', 'D': '#173a46', 'A': '#c9c2b8', 'E': '#7ef0ff'}},
}
BEASTS_DESC = '천 년을 잠들어 있던 고룡 이그니스가 잿불 요람에서 깨어나, 등뼈 산맥의 마물들을 이끌고 대륙을 집어삼키려 한다.'
# 세계 2 의 마왕군: 언데드는 망자 군단으로 옮겼다 (주인 답 5, ownerDecisions undead). 괴물 목록은 JSON calamities.demons
DEMONS_TEXT = {'unitName': '마족의 군세',
               'desc': '성광의 봉인이 무너지자 안개 늪 아래 잠들어 있던 마계의 문이 열렸다. 마왕 베르녹스가 마족의 군세를 이끌고 산 자의 땅을 노린다.',
               'doctrineDesc': '마왕군은 협상하지 않는다. 마계의 문에서 끝없이 군세를 불러내며 세를 불린다.'}
# 큰 세력: JSON 의 색·설명과 강령의 AI 값(targets 등)을 js/world.js 기본 강령(옛 대륙에서 온 값) 위에 덮는다 (desc·bias·activity·pay 는 기본 그대로)
MAJOR_PATCH_KEYS = ('color', 'accent', 'desc')
DOCTRINE_AI_KEYS = ('aggression', 'warAt', 'peaceAt', 'reach', 'defense', 'targets', 'drift')
# 세계 진행 조정값 (js/faction.js, migration.md §4). 아래 설명의 「세계 1」은 2026-12-02 에 없앤 옛 대륙(13 지방) — 값을 정한 근거로 남긴다
TUNING = {
    'warCap': 5, 'warCapPer': 2,          # 전쟁 상한: 전체 / 세력당 (rules.warCap)
    'pressChance': 0.7,                   # 전쟁마다 하루 전선 압박 확률
    'pressMul': 2.5,                      # 압박 피해 배율 (봇 24×365: 3 은 세계 1 보다 영지가 40% 빨리 넘어가 2.5)
    'focusDays': 12,                      # 집중 전선: 한 지방을 넘어가거나 이만큼 지날 때까지 누른다 (0 = 끔, 날마다 무작위 전선)
    'provinceWeight': round(156 / 89, 4), # 영지당 국력 (156/N: 영지 국력 합을 세계 1 의 13×12 와 같게)
    'modCap': 0.25,                       # 의뢰로 쌓인 mod 상한 (기본 국력 대비, 0 = 없음)
    'startControl': {'core': 70, 'border': 50},  # 시작 장악도: 수도·안쪽 / 다른 세력과 맞닿은 영지
    'campaignFlipAt': 50,                 # 길드 없는 결전 승리 뒤 장악도가 이 값 이하면 영지가 넘어간다 (수도 제외, 0 = 끔)
    'lastStandShare': 0.25,               # 결사 항전: 시작 영지의 이 몫 이하 (최소 2). 0 = 세계 1 의 「2곳 이하」
    # M5 경제 (js/contract.js makeContract): 첫 큰 재앙이 토벌된 뒤 모든 의뢰 보수 ×0.67. 세계 2 는 재앙 뒤에도 세력 전쟁(상한 5)이
    # 이어져 결전·전쟁 의뢰가 쏟아진다 — 봇 48×365 금화가 세계 1 의 약 5배(19.9만 vs 4만)였고, 거의 모두 토벌 뒤 결전(24만)·전쟁 분쟁(10.7만)
    'afterCalamityPay': 0.67,
    # 초반 가까운 의뢰 (GPT Q52, js/contract.js nearBoardCheck): until 일까지 해 볼 만한 1~2일 의뢰(전투 모드 예상 band 이상 = 백중,
    # 굴림 모드 성공 확률 chance 이상)가 want 장보다 적으면 멀거나 승산이 낮은 카드 한 장을 본거지 hops 칸 안의 ★levels 의뢰(이동 days 일)로
    # 바꾼다. 가까운 의뢰는 게시판·출격 중을 합쳐 max 장까지. 봇 2026-12-02: max·want 1 (GPT 제안 그대로)은 50일 완료 +6 이지만 금화는 거의
    # 그대로여서 2 로 (migration.md 「Q52」)
    'nearBoard': {'until': 45, 'hops': 2, 'levels': [1, 2], 'days': [1, 2], 'band': 2, 'chance': 0.5, 'max': 2, 'want': 2},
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

    # js/world.js 기본 표에 없어 FACTIONS·DOCTRINES 에 더하는 세력 (installWorld 가 넣는다)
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
                           'lairs': [c['lair']], 'desc': t['desc'], 'monsters': c['monsters'], 'rise': s['rise'],
                           'release': c['release'], 'seal': c['seal']}
        add_doctrines[k] = calamity_doctrine(t['doctrine'])
    # M4 재해 3종 (작은 봉인의 재앙): 재앙 세력과 같은 틀 (calamity) 에 scourge 표시 — 큰 재앙(s.calamity)과 따로 하나씩 깬다
    for k, c in J['scourges'].items():
        s = seal_of[c['seal']]
        t = SCOURGE_TEXT[k]
        add_factions[k] = {'name': c['name'], 'short': t['short'], 'color': c['color'], 'accent': c['accent'], 'strength': c['strength'],
                           'calamity': True, 'scourge': True, 'unitName': t['unitName'], 'leader': c['leader'], 'leaderTitle': c['leaderTitle'],
                           'lairs': [s['site']], 'desc': t['desc'], 'monsters': c['monsters'], 'rise': s['rise'], 'seal': c['seal']}
        add_doctrines[k] = calamity_doctrine(t['doctrine'])
    # M4 반군 (rules.rebellion): 패권의 봉인을 따르는 추종 세력이 임시 세력으로. 병사는 그 패권의 병사 정의를 추종 세력 색으로 칠한다
    for k, c in J['cults'].items():
        rb = c.get('rebel')
        if not rb:
            continue
        add_factions[k] = {'name': c['name'], 'short': rb['short'], 'color': c['color'], 'accent': c['accent'], 'strength': rb['strength'],
                           'rebel': rb['hegemon'], 'unitName': rb['unitName'], 'desc': rb['desc'], 'follows': c['follows'], 'soldierFrom': rb['hegemon']}
        add_doctrines[k] = {**REBEL_TEXT[k], 'motto': motto(REBEL_TEXT[k]['motto']), 'desc': rb['desc'], **REBEL_DOCTRINE}
    # 출시 전 큰 재앙(release B)은 대두 글만 띄우고 괴물은 대체 재앙(fallbackUntilRelease)의 것을 쓴다 (rules.rollout)
    for k, c in C.items():
        if c.get('release') == 'B':
            fb = seal_of[c['seal']]['fallbackUntilRelease']
            add_factions[k]['fallback'] = fb
            add_factions[k]['fallbackMonsters'] = C[fb]['monsters']
    # 기존 재앙(js/world.js 기본 표)의 근거지·대두 글을 바꾼다 (마왕군 둥지는 안개 늪 하나 — 답 5)
    patch_factions, patch_doctrines, add_loans = {}, {}, {}
    for f in majors:
        patch_factions[f] = {k: F[f][k] for k in MAJOR_PATCH_KEYS}
        patch_doctrines[f] = {k: F[f]['doctrine'].get(k, {} if k in ('targets', 'drift') else None) for k in DOCTRINE_AI_KEYS}
    for f in minors:
        add_loans[f] = MINOR_LOANS[f]
    for k in ('beasts', 'demons'):
        s = seal_of[C[k]['seal']]
        patch_factions[k] = {'lairs': [C[k]['lair']], 'rise': s['rise']}   # 징조 글은 봉인(seals[].omen)에서 읽는다
    patch_factions['demons'].update({'monsters': C['demons']['monsters'], 'unitName': DEMONS_TEXT['unitName'], 'desc': DEMONS_TEXT['desc']})
    # 마물 군단 설명에 「왕국과 맺은 맹약이 깨지자」를 쓰지 않는다: 세계 2 에서는 산의 문(부족 연합) 쪽에서 깨어날 수도 있다 (SPOILERS.md 4)
    patch_factions['beasts']['desc'] = BEASTS_DESC
    patch_doctrines['demons'] = {'desc': DEMONS_TEXT['doctrineDesc']}

    W = {
        'id': 2,
        # coast: 해안선 판 (지방 번호 그림의 판). js/map.js 는 지도 그림(map/erden)의 manifest coast 가 이 값과 같을 때만 그림을 깐다
        'map': {'w': J['map']['size'][0], 'h': J['map']['size'][1], 'coast': J['map']['coast'], 'minClickRadius': J['map']['minClickRadius'], 'islands': J['map']['islands']},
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
        'patchDoctrines': patch_doctrines,
        'addLoans': add_loans,
        'addEnemies': {**ADD_ENEMIES, **{J['tiebreaker']['heroKit'][k]['name']: {**v, 'big': True, 'boss': True} for k, v in TB_ENEMY.items()}},
        'tuning': TUNING,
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
        'cults': {k: {kk: v[kk] for kk in ('name', 'follows', 'hideout') if kk in v} for k, v in J['cults'].items()},
        'landmarks': J['landmarks'],
        'iconTypes': J['iconTypes'],
        'rules': J['rules'],
        # M5 엔딩 (원인 × 길드의 길): 선한 길의 화면 글만 (screen). 악의 길 갈래는 M9. 전면전 소식 글 (totalWar.news)
        'endings': {e['key']: e['screen'] for e in J['endings'] if e.get('screen')},
        'totalWar': {k: J['totalWar'][k] for k in ('news', 'prefix')},
        # M6 타이 브레이커 「봉인의 속삭임」: 수치(rules), 봉인별 우두머리(heroKit), 소식 글(news)
        'tiebreaker': {k: J['tiebreaker'][k] for k in ('name', 'rules', 'heroKit', 'news')},
        # M8 연대기 탭 (js/ui-tabs.js T.history): 시대마다 공개 글(public)과 해금 키(unlock)가 붙은 숨은 진실(truths). 진실 글은 해금 전에는
        # 화면·소식 어디에도 쓰지 않는다 (docs/world_v2/SPOILERS.md, js/faction.js truthOpen)
        'eras': [{k: e[k] for k in ('key', 'name', 'years', 'public', 'truths')} for e in J['eras']],
    }
    return W


def js_value(v):
    return json.dumps(v, ensure_ascii=False, indent=None, separators=(', ', ': '))


def render_world(W):
    out = [HEADER, "'use strict';\n\n", 'const WORLD_V2 = {\n']
    for k, v in W.items():
        if k in ('provinces', 'adjacency', 'addFactions', 'addDoctrines', 'patchFactions', 'patchDoctrines', 'addLoans', 'addEnemies', 'landmarks', 'regions', 'factionInfo', 'endings') and isinstance(v, dict):
            out.append(f'  {k}: {{\n')
            for kk, vv in v.items():
                out.append(f'    {json.dumps(kk)}: {js_value(vv)},\n')
            out.append('  },\n')
        elif k in ('seals', 'passes', 'eras') and isinstance(v, list):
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
