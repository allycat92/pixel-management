'use strict';

const GuildChapters = (() => {
  const {el} = UI.h;
  const txt=(text,kind='muted')=>el('div',{class:'small '+kind,text});
  const row=(title,...rest)=>el('section',{class:'chapter-row'},el('strong',{text:title}),...rest);
  const grid=(list)=>el('div',{class:'chapter-grid'},list);
  const book=(key,title,...rest)=>el('details',{class:'career-book chapters '+key},el('summary',{text:title}),...rest);
  const btn=(label,off,action)=>el('button',{class:'btn small guard',disabled:off?'disabled':null,onclick:action},label);
  const ask=(label,off,question,action)=>btn(label,off,()=>UI.confirmBox(question,action));
  const options=(label,values)=>el('select',{'aria-label':label},values.map(([v,name])=>el('option',{value:String(v),text:name})));

  function tale(m) {
    const j=m.journey;
    if (!Game.yearTurns || !j) return null;
    const t=Game.taleOf(m);
    let after=null;
    if (j.title && !j.afterword) {
      const peers=Game.state.mercs.filter(x=>x!==m && m.companyId!=null && x.companyId===m.companyId && x.status==='idle' && x.level<=m.level);
      const target=options('경험을 전할 대상',[[m.id,'본인 · 회고록 작성'],...peers.map(p=>[p.id,p.name+' · 지도'])]);
      after=row('후일담 · 한 번만 선택',txt('회고록은 본인에게 경험치 60%, 지도는 같은 부대의 동급 이하 동료에게 경험치 80%와 친밀도 +15를 줍니다. 경험치는 다음 레벨 기준이며 훈련 보정이 적용됩니다.'),
        target,btn('후일담 선택',m.status!=='idle',()=>{
          const id=Number(target.value);
          UI.confirmBox(target.selectedOptions[0].textContent+' 선택을 확정할까요?',()=>{if(Game.passTale(m.id,id)) UI.openMerc(m.id);});
        }));
    }
    return book('tale',t[0]+' · '+(j.title || (j.route?t[j.route][0]+' '+j.count+'/3':'진로 선택')),
      txt('“'+t[1]+'”',''),
      grid((j.route?[j.route]:[2,3]).map(i=>{
        const [title,ending,k]=t[i], [goal,effect]=Game.trials[k];
        return row(title,txt(j.title?ending:goal+' 3회'),txt(effect,j.title?'good':''),
          j.title?txt(j.finished+'년 완수'):j.route?txt(j.count+'/3 · '+(j.companion?'동행 '+j.companion:'진행 중')):
          ask('이 길 선택',m.status!=='idle',m.name+'의 진로를 '+title+' 길로 정합니다. 선택 후 바꿀 수 없습니다.',()=>{
            if (Game.chooseTale(m.id,i)) UI.openMerc(m.id);
          }));
      })),after || (j.afterword ? txt(j.afterword,'good') : txt('대기 중에 선택합니다. 지정한 뒤의 승리부터 집계하며 개인 목표와 별도로 진행됩니다.')));
  }

  function schools(root,l) {
    const s=Game.state,path=l.path;
    if (!path) return;
    const b=l.courses[path]||{xp:0};
    root.append(book('schools',Game.guildPaths[path][0]+' 심화 · '+(b.track!=null?Game.schools[path][b.track][0]:b.xp+'/6'),
      txt('매년 결산과 의뢰 승리마다 1점. 설립한 과정은 방침을 바꿔도 보존되며 해당 방침을 쓸 때만 적용됩니다.'),
      el('progress',{max:6,value:b.xp,'aria-label':'심화 진척'}),
      grid(Game.schools[path].map(([name,desc],i)=>row(name,txt(desc),
        b.track!=null?txt(b.track===i?'적용 중':'다른 과정 선택',b.track===i?'good':'muted'):
        ask('설립 120금',b.xp<6||s.gold<120||s.missions.length,'두 과정 중 하나만 설립할 수 있습니다. '+name+' 과정을 선택할까요?',()=>Game.studyCourse(path,i)))))));
  }
  function rivals(root) {
    const s=Game.state;
    if (!Game.yearTurns || !s.ledger) return;
    const race=s.ledger.contest;
    if(race&&!race.done)root.append(row(race.team+' · 가을 선점 예고',txt([race.enemy,s.shop.find(it=>it.id===race.item)?.name].filter(Boolean).join(' · ')),txt('먼저 출격하거나 구입하세요. 동맹 또는 공동 출자 시 경쟁을 중단합니다.')));
    root.append(book('expeditions','경쟁단 원정 · '+(s.ledger.partnerYear===s.day?'공동 출자 완료':'연 1회 공동 출자'),
      txt('35금을 출자하면 성공률 +18%p. 다음 결산에 신뢰 +1, 성공 시 70금을 받습니다. 호위·훈련 기간에는 출자할 수 없습니다.'),
      grid(s.rivalry.teams.map((t,i)=>{
        const q=t.plan,[name,desc]=Game.rivalOrders[q.task];
        const can=!['drill','escort'].includes(q.task);
        return row(t.name+' · '+name,
          txt(t.generation+'대 '+t.chief+' · '+(s.day-t.born)+'세'+(t.patron?' · '+FACTIONS[t.patron].name+' 전속 '+t.term+'년까지':'')),
          t.origin?txt(t.origin+'에서 독립'):null,
          t.line?.length?book('line','대장 계보',...t.line.map(a=>txt(a.from+'~'+a.to+'년 '+a.name+' · '+a.end))):null,
          ...t.roster.filter(m=>m.relic||m.former).map(m=>txt(m.name+' · '+(m.relic||'')+(m.former?' 옛 동료':''))),
          txt(PROVINCES[q.p].name+' · 자금 '+t.purse+'금 · 훈련소 '+(t.camp||0)+'단계'),
          txt(desc+(can?' · 성공률 '+Game.rivalOdds(t)+'%':''),''),
          ...t.roster.map(m=>txt(m.name+(m.former?' (우리 길드 출신)':'')+' · '+CLASSES[m.cls].name+' Lv.'+m.level+' · '+(s.day-m.born)+'세 · 장비 '+(m.gear||0)+'등급')),
          can?btn(q.backed?'출자 완료':'35금 출자',s.gold<35||s.ledger.partnerYear===s.day,()=>Game.partnerTrip(i,q.year)):null,
          t.records.length?book('', '최근 활동',...t.records.map(e=>txt(e.year+'년 '+e.text))):null);
      }))));
  }

  function regions(root,l) {
    const s=Game.state;
    if (s.day<6) return;
    if (l.arcs.length) root.append(book('local-arcs','지역 사건 '+l.arcs.length+'건 · '+l.arcs.filter(a=>!a.card).length+'건 선택 가능',
      ...l.arcs.map(a=>{
        const t=Game.arcText(a), posted=s.contracts.find(c=>c.id===a.card);
        return row(PROVINCES[a.p].name+' · '+t[0],txt(t[1],''),txt('정상 종결 혜택 · '+Game.regionalBoon(a.p).join(' · ')+' · 위험 3부터 중단','good'),txt(a.source+' · '+['첫 단서','결말 선택','구출 기회'][a.step]+' · '+a.until+'년까지'),
          posted?btn('출격 준비 · '+posted.title,false,()=>UI.openDispatch(posted)):
          grid(Game.arcOptions(a).map(([key,title,type,lv,note])=>row(title,txt(QUEST_TYPES[type].name+' ★'+Math.min(14,a.level+lv)),txt(note),
            ask('의뢰 게시',!Game.provinceOpen(a.p),title+' 의뢰를 게시하고 다른 선택지를 포기할까요?',()=>Game.startArc(a.id,key))))));
      })));
    const list=Object.entries(l.lands).filter(([p])=>Game.provinceOpen(p)).sort((a,b)=>b[1].danger-a[1].danger);
    if (!list.length) return;
    const select=options('복구 대상 영지',list.map(([p,a])=>[p,PROVINCES[p].name+' · 위험 '+a.danger+(a.work?' · 공사':a.built?' · 운영':'')]));
    const box=el('div');
    function render() {
      const p=select.value,a=l.lands[p],w=a.work||a.built;
      const nearby=ADJACENCY[p].filter(n=>Game.provinceOpen(n) && Game.localDanger(n)===5);
      box.replaceChildren(txt((a.safe>=s.day?a.safe+'년까지 보호 · ':'')+(nearby.length?'인접 위험 영지 · '+nearby.map(n=>PROVINCES[n].name).join(', '):'인접 위험도 5 영지 없음')));
      if (a.boon>=s.day) box.append(txt(Game.regionalBoon(p).join(' · ')+' · '+a.boon+'년까지'+(a.danger>=3?' · 중단 중':''),'good'));
      if (w) box.append(row(Game.landWorks[w.key][0],txt(Game.landWorks[w.key][3]),
        txt(a.work?w.due+'년 완공':w.until+'년까지 운영'+(w.key==='haven'&&a.danger>=3?' · 중단 중':''),'good')));
      else box.append(grid(Object.entries(Game.landWorks).map(([key,[name,cost,time,note]])=>{
        const off=key==='haven'?a.danger>1:!a.danger;
        return row(name,txt(note),txt(time+'년 소요 · '+(key==='haven'?'위험 1 이하':'위험 1 이상')),
          btn(cost+'금 착공',off || s.gold<cost || (key==='clinic'&&!s.herbs),()=>Game.planWorks(p,key)));
      })));
    }
    select.addEventListener('change',render); render();
    root.append(book('works','영지 복구 · '+list.filter(([,a])=>a.work).length+'곳 공사 중',
      txt('위험도 5부터 주변 영지로 몬스터가 이동합니다. 영지마다 시설 하나를 운영할 수 있습니다.'),select,box));
  }

  function forge(root,s) {
    if (!Game.yearTurns || !Game.battleMode()) return;
    root.append(smithy(s));
    const items=s.inventory.filter(it=>it.lineage?.length && !it.crest && !it.loan);
    if (!items.length) return;
    const select=options('문양을 새길 유산',items.map(it=>[it.id,it.name+' · '+it.lineage.at(-1).name]));
    root.append(book('forge-legacy','유산 각인 · 창고 장비 '+items.length+'개',
      txt('각인 후 3회와 8회 목표를 달성할 때마다 한 단계 성장합니다. 같은 문양은 가장 높은 단계만 적용됩니다.'),
      select,grid(Object.entries(Game.crests).map(([key,[name,goal,stat,n]])=>row(name,txt(goal),
        txt('단계당 '+stat+' +'+n+(key==='trail'?'%p':'%'),'good'),
        btn('60금 각인',s.gold<60,()=>{
          const id=Number(select.value),item=items.find(x=>x.id===id);
          if (item) UI.confirmBox(item.name+'에 '+name+' 문양을 영구 각인할까요?',()=>Game.engrave(id,key));
        }))))));
  }

  function service(a){
    if(!a)return null;
    const s=Game.state,people=Object.values(s.ledger.people||{});
    const pupils=people.filter(b=>b.masters.some(x=>x.id===a.id)).map(b=>b.name);
    const heirs=people.filter(b=>b.predecessor===a.id).map(b=>b.name);
    return book('service',a.name+' · '+a.runs+'전 '+a.wins+'승 · '+a.kills+'처치',
      txt(a.joined+'년 입단'+(a.end?' · '+a.left+'년 '+a.end:'')),
      a.command?txt('대장 '+a.command+'년~'+(a.left||'현재')+' · 지휘 '+(a.led||0)+'전 '+(a.victories||0)+'승','good'):null,
      a.titles.length?txt(a.titles.join(' · '),'good'):null,
      a.masters.length?txt('스승 · '+a.masters.map(x=>x.name).join(', ')):null,
      pupils.length?txt('제자 · '+pupils.join(', ')):null,
      a.line?txt('선대 · '+a.line):null,heirs.length?txt('후계 · '+heirs.join(', ')):null,
      a.reunion?txt(a.reunion):null,...a.battles.map(x=>txt(x)));
  }
  function memorial(root,l){
    const people=Object.values(l.people||{}).reverse();
    for(const [title,end] of [['전사자 추모비','전사'],['은퇴자 명예의 전당','은퇴'],['대장 열전','지휘']]){
      const list=people.filter(a=>end==='지휘'?a.command:a.end===end);
      const old=(Game.state.alumni||[]).filter(a=>!a.memberId&&a.end===end);
      const panel=book('memorial',title+' · '+(list.length+old.length)+'명');
      panel.ontoggle=()=>{
        if(panel.open&&panel.children.length===1)panel.append(...list.map(service),...old.map(a=>row(a.name,txt(a.day+'년 · '+a.job+' · 출격 '+a.quests+'회'))));
      };
      root.append(panel);
    }
  }
  function project(p,refresh){
    const q=Game.investment(p);
    if(!q)return null;
    return row(q.name+' · '+q.level+'/3',txt(q.effect),txt('선택 투자 · 유지비 없음'),
      q.cost?ask((q.level+1)+'단계 · '+q.cost+'금'+(q.why?' · '+q.why:''),!!q.why,
        q.name+'에 '+q.cost+'금을 투자할까요? 잔액 '+(Game.state.gold-q.cost)+'금',
        ()=>{if(Game.investLongTerm(p,q.level))refresh?.();}):txt('최고 단계','good'));
  }
  function smithy(s){
    const w=s.ledger.workshop||{ore:0,parts:{},plans:[]};
    const cards=Object.entries(w.parts).map(([enemy,n])=>{
      const k=Game.partDesign(enemy),[,name,desc]=Game.designs[k];
      const stock=s.inventory.filter(it=>it.sourceBeast===enemy&&!it.tempered);
      return row(enemy+'의 '+Game.partNames[enemy]+' ×'+n,txt(name+' · '+desc,'good'),
        btn('제작 240금',n<1||s.facilities.forge<2||s.gold<240,()=>Game.smith(enemy)),
        w.plans.includes(k)?txt('고대 도면 보유 · 장착 해제 후 개량'):txt('유적에서 개량 도면 탐색'),
        ...stock.map(it=>btn('창고 #'+it.id+' 개량 360금',!w.plans.includes(k)||n<1||s.facilities.forge<2||s.gold<360,()=>Game.smith(enemy,it.id))));
    });
    return book('smithy','거수 대장간 · 소재 '+Object.values(w.parts).reduce((a,b)=>a+b,0)+'개 · 광석 '+w.ore,
      project(null),
      txt('거수전에서 교대 방패·풍절궁·수호 부적 착용자가 해당 지시를 따르면 같은 지시를 따르는 부대원의 피해 +14% × 장비 배율. 대응 성공 시 4초간 부대 피해 +50%. 가장 높은 효과만 적용.'),
      txt('대장간 2단계부터 제작·개량마다 소재 1개 소모. 개량은 1회, 각 능력치 +2와 기본 전술 효과 '+Game.runeScale({tempered:true})+'배.'),
      txt('토벌 승리로 소재 1개. 직속 부대의 부위 피해가 최대 체력의 27%(일반 대토벌 25%, 고대종·재앙급 29%)에 도달하면 승리 시 소재 1개 추가. 지속 피해 제외, 일반 타격 28%·부위 집중 110% 반영, 치명타 2배.'),
      txt('유적 3단계부터 승리 시 도면 획득 · '+(w.plans.map(k=>Game.designs[k][1]).join(', ')||'보유 도면 없음')),grid(cards));
  }
  function officePanel(p,refresh){
    const s=Game.state,k=Game.postKind(p),[name,desc]=Game.postTypes[k];
    const o=s.ledger.offices?.[p]||{},crew=Game.officeTeam(p),ready=crew.filter(m=>m.status==='idle');
    const chief=crew.find(m=>m.id===o.id),pick=options('지부장 후보',ready.map(m=>[m.id,m.name+' Lv.'+m.level]));
    const command=options('자동 수주 지휘관',[['','위임 해제'],...ready.filter(m=>Game.postCommander(p,m.id)).map(m=>[m.id,m.name+' Lv.'+m.level])]);
    command.value=String(o.commander||'');
    const describe=()=>{
      const m=ready.find(x=>x.id===+command.value);
      if(!m)return '대장 또는 부관을 지정하면 계절마다 현지 즉시 의뢰를 최대 1건 처리합니다.';
      const a=Game.commandPolicy(m);
      return a.label+' · 숙련 '+a.skill+' · 판단 '+a.chance+'% · 피로 '+a.fatigue+' 미만 · 난도 상한 평균 레벨의 '+Math.round(a.ratio*100)+'% (최소 ★2)';
    };
    const assessment=txt(describe());
    command.onchange=()=>{assessment.textContent=describe();};
    const policy=options('지부 방침',[['local','지역 특화'],['trade','교역 25금'],['train','주둔 훈련 경험치 18']]);
    if(chief?.status==='idle')pick.value=String(o.id);
    policy.value=o.mode||'local';
    const offer={capital:['사관학교 출신 영입',520],coast:['외국인 숙련병 영입',340],mountain:['광석 3개로 5등급 중갑 제작',180]}[k];
    return row(name+' · '+(chief?.name||'지부장 공석'),txt(desc),
      txt('계절 전환마다 현지 즉시 의뢰 1건 자동 수주 · 대장 포함 3인 이상 · 부상과 전사 가능'),
      assessment,
      txt('위임 지휘관 · '+(o.commander?(crew.find(m=>m.id===o.commander)?.name||'이탈'):'없음')+' · '+(o.dispatchNote||'수주 기록 없음')),
      el('div',{class:'plan-fields'},command,btn('위임 적용',false,()=>{if(Game.delegatePost(p,command.value?+command.value:null))refresh();})),txt('결산 때 지부장이 현지 대기 중이어야 합니다. 교역은 교역로 상태에 따라 줄어듭니다.'),
      txt(o.last?o.year+'년 · '+o.last:'지난 실적 없음'),k==='frontier'?txt('개척 '+(o.clear||0)+'회 · 3회마다 지역 복구와 광석 +1'):null,
      ready.length?el('div',{class:'plan-fields'},pick,policy,btn('임명 및 방침 적용',false,()=>{if(Game.appointPost(p,+pick.value,policy.value))refresh();})):txt('대기 단원이 필요합니다.'),
      project(p,refresh),
      offer?btn(o.bought===s.day?'올해 주문 완료':offer[0]+' · '+offer[1]+'금',o.bought===s.day||chief?.status!=='idle'||s.gold<offer[1]||
        (k==='mountain'?(s.ledger.workshop?.ore||0)<3:Game.bedsUsed()>=Game.capacity()),()=>{if(Game.localOrder(p))refresh();}):null);
  }
  function archive(root,l) {
    memorial(root,l);
    const s=Game.state;
    const log=el('div',{class:'guild-records'});
    const category=options('연대기 분류',['전체','길드','인물','경쟁단','영지','전역','유산','별표'].map(k=>[k,k]));
    const query=el('input',{type:'search',placeholder:'인물 · 영지 · 사건 검색','aria-label':'연대기 검색'});
    const years=options('연도',[['','모든 연도'],...[...new Set([...l.entries,...l.starred].map(x=>x.year))].sort((a,b)=>b-a).map(y=>[y,y+'년'])]);
    let limit=25;
    function render() {
      const k=category.value;
      const list=(k==='별표'?l.starred:l.entries).filter(e=>(k==='전체'||k==='별표'||e.kind===k) &&
        (!years.value||Number(years.value)===e.year) && e.text.includes(query.value.trim()));
      log.replaceChildren(txt(list.length+'건 · 별표 '+l.starred.length+'/30'));
      for (const e of list.slice(0,limit)) {
        const saved=l.starred.some(x=>x.id===e.id);
        const star=btn(saved?'★':'☆',!saved&&l.starred.length>=30,()=>{
          if (Game.starEvent(e.id)) render();
        });
        star.setAttribute('aria-label',e.text+(saved?' 별표 해제':' 별표 저장'));
        log.append(el('div',{class:'chronicle-line'},star,el('div',{},txt(e.year+'년 · '+e.kind),e.text)));
      }
      if (limit<list.length) log.append(btn('25건 더 보기',false,()=>{limit+=25;render();}));
    }
    for (const f of [category,years,query]) f.addEventListener(f===query?'input':'change',()=>{limit=25;render();});
    render();
    root.append(book('guild-archive','우리 길드 연대기 · '+l.entries.length+'건',
      el('div',{class:'archive-tools'},category,years,query),log));
    if (l.volumes.length) {
      const year=options('결산 연도',l.volumes.map(v=>[v.year,v.year+'년']));
      const recap=el('div');
      const show=()=>{
        const v=l.volumes.find(x=>x.year===Number(year.value));
        const trend=l.volumes.filter(x=>x.year<=v.year && x.year>v.year-10).reverse();
        const high=Math.max(1,...trend.map(x=>Math.abs(x.gold)));
        recap.replaceChildren(row(v.year+'년 · '+v.path,
          txt('성공 '+v.won+' · 실패 '+v.lost+' · 보수 '+v.earned+'금 · 순증감 '+v.balance+'금',''),
          txt('재적 '+v.people+'명 · 전사 '+v.deaths+'명 · 은퇴 '+v.retired+'명 · 황폐 영지 '+v.danger+'곳'),
          txt('대장 · '+(v.captains.join(', ')||'공석')),txt('경쟁단 세력 · '+v.rivals.join(' / '))),
          txt('연말 금고 추이'),...trend.map(x=>el('div',{class:'year-bar'},x.year+'년',
            el('progress',{max:high,value:Math.abs(x.gold),class:x.gold<0?'debt':'','aria-label':x.year+'년 금고'}),x.gold+'금')));
      };
      year.addEventListener('change',show); show();
      root.append(book('volumes','길드 연감 · '+l.volumes.length+'년 기록',year,recap));
    }
    const available=(s.alumni||[]).map((a,i)=>[i,a]).filter(([,a])=>!a.honor);
    const pick=options('헌액 대상',available.map(([i,a])=>[i,a.name+' · '+a.job+' · '+a.day+'년 '+a.end]));
    root.append(book('hall','명예의 전당 · '+l.roll.length+'명',
      txt('연 1명 · 은퇴자나 전사자를 기리면 출격 중이 아닌 같은 직업군 단원의 사기 +10'),
      available.length?el('div',{},pick,btn(l.honored===s.day?'올해 헌액 완료':'50금 헌액',l.honored===s.day||s.gold<50,()=>Game.honorMember(Number(pick.value)))):null,
      ...l.roll.map(a=>row(a.year+'년 헌액',txt(a.text)))));
  }
  // A missing roster is valid only for a hired company. Never fill missing members automatically.
  function lastFormation(raw,c){
    if(!Array.isArray(raw))return [];
    const rows=[],seen=new Set();
    for(const u of raw){
      if(!Number.isSafeInteger(u?.companyId)||seen.has(u.companyId))continue;
      const co=Game.company(u.companyId);
      if(!co)continue;
      const row={companyId:co.id};
      if(co.own){
        if(!Array.isArray(u.memberIds))continue;
        row.memberIds=[...new Set(u.memberIds.filter(Number.isSafeInteger))];
        if(!row.memberIds.length)continue;
        if(Game.armySize(c)&&['left','center','right','reserve'].includes(u.deployment))row.deployment=u.deployment;
        if(typeof u.directive==='string' && (Object.hasOwn(Game.fieldOrders,u.directive) ||
          (c.raidSize && Object.hasOwn(Game.raidOrders,u.directive))))row.directive=u.directive;
        if(u.plan && typeof u.plan==='object')row.plan=Game.cleanPlan(u.plan,c);
      }
      seen.add(co.id);
      rows.push(row);
    }
    return rows;
  }
  function orderBoard(c,companies,maps,refresh,slot){
    const {plans,directives,deployments}=maps;
    const army=Game.armySize(c),raid=c.raidSize;
    const orders=raid?{...Game.fieldOrders,...Game.raidOrders}:Game.fieldOrders;
    const lanes={left:'좌익',center:'중앙',right:'우익',reserve:'예비'};
    const lane=id=>deployments.get(id)||'center';
    const phases=raid===50?['base','rage','frenzy']:raid?['base','rage']:['base'];
    const labels={base:raid?'경계':'기본 전술',rage:'격노 60%',frenzy:'폭주 25%'};
    const selected=(id,k)=>k==='base'?directives.get(id)||'auto':plans.get(id)?.[k]||'auto';
    const effective=(id,k)=>selected(id,k)==='auto'?selected(id,'base'):selected(id,k);
    const key=raid||(army?'army':'field');
    const pages=Game.state.orderBooks?.[key];
    // JSON leaves nulls in sparse slots. Recover valid rows without rewriting the save.
    const saved=[0,1,2].map(i=>{
      const page=pages?.[i];
      if(!Array.isArray(page))return null;
      const rows=page.filter(x=>Number.isSafeInteger(x?.id));
      return rows.length?rows:null;
    });
    const save=()=>{
      if(!Game.state.orderBooks || typeof Game.state.orderBooks!=='object' || Array.isArray(Game.state.orderBooks))
        Game.state.orderBooks={};
      const books=Game.state.orderBooks;
      if(!Array.isArray(books[key]))books[key]=saved.slice();
      books[key][slot.value]=companies.map(({id})=>({id,lane:lane(id),directive:selected(id,'base'),plan:{...plans.get(id)}}));
      const ok=Game.save();
      refresh(); UI.toast(ok?'작전 '+(slot.value+1)+' 저장 완료':'저장 실패 · 현재 플레이에서만 사용할 수 있습니다');
    };
    const load=()=>{
      const page=saved[slot.value];
      if(!page)return;
      const unused=page.filter(x=>!companies.some(co=>co.id===x.id));
      let applied=0;
      for(const {id} of companies){
        const preset=page.find(x=>x.id===id)||unused.shift();
        if(!preset)continue;
        applied++;
        if(army)deployments.set(id,typeof preset.lane==='string' && Object.hasOwn(lanes,preset.lane)?preset.lane:'center');
        directives.set(id,typeof preset.directive==='string' && Object.hasOwn(orders,preset.directive)?preset.directive:'auto');
        plans.set(id,Game.cleanPlan(preset.plan||{},c));
      }
      refresh(); UI.toast(applied+'개 부대에 작전 적용 · 다른 부대는 선택 순서로 배정');
    };
    const picker=options('작전 보관함',[0,1,2].map(i=>[i,'작전 '+(i+1)+(saved[i]?' · '+saved[i].length+'대':' · 비어 있음')]));
    picker.value=String(slot.value);
    picker.dataset.fkey='preset';
    picker.onchange=()=>{slot.value=Number(picker.value);refresh();};
    const sections=companies.map(co=>{
      const id=co.id;
      const pos=army?el('div',{class:'lane-buttons',role:'group','aria-label':co.name+' 배치'},
        Object.entries(lanes).map(([k,title])=>el('button',{type:'button','aria-pressed':String(lane(id)===k),
          'data-fkey':'lane-'+id+'-'+k,onclick:()=>{deployments.set(id,k);refresh();}},title))):null;
      const inputs=phases.map(k=>{
        const list=Object.entries(orders).map(([v,t])=>[v,k!=='base'&&v==='auto'?'기본 유지':t[0]]);
        const control=options(co.name+' '+labels[k],list);
        control.value=selected(id,k);
        control.dataset.fkey=k==='base'?'order-'+id:'plan-'+k+'-'+id;
        control.onchange=()=>{
          if(k==='base')directives.set(id,control.value);
          else plans.set(id,Game.cleanPlan({...plans.get(id),[k]:control.value},c));
          refresh();
        };
        return el('label',{},labels[k],control);
      });
      return el('section',{class:'tactical-row'},el('strong',{},co.name),pos,
        el('div',{class:'order-phases'},inputs),txt(orders[effective(id,'base')][1]));
    });
    const hint=[];
    if(army){
      const center=companies.filter(t=>lane(t.id)==='center');
      if(!center.length)hint.push(txt('중앙 직속 부대 없음 · 지원군이 중앙을 맡습니다.','warn'));
      if(companies.some(t=>lane(t.id)==='reserve'))hint.push(txt('예비대는 기본·중앙 6초, 조기(손실 15%) 4초, 후기(손실 50%) 9초까지 대기합니다. 피격·전선 손실·지휘 공백으로 더 일찍 투입될 수 있습니다.'));
      const p=c.endgame?Game.finalPattern(c):Game.raidPatterns[c.enemy];
      if(p?.tier&&!p.soloTactics){
        const skills=[p.skill,...(p.phases||Game.raidPhases[c.enemy]).map(x=>x.skill)];
        for(const [i,k] of phases.entries()){
          const response=skills[i].wingOrder||(skills[i].evade||skills[i].aim==='cluster'?'scatter':'screen');
          const ready=center.some(t=>effective(t.id,k)==='rotate');
          const wings=['left','right'].filter(l=>companies.some(t=>lane(t.id)===l&&effective(t.id,k)===response));
          hint.push(txt(labels[k]+' · '+(!ready?'중앙 교대 필요':!wings.length?'양익에 '+orders[response][0]+' 필요':
            (wings.length===2?'양익':lanes[wings[0]])+' 연계 가능'),ready&&wings.length?'good':'warn'));
        }
        hint.push(txt('실전에서는 중앙의 접근과 대장의 판단, 단원의 지시 수용이 필요합니다.'));
      }else if(raid)hint.push(txt('중앙은 전열 유지, 양익은 산개와 후열 보호에 유리합니다.'));
    }
    let field=null;
    if(army){
      if(!companies.some(t=>t.id===slot.unit))slot.unit=companies[0].id;
      const target=options('배치할 부대',companies.map(t=>[t.id,t.name]));
      target.value=String(slot.unit);
      target.onchange=()=>{slot.unit=Number(target.value);};
      const cells=Object.entries(lanes).map(([k,v])=>el('button',{type:'button',class:'order-zone zone-'+k,
        'data-fkey':'map-'+k,onclick:()=>{deployments.set(slot.unit,k);refresh();}},
        el('b',{},v),el('span',{},companies.filter(t=>lane(t.id)===k).map(t=>t.name).join(' · ')||'—')));
      field=el('div',{class:'order-field'},el('label',{},'배치할 부대 ',target),txt('부대를 선택하고 아래 전장의 위치를 누르세요.'),
        el('div',{class:'order-map'},cells,el('span',{class:'order-foe'},raid?c.enemy:'적진')));
    }
    return el('div',{class:'order-board'},el('div',{class:'order-tools'},el('strong',{},'작전표'),picker,
      btn(saved[slot.value]?'덮어쓰기':'저장',false,save),btn('적용',!saved[slot.value],load)),
      field,sections,el('div',{class:'order-hint','aria-live':'polite'},hint));
  }
  function directive(co,picks,refresh,deployments,raid){
    let placement=null;
    if (deployments) {
      const choices=[
        ['left','좌익',raid?'전장 위쪽 · 측면 공격과 산개·후열 보호 강화':'전장 위쪽'],
        ['center','중앙',raid?'중앙 전열이 기본 공격을 유도하고 받는 피해가 10% 감소합니다. 교대하면 양익이 반격할 틈이 생깁니다.':'전장 가운데'],
        ['right','우익',raid?'전장 아래쪽 · 측면 공격과 산개·후열 보호 강화':'전장 아래쪽'],
        ['reserve','예비대','후방에서 대기하다 지휘 공백, 전선 병력 30% 손실, 피격 또는 6초 경과 시 취약한 전선에 합류']
      ];
      const select=options(co.name+' 배치',choices);
      select.value=deployments.get(co.id)||'center';
      select.dataset.fkey='deployment-'+co.id;
      select.onchange=()=>{ deployments.set(co.id,select.value); refresh(); };
      placement=el('div',{class:'deployment'},el('label',{},co.name+' 배치 ',select),
        txt(choices.find(a=>a[0]===select.value)[2]));
    }
    const orders=raid?{...Game.fieldOrders,...Game.raidOrders}:Game.fieldOrders;
    const control=options(co.name+' 작전',Object.entries(orders).map(([k,v])=>[k,v[0]]));
    control.value=picks.get(co.id)||'auto';
    control.dataset.fkey='order-'+co.id;
    control.onchange=()=>{
      if(control.value==='auto') picks.delete(co.id); else picks.set(co.id,control.value);
      refresh();
    };
    return el('div',{class:'field-directive'},placement,el('label',{},co.name+' 작전 ',control),
      txt(orders[control.value][1]+' · 대장 판단과 단원 수용에 따라 실행'));
  }
  function plan(co,picks,refresh,army,raid,compact=false){
    const raw=picks.get(co.id)||{}, fields={...Game.planChoices};
    if(!army)delete fields.relief;
    else if(!raid){
      Object.assign(fields,Game.warChoices);
      fields.relief=['예비대 투입',{...fields.relief[1],gate:'최대 10초 · 성벽 돌파 시 조기 투입',general:'최대 12초 · 적 장군 전사 시 조기 투입'}];
    }
    if(raid)fields.priority=['우선 표적',{...fields.priority[1],part:'부위 파괴 (파괴 전 피해 −10%, 부위 기여 28%→110%)'}];
    if(raid&&!compact){
      const opts={auto:'기본 작전 유지'};
      for(const [k,v] of Object.entries({...Game.fieldOrders,...Game.raidOrders}))if(k!=='auto')opts[k]=v[0];
      fields.rage=['2단계',opts]; if(raid===50)fields.frenzy=['3단계',opts];
    }
    const inputs=Object.entries(fields).map(([k,[name,values]])=>{
      const select=options(co.name+' '+name,Object.entries(values));
      select.value=raw[k]||Object.keys(values)[0];
      select.dataset.fkey='plan-'+k+'-'+co.id;
      select.onchange=()=>{
        picks.set(co.id,Game.cleanPlan({...raw,[k]:select.value},{raidSize:raid}));
        refresh();
      };
      return el('label',{},name,select);
    });
    const fold=book('battle-plan','세부 작전 · '+(Object.keys(raw).length||'기본'),
      el('div',{class:'plan-fields'},inputs),
      txt('피격 또는 적 접근 시 대기를 끝내며 최대 12초 대기합니다. 방어선은 추격 기준입니다. 철수에는 대장의 판단이 필요합니다.'));
    if(army&&!raid)fold.append(txt('중앙 고정 부대가 버티면 양익 포위가 후열을 노립니다. 돌파·장군 전사 대기는 지정 시간이 지나면 사건이 없어도 합류합니다. 피격·지휘 공백·전선 손실 30%에도 조기 투입되며 합류 후 5초간 이동이 빨라집니다. 재정비는 4초간 추격을 멈춥니다. 적 장군이 없으면 중앙 지휘관을 기준으로 합니다.'));
    fold.open=picks.has(co.id);
    return fold;
  }
  function officer(g){
    const a=Game.officerLife(g.id),year=Game.state.day;
    const [label,,,land,line]=Game.officerProfile(g);
    const state=a.out || (a.dead?'전사':a.captive>=year?'포로':a.injury>=year?'요양 중':'현역');
    return row((g.kind===4||a.promoted?'대장군 ':'장수 ')+Game.officerName(g,a)+' · '+g.title,
      txt(state+' · '+(year-a.born)+'세 · '+a.fights+'전 '+a.wins+'승 · '+label,''),
      txt(CAPTAIN_CLASSES[g.key].name+' · '+g.acts[1].name+' / '+g.acts[2].name),
      txt('“'+line+'”'),txt(describeBattle(g.acts[1])));
  }
  function localCase(p){
    const x=Game.localCase(p);
    if(!x)return null;
    const s=Game.state;
    const pick=(mode,label,off)=>btn(label,off,()=>{
      if(Game.settleCase(p,mode,x))UI.nav.openPost(p);
      else UI.confirmBox('지부에 피로 75 이하의 대기 단원이 한 부대에 3명 필요합니다.',()=>{});
    });
    return book('district-case','지역 지원 · '+x.title,region(p),
      txt('전 지부에서 연 1회 · 교역 +1, 위험 −1, 파손과 피란 −1. 약초 지원은 파손과 피란 −2, 인력 지원은 피란 −2.'),
      pick('fund',x.cost+'금 지원',s.gold<x.cost),pick('supply','약초 2개 지원',!(s.herbs>=2)),
      pick('work','3명 파견 · 피로 +20',false));
  }
  function region(p){
    const a=Game.district(p),market=Game.warMarket(p);
    const route=market.detour?'우회로 이용 · '+a.detourUntil+'년까지':market.route===0?'교역로 단절':market.route===50?'교역 수입 절반':'교역로 정상';
    return txt('파손 '+a.damage+' · 피란 '+a.refugees+' · 교역 '+a.trade+' · 평화 '+a.peace+'년 · '+route+
      (market.inflation?' · 물가 +'+market.inflation+'%':''),market.route<100||a.damage>=3?'bad':'muted');
  }
  function chronicle(root,tab,s,h){
    if(!h)return;
    if(tab==='companies')root.append(book('tradition','부대 전통',grid(s.companies.filter(c=>c.own).map(c=>{
      const t=Game.companyLegacy(c.id);
      const effect={siege:'전쟁 공격력 +5%',hunt:'보스전 공격력 +5%',mountain:'산악 공격력 +5%',guard:'체력 +3%',scar:'체력 +3%'};
      return row(c.name+' · '+(Game.traditionNames[t.title]||'전통 형성 중'),
        txt(t.runs+'전 '+t.wins+'승 · 전사 '+t.losses+'명'),
        txt(t.title?effect[t.title]+' · 8레벨 이하 판단 +5%p':'분야별 3승부터 전통 형성 · 불굴의 방패는 8승'),
        txt(Object.entries(t.score).map(([k,n])=>Game.traditionNames[k]+' '+n).join(' · ')));
    }))));
    if(tab==='facilities')root.append(book('districts','지부별 복구와 교역',grid(Game.guildPosts().map(p=>{
      const a=Game.district(p);
      const peace=Game.peaceIncome(p);
      return row(PROVINCES[p].name,region(p),peace?txt('평화 교역 · 연말까지 평온하면 +'+peace+'금','good'):null,ask('복구 · 180금',s.gold<180||(!a.damage&&a.trade>=5),
        PROVINCES[p].name+'에 180금을 투자해 파손과 피란을 2씩 줄이고 교역을 1 높일까요?',()=>Game.investDistrict(p)));
    }))));
    if(tab==='factions')root.append(book('patrons','경쟁단 지부와 후원 세력 · '+s.rivalry.teams.length,
      grid(s.rivalry.teams.map(t=>row(t.name+' · '+(t.purse||0)+'금',
        txt(t.patron?FACTIONS[t.patron].name+' 전속 · '+t.term+'년까지':'독립'),
        t.ally?txt(t.ally+' 연합 · '+t.alliedUntil+'년까지'):null,
        t.feud?txt('전사자 '+t.feud+' · 전쟁에서 격파해 복수','warn'):null,
        txt((t.offices||[]).map(p=>PROVINCES[p].name).join(' · ')||'지부 없음'))))));
    if(tab==='recruit' && (h.exiles.length||h.mergers.length)){
      const full=Game.bedsUsed()>=Game.capacity();
      root.append(book('refuge','망명 장군과 해산 용병단',grid([
        ...h.exiles.map(x=>row(x.name+' · '+FACTIONS[x.f].name,txt(x.until+'년까지 · Lv.'+x.level),
          ask('영입 · 320금',full||s.gold<320,x.name+'을 영입할까요?',()=>Game.enlistExile(x.id)))),
        ...h.mergers.map(x=>row(x.name+' · '+x.member.name,txt(x.until+'년까지 · 지부 '+x.sites.length+'곳 복구'),
          ask('인수 · '+x.price+'금',full||s.gold<x.price,x.name+'의 잔여 자산을 인수할까요?',()=>Game.buyBand(x.id))))
      ])));
    }
    if(tab==='history' && h.fallen.length)root.append(book('fallen','장군 열전 · 최근 '+h.fallen.length+'명',
      grid(h.fallen.map(x=>row(x.year+'년 · '+x.name,txt(FACTIONS[x.f].name+' · '+x.wins+'승 · '+x.end))))));
  }
  function eraMember(m){
    const scar=m.scar,set=Game.relicSet(m);
    if(!m.parentName && !scar && !set && !m.hasChild) return null;
    return row('단원의 이력',m.parentName?txt(m.parentName+'의 자녀 · 2세대','good'):null,
      m.hasChild?txt('자녀의 성장 기록은 접수대 가문 명부에서 확인합니다.'):null,
      set?txt('왕묘의 '+Game.setNames[set]+' 두 부위 · '+Game.setEffects[set],'good'):null,
      scar?txt(scar.year+'년 '+scar.source+' · '+Game.scarKinds[scar.kind].join(' · ')+(scar.treated?' · 재활로 불이익 절반':''),'warn'):null,
      scar && !scar.treated?ask('재활 · 90금 + 약초 2개',m.status!=='idle'||Game.state.gold<90||Game.state.herbs<2,
        '재활로 후유증의 불이익을 영구히 절반으로 줄일까요?',()=>{if(Game.rehabilitate(m.id)) UI.openMerc(m.id);}):null);
  }
  function frontPanel(root,tab,s){
    const b=s.rivalry, race=b.race, o=b.offer;
    if(tab==='companies' && o && !o.reserved){
      const c=s.contracts.find(c=>c.id===o.id);
      if(c)root.append(book('bid','수주 경쟁 · '+b.teams[o.team].name+' · '+c.title,
        txt('다른 경쟁 대상 의뢰 '+(o.remaining??2)+'건 후 선점됩니다. 올해 안에 완료하면 추가 '+o.bonus+'금.'),
        ask('보수 양보 · 연말까지 확보',false,'추가 '+o.bonus+'금을 포기하고 연말까지 선점을 막을까요?',()=>Game.reserveBid(c.id))));
    }
    if(tab==='recruit'){
      if(race)root.append(row('영입 경쟁 · '+race.name+' ↔ '+b.teams[race.team].name,
        txt(race.until+'년까지 '+(race.cap?'소문 소재지에서 대장과 접촉하세요. 늦으면 경쟁단 세력이 강해집니다.':'영입하지 않으면 경쟁단에서 2년간 복무합니다.'),'warn')));
      for(const t of b.teams)if(t.guest)root.append(txt(t.guest.m.name+' · '+t.name+' 복무 중 · '+t.guest.until+'년 복귀'));
    }
    if(tab!=='factions')return;
    const wars=s.wars.filter(w=>Game.regularFront(w));
    root.append(book('fronts','전황과 강화 교섭 · 일반 전쟁 '+wars.length+'건',
      ...Object.values(s.ledger.treaties||{}).filter(t=>t.until>=s.day).map(t=>
        txt(FACTIONS[t.a].name+' ↔ '+FACTIONS[t.b].name+' · '+t.until+'년까지 불가침','good')),
      txt('전쟁별로 매년 한쪽의 요청을 의뢰판에 올릴 수 있습니다. 목표 일치 시 공헌 +2, 전황 +4. 보급 40 이하부터 전선이 황폐해집니다. 양국 공헌은 종전 때 상계해 차이 1점당 12~32금, 최대 480금을 받습니다.'),
      txt('전쟁 4년 차부터 물가가 오릅니다. 보급 40 이하 또는 8년 차부터 접경 교역은 끊기고 내륙 수입은 절반이 됩니다. 현지 호위 의뢰에 성공하면 이듬해까지 우회로를 이용합니다.'),
      txt('직접 중재하면 양국이 각각 기본 180금에 국경 최대 파손 1단계당 30금을 더 지급합니다. 개방된 영지가 있으면 복구·교역 의뢰 2건을 우선 배정합니다.'),
      txt('불가침 기간에는 양국의 평온한 지부마다 매년 20금에 교역 단계당 5금을 더 받습니다. 같은 지부에서 여러 조약의 보너스가 겹치지는 않습니다.'),
      grid(wars.map(w=>{
        const x=Game.warFront(w),reason=Game.truceReason(w),terms=Game.mediationTerms(w);
        return row(FACTIONS[w.a].short+' ↔ '+FACTIONS[w.b].short+' · '+(s.day-w.start+1)+'년째',
          txt('우세 '+(w.score?FACTIONS[w.score>0?w.a:w.b].short+' '+Math.round(Math.abs(w.score)):'없음')+' · 피로 '+Math.floor(w.weariness)),
          ...[w.a,w.b].map(f=>{
            const a=x[f],order=Game.frontOrder(w,f);
            const border=Game.frontOf(f,f===w.a?w.b:w.a);
            const cut=border.filter(p=>Game.warMarket(p).route===0);
            const mercs=b.teams.filter(t=>t.patron===f && t.term>=s.day).map(t=>t.name);
            return el('div',{class:'chapter-row'},
              el('strong',{text:FACTIONS[f].name+' · '+a.goal}),
              txt(a.goal==='국경 사수'?'방어·수성':a.goal==='영토 확장'?'습격·공성':'공작·구출'),
              txt('보급 '+a.supply+' · 공헌 '+a.merit+(mercs.length?' · '+mercs.join(', '):''),a.supply<=40?'warn':'muted'),
              cut.length?txt('교역 단절 · '+cut.map(p=>PROVINCES[p].name).join(', '),'warn'):null,
              order?txt(PROVINCES[order.province].name+' · '+order.effect):null,
              order?btn(order.label+' 게시',false,()=>Game.postFront(x.id,f)):null);
          }),
          txt(x.posted===s.day?'올해 요청 게시 완료':'요청이 없으면 접근 가능 지역과 고용 관계를 확인하세요.'),
          txt('중재 수수료 '+terms.fee+'금 · '+terms.sides.map(v=>FACTIONS[v.f].short+' '+v.fee+'금').join(' + '),'good'),
          txt(reason||'양국 중재 가능 · 양쪽 평판 +4 · 3년 불가침'),
          ask('강화 중재',!!reason,'지금 전쟁을 끝내고 종전 포상과 별도로 중재 수수료 '+terms.fee+'금을 받을까요?',()=>Game.brokerTruce(x.id)));
      }))));
  }
  function eraPanel(root,tab){
    const s=Game.state,e=s.ledger?.era;
    if(!Game.yearTurns || !e) return;
    frontPanel(root,tab,s);
    chronicle(root,tab,s,s.ledger.chronicle);
    if(tab==='companies' && e.petition){
      const p=e.petition,m=s.mercs.find(x=>x.id===p.id),friend=s.mercs.find(x=>x.id===p.friend);
      if(!m) return;
      const off=!Game.freeToLeave(m);
      root.append(row(m.name+'의 독립 요청 · '+p.until+'년까지',
        txt('의욕 '+Math.round(m.morale)+' · 기한이 지나면 의욕 65 이상은 잔류하고, 그 미만은 결별합니다. 출격 중이거나 후계자로 지정되면 떠나지 않습니다.','warn'),
        txt('재계약은 의욕 90으로 회복합니다. 독립을 지원하면 우호 협정 4년, 결별하면 거래처 3년 상실'+(friend?' · '+friend.name+'도 동행 가능':'')),
        ask('재계약 · 120금',off||s.gold<120,'120금으로 재계약할까요?',()=>Game.signCharter('retain')),
        ask('독립 지원',off,m.name+'이 길드를 떠나 우호 용병단을 창설합니다. 승인할까요?',()=>Game.signCharter('charter')),
        ask('결별',off,'단원 이탈과 거래처 상실을 감수하고 결별할까요?',()=>Game.signCharter('break'))));
    }
    if(tab==='factions') root.append(book('courts','왕위와 외교 방침',
      grid(Object.entries(e.courts).filter(([f])=>!Game.isDestroyed(f)).map(([f,r])=>
        row(FACTIONS[f].name+' · '+r.gen+'대 '+r.name,txt(Game.reigns[r.type].join(' · '),''),
          txt(r.until+'년차 왕위 교체 예정'+(r.target && [0,2].includes(r.type)?' · 주시 대상 '+FACTIONS[r.target].name:'')))))));
    if(tab==='recruit'){
      const alive=e.families.filter(h=>!h.joined), ready=alive.filter(h=>s.day-h.born>=18);
      root.append(book('families','가문 명부 · 영입 가능 '+ready.length+'명',
        txt('25~42세 일반 단원 중 근속 2년 이상인 단원에게 자녀가 생길 수 있습니다. 부모 직업과 첫 특성을 물려받으며 잠재력에는 개인차가 있습니다.'),
        grid(alive.map(h=>row(h.parent+'의 자녀 · '+(s.day-h.born)+'세',
          txt(CLASSES[h.cls].name+' · 잠재력 '+h.gv+' · 영입 기간 '+(h.born+18)+'~'+(h.born+24)+'년차'),
          s.day-h.born>=18?ask('Lv.2 영입 · 60금',s.gold<60||Game.bedsUsed()>=Game.capacity(),
            h.parent+'의 자녀를 영입할까요?',()=>Game.recruitKin(h.id)):null)))));
    }
    if(tab==='facilities'){
      const q=e.crisis;
      if(q){
        const [title,label,cost,loss]=Game.crises[q.kind],herbs=q.kind==='plague';
        root.append(row(PROVINCES[q.p].name+' · '+(q.chain?'연쇄 재난 · ':'')+title,
          txt(q.until+'년차까지 구호하지 않으면 '+loss+(q.chain?'':' · 추가 재난 발생'),'warn'),
          ask(label+' · '+(herbs?'약초 '+cost+'개':cost+'금'),(herbs?s.herbs:s.gold)<cost,'구호에 나서 현지 위험을 1 낮출까요?',()=>Game.relief())));
      }
      root.append(book('estates','본거지와 지부 경영 · 운영 '+Object.keys(e.estates).length+'곳',
        txt('한 영지에 시설 하나를 세웁니다. 2단계는 생산량 두 배입니다. 위험 3 이상이거나 재난이 진행 중이면 중단됩니다.'),
        grid(Game.estateSites().map(p=>{
          const a=e.estates[p],paused=Game.localDanger(p)>=3||q?.p===p;
          return row(PROVINCES[p].name+(a?' · '+Game.estateKinds[a.kind][0]+' '+a.level+'단계':''),
            paused?txt('운영 중단','warn'):null,
            ...Object.entries(Game.estateKinds).filter(([k])=>!a||k===a.kind).map(([k,[name,info]])=>
              el('div',{},txt(info),a?.level===2?null:ask(name+(a?' 증축 · 240금':' 건설 · 160금'),s.gold<(a?240:160),
                name+(a?'을 2단계로 올릴까요?':' 시설을 건설할까요? 시설 종류는 변경할 수 없습니다.'),()=>Game.buildEstate(p,k)))));
        }))));
    }
    if(tab==='history'){
      const ep=Game.guildEpilogue();
      root.append(book('inheritance','길드의 발자취 · '+(e.previous?.round||1)+'회차',
        e.previous?txt('선대 '+e.previous.name+' · '+e.previous.title,'good'):null,
        txt('현재 예상 후일담 · '+ep[0],''),txt(ep[1]),txt('종료 후 계승 가능 · '+ep[2],'good'),
        txt('왕묘 정복 → 재난 구호 3회 → 독립단 창설 → 2세대 재직 → 일반 순으로 후일담이 결정됩니다.'),
        txt('구호 '+e.aid+'회 · 독립단 '+e.branches+'곳 · 왕묘 정복 '+(s.ledger.vaults||0)+'회')));
    }
    if(tab==='shop') root.append(book('relics','왕묘 유산 · 두 부위 세트',
      txt('같은 세트 두 부위를 함께 착용하면 전투 효과가 생깁니다. 정복할 때마다 여명 → 황혼 → 해류 순으로 바뀝니다.'),
      ...Object.keys(Game.setNames).map(k=>txt(Game.setNames[k]+' · '+Game.setEffects[k],''))));
  }
  return {lastFormation,officePanel,service,localCase,plan,region,officer,tale,schools,rivals,regions,forge,archive,orderBoard,directive,eraMember,eraPanel};
})();
