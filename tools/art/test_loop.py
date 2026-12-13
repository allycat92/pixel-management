"""Fixture run of tools/art/add_loop.py (G78: a hand-made action loop for a guild-hall standee, e.g. the barkeep's 'act').

A block test figure (drawn here, not game art) is "registered" as sheet/npc/barkeep in a temporary repo root (assets/art/manifest.json,
idle cell made with the same sheets.py functions as a real 1x1 standee, plus its 0.4x small strip), then synthetic loop frames go
through add_loop.py --root <tmp>. The real manifest is never touched.

  python3 -m pytest tools/art/test_loop.py -q          (a few seconds)
"""
import hashlib
import json
import os
import shutil
import sys
import tempfile
import types
import unittest

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
import sheets as sh  # noqa: E402
import add_gait as ag  # noqa: E402
import add_loop as al  # noqa: E402

MANIFEST = os.path.join(REPO, 'assets', 'art', 'manifest.json')
SID = 'sheet/npc/barkeep'        # standee.json: 1024x1024, feet_y 870, scale 0.1654, cell 96
FEET, SCALE, CELL, ANCHOR = 870, 0.1654, 96, (48, 92)
BG = (255, 0, 255)


def figure(lift=0, dy=0, tunic=(0x6b, 0x4a, 0x30), wide=False):
    """1024x1024 block figure facing right on #FF00FF, soles on y=870 (+dy). lift: the right forearm + mug raised by that many px."""
    a = np.zeros((1024, 1024, 3), np.uint8)
    a[:] = BG
    cx, f = 512, FEET + dy
    a[f - 170:f, cx - 60:cx - 12] = (0x3a, 0x3a, 0x44)        # legs
    a[f - 170:f, cx + 12:cx + 60] = (0x34, 0x34, 0x3e)
    a[f - 24:f + 1, cx - 66:cx - 8] = (0x2a, 0x22, 0x1e)      # boots (lowest row = f)
    a[f - 24:f + 1, cx + 8:cx + 70] = (0x2a, 0x22, 0x1e)
    a[f - 300:f - 160, cx - 75:cx + 75] = tunic               # tunic
    a[f - 215:f - 195, cx - 75:cx + 75] = (0x8a, 0x6a, 0x3a)  # belt
    a[f - 410:f - 300, cx - 50:cx + 50] = (0xe0, 0xac, 0x7e)  # head
    a[f - 360:f - 348, cx + 20:cx + 32] = (0x20, 0x18, 0x28)  # eye
    a[f - 430:f - 380, cx - 56:cx + 56] = (0x5a, 0x37, 0x20)  # hair
    a[f - 290:f - 190, cx - 110:cx - 78] = (0xd0, 0x9c, 0x70)  # left arm
    a[f - 290:f - 240, cx + 78:cx + 110] = (0xd0, 0x9c, 0x70)  # right upper arm
    y = f - 240 - lift
    a[y:y + 50, cx + 78:cx + 110] = (0xd0, 0x9c, 0x70)         # right forearm (moves)
    a[y - 10:y + 30, cx + 110:cx + 150] = (0x9a, 0x9a, 0xa6)   # pewter mug
    if wide:
        a[f - 340:f - 170, cx - 200:cx + 200] = (0xd0, 0x9c, 0x70)
    return a


def rgba(a):
    return np.concatenate([a, np.full(a.shape[:2] + (1,), 255, np.uint8)], -1)


