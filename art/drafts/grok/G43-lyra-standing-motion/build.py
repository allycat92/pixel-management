#!/usr/bin/env python3
"""G43: a new in-place run from Lyra's standing cell only.

Does not read run pose.json, the G41 delivery, or the older G41 draft frames.
The cycle is eight keys: contact, down, push, flight, then the other foot.
"""
import math
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path("/workspace")
SRC = ROOT / "docs/agents/reports/shots/G43/lyra-standing-source.png"
OUT = ROOT / "art/drafts/grok/G43-lyra-standing-motion"
FRAMES = OUT / "frames"
OUT.mkdir(parents=True, exist_ok=True)
FRAMES.mkdir(parents=True, exist_ok=True)

FLOOR = 870
# Standing joints measured on this cell. Near = dagger side (image left).
IDLE = {
    "hip": (190, 690),
    "neck": (200, 585),
    "head": (214, 530),
    "headtop": (206, 450),
    "SN": (168, 608),
    "elbN": (128, 652),
    "handN": (112, 688),
    "tip": (40, 740),
    "SF": (232, 598),
    "elbF": (258, 612),
    "handF": (274, 632),
    "kneeN": (150, 770),
    "ankN": (122, 845),
    "toeN": (70, 866),
    "kneeF": (238, 775),
    "ankF": (255, 845),
    "toeF": (312, 866),
    "coat": (160, 820),
}

# My own cycle. Offsets are from the hip. Not the old guide stride.
# Support foot reaches the floor; the other leg is the swing leg.
# bob < 0 lifts the body. flight frames have no support.
# name, support, bob,
# near (knee, ankle, toe) offsets from the hip,
# far offsets, far-hand, near-hand, lean.
# Support None means both feet are in the air.
# Offsets stay near the standing leg so the cut pixels do not orbit off the body.
# Standing ankles are about (-68, 155) and (65, 155) from the hip.
# Small moves from the standing ankles (-68, 155) and (65, 155).
# Bigger scissors tear the coat, so this cycle stays close to the source.
CYCLE = [
    ("R1", "F", 0,
     (-80, 95, -100, 140, -112, 158),
     (72, 92, 82, 158, 108, 178),
     (12, -2), (0, 2), 8),
    ("R2", "F", 2,
     (-55, 100, -75, 150, -88, 168),
     (40, 108, 36, 162, 58, 182),
     (4, 4), (0, 0), 6),
    ("R3", "F", 0,
     (-10, 80, 8, 140, 28, 160),
     (8, 100, -6, 158, -24, 178),
     (-6, 6), (2, 0), 10),
    ("R4", None, -16,
     (6, 70, 18, 125, 36, 145),
     (-4, 78, -16, 132, -32, 152),
     (0, 0), (-4, -2), 6),
    ("R5", "N", 0,
     (72, 92, 82, 158, 108, 178),
     (-80, 95, -100, 140, -112, 158),
     (-2, 6), (4, 0), 8),
    ("R6", "N", 2,
     (40, 108, 36, 162, 58, 182),
     (-55, 100, -75, 150, -88, 168),
     (6, 2), (0, 0), 6),
    ("R7", "N", 0,
     (8, 100, -6, 158, -24, 178),
     (-10, 80, 8, 140, 28, 160),
     (10, -2), (0, 2), 10),
    ("R8", None, -16,
     (-4, 78, -16, 132, -32, 152),
     (6, 70, 18, 125, 36, 145),
     (0, 2), (-6, -4), 6),
]


def is_bg(c):
    r, g, b = c[:3]
    a = c[3] if len(c) > 3 else 255
    if a < 10:
        return True
    return r > 240 and g < 40 and b > 240


def is_blade(c):
    r, g, b = c[:3]
    return (not is_bg(c)) and r > 185 and g > 180 and b > 160 and abs(r - g) < 40 and abs(g - b) < 50


