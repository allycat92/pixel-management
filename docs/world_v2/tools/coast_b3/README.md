# coast_b3 — 해안선 B3 의 출처 (provenance)

주인 12-02 「훨씬 좋다. 이걸로 가자.」 (`docs/plans/2026-12-01_jarls_and_hegemon_rebellion.md` 10) 로 확정한 해안선 B3 를 만든 스크립트를
그대로 옮겨 둔 곳이다. **`docs_build.py` 나 게임 내보내기(`tools/world/export_v2.py`)에 연결하지 않는다** — 기록과 다시 만들기용.
게임이 읽는 것은 이 결과를 옮겨 놓은 `docs/world_v2/province_labels.png` 와 `docs/world_v2/world_v2.json` 의 기하 값뿐이다.

## 무엇을 바꿨나 (2026-12-02 반영)
- `docs/world_v2/province_labels.png` ← 이 폴더 `final_build.py` 의 `labels.png` (640×360, 0 = 물, i+1 = `_label_keys.json` keys[i]).
  해안은 지역마다 성격이 다르다: 서리 변경 빙하 피오르, 용의 등뼈 산줄기 곶·칼데라 화산(용암 동굴), 붉은 모래 황야 모래 만·사주·석호,
  안개 늪 삼각주·방파 모래섬, 서쪽 숲 리아스와 바위섬, 섬마다 다른 모양(붉은 돛 화산섬, 보물섬 환초, 하피 바위, 종탑 암초, 난파 군도 셋).
  내륙 호수 8곳도 물(0)이다.
- `world_v2.json`: `provinces[].x / y / areaPx`, `map.coast = "B3"`, `map.continent`(거친 윤곽, 참고용), `map.continentNote`, `map.islands`
  (`docs/world_v2/tools/_label_keys.json` 의 `islands` 도). 글·규칙 필드는 손대지 않았다.
- 이웃 216쌍(그래프)은 그대로, 시드는 최대 14.3px 움직였다 (mistshore; 섬 다섯은 자리·크기 새로 — `try_b.py` `ISL_B`).

## 만드는 차례
1. `coast.py` — 땅 마스크: 손으로 그린 거친 해안 다각형(`COAST`)을 프랙탈 값 잡음으로 흔든 뒤 피오르·하구·만·호수를 파고,
   섬은 잡음 덩어리/환초/모난 바위섬(`ATOLL`, `ISLE_POLY`)으로. 본토 시드마다 땅 원판을 남겨 영지가 물에 잠기지 않게 한다.
2. `labels_b.py` — 잡음으로 비튼 보로노이로 영지 번호를 매기고, 영지마다 한 덩어리가 되게 떨어진 조각을 가장 길게 맞닿은 이웃에 붙인다
   (섬 영지는 둘레 바위섬을 가진다).
3. `try_b.py` — 시드를 옛 자리에서 ≤ 15px 안으로 옮기고(`coast.T`, `POS_B`, `nudges.json`), 이웃 그래프를 옛 것과 비교한다.
   `python3 try_b.py fix` 가 그래프가 같아질 때까지 시드를 조금씩 밀어 `nudges.json` 을 쓴다 (B3 는 이 결과 그대로).
4. `final_build.py out` — 설계 자료(`geo.py`, `lore.py`, `places.py`, `overrides.py` — 그 무렵 사본) + 위 마스크·번호로 `out/world_v2.json`,
   `labels.png`, `_label.npy`, `neighbours.json` 을 쓰고 검사(103개)를 돌린다. **여기서 나온 world_v2.json 은 글이 옛 판이라 기하 값만 옮겼다.**
5. `render_b3.py` — 지형 미리보기(`preview.png` 등). 게임의 코드 바탕 `js/map_relief.js` 가 이 compose 를 옮긴 것이다.
6. `validate.py`, `metrics.py` — 옛 판과의 비교·수치.

다시 만들기 (scipy·numpy·Pillow 필요, Galmuri11 TTF 두 개를 `galmuri11.ttf`·`galmuri11b.ttf` 로 이 폴더에 둔다 — 저장소에는 woff2 만 있다):

```
cd docs/world_v2/tools/coast_b3
mkdir -p ref    # B3 이전 판: 시드 이동 거리·이웃 그래프 비교의 기준
git show 8a2f110:docs/world_v2/world_v2.json > ref/world_v2.json
git show 8a2f110:docs/world_v2/province_labels.png > ref/province_labels.png
git show 8a2f110:docs/world_v2/tools/_label_keys.json > ref/_label_keys.json
python3 final_build.py out && python3 render_b3.py
cmp labels.png ../../province_labels.png   # 같아야 한다 (2026-12-02 확인: 같음)
```
(`ref/`, `out/`, `labels.png`, `_label.npy`, `neighbours.json`, 미리보기 PNG 는 만들어지는 것 — 올리지 않는다.)

## 그림 안내 (GPT G60)
- `guides.py` — `art/requests/map_v2/guide_landmask_640x360.png`, `guide_terrain_1280x720.png` 를 저장소 자료에서 만든다.
- `relief_terrain.js` — `reference_b3_terrain_x2.png` (게임 코드 바탕을 지형 색으로, 경계 없이): `node relief_terrain.js OUT.rgb` 뒤 PNG ×2.
- `reference_schematic_x2.png` 와 `docs/world_v2/map_preview*.png` 는 `../render.py` 를 B3 번호 그림(`_label.npy` = labels − 1)으로 돌린 것.
- `reference_b3_preview_x2.png` 는 주인이 본 `render_b3.py` 의 `preview.png`.
