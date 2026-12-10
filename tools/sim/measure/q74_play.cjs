'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const mode=process.argv[2]||'basic',width=Number(process.argv[3]||1280),target=Number(process.argv[4]||(mode==='scout'?60:120));
const seed=Number(process.env.Q74_SEED||74001),tag=`${mode}-${width}-s${seed}`, root=process.env.Q74_OUTPUT||'out', out=`${root}/q74-${tag}`;
fs.mkdirSync(out,{recursive:true});
const append=(f,o)=>fs.appendFileSync(`${out}/${f}.jsonl`,JSON.stringify(o)+'\n');
const saveFile=`${root}/q74-${tag}-storage.json`;
(async()=>{
 const launch={headless:true};
 if(process.env.Q74_SPARTICUZ){const sp=(await import(process.env.Q74_SPARTICUZ)).default;launch.executablePath=await sp.executablePath();launch.args=sp.args;}
 else if(process.env.CHROME_BIN)launch.executablePath=process.env.CHROME_BIN;
 const b=await chromium.launch(launch);
 const resume=process.env.Q74_RESUME==='1'&&fs.existsSync(saveFile);
 const ctx=await b.newContext({viewport:{width,height:width===390?844:900},isMobile:width===390,hasTouch:width===390,storageState:resume?saveFile:undefined});
 const p=await ctx.newPage();p.setDefaultTimeout(12000);
 let day=1,endReason='',biggest=0,sawTrial=false,total=0,full=0,maxUnits=0;
 let longTaken=0,triedPortrait=false;
 const stage=()=>p.evaluate(()=>{
  const g=Game,s=g.state;
  const pay=g.paydayTotal(), bed=[g.bedsUsed(),g.capacity()];
  const roster=g.ownCompanies().map(c=>({id:c.id,name:c.name,busy:!!c.missionId,n:g.members(c).length,
    cap:g.captainOf(c)?.cap||null, ready:g.availableMembers(c).length,wins:c.wins,losses:c.losses,
    avg:g.members(c).length ? g.members(c).reduce((a,m)=>a+m.level,0)/g.members(c).length : 0}));
  const free=g.reserve().map(m=>({id:m.id,name:m.name,cap:g.isCaptain(m),status:m.status,
     allowed:g.ownCompanies().filter(c=>!c.missionId && !g.slotProblem(m,c)).map(c=>c.name)}));
  const caps=Object.fromEntries(Object.entries(s.captains).filter(([,v])=>v.pAt!=null||v.wait!=null||v.status==='pursuing'||v.status==='joined')
    .map(([k,v])=>[k,{st:v.status,ch:v.ch||0,pAt:v.pAt,tAt:v.tAt,tClr:v.tClr,jAt:v.jAt,hold:v.hold,tf:v.tf,wait:v.wait}]));
  return {day:s.day,gold:Math.round(s.gold),rep:s.rep,rank:g.rank().name,rule:s.paceRule,scout:!!s.scoutRule,battle:g.battleMode(),over:s.over,
    fac:{...s.facilities},wage:pay,bed,roster,free,caps,battleView:g.battleView?g.battleView():undefined,
    missions:s.missions.map(m=>({id:m.contract.id,title:m.contract.title,end:m.returnDay,start:m.startDay,units:m.units.map(c=>c.companyId)})),
    ncb:s.contracts.length,wins:s.stats.completed,loss:s.stats.failed,capMax:g.maxCompanies(),coCost:g.companyCost(),
    up:Object.fromEntries(Object.entries(FACILITIES).map(([k,v])=>[k,{name:v.name,cost:g.facilityCost(k),open:s.facilities[k]<v.max}])),
    plans:s.contracts.map(c=>({id:c.id,title:c.title,level:c.level,size:c.size,days:c.days,reward:c.reward,capStory:!!c.capStory,
      cat:c.cat,region:c.province,expires:c.expires,boss:!!c.boss,campaign:!!c.campaign,final:!!c.final,
      trial:g.capTrialOn()?g.capTrialHit(c):[]})),recent:s.log.slice(0,12),reports:s.pendingReports.length};
 });
 p.on('pageerror',e=>append('errors',{day,type:'exception',message:e.message}));
 p.on('console',m=>{if(m.type()==='error')append('errors',{day,type:'console',message:m.text()})});
 p.on('response',r=>{if(r.status()>=400)append('errors',{day,type:'http',code:r.status(),url:new URL(r.url()).pathname})});
 await p.addInitScript(seed=>{
  let a=seed;Math.random=()=>{a|=0;a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};
  window.q74={tasks:[],supported:PerformanceObserver.supportedEntryTypes.includes('longtask')};
  if(q74.supported)new PerformanceObserver(list=>{for(const e of list.getEntries())q74.tasks.push({t:e.startTime,ms:e.duration,name:e.name,stage:document.querySelector('#modal:not(.hidden) .battle-stage')?'battle':document.querySelector('#modal:not(.hidden)')?'dialog':'guild',day:(typeof Game!=='undefined'?Game.state?.day:null)});}).observe({type:'longtask',buffered:true});
 },seed);
 const readLong=async phase=>{
  const data=await p.evaluate(()=>({t:performance.now(), ...q74}));
  for(const item of data.tasks.slice(longTaken))append('long-tasks',{sampleDay:day,phase,...item});
  longTaken=data.tasks.length; return data;
 };
 const url='http://127.0.0.1:'+(process.env.Q74_PORT||'8654')+'/'+(mode==='scout'?'?scout=1':'');
 await p.goto(url,{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>Game.state?.captains&&typeof UI!=='undefined',null,{timeout:30000});
 const modal=p.locator('#modal:not(.hidden)'),body=modal.locator('.modal-body');
 const click=loc=>loc.click({noWaitAfter:true,timeout:18000});
 const goTab=async name=>click(p.locator(`[data-tab=${name}]`));
 const shot=async name=>{try{await p.screenshot({path:`${out}/${name}.jpg`,type:'jpeg',quality:75,timeout:3500});}catch(e){append('shot-errors',{day,name,message:String(e).split('\n')[0]});}};
 const note=(action,x={})=>append('actions',{day,action,...x});
 const started=Date.now();
 const phase=process.env.Q74_PHASE||'coverage';
 async function inspect(label) {
  const data=await p.evaluate(()=>{
   const vis=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none';};
   const open=document.querySelector('#modal:not(.hidden) .modal-body');
   const main=document.querySelector('#main')||document.querySelector('main')||document.body;
   const scope=open||main;
   const title=[...scope.querySelectorAll('[title],[aria-label]')].filter(vis).map(e=>({t:e.getAttribute('title')||e.getAttribute('aria-label'),l:(e.innerText||'').trim().slice(0,115),tag:e.tagName}));
   const hud=document.querySelector('#hud')||document.querySelector('.hud')||document.querySelector('.topbar');
   return {text:scope.innerText, title, hud:hud?.innerText||'', hudTitles:hud?[...hud.querySelectorAll('[title]')].filter(vis).map(e=>[e.innerText,e.title]):[],
    viewport:[innerWidth,innerHeight],width:document.documentElement.scrollWidth,
    controls:[...scope.querySelectorAll('button,[role=button]')].filter(vis).map(e=>[e.innerText.trim(), e.getAttribute('title'), e.disabled||e.getAttribute('aria-disabled')==='true'])};
  });
  append('ui',{day,label,elapsed:Date.now()-started,...data});
 }
 const mismatch=(what,x)=>append('findings',{day,what,...x});

 async function drain(){
  let count=0, reports=0, seen='';
  for(let n=0;n<100;n++){
   if(!await modal.isVisible())break;
   day=await p.evaluate(()=>Game.state.day);
   const batt=modal.locator('.battle-stage');
   if(await batt.count()){
    const meta=await p.evaluate(()=>{
     const st=Battle.last(), item=Game.state.reportSlot?.item;
     return {t:performance.now(), people:st?.units?.length??0, groups:st?.groups?.map(g=>[g.side,g.name,g.units.length]),
      title:item?.quest?.title,quest:item?.quest?.id,hash:item?.battle?.hash??null,view:document.querySelector('.battle-stage')?.className};
    });
    maxUnits=Math.max(maxUnits,meta.people);
    const speed=modal.getByRole('button',{name:/^속도 ×/});
    const skip=modal.getByRole('button',{name:/^(?:결과 보기|이 전투 건너뛰기) ▶▶$/});
    if(total===0||total%32===0||(!full&&meta.people>=20)){await inspect('battle-controls');if(total===0)await shot(`battle-${day}-${total}`);}
    const watch=(full===0&&meta.people>=20);
    if(watch) {
     while((await speed.textContent())!=='속도 ×1')await click(speed);
     const begin=(await readLong('before-full')).t;
     await batt.waitFor({state:'hidden',timeout:180000});
     await modal.locator('.report-banner').first().waitFor({state:'visible',timeout:15000});
     const observed=await p.evaluate(()=>({over:Battle.last()?.over,hash:Battle.last()?.over?Battle.record(Battle.last()).hash:null,t:performance.now(),battleSec:Battle.last()?.endT}));
     const lt=(await readLong('full-replay')).tasks.filter(x=>x.t>=meta.t-120&&x.t<observed.t);
     note('full-replay',{...meta,...observed,elapsedMs:observed.t-begin,longTasks:lt});
     if(meta.hash!==null&&meta.hash!==observed.hash)mismatch('실시간 재생 해시 불일치',{expected:meta.hash,actual:observed.hash});
     await shot(`full-result-${day}`);full++;
    }else{
     await skip.waitFor({state:'visible',timeout:45000});
     await click(skip);
    }
    note('battle-result-control',{...meta,full:watch});
    total++;continue;
   }
   const msg=await body.innerText({timeout:15000}), title=(await body.locator('h2,.dialog-title,.report-banner').first().textContent({timeout:1800}).catch(()=>''))||msg.split('\n')[0]||'';
   const snap=await p.evaluate(()=>({t:performance.now(),slot:Game.state.reportSlot?{r:Game.state.reportSlot.item?.title||Game.state.reportSlot.item?.quest?.title||null,line:Game.state.reportSlot.line??null}:null,scroll:document.documentElement.scrollWidth>innerWidth, modalScroll:document.querySelector('#modal .modal-body')?.scrollWidth||0}));
   if(title+'\n'+msg!==seen){
    await inspect('dialog-screen');
    if(await body.locator('.report-banner').count()){
     const portraits=await p.evaluate(()=>Array.from(document.querySelectorAll('#modal canvas.portrait,#modal img.portrait')).map(x=>[x.width,x.height,x.tagName,x.tagName==='IMG'?x.complete&&x.naturalWidth>0:true]));
     append('portraits',{day,title,portraits});
     if(portraits.length&&!triedPortrait){triedPortrait=true;await shot('portrait-report');}
    }
    if(!seen||title!==seen.split('\n')[0])reports++;
    append('dialogs',{day,title,text:msg,viewport:width,...snap});
    seen=title+'\n'+msg;
   }
   let controls=modal.getByRole('button',{name:/바렌과 시작한다/});
   if(await controls.isVisible()){await click(controls);note('starter',{name:'바렌'});continue;}
   if(/시작한다/.test(msg)&&/대장/.test(msg)){
    controls=modal.getByRole('button',{name:/시작한다$/}).first();
    if(await controls.isVisible()){const name=await controls.innerText();await click(controls);note('starter',{name});continue;}
   }
   const prim=body.locator('.modal-actions .btn.primary').last();
   if(await prim.isVisible()&&await prim.isEnabled()) {
    if(/영입 시험|마지막 시험|갈림길|길드 등급/.test(msg)&&/오늘부터|통과|마지막 줄/.test(msg)&&!fs.existsSync(`${out}/trial-${day}.jpg`))await shot(`trial-${day}`);
    await click(prim);count++;continue;
   }
   controls=body.getByRole('button',{name:/^(확인|닫기|계속하기|나중에 정하기)$/}).last();
   if(await controls.isVisible()&&await controls.isEnabled()){await click(controls);count++;continue;}
   controls=body.locator('.choice-box button.choice:enabled').first();
   if(await controls.isVisible()){const name=await controls.innerText();await click(controls);note('story-choice',{name});continue;}
   if(await p.evaluate(()=>!!Game.state.over)){endReason=msg.slice(0,300);break;}
   await shot(`unexpected-dialog-${day}`);
   throw Error('Unrecognized modal: '+msg.slice(0,500));
  }
  if(count>biggest)biggest=count;
  if(count>15)note('dialog-burst',{clicks:count,reportLike:reports});
  if(await modal.isVisible()&&!endReason)throw Error('Modal loop limit');
 }
 async function assignLimited(s){
  for(let i=0;i<9;i++){
   const m=s.free.find(v=>v.status!=='quest'&&v.allowed.length);
   if(!m)break;
   await goTab('companies');
   const item=p.locator('.reserve-item').filter({hasText:m.name}).first();
   const co=m.allowed[0];
   if(!await item.getByRole('button',{name:'배속',exact:true}).count())break;
   await click(item.getByRole('button',{name:'배속',exact:true}));
   if(await modal.isVisible()){
    const move=body.getByRole('button',{name:'이동',exact:true});
    if(await move.isVisible())await click(move);
    const row=body.locator('.row').filter({has:body.getByText(co,{exact:true})}).first();
    const choose=row.getByRole('button',{name:m.cap?'지휘 맡기기':/^(대원으로|부관으로|대리 부관으로)$/});
    const options=await choose.all();
    let pick=null;
    for(const x of options){if(await x.isVisible()&&await x.isEnabled()){pick=x;break;}}
    if(pick)await click(pick);
    else {await shot(`assign-ui-${day}`);throw Error('unsupported assignment controls '+(await body.innerText()).slice(0,350));}
   }
   const s1=await stage();if(s1.free.some(x=>x.id===m.id)){note('assignment-ui-unresolved',{name:m.name,co});break;}
   note('assign',{name:m.name,co});s=s1;
  }
  return s;
 }
 async function hireOne(s,i){
  await goTab('recruit');
  let h;const regular=['전사','궁수','성직자','마법사','도적'];
  if(mode==='scout'){
   const cards=p.locator('.card.prospect').filter({hasText:regular[i%regular.length]});
   h=cards.getByRole('button',{name:/[\d,]+ 영입$/}).first();
   if(!await h.count()||!await h.isEnabled()) h=p.locator('.card.prospect').getByRole('button',{name:/[\d,]+ 영입$/}).first();
  }else{
   const cards=p.locator('.card.unit-card').filter({has:p.locator('.name').getByText(regular[i%regular.length],{exact:true})});
   h=cards.getByRole('button',{name:/신병 Lv/}).first();
   if(!await h.count()) h=p.locator('.unit-card').getByRole('button',{name:/신병 Lv/}).nth(i%5);
  }
  if(!await h.count()||!await h.isEnabled())return s;
  const label=await h.innerText(),price=Number((label.match(/[\d,]+/)||['0'])[0].replaceAll(',',''));
  if(s.gold-price < (day<8?5:Math.min(s.wage,300))) return s;
  await click(h); await drain(); const a=await stage();
  note('hire',{label,price,actual:s.gold-a.gold});
  if(s.gold-a.gold!==price)mismatch('고용 표시값과 차감값',{label,price,actual:s.gold-a.gold});
  return assignLimited(a);
 }
 async function manage(s){
  s=await assignLimited(s);
  if(day>5&&day%3===0){
   const sequence=['barracks','dorm','training','tavern','infirmary','board','forge'];
   const k=sequence.find(k=>s.up[k]?.open&&(s.fac[k] < (day<25? k==='barracks'?2:1:day<55?2:3)) && s.gold>s.up[k].cost+Math.max(230,s.wage*1.35));
   if(k){
    await goTab('facilities');
    const target=p.locator('.row.facility button').filter({hasText:'증축'}).and(p.locator(`button[title^="${s.up[k].name} 증축"]`)).first();
    if(await target.count()&&await target.isEnabled()){
     const expected=s.up[k].cost;await click(target);await drain();const a=await stage();
     note('upgrade',{k,name:s.up[k].name,expected,actual:s.gold-a.gold});
     if(s.gold-a.gold!==expected)mismatch('증축 표시값과 차감값',{k,expected,actual:s.gold-a.gold});
     s=a;
    }
   }
  }
  if(day>=12&&s.roster.length<Math.min(s.capMax,day<25?2:day<55?3:4)&&s.gold>s.coCost+Math.max(s.wage,330)&&s.roster.every(c=>c.n>=3)){
    await goTab('companies'); const bt=p.locator('[data-fkey=create-company]');
    if(await bt.isEnabled()){
     await click(bt);await click(modal.getByRole('button',{name:'창설',exact:true}));
     await drain();let a=await stage();note('create-company',{expected:s.coCost,actual:s.gold-a.gold});
     if(s.gold-a.gold!==s.coCost)mismatch('창설 표시값과 차감값',{label:s.coCost,actual:s.gold-a.gold});
     s=await assignLimited(a);
    }
  }
  let loops=0;
  while(loops++<6&&s.bed[0]<s.bed[1]&&s.roster.some(c=>!c.busy&&c.n<(c.cap?5:4))&&s.free.filter(x=>!x.cap).length===0){
    const s1=await hireOne(s,s.roster.reduce((t,c)=>t+c.n,0)-1);
    if(JSON.stringify(s1.roster)===JSON.stringify(s.roster)&&s1.free.length===s.free.length)break;
    s=s1;
  }
  return s;
 }
 async function dispatch(s){
  await goTab('contracts');
  let once=false;
  for(let i=0;i<5;i++){
   const chosen=s.roster.filter(c=>!c.busy&&c.ready>= (day<=3?2:3)).sort((a,b)=>b.ready-a.ready||b.avg-a.avg)[0];
   if(!chosen)break;
   const candidates=s.plans.filter(c=>!c.final&&!c.boss&&!c.campaign&&c.size<=chosen.ready+1)
    .map(c=>({...c,value:(c.trial.length&&mode==='scout' ? 55 : 0)+(c.capStory?34:0)+(c.cat==='monster'?12:0)+
     Math.min(22,c.reward/14)-10*Math.max(0,c.level-Math.max(2,Math.round(chosen.avg/2)+1))-c.days*1.8+(c.size<=chosen.ready?4:-5)}))
    .sort((a,b)=>b.value-a.value||a.id-b.id);
   let sent=false;
   for(const c of candidates.slice(0,8)){
    const bt=p.locator(`[data-fkey="dispatch-${c.id}"]`);
    if(!await bt.count()||!await bt.isEnabled())continue;
    const card=bt.locator('xpath=ancestor::*[contains(concat(" ",normalize-space(@class)," ")," card ")][1]');
    const cardTxt=await card.innerText();
    await click(bt);
    const row=modal.locator(`[data-fkey="co-${chosen.id}"]`);
    if(!await row.count()||(await row.getAttribute('aria-disabled'))==='true'){
      await click(modal.getByRole('button',{name:'취소',exact:true}));continue;
    }
    if((await row.getAttribute('aria-checked'))!=='true')await click(row);
    const go=modal.getByRole('button',{name:'출격!',exact:true});
    if(!await go.isEnabled()){await click(modal.getByRole('button',{name:'취소',exact:true}));continue;}
    const bodytext=await body.innerText();
    if(day===1||day===8||day===15||day===29){await inspect('dispatch-preview');await shot(`dispatch-preview-${day}`);}
    const days=Number((bodytext.match(/소요\s*(\d+)일/)||[])[1]);
    await click(go); if(await modal.isVisible())await drain(); const after=await stage();
    const mi=after.missions.find(q=>q.id===c.id);
    if(!mi){mismatch('파견 버튼을 눌렀으나 진행 목록 없음',{id:c.id,title:c.title,text:bodytext.slice(-250)});continue;}
    if(days&&mi.end-after.day!==days)mismatch('파견 창과 진행 목록의 소요 일수 불일치',{id:c.id,title:c.title,days,actual:mi.end-after.day});
    note('dispatch',{id:c.id,title:c.title,co:chosen.name,level:c.level,length:mi.end-after.day,trial:c.trial.map(t=>t.key),card:cardTxt.slice(0,360)});
    s=after;sent=once=true;break;
   }
   if(!sent)break;
  }
  return {s,once};
 }
 function comparable(x){
  return {day:x.day,gold:x.gold,rep:x.rep,battle:x.battle,rule:x.rule,scout:x.scout,fac:x.fac,caps:x.caps,roster:x.roster,missions:x.missions};
 }
 async function checkpoint(s){
  if(![1,8,24,30,41,62,81,97,120].includes(s.day))return;
  const n=s.day;
  if(n===1) {
   await click(p.locator('#menu-btn')); await inspect('menu-help'); await shot('guide');
   await click(modal.getByRole('button',{name:'닫기',exact:true}));
  }
  for(const tab of [1,24,41,81,120].includes(n)?['companies','contracts','recruit','facilities','map','log']:['companies']){
   await goTab(tab);
   await inspect('tab-'+tab);
   const layout=await p.evaluate(()=>({w:innerWidth,root:document.documentElement.scrollWidth,visible:document.querySelector('.tabs')?.scrollWidth,
      snippets:Array.from(document.querySelectorAll('.card-title,.dialog-foot,.scout-head h2,.panel-head h2')).filter(e=>e.getBoundingClientRect().width&&e.scrollWidth>e.clientWidth+3).slice(0,12).map(e=>e.textContent.slice(0,130))}));
   append('layout',{day:n,tab,...layout});
   if((n===1&&['companies','recruit'].includes(tab))||n===30||n===60||n===120||layout.root>layout.w)await shot(`${tab}-${n}`);
  }
  if([24,62,97].includes(n)){
   await readLong('pre-reload');longTaken=0;
   const before=comparable(s);
   await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>Game.state?.captains,null,{timeout:30000});
   const snapshot=await stage(), after=comparable(snapshot);const ok=JSON.stringify(before)===JSON.stringify(after);
   note('save-reload',{ok,before,after});if(!ok)mismatch('저장 새로고침 뒤 상태 차이',{before,after});
   await drain();
  }
 }
 await inspect('new-game');
 await shot('new-game');
 await drain();
 await inspect('starter-selected');
 await shot('starter-selected');
 let s=await stage(); day=s.day;assert.equal(s.scout,mode==='scout');assert.equal(s.battle,true);
 try {
  while(s.day<=Math.max(target,mode==='scout'&&process.env.Q74_REQUIRE_TRIAL!=='0'?90:target)){
   day=s.day;sawTrial=Object.values(s.caps).some(c=>c.pAt!=null&&c.jAt!=null)||sawTrial;
   append('days',s);await readLong('day-settled');if(day%5===0||day===1){console.log(tag,day,s.gold,s.roster.length,s.wins,s.loss,'trial',sawTrial);await ctx.storageState({path:saveFile});}
   await checkpoint(s);
   if(s.over||endReason||day>=target&&(mode!=='scout'||sawTrial||process.env.Q74_REQUIRE_TRIAL==='0'))break;
   s=await manage(s);
   ({s}=await dispatch(s));
   if(s.roster.length===0||(!s.roster.some(c=>c.n>0)&&s.gold<5))mismatch('더 보낼 단원이 없음',{gold:s.gold,roster:s.roster});
   if(process.env.Q74_SAVE_FROM&&day>=+process.env.Q74_SAVE_FROM)await ctx.storageState({path:`${out}/pre-next-d${day}.json`});
   const from=day;await click(p.locator('#next-day'));await drain();
   const a=await stage();
   if(a.day!==from+1&&!a.over){mismatch('다음 날 누른 뒤 진행 변화 없음',{from,to:a.day});throw Error('Day did not advance');}
   s=a;
  }
 }finally{
  await ctx.storageState({path:saveFile});
  fs.writeFileSync(`${out}/summary.json`,JSON.stringify({mode,width,seed,reached:s.day,sawTrial,over:s.over,endReason,biggest,total,full,maxUnits,elapsed:Date.now()-started,phase,stage:s},null,2));
  await b.close();
 }
})().catch(e=>{append('runner-errors',{error:String(e),stack:e.stack}); console.error(e);process.exitCode=1;});
