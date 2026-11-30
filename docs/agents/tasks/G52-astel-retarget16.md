# G52 — 아스텔 16칸 달리기 그리기 (표본 방식 시험, GPT 그림)

**주인 승인 (2026-11-30):** 2차 안내 인형(지팡이 얼굴 앞·로브가 다리를 감쌈, `1d160c5`)을 보고 「일단 진행해봐.」
1차 판단: 「달라 보이기는 적당히 달라 보이고, 지팡이와 얼굴이 가까운 건 괜찮은데 지팡이가 얼굴에 가리면 안 돼 … 다리가 로브를 뚫는 것도 지적사항」 — 2차에서 고침.

## 할 일
- 요청서 전체를 먼저 읽는다: `art/requests/gait/robe__hero_astel/retarget16/README.md` (칸별 발 위치·디딤 표, 지팡이 규칙, 로브 규칙, 참고판, 「Prompt for GPT」).
- 기준 그림: 승인된 전투 시트 `art/inbox/sheet_hero_astel.png`(1번 자세 = 대기). 얼굴 크기·비율·색·장식은 대기 그대로(납작하게 하지 말 것).
- 안내 인형 `guide_robe_a.png`(G1~G8) / `guide_robe_b.png`(G9~G16) 위에 아스텔을 16칸 그린다. 안내 인형의 몸·지팡이·발 위치를 따른다.
- **지팡이는 가까운 손. 얼굴과 겹치는 칸(G7~G11)에서는 지팡이가 앞, 얼굴이 가려진다.** 지팡이 길이는 모든 칸 같게(휘거나 늘지 않게).
- **다리(허벅지·무릎·정강이)는 로브 안.** 앞자락은 내딛는 무릎에 밀려 나오고, 뒷자락은 뒤로 찬 정강이에 밀린다(요청서 숫자대로). 자락 아래로 발·발목만 보인다.
- 참고판 `refpanel_robe_1.png`·`_2.png` 의 세라핀 그림은 **보기만 — 베끼지 말 것**(납품 검사가 겹침을 잰다).

## 납품 (art-inbox 브랜치만)
- `art/inbox/gait/retarget16/sheet_hero_astel_run_a.png` (G1~G8) + `art/inbox/gait/retarget16/sheet_hero_astel_run_b.png` (G9~G16), 각 3072×1024, 배경 #FF00FF.
- `art/inbox/gait/sheet_hero_astel_run_a/_b.png`(8칸 자리)는 건드리지 않는다.
- `art/inbox/NOTES.md` 에 절 「gait/retarget16/sheet_hero_astel_run」과 「## 판정 — gait/retarget16/sheet_hero_astel_run」을 적고 멈춘다.
- 스스로 돌려 볼 검사(결과를 보고에): `python3 tools/art/check_delivery.py art/inbox/gait/retarget16/sheet_hero_astel_run_a.png --gait-pair art/inbox/gait/retarget16/sheet_hero_astel_run_b.png --pose art/requests/gait/robe__hero_astel/retarget16/pose.json --copy-check`
- 그림의 좋고 나쁨은 주인이 판단한다. 보고(`agent/gpt-qa` 의 `gpt-qa.md` G52 절)에는 사실만.
