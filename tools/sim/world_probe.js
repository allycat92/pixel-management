'use strict';
// Instrument the same public actions as the campaign. Do not rewrite cash, outcomes or world state.
module.exports=function(G,seed,neglect){
 const s=G.state,assert=require('node:assert/strict');
 const policy=process.argv.find(x=>x.startsWith('--stance='))?.split('=')[1]||'mixed';
 // --stance=late: play the same first century as peace, then prioritize war.
 let stance=policy;
 // Optional fixture: only the initial outbreak is forced. Funds and outcomes stay live.
 const outbreak=Number(process.argv.find(x=>x.startsWith('--outbreak='))?.split('=')[1]);
 const keeper=['north','elves','cities','jarls','khan'][(seed-1)%5];
 // --regional=ignore skips liberation only. Both groups still pay for invasion fronts.
 const regionalPolicy=process.argv.find(x=>x.startsWith('--regional='))?.split('=')[1]||'standard';
 assert.ok(['active','ignore','standard'].includes(regionalPolicy));
 const mode=neglect?'none':'supply';
 const rows=[],counts={},wins={},picked={},marks={};
 let lines,openingLines,paid,fall,annual,attempts,target,opening;
 const plus=(o,k,n=1)=>o[k]=(o[k]||0)+n;
 const resolve=G.worldResult;
 G.worldResult=function(c,won,...rest){
   const kind=c.worldJob?.kind||(c.invasion?'defense':c.sealTask?'seal':'ordinary');
   plus(counts,kind);if(won)plus(wins,kind);
   if(c.regionalRate)plus(marks,c.regionalRate>0?'recoveryJobs':'disasterJobs');
   return resolve.call(this,c,won,...rest);
 };
 const settle=G.settleSupply;
 G.settleSupply=function(){
   const before=G.supplyLines().filter(l=>!l.paid).map(l=>l.p),key=s.calamity;
   const value=settle.call(this);
   if(key&&before.length&&!s.frontSupply)fall+=before.filter(p=>G.owner(p)===key).length;
   return value;
 };
 const pay=()=>{
   if(neglect)return;
   for(const l of G.supplyLines())if(!l.paid&&s.gold>=s.frontSupply.cost+Math.max(200,G.paydayTotal()*3))G.supplyFront(l.p);
 };
 const begin=year=>{
   if(year===outbreak)G.breakSeal(G.sealsOf(keeper)[0],keeper);
   if(policy==='late')stance=year<=100?'peace':'war';
   attempts=0;fall=0;opening=s.gold;target=year;
   // A successful final battle can dissolve the front before winter.
   openingLines=G.supplyLines();lines=openingLines.map(l=>l.p);
   annual={seed,mode,year,stock:G.supplyLines().filter(l=>l.paid).length,opening,cal:s.calamity||'',initial:s.calamity?G.provincesOf(s.calamity).length:0,
     required:lines.length,price:s.frontSupply?.cost||0};
   pay();
 };
 function story(){
   const q=G.saga();
   for(const x of q.letters)if(!x.accepted&&G.acceptLetter(x.id))plus(marks,'letters');
   for(const m of s.mercs){
     if(m.status!=='idle'||!G.isOrdinaryUnit(m))continue;
     const v=m.journey?.vow;
     if(v?.stage===1)G.chooseVow(m.id,v.key,m.id%2?2:4);
     else if(!v){
       const j=G.vowOptions(m)[0];
       if(j&&G.chooseVow(m.id,j.key))plus(marks,'vows');
     }
   }
   if(q.laws.length<2)for(const key of ['watch','kin','haven','valor','accord','forge'])if(G.adoptLaw(key))break;
   if(q.bid&&!q.bid.action&&s.gold>G.paydayTotal()*3+300)G.bidAction(q.bid.crisis||s.day%2?'joint':'contest');
   const loss=q.lost.find(l=>!l.scouted);
   if(loss&&s.gold>G.paydayTotal()*3+600)G.scoutRelic(loss.it.id);
   const req=G.sagaRequests().find(x=>G.provinceOpen(x.p));
   if(req)G.requestSaga(req.p,req.type);
 }
 function seasonal(n){
   pay();
   if(!n)story();
   if(regionalPolicy!=='ignore'&&(!n||regionalPolicy==='active')&&G.regionalHosts().length)post('regional');
   if(!n&&s.secondHost)post('second');
   if(!n&&stance==='peace'){
     for(const w of [...s.wars])if(w.front&&!G.truceReason(w)&&G.brokerTruce(w.front.id))plus(marks,'truce');
     post('ward');
     if(!s.calamity)for(const h of G.greatKeepers())if(G.sealPlan(h))G.postSeal(h);
   }
   const b=G.worldBook(),quota=G.ownCompanies().length;
   if(!n&&s.calamity&&b.crisis&&b.crisis.step<5)post('crisis');
   if((stance==='war'||stance==='mixed'&&s.day%2===0)&&n===0&&quota>=2&&b.dynasty.war)post('court');
   if(!n&&quota>=2&&b.dynasty.free.length)post('protector');
   if(quota>=2&&s.gold>G.paydayTotal()*3+300&&(!s.calamity||quota>=8)){
     post(['pack','rep','trail'][(s.day+n)%3]);
   }
 }
 function post(kind){
   const list=G.worldOffers().filter(x=>x.kind===kind&&!G.worldBusy(x.token));
   if(!list.length||s.contracts.some(c=>c.worldJob?.kind===kind)||s.missions.some(m=>m.contract.worldJob?.kind===kind))return;
   const j=kind==='regional'&&regionalPolicy==='active'
     ?list.sort((a,b)=>{const age=k=>G.regionalHosts().find(sc=>sc.key===k)?.idle||0;return age(b.key)-age(a.key)||b.step-a.step;})[0]
     :list[(seed+s.day)%list.length];
   if(G.postWorldJob(j))plus(picked,kind);
 }
 function act(t,ms,max){
   if(ms.length<4||attempts>=Math.max(1,Math.ceil(G.ownCompanies().length/3)))return false;
   const urgent=['crisis','court','protector','regional','ward','second'];
   if(stance==='peace'&&!s.calamity){
     const repair=s.contracts.find(c=>c.sealTask&&!c.sealTask.crisis);
     if(repair&&G.dispatch(repair.id,[{companyId:t.id,memberIds:ms.map(m=>m.id)}])===true){attempts++;return true;}
   }
   const choices=s.contracts.filter(c=>c.worldJob&&(regionalPolicy!=='ignore'||c.worldJob.kind!=='regional')&&G.canDeployFrom(t,c)&&c.size<=ms.length&&
     (urgent.includes(c.worldJob.kind)||c.level<=max+1)&&s.gold>=G.expeditionCost(c)+Math.max(200,G.paydayTotal()*3));
   const priority=c=>regionalPolicy==='active'&&c.worldJob.kind==='regional'?2:Number(urgent.includes(c.worldJob.kind));
   choices.sort((a,b)=>priority(b)-priority(a));
   for(const c of choices)if(G.dispatch(c.id,[{companyId:t.id,memberIds:ms.map(m=>m.id)}])===true){attempts++;return true;}
   return false;
 }
 function beforeAdvance(season){
   if(season!==3)return;
   pay();paid=openingLines.filter(l=>l.paid).length;
   if(regionalPolicy!=='standard'){
     annual.allies=s.frontSupply?.allies||[];
     annual.basePrice=s.frontSupply?.baseCost||annual.price;
     annual.cap=G.greatKeepers().map(h=>G.sealsBook().houses[h].cap);
     annual.overhead=G.guildPosts().slice(1).reduce((v,p)=>v+G.regionalOverhead(p),0);
     annual.outbreaks=G.regionalHosts().map(sc=>[sc.key,sc.idle||0,sc.step||0,G.provincesOf(sc.key).length]);
     annual.seal=G.greatKeepers().map(h=>G.sealsBook().houses[h].value);
     annual.rival=s.secondHost?G.provincesOf(s.secondHost.key).length:0;
   }
   annual.slots=s.invasion?.lines.reduce((n,x)=>n+x.slots,0)||0;
   annual.sent=s.invasion?.lines.reduce((n,x)=>n+x.sent,0)||0;
 }
 function finish(a){
   if(!a||a.year!==target)return;
   const lost=lines.filter(p=>G.owner(p)===annual.cal).length;
   Object.assign(annual,{paid,fall,lost,cost:a.supply||0,cash:s.gold,net:s.gold-opening,reward:a.reward,payroll:a.payroll,other:a.other,
     arrears:G.backPayTotal(),teams:G.ownCompanies().length,full:G.ownCompanies().filter(t=>G.leader(t)&&G.members(t).length===5).length,
     occupied:s.calamity?G.provincesOf(s.calamity).length:0,stage:G.worldBook().crisis?.step||0,gen:G.director()?.generation});
   assert.equal(annual.cost,annual.price*(paid-annual.stock));
   rows.push(annual);
 }
 function end(){
   const b=G.worldBook(),q=G.saga();
   console.log(JSON.stringify({seed,mode,stance:policy,regionalPolicy,cycle:s.sealCycle,rebels:s.rebellions,regional:s.scourgeLog,rows,counts,wins,picked,marks,end:s.over||'',day:s.day,cash:s.gold,
     calamities:s.calamityLog||[],seals:s.seals||{},threshold:G.darknessAt(),laws:q.laws.length,
     completed:s.mercs.concat(s.alumni||[]).reduce((v,m)=>v+(m.journey?.endings?.length||0),0),
     letters:(s.alumni||[]).filter(a=>a.afterLife?.done).length,sites:Object.values(b.trails).filter(t=>t.step===3).length,
     coups:b.dynasty.line.length,standing:b.standing}));
 }
 return {get stance(){return stance;},begin,seasonal,act,beforeAdvance,finish,end};
};
