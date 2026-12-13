# 표본 방식 시제품 (11-30 검토 때 만든 것)

`docs/plans/2026-11-30_video_sample_runs.md` 검토의 시제품 스크립트. 저장소 도구로 옮기기 전 원본이다(경로가 검토 때 scratchpad 기준일 수 있음). 파일럿 승인 뒤 `tools/mannequin3d/retarget.py` 등으로 정리한다.

**11-30 파일럿: 저장소 도구로 옮겼다.** `tools/mannequin3d/samples.py`(motionlib extract), `retarget.py`(retarget16 + motionlib
섞기·성격 손잡이, 등록 보폭, 로브 규칙, 지나가는 발 보정), `distinct.py`("서로 다른가"), `refpanel.py`(build_pack 참고판 + check_timing C5
베끼기 검사), `request.py --cells 16`. 표본 기록은 `art/requests/gait/samples/`. 여기 스크립트는 기록용으로만 남긴다(경로가 옛 scratchpad).
