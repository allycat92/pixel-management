import sys,re
R=sys.argv[1]
def rd(f): return open(f'{R}/js/{f}',encoding='utf8').read().split('\n')
def wr(f,L): open(f'{R}/js/{f}','w',encoding='utf8').write('\n'.join(L))
fa=rd('faction.js'); ga=rd('game.js'); co=rd('contract.js')
# 1-based inclusive ranges
fac_block=fa[827:971]
oath_daily=fa[2231:2244] # 2232..2244 : if (s.oath) { ... return this.oathEndingCheck(); }
const_line=fa[6]
game_block=ga[136:164]
cult_block=co[301:336]  # 302..336
assert fa[827].strip().startswith('openCultContact'), fa[827]
assert fa[970].strip()=="},"  and fa[969].strip()=="return true;"
assert fa[2231].strip()=='if (s.oath) {' and fa[2244].strip()=='}', (fa[2231],fa[2244])
assert ga[136].strip().startswith('canDarkTrade') and ga[163].strip()=="},", ga[163]
assert co[301].strip().startswith('cultBoard') and co[335].strip()=='},', co[335]
body_daily=[l[2:] if l.startswith('  ') else l for l in fa[2232:2244]]  # inner lines
# new faction: drop const line, block, replace oath branch
nf=fa[:6]+fa[7:827]+fa[971:2231]+['    if (s.oath) return this.oathDaily();']+fa[2245:]
wr('faction.js',nf)
wr('game.js',ga[:135]+ga[164:])
wr('contract.js',co[:301]+co[336:])
ep=["// M9 악의 길: 타락도·어둠의 거래·추종 의뢰·서약·하늘의 문·악의 길 엔딩 (js/faction.js · js/game.js · js/contract.js 에서 옮김)","'use strict';","",const_line,"","Object.assign(Game, {"]
ep+=game_block+cult_block+fac_block
ep+=["  // 하루 한 번 (endingDaily 의 서약 판 갈래): 빛의 연합 맹주 · 하늘의 문 · 악의 길 엔딩","  oathDaily() {","    const s = this.state;"]+body_daily+["  },","});",""]
open(f'{R}/js/evil_path.js','w',encoding='utf8').write('\n'.join(ep))
