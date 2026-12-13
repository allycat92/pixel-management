# Final decisions layered on design1 data (lore.py / places.py / geo.py are design1 copies, unchanged).
# Each block names the judge item it implements: graft 1-10 (from design2) and fix A-G.

# ── fix C: crown eastern corridor ("동진로"); church compensated with the burned tower (fits its own history) ──
OWNER_CHANGES = {'graveyard': 'crown', 'lightfield': 'crown', 'towerruin': 'church'}

# ── fix E: enlarge the islands (cx, cy, rx, ry) ──
ISLAND_RESIZE = {
    (300, 340, 26, 11): (300, 338, 31, 13),   # 붉은 돛 항
    (362, 346, 20, 9): (366, 341, 24, 12),    # 보물섬
    (238, 342, 18, 8): (236, 339, 24, 12),    # 하피 바위섬
    (462, 334, 13, 8): (462, 336, 20, 12),    # 종탑 암초
    (560, 340, 22, 10): (560, 338, 26, 12),   # 난파선 군도
}
POS_CHANGES = {'redsail': (300, 338), 'treasure': (366, 341), 'harpyrock': (236, 339), 'bellreef': (462, 336), 'wreckisles': (560, 338)}

# ── graft 10: mountain passes (light version) — 8 ridge cuts ──
CUT_EDGES = [
    # 용의 등뼈 서쪽 능선: 성광령에서는 종루 고개로만 오른다
    ('lavacave', 'archive'), ('lavacave', 'saintspring'), ('wyverncliff', 'saintspring'), ('burning', 'saintspring'),
    # 서리 변경 남쪽 능선: 서리 고개·겨울문·뿔나팔 길로만 오른다
    ('snowwolf', 'wolfwood'), ('snowwolf', 'ashhill'), ('manaspring', 'greylake'), ('blizzard', 'greylake'),
]
PASSES = [
    {'key': 'bellpass', 'name': '종루 고개', 'province': 'bellpass', 'between': ['holylands', 'spine'], 'edges': [['bellpass', 'burning']],
     'desc': '대성당에서 등뼈 산맥으로 넘어가는 서쪽 유일의 고개. 순례자와 성전 기사단이 오르내린다.'},
    {'key': 'blizzardroad', 'name': '눈보라 해안길', 'province': 'blizzard', 'between': ['frostmarch', 'spine'], 'edges': [['blizzard', 'lavacave']],
     'desc': '얼어붙은 해안을 따라 용암 동굴로 이어지는 길. 북부와 부족이 맞닿는 유일한 곳.'},
    {'key': 'mountaingate', 'name': '산의 문', 'province': 'giantbarrow', 'between': ['redsand', 'spine'],
     'edges': [['giantbarrow', 'redsand'], ['giantbarrow', 'rockfort'], ['burning', 'rockfort']],
     'desc': '거인들이 부족에게 넘긴 「산의 문」 본래 자리. 부족 땅 안쪽에서 산으로 오르는 큰길.'},
    {'key': 'frostpass', 'name': '서리 고개', 'province': 'frostpass', 'between': ['duchies', 'frostmarch'], 'edges': [['frostpass', 'frost'], ['frostpass', 'hornhill']],
     'desc': '서리 협곡으로 오르는 큰 고개. 서리 트롤이 길을 막는다.'},
    {'key': 'wintergate', 'name': '겨울문', 'province': 'nfort', 'between': ['duchies', 'frostmarch'], 'edges': [['nfort', 'valen'], ['nfort', 'ironfield'], ['nfort', 'greylake']],
     'desc': '겨울문 요새가 막고 선 북부의 정문. 서리 무덤으로 가는 군대는 이 문을 지나야 한다.'},
    {'key': 'hornroad', 'name': '뿔나팔 길', 'province': 'hornhill', 'between': ['duchies', 'frostmarch'], 'edges': [['hornhill', 'ashhill']],
     'desc': '야를과 북부 기사가 함께 지키는 고지길. 두 맹우가 오가는 길이다.'},
]
PASS_OF = {p['province']: p['key'] for p in PASSES}

# ── graft 1: tier rule (re-homed chapter tier <= old tier) ──
TIER_OVERRIDES = {'fogwood': 2, 'windmill': 0, 'sanctuary': 1, 'witchwood': 2, 'shipyard': 1, 'starvault': 3, 'spidervale': 2}
REHOME_RETARGET = {
    ('captain', 'elfwarden', 0): ('elfruin', '순찰로 사수 (거대 거미) — 엘프 유적 순찰로 (등급 맞춤)'),
    # review fixes: captain challenges are issued by the province owner (js/captains.js:148), so a chapter must not sit in the
    # land of the faction it works against
    ('captain', 'admiral', 1): ('lighthouse', '해적 기지 정찰 — 자유 도시 등대곶에서 맞은편 해적 절벽을 정찰 (의뢰주 자유 도시 그대로)'),
    ('captain', 'liberator', 1): ('redsand', '황야의 노예 시장 붕괴 — 부족 회합지에서 (옛 자리 그대로; 노예 시장 영지는 자유 도시 땅이라 의뢰주가 노예상이 됨)'),
    ('captain', 'inquisitorlord', 1): ('causeway', '늪으로 달아난 첩자 — 교단의 순례자의 둑길 (의뢰주 교단 그대로)'),
    ('boss', 'silverwood', 0): ('silverwood', '거미 여왕 그대로 은빛 숲 왕궁 (BOSSES 키 그대로; 거미 골짜기는 등급 2라 옮기지 않음)'),
}

PROV_TEXT_CHANGES = {
    'graveyard': ('대성당 묘지 언덕. AR 1001년 「동진 협약」으로 왕국 동방 원정대가 주둔한다. 밤마다 망령이 깨어난다.', ['성당 묘지', '납골당', '원정대 진지']),
    'lightfield': ('교단이 「동진 협약」으로 왕국에 빌려준 빛의 들판. 왕국 동방 원정대의 전진 기지이자 붉은 모래와 맞닿은 최전선.', ['원정대 야영지', '불탄 이교 마을']),
    'towerruin': ('AR 993년에 불탄 마탑의 폐허. 교단이 「정화」 명목으로 접수해 심문관이 지킨다.', ['마탑 폐허', '불탄 서고']),
    'blizzard': ('눈보라가 그치지 않는 동쪽 해안. 얼어붙은 해안길이 용의 등뼈 용암 동굴로 이어진다.', ['눈보라 어촌', '얼어붙은 난파선']),
    'saintspring': ('성녀 이렌이 처음 깃털을 씻었다는 샘. 동쪽은 깎아지른 등뼈 능선이다.', ['성녀의 샘', '세례당']),
    # L19 (주인 승인 12-09, docs/agents/reports/data/L19-captain-names-in-world.md 1절): 1일차부터 보이는 영지 글에서 대장·특별 용병 이름을 뺀다
    'kingsmine': ('왕실 룬석 광산. 왕국의 룬 장인들이 쓰는 돌이 이 갱도에서 나온다.', ['룬석 갱도', '광부 마을']),
    'giantbarrow': ('산의 문을 처음 지켰던 거인 족장들이 묻힌 골짜기. 돌무덤마다 오래된 맹세가 새겨져 있다.', ['거인의 무덤', '문지기 비석']),
    'cursemarket': ('황야의 천막 시장. 해가 지면 봉인한 저주와 부적이 손에서 손으로 넘어간다.', ['저주 시장', '그림자 천막']),
    'smugglers': ('세렌의 세관을 피해 들어온 화물이 밤마다 내려지는 부두.', ['밀수꾼 부두', '세관 밖 지하 창고']),
    'redsail': ('붉은 돛 형제단의 항구.', ['붉은 돛 항', '붉은 돛 함대의 선실']),
    'treasure': ('붉은 돛 함대가 약탈한 금화가 묻혔다는 섬.', ['보물 동굴', '난파 해변']),
    'manaspring': ('얼음 밑에서 마력이 솟는 고대 샘. 마법을 연구할 터로 오래전부터 눈여겨본 자리다.', ['고대 마력 샘', '얼음 수정 동굴']),
    'nfort': ('북부의 겨울문 요새. 성문이 안에서 열린 밤, 요새는 함락됐다.', ['겨울문', '요새 지하 기록고', '망령의 성벽']),
    'ashhill': ('한때 백작가가 다스리던 언덕. 가문이 몰락한 뒤 장원은 빈 채로 남았다.', ['잿빛 장원', '불탄 예배당']),
    'inquisition': ('교단의 심문 요새. 한때 여러 수녀가 지하 감옥에 갇혔다.', ['심문소', '지하 감옥']),
}

