// 그림 요청서 생성기: 게임 데이터(외형·직업·사연)에서 그림 요청서를 만든다.
// 실행: node tools/art/requests.js  → art/requests/phase{1,2,3}.json / .md (phase1 은 끝난 요청서 — 내용이 달라지면 --phase1 일 때만 다시 쓴다)
//       node tools/art/requests.js --standee  → art/requests/standee.json / .md (정지 전신 도트: 주점 주인·일반 단원 틀·지역 보스)
//   1단계 초상화·이벤트, 2단계 배경, 3단계 전투 캐릭터 시트 (tools/art/sheets.py 가 처리)
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..', '..');
const ctx = { console };
vm.createContext(ctx);
['data', 'classes', 'worlds/v2', 'world', 'content'].forEach((f) => {
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', `${f}.js`), 'utf8').replace("'use strict';", ''), ctx, { filename: f });
});
const D = vm.runInContext('({ CAPTAINS, CAPTAIN_CLASSES, HEROES, HERO_CLASSES, FACTIONS, CLASSES, STARTER_CAPTAINS, ENEMIES })', ctx);

// --motion: 프레임 방식 동작의 예산·예측 창·시그니처·마네킹 닮음 검사만 한다 (요청서 파일은 쓰지 않는다). 아래 motionMain.
//   node tools/art/requests.js --motion                 → 표 출력, FAIL 이 있으면 종료 코드 1
//   node tools/art/requests.js --motion --frames DIR|SET.aseprite [--frames ...]
//        → 4절의 마네킹 닮음에 쓸 프레임: receive.py 가 납품 .aseprite 에서 뽑은 frames/ 폴더(pose_measured.json 의 set)
//          또는 <set>.aseprite (헤드리스 Aseprite 로 여기서 뽑는다). 없으면 art/inbox/guides/<set>/<set>.aseprite 를 뽑고,
//          그것도 없으면 receive.py 가 받아서 뽑아 둔 <git common dir>/art-received/<set>/ ($ART_RECEIVED_DIR) 를 읽는다.
//          이 브랜치의 .aseprite 와 받아 둔 프레임의 art-inbox 판(pose_measured.json art_inbox 의 blob)이 다르면 art-inbox 에서 더 새 쪽을
//          재고(받아 둔 프레임이 새 판이면 그것) 어느 쪽을 쟀는지 WARN 으로 알린다.
//          art-inbox 에 있는데 받은 프레임이 없으면 "not delivered yet" 이 아니라 WARN (닮음을 재지 못함)
//   node tools/art/requests.js --motion-iou A.png B.png → 두 그림의 게임 크기(0.1654배) 실루엣 IoU
if (process.argv.includes('--motion') || process.argv.includes('--motion-iou')) {
  process.exitCode = motionMain(process.argv.slice(2));
  return;
}
// --standee: 정지 전신 도트 요청서만 (계획 docs/plans/2026-12-05_code_graphics_to_assets.md §3.1 — 대기 자세 한 장, 모션 그림 아님)
//   → art/requests/standee.json / standee.md. sheets.py · check_delivery.py · receive.py 가 phase3.json 과 함께 읽는다.
//   주점 주인 sheet/npc/barkeep (G70), 일반 단원 틀 sheet/merc/* 20 (G72, A14 열쇠 색), 지역 보스 12 (G73, 칸 112),
//   시트 없는 대장·영웅 (G74, manifest 에서 셈 — 12-07 대장 6 + 영웅 9).
//   (호출은 아래 FIGURE·HERO_FIGURE 정의 뒤 — G74 대장·영웅 전신이 인물 설정을 읽는다. const 라 그 전에 부르면 ReferenceError)
function standeeMain() {
  const BOSSES = vm.runInContext('BOSSES', ctx);
  const SCALE = 0.1654;   // 앵커 바렌과 같은 배율 (머리 110px → 게임 약 18px) — 아래 phase3 GPT_SCALE 과 같은 값
  const ANCHOR_SRC = 'art/inbox/sheet_captain_blademaster.png';   // 화풍 기준 원본 (art-inbox 와 이 브랜치에 같이 있다)
  const FORMAT = 'FORMAT: one PNG 1024x1024, ONE full-body figure only (a single idle pose - no wind-up, strike, hit or walk frames), '
    + 'facing RIGHT in a front three-quarter view, the lowest pixel of the feet on y=870, head about 110 px tall, figure centred, '
    + 'at least 32 px of empty magenta to every border. BACKGROUND perfectly flat #FF00FF, no floor, no shadow, no scenery, no text, '
    + 'no effects outside the body. STYLE: the HD pixel art of the style anchor ' + ANCHOR_SRC + ' (assets/art/sheets/sheet_captain_blademaster.png at game size): '
    + '4 heads tall, light from the upper left, hue-shifted shading, selective dark (not black) outline, about 32-40 colours, crisp pixel clusters, no anti-aliasing blur.';
  const base = (o) => ({ kind: 'sheet', standee: true, layout: '1x1', size: '1024x1024', feet_y: 870, scale: SCALE, style_anchor: ANCHOR_SRC,
    out: `${o.cell}x${o.cell} cell, feet (${o.cell / 2},${o.cell - 4}); small strip ${Math.ceil(o.cell * 0.4 / 2) * 2}px (0.4x)`, ...o });
  const items = [];
  // G70 주점 주인 (길드 홀 카운터 뒤, js/scene.js BARKEEP — 지금은 궁수 코드 도트)
  items.push(base({
    id: 'sheet/npc/barkeep', file: 'sheet_npc_barkeep.png', group: 'G70 주점 주인', order: 1, cell: 96,
    name: '주점 주인 (길드 홀 NPC)',
    prompt: 'Full-body sprite of the guild hall barkeep, a sturdy friendly innkeeper in his forties: short brown hair (#8a5a2b), warm tan skin (#e0ac7e), '
      + 'rolled-up linen shirt, long dark-brown leather apron over it, a cloth towel over one shoulder, holding a pewter tankard in one hand, relaxed standing pose '
      + '(not a fighting stance, no weapon). Plain working clothes - NOT armour, NOT a ranger: nothing green, no bow. The whole figure is drawn even though the game '
      + 'shows him behind the counter (the counter hides his legs). ' + FORMAT,
  }));
  // G72 일반 단원 틀 20 (A14 열쇠 색, 초상 portrait/merc/* 와 같은 사람)
  const MERC_KEYS = { hair: ['#400040', '#800080', '#c000c0', '#ff40ff'], skin: ['#404000', '#808000', '#c0c000', '#ffff40'],
    outfit: ['#004040', '#008080', '#00c0c0', '#40ffff'], accent: ['#402000', '#804000', '#c06000'] };
  const KIT = { warrior: 'open helmet (long hair falls out below it), mail shirt under a cloth tabard, short sword', archer: 'headband, leather vest, short bow and a quiver',
    mage: 'wide-brimmed hat, plain robe, wooden staff', cleric: 'bare head, simple habit, mace', rogue: 'hood, dark leather, a dagger' };
  const SAMPLES = ['warrior_s_1', 'mage_l_1'];
  ['warrior', 'archer', 'mage', 'cleric', 'rogue'].forEach((cls) => ['s', 'l'].forEach((hl) => [1, 2].forEach((n) => {
    const key = `${cls}_${hl}_${n}`, C = D.CLASSES[cls];
    items.push(base({
      id: `sheet/merc/${key}`, file: `sheet_merc_${key}.png`, group: 'G72 일반 단원 틀', order: SAMPLES.includes(key) ? SAMPLES.indexOf(key) + 1 : 3, sample: SAMPLES.includes(key),
      cell: 96, name: `일반 단원 틀 — ${C.name} ${hl === 's' ? '짧은' : '긴'} 머리 ${n}`, portrait: `assets/art/portraits/merc_${key}.png`,
      tint: MERC_KEYS, key_tol: 16, bg: '#00ff00',   // 머리 열쇠 #ff40ff·#c000c0 가 #FF00FF 에서 64·89 — 크로마 키가 머리를 지운다. 이 틀만 초록 배경
      test_colors: { hair: '#5a3720', skin: '#e0ac7e', outfit: C.outfit, accent: C.accent },
      prompt: `Full-body template sprite of a nameless ${cls} mercenary - the SAME person as the portrait assets/art/portraits/merc_${key}.png (face, age, build, ${hl === 's' ? 'short' : 'long'} hair). `
        + `Kit: ${KIT[cls]}. One step plainer than the captains (no cape, little ornament). `
        + 'KEY COLOURS (the game recolours them per mercenary - paint them EXACTLY these values, flat, no blending between them, and use them nowhere else): '
        + `hair ${MERC_KEYS.hair.join(' ')}, skin ${MERC_KEYS.skin.join(' ')}, outfit (tabard / robe / vest / habit cloth) ${MERC_KEYS.outfit.join(' ')}, `
        + `trim ${MERC_KEYS.accent.join(' ')} (dark -> light). Metal, leather, wood, eyes and outline are ordinary colours at least 40 RGB away from every key. `
        + 'BACKGROUND FOR THIS TEMPLATE: perfectly flat GREEN #00FF00 instead of magenta (the hair keys are magenta); no figure colour within 150 RGB of #00FF00. '
        + FORMAT.replace('BACKGROUND perfectly flat #FF00FF', 'BACKGROUND perfectly flat #00FF00 (see above)'),
    }));
  })));
  // G73 지역 보스 12 (견본 둘 먼저: 잿빛 늑대왕 · 고블린 왕 — 계획 S5)
  const BOSS_KEY = { '고블린 왕': 'goblin-king', '거미 여왕': 'spider-queen', '늪의 마녀': 'swamp-witch', '모래 폭군': 'sand-tyrant', '서리 거인 왕': 'frost-giant-king',
    '잿빛 늑대왕': 'ash-wolf-king', '무덤지기 기사': 'grave-knight', '운하 대점액': 'canal-slime', '폭풍 하피 여왕': 'storm-harpy-queen', '고목 트롤': 'elder-troll',
    '붉은 와이번 어미': 'red-wyvern-mother', '소금 벌레 군주': 'salt-worm-lord' };
  const BOSS_LOOK = {
    '고블린 왕': 'a huge goblin king, far bigger than a goblin, crude iron crown, patchwork armour of looted plates, a gold sceptre-mace, cunning grin',
    '거미 여왕': 'a giant spider queen, dark purple carapace with violet markings, eight long legs, a cluster of yellow eyes, raised front legs',
    '늪의 마녀': 'a swamp witch, hunched in mossy green rags, long tangled hair with twigs, glowing yellow eyes, a crooked staff with hanging charms, floating hem',
    '모래 폭군': 'a giant bull desert scorpion, red-brown armoured shell with sandy highlights, huge pincers, stinger tail raised over the back',
    '서리 거인 왕': 'a frost giant warlord, pale ice-blue skin, white beard with icicles, gold-trimmed fur and iron armour, a massive ice-encrusted club',
    '잿빛 늑대왕': 'an ash-grey wolf king, a wolf the size of a calf, shaggy mane and scars, red eyes, head lowered, four legs on the ground',
    '무덤지기 기사': 'a huge undead grave knight in rusted pale plate armour with brass trim, a grave lantern hanging from the belt, teal ghost-light in the visor, a heavy sword',
    '운하 대점액': 'a house-sized murky teal slime blob with things half-sunk inside it (a broken oar, a barrel hoop), two yellow eye-lights, dripping edges',
    '폭풍 하피 여왕': 'a storm harpy queen, grey-lilac feathered wings for arms, black-blue crown feathers, bird talons, yellow eyes, wings half spread',
    '고목 트롤': 'an ancient troll with bark-like moss-green hide, long arms, a whole uprooted tree trunk as a club, roots trailing, red eyes',
    '붉은 와이번 어미': 'a red mother wyvern, crimson scales with orange belly, two legs, wings half spread, long tail, embers at the jaws',
    '소금 벌레 군주': 'a huge salt worm lord, chalk-white segmented body crusted with salt crystals, round maw of teeth, rearing up from the ground, red eye spots',
  };
  const ORDER = ['잿빛 늑대왕', '고블린 왕', '거미 여왕', '늪의 마녀', '모래 폭군', '서리 거인 왕', '무덤지기 기사', '운하 대점액', '폭풍 하피 여왕', '고목 트롤', '붉은 와이번 어미', '소금 벌레 군주'];
  const enemies = Object.values(BOSSES).map((b) => b.enemy);
  if (ORDER.length !== enemies.length || !enemies.every((e) => ORDER.includes(e))) throw new Error(`standee: BOSSES (${enemies.join(', ')}) != G73 order list`);
  // G65·A16 네 자세 보스 전투 시트가 이미 같은 id(같은 게임 파일 sheet_monster_<키>.png)로 등록된 보스: 이 정지 전신을 등록하면 그 시트를 덮는다
  const MAN = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/art/manifest.json'), 'utf8'));
  ORDER.forEach((enemy, i) => {
    const E = D.ENEMIES[enemy], b = Object.values(BOSSES).find((x) => x.enemy === enemy);
    const battle = ((MAN[`sheet/monster/${enemy}`] || {}).sheet || {}).anims || {};
    if (!E || !E.boss) throw new Error(`standee: ${enemy} is not a boss enemy`);
    const pal = E.pal;
    items.push(base({
      id: `sheet/monster/${enemy}`, file: `sheet_monster_${BOSS_KEY[enemy]}.png`, group: 'G73 지역 보스', order: i + 1, sample: i < 2, cell: 112,
      name: `지역 보스 — ${b.name}`, colors: pal,
      ...(battle.attack ? { superseded_by: 'G65·A16 보스 전투 시트(네 자세)가 같은 id·게임 파일로 등록됨 — G73 중단' } : {}),
      prompt: `Full-body sprite of a region boss (${enemy}, "${b.name}"): ${BOSS_LOOK[enemy]}. Main colour ${pal.M}, dark ${pal.D}${pal.L ? `, light ${pal.L}` : ''}${pal.A ? `, accent ${pal.A}` : ''}, eyes ${pal.E} (eyes at least 2 px at game size). `
        + 'Same pixel scale as the 4-head humans (head 110 px) but clearly a boss: about 1.3-1.6x a human in height or bulk, and bigger than the ordinary monster of its kind. '
        + 'Keep it inside 640 px tall and 600 px wide so it fits the 112 cell. ' + FORMAT,
    }));
  });
  // G74 시트 없는 대장·영웅 정지 전신 (계획 S4 — 목록·보고서·길드 홀·그림 보기 전투의 대기 칸). 대상은 manifest 에서 센다:
  //   sheet/captain|hero/<키> 가 등록되지 않은 사람만 (토르비는 A16 네 자세 시트가 있어 빠진다 — 계획의 「16」은 15).
  //   art-inbox 이름은 <...>-standee.png: phase3.json 의 같은 사람 네 자세 요청(G66, 보류)과 파일 이름이 겹치면 check_delivery·receive 가
  //   phase3 항목(1536x1024 1x4)을 먼저 읽는다. 게임 id·게임 파일(game_file)은 네 자세 시트와 같다 — G66 이 나중에 같은 키를 덮는다.
  //   이름 있는 인물이라 바꿔 칠하지 않는다(tint 없음, 등록된 대장·영웅 시트 40장과 같음). colors 는 게임 색(참고), spots 는 축소 뒤에도
  //   꼭 남길 작은 빛(손바닥 불꽃·룬 선) — 그 색은 그림의 다른 모든 색에서 60 이상.
  // 초상(portrait/captain|hero/<키>)에서 본 것: FIGURE/HERO_FIGURE 와 다르거나 거기 없는 것만 (12-07 초상 128px 확인)
  const G74_LOOK = {
    purifier: 'Portrait check: cream vestments with an orange flame pattern rising from the hem and cuffs, gold trim, short swept-back dark-red hair, small flame hovering over the raised right palm.',
    censer: 'Portrait check: long brown hair in a high ponytail, cream hooded scout cloak with the hood DOWN, brown leather straps and bracers; the brass censer hangs on a short chain from her left hand, dagger in the right.',
    mooncaller: 'Portrait check: very long dark indigo hair down to the waist, teal ritual robe with pale silver-blue trim and a high collar, slender staff topped by a silver crescent.',
    rootkeeper: 'Portrait check: long ash-silver hair, old elf face, moss-green bark-plated armour, the mace head wrapped in living roots and vines.',
    crusader: 'Portrait check: open-faced steel helm, steel plate, cream tabard with a crimson sun emblem on the chest, longsword in hand; a tall crimson church banner on a pole strapped to his back (keep the pole top inside the size box below).',
    arbalest: 'Portrait check: open-faced steel helm, one long dark-brown braid over the shoulder, mail under a cream surcoat with deep-blue trim, the heavy crossbow carried on the shoulder.',
    haida: 'Portrait check: long dark-brown hair, brown leather and fur clothing, a grey hawk perched on her shoulder (the hawk stays a clear separate shape), quiver of hawk-feather arrows, short bow in hand.',
    morga: 'Portrait check: an old woman with pale green-tinged skin, long dark hair streaked with grey under a moss-green hood, ragged damp cloak, bone flute and herb bundles at the belt, a gnarled wooden staff.',
    pio: 'Portrait check: a battered wide-brimmed brown leather hat (keep it), short brown hair, worn brown travel coat, dark red scarf, a roll of wanted posters under one arm, dagger in the other hand.',
    isaac: 'Portrait check: short black hair, brown monk habit over a cream undershirt, both fists wrapped and gauntleted with heavy iron prayer beads - he fights with his fists (no mace).',
    belok: 'Portrait check: a huge man with dark skin, a cream headband, salt-stained navy sea coat, a coil of rope over one shoulder, the long whaling harpoon held upright beside him (butt on the ground, barbed head up - inside the size box below).',
    esben: 'Portrait check: blue hood lined with white fur, long ash-grey hair, holds a grey stone rune tablet carved with glowing blue lines in front of him, small chisel in the other hand.',
    ophil: 'Portrait check: short dark-red hair, scorched pince-nez, dark-red coat with gold buttons and trim, a leather satchel full of potion bottles (green and amber glass) at the hip.',
    ivan: 'Portrait check: an old face, long white hair tied back, plain cream-white duelist clothes with a dark sash, a single notched longsword held low.',
    kardin: 'Portrait check: short grey hair, tanned weathered skin, ash-grey and black long coat with a red leather strap across the chest, the heavy dragon-bone crossbow held across the body.',
  };
  const G74_SPOTS = { purifier: ['#ffe14a'], esben: ['#3cdcff'] };   // 손바닥 불꽃 속 · 룬 선 빛
  const G74_SPOT_WHAT = { purifier: 'the core of the small palm flame', esben: 'the glowing lines of the rune tablet' };
  const G74_SAMPLES = ['purifier', 'belok'];   // 견본: 대장 하나(작은 빛 점 색) + 영웅 하나(거구·긴 작살이 96칸에 드는지)
  const G74_CELL = 96;   // 96칸: 발 (48,92), 0.1654배 → 원본 위로 540px·좌우 270px 안. 112칸(CELL_112) 대장은 이 15명에 없다
  const g74 = [];
  // 네 자세 전투 시트(attack 칸)가 없는 사람: 아직 시트가 없거나, 이 G74 정지 전신(대기 칸만)으로 등록된 사람 — 등록 뒤 다시 만들어도 항목이 남는다
  const noBattleSheet = (id) => !(((MAN[id] || {}).sheet || {}).anims || {}).attack;
  Object.keys(D.CAPTAINS).forEach((k) => { if (noBattleSheet(`sheet/captain/${k}`)) g74.push(['captain', k]); });
  Object.keys(D.HEROES).forEach((k) => { if (noBattleSheet(`sheet/hero/${k}`)) g74.push(['hero', k]); });
  const unknown = g74.filter(([, k]) => !G74_LOOK[k]).map(([, k]) => k);
  if (unknown.length) throw new Error(`standee G74: no G74_LOOK portrait note for ${unknown.join(', ')} (a captain/hero without a sheet)`);
  g74.sort((a, b) => (G74_SAMPLES.includes(a[1]) ? G74_SAMPLES.indexOf(a[1]) : 9) - (G74_SAMPLES.includes(b[1]) ? G74_SAMPLES.indexOf(b[1]) : 9));
  g74.forEach(([kind, k], i) => {
    const P = kind === 'captain' ? D.CAPTAINS[k] : D.HEROES[k];
    const K = kind === 'captain' ? D.CAPTAIN_CLASSES[k] : D.HERO_CLASSES[P.hcls];
    const fig = kind === 'captain' ? FIGURE[k] : HERO_FIGURE[k];
    const portrait = (MAN[`portrait/${kind}/${k}`] || {}).file || `assets/art/portraits/${kind}_${k}.png`;
    const spots = G74_SPOTS[k];
    const sample = G74_SAMPLES.includes(k);
    items.push(base({
      id: `sheet/${kind}/${k}`, file: `sheet_${kind}_${k}-standee.png`, game_file: `sheet_${kind}_${k}.png`,
      group: 'G74 대장·영웅 정지 전신', order: sample ? G74_SAMPLES.indexOf(k) + 1 : i + 1, sample, cell: G74_CELL,
      name: `${kind === 'captain' ? '대장' : '영웅'} — ${P.name} (${P.title === K.name ? P.title : `${P.title}, ${K.name}`})`, portrait,
      colors: { skin: P.look.skin, hair: P.look.hair, outfit: K.outfit, accent: K.accent },
      ...(spots ? { spots } : {}),
      prompt: `Full-body sprite of ${P.name}, a named ${kind === 'captain' ? 'mercenary captain' : 'hero mercenary'} (${K.name}): ${fig}. `
        + `The SAME person as the portrait ${portrait} (face, age, build, hair, outfit, props) - the portrait wins over these words. ${G74_LOOK[k]} `
        + `Game colours (paint them directly - this sprite is NOT recoloured): skin ${P.look.skin}, hair ${P.look.hair}${P.look.longHair ? ' (long)' : ''}, outfit main ${K.outfit}, accent ${K.accent}. `
        + 'A calm ready idle stance holding the signature weapon or prop (no attack, no swing, no spell effect beyond a tiny glow). As detailed as the registered captain sheets - a named character, NOT the plainer nameless-mercenary templates. '
        + (spots ? `SPOT COLOUR: paint ${G74_SPOT_WHAT[k]} with exactly ${spots.join(' ')} (a few flat pixels, about 12-24 px across in the 1024 image) and use that colour nowhere else; every other colour at least 60 RGB away from it. ` : '')
        + 'SIZE BOX for the 96 game cell: every pixel (weapon, banner, hawk, hat) no higher than 540 px above the soles (top >= y=330) and within 270 px left and right of the centre between the feet. '
        + FORMAT,
    }));
  });
  fs.writeFileSync(path.join(ROOT, 'art/requests/standee.json'), JSON.stringify({ version: 1, kind: 'standee', inbox: 'art/inbox/', items }, null, 2) + '\n');
  const md = ['# 그림 요청서 — 정지 전신 도트 (대기 자세 한 장)', '',
    '> `node tools/art/requests.js --standee` 가 만든다. 계획 `docs/plans/2026-12-05_code_graphics_to_assets.md` §3.1. 일감 G70–G74 (`docs/agents/tasks/`).',
    '> G74 대장·영웅: art-inbox 이름은 `sheet_<captain|hero>_<키>-standee.png`(보류 중인 G66 네 자세 요청과 이름이 겹치지 않게), 게임 파일은 `assets/art/sheets/sheet_<captain|hero>_<키>.png`.',
    '> **모션 그림이 아니다**: 1024×1024 에 대기 자세 하나. 숨쉬기 칸·작은 판(길드 홀 0.4배)은 `tools/art/sheets.py` 가 만든다. ②③④·달리기·걷기는 그리지 않는다.',
    '', `총 ${items.length}장`, '', '| 일감 | id | 파일 (`art/inbox/`) | 칸 | 견본 | 이름 |', '|---|---|---|---|---|---|',
    ...items.map((it) => `| ${it.group.split(' ')[0]} | \`${it.id}\` | \`${it.file}\` | ${it.cell} | ${it.sample ? '먼저' : ''} | ${it.name} |`), '',
    '받기·등록: `python3 tools/art/receive.py <파일 이름>` → 통과하면 `python3 tools/art/sheets.py art/inbox/<파일 이름>` (설정은 이 요청서에서, 플래그 없음).', ''];
  fs.writeFileSync(path.join(ROOT, 'art/requests/standee.md'), md.join('\n'));
  console.log(`standee requests: ${items.length} items -> art/requests/standee.json, standee.md`);
}

