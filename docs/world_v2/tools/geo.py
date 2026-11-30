# Erden v2 geography: province list (key, short, name, region, terrain, owner, x, y, flags)
# Coordinates on a 640x360 map. Land = continent polygon + islands.
W, H = 640, 360

CONTINENT = [
    (28, 44), (60, 20), (120, 12), (190, 8), (260, 9), (330, 5), (400, 10), (460, 7), (540, 9), (600, 16), (630, 38),
    (634, 90), (627, 150), (634, 205), (624, 255), (612, 300),
    (570, 312), (535, 300), (500, 308), (470, 296), (448, 302), (430, 318), (405, 322), (385, 306), (360, 302),
    (330, 306), (295, 314), (255, 306), (215, 316), (175, 322), (130, 320), (85, 312),
    (50, 296), (24, 262), (14, 222), (24, 182), (12, 140), (20, 96),
]
# islands: (cx, cy, rx, ry)
ISLANDS = [
    (300, 340, 26, 11),   # 붉은 돛 섬
    (362, 346, 20, 9),    # 보물섬
    (238, 342, 18, 8),    # 하피 바위섬
    (462, 334, 13, 8),    # 종탑 암초
    (560, 340, 22, 10),   # 난파선 군도
]

# key, short, name, region, terrain, owner, x, y, extra
P = [
    # ── A. 서리 변경 (Frost Marches) ──
    ('whitefang', '백랑', '백랑 피오르', 'frostmarch', 'frost', 'jarls', 92, 34, {}),
    ('skad', '스카드', '얼음항 스카드', 'frostmarch', 'frost', 'jarls', 150, 30, {'capital': 'jarls'}),
    ('snowwolf', '설랑', '설랑 평원', 'frostmarch', 'frost', 'jarls', 200, 50, {}),
    ('icethrone', '얼음 옥좌', '거인왕의 얼음 옥좌', 'frostmarch', 'frost', 'jarls', 250, 22, {'seal': 'icethrone'}),
    ('hornhill', '뿔나팔', '뿔나팔 고지', 'frostmarch', 'frost', 'jarls', 248, 64, {}),
    ('frost', '서리 협곡', '서리 협곡', 'frostmarch', 'frost', 'north', 302, 36, {'seal': 'frosttomb', 'old': 'frost'}),
    ('manaspring', '마력 샘', '고대 마력 샘', 'frostmarch', 'frost', 'north', 356, 24, {}),
    ('nfort', '겨울문', '겨울문 요새', 'frostmarch', 'frost', 'north', 330, 66, {}),
    ('blizzard', '눈보라곶', '눈보라 해안', 'frostmarch', 'frost', 'north', 408, 32, {}),
    # ── B. 발렌 공작령 (Northern Duchies) ──
    ('valen', '발렌', '발렌 공작령', 'duchies', 'plains', 'north', 300, 104, {'capital': 'north', 'old': 'valen'}),
    ('frostpass', '서리 고개', '서리 고개', 'duchies', 'frost', 'north', 288, 72, {}),
    ('ashhill', '잿빛 언덕', '잿빛 언덕 백작령', 'duchies', 'plains', 'north', 236, 98, {}),
    ('ironfield', '철갑 평원', '철갑 평원', 'duchies', 'plains', 'north', 352, 100, {}),
    ('wolfwood', '늑대 숲', '늑대 숲', 'duchies', 'forest', 'north', 196, 118, {}),
    ('hornford', '호른 나루', '호른 강 나루', 'duchies', 'plains', 'north', 254, 132, {}),
    ('greylake', '회색 호수', '회색 호수 백작령', 'duchies', 'plains', 'north', 382, 70, {}),
    # ── C. 고대 숲 (Elderwood) ──
    ('deepwood', '세계수', '세계수 그루터기', 'elderwood', 'forest', 'elves', 58, 78, {'seal': 'root', 'old': 'deepwood'}),
    ('spidervale', '거미 골짜기', '거미 골짜기', 'elderwood', 'forest', 'elves', 112, 64, {}),
    ('elftemple', '숲 사원', '고대 숲 사원', 'elderwood', 'forest', 'elves', 36, 122, {}),
    ('starvault', '별의 서고', '별의 서고', 'elderwood', 'forest', 'locals', 154, 76, {'seal': 'starvault'}),
    ('mossruin', '이끼 폐허', '이끼 낀 폐허', 'elderwood', 'forest', 'elves', 96, 108, {}),
    # ── D. 은빛 숲 (Silverwood) ──
    ('silverwood', '은빛 숲', '은빛 숲 왕궁', 'silverwood', 'forest', 'elves', 108, 160, {'capital': 'elves', 'old': 'silverwood'}),
    ('moonwell', '달빛 샘', '달빛 샘', 'silverwood', 'forest', 'elves', 60, 156, {}),
    ('elfruin', '엘프 유적', '엘프 유적', 'silverwood', 'forest', 'elves', 150, 126, {}),
    ('loggers', '벌목지', '벌목 야영지', 'silverwood', 'forest', 'crown', 170, 168, {}),
    ('sanctuary', '숲 성소', '숲의 성소', 'silverwood', 'forest', 'elves', 82, 200, {}),
    ('mistshore', '안개 해안', '안개 해안 숲', 'silverwood', 'coast', 'elves', 30, 190, {}),
    ('poacher', '밀렵꾼 숲', '밀렵꾼 숲', 'silverwood', 'forest', 'locals', 132, 198, {}),
    # ── E. 왕관령 (Crownlands) ──
    ('royal', '왕도', '왕도 크라운홀', 'crownlands', 'plains', 'crown', 284, 186, {'capital': 'crown', 'home': True, 'old': 'royal'}),
    ('wheat', '밀밭', '금빛 밀밭', 'crownlands', 'plains', 'crown', 236, 218, {'old': 'wheat'}),
    ('border', '국경령', '동부 국경령', 'crownlands', 'plains', 'crown', 372, 196, {'old': 'border'}),
    ('riverford', '강 나루', '아스트라 강 나루', 'crownlands', 'plains', 'crown', 246, 162, {}),
    ('windmill', '풍차 언덕', '풍차 언덕', 'crownlands', 'plains', 'crown', 206, 196, {}),
    ('kingsmine', '룬석 광산', '왕립 룬석 광산', 'crownlands', 'plains', 'crown', 334, 164, {}),
    ('kingswood', '사냥터', '왕의 사냥터', 'crownlands', 'forest', 'crown', 326, 222, {}),
    ('granary', '곡창', '남부 곡창', 'crownlands', 'plains', 'crown', 280, 246, {}),
    ('lakeside', '거울 호수', '거울 호수 마을', 'crownlands', 'plains', 'crown', 222, 262, {}),
    ('westmarch', '서부 변경', '서부 변경', 'crownlands', 'plains', 'crown', 178, 236, {}),
    ('watchhill', '감시탑', '감시탑 언덕', 'crownlands', 'plains', 'crown', 366, 240, {}),
    ('northroad', '북부 가도', '북부 가도', 'crownlands', 'plains', 'crown', 292, 142, {}),
    ('silverroad', '은화 가도', '은화 가도', 'crownlands', 'plains', 'crown', 320, 276, {}),
    # ── F. 안개 늪 (Fog Swamp) ──
    ('mist', '수도원', '가라앉은 수도원', 'fogswamp', 'swamp', 'church', 96, 262, {'seal': 'holylight', 'old': 'mist'}),
    ('towerruin', '마탑 폐허', '마탑 폐허', 'fogswamp', 'swamp', 'locals', 140, 232, {}),
    ('witchwood', '가시덤불', '마녀의 가시덤불', 'fogswamp', 'swamp', 'locals', 62, 228, {}),
    ('fogwood', '안개 숲', '안개 숲', 'fogswamp', 'swamp', 'marsh', 32, 262, {}),
    ('blackwater', '흑수', '흑수 둥지', 'fogswamp', 'swamp', 'marsh', 66, 296, {'capital': 'marsh'}),
    ('reedmouth', '갈대 하구', '갈대 하구', 'fogswamp', 'coast', 'marsh', 126, 300, {}),
    ('causeway', '둑길', '순례자의 둑길', 'fogswamp', 'swamp', 'church', 146, 268, {}),
    ('drownedvil', '물에 잠긴 마을', '물에 잠긴 마을', 'fogswamp', 'swamp', 'marsh', 182, 308, {}),
    # ── G. 성광령 (Holy Lands) ──
    ('sanctum', '대성당', '성광 대성당령', 'holylands', 'holy', 'church', 442, 104, {'capital': 'church', 'old': 'sanctum', 'gate': True}),
    ('archive', '수도원 서고', '수도원 서고', 'holylands', 'holy', 'church', 424, 64, {}),
    ('saintspring', '성녀의 샘', '성녀의 샘', 'holylands', 'holy', 'church', 480, 70, {}),
    ('pilgrimroad', '순례길', '순례자의 길', 'holylands', 'holy', 'church', 404, 140, {}),
    ('inquisition', '심문 요새', '심문 요새', 'holylands', 'holy', 'church', 466, 142, {}),
    ('graveyard', '묘지 언덕', '성당 묘지 언덕', 'holylands', 'holy', 'church', 414, 178, {}),
    ('lightfield', '빛의 들판', '빛의 들판', 'holylands', 'holy', 'church', 456, 182, {}),
    ('bellpass', '종루 고개', '종루 고개', 'holylands', 'mountain', 'church', 500, 112, {}),
    # ── H. 용의 등뼈 (Dragon's Spine) ──
    ('dragon', '잿불 요람', '잿불 요람', 'spine', 'mountain', 'clans', 566, 44, {'seal': 'dragonpact', 'old': 'dragon'}),
    ('lavacave', '용암 동굴', '용암 동굴', 'spine', 'mountain', 'clans', 462, 30, {}),
    ('wyverncliff', '와이번 절벽', '와이번 절벽', 'spine', 'mountain', 'clans', 516, 46, {}),
    ('burning', '불타는 성채', '불타는 성채', 'spine', 'mountain', 'clans', 536, 90, {}),
    ('orchold', '오크 산채', '오크 산채', 'spine', 'mountain', 'clans', 604, 78, {}),
    ('obsidian', '흑요석 광산', '흑요석 광산', 'spine', 'mountain', 'clans', 612, 28, {}),
    ('giantbarrow', '거인 무덤', '거인 무덤 골짜기', 'spine', 'mountain', 'clans', 574, 122, {}),
    # ── I. 붉은 모래 황야 (Red Sand) ──
    ('redsand', '붉은 모래', '부족 회합지', 'redsand', 'desert', 'clans', 556, 168, {'capital': 'clans', 'old': 'redsand'}),
    ('rockfort', '바위 요새', '바위 요새', 'redsand', 'desert', 'clans', 510, 150, {}),
    ('scorpion', '전갈 골짜기', '전갈 골짜기', 'redsand', 'desert', 'clans', 606, 150, {}),
    ('cursemarket', '저주 시장', '황야의 저주 시장', 'redsand', 'desert', 'clans', 500, 196, {}),
    ('saltflat', '소금 평원', '소금 평원', 'redsand', 'desert', 'clans', 604, 196, {}),
    ('chainmarket', '사슬 시장', '황야의 노예 시장', 'redsand', 'desert', 'cities', 548, 210, {}),
    ('redgorge', '붉은 협곡', '붉은 협곡', 'redsand', 'desert', 'clans', 470, 222, {}),
    # ── J. 세렌 해안 (Seren Coast) ──
    ('port', '세렌', '항구 도시 세렌', 'serencoast', 'coast', 'cities', 410, 284, {'capital': 'cities', 'old': 'port'}),
    ('smugglers', '밀수 부두', '밀수꾼 부두', 'serencoast', 'coast', 'cities', 368, 292, {}),
    ('shipyard', '조선소', '세렌 조선소', 'serencoast', 'coast', 'cities', 446, 286, {}),
    ('lighthouse', '등대곶', '등대곶', 'serencoast', 'coast', 'cities', 478, 278, {}),
    ('verna', '베르나', '운하 도시 베르나', 'serencoast', 'coast', 'cities', 400, 246, {}),
    ('vineyard', '포도원', '남부 포도원', 'serencoast', 'plains', 'cities', 438, 220, {}),
    ('bellreef', '종탑 암초', '종탑 암초', 'serencoast', 'coast', 'cities', 462, 334, {'seal': 'drownedbell', 'island': True}),
    # ── K. 오아시스 교역로 (Oasis Road) + 바람초원 ──
    ('oasis', '오아시스', '오아시스 도시', 'oasisroad', 'desert', 'cities', 528, 262, {'old': 'oasis'}),
    ('tradepost', '교역소', '사막 교역소', 'oasisroad', 'desert', 'cities', 494, 240, {}),
    ('khanate', '칸의 천막', '칸의 천막 도시', 'oasisroad', 'plains', 'khan', 596, 238, {'capital': 'khan'}),
    ('windsteppe', '바람초원', '바람초원', 'oasisroad', 'plains', 'khan', 616, 278, {}),
    ('sandtemple', '모래 신전', '모래 신전', 'oasisroad', 'desert', 'khan', 572, 288, {'seal': 'sandtemple'}),
    ('nomadwell', '유목 우물', '유목민의 우물', 'oasisroad', 'desert', 'khan', 576, 202, {}),
    ('piratecliff', '해적 절벽', '해적 절벽', 'oasisroad', 'coast', 'corsairs', 512, 296, {}),
    # ── L. 붉은 돛 군도 (Red Sail Isles) ──
    ('redsail', '붉은 돛 항', '붉은 돛 항', 'isles', 'coast', 'corsairs', 300, 340, {'capital': 'corsairs', 'island': True}),
    ('treasure', '보물섬', '보물섬', 'isles', 'coast', 'corsairs', 362, 346, {'island': True}),
    ('harpyrock', '하피 바위섬', '하피 바위섬', 'isles', 'coast', 'corsairs', 238, 342, {'island': True}),
    ('wreckisles', '난파선 군도', '난파선 군도', 'isles', 'coast', 'corsairs', 560, 340, {'island': True}),
]

# Sea lanes (explicit adjacency across water)
SEA_LANES = [
    ('redsail', 'treasure'), ('redsail', 'harpyrock'), ('redsail', 'silverroad'), ('treasure', 'smugglers'),
    ('harpyrock', 'drownedvil'), ('bellreef', 'shipyard'), ('bellreef', 'lighthouse'), ('bellreef', 'treasure'),
    ('wreckisles', 'piratecliff'), ('wreckisles', 'sandtemple'), ('wreckisles', 'bellreef'),
]