# ── graft 5: typed landmark effects (engine fields) + shared icon type (12 types) ──
# owner: effect for the faction that holds it.  guild: guild benefit at standing >= 45 with the holder.
# reinforce: allied group in the holder's contracts in this region (answer 30).  calamityHeld: special effect when a calamity holds it
# (default for every landmark: the calamity inherits strength/defense/warUnits and the reinforce slot becomes its own monsters — answer 31).
ICON_TYPES = {'castle': '성', 'fort': '요새', 'temple': '신전', 'tower': '탑', 'cave': '동굴', 'nest': '둥지', 'market': '시장',
              'harbor': '항구', 'spring': '샘', 'ruin': '폐허', 'seal': '봉인', 'gate': '하늘의 문'}
def R(unit, n): return {'unit': unit, 'count': n}
# M7 bot tuning 2026-12-02: strength/income values below were cut (pactflame 8->2, runemine 5->2, silverthrone 4->2, cathedral 6->3,
# giantbarrow 5->3, mootstone 4->2, arena 5->2, councilhall 4->2; income chainmarket 6->3, cursemarket 3->1, smugglers 3->1, treasureisle 2->1)
LANDMARK_FX = {
    'pactflame': {'icon': 'castle', 'owner': {'strength': 2, 'capitalFallAt': -10}, 'guild': {'unlock': '길드 본거지'}, 'reinforce': R('왕실 근위대', 2),
                  'calamityHeld': {'lairHealPerDay': 2, 'only': 'beasts'}},
    'kingsbridge': {'icon': 'fort', 'owner': {'recoverNeighbours': 1}, 'guild': {'travel': -1, 'scope': 'region'}},
    'runemine': {'icon': 'cave', 'owner': {'strength': 2}, 'guild': {'upgradeCost': -15}},
    'granary': {'icon': 'market', 'owner': {'siegeLoss': -20}, 'guild': {'heal': 20}},
    'borderfort': {'icon': 'fort', 'owner': {'defense': 0.8}, 'reinforce': R('국경 수비대 궁수', 2)},
    'valencastle': {'icon': 'castle', 'owner': {'capital': 'north', 'strength': 4}, 'reinforce': R('공작가 기사', 2)},
    'knightyard': {'icon': 'fort', 'owner': {'warUnits': 1}, 'guild': {'recruitLevel': 1}},
    'wintergate': {'icon': 'fort', 'owner': {'defense': 0.7, 'vsRegion': 'frostmarch'}, 'reinforce': R('겨울 파수기사', 1),
                   'calamityHeld': {'regionAttack': 15, 'region': 'frostmarch', 'only': 'dead'}},
    'blackaltar': {'icon': 'seal', 'owner': {'seal': 'frosttomb'}, 'guild': {'feather': 'sares'}, 'calamityHeld': {'lair': 'dead'}},
    'newtower': {'icon': 'tower', 'owner': {'magicReward': 20, 'needs': 'story:astel:2'}, 'guild': {'magicReward': 20, 'mageXp': 15}, 'reinforce': R('탑 마법사', 1)},
    'longships': {'icon': 'harbor', 'owner': {'seaReach': 1}, 'guild': {'travel': -1, 'scope': 'isles'}, 'reinforce': R('야를 도끼전사', 2)},
    'icethrone': {'icon': 'seal', 'owner': {'seal': 'icethrone'}, 'guild': {'feather': 'orpiel'}, 'calamityHeld': {'scourge': 'scourge_giant'}},
    'worldtree': {'icon': 'seal', 'owner': {'seal': 'root', 'regionDefense': 0.7, 'region': 'elderwood'}, 'guild': {'feather': 'elarion'},
                  'reinforce': R('고목 수호자', 1), 'calamityHeld': {'lair': 'blight'}},
    'starvault': {'icon': 'seal', 'owner': {'seal': 'starvault'}, 'guild': {'unlock': '마법사 금서 탐사 의뢰'}, 'calamityHeld': {'scourge': 'scourge_star'}},
    'moonwell': {'icon': 'spring', 'owner': {'recover': 2, 'scope': 'region'}, 'guild': {'heal': 30}},
    'silverthrone': {'icon': 'castle', 'owner': {'capital': 'elves', 'strength': 2}, 'reinforce': R('숲 순찰대 궁수', 2)},
    'forestshrine': {'icon': 'temple', 'owner': {'recover': 1}, 'guild': {'standingGain': 20, 'faction': 'elves'}},
    'sunkenabbey': {'icon': 'seal', 'owner': {'seal': 'holylight'}, 'guild': {'feather': 'lumiel'}, 'reinforce': R('순례 기사', 1),
                    'calamityHeld': {'lair': 'demons', 'regionRangedHit': -25, 'region': 'fogswamp'}},
    'towerruin': {'icon': 'ruin', 'owner': {'counterIntel': 10}, 'guild': {'loot': 20, 'types': ['magic', 'explore']}},
    'witchthorn': {'icon': 'ruin', 'owner': {'bossLair': 'mist'}, 'guild': {'unlock': '마녀 보스 의뢰'}},
    'scalenest': {'icon': 'nest', 'owner': {'capital': 'marsh', 'regionDefense': 0.75, 'region': 'fogswamp'}, 'guild': {'travel': -1, 'terrain': 'swamp'},
                  'reinforce': R('흑수 전사', 2)},
    'cathedral': {'icon': 'gate', 'owner': {'capital': 'church', 'strength': 3, 'gate': True}, 'guild': {'heal': 50}, 'reinforce': R('성광 기사', 2),
                  'calamityHeld': {'evilPathLightSpawn': True}},
    'inquisition': {'icon': 'fort', 'owner': {'counterIntel': 20}, 'guild': {'reward': 15, 'types': ['counterspy']}, 'reinforce': R('심판관', 1)},
    'saintspring': {'icon': 'spring', 'owner': {'recover': 1}, 'guild': {'injuryChance': -50, 'scope': 'region'}},
    'archive': {'icon': 'tower', 'owner': {'counterIntel': 5}, 'guild': {'historyUnlock': 1}},
    'embercradle': {'icon': 'seal', 'owner': {'seal': 'dragonpact'}, 'guild': {'feather': 'aurel'}, 'calamityHeld': {'lair': 'beasts'}},
    'wyvernnests': {'icon': 'nest', 'owner': {'warUnits': 1}, 'reinforce': R('와이번 기수', 1), 'calamityHeld': {'everyBattle': R('와이번', 1), 'only': 'beasts'}},
    'giantbarrow': {'icon': 'ruin', 'owner': {'strength': 3}, 'guild': {'unlock': '거인혈 대장 우르그 이야기'}, 'reinforce': R('거인혈 전사', 1)},
    'burningkeep': {'icon': 'fort', 'owner': {'regionDefense': 0.7, 'region': 'spine'}, 'reinforce': R('오크 투사', 2)},
    'mootstone': {'icon': 'castle', 'owner': {'capital': 'clans', 'strength': 2}, 'guild': {'xp': 20}, 'reinforce': R('부족 전사단', 2)},
    'cursemarket': {'icon': 'market', 'owner': {'income': 1}, 'guild': {'shop': '저주 장비', 'evilContact': True}},
    'chainmarket': {'icon': 'market', 'owner': {'income': 3}, 'guild': {'unlock': '해방 의뢰', 'freedRecruits': ['clans', 'khan']}},
    'councilhall': {'icon': 'castle', 'owner': {'capital': 'cities', 'strength': 2}, 'guild': {'shop': -15}, 'reinforce': R('도시 경비대 석궁', 2)},
    'shipyard': {'icon': 'harbor', 'owner': {'seaReach': 1}, 'guild': {'travel': -1, 'scope': 'isles'}},
    'bellkeeper': {'icon': 'tower', 'owner': {'sealSupport': 'drownedbell', 'lostOmen': True}, 'reinforce': R('종지기', 1)},
    'bellreef': {'icon': 'seal', 'owner': {'seal': 'drownedbell'}, 'guild': {'feather': 'mariel'}, 'calamityHeld': {'lair': 'deep'}},
    'smugglers': {'icon': 'harbor', 'owner': {'income': 1}, 'guild': {'lootSale': 15, 'evilContact': True}},
    'arena': {'icon': 'fort', 'owner': {'strength': 2}, 'guild': {'recruit': 'warrior'}, 'reinforce': R('투기장 검투사', 1)},
    'khantent': {'icon': 'castle', 'owner': {'capital': 'khan', 'reach': 2}, 'guild': {'travel': -1, 'scope': 'region'}, 'reinforce': R('칸의 기마궁수', 2)},
    'sandtemple': {'icon': 'seal', 'owner': {'seal': 'sandtemple'}, 'guild': {'feather': 'hastar'}, 'calamityHeld': {'scourge': 'scourge_sand'}},
    'redsailharbor': {'icon': 'harbor', 'owner': {'capital': 'corsairs', 'seaReach': 1}, 'guild': {'reward': 15, 'types': ['raid']}, 'reinforce': R('붉은 돛 선원', 2)},
    'treasureisle': {'icon': 'cave', 'owner': {'income': 1}, 'guild': {'unlock': '보물 탐사 의뢰'}},
}
LANDMARK_TEXT_CHANGES = {
    # M7 bot tuning 2026-12-02 (migration.md §7 M7): landmark strength/income roughly halved against the 1.75 per-province weight
    'pactflame': {'owner': '왕국 국력 +2, 왕도 함락 저항'},
    'runemine': {'owner': '국력 +2 (수입)'},
    'giantbarrow': {'owner': '부족 국력 +3'},
    'arena': {'owner': '자유 도시 국력 +2'},
    'towerruin': {'owner': '교단: 심문 기록 보관 (첩보 방어 +)'},
    'forestshrine': {'owner': '엘프 장악도 회복 +1/일'},
    'saintspring': {'owner': '장악도 회복 +1/일'},
    'archive': {'owner': '첩보 방어 +'},
    'cursemarket': {'owner': '수입 +'},
    'smugglers': {'owner': '수입 +'},
    'treasureisle': {'owner': '수입 +'},
    'witchthorn': {'owner': '모르가나 보스 둥지', 'guild': '마녀 보스 의뢰'},
}

