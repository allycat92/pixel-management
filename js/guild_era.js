'use strict';

// 연 단위 세계의 추가 이력. 정산 난수는 전투와 분리한다.
Object.assign(Game,{
  reigns:[
    ['정복왕','국경 분쟁을 키우며 약소국을 우선 공격'],
    ['상인 군주','이웃과 교역하며 전쟁을 피함'],
    ['수호 군주','팽창한 세력을 견제하고 약소국과 연대'],
    ['고립 군주','자국이 공격받지 않으면 대외 개입을 줄임']
  ],
  eraInit(){
    const s=this.state,l=s.ledger;
    if(!this.yearTurns || !l || l.era) return;
    l.era={courts:{},estates:{},families:[],next:1,turn:s.day,aid:0,branches:0};
    this.courtYear(false);
  },
  eraNews(type,text){
    this.rememberGuild(type,text);
    this.log(text,'event');
  },
  courtYear(advance){
    const s=this.state,e=s.ledger.era;
    const live=this.aliveFactions().filter(f=>!this.isCalamity(f) && this.provincesOf(f).length);
    const size=f=>this.provincesOf(f).length;
    const largest=live.slice().sort((a,b)=>size(b)-size(a))[0];
    for(const f of live){
      const prev=e.courts[f], seed=Stats.mix(s.unitSalt||1,FACTION_KEYS.indexOf(f),s.day,323);
      if(!prev || prev.until<=s.day){
        const type=prev?(prev.type+1+seed%3)%4:seed%4;
        const name=['루엔','시아','칼렌','유에','오르단','레나','이르','테온'][(seed>>>4)%8];
        e.courts[f]={type,name,until:s.day+10+(seed>>>8)%12,gen:(prev?.gen||0)+1};
        if(prev) this.eraNews('전역',FACTIONS[f].name+' 왕위 교체 · '+name+' 즉위 · '+this.reigns[type][0]);
      }
      const royal=e.courts[f];
      const neighbors=live.filter(g=>g!==f && this.reachable(f,g).length);
      royal.target=neighbors.sort((a,b)=>royal.type===0?size(a)-size(b):size(b)-size(a))[0];
      if(!advance || s.calamity || this.totalWarActive()) continue;
      if(royal.type===0 && royal.target) this.changeRelation(f,royal.target,-4);
      if(royal.type===1) for(const g of neighbors) if(!this.atWar(f,g)) this.changeRelation(f,g,3);
      if(royal.type===2 && largest!==f && size(largest)>=size(f)*2){
        if(neighbors.includes(largest)) this.changeRelation(f,largest,-6);
        for(const g of neighbors) if(g!==largest && !this.atWar(f,g)) this.changeRelation(f,g,4);
      }
    }
  },
  royalAggression(a,b){
    const court=this.yearTurns && this.state.ledger?.era?.courts[a];
    if(!court) return 1;
    return [court.target===b?1.65:1.15,0.55,court.target===b?1.35:0.8,0.35][court.type];
  },
  // 독립은 예고 후 처리한다. 분쟁 도중 재배치나 출격으로 대상이 달라지면 재검사한다.
  freeToLeave(m){
    const s=this.state;
    return !!m && this.isOrdinaryUnit(m) && !m.legacy && !this.isCaptain(m) && m.status==='idle' &&
      !m.missionId && !m.owed && !this.company(m.companyId)?.missionId &&
      !s.alumni?.some(a=>a.heir?.id===m.id && !a.successor) && !this.ownCompanies().some(c=>c.leaderId===m.id);
  },
  charterYear(){
    const s=this.state,e=s.ledger.era;
    if(e.petition && e.petition.until<s.day){
      const m=s.mercs.find(m=>m.id===e.petition.id);
      if(!this.freeToLeave(m) || s.mercs.length<=Stats.KN.GUILD_FLOOR || m.morale>=65){
        delete e.petition;
        e.cooldown=s.day+3;
        this.eraNews('인물','독립 협상이 종료되었습니다. 단원은 길드에 남았습니다.');
      } else this.signCharter('break',true);
    }
    if(e.petition || e.cooldown>s.day || s.mercs.length<=Stats.KN.GUILD_FLOOR || s.rivalry.teams.length>=16) return;
    const m=s.mercs.filter(x=>this.freeToLeave(x) && x.level>=6 && s.day-(s.enlisted?.[x.id]??s.day)>=6 &&
      (x.morale<45 || (x.quests>=12 && (x.officer || this.isAide(x)) && !x.kept)))
      .sort((a,b)=>a.morale-b.morale || b.level-a.level)[0];
    if(!m) return;
    const friend=s.mercs.filter(v=>v!==m && this.freeToLeave(v) && this.rel(m,v)>=FRIEND_REL)
      .sort((a,b)=>this.rel(m,b)-this.rel(m,a))[0];
    e.petition={id:m.id,friend:friend?.id,until:s.day+1};
    this.eraNews('인물',m.name+'의 독립 요청 · '+e.petition.until+'년까지 용병단 탭에서 협상');
  },
  signCharter(action,auto=false){
    const s=this.state,e=s.ledger?.era,p=e?.petition;
    if(!p || s.over || !['retain','charter','break'].includes(action)) return false;
    const m=s.mercs.find(v=>v.id===p.id);
    if(!this.freeToLeave(m)) return false;
    if(action==='retain'){
      if(s.gold<120) return false;
      s.gold-=120; m.morale=90; m.kept=true;
      this.eraNews('인물',m.name+'과 재계약 · 의욕 90');
    }else{
      const teams=s.rivalry.teams, amicable=action==='charter';
      if(s.mercs.length<=Stats.KN.GUILD_FLOOR || teams.length>=16) return false;
      const friend=s.mercs.find(v=>v.id===p.friend);
      const follow=!amicable && this.freeToLeave(friend) && s.mercs.length>Stats.KN.GUILD_FLOOR+1 && this.rel(m,friend)>=FRIEND_REL;
      const specialty=['mage','cleric'].includes(m.cls)?'magic':['rogue','archer'].includes(m.cls)?'explore':'hunt';
      const i=teams.length,name=m.name+' 독립단 '+(++e.branches);
      const roster=['warrior','archer','cleric'].map((cls,n)=>({cls,name:['레아','하온','제드'][n],born:s.day-23-n,level:3,wins:0}));
      if(follow) roster[0]=this.rivalProfile(friend);
      const t={name,chief:m.name,specialty,generation:1,born:s.birthYears[m.id]??s.day-30,roster,records:[],
        power:clamp(Math.ceil(m.level/3),4,8),wins:0,losses:0,purse:100,bond:amicable?3:-4,pact:amicable?s.day+4:0,origin:m.id,formerChief:m.id};
      teams.push(t);
      this.rivalPlan(t,i);
      if(!amicable) (s.rivalry.markets??={})[specialty]={team:i,won:false,until:s.day+3};
      if(follow) this.removeMerc(friend,'독립단에 합류했습니다.');
      this.removeMerc(m,'독립했습니다.');
      this.eraNews('경쟁단',name+(amicable?' 창설 · 우호 협정 4년':' 결별 · '+QUEST_TYPES[specialty].name+' 거래처 상실')+(follow?' · '+friend.name+' 동행':''));
    }
    delete e.petition; e.cooldown=s.day+5;
    if(!auto) this.saveManagement();
    return true;
  },
  rivalProfile(m){
    return {name:m.name,cls:m.cls,born:this.state.birthYears?.[m.id]??this.state.day-24,level:m.level,wins:0,former:m.id};
  },
  recruitDismissed(m){
    const s=this.state;
    if(!s.ledger?.era || !this.isOrdinaryUnit(m) || m.legacy || this.ageOf(m)>=54) return;
    const t=s.rivalry.teams.filter(t=>t.purse>=30).sort((a,b)=>b.purse-a.purse)[0];
    if(!t) return;
    const weak=t.roster.slice().sort((a,b)=>a.level-b.level)[0];
    if(weak.level>m.level+2) return;
    t.roster[t.roster.indexOf(weak)]=this.rivalProfile(m);
    t.purse-=30;
    this.noteRival(t,m.name+' 영입');
    this.eraNews('경쟁단',t.name+' 측이 우리 길드에서 방출된 '+m.name+' 영입 · Lv.'+m.level);
  },
  rivalBudget(t,i,success){
    const s=this.state;
    t.camp??=0;
    t.purse-=4+t.camp*2;
    if(t.purse>=140 && t.camp<3){
      t.purse-=90; t.camp++;
      this.noteRival(t,'훈련소 '+t.camp+'단계 증설');
    }
    const seed=Stats.mix(s.unitSalt||0,s.day,i,722);
    if(success && seed%3===0) {
      const m=t.roster[(seed>>>8)%t.roster.length];
      m.gear=Math.min(5,(m.gear||0)+1);
      this.noteRival(t,m.name+' 장비 '+m.gear+'등급 확보');
    }
    if(!success && seed%8===0){
      const n=(seed>>>6)%t.roster.length;
      this.eraNews('경쟁단',t.name+' 원정 중 '+t.roster[n].name+' 전사');
      this.replaceRival(t,i,n);
    }
  },
  // 명령은 출격 편성에 고정한다. 대장이 상황을 읽고 부대원이 수용할 때 적용된다.
  fieldOrders:{
    auto:['자율 판단','대장의 원래 전술 유지'],
    rush:['정면 돌파','전열이 두꺼울수록 빠르게 압박'],
    guard:['방어 고수','후열에 파고든 적 우선 견제'],
    flank:['측면 돌파','먼 적 후열과 치유사 우선'],
    terrain:['지형 확보','사격수의 고지·수풀 탐색 거리 확대'],
    delay:['지연전','거리를 벌리고 약해진 적 우선'],
    protect:['대장 보호','대장을 겨냥하는 적에게 집중'],
    focus:['집중 공격','같은 목표에 화력 집중']
  },
  raidOrders:{
    scatter:['산개','광역기 가장자리 피해를 줄입니다. 양익은 더 넓은 범위에서 회피합니다.'],
    screen:['후열 보호','가까운 전열이 후열 피해의 35%를 대신 받습니다. 양익은 45%까지 막습니다. 후열을 노리는 특기를 추가로 약화합니다.'],
    rotate:['교대','체력 50% 이하(중앙 60%) 또는 방어가 약해진 전열을 교대해 약화를 풀고 우선 치료합니다.']
  },
  setNames:{dawn:'여명',dusk:'황혼',tide:'해류'},
  setEffects:{dawn:'공격력 +8%',dusk:'체력 +12%',tide:'판단 성공률 +6%p'},
  relicSet(m){
    const count={};
    for(const item of Object.values(m.equip||{})){
      if(!item?.set || !Object.hasOwn(this.setNames,item.set)) continue;
      count[item.set]=(count[item.set]||0)+1;
    }
    return Object.keys(count).find(k=>count[k]>=2);
  },
  scarKinds:{
    strain:['관절 후유증','전투 체력 −8%'],
    fear:['전투 공포','판단 성공률 −8%p'],
    grit:['불굴의 생존자','전투 체력 −5%, 판단 성공률 +5%p']
  },
  recordScar(m,r,mission,report){
    if(m.scar || !r.injury || r.dead || !this.state.mercs.includes(m)) return;
    const duration=r.injury-(mission.startDay===this.state.day?0:1);
    const roll=Stats.mix(this.state.unitSalt||1,mission.id,m.id,558);
    if(duration<2 || roll%100>=25) return;
    m.scar={kind:['strain','fear','grit'][(roll>>>9)%3],year:this.state.day,source:mission.contract.title};
    const text=m.name+' · '+this.scarKinds[m.scar.kind].join(' · ');
    report.notes.push(text);
    this.careerEvent(m,text);
    this.rememberGuild('인물',text);
  },
  rehabilitate(id){
    const s=this.state,m=s.mercs.find(x=>x.id===id);
    if(!this.yearTurns || s.over || !m?.scar || m.scar.treated || m.status!=='idle' || s.gold<90 || s.herbs<2) return false;
    s.gold-=90; s.herbs-=2;
    m.scar.treated=true;
    this.careerEvent(m,'재활 완료 · 후유증 불이익 절반');
    this.saveManagement();
    return true;
  },
  eraUnit(m,u){
    const set=this.relicSet(m), scar=m.scar?.kind, k=m.scar?.treated?0.5:1;
    const hp=(set==='dusk'?12:0)-(scar==='strain'?8:scar==='grit'?5:0)*k;
    if(hp) u.st.hp=Math.max(1,Math.round(u.st.hp*(1+hp/100)));
    if(set==='dawn') u.st.atk=+(u.st.atk*1.08).toFixed(2);
    const adjust=(set==='tide'?6:0)+(scar==='grit'?5:scar==='fear'?-8*k:0);
    if(adjust) u.tactics.chance=clamp(u.tactics.chance+adjust,0,100);
  },
  // 단원 휘하 가족의 출생과 성년은 고용·은퇴와 독립적으로 기록한다.
  familyYear(){
    const s=this.state,e=s.ledger.era;
    e.families=e.families.filter(x=>!x.joined && s.day-x.born<=24);
    for(const h of e.families) if(s.day-h.born===18)
      this.eraNews('인물',h.parent+'의 자녀가 성년이 되었습니다. 접수대에서 24세까지 영입할 수 있습니다.');
    if(e.families.length>=20) return;
    const pool=s.mercs.filter(m=>!m.hasChild && this.isOrdinaryUnit(m) && this.ageOf(m)>=25 && this.ageOf(m)<=42 &&
      s.day-(s.enlisted?.[m.id]??s.day)>=2);
    const seed=Stats.mix(s.unitSalt||0,s.day,842);
    if(!pool.length || seed%100>=40) return;
    const m=pool[(seed>>>9)%pool.length];
    m.hasChild=true;
    e.families.push({id:e.next++,parent:m.name,parentId:m.id,born:s.day,cls:m.cls,trait:m.trait,
      seed,gv:clamp(Math.round((this.unitGv(m)||60)*0.6+28)+(seed%17)-8,40,120)});
    this.eraNews('인물',m.name+' 가문에 아이가 태어났습니다. '+(s.day+18)+'년차 성년 예정');
  },
  recruitKin(id){
    const s=this.state,h=s.ledger?.era?.families.find(h=>h.id===id);
    if(s.over || !h || h.joined || s.day-h.born<18 || s.day-h.born>24 || s.gold<60 || this.bedsUsed()>=this.capacity()) return false;
    const m=this.makeUnit(h.cls,2,Stats.rng(h.seed),{gv:h.gv,trait:h.trait});
    m.parentName=h.parent;m.parentId=h.parentId;
    this.enlist(m,h.born);
    const parent=s.mercs.find(x=>x.id===h.parentId);
    if(parent){ m.rel[parent.id]=40; parent.rel[m.id]=40; }
    s.gold-=60; h.joined=true;
    this.eraNews('인물',h.parent+'의 자녀 '+m.name+' 입단');
    this.saveManagement();
    return true;
  },
  estateKinds:{
    post:['교역소','연간 28금 · 위험 3 이상 시 중단'],
    garden:['약초원','연간 약초 1개 · 위험 3 이상 시 중단'],
    school:['연수원','매년 최저 레벨 대기 단원에게 경험치 25%']
  },
  estateSites(){
    const s=this.state;
    return [...new Set([homeProvince(),...Object.keys(s.branches).filter(p=>s.branches[p] && PROVINCES[p])])];
  },
  buildEstate(p,kind){
    const s=this.state,e=s.ledger?.era;
    if(!e || s.over || !this.estateSites().includes(p) || !Object.hasOwn(this.estateKinds,kind)) return false;
    const a=e.estates[p], cost=a?240:160;
    if((a && (a.level>=2 || a.kind!==kind)) || s.gold<cost) return false;
    s.gold-=cost;
    e.estates[p]={kind,level:a?2:1};
    this.eraNews('영지',PROVINCES[p].name+' · '+this.estateKinds[kind][0]+' '+e.estates[p].level+'단계 완공');
    this.saveManagement();
    return true;
  },
  crises:{
    famine:['흉년','종자 구입',55,'금고 −85금'],
    plague:['역병','약초 지급',2,'대기 단원 전원 피로 +20'],
    flood:['수해','제방 보강',65,'현지 위험 +3']
  },
  relief(){
    const s=this.state,e=s.ledger?.era,q=e?.crisis;
    if(!q || s.over || q.until<s.day) return false;
    const cost=this.crises[q.kind][2], wallet=q.kind==='plague'?'herbs':'gold';
    if(s[wallet]<cost) return false;
    s[wallet]-=cost; e.aid++;
    this.updateLand(q.p,-1);
    this.eraNews('영지',PROVINCES[q.p].name+' '+this.crises[q.kind][0]+' 구호 · 위험 −1');
    delete e.crisis;
    this.saveManagement();
    return true;
  },
  provinceYear(){
    const s=this.state,e=s.ledger.era,sites=this.estateSites(),q=e.crisis;
    if(q && q.until<s.day) {
      if(q.kind==='famine') s.gold-=85;
      if(q.kind==='plague') for(const m of s.mercs.filter(m=>m.status==='idle')) m.fatigue=Math.min(100,m.fatigue+20);
      if(q.kind==='flood') this.updateLand(q.p,3);
      this.eraNews('영지',PROVINCES[q.p].name+' '+this.crises[q.kind][0]+' 피해 · '+this.crises[q.kind][3]);
      delete e.crisis;
      if(!q.chain) e.crisis={p:q.p,kind:{flood:'plague',plague:'famine',famine:'plague'}[q.kind],chain:true,until:s.day+1};
    }
    if(!e.crisis && s.day>=7 && s.day%5===2){
      const seed=Stats.mix(s.unitSalt||1,s.day,311);
      e.crisis={p:sites[seed%sites.length],kind:Object.keys(this.crises)[(seed>>>6)%3],until:s.day+1};
    }
    if(e.crisis && e.crisis.until===s.day+1) this.eraNews('영지',PROVINCES[e.crisis.p].name+' '+this.crises[e.crisis.kind][0]+' 발생 · 시설 탭에서 구호 가능');
    for(const p of sites){
      const a=e.estates[p];
      if(!a || e.crisis?.p===p || this.localDanger(p)>=3) continue;
      if(a.kind==='post') s.gold+=28*a.level;
      if(a.kind==='garden') s.herbs+=a.level;
      if(a.kind==='school'){
        const m=s.mercs.filter(x=>x.status==='idle').sort((a,b)=>a.level-b.level)[0];
        if(m) this.gainExp(m,Math.ceil(this.expToNext(m)*0.25*a.level),Stats.rng(Stats.mix(s.day,m.id,434)),'training');
      }
    }
  },
  eraYear(){
    const s=this.state,e=s.ledger.era;
    if(!e || s.over || e.turn>=s.day) return;
    e.turn=s.day;
    this.courtYear(true);
    this.charterYear();
    this.familyYear();
    this.provinceYear();
  },
  guildEpilogue(){
    const s=this.state,l=s.ledger,e=l?.era;
    if(!e) return null;
    if(l.vaults) return ['왕묘의 개척자','묘실에서 가져온 유산은 다음 세대의 원정 지도가 되었다.','왕묘 장신구', 'ring'];
    if(e.aid>=3) return ['영지의 수호자','세 차례의 재난을 함께 견딘 마을들이 길드의 문장을 내걸었다.','약초 5개','herbs'];
    if(e.branches) return ['갈라진 깃발','같은 식탁에서 출발한 용병단들이 각자의 이름으로 역사를 썼다.','새 길드 자금 80금','gold'];
    if(s.mercs.some(m=>m.parentName)) return ['두 세대의 약속','명부에 나란히 적힌 두 세대의 이름이 새 길드의 초석이 되었다.','창설 단원 3명 경험치 50%','training'];
    return ['길드의 잔불','마지막 장부에 남은 몇 줄을 읽고 누군가 다시 길드의 문을 열었다.','새 길드 자금 35금','seed'];
  },
  legacyToken(){
    const s=this.state,ep=this.guildEpilogue();
    if(!this.yearTurns || !s.over || !ep) return null;
    return {title:ep[0],gift:ep[3],name:s.guildName,round:(s.ledger.era.previous?.round||1)+1};
  },
  receiveToken(token){
    const s=this.state,e=s.ledger?.era;
    if(!token || !e || e.previous || s.day!==1 || !this.needsStarter()) return false;
    e.previous=token;
    if(token.gift==='ring') {
      const it=this.makeItem('ring',2,Stats.rng(s.unitSalt||1));
      it.name='선대의 '+it.name;
      s.inventory.push(it);
    } else if(token.gift==='herbs') s.herbs+=5;
    else if(token.gift==='training') for(const m of s.mercs) this.gainExp(m,Math.ceil(this.expToNext(m)*0.5),Stats.rng(m.id),'training');
    else s.gold+=token.gift==='gold'?80:35;
    this.eraNews('길드',token.round+'회차 · '+token.name+'에서 이어진 유산 「'+token.title+'」');
    this.save();
    return true;
  }
});