def register_fixture(root, work):
    """A 1x1 standee registered like sheets.py would: idle cell (crop -> shrink -> outline -> palette -> place) x4 + 0.4x small strip."""
    sh.CELL, sh.ANCHOR = CELL, ANCHOR
    rgb, alpha, _ = sh.matte(rgba(figure()))
    x0, y0, x1, y1 = sh.bbox(alpha)
    crop = (rgb[y0:y1, x0:x1], alpha[y0:y1, x0:x1])
    nw, nh = int(round((x1 - x0) * SCALE)), int(round((y1 - y0) * SCALE))
    keys = np.zeros((0, 3), np.float32)
    s_rgb, mask, s_k, s_sp, _, _ = sh.shrink_pose(crop[0], crop[1], None, 0, keys, SCALE, nw, nh)
    bx0, by0, bx1, by1 = sh.bbox(mask.astype(np.float32), 0.5)
    s_rgb, mask, s_k, s_sp = (v[by0:by1, bx0:bx1] for v in (s_rgb, mask, s_k, s_sp))
    s_rgb = sh.outline(s_rgb, mask)
    pal = sh.build_palette(s_rgb[mask], 40)
    q = sh.paint_pose(s_rgb, mask, s_k, s_sp, pal, keys, [], keys)
    cell = sh.place(q, mask, 'idle')
    sheet = np.concatenate([cell] * 4, 1)
    opts = types.SimpleNamespace(alpha=0.45, keep_key_specks=False)
    png, sanc, nsm, _ = sh.make_small(crop, None, keys, [], keys, SCALE, pal, opts, work, 'fixture')
    sh.CELL, sh.ANCHOR = 80, (40, 76)
    d = os.path.join(root, 'assets', 'art', 'sheets')
    os.makedirs(d, exist_ok=True)
    Image.fromarray(sheet).save(os.path.join(d, 'sheet_npc_barkeep.png'))
    shutil.copyfile(png, os.path.join(d, 'sheet_npc_barkeep_small.png'))
    sm = np.asarray(Image.open(png))
    entry = {'file': 'assets/art/sheets/sheet_npc_barkeep.png', 'w': sheet.shape[1], 'h': sheet.shape[0],
             'sheet': {'cell': [CELL, CELL], 'anchor': list(ANCHOR), 'facing': 1,
                       'frames': [[i * CELL, 0] for i in range(4)], 'anims': {'idle': {'from': 0, 'to': 3, 'ms': [240] * 4}}},
             'small': {'file': 'assets/art/sheets/sheet_npc_barkeep_small.png', 'w': sm.shape[1], 'h': sm.shape[0],
                       'cell': [sm.shape[0]] * 2, 'anchor': list(sanc), 'frames': nsm}}
    with open(os.path.join(root, 'assets', 'art', 'manifest.json'), 'w', encoding='utf-8') as f:
        json.dump({SID: entry, 'portrait/x': {'file': 'assets/art/x.png', 'w': 1, 'h': 1}}, f, ensure_ascii=False, indent=2, sort_keys=True)


def write_frames(d, arrays):
    shutil.rmtree(d, ignore_errors=True)
    os.makedirs(d)
    for i, a in enumerate(arrays):
        Image.fromarray(a).save(os.path.join(d, f'f{i + 1:02d}.png'))
    return d


def md5(path):
    with open(path, 'rb') as f:
        return hashlib.md5(f.read()).hexdigest()


LIFTS = [0, 20, 40, 60, 40, 20, 0]