# ── graft 9: prophecy ──
OLD_PROPHECY_TAIL = '닫힌 문이 다시 울리리라.'
NEW_PROPHECY_TAIL = '그가 빛을 지키면 날개는 깃털로 남고, 그가 어둠을 택하면 날개가 다시 내려와 그를 심판하리라.'
PROPHECY = {
    'source': '「새벽의 서」(교단 금서) 마지막 구절 = 루치아의 예언',
    'text': '어둠이 오기 전, 빛을 든 자가 용병과 함께 서리라. ' + NEW_PROPHECY_TAIL,
    'meaning': '선한 길에서는 천사가 깃털(간접 보상)로만 남고, 악의 길에서는 날개가 내려와 세력으로 싸운다 — 주인 답 44의 세계 안 이유.',
    'contentChange': 'content.js 루치아 intro 첫 줄 뒤에 둘째 문장을 더한다 (대사 1줄).',
}
ERA_TRUTH_ADD = [
    ('omens', {'text': '「새벽의 서」는 교단이 금서로 묶은 책이다. 마지막 장은 길드를 두고 쓴 것처럼 읽힌다: 「그가 빛을 지키면 날개는 깃털로 남고…」', 'unlock': 'landmark:archive'}),
    ('tower', {'text': '교단은 「동진 협약」의 대가로 불탄 마탑 터를 「정화」 명목으로 접수했다.', 'unlock': 'story:astel:1'}),   # Q49: 교단 카드의 공개 문장에서 옮긴 인과 (SPOILERS.md 9·13)
    ('omens', {'text': '「동진 협약」(AR 1001)의 속셈: 왕관은 들판 너머의 산을, 교단은 불탄 마탑 터에 남은 비밀(성광의 봉인이 왜 약해지는가)을 원했다.', 'unlock': 'story:astel:1'}),
]
ERA_PUBLIC_APPEND = {
    'omens': 'AR 1001년 「동진 협약」으로 왕국 동방 원정대가 성광령 남쪽 들판에 주둔하며 붉은 모래 황야를 마주 보고 있다.',
}
ANGEL_GOOD_PATH = {
    'feathers': '깃털 7개 (봉인지 7곳, 별의 서고 제외). 그 봉인지에서 「봉인 강화」 의뢰를 깨면 그 날개의 깃털을 얻는다. 수호 세력 우호도 45 이상일 때만 뜬다.',
    'unitUnlock': '깃털 3개: 천사 병종 「날개 받은 자」 해금 — 주인 답 44의 「병종 해금」 보상이다. 세력 전직 6개(답 24·25)와 별개 줄이며, 세력 전직 표에 넣지 않는다.',
    'unitGift': '깃털 5개: 재앙 결전에 천사 원군 「날개의 그림자」 1기 (별도 그림, 답 48). 선한 길에서 천사는 세력으로 싸우지 않는다 (답 44).',
}

# ── fix B: lesser seals break only by keeper collapse (answer 18) ──
SEAL_PATCH = {
    'dragonpact': {'release': 'A', 'breaks': '왕국 또는 부족 연합이 멸망하거나 몰림 (자물쇠 둘: 맹약의 불 · 산의 문).'},
    'holylight': {'release': 'A'},
    'frosttomb': {'release': 'A'},
    'root': {'release': 'B', 'fallbackUntilRelease': 'beasts'},
    'drownedbell': {'release': 'B', 'fallbackUntilRelease': 'dead'},   # review fix: not demons — a rise at the reef would break answer 5 (demons only from the Fog Swamp)
    'sandtemple': {'release': 'A', 'breaks': '바람초원 칸국이 멸망하거나 몰릴 때만 (답 18). 신전 영지를 빼앗겨도, 파괴 공작이나 타이 브레이커로도 깨지지 않는다.'},
    'icethrone': {'release': 'A', 'breaks': '서리 야를 연맹이 멸망하거나 몰릴 때만 (답 18). 옥좌 영지를 빼앗겨도, 파괴 공작이나 타이 브레이커로도 깨지지 않는다.'},
    'starvault': {'release': 'A', 'guardianNote': '지키는 세력 없음 (마탑 소실). 에우리아 이야기를 끝내면 길드가 「지키는 이」가 된다.',
                  'breaks': '지키는 세력이 없어 「몰림」으로는 깨지지 않는다. 악의 길에서 플레이어가 직접 고른 파괴 공작으로만 깨진다. 에우리아 이야기를 끝내면 그마저 막힌다.'},
}

