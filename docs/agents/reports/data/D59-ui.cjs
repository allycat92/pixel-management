'use strict';
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const [url,out,cohort,items,widthArg]=process.argv.slice(2),width=+(widthArg||1280);
if(!url||!out||!['basic','scout'].includes(cohort)||!items)throw Error('D59-ui.cjs URL OUT basic|scout key,key,... [width]');
fs.mkdirSync(out,{recursive:true});
const sleep=n=>new Promise(r=>setTimeout(r,n));
const capture=new Set(['demonhunter','windhunter','shadowqueen','lightbearer','elfwarden','frostjarl']);
async function run(b,key){
 const label=cohort+'-'+key+'-'+width, file=path.join(out,label+'.json');
 if(fs.existsSync(file)){const r=JSON.parse(fs.readFileSync(file));if(!r.fail)return r;}
 const x=await b.newContext({viewport:{width,height:width<500?850:950},isMobile:width<500,hasTouch:width<500});
 const p=await x.newPage();p.setDefaultTimeout(12000);
 const o={key,cohort,width,stages:[],dialogs:[],errors:[],http:[],shots:[]};
 p.on('pageerror',e=>o.errors.push(String(e)));p.on('response',r=>{if(r.status()>=400)o.http.push([r.status(),new URL(r.url()).pathname]);});
 const M=p.locator('#modal:not(.hidden) .modal-body'),P=p.locator('#panel');
 const btn=(name,root=p)=>root.getByRole('button',{name,exact:typeof name==='string'}).first();
 const act=x=>width<500?x.tap():x.click();
 const tab=name=>act(p.locator('.tab[data-tab='+name+']'));
 const fold=async()=>{const c=P.locator('details.cap-fold > summary');if(await c.isVisible()&&await c.locator('xpath=..').getAttribute('open')===null){await act(c);await sleep(90);}};
 const ck=()=>p.evaluate(k=>({...Game.state.captains[k],day:Game.state.day,over:Game.state.over,cap:Game.capBusy(),owned:Game.state.mercs.some(m=>m.cap===k),contact:Game.capContact(k)}),key);
 const shot=async(name)=>{if(capture.has(key)){const q=label+'-'+name+'.jpg';try{await p.screenshot({path:path.join(out,q),type:'jpeg',quality:70,timeout:3300});o.shots.push(q);}catch(e){o.errors.push('shot '+name+': '+e.message);}}};
 async function closeAll(){
  const re=/^(다음\s*[▶▷]?|확인|계속|닫기|결과 보기|요약 확인|돌아가기|건너뛰기)$/;
  for(let i=0;i<55;i++){
   if(!await M.isVisible()){await sleep(45);if(!await M.isVisible())return;}
   const a=await p.evaluate(()=>{const L=Game.state.reportSlot,I=L?.item;return {day:Game.state.day,special:I?.special,title:I?.title,k:I?.captain,step:L?.line,quest:I?.quest?.title};});
   if(a.k===key||a.quest||a.special==='ending'){
    o.dialogs.push({...a,text:(await M.innerText()).slice(0,1250)});
    if(a.k===key&&a.step===0&&a.title?.includes('합류'))await shot('join');
   }
   const c=M.getByRole('button',{name:re}).last();
   if(!await c.isVisible())throw Error('undismissable modal: '+(await M.innerText()).slice(0,370));
   if(!await c.isEnabled()){await sleep(100);continue;}
   await act(c);await sleep(30);
  }
  throw Error('report queue not drained');
 }
 async function step(){
  await closeAll();const before=await p.evaluate(()=>Game.state.day);
  try{await act(p.locator('#next-day'));}catch(e){if(await p.evaluate(()=>Game.state.day)===before)throw e;}await p.waitForFunction(d=>Game.state.day>d,before);await closeAll();return ck();
 }
 try{
 await p.goto(url+(cohort==='scout'?'?scout=1':''),{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>typeof Game!=='undefined'&&Game.state);
 await p.evaluate(([k,scout])=>{
   const G=Game;
   G.clearSave();G.newGame('roll');G.chooseStarter('blademaster');
   const s=G.state;
   if(Boolean(s.scoutRule)!==scout)throw Error('wrong scout fixture');
   s.pendingReports=[];s.reportSlot=null;s.settings.battle=false;
   s.day=101;s.rep=RANKS.at(-1).rep;s.gateRank=RANKS.length-1;s.gold=100000;
   s.won=true;s.sDay=101;s.over=null;s.contracts=[];s.missions=[];
   for(const ph of CAPTAIN_PHASES)s.phases[ph.key]='open';
   s.captains[k]={status:'challenge',ch:0,phase:s.captains[k].phase,open:s.day,gb:G.gambleBase()};
   for(const c of Object.values(s.factions))c.standing=10;
   const ch=CAPTAIN_CHALLENGES[k],own=G.ownCompanies()[0];
   let adv=0,masters=0,companies=1;
   for(const d of ch.conds){
    if(d.t==='standing')s.factions[d.f].standing=d.min==null?d.max:d.min;
    if(d.t==='stat')s.track[d.k]=d.min;
    if(d.t==='adv')adv=Math.max(adv,d.min);
    if(d.t==='masters')masters=Math.max(masters,d.min);
    if(d.t==='companies')companies=Math.max(companies,d.min);
    if(d.t==='bosses')Object.keys(BOSSES).slice(0,d.min).forEach(p=>s.bossDefeated[p]=true);
   }
   s.track.lastDeath=0;
   for(let i=G.ownCompanies().length;i<companies;i++)G.createCompany(true);
   const cur=s.mercs.filter(m=>!G.isCaptain(m));
   for(let j=cur.length;j<Math.max(adv,masters,4);j++)s.mercs.push(G.makeVeteran(Object.keys(CLASSES)[0],15));
   s.mercs.filter(m=>!G.isCaptain(m)).forEach((m,i)=>{if((i<adv||i<masters)&&!m.adv)G.applyPromotion(m,PROMOTIONS[m.cls][0].key);if(i<masters&&!m.master)G.applyMaster(m,MASTERS[m.adv][0].key);m.companyId=i<2?own.id:null;m.status='idle';m.fatigue=0;});
   if(!G.challengeOf(k).ok)throw Error('fixture missed actual conditions '+JSON.stringify(G.challengeOf(k)));
   G.save();G.emit();UI.closeModal();
 },[key,cohort==='scout']);
 await tab('recruit');await fold();
 const before=await P.innerText();
 const meta=await p.evaluate(k=>({name:CAPTAINS[k].name,condition:CAPTAIN_CHALLENGES[k].name,rank:Game.rank().name,chapter:CAPTAINS[k].chapters.map(x=>x.title),province:Game.capRumorLoc(k)}),key);
 o.meta=meta;o.hiddenBefore=!before.includes(meta.condition)&&!before.includes(meta.name);
 let r=await step();o.stages.push(['ready',r.day,r.ready,r.rumor]);
 if(r.ready==null)throw Error('condition not set by real check');
 await p.evaluate(k=>{Game.state.captains[k].rw=CAP_RUMOR.pity-1;},key);
 r=await step();o.stages.push(['rumor',r.day,r.rumor,r.loc]);
 if(r.rumor==null)throw Error('pity boundary did not generate rumor');
 await tab('recruit');await fold();
 const box=P.locator('.cap-loc').filter({has:p.getByRole('button',{name:'지도에서 보기',exact:true})}).first();
 if(!await box.isVisible())throw Error('no rumor location UI');
 o.location=await box.innerText();await shot('location');
 if(!(await ck()).contact){
  const alt=box.getByRole('button',{name:/보기 ▶/}).first();
  if(await alt.isVisible())await act(alt);else await act(btn('지도에서 보기',box));
  const branch=btn(/길드 지부 개설/);
  if(!await branch.isVisible())throw Error('no valid branch UI action: '+(await P.innerText()).slice(0,500));
  await act(branch);const banner=P.locator('.branch-met');o.branchBanner=await banner.isVisible()?await banner.innerText():null;
  await shot('branch');
  if(!(await ck()).contact)throw Error('UI branch did not satisfy contact');
 }
 r=await step();o.stages.push(['visit',r.day,r.met,r.status]);
 if(r.status!=='pursuing')throw Error('captain did not visit after contact');
 if(r.cap.length!==1)throw Error('single slot violation '+r.cap.join());
 for(let iter=0;iter<7&&r.status!=='joined';iter++){
  const card=await p.evaluate(([key,scout,iter])=>{
   const G=Game,s=G.state,cs=s.captains[key],own=G.ownCompanies()[0];
   G.members(own).forEach(m=>{m.status='idle';m.fatigue=0;m.injury=0;});own.missionId=null;
   if(!scout){const c=s.contracts.find(c=>c.capStory?.key===key&&c.capStory.ch===cs.ch);return c&&{id:c.id,title:c.title,ch:cs.ch};}
   const sp=G.capTrialSpec(key);
   const c=G.makeContract({province:sp.province,type:sp.type,issuer:'locals',title:'검수용 보통 의뢰 '+(iter+1),level:Math.max(1,sp.star??2),size:2,reqSize:2,noDeadline:true});
   s.contracts.unshift(c);G.emit();
   return {id:c.id,title:c.title,ch:cs.ch,count:sp.tp,need:sp.need,star:sp.star,hit:G.capTrialHit(c).some(h=>h.key===key)};
  },[key,cohort==='scout',iter]);
  if(!card||card.hit===false)throw Error('expected quest not posted or not eligible '+JSON.stringify(card));
  if(cohort==='scout'){
   await tab('recruit');await fold();const t=P.locator('[data-fkey="trial-short-'+key+'"]').first();
   if(!await t.isVisible())throw Error('no live trial filter');
   o.trialHUD=await t.innerText();await act(t);await shot('trial-'+card.ch);
  }else await tab('contracts');
  const go=P.locator('[data-fkey="dispatch-'+card.id+'"]');if(!await go.isEnabled())throw Error('dispatch disabled '+card.title);
  await act(go);const pick=btn('출격!',M);
  if(!await pick.isEnabled()){
   const name=await p.evaluate(()=>Game.ownCompanies()[0].name);
   await act(M.getByText(name,{exact:true}).first());
  }
  await act(pick);
  const mission=await p.evaluate(id=>{
   const m=Game.state.missions.find(m=>m.contract.id===id);if(!m)return null;
   if(m.spec?.bm)throw Error('expected roll-path fixture');m.chance=1;m.returnDay=Game.state.day+1;
   return {id:m.id,star:m.refStar,send:m.startDay,ret:m.returnDay};
  },card.id);
  if(!mission)throw Error('dispatch did not create mission '+card.id);
  r=await step();o.stages.push(['return',r.day,r.status,r.ch,r.tp,card,mission]);
 }
 if(r.status!=='joined'||!r.owned)throw Error('no captain in roster after career path');
 if(!o.dialogs.some(x=>x.k===key&&(x.title||'').includes('합류')))throw Error('join dialog not rendered');
 o.joined=r.day;
 }catch(e){o.fail=String(e.stack||e);o.state=await ck().catch(()=>null);o.last=await p.locator('body').innerText().then(x=>x.slice(0,3200)).catch(()=>null);await shot('failure');}
 fs.writeFileSync(file,JSON.stringify(o,null,2));await x.close();return o;
}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.QA_CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 try{for(const key of items.split(',')){const r=await run(b,key);console.log(JSON.stringify({cohort,key,joined:r.joined,fail:r.fail?.split('\n')[0],stages:r.stages.length,errors:r.errors,http:r.http.slice(0,3)}));}}
 finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
