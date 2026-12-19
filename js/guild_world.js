// Persist only discoveries, commitments and outcomes. Rebuild available choices from the live world.
Object.assign(Game,{
  worldBook(){
    return this.state.ledger.worldBook??={year:0,serial:0,dynasty:{next:8,line:[],free:[]},
      standing:{honor:0,dread:0,craft:0},trails:{},packs:{},news:[],done:{}};
  },
  worldNews(text,report){
    const s=this.state,b=this.worldBook();
    b.news.unshift(s.day+'년 · '+text);b.news.length=Math.min(36,b.news.length);
    this.rememberGuild('전역',text);
    if(report)report.notes.push(text);else this.log(text,'world');
  },
  crownValid(){
    const s=this.state;
    return CAPITALS.crown&&this.owner(CAPITALS.crown)==='crown'&&!s.calamity&&!this.totalWarFoe('crown');
  },
  courtLands(name){return this.provincesOf('crown').filter(p=>this.crownHouse(p)===name);},
  houseFree(name){return !!this.state.ledger?.worldBook?.dynasty.free.includes(name);},
  throneYear(){
    const s=this.state,b=this.worldBook(),d=b.dynasty,w=d.war;
    if(!this.crownValid()){
      if(w){delete d.war;d.next=s.day+3;this.worldNews('왕위 다툼 중단 · 외부 위협으로 휴전');}
      return;
    }
    const houses=Object.keys(this.peerage).filter(h=>!this.houseFree(h)&&this.courtLands(h).length);
    if(!w){
      if(s.day<d.next||houses.length<2)return;
      const score=h=>this.peerage[h].loyal+this.arms(h).fort*3+this.houseFavor(h)/3;
      houses.sort((a,b)=>score(b)-score(a));
      const loyal=houses.shift(),rebel=houses.sort((a,b)=>score(a)-score(b)+this.houseBond(a,loyal)-this.houseBond(b,loyal))[0];
      const n=++b.serial;
      d.war={id:n,loyal,rebel,start:s.day,end:s.day+4,step:0,
        heir:['레온','에스텔','요한','헬레나'][d.line.length%4],
        claimant:['발렌','이레나','로웬','마리엔'][d.line.length%4],
        votes:[this.arms(loyal).fort+(s.feudLast?.winner===loyal?2:0),
          this.arms(rebel).troops+(s.feudLast?.winner===rebel?2:0),d.free.length]};
      this.worldNews('왕위 계승전 · '+loyal+' 대 '+rebel+' · 의뢰에서 진영 선택');return;
    }
    if(!houses.includes(w.loyal)||!houses.includes(w.rebel)){
      delete d.war;d.next=s.day+4;this.worldNews('왕위 계승전 종결 · 후보 가문 영지 상실');return;
    }
    if(s.missions.some(m=>m.contract.worldJob?.token==='court/'+w.id))return;
    const side=Stats.mix(s.unitSalt||0,s.day,w.id)%2;
    w.votes[side]+=1+Math.floor(this.arms(side?w.rebel:w.loyal).troops/3);
    if(s.day>=w.end)this.endThrone();
  },
  endThrone(report){
    const s=this.state,d=this.worldBook().dynasty,w=d.war;
    const i=w.votes.indexOf(Math.max(...w.votes)),house=i===1?w.rebel:w.loyal;
    const king=i===1?w.claimant:w.heir;
    const title=['적통 즉위','왕위 찬탈','제후 연합 헌장'][i];
    d.free=d.free.filter(h=>h!==house);
    if(i===2&&!d.free.includes(w.rebel))d.free.push(w.rebel);
    if(i===1)for(const p of this.courtLands(w.loyal).slice(0,1))s.provinces[p].house=house;
    if(i===0)this.rebuild(CAPITALS.crown,3);
    if(w.side===i)this.sagaMark(i===2?'accord':i===1?'valor':'haven');
    d.ruler=king;d.house=house;d.next=s.day+12;
    d.line.push({king,title,house,year:s.day,free:i===2?w.rebel:null});
    this.houseHistory({a:w.loyal,b:w.rebel},i===2?null:house,w.side===0?w.loyal:w.side===1?w.rebel:null);
    delete s.levy;delete d.war;
    this.worldNews(title+' · '+king+' 즉위 · '+house+(i===2?' · '+w.rebel+' 독립 징집권 확보':''),report);
  },
  throneRoutes:[
    ['적통 수호','왕세자 피신','왕실 인장 호송','왕도 성문 방어'],
    ['찬탈 지원','근위대 매수','왕실 병참 습격','옥좌 점거'],
    ['봉신 독립','밀약 문서 탈취','제후 대표 구출','자치 헌장 호위']
  ],
  throneOffers(){
    const s=this.state,d=this.worldBook().dynasty,w=d.war;
    if(!this.crownValid()||!this.willHire('crown'))return [];
    if(!w)return d.free.filter(h=>this.courtLands(h).length).flatMap(h=>[{
      kind:'union',key:h,token:'union/'+h,p:this.courtLands(h)[0],type:'escort',issuer:'crown',
      title:h+' · 복귀 협정',desc:'승리 시 왕국 징집 복귀 · 가문 우호 +10'},
      ...(d.protected?.[h]>=s.day?[]:[{kind:'protector',key:h,token:'union/'+h,p:this.courtLands(h)[0],type:'defense',
        title:h+' · 독립 보장',desc:'영지 복구 · 3년 동안 매년 위험 감소와 경비료 35금 · 왕실 복귀 시 종료'}])]);
    if(s.day>=w.end)return [];
    return this.throneRoutes.flatMap(([label,...ops],i)=>{
      if(w.side!=null&&w.side!==i)return [];
      const p=w.step===2?CAPITALS.crown:this.courtLands(i===0?w.loyal:w.rebel)[0];
      return p?[{kind:'court',key:String(i),token:'court/'+w.id,step:w.step,p,issuer:'crown',
        type:[['rescue','escort','warDefense'],['counterspy','raid','raid'],['counterspy','rescue','escort']][i][w.step],
        title:label+' · '+ops[w.step],desc:'참전 후 진영 고정 · 승리 지지 +4 · '+['수도 복구','상대 영지 편입','왕실 징집에서 이탈'][i]}]:[];
    });
  },
  reputationJobs:[
    ['honor','피란민의 방패','escort','고립된 피란민 인솔','무사 귀환 확인','마지막 호송대'],
    ['honor','성역의 맹세','defense','구호소 방어','성물 보존','난민촌 최후 방어'],
    ['dread','검은 장부','raid','밀수품 탈취','채무 문서 소각','상단 금고 강탈'],
    ['dread','침묵의 값','counterspy','밀고자 추적','귀족의 서신 탈취','증거 인멸'],
    ['craft','왕립 측량단','explore','고갯길 측량','지하 수맥 조사','사라진 역참 발굴'],
    ['craft','비전 감식관','magic','잔류 마력 채집','폐탑 봉인 감정','파편 공명 실험']
  ],
  fameNames:{honor:'신의',dread:'악명',craft:'탐사 명성'},
  noteFame(key,n,report){
    const a=this.worldBook().standing,old=a[key];
    a[key]=clamp(old+n,0,100);
    if(a[key]!==old)report.notes.push(this.fameNames[key]+' '+(n>0?'+':'')+(a[key]-old)+' → '+a[key]);
  },
  reputationOffers(){
    const s=this.state,b=this.worldBook(),r=b.standing;
    return this.reputationJobs.flatMap(([k,label,type,...titles],i)=>{
      const n=b.done['rep/'+i]||0;
      if(n>=3||r[k]<[4,10,18][n]||k==='honor'&&r.dread>r.honor+10)return [];
      const places=PROVINCE_KEYS.filter(p=>this.provinceOpen(p)&&!this.isCalamity(this.owner(p)));
      const p=places[(i*3+n)%places.length];
      return p?[{kind:'rep',key:String(i),token:'rep/'+i,step:n,p,type,title:label+' · '+titles[n],
        desc:k==='dread'?'보수 +40% · 신의 -4 · 악명 +5':k==='honor'?'복구 2 · 악명 -4 · 신의 +5':'광석 2 · 탐사 명성 +5'}]:[];
    });
  },
  // Each route starts at a real staging province. The destination is a discovered satellite site.
  wilderness:{
    plains:['유리 초원','사라진 목책','야생마 길','매몰된 수로','들늑대','교역'],
    forest:['속삭임 분지','핏빛 이끼','나무 위 마을','거미줄 성채','거대 거미','약초'],
    swamp:['가라앉은 궁정','검은 물표','수몰 서고','진흙 왕좌','리자드맨','학술'],
    desert:['별모래 분화구','반쯤 묻힌 비석','소금 우물','전갈 산란장','전갈 거인','광맥'],
    frost:['푸른 얼음굴','끊긴 밧줄','빙하 아래 항구','잠든 거인','설인','광맥'],
    mountain:['잿빛 하늘길','절벽 봉화','운해의 다리','비룡 둥지','와이번','경계'],
    holy:['순례자의 지하도','이름 없는 성상','백색 납골당','마지막 예배당','망령','학술'],
    coast:['침몰한 등대섬','표류 일지','난파선 군도','조수 동굴','늪 슬라임','교역']
  },
  trailOffers(){
    const s=this.state,b=this.worldBook();
    return Object.entries(this.wilderness).flatMap(([key,a])=>{
      const t=b.trails[key],step=t?.step||0;
      if(step>=3)return [];
      const p=t?.p||PROVINCE_KEYS.find(p=>PROVINCES[p].terrain===key&&this.provinceOpen(p));
      if(!p)return [];
      const turns=[2,4,6][step],fee=[35,75,120][step];
      return (step===1?['guide','dig']:['march']).map(route=>({
        kind:'trail',key,route,token:'trail/'+key,step,p,turns,fee,type:['explore','escort','hunt'][step],
        enemy:a[4],title:(step?a[0]:'미답지')+' · '+a[step+1]+(step===1?route==='guide'?' · 길잡이 구출':' · 발굴 강행':''),
        desc:step===0?'위치 발견 · 탐사 명성 +3':step===1?route==='guide'?'신의 +3 · 마지막 원정 2계절 단축':'광석 4 · 지역 위험 +2':
          a[5]+' 거점 개설 · 원정대의 기념 장비 획득',
        duration:turns-(step===2&&t?.route==='guide'?2:0)
      }));
    });
  },
  trailResult(j,people,report){
    const b=this.worldBook(),a=this.wilderness[j.key],s=this.state;
    const t=b.trails[j.key]??={p:j.p,step:0,log:[]};
    t.step++;t.log.push(s.day+'년 '+j.title+' · '+people.map(m=>m.name).join(', '));
    this.noteFame('craft',3,report);
    if(t.step===1){
      this.worldNews(PROVINCES[j.p].name+' 너머 '+a[0]+' 발견',report);
      this.spawnPack(j.p,a[4],3);
    }else if(t.step===2){
      t.route=j.route;
      if(j.route==='guide')this.noteFame('honor',3,report);
      else {this.spoils().ore+=4;this.updateLand(j.p,2);}
    }else{
      const it=this.makeItem(['ring','plate','sword'][s.day%3],5);
      it.name=a[0]+'의 '+it.name;s.inventory.push(it);
      for(const m of people){
        this.careerEvent(m,a[0]+' 개척단');
        this.serviceBook(m).titles.push(a[0]+' 개척자');
      }
      this.worldNews(a[0]+' 개척 완료 · '+it.name+' 창고 입고',report);
      this.sagaMark('haven');
    }
  },
  outpostYear(){
    for(const [k,t] of Object.entries(this.worldBook().trails)){
      if(t.step!==3||this.localDanger(t.p)>=4)continue;
      switch(this.wilderness[k][5]){
        case '교역':this.rebuild(t.p,1);break;
        case '약초':this.state.herbs++;break;
        case '광맥':this.spoils().ore++;break;
        case '경계':this.updateLand(t.p,-1);break;
        case '학술':this.worldBook().standing.craft=Math.min(100,this.worldBook().standing.craft+1);break;
      }
    }
  },
  spawnPack(p,name,count){
    const b=this.worldBook(),a=b.packs[p];
    if(!a){b.packs[p]={id:++b.serial,name,count,age:0};return;}
    if(a.name===name){a.count=Math.min(12,a.count+count);return;}
    const left=a.count-count;
    if(left<0)b.packs[p]={id:++b.serial,name,count:-left,age:0};
    else if(left)a.count=left;
    else delete b.packs[p];
    this.worldNews(PROVINCES[p].name+' 영역 다툼 · '+a.name+' 대 '+name+' · '+(b.packs[p]?.name||'양쪽 소멸'));
  },
  ecologyYear(){
    const s=this.state,b=this.worldBook(),moving=[];
    if(s.day<3)return;
    const open=PROVINCE_KEYS.filter(p=>this.provinceOpen(p)&&!this.isCalamity(this.owner(p)));
    if(open.length&&Object.keys(b.packs).length<8){
      const seed=Stats.mix(s.day,s.unitSalt||0,931),p=open[seed%open.length],pool=TERRAIN[PROVINCES[p].terrain].enemies;
      this.spawnPack(p,pool[(seed>>>8)%pool.length],3);
    }
    for(const [p,a] of Object.entries(b.packs)){
      if(this.isCalamity(this.owner(p))){delete b.packs[p];continue;}
      const old=a.count;
      a.age++;a.count=Math.min(12,old+(this.localDanger(p)>=3?3:2));
      if(old<7&&a.count>=7){
        this.updateLand(p,1);this.worldNews(PROVINCES[p].name+' · '+a.name+' 군락 형성');
      }
      if(a.count<10)continue;
      const next=ADJACENCY[p].filter(k=>open.includes(k)&&(b.packs[k]||Object.keys(b.packs).length+moving.length<14));
      if(!next.length)continue;
      const to=next[Stats.mix(a.id,s.day,21)%next.length];
      a.count-=5;moving.push({p,to,name:a.name});
    }
    for(const x of moving){
      this.spawnPack(x.to,x.name,5);
      this.worldNews(x.name+' 이동 · '+PROVINCES[x.p].name+' → '+PROVINCES[x.to].name);
    }
  },
  packOffers(){
    return Object.entries(this.worldBook().packs).flatMap(([p,a])=>{
      const list=[['hunt','무리 소탕','개체 수 -4']];
      if(!a.tracked)list.push(['track','발자국 조사','탐사 명성 +2 · 둥지 위치 파악']);
      if(a.tracked||a.count>=7)list.push(['nest','군락 파괴','전멸 · 위험 -2 · 광석 2']);
      return list.map(([key,title,desc])=>({kind:'pack',key,p,token:'pack/'+a.id,type:key==='track'?'explore':'hunt',
        title:a.name+' · '+title,enemy:a.name,desc,step:a.count}));
    });
  },
  calamityStories:{
    beasts:['붉은 날갯짓','비룡 떼가 이동해 군락을 만든다','화산재 속 정찰','알 운반대 추적','비룡 사육장 파괴','산길 주민 철수','용의 봉화 탈취','이그니스의 둥지 차단'],
    demons:['일곱 번째 문','차원문에서 증원병이 넘어와 전선 장악도가 깎인다','불탄 마을 조사','계약자 명부 탈취','소환진 역류','제물 탈출로 확보','지옥문 열쇠 회수','베르녹스의 통로 봉쇄'],
    dead:['죽지 않는 겨울','전사자가 생기면 망자의 압력이 커진다','묘지기 수색','망자 행렬 차단','시체 수레 소각','유가족 피신','얼음 관 탈환','할바르의 종 파괴'],
    blight:['뿌리의 밤','오염이 지역 위험을 높이고 거점 생산을 막는다','수액 표본 채취','감염된 우물 조사','뿌리 절단','약초원 사수','세계수 씨앗 수송','모르그라스의 독맥 정화'],
    deep:['밀려오는 심연','해일로 교역로와 주거지가 파괴된다','조수표 복원','등대지기 구출','침몰 함대 기습','방파제 사수','종탑 잠입','탈라쿤의 조류 차단']
  },
  crisisYear(){
    const s=this.state,b=this.worldBook(),key=s.calamity;
    if(!this.calamityStories[key]||s.oath){delete b.crisis;return;}
    if(b.dynasty.war)this.throneYear();
    if(b.crisis?.key!==key||b.crisis.rise!==s.calamityDay){
      b.crisis={key,rise:s.calamityDay,step:0,pressure:0};
      this.worldNews(FACTIONS[key].name+' · '+this.calamityStories[key][0]+' 개시');
    }
    const a=b.crisis;
    if(a.year===s.day||a.step===5)return;
    a.year=s.day;
    a.pressure=Math.min(6,a.pressure+1);
    const lines=this.supplyLines(),p=lines[s.day%Math.max(1,lines.length)]?.p;
    if(!p)return;
    const threat=a.pressure;
    if(key==='beasts')this.spawnPack(p,'와이번',2+threat);
    if(key==='demons')s.provinces[p].control=Math.max(1,s.provinces[p].control-threat);
    if(key==='blight')this.updateLand(p,threat>=4?2:1);
    if(key==='deep'){
      const d=this.state.ledger.chronicle.districts[p]??=this.district(p);
      d.damage=Math.min(10,d.damage+1);d.trade=Math.max(0,d.trade-1);
    }
    this.worldNews(PROVINCES[p].name+' · '+this.calamityStories[key][1]+' · 압력 '+threat);
  },
  crisisOffers(){
    const s=this.state,a=this.worldBook().crisis;
    if(!a||s.calamity!==a.key||s.oath||a.step>=5)return [];
    const key=a.key,script=this.calamityStories[key],foes=FACTIONS[key].monsters;
    const p=this.supplyLines()[0]?.p||this.provincesOf(key)[0]||FACTIONS[key].lairs.find(k=>PROVINCES[k]);
    if(!p)return [];
    const n=a.step;
    return (n===2?['strike','rescue']:[a.route||'march']).map(route=>{
      const index=n+(n>2||n===2&&route==='rescue'?1:0);
      return {kind:'crisis',key,route,step:n,p,target:key,token:'crisis/'+key+'/'+a.rise,
        type:['explore','hunt',route==='rescue'?'defense':'magic','escort','hunt'][n],
        title:script[0]+' · '+script[2+index],enemy:foes[index%foes.length],duration:n===4?3:1,
        desc:n===2?route==='strike'?'선제 공격 · 이후 재앙전 공격 +5%':'구조 · 이후 재앙전 체력 +7%':
          n===4?'침공 특수 효과 중단 · 전선 보급과 최종 결전은 유지':'승리 시 압력 -2 · 실패 시 +1'};
    });
  },
  crisisTactics:{
    beasts:'우두머리 돌격 · 선두 공격 +12%',
    demons:'마계의 축복 · 후속 부대 공격 +8%',
    dead:'망자의 행렬 · 일반 병력 체력 +10%',
    blight:'뒤틀린 껍질 · 선두 체력 +18%',
    deep:'밀물 · 첫 부대 공격과 체력 +7%'
  },
  crisisFormation(c,groups){
    const key=c.worldJob.key;
    groups.filter(g=>g.side===1).forEach((g,i)=>{
      g.units.forEach((u,n)=>{
        const atk=key==='beasts'&&!n?12:key==='demons'&&i?8:key==='deep'&&!i?7:0;
        const hp=key==='dead'&&n?10:key==='blight'&&!n?18:key==='deep'&&!i?7:0;
        if(atk||hp)u.st={...u.st,hp:Math.round(u.st.hp*(1+hp/100)),atk:+(u.st.atk*(1+atk/100)).toFixed(2)};
      });
    });
  },
  worldAid(j){
    const s=this.state,aid=[];
    const old=(s.alumni||[]).find(a=>!a.directed&&a.afterLife?.done&&a.age+s.day-a.day<=80&&
      ({trail:['scholar','merchant'],pack:['warden'],court:['lord','envoy'],rep:['teacher'],crisis:['founder','smith']})[j.kind]?.includes(a.afterLife.key));
    if(old)aid.push(old.name+'의 지원');
    const rival=s.rivalry.teams.find(t=>t.pact>=s.day&&t.bond>=2&&t.offices?.includes(j.p));
    if(rival)aid.push(rival.name+' 현지 안내');
    return aid;
  },
  worldUnit(m,u,c){
    const j=c.worldJob;
    if(j?.aid?.length)u.st.hp=Math.round(u.st.hp*(1+j.aid.length*.03));
    if(j?.kind==='trail'&&m.journey?.endings?.some(x=>x.key==='trail'||x.key==='ruin'))
      u.st.atk=+(u.st.atk*1.05).toFixed(2);
    if(j?.kind==='pack'&&this.worldBook().packs[j.p]?.tracked)u.st.atk=+(u.st.atk*1.06).toFixed(2);
    const a=this.state.ledger?.worldBook?.crisis;
    if(!a||c.target!==a.key||this.state.calamity!==a.key)return;
    if(a.pressure)u.st.atk=+(u.st.atk*(1-a.pressure*.01)).toFixed(2);
    if(a.route==='strike')u.st.atk=+(u.st.atk*1.05).toFixed(2);
    if(a.route==='rescue')u.st.hp=Math.round(u.st.hp*1.07);
  },
  worldOffers(){
    return [...this.sealOffers(),...this.throneOffers(),...this.reputationOffers(),...this.trailOffers(),...this.packOffers(),...this.crisisOffers()];
  },
  worldMatch(x,y){
    return x.kind===y.kind&&x.token===y.token&&x.key===y.key&&x.step===y.step&&x.route===y.route&&x.p===y.p;
  },
  worldBusy(token){
    const s=this.state;
    return s.missions.some(m=>m.contract.worldJob?.token===token)||s.contracts.some(c=>c.worldJob?.token===token);
  },
  cancelWorldJob(id){
    const s=this.state,c=s.contracts.find(x=>x.id===id&&x.worldJob);
    if(!c||s.over)return false;
    s.contracts.splice(s.contracts.indexOf(c),1);this.saveManagement();return true;
  },
  postWorldJob(option){
    const s=this.state;
    if(!this.yearTurns||!this.battleMode()||s.over||!option||this.worldBusy(option.token))return false;
    const j=this.worldOffers().find(x=>this.worldMatch(x,option));
    if(!j)return false;
    const c=this.makeContract({type:j.type,province:j.p,enemy:j.enemy,issuer:j.issuer||'locals',target:j.target,
      title:j.title,days:1,noDeadline:true});
    j.aid=this.worldAid(j);
    if(j.aid.length)j.desc+=' · '+j.aid.join(' · ')+' (체력 +'+j.aid.length*3+'%)';
    c.worldJob=j;c.expires=s.day;
    if(j.kind==='rep'&&this.reputationJobs[j.key][0]==='dread')c.reward=Math.round(c.reward*1.4);
    if(j.kind==='pack'&&j.key==='nest'){
      c.danger=5;c.garrison=1+Math.floor(j.step/4);
    }
    if(j.kind==='trail'&&j.step===2)c.garrison=2;
    if(j.kind==='crisis'||j.kind==='second')c.garrison=j.step+1;
    if(j.kind==='regional'){c.sealBounty=true;c.reward=Math.round(c.reward*(j.step===2?2:1));}
    if(j.kind==='crisis'){
      c.reward=Math.round(c.reward*.5);
      j.desc+=' · '+this.crisisTactics[j.key];
    }
    if(j.kind==='court')c.garrison=this.arms(j.key==='0'?this.worldBook().dynasty.war.rebel:this.worldBook().dynasty.war.loyal).fort;
    if(['pack','rep'].includes(j.kind)){c.guildBoard=true;this.latePay(c);}
    s.contracts.unshift(c);this.saveManagement();return c;
  },
  worldYear(){
    const s=this.state,b=this.worldBook();
    if(b.year===s.day||s.over||!this.battleMode())return;
    b.year=s.day;
    for(const h of b.dynasty.free){
      const lands=this.courtLands(h);
      if(b.dynasty.protected?.[h]>=s.day&&lands.length){
        s.gold+=35;
        for(const p of lands)this.updateLand(p,-1);
        this.worldNews(h+' 자치 경비료 +35금');
      }
    }
    this.throneYear();this.ecologyYear();this.outpostYear();this.crisisYear();
    s.contracts=s.contracts.filter(c=>!c.worldJob||c.expires>=s.day);
  },
  worldResult(c,won,people,dead,report){
    const s=this.state,b=this.worldBook(),j=c.worldJob,a=b.crisis;
    if(j&&j.kind==='crisis'&&a?.rise!==s.calamityDay)return;
    const fame=(k,n)=>this.noteFame(k,n,report);
    if(a?.key==='dead'&&s.calamity===a.key&&a.step<5&&dead.length)a.pressure=Math.min(6,a.pressure+dead.length);
    this.sealBattle(c,dead,won);
    if(j&&['regional','ward','second','pact'].includes(j.kind))return this.sealJobResult(j,won,report);
    if(!j){
      if(won){
        if(c.type==='escort'||c.type==='rescue'||c.type==='defense'||c.invasion||c.sealTask)fame('honor',2);
        if(c.type==='raid'||c.type==='sabotage')fame('dread',2);
        if(c.type==='explore'||c.ruin||c.raidSize)fame('craft',2);
        const pack=b.packs[c.province];
        if(pack&&c.enemy===pack.name&&c.type==='hunt'){
          if(--pack.count<=0)delete b.packs[c.province];
          report.notes.push(pack.name+' 무리 감소 · 잔여 '+pack.count);
        }
      }else if(c.type==='escort'||c.type==='defense')fame('honor',-1);
      return;
    }
    const w=b.dynasty.war;
    if(j.kind==='court'){
      if(!w||j.token!=='court/'+w.id||w.step!==j.step||!this.crownValid())return report.notes.push('왕위전 종결 후 귀환');
      const i=Number(j.key);
      w.side=i;
      w.votes[won?i:i===0?1:0]+=won?4:2;
      if(won){w.step++;fame(i===1?'dread':'honor',3);}
      report.notes.push('왕위 지지 · '+w.votes.join(' / '));
      if(w.step===3||s.day>=w.end)this.endThrone(report);
      return;
    }
    if(j.kind==='crisis'){
      if(!a||s.oath||s.calamity!==j.key||a.step!==j.step||j.token!=='crisis/'+a.key+'/'+a.rise)return report.notes.push('침공 종결 후 귀환');
      a.pressure=clamp(a.pressure+(won?-2:1),0,6);
      if(won){
        if(j.step===2)a.route=j.route;
        a.step++;fame('honor',2);
        if(a.step===5){a.pressure=0;this.sagaMark('watch');this.worldNews(this.calamityStories[j.key][0]+' 저지 · 재앙 본대와 전선 보급은 유지',report);}
      }
      report.notes.push('저지 작전 '+a.step+'/5 · 압력 '+a.pressure);
      return;
    }
    if(!won){this.updateLand(j.p,1);report.notes.push('작전 실패 · 지역 위험 +1 · 재도전 가능');return;}
    if(j.kind==='trail')this.trailResult(j,people,report);
    if(j.kind==='protector'){
      (b.dynasty.protected??={})[j.key]=s.day+3;
      for(const p of this.courtLands(j.key))this.rebuild(p,2);
      this.worldNews(j.key+' 독립 보장 계약 · '+(s.day+3)+'년까지',report);
    }
    if(j.kind==='union'){
      if(b.dynasty.protected)delete b.dynasty.protected[j.key];
      b.dynasty.free=b.dynasty.free.filter(h=>h!==j.key);
      const h=s.court??={favor:{},bonds:{}};
      h.favor[j.key]=Math.min(100,this.houseFavor(j.key)+10);
      delete s.levy;this.sagaMark('accord');this.worldNews(j.key+' 왕실 복귀',report);
    }
    if(j.kind==='rep'){
      const k=this.reputationJobs[j.key][0];
      b.done[j.token]=j.step+1;fame(k,5);
      if(k==='honor'){fame('dread',-4);this.rebuild(j.p,2);this.sagaMark('haven');}
      if(k==='dread')fame('honor',-4);
      if(k==='craft')this.spoils().ore+=2;
      if(j.step===2){
        for(const m of people)this.careerEvent(m,this.reputationJobs[j.key][1]+' 전속 의뢰 완수');
      }
      if(j.step===2)this.worldNews(this.reputationJobs[j.key][1]+' 전속 의뢰 완수',report);
    }
    if(j.kind==='pack'){
      const pack=b.packs[j.p];
      if(!pack||j.token!=='pack/'+pack.id)return report.notes.push('무리가 이동했습니다.');
      if(j.key==='track'){pack.tracked=true;fame('craft',2);}
      if(j.key==='hunt'){pack.count-=4;this.updateLand(j.p,-1);}
      if(j.key==='nest'){pack.count=0;this.updateLand(j.p,-2);this.spoils().ore+=2;fame('honor',2);}
      if(pack.count<=0){delete b.packs[j.p];this.worldNews(PROVINCES[j.p].name+' · '+pack.name+' 군락 소멸',report);}
    }
    report.notes.push(j.title+' · '+j.desc);
  }
});
