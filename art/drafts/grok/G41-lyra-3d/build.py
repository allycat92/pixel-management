#!/usr/bin/env python3
"""Lyra run-cycle 시안: cut idle pixels from the original sheet and re-pose
them onto the 3D guide joints. Not a final delivery."""
import json
import math
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path("/workspace")
OUT = ROOT / "art/drafts/grok/G41-lyra-3d"
OUT.mkdir(parents=True, exist_ok=True)

SCALE = 0.1654  # pose.json sheet scale: guide px -> game px
CELL = 96
ANCHOR = (48, 92)  # same as registered run sheets
FLOOR = 870
HIP_X = 192

MAGENTA = (255, 0, 255)


def is_bg(c):
    r, g, b = c[:3]
    return r > 240 and g < 40 and b > 240


def load_rgba(path):
    im = Image.open(path).convert("RGBA")
    px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            if is_bg(px[x, y]):
                px[x, y] = (0, 0, 0, 0)
    return im


def dist_seg(x, y, a, b):
    ax, ay = a
    bx, by = b
    vx, vy = bx - ax, by - ay
    l2 = vx * vx + vy * vy or 1.0
    t = max(0.0, min(1.0, ((x - ax) * vx + (y - ay) * vy) / l2))
    qx, qy = ax + t * vx, ay + t * vy
    return math.hypot(x - qx, y - qy)


def warp(pixels, src_a, src_b, dst_a, dst_b):
    """Rigid rotation around the joint. Pixel art is not stretched."""
    sax, say = src_a
    svx, svy = src_b[0] - sax, src_b[1] - say
    dvx, dvy = dst_b[0] - dst_a[0], dst_b[1] - dst_a[1]
    if svx * svx + svy * svy < 1 or dvx * dvx + dvy * dvy < 1:
        return [(int(round(dst_a[0] + (x - sax))), int(round(dst_a[1] + (y - say))), c) for x, y, c in pixels]
    rot = math.atan2(dvy, dvx) - math.atan2(svy, svx)
    c, s = math.cos(rot), math.sin(rot)
    out = []
    for x, y, col in pixels:
        dx, dy = x - sax, y - say
        nx = dst_a[0] + c * dx - s * dy
        ny = dst_a[1] + s * dx + c * dy
        out.append((int(round(nx)), int(round(ny)), col))
    return out


# Idle joints measured on art/inbox/sheet_hero_lyra.png pose 1 (slot 0).
# Near side is the dagger arm / image-left (back) leg. Far side faces image-right.
IDLE = {
    "hip": (190, 690),
    "neck": (200, 585),
    "head": (214, 530),
    "headtop": (206, 450),
    "SN": (168, 608),
    "elbN": (128, 652),
    "handN": (112, 688),
    "tip": (38, 742),
    "SF": (232, 598),
    "elbF": (258, 612),
    "handF": (274, 632),
    "kneeN": (148, 772),
    "ankN": (118, 848),
    "toeN": (64, 866),
    "kneeF": (240, 778),
    "ankF": (258, 848),
    "toeF": (318, 866),
    "coat": (155, 830),
}


def bone(name_a, name_b, joints):
    return joints[name_a], joints[name_b]


# name, idle endpoints, kind
PARTS = [
    ("thighF", "hip", "kneeF"),
    ("shinF", "kneeF", "ankF"),
    ("footF", "ankF", "toeF"),
    ("uarmF", "SF", "elbF"),
    ("farmF", "elbF", "handF"),
    ("thighN", "hip", "kneeN"),
    ("shinN", "kneeN", "ankN"),
    ("footN", "ankN", "toeN"),
    ("torso", "hip", "neck"),
    ("coat", "hip", "coat"),
    ("head", "neck", "headtop"),
    ("uarmN", "SN", "elbN"),
    ("farmN", "elbN", "handN"),
    ("dagger", "handN", "tip"),
]

# Draw far limbs first, then body, then near limbs and the dagger.
ORDER = [
    "thighF", "shinF", "footF", "uarmF", "farmF",
    "hair", "coat", "torso", "head",
    "thighN", "shinN", "footN",
    "uarmN", "farmN", "dagger",
]


