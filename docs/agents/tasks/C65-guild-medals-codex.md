# C65 — 길드 훈장 16종 (회차 도감 `pixel-guild-codex-v1` 확장, Claude P4 파트 1 기반)

- **기준 브랜치**: `origin/claude/dot-fantasy-management-game-saupju` (`9c731dc9`)
- **납품 브랜치**: `origin/agent/codex-c65`
- **담당**: Codex
- **참고 설계**: `origin/claude/project-thread-kny3rk:docs/agents/reports/claude-p4-medals-and-lore-spec.md` 파트 1 (총괄 Gemini 16종 한국어 명칭 승인 완료)

## 필수 구현 사항

1. **`Game.runSummary()` 읽기 전용 필드 4개 추가 (`js/game.js`, 상태·난수 무변경)**
   - `fallen`: `s.stats?.fallen || 0`
   - `endDay`: 마지막 `s.endings[s.endings.length - 1]?.day ?? null`
   - `truths`: `Object.keys(s.truthsSeen || {}).length`
   - `bosses`: `Object.keys(s.bossDefeated || {}).length`

2. **`js/run-codex.js` — 길드 훈장 16종 판정·저장·렌더 (`pixel-guild-codex-v1` 하위 호환)**
   - 저장 구조: 기존 `pixel-guild-codex-v1`에 `medals: { [id]: { run, day } }` 필드 추가 (없으면 `{}`로 정규화, 구형 도감 100% 호환).
   - 기록 시점: `RunCodex.record()` 내부에서만 평가·기록(이미 획득한 `id`는 최초 획득 기록 유지; 엔진·봇·MD5 0 영향).
   - **승인된 16종 훈장 목록**:
     1. `dawn` — `새벽을 지킨 길드` (`salvation` 엔딩)
     2. `no_grave` — `무덤 없는 행군` (`salvation` && `fallen === 0`)
     3. `swift_dawn` — `이른 새벽` (`salvation` 엔딩 `day <= 120`)
     4. `crowned` — `대륙의 주인` (`conquest` 또는 `liberation` 엔딩)
     5. `black_oath` — `검은 서약` (`dark_victory` 엔딩, `hidden: true`)
     6. `wing_falls` — `날개를 꺾다` (`dark_victory` && `oath.hostForm === 'wingchurch'`, `hidden: true`)
     7. `crown_falls` — `불의 왕관을 꺾다` (`dark_victory` && `oath.hostForm === 'heavencrown'`, `hidden: true`)
     8. `last_heroes` — `마지막 영웅들` (`dark_victory` && `oath.hostForm === 'heroes'`, `hidden: true`)
     9. `judged` — `심판의 날` (`light_return` 엔딩, `hidden: true`)
     10. `full_hall` — `대장들의 전당` (`captains.joined.length >= 8`)
     11. `legend_merit` — `전설의 공적` (`meritTiers[4] >= 2`)
     12. `full_staff` — `빈 자리 없는 길드` (`staff && staff.n >= 7 && staff.top === 2`)
     13. `s_rank` — `재능의 집` (`unitTop && unitTop.S >= 3`)
     14. `patron` — `보이지 않는 손` (`sponsored >= 10 || donated >= 50000`)
     15. `chronicler` — `연대기 기록자` (`truths >= 8`)
     16. `all_calamities` — `다섯 재앙의 증인` (`cross: true`, `CALAMITY_KEYS` 5종 모두 `book.seen.calamities`에 기록됨)
   - **UI (`RunCodex.render`)**: 연대기 탭 「지난 회차 도감」 안에 `길드 훈장 N/16` `<details>` 서가 추가. 미획득 `hidden: true` 훈장은 제목·조건 모두 `???`로 가림(스포일러 보호). 1280/390px 가로 넘침 0.

3. **회귀 테스트 (`tools/sim/run_codex_test.js` 확장)**
   - 16종 중 대표 선한 길·악의 길(`hidden: true` 미획득 `???` 확인)·4스위치 지표·회차 누적(`all_calamities`) 훈장 판정 및 최초 획득 보존·구형 도감(`medals` 누락) 호환 검증.

## 통과 기준
- `node tools/sim/verify_all.js --quick` 전체 통과 (MD5 3종 **바이트 동일** 유지).
- 납품 후 `origin/agent/codex`의 `docs/agents/queue.md`를 `REVIEW`로 갱신.
