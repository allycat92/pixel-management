'use strict';
// A campaign replay starts at the first spring after the indicated seal broke.
// No reward, gear, levels, troops or combat results are injected.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const folder=path.join(require('node:os').tmpdir(),'pixel-final-e29b1b64');
const key=seed=>{
 const option=k=>process.argv.find(x=>x.startsWith('--'+k+'='))?.split('=')[1];
 const id=option('stance')+seed+'_'+option('regional');
 assert.match(id,/^(peace|late|war|mixed)\d+_(active|ignore)$/);return id;
};
function snapshot(G,ctx,seed,year){
 const s=G.state,id=key(seed),num=s.calamityLog.length;
 fs.mkdirSync(folder,{recursive:true});
 const original=JSON.parse(fs.readFileSync('docs/reviews/refined/relief150/'+id+'.json'));
 assert.equal(s.gold,original.rows[year-1].opening);
 assert.equal(year,original.calamities[num-1].day);
 fs.writeFileSync(path.join(folder,id+'_'+num+'.gz'),require('node:zlib').gzipSync(JSON.stringify({year,rng:ctx.Math.random.state(),s})));
 console.log(id,year,s.gold,num);
 return num===original.calamities.length;
}
function replay(G,ctx,seed,mode){
 assert.ok(['first','both','delayed','single'].includes(mode));
 const s=G.state,id=key(seed),num=mode==='delayed'?2:1;
 const snap=JSON.parse(require('node:zlib').gunzipSync(fs.readFileSync(path.join(folder,id+'_'+num+'.gz'))));
 for(const k of Object.keys(s))delete s[k];
 Object.assign(s,snap.s);
 ctx.Math.random=require('./bot').mulberry(snap.rng);
 G.checkFinalBattle();
 const full=()=>G.ownCompanies().filter(c=>G.leader(c)&&G.members(c).length===5).length;
 const original=JSON.parse(fs.readFileSync('docs/reviews/refined/relief150/'+id+'.json'));
 assert.equal(original.rows[original.calamities[0].day-2].full,20);
 assert.equal(s.day,snap.year);assert.equal(s.gold,original.rows[s.day-1].opening);
 const at=()=>[s.day,G.seasonIndex()];
 const data={id,mode,first:s.calamityDay,year:s.day,start:s.gold,companies:G.ownCompanies().length,full:full(),
   inventory:s.inventory.length,minimum:s.gold,attempts:[],blocked:[],supply:0,required:0,paid:0};
 const check=()=>{
   data.minimum=Math.min(data.minimum,s.gold);
   if(s.gold<=0&&!data.empty)data.empty=at();
   if(G.backPayTotal()>0&&!data.debt)data.debt=at();
 };
 if(mode==='both'){
   const h=s.calamity==='beasts'?'church':'crown';
   G.breakSeal(G.sealsOf(h)[0],h);
 }
 assert.equal(!!s.secondHost,mode==='both'||mode==='delayed');
 // Counterfactual comparison only. Leave ordinary disasters and all money flows intact.
 if(mode==='single'){
   const release=G.breakSeal;
   G.breakSeal=function(seal,by){
     if(seal.grade==='great'&&seal.holds!==data.hosts[0]&&by!=='clans'){
       data.prevented??=at();return;
     }
     return release.call(this,seal,by);
   };
   G.deferredSealBreaks=()=>[];
 }
 assert.equal(s.gold,data.start);
 data.hosts=[s.calamity,s.secondHost?.key].filter(Boolean);
 data.injuries=0;data.deaths=0;data.spent=0;data.income=0;
 const result=G.worldResult;
 G.worldResult=function(c,won,people,dead,r){
   const injuries=r.members.filter(m=>m.injury&&!m.dead).length;
   data.deaths+=dead.length;data.injuries+=injuries;
   if(c.final){
     const a=data.attempts.find(x=>x.id===c.id);
     assert.ok(a&&!a.return);
     a.injuries=injuries;
     if(c.endgame){
       assert.equal(a.target,c.target);
       Object.assign(a,{return:at(),won,dead:dead.length,slot:c.endgame.slot,reward:r.gold,cash:s.gold});
     }else{
       assert.ok(r.final&&r.final.cal===a.target);
       Object.assign(a,{return:at(),won,dead:dead.length,down:r.final.downNow,duels:r.final.duels.length,
         raid:r.final.raid?.winner??null,reward:r.gold,cash:s.gold});
     }
   }
   return result.call(this,c,won,people,dead,r);
 };
 // Observe actual balances, including costs paid and recouped in the same season.
 let balance=s.gold;
 Object.defineProperty(s,'gold',{enumerable:true,configurable:true,get(){return balance;},set(value){
   if(value<balance)data.spent+=balance-value;else data.income+=value-balance;
   balance=value;data.minimum=Math.min(data.minimum,value);
   if(value<=0&&!data.empty)data.empty=at();
 }});
 const pay=G.supplyFront;
 G.supplyFront=function(...args){
   const cash=s.gold,value=pay.apply(this,args);
   if(value){data.supply+=cash-s.gold;data.paid+=(cash-s.gold)/s.frontSupply.cost;}
   check();return value;
 };
 function send(){
   for(const c of s.contracts.filter(c=>c.final)){
     if(!s.calamity||s.over)break;
     sendOne(c);
   }
 }
 function sendOne(c){
   check();
   assert.equal(c.target,s.calamity);
   const limit=G.dispatchSlots(c);
   const teams=G.ownCompanies().filter(t=>!t.missionId&&G.canDeployFrom(t,c))
     .map(t=>({t,ms:G.availableMembers(t)})).filter(({t,ms})=>ms.includes(G.leader(t))&&ms.length>=4)
     .map(({t,ms})=>({t,ms,p:G.ownCompanyPower(t,ms,c.type,c)})).sort((a,b)=>b.p-a.p).slice(0,limit);
   if(teams.length<limit)return data.blocked.push([at(),'short',teams.length]);
   const ms=teams.flatMap(t=>t.ms),items=ms.flatMap(m=>Object.values(m.equip).filter(Boolean));
   const p=c.endgame?G.finalPattern(c):{};
   const a={id:c.id,slot:c.endgame?.slot,held:p.held,joined:p.joined,at:at(),target:c.target,pre:s.gold,fee:G.expeditionCost(c),power:teams.map(t=>t.p),
     groups:teams.map(v=>v.t.id),members:ms.map(m=>m.id),levels:ms.map(m=>m.level),tiers:items.map(i=>i.tier)};
   data.attempts.push(a);
   const party=teams.map(v=>({companyId:v.t.id,memberIds:v.ms.map(m=>m.id)}));
   if(G.dispatch(c.id,c.endgame?require('./final_fronts').orders(G,c,party,true):party)!==true){
     data.attempts.pop();data.blocked.push([at(),'refused']);
   }else{
     const m=s.missions.find(m=>m.contract.id===c.id);
     assert(m?.spec?.bm);
     a.generals=m.spec.groups.flatMap(g=>g.units).filter(u=>u.general).length;
   }
   check();
 }
 function end(){
   check();
   data.end=s.over||'limit';data.stop=at();data.cash=s.gold;
   data.log=s.calamityLog.map(x=>[x.day,x.key]);data.fullEnd=full();
   if(mode==='single')assert.equal(data.log.length,1);
   if(data.end==='salvation')assert.equal(data.attempts.filter(x=>x.won&&!(x.slot<4)).length,data.log.length);
   assert(Math.abs(data.start+data.income-data.spent-data.cash)<.01);
   console.log(JSON.stringify(data));
 }
 return {send,end,check,year:s.day,front(){data.required+=G.supplyLines().length;data.paid+=G.supplyLines().filter(l=>l.paid).length;}};
}
module.exports={snapshot,replay};
