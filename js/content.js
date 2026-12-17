// 콘텐츠: 몬스터, 보스, 장비, 특별 용병(이야기)
'use strict';

// 마법 조사 의뢰에 나오는 적 (난이도 순)
const MAGIC_ENEMIES = ['늪 슬라임', '망령', '해골 병사', '리치의 망령'];
// MOR: 겁 없는 적 (전투 사기 게이지, 주인 결정 12-09 1): 보스(boss: true) + 언데드·슬라임. 사기 저장고에 들지 않고 그 무리는 옛 머릿수 규칙으로 「무너짐」 (js/morale.js)
const FEARLESS_ENEMIES = MAGIC_ENEMIES.slice();

// ───────── 몬스터 ─────────
// tpl: 스프라이트 틀, pal: 색, big: 거대 몬스터(크게 그려짐)
// arch: 능력치 틀 (js/stats.js ARCH: grunt 보통, beast 빠르고 아픔, brute 굼뜨고 질김, armored 단단함, caster 원거리, blob 물렁한 덩어리)
const ENEMIES = {
  '고블린':     { tpl: 'imp', arch: 'grunt', pal: { M: '#6fa84a', D: '#4a7a30', A: '#7a5236', E: '#f2c94c' } },
  '산적':       { tpl: 'imp', arch: 'grunt', pal: { M: '#e0ac7e', D: '#a8764e', A: '#8f2d3a', E: '#1b1420' } },
  '사막 도적':  { tpl: 'imp', arch: 'grunt', pal: { M: '#c68a5c', D: '#8d5a3b', A: '#e8d5a3', E: '#1b1420' } },
  '해골 병사':  { tpl: 'imp', arch: 'armored', pal: { M: '#e8e4d8', D: '#a8a49a', A: '#5c606a', E: '#d6455d' } },
  '들늑대':     { tpl: 'beast', arch: 'beast', pal: { M: '#8a8f99', D: '#5c606a', E: '#f2c94c' } },
  '거대 거미':  { tpl: 'bug', arch: 'beast', pal: { M: '#3b3346', D: '#241b29', L: '#5a4a66', E: '#d6455d' } },
  '전갈 거인':  { tpl: 'bug', arch: 'brute', pal: { M: '#c58f1e', D: '#8a6210', L: '#f2c94c', E: '#1b1420' }, big: true },
  '숲 트롤':    { tpl: 'brute', arch: 'brute', pal: { M: '#5a7a5a', D: '#3e5a3e', L: '#7a9a6a', A: '#6b4226', E: '#f2c94c' }, big: true },
  '오크':       { tpl: 'brute', arch: 'grunt', pal: { M: '#5f8a3a', D: '#456a28', L: '#7aa84a', A: '#5c606a', E: '#d6455d' } },
  '서리 트롤':  { tpl: 'brute', arch: 'brute', pal: { M: '#9fc4dc', D: '#6f94ac', L: '#d0e8f4', A: '#3a4a6b', E: '#3d4a9c' }, big: true },
  '설인':       { tpl: 'brute', arch: 'brute', pal: { M: '#e8eef2', D: '#b0bcc8', L: '#ffffff', A: '#8a9aa8', E: '#3d4a9c' }, big: true },
  '늪 슬라임':  { tpl: 'slime', arch: 'blob', pal: { M: '#6fbf6f', D: '#3f8a3f', L: '#b8f0b8', E: '#1b1420' } },
  '망령':       { tpl: 'ghost', arch: 'caster', pal: { M: '#b8c8e8', D: '#7a8ab0', L: '#e8f0ff', E: '#6ff0f0' } },
  '리치의 망령': { tpl: 'ghost', arch: 'caster', pal: { M: '#9b6ad6', D: '#6b3d9c', L: '#d0b0f0', E: '#7ed37e' }, big: true },
  '와이번':     { tpl: 'drake', arch: 'caster', pal: { M: '#9c3b2e', D: '#6b2418', L: '#e8a14f', A: '#c25a3a', E: '#f2c94c' }, big: true },
  '리자드맨':   { tpl: 'imp', arch: 'grunt', pal: { M: '#4f9a7a', D: '#2f6a50', A: '#8a6a3a', E: '#f2c94c' } },
  '하피':       { tpl: 'drake', arch: 'beast', pal: { M: '#e0ac7e', D: '#a8764e', L: '#f5d6b8', A: '#8a6aa8', E: '#d6455d' } },
  '가고일':     { tpl: 'drake', arch: 'armored', pal: { M: '#6b737c', D: '#44494f', L: '#9aa3ad', A: '#5c606a', E: '#d6455d' } },
  '미믹':       { tpl: 'chest', arch: 'armored', pal: { M: '#8a5a2b', D: '#5a3a1a', A: '#d9a441', E: '#f2c94c' } },
  // ── 지역 보스 ──
  '고블린 왕':   { tpl: 'imp', arch: 'grunt', pal: { M: '#5a9a3a', D: '#3a6a20', A: '#d9a441', E: '#d6455d' }, big: true, boss: true },
  '거미 여왕':   { tpl: 'bug', arch: 'beast', pal: { M: '#5a2a6a', D: '#3a1a4a', L: '#9b6ad6', E: '#f2c94c' }, big: true, boss: true },
  '늪의 마녀':   { tpl: 'ghost', arch: 'caster', pal: { M: '#5a8a4a', D: '#3a5a2a', L: '#a7d26a', E: '#f2c94c' }, big: true, boss: true },
  '모래 폭군':   { tpl: 'bug', arch: 'armored', pal: { M: '#b0402a', D: '#7a2418', L: '#e8a14f', E: '#f2c94c' }, big: true, boss: true },
  '서리 거인 왕': { tpl: 'brute', arch: 'brute', pal: { M: '#7fb4dc', D: '#4f84ac', L: '#e8f4ff', A: '#d9a441', E: '#ffffff' }, big: true, boss: true },
  // 에르덴 지역 보스 7 (12-05, docs/plans/2026-12-05_region_bosses.md §3.1). 키 = 종 이름(BOSSES enemy) — A11 에서도 그대로, 개체 이름(그레이모 등)은 BOSSES name
  '잿빛 늑대왕':   { tpl: 'beast', arch: 'beast', pal: { M: '#6a6f78', D: '#3c4048', E: '#d6455d' }, big: true, boss: true },
  '무덤지기 기사': { tpl: 'imp', arch: 'armored', pal: { M: '#c8c0a8', D: '#8a8270', A: '#b8862a', E: '#7ed3c8' }, big: true, boss: true },
  '운하 대점액':   { tpl: 'slime', arch: 'blob', pal: { M: '#4a8a8a', D: '#2a5a5a', L: '#9ad8d0', E: '#f2c94c' }, big: true, boss: true },
  '폭풍 하피 여왕': { tpl: 'drake', arch: 'beast', pal: { M: '#8a8aa8', D: '#5a5a78', L: '#d0d0f0', A: '#3a5a9c', E: '#f2c94c' }, big: true, boss: true },
  '고목 트롤':     { tpl: 'brute', arch: 'brute', pal: { M: '#4a6a3a', D: '#2e4a24', L: '#8aa85a', A: '#5a3a1e', E: '#d6455d' }, big: true, boss: true },
  '붉은 와이번 어미': { tpl: 'drake', arch: 'caster', pal: { M: '#b0301e', D: '#701a10', L: '#f2a14f', A: '#d9a441', E: '#ffffff' }, big: true, boss: true },
  '소금 벌레 군주': { tpl: 'bug', arch: 'brute', pal: { M: '#e8e4d8', D: '#a8a49a', L: '#ffffff', E: '#d6455d' }, big: true, boss: true },
  // 이야기 전용 우두머리 (12-05): 마리솔 3장 「새 배의 용골」(HEROES.marisol.ch3) 의 거대 바다뱀. 새 그림 틀 serpent (js/sprites.js), 문장 ui/enemy_emblems_erden 10번.
  // boss: true 라 괴물 무리(지형 enemies·재앙 monsters — 심연의 무리 목록에도 「바다뱀」이 있다)에는 들지 않는다 (js/world.js worldMonsters·js/muster.js 의 !boss 거름) — 넣기 전 판들과 같은 무리
  '바다뱀':      { tpl: 'serpent', arch: 'beast', pal: { M: '#2f7a8a', D: '#1a4a5a', L: '#a8e0d0', A: '#3fd0c0', E: '#f2c94c' }, big: true, boss: true },
  // ── 마왕군 ──
  '마족 전사':   { tpl: 'demon', arch: 'brute', pal: { M: '#8a2430', D: '#5a1420', L: '#c25a5a', A: '#3a2a2a', E: '#f2c94c' } },
  '지옥견':     { tpl: 'beast', arch: 'beast', pal: { M: '#7a2418', D: '#4a140c', E: '#f39c12' } },
  '데스 나이트': { tpl: 'imp', arch: 'armored', pal: { M: '#4a4a5a', D: '#2a2a36', A: '#6b2a6b', E: '#7ed3c8' } },
  '마왕 베르녹스': { tpl: 'demon', arch: 'brute', pal: { M: '#4a1a3a', D: '#22081a', L: '#8a3a6a', A: '#d6455d', E: '#f2c94c' }, big: true, boss: true },
  '고룡 이그니스': { tpl: 'drake', arch: 'brute', pal: { M: '#2a2a3a', D: '#14141e', L: '#d6455d', A: '#7a2430', E: '#f39c12' }, big: true, boss: true },
};

// 공격대 전용 문장 순서는 art/ui/raid_emblems.png의 위쪽 줄부터 왼쪽 → 오른쪽.
for (const [i,[name,base,arch]] of [
  ['황야의 송곳니','들늑대','brute'],
  ['해안 집게거인','전갈 거인','brute'],
  ['천둥발굽 베헤모스','지옥견','brute'],
  ['가시왕 모르단','숲 트롤','brute'],
  ['검은 늪의 히드라','바다뱀','brute'],
  ['모래잠복자 카르둠','모래 폭군','brute'],
  ['빙관의 거신','서리 거인 왕','brute'],
  ['잿불룡 발카르','고룡 이그니스','caster'],
  ['황혼의 심판자','데스 나이트','caster'],
  ['심해군주 네레이','바다뱀','caster'],
].entries()) ENEMIES[name]={...ENEMIES[base],arch,big:true,boss:false,raidEmblem:{id:"ui/raid_emblems",i}};
for (const [i,[name,base,arch]] of [
  ['녹각왕 에르딘','숲 트롤','brute'],
  ['황금갑충 케프라','전갈 거인','brute'],
  ['설야의 파수꾼','와이번','caster'],
  ['심연아귀 루멘','바다뱀','brute'],
  ['화산군주 라가르','지옥견','brute'],
  ['흉몽나방 베스페라','리치의 망령','caster'],
  ['폭풍조 아르켄','와이번','caster'],
  ['일식룡 모르바','고룡 이그니스','caster'],
].entries()) ENEMIES[name]={...ENEMIES[base],arch,big:true,boss:false,raidEmblem:{id:'ui/mythic_emblems',i,cols:4}};

// ───────── 재앙급 괴물 (보스) ─────────
// 지방 의뢰를 clears번 성공하면 등장 (주인 12-05 시험판: 4–6 → 3 — 너무 드물었다, 봇 300일 6판 0–3마리). 처치하면 그 지방 소유 세력의 평판이 크게 오르고 지방 보상 +10%.
const BOSSES = {
  wheat: {
    enemy: '고블린 왕', name: '고블린 왕 그릭스', type: 'hunt', title: '고블린 왕의 요새 습격', clears: 3,
    intro: '금빛 밀밭 일대의 고블린들이 「왕」을 자처하는 거대한 고블린 그릭스 아래 모여들어 오래된 풍차와 곡물 창고를 요새로 삼았습니다. 밭을 지키려던 농민과 나루터 일꾼들만으로는 도저히 맞설 수 없어, 마을 사람들이 곡식 자루를 팔아 모은 금화로 길드에 토벌을 청했습니다.',
    outro: '고블린 왕 그릭스가 쓰러지자 요새의 무리는 뿔뿔이 흩어졌습니다. 곡물 창고를 되찾은 농민들이 {guild}의 이름을 연호합니다.',
    reward: { base: 'mace', name: '그릭스의 황금 왕홀', bonus: { str: 8, int: 8 } },
  },
  silverwood: {
    enemy: '거미 여왕', name: '거미 여왕 아라크네아', type: 'hunt', title: '거미 여왕의 둥지', clears: 3,
    intro: '거미 골짜기 깊은 둥지에서 수백 년을 산 거미 여왕 아라크네아가 깨어나, 은빛 숲과 이웃한 숲길까지 두꺼운 거미줄을 치기 시작했습니다. 숲 가장자리 약초꾼과 나그네들이 잇따라 발이 묶이자, 인근 마을 사람들이 길드에 둥지 소탕을 부탁해 왔습니다.',
    outro: '거미 여왕의 둥지가 무너지며 숲길을 덮던 거미줄이 걷혔습니다. 다시 새소리가 돌아온 숲길에서 사람들이 {guild}에 감사를 전합니다.',
    reward: { base: 'leather', name: '여왕의 비단 갑옷', bonus: { hp: 20, dex: 10 } },
  },
  mist: {
    enemy: '늪의 마녀', name: '늪의 마녀 모르가나', type: 'magic', title: '늪의 마녀를 봉인하라', clears: 3,
    intro: '마녀의 가시덤불에 숨어 사는 마녀 모르가나의 원한이 짙어지면서, 가라앉은 수도원 둘레와 안개 늪 전체에 저주받은 안개가 번지고 있습니다. 늪지 마을 사람들과 순례자의 둑길을 지나던 나그네들이 길드를 찾아와, 마녀의 저주를 끊어 달라고 매달렸습니다.',
    outro: '마녀의 원한이 풀리며 가시덤불을 감싸던 짙은 안개가 옅어졌습니다. 늪지 주민들이 안도의 한숨을 쉬며 {guild}의 이름을 기립니다.',
    reward: { base: 'robe', name: '마녀의 안개 로브', bonus: { hp: 12, int: 14 } },
  },
  oasis: {
    enemy: '모래 폭군', name: '모래 폭군 사르칸', type: 'defense', title: '모래 폭군의 진격을 막아라', clears: 3,
    // 사하르(재앙 scourge_sand)가 이미 올라온 뒤에도 이 의뢰가 걸릴 수 있어(checkBosses 는 재앙을 보지 않는다) 「잠든 사이」처럼 지금 형편을 단정하지 않는다 (검토 12-05)
    intro: '모래 신전의 여왕 사하르의 무리와는 따로, 전갈 골짜기에서 자라난 거대한 수컷 전갈 「모래 폭군」 사르칸이 오아시스 교역로를 제 사냥터로 삼고 도시 코앞까지 밀고 들어왔습니다. 대상 숙영지가 쑥대밭이 되자, 발이 묶인 상인들과 오아시스 주민들이 급히 길드에 방어를 요청했습니다.',
    outro: '모래 폭군 사르칸의 두꺼운 갑각이 모래 위에 쓰러졌습니다. 교역로에 다시 대상 행렬이 이어지며 오아시스 시장이 {guild}를 반깁니다.',
    reward: { base: 'plate', name: '폭군의 갑각 갑옷', bonus: { hp: 32, str: 8 } },
  },
  frost: {
    enemy: '서리 거인 왕', name: '서리 거인 왕 위르겔', type: 'defense', title: '서리 협곡의 거인 선봉', clears: 3,
    intro: '얼음 옥좌의 거인왕 고르무드 아래서 선봉을 맡던 거대한 서리 거인 장수 위르겔이, 눈보라를 몰고 서리 협곡 초소로 내려오고 있습니다. 협곡을 지키던 파수꾼과 피난민들은 이 괴물이 고개를 넘으면 남쪽 마을들이 모두 눈에 묻힐 것이라며 길드에 방어를 호소했습니다.',
    outro: '거인 선봉 위르겔이 눈밭에 무릎을 꿇자 매서운 눈보라가 잦아들었습니다. 서리 협곡 초소의 종이 울리며 살아남은 이들이 {guild}의 이름을 외칩니다.',
    reward: { base: 'ring', name: '서리 왕관 반지', bonus: { str: 10, dex: 10, int: 10 } },
  },
  // ── 에르덴 지역 보스 7 (12-05 — 지역마다 하나. 이름·글·보상 이름은 Antigravity A11 `docs/agents/reports/antigravity/a11/calamity_monsters.md`) ──
  wolfwood: {
    enemy: '잿빛 늑대왕', name: '잿빛 늑대왕 그레이모', type: 'hunt', title: '늑대 숲의 잿빛 군주', clears: 3,
    intro: '늑대 숲의 야생 무리들이 송아지만 한 잿빛 늑대 우두머리 아래 하나로 뭉쳤습니다. 호른 나루와 사냥꾼 오두막을 오가던 짐마차가 사흘째 돌아오지 않자, 겁에 질린 짐꾼들이 십시일반 모은 은화를 들고 길드를 찾아왔습니다. 늑대 바위 아래 굴을 부수지 않으면 숲길은 당분간 끊길 판입니다.',
    outro: '잿빛 우두머리가 쓰러지자 늑대 떼는 흩어져 숲 깊이 달아났습니다. 나루터 짐꾼들이 마차 바퀴를 다시 굴리며 {guild}에 햇술을 돌립니다.',
    reward: { base: 'leather', name: '그레이모의 잿빛 모피', bonus: { hp: 14, dex: 12 } },
  },
  graveyard: {
    enemy: '무덤지기 기사', name: '무덤지기 기사 알드릭', type: 'defense', title: '묘지 언덕의 녹슨 기사', clears: 3,
    intro: '성당 묘지 언덕의 납골당 문이 열리더니, 녹슨 중갑을 걸친 거구의 기사가 밤마다 비석 사이를 맴돌며 산 자를 가로막고 있습니다. 순례길 여관의 나그네와 인근 묘지기가 잇따라 쫓겨나며 언덕 너머 들판 길까지 막혀 버렸습니다. 살아 있는 병사 대신, 어둠 속 중갑을 꺾을 용병단의 칼이 필요합니다.',
    outro: '녹슨 흉갑이 흙먼지 속에 무너져 내리며 묘지 언덕의 밤안개가 걷혔습니다. 순례길 여관 주인이 다시 창문에 등불을 걸고 {guild}의 이름을 적습니다.',
    reward: { base: 'plate', name: '알드릭의 묘지기 흉갑', bonus: { hp: 22, str: 6 } },
  },
  verna: {
    enemy: '운하 대점액', name: '운하 대점액 보글라스', type: 'magic', title: '베르나 운하의 거대 점액', clears: 3,
    intro: '운하 도시 베르나의 오래된 수문 밑에서 집채만 한 탁한 점액 덩어리가 기어 올라와 거룻배를 통째로 삼키고 있습니다. 칼날이 그대로 빠져 버리는 탓에 뱃사공들과 수문지기들이 손을 떼고 달아나, 시장으로 가는 물길이 사흘째 막혔습니다. 운하 상인들이 마법으로 점액을 녹여 줄 용병단을 애타게 찾고 있습니다.',
    outro: '끈적한 덩어리가 물거품처럼 녹아 흩어지자 잠겼던 수문이 다시 열렸습니다. 베르나 운하에 노 젓는 소리가 돌아오며 뱃사람들이 {guild}를 칭송합니다.',
    reward: { base: 'amulet', name: '수문지기의 맑은 부적', bonus: { hp: 10, int: 12 } },
  },
  harpyrock: {
    enemy: '폭풍 하피 여왕', name: '폭풍 하피 여왕 칼리나', type: 'hunt', title: '바위섬의 폭풍 하피', clears: 3,
    intro: '하피 바위섬 꼭대기 첨탑 위로 먹구름이 걷히지 않고, 거센 돌풍을 일으키는 검은 깃털의 하피 여왕이 바닷길을 지나던 배의 돛을 찢어 가고 있습니다. 난파 해변으로 떠밀려 온 어부들이 겨우 목숨을 건져 항구 주막으로 기어 들어왔습니다. 저 여왕을 떨어뜨리지 않으면 남쪽 군도의 뱃길은 어선 한 척도 띄울 수 없습니다.',
    outro: '폭풍을 부르던 여왕이 바위섬 아래 바다로 추락하자 먹구름이 거짓말처럼 걷혔습니다. 어부들이 찢어진 돛을 기우며 {guild}의 이름을 뱃머리에 새깁니다.',
    reward: { base: 'bow', name: '칼리나의 폭풍 깃 장궁', bonus: { dex: 16, str: 6 } },
  },
  mossruin: {
    enemy: '고목 트롤', name: '고목 트롤 바르크룸', type: 'defense', title: '이끼 폐허의 고목 트롤', clears: 3,
    intro: '이끼 낀 폐허의 옛 돌기둥 사이에서, 나무껍질처럼 굳은 살갗을 두른 거대한 늙은 트롤이 숲 가장자리 나무를 뿌리째 뽑아 휘두르고 있습니다. 약초꾼과 나무꾼들이 줄줄이 다쳐 돌아오고, 폐허 너머 샛길을 지나던 나그네들마저 발이 묶였습니다. 웬만한 도끼는 튕겨 내는 껍질이라, 단단한 전열을 갖춘 용병단이 나서 달라고 주민들이 청해 왔습니다.',
    outro: '집채만 한 고목 트롤이 이끼 낀 돌기둥 사이로 쓰러지자 숲 바닥의 울림이 멎었습니다. 샛길이 다시 열리고, 약초꾼들이 {guild}에 갓 캔 귀한 약초를 바칩니다.',
    reward: { base: 'mace', name: '바르크룸의 뿌리 철퇴', bonus: { str: 14, hp: 10 } },
  },
  wyverncliff: {
    enemy: '붉은 와이번 어미', name: '붉은 와이번 어미 이그라', type: 'hunt', title: '와이번 절벽의 붉은 어미', clears: 3,
    intro: '와이번 절벽 가장 높은 둥지에서 붉은 비늘의 거대한 어미 와이번이 깨어나, 산맥을 넘는 나그네와 광부 수레를 가리지 않고 뜨거운 불줄기를 쏟아붓고 있습니다. 절벽 아래 야영지들이 잿더미가 되어 산길 전체가 끊겼고, 살아남은 길잡이들이 마지막 희망으로 길드에 사냥을 의뢰했습니다. 놈의 숨결이 산 아래 마을까지 번지기 전에 날개를 꺾어야 합니다.',
    outro: '붉은 어미가 불꽃을 흩뿌리며 절벽 아래로 떨어지자 등뼈 산맥의 매캐한 연기가 잦아들었습니다. 산길 길잡이들이 다시 횃불을 들고 {guild}의 무용을 노래합니다.',
    reward: { base: 'staff', name: '이그라의 붉은 비늘 지팡이', bonus: { int: 18, dex: 8 } },
  },
  saltflat: {
    enemy: '소금 벌레 군주', name: '소금 벌레 군주 카르막', type: 'defense', title: '소금 평원의 하얀 땅울림', clears: 3,
    intro: '하얀 소금 평원 밑에서 밤낮없이 땅울림이 이어지더니, 소금 결정이 껍질처럼 굳은 집채만 한 괴물 벌레가 소금 채굴장과 대상 행렬을 통째로 집어삼키고 있습니다. 짐수레를 버리고 맨몸으로 도망쳐 나온 소금 대상들이 황야 어귀에서 길드를 불렀습니다. 저 거대한 껍질을 깨지 못하면 소금길은 모래에 묻혀 버릴 것입니다.',
    outro: '하얀 갑각이 갈라지며 소금 벌레 군주가 평원 위에 드러누웠습니다. 소금 대상들이 다시 낙타 방울을 울리며 {guild}의 깃발을 향해 고개를 숙입니다.',
    reward: { base: 'plate', name: '카르막의 소금 갑각 갑옷', bonus: { hp: 30, str: 10 } },
  },
};

