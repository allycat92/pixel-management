'use strict';

// A front belongs to one declaration. Never carry an old expedition into a rematch.
Object.assign(Game,{
  regularFront(w){
    return !!(this.yearTurns && this.state.ledger?.chronicle && w && !w.rebel && !w.scourge &&
      !w.calamity && !w.total && !w.annih && !this.tbNoPeace(w));
  },
  warFront(w){
    if(!this.regularFront(w))return null;
    if(!w.front){
      const side=f=>{
        const d=this.doctrine(f);
        const defensive=['north','elves','marsh'].includes(f) || d.defense>=1.1;
        const goal=d.aggression>=1.2?'영토 확장':defensive?'국경 사수':'보급로 장악';
        return {goal,supply:100,merit:0};
      };
      const l=this.state.ledger;
      l.frontSerial=(l.frontSerial||0)+1;
      w.front={id:l.frontSerial,year:w.start,[w.a]:side(w.a),[w.b]:side(w.b)};
    }
    return w.front;
  },
  // Prices and access are derived from live fronts. A treaty reopens that route immediately.
  warMarket(p=homeProvince()){
    const s=this.state,out={inflation:0,route:100,detour:false};
    if(!this.yearTurns || !s.ledger?.chronicle || !s.provinces[p])return out;
    const f=this.owner(p);
    let local=0,world=0;
    for(const w of s.wars){
      const years=s.day-w.start+1;
      if(years<4 || !this.regularFront(w))continue;
      world+=Math.min(3,years-3);
      if(f!==w.a && f!==w.b)continue;
      const supply=w.front?.[f].supply??100;
      const border=this.frontOf(f,f===w.a?w.b:w.a);
      const exposed=border.includes(p);
      const closed=border.length && (supply<=40 || years>=8);
      if(closed)out.route=Math.min(out.route,exposed?0:50);
      local=Math.max(local,Math.min(14,2*(years-3))+(supply<=40?5:0));
    }
    if(s.scourge){
      const t=this.regionalDisruption(p);
      if(t){out.route=Math.min(out.route,t>=2?0:50);local+=5*t;}
    }
    if(out.route<100 && this.district(p).detourUntil>=s.day){
      out.detour=true;out.route=100;
    }
    out.inflation=Math.min(30,Math.min(8,world)+local+(out.route<100?5:0));
    return out;
  },
  marketPrice(base,p){
    return base+Math.round(base*this.warMarket(p).inflation/100);
  },
  postTrade(p,base){
    const market=this.warMarket(p);
    return Math.floor(base*market.route/100);
  },
  frontPressure(w,att){
    const x=this.warFront(w);
    if(!x)return 1;
    const def=w.a===att?w.b:w.a;
    return (70+x[att].supply*0.3)/(70+x[def].supply*0.3);
  },
  frontYear(w){
    const s=this.state,x=this.warFront(w);
    if(!x || x.year>=s.day)return;
    x.year=s.day;
    for(const f of [w.a,w.b]){
      const enemy=f===w.a?w.b:w.a,a=x[f];
      const p=this.frontOf(f,enemy)[0]||this.provincesOf(f)[0];
      if(!p)continue;
      const z=s.ledger.chronicle.districts[p]??=this.district(p);
      const drain=6+z.damage+Math.min(5,this.warsOf(f).length-1);
      a.supply=clamp(a.supply-drain+(a.goal==='보급로 장악'?2:0),0,100);
      if(a.supply<=40){
        z.raided=s.day;
        w.weariness+=2;
        if(!a.shortage){
          a.shortage=true;
          this.rememberGuild('전역',FACTIONS[f].name+' 보급난 · '+PROVINCES[p].name+' 피란 시작');
        }
      }else a.shortage=false;
    }
    if(s.day-w.start>=4)w.weariness+=1;
  },
  truceReason(w){
    const x=this.warFront(w),s=this.state;
    if(!x)return '특수 전쟁은 중재할 수 없습니다';
    if(s.missions.some(m=>m.contract.war && this.war(m.contract.issuer,m.contract.target)===w))return '파견 부대 귀환 대기';
    if(x[w.a].merit+x[w.b].merit<3)return '합산 공헌 3 필요';
    if(Math.min(this.standing(w.a),this.standing(w.b)) < -30)return '양국 평판 −30 이상 필요';
    for(const f of [w.a,w.b]){
      const a=x[f],lead=w.score*(f===w.a?1:-1);
      const threshold=a.goal==='영토 확장'&&lead<30?55:a.goal==='국경 사수'&&lead>=0?20:35;
      if(a.supply>25 && w.weariness<threshold && lead<60)
        return FACTIONS[f].short+' 거부 · 피로 '+threshold+' 또는 보급 25 이하 필요';
    }
    return '';
  },
  underTruce(a,b){
    const s=this.state;
    return this.yearTurns && (s.ledger?.treaties?.[relKey(a,b)]?.until||0)>=s.day;
  },
  mediationTerms(w){
    const sides=[w.a,w.b].map(f=>{
      const border=this.frontOf(f,f===w.a?w.b:w.a);
      const damage=Math.max(0,...border.map(p=>this.district(p).damage));
      return {f,damage,fee:180+30*damage};
    });
    return {sides,fee:sides[0].fee+sides[1].fee};
  },
  peaceIncome(p){
    const s=this.state,f=this.owner(p),a=this.district(p);
    if(!a.peace || !Object.values(s.ledger.treaties||{}).some(t=>t.until>=s.day &&
      (t.a===f || t.b===f) && !this.atWar(t.a,t.b)))return 0;
    return this.postTrade(p,20+5*a.trade);
  },
  peaceOrders(w){
    const s=this.state,sites=[w.a,w.b].flatMap(f=>this.provincesOf(f)).filter(p=>this.provinceOpen(p));
    if(!sites.length)return 0;
    const damaged=[...sites].sort((a,b)=>this.district(b).damage-this.district(a).damage)[0];
    const market=sites.sort((a,b)=>this.district(b).trade-this.district(a).trade).find(p=>p!==damaged)||damaged;
    for(const [province,type,title] of [[damaged,'defense','전후 복구단 경비'],[market,'escort','교역로 재개 호위']]){
      const c=this.makeContract({province,type,issuer:'locals',title:title+' · '+PROVINCES[province].name,
        level:Math.max(2,PROVINCES[province].tier+1),noDeadline:true});
      c.peaceOrder=type==='defense'?'repair':'trade';
      c.restoration=type==='defense';
      c.expires=s.day+3;
      c.reward+=120;
      s.contracts.unshift(c);
    }
    return 2;
  },
  brokerTruce(id){
    const s=this.state,w=s.wars.find(v=>v.front?.id===id);
    if(s.over || !w || this.truceReason(w))return false;
    const {fee}=this.mediationTerms(w);
    this.endWar(w.a,w.b,'용병단의 중재로');
    s.gold+=fee;
    for(const h of this.greatKeepers())this.shiftSeal(h,-3,0,-8,'강화 중재');
    const orders=this.peaceOrders(w);
    const treaties=s.ledger.treaties??={};
    treaties[relKey(w.a,w.b)]={a:w.a,b:w.b,until:s.day+3};
    for(const f of [w.a,w.b])this.changeStanding(f,4);
    this.directorFeat('envoy');
    this.rememberGuild('전역','강화 중재 성공 · 수수료 +'+fee+'금 · 우선 의뢰 '+orders+'건 · 양국 평판 +4 · '+(s.day+3)+'년까지 불가침');
    this.saveManagement();return true;
  },
  closeFront(w){
    const s=this.state,x=w.front;
    if(!x || x.closed)return;
    x.closed=true;
    s.contracts=s.contracts.filter(c=>c.frontId!==x.id);
    const a=x[w.a].merit,b=x[w.b].merit;
    if(!a && !b)return;
    const f=a>=b?w.a:w.b,net=Math.abs(a-b);
    const lead=w.score*(w.a===f?1:-1);
    const pay=Math.min(480,net*(lead>=60?32:lead<=-60?12:22));
    const line=FACTIONS[w.a].name+' '+a+'점 · '+FACTIONS[w.b].name+' '+b+'점 · 상계 후 종전 포상 '+pay+'금';
    s.gold+=pay;
    this.rememberGuild('전역',line);this.log(line,'good');
    s.pendingReports.push({special:'news',title:'전쟁 공헌 정산',factions:[w.a,w.b],text:line});
  },
  frontOrder(w,f){
    const x=this.warFront(w),s=this.state;
    if(!x || ![w.a,w.b].includes(f) || !this.willHire(f) || x.posted===s.day)return null;
    const target=f===w.a?w.b:w.a;
    const hired=this.rivalInBattle({war:true,target});
    const enemy=hired?.feud?hired:null;
    const lead=w.score*(w.a===f?1:-1);
    const [label,type,effect]=enemy?['복수전 · '+enemy.name,'raid','승리 시 원한 해소 · 공헌 +2 추가']:
      lead<=-30?['철수 엄호','warDefense','승리 시 전선 복구 2 · 보급 +10']:
      x[f].supply<=45 || lead<0?['긴급 증원','warDefense','승리 시 보급 +25']:
      ['후방 교란','sabotage','승리 시 적 보급 −20'];
    const own=type==='warDefense',owner=own?f:target;
    const province=[...(own?this.frontOf(f,target):this.reachable(f,target)),...this.provincesOf(owner)]
      .find(p=>this.provinceOpen(p));
    if(!province && !own){
      const base=this.provincesOf(f).find(p=>this.provinceOpen(p));
      if(base)return {label:'긴급 증원',type:'warDefense',effect:'승리 시 보급 +25',province:base,issuer:f,target};
    }
    if(!province)return null;
    return {label,type,effect,province,issuer:f,target,revenge:enemy?.name};
  },
  postFront(id,f){
    const s=this.state,w=s.wars.find(v=>v.front?.id===id);
    const o=this.frontOrder(w,f);
    if(!o || s.over)return false;
    const c=this.makeContract(o);
    c.title=o.label+' · '+PROVINCES[o.province].name;
    c.order=o;c.frontId=id;c.expires=s.day+1;
    c.reward=Math.round(c.reward*0.75);
    s.contracts.unshift(c);w.front.posted=s.day;
    this.rememberGuild('전역',FACTIONS[f].name+' 요청 · '+c.title);
    this.saveManagement();return true;
  },
  opposingBand(fought){
    const group=fought?.spec?.groups.find(g=>g.side===1 && g.rivalGuild);
    return group && this.state.rivalry.teams.find(t=>t.name===group.rivalGuild);
  },
  rememberFallen(fought,dead,report){
    const t=this.opposingBand(fought);
    if(!t || !dead.length)return;
    t.feud=[t.feud,...dead.map(m=>m.name)].filter(Boolean).join(', ');
    t.bond=-5;t.pact=0;
    const line=t.name+' 상대 전사 · '+t.feud+'의 복수를 맹세했습니다';
    this.rememberGuild('경쟁단',line);report.notes.push(line);
  },
  frontMerit(c,a){
    const goal=a.goal==='국경 사수'?c.type==='warDefense'||c.campaign?.side==='defense':
      a.goal==='보급로 장악'?['sabotage','rescue'].includes(c.type):['raid','siege'].includes(c.type)||c.campaign?.side==='attack';
    return (c.campaign?4:1)+(goal?2:0);
  },
  fieldResult(c,won,report,fought){
    const t=this.opposingBand(fought),revenge=won && !!t?.feud;
    if(revenge){
      report.notes.push(t.feud+'의 복수 달성 · '+t.name);
      delete t.feud;
    }
    if(!c.frontId)return;
    const w=this.war(c.issuer,c.target),x=w?.front;
    if(!x || x.id!==c.frontId || x.closed || !this.regularFront(w))return;
    const a=x[c.issuer],b=x[c.target],o=c.order;
    const base=this.frontMerit(c,a);
    const merit=won?base+(revenge?2:0):0;
    a.merit+=merit;
    let shift=won && base>(c.campaign?4:1)?4:0;
    if(won && o){
      if(o.label==='긴급 증원')a.supply=Math.min(100,a.supply+25);
      if(o.label==='철수 엄호'){a.supply=Math.min(100,a.supply+10);this.rebuild(c.province,2);}
      if(o.label==='후방 교란')b.supply=Math.max(0,b.supply-20);
    }
    for(const side of report.commandLoss||[]){
      const line=side===1?b:a;
      line.supply=Math.max(0,line.supply-12);
      shift+=side===1?8:-8;
      w.weariness+=3;
      report.notes.push((side===1?'적':'아군')+' 지휘부 손실 · 보급 −12, 전황 −8');
    }
    w.score+=w.a===c.issuer?shift:-shift;
    report.notes.push(FACTIONS[c.issuer].short+' 공헌 +'+merit+' (누계 '+a.merit+') · 보급 '+a.supply+' / 적 '+b.supply);
  },

  reserveBid(id){
    const s=this.state,o=s.rivalry?.offer;
    if(!this.yearTurns || s.over || !o || o.id!==id || o.reserved ||
        !s.contracts.some(c=>c.id===id && this.rivalEligible(c)))return false;
    o.reserved=true;o.bonus=0;
    this.rememberGuild('경쟁단','추가 보수 포기 · 연말까지 우선 수주권 확보');
    this.saveManagement();return true;
  },
  talentRace(){
    const s=this.state,b=s.rivalry;
    const race=b.race;
    if(race){
      const cs=s.captains[race.cap];
      if(race.cap && (cs?.met!=null || cs?.status==='joined'))this.winRace('cap',race.cap);
      else if(race.until<s.day){
        const t=b.teams[race.team];
        if(race.hero){
          const m=s.recruits.find(r=>r.hero===race.hero);
          if(m){
            s.recruits.splice(s.recruits.indexOf(m),1);
            t.guest={m,until:s.day+2};
            t.purse=Math.max(0,t.purse-40);
          }
        }
        this.scoreRival(race.team,false,race.name+' 영입 교섭 선점');
        delete b.race;
      }
      return;
    }
    const eligible=b.teams.map((t,i)=>i).filter(i=>{
      const t=b.teams[i];
      return !t.guest && t.power>=4 && t.pact<s.day && t.purse>=40;
    });
    if(!eligible.length)return;
    const team=eligible[s.day%eligible.length];
    const hero=s.recruits.find(m=>m.hero&&!m.negotiated);
    const cap=Object.keys(s.captains).find(k=>{
      const a=s.captains[k];
      return a.status==='challenge' && a.rumor!=null && a.met==null && !a.negotiated && !a.known;
    });
    if(!hero && !cap)return;
    const candidate=cap?s.captains[cap]:hero;
    candidate.negotiated=true;
    const name=cap?CAPTAINS[cap].name:hero.name;
    b.race={team,cap,hero:cap?null:hero.hero,name,until:s.day+1};
    this.log(b.teams[team].name+'과 '+name+' 영입 경쟁 · '+(s.day+1)+'년까지 '+(cap?'접촉':'영입'),'event');
  },
  winRace(kind,key){
    const b=this.state.rivalry,r=b?.race;
    if(!this.yearTurns || !key || !r || r[kind]!==key)return;
    this.scoreRival(r.team,true,r.name+' 영입 교섭 선점');
    delete b.race;
  },
  rivalDiplomacy(){
    const s=this.state,teams=s.rivalry.teams;
    for(const t of teams){
      if(t.guest && t.guest.until<=s.day){
        s.recruits.unshift(t.guest.m);
        this.rememberGuild('경쟁단',t.guest.m.name+' · '+t.name+' 계약 종료, 재영입 가능');
        delete t.guest;
      }
      if(t.ally && (t.alliedUntil<s.day || !teams.some(u=>u.name===t.ally && u.ally===t.name && t.patron && u.patron===t.patron)))delete t.ally;
    }
    for(const [key,v] of Object.entries(s.ledger.treaties||{}))
      if(v.until<s.day || this.isDestroyed(v.a) || this.isDestroyed(v.b))delete s.ledger.treaties[key];
    const wars=s.wars.filter(w=>this.regularFront(w));
    for(const w of wars)this.warFront(w);
    for(const w of wars)for(const f of [w.a,w.b]){
      if(teams.some(t=>t.patron===f))continue;
      const free=teams.filter(t=>!t.patron && t.pact<s.day && t.power>=3 &&
        !teams.some(u=>u.name===t.ally && u.patron && u.patron!==f));
      const priority=t=>t.power+(t.origin?5:0)+(t.feud?10:0)+(t.offices?.some(p=>this.owner(p)===f)?4:0);
      const t=free.sort((a,b)=>priority(b)-priority(a))[0];
      if(!t)continue;
      t.patron=f;t.term=s.day+2;t.purse=Math.min(300,t.purse+35);
      this.noteRival(t,FACTIONS[f].name+' 참전 계약 · '+t.term+'년까지');
    }
    for(const t of teams){
      if(!t.patron || t.ally)continue;
      const u=teams.find(u=>u!==t && !u.ally && u.patron===t.patron);
      if(!u)continue;
      t.ally=u.name;u.ally=t.name;
      t.alliedUntil=u.alliedUntil=Math.min(t.term,u.term);
      this.rememberGuild('경쟁단',t.name+' · '+u.name+' 연합 · '+t.alliedUntil+'년까지');
    }
    if(s.day>1)this.talentRace();
  }
});