// 인물의 체형·나이대 설정 (그림 일관성을 위한 아트 설정)
const FIGURE = {
  blademaster: 'lean man in his thirties, a thin scar across one cheek, headband, calm killer eyes',
  ironwall: 'broad-shouldered woman in her forties, braided auburn hair, carries a huge tower shield',
  tactician: 'sharp-eyed woman in her thirties, long dark-blue hair, officer hat, holds a baton-like staff',
  lancer: 'weathered man in his late thirties, dented knight helmet under his arm or on, long lance',
  huntress: 'wiry woman in her twenties, freckles, ponytail, snare ropes on her belt, short bow',
  hedgemage: 'young man in his twenties, messy blond hair, patched wizard hat, holds a crooked staff with a small flame',
  fieldmedic: 'stern woman in her forties, dark hair tied back, bandage roll and satchel, red-cross-like armband',
  fixer: 'slick man in his thirties, slicked-back black hair, half-hood, twirls a short knife',
  veteran: 'old man in his sixties, white hair and beard, battered helmet, many old scars, kind but tough',
  windhunter: 'tanned woman in her twenties, long black hair blowing in the wind, green headband, longbow',
  shadowlord: 'cunning man in his forties, rat-like grin, hood, gold rings, dagger',
  bard: 'flamboyant young man, long red hair, feathered hat, lute on his back and a rapier',
  beastmaster: 'dark-skinned woman in her thirties, long black hair, wolf-fur mantle, a grey wolf beside her',
  runesmith: 'stout bearded man in his forties, orange beard, glowing blue runes on his hammer and armor',
  pilgrim: 'gentle young woman, long blonde hair, barefoot pilgrim robes, holy mace and a prayer charm',
  spellblade: 'elegant man in his thirties, long silver hair, sword glowing with blue magic',
  saintknight: 'noble woman knight in her twenties, long golden hair, white and gold plate armor, holy mace',
  hexer: 'pale woman in her thirties, long dark-blue hair, wide witch hat, green curse flames in her palm',
  liberator: 'dark-skinned muscular man, shaved head, broken shackles still on his wrists, chain weapon',
  admiral: 'elderly woman in her sixties, short grey hair, navy admiral coat with gold trim, crossbow',
  elfwarden: 'tall elf woman, long silver hair, pointed ears, green leaf-patterned cloak, elegant longbow',
  warlord: 'huge man in his forties, red hair and beard, horned helmet, war axe, battle scars',
  khan: 'nomad man in his thirties, long black braids, fur-trimmed coat, composite bow, steppe warrior',
  siegemaster: 'engineer man in his forties, brass goggles on his helmet, soot-stained, heavy crossbow',
  inquisitorlord: 'severe man in his fifties, black hair, deep red hooded inquisitor robes, burning brand',
  pirateking: 'confident woman in her thirties, long crimson hair, tricorn hat, cutlass and hook chain',
  frostjarl: 'tall man in his thirties, long blond hair and braided beard, frost-covered armor, axe',
  dragonslayer: 'battle-hardened woman in her thirties, long blonde hair, dragon-scale armor, greatsword',
  demonhunter: 'grizzled man in his fifties, grey stubble, dark hood, silver bullets and a holy mace',
  archmagus: 'ancient wise woman, very long white hair, star-embroidered robes, glowing staff',
  lightbearer: 'radiant young woman, long golden hair, white robes, soft light around her hands',
  shadowqueen: 'dangerous elegant woman in her thirties, long black hair, dark hood, twin daggers',
  titan: 'giant man with giant-blood, long brown hair, enormous build, stone-like skin, huge maul',  // 갈림길 3:3 새 대장 (12-03) — 그림은 아직 없음 (나중에 Antigravity 일감). 인물 설정만
  purifier: 'zealous man in his forties, BARE HEAD (no hood, no cowl), short swept-back dark-red hair, faint burn scar along the jaw, cream and gold high-collared fire-mage vestments with orange flame trim, raised open right palm with a small living flame hovering above it, a plain staff with a small sun-disc head resting against his left shoulder (no torch, no brazier, no burning staff head)',
  censer: 'agile woman in her late twenties, long brown hair tied back, light hooded scout gear in pale cloth, swinging incense censer on a chain and a dagger',
  mooncaller: 'serene elf woman, long dark indigo hair, pointed ears, teal ritual robes with pale moon-blue accents, slender staff with a crescent charm',
  rootkeeper: 'ancient elf warrior man, long ash-silver hair, pointed ears, bark-like moss-green armor, gnarled wooden mace wrapped in roots',
  crusader: 'stern man in his late thirties, short brown hair, cream crusader tabard with a crimson sun emblem over plate armor, open helm, longsword and a tall church banner on his back',  // 교단 대장 둘 더 (12-04) — 그림은 아직 없음 (나중에 Antigravity 일감). 인물 설정만
  arbalest: 'composed woman in her thirties, long dark-brown braided hair, cream church surcoat with deep-blue trim over light mail, open-faced helm, heavy crossbow and a small holy-water flask at the belt',
};
const HERO_FIGURE = {
  kai: 'young elf man, pointed ears, long blond hair, green ranger cloak, silver longbow',
  seraphine: 'young woman, pale, blonde hair, torn white saint robes with a red sash, sorrowful but kind',
  lyra: 'young woman in a white half-mask, dark violet outfit, hood, quick daggers, mischievous smile',
  grom: 'massive clan warrior man, brown skin, scarred, arena champion belt, greatsword',
  astel: 'young man scholar-mage, glasses, purple robes with gold embroidery, floating spellbook',
  marisol: 'woman pirate captain in her thirties, tricorn hat, navy coat, a flintlock pistol in hand and a second one at the hip, powder horn and cannon-fuse cord on the belt',   // 화약 무기만 (주인 12-05 「당연히 화약무기」 — 11-26 의 「활은 등에 멘 소품」 철회)
  oswin: 'old knight commander, grey hair, rusted silver plate armor with a faded royal crest',
  // 새 영웅 10명 (2026-12-05 hero rework §5.2): js/content.js HEROES 의 소개 글·docs/agents/tasks/A12 표 (초상 G61) 에서 옮긴 최소 설정
  torbi: 'young northern shieldmaiden, long pale blonde hair, frost-rimmed round shield, fur-trimmed northern leathers, one-handed axe',
  haida: 'steppe woman in her twenties, long black hair, a grey hawk on her shoulder, hawk-feather quiver, short bow',
  morga: 'old swamp midwife witch, long dark hair streaked with grey, damp moss-green cloak, a bone flute and bundles of herbs',
  pio: 'lean bounty hunter man in his thirties, short brown hair, worn travel coat, a bundle of wanted posters, dagger',
  isaac: 'battle monk man in his thirties, short black hair, simple monk habit with gauntlets, heavy iron prayer beads wrapped around his fists',
  belok: 'huge whaler man, dark skin, short black hair, salt-stained sea leathers, a long whaling harpoon',
  esben: 'young northern rune carver man, long ash-grey hair, fur-lined robe, a stone rune tablet glowing with blue lines and a small chisel',
  ophil: 'court alchemist man in his thirties, short dark-red hair, scorched pince-nez, leather satchel full of clinking potion bottles',
  ivan: 'white-haired swordsman in his fifties, long white hair tied back, plain duelist clothes, a single notched longsword',
  kardin: 'grim dragon hunter man in his forties, short grey hair, ash-grey coat smelling of volcanic ash, heavy dragon-bone crossbow',
};

// 인물 설정이 빠진 대장·영웅이 있으면 요청서(초상·시트·정지 전신)에 "undefined" 가 들어간다 — 두 모드 모두 여기서 멈춘다
{
  const miss = [...Object.keys(D.CAPTAINS).filter((k) => !FIGURE[k]).map((k) => `captain ${k}`),
    ...Object.keys(D.HEROES).filter((k) => !HERO_FIGURE[k]).map((k) => `hero ${k}`)];
  if (miss.length) throw new Error(`requests.js: no FIGURE / HERO_FIGURE entry for ${miss.join(', ')} — add the look notes (from the portrait) first`);
}
if (process.argv.includes('--standee')) {
  standeeMain();
  return;
}

const STYLE_TAIL = 'Pixel art portrait in a 16-bit fantasy JRPG style. Bust shot (head and shoulders), facing slightly to the left, three-quarter view. Limited palette (about 32 colors), clean dark outline (#1b1420), flat cel shading with light from the top-left, no anti-aliasing, no gradients, no text, no watermark, no frame. Transparent background (if transparency is not possible, use a flat #2a2033 background).';

const hex = (h) => h;
// 그림 요청의 병과 낱말: 활을 쓰지 않는 원거리 병과(마리솔 권총, style archer)는 「archer」 대신 「ranged」 — 활을 그려 오지 않게
const styleWord = (c) => (c.style === 'archer' && c.weapon !== 'bow' ? 'ranged' : c.style);
function lookText(look, cls) {
  return `skin ${hex(look.skin)}, hair ${hex(look.hair)}${look.longHair ? ' (long)' : ''}, outfit main color ${cls.outfit}, accent color ${cls.accent}`;
}

const items = [];
// 용병대장 33명
Object.entries(D.CAPTAINS).forEach(([key, C]) => {
  const CC = D.CAPTAIN_CLASSES[key];
  items.push({
    id: `portrait/captain/${key}`, file: `captain_${key}.png`, kind: 'portrait', size: '1024x1024', out: '128x128',
    name: `${C.name} — ${C.title} (${CC.name})`,
    prompt: `${FIGURE[key]}. Class: ${CC.name} (${CC.style}-type mercenary captain). ${CC.desc} Colors: ${lookText(C.look, CC)}. Weapon: ${CC.weapon}. ${STYLE_TAIL}`,
  });
});
// 특별 용병 7명
Object.entries(D.HEROES).forEach(([key, h]) => {
  const H = D.HERO_CLASSES[h.hcls];
  items.push({
    id: `portrait/hero/${key}`, file: `hero_${key}.png`, kind: 'portrait', size: '1024x1024', out: '128x128',
    name: `${h.name} — ${h.title} (${H.name})`,
    prompt: `${HERO_FIGURE[key]}. Class: ${H.name} (${styleWord(H)}-type). Colors: ${lookText(h.look, H)}. Weapon: ${H.weapon}. ${STYLE_TAIL}`,
  });
});
// 재앙 수장 2
items.push({ id: 'portrait/boss/beasts', file: 'boss_beasts.png', kind: 'portrait', size: '1024x1024', out: '128x128',
  name: '고룡 이그니스 (마물 군단 수장)',
  prompt: `Ignis, an ancient black dragon with crimson glowing cracks in its scales and burning orange eyes, head and neck bust, menacing. ${STYLE_TAIL}` });
items.push({ id: 'portrait/boss/demons', file: 'boss_demons.png', kind: 'portrait', size: '1024x1024', out: '128x128',
  name: '마왕 베르녹스 (마왕군 수장)',
  prompt: `Vernox the Demon Lord, dark purple skin, great curved horns, crown of black iron, glowing golden eyes, cape of shadow, bust. ${STYLE_TAIL}` });

// 이벤트 그림
const EV_TAIL = 'Wide 16:9 pixel art illustration in a 16-bit fantasy JRPG style, cinematic composition, limited palette (about 48 colors), clean pixel clusters, no anti-aliasing, no text, no watermark, no UI.';
const EVENTS = [
  ['start', '길드 창설 (새 게임)', 'A modest mercenary guild hall at dusk in a medieval town, a wolf-head banner (silver wolf on dark red) hanging over the door, warm light from windows, a few mercenaries gathering.'],
  ['win', '길드 등급 S 달성', 'Triumphant mercenary guild hall decorated with banners of many factions, crowds cheering, golden morning light, the silver wolf banner raised high.'],
  ['rise_beasts', '재앙 대두 — 마물 군단', 'An ancient black dragon with crimson cracks rising from a volcanic mountain range (the Dragon Spine), wyverns and monsters pouring down the slopes, red sky.'],
  ['rise_demons', '재앙 대두 — 마왕군', 'A gate to the demon realm tearing open in a misty swamp monastery, the Demon Lord stepping out with demons and undead legions, purple and green sky.'],
  ['destroyed', '세력 멸망', 'A fallen castle burning at night, torn faction banners on the ground, refugees leaving along a road, somber mood.'],
  ['final', '최종 결전', 'Three mercenary companies charging up toward a colossal dark lair under a stormy sky, banners flying, the final battle of the age.'],
  ['savior', '엔딩 — 대륙의 구원자', 'Dawn breaking over a recovering continent, the mercenary guild standing on a hill with their banners, people celebrating in the valley below.'],
  ['darkness', '엔딩 — 암흑시대', 'The continent swallowed by darkness, the sky blotted out by dragon wings or demon smoke, ruined towns, the last torch going out.'],
  ['bankrupt', '엔딩 — 파산', 'An empty guild hall with dust and cobwebs, a closed sign on the door, a lone wolf banner fallen to the floor, rainy grey light.'],
];
EVENTS.forEach(([key, name, desc]) => items.push({
  id: `event/${key}`, file: `event_${key}.png`, kind: 'event', size: '1536x864', out: '480x270', name, prompt: `${desc} ${EV_TAIL}`,
}));

