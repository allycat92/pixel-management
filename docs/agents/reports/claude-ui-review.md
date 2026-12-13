# M7 — UI 리뉴얼 초안 총괄 검수 (agent/antigravity 4d57373)

**한 줄 판정: 고쳐서** — 읽기·흐름·정보 보존은 분명히 좋아졌고 오류도 0건입니다. 다만 그림 없을 때 알약에 「null」이 뜨는 버그와 시설 아이콘 화풍(스티커풍) 두 가지는 합치기 전에 꼭 고쳐야 합니다.

근거 파일 위치: /tmp/claude-0/-home-user-pixel-management/e0835d66-bd95-539c-bed6-4bd85f4f7ab9/scratchpad/m7/ 아래 info/, live/, readability/, code/, direction/, refute_fac/, refute_pill/ (렌즈별 스크립트·로그·스크린샷). 코드 줄 번호는 a5wt(4d57373) 기준입니다.

| 화면 | 바뀐 점 | 판정 | 까닭 (근거) |
|---|---|---|---|
| 전체 색·글꼴 | 흑요석·황동 팔레트, --muted #bbb0bf, .small/.exp 12px, tabular-nums | 받음 | 모든 글자색이 모든 바탕에서 4.5:1 이상입니다(muted 5.07~6.73 → 7.41~8.97). 11px 미만 셀렉터는 57→34개, 대비 4.5 미만은 10→8개로 줄었습니다. Galmuri11 normal/bold 모두 로드됩니다. (readability/a5_measure.json, base_measure.json, css/style.css:14-29) |
| 카드·탭·배지·버튼 | 이중 그림자는 최상위 틀에만, 활성 탭 금색, 배지 #a8323e | 받음 | 상자가 겹쳐 보이는 피로가 줄었습니다. 배지 대비 3.03 → 6.58, 활성 탭 7.16~10.05입니다. (css/style.css:188-196, 03_contracts 전후 비교) |
| 상단바 | position: sticky | 받음 | 스크롤해도 금화·명성·다음 날이 보입니다(DRAFT topbarY 0, BASE -366). 1280에서 높이 64px(BASE 62px). 모달·토스트 z 순서도 정상입니다. (live/run.js, css/style.css:87) 1024 폭 두 줄(109px), 폰 고정 210px는 참고(nit). |
| 길드 배너 2열 | 주점 512px + HUD 2x2 + 소식줄 | 받음 | 배너 높이 358→209px, 패널 시작 y 540→354입니다. 첫 화면 항목 수: 용병단 4→7, 의뢰 2→6, 모집소 3→11. (live/a5.log, base.log, heights.js) |
| 주점 캔버스 | #scene height:100% + object-fit: cover | 고침(should) | 510x205 칸에 320x120을 cover로 넣어 양옆이 잘리고, 「의뢰 수행 중: N명」의 '의'가 사라집니다(js/scene.js:263). 배율도 1.71배 비정수라 도트 폭이 1/2/3px로 섞입니다. (info/a5_scene_label_x3.png, live/a5_60_away_w1280.png, css/style.css:128,133) |
| 길드 HUD 4칸 | 직속 용병단 / 진행 의뢰 / 정산 예정 / 대륙 정세 | 고침(should) | (1) 전투 연출 중 실제 값이 먼저 보입니다. BASE는 shownTop으로 가리는데 HUD는 「부상 1명」, 「주간 지출 91→142금」이 결과 전에 바뀝니다(code/spoil_battle.png, js/ui.js:957-990 vs :553, 610-631, 1014-1016). (2) 큰 숫자가 알약·탭 배지·「정산까지 N일」과 겹칩니다(design). (3) 「정산 예정」 칸이 companies로 가는데 보고서는 시설이라고 적었습니다(js/ui.js:984-986). 값 자체는 맞고(주간 지출 198금 = 주급 198) 클릭 오류 0건입니다. |
| 소식줄 #ticker | 전체 폭 944px → HUD 아래 459px, 한 줄 말줄임 | 고침(should) | 같은 저장의 일지 47줄 중 잘리는 줄이 0줄 → 7줄로 늘었습니다. 첫날 소식부터 잘립니다(scrollWidth 563 > 459). title도 없습니다. (info/scene.js 출력, readability/try640.js, js/ui.js:953-955) |
| 상단바 출격 알약 #ready-pill | 출격 가능 n/m + 클릭 이동 | 고침(**must**) | 그림이 없으면 uiIcon(...,'','')가 null을 돌려주고, replaceChildren이 그것을 글자 "null"로 넣어 「null 출격 가능 1/1」이 보입니다(js/ui.js:963-966). 반박 검증에서도 같은 결과가 나왔습니다(refute_pill/t.js, full_block.png). 그 밖에(should): 늘 companies로 갑니다(js/ui.js:1190, index.html:28). 보고서의 「출격 가능 시 의뢰 탭」과 다르고, 의뢰 탭으로 가면 1클릭이 줄어듭니다. 14px 쌍검이 ✕처럼 읽힙니다(direction/pill_x5.png, nit). |
| 아이콘 공통 atlasIcon | 128px 아틀라스를 background-image로 표시 | 고침(should) | (1) manifest 항목만 보고 PNG 실패(404)는 확인하지 않아서, 금화·명성·시설·왕관 자리가 빈 칸으로 남고 폴백이 안 나옵니다(live/a5noart_10_tab6_facilities.png, js/ui.js:48-60). (2) URL에 ?v 해시가 없어 같은 PNG를 두 번 받고, A6에서 칸이 바뀌면 옛 그림을 새 좌표로 자를 수 있습니다. AGENTS.md 캐시 규칙과도 어긋납니다(js/ui.js:60, js/art.js:17,171, code/net.js). |
| 시설 탭 아이콘 | 같은 집 아이콘 7개 → facility_icons 7칸 | 고침(**must**) | 7종 구별은 이번 초안에서 가장 큰 개선입니다. 하지만 굵은 검은 외곽선 + 매끈한 벡터(스티커) 화풍이 회화풍 상징물과 맞지 않습니다(§3-4). 거의 검은 픽셀 비율이 초안 0.28~0.35, 기존 0.02~0.10이고, 반투명 가장자리는 초안 0.10~0.38, 기존 0.00입니다. 38px라 가장 두드러집니다. 반박 검증에서도 유지됐습니다. (readability/z_fac.png, refute_fac/compare.png, js/ui.js:89-91) |
| 장비 아이콘 | Sprites.itemIcon(base,tier) → item_icons | 고침(should) | 예전 도트는 금속색으로 등급을 보여 줬지만(js/sprites.js:404-418) 지금은 등급이 달라도 같은 그림입니다. tier-ic-N CSS는 0건입니다. 장비 창 목록(js/ui.js:507)은 이름 색만 남습니다. 32px에서 화풍 차이가 보이고, 칼(0)과 단검(3) 모양이 거의 같습니다. (info/a5_shop_c.png, readability/z_icons_at_ui_size.png) |
| 공통 UI·특성 아이콘 (13~18px) | 이모지·코드 도트 → ui_icons, trait_icons | 고침(nit) | 작은 크기라 화풍 차이가 거의 안 보이고 잘 읽힙니다. 특성은 뜻이 약합니다: 성실=톱니, 강골·겁쟁이 둘 다 방패, 행운 네잎클로버. 횃불·책·주머니는 14px에서 뭉개집니다. (z_icons_at_ui_size.png, js/ui.js:340) |
| 빈 장비 칸 | '무/방/장' 글자 → 회색 실루엣 18px | 고침(should) | 대비가 1.94:1로 예전 글자(3.07:1)보다 낮고 비글자 기준 3:1에도 못 미칩니다. 칼은 '/' 한 줄로 보입니다. title은 남아 있습니다. (readability/z_slots_a5.png, info/equip_x5.png, js/ui.js:93-96) |
| 세력 깃발 → 문장 (factionFlag, 121곳) | 8x10 깃발 → 128px faction_crests | 고침(should) | 화풍은 맞습니다. 그러나 `.flag { image-rendering: pixelated }`(style.css:550)가 `.atlas-ic { auto }`(:67)를 덮어서 계단처럼 축소됩니다(code/ftag_cmp.png). nit: 16px에서 북부·칸국이 뭉개집니다(18px 권장). 전쟁 줄 문장은 세력색과 이어지지 않습니다(테두리 권장). 이름 없는 곳(주적 칩 ui-tabs.js:716, 지도 :668, news-flags ui.js:842,853,900)에는 title을 붙이면 좋습니다. |
| 세력 카드 머리 | 깃발+문장 → 40px 문장 소켓 하나 | 받음 | 세력색은 윗테두리(--fc)와 문장 색으로 남습니다. factions 탭 innerText 차이 0입니다. (info/a5_fac1.png) |
| 의뢰 카드 대표 그림 | 적 도트/병사 도트 → enemyEmblem / factionCrest | 받음 (A6 과제 있음) | 정보 손실이 없습니다. 세력 이름은 ftag에, 유형은 qtype 칩에 남고, 예전 병사 직업은 c.id 장식이었습니다(js/world.js:65-68). 다만 같은 세력 의뢰 3건이 같은 그림이고, 화친 사절에도 적대 의뢰와 같은 문장이 붙습니다(direction/a5.log contractSockets). → Q2 |
| 적·직업 상징물 소켓 (의뢰·지도·모집소 40~44px) | enemy/class_emblems 연결 | 받음 | 기존 회화 아틀라스를 써서 화풍이 가장 잘 맞습니다. 고블린·늑대·산적이 분명히 구별됩니다. (readability/shots/try_sticky_tabs.png) |
| 모집소 직업 카드 | 도트 인물 → class_emblems | 고침(should, A6) | 고용 뒤 목록·용병 창·계통도는 도트 인물이라 모집 카드와 이어지지 않습니다. 하나로 정해야 합니다. (07_recruit_after.png, direction/a5_classtree.png, ui-tabs.js:1002) |
| 지도 탭 | 적 상징물, ⚔★🏛⚑ → uiIcon | 받음 | 장악도·명소·원군·적 목록 등 정보가 그대로입니다. map.js:516 툴팁의 🏛는 남아 있습니다(nit). |
| 이모지 교체 (UI 코드) | ♛◈★☠⚔🏛🪶⚑📜🔒⚠ → uiIcon(원래 기호는 폴백) | 고침(should) | 탭 9개 innerText 비교에서 빠진 것은 기호뿐이고 낱말·숫자·경고는 모두 남았습니다. title 손실도 0입니다. 하지만 「OS 이모지 전부 대체」는 아닙니다. faction.js·contract.js 소식 문장 26줄이 이모지로 시작해 소식줄·일지에 나옵니다. ✔/✘(ui-tabs.js:691, 957)도 남았습니다. 파견 칩(ui-tabs.js:536)은 대장/부관 구분이 화면 읽기에서 빠집니다(nit). |
| 새 11px 글자 | .hud-stat-sub, .hud-ticker-label, .rank-prog .small | 고침(should) | 보고서의 「읽는 글자 12px 이상」과 다릅니다. 숙소·약초·주간 지출은 읽어야 하는 수치입니다. (css/style.css:113,154,159) |
| assets/art/manifest.json | ui/ 4개 추가, 키 정렬 | 받음 | 빠진 항목 0, 바뀐 항목 0입니다. 크기가 실제 PNG와 같고 새 대장 6명 초상도 남아 있습니다. 정렬은 도구 출력(sort_keys=True, register_sheet.py:171)과 같습니다. |
| 새 아틀라스 칸·키 | UI/ITEM/FACILITY/TRAIT_ICON_KEYS | 받음 | 칸 번호와 그림이 모두 맞습니다(code/*.lab.png). 이름 있는 정예 적 5명은 도트로 폴백하며 정상입니다. |
| DOM·클릭 연결 | el() 렌더, #ready-pill 리스너 | 받음 | innerHTML이 없습니다(js/ui.js:18-27). 리스너는 한 번만 겁니다(:1190). 옮긴 #scene·#ticker를 위치로 찾는 코드도 없습니다. |
| 손대지 않은 모달 (전투 보고서·직업 계통도·대화) | 변경 없음 (색 토큰만 물려받음) | 고침(should, A6) | 가장 자주 여는 전투 보고서가 새 카드 3단 규칙과 다릅니다. 계통도는 도트 인물에 가운데 정렬 12px 덩어리입니다. (direction/a5_m1_report.png, a5_classtree.png; diff에 ui.js:425·523·737 없음) |

## 꼭 고칠 것

1. **출격 알약 「null」** (js/ui.js:963-966): uiIcon에 폴백 글자('⚔')를 넘기거나 null을 거르세요(filter(Boolean)). manifest가 늦게 와도(main.js:30, 1.5초 race) 처음 화면에 똑같이 뜹니다.
2. **시설 아이콘 화풍**: A6에서 회화풍으로 다시 그리기 전에는 facility_icons 연결을 빼고 코드 집 아이콘(icon('house'), js/ui.js:89-91 폴백)으로 되돌린 채 합치세요. unique_emblems의 모루·약상자는 대장 runesmith·fieldmedic의 고유 문장(js/battle_symbols.js:63)이라 빌려 쓰면 같은 그림이 두 뜻이 되므로 쓰지 마세요.

## Antigravity 질문 답

- **Q1 배너 크기·토글**: 1280에서 2열 배너는 유지하고, 접기 토글은 만들지 않습니다. 고정 상단바가 있으니 스크롤하면 배너는 자연히 지나갑니다. 대신 cover 잘림을 먼저 없애세요. 권장안은 주점 640x240(정확히 2배, 도트 폭 고르게 2px)입니다. 이렇게 해도 HUD 444px에서 부제가 안 잘리고 패널 시작은 y 389(예전 540)입니다(readability/shots/try_640.png). 최소 수정은 cover를 빼고 aspect-ratio 320/120(512x192)으로 두는 것입니다.
- **Q2 의뢰 카드 소켓**: 이번 A5에서는 세력 문장을 유지합니다. 정보 손실이 없고, 유형은 qtype 칩에 글자로 있습니다. A6에서는 세력 분쟁 카드의 큰 소켓을 의뢰 유형 아이콘으로 바꾸고 세력 문장은 모서리 작은 배지(16~20px)로 두는 안을 검토하세요. 같은 세력 3건이 같은 그림이고 화친 사절이 적대처럼 보이는 문제가 풀립니다. 유형 아틀라스는 새로 그려야 하며 처음부터 회화풍이어야 합니다. data.js QUEST_TYPES.icon 6종은 여러 유형이 나눠 써서 구별이 안 됩니다. 괴물 의뢰는 지금처럼 적 상징물을 씁니다.
- **Q3 탭 바 고정**: 데스크톱에서만 고정합니다. 상단바가 한 줄(64px)인 넓은 폭(약 1100px 이상)에서 `.tabs { position: sticky; top: 상단바 높이 }`로 두면 64+41=105px로 화면의 13%입니다. 지금은 스크롤하면 탭이 상단바 밑으로 반쯤 숨어 어색하고, 긴 탭에서 탭을 바꾸려면 맨 위로 올라가야 합니다(direction/a5_scrolled_420.png). 상단바는 줄바꿈으로 높이가 바뀌므로 그 폭 아래에서는 고정하지 않거나 JS로 높이를 재 CSS 변수로 넘기세요. .panel의 scroll-margin-top(72px)도 함께 맞추세요. 폰은 상단바만 고정하거나 고정을 풉니다(덤).
- **Q4 A6 순서**: 그리기 전에 먼저 할 일은 PNG 실패 폴백, ?v 해시, 128px 7열 격자 고정입니다. 그다음 순서는 **시설 7 → 공통 UI 14 → 장비 14(등급 표시 포함) → 특성 8**입니다. 시설이 합치기를 막는 항목이고 38px라 화풍 차이가 가장 큽니다. 공통 UI는 모든 화면에 나오므로 바로 다음입니다(쌍검이 ✕처럼 읽힘, 빈 칸 대비 3:1 이상). 장비는 칼·단검 실루엣을 확실히 다르게 하고 등급 색조나 테두리를 같이 넣습니다. 특성은 뜻부터 다시 정합니다. 의뢰 유형 아틀라스(Q2)는 그 뒤에 새로 합니다. 모든 아이콘은 실제 쓰는 크기(14/20/38px) 축소본으로 먼저 확인합니다.

## A6 에 넣을 것 (should)

- 주점 캔버스: cover를 빼고 640x240(또는 512x192)으로.
- atlasIcon: PNG 실패(error/naturalWidth) 시 폴백 기호·도트로 그리기. URL은 Art의 urlOf(?v=) 사용(art.js에서 내보내기).
- 알약: 출격 가능하면 의뢰 탭, 아니면 용병단 탭으로(보고서와 코드를 맞춤).
- HUD: unseenQuest(전투 연출) 중에는 보고서 전 값을 쓰거나 다시 그리지 않기. 칸 내용은 상단바·배지와 겹치지 않게(오늘 마감 의뢰, 가장 빠른 귀환, 부상·탈진, 금화 부족). 「정산 예정」 칸의 이동 탭을 정하기.
- #ticker: title=전문 또는 2줄 허용.
- `.atlas-ic.flag { image-rendering: auto }` (문장 계단 축소 해결).
- 장비 등급: tier-ic-N 테두리·색조 CSS 또는 그림으로 등급 표시.
- 빈 장비 칸 실루엣 대비 3:1 이상.
- 새 11px 글자 3곳을 12px로.
- 소식 문장의 첫 기호(faction.js 25줄, contract.js 1줄)를 ui.js에서 그릴 때 uiIcon으로 바꾸기(규칙 파일은 그대로).
- 직업 표시 통일: 모집 카드 문장과 목록·용병 창·계통도 도트 중 하나로.
- 전투 보고서·직업 계통도·대화 모달을 새 카드 3단 규칙으로.
- 데스크톱 탭 고정(Q3).

## 작은 것 (nit)

- 키 배열 CREST/ENEMY/CLASS가 ui.js와 battle_symbols.js에 중복입니다. 하나로 공유하세요. BattleSym.crest는 이제 호출 0건이고 :112 주석이 낡았습니다.
- HUD 정산 합계는 직접 합산 대신 Game.paydayTotal()(game.js:1006)을 쓰세요.
- 모두 출격해 대기 0이면 「직속 용병단」이 warn 색이 됩니다(js/ui.js:971).
- 파견 칩 왕관·부관, 지도 범례 아이콘, 이름 없는 세력 문장에 title 또는 aria-label을 붙이세요.
- 세력 문장 칩은 16 → 18px. 전쟁 줄 문장에 세력색 테두리.
- 남은 기호: ✔/✘(ui-tabs.js:691, 957), map.js:516 🏛.
- direction 문서의 대비 수치가 실제보다 낮게 적혀 있습니다(muted panel 7.3 → 실측 8.18, panel-2 6.0 → 7.41).
- 1024 폭에서 상단바 두 줄(109px), '다음 날' 버튼이 아래로 내려갑니다.
- 폰(참고만): 고정 상단바가 약 210px, 화면의 26%입니다. 가로 넘침은 0입니다.
- 파견: 고를 수 있는 용병단이 하나면 미리 골라 두면 4 → 3클릭입니다(리뉴얼 범위 밖).
- 시설 초안 중 숙소·정보망은 무엇인지 알아보기 어렵습니다(A6에서 다시 그릴 때).

## 클릭 수 표

(live 렌즈, Playwright 1280x800, BASE 9fbdf9e와 DRAFT 4d57373를 같은 시나리오로 실행. /tmp/claude-0/-home-user-pixel-management/e0835d66-bd95-539c-bed6-4bd85f4f7ab9/scratchpad/m7/live/run.js, base.log, a5.log)

| 작업 | BASE | A5 |
|---|---|---|
| 의뢰 수락 + 파견 (탭, 파견, 용병단 고르기, 출격!) | 4 | 4 |
| 대원 영입 | 2 | 2 |
| 장비 장착 (용병단 탭, 단원, 장비, 장착) | 4 | 4 |
| 다음 날 | 1 | 1 |
| 시설 증축 버튼까지 / 누르기까지 | 1 / 2 | 1 / 2 |
| 스크롤 중 다음 날 누르기 | 위로 올려야 함 | 바로 (sticky) |

첫 화면에 보이는 버튼·카드 수(heights.js): 용병단 4→7, 의뢰 2→6, 모집소 3→11, 상점 3→5, 시설 2→4. 알약을 의뢰 탭으로 보내면 파견 흐름이 1클릭 줄어듭니다.

## 콘솔·저장·폴백

- 콘솔·페이지 오류: BASE, DRAFT, DRAFT에서 BASE 저장 불러오기, ui/* 404 실행 모두 0건(404 실행은 의도한 404만 있음). 다섯 실행 모두 2~4일차에 전투 보고서까지 갔습니다. (live/*.log, code/sweep.js)
- 저장 호환: BASE 3일차 저장(live/save_base_day3.json)을 DRAFT에서 불러와 9탭·영입·장착·증축·파견·전투 보고서까지 오류 없이 돌았고, 클릭 수도 BASE와 같습니다(live/a5load.log).
- 폴백 (manifest 없음·지연): 아이콘은 원래 기호나 도트로 돌아오지만, 알약에 「null 출격 가능 1/1」이 뜹니다(must). 근거: /tmp/claude-0/-home-user-pixel-management/e0835d66-bd95-539c-bed6-4bd85f4f7ab9/scratchpad/m7/refute_pill/full_block.png, info/a5_noart_top_c.png.
- 폴백 (PNG 404): 금화·명성·시설·왕관 아이콘이 빈 칸이 됩니다(should). 근거: /tmp/claude-0/-home-user-pixel-management/e0835d66-bd95-539c-bed6-4bd85f4f7ab9/scratchpad/m7/live/a5noart_10_tab6_facilities.png.
- 보고서 §3-5의 폴백 시험은 Art.has=false만, 그것도 오류 개수만 세어서 위 두 문제를 놓쳤습니다.
- 보고서와 코드가 다른 곳: 알약 이동 탭, HUD 「정산 예정」 이동 탭, 「OS 이모지 전부 대체」.

검증에서 빠진 주장: 없음(must 2건 모두 반박되지 않음). 다만 시설 아이콘의 임시 대안 중 「unique_emblems 모루·약상자 빌려 쓰기」는 검증에서 틀린 것으로 나와 뺐습니다.

## 결정성 문 (총괄이 `4d57373` 작업 트리에서 다시 돌림 — Antigravity PC 에는 Node 가 없음)
- 봇 md5 plain·`SIM_SHADOW=1` 모두 `d17b75c54b9e48c1cda3d16283efac56` (기준 그대로)
- `battle.js 100`: miss 0·soft 0, 진형 겹침 405무리 ok · `shadow.js 6 200 --check`: 704전 all 0
- `fxpreview/check.js`·`world/check.js`·`export_v2.py --check`·`endings.js 8 365`: 모두 통과
