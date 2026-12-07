"""Regression tests of tools/art/receive.py found on the G65 / A16 delivery (2026-12-05) and of the boss-sheet requests.

  python3 -m pytest tools/art/test_receive.py -q        (or: python3 tools/art/test_receive.py; a few seconds, no network)

- NOTES spot colours are attributed per file: a section about several files (A16: three sheets, two `SPOT:` lines) used to
  apply every colour to every file of the section.
- git paths with Korean names (sheet_monster_<이름>.png) are not quoted: they were reported as OUTSIDE art/inbox/.
- the 20 G65 / A16 boss sheets are in art/requests/phase3.json under their Korean inbox name with the registered ASCII
  game_file, cell 112, scale .1654, layout and spots, so a redelivery needs no hand flags.
"""
import json
import os
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
import receive  # noqa: E402

A16 = """# NOTES

## A16 - battle sheet samples

| 시트 | CHECK |
|---|---|
| `sheet_hero_torbi.png` | RESULT: PASS |
| `sheet_monster_잿빛 늑대왕.png` | RESULT: PASS |
| `sheet_monster_망자왕 할바르.png` | RESULT: PASS |

REFERENCES LOADED: ok.
SPOT: #d6455d (늑대왕 붉은 눈): 가장 가까운 다른 색과 거리 105.6. SPOT: #7ef0ff (할바르 눈): 73.8.
PROPOSALS: `review/a16_compare.png`, 세 `preview_x4.png` 육안 검토.

## G68 — 재앙 수장 초상 2장 다시 그리기

- `boss_blight.png`: 시든 가지 관. SPOT: #b5d43a (두 눈).
- `boss_scourge_star.png`: 별 파편 가면. SPOT: #c8c8ff (두 눈).

## G99 — two sheets, one colour that names nobody

| `sheet_monster_고블린 왕.png` | PASS |
| `sheet_monster_거미 여왕.png` | PASS |

SPOT: #123456 (눈).

## G98 — one sheet

- `sheet_monster_wolf.png` 손질.
- 점 색: #f2c94c, #b8862a
"""


class NotesSpots(unittest.TestCase):
    def spots(self, stem, item=None):
        return receive.spots_from_notes(A16, stem, item or {})

    def test_multi_file_section_by_name(self):
        self.assertEqual(self.spots('sheet_monster_잿빛 늑대왕'), (['#d6455d'], []))
        self.assertEqual(self.spots('sheet_monster_망자왕 할바르'), (['#7ef0ff'], []))
        # 토르비 has no spot in that section: neither colour may reach her (both used to)
        self.assertEqual(self.spots('sheet_hero_torbi'), ([], []))

    def test_per_file_lines(self):
        self.assertEqual(self.spots('boss_blight'), (['#b5d43a'], []))
        self.assertEqual(self.spots('boss_scourge_star'), (['#c8c8ff'], []))

    def test_unattributed_colour_is_not_applied(self):
        self.assertEqual(self.spots('sheet_monster_고블린 왕'), ([], ['#123456']))
        self.assertEqual(self.spots('sheet_monster_거미 여왕'), ([], ['#123456']))

    def test_single_file_section_takes_all(self):
        self.assertEqual(self.spots('sheet_monster_wolf'), (['#f2c94c', '#b8862a'], []))

    def test_request_spots_are_not_repeated(self):
        self.assertEqual(self.spots('sheet_monster_잿빛 늑대왕', {'id': 'sheet/monster/잿빛 늑대왕', 'spots': ['#D6455D']}), ([], []))

    def test_request_name_words_count(self):
        # an ASCII file named in Korean by the artist: the request's name gives the words
        text = '## X\n\n`sheet_monster_wolf.png` `sheet_monster_goblin.png`\nSPOT: #abcdef (들늑대 눈)\n'
        self.assertEqual(receive.spots_from_notes(text, 'sheet_monster_wolf', {'name': '몬스터 — 들늑대'}), (['#abcdef'], []))
        self.assertEqual(receive.spots_from_notes(text, 'sheet_monster_goblin', {'name': '몬스터 — 고블린'}), ([], []))

    def test_shared_name_words_do_not_leak(self):
        # 「여왕」 names three bosses and 「거인」 is inside 거인왕: the colour goes only to the file the words single out
        text = ('## X\n\n`sheet_monster_거미 여왕.png` `sheet_monster_폭풍 하피 여왕.png` `sheet_monster_서리 거인 왕.png`'
                ' `sheet_monster_거인왕 고르무드.png`\nSPOT: #aabbcc (거미 여왕 눈)\nSPOT: #ddeeff (거인왕 고르무드 눈)\n'
                'SPOT: #010203 (여왕 눈)\n')
        f = lambda stem: receive.spots_from_notes(text, stem, {})  # noqa: E731
        self.assertEqual(f('sheet_monster_거미 여왕'), (['#aabbcc'], ['#010203']))
        self.assertEqual(f('sheet_monster_폭풍 하피 여왕'), ([], ['#010203']))
        self.assertEqual(f('sheet_monster_거인왕 고르무드'), (['#ddeeff'], ['#010203']))
        self.assertEqual(f('sheet_monster_서리 거인 왕'), ([], ['#010203']))

    def test_file_subsection_spot_stays_with_its_file(self):
        # G74: 「### 이름 — <file>.png」 subsections; the SPOT line under Leopold must not reach Belok
        text = ('## G74 — REVIEW (견본)\n\n### 레오폴트 — sheet_captain_purifier-standee.png\nCHECK: RESULT: PASS\n'
                'SPOT: #ffe14a (palm flame)\n\n### 벨로크 — sheet_hero_belok-standee.png\nCHECK: RESULT: PASS\n')
        f = lambda stem: receive.spots_from_notes(text, stem, {})  # noqa: E731
        self.assertEqual(f('sheet_captain_purifier-standee'), (['#ffe14a'], []))
        self.assertEqual(f('sheet_hero_belok-standee'), ([], []))


