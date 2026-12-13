# G48-oswin-v1-video-repaint — 오스윈 실제 영상 16칸 재채색

배정: Antigravity. G46 카이 납품 또는 명시적 보류 뒤 다음 순서. 게임 등록 및 코드 변경 금지.

- 기준 대기: canonical `0175bcf:art/inbox/sheet_hero_oswin.png` (blob `750261d24ccac264b746fe78b55105f62606bd81`). 기존 얼굴·갑옷·낡은 파란 천·양손 검 하나 유지.
- 원본: `43ec9be88b83cffc5e94cafec901625283d1d5e2:art/drafts/grok/G44-gait-video/sheet_hero_oswin/oswin_run_v1.mp4` SHA256 `0edc8ecccb7393f3c10fc66839e490dabc9f543616e1401757098a3b17e19a00`. 검수한 0-based 순서 **64, 65, 67, 68, 70, 71, 73, 75, 76, 77, 79, 81, 82, 84, 85, 87**. 88은 같은 위상 반복이라 빼고, 구간 밖을 쓰지 않는다.
- QA 추적: `agent/gpt-qa` `1f50f00c2298c8957e331f3d89e7576eaf4bf8e4`, `docs/agents/reports/shots/G47/`. 한 자루 각도와 양손 파지를 번호별 원본에 맞추고, 선 도식이나 마네킹 픽셀을 복사하지 않는다. 원본 가려진 관절은 추정. 68/81 짧은 뜸 보존, 프레임별 높이 강제 정렬·팔다리 교차 오류·갑옷 깜빡임 금지. 검끝 끊김, 길이 튐, 천과 발 겹침 및 루프를 정지·GIF 둘 다 확인.
- 공통 384×1024 셀, x192·접지 y870, 배경 #FF00FF. 기존 게임 시트·8칸 원본 덮지 말고, 후보를 `art-inbox:art/inbox/gait/video16/G48/sheet_hero_oswin_run_a.png`와 `_b.png`에 8+8칸으로 낸다. 영상/인덱스/공통 변환/검사·경고/확대 루프는 `art/inbox/NOTES.md`에. 16칸 dry run 후 기술·미술·실전 재검수까지 등록 금지.
