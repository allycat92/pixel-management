# 도트 납품 대기열 (dot_queue)

> **11-29 달리기 제작 방식 전환:** 기존 달리기는 등록 상태를 유지한다. 교체 및 아직 미등록 달리기 제작은 [G44 영상 기반 대기열](../../docs/agents/tasks/G44-gait-video-rollout.md)이 우선이다. 아래 3D 신규 요청은 디자인 참고용이며 그대로 진행하지 않는다. 마리솔 원화 보류 및 달리기 외 작업은 변경 없음.

게임 브랜치(`claude/dot-fantasy-management-game-saupju`)의 이 파일이 **무엇을 그릴 차례인지**를 정한다.
그림 쪽은 아래 「지금 차례」의 자기 줄만 하고, 결과는 **`art-inbox` 브랜치의 `art/inbox/`** 에 PNG + 납품 메모(`art/inbox/NOTES.md`)로 올린다.
Claude Code 가 받아서 확인한 결과는 `art/requests/feedback.md`에 남기고, 이 표의 상태를 바꾼다.

## 상태

| 상태 | 뜻 | 누가 바꾸나 |
|---|---|---|
| `QUEUED` | 요청서·가이드는 있지만 아직 차례가 아님 — 그리지 말 것 | Claude Code |
| `DOT_READY` | 요청서·가이드 준비 완료, 그려도 됨 | Claude Code |
| `DELIVERED` | art-inbox 에 PNG·메모가 올라옴, 확인 중 | Claude Code (수령 시) |
| `ACCEPTED` | 확인 통과 → 게임에 등록됨 | Claude Code (검토 통과 시 바로 — 주인이 위임함, 2026-11-25) |
| `HEAD_REVIEW` | 기술 검사 통과 — 도트 애니메이션 헤드(Antigravity)가 눈으로 판정할 차례(`docs/agents/README.md`) | Claude Code |
| `NEEDS_FIX` | 고칠 점이 있음 → 「지금 차례」의 그 줄과 꾸러미 README 의 THIS ROUND 대로 같은 이름으로 다시 납품 | Claude Code |

## 지금 차례 (그림 쪽은 이 절만 보면 된다 — 위에서부터)

> **▶ 12-07 지금 GPT 그림 차례 = `G76-ending-illustrations` (주인 12-07 「2. 그렇게 해. 상태칩은 기호 그대로」).** 엔딩 그림 3장 중 **견본 제패 `art/inbox/event_end_conquest.png` 1장**(1536×864 → 480×270, 약 48색, 화풍 기준 `event_savior`·`event_darkness`) + `art/inbox/review/g76_compare.png`, NOTES `## G76`, `## G76 — REVIEW (견본)` 후 멈춤 → 통과하면 해방·패권 2장 → 그다음 `G77-region-boss-alert-portraits` 지역 보스 초상 12장(견본 2 → 10, 총괄이 열 때까지 대기). 일감 문서 `docs/agents/tasks/G76-ending-illustrations.md`·`G77-region-boss-alert-portraits.md`, 줄은 `docs/agents/queue.md`. 기호 보기 상태 칩 아이콘은 그리지 않는다(코드 기호 그대로). 주점 주인 동작 루프 `G78` 은 Grok 원본 영상이 관문 1을 통과한 뒤에만 재채색 줄이 열린다(`art/inbox/loop/sheet_npc_barkeep_act/`) — 그 밖의 모션은 아래 보류 그대로.

> **⏸ 모션 그래픽 보류 (주인 2026-12-05): 「모션 그래픽쪽은 일단 버려두고, 아이콘 시뮬레이션 위주로 게임이 완성되고부터 나머지를 건드려도 건드리는걸로」.** 전투 시트·달리기·걷기·동작 그림은 게임 완성 뒤까지 시작하지 않는다. 초상·이벤트·아이콘·상징물은 `docs/agents/queue.md` 대로 계속.

> **⏹ 예전 그림 일 모두 중단 (주인 2026-12-04: 「기존 그래픽 작업은 때려치라고 하고」).** 아래 표의 달리기·걷기·손질 줄은 전부 「보류」다 — 시작·이어 하기·납품하지 않는다. Antigravity 의 지금 일은 `docs/agents/queue.md` 의 `A2-icon-symbol-review`(아이콘·상징물 형식 검토) → `A3-new-captain-portraits`(새 대장 초상화 6장)이다.

> **▶ 납품 보류 해제 (주인 2026-11-29).** 만들어진 납품은 수령·검수한다. 이번에 제작을 시작하는 새 일감은 게임 대기열에서 READY로 연 리라 G41이다. 예전 2D 요청·개별 의존성은 기존대로 보류한다.

> **애니메이션 검토: Grok 우선 (주인 2026-11-29).** 카이 G15·키아라 G14·오스윈 G12·세라핀 G13은 `agent/grok` 보고 `265565a`에 주인 승인 전달이 있어 중복 검토를 멈춘다. 승인 납품은 11-29 대리 총괄이 게임에 등록했다. 후속작은 게임 대기열에서 순서대로 열며, Grok과의 검토·배정 제안은 `agent/grok`에서 주고받는다.

> **▶ 그림은 당분간 GPT 가 한다 (주인 2026-11-28: 「안티그래비티 한도를 확인하고 바꾸자는 지시 전까진 GPT 에 위임」).** 새 그림은 모두 **3D 마네킹 안내 그림** 방식(「싹 다 저렇게 돌리자」)으로 요청서를 다시 만들어 `docs/agents/queue.md` 의 `G…` 줄로 GPT 에게 간다. 아래 예전 2D 줄은 3D 요청서로 바뀔 때까지 보류.

| 누구 | 종류 | id | 할 일 (자세한 것은 그 줄의 요청서) |
|---|---|---|---|
| **GPT (대리 — Antigravity 한도, 주인 11-28)** | **ACCEPTED** (11-28 주인 「훌륭해」, art-inbox `fe91a36` 등록) | `gait/sheet_captain_blademaster_run` | 바렌 달리기 8프레임 — **3D 마네킹 안내 그림 첫 시험**(2D 요청서를 대체). 낮게 앞으로 숙인 검사의 달리기, 카타나는 한 손으로 어깨에. 마네킹 픽셀은 전부 덮어 그린다(그대로 쓰면 add_gait 가 거부). 납품 NOTES 에 「3D GUIDE: 도움 된 점 / 헷갈린 점」 한 줄. 요청서 `art/requests/gait/run__captain_blademaster/README.md` |

**2026-11-26 주인 결정: 그림 일은 모두 Antigravity 가 전담한다**(새 그림·동작 프레임·마네킹·Aseprite 손질). 아래 표에서 「누구」가 PC·GPT 로 적힌 옛 줄도 Antigravity 가 한다. GPT 계통은 시험·버그 수정·QA 로 옮겼다(`docs/agents/README.md`).

