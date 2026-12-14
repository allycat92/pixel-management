# C70 — 길드 훈장 2종 문턱·문구 보정 (Dot D67 반영)

- **기준 브랜치**: `origin/agent/codex-c69` (C69 직후 착수; `494f3510` 기반이면 더 좋음)
- **납품 브랜치**: `origin/agent/codex-c70`
- **담당**: Codex
- **근거**: Dot `D67` (`abc4f168`) 실측 결과 선한 길 전투 최단 구원이 D185여서 기존 `swift_dawn` 120일은 전투에서 0/24 불가능했고, `full_hall`은 동시 보유 의도를 문구에 명확히 적을 필요가 있음.

## 필수 구현 사항 (`js/run-codex.js` + `tools/sim/run_codex_test.js`, MD5 0 영향)
1. **`swift_dawn` (`이른 새벽`) 모드별 기준 분리**
   - 판정: 전투 모드(`r.resolve === 'battle'`)는 `day <= 220`, 굴림 모드는 `day <= 120`으로 구원 엔딩 달성 시 획득.
   - 안내 문구(총괄 Gemini 확정): `전투 220일·굴림 120일 안에 구원 달성`
2. **`full_hall` (`대장들의 전당`) 안내 문구 명확화**
   - 판정(`r.captains.joined.length >= 8`)은 유지하고, 안내 문구를 **`대장 8명 동시 보유`**로 수정.
3. **`tools/sim/run_codex_test.js`에 전투 D220 통과 / D221 미통과 및 굴림 D120 통과 / D121 미통과 체크 추가.**

## 통과 기준
- `node tools/sim/verify_all.js --quick` 전체 통과 (MD5 3종 **바이트 동일** 유지).
- 납품 후 `origin/agent/codex`의 `docs/agents/queue.md`를 `REVIEW`로 갱신.