FACTION_PATCH = {
    'crown': {'desc': '대륙의 패권국. 왕궁의 「맹약의 불」로 용의 맹약을 지켜 왔다고 자부하며, 대륙 전체를 한 왕관 아래 두려 한다. 부족이 산을 쥔 것을 「야만인의 무단 점거」라 부른다. AR 1001년 「동진 협약」에 따라 성광령 남쪽(묘지 언덕·빛의 들판)에 원정대를 주둔시켰다.',
              'doctrine': {'targets': {'north': 2.5, 'clans': 1.2}}},
    'church': {'desc': '대륙의 또 다른 패권. 빛의 날개 루미엘의 깃털로 마계의 문을 막아 왔다. 자비를 설교하지만 이종족과 이단에게는 성전을 선포한다. 대성당 꼭대기의 빈 종탑을 「천공 첨탑」이라 부른다. 불탄 마탑 터를 「정화」 명목으로 접수했다.'},
    'jarls': {'doctrine': {'targets': {'elves': 0.6}, 'drift': {'north': 1, 'crown': -1}},
              'calamityRole': '야를 연맹이 멸망하거나 몰리면 얼음 옥좌의 봉인이 깨져 거인왕 고르무드가 일어난다 (재해, 엔딩 아님).'},
    'khan': {'calamityRole': '칸국이 멸망하거나 몰리면 모래 신전의 봉인이 깨져 천 개의 침 여왕이 깬다 (재해, 엔딩 아님).'},
    'locals': {'desc': '주인 없는 땅: 마녀의 가시덤불, 별의 서고, 밀렵꾼 숲.'},
    'cult_blackoath': {'contracts': ['성유물 오염 (파괴 공작)', '순례자 매수 (사절)', '리치 정수 납품 (마물 소재 연구 지원)', '심문 기록 빼돌리기 (첩보 — 심문관을 따돌린다)']},
    'cult_choir': {'contracts': ['등대 불 끄기 (파괴 공작)', '종지기 꾀어내기 (종지기를 등대에서 데려온다)', '바다뱀 비늘 납품 (마물 소재 연구 지원)']},
    'demons': {'monsters': ['마족 전사', '지옥견', '임프', '마계 기사', '리치의 망령', '늪 슬라임'], 'release': 'A',
               'status': '기존 (둥지를 안개 늪 하나로; 언데드는 망자 군단으로 — 주인 답 5)'},
    'beasts': {'release': 'A'}, 'dead': {'release': 'A'}, 'blight': {'release': 'B'}, 'deep': {'release': 'B'},
}
RELATION_CHANGES = {}

def RULES(N, HALF):
    return {
        'provinceCount': N,
        'newGameOnly': '새 지도·세력·봉인은 새 게임에서만 (답 8). 옛 저장은 13영지 그대로 돈다.',
        'conquest': {'at': HALF, 'text': f'한 세력이 영지 {HALF}/{N}곳 이상 (답 20). 재앙이 깨어나 있는 동안은 판정하지 않는다 (세력들이 서로 싸우지 않으므로).'},
        'darkness': {'at': HALF, 'alt': 33, 'text': f'재앙이 영지 {HALF}곳 이상이면 어둠 엔딩. 33(35%)안은 봇 결과를 보고 주인이 고른다.'},
        'strength': {'perProvince': round(156 / N, 2), 'formula': '국력 = 기본×0.5 + 영지×(156/N) + mod + 랜드마크 strength. 몰림 상태면 결사 항전 ×1.2.'},
        'travel': {'formula': 'max(1, rand(1,2) + floor(hops/3) - 지부 - 길 랜드마크)', 'max': '최대 거리 8 → 3~4일 (지금과 같은 체감, graft 2)'},
        'cornered': {'text': '「몰림」 = 멸망, 또는 시작 영지의 25% 이하(최소 2)로 5일 연속, 또는 수도를 잃은 채 시작 영지의 50% 이하 (graft 3).',
                     'quarterShare': 0.25, 'quarterMin': 2, 'quarterDays': 5, 'capitalLostShare': 0.5},
        'omen': {'text': '수도를 잃었거나 시작 영지의 40% 이하이면 그 봉인의 전조 (s.omen 자리).', 'share': 0.4},
        'calamity': {
            'trigger': '큰 봉인 수호 세력이 몰리면 그 봉인이 깨지고 그 재앙이 깨어난다 (답 18). 시간 시계 없음. CALAMITY_TRIGGER 폐기.',
            'onePerGame': True,
            'riseTakes': '봉인지 + 이웃 2곳 (수도 제외), 장악도 80. 모든 세력이 전쟁을 멈추고 재앙과 전쟁 (지금의 대동맹).',
            'resonance': '봉인 공명 (graft 4): 재앙이 깨어난 뒤 다른 수호 세력이 몰리면 새 재앙 대신 지금 재앙 국력 +15% (몰림마다, 작은 봉인 포함). 대두 보고에 천공 첨탑 종 한 줄.',
            'sameDay': '같은 날 둘이 몰리면 국력이 더 약한 쪽 봉인이 깨진다.',
            'lesser': '작은 봉인 3개는 「재해」: 보스 + 봉인지와 이웃 1~2곳. 엔딩 아님. 동시에 하나. 보스를 쓰러뜨리면 다시 봉인되고 영지는 원래 주인(없으면 가장 가까운 세력)에게. 큰 재앙이 깨어난 뒤에는 재해 대신 봉인 공명.',
            'regional': '재앙도 지역 이점을 받는다 (답 31): 재앙이 쥔 랜드마크는 주인 효과(국력·방어·세계 전투 병력)를 그대로 받고, 원군 자리는 재앙의 괴물로 바뀐다. 특수 효과는 landmark.calamityHeld.',
        },
        'rollout': {'A': ['beasts', 'demons', 'dead'], 'B': ['blight', 'deep'],
                    'text': '마물 → 마왕 → 망자 먼저 (망자가 서리 협곡 불일치를 해소). 뒤틀린 숲·심연은 나중. 출시 전에 그 봉인이 깨지면 임시로 fallbackUntilRelease 재앙(뿌리→마물, 잠긴 종→망자: 익사자)이 깬다. 마족은 안개 늪에서만 나오므로 마왕군은 어느 봉인의 대체로도 쓰지 않는다 (답 5). 그림이 오기 전에는 대두 사건을 글로만 띄운다 (graft 7).'},
        'warCap': {'total': 5, 'perFaction': 2, 'text': '전쟁 상한 전체 3 → 5, 세력당 2. 타이 브레이커 세력과 전면전은 상한 무시.'},
        'tiers': '영지 등급 = min(5, floor(hops×0.62)); 봉인지 최소 4 (예외: 옛 키 가라앉은 수도원 2·세계수 그루터기 3, 별의 서고 3); 옛 13개 키는 옛 등급; 옮긴 이야기의 새 등급 ≤ 옛 등급 (graft 1).',
        'regionInfluence': '지역은 번영도 대신 영향력(지배도)을 쓴다 (답 14): 세력별 = 그 지역 영지 장악도 합 ÷ 지역 영지 수. 지역 패널에 1위 세력과 막대 하나.',
        'landmarks': '원군(reinforce)은 그 랜드마크 주인 세력의 의뢰를 같은 지역에서 할 때 길드 전투에 함께 나온다 (답 30). 길드 혜택(guild)은 주인 세력 우호도 45 이상일 때. 효과 필드: strength / defense / regionDefense / recover / income / warUnits / seaReach / travel / recruitLevel / heal 등 (graft 5).',
        'passes': '능선 8곳을 끊어 용의 등뼈는 바깥 땅에서 종루 고개·눈보라 해안길로만, 부족 땅 안쪽(붉은 모래 황야)에서는 산의 문과 전갈 골짜기 쪽 길로 드나든다. 서리 변경은 서리 고개·겨울문·뿔나팔 길·눈보라 해안길과 서쪽 숲길(고대 숲), 수도원 서고 해안(성광령)으로 드나든다 (graft 10). 봇으로 수호 세력이 너무 안 몰리는지 확인.',
        'mapUi': '기본 보기: 세력 색 + 수도 별 + 봉인·랜드마크 아이콘 + 지역 이름. 영지 이름은 확대(2배)·선택·마우스 올림 때만. 지역 드롭다운은 지역별 묶음. 섬처럼 작은 영지는 클릭 반경 최소 14px.',
    }

