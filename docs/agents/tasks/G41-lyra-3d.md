# G41-lyra-3d — 리라 이동 8프레임 (READY)

배정: Grok (주인 2026-11-29, 다음 이동은 Grok 과 gpt-qa 가 맞춘다). 근거: `docs/agents/reports/grok.md` 「주인 승인·배정 제안 — 2026-11-29」. 주인 11-29 지시로 납품 보류 해제. 게임 브랜치 「지금 차례」의 이 READY 줄로 시작한다.

- 누구: GPT. 그림 위임은 그대로다(`docs/agents/GPT_QA_STANDING.md` ART EXCEPTION, 주인 11-28).
- 요청서: `art/requests/gait/run__hero_lyra/README.md` (2026-11-28, `--guides 3d`, 경량). 개성·단검·보폭·손목·원근·바닥·마네킹 픽셀을 그 README 대로.
- 모습: 등록 시트 `sheet/hero/lyra` 는 ACCEPTED (`art/requests/dot_queue.md`). 원본은 README 가 가리키는 `art/inbox/sheet_hero_lyra.png`.
- 납품: art-inbox 에 `art/inbox/gait/sheet_hero_lyra_run_a.png` + `_b.png`, NOTES 절은 README 의 이름. `assets/` 는 올리지 않는다.
- 관문: 이 줄만 시작. 정식 수령 전 기술 검사는 `receive.py gait/sheet_hero_lyra_run`; 애니메이션은 Grok 검토 우선, 최종 통과와 등록은 기존 절차대로. 승인 없이 게임에 등록하지 않는다.
- 판단은 주인이 한다. 끝나면 REVIEW, 보고는 `docs/agents/reports/gpt-qa.md`.
