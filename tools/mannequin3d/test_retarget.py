"""Tests of the sample-based 16-cell run tooling (plan docs/plans/2026-11-30_video_sample_runs.md; owner 2026-11-30:
pilot with Astel): the archived samples (samples.py), the motion spec and the pose solver (retarget.py), the
distinctness measures (distinct.py), the reference panel and copy check (refpanel.py), the 16-cell request folder
(request.py --cells 16) and the 16-cell paths of checks.py / build.py / check_delivery.py / gait_body.py / add_gait.py.

  python3 -m pytest tools/mannequin3d/test_retarget.py -q          (about 2 minutes: one full Astel request is built)
"""
import argparse
import copy
import hashlib
import json
import os
import shutil
import sys
import tempfile
import unittest

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(REPO, 'tools', 'art'))

import build  # noqa: E402
import checks  # noqa: E402
import distinct  # noqa: E402
import refpanel  # noqa: E402
import request  # noqa: E402
import retarget as R  # noqa: E402
import samples as S  # noqa: E402
from common import load_carry, CARRY_JSON  # noqa: E402

CHARS = load_carry()
SID = 'sheet/hero/astel'


def git_blob(path):
    with open(path, 'rb') as f:
        data = f.read()
    return hashlib.sha1(b'blob %d\0' % len(data) + data).hexdigest()


class Samples(unittest.TestCase):
    def test_archive_is_the_gpt_qa_blobs(self):
        for name in S.names():
            info = S.info(name)
            with self.subTest(sample=name):
                self.assertEqual(git_blob(os.path.join(S.SAMPLES_DIR, info['trace'])), info['trace_blob'])
                self.assertEqual(S.load_trace(name)['video_sha256'], info['video']['sha256'])
                self.assertEqual(len(S.load_trace(name)['records']), 16)

    def test_contact_windows(self):
        want = {'kai': '.AAAAA..BBBBBB..', 'oswin': 'AA..BBBBBBB.AAAA', 'seraphine': 'AAA.BBBBBBB.AAAA'}
        for name, seq in want.items():
            lib = S.extract(name)
            with self.subTest(sample=name):
                self.assertEqual(lib['contact_seq_traced'], seq)
                self.assertTrue(0.3 < lib['duty'] < 0.5)
                self.assertGreater(lib['toe_td_L'], lib['toe_lo_L'])
                self.assertGreater(lib['step_L'], 0.5)
                self.assertEqual(len(lib['record_phase']), 16)
        self.assertAlmostEqual(S.extract('seraphine')['lean_mean_deg'], 16.18, places=1)

    def test_curve_helpers(self):
        c = S.ffit(np.linspace(0, 1, 16, endpoint=False), np.sin(2 * np.pi * np.linspace(0, 1, 16, endpoint=False)) + 0.3
                   * np.cos(4 * np.pi * np.linspace(0, 1, 16, endpoint=False)), 3, ridge=0.0)
        for t in (0.0, 0.13, 0.71):
            self.assertAlmostEqual(S.feval(S.shift(c, 0.2), t), S.feval(c, t + 0.2), places=9)
            e = S.even_only(c)
            self.assertAlmostEqual(S.feval(e, t), S.feval(e, t + 0.5), places=9)
        o = S.osc(c, 2.0, 1.0)
        self.assertAlmostEqual(o[0], c[0] + 1.0)
        self.assertTrue(np.allclose(o[1:], 2 * np.asarray(c[1:])))

    def test_blend_primary_only_is_the_primary(self):
        a, b = S.extract('seraphine'), S.extract('oswin')
        out = S.blend([a, b], {g: [1.0, 0.0] for g in R.GROUPS})
        for k, v in a['curves'].items():
            self.assertTrue(np.allclose(out[k][:len(v)], v), k)
        half = S.blend([a, b], {'legs': [0.5, 0.5], 'body': [1.0, 0.0], 'arms': [1.0, 0.0]})
        t = 0.3
        self.assertAlmostEqual(S.feval(half['leg_thigh'], t),
                               0.5 * S.feval(a['curves']['leg_thigh'], t) + 0.5 * S.feval(b['curves']['leg_thigh'], t), places=6)

    def test_nearest_record(self):
        lib = S.extract('seraphine')
        k, gap = S.nearest_record(lib, lib['record_phase'][4])
        self.assertEqual((k, gap), (5, 0.0))


