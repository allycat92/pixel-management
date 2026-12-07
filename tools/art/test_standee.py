"""Fixture run of the static full-body standee path (plan docs/plans/2026-12-05_code_graphics_to_assets.md §3.1, G70 / G72):
a synthetic one-pose 1024x1024 figure on #FF00FF goes through tools/art/sheets.py --dry-run as sheet/npc/barkeep and as
sheet/merc/warrior_s_1 (A14 key colours) with the settings of art/requests/standee.json. Nothing is registered: the manifest
must not change. The figure is a block test pattern drawn here, not game art.

  python3 -m pytest tools/art/test_standee.py -q          (about 1-2 min: sheets.py runs its mannequin check on each fixture)
"""
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
import unittest

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
SHEETS = os.path.join(HERE, 'sheets.py')
REGISTER = os.path.join(HERE, 'register_sheet.py')
MANIFEST = os.path.join(REPO, 'assets', 'art', 'manifest.json')
KEYS = {'hair': ['#400040', '#800080', '#c000c0', '#ff40ff'], 'skin': ['#404000', '#808000', '#c0c000', '#ffff40'],
        'outfit': ['#004040', '#008080', '#00c0c0', '#40ffff'], 'accent': ['#402000', '#804000', '#c06000']}
FEET = 870


def rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def fixture(path, keyed):
    """A 4-head block figure facing right, soles on y=870, head 110 px. keyed: paint hair / skin / cloth / trim with the A14 keys
    on the merc templates' flat #00FF00 (standee.json bg: the magenta hair keys are too close to #FF00FF), else on #FF00FF."""
    a = np.zeros((1024, 1024, 3), np.uint8)
    a[:] = (0, 255, 0) if keyed else (255, 0, 255)
    hair = [rgb(h) for h in KEYS['hair']] if keyed else [(0x5a, 0x37, 0x20)] * 4
    skin = [rgb(h) for h in KEYS['skin']] if keyed else [(0xe0, 0xac, 0x7e)] * 4
    cloth = [rgb(h) for h in KEYS['outfit']] if keyed else [(0x6b, 0x4a, 0x30)] * 4
    trim = [rgb(h) for h in KEYS['accent']] if keyed else [(0x8a, 0x6a, 0x3a)] * 3
    cx = 512
    a[FEET - 170:FEET, cx - 60:cx - 12] = (0x3a, 0x3a, 0x44)          # legs (ordinary colours)
    a[FEET - 170:FEET, cx + 12:cx + 60] = (0x34, 0x34, 0x3e)
    a[FEET - 24:FEET + 1, cx - 66:cx - 8] = (0x2a, 0x22, 0x1e)        # boots (lowest row y=870)
    a[FEET - 24:FEET + 1, cx + 8:cx + 70] = (0x2a, 0x22, 0x1e)
    for i, c in enumerate(cloth):                                      # tunic in four bands (dark -> light from left)
        a[FEET - 300:FEET - 160, cx - 75 + i * 37:cx - 75 + (i + 1) * 37 + 1] = c
    for i, c in enumerate(trim):                                       # belt
        a[FEET - 215:FEET - 195, cx - 75 + i * 50:cx - 75 + (i + 1) * 50 + 1] = c
    a[FEET - 290:FEET - 190, cx - 110:cx - 78] = skin[1]               # arms
    a[FEET - 290:FEET - 190, cx + 78:cx + 110] = skin[2]
    for i, c in enumerate(skin):                                       # head 110 px
        a[FEET - 410:FEET - 300, cx - 50 + i * 25:cx - 50 + (i + 1) * 25 + 1] = c
    a[FEET - 360:FEET - 348, cx + 20:cx + 32] = (0x20, 0x18, 0x28)    # eye
    for i, c in enumerate(hair):                                       # hair cap
        a[FEET - 430:FEET - 380, cx - 56 + i * 28:cx - 56 + (i + 1) * 28 + 1] = c
    Image.fromarray(a).save(path)


def run(*args):
    r = subprocess.run([sys.executable, *args], capture_output=True, text=True, cwd=REPO)
    return r.returncode, r.stdout + r.stderr


def md5(path):
    with open(path, 'rb') as f:
        return hashlib.md5(f.read()).hexdigest()