# ── fix A: tie-breaker = owner's detailed spec (commit 9e20368) ──
TIEBREAKER = {
    'name': '봉인의 속삭임',
    'idea': '아무도 무너지지 않아 판이 굳으면, 갇힌 공포가 봉인을 지키는 세력 하나에게 속삭여 힘을 준다. 그 세력은 대륙을 삼키거나, 무리하다 무너져 자기 봉인을 깬다 — 어느 쪽이든 판이 움직인다.',
    'when': '100일까지 큰 재앙이 깨어나지 않았으면, 100~130일 사이 하루를 골라 발동 (주인: 「일정 턴수까지 멸망이 없을 경우」, 중·후반; 2026-12-02 「넓힘」 — 작은 세력·작은 봉인 수호 세력(야를 연맹·칸국)의 몰림·멸망과 작은 재해는 막지 않는다). 그 날 전에 큰 재앙이 깨어나면 취소.',
    'once': '한 판에 한 번. 다시 터질 필요가 없게 극단적으로.',
    'who': '살아 있는 큰 세력 중 큰 봉인 수호 세력 하나를 무작위로 (작은 세력 제외 — 그 세력이 무너지면 반드시 큰 봉인이 깨지도록). 장소 = 그 세력 땅 (무작위).',
    'effect': [
        '국력 ×2 (mod = 기본 국력만큼, 줄지 않음). 결판이 날 때까지 유지.',
        '관계 -20 이하인 이웃 모두에 즉시 선전포고 (전쟁 상한 무시). 이 세력의 전쟁은 강화하지 않는다.',
        '겁먹은 이웃들은 서로 관계 +20, 이 세력에 대해 「공포 연합」 (전쟁 중인 이웃끼리 국력 +10%).',
        '그 세력 소속 영웅 3명: 우두머리 1명 (봉인마다 정해진 이름) + 부관 2명 (영입되지 않은 대장 중에서). 그 세력을 상대로 한 전쟁 의뢰와 결전에서는 상대편을 이끌고, 그 세력이 낸 전쟁 의뢰와 결전에서는 길드 편에서 함께 싸운다.',
        '안전장치: 90일 안에 결판이 안 나면 30일마다 국력 +25% 더. 180일이 지나도 결판이 없으면 속삭임이 그 세력을 삼켜 그 세력의 큰 봉인이 깨진다 (큰 재앙이 깨어 있으면 그 재앙이 사라진 뒤 — 「무리하다 무너져 자기 봉인을 깬다」).',
    ],
    'resolves': [
        '살아남아 영지 45곳 → 제패 판정 (길드와 적대면 전면전).',
        '그 세력이 몰리거나 멸망 → 자기 큰 봉인이 깨져 재앙 (용의 맹약은 다른 수호 세력 쪽에서 깨져도).',
        '그 세력과 실제로 싸운 수호 세력이 그 전쟁으로 몰림 → 그 봉인이 깨져 재앙.',
        '결판 아님 (주인 결정 2026-12-02 5 「결판 아닌 걸로」): 상관없는 곳의 봉인 붕괴 — 이미 돌던 반란이 수도를 쥔 몰림, 그 세력이 싸우지 않은 수호 세력의 몰림. 사건은 열린 채 남고, 그 재앙과 싸우는 대동맹 동안 그 세력은 새 전쟁을 열지 않는다 (강화·영웅은 그대로). 그 재앙의 토벌로 구원 엔딩이 나면 결판 없이 게임과 함께 끝난다. 그 세력이 멸망했는데 봉인이 깨질 수 없었으면(다른 재앙이 이미 깨어 있음) 사건을 이어 갈 세력이 없어 끝난다 — 단 반란으로 미뤄 둔 그 세력의 큰 봉인이 걸려 있으면 그 봉인이 깨지는 날(지금 재앙의 토벌 직후)까지 열어 두고 그 붕괴를 결판으로 센다.',
        '그 전쟁으로 몰렸다 = 그 세력이 몰린 수호 세력을 멸망시켰거나, 그 수도를 쥐었거나, 그 시작 영지를 가장 많이 쥐었다 (싸운 적만 있고 다른 세력이 몰아넣었으면 결판이 아니다).',
    ],
    'hero': '그 세력 소속 영웅 (주인 결정 2026-12-02 6 — 「적대」 영웅이 아니다): 지역 보스급 (길드 등급 최고 레벨 +2~3). 공포 연합 세력이 「영웅 토벌」 의뢰를 낸다.',
    'paths': [
        '적대 — 공포 연합의 「영웅 토벌」, 영웅이 지휘하는 그 세력 상대 전쟁·결전 의뢰. 영웅을 이기면 처치·포로·영입 (우두머리는 처치·포로), 그 세력 평판 -65 이하와 「배신자 길드」 (영웅마다 한 번).',
        '편승 — 그 세력이 낸 전쟁·결전 의뢰. 영웅이 아군 지원 부대를 이끌고 길드 편에서 싸운다 (요구 전투력 ×allyReq). 그 세력 평판은 보통 의뢰처럼 오르고, 상대(공포 연합) 평판은 보통 전쟁 의뢰처럼 내린다. 토벌 보상·배신자 낙인·평판 -65 는 없다.',
        '방관 — 아무것도 하지 않는다. 저절로 일어나는 일은 없다.',
    ],
    'rewards': '영웅을 이기면 갈래를 고른다: ① 처치 — 영웅의 유일 장비 + 금화, ② 포로 — 몸값 금화 + 공포 연합 우호도 +15, ③ 영입 — 「속삭임 끊기」 이야기 의뢰 1개를 깨면 대장으로 합류 (대장 영입 흐름 재사용). 우두머리는 ③ 불가.',
    'cost': '적대 길로 영웅을 이기면 갈래와 상관없이 그 세력 우호도가 -60 아래로 떨어지고 「배신자 길드」 표시가 붙는다 (게임 끝까지 -30 위로 못 오름). 그 세력이 45곳을 쥐면 엔딩이 아니라 전면전이 확정이다.',
    'heroes': {
        'dragonpact': '잿불의 기사 브란트 (이그니스의 속삭임, 화염 창)',
        'holylight': '검은 서약의 성기사 오르텐 (베르녹스의 속삭임, 저주 철퇴)',
        'frosttomb': '서리 망령 기사 에이리크 (할바르의 속삭임, 얼음 대검)',
        'root': '시든 궁수 리샤엘 (모르그라스의 속삭임, 가시 활)',
        'drownedbell': '익사한 제독 볼크 (탈라쿤의 속삭임, 닻 사슬)',
    },
    'dragonpactNote': '용의 맹약은 수호 세력이 둘 (왕국·부족). 강화되는 쪽이 고른 세력이고, 다른 쪽이 몰려도 같은 봉인이 깨진다.',
}