def is_blade(col):
    r, g, b, a = col
    return a > 0 and r > 185 and g > 185 and b > 170 and abs(r - g) < 35 and abs(g - b) < 45


def is_boot(col):
    r, g, b, a = col
    return a > 0 and 30 < r < 150 and 10 < g < 100 and b < 80 and r > b + 8


def on_bone(x, y, a, b, radius):
    ax, ay = a
    bx, by = b
    vx, vy = bx - ax, by - ay
    l2 = vx * vx + vy * vy or 1.0
    t = ((x - ax) * vx + (y - ay) * vy) / l2
    if t < -0.15 or t > 1.15:
        return False
    return dist_seg(x, y, a, b) <= radius


def is_hair(col):
    r, g, b, a = col
    return a > 0 and r > 110 and g < 100 and b < 110 and r > g + 35


def assign(px, w, h):
    """Tight cuts. Limbs only take pixels that sit on that bone."""
    B = {name: bone(a, b, IDLE) for name, a, b in PARTS}
    groups = {name: [] for name in list(B) + ["hair"]}
    hx, hy = IDLE["head"]
    for y in range(430, 880):
        for x in range(20, 370):
            col = px[x, y]
            if col[3] == 0:
                continue
            if is_blade(col) and x < 150 and y > 660:
                groups["dagger"].append((x, y, col))
                continue
            if is_boot(col) and y > 785:
                groups["footN" if x < 190 else "footF"].append((x, y, col))
                continue
            if (x - hx) ** 2 + (y - hy) ** 2 <= 58 ** 2 and y < 600:
                groups["head"].append((x, y, col))
                continue
            if is_hair(col):
                groups["hair"].append((x, y, col))
                continue
            in_chest = 155 <= x <= 245 and 590 <= y <= 730
            claimed = False
            if not in_chest:
                for name, radius in (
                    ("farmN", 14), ("uarmN", 15), ("farmF", 14), ("uarmF", 15),
                ):
                    if on_bone(x, y, *B[name], radius):
                        groups[name].append((x, y, col))
                        claimed = True
                        break
            if claimed:
                continue
            if y > 745:
                for name, radius in (("shinN", 16), ("shinF", 16), ("thighN", 16), ("thighF", 16)):
                    if on_bone(x, y, *B[name], radius):
                        groups[name].append((x, y, col))
                        claimed = True
                        break
            if claimed:
                continue
            if y >= 735:
                groups["coat"].append((x, y, col))
            else:
                groups["torso"].append((x, y, col))
    return groups


def frame_joints(fr):
    slot = (fr["slot"] - 1) * 384
    j = fr["joints"]
    w = fr["weapon_px"]

    def loc(pt):
        return (pt[0] - slot, pt[1])

    hip = loc(j["hip"])
    # coat hangs down and a little back; lean (deg, forward) pushes it
    lean = fr["lean_deg"]
    coat = (hip[0] - 28 - lean * 0.6, hip[1] + 130)
    return {
        "hip": hip,
        "neck": loc(j["neck0"]),
        "head": loc(j["head"]),
        "headtop": loc(j["headtop"]),
        "SN": loc(j["SN"]),
        "elbN": loc(j["elbN"]),
        "handN": loc(j["handN"]),
        "tip": loc(w["tip"]),
        "SF": loc(j["SF"]),
        "elbF": loc(j["elbF"]),
        "handF": loc(j["handF"]),
        "kneeN": loc(j["kneeN"]),
        "ankN": loc(j["ankN"]),
        "toeN": loc(j["toetipN"]),
        "kneeF": loc(j["kneeF"]),
        "ankF": loc(j["ankF"]),
        "toeF": loc(j["toetipF"]),
        "coat": coat,
    }


