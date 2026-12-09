'use strict';
// LAUNCH: node q87_saves.cjs URL OUT FIXTURES 390. Original saves are read-only files.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{chromium}=require('playwright');
const [url,out,dir,w0='390',pick='^(q76-|q75-|q83-)']=process.argv.slice(2),w=+w0,mobile=w<500;
const files=fs.readdirSync(dir).filter(x=>x.endsWith('.json')&&new RegExp(pick).test(x)).sort();
const sk='pixel-guild-save-v4',hash=s=>crypto.createHash('sha256').update(s).digest('hex');
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 try{
  for(const file of files){
   const pth=path.join(dir,file),src=fs.readFileSync(pth,'utf8'),s=JSON.parse(src),base=new URL(url).origin;
   const raw=s.origins?s.origins.flatMap(o=>o.localStorage).find(i=>i.name===sk)?.value:src;
   const original=JSON.parse(raw),scout=!!original.scoutRule;
   const ctx=await b.newContext({viewport:{width:w,height:mobile?844:900},isMobile:mobile,hasTouch:mobile,storageState:s.origins?{...s,origins:s.origins.map(o=>({...o,origin:base}))}:{cookies:[],origins:[{origin:base,localStorage:[{name:sk,value:raw}]}]}});
   const p=await ctx.newPage(),name=file.replace(/\.json$/,'');p.setDefaultTimeout(4500);
   const folder=path.join(out,String(w),name);fs.mkdirSync(folder,{recursive:true});
   const log=(n,z)=>fs.appendFileSync(path.join(folder,n+'.jsonl'),JSON.stringify(z)+'\n');
   const err=[];p.on('pageerror',e=>err.push(e.message));
   const modal=p.locator('#modal:not(.hidden)'),body=modal.locator('.modal-body');
   const bt=(n,sc=p)=>sc.getByRole('button',{name:n,exact:typeof n==='string'}).filter({visible:true}).first();
   const real=async l=>{if(!await l.count()||!await l.isVisible()||!await l.isEnabled())return false;if(mobile)await l.tap();else await l.click();await p.waitForTimeout(110);return true;};
   const shot=n=>p.screenshot({path:path.join(folder,n+'.jpg'),type:'jpeg',quality:67});
   const snap=()=>p.evaluate(()=>{
    const s=Game.state,m=document.querySelector('#modal:not(.hidden)'),due=document.querySelector('#deadline-chip'),t=document.querySelector('.tap-tip'),mtext=m?.querySelector('.modal-body')?.innerText||'';
    const rect=t?.getBoundingClientRect(),q=document.querySelector('.trial-filter');
    return {day:s.day,world:s.world,version:s.version,over:s.over??null,gold:s.gold,rep:s.rep,ids:s.mercs.map(m=>m.id),mode:s.resolve,scout:!!s.scoutRule,
     active:Object.entries(s.captains||{}).filter(([,a])=>a.status==='pursuing').map(([k,a])=>[k,a.ch,a.tp??null,a.hold??null]),wait:Game.capQueue(),report:s.reportSlot?.item?.quest?.id??s.reportSlot?.item?.title??null,
     missions:s.missions.map(v=>[v.contract.id,v.returnDay]),payNote:s.settings.payNote??null,rejected:Game.rejectedSave??null,payDisplay:/8일차 정산|\d+일차 정산|정산: 떠난 이/.test(mtext),modal:mtext.split('\n').filter(Boolean).slice(0,2).join(' '),
     wide:Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)-innerWidth,sw:innerWidth,
     deadline:due&&!due.hidden?due.innerText:null,deadlineKey:due&&!due.hidden?due.dataset.cap:null,trial:q?.innerText?.slice(0,340)??null,
     tooltip:rect&&rect.width?{text:t.textContent?.slice(0,130),bounds:[rect.x,rect.y,rect.right,rect.bottom],cut:rect.x<0||rect.y<0||rect.right>innerWidth+1||rect.bottom>innerHeight+1}:null};
   });
   let maxWide=0,drains=0,returns=0,summary=0,payCross=0,deadline=null,filter=null,tip=null,first,after,success=false,locked=false,detail=[];
   async function check(label){
    const s=await snap();maxWide=Math.max(maxWide,s.wide);
    log('states',{label,...s});if(s.payDisplay)summary++;
    return s;
   }
   async function deadlineProbe(){
    if(deadline||await modal.isVisible()||!await p.locator('#deadline-chip').isVisible())return;
    const z=await snap();
    await real(p.locator('#deadline-chip'));
    const landed=await p.locator('[data-tab=recruit].active').count()>0;
    const card=z.deadlineKey?await p.locator('.cap-card[data-cap="'+z.deadlineKey+'"]').isVisible():null;
    deadline={text:z.deadline,key:z.deadlineKey,landed,card};await check('deadline');
    if(!landed||card===false)detail.push('deadline jump false');
    else await shot('deadline');
   }
   async function drain(){
    for(let i=0;i<45&&await modal.isVisible();i++){
     const s=await check('report');
     if(s.over)return;
     if(s.report!=null&&typeof s.report==='number')returns++;
     if(s.payDisplay&&summary<=1)await shot('pay-note');
     let l=bt(/^(결과 보기\s*▶+|모두 건너뛰기|확인|계속하기|다음 ▶|닫기|나중에 정하기|선택하기|돌아가기|전투 끝|계속)$/,body);
     if(!await l.count()){l=body.locator('.modal-actions .btn.primary:enabled').filter({visible:true}).first();}
     if(!await real(l))throw Error('No safe report control: '+s.modal);
     drains++;
    }
    if(await modal.isVisible()&&!(await snap()).over)throw Error('Report limit');
   }
   try{
    await p.goto(url+(scout?'?scout=1':''),{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>Game.state?.captains&&document.querySelector('#panel')?.children.length);
    first=await check('first');
    const expect={day:original.day,world:original.world,version:original.version,gold:original.gold,rep:original.rep,ids:original.mercs.map(x=>x.id),missions:original.missions.map(x=>[x.contract.id,x.returnDay]),scout,over:original.over??null};
    const delta=Object.keys(expect).filter(k=>JSON.stringify(first[k])!==JSON.stringify(expect[k]));
    if(delta.length)detail.push('initial drift: '+delta.join(', '));
    if(first.rejected)detail.push('load rejected: '+JSON.stringify(first.rejected).slice(0,180));
    if(first.over){
      await shot('ending');
      locked=await p.locator('#next-day').isDisabled();
      if(!locked)detail.push('ending next-day not locked');
      if(!first.modal)detail.push('ending report absent at initial display');
    }else{
     await drain();await check('before-tabs');
     await deadlineProbe();
     for(const n of ['companies','recruit','contracts','facilities','shop','factions','map','history','log']){
      const h=p.locator('[data-tab="'+n+'"]');if(await real(h))await check(n);
     }
     await real(p.locator('[data-tab=recruit]'));
     const fold=p.locator('.cap-fold:not([open]) summary').filter({visible:true}).first();if(await fold.count())await real(fold);
     const trialProbe=async(point)=>{
      if(await modal.isVisible())return;
      await real(p.locator('[data-tab=recruit]'));
      const closed=p.locator('.cap-fold:not([open]) summary').filter({visible:true}).first();if(await closed.count())await real(closed);
      const control=p.locator('.cap-card button[data-fkey^=trial-]').filter({visible:true}).first();
      const label=await control.count()?await control.innerText():null;
      const key=await control.count()?await control.getAttribute('data-fkey'):null;
      if(await real(control)){
       const z=await check('trial-filter-'+point);
       const item={shown:!!z.trial,text:z.trial,cards:await p.locator('.quest-card').count(),at:z.day,label,key,nav:await p.locator('[data-tab=contracts].active').count()>0};
       if(point==='start')filter=item;
       else log('trial-retest',{point,...item});
       if(point==='start'&&!item.shown)detail.push('eligible trial control did not open filter');
       await shot('filter-'+point);
       await real(p.locator('[data-fkey=trial-filter-off]'));await check('trial-off-'+point);
      }
     };
     await trialProbe('start');
     const mark=p.locator('#guild-hud-grid .tip-q').filter({visible:true}).first();
     if(await mark.count()&&await mark.isVisible()){
      await mark.scrollIntoViewIfNeeded();await p.waitForTimeout(370);
     }
     if(await real(mark)){
      const z=await check('tip');tip={shown:!!z.tooltip,cut:z.tooltip?.cut??null};
      if(!tip.shown||tip.cut)detail.push('HUD tooltip missing or clipped');
      await real(mark).catch(()=>{});
     }
     const next=p.locator('#next-day');
     for(let j=0;j<8;j++){
      const prev=await snap();
      if(prev.over)break;
      const started=await real(next);if(!started){detail.push('next-day unavailable from D'+prev.day);break;}
      const v=await check('after-next');
      if(v.day!==prev.day+1){detail.push('unexpected date '+prev.day+'→'+v.day);break;}
      if((v.day-1)%7===0)payCross++;
      await drain();await check('after-reports');await deadlineProbe();
      if(j===0&&filter&&!filter.shown)await trialProbe('next');
      if(payCross&&(returns||!first.missions.length))break;
     }
    }
    after=await check('before-reload');
    await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>Game.state?.captains&&document.querySelector('#panel')?.children.length);
    const re=await check('reload');
    const deltaReload=['day','world','version','over','gold','rep','ids','missions','active','wait','scout'].filter(k=>JSON.stringify(after[k])!==JSON.stringify(re[k]));
    if(deltaReload.length)detail.push('reload drift: '+deltaReload.join(', '));
    if(re.over&&!re.modal)detail.push('ending report absent after reload');
    if(maxWide>1)detail.push('horizontal overflow '+maxWide);
    if(err.length)detail.push('page errors '+err.length);
    if(hash(fs.readFileSync(pth,'utf8'))!==hash(src))detail.push('input file changed');
    success=detail.length===0;
    if((first.active.length>=2||name==='q83-d90'||name==='q75-d225')&&(process.env.Q87_SHOTS!=='0'))await shot('loaded');
    log('result',{name,w,sha256:hash(raw),first,after,re,locked,maxWide,payCross,summary,returns,drains,deadline,filter,tip,err,detail,success});
   }catch(e){log('result',{name,w,first,after,locked,maxWide,payCross,summary,returns,drains,deadline,filter,tip,err,detail:[...detail,String(e)],success:false});await shot('blocked').catch(()=>{});}
   finally{await ctx.close();}
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