Object.assign(Game,{
  delegatePost(p,id){
    if(!this.yearTurns||this.state.over||!this.guildPosts().includes(p))return false;
    const o=this.office(p);
    if(id!=null&&!this.postCommander(p,id))return false;
    o.commander=id;
    o.dispatchNote=id?'다음 계절 전환부터 위임':'자동 수주 중지';
    this.saveManagement();
    return true;
  },
  postCommander(p,id){
    return this.officeTeam(p).find(m=>m.id===id && m.status==='idle' &&
      (this.isCaptain(m)||this.isAide(m,this.company(m.companyId))));
  },
  commandPolicy(m){
    const {chance,skill,style}=this.tacticsOf(m);
    const risk=style==='rush'?1:['guard','careful'].includes(style)?-1:0;
    return {style,chance,skill,fatigue:65+risk*8,ratio:.72+risk*.09-chance*.001,
      label:({rush:'적극',guard:'보호',careful:'신중',focus:'선별'})[style]||'균형'};
  },
  delegateSeason(){
    const s=this.state;
    if(!this.yearTurns||!this.battleMode()||s.over)return;
    const stamp=s.day*4+this.seasonIndex();
    for(const p of this.guildPosts()){
      const o=s.ledger?.offices?.[p];
      if(!o?.commander||o.delegated===stamp||s.over)continue;
      const chief=this.postCommander(p,o.commander);
      if(!chief){o.dispatchNote='지휘관 부재 · 자동 수주 보류';continue;}
      const policy=this.commandPolicy(chief);
      o.dispatchNote='출격 가능한 현지 즉시 의뢰 없음';
      const crew=this.ownCompanies().filter(t=>!t.missionId&&this.stationOf(t)===p)
        .map(t=>({t,ms:this.availableMembers(t).filter(m=>m.fatigue<policy.fatigue)}))
        .filter(({t,ms})=>ms.length>=3&&ms.includes(this.leader(t)))
        .sort((a,b)=>b.ms.length-a.ms.length||this.leader(b.t).level-this.leader(a.t).level);
      const jobs=s.contracts.filter(c=>c.post===p&&c.expires>=s.day&&this.instantContract(c)&&
        !c.story&&!c.order&&!c.restoration&&!c.scourge&&!c.raidSize&&!c.sponsored&&
        !c.worldJob&&!c.frontId&&!c.sealTask&&!c.invasion&&!c.feudId&&!c.operation&&!c.ruin&&!c.rival&&
        c.issuer==='locals' && !this.expeditionCost(c)).sort((a,b)=>b.reward-a.reward);
      for(const {t,ms} of crew){
        const level=ms.reduce((n,m)=>n+m.level,0)/ms.length;
        const weight=policy.chance/100;
        const ceiling=Math.max(2,Math.floor(level*policy.ratio));
        const score=c=>c.reward/(1+weight*(c.level/ceiling)**2*(policy.style==='focus' ? .45 : 1));
        const job=jobs.filter(c=>c.size<=ms.length&&c.level<=ceiling)
          .sort((a,b)=>score(b)-score(a))[0];
        if(!job)continue;
        o.delegated=stamp;
        if(this.dispatch(job.id,[{companyId:t.id,memberIds:ms.map(m=>m.id)}])===true){
          o.dispatchNote=s.day+'년 '+this.seasons[this.seasonIndex()].name+' · '+t.name+' · '+job.title;
          o.autoJobs=(o.autoJobs||0)+1;
        }
        break;
      }
    }
  },
});