// ───────── 2단계: 배경 ─────────
const BG_TAIL = 'Pixel art background in a 16-bit fantasy JRPG style, limited palette (about 48 colors), clean pixel clusters, no anti-aliasing, no text, no watermark, no UI, NO characters or creatures.';
const BATTLE_BGS = [
  ['plains', '평원', 'Open green grassland under a bright blue sky, distant rolling hills, a few wildflowers'],
  ['forest', '숲', 'Edge of a dense old forest, tall dark trees at the back, mossy clearing in front'],
  ['swamp', '늪지', 'Murky swamp with dead trees, reeds and shallow dark water at the back, foggy grey-green sky'],
  ['desert', '사막', 'Red-orange desert with dunes and sandstone mesas, hot orange sky'],
  ['frost', '설원', 'Snowy canyon with icy cliffs and pine trees, pale blue sky'],
  ['mountain', '화산 산맥', 'Volcanic mountain range with lava cracks and smoke, dark red sky (the Dragon Spine)'],
  ['holy', '성역', 'Sacred pilgrimage grounds with white stone ruins, a distant cathedral spire, calm golden sky'],
  ['coast', '해안', 'Rocky seashore with a harbor town in the distance, sea horizon, blue sky with gulls far away'],
];
const phase2 = BATTLE_BGS.map(([key, name, desc]) => ({
  id: `bg/battle/${key}`, file: `bg_battle_${key}.png`, kind: 'background', size: '1536x864', out: '640x360',
  name: `전투 배경 — ${name}`,
  prompt: `${desc}. Moody, richly painted HD pixel-art battlefield in a modern indie 2D game style, slightly dark and atmospheric. Layered depth: distant scenery and tree line in the top third, a mid layer of bushes, rocks, ruins or fences along the horizon, and a wide, FLAT, open, walkable ground area in the lower two thirds seen from a slight high angle (textured soil, scattered grass tufts and small stones, a faint dirt path). Keep the center of the ground calm and low-contrast so small character sprites stay readable; put denser foliage only near the left and right edges. ${BG_TAIL}`,
}));
phase2.push({
  id: 'bg/guild/day', file: 'bg_guild_day.png', kind: 'background', size: '1536x576', out: '320x120',
  name: '길드 홀 실내 — 낮',
  prompt: 'Interior of a cozy medieval mercenary guild hall, wide side view: wooden bar counter with bottles on the left, a quest board with paper notices in the middle, a dark red banner with a silver wolf head, a stone fireplace on the right, wooden plank floor occupying the bottom third, warm daylight from windows. Empty room. ' + BG_TAIL,
});
phase2.push({
  id: 'bg/guild/night', file: 'bg_guild_night.png', kind: 'background', size: '1536x576', out: '320x120',
  name: '길드 홀 실내 — 밤',
  prompt: 'The same mercenary guild hall interior at night (same layout: bar on the left, quest board in the middle, wolf banner, fireplace on the right, wooden floor in the bottom third), lit by fireplace and candles, windows show a starry night. Empty room. ' + BG_TAIL,
});

const out = { version: 1, phase: 1, inbox: 'art/inbox/', items };
// 1단계(초상화·이벤트)는 끝난 요청서다: 그 뒤의 초상(새 영웅 G61·일반 단원 G63 …)은 docs/agents/tasks/ 일감으로 따로 나갔고,
// 게임 데이터(대장 소개 글 등)가 바뀌어도 이미 그린 그림의 요청 글을 다시 쓰지 않는다. 내용이 달라지면 `--phase1` 을 줄 때만 쓴다.
const PHASE1_REWRITE = process.argv.includes('--phase1');
const phase1Kept = [];
function writePhase1(rel, text) {
  const f = path.join(ROOT, rel);
  let old = null;
  try { old = fs.readFileSync(f, 'utf8'); } catch (e) { /* 처음 만들 때 */ }
  if (old !== null && old !== text && !PHASE1_REWRITE) { phase1Kept.push(rel); return; }
  fs.writeFileSync(f, text);
}
writePhase1('art/requests/phase1.json', JSON.stringify(out, null, 2) + '\n');

const md = [
  '# 그림 요청서 — 1단계 (초상화 + 이벤트 그림)',
  '',
  '> 이 파일은 `node tools/art/requests.js`로 게임 데이터에서 자동 생성된다. 직접 고치지 말고 생성기를 고칠 것.',
  '> 공통 규칙은 `art/STYLE.md`, 작업 절차는 `art/README.md`를 따른다.',
  '',
  `총 ${items.length}장 · 결과물은 \`art/inbox/<file>\`에 PNG로 넣는다.`,
  '',
];
let cur = '';
items.forEach((it) => {
  const sec = it.id.startsWith('portrait/captain') ? '## 용병대장 초상화' : it.id.startsWith('portrait/hero') ? '## 특별 용병 초상화'
    : it.id.startsWith('portrait/boss') ? '## 재앙 수장 초상화' : '## 이벤트 그림';
  if (sec !== cur) { md.push(sec, ''); cur = sec; }
  md.push(`### ${it.name}`, `- 파일: \`${it.file}\` · 생성 크기: ${it.size} · 게임 내 크기: ${it.out}`, '', '```', it.prompt, '```', '');
});
writePhase1('art/requests/phase1.md', md.join('\n'));
console.log(phase1Kept.length ? `phase1 kept as committed: ${phase1Kept.join(', ')} (today's data would give different text, ${items.length} items; --phase1 rewrites)`
  : `requests: ${items.length} items`);

fs.writeFileSync(path.join(ROOT, 'art/requests/phase2.json'), JSON.stringify({ version: 1, phase: 2, inbox: 'art/inbox/', items: phase2 }, null, 2) + '\n');
const md2 = [
  '# 그림 요청서 — 2단계 (배경)',
  '',
  '> `node tools/art/requests.js`로 자동 생성된다. 공통 규칙은 `art/STYLE.md`, 작업 절차는 `art/README.md`.',
  '> 배경에는 **인물·괴물을 넣지 않는다.** 게임이 그 위에 유닛을 그린다.',
  '',
  `총 ${phase2.length}장 · 결과물은 \`art/inbox/<file>\`에 PNG로 넣는다. 배경은 투명이 아니라 꽉 찬 그림.`,
  '',
];
phase2.forEach((it) => md2.push(`### ${it.name}`, `- 파일: \`${it.file}\` · 생성 크기: ${it.size} · 게임 내 크기: ${it.out}`, '', '```', it.prompt, '```', ''));
fs.writeFileSync(path.join(ROOT, 'art/requests/phase2.md'), md2.join('\n'));
console.log(`phase2 requests: ${phase2.length} items`);

// ───────── 3단계: 전투 캐릭터 시트 ─────────
// 그림 모델은 "핵심 자세 4개(1x4 가로 띠)"만 크게 그린다. 칸 맞추기·축소·팔레트·숨쉬기 idle·시트 조립·등록은
// tools/art/sheets.py 가, 걷기·돌진·번쩍임·VFX 는 게임 엔진이 맡는다. 규격은 art/STYLE.md '전투 캐릭터'.
const SHEET_TAIL = [
  'FORMAT: one PNG, 1536x1024 (landscape). The SAME character drawn FOUR times in ONE horizontal row, evenly spaced, left to right:',
  '(1) idle battle-ready stance, (2) attack wind-up (weapon drawn back / spell gathering), (3) attack strike at full extension, (4) hit reaction (recoiling backwards, wincing).',
  'Every copy: full body head to toe, SAME size and SAME scale, all four pairs of feet standing on ONE common horizontal baseline at about 85% of the image height,',
  'each figure about 40% of the image height (the same character scale as the style anchor), generous empty space around each figure; figures and weapons never touch or overlap each other or the image border.',
  'All four face RIGHT in a front three-quarter view.',
  'STYLE: high-quality HD pixel art for a modern 2D fantasy tactics game; humanoids are 4 heads tall (head = 1/4 of the standing height; NOT chibi),',
  'creatures keep natural proportions at the same pixel scale; wide dynamic stance with bent knees, light from the upper left,',
  'readable silhouette, muted hue-shifted palette (shadows shift toward purple/blue, highlights toward warm yellow), dark desaturated (NOT pure black) outline used selectively,',
  'soft rim light on one side, flat cel shading with 2-3 tones, crisp pixel clusters, no anti-aliasing blur.',
  'BACKGROUND: perfectly flat solid magenta #FF00FF everywhere (chroma key), no gradient, no floor, no cast shadow, no scenery.',
  'NO text, labels, numbers, frames, grid lines, watermark, and NO effects outside the body (no slash trails, sparks, dust, glow, motion lines).',
].join(' ');
const ANCHOR_NOTE = 'Match the approved style anchor art/inbox/sheet_captain_blademaster.png on the art-inbox branch: its rendering, outline, palette treatment, lighting and character scale.';
const NAI_TAIL = 'four heads tall, full body, three-quarter view, facing right, wide stance, bent knees, fighting stance, muted colors, desaturated, dark fantasy, game sprite, pixel art, simple background, flat magenta background, no shadow';
const NAI_MONSTER_TAIL = 'full body, three-quarter view, facing right, battle stance, muted colors, desaturated, dark fantasy, game sprite, pixel art, simple background, flat magenta background, no shadow';
const NAI_NEG = 'lowres, bad anatomy, bad hands, text, watermark, signature, logo, multiple views, reference sheet, cropped, out of frame, blurry, background scenery, floor, ground shadow, drop shadow, extra arms, extra legs, gradient background';

// 색 이름 (NovelAI 태그용): 16진수 → 가장 가까운 이름
const COLOR_NAMES = {
  black: '#1b1420', 'dark brown': '#2b1d14', brown: '#5a3720', auburn: '#a8642a', blonde: '#e3c565', grey: '#c9c2b8',
  white: '#f2ecd8', red: '#8c2f2f', crimson: '#7a2418', 'dark crimson': '#3a1018', 'dark blue': '#3a3f6b', navy: '#1a2a4a',
  blue: '#3d5a9c', teal: '#2e8a8a', green: '#3f7a3a', 'dark green': '#2a4a3a', olive: '#4a5a2a', purple: '#5a4a7a',
  'dark purple': '#3a1a5a', 'lime green': '#a7d26a', magenta: '#7a2a5a', gold: '#d9a441', yellow: '#f2c94c', orange: '#c58f1e', 'slate grey': '#4a5a6a',
  charcoal: '#2a2a2a', 'dark grey': '#3a3a4a', 'olive grey': '#5a5a4a', tan: '#c68a5c', silver: '#c9ced6', 'brown leather': '#5a4a3a',
};
const rgbOf = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function colorName(hexv) {
  const c = rgbOf(hexv);
  let best = 'grey', bd = 1e9;
  Object.entries(COLOR_NAMES).forEach(([n, h]) => {
    const d = rgbOf(h).reduce((s, v, i) => s + (v - c[i]) ** 2, 0);
    if (d < bd) { bd = d; best = n; }
  });
  return best;
}
const HEADGEAR_TAG = { band: 'headband', helmet: 'helmet', hat: 'hat', hood: 'hood', none: '' };
const WEAPON_TAG = { sword: 'holding sword', bow: 'holding bow, quiver', staff: 'holding staff', mace: 'holding mace', dagger: 'holding dagger', pistol: 'holding flintlock pistol' };
const genderTag = (text) => (/\b(woman|girl)\b/i.test(text) ? '1girl' : '1boy');

// 손으로 쓴 인물 묘사(figure)가 머리·무기를 이미 말하면 게임 데이터에서 만든 태그를 덧붙이지 않는다
// (예: 'war axe' 뒤에 'holding sword', 'shaved head' 뒤에 'dark brown hair' 가 붙어 NovelAI 가 섞어 그리던 문제)
const FIG_HAIR_RE = /hair|bald|shaved/i;
const FIG_HAIR_LEN_RE = /long|short|bald|shaved|ponytail|braid|bun\b/i;
const FIG_WEAPON_RE = /sword|blade|axe|bow|crossbow|pistol|staff|wand|mace|dagger|rapier|cutlass|lance|spear|halberd|maul|hammer|chain|knife|flail|scythe|whip|claw/i;
function naiFromFigure(figure, look, cls) {
  const len = look.longHair ? 'long hair' : 'short hair';
  const hair = !FIG_HAIR_RE.test(figure) ? `${colorName(look.hair)} hair, ${len}`
    : /hair/i.test(figure) && !FIG_HAIR_LEN_RE.test(figure) ? len : null;
  const parts = [genderTag(figure), 'solo', figure.replace(/\.$/, ''), hair,
    `${colorName(cls.outfit)} outfit`, `${colorName(cls.accent)} trim`, HEADGEAR_TAG[cls.headgear],
    FIG_WEAPON_RE.test(figure) ? null : WEAPON_TAG[cls.weapon]];
  return parts.filter(Boolean).join(', ');
}
const nai = (charTags, tail = NAI_TAIL) => ({ prompt: `${charTags}, ${tail}`, negative: NAI_NEG });

const phase3 = [];
const sheetItem = (o) => ({ kind: 'sheet', size: '1536x1024', out: `${o.cell || 80}x${o.cell || 80} cells, body ~${o.height || 64}px`, ...o });

