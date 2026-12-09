'use strict';
// No pointer, locator focus, or page-side UI mutation: all interaction via page.keyboard.
const fs=require('node:fs'),{chromium}=require('playwright');
const [url,out,mode='main',file]=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
const write=(n,x)=>fs.appendFileSync(out+'/'+n+'.jsonl',JSON.stringify(x)+'\n');
function storage(file){
 if(!file)return;
 let s=JSON.parse(fs.readFileSync(file,'utf8'));const origin=new URL(url).origin;
 if(s.origins)return {...s,origins:s.origins.map(x=>({...x,origin}))};
 return {cookies:[],origins:[{origin,localStorage:[{name:'pixel-guild-save-v4',value:JSON.stringify(s.save||s)}]}]};
}
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 const ctx=await b.newContext({viewport:{width:1280,height:900},storageState:storage(file)});
 const p=await ctx.newPage();p.setDefaultTimeout(2500);
 p.on('pageerror',e=>write('errors',{error:e.message}));
 const modal=p.locator('#modal:not(.hidden)'),body=modal.locator('.modal-body');
 const bt=(n,sc=p)=>sc.getByRole('button',{name:n,exact:typeof n==='string'}).filter({visible:true}).first();
 const tab=n=>p.locator('[data-tab="'+n+'"]');
 const wait=ms=>p.waitForTimeout(ms);
 const shot=n=>p.screenshot({path:out+'/'+n+'.jpg',type:'jpeg',quality:70});
 const curr=()=>p.evaluate(()=>{
  const s=Game.state,e=document.activeElement,m=document.querySelector('#modal:not(.hidden)'),r=e?.getBoundingClientRect(),st=e&&getComputedStyle(e);
  const label=e?(e.getAttribute('aria-label')||e.innerText||e.id||'').trim().replace(/\s+/g,' ').slice(0,100):'';
  const mtext=(m?.querySelector('.modal-body')?.innerText||'').trim().split('\n').slice(0,4).join(' ');
  const hud=document.querySelector('.topbar')?.getBoundingClientRect();
  const at=r&&r.width&&r.height?document.elementFromPoint(Math.max(1,Math.min(innerWidth-1,r.x+r.width/2)),Math.max(1,Math.min(innerHeight-1,r.y+r.height/2))):null;
  return {day:s.day,gold:s.gold,rep:s.rep,seed:s.seed??s.rngSeed??null,starter:s.starter??null,mercs:s.mercs.length,missions:s.missions.map(v=>[v.contract.id,v.returnDay]),pursuing:Object.entries(s.captains).filter(([k,v])=>v.status==='pursuing').map(([k,v])=>[k,v.ch,v.tp]),modal:mtext||null,sticky:m?.dataset.sticky||null,picked:[...document.querySelectorAll('#modal:not(.hidden) .pick[aria-checked=true]')].map(x=>x.dataset.fkey),report:s.reportSlot?.item?.title??s.reportSlot?.item?.quest?.title??null,tab:document.querySelector('.tab.active')?.dataset.tab,tip:document.querySelector('[role=tooltip]:not([hidden])')?.textContent?.trim()||null,
   focus:{tag:e?.tagName,id:e?.id,key:e?.dataset.fkey||null,label,tabindex:e?.tabIndex,inside:!!m?.contains(e),fv:!!e?.matches(':focus-visible'),outline:st?.outlineStyle+' '+st?.outlineWidth,aria:e?.getAttribute('aria-describedby'),title:e?.title,rect:r?[r.x,r.y,r.width,r.height]:null,hit:at?.tagName||null,occluded:!!(at&&e&&!e.contains(at)),header:!!(r&&hud&&hud.bottom>r.top&&hud.top<r.bottom)}};
 });
 const status=async(kind,meta={})=>write(kind,{...meta,...await curr()});
 const focused=l=>l.evaluate(e=>document.activeElement===e);
 async function gotoKey(l,label){
  if(!await l.count())return {ok:false,reason:'no-ui-element'};
  if(!await l.isEnabled())return {ok:false,reason:'disabled'};
  const t=await l.evaluate(e=>{
   const m=document.querySelector('#modal:not(.hidden) .modal-body');
   const opts=[...(m||document).querySelectorAll('button, [href], input, select, textarea, summary, [tabindex]')].filter(x=>x.tabIndex>=0&&!x.disabled&&x.offsetWidth&&x.offsetHeight&&!x.closest('[inert]'));
   const i=opts.indexOf(document.activeElement),j=opts.indexOf(e);
   const len=opts.length,forward=(j-i+len)%len,back=(i-j+len)%len;
   return {i,j,len,dir:i>=0&&j>=0&&back<forward?'Shift+Tab':'Tab',tabIndex:e.tabIndex,role:e.getAttribute('role'),tag:e.tagName,title:e.title};
  });
  const seen=new Set(),trace=[];
  for(let k=0;k<=Math.min(500,t.len+7);k++){
   if(await focused(l)){
    const s=await curr();write('navigation',{label,key:t.dir,tabs:k,count:t.len,...s});
    if(s.focus.rect&&s.focus.tag!=='BODY'&&(s.focus.occluded||!s.focus.fv||s.focus.outline==='none 0px'))write('visibility',{label,...s});
    return {ok:true,k,state:s};
   }
   const f=await p.evaluate(()=>{
    const e=document.activeElement;
    if(!e)return null;
    const r=e.getBoundingClientRect();return [e.id,e.dataset.fkey||'',e.getAttribute('aria-label')||e.innerText?.slice(0,45),e.tagName,Math.round(r.left),Math.round(r.top)].join('|');
   });
   if(seen.has(f)&&k>2)break;
   seen.add(f);if(trace.length<28)trace.push(f);
   await p.keyboard.press(t.dir);
  }
  await status('unreachable',{label,t,trace});return {ok:false,reason:'not-reachable-by-tab',t};
 }
 async function keyOn(l,label,key='Enter',optional=false,ms=45){
  const x=await gotoKey(l,label);if(!x.ok){if(optional)return false;throw Error('cannot focus '+label+': '+x.reason);}
  const before=x.state;await p.keyboard.press(key);if(ms)await wait(ms);
  const after=await curr();write('keys',{label,key,before,after});
  if(after.modal&&!before.modal&&!after.focus.inside)write('focus-leak',{label,before,after});
  return true;
 }
 async function escape(tag){
  const before=await curr();await p.keyboard.press('Escape');await wait(65);const after=await curr();
  write('escape',{label:tag,before,after});
  return after;
 }
 async function drain(testEscape=false,max=35,stopAtFork=false){
  for(let i=0;i<max&&await modal.isVisible();i++){
   const s=await curr();
   if(stopAtFork&&s.modal?.startsWith('영입 시험 갈림길'))return;
   if(testEscape&&i===0){
    await status('report-state',{label:'before Escape'});
    const q=await escape('first-return-or-notice');
    if(!q.modal)continue;
   }
   const result=bt(/^결과 보기\s*▶+$/,body);
   const chosen=await result.count()?result:bt(/^(확인|닫기|계속하기|다음 ▶|나중에 정하기|선택하기|모두 건너뛰기|돌아가기|계속)$/,body);
   if(await chosen.count()){
     await keyOn(chosen,'보고: '+(await chosen.innerText()).trim(),'Enter',false,100);
     continue;
   }
   if(await bt(/시험 받기/,body).count())return;
   const next=body.locator('.modal-actions .btn.primary:enabled').filter({visible:true}).first();
   if(await next.count()&&/^(다음|계속|확인|닫기)/.test(await next.innerText())){
    await keyOn(next,'보고: '+(await next.innerText()).trim(),'Enter',false,115);continue;
   }
   throw Error('Unmapped report '+s.modal+' | '+(await body.innerText()).slice(-320));
  }
 }
 async function routeTab(n){if((await curr()).tab!==n)await keyOn(tab(n),'탭 '+n);}
 async function openPrep(l,desc){await keyOn(l,'출격 준비: '+desc);if(!await modal.isVisible())throw Error('Dispatch dialog not open');}
 async function chooseCo(test=false){
  const a=body.locator('.pick:not(.locked)').first();
  if(!await a.count())return false;
  // Verify the split tooltip and radio remain in the modal's real keyboard cycle.
  if(test){
   const s=await curr();
   const ti=a.locator('.tip-q').first();
   if(await ti.count()){
    if(await keyOn(ti,'결속도 별도 ?', 'Enter',true,80)){
     await status('tips',{kind:'?',title:await ti.getAttribute('title')});await shot('tip-keyboard');
     await escape('tooltip Escape');
    }
   }
   const info=await a.locator('[title]').evaluateAll(es=>es.map(x=>({tag:x.tagName,text:x.innerText,title:x.title,tabIndex:x.tabIndex})));
   write('tooltips',{kind:'title',items:info,before:s});
  }
  const x=await gotoKey(a,'출격 용병단');
  if(!x.ok)return false;
  const n=await body.locator('.pick:not(.locked)').count();
  if(test&&n>1){const before=await curr();await p.keyboard.press('ArrowRight');const after=await curr();write('arrows',{before,after});}
  const checked=await body.locator('.pick[aria-checked=true]').count();
  if(!checked){await p.keyboard.press('Space');await wait(60);}
  const state=await body.locator('.pick[aria-checked=true]').count();
  return !!state;
 }
 try{
  await p.goto(url,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>Game.state?.captains&&document.querySelector('#panel')?.children.length);
  if(mode==='main'){
   await status('start');await shot('d01-starter');
   for(let i=0;i<12;i++){await p.keyboard.press(i<9?'Shift+Tab':'Tab');await status('modal-cycle',{index:i});}
   await keyOn(bt('바렌과 시작한다',body),'첫 대장 바렌','Enter');await drain();
   await ctx.storageState({path:out+'/d01-profile.json'});
   await keyOn(p.locator('#menu-btn'),'메뉴');await status('open-menu');await escape('메뉴');
   await routeTab('recruit');
   const m=p.locator('.unit-card').filter({hasText:'강력한 마법을 다룬다'});
   const hire=bt(/신병 Lv\. 1/,m);
   if(!await keyOn(hire,'마법 신병','Space',true))await keyOn(bt(/신병 Lv\. 1/),'신병');
   await routeTab('companies');
   let asn=bt('배속');if(await asn.count()&&!await asn.isEnabled())asn=bt('예비 단원 배속');
   if(await keyOn(asn,'예비 단원 배속','Enter',true)&&await modal.isVisible()){
    const sel=bt(/배속/,body);await keyOn(sel,'예비 단원 배속 확인');
   }
   await drain();await shot('d01-companies');
   let sampledTip=false, escapeReport=false, missions=0;
   for(let n=1;n<=30;n++){
    let st=await curr();if(st.day>30)break;
    if(await modal.isVisible()){const probe=st.day===8||(!escapeReport&&st.day>1);await drain(probe);if(probe)escapeReport=true;}
    await status('days',{phase:'after-reports'});
    if(st.day===8)await shot('d08-after-payroll');
    if(st.day===30)break;
    if(!await modal.isVisible()){
     await routeTab('contracts');
     const options=await p.locator('.quest-card').evaluateAll(es=>es.map((e,i)=>{
      const b=e.querySelector('[data-fkey^=dispatch-]'),title=e.querySelector('.quest-title,.title,b')?.textContent||e.innerText.split('\n')[0];
      const s=e.innerText||'',star=Number(s.match(/★\s*(\d+)/)?.[1]||99);
      return b&&!b.disabled?{key:b.dataset.fkey,title,star,text:s.slice(0,320),i}:null;
     }).filter(Boolean));
     const ranked=options.filter(x=>x.star<=5).sort((a,b)=>Number(/대장|영입/.test(b.text))-Number(/대장|영입/.test(a.text))||a.star-b.star||Number(/괴물|치안/.test(b.text))-Number(/괴물|치안/.test(a.text)));
     // One active expedition at a time in this fresh-playing route.
     if(!st.missions.length&&ranked.length){
      for(const q of ranked.slice(0,5)){
       const l=p.locator('[data-fkey="'+q.key+'"]');await openPrep(l,q.title);
       if(!sampledTip){
        await shot('dispatch-focus');try{await chooseCo(true);}catch(e){write('probe-error',{error:String(e)});}sampledTip=true;
        const after=await curr();if(!after.modal){await openPrep(l,q.title);}
       }
       const sel=await chooseCo(false);
       const launch=bt('출격!',body);
       if(sel&&await launch.isEnabled()){await keyOn(launch,'출격!','Enter');missions++;break;}
       if(await modal.isVisible()){const esc=await escape('일반 출격 준비');if(esc.modal)await keyOn(bt('취소',body),'출격 준비 취소');}
      }
     }
     await routeTab('recruit');
     await status('captain-screen');
     if([7,14,21,28].includes(st.day)){await shot('recruit-d'+st.day);}
     await keyOn(p.locator('#next-day'),'다음 날','Enter');
    }
    const a=await curr();if(a.day<=st.day&&!a.modal)throw Error('Next day did not move '+a.day);
   }
   await drain();await status('finish',{launched:missions});await shot('d30-end');
   await ctx.storageState({path:out+'/d30-profile.json'});
  }else if(mode==='fork'){
   await drain();await routeTab('contracts');
   const q=p.locator('.quest-card').filter({hasText:'검수: 마지막 시험 결과 확인'}).first();
   await openPrep(bt(/^(출격 준비|파견)$/,q),'마지막 시험');
   await chooseCo();await keyOn(bt('출격!',body),'시험 출격');
   for(let i=0;i<5;i++){
    await keyOn(p.locator('#next-day'),'시험 다음 날');
    if(!await bt(/시험 받기/,body).count())await drain(false,35,true);
    if((await curr()).modal?.startsWith('영입 시험 갈림길'))break;
   }
   await status('fork-start');await shot('fork-start');
   const pick=bt(/시험 받기/,body);await pick.waitFor({state:'visible',timeout:12000});if(!(await gotoKey(pick,'갈림길 시험 받기')).ok)throw Error('Fork dialogue not reached by this trial outcome.');
   const before=await curr(),stamp=Date.now();await p.keyboard.press('Enter');await p.keyboard.press('Enter');const elapsed=Date.now()-stamp,rapid=await curr();await shot('fork-wait');
   await wait(460);await p.keyboard.press('Enter');await wait(80);const final=await curr();
   write('gates',{type:'fork',elapsed,before,rapid,final});await status('finish');
  }else if(mode==='starterspace'){
   await status('starter-before');await escape('닫히면 안 되는 첫 대장 선택');
   await keyOn(bt('바렌과 시작한다',body),'첫 대장 선택','Space',false,70);await drain();
   const before=await curr();await p.keyboard.press('Space');await wait(130);const after=await curr();
   write('starter-space',{before,after});await shot('starterspace-day');await status('finish');
  }else if(mode==='radio'){
   await drain();await routeTab('contracts');
   await openPrep(p.locator('[data-fkey=dispatch-263]'),'Q62 #263');
   await chooseCo(true);await shot('radio-focus');
   for(let n=0;n<6;n++){await p.keyboard.press(n<3?'Tab':'Shift+Tab');await status('modal-cycle',{index:n});}
   await escape('출격 준비');await status('finish');
  }else if(mode==='payroll'){
   await drain();await keyOn(p.locator('#next-day'),'D7→D8');
   await status('payroll-before');await shot('payroll');
   const s=await escape('D8 주급·정산 보고');
   if(s.modal)await drain();await status('finish');
  }else if(mode==='audit'){
   await drain();
   for(const n of ['companies','recruit','facilities','map','factions','history','log']){
    await routeTab(n);
    const a=await p.locator('#panel').evaluate(e=>({
     tabs:[...e.querySelectorAll('button,summary,select,input,[tabindex]')].filter(x=>x.tabIndex>=0&&!x.disabled&&x.offsetWidth&&x.offsetHeight).length,
     titles:[...e.querySelectorAll('[title]')].filter(x=>x.offsetWidth&&x.offsetHeight&&x.tabIndex<0).slice(0,20).map(x=>({cls:typeof x.className==='string'?x.className:null,title:x.title,text:x.innerText?.slice(0,75),tag:x.tagName,role:x.getAttribute('role')})),
     symbols:[...e.querySelectorAll('.tip-q,canvas')].map(x=>({cls:x.className,tag:x.tagName,tabIndex:x.tabIndex,title:x.title,hidden:x.getAttribute('aria-hidden')}))}));
    write('audit-tab',{n,a});
    if(n==='map'){
     const l=p.locator('#map-region');
     if(await gotoKey(l,'지도 영지 찾기').then(x=>x.ok)){
      const first=await l.inputValue();await p.keyboard.press('ArrowDown');await wait(110);
      write('map-key',{before:first,after:await l.inputValue(),...await curr()});await shot('map-select');
     }
    }
   }
   await status('finish');
  }else if(mode==='focus'){
   await drain();await routeTab('companies');
   const opening=p.locator('[data-fkey^=merc-]').filter({visible:true}).first();
   await keyOn(opening,'대원 상세');
   const before=await curr();await shot('detail-keyboard');await escape('대원 상세');
   await status('restored-focus',{origin:before.focus});
   await keyOn(p.locator('#menu-btn'),'메뉴');const newGame=bt('새 게임',body);await keyOn(newGame,'새 게임 확인을 열기', 'Enter',false,0);
   const yes=bt('확인',body);const y=await gotoKey(yes,'새 게임 확인');
   if(y.ok){
    const before=await curr();await p.keyboard.press('Enter');const fast=await curr();
    if(fast.day===before.day){await wait(420);await p.keyboard.press('Enter');}
    const finish=await curr();write('gates',{type:'confirm',before,fast,finish});
   }
   await shot('focus-confirm-or-new');await status('finish');
  }
 }catch(e){write('error',{error:String(e),state:await curr().catch(()=>null)});console.error(e);await shot('blocked').catch(()=>{});}
 finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
