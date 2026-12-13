# Antigravity 검수 보고

## A1 — 2026-11-26

### 플레이 요약
- 환경: 로컬 정적 서버(`http://localhost:8000`) + Chrome 데스크톱(1280×900) 및 모바일(400×800)
- 진행: 새 게임 2회 주행 — 본 주행 1~76일차(F→C랭크, 의뢰 완수 48·실패 5·전사 0, 1배속 3전·4배속 3전 직접 관전, 외부 용병단 계약, 영입 대장 3명 합류, 저장·불러오기 2종 검증) + 추가 주행 1~109일차(F→B랭크, 105일차 첫 상급 전직, 대장 영입 대화, 모바일 모달·전투 검수).
- JS 런타임 예외: **0건**. 저장·불러오기(일반 상태 및 전투 재생 중 새로고침 모두) 상태·스포일러 방지 정상 동작.

---

### 가장 심한 것 5개

1. **[막힘] 모바일(400px) 첫 용병대장 선택창 가로 잘림 + 데스크톱 이중 스크롤**
   - 재현 순서: 새 게임 시작(400×800 모바일 폭 및 1280×900 데스크톱).
   - 기대한 것: 모바일에서는 카드가 1열로 쌓이고, 데스크톱에서는 9명 후보를 자연스럽게 스크롤해 모두 볼 수 있어야 함.
   - 실제: `css/style.css`에서 `@media (max-width: 760px)`의 `1fr` 규칙보다 아래쪽 `.starter-choices { grid-template-columns: repeat(3, 1fr); ... }`가 덮어써, 400px 폭에서도 3열이 강제되고 3번째 열(이사벨 등) 카드와 선택 버튼이 화면 오른쪽 밖으로 잘려 누르기 어렵다. 데스크톱에서도 모달과 내부 목록에 이중 스크롤이 생기며 2행이 6px가량만 걸쳐 9명인지 눈치채기 어렵다.
   - 스크린샷: `docs/agents/reports/shots/A1/01_mobile_starter_overflow.png`, `docs/agents/reports/shots/A1/02_desktop_starter_double_scroll.png`
   - 심한 정도: **막힘** (모바일 첫 화면)

2. **[거슬림] 전투 3~8초 구간의 난전 뭉침·타격 판독 저하 + 컷인 캔버스 밖 삐져나옴 + 초기 배치 역전**
   - 재현 순서: 임의 전투 의뢰(세력 분쟁·산적·고블린) 파견 후 1배속·4배속 재생 관전.
   - 기대한 것: 전열(전사·대장)이 앞에서 맞붙고 후열(궁수·성직자)이 뒤에서 지원하며, 맞는 순간과 각 유닛 움직임이 또렷이 읽혀야 함.
   - 실제:
     - **0~2초**: 그려 둔 일반 전사(`울프`·`리안`) 달리기는 보폭과 기세가 자연스럽다. 다만 초기 배치에서 궁수(`미라`)나 성직자(`바르크`)가 전사보다 앞쪽·겹치는 자리에 서서 시작 직후 전사가 성직자 뒤에 가리거나 궁수가 뒤로 빠진다.
     - **3~8초(핵심)**: 근접 유닛 3~5명이 중앙 한 점으로 몰려 스프라이트·흰 피격 섬광·체력바·피해 숫자가 겹치며 **「마구잡이로 붙어서 치고받기만」** 하는 느낌이 강하게 든다(1배속 6초·8초, 4배속 6초 구간에서 두드러짐).
     - **컷인**: `.battle-stage`에 `overflow: hidden`이 없어 스킬 컷인의 금색 상하 테두리가 전투 캔버스 오른쪽 바깥 모달 여백까지 삐져나오며(5~7초), 컷인 배너가 교전 중인 상단 중앙을 덮어 타격 순간을 가린다.
   - 스크린샷: `docs/agents/reports/shots/A1/03_battle_1x_clump_6s.png`, `docs/agents/reports/shots/A1/04_battle_cutin_overflow.png`, `docs/agents/reports/shots/A1/05_battle_4x_melee_soup.png`, `docs/agents/reports/shots/A1/06_battle_formation_run_1s.png`
   - 심한 정도: **거슬림**

3. **[거슬림] 최종 결전 의뢰 카드에 `마감까지 99894일` 표시 (비정상 숫자)**
   - 재현 순서: 중후반 재앙 세력 대두 → `의뢰` 탭의 최종 결전 카드 확인(105일차 확인).
   - 기대한 것: 기한이 없는 특별 의뢰이므로 `마감 없음`으로 표시.
   - 실제: `ui-tabs.js`의 마감 표시 조건에 `c.final`이 빠져 `STORY_EXPIRES(99999) - day`가 그대로 계산돼 **`마감까지 99894일`**로 노출된다.
   - 스크린샷: `docs/agents/reports/shots/A1/07_final_quest_99894days.png` (배경 오른쪽 하단 카드)
   - 심한 정도: **거슬림**

4. **[거슬림] 영입 대장 합류 시 정원 초과(`단원 7/6`) + 예비 대장 사기 0 바닥 하락**
   - 재현 순서: 숙소 0단계(정원 6명) 상태에서 단원 4명 운용 중 대장 영입 의뢰 3명(`나린`·`리코`·`오르가`) 합류 → 용병단 창설 없이 며칠 경과.
   - 기대한 것: 합류 시 정원 안내 또는 대장 별도 정원 처리, 배속할 용병단이 없는 예비 대장의 사기가 무작정 바닥나지 않아야 함.
   - 실제: `단원 7/6`처럼 정원을 초과한 숫자가 그대로 표시되고, 예비 인원으로 대기하는 대장들에게도 7일 미출격 사기 하락(`-2/일`)이 적용되어 76일차 `나린` 사기 **0**, `리코` **9**(추가 주행 109일차 `리코` 사기 **0**)까지 추락한다.
   - 스크린샷: `docs/agents/reports/shots/A1/08_capacity_7of6_and_late_companies.png`
   - 심한 정도: **거슬림**

5. **[거슬림] 전장 화풍 이질감(코드 생성 저해상도 괴물 vs 고해상도 시트) + 첫 전직(Lv.10) 도달이 지나치게 늦음**
   - 재현 순서: (a) 고블린·서리 트롤 등장 전투 재생, (b) 1일차부터 주력 용병단을 쉬지 않고 의뢰에 파견.
   - 기대한 것: (a) 전장 내 유닛 간 해상도·화풍 통일, (b) 30~40분 플레이 안에 핵심 성장 요소인 상급 전직(Lv.10)을 자연스럽게 경험.
   - 실제: (a) 고해상도 시트(대장·전사·들늑대·하피 등)와 배경 옆에 거대한 저해상도 블록 도트(고블린·서리 트롤)가 함께 싸워 화풍 충돌이 매우 크다. (b) 의뢰를 48회 완수한 **76일차(C랭크)**에도 1일차 주력 대원이 **Lv.8**에 머물러 전직을 못 했고, 첫 상급 전직은 **105일차(B랭크)**에야 가능했다. 중반 구간 성장이 밋밋해 지루해지는 원인이다.
   - 스크린샷: `docs/agents/reports/shots/A1/09_battle_goblin_art_clash.png`, `docs/agents/reports/shots/A1/07_final_quest_99894days.png`
   - 심한 정도: **거슬림**

---

### 전체 목록

#### 오류 · 수치 · 저장
1. **최종 결전 `마감까지 99894일` 노출** (상위 3번 참고) — **거슬림**
   - 스크린샷: `docs/agents/reports/shots/A1/07_final_quest_99894days.png`
2. **영입 대장 합류 시 `단원 7/6` 정원 초과 표시** (상위 4번 참고) — **거슬림**
   - 스크린샷: `docs/agents/reports/shots/A1/08_capacity_7of6_and_late_companies.png`
3. **`favicon.ico` 404 콘솔 오류**
   - 재현 순서: 페이지 열기 또는 새로고침.
   - 기대한 것: 콘솔·네트워크 오류 0건.
   - 실제: 새로고침마다 `GET /favicon.ico 404 (File not found)` 콘솔 에러가 1건씩 쌓임(테스트 중 3건).
   - 스크린샷: (콘솔 로그 확인, 화면 변화 없음)
   - 심한 정도: **사소함**
4. **저장·불러오기 검증 (정상 확인)**
   - 재현 순서: (a) 76일차 저장 후 새로고침, (b) 5일차 전투 연출 재생 중 새로고침.
   - 결과: 일반 상태는 금화·명성·등급·단원·의뢰·일지까지 전부 동일하게 복원됨. 전투 중 새로고침 시 전투 창이 정상 재개되며 상단 금화·명성·소식줄 스포일러 차단도 정상 유지됨.

#### 전투 화면
5. **전투 3~8초 난전 뭉침·시인성 저하 및 컷인 캔버스 밖 삐져나옴** (상위 2번 참고) — **거슬림**
   - 스크린샷: `docs/agents/reports/shots/A1/03_battle_1x_clump_6s.png`, `docs/agents/reports/shots/A1/04_battle_cutin_overflow.png`, `docs/agents/reports/shots/A1/05_battle_4x_melee_soup.png`
6. **초기 배치에서 궁수·성직자가 전사 앞에 서서 가림 + 전사 외 유닛의 달리기 미끄러짐 대비**
   - 재현 순서: 전사+성직자+궁수+대장 편성으로 전투 시작(0~2초) 관전.
   - 기대한 것: 근접(전사·대장)이 앞줄, 원거리(궁수·성직자)가 뒷줄에 서서 겹치지 않게 전개.
   - 실제: 0~1초 시점에 궁수(`미라`)나 성직자(`바르크`)가 전사(`울프`/`리안`) 앞·같은 선상에 배치돼 전사가 성직자 뒤에 가리고, 궁수는 시작 직후 뒤로 도망친다. 일반 전사의 그려 둔 달리기는 0~2초에 깔끔하나, 바로 옆의 대장·성직자가 대기 자세로 미끄러져 대비가 도드라진다(안내상 현재 정상 범위이나 전열 배치 정리 시 가독성이 크게 좋아질 부분).
   - 스크린샷: `docs/agents/reports/shots/A1/06_battle_formation_run_1s.png`
   - 심한 정도: **거슬림**
7. **코드 생성 괴물(고블린·서리 트롤)과 시트·배경 간 화풍 충돌** (상위 5번 참고) — **거슬림**
   - 스크린샷: `docs/agents/reports/shots/A1/09_battle_goblin_art_clash.png`, `docs/agents/reports/shots/A1/12_mobile_battle_unreadable.png`
8. **적 괴물 부대명 중복(`고블린 무리`·`산적 무리`·`서리 트롤 무리`) 및 2명 파견 시 3/3 표시 불일치**
   - 재현 순서: (a) 괴물 의뢰 전투 진입, (b) 파견 창에서 탈진 단원 1명을 빼고 2명(`인원 2/10`)만 출격시킨 뒤 전투 진입.
   - 기대한 것: 부대마다 `1무리`/`2무리` 등으로 구분되고, 2명만 보낸 직속 용병단은 전장 현황판에도 실제 출격 인원과 맞거나 보충 수습병임이 인지되어야 함.
   - 실제: 적 부대가 똑같은 이름으로 2~3줄 나열되어 어떤 체력 막대가 어느 무리인지 알기 어렵고, 2명만 보낸 직속 용병단이 전투 현황판에는 `3/3`으로 표시돼 보고서(2명만 EXP·부상)와 숫자가 어긋나 보인다(`battle.js`의 `GROUP_MIN=3` 수습병 자동 보충 때문).
   - 스크린샷: `docs/agents/reports/shots/A1/09_battle_goblin_art_clash.png`, `docs/agents/reports/shots/A1/12_mobile_battle_unreadable.png`
   - 심한 정도: **사소함**

#### 관리 화면 · 한국어 · 모바일(400px)
9. **모바일(400px) 첫 용병대장 선택창 3열 강제로 가로 잘림** (상위 1번 참고) — **막힘**
   - 스크린샷: `docs/agents/reports/shots/A1/01_mobile_starter_overflow.png`
10. **대장 영입·합류 대화창에 적 보스용 붉은 테두리(`boss`) 적용**
    - 재현 순서: 길드 등급 승급 후 `영입 과제` 안내 대화 또는 대장 합류 대화(`노래하는 검 리코 합류`) 열기.
    - 기대한 것: 아군 대장 대화이므로 금색(영웅/아군) 초상화 테두리.
    - 실제: `ui.js`가 `h ? '' : 'boss'`로 조건을 걸어 `r.captain` 대화창이 전부 붉은 보스 테두리로 뜬다. 또한 영입 과제 공지처럼 내레이션(`who: null`)일 때도 첫 번째 대장 초상화가 왼쪽에 떠 있어 그 대장이 말하는 것처럼 오해된다.
    - 스크린샷: `docs/agents/reports/shots/A1/10_captain_dialog_red_border.png`
    - 심한 정도: **거슬림**
11. **`모집소` 탭에서 대장 현황판이 상단을 전부 차지해 일반 대원 모집·시장이 묻힘**
    - 재현 순서: `모집소` 탭 열기.
    - 기대한 것: 자주 쓰는 「대원 모집」과 「특별 용병·용병단 시장」에 바로 접근 가능.
    - 실제: `용병대장` 시기별 카드 20여 장이 맨 위를 길게 차지해 일반 대원을 뽑으려면 매번 끝까지 스크롤해야 한다. 처음 들어온 플레이어는 일반 대원을 어디서 뽑는지 한눈에 찾기 어렵다.
    - 스크린샷: `docs/agents/reports/shots/A1/11_recruit_tab_buried.png`
    - 심한 정도: **거슬림**
12. **모바일(400px) 전투 이름표 뭉개짐 및 부대명 말줄임으로 구분 불가**
    - 재현 순서: 400×800 모바일 폭에서 대규모 결전/전투 재생.
    - 기대한 것: 좁은 화면에서도 이름표와 부대 현황을 읽을 수 있어야 함.
    - 실제: 640px 캔버스가 364px로 비정수 축소되면서 이름표 글씨가 알아보기 어렵게 뭉개지고, 현황판 부대명이 `교단 성광...`·`서리 트롤...`로 잘려 부대 구분이 안 된다.
    - 스크린샷: `docs/agents/reports/shots/A1/12_mobile_battle_unreadable.png`
    - 심한 정도: **거슬림**
13. **모바일(400px) 탭 바 우측(`시설`·`일지`) 숨김 + 길드 홀 `의뢰 수행 중` 문구 겹침**
    - 재현 순서: 400×800 모바일 폭에서 메인 화면 확인(의뢰 파견 중).
    - 기대한 것: 모든 탭의 존재가 인지되고, 길드 홀 캐릭터와 안내 문구가 겹치지 않음.
    - 실제: 탭 바에 `시설`·`일지`가 가로 스크롤 너머로 완전히 숨어 있고, 길드 홀 좌하단 `의뢰 수행 중: 3명` 문구가 돌아다니는 단원 스프라이트 위를 그대로 덮는다(데스크톱에서도 동일 겹침).
    - 스크린샷: `docs/agents/reports/shots/A1/14_mobile_companies_tabs.png`, `docs/agents/reports/shots/A1/08_capacity_7of6_and_late_companies.png`
    - 심한 정도: **사소함**
14. **용병단 출격 배지 `출격 중 · 1일 후 귀\n환` 및 직업 계통도 한글 낱글자 줄바꿈**
    - 재현 순서: 용병단 출격 후 `용병단` 탭 확인 / 단원 상세 → `직업 계통` 열기(데스크톱·모바일 공통).
    - 기대한 것: 한국어 단어가 어절 단위로 자연스럽게 줄바꿈.
    - 실제: `.company-status`의 `max-width: 120px` 때문에 `귀환`의 `환` 한 글자가 다음 줄로 떨어지고, 직업 계통도에서도 `word-break: keep-all`이 없어 `재사\n용`, `위\n험`, `의\n뢰:`처럼 단어 중간이 끊긴다.
    - 스크린샷: `docs/agents/reports/shots/A1/08_capacity_7of6_and_late_companies.png`, `docs/agents/reports/shots/A1/13_mobile_class_tree.png`
    - 심한 정도: **사소함**
