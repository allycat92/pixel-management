'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const mode=process.argv[2]||'basic',width=Number(process.argv[3]||1280),amount=Number(process.argv[4]||60);
const seed=Number(process.env.Q76_SEED||74001),build=process.env.Q76_BUILD||'current', label=process.env.Q76_LABEL||build,
 root=process.env.Q76_OUTPUT||'out', tag=`${label}-${mode}-${width}-s${seed}`, out=`${root}/${tag}`;
const base='http://127.0.0.1:'+(process.env.Q76_PORT||'8760');
const input=process.env.Q76_INPUT;
const saveKey='pixel-guild-save-v4';
const startStorage=input?JSON.parse(fs.readFileSync(input,'utf8')):undefined;
if(startStorage)startStorage.origins=startStorage.origins.map(x=>({...x,origin:base}));
const oldRaw=startStorage?.origins.flatMap(o=>o.localStorage).find(i=>i.name===saveKey)?.value;
const oldSave=oldRaw?JSON.parse(oldRaw):null;
if(input&&!oldSave)throw Error('No unmodified browser save: '+input);
fs.mkdirSync(out,{recursive:true});
const append=(f,o)=>fs.appendFileSync(`${out}/${f}.jsonl`,JSON.stringify(o)+'\n');
const saveFile=`${out}/storage.json`;
(async()=>{
 const launch={headless:true};
 if(process.env.Q76_SPARTICUZ){const sp=(await import(process.env.Q76_SPARTICUZ)).default;launch.executablePath=await sp.executablePath();launch.args=sp.args;}
 else if(process.env.CHROME_BIN)launch.executablePath=process.env.CHROME_BIN;
 if(process.env.Q76_CPU==='1')launch.args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'];
 const b=await chromium.launch(launch);
 const ctx=await b.newContext({viewport:{width,height:width===390?844:900},isMobile:width===390,hasTouch:width===390,storageState:startStorage});
 const p=await ctx.newPage();p.setDefaultTimeout(12000);
 let day=1,endReason='',biggest=0,sawTrial=false,total=0,full=0,maxUnits=0;
 let longTaken=0,bestScore=-1,lastQueue='', twoSeen=false;const shotStamps=new Set();
 const stage=()=>p.evaluate(()=>{
  const g=Game,s=g.state;
  const pay=g.paydayTotal(), bed=[g.bedsUsed(),g.capacity()];
  const roster=g.ownCompanies().map(c=>({id:c.id,name:c.name,busy:!!c.missionId,n:g.members(c).length,
    cap:g.captainOf(c)?.cap||null, ready:g.availableMembers(c).length,wins:c.wins,losses:c.losses,
    avg:g.members(c).length ? g.members(c).reduce((a,m)=>a+m.level,0)/g.members(c).length : 0}));
  const free=g.reserve().map(m=>({id:m.id,name:m.name,cap:g.isCaptain(m),status:m.status,
     allowed:g.ownCompanies().filter(c=>!c.missionId && !g.slotProblem(m,c)).map(c=>c.name)}));
  const caps=Object.fromEntries(Object.entries(s.captains).filter(([,v])=>v.open!=null||v.pAt!=null||v.wait!=null||v.status==='pursuing'||v.status==='joined'||v.status==='foe')
    .map(([k,v])=>[k,{st:v.status,ch:v.ch||0,pAt:v.pAt,tAt:v.tAt,tClr:v.tClr,jAt:v.jAt,hold:v.hold,tf:v.tf,wait:v.wait,open:v.open,evAt:v.evAt,tp:v.tp,tDone:v.tDone}]));
  return {day:s.day,gold:Math.round(s.gold),rep:s.rep,rank:g.rank().name,rule:s.paceRule,scout:!!s.scoutRule,battle:g.battleMode(),over:s.over,
    fac:{...s.facilities},wage:pay,bed,roster,free,caps,
    busy:g.capBusy?.()||Object.keys(s.captains).filter(k=>s.captains[k].status==='pursuing'),
    queue:g.capQueue?.()||[], next:s.capNext??null,freed:s.capFreeDay??null,
    deadlines:Object.fromEntries(Object.keys(caps).filter(k=>['challenge','pursuing','foe'].includes(caps[k].st)).map(k=>{
      const x=g.challengeOf?.(k);return [k,{dead:x?.dead,ok:x?.ok,text:x?.conds?.filter(c=>/공개 후 .*일 안에/.test(c.text)).map(c=>c.text)||[]}];})),
    ids:s.mercs.map(x=>x.id).sort((a,b)=>a-b),over:s.over,rejected:g.rejectedSave??null,
    version:s.version,world:s.world,phaseState:s.phases,battleSetting:s.settings?.battle,
    battleView:g.battleView?g.battleView():undefined,
    missions:s.missions.map(m=>({id:m.contract.id,title:m.contract.title,end:m.returnDay,start:m.startDay,units:m.units.map(c=>c.companyId)})),
    ncb:s.contracts.length,wins:s.stats.completed,loss:s.stats.failed,capMax:g.maxCompanies(),coCost:g.companyCost(),
    up:Object.fromEntries(Object.entries(FACILITIES).map(([k,v])=>[k,{name:v.name,cost:g.facilityCost(k),open:s.facilities[k]<v.max}])),
    plans:s.contracts.map(c=>({id:c.id,title:c.title,level:c.level,size:c.size,days:c.days,reward:c.reward,capStory:!!c.capStory,
      cat:c.cat,region:c.province,expires:c.expires,boss:!!c.boss,campaign:!!c.campaign,final:!!c.final,
      trial:g.capTrialOn?.()?g.capTrialHit(c):[]})),recent:s.log.slice(0,12),reports:s.pendingReports.length};
 });
 p.on('pageerror',e=>append('errors',{day,type:'exception',message:e.message}));
 p.on('console',m=>{if(m.type()==='error')append('errors',{day,type:'console',message:m.text()})});
 p.on('response',r=>{if(r.status()>=400)append('errors',{day,type:'http',code:r.status(),url:new URL(r.url()).pathname})});
 await p.addInitScript(seed=>{
  let a=seed;Math.random=()=>{a|=0;a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};
  window.q76={tasks:[],supported:PerformanceObserver.supportedEntryTypes.includes('longtask')};
  if(q76.supported)new PerformanceObserver(list=>{for(const e of list.getEntries())q76.tasks.push({t:e.startTime,ms:e.duration,name:e.name,stage:document.querySelector('#modal:not(.hidden) .battle-stage')?'battle':document.querySelector('#modal:not(.hidden)')?'dialog':'guild',day:(typeof Game!=='undefined'?Game.state?.day:null)});}).observe({type:'longtask',buffered:true});
 },seed);
 const readLong=async phase=>{
  const data=await p.evaluate(()=>({t:performance.now(), ...q76}));
  for(const item of data.tasks.slice(longTaken))append('long-tasks',{sampleDay:day,phase,...item});
  longTaken=data.tasks.length; return data;
 };
 const url=base+'/'+build+'/'+(mode==='scout'?'?scout=1':'');
 await p.goto(url,{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>Game.state?.captains&&typeof UI!=='undefined',null,{timeout:30000});
 const modal=p.locator('#modal:not(.hidden)'),body=modal.locator('.modal-body');
 const click=loc=>loc.click({noWaitAfter:true,timeout:18000});
 const goTab=async name=>{const tab=p.locator(`[data-tab=${name}]`);if((await tab.getAttribute('class')||'').split(/\s+/).includes('active'))return;await click(tab);};
 const shot=async name=>{try{await p.screenshot({path:`${out}/${name}.jpg`,type:'jpeg',quality:75,timeout:3500});}catch(e){append('shot-errors',{day,name,message:String(e).split('\n')[0]});}};
 const note=(action,x={})=>append('actions',{day,action,...x});
 const started=Date.now();
 const phase=process.env.Q76_PHASE||'coverage';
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
  let count=0, seen='';
  for(let n=0;n<150;n++){
   if(!await modal.isVisible())break;
   const x=await p.evaluate(()=>{
    const s=Game.state,b=document.querySelector('#modal .modal-body'),r=s.reportSlot?.item;
    return {day:s.day,cap:r?.captain??null,title:r?.title||r?.quest?.title||b.innerText.split('\n')[0],kind:r?.special||null,
      line:s.reportSlot?.line??null,stage:s.reportSlot?.stage??null,text:b.innerText,over:s.over,
      q:Game.capQueue?.()||[],busy:Game.capBusy?.()||Object.keys(s.captains).filter(k=>s.captains[k].status==='pursuing')};
   });
   day=x.day;
   if(x.text!==seen){append('dialogs',x);seen=x.text;}
   const skip=modal.getByRole('button',{name:/^(?:결과 보기|이 전투 건너뛰기) ▶▶$/});
   if(await skip.isVisible()){await click(skip);total++;continue;}
   if(x.kind==='ending'||x.over&&['bankrupt','empty'].includes(x.kind)){endReason=x.text;await shot('terminal');break;}
   let controls=modal.getByRole('button',{name:/바렌과 시작한다/});
   if(await controls.isVisible()){await click(controls);note('starter',{name:'바렌'});continue;}
   const rival=body.getByRole('button',{name:/맞이하기$/}).first();
   if(/갈림길/.test(x.text.slice(0,100))&&await rival.isVisible()){
    const name=await rival.innerText();
    if(!shotStamps.has('rival')){shotStamps.add('rival');await shot(`rival-${day}`);}
    await click(rival);const armed=body.getByRole('button',{name:/한 번 더 누르면 확정$/}).first();
    if(await armed.isVisible())await click(armed);note('rival-choice',{name});continue;
   }
   const prim=body.locator('.modal-actions .btn.primary').last();
   if(await prim.isVisible()&&await prim.isEnabled()){await click(prim);count++;continue;}
   controls=body.getByRole('button',{name:/^(확인|닫기|계속하기|나중에 정하기|선택하기|다음 ▶)$/}).last();
   if(await controls.isVisible()&&await controls.isEnabled()){await click(controls);count++;continue;}
   controls=body.locator('.choice-box button.choice:enabled,.choice-box button:enabled').first();
   if(await controls.isVisible()){const name=await controls.innerText();await click(controls);note('story-choice',{name});continue;}
   await shot(`unexpected-dialog-${day}`);
   throw Error('Unrecognized modal: '+x.text.slice(0,500));
  }
  if(count>biggest)biggest=count;
  if(await modal.isVisible()&&!endReason)throw Error('Modal loop limit');
 }
 async function assignLimited(s){
  for(let i=0;i<9;i++){
   const m=s.free.find(v=>v.status!=='quest'&&v.allowed.length);
   if(!m)break;
   await goTab('companies');
   const item=p.locator('.reserve-item').filter({has:p.locator(`[data-fkey="merc-${m.id}"]`)}).first();
   const co=m.allowed[0];
   if(!await item.getByRole('button',{name:'배속',exact:true}).count())break;
   await click(item.getByRole('button',{name:'배속',exact:true}));
   if(await modal.isVisible()){
    const move=body.getByRole('button',{name:'이동',exact:true});
    if(await move.isVisible())await click(move);
    const row=body.locator('.row').filter({has:p.getByText(co,{exact:true})}).first();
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
    .map(c=>({...c,value:(c.trial.length&&mode==='scout' ? 63 : 0)+(c.capStory?39:0)+(c.cat==='monster'?12:0)+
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
    if(!await go.count()){await drain();continue;}
    if(!await go.isEnabled()){await click(modal.getByRole('button',{name:'취소',exact:true}));continue;}
    const bodytext=await body.innerText();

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
  return {day:x.day,gold:x.gold,rep:x.rep,rule:x.rule,scout:x.scout,battle:x.battle,world:x.world,fac:x.fac,caps:x.caps,busy:x.busy,queue:x.queue,freed:x.freed,next:x.next,deadlines:x.deadlines,ids:x.ids,roster:x.roster,missions:x.missions};
 }
 let s=await stage();day=s.day;
 const loadDay=s.day, limit=input?loadDay+amount:amount;
 if(input){
  const ok=s.day===oldSave.day&&s.gold===Math.round(oldSave.gold)&&s.rep===oldSave.rep&&
    s.world===oldSave.world&&s.scout===!!oldSave.scoutRule&&s.version===oldSave.version&&
    JSON.stringify(s.ids)===JSON.stringify(oldSave.mercs.map(x=>x.id).sort((a,b)=>a-b));
  const p0=Object.entries(oldSave.captains).filter(([,v])=>v.status==='pursuing').map(([k])=>k);
  append('load',{ok,oldDay:oldSave.day,now:loadDay,oldPursuing:p0,nowBusy:s.busy,queue:s.queue,rejected:s.rejected,
   previousMissions:oldSave.missions.map(m=>[m.contract.id,m.returnDay]),missions:s.missions.map(m=>[m.id,m.end])});
  if(!ok||s.rejected){mismatch('기존 저장 원문과 불러온 판 불일치',{loadDay,expected:oldSave.day,reason:s.rejected});await shot('load-rejected');}
 }
 try{
  if(!input||!s.rejected)await drain();
  s=await stage();day=s.day;assert.equal(s.scout,mode==='scout'||!!oldSave?.scoutRule);
  assert.equal(s.battle,true);
  while(s.day<=limit){
   day=s.day;append('days',s);await readLong('day-settled');
   if(day%5===0||day===loadDay)console.log(tag,day,s.gold,s.rank,s.busy.join(',')||'-',s.queue.join(',')||'-',s.wins,s.loss);
   if(!input&&day>=20){
    // Pick a genuine snapshot with the most concurrent captains; among ties prefer the first.
    const score=s.busy.length*10+(s.queue.length?3:0)+(s.missions.length?1:0);
    if(score>bestScore){bestScore=score;await ctx.storageState({path:`${out}/best-storage.json.tmp`});fs.renameSync(`${out}/best-storage.json.tmp`,`${out}/best-storage.json`);append('picked',{day,score,busy:s.busy,queue:s.queue});}
   }
   if(s.busy.length>=2&&!twoSeen){twoSeen=true;await ctx.storageState({path:`${out}/two-active-storage.json`});}
   if(input&&s.queue.length&&s.queue.join(',')!==lastQueue){
    lastQueue=s.queue.join(',');
    await goTab('recruit');
    const fold=p.locator('[data-fkey=cap-fold]');
    if(await fold.count()&&!await fold.evaluate(e=>e.parentElement.open))await fold.press('Enter');
    await inspect('queue-cards');
    if(shotStamps.size<3){
     const first=p.locator(`[data-cap="${s.queue[0]}"]`).first();
     if(await first.count()){await first.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));await shot(`queue-${day}`);shotStamps.add(lastQueue);}
    }
   }
   if(input&&[loadDay+8,loadDay+21].includes(day)&&!s.over){
    const before=comparable(s);
    await readLong('pre-reload');longTaken=0;
    await p.reload({waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>Game.state?.captains,null,{timeout:30000});
    const after=comparable(await stage());const ok=JSON.stringify(before)===JSON.stringify(after);
    note('save-reload',{ok,before,after});if(!ok)mismatch('저장 재개 불일치',{before,after});
    await drain();
   }
   if(s.over||endReason||day>=limit||input&&s.rejected)break;
   s=await manage(s);
   ({s}=await dispatch(s));
   const from=day;
   await click(p.locator('#next-day'));await drain();
   const a=await stage();
   if(a.day!==from+1&&!a.over){mismatch('다음 날 누른 뒤 진행 변화 없음',{from,to:a.day});throw Error('Day did not advance');}
   s=a;
  }
 }finally{
  await ctx.storageState({path:saveFile});
  fs.writeFileSync(`${out}/summary.json`,JSON.stringify({mode,width,seed,label,build,input,loadDay,reached:s.day,sawTrial,over:s.over,endReason,biggest,total,bestScore,twoSeen,elapsed:Date.now()-started,phase,stage:s},null,2));
  await b.close();
 }
})().catch(e=>{append('runner-errors',{error:String(e),stack:e.stack}); console.error(e);process.exitCode=1;});