# ── M6 (2026-12-02): 타이 브레이커 수치·영웅·소식 글 (게임이 읽는 값, tools/world/export_v2.py → WORLD.tiebreaker) ──
TB_RULES = {
    'window': [100, 130],
    'power': 1,
    'warAt': -20,
    'fearRelations': 20,
    'fearStrength': 0.1,
    'fearDrift': 0,
    'failsafe': {'after': 90, 'every': 30, 'step': 0.25},
    'collapse': {'after': 180},
    'lieutenants': 2,
    'ltFrom': ['locked', 'challenge', 'lost'],
    'heroLevel': {'leader': 3, 'lieutenant': 2},
    'heroReq': 1.3,
    'heroPay': 2.5,
    'leadReq': 1.15,
    'leadEvery': 3,
    'allyReq': 0.9,
    'traitorStanding': -65,
    'traitorCap': -30,
    'rewards': {'killGold': 60, 'ransomGold': 140, 'ransomStanding': 15},
    'text': '수치 (M6, js/faction.js 「세계 2 타이 브레이커」): window 발동일 범위 (100일에 세계 난수 한 번으로 고른다), power 국력 배율 가산 (1 = ×2, 줄지 않음), warAt 즉시 선전포고 문턱 (전쟁 상한 무시, 강화 없음), fearRelations 겁먹은 이웃끼리 관계, fearStrength 그 세력과 전쟁 중인 공포 연합의 국력 가산, fearDrift 매주 그 세력과 이웃의 관계 변화 (문턱 아래가 되면 바로 전쟁. 0 = 끔: 봇 96판에서 끄고도 발동한 판이 모두 결판나 설계 값 그대로 둔다), failsafe 발동 after 일 뒤 every 일마다 국력 +step, collapse 발동 after 일 뒤에도 결판이 없으면 (큰 재앙이 깨어 있지 않고 그 봉인이 깨질 수 있는 첫날) 속삭임이 그 세력을 삼켜 그 세력의 큰 봉인이 깨진다 (결판 \'seal\' — 발동이 늦어도 130+180 = 310일, 모든 발동이 365일 전에 결판나게 하는 마지막 장치. 2026-12-02 검증: 이것 없이 봇 seed 1001·5001 에서 ×3.5 로도 365일까지 미결인 판이 있었다), heroLevel 영웅 의뢰 ★ = 길드 등급 기준 ★(등급+2) + 이 값, heroReq·heroPay 「영웅 토벌」 요구 전투력·보수 배율, leadReq·leadEvery 영웅이 지휘하는 그 세력 상대 결전·전쟁 의뢰 (의뢰 번호가 leadEvery 의 배수인 전쟁 의뢰, 결전은 모두), allyReq 편승 의뢰 (그 세력이 낸 전쟁·결전 의뢰 — 같은 번호 규칙으로 영웅이 아군 지원 부대를 이끈다) 요구 전투력 배율, traitorStanding 영웅을 이기면 그 세력 평판이 이 값 이하로, traitorCap 「배신자 길드」 평판 상한, rewards 갈래 보상 (금화 = 값 × 영웅 의뢰 ★).',
}
TB_HEROKIT = {
    'dragonpact': {'name': '잿불의 기사 브란트', 'gear': {'base': 'sword', 'name': '브란트의 화염 창', 'bonus': {'str': 14, 'dex': 6, 'hp': 6}}},
    'holylight': {'name': '검은 서약의 성기사 오르텐', 'gear': {'base': 'mace', 'name': '오르텐의 저주 철퇴', 'bonus': {'str': 11, 'int': 11}}},
    'frosttomb': {'name': '서리 망령 기사 에이리크', 'gear': {'base': 'sword', 'name': '에이리크의 얼음 대검', 'bonus': {'str': 16, 'hp': 10}}},
    'root': {'name': '시든 궁수 리샤엘', 'gear': {'base': 'bow', 'name': '리샤엘의 가시 활', 'bonus': {'dex': 16, 'str': 6}}},
    'drownedbell': {'name': '익사한 제독 볼크', 'gear': {'base': 'mace', 'name': '볼크의 닻 사슬', 'bonus': {'str': 15, 'hp': 12}}},
}
TB_NEWS = {
    'fire': {'title': '봉인의 속삭임',
             'text': '{f}의 진영에서 밤마다 낯선 속삭임이 들린다고 합니다. {f:은/는} 군세를 두 배로 불렸고, {hero:이/가} 선봉에 섰습니다.',
             'declare': '선전포고 대상: {foes} — 이 전쟁은 강화로 끝나지 않습니다.',
             'guild': '길드가 할 일: 공포 연합의 「영웅 토벌」로 {f}의 영웅에게 맞서거나 (영웅을 꺾으면 {f:은/는} 길드를 배신자로 여깁니다), {f}의 의뢰를 받아 그 영웅과 함께 싸우거나, 지켜볼 수 있습니다.',
             'foot': '결판: {f:이/가} 영지 {at}곳을 쥐거나, 무너져 {seal:이/가} 깨지거나, {f}에 맞서던 수호 세력이 그 전쟁으로 무너져 봉인이 깨질 때. 상관없는 곳에서 봉인이 깨져도 속삭임은 그치지 않습니다.'},
    'collapse': {'title': '속삭임이 삼키다',
                 'text': '불어날 대로 불어난 속삭임이 끝내 {f}의 진영을 삼켰습니다. 그 밤 {seal:이/가} 안쪽에서부터 무너져 내렸습니다.'},
    'surge': {'title': '속삭임이 커진다',
              'text': '결판이 나지 않자 {f}의 군세가 다시 불어났습니다. 그 진영의 속삭임이 더 커졌다는 소문입니다.'},
    'hold': {'title': '속삭임은 그치지 않는다',
             'text': '{seal:이/가} 깨졌지만 {f}의 진영에서는 여전히 속삭임이 들립니다. 모두가 재앙과 싸우는 동안 {f:은/는} 새 전쟁을 열지 않지만, 불어난 군세는 그대로입니다.'},
    'traitor': {'title': '배신자 길드',
                'text': '{hero:을/를} 꺾은 일로 {f:은/는} {guild:을/를} 배신자로 낙인찍었습니다. {f}의 문은 다시는 예전처럼 열리지 않을 것입니다.',
                'foot': '{f} 현재 평판 {standing} · 이후 평판 상한 {cap} (게임이 끝날 때까지)'},   # L16: {standing} 은 깎인 폭이 아니라 바뀐 뒤의 평판
    'end': {'title': '속삭임이 그치다',
            'conquest': '{f:이/가} 대륙의 절반에 손을 뻗자 밤마다 들리던 속삭임이 그쳤습니다.',
            'seal': '{seal:이/가} 깨지던 밤, {f}의 진영에서 들리던 속삭임이 그쳤습니다. 그 목소리가 기다리던 것이 무엇이었는지 이제 모두가 압니다.',
            'other': '{seal:이/가} 깨지자 {f}의 기세도 꺾였습니다. 그 진영의 속삭임이 그쳤습니다.',
            'fallen': '{f:이/가} 무너지자 그 진영의 속삭임도 그쳤습니다.',
            'heroes': '{heroes:은/는} 자취를 감추었습니다.'},
    'recruit': {'title': '속삭임 끊기',
                'before': '{name}의 눈빛은 아직 흐립니다. 귀에 들어앉은 속삭임을 끊으려면 처음 그 목소리를 들은 자리를 찾아가야 합니다.',
                'after': '…이제야 귓속이 조용하다. 빚을 졌다. 이 빚은 반드시 갚는다.'},
}
TIEBREAKER['rules'] = TB_RULES
TIEBREAKER['heroKit'] = TB_HEROKIT
TIEBREAKER['news'] = TB_NEWS