def paint(groups, joints, hair_lag=(0, 0)):
    # generous canvas in guide/slot space
    canvas = Image.new("RGBA", (480, 1024), (0, 0, 0, 0))
    pix = canvas.load()
    ends = {name: bone(a, b, joints) for name, a, b in PARTS}
    src_ends = {name: bone(a, b, IDLE) for name, a, b in PARTS}
    for name in ORDER:
        if name == "hair":
            # Follow the head, but only part of the turn, then lag back.
            warped = warp(groups["hair"], IDLE["head"], IDLE["headtop"], joints["head"], joints["headtop"])
            # warp() is a full rotation; damp it by blending toward a pure translation.
            # Recompute a gentler swing: 35% of the head rotation.
            src_a, src_b = IDLE["head"], IDLE["headtop"]
            dst_a, dst_b = joints["head"], joints["headtop"]
            svx, svy = src_b[0] - src_a[0], src_b[1] - src_a[1]
            dvx, dvy = dst_b[0] - dst_a[0], dst_b[1] - dst_a[1]
            rot = 0.35 * (math.atan2(dvy, dvx) - math.atan2(svy, svx))
            c, s = math.cos(rot), math.sin(rot)
            lx, ly = hair_lag
            warped = []
            for x, y, col in groups["hair"]:
                dx, dy = x - src_a[0], y - src_a[1]
                nx = dst_a[0] + c * dx - s * dy + lx
                ny = dst_a[1] + s * dx + c * dy + ly
                warped.append((int(round(nx)), int(round(ny)), col))
        else:
            warped = warp(groups[name], src_ends[name][0], src_ends[name][1], ends[name][0], ends[name][1])
        for x, y, col in warped:
            if 0 <= x < 480 and 0 <= y < 1024 and col[3]:
                pix[x, y] = col
    return canvas


def sample_cell(src):
    """Map slot-space into a 96 cell. Pick the nearest opaque source pixel
    inside the box that one game pixel covers, so rotation gaps do not
    punch holes when the art is reduced."""
    sp = src.load()
    sw, sh = src.size
    cell = Image.new("RGBA", (CELL, CELL), (0, 0, 0, 0))
    cp = cell.load()
    reach = 4
    reach2 = reach * reach
    for cy in range(CELL):
        sy = FLOOR + (cy - ANCHOR[1]) / SCALE
        iy0 = int(round(sy))
        for cx in range(CELL):
            sx = HIP_X + (cx - ANCHOR[0]) / SCALE
            ix0 = int(round(sx))
            best = None
            bestd = reach2 + 1
            for oy in range(-reach, reach + 1):
                y = iy0 + oy
                if y < 0 or y >= sh:
                    continue
                for ox in range(-reach, reach + 1):
                    x = ix0 + ox
                    if x < 0 or x >= sw:
                        continue
                    c = sp[x, y]
                    if not c[3]:
                        continue
                    d = (x - sx) * (x - sx) + (y - sy) * (y - sy)
                    if d < bestd:
                        best, bestd = c, d
            if best is not None:
                cp[cx, cy] = best
    # Drop isolated specks left by the rigid paste.
    cleaned = cell.copy()
    srcp = cell.load()
    dstp = cleaned.load()
    for y in range(CELL):
        for x in range(CELL):
            if not srcp[x, y][3]:
                continue
            n = 0
            for oy in (-1, 0, 1):
                for ox in (-1, 0, 1):
                    if ox == 0 and oy == 0:
                        continue
                    xx, yy = x + ox, y + oy
                    if 0 <= xx < CELL and 0 <= yy < CELL and srcp[xx, yy][3]:
                        n += 1
            if n == 0:
                dstp[x, y] = (0, 0, 0, 0)
    return cleaned


def sample_guide_cell(guide, slot):
    g = guide.crop((slot * 384, 0, (slot + 1) * 384, 1024)).convert("RGBA")
    gp = g.load()
    for y in range(g.size[1]):
        for x in range(g.size[0]):
            if is_bg(gp[x, y]):
                gp[x, y] = (0, 0, 0, 0)
    # pad to the same 480-wide space paint() uses (content starts at x=0 of the slot)
    padded = Image.new("RGBA", (480, 1024), (0, 0, 0, 0))
    padded.paste(g, (0, 0))
    return sample_cell(padded)