Object.assign(Game,{
  peerage:{
    '강나루 백작령':{trait:'통상 중시',rival:'서부 변경백령',ally:'북로 후작령',loyal:46},
    '서부 변경백령':{trait:'자치 중시',rival:'강나루 백작령',ally:'남부 백작령',loyal:30},
    '동부 변경백령':{trait:'강경파',rival:'북로 후작령',ally:'남부 백작령',loyal:72},
    '남부 백작령':{trait:'향토 방위',rival:'동부 변경백령',ally:'서부 변경백령',loyal:52},
    '북로 후작령':{trait:'왕당파',rival:'동부 변경백령',ally:'강나루 백작령',loyal:80}
  },
  houseBond(a,b){
    const key=[a,b].sort().join('/');
    const base=this.peerage[a]?.rival===b||this.peerage[b]?.rival===a?-20:
      this.peerage[a]?.ally===b||this.peerage[b]?.ally===a?15:0;
    return this.state.court?.bonds[key]??base;
  },
  houseFavor(a){return this.state.court?.favor[a]||0;},
  houseHistory(w,winner,patron){
    const h=this.state.court??={favor:{},bonds:{}};
    const pair=[w.a,w.b].sort().join('/');
    h.bonds[pair]=clamp(this.houseBond(w.a,w.b)+(winner?-12:8),-100,100);
    if(!patron)return;
    for(const a of Object.keys(this.peerage)){
      const delta=a===patron?(winner===a?15:5):[w.a,w.b].includes(a)?-10:Math.sign(this.houseBond(a,patron))*3;
      h.favor[a]=clamp(this.houseFavor(a)+delta,-100,100);
    }
  },
  arms(name){return this.state.armories?.[name]||{fund:0,troops:0,fort:0};},
  armsYear(){
    const s=this.state;
    if(!this.yearTurns||!this.battleMode()||!CAPITALS.crown||s.over)return;
    for(const [name,h] of Object.entries(this.peerage)){
      const count=this.provincesOf('crown').filter(p=>this.crownHouse(p)===name).length;
      if(!count)continue;
      const a=(s.armories??={})[name]??={fund:0,troops:0,fort:0};
      if(a.year===s.day)continue;
      a.year=s.day;
      const enemy=this.arms(h.rival);
      const alert=this.houseBusy(name)||this.houseBond(name,h.rival) < -25;
      a.fund=Math.min(600,a.fund+count*8+(alert?20:0));
      const offensive=h.loyal>=65;
      const key=a.fort<enemy.troops||a.fort===a.troops&&!offensive?'fort':'troops';
      const next=a[key]>=5?(key==='fort'?'troops':'fort'):key;
      const price=100+90*a[next];
      if(a[next]<5&&a.fund>=price){a.fund-=price;a[next]++;}
    }
  },
  peaceCost(){
    const s=this.state,w=s.feud;
    if(!this.feudValid(w)||s.missions.some(m=>m.contract.feudId===w.start)||s.contracts.some(c=>c.feudId===w.start))return 0;
    return 220+Math.max(0,-this.houseBond(w.a,w.b))*4;
  },
  brokerFeud(start){
    const s=this.state,w=s.feud,cost=this.peaceCost();
    if(!cost||w.start!==start||s.gold<cost)return false;
    s.gold-=cost;
    this.finishFeud(null);
    const h=s.court,pair=[w.a,w.b].sort().join('/');
    h.bonds[pair]=Math.min(100,h.bonds[pair]+22);
    for(const name of [w.a,w.b])h.favor[name]=Math.min(100,this.houseFavor(name)+6);
    this.directorFeat('envoy');
    this.log('영지전 중재 · 양측 평판 +6 · −'+cost+'금');
    this.saveManagement();return true;
  },
  musterHouses(){
    const s=this.state;
    if(!this.yearTurns||!this.battleMode()||!CAPITALS.crown)return;
    if(!this.warsOf('crown').length||this.owner(CAPITALS.crown)!=='crown'){
      delete s.levy;return;
    }
    if(s.levy?.until>s.day&&s.levy.crisis===s.calamity)return;
    const rows=[];
    for(const [name,h] of Object.entries(this.peerage)){
      const lands=this.provincesOf('crown').filter(p=>this.crownHouse(p)===name);
      if(!lands.length)continue;
      const threatened=lands.some(p=>ADJACENCY[p].some(q=>this.atWar('crown',this.owner(q))));
      const need=name==='남부 백작령'&&!threatened?15:0;
      const score=this.houseFree(name)?0:h.loyal+this.houseFavor(name)+(threatened?15:0)+(s.calamity?25:0)-need;
      rows.push({name,score,reason:this.houseFree(name)?'독립 영지':score>=55?'응소':need?'향토 수비 우선':'왕실과 불화',joined:score>=55});
    }
    s.levy={rows,crisis:s.calamity,until:s.day+4};
    this.log('왕국 징집령 · '+rows.filter(r=>r.joined).length+'/'+rows.length+'가문 응소','world');
  },
  houseBusy(name){
    const w=this.state.feud;
    return this.feudValid(w)&&(name===w.a||name===w.b);
  },
  persuadeHouse(name){
    const s=this.state,r=s.levy?.rows.find(x=>x.name===name);
    if(!r||r.joined||this.houseFree(name)||s.over||s.gold<180||this.houseBusy(name)||s.levy.until<=s.day)return false;
    s.gold-=180;
    const h=s.court??={favor:{},bonds:{}};
    h.favor[name]=clamp(this.houseFavor(name)+8,-100,100);
    r.joined=true;r.reason='길드 군수 지원';
    this.log(name+' 참전 · 군수 지원 −180금','world');
    this.saveManagement();return true;
  },
  unavailableLevy(){
    const s=this.state;
    if(!s.levy)return this.feudLevy();
    return this.provincesOf('crown').filter(p=>{
      const name=this.crownHouse(p);
      return this.houseFree(name)||this.houseBusy(name)||s.levy.rows.some(r=>r.name===name&&!r.joined);
    }).length;
  },
});

