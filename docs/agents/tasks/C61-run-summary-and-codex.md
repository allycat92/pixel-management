# C61 — 이번 판 요약 (`Game.runSummary`) + 회차 도감 (`pixel-guild-codex-v1`) (Claude P2 3-B 기반)

- **기준 브랜치**: `origin/agent/codex-c60` (`330b6507`, 4스위치 기본 ON + R1 반영)
- **납품 브랜치**: `origin/agent/codex-c61`
- **담당**: Codex
- **참고 설계**: `origin/claude/project-thread-kny3rk:docs/agents/reports/claude-p2-design-spec.md` 파트 3-B

## 필수 구현 사항

1. **읽기 전용 이번 판 요약 `Game.runSummary()`**
   - 엔진 상태·난수를 일절 변경하지 않는 순수 읽기 전용 메서드.
   - 반환 필드:
     - `run`: `s.salt` 기반 판 식별자 (없으면 `guildName` + 최초 로그일 폴백)
     - `world`, `resolve`, `day`, `guildName`, `rank`, `poolSize` (`s.capPool ? s.capPool.length : 30`)
     - `endings`: `s.endings || []`, `over`: `s.over || null`
     - `calamities`: `s.calamityLog || []`
     - `captains`: `s.capPool`(없으면 전체 30명) 기준으로 합류(`joined`)/잃음(`lost`/`gone`)/적(`foe`)/미등장 분류
     - `heroes`: 만남·합류 영웅 키 목록
     - `oath`: `s.oath ? { calamity: s.oath.calamity, day: s.oath.day, hostForm: s.heavenGate?.form || null } : null`
     - `staffCount`: `s.staff ? Object.keys(s.staff).filter((k) => s.staff[k]).length : 0`
     - `sponsored`: `s.stats?.sponsored || 0`

2. **회차 도감 저장소 (`pixel-guild-codex-v1`, 게임 저장 키와 완전 분리)**
   - **UI 쪽에서만 기록**(엔진 `endGame`은 `localStorage`를 만지지 않음 → 시뮬레이터·MD5 100% 무관).
   - 기록 시점: 엔딩 보고서(`special: 'ending'`) 표시 시 및 「새 게임」으로 진행 중 판 종료 시.
   - 구조: `{ v: 1, runs: [축약 요약 최대 30판], seen: { captains: {}, heroes: {}, calamities: {}, endings: {}, hostForms: {} } }`.
   - 중복 `(run, ending)` 덮어쓰기, 쓰기 직전 재읽기 병합, `localStorage` 예외 조용히 무시(`saveErr` 미오염), 구형/빈 도감 호환.

3. **연대기 탭(`T.history`, `js/ui-tabs.js`) 표시**
   - 새 탭을 만들지 않고 기존 연대기 탭 안에 「이번 판 요약」 · 「지난 회차 도감」 2개 섹션 추가.
   - **스포일러 보호 (`docs/world_v2/SPOILERS.md`)**: 한 번도 보지 못한 대장·재앙·엔딩·빛의 군세 형태는 이름 대신 `???`로 표시하고 봉인 비밀 문구 노출 금지.
   - 1280px 및 390px 모바일 폭 모두 가로 넘침 없이 깔끔히 렌더.

4. **전용 회귀 테스트 (`tools/sim/run_codex_test.js` + `verify_all.js` `--quick` 편입)**
   - `Game.runSummary()` 호출 전후 상태·난수 무변경 확인.
   - 구형 30명 풀 / 신형 20명 풀 / 악의 길 + 하늘의 문 / 스태프 포함 요약 필드 정확성 검증.
   - 도감 기록·중복 덮어쓰기·30판 상한 절삭·`???` 스포일러 마스킹·`localStorage` 예외 방어 검증.

## 통과 기준
- `node tools/sim/verify_all.js --quick` 전체 통과 (신규 기본 MD5 `769a76e7df99fe75f41c4346ad68389d` 및 구형 양쪽 MD5 모두 **바이트 동일** 유지).
- 납품 후 `origin/agent/codex`의 `docs/agents/queue.md`를 `REVIEW`로 갱신.