class MotionSpec(unittest.TestCase):
    def test_astel_block(self):
        m = R.motion_spec(CHARS['astel'])
        self.assertEqual(m['sample'], 'seraphine')
        self.assertEqual(m['samples'], ['seraphine', 'oswin'])
        self.assertAlmostEqual(m['weights']['legs'][0], 0.65)
        self.assertEqual(m['weights']['body'], [1.0, 0.0])
        self.assertEqual(m['knobs']['stride'], 1.0)

    def test_defaults_and_refusals(self):
        c = dict(CHARS['astel'])
        c.pop('retarget')
        m = R.motion_spec(c)
        self.assertEqual((m['sample'], m['knobs']), ('seraphine', R.NEUTRAL))
        for bad in ({'knobs': {'swagger': 1}}, {'blend': {'legs': {'oswin': 0.7, 'kai': 0.5}}}, {'sample': 'oswin'},
                    {'blend': {'tail': {'kai': 0.2}}}, {'blend': {'legs': {'seraphine': 0.2}}}, {'colour': 'red'}):
            with self.subTest(bad=bad):
                with self.assertRaises(ValueError):
                    R.motion_spec(c, bad)

    def test_neutral_of(self):
        m = R.motion_spec(CHARS['astel'])
        off = R.neutral_of(m)
        self.assertEqual(off['knobs'], R.NEUTRAL)
        self.assertEqual(off['samples'], m['samples'])
        alone = R.neutral_of(m, keep_blend=False)
        self.assertEqual(alone['samples'], ['seraphine'])

    def test_registered_stride(self):
        reg = R.registered(SID)
        self.assertAlmostEqual(reg['step_px'], 144.51)
        self.assertAlmostEqual(reg['run_stride_game'], 23.9, places=1)

    def test_carry_sha_ignores_the_retarget_block(self):
        e = dict(CHARS['astel'])
        e2 = {k: v for k, v in e.items() if k != 'retarget'}
        self.assertEqual(request.carry_sha(e), request.carry_sha(e2))


class Solver(unittest.TestCase):
    """the pose solver alone (no render): lean calibration, planted toes, the stride kept"""

    @classmethod
    def setUpClass(cls):
        c = dict(CHARS['astel'])
        c.setdefault('chest_open', 30.0)
        cls.carry = c
        cls.P, _, _ = R.fitted(c)
        cls.step = R.registered(SID)['step_px']

    def solve(self, knobs=None):
        m = R.motion_spec(self.carry)
        m['knobs'].update(knobs or {})
        return R.solve(self.P, self.carry, m, self.step)

    def test_lean_is_calibrated(self):
        _, _, a = self.solve()
        _, _, b = self.solve({'lean_add': -7.5})
        self.assertAlmostEqual(a['lean_got'], a['lean_target'], delta=0.2)
        self.assertAlmostEqual(b['lean_got'] - a['lean_got'], 3.0, delta=0.3)      # -10.5 -> -7.5

    def test_contacts_and_stride(self):
        poses, metas, info = self.solve()
        self.assertEqual(len(poses), 16)
        self.assertEqual(info['contact_seq'], 'NNNNNNN.FFFFFFF.')
        self.assertAlmostEqual(info['step_src'], self.step)
        self.assertTrue(all(m['reached'] for m in metas))
        _, _, wide = self.solve({'stride': 1.2})
        self.assertAlmostEqual(wide['step_src'], self.step * 1.2)

    def test_knobs_move_the_body(self):
        p0, _, _ = self.solve()
        p1, _, _ = self.solve({'hip_add': 5.0, 'bob': 0.0})
        h0 = np.array([p['hip_h'] for p in p0])
        h1 = np.array([p['hip_h'] for p in p1])
        self.assertAlmostEqual(h1.mean() - h0.mean(), 5.0, delta=1.5)
        self.assertLess(np.ptp(h1), np.ptp(h0))

    def test_smoothing(self):
        metas = [{'stance': ['N'] if i < 7 else (['F'] if 8 <= i < 15 else [])} for i in range(16)]
        cut = R.smooth_cut({(8, 'N'): -0.6}, metas, 16)
        self.assertAlmostEqual(cut[(9, 'N')], -0.2)
        self.assertAlmostEqual(cut[(10, 'N')], 0.2)
        nud = R.smooth_nudge({(10, 'N'): 8.0}, metas, 16)
        self.assertEqual((nud[(9, 'N')], nud[(11, 'N')]), (4.0, 4.0))


