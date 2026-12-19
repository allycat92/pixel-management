'use strict';

// Persist careers by seat, not by array offset in a battle. Missions keep the generation they met.
const FIELD_PROFILES = {
  crusader:['선봉 돌격','rush','warrior','gate','성문이 열리면 내가 먼저 간다.'],
  arbalest:['교차 사격','focus','archer','hill','방패가 벌어지는 순간을 기다려라.'],
  runesmith:['방벽 구축','guard','warrior','gate','두 걸음도 물러서지 마라.'],
  lightbearer:['구호 진형','guard','cleric','plains','쓰러진 동료에게 길을 내라.'],
  archmagus:['밀집 타격','focus','mage','mountain','깃발이 겹친 곳에 별이 떨어진다.'],
  demonhunter:['교란 차단','guard','cleric','forest','숲의 그림자부터 살펴라.'],
  dragonslayer:['지휘관 추격','rush','warrior','mountain','우두머리의 목은 내 것이다.'],
  windhunter:['기동 사격','careful','archer','plains','그들의 발보다 우리 활이 빠르다.'],
  beastmaster:['측면 포위','rush','rogue','forest','사냥감을 숲으로 몰아라.'],
  censer:['연막 엄호','careful','rogue','swamp','연기 속에 길이 있다.'],
  titan:['전열 분쇄','rush','warrior','mountain','가장 두꺼운 곳을 쳐라.'],
  shadowqueen:['후열 침투','rush','rogue','forest','적의 등불을 먼저 끈다.'],
  purifier:['화망 집중','focus','mage','desert','불길이 번질 자리를 찾아라.'],
  elfwarden:['매복 사격','careful','archer','forest','잎이 흔들리기 전에 쏴라.'],
  rootkeeper:['진로 봉쇄','guard','warrior','swamp','한 발짝도 지나갈 수 없다.']
};
const FREE_BANDS = [
 ['잿빛창단','라울','hunt'],['백야 순찰대','린네','explore'],['유리등불단','파벨','magic'],
 ['검은뿔단','레온','hunt'],['폭풍갈매기단','샤나','explore'],['푸른서약단','엘린','magic'],
 ['붉은망치단','우르','hunt'],['사막여우단','아이라','explore'],['칠성회','데릭','magic']
];
Object.assign(Game,{
  initHistory(){
    const l=this.state.ledger;
    if(!this.yearTurns || !l || l.chronicle) return;
    l.chronicle={officers:{},districts:{},corps:{},fallen:[],exiles:[],mergers:[],bands:0};
  },
  officerLife(id){
    const s=this.state, seat=s.ledger?.chronicle?.officers[id];
    return seat || {born:1-28-Stats.mix(s.unitSalt||1,id.length,id.charCodeAt(0),Number(id.slice(-1)))%21,
      gen:1,wins:0,fights:0};
  },
  officerName(g,life){
    return life.gen===1 ? g.name : g.name+' '+life.gen+'세';
  },
  officerProfile(g){
    return FIELD_PROFILES[g.key];
  },
  commandYear(){
    const s=this.state,h=s.ledger.chronicle;
    for(const f of Object.keys(GENERAL_ROLL)){
      if(!FACTIONS[f] || FACTIONS[f].rebel) continue;
      for(const g of this.generals(f)){
        const a=h.officers[g.id]??=this.officerLife(g.id);
        if(a.out) continue;
        const name=this.officerName(g,a),age=s.day-a.born;
        if(this.isDestroyed(f)){
          a.out='망명';
          if(age<58 && !a.captive && h.exiles.filter(x=>x.f===f).length<2)
            h.exiles.push({f,id:g.id,name,born:a.born,level:Math.min(24,8+a.wins),until:s.day+4});
          continue;
        }
        const war=s.wars.some(w=>w.a===f || w.b===f);
        const roll=Stats.mix(s.day,g.index,FACTION_KEYS.indexOf(f),s.unitSalt||1);
        if(!a.captive && !(a.injury>=s.day) && war && roll%4===0){
          a.fights++;
          if((roll>>>8)%2) a.wins++;
          else if((roll>>>12)%5===0) a.injury=s.day+1;
        }
        if(g.kind===3 && a.wins>=5 && !a.promoted && !a.dead){
          a.promoted=true;
          if(a.met)this.rememberGuild('전역',name+' 대장군 승진');
        }
        if(a.captive && a.captive<s.day) delete a.captive;
        if(a.dead || age>=63 || (age>=55 && roll%7===0)){
          const end=a.dead?'전사':'은퇴';
          h.fallen.unshift({f,name,end,wins:a.wins,year:s.day});
          h.fallen.length=Math.min(h.fallen.length,80);
          h.officers[g.id]={born:s.day-24-(roll>>>8)%10,gen:a.gen+1,wins:0,fights:0};
          if(a.met) this.rememberGuild('전역',name+' '+end+' · '+this.officerName(g,h.officers[g.id])+' 취임');
        }
      }
    }
    h.exiles=h.exiles.filter(x=>x.until>=s.day);
  },
  officerResults(fought,won,report){
    if(!fought?.rec?.units) return;
    const s=this.state,h=s.ledger.chronicle;
    let n=0;
    const seen=new Set();
    for(const group of fought.spec.groups) for(const u of group.units){
      const row=fought.rec.units[n++];
      if(!u.general || !row || !u.generation || seen.has(u.general)) continue;
      seen.add(u.general);
      const a=h.officers[u.general]??=this.officerLife(u.general);
      if(a.out || a.dead || a.gen!==u.generation) continue;
      a.met=true;a.fights++;
      if(won===(group.side===0)) a.wins++;
      if(won&&group.side===1&&row[0]===1)(report.defeatedGenerals??=[]).push(u.named);
      let note='생환';
      if(row[0]===1){
        const roll=Stats.mix(fought.spec.seed,n,129)%10;
        if(roll===0){a.dead=true;note='전사';}
        else if(won && group.side===1 && roll<4){a.captive=s.day+2;note='포로 · 2년 뒤 석방';}
        else {a.injury=s.day+1;note='부상 · 이듬해까지 요양';}
      }
      if(a.dead || a.captive>s.day)(report.commandLoss??=[]).push(group.side);
      const msg=u.named+' · '+note+' · 통산 '+a.fights+'전 '+a.wins+'승';
      report.notes.push(msg);this.rememberGuild('전역',msg);
    }
  },
  enlistExile(id){
    const s=this.state,h=s.ledger?.chronicle,x=h?.exiles.find(q=>q.id===id);
    if(!x || s.over || x.until<s.day || s.gold<320 || this.bedsUsed()>=this.capacity()) return false;
    const g=this.generals(x.f).find(q=>q.id===id);
    if(!g) return false;
    const m=this.makeVeteran(CAPTAIN_CLASSES[g.key].style,x.level,Stats.rng(Stats.mix(s.day,s.nextId,51)),{gv:90});
    m.name=x.name;m.exile=id;m.formerGuild=FACTIONS[x.f].name;
    this.enlist(m,x.born);
    h.exiles.splice(h.exiles.indexOf(x),1);s.gold-=320;
    this.rememberGuild('인물',x.name+' 망명 · '+g.acts[1].name+' 계승');
    this.saveManagement();return true;
  },
  bandYear(){
    const s=this.state,h=s.ledger.chronicle,teams=s.rivalry.teams;
    if(s.day>=6 && h.bands<FREE_BANDS.length && teams.length<16){
      const [name,chief,specialty]=FREE_BANDS[h.bands++];
      const i=teams.length;
      const t={name,chief,specialty,since:s.day,power:4+i%3,generation:1,born:s.day-30-i,records:[],purse:120,
        wins:0,losses:0,bond:0,pact:0,roster:[]};
      teams.push(t);
      for(const cls of ['warrior','archer',specialty==='magic'?'mage':'cleric']){
        t.roster.push({cls});this.replaceRival(t,i,t.roster.length-1);
      }
      this.rivalPlan(t,i);this.rememberGuild('경쟁단',name+' 창단 · '+chief);
    }
    teams.forEach((t,i)=>{
      const p=t.plan.p, owner=s.provinces[p]?.owner;
      t.offices??=[];
      if(t.purse>=110 && t.offices.length<3 && !t.offices.includes(p)){
        t.purse-=80;t.offices.push(p);this.noteRival(t,PROVINCES[p].name+'에 지부 설립');
      }
      if(t.patron && (this.isDestroyed(t.patron)||t.term<s.day)) delete t.patron;
      if(!t.patron && t.power>=6 && FACTION_KEYS.includes(owner) && t.bond<2 && s.day%3===i%3){
        t.patron=owner;t.term=s.day+4;
        this.noteRival(t,FACTIONS[owner].name+' 전속 계약 · '+t.term+'년까지');
      }
      t.purse=clamp(t.purse+(t.patron?18:0)+t.offices.reduce((v,a)=>v+(this.localDanger(a)<3?5:-9),0),0,300);
    });
    h.mergers=h.mergers.filter(x=>x.until>=s.day);
  },
  buyBand(id){
    const s=this.state,h=s.ledger?.chronicle,x=h?.mergers.find(a=>a.id===id);
    if(!x || s.over || x.until<s.day || s.gold<x.price || this.bedsUsed()>=this.capacity())return false;
    const m=this.makeVeteran(x.member.cls,Math.min(25,x.member.level),Stats.rng(Stats.mix(s.day,id,53)),{gv:82});
    m.name=x.member.name;m.formerGuild=x.name;
    this.enlist(m,x.member.born);
    s.gold-=x.price;
    h.mergers.splice(h.mergers.indexOf(x),1);
    for(const p of x.sites)this.rebuild(p,1);
    this.rememberGuild('경쟁단',x.name+' 잔여 자산 인수 · '+m.name+' 합류');
    this.saveManagement();return true;
  },
  district(p){
    return this.state.ledger?.chronicle?.districts[p] || {damage:0,trade:0,refugees:0,peace:0};
  },
  rebuild(p,n){
    const h=this.state.ledger.chronicle,a=h.districts[p]??=this.district(p);
    a.owner??=this.state.provinces[p]?.owner;
    a.damage=Math.max(0,a.damage-n);
    a.refugees=Math.max(0,a.refugees-n);
    a.trade=Math.min(5,a.trade+1);
    this.updateLand(p,-1);
  },
  investDistrict(p){
    const s=this.state;
    if(!s.ledger?.chronicle || s.over || !this.guildPosts().includes(p) || s.gold<180) return false;
    const a=this.district(p);
    if(!a.damage && a.trade>=5) return false;
    s.gold-=180;this.rebuild(p,2);
    this.rememberGuild('영지',PROVINCES[p].name+' 복구에 180금 투자');
    this.saveManagement();return true;
  },
  districtYear(){
    const s=this.state,h=s.ledger.chronicle,posts=this.guildPosts();
    for(const [p,z] of Object.entries(s.provinces)){
      const a=h.districts[p]??=this.district(p);
      const occupied=a.owner && a.owner!==z.owner;
      a.owner=z.owner;
      if(occupied || this.localDanger(p)>=4 || (a.raided||0)>=s.day){
        a.peace=0;
        a.damage=Math.min(5,a.damage+(occupied?2:1));
        a.trade=Math.max(0,a.trade-1);
        a.refugees=Math.min(8,a.refugees+1);
        if(occupied) this.updateLand(p,1);
      }else if(++a.peace%4===0){
        if(a.damage) a.damage--;
        else a.trade=Math.min(5,a.trade+1);
        if(a.refugees) a.refugees--;
      }
      if(posts.includes(p)){
        const market=this.warMarket(p);
        if((a.route??100)!==market.route){
          a.route=market.route;
          this.rememberGuild('영지',PROVINCES[p].name+' 교역로 '+(a.route===0?'단절':a.route===50?'제한 · 수입 절반':'재개'));
        }
        const regular=this.postTrade(p,a.damage?0:a.trade*3);
        const income=this.peaceIncome(p);
        s.gold+=regular+income;
        if(income)this.rememberGuild('영지',PROVINCES[p].name+' 평화 교역 +'+income+'금');
      }
    }
    const p=Object.keys(h.districts).filter(p=>this.provinceOpen(p) && this.district(p).damage>=3 &&
      !s.contracts.some(c=>c.restoration && c.province===p))
      .sort((a,b)=>this.district(b).refugees-this.district(a).refugees)[0];
    if(p && !s.missions.some(m=>m.contract?.restoration)){
      const c=this.makeContract({type:'escort',province:p,issuer:'locals',title:PROVINCES[p].name+' · 피란민 귀환로 호위',level:Math.max(2,PROVINCES[p].tier+1)});
      c.restoration=true;c.expires=s.day+1;
      s.contracts.push(c);
    }
  },
  traditionNames:{siege:'성문 파쇄대',hunt:'거수 사냥꾼',mountain:'고개 파수꾼',guard:'불굴의 방패',scar:'잿더미의 생존자'},
  companyLegacy(id){
    return this.state.ledger?.chronicle?.corps[id] || {runs:0,wins:0,losses:0,score:{}};
  },
  serviceResult(c,won,report,fought){
    const s=this.state,h=s.ledger?.chronicle;
    if(!h) return;
    if(c.war && (!c.operation || c.operation.stage==='assault')){
      const a=h.districts[c.province]??=this.district(c.province);
      a.raided=s.day+1;a.peace=0;
    }
    if(won && c.type==='escort' && this.warMarket(c.province).route<100){
      const a=h.districts[c.province]??=this.district(c.province);
      a.detourUntil=s.day+1;
      report.notes.push('우회 교역로 확보 · '+a.detourUntil+'년까지 교역 정상화');
    }
    if(won && c.peaceOrder==='trade'){
      const a=h.districts[c.province]??=this.district(c.province);
      a.trade=Math.min(5,a.trade+2);
      report.notes.push('교역로 재개 · 교역 +2 (최대 5)');
    }
    if(won && c.restoration){
      this.rebuild(c.province,3);
      report.notes.push('귀환로 확보 · 파손과 피란민 −3, 교역 +1');
    }
    const ids=new Set(report.members.map(m=>m.company).filter(Boolean));
    for(const id of ids){
      const members=report.members.filter(m=>m.company===id);
      const t=h.corps[id]??=this.companyLegacy(id);
      t.runs++;t.losses+=members.filter(m=>m.dead).length;
      if(!won)continue;
      t.wins++;
      const key=c.raidSize || c.boss ? 'hunt':c.war?'siege':PROVINCES[c.province]?.terrain==='mountain'?'mountain':
        members.every(m=>!m.dead && !m.down)?'guard':'scar';
      t.score[key]=(t.score[key]||0)+1;
      if(t.losses>=4)t.score.scar=t.losses;
      const best=Object.keys(t.score).sort((a,b)=>t.score[b]-t.score[a])[0];
      if(t.score[best]>=(best==='guard'?8:3) && t.title!==best){
        t.title=best;
        const msg=(this.company(id)?.name||'해산 부대')+' · '+this.traditionNames[best]+' 전통 확립';
        report.notes.push(msg);this.rememberGuild('전역',msg);
      }
    }
  },
  equipmentRecord(m,cb,c,won,report){
    if(!cb)return;
    for(const [slot,it] of Object.entries(m.equip||{})){
      if(!it || it.loan || slot==='sig')continue;
      const a=it.deeds??={kills:0,users:[],bosses:[],runs:0};
      a.kills+=cb.kills||0;a.runs++;
      if(a.users.at(-1)?.id!==m.id){
        a.users.push({id:m.id,name:m.name});
        if(a.users.length>8)a.users.splice(1,1);
      }
      if(won && (c.boss || c.raidSize) && !a.bosses.includes(c.enemy||c.title))
        a.bosses.push(c.enemy||c.title);
      if(it.lineage?.length&&it.lineage.at(-1).id!==m.id&&!it.inheritors?.includes(m.id)){
        (it.inheritors??=[]).push(m.id);this.sagaMark('forge');
      }
      this.recordLegend(it,m,c,won,report);
      if(!a.named && (a.kills>=30 || a.bosses.length>=2 || (new Set(a.users.map(x=>x.id)).size>=3 && a.runs>=20))){
        a.named=true;
        const title=a.bosses.length>=2?'거수의 종언':a.kills>=30?'백전의 불꽃':'대물림';
        it.name='「'+title+'」 '+it.name;
        const k=Object.keys(it.bonus)[0];
        if(k){it.bonus[k]++;if(it.base0)it.base0[k]=(it.base0[k]||0)+1;}
        this.rememberGuild('유산',m.name+'의 '+it.name+' 명품 승격');
      }
    }
  },
  deedsText(it){
    const a=it?.deeds;
    return a ? (a.legend?this.legendKinds[a.legend][1]+' · ':'')+(a.first?'초대 '+a.first.name+' · ':'')+
      (a.generals?.length?'격파 장군 '+a.generals.join(', ')+' · ':'')+(a.recovered?a.recovered+'년 회수 · ':'')+(a.named?'명품 · ':'')+a.runs+'전 '+a.kills+'처치 · '+a.users.map(x=>x.name).join(' → ')+
      (a.bosses.length?' · 격파 '+a.bosses.join(', '):'') : '';
  },
  prepareField(c,spec,units){
    const s=this.state,h=s.ledger?.chronicle;
    if(!h)return;
    if(spec.armySize&&!c.raidSize)spec.warOrders=1;
    const a=this.district(c.province);
    for(const g of spec.groups){
      if(g.kind==='own'){
        const order=units.find(o=>o.companyId===g.companyId)?.plan;
        if(order)g.plan=this.cleanPlan(order,c);
        const title=this.companyLegacy(g.companyId).title;
        if(title)g.tradition=this.traditionNames[title];
        for(const u of g.units){
          if(!u.tactics)continue;
          u.tactics.field=1;
          if(title){
            const match=(title==='siege' && c.war)||(title==='hunt' && (c.boss||c.raidSize))||
              (title==='mountain' && spec.terrain==='mountain');
            if(match)u.st.atk=+(u.st.atk*1.05).toFixed(2);
            if(title==='guard'||title==='scar')u.st.hp=Math.round(u.st.hp*1.03);
            if(u.level<=8)u.tactics.chance=Math.min(100,u.tactics.chance+5);
          }
        }
      }
      const officer=g.units.find(u=>u.general);
      if(officer){
        const [label,style,cls,land,line]=FIELD_PROFILES[officer.generalKit];
        const favored=land===spec.terrain || land==='hill' && spec.ground?.zones?.some(z=>z.kind==='hill') || land==='gate' && spec.site?.tier>=2;
        const life=this.officerLife(officer.general);
        const bonus=Math.min(5,life.wins)+(life.promoted?2:0)+(favored?3:0);
        g.command={name:officer.named,label,line,style,bonus};
        g.units.forEach((u,i)=>{
          if(u.mon || u.engine)return;
          if(i && !u.unique && !u.named && !u.warElite && i%4===1){
            u.cls=cls;u.look={...u.look,cls};
            u.sk=[CLASS_SKILLS[cls].b,MEMBER_ACTIVE[cls]];
          }
          u.st.atk=+(u.st.atk*(1+bonus/100)).toFixed(2);
          u.tactics={style,brain:1000+spec.groups.indexOf(g)*100+i,chance:Math.min(95,64+bonus*3),field:1};
        });
      }
      if(a.damage && c.war && spec.site && g.side===spec.site.defender && g.kind!=='own')
        for(const u of g.units) if(!u.engine)u.st.def=+(u.st.def*(1-a.damage*.025)).toFixed(2);
    }
  },
  localCase(p){
    const s=this.state,h=s.ledger?.chronicle;
    if(!h || !this.guildPosts().includes(p) || h.reliefYear===s.day || s.over)return null;
    const bank=[
      ['해빙기 다리 유실','귀향길의 진창','종자 수레 실종','산길 낙석','새벽 시장 화재'],
      ['강변 제방 붕괴','식수 오염','폭우에 고립된 마을','역병 격리소','곡창의 해충'],
      ['수확물 약탈','장터의 위조 통행증','떠돌이 일꾼의 임금','무너진 풍차','세곡선 좌초'],
      ['설원에 갇힌 순례단','연료를 잃은 여관','동상 환자 급증','끊어진 소금길','동계 숙영지 부족']
    ];
    const i=Stats.mix(s.day,Object.keys(s.provinces).indexOf(p),s.unitSalt||1)%5;
    const cost=40+10*i;
    return {title:bank[this.seasonIndex()][i],cost,year:s.day,season:this.seasonIndex()};
  },
  settleCase(p,mode,offer){
    const s=this.state,x=this.localCase(p);
    if(!x || x.year!==offer?.year || x.season!==offer.season || !['fund','supply','work'].includes(mode))return false;
    const a=this.district(p);
    if(mode==='fund'){
      if(s.gold<x.cost)return false;
      s.gold-=x.cost;this.rebuild(p,1);
    }else if(mode==='supply'){
      if(!(s.herbs>=2))return false;
      s.herbs-=2;this.rebuild(p,2);
    }else{
      const team=this.ownCompanies().find(c=>!c.missionId && this.stationOf(c)===p &&
        this.availableMembers(c).filter(m=>m.fatigue<=75).length>=3);
      if(!team)return false;
      for(const m of this.availableMembers(team).filter(m=>m.fatigue<=75).slice(0,3))m.fatigue+=20;
      this.rebuild(p,1);
      if(a.refugees>0)a.refugees--;
    }
    s.ledger.chronicle.reliefYear=s.day;
    this.rememberGuild('영지',PROVINCES[p].name+' · '+x.title+' 해결 · '+({fund:'복구비 지원',supply:'약초 지원',work:'단원 파견'})[mode]);
    this.saveManagement();return true;
  },
  vaultTheme(n){
    return [
      ['침묵의 왕묘','',0],
      ['유리 조선소','파도에 잠긴 선체에서 조선공들의 항해일지를 건져라.',1,'escort','magic'],
      ['별을 삼킨 첨탑','별빛으로만 읽히는 좌표를 맞춰 첨탑을 멈춰라.',2,'magic','defense'],
      ['붉은 대장간','잿물에 잠긴 주조로에서 잃어버린 왕관의 거푸집을 찾아라.',1,'hunt','escort'],
      ['나선 수목원','순간마다 바뀌는 뿌리의 길을 지도에 옮겨라.',2,'explore','hunt'],
      ['묻힌 원형극장','마지막 검투사의 이름을 불러 관중의 망령을 달래라.',3,'defense','magic'],
      ['창백한 등대','빙하에 갇힌 등대지기의 마지막 신호를 복원하라.',2,'escort','explore'],
      ['검은 종루','열세 번째 종이 울리기 전 봉인된 추를 끊어라.',3,'magic','hunt'],
      ['황혼의 천문대','일식이 끝나기 전에 황금 톱니를 제자리에 놓아라.',2,'explore','defense'],
      ['달무리 서고','도난당한 족보의 뒷장을 찾아 수호자의 본명을 밝혀라.',3,'hunt','magic'],
      ['가시 왕좌','왕의 그림자가 버티는 회랑에서 가시를 불태워라.',3,'defense','hunt'],
      ['끝없는 납골당','대열의 끝을 노리는 망자들로부터 장례 행렬을 지켜라.',4,'escort','defense']
    ][n%12];
  },
  planChoices:{
    priority:['우선 표적',{auto:'자율',chief:'적 지휘관',support:'치유사',shooter:'사격수',weak:'부상자'}],
    line:['방어선',{free:'자유 전진',home:'본진 방어',middle:'중앙선 유지'}],
    engage:['교전 개시',{now:'즉시',wait:'3초 대기',contact:'적 접근 시'}],
    withdraw:['이탈 조건',{none:'지휘관 판단',critical:'부대 체력 20%',early:'부대 체력 35%'}],
    relief:['예비대 투입',{auto:'기본',early:'전선 손실 15%',late:'전선 손실 50%',center:'중앙 손실 30%'}]
  },
  warChoices:{
    duty:['전담 임무',{auto:'기본 작전',pin:'중앙 고정',wing:'양익 포위',escort:'전차 밀착 호위',archers:'후방 사격수 견제'}],
    opening:['성벽 돌파 시',{keep:'임무 유지',rush:'돌파구 돌격',archers:'사격수 추격',regroup:'전열 재정비'}],
    decapitate:['적 장군 전사 시',{keep:'임무 유지',pursue:'잔병 추격',regroup:'전열 재정비'}]
  },
  // Read only the deployment snapshot. Later roster and preset changes do not affect the report.
  pursuitReportText(t){
    const reason={pending:'추격 중 표적 검토 없음',noCaptain:'전환 시 대장 부재',
      noPlan:'표적 검토 시 추격 지시 미적용',evaluated:'지시 적용 중 부상 표적 없음'};
    return '추격 전환 · '+(t.pursuitAimAt!=null?t.pursuitAimAt+'초 부상자 우선순위 첫 적용':
      reason[t.pursuitStatus]||'부상자 우선순위 적용 기록 없음');
  },
  reserveReportText(r){
    if(!r)return '';
    const mode=({gate:'성벽 돌파',general:'적 장군 전사'})[r.mode]||this.planChoices.relief[1][r.mode]||'기본';
    const reason=({gate:'성벽 돌파',general:'적 장군 전사',hit:'예비대 피격',command:'지휘 공백',
      loss:'전선 손실',timeout:'대기 시간 경과'})[r.reason];
    return '예비대 지시 · '+mode+' / '+(reason?r.at+'초 '+r.front+' 투입 · '+reason:'전투 종료까지 미투입');
  },
  raidOrderText(group,size){
    if(group?.kind!=='own'||![30,50].includes(size))return '';
    const base=group.units?.[0]?.tactics?.directive||'auto',p=group.plan||{};
    const label=k=>this.raidOrders[k]?.[0]||this.fieldOrders[k]?.[0]||this.fieldOrders.auto[0];
    const stages=['경계 '+label(base),'격노 '+label(p.rage||base)];
    if(size===50)stages.push('폭주 '+label(p.frenzy||base));
    return stages.join(' → ')+(p.priority==='part'?' · 부위 집중':'');
  },
  cleanPlan(raw,c){
    const plan={};
    for(const [k,[,choices]] of Object.entries(this.planChoices))
      if(Object.hasOwn(choices,raw[k]) && raw[k]!==Object.keys(choices)[0])plan[k]=raw[k];
    if(!c.raidSize){
      for(const [k,[,opts]] of Object.entries(this.warChoices))
        if(Object.hasOwn(opts,raw[k]) && raw[k]!==Object.keys(opts)[0])plan[k]=raw[k];
      if(['gate','general'].includes(raw.relief))plan.relief=raw.relief;
    }
    if(c.raidSize && raw.priority==='part')plan.priority='part';
    if(c.raidSize) for(const k of ['rage','frenzy'])
      if((k==='rage'||c.raidSize===50) && raw[k]!=='auto' && (Object.hasOwn(this.fieldOrders,raw[k])||Object.hasOwn(this.raidOrders,raw[k])))plan[k]=raw[k];
    return plan;
  }
});

