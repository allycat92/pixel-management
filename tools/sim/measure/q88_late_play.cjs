'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const mode=process.argv[2]||'basic',width=Number(process.argv[3]||1280),target=Number(process.argv[4]||365);
const seed=Number(process.env.Q88_SEED||74001),tag=`${mode}-${width}-s${seed}`, root=process.env.Q88_OUTPUT||'out', out=`${root}/q88-${tag}`;
fs.mkdirSync(out,{recursive:true});
const append=(f,o)=>fs.appendFileSync(`${out}/${f}.jsonl`,JSON.stringify(o)+'\n');
const saveFile=`${root}/q88-${tag}-storage.json`;
(async()=>{
 const launch={headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']};
 if(process.env.Q88_SPARTICUZ){const sp=(await import(process.env.Q88_SPARTICUZ)).default;launch.executablePath=await sp.executablePath();launch.args=sp.args;}
 else if(process.env.CHROME_BIN)launch.executablePath=process.env.CHROME_BIN;
 const b=await chromium.launch(launch);
 const base='http://127.0.0.1:'+(process.env.Q88_PORT||'8750');
 const input=process.env.Q88_INPUT;
 if(!input)throw Error('Q88_INPUT must be a browser storage-state JSON or an unchanged native save');
 const raw=JSON.parse(fs.readFileSync(input,'utf8'));
 const saveKey='pixel-guild-save-v4';
 const storage=raw.origins?{...raw,origins:raw.origins.map(x=>({...x,origin:base}))}:
   {cookies:[],origins:[{origin:base,localStorage:[{name:saveKey,value:JSON.stringify(raw.save||raw)}]}]};
 const ctx=await b.newContext({viewport:{width,height:width===390?844:900},isMobile:width===390,hasTouch:width===390,storageState:storage});
 const p=await ctx.newPage();p.setDefaultTimeout(12000);
 const cdp=await ctx.newCDPSession(p);
 let taps=0,mouse=0,swipes=0;
 let day=1,endReason='',biggest=0,sawTrial=false,total=0,full=0,maxUnits=0;
 let longTaken=0, ending=null, startDay=0;const winsSeen=new Set(), shotKinds=new Set();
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
    fac:{...s.facilities},wage:pay,bed,roster,free,caps,busy:g.capBusy(),queue:g.capQueue(),next:g.state.capNext??null,ending:s.ending,calamity:s.calamity,seals:s.seals,
    calLand:s.calamity?g.provincesOf(s.calamity).length:0, readyProm:s.mercs.filter(m=>m.status==="idle"&&(g.canPromote(m)||g.canMaster(m))).map(m=>[m.id,m.name,!!m.adv]),battleView:g.battleView?g.battleView():undefined,
    missions:s.missions.map(m=>({id:m.contract.id,title:m.contract.title,end:m.returnDay,start:m.startDay,units:m.units.map(c=>c.companyId)})),
    ncb:s.contracts.length,wins:s.stats.completed,loss:s.stats.failed,capMax:g.maxCompanies(),coCost:g.companyCost(),
    up:Object.fromEntries(Object.entries(FACILITIES).map(([k,v])=>[k,{name:v.name,cost:g.facilityCost(k),open:s.facilities[k]<v.max}])),
    plans:s.contracts.map(c=>({id:c.id,title:c.title,level:c.level,size:c.size,days:c.days,reward:c.reward,capStory:!!c.capStory,
      cat:c.cat,region:c.province,expires:c.expires,boss:!!c.boss,campaign:!!c.campaign,final:!!c.final,
      kings:!!c.kings, story:!!c.story, sponsor:!!c.sponsored, target:c.target, slots:g.dispatchSlots(c), trial:g.capTrialOn()?g.capTrialHit(c):[]})),recent:s.log.slice(0,12),reports:s.pendingReports.length};
 });
 p.on('pageerror',e=>append('errors',{day,type:'exception',message:e.message}));
 p.on('console',m=>{if(m.type()==='error')append('errors',{day,type:'console',message:m.text()})});
 p.on('response',r=>{if(r.status()>=400)append('errors',{day,type:'http',code:r.status(),url:new URL(r.url()).pathname})});
 await p.addInitScript(seed=>{
  window.q88={tasks:[],supported:PerformanceObserver.supportedEntryTypes.includes('longtask'),ids:new WeakMap(),serial:0};
  q88.id=o=>{if(!o)return null;if(!q88.ids.has(o))q88.ids.set(o,++q88.serial);return q88.ids.get(o);};
  if(q88.supported)new PerformanceObserver(list=>{for(const e of list.getEntries())q88.tasks.push({t:e.startTime,ms:e.duration,name:e.name,stage:document.querySelector('#modal:not(.hidden) .battle-stage')?'battle':document.querySelector('#modal:not(.hidden)')?'dialog':'guild',title:document.querySelector('#modal:not(.hidden) .battle-title,#modal:not(.hidden) .dialog-title,#modal:not(.hidden) .ending-title,#modal:not(.hidden) .report h3,#modal:not(.hidden) .modal-body h2,#modal:not(.hidden) .report-banner')?.textContent??null,day:(typeof Game!=='undefined'?Game.state?.day:null),rawTitle:(typeof Game!=='undefined'?(Game.state?.reportSlot?.item?.title||Game.state?.reportSlot?.item?.quest?.title||null):null)});}).observe({type:'longtask',buffered:true});
 },seed);
 const readLong=async phase=>{
  const data=await p.evaluate(()=>({t:performance.now(), ...q88}));
  for(const item of data.tasks.slice(longTaken))append('long-tasks',{sampleDay:day,phase,...item});
  longTaken=data.tasks.length; return data;
 };
 const url=base+'/'+(mode==='scout'?'?scout=1':'');
 await p.goto(url,{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>Game.state?.captains&&typeof UI!=='undefined',null,{timeout:30000});
 const modal=p.locator('#modal:not(.hidden)'),body=modal.locator('.modal-body');
 const click=async loc=>{
  const el=await loc.evaluate(e=>({label:(e.innerText||e.getAttribute('aria-label')||'').trim().slice(0,160),key:e.dataset.fkey||e.id,guard:e.classList.contains('guard'),arming:e.classList.contains('arming')}));
  if(width===390){await loc.tap({timeout:6500});taps++;}else{await loc.click({timeout:6500});mouse++;}
  const result=await p.evaluate(()=>({day:Game.state.day,wide:document.documentElement.scrollWidth-innerWidth,tip:document.querySelector('[role=tooltip]:not([hidden])')?.innerText||null}));
  append('inputs',{day,taps,mouse,...el,result});
  return result;
 };
 async function scrollReport(){
  const scrollBox=await body.evaluate(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,sz:e.scrollHeight,vh:e.clientHeight,top:e.scrollTop,text:e.innerText.slice(0,180)}});
  if(scrollBox.sz<=scrollBox.vh+20||width!==390)return;
  const x=Math.round(scrollBox.x+27), y=Math.min(750,Math.round(scrollBox.y+scrollBox.h-100));
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
  for(let k=1;k<=9;k++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-20*k}]});await p.waitForTimeout(15);}
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});swipes++;
  await p.waitForTimeout(180);
  const after=await body.evaluate(e=>({top:e.scrollTop,text:e.innerText.slice(0,180),focused:document.activeElement?.innerText?.slice(0,80)}));
  append('swipes',{day,before:scrollBox,after});
 }
 const covered=new Set(), againDone=new Set();

 const goTab=async name=>click(p.locator(`[data-tab=${name}]`));
 const shot=async name=>{try{await p.screenshot({path:`${out}/${name}.jpg`,type:'jpeg',quality:75,timeout:3500});}catch(e){append('shot-errors',{day,name,message:String(e).split('\n')[0]});}};
 const note=(action,x={})=>append('actions',{day,action,...x});
 let lastStageTry=-99;const focused=process.env.Q88_FOCUS==='1';
 const started=Date.now();
 const phase=process.env.Q88_PHASE||'coverage';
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
  let clicks=0, distinct=0, seen='';
  for(let n=0;n<200;n++){
   if(!await modal.isVisible())break;
   const snap=await p.evaluate(()=>{
    const m=document.querySelector('#modal:not(.hidden) .modal-body'),slot=Game.state.reportSlot,item=slot?.item;
    const q=m?.querySelector('.ending-title,.gather-title,.battle-title,.battle-head,.dialog-title,.report-banner,h2');
    const phase=m?.querySelector('.battle-stage')?'replay':m?.querySelector('.gather-title')?'gather':m?.querySelector('.ending-title')?'ending':m?.querySelector('.report')?'result':'dialog';
    const kind=item?.special||null, title=q?.textContent?.trim()||m?.innerText?.split('\n')[0]||'';
    return {id:q88.id(item||m?.firstElementChild), phase,kind,title,
      rawTitle:item?.title||item?.quest?.title||null, quest:item?.quest?.id??null,
      captain:item?.captain??null,createdDay:item?.day??null,part:slot?.part??null,line:slot?.line??null,
      special:!!(item?.quest?.final||item?.quest?.campaign||item?.quest?.boss||item?.final),
      t:performance.now(),day:Game.state.day,over:Game.state.over,busy:Game.capBusy(),queue:Game.capQueue(),
      text:m?.innerText||'',images:[...m?.querySelectorAll('img')||[]].map(x=>[x.getAttribute('src'),x.complete&&x.naturalWidth>0]),
      buttons:[...m?.querySelectorAll('button')||[]].filter(x=>x.getClientRects().length).map(x=>x.textContent.trim())};
   });
   day=snap.day;
   const uid=[snap.id,snap.phase,snap.part].join(':');
   const delta=!winsSeen.has(uid);
   if(delta){distinct++;winsSeen.add(uid);append('windows',{...snap,text:snap.phase==='replay'?snap.text.slice(0,320):snap.text});}
   if(snap.busy.length>1&&!shotKinds.has('double-'+day)){
    shotKinds.add('double-'+day);await ctx.storageState({path:`${out}/double-busy-d${day}.json`});mismatch('동시 영입 자리',snap);
   }
   if(snap.phase==='ending'||(snap.over&&['bankrupt','empty'].includes(snap.kind))){
    ending={...snap, text:await body.innerText()};endReason=ending.text;
    append('ending',{...ending,taps,mouse,swipes});await readLong('ending');await shot('ending');break;
   }
   if(snap.phase==='replay'){
    const skipAll=modal.getByRole('button',{name:'모두 건너뛰기',exact:true});
    const skip=modal.getByRole('button',{name:/^(?:결과 보기|이 전투 건너뛰기) ▶▶$/});
    // In a final sequence inspect the gather screen and raid too; individual duels still use native skip.
    const x=await skip.isVisible()?skip:skipAll;
    if(!await x.isVisible())throw Error('No replay result control '+snap.title);
    if(/각개 전투|토벌전/.test(snap.title)&&!covered.has('replay-'+snap.title)){
      covered.add('replay-'+snap.title);
      await shot('battle-'+snap.day+'-'+covered.size);
    }
    await click(x);total++;clicks++;continue;
   }
   const sight=(/갈림길/.test(snap.title)||/기한 멈춤|속삭임 끊기|토벌대 집결|재앙 대두|암흑/.test(snap.text.slice(0,280))||snap.special);
   if(snap.text!==seen){
    append('dialogs',snap);seen=snap.text;
    if(sight&&delta)await inspect('special:'+snap.title);
    if(snap.phase==='result'&&delta&&await body.locator('.kb-row.raid .kb-joined').count()){
     const geo=await p.evaluate(()=>{
      const m=document.querySelector('#modal .modal-body'), row=m.querySelector('.kb-row.raid'), group=row.querySelector('.kb-joined'), label=group.lastElementChild;
      function bounds(e){const r=e.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width,clientWidth:e.clientWidth,scrollWidth:e.scrollWidth};}
      const clip=m.getBoundingClientRect().left+m.clientLeft+m.clientWidth;
      return {viewport:innerWidth,modal:bounds(m),row:bounds(row),group:bounds(group),label:bounds(label),
       text:label.textContent,overflowX:getComputedStyle(m).overflowX,clip,spillsBy:label.getBoundingClientRect().right-Math.min(clip,innerWidth)};
     });
     append('layout-raid',{day,...geo});
     if(width===390&&!shotKinds.has('raid-geometry')){
      shotKinds.add('raid-geometry');
      await body.locator('.kb-row.raid').evaluate(e=>e.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'}));
      await shot('raid-layout');
     }
    }
    if(sight&&delta&&shotKinds.size<16&&!shotKinds.has(snap.title)){
     shotKinds.add(snap.title);await shot(`event-${day}-${distinct}`);
    }
   }
   if(snap.phase==='gather'&&!covered.has('gather')) {
    covered.add('gather');await shot('gather-'+snap.day);await scrollReport();
   }
   if(snap.phase==='result'){
    if(width===390&&!covered.has('long-report')&&await body.evaluate(e=>e.scrollHeight>e.clientHeight+100)){
     covered.add('long-report');await scrollReport();await shot('long-report-'+snap.day);
    }
    for(const [key,name] of [['single','다시 보기'],['all','전부 이어 보기']]){
     const again=body.getByRole('button',{name,exact:true}).first();
     if(!againDone.has(key)&&await again.isVisible()){
      againDone.add(key);await shot('result-'+key+'-'+snap.day);await click(again);
      append('coverage',{day,key,...await body.evaluate(e=>({replay:!!e.querySelector('.battle-stage'),heading:e.innerText.slice(0,200)}))});
      break;
     }
    }
    if(await body.locator('.battle-stage').count())continue;
   }
   const buttons=body.getByRole('button',{name:/맞이하기$/});
   if(/갈림길/.test(snap.title)&&await buttons.first().isVisible()){
     const choice=buttons.first(); const label=await choice.innerText();
     await shot(`fork-${day}`);await click(choice);
     const armed=body.getByRole('button',{name:/한 번 더 누르면 확정$/}).first();
     if(await armed.isVisible()){await shot(`fork-armed-${day}`);await p.waitForTimeout(425);await click(armed);}
     note('rival-choice',{label});clicks++;continue;
   }
   if(/속삭임|영웅 제안/.test(snap.title)){
    const reclaim=body.getByRole('button',{name:/되찾|영입/}).first();
    if(await reclaim.isVisible()&&await reclaim.isEnabled()){
     const label=await reclaim.innerText();await click(reclaim);note('whisper-choice',{label});clicks++;continue;
    }
   }
   const prim=body.locator('.modal-actions .btn.primary').last();
   if(await prim.isVisible()&&await prim.isEnabled()){
    await click(prim);clicks++;continue;
   }
   const controls=body.getByRole('button',{name:/^(확인|닫기|계속하기|나중에 정하기|다음 ▶|선택하기)$/}).last();
   if(await controls.isVisible()&&await controls.isEnabled()){await click(controls);clicks++;continue;}
   const choice=body.locator('.choice-box button.choice:enabled,.choice-box button:enabled').first();
   if(await choice.isVisible()){const label=await choice.innerText();await click(choice);note('story-choice',{label});clicks++;continue;}
   if(snap.over){ending=snap;endReason=snap.text;append('ending',snap);await readLong('terminal');await shot('ending');break;}
   await shot(`unexpected-dialog-${day}`);throw Error('Unrecognized modal: '+snap.text.slice(0,500));
  }
  biggest=Math.max(biggest,clicks);
  if(distinct||clicks)note('drain',{clicks,distinct});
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
  if(s.gold>900&&s.readyProm.length){
    await goTab('companies');
    for(const [id,name,adv] of s.readyProm.slice(0,4)){
      const l=p.locator(`[data-fkey="merc-${id}"]`);if(!await l.count())continue;
      await click(l);
      const promo=body.getByRole('button',{name:adv?'최상급 승급':'승급',exact:true});
      if(await promo.isVisible()&&await promo.isEnabled()){
        await click(promo);
        const buttons=body.locator('.class-tree button:enabled').filter({hasText:/[\d,]+ 승급/});
        const choices=await buttons.all();
        if(choices.length){
          const specialization=buttons.filter({hasText:/치유|사제/}).first();
          const btn=await specialization.count()?specialization:choices[0];
          const label=await btn.innerText();
          const cost=Number(label.match(/[\d,]+/)[0].replaceAll(',',''));
          if(s.gold>cost+Math.min(850,s.wage/2)){
            await click(btn);
            const armed=body.getByRole('button',{name:/한 번 더 누르기/}).first();
            if(await armed.isVisible()){await p.waitForTimeout(425);await click(armed);}
            const a=await stage();
            if(s.gold-a.gold!==cost)mismatch('승급 가격 불일치',{name,cost,actual:s.gold-a.gold});
            note('promote',{name,adv,cost,actual:s.gold-a.gold});s=a;
          }
        }
        const back=body.getByRole('button',{name:'뒤로',exact:true});if(await back.isVisible())await click(back);
      }
      const close=body.getByRole('button',{name:'닫기',exact:true});if(await close.isVisible())await click(close);
      if(await modal.isVisible())await drain();
    }
  }
  if(day>5&&day%3===0){
   const sequence=['barracks','dorm','training','infirmary','tavern','board','forge'];
   const k=sequence.find(k=>s.up[k]?.open&&(s.fac[k] < 5) && s.gold>s.up[k].cost+Math.max(230,s.wage*1.35));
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
  if(day>=12&&s.roster.length<Math.min(s.capMax,5)&&s.gold>s.coCost+Math.max(s.wage,330)&&s.roster.every(c=>c.n>=3)){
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
  for(let i=0;i<7;i++){
   const free=s.roster.filter(c=>!c.busy&&c.ready>=1).sort((a,b)=>b.avg*Math.sqrt(b.ready)-a.avg*Math.sqrt(a.ready));
   if(!free.length)break;
   const owned=s.roster.filter(c=>c.n>0);
   const kings=s.plans.find(x=>x.kings);
   const need=Math.min(4,owned.length);
   const soon=s.missions.length>0&&Math.max(...s.missions.map(m=>m.end))-day<=3;
   // Let a returning company join a final attempt, but never freeze all other income
   // because an unready final contract is present. This is a choice policy, not a game edit.
   const canStage=kings&&free.length<need&&s.rank==='S'&&s.gold>s.wage*3&&soon&&day-lastStageTry>=7;
   if(canStage){lastStageTry=day;note('stage-final-once',{free:free.length,need});break;}
   if(focused&&kings&&free.length<need&&day-startDay<8){note('focus-stage',{free:free.length,need});break;}
   const candidates=s.plans.filter(c=>!focused||c.kings).map(c=>({...c,value:(c.final?300:c.campaign?(c.target===s.calamity?190:92):c.boss?150:c.capStory?154:c.trial.length?135:c.story?110:c.sponsor?105:0)+
     Math.min(100,c.reward/50)+Math.min(c.level*2,30)-c.days*2+(c.cat==='monster'?5:0)})).sort((a,b)=>b.value-a.value||a.id-b.id);
   let sent=false;
   for(const c of candidates.slice(0,16)){
    if(c.kings&&free.length<Math.min(4,owned.length)&&s.calLand<40)continue;
    if(c.story&&!await p.evaluate(id=>{const q=Game.state.contracts.find(x=>x.id===id);return Game.ownCompanies().some(co=>!co.missionId&&Game.availableMembers(co).some(m=>m.hero===q.story.hero));},c.id))continue;
    const combos=await p.evaluate(({id,free})=>{
      const q=Game.state.contracts.find(x=>x.id===id),g=Game;
      function unit(co){return {companyId:co.id,memberIds:g.availableMembers(g.company(co.id)).map(m=>m.id)}}
      const eligible=free.filter(co=>!q.story||g.availableMembers(g.company(co.id)).some(m=>m.hero===q.story.hero));
      if(q.campaign) {
        const u=eligible.slice(0,g.dispatchSlots(q)).map(unit);
        return {ids:u.map(x=>x.companyId), estimate:u.length?g.forecast(g.muster(q,u)):null};
      }
      return eligible.map(co=>{const u=unit(co);return {ids:[co.id],estimate:g.forecast(g.muster(q,[u]))};}).sort((a,b)=>b.estimate.R-a.estimate.R)[0]||{ids:[]};
    },{id:c.id,free});
    if(!combos.ids.length||!combos.estimate)continue;
    const band=combos.estimate.band;
    if(!focused&&band<(c.final?(s.calLand>=39||s.rank==='S'?1:2):c.campaign||c.boss?2:1))continue;
    const bt=p.locator(`[data-fkey="dispatch-${c.id}"]`);
    if(!await bt.count()||!await bt.isEnabled())continue;
    const card=bt.locator('xpath=ancestor::*[contains(concat(" ",normalize-space(@class)," ")," card ")][1]');
    const cardTxt=await card.innerText();
    await click(bt);
    for(const co of combos.ids){
      const row=modal.locator(`[data-fkey="co-${co}"]`);
      if(!await row.count()||(await row.getAttribute('aria-disabled'))==='true')continue;
      if((await row.getAttribute('aria-checked'))!=='true'){
       const r=await click(row);
       if(await row.getAttribute('aria-checked')!=='true'&&r.tip){
        note('pick-tip-intercept',{id:co,title:c.title,tip:r.tip});
        await shot('pick-tip-'+day);
        const tip=p.locator('#tap-tip');
        await click(tip); // UI closes the intentional/accidental tooltip.
        await click(row.locator('.pick-name span').first());
       }
       if(await row.getAttribute('aria-checked')!=='true')throw Error('Pick failed: '+c.title+' / '+co);
     }
    }
    const go=modal.getByRole('button',{name:'출격!',exact:true});
    if(!await go.isEnabled()){await click(modal.getByRole('button',{name:'취소',exact:true}));continue;}
    const bodytext=await body.innerText();
    const days=Number((bodytext.match(/소요\s*(\d+)일/)||[])[1]);
    if(c.final||c.campaign||c.boss){
      append('special-plans',{day,c,forecast:bodytext,cos:combos.ids});
      if((c.final||c.campaign)&&!shotKinds.has('plan-'+c.title)){shotKinds.add('plan-'+c.title);await shot(`plan-${c.final?'final-'+day:c.boss?'boss':'campaign'}`);}
    }
    if(c.final&&await body.locator('.pick[aria-checked="true"]').count()){
    const selected=await body.locator('.pick[aria-checked="true"]').count();
    note('final-prepare',{selected,groups:await body.locator('.pick[aria-checked="true"]').allInnerTexts(),match:/대진표/.test(bodytext)});
   }
   await click(go); if(await modal.isVisible())await drain(); const after=await stage();
    const mi=after.missions.find(q=>q.id===c.id);
    if(!mi){mismatch('파견 버튼을 눌렀으나 진행 목록 없음',{id:c.id,title:c.title,text:bodytext.slice(-250)});continue;}
    if(days&&mi.end-after.day!==days)mismatch('파견 창과 진행 목록의 소요 일수 불일치',{id:c.id,title:c.title,days,actual:mi.end-after.day});
    note('dispatch',{id:c.id,title:c.title,cos:mi.units,level:c.level,band,R:combos.estimate.R,final:c.final,campaign:c.campaign,boss:c.boss,length:mi.end-after.day,card:cardTxt.slice(0,400)});
    s=after;sent=true;break;
   }
   if(!sent)break;
  }
  return {s};
 }
 function comparable(x){
  return {day:x.day,gold:x.gold,rep:x.rep,battle:x.battle,rule:x.rule,scout:x.scout,fac:x.fac,caps:x.caps,busy:x.busy,queue:x.queue,next:x.next,roster:x.roster,missions:x.missions,calamity:x.calamity,calLand:x.calLand,over:x.over,ending:x.ending};
 }
 async function checkpoint(s){
  const d=s.day, offsets=process.env.Q88_SUPPLEMENT==='1';
  if(s.busy.length>1){await ctx.storageState({path:`${out}/double-busy-d${d}.json`});mismatch('동시 영입 자리 (날 시작)',{busy:s.busy});}
  const grouped=s.queue.join(',');
  const capCheck=(s.queue.length&& !shotKinds.has('queue-'+grouped) && shotKinds.size<24);
  if(capCheck || [120,145,200,260,320,365].includes(d)){
   await goTab('recruit');
   const fold=p.locator('[data-fkey=cap-fold]');
   if(await fold.count()&&!await fold.evaluate(e=>e.parentElement.open))await fold.press('Enter');
   await inspect('tab-recruit');
   if(capCheck){
    const first=p.locator(`[data-cap="${s.queue[0]}"]`).first();
    if(await first.count()){await first.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));await shot(`queue-${d}`);shotKinds.add('queue-'+grouped);}
   }
   if([120,145,200,260,320,365].includes(d)){
    for(const tab of ['contracts','factions','facilities','log']){await goTab(tab);await inspect('tab-'+tab);}
    if(d===365){await goTab('companies');await shot('limit-d365');}
   }
  }
  if(!offsets&&[121,130,140,190,260,320].includes(d)){
   const before=comparable(s);
   await readLong('pre-reload');longTaken=0;winsSeen.clear();
   await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>Game.state?.captains,null,{timeout:30000});
   const after=comparable(await stage());const ok=JSON.stringify(before)===JSON.stringify(after);
   note('save-reload',{ok,before,after});if(!ok)mismatch('저장 새로고침 뒤 상태 차이',{before,after});
   await drain();
  }
 }
 await drain();
 let s=await stage();day=s.day;startDay=day;
 assert.equal(s.scout,mode==='scout');assert.equal(s.battle,true);
 if(!process.env.Q88_SUPPLEMENT && process.env.Q88_RESUME!=='1')assert.equal(s.day,120,'Q74 D120 save required');
 try{
  while(s.day<=target){
   day=s.day;append('days',s);await readLong('day-settled');
   if(day%5===0||day===startDay){console.log(tag,day,s.gold,s.rank,s.wins,s.loss,s.calamity||'-',s.calLand);await ctx.storageState({path:saveFile+'.tmp'});fs.renameSync(saveFile+'.tmp',saveFile);}
   if(s.over||endReason||day>=target){if(day===target&&!ending)await checkpoint(s);break;}
   await checkpoint(s);s=await manage(s);({s}=await dispatch(s));
   const from=day;
   if(!(await p.locator('#next-day').isEnabled())){await shot(`next-disabled-${day}`);throw Error('Next day disabled without ending');}
   await p.waitForTimeout(325);await click(p.locator('#next-day'));await drain();
   const a=await stage();
   if(a.day!==from+1&&!a.over){mismatch('다음 날 누른 뒤 진행 변화 없음',{from,to:a.day});throw Error('Day did not advance');}
   s=a;
  }
  // Preserve authentic ending state before touching either button. This is only the disposable test profile.
  if(ending){
   await ctx.storageState({path:`${out}/ending-storage.json`});
   const expected=ending.text;
   await readLong('pre-ending-reload');longTaken=0;winsSeen.clear();
   await p.reload({waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>Game.state?.captains,null,{timeout:30000});
   await body.locator('.ending-title,.report-banner').first().waitFor({state:'visible',timeout:15000});
   note('ending-reload',{ok:(await body.innerText())===expected,buttons:await body.getByRole('button').allTextContents()});
   const cont=body.getByRole('button',{name:'계속하기',exact:true});
   if(await cont.isVisible()){
     await click(cont);note('ending-continue',{modal:await modal.isVisible(),over:(await stage()).over});
   }
   const start=body.getByRole('button',{name:'새 게임',exact:true});
   if(await start.isVisible()){
    await click(start);await modal.getByRole('button',{name:/바렌과 시작한다/}).waitFor({state:'visible',timeout:18000});
    note('ending-new',{ok:(await stage()).day===1,buttons:(await body.getByRole('button').allTextContents()).length});
   }
  }
 }finally{
  await readLong('final').catch(()=>{});
  if(!ending){await ctx.storageState({path:saveFile+'.tmp'});fs.renameSync(saveFile+'.tmp',saveFile);}
  fs.writeFileSync(`${out}/summary.json`,JSON.stringify({mode,width,taps,mouse,swipes,startDay,reached:s.day,over:s.over,endReason,biggest,total,elapsed:Date.now()-started,phase,stage:s},null,2));
  await b.close();
 }
})().catch(e=>{append('runner-errors',{error:String(e),stack:e.stack}); console.error(e);process.exitCode=1;});