def is_boot(c):
    r, g, b = c[:3]
    # Brown boots only. The coat is purple and was being swallowed by a looser test.
    return (not is_bg(c)) and 50 < r < 170 and 25 < g < 120 and b < 55 and r > b + 40 and g > b


def is_hair(c):
    r, g, b = c[:3]
    return (not is_bg(c)) and r > 110 and g < 100 and b < 110 and r > g + 35


def dist_seg(x, y, a, b):
    ax, ay = a
    bx, by = b
    vx, vy = bx - ax, by - ay
    l2 = vx * vx + vy * vy or 1.0
    t = max(0.0, min(1.0, ((x - ax) * vx + (y - ay) * vy) / l2))
    qx, qy = ax + t * vx, ay + t * vy
    return math.hypot(x - qx, y - qy), t


def on_bone(x, y, a, b, radius):
    d, t = dist_seg(x, y, a, b)
    return -0.05 <= t <= 1.08 and d <= radius


def load_src():
    im = Image.open(SRC).convert("RGBA")
    px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            if is_bg(px[x, y]):
                px[x, y] = (0, 0, 0, 0)
    return im


def assign(px):
    groups = {k: [] for k in (
        "thighN", "shinN", "footN", "thighF", "shinF", "footF",
        "uarmN", "farmN", "dagger", "uarmF", "farmF",
        "torso", "coat", "head", "hair",
    )}
    bones = {
        "uarmN": (IDLE["SN"], IDLE["elbN"], 16),
        "farmN": (IDLE["elbN"], IDLE["handN"], 15),
        "uarmF": (IDLE["SF"], IDLE["elbF"], 16),
        "farmF": (IDLE["elbF"], IDLE["handF"], 16),
        "thighN": (IDLE["hip"], IDLE["kneeN"], 18),
        "shinN": (IDLE["kneeN"], IDLE["ankN"], 16),
        "thighF": (IDLE["hip"], IDLE["kneeF"], 18),
        "shinF": (IDLE["kneeF"], IDLE["ankF"], 16),
    }
    hx, hy = IDLE["head"]
    for y in range(420, 880):
        for x in range(16, 370):
            col = px[x, y]
            if col[3] == 0:
                continue
            if is_blade(col) and x < 160 and y > 650:
                groups["dagger"].append((x, y, col))
                continue
            if is_boot(col) and y > 835:
                groups["footN" if x < 190 else "footF"].append((x, y, col))
                continue
            if (x - hx) ** 2 + (y - hy) ** 2 <= 56 ** 2 and y < 600:
                groups["head"].append((x, y, col))
                continue
            if is_hair(col) and y < 760:
                groups["hair"].append((x, y, col))
                continue
            claimed = False
            if y < 690 and not (155 <= x <= 245 and 590 <= y <= 700):
                for name in ("farmN", "uarmN", "farmF", "uarmF"):
                    a, b, rad = bones[name]
                    if on_bone(x, y, a, b, rad):
                        groups[name].append((x, y, col))
                        claimed = True
                        break
            if claimed:
                continue
            if y >= 688:
                # The standing legs are wide. Split them so the run can scissor.
                if abs(x - 190) <= 16 and not is_boot(col):
                    groups["coat"].append((x, y, col))
                    continue
                side = "N" if x < 190 else "F"
                if is_boot(col):
                    groups["foot" + side].append((x, y, col))
                elif y >= 790:
                    groups["shin" + side].append((x, y, col))
                else:
                    groups["thigh" + side].append((x, y, col))
                continue
            groups["torso"].append((x, y, col))
    return groups