EVIL_PATH = {
    'corruption': '타락 0~100. 오르는 일: 추종 세력 의뢰 +4~8, 봉인 파괴 공작 +10, 마물 소재를 추종 세력에 납품 +2, 이야기의 어두운 선택 +5, 고용주 배신 +6. 내리는 일(서약 전): 봉인 강화 의뢰 -3, 주마다 -1.',
    'steps': [
        '30: 추종 세력과 첫 접촉 (황야의 저주 시장, 밀수꾼 부두, 또는 모로·니클라·벨라도나를 통해). 그 세력 의뢰가 의뢰판에 뜬다.',
        '50: 「검은 꿈」 사건. 마지막 경고 — 서약 전까지는 아직 되돌릴 수 있다.',
        '70: 「검은 서약」 사건 (되돌릴 수 없음 — 답 42). 출시된 큰 재앙의 추종 세력 모두가 서약 자리에 나오고, 그중 하나를 골라 따를 재앙(깰 봉인)을 정한다 (답 43). 접촉은 그 세력 의뢰를 먼저 여는 것일 뿐 선택을 막지 않는다.',
    ],
    'afterOath': [
        '고른 봉인의 수호 세력은 즉시 적대. 다른 세력은 재앙이 깨어날 때까지 모른다 (고용 유지).',
        '목표: 수호 세력을 몰아 봉인을 깬다 — 추종 세력이 공성·파괴 공작 의뢰를 몰아준다.',
        '재앙이 깨어나면 길드는 재앙 편. 하늘의 문이 열리고 빛의 군세가 선다. 나머지 세력은 고용을 끊는다 (붉은 돛 일부·흑수는 상황에 따라 남음).',
        '서약 뒤 재앙 전에 어느 세력이 45곳을 쥐면 서약이 드러나 전면전 (엔딩 아님).',
        '승리: 빛의 군세 맹주 수도 점거 (답 46). 패배: 재앙의 우두머리가 둥지에서 쓰러짐.',
    ],
    'tone': '추종 세력 의뢰의 말투 한계 (graft 8): 마을 습격·학살 없음, 암살 없음, 납치는 「데려온다」로. 방해·운반·소재 연구 지원 위주. 사망 판정 없는 평범한 의뢰 규칙 그대로.',
    'darkPromotions': '서약한 추종 세력이 어둠 전직 1개를 연다 (재앙마다 1개, 6단계 일). 예: 잿불 사도(마법사), 검은 성기사(전사), 사령술사(성직자), 시든 사냥꾼(궁수), 심연 가수(도적). 세력 전직 6개와 별개 줄.',
}

# ── graft 6: endings table (cause x path), keeps 「빛의 귀환」 ──
ENDINGS = [
    {'key': 'salvation', 'cause': '재앙 격파', 'good': '구원 엔딩. 가장 큰 세력 × 길드 우호로 갈래 (왕국의 통일, 교단의 시대, 금화의 시대, 겨울 맹약, 숲의 시대, 산의 맹세 등).', 'evil': '「빛의 귀환」 (패배): 서약한 재앙이 쓰러짐.'},
    {'key': 'darkness', 'cause': '재앙이 영지 절반 이상', 'good': '「어둠」 (패배).', 'evil': '계속 — 악의 길 승리 조건은 빛의 군세 맹주 수도.'},
    {'key': 'conquest', 'cause': '한 세력이 영지 절반 이상 (재앙 없음)', 'good': '그 세력과 길드가 적대가 아니면 「제패」 엔딩 (세력별 갈래). 적대면 「전면전」 사건.', 'evil': '서약 전: 선한 길과 같음. 서약 뒤: 서약이 드러나 「전면전」.'},
    {'key': 'liberation', 'cause': '전면전에서 패권 세력의 수도 점거', 'good': '「해방」 엔딩.', 'evil': '패권 세력이 수호 세력이면 봉인이 깨져 계속, 아니면 「해방」과 같은 엔딩의 어두운 갈래.'},
    {'key': 'hegemony', 'cause': '전면전에서 패권 세력이 영지 60% 또는 길드 본거지 점거', 'good': '「패권의 시대」 (패배).', 'evil': '같음 (패배).'},
    {'key': 'evilVictory', 'cause': '빛의 군세 맹주 수도 점거', 'good': '—', 'evil': '「어둠의 승리」 (답 46).'},
    {'key': 'rankS', 'cause': '길드 S랭크', 'good': '기념 보고 (엔딩 아님, 답 22).', 'evil': '기념 보고.'},
    {'key': 'bankrupt', 'cause': '파산·용병 없음', 'good': '지금 그대로 (패배).', 'evil': '지금 그대로.'},
]

TOTAL_WAR = {
    'when': '어떤 세력이 영지 절반 이상을 쥐었고 그 세력과 길드가 적대일 때 (답 21).',
    'hostile': '적대 = 길드 우호도 -30 이하, 또는 「배신자 길드」 표시 (타이 브레이커 영웅을 이김), 또는 악의 길 서약 뒤.',
    'start': [
        '패권 세력이 길드에 선전포고: 그 세력 의뢰·대여 회수, 그 땅의 길드 지부 폐쇄.',
        '패권 세력이 아닌 살아 있는 세력은 모두 패권 세력과 전쟁에 들어가고 (상한 무시) 서로 관계 +30, 길드에 「반패권 연합」 의뢰를 낸다. 재앙 대동맹과 같은 틀.',
        '길드 본거지(왕도)가 패권 세력 땅이면 「망명」 사건: 본거지를 우호도가 가장 높은 세력 수도로 옮긴다 (이동 계산 출발점도).',
    ],
    'win': '길드 공략전으로 패권 세력 수도 점거 → 「해방」 엔딩.',
    'lose': '패권 세력이 영지 60% 또는 길드 본거지 점거 → 「패권의 시대」 (패배).',
    'calamity': '전면전 중에 다른 수호 세력이 몰려 재앙이 깨어나면 전면전은 멈추고 재앙 대동맹으로 넘어간다 (패권 세력도 합류, 적대 표시는 남음). 재앙 격파 뒤 엔딩 갈래는 적대가 반영된다.',
    'capitalNote': '패권 세력이 수호 세력이어도 수도 함락 즉시 엔딩이므로, 악의 길이 아니면 봉인 판정을 하지 않는다.',
}

