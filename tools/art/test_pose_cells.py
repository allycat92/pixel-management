"""Tests of tools/art/pose_cells.py (check_delivery.py --gait-pair --pose per-cell checks; G52 Astel 16-cell run: the
delivery check passed while the planted feet were up to 42 px off, the staff did not cover the face near G9 and a shin
stuck out of the robe). Synthetic deliveries are made from Astel's plain guide strips.

  python3 -m pytest tools/art/test_pose_cells.py -q          (about 30 s)
"""
import argparse
import json
import os
import re
import shutil
import sys
import tempfile
import unittest

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)

import pose_cells as pc  # noqa: E402

REQ16 = os.path.join(REPO, 'art', 'requests', 'gait', 'robe__hero_astel', 'retarget16')
REQ8 = os.path.join(REPO, 'art', 'requests', 'gait', 'robe__hero_astel')
SLOT, FLOOR = 384, 870
HEAD_COL = (0x75, 0x6c, 0x5d)       # the guide head's mid tone
LEG_COL = (0x4a, 0x50, 0x62)


def load(req):
    with open(os.path.join(req, 'pose.json'), encoding='utf-8') as f:
        pose = json.load(f)
    strips = [np.asarray(Image.open(os.path.join(req, f'guide_robe_plain_{s}.png')).convert('RGB')).copy() for s in 'ab']
    return pose, strips


def cell(strips, fr):
    """a writable view of the frame's slot"""
    k = ord(fr['strip']) - ord('a')
    return strips[k][:, (fr['slot'] - 1) * SLOT:fr['slot'] * SLOT]


def frame(pose, name):
    return next(f for f in pose['frames'] if f['frame'] == name)


def lv_of(res, key):
    return [(lv, m) for lv, m in res if key in m]


def names_in(msg):
    return set(re.findall(r'\bG\d+\b', msg))


class GuidePasses(unittest.TestCase):
    def test_plain_guide_16_passes(self):
        pose, _ = load(REQ16)
        strips = [os.path.join(REQ16, f'guide_robe_plain_{s}.png') for s in 'ab']
        res, table = pc.check(pose, strips, pc.guide_plain(os.path.join(REQ16, 'pose.json')))
        bad = [(lv, m[:120]) for lv, m in res if lv != 'OK']
        self.assertEqual(bad, [])
        for key in ('FOOT', '물러남', 'STAFF', 'FACE', 'ROBE'):
            self.assertTrue(lv_of(res, key), key)
        # the face check ran on the cells where the guide staff crosses the head (pose.json: overlap G8..G11)
        face_rows = [ln for ln in table if '지팡이 선' in ln]
        self.assertEqual([ln.split()[0] for ln in face_rows], ['G8', 'G9', 'G10', 'G11'])
        # planted toe on the guide = the toetip joint x (-1..0 px)
        rows = [ln for ln in table if '칠한 발끝 x' in ln and ln.split()[0].startswith('G')]
        self.assertEqual(len(rows), 14)

    def test_plain_guide_8_feet_and_face(self):
        """8-cell 3D-mannequin request (1x4 strips): the feet and the face checks pass on its own guide (the old 8-cell
        guide draws the lower staff see-through over the robe with the robe outline along it - its staff length is
        not a stand-in for a painting)"""
        pose, _ = load(REQ8)
        strips = [os.path.join(REQ8, f'guide_robe_plain_{s}.png') for s in 'ab']
        res, table = pc.check(pose, strips, pc.guide_plain(os.path.join(REQ8, 'pose.json')))
        for key in ('FOOT', '물러남', 'FACE', 'ROBE'):
            got = lv_of(res, key)
            self.assertTrue(got, key)
            self.assertEqual([lv for lv, _ in got], ['OK'], (key, got))
        self.assertIn('36.13 px = step_px / 4', lv_of(res, '물러남')[0][1])