// 1) 창설 후보 대장 9명 — GPT handoff 꾸러미(art/requests/phase3/captain_<key>/, tools/art/handoff.py)를 따른다.
//    주인이 고른 NovelAI 초안(art/concepts/selections.json)은 디자인 참고만, 자세·비율은 posekit 가이드, 화풍은 바렌(앵커).
const SEL = JSON.parse(fs.readFileSync(path.join(ROOT, 'art/concepts/selections.json'), 'utf8'));
const ANCHOR = 'art/inbox/sheet_captain_blademaster.png';
// 앵커는 art-inbox 브랜치에 올라온 GPT 그림이다 (claude 브랜치의 같은 경로도 이제 같은 GPT 판; 예전 NovelAI 판은 교체됐다).
const ANCHOR_REF = `${ANCHOR} on the art-inbox branch`;
const PKG = (key) => `art/requests/phase3/captain_${key}`;
const GUIDES = ['guide_1_idle.png', 'guide_2_windup.png', 'guide_3_strike.png', 'guide_4_hit.png'];
const GUIDED_TAIL = [
  'FORMAT: one PNG, 1536x1024 (landscape), the SAME character four times in ONE row, left to right: (1) idle, (2) attack wind-up, (3) attack strike, (4) hit reaction.',
  'Match guide_strip.png of the package EXACTLY: same poses, limb lengths, proportions, size and position of each figure;',
  'the lowest pixel of every figure (the soles) on y=870 (85% of the height); head = 110 px for every character (standing height would be 440 px, but the guide idle pose is crouched, so idle top-of-head to sole is about 400 px; headgear and weapons are extra);',
  'at least 32 px of empty magenta between figures and from the border. Deliver the 1x4 row only (no 2x2 grid, no single pose).',
  'STYLE: 4 heads tall (head = 1/4 of the standing height, NOT chibi), front three-quarter view facing RIGHT, light from the upper left,',
  'high-quality HD pixel art, muted hue-shifted palette (shadows toward purple/blue, highlights toward warm yellow), flat cel shading with 2-3 tones,',
  'dark desaturated NON-black outline used selectively, soft rim light, readable at 1x (~64 px tall) on a dark battlefield.',
  'The concept draft is a DESIGN reference only (costume, colours, hair, marks, weapon) - never copy its proportions, rendering, outline, saturation or lighting.',
  'BACKGROUND: perfectly flat solid magenta #FF00FF (preferred; transparent PNG also accepted), no gradient, floor, cast shadow or scenery.',
  'NO text, labels, numbers, frames, grid lines, watermark, and NO effects outside the body (no slash trails, sparks, dust, glow, motion lines, projectiles).',
].join(' ');
// 게임 색 하나(outfit)가 여러 옷에 나뉘는 대장: 옷마다 이름을 붙인다 (바렌: 상의는 남색, #3a1018 은 반망토만).
const COLOR_ROLES = {
  blademaster: 'skin #e0ac7e, hair #2b1d14, tunic dark navy #2a3150 (main garment), dark-crimson half cape / hip wrap #3a1018 (the game outfit colour), headband off-white #e8e4d8',
};
const colorsOf = (look, cls) => ({ skin: look.skin, hair: look.hair, outfit: cls.outfit, accent: cls.accent });
const selPick = (key) => {
  const s = SEL[`captain_${key}`];
  if (key === 'lancer') return { ...s, ...s.variants.find((v) => v.job === '04b_lancer_noble') };
  return { ...s, ...s.picks[0] };
};
D.STARTER_CAPTAINS.forEach((key, i) => {
  const C = D.CAPTAINS[key], CC = D.CAPTAIN_CLASSES[key];
  const sel = selPick(key);
  const anchor = key === 'blademaster';
  phase3.push(sheetItem({
    id: `sheet/captain/${key}`, file: `sheet_captain_${key}.png`, priority: 1, group: '창설 후보 대장',
    name: `${C.name} — ${C.title} (${CC.name})`, ref: `art/inbox/captain_${key}.png`,
    order: anchor ? 1 : i + 1, heads: 4, ...(anchor ? { style_anchor_role: 'draw first, wait for owner approval' } : { style_anchor: ANCHOR_REF }),
    package: PKG(key), readme: `${PKG(key)}/README.md`, concept: `${PKG(key)}/concept.png`,
    concept_source: `art/concepts/captain_${key}/${sel.file}`,
    guides: GUIDES.map((g) => `${PKG(key)}/${g}`), guide_strip: `${PKG(key)}/guide_strip.png`,
    colors: colorsOf(C.look, CC), ...(COLOR_ROLES[key] ? { color_roles: COLOR_ROLES[key] } : {}),
    prompt: `Battle sprite of ${C.name} (${key}), a mercenary captain. Class: ${CC.name} (${CC.style}). `
      + `Design (what to keep and what to fix), weapon and per-pose notes: ${PKG(key)}/README.md; concept draft ${PKG(key)}/concept.png (design only), `
      + `portrait ${PKG(key)}/portrait.png (face only). Game colors: ${COLOR_ROLES[key] || lookText(C.look, CC)}. `
      + (anchor ? 'This image is the STYLE ANCHOR for every other character: draw it first, then stop for approval. '
        : `Match the approved style anchor ${ANCHOR_REF} (proportions, rendering, outline, palette, lighting, scale). `)
      + GUIDED_TAIL,
    nai: { prompt: sel.prompt, negative: sel.negative, seed: sel.seed, size: sel.size, source: `art/concepts/selections.json (#${sel.n})` },
  }));
});
// 1+) 로드릭 기마 (추가 선택, 게임은 아직 쓰지 않는다): 넓은 칸, 2x2 격자, 9명 다음 맨 마지막.
//     preview_only: 변환하지 않는 미리보기 (AGENTS.md) — sheets.py 는 일괄 처리에서 건너뛰고, 직접 지정해도 --dry-run 으로만 만든다 (등록 없음).
//     등록된 본 시트 sheet/captain/lancer 와는 별개다
{
  const C = D.CAPTAINS.lancer, CC = D.CAPTAIN_CLASSES.lancer;
  const m = SEL.captain_lancer.variants.find((v) => v.job === '04a_lancer_mounted');
  phase3.push(sheetItem({
    id: 'sheet/captain/lancer_mounted', file: 'sheet_captain_lancer_mounted.png', priority: 1, group: '창설 후보 대장',
    name: `${C.name} — 기마 (추가 선택, 게임 미사용)`, ref: 'art/inbox/captain_lancer.png',
    order: 10, heads: 4, optional: true, unused: true, preview_only: true, layout: '2x2', cell: 160, height: 96, style_anchor: ANCHOR_REF,
    package: PKG('lancer'), readme: `${PKG('lancer')}/README.md`, concept: `${PKG('lancer')}/concept_mounted.png`,
    concept_source: `art/concepts/captain_lancer/${m.file}`, guide_strip: `${PKG('lancer')}/guide_mounted_layout.png`,
    colors: colorsOf(C.look, CC),
    prompt: `OPTIONAL, LAST. Mounted variant of ${C.name} (lancer) for a possible later "regains a warhorse" form; the game does not use it yet. `
      + `Same knight, BLUE plate armour (not the draft's silver), colours and style as your art/inbox/sheet_captain_lancer.png and the style anchor ${ANCHOR_REF}; the same infantry lance with a blue pennant. `
      + `Design: ${PKG('lancer')}/concept_mounted.png (design only; its horse head looks doubled - draw one). The horse has EXACTLY ONE head. `
      + `FORMAT: one PNG 1536x1024 as a 2x2 grid of equal quadrants (top: idle, wind-up; bottom: strike, hit), layout and size per ${PKG('lancer')}/guide_mounted_layout.png and ${PKG('lancer')}/README.md. `
      + 'Rider 4 heads tall with a head of about 45 px, front three-quarter view facing right, flat #FF00FF background, no lines, floor, shadow, text or effects.',
    nai: { prompt: m.prompt, negative: m.negative, seed: m.seed, size: m.size, source: `art/concepts/selections.json (#${m.n})` },
  }));
}
// 2) 일반 병과 5종 — 이름 없는 용병·세력 병사 전부가 쓰는 기본 그림 (상급·최상급 직업도 이 시트로 대신한다).
//    아군·적군·세력마다 같은 시트를 쓰고 전투에서 제복·장식만 진영 색으로 바꿔 칠한다 (js/battle.js sheetRecolor):
//    열쇠 색과 정확히 같은 픽셀만, 대상 색 x (열쇠 밝기 / 같은 역할 열쇠 평균 밝기)로. 그래서 제복은 아래 열쇠 색으로만,
//    평평하게(디더링·그라데이션 없이) 칠하고, 열쇠 색은 다른 곳에 쓰지 않는다. sheets.py 가 가까운 색(거리 34 안)을
//    열쇠 색으로 되돌리고 register_sheet.py --tint-* 로 manifest 에 적는다. 꾸러미: art/requests/phase3/class_<key>/ (handoff.py).
// 열쇠 색 (art/requests/archive/phase3_gpt_log.md 메시지 D 와 같아야 한다):
//   제복 = 차분한 청회색 4단(어둠 → 밝음), 장식 = 옅은 청록 3단. 서로 43 이상, 금속(중성 회색)·가죽·피부와는 더 멀다.
const CLASS_KEYS = {
  outfit: ['#263459', '#394b78', '#52679c', '#7489be'],
  accent: ['#3f7a6c', '#5ea590', '#96d1bb'],
};
const GPT_SCALE = 0.1654;   // 앵커 바렌과 같은 배율 (가이드 격자 머리 110px → 게임 약 18px)
const CLASS_PKG = (key) => `art/requests/phase3/class_${key}`;
// NovelAI 디자인 초안 (주인이 고를 후보; 실행은 주인이 원할 때만). 제복은 말로만 "무늬 없는 청회색 + 옅은 청록 테두리".
// NovelAI 는 디자인 초안 전용이다: 게임에 들어가는 그림은 언제나 GPT 를 거친다 (novelai.py 는 art/concepts/<id>/drafts/ 에만 쓰고,
// sheets.py 는 NovelAI 그림을 등록하지 않는다).
const NAI_USE = 'design draft only (never game art: the final sheet is drawn by GPT; novelai.py writes art/concepts/<id>/drafts/, sheets.py refuses NovelAI images)';
const NAI_STYLE = 'three-quarter view, facing right, muted colors, desaturated, dark fantasy, game sprite, pixel art, simple background, flat magenta background, no shadow';
const NAI_NEG_BASE = 'lowres, bad anatomy, bad hands, text, watermark, signature, multiple views, cropped, blurry, background scenery, ground shadow, extra arms';
const NAI_ONE_HEAD = ', two heads, multiple heads, conjoined, extra head';
// 얼굴 가림 (주인 요청): 일반 병과 그림 한 장을 서로 다른 여러 사람이 같이 쓰므로, 직업에 어울리게 얼굴을 가리거나 그늘지게 한다
// (전사 면갑, 궁수 후드 + 천 마스크, 마법사 눌러쓴 모자 챙 + 높은 깃, 성직자 두건 + 베일, 도적 깊은 후드). 상급 직업은 어울릴 때만.
const NAI_FACE_HIDDEN_NEG = ', visible face details, detailed face, smile';
const CLASS_DRAFT = {
  warrior: { seed: 21001, tags: '1boy, solo, full body, four heads tall, young mercenary soldier, face hidden, closed great helm, visor down, eye slit, chainmail, plain slate blue tabard, pale teal trim, leather belt, brown gloves, dark trousers, brown boots, holding sword, round wooden shield, wide stance, bent knees, fighting stance' },
  archer: { seed: 22001, tags: '1girl, solo, full body, four heads tall, young mercenary archer, face hidden, hood up, slate blue cloth mask covering lower face, shadowed eyes, plain slate blue hooded tunic, brown leather vest, leather bracers, quiver on back, dark trousers, brown boots, holding bow, short bow, wide stance, bent knees, ready stance' },
  cleric: { seed: 23001, tags: '1girl, solo, full body, four heads tall, young war priest, face shadowed, deep cowl, veil, plain slate blue tabard over chainmail, pale teal trim, round sun disc emblem, leather belt, small book on belt, dark trousers, brown boots, holding mace, open hand raised, wide stance, bent knees' },
  mage: { seed: 24001, tags: '1boy, solo, full body, four heads tall, young battle mage, face hidden in shadow, wide-brimmed pointed hat pulled low, high collar covering mouth, plain slate blue robe, pale teal trim, pale teal sash, belt pouches, brown boots, holding wooden staff, small amber crystal, open hand raised, wide stance, bent knees' },
  rogue: { seed: 25001, tags: '1boy, solo, full body, four heads tall, young rogue, face hidden, deep hood, shadowed face, plain slate blue hood and short cape, pale teal scarf over mouth, dark brown leather armor, many straps, dark trousers, black boots, holding dagger, reverse grip, single dagger, crouching, wide stance, bent knees' },
};
// 주인이 고른 초안 (art/concepts/selections.json: picks[0]) → 꾸러미의 concept.png. 없으면 아직 고르지 않은 것 (pending).
const pickOf = (id) => {
  const s = SEL[id];
  return s && s.picks && s.picks.length ? { ...s, ...s.picks[0] } : null;
};
Object.entries(D.CLASSES).forEach(([key, K], i) => {
  const dr = CLASS_DRAFT[key];
  if (!dr) throw new Error(`no CLASS_DRAFT for class ${key}`);
  const pick = pickOf(`class_${key}`);
  phase3.push(sheetItem({
    id: `sheet/class/${key}`, file: `sheet_class_${key}.png`, priority: 2, group: '일반 병과', order: i + 1, heads: 4,
    after: 'the 9 starter captains (priority 1)', style_anchor: ANCHOR_REF,
    name: `일반 병과 — ${K.name}`, cell: 96, scale: GPT_SCALE, tint: CLASS_KEYS,
    package: CLASS_PKG(key), readme: `${CLASS_PKG(key)}/README.md`,
    concept: pick ? `${CLASS_PKG(key)}/concept.png` : `${CLASS_PKG(key)}/concept.png (pending: the owner picks a NovelAI draft first)`,
    ...(pick ? { concept_source: `art/concepts/class_${key}/${pick.file}` } : {}),
    guides: GUIDES.map((g) => `${CLASS_PKG(key)}/${g}`), guide_strip: `${CLASS_PKG(key)}/guide_strip.png`,
    game_colors: { outfit: K.outfit, accent: K.accent, note: 'not painted: the engine recolours the key colours to these (own guild) or to the faction / company colours' },
    prompt: `Battle sprite of a generic ${K.name} (${key}) used by every nameless mercenary and faction soldier of this class. `
      + `Design, weapon, per-pose notes (incl. what to keep and fix from the draft) and the KEY COLOURS: ${CLASS_PKG(key)}/README.md. `
      + (pick ? `Concept draft ${CLASS_PKG(key)}/concept.png = design only; its slate-blue / teal uniform only marks where the key colours go. ` : '')
      + `The uniform (tabard / robe / hood / cape) is painted ONLY with the outfit keys ${CLASS_KEYS.outfit.join(' ')} and its trim ONLY with the accent keys ${CLASS_KEYS.accent.join(' ')}, flat, `
      + 'and those seven colours appear nowhere else (the game recolours them to each faction\'s colours). '
      + 'One sprite stands for many different people, so the face is covered or in shadow (helm visor / hood and mask / low hat brim and high collar / cowl and veil / deep hood, as the README says) in all four poses. '
      + `Match the approved style anchor ${ANCHOR_REF} (proportions, rendering, outline, palette, lighting, scale). ` + GUIDED_TAIL,
    nai: pick ? { prompt: pick.prompt, negative: pick.negative, seed: pick.seed, size: pick.size, use: NAI_USE, source: `art/concepts/selections.json (#${pick.n})` }
      : { prompt: `${dr.tags}, ${NAI_STYLE}`, negative: NAI_NEG_BASE + NAI_ONE_HEAD + NAI_FACE_HIDDEN_NEG, seed: dr.seed, size: [832, 1216],
        use: NAI_USE, source: 'design-draft job: scratchpad nai/picks/jobs_classes.json; seed = first sample, samples use seed + i*37' },
  }));
});
// 3) 특별 용병 7명
Object.entries(D.HEROES).forEach(([key, h]) => {
  const H = D.HERO_CLASSES[h.hcls];
  phase3.push(sheetItem({
    id: `sheet/hero/${key}`, file: `sheet_hero_${key}.png`, priority: 3, group: '특별 용병', heads: 4, after: 'the 9 starter captains (priority 1)', style_anchor: ANCHOR_REF,
    name: `${h.name} — ${h.title} (${H.name})`, ref: `art/inbox/hero_${key}.png`,
    prompt: `Battle sprite of ${h.name}: ${HERO_FIGURE[key]}. Class: ${H.name} (${styleWord(H)}). Colors: ${lookText(h.look, H)}. Weapon: ${H.weapon}. Keep the face, hair and outfit of the reference portrait. ${ANCHOR_NOTE} ${SHEET_TAIL}`,
    nai: nai(naiFromFigure(HERO_FIGURE[key], h.look, H)),
  }));
});
// 4) 자주 나오는 몬스터 (지역 적). [게임 이름, 파일 키, 모습, 몸 높이 px, 칸(큰 몬스터)]
const MONSTERS = [
  ['고블린', 'goblin', 'small green goblin raider with big ears, crude leather armor, rusty short sword', 44],
  ['산적', 'bandit', 'human bandit, red bandana, patched leather jerkin, short axe', 60],
  ['사막 도적', 'desert-bandit', 'desert raider, sand-colored head wrap and veil, curved scimitar', 60],
  ['해골 병사', 'skeleton', 'skeleton soldier, cracked bones, rusty helmet and round shield, notched sword, glowing red eye sockets', 60],
  ['들늑대', 'wolf', 'grey wild wolf, four legs, snarling, walking to the right', 40],
  ['거대 거미', 'giant-spider', 'giant dark purple spider, eight legs, red eyes', 40],
  ['오크', 'orc', 'muscular green orc warrior, iron pauldron, big cleaver', 66],
  ['늪 슬라임', 'slime', 'green translucent slime blob with a simple face', 30],
  ['망령', 'wraith', 'pale blue floating ghost in tattered robes, glowing cyan eyes, no legs', 56],
  ['리자드맨', 'lizardman', 'teal-green lizardman warrior, scaly tail, spear and hide shield', 62],
  ['하피', 'harpy', 'harpy, woman with feathered purple wings for arms and bird talons', 56],
  ['가고일', 'gargoyle', 'grey stone gargoyle with bat wings and horns, crouching', 56],
  ['미믹', 'mimic', 'mimic treasure chest monster with teeth and a long tongue, gold trim', 40],
  ['마족 전사', 'demon-warrior', 'red-skinned demon warrior with horns, black armor, flaming eyes, jagged sword', 68],
  ['지옥견', 'hellhound', 'black-red hellhound, four legs, burning orange eyes and a mane of fire', 44],
  ['데스 나이트', 'death-knight', 'undead death knight in dark iron plate, purple tattered cape, teal ghost flames in the visor', 70],
  ['숲 트롤', 'forest-troll', 'huge mossy green forest troll, long arms, tree-branch club', 92, 112],
  ['서리 트롤', 'frost-troll', 'huge pale blue frost troll with icicles, ice club', 92, 112],
  ['설인', 'yeti', 'huge white-furred yeti, blue face, big fists', 92, 112],
  ['전갈 거인', 'giant-scorpion', 'giant golden desert scorpion, raised stinger tail, big pincers', 72, 112],
  ['와이번', 'wyvern', 'red wyvern dragon, two legs, wings half spread, long tail', 84, 112],
  ['리치의 망령', 'lich-wraith', 'large purple lich ghost in a crown and robes, green soul fire in its hands', 88, 112],
];
// 4-1) 1차 몬스터 8종: 전투에 가장 자주 나오는 보통 몬스터 (보스·재앙 수장 제외). 근거: tools/sim/bot.js 12판 x 365일의
//      의뢰 보고서 8315건을 Battle.plan 으로 펼쳐 센 몬스터 수 (art/requests/archive/phase3_gpt_log.md 메시지 E). 상위 7종 + 늪지를 덮는 망령
//      (8위 고블린 3746 < 해골 병사 … 거대 거미 5343, 망령은 전체 2646이지만 첫 90일에는 699 > 고블린 504). 고블린은 다음 묶음 맨 앞.
//      사람형(해골 병사·사막 도적·산적)은 대장과 같은 posekit 가이드 띠, 나머지는 크기 상자 가이드(handoff.py). 모두 대장과 같은 배율.
//      [이름, 순서, 배치, 칸, NovelAI 초안 시드, 초안 크기, 초안 태그(사람형이면 four heads tall), 머리 둘 금지(한 머리 생물), 덧붙일 부정어]
const MONSTER_BATCH1 = [
  ['해골 병사', 1, '1x4', 96, 31001, [832, 1216], 'no humans, solo, full body, four heads tall, skeleton soldier, undead, chunky bones, cracked skull, red glowing eye sockets, rusty open-faced helmet, tattered dark cloth scraps, notched sword, round wooden shield, iron rim, wide stance, bent knees, fighting stance'],
  ['들늑대', 2, '2x2', 112, 32001, [1216, 832], 'no humans, solo, full body, animal focus, wolf, grey wolf, wild wolf, shaggy grey fur, amber eyes, snarling, bared fangs, four legs, tail, standing, head lowered', ', extra legs'],
  ['사막 도적', 3, '1x4', 96, 33001, [832, 1216], '1boy, solo, full body, four heads tall, desert bandit, raider, tan skin, sand-colored head wrap, face veil, only eyes visible, loose sand-colored robes, brown leather vest, sash, baggy trousers, leather boots, holding scimitar, curved sword, one-handed, wide stance, bent knees, fighting stance'],
  ['하피', 4, '2x2', 112, 34001, [1216, 832], '1girl, solo, full body, four heads tall, monster girl, harpy, winged arms, purple feathered wings, bird legs, talons, feathered tail, wild auburn hair, red eyes, hovering, wings spread'],
  ['산적', 5, '1x4', 96, 35001, [832, 1216], '1boy, solo, full body, four heads tall, bandit, stubble, sneer, red bandana, patched leather jerkin, rope belt, dark trousers, worn boots, holding axe, hand axe, small round wooden buckler, wide stance, bent knees, fighting stance'],
  ['가고일', 6, '2x2', 112, 36001, [1216, 832], 'no humans, solo, full body, monster, gargoyle, grey stone skin, cracked stone, bat wings, curved horns, red eyes, claws, tail, crouching, hunched, wings half spread'],
  ['거대 거미', 7, '2x2', 112, 37001, [1216, 832], 'no humans, solo, full body, monster, giant spider, eight legs, dark purple carapace, hairy legs, red eyes, fangs, crouching, front legs raised'],
  ['망령', 8, '1x4', 96, 38001, [832, 1216], 'no humans, solo, full body, monster, wraith, ghost, floating, pale blue tattered robes, hood, skeletal hands, claws, glowing cyan eyes, no legs, wispy tail'],
];
// 자세별 배율 보정 (sheets.py pose_scale): GPT 가 2x2 격자의 큰 자세 상자(공격 준비 520x420·타격 560x340 대 대기 380x330)를 채우려고
// 날개·팔다리만이 아니라 머리·몸까지 키워 그린 자세. 같은 그림의 고정된 부분(꼬리 끝 삽 모양, 머리·뿔)으로 잰 대기와의 크기 비의 역수.
const MON_POSE_SCALE = {
  '가고일': { windup: 0.9, strike: 0.88 },   // 꼬리 끝 1.05·1.14배, 머리·뿔 1.15~1.3배 (첫 납품 art/inbox/sheet_monster_gargoyle.png)
};
// 점 색 (sheets.py spots): 눈처럼 원본에서 몇 px 뿐이라 0.1654 축소·팔레트에서 사라지는 색 — 축소 뒤에도 그 색 그대로 남긴다.
const MON_SPOTS = {
  '해골 병사': ['#ff4a3a'],              // 빨간 눈 (PC 손질 ea6fe20)
  '들늑대': ['#f2c94c', '#b8862a'],      // 호박색 눈 (PC 손질 66aca5a)
  '가고일': ['#d6455d'],                 // 빨간 눈 (PC 손질 cea8630)
  '거대 거미': ['#d6455d'],              // 빨간 눈 무리 (다시 그리기 2: 대기 컷에서 눈이 0px 이었다)
};
const MON_HUMANOID = new Set(['해골 병사', '사막 도적', '산적']);   // 사람 골격: 대장과 같은 posekit 가이드 띠
const MON_KEY = Object.fromEntries(MONSTERS.map(([enemy, key]) => [enemy, key]));
const MON_PKG = (key) => `art/requests/phase3/monster_${key}`;
MONSTER_BATCH1.forEach(([enemy, order, layout, cell, seed, size, tags, negExtra]) => {
  const key = MON_KEY[enemy];
  const E = D.ENEMIES[enemy];
  if (!key || !E || E.boss) throw new Error(`MONSTER_BATCH1: ${enemy} is not a non-boss enemy in MONSTERS`);
  const human = MON_HUMANOID.has(enemy);
  const pick = pickOf(`monster_${key}`);
  phase3.push(sheetItem({
    id: `sheet/monster/${enemy}`, file: `sheet_monster_${key}.png`, priority: 4, group: '지역 몬스터 1차', order, after: 'the 9 starter captains (priority 1)', style_anchor: ANCHOR_REF,
    name: `몬스터 — ${enemy}`, layout, cell, scale: GPT_SCALE, ...(MON_POSE_SCALE[enemy] ? { pose_scale: MON_POSE_SCALE[enemy] } : {}), ...(MON_SPOTS[enemy] ? { spots: MON_SPOTS[enemy] } : {}), humanoid: human,
    package: MON_PKG(key), readme: `${MON_PKG(key)}/README.md`,
    concept: pick ? `${MON_PKG(key)}/concept.png` : `${MON_PKG(key)}/concept.png (pending: the owner picks a NovelAI draft first)`,
    ...(pick ? { concept_source: `art/concepts/monster_${key}/${pick.file}` } : {}),
    ...(human ? { guides: GUIDES.map((g) => `${MON_PKG(key)}/${g}`), guide_strip: `${MON_PKG(key)}/guide_strip.png` }
      : { guide_layout: `${MON_PKG(key)}/guide_layout.png`, guide_scale: `${MON_PKG(key)}/guide_scale.png` }),
    colors: E.pal,
    prompt: `Battle sprite of a monster (${enemy}). Design brief, size relative to the 4-head humans, the four poses, the layout and what to keep and fix from the draft: ${MON_PKG(key)}/README.md. `
      + (pick ? `Concept draft ${MON_PKG(key)}/concept.png = design only. ` : '')
      + `${layout === '2x2' ? 'FORMAT: one PNG 1536x1024 as a 2x2 grid of equal 768x512 quadrants (top: idle, wind-up; bottom: strike, hit), lowest pixel of each pose on y=461 of its quadrant, per guide_layout.png. ' : ''}`
      + `Same pixel scale as the humans (head 110 px), so it can stand next to them. Match the approved style anchor ${ANCHOR_REF}. `
      + (layout === '2x2' ? 'Front three-quarter view facing RIGHT, flat #FF00FF background, no lines, labels, floor, shadow, text or effects.' : GUIDED_TAIL),
    nai: pick ? { prompt: pick.prompt, negative: pick.negative, seed: pick.seed, size: pick.size, use: NAI_USE, source: `art/concepts/selections.json (#${pick.n})` }
      : { prompt: `${tags}, ${NAI_STYLE}`, negative: NAI_NEG_BASE + NAI_ONE_HEAD + (negExtra || ''), seed, size,
        use: NAI_USE, source: 'design-draft job: scratchpad nai/picks/jobs_monsters.json; seed = first sample, samples use seed + i*37' },
  }));
});
// 4-2) 나머지 보통 몬스터 (다음 묶음; 보스·재앙 수장은 그 뒤)
const BATCH1 = new Set(MONSTER_BATCH1.map((m) => m[0]));
MONSTERS.forEach(([enemy, key, look, height, cell]) => {
  if (!D.ENEMIES[enemy]) throw new Error(`unknown enemy ${enemy}`);
  if (BATCH1.has(enemy)) return;
  const pal = D.ENEMIES[enemy].pal;
  phase3.push(sheetItem({
    id: `sheet/monster/${enemy}`, file: `sheet_monster_${key}.png`, priority: 4, group: '지역 몬스터 (다음 묶음)', after: 'the 9 starter captains (priority 1)', style_anchor: ANCHOR_REF,
    name: `몬스터 — ${enemy}`, height, ...(cell ? { cell } : {}),
    prompt: `Battle sprite of a monster: ${look}. Main color ${pal.M}, dark ${pal.D}${pal.A ? `, accent ${pal.A}` : ''}, eyes ${pal.E}.${cell ? ' A large monster: draw it bigger and heavier than a human (it is shown about 1.5x human height).' : ''} ${ANCHOR_NOTE} ${SHEET_TAIL}`,
    nai: nai(`no humans, solo, monster, ${look}`, NAI_MONSTER_TAIL),
  }));
});
// 4-3) 보스 전투 시트 (G65 18장 + A16 견본 2장, 12-05 등록됨): 다시 납품(손질)할 때 receive.py · check_delivery.py · sheets.py 가
//      손 플래그 없이 같은 설정을 쓰게 적어 둔다. art-inbox 의 파일 이름은 한글(sheet_monster_<이름>.png)이고, 게임에는 영문 이름
//      (game_file, assets/art/sheets/ — manifest 와 같아야 한다)으로 등록한다. 칸 112 · 배율 .1654.
//      layout: 원본 1536x1024 의 배치 (1x4 띠 = 발 y≈870, 2x2 격자 = 칸마다 발 y≈461). grid: sheets.py 가 띠를 짐작하지 못한 그림 (늪의 마녀: 낫이 떨어진 덩어리).
//      spots: NOTES 에 적힌 눈 점 색 (A16·G65). standee.json 의 지역 보스 정지 전신(G73, 1x1)은 art-inbox 이름만 다르고(영문)
//      게임 id·게임 파일은 이 시트와 같다 — 그래서 G73 항목에는 superseded_by 를 달아 sheets.py 가 등록하지 않고,
//      register_sheet.py 도 attack·hit 칸이 있는 항목을 대기 한 장으로 덮지 않는다.
//      [게임 이름, 영문 파일 키, 배치, 점 색, grid]
const BOSS_SHEETS = [
  ['잿빛 늑대왕', 'ash-wolf-king', '2x2', ['#d6455d']],
  ['망자왕 할바르', 'halvar', '1x4', ['#7ef0ff']],
  ['무덤지기 기사', 'grave-knight', '1x4', ['#7ed3c8']],
  ['운하 대점액', 'canal-slime', '2x2', ['#f2c94c']],
  ['폭풍 하피 여왕', 'storm-harpy-queen', '2x2'],
  ['고목 트롤', 'elder-troll', '2x2'],
  ['붉은 와이번 어미', 'red-wyvern-mother', '2x2'],
  ['소금 벌레 군주', 'salt-worm-lord', '2x2'],
  ['고블린 왕', 'goblin-king', '1x4'],
  ['거미 여왕', 'spider-queen', '2x2'],
  ['늪의 마녀', 'swamp-witch', '1x4', null, '4x1'],
  ['모래 폭군', 'sand-tyrant', '2x2'],
  ['서리 거인 왕', 'frost-giant-king', '1x4'],
  ['고룡 이그니스', 'ignis', '2x2'],
  ['마왕 베르녹스', 'vernox', '1x4'],
  ['썩은 뿌리 모르그라스', 'morgras', '2x2'],
  ['가라앉은 왕 탈라쿤', 'talakun', '1x4'],
  ['천 개의 침 여왕 사하르', 'sahar', '2x2'],
  ['거인왕 고르무드', 'gormud', '1x4'],
  ['이름 없는 별의 그림자', 'nameless-star', '2x2'],
];
{
  const MAN = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/art/manifest.json'), 'utf8'));
  BOSS_SHEETS.forEach(([enemy, key, layout, spots, grid], i) => {
    const id = `sheet/monster/${enemy}`, gameFile = `sheet_monster_${key}.png`, ent = MAN[id];
    // 등록과 어긋나면(파일 이름·칸) 다시 납품이 다른 파일로 등록된다 — 여기서 멈춘다
    // 대기 한 장(1x1 정지 전신)으로 덮인 항목도 여기서 잡는다: 네 자세 전투 시트에는 attack·hit 칸이 있다
    if (!ent || ent.file !== `assets/art/sheets/${gameFile}` || !ent.sheet || ent.sheet.cell[0] !== 112
        || !(ent.sheet.anims && ent.sheet.anims.attack && ent.sheet.anims.hit)) {
      throw new Error(`BOSS_SHEETS: ${id} is not registered as the 4-pose battle sheet assets/art/sheets/${gameFile} with 112 cells and attack/hit (manifest: ${ent ? ent.file : 'none'})`);
    }
    const E = D.ENEMIES[enemy];
    phase3.push(sheetItem({
      id, file: `sheet_monster_${enemy}.png`, game_file: gameFile, priority: 4, group: '보스 전투 시트 (G65·A16, 등록됨 — 다시 납품할 때만)', order: i + 1,
      name: `보스 — ${enemy}`, layout, ...(grid ? { grid } : {}), cell: 112, scale: GPT_SCALE, ...(spots ? { spots } : {}), registered: true, small: false,   // 길드 홀에 서지 않는다: 등록 때도 작은 판 없음
      ...(E && E.pal ? { colors: E.pal } : {}),
      prompt: `Touch-up / redelivery of the registered boss battle sheet (${enemy}): keep the delivered design, the four poses and the `
        + `${layout === '2x2' ? '2x2 grid of equal 768x512 quadrants (top: idle, wind-up; bottom: strike, hit), lowest pixel of each pose on y=461 of its quadrant'
          : '1x4 strip (idle, wind-up, strike, hit), lowest pixel of every pose on y=870'}, flat #FF00FF background, same pixel scale as the 4-head humans (head 110 px). `
        + `Deliver as art/inbox/sheet_monster_${enemy}.png (the game file is assets/art/sheets/${gameFile}).`
        + (spots ? ` Spot colours (eyes) that must stay exactly: ${spots.join(' ')}.` : ''),
    }));
  });
}
// 5) 나머지 대장 (나중 묶음)
Object.entries(D.CAPTAINS).forEach(([key, C]) => {
  if (D.STARTER_CAPTAINS.includes(key)) return;
  const CC = D.CAPTAIN_CLASSES[key];
  phase3.push(sheetItem({
    id: `sheet/captain/${key}`, file: `sheet_captain_${key}.png`, priority: 5, group: '나머지 대장', heads: 4, after: 'the 9 starter captains (priority 1)', style_anchor: ANCHOR_REF,
    name: `${C.name} — ${C.title} (${CC.name})`, ref: `art/inbox/captain_${key}.png`,
    prompt: `Battle sprite of ${C.name}, a mercenary captain: ${FIGURE[key]}. Class: ${CC.name} (${CC.style}). Colors: ${lookText(C.look, CC)}. Weapon: ${CC.weapon}. Keep the face, hair and outfit of the reference portrait. ${ANCHOR_NOTE} ${SHEET_TAIL}`,
    nai: nai(naiFromFigure(FIGURE[key], C.look, CC)),
  }));
});

