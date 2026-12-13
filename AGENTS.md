# Notes for coding agents (Codex, Claude, ...)

- Game: vanilla HTML/CSS/JS. Open `index.html` via a static server — recommended `python3 tools/serve.py [port]` (Cache-Control: no-cache, so overwritten sheet PNGs are refetched); `python3 -m http.server` also works. `js/art.js` adds `?v=<hash of the manifest entry>` to art URLs — that only covers entry changes (size, layout, anims); a same-size redraw keeps the same URL, so only serve.py's no-cache (or a hard reload) shows it.
- **Owner priority (2026-12-05): motion graphics are shelved — finish the game on the icon (symbol-view) battle simulation first** (「모션 그래픽쪽은 일단 버려두고, 아이콘 시뮬레이션 위주로 게임이 완성되고부터 나머지를 건드려도 건드리는걸로」). Symbol view is the default battle view; battle sheets, run/walk/gait and other motion art requests stay on hold until the game is complete. Portraits, event art, icons and emblems continue.
- Art workflow: see `art/README.md` (image agents draw and push PNGs to the `art-inbox` branch;
  `tools/art/process.py` converts portraits/events/backgrounds into `assets/art/`).
- Battle character sheets: `python3 tools/art/sheets.py` turns `art/inbox/sheet_*.png` (1x4 key-pose strip,
  2x2 grid, or one full-body pose on flat #FF00FF) into a 96x96-cell sheet (large ones 112x112; body ~64px at scale 0.1654, feet at
  48,92 / 56,108 — the request's `cell`; 80x80 with feet 40,76 only without a request), breathing idle via sprite-gen, plus a pre-shrunk
  0.4x idle strip for the guild hall (manifest `small`, 40/46 px cells; `--small-only` adds one to a registered sheet). One file at a
  time, never the `*_mounted` preview; every sheet request carries `scale`, `cell`, `layout`, key colours `tint` and must-keep `spots`
  in `phase3.json` (from `node tools/art/requests.js`) or `standee.json` (static one-pose standees `sheet/npc/<key>`,
  `sheet/merc/<job>_<s|l>_<1|2>`, region bosses — `node tools/art/requests.js --standee`), which `sheets.py` applies itself — no
  flags) and registers it with `tools/art/register_sheet.py` as `sheet/<kind>/<key>` in `assets/art/manifest.json`.
  Requests: `art/requests/phase3.md`, `art/requests/standee.md`.
  `process.py` never drops manifest entries it did not produce.
- Run/walk frames: `python3 tools/art/add_gait.py <sheet> --gait run|walk --src <a.png> <b.png>|<x.aseprite> --pose art/requests/guides/run_base/v1/pose.json`
  (walk: `walk_base/v2/pose.json`; or `--stride <game px>` — delivered files have no pose.json beside them) attaches 8 gait cells to a
  registered sheet (floor y=870 -> anchor y, x=192 -> anchor x; `anims.run` + `runStride`); never convert gait strips with `sheets.py`.
  Deliveries: `art/inbox/gait/<sheet png stem>_<run|walk>` (.aseprite and/or `_a.png` + `_b.png`), checked by `receive.py gait/<stem>_<gait>`.
  Mannequins are refused (guides/ path, joints layer, frames matching a cloud skeleton draft). Rules: `art/README.md`.
- Guild-hall action loops (G78, owner 12-07 exception to the motion hold — guild hall only): `python3 tools/art/add_loop.py <sheet> --anim act --src art/inbox/loop/<sheet png stem>_act/ [--dry-run --work DIR]`
  attaches 4-12 repainted frames (`fNN.png`, 1024x1024 flat bg feet y=870 like the standee, or 96x96 game cells) to a registered sheet as `anims.act` + `small.anims.act`
  (checks: feet line, palette drift, seam to idle, cell overflow; `sheet.loops` record, re-attached by `register_sheet.py`). `js/scene.js` plays the barkeep's `act` every 8-15 s. Rules: `art/README.md`.
- Sprite post-processing: `.claude/skills/sprite-gen/SKILL.md` — vendored `tools/sprite-gen`,
  **offline commands only**; no sprite-gen generation / server / rife / face-bake commands, no API keys there.