class Synthetic16(unittest.TestCase):
    """one delivery with four planted faults: G6 planted foot 37 px back, G9 face over the staff, G10 staff top cut,
    G3 a leg outside the robe"""

    @classmethod
    def setUpClass(cls):
        pose, strips = load(REQ16)
        cls.pose = pose
        # G6: the bottom 20 rows (both feet near the floor) shifted 37 px to the left (GPT's G6 x154 vs 191)
        c = cell(strips, frame(pose, 'G6'))
        band = c[FLOOR - 19:FLOOR + 1].copy()
        c[FLOOR - 19:FLOOR + 1] = (255, 0, 255)
        c[FLOOR - 19:FLOOR + 1, :-37] = band[:, 37:]
        # G9: the face drawn over the staff where the guide staff crosses the head
        fr = frame(pose, 'G9')
        c = cell(strips, fr)
        s = pc.guide_staff(fr, 0)
        hd = pc.head_ellipse(fr, pose, 0, c.shape[:2], 1.0)
        u, v = pc.line_frame(c.shape[:2], s['B'], s['d'])
        ov = (np.abs(v) <= pc.STAFF_HALF) & (u >= 0) & (u <= s['L']) & hd
        lo, hi = u[ov].min(), u[ov].max()
        c[(np.abs(v) <= 8) & (u >= lo) & (u <= hi)] = HEAD_COL
        # G10: the staff's top 25 px (knob included) erased - a shortened staff
        fr = frame(pose, 'G10')
        c = cell(strips, fr)
        s = pc.guide_staff(fr, 0)
        u, v = pc.line_frame(c.shape[:2], s['B'], s['d'])
        c[(np.abs(v) <= 16) & (u > s['L'] - 25)] = (255, 0, 255)
        # G3: a shin-sized blob behind the robe's back edge, between the knees and the hem
        fr = frame(pose, 'G3')
        c = cell(strips, fr)
        m = pc.fg_mask(c)
        y0, y1 = 780, 825
        left = min(int(np.flatnonzero(m[y]).min()) for y in range(y0, y1))
        c[y0:y1, left - 34:left - 10] = LEG_COL
        cls.tmp = tempfile.mkdtemp()
        cls.paths = []
        for k, a in zip('ab', strips):
            p = os.path.join(cls.tmp, f'sheet_hero_astel_run_{k}.png')
            Image.fromarray(a).save(p)
            cls.paths.append(p)
        cls.res, cls.table = pc.check(pose, cls.paths, pc.guide_plain(os.path.join(REQ16, 'pose.json')))

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(cls.tmp)

    def test_foot_shift_fails(self):
        (lv, msg), = lv_of(self.res, 'FOOT')
        self.assertEqual(lv, 'FAIL')
        self.assertEqual(names_in(msg.split(' - ', 2)[-1].split('.')[0]), {'G6'})
        row = next(ln for ln in self.table if ln.split()[:1] == ['G6'] and '칠한 발끝' in ln)
        self.assertIn('칠한 발끝 x  153', row)
        (lv, msg), = lv_of(self.res, '물러남')
        self.assertEqual(lv, 'FAIL')
        self.assertIn('G5->G6', msg)
        self.assertIn('G6->G7', msg)
        self.assertNotIn('G1->G2', msg)

    def test_face_over_staff_fails(self):
        (lv, msg), = lv_of(self.res, 'FACE')
        self.assertEqual(lv, 'FAIL')
        self.assertEqual(names_in(msg.split('칸: ')[-1]), {'G9'})
        row = next(ln for ln in self.table if ln.split()[:1] == ['G9'] and '지팡이 선' in ln)
        self.assertIn('FAIL', row)

    def test_short_staff_fails(self):
        (lv, msg), = lv_of(self.res, 'STAFF')
        self.assertEqual(lv, 'FAIL')
        self.assertEqual(names_in(msg.split('px. 찾은 지팡이 색')[-1]), {'G10'})

    def test_leg_outside_robe_warns(self):
        (lv, msg), = lv_of(self.res, 'ROBE')
        self.assertEqual(lv, 'WARN')
        self.assertIn('한계', msg)
        self.assertEqual(names_in(msg.split('눈으로 확인 - ')[-1]), {'G3'})

    def test_check_delivery_wires_it(self):
        import check_delivery as cd
        a = argparse.Namespace(png=self.paths[0], gait_pair=self.paths[1], pose=os.path.join(REQ16, 'pose.json'))
        errors, warns, info = [], [], []
        table = cd.pose_cell_checks(a, errors, warns, info)
        self.assertTrue(table and table[0].startswith('pose.json: '))
        self.assertTrue(any(e.startswith('pose: 디딘 발 위치') for e in errors))
        self.assertTrue(any(e.startswith('pose: 지팡이가 얼굴 앞') for e in errors))
        self.assertTrue(any(w.startswith('pose: 로브 밖 다리') for w in warns))


class Units(unittest.TestCase):
    def test_wrong_cell_count(self):
        pose, _ = load(REQ16)
        tmp = tempfile.mkdtemp()
        try:
            p = os.path.join(tmp, 'x.png')
            Image.new('RGB', (1536, 1024), (255, 0, 255)).save(p)
            res, _ = pc.check(pose, [p, p])
            self.assertEqual(res[0][0], 'FAIL')
            self.assertIn('칸 수 8', res[0][1])
        finally:
            shutil.rmtree(tmp)

    def test_no_joints_skips(self):
        res, table = pc.check({'frames': [{'frame': 'G1'}]}, [])
        self.assertEqual(res[0][0], 'OK')
        self.assertEqual(table, [])

    def test_head_centre_of_a_ring(self):
        """a ring head (hollow) 60 px across on a vertical staff: the centre, not the top or the hollow"""
        m = np.zeros((400, 200), bool)
        m[100:390, 95:106] = True                                  # shaft x 95..105
        yy, xx = np.mgrid[0:400, 0:200]
        r = np.hypot(xx - 100, yy - 70)
        m[(r <= 30) & (r >= 15)] = True                           # ring centred at y 70, top y 40, hollow 30 px
        C, d = np.array([100.0, 300.0]), np.array([0.0, -1.0])     # point(u) = (100, 300 - u)
        top = pc.walk(lambda x, y: m[max(0, y - 2):y + 3, max(0, x - 2):x + 3].any(), C, d, 150.0, 1.0, 400, 40)
        self.assertAlmostEqual(300 - top, 40, delta=3)
        u = pc.head_centre(m, C, d, top, 11.0)
        self.assertAlmostEqual(300 - u, 70, delta=3)
        self.assertEqual(pc.head_centre(m, C, d, top, None), top)      # no shaft width known: the top end

    def test_toe_cuts_a_lifted_swing_foot(self):
        m = np.zeros((1024, 384), bool)
        m[858:871, 150:214] = True                 # planted foot, toe x 213
        m[858:860, 214:240] = True                 # a swing foot 11 px up, joined in front
        self.assertEqual(pc.toe_of(m, (150, 239, 870, 0)), 213)


if __name__ == '__main__':
    unittest.main()
