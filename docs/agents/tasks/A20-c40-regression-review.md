# A20 — C40 표시 회귀 검사 독립 확인
담당 Gemini. [C40 후보](https://github.com/allycat92/pixel-management/commit/9bbd852c6004204534ac2a859f88f2b8f381aa96) `9bbd852c`, 기준 `ec035e6`. C41과 독립.
- 실제 `missionReport` 경로를 검증하는지, 잘못된 표시 순서나 구형 저장에 거짓 줄이 생기는 경우 테스트가 실패하는지 확인한다. 가능하면 분리 worktree에서 기본 및 --bot 검사, LF/CRLF 조건을 대조한다. 한계는 명시(실전투 및 줄바꿈을 이 검사로 대체하지 않음).
- 코드·에셋·정본 무수정. 기존 agent/antigravity 보고서에 `## A20-c40-regression-review — REVIEW`와 근거·결과를 남긴다.