15. **지도 탭 지방명 대비 부족 및 아이콘 겹침**
    - 재현 순서: `지도` 탭 열기.
    - 기대한 것: 모든 지방명과 수도·전선·잠금 표시가 깔끔히 읽힘.
    - 실제: `서리 협곡`(어두운 보라 배경 위 검정 테두리/글자), `안개 늪`, `용의 등뼈` 등 명암 대비가 약하고 자물쇠 아이콘이 수도 별/지형 픽셀과 겹친다.
    - 스크린샷: `docs/agents/reports/shots/A1/15_map_labels_contrast.png`
    - 심한 정도: **사소함**
16. **한국어 조사·문구 어색함 (`바렌와(과)`, `빚이 -300을 넘으면`, `0일째`, `평판 하락 -0%`, `마감까지 0일`)**
    - 재현 순서: 첫 대장 선택 버튼, `세력` 탭 1일차, `메뉴` 도움말, 마감 당일 의뢰 카드 확인.
    - 기대한 것: 자연스러운 한국어 조사·표현.
    - 실제:
      - 첫 대장 선택 버튼: `바렌와(과) 시작한다` (받침 구분 없이 `와(과)` 고정 — 주 버튼이라 눈에 잘 띔)
      - 메뉴 도움말: `빚이 -300을 넘으면 파산합니다` (이중 부정 — `금화가 -300 아래로 떨어지면` 또는 `빚이 300을 넘으면`이 자연스러움)
      - 1일차 `세력` 탭: `0일째`, `평판 하락 -0%`
      - 마감 당일 의뢰 카드: `마감까지 0일` (`오늘 마감`이 명확)
    - 스크린샷: `docs/agents/reports/shots/A1/02_desktop_starter_double_scroll.png`, `docs/agents/reports/shots/A1/16_factions_day1.png`, `docs/agents/reports/shots/A1/17_menu_help.png`, `docs/agents/reports/shots/A1/10_captain_dialog_red_border.png`
    - 심한 정도: **사소함**

#### 재미 · 템포 · 선택의 의미
17. **초중반 반복감과 선택의 무게 부족 (파견 → 다음 날 루프 + 전직 지연)**
    - 관찰: 초반 1~30일차는 병영 1단계(220금화)를 올리기 전까지 직속 용병단이 1개뿐이라 `의뢰 파견 → 다음 날 → 전투 → 보고서`를 반복하는 단조로움이 크다. 의뢰 선택도 `예상 성공률` 숫자가 높은 것을 고르면 거의 확정 성공이라 조합·전술 고민보다 숫자 맞추기에 가깝다.
    - 여기에 첫 상급 전직(Lv.10)이 **105일차**에야 열리고, 예비 대장들이 사기 0까지 떨어져 새 용병단을 꾸리기 전까지 방치되므로, 중반(D~C랭크) 성장 체감이 길게 늘어지는 구간이 생긴다.
    - 심한 정도: **거슬림**

---

## A2-icon-symbol-review — 2026-12-04

> 기준 커밋: `origin/claude/dot-fantasy-management-game-saupju` `2ece0a2`. 로컬 서버(`http://127.0.0.1:8765`, `Cache-Control: no-cache`) + 데스크톱 1280×900에서 새 게임(`UNIT_RULES.on = true` 포함) → 첫 대장 선택 → 용병단·단원 상세(자질 S/A/E)·의뢰·지도·세력·모집소(새 대장 6명)·상점·시설 → 출격 및 관전 「기호 보기」까지 직접 돌려 확인했고, 기존 아틀라스 6종 전체를 48px·24px로 반씩 줄여(`battle_symbols.js`와 같은 단계 축소) 어두운 바탕(`#141a21`) 위에서 육안 대조했다. **그리기 없음(검토만).**

### 먼저 그릴 것 (5줄 요약)
1. **새 대장 6명 고유 상징물** (`unique_emblems.png` 7×6→**7×7, 896×896**, 칸 40–45): 지금 기호 보기에서 기본 직업(또는 동명 일반 직업) 상징물로 떨어지며, 특히 `crusader`·`arbalest`·`censer`는 기존 칸과 겹침을 피해야 한다.
2. **봉인의 속삭임 영웅 보스 5명 적 상징물** (`enemy_emblems_erden.png` **7×4, 896×512 그대로**, 남은 빈 칸 23–27): 현재 기호 보기에 상징물이 아예 없어 도형+흰 역할 기호만 나온다. 빈 칸 5개에 크기 변경 없이 딱 들어간다.
3. **길드 시설 아이콘 7종** (`ui/facility_icons.png` 7×1, 896×128): 지금 7개 시설 전부 똑같은 8×8 코드 집(`icon('house')`) 하나만 써서 화면 구분이 안 된다.
4. **장비·약초 아이콘 11종 + 빈 슬롯 3종** (`ui/item_icons.png` 7×2, 896×256): 상점·창고·단원 장비칸이 8×8 코드 픽셀(`itemIcon`)이라 128px 상징물 화풍과 가장 크게 어긋난다.
5. **공통 UI 아이콘 14종** (`ui/ui_icons.png` 7×2, 896×256): 상단 금화·명성, 전사 해골, 전쟁·전선·지부·깃털·연대기·상태 등 8×8 코드 아이콘과 이모지를 한 아틀라스로 통일한다. *(그림 추가 없이 기존 `faction_crests`·`enemy_emblems`를 의뢰·지도·세력 칩에 연결하는 코드 정리도 효과 큼)*

### 그림이 필요한 곳 전체 표

