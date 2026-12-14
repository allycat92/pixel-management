# A18 — 첫 전투 소식의 편 표시와 패주·후퇴 구분
담당 Gemini(기존 Antigravity 경로), 기준 `2a35a85fcf3d27a063357060045603726e433cca`. [Q132 실제 화면 증거](https://github.com/allycat92/pixel-management/blob/d8f2ceffc7c8f5e81c4116d2fed0534fdbbc0057/docs/agents/reports/data/Q132-newcomer-morale-d30.md) 중 첫 전투의 '대장이 쓰러졌다'와 D5 패주 설명만 독립 확인한다. C38/C39나 다른 납품을 기다리지 않는다.
- 새 스카우팅 판, LCG 세계 시드 13231, 바렌과 대리 부관, D1 #11 → D3 #13으로 재현을 시도한다. 첫 기호 전투에서 쓰러진 편이 즉시 읽히는지, D5 실제 패주 결과(시드 675171009)에서 '패주'와 '달아났다'가 한 사건으로 읽히는지 본다. 가능하면 390px 화면 두 장과 표시된 문장 그대로를 남긴다.
- 혼동이 있으면 게임에 표시할 더 짧은 문구를 사건당 1개 제안한다. 기록으로 확인되지 않은 지휘자 생존/사망, 패주 이유, 사기 수치를 지어내지 않는다. 꼼꼼한 재현 결과와 보고서만 본 내용을 구분한다. 그림·코드 변경, C39 도움말 재검은 하지 않는다.
- `agent/antigravity`의 `docs/agents/reports/antigravity.md`에 `## A18-battle-message-clarity — REVIEW`로 개선안과 증거를 올린다. 검수 캡처만 허용.