// 지역 보스 출현 규칙 (12-05, docs/plans/2026-12-05_region_bosses.md §3.2 — 주인: 「후반에는 세력 멸망이 진행되면서 의뢰가 꼬여서 볼 수가 없더라」)
// on 이 꺼지면 옛 규칙 (그 영지 의뢰 clears 번). 켜면:
//  region  — 보스가 사는 영지가 아니라 그 지역 안 아무 영지에서 이긴 의뢰를 need 번 센다 (전쟁·재앙 토벌·주민 의뢰 모두. 지역은 영지가 많아 clears 보다 크게)
//  fallen  — 주인이 멸망·재앙·반군인 영지도 의뢰판에 오른다. 의뢰주는 주민(locals), 괴물 의뢰만, 영지 고르기 무게 × fallen
//  rumorDays — 그 영지가 열린 지 이만큼 지나도 안 나왔으면 소문으로 출현 (운 안전판)
const BOSS_RULES = { on: true, region: true, need: 10, fallen: 0.5, rumorDays: 90 };   // 봇 48판 400일: need 10·rumor 90 — 12마리 모두 출현, 출현날 10/50/90% 57/102/137일 (옛 규칙 12종은 평균 9.2마리, 200일 뒤 2.1마리)
// 측정 도구: 스크립트 앞머리 var BOSS_KNOBS = { on, region, fallen, rumorDays, legacy } (봇: SIM_BOSS_KNOBS). legacy: true = 옛 다섯 마리만
const BOSS_LEGACY = ['wheat', 'silverwood', 'mist', 'oasis', 'frost'];
if (typeof BOSS_KNOBS !== 'undefined' && BOSS_KNOBS) {
  ['on', 'region', 'need', 'fallen', 'rumorDays'].forEach((k) => { if (BOSS_KNOBS[k] != null) BOSS_RULES[k] = BOSS_KNOBS[k]; });
  if (BOSS_KNOBS.legacy) Object.keys(BOSSES).forEach((k) => { if (!BOSS_LEGACY.includes(k)) delete BOSSES[k]; });
}

// ───────── 장비 ─────────
const STAT_NAMES = { str: '힘', dex: '민첩', int: '지력', hp: '체력' };
const SLOT_NAMES = { weapon: '무기', armor: '방어구', trinket: '장신구', sig: '전용' };   // sig: 영웅 전용 장비 칸 (영웅 개편 판만)
const TIERS = [
  null,
  { name: '낡은', mul: 1, price: 60, color: '#9a8a7a' },
  { name: '강철', mul: 2, price: 170, color: '#d6dde4' },
  { name: '미스릴', mul: 3.2, price: 400, color: '#7fd6e8' },
  { name: '룬', mul: 4.6, price: 820, color: '#b48ae8' },
  { name: '전설의', mul: 6.5, price: 1600, color: '#f2c94c' },
];
const ITEM_BASES = {
  sword:   { slot: 'weapon', name: '장검', bonus: { str: 3, dex: 1 } },
  bow:     { slot: 'weapon', name: '장궁', bonus: { dex: 3, str: 1 } },
  staff:   { slot: 'weapon', name: '지팡이', bonus: { int: 3.5 } },
  dagger:  { slot: 'weapon', name: '단검', bonus: { dex: 2, str: 1.5 } },
  mace:    { slot: 'weapon', name: '철퇴', bonus: { str: 2, int: 1.5 } },
  plate:   { slot: 'armor', name: '판금 갑옷', bonus: { hp: 8, str: 1 } },
  leather: { slot: 'armor', name: '가죽 갑옷', bonus: { hp: 5, dex: 1 } },
  robe:    { slot: 'armor', name: '로브', bonus: { hp: 3, int: 1.5 } },
  ring:    { slot: 'trinket', name: '반지', bonus: { any: 2.5 } },
  amulet:  { slot: 'trinket', name: '부적', bonus: { hp: 4, any: 1 } },
};
// 직업별로 잘 맞는 무기 (상점 추천 표시용)
const CLASS_WEAPON = { warrior: 'sword', archer: 'bow', mage: 'staff', cleric: 'mace', rogue: 'dagger' };
const HERB_PRICE = 35;

// ───────── 특별 용병 ─────────
// 길드 등급이 오르면 길드 접수대에 나타난다. faction: 연고 세력(평판이 -30 이하면 찾아오지 않음).
// 장(chapter): province 지방, type 의뢰 유형, target 대상 세력(분쟁 의뢰), enemy 괴물(괴물 의뢰)
// choice: 완료 후 선택지. effects = { standing: {세력: 변화}, relations: {'a|b': 변화}, peace: 'a|b', gold }
const HEROES = {
  kai: {
    name: '카이', hcls: 'silverscout', cls: 'archer', title: '숲을 떠난 엘프 정찰병', unlock: 1, level: 3, trait: 'hawkeye', faction: 'elves',
    look: { skin: '#f5d6b8', hair: '#e3c565', longHair: true },
    intro: [
      [null, '뾰족한 귀의 궁수가 창가 자리에서 화살깃을 다듬고 있습니다.'],
      ['카이', '왕국은 숲을 베고, 원로회의 강경파는 전쟁을 하자고 하지. 둘 다 숲을 지키는 방법은 아니야.'],
      ['카이', '난 인간 쪽에서 길을 찾아보려고 한다. 너희 길드, 실력이 있다고 들었다.'],
    ],
    chapters: [
      {
        bond: 3, province: 'loggers', type: 'raid', target: 'crown', title: '벌목 야영지 습격',
        before: [['카이', '왕국 벌목단이 허락도 없이 은빛 숲 경계를 넘었다. 경비병까지 붙여서.'], ['카이', '피를 보자는 게 아니야. 야영지를 무너뜨리고 쫓아내기만 하면 돼.']],
        after: [['카이', '벌목꾼들은 돌아갔다. 원로들이 처음으로 인간에게 고맙다고 하더군.'], ['카이', '이 활은 원로회가 보낸 선물이다.']],
        reward: { item: { base: 'bow', name: '은빛 숲의 장궁', bonus: { dex: 13, str: 4 } } },
      },
      {
        bond: 8, province: 'elfruin', type: 'envoy', target: 'crown', title: '숲의 경계 회담',
        before: [['카이', '왕국이 회담을 제안했다. 강경파는 함정이라며 전쟁을 원하고.'], ['카이', '회담장까지 사절을 지켜 다오. 결론은… 네 생각도 듣고 싶다, 단장.']],
        after: [['카이', '회담은 무사히 열렸다. 이제 정해야 해.']],
        choice: {
          prompt: '회담에서 {guild}는 어느 안을 지지할까요?',
          options: [
            { label: '엘프의 주장 — 숲 경계 확정', effects: { standing: { elves: 25, crown: -15 }, relations: { 'crown|elves': -10 } },
              after: [['카이', '숲은 숲으로 남는다. 고맙다, 단장.']] },
            { label: '왕국의 중재안 — 일부 개방과 공동 순찰', effects: { standing: { crown: 15, elves: 5, cities: 10 }, relations: { 'crown|elves': 30 } },
              after: [['카이', '완벽한 답은 아니지만… 피는 흐르지 않겠지. 원로들은 내가 설득하마.']] },
          ],
        },
        reward: { stats: { dex: 5, hp: 8 }, rep: 80, newTitle: '숲의 수호자' },
      },
      {
        bond: 14, province: 'wyverncliff', type: 'hunt', enemy: '와이번', title: '세계수의 씨앗',
        before: [['카이', '전설로만 전하던 세계수의 씨앗이 용의 등뼈 산맥에 있다고 한다.'], ['카이', '와이번들이 그 씨앗을 둥지에 품고 있다. 숲의 미래를 위해 되찾아야 해.']],
        after: [['카이', '씨앗을 숲에 심었다. 백 년 뒤엔 은빛 숲이 다시 하늘을 가리겠지.'], ['카이', '그때도 엘프들은 {guild}를 노래할 거다. 약속하지.']],
        reward: { stats: { dex: 6 }, rep: 150, newTitle: '세계수의 수호자', awaken: true, standing: { elves: 20 } },
      },
    ],
  },
  seraphine: {
    name: '세라핀', hcls: 'exsaint', cls: 'cleric', title: '파문당한 성녀', unlock: 2, level: 4, trait: 'saint', faction: null,
    look: { skin: '#f2c9a0', hair: '#e3c565', longHair: true },
    intro: [
      [null, '주점 구석, 낡은 수녀복 차림의 여인이 조용히 다가옵니다.'],
      ['세라핀', '교단은 저를 파문했어요. 진실을 말했다는 이유로요.'],
      ['세라핀', '치유의 손이 필요하다면… 저를 써 주세요. 대신 언젠가 제 싸움도 도와주세요.'],
    ],
    chapters: [
      {
        bond: 3, province: 'mist', type: 'magic', enemy: '늪 슬라임', title: '가라앉은 수도원의 역병',
        before: [['세라핀', '가라앉은 수도원 곁 늪 마을에 역병이 돈대요. 교단은 모른 척하고 있고요.'], ['세라핀', '제가 파문당한 이유도 거기 있어요. 함께 가 주시겠어요?']],
        after: [['세라핀', '역병의 근원은 교단 고위 사제가 숨겨 둔 저주받은 성물이었어요.'], ['세라핀', '이 묵주는 제 옛 수도원장님이 주신 거예요. 이제 당신들 거예요.']],
        reward: { item: { base: 'amulet', name: '성녀의 묵주', bonus: { int: 8, hp: 12 } } },
      },
      {
        bond: 8, province: 'inquisition', type: 'rescue', target: 'church', title: '심문소의 수녀들',
        before: [['세라핀', '역병의 진실을 말한 수녀들이 이단 혐의로 심문소에 갇혔어요.'], ['세라핀', '교단과 척을 지게 되겠지만… 그들을 두고 볼 수는 없어요.']],
        after: [['세라핀', '모두 무사해요. 교단은 이제 저를 이단으로 공표하겠죠.'], ['세라핀', '괜찮아요. 제가 믿는 빛은 심문소 안에 있지 않으니까요.']],
        reward: { stats: { int: 4, hp: 12 }, rep: 80, newTitle: '{guild}의 성녀' },
      },
      {
        bond: 14, province: 'sanctum', type: 'sabotage', target: 'church', title: '타락한 사제의 장부',
        before: [['세라핀', '역병 성물도, 심문도, 모두 한 사람의 지시였어요. 대신관 직속의 사제 바르톨로.'], ['세라핀', '그가 숨긴 장부만 있으면… 교단을 바꿀 수 있어요.']],
        after: [['세라핀', '장부를 손에 넣었어요. 이걸 어떻게 쓸지는… 함께 정해요.']],
        choice: {
          prompt: '바르톨로의 장부를 어떻게 할까요?',
          options: [
            { label: '교단 개혁파에게 넘긴다 — 안에서 바로잡기', effects: { standing: { church: 30, crown: 5 } },
              after: [['세라핀', '개혁파가 바르톨로를 파면했어요. 교단이… 조금은 나아지겠죠.']] },
            { label: '왕국에 폭로한다 — 교단의 권위를 꺾기', effects: { standing: { crown: 25, church: -30, north: 5 }, relations: { 'crown|church': -35 } },
              after: [['세라핀', '왕이 교단의 특권을 박탈했어요. 이 결정이 옳았기를 기도할게요.']] },
          ],
        },
        reward: { stats: { int: 6, hp: 10 }, rep: 150, newTitle: '빛을 되찾은 성녀', awaken: true },
      },
    ],
  },
  lyra: {
    name: '리라', hcls: 'outlaw', cls: 'rogue', title: '가면 쓴 의적', unlock: 3, level: 5, trait: 'shadow', faction: 'north',
    look: { skin: '#f5d6b8', hair: '#8c2f2f', longHair: true },
    intro: [
      [null, '주머니가 가벼워진 느낌… 돌아보니 붉은 머리 소녀가 금화를 흔들고 있습니다.'],
      ['리라', '경비가 허술하네, 단장님? 그래서 여기가 마음에 들어.'],
      ['리라', '왕의 관리들 금고만 터는 의적, 리라야. 고용하면 안 훔칠게. 아마도.'],
    ],
    chapters: [
      {
        bond: 3, province: 'northroad', type: 'sabotage', target: 'crown', title: '세금 징수관의 금고',
        before: [['리라', '북부 가도 징수관이 마을 세금을 두 배로 떼어먹고 있대. 왕의 이름을 팔아서.'], ['리라', '증거는 그 녀석 금고 안에 있어. 같이 털러 가자고!']],
        after: [['리라', '장부 확보! 마을 사람들 돈은 전부 돌려줬어.'], ['리라', '이건 덤으로 챙긴 거. 단장님 몫이야.']],
        reward: { item: { base: 'dagger', name: '그림자 단검', bonus: { dex: 12, str: 5 } } },
      },
      {
        bond: 8, province: 'nfort', type: 'explore', enemy: '해골 병사', title: '가면 뒤의 이름',
        before: [['리라', '사실… 난 몰락한 북부 백작가의 딸이야. 우리 집안의 마지막 기록이 북부 요새 지하에 있어.'], ['리라', '아버지가 정말 반역자였는지, 이제는 알아야겠어.']],
        after: [['리라', '아버지는 반역자가 아니었어. 누군가 왕도에서 꾸민 일이야.'], ['리라', '이름이 하나 나왔어. 왕의 재상.']],
        reward: { stats: { dex: 5, int: 3 }, rep: 80, newTitle: '백작가의 의적', standing: { north: 10 } },
      },
      {
        bond: 14, province: 'royal', type: 'sabotage', target: 'crown', title: '재상의 비밀 금고',
        before: [['리라', '아버지를 반역자로 몰아 죽인 건 재상이야. 증거가 왕도 지하 금고에 있어.'], ['리라', '왕도 한복판이야. 들키면 끝장이지만… 할 거지?']],
        after: [['리라', '문서는 손에 넣었어. 이제 누구에게 넘길지가 문제야.']],
        choice: {
          prompt: '재상의 음모를 증명할 문서를 누구에게 넘길까요?',
          options: [
            { label: '국왕에게 — 왕국 안에서 정의를', effects: { standing: { crown: 20, north: -5 } },
              after: [['리라', '재상은 체포됐고 우리 가문 이름도 되찾았어. 왕도 썩 나쁜 사람은 아니더라.']] },
            { label: '북부 귀족 연합에 — 왕권의 부패를 알리기', effects: { standing: { north: 30, crown: -25 }, relations: { 'crown|north': -25 } },
              after: [['리라', '북부가 들끓고 있어. 갈등이 더 심해질지도 몰라… 그래도 진실은 알려졌어.']] },
          ],
        },
        reward: { stats: { dex: 6, int: 3 }, rep: 150, newTitle: '돌아온 백작 영애', awaken: true },
      },
    ],
  },
  grom: {
    name: '그롬', hcls: 'pitchampion', cls: 'warrior', title: '피의 투기장 챔피언', unlock: 3, level: 5, trait: 'berserker', faction: 'clans',
    look: { skin: '#8fae6a', hair: '#2b1d14', longHair: false },
    intro: [
      [null, '덩치 큰 혼혈 오크가 테이블을 쾅 내리칩니다.'],
      ['그롬', '자유 도시의 투기장에서 백 번 이겼다. 백한 번째에 사슬을 끊고 나왔지.'],
      ['그롬', '돈은 술값이면 된다. 대신 내 형제들 일에 언젠가 손을 빌려줘라.'],
    ],
    chapters: [
      {
        bond: 3, province: 'oasis', type: 'raid', target: 'cities', title: '투기장주의 사냥꾼들',
        before: [['그롬', '투기장주 바락스가 내 목에 현상금을 걸었다. 그놈은 의회 의원이기도 하지.'], ['그롬', '놈의 노예 사냥꾼 부대부터 부숴 버리자.']],
        after: [['그롬', '사냥꾼들은 끝났다.'], ['그롬', '이 대검은 투기장 시절 죽은 동료의 것이다. 네가 맡아라.']],
        reward: { item: { base: 'sword', name: '투사의 대검', bonus: { str: 13, hp: 8 } } },
      },
      {
        bond: 8, province: 'oasis', type: 'rescue', target: 'cities', title: '사슬을 끊어라',
        before: [['그롬', '투기장엔 아직 내 형제들이 갇혀 있다. 오크도, 사막 부족도, 인간도.'], ['그롬', '단장, 한 번만 내 싸움에 함께해 다오.']],
        after: [['그롬', '사슬은 끊어졌다. 형제들이 자유를 얻었다.'], ['그롬', '부족들이 내 이름을 부르기 시작했다. 기분이 묘하군.']],
        reward: { stats: { str: 5, hp: 15 }, rep: 90, newTitle: '해방자', standing: { clans: 15 } },
      },
      {
        bond: 14, province: 'redsand', type: 'envoy', target: 'crown', title: '부족장 회합',
        before: [['그롬', '부족들이 회합을 연다. 왕국과 끝까지 싸울지, 칼을 내려놓을지.'], ['그롬', '나는 족장 자리에 도전한다. 회합장까지 함께 가 다오.']],
        after: [['그롬', '…이겼다. 이제 내 말이 곧 부족의 뜻이다.']],
        choice: {
          prompt: '족장이 된 그롬이 묻습니다. 「단장, 부족은 어디로 가야 하나?」',
          options: [
            { label: '왕국과 휴전하라', effects: { standing: { clans: 15, crown: 20 }, relations: { 'crown|clans': 50 }, peace: 'crown|clans' },
              after: [['그롬', '칼을 내려놓는다. 쉽지 않겠지만… 아이들이 전쟁을 모르고 자라길 바란다.']] },
            { label: '빼앗긴 땅을 되찾아라', effects: { standing: { clans: 30, crown: -25 }, relations: { 'crown|clans': -20 } },
              after: [['그롬', '부족이 하나로 뭉쳤다. 왕국은 이제 진짜 전쟁을 보게 될 거다.']] },
          ],
        },
        reward: { stats: { str: 6, hp: 15 }, rep: 150, newTitle: '두 피의 족장', awaken: true },
      },
    ],
  },
  astel: {
    name: '아스텔', hcls: 'towerheir', cls: 'mage', title: '마탑의 마지막 제자', unlock: 4, level: 6, trait: 'arcane', faction: null,
    look: { skin: '#f2c9a0', hair: '#c9c2b8', longHair: true },
    intro: [
      [null, '책 더미를 짊어진 은발의 청년이 주점에 들어섭니다.'],
      ['아스텔', '마탑이 불탄 지 10년. 살아남은 제자는 저 하나뿐입니다.'],
      ['아스텔', '모두 마력 폭주 사고라고 하더군요. 저는 믿지 않습니다.'],
    ],
    chapters: [
      {
        bond: 3, province: 'towerruin', type: 'magic', enemy: '망령', title: '무너진 마탑의 서고',
        before: [['아스텔', '마탑 폐허 지하에 스승님의 서고가 남아 있을 거예요.'], ['아스텔', '폐허엔 그날 죽은 이들의 망령이 떠돈다더군요.']],
        after: [['아스텔', '찾았다… 스승님의 마지막 연구 노트.'], ['아스텔', '이 지팡이도요. 스승님께서 쓰시던 거예요.']],
        reward: { item: { base: 'staff', name: '대마도사의 지팡이', bonus: { int: 15, dex: 4 } } },
      },
      {
        bond: 8, province: 'inquisition', type: 'sabotage', target: 'church', title: '불탄 서고의 명령서',
        before: [['아스텔', '노트에 이상한 기록이 있었어요. 불타기 전날, 교단 심문관들이 마탑 서고를 드나들었다고.'], ['아스텔', '심문소 기록 보관소에 그날의 명령서가 있을 거예요.']],
        after: [['아스텔', '명령서를 찾았어요. 대신관의 인장이 찍혀 있네요.'], ['아스텔', '복수는 하지 않을 거예요. 하지만 잊지도 않을 거예요.']],
        reward: { stats: { int: 6, dex: 2 }, rep: 100, newTitle: '진실을 쥔 마도사' },
      },
      {
        bond: 14, province: 'manaspring', type: 'magic', enemy: '서리 트롤', title: '새 마탑의 초석',
        before: [['아스텔', '새 마탑을 세울 터를 찾았어요. 서리 변경의 고대 마력 샘이요.'], ['아스텔', '샘을 지키는 괴물들부터 정리해야겠죠.']],
        after: [['아스텔', '샘을 확보했어요. 이제 마탑을 세울 돈과… 후원자가 필요해요.']],
        choice: {
          prompt: '새 마탑의 후원자를 누구로 할까요?',
          options: [
            { label: '성광 교단과 협약 — 감시받는 대신 안전을', effects: { standing: { church: 25, cities: -5 } },
              after: [['아스텔', '교단이 마탑을 인정했어요. 다시는 불타지 않겠죠.']] },
            { label: '자유 도시 연맹의 후원 — 학문의 자유를', effects: { standing: { cities: 25, church: -20 } },
              after: [['아스텔', '자유 도시의 돈으로 마탑이 올라가요. 교단은 못마땅하겠지만요.']] },
          ],
        },
        reward: { stats: { int: 7 }, rep: 150, newTitle: '은빛 마탑의 대마도사', awaken: true },
      },
    ],
  },
  marisol: {
    name: '마리솔', hcls: 'corsair', cls: 'archer', title: '닻을 잃은 해적 선장', unlock: 4, level: 9, trait: 'captain', faction: null,
    look: { skin: '#c68a5c', hair: '#2b1d14', longHair: true },
    intro: [
      [null, '짠내 나는 외투를 걸친 여인이 주점 문을 발로 차고 들어옵니다.'],
      ['마리솔', '배는 가라앉았고 선원들은 오아시스 노예 시장으로 팔려 갔지. 남은 건 이 권총 한 자루와 화약 한 줌뿐이야.'],   // 화약 무기 영웅 (주인 12-05 「당연히 화약무기」)
      ['마리솔', '당분간 육지에서 일 좀 하자고. 보수만 확실하면 돼, 단장.'],
    ],
    chapters: [
      {
        bond: 3, province: 'oasis', type: 'rescue', target: 'cities', title: '흩어진 선원들',
        before: [['마리솔', '내 선원들이 오아시스 노예 시장에 있대. 자유 도시가 허가한 시장이지.'], ['마리솔', '선장이 선원을 버릴 순 없지. 데리러 가자.']],
        after: [['마리솔', '다 데려왔어. 한 놈도 빠짐없이.'], ['마리솔', '이건 우리 배의 나침반이야. 길을 잃지 않게 해 줄 거야.']],
        reward: { item: { base: 'amulet', name: '선장의 나침반', bonus: { dex: 9, int: 6, hp: 6 } } },
      },
      {
        bond: 8, province: 'port', type: 'sabotage', target: 'cities', title: '배를 가라앉힌 계약서',
        before: [['마리솔', '내 배를 가라앉힌 건 폭풍이 아니었어. 의회가 해상 독점을 위해 고용한 사략선이었지.'], ['마리솔', '의회 회관에 그 계약서가 있어. 빚은 갚아야겠지?']],
        after: [['마리솔', '계약서야. 의원 셋의 서명이 있어. 자, 이걸로 뭘 할까?']],
        choice: {
          prompt: '의회의 사략 계약서를 어떻게 할까요?',
          options: [
            { label: '항구에 공개한다 — 의회를 망신 주기', effects: { standing: { cities: -25, crown: 10, north: 5 } },
              after: [['마리솔', '선원들이 의회 앞에서 들고일어났어. 속이 다 시원하네!']] },
            { label: '의회와 거래한다 — 침묵의 대가로 금화', effects: { standing: { cities: 15 }, gold: 800 },
              after: [['마리솔', '복수보단 실리지. …그래도 새 배엔 {guild}의 깃발을 걸 거야.']] },
          ],
        },
        reward: { stats: { dex: 5, hp: 10 }, rep: 100, newTitle: '{guild}호의 선장' },
      },
    ],
    // 3장 (Antigravity A10, 주인 12-05 「켜」): 3장 판(rule 8 이상 영웅 개편 판, s.heroCh3 — Game.heroChapters)에서 이어진다. 보상 틀은 다른 영웅 3장과 같음 (스킬 강화 · 상한 60)
    ch3: {
      bond: 14, province: 'wreckisles', type: 'hunt', enemy: '바다뱀', title: '새 배의 용골',
      before: [['마리솔', '의회와 사략 계약서 결판을 낸 뒤로, 살아 돌아온 옛 선원들이 난파선 군도에서 쓸 만한 선체를 하나 찾아냈대.'], ['마리솔', '거대한 바다뱀이 암초 둘레를 휘감고 있다는데… 저놈만 치우면 진짜 {guild}호의 닻을 올릴 수 있어.']],
      after: [['마리솔', '바다뱀은 물 밑으로 쫓아냈고, 선원들이 뱃머리에 새 돛을 달았어!'], ['마리솔', '이제 이 배의 첫 항로를 정할 차례야. 단장, 우리 배 깃발을 어디로 향하게 할까?']],
      choice: {
        prompt: '새로 띄운 {guild}호의 첫 항로를 어떻게 정할까요?',
        options: [
          { label: '붉은 돛 형제단과 손을 잡는다 — 주인 없는 바다로', effects: { standing: { corsairs: 25, cities: -15 } },
            after: [['마리솔', '붉은 돛 선원들이 뱃고동으로 반겨 주는군. 의회 놈들 배가 좀 바빠지겠어!']] },
          { label: '세렌 항구의 자유 교역선을 호위한다 — 바다의 질서를', effects: { standing: { cities: 20, corsairs: -10 }, gold: 500 },
            after: [['마리솔', '의회엔 여전히 빚진 마음 없지만… 선원들 주머니 두둑해지는 길도 나쁘지 않지.']] },
        ],
      },
      reward: { stats: { dex: 6, hp: 10 }, rep: 150, newTitle: '바다를 되찾은 선장' },
    },
  },
  oswin: {
    name: '오스윈', hcls: 'fallencommander', cls: 'warrior', title: '몰락한 기사단장', unlock: 5, level: 10, trait: 'commander', faction: 'crown',
    look: { skin: '#e0ac7e', hair: '#c9c2b8', longHair: false },
    intro: [
      [null, '녹슨 갑옷의 노기사가 정중하게 고개를 숙입니다.'],
      ['오스윈', '북부 요새가 함락된 날, 나는 기사단과 이름을 함께 잃었네.'],
      ['오스윈', '자네 길드의 소문을 들었네. 남은 검을 의미 있는 곳에 쓰고 싶군.'],
    ],
    chapters: [
      {
        bond: 3, province: 'nfort', type: 'defense', enemy: '해골 병사', title: '북부 요새의 망령들',
        before: [['오스윈', '요새에서 죽은 내 기사들이 망령이 되어 떠돈다고 하네.'], ['오스윈', '그들을 편히 보내주는 게 단장으로서 내 마지막 의무일세.']],
        after: [['오스윈', '모두 잠들었네. 고맙네, 젊은 단장.'], ['오스윈', '이 갑옷은 요새 깃발 아래 묻혀 있던 것일세. 자네들이 쓰게.']],
        reward: { item: { base: 'plate', name: '기사단장의 백은 갑옷', bonus: { hp: 30, str: 6 } } },
      },
      {
        bond: 8, province: 'valen', type: 'siege', target: 'north', title: '배신의 성',
        before: [['오스윈', '요새가 함락된 날, 성문을 연 건 발렌 공작의 기사였네. 공작은 북부의 자치를 위해 왕국을 팔았지.'], ['오스윈', '그 기사가 아직 발렌 성에 있네. 진실을 들어야겠네.']],
        after: [['오스윈', '배신자를 붙잡았네. …자네가 정해 주게.']],
        choice: {
          prompt: '배신한 기사를 어떻게 할까요?',
          options: [
            { label: '왕에게 압송한다 — 반역을 고발', effects: { standing: { crown: 25, north: -30 }, relations: { 'crown|north': -30 } },
              after: [['오스윈', '반역의 증거가 왕궁에 닿았네. 이제 북부와 쉽게 화해하긴 어렵겠지.']] },
            { label: '용서하고 돌려보낸다 — 더 이상의 피는 없다', effects: { standing: { north: 20, crown: 5 }, relations: { 'crown|north': 20 } },
              after: [['오스윈', '…자네 말이 맞네. 복수는 죽은 기사들을 돌려주지 못하네.']] },
          ],
        },
        reward: { stats: { str: 4, hp: 20 }, rep: 120, newTitle: '{guild}의 기사단장' },
      },
    ],
    // 3장 (Antigravity A10, 주인 12-05 「켜」): 마리솔과 같이 3장 판에서
    ch3: {
      bond: 14, province: 'frost', type: 'defense', enemy: '데스 나이트', title: '마지막 겨울 파수',
      before: [['오스윈', '발렌 성의 진실을 마주한 뒤로, 오히려 마음이 가벼워졌네. 과거를 묻었으니 이제 앞을 지켜야지.'], ['오스윈', '서리 협곡 초소에 망자 기사 무리가 몰려든다는 소식이 왔네. 옛 기사단이 끝내지 못한 파수를, 이번엔 {guild}의 이름으로 완수하세.']],
      after: [['오스윈', '초소를 지켜 냈네. 찬 바람 속에서도 아무도 대열을 깨지 않았군.'], ['오스윈', '낡은 왕국 기사단의 군기를 꺼내 왔네. 이제 이 깃발을 어찌할지 자네가 말해 주게.']],
      choice: {
        prompt: '오스윈의 옛 기사단 군기를 어떻게 할까요?',
        options: [
          { label: '서리 협곡 초소에 꽂아 둔다 — 옛 동료들을 기리며', effects: { standing: { north: 20, crown: 10 } },
            after: [['오스윈', '북부 병사들이 깃발 앞에 검을 세우는군. 이제야 내 부하들이 편히 눈을 감겠네.']] },
          { label: '길드 회관에 걸고 새 맹세를 세운다 — 기사단장으로서', effects: { standing: { crown: 15 } },   // A10 안의 명성 +80 은 선택지 효과(applyEffects)에 명성 칸이 없어 뺐다
            after: [['오스윈', '왕관이 아니라 함께 피 흘린 동료들에게 바치는 맹세라… 노기사에게 더 바랄 게 없군.']] },
        ],
      },
      reward: { stats: { str: 5, hp: 20 }, rep: 150, newTitle: '불굴의 기사단장' },
    },
  },
};

