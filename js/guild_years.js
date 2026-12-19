'use strict';

// 연 단위 저장 전용. 정산 시에만 세계를 갱신하고 출격 편성은 나중에 다시 쓰지 않는다.
Object.assign(Game, {
  guildPaths: {
    academy: ['사관학교', '훈련장 경험치 +35%'],
    corps: ['대규모 동원', '일반 단원 연봉 −15%'],
    elite: ['정예 소수', '단일 직속 부대만 출격할 때 공격력 +8%'],
    arcane: ['마법 연구', '마법사와 사제의 공격력·치유 기준치 +10%']
  },
  prepareGuildYears() {
    const s = this.state;
    if (!this.yearTurns) return;
    s.ledger ??= { entries: [], lands: {}, year: s.day, refugees: [], path: '', changeAt: 1 };
    s.ledger.world ??= this.guildWorldSnapshot();
    s.ledger.books ??= [];
    s.rivalry.teams.forEach((t,i) => {
      if (t.power != null) return;
      Object.assign(t,{ power:clamp(5+t.wins-t.losses,2,10), bond:0, generation:1,
        chief:['라헬','이안','미르'][i], born:s.day-[43,36,49][i], pact:0 });
    });
    if (!s.ledger.arcs) this.initChapters();
    this.eraInit();
    this.initHistory();
    for (const m of s.mercs){
      this.personalStory(m);
      const a=this.serviceBook(m);
      if(this.isCaptain(m))a.command??=s.day;
    }
  },
  rememberGuild(kind,text) {
    const s = this.state;
    if (!this.yearTurns || !s.ledger) return;
    const entries = s.ledger.entries;
    entries.unshift({id:++s.ledger.serial,year:s.day,kind,text});
    if (entries.length>400) entries.length = 400;
  },
  chooseGuildPath(key) {
    const s = this.state, l = s.ledger;
    if (!this.yearTurns || !l || !Object.hasOwn(this.guildPaths,key) || l.path===key ||
        (!this.battleMode() && ['elite','arcane'].includes(key)) ||
        s.day<l.changeAt || s.over || s.missions.length) return false;
    const cost = l.path ? 100 : 0;
    if (s.gold<cost) return false;
    s.gold -= cost;
    l.path = key;
    l.changeAt = s.day+3;
    this.rememberGuild('길드','운영 방침 · '+this.guildPaths[key][0]);
    this.saveManagement();
    return true;
  },
  guildPact(i) {
    const s = this.state, t = s.rivalry?.teams[i];
    if (!this.yearTurns || !this.battleMode() || !t || s.over || s.gold<60 || t.giftYear===s.day || t.feud) return false;
    s.gold -= 60;
    t.giftYear = s.day;
    t.bond = Math.min(5,t.bond+2);
    if (t.bond>=2) t.pact = s.day+2;
    this.rememberGuild('경쟁단',t.name+' 공동 훈련 · 신뢰 '+t.bond);
    this.saveManagement();
    return true;
  },
  rivalInBattle(c) {
    if (!this.yearTurns || !this.battleMode() || !this.state.ledger) return null;
    const s = this.state, teams = s.rivalry.teams;
    if (c.boss) return teams.filter(t=>t.pact>=s.day && t.bond>=2).sort((a,b)=>b.power-a.power)[0];
    if(c.war && !c.final && !c.cultQuest){
      const hired=teams.filter(t=>t.patron===c.target && t.patron && t.term>=s.day && !(t.pact>=s.day))
        .sort((a,b)=>Number(!!b.feud)-Number(!!a.feud)||b.power-a.power)[0];
      if(hired)return hired;
    }
    if (c.war && !c.final && !c.cultQuest && !c.operation)
      return teams.find(t=>!t.patron && t.bond<=-3 && t.power>=4);
    return null;
  },
  guildFormation(c,groups) {
    const path = this.state.ledger.path, direct = groups.filter(g=>g.kind==='own');
    const solo = direct.length===1 && !groups.some(g=>g.kind==='ext');
    for (const g of direct) for (const u of g.units) {
      const mul = path==='elite' && solo ? 1.08 : path==='arcane' && ['mage','cleric'].includes(u.cls) ? 1.1 : 1;
      if (solo && this.course('elite',0)) u.st.hp=Math.round(u.st.hp*1.12);
      if (mul!==1) u.st = {...u.st,atk:+(u.st.atk*mul).toFixed(2)};
    }
    const team = this.rivalInBattle(c);
    if (!team) return;
    // 기존 보조 부대의 한 자리를 쓴다. 이름 있는 인물이나 명소 원군은 교체하지 않는다.
    const group = groups.find(g=>g.side===(c.boss?0:1) && !g.landmark &&
      (!c.boss || g.kind==='support') && g.units.length && !g.units[0].named && !g.units[0].boss && !g.units[0].mon);
    if (!group) return;
    group.rivalGuild = team.name;
    group.name = team.name+' · '+team.chief;
    const veteran=[...team.roster].sort((a,b)=>b.level-a.level)[0];
    group.name+=' · '+veteran.name;
    if(team.ally)group.name+=' · '+team.ally+' 연합';
    if(team.guest)group.name+=' · '+team.guest.m.name;
    const scale = 1+(team.ally?0.05:0)+(team.guest?0.05:0)+team.power*0.025+Math.min(0.08,veteran.level*0.004)+(veteran.gear||0)*0.012;
    group.units[0].named=team.chief;
    group.rivalGeneration=team.generation;
    group.units[0].rivalChief=true;group.units[0].leader=true;
    group.units[0].tactics={style:team.specialty==='hunt'?'rush':team.specialty==='magic'?'focus':'guard',
      chance:Math.min(94,48+team.power*4+veteran.level),brain:Stats.mix(team.generation,team.born,43),field:1};
    if(team.formerChief)group.reunion=team.formerChief;
    const reserves=[...team.roster].sort((a,b)=>Number(!!b.former)-Number(!!a.former)||b.level-a.level);
    for (const u of group.units.slice(1)) {
      if (u.named || u.mon) continue;
      const n=reserves.findIndex(m=>m.cls===u.cls);
      if(n>=0){
        const member=reserves.splice(n,1)[0];
        u.named=member.name;
        if(member.former)group.reunion??=member.former;
      }
    }
    for (const u of group.units) u.st = {...u.st,hp:Math.round(u.st.hp*scale),atk:+(u.st.atk*scale).toFixed(2)};
  },
  canStudyBook(m,book) {
    return !!m && !!book && this.isOrdinaryUnit(m) && m.status==='idle' && !m.missionId &&
      !m.taughtStyle && this.tacticsOf(m).style!==book.style;
  },
  studyBook(key,id) {
    const s = this.state, books = s.ledger?.books;
    const book = books?.find(x=>x.key===key && x.until>=s.day), m = s.mercs.find(x=>x.id===id);
    if (!this.yearTurns || !this.battleMode() || s.over || s.gold<80 || !this.canStudyBook(m,book)) return false;
    books.splice(books.indexOf(book),1);
    s.gold -= 80;
    m.bookStyle = book.style;
    m.bookSource = book.guild;
    this.careerEvent(m,book.guild+' '+book.label+' 교본 수료');
    this.rememberGuild('유산',m.name+' · '+book.guild+' '+book.label+' 전수');
    this.saveManagement();
    return true;
  },
  resolveGuildEncounter(mission,won,report) {
    const g = mission.spec?.groups.find(x=>x.rivalGuild);
    if (!g) return;
    const s = this.state, i = s.rivalry.teams.findIndex(t=>t.name===g.rivalGuild);
    if (i<0) return;
    const t = s.rivalry.teams[i];
    const page=s.ledger.people?.[g.reunion];
    if(page){
      const mentor=page.masters[0]?.name;
      const text=g.rivalGuild+'의 '+page.name+' 재회 · '+(mentor?mentor+'의 옛 제자':'옛 동료')+(g.side?'와 적으로 만났다':'와 다시 함께 싸웠다');
      report.notes.push(text);this.rememberGuild('인물',text);
      this.noteRival(t,text);
      page.reunion=s.day+'년 '+text;
    }
    if (g.side===1) {
      this.scoreRival(i,won,'전쟁 · '+mission.contract.title);
      if (won && (!g.rivalGeneration||g.rivalGeneration===t.generation)) t.battleLoss = true;
    } else {
      if (won) t.bond = Math.min(5,t.bond+1);
      else if(!g.rivalGeneration||g.rivalGeneration===t.generation)t.battleLoss = true;
      this.rememberGuild('경쟁단',t.name+' 공동 토벌 '+(won?'승리':'패배'));
    }
    report.notes.push(g.name+(g.side===1?' 상대 전쟁':' 공동 토벌')+' · '+(won?'승리':'패배'));
  },
  canTransfer(m) {
    const s = this.state;
    return this.isOrdinaryUnit(m) && !this.isCaptain(m) && !this.isAide(m) && !m.officer && !m.legacy &&
      !this.company(m.companyId)?.missionId && m.status==='idle' &&
      !m.missionId && !m.owed && s.mercs.length>Stats.KN.GUILD_FLOOR &&
      !(s.alumni||[]).some(a=>a.heir?.id===m.id && !a.successor);
  },
  transferMember(id,accept) {
    const s = this.state, offer = s.ledger?.transfer;
    if (!this.yearTurns || s.over || !offer || offer.id!==id || offer.year!==s.day) return false;
    const m = s.mercs.find(x=>x.id===id), t = s.rivalry.teams[offer.team];
    if (accept && !this.canTransfer(m)) return false;
    delete s.ledger.transfer;
    if (accept) {
      const birthYear = s.birthYears[m.id];
      if (!t.successor || t.successor.level<m.level) t.successor = {name:m.name,birthYear,level:m.level,former:m.id};
      this.removeMerc(m,t.name+'으로 이적했습니다.');
      s.gold += offer.fee;
      t.power = Math.min(10,t.power+1);
      t.bond = Math.min(5,t.bond+1);
      this.rememberGuild('경쟁단',m.name+' → '+t.name+' · 이적료 '+offer.fee+'금');
    }
    this.saveManagement();
    return true;
  },
  recruitDisbanded(id) {
    const s = this.state, list = s.ledger?.refugees;
    const m = list?.find(x=>x.id===id && x.until>=s.day);
    if (!this.yearTurns || !m || s.over || s.gold<this.hireCost(m) || this.bedsUsed()>=this.capacity()) return false;
    list.splice(list.indexOf(m),1);
    s.gold -= this.hireCost(m);
    this.enlist(m,m.formerBirth);
    this.rememberGuild('경쟁단',m.formerGuild+' 출신 '+m.name+' 영입');
    this.saveManagement();
    return true;
  },
  rivalTurn() {
    const s = this.state, l = s.ledger, teams = s.rivalry.teams;
    delete l.transfer;
    l.books = l.books.filter(b=>b.until>=s.day);
    l.refugees = l.refugees.filter(m=>m.until>=s.day);
    teams.forEach((t,i)=>{
      const age = s.day-t.born;
      const insolvent=t.purse<=0;
      const defeat = t.power<=1 || insolvent;
      if(!defeat && age<50 && !t.battleLoss && (s.day+i)%5===0)this.splitBand(t,i);
      const fallen = t.battleLoss && t.power<=4 && Stats.mix(s.day,i,t.generation)%5===0;
      delete t.battleLoss;
      if (defeat) {
        const h=l.chronicle;
        const member=[...t.roster].sort((a,b)=>b.level-a.level)[0];
        h.mergers.push({id:++l.serial,name:t.name,member:{...member},sites:t.offices||[],price:160+member.level*10,until:s.day+2});
        this.replaceRival(t,i,t.roster.indexOf(member));
        const inherited=Math.floor(t.purse/2);
        t.offices=[];delete t.patron;t.purse=60;
        const buyer = teams.find(r=>r.name===t.ally) || teams.filter(r=>r!==t).sort((a,b)=>b.power-a.power)[0];
        buyer.power = Math.min(10,buyer.power+1);
        buyer.purse=Math.min(300,buyer.purse+inherited);
        if(buyer.ally===t.name)delete buyer.ally;
        delete t.ally;
        const p = t.prospect;
        const m = p ? this.prospectUnit(p,true) :
          this.makeVeteran(['archer','rogue','mage'][i%3],this.veteranLevel(),Stats.rng(Stats.mix(i,s.day,41)),{gv:80});
        Object.assign(m,{formerGuild:t.name,until:s.day+2,formerBirth:p?.birthYear ?? s.day-28});
        l.refugees.push(m);
        const [style,label] = [['rush','돌격'],['guard','호위'],['focus','집중 공격']][i%3];
        if (this.battleMode()) l.books.push({key:i+'-'+t.generation,guild:t.name,style,label,until:s.day+2});
        const news = t.name+(insolvent?' 파산':' 몰락')+' · 주력은 '+buyer.name+'에 합류, '+m.name+' 영입 가능';
        this.rememberGuild('경쟁단',news);
        this.log(news+' · 용병단 탭에서 '+m.until+'년까지 확인하세요.','event');
        t.power = 4;
        t.pact = 0;
        t.bond = Math.trunc(t.bond/2);
        delete t.prospect;
      }
      if (age>=58 || fallen || defeat) {
        const old = t.chief;
        (t.line??=[]).unshift({name:old,from:t.since||1,to:s.day,end:defeat?'사임':fallen?'전사':'은퇴'});
        t.line.length=Math.min(12,t.line.length);t.since=s.day;
        t.generation++;
        const deputy=[...t.roster].filter(m=>s.day-m.born<54).sort((a,b)=>b.level-a.level)[0];
        const heir = [t.successor,t.prospect].filter(x=>x && s.day-x.birthYear<58).sort((a,b)=>b.level-a.level)[0];
        if (!heir && deputy) this.noteRival(t,deputy.name+' 대장 승진');
        t.chief = heir?.name || deputy?.name || ['세린','카일','이솔','로안','레아','단테'][(i*2+t.generation)%6];
        t.born = heir?.birthYear ?? deputy?.born ?? s.day-30;
        t.formerChief=heir?.former || (!heir && deputy?.former) || null;
        delete t.successor;
        delete t.prospect;
        this.rememberGuild('경쟁단',t.name+' · '+old+(defeat?' 사임':fallen?' 전사':' 은퇴')+' → '+t.generation+'대 '+t.chief);
      }
    });
    if (s.day>=6 && s.day%3===0) {
      const candidates = teams.map((t,i)=>i).filter(i=>teams[i].power>=6);
      const team = candidates.length ? candidates[(s.day/3)%candidates.length] : null;
      const m = s.mercs.filter(x=>this.canTransfer(x)).sort((a,b)=>b.level-a.level)[0];
      if (team!=null && m) {
        l.transfer = {year:s.day,team,id:m.id,fee:Math.ceil(this.hireCost(m)*1.4)};
        this.log(teams[team].name+'에서 '+m.name+'의 이적을 제안했습니다. 용병단 탭에서 올해 안에 결정할 수 있습니다.');
      }
    }
  },
  personalStory(m) {
    if (m.journey) return m.journey;
    const k = Stats.mix(m.id, this.state.unitSalt || 0, 0x4a31);
    const named = m.cap || m.hero || m.hcls;
    const region = m.origin || (m.cap && CAPTAINS[m.cap]?.chapters ? this.capScoutRegion(m.cap) : null);
    const home = this.scoutRegionName(region) || (named ? '미상' : PROVINCES[PROVINCE_KEYS[k%PROVINCE_KEYS.length]].name);
    return m.journey = { home, goal:['첫 세 번의 승리','동료와 함께 5번 승리','보스 토벌'][k%3], progress:0, need:[3,5,1][k%3] };
  },
  finishStories(c,won,people,dead,report) {
    for (const m of people) {
      const j = this.personalStory(m);
      if (won && j.grudge?.province===c.province) {
        const text = j.grudge.name+'의 원한을 풀었다';
        this.careerEvent(m,text);
        this.changeMorale(m,10);
        report.notes.push(m.name+' · '+text+' · 사기 +10');
        delete j.grudge;
      }
      if (dead.length) {
        j.grudge = {name:dead[0].name,province:c.province};
        this.careerEvent(m,dead[0].name+'을 잃다 · '+PROVINCES[c.province].name);
      }
      const success = j.need===1 ? c.boss : j.need===5 ? people.some(x=>x!==m && x.companyId===m.companyId) : true;
      if (!won || !success || j.done) continue;
      if (++j.progress>=j.need) {
        j.done = this.state.day;
        this.changeMorale(m,12);
        const title = m.name+' · '+j.goal+' 달성';
        this.careerEvent(m,title);
        this.rememberGuild('인물',title);
        report.notes.push(title+' · 사기 +12');
      }
    }
  },
  markHeirlooms(m,end) {
    for (const [slot,it] of Object.entries(m.equip)) {
      if (!it || slot==='sig' || it.loan) continue;
      const history = it.lineage ??= [];
      if (history.some(x=>x.id===m.id)) continue;
      history.push({id:m.id,name:m.name,year:this.state.day,end});
      if (history.length>6) history.splice(1,1);
      if (end==='전사' || m.quests>=10 || m.journey?.done) {
        const stat = Object.keys(it.bonus)[0];
        if (stat && (it.legacyRank||0)<3) {
          it.bonus[stat]++;
          if (it.base0) it.base0[stat]++;
          it.legacyRank = (it.legacyRank||0)+1;
        }
      }
      this.rememberGuild('유산',m.name+'의 '+it.name+' · '+end+' 후 창고 보관');
    }
  },
  heirloomText(it) {
    return it?.lineage?.length ? (it.crest?this.crestText(it)+' · ':'')+'유산 '+(it.legacyRank||0)+'/3 · '+it.lineage.map(x=>x.name+'('+x.year+'년 '+x.end+')').join(' → ') : '';
  },
  localDanger(p) {
    return this.yearTurns ? this.state.ledger?.lands[p]?.danger || 0 : 0;
  },
  updateLand(p,delta) {
    const s = this.state, l = s.ledger;
    const a = l.lands[p] ??= {danger:0,last:s.day};
    const before = a.danger;
    a.danger = clamp(before+delta,0,5);
    a.last = s.day;
    if (before<4 && a.danger>=4) this.rememberGuild('영지',PROVINCES[p].name+' 황폐화');
    if (before>0 && !a.danger) this.rememberGuild('영지',PROVINCES[p].name+' 안정 회복');
    return a.danger;
  },
  regionalResult(c,won,report) {
    const s = this.state, l = s.ledger;
    if (c.follow?.arc) return this.finishArc(c,won,report);
    if (c.boss || c.final || c.campaign) {
      this.rememberGuild('전역',c.title+(won?' 승리':' 패배'));
      if (won && c.boss) this.updateLand(c.province,-5);
      return;
    }
    if (!this.localEventContract(c) || c.relief || c.nearHome || c.lm || c.capPity) return;
    const p = c.province;
    const danger = this.updateLand(p,won ? (c.follow ? -3 : -1) : 2);
    if (c.follow || danger) report.notes.push(PROVINCES[p].name+' · 위험도 '+danger+'/5');
    if (c.follow) {
      this.rememberGuild('영지',c.title+(won?' 완수':' 실패'));
      if (won && c.follow.stage!=='search' && this.offerArc(p,c.level,c.title))
        report.notes.push('지역 사건이 열렸습니다. 의뢰 탭에서 다음 작전을 선택하세요.');
      // 수색에 성공하면 실종자를 습격한 무리까지 추적할 수 있다.
      if (!won || c.follow.stage!=='search') return;
    } else {
      if (s.day<6 || l.chainYear===s.day || (won && c.type!=='explore' && !danger)) return;
      if (s.contracts.some(x=>x.follow && x.province===p)) return;
      l.chainYear = s.day;
    }
    const next = this.makeContract({type:won?'hunt':'explore',province:p,issuer:'locals',level:Math.min(14,c.level+(won?1:0))});
    next.follow = {source:c.title,year:s.day,stage:won?'nest':'search'};
    next.title = PROVINCES[p].name+(won?' · 발견한 둥지 소탕':' · 실종자 수색');
    next.reward = Math.round(next.reward*1.25);
    this.priceInstantJob(next);
    next.expires = s.day+2;
    s.contracts.unshift(next);
    report.notes.push('후속 의뢰 · '+next.title+' ('+next.expires+'년까지)');
    this.rememberGuild('영지',c.title+' → '+next.title);
  },
  guildWorldSnapshot() {
    const s = this.state;
    return { factions:this.aliveFactions(), wars:s.wars.map(w=>[w.a,w.b].sort().join('|')) };
  },
  guildYearEnd(before) {
    const s = this.state, l = s.ledger;
    if (!l || l.year>=s.day) return;
    l.year = s.day;
    this.runExpeditions();
    this.rivalTurn();
    this.renewRivals();
    this.annualCourse();
    this.landYear();
    this.eraYear();
    this.commandYear();
    this.bandYear();
    this.officeYear();
    this.rivalDiplomacy();
    this.districtYear();
    const now = this.guildWorldSnapshot();
    l.world = now;
    for (const f of before.factions) if (!now.factions.includes(f)) this.rememberGuild('전역',FACTIONS[f].name+' 멸망');
    for (const k of new Set([...now.wars,...before.wars])) {
      if (now.wars.includes(k)===before.wars.includes(k)) continue;
      this.rememberGuild('전역',k.split('|').map(f=>FACTIONS[f].name).join(' · ')+(now.wars.includes(k)?' 개전':' 종전'));
    }
    for (const a of s.alumni||[]) if (a.end==='은퇴' && a.journey && s.day-a.day===3 && !a.after) {
      a.after = a.journey.home+'에서 '+a.duty+' 경험을 담은 기록을 보내왔다.';
      this.rememberGuild('인물',a.name+' · '+a.after);
      s.herbs++;
      this.log(a.name+'의 은퇴 소식과 함께 약초 1개가 도착했습니다.');
    }
    if (s.day<=5) return;
    for (const [p,a] of Object.entries(l.lands)) {
      if (a.danger && !(a.safe>=s.day) && s.day-a.last>=2) this.updateLand(p,1);
    }
    for (const c of s.contracts) {
      if (c.expires===s.day-1 && this.localEventContract(c) && !c.relief && !c.nearHome && !c.capPity && !c.lm)
        this.updateLand(c.province,c.follow?2:1);
    }
    // 최근에 수복 의뢰를 받은 곳은 뒤로 보내 다른 지역에도 기회를 준다.
    const order = Object.entries(l.lands).sort(([,a],[,b])=>(a.offered||0)-(b.offered||0));
    for (const [p,a] of order) {
      if (a.danger<4 || !this.provinceOpen(p) || s.contracts.some(c=>c.province===p && c.expires>=s.day && this.localEventContract(c)) ||
          s.missions.some(m=>m.contract.province===p)) continue;
      const c = this.makeContract({type:'hunt',province:p,issuer:'locals'});
      a.offered = s.day;
      c.title = PROVINCES[p].name+' · 황폐지 수복';
      c.follow = {source:'몬스터 번식',year:s.day};
      this.priceInstantJob(c);
      s.contracts.unshift(c);
      break;
    }
  }
});