| 화면/위치 | 지금 무엇이 나오나 | 필요한 그림 | 들어갈 아틀라스와 칸 번호 (또는 새 아틀라스) | 우선순위 | 까닭 |
|---|---|---|---|---|---|
| 관전 「기호 보기」 — 새 대장 6명 (`purifier`, `censer`, `mooncaller`, `rootkeeper`, `crusader`, `arbalest`) | `UNIQUE_EMBLEMS`(40칸)에 없음 → `purifier`·`censer`·`mooncaller`·`rootkeeper`는 기본 직업 상징물로, `crusader`·`arbalest`는 동명 일반 직업(`EMBLEMS` #7·#16)으로 떨어짐 | 새 대장 6명 고유 상징물 6칸 (128px, 투명 바탕, 물건/상징 하나) | `assets/art/ui/unique_emblems.png` **7×6(896×768) → 7×7(896×896)** 확장, 뒤 칸 **40–45** (`purifier`, `censer`, `mooncaller`, `rootkeeper`, `crusader`, `arbalest`; 빈 칸 3 남음) | **높음** | 기존 대장 33·특별 용병 7은 전부 고유 상징물이 있는데 새 6명만 빠져 전장에서 일반 병사와 구분이 안 됨 |
| 관전 「기호 보기」 — 에르덴 「봉인의 속삭임」 영웅 보스 5명 (`잿불의 기사 브란트`, `검은 서약의 성기사 오르텐`, `서리 망령 기사 에이리크`, `시든 궁수 리샤엘`, `익사한 제독 볼크`) | `ENEMY_EMBLEMS`·`ENEMY_EMBLEMS_ERDEN` 둘 다 없음 → **도형(육각/마름모)+흰 역할 기호**만 나옴 | 영웅 보스 5명 적 상징물 5칸 (브란트 화염 창, 오르텐 저주 철퇴, 에이리크 얼음 대검, 리샤엘 가시 활, 볼크 닻 사슬 — `v2.js` `heroKit` 기준) | `assets/art/ui/enemy_emblems_erden.png` **7×4(896×512) 크기 유지**, 빈 칸 **23–27** (23+5=28칸 꽉 참) | **높음** | 실제 게임 `ENEMIES` 46종 중 유일하게 아틀라스에서 누락된 5종. 빈 칸 5개에 그대로 들어가 비용 대비 효과가 가장 큼 |
| 모집소·대장 합류·대화 — 새 대장 6명 초상화 | `portrait/captain/<key>` 없음 → 16×17 코드 도트(`Sprites.merc`) 대체 얼굴 | 새 대장 6명 초상화 (128×128, 16비트 JRPG 도트) | **A3 로 감** (`A3-new-captain-portraits`, `art/inbox/captain_<key>.png`) | **높음** | 기존 대장 33명 옆에 코드 도트만 섞여 눈에 띔 (A3에서 바로 제작) |
| 시설 탭 (`T.facilities`) — 길드 시설 7종 (`dorm`, `barracks`, `training`, `infirmary`, `tavern`, `board`, `forge`) | 7개 시설 전부 똑같은 8×8 코드 아이콘 `icon('house', 3)` 1종 반복 | 시설별 고유 오브젝트 7칸 (침상/숙소, 방패·창/병영, 허수아비/훈련장, 약초·십자함/의무실, 맥주잔·간판/모집소, 의뢰판·전서구/정보망, 모루·망치/대장간) | **새 아틀라스** `assets/art/ui/facility_icons.png` **7×1 (896×128)**, 128px 칸 (화면 32–40px 출력) | **높음** | 현재 7줄이 전부 같은 빨간 지붕 집이라 글자를 읽지 않으면 시설이 구분되지 않음. `landmark_icons.png` 화풍과 자연스럽게 이어짐 |
| 상점·창고·단원 장비 창 (`T.shop`, `openEquip`, `equipRow`, `openMerc` 약초) | 8×8 코드 픽셀 `Sprites.itemIcon` 11종(`sword`, `bow`, `staff`, `dagger`, `mace`, `plate`, `leather`, `robe`, `ring`, `amulet`, `herb`) + 빈 슬롯 글자(`무`/`방`/`장`) | 장비·약초 11종 + 빈 슬롯 음영 3종(무기·방어구·장신구) = 14칸 (등급 색은 테두리/배경 유지) | **새 아틀라스** `assets/art/ui/item_icons.png` **7×2 (896×256)**, 128px 칸 (화면 24–32px 출력) | **중간** | 상점과 단원 카드에서 가장 자주 보는 영역인데 8×8 단색 픽셀이라 상징물 아틀라스와 화풍 격차가 큼 |
| 상단바·의뢰·보고서·지도·연대기 공통 UI 기호 (`Sprites.icon` + 이모지/유니코드) | 8×8 코드 `coin`·`star`·`skull`·`cross` + OS마다 다르게 보이는 이모지(`⚔`, `☠`, `🏛`, `🪶`, `⚑`, `📜`, `🔒`, `⚠`) | 공통 UI 오브젝트 14칸: 금화, 명성 별, 전사 해골, 부상/치료(붕대·십자), 전쟁 교차검, 재앙/멸망, 명소 기둥, 봉인 깃털, 길드 지부 깃발, 연대기 두루마리, 잠금 자물쇠, 상극 경고, 승급 화살표, 단련 망치 | **새 아틀라스** `assets/art/ui/ui_icons.png` **7×2 (896×256)**, 128px 칸 (화면 16–24px 출력) | **중간** | 상단바 금화·명성과 의뢰 카드·연대기 이모지가 OS 폰트/8×8 코드와 뒤섞여 있음. `◆`/`◇`/`✔`/`✘`/`★` 같은 아주 작은 문장 기호는 글자 그대로 두는 편이 선명 |
| 용병단 탭·단원 상세·모집소 — 일반 대원 **성격 특성** (일반 8종: `brave`, `coward`, `sturdy`, `lucky`, `greedy`, `genius`, `lazy`, `diligent`) | 글자 칩(`.trait`)만 표시 (`UNIT_RULES.on = true` 시 자주 노출) | 일반 특성 8종 소형 상징물 (예: 횃불/용맹, 찢긴 깃/겁쟁이, 철방패/강인, 네잎클로버·주사위/행운, 금화 주머니/탐욕, 빛나는 등불·책/천재, 베개·달팽이/게으름, 톱니·망치/성실) | **새 아틀라스** `assets/art/ui/trait_icons.png` **4×2 또는 7×2 (512×256 / 896×256)**, 128px 칸 (화면 16–20px 출력; 추후 고유/정예 특성 확장 여지) | **낮음** (P2 지원자 목록 시 **중간**) | 지금 단원 카드에서는 텍스트 칩으로 읽히나, P2 지원자 목록에서 여러 명을 빠르게 훑을 때 좋은/거래형/나쁜 특성을 한눈에 가르는 데 유용 |
| 용병단 탭·단원 상세 — 일반 대원 **자질 (E·D·C·B·A·S)** | 색 구분 글자 배지(`.apt-E` ~ `.apt-S`, `자질 S` 보라색 등) | **필수 아님 (현행 CSS 글자 배지 유지 권장)**. 꾸밈을 원하면 6칸 금속 등급 인장/배지(글자 포함) 선택 | (선택 시 `ui/ui_icons.png` 3행 또는 `ui/apt_badges.png` 6×1, 768×128; 화면 20–24px) | **낮음** | `UNIT_RULES.on = true`로 실제 확인한 결과 E~S는 글자 자체가 가장 직관적. 그림으로 글자를 대체하면 오히려 가독성이 떨어짐 |
| 용병단 탭·단원 줄 — 상태 태그(피로·사기·출격·부상) | 색 구분 글자 태그(`.cond`, `.tag-*`) | 별도 아틀라스 불필요 (`ui_icons.png`의 부상·출격 정도만 선택적으로 보조) | 없음 (또는 `ui_icons.png` 일부 공용) | **낮음** | 좁은 줄에 숫자(`부상 3일`, `보통 64`)와 함께 들어가므로 텍스트 배지가 가장 읽기 쉬움 |
| 의뢰·지도·세력·봉인·전쟁·소식 모달 — 세력 깃발(`factionFlag`) 및 의뢰 카드·지도 적 미리보기(`Sprites.monster`/`merc`) | 8×10 코드 깃발(무늬 4종 돌려쓰기; `FACTION_MARK`에 `cult_bonewake`·`cult_witherleaf`·`cult_choir`·`light` 누락) + 16×17 코드 몬스터/병사 도트 | **새 그림 불필요 — 기존 `faction_crests.png`(25종)·`enemy_emblems*.png` 코드 연결 권장**. 직속/외부 용병단 깃발(`companyFlag`)만 필요 시 단색 틴트용 문장 1칸 추가 가능 | 기존 `ui/faction_crests.png`, `ui/enemy_emblems.png`, `ui/enemy_emblems_erden.png` 재활용 | **중간 (코드 연결)** | 이미 25개 세력 문장과 52종 적 상징물이 있는데 세력 카드·전투 이름표 외엔 거의 안 쓰이고 있음 |
| 세력 탭 재앙 패널·대화 — 에르덴 재앙·재해 수장 6명 (`dead`, `blight`, `deep`, `scourge_sand`, `scourge_giant`, `scourge_star`) | `portrait/boss/*`·`event/rise_*` 없음 → 16×16 코드 몬스터(`Sprites.monster(..., 4)`)로 대체 | 128px 상징물 아틀라스 범위 밖(초상화/이벤트). 당장은 이미 있는 `enemy_emblems_erden.png` 수장 6칸을 대체 표시로 연결하고, 추후 초상화 6장 별도 발주 검토 | (임시) 기존 `ui/enemy_emblems_erden.png` #17–22 활용 / (추후) `portrait/boss/<f>` 6장 | **낮음** (별도 초상화 범주) | `beasts`·`demons`만 초상화·대두 그림이 있고 에르덴 6대 재앙·재해 수장은 코드 도트가 크게 확대되어 노출됨 |

---

### 세부 검토 메모

#### 1. `unique_emblems.png` 7×7 확장안 및 겹침 방지 가이드
- **확장 방식**: 현재 `896×768` (7×6 = 42칸, 0–39 사용, 40–41 빈 칸 2개) → **`896×896` (7×7 = 49칸)** 으로 한 줄만 늘리고, 기존 0–39칸은 한 픽셀도 옮기지 않는다. `battle_symbols.js`의 `EMB_COLS = 7`은 그대로 유지되고 `UNIQUE_EMBLEMS` 배열 끝(인덱스 40–45)에 6개 키만 추가하면 된다.
- **권장 칸 순서 (`CAPTAIN_CLASSES` 추가 순서와 일치)**:
  - **40 `purifier`** (레오폴트 — 성화 마도사): **주황 불꽃이 타오르는 크림·금 성화 화로(또는 불꽃 지팡이 머리, 상단 불길 강조)**. 기존 `lightbearer`(#30 닫힌 유리 등불)와 겹치지 않게 열린 화로+강한 주황 불꽃 실루엣으로 잡는다.
  - **41 `censer`** (아그네스 — 성전 척후): **주의 — 기존 `inquisitorlord`(#24 발타자르)가 이미 쇠사슬에 매단 붉은·금 정면 육각 향로다.** 아그네스는 척후(rogue)이므로 정면 대형 향로를 피하고, **대각선 짧은 단검 옆에 청동 소형 구형 향로와 피어오르는 은백 연기** 같은 비대칭·경량 실루엣으로 분리한다.
  - **42 `mooncaller`** (이슈린 — 달의 무녀): 기존 `shadowqueen`(#31 어두운 자주·붉은 보석 가로 초승달 관)과 겹치지 않게, **청록·은백 수직 초승달 지팡이 머리 + 아래 잔물결(샘)** 으로 밝고 차가운 수직 구도로 잡는다.
  - **43 `rootkeeper`** (아르보렌 — 세계수의 뿌리지기): 기존 `elfwarden`(#20 은빛 떡갈잎 하나) 및 `ironwall`(#1 철제 탑방패)과 겹치지 않게, **이끼·연두빛 룬이 감긴 옹이진 나무뿌리 철퇴 머리(요청서 무기: roots-wrapped wooden mace)** 를 굵은 덩어리 실루엣으로 잡는다.
  - **44 `crusader`** (콘라트 — 성전 기사단장): 일반 직업 `class_emblems`의 `crusader`(#7, 붉은 제비꼬리 십자 깃발)와 키 이름이 같다(`emblemOf`가 `UNIQUE_EMBLEMS`를 먼저 보므로 코드는 정상 분리). 시각적으로도 붉은 깃발과 안 겹치게 **상아·진홍 태양 문장이 박힌 금테 대방패 + 세로 장검(또는 태양관)** 으로 한 단계 격을 높여 구분한다.
  - **45 `arbalest`** (힐데가르트 — 성녀의 샘 파수대장): 일반 직업 `class_emblems`의 `arbalest`(#16, 대각선 갈색 나무 크랭크 석궁)와 키 이름이 같다. 시각적 구분을 위해 **상아·깊은 파랑·금장 성광 석궁(정면·수직에 가까운 대칭 구도 + 빛나는 은화살/성수 문양)** 으로 재질·색·각도를 모두 분리한다.

#### 2. 일반 대원 자질(E~S)·특성 배지 의견
- `UNIT_RULES.on = true`로 새 게임을 띄워 단원 카드와 명단을 확인한 결과, **자질(E·D·C·B·A·S)** 은 현재 CSS 색 배지(`.apt-E`~`.apt-S`)만으로도 1초 안에 등급이 읽힌다. 알파벳을 그림으로 바꾸면 오히려 해독 비용이 늘어나므로 **현행 글자 배지 유지**를 권한다(추후 미적 통일이 필요할 때만 글자를 품은 20–24px 금속 인장 배경 추가).
- **성격 특성**은 일반 8종(`brave`/`sturdy`/`lucky`/`genius` 좋은 4, `greedy`/`diligent` 거래형 2, `coward`/`lazy` 나쁜 2)이 앞으로 P2 지원자 목록에 대량 노출되므로, **128px 원본 → 16–20px 출력**의 작은 상징물(글자 옆 보조 아이콘)을 두면 좋은/거래/나쁜 특성을 한눈에 가를 수 있다. 당장 급하진 않고 P2 시점에 맞춰 제작하는 것이 적절하다.

#### 3. 48px·24px 축소 시 서로 닮거나 읽기 어려운 기존 상징물 점검
기존 6개 아틀라스 전체를 48px·24px로 줄여 `#141a21` 위에서 대조한 결과, 전체 품질은 매우 우수하나 아래 쌍은 24px(전투 기호 보기 실제 크기)에서 혼동/저대비 위험이 있다(당장 다시 그릴 필요는 없으나 손질 후보로 기록):
- **`class_emblems` `paladin`(#5) ↔ `templar`(#28)**: 둘 다 금테 상아색 뾰족 방패라 24px 원 안에서 거의 같은 모양으로 보임 (`templar`를 십자 창/성전 투구 쪽으로 옮기거나 색 대비를 키우면 해결).
- **`unique_emblems` `inquisitorlord`(#24) ↔ `lightbearer`(#30)**: 둘 다 금빛 세로 매달린 등불/향로 실루엣이라 24px에서 매우 비슷함.
- **`unique_emblems` `blademaster`(#0) · `lancer`(#3) · `hedgemage`(#5) · `silverscout`(#33)**: 넷 다 얇은 `/` 대각선 막대라 24px 원 안에서 굵기가 부족함 (`warlord` #21도 얇은 가로 막대라 24px에서 약함).
- **`enemy_emblems_erden` `뒤틀린 나무정령`(#5) ↔ `썩은 뿌리 모르그라스`(#18)**: 둘 다 갈색·녹색 옹이 나무둥치라 24px에서 구분이 약함 (보스 육각 금테가 보조).
- **`faction_crests` `blight`(#14 뒤틀린 숲)**: 어두운 올리브 뿌리라 어두운 바탕(`#141a21`) 24px에서 대비가 크게 떨어짐 (밝은 연두/황토 테두리 하이라이트 필요).
- **`landmark_icons` `tower`(#3) ↔ `gate`(#11)**: 18–22px 지도 크기에서 둘 다 푸른 지붕을 얹은 세로 석탑으로 매우 비슷하게 보임 (`gate` 종루 지붕 색이나 아치 대비를 더 벌리면 가독성 상승).

## A2 — REVIEW
- 검토 완료, 그림 미제작 (`assets/` 미수정).
- 보고 위치: `agent/antigravity` `docs/agents/reports/antigravity.md` (`## A2-icon-symbol-review`).
- 다음 작업: `A3-new-captain-portraits` 진행.

---

## A5-ui-renewal-draft — 2026-12-04

> 기준 커밋: `origin/claude/dot-fantasy-management-game-saupju` `9fbdf9e` (브랜치 `agent/antigravity`에 머지 후 작업).
> 방향 문서 전문: `docs/agents/reports/antigravity/a5/direction.md`
> 전·후 스크린샷(1280×800, 같은 저장·같은 1일차 10화면 20장): `docs/agents/reports/antigravity/a5/01_starter_{before,after}.png` ~ `10_merc_modal_{before,after}.png`.
> *(선행 A3 FIX `captain_purifier` v2 및 A4 상징물 11칸은 이미지 생성 모델 HTTP 429 쿼터 소진으로 리셋 대기 중이라, 의존성이 없고 초안 아틀라스가 허용된 A5를 먼저 납품한다.)*

### 1. 방향 문서 요약 (`direction.md`)
- **핵심 진단**: 기존 화면은 (1) 상단 360px 전체 폭 주점 배너가 첫 화면 절반을 차지해 핵심 경영 표(용병단·의뢰)가 아래로 밀리고, (2) 스크롤 시 상단바(금화·명성·다음 날)가 사라지며, (3) 128px 문장·상징물 아틀라스가 있는데도 시설 7종이 같은 8×8 집 아이콘을 반복하고 상점·의뢰·세력·연대기에 8×8 코드 도트와 OS 이모지(`⚔☠🏛🪶⚑📜🔒⚠`)가 뒤섞여 있었다.
- **시각 방향**: **「따뜻한 흑요석 석판 + 낡은 황동 테두리」** — 기존 `#1b1420` 보라 단색 톤을 유지하면서 표면 위계를 4단(`--bg #141118` → `--inset #16121b` → `--panel #1f1a24` → `--panel-2 #28222f`)으로 정리하고, 황동 테두리(`--line-brass #7d6440`)를 상단바·아이콘 소켓·주요 강조에만 절제해 썼다. 보조 텍스트 `--muted`를 `#bbb0bf`로 높여 WCAG AA 대비를 확보하고, `.small`/`.exp`를 `12px`로 올리며 모든 수치 영역에 `tabular-nums`를 적용했다.
- **레이아웃 개편**:
  1. **고정 상단바(`.topbar`) + `#ready-pill` 출격 상태 알약**: 스크롤해도 금화·명성·등급·출격 가능 부대 수·`다음 날` 버튼이 항상 고정된다. 알약을 누르면 출격 가능 시 `의뢰` 탭, 전원 출격/정비 중이면 `용병단` 탭으로 바로 이동한다.
  2. **2열 길드 배너(`.guild-hero`)**: 좌측 주점 캔버스(`512px`) + 우측 2×2 클릭형 길드 현황 요약(`#guild-hud-grid`: 직속 용병단 / 진행 의뢰 / 정산 예정 / 대륙 정세) + 최근 소식 줄(`#ticker`). 기존보다 세로 공간을 약 130px 아끼면서도 핵심 현황을 첫 시선에 올렸다.
  3. **카드·행 깊이 절제**: 두꺼운 이중 픽셀 그림자는 최상위 프레임(`.topbar`, `.guild-hero`, `.tabs`, `.panel`, `.modal-body`)에만 남기고, 내부 `.card`/`.row`/`.company-panel`은 1px 선 + 미세 상단 하이라이트로 정리했다.
- **아이콘 체계 통일 (128px 7열 아틀라스)**:
  - 초안 아틀라스 4종 신규 제작(`assets/art/ui/facility_icons.png` 7×1, `item_icons.png` 7×2, `ui_icons.png` 7×2, `trait_icons.png` 7×2) 및 `manifest.json` 등록(총 137건).
  - 기존 `faction_crests.png`·`enemy_emblems*.png`·`class_emblems.png`를 의뢰·지도·세력·모집소 카드 소켓에 직접 연결해 코드 도트/깃발/이모지 혼재를 제거했다.
  - CSS `background-position` 슬라이스(`atlasIcon`)로 리렌더 깜빡임 없이 표시하며, `Art.has(...)`가 `false`이면 기존 코드 스프라이트(`Sprites.*`)·글자 기호로 안전하게 폴백한다.

### 2. 바뀐 것 / 안 바꾼 것

#### 바뀐 것 (`git diff --name-only HEAD` + 신규 파일 — 계획서 §4 허용 범위 엄수)
- `index.html`: `.topbar`에 `#ready-pill` 버튼 추가, `#scene`과 `#ticker`를 2열 `.guild-hero`(`.scene-wrap` + `.guild-hud` + `#guild-hud-grid`)로 재배치. **기존 모든 DOM ID 유지.**
- `css/style.css`: 색·간격·글꼴 크기 토큰 개편, `#app` 폭 `1120px`, 고정 `.topbar`, `.ready-pill`, 2열 `.guild-hero`/`.hud-grid`, `.atlas-ic`/`.crest-socket`/`.facility-icon` 규칙, `.small` 12px + `tabular-nums`, 카드 깊이 절제, `.ic-line`/`.mname` 정렬 보정, 모바일 브레이크포인트 유지.
- `js/ui.js`: `atlasIcon`·`uiIcon`·`emptySlotIcon`·`facilityIcon`·`traitIcon`·`factionCrest`·`enemyEmblem`·`classEmblem` 헬퍼 추가 및 `UI.h` 내보내기; `icon`/`itemIcon`/`factionFlag`/`roleBadge`/`aideBadge`/`equipRow`/`clashLine`/`mercCard`(특성 칩 아이콘) 업그레이드; `renderTop`에서 `#ready-pill`과 `#guild-hud-grid` 4칸 갱신; `init`에 `#ready-pill` 클릭 동작 연결.
- `js/ui-tabs.js`: 시설 7종 고유 아이콘 연결(`facilityIcon`), 의뢰 카드 적 상징물·세력 문장 연결(`enemyEmblem`/`factionCrest`), 지도 탭 지방 적 상징물 연결, 세력 카드 중복 깃발 제거(단일 40px 문장 소켓 `.crest-socket`), 모집소 기본 5직업 카드에 `classEmblem` 소켓 연결, OS 이모지(`⚔☠🏛🪶⚑📜🔒⚠♛◈`)를 `uiIcon(...)`으로 교체.
- `assets/art/ui/{facility_icons,item_icons,ui_icons,trait_icons}.png` + `assets/art/manifest.json`: 128px 7열 초안 UI 아틀라스 4종 제작 및 등록.

#### 안 바꾼 것 (의도적 유지)
- **게임 규칙·시뮬·월드·전투 로직 일체 미수정**: `js/game.js`, `js/company.js`, `js/faction.js`, `js/contract.js`, `js/captains.js`, `js/stats.js`, `js/muster.js`, `js/battle.js`, `js/battle_symbols.js`, `js/content.js`, `js/classes.js`, `js/data.js`, `js/worlds/*`, `tools/sim/*` **변경 0줄**.
- **전투 캔버스(`battle.js` / `battle_symbols.js`)·주점 캔버스(`scene.js`)·지도 캔버스(`worldmap.js`) 내부 그리기 규칙**: 계획서 §1 제외 항목 준수.
- **기존 자질 배지(`.apt-E`~`.apt-S`)·스킬 기호(`◆`/`◇`)·난이도 별(`★`)·대화/직업 계통도 구조**: A2 검토 결론대로 글자 배지가 가장 선명한 영역은 유지했다.
- **전투 보고서·대화 모달·직업 계통도 레이아웃 골격**: 새 색·테두리·아이콘 토큰만 자연스럽게 상속하고 정보 구조는 건드리지 않았다(A6에서 검수 의견에 따라 추가 손질 가능).

### 3. 계획서 §3 6개 항목 자체 점검 결과

| 항목 | 점검 내용 및 결과 | 판정 |
|---|---|---|
| **1. 읽기** | `--muted` `#bbb0bf`(대비 향상), `.small`/`.exp` 12px 상향, 모든 금화·전력·스탯·일차에 `tabular-nums`, 의뢰 카드 `원군:` 아이콘 인라인 줄바꿈·용병단 대장 왕관 간격 실화면 확인 후 보정 완료. | **통과** |
| **2. 일하기** | 고정 `.topbar`로 스크롤 중에도 금화·명성·등급·`출격 가능 1/1`·`다음 날` 즉시 접근 가능. 2열 `.guild-hero`로 첫 화면에서 용병단·의뢰 카드가 바로 보이고, 4칸 HUD 클릭으로 용병단/의뢰/시설/세력 탭 즉시 이동. | **통과** |
| **3. 정보 보존** | 기존 DOM ID·접근성 속성(`aria-label`, `data-fkey`, 모달 초점)·모든 안내/경고/툴팁(`deathWarning`, `tiebreakNote`, `landmarkNote`, `weightHint`, `forecast-help`) 보존 확인. | **통과** |
| **4. 화풍 일관** | 4종 초안 아틀라스(128px 7열) + 기존 문장/적/직업 아틀라스 연결로 UI 내 8×8 코드 아이콘·OS 이모지 혼재 해소. `Art.has = () => false` 강제 폴백 테스트 시 9개 탭 모두 오류 0건으로 기존 코드 도트/기호로 정상 복귀. | **통과** |
| **5. 안정** | Headless Chrome 1280×800 기준 **콘솔/런타임 오류 0건**, 첫 로딩 시간 **전 1.90s → 후 1.86~1.90s**(지연 없음). 리뉴얼 전 저장(`pixel-guild-save-v4`, 1일차 금화 1356·명성 120·단원 6명) 정상 복원 확인. 실제 의뢰 파견 → 다음 날 진행 → 전투 리플레이(`sym` 캔버스) → 결과 보고서(`.report`)까지 오류 0건 확인. 모바일 `390×844` 9개 탭 전부 `scrollWidth === 390`(가로 넘침 0건). | **통과** |
| **6. 결정성** | 게임 규칙·시뮬 파일 **0건 수정**(`git diff --name-only HEAD` 확인: `assets/art/manifest.json`, `css/style.css`, `index.html`, `js/ui-tabs.js`, `js/ui.js`). 아래 `export_v2.py --check` 통과. **단, 현재 Windows 작업 PC에 `node` 미설치로 Node 결정성 6종(`bot.js`·`battle.js`·`shadow.js`·`endings.js`·`world/check.js`·`fxpreview/check.js`)은 로컬 실행 불가** — M7/Q57 검수 환경에서 재실행 확인 요청. | **부분 확인 (Node 미설치 명시)** |

#### 실행 명령 원문 결과
```text
$ uv run --no-project --with pillow python tools/world/export_v2.py --check
ok   js\worlds\v2.js
ok   js\worlds\v2_map.js

$ capture_a5.py before -> after (1280x800, 동일 fixture_save.json)
[before] first load ready in 1.90s / console/runtime errors: 0
[after]  first load ready in 1.86s ~ 1.90s / console/runtime errors: 0

$ verify_a5.py (Chrome CDP: 구 저장 복원 / 전투 리플레이·보고서 / 390px 모바일 / Art 폴백)
1. OLD_SAVE: {"key": "pixel-guild-save-v4", "day": 1, "gold": 1356, "rep": 120, "companies": 1, "members": 6, "readyPill": " 출격 가능 1/1", "hudCards": 4}
2. LIVE_BATTLE_REPORT: {"ok": true, "activeMissions": 1, "steps": 2, "day": 3, "modalSeen": true, "battleCanvasSeen": true, "reportSeen": true}
3. MOBILE_390: 9개 탭 전부 scrollW: 390, clientW: 390
4. FALLBACK_NO_ART: 9개 탭 전부 정상 렌더 (TOTAL_ERRORS: 0)
```

### 4. 검수 요청 질문 (M7 · Q57 판단 부탁)
1. **2열 `.guild-hero` 배너 크기·비율**: 현재 `512px`(주점) + `1fr`(4칸 현황판+소식줄) 조합으로 세로를 줄여 용병단/의뢰가 바로 보이게 했습니다. 주점 캔버스를 더 넓히거나(예: 600px), 반대로 탭 전환 시 배너를 접을 수 있는 토글이 필요할까요?
2. **의뢰 카드 「세력 분쟁」 대표 아이콘**: 현재 적 세력의 128px 문장(`factionCrest(c.target)`)을 쓰고 있습니다(예: 북부 상대 의뢰 → 겨울 헌장 두루마리 문장). 기존 병사 픽셀 도트 대비 일관성은 크게 올라갔지만, 북부 의뢰가 여러 건일 때 문장이 반복됩니다. 그대로 문장으로 확정할지, 의뢰 유형(`방첩`·`방어전`·`습격` 등) 아이콘을 섞을지 의견 부탁합니다.
3. **고정 상단바와 탭 바 스크롤 관계**: 현재 `.topbar`만 `position: sticky`로 고정하고 `.tabs`는 함께 스크롤됩니다(모바일 2줄 래핑 시 겹침 방지). 데스크톱에서만 `.tabs`도 함께 고정하는 편이 탭 전환에 더 유리할까요, 아니면 화면 세로 여유를 위해 현재처럼 `.topbar`만 고정이 나을까요?
4. **초안 아틀라스 4종 최종 다듬기(A6) 우선순위**: 현재 4종(`facility_icons`, `item_icons`, `ui_icons`, `trait_icons`)은 깔끔한 기하/벡터 기반 초안입니다. A6 확정 단계에서 기존 128px 상징물(`class_emblems`·`enemy_emblems`)의 회화적 질감에 맞춰 다시 그릴 우선순위를 `시설 7 → 장비 14 → 공통 UI 14 → 특성 8` 순으로 잡으면 될지 확인 부탁합니다.

## A5 — REVIEW
- 브랜치: `agent/antigravity`
- 방향 문서: `docs/agents/reports/antigravity/a5/direction.md`
- 전·후 스크린샷(10화면 20장, 1280×800): `docs/agents/reports/antigravity/a5/01_starter_{before,after}.png` ~ `10_merc_modal_{before,after}.png`
- 자체 점검: 계획서 §3 1~5 통과(콘솔 0건, 로딩 1.86~1.90s, 구 저장·전투 리플레이·390px 모바일·폴백 통과), 6 결정성(`export_v2.py --check` 통과, 게임 규칙 파일 0건 수정; Node 미설치 환경으로 시뮬 6종은 M7/Q57 재실행 요청).
- 상태: push 완료 후 **대기** (Claude M7 + GPT Q57 검수 결론 대기).

---

## A7-lore-captains-heroes — 2026-12-04

> 기준 커밋: `origin/claude/dot-fantasy-management-game-saupju` `a62f204`. 글만 작성 (`js/`·`docs/world_v2/` 미수정).
> 전문: `docs/agents/reports/antigravity/a7/captains_lore.md` (1 어긋남 표 44건 → 2 46명 인물 설정표 → 3 새 대장 6명 분량 비교 및 보강 대사 초안).

### 요약
- **발견한 고칠 곳: 총 44건**
  - 스포일러 누설 · 연표/세계 법칙 충돌 · 인물 내 모순: **14건**
  - 정본 표기 불일치 · 호칭 · 시제 · 화기 표현: **10건**
  - 옛 대륙(13지방) 영지 키 잔재 및 v2 전용 영지 미연결: **15건** (`js/world.js` `installWorld`가 스토리 영지를 재매핑하지 않아 그대로 노출됨)
  - 새 대장 6명 갈림길(3:3) 맞수 언급 · 지리 동선 보강 권장: **5건**
- **새 대장 6명 분량 집계**: 기존 영입 대장 24명과 **장 수(2장)·대사 줄 수(7줄)** 완전 동일(글자 수는 새 6명 평균 ~497자로 기존 ~373자보다 풍부). 다만 먼저 들어온 4명(`purifier`·`censer`·`mooncaller`·`rootkeeper`)은 3:3 갈림길 맞수 진영 언급이 비어 있어 `intro` 보강 및 `depart`(맞수 합류로 떠날 때 1줄) 초안을 함께 제안했다.

### 가장 심한 5개
1. **`js/content.js:789` 우르그(`titan`) `intro` — `SPOILERS.md` #6 직접 누설**: 1장(`story:titan:0`) 완료 전에 `거인의 피를 이은 부족은 이제 나 하나다`를 먼저 밝혀 버린다.
2. **`js/content.js:280` 아스텔(`astel`) 2장 `before` — `SPOILERS.md` #9 조기 단정**: 2장 완료(`story:astel:1`) 전 금지인 「교단 심문관의 마탑 방화」를 2장 시작 전 대사에서 스승 노트에 적혀 있다고 확정한다.
3. **`js/content.js:159-161` 세라핀(`seraphine`) 1장 — `AR 412` 수도원 침몰 연표 충돌**: 591년 전 이미 늪에 잠긴 `가라앉은 수도원`(`mist`)에 현재 역병이 돌고 살아 있는 `수도원장님`이 묵주를 준 것처럼 서술된다.
4. **`js/content.js:771-772` 루치아(`lightbearer`) 2장 & `js/content.js:607,609` 모르데카이(`demonhunter`) 1·2장 — 봉인 연표 및 마족/언데드 분리 충돌**: 봉인의 해(AR -15)부터 있던 `검은 제단`을 새로 세워진 것처럼 말하고, 안개 늪 마계의 문(마왕군)과 서리 협곡 서리 무덤(망자 군단)이 세계 1처럼 섞여 있다.
5. **`js/classes.js:354,360,500` & `js/content.js:536-537` — 인물 설정·성별·배경 직접 충돌**: 엘리노어(`saintknight`)를 남성 대명사(`그가`)로 표기, 카토(`liberator`) 직업 설명을 그롬과 겹치는 `투기장`으로 오기, 활 한 자루뿐이라던 마리솔(`marisol`)에게 `권총 사격`/`포격 지원` 부여, 세렌 부두 두목 모로(`shadowlord`)가 아스트라 왕국 `왕도 빈민가`를 「내 구역」이라 부름.

## A7 — REVIEW
- 납품 파일: `docs/agents/reports/antigravity/a7/captains_lore.md`, `docs/agents/reports/antigravity.md` (`## A7-lore-captains-heroes`).
- 코드·정본 수정 없음(`js/`·`docs/world_v2/` 미수정).
- 다음 차례: `A6-ui-renewal-polish` (코드 고침 먼저 진행).

---

## A6-ui-renewal-polish (1차: 코드·CSS 다듬기) — 2026-12-04

> 기준: `docs/plans/2026-12-04_ui_renewal.md` **§5 결론** (M7 × GPT Q57 대조).
> 변경 파일(계획서 §4 범위 엄수, 게임 규칙 파일 수정 0건): `index.html`, `css/style.css`, `js/ui.js`, `js/ui-tabs.js`, `js/map.js`, `js/battle_symbols.js`.
> 전·후 스크린샷(1280×800, 10화면 20장): `docs/agents/reports/antigravity/a6/01_starter_{before,after}.png` ~ `10_merc_modal_{before,after}.png`.
> *(※ 2차 아이콘 회화풍 다시 그리기 — 시설 7종 필수 → 장비 14 → 공통 UI 14 → 특성 8 — 는 `image-generator` HTTP 429 한도 리셋 대기 중이라 코드 다듬기를 먼저 납품한다.)*

### 1. 계획서 §5 항목별 처리 결과

| §5 # | 항목 | 결과 | 변경 내용 |
|---|---|---|---|
| **1** | 출격 알약 「null」 제거 | **고침** | `js/ui.js`: `uiIcon`에 폴백 글자(`⚔`/`⚑`/`⚠`) 전달 + `.filter(Boolean)`으로 `null` 텍스트 노출 차단. |
| **2** | 소식줄 `#ticker` 잘림 | **고침** | `index.html`·`css/style.css`·`js/ui.js`: 기본 2줄·경고(`.bad`/`.event`) 무제한 줄바꿈, `title` 전문 부여, 우측 `일지` 바로가기 버튼(`#ticker-log-btn`) 추가. |
| **3** | 새 11px 글자 → 12px | **고침** | `css/style.css`: `.hud-stat-sub`, `.hud-ticker-label`, `.rank-prog .small` 모두 `12px` 상향 (`.rank-prog` 폭 `168px`로 1줄 유지). |
| **4** | 고정 상단바 초점 가림 | **고침** | `css/style.css`·`js/ui.js`: `ResizeObserver`로 `.topbar` 높이를 `--topbar-h`에 실시간 반영, `html { scroll-padding-top }`·`.panel { scroll-margin-top }` 적용 + `focusin`·`restoreFocus`에서 상단바 아래로 자동 스크롤 보정. |
| **5** | 길드 배너 유지 | **유지** | 2열 배너 유지, 접기 토글 없음. |
| **6·9** | 시설 7종 회화풍 다시 그리기 | **대기 (429 한도)** | 그림 생성 한도 리셋 직후 시설 7종부터 회화풍으로 다시 그려 `review/a6_icons_at_size.png`와 함께 2차 납품 예정. *(합치기 전 필수 항목이므로 아직 최종 합치기 대기 상태 명시.)* |
| **7** | 출격 알약 뜻·이동 탭 | **고침** | `js/ui.js`: 직속 대기(`ownReady`) + 외부 계약단 대기(`extReady = Game.extCompanies()`) 모두 계산해 분리 표기(`외부 대기 1 (직속 0/1)` 등). 출격 가능 시 클릭하면 **`의뢰` 탭**, 아니면 `용병단` 탭으로 이동. |
| **8** | 주점 캔버스 잘림 제거 | **고침** | `css/style.css`: `object-fit: cover` 제거 → `.guild-hero` 좌열 `514px`(테두리 2px 포함), `#scene` 정확 `512×192`(`object-fit: contain`)로 양옆 잘림 제거. |
| **10** | 전투 연출 중 HUD 미리보기 | **고침** | `js/ui.js`: `unseenQuest` 동안 `lastHudSnap` 유지(새로고침 직후 스냅샷 없을 때는 중립 「전투 보고 대기」 표시)해 결과 전 부상·지출 변화 차단. |
| **11** | PNG 404 폴백 + `?v=` 캐시 | **고침** | `js/ui.js`: `Art.image(artId)` 실로드 확인 + `Art.img(artId).src`(`?v=` 해시) 개별 로드 검증으로 PNG 404 시 즉시 기존 코드 스프라이트/기호 폴백(`#gold-icon`/`#rep-icon`도 `replaceChildren`으로 실시간 승격·폴백). |
| **12** | 장비 등급·빈 칸 대비 (CSS) | **고침 (CSS 완료 / 그림 대기)** | `css/style.css`: `.tier-ic-1~5`·`.item-row.tier-1~5 .item-icon`·`.slot.tier-1~5` 등급 테두리·색조 복구, `.slot-ic-empty` 밝기·대비 상향(`filter: brightness(2.25) contrast(1.25)`). 칼/단검 실루엣 분리는 2차 아이콘 재작업 때 반영. |
| **13** | 세력 문장 계단 축소 | **고침** | `css/style.css`·`js/ui.js`: `.atlas-ic.flag { image-rendering: auto }` 추가, 소형 세력 문장 `16px → 18px`, 전쟁 줄 세력색 테두리(`.war-crest`) 추가. |

### 2. §5 「A6 에서 하면 좋은 것 (should)」 처리 목록
- **함**:
  - 소식줄·일지 첫 이모지(`⚔☠⚑🏛📜🪶🕊⚠🔒★`)를 렌더 시점에 `uiIcon`으로 변환(`renderRichText`, 규칙 파일 미수정), `ui-tabs.js` `✔`/`✘` → `✓`/`×`, `map.js:516` 툴팁 `🏛` → `[명소]`.
  - HUD 정산 합계 `Game.paydayTotal()` 사용, 오늘 마감 의뢰·최단 귀환·부족 금화 표시, 전원 출격 중일 때 `warn` 대신 `info` 색 적용, 정산 카드 이동 탭 `companies` 통일.
  - `BattleSym.KEYS` 공유로 `CRESTS`/`ENEMY_EMBLEMS`/`EMBLEMS` 중복 배열 제거, `battle_symbols.js:112` 낡은 주석 정리, 이름 없는 세력 문장·전쟁 줄·파견 대장/부관 칩에 `title`/`aria-label` 추가.
  - 전투 보고서 단원 카드(`.report-member`)·대화창(`.dialog-box`/`.dialog-portrait`)·직업 계통도 카드(`.tree-card`)에 새 흑요석·황동 카드 규칙 적용.
- **안 함 (보류/다음)**:
  - 모집소 직업 카드 상징물 ↔ 목록/계통도 도트 통일 (기존 128px 직업 상징물 vs 도트 초상 선택은 M7/Q57 2차 확인 시 결정).
  - 아이콘 4종 회화풍 다시 그리기 (429 한도 해제 뒤 진행).

### 3. 확인 결과 (Q57 3건 · M7 2건 · 계획서 §3)
- **Q57 재현 ① (직속 전원 부상 + 외부단 대기)**: `ready-pill` = `"외부 대기 1 (직속 0/1)"` (`ready-pill ok`), 클릭 시 `contracts` 탭 이동 — **통과**.
- **Q57 재현 ② (의뢰 탭 깊은 스크롤 후 첫 파견 초점)**: `btnTop=359 >= topbarBottom=64`, `elementFromPoint = BUTTON.btn` — **통과**.
- **Q57 재현 ③ (긴 금화·주급 경고 소식줄)**: 잘림 0(`scrollH === clientH`), `title` 전문 포함, `일지` 버튼 클릭 시 `log` 탭 이동 — **통과**.
- **M7 재현 ① (`Art.has=()=>false` 및 `assets/art/ui/*.png` 404)**: 양쪽 모두 알약에 `"null"` 없음, 금화·명성·시설 7종 모두 코드 도트(`canvas.icon`)로 정상 폴백, JS 오류 0건 — **통과**.
- **M7 재현 ② (전투 연출 중 HUD 스포일러)**: `battleSeen=true`, 연출 중 HUD 텍스트 변동 0(`unchangedDuringBattle=true`) — **통과**.
- **수치·안정·결정성**: 주점 `512×192`(`object-fit: contain`), 폰트 `12px`, `.atlas-ic.flag` `image-rendering: auto`, `?v=` 해시 주소 확인, 첫 로딩 `0.56s`, 콘솔 오류 **0건**, 모바일 390px 가로 넘침 **0px**, `tools/world/export_v2.py --check` 통과(`v2.js`, `v2_map.js` ok), 게임 규칙 파일 수정 **0건**. *(Node 미설치 PC — 결정성 시뮬 6종은 총괄이 돌림.)*

## A6 — PARTIAL REVIEW (코드 다듬기 완료 · 시설 7종 회화풍 재작업 대기)
- §5 코드·CSS 필수 항목(1–4, 7, 8, 10, 11, 12 CSS, 13)과 Q57·M7 재현 전 항목 통과.
- §5 #9 **시설 7종 회화풍 다시 그리기**는 `image-generator` 429 한도 해제 직후 2차 커밋으로 올린 뒤 최종 `## A6 — REVIEW` 보고 예정.
- 다음 차례(한도 해제 대기 중): `A8-lore-whisper-heroes` (글만).

---

## A8-lore-whisper-heroes — 2026-12-04

> 기준 커밋: `origin/claude/dot-fantasy-management-game-saupju` `a62f204`. 글만 작성 (`js/`·`docs/world_v2/` 미수정).
> 전문: `docs/agents/reports/antigravity/a8/whisper_heroes.md`.

### 요약
1. **봉인의 속삭임 영웅 5명 인물 글·대사**: 브란트(`맹약의 불`), 오르텐(`가라앉은 수도원`), 에이리크(`검은 제단`), 리샤엘(`세계수 그루터기`), 볼크(`종탑 암초`) 각 ~720–740자 인물 글 + 말버릇 + 전투 전 2개 + 꺾였을 때 1개 + 속삭임 끊긴 뒤 합류 대화 4줄(`recruit.after` 형식, 제안) 작성. 모두 정본 랜드마크와 연결하고 `SPOILERS.md` 경계 준수.
2. **`tiebreaker.news` 소식 문장 점검 (`js/worlds/v2.js:374`)**:
   - **주요 고칠 곳**: `recruit.before`의 남성 대명사 고정(`그가` → 여성 부장 대장에도 출력, 성별 중립안 제시), `recruit.after`의 반말 고정(존댓말 대장 충돌, 중립안 제시), `그 진영의 속삭임이…` 7곳 반복 완화, `fire.foot`의 `{f:이/가}` 3회 중복 및 `fire.declare` 대상 표기 명확화, `fire.text` 수치 직설 표현(`두 배` → `갑절`) 완화. (조사 `{key:은/는}`·`{key:이/가}`·`{key:을/를}` 문법 자체와 `SPOILERS.md` #4 `산의 문` 분리는 정상 확인.)
3. **재앙·재해 수장 6명 한마디**: 망자왕 할바르·썩은 뿌리 모르그라스·가라앉은 왕 탈라쿤·천 개의 침 여왕 사하르·거인왕 고르무드·이름 없는 별의 그림자 — 각 깨어날 때 소식·전투 전·쓰러질 때 3문장씩 작성(`v2.js` 기존 `rise`와 비겹침, 숨은 진실 미노출).

## A8 — REVIEW
- 납품 파일: `docs/agents/reports/antigravity/a8/whisper_heroes.md`, `docs/agents/reports/antigravity.md` (`## A8-lore-whisper-heroes`).
- 코드·정본 수정 없음(`js/`·`docs/world_v2/` 미수정).
- 남은 일감(`A3 FIX` 레오폴트 초상화, `A4` 상징물 11칸, `A6` 시설 7종 회화풍 재작업)은 모두 `image-generator` HTTP 429 한도 해제 뒤 이어서 진행 예정.

---

## A6-ui-renewal-polish (2차: Q60 FIX + 회화풍 UI 아이콘 4종 완성) — 2026-12-05

> 기준: `origin/claude/dot-fantasy-management-game-saupju` `ba63347` 병합 완료 + `docs/agents/tasks/A6-ui-renewal-polish.md` **THIS ROUND (GPT Q60 FIX)** + 계획서 **§5 #6·#9·#12**.
> 변경 파일(계획서 §4 범위 엄수, 게임 규칙 파일 수정 0건): `js/ui.js`, `js/ui-tabs.js`, `assets/art/ui/{facility_icons,item_icons,ui_icons,trait_icons}.png`, `docs/agents/reports/antigravity/a6/*`, `docs/agents/reports/antigravity.md`.

### 1. GPT Q60 FIX — 출격 알약·HUD 파견 가능 판정 통일
- `js/ui.js`에 공용 helper **`contractReadyCompanies(c)`** 추가 및 `UI.h`로 내보내어, `js/ui-tabs.js` `contractCard(c)`의 `free`와 `js/ui.js` `renderTop()`의 출격 알약(`#ready-pill`)·HUD(`#guild-hud-grid`)가 **완전히 동일한 판정**(`!co.missionId && (co.own ? Game.availableMembers(co).length > 0 : !Game.extRefusal(co, c))`)을 공유하도록 통일했다.
- 게시된 의뢰 중 수락 가능한 팀이 하나라도 있는 의뢰 수(`dispatchableContracts`)가 `0`이면 대기 중인 외부단이 있더라도 알약을 초록(`ok`)·「출격 가능」·`contracts` 이동으로 띄우지 않고, 비초록(`warn`) **`대기 중 · 맡을 의뢰 없음`**으로 표시하며 클릭 시 **`companies` 탭**으로 이동한다. HUD 의뢰 카드 보조 문구도 **`대기 중이나 맡을 수 있는 의뢰 없음`**으로 맞췄다.
- 주점 캔버스는 Q60 확정(`512×192`, `object-fit: contain`, 비율 유지·잘림 없음) 그대로 유지했다.

### 2. 회화풍 UI 아이콘 4종 전면 재제작 (반투명 가장자리 0px · 실크기 검수)
기존 128px 상징물(`class_emblems.png`: 반투명 0px, 순검정 비율 0.0040)과 톤·알파 규격을 맞춘 회화풍 128px 아틀라스 4종을 모두 교체했다(필수 시설 7종 포함 4종 전체 완성, 굵은 검은 벡터 외곽선·반투명 가장자리 0px, 기존 캐릭터 상징물 재사용 0건):
1. **`assets/art/ui/facility_icons.png`** (896×128, 7×1, `semi=0`, `near_black=0.0074`): 숙소(나무 침대+등불), 병영(교차 도끼창+투구), 훈련장(짚 허수아비+목검), 의무실(돌 절구+약병+약초), 모집소(맥주잔+주점 등불), 정보망(밀랍 봉인 의뢰판+깃펜), 대장간(타오르는 화덕+망치·집게).
2. **`assets/art/ui/item_icons.png`** (896×256, 7×2, `semi=0`, `near_black=0.0099`): 검·활(시위 보존)·지팡이·곡날 단검(검과 실루엣 완전 분리)·철퇴·판금·가죽·로브·반지·아뮬렛·약초 11종 회화풍 + 빈 칸 3종(`slot_weapon`·`slot_armor`·`slot_trinket`) 고대비 단색 실루엣(`#9a90a6`/`#b0a6bc`, `#16121b` 대비 >5:1).
3. **`assets/art/ui/ui_icons.png`** (896×256, 7×2, `semi=0`, `near_black=0.0032`): 금화·별·해골·교차검·왕관·부관 방패·명소 기둥·깃털·지부 깃발·두루마리·자물쇠·경고·승급 꺾쇠·부상 붕대/약병 14종.
4. **`assets/art/ui/trait_icons.png`** (896×256, 7×2, `semi=0`, `near_black=0.0016`): 용맹(사자)·강골(둥근 방패)·행운(주사위)·천재(천체의 나침반 반지)·탐욕(금화 주머니)·성실(모래시계)·겁쟁이(날개 장화)·게으름(베개·수면모) 8종.
- 실크기 축소 비교 시트: **`docs/agents/reports/antigravity/a6/a6_icons_at_size.png`** (38·32·20·14px 어두운 패널 위 `class_emblems`와 나란히 대조) + 갱신된 10화면 스크린샷 **`docs/agents/reports/antigravity/a6/01_starter_after.png` ~ `10_merc_modal_after.png`** 육안 검수 완료.

### 3. 최종 검증 결과 (Chrome 1280×800 + 390px + `export_v2.py --check`)
- **Q60 재현 (외부단 전원 거부 → 충성도 75 해제)**:
  - D1 직속 전원 부상 + 외부단(`disposition:'faction', sympathy:'crown', loyalty:45`) + 왕국 대상 의뢰 1건만: `refusal45=true`, 활성 파견 버튼 **0건**, 알약 `ready-pill warn` **`대기 중 · 맡을 의뢰 없음`** → 클릭 시 **`companies`**, HUD 보조 문구 **`대기 중이나 맡을 수 있는 의뢰 없음`** — **통과**.
  - 충성도만 **`75`**로 변경: `refusal75=false`, 활성 파견 버튼 **1건**, 알약 `ready-pill ok` **`외부 대기 1 (직속 0/1)`** → 클릭 시 **`contracts`**, HUD 보조 문구 **`수락 가능 1건 · 의뢰 탭에서 파견`** — **통과**.
- **Q57 재현 3건 재확인**: ① 외부단 수락 가능 시 `ready-pill ok` + `contracts` 이동 **통과**, ② 의뢰 탭 깊은 스크롤 후 첫 파견 버튼 초점 `btnTop=359 >= topbarBottom=64` **통과**, ③ 긴 경고 소식줄 잘림 0 + `일지` 이동 **통과**.
- **M7 재현 2건 재확인**: ① `Art.has=()=>false` 및 `assets/art/ui/*.png` 404 모두 `null` 텍스트 0·코드 도트 폴백 7/7 정상, ② 전투 연출 중 HUD 스포일러 0(`unchangedDuringBattle=true`) — **통과**.
- **수치·안정·결정성**: 주점 `512×192`(`object-fit: contain`), 폰트 `12px`, `?v=` 캐시 주소, 첫 로딩 `0.57s`, 콘솔/런타임 오류 **0건**(404 테스트 포함), 모바일 390px 가로 넘침 **0px**, `tools/world/export_v2.py --check` 통과(`v2.js`·`v2_map.js` ok), 게임 규칙 파일 수정 **0건**. *(Node 미설치 PC — 결정성 시뮬 6종은 총괄이 돌림.)*

## A6 — REVIEW
- 브랜치: `agent/antigravity`
- 내용: GPT Q60 FIX(출격 알약·HUD·의뢰 카드 파견 가능 판정 단일 helper 통일) + 회화풍 128px UI 아이콘 아틀라스 4종 전체 완성(시설 7·장비 14·공통 UI 14·특성 8, 반투명 가장자리 0px) + 실크기 검수 시트(`docs/agents/reports/antigravity/a6/a6_icons_at_size.png`) + 10화면 스크린샷 갱신.
- 검증: Q60·Q57 3건·M7 2건·390px 모바일·`export_v2.py --check` 모두 통과, 콘솔 오류 0건, 게임 규칙 파일 수정 0건(결정성 시뮬 6종은 총괄이 돌림).
- *(참고: 선행 아트 일감 `A3 FIX` 레오폴트 v2 초상화 및 `A4` 신규 문장 11종은 별도 `art-inbox` 브랜치 `afdb2a2`로 납품 완료.)*

---

## A9-lore-four-kings — 2026-12-05

> 기준 커밋: `origin/claude/dot-fantasy-management-game-saupju` `27801ae`. 글만 작성 (`js/`·`docs/world_v2/` 미수정).
> 전문: `docs/agents/reports/antigravity/a9/four_kings.md`.

### 요약 및 정본 대조 메모
- **간부 20명 (재앙 5 × 자리 4: 선봉·맹장·주술·사냥꾼)**:
  - **그림 선택**: 각 재앙의 정본 괴물 목록(`A9-lore-four-kings.md` 표) 안에서만 선택 — `beasts`(가고일·숲 트롤·와이번·하피), `demons`(데스 나이트·마족 전사·리치의 망령·지옥견), `dead`(데스 나이트·구울·얼음 리치·서리 망령), `blight`(뒤틀린 나무정령·숲 트롤·포자 괴물·거대 거미), `deep`(심해 어인·바다뱀·세이렌·익사자). 특히 `blight`·`deep`는 기존 코드 가칭(`가고일`·`와이번`·`서리 망령`) 대신 해당 재앙 괴물 목록과 정합하는 그림으로 맞췄다.
  - **정본·결사 연결**: 다섯 결사(잿불 사도회·검은 서약단·백골 결사·시든 잎 회·심연 합창단)의 `factions.md:314-362` 의례·표어·활동 영지(잿불 요람·와이번 절벽·가라앉은 수도원·순례자의 둑길·서리 협곡 검은 제단·성당 묘지 언덕·이끼 낀 폐허·밀렵꾼 숲·종탑 암초·난파선 군도)와 직접 이었다.
  - **정본 대조로 걸러 낸 것**: 초안 `dead / 4 사냥꾼` 이름 `헬가`가 기존 코드 이름과 겹쳐 `시그룬`으로 변경; 칭호 4건을 엄격한 `○○의 △△` 꼴(≤8자)로 다듬음; 봉인의 속삭임 영웅 5명(브란트·오르텐·에이리크·리샤엘·볼크) 제외; `SPOILERS.md` 해금 전 숨은 진실(뿌리 자리·마탑 방화·대신관 서재 인장·종지기 비밀 예산·하늘의 문 귀환 등) 노출 0건.
  - **규격 자동 검증 통과**: 20명 이름 중복 0건, 칭호 전부 `○○의 △△` ≤8자, 인물 글 306~364자(300~500자 범위), 한마디 80문장 전부 단문 ≤35자(40자 이내).
- **재앙 수장 5명 토벌전 한마디**: 간부 0명 합류 시작 1 · 간부 합류 시작 1 · 쓰러질 때 1씩 작성(A8 수장 한마디와 비겹침).
- **연출 글**: 「토벌대 집결」 카드 문장 4종(「모두 회복했다」·`{guild}`/`{name}` 반영), 대진표 머리 1줄, 쓰러뜨린 간부 재등장 없음 안내 1줄 포함.

## A9 — REVIEW
- 납품 파일: `docs/agents/reports/antigravity/a9/four_kings.md`, `docs/agents/reports/antigravity.md` (`## A9-lore-four-kings`).
- 코드·정본 수정 없음(`js/`·`docs/world_v2/` 미수정).
- 다음 차례: `A10-lore-hero-pool`.

---

## A10-lore-hero-pool — 2026-12-05

> 기준 커밋: `origin/claude/dot-fantasy-management-game-saupju` `27801ae`. 글만 작성 (`js/`·`docs/world_v2/` 미수정).
> 전문: `docs/agents/reports/antigravity/a10/hero_pool.md`.

### 요약
1. **새 영웅 10명 (`torbi`·`haida`·`morga`·`pio`·`isaac`·`belok`·`esben`·`ophil`·`ivan`·`kardin`)**:
   - 전원 `NAMES`(`js/data.js`)·기존 대장/영웅/보스·A9 사천왕과 이름 겹침 0건. 단 `morga`는 인근 `witchwood` 보스 `늪의 마녀 모르가나`와 혼동을 피하려 **`마르바`**로 개명 제안(코드 key `morga`·A12 파일명 `hero_morga.png` 유지). `이삭`은 `name: '이삭'`, 대사 화자 `'이삭 수사'`로 통일.
   - 10명 모두 겉모습 한 줄(`A12`·`HERO_POOL_CLASSES` 색과 정합), 모집 첫 대사 3줄, 3장 이야기(30장 전부 `v2.js` 정본 영지·유형 검증 통과, 모든 장 `before` 2줄·`after` 1~2줄, 기존 누락됐던 `esben`·`ivan`·`kardin` 포함 10명 전원 2장 또는 3장 2갈래 선택지 구비), 장비명과 분리된 전용 옵션명·지휘 보조명·개인 패시브명·`·극` 없는 고유 3장 강화 스킬명 작성.
2. **기존 영웅 7명 보상 이름 35개 전수 다듬기**:
   - 전용 옵션·지휘 보조·개인 패시브 21개 중 어색하거나 설정과 충돌하는 항목(`파문장의 인장 → 파문장의 성광`, `피 맛 단검 → 연쇄 암습`, `마력 역류 → 비전 연쇄`, `선장의 권총집 → 선장의 시선`, `약탈 본능 → 순풍의 기세`)만 `지금 → 고칠 글`로 제안하고 나머지는 유지.
   - 3장 강화 스킬 14개의 기계적 `·극` 접미사를 모두 고유 이름으로 교체(마리솔은 `intro` 「활 한 자루」 정합안 `쌍발 속사`/`불화살 일제사`와 화약 유지 대안 병기).
3. **마리솔·오스윈 3장 신설**:
   - `marisol` 3장 `새 배의 용골`(`wreckisles`, `hunt`, `바다뱀` — 2장 선택지 양쪽 모두와 자연스럽게 이어지며 붉은 돛/세렌 항로 2갈래 선택지 포함).
   - `oswin` 3장 `마지막 겨울 파수`(`frost`, `defense`, `데스 나이트` — 2장 진실 확인 이후 서리 협곡에서 옛 기사단 군기의 거취를 정하는 2갈래 선택지 포함).
   - `SPOILERS.md` 해금 전 숨은 진실 노출 0건.

## A10 — REVIEW
- 납품 파일: `docs/agents/reports/antigravity/a10/hero_pool.md`, `docs/agents/reports/antigravity.md` (`## A10-lore-hero-pool`).
- 코드·정본 수정 없음(`js/`·`docs/world_v2/` 미수정).
- 다음 차례: `A11-lore-calamity-monsters`.

---

## A11-lore-calamity-monsters — 2026-12-05

> 기준 커밋: `origin/claude/dot-fantasy-management-game-saupju` `27801ae`. 글만 작성 (`js/`·`docs/world_v2/` 미수정).
> 전문: `docs/agents/reports/antigravity/a11/calamity_monsters.md`.

### 요약
1. **에르덴 새 지역 보스 7종** (`wolfwood`·`graveyard`·`verna`·`harpyrock`·`mossruin`·`wyverncliff`·`saltflat`):
   - 고유 개체 이름·보상 장비명 부여: `잿빛 늑대왕 그레이모`(leather), `무덤지기 기사 알드릭`(plate), `운하 대점액 보글라스`(amulet), `폭풍 하피 여왕 칼리나`(bow), `고목 트롤 바르크룸`(mace), `붉은 와이번 어미 이그라`(staff), `소금 벌레 군주 카르막`(plate).
   - 의뢰 제목 7종 전부 16자 이내, 기존 코드·A9·A10과 이름 겹침 0건.
   - 7종 모두 주인 세력 멸망·재앙 점령 뒤에도 자연스럽도록 나루 짐꾼·묘지기·운하 뱃사람·어부·약초꾼·산길 길잡이·소금 대상 시점으로 `intro`/`outro` 작성.
2. **옛 재앙급 괴물 5종 정리** (`wheat`·`silverwood`·`mist`·`oasis`·`frost`):
   - `wheat`(`고블린 왕 그릭스`): 「왕국군은 국경 전쟁에 묶여」 제거 → 농민·나루터 일꾼 시점.
   - `silverwood`(`거미 여왕 아라크네아`) & `mist`(`늪의 마녀 모르가나`): 지도 실제 지명(`거미 골짜기`·`마녀의 가시덤불`) 반영 + 주민·나그네 시점으로 세력 멸망 대응.
   - `oasis`(`모래 폭군 사르칸`): 재해 「천 개의 침 여왕 사하르」가 잠든 동안 오아시스 교역로를 쥔 수컷 전갈로 관계 정리.
   - `frost`(`서리 거인 왕 위르겔`): 재해 「얼음 옥좌의 거인왕 고르무드」의 옛 선봉 장수로 관계 정리 + 의뢰 제목 `서리 협곡의 거인 선봉`(세력 멸망 뒤에도 성립).
   - `SPOILERS.md` 숨은 진실 노출 0건.

## A11 — REVIEW
- 납품 파일: `docs/agents/reports/antigravity/a11/calamity_monsters.md`, `docs/agents/reports/antigravity.md` (`## A11-lore-calamity-monsters`).
- 코드·정본 수정 없음(`js/`·`docs/world_v2/` 미수정).
- 다음 차례: `A12-new-hero-portraits-emblems` (견본만 — 초상 3장 + 상징물 3칸 + 화풍 메모).

---

## A17-succession-clarity-review — 2026-12-13

- **검수 대상 후보 SHA**: `de98d9a12ecd61359d54351db1ad618e85b96e73` (`agent/codex`)
- **참고 증거 SHA**: `4e038ce2d3e6ed87d9e05e556b581f5d9de68444` (`docs/agents/reports/codex.md`, `shots/C38/*.png`)
- **기준 SHA / 인계 지시**: `f30f9c69e36e5ba417f3ae00495ef3e63617458d` / `agent/dot-codex-handoff` `6a31e654`
- **게임 코드·그래픽·에셋 수정**: 없음(읽기 전용 독립 검수).
- **판정 요약**: **기능·정확성·저장 호환·무승계 대조 통과 / 문구 가독성·줄바꿈 고칠 점 2건(표시만, 전투 규칙 변경 제안 없음)**.

### 1. 통과한 점
1. **Codex 통제 사례(시드 `2`, 해시 `1535379965`) 390/1280 대조**:
   - `4e038ce2` 화면 4장(`base-390`, `candidate-390`, `base-1280`, `candidate-1280`) 대조: 후보에만 `6.55초 · 대리 부관 모건이 지휘를 이어받았습니다.` 1줄이 추가되었고, 390·1280 모두 1줄로 잘림 없이 표시됨. 보상·의욕·단원 상태(바렌 쓰러짐, 모건·시엘·실비아 생존)는 기준과 동일.
2. **원래 Q132 D8 사례(시드 `2609347330`, 해시 `1611885565`) 독립 재현 및 대조 (통제 사례와 분리)**:
   - Codex가 재현하지 못한 이유는 Q132의 스카우팅 세계 시드 `13231`이 `Stats.rng`가 아니라 LCG(`x = (Math.imul(x, 1664525) + 1013904223) >>> 0`)를 썼기 때문으로 확인됨.
   - LCG `13231`, 스카우팅 판(`PACE_RULES`/`UNIT_RULES`/`SCOUT_RULES` 켬), 바렌 + 대리 부관 볼드, `D1 #11 → D3 #13(D5 전투 시드 675171009) → D5 #15 → D7 #23(상업 지구 회담장 경호)` 경로로 **기준 `f30f9c69`와 후보 `de98d9a1` 모두에서 원본 D8(`seed 2609347330`, `hash 1611885565`, 10.50초 바렌 쓰러짐 → 10.55초 볼드 승계 → 10.60초 볼드 쓰러짐 → 12.45초 후퇴)을 정확히 재현**함.
   - `battle.successions` 1필드를 제외한 기준·후보 보고서 JSON 전체(해시·사기·의욕·보상·단원 결말·`mlog`·`mkey`·`wd`·`pool`)가 완전 일치(`json_equal_without_successions: true`).
   - D8 결과를 `reportSlot = { item, stage: 'report' }` 상태로 저장한 뒤 페이지를 새로고침(전투 재생 없음)했을 때, 390×860과 1280×1000 모두에서 `10.55초 · 대리 부관 볼드가 지휘를 이어받았습니다.`가 그대로 표시됨.
   - **승계자 생존 오인 여부**: D8 화면에서 문구 자체는 승계 사실만 서술해 생존을 단정하지 않으며, 상단 요약(`볼드 쓰러짐 −19`), 사기 전환점(`11초 아군 사기 −19 (볼드 쓰러짐)`), 바로 아래 첫 단원 카드(`볼드 · 쓰러짐 · 부상량 2 · 9일차 복귀 예정`)로 볼드가 뒤이어 쓰러졌음을 확인할 수 있음. `대리 부관`/`정식 부관` + 2~3자 이름은 390/1280 모두 1줄(`overflowX: false`).
3. **승계 없는 대조·옛 저장·역할 구별 독립 확인**:
   - **무승계 대조(D5 `#13 북부가 노리는 가도 여관 방어`, 시드 `675171009`, 해시 `2907466961`)**: 기준·후보 JSON 완전 일치, `battle.successions` 미생성, 390/1280 화면 0줄.
   - **옛 저장 호환**: D8 저장에서 `battle.successions`를 제거해 후보에서 새로고침했을 때 0줄, JS 오류 0.
   - **역할·편 구별(`Battle.run` 격리 실행)**: `acting`(대리 부관) · `aide`(정식 부관) · `skill`(기사단 전법 계승자 — `heir`가 `aide`보다 우선) 모두 정확히 기록. 승계자 없는 편성 및 적 승계(`vs === 1`)는 `battle.successions`에 기록되지 않음. 굴림 모드(`r.battle` 없음)도 `successionRows(r.battle)`가 빈 배열을 반환함.

### 2. 고칠 점 및 위치 (표시·가독성만, 전투 규칙 변경 없음)
1. **[우선 — 시각 단위 불일치로 인한 시간 역전 혼동] `js/ui.js:1572` (`morSec`) 대 `js/ui.js:1601` (`x.t.toFixed(2)`)**:
   - 같은 결과 창에서 `사기 전환점`·`사기 흐름`·`전투 N초`는 모두 `morSec`(`Math.round(t)` 정수 초)을 쓰는 반면, 승계 줄만 소수 둘째 자리(`x.t.toFixed(2)`)를 씀.
   - 그 결과 **두 사례 모두에서 쓰러짐보다 승계가 앞선 시각처럼 읽히는 역전**이 생김:
     - 통제 시드 `2`: 위 줄 `7초 아군 사기 −9 (바렌 쓰러짐)`(6.50초 반올림) → 아래 줄 `6.55초 · 대리 부관 모건이 지휘를 이어받았습니다.` (`6.55초 < 7초`).
     - D8 시드 `2609347330`: 위 줄 `11초 (바렌 쓰러짐) → 11초 (볼드 쓰러짐)`(10.50초·10.60초 반올림) 및 `사기 흐름 (12초 아군 바닥 · 12초 아군 후퇴)` → 그 아래 `10.55초 · 대리 부관 볼드가 지휘를 이어받았습니다.` (`10.55초 < 11초`).
   - D8에서는 승계 줄이 `12초 아군 후퇴` 아래, `전투 결과: 질서 있게 후퇴` 바로 위에 놓여 처음 보는 플레이어가 시간 순서와 인과(승계 후 0.05초 만에 볼드도 쓰러졌고 남은 단원이 12초에 후퇴)를 한눈에 연결하기 어렵다. (C38 일감 예시 문구 `10.55초`를 그대로 따른 결과이므로, 표시 형식을 `morSec`으로 통일할지 소수 표기를 유지하고 배치·안내만 다듬을지는 도트 판단 영역.)
2. **[낮음 — 390px 어절 중간 줄바꿈] `js/ui.js:1598` (`roles.skill: '기사단 전법 계승자'`)**:
   - 390px(`w=322px`, `12px`)에서 `10.55초 · 기사단 전법 계승자 오스윈이 지휘를 이어받았` / `습니다.`로 마지막 어절이 잘려 2줄이 됨([skill-cand-390.png](shots/A17/skill-cand-390.png)). `대리 부관`·`정식 부관`은 1줄 유지. 역할명을 짧게 줄이거나 어절 단위 줄바꿈을 고려할 만함.

### 3. 범위 밖 코드 관찰 메모 (고침 요구 아님)
- 사천왕 최종 결전(`js/muster.js:520` `f.duels[i]`, `js/ui.js:1742`): 각개 전투 객체마다 `morRec(rec)`로 `successions`가 저장되지만, 보고서 UI는 `r.battle`(토벌전 또는 마지막 각개 전투)만 읽어 앞선 각개 전투의 승계는 표시되지 않음.
- 아군 2개 이상 부대 동시 참전(`js/morale.js:333` `if (vs === 0)`): 본대 외 아군 부대의 승계도 부대 이름 없이 같은 한 줄 형식으로 출력됨(격리 시험 `twoAlliedGroups`에서 확인).

### 4. 증거 및 확인 범위 구분
- **실제로 본 화면·실행 증거**:
  - Codex 통제 사례(`4e038ce2`, 시드 `2`·해시 `1535379965`): `docs/agents/reports/shots/C38/{base,candidate}-{390,1280}.png` 4장 육안 대조.
  - 본 검수 독립 재현 Q132 D8(시드 `2609347330`·해시 `1611885565`, 저장 후 재생 없이 새로고침): [D8 390 기준](shots/A17/d8-base-390.png) · [D8 390 후보](shots/A17/d8-cand-390.png) · [D8 1280 기준](shots/A17/d8-base-1280.png) · [D8 1280 후보](shots/A17/d8-cand-1280.png).
  - 무승계 대조·옛 저장·기술 승계자 390px 화면: [D5 무승계 대조](shots/A17/d5-control-cand-390.png) · [D8 옛 저장 호환](shots/A17/d8-oldsave-cand-390.png) · [기사단 전법 계승자 390 줄바꿈](shots/A17/skill-cand-390.png).
  - `js/morale.js`·`js/muster.js`·`js/ui.js` diff 및 `Battle.run` 역할별·적 승계·다부대 격리 실행.
- **미확인 사항**:
  - 실제 게임 흐름의 사천왕 최종 결전 각개 전투 화면, 같은 날 다건 귀환 묶음 창(`returnsReport`) 실제 캡처(코드상 `missionReport` 공용 호출만 확인), 부활(`reviveUnit`) 뒤 한 전투에서 2회 이상 승계하는 다중 줄 실제 화면, 전투 생방송 영상 자체(이번 검수는 결과 화면 및 재생 생략 복원 대상).

## A17 — REVIEW
- 보고: `docs/agents/reports/antigravity.md` (`## A17-succession-clarity-review`), 화면 증거 `docs/agents/reports/shots/A17/` 7장.
- 게임 코드·그래픽·에셋 수정 없음.

---

## A17-W1 — 2026-12-13

- **입력 자료(GitHub 자료만 사용, 재플레이 없음)**:
  - A17 실제 D8 검수 증거: `agent/antigravity` `adbca328` (`docs/agents/reports/antigravity.md#a17-succession-clarity-review--2026-12-13`)
  - C38 수정 요청서: `agent/dot-codex-handoff` `30d97069` (`docs/agents/tasks/C38-succession-result.md`)
- **작업 범위·제약**: C38 수정판 수령 시 적용할 **390px 합격 기준** 정리만 수행. 게임 코드·그래픽·에셋 무수정, 새로운 수정 후보의 합격 판정은 내리지 않음(새 후보 미수령 상태).

### 1. D8의 네 사건 순서와 표시 시각
- **시드 구별**:
  - **D8 세계 시드**: 스카우팅 판(`PACE_RULES`/`UNIT_RULES`/`SCOUT_RULES` 켬) **LCG `13231`** (`x = (Math.imul(x, 1664525) + 1013904223) >>> 0`), 바렌 + 대리 부관 볼드, `D1 #11 → D3 #13 → D5 #15 → D7 #23` (「상업 지구 회담장 경호」).
  - **D8 전투 시드 / 해시**: 전투 시드 **`2609347330`**, 판정 해시 **`1611885565`** (`f30f9c69` 고정 기준).
  - *(보조 대조 — Codex 통제 사례)*: 전투 시드 **`2`**, 해시 **`1535379965`** (`6.50초` 바렌 쓰러짐 → `6.55초` 대리 부관 모건 승계).
- **D8 네 사건의 실제 순서와 표시 시각**:
  1. `10.50초` — 바렌 쓰러짐
  2. `10.55초` — 대리 부관 볼드 지휘 승계
  3. `10.60초` — 볼드 쓰러짐
  4. `12.45초` — 아군 후퇴
- **세부 확인 요건**: 승계가 있는 전투에서는 정확한 시각이 이미 있는 관련 전환점과 승계 줄에 **같은 정밀도(소수 둘째 자리)**를 적용하고 **실제 시각 순서**대로 배치하며, 기록에 없는 시각을 임의로 만들어내지 않아야 함. (기존 `de98d9a1`에서 반올림 `11초`와 `10.55초`가 섞여 승계가 쓰러짐보다 앞선 것처럼 보이던 인과 역전 해소.)
- **통과 기준(1줄)**: 390px 결과 창에서 D8(`2609347330`)이 `10.50초 바렌 쓰러짐 → 10.55초 볼드 승계 → 10.60초 볼드 쓰러짐 → 12.45초 후퇴` 순으로 동일 정밀도·역전 없이 읽히고, 통제 시드 `2`에서도 `6.50초 → 6.55초` 순서가 유지되며 없는 시각을 생성하지 않으면 통과.

### 2. 390px에서 허용되는 줄바꿈과 실패 예시
- **대상**: 390px(`w=322px`, `12px`) 결과 창 승계 줄 — 특히 `roles.skill`(`기사단 전법 계승자`)과 기존 `대리 부관`·`정식 부관` 및 1280px 대조.
- **허용되는 줄바꿈**:
  - 1줄로 잘림 없이 들어가거나(예: 역할명 조정 등으로 1줄 유지),
  - 2줄이 되더라도 **띄어쓰기(어절) 경계**에서만 자연스럽게 줄바꿈되고 가로 넘침(`overflowX: false`)·가림이 없는 경우 (예: `10.55초 · 기사단 전법 계승자 오스윈이` / `지휘를 이어받았습니다.`).
  - `대리 부관`·`정식 부관` 및 1280px 화면은 기존 1줄 표시와 의미를 그대로 유지.
- **실패 예시**:
  - `10.55초 · 기사단 전법 계승자 오스윈이 지휘를 이어받았` / `습니다.` 처럼 마지막 어절(단어) 중간이 잘려 다음 줄로 떨어지는 경우 (`de98d9a1` `shots/A17/skill-cand-390.png` 재현 결함).
  - 390px에서 가로 스크롤/넘침(`overflowX: true`) 또는 말줄임으로 역할·이름·승계 사실이 잘리는 경우, 또는 1280px·일반/대리 부관의 기존 뜻이 훼손되는 경우.
- **통과 기준(1줄)**: 390px에서 `기사단 전법 계승자` 줄이 어절 중간 잘림·가로 넘침 없이 1줄 또는 어절 단위 2줄로 읽히고, 1280px 및 `대리 부관`·`정식 부관`의 기존 뜻과 1줄 표시가 유지되면 통과.

### 3. 승계 기록 없는 구형 세이브 대조
- **대상**:
  - **구형 세이브 대조**: D8 저장(`reportSlot = { item, stage: 'report' }`)에서 `battle.successions` 필드를 제거한 뒤 새로고침(전투 재생 생략)으로 결과 창을 연 화면.
  - **함께 볼 무승계 대조**: D5 `#13 북부가 노리는 가도 여관 방어`(전투 시드 `675171009`, 해시 `2907466961`) 및 굴림 모드(`r.battle` 없음).
- **기대 동작**: 승계 줄 0줄(거짓 승계 문구·빈 블록 미생성), JS 콘솔 오류 0건, 기존 사기 전환점·결과 표시가 깨지지 않음. 반대로 `battle.successions`가 있는 정상 D8 저장을 재생 생략·새로고침으로 열면 승계 줄과 정렬된 시각이 그대로 복원됨.
- **통과 기준(1줄)**: `battle.successions`가 없는 구형 D8 세이브와 무승계 전투(D5 `675171009`)를 390px에서 재생 생략·새로고침으로 열었을 때 승계 줄 0줄·JS 오류 0건·기존 화면 유지가 확인되면 통과.

### 4. 보고서로 확인한 것 vs 수정 후보가 올라와야 확인할 것
- **보고서(`adbca328`, `30d97069`)로 이미 확인한 것**:
  - D8 재현 경로(세계 시드 LCG `13231` vs 전투 시드 `2609347330`, 해시 `1611885565`)와 네 사건의 실제 시각(`10.50` / `10.55` / `10.60` / `12.45`), 통제 시드 `2`의 시각(`6.50` / `6.55`).
  - 이전 후보 `de98d9a1`에서 기능·판정·해시(`json_equal_without_successions: true`)·D5 무승계(`675171009`)·`battle.successions` 제거 구형 세이브(0줄)가 통과했고, 화면 결함 2건(반올림 `11초` vs `10.55초` 시간 역전, 390px `기사단 전법 계승자` `이어받았`/`습니다.` 어절 중간 잘림)만 남았던 사실.
- **C38 새 수정 후보가 올라와야 확인할 것 (현재 미확인 · 판정 보류)**:
  - 새 후보 SHA의 실제 390px/1280px D8(`2609347330`) 및 통제 시드 `2` 결과 화면에서 4사건 순서·동일 정밀도 시각·없는 시각 미생성 여부.
  - 새 후보의 390px `기사단 전법 계승자` 실제 렌더링(어절 중간 잘림 해소·`overflowX: false`) 및 1280px·`대리 부관`/`정식 부관` 유지 여부.
  - 새 후보에서의 D8 저장 후 재생 생략·새로고침, `battle.successions` 제거 구형 세이브 대조, D5 무승계(`675171009`) 대조, 저장 형식·전투 엔진·판정·사기·의욕 무변경 회귀 확인.

## A17-W1 — REVIEW
- 보고: `docs/agents/reports/antigravity.md` (`## A17-W1 — 2026-12-13`).
- 게임 코드·그래픽·에셋 수정 없음. 새로운 수정 후보의 합격 판정 없음(기준 정리만 완료).

---

## A17-W2 — REVIEW

- **검수 대상 후보 SHA**: `e08cdb3e0b5122c53171edc48209777382b57cf2` (`agent/codex`)
- **참고 문서**: Codex 수정 보고 `2cc9416b` (`docs/agents/reports/codex.md#c38-a17-fix--review-2026-12-13`), A17-W1 합격 기준 `b95675c8` (`## A17-W1 — 2026-12-13`)
- **게임 코드·그래픽·에셋·정본 수정**: 없음(분리 worktree에서 읽기 전용 독립 검수).
- **판정**: **PASS** (A17-W1 합격 기준 ① D8 4사건 순서·정밀도 ② 390px 기술 승계 어절 줄바꿈·넘침 및 1280/부관 유지 ③ 구형 세이브·무승계 대조 모두 독립 Chrome 실화면에서 충족).

### 1. 독립 재현 및 실화면 확인 근거 (`e08cdb3e` 분리 worktree + 로컬 Chrome)
1. **D8 원본 독립 재현 (390×860 · 1280×1000, 저장 후 재생 생략 새로고침)**:
   - **재현 조건**: 스카우팅 판(`unitRule: 2`, `paceRule: 8`, `scoutRule: 1`), 세계 시드 **LCG `13231`**, 바렌 + 대리 부관 볼드, `D1 #11(왕국 군수 창고 방화) → D3 #13(북부가 노리는 가도 여관 방어) → D5 #15(룬석 갱도 봉인 강화) → D7 #23(상업 지구 회담장 경호)`.
   - **확인된 판정**: D8 전투 해시 **`1611885565`**(`t: 12.45`, `end: 'retreat'`, `battle.successions: [{ s: 0, t: 10.55, id: 1, name: '볼드', role: 'acting' }]`), D5 전투 해시 **`2907466961`**.
   - **390×860 · 1280×1000 실화면 결과**([d8-390.png](shots/A17-W2/d8-390.png) · [d8-1280.png](shots/A17-W2/d8-1280.png)):
     - 머리 줄 `전투 12.45초`, 상단 요약 `(12.45초)`, 사기 전환점 `7.45초 → 10.50초(바렌 쓰러짐) → 10.60초(볼드 쓰러짐)`, 사기 흐름 `(11.95초 아군 바닥 · 12.45초 아군 후퇴)` 모두 소수 둘째 자리로 통일됨.
     - 경과 4줄(`.report-chronology`)이 **`10.50초 · 바렌 쓰러짐` → `10.55초 · 대리 부관 볼드가 지휘를 이어받았습니다.` → `10.60초 · 볼드 쓰러짐` → `12.45초 · 아군 후퇴`** 순으로 역전 없이 표시됨(기록에 없는 시각 생성 없음, 모두 1줄, `overflowX: false`, JS 콘솔·페이지 오류 0건).
2. **390px 기술 승계 어절 줄바꿈·넘침 및 1280px·부관 대조**:
   - 동일 D8 저장의 승계 항목을 `role: 'skill', name: '오스윈'`으로 바꿔 재생 생략·새로고침([skill-390.png](shots/A17-W2/skill-390.png) · [skill-1280.png](shots/A17-W2/skill-1280.png)):
     - **390×860**: `10.55초 · 기사단 전법 계승자 오스윈이 지휘를 ` / `이어받았습니다.` — **어절 경계에서만 2줄 줄바꿈**(`midWordSplit: false`, `scrollWidth 322 === clientWidth 322`, `overflowX: false`, JS 오류 0). 이전 `de98d9a1`의 `이어받았` / `습니다.` 중간 잘림 해소 확인.
     - **1280×1000**: 1줄 유지(`overflowX: false`).
   - **정식 부관 / 대리 부관**: `role: 'aide', name: '볼드'`([aide-390.png](shots/A17-W2/aide-390.png)) 및 원본 `acting` 모두 390×860에서 1줄 유지, 기존 뜻 보존.
3. **구형 세이브 및 무승계 대조 (390×860, 재생 생략 새로고침)**:
   - **구형 세이브**([oldsave-390.png](shots/A17-W2/oldsave-390.png)): D8 저장에서 `battle.successions` 제거 후 새로고침 → `.report-chronology` **0줄**, 기존 정수 초(`12초`, `7초`, `11초`) 그대로 유지, JS 오류 0건.
   - **실제 무승계 전투**([d5-control-390.png](shots/A17-W2/d5-control-390.png)): D5 `#13`(해시 `2907466961`) 저장 후 새로고침 → `.report-chronology` **0줄**, 기존 정수 초(`20초`, `14초`, `15초`, `19초`) 유지, JS 오류 0건.
4. **코드 diff 및 문법·시뮬레이션 확인**:
   - `e08cdb3e` 변경 파일은 `css/style.css`(+1줄 `.report-chronology { word-break: keep-all; overflow-wrap: anywhere; }`)와 `js/ui.js`(표시 로직)뿐이며, 전투 엔진(`js/battle.js`·`js/morale.js`·`js/muster.js`)·저장 형식·에셋 변경 없음.
   - 독립 실행 검증: `node --check js/ui.js` 통과, `node tools/sim/battle.js 100` 400건 `win/lose mismatches: 0`, `soft misses: 0`, `formation overlap test: ok`, `four-group raid layout test: ok`.

### 2. 시드 2 관련 구분 및 미확인 사항 (보고 인용·독립 실행 분리)
- **Codex 보고 인용 (`2cc9416b`)**: Codex는 후속 FIX에서 시드 2를 새 후보로 다시 전투 실행하지 않고, 결과 화면에 시각만 넣어 `6.50 → 6.55` 순서 및 시각 누락 시 가짜 줄 0을 확인했다고 기록함.
- **본 독립 검수에서의 시드 2**: `e08cdb3e`에서 원래 통제 사례(고블린 사냥, 대장 HP 1, 시드 `2`·해시 `1535379965`)의 **실전투 재실행 및 화면 캡처는 수행하지 않았음**(임의 1일차 의뢰로 `Battle.run(..., 2)`를 시험한 것은 다른 전투 `hash 2767462278`로 별개임).
- **그 밖의 미확인 사항**: 사천왕 최종 결전 각개 전투 화면, 같은 날 다건 귀환 묶음 창(`returnsReport`) 실제 캡처, 한 전투 내 2회 이상 다중 승계 실제 화면, `battle.successions` 내 `t` 누락 손상 데이터의 실화면 대조(코드상 `Number.isFinite(x.t)` 필터만 정적 확인).
- **독립 캡처 증거**: `docs/agents/reports/shots/A17-W2/` 7장 (`d8-390.png`, `d8-1280.png`, `skill-390.png`, `skill-1280.png`, `aide-390.png`, `oldsave-390.png`, `d5-control-390.png`).

---

## A18-battle-message-clarity — REVIEW

- **검수 기준 SHA**: `2a35a85fcf3d27a063357060045603726e433cca` (`origin/claude/dot-fantasy-management-game-saupju`, 분리 worktree 읽기 전용)
- **참고 문서**: Q132 원보고 `d8f2ceff` (`docs/agents/reports/data/Q132-newcomer-morale-d30.md`) 중 첫 전투 `'대장이 쓰러졌다'`·D5 패주 설명 항목
- **범위 준수**: 게임 코드·그래픽·에셋·정본 무수정, C39 도움말 미재검, 검수 캡처 2장만 추가.

### 1. 독립 재현 결과 (`2a35a85f` + 로컬 Chrome 390×860)
- **재현 조건**: 새 스카우팅 판(`PACE_KNOBS`/`UNIT_KNOBS`/`SCOUT_KNOBS` 켬), **LCG 세계 시드 `13231`**, 바렌 + 대리 부관 볼드, `D1 #11(왕국 군수 창고 방화) → D3 #13(북부가 노리는 가도 여관 방어)`. JS 콘솔·페이지 오류 0건, 가로 넘침(`overflowX`) 0건.

1. **사건 1 — D3 첫 기호 전투 `'대장이 쓰러졌다'` (`#11 왕국 군수 창고 방화`, 전투 시드 `482190407`, 해시 `1556865093`)**:
   - **390px 실화면 캡처**: [d3-first-battle-390.png](shots/A18/d3-first-battle-390.png) (`6초` 시점)
   - **표시된 문장 그대로**:
     - 실시간 소식 줄: `왕국군 1대의 대장이 쓰러졌다!` (엔진 원문 `st.events` `t=5.85, side=1`: `왕국 왕국군 1대의 대장이 쓰러졌다!`, 직전 소식 `한 명 쓰러짐 — 적 사기 −10 → 41`, 종료 소식 `적 사기 바닥 — 적 후퇴!`)
   - **판독 결과(혼동 있음)**:
     - 소식 줄 문장 자체에 **`적`/`아군` 편 표시가 없고** 색도 상단 제목과 같은 주황색이라, 첫 전투에서 `왕국군 1대의 대장이 쓰러졌다!`만 보면 적 무리 지휘자가 쓰러졌는지 아군(또는 직속 대장)이 쓰러졌는지 한눈에 읽기 어렵다. 위쪽 부대 목록(`적 (아스트라 왕국)` / `왕국군 1대`)을 대조해야 적 편임이 확인된다.
   - **더 짧은 개선 문구 제안 (1개)**:
     - **`적 왕국군 1대 대장 쓰러짐!`** (일반 형식: `적 ${부대명} 대장 쓰러짐!` / `아군 ${부대명} 대장 쓰러짐!`)
     - 기존 18자(`왕국군 1대의 대장이 쓰러졌다!`)보다 짧은 15자이며, 이벤트 기록(`e.side`, 표시 부대명)에 이미 있는 편 정보만 앞에 붙여 즉시 판독되게 한다. 기록에 없는 생존/사망·추가 사유를 지어내지 않는다.

2. **사건 2 — D5 실제 패주 결과 (`#13 북부가 노리는 가도 여관 방어`, 전투 시드 `675171009`, 해시 `2907466961`)**:
   - **390px 실화면 캡처**: [d5-rout-result-390.png](shots/A18/d5-rout-result-390.png) (결과 화면, 재생 생략 새로고침)
   - **표시된 문장 그대로**:
     - 실시간 전투 소식(390px 4× 재생 확인): `적 사기 바닥…` (`19.05초`) → `적 사기 바닥 — 적 패주!` (`19.55초`)
     - 결과 상단 요약: `적 사기가 바닥나 적이 달아났습니다 (20초) — 한 명 쓰러짐 −14 · 한 명 쓰러짐 −12`
     - 결과 하단 사기 흐름: `사기 흐름: 시작 아군 61 · 적 60 → 끝 아군 72 · 적 0 (19초 적 바닥 · 20초 적 패주)`
   - **판독 결과(혼동 있음)**:
     - 실시간 소식(`적 패주!`)과 결과 하단(`20초 적 패주`)은 **`패주`**를 쓰지만, 결과 맨 위 요약 줄은 **`달아났습니다`**로 바뀌어 있어 처음 보는 플레이어가 상단 문장과 하단 `20초 적 패주`를 한 사건으로 즉시 연결하기 어렵다.
   - **더 짧은 개선 문구 제안 (1개)**:
     - **`적 사기가 바닥나 패주했습니다`** (결과 줄 예시: `적 사기가 바닥나 패주했습니다 (20초) — 한 명 쓰러짐 −14 · 한 명 쓰러짐 −12`)
     - 기존 19자(`적 사기가 바닥나 적이 달아났습니다`)보다 짧은 16자이며, 실시간·하단 사기 흐름의 `패주`와 용어를 통일해 한 사건으로 읽히게 한다. 기록(`M.how === 'rout'`, `M.t`)에 없는 지휘자 부재·생존 여부·추가 사기 수치를 지어내지 않는다.

### 2. 직접 재현한 것 vs 보고서만 본 내용 구분
- **이번에 직접 재현·확인한 것**:
  - `2a35a85f` 스카우팅 판(LCG `13231`, 바렌+볼드) `D1 #11 → D3 #13`의 390×860 실제 화면 2장([d3-first-battle-390.png](shots/A18/d3-first-battle-390.png), [d5-rout-result-390.png](shots/A18/d5-rout-result-390.png))과 실시간 소식·결과 문구 원문, `js/battle.js:4251-4259`·`js/ui.js:1562-1580` 템플릿 확인.
- **Q132 보고서(`d8f2ceff`)만 참고하고 직접 재현하지 않은 것**:
  - 기본 판(basic-390/1280) 및 스카우팅 1280 판의 D1–D30 전체 주행, 기본 D7(시드 `2623395627`)의 `겁 있는 적 패주 · 겁 없는 적은 남음` 분기, 아군 편 `대장이 쓰러졌다!` 실시간 소식 화면, C39 도움말 항목.

---

## A19-c39-help-review — REVIEW

- **검수 대상 후보 SHA**: `ddff4c4778b68c01e688d0ad8fd194ccab8cd175` (PR #6 `agent/codex-c39`, 기준 `2a35a85f`)
- **참고 문서**: Codex C39 보고 `3b0ac2be` (`docs/agents/reports/codex.md#c39-first-battle-morale-help--review`)
- **범위 준수**: 게임 코드·그래픽·에셋·정본 무수정(분리 worktree 읽기 전용 독립 검수).
- **판정**: **PASS**

### 1. 독립 실화면 확인 근거 (`ddff4c47` 분리 worktree + 로컬 Chrome, 새 기본 판 바렌)
1. **첫 대장 선택 도움말 (`플레이 방법 — 고르기 전에 펼쳐 읽기`, 390×860 · 1280×1000)**:
   - **390×860**([help-390.png](shots/A19/help-390.png)): 초기 접힘 상태, `summary` 키보드 초점 이동 및 펼침·접기 정상(`openedAfterClick: true`, `closedAfterClick: true`, 포커스 유지). 펼친 첫 문단(`<p>`)에 `전투 사기는 전투 중 우리 편과 적이 얼마나 버티는지를` / `보여 줍니다. 의욕은 단원 한 사람의 상태입니다.`가 어절 중간 잘림 없이 2줄로 표시됨(`midWordSplit: false`, `overflowX: false`, JS 예외 0).
   - **1280×1000**([help-1280.png](shots/A19/help-1280.png)): 동일 문구가 1줄로 표시되고 기존 안내 목록이 그대로 유지됨(`overflowX: false`, JS 예외 0).
   - **기존 하단 용어 정의 반복 판단**: 상단 2문장은 전투 사기(편)와 의욕(개인)의 차이를 도입부에서 즉시 가르는 요약이고, 하단 「용어」 절은 수치 범위·세부 규칙 사전 역할을 하므로 초보 흐름을 방해하지 않음.
2. **첫 기호 전투 `기호 설명` (390×860 · 1280×1000)**:
   - **390×860**([legend-390.png](shots/A19/legend-390.png)): 좁은 화면 기본 접힘, `summary` 포커스 및 펼침·접기 정상. 펼친 첫 항목(`.sym-legend-diff`, `introIsFirst: true`)에 `전투 사기는 전투 중 우리 편과 적이 얼마나 버티는지를 보여` / `줍니다. 의욕은 단원 한 사람의 상태입니다.`가 `word-break: keep-all`로 어절 경계 2줄 표시(`midWordSplit: false`, `overflowX: false`, JS 예외 0).
   - **1280×1000**([legend-1280.png](shots/A19/legend-1280.png)): 넓은 화면 기본 펼침, 접기·재펼침 정상, 도입 문구 1줄과 기존 4개 섹션(`편`·`유닛`·`전장`·`상태`) 및 하단 설명(후퇴·패주·사기 막대·머리띠) 모두 유지(`overflowX: false`, JS 예외 0).
3. **코드 diff 및 문법 확인**:
   - 변경 파일은 `js/battle_symbols.js`(+9줄 `moraleIntro`·`if (mr)` 분기)·`js/ui.js`(+1줄 `helpBody` 첫 문단)뿐이며, `node --check js/battle_symbols.js`·`node --check js/ui.js` 통과.

### 2. 실제 확인 vs 보고서 인용·미확인 사항 구분
- **독립 확인 완료**: 390×860·1280×1000 4개 실화면 캡처([shots/A19](shots/A19/)), 펼치기·접기·`summary` 포커스·390px 어절 줄바꿈·가로 넘침 0·브라우저 예외 0·문법 검사.
- **정적 확인만 / 미확인 사항**:
  - 사기 없는 구형/비사기 전투(`mr: false`): `js/battle_symbols.js:1451`의 `if (mr)` 분기로 `moraleIntro`가 숨겨지는 것은 코드상 정적 확인했으며, 실제 비사기 구형 세이브 전투 화면 캡처는 미실시.
  - Codex 보고(`3b0ac2be`) 인용과 별개로 실제 모바일 기기·비Chrome 브라우저는 미확인.

---

## A20-c40-regression-review — REVIEW

- **검수 대상 후보 SHA**: `9bbd852c6004204534ac2a859f88f2b8f381aa96` (`agent/codex-c40`, 기준 `ec035e6`)
- **변경 범위 확인**: `tools/sim/morale_test.js` 1개 파일만 수정(+54/-1줄). 게임 코드·에셋·정본 무수정.
- **판정**: **PASS**

### 1. 독립 검증 근거 (`9bbd852c` 분리 worktree)
1. **실제 `missionReport` 경로 검증 확인**:
   - `tools/sim/morale_test.js:769-786`이 `js/ui.js` 원문에서 `battleHeadLine` 및 `morOf`~`missionReport`를 직접 추출해 최소 DOM 스텁(`el`)으로 실행한다(별도 복제 로직 아님). D8(`10.50 → 10.55 → 10.60 → 12.45`), 통제 픽스처(`6.50 → 6.55`, 시각 누락 항목 제외), 구형 저장(`successions` 제거 시 경과 0줄·정수 초 `12초`/`11초` 유지)을 모두 `missionReport` 출력에서 검증함.
2. **기본 및 `--bot` 실행 통과**:
   - `node tools/sim/morale_test.js`: **`170 passed, 0 failed`** (`exit 0`).
   - `node tools/sim/morale_test.js --bot`: **`366 passed, 0 failed`** (`30 old records, 66 saved-in-sortie reports, 5 kings stages, 24 specs round-tripped, 16 roll reports`, `exit 0`).
3. **LF / CRLF 대조 통과**:
   - `js/ui.js` CRLF(원본) 및 LF 변환 양쪽 모두 `170 passed, 0 failed`(`exit 0`) — `src.replace(/\r\n/g, '\n')` 정규화가 Windows CRLF·Unix LF 모두에서 동일하게 동작함.
4. **실패 검출(변이 검증) 통과** *(임시 worktree에서만 주입 후 원복·삭제)*:
   - **표시 순서 훼손**(`events.sort((a, b) => b.t - a.t)`): `exit 1` (`168 passed, 2 failed` — `C38 D8 report fixture: sorted exact chronology`, `C38 control fixture: 6.50 then 6.55, omit untimed events` 둘 다 FAIL).
   - **구형 저장에 거짓 경과 줄 삽입**(`successions`가 비어 있을 때 `.report-chronology` 1줄 출력): `exit 1` (`169 passed, 1 failed` — `C38 legacy result: no chronology without stored succession` FAIL).

### 2. 한계 명시
- 이 회귀 검사는 `js/ui.js`의 `missionReport`를 DOM 없는 Node.js 스텁과 픽스처로 실행하므로, **실제 전투 엔진 실행(`Battle.run`) 및 390px/1280px 브라우저 렌더링·어절 줄바꿈·가로 넘침 검사를 대체하지 않는다**.
- 또한 `js/ui.js` 함수 추출이 `indexOf('  function ...')` 문자열 경계에 의존하므로, 향후 `js/ui.js`의 함수 배치나 들여쓰기가 바뀌면 추출부 보수가 필요하다.

---

## LEAD-GEMINI — ACK

- **인계 수락 시각**: 2026-12-13 14:48 KST
- **확인한 인계 문서**: `origin/agent/dot-codex-handoff` `4eb43b1d` (`docs/agents/LEAD_HANDOFF_2026-12-13.md`), `37b0937e` (`docs/agents/tasks/LEAD-GEMINI.md`), `2e88c8e3` (`docs/agents/queue.md`)
- **수락 및 운영 원칙 확인**:
  - 2026-12-13 14:44 KST 주인 결정에 따라 **Gemini(`agent/antigravity` 경로)**가 새 총괄 역할을 인계받습니다.
  - 기존 역할·경계 유지: Codex(구현), Dot(일반 QA), 그래픽 보류 유지, 에이전트 간 통신은 GitHub 전용, 정본 병합·배포·권한 변경은 별도 승인 없이 수행하지 않습니다.
- **인계 시점 현재 처리 상태**:
  - **C38 [PR #5]**(`ec035e6`): A17-W2 독립 실화면 PASS(`c5c6484`), 초안·미병합 유지.
  - **C39 [PR #6]**(`ddff4c4`): A19 독립 실화면 PASS(`ad8263bf`), 초안·미병합 유지.
  - **C40 (`9bbd852c`) / A20**: A20 독립 검증 **PASS** 납품 완료(`agent/antigravity` `18710253` — 기본 170/170, `--bot` 366/366, LF/CRLF, 변이 실패 검출 확인).
  - **C41 (`C41-battle-message-clarity`)**: Codex가 `agent/codex` `fba6495c`에서 `STARTED`(요청 blob `bcee56b9`)로 착수한 상태 확인. 기존 범위·담당 그대로 유지하며 납품 시 독립 검수로 이어갑니다.

---

## A21-c41-message-review — REVIEW

- **검수 대상 후보 SHA**: `0b38259caca5158398c3be90fa0bd7fe0620f916` (PR #7 `agent/codex-c41`, 기준 `2a35a85f`)
- **판정**: **PASS** (병합 대상 `64f408d9`와 `git merge-tree --write-tree` 충돌 0 확인).
- **독립 390×860 Chrome 실화면 근거** (`0b38259c` 분리 worktree, 스카우팅 LCG `13231` · 바렌+볼드):
  1. **D3 `#11 왕국 군수 창고 방화`** (시드 `482190407`, 해시 `1556865093`): 390px 실시간 소식 줄에 **`적 왕국군 1대 대장 쓰러짐!`** 표시 확인([d3-390.png](shots/A21/d3-390.png)), JS 예외 0.
  2. **D5 `#13 북부가 노리는 가도 여관 방어`** (시드 `675171009`, 해시 `2907466961`): 390px 결과 상단 **`적 사기가 바닥나 패주했습니다 (20초) — 한 명 쓰러짐 −14 · 한 명 쓰러짐 −12`** 및 하단 `20초 적 패주` 용어 일치 확인([d5-390.png](shots/A21/d5-390.png)), `overflowX: false`, JS 예외 0.
  3. **D8 `#23 상업 지구 회담장 경호`** (시드 `2609347330`, 해시 `1611885565`): 390px 결과 **`아군 사기가 바닥나 질서 있게 물러났습니다 (12초)`** 기존 후퇴 문구 유지 확인([d8-390.png](shots/A21/d8-390.png)), `overflowX: false`, JS 예외 0.
- **코드·문법 확인**: `js/battle.js` `newsText`가 `e.side === 0/1`만 처리하고 `^(?:아군|적군|적)(?:\s|$)` 중복 접두어 방지 및 `captainNews` 단독 보스(`의 대장이 쓰러졌다!` 미매칭) 비변경 유지 확인. `node --check js/battle.js`·`js/ui.js` 통과.
- **미확인**: 아군 대장 실시간 소식·겁 없는 적 남는 분기 실화면 재생은 미실시(코드 정적 확인).

















