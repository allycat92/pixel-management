'use strict';
// D52 / pinned 761cac0. All browser state is disposable. Hooks only snapshot execution and preserve original return values.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const root=process.env.QA_ROOT||process.cwd(), out=process.env.QA_OUT||'/tmp/d52-results',url=process.env.QA_URL||'http://127.0.0.1:18152';
fs.mkdirSync(out,{recursive:true});
const js=(x)=>JSON.parse(JSON.stringify(x));
function monitor(){
 const G=Game,C=x=>JSON.parse(JSON.stringify(x)), X=window.audit={log:[],pay:[],mission:[],daily:[],report:[],actions:[],world:[],boss:[]};
 const member=m=>[m.name,m.status,m.injury||0,m.morale,m.fatigue,m.level,m.exp,m.xpBank||0,m.owed||0,G.wage(m),m.companyId,m.missionId??null];
 const snap=()=>{const s=G.state;return {day:s.day,gold:s.gold,rep:s.rep,fallen:s.stats.fallen,merc:Object.fromEntries(s.mercs.map(m=>[m.id,member(m)])),staff:C(s.staff||{}),provinces:Object.fromEntries(Object.entries(s.provinces).map(([k,v])=>[k,[v.owner,v.control]])),ext:G.extCompanies().map(c=>[c.id,c.name,c.size,c.loyalty,c.paysLeft,c.contractEnd,c.missionId]),missions:s.missions.map(m=>[m.id,m.contract.id,m.returnDay]),standing:Object.fromEntries(Object.keys(s.factions).map(k=>[k,G.standing(k)])),inv:s.inventory.map(i=>[i.id,i.name]),seals:C(s.seals||{}),st:s.sealReady||null,sw:C(s.sealWait||null),cal:s.calamity,scourge:C(s.scourge||null),ending:C(s.ending||null),wars:s.wars.map(w=>[w.a,w.b]),cap:Object.fromEntries(Object.entries(s.captains||{}).map(([k,c])=>[k,[c.status,c.ch,c.tp,c.tDone,c.tClr,c.rumor,c.met]]))};};
 window.auditSnap=snap;
 let active=null;
 const wrap=(k,fn)=>{const a=G[k]; G[k]=function(...args){return fn.call(this,a,args);};};
 wrap('log',function(a,args){X.log.push([this.state.day,...args]);return a.apply(this,args);});
 wrap('transferProvince',function(a,args){const [p,to]=args,before=this.owner(p),i=X.log.length,r=a.apply(this,args),after=this.owner(p);X.world.push({type:'transfer',day:this.state.day,p,region:PROVINCES[p].name,before,after,to,fromName:FACTIONS[before].name,toName:FACTIONS[to].name,log:X.log.slice(i)});return r;});
 for(const k of ['startWar','endWar'])wrap(k,function(a,args){const [f,g,silent]=args,before=this.atWar(f,g),i=X.log.length,r=a.apply(this,args),after=this.atWar(f,g);X.world.push({type:k,day:this.state.day,f,g,names:[FACTIONS[f].name,FACTIONS[g].name],silent,before,after,log:X.log.slice(i)});return r;});
 wrap('defeatBoss',function(a,args){const [p]=args, z=this.owner(p),b=snap(),i=X.log.length,r=a.apply(this,args),e=snap();X.boss.push({day:b.day,p,region:PROVINCES[p].name,who:FACTIONS[z].short,standing:e.standing[z]-b.standing[z],loot:e.inv.filter(t=>!b.inv.some(v=>v[0]===t[0])),log:X.log.slice(i)});return r;});

 wrap('gainExp',function(a,args){const [m,,,src]=args;if(!active||src!=='mission')return a.apply(this,args);
   const before=[m.level,m.exp,m.xpBank||0],spent=[];const ret=a.apply(this,args);
   const now=[m.level,m.exp,m.xpBank||0];for(let l=before[0];l<now[0];l++)spent.push(this.expToNext({...m,level:l}));
   active.xp.push({id:m.id,before,now,delta:now[1]+now[2]-before[1]-before[2]+spent.reduce((a,b)=>a+b,0),out:C(args[4]||{})});return ret;});
 wrap('dispatch',function(a,args){const before=snap(),ret=a.apply(this,args),after=snap();X.actions.push({kind:'dispatch',before,after});return ret;});
 wrap('applyContractEffects',function(a,args){if(!active)return a.apply(this,args);const before=snap(),ret=a.apply(this,args),after=snap();active.payout={gold:before.gold-active.before.gold,rep:before.rep-active.before.rep,before,after,standing:C(args[2].standing||[]),control:C(args[2].control||[])};return ret;});
 wrap('resolveMission',function(a,args){const before=snap(),i=X.log.length,prev=new Set(this.state.pendingReports),m=args[0];const row={mid:m.id,rseed:m.rseed??m.spec?.seed,cid:m.contract.id,title:m.contract.title,before,xp:[]};const old=active;active=row;
  try{const ret=a.apply(this,args);const r=this.state.pendingReports.find(z=>!prev.has(z)&&z.quest?.id===m.contract.id&&z.outcome);row.after=snap();row.logs=X.log.slice(i);if(r){row.report=C({gold:r.gold,rep:r.rep,standing:r.standing,control:r.control,loot:r.loot,notes:r.notes,members:r.members.map(x=>({id:x.id,name:x.name,injury:x.injury,dead:x.dead,exp:x.exp,dm:x.dm})),outcome:r.outcome,days:r.day});}X.mission.push(row);return ret;}finally{active=old;}
 });
 wrap('weeklyPayday',function(a,args){const before=snap(),guess=this.paydayForecast(this.state.day),i=X.log.length,pr=this.state.pendingReports.length,ret=a.apply(this,args);
 X.pay.push({before,after:snap(),guess:C(guess),logs:X.log.slice(i),report:C(this.state.pendingReports.slice(pr).filter(r=>r.special==='grace'))});return ret;});
 wrap('dayRun',function(a,args){const before=snap(),i=X.log.length,ret=a.apply(this,args); X.daily.push({before,after:snap(),logs:X.log.slice(i)});return ret;});
}
async function play(b,name,width){
 const touch=width===390,ctx=await b.newContext({viewport:{width,height:touch?844:900},isMobile:touch,hasTouch:touch}),p=await ctx.newPage();
 p.setDefaultTimeout(5200);const errors=[],problems=[],sent=[],screens=[],M=p.locator('#modal .modal-body');
 p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error'&&/하루 넘기기|Error:/.test(m.text()))errors.push(m.text());});
 await p.addInitScript(seed=>{let x=seed;Math.random=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);localStorage.setItem('pixel-guild-bgm','{"on":false}');},name==='basic'?12051:12052);
 await p.goto(name==='scout'?url+'/trial/index.html?scout=1':url);await p.waitForFunction(()=>typeof Game==='object'&&Game.state);
 await p.evaluate(monitor);
 const act=l=>touch?l.tap():l.click(), button=(n,r=M)=>r.getByRole('button',{name:n,exact:true}).first();
 const ack=async()=>{for(let j=0;j<35;j++){
   await p.waitForTimeout(55);if(!await M.isVisible())break;
   const t=await M.innerText(), ns=(await M.locator('button:visible:enabled').allTextContents()).map(x=>x.trim()), tag=await p.evaluate(()=>{const r=Game.state.reportSlot?.item;return {day:Game.state.day,s:r?.special,q:r?.quest?.id,qd:r?.day,title:r?.title};});
   if(!ns.includes('결과 보기 ▶▶'))await p.evaluate(({t,tag})=>{const a=audit.report;if(!a.length||a.at(-1).t!==t||a.at(-1).tag.day!==tag.day)a.push({t,tag});},{t,tag});
   if((tag.q||tag.s==='grace'||tag.s==='news')&&!ns.includes('결과 보기 ▶▶')&&!screens.includes(tag.s||'return')){const f=name+'-'+(tag.s||'return');screens.push(tag.s||'return');await p.screenshot({path:path.join(out,f+'.jpg'),type:'jpeg',quality:58});}
   const n=['모두 건너뛰기','결과 보기 ▶▶','확인','다음 ▶','다음','계속하기','닫기'].find(x=>ns.includes(x))||ns.find(x=>/와 시작한다|과 시작한다/.test(x))||ns.find(x=>/맞이하기|받아들|수락|계속|다음|진행|좋다|도와/.test(x));
   if(!n){if(ns.some(x=>x==='새 게임'))break;problems.push({tag,t:t.slice(0,360),ns});break;}
   const bb=button(n);if(await bb.isVisible())await act(bb);
  }};
 let fatal,last;
 try{
  await ack();
  for(let i=0;i<121;i++){
   const now=await p.evaluate(()=>({d:Game.state.day,over:Game.state.over}));if(now.d>=120||now.over)break;
   await act(p.locator('.tab[data-tab="contracts"]'));
   const list=await p.evaluate(()=>{const G=Game,s=G.state,A=[];for(const c of s.contracts){
    const z=document.querySelector('[data-fkey="dispatch-'+c.id+'"]');if(!z||z.disabled||c.final)continue;
    for(const co of G.ownCompanies()){if(co.missionId)continue;const ids=G.availableMembers(co).filter(m=>m.fatigue<80||m.hero===c.story?.hero&&m.hero).map(m=>m.id);
      if(!ids.length)continue;const us=[{companyId:co.id,memberIds:ids}];if(G.storyHeroMissing(c,us))continue;
      try{A.push({id:c.id,co:co.id,name:c.title,r:G.forecast(G.muster(c,us)).R,boss:!!c.boss,d:c.days});}catch{}
    }}
    return A.sort((a,b)=>b.r-a.r);
   });
   if(list.length){
    let x=list[0];if(sent.length%6===4)x=list.find(v=>v.boss)||x;
    if(now.d>14&&sent.length%7===6)x=list.find(v=>v.r<.96&&v.r>.55)||x;
    await act(p.locator('[data-fkey="dispatch-'+x.id+'"]'));
    const group=M.locator('.pick[data-fkey="co-'+x.co+'"]');if(await group.getAttribute('aria-checked')!=='true')await act(group.locator('.grow').first());
    if(await button('출격!').isEnabled()){await act(button('출격!'));sent.push({...x,day:now.d});}else await act(button('취소'));
   }
   await p.waitForTimeout(125);await act(p.locator('#next-day'));await ack();
   const d=await p.evaluate(()=>Game.state.day);if(d<=now.d)throw Error('day did not advance '+d);
   if(i%15===0)console.log(name,d,sent.length);
  }
  await act(p.locator('.tab[data-tab="log"]'));const logs=await p.locator('#panel').innerText();fs.writeFileSync(path.join(out,name+'-ui-log.txt'),logs);
 }catch(e){fatal=String(e);}
 const result=await p.evaluate(()=>({last:auditSnap(),audit,raw:localStorage.getItem('pixel-guild-save-v4')}));
 last=result.last;fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify({fatal,errors,problems,sent,...result}));
 console.log(JSON.stringify({name,day:last.day,fatal,errors,problems,days:result.audit.daily.length,dispatch:sent.length,mission:result.audit.mission.length,pay:result.audit.pay.length,logs:result.audit.log.length,ui:result.audit.report.length}));
 await ctx.close();
}
async function main(){if(process.argv[2]==='analyze'){console.log(JSON.stringify(analyze(),null,2));return;}const b=await chromium.launch({headless:true,executablePath:process.env.QA_CHROMIUM||(fs.existsSync('/tmp/chromium')?'/tmp/chromium':undefined),args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});try{const which=process.argv[2];if(which==='end')await endings(b);else if(which==='edge')await edges(b);else await Promise.all([['basic',390],['scout',1280]].filter(x=>!which||x[0]===which).map(x=>play(b,...x)));}finally{await b.close();}}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
async function endings(b){
 const {run}=require(path.join(root,'tools/sim/bot.js'));
 const specs=['conquest-ally','conquest-neutral','liberation-other','liberation-guild','liberation-early','hegemony-share','hegemony-home','salvation','darkness','bankrupt','empty'];
 let base;try{run(52007,60,'all',{resolve:'battle',onDay(G){if(G.state.day===45){base=js(G.state);throw Error('D52 pre-ending captured');}}});}catch(e){if(e.message!=='D52 pre-ending captured')throw e;}
 if(!base)throw Error('bot save did not reach day 45');
 base.pendingReports=[];base.reportSlot=null;base.missions=[];base.contracts=[];base.ending=null;base.over=null;
 base.companies.forEach(x=>x.missionId=null);base.mercs.forEach(m=>{if(m.status==='quest')m.status='idle';delete m.missionId;});
 const results=[];for(const kind of specs){results.push(await (async()=>{
  const c=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true}),p=await c.newPage();p.setDefaultTimeout(5500);
  const errors=[];p.on('pageerror',e=>errors.push(String(e)));
  await p.addInitScript(s=>{if(!sessionStorage.getItem('d52-seed')){localStorage.setItem('pixel-guild-save-v4',JSON.stringify(s));sessionStorage.setItem('d52-seed','1');}localStorage.setItem('pixel-guild-bgm','{"on":false}');let x=52007;Math.random=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);},base);
  await p.goto(url,{waitUntil:'domcontentloaded',timeout:18000});await p.waitForFunction(()=>Game.state?.day>=45);
  const expected=await p.evaluate(kind=>{
   const G=Game,s=G.state, f=G.aliveFactions().sort((a,b)=>G.provincesOf(b).length-G.provincesOf(a).length)[0],by=G.aliveFactions().find(k=>k!==f),cap=CAPITALS[f],cal='dead';
   s.annih=null;s.totalWar=null;s.calamity=null;s.calamityDefeated=false;s.calamityLog=[];s.sealWait=null;s.tiebreak=null;
   const give=(owner,n,skip=[])=>{for(const q of PROVINCE_KEYS){if(G.provincesOf(owner).length>=n)break;if(!skip.includes(q)&&G.owner(q)!==owner)G.setOwner(q,owner);}};
   const place=(n)=>{G.setOwner(cap,f);give(f,n,Object.values(CAPITALS).filter(x=>x!==cap));};
   if(kind.startsWith('conquest')){
     place(46);s.factions[f].standing=kind.endsWith('ally')?90:0;G.endingDaily();
   }else if(kind.startsWith('liberation')){
     place(46);s.factions[f].standing=-90;
     if(kind!=='liberation-early') {s.totalWar={f,day:s.day-6,home:homeProvince(),start:46};}
     G.setOwner(cap,by);
     if(kind==='liberation-guild'){s.guildCaps=s.guildCaps||{};s.guildCaps[f]={by,day:s.day-2};}
     G.endingDaily();
   }else if(kind.startsWith('hegemony')){
     place(kind.endsWith('share')?G.totalWarLose():46);
     s.totalWar={f,day:s.day-7,home:homeProvince(),start:45};
     if(kind.endsWith('home'))G.setOwner(homeProvince(),f); else if(homeProvince()!==cap&&G.owner(homeProvince())===f){G.setOwner(homeProvince(),by);give(f,G.totalWarLose(),[homeProvince(),...Object.values(CAPITALS)]);}
     G.endingDaily();
   }else if(kind==='salvation'){
     s.calamity=cal;G.defeatCalamity();
   }else if(kind==='darkness'){
     s.calamity=cal;s.factions[cal]=s.factions[cal]||{standing:-100,mod:0};give(cal,G.darknessAt());G.worldDaily();
   }else{
     if(kind==='bankrupt'){s.gold=-5000;G.log('시험 저장: 앞날의 길드 명성 '+s.rep,'event');s.rep-=211;}
     else {s.gold=0;s.mercs=[];s.companies=s.companies.filter(c=>c.own);s.companies.forEach(c=>{c.leaderId=null;c.aideId=null;});}
     G.nextDay();
   }
   const rec=s.ending;
   const actual={key:s.over,day:s.day,rep:s.rep,gold:s.gold,completed:s.stats.completed,failed:s.stats.failed,fallen:s.stats.fallen,capBack:G.capBackPay(),line:G.bankruptLine(),f:rec?.f&&FACTIONS[rec.f]?.name,cal:rec?.cal&&FACTIONS[rec.cal]?.name,leader:rec?.cal&&FACTIONS[rec.cal]?.leader,cap:rec?.f&&PROVINCES[CAPITALS[rec.f]]?.name,by:rec?.by&&FACTIONS[rec.by]?.name,n:rec?.f?G.provincesOf(rec.f).length:rec?.cal?G.provincesOf(rec.cal).length:null,holder:rec?.f&&G.owner(CAPITALS[rec.f]),home:PROVINCES[homeProvince()].name};
   const queue=s.pendingReports;const ix=queue.findIndex(r=>r.special==='ending'||r.special==='bankrupt'||r.special==='empty');if(ix<0)throw Error('no ending '+kind+' '+JSON.stringify(actual));
   if(kind!=='bankrupt'&&kind!=='empty'){s.pendingReports=[queue[ix]];s.reportSlot=null;G.save();G.emit();}return {actual,rec};
  },kind);
  const M=p.locator('#modal .modal-body');
   for(let i=0;i<26;i++){const t=await M.innerText();if(M&&/게임 오버|새 게임/.test(t))break;
    const xb=M.locator('button:visible:enabled').first();if(!await xb.count())break;await xb.tap();
   }
   const text=await M.innerText(),buttons=await M.locator('button').allTextContents();
  await p.screenshot({path:path.join(out,'ending-'+kind+'.jpg'),type:'jpeg',quality:58});
  await p.reload({waitUntil:'domcontentloaded',timeout:18000});await p.waitForFunction(()=>Game.state?.over);
  const again=await M.innerText();await c.close();
  return {kind,...expected,text,buttons,reload:text===again,errors};
 })().catch(e=>({kind,error:String(e)})));}
 fs.writeFileSync(path.join(out,'endings.json'),JSON.stringify(results,null,2));
 console.log(results.map(x=>({kind:x.kind,key:x.actual?.key,n:x.actual?.n,day:x.actual?.day,reload:x.reload,errors:x.errors,error:x.error})));
}
async function edges(b){
 const c=await b.newContext({viewport:{width:1280,height:900}}),p=await c.newPage();p.setDefaultTimeout(4500);
 const errors=[];p.on('pageerror',e=>errors.push(String(e)));
 await p.addInitScript(()=>{let x=52008;Math.random=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);localStorage.setItem('pixel-guild-bgm','{"on":false}');});
 await p.goto(url+'/trial/index.html?scout=1',{waitUntil:'domcontentloaded'});
 const M=p.locator('#modal .modal-body');
 for(let i=0;i<12&&await M.isVisible();i++){
  const btn=M.locator('button:visible:enabled').first();if(!await btn.count())break;await btn.click();
 }
 await p.evaluate(monitor);
 const r=await p.evaluate(()=>{
  const G=Game,s=G.state,a=s.mercs.find(m=>!G.isCaptain(m)),cap=s.mercs.find(m=>G.isCaptain(m));s.day=8;s.gold=0;s.graceUntil=15;s.graceStart=8;
  for(const m of s.mercs){m.morale=m===cap?6:m===a?4:3;m.trait='none';delete m.trait2;delete m.trait3;delete m.owed;}
  s.pendingReports=[];s.reportSlot=null;
  G.weeklyPayday();
  const one=audit.pay.at(-1);G.emit();
  return {one,staff:!!s.staff};
 });
 r.firstText=await M.innerText();await p.screenshot({path:path.join(out,'grace-pay.jpg'),type:'jpeg',quality:62});
 const xb=M.getByRole('button',{name:'확인',exact:true});if(await xb.isVisible())await xb.click();
 r.second=await p.evaluate(()=>{const G=Game,s=G.state;s.day=15;s.gold=0;s.pendingReports=[];s.reportSlot=null;G.weeklyPayday();G.emit();return audit.pay.at(-1);});
 r.secondText=await M.innerText();const xb2=M.getByRole('button',{name:'확인',exact:true});if(await xb2.isVisible())await xb2.click();
 r.third=await p.evaluate(()=>{const G=Game,s=G.state;s.day=22;s.gold=0;s.pendingReports=[];s.reportSlot=null;G.weeklyPayday();G.emit();return audit.pay.at(-1);});
 r.campaign=await p.evaluate(()=>{
  const G=Game,s=G.state;
  const [from,to]=G.aliveFactions(),p=G.provincesOf(from).find(x=>!G.isCapital(x));s.provinces[p].control=12;
  if(!G.atWar(to,from))G.startWar(to,from,true);
  const q={id:s.nextId++,title:'검수 결전',type:'battle',cat:'war',province:p,target:from,issuer:to,campaign:{side:'attack',attacker:to,defender:from,slots:1}};
  const report={standing:[],control:[],notes:[]}, i=audit.log.length;
  const before=[G.owner(p),s.provinces[p].control];
  G.applyContractEffects(q,'success',report,()=>.99);
  return {region:PROVINCES[p].name,from:FACTIONS[from].name,to:FACTIONS[to].name,before,after:[G.owner(p),s.provinces[p].control],report,logs:audit.log.slice(i)};
 });
 r.lootDeath=await p.evaluate(()=>{
   const G=Game,s=G.state;s.resolve='roll';s.facilities.infirmary=0;s.gold=10000;
   const co=G.ownCompanies()[0];
   // Use unmodified recruitment API into a disposable roster if the grace case removed the troops.
   for(let i=0;i<3;i++){const m=G.makeMerc?G.makeMerc('rogue',1):null;if(!m)continue;s.mercs.push(m);m.id=s.nextId++;m.trait='none';m.status='idle';G.assign(m.id,co.id,'member');}
   const ms=G.availableMembers(co);const a=ms.find(m=>!G.isCaptain(m));if(!a)return {missing:true};
   a.cls='rogue';a.adv='thief';a.level=11;
   const q=s.contracts.find(x=>!x.campaign&&!x.story&&!x.final&&!x.boss&&!x.capStory);const units=[{companyId:co.id,memberIds:ms.map(m=>m.id)}];
   const z={id:900052,contract:q,units,startDay:s.day-1,returnDay:s.day,chance:1,rseed:1};
   for(let seed=1;seed<2048;seed++){z.rseed=seed;if(Stats.rng(seed)()<.20&&G.missionRng(z,0x6c6f6f)()<G.partyMods(ms).loot)break;}
   G.resolveMission(z);const loot=audit.mission.at(-1);const deadSave=JSON.parse(JSON.stringify(s));
   const runs=[];for(let seed=1;seed<=150;seed++){
    G.state=JSON.parse(JSON.stringify(deadSave));const m={...z,id:z.id+1,rseed:seed,chance:.03};G.resolveMission(m);
    const d=audit.mission.at(-1);
    if(d.report.members.some(x=>x.dead)){runs.push(d);break;}
   }
   return {loot,runs};
 });
 r.war=await p.evaluate(()=>{const G=Game,s=G.state;
  const pair=G.aliveFactions().flatMap((a,i,all)=>all.slice(i+1).map(b=>[a,b])).find(([a,b])=>!G.atWar(a,b));if(!pair)return null;
  const [a,b]=pair;s.factions[a].standing=-90;s.factions[b].standing=0;const i=s.pendingReports.length;G.startWar(a,b);
  return {names:pair.map(k=>FACTIONS[k].name),hires:pair.map(k=>G.willHire(k)),news:s.pendingReports.slice(i).find(x=>x.title==='전쟁 발발')?.text};
 });
 fs.writeFileSync(path.join(out,'edges.json'),JSON.stringify({r,errors},null,2));await c.close();
}
function analyze(){
 const read=(f)=>JSON.parse(fs.readFileSync(path.join(out,f+'.json'),'utf8')), results={};
 const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y), mag=x=>Number(String(x).replaceAll(',','').replaceAll('−','-'));
 for(const name of ['basic','scout']){
  const x=read(name),a=x.audit, metric={}; const check=(k,ok,caseId)=>{const m=metric[k]||={n:0,bad:[]};m.n++;if(!ok)m.bad.push(caseId);};
  for(const r of a.mission){
   const z=r.report, key=[r.before.day,r.cid,r.title];
   if(!z) {check('reportGenerated',false,key);continue;}
   check('reportGenerated',true,key);
   check('payoutGold',r.payout.gold===z.gold,[...key,r.payout.gold,z.gold]);check('payoutFame',r.payout.rep===z.rep,[...key,r.payout.rep,z.rep]);
   const log=r.logs.find(e=>e[1].startsWith('['+r.title+']')&&/금화 [+-]/.test(e[1]));
   const money=log?.[1].match(/금화 ([+-][\d,]+), 명성 ([+-][\d,]+|변화 없음 \(0\))/);
   check('logGoldFame',money&&mag(money[1])===z.gold&&(money[2].startsWith('변화')?0:mag(money[2]))===z.rep,[...key,log]);
   const screen=a.report.filter(v=>v.tag.day===r.before.day&&v.t.includes(r.title)&&/경험치|보낸 용병단/.test(v.t)).at(-1);
   check('actualUI',!!screen,key);
   if(screen){const lines=[...screen.t.matchAll(/(?:^|\n)\s*([+\-−][\d,]+)\s*\n/g)].map(m=>mag(m[1]));if(!lines.includes(z.gold)||!lines.includes(z.rep)) { const match=screen.t.replaceAll(',','').replaceAll('−','-');check('uiPayoutNumbers',match.includes((z.gold>=0?'+':'')+z.gold)&&match.includes((z.rep>=0?'+':'')+z.rep),[...key,z.gold,z.rep,lines.slice(0,12)]);}else check('uiPayoutNumbers',true,key);}
   const standings={};for(const t of r.payout.standing||[])standings[t.f]=(standings[t.f]||0)+t.d;
   for(const [f,d] of Object.entries(standings))check('standingEffects',r.payout.after.standing[f]-r.payout.before.standing[f]===d,[...key,f,d,r.payout.before.standing[f],r.payout.after.standing[f]]);
   for(const {p,d,to} of r.payout.control||[]) {const [f,c]=r.payout.before.provinces[p],[nf,nc]=r.payout.after.provinces[p];
    check('controlEffects',to?(nf===to&&d===-c):(c+d===nc&&f===nf),[...key,p,d,to,[f,c],[nf,nc]]);
   }
   for(const m of z.members){const pre=r.before.merc[m.id],post=r.after.merc[m.id], g=r.xp.find(l=>l.id===m.id);
    check('death',m.dead?!post:!!post,[...key,m.name,m.dead]);
    if(!m.dead){check('injury',post?.[2]===m.injury,[...key,m.name,m.injury,post?.[2]]);if(g)check('experience',g.delta===m.exp,[...key,m.name,m.exp,g.delta]);}
    if(typeof m.dm==='number')check('mood',post?.[3]-pre?.[3]===m.dm,[...key,m.name,m.dm,post?.[3]-pre?.[3]]);
   }
   for(const n of z.notes||[]){const v=n.match(/^전리품: 「(.+)」 획득$/);if(v)check('loot',r.after.inv.some(([id,name])=>name===v[1]&&!r.before.inv.some(i=>i[0]===id)),[...key,v[1]]);}
  }
  for(const r of a.pay){const b=r.before,e=r.after,g=r.guess,key=[b.day,b.gold,e.gold];
   check('payBalance',e.gold===g.after,key);const w=r.logs.find(x=>/주간 정산:/.test(x[1]));
   check('payLog',!!w,key);
   if(w){const nums=[...w[1].matchAll(/(?:주급 |유지비 |금화 |주급 )([\d,]+)/g)].map(m=>mag(m[1]));check('payLogArithmetic',nums.reduce((a,b)=>a+b,0)+g.staff===b.gold-e.gold,[...key,w[1],g.staff]);}
   check('paidLeavers',g.mercLeave.every(n=>!Object.values(e.merc).some(m=>m[0]===n))&&g.extLeave.every(n=>!e.ext.some(co=>co[1]===n))&&g.staffLeave.every(n=>!Object.values(e.staff).some(t=>t.name===n)),key);
   for(const z of r.report){const n=z.names.reduce((a,n)=>a+(Object.values(e.merc).find(m=>m[0]===n)?.[8]||0),0);check('graceOwed',n===z.owed,[b.day,n,z.owed]);}
  }
  let changes={provinceOwner:0,provinceControl:0,standing:0,contracts:0,merc:0,fatigue:0,mood:0,seals:0,warStarts:0,warEnds:0};
  for(const d of a.daily){const b=d.before,e=d.after;
   for(const [p,v] of Object.entries(b.provinces)){const z=e.provinces[p];if(v[0]!==z[0])changes.provinceOwner++; if(v[1]!==z[1])changes.provinceControl++;}
   for(const f of Object.keys(b.standing)){if(e.standing[f]!==b.standing[f])changes.standing++;}
   for(const id of Object.keys(b.merc)){if(!(id in e.merc)){changes.merc++;continue;}if(b.merc[id][3]!==e.merc[id][3])changes.mood++;if(b.merc[id][4]!==e.merc[id][4])changes.fatigue++;}
   changes.contracts+=+!eq(b.ext,e.ext);changes.seals+=+!eq(b.seals,e.seals)+ +!eq(b.sw,e.sw)+ +!eq(b.st,e.st);
   const set=(ls)=>new Set(ls.map(w=>w.slice().sort().join('/'))),bw=set(b.wars),ew=set(e.wars);
   changes.warStarts+=[...ew].filter(z=>!bw.has(z)).length;changes.warEnds+=[...bw].filter(z=>!ew.has(z)).length;
  }
  for(const w of a.world||[]){
   if(w.type==='transfer'&&w.before!==w.after){const t=w.log.find(l=>l[1].includes('빼앗았습니다'));check('worldTransferNames',!!t&&t[1].includes(w.region)&&t[1].includes(w.fromName)&&t[1].includes(w.toName)&&w.after===w.to,[w.day,w.region,t]);}
   if(w.type==='startWar'&&!w.before&&w.after&&!w.silent)check('worldWarNames',w.log.some(l=>l[1].includes('전쟁을 선포')&&w.names.every(n=>l[1].includes(n))),[w.day,w.names,w.log]);
  }
  for(const r of a.boss||[]){const t=r.log.find(l=>l[1].includes('토벌!'));const pp=t?.[1].match(/평판 ([+-][0-9]+)/);check('bossLootStanding',!!t&&r.loot.every(a=>t[1].includes(a[1]))&&(!pp||mag(pp[1])===r.standing),[r.day,r.region,r.standing,t,r.loot]);}
  results[name]={metrics:metric,changes,logs:a.log.length,ui:a.report.length,day:x.last.day,damaged:x.last.fallen};
 }
 for(const n of ['endings','edges']){try{const d=read(n);results[n]=n==='endings'?d.map(x=>[x.kind,x.actual?.key,x.actual?.day,x.reload,x.error]):{before:d.r.one.before.gold,after:d.r.one.after.gold,first:d.r.firstText,second:d.r.secondText,campaign:d.r.campaign};}catch{}}
 return results;
}
