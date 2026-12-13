# G50-seraphine-v3-video-repaint — 세라핀 실제 영상 16칸 재채색

배정: Antigravity. G46 카이와 G48 오스윈 납품 또는 명시적 보류 뒤 다음 순서. 게임 등록 및 코드 변경 금지.

- 기준 대기: canonical `0175bcf:art/inbox/sheet_hero_seraphine.png` (blob `7bd4cc99f40813fc24e539b752e7a569eff31c1f`). 실제 영상은 동작 참고이며 얼굴·장비·의복의 색/디테일은 승인 대기 원화가 우선.
- 원본: `87c49515e528870d80edb87bd65ddca4aa6a1934:art/drafts/grok/G44-gait-video/sheet_hero_seraphine/v3/seraphine_run_v3.mp4` SHA256 `4bff091a2c6f4f77eb3afa500c6208f29caf09e2d9eff15fc18cf679ab5b7d63`. 정확한 0-based 순서 **215,217,221,223,227,229,233,235,239,241,245,247,251,253,257,259**. 215–260 밖, 중복 261, v1/v2 금지.
- QA 추적: `agent/gpt-qa`의 `6f9a3b0a9e60405d156cb4312c5a67074f603cf1`, `docs/agents/reports/shots/G49/`. 철퇴 한 개, 가까운 손의 머리·주먹·손잡이 끝과 원화 크기 유지. 먼 손은 빈손. 부츠를 로브 자락과 분리, 가린 무릎은 추정임을 기억. 원본의 n247 짧은 뜸과 교대 유지. 장비 선·마네킹 픽셀 복사 및 프레임별 높이 재정렬 금지. 로브·무기 끝의 점프, 손에서 분리, 높이 깜빡임과 루프를 확대/실시간 둘 다 확인.
- 384×1024 셀, x192·접지 y870, #FF00FF. 기존 게임 및 8칸 원본은 덮지 않는다. 후보만 `art-inbox:art/inbox/gait/video16/G50/sheet_hero_seraphine_run_a.png` / `_b.png` (8+8칸)와 `art/inbox/NOTES.md`에 납품. 원본·인덱스·공통 변환·검사 및 경고와 확대 루프를 메모한다. 16칸 dry run과 기술·미술·실전 검수 전 교체 금지.
