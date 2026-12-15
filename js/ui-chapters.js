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
    root.append(book('expeditions','경쟁단 원정 · '+(s.ledger.partnerYear===s.day?'공동 출자 완료':'연 1회 공동 출자'),
      txt('35금을 출자하면 성공률 +18%p. 다음 결산에 신뢰 +1, 성공 시 70금을 받습니다. 호위·훈련 기간에는 출자할 수 없습니다.'),
      grid(s.rivalry.teams.map((t,i)=>{
        const q=t.plan,[name,desc]=Game.rivalOrders[q.task];
        const can=!['drill','escort'].includes(q.task);
        return row(t.name+' · '+name,txt(PROVINCES[q.p].name+' · 자금 '+t.purse+'금'),
          txt(desc+(can?' · 성공률 '+Game.rivalOdds(t)+'%':''),''),
          ...t.roster.map(m=>txt(m.name+' · '+CLASSES[m.cls].name+' Lv.'+m.level+' · '+(s.day-m.born)+'세')),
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

  function archive(root,l) {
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
  return {tale,schools,rivals,regions,forge,archive};
})();