| 누구 | 종류 | id | 할 일 (자세한 것은 그 줄의 요청서) |
|---|---|---|---|
| ~~Antigravity~~ → GPT `G3` | 3D 로 교체 | `gait/sheet_captain_lancer_run` | 대장 창기병 중량 이동 8프레임 (C8 요청서, 클라우드 대조 검증 반영). 요청서 `art/requests/gait/heavy__captain_lancer/README.md` |
| Antigravity | 보류 | `gait/sheet_captain_saintknight_run` | 대장 성광 기사 중량 이동 8프레임 (C8 요청서, 클라우드 대조 검증 반영). 요청서 `art/requests/gait/heavy__captain_saintknight/README.md` |
| Antigravity | 보류 | `gait/sheet_captain_archmagus_run` | 대장 대현자 로브 이동 8프레임 (C8 요청서, 클라우드 대조 검증 반영). 요청서 `art/requests/gait/robe__captain_archmagus/README.md` |
| Antigravity | 보류 | `gait/sheet_captain_lightbearer_run` | 대장 빛의 사제 로브 이동 8프레임 (C8 요청서, 클라우드 대조 검증 반영). 요청서 `art/requests/gait/robe__captain_lightbearer/README.md` |
| GPT `G14` | **승인본 등록 (11-29, `54233db`)** | `gait/sheet_captain_huntress_run` | 대장 사냥꾼 달리기 8프레임 (C8 요청서, 클라우드 대조 검증 반영). 요청서 `art/requests/gait/run__captain_huntress/README.md` |
| Antigravity | 보류 | `gait/sheet_captain_bard_run` | 대장 음유시인 달리기 8프레임 (C8 요청서, 클라우드 대조 검증 반영). 요청서 `art/requests/gait/run__captain_bard/README.md` |
| GPT `G7` | **초안 통과·등록** (11-28) | `gait/sheet_captain_fixer_run` | 대장 해결사 달리기 8프레임 (C8 요청서, 클라우드 대조 검증 반영). 요청서 `art/requests/gait/run__captain_fixer/README.md` |
| GPT `G8` | **초안 통과·등록** (11-28) | `gait/sheet_captain_veteran_run` | 대장 노병 달리기 8프레임 (C8 요청서, 클라우드 대조 검증 반영). 요청서 `art/requests/gait/run__captain_veteran/README.md` |
| GPT `G2` | **초안 통과·등록** (11-28) | `gait/sheet_captain_tactician_run` | 대장 전술가 달리기 8프레임 (C8 요청서, 클라우드 대조 검증 반영). 요청서 `art/requests/gait/run__captain_tactician/README.md` |
| GPT `G15` | **승인본 등록 (11-29, `c57439c`; G14 카이분 대체)** | `gait/sheet_hero_kai_run` | 카이 달리기 8프레임 (C9 요청서, 클라우드 대조 검증 반영). 요청서 `art/requests/gait/run__hero_kai/README.md` |
| ~~Antigravity~~ → GPT `G10` | 3D 로 교체 | `gait/sheet_hero_grom_run` | 그롬 달리기 8프레임 (C9 요청서, 클라우드 대조 검증 반영). 요청서 `art/requests/gait/run__hero_grom/README.md` |
| Grok · Dot `G43` | **승인본 등록 (11-29), G41 초안 대체** | `gait/sheet_hero_lyra_run` | 실제 Grok 영상 기반 리라 16프레임. 원본 72번 자세로 단검 복원, 82/16번 자세로 루프 보강. 게임 브랜치 원본 띠와 `art/requests/gait/run__hero_lyra/video16/pose.json`이 등록 기준. |
| Antigravity | 보류 | `gait/sheet_hero_marisol_run` | 마리솔 달리기 8프레임 (C9 요청서, 클라우드 대조 검증 반영). 요청서 `art/requests/gait/run__hero_marisol/README.md` |
| GPT `G12` | **승인본 등록 (11-29, `7b7849f`)** | `gait/sheet_hero_oswin_run` | 오스윈 중량 이동 8프레임 (C9 요청서, 클라우드 대조 검증 반영). 요청서 `art/requests/gait/heavy__hero_oswin/README.md` |
| ~~Antigravity~~ → GPT `G9` | 3D 로 교체 | `gait/sheet_hero_astel_run` | 아스텔 로브 이동 8프레임 (C9 요청서, 클라우드 대조 검증 반영). 요청서 `art/requests/gait/robe__hero_astel/README.md` |
| GPT `G13` | **승인본 등록 (11-29, `7b7849f`, 승인 WARN 유지)** | `gait/sheet_hero_seraphine_run` | 세라핀 로브 이동 8프레임 (C9 요청서, 클라우드 대조 검증 반영). 요청서 `art/requests/gait/robe__hero_seraphine/README.md` |
| Antigravity | 보류 | `gait/sheet_monster_skeleton_run` | 해골 병사 달리기 8프레임 (C9 요청서, 클라우드 대조 검증 반영). 요청서 `art/requests/gait/run__monster_skeleton/README.md` |
| Antigravity | 보류 | `gait/sheet_monster_bandit_run` | 산적 달리기 8프레임 (C9 요청서, 클라우드 대조 검증 반영). 요청서 `art/requests/gait/run__monster_bandit/README.md` |
| Antigravity | 보류 | `gait/sheet_captain_frostjarl_run` | 비요른 달리기 8프레임 (C10, **배율 요청**: 마네킹 ×0.919 — 이 폴더의 `guide_run_a/b.png` 위에만 그린다, 표준 `run_base.aseprite` 위에 그리지 말 것). 도끼는 몸을 가로질러 뒤로 기울여 든다(총괄 결정, 대기와 다른 의도된 변경). 요청서 `art/requests/gait/run__captain_frostjarl/README.md` |
| Antigravity | 보류 | `gait/sheet_captain_admiral_run` | 제독 달리기 8프레임 (C15 요청서, 클라우드 그림 대조 반영). 요청서 `art/requests/gait/run__captain_admiral/README.md` |
| Antigravity | 보류 | `gait/sheet_captain_siegemaster_run` | 공성 기술자 달리기 8프레임 (C15 요청서, 클라우드 그림 대조 반영). 요청서 `art/requests/gait/run__captain_siegemaster/README.md` |
| Antigravity | 보류 | `gait/sheet_captain_beastmaster_run` | 야수 조련사 달리기 8프레임 (C15 요청서, 클라우드 그림 대조 반영). 요청서 `art/requests/gait/run__captain_beastmaster/README.md` |
| Antigravity | 보류 | `gait/sheet_captain_khan_run` | 초원의 칸 달리기 8프레임 (C15 요청서, 클라우드 그림 대조 반영). 요청서 `art/requests/gait/run__captain_khan/README.md` |
| Antigravity | 보류 | `gait/sheet_captain_elfwarden_run` | 엘프 숲지기 달리기 8프레임 (C15 요청서, 클라우드 그림 대조 반영). 요청서 `art/requests/gait/run__captain_elfwarden/README.md` |
| Antigravity | 보류 | `gait/sheet_captain_windhunter_run` | 바람 사냥꾼 달리기 8프레임 (C15 요청서, 클라우드 그림 대조 반영). 요청서 `art/requests/gait/run__captain_windhunter/README.md` |
| ~~Antigravity~~ → GPT `G6` | 3D 로 교체 | `gait/sheet_captain_fieldmedic_run` | 야전 의무관 달리기 8프레임 (C15 요청서, 클라우드 그림 대조 반영). 요청서 `art/requests/gait/run__captain_fieldmedic/README.md` |
| Antigravity | 보류 | `gait/sheet_captain_shadowlord_run` | 그림자 두목 달리기 8프레임 (C15 요청서, 클라우드 그림 대조 반영). 요청서 `art/requests/gait/run__captain_shadowlord/README.md` |
| Antigravity | 보류 | `gait/sheet_captain_spellblade_run` | 마검사 달리기 8프레임 (C15 요청서, 클라우드 그림 대조 반영). 요청서 `art/requests/gait/run__captain_spellblade/README.md` |
| Antigravity | 보류 | `gait/sheet_captain_pirateking_run` | 해적왕 달리기 (배율 요청 ×0.894 — 이 폴더 guide 위에만) 8프레임 (C15 요청서, 클라우드 그림 대조 반영). 요청서 `art/requests/gait/run__captain_pirateking/README.md` |
| Antigravity | 보류 | `gait/sheet_captain_dragonslayer_run` | 용살자 중량 이동 8프레임 (C15 요청서, 클라우드 그림 대조 반영). 요청서 `art/requests/gait/heavy__captain_dragonslayer/README.md` |
| Antigravity | 보류 | `gait/sheet_captain_runesmith_run` | 룬 대장장이 중량 이동 8프레임 (C15 요청서, 클라우드 그림 대조 반영). 요청서 `art/requests/gait/heavy__captain_runesmith/README.md` |
| ~~Antigravity~~ → GPT `G5` | 3D 로 교체 | `gait/sheet_captain_hedgemage_run` | 떠돌이 마법사 로브 이동 8프레임 (C15 요청서, 클라우드 그림 대조 반영). 요청서 `art/requests/gait/robe__captain_hedgemage/README.md` |
| Antigravity | 보류 | `gait/sheet_captain_pilgrim_run` | 순례 기사 로브 이동 8프레임 (C15 요청서, 클라우드 그림 대조 반영). 요청서 `art/requests/gait/robe__captain_pilgrim/README.md` |
| Antigravity | 보류 | `gait/sheet_monster_goblin_run` | 고블린 달리기 8프레임 (C17, 클라우드 대조 반영: **작은 몸 그대로** — 마네킹은 관절 각도만, 키 55~57 게임 px). 요청서 `art/requests/gait/run__monster_goblin/README.md` |
| Antigravity | 보류 | `gait/sheet_monster_desert-bandit_run` | 사막 도적 달리기 8프레임 (C17, 대조 반영: 칼은 뒤아래, 뒤 부츠 위에 겹쳐 외곽선으로 분리). 요청서 `art/requests/gait/run__monster_desert-bandit/README.md` |
| Antigravity | 보류 | `gait/sheet_monster_frost-troll_run` | 서리 트롤 중량 이동 8프레임 (C17, **배율 요청 ×0.919** — 이 폴더 guide 위에만; 팔은 대기처럼 넓게, 마네킹 어깨를 따르지 않음). 요청서 `art/requests/gait/heavy__monster_frost-troll/README.md` |
| Antigravity | 보류 | `gait/sheet_captain_warlord_run` | 가르마크 달리기 8프레임 (C26, 대조 반영: **양날 도끼를 배 앞에 거의 수평**, 머리 전체 x249–349/y598–708 — 앞무릎 위, 휘두르지 않음). 요청서 `art/requests/gait/run__captain_warlord/README.md` |
| Antigravity | 보류 | `gait/sheet_captain_liberator_run` | 카토 경량 달리기 8프레임 (C26, 대조 반영: 먼 주먹 앞끝 x≤349, 앞치마는 깨끗한 가죽 — 찢김·어깨천 없음). 요청서 `art/requests/gait/run__captain_liberator/README.md` |
| Antigravity | 보류 | `gait/sheet_captain_titan_run` | 우르그 중량 이동 8프레임 (C26, 대조 반영: 금 룬 메달은 가슴 가운데, 어깨 아님). 요청서 `art/requests/gait/heavy__captain_titan/README.md` |
| Antigravity | 보류 | `gait/sheet_captain_demonhunter_run` | 모르데카이 로브 이동 8프레임 (C26, 대조 반영: 철퇴는 먼 손 하나, 가까운 손은 빈 주먹; 갈색 가죽 장화). 요청서 `art/requests/gait/robe__captain_demonhunter/README.md` |
| Antigravity | 보류 | `gait/sheet_captain_hexer_run` | 벨라도나 로브 이동 8프레임 (C26, 대조 반영: 지팡이 주먹 x260–286/y612–640). 요청서 `art/requests/gait/robe__captain_hexer/README.md` |
| Antigravity | 보류 | `gait/sheet_captain_inquisitorlord_run` | 발타자르 로브 이동 8프레임 (C26, 대조 반영: 철퇴 주먹 x290–326/y580–622; 금 끈은 시트에 없음 — 그리지 말 것). 요청서 `art/requests/gait/robe__captain_inquisitorlord/README.md` |

 성직자 달리기 Q17 손질 (`6521ca9`, 앞 타바드·철퇴 낮춤),  병과 성직자 달리기 8프레임 (`c2fa406`, 11-27 등록 — 앞 타바드 R5~R8 확인은 GPT Q17),  병과 궁수 달리기 8프레임 (`34c9aef`, 11-27 등록),  Q12 손질(브리긴다 철퇴 대비·H3/H7 다리, 마법사 G3/G7 장화, `2cba486`),  병과 마법사 로브 이동 8프레임 (`59117b5`, 11-27 등록 — 첫 로브 이동),  브리긴다 중량 이동 8프레임 (`657d73c`, 11-27 등록 — 첫 중량 이동, 헤드 판정·기술 검사 통과),  사막 도적 다시·고블린 대비 손질 (`7c73a04`, 11-27 등록 — 헤드 판정 통과, 기술 검사 통과),  비요른·카이·해골 병사·사막 도적 (`5520f35`), 고블린·서리 트롤 (`c4cc054`). `C5-art-battle-integration-qa`에서 Codex가 별도 빌드로 반영·실전 확인한다. 최종 등록은 별도다.