Object.assign(Game,{
  sealPlan(f){
    const s=this.state,c=s.cornered?.[f],z=this.sealsOf(f).find(z=>z.grade==='great'||this.yearTurns&&z.holds===s.calamity);
    if(f==='clans'&&s.calamitySeal?.by!==f)return null;
    if(!this.yearTurns||!z||s.over||s.oath||s.calamityDefeated&&!s.calamity)return null;
    const crisis=s.calamity&&s.calamitySeal?.by===f;
    if(!crisis&&(!c||s.calamity||c.done||(!c.strain&&!c.omen&&!c.q&&!s.sealWorks?.[f+'/ward']?.step)||!this.sealCanBreak(z,f)))return null;
    const key=f+'/'+(crisis?s.calamityDay:'ward'),r=s.sealWorks?.[key];
    if(r?.complete && (crisis||s.day<r.complete+5))return null;
    const step=r?.complete?0:r?.step||0;
    const title=(crisis?['파편 수색','결계석 호송','외곽 봉인 복구']:['균열 조사','봉인재 호송','수호진 보강'])[step];
    return {key,f,step,title,crisis:!!crisis,p:z.site,wait:r?.attempt===s.day};
  },
  postSeal(f){
    const s=this.state,q=this.sealPlan(f);
    if(!q||q.wait||s.missions.some(m=>m.contract.sealTask?.key===q.key))return false;
    const old=s.contracts.find(c=>c.sealTask?.key===q.key);
    if(old)return old;
    const c=this.makeContract({province:q.p,issuer:'locals',type:['explore','escort','magic'][q.step],
      title:FACTIONS[f].name+' · '+q.title,days:1,noDeadline:true});
    c.sealTask=q;c.expires=s.day+1;c.sealBounty=true;
    s.contracts.unshift(c);this.saveManagement();return c;
  },
  sealResult(q,won,report){
    const s=this.state,now=this.sealPlan(q.f);
    if(!now||q.key!==now.key||q.step!==now.step)return report.notes.push('봉인 상태 변경 · 작업 종료');
    const r=(s.sealWorks??={})[q.key]={step:q.step,attempt:q.started??s.day};
    if(!won)return report.notes.push('봉인 작업 실패 · 다음 해 재시도');
    if(!q.crisis){
      const c=s.cornered[q.f];
      if(this.greatKeepers().includes(q.f))this.shiftSeal(q.f,-[8,12,30][q.step],0,-5);
      else c.strain=Math.max(0,(c.strain||0)-[8,12,30][q.step]);
      if(q.step===2)c.q=0;
      report.notes.push('봉인 부담 '+c.strain+'/100');
    }
    if(++r.step===3){
      r.complete=s.day;
      if(q.crisis){
        s.wardedRise=s.calamityDay;
        s.factions[s.calamity].mod-=10;
      }
      report.notes.push(q.crisis?'외곽 봉인 복구 · 다음 침공부터 전선 2곳 차단 · 수장은 최종 결전으로 처치':'수호진 보강 완료 · 5년 뒤 재시공 가능');
    }else report.notes.push('봉인 작업 '+r.step+'/3 · 다음 해 후속 의뢰 개방');
  },
  invasionValid(line){
    const s=this.state;
    return !!line&&s.invasion?.lines.includes(line)&&s.calamity===s.invasion.key&&
      s.calamityDay===s.invasion.rise&&!s.oath&&!s.over&&this.owner(line.p)===line.f&&this.atWar(line.f,s.calamity);
  },
  supplyLines(){
    const s=this.state,b=s.frontSupply;
    if(!b||s.over||s.oath||!s.calamity||s.calamity!==b.key||s.calamityDay!==b.rise)return [];
    return b.lines.filter(l=>this.owner(l.p)===l.f&&this.atWar(l.f,b.key));
  },
  supplyFront(p=null){
    const s=this.state,b=s.frontSupply;
    if(!b||b.year!==s.day)return false;
    const rows=this.supplyLines().filter(l=>!l.paid&&(p===null||l.p===p));
    const cost=rows.length*b.cost;
    if(!rows.length||s.gold<cost)return false;
    s.gold-=cost;
    for(const l of rows)l.paid=true;
    if(s.accounts)s.accounts.supply=(s.accounts.supply||0)+cost;
    this.log('전선 보급 · '+rows.map(l=>PROVINCES[l.p].name).join(', ')+' · −'+cost+'금','world');
    this.saveManagement();
    return true;
  },
  settleSupply(){
    const s=this.state,b=s.frontSupply;
    if(!b||b.year>=s.day)return;
    const lost=[];
    for(const l of this.supplyLines()){
      if(l.paid||s.over||s.calamity!==b.key)continue;
      // A supply collapse bypasses fortification bonuses, but preserves capital protection.
      this.changeControl(l.p,-100,b.key,null,true);
      const line=s.invasion?.lines.find(x=>x.p===l.p);
      const result=this.owner(l.p)===b.key?'함락':'장악도 '+s.provinces[l.p].control;
      if(line)line.result='보급 단절 · '+result;
      lost.push([null,PROVINCES[l.p].name+' · 보급 단절 · '+result]);
      this.log('보급 단절 · '+PROVINCES[l.p].name+' '+result,'bad');
    }
    if(lost.length)s.pendingReports.push({special:'notice',title:'전선 보급 단절',lines:lost,foot:'의뢰 탭에서 매년 겨울까지 보급하세요.'});
    delete s.frontSupply;
  },
  invasionYear(){
    const s=this.state,w=s.invasion;
    if(!this.yearTurns||!this.battleMode())return;
    if(w?.year===s.day||s.frontSupply?.year===s.day)return;
    this.settleSupply();
    if(w){
      for(const line of w.lines){
        if(!this.invasionValid(line))continue;
        const delta=12*line.wins-(10+(w.escalation||0))*(line.slots-line.wins);
        const before=s.provinces[line.p].control;
        this.changeControl(line.p,delta,delta<0?w.key:null);
        line.result=this.owner(line.p)!==line.f?'함락':'장악도 '+before+' → '+s.provinces[line.p].control;
        this.log(PROVINCES[line.p].name+' 방위 '+line.wins+'/'+line.slots+' 성공 · '+(delta<0?'전선 후퇴':'전선 사수'),'world');
      }
      s.lastInvasion=w;
      delete s.invasion;
      s.contracts=s.contracts.filter(c=>!c.invasion);
    }
    if(!s.calamity||s.over||s.oath)return;
    const k=s.calamity,rise=s.calamityDay;
    const assault=(s.day-rise)%3===0;
    const wave=1+Math.floor((s.day-rise)/3);
    const escalation=Math.min(5,wave-1);
    // Lock reinforcements and prices for the year so a midyear liberation cannot reprice paid lines.
    const allies=this.regionalAllies().map(sc=>sc.key);
    const breadth=(s.wardedRise===rise?3:5)+allies.length;
    const lines=[],fronts=this.warsOf(k).filter(f=>FACTION_KEYS.includes(f)).map(f=>
      this.reachable(k,f).slice().sort((a,b)=>s.provinces[a].control-s.provinces[b].control));
    // Take one province per opponent before expanding an existing front.
    while(lines.length<breadth&&fronts.some(x=>x.length)){
      for(const group of fronts){
        if(!group.length||lines.length>=breadth)continue;
        const p=group.shift(),f=this.owner(p);
        lines.push({p,f,wins:0,sent:0,slots:Math.min(4,2+Math.floor((s.day-rise)/3))});
      }
    }
    if(!lines.length)return;
    const baseCost=this.directorCost(4800+900*escalation,'front');
    const cost=Math.round(baseCost*(1+.15*allies.length));
    if(allies.length)this.worldNews('재앙군 합류 · '+allies.map(f=>FACTIONS[f].short).join(', ')+' · 전선 상한 +'+allies.length+' · 보급 단가 +'+(15*allies.length)+'%');
    s.frontSupply={key:k,rise,year:s.day,cost,baseCost,allies,lines:lines.map(({p,f})=>({p,f,paid:false}))};
    this.log('전선 보급 필요 · '+lines.length+'곳 · 겨울까지 총 '+cost*lines.length+'금','bad');
    const keep=this.sealsBook().houses[s.calamitySeal?.by];
    if(keep?.stock&&s.frontSupply.lines.length){s.frontSupply.lines[0].paid=true;keep.stock=false;this.log('비축소에서 첫 전선 보급 완료','good');}
    if(!assault)return;
    s.invasion={key:k,rise,year:s.day,wave,escalation,lines};
    s.pendingReports.push({special:'notice',title:'재앙의 동시 침공',enemy:FACTIONS[k].leader,
      lines:lines.map(l=>[null,PROVINCES[l.p].name+' · 장악도 '+s.provinces[l.p].control+' · '+l.slots+'개 방위 구역']),
      foot:'매년 겨울까지 의뢰 탭에서 전선당 '+cost+'금을 보급하세요. 미보급 전선은 승리해도 붕괴합니다. 올해는 방위대도 배치하세요.'});
    this.log('재앙 동시 침공 · '+lines.length+'개 전선 · 의뢰 탭에서 겨울까지 방위대를 보내세요.','bad');
  },
  postDefense(p){
    const s=this.state,w=s.invasion,line=w?.lines.find(x=>x.p===p);
    if(!this.invasionValid(line)||line.sent>=line.slots)return false;
    const prev=s.contracts.find(c=>c.invasion&&c.province===p);
    if(prev)return prev;
    const task=['길목 사수','피란민 보호','보급로 방어','후위 결전'][line.sent];
    const c=this.makeContract({type:'warDefense',issuer:line.f,target:w.key,province:p,days:2,size:5,reqSize:4,
      title:'대방위전 · '+PROVINCES[p].name+' · '+task});
    c.invasion={year:w.year,rise:w.rise,slot:line.sent,escalation:w.escalation||0};c.expires=s.day;
    c.sealBounty=true;
    s.contracts.unshift(c);this.saveManagement();return c;
  },
  defenseLine(c){
    const s=this.state,w=s.invasion,line=w?.lines.find(x=>x.p===c.province);
    return this.invasionValid(line)&&w.year===c.invasion.year&&w.rise===c.invasion.rise?line:null;
  },
});
