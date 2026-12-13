# C48-m9-heaven-gate-and-light-host — M9 정본 확장: 하늘의 문 & 빛의 군세 3형태

- 담당: Codex (구현)
- 배정: 총괄(Gemini) — 2026-12-14 (주인 지시: 「1→2 진행」 — 트랙 1 M9 정본 확장 후 트랙 2 판마다 대장 랜덤 풀)
- 기준 커밋: `origin/claude/dot-fantasy-management-game-saupju` (`b2e00434`)
- 납품 브랜치: `agent/codex-c48` + 초안 PR 생성, `origin/agent/codex`에 `REVIEW` 보고.
- 정본 참고: `docs/world_v2/world_v2.json`의 `heavenGate`, `lightHost` (주인 답 46·48).

## 목표

M9 악의 길(C42–C47)에 `world_v2.json` 정본의 **「하늘의 문(천공 첨탑)」 개방**과 **「빛의 군세」 3형태(천익 교단 · 천명 왕국 · 영웅 연합군) 및 대천사/천사/미영입 영웅 대장 편성**을 구현하고, `Q137`에서 지적된 구형 저장의 미충족 `oathCapital` 로드 시 정리 방어 코드 2줄도 함께 마무리합니다.

## 구현 명세

1. **Q137 방어 코드 (`js/faction.js`, `js/game.js`)**
   - `deadTarget(c)`에 `(c?.cultQuest === 'oathCapital' && !this.cultQuestEligible(c))` 조건을 추가.
   - `load()` 완료 시(또는 구형 저장 마이그레이션 말미에) 미충족 `oathCapital` 카드를 정리(`dropDeadTargets()` 등)해, 준비 미충족 상태에서 구형 저장을 불러와도 게시판에 공략 카드가 남지 않도록 함. (선한 길 저장·난수 영향 0)

2. **하늘의 문 개방 & 빛의 군세 3형태 판정 (`js/faction.js`)**
   - 선한 길(`!s.oath`)에서는 절대 열리지 않음(결정론 MD5 완전 불변).
   - 악의 길(`s.oath`)에서 **서약한 재앙이 대두(각성)하는 날** 또는 **서약 후 수도 공략 준비가 완료(`oathPreparation().ready`)되는 날** 중 먼저 오는 시점에 `openHeavenGate()`를 1회 발동(이미 열렸으면 재발동 안 함).
   - 세계 판세에 따라 `chooseLightHostForm()`으로 3형태 중 1개를 결정:
     1. **`wingchurch` (천익 교단)**: `church`가 살아 있고 몰림(영지 ≤ 2 등)이 아니며, `crown`이 없거나 몰렸거나 `strength('church') >= strength('crown')`일 때 → 지휘관 `대천사 루미엘`, 맹주 세력 `church`, 수도 `sanctum`.
     2. **`heavencrown` (천명 왕국)**: `crown`이 살아 있고 몰림이 아니며, `church`가 없거나 몰렸거나 `strength('crown') > strength('church')`일 때 → 지휘관 `대천사 아우렐`, 맹주 세력 `crown`, 수도 `royal`.
     3. **`heroes` (영웅 연합군)**: `church`와 `crown`이 모두 멸망했거나 몰린 상태일 때 → 지휘관 `영웅 연합군`, 맹주 세력 `oathEnemy() || s.oath.leader`, 수도 `CAPITALS[맹주]`.
   - `s.heavenGate = { day: s.day, form, name, leader, faction }`을 저장하고, `s.oath.leader = faction`으로 동기화(맹주 변경 시 기존 미충족 `oathCapital` 카드도 정리).
   - 개방 시 세계 일지 + 뉴스 팝업(제목 `하늘의 문 개방`, 천공 첨탑에서 문이 열리고 선택된 빛의 군세 형태와 지휘관이 나섰다는 요약) 1회 기록.

3. **전투 편성: 대천사 지휘관 · 천사 병사 · 미영입 영웅 대장 (`js/muster.js`, `js/contract.js`)**
   - `oathCapital` 의뢰 제목은 `s.heavenGate`가 열렸을 때 `${s.heavenGate.name} 수도 공략` (미개방 시 기존 `빛의 연합 수도 공략`)으로 표시.
   - `oathCapital` 전투의 적 지원 부대(마지막 그룹):
     - **`wingchurch`**: 부대명 `천익 교단 · 대천사 루미엘`, 우두머리 `대천사 루미엘` + 나머지 `천사 병사` (금백/금빛 tint `#f4efd8` / `#f2d24b`).
     - **`heavencrown`**: 부대명 `천명 왕국 · 대천사 아우렐`, 우두머리 `대천사 아우렐` + 나머지 `천사 병사`.
     - **`heroes`**: 부대명 `영웅 연합군`, 미영입 상태인 영웅 대장들(예: `lightbearer`·`saintknight`·`demonhunter` 등 `s.captains`에서 미영입인 대장 우선 최대 2명, 실제 대장 이름/직업 사용) + 나머지 `천사 병사`.
   - **밸런스 유지**: 스탯 배율(`sc.lv`, `sc.k`)은 기존 `oathCapital` 적 지원 부대 범위를 유지해, C47에서 맞춘 24시드 페이싱(서약 후 중앙 85–100일, 목표 ~92일)이 깨지지 않게 유지.

4. **UI 및 엔딩 문구 연동 (`js/ui-tabs.js`, `js/faction.js`)**
   - 세력 탭 서약 상태 영역에 `s.heavenGate`가 열렸을 때 `하늘의 문 개방 · 빛의 군세: <형태명> (<지휘관>)`을 한 줄 표시 (390/1280px 가로 넘침·잘림 0).
   - `dark_victory` / `light_return` 엔딩 변수 `f`에 `s.heavenGate?.name || FACTIONS[f].name`이 자연스럽게 들어가도록 연동.
   - 새 게임 초기화 시 `s.heavenGate`도 깨끗이 초기화. 구형 저장(`s.heavenGate` 없음) 호환 유지.

## 검증 체크리스트

- `node --check` 변경 JS 파일 전체, `git diff --check` 공백 오류 0.
- `morale_test.js --bot` 366/366, `battle.js 100` 400건 불일치 0.
- 선한 길 결정론 MD5 `f8b2beb949f935df0053e8a39aeb1799` **완전 일치**.
- `SIM_OATH=1` 24시드×300일 결과표: 서약 후 `어둠의 승리` 중앙값 85–100일 유지 + `heavenGate` 개방 수 + 3형태 분포(`wingchurch` / `heavencrown` / `heroes`) + 자가 토벌 0 + JS 오류 0.
- Chrome 390/1280에서 3형태 각각의 판정·하늘의 문 뉴스·세력 탭 표시·수도 공략 대천사/천사/미영입 영웅 편성 확인 + Q137 구형 저장 로드 시 미충족 `oathCapital` 즉시 제거 확인.
- 게임 브랜치 병합 및 에셋·모션 파일 변경 금지.