// 영웅 풀 확장 (H3, docs/plans/2026-12-05_hero_rework.md §5.2 — 새 10명. 글·이름: Antigravity A10 docs/agents/reports/antigravity/a10/hero_pool.md).
// 영웅 개편 판(paceRule >= 4)에서 새 게임마다 뽑는 s.heroPool 에 들 때만 길드 접수대에 온다. 옛 판은 HERO_BASE_KEYS(지금 7명)만 돈다 (checkHeroes).
// 이름은 NAMES 밖 — 일반 대원 이름 예약(uniqueMercName)이 바뀌지 않게. 코드 키·그림 파일 이름은 그대로 (morga 키 = 마르바, hero_morga.png).
// A10 이 제안한 새 선택지(에스벤·이반·카르딘 3장)는 수치(평판·금화·난수)를 바꾸므로 넣지 않았다 — 글만 반영.
const HERO_BASE_KEYS = Object.keys(HEROES);
const HEROES_POOL = {
  torbi: {
    name: '토르비', hcls: 'frostshield', cls: 'warrior', title: '얼음 방패 처녀', unlock: 1, level: 3, trait: 'sturdy', faction: 'jarls',
    look: { skin: '#f5d6b8', hair: '#e8e4d8', longHair: true },
    intro: [[null, '둥근 방패를 등에 멘 북방 처녀가 문간에서 장화에 묻은 눈을 털어 냅니다.'], ['토르비', '얼음항 스카드에서 긴배를 타고 내려왔어. 방패벽에서 한 걸음도 밀려 본 적 없다.'], ['토르비', '남쪽 용병들은 겨울 없이도 잘 싸우나 보고 싶군. 앞줄은 내게 맡겨 둬.']],
    chapters: [
      { bond: 2, province: 'snowwolf', type: 'defense', enemy: '설인', title: '설랑 평원의 겨울 야영',
        before: [['토르비', '설랑 평원 야영지에 설인 무리가 내려왔대. 야를들은 긴배 수리로 손이 모자라고.'], ['토르비', '방패 두 겹만 세우면 설인 돌진쯤은 버틴다. 같이 가서 아이들을 지키자.']],
        after: [['토르비', '야영지는 무사해. 불씨도 꺼지지 않았고.'], ['토르비', '마을 대장장이가 서리 쇠를 두드려 만든 방패를 내어 주더군. 앞줄에서 요긴하게 쓰겠어.']],
        reward: { item: { base: 'plate', name: '서리 둥근방패', bonus: { hp: 20, str: 6 } } } },
      { bond: 4, province: 'skad', type: 'envoy', target: 'north', title: '얼음항의 맹세',
        before: [['토르비', '스카드 연회장에서 야를 연맹과 발렌 공작가 사절이 겨울 맹세를 새로 맺어.'], ['토르비', '남쪽에서 온 훼방꾼이 길을 끊으려 한다는군. 사절이 문턱을 넘을 때까지 지켜 줘.']],
        after: [['토르비', '맹세의 술잔은 무사히 돌았어. 이제 야를들이 우리 길드에 답례를 묻는군.']],
        choice: { prompt: '얼음항 연회장에 무엇을 남길까요?', options: [
          { label: '길드의 깃발을 건다 — 북방과 어깨를 나란히', effects: { standing: { jarls: 15, north: 15, crown: -10 } }, after: [['토르비', '깃발이 대들보에 걸렸어. 겨울이 와도 야를은 {guild}를 잊지 않을 거다.']] },
          { label: '품삯만 받는다 — 어느 깃발에도 매이지 않음', effects: { standing: { jarls: 10 }, gold: 300 }, after: [['토르비', '깔끔하군. 말보다 은화가 가벼운 법이지.']] } ] },
        reward: { stats: { str: 4, hp: 14 }, rep: 80, newTitle: '맹세의 방패' } },
      { bond: 8, province: 'icethrone', type: 'hunt', enemy: '서리 거인 왕', title: '침묵의 회랑을 지키는 자',
        before: [['토르비', '거인왕의 얼음 옥좌 앞 침묵의 회랑에 서리 거인 무리가 들이닥쳤대.'], ['토르비', '내 할머니가 평생 말없이 지키던 계단이야. 이번엔 내가 방패를 세울 차례다.']],
        after: [['토르비', '회랑에 다시 침묵이 내려앉았어.'], ['토르비', '할머니의 방패는 이제 내려놓아도 되겠군. 다음 방패벽은 {guild} 곁에 세우겠다.']],
        reward: { stats: { str: 5, hp: 18 }, rep: 150, newTitle: '옥좌의 방패지기' } },
    ],
  },
  haida: {
    name: '하이다', hcls: 'falconer', cls: 'archer', title: '초원 매사냥꾼', unlock: 1, level: 3, trait: 'hawkeye', faction: 'khan',
    look: { skin: '#c68a5c', hair: '#2b1d14', longHair: true },
    intro: [[null, '어깨에 회색 매를 얹은 초원 여인이 마른 풀냄새와 함께 주점에 들어섭니다.'], ['하이다', '바람초원에선 매가 먼저 길을 보고, 말발굽이 그 뒤를 따르지.'], ['하이다', '발이 무거운 돌집 용병들 사이에 길잡이가 필요할 텐데. 바람이 등 뒤에 있으니 값은 넉넉히 쳐 줘.']],
    chapters: [
      { bond: 2, province: 'nomadwell', type: 'escort', enemy: '사막 도적', title: '유목민 우물의 대상',
        before: [['하이다', '유목민의 우물가에선 칼을 뽑지 않는 게 법도인데, 사막 도적 놈들이 우물 길목을 막고 대상을 털고 있어.'], ['하이다', '소금 수레가 마르기 전에 뚫어 줘야 해. 내 매가 숨은 놈들부터 찾아 줄게.']],
        after: [['하이다', '수레가 무사히 우물에 닿았어. 금기를 어긴 놈들은 모래 바람 너머로 쫓아냈고.'], ['하이다', '대상 우두머리가 매 깃을 엮은 화살통을 건네더군. 이제 바람 방향을 더 멀리 읽을 수 있겠어.']],
        reward: { item: { base: 'bow', name: '매 깃 화살통', bonus: { dex: 12, hp: 6 } } } },
      { bond: 4, province: 'windsteppe', type: 'explore', enemy: '하피', title: '바람 언덕의 매 둥지',
        before: [['하이다', '바람 언덕 바위틈의 매 둥지에 남쪽에서 날아온 하피 무리가 덤벼들었대.'], ['하이다', '초원 전사들의 눈을 빼앗길 순 없지. 새끼들이 날기 전에 하피부터 몰아내자.']],
        after: [['하이다', '둥지를 지켜 냈어. 어린 매들이 벌써 바람을 타고 맴도는군.'], ['하이다', '하늘이 {guild}의 냄새를 기억했을 거야. 이제 어느 황야를 가도 길 잃을 일은 없다.']],
        reward: { stats: { dex: 5, hp: 8 }, rep: 80, newTitle: '바람의 길잡이', standing: { khan: 10 } } },
      { bond: 8, province: 'khanate', type: 'envoy', target: 'cities', title: '천막 도시의 교역 담판',
        before: [['하이다', '칸의 천막 도시에서 사막 교역소 통행세를 두고 자유 도시 사절과 담판이 열려.'], ['하이다', '양쪽 다 칼자루에 손을 얹고 있으니, 담판장 바깥을 우리 길드가 지켜 줘야 해.']],
        after: [['하이다', '피 한 방울 안 흘리고 말문이 트였어. 이제 마지막 저울추를 어느 쪽에 둘지 단장이 골라.']],
        choice: { prompt: '초원 교역로 담판에서 어느 쪽 손을 들어 줄까요?', options: [
          { label: '칸의 통행세를 인정한다 — 초원의 몫', effects: { standing: { khan: 25, cities: -15 } }, after: [['하이다', '초원 사람들이 말 등을 두드리며 웃는군. 바람은 언제나 네 등 뒤에 있을 거야.']] },
          { label: '자유 통행을 주선한다 — 대상의 길', effects: { standing: { cities: 20, khan: 5 } }, after: [['하이다', '칸은 수염을 씹겠지만, 장사꾼 수레가 늘면 초원도 손해는 아니지.']] } ] },
        reward: { stats: { dex: 6 }, rep: 150, newTitle: '칸의 매' } },
    ],
  },
  morga: {
    name: '마르바', hcls: 'bogwitch', cls: 'mage', title: '늪의 산파 마녀', unlock: 2, level: 4, trait: 'genius', faction: 'marsh',
    look: { skin: '#b8c8a0', hair: '#3b3346', longHair: true },
    intro: [[null, '젖은 망토에서 쌉쌀한 이끼차 냄새가 나는 노파가 조용히 의자를 끌어 앉습니다.'], ['마르바', '흑수 둥지에서 아이를 백은 받아 냈지. 독을 아는 손이어야 약도 달이는 법이란다.'], ['마르바', '너희 젊은이들도 다치면 데려오렴. 대신 늪의 물길이 마르지 않게 손 좀 보태 주고.']],
    chapters: [
      { bond: 2, province: 'drownedvil', type: 'magic', enemy: '늪 슬라임', title: '물에 잠긴 마을의 열병',
        before: [['마르바', '물에 잠긴 마을 우물에 늪 슬라임이 기어들어 아이들이 열병을 앓고 있단다.'], ['마르바', '약초만으론 뿌리를 못 뽑아. 늪의 탁한 덩어리부터 걷어 내고 오자꾸나.']],
        after: [['마르바', '우물이 맑아졌구나. 열이 내린 아이들이 다시 조개 시장으로 뛰어다니겠지.'], ['마르바', '이 뼈 피리는 스승님이 남긴 물건이다. 독기를 다스릴 때 내 곁에서 울려 주겠지.']],
        reward: { item: { base: 'staff', name: '갈대 뼈 피리', bonus: { int: 13, hp: 6 } } } },
      { bond: 4, province: 'fogwood', type: 'sabotage', target: 'church', title: '안개 숲의 화형대',
        before: [['마르바', '교단 심문관 무리가 순례자의 둑길을 넘어 안개 숲 어귀에 화형대를 세웠단다.'], ['마르바', '늪의 약초꾼들을 죄다 이단으로 몰아 불을 붙이려 해. 불길이 번지기 전에 무너뜨리자.']],
        after: [['마르바', '심문관들이 빈손으로 물러갔구나. 물 위에서 불을 피우면 안 된다는 걸 아직도 모르니.'], ['마르바', '물길이 {guild}의 발걸음을 기억할 게다. 이제 늪의 처방을 아낌없이 나누마.']],
        reward: { stats: { int: 5, hp: 8 }, rep: 80, newTitle: '늪의 대모', standing: { marsh: 10 } } },
      { bond: 8, province: 'blackwater', type: 'magic', enemy: '늪의 마녀', title: '비늘 둥지의 어긋난 비방',
        before: [['마르바', '오래전 같은 스승 아래서 약을 배우던 옛 동문이 원한에 눈이 멀어 둥지 물길에 독을 풀었단다.'], ['마르바', '마른 땅에 복수한다며 늪까지 썩히고 있어. 내 손으로 그 독을 잠재워야겠다.']],
        after: [['마르바', '…끝내 편히 눈을 감았구나. 남은 건 저 아이가 평생 적어 둔 비방서 한 권뿐이네.']],
        choice: { prompt: '독과 약이 함께 적힌 비방서를 어떻게 할까요?', options: [
          { label: '흑수 둥지 원로들에게 맡긴다', effects: { standing: { marsh: 20 } }, after: [['마르바', '그래, 늪의 것은 늪에 두어야지. 발밑이 단단하기를.']] },
          { label: '교단 구호소에 넘겨 독법만 태운다', effects: { standing: { church: 15, marsh: -15 } }, after: [['마르바', '둥지는 서운해하겠지만… 다시는 누군가 독에 미치지 않겠지.']] } ] },
        reward: { stats: { int: 6 }, rep: 150, newTitle: '흑수의 산파' } },
    ],
  },
  pio: {
    name: '피오', hcls: 'bountyhunter', cls: 'rogue', title: '현상금 사냥꾼', unlock: 2, level: 4, trait: 'lucky', faction: 'cities',
    look: { skin: '#e0ac7e', hair: '#8c5a2b', longHair: false },
    intro: [[null, '수배서 뭉치를 든 사내가 탁자 위에 구겨진 초상 한 장을 툭 내려놓습니다.'], ['피오', '이 얼굴 본 적 있어? 없으면 됐고. 난 돈 되는 목만 쫓는 현상금 사냥꾼, 피오다.'], ['피오', '계약금은 싸게 해 주지. 대신 수배범 떨어지면 현상금은 깔끔하게 반씩 나누는 거다.']],
    chapters: [
      { bond: 2, province: 'smugglers', type: 'raid', target: 'corsairs', title: '밀수꾼 부두의 수배범',
        before: [['피오', '세렌 의회가 큰돈을 건 흉악범이 밀수꾼 부두에 숨어들었어. 붉은 돛 놈들이 뒤를 봐주고 있지.'], ['피오', '배 띄우기 전에 오늘 밤 부두 창고를 덮치자. 몫은 두둑할 거야.']],
        after: [['피오', '깔끔하게 묶었어. 의회 현상금 증서도 문제없이 받아 냈고.'], ['피오', '이 낡은 가죽 묶음에 대륙 수배범 명단이 다 적혀 있어. 앞으로 큰 건 잡을 때 보탬이 될 거다.']],
        reward: { item: { base: 'leather', name: '수배서 묶음', bonus: { dex: 9, hp: 12 } } } },
      { bond: 4, province: 'verna', type: 'rescue', target: 'cities', title: '운하 도시의 빚 증서',
        before: [['피오', '베르나 운하 구역 의원이 내 동생을 빚 노예로 묶어 두고 사슬 시장으로 넘기려 해.'], ['피오', '평생 의회 돈 받고 일했는데 뒤통수를 치는군. 이번엔 현상금 대신 칼로 빚을 청산하자.']],
        after: [['피오', '동생은 무사히 배에 태워 보냈어. 빚 증서도 내 눈앞에서 찢어 버렸고.'], ['피오', '고맙다, 단장. 다음부턴 장부보다 사람을 먼저 보고 움직여야겠군.']],
        reward: { stats: { dex: 5, str: 3 }, rep: 80, newTitle: '빚 받는 자' } },
      { bond: 8, province: 'cursemarket', type: 'raid', target: 'clans', title: '저주 시장의 거액 수배',
        before: [['피오', '대륙에서 제일 비싼 현상금이 걸린 노예 사냥꾼 두목이 황야의 저주 시장에 숨었어.'], ['피오', '의회 놈들도 손을 뗀 물건이야. 이놈만 잡으면 빚 노예 몇십 명 몸값을 치르고도 남아.']],
        after: [['피오', '끝났어. 금화 자루가 묵직하군. 반은 약속대로 {guild} 몫이고, 내 몫은 단장 뜻에 따르지.']],
        choice: { prompt: '피오가 내민 거액의 현상금을 어떻게 쓸까요?', options: [
          { label: '길드 금고에 넣는다 — 약속은 약속', effects: { gold: 600 }, after: [['피오', '장사꾼답군. 덕분에 길드 살림이 넉넉해지겠어.']] },
          { label: '사슬 시장의 빚 노예들을 풀어 준다', effects: { standing: { cities: -10, clans: 15 } }, after: [['피오', '…동생 얼굴이 떠오르는군. 그래, 금화는 이럴 때 쓰는 거지.']] } ] },
        reward: { stats: { dex: 6 }, rep: 150, newTitle: '황야의 추적자' } },
    ],
  },
  isaac: {
    name: '이삭', hcls: 'battlemonk', cls: 'cleric', title: '전투 수도사', unlock: 3, level: 5, trait: 'blessed', faction: 'church',
    look: { skin: '#c68a5c', hair: '#2b1d14', longHair: false },
    intro: [[null, '굵은 쇠 염주를 손목에 감은 수도사가 합장하고 정중히 고개를 숙입니다.'], ['이삭 수사', '기도만으로 낫지 않는 상처가 있지요. 그때는 이 두 손이 먼저 앞장섭니다.'], ['이삭 수사', '수도원은 저를 담장 밖으로 보냈습니다. 길드와 함께 걸으며 빛의 쓰임을 배우겠습니다.']],
    chapters: [
      { bond: 2, province: 'pilgrimroad', type: 'escort', enemy: '산적', title: '순례자의 길 호위',
        before: [['이삭 수사', '순례자의 길 여관 너머에 산적 무리가 진을 치고 늙은 순례자들을 가로막고 있습니다.'], ['이삭 수사', '심문관들은 성전 준비로 바빠 거들떠보지 않더군요. 우리가 직접 길을 열어 드립시다.']],
        after: [['이삭 수사', '순례자 전원이 무사히 성광령 문턱을 넘었습니다. 다친 분들도 모두 돌보았고요.'], ['이삭 수사', '떠나며 원장님께 받은 쇠 염주입니다. 이제야 제 손에 온전히 익은 듯합니다.']],
        reward: { item: { base: 'mace', name: '고행의 쇠 염주', bonus: { str: 8, int: 8 } } } },
      { bond: 4, province: 'archive', type: 'explore', enemy: '망령', title: '수도원 서고의 잠든 수사들',
        before: [['이삭 수사', '수도원 서고 아래 봉인 서가에서 옛 수사들의 망령이 깨어나 사서들이 들어가지 못합니다.'], ['이삭 수사', '함부로 태워 버리기 전에 우리가 들어가 망령들을 기도로 달래 보겠습니다.']],
        after: [['이삭 수사', '다들 평온히 눈을 감으셨습니다. 먼지 쌓인 서가엔 찢긴 옛 경전 조각이 남아 있더군요.'], ['이삭 수사', '무엇이 적혀 있었는지는 알 수 없으나, 그분들이 끝까지 지키려 한 자비만은 제 마음에 새겼습니다.']],
        reward: { stats: { int: 4, hp: 12 }, rep: 80, newTitle: '서고의 수호자' } },
      { bond: 8, province: 'sanctum', type: 'envoy', target: 'crown', title: '대성당 공의회의 부름',
        before: [['이삭 수사', '성광 대성당에서 동진 협약 이후의 수도원 자치를 두고 공의회가 열립니다.'], ['이삭 수사', '왕국 원정대와 강경파 사제들 사이에서 작은 수도원들의 목소리가 묻히려 합니다. 곁에 서 주십시오.']],
        after: [['이삭 수사', '공의회가 마침표를 찍었습니다. 단장님, 교단의 내일을 어느 길에 맡기시겠습니까?']],
        choice: { prompt: '대성당 공의회에서 어느 쪽 개혁안을 지지할까요?', options: [
          { label: '수도원 개혁파 — 안에서부터 자비를 되찾는다', effects: { standing: { church: 20 } }, after: [['이삭 수사', '더디더라도 스스로 바로 서는 길이 옳겠지요. 함께해 주셔서 감사합니다.']] },
          { label: '왕국의 감독을 수용한다 — 권력의 폭주를 막는다', effects: { standing: { crown: 20, church: -10 } }, after: [['이삭 수사', '…바깥의 눈이 있어야 겸손을 지킬 수 있는 때도 있겠지요.']] } ] },
        reward: { stats: { int: 5, hp: 12 }, rep: 150, newTitle: '공의회의 수사' } },
    ],
  },
  belok: {
    name: '벨로크', hcls: 'harpooner', cls: 'warrior', title: '작살 사냥꾼', unlock: 3, level: 5, trait: 'brave', faction: 'corsairs',
    look: { skin: '#8d5a3b', hair: '#1b1420', longHair: false },
    intro: [[null, '소금기와 고래 기름 냄새를 풍기는 거한이 긴 작살을 벽에 세워 둡니다.'], ['벨로크', '난파선 군도에서 바다뱀 아가리에 작살을 꽂던 벨로크다. 뭍 괴물이라고 별다를까.'], ['벨로크', '붉은 돛 형제단은 날 내쫓았어. 이유는 묻지 말고, 당장 쓸 만한 앞줄 자리나 내줘.']],
    chapters: [
      { bond: 2, province: 'harpyrock', type: 'hunt', enemy: '하피', title: '하피 바위섬의 어선',
        before: [['벨로크', '하피 바위섬에서 하피 떼가 붉은 돛 어선들 돛을 찢고 선원들을 낚아채 가고 있어.'], ['벨로크', '형제단이 날 내쫓았어도 어부들이야 무슨 죄냐. 작살로 하늘에서 끌어내려 주자.']],
        after: [['벨로크', '바위섬이 조용해졌군. 어선들이 다시 그물을 던진다.'], ['벨로크', '이 고래 작살은 아버지가 물려준 거야. 이제 녹을 닦아 제대로 써 볼 때가 됐군.']],
        reward: { item: { base: 'sword', name: '고래 작살', bonus: { str: 12, hp: 10 } } } },
      { bond: 4, province: 'wreckisles', type: 'explore', enemy: '리자드맨', title: '난파선 군도의 항해일지',
        before: [['벨로크', '내가 형제단에서 쫓겨난 건, 세렌 사략선에 배 위치를 팔았다는 누명 때문이야.'], ['벨로크', '그날 가라앉은 선장 배가 난파선 군도에 걸려 있대. 선실의 항해일지만 찾으면 결백이 풀린다.']],
        after: [['벨로크', '찾았다… 젖어 번졌지만 선장 서명이 또렷해. 배를 판 건 갑판장 놈이었군.'], ['벨로크', '형제단 놈들 얼굴에 이 일지를 들이밀 날이 머지않았어. 고맙다, 단장.']],
        reward: { stats: { str: 5, hp: 12 }, rep: 80, newTitle: '돌아온 작살꾼' } },
      { bond: 8, province: 'redsail', type: 'envoy', target: 'cities', title: '기운 닻 주막의 심판',
        before: [['벨로크', '붉은 돛 항 주막 「기운 닻」에서 형제단 선장들이 내 일지를 두고 심판을 열어.'], ['벨로크', '세렌 사략선 놈들이 그 틈에 항구 어귀를 노린다는군. 심판이 끝날 때까지 앞바다를 막아 줘.']],
        after: [['벨로크', '누명은 벗었고, 형제단이 내 몫의 붉은 돛을 다시 내어 주겠대. 단장, 내가 어디에 닻을 내릴까?']],
        choice: { prompt: '누명을 벗은 벨로크에게 어떤 길을 권할까요?', options: [
          { label: '형제단과 화해한다 — 붉은 돛의 이름을 되찾기', effects: { standing: { corsairs: 25, cities: -10 } }, after: [['벨로크', '형제들이 잔을 부딪치는군. 그래도 내 작살은 끝까지 {guild} 갑판에 걸어 두겠다.']] },
          { label: '바다를 놓아주고 길드에 남는다', effects: { standing: { cities: 10 } }, after: [['벨로크', '짠바람이 그립긴 하겠지. 허나 이제 여기가 내 배다.']] } ] },
        reward: { stats: { str: 6, hp: 14 }, rep: 150, newTitle: '작살의 형제' } },
    ],
  },
  esben: {
    name: '에스벤', hcls: 'runecarver', cls: 'mage', title: '설원 룬 새김꾼', unlock: 4, level: 7, trait: 'northknight', faction: 'north',
    look: { skin: '#f5d6b8', hair: '#c9c2b8', longHair: true },
    intro: [[null, '작은 끌로 돌판에 푸른 선을 새기던 젊은이가 조용히 고개를 듭니다.'], ['에스벤', '겨울문 요새의 수호 룬은 우리 집안이 삼 대째 새겨 왔습니다. 그 문이 한 번 무너졌지요.'], ['에스벤', '다시는 갈라지지 않을 옛 룬을 찾고 있습니다. 용병단과 함께라면 북부 너머까지 닿을 수 있겠지요.']],
    chapters: [
      { bond: 2, province: 'frostpass', type: 'defense', enemy: '서리 트롤', title: '서리 고개의 룬 기둥',
        before: [['에스벤', '서리 고개 초소 옆의 룬 기둥을 서리 트롤 무리가 바위로 깨부수고 있습니다.'], ['에스벤', '기둥이 무너지면 겨울바람과 마물이 공작령으로 쏟아집니다. 끌을 쥘 시간만 벌어 주십시오.']],
        after: [['에스벤', '틈새를 다시 새겨 넣었습니다. 기둥이 푸른빛을 되찾았군요.'], ['에스벤', '떨어져 나온 기둥 조각을 다듬어 돌판을 만들었습니다. 전장에서 결계를 펼칠 때 큰 힘이 될 겁니다.']],
        reward: { item: { base: 'amulet', name: '서리 룬 돌판', bonus: { int: 10, hp: 12 } } } },
      { bond: 4, province: 'blizzard', type: 'explore', enemy: '설인', title: '눈보라 해안의 거인 룬',
        before: [['에스벤', '눈보라 해안 절벽 동굴에 거인 시대에 새겨진 옛 방어 룬이 남아 있다는 기록을 찾았습니다.'], ['에스벤', '설인 무리가 굴 어귀를 막고 있으니, 제가 탁본을 뜰 수 있게 길을 열어 주십시오.']],
        after: [['에스벤', '읽어 냈습니다… 우리 집안 룬보다 훨씬 오래되고 정교한 획이군요.'], ['에스벤', '얼음 옥좌의 침묵을 지키던 옛 장인들의 솜씨입니다. 이 문양이라면 겨울문을 다시 세울 수 있습니다.']],
        reward: { stats: { int: 5, hp: 10 }, rep: 100, newTitle: '옛 룬을 읽는 자' } },
      { bond: 8, province: 'nfort', type: 'defense', enemy: '데스 나이트', title: '겨울문의 새 각인',
        before: [['에스벤', '마침내 겨울문 성벽에 새 룬을 새길 때입니다. 하지만 망령 기사들이 문턱을 막아섰군요.'], ['에스벤', '마지막 획을 그을 때까지 단 한 발자국도 성문 안으로 들이지 말아 주십시오.']],
        after: [['에스벤', '새 룬이 성벽 전체에 번졌습니다.'], ['에스벤', '거인 시대의 획을 이어 새겼으니, 이번엔 갈라지지 않을 겁니다. 집안의 한이 풀렸습니다.']],
        reward: { stats: { int: 6 }, rep: 150, newTitle: '겨울문의 룬 장인', standing: { north: 15 } } },
    ],
  },
  ophil: {
    name: '오필', hcls: 'alchemist', cls: 'cleric', title: '궁정 연금술사', unlock: 4, level: 7, trait: 'genius', faction: 'crown',
    look: { skin: '#f2c9a0', hair: '#8c2f2f', longHair: false },
    intro: [[null, '유리병이 짤랑거리는 가죽 가방을 멘 사내가 그을린 코안경을 고쳐 씁니다.'], ['오필', '왕궁 연금술사 자리를 그만뒀습니다. 정확히는… 실험실 지붕이 날아간 뒤 쫓겨났지요.'], ['오필', '치료약도 일품입니다. 폭약만큼 화려하진 않지만, 용병단 목숨 줄을 늘리는 데는 최고일 겁니다.']],
    chapters: [
      { bond: 2, province: 'kingsmine', type: 'magic', enemy: '가고일', title: '룬석 광산의 가고일',
        before: [['오필', '왕립 룬석 광산 깊숙한 갱도에 가고일 떼가 눌러앉아 룬석 가루를 구할 길이 막혔습니다.'], ['오필', '돌덩이를 깨는 데는 제 신형 연금 폭약이 제격이지요. 갱도가 무너지지 않게만 엄호해 주십시오.']],
        after: [['오필', '훌륭합니다! 갱도는 멀쩡하고 가고일만 말끔히 부서졌군요.'], ['오필', '광산장이 답례로 방화 가죽 연금 가방을 내어 주었습니다. 이제 약병이 깨질 걱정은 없겠네요.']],
        reward: { item: { base: 'amulet', name: '황실 연금 가방', bonus: { int: 11, dex: 5 } } } },
      { bond: 4, province: 'royal', type: 'sabotage', target: 'crown', title: '왕궁 실험실의 바꿔치기',
        before: [['오필', '제가 쫓겨난 그 폭발 사고, 계산을 열 번 다시 해도 제 실수가 아니었습니다.'], ['오필', '왕궁 지하수로 옆 약재 창고에 그날 반출 장부가 있습니다. 누가 제 약병을 바꿨는지 확인해야겠습니다.']],
        after: [['오필', '역시나! 선임 궁정 마법사가 제 진정제 대신 유황 가루를 바꿔 넣었더군요.'], ['오필', '누명은 벗었습니다. 당장 궁정에 돌아갈 생각은 없지만… 속은 시원하군요.']],
        reward: { stats: { int: 5, dex: 3 }, rep: 100, newTitle: '누명을 벗은 연금술사' } },
      { bond: 8, province: 'lightfield', type: 'magic', enemy: '리치의 망령', title: '빛의 들판의 해독제',
        before: [['오필', '빛의 들판 야영지에 리치의 망령이 흩뿌린 독기가 번져 병사들이 쓰러지고 있습니다.'], ['오필', '밤새 완성한 해독제를 뿌릴 차례입니다. 망령을 붙잡아 주시면 제가 들판 전체를 정화하겠습니다.']],
        after: [['오필', '해독제가 완벽히 들었습니다! 자, 이 제조법을 어느 쪽에 맡겨 두는 게 좋을까요?']],
        choice: { prompt: '오필의 역병 해독제 제조법을 어디에 맡길까요?', options: [
          { label: '왕실 약방에 기증한다 — 정식 복권', effects: { standing: { crown: 20 } }, after: [['오필', '궁정이 다시 저를 부르는군요. 물론 현장 연구는 계속 {guild}에서 할 겁니다.']] },
          { label: '교단 구호소에 나눈다 — 순례자와 빈민을 위해', effects: { standing: { church: 20, crown: -5 } }, after: [['오필', '금화는 덜 들어오겠지만, 덕분에 훨씬 많은 이가 아침을 맞겠지요.']] } ] },
        reward: { stats: { int: 6 }, rep: 150, newTitle: '역병을 끈 연금술사' } },
    ],
  },
  ivan: {
    name: '이반', hcls: 'whiteblade', cls: 'warrior', title: '백발 검객', unlock: 5, level: 10, trait: 'warcry', faction: null,
    look: { skin: '#e0ac7e', hair: '#e8e4d8', longHair: true },
    intro: [[null, '긴 백발을 질끈 묶은 사내가 이 빠진 장검을 무릎 위에 가로로 눕힙니다.'], ['이반', '평생 백 번 결투해 아흔아홉 번 이겼다. 유일하게 내 칼을 꺾은 사내가 아직 이 대륙 어딘가에 살아 있지.'], ['이반', '그자를 다시 만날 때까지 너희 길드의 칼이 되어 주마. 값비싼 치장은 필요 없다.']],
    chapters: [
      { bond: 2, province: 'giantbarrow', type: 'hunt', enemy: '오크', title: '거인 무덤의 검투사들',
        before: [['이반', '거인 무덤 골짜기 문지기 비석 앞에 이름난 오크 검투사 무리가 진을 쳤다는군.'], ['이반', '칼끝이 무뎌지기 전에 몸 좀 풀어야겠다. 단장, 구경꾼 노릇 말고 같이 칼을 맞대 보지.']],
        after: [['이반', '묵직한 솜씨들이었어. 오래간만에 팔이 제대로 풀렸군.'], ['이반', '이 이 빠진 검은 그날 패배의 흔적이다. 숫돌에 새로 갈았으니 이제 {guild}를 위해 휘두르마.']],
        reward: { item: { base: 'sword', name: '이 빠진 명검', bonus: { str: 14, hp: 10 } } } },
      { bond: 4, province: 'burning', type: 'raid', target: 'clans', title: '불타는 성채의 검객',
        before: [['이반', '오래전 나를 꺾었던 검객이 불타는 성채에서 부족 전사들을 가르친다는 소문이 들렸어.'], ['이반', '성채 문턱을 넘어 확인해야겠다. 거짓 소문이라도 내 눈으로 봐야 직성이 풀려.']],
        after: [['이반', '그자는 이미 떠났고, 그자의 칼법을 배운 제자만 남아 있더군.'], ['이반', '남쪽 소금 평원으로 갔다고 했다. 이제 정말 마지막 결투가 멀지 않았어.']],
        reward: { stats: { str: 5, dex: 4 }, rep: 120, newTitle: '검흔을 쫓는 자' } },
      { bond: 8, province: 'saltflat', type: 'hunt', enemy: '모래 폭군', title: '소금 평원의 백 한 번째 결투',
        before: [['이반', '그자가 소금 평원에서 날뛰는 모래 폭군을 혼자 베겠다고 나섰다는군.'], ['이반', '짐승 손에 죽게 둘 수는 없지. 모래 폭군부터 베어 내고, 내 백 한 번째 승부를 치르겠다.']],
        after: [['이반', '…이겼다. 허나 마주 선 그자도 나처럼 머리가 하얗더군.'], ['이반', '낡은 승부는 여기서 끝났다. 이제 내 칼은 온전히 {guild}의 것이다.']],
        reward: { stats: { str: 6, hp: 12 }, rep: 150, newTitle: '백 한 번째 결투' } },
    ],
  },
  kardin: {
    name: '카르딘', hcls: 'dragonhunter', cls: 'archer', title: '잿빛 용 사냥꾼', unlock: 5, level: 10, trait: 'hawkeye', faction: null,
    look: { skin: '#a8764e', hair: '#5c606a', longHair: false },
    intro: [[null, '화산재 냄새가 밴 잿빛 외투의 사냥꾼이 무거운 용뼈 쇠뇌를 탁자에 내려놓습니다.'], ['카르딘', '와이번은 서른 마리째 잡았다. 허나 진짜 용은 아직 한 마리도 쓰러뜨리지 못했지.'], ['카르딘', '잔챙이 잡는 데는 흥미 없다. 언젠가 산맥의 큰 놈을 노릴 길드라면, 같이 가 주지.']],
    chapters: [
      { bond: 2, province: 'wyverncliff', type: 'hunt', enemy: '와이번', title: '와이번 절벽의 서른한 번째',
        before: [['카르딘', '와이번 절벽에 덩치 큰 새 무리가 둥지를 틀어 등뼈 산맥 길목이 끊겼다더군.'], ['카르딘', '내 서른한 번째 사냥감이다. 놈들이 날아오르기 전에 시위를 당길 자리만 잡아 줘.']],
        after: [['카르딘', '서른한 마리째. 날개 힘줄이 유난히 질기더군.'], ['카르딘', '첫 와이번 뼈를 깎아 만든 내 쇠뇌다. 시위를 새로 매었으니 이제 더 두꺼운 비늘도 뚫을 거야.']],
        reward: { item: { base: 'bow', name: '용뼈 쇠뇌', bonus: { dex: 14, str: 6 } } } },
      { bond: 4, province: 'lavacave', type: 'explore', enemy: '가고일', title: '용암 동굴의 붉은 비늘',
        before: [['카르딘', '용암 동굴 입구에서 팔뚝만 한 붉은 비늘 조각이 나왔다는 소식을 들었어.'], ['카르딘', '와이번 비늘인지, 아니면 잿불 요람에서 흘러나온 진짜인지 확인해야 해. 가고일부터 치우자.']],
        after: [['카르딘', '틀림없다. 쇠를 대도 흠집 하나 안 나는 진짜 고룡의 비늘이야.'], ['카르딘', '놈은 아직 잠들어 있을 뿐 죽지 않았다. 이제 내 사냥은 진짜 시작이다.']],
        reward: { stats: { dex: 5, hp: 10 }, rep: 120, newTitle: '비늘을 쫓는 자' } },
      { bond: 8, province: 'obsidian', type: 'hunt', enemy: '고블린 왕', title: '흑요석 광산의 화살촉',
        before: [['카르딘', '강철 촉으론 고룡 비늘에 흠집도 못 낸다. 흑요석 광산 최상급 원석이 필요해.'], ['카르딘', '마침 고블린 왕 무리가 광산 갱도를 점거하고 있더군. 광산을 비우고 원석을 챙기자.']],
        after: [['카르딘', '흑요석 촉 백 발을 깎았어. 이제 산맥이 불을 뿜는 날이 와도 우리 화살촉은 부러지지 않는다.']],
        reward: { stats: { dex: 6, str: 3 }, rep: 150, newTitle: '용을 겨눈 사냥꾼' } },
    ],
  },
};
Object.assign(HEROES, HEROES_POOL);

