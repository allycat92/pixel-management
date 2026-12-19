// Personal vows are objectives on real contracts. No extra board slots or synthetic victories.
Object.assign(Game,{
  saga(){
    return this.state.ledger.saga??={letters:[],lost:[],sales:[],marks:{},laws:[],history:[]};
  },
  backgrounds:[
    ['성문지기의 아이','무너진 고향 성문을 다시 세우고 싶다','home'],
    ['약초꾼','부상자를 남겨 두지 않겠다고 맹세했다','rescue'],
    ['떠돌이 대장장이','주인을 잃은 무기에 새 이름을 주고 싶다','steel'],
    ['몰락한 기수','패전으로 빼앗긴 깃발을 되찾고 싶다','flag'],
    ['산악 길잡이','산길에 사라진 행렬의 흔적을 좇는다','trail'],
    ['상단의 마부','끊어진 고향 교역로를 열고 싶다','trade'],
    ['짐승 사냥꾼','마을을 떠나게 한 거수에 맞서려 한다','beast'],
    ['수도원 서기','폐허 속에 묻힌 주민 명부를 찾고 있다','ruin']
  ],
  // title, first objective, two alternative endings and their objectives
  vows:{
    home:['돌아갈 곳','local','성벽 재건','safe','고향 수복','war'],
    rescue:['마지막 들것','safe','야전 구호소','escort','결사 구조대','boss'],
    steel:['빈 칼집','win','옛 주인의 이름','relic','새 주인의 증명','boss'],
    flag:['찢긴 군기','team','새 기수','war','흩어진 병사들','safe'],
    trail:['눈 속의 발자국','scout','생환로 개척','escort','사냥꾼의 덫','hunt'],
    trade:['멈춘 수레','escort','상단 재건','local','약탈자 추적','hunt'],
    beast:['발톱 자국','hunt','마을의 파수꾼','safe','거수의 천적','boss'],
    ruin:['잊힌 이름','scout','유족에게 보낸 편지','local','석판의 해독자','ruins'],
    loss:['빈자리','local','유족의 안식','safe','피의 맹세','boss'],
    bond:['둘만의 약속','pair','평생의 전우','pairSafe','두 사람의 무훈','pairBoss'],
    envy:['뒤처진 자','team','화해의 술잔','pair','홀로 선 선봉','apart'],
    kin:['부모의 일지','win','가문의 수호자','local','다음 세대의 검','relic'],
    exile:['옛 깃발 아래','team','새 식구','safe','옛 전우와의 재회','rival'],
    pupil:['스승의 마지막 수업','team','마을의 선생','local','스승을 넘어서','boss']
  },
  vowTasks:{win:'승리',safe:'전사자 없이 승리',team:'동일 부대 동료와 승리',escort:'호위 승리',hunt:'소탕 또는 괴물전 승리',
    war:'전쟁 승리',boss:'보스 또는 공격대 승리',scout:'조사·마법·유적 승리',ruins:'유적 승리',relic:'유산 장착 승리',
    pair:'동반 승리',pairSafe:'동반 무손실 승리',pairBoss:'동반 보스 승리',apart:'상대 없이 승리',rival:'옛 소속 단체와 재회 또는 수주 경쟁 승리'},
  sagaBio(m){
    const j=this.personalStory(m),i=Stats.mix(m.id,this.state.unitSalt||0,191)%this.backgrounds.length;
    const p=PROVINCE_KEYS.find(p=>PROVINCES[p].name===j.home)||PROVINCE_KEYS[Stats.mix(m.id,71,45)%PROVINCE_KEYS.length];
    return {p,info:this.backgrounds[i]};
  },
  vowScenes:{
    home:['불탄 문짝에 가족의 키를 재던 칼금이 남았다.','마을 아이들이 새 문에 첫 금을 그었다.','예전 성문 위에 고향의 깃발을 다시 걸었다.'],
    rescue:['빈 들것 하나가 고갯길에 버려져 있었다.','마부들이 역참마다 들것을 두기 시작했다.','괴수의 발밑에서 마지막 환자를 끌어냈다.'],
    steel:['칼자루 안쪽에서 장인의 낙관을 발견했다.','낡은 칼집에 역대 주인의 이름을 새겼다.','거수의 뼈를 깎아 새 자루를 만들었다.'],
    flag:['낡은 깃발 조각을 군복 안에 숨긴 병사를 만났다.','귀환한 병사들이 군기를 한 땀씩 꿰맸다.','첫 돌격을 이끌며 되찾은 깃발을 펼쳤다.'],
    trail:['행렬의 마지막 짐꾼이 나무에 길을 새겨 뒀다.','눈이 덮여도 보일 만큼 높은 이정표를 세웠다.','행렬을 덮친 짐승의 소굴을 찾아냈다.'],
    trade:['아버지의 수레를 끌던 말이 길을 기억했다.','폐쇄된 장터에 다시 종소리가 울렸다.','도적들이 버린 짐에서 상단의 인장을 건졌다.'],
    beast:['첫 사냥 때 잃어버린 화살촉을 발견했다.','아이들에게 발자국을 읽고 피하는 법을 가르쳤다.','마을 광장에 거수의 부러진 이빨을 걸었다.'],
    ruin:['젖은 명부의 마지막 장만은 읽을 수 있었다.','기다리던 집마다 한 통씩 편지를 전했다.','묘실의 석판에서 지워진 이름을 복원했다.'],
    loss:['흙 속에서 전우가 쓰던 식기가 나왔다.','유족과 함께 돌아오지 못한 이의 자리를 차렸다.','강적 앞에서 전우가 남긴 마지막 구령을 외쳤다.'],
    bond:['둘은 은퇴하면 같은 마을에 살기로 했다.','먼저 떠나는 사람이 다음 세대를 가르치기로 했다.','서로의 등을 지켜 거수의 마지막 일격을 버텼다.'],
    envy:['나란히 선 두 사람 중 한 명만 호명됐다.','진급 축하주를 늦게나마 건넸다.','혼자서도 선봉을 맡을 수 있음을 증명했다.'],
    kin:['부모의 일지 끝에 빈 장이 남아 있었다.','고향에 남은 이들의 안부를 적어 일지를 덮었다.','물려받은 장비의 전적에 자기 이름을 더했다.'],
    exile:['옛 용병단의 암호가 길목에 남아 있었다.','주머니 속 옛 휘장을 꺼내 새 전우에게 보여 줬다.','다른 군기를 든 옛 동료에게 경례했다.'],
    pupil:['처음 배운 검법 뒤에 한 동작이 더 있었다.','스승의 동작을 아이들도 따라 할 수 있게 풀어 썼다.','마지막 동작은 스스로 만들어 냈다.']
  },
  sagaRequests(){
    const s=this.state,q=this.saga(),out=[];
    const add=(k,p,label)=>{
      if(!['local','scout','escort','hunt'].includes(k))return;
      const type=({local:'defense',scout:'explore'})[k]||k;
      if(k!=='local'&&!this.provinceOpen(p))p=PROVINCE_KEYS.find(k=>this.provinceOpen(k));
      if(p&&!out.some(x=>x.p===p&&x.type===type))out.push({p,type,label});
    };
    for(const m of s.mercs){
      const v=m.journey?.vow;
      if(v&&v.stage!==1)add(this.vows[v.key][v.stage+1],v.p,m.name);
    }
    for(const x of q.letters)if(x.accepted)add(this.alumniPaths[x.key][x.stage],x.p,x.name);
    if(q.bid?.action&&!q.bid.crisis&&!q.bid.done)add('local',q.bid.p,q.bid.team);
    return out;
  },
  requestSaga(p,type){
    const s=this.state,q=this.saga(),req=this.sagaRequests().find(r=>r.p===p&&r.type===type);
    if(!req||s.over||q.posted===s.day||!this.provinceOpen(p))return false;
    const c=this.makeContract({province:p,type,issuer:'locals',title:'[연대기] '+PROVINCES[p].name+' · '+QUEST_TYPES[type].name});
    c.sagaJob=true;c.guildBoard=true;this.latePay(c);q.posted=s.day;s.contracts.unshift(c);
    this.log(c.title+' · 의뢰 게시','event');this.saveManagement();return true;
  },
  retirePair(id,other){
    const s=this.state,m=s.mercs.find(x=>x.id===id),x=s.mercs.find(x=>x.id===other);
    if(s.over||!m||!x||m===x||m.journey?.partner!==other||x.journey?.partner!==id||
       s.mercs.length<Stats.KN.GUILD_FLOOR+2||this.retirementBlock(m)||this.retirementBlock(x))return false;
    this.retire(id,true);this.retire(other,true);
    this.rememberGuild('인물',m.name+' · '+x.name+' 동반 은퇴');this.sagaMark('kin');this.saveManagement();return true;
  },
  vowOptions(m){
    const s=this.state,b=this.sagaBio(m),j=m.journey,out=[];
    if(!this.isOrdinaryUnit(m)||j.vow||m.status!=='idle')return out;
    const add=(key,p=b.p,other=null)=>{
      if(!j.endings?.some(x=>x.key===key))out.push({key,p,id:other?.id,name:other?.name});
    };
    if(j.loss)add('loss',j.loss.p,j.loss);
    if(m.parentName)add('kin',b.p,{name:m.parentName,id:m.parentId});
    if(m.formerGuild)add('exile',b.p,{name:m.formerGuild});
    if(j.teacher)add('pupil',j.teacher.p,j.teacher);
    const mates=s.mercs.filter(x=>x!==m&&x.companyId===m.companyId&&x.companyId!=null);
    const friend=mates.find(x=>this.rel(m,x)>=25);
    const rival=mates.find(x=>x.id===j.passed)||mates.find(x=>this.rel(m,x)<=-15);
    if(friend)add('bond',b.p,friend);
    if(rival)add('envy',b.p,rival);
    add(b.info[2]);
    return out;
  },
  chooseVow(id,key,route){
    const s=this.state,m=s.mercs.find(x=>x.id===id);
    if(!this.yearTurns||s.over||!m||m.status!=='idle'||m.missionId!=null)return false;
    const j=this.personalStory(m);
    if(key==='cancel'){
      if(!j.vow)return false;
      delete j.vow;
    }else if(route===2||route===4){
      if(j.vow?.key!==key||j.vow.stage!==1)return false;
      j.vow.stage=route;
    }else{
      const v=this.vowOptions(m).find(v=>v.key===key);
      if(!v)return false;
      j.vow={...v,stage:0};
      this.careerEvent(m,this.vows[key][0]+' · '+(v.name||PROVINCES[v.p].name));
    }
    this.saveManagement();return true;
  },
  vowText(v){
    const a=this.vows[v.key],k=a[v.stage+1];
    return a[0]+(v.name?' · '+v.name:'')+' → '+(v.stage===1?'결말 선택':(v.stage?a[v.stage]+' · ':'')+this.taskText(k,v.p));
  },
  taskText(k,p){return k==='local'?PROVINCES[p].name+' 승리':this.vowTasks[k];},
  sagaFits(k,p,c,people,dead,m,v){
    const boss=!!(c.boss||c.raidSize),pair=people.some(x=>x.id===v?.id);
    return {win:true,local:c.province===p,safe:!dead.length,team:people.some(x=>x!==m&&x.companyId===m?.companyId),
      escort:c.type==='escort',hunt:c.cat==='monster'||c.type==='hunt',war:c.war,boss,scout:['explore','magic'].includes(c.type)||c.ruin,
      ruins:c.ruin,relic:Object.values(m?.equip||{}).some(x=>x?.lineage?.length),pair,pairSafe:pair&&!dead.length,
      pairBoss:pair&&boss,apart:!pair,rival:!!v?.name&&[c.reunionGuild,c.contestGuild].includes(v.name)}[k];
  },
  sagaReturn(c,won,people,dead,report){
    const s=this.state;
    for(const m of people){
      const j=this.personalStory(m),v=j.vow;
      if(!v||!won||v.stage===1)continue;
      const a=this.vows[v.key];
      if(!this.sagaFits(a[v.stage+1],v.p,c,people,dead,m,v))continue;
      if(!v.stage){
        v.stage=1;
        const scene=this.vowScenes[v.key][0];
        this.careerEvent(m,scene);report.notes.push(m.name+' · '+scene);
        report.notes.push(m.name+' · '+a[0]+' 단서 발견 · 용병단에서 결말 선택');
        continue;
      }
      const title=a[v.stage],mate=s.mercs.find(x=>x.id===v.id);
      (j.endings??=[]).push({...v,title,year:s.day});
      delete j.vow;
      if(v.key==='loss'&&j.loss?.id===v.id)delete j.loss;
      if(mate&&['bond','envy'].includes(v.key)){
        this.addRel(m,mate,v.key==='envy'&&v.stage===4?-10:20);
        if(v.key==='bond'&&v.stage===2){
          j.partner=mate.id;this.personalStory(mate).partner=m.id;
        }
      }
      if(v.stage===2)this.rebuild(v.p,2);
      else this.serviceBook(m).titles.push(title);
      this.changeMorale(m,12);
      const text=m.name+' · '+title+' · '+this.vowScenes[v.key][v.stage/2]+' · 사기 +12 · '+(v.stage===2?PROVINCES[v.p].name+' 복구': '공격 +2% (중복 불가)');
      this.careerEvent(m,text);this.rememberGuild('인물',text);report.notes.push(text);
      this.sagaMark(v.stage===2?'haven':'valor');
    }
    if(won&&people.length)this.sagaObjectives(c,people,dead,report);
  },
  sagaDeparture(m,end,p){
    const s=this.state;
    for(const x of s.mercs){
      if(x===m)continue;
      const j=x.journey,v=j?.vow;
      if(end==='전사'&&this.isOrdinaryUnit(x)&&(this.rel(x,m)>=25||j?.partner===m.id)){
        this.personalStory(x).loss={id:m.id,name:m.name,p:p||this.sagaBio(m).p};
        this.careerEvent(x,m.name+'의 빈자리 · 추모 서약 가능');
      }
      if(v?.id===m.id&&['bond','envy'].includes(v.key)){
        delete j.vow;this.careerEvent(x,m.name+'의 '+end+' · 동반 서약 종료');
      }
      if(j?.partner===m.id&&end==='은퇴'){
        j.teacher={id:m.id,name:m.name,p:this.sagaBio(m).p};
        this.changeMorale(x,8);this.careerEvent(x,m.name+'의 은퇴 · 마지막 수업');
      }
    }
  },
  alumniPaths:{
    lord:['변경의 영주','local','war','영지 수비대가 폐허를 복구하고 치안을 회복한다'],
    merchant:['교역상','escort','local','상단이 우회로를 열고 90금을 기부한다'],
    founder:['독립 용병대장','team','hunt','옛 동료가 독립하거나 몰락한 경쟁단을 재건한다'],
    smith:['명장','win','relic','전승 장비 하나의 주 능력 +2'],
    warden:['괴물 추적자','hunt','boss','추적대가 서식지를 소탕하고 광석 3개를 보낸다'],
    scholar:['왕묘 연구자','scout','ruins','연구소가 광석 5개를 보낸다'],
    teacher:['서당 훈장','team','safe','참가한 후배가 마지막 수업을 이어받고 사기 +10'],
    envoy:['평화 사절','safe','escort','가장 적대적인 경쟁단과 3년간 협정 체결']
  },
  alumniPath(m){
    const b=this.sagaBio(m),last=m.journey.endings?.at(-1);
    const key=({home:'lord',trade:'merchant',steel:'smith',beast:'warden',ruin:'scholar',flag:'founder',trail:'envoy',rescue:'teacher',
      loss:'warden',bond:'teacher',envy:'founder',kin:'lord',exile:'envoy',pupil:'teacher'})[last?.key||b.info[2]];
    return {key:this.isCaptain(m)?'founder':key,p:last?.p||b.p};
  },
  restoreAlumniPaths(){
    const s=this.state;
    for(const a of s.alumni||[]){
      if(a.afterLife||a.directed||a.end!=='은퇴'||a.memberId==null||a.age==null)continue;
      const i=Stats.mix(a.memberId,s.unitSalt||0,191);
      const p=PROVINCE_KEYS.find(k=>PROVINCES[k].name===a.journey?.home)||PROVINCE_KEYS[i%PROVINCE_KEYS.length];
      a.afterLife={p,key:a.duty==='고문'?'founder':Object.keys(this.alumniPaths)[i%8]};
    }
  },
  alumniYear(){
    const s=this.state,q=this.saga();
    q.letters=q.letters.filter(x=>x.until>=s.day&&!s.alumni?.some(a=>a.memberId===x.id&&a.directed));
    for(const a of s.alumni||[]){
      if(!a.afterLife||a.directed||a.afterLife.sent||s.day<=a.day||a.age+s.day-a.day>80)continue;
      if(q.letters.length>=6)break;
      const x=a.afterLife;
      x.sent=s.day;
      q.letters.push({id:a.memberId,name:a.name,key:x.key,p:x.p,stage:1,until:s.day+6});
      const line=a.name+' · '+this.alumniPaths[x.key][0]+'의 편지 도착 · 용병단에서 확인';
      this.rememberGuild('인물',line);this.log(line,'event');
    }
  },
  acceptLetter(id){
    const s=this.state,x=this.saga().letters.find(x=>x.id===id);
    if(!x||x.accepted||x.until<s.day||s.over)return false;
    x.accepted=true;
    this.saveManagement();return true;
  },
  settleLetter(x,people,report){
    const s=this.state,t=[...s.rivalry.teams].sort((a,b)=>a.bond-b.bond)[0];
    const a=s.alumni.find(a=>a.memberId===x.id);
    const kin=people.find(m=>m.parentId===x.id||m.journey?.partner===x.id);
    switch(x.key){
      case 'lord':this.rebuild(x.p,4);this.updateLand(x.p,-3);break;
      case 'merchant':this.rebuild(x.p,1);this.district(x.p).detourUntil=s.day+2;s.gold+=90;break;
      case 'founder':this.foundBand(a,[],x.p);break;
      case 'smith':{
        const it=people.flatMap(m=>Object.values(m.equip)).find(it=>it?.lineage?.length);
        const stat=Object.keys(it.bonus)[0];
        if(stat){it.bonus[stat]+=2;if(it.base0)it.base0[stat]=(it.base0[stat]||0)+2;}
        report.notes.push(x.name+'의 각인 · '+it.name);break;
      }
      case 'warden':this.updateLand(x.p,-2);this.spoils().ore+=3;break;
      case 'scholar':this.spoils().ore+=5;break;
      case 'teacher':for(const m of people){
        if(!this.isOrdinaryUnit(m))continue;
        this.personalStory(m).teacher={id:x.id,name:x.name,p:x.p};this.changeMorale(m,10);
      }break;
      case 'envoy':if(t){t.bond=Math.max(2,t.bond);t.pact=Math.max(t.pact,s.day+3);this.noteRival(t,x.name+'의 중재');}break;
    }
    if(kin){this.changeMorale(kin,15);report.notes.push(kin.name+' · 옛 약속을 지켰다 · 사기 +15');}
    a.afterLife.done=s.day;
    const msg=x.name+'의 답장 · '+this.alumniPaths[x.key][3];
    this.rememberGuild('인물',msg);report.notes.push(msg);this.sagaMark('kin');
  },
  foundBand(a,followers,p){
    const s=this.state,teams=s.rivalry.teams,i=teams.length;
    const profile={name:a.name,born:a.day-a.age,former:a.memberId};
    const t=i>=16||s.day-profile.born>=58?[...teams].sort((a,b)=>a.power-b.power)[0]:null;
    if(t){
      t.power=Math.min(10,t.power+2);t.bond=Math.max(3,t.bond);t.pact=Math.max(s.day+4,t.pact);
      t.adviser={...profile,until:s.day+4};
      this.noteRival(t,a.name+'의 재건 지원');this.rememberGuild('경쟁단',a.name+' → '+t.name+' 고문 · 4년 협정');
      return;
    }
    const band={name:a.name+' 유격단 '+(++s.ledger.era.branches),chief:a.name,born:profile.born,formerChief:a.memberId,
      specialty:['mage','cleric'].includes(a.cls)?'magic':'hunt',generation:1,since:s.day,offices:[p],
      roster:[],records:[],power:clamp(Math.ceil(a.level/3),4,8),wins:0,losses:0,purse:100,bond:3,pact:s.day+4,origin:a.memberId};
    for(const cls of ['warrior','archer','cleric']){
      band.roster.push({cls});this.replaceRival(band,i,band.roster.length-1);
    }
    followers.forEach((v,n)=>band.roster[n]=v);
    this.rivalPlan(band,i);teams.push(band);
    this.rememberGuild('경쟁단',band.name+' 창단 · 4년 협정');this.sagaMark('accord');
  },
  breakaway(m){
    const s=this.state;
    if(!m||m.companyId==null||!this.isCaptain(m)||m.morale>=50||this.retirementBlock(m)||s.rivalry.teams.length>=16||
       this.ageOf(m)>=58||s.ledger.director?.heir===String(m.id)||s.mercs.length<=Stats.KN.GUILD_FLOOR+1)return;
    return this.friendsOf(m).filter(x=>x.companyId===m.companyId&&this.canTransfer(x)&&this.freeToLeave(x))
      .sort((x,y)=>this.rel(m,y)-this.rel(m,x))[0];
  },
  grantBanner(id,friend){
    const s=this.state,m=s.mercs.find(x=>x.id===id),x=this.breakaway(m);
    if(s.over||!x||x.id!==friend)return false;
    const profile=this.rivalProfile(x);
    if(!this.retire(id,true))return false;
    const a=s.alumni.at(-1);
    a.afterLife.sent=a.afterLife.done=s.day;
    this.removeMerc(x,m.name+'의 독립단을 따라갔습니다.');
    this.foundBand(a,[profile],a.afterLife.p);
    this.saveManagement();return true;
  },
  rivalSagaYear(){
    const s=this.state,q=this.saga(),teams=s.rivalry.teams;
    if(q.bid?.year===s.day)return;
    if(q.bid&&!q.bid.done){
      const t=teams.find(t=>t.name===q.bid.team&&t.generation===q.bid.gen);
      if(t&&(!q.bid.crisis||q.bid.action)){
        if(q.bid.action==='joint'){t.bond=Math.max(-5,t.bond-1);this.noteRival(t,'공동 경비 무산');}
        else{
          t.purse=Math.min(300,t.purse+45);t.power=Math.min(10,t.power+1);
          this.noteRival(t,PROVINCES[q.bid.p].name+' 수주 독점');
          t.offices??=[];
          if(!t.offices.includes(q.bid.p)&&t.offices.length<3)t.offices.push(q.bid.p);
        }
      }
    }
    delete q.bid;
    const pool=teams.filter(t=>t.power>=5&&t.plan&&(!s.calamity||t.bond>=0));
    if(!pool.length)return;
    const t=pool[s.day%pool.length];
    q.bid={team:t.name,gen:t.generation,p:t.plan.p,crisis:s.calamity,year:s.day};
    this.rememberGuild('경쟁단',t.name+' · '+PROVINCES[t.plan.p].name+(s.calamity?' 공동 방위 요청':' 경비권 입찰'));
  },
  bidAction(action){
    const s=this.state,b=this.saga().bid;
    if(!b||b.action||s.over||b.year!==s.day||!['joint','contest'].includes(action)||b.crisis&&action==='contest')return false;
    if(action==='joint'){
      if(s.gold<35)return false;
      s.gold-=35;
    }
    b.action=action;this.saveManagement();return true;
  },
  bidFits(b,c){return b.crisis?c.target===b.crisis||c.invasion&&this.state.calamity===b.crisis:c.province===b.p;},
  finishBid(c,report){
    const s=this.state,b=this.saga().bid;
    if(!b?.action||b.done||b.year!==s.day||!this.bidFits(b,c))return;
    const t=s.rivalry.teams.find(t=>t.name===b.team&&t.generation===b.gen);
    if(!t)return;
    b.done=true;
    if(b.action==='joint'){
      t.bond=Math.min(5,t.bond+2);t.pact=Math.max(t.pact,s.day+2);
      this.rebuild(c.province,2);this.sagaMark('accord');
    }else{
      t.bond=Math.max(-5,t.bond-1);t.power=Math.max(1,t.power-1);
      s.gold+=65;this.sagaMark('valor');
    }
    const msg=t.name+(b.action==='joint'?' 공동 경비 성공 · 2년 협정과 전장 복구':' 경비권 경쟁 승리 · 65금 · 상대 전력 -1');
    this.noteRival(t,msg);report.notes.push(msg);this.rememberGuild('경쟁단',msg);
  },
  recordLegend(it,m,c,won,report){
    const d=it.deeds;
    d.first??=d.users[0]||{id:m.id,name:m.name};
    if(!won)return;
    const gens=d.generals??=[];
    for(const name of report?.defeatedGenerals||[])if(!gens.includes(name))gens.push(name);
    if(!d.legend){
      const key=gens.length>=2?'marshal':d.bosses.length>=3?'slayer':d.kills>=60?'blade':
        it.lineage?.length>=2&&d.runs>=12?'oath':d.recovered&&d.runs>=8?'return':null;
      if(!key)return;
      d.legend=key;
      const title=this.legendKinds[key][0];
      it.name='《'+title+'》 '+it.name;
      this.sagaMark('forge');this.rememberGuild('유산',m.name+' · '+it.name+' 전설 등극');
      report?.notes.push(it.name+' · '+this.legendKinds[key][1]);
    }
  },
  legendKinds:{
    marshal:['왕관을 가른 자','서로 다른 적 장군 2명 격파 · 전쟁 공격 +6%'],
    slayer:['거수의 황혼','거수 3종 격파 · 괴물전 공격 +6%'],
    blade:['붉은 궤적','60처치 · 공격 +3%'],
    oath:['세 사람의 맹세','두 번 전승 후 누적 12전 · 체력 +6%'],
    return:['귀환의 별','유실 후 회수하고 누적 8전 · 체력 +4%']
  },
  loseRelic(m,c,report){
    const pair=Object.entries(m.equip).filter(([k,it])=>k!=='sig'&&it&&!it.loan&&!it.unique&&
      (it.deeds?.named||it.deeds?.legend||it.lineage?.length))
      .sort((a,b)=>Number(!!b[1].deeds?.legend)-Number(!!a[1].deeds?.legend))[0];
    if(!pair)return;
    const [slot,it]=pair,q=this.saga();
    m.equip[slot]=null;
    const line=it.lineage??=[];
    if(!line.some(x=>x.id===m.id))line.push({id:m.id,name:m.name,year:this.state.day,end:'전사'});
    q.lost.push({it,p:c.province,id:m.id,name:m.name,year:this.state.day});
    const msg=m.name+'의 '+it.name+' 유실 · '+PROVINCES[c.province].name+'에서 다음 승리로 회수';
    this.rememberGuild('유산',msg);report.notes.push(msg);return true;
  },
  relicOffer(it,who){
    if(!it?.deeds?.legend||it.loan||it.unique)return;
    const s=this.state;
    if(who==='lord')return {name:'귀족 수집가',price:140+20*(it.tier||1)};
    if(who!=='rival')return;
    const t=[...s.rivalry.teams].sort((a,b)=>b.purse-a.purse)[0];
    if(t?.purse>=120)return {name:t.name,price:Math.min(240,t.purse-20),t};
  },
  sellLegend(id,who,name,price){
    const s=this.state,it=s.inventory.find(x=>x.id===id),o=this.relicOffer(it,who);
    if(s.over||!o||o.name!==name||o.price!==price)return false;
    s.inventory.splice(s.inventory.indexOf(it),1);s.gold+=price;
    if(o.t){
      const v=[...o.t.roster].sort((a,b)=>b.level-a.level)[0];
      o.t.purse-=price;v.relic=it.name;v.gear=Math.max(v.gear||0,5);o.t.bond=Math.min(5,o.t.bond+1);
      this.noteRival(o.t,v.name+' · '+it.name+' 인수');
    }
    const line=it.name+' → '+name+' · '+price+'금';
    const q=this.saga();q.sales.unshift({line,year:s.day,history:this.deedsText(it)});q.sales.length=Math.min(30,q.sales.length);
    this.rememberGuild('유산',line);this.saveManagement();return true;
  },
  sagaObjectives(c,people,dead,report){
    const s=this.state,q=this.saga();
    for(const x of [...q.letters]){
      if(!x.accepted||x.until<s.day)continue;
      const key=this.alumniPaths[x.key][x.stage];
      if(!people.some(m=>this.sagaFits(key,x.p,c,people,dead,m)))continue;
      if(x.stage===1){
        x.stage=2;report.notes.push(x.name+'의 부탁 · 다음 목표 '+this.taskText(this.alumniPaths[x.key][2],x.p));
      }else{
        this.settleLetter(x,people,report);q.letters.splice(q.letters.indexOf(x),1);
      }
    }
    this.finishBid(c,report);
    const loss=q.lost.find(x=>!dead.some(d=>d.id===x.id)&&(x.p===c.province||x.scouted));
    if(loss){
      q.lost.splice(q.lost.indexOf(loss),1);
      s.inventory.push(loss.it);
      if(loss.it.deeds)loss.it.deeds.recovered=s.day;
      this.sagaMark('forge');
      const text=loss.name+'의 '+loss.it.name+' 회수 · 창고 보관';
      report.notes.push(text);this.rememberGuild('유산',text);
    }
    if(c.war||c.boss||c.raidSize)this.sagaMark('watch');
  },
  scoutRelic(id){
    const s=this.state,x=this.saga().lost.find(x=>x.it.id===id);
    if(!x||x.scouted||s.gold<50||s.over)return false;
    s.gold-=50;x.scouted=true;this.saveManagement();return true;
  },
  laws:{
    haven:['귀향의 길','복구 결말 3회',3,'호위·방어전 체력'],
    valor:['붉은 깃발','무훈 결말 또는 경비권 쟁취 3회',3,'전쟁 공격'],
    kin:['이어진 등불','은퇴자 부탁 또는 동반 은퇴 2회',2,'8레벨 이하 체력'],
    accord:['맹약의 인장','공동 경비·독립단 창단·우호 재회 3회',3,'공동 경비와 재앙전 공격'],
    forge:['꺼지지 않는 화로','전설 탄생·유품 회수·새 주인의 첫 출전 3회',3,'유산 소지자 공격'],
    watch:['밤의 파수꾼','전쟁·보스·공격대 10승',10,'보스·공격대 체력']
  },
  sagaMark(key){
    const q=this.saga(),a=this.laws[key];
    q.marks[key]=(q.marks[key]||0)+1;
    if(q.marks[key]===a[2])this.rememberGuild('전통',a[0]+' 채택 가능');
  },
  adoptLaw(key,replace){
    const s=this.state,q=this.saga(),a=this.laws[key];
    if(s.over||!Object.hasOwn(this.laws,key)||(q.marks[key]||0)<a[2]||q.laws.some(x=>x.key===key)||q.last===s.day)return false;
    if(q.laws.length>=2){
      const i=q.laws.findIndex(x=>x.key===replace);
      if(i<0)return false;
      q.laws.splice(i,1);
    }
    q.laws.push({key,rank:1,year:s.day,founder:s.ledger.director?.name||'창단 평의회'});
    q.last=s.day;this.sagaHistory(a[0]+' 제정'+(replace?' · '+this.laws[replace][0]+' 폐지':''));
    this.saveManagement();return true;
  },
  sagaHistory(text){
    const q=this.saga();q.history.unshift(this.state.day+'년 '+text);q.history.length=Math.min(q.history.length,24);
    this.rememberGuild('전통',text);
  },
  passLaws(name){
    const q=this.saga();
    for(const law of q.laws){
      if(law.year>=this.state.day)continue;
      law.rank=Math.min(3,law.rank+1);
      this.sagaHistory(name+' · '+this.laws[law.key][0]+' 계승 '+law.rank+'단계');
    }
  },
  sagaUnit(m,u,c){
    const q=this.state.ledger?.saga,b=q?.bid,joint=b?.action==='joint'&&!b.done&&this.bidFits(b,c);
    const gear=Object.values(m.equip||{}).filter(Boolean),boss=c.boss||c.raidSize;
    let hp=joint?5:0,atk=m.journey?.endings?.some(x=>x.stage===4)?2:0;
    for(const k of new Set(gear.map(it=>it.deeds?.legend))){
      if(k==='marshal'&&c.war||k==='slayer'&&(boss||c.cat==='monster'))atk+=6;
      if(k==='blade')atk+=3;
      if(k==='oath')hp+=6;
      if(k==='return')hp+=4;
    }
    for(const {key,rank} of q?.laws||[]){
      const v=rank+1;
      if(key==='haven'&&['escort','defense'].includes(c.type)||key==='kin'&&m.level<=8||key==='watch'&&boss)hp+=v;
      if(key==='valor'&&c.war||key==='accord'&&(joint||this.state.calamity&&c.target===this.state.calamity)||
         key==='forge'&&gear.some(it=>it.lineage?.length))atk+=v;
    }
    if(hp)u.st.hp=Math.round(u.st.hp*(1+hp/100));
    if(atk)u.st.atk=+(u.st.atk*(1+atk/100)).toFixed(2);
  }
});
