'use strict';
// Q128 — synthetic saves only, game scripts are loaded unchanged from the pinned build.
// The named fixture generator reuses Q122's frozen-mission setup, then generates
// reports using the actual engine and records what the real replay canvas paints.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const [base,input,dest,caseArg,widthArg]=process.argv.slice(2);
if(!base||!input||!dest)throw Error('Usage: node Q128-symbol-battle-morale-read.cjs URL (-|SYNTHETIC_DAY39.json) OUTPUT [cases] [320,390,1280]');
fs.mkdirSync(dest,{recursive:true});
// '-' uses the test team's generated Q108 D39 snapshot (seed 10847); never an owner save.
const bundled = [
  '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',
].join('');
const ini=JSON.parse(input==='-'?require('node:zlib').gunzipSync(Buffer.from(bundled,'base64')).toString():fs.readFileSync(input,'utf8'));
const source=ini['pixel-guild-save-v4']||JSON.stringify(ini);
const make=({name,on,roll})=>{
 const G=Game,s=G.state;
 s.resolve=roll?'roll':'battle';s.missions=[];s.pendingReports=[];s.reportSlot=null;s.over=null;s.ending=null;
 s.companies.forEach(x=>x.missionId=null);s.mercs.forEach(m=>{if(m.status==='quest')m.status='idle';delete m.missionId;});
 const c=G.ownCompanies()[0],m=G.availableMembers(c).slice(0,5), us=[{companyId:c.id,memberIds:m.map(x=>x.id)}];
 const qs=s.contracts.filter(q=>!q.final&&!q.capStory&&!q.boss&&!q.story&&!q.campaign);
 if(!qs.length)throw Error('no contract');
 const count=roll?Math.min(3,qs.length):1;const pending=[]; const tests=[];
 for(let n=0;n<count;n++){
   const initial=qs[n], code=roll?name+'-'+n:name;
   if(roll){s.missions=[];c.missionId=null;m.forEach(x=>{x.status='idle';delete x.missionId;});}
   G.dispatch(initial.id,us);const mi=s.missions.find(x=>x.contract.id===initial.id);if(!mi)throw Error('dispatch rejected '+initial.title);
   const sp=mi.spec;
   if(!roll&&!sp)throw Error('no frozen spec');
   if(!roll&&name!=='off' && name!=='legacy'){
    const own=sp.groups.find(g=>g.kind==='own'), foe=sp.groups.find(g=>g.side===1);
    if(!own||!foe)throw Error('no sides');
    const stable={hp:5000000,atk:1,def:1000};const hit={tgt:'enemy',dmg:1,cd:0.65,range:100};
    if(name.startsWith('time')){
     sp.groups=[own,foe];sp.groups.forEach(g=>g.units.forEach(u=>{u.st={...stable};u.sk=[{...hit}];delete u.ult;u.p=[];}));
     if(name==='time-hold-fearless')foe.units.forEach(u=>{u.mon='해골 병사'; delete u.named;});sp.rule=name.startsWith('time-hold')?'hold':'field';sp.limit=90;
    }
    if(name==='fearless'){
     own.units.forEach(u=>{u.st={hp:2200,atk:1500,def:100};u.sk=[hit];u.p=[];delete u.ult;});
     foe.name='해골·슬라임';foe.units=['해골 병사','늪 슬라임','망령','해골 병사'].map((mon,i)=>({mon,arch:'grunt',st:{hp:i===0?900:220,atk:15,def:3},...(i===0?{boss:true,bigMon:true}:{})}));
     sp.groups=[own,foe];
    }
    if(['aide','low-rally','zero-rally','heir','member','only-recruit','only-support','led-support','led-survives','recruit-no-ghost','wipe','support-split','support-alone','enemy-leader','clean-win'].includes(name)){
      const old=own.units[0], range=50;
      const S=(hp,atk,def)=>({hp,atk,def});
      const U=(name,role,hp,def=0)=>({cls:'warrior',named:name,...role,st:S(hp,1,def),sk:[{tgt:'enemy',dmg:1,cd:1,range}],p:[]});
      const captain=U(old.named||'하랄드',{leader:1},14);
      const aide=U('리코',{aide:1},1600,80);
      const other=U('마르코',name==='only-recruit'?{recruit:1}:{},1600,80);
      own.units=[captain,...(['aide','low-rally','zero-rally'].includes(name)?[aide]:name==='heir'?[{...aide,aide:0,named:'오스윈',p:[{name:'기사단 전법',succeed:true}]}]:[]),other];
      foe.units=[U('도적 감시병',{leader:1},3000,40),U('도적 정찰병',{},3000,40),U('도적 하수인',{},3000,40)];
      foe.units.forEach(u=>{u.st.atk=80;u.sk=[{tgt:'enemy',dmg:1,cd:.35,range}];});
      sp.groups=[own,foe];
      if(name==='recruit-no-ghost'||name==='led-support'){other.recruit=1;own.units=[captain,other];}
      if(name==='led-support'||name==='led-survives'){sp.groups.splice(1,0,{side:0,kind:'support',name:'마을 병사',units:[U('지원병1',{},200000,10000),U('지원병2',{},200000,10000),U('지원병3',{},200000,10000)]});foe.units[0]={...foe.units[0],boss:true,st:{hp:50000,atk:80,def:50}};}
      if(name==='led-survives'){own.units=[{...U('하랄드',{leader:1},200000,10000),cls:'archer',sk:[{tgt:'enemy',dmg:1,cd:1,range:300}]},U('대원1',{},5),U('대원2',{},5)];}
      if(name==='wipe')own.units=[captain];
      if(name==='support-split'||name==='support-alone'){
        const tank=({...U('멀리 선 대장',{leader:1},20000,300),cls:'archer',sk:[{tgt:'enemy',dmg:1,cd:1,range:160}]});
        own.units=[tank,U('용병',{},900,120)];
        sp.groups.splice(1,0,{side:0,kind:'support',name:'마을 지원병',units:[U('지원군 선두',{},10),U('마을군 둘',{},10),U('마을군 셋',{},1600,70)]});
      }
      if(name==='enemy-leader'||name==='clean-win'){
        own.units=[U('우리 대장',{leader:1},750,60),U('우리 단원',{},750,60),U('우리 후위',{},750,60)];
        own.units.forEach(u=>{u.st.atk=90;u.sk=[{tgt:'enemy',dmg:1,cd:.4,range}];});
        foe.units=[U('적 지휘관',{leader:1},name==='clean-win'?80:9),U('적 보병',{},name==='clean-win'?80:1700,30),U('적 궁병',{},name==='clean-win'?80:1700,30)];
        foe.units.forEach(u=>{u.st.atk=15;u.sk=[{tgt:'enemy',dmg:1,cd:.65,range}];});
      }
      if(name==='only-support'){
        own.units=[captain];
        sp.groups.splice(1,0,{side:0,kind:'support',name:'마을 병사',units:[U('지원병1',{},1600,80),U('지원병2',{},1600,80)]});
      }
    }
    G.morPrep(sp); if(name==='support-split')sp.mor.s[0]=34; if(name==='support-alone')sp.mor.s[0]=60; if(name==='low-rally')sp.mor.s[0]=27; if(name==='zero-rally')sp.mor.s[0]=1; if(name==='led-support')sp.mor.s[0]=26; if(name==='led-survives'){
      let found=null;
      for(const hp of [70,120,200,350,600,1200,3500,200000])for(let start=20;start<=66&&!found;start++){
       sp.mor.s[0]=start;sp.groups[1].units=Array.from({length:7},(_,i)=>({cls:'warrior',named:'지원병'+(i+1),st:{hp,atk:1,def:4},sk:[{tgt:'enemy',dmg:1,cd:1,range:50}],p:[]}));Game.morPrep(sp);sp.mor.s[0]=start;
       const r=Battle.begin(sp);let prior=false,escaped=false;
       while(!r.over){Battle.step(r);if(r.groups[0].routed&&r.groups[0].morder&&!r.groups[1].routed){prior=true;if(r.groups[0].units.some(u=>u.alive&&u.fled))escaped=true;}}
       if(prior&&r.mor.key.some(k=>k.l)&&r.groups[0].units.some(u=>u.alive))found={start,escaped,hp,units:sp.groups[1].units};
      }
      if(!found)throw Error('no survivorship support split found');
      sp.groups[1].units=found.units;Game.morPrep(sp);sp.mor.s[0]=found.start;
     } if(name==='recruit-no-ghost')sp.mor.s[0]=1; if(name==='member'||name==='only-recruit'||name==='only-support')sp.mor.s[0]=14; mi.est=G.forecast(sp);
   }
   if(name==='legacy'){delete sp.mr;delete sp.mor;}
   // Directly process this frozen mission on the disposable copy. The actual game builds the report.
   s.missions=s.missions.filter(x=>x!==mi);
   const before={g:s.gold,rep:s.rep,m:s.mercs.map(m=>[m.id,m.morale])};
   if(name==='legacy'){const upgrade=G.morLate;G.morLate=()=>{};try{G.resolveMission(mi);}finally{G.morLate=upgrade;}}else G.resolveMission(mi);
   const r=s.pendingReports.find(x=>x.quest?.id===initial.id&&x.outcome);
   if(!r)throw Error('report missing '+code);
   const z=r.battle;
   const pre=z?.spec?Battle.begin(z.spec):null;
   let trace=null;
   if(pre){while(!pre.over)Battle.step(pre);
    trace={seed:z.spec.seed,mr:z.spec.mr,hash:Battle.record(pre).hash,events:pre.events.map(x=>[+x.t.toFixed(2),x.text,x.good??null]),log:Morale.fullLog(pre),pool:pre.mor?.pool,wd:Battle.record(pre).wd,
     state:{cap:pre.mor?Morale.caption(pre,null,0,false):null,winner:pre.winner,heads:pre.groups.map(g=>[g.name,g.morder,g.mfl,g.routed,g.units.map(u=>[u.named,u.alive,u.fled])])}};}
   tests.push({code,before,after:{g:s.gold,rep:s.rep,m:s.mercs.map(m=>[m.id,m.morale])},title:r.quest.title,reward:r.quest.reward,out:r.outcome,gold:r.gold,rep:r.rep,rollSpec:!!r.mr,battle:z?{hash:z.hash,end:z.end,t:z.t,how:z.how,winner:z.winner,m0:z.m0,mor:z.mor,mkey:z.mkey,mlog:z.mlog,mr:z.mr,wd:z.wd}:null,notes:r.notes,members:r.members?.map(v=>[v.name,v.dm,v.id,v.dead]),trace});
   pending.push(r);if(name==='toggle')pending.push(JSON.parse(JSON.stringify(r)));s.pendingReports=[];
 }
 s.pendingReports=pending;G.save();G.emit(); return tests;
};
async function scenario(b,name,width){
 const touch=width<600,ctx=await b.newContext({viewport:{width,height:touch?844:900},isMobile:touch,hasTouch:touch});
 const p=await ctx.newPage(), m=p.locator('#modal .modal-body'), result={name,width,errors:[],phases:[],reports:[],replay:[],shots:[]};
 const act=l=>touch?l.tap():l.click();p.setDefaultTimeout(5500);
 const buttons=()=>m.locator('button:visible').allTextContents().then(a=>a.map(s=>s.trim()));
 const button=(name,root=m)=>root.getByRole('button',{name,exact:typeof name==='string'}).first();
 async function shot(k,area){
  try{if(area)await area.scrollIntoViewIfNeeded({timeout:1300});const f=width+'-'+name+'-'+k+'.jpg';await p.screenshot({path:path.join(dest,f),type:'jpeg',quality:72,timeout:3500});result.shots.push(f);}catch(e){result.shotError=String(e);}
 }
 p.on('pageerror',e=>result.errors.push(String(e)));p.on('response',r=>{if(r.status()>=400)result.errors.push('HTTP '+r.status()+' '+new URL(r.url()).pathname);});
 try{
 await p.addInitScript(({raw,legacy})=>{
   if(!sessionStorage.getItem('q128-seeded')){
     if(raw)localStorage.setItem('pixel-guild-save-v4',raw);
     localStorage.setItem('pixel-guild-bgm','{"on":false}');localStorage.setItem('pixel-guild-battle-view','sym');
     sessionStorage.setItem('q128-seeded','1');
   }
   window.qa={paint:[],phases:[],seen:new WeakMap(),i:0,lastText:new Map()};
   const fill=CanvasRenderingContext2D.prototype.fillText;
   CanvasRenderingContext2D.prototype.fillText=function(t,x,y,...a){
     if(this.canvas.matches('canvas.battle-canvas')){
       const st=Battle.last();if(st){if(!qa.seen.has(st))qa.seen.set(st,++qa.i);
       const id=qa.seen.get(st), mode=this.canvas.classList.contains('sym')?'sym':'art', tx=String(t);
       if(/사기|흔들림|무너짐|후퇴|패주|시간 끝|전멸|승리|대열|서 있는 동안|지휘를 이음|☆/.test(tx)||/^\d{1,3}$/.test(tx)&&y<91){
       const key=[id,mode,Math.round(x),Math.round(y),tx].join('|');const when=performance.now(),slot=qa.lastText.get(key);
       if(slot&&when-slot.last<125){slot.last=when;slot.maxT=st.t;}else{const one={id,mode,x,y,t:st.t,maxT:st.t,tx,first:when,last:when,p:st.mor?.P.slice()};qa.paint.push(one);qa.lastText.set(key,one);}
       }}
     }
     return fill.call(this,t,x,y,...a);
   };
   const sample=()=>{
    if(typeof Battle!=='undefined'){const b=document.querySelector('.battle'),st=Battle.last();if(b&&st&&b.getClientRects().length){
     if(!qa.seen.has(st))qa.seen.set(st,++qa.i);
     const id=qa.seen.get(st),phase=qa.phases[id-1]??=( {id,changes:[],first:performance.now(),spec:st.spec?.seed} );
     const head=b.querySelector('.battle-head')?.innerText||'', q=b.querySelector('.battle-ticker'), ticker=q?.innerText||'';
     const rows=[...b.querySelectorAll('.troops .troop')].map(x=>x.innerText);
     const morEnd=[...b.querySelectorAll('.mor-end')].map(x=>[x.innerText,x.getBoundingClientRect().width,x.scrollWidth]);
     const mode=b.querySelector('.battle-stage')?.classList.contains('sym')?'sym':'art';
     const key=JSON.stringify([mode,ticker,rows,st.over,st.mor?.key?.length]);
     if(key!==phase.key){phase.key=key;phase.changes.push({t:st.t,at:performance.now(),mode,ticker,rows,morEnd,cap:st.mor?Morale.caption(st,null,0,!st.over):null});}
     Object.assign(phase,{head,seed:st.spec?.seed,canvas:b.querySelector('.battle-canvas'+(mode==='sym'?'.sym':':not(.sym)'))?.getBoundingClientRect().width,p:st.mor?.P,specMr:st.spec?.mr??(st.mor?1:0),mor:!!st.mor,over:st.over,end:st.end,how:st.mor?.how??null,winner:st.winner,t:st.t,endT:st.endT,hash:st.over?Battle.record(st).hash:null,events:st.events.filter(x=>x.kind==='mor').map(x=>[x.t,x.text]),mkey:st.mor?.key,log:st.over?Morale.fullLog(st):undefined});
    }}
    requestAnimationFrame(sample);
   };requestAnimationFrame(sample);
 },{raw:!name.startsWith('final')?source:null});
 await p.goto(base,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>typeof Game==='object'&&Game.state);
 result.input=await p.evaluate(()=>({defaultMOR:Stats.MOR.ON,day:Game.state.day}));
 if(!name.startsWith('final')){
  result.fixture=await p.evaluate(make,{name,on:true,roll:false});
 }else{
  const starter=button(/시작한다$/);if(await starter.isVisible())await act(starter);await p.waitForTimeout(420);
  await act(button('시험',p));
  const load=button('결전 직전 저장 불러오기');await act(load);await p.waitForTimeout(400);await act(button('확인'));await p.waitForTimeout(420);
  await act(p.locator('.tab[data-tab=contracts]'));
  const q=await p.evaluate(()=>Game.state.contracts.find(x=>x.final).id);
  await act(p.locator('[data-fkey=dispatch-'+q+']'));
  const picks=m.locator('.pick[data-fkey^="co-"][aria-checked=false]:not([aria-disabled=true])');
  for(let i=0;i<4&&await picks.first().isVisible();i++)await act(picks.first());
  result.dispatch={q,text:await m.innerText()};await act(button('출격!'));await p.waitForTimeout(420);
 }
 let known=-1, seenReports=0, replayPressed=false, styleOnce=false, legendOnce=false;
 for(let i=0;i<65;i++){
  await p.waitForTimeout(110);
  const battle=m.locator('.battle'), gather=m.locator('.gather-card');
  if(await battle.isVisible()){
   let id=await p.evaluate(()=>qa.i);
   if(id===known){await p.waitForTimeout(180);continue;}known=id;
   let sequence=await p.evaluate(()=>qa.phases.at(-1)?.head||'');
   if(replayPressed&&name==='toggle')result.replay.push({restarted:true,id});
   const speed=button(/^속도 ×/);
   if(!legendOnce){const l=m.locator('.sym-legend > summary');if(await l.isVisible()){
      if(!await l.evaluate(x=>x.parentElement.open))await act(l);
      result.legend=await m.locator('.sym-legend').evaluate(el=>({text:el.innerText,titles:[...el.querySelectorAll('[title]')].map(x=>[x.innerText,x.title]),overflow:el.scrollWidth>el.clientWidth}));
      if(name==='aide'){
        const star=m.locator('.sym-legend span[title]').filter({hasText:'☆ = 지휘를 이음'}).first();
        if(touch)await star.tap();else await star.hover();
        const tip=p.locator('.tap-tip');result.legendDetail={tip:await tip.isVisible()?await tip.innerText():null,title:await star.getAttribute('title')};
        if(await tip.isVisible())await p.keyboard.press('Escape');
      }
      if(['aide','legacy','time-hold-fearless'].includes(name))await shot('legend',l);
      if(await l.isVisible()&&await l.evaluate(x=>x.parentElement.open))await act(l);
      legendOnce=true;
   }}
   if(name==='toggle'&&!styleOnce){styleOnce=true;
      await p.waitForFunction(()=>Battle.last()?.t>0.2);
      await act(button('그림 보기'));await p.waitForTimeout(340);
      result.art={mode:await button('기호 보기').isVisible(),legend:await m.locator('.sym-legend').isVisible()};
      await shot('art',m.locator('.battle-stage'));await act(button('기호 보기'));await p.waitForTimeout(200);
   }
   result.controls??=[];for(let s=0;s<2&&await speed.isVisible()&&(await speed.innerText())!=='속도 ×4';s++){await act(speed);if(await speed.isVisible())result.controls.push(await speed.innerText());}
   const skip=button(/^(?:결과 보기|이 전투 건너뛰기) ▶▶$/);
   if((replayPressed&&name.startsWith('final'))||name==='skip'){await act(skip);result.replay.push({skipped:true,id});continue;}
   const event=name==='aide'?/지휘를 잇는다/:name==='led-survives'||name==='led-support'?/남은 병력 패주/:(name==='support-split'||name==='support-alone')?/물러난다/:name==='enemy-leader'?/적 지휘관.*쓰러짐/:name==='fearless'?/무너짐/:null;
   if(event){
    await p.waitForFunction(({s,f,id})=>qa.phases[id-1]?.events?.some(e=>new RegExp(s,f).test(e[1]))||qa.phases[id-1]?.over,{s:event.source,f:event.flags,id},{timeout:22000}).catch(()=>{});
    if(await battle.isVisible())await shot('event-'+id,m.locator('.battle-stage'));
    if(name==='support-alone'){
     await p.waitForFunction(id=>qa.phases[id-1]?.changes.some(c=>c.rows.some(s=>s.includes('마을 지원병')&&s.endsWith('0/3'))),id,{timeout:5000}).catch(()=>{});
     if(await battle.isVisible())await shot('support-exit-'+id,m.locator('.battle-stage'));
    }
   }else if(await battle.isVisible()&&(/각개|토벌전/.test(sequence)||['time-hold-fearless','time-field','only-support','clean-win'].includes(name))){
    if(!/각개|토벌전/.test(sequence))await p.waitForFunction(({id})=>qa.phases[id-1]?.over,{id},{timeout:24000}).catch(()=>{});
    if(await battle.isVisible())await shot('battle-'+id,m.locator('.battle-stage'));
   }
   await p.waitForFunction(id=>qa.phases[id-1]?.over||qa.i>id||!document.querySelector('#modal .battle'),id,{timeout:32000}).catch(()=>{});
   await p.waitForFunction(id=>qa.i>id||!document.querySelector('#modal .battle'),id,{timeout:7500}).catch(()=>{});
   continue;
  }
  if(await gather.isVisible()){result.gather=await gather.innerText();await shot('gather');await act(button(/^토벌전|^결과 보기$/));continue;}
  if(await m.locator('.report').first().isVisible()){
   const text=await m.innerText(), key=text.slice(0,270);if(result.reports.at(-1)?.key!==key)result.reports.push({key,text,engine:await p.evaluate(()=>{const s=Game.state.reportSlot,r=s?.item, one=x=>x?{hash:x.hash,end:x.end,t:x.t,winner:x.winner,mr:x.mr,mkey:x.mkey}:null;return r?.final?{duels:r.final.duels.map(one),raid:one(r.final.raid)}:one(r?.battle);})});
   const replay=button(/^(다시 보기|전투 보기)$/);
   if(!replayPressed&&((name==='toggle'&&!name.startsWith('final'))||name.startsWith('final'))&&await replay.isVisible()){
    replayPressed=true;await act(replay);continue;
   }
   if(!name.startsWith('final')||/각개 전투 → 토벌전/.test(text)){if(seenReports++===0)await shot('report',m.locator('.report-banner').first());break;}
  }
  if(await m.isVisible()) {
   const avail=await buttons();const good=['계속하기','다음 ▶','확인','다음','닫기'].find(x=>avail.includes(x));
   if(good){await act(button(good));continue;}throw Error('Unhandled '+(await m.innerText()).slice(0,360)+' '+JSON.stringify(avail));
  }
  if(name.startsWith('final')){await act(p.locator('#next-day'));continue;}
  throw Error('No report UI');
 }
 const z=await p.evaluate(()=>({paint:qa.paint,phases:qa.phases,viewport:[document.documentElement.clientWidth,document.documentElement.scrollWidth],day:Game.state.day}));
 Object.assign(result,z);
 }catch(e){result.fatal=String(e);Object.assign(result,await p.evaluate(()=>({paint:window.qa?.paint,phases:window.qa?.phases})).catch(()=>({})));
 }finally{
 fs.writeFileSync(path.join(dest,width+'-'+name+'.json'),JSON.stringify(result,null,2));await ctx.close();
 }
 console.log(JSON.stringify({case:name,width,eng:result.fixture?.map(x=>[x.battle?.end,x.battle?.how,x.battle?.winner,x.out]),phases:result.phases?.map(x=>[x.end,x.hash,x.over,x.head]),reports:result.reports.length,fatal:result.fatal,errors:result.errors}));
}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.QA_CHROMIUM||(fs.existsSync('/tmp/chromium')?'/tmp/chromium':undefined),headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 const cases=(caseArg||'clean-win,enemy-leader,aide,only-support,led-survives,support-split,support-alone,member,time-hold-fearless,time-field,fearless,legacy,toggle,skip,final').split(',');
 const widths=(widthArg||'320,390,1280').split(',').map(Number);
 try{const jobs=widths.flatMap(w=>cases.map(c=>[c,w]));let index=0;await Promise.all(Array.from({length:Math.min(3,jobs.length)},async()=>{while(index<jobs.length)await scenario(b,...jobs[index++]);}));}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