// ───────── 최종 결전 사천왕 (paceRule >= 4 판, docs/plans/2026-12-05_final_battle_four_kings.md §5) ─────────
// 자리(1–4)마다 역할이 정해져 있고, 재앙은 이름·그림(기존 적 그림 mon)만 바꾼다. 이름·칭호·한마디는 Antigravity A9 (아래 KINGS).
//   arch: 간부 능력치 틀 (js/stats.js ARCH) · p: 간부 전투 패시브 · elite: 휘하 정예 4명을 고르는 규칙 (재앙 괴물 목록에서)
const KING_ROLES = [
  { key: 'vanguard', name: '선봉', arch: 'armored', elite: ['melee', 'melee', 'melee', 'melee'],
    p: { name: '선봉의 방벽', role: '단단한 앞줄', act: 1, desc: '10초마다 반경 30 적 3초 도발; 무리 받는 피해 -8%', taunt: { r: 30, dur: 3, every: 10 }, aura: [{ r: 'group', dr: 0.08 }] } },
  { key: 'brute', name: '맹장', arch: 'brute', elite: ['melee', 'melee', 'big', 'any'],
    p: { name: '맹장의 돌격', role: '돌격·광역', act: 1, desc: '시작 6초 공격 +30%; 처치마다 공격 +8% (3번)', opening: { dur: 6, atk: 0.3 }, onKill: { atk: 0.08, max: 3 } } },
  { key: 'hexer', name: '주술', arch: 'caster', elite: ['caster', 'caster', 'melee', 'melee'],
    p: { name: '주술의 저주', role: '원거리·약화', desc: '반경 50 적 공격 -12%', debuff: { r: 50, atk: 0.12 } } },
  { key: 'hunter', name: '사냥꾼', arch: 'beast', elite: ['fast', 'fast', 'fast', 'fast'],
    p: { name: '사냥꾼의 이빨', role: '뒷줄 노림·출혈', act: 1, desc: '적 후열을 노린다; 맞힌 적 출혈(초당 ×0.25, 4초, 2번 쌓임)', prefer: 'back', onHit: { dot: [0.25, 4, 2] } } },
];
// 재앙마다 간부 넷 (자리 순서). mon: 쓸 기존 적 그림 (ENEMIES — 보스가 아닌 것). name 이 없으면 「<재앙 짧은 이름>의 <자리>」.
// 휘하 정예는 그 재앙의 괴물 목록(FACTIONS[cal].monsters)에서 고른다
// 이름·칭호·한마디: Antigravity A9 (docs/agents/reports/antigravity/a9/four_kings.md). 글만 — 수치·난수 순서는 그대로.
//   say: { before: [각개 전투 전 둘], down: 쓰러질 때, join: 이겨서 재앙 쪽에 합류할 때 }. 문장 부호 「」 없이 담는다.
//   art: A9 가 고른 그림 (재앙 괴물 목록). 지금 mon 은 그 그림이 아직 없어서 쓰는 자리 채움 그림 — 그림이 오면 mon 을 바꾼다 (blight·deep)
const KINGS = {
  beasts: [
    { mon: '가고일', name: '카르곤', title: '재의 방벽',
      say: { before: ['돌과 재로 쌓은 문을 네 칼로 열겠다더냐.', '한 걸음도 넘기지 않고 여기서 태워 주마.'], down: '…바위가 식는군… 허나 요람의 불은 꺼지지 않는다…', join: '막아설 자가 사라졌으니 이제 왕의 곁을 지키러 간다.' } },
    { mon: '숲 트롤', name: '드루그', title: '불씨의 도끼',
      say: { before: ['뜨거운 재가 될 때까지 갑옷째로 짓뭉개 주마!', '작은 쇠막대 따위로 내 돌진을 막아 보아라!'], down: '…뜨거운 피가 식는다… 크으, 아직 덜 부쉈는데…', join: '약한 놈들을 치웠으니 이제 왕 앞에서 날뛰어 주마!' } },
    { mon: '와이번', name: '바르사', title: '유황의 숨결',
      say: { before: ['유황 숨결 한 모금이면 네 검 끝도 무뎌진다.', '재가 폐를 채우기 전에 무릎 꿇는 편이 나으리라.'], down: '…날개가… 잿더미 아래로 가라앉는구나…', join: '연기가 길을 열었으니 고룡의 하늘 아래로 돌아간다.' } },
    { mon: '하피', name: '세리나', title: '잿불의 발톱',
      say: { before: ['앞줄 뒤에 숨은 붉은 피 냄새가 여기까지 난다!', '하늘을 보지 않은 대가를 발톱으로 치러라!'], down: '…날갯짓이 멎는다… 이런 뭍벌레들 손에…', join: '사냥을 마쳤으니 다음 먹이는 왕의 발밑에서 고르마.' } },
  ],
  demons: [
    { mon: '데스 나이트', name: '말코르', title: '서약의 방벽',
      say: { before: ['옛 맹세를 늪 밑에 묻고 검은 문을 지키러 나왔다.', '내 방패를 넘기 전에는 마왕의 그림자도 못 본다.'], down: '…갑옷이 무너지는군… 그래도 문은 이미 열렸다…', join: '서약을 지켰으니 이제 주군의 어좌 앞을 막아 서리라.' } },
    { mon: '마족 전사', name: '자르가스', title: '유황의 대검',
      say: { before: ['약해 빠진 산 자들을 한 칼에 늪 밑으로 처박아 주마!', '문 너머에서 가져온 유황 불맛을 온몸으로 받아 보아라!'], down: '…흥, 꽤 날카로운 칼이군… 허나 문 너머엔 백 배가 더 있다…', join: '몸풀기도 안 됐으니 마왕님의 발밑에서 나머지를 찢어 주마!' } },
    { mon: '리치의 망령', name: '베스페라', title: '어둠의 촛불',
      say: { before: ['등불을 끄고 어둠을 마시면 팔의 힘이 곧 빠져나가리라.', '거꾸로 된 기도가 너희 칼날을 무디게 만들 것이다.'], down: '…촛불이 꺼지는구나… 허나 재 속에 남은 심지는 길다…', join: '기도가 이루어졌으니 마왕의 어좌에 검은 빛을 바치리라.' } },
    { mon: '지옥견', name: '그라울', title: '늪의 이빨',
      say: { before: ['그르르… 뒤편의 약한 살냄새가 짙구나.', '안개 속에서 물린 상처는 결코 아물지 않는다!'], down: '…끼잉… 불꽃이 진흙에 꺼지는군…', join: '피맛이 좋았으니 이제 주군의 사냥터로 달려가마!' } },
  ],
  dead: [
    { mon: '데스 나이트', name: '토르발드', title: '겨울의 방패',
      say: { before: ['겨울 파수를 마치고 이제 얼음 왕의 성벽으로 섰다.', '차가운 방패 앞에서 네 온기를 모두 내놓아라.'], down: '…드디어… 긴 겨울 파수가 끝나는구나…', join: '산 자를 물리쳤으니 얼음 왕관 아래 내 자리를 지키러 간다.' } },
    { mon: '구울', name: '스카르', title: '설원의 아귀',
      say: { before: ['따뜻한 살과 뼈를 남김없이 물어뜯어 주마!', '얼어붙기 전에 내 쇠사슬 아래로 기어들어 와라!'], down: '…배가… 아직 고픈데… 얼어붙는군…', join: '배불리 먹었으니 얼음 왕의 잔치에서 더 큰 먹이를 뜯으마!' } },
    { mon: '얼음 리치', name: '모르벤', title: '제단의 서리',
      say: { before: ['끝나지 않는 겨울 속에서 네 손끝부터 차갑게 굳어 가라.', '검은 제단의 냉기 앞에서 살아 숨 쉬는 힘은 허상이다.'], down: '…서리가 녹는군… 허나 묘지는 아직 차갑다…', join: '산 자의 맥박을 멎게 했으니 왕의 옥좌에 서리를 바치러 간다.' } },
    { mon: '서리 망령', name: '시그룬', title: '눈보라의 칼',
      say: { before: ['등 뒤로 스미는 눈보라 속에서 네 숨결을 얼려 주마.', '눈보라 속에선 누구도 뒤를 지켜 주지 못한다.'], down: '…따뜻한 바람이… 드디어 눈보라가 그치는군…', join: '뒷줄을 모두 식혔으니 이제 왕의 발밑으로 바람을 몰고 간다.' } },
  ],
  blight: [
    { mon: '가고일', art: '뒤틀린 나무정령', name: '울그모스', title: '부패의 옹이',
      say: { before: ['도끼를 든 작은 손들이 감히 내 껍질을 긁겠다더냐.', '뿌리를 뽑기 전엔 한 발짝도 그루터기로 못 간다.'], down: '…옹이가 갈라진다… 허나 땅 밑의 뿌리는 아직 깊다…', join: '숲의 침입자를 꺾었으니 모르그라스의 밑동으로 돌아간다.' } },
    { mon: '숲 트롤', name: '그로탁', title: '독버섯의 힘',
      say: { before: ['나무도 뼈도 한꺼번에 부러뜨려 숲의 거름으로 만들마!', '붉은 독버섯이 피어오르는 통에 갑옷째로 짓눌러 주마!'], down: '…버섯이… 짓밟혔어… 힘, 힘이 빠진다…', join: '앞길을 다 쓸었으니 이제 썩은 뿌리 곁에서 더 크게 부순다!' } },
    { mon: '와이번', art: '포자 괴물', name: '멜리안', title: '독기의 포자',
      say: { before: ['썩은 잎이 새 숲을 먹이듯 네 기력부터 땅에 내려놓아라.', '포자를 들이마신 순간, 너희 검엔 이미 녹이 슬었다.'], down: '…바람이 멎는구나… 허나 흩어진 씨앗은 땅에 남는다…', join: '시든 자들을 몰아냈으니 그루터기의 숨결을 지키러 간다.' } },
    { mon: '거대 거미', name: '실크라스', title: '덩굴의 독니',
      say: { before: ['쉬익… 가시 덤불 뒤에서 네 목덜미가 훤히 보인다.', '거미줄에 걸린 뒤엔 발버둥 칠수록 피만 흐를 뿐이다.'], down: '…다리가… 접힌다… 덤불 속으로… 돌아가야…', join: '실을 끊어 냈으니 다음 사냥감은 뿌리 아래로 끌어오마.' } },
  ],
  deep: [
    { mon: '데스 나이트', art: '심해 어인', name: '코랄론', title: '암초의 방패',
      say: { before: ['파도를 막아선 돌방벽 따위, 내 껍질보다 무르다.', '암초 앞에서 부서져 바다가 거두는 몫이 되어라.'], down: '…갑각이 갈라진다… 깊은 물이… 다시 나를 부른다…', join: '뭍의 방패를 꺾었으니 가라앉은 왕의 앞길을 열러 간다.' } },
    { mon: '리자드맨', art: '바다뱀', name: '드라칼', title: '해일의 비늘',
      say: { before: ['배도 성벽도 한 번에 꺾어 검은 바닷속에 가라앉히마!', '차오르는 해일과 함께 내 꼬리 아래서 뼈째로 부서져라!'], down: '…비늘이 찢어지는군… 물길이… 잦아든다…', join: '해일이 뭍을 삼켰으니 왕의 파도 앞에 서러 돌아간다!' } },
    { mon: '서리 망령', art: '세이렌', name: '네리사', title: '종소리의 노래',
      say: { before: ['물속 종소리 가락을 들으면 검 쥔 팔의 힘이 풀리리라.', '귀를 막아도 파도의 박자가 네 심장을 늦추고 말 것이다.'], down: '…노래가… 물거품으로 흩어지는구나…', join: '합창을 이어 가려 가라앉은 왕의 곁으로 돌아간다.' } },
    { mon: '구울', art: '익사자', name: '바르쿠스', title: '난파의 갈고리',
      say: { before: ['마른 땅에 선 놈들… 갈고리로 바다 밑까지 끌어내려 주마.', '뒤돌아볼 틈도 없이 그물과 쇠갈고리가 네 발목에 닿았다.'], down: '…줄이 끊어지는군… 다시 바닥으로 가라앉는가…', join: '월척을 낚았으니 다음 사냥은 왕의 발밑에서 시작하마.' } },
  ],
};
// 재앙 수장의 토벌전 한마디 (A9 §6 — A8 의 깨어날 때·일반 전투 한마디와 따로): alone 간부 0명 합류 · with 간부가 곁에 섰을 때 · down 쓰러질 때
const KING_RAID_SAY = {
  beasts: { alone: '내 앞길을 막던 것들을 모두 태워 버렸느냐? 좋다, 마지막 재는 내가 직접 흩어 주마!', with: '불꽃의 권속들이 내 날개 아래 모였다! 잿불 요람이 너희 무덤이 되리라!', down: '…천 년을 견딘 불꽃이… 이 작은 쇠붙이들 앞에서 꺼지는가…' },
  demons: { alone: '선봉이 모두 꺾였구나. 흥, 내 손에 직접 피를 묻힐 가치는 있겠군.', with: '살아남은 종복들이 어좌 곁을 지키는구나! 마계의 문 앞에서 산 자의 오만을 꺾어 주마!', down: '…어좌가 무너지는군… 허나 한 번 열린 문의 기억은 이 땅에 남으리라…' },
  dead: { alone: '앞줄의 뼈들이 모두 바스라졌느냐. 그렇다면 왕이 직접 너희를 얼음 대열에 세우리라.', with: '내 기사와 술사들이 곁에 섰다. 너희도 곧 얼어붙어 같은 깃발 아래 행군하리라.', down: '…얼음의 숨결이 멎는다… 이토록 뜨거운 피가 끝내 내 왕관을 녹였구나…' },
  blight: { alone: '가지와 덩굴을 모두 쳐냈느냐… 그렇다면 이 몸통째로 너희를 덮어 삼키겠다!', with: '숲의 파수꾼들이 다시 밑동에 뿌리를 내렸다. 썩은 숨결 속에서 함께 잠들어라!', down: '…심장목이 갈라지는구나… 검은 수액이 마르고… 숲의 밤이 끝난다…' },
  deep: { alone: '파도의 앞물결을 다 헤쳐 왔느냐! 그렇다면 이 깊은 바다 그 자체를 상대해 보아라!', with: '심연의 종복들이 내 물결 곁에 모였다! 해일과 함께 뭍의 마지막 숨을 거두리라!', down: '…심해의 조류가 꺾인다… 마침내 종소리가 멈추고… 나는 다시 잠드는구나…' },
};
// 최종 결전 연출 글 (A9 §7). gather: 「토벌대 집결」 카드 — 0–2 는 수장 혼자일 때 돌려 쓰고, 3 은 합류한 간부가 있을 때 ({guild} 길드 이름, {name} 재앙 수장)
const KING_STAGE = {
  gather: [
    '{guild}의 살아남은 대원들이 한자리에 모여 흩어진 숨을 고르고, 상처를 여며 체력을 모두 회복했다.',
    '각개 전투를 뚫고 돌아온 용병단들이 깃발을 하나로 묶었다. 짧은 숨 고르기 끝에 토벌대 전원 모두 회복했다.',
    '무너진 전열을 추스른 {guild}의 생존자들이 {name} 앞을 향해 칼날을 맞댔다. 서로를 일으켜 세우며 모두 회복했다.',
    '먼지와 피를 털어 낸 대원들이 마지막 행군을 앞두고 숨을 맞췄다. 토벌대와 재앙 쪽 합류 간부 모두 회복했다.',
  ],
  bracket: '각 용병단이 맡을 사천왕 대진을 정하세요 — 이긴 간부는 토벌전에 합류해 수장의 곁을 지킵니다.',
  // 대진은 보낸 순서대로 남은 간부를 자리 순으로 맡는다 (Game.kingsSpec) — 「그 자리의 용병단」이 건너뛰는 게 아니다 (검토 12-05)
  downGone: '이미 쓰러뜨린 간부는 이번 결전에 나오지 않습니다 — 보낸 용병단은 순서대로 남은 간부와 맞붙고, 남은 간부보다 많이 보낸 용병단만 싸우지 않고 바로 토벌대로 합류합니다.',
};

