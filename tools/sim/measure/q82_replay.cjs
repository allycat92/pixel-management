'use strict';
// Read visible UI text, then execute only named browser controls. No Game state, save
// access/mutation, game code or balancing forecast. Replay by feeding a JSONL trail to stdin.
const fs=require('node:fs'),rl=require('node:readline'),{chromium}=require('playwright');
const [base,mode,width0,out]=process.argv.slice(2),width=+width0;
const seed=Number(process.env.Q82_SEED||74001);
fs.mkdirSync(out,{recursive:true});
const log=(n,x)=>fs.appendFileSync(out+'/'+n+'.jsonl',JSON.stringify(x)+'\n');
const status=x=>process.stdout.write(JSON.stringify(x)+'\n');
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 const ctx=await b.newContext({viewport:{width,height:width===390?844:900},isMobile:width===390,hasTouch:width===390});
 const p=await ctx.newPage();p.setDefaultTimeout(9000);
 p.on('pageerror',e=>log('errors',{error:e.message}));p.on('response',r=>{if(r.status()>=400)log('errors',{http:r.status(),url:new URL(r.url()).pathname});});
 await p.addInitScript(seed=>{let a=seed;Math.random=()=>{a|=0;a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};},seed);
 await p.goto(base+(mode==='scout'?'/?scout=1':'/'),{waitUntil:'domcontentloaded'});
 await p.locator('body').waitFor();await new Promise(r=>setTimeout(r,300));
 const dialog=p.locator('#modal:not(.hidden)');
 const vis=async()=>p.evaluate(()=>{
  const d=document.querySelector('#modal:not(.hidden)'),e=d?.querySelector('.modal-body')||document.querySelector('#main')||document.querySelector('main')||document.body;
  const visible=x=>{let r=x.getBoundingClientRect(),s=getComputedStyle(x);return r.width>0&&r.height>0&&s.display!=='none'&&s.visibility!=='hidden';};
  const norm=s=>(s||'').trim().replace(/\s+/g,' ');
  const hits=[...e.querySelectorAll('button,[role="button"],[role="checkbox"],summary,select')].filter(visible).map(x=>{
   const label=norm(x.innerText||x.getAttribute('aria-label')||x.value),card=x.closest('.card,.row,.item,.prospect,.staff-card,.reserve-item');
   return {label,disabled:!!x.disabled||x.getAttribute('aria-disabled')==='true',checked:x.getAttribute('aria-checked'),tag:x.tagName,card:card?norm(card.innerText).slice(0,310):null};
  });
  const hud=document.querySelector('header')?.innerText||document.querySelector('#topbar')?.innerText||'';
  const raw=document.body.innerText;
  return {dialog:!!d,text:e.innerText,hud,day:Number(raw.match(/(\d+)일째\s*\(/)?.[1]||raw.match(/(\d+)일차/)?.[1]||1),tabs:[...document.querySelectorAll('[data-tab]')].filter(visible).map(x=>[x.getAttribute('data-tab'),x.innerText]),hits};
 });
 const shot=async f=>{await p.screenshot({type:'jpeg',quality:74,path:out+'/'+f+'.jpg',timeout:5000});};
 const inspect=async(label)=>{const s=await vis();log('screens',{label,...s});return s};
 const click=async l=>{if(width===390)await l.tap();else await l.click();await new Promise(r=>setTimeout(r,45));};
 const choose=async (a,record=true)=>{
  const re=a.re!==undefined?new RegExp(a.re):null;
  const scope=a.root==='all'?p:await dialog.isVisible()?dialog:p;
  let l;
  if(a.selector){
   l=scope.locator(a.selector);
   if(a.with)l=l.filter({hasText:a.with});
  }else if(a.text!==undefined){l=scope.getByText(re||a.text,{exact:!re});}
  else{
   let area=scope;
   if(a.with){area=scope.locator(a.container||'.card,.row,.item,.prospect,.reserve-item').filter({hasText:a.with});if(a.narrow)area=area.filter({hasText:a.narrow});}
   l=area.getByRole(a.role||'button',{name:re||a.name,exact:!re});
  }
  l=l.filter({visible:true});const count=await l.count();if(!count)throw Error('No visible control: '+JSON.stringify(a));
  if(a.index===undefined&&count>1)throw Error('Ambiguous control x'+count+': '+JSON.stringify(a));
  l=l.nth(a.index??0);
  const before=await vis();const evidence=(await l.innerText().catch(()=>''))||await l.getAttribute('aria-label');
  if(a.before)await shot(a.before);
  await click(l);
  if(a.after)await shot(a.after);
  const after=await vis();
  const over=await p.evaluate(()=>Math.max(document.body.scrollWidth,document.documentElement.scrollWidth)-innerWidth);if(over>1)log('overflow',{day:before.day,evidence,over});
  if(record)log('trail',{day:before.day,click:a,control:(evidence||'').trim().replace(/\s+/g,' '),before:before.text,after:after.text});
  return after;
 };
 async function action(a){
  if(a.op==='shot'){await shot(a.file);return inspect(a.file);}
  if(a.op==='click')return choose(a);
  if(a.op==='look')return inspect(a.label||'look');
  if(a.op==='scroll'){
   const loc=await dialog.isVisible()?dialog.locator('.modal-body'):p.locator('body');
   await loc.evaluate((e,pos)=>{if(e===document.body)window.scrollTo(0,pos==='end'?e.scrollHeight:pos);else e.scrollTop=pos==='end'?e.scrollHeight:pos;},a.pos||0);
   if(a.file)await shot(a.file);return inspect(a.file||'scroll');
  }
  if(a.op==='close'){await b.close();return null;}
  throw Error('Unknown action');
 }
 if(process.env.Q82_REPLAY){
  const starter=p.locator('.starter-help summary');
  if(await starter.count()){
   await click(starter);log('help',await p.locator('.starter-help').innerText());await shot('starter-help');
   await click(starter);
  }
  const entries=fs.readFileSync(process.env.Q82_REPLAY,'utf8').trim().split('\n').map(x=>JSON.parse(x));
  const snap=()=>p.evaluate(()=>{const s=Game.state,d=document.querySelector('#deadline-chip'), m=document.querySelector('#modal:not(.hidden) .modal-body');return {day:s.day,gold:s.gold,money:document.querySelector('#gold-chip')?.textContent,deadline:d&&!d.hidden?d.innerText:null,deadlineCap:d&&!d.hidden?d.dataset.cap:null,deadlineTitle:d&&!d.hidden?d.title:null,wide:document.documentElement.scrollWidth-innerWidth,dialog:m?.innerText.split('\n')[0]||null};});
  let lastDay=0,fatigue=false;
  for(const row of entries){
   const a={...row.click};delete a.after;delete a.before;
   const s=await vis(); const label=row.control;
   const ss=await snap();if(ss.day!==row.day)throw Error('day differs '+JSON.stringify([ss,row.day,label]));
   if(ss.day!==lastDay){lastDay=ss.day;log('startday',ss); if (ss.day>=24) log('deadlines',await p.evaluate(()=>{const st=Game.state;return {day:st.day,states:Object.entries(st.captains).filter(([k])=> (CAPTAIN_CHALLENGES[k]?.conds||[]).some(x=>x.t==='window')).map(([k,c])=>{const cd=CAPTAIN_CHALLENGES[k].conds.find(x=>x.t==='window'), ch=Game.challengeOf(k);return {k,status:c.status,wait:c.wait,left:c.open==null?null:c.open+Game.capWindowD(cd)-st.day,ok:ch.ok,failed:ch.dead};}),notices:st.log.filter(x=>JSON.stringify(x).includes('기한이 3일 남았습니다'))};}));}
   if(row.day===24&&mode==='basic'&&label==='취소'&&s.text.includes('자동 선택 0명')&&!fatigue){
    fatigue=true;const l=dialog.getByRole('button',{name:'출격!',exact:true}),mem=dialog.locator('.member-pick button[aria-checked=false]').first();
    log('fatigue',{day:row.day,phase:'auto',enabled:await l.isEnabled(),display:s.text});await shot('fatigue-auto-d24');
    await click(mem);log('fatigue',{day:row.day,phase:'manual',enabled:await l.isEnabled(),display:await dialog.innerText()});
   }
   if(label==='다음 날 ▶'&&ss.day===28&&mode==='basic'&&ss.deadline){
    await shot('deadline-d28');
    if(!ss.dialog){await click(p.locator('#deadline-chip'));log('deadlineJump',await vis());await shot('deadline-recruit-d28');}
   }
   if(label==='다음 날 ▶')log('days',ss);
   if(/^(?:결과 보기|이 전투 건너뛰기) ▶▶$/.test(label)){
    log('battles',await p.evaluate(()=>{const s=Game.state,i=s.reportSlot?.item;return {day:s.day,gold:s.gold,id:i?.quest?.id,title:i?.quest?.title,hash:i?.battle?.hash??null,win:i?.battle?.win??i?.win??null};}));
   }
   if(label==='출격!'){
    log('dispatches',{day:row.day,name:s.text.split('\n')[0],notes:await p.locator('.trial-note').allTextContents(),facts:s.text.split('\n').filter(x=>/출격 가능|탈진|빠진|복귀/.test(x))});
    if(await p.locator('.trial-note').count()&&row.day===23)await shot('dispatch-trial-d23');
   }
   if(process.env.Q82_PAY&&ss.day===2&&label==='출격 준비'){
    const m=p.locator('#modal:not(.hidden) .modal-body'),tab=(n)=>click(p.locator('[data-tab='+n+']'));
    const payState=()=>p.evaluate(()=>({day:Game.state.day,gold:Game.state.gold,companies:Game.extCompanies().map(x=>x.name),due:Game.paydayTotal(),hud:document.querySelector('#topbar')?.innerText||document.querySelector('header')?.innerText,log:Game.state.log.slice(0,35)}));
    const rec=async(type,details={})=>log('pay',{type,...details,...await payState()});
    await tab('recruit');
    const b1=p.getByRole('button',{name:/235 4주 계약/}), b2=p.getByRole('button',{name:/206 4주 계약/}), box=p.locator('.ext-pay').filter({has:b2});
    await rec('D2-before',{offer1:await b1.locator('..').innerText()});
    await click(b1);
    await rec('D2-first-tap-1',{warn:await p.locator('.ext-pay-warn').allInnerTexts()});
    await shot('d02-first-contract-warning');
    await p.waitForTimeout(450);
    await click(p.getByRole('button',{name:/235 내고 계약/}));
    await rec('D2-first',{offer2:await b2.locator('..').innerText()});
    await click(b2);
    await rec('D2-second-tap-1',{warn:await p.locator('.ext-pay-warn').allInnerTexts()});
    await shot('d02-contract-warning');
    await click(p.locator('.ext-pay-warn').getByRole('button',{name:'취소'}));
    await rec('D2-cancelled');
    await click(b2);await p.getByRole('button',{name:/206 내고 계약/}).evaluate(e=>e.click());await rec('D2-fast-again');await p.waitForTimeout(450);
    await click(p.getByRole('button',{name:/206 내고 계약/}));await rec('D2-second-confirmed');
    for(let j=2;j<=7;j++){
     if(j===7){await rec('D7-before');await shot('d07-pay-hud');}
     await click(p.locator('#next-day'));
     for(let k=0;k<20&&await m.isVisible();k++){
      const str=await m.innerText();log('pay모달',{day:j+1,k,text:str});
      if(j===7&&k<3)await shot('d08-modal-'+k);
      const ok=m.getByRole('button',{name:/^(확인|닫기|계속|나중에 정하기|다음 ▶)$/}).last();
      if(await ok.count())await click(ok);
      else{const b=m.locator('.modal-actions .btn.primary:enabled').last();if(!await b.count())throw Error(str);await click(b);}
     }
    }
    await rec('D8-after');await tab('log');await shot('d08-pay-log');await b.close();return;
   }
   if(label==='출격 준비'&&a.with===undefined&&row.after){
    const name=row.after.split('\n')[0];
    if(name&&await p.locator('.quest-card').filter({has:p.getByText(name,{exact:true})}).count()===1){
     a.container='.quest-card';a.with=name; delete a.index;
    }
   }
   if(s.dialog&&row.day>=24&&label!=='출격!')log('lateDialogs',{day:row.day,action:label,head:s.text.split('\n')[0]});
   if(label==='확인'&&s.dialog&&/정산/.test(s.text.split('\n')[0]))log('paynotice',{day:row.day,text:s.text});
   const res=await action(a);
   if(label==='출격 준비'&&res.dialog&&row.after&&res.text.split('\n')[0]!==row.after.split('\n')[0])throw Error('dispatch differs '+JSON.stringify([row.day, res.text.split('\n')[0], row.after.split('\n')[0]]));
  }
  log('days',await snap());await shot('d30-end');
  if(process.env.Q82_EXTEND&&mode==='scout'){
   await click(p.locator('#next-day'));
   for(let i=0;i<20&&await dialog.isVisible();i++){
    const body=dialog.locator('.modal-body'); const skip=body.getByRole('button',{name:/^(?:결과 보기|이 전투 건너뛰기) ▶▶$/});
    if(await skip.count()){log('extraBattle',await p.evaluate(()=>{const i=Game.state.reportSlot?.item;return {q:i?.quest?.title,day:Game.state.day,id:i?.quest?.id,hash:i?.battle?.hash};}));await click(skip);continue;}
    log('extraDialog',await body.innerText());
    const ok=body.getByRole('button',{name:/^(확인|닫기|계속|다음 ▶|나중에 정하기)$/}).last();
    if(await ok.count())await click(ok);
    else{const b=body.locator('.modal-actions .btn.primary:enabled').last();if(!await b.count())break;await click(b);}
   }
   log('extraState',await p.evaluate(()=>({day:Game.state.day,cap:Game.state.captains.shadowlord,log:Game.state.log.slice(0,20)})));
  }
  await b.close();return;
 }
 const stdin=rl.createInterface({input:process.stdin,crlfDelay:Infinity});
 status({ready:true,mode,width,seed,...await inspect('start')});
 for await(const l of stdin){
  if(!l.trim())continue;
  try{
   const cmds=JSON.parse(l);let s;
   for(const a of Array.isArray(cmds)?cmds:[cmds])s=await action(a);
   if(s===null)break;
   status({ok:true,...s,hits:s.hits.slice(0,50),text:s.text.slice(0,4800)});
  }catch(e){status({ok:false,error:String(e).split('\n')[0],...await inspect('failure')});}
 }
 await b.close();
})().catch(e=>{console.error(e);process.exitCode=1;});