class LoopFixture(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.real = md5(MANIFEST)

    @classmethod
    def tearDownClass(cls):
        assert md5(MANIFEST) == cls.real, 'the real manifest changed'

    def setUp(self):
        self.tmp = tempfile.mkdtemp(prefix='loop-test-')
        self.root = os.path.join(self.tmp, 'repo')
        register_fixture(self.root, os.path.join(self.tmp, 'reg'))
        self.man = os.path.join(self.root, 'assets', 'art', 'manifest.json')
        self.sheet = os.path.join(self.root, 'assets', 'art', 'sheets', 'sheet_npc_barkeep.png')
        self.small = os.path.join(self.root, 'assets', 'art', 'sheets', 'sheet_npc_barkeep_small.png')

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def run_loop(self, *args):
        return al.main([SID, *args, '--root', self.root])

    def frames(self, arrays, name='act'):
        return write_frames(os.path.join(self.tmp, 'inbox', f'sheet_npc_barkeep_{name}'), [rgba(a) for a in arrays])

    def state(self):
        with open(self.man, encoding='utf-8') as f:
            return json.load(f), md5(self.sheet), md5(self.small)

    def test_attach_source_frames(self):
        src = self.frames([figure(lift=v) for v in LIFTS])
        self.assertEqual(self.run_loop('--anim', 'act', '--src', src, '--ms', '130'), 0)
        man, _, _ = self.state()
        e = man[SID]
        self.assertEqual(e['sheet']['anims']['act'], {'from': 4, 'to': 10, 'ms': [130] * 7})
        self.assertEqual(len(e['sheet']['frames']), 11)
        self.assertEqual(e['sheet']['loops']['act']['mode'], 'source')
        self.assertIn('portrait/x', man)                       # other entries kept
        img = np.asarray(Image.open(self.sheet).convert('RGBA'))
        self.assertEqual(img.shape[:2], (CELL * 3, CELL * 4))   # 4 idle cells + a new block of 7 (2 rows)
        idle0 = img[:CELL, :CELL]
        fx, fy = e['sheet']['frames'][4]
        act0 = img[fy:fy + CELL, fx:fx + CELL]
        self.assertTrue(np.array_equal(act0, idle0), 'frame 1 = the idle drawing must give the idle cell exactly')
        fx, fy = e['sheet']['frames'][7]
        self.assertFalse(np.array_equal(img[fy:fy + CELL, fx:fx + CELL], idle0))   # the arm moved
        idle_cols = {tuple(c) for c in idle0[idle0[..., 3] > 0][:, :3]}
        for x, y in e['sheet']['frames'][4:]:
            c = img[y:y + CELL, x:x + CELL]
            self.assertTrue({tuple(v) for v in c[c[..., 3] > 0][:, :3]} <= idle_cols, 'act cells use only the idle palette')
        sm = e['small']
        self.assertEqual(sm['frames'], 4)
        self.assertEqual(sm['anims']['act'], {'from': 4, 'to': 10, 'ms': [130] * 7})
        strip = np.asarray(Image.open(self.small).convert('RGBA'))
        c = sm['cell'][0]
        self.assertEqual(strip.shape[1], c * 11)
        self.assertEqual(sm['w'], c * 11)
        self.assertGreaterEqual(al.iou(strip[:, 4 * c:5 * c], strip[:, :c]), 0.95)
        # add_gait sees the loop block as appended cells (base 4)
        self.assertEqual(ag.layout(e['sheet']), (['act'], 4))

    def test_dry_run_writes_nothing(self):
        before = self.state()
        work = os.path.join(self.tmp, 'work')
        src = self.frames([figure(lift=v) for v in LIFTS])
        self.assertEqual(self.run_loop('--src', src, '--dry-run', '--work', work), 0)
        self.assertEqual(self.state(), before)
        for n in ('sheet_npc_barkeep.png', 'sheet_npc_barkeep_small.png', 'sheet_npc_barkeep.entry.json',
                  'sheet_npc_barkeep_act_x4.gif', 'sheet_npc_barkeep_act_small_x8.gif'):
            self.assertTrue(os.path.exists(os.path.join(work, n)), n)

    def test_rejections_change_nothing(self):
        before = self.state()
        cases = {
            'three frames': [figure(lift=v) for v in (0, 30, 0)],
            'feet below the floor': [figure(lift=v, dy=30 if i == 3 else 0) for i, v in enumerate(LIFTS)],
            'repainted in other colours': [figure(lift=v, tunic=(0x20, 0xd0, 0x40) if 2 <= i <= 4 else (0x6b, 0x4a, 0x30))
                                           for i, v in enumerate(LIFTS)],
            'does not end on the idle pose': [figure(lift=v, wide=(i == len(LIFTS) - 1)) for i, v in enumerate(LIFTS)],
        }
        for label, arrays in cases.items():
            with self.subTest(label):
                self.assertEqual(self.run_loop('--src', self.frames(arrays)), 1, label)
                self.assertEqual(self.state(), before, label)
        mixed = self.frames([figure(lift=v) for v in LIFTS])
        Image.fromarray(rgba(figure())[:1000, :1000]).save(os.path.join(mixed, 'f03.png'))
        self.assertEqual(self.run_loop('--src', mixed), 1)
        ok = self.frames([figure(lift=v) for v in LIFTS])
        self.assertEqual(self.run_loop('--anim', 'walk', '--src', ok), 1)    # battle names are reserved
        os.rename(os.path.join(ok, 'f04.png'), os.path.join(ok, 'f09.png'))
        self.assertEqual(self.run_loop('--src', ok), 1)                      # gap in the numbering
        self.assertEqual(self.state(), before)

    def test_cell_frames(self):
        """Game-size frames (96x96, transparent, feet on the anchor) drawn with the idle palette."""
        img = np.asarray(Image.open(self.sheet).convert('RGBA'))
        idle0 = img[:CELL, :CELL]
        ys, xs = np.nonzero(idle0[..., 3] > 0)
        mug = idle0[ys[len(ys) // 2], xs[len(xs) // 2]].copy()
        arrays = []
        for v in (0, 2, 4, 6, 4, 2, 0):
            c = idle0.copy()
            if v:
                c[50 - v:54 - v, 66:70] = mug
            arrays.append(c)
        src = write_frames(os.path.join(self.tmp, 'inbox', 'cellset'), arrays)
        self.assertEqual(self.run_loop('--src', src, '--seam', 'idle'), 0)
        man, _, _ = self.state()
        e = man[SID]
        self.assertEqual(e['sheet']['loops']['act']['mode'], 'cell')
        out = np.asarray(Image.open(self.sheet).convert('RGBA'))
        for i, (x, y) in enumerate(e['sheet']['frames'][4:]):
            self.assertTrue(np.array_equal(out[y:y + CELL, x:x + CELL], arrays[i]), f'cell {i} must stay as drawn')
        self.assertEqual(e['small']['anims']['act']['to'] - e['small']['anims']['act']['from'], 6)

    def test_remove_and_reattach(self):
        man0, sheet0, small0 = self.state()
        img0 = np.asarray(Image.open(self.sheet).convert('RGBA'))
        src = self.frames([figure(lift=v) for v in LIFTS])
        self.assertEqual(self.run_loop('--src', src), 0)
        man1, _, _ = self.state()
        img1 = np.asarray(Image.open(self.sheet).convert('RGBA'))
        small1 = np.asarray(Image.open(self.small).convert('RGBA'))
        # what register_sheet.py does on a re-register: new png without the loop cells, record kept, anims without 'act'
        e = json.loads(json.dumps(man1[SID]))
        e['sheet']['anims'].pop('act')
        e['sheet']['frames'] = e['sheet']['frames'][:4]
        e['h'] = CELL
        e['small'] = man0[SID]['small']
        Image.fromarray(img0).save(self.sheet)
        shutil.copyfile(os.path.join(self.tmp, 'reg', 'fixture_small.png'), self.small)
        with open(self.man, 'w', encoding='utf-8') as f:
            json.dump(dict(man1, **{SID: e}), f)
        self.assertEqual(al.main([SID, '--reattach', '--root', self.root]), 0)
        man2, _, _ = self.state()
        self.assertEqual(man2[SID], man1[SID])
        self.assertTrue(np.array_equal(np.asarray(Image.open(self.sheet).convert('RGBA')), img1))
        self.assertTrue(np.array_equal(np.asarray(Image.open(self.small).convert('RGBA')), small1))
        # remove: back to the registered sheet
        self.assertEqual(self.run_loop('--anim', 'act', '--remove'), 0)
        man3, _, _ = self.state()
        self.assertEqual(man3[SID], man0[SID])
        self.assertTrue(np.array_equal(np.asarray(Image.open(self.sheet).convert('RGBA')), img0))
        self.assertEqual(np.asarray(Image.open(self.small).convert('RGBA')).shape[1], man0[SID]['small']['w'])

    def test_refuses_draft_paths(self):
        d = os.path.join(self.tmp, 'drafts', 'x')
        write_frames(d, [rgba(figure(lift=v)) for v in LIFTS])
        before = self.state()
        self.assertEqual(self.run_loop('--src', d), 1)
        self.assertEqual(self.state(), before)


if __name__ == '__main__':
    unittest.main()