class Distinct(unittest.TestCase):
    def test_measures(self):
        a = np.zeros((10, 10), bool)
        a[2:6, 2:6] = True
        b = np.zeros((10, 10), bool)
        b[6:9, 6:9] = True
        self.assertEqual(distinct.symdiff_pct(a, a), 0.0)
        self.assertEqual(distinct.symdiff_pct(a, b), 100.0)
        per, mean, mx = distinct.silhouette([a, a], [a, b])
        self.assertEqual((per, mean, mx), ([0.0, 100.0], 50.0, 100.0))
        fa = [{'hip': [0, 0], 'head': [0, -100]}]
        fb = [{'hip': [5, 5], 'head': [5, -89]}]
        jd = distinct.joint_distance(fa, fb, 0.2)
        self.assertEqual((jd['mean_src'], jd['mean_game']), (6.0, 1.2))
        with self.assertRaises(ValueError):
            distinct.silhouette([a], [a, a])

    def test_verdicts(self):
        res = {'silhouette_pct': 12.5, 'silhouette_pct_max': 20.0, 'joints': {'mean_game': 0.9}}
        self.assertEqual(distinct.verdict('personality', res, {'pct': 10})[0], 'OK')
        self.assertEqual(distinct.verdict('class', res, {'pct': 12, 'joint': 1.0})[0], 'FAIL')
        self.assertEqual(distinct.verdict('class', res, {'pct': 12, 'joint': 0.8})[0], 'OK')


class CopyCheck(unittest.TestCase):
    @staticmethod
    def cell(x0, w=80):
        a = np.zeros((1024, 384, 3), np.uint8)
        a[:] = (255, 0, 255)
        a[500:870, x0:x0 + w] = (40, 80, 120)
        return a

    def test_copy_and_original(self):
        painted = [self.cell(150 + k) for k in range(16)]
        lv, msg, d = refpanel.copy_check(painted, painted, list(range(1, 17)))
        self.assertEqual((lv, d['max']), ('WARN', 1.0))
        own = [self.cell(40, 40) for _ in range(16)]
        lv, msg, d = refpanel.copy_check(own, painted, list(range(1, 17)))
        self.assertEqual(lv, 'OK')
        self.assertLess(d['max'], 0.8)

    def test_reference_panels(self):
        tmp = tempfile.mkdtemp()
        try:
            guides = [Image.fromarray(self.cell(100)) for _ in range(16)]
            p1, p2 = os.path.join(tmp, '1.png'), os.path.join(tmp, '2.png')
            refpanel.reference_panels(guides, [self.cell(150)] * 16, [1] * 16, [f'G{i + 1}' for i in range(16)], 'seraphine', p1, p2)
            for p in (p1, p2):
                im = Image.open(p)
                self.assertEqual(im.size, (4 * 2 * 384, 2 * (refpanel.Y1 - refpanel.Y0 + 64)))
        finally:
            shutil.rmtree(tmp)

    def test_check_delivery_copy_option(self):
        import check_delivery as cd
        paths = [os.path.join(REPO, p) for p in S.info('seraphine')['painted']]
        if not all(os.path.isfile(p) for p in paths):
            self.skipTest('video16 strips not in this checkout')
        a = argparse.Namespace(png=paths[0], gait_pair=paths[1], pose=None, sample_strips=paths)
        errors, warns, info = [], [], []
        cd.copy_checks(a, errors, warns, info)
        self.assertEqual(errors, [])
        self.assertTrue(any(w.startswith('copy:') and 'TOO CLOSE' in w for w in warns))


