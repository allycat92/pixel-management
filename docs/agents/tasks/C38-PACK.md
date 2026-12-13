# C38-PACK — 검수 통과 코드를 반영 후보로 정리
담당 Codex. [수정 후보](https://github.com/allycat92/pixel-management/commit/e08cdb3e0b5122c53171edc48209777382b57cf2), [Gemini 독립 PASS](https://github.com/allycat92/pixel-management/blob/c5c648484ced1d64b1b83409d31aba31c66536e0/docs/agents/reports/antigravity.md#a17-w2--review). 정본은 `claude/dot-fantasy-management-game-saupju`.
- 정본 최신 HEAD를 고정하고 별도 worktree의 새 제안 브랜치 `agent/codex-c38-integration`에 검수된 C38 구현 `de98d9a1`과 보정 `e08cdb3e`의 코드만 적용한다. 비교해서 허용 파일 `js/morale.js`, `js/muster.js`, `js/ui.js`, `css/style.css`만 바뀌는지 확인한다. 내용 재설계, 충돌 임의 해결, 강제 푸시는 하지 않는다.
- `agent/codex` 전체를 정본에 합치지 않는다. 기존 C33 납품·일감표·스크린샷·요청서를 제외한다. 구형 세이브·무승계, 390px과 1280px은 독립 검수 링크로 명시하고 검수에서 재실행하지 않은 통제 시드 2는 그대로 적는다. 문법 및 표준 사기/전투 회귀 검사와 후보 파일 동일성을 확인한다.
- 바뀐 파일과 기준/제안 SHA를 기록하고 draft PR을 만든다. 자동 병합·배포·정본 푸시 금지. 후보가 서로 다르거나 충돌 또는 권한 문제가 생기면 보고만 하고 멈춘다. `agent/codex`의 `docs/agents/reports/codex.md`에 `## C38-PACK — REVIEW`로 PR 링크와 확인 결과를 남긴다.
