'use strict';
// Read visible UI text, then execute only named browser controls. No Game state, save
// access/mutation, game code or balancing forecast. Replay by feeding a JSONL trail to stdin.
const fs=require('node:fs'),rl=require('node:readline'),{chromium}=require('playwright');
const [base,mode,width0,out]=process.argv.slice(2),width=+width0;
const seed=Number(process.env.Q79_SEED||74001);
fs.mkdirSync(out,{recursive:true});
const log=(n,x)=>fs.appendFileSync(out+'/'+n+'.jsonl',JSON.stringify(x)+'\n');
const status=x=>process.stdout.write(JSON.stringify(x)+'\n');
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 const ctx=await b.newContext({viewport:{width,height:width===390?844:900},isMobile:width===390,hasTouch:width===390});
 const p=await ctx.newPage();p.setDefaultTimeout(3500);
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
 const click=async l=>{if(width===390)await l.tap();else await l.click();await new Promise(r=>setTimeout(r,90));};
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
 if(process.env.Q79_REPLAY){
  await inspect('start');
  for(const row of fs.readFileSync(process.env.Q79_REPLAY,'utf8').split('\n').filter(Boolean))await action(JSON.parse(row));
  await require('./q79_policy.cjs')({p,vis,choose,inspect,shot,log,mode});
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