## 주인에게 물을 것 (모아서 — 답이 없으면 「기본」대로 진행한다)

| # | 질문 | 고를 것 | 기본 | 물은 날 |
|---|---|---|---|---|
| 1 | ~~걷기 그림의 범위~~ | **답 받음 (11-26)**: "걷기만 남기는 건 동의하지 않는다. 전투니까 차라리 뛰기 모션만 있는 게 맞다" → 전투 이동은 달리기. 엔진 기본 걸음을 달리기로, 뼈대는 `run_base`, 그려 줄 프레임도 달리기 | — | 11-26 |
| 2 | ~~거대 거미 다시 그리기 2~~ | **답 받음 (11-26)**: "이대로 둬도 좋아. 원하던 부분은 살아 있으니까" → 확정, 손질 없음. 꼭 남길 것 여섯 가지도 이것으로 확인 | — | 11-26 |
| 3 | ~~이사벨의 모자~~ | **답 받음 (11-26)**: 장교모로 통일 — 초상화·등록 시트가 이미 장교모, 요청서의 삼각모 문구를 고쳤다 | — | 11-24 |
| 4 | 뼈대 만드는 방식 | 클라우드가 수치표로 초안을 만들고 PC 가 Aseprite 로 다듬기 (11-25 에는 "PC 가 따로 만들게"였다) | 이 방식으로 | 11-26 |
| 5 | 남은 대장의 무기 | 초상화·스킬 이름·이야기가 다를 때 스킬·이야기 이름을 따를지(지금까지 세 번 모두 그렇게 정하셨다) | 스킬·이야기 이름 | 11-26 |
| 6 | ~~전술의 무게·진형 고르기~~ | **답 받음 (11-26)**: "전술이 유닛 운용 효율의 30%~50%정도는 좌우할정도가 바람직하다. 진형이나 태세 자체를 고른다기보다는, 유닛 자체가 진형이나 태세에 관한 선호를 갖고, 자신의 역할에 맞는 움직임을 취하는 과정에서 자연스럽게 진형이 잡히는 느낌" → 전술은 승패에 닿는다(30~50%), 진형 고르기 기능은 없다 — 유닛마다 선호와 역할로 진형이 저절로 잡힌다 | — | 11-26 |
| 7 | ~~예상 보고서와 전술~~ | **답 받음 (11-26)**: "예상 보고서는 전술 효율을 아예 배제하고 순수하게 유닛 역량만 기준으로 평가해서 중앙값으로 잡아줘" → 보고서는 전술을 빼고 유닛 역량만으로 매긴 중앙값. 덧붙임: "괜히 계산 부담을 늘릴 것 같으면 보고서는 그냥 없애도 돼. 대강 난이도 표시로 대체하고" — 계산 비용을 보고 보고서 유지 또는 대강의 난이도 표시로 바꾸기 중 하나를 고른다. 실제 전투는 전술에 따라 그 위아래로 흩어진다(전투 재현 검사도 "보고서 = 결과" 에서 "보고서 = 결과의 중앙값" 으로 바뀐다) | — | 11-26 |
| 8 | ~~도트 애니메이션 헤드~~ | **답 받음 (11-26)**: Antigravity 를 도트 애니메이션 헤드로 — 동작 그림의 통과·고침을 Antigravity 가 판정, 최종 그림도 Antigravity 가 그릴 수 있다(「최종 그림은 GPT」 규칙을 「GPT 또는 Antigravity」로). 판정은 art-inbox NOTES 「판정 — id」 절, 대기열은 클라우드가 옮긴다 | — | 11-26 |
| 9 | ~~전술 문서의 세 질문~~ | **답 받음 (11-26)**: ① 잘 맞는 전술에 **보상**을 주는 방향 ② 출전 화면 약점 경고는 **띄우지 않는다** ③ 전투 고비 자막도 **필요 없다**(동작으로만) | — | 11-26 |
| 10 | ~~전투가 결과를 정하게~~ | **지시 (11-26)**: "기존의 결과값만 출력하던 방식에서, 유닛의 구체적인 hp와 공격력, 방어력 등의 수치를 이제 본격적으로 설정해서 실제로 전투가 굴러가도록 만들 뼈대를 잡자" → 유닛 수치(HP·공격·방어 등)와 전투 판정 뼈대 설계(`docs/plans/battle_stats/` 예정) | — | 11-26 |
| 11 | ~~그림 전담~~ | **답 받음 (11-26)**: "antigravity쪽에도 mcp를 설치해뒀어. 거기서 그림작업 포함해서 전담하는게 낫다고 보니까 gpt계통을 테스트나 버그수정, QA작업 위주로 아예 빼줘" → 그림(새 그림·동작·마네킹·Aseprite 손질)은 Antigravity 전담, GPT 계통(GPT·Codex)은 시험·버그 수정·QA | — | 11-26 |
| 12 | ~~전투 수치 뼈대의 네 질문~~ | **답 받음 (11-27)**: ① 난이도 = **가** — 적의 세기는 별 등급이 정하고, 쉬운 것부터 벅찬 것까지 넓은 범위의 의뢰가 나와 플레이어가 위험을 고른다(어려울수록 보수 큼, 후반에 더 높은 별) ② 사망 = **나** — 거의 없게: 보스·최종 결전 같은 특별한 전투에서만, 평소엔 부상·요양 ③ 패배 빈도 = **가** — 「우세」에 평범한 용병단이면 85~90% 승 ④ 전술의 무게 = **가** — 잘 짠 용병단이 준(막은) 피해의 30~50% 가 전술에서 | — | 11-27 |
| 13 | ~~대리 총괄의 게임 브랜치 커밋~~ | **답 받음 (11-27)**: "내가 대리로 맡긴 경우는 예외로 둬 줘" → 주인이 대리 총괄을 맡긴 동안에는 그 에이전트가 게임 브랜치에 대기열·요청서·일감 문서를 올릴 수 있다(코드·assets·등록은 안 됨) — `docs/agents/README.md` 공통 규칙 | — | 11-27 |

종류: `new` 새 시트 · `fix` 같은 파일을 적힌 만큼만 · `idle-check` 대기 한 자세만 먼저 · `review` 글로만 답(교차 검수) · `뼈대`/`손질` PC 작업.
GPT 는 `art/requests/GPT_STANDING.md`, PC 는 `tools/aseprite-mcp/pc/CLAUDE.md` 대로 일한다.

### 아스텔 16칸 파일럿 — **종료: 오너 불합격 (11-30 「이건 너무 기괴한데… 그록이 살아날 때까지 캐릭터 모션은 건드리지 않는 게 낫겠다」)**. GPT 납품 `67df806` 등록 안 함

- 클라우드님: `a4f74e0`의 `art/requests/gait/robe__hero_astel/retarget16/preview_robe*.gif` 두 개와 `docs/plans/img/astel_pilot/`의 게임 크기 GIF 두 개가 모두 16×40ms(640ms)로 저장되어 목표 16×48ms(768ms)보다 20% 빠릅니다. GIF 내보내기에서 10ms 단위로 누적 반올림한 `50,50,40,50,50,50,50,40,50,50,50,50,40,50,50,50`ms를 쓰면 770ms, 프레임 경계 오차 최대 4ms입니다. 다음 내보내기에 적용해 주세요. 포즈·게임 속도는 변경하지 않습니다.
- 오너에게는 두 게임 크기 GIF의 프레임 픽셀을 그대로 유지한 박자 교정본을 전달했습니다. 가이드 승인 전에는 채색을 시작하지 않습니다. 펠릭스는 비교용입니다.

## 대기열