class CheckDelivery16(unittest.TestCase):
    def test_layout_1x8(self):
        import check_delivery as cd
        tmp = tempfile.mkdtemp()
        try:
            im = Image.new('RGB', (3072, 1024), (255, 0, 255))
            a = np.asarray(im).copy()
            for k in range(8):
                a[600:871, k * 384 + 150:k * 384 + 230] = (40, 80, 120)
            p = os.path.join(tmp, 'sheet_hero_astel_run_a.png')
            Image.fromarray(a).save(p)
            errors, warns, info = cd.check_png(p, '1x8', None, 96, 0.1654)
            self.assertEqual(errors, [])
            self.assertTrue(any('pose 8:' in m for m in info))
            errors, _, _ = cd.check_png(p, '1x4', None, 96, 0.1654)
            self.assertTrue(any('expected 1536x1024' in m for m in errors))
        finally:
            shutil.rmtree(tmp)

    def test_gait_body_takes_16_frames(self):
        import gait_body
        tmp = tempfile.mkdtemp()
        try:
            strips = []
            for h in 'ab':
                p = os.path.join(tmp, f'{h}.png')
                Image.new('RGB', (3072, 1024), (255, 0, 255)).save(p)
                strips.append(p)
            orig = gait_body.idle_head
            gait_body.idle_head = lambda sid: (_ for _ in ()).throw(OSError('no idle'))
            try:
                res = gait_body.check_set(SID, strips)
            finally:
                gait_body.idle_head = orig
            self.assertEqual(res[0][0], 'WARN')            # past the frame-count gate, stopped at the idle
            Image.new('RGB', (1536, 1024), (255, 0, 255)).save(strips[1])
            self.assertIn('slots in the strips', gait_body.check_set(SID, strips)[0][1])
        finally:
            shutil.rmtree(tmp)


class Checks16(unittest.TestCase):
    def test_planted_runs(self):
        recs = [{'feet_down': ['near'] if i < 7 else (['far'] if 8 <= i < 15 else [])} for i in range(16)]
        self.assertEqual(checks.planted_runs(recs, 'N'), [list(range(7))])
        self.assertEqual(checks.planted_runs(recs, 'F'), [list(range(8, 15))])
        recs[15]['feet_down'] = ['near']
        self.assertEqual(checks.planted_runs(recs, 'N'), [[15] + list(range(7))])

    def test_eight_cell_paths_unchanged(self):
        spec, g, res = build_run('ironwall')
        self.assertEqual([m for lv, m in res if lv == checks.FAIL], [])
        self.assertTrue(any(m.startswith('planted near toe x [') for _, m in res))
        self.assertTrue(any('mirror halves: knee flex near(f) vs far(f+4)' in m for _, m in res))
        pj = build.gait_pose_json(spec, g['P'], g['cam'], {}, g['recs'], {'sheet': 'x', 'source': 'y', 'proportions': {},
                                                                              'factors': {}}, 0.1654)
        self.assertEqual(pj['frames_per_cycle'], 8)
        self.assertIn('planted_toes', pj)


def build_run(key):
    from motions import gait_spec, leg_factor
    from render import Camera
    from rig import CANON
    carry = dict(CHARS[key])
    carry.setdefault('chest_open', 30.0)
    cam = Camera(yaw=15.0)
    spec = gait_spec(carry['gait'], 0.1654, leg_factor(CANON))
    g = build.render_gait(CANON, carry, spec, cam, 0.1654)
    g['P'], g['cam'] = CANON, cam
    return spec, g, checks.gait_checks(spec, g['recs'], g['bodies'], g['plain'], cam, carry)


