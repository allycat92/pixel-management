'use strict';

// 연 단위 게임의 선택과 후속 사건. UI에서 조회할 때에는 난수를 굴리거나 저장을 변경하지 않는다.
const GUILD_TALES = {
  warrior:['무너진 성문','내가 마지막으로 지나온 문을 다시 지키고 싶습니다.',
    ['파수대장','퇴로를 지켜 전우들을 모두 집으로 돌려보냈다.','hold'],
    ['선봉장','쓰러진 깃발을 다시 세우고 다음 부대를 이끌었다.','hunt']],
  rogue:['빈 이름표','예전 길잡이가 남긴 지도에 길 하나가 빠져 있습니다.',
    ['길잡이','지워진 오솔길을 찾아 사람들이 다니는 길로 이었다.','scout'],
    ['추적자','길을 지운 범인을 찾아 잃어버린 물자를 되찾았다.','hunt']],
  archer:['봉화가 끊긴 밤','마지막 봉화가 왜 꺼졌는지 직접 확인하고 싶습니다.',
    ['망루지기','폐허에 새 봉화를 세우고 초병들에게 신호를 전수했다.','scout'],
    ['호위대장','등불을 들고 뒤처진 피난민들 곁을 지켰다.','hold']],
  mage:['두 갈래의 주문','스승의 수첩에는 서로 다른 결말이 적혀 있었습니다.',
    ['봉인술사','괴물이 사라진 자리에서 불안한 마력을 잠재웠다.','hunt'],
    ['기록관','동료들이 본 현상을 모아 스승의 가설을 바로잡았다.','team']],
  cleric:['이름 없는 병상','빈 침상이 하나 생겼습니다. 누구를 먼저 돌볼까요?',
    ['구호사','전장에서 살아 돌아온 이들로 작은 구호소를 열었다.','hold'],
    ['순례자','동료들과 먼 곳을 다니며 잊힌 약초를 다시 길렀다.','team']]
};
const GUILD_TRIALS = {
  hold:['전원 생환 승리','함께 출격한 단원의 사기 +2'],
  hunt:['소탕 또는 보스전 승리','몬스터 의뢰에서 본인 공격력 +6%'],
  scout:['조사·마법·정찰 성공','조사·마법 의뢰 성공 시 +12금'],
  team:['같은 부대 동료와 승리','승리 시 같은 부대 동료와 친밀도 +2']
};
const GUILD_SCHOOLS = {
  academy:[['장학금','매년 가장 낮은 레벨의 대기 단원 2명에게 다음 레벨 경험치의 30% 지급'],
    ['야전 강의','동일 부대의 최고 레벨보다 낮은 단원의 의뢰 경험치 +25%']],
  corps:[['보급대','직속 2부대 이상으로 승리하면 보수 +15%'],
    ['의무대','매년 부상자 중 치료가 가장 오래 걸리는 1명의 남은 부상량 −2']],
  elite:[['결사대','직속 단독 출격 시 체력 +12%'],['현상금 사냥꾼','직속 단독 보스·전쟁 승리 시 +80금']],
  arcane:[['마력 증폭','마법사·사제의 공격력과 치유 기준치 추가 +8%'],
    ['약제 연구','매년 약초 2개 지급, 마법 의뢰 성공 시 약초 1개 추가']]
};
const GUILD_REGIONS = {
  plains:['밀밭의 발자국','밤마다 곡물 창고가 비어 간다.','울타리 너머의 굴','곡물 마차 호위','공동 창고 재건','들판'],
  forest:['나무에 새긴 표식','나무꾼들이 같은 공터로 되돌아온다.','가시덩굴의 심장','길 잃은 벌목대','숲길 이정표 설치','숲'],
  swamp:['물에 뜬 종소리','우물에서 검은 거품이 솟는다.','독을 품은 수원','뱃사공 구출','마을 우물 정화','늪'],
  coast:['썰물에 나타난 배','무인선에서 등대지기의 일지가 발견됐다.','해식동굴의 포식자','실종 선원 구조','등대 재점등','갯벌'],
  desert:['모래 아래의 길','대상들이 두 번째 오아시스에서 자취를 감췄다.','모래 폭풍의 눈','대상 행렬 수색','옛 수로 개통','모래언덕'],
  mountain:['잿빛 갱도','산 아래로 뜨거운 광석이 굴러온다.','불길 속의 산란장','고립된 광부들','갱도 버팀목 보강','화산'],
  holy:['깨진 종탑','무너진 제단 아래에서 꺼지지 않는 불빛이 보인다.','지하 성소의 그림자','순례단 귀환','종탑의 봉인 복원','성소'],
  frost:['눈에 묻힌 편지','배달되지 않은 편지가 얼어붙은 강에 흩어져 있다.','빙하 속의 울음','설원 우편대 수색','산장 난로 복구','설원']
};
const GUILD_WORKS = {
  watch:['순찰로',45,1,'위험 −1, 3년간 자연 증가·유입 차단'],
  clinic:['구호소',90,2,'약초 1개 추가 필요 · 위험 −3, 4년간 매년 약초 1개'],
  haven:['정착지',140,3,'위험 1 이하에서 시작 · 6년간 매년 35금, 위험 3 이상 시 중단']
};
Object.assign(Game,{
  tales:GUILD_TALES, trials:GUILD_TRIALS, schools:GUILD_SCHOOLS, habitats:GUILD_REGIONS, landWorks:GUILD_WORKS,
  initChapters() {
    const s=this.state, l=s.ledger;
    l.courses ??= {};
    l.arcs ??= [];
    l.volumes ??= [];
    l.starred ??= [];
    l.serial ??= 0;
    l.roll ??= [];
    for (const e of [...l.entries].reverse()) e.id ??= ++l.serial;
    s.rivalry.teams.forEach((t,i)=>{
      if (t.roster) return;
      t.roster = [
        [['하진','warrior'],['유나','archer'],['이든','cleric']],
        [['모린','rogue'],['루카','archer'],['리안','warrior']],
        [['로제','mage'],['나엘','cleric'],['카린','rogue']]
      ][i].map(([name,cls],n)=>({name,cls,born:s.day-22-n*5,level:2+n,wins:0}));
      t.purse=120;
      t.records=[];
      this.rivalPlan(t,i);
    });
  },
  noteRival(t,text) {
    t.records.unshift({year:this.state.day,text});
    t.records.length=Math.min(t.records.length,10);
  },
  rivalPlan(t,i) {
    const s=this.state;
    const places=PROVINCE_KEYS.filter(p=>this.provinceOpen(p));
    const p=places.length ? places[Stats.mix(s.day,i,t.generation)%places.length] : PROVINCE_KEYS[0];
    const task=t.purse<45 ? 'escort' : t.roster.some(m=>m.level<4) && (s.day+i)%3===0 ? 'drill' : t.specialty;
    t.plan={year:s.day,p,task,need:Math.min(85,38+PROVINCES[p].tier*6+this.localDanger(p)*4)};
  },
  rivalOrders:{
    escort:['상단 호위','활동 자금 65금 확보'],
    drill:['신병 훈련','35금을 써서 가장 낮은 레벨의 대원 육성'],
    hunt:['괴물 사냥','성공하면 영지 위험 감소'],
    explore:['옛길 조사','성공하면 다음 원정 성공률 +12%p'],
    magic:['마력 회수','성공하면 추가 자금 확보']
  },
  rivalOdds(t) {
    const level=t.roster.reduce((v,m)=>v+m.level,0);
    return clamp(81-t.plan.need+t.power*3+Math.floor(level/3)+(t.camp||0)*2+t.roster.reduce((v,m)=>v+(m.gear||0),0)+(t.scouted?12:0)+(t.plan.backed?18:0),12,95);
  },
  partnerTrip(i,year) {
    const s=this.state,t=s.rivalry?.teams[i],q=t?.plan;
    if (!this.yearTurns || s.over || !q || q.year!==year || s.day!==year || q.backed ||
        q.task==='escort' || q.task==='drill' || s.gold<35 || s.ledger.partnerYear===year) return false;
    s.ledger.partnerYear=year;
    s.gold-=35;
    q.backed=true;
    this.noteRival(t,'우리 길드와 공동 원정 계약');
    this.saveManagement();
    return true;
  },
  runExpeditions() {
    const s=this.state;
    s.rivalry.teams.forEach((t,i)=>{
      const q=t.plan;
      if (!q || q.year>=s.day) return;
      const [name]=this.rivalOrders[q.task];
      let note=PROVINCES[q.p].name+' · '+name;
      const junior=[...t.roster].sort((a,b)=>a.level-b.level)[0];
      if (q.task==='escort') t.purse+=65;
      else if (q.task==='drill') { t.purse-=35; junior.level++; note+=' · '+junior.name+' 성장'; }
      else {
        const success=Stats.mix(s.unitSalt||0,i,q.year,t.generation)%100<this.rivalOdds(t);
        t.scouted=success && q.task==='explore';
        t.purse+=success ? (q.task==='magic'?55:25) : -40;
        note+=success?' 성공':' 실패';
        if (success) {
          for (const m of t.roster) { if (++m.wins%3===0) m.level=Math.min(30,m.level+1); }
          if (s.day>5 && q.task==='hunt' && this.localDanger(q.p)) this.updateLand(q.p,-1);
        }
        if (q.backed) {
          t.bond=Math.min(5,t.bond+1);
          if (success) s.gold+=70;
          const news=t.name+' · '+note+' · 신뢰 +1'+(success?' · 70금 수령':'');
          this.rememberGuild('경쟁단',news);
          this.log(news,'event');
        }
        this.rivalBudget(t,i,success);
        if (t.power>1 && !success && t.purse<40) t.power--;
        if (success && t.power>1 && t.purse>=200) { t.purse-=100; t.power=Math.min(10,t.power+1); }
      }
      this.noteRival(t,note);
      t.purse=clamp(t.purse,0,300);
    });
  },
  replaceRival(t,i,n) {
    const s=this.state, old=t.roster[n];
    const names=['르네','로빈','제스','시아','모건','가온','하람','루카','벨','이솔','라온','지오'];
    const pos=Stats.mix(s.day,i,n)%names.length;
    const name=names.slice(pos).concat(names.slice(0,pos)).find(x=>x!==t.chief && !t.roster.some(m=>m.name===x));
    t.roster[n]={name,cls:old.cls,born:s.day-20,level:2,wins:0};
    this.noteRival(t,(old.name?old.name+'의 자리 → ':'')+name+' 입단');
  },
  renewRivals() {
    const s=this.state;
    s.rivalry.teams.forEach((t,i)=>{
      t.roster.forEach((m,n)=>{ if (s.day-m.born>=54 || m.name===t.chief) this.replaceRival(t,i,n); });
      this.rivalPlan(t,i);
    });
  },
  taleOf(m) { return this.tales[m.journey?.calling || m.cls] || this.tales.warrior; },
  chooseTale(id,route) {
    const s=this.state,m=s.mercs.find(x=>x.id===id),j=m?.journey;
    if (!this.yearTurns || s.over || !j || j.route || m.status!=='idle' || ![2,3].includes(route)) return false;
    j.calling=m.cls;
    j.route=route;
    j.count=0;
    j.began=s.day;
    this.careerEvent(m,this.taleOf(m)[0]+' · '+this.taleOf(m)[route][0]+'의 길');
    this.saveManagement();
    return true;
  },
  taleSkill(m) { return m.journey?.title ? this.taleOf(m)[m.journey.route][2] : null; },
  advanceTales(c,won,people,dead,report) {
    for (const m of people) {
      const j=m.journey;
      if (!j?.route || j.title || !won) continue;
      const [title,ending,key]=this.taleOf(m)[j.route];
      const mates=people.filter(x=>x!==m && x.companyId===m.companyId);
      const fits={hold:!dead.length && mates.length,hunt:c.type==='hunt'||c.boss,scout:['explore','magic'].includes(c.type),team:mates.length};
      if (!fits[key]) continue;
      j.count++;
      if (j.count===2) {
        j.companion=mates[0]?.name;
        const text=j.companion ? j.companion+josa(j.companion,'과','와')+' 약속을 나눴다. 다음 성공 때 '+title+'의 길을 마친다.' : title+'의 길에 마지막 과제만 남았다.';
        this.careerEvent(m,text);
        report.notes.push(m.name+' · '+text);
      }
      if (j.count>=3) {
        j.title=title; j.finished=this.state.day;
        this.careerEvent(m,ending);
        this.rememberGuild('인물',m.name+' · '+title+' · '+ending);
        report.notes.push(m.name+' · '+title+' 달성 · '+this.trials[key][1]);
      }
    }
  },
  // 같은 지역에서 진행하는 여러 의뢰를 하나의 사건으로 묶는다.
  offerArc(p,level,source) {
    const s=this.state,l=s.ledger;
    if (s.day<6 || l.arcs.length>=3 || l.arcs.some(a=>a.p===p) || !this.provinceOpen(p)) return;
    const a={id:++l.serial,p,level:clamp(level,1,14),source,step:0,until:s.day+3};
    l.arcs.push(a);
    this.rememberGuild('영지',PROVINCES[p].name+' · '+this.arcText(a)[0]+' 단서 발견');
    return a;
  },
  arcText(a) { return this.habitats[PROVINCES[a.p].terrain] || this.habitats.plains; },
  arcOptions(a) {
    const t=this.arcText(a);
    if (a.step===0) return [
      ['pursue',t[2],'hunt',1,'높은 보수 · 승리 시 다음 의뢰 요구 전력 −15%'],
      ['rescue',t[3],'explore',0,'생존자 수색 · 승리 시 약초 2개와 위험 −1']];
    if (a.step===1) return [
      ['seal',t[4],'magic',0,'복구 · 위험 해소와 순찰로 4년'],
      ['raid',t[5]+' 우두머리 소탕','hunt',2,'결전 · 보수 2배와 길드 연구 진척 +2']];
    return [['recover','남겨진 사람들 구출','explore',-1,'마지막 기회 · 위험 −2, 약초 1개']];
  },
  startArc(id,key) {
    const s=this.state,a=s.ledger?.arcs.find(x=>x.id===id);
    if (!this.yearTurns || s.over || !a || a.card || s.day>a.until || !this.provinceOpen(a.p)) return false;
    const choice=this.arcOptions(a).find(x=>x[0]===key);
    if (!choice) return false;
    const c=this.makeContract({province:a.p,issuer:'locals',type:choice[2],level:clamp(a.level+choice[3],1,14)});
    c.title=PROVINCES[a.p].name+' · '+choice[1];
    c.reward=Math.round(c.reward*(key==='raid'?2:key==='pursue'?1.5:1));
    if (a.step===1 && a.first==='pursue') c.req=Math.max(1,Math.round(c.req*0.85));
    c.follow={stage:'chapter',source:this.arcText(a)[0],arc:id,key,year:s.day,detail:choice[4]};
    c.expires=a.until=s.day+2;
    a.card=c.id;
    s.contracts.unshift(c);
    this.rememberGuild('영지',a.source+' → '+c.title);
    this.saveManagement();
    return true;
  },
  finishArc(c,won,report) {
    const s=this.state,l=s.ledger,a=l.arcs.find(x=>x.id===c.follow.arc && x.card===c.id);
    if (!a) return;
    const k=c.follow.key, p=a.p;
    const danger=this.updateLand(p,!won?2:k==='seal'?-5:k==='pursue'?0:k==='rescue'?-1:-2);
    const area=l.lands[p];
    if (won && k==='seal') area.safe=Math.max(area.safe||0,s.day+4);
    if (won && k==='raid') this.earnCourse(2);
    if (won && (k==='rescue'||k==='recover')) s.herbs+=k==='rescue'?2:1;
    const line=c.title+(won?' 완수':' 실패')+' · 위험 '+danger+'/5';
    this.rememberGuild('영지',line);
    report.notes.push(line);
    delete a.card;
    if (won && a.step===0) { a.first=k; a.step=1; }
    else if (!won && a.step!==2) a.step=2;
    else {
      l.arcs.splice(l.arcs.indexOf(a),1);
      if (won) {
        l.cleared=(l.cleared||0)+1;
        if (k!=='recover') {
          area.boon=s.day+4;
          const [name,benefit]=this.regionalBoon(p);
          report.notes.push(name+' · '+benefit+' · '+area.boon+'년까지');
          this.rememberGuild('영지',PROVINCES[p].name+' · '+name+' 재개');
        }
      }
      report.notes.push(this.arcText(a)[0]+' 종결');
      return;
    }
    a.until=s.day+3;
    report.notes.push('의뢰 탭에서 다음 행동 선택 · '+a.until+'년까지');
  },
  // 유산은 한 번 새긴 문양에 맞춰 성장한다. 소유자가 바뀌어도 누적 전적은 유지한다.
  crests:{
    shelter:['귀환의 매듭','전원 생환 승리','체력',5],
    trail:['길잡이의 별','조사·마법 승리','판단 확률',3],
    hunt:['수호자의 눈','괴물 의뢰 승리','공격력',4]
  },
  engrave(id,key) {
    const s=this.state,it=s.inventory.find(x=>x.id===id);
    if (!this.yearTurns || !this.battleMode() || s.over || !it?.lineage?.length || it.crest ||
        it.loan || !Object.hasOwn(this.crests,key) || s.gold<60) return false;
    s.gold-=60;
    it.crest={key,wins:0,rank:1};
    this.rememberGuild('유산',it.name+' · '+this.crests[key][0]+' 각인');
    this.saveManagement();
    return true;
  },
  crestText(it) {
    const b=it?.crest;
    if (!b) return '';
    const [title,goal,stat,n]=this.crests[b.key];
    return title+' '+b.rank+'단계 · '+stat+' +'+n*b.rank+(b.key==='trail'?'%p':'%')+
      (b.rank===3?' · 완성':' · '+goal+' '+b.wins+'/'+(b.rank===1?3:8));
  },
  recordCrests(c,people,dead) {
    for (const m of people) for (const it of Object.values(m.equip)) {
      const b=it?.crest;
      if (!b || b.rank===3) continue;
      const success=b.key==='shelter'?!dead.length:b.key==='trail'?['explore','magic'].includes(c.type):c.cat==='monster';
      if (!success) continue;
      b.wins++;
      if ([3,8].includes(b.wins)) {
        b.rank++;
        this.rememberGuild('유산',m.name+' · '+it.name+' · '+this.crestText(it));
      }
    }
  },
  crestPower(m,key) {
    if (!this.yearTurns) return 0;
    let rank=0;
    for (const it of Object.values(m.equip||{})) if (it?.crest?.key===key) rank=Math.max(rank,it.crest.rank);
    return rank*this.crests[key][3];
  },
  earnCourse(n) {
    const l=this.state.ledger;
    if (!l.path) return;
    const b=l.courses[l.path] ??= {xp:0};
    if (b.xp<6 && b.xp+n>=6) this.log(this.guildPaths[l.path][0]+' 심화 과정이 열렸습니다. 용병단 탭에서 선택하세요.','good');
    b.xp=Math.min(6,b.xp+n);
  },
  studyCourse(path,i) {
    const s=this.state,l=s.ledger,b=l?.courses[path];
    if (!this.yearTurns || s.over || !b || path!==l.path || b.xp<6 || b.track!=null ||
        ![0,1].includes(i) || s.missions.length || s.gold<120) return false;
    s.gold-=120;
    b.track=i;
    this.rememberGuild('길드',this.guildPaths[path][0]+' · '+this.schools[path][i][0]+' 설립');
    this.saveManagement();
    return true;
  },
  course(path,i) {
    const l=this.state.ledger;
    return this.yearTurns && l?.path===path && l.courses?.[path]?.track===i;
  },
  chapterUnit(m,u,c) {
    this.sagaUnit(m,u,c);this.worldUnit(m,u,c);
    const atk=this.crestPower(m,'hunt')+(this.taleSkill(m)==='hunt' && c.cat==='monster'?6:0)+
      (this.course('arcane',0) && ['mage','cleric'].includes(m.cls)?8:0);
    if (atk) u.st.atk=+(u.st.atk*(1+atk/100)).toFixed(2);
    const hp=this.crestPower(m,'shelter');
    if (hp) u.st.hp=Math.round(u.st.hp*(1+hp/100));
  },
  chapterReward(mission,c,people,report) {
    const s=this.state,groups=mission.spec?.groups || [];
    const direct=groups.filter(g=>g.kind==='own');
    let bonus=0;
    if (this.course('corps',0) && direct.length>=2) bonus+=Math.round(report.gold*0.15);
    if (this.course('elite',1) && direct.length===1 && !groups.some(g=>g.kind==='ext') && (c.war||c.boss)) bonus+=80;
    if (this.course('arcane',1) && c.type==='magic') s.herbs++;
    if (['explore','magic'].includes(c.type)) bonus+=people.filter(m=>this.taleSkill(m)==='scout').length*12;
    const area=s.ledger.lands[c.province];
    if (area?.boon>=s.day && area.danger<3 && PROVINCES[c.province].terrain==='coast') bonus+=25;
    if (bonus) { report.gold+=bonus; report.notes.push('방침·개인 특기·영지 보수 +'+bonus+'금'); }
    this.earnCourse(1);
  },
  chapterHomecoming(c,won,people,dead,report) {
    if (won) {
      this.recordCrests(c,people,dead);
      for (const m of people) {
        const k=this.taleSkill(m);
        if (k==='hold'||k==='team') for (const mate of people) {
          if (m===mate || mate.companyId!==m.companyId) continue;
          if (k==='team') this.addRel(m,mate,2);
          else this.changeMorale(mate,2);
        }
      }
    }
    this.advanceTales(c,won,people,dead,report);
  },
  // 칭호를 얻은 뒤에는 자기 수련과 동료 지도 중 하나를 선택한다.
  passTale(id,pupilId) {
    const s=this.state, mentor=s.mercs.find(x=>x.id===id), j=mentor?.journey;
    const pupil=s.mercs.find(m=>m.id===pupilId);
    if (!this.yearTurns || s.over || !j?.title || j.afterword || mentor.status!=='idle' || pupil?.status!=='idle') return false;
    if (pupil!==mentor && (mentor.companyId==null || pupil.companyId!==mentor.companyId || pupil.level>mentor.level)) return false;
    if (pupil===mentor) {
      this.gainExp(mentor,Math.ceil(this.expToNext(mentor)*0.6),Stats.rng(Stats.mix(id,s.day,314)),'training');
      j.afterword=j.title+'의 회고록을 완성했다.';
    } else {
      this.gainExp(pupil,Math.ceil(this.expToNext(pupil)*0.8),Stats.rng(Stats.mix(pupil.id,s.day,315)),'training');
      this.addRel(mentor,pupil,15);
      const page=this.serviceBook(pupil);
      if(!page.masters.some(a=>a.id===mentor.id))page.masters.push({id:mentor.id,name:mentor.name});
      this.careerEvent(pupil,mentor.name+'에게 '+j.title+'의 경험을 배웠다.');
      j.afterword=pupil.name+'에게 '+j.title+'의 경험을 전했다.';
    }
    this.careerEvent(mentor,j.afterword);
    this.rememberGuild('인물',mentor.name+' · '+j.afterword);
    this.saveManagement();
    return true;
  },
  // 지역 사건을 마친 영지는 생업을 되찾는다. 위험이 되살아나면 혜택도 멈춘다.
  regionalBoon(p) {
    return ({
      plains:['곡물 공납','매년 18금'],
      forest:['약초 채집','매년 약초 1개'],
      swamp:['해독제','가장 오래 다친 단원 부상량 −1'],
      coast:['항구 교역','이 영지에서 승리하면 보수 +25금'],
      desert:['대상 초대','해마다 30금, 대신 위험 1 이하에서만 지급'],
      mountain:['광석 납품','매년 22금'],
      holy:['순례 축제','대기 중 전원 사기 +3'],
      frost:['월동 훈련','가장 낮은 레벨의 대기 단원 1명에게 다음 레벨 경험치의 20% 지급']
    })[PROVINCES[p].terrain];
  },
  regionalYield(p,a) {
    const s=this.state, region=PROVINCES[p].terrain;
    if (!(a.boon>=s.day) || a.danger>=3) return;
    if (region==='plains') s.gold+=18;
    if (region==='mountain') s.gold+=22;
    if (region==='desert' && a.danger<=1) s.gold+=30;
    if (region==='forest') s.herbs++;
    if (region==='swamp') this.treatLongest(1);
    if (region==='holy') for (const m of s.mercs) if (m.status==='idle') this.changeMorale(m,3);
    if (region==='frost') {
      const m=s.mercs.filter(x=>x.status==='idle' && this.isOrdinaryUnit(x)).sort((a,b)=>a.level-b.level)[0];
      if (m) this.gainExp(m,Math.ceil(this.expToNext(m)*0.2),Stats.rng(Stats.mix(s.day,m.id,316)),'training');
    }
  },
  treatLongest(amount) {
    const patient=this.state.mercs.filter(m=>m.status==='injured').sort((a,b)=>b.injury-a.injury)[0];
    if (patient) {
      patient.injury=Math.max(0,patient.injury-amount);
      if (!patient.injury) patient.status='idle';
    }
  },
  annualCourse() {
    const s=this.state;
    this.earnCourse(1);
    if (this.course('academy',0)) {
      const students=s.mercs.filter(m=>this.isOrdinaryUnit(m) && !this.isCaptain(m) && m.status==='idle')
        .sort((a,b)=>a.level-b.level || a.id-b.id).slice(0,2);
      for (const m of students) this.gainExp(m,Math.ceil(this.expToNext(m)*0.3),Stats.rng(Stats.mix(s.day,m.id,91)),'training');
    }
    if (this.course('arcane',1)) s.herbs+=2;
    if (this.course('corps',1)) this.treatLongest(2);
  },
  planWorks(p,key) {
    const s=this.state,a=s.ledger?.lands[p],w=this.landWorks[key];
    if (!this.yearTurns || s.over || s.day<6 || !a || !Object.hasOwn(this.landWorks,key) || !this.provinceOpen(p) ||
        a.work || a.built || s.gold<w[1] || (key==='clinic' && !s.herbs) ||
        (key==='haven'?a.danger>1:!a.danger)) return false;
    s.gold-=w[1];
    if (key==='clinic') s.herbs--;
    a.work={key,due:s.day+w[2]};
    this.rememberGuild('영지',PROVINCES[p].name+' · '+w[0]+' 착공');
    this.saveManagement();
    return true;
  },
  landYear() {
    const s=this.state,l=s.ledger;
    for (const a of l.arcs.slice()) {
      if (a.until>=s.day && (!a.card || s.contracts.some(c=>c.id===a.card))) continue;
      l.arcs.splice(l.arcs.indexOf(a),1);
      this.rememberGuild('영지',this.arcText(a)[0]+' · 단서 소멸');
    }
    if (s.day<6) return;
    for (const [p,a] of Object.entries(l.lands)) {
      const name=PROVINCES[p].name;
      this.regionalYield(p,a);
      if (a.built && a.built.until<s.day) delete a.built;
      if (a.work?.due<=s.day) {
        const key=a.work.key;
        delete a.work;
        a.built={key,until:s.day+({watch:3,clinic:4,haven:6})[key]-1};
        if (key==='watch') a.safe=Math.max(a.safe||0,a.built.until);
        if (key!=='haven') this.updateLand(p,key==='clinic'?-3:-1);
        this.rememberGuild('영지',name+' · '+this.landWorks[key][0]+' 완공');
      }
      if (a.built?.key==='clinic') s.herbs++;
      if (a.built?.key==='haven' && a.danger<3) s.gold+=35;
    }
    // 한 해의 이동은 한 번만 판정한다. 같은 해에 새로 유입된 무리가 연쇄 확산하지 않는다.
    const sources=Object.keys(l.lands).filter(p=>l.lands[p].danger===5 && !(l.lands[p].safe>=s.day));
    for (const p of sources.slice(0,2)) {
      const next=ADJACENCY[p].filter(v=>this.provinceOpen(v) && this.localDanger(v)<4 && !(l.lands[v]?.safe>=s.day));
      if (!next.length) continue;
      const to=next[Stats.mix(s.day,PROVINCE_KEYS.indexOf(p))%next.length];
      this.updateLand(to,1);
      this.rememberGuild('영지',PROVINCES[p].name+' → '+PROVINCES[to].name+' 몬스터 이동');
    }
    if (l.arcs.length<3 && (s.day-6)%3===0) {
      const choices=PROVINCE_KEYS.filter(p=>this.provinceOpen(p) && !l.arcs.some(a=>a.p===p));
      const p=choices.length && choices[Stats.mix(s.day,s.unitSalt||0)%choices.length];
      if (p) this.offerArc(p,1+PROVINCES[p].tier,'주민 탄원');
    }
  },
  recordYear(a) {
    const s=this.state,l=s.ledger;
    if (!l || !this.yearTurns) return;
    const v={year:a.year,earned:a.reward,balance:a.closing-a.opening,gold:a.closing,won:a.completed,lost:a.failed,
      people:a.remaining,deaths:a.fallen.length,retired:a.retired.length,rep:s.rep,
      path:this.guildPaths[l.path]?.[0]||'미지정',danger:Object.values(l.lands).filter(x=>x.danger>=4).length,
      captains:s.mercs.filter(m=>this.isCaptain(m)).map(m=>m.name),rivals:s.rivalry.teams.map(t=>t.name+' '+t.power)};
    l.volumes.unshift(v);
    if (l.volumes.length>100) l.volumes.pop();
    if (a.year%10===0) {
      const decade=l.volumes.filter(x=>x.year>a.year-10);
      const wins=decade.reduce((n,x)=>n+x.won,0);
      this.rememberGuild('길드',a.year+'년까지 '+decade.length+'년간 의뢰 '+wins+'건 완수 · 결산 최고 잔액 '+Math.max(...decade.map(x=>x.gold))+'금');
    }
  },
  starEvent(id) {
    const s=this.state,l=s.ledger;
    if (!this.yearTurns || !l) return false;
    const i=l.starred.findIndex(e=>e.id===id);
    if (i>=0) l.starred.splice(i,1);
    else {
      const e=l.entries.find(x=>x.id===id);
      if (!e || l.starred.length>=30) return false;
      l.starred.unshift({...e});
    }
    this.save();
    return true;
  },
  honorMember(index) {
    const s=this.state,l=s.ledger,a=s.alumni?.[index];
    if (!this.yearTurns || !a || s.over || l.honored===s.day || a.honor || s.gold<50) return false;
    l.honored=a.honor=s.day;
    s.gold-=50;
    const line=a.name+' · '+a.job+' · '+a.end+' 당시 출격 '+a.quests+'회';
    l.roll.unshift({year:s.day,text:line});
    this.rememberGuild('인물','명예의 전당 · '+line);
    for (const m of s.mercs) if (m.status!=='quest' && m.cls===a.cls) {
      this.changeMorale(m,10);
      this.careerEvent(m,a.name+'의 공적을 기리다');
    }
    this.saveManagement();
    return true;
  }
});
