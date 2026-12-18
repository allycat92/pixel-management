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
    const orders=this.peaceOrders(w);
    const treaties=s.ledger.treaties??={};
    treaties[relKey(w.a,w.b)]={a:w.a,b:w.b,until:s.day+3};
    for(const f of [w.a,w.b])this.changeStanding(f,4);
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