// ───────── 용병대장: 영입 서사 ─────────
// 용병대장은 이름과 사연을 가진 단 한 명뿐인 인물이다.
// - 시작할 때 후보 아홉 중 하나를 고른다. 고르지 않은 여덟은 다시 만날 수 없다.
// - 이후 길드 등급에 따라 시기별 대장들의 '영입 과제'가 공개된다. 과제를 달성하면 그 대장의 영입 의뢰(2장)가 열리고,
//   완수하면 합류한다. 과제끼리 서로 부딪혀서 한꺼번에 이루기 어렵지만, 효율적이거나 과감한 플레이로 여러 명을 얻을 수 있다.
const STARTER_CAPTAINS = ['blademaster', 'ironwall', 'tactician', 'lancer', 'huntress', 'hedgemage', 'fieldmedic', 'fixer', 'veteran'];
// 창설 대장 난이도 3단계 (주인 12-03 「시작영웅들 편차 보고 3단계로」): 1 쉬움 · 2 보통 · 3 어려움. 첫 시안(옛)은 L20 팀 지표(D9, 궁극기 켬) 순 —
// 쉬움 전술가 1.43·떠돌이 마법사 1.23·덫사냥꾼 1.17 / 보통 노병 1.10·창기병 1.07·바렌 1.00 / 어려움 야전 의무관 0.97·철벽 수호자 0.95·해결사 0.75(D10 하한 시안).
// 자연 진행 자료(GPT D10 §E)로 다시 맞춘다. 표시만 하고 규칙에는 쓰지 않는다. STARTER_CAPTAINS 순서는 봇 md5 때문에 그대로 둔다(화면에서만 정렬).
// D10 §E (12-03, 창설 고정 24판 — 216판 전부 구원, 차이는 진행 속도·부상·금고·L5/L10 지표): GPT 가 우선 다시 보라고 한 둘만 옮김 —
// 야전 의무관 어려움→보통(D·C 도달 빠르고 부상 적음), 떠돌이 마법사 쉬움→보통(L20 은 세지만 L5/L10 0.75). 나머지 경계는 24판 잡음 안이라 D11 §C 재측정 뒤.
// D11 §C (12-03, 같은 방법 재측정): 자료 단계 3·3·3 을 그대로 씀 — 바렌 보통→쉬움(D10·D11 두 번 쉬움), 창기병·떠돌이 마법사 보통→어려움(두 번 어려움),
// 해결사 어려움→보통(D10 체력 받은 뒤 L5/L10 0.59→0.74, C 도달 46→43일). D12 에서 해결사 궁극기를 또 만지므로 D12 §C 에서 다시 본다.
const STARTER_DIFFICULTY = { tactician: 1, huntress: 1, blademaster: 1, veteran: 2, fieldmedic: 2, fixer: 2, ironwall: 3, lancer: 3, hedgemage: 3 };
const STARTER_DIFF_NAMES = { 1: '쉬움', 2: '보통', 3: '어려움' };
// 대장 영입 과제의 단 = 영입 난이도 (화면용 — 접수대 탭 대장 카드, 주인 12-05). 보상과는 묶지 않는다 (주인 12-05: 「단 보상은 정한 적 없다. 강한 대장은 유닛이 강할 뿐」)
const CAPTAIN_TIER_DESC = { 1: '쉬움', 2: '보통', 3: '어려움', 4: '매우 어려움' };
// 시기별 대장 묶음: 등급(rank)에 이르면 그 시기 대장들의 '영입 과제'가 공개된다.
const CAPTAIN_PHASES = [
  { key: 'early', name: '초반', rank: 1, level: 5, list: ['windhunter', 'shadowlord', 'bard', 'beastmaster', 'runesmith', 'pilgrim'] },
  { key: 'mid1', name: '중반', rank: 3, level: 9, list: ['spellblade', 'saintknight', 'hexer', 'liberator', 'admiral', 'elfwarden', 'crusader'] },
  { key: 'mid2', name: '중반', rank: 4, level: 12, list: ['warlord', 'khan', 'siegemaster', 'inquisitorlord', 'pirateking', 'frostjarl', 'purifier', 'mooncaller'] },
  { key: 'late', name: '후반', rank: 5, level: 16, list: ['dragonslayer', 'demonhunter', 'archmagus', 'lightbearer', 'shadowqueen', 'titan', 'censer', 'rootkeeper', 'arbalest'] },
];

// ───────── 대장 영입 과제 ─────────
// 과제의 조건을 '한순간에 모두' 만족하면 그 대장이 길드를 찾아오고, 영입 의뢰(2장)가 시작된다.
// 대장은 네 단계다 (주인 12-03): 1 일반 / 2 보상 붙은 일반 / 3 보상 + 뛰어난 성능 / 4 일인군단 (조건이 아주 까다롭다).
//   주인 12-05 정정: tier 는 영입 난이도(1 쉬움 · 2 보통 · 3 어려움 · 4 매우 어려움)로만 보인다. 단 보상은 정한 적 없다 — 강한 대장은 유닛이 강할 뿐.
//   tier 는 단별 합류 보상(CAPTAIN_MERIT)에 쓰인다.
// 운에 기대는 조건(연승)은 쓰지 않는다. 길드 기준 ★(등급+2) 이상 의뢰 성공 누적(gambles)은 도박꾼 대장에게만 작게 (주인 12-03; 기준은 답 10 으로 숨은 예상 → 보이는 ★, 셈은 과제 공개 후부터 — D13 총괄 결정).
// 기한은 공개 후 N일(window)이다. 기한을 넘기거나 조건이 불가능해지면(세력 멸망 등) 그 대장은 떠난다.
// 조건 종류:
//   rank / rep / gold(보유 금화) / standing(f, min|max) / alive(f) / window(d: 과제 공개 후 일수) / mercsMax(길드 인원 상한) / companies(직속 용병단 수)
//   stat(k, min): gambles 출격 때 굳힌 길드 기준 ★ 이상 의뢰 성공 — 그 대장 과제 공개 후 누적 (js/captains.js trackMission·capStat), monster/magic/raid/siege/counterspy/campaign/calamity 의뢰 성공 누적
//   apart(f): f 세력 편 대장(과제에 f 평판 최소 조건이 있는 대장)과 동시 영입 불가 — 먼저 합류한 쪽만 남고 다른 쪽은 떠난다 (주인 12-03, js/captains.js apartRivals)
//   noDeath(days): 최근 n일 전사자 없음 / adv·masters: 상급·최상급 대원 수 / bosses: 지역 보스 토벌 수 (L10 C7: 화면 이름 「지역 보스 토벌」, 셈은 s.bossDefeated 영지 수 그대로) / calamity: 재앙이 대두한 적 있음
//   (옛 dayMax·stat streak/hardStreak/bigGambles 는 엔진에 남아 있지만 과제에 쓰지 않는다)
const CAPTAIN_CHALLENGES = {
  // 초반 (등급 E부터)
  windhunter: { name: '질풍 같은 성장', tier: 4, conds: [{ t: 'rank', min: 2 }, { t: 'window', d: 12, dRep: 16 }] },  // 주인 12-06: 명성 절반 판(repMul 0.5, rule 8)은 기한 12→16일 (dRep — 「약간의 운이 따라줘야 가능한 수준」, 명성 절반은 그대로). 주인 12-05 시험판: 영입 난이도 2단→4단 (E→D 12일 경주가 「더럽게 어렵다」 — 봇 12판씩 옛·새 규칙 모두 4/12 성공, 과제는 그대로)
  shadowlord: { name: '도박꾼의 눈', tier: 1, conds: [{ t: 'stat', k: 'gambles', min: 2 }, { t: 'gold', min: 2000 }] },
  bard: { name: '작은 극단', tier: 2, conds: [{ t: 'rep', min: 300 }, { t: 'mercsMax', v: 10 }, { t: 'window', d: 50 }] },
  beastmaster: { name: '사냥 시즌', tier: 3, conds: [{ t: 'stat', k: 'monster', min: 20 }, { t: 'window', d: 36 }] },
  runesmith: { name: '장인의 금고', tier: 3, conds: [{ t: 'gold', min: 4500 }, { t: 'window', d: 45 }] },
  pilgrim: { name: '무사한 순례', tier: 2, conds: [{ t: 'stat', k: 'monster', min: 26 }, { t: 'noDeath', days: 60 }, { t: 'window', d: 60 }] },
  // 중반 1 (등급 C부터)
  spellblade: { name: '금기 연구', tier: 2, conds: [{ t: 'stat', k: 'magic', min: 6 }, { t: 'adv', min: 6 }, { t: 'window', d: 60 }] },
  saintknight: { name: '빛의 증명', tier: 2, conds: [{ t: 'standing', f: 'church', min: 25 }, { t: 'noDeath', days: 45 }, { t: 'apart', f: 'clans' }, { t: 'stat', k: 'monster', min: 15 }, { t: 'window', d: 60 }] }, // 주인 12-05 「중반 대장 최소 2단·후반 최소 3단, 영입 조건·성능 상향」: was tier: 1, conds: [{ t: 'standing', f: 'church', min: 15 }, { t: 'noDeath', days: 45 }, { t: 'apart', f: 'clans' }] }, · 주인 12-03: 씨족 −5 이하 → 씨족 편 대장과 동시 영입 불가 (교단 편 셋: 성광 기사·정화의 불꽃·향로를 든 척후 ↔ 부족 셋, §19·§22 3:3)
  hexer: { name: '이단의 거래', tier: 2, conds: [{ t: 'standing', f: 'church', max: -15 }, { t: 'standing', f: 'cities', min: 15 }, { t: 'stat', k: 'magic', min: 4 }, { t: 'window', d: 60 }] }, // 주인 12-05 「중반 대장 최소 2단·후반 최소 3단, 영입 조건·성능 상향」: was tier: 1, conds: [{ t: 'standing', f: 'church', max: -5 }, { t: 'standing', f: 'cities', min: 5 }] },
  liberator: { name: '쇠사슬 끊기', tier: 2, conds: [{ t: 'standing', f: 'clans', min: 10 }, { t: 'standing', f: 'church', max: 0 }, { t: 'alive', f: 'clans' }, { t: 'window', d: 70 }] }, // 주인 12-05 「중반 대장 최소 2단·후반 최소 3단, 영입 조건·성능 상향」: was tier: 1, conds: [{ t: 'standing', f: 'clans', min: 5 }, { t: 'standing', f: 'church', max: 5 }, { t: 'alive', f: 'clans' }] },
  admiral: { name: '의회의 신임', tier: 2, conds: [{ t: 'standing', f: 'cities', min: 40 }, { t: 'gold', min: 10000 }, { t: 'window', d: 60 }] },  // D14 12-03: 도시 50→40·금화 12000→10000 (전투 합류 8/6/12 → 11/13/15)
  elfwarden: { name: '숲의 맹우', tier: 3, conds: [{ t: 'standing', f: 'elves', min: 60 }, { t: 'standing', f: 'church', max: 0 }, { t: 'alive', f: 'elves' }, { t: 'stat', k: 'monster', min: 30 }, { t: 'window', d: 55 }] },
  // 중반 2 (등급 B부터)
  warlord: { name: '군세의 증명', tier: 2, conds: [{ t: 'stat', k: 'campaign', min: 12 }, { t: 'companies', min: 4 }, { t: 'window', d: 40 }] },
  khan: { name: '초원의 약탈', tier: 2, conds: [{ t: 'stat', k: 'raid', min: 5 }, { t: 'standing', f: 'clans', min: 15 }, { t: 'alive', f: 'clans' }] },
  siegemaster: { name: '무너진 성벽들', tier: 2, conds: [{ t: 'stat', k: 'siege', min: 4 }, { t: 'window', d: 75 }] },
  inquisitorlord: { name: '심문소의 신뢰', tier: 2, conds: [{ t: 'standing', f: 'church', min: 40 }, { t: 'apart', f: 'elves' }, { t: 'stat', k: 'counterspy', min: 3 }, { t: 'alive', f: 'church' }] },  // 주인 12-03: 엘프 0 이하 → 엘프 편 대장과 동시 영입 불가 (교단 편 셋: 성전 기사단장·대심문관·성녀의 샘 파수대장 ↔ 엘프 셋, 주인 12-04 §22)
  pirateking: { name: '해적왕의 판돈', tier: 2, conds: [{ t: 'gold', min: 20000 }, { t: 'stat', k: 'gambles', min: 5 }, { t: 'window', d: 40 }] }, // 주인 12-05 「중반 대장 최소 2단·후반 최소 3단, 영입 조건·성능 상향」: was tier: 1, conds: [{ t: 'gold', min: 8000 }, { t: 'stat', k: 'gambles', min: 3 }] },
  // 서리 영주 (D11 독립 검토 12-03): 문턱을 네 번 낮춰도 3→6→5→6. 길드 본거지가 왕국이라 왕국 평판은 끝까지 +33~+100, 북부는 대개 음수 — 「왕국 ≤ X」는 구조적으로 거의 못 채움.
  // 왕국 조건을 빼고 북부 평판만 남김(시안). D12 에서 북부·왕국 평판 궤적을 같이 본다.
  frostjarl: { name: '겨울을 지킨 자', tier: 2, conds: [{ t: 'standing', f: 'north', min: 10 }, { t: 'alive', f: 'north' }] },
  // 후반 (등급 A부터)
  dragonslayer: { name: '괴물 사냥의 끝', tier: 4, conds: [{ t: 'bosses', min: 3 }, { t: 'noDeath', days: 30 }, { t: 'window', d: 60 }] },
  // 마귀 사냥꾼 (D11 §B 구조 문제 — 12-03): 옛 과제(재앙 대두 + 재앙 의뢰 1 + 무사 20일)는 재앙이 깨어난 뒤에만 채워져 봇 45/48 이 과제 통과 당일~5일 안에 엔딩.
  // 소개 대사대로 「문틈으로 새어 나온 것들」(괴물·마법 의뢰)을 재앙 전에 사냥하는 과제로 바꿈 — 시안, 숫자는 D12 축.
  demonhunter: { name: '문틈의 사냥', tier: 3, conds: [{ t: 'stat', k: 'monster', min: 90 }, { t: 'stat', k: 'magic', min: 15 }, { t: 'noDeath', days: 60 }, { t: 'window', d: 60 }] }, // 주인 12-05 「중반 대장 최소 2단·후반 최소 3단, 영입 조건·성능 상향」: was tier: 2, conds: [{ t: 'stat', k: 'monster', min: 40 }, { t: 'stat', k: 'magic', min: 6 }, { t: 'noDeath', days: 20 }, { t: 'window', d: 60 }] },
  archmagus: { name: '대가의 제자들', tier: 3, conds: [{ t: 'adv', min: 10 }, { t: 'stat', k: 'magic', min: 10 }, { t: 'window', d: 60 }] },
  lightbearer: { name: '새벽의 순례', tier: 3, conds: [{ t: 'adv', min: 13 }, { t: 'noDeath', days: 70 }, { t: 'stat', k: 'monster', min: 30 }, { t: 'window', d: 60 }] },
  shadowqueen: { name: '밤의 대도박', tier: 4, conds: [{ t: 'gold', min: 25000 }, { t: 'stat', k: 'counterspy', min: 6 }, { t: 'stat', k: 'gambles', min: 3 }, { t: 'window', d: 60 }] },
  titan: { name: '거인의 시험', tier: 4, conds: [{ t: 'standing', f: 'clans', min: 30 }, { t: 'stat', k: 'campaign', min: 20 }, { t: 'noDeath', days: 30 }, { t: 'window', d: 60 }] },
  // ── 갈림길 3:3 새 대장 (주인 12-03 「양쪽 모두 3:3」, docs/plans/2026-12-03_captain_bands_and_recruit_merit.md §19) ──
  // 교단 편 둘: 부족 연합 편 대장과 동시 영입 불가 (주인 12-04 「교단 대장을 늘리는걸로」: 교단 편 대장마다 apart 하나 — 엘프 쪽은 성전 기사단장·성녀의 샘 파수대장이 맡는다, §22)
  purifier: { name: '정화의 불길', tier: 3, conds: [{ t: 'standing', f: 'church', min: 35 }, { t: 'apart', f: 'clans' }, { t: 'stat', k: 'raid', min: 2 }, { t: 'stat', k: 'magic', min: 5 }, { t: 'window', d: 60 }] },  // 주인 12-04: apart 엘프 뺌 (리드 예비 전투 48판 통과/합류 6/4 → 7/5). 검토 12-03: 습격 4·마법 6·55일은 교단 70 판(9005)에서도 기한 넘김 — 봇 48판 공개 때 습격 0~6·마법 0~8 (plan §19)
  censer: { name: '연기 속의 귀환', tier: 3, conds: [{ t: 'standing', f: 'church', min: 35 }, { t: 'apart', f: 'clans' }, { t: 'stat', k: 'raid', min: 4 }, { t: 'noDeath', days: 40 }, { t: 'window', d: 60 }] }, // 주인 12-05 「중반 대장 최소 2단·후반 최소 3단, 영입 조건·성능 상향」: was tier: 2, conds: [{ t: 'standing', f: 'church', min: 25 }, { t: 'apart', f: 'clans' }, { t: 'stat', k: 'raid', min: 3 }, { t: 'noDeath', days: 25 }, { t: 'window', d: 60 }] }, · 주인 12-04: apart 엘프 뺌 (13/9 → 12/8). 검토 12-03: 습격 8 은 봇 48판 끝까지 아무도 못 채움 (최대 7-8, 공개 때 0~6; 초원의 칸이 8 → 5 로 내린 까닭과 같음) → 3
  // 엘프 편: 엘프 평판 최소 조건 → 교단 편 대장(성전 기사단장·대심문관·성녀의 샘 파수대장)과 동시 영입 불가 (apartRivals 가 거꾸로도 붙임)
  mooncaller: { name: '달빛 샘의 서약', tier: 2, conds: [{ t: 'standing', f: 'elves', min: 40 }, { t: 'stat', k: 'magic', min: 8 }, { t: 'alive', f: 'elves' }] },
  rootkeeper: { name: '뿌리의 시험', tier: 3, conds: [{ t: 'standing', f: 'elves', min: 55 }, { t: 'stat', k: 'monster', min: 50 }, { t: 'alive', f: 'elves' }, { t: 'window', d: 60 }] }, // 주인 12-05 「중반 대장 최소 2단·후반 최소 3단, 영입 조건·성능 상향」: was tier: 2, conds: [{ t: 'standing', f: 'elves', min: 45 }, { t: 'stat', k: 'monster', min: 40 }, { t: 'alive', f: 'elves' }, { t: 'window', d: 60 }] },
  // ── 교단 대장 둘 더 (주인 12-04 「교단 대장을 늘리는걸로」, plan §22) — 교단 편 대장마다 apart 하나 ──
  // 교단↔부족: 성광 기사(중반1)·정화의 불꽃(중반2)·향로를 든 척후(후반) ↔ 해방 검투사·초원의 칸·거인의 피
  // 교단↔엘프: 성전 기사단장(중반1)·대심문관(중반2)·성녀의 샘 파수대장(후반) ↔ 엘프 숲지기·달빛 샘의 무녀·세계수의 뿌리지기
  // 문턱은 교단 35 (교단 25 로 낮춘 다른 안은 교단 편 판이 붐벼 정화의 불꽃 합류 4/6 → 1/2 — 영입 의뢰 줄이 길어짐)
  crusader: { name: '성전의 서약', tier: 3, conds: [{ t: 'standing', f: 'church', min: 35 }, { t: 'apart', f: 'elves' }, { t: 'stat', k: 'monster', min: 25 }, { t: 'alive', f: 'church' }, { t: 'window', d: 55 }] },  // 엘프 숲지기(엘프 60·괴물 30·55일)의 거울. 봇 48판 중반1 55일 안 교단 최고 중앙 13·p75 38, 괴물 최고 중앙 32 — 교단 높은 판은 괴물 의뢰가 적어 「교단 30·괴물 30」은 3판뿐 → 괴물 25. 리드 예비 전투 48판 통과 13·합류 9 (교단 30 이면 14·10, 3단 위끝)
  arbalest: { name: '샘의 파수꾼들', tier: 3, conds: [{ t: 'standing', f: 'church', min: 45 }, { t: 'apart', f: 'elves' }, { t: 'adv', min: 12 }, { t: 'alive', f: 'church' }, { t: 'window', d: 60 }] }, // 주인 12-05 「중반 대장 최소 2단·후반 최소 3단, 영입 조건·성능 상향」: was tier: 2, conds: [{ t: 'standing', f: 'church', min: 35 }, { t: 'apart', f: 'elves' }, { t: 'adv', min: 8 }, { t: 'alive', f: 'church' }, { t: 'window', d: 60 }] }, · 세계수의 뿌리지기(엘프 45·괴물 40·60일)의 거울. 「교단 35 + 괴물 40」은 봇 48판 중 4판 — 괴물 대신 상급 이상 대원 8 (후반 공개 때 중앙 8). 리드 예비 통과 13·합류 10
};

