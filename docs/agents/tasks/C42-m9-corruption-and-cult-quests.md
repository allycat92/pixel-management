# C42 — M9 악의 길 1단계: 타락 수치 · 추종 세력 접촉 · 첫 악의 의뢰 2종

담당 Codex. 기준은 게임 브랜치 최신 HEAD(`64f408d9`). 주인 결정(2026-12-13 「신규 콘텐츠쪽 우선으로」 + `docs/plans/roadmap_answers_2026-11-30.md` #42·#47 + `docs/plans/2026-12-01_jarls_and_hegemon_rebellion.md` §2).

## 목표와 범위 (1단계만 — 서약·빛의 진영·엔딩 갈래는 C43·C44로 분리)
1. **타락 상태 및 저장 호환 (`js/game.js`, `js/faction.js`)**:
   - 선택적 상태 필드 `s.corruption`(0~100 정수, 기본 미생성 또는 0)과 `s.cultContact`(접촉 여부/세력 키, 기본 미생성)를 둔다.
   - 옛 저장에 해당 필드가 없어도 오류 없이 0/미접촉으로 읽는다.
   - **기존 선한 길·봇 결정성 100% 보존**: 타락을 올리지 않는 일반 플레이와 기존 봇 시뮬레이션(`bot.js` 6×200 md5)의 난수 호출·결과·화면을 **단 한 비트도 바꾸지 않는다**.
   - 타락 누적 입구: 플레이어가 명시적으로 어두운 의뢰/배신/추종 세력 의뢰를 수행할 때만 누적(`addCorruption(n)` 헬퍼, 0~100 클램프). 이번 단계에서 타락 누적은 ① 추종 세력 접촉 전 **어둠의 접촉(파괴 공작·금지된 의뢰 등)** 또는 테스트/시뮬 노브, ② 아래 악의 의뢰 2종 완료(`+6`)로 연결한다.
2. **추종 세력 접촉 및 악의 의뢰 2종 (`js/faction.js`, `js/contract.js`)**:
   - `s.corruption >= 30`이면 추종 세력과 접촉이 열리고(`s.cultContact = true`, 최초 1회 소식/일지), 게시판에 아래 두 가지 악의 의뢰(기존 일반 저사망 경로 사용, 특수 사망 규칙 금지, 정본 말투 한계 준수: 물자 운반·문 열어 주기·봉인 공작 수준)가 조건부로 게시될 수 있다:
     - **「봉기 지원」** (`js/faction.js:948` TODO 연결): 아직 반란이 일어나지 않은 패권(`h`, 수도가 패권 소유이고 재앙 미발생)을 대상으로 게시. 성공 시 `this.triggerRebellion(h, 'guild', missionRng)` 호출 + 타락 `+6`.
     - **「별의 서고 파괴 공작」** (`js/faction.js:816` TODO 연결): `starvault` 봉인이 아직 열리지 않았고 에우리아 이야기로 지켜지지 않았을 때 게시. 성공 시 `this.sabotageSeal('starvault')` 호출(별의 그림자 `scourge_star` 또는 공명) + 타락 `+6`.
   - 타락 30 미만(`s.corruption < 30`)인 판에서는 위 두 의뢰가 **절대 생성되지 않으며** 기존 `fillContracts`의 난수 소비도 바뀌지 않아야 한다.
3. **최소 UI 표시 (`js/ui.js` 또는 `js/ui-tabs.js`)**:
   - `s.corruption > 0`인 판에서만 세력 탭(또는 길드 요약)에 현재 `타락` 수치와 추종 세력 접촉 상태를 간결하게 표시한다. `s.corruption === 0`(선한 길)에서는 기존 화면과 완전히 동일해야 한다.
   - 그림·에셋 추가/변경 금지.

## 검증
- `node --check` 변경 파일 전체 통과.
- `node tools/sim/morale_test.js --bot` 통과, `node tools/sim/battle.js 100` 불일치 0.
- **선한 길 회귀 불변**: `SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum`이 기존 기준값(`f8b2beb949f935df0053e8a39aeb1799`)과 완전 일치해야 한다.
- **M9-1 격리/실플레이 검증**:
  - 타락 0 저장/옛 저장: 악의 의뢰 0건, 타락 UI 미노출, JS 오류 0.
  - 타락 30 이상 상태: 「봉기 지원」 성공 → `s.rebellions[h]` (`cause: 'guild'`) 생성 확인; 「별의 서고 파괴 공작」 성공 → `sabotageSeal('starvault')` 발동(별의 그림자 `scourge_star` 또는 공명) 확인; 에우리아 이야기 완료 후에는 별의 서고 공작 차단 확인.
- 별도 제안 브랜치 `agent/codex-c42`와 초안 PR로 준비하고 `agent/codex` 보고서에 `## C42-m9-corruption-and-cult-quests — REVIEW`를 남긴다. 정본 병합·배포 금지.
