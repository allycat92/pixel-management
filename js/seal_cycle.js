// Annual campaigns only. Never change the shared WORLD definitions or a legacy live invasion.
Object.assign(Game,{
  sealCatalog(){
    if(!this.yearTurns)return WORLD.seals;
    return WORLD.seals.map(z=>z.grade==='great'&&!['beasts','demons'].includes(z.holds)&&this.state?.calamity!==z.holds?
      {...z,grade:'lesser'}:z);
  },
  greatKeepers(){return ['crown','church'].filter(f=>this.sealsOf(f).some(z=>z.grade==='great'));},
  sealsBook(){
    const s=this.state,b=s.sealCycle??={houses:{},history:[],events:0};
    for(const h of ['crown','church'])if(!b.houses[h]){
      const value=s.seals?.[this.sealsOf(h)[0]?.key]?.result==='rise'?0:100-(s.cornered?.[h]?.strain||0);
      b.houses[h]={value,cap:100,unrest:0,war:0,loss:0,interventions:0,peace:0};
    }
    return b;
  },
  sealPhase(v){return v<=0?5:Math.floor((100-v)/20);},
  sealPhases:['안정','균열','침식','붕괴 징후','붕괴 직전','파괴'],
  sealNote(h,text){
    const b=this.sealsBook(),line=FACTIONS[h].short+' · '+text;
    b.history.unshift(this.state.day+'년 '+line);b.history.length=Math.min(b.history.length,24);
    this.rememberGuild('봉인',line);this.log(line,'world');
  },
  sealOpen(h){
    const z=this.sealsOf(h)[0];
    return !!z&&this.state.seals?.[z.key]?.result!=='rise';
  },
  shiftSeal(h,hit,scar=0,disorder=0,reason=''){
    if(!this.yearTurns||!this.sealOpen(h))return;
    const s=this.state,x=this.sealsBook().houses[h],old=this.sealPhase(x.value);
    x.cap=clamp(x.cap-scar,0,100);
    x.value=clamp(x.value-hit,0,x.cap);
    x.unrest=clamp(x.unrest+disorder,0,100);
    const phase=this.sealPhase(x.value);
    if(reason||phase!==old)this.sealNote(h,(reason||this.sealPhases[phase])+' · 안정 '+x.value+'/'+x.cap+' · 불안 '+x.unrest);
    const c=(s.cornered??={})[h]??={q:0};
    c.strain=100-x.value;
    if(phase>0)c.omen??=s.day;
    if(phase>=3)c.warn??=s.day;
    if(phase===0){delete c.omen;delete c.warn;}
    if(!x.value){
      c.done=s.day;c.how='strain';c.cause='war';
      this.breakSeal(this.sealsOf(h)[0],h);
    }
  },
  // The same campaign can have several battles. Count the final engagement once, not reconnaissance.
  warShock(parties,weight,kind){
    if(!this.yearTurns||!this.state.ledger||!this.battleMode())return;
    const b=this.sealsBook();
    b.events+=weight;
    for(const h of this.greatKeepers()){
      if(!this.sealOpen(h))continue;
      const local=parties.includes(h),x=b.houses[h];
      const points=local?weight:Math.max(1,Math.floor(weight/3));
      x.war+=points;
      if(kind==='loss'&&local)x.loss++;
      if(kind==='guild'){
        x.interventions++;
        // Repeated hiring displaces the same families even in years between wars.
        if(local)x.localWars=(x.localWars||0)+1;
        x.wear=(x.wear||0)+(local?10:3);
      }
      x.unrest=clamp(x.unrest+points,0,100);
      x.pending=(x.pending||0)+points;
    }
  },
  warIntervention(c){
    return c.war&&!c.invasion&&!c.sealTask&&!c.worldJob&&!this.isCalamity(c.target)&&
      !this.isCalamity(c.issuer)&&(!c.operation||c.operation.stage==='assault');
  },
  sealBattle(c,dead,won){
    if(c.worldJob?.kind==='court'||c.feudId)this.warShock(['crown'],2+dead.length,'guild');
    if(!this.warIntervention(c))return;
    if(FACTIONS[c.target]?.rebel){
      if(won&&this.greatKeepers().includes(c.issuer))this.shiftSeal(c.issuer,-2,0,-8,'반군 진압');
      return;
    }
    const n=(c.campaign||c.operation?6:2)+Math.min(5,dead.length*2)+(won&&['raid','sabotage','siege'].includes(c.type)?2:0);
    this.warShock([c.issuer,c.target],n,'guild');
  },
  revoltScale(h){
    const x=this.sealsBook().houses[h];
    const tier=Math.min(5,1+Math.floor(x.war/32));
    return {tier,lands:tier,power:35+13*tier,hit:4+5*tier,scar:1+2*tier};
  },
  revoltImpact(rb,scale){
    const b=this.sealsBook(),h=rb.hegemon;
    Object.assign(rb,{scale,warPoints:b.houses[h].war});
    this.shiftSeal(h,scale.hit,scale.scar,8,'반란 '+scale.tier+'단계 · 안정 -'+scale.hit+' · 상한 -'+scale.scar);
  },
  sealCycleYear(){
    const s=this.state,b=this.sealsBook();
    if(b.year===s.day||s.over)return;
    b.year=s.day;
    this.regionalYear();
    const hosts=this.regionalHosts().filter(sc=>this.provincesOf(sc.key).length);
    const neglect=hosts.length+(hosts.some(sc=>this.regionalStage(sc)>=2)?1:0);
    for(const h of this.greatKeepers()){
      if(!this.sealOpen(h))continue;
      const x=b.houses[h],rb=s.rebellions?.[h],active=rb&&!rb.end;
      const wars=this.warsOf(h).filter(f=>FACTION_KEYS.includes(f));
      const ratio=this.provincesOf(h).length/this.startProvinces(h);
      const other=h==='crown'?'church':'crown';
      const expansion=this.provincesOf(other).length/this.startProvinces(other)>1.3;
      const stress=(wars.length?1:0)+(wars.includes(other)?2:0)+(expansion?1:0)+(ratio<.8?1:0);
      const pending=x.pending||0;x.pending=0;
      x.war+=stress;
      const phase=this.sealPhase(x.value);
      const patrol=x.patrolUntil>=s.day;
      const grievances=Math.min(4,Math.floor(((x.localWars||0)+x.interventions)/20));
      const quiet=!stress&&!pending&&!active&&!neglect&&!s.calamity;
      x.peace=quiet?x.peace+1:0;
      const hit=Math.floor(pending/2)+(stress>1?stress-1:0)+(active?2:0)+Math.floor(x.unrest/40)+
        Math.min(3,neglect)+(s.calamity?1:0)-(quiet&&x.unrest<40?2:0);
      x.wear=(x.wear||0)+pending+stress;
      const scar=Math.floor(x.wear/15)+hosts.filter(sc=>sc.scarYear===s.day).length;x.wear%=15;
      this.shiftSeal(h,patrol&&hit>0?Math.max(0,hit-2):hit,scar,
        stress+phase+grievances+(active?3:0)+neglect-(quiet?5:1)-(patrol?2:0));
      if(!this.sealOpen(h))continue;
      if(!rb&&x.unrest>=55&&x.war>=45)this.triggerRebellion(h,'unrest');
      if(!this.sealOpen(h))continue;
      if(phase>=2){
        const lands=this.provincesOf(h).filter(p=>!this.isCapital(p));
        const p=lands[s.day%lands.length];
        if(p){
          this.updateLand(p,1);
          if(phase>=3)this.spawnPack(p,h==='crown'?'와이번':'망령',phase);
          if(phase>=4)this.changeControl(p,-3,null);
        }
      }
    }
  },
  regionalHosts(){
    const s=this.state;
    return [s.scourge,...(s.moreScourges||[])].filter(Boolean);
  },
  regionalLimit(){return this.yearTurns?6:WORLD.rules.scourge.max;},
  // Ordinary keepers lose maintenance crews during wars, even before losing land.
  keeperWear(f,loss){
    const wars=this.warsOf(f).filter(k=>FACTION_KEYS.includes(k)).length;
    if(!wars)return loss>=.1?-2:-6;
    return Math.min(16,3+2*Math.min(2,wars-1)+Math.ceil(24*Math.max(0,loss)));
  },
  regionalZone(sc){
    const sites=Object.keys(sc.origin);
    return [...new Set([...sites,...sites.flatMap(p=>ADJACENCY[p])])];
  },
  regionalRate(p){
    const s=this.state;
    if(!this.yearTurns||!p)return 0;
    let t=0;
    if(s.scourge)for(const sc of this.regionalHosts()){
      if(Object.hasOwn(sc.origin,p)||ADJACENCY[p]?.some(q=>Object.hasOwn(sc.origin,q)))
        t=Math.max(t,1+this.regionalStage(sc));
    }
    return t?-10*t:s.regionalRecovery?.[p]>=s.day?20:0;
  },
  regionalOverhead(p){
    return Math.max(0,-this.regionalRate(p))*6;
  },
  regionalAllies(){
    const s=this.state;
    if(!this.yearTurns||!s.calamity||s.oath)return [];
    return this.regionalHosts().filter(sc=>this.regionalStage(sc)>=2&&this.provincesOf(sc.key).length);
  },
  regionalRestore(sc,report){
    const s=this.state,zone=this.regionalZone(sc);
    const restore=Math.min(4,1+Math.floor((sc.scars||0)/2));
    for(const h of this.greatKeepers())this.shiftSeal(h,-5,-restore,-4);
    for(const p of zone){
      (s.regionalRecovery??={})[p]=s.day+14;
      this.rebuild(p,2);
    }
    report.notes.push('남은 대봉인 상한 +'+restore+' · 해방권 '+zone.length+'곳 복구 · '+(s.day+14)+'년까지 일반 의뢰 보수 +20%');
  },
  regionalStage(sc){
    const n=sc.idle||0;
    return n>=8?3:n>=5?2:n>=2?1:0;
  },
  regionalStatus(sc){
    const t=this.regionalStage(sc),next=[2,5,8][t];
    return ['발생','약탈','봉쇄','범람'][t]+' · 방치 '+(sc.idle||0)+'년'+
      (next?' · '+(next-(sc.idle||0))+'년 뒤 '+['약탈','봉쇄','범람'][t]:' · 매년 국경 공세');
  },
  regionalYear(){
    const s=this.state;
    for(const sc of this.regionalHosts()){
      const lands=this.provincesOf(sc.key);
      if(!lands.length)continue;
      const before=this.regionalStage(sc);
      if(s.day<=sc.day||sc.progress===s.day||sc.progress===s.day-1)continue;
      sc.idle=(sc.idle||0)+1;
      const t=this.regionalStage(sc);
      if(!t)continue;
      if(t>=2){
        sc.siegeYears=(sc.siegeYears||0)+1;
        if(sc.siegeYears%3===1){
          sc.scars=(sc.scars||0)+1;sc.scarYear=s.day;
          this.worldNews(FACTIONS[sc.key].short+' 봉쇄 장기화 · 남은 대봉인 복구 상한 −1');
        }
      }
      const border=[...new Set(lands.flatMap(p=>ADJACENCY[p]))].filter(p=>FACTION_KEYS.includes(this.owner(p)));
      if(!border.length)continue;
      // Sweep neighboring districts, even when the host cannot annex more land.
      const hit=[];
      for(let i=0;i<Math.min(t,border.length);i++){
        const p=border[(sc.idle+i)%border.length];
        const districts=s.ledger.chronicle.districts,a=districts[p]??=this.district(p);
        if(a.damage<5)a.damage++;
        a.trade=Math.max(0,a.trade-t);
        a.refugees=Math.min(8,a.refugees+t);
        a.peace=0;
        this.updateLand(p,1);
        (sc.raids??={})[p]=s.day;
        hit.push(PROVINCES[p].name);
        if(i===0&&t>=2){
          if(t===3)this.spawnPack(p,FACTIONS[sc.key].monsters[0],5);
          this.changeControl(p,-(t===3?15:7),this.isCapital(p)?null:sc.key);
        }
      }
      if(before!==t)this.worldNews(FACTIONS[sc.key].short+' · '+this.regionalStatus(sc)+' · '+hit.join(', ')+' 일대 피해');
    }
  },
  regionalDisruption(p){
    const s=this.state;
    let level=0;
    for(const sc of this.regionalHosts()){
      if(sc.raids?.[p]>=s.day-1)level=Math.max(level,this.regionalStage(sc));
    }
    return level;
  },
  regionalRoutes:{
    dead:['묘지기 구조','시체 수레 차단','얼음 왕관 봉인'],
    deep:['조류 측량','방파제 방어','가라앉은 왕 토벌'],
    blight:['오염원 조사','약초원 구출','세계수 뿌리 정화'],
    scourge_giant:['눈사태 조사','설산 피란로 사수','얼음 옥좌 탈환'],
    scourge_sand:['모래굴 탐색','우물 호위','산란장 파괴'],
    scourge_star:['별빛 추적','서고 방어','별의 그림자 소멸']
  },
  hostPactActive(){
    const s=this.state;
    return !s.oath&&s.day<s.secondHost?.until;
  },
  sealOffers(){
    const s=this.state,out=[];
    for(const sc of this.regionalHosts()){
      const p=this.provincesOf(sc.key)[0],step=sc.step||0,F=FACTIONS[sc.key];
      if(!p)continue;
      const path=this.regionalRoutes[sc.key]||['전초지 조사','주민 구출','우두머리 토벌'];
      out.push({kind:'regional',token:'regional/'+sc.key,key:sc.key,step,p,target:sc.key,
        type:['explore','defense','hunt'][step],enemy:step===2?F.leader:F.monsters[step%F.monsters.length],
        title:F.short+' · '+path[step],desc:this.regionalStatus(sc)+' · '+(step===2?'지역 해방 · 유물 장비와 광석 3 · 안정 +5 · 상한 +1~4 · 15년간 현지 보수 +20%':'방치 −3년 · 재해 전력 약화 · '+(step+1)+'/3')});
    }
    for(const h of this.greatKeepers()){
      const x=this.sealsBook().houses[h];
      if(!this.sealOpen(h)||x.aid===s.day)continue;
      const p=this.provincesOf(h)[0];if(!p)continue;
      for(const [route,type,title,desc] of [
        ['relief','escort','피란민 귀향','불안 -12'],['truce','counterspy','선동 세력 중재','불안 -8 · 안정 +3'],
        ['ward','magic','수호석 복원','안정 +8 · 상한 유지'],['stock','defense','전선 비축소 사수','침공 첫해 한 곳 보급분 비축']]){
        if(route==='stock'?(x.stock||x.value>60):route==='ward'?x.value>=x.cap:x.unrest<8)continue;
        out.push({kind:'ward',token:'ward/'+h,key:h,route,p,type,title:FACTIONS[h].short+' · '+title,desc:desc+' · 연 1회'});
      }
    }
    for(const h of this.greatKeepers()){
      const x=this.sealsBook().houses[h],p=this.provincesOf(h)[0];
      if(!p||s.oath||!this.sealOpen(h)||x.aid===s.day||x.patrolReady>s.day||(x.value>80&&x.unrest<25))continue;
      out.push({kind:'ward',token:'ward/'+h,key:h,route:'patrol',p,type:'defense',
        title:FACTIONS[h].short+' · 봉인 수호대 파견',
        desc:'3년간 매년 안정도 손실 최대 2 경감 · 불안 −2 · 상한과 봉기 즉시 피해 제외 · 올해 수호 의뢰 소모 · 성공 후 5년마다 가능'});
    }
    const z=s.secondHost;
    if(z&&!s.oath){
      const key=z.key,F=FACTIONS[key],p=this.provincesOf(key)[0],n=z.step;
      if(p&&!z.until)out.push({kind:'pact',key,p,token:'pact/'+key,type:'escort',title:F.short+' · 비밀 사절 호위',
        desc:'일회성 동맹 · 3년간 두 번째 재앙군의 추가 공세를 첫 재앙군으로 한정 · 동맹군 국력 +10'});
      if(p&&n<5)out.push({kind:'second',key,step:n,p,target:key,token:'second/'+key,duration:2,type:'hunt',
        title:F.short+' · '+this.calamityStories[key][[2,3,4,6,7][n]],enemy:F.monsters[n%F.monsters.length],
        desc:'두 번째 전선 · '+(n+1)+'/5 · 양군 충돌 유도 · 완료 시 잔여 적군 공세 약화'});
    }
    return out;
  },
  sealJobResult(j,won,report){
    const s=this.state;
    if(j.kind==='regional'){
      const sc=this.regionalHosts().find(a=>a.key===j.key);
      if(!sc||j.step!==(sc.step||0))return;
      if(!won){this.updateLand(j.p,1);return;}
      sc.step=j.step+1;s.factions[j.key].mod-=8;
      sc.idle=Math.max(0,(sc.idle||0)-3);sc.progress=s.day;
      if(sc.step===3){
        this.endScourge('slain',sc);
        const it=this.makeItem('ring',5);it.name=FACTIONS[j.key].leader+'의 '+it.name;
        s.inventory.push(it);this.spoils().ore+=3;
        this.regionalRestore(sc,report);
        report.notes.push(it.name+' 획득');this.sagaMark('watch');
      }
    }else if(j.kind==='pact'){
      const z=s.secondHost;
      if(!won||!z||s.oath||z.key!==j.key||z.until)return;
      z.until=s.day+3;s.factions[z.key].mod+=10;
    }else if(j.kind==='ward'){
      const x=this.sealsBook().houses[j.key];
      x.aid=s.day;
      if(!won||!this.sealOpen(j.key))return;
      if(j.route==='patrol'){x.patrolUntil=s.day+3;x.patrolReady=s.day+5;}
      if(j.route==='stock')x.stock=true;
      if(j.route==='ward')this.shiftSeal(j.key,-8);
      if(j.route==='truce')this.shiftSeal(j.key,-3,0,-8);
      if(j.route==='relief')this.shiftSeal(j.key,0,0,-12);
    }else{
      const z=s.secondHost;
      if(!won||!z||z.key!==j.key||j.step!==z.step)return;
      z.step++;
      s.factions[z.key].mod-=5;
      s.factions[s.calamity].mod-=5;
    }
    if(won)report.notes.push(j.desc);
  },
  secondRise(seal,by){
    const s=this.state,key=seal.holds,origin={},p=seal.site;
    const z=s.secondHost={key,by,day:s.day,seal:seal.key,p,origin,step:0};
    s.factions[key].mod=0;
    for(const q of [p,...ADJACENCY[p]]){
      if(this.isCapital(q)||this.isCalamity(this.owner(q))||FACTIONS[this.owner(q)].rebel)continue;
      origin[q]=this.owner(q);this.setOwner(q,key);s.provinces[q].control=80;
      if(FACTION_KEYS.includes(origin[q])&&!this.provincesOf(origin[q]).length)this.destroyFaction(origin[q],key);
      if(Object.keys(origin).length>=3)break;
    }
    if(!Object.keys(origin).length){origin[p]=this.owner(p);this.setOwner(p,key);}
    z.p=Object.keys(origin)[0];
    for(const f of [...this.aliveFactions(),s.calamity])s.wars.push({a:key,b:f,start:s.day,score:0,weariness:0,nextCampaign:s.day+8,calamity:true,duel:f===s.calamity});
    (s.calamityLog??=[]).push({key,by,day:s.day,seal:seal.key,foes:[],took:[],cause:'second'});
    const rb=s.rebellions?.[by];
    if(rb&&!rb.end)this.endRebellion(rb,'joined');
    this.worldNews(FACTIONS[key].name+' 참전 · 재앙군끼리도 전쟁 시작 · 두 수장 모두 토벌해야 구원');
  },
  nextHost(){
    const s=this.state,z=s.secondHost;
    s.calamity=z.key;s.calamityDay=z.day;s.calamityLair=z.p;s.calamityOrigin=z.origin;
    s.calamitySeal={by:z.by,day:z.day,seal:z.seal};
    delete s.secondHost;delete s.frontSupply;delete s.wardedRise;
    s.contracts=s.contracts.filter(c=>!c.final&&!['second','pact'].includes(c.worldJob?.kind));
    this.crisisYear();
    if(s.ledger.worldBook.crisis){
      s.ledger.worldBook.crisis.step=z.step;
      if(z.step>=3)s.ledger.worldBook.crisis.route='strike';
      if(z.step===5)s.ledger.worldBook.crisis.pressure=0;
    }
    this.worldNews(FACTIONS[z.key].name+' 잔존 · 마지막 결전 개방');
    this.checkFinalBattle();
  }
});