// ───────── 단별 합류 보상 (docs/plans/2026-12-03_captain_bands_and_recruit_merit.md v2.3) ─────────
// 과제 카드에 미리 보이고(★ 단), 대장이 합류할 때(captainJoin) 준다. 영입 의뢰 금화 배율은 의뢰를 올릴 때(checkCaptains).
//   lv: 합류 레벨 + (더해서 20 이상이 되면 19 에서 자른다 — 각성은 보상으로 주지 않는다), gear: 3단 이름 있는 장비(gifts),
//   vet: 대장 계열 숙련병 수(고용비 없음, 여관이 가득이면 그 고용비만큼 금화), rep: 명성, pay: 영입 의뢰 금화 배율
// 기본 켜짐. 구형 판 재현은 MERIT_KNOBS = { on: false } (봇: SIM_MERIT_KNOBS).
const CAPTAIN_MERIT = {
  on: true,
  tiers: {
    1: { lv: 0, gear: false, vet: 0, rep: 0, pay: 1.3 },
    2: { lv: 1, gear: false, vet: 1, rep: 40, pay: 1.3 },
    3: { lv: 2, gear: true, vet: 1, rep: 80, pay: 1.5 },
    4: { lv: 0, gear: false, vet: 0, rep: 80, pay: 1.5 },   // 4단은 대장 자체가 보상 — 날 능력치·장비를 더 얹지 않는다
  },
  gifts: {
    beastmaster: { base: 'bow', name: '무리 어미의 뼈활', bonus: { dex: 10, str: 3 } },
    runesmith: { base: 'mace', name: '브로크의 룬 망치', bonus: { str: 6, int: 5 } },
    elfwarden: { base: 'bow', name: '세계수 가지 장궁', bonus: { dex: 10, int: 3 } },
    archmagus: { base: 'staff', name: '별을 떨구는 지팡이', bonus: { int: 23 } },
    lightbearer: { base: 'amulet', name: '새벽 성광의 부적', bonus: { hp: 26, int: 7 } },
    purifier: { base: 'staff', name: '정화의 불꽃 지팡이', bonus: { int: 14, hp: 6 } },
    crusader: { base: 'sword', name: '성전 기사단의 깃발검', bonus: { str: 10, hp: 8 } },
  },
};
if (typeof MERIT_KNOBS !== 'undefined' && MERIT_KNOBS) {
  if (MERIT_KNOBS.on != null) CAPTAIN_MERIT.on = !!MERIT_KNOBS.on;
  Object.entries(MERIT_KNOBS.tiers || {}).forEach(([t, v]) => Object.assign(CAPTAIN_MERIT.tiers[t], v));
}

