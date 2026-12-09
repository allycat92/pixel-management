'use strict';
// Isolated Q77 D20 fixture; trusted taps/clicks, game state only read for assertions.
const fs=require('node:fs'),{chromium}=require('playwright');
const [base,infile,out]=process.argv.slice(2),raw=JSON.parse(fs.readFileSync(infile,'utf8'));
const snap=()=>({tip:document.querySelector('.tap-tip')?.innerText??null,modal:document.querySelector('#modal:not(.hidden) .modal-body')?.innerText?.slice(0,100)??null,day:Game.state.day,expanded:[...document.querySelectorAll('.prospect-head[aria-expanded=true]')].length,scroll:document.documentElement.scrollWidth});
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
try{for(const w of [390,1280]){
 const m=w===390,ctx=await b.newContext({viewport:{width:w,height:m?844:900},hasTouch:m,isMobile:m,storageState:{...raw,origins:raw.origins.map(x=>({...x,origin:new URL(base).origin}))}});
 const p=await ctx.newPage(),modal=p.locator('#modal:not(.hidden) .modal-body'),err=[];
 p.on('pageerror',e=>err.push(String(e)));p.setDefaultTimeout(6000);
 const target=async(l)=>{const a=l.first();return m?a.tap():a.click()};
 const shot=n=>p.screenshot({path:out+'/'+w+'-'+n+'.jpg',type:'jpeg',quality:71});
 const log=async(n,l)=>{await target(l);const v=await p.evaluate(snap);console.log(JSON.stringify({w,n,...v}));return v;};
 const tab=n=>target(p.locator('[data-tab='+n+']'));
 const dismiss=async()=>{if(await modal.isVisible())await target(modal.getByRole('button',{name:/^(확인|닫기|취소)$/}).last());};
 await p.goto(base+'?scout=1',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>Game.state?.captains&&document.querySelector('#panel').children.length);
 await dismiss();await tab('companies');
 const meter=p.locator('[data-fkey^=merc-] .cond[title^=피로]').first();
 if(!m){await meter.hover();console.log(JSON.stringify({w,n:'mouse-hover',title:await meter.getAttribute('title'),pointed:await meter.evaluate(e=>e.matches(':hover')),tip:(await p.evaluate(snap)).tip}));}
 const hit=await log('member-fatigue-chip',meter);if(hit.tip&&m)await shot('fatigue-tip');await dismiss();
 await log('member-name',p.locator('[data-fkey^=merc-]').filter({has: p.locator('.cond[title^=피로]')}).first().locator('.mname').first());await dismiss();
 await tab('recruit');
 const head=p.locator('.prospect:not(.staff-card) .prospect-head').first();
 const tip=await log('applicant-trait',head.locator('.trait[title]:not(.trait-hidden)'));
 if(tip.tip&&m)await shot('applicant-tip');
 if(tip.expanded)await target(head);
 await log('applicant-header',head.locator('b').first());
 console.log(JSON.stringify({w,n:'errors',err}));await ctx.close();
}}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1;});