// 대장·특별 용병 시트의 배율·칸: 예전에는 등록할 때마다 손으로 `--scale 0.1654 --cell 96` 을 붙였고, 아멜리의 칸 112 는 manifest 에만 있었다.
// 여기 적어 두면 sheets.py · check_delivery.py · receive.py 가 플래그 없이 같은 결과를 낸다.
// 그림이 가이드보다 작게 그려진 시트의 변환 배율 (원본이 6배 크므로 다시 그리지 않고 변환에서 맞춘다; 몸 크기를 다른 대장과 같게).
//   pirateking: 대기 실루엣 363px(모자 포함) — 다른 대장 400~435px 보다 12~15% 작게 그려졌다 (art-inbox 9124b86)
const DRAWN_SMALL = { pirateking: 0.185, frostjarl: 0.18 };   // frostjarl: 대기 370px (b476149)
const CELL_112 = new Set(['lancer', 'pilgrim', 'titan', 'pirateking']);   // 든 무기·덩치가 96칸(자세 높이 90px)을 넘는 대장
phase3.forEach((it) => {
  const m = /^sheet\/(captain|hero)\/([a-z_]+)$/.exec(it.id);
  if (!m || m[2].endsWith('_mounted')) return;
  if (it.scale == null) it.scale = DRAWN_SMALL[m[2]] || GPT_SCALE;
  if (it.cell == null) it.cell = CELL_112.has(m[2]) ? 112 : 96;
  // 카토의 채택본(90d7e0c)은 옛 손 장검 그림과 다른 이름이며, 0.1654 / 96 으로 등록됐다.
  if (it.id === 'sheet/captain/liberator') it.gait_source = 'sheet_captain_liberator_chain.png';
  // 우르그의 대기와 준비 자세는 x 투영만 겹친다. 등록과 같이 덩어리로 분리한다.
  if (it.id === 'sheet/captain/titan') it.gait_split = 'components';
  // 하랄드의 대기 방패와 준비 자세 검끝도 x 투영만 겹친다(서로 닿지 않음) — 같은 방법으로 분리한다.
  if (it.id === 'sheet/captain/veteran') it.gait_split = 'components';
});
fs.writeFileSync(path.join(ROOT, 'art/requests/phase3.json'), JSON.stringify({ version: 1, phase: 3, inbox: 'art/inbox/', items: phase3 }, null, 2) + '\n');
const md3 = [
  '# 그림 요청서 — 3단계 (전투 캐릭터 스프라이트 시트)',
  '',
  '> `node tools/art/requests.js`로 자동 생성된다. 규격은 `art/STYLE.md`의 **전투 캐릭터**, 절차는 `art/README.md`,',
  '> GPT 에 넘기는 규칙은 `art/requests/gpt_handoff_notes.md` (이 문서보다 우선).',
  '> 그림 쪽은 **핵심 자세 4개를 한 줄로** 크게 그리기만 한다. 칸 자르기·축소·팔레트·숨쉬기 루프·시트 조립·게임 등록은',
  '> 코드 쪽이 `python3 tools/art/sheets.py`로 한다. 걷기·돌진·피격 번쩍임·스킬 효과는 게임 엔진이 그린다.',
  '',
  `총 ${phase3.length}장 · 결과물은 \`art/inbox/<file>\`에 PNG로 넣는다.`,
  '',
  '## 진행 순서 (주인과 합의한 것)',
  '',
  '| 단계 | 누가 | 결과 |',
  '|---|---|---|',
  '| 디자인 초안 | NovelAI | `art/concepts/` (주인이 고른 것만, 디자인 참고용 — 게임 그림으로 쓰지 않는다) |',
  '| 자세 가이드 | 코드 (`tools/pixelart/posekit.py`) | 4등신 마네킹, 캐릭터마다 `guide_strip.png` |',
  '| 최종 그림 | **GPT** | 한 화풍으로 통일한 1536x1024 띠 한 장씩 |',
  '| 후처리 | `tools/art/sheets.py` | 80x80 칸 시트 + manifest |',
  '',
  '1. **바렌(`captain_blademaster`)을 먼저** 그리고 멈춘다 → 주인이 승인하면 그 그림이 **화풍 기준(앵커)** 이 된다.',
  '2. 나머지 창설 후보 8명을 앵커에 맞춰 그린다 (아래 순서). 로드릭 기마(추가 선택, 게임 미사용)는 맨 마지막.',
  '3. 그 다음: **일반 병과 5종**(메시지 D)과 **1차 몬스터 8종**(메시지 E). 주인이 NovelAI 디자인 초안을 골랐고(`art/concepts/selections.json`),',
  '   꾸러미(`class_<key>/`, `monster_<key>/`)에 `concept.png`와 초안별 가져올 것·고칠 것(README 의 FROM concept.png / FIX)이 들어 있다 — 보낼 준비 완료.',
  '   일반 병과는 **얼굴이 가려지는 복장** (한 그림을 서로 다른 여러 사람이 같이 쓴다; 전사 면갑, 궁수 후드 + 마스크, 마법사 모자 챙 + 높은 깃, 성직자 두건 + 베일, 도적 깊은 후드).',
  '4. 그 뒤 묶음(특별 용병·나머지 몬스터·보스·나머지 대장·상급/최상급 직업)은 아직 디자인 초안이 없어 초상화(ref)와 아래 프롬프트만 있다.',
  '',
  `- **일반 병과 열쇠 색**: 제복 ${CLASS_KEYS.outfit.map((c) => `\`${c}\``).join(' ')} / 장식 ${CLASS_KEYS.accent.map((c) => `\`${c}\``).join(' ')} —`,
  '  이 7색은 제복·장식에만 평평하게 쓰고 다른 곳에는 쓰지 않는다. 전투에서 진영 색으로 바꿔 칠한다 (`sheets.py`가 가까운 색을 되돌려 `--tint-*`로 등록).',
  '- 일반 병과·1차 몬스터는 요청서에 `scale`(0.1654, 대장과 같은 배율)·`cell`·`layout`이 있어 `sheets.py`가 그대로 쓴다.',
  '',
  '- **모두 4등신** (머리 = 선 키의 1/4). 예전의 "3등신 치비" 규칙은 폐기.',
  '- 창설 후보 9명은 캐릭터마다 꾸러미 `art/requests/phase3/captain_<key>/` (concept.png · portrait.png · guide_1..4 · guide_strip.png · README.md)를 쓴다.',
  '  꾸러미는 `python3 tools/art/handoff.py`로 다시 만든다.',
  '- 그림 쪽이 일하는 법: **`art/requests/GPT_STANDING.md`** + `dot_queue.md` 「지금 차례」 (항목별 메시지는 끝났다 — 옛 메시지 A~I 는 `art/requests/archive/phase3_gpt_log.md`).',
  '',
  '## NovelAI로 만들 때 (코드 쪽, 사용자가 원할 때만)',
  '',
  '**NovelAI 는 디자인 초안 전용이다 (주인 결정).** 게임에 들어가는 최종 그림은 언제나 GPT 를 거친다 — NovelAI 로 최종본을 요청하지 않는다.',
  '`novelai.py`는 `art/concepts/<id>/drafts/nai_*.png`(또는 `--outdir`로 준 작업 폴더)에만 쓰고 `art/inbox/`·`assets/`에는 쓰지 못한다.',
  '`sheets.py`는 NovelAI 그림(PNG 메타데이터 `Software: NovelAI`, `art/concepts/`·`drafts/` 경로, `nai_` 이름)을 거부한다 (`--allow-draft`는 미리보기 시험용, 등록 불가).',
  '창설 후보 9명·일반 병과 5종·1차 몬스터 8종의 NovelAI 프롬프트·시드·크기는 주인이 고른 초안 그대로다 (`art/concepts/selections.json`; `--only`가 `nai.seed`·`nai.size`를 쓴다). 나머지는 한 장에 한 자세(전투 대기 자세).',
  '무료 범위(넓이 <= 1024x1024, 28 steps, 1장)로, 한 번에 몇 장씩만:',
  '',
  '```',
  'python3 tools/art/novelai.py --only sheet/class/warrior   # → art/concepts/class_warrior/drafts/nai_class_warrior_s21149.png (고른 초안 다시 만들기, 초안만)',
  '```',
  '',
];
let cur3 = '';
phase3.forEach((it) => {
  const sec = `## ${it.priority}. ${it.group}${it.after ? ' (창설 후보 9명 다음)' : ''}`;
  if (sec !== cur3) { md3.push(sec, ''); cur3 = sec; }
  md3.push(`### ${it.order ? `${it.order}. ` : ''}${it.name}`,
    `- 파일: \`${it.file}\` · id: \`${it.id}\` · 생성: ${it.size} ${it.layout || '1x4'} ${it.layout === '2x2' ? '격자' : '띠'} · 게임: ${it.out}${it.game_file ? ` · 게임 파일: \`assets/art/sheets/${it.game_file}\`` : ''}${it.ref ? ` · 참고: \`${it.ref}\`` : ''}${it.preview_only ? ' · **미리보기 전용 — 변환·등록하지 않는다** (sheets.py 일괄 처리에서 건너뜀, 직접 지정해도 --dry-run 만)' : ''}`,
    ...(it.package ? [`- 꾸러미: \`${it.package}/\` (README · concept · ${it.guide_layout ? 'guide_layout · guide_scale' : 'guide_strip'})${it.style_anchor ? ` · 화풍 기준: \`${it.style_anchor}\`` : ' · **화풍 기준(앵커): 먼저 그리고 승인 대기**'}`] : []),
    ...(it.tint ? [`- 열쇠 색: 제복 ${it.tint.outfit.join(' ')} · 장식 ${it.tint.accent.join(' ')} (전투에서 진영 색으로 바꿔 칠함)`] : []),
    ...(it.scale ? [`- 후처리: \`python3 tools/art/sheets.py ${/\s/.test(it.file) ? `'art/inbox/${it.file}'` : `art/inbox/${it.file}`}\` (요청서의 scale ${it.scale} · cell ${it.cell}${it.layout === '2x2' ? ' · 2x2' : ''}${it.grid ? ` · 배치 ${it.grid}` : ''}${it.spots && it.registered ? ` · 점 색 ${it.spots.join(' ')}` : ''}를 그대로 쓴다)`] : []),
    '', '```', it.prompt, '```', '',
    ...(it.nai ? ['<details><summary>NovelAI 디자인 초안 (한 자세, 게임 그림 아님)</summary>', '', '```', it.nai.prompt, '', `Negative: ${it.nai.negative}`,
      ...(it.nai.seed ? ['', `Seed: ${it.nai.seed}${it.nai.size ? ` · size ${it.nai.size.join('x')}` : ''}`] : []), '```', '', '</details>', ''] : []));
});
fs.writeFileSync(path.join(ROOT, 'art/requests/phase3.md'), md3.join('\n'));
console.log(`phase3 requests: ${phase3.length} items`);

