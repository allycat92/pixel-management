# G44 카이 원본 영상 (단계 1)

최종 시트가 아니다. Dot 의 원본 영상 검수(게이트 1) 전에 추출·재채색하지 않는다. 오스윈·세라핀은 카이가 PASS 되거나 주인이 보류를 명시하기 전에는 시작하지 않는다.

## v1 폐기

`kai_run_v1.mp4` (`e37ff3b`) 는 게이트 1 실패. 달린 구간에서 가까운 손이 활시위를 당긴다. 예: 23·27·40·48·56·64·80·96·112·128·144·160. 0·12·18·33 은 시위가 풀려 있다. 파일은 남긴다. 기준은 v2.

## v2

## 파일

| 파일 | 내용 |
|---|---|
| `crop_idle.png` | 게임 `0175bcf` `art/inbox/sheet_hero_kai.png` 첫 칸 크롭. blob `5367db9bebe54643ec9dfd349404ac3c7eea6b79`. 사각형 (27,473,336,879). PNG sha256 `fcfdff1ea562a78d8bba0bc132c0dee1fef916581987108bbbc566b787e6a879`. RGB sha256 `b1f742584f26e02190b18e05a7326fcf7ee54f0e964a54d4f9f7241a0901c974` |
| `ref_frame.png` | 그 크롭을 최근접 약 1.45배로 1280×720 마젠타에 붙인 첫 프레임 입력 |
| `kai_run_v1.mp4` | 폐기. sha256 `cd5ede3ed15c228b57cf710fd9876d12298cc48ab44230a12065f806f5b81136` |
| `contact.png` / `loop.gif` | v1 접촉표·루프 |
| `evidence/bow_n0_vs_n48.png` | v1: 0번 쉼, 48번 시위 당김 |
| `kai_run_v2.mp4` | 1280×720, 24fps, 193프레임, 8.041667초. sha256 `82bc1c86eac9d129cdf3f29b48dab428c5e84c612c1867d1bc37c31d886dfd12` |
| `contact_v2.png` | v2 전체, 0-based 번호 |
| `loop_v2.gif` | v2 프레임 119–142, 42ms |
| `evidence/v2_bow_vs_v1_draw.png` | v1 당김과 v2 시위 비교 |

프레임 0과 `ref_frame.png` 의 평균 절대 차이는 약 2.1(압축). 바이트가 같지는 않다.