def main():
    sheet = load_rgba(ROOT / "art/inbox/sheet_hero_lyra.png")
    groups = assign(sheet.load(), 384, 1024)
    counts = {k: len(v) for k, v in groups.items()}
    print("part pixels", counts)

    pose = json.loads((ROOT / "art/requests/gait/run__hero_lyra/pose.json").read_text())
    guides = {
        "a": Image.open(ROOT / "art/requests/gait/run__hero_lyra/guide_run_a.png"),
        "b": Image.open(ROOT / "art/requests/gait/run__hero_lyra/guide_run_b.png"),
    }

    cells = []
    guide_cells = []
    LAG = {
        "R1": (-10, -4), "R2": (-6, 6), "R3": (-8, -2), "R4": (-14, -10),
        "R5": (-10, -4), "R6": (-6, 6), "R7": (-8, -2), "R8": (-14, -10),
    }
    for fr in pose["frames"]:
        joints = frame_joints(fr)
        full = paint(groups, joints, LAG[fr["frame"]])
        cells.append(sample_cell(full))
        guide_cells.append(sample_guide_cell(guides[fr["strip"]], fr["slot"] - 1))
        print(fr["frame"], "cell ready")

    # Full sheet like the registered runs: key poses (copied) + 8 run cells.
    registered = Image.open(ROOT / "assets/art/sheets/sheet_hero_lyra.png").convert("RGBA")
    sheet_out = Image.new("RGBA", (384, 384), (0, 0, 0, 0))
    sheet_out.paste(registered, (0, 0))
    for i, cell in enumerate(cells):
        col = i % 4
        row = 2 + i // 4
        sheet_out.paste(cell, (col * CELL, row * CELL))
    sheet_out.save(OUT / "sheet.png")

    x4 = sheet_out.resize((384 * 4, 384 * 4), Image.Resampling.NEAREST)
    x4.save(OUT / "preview_x4.png")

    # Run-cycle GIF at x4, 80 ms (light class).
    frames = []
    for cell in cells:
        fr = cell.resize((CELL * 4, CELL * 4), Image.Resampling.NEAREST)
        bg = Image.new("RGBA", fr.size, (32, 24, 36, 255))
        bg.alpha_composite(fr)
        frames.append(bg.convert("P", palette=Image.Palette.ADAPTIVE, colors=64))
    frames[0].save(
        OUT / "preview.gif",
        save_all=True,
        append_images=frames[1:],
        duration=80,
        loop=0,
        disposal=2,
    )

    # Side-by-side: guide cell x4 | draft cell x4, 4 columns x 2 rows, labels.
    pair_w = CELL * 4 * 2 + 8
    pair_h = CELL * 4 + 18
    comp = Image.new("RGB", (4 * pair_w + 12, 2 * pair_h + 8), (24, 20, 28))
    draw = ImageDraw.Draw(comp)
    for i, (gcell, dcell) in enumerate(zip(guide_cells, cells)):
        col = i % 4
        row = i // 4
        ox = 6 + col * pair_w
        oy = 4 + row * pair_h
        draw.text((ox, oy), f"R{i+1}  guide | sian", fill=(230, 220, 180))
        gg = gcell.resize((CELL * 4, CELL * 4), Image.Resampling.NEAREST)
        dd = dcell.resize((CELL * 4, CELL * 4), Image.Resampling.NEAREST)
        gbg = Image.new("RGB", gg.size, (50, 20, 50))
        dbg = Image.new("RGB", dd.size, (20, 20, 28))
        gbg.paste(gg, mask=gg.split()[-1])
        dbg.paste(dd, mask=dd.split()[-1])
        # ground line at anchor y * 4
        gy = ANCHOR[1] * 4
        gd = ImageDraw.Draw(gbg)
        dd_ = ImageDraw.Draw(dbg)
        gd.line([(0, gy), (CELL * 4 - 1, gy)], fill=(80, 180, 80))
        dd_.line([(0, gy), (CELL * 4 - 1, gy)], fill=(80, 180, 80))
        comp.paste(gbg, (ox, oy + 16))
        comp.paste(dbg, (ox + CELL * 4 + 8, oy + 16))
    comp.save(OUT / "compare.png")
    print("wrote", OUT)


if __name__ == "__main__":
    main()