// ───────── --motion: 프레임 방식 동작 검사 (docs/plans/2026-11-26_motion_frames.md) ─────────
// 읽는 것: tools/art/specs/motion_bible.json (계통 × 동작 프레임표), tools/art/specs/motion_chars.json (캐릭터별 덮어쓰기),
//   js/classes.js (기본기 재사용: 병과는 상급·최상급 계열까지), js/battle.js 의 괴물 스킬(monsterSkills)·GENERIC_SPECIAL,
//   assets/art/manifest.json (등록된 시트 목록, 읽기만). 아무 파일도 쓰지 않는다.
// 예산 = 0.9 × (그 시트를 쓰는 모든 유닛의 가장 짧은 기본기 재사용) × 1000 − 30 ms (게임 시계). 3배속 이상은 × min(2,s)/s.
function motionMain(argv) {
  const SPEC = path.join(ROOT, 'tools/art/specs');
  if (argv.includes('--motion-iou')) {
    const i = argv.indexOf('--motion-iou'), a = argv[i + 1], b = argv[i + 2];
    const sc = argv.includes('--scale') ? Number(argv[argv.indexOf('--scale') + 1]) : 0.1654;
    if (!a || !b) { console.error('usage: node tools/art/requests.js --motion-iou A.png B.png [--scale 0.1654]'); return 2; }
    const r = motionIou(a, b, sc);
    console.log(r.error ? `iou: ${r.error}` : `iou ${r.iou.toFixed(3)} at scale ${sc} (game ${r.gw}x${r.gh}; A ${r.na} px, B ${r.nb} px)`);
    return r.error ? 2 : 0;
  }
  const BIBLE = JSON.parse(fs.readFileSync(path.join(SPEC, 'motion_bible.json'), 'utf8'));
  const MC = JSON.parse(fs.readFileSync(path.join(SPEC, 'motion_chars.json'), 'utf8'));
  const CHARS = MC.chars;
  // 피격 무게의 유일한 출처: motion_chars.json hit.sheets. 없는 시트만 계통의 hit_default (motion_bible.json)
  const HITW = (MC.hit && MC.hit.sheets) || {};
  const hitOf = (id, arch) => HITW[id] || (BIBLE.archetypes[arch] && BIBLE.archetypes[arch].hit_default);
  const RU = BIBLE.rules;
  const X = vm.runInContext('({ SK, CLASS_SKILLS, PROMOTIONS, MASTERS, CAPTAIN_CLASSES, HERO_CLASSES, HEROES, ENEMIES })', ctx);
  // 괴물 스킬은 js/battle.js 안의 코드 그대로 (줄 번호가 바뀌어도 이름으로 찾는다)
  const BSRC = fs.readFileSync(path.join(ROOT, 'js/battle.js'), 'utf8');
  const grab = (tok) => {
    const s = BSRC.indexOf(tok);
    if (s < 0) throw new Error(`js/battle.js: ${tok} not found`);
    let i = BSRC.indexOf('{', s), d = 0;
    for (; i < BSRC.length; i++) { if (BSRC[i] === '{') d++; else if (BSRC[i] === '}' && --d === 0) break; }
    let e = i + 1;
    if (BSRC[e] === ';') e++;
    return BSRC.slice(s, e);
  };
  const B = vm.runInContext(`(() => { ${grab('const RANGED_TPL')}\n${grab('const GENERIC_SPECIAL')}\n${grab('function monsterSkills')}\n return { RANGED_TPL, GENERIC_SPECIAL, monsterSkills }; })()`, ctx);
  let manifest = {};
  try { manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/art/manifest.json'), 'utf8')); } catch (e) { /* 없어도 된다 */ }

  let nFail = 0, nWarn = 0;
  const out = [], seen = new Set();
  const say = (s) => out.push(s);
  // 같은 문제를 두 절에서 보여 줘도 한 번만 센다 (key = 시트 + 문구)
  const once = (key) => { if (seen.has(key)) return false; seen.add(key); return true; };
  const fail = (s, key) => { if (once(`F|${key || s}`)) nFail++; say(`    FAIL ${s}`); };
  const warn = (s, key) => { if (once(`W|${key || s}`)) nWarn++; say(`    WARN ${s}`); };
  const kindOf = (sk) => (sk.tgt === 'hurt' ? 'heal' : sk.tgt === 'self' ? 'rally' : sk.shot ? `shot:${sk.shot}` : 'melee');
  const r0 = (v) => Math.round(v);

  // 시트 → 기본기 목록 (who, name, cd, kind) 과 특기 목록
  function skillsOf(id) {
    const m = /^sheet\/(class|captain|hero|monster)\/(.+)$/.exec(id);
    if (!m) return null;
    const [, kind, key] = m;
    const basics = [], specials = [];
    const add = (lst, who, sk) => lst.push({ who, name: sk.name, cd: sk.cd, kind: kindOf(sk), sk });
    if (kind === 'class') {
      const C = X.CLASS_SKILLS[key];
      if (!C) return null;
      add(basics, key, C.b);
      (X.PROMOTIONS[key] || []).forEach((p) => {
        add(basics, p.key, p.b);
        (X.MASTERS[p.key] || []).forEach((q) => add(basics, q.key, q.b));
      });
      if (B.GENERIC_SPECIAL[key]) add(specials, `${key} (generic leader)`, B.GENERIC_SPECIAL[key]);
    } else if (kind === 'captain' || kind === 'hero') {
      const C = kind === 'captain' ? X.CAPTAIN_CLASSES[key] : (X.HEROES[key] && X.HERO_CLASSES[X.HEROES[key].hcls]);
      if (!C) return null;
      add(basics, key, C.acts[0]);
      C.acts.slice(1).forEach((sk) => add(specials, key, sk));
    } else {
      const E = X.ENEMIES[key];
      if (!E) return null;
      const variants = E.boss ? [{ mon: key, boss: true, bigMon: true, tag: 'boss' }] : [{ mon: key, tag: 'unit' }, { mon: key, bigMon: true, tag: 'group lead' }];
      variants.forEach((ud) => {
        const sks = B.monsterSkills(ud);
        add(basics, ud.tag, sks[0]);
        sks.slice(1).forEach((sk) => add(specials, ud.tag, sk));
      });
    }
    return { basics, specials, own: basics[0] };
  }

  // 계통의 공격 흐름에 캐릭터 시간 덮어쓰기를 얹는다
  function seqOf(arch, ch) {
    const A = BIBLE.archetypes[arch].attack;
    const over = (ch && ch.timing && ch.timing.ms) || {};
    const frames = A.frames.map((f) => ({ ...f, ms: over[f.name] != null ? over[f.name] : f.ms }));
    Object.keys(over).forEach((n) => { if (!frames.some((f) => f.name === n)) throw new Error(`timing.ms.${n}: no such frame in ${arch}`); });
    return { A, frames };
  }
  const EL = RU.elastic_min_factor;
  const sumMs = (fr, a, b, min) => fr.slice(a, b).reduce((s, f) => s + (min && f.elastic ? f.ms * EL : f.ms), 0);

  function budgetOf(id) {
    const S = skillsOf(id);
    if (!S) return null;
    const best = S.basics.reduce((a, b) => (b.cd < a.cd ? b : a));
    return { S, best, cd: best.cd, B: 0.9 * best.cd * 1000 - 30 };
  }

  // 캐릭터별 특기 연출 (motion_chars.json engine.specials.<이름>.mode): 일반 문구 대신 이것을 보이고 검사한다
  const SPECIAL_MODES = ['summon_runners'];
  function specialModeText(nm, ov, frames) {
    if (!SPECIAL_MODES.includes(ov.mode)) { fail(`special ${nm}: unknown mode '${ov.mode}' (have ${SPECIAL_MODES.join(', ')})`); return `mode ${ov.mode} (unknown)`; }
    const pose = ov.body || frames[frames.length - 1].name;
    if (!frames.some((f) => f.name === pose)) fail(`special ${nm}: body frame '${pose}' is not in the attack sequence`);
    if (!/^\d+(-\d+)?$/.test(String(ov.count || ''))) fail(`special ${nm}: summon_runners count '${ov.count}' is not N or N-M`);
    if (!ov.runner || !manifest[ov.runner]) fail(`special ${nm}: runner sheet '${ov.runner}' is not registered in assets/art/manifest.json`);
    return `summon_runners (motion_chars override): stays put and commands on '${pose}'; the engine runs ${ov.count} ${ov.runner} at the target (view only, sim unchanged)`;
  }

  // 한 시트의 공격 흐름 검사. detail=false 면 한 줄
  function checkAttack(id, arch, ch, detail) {
    const AR = BIBLE.archetypes[arch];
    const bu = budgetOf(id);
    if (!bu) { fail(`${id}: no skill data (js/classes.js / content.js)`); return; }
    const { A, frames } = seqOf(arch, ch);
    const c = A.contact, cut = A.cut, n = frames.length;
    const lead = sumMs(frames, 0, c), leadMin = sumMs(frames, 0, c, true);
    const total = sumMs(frames, 0, n), totalMin = sumMs(frames, 0, n, true);
    const prot = sumMs(frames, c, cut), protMin = sumMs(frames, c, cut, true);
    const post = sumMs(frames, c, n), postMin = sumMs(frames, c, n, true);
    const Bm = bu.B, B3 = Bm * 2 / 3, B4 = Bm * 2 / 4;
    const win = AR.window_ms;
    const res = [];
    const bad = (s) => res.push(['FAIL', s]);
    const soft = (s) => res.push(['WARN', s]);
    if (win > RU.prediction_window_cap_ms) bad(`window ${win} > cap ${RU.prediction_window_cap_ms}`);
    if (lead > win) bad(`lead ${lead} > window ${win}`);
    if (totalMin > Bm) bad(`total ${total} (min ${r0(totalMin)}) > budget ${r0(Bm)}`);
    else if (total > Bm) soft(`total ${total} fits budget ${r0(Bm)} only with elastic frames (min ${r0(totalMin)})`);
    if (leadMin + protMin > Bm) bad(`lead + protected ${lead + prot} (min ${r0(leadMin + protMin)}) > budget ${r0(Bm)}`);
    else if (lead + prot > Bm) soft(`lead + protected ${lead + prot} fits only compressed (min ${r0(leadMin + protMin)})`);
    if (protMin > B4) bad(`4x: protected contact..cut ${prot} (min ${r0(protMin)}) > 4x view budget ${r0(B4)}`);
    if (frames[A.hold] && !frames[A.hold].elastic) bad(`hold frame '${frames[A.hold].name}' is not elastic`);
    if (frames[c].elastic) bad(`contact frame '${frames[c].name}' is elastic`);
    const cr = A.contact_ms || RU.contact_ms;
    if (frames[c].ms < cr[0] || frames[c].ms > cr[1]) soft(`contact ${frames[c].ms} ms outside ${cr[0]}-${cr[1]}`);
    if (n > 8) bad(`attack has ${n} frames (v2 row max 8)`);
    // 기본기 종류와 계통 (FAIL: 그 시트 자신의 기본기, WARN: 계열의 다른 직업)
    bu.S.basics.forEach((b, i) => {
      const okK = AR.kinds.includes(b.kind) || AR.kinds.includes(b.kind.split(':')[0]);
      if (!okK) (i === 0 ? bad : soft)(`basic ${b.name} (${b.who}) is ${b.kind}; archetype ${arch} takes ${AR.kinds.join('/')}`);
    });
    const tag = res.some((r) => r[0] === 'FAIL') ? 'FAIL' : res.some((r) => r[0] === 'WARN') ? 'WARN' : 'OK';
    if (!detail) {
      say(`  ${id.padEnd(30)} cd ${bu.cd.toFixed(2)} (${bu.best.name}, ${bu.best.who})  budget ${r0(Bm)}  4x ${r0(B4)} | lead ${lead}/${win} (min ${r0(leadMin)})  total ${total} (min ${r0(totalMin)})  ${tag}`);
    } else {
      const fams = bu.S.basics.map((b) => `${b.name} ${b.cd}${b.kind === 'melee' ? '' : ` ${b.kind}`}`);
      say(`    basics (${bu.S.basics.length}): ${fams.join(' | ')}`);
      say(`    shortest basic cd ${bu.cd} s = ${bu.best.name} (${bu.best.who})`);
      say(`    budget 0.9 x ${bu.cd} x 1000 - 30 = ${r0(Bm)} ms game clock (1x real ${r0(Bm / 1.3)} ms); view budget 3x ${r0(B3)}, 4x ${r0(B4)} (x min(2,s)/s)`);
      say(`    attack  ${frames.map((f, i) => `${i === cut ? '| ' : ''}${i === c ? '[' : ''}${f.name} ${f.ms}${f.elastic ? 'e' : ''}${f.droppable ? 'd' : ''}${i === c ? ']' : ''}`).join(' · ')}`);
      say('            (e elastic to 40 %, d droppable, [ ] contact, | cut)');
      say(`    lead ${lead} (min ${r0(leadMin)}) / window ${win}    total ${total} (min ${r0(totalMin)}) / budget ${r0(Bm)}    lead+protected ${lead + prot} (min ${r0(leadMin + protMin)})`);
      say(`    >=3x (no anticipation): protected contact..cut ${prot} (min ${r0(protMin)}) vs 4x ${r0(B4)}; post-contact ${post} (min ${r0(postMin)}) is capped at ${r0(B4)} (4x) / ${r0(B3)} (3x)`);
      bu.S.specials.forEach((sp) => {
        const f = sp.sk;
        const ov = ch && ch.engine && ch.engine.specials && ch.engine.specials[sp.name];
        const how = ov && ov.mode ? specialModeText(sp.name, ov, frames)
          : f.tgt === 'self' ? `rally: hold '${frames[A.hold].name}' 450 ms` : (f.hits > 1 && !f.shot) ? `multi-target melee: one contact frame, victims +${RU.multi_target_stagger_ms} ms each`
          : (f.hits > 1 && f.shot) ? 'multi-shot: one release + fan VFX' : f.tgt === 'hurt' ? 'heal cast, faces the target (view-side)' : 'same sequence';
        say(`    special ${sp.name} (${sp.who}, cd ${f.cd}${f.hits > 1 ? `, hits ${f.hits}` : ''}${f.dash ? ', dash' : ''}${f.stun ? `, stun ${f.stun}` : ''}): ${how}`);
      });
      res.forEach(([k, s]) => (k === 'FAIL' ? fail(s, `${id}|${s}`) : warn(s, `${id}|${s}`)));
      if (!res.length) say('    budget / window: OK');
      return;
    }
    res.forEach(([k, s]) => (k === 'FAIL' ? fail(`${id}: ${s}`, `${id}|${s}`) : warn(`${id}: ${s}`, `${id}|${s}`)));
  }

  say('motion check (node tools/art/requests.js --motion) - ms are game-clock ms; 1x real = ms / 1.3');
  say(`budget = 0.9 x shortest basic cd x 1000 - 30; elastic frames shrink to ${EL * 100} %; prediction window cap ${RU.prediction_window_cap_ms} ms`);
  say('');

  // 1) 계통마다: 가장 짧은 재사용을 쓰는 시트를 자세히, 나머지는 한 줄
  const inArch = {};
  say('== 1. archetypes (shortest-cd user in detail, then every user)');
  Object.entries(BIBLE.archetypes).forEach(([arch, AR]) => {
    if (!AR.attack) return;
    const users = AR.users.map((id) => ({ id, bu: budgetOf(id) }));
    users.forEach((u) => { (inArch[u.id] = inArch[u.id] || []).push(arch); });
    const known = users.filter((u) => u.bu);
    users.filter((u) => !u.bu).forEach((u) => fail(`${arch}: user ${u.id} has no skill data`));
    if (!known.length) return;
    const sh = known.reduce((a, b) => (b.bu.cd < a.bu.cd ? b : a));
    say('');
    say(`-- ${arch} (${AR.label}); window ${AR.window_ms} ms; shortest-cd user ${sh.id}`);
    checkAttack(sh.id, arch, CHARS[sh.id] && CHARS[sh.id].arch === arch ? CHARS[sh.id] : null, true);
    known.forEach((u) => checkAttack(u.id, arch, CHARS[u.id] && CHARS[u.id].arch === arch ? CHARS[u.id] : null, false));
  });
  Object.entries(inArch).forEach(([id, a]) => { if (a.length > 1) warn(`${id} is in ${a.length} archetypes (${a.join(', ')})`); });
  // 정지 전신 도트(대기 자세만 — standee.json, 지역 보스 등)는 동작 계통에 들지 않는다
  const reg = Object.keys(manifest).filter((k) => manifest[k] && manifest[k].sheet && /^sheet\/(class|captain|hero|monster)\//.test(k) && !k.endsWith('_mounted')
    && Object.keys(manifest[k].sheet.anims || {}).some((a) => a !== 'idle'));
  const unmapped = reg.filter((k) => !inArch[k]);
  say('');
  if (unmapped.length) unmapped.forEach((k) => warn(`registered ${k} is in no archetype`));
  else say(`  registered sheets: ${reg.length}, all in an archetype`);

  // 2) 피격 (무게별)
  say('');
  say(`== 2. hit sequences by weight (retrigger: no restart within ${BIBLE.hit.retrigger_ms} ms)`);
  Object.entries(BIBLE.hit.weights).forEach(([w, H]) => {
    const tot = sumMs(H.frames, 0, H.frames.length), mn = sumMs(H.frames, 0, H.frames.length, true);
    say(`  ${w.padEnd(6)} ${H.frames.map((f) => `${f.name} ${f.ms}${f.elastic ? 'e' : ''}${f.droppable ? 'd' : ''}`).join(' · ')} = ${tot} (min ${r0(mn)})`);
    if (H.contact !== 0) fail(`hit ${w}: contact must be frame 0`);
    if (H.frames.length > 4) fail(`hit ${w}: ${H.frames.length} frames (max 4)`);
    const lean = H.frames.map((f) => f.joints && f.joints.lean).filter((v) => v != null);
    lean.forEach((v) => { if (Math.abs(v) * 180 / Math.PI > H.checks.lean_max_deg + 1e-9) fail(`hit ${w}: lean ${v} rad > ${H.checks.lean_max_deg} deg`); });
    H.frames.forEach((f) => { if (f.joints && (f.joints.faN || f.joints.faF || f.joints.kneeF)) fail(`hit ${w} ${f.name}: foot angle / knee-lift value set (feet stay flat)`); });
    const gp = H.checks.head_dx_game_px, sp = H.checks.head_dx_src_px;
    if (!gp || gp[0] !== Math.round(sp[0] * 0.1654) || gp[1] !== Math.round(sp[1] * 0.1654)) fail(`hit ${w}: head_dx_game_px ${JSON.stringify(gp)} != head_dx_src_px x 0.1654 rounded`);
    else say(`         head displacement ${sp[0]}-${sp[1]} src px = ${gp[0]}-${gp[1]} game px (pilot done-when 3)`);
    const hip0 = BIBLE.hit.idle_reference.hip[1];
    H.frames.slice(0, 2).forEach((f) => {
      if (!f.joints || !f.joints.hip) return;
      const drop = (hip0 - f.joints.hip[1]) * 110;
      const [lo, hi] = H.checks.hip_drop_src_px;
      if (drop < lo - 1e-9 || drop > hi + 1e-9) fail(`hit ${w} ${f.name}: hip drop ${drop.toFixed(1)} src px outside ${lo}-${hi}`);
    });
  });

  // 2b) 피격 무게는 한 곳 (motion_chars.json hit.sheets). 요청서 생성기(handoff.py CHARS, captains_batch2.json)의 사본이
  //     다르거나 빠져 있으면 FAIL. handoff.py 는 python 으로 읽는다 (금지어·봉인 패턴도 같이 받아 아래에서 비교).
  say('');
  say('== 2b. hit weight per sheet (motion_chars.json hit.sheets = the one source; generators must agree)');
  const py = (() => {
    const code = ['import json, handoff as h',
      'print(json.dumps({"w": {cid: C.get("hit_weight", "mid") for cid, C in h.CHARS.items()},',
      '                  "banned": h.BANNED_POSE_RE.pattern, "seal": h.SEAL_RE.pattern}))'].join('\n');
    const r = require('child_process').spawnSync('python3', ['-c', code], { cwd: path.join(ROOT, 'tools/art'), encoding: 'utf8' });
    if (r.status !== 0) { fail(`cannot read tools/art/handoff.py (python3): ${(r.stderr || String(r.error)).trim().split('\n').pop()}`); return null; }
    return JSON.parse(r.stdout);
  })();
  Object.entries(HITW).forEach(([id, w]) => {
    if (!BIBLE.hit.weights[w]) fail(`hit.sheets ${id}: unknown weight '${w}'`);
    if (!inArch[id]) warn(`hit.sheets ${id} is in no archetype`);
  });
  Object.entries(CHARS).forEach(([id, ch]) => { if (ch.hit != null) fail(`chars.${id}.hit is set - the weight lives only in hit.sheets`); });
  let p3 = {};
  try { JSON.parse(fs.readFileSync(path.join(ROOT, 'art/requests/phase3.json'), 'utf8')).items.forEach((it) => { p3[it.file] = it.id; }); } catch (e) { fail('art/requests/phase3.json unreadable (run node tools/art/requests.js)'); }
  const gen = [];          // [sheet id, weight, source]
  if (py) Object.entries(py.w).forEach(([cid, w]) => gen.push([p3[`sheet_${cid}.png`] || `?${cid}`, w, `handoff.py CHARS.${cid}`]));
  JSON.parse(fs.readFileSync(path.join(SPEC, 'captains_batch2.json'), 'utf8')).forEach((S) => gen.push([p3[`sheet_captain_${S.key}.png`] || `?captain_${S.key}`, S.hit_weight || 'mid', `captains_batch2.json ${S.key}`]));
  let agree = 0;
  gen.forEach(([id, w, src]) => {
    if (id.startsWith('?')) fail(`${src}: no phase3.json item for ${id.slice(1)}`);
    else if (!HITW[id]) fail(`${src} gives ${id} hit '${w}' but motion_chars.json hit.sheets has no entry`);
    else if (HITW[id] !== w) fail(`${src} gives ${id} hit '${w}', motion_chars.json hit.sheets says '${HITW[id]}'`);
    else agree++;
  });
  say(`  generators: ${gen.length} sheets (handoff.py ${py ? Object.keys(py.w).length : '?'}, captains_batch2.json ${gen.length - (py ? Object.keys(py.w).length : 0)}), ${agree} agree with hit.sheets`);
  Object.keys(BIBLE.hit.weights).forEach((w) => {
    const ids = Object.keys(HITW).filter((id) => HITW[id] === w);
    say(`  ${w.padEnd(6)} ${String(ids.length).padStart(2)}: ${ids.map((id) => id.replace(/^sheet\//, '')).join(', ')}`);
  });
  const offDefault = Object.keys(HITW).filter((id) => inArch[id] && inArch[id].every((a) => BIBLE.archetypes[a].hit_default !== HITW[id]));
  say(`  differ from their archetype's hit_default (fine, the table wins): ${offDefault.map((id) => `${id.replace(/^sheet\//, '')} ${HITW[id]}`).join(', ') || 'none'}`);
  say('  sheets not in hit.sheets use their archetype hit_default');

  // 3) 캐릭터 (motion_chars.json)
  // 금지어·소품 봉인 문장: handoff.py 의 BANNED_POSE_RE / SEAL_RE 와 같은 패턴 (+ 한국어), 대소문자 무시
  // 설계표의 패턴 = handoff.py 패턴 + '|' + 한국어 낱말들 (영어 부분이 다르면 FAIL: 두 곳이 갈라지지 않게)
  if (py) [['banned_pose_re', py.banned, 'BANNED_POSE_RE'], ['prop_seal_re', py.seal, 'SEAL_RE']].forEach(([k, pat, nm]) => {
    const v = RU[k], rest = v.startsWith(pat) ? v.slice(pat.length) : null;
    if (rest == null || (rest && (!rest.startsWith('|') || rest.slice(1).split('|').some((a) => /[a-z]/i.test(a)))))
      fail(`motion_bible.json rules.${k} is not handoff.py ${nm} + Korean phrases`);
  });
  const bannedRe = new RegExp(RU.banned_pose_re, 'ig'), sealRe = new RegExp(RU.prop_seal_re, 'ig');
  const hits = (re, t) => [...new Set(((t || '').match(re) || []).map((x) => x.toLowerCase()))];
  const poseLint = (where, f) => hits(bannedRe, f.pose).forEach((w) => fail(`${where} pose '${f.name}' uses banned wording '${w}'`));
  Object.values(BIBLE.archetypes).forEach((AR) => (AR.attack ? AR.attack.frames : []).forEach((f) => poseLint('bible', f)));
  Object.values(BIBLE.hit.weights).forEach((H) => H.frames.forEach((f) => poseLint('bible hit', f)));
  ['idle', 'run'].forEach((m) => Object.values(BIBLE[m]).forEach((S) => (S.frames || []).forEach((f) => poseLint(`bible ${m}`, f))));
  say('');
  say('== 3. characters (tools/art/specs/motion_chars.json)');
  const core = (s) => s.replace(/\(.*?\)/g, '').trim();
  Object.entries(CHARS).forEach(([id, ch]) => {
    say('');
    const hw = hitOf(id, ch.arch);
    say(`-- ${id} [${ch.status}] ${ch.name || ''}: arch ${ch.arch}, hit ${hw}${HITW[id] ? '' : ' (archetype default)'}${ch.run ? `, run ${ch.run}` : ''}`);
    const AR = BIBLE.archetypes[ch.arch];
    if (!AR) { fail(`unknown arch ${ch.arch}`); return; }
    if (!AR.users.includes(id)) warn(`${id} is not listed in archetype ${ch.arch}.users`);
    if (!BIBLE.hit.weights[hw]) fail(`unknown hit weight ${hw}`);
    if (ch.status !== 'decided-signature' && !(BIBLE.run.humanoid.runStride_game_px_est[ch.run])) fail(`unknown run class ${ch.run}`);
    checkAttack(id, ch.arch, ch, true);
    const H = BIBLE.hit.weights[hw];
    if (H) say(`    hit (${hw}): ${H.frames.map((f) => `${f.name} ${f.ms}`).join(' · ')}`);
    // 시그니처
    const sg = ch.signature || {};
    const need = ['portrait_weapons', 'in_hand', 'explain', 'basic', 'special', 'idle', 'hit_face'];
    const miss = need.filter((k) => sg[k] == null);
    if (miss.length) fail(`signature missing ${miss.join(', ')}`);
    const text = [sg.basic, sg.special, sg.idle, sg.hit_face, ...(sg.in_hand || [])].join(' ');
    const all = `${text} ${sg.explain || ''}`;
    (sg.portrait_weapons || []).forEach((pw) => {
      const k = core(pw);
      const held = (sg.in_hand || []).some((h) => h.includes(k) || k.includes(core(h)));
      if (!held && !(sg.explain && sg.explain.includes(k))) fail(`portrait weapon '${pw}' is neither in in_hand nor explained`);
    });
    hits(bannedRe, all).forEach((w) => fail(`signature uses banned wording '${w}'`));
    const sealed = hits(sealRe, all);
    if (sealed.length && !sg.explain) fail(`prop sealed ('${sealed.join("', '")}') without explain`);
    const sk = skillsOf(id);
    if (sk) {
      const names = [...sk.basics.map((b) => b.name), ...sk.specials.map((b) => b.name)];
      const pool = `${(sg.in_hand || []).join(' ')} ${sg.explain || ''}`;
      [...new Set(names)].forEach((nm) => Object.entries(RU.skill_word_items).forEach(([w, items]) => {
        if (nm.includes(w) && !items.some((it) => pool.includes(it))) warn(`skill '${nm}' names '${w}' but in_hand / explain has none of ${items.join('/')}`);
      }));
    }
    // 특기 흐름: 맞는 순간 프레임은 하나, 엇갈림은 한 값
    const frames = AR.attack.frames.map((f) => f.name);
    Object.entries((ch.engine && ch.engine.specials) || {}).forEach(([nm, sp]) => {
      if (sp.seq) {
        const unk = sp.seq.filter((s) => !frames.includes(s));
        if (unk.length) fail(`special ${nm}: unknown frames ${unk.join(', ')}`);
        const nc = sp.seq.filter((s) => s === frames[AR.attack.contact]).length;
        if (nc !== 1) fail(`special ${nm}: ${nc} contact frames in seq (one sim tick = one contact frame)`);
        else say(`    special ${nm}: seq ${sp.seq.join(' > ')} - one contact frame`);
      }
      if (sp.stagger_ms != null && sp.stagger_ms !== RU.multi_target_stagger_ms) fail(`special ${nm}: stagger ${sp.stagger_ms} != shared ${RU.multi_target_stagger_ms} ms`);
    });
    if (ch.engine && ch.engine.dx) {
      if (ch.engine.dx.attack && ch.engine.dx.attack.length !== AR.attack.frames.length) fail(`engine.dx.attack has ${ch.engine.dx.attack.length} values for ${AR.attack.frames.length} frames`);
      if (ch.engine.dx.hit && H && ch.engine.dx.hit.length !== H.frames.length) fail(`engine.dx.hit has ${ch.engine.dx.hit.length} values for ${H.frames.length} frames`);
    }
    if (ch.status !== 'decided-signature') {
      const mq = ch.mannequin;
      const cname = frames[AR.attack.contact], hname = frames[AR.attack.hold];
      if (!mq || !mq.overrides) fail('no mannequin overrides');
      else {
        [hname, cname].forEach((fn) => { if (!mq.overrides[fn]) fail(`mannequin override for '${fn}' missing`); });
        say(`    mannequin ${mq.set}: overrides ${Object.keys(mq.overrides).join(', ')}; pivot ${mq.pivot_foot}`);
      }
    }
  });
  // 같은 계통의 기본기 문장이 거의 같으면 (그롬·오스윈 README 처럼) WARN
  const ids = Object.keys(CHARS);
  const toks = (s) => new Set((s || '').split(/[\s,.=()]+/).filter(Boolean));
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
    const a = CHARS[ids[i]], b = CHARS[ids[j]];
    if (a.arch !== b.arch) continue;
    const A = toks(a.signature && a.signature.basic), Bt = toks(b.signature && b.signature.basic);
    const inter = [...A].filter((t) => Bt.has(t)).length, uni = new Set([...A, ...Bt]).size || 1;
    if (inter / uni > 0.8) warn(`${ids[i]} and ${ids[j]}: basic wording ${Math.round(inter / uni * 100)} % the same`);
  }

  // 4) 마네킹 닮음 (C4): 같은 계통(archetype)의 두 캐릭터는 버팀(hold)·맞는 순간(contact) 프레임이 달라야 한다.
  // 납품은 art/inbox/guides/<set>/<set>.aseprite 하나 (set = atk__<시트 png 이름에서 sheet_ 뺀 것>). 프레임 PNG 는 클라우드가 뽑는다:
  // receive.py 의 frames/ (f<NN>_<name>.png + pose_measured.json) 를 --frames 로 주거나, 여기서 헤드리스 Aseprite 로 .aseprite 를 뽑는다.
  // 비교: 각자 시트의 게임 배율로 줄인 실루엣을 그림 상자의 아래 가운데로 맞추고 ±4 게임 px 안에서 가장 겹치는 IoU (aligned, game size). > 0.8 = FAIL.
  say('');
  say(`== 4. mannequin similarity (same archetype; hold + contact frames, silhouette IoU aligned (bottom-centre, +-4 game px), game size; FAIL at IoU > ${RU.guide_similarity_iou_fail} or identical overrides)`);
  const GDIR = path.join(ROOT, 'art/inbox/guides');
  const P3 = (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'art/requests/phase3.json'), 'utf8')).items || []; } catch (e) { return []; } })();
  const stemOf = (id) => {
    const f = manifest[id] && manifest[id].file ? path.basename(manifest[id].file, '.png') : null;
    if (f && f.startsWith('sheet_')) return f.slice(6);
    const m = /^sheet\/([^/]+)\/(.+)$/.exec(id);
    return m ? `${m[1]}_${m[2]}` : null;
  };
  const scaleOf = (id) => { const it = P3.find((x) => x.file === `sheet_${stemOf(id)}.png`); return (it && it.scale) || 0.1654; };
  // 주어진 프레임 출처: --frames DIR (pose_measured.json 의 set) 또는 --frames <set>.aseprite
  const given = {};
  argv.forEach((v, i) => {
    if (v !== '--frames' || !argv[i + 1]) return;
    const src = path.resolve(argv[i + 1]);
    if (/\.aseprite$/i.test(src)) given[path.basename(src).replace(/\.aseprite$/i, '')] = src;
    else {
      let set = path.basename(src);
      try { set = JSON.parse(fs.readFileSync(path.join(src, 'pose_measured.json'), 'utf8')).set || set; } catch (e) { /* 폴더 이름 */ }
      given[set] = src;
    }
  });
  const tmpRoot = fs.mkdtempSync(path.join(require('os').tmpdir(), 'motion-frames-'));
  const asepriteExe = process.env.ASEPRITE_PATH || (fs.existsSync(path.join(ROOT, 'tools/art/ase_headless.sh')) ? path.join(ROOT, 'tools/art/ase_headless.sh') : 'aseprite');
  const frameCache = {};
  // receive.py 가 받은 납품마다 뽑아 둔 frames/ 사본: $ART_RECEIVED_DIR, 없으면 <git common dir>/art-received/<set>/ (receive.py received_root).
  // 받았지만 아직 이 브랜치에 들이지 않은 납품도 --frames 없이 여기서 잰다 (닮음 검사를 조용히 건너뛰지 않게).
  const gitOut = (args) => {
    const r = require('child_process').spawnSync('git', ['-C', ROOT, ...args], { stdio: ['ignore', 'pipe', 'ignore'] });
    return r.status === 0 ? String(r.stdout).trim() : null;
  };
  const RECV = (() => {
    if (process.env.ART_RECEIVED_DIR) return path.resolve(process.env.ART_RECEIVED_DIR);
    const g = gitOut(['rev-parse', '--git-common-dir']);
    return g ? path.join(path.resolve(ROOT, g), 'art-received') : null;
  })();
  const inboxRev = (set) => gitOut(['log', '-1', '--format=%h', 'origin/art-inbox', '--', `art/inbox/guides/${set}/${set}.aseprite`]) || null;
  // set -> received frames { dir, rev, stale } | null
  function receivedOf(set) {
    if (!RECV) return null;
    const dir = path.join(RECV, set);
    let pm;
    try { pm = JSON.parse(fs.readFileSync(path.join(dir, 'pose_measured.json'), 'utf8')); } catch (e) { return null; }
    if (pm.set && pm.set !== set) return null;
    const now = inboxRev(set), rev = pm.art_inbox || null;
    return { dir, rev, now, stale: !!(now && rev && !now.startsWith(rev) && !rev.startsWith(now)) };
  }
  // the branch's .aseprite against the frames receive.py kept: when the received art-inbox revision holds a different .aseprite blob,
  // -> { newer: the received revision is the newer one on art-inbox, branchRev: the art-inbox revision of the branch blob or null }
  const inboxPath = (set) => `art/inbox/guides/${set}/${set}.aseprite`;
  function branchVsReceived(set, file, rv) {
    if (!rv || !rv.rev) return null;
    const mine = gitOut(['hash-object', file]), theirs = gitOut(['rev-parse', `${rv.rev}:${inboxPath(set)}`]);
    if (!mine || !theirs || mine === theirs) return null;
    const revs = (gitOut(['log', '--format=%h', 'origin/art-inbox', '--', inboxPath(set)]) || '').split('\n').filter(Boolean);
    const iR = revs.findIndex((r) => r.startsWith(rv.rev) || rv.rev.startsWith(r));
    const iB = revs.findIndex((r) => gitOut(['rev-parse', `${r}:${inboxPath(set)}`]) === mine);
    return { newer: iR >= 0 && (iB < 0 || iR < iB), branchRev: iB >= 0 ? revs[iB] : null };
  }
  // set -> { files: [frame k -> png path], from: 출처, pick?: 어느 쪽을 쟀나 } | { error } | null (납품 없음)
  function framesOf(set) {
    if (set in frameCache) return frameCache[set];
    let src = given[set] || null, rcv = null, pick = null;
    const branchFile = path.join(GDIR, set, `${set}.aseprite`);
    if (!src && fs.existsSync(branchFile)) {
      src = branchFile;
      const rv = receivedOf(set), d = branchVsReceived(set, branchFile, rv);
      if (d && d.newer) {
        rcv = rv; src = rv.dir;
        pick = `the frames receive.py kept (${rv.dir}) are of art-inbox ${rv.rev}, NEWER than this branch's ${inboxPath(set)} (` +
          (d.branchRev ? `art-inbox ${d.branchRev}` : 'a blob that is on no art-inbox revision') + `) - measured the RECEIVED frames (art-inbox ${rv.rev}); ` +
          `check the delivery out once judged (git checkout origin/art-inbox -- ${inboxPath(set)})`;
      } else if (d) {
        pick = `the frames receive.py kept (${rv.dir}) are of art-inbox ${rv.rev}, this branch's ${inboxPath(set)} is ` +
          (d.branchRev ? `art-inbox ${d.branchRev} (newer)` : 'a blob that is on no art-inbox revision') + ` - measured the BRANCH .aseprite; ` +
          `run python3 tools/art/receive.py guides/${set}/${set} again to refresh the received frames`;
      }
    }
    if (!src && (rcv = receivedOf(set))) src = rcv.dir;
    if (!src) return (frameCache[set] = null);
    const done = (o) => (frameCache[set] = pick ? { ...o, pick } : o);
    let dir = src, from = path.relative(ROOT, src).startsWith('..') ? src : path.relative(ROOT, src);
    if (/\.aseprite$/i.test(src)) {
      dir = path.join(tmpRoot, set);
      fs.mkdirSync(dir, { recursive: true });
      const env = { ...process.env };
      delete env.DISPLAY; delete env.WAYLAND_DISPLAY;
      const r = require('child_process').spawnSync(asepriteExe, ['--batch', src, '--save-as', path.join(dir, 'f{frame}.png')], { env, stdio: ['ignore', 'pipe', 'pipe'], timeout: 300000 });
      if (r.error || r.status) {
        const rv = given[set] ? null : receivedOf(set);
        if (!rv) return done({ error: `cannot export ${from} with ${asepriteExe}: ${r.error ? r.error.message : String(r.stderr || r.stdout).trim().slice(-200)}`, from });
        rcv = rv; dir = rv.dir; from = rv.dir;   // 이 브랜치의 .aseprite 를 못 뽑으면 receive.py 가 뽑아 둔 프레임으로
      } else {
      const files = fs.readdirSync(dir).map((f) => /^f(\d+)\.png$/.exec(f)).filter(Boolean).sort((a, b) => +a[1] - +b[1]).map((m) => path.join(dir, m[0]));
      if (!files.length && fs.existsSync(path.join(dir, 'f.png'))) files.push(path.join(dir, 'f.png'));
      return done({ files, from: `${from} (exported here, visible layers)` });
      }
    }
    const byK = [];
    fs.readdirSync(dir).forEach((f) => { const m = /^f(\d\d)(?:_.*)?\.png$/.exec(f); if (m) byK[+m[1]] = path.join(dir, f); });
    if (!byK.length) return done({ error: `${from}: no f<NN>_<name>.png frames`, from });
    const note = rcv ? ` (frames received by receive.py from art-inbox ${rcv.rev || '?'}${fs.existsSync(path.join(GDIR, set, `${set}.aseprite`)) ? '' : ', not checked out on this branch yet'})` : ' (frames exported by the cloud)';
    return done({ files: byK, from: `${from}${note}`, rcv });
  }
  say(`  deliveries (art/inbox/guides/<set>/<set>.aseprite; the cloud exports the frames - --frames DIR, else the .aseprite on this branch exported here, else the frames receive.py kept in ${RECV ? path.relative(ROOT, RECV).startsWith('..') ? RECV : path.relative(ROOT, RECV) : '(no git dir: none)'}/<set>/):`);
  Object.entries(CHARS).forEach(([id, ch]) => {
    if (!ch.mannequin || !BIBLE.archetypes[ch.arch] || !BIBLE.archetypes[ch.arch].attack) return;
    const want = stemOf(id) && `atk__${stemOf(id)}`, set = ch.mannequin.set;
    if (!set) { fail(`${id}: mannequin.set missing (want ${want})`); return; }
    if (want && set !== want) fail(`${id}: mannequin.set '${set}' is not '${want}' (<motion>__<sheet png stem without sheet_>; the PC delivers art/inbox/guides/${want}/${want}.aseprite)`);
    const n = BIBLE.archetypes[ch.arch].attack.frames.length, F = framesOf(set);
    if (!F) {
      // not received here: is it on art-inbox all the same? then it is delivered and unmeasured, not "not delivered yet"
      const rev = inboxRev(set);
      if (rev) warn(`${set}: delivered on art-inbox ${rev} but not received here - hold / contact IoU NOT measured; run python3 tools/art/receive.py guides/${set}/${set} (or --frames DIR)`);
      else say(`    ${set}: not delivered yet`);
    } else if (F.rcv && F.rcv.stale) warn(`${set}: the received frames are of art-inbox ${F.rcv.rev}, art-inbox now has ${F.rcv.now} - run python3 tools/art/receive.py guides/${set}/${set} again (measured below on the OLD frames)`);
    if (F && F.pick) warn(`${set}: ${F.pick}`);
    if (!F) { /* above */ } else if (F.error) fail(`${set}: ${F.error} - delivered but hold / contact IoU cannot be measured (headless Aseprite: tools/art/ase_headless.sh / ASEPRITE_PATH, or --frames <receive.py frames/>)`);
    else if (F.files.filter(Boolean).length !== n) warn(`${set}: ${F.files.filter(Boolean).length} frames in ${F.from}, the ${ch.arch} attack has ${n} - frames matched by index`);
    else say(`    ${set}: ${n} frames from ${F.from}`);
  });
  const byArch = {};
  Object.entries(CHARS).forEach(([id, ch]) => { if (ch.mannequin && ch.status !== 'decided-signature') (byArch[ch.arch] = byArch[ch.arch] || []).push(id); });
  let pairs = 0;
  Object.entries(byArch).forEach(([arch, lst]) => {
    for (let i = 0; i < lst.length; i++) for (let j = i + 1; j < lst.length; j++) {
      pairs++;
      const a = CHARS[lst[i]], b = CHARS[lst[j]], AR = BIBLE.archetypes[arch];
      const fr = AR.attack.frames;
      say(`  ${arch}: ${a.mannequin.set} vs ${b.mannequin.set}`);
      [AR.attack.hold, AR.attack.contact].forEach((k) => {
        const fn = fr[k].name, oa = (a.mannequin.overrides || {})[fn], ob = (b.mannequin.overrides || {})[fn];
        if (!oa || !ob || JSON.stringify(oa) === JSON.stringify(ob)) fail(`${fn}: overrides missing or identical - the guides would be one template`);
        else {
          const diff = Object.keys({ ...oa, ...ob }).filter((key) => key !== 'note' && JSON.stringify(oa[key]) !== JSON.stringify(ob[key]));
          say(`    ${fn}: overrides differ in ${diff.join(', ') || 'note only'}`);
          if (!diff.length) fail(`${fn}: overrides differ only in the note`);
        }
        const FA = framesOf(a.mannequin.set), FB = framesOf(b.mannequin.set);
        const pa = FA && FA.files && FA.files[k], pb = FB && FB.files && FB.files[k];
        const sa = scaleOf(lst[i]), sb = scaleOf(lst[j]);
        if (pa && pb) {
          const r = motionIouAligned(pa, sa, pb, sb);
          const tag = `IoU ${r.iou === undefined ? '?' : r.iou.toFixed(3)} (aligned: bottom-centre + best of +-4 game px${r.shift ? ` (${r.shift.join(',')})` : ''}, game size x${sa} / x${sb}; f${String(k).padStart(2, '0')} ${fn})`;
          if (r.error) fail(`${fn}: ${r.error}`);
          else if (r.iou > RU.guide_similarity_iou_fail) fail(`${fn}: ${tag} > ${RU.guide_similarity_iou_fail} - the same template; every character moves in their own way`);
          else say(`    ${fn}: ${tag} <= ${RU.guide_similarity_iou_fail} - OK`);
        } else {
          const miss = [[a.mannequin.set, FA], [b.mannequin.set, FB]].filter(([, F]) => !F || F.error || !F.files[k]).map(([nm]) => nm);
          say(`    ${fn}: IoU (aligned, game size) pending - no frame ${k} of ${miss.join(', ')} (art/inbox/guides/<set>/<set>.aseprite, or --frames)`);
        }
      });
    }
  });
  try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch (e) { /* 임시 폴더 */ }
  if (!pairs) say('  no two characters share an archetype');

  say('');
  say(`motion check: ${nFail} FAIL, ${nWarn} WARN`);
  console.log(out.join('\n'));
  return nFail ? 1 : 0;
}