class Request16(unittest.TestCase):
    """one full Astel request folder (retarget + checks + distinctness + files), then its verification"""

    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.mkdtemp()
        cls.out = os.path.join(cls.tmp, 'retarget16')
        cls.geo = request.build_request16(SID, cls.out)
        with open(os.path.join(cls.out, 'pose.json'), encoding='utf-8') as f:
            cls.pose = json.load(f)

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(cls.tmp)

    def test_files(self):
        for n in request.names16('robe'):
            self.assertTrue(os.path.isfile(os.path.join(self.out, n)), n)
        for h in 'ab':
            self.assertEqual(Image.open(os.path.join(self.out, f'guide_robe_{h}.png')).size, (3072, 1024))

    def test_pose_json(self):
        p = self.pose
        self.assertEqual((p['frames_per_cycle'], len(p['frames']), len(p['contact_table'])), (16, 16, 16))
        self.assertIn('tools/mannequin3d', p['source'])
        self.assertEqual(p['mannequin3d']['cells'], 16)
        self.assertEqual(p['contact_seq'], 'NNNNNNN.FFFFFFF.')
        self.assertAlmostEqual(p['run_stride_game_px'], 23.9, places=1)
        self.assertEqual(len(p['retarget']['cell_to_sample']), 16)
        self.assertFalse([c for c in p['mannequin3d']['checks'] if c.startswith('[FAIL]')])
        self.assertEqual(p['frames'][8]['stance'], 'far')        # 16-cell lead foot, not the strip rule

    def test_planted_toe_moves_step_over_8(self):
        per = self.pose['step_px'] / 8
        for leg in ('N', 'F'):
            xs = [r['planted_toe_x_px'][leg] for r in self.pose['contact_table'] if r['planted_toe_x_px'][leg] is not None]
            self.assertGreaterEqual(len(xs), 6)
            for a, b in zip(xs, xs[1:]):
                self.assertAlmostEqual(a - b, per, delta=0.1)

    def test_distinctness_and_robe(self):
        d = self.pose['retarget']['distinct']
        self.assertGreaterEqual(d['personality']['silhouette_pct'], distinct.MIN_PERSONALITY_PCT)
        self.assertGreaterEqual(d['sample']['silhouette_pct'], distinct.MIN_SAMPLE_PCT)
        self.assertIn('class:felix', d)
        self.assertTrue(any(c.startswith('[OK] robe rule') for c in self.pose['mannequin3d']['checks']))

    def test_verify_and_tamper(self):
        self.assertEqual(request.verify16(self.out, SID), [])
        tmp = tempfile.mkdtemp()
        try:
            dst = os.path.join(tmp, 'retarget16')
            shutil.copytree(self.out, dst)
            im = Image.open(os.path.join(dst, 'guide_robe_a.png')).convert('RGB')
            im.putpixel((5, 5), (0, 0, 0))
            im.save(os.path.join(dst, 'guide_robe_a.png'))
            self.assertTrue(any('changed since the build' in e for e in request.verify16(dst, SID)))
            carry = json.load(open(CARRY_JSON, encoding='utf-8'))
            carry['chars']['astel']['retarget']['knobs']['bob'] = 0.9
            cp = os.path.join(tmp, 'carry.json')
            with open(cp, 'w', encoding='utf-8') as f:
                json.dump(carry, f)
            self.assertTrue(any('retarget block included' in e for e in request.verify16(self.out, SID, cp)))
        finally:
            shutil.rmtree(tmp)

    def test_refusals(self):
        import run_request_guides as rg
        carry = json.load(open(CARRY_JSON, encoding='utf-8'))
        c2 = copy.deepcopy(carry)
        c2['chars']['astel']['retarget']['knobs']['stride'] = 1.2
        tmp = tempfile.mkdtemp()
        try:
            cp = os.path.join(tmp, 'carry.json')
            with open(cp, 'w', encoding='utf-8') as f:
                json.dump(c2, f)
            with self.assertRaises(rg.Fail):
                request.build_request16(SID, os.path.join(tmp, 'x'), carry_path=cp)
            with self.assertRaises(rg.Fail):          # files there, no force
                request.build_request16(SID, self.out)
        finally:
            shutil.rmtree(tmp)

    def test_add_gait_sees_the_subfolder(self):
        import add_gait
        tmp = tempfile.mkdtemp()
        try:
            d = os.path.join(tmp, 'art', 'requests', 'gait', 'robe__hero_astel', 'retarget16')
            os.makedirs(d)
            for n in ('pose.json', 'guide_robe_a.png'):
                shutil.copy(os.path.join(self.out, n), d)
            orig = add_gait.ROOT
            add_gait.ROOT = tmp
            try:
                masks = add_gait.m3d_masks()
            finally:
                add_gait.ROOT = orig
            self.assertEqual(len(masks), 8)
        finally:
            shutil.rmtree(tmp)


if __name__ == '__main__':
    unittest.main()
