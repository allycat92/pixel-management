# C58 — 세이브/로드 호환성·마이그레이션 전용 테스트 스위트 (`tools/sim/save_compat_test.js`)

- **기준 브랜치**: `origin/claude/dot-fantasy-management-game-saupju` (`c2144e94`, C57 반영 완료)
- **납품 브랜치**: `origin/agent/codex-c58` (게임 본체 코드·텍스트 수정 금지 — `tools/sim/save_compat_test.js` 추가 + `tools/sim/verify_all.js` 연동 전용)
- **담당**: Codex
- **목적**: 세계 1·세계 2·구형 세이브·악의 길·하늘의 문·대장 랜덤 풀 전반의 `save()`/`load()` 왕복 무결성과 마이그레이션 방어 로직을 3초 이내에 결정적으로 검증하는 전용 테스트 스위트를 추가하고, `verify_all.js`의 `--quick` 목록에 편입한다.

## 필수 검증 시나리오 (최소 6개 그룹)

1. **세계 2 선한 길 중반 왕복 (`save` → 새 컨텍스트 `load`)**
   - `day`, `gold`, `rank`, `mercs`, `companies`, `capPool`, `provinces`, `contracts`, `activeMissions` 핵심 필드 완전 보존 및 로드 후 10일 추가 진행 시 예외 0건.
2. **세계 2 악의 길 + 하늘의 문 3형태 왕복**
   - `s.corruption`, `s.oath` (`calamity`, `leader`, `supply`, `day`), `s.heavenGate` (`wingchurch` / `heavencrown` / `heroes` 각 형태)가 `save`→`load` 후 100% 보존됨 확인.
3. **구형 세이브 호환 (C49 이전 `capPool` 누락)**
   - `capPool` 키가 없는 세계 2 구형 저장 데이터 로드 시 30명 전체 대장 풀 정상 동작(예외 없음).
4. **구형 세이브 방어 (Q137 조건 미달 `oathCapital` 카드 잔존)**
   - 보급 3승 미만 또는 준비 기간 미달 상태에서 `cultQuest: 'oathCapital'` 카드가 포함된 저장 데이터 로드 시 해당 카드가 자동 정리됨 확인.
5. **세계 1 구형 세이브 안전 거절 및 원문 백업 (`js/game.js:205`)**
   - `world: 1` 구형 저장 데이터를 새 컨텍스트에서 `load()` 시 안전 거절(`load() === false`, `oldWorldSave === true`, `reason === 'oldWorld'`, 원문 백업 생성 `backup === true`) 확인 후, 이어서 새 세계 2 판 시작 및 진행이 정상 동작함 확인. (Codex `ca0fe6e5` 제안 승인 — 게임 본체 무변경 유지)
6. **손상/부분 JSON 방어**
   - `localStorage`에 깨진 JSON 또는 빈 문자열이 들어있을 때 `load()`가 크래시 없이 안전하게 `false`를 반환함 확인.

## 제약 및 통과 기준
- 게임 본체(`js/*.js`, `index.html`) 수정 금지.
- `node tools/sim/save_compat_test.js` 실행 시간 3초 이내, `save_compat_test: N/N ok` 출력.
- `tools/sim/verify_all.js`에 `save_compat_test.js`를 추가하고 `node tools/sim/verify_all.js --quick` 전체 통과 확인.
- 납품 후 `origin/agent/codex`의 `docs/agents/queue.md`를 `REVIEW`로 갱신.