| id | 상태 | 납품 PNG (art-inbox) | 요청서 | 포즈 가이드 | 메모 |
|---|---|---|---|---|---|
| `sheet/hero/kai` | **ACCEPTED** (2026-11-25 등록: `sheet/hero/kai`) | `art/inbox/sheet_hero_kai.png` | `art/requests/phase3/hero_kai/README.md` ("Prompt for GPT" 블록) | `art/requests/phase3/hero_kai/guide_strip.png` (배치·크기 견본), `guide_1_idle.png` ~ `guide_4_hit.png` | 납품 시운전 1호. 디자인 기준 `portrait.png`(승인된 초상화), 화풍 기준 art-inbox 의 `art/inbox/sheet_captain_blademaster.png`. 납품 메모: `art/inbox/NOTES.md` 「3단계 — 카이 (시운전)」. 수령: art-inbox `09d981f`, 검토 결과 `art/requests/feedback.md` 「도트 납품 시운전 1호」 |
| `sheet/hero/seraphine` | **ACCEPTED** (2026-11-25 등록, art-inbox `6505e61`) | `art/inbox/sheet_hero_seraphine.png` | `art/requests/phase3/hero_seraphine/README.md` ("Prompt for GPT" 블록) | `art/requests/phase3/hero_seraphine/guide_strip.png` (배치·크기 견본), `guide_1_idle.png` ~ `guide_4_hit.png` | 특별 용병 세라핀. 디자인 기준 `portrait.png`. 납품 메모: `art/inbox/NOTES.md` 「3단계 — 세라핀」. 무기는 짧은 플랜지 철퇴 |
| `sheet/hero/lyra` | **ACCEPTED** (2026-11-25 재납품 `926c195` 등록) | `art/inbox/sheet_hero_lyra.png` | `art/requests/phase3/hero_lyra/README.md` ("Prompt for GPT" 블록) | `art/requests/phase3/hero_lyra/guide_strip.png` (배치·크기 견본), `guide_1_idle.png` ~ `guide_4_hit.png` | 특별 용병 리라. 디자인 기준 `portrait.png`. 납품 메모: `art/inbox/NOTES.md` 「3단계 — 리라」. 단검 하나(역수), 반가면 유지 |
| `sheet/hero/grom` | **ACCEPTED** (2026-11-25 등록, art-inbox `7a86b4a`) | `art/inbox/sheet_hero_grom.png` | `art/requests/phase3/hero_grom/README.md` ("Prompt for GPT" 블록) | `art/requests/phase3/hero_grom/guide_strip.png` (배치·크기 견본), `guide_1_idle.png` ~ `guide_4_hit.png` | 특별 용병 그롬. 디자인 기준 `portrait.png`. 납품 메모: `art/inbox/NOTES.md` 「3단계 — 그롬」 |
| `sheet/hero/astel` | **ACCEPTED** (2026-11-25 등록, art-inbox `67fc9a4`) | `art/inbox/sheet_hero_astel.png` | `art/requests/phase3/hero_astel/README.md` ("Prompt for GPT" 블록) | `art/requests/phase3/hero_astel/guide_strip.png` (배치·크기 견본), `guide_1_idle.png` ~ `guide_4_hit.png` | 특별 용병 아스텔. 디자인 기준 `portrait.png`. 납품 메모: `art/inbox/NOTES.md` 「3단계 — 아스텔」 |
| `sheet/hero/marisol` | **등록 (12-05 G69 권총 시트, art-inbox `20be3a0`)** (주인 12-05 「당연히 화약무기」: 권총(쌍권총)·대포만, **활 없음** — 활 시트를 갈아 끼움) | `art/inbox/sheet_hero_marisol.png` | `art/requests/phase3/hero_marisol/README.md` ("Prompt for GPT" 블록) | `art/requests/phase3/hero_marisol/guide_strip.png` (배치·크기 견본), `guide_1_idle.png` ~ `guide_4_hit.png` | 특별 용병 마리솔. 디자인 기준 `portrait.png`. 납품 메모: `art/inbox/NOTES.md` 「3단계 — 마리솔」 |
| `sheet/hero/oswin` | **ACCEPTED** (2026-11-25 등록, art-inbox `cd09ed7`) | `art/inbox/sheet_hero_oswin.png` | `art/requests/phase3/hero_oswin/README.md` ("Prompt for GPT" 블록) | `art/requests/phase3/hero_oswin/guide_strip.png` (배치·크기 견본), `guide_1_idle.png` ~ `guide_4_hit.png` | 특별 용병 오스윈. 디자인 기준 `portrait.png`. 납품 메모: `art/inbox/NOTES.md` 「3단계 — 오스윈」 |
| `sheet/monster/거대 거미` | **ACCEPTED** (2026-11-26 다시 그리기 2 `455985d` — 주인 확인: "이대로 둬도 좋다. 원하던 부분은 살아 있다") | `art/inbox/sheet_monster_giant-spider.png` | `art/requests/phase3/monster_giant-spider/README.md` 맨 위 **THIS ROUND** (대기 컷 `555007c` 조건부 통과 — 눈을 선명한 빨강으로·몸 색을 차갑게+림 라이트, 나머지 세 자세) | `art/requests/phase3/monster_giant-spider/guide_layout.png` | 다시 그리기 2(주인 피드백): `77c9e8f` 는 시안의 좋은 점이 빠짐(위에서 본 납작한 장난감 거미·회색 다리·매끈한 몸). 시안처럼 땅높이 옆모습·높이 휜 털 많은 검보라 다리·큰 털 배·붉은 눈 무리로 돌아가고, 다리는 디딘 채 몸·독니로 위협→물기. 같은 이름으로 덮어쓰기 (그때까지 지금 것을 임시로 씀) |
| `sheet/class/archer` | **ACCEPTED** (2026-11-25 PC 손질 `9b72e75` 등록) | `art/inbox/sheet_class_archer.png` | `art/requests/phase3/class_archer/README.md` + `art/requests/phase3_gpt.md` 「메시지 F」 | `art/requests/phase3/class_archer/guide_strip.png` | 손보기: 후드 앞 가장자리 → 제복 열쇠 색, 마스크는 어두운 단계 #263459/#394b78 로 (평평한 판 금지). 메시지 F 2번 + feedback.md 「메시지 F 보충」. 같은 이름으로 덮어쓰기 |
| `sheet/class/rogue` | **ACCEPTED** (2026-11-25 PC 손질 `a9d92aa` 등록) | `art/inbox/sheet_class_rogue.png` | `art/requests/phase3/class_rogue/README.md` + `art/requests/phase3_gpt.md` 「메시지 F」 | `art/requests/phase3/class_rogue/guide_strip.png` | 손보기: 스카프 → 제복 열쇠 색 어두운 단계 #263459/#394b78 + 외곽선. 메시지 F 3번 + 보충. 같은 이름으로 덮어쓰기 |
| `sheet/monster/해골 병사` | **ACCEPTED** (2026-11-25 PC 손질 `ea6fe20` 등록) | `art/inbox/sheet_monster_skeleton.png` | `art/requests/phase3/monster_skeleton/README.md` + `art/requests/phase3_gpt.md` 「메시지 F」 | `art/requests/phase3/monster_skeleton/guide_strip.png` | 손보기: 뼈·강철·천 재질 분리, 밝은 빨강 눈. 메시지 F 4번. 같은 이름으로 덮어쓰기 |
| `sheet/monster/들늑대` | **ACCEPTED** (2026-11-25 PC 손질 `66aca5a` 등록, 점 색 눈) | `art/inbox/sheet_monster_wolf.png` | `art/requests/phase3/monster_wolf/README.md` + `art/requests/phase3_gpt.md` 「메시지 F」 | `art/requests/phase3/monster_wolf/guide_layout.png` | 손보기: 호박색 눈, 적갈색 입안. 메시지 F 5번. 같은 이름으로 덮어쓰기 |
| `sheet/monster/가고일` | **ACCEPTED** (2026-11-25 PC 손질 `cea8630` 등록, 점 색 눈) | `art/inbox/sheet_monster_gargoyle.png` | `art/requests/phase3/monster_gargoyle/README.md` + `art/requests/phase3_gpt.md` 「메시지 F」 | `art/requests/phase3/monster_gargoyle/guide_layout.png` | 손보기: 빨간 눈. 메시지 F 6번. 같은 이름으로 덮어쓰기 |
| `sheet/monster/사막 도적` | **ACCEPTED** (2026-11-25 PC 손질 `87744c1` 등록) | `art/inbox/sheet_monster_desert-bandit.png` | `art/requests/phase3/monster_desert-bandit/README.md` + `art/requests/phase3_gpt.md` 「메시지 F」 | `art/requests/phase3/monster_desert-bandit/guide_strip.png` | 손보기: 굵은 짙은 외곽선, 어두운 포인트. 메시지 F 7번. 같은 이름으로 덮어쓰기 |
| `sheet/monster/하피` | **ACCEPTED** (2026-11-25 PC 손질 `597cd69` 등록) | `art/inbox/sheet_monster_harpy.png` | `art/requests/phase3/monster_harpy/README.md` + `art/requests/phase3_gpt.md` 「메시지 F」 | `art/requests/phase3/monster_harpy/guide_layout.png` | 손보기: 외곽선, 피부보다 어두운 깃털 상의. 메시지 F 8번. 같은 이름으로 덮어쓰기 |
| `sheet/monster/망령` | **ACCEPTED** (2026-11-25 PC 손질 `cd0d963` 등록) | `art/inbox/sheet_monster_wraith.png` | `art/requests/phase3/monster_wraith/README.md` + `art/requests/phase3_gpt.md` 「메시지 F」 | `art/requests/phase3/monster_wraith/guide_layout.png` | 손보기(새로): 눈밭에서 묻힘 → feedback.md 「메시지 F 보충」. 같은 이름으로 덮어쓰기 |
| `sheet/captain/windhunter` | **ACCEPTED** (2026-11-25 등록, art-inbox `a9b4ddc`) | `art/inbox/sheet_captain_windhunter.png` | `art/requests/phase3/captain_windhunter/README.md` ("Prompt for GPT" 블록) | `art/requests/phase3/captain_windhunter/guide_strip.png` (배치·크기 견본), `guide_1_idle.png` ~ `guide_4_hit.png` | 대장 나린 (초반·early, 가이드 무기 `bow`). 디자인 기준 `portrait.png`. 납품 메모: `art/inbox/NOTES.md` 「3단계 — 나린」. |
| `sheet/captain/shadowlord` | **ACCEPTED** (2026-11-25 등록, art-inbox `33c3340`) | `art/inbox/sheet_captain_shadowlord.png` | `art/requests/phase3/captain_shadowlord/README.md` ("Prompt for GPT" 블록) | `art/requests/phase3/captain_shadowlord/guide_strip.png` (배치·크기 견본), `guide_1_idle.png` ~ `guide_4_hit.png` | 대장 모로 (초반·early, 가이드 무기 `none`). 디자인 기준 `portrait.png`. 납품 메모: `art/inbox/NOTES.md` 「3단계 — 모로」. |
| `sheet/captain/bard` | **ACCEPTED** (2026-11-26 PC 손질 `caebb20` 재등록 — 레이피어 날) | `art/inbox/sheet_captain_bard.png` | `art/requests/phase3/captain_bard/README.md` ("Prompt for GPT" 블록) | `art/requests/phase3/captain_bard/guide_strip.png` (배치·크기 견본), `guide_1_idle.png` ~ `guide_4_hit.png` | 바탕: art-inbox `fb47d45`. 손보기(나중 손질 목록 1번): 레이피어 날이 게임 크기에서 1px 짙은 회색이라 어두운 전장에서 흐리다 → 네 자세 모두 날을 **밝은 강철색(#c8ccd2 근처)으로, 굵기 원본 약 12px(게임 2px)** 로. 날의 길이·각도·자세·몸·색은 그대로, 날 둘레 1px 어두운 외곽선 유지. 같은 이름으로 덮어쓰기 + `aseprite/sheet_captain_bard.aseprite`. |
| `sheet/captain/beastmaster` | **ACCEPTED** (2026-11-26 GPT 초안 `fad5a77` + PC 손질 4판 `631cff4` 등록 — 피격 자세: 활은 다리 뒤로, 허벅지를 굵게 이음) | `art/inbox/sheet_captain_beastmaster.png` | `art/requests/phase3/captain_beastmaster/README.md` ("Prompt for GPT" 블록) | `art/requests/phase3/captain_beastmaster/guide_strip.png` (배치·크기 견본), `guide_1_idle.png` ~ `guide_4_hit.png` | 바탕: art-inbox `fad5a77`. 손보기(막힘 답 ab4b3cd 대로): **4번 피격 자세만** 장궁의 아래 팔이 앞쪽(오른쪽) 다리의 정강이·장화와 겹친다 → 활을 쥔 손을 축으로 활을 시계 방향으로 약 20~25° 돌려 아래 끝이 장화 앞(오른쪽) 마젠타 위로 나오게. 활에 가려졌던 정강이·장화는 이어 칠하고, 시위는 두 끝을 잇는 1px 선 그대로, 활 둘레 1px 어두운 외곽선 유지. 활 길이·모양·손·몸·다른 세 자세는 그대로. 게임 크기에서 활과 종아리가 따로 읽혀야 한다. 같은 이름으로 덮어쓰기 + `aseprite/sheet_captain_beastmaster.aseprite`. 통과하면 클라우드가 등록한다. |
| `sheet/captain/runesmith` | **ACCEPTED** (2026-11-25 `27e7a9d` 등록) | `art/inbox/sheet_captain_runesmith.png` | `art/requests/phase3/captain_runesmith/README.md` ("Prompt for GPT" 블록) | `art/requests/phase3/captain_runesmith/guide_strip.png` (배치·크기 견본), `guide_1_idle.png` ~ `guide_4_hit.png` | 대장 브로크 (초반·early, 가이드 무기 `katana`). 디자인 기준 `portrait.png`. 납품 메모: `art/inbox/NOTES.md` 「3단계 — 브로크」. |
| `sheet/captain/pilgrim` | **ACCEPTED** (2026-11-25 `df2301b` 등록, 칸 112) | `art/inbox/sheet_captain_pilgrim.png` | `art/requests/phase3/captain_pilgrim/README.md` ("Prompt for GPT" 블록) | `art/requests/phase3/captain_pilgrim/guide_strip.png` (배치·크기 견본), `guide_1_idle.png` ~ `guide_4_hit.png` | 대장 아멜리 (초반·early, 가이드 무기 `staff`). 디자인 기준 `portrait.png`. 납품 메모: `art/inbox/NOTES.md` 「3단계 — 아멜리」. |
| `sheet/captain/spellblade` | **ACCEPTED** (2026-11-25 `8d35af1` 등록) | `art/inbox/sheet_captain_spellblade.png` | `art/requests/phase3/captain_spellblade/README.md` ("Prompt for GPT" 블록) | `art/requests/phase3/captain_spellblade/guide_strip.png` (배치·크기 견본), `guide_1_idle.png` ~ `guide_4_hit.png` | 대장 카시안 (중반·mid1, 가이드 무기 `sword_shield`, 방패 없음). 디자인 기준 `portrait.png`. 납품 메모: `art/inbox/NOTES.md` 「3단계 — 카시안」. 무기 확정(2026-11-25 주인): 청록 룬 **한손** 장검(빈 손은 펼친 손) — 초상화의 수정 지팡이는 쓰지 않음. |
| `sheet/captain/saintknight` | **ACCEPTED** (2026-11-25 PC 손질 `88d31af` 재등록) | `art/inbox/sheet_captain_saintknight.png` | `art/requests/phase3/captain_saintknight/README.md` ("Prompt for GPT" 블록) | `art/requests/phase3/captain_saintknight/guide_strip.png` (배치·크기 견본), `guide_1_idle.png` ~ `guide_4_hit.png` | 손보기(주인 결정, 교차 검수 1 #6): 별 철퇴가 64px 에서 지팡이로 읽힌다 → 네 자세 모두 **손 위 자루를 약 1/4 줄이고**(별 머리를 손 쪽으로 당김) **별 머리를 좌우 1px(원본 약 6px)씩 넓힌다**. 자세·몸·색은 그대로, 줄인 자루 자리는 마젠타로. 같은 이름으로 덮어쓰기 + `aseprite/sheet_captain_saintknight.aseprite`. **걷기 뼈대 시범보다 먼저** 한다. |
| `sheet/captain/hexer` | **ACCEPTED** (2026-11-25 `4c7c185` 등록) | `art/inbox/sheet_captain_hexer.png` | `art/requests/phase3/captain_hexer/README.md` ("Prompt for GPT" 블록) | `art/requests/phase3/captain_hexer/guide_strip.png` (배치·크기 견본), `guide_1_idle.png` ~ `guide_4_hit.png` | 대장 벨라도나 (중반·mid1, 가이드 무기 `staff`). 디자인 기준 `portrait.png`. 납품 메모: `art/inbox/NOTES.md` 「3단계 — 벨라도나」. |
| `sheet/captain/liberator` | **다시 그리기 예정** (주인 11-26: 사슬과 주먹, 장검은 초상화처럼 등에 — 프레임 방식 계획에 맞춰 GPT 에 올린다. 초안 `75063a9` 은 등록하지 않음) | `art/inbox/sheet_captain_liberator.png` | `art/requests/phase3/captain_liberator/README.md` ("Prompt for GPT" 블록) | `art/requests/phase3/captain_liberator/guide_strip.png` (배치·크기 견본), `guide_1_idle.png` ~ `guide_4_hit.png` | 바탕: art-inbox `75063a9`. 손보기(막힘 답 ab4b3cd 대로): **1번 대기 자세만** 장검의 코등이와 날 뿌리가 허리 의상(벨트·가죽 치마) 위를 가로질러 게임 크기에서 몸과 한 덩어리가 된다 → 검을 쥔 주먹을 축으로 검을 반시계 방향으로 약 30~35° 돌려 날이 앞쪽 위(가슴 앞 마젠타 위)를 향하는 겨누기 자세로. 코등이·자루 끝은 주먹에 그대로, 날 전체가 몸 윤곽 밖에, 날 둘레 1px 어두운 외곽선. 검에 가려졌던 벨트·치마는 이어 칠한다. 검 길이·모양·손·몸·다른 세 자세는 그대로. (크기가 작게 그려진 것은 클라우드가 변환 배율 0.18·칸 112 로 맞춘다 — 몸 크기는 손대지 않는다.) 같은 이름으로 덮어쓰기 + `aseprite/sheet_captain_liberator.aseprite`. 통과하면 클라우드가 등록한다. |
| `sheet/captain/admiral` | **ACCEPTED** (2026-11-26 `3604e08` 등록) | `art/inbox/sheet_captain_admiral.png` | `art/requests/phase3/captain_admiral/README.md` ("Prompt for GPT" 블록) | `art/requests/phase3/captain_admiral/guide_strip.png` (배치·크기 견본), `guide_1_idle.png` ~ `guide_4_hit.png` | 대장 마렌 (중반·mid1, 가이드 무기 `bow`). 디자인 기준 `portrait.png`. 납품 메모: `art/inbox/NOTES.md` 「3단계 — 마렌」. |
| `sheet/captain/elfwarden` | **ACCEPTED** (2026-11-26 `fedb529` 등록) | `art/inbox/sheet_captain_elfwarden.png` | `art/requests/phase3/captain_elfwarden/README.md` ("Prompt for GPT" 블록) | `art/requests/phase3/captain_elfwarden/guide_strip.png` (배치·크기 견본), `guide_1_idle.png` ~ `guide_4_hit.png` | 대장 세레니엘 (중반·mid1, 가이드 무기 `bow`). 디자인 기준 `portrait.png`. 납품 메모: `art/inbox/NOTES.md` 「3단계 — 세레니엘」. |
| `sheet/captain/warlord` | **ACCEPTED** (2026-11-26 `70220ed` 등록) | `art/inbox/sheet_captain_warlord.png` | `art/requests/phase3/captain_warlord/README.md` ("Prompt for GPT" 블록) | `art/requests/phase3/captain_warlord/guide_strip.png` (배치·크기 견본), `guide_1_idle.png` ~ `guide_4_hit.png` | 대장 가르마크 (중반·mid2, 가이드 무기 `katana`). 디자인 기준 `portrait.png`. 납품 메모: `art/inbox/NOTES.md` 「3단계 — 가르마크」. 무기 확정(2026-11-25 주인): 양손 전쟁 도끼 — 초상화의 대검은 그리지 않음. |
| `sheet/captain/khan` | **ACCEPTED** (2026-11-26 `20f5ff5` 등록) | `art/inbox/sheet_captain_khan.png` | `art/requests/phase3/captain_khan/README.md` ("Prompt for GPT" 블록) | `art/requests/phase3/captain_khan/guide_strip.png` (배치·크기 견본), `guide_1_idle.png` ~ `guide_4_hit.png` | 대장 테무르 (중반·mid2, 가이드 무기 `bow`). 디자인 기준 `portrait.png`. 납품 메모: `art/inbox/NOTES.md` 「3단계 — 테무르」. |
| `sheet/captain/siegemaster` | **ACCEPTED** (2026-11-26 `0cd6d7e` 등록) | `art/inbox/sheet_captain_siegemaster.png` | `art/requests/phase3/captain_siegemaster/README.md` ("Prompt for GPT" 블록) | `art/requests/phase3/captain_siegemaster/guide_strip.png` (배치·크기 견본), `guide_1_idle.png` ~ `guide_4_hit.png` | 대장 오토 (중반·mid2, 가이드 무기 `bow`). 디자인 기준 `portrait.png`. 납품 메모: `art/inbox/NOTES.md` 「3단계 — 오토」. |
| `sheet/captain/inquisitorlord` | **ACCEPTED** (2026-11-26 `09cff2c` 등록) | `art/inbox/sheet_captain_inquisitorlord.png` | `art/requests/phase3/captain_inquisitorlord/README.md` ("Prompt for GPT" 블록) | `art/requests/phase3/captain_inquisitorlord/guide_strip.png` (배치·크기 견본), `guide_1_idle.png` ~ `guide_4_hit.png` | 대장 발타자르 (중반·mid2, 가이드 무기 `staff`). 디자인 기준 `portrait.png`. 납품 메모: `art/inbox/NOTES.md` 「3단계 — 발타자르」. |
| `sheet/captain/pirateking` | **ACCEPTED** (2026-11-26 `9124b86` 등록 — 작게 그려져 변환 배율 0.185·칸 112 로 맞춤) | `art/inbox/sheet_captain_pirateking.png` | `art/requests/phase3/captain_pirateking/README.md` ("Prompt for GPT" 블록) | `art/requests/phase3/captain_pirateking/guide_strip.png` (배치·크기 견본), `guide_1_idle.png` ~ `guide_4_hit.png` | 대장 크림슨 (중반·mid2, 가이드 무기 `sword_shield`). 디자인 기준 `portrait.png`. 납품 메모: `art/inbox/NOTES.md` 「3단계 — 크림슨」. |
| `sheet/captain/frostjarl` | **ACCEPTED** (2026-11-26 `b476149` 등록 — 작게 그려져 변환 배율 0.18 로 맞춤) | `art/inbox/sheet_captain_frostjarl.png` | `art/requests/phase3/captain_frostjarl/README.md` ("Prompt for GPT" 블록) | `art/requests/phase3/captain_frostjarl/guide_strip.png` (배치·크기 견본), `guide_1_idle.png` ~ `guide_4_hit.png` | 대장 비요른 (중반·mid2, 가이드 무기 `katana`). 디자인 기준 `portrait.png`. 납품 메모: `art/inbox/NOTES.md` 「3단계 — 비요른」. 무기 확정(2026-11-25 주인): 양손 수염도끼 — 초상화 등의 칼자루는 그리지 않음. |
| `sheet/captain/dragonslayer` | **ACCEPTED** (2026-11-26 `f0e476e` 등록) | `art/inbox/sheet_captain_dragonslayer.png` | `art/requests/phase3/captain_dragonslayer/README.md` ("Prompt for GPT" 블록) | `art/requests/phase3/captain_dragonslayer/guide_strip.png` (배치·크기 견본), `guide_1_idle.png` ~ `guide_4_hit.png` | 대장 지크린데 (후반·late, 가이드 무기 `katana`). 디자인 기준 `portrait.png`. 납품 메모: `art/inbox/NOTES.md` 「3단계 — 지크린데」. |
| `sheet/captain/demonhunter` | **ACCEPTED** (2026-11-26 `9c54960` 등록) | `art/inbox/sheet_captain_demonhunter.png` | `art/requests/phase3/captain_demonhunter/README.md` ("Prompt for GPT" 블록) | `art/requests/phase3/captain_demonhunter/guide_strip.png` (배치·크기 견본), `guide_1_idle.png` ~ `guide_4_hit.png` | 대장 모르데카이 (후반·late, 가이드 무기 `staff`). 디자인 기준 `portrait.png`. 납품 메모: `art/inbox/NOTES.md` 「3단계 — 모르데카이」. |
| `sheet/captain/archmagus` | **ACCEPTED** (2026-11-26 `3c1fde5` 등록) | `art/inbox/sheet_captain_archmagus.png` | `art/requests/phase3/captain_archmagus/README.md` ("Prompt for GPT" 블록) | `art/requests/phase3/captain_archmagus/guide_strip.png` (배치·크기 견본), `guide_1_idle.png` ~ `guide_4_hit.png` | 대장 에우리아 (후반·late, 가이드 무기 `staff`). 디자인 기준 `portrait.png`. 납품 메모: `art/inbox/NOTES.md` 「3단계 — 에우리아」. |
| `sheet/captain/lightbearer` | **ACCEPTED** (2026-11-26 `ff54de4` 등록) | `art/inbox/sheet_captain_lightbearer.png` | `art/requests/phase3/captain_lightbearer/README.md` ("Prompt for GPT" 블록) | `art/requests/phase3/captain_lightbearer/guide_strip.png` (배치·크기 견본), `guide_1_idle.png` ~ `guide_4_hit.png` | 대장 루치아 (후반·late, 가이드 무기 `staff`). 디자인 기준 `portrait.png`. 납품 메모: `art/inbox/NOTES.md` 「3단계 — 루치아」. |
| `sheet/captain/shadowqueen` | **ACCEPTED** (2026-11-26 쌍검 `aa0687e` · 타격 `0cc6046` · 대기(두 칼 아래로) `e4df48d`) | `art/inbox/sheet_captain_shadowqueen.png` | `art/requests/phase3/captain_shadowqueen/README.md` ("Prompt for GPT" 블록) | `art/requests/phase3/captain_shadowqueen/guide_strip.png` (배치·크기 견본), `guide_1_idle.png` ~ `guide_4_hit.png` | 대장 니클라 (후반·late, 가이드 무기 `none`). 디자인 기준 `portrait.png`. 납품 메모: `art/inbox/NOTES.md` 「3단계 — 니클라」. |
| `sheet/captain/titan` | **ACCEPTED** (2026-11-26 `288195e` 등록, 칸 112) | `art/inbox/sheet_captain_titan.png` | `art/requests/phase3/captain_titan/README.md` ("Prompt for GPT" 블록) | `art/requests/phase3/captain_titan/guide_strip.png` (배치·크기 견본), `guide_1_idle.png` ~ `guide_4_hit.png` | 대장 우르그 (후반·late, 가이드 무기 `katana`). 디자인 기준 `portrait.png`. 납품 메모: `art/inbox/NOTES.md` 「3단계 — 우르그」. 체격 large — 시트 칸 112 필요할 수 있음. |
| `guide/walk_base` | **ACCEPTED** (2026-11-25 PC 손질 `4feb568` — 클라우드 측정 + GPT 교차 검수 2 통과) | `art/inbox/guides/walk_base/walk_strip.png` (+ `walk_base.aseprite`) | `art/requests/guides/walk_base/README.md` | `art/requests/guides/walk_base/start_guide_walk_0..3.png` (posekit 출발점) | 손보기(교차 검수 2 #3): ②·④ 지나가기에서 **든 발만** 골반 아래쪽으로 앞당긴다 — 원본 약 6~12px(게임 1~2px). 특히 ④의 들린 장화가 디딘 발 뒤에 길게 남아 뒤로 차는 듯 보인다. 들림 높이 22px·디딘 발 위치·몸·팔은 그대로, 팔다리 길이 일정 유지(정강이·넓적다리 레이어). 같은 이름으로 덮어쓰기 |
| `guide/walk_base` v2 | **보류 — 참고용** (2026-11-26 주인 결정: 전투 이동은 달리기. PC 다듬기 `2c31b96` 까지 반영한 판은 느려진 유닛의 걸음·참고로 남긴다) | `art/requests/guides/walk_base/v2/walk_base.aseprite` (확정판: 레이어 나뉜 8프레임) · PC 납품 `art/inbox/guides/walk_base/` | `art/requests/guides/walk_base/README.md` + `art/requests/guides/SPEC.md` | `art/requests/review/xcheck_03/` | 걷기 뼈대 v2 — 8프레임. PC 가 고친 것: 지나감 든 발목 (0.13, 0.45) · 뒤로 가는 팔 팔꿈치 30°·어깨 0.92 · 올라섬 뒤꿈치 22°. 클라우드가 더한 것: 모든 프레임 같은 바닥선(`check_skeleton.py` 가 잡은 초안 결함). GPT 3문항 통과하면 ACCEPTED. |
| `guide/run_base` v1 | **ACCEPTED** (2026-11-26 PC 4판 `a94de43`: 주인과 다듬음 — 뜬 순간 숙여 눌리고 디딘 뒤 일어선다. 확정판 `art/requests/guides/run_base/v2/`, 수치표는 `run8.py` 에) | `art/inbox/guides/run_base/run_base.aseprite` 하나 | `art/requests/guides/run_base/README.md` + `art/requests/guides/SPEC.md` 5b절 | `art/requests/guides/run_base/v1/` (클라우드 초안: 레이어 나뉜 8프레임 + `pose.json`) | 달리기 마네킹(주인 결정: 전투 이동은 달리기, 마네킹 시퀀스는 PC). 다듬을 곳은 README 2번. 자체 검사 `check_skeleton.py ... --pose ... --base ...`. 직업별 달리기 그림은 공격·피격 시운전 뒤에 주문한다. |
| `guide/atk__class_warrior` | **ACCEPTED 2판** (2026-11-27 art-inbox `ef09ce9`: Antigravity 가 팔을 다시 — 판정 통과 · 기술 검사 PASS; 첫 관문 대기) | `art/inbox/guides/atk__class_warrior/atk__class_warrior.aseprite` (+ `mannequin_pc.py`) | `art/requests/guides/atk__class_warrior/README.md` | 같은 폴더 README 의 표·수치 (초안 없음) | 동작 프레임 시운전(주인 11-26: 마네킹 시퀀스는 PC 하청). 일반 전사 공격 (검·방패, 7프레임). 받으면 `receive.py guides/atk__class_warrior/atk__class_warrior` → `check_skeleton.py --motion` + 유사도 `requests.js --motion --frames` |
| `guide/atk__captain_shadowqueen` | **ACCEPTED 2판** (2026-11-27 art-inbox `ef09ce9`: Antigravity 가 팔을 다시 — 판정 통과 · 기술 검사 PASS; 첫 관문 대기) | `art/inbox/guides/atk__captain_shadowqueen/atk__captain_shadowqueen.aseprite` (+ `mannequin_pc.py`) | `art/requests/guides/atk__captain_shadowqueen/README.md` | 같은 폴더 README 의 표·수치 (초안 없음) | 동작 프레임 시운전(주인 11-26: 마네킹 시퀀스는 PC 하청). 니클라 공격 (쌍검, 7프레임). 받으면 `receive.py guides/atk__captain_shadowqueen/atk__captain_shadowqueen` → `check_skeleton.py --motion` + 유사도 `requests.js --motion --frames` |
| `guide/hit__class_warrior` | **ACCEPTED 2판** (2026-11-27 art-inbox `ef09ce9`: Antigravity 가 팔을 다시 — 판정 통과 · 기술 검사 PASS; 첫 관문 대기) | `art/inbox/guides/hit__class_warrior/hit__class_warrior.aseprite` (+ `mannequin_pc.py`) | `art/requests/guides/hit__class_warrior/README.md` | 같은 폴더 README 의 표·수치 (초안 없음) | 동작 프레임 시운전(주인 11-26: 마네킹 시퀀스는 PC 하청). 일반 전사 피격 (4프레임). 받으면 `receive.py guides/hit__class_warrior/hit__class_warrior` → `check_skeleton.py --motion` + 유사도 `requests.js --motion --frames` |
| `guide/hit__captain_shadowqueen` | **ACCEPTED 2판** (2026-11-27 art-inbox `ef09ce9`: Antigravity 가 팔을 다시 — 판정 통과 · 기술 검사 PASS; 첫 관문 대기) | `art/inbox/guides/hit__captain_shadowqueen/hit__captain_shadowqueen.aseprite` (+ `mannequin_pc.py`) | `art/requests/guides/hit__captain_shadowqueen/README.md` | 같은 폴더 README 의 표·수치 (초안 없음) | 동작 프레임 시운전(주인 11-26: 마네킹 시퀀스는 PC 하청). 니클라 피격 (4프레임). 받으면 `receive.py guides/hit__captain_shadowqueen/hit__captain_shadowqueen` → `check_skeleton.py --motion` + 유사도 `requests.js --motion --frames` |
| `guide/atk__captain_ironwall` | **ACCEPTED 2판** (2026-11-27 art-inbox `ef09ce9`: Antigravity 가 팔을 다시 — 판정 통과 · 기술 검사 PASS; 첫 관문 대기) | `art/inbox/guides/atk__captain_ironwall/atk__captain_ironwall.aseprite` (+ `mannequin_pc.py`) | `art/requests/guides/atk__captain_ironwall/README.md` | 같은 폴더 README 의 표·수치 (초안 없음) | 동작 프레임 시운전(주인 11-26: 마네킹 시퀀스는 PC 하청). 아이언월 공격 (철퇴·탑방패 — 전사와 닮지 않게, 1차 관문용). 받으면 `receive.py guides/atk__captain_ironwall/atk__captain_ironwall` → `check_skeleton.py --motion` + 유사도 `requests.js --motion --frames` |
| `guide/atk__class_archer` | **ACCEPTED 2판** (2026-11-27 art-inbox `ef09ce9`: Antigravity 가 팔을 다시 — 판정 통과 · 기술 검사 PASS; 첫 관문 대기) | `art/inbox/guides/atk__class_archer/atk__class_archer.aseprite` (+ `mannequin_pc.py`) | `art/requests/guides/atk__class_archer/README.md` | 같은 폴더 README 의 표·수치 (초안 없음) | 동작 프레임 시운전(주인 11-26: 마네킹 시퀀스는 PC 하청). 병과 궁수 공격 (활, 1차 관문용). 받으면 `receive.py guides/atk__class_archer/atk__class_archer` → `check_skeleton.py --motion` + 유사도 `requests.js --motion --frames` |
| `guide/heavy_base` | **ACCEPTED** (2026-11-26 art-inbox `a69e3a4`, Antigravity 판정 통과 · 기술 검사 PASS 경고 0 → 확정판 `art/requests/guides/heavy_base/v1/`) | `art/inbox/guides/heavy_base/heavy_base.aseprite` | `art/requests/guides/heavy_base/README.md` | `art/requests/guides/heavy_base/draft/` (초안 — 검사 PASS) | 이동 부류 「중량」의 기준 마네킹. 받으면 `receive.py guides/heavy_base/heavy_base` → 확정판 `heavy_base/v1/`. 중량 7개 시트의 이동 그림이 이 위에 그려진다 |
| `guide/robe_base` | **ACCEPTED** (2026-11-27 art-inbox `ef09ce9`, Antigravity 판정 통과 · 기술 검사 PASS → 확정판 `art/requests/guides/robe_base/v1/`) | `art/inbox/guides/robe_base/robe_base.aseprite` | `art/requests/guides/robe_base/README.md` | `art/requests/guides/robe_base/draft/` (초안 — 검사 PASS) | 이동 부류 「로브」의 기준 마네킹. 로브 10개 시트의 이동 그림이 이 위에 그려진다 |
| `gait/sheet_class_warrior_run` | **ACCEPTED** (2026-11-26 등록: A `5a6d506` + R5 손질 `40e5058`) | `art/inbox/gait/sheet_class_warrior_run_a.png` + `_b.png` | `art/requests/gait/run__class_warrior/README.md` | `guide_run_a/b.png` (마네킹 v2 그대로), `size_run_a/b.png` (대기 그림과 크기 맞춤) | 주인 11-26: 엔진이 대기 그림을 잘라 비트는 달리기는 찌그러져 보인다 → 마네킹 위 덧그리기. 받으면 `receive.py gait/sheet_class_warrior_run` → `add_gait.py sheet/class/warrior --gait run --pose art/requests/guides/run_base/v2/pose.json` |
| `gait/sheet_captain_shadowqueen_run` | **ACCEPTED** (2026-11-26 등록, art-inbox `385e278`) | `art/inbox/gait/sheet_captain_shadowqueen_run_a.png` + `_b.png` | `art/requests/gait/run__captain_shadowqueen/README.md` | 위와 같음 | 니클라: 쌍검은 정수, 날은 손에서 뒤아래로, 먼 칼은 몸 뒤(대기 자세와 같은 예외) |
| `review/xcheck_03` | **보류** (걷기 뼈대 질문 — 달리기 뼈대 초안이 나오면 그 3문항으로 바꿔 다시 올린다. 이미 답했다면 그대로 참고한다) | `art/inbox/NOTES.md` 「교차 검수 3」 (그림 없음) | `art/requests/review/xcheck_03/README.md` | `art/requests/review/xcheck_03/*.png` | 교차 검수 — 걷기 뼈대 v2 확정판 3문항에 OK/FIX 로 답한다. PC 세션은 손대지 않는다. |
| `review/xcheck_01` | **ACCEPTED** (2026-11-25 `3a04482` 답 받음·반영) | `art/inbox/NOTES.md` 「교차 검수 1」 (그림 없음) | `art/requests/review/xcheck_01/README.md` + `art/requests/phase3_gpt.md` 「메시지 G」 | `art/requests/review/xcheck_01/*.png` | 교차 검수 — 새 전투 효과 4종·애매한 납품 판단 8문항에 OK/FIX 로 답한다. PC 세션은 손대지 않는다. |
| `review/xcheck_02` | **ACCEPTED** (2026-11-25 `dee1cab` 답 받음·반영) | `art/inbox/NOTES.md` 「교차 검수 2」 (그림 없음) | `art/requests/review/xcheck_02/README.md` + `art/requests/phase3_gpt.md` 「메시지 H」 | `art/requests/review/xcheck_02/walk_review.png` | 걷기 뼈대 시범 5문항에 OK/FIX 로 답한다. |

## 납품 규칙 (요약)

- 읽기: 이 브랜치(`claude/dot-fantasy-management-game-saupju`). 쓰기: `art-inbox` 브랜치의 `art/inbox/`만. 파일 이름은 표의 이름 그대로.
- **지시가 있는 곳은 두 군데뿐**: 이 표의 그 줄(메모·요청서 칸)과 꾸러미 README(맨 위 THIS ROUND 가 우선). 늘 지키는 규칙은
  `gpt_handoff_notes.md`「Rules changed」(GPT) · `pc_notes.md`(PC). `feedback.md` 는 Claude 의 검토 기록이라 그림 쪽이 읽을 필요가 없다.
- **역할 나눔**: GPT = 새로 그리기·다시 그리기·교차 검수(글) / PC(Aseprite) = 받은 그림 손질 + 자세 뼈대(**마네킹 시퀀스 제작 포함 — 주인 결정 11-26**: "기획 작업 부담이 세게 걸릴 때가 많으니 마네킹 시퀀스도 PC 하청으로") / 클라우드 = 프레임 설계표·요청서·검사·등록. 상태 칸에 **`담당: PC(Aseprite)`** 가 붙은 항목만 PC 가 한다.
- **스프라이트 시트 방식 (주인 결정 11-26)**: 장면 4장(대기·준비·타격·피격) 구조를 버리고 동작마다 프레임을 설계한 시트로 간다. 동작 종류는 늘리지 않고(대기·달리기·공격·피격, 시전이 공격인 캐릭터는 시전) 프레임 수를 늘린다. 캐릭터마다 다른 동작. 설계 중 — 계획이 나오면 시운전(일반 병과 하나 + 니클라)부터.
- 납품 메모: `art/inbox/NOTES.md` 에 항목별 절 (GPT: `GPT_STANDING.md` 의 양식 / PC: `pc_notes.md` 맨 아래).
- Claude Code 가 art-inbox 를 감시해 수령·검토한다 (`tools/art/receive.py --list`, 절차는 `docs/pc_cloud_protocol.md` 7절). 본 납품은 통과든 반려든 이 브랜치의 `art/inbox/` 로 가져온다.

## 운영 규칙 (Claude 가 지키는 것 — 2026-11-26 검토에서 정리)

- **판정**: 통과하면 바로 ACCEPTED (주인 위임). 수치(검사 결과)는 그림 쪽 것을 그대로 믿되, **개수·판독(다리 수, 무기 종류, 눈이 보이는가)은 게임 크기 변환본에서 직접 센다.**
  NOTES 의 DEVIATIONS 에 디자인(b)·확정 사항(c) 이탈이 있으면 시안·초상화와 게임 크기로 나란히 본 뒤에만 통과.
- **GPT 제안 처리 (주인 위임 2026-11-25)**: GPT 가 NOTES 에 올린 제안·질문은 Claude 가 판단해 처리하고(수용·일부·거절과 이유를 feedback.md 에), 디자인 방향을 크게 바꾸거나 주인이 고른 것을 뒤집는 것만 주인에게 묻는다.
- **교차 검수(xcheck)**: 양식과 "반드시 하는 경우"는 `art/requests/review/TEMPLATE.md`. Claude 와 GPT 가 갈릴 때 — GPT 의 FIX 가 PC 손질 한 건(자세·디자인은 그대로, 색·소품 크기만)으로 끝나면 묻지 않고 고친다(엘리노어 사례). 다시 그리기가 필요하거나 주인이 고른 디자인이 바뀌면 둘 다 적어 주인에게 묻는다.
- **대기 한 자세 먼저(idle-check)**: 마네킹 가이드가 없는 몬스터, 보스·큰 괴물, 주인 반려 뒤의 다시 그리기, 새 체형·새 종류의 첫 시트. 초상화 기반 사람형 대장에는 쓰지 않는다(14/15 가 첫 납품 통과).
- **시안에서 꼭 남길 것**: 주인이 시안 번호를 고르면 "이 시안에서 꼭 남길 것 2~3가지"를 물어 꾸러미의 MUST SURVIVE 에 주인의 말 그대로 적는다.
  Claude 의 가독성 제안(FIX)은 그것을 지우지 못한다. 비어 있으면 그 항목은 DOT_READY 로 올리지 않는다. (거대 거미: 우리 FIX 가 시안의 털·검은 다리를 지웠다)
- **무기**: 초상화·스킬 이름·이야기가 서로 다르면 주인에게 한 번에 물어 `weapon_confirmed` 로 적는다. 열린 질문("확인 필요")이 든 요청서는 만들지 않는다(도구가 거부한다).
- **PC 손질 요청 쓰는 법**: 메모 칸 맨 앞에 `바탕: art-inbox <해시>`. 변화는 게임 px 과 원본 px 을 함께 적는다("좌우 1px(원본 약 6px)"). 원본 6px 미만의 변화는 요청하지 않는다.
  PC 가 다음에도 지켜야 할 것은 feedback.md 가 아니라 `pc_notes.md` 에 한 줄로.
- **걷기·달리기 그림**: `walk_<직업>`·`run_<직업>` 세트는 주인이 아래 「주인에게 물을 것」 1번에 답할 때까지 열지 않는다 (`walk_base` v2 다듬기만 진행).
- **한 번에 열어 두는 수**: 사람형 대장(초상화 기반) DOT_READY 5개까지, 몬스터·보스는 하나씩(idle-check 부터). 5개 아래로 줄면 QUEUED 다음 것을 올린다.
- **건너뛰어진 항목**: 위 항목이 건너뛰어진 채 아래 항목이 두 번 납품되면 「지금 차례」에 이유를 묻는 줄을 넣는다(오르가는 다섯 번 건너뛰어진 뒤에야 물었다).
- **뒤집힌 판정**: feedback.md 의 앞 절 제목에 "(뒤집힘 → 아래 ○○)" 를 덧붙인다.

## 나중 손질 (이제 Antigravity) — 통과시켰지만 적어 둔 것 (PC 대기열이 비면 위에서부터 올린다)

| 파일 | 손볼 것 | 상태 |
|---|---|---|
| `sheet_captain_bard.png` (리코) | 레이피어 날이 1px 짙은 회색이라 어두운 전장에서 흐리다 → 밝은 강철색(#c8ccd2 근처) 2px(원본 약 12px) | **끝 (`caebb20`)** |
| `sheet_captain_frostjarl.png` (비요른) | 수염도끼 날이 작아 게임 크기에서 곡괭이처럼 보일 수 있다 → 날을 원본 약 30% 키우기(네 자세) | **올림 (11-27, Antigravity)** |
| `sheet_hero_kai.png` (카이) | 타격 자세에서 시위 당긴 손이 뒤로 빠지는 폭이 작아 준비·타격이 덜 구분된다 | **올림 (11-27, Antigravity)** |
| `sheet_monster_giant-spider.png` | (다리를 시안처럼 더 검게 — 주인이 "이대로 좋다"고 해서 하지 않는다) | **안 함 (11-26)** |
| `sheet_monster_skeleton.png` | 찌르기 자세가 칸 오른쪽 끝에 닿아 2px 밀려 들어간다 (자세를 약간 좁히기) | **올림 (11-27, Antigravity)** |
| `sheet_monster_desert-bandit.png` | 타격 칼끝과 피격 자세 사이가 32px 안(검사 FAIL, 원래부터 — 변환은 정상). 피격 자세를 오른쪽으로 원본 12px | **올림 (11-27, Antigravity)** |
| 그 밖의 메모 | feedback.md 의 "급하지 않음·다음 손질 때" 줄들(세라핀·그롬·아스텔·오스윈·진·이사벨) — 올리기 전에 게임 화면에서 다시 확인 | 확인 필요 |
