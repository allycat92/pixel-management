# 마리솔 — 닻을 잃은 해적 선장 (해적 선장) · `sheet/hero/marisol`

도트 납품 대기열(`art/requests/dot_queue.md`) 항목. 규칙은 `art/requests/gpt_handoff_notes.md`가 우선이다.

| 파일 | 내용 |
|---|---|
| `guide_strip.png` | **결과물과 같은 배치** — 1536x1024, #FF00FF, 4자세 한 줄, 머리 110px, 발바닥 y=870 (가장 중요) |
| `guide_1_idle.png` … `guide_4_hit.png` | 같은 자세를 크게 (posekit 4등신 마네킹, 무기 `bow` — **옛 활 자리 표시**: 몸·다리·발바닥·크기·자리만 따르고, 팔과 무기는 Prompt 의 POSES 글(권총)대로. posekit 에 권총 마네킹이 없어 가이드는 그대로 둔다) |
| `portrait.png` | 승인된 초상화 — 얼굴·머리·옷의 **디자인** 기준 (NovelAI 초안 없음) |

- 납품 파일: art-inbox 브랜치 `art/inbox/sheet_hero_marisol.png` + `art/inbox/NOTES.md`의 「3단계 — 마리솔」 절.
- 화풍 기준(앵커): art-inbox 의 `art/inbox/sheet_captain_blademaster.png`.
- **다시 그리기 (주인 12-05 「당연히 화약무기」)**: 권총(쌍권총)·대포만, **활 없음** — 11-26 의 「활은 등에 멘 소품」 철회. 초상화 등의 리커브 활·화살통은 그리지 않는다. 손에 플린트록 권총 하나, 허리 권총집에 둘째 권총, 허리띠에 화약통·도화선 줄 (동작 기준: `tools/art/specs/motion_chars.json` 의 `sheet/hero/marisol`).

## Prompt for GPT

```
TASK: draw the battle sprite strip of Marisol (마리솔), a special mercenary of the guild, as ONE new PNG:
art/inbox/sheet_hero_marisol.png on the art-inbox branch.

CHARACTER: 마리솔: woman pirate captain in her thirties, tricorn hat, navy coat, a flintlock pistol in hand and a second one at the hip, powder horn and cannon-fuse cord on the belt. Class: 해적 선장 (ranged). Colors: skin #c68a5c, hair #2b1d14 (long), outfit main color #1a2a4a, accent color #d6455d. Weapon: pistol.
Take the face, hair and outfit design from portrait.png (design only; not its painting style).
NOTES: gunpowder weapons only (owner 12-05) - NO bow, NO arrows, NO quiver anywhere: portrait.png shows a recurve bow and a quiver on her back - leave both out. One flintlock pistol in the near hand in every pose; the second flintlock stays in its holster at the hip; powder horn and cannon-fuse cord on the belt / tricorn hat stays on in every pose.

POSES (match guide_strip.png for body, legs, soles, limb lengths, proportions, position and size; the guide mannequin still holds the OLD placeholder bow with archery arms -
ignore its bow and arms: the arms and the pistol follow the text below):
1 idle: weight on one hip, wide stance with bent knees; pistol raised beside the shoulder, muzzle up; the free hand on the belt.
2 wind-up: body turned side-on to the target, the pistol arm stretched straight out at shoulder height, aiming one-handed; the free hand on the belt.
3 strike: the shot: the pistol arm kicks up from the recoil, the shoulder pushed back, coat tails swinging - NO muzzle flash, smoke or bullet (the engine draws effects).
4 hit: head and shoulders jerked back, both soles on the floor, knees absorbing it; tricorn knocked askew, wincing; the pistol arm flung outward, pistol still gripped.

FORMAT: 1536x1024 PNG, the same character four times in ONE row (1x4), facing RIGHT, front three-quarter view, light from the upper left.
4 heads tall, head = 110 px; the crouched idle is about 400 px from top of head to sole (hair, headgear and weapon not counted).
The lowest pixel (soles) of all four poses on y = 870. At least 32 px of magenta between poses (any direction) and from the border.
STYLE: match the approved anchor art/inbox/sheet_captain_blademaster.png (art-inbox): rendering, outline, palette treatment, lighting, scale.
Crisp pixel art: about 40 colours, hard pixel edges, no anti-aliased blending into the background.
BACKGROUND: perfectly flat #FF00FF. No floor, shadow, text, frames, effects (no glow, trails, sparks, projectiles).
MAGENTA RULE: every figure colour must be at RGB distance >= 170 from #FF00FF (hard minimum 150); never merge figure colours with the background when reducing the palette.

SELF-CHECK before saving: 4 poses in one row · soles on y=870 · head ≈110 px · facing right · weapon matches NOTES (pistol, no bow or quiver) · no effects ·
flat #FF00FF background · no figure colour within distance 170 of #FF00FF · ~40 colours with hard edges.

DELIVERY: commit art/inbox/sheet_hero_marisol.png and add a section "3단계 — 마리솔" to art/inbox/NOTES.md
(what you made, where you deviated from the guide, what you would redraw). Push to art-inbox only. Do not touch files outside art/inbox/. Then stop.
```
