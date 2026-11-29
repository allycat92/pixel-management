# G44 카이 원본 영상 (단계 1)

최종 시트가 아니다. Dot 의 원본 영상 검수(게이트 1) 전에 추출·재채색하지 않는다. 오스윈·세라핀은 카이가 PASS 되거나 주인이 보류를 명시하기 전에는 시작하지 않는다.

## 파일

| 파일 | 내용 |
|---|---|
| `crop_idle.png` | 게임 `0175bcf` `art/inbox/sheet_hero_kai.png` 첫 칸 크롭. blob `5367db9bebe54643ec9dfd349404ac3c7eea6b79`. 사각형 (27,473,336,879). PNG sha256 `fcfdff1ea562a78d8bba0bc132c0dee1fef916581987108bbbc566b787e6a879`. RGB sha256 `b1f742584f26e02190b18e05a7326fcf7ee54f0e964a54d4f9f7241a0901c974` |
| `ref_frame.png` | 그 크롭을 최근접 약 1.45배로 1280×720 마젠타에 붙인 첫 프레임 입력 |
| `kai_run_v1.mp4` | 1280×720, 24fps, 193프레임, 8.041667초. sha256 `cd5ede3ed15c228b57cf710fd9876d12298cc48ab44230a12065f806f5b81136`. 영상 바이트는 그대로 둠 |
| `contact.png` | 0-based 번호가 있는 전체 접촉표 |
| `loop.gif` | 프레임 63–82(포함) 한 구간, 42ms |
| `evidence/bow_n0_vs_n48.png` | 0번은 시위를 당기지 않음. 48번은 시위를 당김 |

프레임 0과 `ref_frame.png` 의 평균 절대 차이는 약 2.1(압축). 바이트가 같지는 않다.