- NovelAI: `tools/art/novelai.py` may generate images **only when the user asks**, within the free tier
  (area <= 1024x1024, <= 28 steps, 1 image per call, `--max` 2 per run; no `--allow-paid` unless the user says so).
  The token is injected by the cloud proxy (or `NOVELAI_TOKEN` locally); never write it to files or logs.
  **NovelAI is for design drafts ONLY (owner decision): final game art is made by Antigravity (owner 2026-11-26: Antigravity owns ALL art work - new sheets, motion frames, mannequins, Aseprite touch-ups via its aseprite-mcp; the GPT family (GPT, Codex) moved to tests, bug fixes and QA; art GPT drew until then — see docs/agents/README.md).** Never request or
  register a NovelAI "final": `novelai.py` writes only `art/concepts/<id>/drafts/nai_*.png` (git-ignored) or a scratch
  `--outdir` and refuses `art/inbox/`, `assets/`, `art/requests/`; `sheets.py` refuses NovelAI images
  (`--allow-draft` is a test flag that always implies `--dry-run`).
- GPT handoff (battle sprites): `python3 tools/art/handoff.py` builds `art/requests/phase3/<id>/` (concept, posekit guides,
  `guide_strip.png` layout, README with the GPT prompt); rules in `art/requests/gpt_handoff_notes.md`; GPT works from `art/requests/GPT_STANDING.md` + `dot_queue.md` 「지금 차례」 (old per-item messages: `art/requests/archive/phase3_gpt_log.md`).
- Sample-based 16-cell runs (owner 2026-11-30 pilot, `docs/plans/2026-11-30_video_sample_runs.md`): `python3 tools/mannequin3d/request.py <sheet> --cells 16`
  (`tools/mannequin3d/retarget.py`: a finished video run's contact timing / foot path / bob from `art/requests/gait/samples/` drives the character's fitted
  3D mannequin; `retarget` block per character in `specs/carry3d.json`; registered runStride kept; distinctness, robe and copy checks report facts only).
- Procedural pixel characters: `tools/pixelart/` (`python3 tools/pixelart/baren.py OUT_DIR`).
- Run skeleton draft: `python3 tools/pixelart/run8.py OUT_DIR --aseprite tools/art/ase_headless.sh` (8-frame mannequin, starting template only — the PC
  session makes the mannequin sequences, `check_skeleton.py` checks them; `art/requests/guides/SPEC.md`).
- Aseprite: never commit Aseprite binaries (EULA forbids redistribution). Build notes only.
- PC Aseprite session: the owner's Windows PC runs official Aseprite + aseprite-mcp (pinned, reviewed commit; setup and the
  5 denied tools in `tools/aseprite-mcp/README.md`). The PC session only writes `art/inbox/` on `art-inbox`
  (`<stem>.png` + `aseprite/<stem>.aseprite`; pose-skeleton guides: `guides/<id>/<id>.aseprite` only — the cloud exports the strips); this repo's
  cloud session receives (`tools/art/receive.py` → `check_delivery.py` + `sheets.py --dry-run`), registers and owns `dot_queue.md` statuses.
  Roles, branches, naming: `docs/pc_cloud_protocol.md`; the PC's instruction is `tools/aseprite-mcp/pc/CLAUDE.md` (versioned) + `art/requests/pc_notes.md`.
- Collaboration rules of the art loop (who decides what, cross-checks, single-pose checks): `art/requests/dot_queue.md` rules section;
  GPT's standing instruction `art/requests/GPT_STANDING.md`; skeleton guides `art/requests/guides/SPEC.md`.
- Owner policy: references (including third-party effect libraries or sprites) are for learning only — never ship someone else's
  finished assets or code in the game; generation/editing tools (Aseprite, sprite-gen offline) are fine.
- Helper agents (Codex = GPT CLI, Antigravity) on the owner's PC: team rules `docs/agents/README.md`, task table `docs/agents/queue.md`,
  standing instructions `docs/agents/CODEX_STANDING.md` / `ANTIGRAVITY_STANDING.md`. They push only to `agent/<name>`; the cloud reviews and merges.