// 두 마네킹 프레임의 실루엣 IoU (aligned, game size): 각자 그림 상자로 잘라 상자의 아래 가운데를 맞춘 뒤 게임 배율로 줄이고,
// 그 자리에서 x, y 로 ±search 게임 px (기본 4 = 원본 약 24px, add_gait 의 마네킹 막기와 같은 폭) 안의 가장 많이 겹치는 자리를 센다
// (칼끝·방패가 길어져 상자 가운데가 밀려도 몸끼리 맞춘다). 같은 배율이면 원본에서 맞춘 뒤 한 격자로 줄인다 (옮겨 놓은 같은 틀이
// 격자 위상 때문에 덜 겹쳐 보이지 않게). 배율이 다르면 각자 줄인 뒤 맞춘다. 발 자리·엉덩이 x 가 달라도 모양만 비교한다.
function motionIouAligned(fa, sa, fb, sb, search = 4) {
  const A = motionMask(fa), Bm = motionMask(fb);
  if (A.error || Bm.error) return { error: A.error || Bm.error };
  const crop = (G) => {
    let x0 = G.w, y0 = G.h, x1 = -1, y1 = -1;
    for (let y = 0; y < G.h; y++) for (let x = 0; x < G.w; x++) if (G.m[y * G.w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return null;
    const w = x1 - x0 + 1, h = y1 - y0 + 1, m = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) m[y * w + x] = G.m[(y + y0) * G.w + x + x0];
    return { w, h, m };
  };
  // 두 잘린 그림을 아래 가운데를 맞춰 같은 판(W x H)에 놓는다
  const pair = (P, Q) => {
    const W = Math.max(P.w, Q.w), H = Math.max(P.h, Q.h);
    const put = (G) => {
      const o = Math.floor((W - G.w) / 2), m = new Uint8Array(W * H);
      for (let y = 0; y < G.h; y++) for (let x = 0; x < G.w; x++) m[(y + H - G.h) * W + x + o] = G.m[y * G.w + x];
      return { w: W, h: H, m };
    };
    return [put(P), put(Q)];
  };
  let ga, gb;
  if (sa === sb) {
    const ca = crop(A), cb = crop(Bm);
    if (!ca || !cb) return { error: `empty frame (${!ca ? fa : fb})` };
    [ga, gb] = pair(ca, cb).map((G) => motionShrink(G, sa));
  } else {
    const ca = crop(motionShrink(A, sa)), cb = crop(motionShrink(Bm, sb));
    if (!ca || !cb) return { error: `empty frame (${!ca ? fa : fb})` };
    [ga, gb] = pair(ca, cb);
  }
  const W = ga.w, H = ga.h;
  let na = 0, nb = 0;
  for (let k = 0; k < ga.m.length; k++) { na += ga.m[k]; nb += gb.m[k]; }
  let best = -1, at = [0, 0];
  for (let dy = -search; dy <= search; dy++) for (let dx = -search; dx <= search; dx++) {
    let i = 0;
    for (let y = Math.max(0, dy); y < Math.min(H, H + dy); y++) {
      const ra = y * W, rb = (y - dy) * W;
      for (let x = Math.max(0, dx); x < Math.min(W, W + dx); x++) if (ga.m[ra + x] && gb.m[rb + x - dx]) i++;
    }
    const v = (na + nb - i) ? i / (na + nb - i) : 1;
    if (v > best || (v === best && Math.abs(dx) + Math.abs(dy) < Math.abs(at[0]) + Math.abs(at[1]))) { best = v; at = [dx, dy]; }
  }
  return { iou: best, shift: at, w: W, h: H };
}

// 두 PNG 의 실루엣 IoU (게임 크기로 줄여서): 투명·#FF00FF·왼쪽 위 모서리 색(가이드의 바탕)은 바탕으로 본다.
function motionIou(fa, fb, scale) {
  const A = motionMask(fa), Bm = motionMask(fb);
  if (A.error || Bm.error) return { error: A.error || Bm.error };
  if (A.w !== Bm.w || A.h !== Bm.h) return { error: `size differs (${A.w}x${A.h} vs ${Bm.w}x${Bm.h})` };
  const ga = motionShrink(A, scale), gb = motionShrink(Bm, scale);
  let i = 0, u = 0, na = 0, nb = 0;
  for (let k = 0; k < ga.m.length; k++) { const a = ga.m[k], b = gb.m[k]; na += a; nb += b; if (a && b) i++; if (a || b) u++; }
  return { iou: u ? i / u : 1, gw: ga.w, gh: ga.h, na, nb };
}
function motionShrink(M, s) {
  const w = Math.max(1, Math.round(M.w * s)), h = Math.max(1, Math.round(M.h * s));
  const m = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.floor(y / s), y1 = Math.min(M.h, Math.max(y0 + 1, Math.floor((y + 1) / s)));
    for (let x = 0; x < w; x++) {
      const x0 = Math.floor(x / s), x1 = Math.min(M.w, Math.max(x0 + 1, Math.floor((x + 1) / s)));
      let on = 0, n = 0;
      for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) { on += M.m[yy * M.w + xx]; n++; }
      m[y * w + x] = n && on * 2 >= n ? 1 : 0;
    }
  }
  return { w, h, m };
}
// 작은 PNG 읽기 (zlib 만): 색 형식 0/2/3/4/6, 비트 1·2·4·8·16, 인터레이스 없음
function motionMask(file) {
  const zlib = require('zlib');
  let buf;
  try { buf = fs.readFileSync(file); } catch (e) { return { error: `cannot read ${file}` }; }
  if (buf.readUInt32BE(0) !== 0x89504e47) return { error: `${file}: not a PNG` };
  let p = 8, w = 0, h = 0, bd = 0, ct = 0, il = 0, plte = null, trns = null;
  const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), type = buf.toString('ascii', p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); bd = d[8]; ct = d[9]; il = d[12]; }
    else if (type === 'PLTE') plte = d;
    else if (type === 'tRNS') trns = d;
    else if (type === 'IDAT') idat.push(d);
    else if (type === 'IEND') break;
    p += 12 + len;
  }
  const ch = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[ct];
  if (!ch || il) return { error: `${file}: unsupported PNG (colour type ${ct}, interlace ${il})` };
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const bpp = Math.max(1, (ch * bd) >> 3), stride = Math.ceil((w * ch * bd) / 8);
  const px = Buffer.alloc(stride * h);
  let prev = Buffer.alloc(stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], src = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)), row = px.subarray(y * stride, (y + 1) * stride);
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? row[i - bpp] : 0, b = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
      let v = src[i];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      row[i] = v & 255;
    }
    prev = row;
  }
  const sample = (y, i) => {   // i 번째 표본 (0..w*ch-1)
    if (bd === 8) return px[y * stride + i];
    if (bd === 16) return px[y * stride + i * 2];
    const bit = i * bd, byte = px[y * stride + (bit >> 3)], sh = 8 - bd - (bit & 7);
    return (byte >> sh) & ((1 << bd) - 1);
  };
  const rgba = (x, y) => {
    const s = (k) => sample(y, x * ch + k);
    if (ct === 3) { const i = s(0); return [plte[i * 3], plte[i * 3 + 1], plte[i * 3 + 2], trns && i < trns.length ? trns[i] : 255]; }
    const sc = bd < 8 ? 255 / ((1 << bd) - 1) : 1;
    if (ct === 0) { const g = s(0) * sc; return [g, g, g, 255]; }
    if (ct === 4) { const g = s(0); return [g, g, g, s(1)]; }
    if (ct === 2) return [s(0), s(1), s(2), 255];
    return [s(0), s(1), s(2), s(3)];
  };
  const bg = rgba(0, 0);
  const m = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [r, g, b, a] = rgba(x, y);
    const isBg = a < 128 || (r === 255 && g === 0 && b === 255) || (bg[3] >= 128 && r === bg[0] && g === bg[1] && b === bg[2]);
    m[y * w + x] = isBg ? 0 : 1;
  }
  return { w, h, m };
}