ART = [
    {'what': '지도 바닥 그림', 'detail': '640×360 픽셀 지형 1장 (1536×864 또는 1280×720로 그려 줄임). 글자·국경 없음. 안내: map_preview.png 의 해안선·지역·능선. 부담이 크면 양피지 1장 (답 49). 가능하면 지금 (답 50).', 'cost': '높음'},
    {'what': '랜드마크 아이콘 12종', 'detail': '16~24px 한 장(#FF00FF). 42곳을 공용 12종으로: 성, 요새, 신전, 탑, 동굴, 둥지, 시장, 항구, 샘, 폐허, 봉인, 하늘의 문 (답 32).', 'cost': '중간'},
    {'what': '새 재앙 우두머리 초상 3', 'detail': '망자왕 할바르 (먼저), 썩은 뿌리 모르그라스, 가라앉은 왕 탈라쿤 — 출시 순서대로.', 'cost': '높음'},
    {'what': '새 재앙 대두 사건 그림 3', 'detail': 'event/rise_dead (먼저), rise_blight, rise_deep. 오기 전엔 글만.', 'cost': '높음'},
    {'what': '새 괴물 틀', 'detail': '코드 팔레트(ENEMIES tpl)로: 임프, 마계 기사, 서리 망령, 구울, 얼음 리치, 뒤틀린 나무정령, 포자 괴물, 독 덩굴, 익사자, 바다뱀, 심해 어인, 크라켄 촉수, 세이렌, 모래 벌레, 서리 거인, 별똥 정령.', 'cost': '낮음'},
    {'what': '재해 우두머리 3', 'detail': '사하르, 고르무드, 별의 그림자 — 먼저 코드 틀, 그림은 나중.', 'cost': '낮음'},
    {'what': '천사', 'detail': '천사 병사 1종 + 대천사 2 (루미엘, 아우렐) — 별도 그림 (답 48), 6단계.', 'cost': '높음 (나중)'},
    {'what': '역사 탭 삽화', 'detail': '선택: 대균열, 봉인의 해, 마탑 화재 3장.', 'cost': '선택'},
]

OWNER_DECISIONS = [
    {'key': 'colors', 'q': '북부를 진청(#1f3264)으로 하면서 왕국을 보라(#7a3b86, 왕실 자주)로 바꾼다. 둘 다 파랑이면 긴 국경에서 구분이 안 된다. (대안: 왕국 파랑 유지 + 훨씬 밝게)', 'default': '보라'},
    {'key': 'greatCalamities', 'q': '큰 봉인 5개 = 큰 세력 6개가 모두 수호 세력. 재앙 5종 중 새 3종(망자 군단·뒤틀린 숲·심연의 무리) 추가. 출시는 마물·마왕·망자 먼저, 둘은 나중.', 'default': '5종, 단계 출시'},
    {'key': 'undead', 'q': '마왕군의 언데드와 서리 협곡을 새 「망자 군단」으로 옮긴다 (답 5의 결과: 마족은 안개 늪에서만). 서리 협곡 이야기 대사 1줄 바뀜.', 'default': '옮김'},
    {'key': 'minors', 'q': '작은 세력 4개 추가 (서리 야를 연맹, 흑수 도마뱀 부족, 붉은 돛 형제단, 바람초원 칸국). 세력 전직 6개는 큰 세력에만, 작은 세력은 45/75 대여·특전만.', 'default': '추가'},
    {'key': 'lesserSeals', 'q': '작은 봉인 3개의 「재해」(엔딩 아님)를 둔다. 기본값은 답 18대로: 지키는 작은 세력이 몰려야만 깨짐. 예외 하나: 별의 서고는 지키는 세력이 없어 악의 길에서 플레이어가 고른 파괴 공작으로만 깨진다 — 답 18 밖의 예외라 확인 필요 (대안: 엘프가 몰리면 함께 깨짐, 또는 재해 없이 봉인지로만). 더 넓힐지?', 'default': '답 18 + 별의 서고 예외 (확인)'},
    {'key': 'tiebreaker', 'q': '타이 브레이커 해석: 100~130일, 한 번, 큰 봉인 수호 세력 하나 국력 ×2 + 적대 영웅 3, 영웅을 이기면 그 세력과는 전면전 확정. 결말은 「그 세력 제패 근접」 또는 「봉인 붕괴」 둘 중 하나.', 'default': '이대로'},
    {'key': 'totalWar', 'q': '전면전 규칙: 다른 세력 모두 반패권 연합, 승리 = 패권 세력 수도 점거(해방 엔딩), 패배 = 패권 세력 60% 또는 길드 본거지 점거.', 'default': '이대로'},
    {'key': 'darkness', 'q': '어둠 엔딩 기준: 절반(45, 제패와 같은 기준) 또는 33(35%). 봇 결과를 보고 고른다.', 'default': '45 (봇 뒤 확정)'},
    {'key': 'corridor', 'q': '왕국 「동진로」: 성광령 남쪽 묘지 언덕·빛의 들판을 왕국령으로 (왕국-부족 전선이 생김), 교단은 대가로 마탑 폐허. 지도 국경이 설정(왕국 동진)과 맞게 된다.', 'default': '이대로'},
]

REGION_PATCH = {
    'holylands': {'desc': '성광 대성당과 순례길, 심문 요새가 있는 교단의 땅. 남쪽 묘지 언덕과 빛의 들판에는 「동진 협약」으로 왕국 원정대가 주둔한다. 대성당 꼭대기 천공 첨탑은 위가 막힌 빈 종탑이다.'},
    'spine': {'desc': '불을 품은 화산 산맥. 잿불 요람에 고룡이 잠들어 있고, 부족 연합이 거인에게 물려받은 맹세로 산의 문을 지킨다. 밖에서는 종루 고개와 눈보라 해안길로만 오른다.'},
    'frostmarch': {'desc': '대륙 북쪽 끝의 설원과 피오르. 야를의 긴배와 북부의 겨울 파수가 나누어 지킨다. 서리 무덤과 얼음 옥좌, 두 봉인이 잠든 땅. 남쪽에서는 서리 고개·겨울문·뿔나팔 길로 오른다.'},
}


# ── review fixes (independent check, 2026-11-30): text-only corrections applied to every string in world_v2.json and the docs ──
TEXT_FIXES = [
    # 「일곱 깃털이 모두 떨어지는 날」 reads as a good-path return when the guild collects all 7 feathers (answer 44: angels fight as a
    # faction only on the evil path). Keep the single evil-path condition that the heaven gate and the prophecy use.
    ('일곱 깃털이 모두 떨어지는 날, 혹은 너희가 스스로 어둠을 고르는 날', '너희가 스스로 어둠을 고르는 날'),
    # the pact was sworn at AR -15, before Astra I took the crown in AR 1
    ('불의 날개 아우렐, 거인 족장들, 첫 인간 왕.', '불의 날개 아우렐, 거인 족장들, 그리고 훗날 첫 왕관을 쓰는 인간 족장 아스트라.'),
    ('첫 인간 왕은 용의 맹약을 맺은 세 당사자 중 하나였다.', '그보다 15년 앞서, 아직 족장이던 아스트라는 용의 맹약을 맺은 세 당사자 중 하나였다.'),
    # L19 (주인 승인 12-09): 1일차부터 보이는 명소 이름·세력 설명·대여품에서 해적왕 크림슨의 이름을 뺀다 (고정 구절만 — 대장 이야기·주석은 그대로).
    # 영지 설명·장소는 위 PROV_TEXT_CHANGES, 제패 엔딩 갈래(붉은 돛의 바다·초원의 깃발)는 world_v2.json 에서 바로 고쳤다
    ('크림슨의 보물섬', '붉은 돛의 보물섬'),
    ('남쪽 군도의 해적왕 크림슨을 따르는 형제단.', '남쪽 군도에서 붉은 돛을 올리는 해적 형제단.'),
    ('75: 크림슨의 보물 지도', '75: 붉은 돛의 금화 반지'),
]
def apply_text_fixes(x):
    if isinstance(x, str):
        for a, b in TEXT_FIXES:
            x = x.replace(a, b)
        return x
    if isinstance(x, list):
        return [apply_text_fixes(v) for v in x]
    if isinstance(x, dict):
        return {k: apply_text_fixes(v) for k, v in x.items()}
    return x
