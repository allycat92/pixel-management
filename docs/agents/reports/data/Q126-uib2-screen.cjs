#!/usr/bin/env node
'use strict';
// node Q126-uib2-screen.cjs URL OUT BASIC.save SCOUT.save NEAR_FINAL.json MULTI.save FINAL_MISSION.save [320|390|1280]
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const [url,out,bfile,sfile,nfile,mfile,ffile,w0]=process.argv.slice(2),widths=w0?[+w0]:[320,390,1280],K='pixel-guild-save-v4';
const base=Object.fromEntries(Object.entries({basic:bfile,scout:sfile,near:nfile,multi:mfile,final:ffile}).map(([k,v])=>[k,fs.readFileSync(v,'utf8')]));
const skip=/^(?:결과 보기|이 전투 건너뛰기) ▶▶$/, old='결과 보기 ▶▶', fresh='이 전투 건너뛰기 ▶▶';
fs.mkdirSync(out,{recursive:true});
(async()=>{
const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
try{await Promise.all(widths.map(async width=>{
 const tap=width<500,c=await b.newContext({viewport:{width,height:tap?850:1050},hasTouch:tap,isMobile:tap});const p=await c.newPage();p.setDefaultTimeout(5500);
 const d={width,cases:{},shots:{},errors:[],http:[]},M=p.locator('#modal .modal-body'),P=p.locator('#panel');
 p.on('pageerror',e=>d.errors.push(String(e)));p.on('response',r=>{if(r.status()>=400&&!d.http.some(x=>x[1]===r.url()))d.http.push([r.status(),r.url()]);});
 const act=l=>tap?l.tap():l.click(),go=t=>act(p.locator('.tab[data-tab="'+t+'"]'));
 const get=(x)=>p.getByRole('button',{name:x,exact:typeof x==='string'}).first();
 const modalBtn=x=>M.getByRole('button',{name:x,exact:typeof x==='string'}).first();
 const next=()=>act(p.locator('#next-day'));
 const shot=async(k)=>{const f=path.join(out,width+'-'+k+'.jpg');await p.screenshot({path:f,type:'jpeg',quality:68,timeout:9500});if(fs.statSync(f).size>=500000)await p.screenshot({path:f,type:'jpeg',quality:48,timeout:9500});d.shots[k]=fs.statSync(f).size;};
 const layout=async sels=>{await p.waitForTimeout(180);return p.evaluate(ss=>Object.fromEntries(ss.map(q=>[q,[...document.querySelectorAll(q)].filter(x=>x.getClientRects().length).slice(0,12).map(x=>{const r=x.getBoundingClientRect(),s=getComputedStyle(x);return {w:Math.round(r.width),h:Math.round(r.height),overflowX:x.scrollWidth-x.clientWidth,overflowY:x.scrollHeight-x.clientHeight,visibleEdge:[Math.round(r.left),Math.round(r.right)],aria:x.getAttribute('aria-label'),tip:x.title,wrap:s.overflowWrap,txt:(x.innerText||'').trim().slice(0,240)};})])),sels);};
 const set=async(kind,mut=null,args=null)=>{
  await p.evaluate(([k,r])=>{localStorage.setItem(k,r);localStorage.setItem('pixel-guild-bgm','{"on":false}');localStorage.setItem('pixel-guild-battle-view','sym');},[K,base[kind]]);
  await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>typeof Game!=='undefined'&&Game.state);
  if(mut)await p.evaluate(([ms,aa])=>{(0,eval)(ms)(Game,Game.state,aa);Game.emit();},[mut.toString(),args]);
 };
 const run=async(name,fn)=>{if(process.env.Q126_ONLY&&!new RegExp(process.env.Q126_ONLY).test(name))return;try{d.cases[name]=await fn();}catch(e){d.cases[name]={failure:String(e?.stack||e).slice(0,1750)};await shot('error-'+name).catch(()=>{});}fs.writeFileSync(path.join(out,width+'.json'),JSON.stringify(d,null,2));};
 const clear=async()=>{
  for(let i=0;i<70;i++){
   if(!await M.isVisible())return;
   if(await p.evaluate(()=>!!Game.state.over))return;
   const btn=modalBtn(/^(이 전투 건너뛰기 ▶▶|결과 보기 ▶▶|결과 보기|토벌전 ▶|확인|닫기|다음 ▶|다음|계속하기)$/);
   if(await btn.count())await act(btn).catch(()=>{});else{const x=modalBtn(/나중에 정하기|받아들|시험을 받|맞이하기/);if(await x.count())await act(x);else break;}
   await p.waitForTimeout(50);
  }
 };
 const payday=(g,s,k)=>{
  s.over=null;s.ending=null;s.reportSlot=null;s.pendingReports=[];s.missions=[];s.companies=s.companies.filter(x=>x.own);
  s.day=g.nextPaydayDay()-1;s.graceUntil=0;
  s.mercs.forEach(x=>{x.status='idle';x.missionId=null;x.injury=0;x.morale=65;delete x.owed;});s.companies.forEach(x=>x.missionId=null);
  const cap=s.mercs.find(x=>g.isCaptain(x)), line=g.bankruptLine(), wage=g.weeklyWageTotal();
  s.gold=wage+196;
  cap.owed=k==='negative'?0:k==='low'?197:k==='exact'?196+line:197+line;
  if(k==='no-debt'){cap.owed=2;s.gold=wage-1;}
  if(k==='lack'){cap.owed=line+400;s.gold=0;}
  if(k==='equal')s.gold=cap.owed;
  if(k==='grace'){s.gold=0;s.graceStart=s.day-1;s.graceUntil=s.day+2;s.mercs.find(x=>!g.isCaptain(x)).owed=7;}
 };
 await p.goto(url,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>typeof Game!=='undefined'&&Game.state);
 for(const variant of ['fail','exact','low','no-debt','lack','equal','grace']){
  await run('pay-'+variant,async()=>{
   await set('basic',payday,variant);
   const before=await p.evaluate(()=>{const s=Game.state,x=Game.paydayForecast();const n=document.querySelector('#grace-chip'),hud=[...document.querySelectorAll('.hud-stat')].find(e=>e.innerText.includes('정산 예정'));
    return {day:s.day,gold:s.gold,cap:Game.capBackPay(),line:Game.bankruptLine(),next:x.payDay,pay:[x.after,x.capAfter,x.debtAfter,x.lineAfter,x.bankrupt],hud:hud?.innerText,title:hud?.title,tipButton:hud?.querySelector('.tip-q')?.getAttribute('aria-label'),chip:n?.textContent,chipTitle:n?.title};});
   if(!before.hud)throw Error('no settlement card');
   const button=p.locator('.hud-stat').filter({hasText:'정산 예정'}).first().locator('.tip-q');let tooltip=null;
   if(await button.count()){if(tap)await act(button);else{await button.focus();await p.keyboard.press('Enter');} tooltip=await p.evaluate(()=>({text:document.querySelector('#tap-tip')?.textContent||null,focus:document.activeElement?.getAttribute('aria-label'),exp:document.activeElement?.getAttribute('aria-expanded')})); if(!tap){await p.keyboard.press('Escape');tooltip.afterEsc=await p.evaluate(()=>[!!document.querySelector('#tap-tip'),document.activeElement?.getAttribute('aria-label')]);}}
   const g=await layout(['.hud-stat .hud-stat-sub','#grace-chip','.hud-stat button']);
   if(variant==='fail'&&width===320)await shot('pay-warning');
   if(variant==='equal'||variant==='grace')return {before,tooltip,g};
   await next();await p.waitForFunction(day=>Game.state.day===day,before.day+1);
   const after=await p.evaluate(()=>[Game.state.day,Game.state.gold,Game.capBackPay(),Game.bankruptLine(),Game.state.over]);
   let modal=await M.isVisible()?await M.innerText():null;
   if(after[4]&&width===390)await shot('pay-end');
   return {before,tooltip,g,after,modal,match:before.pay[4]===(after[4]==='bankrupt'),showMatch:/이대로면\s*파산/.test(before.hud)===before.pay[4]};
  });
 }
 for(const x of ['rep','0','1','2','met','old']){
  await run('rank-'+x,async()=>{
   await set(x==='met'?'near':'basic',(g,s,k)=>{
    s.pendingReports=[];s.reportSlot=null;s.over=null;s.ending=null;
    s.gateRank=0;const gi=g.gateIndex(),n=RANKS[gi+1];
    if(k==='old'){delete s.paceRule;return;}
    s.rep=k==='rep'?n.rep-1:n.rep;
    const left=k==='met'?0:Number(k)||0;
    s.rankUpIdx=gi;s.rankUpDay=s.day-(g.rankCurve().dwell-left);
   },x);
   await go('companies');
   const before=await p.evaluate(()=>({e:Game.examStatus(),rep:Game.state.rep,rank:Game.rank().name,body:document.querySelector('.exam-box')?.innerText||null,tip:document.querySelector('#renown')?.title||[...document.querySelectorAll('[title]')].find(x=>x.title.includes('심사도 봅니다')||x.title.includes('심사 대기'))?.title||null}));
   if(x==='2'&&width===320)await shot('rank-dwell');
   if(x==='met'&&width===1280)await shot('rank-met');
   return {before,layout:await layout(['.exam-box','.exam-lead','.exam-dwell','.seal-gaps']),ok:x==='old'?!before.body:x==='2'?/아래 날수가/.test(before.body||''):x==='rep'?/따로 신청하지 않고/.test(before.body||''):/다음 날로 넘어가면/.test(before.body||'')};
  });
 }
 await run('herbs',async()=>{
  await set('basic',(g,s)=>{s.missions=[];s.pendingReports=[];s.reportSlot=null;s.herbs=0;s.companies.forEach(v=>v.missionId=null);s.mercs.forEach(x=>{x.status='idle';x.missionId=null;});});
  const rr=[];
  for(const typ of ['ready','sooner','same']){
   const x=await p.evaluate(typ=>{
    const g=Game,s=g.state,m=s.mercs.find(x=>x.companyId!=null&&x.status!=='quest'); m.status='injured';
    let k=0,o;
    for(k=1;k<=80;k++){
     m.injury=k;if(typ==='same')s.facilities.infirmary=5;const a=g.injuryBackDay(m),b=g.injuryBackDay({...m,injury:k-3});if((typ==='ready'&&k<=3)||(typ==='sooner'&&k>3&&b<a)||(typ==='same'&&k>3&&b===a)){o=[k,a,b];break;}
    }
    if(!o)return null;g.emit();return {mid:m.id,typ,o};
   },typ).catch(e=>({error:String(e)}));
   if(!x||x.error){rr.push(x);continue;}
   await go('companies');
   const row=p.locator('[data-fkey="merc-'+x.mid+'"]').first();
   if(await row.isVisible())await act(row);else await p.evaluate(id=>UI.openMerc(id),x.mid);
   x.visible=await M.innerText();x.layout=await layout(['.herb-eff','.merc-detail button']);
   rr.push(x);if(width===390&&typ==='same')await shot('herb-same');
   await act(modalBtn('닫기'));
  }
  return rr;
 });
 for(const k of ['external','external-safe','staff','staff-known','staff-safe']){
  await run('hire-'+k,async()=>{
   await set(k.startsWith('staff')?'scout':'basic',(g,s,k)=>{
    s.missions=[];s.pendingReports=[];s.reportSlot=null;s.day=g.nextPaydayDay()-1;s.graceUntil=0;
    s.companies=s.companies.filter(x=>x.own);s.companies.forEach(x=>x.missionId=null);
    s.mercs.forEach(x=>{x.status='idle';x.missionId=null;x.morale=65;delete x.owed;});
    const cap=s.mercs.find(x=>g.isCaptain(x));
    const Ext=k.startsWith('external'), opt=Ext?s.market[0]:g.staffCards().find(x=>g.staffSeatOpen(x.role)&&g.staffWageRange(x).lo!==g.staffWageRange(x).hi)||g.staffCards().find(x=>g.staffSeatOpen(x.role));
    if(!opt)throw Error('no hire case');
    if(k==='staff-known')opt.known=true;
    else if(!Ext){opt.known=false;opt.lo=0;opt.hi=2;}
    const wage=g.weeklyWageTotal(),line=g.bankruptLine(),fee=Ext?opt.signFee:g.staffAsk(opt);
    const wr=Ext?null:g.staffWageRange(opt);
    if(Ext)s.market=[opt];else {s.scout.staffCards=[opt];s.staff={};}
    cap.owed=line+401;s.gold=wage+401+(k.endsWith('-safe')?(Ext?fee+opt.upkeep+50:10000):Math.floor(fee/2));
    s.q126={opt:Ext?opt.id:opt.role,fee,range:wr,cap:cap.owed,start:g.paydayForecast().bankrupt};
    const make=()=>Ext?UI.h.forecastIf(st=>{const item={...opt,contractEnd:s.day+28,paysLeft:4};st.companies.push(item);return()=>st.companies.pop();},s.gold-fee):
     UI.h.forecastIf(st=>{const o=st.staff;st.staff={[opt.role]:{name:opt.name,wage:wr.hi}};return()=>st.staff=o;},s.gold-fee);
    s.q126.after=make().bankrupt;
   },k);
   const before=await p.evaluate(()=>Game.state.q126);
   await go('recruit');
   const loc=k.startsWith('external')?p.locator('.ext-pay button').first():p.locator('.staff-card[data-role="'+before.opt+'"]').getByRole('button',{name:/고용|교체/}).first();
   if(k!=='external-safe'||await loc.count())await act(loc);
   const warn=k.startsWith('external')?await p.locator('.ext-pay-warn').first().innerText().catch(()=>null):await M.innerText();
   const display=await layout(k.startsWith('external')?['.ext-pay-warn','.ext-pay button']:['.pay-ruin','.modal-actions button']);
   if(k==='external'&&width===320)await shot('external-warning');
   if(k==='staff'&&width===390)await shot('staff-warning');
   return {before,warn,display,match:/빚이 한도를 넘어 파산/.test(warn||'')===(before.after&&!before.start)};
  });
 }
 for(const k of ['base','staff','none','zero-bonus']){
  await run('tavern-'+k,async()=>{
   await set(k==='base'?'basic':'scout',(g,s,k)=>{
    s.pendingReports=[];s.reportSlot=null;
    if((k==='none'||k==='zero-bonus')&&s.staff)delete s.staff.clerk;
    if(k==='zero-bonus'){s.facilities.tavern=0;}
    if(k==='none'){s.branches={};for(const f of Object.values(s.factions||{}))if(f&&typeof f==='object')f.standing=0;}
    if(k==='staff'){s.staff=s.staff||{};s.staff.clerk={name:'가람',g:2,wage:550};s.facilities.tavern=Math.max(s.facilities.tavern,1);}
   },k);await go('facilities');
   const r=await p.evaluate(()=>{const x=document.querySelector('.tavern-now'),p=Game.scoutSendParts('home');return {text:x?.innerText||null,next:x?.nextElementSibling?.textContent||null,part:p,home:Game.scoutHomeCount(),send:Game.scoutSendCountText('home'),staff:Game.staffFx('clerk','home'),sendBonus:Game.staffFx('clerk','send')};});
   if(k==='staff'&&width===320){await p.locator('.tavern-now').scrollIntoViewIfNeeded();await shot('tavern-total');}
   return {r,display:await layout(['.tavern-now']),ok:!!r.text===(k!=='base'&&!!(r.part.extra||r.staff||r.sendBonus))};
  });
 }
 await run('rumor',async()=>{
  await set('basic',(g,s)=>{
   s.pendingReports=[];s.reportSlot=null;s.rep=0;s.capRumor=1;
   const k=CAPTAIN_PHASES.flatMap(ph=>ph.list).find(k=>!STARTER_CAPTAINS.includes(k)&&s.captains[k].status!=='joined');
   const loc=PROVINCE_KEYS.find(x=>PROVINCES[x].tier===2);
   const ph=g.captainPhase(k);if(ph)s.phases[ph.key]='open';
   s.captains[k]={status:'challenge',rumor:s.day,loc};delete s.branches[loc];
   s.q126={key:k,loc,rank:RANKS[PROVINCES[loc].tier].name,name:PROVINCES[loc].name};
  });
  const info=await p.evaluate(()=>({...Game.state.q126,why:Game.capRumorInfo(Game.state.q126.key)?.why}));await go('recruit');
  const card=p.locator('.cap-card[data-cap="'+info.key+'"]');const tx=await card.innerText();
  const rum=card.getByRole('button',{name:/소문|소재지/}).first();let detail=null, map=null;
  if(await rum.count()&&await rum.isVisible()){await act(rum);if(await M.isVisible()){detail=await M.innerText();await clear();}}
  const mapBtn=card.getByRole('button',{name:/지도에서 보기/}).first();if(await mapBtn.count()){await act(mapBtn);map=await P.innerText();}
  else{await go('map');const select=p.locator('#map-region');if(await select.count())await select.selectOption(info.loc).catch(()=>{});map=await P.innerText();}
  await p.evaluate(k=>{const g=Game;g.state.pendingReports.push({special:'dialog',captain:k,title:'소문 — '+CAPTAINS[k].name,lines:[[null,g.capRumorText(k)]],foot:g.capRumorGuide(k)});g.emit();},info.key);
  if(await M.isVisible())detail=await M.innerText();
  return {info,tx,detail,map:map?.split('\n').filter(x=>x.includes(info.name)||x.includes('소문:')||x.includes('등급 필요')).slice(0,15),layout:await layout(['.cap-rumor-line'])};
 });
 for(const k of ['with','legacy']){
  await run('trial-'+k,async()=>{
   await set('scout',(g,s,k)=>{
    s.pendingReports=[];s.reportSlot=null;
    const key=CAPTAIN_PHASES.flatMap(ph=>ph.list).find(k=>s.captains[k].status!=='joined'&&CAPTAINS[k].chapters?.length);
    const ph=g.captainPhase(key);if(ph)s.phases[ph.key]='open';
    s.captains[key]={...s.captains[key],status:'pursuing',ch:0,met:s.day-5,found:s.day-5,tAt:s.day-4};if(k==='legacy')delete s.captains[key].tAt;
    s.q126={key,day:s.captains[key].tAt||null};
   },k);const info=await p.evaluate(()=>({...Game.state.q126,keys:Game.capTrialKeys(),desc:Game.capTrialText(Game.state.q126.key,true)}));await go('recruit');
   const fold=p.locator('.cap-fold summary');if(await fold.count()&&await fold.getAttribute('data-open')!=='yes'&&!await p.locator('.cap-card[data-cap="'+info.key+'"]').count())await act(fold);
   const card=p.locator('.cap-card[data-cap="'+info.key+'"]');const cardT=await card.innerText();
   const tBtn=card.getByRole('button',{name:/조건에 맞는 의뢰 보기/}).first();if(await tBtn.count())await act(tBtn);else if(k==='legacy')await p.evaluate(key=>UI.nav.trial(key),info.key);else await go('contracts');const board=(await P.innerText()).split('\n').filter(x=>x.includes('시험을 낸')).slice(0,15);
   return {info,card:cardT.split('\n').filter(x=>x.includes('시험')||x.includes('의뢰')).slice(0,15),board,match:cardT.includes(info.desc),layout:await layout(['.cap-card .small'])};
  });
 }
 for(const vk of ['final-dispatch','final-dispatch-none'])await run(vk,async()=>{
  await set('near',(g,s,k)=>{s.pendingReports=[];s.reportSlot=null;if(k==='final-dispatch-none'){s.missions=[];s.companies.forEach(c=>c.missionId=null);s.mercs.forEach(m=>{if(m.status==='quest')m.status='idle';m.missionId=null;});}},vk);
  await go('contracts');const x=await p.evaluate(()=>{const q=Game.state.contracts.find(c=>c.final);return {q:q.id,due:Game.ownCompanies().filter(x=>x.missionId).map(co=>[co.name,Game.state.missions.find(m=>m.id===co.missionId)?.returnDay])};});
  await act(p.locator('[data-fkey="kings-'+x.q+'"],[data-fkey="dispatch-'+x.q+'"]').first());
  const before=await M.innerText();const a=M.locator('.pick[data-fkey^="co-"]:not([aria-disabled="true"])').first();if(await a.count()&&!await M.locator('.slot-line').count()&&await a.getAttribute('aria-checked')!=='true')await act(a.locator('.grow').first());
  const order=await p.evaluate(()=>{const m=document.querySelector('#modal .modal-body');const bracket=m.querySelector('.dispatch-bracket'),slots=m.querySelector('.slot-line'),go=[...m.querySelectorAll('button')].find(x=>x.textContent==='출격!');return {bracket:!!bracket,slot:!!slots,aboveGo:!!(slots&&go&&slots.compareDocumentPosition(go)&4),belowBracket:!!(bracket&&slots&&bracket.compareDocumentPosition(slots)&4),focus:document.activeElement?.textContent?.trim().slice(0,80)};});
  if(width===390&&vk==='final-dispatch')await shot('final-dispatch');
  return {x,before:before.split('\n').filter(t=>t.includes('출격 중인 직속')||t.includes('귀환 예정')),order,layout:await layout(['.own-out','.slot-line','.modal-actions button'])};
 });
 for(const k of ['multi','single','final','final-continues']){
  await run('battle-'+k,async()=>{
   await set(k==='single'?'multi':k==='final-continues'?'final':k,(g,s,k)=>{
    s.pendingReports=[];s.reportSlot=null;
    if(k==='single'){s.missions=s.missions.filter(m=>m.returnDay===s.day+1).slice(0,1);}
    if(k.startsWith('final')){const mt=s.missions.find(m=>m.contract.final);s.missions=[mt];s.day=mt.returnDay-1;
     if(k==='final-continues'){const active=s.calamity;let setup=false;for(const h of Object.keys(WORLD.rules.rebellion.leaders)){const a=g.sealsOf(h).find(z=>z.grade==='great'&&z.holds!==active&&s.seals[z.key]?.result!=='rise');if(!a)continue;
      s.calamity=null;let rb=s.rebellions?.[h]||g.triggerRebellion(h,'world');s.calamity=active;if(!rb||rb.end&&rb.end!=='won')continue;
      s.cornered[h]={...(s.cornered[h]||{}),done:s.day};s.seals[a.key]={result:'resonance',by:h,day:s.day};s.pendingReports=[];setup=true;break;}
      if(!setup||!g.deferredSealBreaks().length)throw Error('deferred branch not reached');}
    }
   },k);
   await next();
   const items=[],gathers=[],unseen=new Set();let result=null;
   for(let i=0;i<26;i++){
    if(!await M.isVisible()){await p.waitForTimeout(60);if(!await M.isVisible())break;}
    const x=await p.evaluate(()=>{const z=Game.state.reportSlot;const m=document.querySelector('#modal .modal-body');const btn=[...m.querySelectorAll('button')].filter(e=>e.getClientRects().length&&!e.disabled);return {t:(m.innerText||'').slice(0,550),b:btn.map(b=>[b.textContent.trim(),b.title]),day:Game.state.day,over:Game.state.over||null,report:z?.item?.quest?.title||z?.item?.special||null,st:z?.stage,goes:m.querySelector('.final-goes-on')?.textContent||null,outcome:z?.item?.outcome||null};});
    if(x.goes||x.outcome&&x.st==='report'&&k.startsWith('final')){ result=x; if(x.goes&&width===390)await shot('final-continues'); }
    if(x.t.startsWith('토벌대 집결')){gathers.push(x);if(k==='final'&&width===390)await shot('gather-all-no-tip');}
    const name=x.b.find(b=>skip.test(b[0]));
    if(name){
     const key=[x.report,x.t.split('\n')[0],name[0]].join('/');
     if(!unseen.has(key)){unseen.add(key);items.push({...x,layout:await layout(['.battle .modal-actions button'])});if(width===320&&k==='multi'&&items.length===1)await shot('multi-skip');if(width===390&&k==='final'&&items.length===1)await shot('final-skip');}
     await act(modalBtn(name[0]));continue;
    }
    if(x.over&&(!x.outcome||x.st==='report')){if(x.outcome){const b=modalBtn(/^(확인|닫기)$/);if(await b.count())await act(b).catch(()=>{});}break;}
    const b=modalBtn(/^(결과 보기|토벌전 ▶|확인|닫기|다음 ▶|다음|계속하기)$/);if(await b.count())await act(b);else break;
   }
   return {items,gathers,result,phase:await p.evaluate(()=>[Game.state.day,Game.state.over,Game.state.reportSlot?.item?.special||null])};
  });
 }
 fs.writeFileSync(path.join(out,width+'.json'),JSON.stringify(d,null,2));console.log(width,Object.keys(d.cases).length,Object.entries(d.cases).filter(([k,v])=>v.failure).map(([k,v])=>[k,v.failure.split('\n')[0]]),d.errors);await c.close();
}));}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