class KoreanPaths(unittest.TestCase):
    def test_git_paths_are_not_quoted(self):
        tmp = tempfile.mkdtemp(prefix='receive-test-')
        run = lambda *a: subprocess.run(['git', '-C', tmp, *a], check=True, capture_output=True)  # noqa: E731
        run('init', '-q')
        os.makedirs(os.path.join(tmp, 'art', 'inbox'))
        name = 'art/inbox/sheet_monster_늪의 마녀.png'
        with open(os.path.join(tmp, name), 'wb') as f:
            f.write(b'x')
        run('add', '-A')
        run('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', 'x')
        old = receive.ROOT
        try:
            receive.ROOT = tmp
            touched = [p for p in (receive.git('show', '--name-only', '--format=', 'HEAD') or '').split('\n') if p]
            listed = (receive.git('ls-tree', '-r', '--name-only', 'HEAD', '--', 'art/inbox') or '').split('\n')
        finally:
            receive.ROOT = old
        self.assertEqual(touched, [name])
        self.assertTrue(all(p.startswith('art/inbox/') for p in touched))
        self.assertEqual(listed, [name])


class BossRequests(unittest.TestCase):
    BOSSES = 20

    def test_boss_sheets_match_the_manifest(self):
        items = json.load(open(os.path.join(REPO, 'art', 'requests', 'phase3.json'), encoding='utf-8'))['items']
        man = json.load(open(os.path.join(REPO, 'assets', 'art', 'manifest.json'), encoding='utf-8'))
        boss = [it for it in items if it.get('game_file')]
        self.assertEqual(len(boss), self.BOSSES)
        for it in boss:
            self.assertEqual(it['file'], 'sheet_monster_' + it['id'].split('/', 2)[2] + '.png')
            self.assertEqual(man[it['id']]['file'], 'assets/art/sheets/' + it['game_file'])
            self.assertEqual((it['cell'], it['scale']), (112, 0.1654))
            self.assertIn(it['layout'], ('1x4', '2x2'))
        by = {it['id']: it for it in boss}
        self.assertEqual(by['sheet/monster/늪의 마녀'].get('grid'), '4x1')
        self.assertEqual(by['sheet/monster/잿빛 늑대왕']['spots'], ['#d6455d'])
        self.assertEqual(by['sheet/monster/망자왕 할바르']['spots'], ['#7ef0ff'])
        self.assertEqual(by['sheet/monster/무덤지기 기사']['spots'], ['#7ed3c8'])
        self.assertEqual(by['sheet/monster/운하 대점액']['spots'], ['#f2c94c'])
        # receive.py / check_delivery.py find the request by the Korean inbox name
        _, it = receive.sheet_args('sheet_monster_늪의 마녀')
        self.assertEqual(it.get('id'), 'sheet/monster/늪의 마녀')



class StandeeDoesNotReplaceBattleSheet(unittest.TestCase):
    def test_g73_standees_of_registered_bosses_are_stopped(self):
        # G73 정지 전신(1x1)은 G65·A16 보스 시트와 id·게임 파일이 같다: 등록하면 네 자세 시트를 덮는다
        with open(os.path.join(REPO, 'art', 'requests', 'standee.json'), encoding='utf-8') as f:
            items = json.load(f)['items']
        with open(os.path.join(REPO, 'assets', 'art', 'manifest.json'), encoding='utf-8') as f:
            man = json.load(f)
        bosses = [i for i in items if i['id'].startswith('sheet/monster/')]
        self.assertTrue(bosses)
        for it in bosses:
            battle = 'attack' in (((man.get(it['id']) or {}).get('sheet') or {}).get('anims') or {})
            self.assertEqual(bool(it.get('superseded_by')), battle, it['id'])


if __name__ == '__main__':
    unittest.main()