def tri_map(pixels, s0, s1, s2, d0, d1, d2):
    den = (s1[0] - s0[0]) * (s2[1] - s0[1]) - (s2[0] - s0[0]) * (s1[1] - s0[1])
    if abs(den) < 1:
        return []
    out = []
    for x, y, col in pixels:
        v = ((x - s0[0]) * (s2[1] - s0[1]) - (s2[0] - s0[0]) * (y - s0[1])) / den
        w = ((s1[0] - s0[0]) * (y - s0[1]) - (x - s0[0]) * (s1[1] - s0[1])) / den
        u = 1 - v - w
        out.append((
            int(round(u * d0[0] + v * d1[0] + w * d2[0])),
            int(round(u * d0[1] + v * d1[1] + w * d2[1])),
            col,
        ))
    return out


def rot(pixels, src_a, src_b, dst_a, dst_b):
    svx, svy = src_b[0] - src_a[0], src_b[1] - src_a[1]
    dvx, dvy = dst_b[0] - dst_a[0], dst_b[1] - dst_a[1]
    if svx * svx + svy * svy < 4 or dvx * dvx + dvy * dvy < 4:
        dx, dy = dst_a[0] - src_a[0], dst_a[1] - src_a[1]
        return [(int(round(x + dx)), int(round(y + dy)), c) for x, y, c in pixels]
    ang = math.atan2(dvy, dvx) - math.atan2(svy, svx)
    co, si = math.cos(ang), math.sin(ang)
    out = []
    for x, y, col in pixels:
        dx, dy = x - src_a[0], y - src_a[1]
        out.append((
            int(round(dst_a[0] + co * dx - si * dy)),
            int(round(dst_a[1] + si * dx + co * dy)),
            col,
        ))
    return out


def pose_joints(spec):
    name, support, bob, n_off, f_off, far_h, near_h, lean = spec
    hip = (IDLE["hip"][0], IDLE["hip"][1] + bob)
    # Lean the chest forward (toward +x) without copying a guide angle.
    neck = (hip[0] + 8 + lean * 0.6, hip[1] - 108)
    head = (neck[0] + 12, neck[1] - 52)
    headtop = (neck[0] + 6, neck[1] - 128)
    sn = (neck[0] - 28, neck[1] + 22)
    sf = (neck[0] + 30, neck[1] + 16)
    knee_n = (hip[0] + n_off[0], hip[1] + n_off[1])
    ank_n = (hip[0] + n_off[2], hip[1] + n_off[3])
    toe_n = (hip[0] + n_off[4], hip[1] + n_off[5])
    knee_f = (hip[0] + f_off[0], hip[1] + f_off[1])
    ank_f = (hip[0] + f_off[2], hip[1] + f_off[3])
    toe_f = (hip[0] + f_off[4], hip[1] + f_off[5])
    elb_f = (sf[0] + far_h[0] * 0.45, sf[1] + 18)
    hand_f = (sf[0] + far_h[0], sf[1] + far_h[1] * 0.15 + 28)
    elb_n = (sn[0] + near_h[0], sn[1] + 36)
    hand_n = (elb_n[0] + near_h[0] * 0.7, elb_n[1] + 28 + near_h[1])
    tip = (hand_n[0] - 62, hand_n[1] + 48)
    coat = (hip[0] - 28 - lean, hip[1] + 125)
    return {
        "name": name,
        "support": support,
        "hip": hip,
        "neck": neck,
        "head": head,
        "headtop": headtop,
        "SN": sn,
        "SF": sf,
        "kneeN": knee_n,
        "ankN": ank_n,
        "toeN": toe_n,
        "kneeF": knee_f,
        "ankF": ank_f,
        "toeF": toe_f,
        "elbN": elb_n,
        "handN": hand_n,
        "tip": tip,
        "elbF": elb_f,
        "handF": hand_f,
        "coat": coat,
    }


