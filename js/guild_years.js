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