const CAPTAINS = {
  // ── 창설 후보 ──
  blademaster: {
    name: '바렌', title: '떠돌이 검귀', trait: 'brave', look: { skin: '#e0ac7e', hair: '#2b1d14', longHair: false },
    pitch: [['바렌', '검 한 자루면 충분하다. 앞은 내가 연다. 너는 뒤에서 판을 짜라.']],
  },
  ironwall: {
    name: '브리긴다', title: '철벽의 여단장', trait: 'sturdy', look: { skin: '#f2c9a0', hair: '#a8642a', longHair: true },
    pitch: [['브리긴다', '내 방패 뒤에 선 녀석은 아무도 죽지 않았다. 앞으로도 그럴 거다.']],
  },
  tactician: {
    name: '이사벨', title: '퇴역 참모', trait: 'genius', look: { skin: '#f5d6b8', hair: '#3a3f6b', longHair: true },
    pitch: [['이사벨', '싸움은 칼을 뽑기 전에 이미 끝나 있어요. 저와 함께라면 지는 싸움은 하지 않을 겁니다.']],
  },

  lancer: {
    name: '로드릭', title: '말을 잃은 기사', trait: 'brave', look: { skin: '#f2c9a0', hair: '#5a3720', longHair: false },
    pitch: [['로드릭', '말도 영지도 빚쟁이에게 넘어갔지만, 창끝은 아직 내 것이오. 돌격할 길만 열어 주시오.']],
  },
  huntress: {
    name: '키아라', title: '숲의 덫꾼', trait: 'lucky', look: { skin: '#e0ac7e', hair: '#a8642a', longHair: true },
    pitch: [['키아라', '짐승이든 사람이든, 덫에 걸리면 똑같이 울어. 사냥감 몰이는 나한테 맡겨.']],
  },
  hedgemage: {
    name: '펠릭스', title: '시골 마법사', trait: 'diligent', look: { skin: '#f5d6b8', hair: '#e3c565', longHair: false },
    pitch: [['펠릭스', '마탑 졸업장은 없지만, 우리 마을 늑대들은 제 불꽃을 무서워하죠. 써 보시면 압니다.']],
  },
  fieldmedic: {
    name: '마그다', title: '종군 의무관', trait: 'sturdy', look: { skin: '#c68a5c', hair: '#2b1d14', longHair: true },
    pitch: [['마그다', '전쟁에서 사람을 제일 많이 살린 건 칼이 아니라 붕대였어. 내 대원은 내가 데리고 돌아간다.']],
  },
  fixer: {
    name: '진', title: '뒷골목 해결사', trait: 'greedy', look: { skin: '#e0ac7e', hair: '#2b1d14', longHair: false },
    pitch: [['진', '깔끔하게, 조용하게, 확실하게. 값만 맞으면 어떤 일이든 해결해 드리죠.']],
  },
  veteran: {
    name: '하랄드', title: '백발의 노병', trait: 'sturdy', look: { skin: '#f2c9a0', hair: '#c9c2b8', longHair: false },
    pitch: [['하랄드', '서른 번 전쟁에 나가 서른 번 살아 돌아왔지. 애송이들 살려 보내는 법은 내가 안다.']],
  },

  // ── 초반 영입 과제 대상 ──
  windhunter: {
    name: '나린', title: '바람을 쫓는 사냥꾼', trait: 'lucky', look: { skin: '#c68a5c', hair: '#2b1d14', longHair: true },
    intro: [['나린', '밀밭에 늑대왕이 돌아왔어. 녀석을 잡을 때까진 어느 깃발 아래에도 서지 않을 거야.'], ['나린', '도와준다면… 그다음엔 네 깃발 아래서 활을 당겨 주지.']],
    chapters: [
      { province: 'wheat', type: 'hunt', enemy: '들늑대', title: '늑대왕의 흔적',
        trialLine: [null, '나린이 돌아온 용병단의 발끝부터 활 쥔 손까지 훑어보고는 짧게 코웃음을 쳤습니다.'],
        trialAfter: [['나린', '솜씨는 충분히 봤어. 이제 늑대왕 차례야.']],
        before: [['나린', '의뢰를 하려 왔다. 늑대왕을 잡으려고 하는데, 왕을 잡으려면 무리를 쳐야 하거든.']], after: [['나린', '무리는 흩어졌어. 이제 녀석 혼자야.']] },
      { province: 'wolfwood', type: 'hunt', enemy: '숲 트롤', title: '숲 끝의 사냥',
        trialLine: [null, '「{의뢰}」에서 돌아온 용병단 앞에서 나린이 시위에 걸었던 화살을 천천히 내렸습니다.'],
        before: [['나린', '트롤이 늑대왕의 굴로 가는 길을 막고 있어. 트롤을 쓰러뜨리고 늑대왕까지 끝내 줘.']], after: [['나린', '끝났다. 약속은 약속이지.']] },
    ],
    join: [['나린', '사냥꾼은 빚을 지고 살지 않아. 오늘부터 네 용병단의 바람이 되어 주지.']],
    trialRelax: '사냥터는 안 가려. 눈 밝은 쪽이 이기는 거지.', trialFail: '아깝네. 사냥감은 달아나도 나는 안 가. 다시 해 보자.',
  },
  shadowlord: {
    name: '모로', title: '항구의 쥐왕', trait: 'greedy', look: { skin: '#e0ac7e', hair: '#5a3720', longHair: false },
    intro: [['모로', '세렌 뒷골목에서 나를 모르면 간첩이지. 요즘 내 구역에 눈치 없는 산적들이 들어왔어.'], ['모로', '청소 좀 해 주면, 내 사람들째로 길드에 붙어 주마. 계산은 확실하게.']],
    chapters: [
      { province: 'port', type: 'escort', enemy: '산적', title: '밀수선 호위',
        trialLine: ['모로', '오, 빈손은 아니군. 일이 깔끔하면 나는 말이 짧아지지.'],
        before: [['모로', '오늘 밤 배가 들어온다. 산적 놈들이 노리고 있어. 화물이 뭔지는 묻지 말고 지켜 줘.']], after: [['모로', '깔끔했어. 이제 놈들 소굴이다.']] },
      { province: 'royal', type: 'defense', enemy: '산적', title: '빈민가 소탕',
        trialLine: ['모로', '「{의뢰}」 얘기가 벌써 골목을 돌고 있다. 이 바닥에선 그게 합격이지.'],
        before: [['모로', '놈들의 두목이 왕도 빈민가로 숨어들었다. 거기 있는 내 사람들 다치지 않게 끝내.']], after: [['모로', '훌륭해. 돈 냄새가 나는 길드군.']] },
    ],
    join: [['모로', '거래 성립이야. 내 정보와 내 칼, 모두 네 거다. 몫만 잘 챙겨 줘.']],
    trialRelax: '어느 구역이든 상관없다. 결과만 가져와.', trialFail: '손해가 났군. 그래도 기회는 얼마든지 줄 수 있지.',
  },

  // ── 중반 영입 과제 대상 1 ──
  spellblade: {
    name: '카시안', title: '파문당한 마검사', trait: 'genius', look: { skin: '#f5d6b8', hair: '#c9c2b8', longHair: true },
    intro: [['카시안', '검에 마법을 싣는다는 이유로 기사단에서 쫓겨났지. 그 덕에 이제야 제대로 된 연구를 하고 있어.'], ['카시안', '늪과 고대 숲에서 마력이 미쳐 날뛰고 있다. 같이 가 주면 내 검을 빌려 주지.']],
    chapters: [
      { province: 'mist', type: 'magic', title: '늪지 마력 폭주',
        trialLine: ['카시안', '…통과다. 계산대로는 아니었지만, 결과는 나쁘지 않군.'],
        trialAfter: [['카시안', '흥미롭군. 그사이 나도 알아냈지. 근원은 늪이 아니라 더 깊은 곳이다.']],
        before: [['카시안', '늪의 마력이 뒤틀려 괴물이 쏟아진다. 근원을 찾아야 해.']], after: [['카시안', '근원은 늪이 아니었어. 더 깊은 곳이다.']] },
      { province: 'deepwood', type: 'magic', title: '고대 숲의 봉인석',
        trialLine: [null, '카시안이 「{의뢰}」에서 돌아온 용병단을 보고 잠시 말을 잃었다가 낮게 웃었습니다.'],
        trialAfter: [['카시안', '…인정하지. 나 혼자였다면 이 시험을 이렇게 매듭짓지 못했겠지.']],
        before: [['카시안', '고대 숲 봉인석에 금이 갔다. 다시 묶지 못하면 숲 전체가 미친다.']], after: [['카시안', '봉인은 버텼다. …나 혼자였다면 못 했겠지.']] },
    ],
    join: [['카시안', '좋아, 이번엔 내가 빚을 졌군. 마검사 카시안, 네 용병단의 칼끝이 되겠다.']],
    trialRelax: '어디서든 상관없다. 검이 쓸 만한지만 보면 된다.', trialFail: '실패도 자료다. 다시 한다. 나는 가지 않는다.',
  },
  saintknight: {
    name: '엘리노어', title: '성광의 기사', trait: 'diligent', look: { skin: '#f2c9a0', hair: '#e3c565', longHair: true },
    intro: [['엘리노어', '교단은 용병을 믿지 않아요. 하지만 저는 당신들이 지켜 낸 사람들을 봤어요.'], ['엘리노어', '대성당령의 망자들을 잠재우는 일을 함께해 주세요. 교단이 허락한다면, 제 검은 당신 것입니다.']],
    chapters: [
      { province: 'graveyard', type: 'defense', enemy: '망령', title: '성당 묘지의 밤',
        trialLine: ['엘리노어', '돌아오셨군요. 빛이 첫걸음을 지켜 주었어요.'],
        trialAfter: [['엘리노어', '빛이 당신들을 지켜 주었어요. 다음 걸음은 늪이에요.']],
        before: [['엘리노어', '묘지의 망령들이 순례자를 해쳐요. 오늘 밤 지켜야 해요.']], after: [['엘리노어', '순례자들은 무사해요. 다음은 늪이에요.']] },
      { province: 'mist', type: 'escort', enemy: '해골 병사', title: '늪을 건너는 순례',
        trialLine: ['엘리노어', '한 분도 잃지 않고 돌아오셨군요. 이 시험, 기쁘게 인정합니다.'],
        trialAfter: [['엘리노어', '시험은 끝났습니다. 이제 제 맹세를 지킬 차례군요.']],
        before: [['엘리노어', '가라앉은 수도원까지 순례단을 호위해요. 해골 병사들이 길을 막고 있어요.']], after: [['엘리노어', '순례는 끝났습니다. 이제 제 맹세를 지킬 차례군요.']] },
    ],
    join: [['엘리노어', '빛의 이름으로 맹세합니다. 당신의 용병단에서 누구도 버려지지 않게 하겠습니다.']],
    trialRelax: '어디에서든 좋아요. 지키려는 마음이 보이면 돼요.', trialFail: '다들 다쳤지만 살아있다면 괜찮아요. 맹세는 그대로예요. 다시 해요.',
  },

  // ── 중반 영입 과제 대상 2 ──
  warlord: {
    name: '가르마크', title: '백전의 전쟁군주', trait: 'brave', look: { skin: '#c68a5c', hair: '#8c2f2f', longHair: false },
    intro: [['가르마크', '왕국과 북부, 어느 쪽 전쟁이든 나가 봤다. 이제는 누구 편도 아닌 전쟁을 하고 싶군.'], ['가르마크', '북부 변경을 휩쓰는 오크 군단을 함께 꺾는다면, 내 군세를 네 깃발 아래 두지.']],
    chapters: [
      { province: 'greylake', type: 'hunt', enemy: '오크', title: '변경의 오크 군단',
        trialLine: ['가르마크', '돌아왔나. 전장 냄새가 몸에 배었군. 첫 성과는 인정한다.'],
        trialAfter: [['가르마크', '잘 싸웠다. 하지만 오크 잔당은 협곡으로 달아났다. 이대로 물러날 놈들이 아니다.']],
        before: [['가르마크', '오크들이 회색 호수 마을들을 불태우고 있다. 정면으로 부숴라.']], after: [['가르마크', '잔당이 협곡으로 달아났다. 이대로 물러날 놈들이 아니다.']] },
      { province: 'frost', type: 'defense', enemy: '서리 트롤', title: '협곡 요새 사수',
        trialLine: [null, '가르마크가 막 돌아온 용병단 앞에서 한 걸음 나서더니 천천히 고개를 끄덕인다.'],
        trialAfter: [['가르마크', '좋은 전쟁이었다. 너희가 있어 판이 달라졌어.']],
        before: [['가르마크', '달아난 잔당이 서리 트롤을 끌고 요새로 온다. 사흘만 버텨라.']], after: [['가르마크', '버텼다. 좋은 전쟁이었어.']] },
    ],
    join: [['가르마크', '전쟁군주 가르마크, 오늘부터 네 길드의 군세를 이끌어주지. 큰 판에 불러라.']],
    trialRelax: '전장은 어디든 전장이다. 이길 곳을 골라 와라.', trialFail: '졌군. 그러나 전쟁은 한번의 패배로 끝나지 않는다. 다시 가라.',
  },
  khan: {
    name: '테무르', title: '초원의 칸', trait: 'lucky', look: { skin: '#8d5a3b', hair: '#2b1d14', longHair: true },
    intro: [['테무르', '부족 연합은 내 말을 들으려 하지 않는다. 사막의 교역로가 끊기면 다 굶는데도.'], ['테무르', '교역로를 다시 열어 주면, 부족들도 나도 너를 형제라 부를 거다.']],
    chapters: [
      { province: 'oasis', type: 'escort', enemy: '사막 도적', title: '끊긴 교역로',
        trialLine: ['테무르', '바람이 네 소식을 먼저 가져왔다. 첫 길은 열렸군.'],
        trialAfter: [['테무르', '함께 달릴 만하군. 그런데 교역로를 막는 건 도적만이 아니다. 도적들이 기대는 괴물이 있어.']],
        before: [['테무르', '대상단을 오아시스까지 지켜 줘. 도적 떼가 모래 언덕 뒤에 숨어 있어.']], after: [['테무르', '길은 열렸다. 하지만 도적들이 기대는 괴물이 있다.']] },
      { province: 'redsand', type: 'hunt', enemy: '전갈 거인', title: '모래 아래의 거인',
        trialLine: ['테무르', '{지방} 쪽에서 돌아온 너희를 보니 알겠다. 칸의 눈은 틀리지 않았다.'],
        trialAfter: [['테무르', '잘 달렸다. 초원도 오늘의 일을 기억할 거다.']],
        before: [['테무르', '도적들이 전갈 거인을 길들였다더군. 놈만 쓰러뜨리면 황야가 조용해진다.']], after: [['테무르', '황야가 숨을 쉰다. 칸은 약속을 지킨다.']] },
    ],
    join: [['테무르', '오늘부터 너는 초원의 형제다. 내 기병들이 네 용병단과 함께 달린다.']],
    trialRelax: '초원엔 길이 어디든 있다. 달릴 만한 곳을 골라라.', trialFail: '드넓은 초원은 언제나 열려 있으니 다시 달려 보도록.',
  },

  // ── 후반 영입 과제 대상 ──
  dragonslayer: {
    name: '지크린데', title: '용살자', trait: 'brave', look: { skin: '#f2c9a0', hair: '#e3c565', longHair: true },
    intro: [['지크린데', '용의 등뼈 산맥에서 다시 날개 소리가 들린다. 고룡이 깨어나기 전에 새끼들부터 베어야 해.'], ['지크린데', '나와 함께 산을 오른다면, 남은 생은 네 용병단에서 용을 베며 보내겠다.']],
    chapters: [
      { province: 'wyverncliff', type: 'hunt', enemy: '와이번', title: '용의 등뼈 산맥의 날개',
        trialLine: ['지크린데', '살아 돌아왔군. 용 앞에 서기엔 이르지만, 첫걸음은 됐다.'],
        trialAfter: [['지크린데', '솜씨는 봤다. 하지만 날개 소리는 아직 멎지 않았어. 더 큰 것이 깨어나려 하고 있다.']],
        before: [['지크린데', '와이번 둥지가 산맥 북쪽 절벽에 있다. 알까지 남김없이 부숴 줘.']], after: [['지크린데', '둥지는 끝났다. 하지만 더 큰 것이 깨어나려 하고 있어.']] },
      { province: 'dragon', type: 'explore', enemy: '가고일', title: '고룡의 잠자리',
        trialLine: [null, '지크린데가 「{의뢰}」에서 돌아온 용병단을 보고 오래 쥐고 있던 칼자루를 놓았습니다.'],
        trialAfter: [['지크린데', '이 정도면 산을 함께 오를 만하다. 고룡이 깨어나면… 그땐 함께 베자.']],
        before: [['지크린데', '고룡이 잠든 동굴을 확인해 줘. 돌의 파수꾼들이 지키고 있지.']], after: [['지크린데', '봤다. 놈은 아직 잔다. 깨어나면… 그땐 함께 베자.']] },
    ],
    join: [['지크린데', '용살자 지크린데, 네 용병단의 칼이 된다. 재앙이 오면 맨 앞에 세워라.']],
    trialRelax: '어디든 좋다. 칼 앞에서 물러서지만 않으면 된다.', trialFail: '한 번 졌다고 산을 내려가진 않는다. 다시 간다.',
  },
  demonhunter: {
    name: '모르데카이', title: '마귀 사냥꾼', trait: 'sturdy', look: { skin: '#e0ac7e', hair: '#c9c2b8', longHair: false },
    intro: [['모르데카이', '안개 늪 아래 문이 숨을 쉰다. 교단은 아직 모르는 척하고 있지.'], ['모르데카이', '문틈으로 새어 나온 것들을 같이 사냥한다면, 내 인장을 네 용병단에 걸어 주마.']],
    chapters: [
      { province: 'mist', type: 'magic', enemy: '리치의 망령', title: '문틈의 리치 망령',
        trialLine: ['모르데카이', '돌아왔군. 버텨 낸 걸 보니 문 앞까지는 데려갈 만하다.'],
        trialAfter: [['모르데카이', '등을 맡길 만하군. 그런데 문 너머에서 무언가 대답이 있었어. 이건 시작일 뿐이다.']],
        before: [['모르데카이', '리치의 본체는 이미 쓰러졌지만 그 망령이 문틈에서 망자를 부르고 있다. 의식이 끝나기 전에 끊어 다오.']], after: [['모르데카이', '의식은 끊었다. 그런데 문 너머에서 무언가 대답했어.']] },
      { province: 'frost', type: 'defense', enemy: '데스 나이트', title: '서리 협곡의 데스 나이트',
        trialLine: ['모르데카이', '「{의뢰}」의 소식을 들었다. 이 용병단은 등을 보이지 않는다. 통과다.'],
        trialAfter: [['모르데카이', '이 정도면 됐다. 다음에 문이 열리면, 우리가 먼저 들어간다.']],
        before: [['모르데카이', '서리 무덤에서 데스 나이트가 일어나 서리 협곡을 넘는다. 여기서 막아 다오. 못 막으면 북부가 무덤이 된다.']], after: [['모르데카이', '막았다. 다음에 문이 열리면, 우리가 먼저 들어간다.']] },
    ],
    join: [['모르데카이', '퇴마의 인장은 이제 네 용병단의 것이다. 마귀가 오면 나를 불러라.']],
    trialRelax: '마귀는 어디에나 있다. 어느 곳이든 좋다.', trialFail: '인장은 아직 걸 수 없다. 다시 가라. 나는 남는다.',
  },
  // ── 초반 영입 과제 대상 (추가) ──
  bard: {
    name: '리코', title: '노래하는 검', trait: 'lucky', look: { skin: '#f2c9a0', hair: '#8c2f2f', longHair: true },
    intro: [['리코', '내 노래는 공짜, 내 검은 비싸지. 그런데 요즘 풍차 언덕 극장에 협박장이 날아들어서 말이야.'], ['리코', '극장을 지켜 주면 내 노래와 검을 몽땅 네 용병단에 걸겠어.']],
    chapters: [
      { province: 'windmill', type: 'defense', enemy: '산적', title: '극장의 밤',
        trialLine: ['리코', '돌아왔네! 벌써 노랫거리가 한 소절 나왔어.'],
        trialAfter: [['리코', '박자 좋네! 이제 협박장을 보낸 놈을 찾아 줘.']],
        before: [['리코', '공연 날 밤에 놈들이 쳐들어온대. 막이 내릴 때까지 버텨 줘.']], after: [['리코', '앙코르까지 무사히! 이제 협박장을 보낸 놈을 찾아 줘.']] },
      { province: 'wheat', type: 'hunt', enemy: '고블린', title: '협박꾼의 정체',
        trialLine: ['리코', '「시험을 멋지게 끝낸 {guild}!」 오늘의 공연은 이것으로 하지.'],
        trialAfter: [['리코', '이번 일이라면 무대에 올려도 되겠어. 박수는 내가 먼저 칠게.']],
        before: [['리코', '협박꾼이 고블린 떼를 부리는 산적이었어. 밀밭 소굴을 쳐 줘.']], after: [['리코', '이곳이라면 무대로 삼아도 괜찮겠어.']] },
    ],
    join: [['리코', '{guild}의 노래는 이제 내가 부른다. 행군할 때 박자는 맡겨 둬.']],
    trialRelax: '무대는 어디든 좋아! 노래가 되면 그만이지.', trialFail: '하하, 마지막 소절에서 삐끗했네. 리허설인 셈 치자고!',
  },
  beastmaster: {
    name: '오르가', title: '늑대 무리의 어미', trait: 'brave', look: { skin: '#8d5a3b', hair: '#2b1d14', longHair: true },
    intro: [['오르가', '내 늑대들이 왕의 사냥터 덫에 걸려 죽어 가고 있다. 덫을 놓은 건 밀렵꾼들이지.'], ['오르가', '내 새끼들을 구해 준다면, 무리째로 네 사냥에 따라가겠다.']],
    chapters: [
      { province: 'kingswood', type: 'explore', enemy: '들늑대', title: '덫이 깔린 숲길',
        trialLine: ['오르가', '무리가 네 냄새를 받아들였다. 첫 시험은 됐다.'],
        trialAfter: [['오르가', '무리와 발소리가 맞는군. 하지만 내 무리는 아직 다 돌아오지 않았어. 밀렵꾼 소굴이 남았다.']],
        before: [['오르가', '밀렵꾼들이 숲길에 덫을 깔아 내 무리가 흩어졌다. 겁에 질려 날뛰는 들늑대부터 가라앉혀 다오.']], after: [['오르가', '몇 마리는 구했다. 밀렵꾼 소굴이 남았어.']] },
      { province: 'poacher', type: 'hunt', enemy: '거대 거미', title: '밀렵꾼의 소굴',
        trialLine: [null, '막 돌아온 용병단의 냄새를 한 명씩 맡아 보더니, 오르가가 만족스럽게 웃었습니다.'],
        trialAfter: [['오르가', '무리가 너를 받아들였다. 이제 네가 우리 무리의 일부다.']],
        before: [['오르가', '거대 거미가 밀렵꾼 소굴로 가는 길을 막고 있다. 거미부터 치우고 밀렵꾼까지 정리해 다오.']], after: [['오르가', '무리는 무사하다. 이제 네가 우리 무리의 일부다.']] },
    ],
    join: [['오르가', '나와 내 늑대들은 이제 네 용병단과 함께 달린다. 사냥감은 놓치지 않아.']],
    trialRelax: '사냥터는 가리지 않는다. 사냥감만 놓치지 마라.', trialFail: '사냥감을 놓쳤군. 무리는 기다릴 줄 안다. 다음 사냥에서 다시 보여 다오.',
  },
  runesmith: {
    name: '브로크', title: '룬 새기는 대장장이', trait: 'diligent', look: { skin: '#e0ac7e', hair: '#a8642a', longHair: false },
    intro: [['브로크', '내 대장간 룬석을 도적들이 훔쳐 갔다. 그게 없으면 망치질을 할 수가 없어.'], ['브로크', '되찾아 주면 내 망치를 들고 네 용병단에 들어가지. 장비 손질은 덤이다.']],
    chapters: [
      { province: 'kingsmine', type: 'escort', enemy: '산적', title: '룬석 운반로',
        trialLine: ['브로크', '돌아왔군. 첫 시험은 합격이다.'],
        trialAfter: [['브로크', '단단하게 벼렸군. 그사이 놈들 꼬리도 잡혔다. 이제 훔쳐 간 걸 되찾을 차례다.']],
        before: [['브로크', '새 룬석을 광산에서 실어 온다. 놈들이 또 노릴 테니 지켜 줘. 꼬리를 잡으면 훔쳐 간 것도 찾을 수 있어.']], after: [['브로크', '새 룬석은 지켰다. 놈들 꼬리도 잡았어. 이제 훔쳐 간 걸 되찾을 차례다.']] },
      { province: 'port', type: 'hunt', enemy: '리자드맨', title: '항구의 장물 창고',
        trialLine: ['브로크', '잘해 냈군. 잘 달군 쇠는 이렇게 단단한 법이지. 합격이다.'],
        trialAfter: [['브로크', '시험은 이걸로 끝이다. 이 은혜는 망치로 갚겠다.']],
        before: [['브로크', '훔친 룬석이 세렌 항구 창고에 있다더군. 도마뱀 놈들이 지킨다.']], after: [['브로크', '다 찾았다. 이 은혜는 망치로 갚겠다.']] },
    ],
    join: [['브로크', '오늘부터 네 용병단 장비는 내가 손본다. 그리고 앞줄도 내가 선다.']],
    trialRelax: '쇠는 어디서 두들겨도 쇠야. 아무 데서나 보여 줘.', trialFail: '이번엔 금이 갔군. 그래도 다시 달구면 된다. 한 번 더 해 봐.',
  },
  pilgrim: {
    name: '아멜리', title: '맨발의 순례자', trait: 'diligent', look: { skin: '#f5d6b8', hair: '#e3c565', longHair: true },
    intro: [['아멜리', '순례길에 도적이 들끓어 아무도 길을 나서지 못해요.'], ['아멜리', '순례자들을 지켜 주신다면, 이 발로 당신의 용병단과 함께 걷겠습니다.']],
    chapters: [
      { province: 'granary', type: 'escort', enemy: '산적', title: '밀밭 순례길',
        trialLine: ['아멜리', '돌아오셨군요. 덕분에 한결 마음이 놓여요.'],
        trialAfter: [['아멜리', '고마워요. 이제 다음은 숲길이에요.']],
        before: [['아멜리', '순례단이 밀밭을 지나요. 앞뒤를 지켜 주세요.']], after: [['아멜리', '모두 무사합니다. 다음은 숲길이에요.']] },
      { province: 'sanctuary', type: 'escort', enemy: '들늑대', title: '숲의 성소',
        trialLine: [null, '막 돌아온 대원들을 아멜리가 맨발로 다가와 하나하나 살피고는, 환하게 웃었습니다.'],
        trialAfter: [['아멜리', '시험은 끝났어요. 이제 당신과 함께 걷겠어요.']],
        before: [['아멜리', '숲속 옛 성소까지가 순례의 끝이에요. 숲길엔 늑대가 많아요. 끝까지 지켜 주세요.']], after: [['아멜리', '순례는 끝났습니다. 이제 당신과 함께 걷겠어요.']] },
    ],
    join: [['아멜리', '길 위의 사람들을 지키는 것, 그게 제 맹세입니다. 당신의 대원들도요.']],
    trialRelax: '어디로 가는 길이든 길은 길이에요. 지켜 주세요.', trialFail: '이번엔 길이 험했네요. 그래도 순례는 끝나지 않았어요. 다시 함께 걸어요.',
  },

  // ── 중반 영입 과제 대상 1 (추가) ──
  hexer: {
    name: '벨라도나', title: '저주 거래상', trait: 'greedy', look: { skin: '#f5d6b8', hair: '#3a3f6b', longHair: true },
    intro: [['벨라도나', '저주를 팔다 보면 원한도 사지. 경쟁 마녀가 늪에서 내 고객들을 저주하고 있어.'], ['벨라도나', '그 마녀의 표식을 부숴 주면, 내 저주는 앞으로 네 적에게만 걸어 주지.']],
    chapters: [
      { province: 'witchwood', type: 'magic', title: '늪에 박힌 저주 표식',
        trialLine: ['벨라도나', '돌아왔네? 불운이 안 따라붙은 걸 보니 운도 실력이야.'],
        trialAfter: [['벨라도나', '솜씨는 인정할게. 이제 그 표식 주인 차례야.']],
        before: [['벨라도나', '늪 곳곳에 저주 표식이 박혀 있어. 잘못 건드리면 괴물이 깨어나니까, 괴물째로 정리해 줘.']], after: [['벨라도나', '표식은 부쉈어. 이제 그 주인 차례야.']] },
      { province: 'cursemarket', type: 'magic', title: '황야의 저주 시장',
        trialLine: ['벨라도나', '일을 깔끔하게 끝냈다며? 이 정도면 내 저주를 맡겨도 손해는 안 보겠어.'],
        before: [['벨라도나', '그 마녀는 붉은 모래 황야의 저주 시장에 숨었어. 찾아가서 끌어내 줘.']], after: [['벨라도나', '거래 끝. 이제 내 저주는 네 편이야.']] },
    ],
    join: [['벨라도나', '좋은 거래였어. 앞으로 네 적의 불운은 전부 내 작품일 거야.']],
    trialRelax: '저주는 어디에나 붙어. 어디서든 좋아.', trialFail: '손해 봤네. 뭐, 거래는 아직 유효해. 한 번 더 걸어 보자고.',
  },
  liberator: {
    name: '카토', title: '쇠사슬을 끊은 자', trait: 'brave', look: { skin: '#8d5a3b', hair: '#2b1d14', longHair: false },
    intro: [['카토', '노예 상인들이 아직도 황야에서 사람을 사고판다. 나도 그 쇠사슬에 묶여 있었지.'], ['카토', '갇힌 자들을 풀어 준다면, 이 주먹을 네 용병단을 위해 쓰겠다.']],
    chapters: [
      { province: 'oasis', type: 'escort', enemy: '사막 도적', title: '탈출한 노예들',
        trialLine: ['카토', '돌아왔나. 잘 버텨 냈군. 좋은 출발이다.'],
        trialAfter: [['카토', '고맙다. 이제 황야의 노예 시장을 부술 차례다.']],
        before: [['카토', '도망친 사람들이 오아시스로 가고 있다. 뒤쫓는 추격대를 네가 막아 줘야 한다.']], after: [['카토', '모두 살았다. 이제 황야의 노예 시장을 부술 차례다.']] },
      { province: 'redsand', type: 'hunt', enemy: '전갈 거인', title: '황야의 노예 시장 붕괴',
        trialLine: [null, '시험을 마치고 돌아온 용병단을 보고, 카토가 굳게 쥐고 있던 주먹을 천천히 폈습니다.'],
        trialAfter: [['카토', '이 정도면 맡길 만하다. 이제 내가 갚을 차례다.']],
        before: [['카토', '노예 상인들이 전갈 거인을 경비로 쓴다. 놈부터 쓰러뜨려 줘.']], after: [['카토', '쇠사슬은 끊어졌다. 이제 내가 갚을 차례다.']] },
    ],
    join: [['카토', '나는 자유롭게 싸운다. 그리고 그 싸움을 네 용병단에 건다.']],
    trialRelax: '싸울 곳은 가리지 않는다. 누구를 지키는지만 보겠다.', trialFail: '이번엔 졌다. 하지만 쓰러져도 다시 일어나면 된다. 한 번 더 가자.',
  },
  admiral: {
    name: '마렌', title: '퇴역 제독', trait: 'genius', look: { skin: '#f2c9a0', hair: '#c9c2b8', longHair: false },
    intro: [['마렌', '자유 도시 의회가 나를 퇴역시켰지만, 바다는 아직 날 부르고 있소.'], ['마렌', '연안을 어지럽히는 놈들을 함께 정리해 준다면, 남은 함대 전술을 그대에게 넘기겠소.']],
    chapters: [
      { province: 'port', type: 'defense', enemy: '리자드맨', title: '세렌 부두 방어',
        trialLine: ['마렌', '돌아왔구려. 첫 항해는 잘 마쳤소.'],
        trialAfter: [['마렌', '항로가 곧구려. 놈들의 기지는 등대곶 쪽에 있소.']],
        before: [['마렌', '도마뱀 해적들이 부두를 노리고 있소. 상륙 지점을 막아야 하오.']], after: [['마렌', '부두는 지켰소. 놈들의 기지는 등대곶 쪽에 있소.']] },
      { province: 'lighthouse', type: 'explore', enemy: '하피', title: '해적 기지 정찰',
        trialLine: ['마렌', '잘 해냈구려. 훌륭한 항적이었소. 배는 없어도 그대들은 이미 함대요.'],
        trialAfter: [['마렌', '좋은 항해였소. 이제 그대의 제독이 되겠소.']],
        before: [['마렌', '하피가 지키는 교역로 바깥 절벽 뒤에 기지가 있소. 정찰을 부탁하오.']], after: [['마렌', '기지 위치를 의회에 넘겼소. 이제 그대의 제독이 되겠소.']] },
    ],
    join: [['마렌', '함대는 없어도 전술은 남았소. 그대의 용병단을 함대처럼 움직여 보이겠소.']],
    trialRelax: '항로는 가리지 않소. 물때만 놓치지 마오.', trialFail: '이번 항해는 좌초했구려. 허나 바다는 넓소. 다시 나가 보시오.',
  },
  elfwarden: {
    name: '세레니엘', title: '숲의 수호대장', trait: 'diligent', look: { skin: '#f5d6b8', hair: '#c9c2b8', longHair: true },
    intro: [['세레니엘', '원로회는 인간을 믿지 않아요. 하지만 당신들이 숲을 위해 싸운 걸 봤어요.'], ['세레니엘', '고대 숲 깊은 곳의 위협을 함께 걷어 낸다면, 순찰대를 이끌고 당신 곁에 서겠어요.']],
    chapters: [
      { province: 'silverwood', type: 'defense', enemy: '거대 거미', title: '순찰로 사수',
        trialLine: ['세레니엘', '돌아오셨군요. 숲이 당신들 발소리를 기억하기 시작했어요.'],
        trialAfter: [['세레니엘', '고마워요. 숲의 아픔은 이게 다가 아니에요. 근원은 더 깊은 숲에 있어요.']],
        before: [['세레니엘', '거미 떼가 순찰로를 끊었어요. 길을 되찾아 주세요.']], after: [['세레니엘', '길은 열렸어요. 근원은 더 깊은 숲에 있어요.']] },
      { province: 'mossruin', type: 'hunt', enemy: '숲 트롤', title: '고대 숲의 트롤',
        trialLine: ['세레니엘', '돌아온 당신들을 순찰대가 먼저 알아봤어요. 합격이에요.'],
        before: [['세레니엘', '트롤들이 고대 숲의 신성한 나무를 베고 있어요. 막아 주세요.']], after: [['세레니엘', '숲이 당신을 기억할 거예요. 저도요.']] },
    ],
    join: [['세레니엘', '은빛 숲 순찰대는 오늘부터 당신의 용병단과 함께합니다.']],
    trialRelax: '어느 숲길이든 좋아요. 지키려는 마음이 보이면 돼요.', trialFail: '아쉬워요. 그래도 저는 기다릴게요. 다시 한 번 보여 주세요.',
  },

  // ── 중반 영입 과제 대상 2 (추가) ──
  siegemaster: {
    name: '오토', title: '성벽 파괴자', trait: 'genius', look: { skin: '#e0ac7e', hair: '#5a3720', longHair: false },
    intro: [['오토', '내가 설계한 투석기를 시험할 상대가 필요하오. 마침 발렌 외곽에 오크 요새가 있소.'], ['오토', '시험을 도와준다면 내 공성 기술을 전부 그대의 용병단에 바치겠소.']],
    chapters: [
      { province: 'valen', type: 'hunt', enemy: '오크', title: '오크 요새 시험 포격',
        trialLine: ['오토', '돌아왔소! 결과가 계산과 거의 맞았소. 첫 시험은 합격이오.'],
        trialAfter: [['오토', '그대들 덕에 자료가 모였소! 하지만 더 단단한 성벽이 필요하오.']],
        before: [['오토', '오크 요새에 시험 포격을 할 참이오. 오크들이 성벽 밖으로 몰려나올 테니 투석기를 지켜 주시오.']], after: [['오토', '명중률 팔 할! 하지만 더 단단한 성벽이 필요하오.']] },
      { province: 'frost', type: 'defense', enemy: '서리 트롤', title: '얼어붙은 성벽',
        trialLine: ['오토', '제때 돌아왔구려. 기록을 보니 오차가 하나도 없소. 합격이오!'],
        before: [['오토', '서리 협곡의 얼음 성벽이야말로 최고의 시험대라오. 트롤들이 몰려올 테니 포대를 지켜 주시오.']], after: [['오토', '완벽하오. 이제 어떤 성벽이든 무너뜨릴 수 있소.']] },
    ],
    join: [['오토', '공성 기술자 오토, 그대의 용병단에 합류하오. 성문이 보이면 불러 주시오.']],
    trialRelax: '어디서 싸워도 오차는 같소. 어느 의뢰든 좋소.', trialFail: '오차가 컸구려. 괜찮소, 다시 계산하면 되오. 다음 포격을 기다리겠소.',
  },
  inquisitorlord: {
    name: '발타자르', title: '심문관장', trait: 'diligent', look: { skin: '#f2c9a0', hair: '#2b1d14', longHair: false },
    intro: [['발타자르', '대성당령에 첩자가 숨어 있다. 교단은 용병에게 이 일을 맡기는 것을 수치로 여기지.'], ['발타자르', '그러나 나는 결과만 본다. 첩자를 찾아내면, 심문소의 힘을 그대에게 빌려주겠다.']],
    chapters: [
      { province: 'inquisition', type: 'defense', enemy: '망령', title: '심문소의 망령',
        trialLine: ['발타자르', '돌아왔군. 거짓은 없었다. 첫 시험은 통과다.'],
        trialAfter: [['발타자르', '보고는 읽었다. 그사이 첩자가 늪으로 달아났다는 소식이 왔다.']],
        before: [['발타자르', '첩자가 심문소 지하의 망령을 풀어 놓았다. 증거를 지켜라.']], after: [['발타자르', '증거는 지켰다. 첩자는 늪으로 달아났다.']] },
      { province: 'mist', type: 'hunt', enemy: '리자드맨', title: '늪으로 달아난 첩자',
        trialLine: ['발타자르', '돌아온 보고를 읽었다. 기록과 어긋남이 없다. 통과다.'],
        trialAfter: [['발타자르', '나는 결과만 본다. 그대는 신뢰할 만하다.']],
        before: [['발타자르', '첩자가 리자드맨 부락에 숨었다. 놓치지 마라.']], after: [['발타자르', '자백을 받았다. 그대는 신뢰할 만하다.']] },
    ],
    join: [['발타자르', '심문관장 발타자르, 그대의 용병단에 서겠다. 배신자는 내가 가려낸다.']],
    trialRelax: '장소는 따지지 않는다. 증거만 가져와라.', trialFail: '허점이 있었다. 판결은 미루겠다. 다시 증명해 보아라.',
  },
  pirateking: {
    name: '크림슨', title: '붉은 돛의 해적왕', trait: 'greedy', look: { skin: '#c68a5c', hair: '#8c2f2f', longHair: true },
    intro: [['크림슨', '내 보물섬 지도를 하피 놈들이 물고 갔다. 해적왕 체면이 말이 아니지.'], ['크림슨', '지도를 되찾아 주면, 내 선원들과 금고 열쇠를 네 용병단에 맡기지.']],
    chapters: [
      { province: 'harpyrock', type: 'hunt', enemy: '하피', title: '하피 둥지의 지도',
        trialLine: ['크림슨', '하! 살아서 돌아왔군. 바다에서도 통하겠어.'],
        trialAfter: [['크림슨', '솜씨 좋군! 하지만 지도는 아직 반쪽뿐이야. 나머지는 붉은 협곡 사막 도적 손에 있어.']],
        before: [['크림슨', '보물 지도 조각이 바위섬 첨탑의 하피 둥지에 있어. 하나도 빠짐없이 찾아와.']], after: [['크림슨', '반쪽은 찾았다. 나머지는 붉은 협곡 사막 도적 손에 있어.']] },
      { province: 'redgorge', type: 'escort', enemy: '사막 도적', title: '보물섬으로 가는 길',
        trialLine: ['크림슨', '네 용병단이 돌아왔다는 소문이 벌써 돌았어. 이 정도면 붉은 돛을 올릴 만하군.'],
        trialAfter: [['크림슨', '해적왕은 의리가 있지. 이제 같은 배를 탄 셈이야.']],
        before: [['크림슨', '도적들한테서 지도를 되찾아 바다로 가져간다. 항구까지 운반을 지켜 줘.']], after: [['크림슨', '보물은 네 몫도 있다. 해적왕은 의리가 있지.']] },
    ],
    join: [['크림슨', '붉은 돛은 이제 네 깃발 옆에서 펄럭인다. 약탈할 곳만 알려 줘.']],
    trialRelax: '항구든 사막이든 해적은 안 가려. 이기고만 와.', trialFail: '물에 빠졌군! 해적왕은 사람을 안 버려. 다시 닻 올려.',
  },
  frostjarl: {
    name: '비요른', title: '서리 협곡의 영주', trait: 'sturdy', look: { skin: '#f5d6b8', hair: '#e3c565', longHair: true },
    intro: [['비요른', '협곡의 겨울이 길어지고, 설인들이 마을로 내려온다. 내 영지 사람들이 얼어 죽고 있다.'], ['비요른', '겨울을 함께 버텨 준다면, 서리 영주의 도끼를 네 용병단에 걸겠다.']],
    chapters: [
      { province: 'frost', type: 'hunt', enemy: '설인', title: '설인 사냥',
        trialLine: ['비요른', '돌아왔군. 눈 쌓인 땅에서도 설 만한 발걸음이다.'],
        trialAfter: [['비요른', '도끼를 나란히 들 만하군. 하지만 이 겨울을 몰고 온 건 설인이 아니다. 더 큰 놈이 있다.']],
        before: [['비요른', '설인들이 곡물 창고를 노린다. 겨울을 날 식량이다. 지켜 다오.']], after: [['비요른', '창고는 지켰다. 하지만 놈들을 몰아낸 건 더 큰 놈이다.']] },
      { province: 'frost', type: 'defense', enemy: '서리 트롤', title: '긴 겨울의 끝',
        trialLine: [null, '막 돌아온 용병단 앞에서, 비요른이 도끼날을 땅에 내리고 고개를 끄덕였습니다.'],
        before: [['비요른', '서리 트롤 무리가 영지로 내려온다. 여기서 끝내 다오.']], after: [['비요른', '봄이 오겠군. 북부는 은혜를 잊지 않는다.']] },
    ],
    join: [['비요른', '서리 영주 비요른, 네 용병단의 방벽이 되겠다. 겨울처럼 무너지지 않는.']],
    trialRelax: '겨울은 어디에나 온다. 어디서 싸워도 상관없다.', trialFail: '쓰러졌군. 하지만 겨울은 길고, 다시 일어설 시간은 충분하다.',
  },

  // ── 후반 영입 과제 대상 (추가) ──
  archmagus: {
    name: '에우리아', title: '마지막 대현자', trait: 'genius', look: { skin: '#f5d6b8', hair: '#ffffff', longHair: true },
    intro: [['에우리아', '마탑이 무너진 뒤로 대현자는 나 하나 남았어요. 그리고 재앙의 기척을 느끼는 것도 나뿐이죠.'], ['에우리아', '고대의 봉인 서고를 지켜 준다면, 내 모든 지식을 당신의 용병단에 쓰겠어요.']],
    chapters: [
      { province: 'starvault', type: 'magic', enemy: '리치의 망령', title: '봉인 서고를 노리는 리치의 망령',
        trialLine: ['에우리아', '계산에 없던 변수는 당신들이었어요. 좋은 쪽으로요. 통과예요.'],
        trialAfter: [['에우리아', '수고했어요. 하지만 마지막 금서는 서고에 없어요. 용의 등뼈 산맥에 있어요.']],
        before: [['에우리아', '리치의 망령이 서고의 금서를 노려요. 책 한 권이라도 넘어가면 안 돼요. 막아 주세요.']], after: [['에우리아', '서고는 지켰어요. 마지막 금서는 용의 등뼈 산맥에 있어요.']] },
      { province: 'lavacave', type: 'explore', enemy: '가고일', title: '산맥의 마지막 금서',
        trialLine: [null, '마침내 돌아온 용병단을, 에우리아가 한참 바라보다 작게 고개를 끄덕였습니다.'],
        trialAfter: [['에우리아', '당신들이라면 믿고 맡길 수 있겠어요. 재앙에 맞설 준비를 함께 해요.']],
        before: [['에우리아', '마지막 금서는 가고일들이 지키는 고대 도서관 안에 있어요. 조심해서 가져와 주세요.']], after: [['에우리아', '이제 별을 떨어뜨리는 주문을 쓸 수 있어요. 재앙에게요.']] },
    ],
    join: [['에우리아', '마지막 대현자 에우리아, 당신의 용병단과 함께 재앙에 맞서겠어요.']],
    trialRelax: '어떤 일이든 괜찮아요. 결과가 말해 줄 거예요.', trialFail: '이번엔 계산이 어긋났네요. 괜찮아요, 저는 기다릴게요. 다시 해 봐요.',
  },
  lightbearer: {
    name: '루치아', title: '빛을 든 사도', trait: 'lucky', look: { skin: '#f2c9a0', hair: '#e3c565', longHair: true },
    intro: [['루치아', '예언에 따르면 어둠이 오기 전에 빛을 든 자가 용병들과 함께 선다고 해요. 그게 저래요.'], ['루치아', '어둠에 잠식된 땅을 함께 정화해 주세요. 그러면 예언대로 당신 곁에 서겠어요.']],
    chapters: [
      { province: 'mist', type: 'defense', enemy: '망령', title: '어둠에 잠긴 수도원',
        trialLine: ['루치아', '돌아오셨군요. 새벽이 한 뼘 가까워졌어요.'],
        trialAfter: [['루치아', '고마워요. 어둠은 여기만이 아니에요. 북쪽에도 있어요.'], ['루치아', '예언에는 뒷구절이 있어요. 「그가 빛을 지키면 날개는 깃털로 남고, 그가 어둠을 택하면 날개가 다시 내려와 그를 심판하리라.」']],
        before: [['루치아', '가라앉은 수도원이 망령들에게 잠식됐어요. 빛을 되찾게 도와주세요.']], after: [['루치아', '수도원에 다시 빛이 들어요. 하지만 어둠은 북쪽에도 있어요.'],
          // 예언의 뒷구절 (world_v2.json angels.prophecy): 소개(intro)가 아니라 1장을 마친 뒤 — 해금 키 story:lightbearer:0 (docs/world_v2/SPOILERS.md 12, M8)
          ['루치아', '예언에는 뒷구절이 있어요. 「그가 빛을 지키면 날개는 깃털로 남고, 그가 어둠을 택하면 날개가 다시 내려와 그를 심판하리라.」']] },
      { province: 'frost', type: 'magic', enemy: '해골 병사', title: '협곡의 검은 제단',
        trialLine: ['루치아', '한 분도 잃지 않고 돌아오셨군요. 빛을 지킨다는 게 이런 거였어요.'],
        before: [['루치아', '협곡의 검은 제단을 망자들이 차지했어요. 해골 병사들이 지키고 있어요.']], after: [['루치아', '예언은 이루어졌어요. 이제 당신의 빛이 될게요.']] },
    ],
    join: [['루치아', '빛의 사도 루치아, 당신의 대원들 곁에서 새벽을 가져오겠어요.']],
    trialRelax: '빛이 필요한 곳이면 어디든 좋아요. 어느 일이든요.', trialFail: '오늘은 어둠이 이겼네요. 하지만 저는 떠나지 않아요. 다시 해 봐요.',
  },
  shadowqueen: {
    name: '니클라', title: '그림자 길드의 여왕', trait: 'greedy', look: { skin: '#e0ac7e', hair: '#1b1420', longHair: true },
    intro: [['니클라', '그림자 길드 안에 반역자가 생겼어. 여왕으로서 체면이 안 서지.'], ['니클라', '반역자를 처리해 주면, 대륙 모든 그림자가 네 용병단을 위해 움직일 거야.']],
    chapters: [
      { province: 'verna', type: 'defense', enemy: '산적', title: '여왕의 은신처',
        trialLine: ['니클라', '돌아왔네. 그림자 하나 안 흘리고. 마음에 들어.'],
        before: [['니클라', '반역자들이 내 은신처를 덮친대. 손님 대접을 해 줘.']], after: [['니클라', '훌륭해. 이제 반역자 두목 차례야.']] },
      { province: 'oasis', type: 'hunt', enemy: '사막 도적', title: '반역자의 최후',
        trialLine: ['니클라', '일을 조용히 끝냈더군. 발소리 하나 안 남기고. 여왕이 직접 합격을 내리지.'],
        before: [['니클라', '두목은 사막 도적들 사이에 숨었어. 조용히 끝내 줘.']], after: [['니클라', '그림자는 이제 네 편이야. 여왕의 약속이지.']] },
    ],
    join: [['니클라', '밤의 여왕 니클라, 네 용병단에 그림자를 드리우지. 적들은 잠들지 못할 거야.']],
    trialRelax: '그림자는 어디에나 있어. 어디서든 증명해 봐.', trialFail: '흔적이 남았네. 괜찮아, 기회는 또 줄게. 지켜볼게.',
  },
  titan: {
    name: '우르그', title: '거인의 피', trait: 'brave', look: { skin: '#c68a5c', hair: '#5a3720', longHair: true },
    intro: [['우르그', '나는 거인의 피를 이은 부족의 전사다. 용의 등뼈 산맥에 조상의 무덤이 있지.'], ['우르그', '무덤을 지키는 것을 도와주면, 거인의 힘을 네 용병단에 빌려주겠다.']],
    chapters: [
      { province: 'rockfort', type: 'hunt', enemy: '전갈 거인', title: '조상의 길',
        trialLine: ['우르그', '돌아왔군. 전갈 거인을 쓰러뜨릴 힘은 있구나. 첫 시험은 됐다.'],
        trialAfter: [['우르그', '힘은 보았다. 하지만 무덤은 와이번이 날아드는 곳이다.']],
        before: [['우르그', '조상의 무덤으로 가는 길목을 전갈 거인이 막았다. 네 힘으로 열어 봐라.']], after: [['우르그', '길은 열렸다. 무덤은 와이번이 날아드는 곳이다.']] },
      { province: 'giantbarrow', type: 'defense', enemy: '와이번', title: '거인의 무덤',
        trialLine: [null, '시험을 마치고 돌아온 용병단 앞에서, 우르그가 커다란 손으로 가슴을 한 번 쳤습니다. 전사의 인사였습니다.'],
        trialAfter: [['우르그', '너희는 강하다. 이제 네 전쟁을 돕겠다.']],
        before: [['우르그', '와이번들이 조상의 뼈를 노린다. 무덤을 지켜라.']], after: [['우르그', '조상들이 편히 잠든다. 이제 네 전쟁을 돕겠다.']] },
    ],
    join: [['우르그', '거인의 피 우르그, 네 용병단의 맨 앞에 선다. 전열은 내가 부순다.']],
    trialRelax: '싸움은 어디서든 싸움이다. 힘을 보여라.', trialFail: '쓰러졌군. 거인의 피는 한 번 졌다고 식지 않는다. 다시 와라.',
  },
  // ── 갈림길 3:3 새 대장 (주인 12-03 「양쪽 모두 3:3」, plan §19) — 그림 없음: 절차 외형(look·L()) 으로 그려진다 ──
  purifier: {
    name: '레오폴트', title: '정화의 불꽃', trait: 'diligent', look: { skin: '#f2c9a0', hair: '#8c2f2f', longHair: false },
    intro: [['레오폴트', '빛이 닿지 않는 곳은 불로 밝힌다. 교단의 오랜 말이오. 어둠이든 모래 이교도든, 나는 그 말을 글자 그대로 믿는 사람이오.'], ['레오폴트', '마탑 폐허에서 불탄 자들의 혼이 일어난다는 보고가 왔소. 함께 가서 끝까지 잠재워 준다면, 내 불을 그대의 용병단에 걸겠소.']],
    chapters: [
      { province: 'towerruin', type: 'magic', enemy: '망령', title: '무너진 서고의 혼',
        trialLine: ['레오폴트', '돌아왔구려. 불길이 꺼지지 않았으니 첫 시험은 통과요.'],
        trialAfter: [['레오폴트', '불길 앞에서도 곧게 섰구려. 다음은 묘지 언덕이오. 그쪽 망자들은 잠들 생각이 없다더군.']],
        before: [['레오폴트', '무너진 서고의 책장 사이로 망령들이 떠돈다. 교단이 「정화」하겠다고 맡은 땅이오. 그 마무리를 그대들이 맡아 주시오.']], after: [['레오폴트', '혼들은 잠들었소. 다음은 묘지 언덕이오. 그쪽 망자들은 잠들 생각이 없다더군.']] },
      { province: 'graveyard', type: 'defense', enemy: '해골 병사', title: '묘지 언덕의 화장터',
        trialLine: ['레오폴트', '끝까지 버텨 냈구려. 한 걸음도 물러서지 않았소. 이 불꽃이 인정하겠소. 시험은 통과요.'],
        trialAfter: [['레오폴트', '그대들은 물러서지 않았소. 이제 내가 그대의 불이 되겠소.']],
        before: [['레오폴트', '묘지 언덕의 망자들이 원정대 진지로 내려온다. 화장 불이 꺼지기 전에 막아 주시오.']], after: [['레오폴트', '불은 꺼지지 않았소. 그대들도 물러서지 않았고. 이제 내가 그대의 불이 되겠소.']] },
    ],
    join: [['레오폴트', '성화 마도사 레오폴트, 그대의 용병단에 합류하오. 불길이 필요한 곳이면 어디든 부르시오.']],
    trialRelax: '불은 어디서든 탈 수 있소. 어느 의뢰든 좋소.', trialFail: '불씨가 꺼질 뻔했소. 허나 아직 타고 있소. 다시 해 보시오.',
  },
  censer: {
    name: '아그네스', title: '향로를 든 척후', trait: 'lucky', look: { skin: '#e0ac7e', hair: '#5a3720', longHair: true },
    intro: [['아그네스', '성전 기사단 앞에는 늘 척후가 가. 숲이든 모래든, 향로 연기 속에 숨어 먼저 들어가는 게 우리 일이지.'], ['아그네스', '이번엔 내 척후대가 돌아오지 못했어. 남은 애들을 데려오게 도와주면, 앞으로 네 용병단 앞에서 연기를 피워 줄게.']],
    chapters: [
      { province: 'bellpass', type: 'explore', enemy: '가고일', title: '종루 고개의 끊긴 신호',
        trialLine: ['아그네스', '돌아왔네. 연기 한 줄기 안 흐트러졌어. 첫 시험은 통과야.'],
        trialAfter: [['아그네스', '수고했어. 그사이 우리 쪽에서 흔적을 찾았어. 애들은 남쪽 빛의 들판으로 돌아가려 했어.']],
        before: [['아그네스', '마지막 신호는 종루 고개 너머에서 왔어. 가고일들이 고갯길을 차지했어. 놈들 눈을 피해 고개를 넘어 줘.']], after: [['아그네스', '흔적을 찾았어. 애들은 고개를 넘어 남쪽 빛의 들판으로 돌아가려 했어.']] },
      { province: 'lightfield', type: 'escort', enemy: '산적', title: '빛의 들판으로 돌아오는 길',
        trialLine: ['아그네스', '끝까지 길을 열었다며? 한 치도 흐트러지지 않았네. 통과야.'],
        trialAfter: [['아그네스', '…이번엔 내가 너한테 빚졌네. 진짜로.']],
        before: [['아그네스', '살아남은 애들이 빛의 들판 끝에 숨어 있어. 들판을 떠도는 산적들이 먼저 냄새를 맡았고. 원정대 야영지까지만 데려가 줘.']], after: [['아그네스', '다 데려왔어. 한 명도 빠짐없이. …이번엔 내가 너한테 빚졌네.']] },
    ],
    join: [['아그네스', '척후 아그네스, 오늘부터 네 용병단 앞에서 길을 연다. 연기가 피어오르면 내가 거기 있는 거야.']],
    trialRelax: '길은 어디로든 나 있어. 아무 의뢰나 좋아.', trialFail: '길을 잃었네. 괜찮아, 척후는 되돌아오는 게 일이야.',
  },
  mooncaller: {
    name: '이슈린', title: '달빛 샘의 무녀', trait: 'genius', look: { skin: '#f5d6b8', hair: '#3a3f6b', longHair: true },
    intro: [['이슈린', '달빛 샘이 흐려지고 있어요. 숲 어귀에는 교단 기사단까지 와 있는데, 샘이 마르면 숲의 상처도 더는 아물지 않아요.'], ['이슈린', '샘을 더럽히는 것들을 함께 걷어 내 주세요. 그러면 달의 노래를 당신의 용병단을 위해 부를게요.']],
    chapters: [
      { province: 'moonwell', type: 'defense', enemy: '거대 거미', title: '달빛 샘의 밤',
        trialLine: ['이슈린', '돌아오셨군요. 달빛이 조금 맑아졌어요.'],
        trialAfter: [['이슈린', '고마워요. 하지만 샘이 흐려진 까닭은 따로 있어요.'], ['이슈린', '흐린 기운은 안개 해안에서 흘러들고 있어요.']],
        before: [['이슈린', '거미 떼가 샘 둘레에 알을 슬고 있어요. 달이 뜨기 전에 막아 주세요.']], after: [['이슈린', '샘이 숨을 쉬어요. 하지만 흐린 기운은 안개 해안에서 흘러들고 있어요.']] },
      { province: 'mistshore', type: 'magic', enemy: '늪 슬라임', title: '안개 해안의 흐린 물',
        trialLine: ['이슈린', '돌아온 당신들에게서 맑은 기운이 느껴져요. 통과예요.'],
        trialAfter: [['이슈린', '달이 당신들을 지켜보았어요. 이제 제 노래는 당신의 것이에요.']],
        before: [['이슈린', '해안 숲에 썩은 물웅덩이가 번져요. 그 안에서 무언가 자라고 있어요. 다 자라기 전에 걷어 내 주세요.']], after: [['이슈린', '물이 다시 맑아졌어요. 약속대로, 제 노래는 이제 당신 것이에요.']] },
    ],
    join: [['이슈린', '달의 무녀 이슈린, 당신의 용병단과 함께 걸을게요. 다친 사람은 제게 맡겨요.']],
    trialRelax: '어디서든 괜찮아요. 맑은 마음이 닿는 곳이면요.', trialFail: '이번엔 물이 흐려졌네요. 그래도 달은 다시 떠요. 한 번 더 해 봐요.',
  },
  rootkeeper: {
    name: '아르보렌', title: '세계수의 뿌리지기', trait: 'sturdy', look: { skin: '#f2c9a0', hair: '#d8d0b8', longHair: true },
    intro: [['아르보렌', '세계수 그루터기 아래에서 뿌리가 썩어 간다. 교단의 성전 협박에도 원로회는 숲의 침묵만 외고 있지.'], ['아르보렌', '천 년을 지켜 온 나도 혼자서는 힘에 부친다. 숲을 함께 지켜 준다면, 이 늙은 몸을 네 용병단의 맨 앞에 세우겠다.']],
    chapters: [
      { province: 'spidervale', type: 'explore', enemy: '거대 거미', title: '거미 골짜기의 옛 뿌리길',
        trialLine: ['아르보렌', '돌아왔구나. 천 년 만에 믿음직한 발소리를 듣는다. 첫 시험은 됐다.'],
        trialAfter: [['아르보렌', '수고했다. 그사이 알아냈다. 썩은 냄새를 따라 트롤들이 숲 사원 쪽으로 몰려가고 있다.']],
        before: [['아르보렌', '옛 엘프들이 뿌리를 살피던 길이 거미 골짜기 밑으로 나 있다. 거미들이 그 길에 둥지를 틀었다. 치워 다오.']], after: [['아르보렌', '길은 찾았다. 썩은 냄새를 따라 트롤들이 숲 사원 쪽으로 몰려가고 있다.']] },
      { province: 'elftemple', type: 'defense', enemy: '숲 트롤', title: '숲 사원의 불침번',
        trialLine: [null, '마침내 돌아온 용병단을 보고, 아르보렌이 오래 굳어 있던 어깨를 천천히 풀었습니다.'],
        trialAfter: [['아르보렌', '천 년 만에 처음으로, 남에게 등을 맡겨 보겠다.']],
        before: [['아르보렌', '원로회는 회당 문을 닫고 들어앉았다. 사원이 무너지면 숲의 노래도 끊긴다. 트롤을 한 발짝도 들이지 말아 다오.']], after: [['아르보렌', '사원은 버텼다. 천 년 만에 처음으로, 남에게 등을 맡겨 보겠다.']] },
    ],
    join: [['아르보렌', '뿌리지기 아르보렌, 이제 네 용병단의 방패가 되마. 내가 뿌리내린 땅은 어떤 적도 넘지 못한다.']],
    trialRelax: '어디서든 좋다. 끝까지 버티는지만 보겠다.', trialFail: '버티지 못했구나. 늙은 몸은 기다릴 줄 안다. 다시 해라.',
  },
  // ── 교단 대장 둘 더 (주인 12-04 「교단 대장을 늘리는걸로」, plan §22) — 그림 없음: 절차 외형(look·L()) 으로 그려진다 ──
  crusader: {
    name: '콘라트', title: '성전 기사단장', trait: 'brave', look: { skin: '#f2c9a0', hair: '#6a4a2a', longHair: false },
    intro: [['콘라트', '기사단은 숲 어귀에서 멈춰 섰소. 원로회가 숲을 닫았으니 성전은 기다리라는 명이 내려왔지.'], ['콘라트', '기다리는 동안 칼을 녹슬게 둘 수는 없소. 순례길과 종루 고개를 함께 지켜 준다면, 성전 기사단의 깃발을 그대의 용병단 앞에 세우겠소.']],
    chapters: [
      { province: 'pilgrimroad', type: 'hunt', enemy: '들늑대', title: '순례길의 늑대 떼',
        trialLine: ['콘라트', '돌아왔구려. 첫 시험은 통과요.'],
        trialAfter: [['콘라트', '수고했소. 다음은 종루 고개요. 고개 수도원 위 하늘이 시끄럽다더군.']],
        before: [['콘라트', '순례길에 늑대 떼가 내려왔소. 지팡이 하나 든 순례자들이 쓰러지고 있지. 길 위에 한 마리도 남기지 마시오.']], after: [['콘라트', '길은 깨끗해졌소. 다음은 종루 고개요. 고개 수도원 위 하늘이 시끄럽다더군.']] },
      { province: 'bellpass', type: 'defense', enemy: '하피', title: '종루 고개의 깃발',
        trialLine: ['콘라트', '한 사람도 잃지 않고 돌아왔다 들었소. 기사로서 인정하오.'],
        trialAfter: [['콘라트', '기사단 아닌 자들과 나란히 선 건 처음인데, 나쁘지 않았소.']],
        before: [['콘라트', '하피 떼가 고갯마루를 차지했소. 고개 수도원에 기사단 깃발이 걸려 있소. 순례자들이 다 넘을 때까지 깃발을 지키시오.']], after: [['콘라트', '깃발은 한 번도 기울지 않았소. 기사단 아닌 자들과 나란히 선 건 처음인데, 나쁘지 않았소.']] },
    ],
    join: [['콘라트', '성전 기사단장 콘라트, 그대의 용병단에 깃발을 맡기겠소. 이 깃발이 선 곳에서 물러서는 자는 없소.']],
    trialRelax: '성전은 길을 가리지 않소. 어느 의뢰든 좋소.', trialFail: '쓰러진 자리가 아프구려. 허나 깃발은 아직 서 있소. 다시 도전하시오.',
  },
  arbalest: {
    name: '힐데가르트', title: '성녀의 샘 파수대장', trait: 'diligent', look: { skin: '#e0ac7e', hair: '#4a2e1a', longHair: true },
    intro: [['힐데가르트', '성녀의 샘 물 한 모금을 마시려고 순례자들이 대륙을 건너와. 그 샘을 지키는 게 우리 석궁대야.'], ['힐데가르트', '숲에서 온 활잡이들은 샘 근처에 얼씬도 못 하게 해 왔어. 그런데 요즘은 능선에서 내려오는 것들이 순례자보다 많아. 샘과 순례 행렬을 함께 지켜 주면, 내 석궁대가 네 용병단의 등을 맡을게.']],
    chapters: [
      { province: 'saintspring', type: 'defense', enemy: '와이번', title: '능선에서 내려오는 날개',
        trialLine: ['힐데가르트', '돌아왔네. 시위 당기듯 숨 참고 있었는데, 이제 풀어도 되겠다.'],
        trialAfter: [['힐데가르트', '수고했어. 그런데 순례 행렬이 아직 순례자의 길 위에 있어. 산적이 꼬리를 물고 있대.']],
        before: [['힐데가르트', '와이번들이 등뼈 능선에서 샘으로 내려와. 물을 뜨러 온 순례자들이 먼저 노려져. 샘 둘레를 지켜 줘.']], after: [['힐데가르트', '샘은 지켰어. 그런데 순례 행렬이 아직 순례자의 길 위에 있어. 이번엔 사람이 문제야.']] },
      { province: 'pilgrimroad', type: 'escort', enemy: '산적', title: '샘으로 가는 순례 행렬',
        trialLine: ['힐데가르트', '한 사람도 안 잃고 돌아왔다며? …그럼 시험은 끝이야. 합격.'],
        trialAfter: [['힐데가르트', '…이제야 숨이 쉬어지네. 내 석궁은 이제 네 거야.']],
        before: [['힐데가르트', '산적들이 순례 행렬 꼬리를 물고 늘어졌어. 마지막 한 사람까지 샘에 닿게 해 줘.']], after: [['힐데가르트', '모두 샘에 닿았어. 물 뜨는 걸 보고서야 숨이 쉬어지네. 약속대로, 내 석궁은 이제 네 거야.']] },
    ],
    join: [['힐데가르트', '파수대장 힐데가르트, 오늘부터 네 용병단의 등을 지킨다. 내 화살이 닿는 데까지는 아무도 너희 등에 칼을 못 대.']],
    trialRelax: '어디서든 좋아. 쏠 곳을 가리는 석궁수는 없어.', trialFail: '빗나갔네. 하지만 시위는 아직 당겨져 있어. 다시 쏴 봐.',
  },
};