LINKS = [
    ("thighF", "hip", "kneeF"),
    ("shinF", "kneeF", "ankF"),
    ("footF", "ankF", "toeF"),
    ("uarmF", "SF", "elbF"),
    ("farmF", "elbF", "handF"),
    ("hair", "head", "headtop"),
    ("coat", "hip", "coat"),
    ("torso", "hip", "neck"),
    ("head", "neck", "headtop"),
    ("thighN", "hip", "kneeN"),
    ("shinN", "kneeN", "ankN"),
    ("footN", "ankN", "toeN"),
    ("uarmN", "SN", "elbN"),
    ("farmN", "elbN", "handN"),
    ("dagger", "handN", "tip"),
]


def paint(groups, joints, hair_lag):
    canvas = Image.new("RGBA", (384, 1024), (0, 0, 0, 0))
    pix = canvas.load()
    for name, a, b in LINKS:
        if name == "hair":
            src_a, src_b = IDLE["head"], IDLE["headtop"]
            dst_a, dst_b = joints["head"], joints["headtop"]
            svx, svy = src_b[0] - src_a[0], src_b[1] - src_a[1]
            dvx, dvy = dst_b[0] - dst_a[0], dst_b[1] - dst_a[1]
            ang = 0.25 * (math.atan2(dvy, dvx) - math.atan2(svy, svx))
            co, si = math.cos(ang), math.sin(ang)
            pts = []
            for x, y, col in groups["hair"]:
                dx, dy = x - src_a[0], y - src_a[1]
                pts.append((
                    int(round(dst_a[0] + co * dx - si * dy + hair_lag[0])),
                    int(round(dst_a[1] + si * dx + co * dy + hair_lag[1])),
                    col,
                ))
        else:
            pts = rot(groups[name], IDLE[a], IDLE[b], joints[a], joints[b])
        for x, y, col in pts:
            if 0 <= x < 384 and 0 <= y < 1024 and col[3]:
                pix[x, y] = col
    return canvas


def lowest(im):
    px = im.load()
    w, h = im.size
    for y in range(h - 1, -1, -1):
        for x in range(w):
            if px[x, y][3]:
                return y
    return None


def shift(im, dy):
    out = Image.new("RGBA", im.size, (0, 0, 0, 0))
    out.paste(im, (0, int(dy)))
    return out


def main():
    src = load_src()
    groups = assign(src.load())
    print({k: len(v) for k, v in groups.items()})
    lags = {
        "R1": (-8, -2), "R2": (-4, 4), "R3": (-6, 0), "R4": (-12, -8),
        "R5": (-8, -2), "R6": (-4, 4), "R7": (-6, 0), "R8": (-12, -8),
    }
    made = []
    for spec in CYCLE:
        joints = pose_joints(spec)
        im = paint(groups, joints, lags[spec[0]])
        low = lowest(im)
        support = spec[1]
        target = FLOOR if support else FLOOR - 22
        if low is not None:
            im = shift(im, target - low)
        im.save(FRAMES / f"{spec[0]}.png")
        made.append(im)
        print(spec[0], "support", support, "lowest_after", lowest(im))

    # Contact sheet and an 80 ms preview. Floor line is only on the preview.
    contact = Image.new("RGBA", (384 * 4, 520 * 2), (0, 0, 0, 0))
    gif_frames = []
    for i, im in enumerate(made):
        crop = im.crop((0, 400, 384, 920))
        contact.paste(crop, ((i % 4) * 384, (i // 4) * 520))
        view = crop.resize((384, 520), Image.Resampling.NEAREST)
        bg = Image.new("RGBA", view.size, (32, 18, 36, 255))
        bg.alpha_composite(view)
        yy = 870 - 400
        ImageDraw.Draw(bg).line([(0, yy), (383, yy)], fill=(70, 170, 90, 255))
        gif_frames.append(bg.convert("P", palette=Image.Palette.ADAPTIVE, colors=64))
    contact.save(OUT / "contact.png")
    gif_frames[0].save(
        OUT / "preview.gif",
        save_all=True,
        append_images=gif_frames[1:],
        duration=80,
        loop=0,
        disposal=2,
    )
    print("wrote", OUT)


if __name__ == "__main__":
    main()
