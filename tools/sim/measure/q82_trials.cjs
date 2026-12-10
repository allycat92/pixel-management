'use strict';
const fs=require('node:fs'),{chromium}=require('playwright');
const [url,fixtures,out]=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 try{
 for(const w of (process.env.Q82_WIDTH?[+process.env.Q82_WIDTH]:[1280,390]))for(const kind of (process.env.Q82_CASES||'widen,first-clean,final-clean,final-relaxed,nonmatching').split(',')){
  const tag=kind+'-'+w,prefix=fixtures+'/trial-'+(({nonmatching:'final-clean','final-relaxed':'final'})[kind]||kind);
  const raw=fs.readFileSync(prefix+'.json','utf8'),f=JSON.parse(fs.readFileSync(prefix+'.meta.json','utf8'));
  const ctx=await b.newContext({viewport:{width:w,height:w===390?844:900},hasTouch:w===390,isMobile:w===390}),p=await ctx.newPage();p.setDefaultTimeout(9500);
  const log=(key,val)=>fs.appendFileSync(out+'/'+tag+'.jsonl',JSON.stringify({key,val})+'\n');
  p.on('pageerror',e=>log('exception',e.message));p.on('response',r=>{if(r.status()>=400)log('http-error',r.status()+' '+new URL(r.url()).pathname);});
  await p.addInitScript(({raw,seed})=>{let a=seed;Math.random=()=>{a|=0;a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};if(!localStorage.getItem('pixel-guild-save-v4'))localStorage.setItem('pixel-guild-save-v4',raw);},{raw,seed:f.seed});
  const modal=p.locator('#modal:not(.hidden)'),body=modal.locator('.modal-body');
  const click=async l=>{l=l.first();if(w===390)await l.tap();else await l.click();};
  const shot=(suffix)=>p.screenshot({path:out+'/'+tag+'-'+suffix+'.jpg',type:'jpeg',quality:73});
  const state=()=>p.evaluate(key=>{const s=Game.state,c=s.captains[key],sp=Game.capTrialSpec(key);return {day:s.day,state:c,trial:sp?{relaxed:sp.relaxed,last:sp.last,star:sp.star,need:sp.need}:null,overflow:document.documentElement.scrollWidth-innerWidth,log:s.log.slice(0,13)};},f.key);
  const drain=async()=>{for(let n=0;n<35&&await modal.isVisible();n++){
   const skip=body.getByRole('button',{name:/^(?:결과 보기|이 전투 건너뛰기) ▶▶$/});
   if(await skip.count()){log('reportBattle',await p.evaluate(()=>{const i=Game.state.reportSlot?.item;return {q:i?.quest?.title,id:i?.quest?.id,hash:i?.battle?.hash};}));await click(skip);continue;}
   const msg=await body.innerText();log('reportDialog',msg);
   const close=body.getByRole('button',{name:/^(확인|닫기|계속|다음 ▶|나중에 정하기)$/}).last();
   if(await close.count()&&await close.isVisible()){await click(close);continue;}
   const b=modal.locator('.modal-actions .btn.primary:enabled').last();if(await b.count()&&await b.isVisible()){await click(b);continue;}
   return;
  }};
  const tab=n=>click(p.locator('[data-tab='+n+']'));
  const list=()=>p.locator('.quest-card').evaluateAll(els=>els.map(e=>({id:Number(e.querySelector('[data-fkey^="dispatch-"]')?.dataset.fkey.slice(9)),text:e.querySelector('.title')?.textContent||e.innerText.split('\n')[0],chips:[...e.querySelectorAll('.chip,.tag')].map(x=>x.textContent).filter(x=>/^시험/.test(x)),star:Number(e.innerText.match(/난이도 ★(\d+)/)?.[1]),can:!!e.querySelector('[data-fkey^="dispatch-"]:enabled')})));
  const board=async(label)=>{
   await tab('contracts');const unfiltered=await list();
   await tab('recruit');const d=p.locator('.cap-fold:not([open]) > summary');if(await d.count())await click(d);
   const link=p.locator('[data-fkey="trial-'+f.key+'"]'); if(process.env.Q82_PICK_ONLY&&!await link.count()){await tab('contracts');return {unfiltered,filtered:[]};} const linkText=await link.innerText();
   await click(link);const banner=await p.locator('.trial-filter').innerText();const filtered=await list();
   log('board',{label,linkText,banner,unfiltered,filtered,state:await state()});await shot(label);return {filtered,unfiltered};
  };
  try{
   await p.goto(url+'?scout=1&resolve=battle',{waitUntil:'domcontentloaded'});await p.waitForFunction(k=>Game.state?.captains?.[k]?.status==='pursuing',f.key);
   log('initial',await state());await drain();
   let l=await board('first');
   if(kind==='widen'){
    await click(p.locator('#next-day'));await drain();
    l=await board('relaxed');
   }
   if(await p.locator('[data-fkey="trial-filter-off"]').count())await click(p.locator('[data-fkey="trial-filter-off"]'));
   const target=kind==='nonmatching'?l.unfiltered.filter(x=>x.can&&x.star&&x.id&&!l.filtered.some(y=>y.id===x.id)).sort((a,b)=>a.star-b.star)[0]:
      kind==='final-relaxed'?l.filtered.filter(x=>x.can&&x.id).sort((a,b)=>a.star-b.star)[0]:
      kind==='widen'?l.filtered.filter(x=>x.can&&x.id&&!x.chips.length).sort((a,b)=>a.star-b.star)[0]:
      l.unfiltered.find(x=>x.id===f.meta.id);
   if(!target)throw Error('no suitable visible contract');
   await click(p.locator('[data-fkey="dispatch-'+target.id+'"]'));
   const co=f.meta.co&&modal.locator('[data-fkey="co-'+f.meta.co+'"]');
   const pick=(co&&await co.count()&&await co.getAttribute('aria-disabled')!=='true'?co:modal.locator('[data-fkey^="co-"]:not([aria-disabled=true])')).first();
   const launch=body.getByRole('button',{name:'출격!',exact:true});
   const controls=async label=>log('pick',{label,snap:await pick.evaluate(e=>{const r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {checked:e.getAttribute('aria-checked'),hint:e.innerText,hit:hit?.outerHTML.slice(0,260),tip:document.querySelector('[role=tooltip]')?.textContent};}),launch:await launch.isEnabled()});
   await pick.scrollIntoViewIfNeeded();
   await controls('before');
   await click(pick);
   await controls('center');
   if(await p.locator('[role=tooltip]').count())await shot('center-tip');
   if(await pick.getAttribute('aria-checked')!=='true'){
    await click(pick.locator('.grow > div:first-child'));await controls('name');
   }
   if(!await launch.isEnabled()&&await pick.getAttribute('aria-checked')==='true'){
    const members=body.locator('.member-pick button[aria-checked=false]');if(await members.count()){await click(members);await controls('manual-member');}
   }

   if(process.env.Q82_PICK_ONLY)continue;
   const before=await state(),note=await body.locator('.trial-note').allInnerTexts();log('beforeLaunch',{target,before,note});await shot('dispatch');
   await click(body.getByRole('button',{name:'출격!',exact:true}));await drain();
   const mission=await p.evaluate(id=>Game.state.missions.find(m=>m.contract.id===id)?.returnDay,target.id);log('returnDay',mission);
   if(!mission)throw Error('no mission');
   for(let i=0;i<12&&(await state()).day<mission;i++){await click(p.locator('#next-day'));await drain();}
   log('afterReturn',await state());
  }catch(e){log('harnessError',String(e));}finally{await ctx.close();}
 }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
