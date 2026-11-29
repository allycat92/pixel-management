# G41-lyra-3d — 리라 이동 8프레임 (보류: 시작하지 말 것)

배정: Grok (주인 2026-11-29, 다음 이동은 Grok 과 gpt-qa 가 맞춘다). 근거: `docs/agents/reports/grok.md` 「주인 승인·배정 제안 — 2026-11-29」. 대리 총괄은 보류 중 필요한 문서만 준비했다. 게임 브랜치 「지금 차례」에 별도 READY가 없는 한 제작하지 않는다.

- 누구: GPT. 그림 위임은 그대로다(`docs/agents/GPT_QA_STANDING.md` ART EXCEPTION, 주인 11-28).
- 요청서: `art/requests/gait/run__hero_lyra/README.md` (2026-11-28, `--guides 3d`, 경량). 개성·단검·보폭·손목·원근·바닥·마네킹 픽셀을 그 README 대로.
- 모습: 등록 시트 `sheet/hero/lyra` 는 ACCEPTED (`art/requests/dot_queue.md`). 원본은 README 가 가리키는 `art/inbox/sheet_hero_lyra.png`.
- 납품: art-inbox 에 `art/inbox/gait/sheet_hero_lyra_run_a.png` + `_b.png`, NOTES 절은 README 의 이름. `assets/` 는 올리지 않는다.
- 관문: `art/requests/dot_queue.md` 의 ⏸ 가 살아있는 동안 그리지 말 것. gpt-qa 가 이 id 를 확인하고, 클라우드(또는 보류를 풀 권한이 있는 대리 총괄)가 게임 브랜치에 READY 로 올린 뒤에만. 기술 검사는 클라우드 `receive.py gait/sheet_hero_lyra_run`. 통과/불합격은 주인.
- 판단은 주인이 한다. 끝나면 REVIEW, 보고는 `docs/agents/reports/gpt-qa.md`.
