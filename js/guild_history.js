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
      const t={name,chief,specialty,power:4+i%3,generation:1,born:s.day-30-i,records:[],purse:120,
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
        t.patron=owner;t.term=s.day+2;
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
  equipmentRecord(m,cb,c,won){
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
    return a ? (a.named?'명품 · ':'')+a.runs+'전 '+a.kills+'처치 · '+a.users.map(x=>x.name).join(' → ')+
      (a.bosses.length?' · 격파 '+a.bosses.join(', '):'') : '';
  },
  prepareField(c,spec,units){
    const s=this.state,h=s.ledger?.chronicle;
    if(!h)return;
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
  cleanPlan(raw,c){
    const plan={};
    for(const [k,[,choices]] of Object.entries(this.planChoices))
      if(Object.hasOwn(choices,raw[k]) && raw[k]!==Object.keys(choices)[0])plan[k]=raw[k];
    if(c.raidSize) for(const k of ['rage','frenzy'])
      if((k==='rage'||c.raidSize===50) && raw[k]!=='auto' && (Object.hasOwn(this.fieldOrders,raw[k])||Object.hasOwn(this.raidOrders,raw[k])))plan[k]=raw[k];
    return plan;
  }
});