// 단장 개인 기록은 길드 방침과 별개다. 기존 저장은 집무실에서 출신을 정한 뒤 시작한다.
Object.assign(Game,{
  directorOrigins:{
    officer:['퇴역 장교','command','warrior'], noble:['몰락 귀족','speech','cleric'],
    merchant:['상단 출신','finance','rogue'], veteran:['전직 용병','trust','warrior'],
    scholar:['학자','eye','mage'], pioneer:['개척민','supply','archer']
  },
  directorSkills:{
    command:['통솔','다부대·전쟁 승리','다부대 명령 수용 +5%p'],
    finance:['경영','흑자·지부 운영','지부 관리비 −8%'],
    speech:['교섭','교섭·중재','평판 획득 +10%'],
    eye:['안목','영입·특별 훈련','지원자 등급 범위 축소·특성 공개'],
    trust:['인망','장기근속·은퇴','사기 손실 −10%·면담 효과 +10%'],
    supply:['병참','원정·전선 보급','원정비·보급비 −8%']
  },
  directorTraits:{
    veteran:['백전노장','다부대 승리 12회','다부대 패전 사기 손실 −20%'],
    talent:['인재 수집가','잠재력 90 이상 5명 영입','지원자 10%가 잠재력 두 번 중 높은 값 사용'],
    envoy:['불패의 협상가','중재 성공 3회','적대 평판 회복 +20%'],
    iron:['철혈의 단장','전사자 5명','전사 충격 −30% · 면담 효과 −20%'],
    frugal:['구두쇠','포상 없이 8년 연속 흑자','지부 관리비 −4% · 매년 사기 −2'],
    shield:['대륙의 방패','방위 구역 10회 사수','재앙 보급비 −5% · 방위대 방어력 +5%']
  },
  directorOrders:{
    draft:['긴급 충원',200,'숙소에 신병 1명 즉시 영입'],
    train:['특별 훈련',350,'대기 인원 다음 레벨 경험치 20% 지급'],
    reinforce:['전선 집중 지원',500,'보급한 전선 한 곳 장악도 +20'],
    award:['특별 포상',300,'전원 사기 +10'],
    envoy:['외교 사절',250,'선택한 세력 평판 기본 +5']
  },
  director(){return this.yearTurns?this.state?.ledger?.director:null;},
  directorSkill(key){return this.director()?.skills[key]||0;},
  directorHas(key){return !!this.director()?.traits.includes(key);},
  directorBoost(key,max){return Math.round(this.directorSkill(key)*max/100);},
  directorCost(cost,key){
    const cut=key==='finance'?this.directorBoost(key,8)+(this.directorHas('frugal')?4:0):
      this.directorBoost('supply',8)+(key==='front'&&this.directorHas('shield')?5:0);
    return Math.round(cost*(100-cut)/100);
  },
  beginDirector(origin,name){
    const s=this.state;
    if(!this.yearTurns||!s.ledger||s.over||this.director()||!Object.hasOwn(this.directorOrigins,origin))return false;
    const [,focus,cls]=this.directorOrigins[origin];
    const skills=Object.fromEntries(Object.keys(this.directorSkills).map(k=>[k,k===focus?30:5]));
    s.ledger.director={name:String(name||'').trim().slice(0,14)||'에린',origin,skills,
      look:{cls,uniform:1,skin:'#e9bf91',hair:'#51382c'},born:s.day-30,since:s.day,
      generation:1,traits:[],counts:{},growth:{},history:[],legacy:{}};
    this.rememberGuild('단장',this.director().name+' 취임 · '+this.directorOrigins[origin][0]);
    return true;
  },
  directorLearn(key,amount=1,feat=null){
    const d=this.director();
    if(!d)return;
    // 즉시 의뢰 반복으로 한 해에 모든 능력이 완성되는 것을 막는다.
    const gain=Math.min(amount,4-(d.growth[key]||0),100-d.skills[key]);
    d.skills[key]+=gain;
    d.growth[key]=(d.growth[key]||0)+gain;
    if(!feat)return;
    const count=d.counts[feat]=(d.counts[feat]||0)+1;
    const thresholds={veteran:12,talent:5,envoy:3,iron:5,frugal:8,shield:10};
    if(count<thresholds[feat]||d.traits.includes(feat)||d.traits.length>=3)return;
    d.traits.push(feat);
    const text=d.name+' · '+this.directorTraits[feat][0]+' 특성 획득';
    this.rememberGuild('단장',text);
    this.log(text,'event');
  },
  directorYear(a){
    const d=this.director(),s=this.state;
    if(!d)return;
    const profit=a.closing>a.opening;
    if(!profit||d.award===a.year)d.counts.frugal=0;
    this.directorLearn('finance',Number(profit)+Number(this.guildPosts().length>1),profit&&d.award!==a.year?'frugal':null);
    if(s.mercs.some(m=>s.day-s.enlisted?.[m.id]>=5))this.directorLearn('trust');
    if(this.directorHas('frugal'))for(const m of s.mercs)this.changeMorale(m,-2);
    d.growth={};
    if(d.heir==='family'&&s.day-d.since>=50&&(s.day-d.since-10)%40===0)delete d.heir;
    if(s.day-d.since===10||(s.day-d.since>10&&s.day-d.born===65))this.log('단장 집무실에서 가문 후계자나 내부 인사에게 지휘권을 넘길 수 있습니다.','event');
  },
  directorOrderBlock(key,target){
    const d=this.director(),s=this.state,o=this.directorOrders[key];
    if(!d||s.over||!Object.hasOwn(this.directorOrders,key))return '지시 불가';
    if(d.orderYear===s.day)return '올해 지시 완료';
    if(s.gold<o[1])return '금화 부족';
    if(key==='draft'&&this.bedsUsed()>=this.capacity())return '숙소 부족';
    if(key==='train'&&!s.mercs.some(m=>m.status==='idle'&&!this.atCap(m)))return '훈련 대상 없음';
    if(key==='reinforce'&&!this.supplyLines().some(l=>l.p===target&&l.paid&&s.provinces[l.p].control<100))return '보급 완료한 손상 전선 필요';
    if(key==='envoy'&&(!FACTION_KEYS.includes(target)||!(this.standingAfter(target,5,false)>this.standing(target))))return '교섭 대상 없음';
    return '';
  },
  directorOrder(key,target){
    if(this.directorOrderBlock(key,target))return false;
    const s=this.state,d=this.director(),[label,cost]=this.directorOrders[key];
    d.orderYear=s.day;
    s.gold-=cost;
    if(s.accounts)s.accounts.director=cost;
    let detail='';
    if(key==='draft'){
      const m=this.makeUnit('warrior',1,Math.random,this.rollNatureWith(Math.random));
      this.enlist(m);detail=m.name;
    }else if(key==='train'){
      for(const m of s.mercs)if(m.status==='idle'&&!this.atCap(m))this.gainExp(m,Math.ceil(this.expToNext(m)*.2),undefined,'training');
      this.directorLearn('eye',2);
    }else if(key==='reinforce'){
      this.changeControl(target,20);detail=PROVINCES[target].name;
      this.directorLearn('supply');
    }else if(key==='award'){
      d.award=s.day;
      for(const m of s.mercs)this.changeMorale(m,10);
      this.directorLearn('trust');
    }else{
      this.changeStanding(target,5,[],false);detail=FACTIONS[target].name;
      this.directorLearn('speech',2);
    }
    const text=d.name+' · '+label+' '+detail+' −'+cost+'금';
    this.log(text,'good');this.rememberGuild('단장',text);
    this.saveManagement();
    return true;
  },
  directorCandidates(){
    const d=this.director(),s=this.state;
    if(!d)return [];
    // 미성년인 가문 후보는 재임 10년째 성년이 된다. 장기 재임 시 다음 세대 친족이 이어받는다.
    const tenure=s.day-d.since,branch=Math.max(0,Math.floor((tenure-10)/40));
    const list=[{id:'family',name:['리안','세린','에단','로엔','유나','엘린'][(d.generation+branch)%6],
      origin:d.origin,age:10+tenure-40*branch,route:'가문'}];
    const add=(m,id,age,captain,route)=>{
      if(id==null||age==null||age>69||age<35||d.history.some(h=>h.member===id)||d.member===id)return;
      const traits=m.directorTraits||this.traitsOf(m);
      const origin=traits.includes('genius')?'scholar':traits.includes('loyal')?'veteran':
        traits.includes('scout')?'pioneer':captain?'officer':'veteran';
      list.push({id:String(id),member:id,name:m.name,age,route,origin,heroKey:m.heroKey||m.hero,company:this.company(m.companyId)?.name,look:m.look,level:m.level,quests:m.quests||0,
        specialty:traits.find(k=>['genius','loyal','scout'].includes(k))});
    };
    for(const m of s.mercs)if(this.isCaptain(m)&&!this.retirementBlock(m))add(m,m.id,this.ageOf(m),true,'현역 대장');
    for(const a of s.alumni||[])if(a.end==='은퇴'&&!a.directed&&a.age!=null)
      add(a,a.memberId,a.age+s.day-a.day,a.duty==='고문','은퇴자');
    return list;
  },
  directorSuccessor(id){
    const d=this.director(),s=this.state,c=this.directorCandidates().find(x=>x.id===id);
    if(!c)return null;
    const family=id==='family',legacy={},skills={};
    for(const [k,v] of Object.entries(d.skills)){
      legacy[k]=Math.max(d.legacy[k]||0,Math.floor(v*.2));
      const base=legacy[k]+Math.floor(v*(family ? .35 : .1));
      const training=k===this.directorOrigins[c.origin][1]?(family?10:Math.min(40,10+c.level)):0;
      skills[k]=Math.min(100,base+training+(!family&&k==='command'?Math.min(15,Math.floor(c.quests/5)):0));
    }
    return {...c,skills,legacy};
  },
  nameDirectorHeir(id){
    const d=this.director();
    if(this.state.over||!this.directorSuccessor(id))return false;
    d.heir=id;this.saveManagement();return true;
  },
  handoverDirector(id){
    const d=this.director(),s=this.state;
    if(!d||s.over||s.day-d.since<10||d.heir!==id)return false;
    const c=this.directorSuccessor(id);
    if(!c)return false;
    if(c.route==='현역 대장'&&!this.retire(c.member,true))return false;
    if(c.member!=null){
      const a=s.alumni.find(a=>a.memberId===c.member);
      a.directed=true;a.duty='단장';
    }
    if(d.member!=null){
      const former=s.alumni.find(a=>a.memberId===d.member);
      if(former)former.duty='전임 단장';
    }
    const history=d.history.concat({name:d.name,member:d.member,since:d.since,end:s.day,traits:d.traits,skills:d.skills});
    s.ledger.director={name:c.name,member:c.member,heroKey:c.heroKey,origin:c.origin,route:c.route,look:c.look||
      {cls:this.directorOrigins[c.origin][2],uniform:d.generation%3,skin:'#e9bf91',hair:'#51382c'},
      born:s.day-c.age,since:s.day,generation:d.generation+1,traits:[],skills:c.skills,
      legacy:c.legacy,counts:{},growth:{},history,orderYear:d.orderYear};
    const text=d.name+' → '+c.name+' · '+c.route+' 승계';
    this.rememberGuild('단장',text);this.log(text,'good');
    this.saveManagement();return true;
  }
});
