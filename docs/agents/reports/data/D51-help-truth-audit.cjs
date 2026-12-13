'use strict';
// 기준판 b789a60, node + playwright. QA_URL: 기준판 루트, QA_SCOUT: tools/playtest/build.sh 로 만든 주소.
// 별도 프로필의 D1 새 저장만 사용. 화면 렌더와 실제 판단 함수를 읽고, 학습용 저장 상태에서만 조작.
const fs=require('node:fs'), path=require('node:path'), {chromium}=require('playwright');
const base=process.env.QA_URL||'http://127.0.0.1:18151', scout=process.env.QA_SCOUT||base+'/d51trial/index.html?scout=1';
const shots=process.env.QA_SHOTS;
async function run(browser, mode, width){
 const ctx=await browser.newContext({viewport:{width,height:900},hasTouch:width<640,isMobile:width<640});
 const p=await ctx.newPage(), errors=[];
 p.setDefaultTimeout(4500);p.on('pageerror',e=>errors.push(String(e)));
 await p.addInitScript(()=>{let x=51001;Math.random=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);localStorage.setItem('pixel-guild-bgm','{"on":false}');});
 const b=(name)=>p.getByRole('button',{name,exact:typeof name==='string'}).first();
 const shot=async k=>{if(shots){fs.mkdirSync(shots,{recursive:true});await p.screenshot({path:path.join(shots,k+'.jpg'),type:'jpeg',quality:62});}};
 const tab=k=>p.locator('.tab[data-tab="'+k+'"]').click();
 await p.goto(mode==='basic'?base:scout);await p.waitForFunction(()=>typeof Game==='object'&&Game.state?.mercs?.length);
 const starter=p.locator('.starter-card button').first();
 if(await starter.isVisible()) {await p.locator('.starter-help summary').click();await shot(mode+'-starter-help');await starter.click();}
 else if(await p.locator('#modal').isVisible()) {
   const welcome=p.locator('#modal button').first();await welcome.click();
   if(await starter.isVisible()) {await p.locator('.starter-help summary').click();await shot(mode+'-starter-help');await starter.click();}
 }
 await p.evaluate(()=>{Game.state.pendingReports=[];Game.state.reportSlot=null;UI.closeModal();Game.emit();});
 if(mode==='roll')await p.evaluate(()=>{Game.state.resolve='roll';Game.emit();});
 await p.locator('#menu-btn').click();
 const help=await p.locator('.help').innerText();
 const faq=await p.locator('.help li').count();
 await p.evaluate(()=>UI.closeModal());
 const ts={};for(const k of ['companies','contracts','facilities','recruit','shop','factions','map']){
  await tab(k); ts[k]=await p.evaluate(()=>({titles:[...new Set([...document.querySelectorAll('[title]')].filter(e=>e.offsetWidth&&e.getAttribute('title').trim()).map(e=>e.title))], buttons:[...document.querySelectorAll('button')].filter(e=>e.offsetWidth).length}));
 }
 const nums=await p.evaluate(()=>{
  const G=Game,s=G.state,m=s.mercs[0];return {
   mode:s.resolve,scout:s.scoutRule,staff:!!s.staff,rule:s.paceRule,
   stats:[Stats.KN.GRACE_DAYS,Stats.KN.GRACE_EVERY,Stats.KN.GUILD_FLOOR,Stats.KN.INJ_LOW,Stats.KN.COND_EXP,Stats.KN.DEBT_WEEKS],
   room:[G.companySize(),G.unitSlots(),G.maxCompanies(),MAX_DISPATCH,KINGS_SLOTS],cohesion:[0,50,100].map(cohesion=>G.cohesionMul({cohesion})),
   moods:[24,25,44,45,79,80].map(morale=>G.moraleState({morale}).mul),fatigue:[49,50,79,80].map(fatigue=>G.fatigueState({fatigue}).mul),
   growth:[0,60,100,120].map(a=>G.gvMul(a)), ref:G.REFINE_MAX, seal:G.rkT().sealGate, trial:SCOUT_RULES.capEvent.test,need:SCOUT_RULES.capEvent.need,
   realm:{cap:WORLD.rules.conquest.at,rebuff:WORLD.rules.conquest.hostileAt,lose:WORLD.rules.conquest.loseShare,scourge:WORLD.rules.scourge.max,corner:WORLD.rules.cornered},
   noAideKit:Object.keys(FACTIONS).filter(f=>FACTIONS[f].elite&&!ELITE_AIDE[f]), cost:[G.weeklyWageTotal(),G.bankruptLine()],
   march:[1,2,3].map(d=>G.marchFatigue(d)), heal:[G.dailyHeal(m),G.dailyRest({...m,status:'idle'}),G.dailyRest({...m,status:'injured'})]
  };
 });
 const obs={};
 if(mode==='scout'){
  await tab('companies');
  const before=await p.evaluate(()=>{
   const G=Game,s=G.state;s.gold=20000;s.lastFeast=-99;
   const a=s.mercs.find(x=>!G.isCaptain(x));a.trait='cheerful';delete a.trait2;delete a.trait3;delete a.nature;a.morale=60;a.fatigue=10;a.status='injured';a.injury=7;
   const c=s.mercs.find(x=>G.isCaptain(x));c.morale=95;c.fatigue=20;
   const g={a:a.id,c:c.id,gold:s.gold,fee:G.feastCost(),fx:G.hasFx(a),gain:G.traitFx(a,'moraleGain')};
   G.emit();return g;
  });
  const f=b(/연회 열기/);const title=await f.getAttribute('title');await f.click();
  obs.feast={...before,title,after:await p.evaluate(({a,c})=>({gold:Game.state.gold,v:[a,c].map(id=>{const m=Game.state.mercs.find(x=>x.id===id);return [m.morale,m.fatigue,m.status];})}),before)};
  obs.idle=await p.evaluate(()=>{
   const G=Game,s=G.state;s.day=8;s.pendingReports=[];s.reportSlot=null;
   s.facilities.dorm=3;
   const a=s.mercs.find(x=>!G.isCaptain(x));a.morale=65;a.lastQuest=1;a.status='idle';a.fatigue=70;
   s.gold=25000; const expected=G.dailyRest(a),before={morale:a.morale,fatigue:a.fatigue};
   G.nextDay();return {day:s.day,dorm:s.facilities.dorm,expected,before,after:{morale:a.morale,fatigue:a.fatigue},calmAt:G.facT().dorm.calmAt};
  });
  obs.pay=await p.evaluate(()=>{
   const G=Game,s=G.state;s.day=15;s.gold=20000;s.pendingReports=[];s.reportSlot=null;
   for(const m of s.mercs){delete m.owed;m.morale=60;}
   const a=s.mercs.find(x=>!G.isCaptain(x));a.trait='cheerful';delete a.trait2;delete a.trait3;
   const fx=G.traitFx(a,'moraleGain');G.weeklyPayday();return {fx,morale:a.morale};
  });
  obs.facility=await p.evaluate(()=>{
   const G=Game,s=G.state,l=(s.facilities.tavern=1),before=[FACILITIES.tavern.desc(l),G.scoutSendCount(),G.scoutHomeCount()];
   s.staff.clerk={name:'검수 접수원',g:2,wage:550};G.emit();
   return {l,before,after:[FACILITIES.tavern.desc(l),G.scoutSendCount(),G.staffFx('clerk','send'),G.scoutHomeCount(),G.scoutWeekly()]};
  });
  await tab('facilities');await shot('facility-clerk');
  obs.herb=await p.evaluate(()=>{
   const G=Game,s=G.state,a=s.mercs.find(x=>!G.isCaptain(x));s.facilities.infirmary=2;s.herbs=1;
   a.status='injured';a.injury=8;
   const before=[a.injury,G.dailyHeal(a),G.injuryBackDay(a)-s.day];
   G.useHerb(a.id);return {before,after:[a.injury,G.injuryBackDay(a)-s.day]};
  });
  obs.restTrait=await p.evaluate(()=>{
   const G=Game,s=G.state,a=s.mercs.find(x=>!G.isCaptain(x));s.facilities.dorm=0;s.facilities.infirmary=0;
   a.status='idle';a.trait='vigor';delete a.trait2;delete a.trait3;a.fatigue=80;
   const v=G.dailyRest(a),gain=G.traitFx(a,'rest');return {v,gain,injured:G.dailyRest({...a,status:'injured'})};
  });
  await tab('facilities');
  obs.external=await p.evaluate(()=>{
   const G=Game,s=G.state,c=s.companyMarket?.[0]||s.extMarket?.[0]||s.market?.[0];if(!c)return {missing:true};
   const cap=s.mercs.find(x=>G.isCaptain(x));cap.owed=1200;
   s.gold=c.signFee+G.paydayTotal()-G.capBackPay()+c.upkeep+10;G.emit();
   const div=document.createElement('div');UI.tabs.facilities(div);
   return {c:c.name,fee:c.signFee,charge:G.paydayTotal()+c.upkeep,left:s.gold-c.signFee,arrears:G.capBackPay(),body:[...div.querySelectorAll('.ext-pay')].map(e=>e.innerText).slice(0,2)};
  });
  if(!obs.external.missing){
   const card=p.locator('.ext-pay').first();
   await card.getByRole('button',{name:/4주 계약/}).click();obs.external.warn=await card.locator('.ext-pay-warn').innerText();
   await shot('external-pay-warning');await card.getByRole('button',{name:'취소',exact:true}).click();
   await p.evaluate(()=>Game.contractCompany((Game.state.companyMarket||Game.state.extMarket||Game.state.market)[0].id));
   obs.external.real=await p.evaluate(()=>{const z=Game.paydayForecast();return {after:z.after,reBackSum:z.reBackSum,staffLeave:z.staffLeave,extLeave:z.extLeave,mercLeave:z.mercLeave,short:z.short};});
  }
  obs.refine=await p.evaluate(()=>{
   const G=Game,s=G.state;const t={id:s.nextId++,name:'검수 전설 장비',tier:5,bonus:{str:8,dex:6},price:2000};
   s.gold=20000;s.inventory.push(t);const before={sell:G.sellPrice(t),gold:s.gold,bonus:{...t.bonus},prices:[]};
   for(let i=0;i<5;i++){before.prices.push(G.refineCost(t));G.refine(t.id);}
   return {before,after:{sell:G.sellPrice(t),gold:s.gold,bonus:t.bonus,ref:t.ref,canRefine:G.canRefine(t.id)}};
  });
  obs.end=await p.evaluate(()=>{
   const G=Game,s=G.state,f=G.aliveFactions()[0],cap=CAPITALS[f], other=G.aliveFactions()[1];s.totalWar=null;s.calamity=null;s.over=null;s.ending=null;
   PROVINCE_KEYS.slice(0,WORLD.rules.conquest.at+2).forEach(p=>G.setOwner(p,f));
   if(cap)G.setOwner(cap,f);
   s.factions[f].standing=0;
   s.annih={f,day:s.day,end:null};const held=G.endingDaily(), before=G.provincesOf(f).length, during=!!s.over;
   const div=document.createElement('div');UI.tabs.factions(div);const tooltip=[...div.querySelectorAll('[title]')].map(e=>e.title).find(t=>t.includes('제패 결말'));
   s.annih.end='peace';const ended=G.endingDaily();return {f,other,cap,before,held,during,tooltip,ended,ending:s.ending?.key||s.ending?.type||Boolean(s.over)};
  });

 }
 if(mode==='basic'){
  const i=await p.evaluate(()=>{const s=Game.state;return s.contracts.find(x=>!x.campaign&&!x.story&&!x.final)?.id;});
  await tab('contracts');if(i){await p.locator('[data-fkey="dispatch-'+i+'"]').click();const pbody=p.locator('#modal .modal-body');obs.prep=(await pbody.innerText()).slice(0,3500); const tooltip=pbody.getByRole('button',{name:'권장 인원 설명 보기'}).first();if(await tooltip.isVisible()){await tooltip.tap();obs.prepTip=await p.locator('.tap-tip').first().innerText();await shot('dispatch-tip');}await p.evaluate(()=>UI.closeModal());}
  obs.rest=await p.evaluate(()=>{
   const G=Game,s=G.state,a=s.mercs.find(m=>!G.isCaptain(m));s.day=2;s.gold=20000;
   a.status='idle';a.trait='hardy';a.fatigue=90;a.morale=90;a.lastQuest=s.day;
   const v=[G.dailyRest(a),a.morale,a.fatigue,G.facT().dorm.rest];G.nextDay();return {v,day:s.day,after:[a.morale,a.fatigue]};
  });
 }
 if(mode==='roll'){
  await tab('contracts');
  const r=await p.evaluate(()=>{const G=Game,s=G.state,c=s.contracts.find(x=>!x.campaign&&!x.story&&!x.final);c.size=12;G.emit();return {id:c.id};});
  const tooltip=p.getByRole('button',{name:'권장 인원 설명 보기'}).first();
  if(await tooltip.isVisible()){await tooltip.tap();obs.rollTip=await p.locator('.tap-tip').first().innerText();await shot('roll-size-tip');await tooltip.tap();}
  obs.rollGreat=await p.evaluate(id=>{
   const G=Game,s=G.state,c=s.contracts.find(x=>x.id===id),co=G.ownCompanies()[0],unit={companyId:co.id,memberIds:G.availableMembers(co).map(m=>m.id)};
   const u=[unit],count=G.unitsHeadcount(u);
   const seed=Array.from({length:100},(_,i)=>i+1).find(i=>Stats.rng(i)()<.05);
   G.resolveMission({id:900001,units:u,contract:c,startDay:s.day,returnDay:s.day+1,chance:1,rseed:seed});
   const report=s.pendingReports.find(x=>x.quest?.id===c.id);
   return {count,want:c.size,seed,result:report?.outcome};
  },r.id);
  obs.groups=await p.evaluate(()=>{
   const G=Game,s=G.state;const key=Object.keys(CAPTAINS).find(k=>CAPTAINS[k].chapters?.length===2);
   const co=G.ownCompanies()[0];
   return {key,n:CAPTAINS[key].chapters.length,resolve:s.resolve,mode:G.battleMode(),count:G.unitsOf(co).length};
  });
 }
 return {mode,width,faq,help,ts,nums,obs,errors};
}
(async()=>{const b=await chromium.launch({executablePath:process.env.QA_CHROMIUM||(fs.existsSync('/tmp/chromium')?'/tmp/chromium':undefined),headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
try{const r=await Promise.all([['basic',390],['scout',1280],['roll',390]].map(x=>run(b,...x)));console.log(JSON.stringify(r,null,2));}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