class StandeeFixture(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.mkdtemp(prefix='standee-test-')
        cls.before = md5(MANIFEST)

    def convert(self, stem, sid, keyed):
        src = os.path.join(self.tmp, stem + '.png')
        fixture(src, keyed)
        work = os.path.join(self.tmp, 'work_' + stem)
        code, chk = run(os.path.join(HERE, 'check_delivery.py'), src)
        self.assertIn('(1x1 from standee.json, cell 96)', chk)
        self.assertIn('RESULT: PASS', chk, chk)
        code, out = run(SHEETS, src, '--dry-run', '--verbose', '--work', work)
        self.assertEqual(code, 0, out)
        return out, os.path.join(work, re.sub(r'\s+', '-', sid.replace('/', '_')))

    def check_common(self, out, wdir, sid, file_stem):
        self.assertIn(f'→ {sid}', out)
        self.assertIn('배치: 요청서의 1x1', out)
        sheet = np.asarray(Image.open(os.path.join(wdir, os.path.basename(wdir) + '.png')).convert('RGBA'))
        self.assertEqual(sheet.shape[:2], (96, 384), 'one row of 4 breathing idle cells, 96 px')
        entry = json.loads(out[out.index('{'):out.rindex('}') + 1])[sid]
        self.assertEqual(entry['sheet']['cell'], [96, 96])
        self.assertEqual(entry['sheet']['anchor'], [48, 92])
        self.assertEqual(sorted(entry['sheet']['anims']), ['idle'])
        ys = np.nonzero(sheet[:, :96, 3].any(1))[0]
        self.assertEqual(int(ys.max()), 91, 'lowest pixel on the row above the anchor (feet 48,92)')
        small = np.asarray(Image.open(os.path.join(wdir, os.path.basename(wdir) + '_small.png')).convert('RGBA'))
        self.assertEqual(small.shape[:2], (40, 160), 'small strip: 4 cells of 40 px (0.4x of 96)')
        self.assertEqual(entry['small']['cell'], [40, 40])
        self.assertEqual(entry['small']['anchor'], [20, 38])
        self.assertEqual(entry['small']['frames'], 4)
        sy = np.nonzero(small[:, :40, 3] == 255)[0]
        self.assertTrue(20 <= sy.max() - sy.min() + 1 <= 32, f'small body {sy.max() - sy.min() + 1} px, expected about 26')
        return sheet, small, entry

    def test_npc(self):
        out, wdir = self.convert('sheet_npc_barkeep', 'sheet/npc/barkeep', keyed=False)
        _, _, entry = self.check_common(out, wdir, 'sheet/npc/barkeep', 'sheet_npc_barkeep')
        self.assertNotIn('tint', entry['sheet'])
        self.assertEqual(entry['file'], 'assets/art/sheets/sheet_npc_barkeep.png')

    def test_merc(self):
        out, wdir = self.convert('sheet_merc_warrior_s_1', 'sheet/merc/warrior_s_1', keyed=True)
        sheet, small, entry = self.check_common(out, wdir, 'sheet/merc/warrior_s_1', 'sheet_merc_warrior_s_1')
        self.assertEqual(entry['sheet']['tint'], {r: sorted(v) for r, v in KEYS.items()})
        for role in ('hair', 'skin', 'outfit'):
            want = {rgb(h) for h in KEYS[role]}
            got = {tuple(int(v) for v in p[:3]) for p in sheet[:, :96].reshape(-1, 4) if p[3]}
            self.assertTrue(want & got, f'{role} key colours survive the 96 px cell')
            got_s = {tuple(int(v) for v in p[:3]) for p in small[:, :40].reshape(-1, 4) if p[3] == 255}
            self.assertTrue(want & got_s, f'{role} key colours survive the small strip')

    def test_g74_hero(self):
        # G74 대장·영웅 정지 전신: art-inbox 이름 <...>-standee.png → 게임 id sheet/hero/belok, 게임 파일은 네 자세 시트와 같은 이름, 바꿔 칠하지 않음
        out, wdir = self.convert('sheet_hero_belok-standee', 'sheet/hero/belok', keyed=False)
        _, _, entry = self.check_common(out, wdir, 'sheet/hero/belok', 'sheet_hero_belok')
        self.assertNotIn('tint', entry['sheet'])
        self.assertEqual(entry['file'], 'assets/art/sheets/sheet_hero_belok.png')

    def test_g74_requests_do_not_shadow_phase3(self):
        # check_delivery·receive 는 phase3.json 을 먼저 읽는다: G74 의 art-inbox 이름이 phase3 의 네 자세 요청(G66)과 겹치면 안 된다
        with open(os.path.join(REPO, 'art', 'requests', 'standee.json'), encoding='utf-8') as f:
            g74 = [it for it in json.load(f)['items'] if it['group'].startswith('G74')]
        with open(os.path.join(REPO, 'art', 'requests', 'phase3.json'), encoding='utf-8') as f:
            p3 = {it['id']: it for it in json.load(f)['items']}
        with open(MANIFEST, encoding='utf-8') as f:
            man = json.load(f)
        self.assertTrue(g74)
        for it in g74:
            self.assertNotIn(it['file'], {x['file'] for x in p3.values()}, it['id'])
            self.assertEqual(it['game_file'], p3[it['id']]['file'], it['id'])
            self.assertNotIn('attack', ((man.get(it['id']) or {}).get('sheet') or {}).get('anims') or {}, it['id'])
            self.assertEqual((it['layout'], it['cell'], it['scale']), ('1x1', 96, 0.1654), it['id'])

    def test_bad_ids(self):
        for bad in ('sheet/merc/knight_s_1', 'sheet/merc/warrior_x_1', 'sheet/merc/warrior_s_3', 'sheet/npc/Barkeep', 'sheet/elf/x'):
            code, out = run(REGISTER, '--id', bad, '--png', 'x.png', '--json', 'x.json', '--dry-run')
            self.assertNotEqual(code, 0, bad)
            self.assertIn('register_sheet:', out)

    @classmethod
    def tearDownClass(cls):
        assert md5(MANIFEST) == cls.before, 'the dry runs changed assets/art/manifest.json'


if __name__ == '__main__':
    unittest.main()
