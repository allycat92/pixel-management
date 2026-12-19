'use strict';
const assert=require('node:assert/strict'),start=require('./seal_timing');
function release(G,h){G.breakSeal(G.sealsOf(h)[0],h);}
function job(G,kind,key){
 const s=G.state,j=G.sealOffers().find(j=>j.kind===kind&&j.key===key),c=G.postWorldJob(j);
 assert.ok(c,kind+' '+key);assert.ok(!G.postWorldJob(j));assert.ok(!G.deadTarget(c));
 const co=G.ownCompanies()[0],team=[{companyId:co.id,memberIds:G.availableMembers(co).map(m=>m.id)}];
 assert.ok(G.muster(c,team).groups.some(g=>g.side===1));
 s.contracts=s.contracts.filter(a=>a!==c);G.worldResult(c,true,s.mercs,[],{notes:[]});
}
{
 const {G,s}=start(4);
 for(const h of ['marsh','corsairs'])assert.equal(G.sealsOf(h).length,0);
 release(G,'clans');assert.equal(G.sealsBook().houses.crown.value,80);assert.ok(!s.calamity);
 for(const h of ['north','elves','cities','jarls','khan'])release(G,h);
 assert.equal(G.regionalHosts().length,5);
 assert.ok(G.save()&&G.load());
 const n=G.state.inventory.length;
 for(const {key} of G.regionalHosts().reverse())for(let i=0;i<3;i++)job(G,'regional',key);
 assert.equal(G.regionalHosts().length,0);assert.equal(G.state.inventory.length,n+5);
 assert.ok(!G.state.over&&!G.state.calamity);
}
// Isolate event sensitivity. These synthetic raids are not economic playthroughs.
for(const h of ['church','crown']){
 let previous=101;
 for(const n of [0,1,2,3]){
   const {G,s}=start(1);
   for(;s.day<=100&&!s.calamity;s.day++){
     for(let i=0;i<n;i++)G.sealBattle({type:'raid',issuer:h,target:'north',war:true},[],true);
     G.sealCycleYear();
   }
   if(!n){assert.ok(!s.calamity);continue;}
   assert.equal(s.calamity,h==='church'?'demons':'beasts');
   assert.ok(s.calamityDay<previous);previous=s.calamityDay;
 }
}
for(const points of [0,32,64,96,128]){
 const {G,s}=start(1),x=G.sealsBook().houses.crown;
 if(points)G.warShock(['crown'],points,'guild');
 const r=G.triggerRebellion('crown','world',()=>0),tier=points/32+1;
 assert.equal(r.scale.tier,tier);assert.equal(x.value,96-5*tier);assert.equal(x.cap,99-2*tier);
 assert.ok(!G.triggerRebellion('crown'));
 G.shiftSeal('crown',-100);assert.equal(x.value,x.cap);
}
{
 const {G,s}=start(2),x=G.sealsBook().houses.crown;
 G.warShock(['crown'],60,'guild');G.sealCycleYear();
 assert.ok(s.rebellions.crown.scale);const before=x.value;
 G.sealCycleYear();assert.equal(x.value,before);
 s.day++;G.sealCycleYear();assert.ok(x.value<before);
 job(G,'ward','crown');assert.ok(!G.sealOffers().some(j=>j.kind==='ward'&&j.key==='crown'));
}
for(const order of [['crown','church'],['church','crown']]){
 const {G}=start(3);
 for(const h of order)release(G,h);
 assert.ok(G.save()&&G.load());
 const s=G.state,z=s.secondHost;
 assert.ok(G.atWar(s.calamity,z.key));
 job(G,'pact',z.key);assert.ok(G.hostPactActive());s.day+=3;assert.ok(!G.hostPactActive());
 for(let i=0;i<5;i++)job(G,'second',z.key);
 assert.equal(z.step,5);G.checkFinalBattle();G.defeatCalamity();
 assert.equal(s.calamity,z.key);assert.ok(s.contracts.some(c=>c.final&&c.target===z.key));assert.ok(!s.over&&!s.secondHost);
 G.defeatCalamity();assert.equal(s.over,'salvation');
}
{
 const {G,s}=start(5),x=G.sealsBook().houses.crown;
 const c={issuer:'crown',target:'church',type:'siege',war:true,operation:{stage:'recon'}};
 G.sealBattle(c,[],true);assert.equal(x.war,0);
 c.operation.stage='assault';G.sealBattle(c,[{},{}],true);
 assert.equal(x.war,12);assert.equal(x.interventions,1);
 G.sealBattle({...c,invasion:{}},[],true);assert.equal(x.interventions,1);
 G.sealCycleYear();assert.ok(x.cap<100);
}
{
 const {G,s}=start(1);
 G.yearTurns=false;
 assert.equal(G.sealsOf('north')[0].grade,'great');
 G.yearTurns=true;
 s.calamity='dead';assert.equal(G.sealsOf('north')[0].grade,'great');
 s.calamity=null;assert.equal(G.sealsOf('north')[0].grade,'lesser');
}
for(const kind of ['ward','regional','second','pact']){
 const {G,s}=start(1),co=G.ownCompanies()[0],team=[{companyId:co.id,memberIds:G.availableMembers(co).map(m=>m.id)}];
 if(kind==='ward')G.shiftSeal('crown',40);
 else for(const h of kind==='regional'?['north']:['crown','church'])release(G,h);
 const c=G.postWorldJob(G.sealOffers().find(a=>a.kind===kind));
 assert.equal(G.dispatch(c.id,team),true);
 if(s.missions.length){
   assert.ok(G.save()&&G.load());
   for(let i=0;i<8&&G.state.missions.length;i++)G.advanceTurn();
 }
 assert.equal(G.state.missions.length,0);assert.ok(G.state.pendingReports.length);
}
console.log('Seal feedback, 5 tiers, 5 simultaneous regional campaigns, pact, saves and both final orders passed');