// Campaign-wide records live with the existing annual ledger. Battle inputs only
// contain the effects active at muster, never references to mutable equipment.
Object.assign(Game,{
  spoils(){
    return this.state.ledger.workshop??={parts:{},plans:[],ore:0};
  },
  partNames:{
    '숲 트롤':'재생근','전갈 거인':'독침','설인':'빙정','서리 트롤':'서리핵','리치의 망령':'혼석','와이번':'익막',
    '황야의 송곳니':'송곳니','해안 집게거인':'집게발','천둥발굽 베헤모스':'뇌각','가시왕 모르단':'독가시',
    '검은 늪의 히드라':'맹독샘','모래잠복자 카르둠':'모래비늘','빙관의 거신':'빙관',
    '잿불룡 발카르':'화염낭','황혼의 심판자':'황혼석','심해군주 네레이':'심해진주','녹각왕 에르딘':'녹각',
    '황금갑충 케프라':'갑각','설야의 파수꾼':'빙우','심연아귀 루멘':'유인등','화산군주 라가르':'용암핵',
    '흉몽나방 베스페라':'몽진','폭풍조 아르켄':'뇌우깃','일식룡 모르바':'일식린'
  },
  designs:{
    rotate:['plate','교대 방패','교대 시 자신과 교대자에게 최대 체력 16% 보호막 · 4초간 부대의 거수 공격 피해 +50%'],
    scatter:['bow','풍절궁','산개 회피 시 해당 피해 추가 50% 감소 · 4초간 부대의 거수 공격 피해 +50%'],
    guard:['amulet','수호 부적','후열 보호 시 대신 받는 피해 44% 감소 · 4초간 부대의 거수 공격 피해 +50%'],
    flank:['dagger','매복검','측면 돌파 중 후열에 주는 피해 40% 증가']
  },
  partDesign(enemy){
    const a=this.raidPatterns[enemy];
    return a.pressure?'rotate':a.blast?'scatter':a.skill.snipe?'guard':'flank';
  },
  collectSpoils(c,won,report){
    if(!won || !(c.raidSize||c.ruin))return;
    const w=this.spoils();
    if(c.raidSize && Object.hasOwn(this.raidPatterns,c.enemy)){
      const n=report.battle?.debrief?.broken?2:1;
      w.parts[c.enemy]=(w.parts[c.enemy]||0)+n;
      report.notes.push((n===2?'부위 파괴 · ':'')+c.enemy+'의 '+this.partNames[c.enemy]+' ×'+n+' · 대장간 소재');
    }
    if(c.ruin && c.ruin.step>=2){
      const missing=Object.keys(this.designs).filter(k=>!w.plans.includes(k));
      if(missing.length){
        const k=missing[Stats.mix(c.id,this.state.day,471)%missing.length];
        w.plans.push(k);report.notes.push('고대 도면 발견 · '+this.designs[k][1]+' 개량 해금');
      }else{w.ore++;report.notes.push('고대 합금 광석 +1');}
    }
  },
  runeScale(it){
    return it.tempered?1.5+(this.state.ledger?.workshop?.research||0)/10:1;
  },
  // A quote is rechecked when the player confirms it. No automatic payments.
  investment(p=null){
    const s=this.state,lab=p===null;
    if(!this.yearTurns||!s.ledger||s.over||(!lab&&!this.guildPosts().includes(p)))return null;
    const o=lab?s.ledger.workshop:s.ledger.offices?.[p];
    const level=(lab?o?.research:o?.campus)||0;
    const cost=(lab?[1800,4200,8000]:[2400,4800,9000])[level];
    const name=lab?'고대 장비 연구':this.postName(p)+' 연수원';
    const effect=lab?'단계당 개량 장비의 기본 전술 효과 배율 +0.1':'단계당 결산 시 대기 중인 주둔 단원 경험치 +20, 피로 −4';
    const why=!cost?'최고 단계':lab
      ?s.facilities.forge<4?'대장간 4단계 필요':!o?.plans?.length?'고대 도면 1종 필요':''
      :!this.officeTeam(p).some(m=>m.id===o?.id&&m.status==='idle')?'대기 중인 지부장 필요':'';
    return {level,cost,name,effect,why:why||(s.gold<cost?'금화 부족':'')};
  },
  investLongTerm(p,stage){
    const q=this.investment(p),s=this.state;
    if(!q||q.why||q.level!==stage)return false;
    if(p===null)this.spoils().research=stage+1;
    else this.office(p).campus=stage+1;
    s.gold-=q.cost;
    const key=p===null?'development':'postSpend';
    if(s.accounts)s.accounts[key]=(s.accounts[key]||0)+q.cost;
    this.rememberGuild(p===null?'유산':'영지',q.name+' '+(stage+1)+'단계 · −'+q.cost+'금');
    this.saveManagement();
    return true;
  },
  runeText(it){
    const bonus=it.rune==='flank'?'':' · 지시 일치 시 거수 피해 +'+Number((14*this.runeScale(it)).toFixed(1))+'% (반격과 중복 불가)';
    return this.designs[it.rune][2]+bonus+(it.tempered?' · 기본 효과 ×'+this.runeScale(it):'');
  },
  smith(enemy,id){
    const s=this.state;
    if(!this.yearTurns || !s.ledger || s.over || !Object.hasOwn(this.raidPatterns,enemy))return false;
    const w=this.spoils(),k=this.partDesign(enemy),[base,title]=this.designs[k];
    const old=id!=null && s.inventory.find(it=>it.id===id && it.sourceBeast===enemy && it.rune===k);
    const cost=old?360:240;
    if(s.facilities.forge<2 || s.gold<cost || !(w.parts[enemy]>0) ||
       (id!=null && (!old || old.tempered || !w.plans.includes(k))))return false;
    w.parts[enemy]--;s.gold-=cost;
    if(s.accounts)s.accounts.development=(s.accounts.development||0)+cost;
    const it=old||this.makeItem(base,this.raidPatterns[enemy].tier?5:4);
    if(old){
      it.tempered=true;
      for(const stat of Object.keys(it.bonus)){
        it.bonus[stat]+=2;
        if(it.base0)it.base0[stat]+=2;
      }
      it.name='고대식 '+it.name;
    }else{
      it.name=enemy+'의 '+title;it.sourceBeast=enemy;it.rune=k;
      s.inventory.push(it);
    }
    this.rememberGuild('유산',it.name+(old?' 개량':' 제작')+' · '+cost+'금');
    this.saveManagement();return true;
  },
  postTypes:{
    mountain:['산악 광산','광석 2개 생산 · 광석 3개로 중갑 제작'],
    coast:['무역항','교역 수익 45금 · 외국인 숙련병'],
    forest:['숲 감시대','주둔 궁병과 정찰병(도적)에게 경험치 45'],
    capital:['수도 공관','영주 우호 +2 · 잠재력 95 인재'],
    frontier:['변방 개척단','현지 소탕 의뢰 추가 · 성공 시 개척 진척']
  },
  postKind(p){
    const a=PROVINCES[p];
    return a.capital?'capital':['mountain','coast','forest'].includes(a.terrain)?a.terrain:'frontier';
  },
  officeTeam(p){
    return this.ownCompanies().filter(co=>this.stationOf(co)===p).flatMap(co=>this.members(co));
  },
  office(p){
    const s=this.state;
    return (s.ledger.offices??={})[p]??={mode:'local',clear:0};
  },
  appointPost(p,id,mode){
    const s=this.state;
    if(!this.yearTurns || s.over || !this.guildPosts().includes(p) ||
      !['local','train','trade'].includes(mode) || !this.officeTeam(p).some(m=>m.id===id && m.status==='idle'))return false;
    Object.assign(this.office(p),{id,mode});
    this.rememberGuild('영지',this.postName(p)+' 지부장 · '+s.mercs.find(m=>m.id===id).name);
    this.saveManagement();return true;
  },
  officeYear(){
    const s=this.state;
    for(const p of this.guildPosts()){
      const o=s.ledger.offices?.[p],crew=this.officeTeam(p).filter(m=>m.status==='idle');
      if(!o || !crew.some(m=>m.id===o.id) || o.year===s.day)continue;
      o.year=s.day;
      const k=this.postKind(p),owner=s.provinces[p].owner;
      let note;
      if(o.mode==='trade'||k==='coast'&&o.mode==='local'){
        const gain=Math.round((o.mode==='trade'?25:45)*this.warMarket(p).route/100);
        s.gold+=gain;note='교역 +'+gain+'금';
      }else if(o.mode==='train'||k==='forest'){
        const students=crew.filter(m=>o.mode==='train'||['archer','rogue'].includes(m.cls));
        for(const m of students)this.gainExp(m,o.mode==='train'?18:45,Stats.rng(Stats.mix(m.id,s.day,452)),'training');
        note=students.length+'명 훈련';
      }else if(k==='mountain'){this.spoils().ore+=2;note='광석 +2';}
      else if(k==='capital'){
        if(FACTION_KEYS.includes(owner)&&!this.isDestroyed(owner)){this.changeStanding(owner,2);note=FACTIONS[owner].name+' 사절 파견';}
        else note='교섭할 영주 없음';
      }else{
        const c=this.latePay(this.makeContract({province:p,issuer:'locals',type:'hunt'}));
        Object.assign(c,{post:p,expires:s.day,pioneer:true});
        this.quoteLocal(c);
        s.contracts.push(c);note='개척 의뢰 · '+c.title;
      }
      if(o.campus){
        for(const m of crew){
          m.fatigue=Math.max(0,(m.fatigue||0)-4*o.campus);
          this.gainExp(m,20*o.campus,Stats.rng(Stats.mix(m.id,s.day,453)),'training');
        }
        note+=' · 연수원 '+crew.length+'명 수료';
      }
      o.last=note;this.rememberGuild('영지',this.postName(p)+' · '+note);
    }
  },
  localOrder(p){
    const s=this.state;
    if(!this.yearTurns||s.over||!this.guildPosts().includes(p))return false;
    const k=this.postKind(p),o=this.office(p),armor=k==='mountain',price=armor?180:k==='capital'?520:340;
    if(!['mountain','capital','coast'].includes(k)||s.gold<price||o.bought===s.day||
      !this.officeTeam(p).some(m=>m.id===o.id&&m.status==='idle'))return false;
    if(armor){
      if(this.spoils().ore<3)return false;
      this.spoils().ore-=3;s.inventory.push(this.makeItem('plate',5));
    }else{
      if(this.bedsUsed()>=this.capacity())return false;
      const cls=['warrior','mage','archer','rogue','cleric'][Stats.mix(s.day,PROVINCE_KEYS.indexOf(p))%5];
      const m=this.makeVeteran(cls,this.veteranLevel(),Stats.rng(Stats.mix(s.day,s.nextId,225)),{gv:k==='capital'?95:82});
      m.formerGuild=k==='capital'?'수도 사관학교':'외국 상단 호위대';
      this.enlist(m,s.day-26);
      this.rememberGuild('인물',this.postName(p)+' 추천 · '+m.name+' 합류');
    }
    s.gold-=price;o.bought=s.day;
    if(s.accounts)s.accounts.postSpend=(s.accounts.postSpend||0)+price;
    this.saveManagement();return true;
  },

  rivalContest(){
    const s=this.state;
    if(!s.ledger||s.day<4||!this.battleMode())return;
    delete s.ledger.contest;
    const eligible=s.rivalry.teams.filter(t=>t.power>=5 && t.pact<s.day && !t.plan.backed);
    if(!eligible.length)return;
    const t=eligible[s.day%eligible.length];
    const keys=[30,50,'ancient','calamity'].slice(0,t.power>=9?4:t.power>=7?2:1);
    const key=keys[s.day%keys.length],r=this.monsterRaidPlan(key);
    const it=s.shop.filter(it=>it.tier>=3 && t.purse>=it.tier*15).sort((a,b)=>b.tier-a.tier)[0];
    const race=s.ledger.contest={year:s.day,team:t.name,key,enemy:r?.enemy,item:it?.id,goods:it?.name};
    if(r||it)this.log(t.name+' · 가을에 '+[r?.enemy,it?.name].filter(Boolean).join(' 및 ')+' 선점 시도','event');
    return race;
  },
  settleContest(){
    const s=this.state,r=s.ledger?.contest;
    if(!r||r.year!==s.day||r.done)return;
    r.done=true;
    const t=s.rivalry.teams.find(t=>t.name===r.team);
    if(!t||t.pact>=s.day||t.plan.backed)return;
    const it=s.shop.find(it=>it.id===r.item);
    if(it&&t.purse>=it.tier*15){
      s.shop.splice(s.shop.indexOf(it),1);
      const m=[...t.roster].sort((a,b)=>b.level-a.level)[0];
      t.purse-=it.tier*15;m.gear=Math.max(it.tier,m.gear||0);m.relic=it.name;
      this.noteRival(t,m.name+' · '+it.name+' 구입');
      this.log(t.name+'에서 '+it.name+' 선점','event');
    }
    const plan=this.monsterRaidPlan(r.key);
    if(!plan||plan.done||plan.enemy!==r.enemy)return;
    const success=Stats.mix(s.day,s.unitSalt||1,t.generation,891)%100<this.rivalOdds(t)*.65;
    if(success){
      (s.raidYear??={})[r.key]=s.day;
      s.contracts=s.contracts.filter(c=>!c.raidSize||c.enemy!==r.enemy);
      t.purse=Math.min(300,t.purse+45);
      for(const m of t.roster)m.level=Math.min(30,m.level+1);
      r.taken=true;
    }else t.purse=Math.max(0,t.purse-25);
    const note=t.name+' · '+r.enemy+(success?' 토벌 선점':' 토벌 실패 · 출격 가능');
    this.log(note,'event');this.rememberGuild('경쟁단',note);this.noteRival(t,note);
  },
  splitBand(t,i){
    const s=this.state,teams=s.rivalry.teams;
    if(teams.length>=16||t.split||t.power<8||t.purse<130||t.roster.every(m=>m.level<10))return;
    const m=[...t.roster].sort((a,b)=>b.level-a.level)[0];
    const name=t.name+' 별동대';
    if(teams.some(x=>x.name===name))return;
    t.split=true;t.power-=2;t.purse-=80;
    const band={name,since:s.day,chief:m.name,born:m.born,specialty:t.specialty,power:4,generation:1,purse:80,
      roster:[],records:[],wins:0,losses:0,pact:0,bond:0,split:true,origin:t.name,formerChief:m.former};
    this.replaceRival(t,i,t.roster.indexOf(m));
    for(const cls of ['warrior','archer','cleric']){
      band.roster.push({cls});this.replaceRival(band,teams.length,band.roster.length-1);
    }
    this.rivalPlan(band,teams.length);teams.push(band);
    this.rememberGuild('경쟁단',t.name+' 분열 · '+m.name+'의 '+name+' 독립');
  },
  serviceBook(m){
    const s=this.state;
    return (s.ledger.people??={})[m.id]??={name:m.name,id:m.id,joined:s.enlisted?.[m.id]??s.day,
      runs:0,wins:0,kills:0,battles:[],titles:[],masters:[]};
  },
  serviceEntry(m,c,r,won,report){
    const s=this.state,a=this.serviceBook(m);
    a.runs++;a.wins+=Number(won);a.kills+=r.bt?.kills||0;
    if(this.isCaptain(m)){
      a.command??=s.day;
      a.led=(a.led||0)+1;
      if(won)a.victories=(a.victories||0)+1;
    }
    if(!(c.boss||c.war||c.raidSize||c.ruin?.guardian||r.dead||r.bt?.kills>=3))return;
    const line=s.day+'년 '+c.title+' · '+(won?'승리':'패배')+' · '+(r.bt?.kills||0)+'처치'+(r.dead?' · 전사':r.down?' · 쓰러짐':r.fled?' · 퇴각':'');
    a.battles.unshift(line);a.battles.length=Math.min(a.battles.length,12);
    if(!won||r.dead||r.down||r.fled)return;
    const title=c.raidTier==='calamity'?'재앙을 넘은 자':c.raidTier==='ancient'?'태고의 증인':
      c.ruin?.guardian?'봉인의 수호자':c.operation?.stage==='assault'?'성벽을 넘은 자':c.raidSize?'거수 사냥꾼':null;
    if(title&&!a.titles.includes(title)){
      a.titles.push(title);this.careerEvent(m,title+' · '+c.title);
      report.notes.push(m.name+' · 「'+title+'」 획득');
    }
  },
  farewell(m,end){
    const a=this.serviceBook(m);
    a.end=end;a.left=this.state.day;
  }
});
