#!/usr/bin/env python3
"""Write LORE.md and world_v2.md from world_v2.json + hand-written prose.  usage: python3 docs_build.py OUTDIR"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from overrides import apply_text_fixes   # review fixes: same text corrections as world_v2.json
from collections import Counter

OUT = sys.argv[1]
w = json.load(open(os.path.join(OUT, 'world_v2.json')))
PV = {p['id']: p for p in w['provinces']}
FA = {**w['factions'], **w['calamities'], **w['scourges'], **w['cults'], 'light': w['lightHost']}
LM = w['landmarks']
SE = {s['key']: s for s in w['seals']}
AN = {a['key']: a for a in w['angels']['wings']}
RG = w['regions']
N = w['stats']['provinces']; HALF = w['stats']['conquestAt']
WHO = {'kai': '카이', 'seraphine': '세라핀', 'lyra': '리라', 'grom': '그롬', 'astel': '아스텔', 'marisol': '마리솔', 'oswin': '오스윈',
       'windhunter': '나린', 'shadowlord': '모로', 'spellblade': '카시안', 'saintknight': '엘리노어', 'warlord': '가르마크', 'khan': '테무르',
       'dragonslayer': '지크린데', 'demonhunter': '모르데카이', 'bard': '리코', 'beastmaster': '오르가', 'runesmith': '브로크', 'pilgrim': '아멜리',
       'hexer': '벨라도나', 'liberator': '카토', 'admiral': '마렌', 'elfwarden': '세레니엘', 'siegemaster': '오토', 'inquisitorlord': '발타자르',
       'pirateking': '크림슨', 'frostjarl': '비요른', 'archmagus': '에우리아', 'lightbearer': '루치아', 'shadowqueen': '니클라', 'titan': '우르그'}
def fn(k): return FA[k]['name'] if k in FA else ('지역 주민' if k == 'locals' else k)
def pn(k): return PV[k]['name']
def eul(word): return '을' if (0xAC00 <= ord(word[-1]) <= 0xD7A3 and (ord(word[-1]) - 0xAC00) % 28) else '를'
def unlock(u):
    if u == 'always': return '처음부터'
    a = u.split(':')
    if a[0] == 'story': return f'{WHO.get(a[1], a[1])} 이야기 {int(a[2]) + 1}장'
    if a[0] == 'landmark': return f'{pn(a[1])} 방문'
    return u
def joink(xs): return ', '.join(fn(x) for x in xs)

# ════════════════════════════════ LORE.md ════════════════════════════════
L = []; o = L.append
o('# 에르덴 연대기 — 세계 설정 (최종안)\n')
o('> 주인 보기용 설정집이자 앞으로 만들 「역사 탭」(답 51)의 원고. 「공식 기록」은 처음부터 보이는 글, 「숨은 진실」은 이야기 장이나 랜드마크 방문으로 하나씩 열리는 글이다. 숫자와 규칙은 `world_v2.md`, 데이터는 `world_v2.json`.\n')
o('## 한 줄로\n')
o('천 년 전, 일곱 천사 「일곱 날개」가 죽일 수 없는 일곱 공포를 봉인하고 하늘의 문 너머로 떠났다. 봉인은 그것을 지키기로 맹세한 백성의 **땅과 맹세에 뿌리를 내렸다.** 그래서 지키는 세력이 무너지면 봉인도 무너진다. 에르덴의 세력 다툼은 곧 봉인의 안전이고, 「어느 세력이 무너지게 둘 것인가」는 「어느 재앙을 맞을 것인가」와 같은 물음이다.\n')
o(f"- 대륙: **에르덴**. 달력: {w['meta']['calendar']} 지금: **{w['meta']['currentYear']}**.")
o('- 「봉인은 지키는 자의 땅과 맹세에 뿌리를 둔다.」 — 날개들의 마지막 말. 재앙이 시계가 아니라 세력의 몰락에서만 깨어나는 세계 안의 이유다 (답 18).\n')

o('## 1. 연표\n')
o('| 시대 | 때 | 한 줄 |\n|---|---|---|')
ONE = {'song': '세계수·엘프·거인·용이 깨어나다', 'rift': '비취 평원이 갈라져 마계의 문이 열리고 일곱 공포가 깨어나다',
       'wings': '일곱 천사가 내려와 빛의 전쟁을 이끌다', 'sealing': '날개를 꺾어 봉인을 만들고 하늘의 문을 닫고 떠나다',
       'gatekeepers': '거인이 사라지며 산의 문 맹세를 부족에게 넘기다', 'pillars': '왕관과 성광, 두 기둥. AR 412 수도원이 늪에 잠기다',
       'charters': '겨울 헌장(455)과 금화 헌장(612)', 'tower': '마탑이 서고, 별의 서고(951)를 짓고, 불타다(993)',
       'omens': '헌장 무효, 동진 협약, 전쟁. 길드가 깃발을 올리다'}
for e in w['eras']: o(f"| {e['name']} | {e['years']} | {ONE[e['key']]} |")
o('')

o('## 2. 아홉 시대\n')
for i, e in enumerate(w['eras'], 1):
    o(f"### {i}. {e['name']} ({e['years']})\n")
    o('**공식 기록.** ' + e['public'] + '\n')
    for t in e['truths']:
        o(f"- **숨은 진실** ({unlock(t['unlock'])}): {t['text']}")
    o('')

o('## 3. 일곱 날개 — 천사\n')
o('천사는 전설이 아니라 **기록**이다 (답 3). 교단 경전, 엘프의 노래, 거인 무덤의 벽화, 왕국 연대기가 모두 그들을 적는다. 그들은 신이 아니었다. 교단 고문서는 그들을 「싸움이 끝나면 돌아갈 곳이 있는 손님」이라 적었고, 그 문장은 지금의 경전에서 지워졌다.\n')
o('빛의 전쟁 끝에 일곱 공포는 죽지 않았다. 날개들은 저마다 날개 한쪽을 꺾어 봉인의 심장으로 삼았고, 그 봉인을 지킬 백성과 맹약을 맺었다. 그리고 성광 대성당 첨탑 자리에 있던 **하늘의 문**을 지나 떠나며, 문을 저편에서 닫았다.\n')
o('| 날개 | 이름 | 만든 봉인 | 봉인지 | 깃털 |\n|---|---|---|---|---|')
for a in w['angels']['wings']:
    s = SE[a['seal']]
    o(f"| {a['title']} | {a['name']} | {s['name']} | {pn(s['site'])} | {a['feather']} |")
o('')
o('**돌아옴의 암시.** 천사가 다시 온다고 말하는 기록은 없다. 다만 조각들이 있다.\n')
o('- 날개들의 마지막 말 (성녀 이렌의 기록, 성광 대성당 방문 시 열림): 「봉인은 지키는 자의 땅과 맹세에 뿌리를 내린다. 지키는 자가 사라지면 뿌리도 마른다. 일곱 깃털이 모두 떨어지는 날, 혹은 너희가 스스로 어둠을 고르는 날, 우리는 돌아온다.」')
o('- 천공 첨탑: 대성당 꼭대기의 위가 막힌 빈 종탑. 교단은 종을 달지 않는다. 그런데 큰 봉인이 깨지는 날, 아무도 치지 않은 종이 한 번 운다.')
o(f"- 「새벽의 서」(교단 금서)의 마지막 구절, 그리고 루치아가 들고 온 예언: 「{w['angels']['prophecy']['text']}」")
o('- 봉인지에서 「봉인 강화」를 마친 용병들이 이따금 빛나는 깃털을 주워 온다.\n')
o('**선한 길과 악의 길에서.** 예언의 둘째 문장이 규칙을 설명한다. 길드가 빛을 지키면 날개는 **깃털**로 남는다 — 깃털을 모으면 천사 병종 「날개 받은 자」가 열리고, 결전에 천사 하나가 원군으로 내려온다 (병종 해금·유닛 제공, 답 44). 길드가 어둠을 택해 서약하고 재앙이 깨어나면, 하늘의 문이 열리고 **날개가 내려와** 세력으로서 길드를 심판하러 온다 (답 44·45).\n')

o('## 4. 일곱 공포와 여덟 봉인\n')
o('대균열 때 깨어난 일곱 공포: 마왕 베르녹스, 얼음 속 망자왕 할바르, 세계수 뿌리 밑의 썩은 뿌리 모르그라스, 가라앉은 왕 탈라쿤, 모래 밑 천 개의 침 여왕 사하르, 광기에 빠진 거인왕 고르무드, 마계의 피를 마시고 미쳐 버린 고룡 이그니스. 일곱 날개가 하나씩 맡아 가두었다. 여덟째 봉인은 사람이 만들었다.\n')
o('봉인에는 **큰 봉인**과 **작은 봉인**이 있다. 큰 봉인이 깨지면 대륙을 뒤덮는 재앙이 깨어나고, 작은 봉인이 깨지면 한 지방을 휩쓰는 재해가 인다.\n')
TRAD = {
    'dragonpact': '왕은 해마다 동짓날 왕궁 화로에 「맹약의 불」을 지핀다. 부족의 젊은 전사는 성인이 되는 해에 거인 무덤 골짜기를 지나 산의 문까지 걸어 올라가 맹세를 왼다. 두 맹세가 같은 봉인의 두 자물쇠라는 사실은 부족만 기억한다.',
    'holylight': '봉인은 옮길 수 없었다. AR 412년 수도원이 늪에 잠긴 뒤 교단은 본산을 대성당으로 옮겼고, 늪의 도마뱀 부족만이 봉인의 바깥 고리를 지켰다. 마족은 이 문으로만, 그러니까 안개 늪에서만 나온다 (답 5).',
    'frosttomb': '북부 귀족가의 장자들은 첫눈이 오는 날부터 한 철씩 검은 제단 앞을 지킨다. 이것이 「겨울 파수」이고, 겨울 헌장의 자치권은 그 대가였다. 왕국 재상은 헌장을 무효로 선언했다.',
    'root': '세계수 그루터기의 봉인석은 엘라리온의 잎이 굳은 것이라 한다. 엘프 원로회가 「숲의 침묵」을 선언하면 숲길이 사라지고 봉인석에 이르는 길도 닫힌다.',
    'drownedbell': '자유 도시 의회 장부의 맨 뒤 쪽에는 이름 없는 항목이 있다. 종탑 암초의 종이 울리지 않게 지키는 「종지기 조합」의 몫이다. 의회가 바다 항로를 독점하고 낯선 배를 가라앉히는 진짜 이유다.',
    'sandtemple': '칸은 즉위하는 날 모래 신전 계단에서 하스타르의 맹세를 왼다. 황야를 떠도는 전갈 거인은 봉인 틈에서 새어 나온 것이라 한다.',
    'icethrone': '야를들은 겨울마다 얼음 옥좌 앞에 모여 한 마디도 하지 않는 하룻밤을 보낸다. 「침묵의 맹세」다. 서리 거인 왕 위르겔은 고르무드의 전령이다.',
    'starvault': 'AR 951년 고대 숲 가장자리에 별이 떨어지자 마탑은 엘프의 허락을 얻어 그 파편을 가두는 서고를 지었다. 사람이 만든 유일한 봉인이다. 마탑이 불탄 뒤로 지키는 이가 없고, 열쇠는 마지막 대현자 에우리아만이 안다.',
}
GUARD_SHORT = {   # review fix: keep only the keeper line where the tradition text already says the rest
    'drownedbell': '자유 도시 연맹. 종이 울리면 가라앉은 왕이 깬다.',
    'sandtemple': '바람초원 칸국.',
    'icethrone': '서리 야를 연맹.',
    'starvault': '없음 (주인 없는 영지). 에우리아 이야기를 끝내면 길드가 지킨다.',
    'holylight': '성광 교단. 본산은 대성당령에 있지만 봉인은 가라앉은 수도원 아래에 있다.',
    'dragonpact': '왕국과 부족 연합. 둘 중 하나라도 무너지면 맹약이 깨진다.',
    'frosttomb': '북부 귀족 연합. 검은 제단이 무덤의 문이다.',
}
for s in w['seals']:
    grade = '큰 봉인' if s['grade'] == 'great' else '작은 봉인'
    maker = f"{AN[s['angel']]['title']} {AN[s['angel']]['name']}" if s.get('angel') else '마탑 (사람)'
    keep = joink(s['keepers']) if s['keepers'] else '없음'
    o(f"### {s['name']} ({grade})\n")
    o(f"- 자리: {pn(s['site'])} · 만든 이: {maker} · 지키는 세력: {keep}")
    o(f"- 가두는 것: {s['what']}")
    guard = s['guard'] if s['key'] not in GUARD_SHORT else GUARD_SHORT[s['key']]
    o(f"- 지키는 법: {guard} {TRAD[s['key']]}")
    o(f"- 전조: 「{s['omen']}」")
    o(f"- 깨어날 때: 「{s['rise']}」\n")
g = w['heavenGate']
o(f"### {g['name']}\n")
o(f"{g['what']} {pn(g['site'])}의 {g['landmark']}이 그 자리다. {g['opens']}\n")

o('## 5. 세력 — 기원과 전통\n')
ORIGIN = {
    'crown': ('AR 1년, 아스트라 1세가 크라운홀에서 왕관을 썼다. 첫 인간 왕은 용의 맹약을 맺은 세 당사자 중 하나였다. 왕국 연대기 「왕관의 서」는 맹약을 오직 왕관의 것이라 가르치고, 거인이 부족에게 산의 문을 넘긴 기록을 지웠다.',
              '동짓날 「맹약의 불」 지피기. 기사는 서임 때 「왕관 아래 하나」를 맹세한다. 동진 협약으로 얻은 들판 너머에서 왕관이 정말 원하는 것은 산이다.'),
    'north': ('AR 455년 겨울 헌장으로 발렌 가문과 북부 귀족들이 「겨울 파수」로서 자치권을 받았다. 북부의 자치는 사치가 아니라 봉인의 조건이다.',
              '첫눈 날의 파수 교대, 늑대 망토, 뿔나팔로 겨울을 알리는 고지. 북쪽 끝 야를들과는 오랜 맹우다.'),
    'cities': ('AR 612년 금화 헌장: 세렌 상인들이 왕국의 전쟁 빚을 대신 갚고 자유 도시의 권리를 샀다.',
               '의회 장부의 맨 뒤 쪽, 종지기 조합, 일 년에 하루 바다에 아무것도 띄우지 않는 「종 없는 날」. 황야의 노예 시장 때문에 부족 연합과 원수가 되었고, 바다 독점 때문에 붉은 돛과 싸운다.'),
    'church': ('AR 1년, 성녀 이렌이 빛의 날개 루미엘의 깃털을 모신 수도원을 세웠다. AR 412년 수도원이 늪에 잠기자 본산을 대성당으로 옮겼다. 봉인은 버려두고서.',
               '천공 첨탑에는 종을 달지 않는다. 순례길, 심문 요새, 이단과 이종족에 대한 성전. AR 993년 마탑을 태운 것은 대신관의 봉인된 명령을 받은 심문관들이었다. 교단 안 깊은 곳에 검은 서약단이 숨어 있다는 소문이 돈다.'),
    'elves': ('노래의 시대부터 숲에 있었다. 세계수의 뿌리는 대륙 밑을 모두 감싸고, 그 끝은 안개 늪과 서리 협곡과 바다 밑까지 닿는다고 엘프는 노래한다. 봉인들이 모두 「뿌리 자리」 위에 놓인 까닭이다.',
              '달빛 샘의 의식, 원로회의 「숲의 침묵」. 마탑에 별의 서고 자리를 허락한 것도 엘프였다. 왕국의 벌목과 교단의 성전에 맞서 숲을 닫았다.'),
    'clans': ('거인의 황혼(AR 1~300)에 마지막 거인 족장들이 「산의 문」을 지키는 맹세를 오크와 사막 부족에게 넘겼다. 용의 등뼈가 부족의 땅인 것은 정복이 아니라 계승이다 (답 4).',
              '피의 회합석에서 족장들이 피로 맹세한다. 성인식은 산의 문까지 걷는 순례. 「모래는 피를 기억한다」. 바람초원 칸국과 의형제이고, 노예 시장을 둔 자유 도시와 원수다. 거인의 피를 이은 마지막 부족은 우르그 하나.'),
    'jarls': ('북부 귀족보다 오래된 북부인. 무너진 거인 도시 곁 피오르에 자리 잡았다.', '겨울마다 얼음 옥좌 앞의 침묵의 맹세. 긴배가 겨울 바다의 얼음을 깨고 나간다. 발렌 공작가와 뿔나팔 길을 함께 지킨다.'),
    'marsh': ('옛 비취 평원 강가의 도마뱀 부족. 평원이 꺼져 늪이 된 뒤에도 떠나지 않았다.', '「흐린 물은 잊지 않는다」. 교단이 수도원을 버린 뒤로 성광 봉인의 바깥 고리를 지켜 왔지만, 교단은 그들을 이단이라 부르며 마을을 태웠다.'),
    'corsairs': ('금화 헌장 뒤 바다 독점에 밀려난 어민과 선원들이 남쪽 군도에 모였다. 해적왕 크림슨이 그들을 묶었다.', '붉은 돛은 피의 맹세다. 「바다는 주인이 없다」. 물속 종소리를 노래하는 자들이 그들 사이에 숨어 있다.'),
    'khan': ('오아시스 남동쪽 초원의 기마 유목민. 모래의 날개 하스타르가 봉인을 맡긴 백성이다.', '즉위하는 칸은 모래 신전 계단에서 맹세를 왼다. 노예 상인을 사냥하고, 부족 연합과 의형제다.'),
}
for tier, title in (('major', '### 큰 세력 6 — 큰 봉인을 하나씩 지킨다\n'), ('minor', '### 작은 세력 4\n')):
    o(title)
    for f, d in w['factions'].items():
        if d.get('tier') != tier: continue
        doc = d['doctrine']
        o(f"**{d['name']}** — 「{doc['motto']}」 · 수도 {pn(d['capital'])} · 색 `{d['color']}`\n")
        o(f"- {d['desc']}")
        o(f"- 기원: {ORIGIN[f][0]}")
        o(f"- 전통: {ORIGIN[f][1]}")
        o(f"- 봉인: {d['seal']}. {d['calamityRole']}")
        if d.get('promotion'):
            pr = d['promotion']; o(f"- 세력 전직 (맹우 75에 열림): **{pr['name']}** — {pr['idea']}")
        o('')
o('### 악을 따르는 자들 (영토 없음, 숨어 있음)\n')
o('봉인 너머의 공포에 귀를 기울이는 무리. 세상은 그들을 소문으로만 안다.\n')
for f, d in w['cults'].items():
    o(f"- **{d['name']}** ({fn(d['follows'])}{eul(fn(d['follows']))} 섬김): {d['desc']} 소문이 도는 곳: {', '.join(pn(x) for x in d['hideout'])}.")
o('')
o('### 빛의 군세 (예언 속에만)\n')
o('「그가 어둠을 택하면 날개가 다시 내려와 그를 심판하리라.」 길드가 검은 서약을 하고 재앙이 깨어나는 날, 하늘의 문이 열리고 날개가 내려온다. 그때 빛은 세 얼굴 중 하나로 선다.\n')
for fm in w['lightHost']['forms']:
    o(f"- **{fm['name']}** — {fm['when']}. {fm['leader']}.")
o('')

o('## 6. 지역과 영지\n')
o('에르덴은 열두 지역으로 나뉜다. 지역마다 고향 세력이 있고, 지역 전장 특성이 있다. 산맥과 설원은 고개로만 드나든다.\n')
EXTRA = {
    'spine': '**용의 등뼈는 왜 부족의 땅인가.** 용의 맹약은 셋이 맺었다: 불의 날개 아우렐, 거인 족장들, 첫 인간 왕. 용은 잿불 요람에서 잠들고, 거인은 산의 문을 지키고, 인간 왕은 해마다 맹약의 불을 지핀다. 거인이 사라지며 산의 문 맹세는 오크와 사막 부족에게 넘어갔다. 왕국 연대기는 이 계승을 지웠기에, 왕국은 부족이 산을 쥔 것을 「야만인의 무단 점거」라 부르고 동쪽으로 밀고 들어간다. 왕국이 이기면 이길수록 맹약의 한쪽 자물쇠가 흔들린다는 것을 왕국만 모른다.',
    'fogswamp': '**마족은 왜 안개 늪에서만 나오는가.** 대균열 때 땅이 갈라진 곳이 옛 비취 평원, 지금의 안개 늪이다. 마계의 문은 가라앉은 수도원 바로 아래에 있다. 다른 봉인들이 가둔 것은 이 세상의 공포지만, 마계와 이어진 문은 여기 하나뿐이다.',
    'frostmarch': '서리 협곡의 검은 제단은 서리 무덤의 문이다. 루치아가 「협곡의 검은 제단」이라 부른 곳, 모르데카이가 데스 나이트를 쫓은 곳이 모두 이 무덤이다.',
    'holylands': 'AR 1001년 「동진 협약」으로 남쪽 묘지 언덕과 빛의 들판에는 왕국 동방 원정대가 주둔한다. 교단은 그 대가로 불탄 마탑 터를 받았다.',
}
for r, d in RG.items():
    o(f"### {d['name']} ({d['count']}곳)\n")
    o(d['desc'] + '\n')
    o(f"- 전장 특성: {d['field']}")
    pz = [p for p in w['passes'] if r in p['between']]
    if pz: o('- 드나드는 길: ' + ' / '.join(f"{p['name']} ({p['desc']})" for p in pz))
    if r in EXTRA: o(f"\n{EXTRA[r]}")
    o('')
    for k in d['provinces']:
        p = PV[k]
        tags = []
        if p['capital']: tags.append(f"{fn(p['capital'])} 수도")
        if p['seal']: tags.append(SE[p['seal']]['name'])
        tags += [LM[l]['name'] for l in p['landmarks'] if LM[l]['name'] != p['name']]
        o(f"- **{p['name']}**{' — ' + ', '.join(tags) if tags else ''}: {p['desc']}")
    o('')

o('## 7. 랜드마크 이야기\n')
LMLORE = {
    'pactflame': '왕궁 화로. 동짓날 왕이 불을 지피지 못하면 왕위가 흔들린다는 믿음이 있다.', 'kingsbridge': '아스트라 강을 건너는 왕의 돌다리. 첫 왕이 놓았다.',
    'runemine': '룬석이 나는 왕립 광산. 브로크가 룬을 새기던 곳.', 'granary': '전쟁 때 왕도를 먹여 살리는 곡창.', 'borderfort': '동쪽 국경의 요새. 감시탑이 이어진다.',
    'valencastle': '겨울 헌장 원본이 보관된 공작가의 성.', 'knightyard': '북부 기사들이 창을 맞대는 훈련장.', 'wintergate': '서리 무덤으로 가는 정문. 한 기사가 문을 연 밤 함락된 적이 있다 (오스윈).',
    'blackaltar': '서리 무덤의 문. 백골 결사가 망자왕의 목소리를 듣는 곳.', 'newtower': '고대 마력 샘 위, 아스텔이 새 마탑의 초석을 놓을 자리.',
    'longships': '야를의 긴배가 겨울 얼음을 깨고 나가는 선착장.', 'icethrone': '거인 도시의 마지막 폐허. 침묵의 맹세를 하는 곳.', 'worldtree': '봉인석이 박힌 세계수의 그루터기.',
    'starvault': '떨어진 별을 가둔 서고. 사람이 만든 봉인.', 'moonwell': '달빛이 고이는 샘. 엘프의 치유 의식.', 'silverthrone': '엘프 왕의 은빛 옥좌.',
    'forestshrine': '사람에게도 문을 여는 숲의 성소. 아멜리가 순례하던 곳.', 'sunkenabbey': '늪에 잠긴 첫 수도원. 그 아래 마계의 문.', 'towerruin': 'AR 993년에 불탄 마탑. 지금은 교단 심문관이 지킨다.',
    'witchthorn': '늪의 마녀 모르가나가 사는 가시덤불.', 'scalenest': '흑수 도마뱀 부족의 둥지.', 'cathedral': '성광 대성당과 종 없는 첨탑, 하늘의 문 자리.',
    'inquisition': '이단 심문의 요새. 발타자르가 다스린다.', 'saintspring': '성녀 이렌이 처음 깃털을 씻은 샘.', 'archive': '교단이 금서를 묶어 둔 서고. 「새벽의 서」가 여기 있다.',
    'embercradle': '고룡 이그니스가 잠든 화산 요람.', 'wyvernnests': '와이번이 둥지를 트는 절벽. 부족의 와이번 기수가 길들인다.', 'giantbarrow': '첫 문지기, 거인 족장들이 묻힌 골짜기.',
    'burningkeep': '꺼지지 않는 불길에 둘러싸인 부족의 산성.', 'mootstone': '족장들이 피로 맹세하는 회합석.', 'cursemarket': '저주받은 물건이 오가는 황야의 시장. 어둠과 처음 손이 닿는 곳.',
    'chainmarket': '자유 도시가 황야 한가운데 박아 둔 노예 시장. 카토가 쇠사슬을 끊은 곳.', 'councilhall': '세렌 상인 의회의 회관.', 'shipyard': '자유 도시의 배를 짓는 조선소.',
    'bellkeeper': '종지기 조합이 지키는 등대. 불이 꺼지면 종소리가 들린다.', 'bellreef': '바다 밑 종탑이 솟은 암초.', 'smugglers': '밀수꾼과 이상한 노래가 오가는 부두.',
    'arena': '오아시스 도시의 피의 투기장. 그롬의 옛 무대.', 'khantent': '칸의 천막 도시. 도시가 통째로 움직인다.', 'sandtemple': '모래에 반쯤 묻힌 신전. 칸이 맹세하는 계단.',
    'redsailharbor': '해적왕 크림슨의 항구.', 'treasureisle': '크림슨이 보물을 숨겼다는 섬.',
}
o('| 랜드마크 | 영지 | 이야기 |\n|---|---|---|')
for k, l in LM.items():
    o(f"| {l['name']} | {pn(l['province'])} | {LMLORE[k]} |")
o('')
o('## 8. 역사 탭에 넣는 법\n')
o('- 시대마다 「공식 기록」 한 단락은 처음부터 보인다. 교단 사서가 쓴 글이라 교단에 불리한 일은 빠져 있다.')
o('- 「숨은 진실」은 위에 적은 조건(이야기 장, 랜드마크 방문)으로 한 줄씩 열린다. 열린 줄은 공식 기록 밑에 다른 색으로 붙는다.')
o('- 그 밖의 설정은 따로 설명하지 않고 이야기·의뢰 글·전조와 대두 보고로 자연스럽게 접한다 (답 51).')
open(os.path.join(OUT, 'LORE.md'), 'w').write(apply_text_fixes('\n'.join(L) + '\n'))

# ════════════════════════════════ world_v2.md ════════════════════════════════
M = []; o = M.append
R = w['rules']; T = w['tiebreaker']; TW = w['totalWar']
living = [f for f, d in w['factions'].items() if d['tier'] in ('major', 'minor')]
o('# 에르덴 v2 세계 최종안\n')
o('design1(역사·정치) 위에 design2(게임 구조)의 좋은 점을 붙이고, 심사에서 나온 고칠 점(A~G)을 반영한 최종안. 설정은 `LORE.md`, 데이터는 `world_v2.json`, 지도 미리보기는 `map_preview.png`(기본 보기)·`map_preview_x2.png`(확대 보기), 코드 옮기기는 `migration.md`.\n')
o('## 한눈에\n')
o(f"- **영지 {N}곳, 지역 {len(RG)}개** (지금 13곳). 옛 13개 키(royal, wheat …)는 그대로 실제 영지로 남아 이야기·보스·대장 조건이 바뀌지 않는다.")
o(f"- **살아 있는 세력 10**: 큰 세력 6 (지금 그대로, 세력 전직 1개씩) + 작은 세력 4 (서리 야를 연맹, 흑수 도마뱀 부족, 붉은 돛 형제단, 바람초원 칸국). 북부 = **진청 `#1f3264`**, 왕국은 보라 `#7a3b86`로 (확인 1).")
o('- **봉인 8종 + 하늘의 문**: 천사(일곱 날개)가 만든 봉인 7 + 사람이 만든 봉인 1. 큰 봉인 5개는 큰 세력 6개가 모두 하나씩 지킨다 (용의 맹약은 왕국·부족 공동). 작은 봉인 3개.')
o('- **재앙은 수호 세력이 멸망하거나 몰릴 때만** 깨어난다 (답 18). 시계 없음. 한 판에 큰 재앙 하나. 팽팽하면 100~130일에 한 번 「봉인의 속삭임」(타이 브레이커).')
o(f"- **제패 = 영지 {HALF}곳** (절반, 답 20). 그 세력과 길드가 적대면 엔딩 대신 **전면전** (답 21). 재앙 격파 = 엔딩 (답 19).")
o('- **마족은 안개 늪에서만** (답 5). 언데드와 서리 협곡은 새 「망자 군단」으로. **용의 등뼈는 부족 땅**: 거인이 넘긴 「산의 문」 맹세 (답 4).')
o('- **천사**는 역사에 기록되어 있고 돌아옴이 암시된다 (답 3). 선한 길: 깃털 → 병종 해금·원군. 악의 길: 하늘의 문이 열리고 빛의 군세가 세력으로 싸운다 (답 44·45).')
o(f"- **랜드마크 {len(LM)}곳**, 모두 실제 이점 + 엔진 필드. 관련 세력 의뢰에서 원군으로 나오고 (답 30), 재앙이 쥐면 재앙이 이점을 받는다 (답 31). 아이콘은 공용 12종 (답 32).")
o('- 새 게임에서만 (답 8). md5 새 기준은 다 갖춘 뒤 한 번 (답 7).\n')
o('design1에서 바뀐 것: 타이 브레이커를 주인 세부안대로 (A) · 작은 봉인도 지키는 세력 몰림에서만 (B) · 왕국 「동진로」로 왕국-부족 전선 (C) · 섬 키움 (E) · 깃털 병종을 세력 전직과 분리 (F) · 옮긴 이야기 등급 규칙 · 이동 일수 3~4일 · 「몰림」 넓힘 · 봉인 공명 · 랜드마크 효과를 엔진 필드로 · 엔딩 표 · 재앙 출시 순서 · 추종 세력 말투 한계 · 새 예언 문장 · 산맥 고개 6곳.\n')

o('## 주인 확인 — 방향이 걸린 결정만 (답 7)\n')
o('아래만 확인되면 나머지는 이대로 진행한다. 숫자 조율(국력, 확률, 날짜)은 봇 결과로 정하고 따로 묻지 않는다.\n')
for i, q in enumerate(w['ownerDecisions'], 1):
    o(f"{i}. {q['q']} — 기본값: **{q['default']}**")
o('')

o('## 1. 세력\n')
o('| 세력 | 급 | 색 | 수도 | 시작 영지 | 지키는 봉인 | 세력 전직 / 보상 | 주적 (원정) |\n|---|---|---|---|---|---|---|---|')
for f in living:
    d = w['factions'][f]
    pr = d.get('promotion')
    reward = f"**{pr['name']}** ({pr['base']}, 맹우 75, 열리기 전엔 숨김)" if pr else '45/75 대여·특전 (' + ' / '.join(d.get('loans', [])) + ')'
    tg = ', '.join(f'{fn(t)} {v}' for t, v in d['doctrine']['targets'].items()) or '없음'
    o(f"| {d['name']} | {'큰' if d['tier'] == 'major' else '작은'} | `{d['color']}` | {pn(d['capital'])} | {d['startProvinces']} | {d['seal']} | {reward} | {tg} (원정 {d['doctrine']['reach']}) |")
o(f"| 지역 주민 | — | `{w['factions']['locals']['color']}` | — | {w['stats']['owners'].get('locals', 0)} | — | — | 마녀의 가시덤불, 별의 서고, 밀렵꾼 숲 |")
o('')
o('- 세력 전직 6개는 큰 세력에 하나씩, 모두 최종 단계(마스터) (답 24~28). 기본 병종: 전사 2, 마법사·도적·성직자·궁수 1.')
o('- 「날개 받은 자」(깃털 3개)는 천사 **병종 해금**(답 44)이지 7번째 세력 전직이 아니다. 세력 전직 표에 넣지 않는다 (F).')
o(f"- 시작 전쟁: {', '.join(fn(a) + '↔' + fn(b) for a, b in w['initialWars'])}. 모두 국경이 맞닿는다.")
o('- 왕국 「동진로」(C): 성광령 남쪽 묘지 언덕·빛의 들판이 왕국령 (AR 1001 동진 협약). 왕국-부족 전선 2곳이 생겨 왕국의 부족 표적(1.2)과 부족의 왕국 표적(1.5)이 실제로 작동한다. 교단은 대가로 마탑 폐허를 받아 엘프와의 전선도 2곳이 된다 (D).')
o('- 야를 연맹의 왕국 표적은 닿지 않아(거리 2) 지웠다. 대신 왕국과는 매주 관계가 조금씩 나빠진다.\n')
o('처음 관계 (-100~100):\n')
short = {f: w['factions'][f]['short'] for f in living}
o('| | ' + ' | '.join(short[f] for f in living) + ' |\n|' + '---|' * (len(living) + 1))
rel = w['initialRelations']
for a in living:
    row = []
    for b in living:
        row.append('—' if a == b else str(rel.get(f'{a}|{b}', rel.get(f'{b}|{a}', ''))))
    o(f"| {short[a]} | " + ' | '.join(row) + ' |')
o('')

o('## 2. 봉인\n')
o('| 봉인 | 급 | 자리 (지역) | 만든 날개 | 지키는 세력 | 깨지면 | 깨지는 때 | 출시 |\n|---|---|---|---|---|---|---|---|')
for s in w['seals']:
    hold = fn(s['holds'])
    o(f"| {s['name']} | {'큰' if s['grade'] == 'great' else '작은'} | {pn(s['site'])} ({RG[PV[s['site']]['region']]['name']}) | {AN[s['angel']]['name'] if s.get('angel') else '마탑(사람)'} | {joink(s['keepers']) or '없음 (에우리아 이야기 뒤 길드)'} | {hold} | {s['breaks']} | {s.get('release', 'A')}{' (그 전엔 ' + fn(s['fallbackUntilRelease']) + ')' if s.get('fallbackUntilRelease') else ''} |")
o(f"\n**하늘의 문** ({pn(w['heavenGate']['site'])}, 천공 첨탑): 천사를 저편에 두는 문. 악의 길에서 서약한 재앙이 깨어나는 날에만 열린다.\n")
o('규칙:')
o(f"- {R['calamity']['trigger']}")
o(f"- 몰림: {R['cornered']['text']}")
o(f"- 전조: {R['omen']['text']}")
o(f"- {R['calamity']['resonance']}")
o(f"- {R['calamity']['sameDay']}")
o(f"- 재해: {R['calamity']['lesser']}")
o(f"- 출시: {R['rollout']['text']}\n")

o('## 3. 재앙 — 나오는 곳\n')
o('| 재앙 | 우두머리 | 봉인 | 나오는 곳 (둥지 → 함께 차지) | 괴물 | 지역 이점 (답 31) | 출시 |\n|---|---|---|---|---|---|---|')
for f, d in w['calamities'].items():
    s = SE[d['seal']]; lair = PV[d['lair']]
    nb = [PV[q]['name'] for q in lair['neighbours'] if not PV[q]['capital']][:4]
    o(f"| {d['name']} | {d['leader']} | {s['name']} | **{lair['name']}** ({RG[lair['region']]['name']}) → 이웃 2곳 (후보: {', '.join(nb)}) | {', '.join(d['monsters'])} | {d['regional']} | {d.get('release', 'A')} |")
o('')
o('| 재해 (엔딩 아님) | 우두머리 · 전령 | 나오는 곳 | 깨지는 때 |\n|---|---|---|---|')
for f, d in w['scourges'].items():
    s = SE[d['seal']]
    o(f"| {d['name']} | {d['leader']} · {d['herald']} | {pn(s['site'])} | {s['breaks']} |")
o('')
o('- 재앙이 깨어나면 지금처럼 살아 있는 세력이 모두 전쟁을 멈추고 재앙과 싸운다(대동맹). 결전 원군은 살아남은 강한 세력 한두 곳.')
o('- 마왕군은 안개 늪 하나에서만 나온다. 다른 재앙도 자기 봉인지 하나에서만 나온다.\n')

o('## 4. 지역\n')
o('| 지역 | 영지 | 시작 주인 | 전장 특성 | 드나드는 길 | 봉인·랜드마크 |\n|---|---|---|---|---|---|')
for r, d in RG.items():
    so = ', '.join(f'{fn(k)} {v}' for k, v in sorted(d['startOwners'].items(), key=lambda x: -x[1]))
    pz = ', '.join(p['name'] for p in w['passes'] if r in p['between']) or '열림'
    lms = [LM[l]['name'] for k in d['provinces'] for l in PV[k]['landmarks']]
    o(f"| {d['name']} | {d['count']} | {so} | {d['field']} | {pz} | {len(lms)}곳 |")
o(f"| **합계** | **{N}** | | | | **{len(LM)}곳** |\n")
o(f"- {R['regionInfluence']}")
o(f"- {R['passes']}\n")

o('## 5. 랜드마크와 이점\n')
o(f"{R['landmarks']} 재앙이 쥐면: {R['calamity']['regional']}\n")
def fx(dct):
    if not dct: return ''
    KO = {'strength': '국력 +{}', 'defense': '방어 ×{}', 'regionDefense': '지역 방어 ×{}', 'recover': '장악도 회복 +{}/일', 'recoverNeighbours': '이웃 장악도 회복 +{}/일',
          'income': '수입 +{}', 'warUnits': '세계 전투 병력 +{}', 'seaReach': '바닷길 원정 +{}', 'reach': '원정 {}', 'travel': '이동 {}일', 'recruitLevel': '지원자 레벨 +{}',
          'heal': '부상 회복 +{}%', 'xp': '경험치 +{}%', 'shop': '상점 가격 {}%', 'loot': '전리품 +{}%', 'lootSale': '전리품 판매 +{}%', 'reward': '보수 +{}%',
          'magicReward': '마법 의뢰 보상 +{}%', 'mageXp': '마법사 경험치 +{}%', 'upgradeCost': '강화 비용 {}%', 'siegeLoss': '포위 장악도 손실 {}%',
          'counterIntel': '첩보 방어 +{}', 'injuryChance': '부상 확률 {}%', 'standingGain': '우호도 상승 +{}%', 'capitalFallAt': '수도 함락선 {}',
          'regionAttack': '지역 공격 +{}%', 'regionRangedHit': '지역 원거리 명중 {}%', 'lairHealPerDay': '우두머리 회복 +{}%/일'}
    out = []
    for k, v in dct.items():
        if k in ('scope', 'region', 'vsRegion', 'types', 'faction', 'terrain', 'only', 'needs'): continue
        if k == 'capital': out.append('수도'); continue
        if k == 'seal': out.append(f'봉인지 ({SE[v]["name"]})'); continue
        if k == 'feather': out.append(f'봉인 강화 → {AN[v]["feather"]}'); continue
        if k == 'lair': out.append(f'{fn(v)} 둥지'); continue
        if k == 'scourge': out.append(f'재해: {fn(v)}'); continue
        if k == 'unlock': out.append(str(v)); continue
        if k == 'gate': out.append('하늘의 문'); continue
        if k in ('evilContact',): out.append('악의 길 접촉 장소'); continue
        if k == 'evilPathLightSpawn': out.append('악의 길: 빛의 군세가 여기서 선다'); continue
        if k == 'everyBattle': out.append(f"매 전투 {v['unit']} {v['count']}"); continue
        if k == 'historyUnlock': out.append('방문 시 역사 탭 진실 1줄'); continue
        if k == 'freedRecruits': out.append('부족·칸국이 빼앗으면 해방민 지원자'); continue
        if k == 'sealSupport': out.append('잠긴 종 보조 (빼앗기면 전조)'); continue
        if k == 'lostOmen': continue
        if k == 'bossLair': out.append('마녀 보스 둥지'); continue
        if k == 'recruit': out.append('투기장 지원자 (전사 계열)'); continue
        if k == 'shop' and isinstance(v, str): out.append(f'{v} 판매'); continue
        t = KO.get(k, k + ' {}').format(v)
        if k == 'travel':
            t += {'region': ' (이 지역)', 'isles': ' (군도)'}.get(dct.get('scope'), '') + (' (늪지)' if dct.get('terrain') == 'swamp' else '')
        if k in ('defense',) and dct.get('vsRegion'): t += f" ({RG[dct['vsRegion']]['name']}에서 오는 공격)"
        if k in ('regionDefense', 'regionAttack', 'regionRangedHit') and dct.get('region'): t += f" ({RG[dct['region']]['name']})"
        if k in ('reward', 'loot') and dct.get('types'): t += f" ({'·'.join({'magic': '마법', 'explore': '탐사', 'counterspy': '첩보 방어', 'raid': '습격'}.get(x, x) for x in dct['types'])} 의뢰)"
        if k == 'magicReward' and dct.get('needs'): t += ' (아스텔 3장 뒤)'
        out.append(t)
    return ', '.join(out)
o('| 랜드마크 | 아이콘 | 영지 (지역) | 주인 세력 효과 | 길드 혜택 (우호 45+) | 원군 (답 30) | 재앙이 쥐면 (특수) |\n|---|---|---|---|---|---|---|')
for k, l in LM.items():
    p = PV[l['province']]
    rf = f"{l['reinforce']['unit']} {l['reinforce']['count']}" if l.get('reinforce') else ''
    o(f"| {l['name']} | {w['iconTypes'][l['icon']]} | {p['name']} ({RG[p['region']]['name']}) | {fx(l.get('owner'))} | {fx(l.get('guild'))} | {rf} | {fx(l.get('calamityHeld'))} |")
o('')

o('## 6. 제패 · 전면전 · 재앙은 어떻게 맞물리나\n')
o(f"매일 아래 순서로 본다.\n")
o(f"1. **재앙이 깨어나 있으면**: 세력끼리는 싸우지 않으므로 제패는 보지 않는다. 재앙이 영지 {R['darkness']['at']}곳 이상이면 「어둠」, 우두머리를 쓰러뜨리면 「구원」. 다른 수호 세력이 몰리면 봉인 공명(+15%).")
o(f"2. **재앙이 없고 한 세력이 영지 {HALF}곳 이상이면**: 그 세력과 길드가 적대가 아니면 「제패」 엔딩. 적대면 **전면전**.")
o(f"3. **수호 세력이 몰리면**: 그 봉인이 깨지고 재앙이 깨어난다 (1로). 작은 세력이면 재해.")
o(f"4. **100일까지 큰 재앙이 깨어나지 않으면**: 타이 브레이커 (7절, 주인 결정 2026-12-02 8 「넓힘」 — 작은 세력의 몰림·작은 재해는 막지 않는다). 결과는 반드시 2 또는 3으로 간다.\n")
o('**전면전** (답 21)\n')
o(f"- 언제: {TW['when']}")
o(f"- 적대: {TW['hostile']}")
for s in TW['start']: o(f"- {s}")
o(f"- 이김: {TW['win']}")
o(f"- 짐: {TW['lose']}")
o(f"- 재앙이 끼면: {TW['calamity']}")
o(f"- {TW['capitalNote']}\n")
o('제패 세력이 길드와 우호면 그대로 엔딩이므로, 플레이어는 「누가 커지게 둘 것인가」와 「그 세력과 사이를 어떻게 둘 것인가」를 함께 고른다. 수호 세력을 무너뜨려 판을 끝내면 그 봉인의 재앙과 싸워야 한다.\n')

o('## 7. 봉인의 속삭임 (타이 브레이커, 18번 보충)\n')
o(f"- {T['idea']}")
o(f"- 언제: {T['when']}")
o(f"- 몇 번: {T['once']}")
o(f"- 누구: {T['who']}")
o('- 효과:')
for e in T['effect']: o(f"  - {e}")
o('- 끝나는 길 (셋 중 하나는 반드시):')
for e in T['resolves']: o(f"  - {e}")
o(f"- 적대 영웅: {T['hero']} 우두머리: " + ' / '.join(f"{SE[k]['name']} → {v}" for k, v in T['heroes'].items()))
o(f"- 보상 갈래: {T['rewards']}")
o(f"- 대가: {T['cost']}")
o(f"- {T['dragonpactNote']}\n")

o('## 8. 악의 길\n')
E = w['evilPath']
o(f"- {E['corruption']}")
for s in E['steps']: o(f"- {s}")
o('- 서약 뒤:')
for s in E['afterOath']: o(f"  - {s}")
o(f"- {E['tone']}")
o(f"- {E['darkPromotions']}")
o('- 추종 세력 (영토 없음, 숨김, 답 47):')
for f, d in w['cults'].items():
    o(f"  - **{d['name']}** → {fn(d['follows'])}: {' / '.join(d['contracts'])}")
o('- 빛의 군세 (악의 길에서만, 답 44·45):')
for fm in w['lightHost']['forms']:
    o(f"  - {fm['name']} — {fm['when']}. {fm['leader']}. 목표 수도: {pn(fm['capital']) if fm['capital'] in PV else fm['capital']}")
o(f"- 선한 길의 천사: {w['angels']['goodPath']['feathers']} {w['angels']['goodPath']['unitUnlock']} {w['angels']['goodPath']['unitGift']}\n")

o('## 9. 엔딩 (원인 × 길드의 길)\n')
o('| 원인 | 선한 길 | 악의 길 |\n|---|---|---|')
for e in w['endings']: o(f"| {e['cause']} | {e['good']} | {e['evil']} |")
o('')

o('## 10. 엔진 숫자\n')
o(f"- 영지 {N}, 제패 {HALF}, 어둠 {R['darkness']['at']} (33안은 봇 뒤).")
o(f"- 국력: {R['strength']['formula']} (영지당 {R['strength']['perProvince']}).")
o(f"- 이동 일수: `{R['travel']['formula']}` — {R['travel']['max']}.")
o(f"- {R['warCap']['text']}")
o(f"- 등급: {R['tiers']}")
o(f"- 재앙 대두: {R['calamity']['riseTakes']}")
o(f"- 지도 화면: {R['mapUi']}")
o(f"- {R['newGameOnly']}\n")
tiers = Counter(p['tier'] for p in w['provinces']); hops = Counter(p['hops'] for p in w['provinces'])
o(f"등급별 영지 수: {', '.join(f'{k}: {v}' for k, v in sorted(tiers.items()))}. 왕도에서 거리: {', '.join(f'{k}: {v}' for k, v in sorted(hops.items()))} (최대 {w['stats']['maxHops']}).\n")

o('## 11. 기존 이야기 옮기기\n')
moved = [r for r in w['rehome'] if r['old'] != r['new']]
load = Counter(r['new'] for r in w['rehome'])
o(f"영웅·대장·보스 {len(w['rehome'])}개 장 중 {len(moved)}개를 새 영지로 나눈다 (선택 작업 — 옛 키가 남아 있어 안 옮겨도 돈다). 옮긴 뒤 한 영지 최대 {max(load.values())}장 ({', '.join(f'{pn(k)} {v}' for k, v in load.most_common(4))}). 옮긴 장의 새 등급은 모두 옛 등급 이하다. 대사 한 줄만 바뀐다: 모르데카이 2장 데스 나이트는 마계의 문이 아니라 서리 무덤에서 나온다.\n")
o('| 종류 | 누구 | 장 | 옛 → 새 | 등급 | 메모 |\n|---|---|---|---|---|---|')
for r in moved:
    who = WHO.get(r['id'], r['id']) if r['kind'] != 'boss' else '보스'
    o(f"| {r['kind']} | {who} | {r['chapter'] + 1} | {pn(r['old'])} → {pn(r['new'])} | {r['oldTier']}→{r['newTier']} | {r['note']} |")
o('')

o('## 12. 그림 목록\n')
o('| 무엇 | 내용 | 비용 |\n|---|---|---|')
for a in w['art']: o(f"| {a['what']} | {a['detail']} | {a['cost']} |")
o('')

o('## 부록. 영지 전체\n')
o('★ 수도 · ◎ 봉인지 · ◇ 랜드마크 · ▲ 고개 · (옛) 옛 13개 키. 등급 = 길드 랭크 조건 (0~5). 거리 = 왕도에서.\n')
for r, d in RG.items():
    o(f"### {d['name']} ({d['count']})\n")
    o('| 키 | 이름 | 지형 | 주인 | 표시 | 등급 | 거리 | 이웃 |\n|---|---|---|---|---|---|---|---|')
    for k in d['provinces']:
        p = PV[k]
        mk = ('★' if p['capital'] else '') + ('◎' if p['seal'] else '') + ('◇' + '·'.join(LM[l]['name'] for l in p['landmarks']) if p['landmarks'] else '') + \
             (' ▲' + next(z['name'] for z in w['passes'] if z['key'] == p['pass']) if p['pass'] else '') + (' (옛)' if p['oldKey'] else '')
        o(f"| `{k}` | {p['name']} | {p['terrain']} | {fn(p['owner'])} | {mk} | {p['tier']} | {p['hops']} | {', '.join(PV[q]['short'] for q in p['neighbours'])} |")
    o('')
open(os.path.join(OUT, 'world_v2.md'), 'w').write(apply_text_fixes('\n'.join(M) + '\n'))
print('LORE.md', sum(len(x) for x in L), 'chars; world_v2.md', sum(len(x) for x in M), 'chars')
